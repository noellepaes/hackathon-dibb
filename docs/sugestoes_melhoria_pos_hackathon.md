# Sugestões de Melhoria Pós-Hackathon — Floresta Viva AI

Este documento registra o roteiro técnico e metodológico para evoluir o indicador de **Prioridade de Atenção Territorial** e a base de **Bioeconomia** após o hackathon, transformando a versão atual (triagem operacional transparente, v0) em um método cientificamente validado.

---

## 1. Por que o indicador atual é classificado como "EXPERIMENTAL"

No módulo atual (`scripts/transform/build_prioridade_json.py`), o índice é útil para triagem operacional, mas possui três limitações conhecidas que impedem chamá-lo de método científico validado:

1. **Pesos configuráveis não calibrados:** os pesos atuais (`intensidade_queimadas: 0.40`, `relevancia_bioeconomia: 0.35`, `recencia_queimadas: 0.15`, `clima_risco_fogo: 0.10`) foram definidos por critério inicial, sem calibração empírica nem consulta estruturada a especialistas.
2. **Escala municipal (código IBGE):** municípios no Pará possuem áreas muito extensas. Um foco de calor e um empreendimento no mesmo município podem estar a dezenas ou centenas de quilômetros de distância — o cruzamento municipal não comprova proximidade física.
3. **Normalização relativa à janela atual:** a normalização logarítmica usa o máximo observado na janela recente, não uma linha de base histórica sazonal.

---

## 2. Roteiro para validação científica do indicador (5 pilares)

### 2.1. Proximidade espacial real (sair do código IBGE para geometria)
- Cruzar as coordenadas dos focos de calor (INPE) diretamente com **polígonos oficiais** de áreas produtivas e territórios relevantes:
  - Unidades de Conservação (ICMBio / CNUC);
  - Florestas Estaduais e Unidades de Manejo Florestal / Concessões (IDEFLOR-Bio / SFB);
  - Terras Indígenas (FUNAI);
  - Projetos de Assentamento Agroextrativista — PAEs (Incra);
  - Imóveis rurais cadastrados (CAR / SICAR), quando aplicável.
- Substituir o cruzamento municipal por **distância real em km** (ex.: foco *dentro* do polígono, a `< 5 km`, `5–15 km`, ou `> 15 km`).

### 2.2. Modelo clássico de risco: Perigo × Exposição × Vulnerabilidade
Separar o indicador em três subíndices explícitos (referência metodológica IPCC / UNDRR):
- **Perigo (*Hazard*):** intensidade de focos (contagem + FRP), recência, risco de fogo INPE, dias sem chuva e **anomalia histórica**.
- **Exposição (*Exposure*):** valor da produção observada, área produtiva e número de empreendimentos/comunidades dentro do raio de influência.
- **Vulnerabilidade (*Vulnerability*):** sensibilidade ecológica e econômica da cadeia ao fogo (ex.: castanhais nativos têm recuperação em décadas) e capacidade local de resposta.

### 2.3. Normalização por área e por série histórica
- **Densidade espacial:** calcular focos por 1.000 km² usando a área oficial do município (IBGE), evitando que municípios extensos dominem o ranking apenas pelo tamanho territorial.
- **Anomalia histórica (z-score ou percentil):** baixar a série histórica do INPE BDQueimadas (últimos 5 a 10 anos por mês) para detectar quando a atividade de fogo está *anormal* para aquela região e época do ano.

### 2.4. Substituir pesos arbitrários por calibração ou método estruturado
- **Validação retrospectiva (*backtesting*):** reunir ocorrências históricas documentadas em que queimadas atingiram áreas produtivas ou causaram perdas e medir **precisão, recall e taxa de falso alarme** do modelo.
- **AHP (*Analytic Hierarchy Process*):** caso não haja base histórica suficiente de perdas, definir pesos via consulta estruturada a especialistas (SEMAS, IDEFLOR-Bio, Corpo de Bombeiros, Emater, pesquisadores), calculando o índice de consistência das respostas.
- **Análise de sensibilidade:** variar os pesos em ±20% e medir a estabilidade do ranking (ex.: correlação de Spearman no Top 10 / Top 20).

### 2.5. Transparência de incerteza e confiança do dado
- Manter a regra atual de **não atribuir zero silencioso a dados ausentes**.
- Adicionar um **selo de confiança do dado** em cada alerta:
  - *Alta:* foco + polígono confirmado + dados oficiais de produção;
  - *Média:* foco + ponto verificado do empreendimento;
  - *Baixa:* apenas cruzamento por código IBGE municipal.

---

## 3. Evolução da base de Bioeconomia

- **Integrar IBGE PPM (Tabela 3940 — Aquicultura)** para complementar PEVS 289 e PAM 5457 na cadeia de pirarucu/pesca.
- **Separar claramente a tipologia dos registros** (empresa, cooperativa, agroindústria familiar, área de manejo/concessão, comunidade ribeirinha, indicação geográfica, manifestação cultural).
- **Consolidar fontes primárias** para registros hoje baseados apenas em notícias (CNPJ via Receita Federal, CNPO/MAPA para orgânicos, ADEPARÁ, INPI, contratos IDEFLOR-Bio, acordos de pesca/PAE).
- **Resolver os 13 registros "Em verificação"** da planilha de mandioca antes de incorporá-los como confirmados.

---

## 4. Priorização sugerida

| Prioridade | Melhoria | Esforço estimado |
|---|---|---|
| 1 | Densidade de focos por 1.000 km² + separação visual Perigo × Exposição | Baixo |
| 2 | Análise de sensibilidade dos pesos (script automatizado) | Baixo |
| 3 | Cruzamento espacial com shapefiles oficiais (Flotas IDEFLOR-Bio e UCs ICMBio) | Médio |
| 4 | Série histórica INPE (5–10 anos) para cálculo de anomalia sazonal | Médio |
| 5 | Validação retrospectiva (*backtesting*) + painel AHP com especialistas | Alto (fase piloto/pesquisa) |
