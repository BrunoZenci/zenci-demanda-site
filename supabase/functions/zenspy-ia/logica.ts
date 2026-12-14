// Logica do acesso por IA (MCP) do ZenSpy, sem nada de rede: da pra testar fora do Supabase.
// Mesma regua do painel (js/stats.js): buscas por anunciante = volume / (anunciantes + 1) no melhor pais Tier 1
// com procura minima; 1.000+ = Vale testar, 300+ = Com cautela, abaixo = Saturado. Busca de afiliado (BR, IN, PH)
// acima de 30% derruba pra Com cautela. A regua pessoal do assinante (preferencias.regua) vale se existir.

export type Regua = { g: number; y: number; n: number; m: number; noise: string[] };
export const REGUA_PADRAO: Regua = { g: 1000, y: 300, n: 30, m: 300, noise: ["BR", "IN", "PH"] };
const TIER1 = ["US", "GB", "CA", "AU", "NZ", "IE"];
const EUROPA = ["DE", "FR", "IT", "ES", "NL", "BE", "SE", "NO", "DK", "CH", "AT"];
const CONHECIDOS = new Set([...TIER1, "BR", "IN", "PH", ...EUROPA]);
export const NOME_PAIS: Record<string, string> = {
  US: "Estados Unidos", GB: "Reino Unido", CA: "Canadá", AU: "Austrália", NZ: "Nova Zelândia", IE: "Irlanda",
  BR: "Brasil", IN: "Índia", PH: "Filipinas", DE: "Alemanha", FR: "França", IT: "Itália", ES: "Espanha",
  NL: "Holanda", BE: "Bélgica", SE: "Suécia", NO: "Noruega", DK: "Dinamarca", CH: "Suíça", AT: "Áustria",
};

export function reguaDe(r: any): Regua {
  const th = (r && r.th) || {};
  const num = (v: any, d: number) => (typeof v === "number" && isFinite(v) && v >= 0 ? v : d);
  return {
    g: num(th.g, REGUA_PADRAO.g), y: num(th.y, REGUA_PADRAO.y), n: num(th.n, REGUA_PADRAO.n), m: num(th.m, REGUA_PADRAO.m),
    noise: Array.isArray(r && r.noise) ? r.noise.filter((c: any) => typeof c === "string").slice(0, 20) : REGUA_PADRAO.noise,
  };
}

const r0 = (v: number) => Math.round(v);
const r2 = (v: number) => Math.round(v * 100) / 100;

// paises = {"US":[volume, anunciantes, cpc], ...} (resumo que o robo grava a cada coleta)
export function analisar(p: any, rg: Regua) {
  const c = (p && p.paises) || {};
  const linhas = Object.entries(c).filter(([cc]) => CONHECIDOS.has(cc) || rg.noise.includes(cc)).map(([cc, v]: [string, any]) => {
    const [vol, ads, cpc] = Array.isArray(v) ? v : [];
    return { cc, vol: +vol || 0, ads: ads == null ? null : +ads, cpc: cpc == null ? null : +cpc, afiliado: rg.noise.includes(cc), europa: EUROPA.includes(cc) };
  });
  const fora = linhas.filter((l) => !l.europa);
  const limpo = fora.filter((l) => !l.afiliado).reduce((a, l) => a + l.vol, 0);
  const afil = fora.filter((l) => l.afiliado).reduce((a, l) => a + l.vol, 0);
  const pctAfil = limpo + afil ? (afil / (limpo + afil)) * 100 : 0;
  const cand = fora.filter((l) => !l.afiliado && l.ads != null && l.vol >= rg.m)
    .map((l) => ({ ...l, por: l.vol / ((l.ads as number) + 1) }))
    .sort((a, b) => b.por - a.por);
  const melhor = cand[0] || null;
  let selo: string;
  if (!melhor) selo = fora.some((l) => !l.afiliado && l.ads != null) ? (limpo ? "Pouca procura" : "Sem procura") : "Aguardando coleta";
  else if (melhor.ads === 0 || melhor.por >= rg.g) selo = pctAfil >= rg.n ? "Com cautela" : "Vale testar";
  else selo = melhor.por >= rg.y ? "Com cautela" : "Saturado";
  const paises = fora.filter((l) => !l.afiliado).sort((a, b) => b.vol - a.vol).map((l) => ({
    pais: NOME_PAIS[l.cc] || l.cc, buscas_mes: l.vol, anunciantes: l.ads,
    buscas_por_anunciante: l.ads == null ? null : r0(l.vol / (l.ads + 1)), cpc_usd: l.cpc == null ? null : r2(l.cpc),
  }));
  return {
    selo, melhor_pais: melhor ? NOME_PAIS[melhor.cc] || melhor.cc : null,
    buscas_por_anunciante: melhor ? r0(melhor.por) : null, buscas_mes_tier1: limpo, pct_busca_afiliado: r0(pctAfil), paises,
  };
}

const ok = (s: any) => typeof s === "string" ? s : s == null ? "" : String(s);
const semAcento = (s: string) => ok(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function resumoProduto(p: any, rg: Regua) {
  const a = analisar(p, rg);
  const of = Array.isArray(p.ofertas) ? p.ofertas[0] || {} : {};
  return {
    nome: p.nome, plataforma: p.plataforma, nicho: p.categoria || null, tipo: p.tipo || null,
    selo: a.selo, melhor_pais: a.melhor_pais, buscas_por_anunciante: a.buscas_por_anunciante,
    buscas_mes_tier1: a.buscas_mes_tier1, comissao_usd: p.payout == null ? null : +p.payout,
    conversao_rede_pct: p.conversao == null ? null : +p.conversao,
    sinal_venda: p.sinal_venda == null ? null : `${p.sinal_nome || "EPC"} ${p.sinal_venda}`,
    proibe_google: /google/i.test(ok(of.restricoes)), nome_confuso: !!p.nome_confuso, coleta: p.coleta || null,
  };
}

export const SELOS: Record<string, string> = { vale_testar: "Vale testar", com_cautela: "Com cautela", saturado: "Saturado" };
const CODIGO_PAIS: Record<string, string> = Object.fromEntries(Object.entries(NOME_PAIS).flatMap(([cc, n]) => [[cc.toLowerCase(), cc], [semAcento(n), cc]]));
export const paisDe = (s: any) => CODIGO_PAIS[semAcento(ok(s)).trim()] || (ok(s).toLowerCase() === "uk" ? "GB" : ok(s).toLowerCase() === "usa" || ok(s).toLowerCase() === "eua" ? "US" : null);

export function radar(produtos: any[], args: any, rg: Regua) {
  const busca = semAcento(ok(args.busca)).trim();
  const selo = args.selo ? SELOS[ok(args.selo)] : null;
  const plat = semAcento(ok(args.plataforma)).trim();
  const cc = args.pais ? paisDe(args.pais) : null;
  const lim = Math.max(1, Math.min(30, Math.floor(+args.limite || 10)));
  let lista = produtos.map((p) => ({ p, r: resumoProduto(p, rg), a: cc ? analisar({ paises: { [cc]: (p.paises || {})[cc] } }, rg) : null }));
  if (busca) lista = lista.filter((x) => semAcento(x.p.nome).includes(busca) || semAcento(x.p.categoria).includes(busca));
  if (plat) lista = lista.filter((x) => semAcento(x.p.plataforma).includes(plat));
  if (args.so_liberados_google !== false) lista = lista.filter((x) => !x.r.proibe_google);
  if (cc) lista = lista.filter((x) => Array.isArray((x.p.paises || {})[cc]));
  const seloDe = (x: any) => (x.a ? x.a.selo : x.r.selo);
  if (selo) lista = lista.filter((x) => seloDe(x) === selo);
  const porDe = (x: any) => (x.a ? x.a.buscas_por_anunciante : x.r.buscas_por_anunciante) ?? -1;
  const ord = ok(args.ordenar) || "espaco";
  const chave = ord === "procura" ? (x: any) => x.r.buscas_mes_tier1 : ord === "comissao" ? (x: any) => x.r.comissao_usd ?? -1 : porDe;
  lista.sort((a, b) => chave(b) - chave(a));
  return {
    total: lista.length,
    regua: `Vale testar = ${rg.g}+ buscas por anunciante; Com cautela = ${rg.y}+; procura mínima ${rg.m}/mês no país.`,
    produtos: lista.slice(0, lim).map((x) => (cc && x.a ? { ...x.r, selo: x.a.selo, pais: NOME_PAIS[cc], buscas_por_anunciante: x.a.buscas_por_anunciante } : x.r)),
  };
}

// Regua de pausa dos Campeoes (a mesma do painel): meta de CPA = 60% da comissao; sem venda, revisa com 2x e pausa com 3x.
export const reguaPausa = (com: number | null) => com && com > 0
  ? { meta_cpa_usd: r2(com * 0.6), revisar_sem_venda_usd: r2(com * 1.2), pausar_sem_venda_usd: r2(com * 1.8) }
  : null;

// soma anônima dos testes dos assinantes por país (só chega aqui com 5+ assinantes)
export function resultadoAssinantes(rs: any[]) {
  return (rs || []).filter((r) => +r.cliques > 0 && (r.assinantes | 0) >= 5).map((r) => ({
    pais: NOME_PAIS[String(r.pais).trim()] || String(r.pais).trim(), assinantes: r.assinantes | 0, cliques: +r.cliques, vendas: +r.vendas,
    conversao_pct: Math.round((+r.vendas / +r.cliques) * 10000) / 100,
    custo_por_venda_usd: +r.vendas ? Math.round((+r.custo / +r.vendas) * 100) / 100 : null,
    checkout_para_venda_pct: r.checkouts ? Math.round((+r.vendas_com_checkout / +r.checkouts) * 10000) / 100 : null,
  })).sort((a, b) => b.conversao_pct - a.conversao_pct);
}

export function detalhe(p: any, palavras: any[], anuncios: any[], rg: Regua, comunidade: any[] = []) {
  const a = analisar(p, rg);
  const mensal = p.mensal && typeof p.mensal === "object" ? p.mensal : null;
  const pal = (palavras || []).slice().sort((x, y) => (y.volume || 0) - (x.volume || 0));
  const vistas = new Set<string>();
  const kws = pal.filter((k) => { const t = ok(k.palavra).toLowerCase(); if (vistas.has(t)) return false; vistas.add(t); return true; })
    .slice(0, 40).map((k) => ({ palavra: k.palavra, pais: NOME_PAIS[k.pais] || k.pais, buscas_mes: k.volume, cpc_usd: k.cpc_alto ?? k.cpc_baixo ?? null }));
  const ult = (anuncios || []).reduce((m, x) => (ok(x.data) > m ? ok(x.data) : m), "");
  const ads = (anuncios || []).filter((x) => ok(x.data) === ult).sort((x, y) => (x.posicao || 99) - (y.posicao || 99)).slice(0, 12)
    .map((x) => ({ dominio: x.dominio, pais: NOME_PAIS[x.pais] || x.pais, posicao: x.posicao, titulo: x.titulo, descricao: x.descricao }));
  return {
    ...resumoProduto(p, rg), paises: a.paises, pct_busca_afiliado: a.pct_busca_afiliado,
    procura_mes_a_mes: mensal, regua_de_pausa: reguaPausa(p.payout == null ? null : +p.payout),
    palavras: kws, anuncios_ultima_coleta: ult ? { data: ult, anuncios: ads } : null,
    resultado_real_dos_assinantes: resultadoAssinantes(comunidade),
    aviso: "Números do radar do ZenSpy (Google Ads Keyword Planner e buscas do robô). Anúncio de concorrente é referência: não copia texto, nem promete cura ou resultado. O resultado real dos assinantes é a soma do que eles compartilharam: mostra o que aconteceu, não garante venda.",
  };
}

// ---------- MCP (JSON-RPC 2.0, Streamable HTTP sem stream: cada POST tem uma resposta JSON) ----------
export const VERSOES = ["2025-06-18", "2025-03-26", "2024-11-05"];
export const FERRAMENTAS = [
  {
    name: "radar",
    title: "Radar de produtos do ZenSpy",
    description: "Lista produtos de afiliado do radar do ZenSpy com o selo (Vale testar, Com cautela, Saturado), buscas por anunciante no Google, procura nos países Tier 1, comissão e plataforma. Use para achar o que testar no Google Ads.",
    inputSchema: {
      type: "object",
      properties: {
        busca: { type: "string", description: "Parte do nome do produto ou do nicho (ex.: glucose, sono)." },
        selo: { type: "string", enum: ["vale_testar", "com_cautela", "saturado"] },
        pais: { type: "string", description: "País pra olhar só ele (ex.: US, Reino Unido, Austrália)." },
        plataforma: { type: "string", description: "Rede de afiliados (ex.: ClickBank, Digistore24, MaxWeb)." },
        ordenar: { type: "string", enum: ["espaco", "procura", "comissao"], description: "espaco = mais buscas por anunciante (padrão)." },
        so_liberados_google: { type: "boolean", description: "Padrão true: esconde ofertas que proíbem Google Ads." },
        limite: { type: "integer", minimum: 1, maximum: 30 },
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "produto",
    title: "Dossiê de um produto",
    description: "Tudo do ZenSpy sobre um produto: selo, procura e anunciantes por país, procura mês a mês, palavras-chave com volume e CPC, anúncios da última coleta, a régua de pausa (meta de CPA e quando pausar) e o resultado real dos assinantes por país (conversão e custo por venda, quando 5+ compartilharam).",
    inputSchema: { type: "object", properties: { nome: { type: "string", description: "Nome do produto como aparece no radar." } }, required: ["nome"], additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
];

export const INSTRUCOES = "ZenSpy é o radar de produtos de afiliado pra Google Ads (fundo de funil, palavras com o nome do produto + review). Use 'radar' pra achar produtos e 'produto' pro dossiê completo. Os dados são da última coleta do robô; diga a data da coleta quando citar números. Não prometa resultado nem cura; o selo é sinal de espaço pra anunciar, não garantia de venda.";

export function erroRpc(id: any, code: number, message: string) {
  return { jsonrpc: "2.0", id: id ?? null, error: { code, message } };
}
export function resultadoFerramenta(dados: any, erro = false) {
  const texto = typeof dados === "string" ? dados : JSON.stringify(dados);
  const r: any = { content: [{ type: "text", text: texto }], isError: erro };
  if (!erro && dados && typeof dados === "object") r.structuredContent = dados;
  return r;
}
