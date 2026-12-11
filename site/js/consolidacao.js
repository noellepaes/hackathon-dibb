(() => {
  "use strict";

  const PRODUTOS = {
    acai: { nome: "Açaí", sidra: ["acai"], registros: ["acai"] },
    castanha: { nome: "Castanha-do-pará", sidra: ["castanha"], registros: ["castanha"] },
    cacau: { nome: "Cacau", sidra: ["cacau"], registros: ["cacau"] },
    mandioca: { nome: "Mandioca", sidra: ["mandioca"], registros: ["mandioca"] },
    pesca: { nome: "Pesca e pirarucu", sidra: [], registros: ["pesca_pirarucu"] },
    florestais: { nome: "Produtos florestais", sidra: ["extrativismo"], registros: ["madeira_manejo"] },
    outras: { nome: "Outras (guaraná)", sidra: ["outras"], registros: [] },
  };

  const MESMO_REGISTRO = { "MAND-PA-002": "MAND-PA-005-REV" };

  const normalizar = (t) => String(t ?? "")
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toLowerCase().replace(/\s+/g, " ").trim();

  const temCoordenada = (r) => typeof r.latitude === "number" && typeof r.longitude === "number";

  function deduplicar(registros) {
    const porId = new Map(registros.map((r) => [r.id, r]));
    const unicos = new Map();
    for (const r of registros) {
      const canonico = porId.get(MESMO_REGISTRO[r.id]) || r;
      const chave = `${normalizar(canonico.nome)}|${canonico.cod_ibge || normalizar(canonico.municipio)}`;
      if (!unicos.has(chave)) unicos.set(chave, canonico);
    }
    return [...unicos.values()];
  }

  function consolidarProdutos(bio, alertas, codigos) {
    const filtro = codigos ? new Set([...codigos].map(String)) : null;
    const dentro = (cod) => !filtro || (cod != null && cod !== "" && filtro.has(String(cod)));
    const comAlerta = new Set((alertas || []).map((a) => String(a.cod_ibge ?? "")));

    const porSidra = {};
    const porRegistro = {};
    for (const [chave, cfg] of Object.entries(PRODUTOS)) {
      cfg.sidra.forEach((k) => { porSidra[k] = chave; });
      cfg.registros.forEach((k) => { porRegistro[k] = chave; });
    }

    const acumulado = {};
    const obter = (chave, nome) => {
      if (!acumulado[chave]) {
        acumulado[chave] = {
          chave,
          nome: PRODUTOS[chave]?.nome || nome || chave,
          municipiosProducao: new Set(),
          municipios: new Set(),
          valor_mil_reais: 0,
          quantidade_t: 0,
          iniciativas: [],
        };
      }
      return acumulado[chave];
    };
    Object.keys(PRODUTOS).forEach((chave) => obter(chave));

    for (const m of Object.values(bio?.municipios || {})) {
      if (!dentro(m.cod_ibge)) continue;
      for (const [k, c] of Object.entries(m.cadeias || {})) {
        const valor = Number(c?.valor_mil_reais) || 0;
        const qtd = Number(c?.quantidade_t) || 0;
        if (valor <= 0 && qtd <= 0) continue;
        const p = obter(porSidra[k] || k, c?.nome);
        p.municipiosProducao.add(String(m.cod_ibge));
        p.municipios.add(String(m.cod_ibge));
        p.valor_mil_reais += valor;
        p.quantidade_t += qtd;
      }
    }

    const municipiosDoRegistro = new Map();
    for (const m of Object.values(bio?.municipios || {})) {
      for (const id of m.empreendimentos_ids || []) {
        const canonico = MESMO_REGISTRO[id] || id;
        if (!municipiosDoRegistro.has(canonico)) municipiosDoRegistro.set(canonico, new Set());
        municipiosDoRegistro.get(canonico).add(String(m.cod_ibge));
      }
    }

    const empreendimentos = deduplicar(bio?.empreendimentos || []);
    for (const r of empreendimentos) {
      const cods = new Set(municipiosDoRegistro.get(r.id) || []);
      if (r.cod_ibge) cods.add(String(r.cod_ibge));
      const noFiltro = filtro ? [...cods].filter((c) => filtro.has(c)) : [...cods];
      if (filtro && noFiltro.length === 0) continue;
      const p = obter(porRegistro[r.cadeia] || r.cadeia, r.cadeia_rotulo);
      p.iniciativas.push(r);
      noFiltro.forEach((c) => p.municipios.add(c));
    }

    const produtos = {};
    const totais = { valor_mil_reais: 0, quantidade_t: 0, iniciativas: [], n_iniciativas: 0 };
    for (const p of Object.values(acumulado)) {
      let nAlerta = 0;
      p.municipios.forEach((cod) => { if (comAlerta.has(cod)) nAlerta += 1; });
      produtos[p.chave] = {
        chave: p.chave,
        nome: p.nome,
        n_municipios_producao: p.municipiosProducao.size,
        n_municipios_com_alerta: nAlerta,
        valor_mil_reais: p.valor_mil_reais,
        quantidade_t: p.quantidade_t,
        iniciativas: p.iniciativas,
        n_iniciativas: p.iniciativas.length,
      };
      totais.valor_mil_reais += p.valor_mil_reais;
      totais.quantidade_t += p.quantidade_t;
      totais.iniciativas.push(...p.iniciativas);
    }
    totais.iniciativas = [...new Map(totais.iniciativas.map((r) => [r.id, r])).values()];
    totais.n_iniciativas = totais.iniciativas.length;

    const camadas = {
      empreendimentos: produtos.mandioca.iniciativas.filter(temCoordenada),
      em_verificacao: deduplicar(bio?.em_verificacao || []).filter((r) => dentro(r.cod_ibge) && temCoordenada(r)),
      apoio_governanca: deduplicar(bio?.apoio_governanca || []).filter((r) => dentro(r.cod_ibge) && temCoordenada(r)),
    };

    return { produtos, totais, camadas };
  }

  window.FlorestaConsolidacao = { consolidarProdutos };
})();
