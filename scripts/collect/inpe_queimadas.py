"""
Coleta focos de calor do INPE (Programa Queimadas) — CSV diário Brasil.
Filtra Pará e salva raw + interim.
"""

from __future__ import annotations

import argparse
import json
import sys
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

import pandas as pd
import requests
import urllib3

try:
    import certifi
    VERIFY = certifi.where()
except ImportError:
    VERIFY = True

urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)

ROOT = Path(__file__).resolve().parents[2]
RAW_DIR = ROOT / "data" / "raw" / "inpe_queimadas"
INTERIM_DIR = ROOT / "data" / "interim"
LOGS_DIR = ROOT / "logs"

CSV_URL = (
    "https://dataserver-coids.inpe.br/queimadas/queimadas/focos/csv/"
    "diario/Brasil/focos_diario_br_{yyyymmdd}.csv"
)
ESTADO = "PARÁ"
ESTADO_ID = 15


def _dates_back(n_days: int, end: date | None = None) -> list[date]:
    end = end or date.today()
    return [end - timedelta(days=i) for i in range(n_days)]


def download_day(day: date, session: requests.Session) -> Path | None:
    yyyymmdd = day.strftime("%Y%m%d")
    url = CSV_URL.format(yyyymmdd=yyyymmdd)
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    dest = RAW_DIR / f"focos_diario_br_{yyyymmdd}.csv"

    if dest.exists() and dest.stat().st_size > 0:
        return dest

    try:
        resp = session.get(url, timeout=120, verify=VERIFY)
    except requests.exceptions.SSLError:
        # Ambiente Windows/Python sem cadeia completa: fallback explícito só para dados abertos.
        print(f"[aviso] SSL falhou; tentando sem verificação de certificado: {yyyymmdd}", file=sys.stderr)
        resp = session.get(url, timeout=120, verify=False)
    if resp.status_code == 404:
        print(f"[aviso] arquivo não encontrado: {yyyymmdd}", file=sys.stderr)
        return None
    resp.raise_for_status()
    dest.write_bytes(resp.content)
    print(f"[ok] baixado {dest.name} ({len(resp.content)} bytes)")
    return dest


def load_and_filter_pa(path: Path) -> pd.DataFrame:
    df = pd.read_csv(path)
    # Normaliza colunas esperadas
    required = {"lat", "lon", "data_hora_gmt", "satelite", "municipio", "estado", "municipio_id"}
    missing = required - set(df.columns)
    if missing:
        raise ValueError(f"colunas ausentes em {path.name}: {sorted(missing)}")

    mask = df["estado"].astype(str).str.upper().str.strip() == ESTADO
    if not mask.any() and "estado_id" in df.columns:
        mask = df["estado_id"].astype(int) == ESTADO_ID

    pa = df.loc[mask].copy()
    pa["municipio_id"] = pa["municipio_id"].astype(str).str.replace(r"\.0$", "", regex=True).str.zfill(7)
    pa["fonte"] = "INPE Queimadas"
    pa["tipo_dado"] = "foco_calor"
    pa["arquivo_origem"] = path.name
    return pa


def collect(n_days: int = 3) -> tuple[pd.DataFrame, dict]:
    session = requests.Session()
    session.headers.update({"User-Agent": "FlorestaVivaAI/0.1 (hackathon; coleta dados abertos)"})

    frames: list[pd.DataFrame] = []
    meta_dias: list[dict] = []
    errors: list[str] = []

    for day in _dates_back(n_days):
        try:
            path = download_day(day, session)
            if path is None:
                errors.append(f"404:{day.isoformat()}")
                continue
            pa = load_and_filter_pa(path)
            frames.append(pa)
            meta_dias.append(
                {
                    "data": day.isoformat(),
                    "arquivo": path.name,
                    "focos_pa": int(len(pa)),
                    "status": "ok",
                }
            )
            print(f"[ok] {day.isoformat()}: {len(pa)} focos no Pará")
        except Exception as exc:  # noqa: BLE001 — collector isolado não deve derrubar tudo
            msg = f"{day.isoformat()}: {exc}"
            errors.append(msg)
            print(f"[erro] {msg}", file=sys.stderr)
            meta_dias.append({"data": day.isoformat(), "status": "erro", "erro": str(exc)})

    if not frames:
        raise RuntimeError("nenhum dia coletado com sucesso")

    all_pa = pd.concat(frames, ignore_index=True)
    # remove duplicatas pelo id do foco quando disponível
    if "id" in all_pa.columns:
        all_pa = all_pa.drop_duplicates(subset=["id"], keep="last")

    INTERIM_DIR.mkdir(parents=True, exist_ok=True)
    interim_csv = INTERIM_DIR / "focos_pa_inpe.csv"
    all_pa.to_csv(interim_csv, index=False)

    run_meta = {
        "fonte": "INPE Programa Queimadas",
        "tipo_dado": "foco_calor",
        "disclaimer": "Foco de calor não equivale a área queimada medida.",
        "portal": "https://data.inpe.br/queimadas/dados-abertos/",
        "baixado_em": datetime.now(timezone.utc).isoformat(),
        "janela_dias": n_days,
        "n_focos_pa": int(len(all_pa)),
        "dias": meta_dias,
        "erros": errors,
        "arquivo_interim": str(interim_csv.relative_to(ROOT)),
    }

    LOGS_DIR.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    log_path = LOGS_DIR / f"collect_inpe_{stamp}.json"
    log_path.write_text(json.dumps(run_meta, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[ok] interim: {interim_csv} ({len(all_pa)} focos)")
    return all_pa, run_meta


def main() -> None:
    parser = argparse.ArgumentParser(description="Coleta focos INPE Queimadas (Pará)")
    parser.add_argument("--dias", type=int, default=3, help="Janela de dias (padrão: 3)")
    args = parser.parse_args()
    collect(n_days=args.dias)


if __name__ == "__main__":
    main()
