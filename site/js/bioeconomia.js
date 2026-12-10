/* Floresta Viva AI — Bioeconomia (Mapa 2) + Cruzamento Focos × Bioeconomia (Mapa 3) */
(() => {
  const URL_BIO = "data/dados_bioeconomia.json";
  const URL_FOGO = "data/dados_queimadas.json";

  const $ = (id) => document.getElementById(id);
  const esc = (v) =>
    String(v ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  const norm = (t) =>
    String(t ?? "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim()
      .toLowerCase();

  const estado = {
    bio: null,
    fogo: null,
    aba: "empreendimentos",
    filtroSituacao: "todos",
    filtroEnquadramento: "todos",
    mapaBio: null,
    camadaBio: null,
    mapaCruz: null,
    camadaCruz: null,
  };

  async function init() {
    const raiz = $("bio-base");
    if (!raiz) return;

    try {
      const [rBio, rFogo] = await Promise.all([
        fetch(URL_BIO, { cache: "no-store" }),
        fetch(URL_FOGO, { cache: "no-store" }).catch(() => null),
      ]);
      if (!rBio.ok) throw new Error(`Bio HTTP ${rBio.status}`);
      estado.bio = await rBio.json();
      if (rFogo && rFogo.ok) {
        estado.fogo = await rFogo.json();
      }

      ligarEventos();
      initMapaBio();
      renderResumo();
      renderListaEMapaBio();
      initMapaCruzamento();
      renderCruzamento();
    } catch (err) {
      console.error("Erro ao carregar bioeconomia:", err);
      const lista = $("bio-lista");
      if (lista) {
        lista.innerHTML =
          '<p class="bio-vazio">Não foi possível carregar a base de bioeconomia. Execute <code>py scripts/transform/build_bioeconomia_json.py</code>.</p>';
      }
    }
  }

  function ligarEventos() {
    document.querySelectorAll("[data-bio-aba]").forEach((btn) => {
      btn.addEventListener("click", () => {
        estado.aba = btn.dataset.bioAba;
        document.querySelectorAll("[data-bio-aba]").forEach((b) => {
          const ativo = b === btn;
          b.classList.toggle("ativo", ativo);
          b.setAttribute("aria-selected", ativo ? "true" : "false");
        });
        const filtros = $("bio-filtros-emp");
        if (filtros) filtros.hidden = estado.aba !== "empreendimentos";
        renderListaEMapaBio();
      });
    });

    const fSit = $("bio-filtro-situacao");
    const fEnq = $("bio-filtro-enquadramento");
    if (fSit) {
      fSit.addEventListener("change", () => {
        estado.filtroSituacao = fSit.value;
        renderListaEMapaBio();
      });
    }
    if (fEnq) {
      fEnq.addEventListener("change", () => {
        estado.filtroEnquadramento = fEnq.value;
        renderListaEMapaBio();
      });
    }
  }

  function initMapaBio() {
    const el = $("mapa-bioeconomia");
    if (!el || typeof L === "undefined") return;
    estado.mapaBio = L.map(el, { scrollWheelZoom: false }).setView([-2.4, -50.2], 6);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap",
      maxZoom: 18,
    }).addTo(estado.mapaBio);
    estado.camadaBio = L.layerGroup().addTo(estado.mapaBio);
  }

  function initMapaCruzamento() {
    const el = $("mapa-cruzamento");
    if (!el || typeof L === "undefined") return;
    estado.mapaCruz = L.map(el, { scrollWheelZoom: false }).setView([-3.2, -51.5], 6);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap",
      maxZoom: 18,
    }).addTo(estado.mapaCruz);
    estado.camadaCruz = L.layerGroup().addTo(estado.mapaCruz);
  }

  function renderResumo() {
    const t = estado.bio?.meta?.totais || {};
    const resumo = $("bio-resumo");
    if (!resumo) return;
    resumo.innerHTML = `
      <div class="bio-stat"><strong>${t.empreendimentos ?? 0}</strong><span>Empreendimentos</span></div>
      <div class="bio-stat"><strong>${(t.com_registro_confirmado ?? 0) + (t.com_certificacao_socioambiental ?? 0)}</strong><span>Com certificação ou registro</span></div>
      <div class="bio-stat"><strong>${t.sem_registro_localizado ?? 0}</strong><span>CNPJ ativo (registro não localizado)</span></div>
      <div class="bio-stat"><strong>${t.em_verificacao ?? 0}</strong><span>Em verificação</span></div>
      <div class="bio-stat"><strong>${t.apoio_governanca ?? 0}</strong><span>Apoio e governança</span></div>
    `;

    const aviso = $("bio-aviso-base");
    if (aviso && estado.bio?.meta?.disclaimer) {
      aviso.textContent = `${estado.bio.meta.disclaimer} ${estado.bio.meta.legenda_coordenada || ""}`;
    }
  }

  function itensAtuais() {
    if (!estado.bio) return [];
    if (estado.aba === "empreendimentos") {
      return (estado.bio.empreendimentos || []).filter((e) => {
        if (estado.filtroSituacao !== "todos" && e.situacao_documental_codigo !== estado.filtroSituacao) {
          return false;
        }
        if (estado.filtroEnquadramento !== "todos" && e.enquadramento_bioeconomico !== estado.filtroEnquadramento) {
          return false;
        }
        return true;
      });
    }
    if (estado.aba === "em_verificacao") return estado.bio.em_verificacao || [];
    return estado.bio.apoio_governanca || [];
  }

  function corPontoBio(e) {
    if (estado.aba === "em_verificacao") return "#d08a2e";
    if (estado.aba === "apoio_governanca") return "#6a4c9c";
    if (e.situacao_documental_codigo === "registro_confirmado") return "#1f7a4c";
    if (e.situacao_documental_codigo === "certificacao_privada") return "#2563eb";
    return "#6b7280";
  }

  function renderListaEMapaBio() {
    const container = $("bio-lista");
    if (!container || !estado.bio) return;
    const itens = itensAtuais();

    if (!itens.length) {
      container.innerHTML = '<p class="bio-vazio">Nenhum registro encontrado para os filtros selecionados.</p>';
    } else if (estado.aba === "empreendimentos") {
      container.innerHTML = itens.map(cardEmpreendimento).join("");
    } else if (estado.aba === "em_verificacao") {
      container.innerHTML = itens.map(cardVerificacao).join("");
    } else {
      container.innerHTML = itens.map(cardApoio).join("");
    }

    if (estado.camadaBio) {
      estado.camadaBio.clearLayers();
      for (const e of itens) {
        if (typeof e.latitude !== "number" || typeof e.longitude !== "number") continue;
        const cor = corPontoBio(e);
        const m = L.circleMarker([e.latitude, e.longitude], {
          radius: 8,
          color: "#ffffff",
          weight: 2,
          fillColor: cor,
          fillOpacity: 0.9,
        });
        const det = e.situacao_documental || e.categoria || "";
        m.bindPopup(
          `<strong>${esc(e.nome)}</strong><br>${esc(e.municipio)} (${esc(e.categoria)})<br>${esc(det)}<br><small>Coordenada: sede municipal (IBGE)</small>`
        );
        m.addTo(estado.camadaBio);
      }
    }
  }

  function renderCruzamento() {
    const painel = $("cruz-conclusao");
    if (!painel || !estado.bio) return;

    const alertasFogo = estado.fogo?.alertas || [];
    const fogoPorMun = new Map();
    for (const a of alertasFogo) {
      fogoPorMun.set(norm(a.municipio), a);
    }

    const todosBio = [
      ...(estado.bio.empreendimentos || []).map((e) => ({ ...e, _grupo: "Empreendimento" })),
      ...(estado.bio.em_verificacao || []).map((e) => ({ ...e, _grupo: "Em verificação" })),
    ];

    const bioPorMun = new Map();
    for (const b of todosBio) {
      const k = norm(b.municipio);
      const arr = bioPorMun.get(k) || [];
      arr.push(b);
      bioPorMun.set(k, arr);
    }

    const sobreposicoes = [];
    const bioSemFoco = [];

    for (const [k, listaBio] of bioPorMun.entries()) {
      const fogo = fogoPorMun.get(k);
      if (fogo) {
        sobreposicoes.push({ municipio: listaBio[0].municipio, fogo, bio: listaBio });
      } else {
        bioSemFoco.push({ municipio: listaBio[0].municipio, bio: listaBio });
      }
    }

    sobreposicoes.sort((a, b) => (b.fogo.n_focos || 0) - (a.fogo.n_focos || 0));

    if (estado.camadaCruz) {
      estado.camadaCruz.clearLayers();

      // 1. Municípios só com focos (fundo contextual)
      for (const a of alertasFogo) {
        if (bioPorMun.has(norm(a.municipio))) continue;
        const c = a.geometria?.coordinates;
        if (!c) continue;
        L.circleMarker([c[1], c[0]], {
          radius: 5,
          color: "#ffffff",
          weight: 1,
          fillColor: "#d97706",
          fillOpacity: 0.45,
        })
          .bindTooltip(`${a.municipio}: ${a.n_focos} focos (${a.prioridade})`)
          .addTo(estado.camadaCruz);
      }

      // 2. Bioeconomia sem foco na janela
      for (const item of bioSemFoco) {
        const ref = item.bio.find((x) => typeof x.latitude === "number");
        if (!ref) continue;
        L.circleMarker([ref.latitude, ref.longitude], {
          radius: 7,
          color: "#ffffff",
          weight: 2,
          fillColor: "#1f7a4c",
          fillOpacity: 0.9,
        })
          .bindPopup(
            `<strong>${esc(item.municipio)}</strong><br>Sem focos de calor na janela atual.<br>Bioeconomia: ${esc(item.bio.map((x) => x.nome).join(", "))}`
          )
          .addTo(estado.camadaCruz);
      }

      // 3. Sobreposições (foco + bioeconomia no mesmo município)
      for (const s of sobreposicoes) {
        const ref = s.bio.find((x) => typeof x.latitude === "number");
        const lat = ref ? ref.latitude : s.fogo.geometria?.coordinates?.[1];
        const lon = ref ? ref.longitude : s.fogo.geometria?.coordinates?.[0];
        if (typeof lat !== "number" || typeof lon !== "number") continue;
        L.circleMarker([lat, lon], {
          radius: 12,
          color: "#ffffff",
          weight: 2.5,
          fillColor: "#b91c1c",
          fillOpacity: 0.92,
        })
          .bindPopup(
            `<strong>SOBREPOSIÇÃO: ${esc(s.municipio)}</strong><br>Focos de calor na janela: <strong>${s.fogo.n_focos}</strong> (${esc(s.fogo.prioridade)})<br>Bioeconomia (${s.bio.length}): ${esc(s.bio.map((x) => x.nome).join(", "))}`
          )
          .addTo(estado.camadaCruz);
      }
    }

    const totalFocosSobre = sobreposicoes.reduce((acc, s) => acc + (s.fogo.n_focos || 0), 0);
    const totalEmpSobre = sobreposicoes.reduce((acc, s) => acc + s.bio.length, 0);

    const listaHtml = sobreposicoes.length
      ? `<ul class="cruz-lista">${sobreposicoes
          .map(
            (s) =>
              `<li><strong>${esc(s.municipio)}</strong> — ${s.fogo.n_focos} focos (${esc(s.fogo.prioridade)}) · ${esc(
                s.bio.map((x) => x.nome).join(", ")
              )}</li>`
          )
          .join("")}</ul>`
      : '<p class="bio-vazio">Nenhuma sobreposição municipal detectada na janela atual.</p>';

    painel.innerHTML = `
      <h3>Conclusão do cruzamento</h3>
      <div class="cruz-kpis">
        <div><strong>${sobreposicoes.length}</strong><span>municípios com sobreposição</span></div>
        <div><strong>${totalFocosSobre.toLocaleString("pt-BR")}</strong><span>focos nesses municípios</span></div>
        <div><strong>${totalEmpSobre}</strong><span>empreendimentos/candidatos expostos</span></div>
      </div>
      <p class="cruz-texto">
        ${
          sobreposicoes.length
            ? `Na janela atual do INPE, <strong>${sobreposicoes.length} município(s)</strong> que concentram empreendimentos mapeados da cadeia da mandioca também registraram focos de calor ativos. Esses territórios merecem <strong>prioridade combinada</strong>: monitoramento de fogo + proteção das cadeias produtivas.`
            : "Na janela atual, os municípios com empreendimentos mapeados da cadeia da mandioca não registraram focos de calor no INPE."
        }
      </p>
      <h4>Municípios com sobreposição</h4>
      ${listaHtml}
      <p class="bio-aviso-base">
        Cruzamento realizado em nível municipal (foco de calor ≠ área queimada; coordenadas da bioeconomia representam a sede municipal).
      </p>
    `;
  }

  function badgeSituacao(cod, rotulo) {
    const cls =
      cod === "registro_confirmado"
        ? "bio-badge-ok"
        : cod === "certificacao_privada"
          ? "bio-badge-info"
          : "bio-badge-neutro";
    return `<span class="bio-badge ${cls}">${esc(rotulo)}</span>`;
  }

  function cardEmpreendimento(e) {
    const selos = (e.selos || []).map((s) => `<span class="bio-tag">${esc(s)}</span>`).join("");
    const enq = e.enquadramento_bioeconomico
      ? `<span class="bio-tag bio-tag-enq">Enquadramento: ${esc(e.enquadramento_bioeconomico)}</span>`
      : "";
    const fonteLink = e.fontes_url?.[0]
      ? `<a class="bio-fonte-link" href="${esc(e.fontes_url[0])}" target="_blank" rel="noopener noreferrer">Ver fonte</a>`
      : "";

    return `
      <article class="bio-item">
        <div class="bio-item-topo">
          <div>
            <h4>${esc(e.nome)}</h4>
            <p class="bio-local">${esc(e.municipio)} · ${esc(e.mesorregiao)} · ${esc(e.categoria)}</p>
          </div>
          ${badgeSituacao(e.situacao_documental_codigo, e.situacao_documental)}
        </div>
        <p class="bio-prod"><strong>Produtos:</strong> ${esc(e.produtos)}</p>
        ${e.registros_confirmados ? `<p class="bio-reg"><strong>Registro / certificação:</strong> ${esc(e.registros_confirmados)}</p>` : ""}
        ${e.ressalva_enquadramento ? `<p class="bio-ressalva"><strong>Nota:</strong> ${esc(e.ressalva_enquadramento)}</p>` : ""}
        <div class="bio-tags">${selos}${enq}</div>
        <div class="bio-item-rodape">
          <span>Verificado em ${esc(e.data_verificacao || "—")}</span>
          ${fonteLink}
        </div>
      </article>
    `;
  }

  function cardVerificacao(e) {
    const fonteLink = e.fontes_url?.[0]
      ? `<a class="bio-fonte-link" href="${esc(e.fontes_url[0])}" target="_blank" rel="noopener noreferrer">Ver fonte</a>`
      : "";
    return `
      <article class="bio-item bio-item-ver">
        <div class="bio-item-topo">
          <div>
            <h4>${esc(e.nome)}</h4>
            <p class="bio-local">${esc(e.municipio)} · ${esc(e.mesorregiao)} · ${esc(e.categoria)}</p>
          </div>
          <span class="bio-badge bio-badge-neutro">Em verificação</span>
        </div>
        <p class="bio-prod"><strong>Produtos:</strong> ${esc(e.produtos)}</p>
        <p class="bio-ressalva"><strong>O que falta confirmar:</strong> ${esc(e.o_que_falta)}</p>
        <div class="bio-item-rodape">
          <span>${e.cnpj ? `CNPJ ${esc(e.cnpj)}` : "CNPJ não localizado"}</span>
          ${fonteLink}
        </div>
      </article>
    `;
  }

  function cardApoio(e) {
    const fonteLink = e.fontes_url?.[0]
      ? `<a class="bio-fonte-link" href="${esc(e.fontes_url[0])}" target="_blank" rel="noopener noreferrer">Ver fonte</a>`
      : "";
    return `
      <article class="bio-item">
        <div class="bio-item-topo">
          <div>
            <h4>${esc(e.nome)}</h4>
            <p class="bio-local">${esc(e.municipio)} · ${esc(e.categoria)}</p>
          </div>
          <span class="bio-badge bio-badge-info">Apoio e governança</span>
        </div>
        <p class="bio-prod">${esc(e.papel)}</p>
        <div class="bio-item-rodape">
          <span>${e.cnpj ? `CNPJ ${esc(e.cnpj)}` : ""}</span>
          ${fonteLink}
        </div>
      </article>
    `;
  }

  document.addEventListener("DOMContentLoaded", init);
})();
