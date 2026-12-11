"""
Cruzamento territorial (Python): Queimadas (INPE) x Bioeconomia (IBGE SIDRA + empreendimentos)
por código IBGE de 7 dígitos.

Gera data/processed/dados_prioridade.json e site/data/dados_prioridade.json.
Indicador EXPERIMENTAL — pesos configuráveis, sem atribuir 0 silencioso a dados ausentes.
"""

from __future__ import annotations

import json
import math
import re
import unicodedata
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PROCESSED = ROOT / "data" / "processed"
SITE_DATA = ROOT / "site" / "data"

# Pesos experimentais configuráveis (não validados cientificamente)
PESOS_CONFIG = {
    "intensidade_queimadas": 0.352,   # focos + FRP (INPE)
    "relevancia_bioeconomia": 0.308,  # valor observado da produção (IBGE) + empreendimentos
    "recencia_queimadas": 0.132,      # recência dos focos na janela
    "clima_risco_fogo": 0.088,        # risco de fogo médio INPE
    "desmatamento_deter": 0.12,
}


MESMO_REGISTRO = {"MAND-PA-002": "MAND-PA-005-REV"}


def _normalizar(txt) -> str:
    sem_acento = "".join(
        c for c in unicodedata.normalize("NFD", str(txt or "")) if not unicodedata.combining(c)
    )
    return re.sub(r"\s+", " ", sem_acento.lower()).strip()


def _contar_iniciativas(ids: list[str], por_id: dict[str, dict]) -> int:
    unicos: set[str] = set()
    for rid in ids:
        r = por_id.get(rid)
        if r is None:
            continue
        canonico = por_id.get(MESMO_REGISTRO.get(rid)) or r
        unicos.add(
            f"{_normalizar(canonico.get('nome'))}|{canonico.get('cod_ibge') or _normalizar(canonico.get('municipio'))}"
        )
    return len(unicos)


def _milhar(v: float) -> str:
    return f"{v:,.0f}".replace(",", ".")


def _norm_log(v: float, max_v: float) -> float:
    if max_v <= 0 or v <= 0:
        return 0.0
    return min(1.0, math.log1p(v) / math.log1p(max_v))


def build() -> dict:
    bio = json.loads((PROCESSED / "dados_bioeconomia.json").read_text(encoding="utf-8"))
    queim = json.loads((PROCESSED / "dados_queimadas.json").read_text(encoding="utf-8"))
    reg = json.loads((PROCESSED / "regioes_para.json").read_text(encoding="utf-8"))

    deter_path = PROCESSED / "dados_deter.json"
    if not deter_path.exists():
        raise FileNotFoundError(
            f"{deter_path} não encontrado. Gere os alertas DETER antes da prioridade:\n"
            "  python scripts/collect/inpe_deter.py\n"
            "  python scripts/transform/build_deter_json.py"
        )
    deter = json.loads(deter_path.read_text(encoding="utf-8"))

    mun_info: dict[str, dict] = reg["municipios"]
    bio_mun: dict[str, dict] = bio["municipios"]
    queim_por_ibge: dict[str, dict] = {a["cod_ibge"]: a for a in queim.get("alertas", [])}
    empreendimentos_por_id = {e.get("id"): e for e in bio.get("empreendimentos", [])}
    deter_mun: dict[str, dict] = deter["municipios"]
    janela_deter = deter["meta"]["janela"]

    # Escalas de referência (máximos observados no estado para normalização log)
    max_focos = max((a.get("n_focos", 0) for a in queim_por_ibge.values()), default=1)
    max_valor_bio = max(
        ((m.get("valor_producao_mil_reais") or 0.0) for m in bio_mun.values()),
        default=1.0,
    )
    max_area_deter = max(
        ((deter_mun.get(c, {}).get("desmatamento", {}).get("area_ha") or 0.0) for c in mun_info),
        default=0.0,
    )

    # Data mais recente dos focos para recência
    datas_fim = [a.get("periodo", {}).get("fim") for a in queim_por_ibge.values() if a.get("periodo", {}).get("fim")]
    ref_ts = max(datetime.fromisoformat(d.replace("Z", "+00:00")) for d in datas_fim) if datas_fim else datetime.now(timezone.utc)

    meses_deter = round((janela_deter.get("dias") or 0) / 30)
    rotulo_janela_deter = (
        f"{meses_deter} meses" if meses_deter >= 2 else f"{janela_deter.get('dias')} dias"
    )

    municipios_out: dict[str, dict] = {}
    ranking: list[dict] = []

    for cod, info in mun_info.items():
        b = bio_mun.get(cod, {})
        q = queim_por_ibge.get(cod)

        n_focos = int(q["n_focos"]) if q else 0
        frp_med = q.get("frp_medio") if q else None
        risco_fogo = q.get("risco_fogo_medio") if q else None
        tem_bio = bool(b.get("tem_dados_producao"))
        valor_bio = b.get("valor_producao_mil_reais")
        qtd_bio = b.get("quantidade_produzida_t")
        n_emp = _contar_iniciativas(b.get("empreendimentos_ids", []), empreendimentos_por_id)

        componentes: dict[str, float | None] = {}
        dados_ausentes: list[str] = []
        fatores: list[str] = []

        # 1. Intensidade de queimadas (0 se não houve foco na janela do INPE — dado observado)
        s_focos = _norm_log(n_focos, max_focos)
        if frp_med is not None and frp_med > 0:
            s_inten = min(1.0, 0.75 * s_focos + 0.25 * min(1.0, frp_med / 100.0))
        else:
            s_inten = s_focos
        componentes["intensidade_queimadas"] = round(s_inten, 4)
        if n_focos > 0:
            fatores.append(f"{n_focos} focos de calor detectados na janela (INPE)")
        else:
            fatores.append("Nenhum foco de calor detectado na janela atual (INPE)")

        # 2. Recência (somente quando há foco; caso contrário não penaliza como ausente, fica 0)
        if q and q.get("periodo", {}).get("fim"):
            dt_fim = datetime.fromisoformat(q["periodo"]["fim"].replace("Z", "+00:00"))
            horas = max(0.0, (ref_ts - dt_fim).total_seconds() / 3600.0)
            s_rec = round(math.exp(-horas / 48.0), 4)
            componentes["recencia_queimadas"] = s_rec
        else:
            componentes["recencia_queimadas"] = 0.0

        # 3. Relevância da bioeconomia (trata ausência sem atribuir 0 silencioso)
        if tem_bio and valor_bio is not None:
            s_bio = _norm_log(valor_bio, max_valor_bio)
            if n_emp > 0:
                s_bio = min(1.0, s_bio + 0.08 * min(3, n_emp))
            componentes["relevancia_bioeconomia"] = round(s_bio, 4)
            ativs = ", ".join((b.get("principais_atividades") or [])[:3])
            fatores.append(f"Bioeconomia observada: R$ {valor_bio:,.0f} mil ({ativs})")
            if n_emp > 0:
                fatores.append(f"{n_emp} iniciativa(s) de bioeconomia mapeada(s)")
        else:
            componentes["relevancia_bioeconomia"] = None
            dados_ausentes.append("producao_bioeconomia_ibge")

        # 4. Clima / risco de fogo INPE (só disponível onde houve foco com atributo preenchido)
        if risco_fogo is not None and risco_fogo >= 0:
            componentes["clima_risco_fogo"] = round(min(1.0, risco_fogo), 4)
            fatores.append(f"Risco de fogo médio INPE: {risco_fogo:.2f}")
        else:
            componentes["clima_risco_fogo"] = None
            dados_ausentes.append("risco_fogo_meteorologico")

        det = deter_mun.get(cod, {}).get("desmatamento") or {}
        n_alertas_det = int(det.get("n_alertas") or 0)
        area_det_ha = float(det.get("area_ha") or 0.0)
        componentes["desmatamento_deter"] = round(_norm_log(area_det_ha, max_area_deter), 4)
        if n_alertas_det > 0:
            fatores.append(
                f"{n_alertas_det} alertas de desmatamento DETER em {rotulo_janela_deter} "
                f"({_milhar(area_det_ha)} ha, corte raso e mineração)"
            )
        else:
            fatores.append(
                f"Nenhum alerta de desmatamento DETER na janela de {rotulo_janela_deter}"
            )

        # Nota explícita sobre proximidade espacial
        dados_ausentes.append("poligonos_areas_produtivas")

        # Cálculo ponderado renormalizando pelos pesos dos critérios presentes
        soma_pesos = 0.0
        soma_pond = 0.0
        for k, peso in PESOS_CONFIG.items():
            val = componentes.get(k)
            if val is not None:
                soma_pond += peso * val
                soma_pesos += peso

        if soma_pesos < 0.5:
            score = None
            nivel = "dados_insuficientes"
            rotulo = "Dados insuficientes"
        else:
            score = round(soma_pond / soma_pesos, 4)
            # Regra territorial: prioridade muito alta exige presença simultânea de fogo e bioeconomia relevante
            if n_focos > 0 and tem_bio and score >= 0.62:
                nivel, rotulo = "muito_alta", "Prioridade muito alta"
            elif (n_focos > 0 and score >= 0.44) or score >= 0.52:
                nivel, rotulo = "alta", "Prioridade alta"
            elif score >= 0.25:
                nivel, rotulo = "moderada", "Prioridade moderada"
            else:
                nivel, rotulo = "baixa", "Prioridade baixa"

        fatores.append(
            "Cruzamento em nível municipal (código IBGE) — não comprova proximidade física entre foco e área produtiva."
        )

        fontes = []
        if q:
            fontes.append(
                {
                    "nome": "INPE Programa Queimadas (focos de calor)",
                    "url": queim["meta"].get("portal"),
                    "referencia": queim["meta"].get("gerado_em"),
                }
            )
        fontes.append(
            {
                "nome": "INPE DETER Amazônia (alertas de desmatamento)",
                "url": deter["meta"].get("portal"),
                "referencia": deter["meta"].get("data_atualizacao_deter"),
            }
        )
        for f in b.get("fontes", []):
            fontes.append(f)

        item = {
            "cod_ibge": cod,
            "municipio": info["nome"],
            "mesorregiao": info["mesorregiao"],
            "prioridade_codigo": nivel,
            "prioridade_rotulo": rotulo,
            "score_experimental": score,
            "n_focos": n_focos,
            "frp_medio": frp_med,
            "risco_fogo_medio": risco_fogo,
            "tem_dados_bioeconomia": tem_bio,
            "valor_bioeconomia_mil_reais": valor_bio,
            "quantidade_bioeconomia_t": qtd_bio,
            "principais_atividades": b.get("principais_atividades", []),
            "n_empreendimentos_mapeados": n_emp,
            "n_alertas_desmatamento_deter": n_alertas_det,
            "area_desmatamento_deter_ha": round(area_det_ha, 2),
            "distancia_producao_km": None,
            "tipo_cruzamento": "municipal_cod_ibge",
            "componentes": componentes,
            "dados_ausentes": dados_ausentes,
            "fatores": fatores,
            "fontes": fontes,
            "atualizado_em": datetime.now(timezone.utc).isoformat(),
        }
        municipios_out[cod] = item
        ranking.append(
            {
                "cod_ibge": cod,
                "municipio": info["nome"],
                "mesorregiao": info["mesorregiao"],
                "prioridade_codigo": nivel,
                "prioridade_rotulo": rotulo,
                "score_experimental": score if score is not None else -1.0,
                "n_focos": n_focos,
                "valor_bioeconomia_mil_reais": valor_bio,
                "principais_atividades": b.get("principais_atividades", [])[:3],
            }
        )

    ranking.sort(key=lambda r: (-r["score_experimental"], -r["n_focos"]))

    # Ranking agregado por região configurada
    ranking_regioes = []
    for r in reg["regioes"]:
        if r["id"] == "para_inteiro":
            continue
        muns = [municipios_out[c] for c in r["municipios_ibge"] if c in municipios_out]
        scores = [m["score_experimental"] for m in muns if m["score_experimental"] is not None]
        n_muito_alta = sum(1 for m in muns if m["prioridade_codigo"] == "muito_alta")
        n_alta = sum(1 for m in muns if m["prioridade_codigo"] == "alta")
        ranking_regioes.append(
            {
                "id": r["id"],
                "nome": r["nome"],
                "tipo": r["tipo"],
                "n_municipios": len(muns),
                "total_focos": sum(m["n_focos"] for m in muns),
                "valor_bioeconomia_mil_reais": round(
                    sum(m["valor_bioeconomia_mil_reais"] or 0.0 for m in muns), 2
                ),
                "score_medio": round(sum(scores) / len(scores), 4) if scores else None,
                "n_muito_alta": n_muito_alta,
                "n_alta": n_alta,
            }
        )
    ranking_regioes.sort(key=lambda x: (-(x["score_medio"] or 0), -x["total_focos"]))

    contagem = {
        "muito_alta": sum(1 for m in municipios_out.values() if m["prioridade_codigo"] == "muito_alta"),
        "alta": sum(1 for m in municipios_out.values() if m["prioridade_codigo"] == "alta"),
        "moderada": sum(1 for m in municipios_out.values() if m["prioridade_codigo"] == "moderada"),
        "baixa": sum(1 for m in municipios_out.values() if m["prioridade_codigo"] == "baixa"),
        "dados_insuficientes": sum(1 for m in municipios_out.values() if m["prioridade_codigo"] == "dados_insuficientes"),
    }

    payload = {
        "meta": {
            "projeto": "Floresta Viva AI",
            "modulo": "prioridade_territorial",
            "versao_metodologia": "prioridade_territorial_v1_experimental",
            "gerado_em": datetime.now(timezone.utc).isoformat(),
            "pesos_experimentais": PESOS_CONFIG,
            "janela_desmatamento_deter": {
                "inicio": janela_deter.get("inicio"),
                "fim": janela_deter.get("fim"),
                "dias": janela_deter.get("dias"),
                "classes": deter["meta"]["desmatamento"]["classes"],
                "medida": "area_ha",
                "area_ha_maxima_estado": round(max_area_deter, 2),
            },
            "aviso_metodologico": (
                "Indicador EXPERIMENTAL com pesos configuráveis, não validado cientificamente. "
                "Cruzamento feito por código IBGE municipal: não comprova proximidade física entre "
                "focos de calor e áreas produtivas. Critérios ausentes são excluídos da média ponderada "
                "em vez de receberem zero. O desmatamento DETER usa apenas corte raso e mineração; "
                "ausência de alerta na janela é zero observado, não dado ausente."
            ),
            "contagem_niveis": contagem,
        },
        "municipios": municipios_out,
        "ranking_municipios": ranking[:30],
        "ranking_regioes": ranking_regioes,
    }

    PROCESSED.mkdir(parents=True, exist_ok=True)
    SITE_DATA.mkdir(parents=True, exist_ok=True)
    text = json.dumps(payload, ensure_ascii=False, indent=2)
    (PROCESSED / "dados_prioridade.json").write_text(text, encoding="utf-8")
    (SITE_DATA / "dados_prioridade.json").write_text(text, encoding="utf-8")

    print(
        f"[ok] prioridade territorial: {contagem['muito_alta']} muito alta | "
        f"{contagem['alta']} alta | {contagem['moderada']} moderada | {contagem['baixa']} baixa"
    )
    return payload


if __name__ == "__main__":
    build()
