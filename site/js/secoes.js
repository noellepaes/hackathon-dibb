(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const reduzMovimento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const esc = (v) => String(v ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  const fmtNum = (n) => (typeof n === "number" ? n.toLocaleString("pt-BR") : "—");
  const fmtData = (iso, soData = false) => {
    if (!iso) return "—";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "—";
    return soData ? d.toLocaleDateString("pt-BR") : d.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
  };
  const normalizar = (t) => String(t ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const prioValida = (p) => (/^P[1-4]$/.test(p) ? p : "P4");

  const titulo = document.querySelector(".hero h1");
  if (titulo && !reduzMovimento) {
    const palavras = titulo.textContent.trim().split(/\s+/);
    titulo.setAttribute("aria-label", palavras.join(" "));
    titulo.innerHTML = palavras
      .map((p, i) => `<span class="palavra" aria-hidden="true"><span style="--i:${i}">${esc(p)}</span></span>`)
      .join(" ");
    titulo.classList.add("dividido");
  }

  function contarNumeros() {
    if (reduzMovimento) return;
    document.querySelectorAll("#hero-stats strong").forEach((el) => {
      const alvo = Number(el.textContent.replace(/\D/g, ""));
      if (!alvo) return;
      const inicio = performance.now();
      const duracao = 1800;
      const passo = (agora) => {
        const t = Math.min(1, (agora - inicio) / duracao);
        const suave = 1 - Math.pow(1 - t, 3);
        el.textContent = Math.round(alvo * suave).toLocaleString("pt-BR");
        if (t < 1) requestAnimationFrame(passo);
      };
      el.textContent = "0";
      setTimeout(() => requestAnimationFrame(passo), Math.max(0, 1500 - performance.now()));
    });
  }

  const header = document.querySelector(".site-header");
  const toggle = document.querySelector(".menu-toggle");
  const nav = $("menu-principal");

  function atualizarHeader() {
    const aberto = nav.classList.contains("aberto");
    header.classList.toggle("solido", window.scrollY > 40 || aberto);
  }
  window.addEventListener("scroll", atualizarHeader, { passive: true });
  atualizarHeader();

  function fecharMenu() {
    nav.classList.remove("aberto");
    header.classList.remove("menu-aberto");
    toggle.setAttribute("aria-expanded", "false");
    toggle.querySelector(".sr-only").textContent = "Abrir menu";
    atualizarHeader();
  }
  toggle.addEventListener("click", () => {
    const abrir = !nav.classList.contains("aberto");
    nav.classList.toggle("aberto", abrir);
    header.classList.toggle("menu-aberto", abrir);
    toggle.setAttribute("aria-expanded", String(abrir));
    toggle.querySelector(".sr-only").textContent = abrir ? "Fechar menu" : "Abrir menu";
    atualizarHeader();
  });
  nav.querySelectorAll("a").forEach((a) => a.addEventListener("click", fecharMenu));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && nav.classList.contains("aberto")) { fecharMenu(); toggle.focus(); }
  });

  const linksMenu = [...nav.querySelectorAll("ul a")];
  if ("IntersectionObserver" in window) {
    const obsSecao = new IntersectionObserver((entradas) => {
      for (const ent of entradas) {
        if (!ent.isIntersecting) continue;
        const id = ent.target.id;
        linksMenu.forEach((a) => {
          const atual = a.getAttribute("href") === `#${id}`;
          a.classList.toggle("atual", atual);
          if (atual) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
        });
      }
    }, { rootMargin: "-45% 0px -50% 0px" });
    ["inicio", "projeto", "monitoramento", "territorios", "bioeconomia", "metodologia", "contato"]
      .forEach((id) => { const el = $(id); if (el) obsSecao.observe(el); });
  }

  if ("IntersectionObserver" in window && !reduzMovimento) {
    document.documentElement.classList.add("js-revelar");
    const obsRevelar = new IntersectionObserver((entradas, obs) => {
      for (const ent of entradas) {
        if (ent.isIntersecting) { ent.target.classList.add("visivel"); obs.unobserve(ent.target); }
      }
    }, { threshold: 0.12 });
    document.querySelectorAll(".revelar").forEach((el) => obsRevelar.observe(el));
  }

  const dica = document.createElement("div");
  dica.className = "dica";
  dica.setAttribute("role", "tooltip");
  document.body.appendChild(dica);

  function ligarDica(el, texto) {
    const mostrar = (x, y) => {
      dica.textContent = texto;
      dica.classList.add("visivel");
      const w = dica.offsetWidth;
      dica.style.left = `${Math.min(window.innerWidth - w - 8, Math.max(8, x - w / 2))}px`;
      dica.style.top = `${y - 44}px`;
    };
    el.addEventListener("mousemove", (e) => mostrar(e.clientX, e.clientY));
    el.addEventListener("focus", () => { const r = el.getBoundingClientRect(); mostrar(r.left + r.width / 2, r.top); });
    el.addEventListener("mouseleave", () => dica.classList.remove("visivel"));
    el.addEventListener("blur", () => dica.classList.remove("visivel"));
  }

  document.addEventListener("floresta:dados", (ev) => {
    const dados = ev.detail || {};
    const meta = dados.meta || {};
    const alertas = Array.isArray(dados.alertas) ? dados.alertas : [];
    const focos = Array.isArray(dados.focos) ? dados.focos : [];

    try { contarNumeros(); } catch (e) { console.error(e); }
    try { preencherHud(meta); } catch (e) { console.error(e); }
    try { preencherStatus(meta, alertas); } catch (e) { console.error(e); }
    try { preencherTerritorios(alertas); } catch (e) { console.error(e); }
    try { preencherBioeconomia(alertas); } catch (e) { console.error(e); }
    try { preencherIndicadores(meta, alertas, focos); } catch (e) { console.error(e); }
  });

  document.addEventListener("floresta:erro", () => {
    const hud = $("hud-atualizado");
    if (hud) hud.textContent = "dados indisponíveis";
    const st = $("status-atualizacao");
    if (st) st.textContent = "Os dados não foram carregados. Rode o pipeline Python para gerar data/dados_queimadas.json.";
    const lp = $("lista-polos");
    if (lp) lp.innerHTML = '<p class="polos-vazio">Sem dados carregados.</p>';
    ["graf-prioridade", "graf-municipios", "graf-dias"].forEach((id) => {
      const el = $(id);
      if (!el) return;
      el.innerHTML = '<p class="grafico-vazio">Sem dados carregados.</p>';
      el.style.borderBottom = "0";
      el.style.height = "auto";
    });
  });

  function preencherHud(meta) {
    $("hud-atualizado").textContent = fmtData(meta.gerado_em);
    if (meta.fonte_principal) $("hud-fonte").textContent = meta.fonte_principal;
  }

  function preencherStatus(meta, alertas) {
    const inicios = alertas.map((a) => a.periodo?.inicio).filter(Boolean).sort();
    const fins = alertas.map((a) => a.periodo?.fim).filter(Boolean).sort();
    let txt = `Arquivo gerado em ${fmtData(meta.gerado_em)}`;
    if (inicios.length && fins.length) {
      txt += `, com focos detectados entre ${fmtData(inicios[0], true)} e ${fmtData(fins[fins.length - 1], true)}`;
    }
    txt += `. ${fmtNum(alertas.length)} alertas municipais foram gerados nesta janela.`;
    $("status-atualizacao").textContent = txt;
  }

  const CORES_POLO = ["#2a7a4f", "#d08a2e", "#3b6fb0", "#b8475a", "#6a4c9c", "#8a9a2a"];
  const COR_OUTROS = "#7d8a84";

  function preencherTerritorios(alertas) {
    const porPolo = new Map();
    for (const a of alertas) {
      const nome = a.polo && String(a.polo).trim() ? String(a.polo).trim() : "Sem polo definido";
      const g = porPolo.get(nome) || { nome, municipios: 0, focos: 0 };
      g.municipios += 1;
      g.focos += typeof a.n_focos === "number" ? a.n_focos : 0;
      porPolo.set(nome, g);
    }

    const nomes = [...porPolo.keys()].filter((n) => n !== "Sem polo definido").sort((a, b) => a.localeCompare(b, "pt-BR"));
    const corDe = (nome) => {
      const i = nomes.indexOf(nome);
      return i >= 0 && i < CORES_POLO.length ? CORES_POLO[i] : COR_OUTROS;
    };

    const grupos = [...porPolo.values()].sort((a, b) => b.focos - a.focos);
    const lista = $("lista-polos");
    lista.innerHTML = grupos.length
      ? grupos.map((g) => `
          <div class="polo">
            <i style="background:${corDe(g.nome)}" aria-hidden="true"></i>
            <strong>${esc(g.nome)}</strong>
            <span>${fmtNum(g.municipios)} ${g.municipios === 1 ? "município" : "municípios"}<br>${fmtNum(g.focos)} focos</span>
          </div>`).join("")
      : '<p class="polos-vazio">Nenhum alerta nesta janela.</p>';

    if (typeof L === "undefined" || !$("mapa-territorio")) return;

    const mapaT = L.map("mapa-territorio", {
      scrollWheelZoom: false,
      zoomControl: true,
      attributionControl: true,
    }).setView([-4.2, -52.3], 5);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 18,
      className: "mapa-claro",
    }).addTo(mapaT);

    mapaT.on("click focus", () => mapaT.scrollWheelZoom.enable());
    mapaT.on("mouseout blur", () => mapaT.scrollWheelZoom.disable());

    const maxFocos = Math.max(1, ...alertas.map((a) => (typeof a.n_focos === "number" ? a.n_focos : 0)));
    const pontos = [];

    const ordenados = [...alertas].sort((a, b) => (b.n_focos || 0) - (a.n_focos || 0));
    for (const a of ordenados) {
      const c = a.geometria?.coordinates;
      if (!Array.isArray(c) || c.length < 2) continue;
      const [lon, lat] = c;
      if (typeof lat !== "number" || typeof lon !== "number") continue;

      const raio = 5 + 22 * Math.sqrt((a.n_focos || 0) / maxFocos);
      const nomePolo = a.polo && String(a.polo).trim() ? String(a.polo).trim() : "Sem polo definido";
      const circ = L.circleMarker([lat, lon], {
        radius: raio,
        color: "#fff",
        weight: 2,
        fillColor: corDe(nomePolo),
        fillOpacity: 0.78,
      });
      circ.bindTooltip(
        `<strong>${esc(a.municipio)}</strong><br>${esc(nomePolo)}<br>${fmtNum(a.n_focos)} focos · prioridade ${esc(prioValida(a.prioridade))}`
      );
      circ.on("click", () => {
        if (window.FlorestaViva) {
          window.FlorestaViva.selecionarAlertaPorId(a.alerta_id);
          $("monitoramento").scrollIntoView({ behavior: reduzMovimento ? "auto" : "smooth" });
        }
      });
      circ.addTo(mapaT);
      pontos.push([lat, lon]);
    }

    if (pontos.length > 1) mapaT.fitBounds(pontos, { padding: [40, 40], maxZoom: 7 });

    if ("IntersectionObserver" in window) {
      const obs = new IntersectionObserver((ent) => {
        if (ent.some((e) => e.isIntersecting)) { mapaT.invalidateSize(); obs.disconnect(); }
      });
      obs.observe($("mapa-territorio"));
    }
  }

  const MAPA_CADEIA_BIO = {
    acai: { sidra: ["acai"], emp: ["acai"] },
    castanha: { sidra: ["castanha"], emp: ["castanha"] },
    cacau: { sidra: ["cacau"], emp: ["cacau"] },
    mandioca: { sidra: ["mandioca"], emp: ["mandioca"] },
    pesca: { sidra: [], emp: ["pesca_pirarucu"] },
    florestais: { sidra: ["extrativismo"], emp: ["madeira_manejo"] },
  };

  function preencherBioeconomia(alertas) {
    const ibgeComAlerta = new Set((alertas || []).map((a) => String(a.cod_ibge || "")));
    fetch("data/dados_bioeconomia.json", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((bio) => {
        if (!bio || !bio.municipios) return;
        const muns = bio.municipios;
        const emps = bio.empreendimentos || [];

        document.querySelectorAll(".bio-card[data-cadeia]").forEach((card) => {
          const cfg = MAPA_CADEIA_BIO[card.dataset.cadeia];
          const dado = card.querySelector(".bio-dado");
          if (!cfg || !dado) return;

          const munCadeia = new Set();
          Object.values(muns).forEach((m) => {
            const cads = m.cadeias || {};
            if (cfg.sidra.some((k) => cads[k] && (cads[k].valor_mil_reais > 0 || cads[k].quantidade_t > 0))) {
              munCadeia.add(String(m.cod_ibge));
            }
          });
          const empsCadeia = emps.filter((e) => cfg.emp.includes(e.cadeia));
          empsCadeia.forEach((e) => { if (e.cod_ibge) munCadeia.add(String(e.cod_ibge)); });

          let nAlertas = 0;
          munCadeia.forEach((cod) => { if (ibgeComAlerta.has(cod)) nAlertas += 1; });

          const partes = [];
          if (nAlertas > 0) {
            partes.push(`${fmtNum(nAlertas)} ${nAlertas === 1 ? "município com alerta" : "municípios com alerta"}`);
          }
          if (empsCadeia.length > 0) {
            partes.push(`${fmtNum(empsCadeia.length)} ${empsCadeia.length === 1 ? "iniciativa mapeada" : "iniciativas mapeadas"}`);
          }

          if (partes.length > 0) {
            dado.textContent = partes.join(" · ");
            dado.hidden = false;
          } else {
            dado.hidden = true;
          }
        });
      })
      .catch(() => {});
  }

  function preencherIndicadores(meta, alertas, focos) {
    $("ind-origem").textContent =
      `Calculado no navegador a partir de data/dados_queimadas.json, gerado em ${fmtData(meta.gerado_em)}.`;

    const porPrio = { P1: 0, P2: 0, P3: 0, P4: 0 };
    alertas.forEach((a) => { porPrio[prioValida(a.prioridade)] += 1; });

    const satelites = new Set();
    focos.forEach((f) => f.satelite && satelites.add(f.satelite));
    alertas.forEach((a) => Array.isArray(a.satelites) && a.satelites.forEach((s) => satelites.add(s)));

    const numeros = [];
    if (typeof meta.n_focos_total === "number") numeros.push([meta.n_focos_total, "focos de calor detectados na janela"]);
    numeros.push([typeof meta.n_alertas_municipais === "number" ? meta.n_alertas_municipais : alertas.length, "municípios com pelo menos um foco"]);
    numeros.push([porPrio.P1, "alertas classificados como P1 (crítica)"]);
    if (satelites.size) numeros.push([satelites.size, satelites.size === 1 ? "satélite com detecções" : "satélites diferentes com detecções"]);

    $("ind-numeros").innerHTML = numeros
      .map(([v, r]) => `<div class="ind-num"><strong>${fmtNum(v)}</strong><span>${esc(r)}</span></div>`)
      .join("");

    const nomesPrio = { P1: "P1 Crítica", P2: "P2 Alta", P3: "P3 Média", P4: "P4 Baixa" };
    desenharBarras($("graf-prioridade"),
      Object.keys(porPrio).map((p) => ({ rotulo: nomesPrio[p], valor: porPrio[p], cor: `var(--${p.toLowerCase()})`, sufixo: "alertas" })));

    const top = [...alertas]
      .filter((a) => typeof a.n_focos === "number")
      .sort((a, b) => b.n_focos - a.n_focos)
      .slice(0, 8)
      .map((a) => ({ rotulo: a.municipio, valor: a.n_focos, cor: "var(--amazonico)", sufixo: "focos" }));
    desenharBarras($("graf-municipios"), top);

    const porDia = new Map();
    for (const f of focos) {
      const chave = chaveDia(f.data_hora_gmt);
      if (chave) porDia.set(chave, (porDia.get(chave) || 0) + 1);
    }
    desenharColunas($("graf-dias"), [...porDia.entries()].sort(([a], [b]) => a.localeCompare(b)));
  }

  function chaveDia(txt) {
    if (!txt) return null;
    const m = String(txt).match(/(\d{4})[-/](\d{2})[-/](\d{2})/);
    if (m) return `${m[1]}-${m[2]}-${m[3]}`;
    const d = new Date(txt);
    return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
  }

  function animarQuandoVisivel(container, aplicar) {
    if (reduzMovimento || !("IntersectionObserver" in window)) { aplicar(); return; }
    const obs = new IntersectionObserver((ent) => {
      if (ent.some((e) => e.isIntersecting)) { requestAnimationFrame(aplicar); obs.disconnect(); }
    }, { threshold: 0.2 });
    obs.observe(container);
  }

  function desenharBarras(container, itens) {
    if (!container) return;
    if (!itens.length || itens.every((i) => !i.valor)) {
      container.innerHTML = '<p class="grafico-vazio">Sem dados nesta janela.</p>';
      return;
    }
    const max = Math.max(...itens.map((i) => i.valor), 1);
    container.innerHTML = itens.map((i) => `
      <div class="barra-linha" tabindex="0" data-dica="${esc(i.rotulo)}: ${esc(fmtNum(i.valor))} ${esc(i.sufixo)}">
        <span class="barra-rotulo" title="${esc(i.rotulo)}">${esc(i.rotulo)}</span>
        <span class="barra-trilho"><span class="barra-valor-fill" data-escala="${i.valor / max}" style="background:${i.cor};width:100%;transform:scaleX(0)"></span></span>
        <span class="barra-num">${fmtNum(i.valor)}</span>
      </div>`).join("");
    container.querySelectorAll("[data-dica]").forEach((el) => ligarDica(el, el.dataset.dica));
    animarQuandoVisivel(container, () => {
      container.querySelectorAll(".barra-valor-fill").forEach((b) => {
        const e = Number(b.dataset.escala);
        b.style.transform = `scaleX(${e > 0 ? Math.max(e, 0.01) : 0})`;
      });
    });
  }

  function desenharColunas(container, pares) {
    if (!container) return;
    if (!pares.length) {
      container.innerHTML = '<p class="grafico-vazio">Os focos não trazem data de passagem neste arquivo.</p>';
      container.style.borderBottom = "0";
      container.style.height = "auto";
      return;
    }
    const max = Math.max(...pares.map(([, v]) => v), 1);
    const passoRotulo = Math.max(1, Math.ceil(pares.length / 8));
    container.innerHTML = pares.map(([dia, v], i) => {
      const [aa, mm, dd] = dia.split("-");
      const rot = `${dd}/${mm}`;
      return `
        <div class="coluna" tabindex="0" data-dica="${dd}/${mm}/${aa}: ${fmtNum(v)} focos" data-altura="${(v / max) * 100}">
          <span class="coluna-fill" style="height:0%"></span>
          ${i % passoRotulo === 0 ? `<span class="coluna-data">${rot}</span>` : ""}
        </div>`;
    }).join("");
    container.querySelectorAll("[data-dica]").forEach((el) => ligarDica(el, el.dataset.dica));
    animarQuandoVisivel(container, () => {
      container.querySelectorAll(".coluna").forEach((c) => {
        const h = Number(c.dataset.altura);
        c.querySelector(".coluna-fill").style.height = `${h > 0 ? Math.max(h, 1.5) : 0}%`;
      });
    });
  }
})();
