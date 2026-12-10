"""
Lê a planilha de empreendimentos da cadeia da mandioca no Pará (.xlsx)
e gera dados_bioeconomia.json para o site (sem usar o termo 'legalizada').
"""

from __future__ import annotations

import json
import re
import zipfile
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
FONTES_DIR = ROOT / "data" / "fontes"
PROCESSED = ROOT / "data" / "processed"
SITE_DATA = ROOT / "site" / "data"


def resolve_xlsx_path() -> Path:
    candidatos = [
        FONTES_DIR / "Bioeconomias_no_para(mandioca)_legalização.xlsx",
        FONTES_DIR / "Bioeconomias_no_para(mandioca)_legalizacao.xlsx",
    ]
    for p in candidatos:
        if p.exists():
            return p
    encontrados = sorted(FONTES_DIR.glob("*.xlsx"))
    if encontrados:
        return encontrados[0]
    raise FileNotFoundError(f"Nenhuma planilha .xlsx encontrada em {FONTES_DIR}")

NS = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}


def _col_index(ref: str) -> int:
    letters = "".join(ch for ch in ref if ch.isalpha())
    idx = 0
    for ch in letters:
        idx = idx * 26 + (ord(ch.upper()) - ord("A") + 1)
    return idx - 1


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


def _safe_float(v: str) -> float | None:
    if not v:
        return None
    try:
        return float(v.replace(",", "."))
    except ValueError:
        return None


def _safe_int(v: str) -> int | None:
    if not v:
        return None
    try:
        return int(float(v.replace(",", ".")))
    except ValueError:
        return None


def _split_urls(v: str) -> list[str]:
    if not v:
        return []
    return [u.strip() for u in re.split(r"\s*\|\s*", v) if u.strip()]


def _normalizar_situacao_documental(row: dict[str, str]) -> tuple[str, str, list[str]]:
    """
    Traduz os campos da planilha para linguagem de situação documental e certificações,
    evitando os termos 'legalizada' / 'ilegal'.
    Retorna (codigo, rotulo, selos_identificados).
    """
    selo_txt = f"{row.get('selo_ou_validacao', '')} {row.get('registros_legalizacao', '')}".lower()
    selos: list[str] = []
    if "ig inpi" in selo_txt or "indicação de procedência" in selo_txt:
        selos.append("IG INPI")
    if "adepará" in selo_txt or "adepara" in selo_txt:
        selos.append("Registro/Selo ADEPARÁ")
    if "orgânico" in selo_txt or "ocs" in selo_txt:
        selos.append("Orgânico MAPA (OCS)")
    if "empresa b" in selo_txt or "b lab" in selo_txt:
        selos.append("Empresa B (B Corp)")
    if "ocb/pa" in selo_txt:
        selos.append("Sistema OCB/PA")
    if "tipitix" in selo_txt:
        selos.append("Projeto Tipitix")
    if "resex" in selo_txt or "saúde e alegria" in selo_txt:
        selos.append("Agroindústria em Resex")

    reg = row.get("registros_legalizacao", "").strip()
    if reg:
        return "registro_confirmado", "Certificação ou registro setorial confirmado", selos
    if "Empresa B (B Corp)" in selos:
        return "certificacao_privada", "Certificação socioambiental (registro sanitário não localizado)", selos
    return "sem_registro_localizado", "CNPJ ativo; registro setorial não localizado em fontes públicas", selos


def _limpar_categoria(cat: str) -> str:
    return re.sub(r"\(Pessoa Física Legalizada\)", "(Pessoa Física com registro ADEPARÁ)", cat, flags=re.I).strip()


def build() -> dict:
    xlsx_path = resolve_xlsx_path()
    sheets = read_xlsx_sheets(xlsx_path)
    emp_rows = sheet_to_dicts(sheets.get("Empreendimentos", []))
    apoio_rows = sheet_to_dicts(sheets.get("Apoio e Governança", []))
    ver_rows = sheet_to_dicts(sheets.get("Em verificação", []))
    selos_rows = sheet_to_dicts(sheets.get("Selos e certificações", []))

    empreendimentos = []
    for r in emp_rows:
        sit_cod, sit_label, selos = _normalizar_situacao_documental(r)
        empreendimentos.append(
            {
                "id": r.get("id", ""),
                "nome": r.get("nome_empreendimento", ""),
                "razao_social": r.get("razao_social", ""),
                "cnpj": r.get("cnpj", "") or None,
                "categoria": _limpar_categoria(r.get("categoria_perfil", "")),
                "cadeia": "mandioca",
                "produtos": r.get("produtos_bioeconomicos", ""),
                "selo_ou_validacao": r.get("selo_ou_validacao", ""),
                "registros_confirmados": r.get("registros_legalizacao", "") or None,
                "situacao_documental_codigo": sit_cod,
                "situacao_documental": sit_label,
                "selos": selos,
                "enquadramento_bioeconomico": r.get("enquadramento_bioeconomico", "").lower() or None,
                "ressalva_enquadramento": r.get("ressalva_enquadramento", "") or None,
                "num_cooperados": _safe_int(r.get("num_cooperados", "")),
                "num_colaboradores": _safe_int(r.get("num_colaboradores", "")),
                "fonte_escala": r.get("fonte_escala", "") or None,
                "municipio": r.get("municipio", ""),
                "mesorregiao": r.get("mesorregiao_pa", ""),
                "endereco": r.get("endereco_completo", ""),
                "latitude": _safe_float(r.get("latitude", "")),
                "longitude": _safe_float(r.get("longitude", "")),
                "precisao_coordenada": r.get("precisao_coordenada", ""),
                "legenda_coordenada": r.get("legenda_coordenada", ""),
                "observacao": r.get("observacao", ""),
                "fontes_url": _split_urls(r.get("fonte_dado_url", "")),
                "data_verificacao": r.get("data_verificacao", ""),
            }
        )

    em_verificacao = []
    for r in ver_rows:
        em_verificacao.append(
            {
                "id": r.get("id", ""),
                "nome": r.get("nome_empreendimento", ""),
                "razao_social": r.get("razao_social", ""),
                "cnpj": r.get("cnpj", "") or None,
                "categoria": _limpar_categoria(r.get("categoria_perfil", "")),
                "cadeia": "mandioca",
                "produtos": r.get("produtos_bioeconomicos", ""),
                "situacao_documental_codigo": "em_verificacao",
                "situacao_documental": "Em verificação documental",
                "o_que_falta": r.get("o_que_falta", ""),
                "num_cooperados": _safe_int(r.get("num_cooperados", "")),
                "num_colaboradores": _safe_int(r.get("num_colaboradores", "")),
                "municipio": r.get("municipio", ""),
                "mesorregiao": r.get("mesorregiao_pa", ""),
                "endereco": r.get("endereco_completo", ""),
                "latitude": _safe_float(r.get("latitude", "")),
                "longitude": _safe_float(r.get("longitude", "")),
                "precisao_coordenada": r.get("precisao_coordenada", ""),
                "legenda_coordenada": r.get("legenda_coordenada", ""),
                "fontes_url": _split_urls(r.get("fonte_dado_url", "")),
                "data_verificacao": r.get("data_verificacao", ""),
            }
        )

    apoio_governanca = []
    for r in apoio_rows:
        apoio_governanca.append(
            {
                "id": r.get("id", ""),
                "nome": r.get("nome_empreendimento", ""),
                "razao_social": r.get("razao_social", ""),
                "cnpj": r.get("cnpj", "") or None,
                "categoria": r.get("categoria_perfil", ""),
                "papel": r.get("produtos_bioeconomicos", ""),
                "municipio": r.get("municipio", ""),
                "mesorregiao": r.get("mesorregiao_pa", ""),
                "endereco": r.get("endereco_completo", ""),
                "latitude": _safe_float(r.get("latitude", "")),
                "longitude": _safe_float(r.get("longitude", "")),
                "precisao_coordenada": r.get("precisao_coordenada", ""),
                "fontes_url": _split_urls(r.get("fonte_dado_url", "")),
                "data_verificacao": r.get("data_verificacao", ""),
            }
        )

    selos_glossario = []
    for r in selos_rows:
        selos_glossario.append(
            {
                "nome": r.get("selo_ou_registro", ""),
                "tipo": r.get("tipo", ""),
                "quem_emite": r.get("quem_emite", ""),
                "base_legal": r.get("base_legal", ""),
                "o_que_e": r.get("o_que_e", ""),
                "validade": r.get("validade", ""),
                "grau_de_conferencia": r.get("grau_de_conferencia", ""),
                "fontes_url": _split_urls(r.get("fonte_url", "")),
            }
        )

    com_registro = sum(1 for e in empreendimentos if e["situacao_documental_codigo"] == "registro_confirmado")
    com_cert_priv = sum(1 for e in empreendimentos if e["situacao_documental_codigo"] == "certificacao_privada")
    sem_reg = sum(1 for e in empreendimentos if e["situacao_documental_codigo"] == "sem_registro_localizado")

    payload = {
        "meta": {
            "projeto": "Floresta Viva AI",
            "modulo": "bioeconomia_mandioca",
            "gerado_em": datetime.now(timezone.utc).isoformat(),
            "arquivo_origem": str(xlsx_path.relative_to(ROOT)).replace("\\", "/"),
            "data_verificacao_base": "2026-12-08",
            "conferencia_adicional_web": {
                "data": "2026-12-09",
                "confirmados": [
                    "Manioca: Empresa B certificada desde ago/2022 (B Impact Score 83,4 — bcorporation.net).",
                    "COOMAC: Requerente da IG INPI Bragança (BR402019000001-1, concedida em 18/05/2021).",
                    "Associação Indígena Juruna Tubyá: Selo Artesanal ADEPARÁ concedido em 06/11/2025 (Agência Pará).",
                ],
            },
            "legenda_coordenada": "As coordenadas representam o centroide da sede municipal (IBGE), não o endereço exato do empreendimento.",
            "disclaimer": (
                "Ausência de registro setorial nas fontes públicas consultadas não indica irregularidade ou ilegalidade. "
                "Esta base apresenta situação documental e certificações localizadas."
            ),
            "totais": {
                "empreendimentos": len(empreendimentos),
                "com_registro_confirmado": com_registro,
                "com_certificacao_socioambiental": com_cert_priv,
                "sem_registro_localizado": sem_reg,
                "em_verificacao": len(em_verificacao),
                "apoio_governanca": len(apoio_governanca),
            },
        },
        "empreendimentos": empreendimentos,
        "em_verificacao": em_verificacao,
        "apoio_governanca": apoio_governanca,
        "selos": selos_glossario,
    }

    PROCESSED.mkdir(parents=True, exist_ok=True)
    SITE_DATA.mkdir(parents=True, exist_ok=True)
    text = json.dumps(payload, ensure_ascii=False, indent=2)
    (PROCESSED / "dados_bioeconomia.json").write_text(text, encoding="utf-8")
    (SITE_DATA / "dados_bioeconomia.json").write_text(text, encoding="utf-8")

    print(
        f"[ok] bioeconomia: {len(empreendimentos)} empreendimentos "
        f"({com_registro} registro confirmado, {com_cert_priv} cert. socioambiental, {sem_reg} sem reg. localizado) | "
        f"{len(em_verificacao)} em verificação | {len(apoio_governanca)} apoio"
    )
    return payload


if __name__ == "__main__":
    build()
