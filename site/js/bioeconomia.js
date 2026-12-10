/* Floresta Viva AI — base de empreendimentos da bioeconomia (cadeia da mandioca) */
(() => {
  const URL_DADOS = "data/dados_bioeconomia.json";

  const $ = (id) => document.getElementById(id);
  const esc = (v) =>
    String(v ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  const estado = {
    dados: null,
    aba: "empreendimentos",
    filtroSituacao: "todos",
    filtroEnquadramento: "todos",
  };

  async function init() {
    const raiz = $("bio-base");
    if (!raiz) return;

    try {
      const resp = await fetch(URL_DADOS, { cache: "no-store" });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      estado.dados = await resp.json();
      ligarEventos();
      renderResumo();
      renderLista();
    } catch (err) {
      console.error("Erro ao carregar dados_bioeconomia.json:", err);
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
        renderLista();
      });
    });

    const fSit = $("bio-filtro-situacao");
    const fEnq = $("bio-filtro-enquadramento");
    if (fSit) {
      fSit.addEventListener("change", () => {
        estado.filtroSituacao = fSit.value;
        renderLista();
      });
    }
    if (fEnq) {
      fEnq.addEventListener("change", () => {
        estado.filtroEnquadramento = fEnq.value;
        renderLista();
      });
    }
  }

  function renderResumo() {
    const t = estado.dados?.meta?.totais || {};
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
    if (aviso && estado.dados?.meta?.disclaimer) {
      aviso.textContent = `${estado.dados.meta.disclaimer} ${estado.dados.meta.legenda_coordenada || ""}`;
    }
  }

  function renderLista() {
    const container = $("bio-lista");
    if (!container || !estado.dados) return;

    if (estado.aba === "empreendimentos") {
      const itens = (estado.dados.empreendimentos || []).filter((e) => {
        if (estado.filtroSituacao !== "todos" && e.situacao_documental_codigo !== estado.filtroSituacao) {
          return false;
        }
        if (estado.filtroEnquadramento !== "todos" && e.enquadramento_bioeconomico !== estado.filtroEnquadramento) {
          return false;
        }
        return true;
      });
      if (!itens.length) {
        container.innerHTML = '<p class="bio-vazio">Nenhum empreendimento encontrado para os filtros selecionados.</p>';
        return;
      }
      container.innerHTML = itens.map(cardEmpreendimento).join("");
      return;
    }

    if (estado.aba === "em_verificacao") {
      const itens = estado.dados.em_verificacao || [];
      container.innerHTML = itens.map(cardVerificacao).join("");
      return;
    }

    const itens = estado.dados.apoio_governanca || [];
    container.innerHTML = itens.map(cardApoio).join("");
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
