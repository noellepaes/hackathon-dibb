"""
Coleta dados oficiais de bioeconomia do Pará via API IBGE SIDRA:
- PEVS Tabela 289 (extrativismo vegetal): Açaí (3403), Castanha-do-pará (3405), Babaçu (3439), Copaíba (3440)
- PAM Tabela 5457 (lavouras): Açaí (45982), Cacau (40138), Mandioca (40119), Guaraná (40150)
Anos: 2021 a 2025 | Recorte: municípios do Pará (n6/in n3 15).
"""

from __future__ import annotations

import json
import ssl
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RAW_BIO = ROOT / "data" / "raw" / "bioeconomia"

ANOS = "2021,2022,2023,2024,2025"

CONSULTAS = {
    "pevs_289_pa.json": (
        f"https://apisidra.ibge.gov.br/values/t/289/n6/in%20n3%2015"
        f"/v/144,145/p/{ANOS}/c193/3403,3405,3439,3440"
    ),
    "pam_5457_pa.json": (
        f"https://apisidra.ibge.gov.br/values/t/5457/n6/in%20n3%2015"
        f"/v/214,215,216/p/{ANOS}/c782/45982,40138,40119,40150"
    ),
}


def _ssl_ctx():
    ctx = ssl.create_default_context()
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE
    return ctx


def collect(force: bool = False) -> dict:
    RAW_BIO.mkdir(parents=True, exist_ok=True)
    meta = {
        "baixado_em": datetime.now(timezone.utc).isoformat(),
        "arquivos": {},
    }
    for fname, url in CONSULTAS.items():
        dest = RAW_BIO / fname
        if dest.exists() and dest.stat().st_size > 1000 and not force:
            data = json.loads(dest.read_text(encoding="utf-8"))
            print(f"[cache] {fname}: {len(data) - 1} registros")
        else:
            req = urllib.request.Request(url, headers={"User-Agent": "FlorestaVivaAI/0.2"})
            with urllib.request.urlopen(req, context=_ssl_ctx(), timeout=120) as resp:
                raw = resp.read().decode("utf-8")
            data = json.loads(raw)
            dest.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
            print(f"[ok] baixado {fname}: {len(data) - 1} registros")
        meta["arquivos"][fname] = {
            "url": url,
            "registros": max(0, len(data) - 1),
        }
    (RAW_BIO / "sidra_meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    return meta


if __name__ == "__main__":
    collect()
