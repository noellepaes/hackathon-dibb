from __future__ import annotations

import argparse
import json
import sys
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

import requests
import urllib3

try:
    import certifi
    VERIFY = certifi.where()
except ImportError:
    VERIFY = True

urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)

ROOT = Path(__file__).resolve().parents[2]
RAW_DIR = ROOT / "data" / "raw" / "inpe_deter"
INTERIM_DIR = ROOT / "data" / "interim"
LOGS_DIR = ROOT / "logs"

WFS_URL = "https://terrabrasilis.dpi.inpe.br/geoserver/deter-amz/ows"
CAMADA = "deter-amz:deter_amz"
CAMADA_ATUALIZACAO = "deter-amz:updated_date"
PORTAL = "https://terrabrasilis.dpi.inpe.br/app/dashboard/alerts/legal/amazon/aggregated/"
UF = "PA"
PROPRIEDADES = [
    "gid",
    "classname",
    "view_date",
    "publish_month",
    "sensor",
    "satellite",
    "areamunkm",
    "areauckm",
    "uc",
    "municipality",
    "mun_geocod",
    "uf",
]
GEOMETRIA = "geom"
TAMANHO_PAGINA = 2000
JANELA_PADRAO_DIAS = 365


def _get(session: requests.Session, params: dict) -> requests.Response:
    try:
        resp = session.get(WFS_URL, params=params, timeout=300, verify=VERIFY)
    except requests.exceptions.SSLError:
        print("[aviso] SSL falhou; tentando sem verificação de certificado (dados abertos)", file=sys.stderr)
        resp = session.get(WFS_URL, params=params, timeout=300, verify=False)
    resp.raise_for_status()
    return resp


def data_atualizacao(session: requests.Session) -> date:
    resp = _get(
        session,
        {
            "service": "WFS",
            "version": "2.0.0",
            "request": "GetFeature",
            "typeNames": CAMADA_ATUALIZACAO,
            "outputFormat": "application/json",
        },
    )
    feats = resp.json().get("features") or []
    if not feats or not feats[0].get("properties", {}).get("updated_date"):
        raise RuntimeError("camada updated_date do DETER não retornou data")
    return date.fromisoformat(feats[0]["properties"]["updated_date"][:10])


def baixar_alertas(session: requests.Session, inicio: date, fim: date) -> list[dict]:
    filtro = f"uf='{UF}' AND view_date >= '{inicio.isoformat()}' AND view_date <= '{fim.isoformat()}'"
    feats: list[dict] = []
    inicio_pagina = 0
    total = None
    while True:
        resp = _get(
            session,
            {
                "service": "WFS",
                "version": "2.0.0",
                "request": "GetFeature",
                "typeNames": CAMADA,
                "outputFormat": "application/json",
                "propertyName": ",".join(PROPRIEDADES + [GEOMETRIA]),
                "CQL_FILTER": filtro,
                "sortBy": "gid A",
                "count": TAMANHO_PAGINA,
                "startIndex": inicio_pagina,
            },
        )
        dados = resp.json()
        pagina = dados.get("features") or []
        if total is None:
            total = dados.get("numberMatched")
        feats.extend(pagina)
        print(f"[ok] página {inicio_pagina // TAMANHO_PAGINA + 1}: {len(pagina)} alertas")
        if len(pagina) < TAMANHO_PAGINA:
            break
        inicio_pagina += TAMANHO_PAGINA
    if isinstance(total, int) and total != len(feats):
        raise RuntimeError(f"WFS informou {total} alertas, mas {len(feats)} foram recebidos")
    return feats


def _registro(feat: dict) -> dict:
    p = feat.get("properties") or {}
    bbox = feat.get("bbox")
    centro = None
    if isinstance(bbox, list) and len(bbox) == 4:
        lat_min, lon_min, lat_max, lon_max = bbox
        centro = {"lat": round((lat_min + lat_max) / 2, 5), "lon": round((lon_min + lon_max) / 2, 5)}
    return {
        **{k: p.get(k) for k in PROPRIEDADES},
        "centro_bbox": centro,
        "geometria": feat.get("geometry"),
    }


def collect(n_days: int = JANELA_PADRAO_DIAS) -> tuple[list[dict], dict]:
    session = requests.Session()
    session.headers.update({"User-Agent": "Mozilla/5.0 (compatible; open-data-client)"})

    fim = data_atualizacao(session)
    inicio = fim - timedelta(days=n_days - 1)
    print(f"[ok] DETER atualizado em {fim.isoformat()}; janela {inicio.isoformat()} a {fim.isoformat()}")

    feats = baixar_alertas(session, inicio, fim)

    RAW_DIR.mkdir(parents=True, exist_ok=True)
    raw_path = RAW_DIR / f"deter_pa_{inicio:%Y%m%d}_{fim:%Y%m%d}.json"
    raw_path.write_text(json.dumps(feats, ensure_ascii=False), encoding="utf-8")

    vistos: dict[str, dict] = {}
    for f in feats:
        r = _registro(f)
        if r.get("gid"):
            vistos[str(r["gid"])] = r
    registros = list(vistos.values())

    run_meta = {
        "fonte": "INPE DETER Amazônia (TerraBrasilis)",
        "tipo_dado": "alerta_deter",
        "servico": WFS_URL,
        "camada": CAMADA,
        "portal": PORTAL,
        "filtro": f"uf = '{UF}'",
        "data_atualizacao_deter": fim.isoformat(),
        "janela_dias": n_days,
        "inicio": inicio.isoformat(),
        "fim": fim.isoformat(),
        "baixado_em": datetime.now(timezone.utc).isoformat(),
        "n_recebidos": len(feats),
        "n_alertas_pa": len(registros),
        "n_duplicados_removidos": len(feats) - len(registros),
        "n_sem_geometria": sum(1 for r in registros if not r.get("geometria")),
        "arquivo_raw": str(raw_path.relative_to(ROOT)),
    }

    INTERIM_DIR.mkdir(parents=True, exist_ok=True)
    interim_path = INTERIM_DIR / "deter_pa.json"
    interim_path.write_text(
        json.dumps({"meta": run_meta, "alertas": registros}, ensure_ascii=False), encoding="utf-8"
    )
    run_meta["arquivo_interim"] = str(interim_path.relative_to(ROOT))

    LOGS_DIR.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    (LOGS_DIR / f"collect_deter_{stamp}.json").write_text(
        json.dumps(run_meta, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(f"[ok] interim: {interim_path} ({len(registros)} alertas)")
    return registros, run_meta


def main() -> None:
    parser = argparse.ArgumentParser(description="Coleta alertas DETER Amazônia (Pará)")
    parser.add_argument(
        "--dias",
        type=int,
        default=JANELA_PADRAO_DIAS,
        help="Janela de dias até a última atualização do DETER",
    )
    args = parser.parse_args()
    collect(n_days=args.dias)


if __name__ == "__main__":
    main()
