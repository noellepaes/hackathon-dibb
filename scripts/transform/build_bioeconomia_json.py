"""
Consolida o módulo de Bioeconomia do Pará por código IBGE:
1. Produção oficial municipal IBGE SIDRA (PEVS 289 + PAM 5457, 2021-2025):
   Açaí (extrativo e cultivo), Castanha-do-pará, Cacau, Mandioca, Guaraná, Babaçu, Copaíba.
2. Base de empreendimentos da cadeia da mandioca (planilha .xlsx em data/fontes/),
   com situação documental e certificações (sem usar o termo 'legalizada').
Gera data/processed/dados_bioeconomia.json e site/data/dados_bioeconomia.json.
"""

from __future__ import annotations

import json
import re
import unicodedata
import zipfile
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RAW_BIO = ROOT / "data" / "raw" / "bioeconomia"
FONTES_DIR = ROOT / "data" / "fontes"
PROCESSED = ROOT / "data" / "processed"
SITE_DATA = ROOT / "site" / "data"

NS = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}

CADEIA_MAP = {
    "3403": ("acai", "Açaí (extrativo)", "PEVS 289"),
    "3405": ("castanha", "Castanha-do-pará", "PEVS 289"),
    "3439": ("extrativismo", "Babaçu (amêndoa)", "PEVS 289"),
    "3440": ("extrativismo", "Copaíba (óleo)", "PEVS 289"),
    "45982": ("acai", "Açaí (cultivo)", "PAM 5457"),
    "40138": ("cacau", "Cacau (amêndoa)", "PAM 5457"),
    "40119": ("mandioca", "Mandioca", "PAM 5457"),
    "40150": ("outras", "Guaraná (semente)", "PAM 5457"),
}

CADEIA_ROTULO = {
    "acai": "Açaí",
    "castanha": "Castanha-do-pará",
    "cacau": "Cacau",
    "mandioca": "Mandioca",
    "extrativismo": "Extrativismo (babaçu/copaíba)",
    "outras": "Outras (guaraná)",
}


def _norm(txt: str) -> str:
    s = unicodedata.normalize("NFD", str(txt or ""))
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    return re.sub(r"\s+", " ", s).strip().lower()


def _col_index(ref: str) -> int:
    letters = "".join(ch for ch in ref if ch.isalpha())
    idx = 0
    for ch in letters:
        idx = idx * 26 + (ord(ch.upper()) - ord("A") + 1)
    return idx - 1


def _find_xlsx_files() -> list[Path]:
    return sorted(p for p in FONTES_DIR.glob("*.xlsx") if not p.name.startswith("~$"))


CADEIA_PLANILHA_MAP = {
    "acai": ("acai", "Açaí"),
    "castanha": ("castanha", "Castanha-do-pará"),
    "cacau": ("cacau", "Cacau"),
    "mandioca": ("mandioca", "Mandioca"),
    "pirarucu e pesca": ("pesca_pirarucu", "Pirarucu e pesca"),
    "madeira sustentavel e manejo florestal": ("madeira_manejo", "Madeira sustentável e manejo florestal"),
}


def read_xlsx_sheets(path: Path) -> dict[str, list[list[str]]]:
    with zipfile.ZipFile(path) as z:
        names = set(z.namelist())
        shared: list[str] = []
        if "xl/sharedStrings.xml" in names:
            sroot = ET.fromstring(z.read("xl/sharedStrings.xml"))
            for si in sroot.findall("m:si", NS):
                shared.append("".join(t.text or "" for t in si.findall(".//m:t", NS)))
        wb = ET.fromstring(z.read("xl/workbook.xml"))
        sheet_names = [s.attrib.get("name", f"Sheet{i}") for i, s in enumerate(wb.findall(".//m:sheet", NS), 1)]
        result: dict[str, list[list[str]]] = {}
        for idx, sname in enumerate(sheet_names, 1):
            spath = f"xl/worksheets/sheet{idx}.xml"
            if spath not in names:
                continue
            root = ET.fromstring(z.read(spath))
            rows: list[list[str]] = []
            for row in root.findall(".//m:row", NS):
                cells: dict[int, str] = {}
                max_c = -1
                for c in row.findall("m:c", NS):
                    ci = _col_index(c.attrib.get("r", "A1"))
                    max_c = max(max_c, ci)
                    t = c.attrib.get("t")
                    v = c.find("m:v", NS)
                    is_el = c.find("m:is", NS)
                    if t == "s" and v is not None and v.text is not None:
                        val = shared[int(v.text)]
                    elif t == "inlineStr" and is_el is not None:
                        val = "".join(x.text or "" for x in is_el.findall(".//m:t", NS))
                    elif v is not None and v.text is not None:
                        val = v.text
                    else:
                        val = ""
                    cells[ci] = val.strip()
                if max_c >= 0:
                    line = [cells.get(i, "") for i in range(max_c + 1)]
                    if any(x for x in line):
                        rows.append(line)
            result[sname] = rows
    return result


def sheet_to_dicts(rows: list[list[str]]) -> list[dict[str, str]]:
    if not rows:
        return []
    header = [h.strip() for h in rows[0]]
    out: list[dict[str, str]] = []
    for r in rows[1:]:
        item = {header[i]: (r[i].strip() if i < len(r) else "") for i in range(len(header)) if header[i]}
        if any(item.values()):
            out.append(item)
    return out


def _safe_float(v) -> float | None:
    if v is None:
        return None
    s = str(v).strip()
    if s in {"", "-", "..", "...", "X"}:
        return None
    try:
        return float(s.replace(",", "."))
    except ValueError:
        return None


def _safe_int(v) -> int | None:
    f = _safe_float(v)
    return int(round(f)) if f is not None else None


def _split_urls(v: str) -> list[str]:
    if not v:
        return []
    return [u.strip() for u in re.split(r"\s*\|\s*", v) if u.strip()]


def _normalizar_situacao(row: dict[str, str]) -> tuple[str, str, list[str]]:
    reg_txt = (row.get("registros_legalizacao") or row.get("registros_confirmados") or "").strip()
    selo_raw = (row.get("selo_ou_validacao") or "").strip()
    selo_txt = f"{selo_raw} {reg_txt}".lower()
    selos: list[str] = []
    if "ig inpi" in selo_txt or "indicação de procedência" in selo_txt or "indicação geográfica" in selo_txt:
        selos.append("IG INPI")
    if "adepará" in selo_txt or "adepara" in selo_txt:
        selos.append("Registro/Selo ADEPARÁ")
    if "orgânico" in selo_txt or "organica" in selo_txt or "orgânica" in selo_txt or "ocs" in selo_txt:
        selos.append("Produção Orgânica")
    if "fair for life" in selo_txt or "fairtrade" in selo_txt:
        selos.append("Fair for Life / Fairtrade")
    if "selo nacional da agricultura familiar" in selo_txt:
        selos.append("Selo Nacional da Agricultura Familiar")
    if "empresa b" in selo_txt or "b lab" in selo_txt:
        selos.append("Empresa B (B Corp)")
    if "ocb/pa" in selo_txt:
        selos.append("Sistema OCB/PA")
    if "tipitix" in selo_txt:
        selos.append("Projeto Tipitix")
    if "resex" in selo_txt or "saúde e alegria" in selo_txt:
        selos.append("Agroindústria em Resex")
    if "concessão florestal" in selo_txt or "concessao florestal" in selo_txt:
        selos.append("Concessão Florestal (IDEFLOR-Bio)")
    if "acordo de pesca" in selo_txt or "acordo comunitário de pesca" in selo_txt:
        selos.append("Acordo de Pesca")
    if "ideflor-bio" in selo_txt and "Concessão Florestal (IDEFLOR-Bio)" not in selos:
        selos.append("Autorização/Gestão IDEFLOR-Bio")
    if "imaflora" in selo_txt:
        selos.append("Auditoria Imaflora")

    if reg_txt or selos:
        return "registro_confirmado", "Registro ou validação em fonte institucional", selos
    if "Empresa B (B Corp)" in selos:
        return "certificacao_privada", "Certificação socioambiental (registro sanitário não localizado)", selos
    return "sem_registro_localizado", "Sem registro setorial confirmado em fontes públicas", selos


def _limpar_categoria(cat: str) -> str:
    return re.sub(r"\(Pessoa Física Legalizada\)", "(Pessoa Física com registro ADEPARÁ)", cat, flags=re.I).strip()


def parse_sidra(mun_info: dict[str, dict]) -> tuple[dict[str, dict], int]:
    por_mun: dict[str, dict] = {}
    for cod, info in mun_info.items():
        por_mun[cod] = {
            "cod_ibge": cod,
            "municipio": info["nome"],
            "mesorregiao": info["mesorregiao"],
            "anos": {},
        }

    anos_vistos: set[int] = set()

    for fname, var_map in [
        ("pevs_289_pa.json", {"144": "quantidade_t", "145": "valor_mil_reais"}),
        ("pam_5457_pa.json", {"214": "quantidade_t", "215": "valor_mil_reais", "216": "area_ha"}),
    ]:
        fpath = RAW_BIO / fname
        if not fpath.exists():
            continue
        rows = json.loads(fpath.read_text(encoding="utf-8"))
        for r in rows[1:]:
            cod = str(r.get("D1C", "")).zfill(7)
            if cod not in por_mun:
                continue
            var_id = str(r.get("D2C", ""))
            campo = var_map.get(var_id)
            if not campo:
                continue
            ano = _safe_int(r.get("D3C"))
            prod_id = str(r.get("D4C", ""))
            val = _safe_float(r.get("V"))
            if ano is None or prod_id not in CADEIA_MAP or val is None:
                continue

            anos_vistos.add(ano)
            cadeia_id, _, _ = CADEIA_MAP[prod_id]
            d_ano = por_mun[cod]["anos"].setdefault(
                ano,
                {"valor_mil_reais": 0.0, "quantidade_t": 0.0, "area_ha": 0.0, "cadeias": {}},
            )
            d_ano[campo] += val
            d_cad = d_ano["cadeias"].setdefault(
                cadeia_id, {"valor_mil_reais": 0.0, "quantidade_t": 0.0, "area_ha": 0.0}
            )
            d_cad[campo] += val

    ano_ref = max(anos_vistos) if anos_vistos else 2025
    return por_mun, ano_ref


def build() -> dict:
    reg_path = PROCESSED / "regioes_para.json"
    if not reg_path.exists():
        raise FileNotFoundError("Rode scripts/geospatial/build_malha_para.py primeiro.")
    reg_data = json.loads(reg_path.read_text(encoding="utf-8"))
    mun_info: dict[str, dict] = reg_data["municipios"]
    nome_para_ibge = {_norm(v["nome"]): k for k, v in mun_info.items()}

    sidra_mun, ano_ref = parse_sidra(mun_info)

    xlsx_files = _find_xlsx_files()
    empreendimentos: list[dict] = []
    em_verificacao: list[dict] = []
    apoio_governanca: list[dict] = []
    emp_por_ibge: dict[str, list[dict]] = {}
    seen_ids: set[str] = set()

    for xlsx in xlsx_files:
        sheets = read_xlsx_sheets(xlsx)
        # Suporta aba "Empreendimentos" (planilha mandioca) e "empreendimentos" (planilha multi-cadeia revisada)
        emp_rows = sheet_to_dicts(sheets.get("Empreendimentos", [])) + sheet_to_dicts(
            sheets.get("empreendimentos", [])
        )
        for r in emp_rows:
            rid_raw = r.get("id", "").strip()
            rid = rid_raw
            if rid and rid in seen_ids:
                rid = f"{rid_raw}-REV"
            if rid:
                seen_ids.add(rid)

            cad_raw = _norm(r.get("cadeia", "") or "mandioca")
            cad_cod, cad_rotulo = CADEIA_PLANILHA_MAP.get(cad_raw, (cad_raw or "outras", r.get("cadeia", "Mandioca") or "Mandioca"))

            mun_raw = r.get("municipio", "").strip()
            mun_parts = [p.strip() for p in re.split(r"\s*;\s*", mun_raw) if p.strip()] or [""]
            cods = [nome_para_ibge.get(_norm(mp)) for mp in mun_parts]
            cod_principal = next((c for c in cods if c), None)

            sit_cod, sit_label, selos = _normalizar_situacao(r)
            item = {
                "id": rid,
                "nome": r.get("nome_empreendimento", ""),
                "razao_social": r.get("razao_social", ""),
                "cnpj": r.get("cnpj", "") or None,
                "categoria": _limpar_categoria(r.get("categoria_perfil", "")),
                "cadeia": cad_cod,
                "cadeia_rotulo": cad_rotulo,
                "produtos": r.get("produtos_bioeconomicos", ""),
                "selo_ou_validacao": r.get("selo_ou_validacao", "") or None,
                "registros_confirmados": (r.get("registros_legalizacao") or r.get("registros_confirmados") or "").strip() or None,
                "situacao_documental_codigo": sit_cod,
                "situacao_documental": sit_label,
                "selos": selos,
                "enquadramento_bioeconomico": r.get("enquadramento_bioeconomico", "").lower() or None,
                "ressalva_enquadramento": r.get("ressalva_enquadramento", "") or None,
                "num_cooperados": _safe_int(r.get("num_cooperados", "")),
                "num_colaboradores": _safe_int(r.get("num_colaboradores", "")),
                "cod_ibge": cod_principal,
                "municipio": mun_raw,
                "mesorregiao": r.get("mesorregiao_pa", "") or (mun_info[cod_principal]["mesorregiao"] if cod_principal else ""),
                "latitude": _safe_float(r.get("latitude", "")),
                "longitude": _safe_float(r.get("longitude", "")),
                "precisao_coordenada": r.get("precisao_coordenada", ""),
                "legenda_coordenada": r.get("legenda_coordenada", ""),
                "fontes_url": _split_urls(r.get("fonte_dado_url", "")),
                "data_verificacao": r.get("data_verificacao", ""),
                "arquivo_origem": xlsx.name,
            }
            empreendimentos.append(item)
            for c in {c for c in cods if c}:
                emp_por_ibge.setdefault(c, []).append(item)

        for r in sheet_to_dicts(sheets.get("Em verificação", [])):
            cod = nome_para_ibge.get(_norm(r.get("municipio", "")))
            em_verificacao.append(
                {
                    "id": r.get("id", ""),
                    "nome": r.get("nome_empreendimento", ""),
                    "cnpj": r.get("cnpj", "") or None,
                    "categoria": _limpar_categoria(r.get("categoria_perfil", "")),
                    "produtos": r.get("produtos_bioeconomicos", ""),
                    "o_que_falta": r.get("o_que_falta", ""),
                    "cod_ibge": cod,
                    "municipio": r.get("municipio", ""),
                    "mesorregiao": r.get("mesorregiao_pa", ""),
                    "latitude": _safe_float(r.get("latitude", "")),
                    "longitude": _safe_float(r.get("longitude", "")),
                    "precisao_coordenada": r.get("precisao_coordenada", ""),
                    "fontes_url": _split_urls(r.get("fonte_dado_url", "")),
                    "data_verificacao": r.get("data_verificacao", ""),
                }
            )

        for r in sheet_to_dicts(sheets.get("Apoio e Governança", [])):
            cod = nome_para_ibge.get(_norm(r.get("municipio", "")))
            apoio_governanca.append(
                {
                    "id": r.get("id", ""),
                    "nome": r.get("nome_empreendimento", ""),
                    "cnpj": r.get("cnpj", "") or None,
                    "categoria": r.get("categoria_perfil", ""),
                    "papel": r.get("produtos_bioeconomicos", ""),
                    "cod_ibge": cod,
                    "municipio": r.get("municipio", ""),
                    "latitude": _safe_float(r.get("latitude", "")),
                    "longitude": _safe_float(r.get("longitude", "")),
                    "fontes_url": _split_urls(r.get("fonte_dado_url", "")),
                    "data_verificacao": r.get("data_verificacao", ""),
                }
            )

    municipios_out: dict[str, dict] = {}
    anos_serie = sorted({a for m in sidra_mun.values() for a in m["anos"].keys()})
    ano_base = anos_serie[0] if anos_serie else ano_ref

    for cod, m in sidra_mun.items():
        d_ref = m["anos"].get(ano_ref)
        d_base = m["anos"].get(ano_base)

        valor_ref = round(d_ref["valor_mil_reais"], 2) if d_ref else None
        qtd_ref = round(d_ref["quantidade_t"], 2) if d_ref else None
        area_ref = round(d_ref["area_ha"], 2) if d_ref and d_ref["area_ha"] > 0 else None

        evolucao_pct = None
        if d_ref and d_base and d_base["valor_mil_reais"] > 0:
            evolucao_pct = round(
                ((d_ref["valor_mil_reais"] - d_base["valor_mil_reais"]) / d_base["valor_mil_reais"]) * 100.0,
                1,
            )

        cadeias_ref = {}
        principais: list[str] = []
        if d_ref and d_ref["cadeias"]:
            total_v = d_ref["valor_mil_reais"] or 0.0
            ordenado = sorted(d_ref["cadeias"].items(), key=lambda kv: -kv[1]["valor_mil_reais"])
            for cid, cvals in ordenado:
                if cvals["valor_mil_reais"] <= 0 and cvals["quantidade_t"] <= 0:
                    continue
                part = round((cvals["valor_mil_reais"] / total_v) * 100.0, 1) if total_v > 0 else 0.0
                cadeias_ref[cid] = {
                    "nome": CADEIA_ROTULO.get(cid, cid),
                    "valor_mil_reais": round(cvals["valor_mil_reais"], 2),
                    "quantidade_t": round(cvals["quantidade_t"], 2),
                    "area_ha": round(cvals["area_ha"], 2) if cvals["area_ha"] > 0 else None,
                    "participacao_pct": part,
                }
                principais.append(CADEIA_ROTULO.get(cid, cid))

        serie_anual = [
            {
                "ano": a,
                "valor_mil_reais": round(m["anos"][a]["valor_mil_reais"], 2),
                "quantidade_t": round(m["anos"][a]["quantidade_t"], 2),
                "area_ha": round(m["anos"][a]["area_ha"], 2) if m["anos"][a]["area_ha"] > 0 else None,
            }
            for a in sorted(m["anos"].keys())
        ]

        emps = emp_por_ibge.get(cod, [])
        municipios_out[cod] = {
            "cod_ibge": cod,
            "municipio": m["municipio"],
            "mesorregiao": m["mesorregiao"],
            "ano_referencia": ano_ref,
            "tem_dados_producao": d_ref is not None and (valor_ref or 0) > 0,
            "valor_producao_mil_reais": valor_ref,
            "quantidade_produzida_t": qtd_ref,
            "area_colhida_ha": area_ref,
            "evolucao_valor_pct": evolucao_pct,
            "periodo_evolucao": f"{ano_base}-{ano_ref}",
            "cadeia_principal": principais[0] if principais else None,
            "principais_atividades": principais,
            "cadeias": cadeias_ref,
            "serie_anual": serie_anual,
            "n_empreendimentos_mapeados": len(emps),
            "empreendimentos_ids": [e["id"] for e in emps],
            "fontes": [
                {
                    "nome": "IBGE SIDRA — PEVS (Tabela 289)",
                    "url": "https://sidra.ibge.gov.br/tabela/289",
                    "referencia": f"2021–{ano_ref}",
                },
                {
                    "nome": "IBGE SIDRA — PAM (Tabela 5457)",
                    "url": "https://sidra.ibge.gov.br/tabela/5457",
                    "referencia": f"2021–{ano_ref}",
                },
            ]
            + (
                [
                    {
                        "nome": "Base de empreendimentos da mandioca (equipe Floresta Viva AI)",
                        "url": emps[0]["fontes_url"][0] if emps[0].get("fontes_url") else None,
                        "referencia": emps[0].get("data_verificacao", "2026-12-08"),
                    }
                ]
                if emps
                else []
            ),
        }

    total_valor_pa = round(
        sum(m["valor_producao_mil_reais"] or 0.0 for m in municipios_out.values()), 2
    )
    total_qtd_pa = round(
        sum(m["quantidade_produzida_t"] or 0.0 for m in municipios_out.values()), 2
    )
    n_mun_com_dados = sum(1 for m in municipios_out.values() if m["tem_dados_producao"])

    payload = {
        "meta": {
            "projeto": "Floresta Viva AI",
            "modulo": "bioeconomia",
            "gerado_em": datetime.now(timezone.utc).isoformat(),
            "ano_referencia": ano_ref,
            "periodo_serie": f"{ano_base}-{ano_ref}",
            "unidades": {
                "valor_producao_mil_reais": "R$ mil (valor bruto observado)",
                "quantidade_produzida_t": "toneladas",
                "area_colhida_ha": "hectares (apenas lavouras PAM)",
                "evolucao_valor_pct": f"variação % do valor ({ano_base}→{ano_ref})",
            },
            "nota_metodologica": (
                "Os indicadores apresentam produção econômica observada (IBGE PEVS 289 e PAM 5457), "
                "não potencial econômico futuro. Dendê foi excluído conforme decisão metodológica da equipe. "
                "Ausência de registro setorial nos empreendimentos não indica ilegalidade."
            ),
            "legenda_coordenada_empreendimentos": (
                "As coordenadas dos empreendimentos representam o centroide da sede municipal (IBGE), "
                "não o endereço exato."
            ),
            "totais": {
                "municipios_para": len(municipios_out),
                "municipios_com_dados": n_mun_com_dados,
                "valor_total_mil_reais": total_valor_pa,
                "quantidade_total_t": total_qtd_pa,
                "empreendimentos": len(empreendimentos),
                "em_verificacao": len(em_verificacao),
                "apoio_governanca": len(apoio_governanca),
            },
        },
        "municipios": municipios_out,
        "empreendimentos": empreendimentos,
        "em_verificacao": em_verificacao,
        "apoio_governanca": apoio_governanca,
    }

    PROCESSED.mkdir(parents=True, exist_ok=True)
    SITE_DATA.mkdir(parents=True, exist_ok=True)
    text = json.dumps(payload, ensure_ascii=False, indent=2)
    (PROCESSED / "dados_bioeconomia.json").write_text(text, encoding="utf-8")
    (SITE_DATA / "dados_bioeconomia.json").write_text(text, encoding="utf-8")

    print(
        f"[ok] bioeconomia PA ({ano_ref}): {n_mun_com_dados}/{len(municipios_out)} municípios | "
        f"R$ {total_valor_pa:,.0f} mil | {len(empreendimentos)} empreendimentos | {len(em_verificacao)} em verificação"
    )
    return payload


if __name__ == "__main__":
    build()
