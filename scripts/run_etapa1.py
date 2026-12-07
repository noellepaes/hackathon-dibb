"""Orquestra Etapa 1: coleta INPE + geração do JSON do site."""

from __future__ import annotations

import argparse
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts" / "collect"))
sys.path.insert(0, str(ROOT / "scripts" / "transform"))

from inpe_queimadas import collect  # noqa: E402
from build_queimadas_json import build  # noqa: E402


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--dias", type=int, default=3)
    args = parser.parse_args()

    results = {"inicio": datetime.now(timezone.utc).isoformat(), "etapas": []}

    try:
        _, meta = collect(n_days=args.dias)
        results["etapas"].append({"nome": "collect_inpe", "status": "ok", "meta": meta})
    except Exception as exc:  # noqa: BLE001
        results["etapas"].append({"nome": "collect_inpe", "status": "erro", "erro": str(exc)})
        print(f"[falha] coleta: {exc}", file=sys.stderr)
        _write_log(results)
        sys.exit(1)

    try:
        payload = build()
        results["etapas"].append(
            {
                "nome": "build_queimadas_json",
                "status": "ok",
                "n_alertas": payload["meta"]["n_alertas_municipais"],
                "n_focos": payload["meta"]["n_focos_total"],
            }
        )
    except Exception as exc:  # noqa: BLE001
        results["etapas"].append({"nome": "build_queimadas_json", "status": "erro", "erro": str(exc)})
        print(f"[falha] build: {exc}", file=sys.stderr)
        _write_log(results)
        sys.exit(1)

    results["fim"] = datetime.now(timezone.utc).isoformat()
    results["status"] = "ok"
    _write_log(results)
    print("[ok] Etapa 1 concluída")


def _write_log(results: dict) -> None:
    log_dir = ROOT / "logs"
    log_dir.mkdir(parents=True, exist_ok=True)
    path = log_dir / f"run_etapa1_{datetime.now().strftime('%Y%m%d_%H%M%S')}.json"
    path.write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[log] {path}")


if __name__ == "__main__":
    main()
