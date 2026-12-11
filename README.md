# Floresta Viva AI

Pipeline inicial (Etapa 0+1): coleta de focos de calor do INPE para o Pará e site estático com mapa e fichas.

## Requisitos

- Python 3.11+ (testado com 3.15)
- Pacotes em `requirements.txt`

```bash
py -m pip install -r requirements.txt
```

## Rodar a coleta e gerar o JSON

```bash
py scripts/run_etapa1.py --dias 3
```

Isso baixa CSVs diários do INPE, filtra o Pará, gera:

- `data/interim/focos_pa_inpe.csv`
- `data/processed/dados_queimadas.json`
- `site/data/dados_queimadas.json`

## Regerar os alertas de desmatamento (DETER)

Os alertas do DETER Amazônia são atualizados fora do `run_all.py`, em dois passos, na ordem:

```bash
py scripts/collect/inpe_deter.py
py scripts/transform/build_deter_json.py
```

O primeiro baixa do TerraBrasilis os alertas do Pará dos últimos 12 meses (`--dias` muda a janela) e grava
`data/raw/inpe_deter/` e `data/interim/deter_pa.json`. O segundo gera:

- `data/processed/dados_deter.json` (detalhe alerta por alerta)
- `site/data/dados_deter.json` (agregados por município)
- `site/data/deter_poligonos.json` (polígonos simplificados para o mapa)

`build_prioridade_json.py` lê `data/processed/dados_deter.json`, então rode esses dois passos antes dele.

## Abrir o site

O navegador bloqueia `fetch` em arquivos locais (`file://`). Use um servidor local:

```bash
py -m http.server 8080 --directory site
```

Depois abra http://localhost:8080

## Limites desta etapa

- Dado = **foco de calor**, não área queimada.
- Prioridade v0 é **experimental**.
- SEMAS/Ibama, FIRMS, MapBiomas e produção IBGE ainda não entram automaticamente.
