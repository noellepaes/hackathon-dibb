from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
INTERIM = ROOT / "data" / "interim" / "deter_pa.json"
PROCESSED = ROOT / "data" / "processed"
SITE_DATA = ROOT / "site" / "data"

ROTULOS_CLASSE = {
    "DESMATAMENTO_CR": "Desmatamento com solo exposto",
    "DESMATAMENTO_VEG": "Desmatamento com vegetação",
    "MINERACAO": "Mineração",
    "DEGRADACAO": "Degradação",
    "CICATRIZ_DE_QUEIMADA": "Cicatriz de incêndio florestal",
    "CS_DESORDENADO": "Corte seletivo desordenado",
    "CS_GEOMETRICO": "Corte seletivo geométrico",
}

CLASSES_DESMATAMENTO = ("DESMATAMENTO_CR", "DESMATAMENTO_VEG", "MINERACAO")

TOLERANCIA_SIMPLIFICACAO = 0.0005
CASAS_COORDENADA = 4


def _area(v) -> float:
    try:
        return float(v or 0.0)
    except (TypeError, ValueError):
        return 0.0


def _dist_perp2(p, a, b) -> float:
    ax, ay = a
    bx, by = b
    px, py = p
    dx, dy = bx - ax, by - ay
    if dx == 0 and dy == 0:
        return (px - ax) ** 2 + (py - ay) ** 2
    t = ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)
    t = max(0.0, min(1.0, t))
    cx, cy = ax + t * dx, ay + t * dy
    return (px - cx) ** 2 + (py - cy) ** 2


def _douglas_peucker(pontos: list, tol2: float) -> list:
    if len(pontos) < 3:
        return list(pontos)
    manter = [False] * len(pontos)
    manter[0] = manter[-1] = True
    pilha = [(0, len(pontos) - 1)]
    while pilha:
        ini, fim = pilha.pop()
        if fim <= ini + 1:
            continue
        pior, d_pior = -1, 0.0
        for i in range(ini + 1, fim):
            d = _dist_perp2(pontos[i], pontos[ini], pontos[fim])
            if d > d_pior:
                pior, d_pior = i, d
        if d_pior > tol2:
            manter[pior] = True
            pilha.append((ini, pior))
            pilha.append((pior, fim))
    return [p for p, k in zip(pontos, manter) if k]


def _simplificar_anel(anel: list) -> list:
    if len(anel) < 4:
        return [[round(x, CASAS_COORDENADA), round(y, CASAS_COORDENADA)] for x, y in anel]
    simplificado = _douglas_peucker(anel, TOLERANCIA_SIMPLIFICACAO ** 2)
    if len(simplificado) < 4:
        simplificado = anel
    arredondado = [[round(x, CASAS_COORDENADA), round(y, CASAS_COORDENADA)] for x, y in simplificado]
    if arredondado[0] != arredondado[-1]:
        arredondado.append(list(arredondado[0]))
    return arredondado


def _simplificar_geometria(geom) -> dict | None:
    if not geom or geom.get("type") != "MultiPolygon":
        return None
    poligonos = []
    for poligono in geom.get("coordinates") or []:
        aneis = [_simplificar_anel(anel) for anel in poligono if anel]
        aneis = [a for a in aneis if len(a) >= 4]
        if aneis:
            poligonos.append(aneis)
    if not poligonos:
        return None
    return {"type": "MultiPolygon", "coordinates": poligonos}


def _vazio_desmatamento() -> dict:
    return {"n_alertas": 0, "area_km2": 0.0, "area_ha": 0.0, "ultima_data": None}


def build() -> dict:
    origem = json.loads(INTERIM.read_text(encoding="utf-8"))
    reg = json.loads((PROCESSED / "regioes_para.json").read_text(encoding="utf-8"))
    mun_info: dict[str, dict] = reg["municipios"]
    meta_coleta = origem["meta"]

    municipios: dict[str, dict] = {
        cod: {
            "cod_ibge": cod,
            "municipio": info["nome"],
            "mesorregiao": info["mesorregiao"],
            "n_alertas": 0,
            "area_km2": 0.0,
            "por_classe": {},
            "ultima_data": None,
            "desmatamento": _vazio_desmatamento(),
        }
        for cod, info in mun_info.items()
    }

    alertas: list[dict] = []
    sem_municipio: list[dict] = []
    classes: dict[str, dict] = {}
    feicoes: list[dict] = []
    pontos_originais = 0
    pontos_simplificados = 0

    for a in origem["alertas"]:
        cod = str(a.get("mun_geocod") or "").strip()
        classe = a.get("classname") or "SEM_CLASSE"
        area = _area(a.get("areamunkm"))
        registro = {
            "gid": a.get("gid"),
            "cod_ibge": cod or None,
            "municipio": mun_info[cod]["nome"] if cod in mun_info else a.get("municipality"),
            "municipio_deter": a.get("municipality"),
            "classe": classe,
            "classe_rotulo": ROTULOS_CLASSE.get(classe, classe),
            "data_imagem": a.get("view_date"),
            "mes_publicacao": a.get("publish_month"),
            "sensor": a.get("sensor"),
            "satelite": a.get("satellite"),
            "area_municipio_km2": round(area, 6),
            "area_uc_km2": round(_area(a.get("areauckm")), 6),
            "uc": a.get("uc"),
            "centro_bbox": a.get("centro_bbox"),
        }

        if cod not in municipios:
            sem_municipio.append(registro)
            continue
        alertas.append(registro)

        m = municipios[cod]
        m["n_alertas"] += 1
        m["area_km2"] += area
        c = m["por_classe"].setdefault(classe, {"n_alertas": 0, "area_km2": 0.0})
        c["n_alertas"] += 1
        c["area_km2"] += area
        if registro["data_imagem"] and (m["ultima_data"] is None or registro["data_imagem"] > m["ultima_data"]):
            m["ultima_data"] = registro["data_imagem"]

        g = classes.setdefault(classe, {"rotulo": ROTULOS_CLASSE.get(classe, classe), "n_alertas": 0, "area_km2": 0.0})
        g["n_alertas"] += 1
        g["area_km2"] += area

        if classe in CLASSES_DESMATAMENTO:
            d = m["desmatamento"]
            d["n_alertas"] += 1
            d["area_km2"] += area
            if registro["data_imagem"] and (d["ultima_data"] is None or registro["data_imagem"] > d["ultima_data"]):
                d["ultima_data"] = registro["data_imagem"]

            geom = a.get("geometria")
            if geom and geom.get("type") == "MultiPolygon":
                pontos_originais += sum(len(anel) for p in geom["coordinates"] for anel in p)
            simples = _simplificar_geometria(geom)
            if simples:
                pontos_simplificados += sum(len(anel) for p in simples["coordinates"] for anel in p)
                feicoes.append(
                    {
                        "type": "Feature",
                        "geometry": simples,
                        "properties": {
                            "g": registro["gid"],
                            "m": cod,
                            "c": classe,
                            "d": registro["data_imagem"],
                            "a": round(area, 4),
                        },
                    }
                )

    for m in municipios.values():
        m["area_km2"] = round(m["area_km2"], 4)
        for c in m["por_classe"].values():
            c["area_km2"] = round(c["area_km2"], 4)
        d = m["desmatamento"]
        d["area_ha"] = round(d["area_km2"] * 100.0, 2)
        d["area_km2"] = round(d["area_km2"], 4)
    for g in classes.values():
        g["area_km2"] = round(g["area_km2"], 4)

    ranking = sorted(
        (m for m in municipios.values() if m["n_alertas"] > 0),
        key=lambda m: (-m["n_alertas"], -m["area_km2"], m["municipio"]),
    )
    ranking_desmatamento = sorted(
        (m for m in municipios.values() if m["desmatamento"]["n_alertas"] > 0),
        key=lambda m: (-m["desmatamento"]["area_ha"], -m["desmatamento"]["n_alertas"], m["municipio"]),
    )

    n_desmatamento = sum(m["desmatamento"]["n_alertas"] for m in municipios.values())
    area_desmatamento_ha = round(sum(m["desmatamento"]["area_ha"] for m in municipios.values()), 2)

    meta = {
        "projeto": "Floresta Viva AI",
        "modulo": "deter",
        "gerado_em": datetime.now(timezone.utc).isoformat(),
        "fonte_principal": meta_coleta.get("fonte"),
        "portal": meta_coleta.get("portal"),
        "servico": meta_coleta.get("servico"),
        "camada": meta_coleta.get("camada"),
        "filtro": meta_coleta.get("filtro"),
        "baixado_em": meta_coleta.get("baixado_em"),
        "data_atualizacao_deter": meta_coleta.get("data_atualizacao_deter"),
        "janela": {
            "inicio": meta_coleta.get("inicio"),
            "fim": meta_coleta.get("fim"),
            "dias": meta_coleta.get("janela_dias"),
            "campo_data": "view_date (data da imagem de satélite)",
        },
        "n_alertas": len(alertas),
        "n_alertas_sem_municipio": len(sem_municipio),
        "n_municipios_com_alerta": len(ranking),
        "area_total_km2": round(sum(m["area_km2"] for m in municipios.values()), 4),
        "classes": dict(sorted(classes.items(), key=lambda kv: -kv[1]["n_alertas"])),
        "desmatamento": {
            "classes": list(CLASSES_DESMATAMENTO),
            "rotulos": [ROTULOS_CLASSE[c] for c in CLASSES_DESMATAMENTO],
            "n_alertas": n_desmatamento,
            "area_ha": area_desmatamento_ha,
            "n_municipios": len(ranking_desmatamento),
            "criterio": (
                "Subconjunto usado como medida de desmatamento: corte raso com solo exposto, corte raso "
                "com vegetação e mineração. Cicatriz de incêndio, degradação e corte seletivo ficam fora "
                "desse subconjunto e aparecem apenas em por_classe."
            ),
        },
        "vinculo_municipal": "Código IBGE informado pelo próprio DETER (campo mun_geocod).",
        "poligonos": {
            "arquivo": "deter_poligonos.json",
            "classes": list(CLASSES_DESMATAMENTO),
            "n_feicoes": len(feicoes),
            "tolerancia_graus": TOLERANCIA_SIMPLIFICACAO,
            "casas_decimais": CASAS_COORDENADA,
            "propriedades": {
                "g": "gid do alerta no DETER",
                "m": "codigo IBGE do municipio",
                "c": "classe do DETER",
                "d": "data da imagem (view_date)",
                "a": "area do alerta no municipio em km2",
            },
            "aviso": (
                "Polígonos simplificados (Douglas-Peucker) apenas para desenho em mapa. "
                "As áreas vêm do atributo original do INPE, não da geometria simplificada."
            ),
        },
        "disclaimer": (
            "O DETER é um sistema de alerta para apoio à fiscalização e não é a taxa oficial anual "
            "de desmatamento (PRODES). Cada alerta mantém a classe atribuída pelo INPE; cicatriz de "
            "incêndio e degradação não equivalem a desmatamento com solo exposto. Cobertura de nuvens "
            "pode atrasar detecções."
        ),
    }

    resumo_ranking = [
        {k: m[k] for k in ("cod_ibge", "municipio", "mesorregiao", "n_alertas", "area_km2")} for m in ranking
    ]
    resumo_desmatamento = [
        {
            "cod_ibge": m["cod_ibge"],
            "municipio": m["municipio"],
            "mesorregiao": m["mesorregiao"],
            "n_alertas": m["desmatamento"]["n_alertas"],
            "area_ha": m["desmatamento"]["area_ha"],
        }
        for m in ranking_desmatamento
    ]

    payload = {
        "meta": meta,
        "municipios": municipios,
        "ranking_municipios": resumo_ranking,
        "ranking_desmatamento": resumo_desmatamento,
    }

    PROCESSED.mkdir(parents=True, exist_ok=True)
    SITE_DATA.mkdir(parents=True, exist_ok=True)

    (SITE_DATA / "dados_deter.json").write_text(
        json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    (SITE_DATA / "deter_poligonos.json").write_text(
        json.dumps(
            {
                "type": "FeatureCollection",
                "meta": {k: meta[k] for k in ("gerado_em", "janela", "poligonos", "disclaimer")},
                "features": feicoes,
            },
            ensure_ascii=False,
        ),
        encoding="utf-8",
    )
    (PROCESSED / "dados_deter.json").write_text(
        json.dumps(
            {**payload, "alertas": alertas, "alertas_sem_municipio": sem_municipio},
            ensure_ascii=False,
            indent=2,
        ),
        encoding="utf-8",
    )

    print(
        f"[ok] DETER: {len(alertas)} alertas em {len(ranking)} municípios | "
        f"{len(sem_municipio)} sem município | janela {meta_coleta.get('inicio')} a {meta_coleta.get('fim')}"
    )
    print(
        f"[ok] desmatamento (CR + veg + mineração): {n_desmatamento} alertas | "
        f"{area_desmatamento_ha:,.2f} ha em {len(ranking_desmatamento)} municípios"
    )
    print(
        f"[ok] polígonos: {len(feicoes)} feições | {pontos_originais} -> {pontos_simplificados} vértices"
    )
    return payload


if __name__ == "__main__":
    build()
