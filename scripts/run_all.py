"""
Orquestrador modular do Floresta Viva AI.
Cada módulo roda de forma isolada (try/except): falha em uma fonte não derruba as demais.
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts" / "geospatial"))
sys.path.insert(0, str(ROOT / "scripts" / "collect"))
sys.path.insert(0, str(ROOT / "scripts" / "transform"))


def run_step(nome: str, fn) -> bool:
    try:
        fn()
        return True
    except Exception as exc:  # noqa: BLE001
        print(f"[erro] {nome}: {exc}", file=sys.stderr)
        return False


def main() -> None:
    parser = argparse.ArgumentParser(description="Pipeline completo Floresta Viva AI")
    parser.add_argument("--dias-queimadas", type=int, default=3)
    parser.add_argument("--pular-coleta-queimadas", action="store_true")
    parser.add_argument("--forcar-sidra", action="store_true")
    args = parser.parse_args()

    import build_malha_para
    import ibge_sidra_bioeconomia
    import build_bioeconomia_json
    import build_prioridade_json

    run_step("malha_para", build_malha_para.build)
    run_step("sidra_bioeconomia", lambda: ibge_sidra_bioeconomia.collect(force=args.forcar_sidra))
    run_step("build_bioeconomia", build_bioeconomia_json.build)

    if not args.pular_coleta_queimadas:
        import inpe_queimadas
        import build_queimadas_json
        if run_step("collect_inpe", lambda: inpe_queimadas.collect(n_days=args.dias_queimadas)):
            run_step("build_queimadas", build_queimadas_json.build)

    run_step("build_prioridade", build_prioridade_json.build)


if __name__ == "__main__":
    main()
