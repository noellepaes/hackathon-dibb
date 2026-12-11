"""
Agrega focos INPE do Pará em alertas municipais e gera dados_queimadas.json.
Prioridade v0 experimental (não validada cientificamente).
"""

from __future__ import annotations

import json
import math
from datetime import datetime, timezone
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
INTERIM = ROOT / "data" / "interim" / "focos_pa_inpe.csv"
PROCESSED = ROOT / "data" / "processed"
SITE_DATA = ROOT / "site" / "data"

# Uruará, Placas, Medicilândia, Óbidos, Oriximiná, Santarém
REGION_BY_IBGE = {
    "1508159": {"polo": "Transamazônica", "prioridade_regiao": 1},
    "1505650": {"polo": "Transamazônica", "prioridade_regiao": 1},
    "1504455": {"polo": "Transamazônica", "prioridade_regiao": 1},
    "1505106": {"polo": "Baixo Amazonas", "prioridade_regiao": 2},
    "1505304": {"polo": "Baixo Amazonas", "prioridade_regiao": 2},
    "1506807": {"polo": "Santarém e Tapará", "prioridade_regiao": 3},
}

# Cadeias do relatório (proxy municipal — sem polígono de produção ainda)
CADEIAS_PROXY = {
    "1508159": ["cacau"],
    "1505650": ["cacau"],
    "1504455": ["cacau"],
    "1505106": ["castanha"],
    "1505304": ["castanha"],
    "1506807": ["pirarucu", "castanha"],
}


def _safe_float(v):
    if v is None or (isinstance(v, float) and math.isnan(v)):
        return None
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def score_alerta(n_focos: int, frp_med: float | None, prioridade_regiao: int | None, risco_med: float | None) -> tuple[str, float, list[str]]:
    """Score experimental. Pesos em configs/fontes.yml — não validados."""
    motivos: list[str] = []

    # intensidade (0–1): log dos focos
    inten = min(1.0, math.log1p(n_focos) / math.log1p(200))
    if frp_med is not None and frp_med > 0:
        inten = min(1.0, 0.7 * inten + 0.3 * min(1.0, frp_med / 100.0))
    motivos.append(f"{n_focos} focos de calor na janela")

    # exposição por região prioritária documentada
    if prioridade_regiao == 1:
        expo = 1.0
        motivos.append("Região prioritária 1 — Transamazônica (documentação da equipe)")
    elif prioridade_regiao == 2:
        expo = 0.75
        motivos.append("Região prioritária 2 — Baixo Amazonas")
    elif prioridade_regiao == 3:
        expo = 0.55
        motivos.append("Região prioritária 3 — Santarém e Tapará")
    elif prioridade_regiao == 4:
        expo = 0.35
        motivos.append("Região prioritária 4 — vigilância regional")
    else:
        expo = 0.15

    clima = 0.0
    if risco_med is not None and risco_med > 0:
        clima = min(1.0, max(0.0, risco_med))
        motivos.append(f"Risco de fogo médio INPE ≈ {risco_med:.2f}")

    # oficial ainda sem ingestão automática
    oficial = 0.0

    score = 0.35 * inten + 0.20 * 1.0 + 0.25 * expo + 0.10 * clima + 0.10 * oficial
    # recência fixa 1.0 porque a janela já é dos últimos N dias

    if score >= 0.65:
        nivel = "P1"
    elif score >= 0.40:
        nivel = "P2"
    elif score >= 0.20:
        nivel = "P3"
    else:
        nivel = "P4"

    motivos.append("Classificação experimental (prioridade_v0) — pesos não validados")
    return nivel, round(score, 4), motivos


def build() -> dict:
    if not INTERIM.exists():
        raise FileNotFoundError(
            f"Arquivo interim não encontrado: {INTERIM}. Rode scripts/collect/inpe_queimadas.py primeiro."
        )

    df = pd.read_csv(INTERIM)
    df["municipio_id"] = df["municipio_id"].astype(str).str.replace(r"\.0$", "", regex=True).str.zfill(7)
    df["data_hora_gmt"] = pd.to_datetime(df["data_hora_gmt"], utc=True, errors="coerce")

    alertas = []
    focos_geo = []

    for (cod, nome), g in df.groupby(["municipio_id", "municipio"], dropna=False):
        n = int(len(g))
        frp_med = _safe_float(g["frp"].mean()) if "frp" in g.columns else None
        risco_med = _safe_float(g["risco_fogo"].mean()) if "risco_fogo" in g.columns else None
        lat = float(g["lat"].mean())
        lon = float(g["lon"].mean())
        inicio = g["data_hora_gmt"].min()
        fim = g["data_hora_gmt"].max()
        sats = sorted({str(s) for s in g["satelite"].dropna().unique()})

        reg = REGION_BY_IBGE.get(str(cod), {"polo": None, "prioridade_regiao": None})
        nivel, score, motivos = score_alerta(n, frp_med, reg["prioridade_regiao"], risco_med)

        alerta_id = f"PA-{cod}-{inicio.strftime('%Y%m%d') if pd.notna(inicio) else 'na'}-inpe"
        alerta = {
            "alerta_id": alerta_id,
            "tipo": "foco_calor",
            "municipio": str(nome),
            "cod_ibge": str(cod),
            "polo": reg["polo"],
            "periodo": {
                "inicio": inicio.isoformat() if pd.notna(inicio) else None,
                "fim": fim.isoformat() if pd.notna(fim) else None,
            },
            "n_focos": n,
            "geometria": {"type": "Point", "coordinates": [round(lon, 5), round(lat, 5)]},
            "fonte_principal": "INPE Queimadas",
            "fontes": ["INPE Queimadas"],
            "satelites": sats,
            "frp_medio": round(frp_med, 2) if frp_med is not None else None,
            "risco_fogo_medio": round(risco_med, 3) if risco_med is not None else None,
            "atividade_exposta": CADEIAS_PROXY.get(str(cod), []),
            "distancia_producao_km": None,
            "distancia_metodo": "pendente_poligono_produtivo",
            "prioridade": nivel,
            "score_experimental": score,
            "motivo_prioridade": motivos,
            "situacao_oficial": {
                "emergencia": None,
                "operacao": None,
                "qualidade_ar": None,
                "fontes": [],
                "nota": "Ingestão de boletins SEMAS/Ibama ainda não automatizada.",
            },
            "disclaimer": "Focos de calor não equivalem a área queimada medida.",
        }
        alertas.append(alerta)

        # amostra de focos individuais para o mapa (limite por município)
        sample = g.nlargest(min(80, n), "frp") if "frp" in g.columns else g.head(80)
        for _, row in sample.iterrows():
            focos_geo.append(
                {
                    "id": str(row.get("id", "")),
                    "alerta_id": alerta_id,
                    "cod_ibge": str(cod),
                    "municipio": str(nome),
                    "lat": float(row["lat"]),
                    "lon": float(row["lon"]),
                    "data_hora_gmt": row["data_hora_gmt"].isoformat() if pd.notna(row["data_hora_gmt"]) else None,
                    "satelite": str(row.get("satelite", "")),
                    "frp": _safe_float(row.get("frp")),
                    "prioridade": nivel,
                    "fonte": "INPE Queimadas",
                    "tipo_dado": "foco_calor",
                }
            )

    # ordenar alertas por score
    alertas.sort(key=lambda a: (-a["score_experimental"], -a["n_focos"]))

    payload = {
        "meta": {
            "projeto": "Floresta Viva AI",
            "modulo": "queimadas",
            "gerado_em": datetime.now(timezone.utc).isoformat(),
            "fonte_principal": "INPE Programa Queimadas",
            "portal": "https://data.inpe.br/queimadas/dados-abertos/",
            "tipo_dado": "foco_calor",
            "disclaimer": "Foco de calor não equivale a área queimada medida. Prioridade v0 é experimental.",
            "n_focos_total": int(len(df)),
            "n_alertas_municipais": len(alertas),
            "n_focos_no_mapa": len(focos_geo),
            "prioridade_versao": "prioridade_v0_experimental",
        },
        "alertas": alertas,
        "focos": focos_geo,
    }

    PROCESSED.mkdir(parents=True, exist_ok=True)
    SITE_DATA.mkdir(parents=True, exist_ok=True)
    out1 = PROCESSED / "dados_queimadas.json"
    out2 = SITE_DATA / "dados_queimadas.json"
    text = json.dumps(payload, ensure_ascii=False, indent=2)
    out1.write_text(text, encoding="utf-8")
    out2.write_text(text, encoding="utf-8")

    meta_fontes = {
        "atualizado_em": payload["meta"]["gerado_em"],
        "fontes": [
            {
                "id": "inpe_queimadas",
                "nome": "INPE Programa Queimadas",
                "produto": "Focos de calor CSV diário",
                "url": "https://data.inpe.br/queimadas/dados-abertos/",
                "tipo": "foco_calor",
                "status": "ok",
                "licenca_nota": "Dados abertos INPE — citar a fonte no site.",
            }
        ],
    }
    (PROCESSED / "metadados_fontes.json").write_text(
        json.dumps(meta_fontes, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    (SITE_DATA / "metadados_fontes.json").write_text(
        json.dumps(meta_fontes, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    print(f"[ok] {len(alertas)} alertas | {len(focos_geo)} focos no mapa")
    print(f"[ok] escrito {out1}")
    print(f"[ok] escrito {out2}")
    return payload


if __name__ == "__main__":
    build()
