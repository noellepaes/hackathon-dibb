/* Floresta Viva AI — Plataforma de 3 Mapas Integrados (Bioeconomia, Queimadas, Prioridade)
 * Relacionamento por código IBGE de 7 dígitos; filtros de Região e Município compartilhados.
 * Fontes exibidas apenas na ficha ao clicar em um município ou registro.
 */
(() => {
  const URLS = {
    malha: "data/municipios_para.geojson",
    regioes: "data/regioes_para.json",
    bio: "data/dados_bioeconomia.json",
    prio: "data/dados_prioridade.json",
    queim: "data/dados_queimadas.json",
    deter: "data/dados_deter.json",
  };

  const $ = (id) => document.getElementById(id);
  const esc = (v) =>
    String(v ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  const fmtNum = (n, dec = 0) =>
    typeof n === "number" && Number.isFinite(n)
      ? n.toLocaleString("pt-BR", { maximumFractionDigits: dec, minimumFractionDigits: dec })
      : "—";

  const fmtMoedaMil = (v) => {
    if (typeof v !== "number" || !Number.isFinite(v)) return "—";
    if (v >= 1_000_000) return `R$ ${(v / 1_000_000).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} bi`;
    if (v >= 1_000) return `R$ ${(v / 1_000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi`;
    return `R$ ${fmtNum(v, 0)} mil`;
  };

  const fmtData = (iso) => {
    if (!iso) return "—";
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? String(iso) : d.toLocaleDateString("pt-BR");
  };

  // Paletas coerentes por módulo
  const CORES_BIO = ["#e8f3ea", "#c3e2c9", "#8bc79a", "#4b9c63", "#1d6b3b", "#0e4323"];
  const CORES_CADEIA = {
    "Açaí": "#2d6a4f",
    "Mandioca": "#6a994e",
    "Cacau": "#8c5a2b",
    "Castanha-do-pará": "#386641",
    "Extrativismo (babaçu/copaíba)": "#52b788",
    "Outras (guaraná)": "#74c69d",
  };
  const CORES_PRIO = {
    muito_alta: "#9b2226",
    alta: "#ca6702",
    moderada: "#e9c46a",
    baixa: "#52b788",
    dados_insuficientes: "#cbd5e1",
  };
  const CORES_EMP = {
    registro_confirmado: "#123D2B",
    certificacao_privada: "#1d4e89",
    sem_registro_localizado: "#64748b",
    em_verificacao: "#b45309",
    apoio: "#475569",
  };

  const estado = {
    aba: "bioeconomia",
    regiaoId: "para_inteiro",
    codIbge: "todos",
    bioIndicador: "valor_producao_mil_reais",
    bioCamadaEmp: "empreendimentos",
    prioFiltro: "todos",
    prioRankingModo: "municipios",
    dados: { malha: null, regioes: null, bio: null, prio: null, queim: null, deter: null },
    mapas: { bio: null, prio: null },
    camadas: { bioGeo: null, bioEmp: null, prioGeo: null },
  };

  async function init() {
    if (!$("plataforma-mapas")) return;

    try {
      const [malha, regioes, bio, prio, queim, deter] = await Promise.all([
        fetch(URLS.malha).then((r) => r.json()),
        fetch(URLS.regioes).then((r) => r.json()),
        fetch(URLS.bio).then((r) => r.json()),
        fetch(URLS.prio).then((r) => r.json()),
        fetch(URLS.queim).then((r) => r.json()),
        fetch(URLS.deter).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      ]);
      estado.dados = { malha, regioes, bio, prio, queim, deter };
      estado.consolidado = consolidar(null);

      popularFiltrosCompartilhados();
      rotularCamadasBio();
      ligarEventos();
      inicializarMapaBio();
      inicializarMapaPrio();
      renderAbaAtual();
    } catch (err) {
      console.error("Erro ao inicializar plataforma de mapas:", err);
    }
  }

  function regiaoAtual() {
    return (
      estado.dados.regioes.regioes.find((r) => r.id === estado.regiaoId) ||
      estado.dados.regioes.regioes[0]
    );
  }

  function codigosNaRegiao() {
    return new Set(regiaoAtual().municipios_ibge || []);
  }

  function consolidar(cods) {
    const total = Object.keys(estado.dados.regioes?.municipios || {}).length;
    const filtro = cods && cods.size < total ? cods : null;
    return window.FlorestaConsolidacao.consolidarProdutos(estado.dados.bio, estado.dados.queim?.alertas, filtro);
  }

  function rotuloJanelaDeter() {
    const dias = estado.dados.deter?.meta?.janela?.dias;
    if (!dias) return "DETER";
    const meses = Math.round(dias / 30);
    return meses >= 2 ? `DETER, ${meses} meses` : `DETER, ${dias} dias`;
  }

  function textoDesmatamentoDeter(cod) {
    const d = estado.dados.deter?.municipios?.[cod]?.desmatamento;
    if (!d) return "Sem dado";
    if (!d.n_alertas) return "Nenhum alerta na janela";
    return `${fmtNum(d.n_alertas)} alertas · ${fmtNum(d.area_ha, 0)} ha`;
  }

  function rotularCamadasBio() {
    document.querySelectorAll("#bio-camada-emp option[data-rotulo]").forEach((opt) => {
      const lista = estado.consolidado.camadas[opt.value] || [];
      opt.textContent = `${opt.dataset.rotulo} (${fmtNum(lista.length)})`;
    });
  }

  function popularFiltrosCompartilhados() {
    const selReg = $("filtro-regiao-global");
    const selMun = $("filtro-mun-global");
    if (!selReg || !selMun) return;

    selReg.innerHTML = "";
    for (const r of estado.dados.regioes.regioes) {
      const opt = document.createElement("option");
      opt.value = r.id;
      opt.textContent = r.nome;
      selReg.appendChild(opt);
    }

    atualizarOpcoesMunicipio();
  }

  function atualizarOpcoesMunicipio() {
    const selMun = $("filtro-mun-global");
    if (!selMun) return;
    const cods = codigosNaRegiao();
    const muns = Object.values(estado.dados.regioes.municipios)
      .filter((m) => cods.has(m.cod_ibge))
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

    const atual = estado.codIbge;
    selMun.innerHTML = '<option value="todos">Todos da região</option>';
    for (const m of muns) {
      const opt = document.createElement("option");
      opt.value = m.cod_ibge;
      opt.textContent = m.nome;
      selMun.appendChild(opt);
    }
    if (atual !== "todos" && cods.has(atual)) {
      selMun.value = atual;
    } else {
      estado.codIbge = "todos";
      selMun.value = "todos";
    }
  }

  function ligarEventos() {
    document.querySelectorAll("[data-mapa-aba]").forEach((btn) => {
      btn.addEventListener("click", () => trocarAba(btn.dataset.mapaAba));
    });

    $("filtro-regiao-global")?.addEventListener("change", (e) => {
      estado.regiaoId = e.target.value;
      atualizarOpcoesMunicipio();
      sincronizarComQueimadas();
      renderAbaAtual();
      if (estado.codIbge === "todos") mostrarResumoRegional();
    });

    $("filtro-mun-global")?.addEventListener("change", (e) => {
      estado.codIbge = e.target.value;
      sincronizarComQueimadas();
      renderAbaAtual();
      if (estado.codIbge !== "todos") {
        abrirFichaMunicipio(estado.codIbge);
      } else {
        mostrarResumoRegional();
      }
    });

    $("bio-indicador")?.addEventListener("change", (e) => {
      estado.bioIndicador = e.target.value;
      renderBio();
    });

    $("bio-camada-emp")?.addEventListener("change", (e) => {
      estado.bioCamadaEmp = e.target.value;
      renderEmpreendimentosBio();
    });

    $("prio-nivel-filtro")?.addEventListener("change", (e) => {
      estado.prioFiltro = e.target.value;
      renderPrio();
    });

    document.querySelectorAll("[data-prio-rank]").forEach((btn) => {
      btn.addEventListener("click", () => {
        estado.prioRankingModo = btn.dataset.prioRank;
        document.querySelectorAll("[data-prio-rank]").forEach((b) => b.classList.toggle("ativo", b === btn));
        renderRankingPrio();
      });
    });

    // Sincronizar quando usuário selecionar um alerta dentro do mapa de queimadas
    document.addEventListener("floresta:municipio-selecionado", (ev) => {
      const cod = ev.detail?.cod_ibge;
      if (cod && estado.dados.regioes?.municipios?.[cod]) {
        estado.codIbge = cod;
        const selMun = $("filtro-mun-global");
        if (selMun && [...selMun.options].some((o) => o.value === cod)) {
          selMun.value = cod;
        }
      }
    });
  }

  function trocarAba(aba) {
    estado.aba = aba;
    document.querySelectorAll("[data-mapa-aba]").forEach((b) => {
      const ativo = b.dataset.mapaAba === aba;
      b.classList.toggle("ativo", ativo);
      b.setAttribute("aria-selected", ativo ? "true" : "false");
    });

    ["bioeconomia", "queimadas", "prioridade"].forEach((id) => {
      const painel = $(`painel-mapa-${id}`);
      if (painel) painel.hidden = id !== aba;
    });

    sincronizarComQueimadas();
    renderAbaAtual();

    // Garantir redimensionamento correto dos mapas Leaflet após ficar visível
    setTimeout(() => {
      if (aba === "bioeconomia" && estado.mapas.bio) estado.mapas.bio.invalidateSize();
      if (aba === "prioridade" && estado.mapas.prio) estado.mapas.prio.invalidateSize();
      if (aba === "queimadas") window.FlorestaViva?.redimensionarMapa?.();
    }, 60);
  }

  function sincronizarComQueimadas() {
    document.dispatchEvent(
      new CustomEvent("floresta:filtro-territorial", {
        detail: {
          regiaoId: estado.regiaoId,
          codigosRegiao: [...codigosNaRegiao()],
          codIbge: estado.codIbge,
        },
      })
    );
  }

  function renderAbaAtual() {
    if (estado.aba === "bioeconomia") renderBio();
    if (estado.aba === "prioridade") renderPrio();
  }

  /* ======================== MAPA 1: BIOECONOMIA ======================== */

  function inicializarMapaBio() {
    const el = $("mapa-bioeconomia");
    if (!el || typeof L === "undefined") return;
    const m = L.map(el, { scrollWheelZoom: false }).setView([-4.2, -52.5], 6);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap",
      maxZoom: 16,
    }).addTo(m);
    estado.mapas.bio = m;
    estado.camadas.bioEmp = L.layerGroup().addTo(m);
  }

  function corBio(cod, maxVal) {
    const d = estado.dados.bio.municipios[cod];
    if (!d || !d.tem_dados_producao) return "#e2e8f0";

    if (estado.bioIndicador === "cadeia_principal") {
      return CORES_CADEIA[d.cadeia_principal] || "#74c69d";
    }
    if (estado.bioIndicador === "evolucao_valor_pct") {
      const ev = d.evolucao_valor_pct;
      if (ev == null) return "#e2e8f0";
      if (ev < 0) return "#d9b99b";
      if (ev < 25) return CORES_BIO[1];
      if (ev < 60) return CORES_BIO[2];
      if (ev < 120) return CORES_BIO[3];
      return CORES_BIO[5];
    }

    const val = d[estado.bioIndicador] || 0;
    if (val <= 0 || maxVal <= 0) return CORES_BIO[0];
    const ratio = Math.log1p(val) / Math.log1p(maxVal);
    const idx = Math.min(CORES_BIO.length - 1, Math.floor(ratio * CORES_BIO.length));
    return CORES_BIO[idx];
  }

  function renderBio() {
    const m = estado.mapas.bio;
    if (!m) return;

    const cods = codigosNaRegiao();
    const ind = estado.bioIndicador;
    const vals = [...cods]
      .map((c) => estado.dados.bio.municipios[c]?.[ind])
      .filter((v) => typeof v === "number" && v > 0);
    const maxVal = vals.length ? Math.max(...vals) : 1;

    if (estado.camadas.bioGeo) estado.camadas.bioGeo.remove();

    estado.camadas.bioGeo = L.geoJSON(estado.dados.malha, {
      style: (feat) => {
        const cod = feat.properties.cod_ibge;
        const naRegiao = cods.has(cod);
        const selecionado = estado.codIbge === cod;
        return {
          fillColor: naRegiao ? corBio(cod, maxVal) : "#f1f5f9",
          fillOpacity: naRegiao ? (selecionado ? 0.92 : 0.78) : 0.18,
          color: selecionado ? "#123D2B" : "#ffffff",
          weight: selecionado ? 2.5 : 0.8,
        };
      },
      onEachFeature: (feat, layer) => {
        const cod = feat.properties.cod_ibge;
        const d = estado.dados.bio.municipios[cod];
        const vTxt =
          ind === "cadeia_principal"
            ? d?.cadeia_principal || "Sem dados"
            : ind === "evolucao_valor_pct"
              ? d?.evolucao_valor_pct != null
                ? `${d.evolucao_valor_pct > 0 ? "+" : ""}${fmtNum(d.evolucao_valor_pct, 1)}%`
                : "—"
              : ind === "valor_producao_mil_reais"
                ? fmtMoedaMil(d?.valor_producao_mil_reais)
                : fmtNum(d?.[ind], 0);
        layer.bindTooltip(`<strong>${esc(feat.properties.nome)}</strong><br>${esc(vTxt)}`);
        layer.on("click", () => {
          estado.codIbge = cod;
          const sel = $("filtro-mun-global");
          if (sel && [...sel.options].some((o) => o.value === cod)) sel.value = cod;
          sincronizarComQueimadas();
          renderBio();
          renderFichaBioMunicipio(cod);
        });
      },
    }).addTo(m);

    renderLegendaBio();
    renderResumoBio(cods);
    renderListaBio(cods);
    renderEmpreendimentosBio();

    if (estado.codIbge !== "todos" && cods.has(estado.codIbge)) {
      renderFichaBioMunicipio(estado.codIbge);
    } else {
      renderFichaBioRegiao(cods);
    }
  }

  function renderEmpreendimentosBio() {
    const grp = estado.camadas.bioEmp;
    if (!grp) return;
    grp.clearLayers();
    if (estado.bioCamadaEmp === "nenhum") return;

    const cods = codigosNaRegiao();
    const lista = estado.consolidado.camadas[estado.bioCamadaEmp];

    for (const item of lista || []) {
      if (item.latitude == null || item.longitude == null) continue;
      if (item.cod_ibge && !cods.has(item.cod_ibge)) continue;
      const cor =
        estado.bioCamadaEmp === "empreendimentos"
          ? CORES_EMP[item.situacao_documental_codigo] || CORES_EMP.sem_registro_localizado
          : estado.bioCamadaEmp === "em_verificacao"
            ? CORES_EMP.em_verificacao
            : CORES_EMP.apoio;

      const marker = L.circleMarker([item.latitude, item.longitude], {
        radius: 7,
        color: "#fff",
        weight: 2,
        fillColor: cor,
        fillOpacity: 0.95,
      });
      marker.bindTooltip(`<strong>${esc(item.nome)}</strong><br>${esc(item.municipio)} · clique para ficha`);
      marker.on("click", () => renderFichaEmpreendimento(item, estado.bioCamadaEmp));
      marker.addTo(grp);
    }
  }

  function renderLegendaBio() {
    const el = $("legenda-bio");
    if (!el) return;
    if (estado.bioIndicador === "cadeia_principal") {
      el.innerHTML =
        '<span class="legenda-titulo">Cadeia principal (valor)</span>' +
        Object.entries(CORES_CADEIA)
          .map(([k, c]) => `<span><i class="bola" style="background:${c}"></i>${esc(k)}</span>`)
          .join("");
      return;
    }
    const labels = {
      valor_producao_mil_reais: "Valor observado (R$ mil)",
      quantidade_produzida_t: "Quantidade produzida (t)",
      area_colhida_ha: "Área colhida (ha)",
      evolucao_valor_pct: "Evolução 2021→2025 (%)",
    };
    el.innerHTML = `
      <span class="legenda-titulo">${esc(labels[estado.bioIndicador] || "")}</span>
      <span><i class="bola" style="background:${CORES_BIO[0]}"></i>Menor</span>
      <span><i class="bola" style="background:${CORES_BIO[2]}"></i>Médio</span>
      <span><i class="bola" style="background:${CORES_BIO[4]}"></i>Alto</span>
      <span><i class="bola" style="background:${CORES_BIO[5]}"></i>Máximo</span>
      <span><i class="bola" style="background:#e2e8f0"></i>Sem dado</span>
    `;
  }

  function renderResumoBio(cods) {
    const el = $("resumo-bio");
    if (!el) return;
    const { totais } = consolidar(cods);
    const val = totais.valor_mil_reais;
    const qtd = totais.quantidade_t;
    const emps = totais.n_iniciativas;
    el.innerHTML = `
      <span><strong>${fmtMoedaMil(val)}</strong> valor observado (${estado.dados.bio.meta.ano_referencia})</span>
      <span><strong>${fmtNum(qtd, 0)} t</strong> produção</span>
      <span><strong>${emps}</strong> empreendimentos mapeados</span>
    `;
  }

  function renderListaBio(cods) {
    const ol = $("lista-bio");
    const cont = $("contagem-bio");
    if (!ol) return;
    const ind = estado.bioIndicador === "cadeia_principal" ? "valor_producao_mil_reais" : estado.bioIndicador;
    const muns = [...cods]
      .map((c) => estado.dados.bio.municipios[c])
      .filter((m) => m && m.tem_dados_producao)
      .sort((a, b) => (b[ind] ?? -Infinity) - (a[ind] ?? -Infinity));

    if (cont) cont.textContent = `${muns.length} municípios`;
    ol.innerHTML = "";
    for (const m of muns.slice(0, 40)) {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = estado.codIbge === m.cod_ibge ? "ativo" : "";
      const valTxt =
        ind === "valor_producao_mil_reais"
          ? fmtMoedaMil(m.valor_producao_mil_reais)
          : ind === "evolucao_valor_pct"
            ? `${m.evolucao_valor_pct > 0 ? "+" : ""}${fmtNum(m.evolucao_valor_pct, 1)}%`
            : `${fmtNum(m[ind], 0)}`;
      btn.innerHTML = `<strong>${esc(m.municipio)}</strong> · ${esc(valTxt)} <small>(${esc(m.cadeia_principal || "—")})</small>`;
      btn.addEventListener("click", () => {
        estado.codIbge = m.cod_ibge;
        const sel = $("filtro-mun-global");
        if (sel && [...sel.options].some((o) => o.value === m.cod_ibge)) sel.value = m.cod_ibge;
        sincronizarComQueimadas();
        renderBio();
        renderFichaBioMunicipio(m.cod_ibge);
      });
      li.appendChild(btn);
      ol.appendChild(li);
    }
  }

  function renderFichaBioMunicipio(cod) {
    const ficha = $("ficha-bio");
    const m = estado.dados.bio.municipios[cod];
    if (!ficha || !m) return;

    const cadeiasHtml = Object.values(m.cadeias || {})
      .map(
        (c) =>
          `<li><strong>${esc(c.nome)}:</strong> ${fmtMoedaMil(c.valor_mil_reais)} (${fmtNum(c.participacao_pct, 1)}%) · ${fmtNum(c.quantidade_t, 0)} t</li>`
      )
      .join("");

    const serieHtml = (m.serie_anual || [])
      .map((s) => `<span>${s.ano}: ${fmtMoedaMil(s.valor_mil_reais)}</span>`)
      .join(" · ");

    const emps = consolidar(new Set([cod])).totais.iniciativas;
    const empsHtml = emps.length
      ? `<p><strong>Iniciativas e empreendimentos mapeados (${emps.length})</strong></p>
         <ul class="motivos">${emps
           .map(
             (e) =>
               `<li><button type="button" class="link-emp" data-emp-id="${esc(e.id)}">${esc(e.nome)}</button> · ${esc(e.cadeia_rotulo || e.cadeia)}${e.selos && e.selos.length ? ` · ${esc(e.selos.join(", "))}` : ""}</li>`
           )
           .join("")}</ul>`
      : "";

    const fontesHtml = (m.fontes || [])
      .map((f) =>
        f.url
          ? `<li><a href="${esc(f.url)}" target="_blank" rel="noopener noreferrer">${esc(f.nome)}</a> (${esc(f.referencia)})</li>`
          : `<li>${esc(f.nome)} (${esc(f.referencia)})</li>`
      )
      .join("");

    ficha.classList.remove("vazia");
    ficha.innerHTML = `
      <div class="ficha-topo">
        <h4>${esc(m.municipio)}</h4>
        <span class="ficha-ibge">IBGE ${esc(m.cod_ibge)}</span>
      </div>
      <dl>
        <dt>Mesorregião</dt><dd>${esc(m.mesorregiao)}</dd>
        <dt>Valor observado (${m.ano_referencia})</dt><dd>${fmtMoedaMil(m.valor_producao_mil_reais)}</dd>
        <dt>Quantidade produzida</dt><dd>${fmtNum(m.quantidade_produzida_t, 0)} t</dd>
        <dt>Área colhida (PAM)</dt><dd>${m.area_colhida_ha != null ? `${fmtNum(m.area_colhida_ha, 0)} ha` : "Não disponível"}</dd>
        <dt>Evolução (${esc(m.periodo_evolucao)})</dt><dd>${m.evolucao_valor_pct != null ? `${m.evolucao_valor_pct > 0 ? "+" : ""}${fmtNum(m.evolucao_valor_pct, 1)}%` : "—"}</dd>
      </dl>
      ${cadeiasHtml ? `<p><strong>Cadeias produtivas</strong></p><ul class="motivos">${cadeiasHtml}</ul>` : "<p>Sem produção registrada nas cadeias selecionadas.</p>"}
      ${serieHtml ? `<p class="serie-linha"><strong>Série:</strong> ${serieHtml}</p>` : ""}
      ${empsHtml}
      <div class="ficha-fontes">
        <p><strong>Fontes deste registro</strong></p>
        <ul>${fontesHtml}</ul>
        <p class="disclaimer">Produção econômica observada — não representa estimativa de potencial futuro.</p>
      </div>
    `;

    ficha.querySelectorAll("[data-emp-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const alvo = emps.find((x) => x.id === btn.dataset.empId);
        if (alvo) renderFichaEmpreendimento(alvo, "empreendimentos");
      });
    });
  }

  function renderFichaBioRegiao(cods) {
    const ficha = $("ficha-bio");
    if (!ficha) return;
    const reg = regiaoAtual();
    const muns = [...cods].map((c) => estado.dados.bio.municipios[c]).filter(Boolean);
    const { totais } = consolidar(cods);
    const val = totais.valor_mil_reais;
    const qtd = totais.quantidade_t;
    const comDados = muns.filter((m) => m.tem_dados_producao).length;

    ficha.classList.remove("vazia");
    ficha.innerHTML = `
      <h4>Resumo regional: ${esc(reg.nome)}</h4>
      <dl>
        <dt>Municípios</dt><dd>${muns.length} (${comDados} com produção registrada)</dd>
        <dt>Valor observado (${estado.dados.bio.meta.ano_referencia})</dt><dd>${fmtMoedaMil(val)}</dd>
        <dt>Quantidade total</dt><dd>${fmtNum(qtd, 0)} t</dd>
        <dt>Critério regional</dt><dd>${esc(reg.criterio)}</dd>
      </dl>
      <p class="disclaimer">Clique em um município no mapa ou na lista para abrir a ficha detalhada e as fontes oficiais.</p>
    `;
  }

  function renderFichaEmpreendimento(e, tipo) {
    const ficha = $("ficha-bio");
    if (!ficha) return;
    const fontes = (e.fontes_url || [])
      .map((u) => `<li><a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(u)}</a></li>`)
      .join("");

    ficha.classList.remove("vazia");
    ficha.innerHTML = `
      ${e.cod_ibge ? `<p><button type="button" class="link-emp" data-voltar-mun="${esc(e.cod_ibge)}">← Voltar para ${esc(e.municipio)}</button></p>` : ""}
      <h4>${esc(e.nome)}</h4>
      <dl>
        ${e.cadeia_rotulo ? `<dt>Cadeia</dt><dd>${esc(e.cadeia_rotulo)}</dd>` : ""}
        <dt>Município</dt><dd>${esc(e.municipio)}${e.cod_ibge ? ` (IBGE ${esc(e.cod_ibge)})` : ""}</dd>
        <dt>Categoria</dt><dd>${esc(e.categoria)}</dd>
        <dt>CNPJ</dt><dd>${esc(e.cnpj || "Não localizado / PF")}</dd>
        ${tipo === "empreendimentos" ? `<dt>Situação documental</dt><dd>${esc(e.situacao_documental)}</dd>` : ""}
        ${e.selo_ou_validacao ? `<dt>Selo / validação</dt><dd>${esc(e.selo_ou_validacao)}</dd>` : ""}
        ${e.registros_confirmados ? `<dt>Registros</dt><dd>${esc(e.registros_confirmados)}</dd>` : ""}
        ${e.enquadramento_bioeconomico ? `<dt>Enquadramento</dt><dd>${esc(e.enquadramento_bioeconomico)}</dd>` : ""}
        ${e.o_que_falta ? `<dt>Em verificação</dt><dd>${esc(e.o_que_falta)}</dd>` : ""}
        ${e.papel ? `<dt>Papel</dt><dd>${esc(e.papel)}</dd>` : ""}
        ${e.produtos ? `<dt>Produtos</dt><dd>${esc(e.produtos)}</dd>` : ""}
        <dt>Verificado em</dt><dd>${esc(e.data_verificacao || "—")}</dd>
      </dl>
      ${e.ressalva_enquadramento ? `<p class="disclaimer">${esc(e.ressalva_enquadramento)}</p>` : ""}
      <div class="ficha-fontes">
        <p><strong>Fontes deste registro</strong></p>
        <ul>${fontes || "<li>Fonte não informada</li>"}</ul>
        <p class="disclaimer">${esc(estado.dados.bio.meta.legenda_coordenada_empreendimentos)} Ausência de registro não indica ilegalidade.</p>
      </div>
    `;

    const btnVoltar = ficha.querySelector("[data-voltar-mun]");
    if (btnVoltar) {
      btnVoltar.addEventListener("click", () => renderFichaBioMunicipio(btnVoltar.dataset.voltarMun));
    }
  }

  /* ======================== MAPA 3: PRIORIDADE ======================== */

  function inicializarMapaPrio() {
    const el = $("mapa-prioridade");
    if (!el || typeof L === "undefined") return;
    const m = L.map(el, { scrollWheelZoom: false }).setView([-4.2, -52.5], 6);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap",
      maxZoom: 16,
    }).addTo(m);
    estado.mapas.prio = m;
  }

  function renderPrio() {
    const m = estado.mapas.prio;
    if (!m) return;
    const cods = codigosNaRegiao();

    if (estado.camadas.prioGeo) estado.camadas.prioGeo.remove();

    estado.camadas.prioGeo = L.geoJSON(estado.dados.malha, {
      style: (feat) => {
        const cod = feat.properties.cod_ibge;
        const d = estado.dados.prio.municipios[cod];
        const naRegiao = cods.has(cod);
        const passaFiltro = estado.prioFiltro === "todos" || d?.prioridade_codigo === estado.prioFiltro;
        const ativo = naRegiao && passaFiltro;
        const sel = estado.codIbge === cod;
        return {
          fillColor: ativo ? CORES_PRIO[d?.prioridade_codigo] || "#cbd5e1" : "#f1f5f9",
          fillOpacity: ativo ? (sel ? 0.92 : 0.8) : 0.16,
          color: sel ? "#111827" : "#ffffff",
          weight: sel ? 2.5 : 0.8,
        };
      },
      onEachFeature: (feat, layer) => {
        const cod = feat.properties.cod_ibge;
        const d = estado.dados.prio.municipios[cod];
        layer.bindTooltip(
          `<strong>${esc(feat.properties.nome)}</strong><br>${esc(d?.prioridade_rotulo || "—")} · ${d?.n_focos ?? 0} focos`
        );
        layer.on("click", () => {
          estado.codIbge = cod;
          const sel = $("filtro-mun-global");
          if (sel && [...sel.options].some((o) => o.value === cod)) sel.value = cod;
          sincronizarComQueimadas();
          renderPrio();
          renderFichaPrio(cod);
        });
      },
    }).addTo(m);

    renderResumoPrio(cods);
    renderRankingPrio();
    if (estado.codIbge !== "todos" && cods.has(estado.codIbge)) {
      renderFichaPrio(estado.codIbge);
    }
  }

  function renderResumoPrio(cods) {
    const el = $("resumo-prio");
    if (!el) return;
    const muns = [...cods].map((c) => estado.dados.prio.municipios[c]).filter(Boolean);
    const ma = muns.filter((x) => x.prioridade_codigo === "muito_alta").length;
    const al = muns.filter((x) => x.prioridade_codigo === "alta").length;
    const focos = muns.reduce((s, x) => s + (x.n_focos || 0), 0);
    el.innerHTML = `
      <span><strong>${ma}</strong> prioridade muito alta</span>
      <span><strong>${al}</strong> prioridade alta</span>
      <span><strong>${fmtNum(focos)}</strong> focos na região</span>
    `;
  }

  function renderRankingPrio() {
    const ol = $("lista-prio");
    if (!ol) return;
    const cods = codigosNaRegiao();
    ol.innerHTML = "";

    if (estado.prioRankingModo === "regioes") {
      for (const r of estado.dados.prio.ranking_regioes || []) {
        const li = document.createElement("li");
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = estado.regiaoId === r.id ? "ativo" : "";
        btn.innerHTML = `<strong>${esc(r.nome)}</strong> · ${r.n_muito_alta} muito alta · ${fmtNum(r.total_focos)} focos · ${fmtMoedaMil(r.valor_bioeconomia_mil_reais)}`;
        btn.addEventListener("click", () => {
          estado.regiaoId = r.id;
          $("filtro-regiao-global").value = r.id;
          atualizarOpcoesMunicipio();
          sincronizarComQueimadas();
          renderPrio();
        });
        li.appendChild(btn);
        ol.appendChild(li);
      }
      return;
    }

    const muns = [...cods]
      .map((c) => estado.dados.prio.municipios[c])
      .filter((x) => x && (estado.prioFiltro === "todos" || x.prioridade_codigo === estado.prioFiltro))
      .sort((a, b) => (b.score_experimental ?? -1) - (a.score_experimental ?? -1) || b.n_focos - a.n_focos);

    for (const d of muns.slice(0, 35)) {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = estado.codIbge === d.cod_ibge ? "ativo" : "";
      btn.innerHTML = `<span class="prio-dot" style="background:${CORES_PRIO[d.prioridade_codigo]}"></span><strong>${esc(d.municipio)}</strong> · ${d.n_focos} focos · ${fmtMoedaMil(d.valor_bioeconomia_mil_reais)}`;
      btn.addEventListener("click", () => {
        estado.codIbge = d.cod_ibge;
        const sel = $("filtro-mun-global");
        if (sel && [...sel.options].some((o) => o.value === d.cod_ibge)) sel.value = d.cod_ibge;
        sincronizarComQueimadas();
        renderPrio();
        renderFichaPrio(d.cod_ibge);
      });
      li.appendChild(btn);
      ol.appendChild(li);
    }
  }

  function renderFichaPrio(cod) {
    const ficha = $("ficha-prio");
    const d = estado.dados.prio.municipios[cod];
    if (!ficha || !d) return;

    const fatoresHtml = (d.fatores || []).map((f) => `<li>${esc(f)}</li>`).join("");
    const fontesHtml = (d.fontes || [])
      .map((f) =>
        f.url
          ? `<li><a href="${esc(f.url)}" target="_blank" rel="noopener noreferrer">${esc(f.nome)}</a></li>`
          : `<li>${esc(f.nome)}</li>`
      )
      .join("");

    ficha.classList.remove("vazia");
    ficha.innerHTML = `
      <div class="ficha-topo">
        <h4>${esc(d.municipio)}</h4>
        <span class="prio-pill" style="background:${CORES_PRIO[d.prioridade_codigo]}">${esc(d.prioridade_rotulo)}</span>
      </div>
      <dl>
        <dt>Código IBGE</dt><dd>${esc(d.cod_ibge)} · ${esc(d.mesorregiao)}</dd>
        <dt>Focos de calor (INPE)</dt><dd>${fmtNum(d.n_focos)}</dd>
        <dt>Desmatamento (${esc(rotuloJanelaDeter())})</dt><dd>${esc(textoDesmatamentoDeter(cod))}</dd>
        <dt>Bioeconomia (valor)</dt><dd>${fmtMoedaMil(d.valor_bioeconomia_mil_reais)}</dd>
        <dt>Quantidade produzida</dt><dd>${fmtNum(d.quantidade_bioeconomia_t, 0)} t</dd>
        <dt>Principais atividades</dt><dd>${esc((d.principais_atividades || []).join(", ") || "Sem dado")}</dd>
        <dt>Distância até produção</dt><dd>Não disponível (cruzamento municipal)</dd>
        <dt>Score experimental</dt><dd>${d.score_experimental != null ? d.score_experimental : "Dados insuficientes"}</dd>
        <dt>Atualizado em</dt><dd>${fmtData(d.atualizado_em)}</dd>
      </dl>
      <p><strong>Fatores da classificação</strong></p>
      <ul class="motivos">${fatoresHtml}</ul>
      <div class="ficha-fontes">
        <p><strong>Fontes deste registro</strong></p>
        <ul>${fontesHtml}</ul>
        <p class="disclaimer">${esc(estado.dados.prio.meta.aviso_metodologico)}</p>
      </div>
    `;
  }

  function abrirFichaMunicipio(cod) {
    if (estado.aba === "bioeconomia") renderFichaBioMunicipio(cod);
    if (estado.aba === "prioridade") renderFichaPrio(cod);
  }

  function mostrarResumoRegional() {
    if (estado.aba === "bioeconomia") renderFichaBioRegiao(codigosNaRegiao());
  }

  document.addEventListener("DOMContentLoaded", init);
})();
