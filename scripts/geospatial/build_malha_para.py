"""
Baixa a malha municipal do Pará (GeoJSON) e a tabela de localidades (IBGE)
e gera municipios_para.geojson e regioes_para.json (agrupamentos configuráveis).
"""

from __future__ import annotations

import json
import ssl
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RAW_GEO = ROOT / "data" / "raw" / "geodata"
PROCESSED = ROOT / "data" / "processed"
SITE_DATA = ROOT / "site" / "data"

URL_MALHA = (
    "https://servicodados.ibge.gov.br/api/v3/malhas/estados/15"
    "?intrarregiao=municipio&formato=application/vnd.geo+json&qualidade=minima"
)
URL_LOCALIDADES = "https://servicodados.ibge.gov.br/api/v1/localidades/estados/15/municipios"

# Agrupamentos territoriais documentados do projeto (por código IBGE de 7 dígitos)
POLOS_CONFIG = {
    "transamazonica": {
        "nome": "Transamazônica",
        "tipo": "regiao_projeto",
        "criterio": "Eixo da rodovia BR-230 no Sudoeste Paraense citado na documentação do projeto.",
        "municipios_ibge": [
            "1500602",  # Altamira
            "1500859",  # Anapu
            "1501725",  # Brasil Novo
            "1504455",  # Medicilândia
            "1505486",  # Pacajá
            "1505650",  # Placas
            "1508159",  # Uruará
            "1508357",  # Vitória do Xingu
        ],
    },
    "tapajos": {
        "nome": "Região do Tapajós",
        "tipo": "regiao_projeto",
        "criterio": "Municípios da calha do rio Tapajós e eixo BR-163 no Oeste/Sudoeste do Pará.",
        "municipios_ibge": [
            "1501006",  # Aveiro
            "1501451",  # Belterra
            "1503606",  # Itaituba
            "1503754",  # Jacareacanga
            "1504752",  # Mojuí dos Campos
            "1505031",  # Novo Progresso
            "1506195",  # Rurópolis
            "1506807",  # Santarém
            "1508054",  # Trairão
        ],
    },
    "baixo_tocantins": {
        "nome": "Baixo Tocantins",
        "tipo": "regiao_integracao_pa",
        "criterio": "Região de Integração do Tocantins (Governo do Estado do Pará / FAPESPA).",
        "municipios_ibge": [
            "1500107",  # Abaetetuba
            "1500206",  # Acará
            "1501204",  # Baião
            "1501303",  # Barcarena
            "1502103",  # Cametá
            "1503309",  # Igarapé-Miri
            "1504000",  # Limoeiro do Ajuru
            "1504604",  # Mocajuba
            "1504703",  # Moju
            "1505207",  # Oeiras do Pará
            "1507957",  # Tailândia
        ],
    },
}


def _ssl_ctx():
    ctx = ssl.create_default_context()
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE
    return ctx


def _fetch_json(url: str) -> dict | list:
    req = urllib.request.Request(url, headers={"User-Agent": "FlorestaVivaAI/0.2"})
    with urllib.request.urlopen(req, context=_ssl_ctx(), timeout=90) as resp:
        return json.loads(resp.read().decode("utf-8"))


def _slug(txt: str) -> str:
    import unicodedata
    s = unicodedata.normalize("NFD", txt)
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    return s.lower().replace(" ", "_").replace("-", "_")


def build() -> None:
    RAW_GEO.mkdir(parents=True, exist_ok=True)
    PROCESSED.mkdir(parents=True, exist_ok=True)
    SITE_DATA.mkdir(parents=True, exist_ok=True)

    malha_raw = RAW_GEO / "ibge_malha_pa_municipios.geojson"
    locs_raw = RAW_GEO / "ibge_localidades_pa.json"

    if malha_raw.exists() and malha_raw.stat().st_size > 1000:
        malha = json.loads(malha_raw.read_text(encoding="utf-8"))
    else:
        malha = _fetch_json(URL_MALHA)
        malha_raw.write_text(json.dumps(malha, ensure_ascii=False), encoding="utf-8")

    if locs_raw.exists() and locs_raw.stat().st_size > 1000:
        locs = json.loads(locs_raw.read_text(encoding="utf-8"))
    else:
        locs = _fetch_json(URL_LOCALIDADES)
        locs_raw.write_text(json.dumps(locs, ensure_ascii=False, indent=2), encoding="utf-8")

    mun_info: dict[str, dict] = {}
    mesos: dict[str, list[str]] = {}

    for m in locs:
        cod = str(m["id"]).zfill(7)
        nome = m["nome"]
        micro = m.get("microrregiao") or {}
        meso = (micro.get("mesorregiao") or {}).get("nome", "Não informada")
        mun_info[cod] = {
            "cod_ibge": cod,
            "nome": nome,
            "mesorregiao": meso,
            "microrregiao": micro.get("nome", ""),
        }
        mesos.setdefault(meso, []).append(cod)

    # Enriquecer propriedades do GeoJSON com nome e mesorregião
    for feat in malha.get("features", []):
        props = feat.setdefault("properties", {})
        cod = str(props.get("codarea", "")).zfill(7)
        info = mun_info.get(cod, {"nome": cod, "mesorregiao": ""})
        props["cod_ibge"] = cod
        props["nome"] = info["nome"]
        props["mesorregiao"] = info["mesorregiao"]

    # Montar regiões configuráveis
    regioes = [
        {
            "id": "para_inteiro",
            "nome": "Pará inteiro",
            "tipo": "uf",
            "criterio": "Todos os 144 municípios do Estado do Pará (IBGE).",
            "municipios_ibge": sorted(mun_info.keys()),
        }
    ]

    # Mesorregiões IBGE (inclui Baixo Amazonas, Marajó, Nordeste Paraense, Sudeste Paraense, Sudoeste Paraense, Metropolitana)
    for meso_nome in sorted(mesos.keys()):
        rid = _slug(meso_nome)
        label = "Sul e Sudeste do Pará" if meso_nome == "Sudeste Paraense" else meso_nome
        regioes.append(
            {
                "id": rid,
                "nome": label,
                "tipo": "mesorregiao_ibge",
                "criterio": f"Mesorregião oficial do IBGE: {meso_nome}.",
                "municipios_ibge": sorted(mesos[meso_nome]),
            }
        )

    # Agrupamentos territoriais do projeto
    for pid, pcfg in POLOS_CONFIG.items():
        validos = [c for c in pcfg["municipios_ibge"] if c in mun_info]
        regioes.append(
            {
                "id": pid,
                "nome": pcfg["nome"],
                "tipo": pcfg["tipo"],
                "criterio": pcfg["criterio"],
                "municipios_ibge": sorted(validos),
            }
        )

    regioes_payload = {
        "meta": {
            "gerado_em": datetime.now(timezone.utc).isoformat(),
            "fonte": "IBGE — Malhas Territoriais v3 e Localidades v1 + agrupamentos territoriais documentados",
            "total_municipios": len(mun_info),
        },
        "regioes": regioes,
        "municipios": mun_info,
    }

    malha_str = json.dumps(malha, ensure_ascii=False)
    reg_str = json.dumps(regioes_payload, ensure_ascii=False, indent=2)

    (PROCESSED / "municipios_para.geojson").write_text(malha_str, encoding="utf-8")
    (SITE_DATA / "municipios_para.geojson").write_text(malha_str, encoding="utf-8")
    (PROCESSED / "regioes_para.json").write_text(reg_str, encoding="utf-8")
    (SITE_DATA / "regioes_para.json").write_text(reg_str, encoding="utf-8")

    print(f"[ok] malha PA: {len(malha.get('features', []))} municípios | {len(regioes)} regiões configuradas")


if __name__ == "__main__":
    build()
