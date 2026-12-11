(() => {
  "use strict";

  const CONFIG = {
    urlDados: "data/dados_queimadas.json",
    urlDeter: "data/dados_deter.json",
    urlDeterPoligonos: "data/deter_poligonos.json",
    centroInicial: [-3.8, -52.5],
    zoomInicial: 6,
    zoomAlerta: 8,
    maxAlertasNaLista: 80,
    atrasoBuscaMs: 200,
  };

  const CORES = (() => {
    const css = getComputedStyle(document.documentElement);
    const ler = (nome, reserva) => css.getPropertyValue(nome).trim() || reserva;
    return {
      P1: ler("--p1", "#9b2c2c"),
      P2: ler("--p2", "#c05621"),
      P3: ler("--p3", "#a36b14"),
      P4: ler("--p4", "#64748b"),
      deter: ler("--grafite", "#202820"),
    };
  })();

  const els = {
    stats: document.getElementById("hero-stats"),
    meta: document.getElementById("meta-linha"),
    lista: document.getElementById("lista-alertas"),
    ficha: document.getElementById("ficha"),
    filtroP: document.getElementById("filtro-prioridade"),
    filtroM: document.getElementById("filtro-municipio"),
    busca: document.getElementById("busca"),
    ano: document.getElementById("ano-atual"),
    carregando: document.getElementById("mapa-carregando"),
    contagem: document.getElementById("contagem-alertas"),
  };

  const estado = {
    dados: null,
    alertaAtivo: null,
    deter: null,
    deterPoligonosCarregados: false,
  };

  function esc(valor) {
    return String(valor ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function ouTraco(valor) {
    return valor === null || valor === undefined || valor === "" ? "—" : valor;
  }

  function fmtData(iso) {
    if (!iso) return "—";
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? "—" : d.toLocaleString("pt-BR");
  }

  function fmtNum(n) {
    return typeof n === "number" ? n.toLocaleString("pt-BR") : ouTraco(n);
  }

  function classePrio(p) {
    return /^P[1-4]$/.test(p) ? p : "P4";
  }

  function normalizar(txt) {
    return String(txt ?? "")
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase();
  }

  function debounce(fn, ms) {
    let t;
    return (...args) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...args), ms);
    };
  }

  const mapa = L.map("mapa", { scrollWheelZoom: false })
    .setView(CONFIG.centroInicial, CONFIG.zoomInicial);

  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    maxZoom: 18,
  }).addTo(mapa);

  const camadaFocos = L.layerGroup().addTo(mapa);
  const camadaDeter = L.layerGroup();

  mapa.on("click focus", () => mapa.scrollWheelZoom.enable());
  mapa.on("mouseout blur", () => mapa.scrollWheelZoom.disable());

  function fimCarregamento() {
    if (els.carregando) els.carregando.classList.add("oculto");
  }

  async function carregar() {
    els.meta.textContent = "Carregando dados…";

    const resp = await fetch(CONFIG.urlDados, { cache: "no-store" });
    if (!resp.ok) {
      els.meta.textContent =
        `Não foi possível carregar ${CONFIG.urlDados}. Rode o pipeline Python.`;
      fimCarregamento();
      document.dispatchEvent(new CustomEvent("floresta:erro"));
      return;
    }

    estado.dados = await resp.json();
    estado.deter = await fetch(CONFIG.urlDeter, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
    renderStats();
    popularMunicipios();
    render();
    prepararCamadaDeter();
    fimCarregamento();

    document.dispatchEvent(new CustomEvent("floresta:dados", { detail: estado.dados }));
  }

  function renderStats() {
    const m = estado.dados.meta || {};
    const cartoes = [
      [fmtNum(m.n_focos_total), "focos na janela"],
      [fmtNum(m.n_alertas_municipais), "municípios com foco"],
      [fmtNum(m.n_focos_no_mapa), "pontos no mapa"],
    ];

    els.stats.innerHTML = cartoes
      .map(([valor, rotulo]) => `<div><strong>${esc(valor)}</strong><span>${esc(rotulo)}</span></div>`)
      .join("");

    els.meta.textContent =
      `Atualizado em ${fmtData(m.gerado_em)} · Fonte: ${ouTraco(m.fonte_principal)}`;
  }

  function popularMunicipios() {
    const nomes = [...new Set(estado.dados.alertas.map((a) => a.municipio))]
      .sort((a, b) => a.localeCompare(b, "pt-BR"));

    const frag = document.createDocumentFragment();
    for (const nome of nomes) {
      const opt = document.createElement("option");
      opt.value = nome;
      opt.textContent = nome;
      frag.appendChild(opt);
    }
    els.filtroM.appendChild(frag);
  }

  function alertasFiltrados() {
    const p = els.filtroP.value;
    const mun = els.filtroM.value;
    const q = normalizar(els.busca.value.trim());

    return estado.dados.alertas.filter((a) => {
      if (estado.codigosRegiao && estado.codigosRegiao.size > 0 && !estado.codigosRegiao.has(String(a.cod_ibge))) {
        return false;
      }
      if (estado.codIbgeGlobal && estado.codIbgeGlobal !== "todos" && String(a.cod_ibge) !== estado.codIbgeGlobal) {
        return false;
      }
      if (p !== "todas" && a.prioridade !== p) return false;
      if (mun !== "todos" && a.municipio !== mun) return false;
      if (q && !normalizar(`${a.municipio} ${a.polo || ""}`).includes(q)) return false;
      return true;
    });
  }

  function render() {
    if (!estado.dados) return;

    const alertas = alertasFiltrados();
    if (els.contagem) {
      els.contagem.textContent = `${fmtNum(alertas.length)} de ${fmtNum(estado.dados.alertas.length)}`;
    }
    renderLista(alertas);
    renderFocos(new Set(alertas.map((a) => a.alerta_id)));

    if (estado.alertaAtivo && !alertas.some((a) => a.alerta_id === estado.alertaAtivo)) {
      limparFicha();
    }
  }

  function renderLista(alertas) {
    els.lista.innerHTML = "";

    if (alertas.length === 0) {
      const li = document.createElement("li");
      li.className = "lista-vazia";
      li.textContent = "Nenhum alerta encontrado para os filtros selecionados.";
      els.lista.appendChild(li);
      return;
    }

    const frag = document.createDocumentFragment();
    for (const a of alertas.slice(0, CONFIG.maxAlertasNaLista)) {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      const prio = classePrio(a.prioridade);

      btn.type = "button";
      btn.className = estado.alertaAtivo === a.alerta_id ? "ativo" : "";
      btn.setAttribute("aria-pressed", String(estado.alertaAtivo === a.alerta_id));
      btn.innerHTML =
        `<span class="prio ${prio}">${prio}</span>` +
        `<strong>${esc(a.municipio)}</strong> · ${esc(fmtNum(a.n_focos))} focos`;
      btn.addEventListener("click", () => selecionarAlerta(a));

      li.appendChild(btn);
      frag.appendChild(li);
    }
    els.lista.appendChild(frag);

    if (alertas.length > CONFIG.maxAlertasNaLista) {
      const li = document.createElement("li");
      li.className = "lista-mais";
      li.textContent =
        `Mostrando ${CONFIG.maxAlertasNaLista} de ${alertas.length} alertas. Use os filtros para refinar.`;
      els.lista.appendChild(li);
    }
  }

  function renderFocos(idsVisiveis) {
    camadaFocos.clearLayers();

    for (const f of estado.dados.focos) {
      if (!idsVisiveis.has(f.alerta_id)) continue;

      const ativo = f.alerta_id === estado.alertaAtivo;
      const marker = L.circleMarker([f.lat, f.lon], {
        radius: ativo ? 7 : 5,
        color: "#fff",
        weight: ativo ? 2 : 1,
        fillColor: CORES[classePrio(f.prioridade)],
        fillOpacity: 0.85,
      });

      marker.bindTooltip(
        `<strong>${esc(f.municipio)}</strong><br>` +
        `${esc(f.data_hora_gmt || "")}<br>${esc(f.satelite || "")}`
      );

      marker.on("click", () => {
        const alerta = estado.dados.alertas.find((a) => a.alerta_id === f.alerta_id);
        if (alerta) selecionarAlerta(alerta, false);
      });

      marker.addTo(camadaFocos);
    }
  }

  function rotuloJanelaDeter() {
    const dias = estado.deter?.meta?.janela?.dias;
    if (!dias) return "DETER";
    const meses = Math.round(dias / 30);
    return meses >= 2 ? `DETER, ${meses} meses` : `DETER, ${dias} dias`;
  }

  function textoDesmatamentoDeter(cod) {
    const d = estado.deter?.municipios?.[String(cod)]?.desmatamento;
    if (!d) return "Sem dado";
    if (!d.n_alertas) return "Nenhum alerta na janela";
    return `${fmtNum(d.n_alertas)} alertas · ${fmtNum(Math.round(d.area_ha))} ha`;
  }

  function prepararCamadaDeter() {
    if (!estado.deter) return;
    L.control
      .layers(null, { [`Desmatamento ${rotuloJanelaDeter()}`]: camadaDeter }, { collapsed: true })
      .addTo(mapa);
    mapa.on("overlayadd", (ev) => {
      if (ev.layer === camadaDeter) carregarPoligonosDeter();
    });
  }

  async function carregarPoligonosDeter() {
    if (estado.deterPoligonosCarregados) return;
    estado.deterPoligonosCarregados = true;
    try {
      const resp = await fetch(CONFIG.urlDeterPoligonos, { cache: "no-store" });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const gj = await resp.json();
      const classes = estado.deter?.meta?.classes || {};
      const muns = estado.deter?.municipios || {};
      L.geoJSON(gj, {
        renderer: L.canvas(),
        style: () => ({
          color: CORES.deter,
          weight: 1,
          fillColor: CORES.deter,
          fillOpacity: 0.35,
        }),
        onEachFeature: (feat, layer) => {
          const p = feat.properties || {};
          const nome = muns[p.m]?.municipio || "";
          const classe = classes[p.c]?.rotulo || p.c;
          layer.bindTooltip(
            `<strong>${esc(nome)}</strong><br>${esc(classe)}<br>` +
            `${esc(p.d || "")} · ${esc(fmtNum(p.a))} km²`
          );
        },
      }).addTo(camadaDeter);
    } catch (err) {
      console.error("[Floresta Viva AI] polígonos DETER", err);
      estado.deterPoligonosCarregados = false;
    }
  }

  function selecionarAlerta(a, centralizar = true) {
    estado.alertaAtivo = a.alerta_id;
    render();

    if (centralizar && a.geometria?.coordinates) {
      const [lon, lat] = a.geometria.coordinates;
      mapa.setView([lat, lon], CONFIG.zoomAlerta);
    }

    renderFicha(a);
    document.dispatchEvent(
      new CustomEvent("floresta:municipio-selecionado", { detail: { cod_ibge: String(a.cod_ibge) } })
    );
  }

  function renderFicha(a) {
    const prio = classePrio(a.prioridade);
    const lista = (arr) => (arr && arr.length ? arr.join(", ") : "—");

    const linhas = [
      ["Código IBGE", ouTraco(a.cod_ibge)],
      ["Polo", ouTraco(a.polo)],
      ["Período", `${fmtData(a.periodo?.inicio)} → ${fmtData(a.periodo?.fim)}`],
      ["Focos", fmtNum(a.n_focos)],
      [`Desmatamento (${rotuloJanelaDeter()})`, textoDesmatamentoDeter(a.cod_ibge)],
      ["Fonte", ouTraco(a.fonte_principal)],
      ["Satélites", lista(a.satelites)],
      ["FRP médio", ouTraco(a.frp_medio)],
      ["Risco de fogo médio", ouTraco(a.risco_fogo_medio)],
      ["Atividade exposta", lista(a.atividade_exposta)],
      ["Distância da produção", a.distancia_producao_km ?? "pendente (sem polígono)"],
      ["Score experimental", ouTraco(a.score_experimental)],
      ["Situação oficial", ouTraco(a.situacao_oficial?.nota)],
    ];

    const dl = linhas
      .map(([rotulo, valor]) => `<dt>${esc(rotulo)}</dt><dd>${esc(valor)}</dd>`)
      .join("");

    const motivos = (a.motivo_prioridade || [])
      .map((m) => `<li>${esc(m)}</li>`)
      .join("");

    els.ficha.classList.remove("vazia");
    els.ficha.innerHTML = `
      <h3>${esc(a.municipio)}</h3>
      <span class="prio ${prio}">Prioridade ${prio}</span>
      <dl>${dl}</dl>
      ${motivos ? `<p><strong>Motivo da classificação</strong></p><ul class="motivos">${motivos}</ul>` : ""}
      ${a.disclaimer ? `<p class="disclaimer">${esc(a.disclaimer)}</p>` : ""}
    `;
  }

  function limparFicha() {
    estado.alertaAtivo = null;
    els.ficha.classList.add("vazia");
    els.ficha.innerHTML =
      "<p>Selecione um alerta na lista ou um foco no mapa para ver os detalhes.</p>";
  }

  els.filtroP.addEventListener("change", render);
  els.filtroM.addEventListener("change", render);
  els.busca.addEventListener("input", debounce(render, CONFIG.atrasoBuscaMs));

  document.addEventListener("floresta:filtro-territorial", (ev) => {
    const d = ev.detail || {};
    estado.codigosRegiao = Array.isArray(d.codigosRegiao) ? new Set(d.codigosRegiao.map(String)) : null;
    estado.codIbgeGlobal = d.codIbge ? String(d.codIbge) : "todos";
    if (estado.dados) render();
  });

  if (els.ano) els.ano.textContent = new Date().getFullYear();

  window.FlorestaViva = {
    selecionarAlertaPorId(id) {
      if (!estado.dados) return;
      const alerta = estado.dados.alertas.find((a) => a.alerta_id === id);
      if (!alerta) return;
      els.filtroP.value = "todas";
      els.filtroM.value = "todos";
      els.busca.value = "";
      selecionarAlerta(alerta);
    },
    redimensionarMapa() {
      mapa.invalidateSize();
    },
  };

  carregar().catch((err) => {
    console.error("[Floresta Viva AI]", err);
    els.meta.textContent = "Erro ao carregar os dados. Tente recarregar a página.";
    fimCarregamento();
    document.dispatchEvent(new CustomEvent("floresta:erro"));
  });
})();