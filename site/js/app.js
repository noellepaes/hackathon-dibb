/* Floresta Viva AI — módulo de queimadas (Etapa 1) */
(() => {
  const CORES = { P1: "#9b2c2c", P2: "#c05621", P3: "#b7791f", P4: "#718096" };

  const els = {
    stats: document.getElementById("hero-stats"),
    meta: document.getElementById("meta-linha"),
    lista: document.getElementById("lista-alertas"),
    ficha: document.getElementById("ficha"),
    filtroP: document.getElementById("filtro-prioridade"),
    filtroM: document.getElementById("filtro-municipio"),
    busca: document.getElementById("busca"),
  };

  const mapa = L.map("mapa", { scrollWheelZoom: true }).setView([-3.8, -52.5], 6);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "&copy; OpenStreetMap",
    maxZoom: 18,
  }).addTo(mapa);

  const camadaFocos = L.layerGroup().addTo(mapa);
  let dados = null;
  let alertaAtivo = null;

  async function carregar() {
    const resp = await fetch("data/dados_queimadas.json", { cache: "no-store" });
    if (!resp.ok) {
      els.meta.textContent = "Não foi possível carregar data/dados_queimadas.json. Rode o pipeline Python.";
      return;
    }
    dados = await resp.json();
    renderStats();
    popularMunicipios();
    render();
  }

  function renderStats() {
    const m = dados.meta;
    els.stats.innerHTML = `
      <div><strong>${m.n_focos_total.toLocaleString("pt-BR")}</strong><span>focos (janela)</span></div>
      <div><strong>${m.n_alertas_municipais}</strong><span>municípios com foco</span></div>
      <div><strong>${m.n_focos_no_mapa}</strong><span>pontos no mapa</span></div>
    `;
    const gerado = m.gerado_em ? new Date(m.gerado_em).toLocaleString("pt-BR") : "—";
    els.meta.textContent = `Atualizado: ${gerado} · Fonte: ${m.fonte_principal}`;
  }

  function popularMunicipios() {
    const nomes = [...new Set(dados.alertas.map((a) => a.municipio))].sort((a, b) =>
      a.localeCompare(b, "pt-BR")
    );
    for (const nome of nomes) {
      const opt = document.createElement("option");
      opt.value = nome;
      opt.textContent = nome;
      els.filtroM.appendChild(opt);
    }
  }

  function alertasFiltrados() {
    const p = els.filtroP.value;
    const mun = els.filtroM.value;
    const q = els.busca.value.trim().toLowerCase();
    return dados.alertas.filter((a) => {
      if (p !== "todas" && a.prioridade !== p) return false;
      if (mun !== "todos" && a.municipio !== mun) return false;
      if (q && !`${a.municipio} ${a.polo || ""}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }

  function render() {
    const alertas = alertasFiltrados();
    const ids = new Set(alertas.map((a) => a.alerta_id));

    els.lista.innerHTML = "";
    for (const a of alertas.slice(0, 80)) {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = alertaAtivo === a.alerta_id ? "ativo" : "";
      btn.innerHTML = `<span class="prio ${a.prioridade}">${a.prioridade}</span><strong>${a.municipio}</strong> · ${a.n_focos} focos`;
      btn.addEventListener("click", () => selecionarAlerta(a));
      li.appendChild(btn);
      els.lista.appendChild(li);
    }

    camadaFocos.clearLayers();
    const focos = dados.focos.filter((f) => ids.has(f.alerta_id));
    for (const f of focos) {
      const cor = CORES[f.prioridade] || CORES.P4;
      const marker = L.circleMarker([f.lat, f.lon], {
        radius: 5,
        color: "#fff",
        weight: 1,
        fillColor: cor,
        fillOpacity: 0.85,
      });
      marker.bindTooltip(`${f.municipio}<br>${f.data_hora_gmt || ""}<br>${f.satelite || ""}`);
      marker.on("click", () => {
        const alerta = dados.alertas.find((a) => a.alerta_id === f.alerta_id);
        if (alerta) selecionarAlerta(alerta, false);
      });
      marker.addTo(camadaFocos);
    }
  }

  function selecionarAlerta(a, voar = true) {
    alertaAtivo = a.alerta_id;
    render();
    if (voar && a.geometria?.coordinates) {
      const [lon, lat] = a.geometria.coordinates;
      mapa.setView([lat, lon], 8);
    }
    const motivos = (a.motivo_prioridade || []).map((m) => `<li>${m}</li>`).join("");
    const atividades = (a.atividade_exposta || []).join(", ") || "—";
    els.ficha.classList.remove("vazia");
    els.ficha.innerHTML = `
      <h3>${a.municipio}</h3>
      <span class="prio ${a.prioridade}">${a.prioridade}</span>
      <dl>
        <dt>Código IBGE</dt><dd>${a.cod_ibge}</dd>
        <dt>Polo</dt><dd>${a.polo || "—"}</dd>
        <dt>Período</dt><dd>${fmt(a.periodo?.inicio)} → ${fmt(a.periodo?.fim)}</dd>
        <dt>Focos</dt><dd>${a.n_focos}</dd>
        <dt>Fonte</dt><dd>${a.fonte_principal}</dd>
        <dt>Satélites</dt><dd>${(a.satelites || []).join(", ") || "—"}</dd>
        <dt>FRP médio</dt><dd>${a.frp_medio ?? "—"}</dd>
        <dt>Risco fogo méd.</dt><dd>${a.risco_fogo_medio ?? "—"}</dd>
        <dt>Atividade exposta</dt><dd>${atividades}</dd>
        <dt>Distância produção</dt><dd>${a.distancia_producao_km ?? "pendente (sem polígono)"}</dd>
        <dt>Score experimental</dt><dd>${a.score_experimental}</dd>
        <dt>Situação oficial</dt><dd>${a.situacao_oficial?.nota || "—"}</dd>
      </dl>
      <p><strong>Motivo da classificação</strong></p>
      <ul class="motivos">${motivos}</ul>
      <p class="disclaimer">${a.disclaimer}</p>
    `;
  }

  function fmt(iso) {
    if (!iso) return "—";
    return new Date(iso).toLocaleString("pt-BR");
  }

  els.filtroP.addEventListener("change", render);
  els.filtroM.addEventListener("change", render);
  els.busca.addEventListener("input", render);

  carregar().catch((err) => {
    console.error(err);
    els.meta.textContent = "Erro ao carregar dados.";
  });
})();
