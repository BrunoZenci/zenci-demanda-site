import { riscoNome } from "./nomes.ts";
// Logica do acesso por IA (MCP) do ZenSpy, sem nada de rede: da pra testar fora do Supabase.
// Mesma regua do painel (js/stats.js): buscas por anunciante = volume / (anunciantes + 1) no melhor pais Tier 1
// com procura minima; 1.000+ = Vale testar, 300+ = Com cautela, abaixo = Saturado. Busca de afiliado (BR, IN, PH)
// acima de 30% derruba pra Com cautela, e procura que caiu 20%+ tambem (igual ao painel). A regua pessoal do assinante (preferencias.regua) vale se existir.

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
  // Mesma regra do painel: procura caiu 20%+ (contra a mediana dos 3 meses antes ou contra o pico recente) vira Com cautela.
  const t = tendencia(p && p.mensal);
  const queda = !!(t && t.k === "down");
  if (queda && selo === "Vale testar") selo = "Com cautela";
  const paises = fora.filter((l) => !l.afiliado).sort((a, b) => b.vol - a.vol).map((l) => ({
    pais: NOME_PAIS[l.cc] || l.cc, buscas_mes: l.vol, anunciantes: l.ads,
    buscas_por_anunciante: l.ads == null ? null : r0(l.vol / (l.ads + 1)), cpc_usd: l.cpc == null ? null : r2(l.cpc),
  }));
  return {
    selo, procura_caindo_pct: queda && t && t.pct != null ? r0(t.pct) : null, melhor_pais: melhor ? NOME_PAIS[melhor.cc] || melhor.cc : null,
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
    selo: a.selo, procura_caindo_pct: a.procura_caindo_pct, melhor_pais: a.melhor_pais, buscas_por_anunciante: a.buscas_por_anunciante,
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
  let lista = produtos.map((p) => ({ p, r: resumoProduto(p, rg), a: cc ? analisar({ paises: { [cc]: (p.paises || {})[cc] }, mensal: p.mensal }, rg) : null }));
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
    regua: `Vale testar = ${rg.g}+ buscas por anunciante; Com cautela = ${rg.y}+; procura mínima ${rg.m}/mês no país; procura que caiu 20%+ vira Com cautela.`,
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

function marcaNoDossie(p: any, anuncios: any[]) {
  const n = produtorNaBusca(anuncios || [], sitesProdutor(p));
  if (!n) return null;
  return Object.entries(n.paises).filter(([, m]: any) => m.agora).map(([cc, m]: any) => frasesMarca(m, cc, n.livres)).join(" ") || null;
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
    produtor_anuncia_a_marca: marcaNoDossie(p, anuncios),
    aviso: "Números do radar do ZenSpy (Google Ads Keyword Planner e buscas do robô). Anúncio de concorrente é referência: não copia texto, nem promete cura ou resultado. O resultado real dos assinantes é a soma do que eles compartilharam: mostra o que aconteceu, não garante venda.",
  };
}

// ---------- O que anunciar agora (a mesma escolha da seção do topo do painel, js/agora.js) ----------
// O ZenSpy escolhe de 1 a 3 produtos (num país ou cada um no seu melhor país Tier 1), diz por que cada um tem
// mais chance e entrega o plano: palavras com review, teto de CPC, CPA desejado (60% da comissão), verba do
// teste e régua de pausa. A nota de chance é só a ordem: não sai na resposta. Nunca promete venda.
// O painel pesa também a concorrência entrando e a mudança na página do produtor; aqui só o que está no banco.
const QUEDA = 20, CPA_PCT = 0.6, DIAS_TESTE = 7;
export function tendencia(mensal: any): { k: string; pct: number | null } | null {
  const t = mensal;
  if (!t || !Array.isArray(t.v) || t.v.length < 6 || !/^\d{4}-\d{2}$/.test(ok(t.ate))) return null;
  const v = t.v.slice(-6).map((x: any) => Math.max(0, +x || 0));
  const antes = [v[1], v[2], v[3]].sort((x: number, y: number) => x - y)[1], agora = v[5];
  if (Math.max(antes, agora) < 300) return { k: "pouca", pct: null };
  const pct = antes ? ((agora - antes) / antes) * 100 : null;
  if (pct == null || pct >= 25) {
    const pico = v[4] >= v[3] ? v[4] : v[3];
    if (pico >= 300 && agora <= pico * (1 - QUEDA / 100)) return { k: "down", pct: ((agora - pico) / pico) * 100 };
    return { k: "up", pct };
  }
  return { k: pct <= -QUEDA ? "down" : "flat", pct };
}
function notaEscolha(per: number, vol: number, pay: number, tend: any, cautela: boolean, queda: boolean) {
  let sc = 0.45 * Math.min(Math.log10(Math.max(per, 1)) / 4, 1) + 0.3 * Math.min(Math.log10(Math.max(vol, 1)) / 5, 1)
    + 0.15 * Math.min((pay || 100) / 200, 1) + 0.1 * (tend && tend.k === "up" && tend.pct != null ? Math.min(tend.pct, 100) / 100 : 0);
  if (cautela) sc *= 0.85;
  if (queda) sc *= 0.7;
  return sc;
}
function convRede(p: any) {
  const L = [...(Array.isArray(p.ofertas) ? p.ofertas : []), { plataforma: p.plataforma, conversao: p.conversao }]
    .filter((o: any) => o && o.conversao != null && +o.conversao > 0 && +o.conversao < 100);
  if (!L.length) return null;
  const o = L.reduce((a: any, b: any) => (+b.conversao > +a.conversao ? b : a));
  return { pct: +o.conversao, plataforma: ok(o.plataforma) };
}
export const contaClique = (cpc: number, pay: number) =>
  cpc > 0 && pay > 0 ? { cliques: Math.floor(pay / cpc), empate: (cpc / pay) * 100 } : null;
const nomeKw = (n: any) => ok(n).toLowerCase().replace(/[^a-z0-9'&\- ]+/g, " ").split(/\s+/).filter(Boolean).slice(0, 10).join(" ");
const JA_COMPROU = /\b(login|log in|my account|cancel|cancellation|customer service|phone number|contact|track order|tracking|unsubscribe|refund request|get (?:a |my )?refund|return label)\b/;
export function palavrasPlano(nome: any, pal: any[], cc: string, tipo: any = null) {
  const puro = nomeKw(nome), soma = new Map<string, number>(), ecom = tipo === "ecommerce"; // gadget não tem ingrediente
  for (const r of pal || []) {
    if (cc && r.pais !== cc) continue;
    const k = ok(r.palavra).toLowerCase().trim();
    if (k) soma.set(k, (soma.get(k) || 0) + (+r.volume || 0));
  }
  const medidas = [...soma].sort((a, b) => b[1] - a[1]).map(([k]) => k).filter((k) => !JA_COMPROU.test(k) && !(ecom && /\bingredients?\b/.test(k)));
  const base = [`${puro} review`, `${puro} reviews`, `is ${puro} legit`, `does ${puro} work`, `${puro} price`, `buy ${puro}`, `${puro} where to buy`, ...(ecom ? [] : [`${puro} ingredients`])];
  const L = [...new Set([...medidas, ...base])].slice(0, 14);
  if (!L.some((k) => k.includes("review"))) L.unshift(`${puro} review`);
  return L;
}
const fmtN = (v: number) => Math.round(v).toLocaleString("pt-BR");
const pctN = (v: number) => (Math.round(v * 100) / 100).toLocaleString("pt-BR");
const usdN = (v: number) => v >= 100 || Math.abs(v - Math.round(v)) < 0.005 ? fmtN(v) : v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const EM_PAIS: Record<string, string> = { US: "nos Estados Unidos", GB: "no Reino Unido", CA: "no Canadá", AU: "na Austrália", NZ: "na Nova Zelândia", IE: "na Irlanda" };

// ---------- O produtor anuncia a própria marca (ideia 125, a mesma leitura de js/produtormarca.js) ----------
// Os sites do produtor vêm das ofertas (menos rede de afiliado e hospedagem genérica). Se o domínio dele aparece
// nos anúncios da busca do produto no país, o clique na marca sai mais caro e muito produtor proíbe afiliado nela.
const HOSPEDA = /(^|\.)(example\.com|clickfunnels\.com|myshopify\.com|wixsite\.com|wordpress\.com|blogspot\.com|amazon\.[a-z.]+|walmart\.com|ebay\.[a-z.]+|google\.com|youtube\.com|facebook\.com)$/i;
const REDES = /(^|\.)(clickbank\.net|clkbank\.com|buygoods\.com|maxweb\.com|mxweb\.com|digistore24\.com|smartadv\.com|smartadvertising\.com|mediascalers\.com)$/i;
const hostDe = (u: any) => { try { const s = ok(u).trim(); return s ? new URL(/^https?:/i.test(s) ? s : "https://" + s).hostname.toLowerCase().replace(/^www\./, "") : ""; } catch (_) { return ""; } };
export function domReg(h: any) {
  const p = ok(h).toLowerCase().replace(/^www\./, "").split(".").filter(Boolean);
  if (p.length < 2) return "";
  const dois = p.length >= 3 && /^(co|com|org|net|gov|ac)$/.test(p[p.length - 2]) && p[p.length - 1].length === 2;
  return p.slice(dois ? -3 : -2).join(".");
}
export function sitesProdutor(p: any): string[] {
  const S = new Set<string>();
  for (const u of [p && p.url, ...((Array.isArray(p && p.ofertas) ? p.ofertas : []).map((o: any) => o && o.url))]) {
    const h = hostDe(u);
    if (!h || REDES.test(h) || HOSPEDA.test(h)) continue;
    const d = domReg(h); if (d) S.add(d);
  }
  return [...S];
}
// a coleta roda 2x por semana: segunda a quarta conta como a de segunda, quinta a domingo como a de quinta
function chaveColeta(d: string) {
  const t = Date.parse(d + "T12:00:00Z"); if (!Number.isFinite(t)) return d;
  const dt = new Date(t), w = (dt.getUTCDay() + 6) % 7;
  dt.setUTCDate(dt.getUTCDate() - (w < 3 ? w : w - 3));
  return dt.toISOString().slice(0, 10);
}
// anúncios do produto [{pais,dominio,data,posicao}] -> por país {ap, tot, topo, agora}; null quando ele não aparece
export function produtorNaBusca(ads: any[], sites: string[]) {
  const D = new Set((sites || []).map(domReg).filter(Boolean));
  if (!D.size || !Array.isArray(ads) || !ads.length) return null;
  const por = new Map<string, Map<string, { tem: boolean; topo: boolean }>>();
  for (const r of ads) {
    const cc = ok(r && r.pais).trim(), dt = ok(r && r.data).slice(0, 10);
    if (!cc || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(dt)) continue;
    const k = chaveColeta(dt);
    if (!por.has(cc)) por.set(cc, new Map());
    const M = por.get(cc)!; if (!M.has(k)) M.set(k, { tem: false, topo: false });
    if (D.has(domReg(r.dominio))) { const x = M.get(k)!; x.tem = true; if (+r.posicao === 1) x.topo = true; }
  }
  const paises: Record<string, any> = {}, livres: string[] = [];
  for (const [cc, M] of por) {
    const ks = [...M.keys()].sort(), ap = ks.filter((k) => M.get(k)!.tem).length;
    if (!ap) { livres.push(cc); continue; }
    paises[cc] = { ap, tot: ks.length, topo: ks.filter((k) => M.get(k)!.topo).length, agora: M.get(ks[ks.length - 1])!.tem };
  }
  return Object.keys(paises).length ? { paises, livres } : null;
}
// peso na escolha (igual ao painel): disputa forte (2+ coletas, 1º em metade delas) 0,8; disputa 0,9
export const pesoMarca = (m: any) => !m || !m.agora ? 1 : m.ap >= 2 && m.topo * 2 >= m.ap ? 0.8 : 0.9;
export function frasesMarca(m: any, cc: string, livres: string[] = []) {
  const em = EM_PAIS[cc] || `em ${NOME_PAIS[cc] || cc}`;
  const fora = livres.filter((c) => c !== cc && TIER1.includes(c)).map((c) => NOME_PAIS[c] || c);
  return `O produtor anuncia a própria marca ${em}: apareceu em ${m.ap} de ${m.tot} ${m.tot === 1 ? "coleta" : "coletas"}${m.topo ? `, em 1º em ${m.topo}` : ""}. O clique na marca sai mais caro e muito produtor que anuncia proíbe afiliado nela: confere a regra dele antes de montar.${fora.length ? ` Onde ele não apareceu: ${fora.join(", ")}.` : ""}`;
}
// pesa os candidatos de escolherAnunciar com os anúncios de cada um (adsDe[produto_id]) e refaz o top
export function aplicarMarca(r: any, adsDe: Record<string, any[]>) {
  const L = (r && r.cands) || [];
  for (const x of L) {
    const n = produtorNaBusca(adsDe[x.p.id] || [], sitesProdutor(x.p));
    const m = n && n.paises[x.cc];
    if (m && m.agora) { x.marca = m; x.marcaLivres = n!.livres; x.sc *= pesoMarca(m); }
  }
  L.sort((a: any, b: any) => b.sc - a.sc);
  r.top = L.slice(0, r.max || 3);
  return r;
}

// ---------- A procura do mês que vem (ideia 126, a mesma leitura de js/proxmes.js) ----------
// mensal_paises guarda 12 meses por país: o mesmo mês do ano passado diz se a procura sobe ou cai no próximo.
const MES_LONGO = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const idxMes = (a: any) => { const m = /^([0-9]{4})-([0-9]{2})$/.exec(ok(a)); return m ? (+m[1]) * 12 + (+m[2]) - 1 : null; };
export function saltoProxMes(mp: any, cc: string, hoje = new Date()) {
  const s = mp && mp[cc]; if (!s || !Array.isArray(s.v) || !s.v.length) return null;
  const fim = idxMes(s.ate); if (fim == null) return null;
  const a = hoje.getUTCFullYear() * 12 + hoje.getUTCMonth() - 12, b = a + 1, ini = fim - s.v.length + 1;
  if (a < ini || b > fim) return null;
  const va = Math.max(0, +s.v[a - ini] || 0), vb = Math.max(0, +s.v[b - ini] || 0);
  if (Math.max(va, vb) < 500 || !va) return null;
  return { pct: Math.round((vb - va) / va * 100), de: MES_LONGO[a % 12], para: MES_LONGO[b % 12] };
}
export const pesoSazon = (z: any) => !z ? 1 : z.pct >= 25 ? 1.12 : z.pct <= -25 ? 0.88 : 1;
export function aplicarSazon(r: any, mpDe: Record<string, any>, hoje = new Date()) {
  const L = (r && r.cands) || [];
  for (const x of L) {
    const z = saltoProxMes(mpDe[x.p.id], x.cc, hoje);
    if (z && Math.abs(z.pct) >= 25) { x.sazon = z; x.sc *= pesoSazon(z); }
  }
  L.sort((a: any, b: any) => b.sc - a.sc);
  r.top = L.slice(0, r.max || 3);
  return r;
}

// ---------- Lucro real de quem testou (ideias 105 e 108, as mesmas regras de js/lancereal.js) ----------
// Com 5+ assinantes, 300+ cliques e 3+ vendas no país: custo por venda real contra a comissão.
export function lucroRealDe(rows: any[], pay: number) {
  const r = (rows || []).reduce((a: any, x: any) => ({ ass: Math.max(a.ass, x.assinantes | 0), cl: a.cl + (+x.cliques || 0), v: a.v + (+x.vendas || 0), c: a.c + (+x.custo || 0) }), { ass: 0, cl: 0, v: 0, c: 0 });
  if (!(pay > 0) || r.ass < 5 || r.cl < 300 || r.v < 3 || !(r.c > 0)) return null;
  const cpa = r2(r.c / r.v), folga = pay / cpa, conv = r.v / r.cl;
  return { cpa, pay, folga, k: folga >= 1 / CPA_PCT ? "lucra" : folga >= 1 ? "empata" : "perde", ass: r.ass, vendas: r.v, cliques: r.cl, conv, teto: r2(pay * conv * CPA_PCT) };
}
export const pesoLucro = (R: any) => !R ? 1 : R.k === "lucra" ? 1.3 : R.k === "empata" ? 1.1 : 0.6;
export function frasesLucro(R: any) {
  return `Quem testou: ${R.ass}+ assinantes, ${fmtN(R.vendas)} vendas; cada venda saiu por US$ ${usdN(R.cpa)} pra comissão de US$ ${usdN(R.pay)}${R.k === "lucra" ? ", sobra lucro com folga" : R.k === "empata" ? ", lucra pouco" : ", deu prejuízo: só vale com página e anúncio melhores que a média"}.`;
}
export function escolherAnunciar(produtos: any[], comunidade: any[], args: any, rg: Regua) {
  const cc = args && args.pais ? paisDe(args.pais) : null;
  if (args && args.pais && (!cc || !TIER1.includes(cc))) throw new Error(`País fora do radar: use um destes: ${TIER1.map((c) => NOME_PAIS[c]).join(", ")}.`);
  const max = Math.max(1, Math.min(3, Math.floor(+(args && args.quantos) || 3)));
  const out: any[] = [];
  let medidos = 0, coleta = "";
  for (const p of produtos) {
    if (ok(p.coleta) > coleta) coleta = ok(p.coleta);
    const of = Array.isArray(p.ofertas) ? p.ofertas[0] || {} : {};
    const restr = ok(of.restricoes);
    const c = p.paises || {};
    const linhas = (cc ? [cc] : TIER1).map((k) => {
      const v = c[k]; if (!Array.isArray(v)) return null;
      const [vol, ads, cpc] = v;
      return { cc: k, vol: +vol || 0, ads: ads == null ? null : +ads, cpc: +cpc || 0 };
    }).filter((l: any) => l && l.ads != null) as any[];
    if (linhas.length) medidos++;
    // fora: nome confundido, nome de categoria ou parecido com outra coisa (nomes.ts), rede que proíbe Google ou anunciar no nome
    if (p.nome_confuso || riscoNome(p.nome) || /google/i.test(restr) || /brand/i.test(restr)) continue;
    const cand = linhas.filter((l) => l.vol >= rg.m).map((l) => ({ ...l, per: l.vol / (l.ads + 1) })).sort((a, b) => b.per - a.per);
    const l = cand[0];
    if (!l) continue;
    let selo = l.ads === 0 || l.per >= rg.g ? "Vale testar" : l.per >= rg.y ? "Com cautela" : null;
    if (!selo) continue;
    if (!cc && selo === "Vale testar" && analisar(p, rg).pct_busca_afiliado >= rg.n) selo = "Com cautela";
    const tend = tendencia(p.mensal), queda = !!tend && tend.k === "down";
    if (queda && selo === "Vale testar") selo = "Com cautela";
    const pay = +p.payout || 0;
    let sc = notaEscolha(l.per, l.vol, pay, tend, selo === "Com cautela", queda);
    const conta = contaClique(l.cpc, pay), conv = convRede(p);
    if (conta) {
      if (conta.empate > 5) continue;
      if (conv && conv.pct >= conta.empate * 2) sc *= 1.12; else if (conv && conv.pct < conta.empate) sc *= 0.85;
    }
    const com = resultadoAssinantes((comunidade || []).filter((r: any) => +r.produto_id === +p.id && String(r.pais).trim() === l.cc));
    const brutos = (comunidade || []).filter((r: any) => +r.produto_id === +p.id && String(r.pais).trim() === l.cc);
    const lucro = lucroRealDe(brutos, pay);
    if (lucro) sc *= pesoLucro(lucro);   // ideia 108: pelo custo por venda real, não só por "alguém vendeu"
    else if (com.length) sc *= com.reduce((a, r) => a + r.vendas, 0) > 0 ? 1.15 : 0.9;
    out.push({ p, ...l, selo, tend, queda, pay, conta, conv, com, lucro, restr, sc });
  }
  out.sort((a, b) => b.sc - a.sc);
  return { pais: cc, top: out.slice(0, max), cands: out.slice(0, max * 3), max, total: out.length, medidos, coleta };
}

// ---------- Onde quem escala acabou de entrar (ideia 104 levada pra IA) ----------
// Vem da função veteranos_entraram (supabase/veteranos.sql): site que já paga clique há 14+ dias em outro produto
// e entrou neste na última coleta. Só produto do radar, sem Google proibido e no país pedido.
export function veteranosIA(vets: any[], produtos: any[], cc: string | null, max = 4) {
  const P = new Map((produtos || []).map((p: any) => [+p.id, p]));
  const out: any[] = [];
  for (const v of vets || []) {
    const p: any = P.get(+v.produto_id); if (!p) continue;
    const of = Array.isArray(p.ofertas) ? p.ofertas[0] || {} : {};
    if (/google/i.test(ok(of.restricoes))) continue;
    const ps = ok(v.pais).split(",").map((x) => x.trim()).filter((x) => TIER1.includes(x));
    if (!ps.length || (cc && !ps.includes(cc))) continue;
    if (out.some((o) => o.produto === p.nome)) continue;
    out.push({ produto: p.nome, paises: ps.map((x) => NOME_PAIS[x] || x), site: ok(v.dominio), entrou_em: ok(v.desde).slice(0, 10) || null,
      ja_paga_clique_em: `${v.veterano_de | 0} ${(v.veterano_de | 0) === 1 ? "outro produto" : "outros produtos"}, há ${v.dias_veterano | 0}+ dias` });
    if (out.length >= max) break;
  }
  return out;
}
export function respostaAnunciar(r: any, palDe: Record<string, any[]>, args: any, vets: any[] = []) {
  const orc = Math.max(1, Math.min(10000, +(args && args.verba_dia_usd) || 20));
  const dias = r.coleta ? Math.max(0, Math.round((Date.now() - new Date(r.coleta + "T12:00:00Z").getTime()) / 864e5)) : null;
  const escolhas = r.top.map((x: any, i: number) => {
    const pais = NOME_PAIS[x.cc] || x.cc, em = EM_PAIS[x.cc] || `em ${pais}`, porque: string[] = [], atencao: string[] = [], fino: string[] = [];
    const t = x.tend;
    porque.push(`Procura: ${fmtN(x.vol)} buscas por mês ${em}${t && t.k === "up" && t.pct != null ? `, subindo ${fmtN(t.pct)}% em 3 meses` : t && t.k === "down" && t.pct != null ? `, mas caindo ${fmtN(Math.abs(t.pct))}% em 3 meses` : ""}.`);
    porque.push(x.ads === 0
      ? `Espaço: nenhum anúncio encontrado na coleta ${em}. Pode ser espaço livre ou procura que ainda não vende: começa pequeno.`
      : `Espaço: ${fmtN(x.per)} buscas pra cada anunciante (${x.ads} ${x.ads === 1 ? "anunciante" : "anunciantes"}).`);
    if (x.sazon) (x.sazon.pct > 0 ? porque : atencao).push(x.sazon.pct > 0
      ? `Mês que vem: no ano passado a procura ${em} subiu ${fmtN(x.sazon.pct)}% de ${x.sazon.de} pra ${x.sazon.para}. Montando agora, o teste aprende antes da alta e dos outros afiliados chegarem.`
      : `Mês que vem: no ano passado a procura ${em} caiu ${fmtN(Math.abs(x.sazon.pct))}% de ${x.sazon.de} pra ${x.sazon.para}. Se for testar agora, vai com verba curta ou espera o mês seguinte.`);
    if (x.conta) {
      let s = `Conta do clique: com o clique a ~US$ ${usdN(x.cpc)} e a comissão de US$ ${usdN(x.pay)}, uma venda a cada ${fmtN(x.conta.cliques)} cliques já empata (conversão de ${pctN(x.conta.empate)}%).`;
      if (x.conv) s += ` A ${x.conv.plataforma || "rede"} publica conversão de ${pctN(x.conv.pct)}%${x.conv.pct >= x.conta.empate ? ", acima do empate" : ", abaixo do empate"}.`;
      (x.conv && x.conv.pct < x.conta.empate ? atencao : porque).push(s);
    }
    if (x.lucro) (x.lucro.k === "perde" ? atencao : porque).push(frasesLucro(x.lucro));
    else if (x.com.length) {
      const cl = x.com.reduce((a: number, c: any) => a + c.cliques, 0), v = x.com.reduce((a: number, c: any) => a + c.vendas, 0);
      (v ? porque : atencao).push(`Resultado dos assinantes: ${x.com[0].assinantes}+ assinantes somaram ${fmtN(cl)} cliques e ${fmtN(v)} ${v === 1 ? "venda" : "vendas"} (soma anônima).`);
    }
    if (x.marca) atencao.push(frasesMarca(x.marca, x.cc, x.marcaLivres || []));
    if (x.queda) atencao.push("A procura vem caindo: teste curto, sem esticar a verba.");
    if (x.restr) atencao.push("A rede tem regras de anúncio pra essa oferta: ler antes de subir.");
    if (x.vol < 1000) fino.push("procura pequena (menos de mil buscas por mês)");
    if (!(x.cpc > 0)) fino.push("CPC ainda não medido nesse país");
    if (!(x.pay > 0)) fino.push("comissão não informada pela rede");
    if (!t) fino.push("sem histórico de procura mês a mês");
    if (!x.conv && !x.com.length) fino.push("sem conversão publicada nem resultado de assinantes");
    const meta = x.pay > 0 ? Math.round(x.pay * CPA_PCT) : null;
    // ideia 105: com a conversão real de quem testou, o limite começa em 60% do clique de empate (nunca acima do medido)
    const teto = x.lucro ? (x.cpc > 0 ? Math.min(r2(x.cpc), x.lucro.teto) : x.lucro.teto) : x.cpc > 0 ? r2(x.cpc * 1.2) : null;
    const semana = r2(orc * DIAS_TESTE);
    const kws = palavrasPlano(x.p.nome, palDe[x.p.id] || [], x.cc, x.p.tipo);
    return {
      ordem: i + 1, produto: x.p.nome, plataforma: x.p.plataforma, nicho: x.p.categoria || null, pais, selo: x.selo,
      comissao_usd: x.pay || null, por_que: porque, atencao, dado_fino: fino,
      plano: {
        pais: `${pais}, só ele na campanha`, palavras: kws,
        lance: teto ? `Maximizar cliques com limite de CPC de US$ ${usdN(teto)}${x.lucro ? ` (quem testou vendeu 1 a cada ${fmtN(1 / x.lucro.conv)} cliques: o clique empata em US$ ${usdN(r2(x.pay * x.lucro.conv))} e o limite fica em 60% disso, sem passar do CPC medido)` : ""} até a primeira venda; depois, CPA desejado${meta ? ` de US$ ${meta} (60% da comissão)` : ""}.`
          : `Maximizar cliques com limite de CPC baixo até medir o clique; depois, CPA desejado${meta ? ` de US$ ${meta} (60% da comissão)` : ""}.`,
        verba_teste: `US$ ${usdN(orc)} por dia por ${DIAS_TESTE} dias (US$ ${usdN(semana)}).`,
        regua_de_pausa: meta ? `Revisar se gastar US$ ${2 * meta} sem venda; pausar em US$ ${3 * meta} sem venda.${semana < 3 * meta ? " A semana do teste não chega na régua: deixar rodar mais uns dias antes de decidir." : ""}` : "Pausar quando gastar umas 3 comissões sem venda.",
        pagina_e_campanha: "No painel do ZenSpy, o botão Montar página e campanha desse produto gera a página de review e a campanha pausada pro Google Ads Editor.",
      },
    };
  });
  return {
    coleta: r.coleta || null, dias_desde_a_coleta: dias, pais: r.pais ? NOME_PAIS[r.pais] : "todos os países Tier 1",
    escolhas, outros_com_espaco: Math.max(0, r.total - escolhas.length),
    quem_escala_acabou_de_entrar: vets.length ? { o_que_e: "Sites que já pagam clique há 2+ semanas em outro produto (sinal de que lucram) e entraram nestes na última coleta. Vale olhar antes dos outros afiliados.", produtos: vets } : null,
    vazio: escolhas.length ? null : r.pais ? `Nenhum produto com espaço pra anunciar em ${NOME_PAIS[r.pais]} nesta coleta. Tente sem país.` : "Nenhum produto com espaço pra anunciar nesta coleta.",
    aviso: "\"Mais chance\" não é venda garantida: é a leitura dos dados de fora (busca, anúncios, rede) e do resultado anônimo dos assinantes. O que decide é o teste, com a régua de pausa. Anúncio sem promessa de cura ou de resultado, dentro das regras do Google. O painel mostra também concorrência entrando e mudança na página do produtor.",
  };
}

// ---------- Montar a campanha pela IA (ideia 130): o kit pronto pra colar, sem abrir o painel ----------
// Mesmas peças do kit do site (js/kit.js): palavras com o nome (sempre com review), negativas base + as da comunidade
// (101) que não bloqueiam palavra do kit, buscas que venderam pra outros assinantes (102), títulos e descrições em
// inglês do anúncio responsivo (sem promessa, sem "official"), lance inicial pela conversão real (105) e a régua.
export const NEG_BASE = ["amazon", "walmart", "ebay", "costco", "target", "cvs", "walgreens", "gnc", "aliexpress", "free sample", "pdf", "reddit", "youtube", "tiktok", "lawsuit", "cancel", "customer service", "phone number", "login", "track order", "affiliate", "clickbank", "jobs", "recipe", "homemade"];
const ING = ["US", "GB", "CA", "AU", "NZ", "IE"];
export function textosAnuncio(nome: string, ano = new Date().getFullYear()) {
  const n = ok(nome).trim();
  const T = [`${n} Review`, `${n} Review ${ano}`, `${n} Honest Review`, `Is ${n} Worth It?`, `Is ${n} Legit?`, `${n}: Pros and Cons`, `${n} Customer Reviews`, `Before You Buy ${n}`, `${n} Ingredients & Price`, `Where to Buy ${n}`, `Compare ${n} Prices`, `${n} Reviews: Read First`, n];
  const G = ["Independent Review", "Pros and Cons", "Read Before You Buy", "Prices and Refund Policy", "Ingredients Explained", "Where to Buy"];
  const D = [`Independent ${n} review: ingredients, price, refund policy and what customers report.`, `Read this before you buy ${n}. Pros, cons, pricing and where to find the real product.`,
    `We looked at ${n}'s ingredients, price and refund policy. See the full breakdown here.`, `Thinking about ${n}? Compare prices, bundles and the refund policy in one place.`,
    `Independent ${n} review: ingredients, price and refund policy.`, `Read this before you buy ${n}: pros, cons and prices.`,
    "Independent review: ingredients, price, refund policy and what customers report.", "Read this before you buy. Pros, cons, pricing and where to find the real product.",
    "We looked at the ingredients, price and refund policy. See the full breakdown here.", "Compare prices, bundles and the refund policy in one place before you decide."];
  const uni = (L: string[]) => { const v = new Set<string>(); return L.filter((x) => { const k = x.toLowerCase().replace(/\s+/g, " ").trim(); if (v.has(k)) return false; v.add(k); return true; }); };
  const C = uni(T.filter((x) => x.length <= 30)), g = uni(G).slice(0, 6);
  return { titulos: uni([...C.slice(0, 15 - g.length), ...g, ...C.slice(15 - g.length)]).slice(0, 15), descricoes: D.filter((x) => x.length <= 90).slice(0, 4) };
}
const bloqueia = (neg: string, kw: string) => (" " + kw + " ").includes(" " + neg + " ");
export function lanceInicial(cpc: number, pay: number, comu: any) {
  const ok5 = comu && (comu.assinantes | 0) >= 5 && +comu.cliques >= 300 && +comu.vendas >= 3;
  if (ok5 && pay > 0) {
    const conv = +comu.vendas / +comu.cliques, empate = pay * conv, lim = r2(empate * CPA_PCT);
    const limite = cpc > 0 ? Math.min(lim, r2(cpc)) : lim;
    return { limite, texto: `Limite de CPC de US$ ${usdN(limite)}: quem testou ${EM_PAIS[ok(comu.pais).trim()] || "no país"} vendeu 1 a cada ${fmtN(1 / conv)} cliques, então o clique empata em US$ ${usdN(empate)} e o limite fica em 60% disso${cpc > 0 && lim > cpc ? ", sem passar do CPC medido" : ""}.`, real: true };
  }
  if (cpc > 0) return { limite: r2(cpc * 1.2), texto: `Limite de CPC de US$ ${usdN(r2(cpc * 1.2))} (o CPC medido com 20% de folga) até a primeira venda.`, real: false };
  return { limite: null, texto: "CPC ainda não medido no país: começa com limite baixo e sobe aos poucos até aparecer.", real: false };
}
export function melhorTier1(p: any) {
  let m: string | null = null, best = -1;
  for (const cc of TIER1) {
    const v = p && p.paises && p.paises[cc]; if (!Array.isArray(v) || v[1] == null) continue;
    const por = (+v[0] || 0) / ((+v[1] || 0) + 1); if (por > best) { best = por; m = cc; }
  }
  return m;
}
export function montarCampanha(p: any, cc: string, pal: any[], negComu: any[], palComu: any[], comu: any[], args: any = {}) {
  const pais = NOME_PAIS[cc] || cc, of = Array.isArray(p.ofertas) ? p.ofertas[0] || {} : {}, restr = ok(of.restricoes);
  if (/google/i.test(restr)) return { pode: false, motivo: `A rede proíbe Google Ads pra ${p.nome}. Não monta campanha: escolha outro produto.` };
  const v = p.paises && p.paises[cc];
  const cpc = Array.isArray(v) && +v[2] > 0 ? +v[2] : 0, pay = +p.payout || 0;
  const orc = Math.max(1, Math.min(10000, +(args && args.verba_dia_usd) || 20));
  const kws = palavrasPlano(p.nome, pal, cc, p.tipo);
  const nomeLow = nomeKw(p.nome);
  const pc = (palComu || []).map((x: any) => ok(x.termo).toLowerCase().trim()).filter((t: string) => t && t.includes(nomeLow) && !kws.includes(t));
  // quem busca loja, atendimento ou grátis não compra pelo afiliado: a negativa base tira a palavra medida, não o contrário
  const todas = [...kws, ...pc].filter((k) => !NEG_BASE.some((n) => bloqueia(n, k)));
  const negs = [...new Set([...NEG_BASE, ...(negComu || []).map((x: any) => ok(x.palavra).toLowerCase().trim()).filter(Boolean)])]
    .filter((n) => !todas.some((k) => bloqueia(n, k)));
  const daComu = negs.filter((n) => !NEG_BASE.includes(n));
  const meuComu = (comu || []).find((r: any) => ok(r.pais).trim() === cc && +r.produto_id === +p.id);
  const lance = lanceInicial(cpc, pay, meuComu);
  const meta = pay > 0 ? Math.round(pay * CPA_PCT) : null;
  const ing = ING.includes(cc), tx = ing ? textosAnuncio(p.nome) : null;
  const atencao: string[] = [];
  if (p.nome_confuso || riscoNome(p.nome)) atencao.push("O nome se confunde com outra busca: deixa só as palavras com review, buy e price e olha os termos de pesquisa nos primeiros dias.");
  if (restr) atencao.push(`A rede tem regras pra anunciar essa oferta${restr ? ` ("${restr.slice(0, 120)}")` : ""}: ler antes de subir.`);
  if (!pay) atencao.push("Comissão não informada pela rede: sem a régua de pausa em dólar.");
  return {
    pode: true, produto: p.nome, pais, comissao_usd: pay || null, coleta: p.coleta || null,
    campanha: {
      nome: `${p.nome} · ${cc}`, tipo: "Pesquisa, só Rede de Pesquisa do Google (sem parceiros e sem Display), criada PAUSADA",
      local: `${pais}, só pessoas que estão no país`, idioma: ing ? "inglês" : "a língua do país",
      orcamento_dia_usd: orc, lance: lance.texto, depois_da_venda: meta ? `Com 15+ vendas, CPA desejado de US$ ${meta} (60% da comissão).` : "Com 15+ vendas, CPA desejado de 60% da comissão.",
    },
    palavras_exata: todas.map((k) => `[${k}]`), palavras_frase: todas.map((k) => `"${k}"`),
    palavras_que_venderam_pra_outros: pc,
    negativas_frase: negs.map((n) => `"${n}"`), negativas_da_comunidade: daComu,
    anuncio: tx ? { titulos: tx.titulos, descricoes: tx.descricoes, fixar: "Fixe na posição 1 um título com o endereço do teu site, pra deixar claro quem anuncia." } : null,
    anuncio_outro_idioma: tx ? null : "Títulos e descrições na língua do país saem prontos no painel do ZenSpy (Da frase à campanha). Se for escrever aqui, seguir as mesmas regras abaixo.",
    regua_de_pausa: meta ? `Revisar se gastar US$ ${2 * meta} sem venda; pausar em US$ ${3 * meta} sem venda.` : "Pausar quando gastar umas 3 comissões sem venda.",
    atencao,
    regras_do_texto: "Sem promessa de cura ou resultado, sem urgência falsa, sem estrelas ou depoimento inventado e nunca dizer que é o site oficial: afiliado não é o oficial.",
    proximo_passo: "Cria a campanha pausada, confere a página de review e o link de afiliado e só então liga. No painel, o botão Montar página e campanha gera o arquivo do Google Ads Editor e, com a conta ligada, sobe direto na conta.",
  };
}

// ---------- Minha conta (ideia 129): o assinante pergunta pela IA como estão as campanhas dele ----------
// Lê só o que o Script do próprio assinante já mandou (gestor_dias, 14 dias) e dá o veredito por campanha com a
// mesma régua do painel: meta = 60% da comissão, pausa com 3 metas gastas sem venda, revisa com 2, sobe orçamento
// quando vende dentro da meta e perde busca por orçamento. Comissão = a do radar (o painel usa a do Piloto).
const pedacosNome = (n: any) => ok(n).toLowerCase().replace(/^exemplo\s+/, "").split(/\s+/).filter((x) => x.length >= 3);
export function produtoDaCampanha(camp: string, produtos: any[]) {
  const c = ok(camp).toLowerCase(); let melhor: any = null, tam = 0;
  for (const p of produtos || []) {
    const ps = pedacosNome(p.nome); if (!ps.length || !ps.every((x) => c.includes(x))) continue;
    const t = ps.join(" ").length; if (t > tam) { melhor = p; tam = t; }
  }
  return melhor;
}
const din = (v: number, m: string) => m && m !== "USD" ? `${m} ${usdN(v)}` : `US$ ${usdN(v)}`;
// ideia 133: a conversão real de quem testou o mesmo produto no país da campanha (nome termina em " · US")
// muda a régua da conta: pausa pelos cliques sem venda (107) e compara o custo por venda com o de quem testou.
export function paisDaCampanha(nome: string) {
  const m = ok(nome).match(/[·|\-–]\s*([A-Za-z]{2,3}|[A-Za-zÀ-ú ]{4,})\s*$/);
  return m ? paisDe(m[1].trim()) : null;
}
export function convReal(rows: any[], pay: number) {
  const r = (rows || []).reduce((a: any, x: any) => ({ ass: Math.max(a.ass, x.assinantes | 0), cl: a.cl + (+x.cliques || 0), v: a.v + (+x.vendas || 0), c: a.c + (+x.custo || 0) }), { ass: 0, cl: 0, v: 0, c: 0 });
  if (r.ass < 5 || r.cl < 300 || r.v < 3) return null;
  const c = r.v / r.cl; if (!(c > 0 && c < 1)) return null;
  const k = (p: number) => Math.ceil(Math.log(p) / Math.log(1 - c));
  return { conv: c, cada: Math.round(1 / c), rev: k(0.2), pausa: k(0.05), ass: r.ass, cpa: r.c > 0 ? r2(r.c / r.v) : null, pay };
}
export function minhaConta(rows: any[], produtos: any[], extra: { acoes?: any[]; vendas?: any[]; comu?: any[] } = {}) {
  const R = (rows || []).filter((r) => r && r.campanha);
  if (!R.length) return { ligada: false, como_ligar: "A conta do Google Ads ainda não mandou dados pro ZenSpy. No painel do ZenSpy, em Minha conta, o Script é colado uma vez no Google Ads e manda os números todo dia." };
  const base = R.some((r) => r.rel === "camp") ? "camp" : "kw";
  const dias = [...new Set(R.filter((r) => r.rel === base).map((r) => ok(r.dia).slice(0, 10)))].sort();
  const corte = dias.length > 3 ? dias[dias.length - 3] : null;
  const mo = new Map<string, number>(); for (const r of R) if (r.moeda) mo.set(r.moeda, (mo.get(r.moeda) || 0) + 1);
  const moeda = [...mo].sort((a, b) => b[1] - a[1])[0]?.[0] || "USD";
  const C = new Map<string, any>();
  for (const r of R) {
    if (r.rel !== base) continue;
    const a = C.get(r.campanha) || { campanha: r.campanha, custo: 0, conv: 0, cliques: 0, imp: 0, c3: 0, v3: 0, ult: "", orc: null, perd: null, estado: "" };
    const d = ok(r.dia).slice(0, 10);
    a.custo += +r.custo || 0; a.conv += +r.conv || 0; a.cliques += +r.cliques || 0; a.imp += +r.imp || 0;
    if (corte && d >= corte) { a.c3 += +r.custo || 0; a.v3 += +r.conv || 0; }
    if (d >= a.ult) { a.ult = d; if (r.orc != null) a.orc = +r.orc; if (r.perd_orc != null) a.perd = +r.perd_orc; if (r.estado) a.estado = ok(r.estado); }
    C.set(r.campanha, a);
  }
  const ORD: Record<string, number> = { pausar: 0, prejuizo: 1, revisar: 2, baixar_lance: 3, subir_orcamento: 4, segurar: 5, testando: 6, pausada: 7, sem_produto: 8 };
  const camps = [...C.values()].map((a) => {
    const p = produtoDaCampanha(a.campanha, produtos), pay = p ? +p.payout || 0 : 0, usd = moeda === "USD";
    const meta = pay > 0 ? Math.round(pay * CPA_PCT) : 0, cpa = a.conv > 0 ? a.custo / a.conv : null;
    const cc = paisDaCampanha(a.campanha);
    const Q = p && cc && pay > 0 ? convReal((extra.comu || []).filter((x: any) => +x.produto_id === +p.id && ok(x.pais).trim() === cc), pay) : null;
    const quem = Q ? ` Quem testou ${EM_PAIS[cc!] || "no país"} vendeu 1 a cada ${Q.cada} cliques` : "";
    let k = "testando", o = "";
    if (/PAUSED|REMOVED/i.test(a.estado)) { k = "pausada"; o = "Pausada no Google Ads."; }
    else if (!p) { k = "sem_produto"; o = "Não achei o produto do ZenSpy pelo nome da campanha: no painel dá pra ligar a campanha ao produto."; }
    else if (!pay || !usd) { k = "testando"; o = !usd ? `Conta em ${moeda}: a régua em dólar fica no painel, que usa a cotação que você salvou.` : "Sem comissão no radar: põe a comissão no Piloto do painel pra ter a régua."; }
    else if (!a.conv && Q && a.cliques >= Q.pausa) { k = "pausar"; o = `${a.cliques} cliques sem venda.${quem}: com esses cliques, a chance de a campanha ainda vender sem mudar nada é de 5%. Pausa e revisa palavras e página, mesmo antes das 3 metas (US$ ${3 * meta}).`; }
    else if (!a.conv && Q && a.cliques >= Q.rev && a.custo < 3 * meta) { k = "revisar"; o = `${a.cliques} cliques sem venda.${quem}, e a esta altura 4 em 5 já teriam vendido. Revisa termos e página; a régua pausa com ${Q.pausa} cliques sem venda.`; }
    else if (!a.conv && a.custo >= 3 * meta) { k = "pausar"; o = `Gastou ${din(a.custo, moeda)} sem venda, passou de 3 metas (US$ ${3 * meta}). Pausa a campanha.`; }
    else if (!a.conv && a.custo >= 2 * meta) { k = "revisar"; o = `Gastou ${din(a.custo, moeda)} sem venda, passou de 2 metas (US$ ${2 * meta}). Revisa palavras, termos e página antes de chegar em US$ ${3 * meta}.`; }
    else if (!a.conv) { k = "testando"; o = `Gastou ${din(a.custo, moeda)} sem venda ainda; a régua pausa em US$ ${3 * meta}${Q ? ` ou com ${Q.pausa} cliques sem venda (quem testou vendeu 1 a cada ${Q.cada})` : ""}.`; }
    else if (cpa! > pay) { k = "prejuizo"; o = `Cada venda saiu por ${din(cpa!, moeda)} pra comissão de US$ ${usdN(pay)}: dá prejuízo.${Q && Q.cpa && Q.cpa < cpa! ? `${quem}, a US$ ${usdN(Q.cpa)} por venda: dá pra vender mais barato, olha preço do clique e página.` : ""} Pausa as palavras que gastam sem vender ou baixa o lance.`; }
    else if (cpa! > meta) { k = "baixar_lance"; o = `Cada venda saiu por ${din(cpa!, moeda)}, acima da meta de US$ ${meta} e abaixo da comissão. Baixa o lance 10 a 15% e espera uns 3 dias.`; }
    else if (a.perd != null && a.perd >= 0.2) { k = "subir_orcamento"; o = `Cada venda saiu por ${din(cpa!, moeda)}, dentro da meta de US$ ${meta}, e a campanha perde ${Math.round(a.perd * 100)}% das buscas por orçamento. Sobe o orçamento em até 20% e espera uns 3 dias.`; }
    else { k = "segurar"; o = `Cada venda saiu por ${din(cpa!, moeda)}, dentro da meta de US$ ${meta}. Segura uns 3 dias sem mexer e confere de novo.`; }
    return {
      campanha: a.campanha, produto: p ? p.nome : null, comissao_usd: pay || null, gasto_14_dias: r2(a.custo), vendas_google: r2(a.conv),
      cliques: a.cliques, custo_por_venda: cpa == null ? null : r2(cpa), ultimos_3_dias: corte ? { gasto: r2(a.c3), vendas: r2(a.v3) } : null,
      orcamento_dia: a.orc, perde_por_orcamento_pct: a.perd == null ? null : Math.round(a.perd * 100), veredito: k, o_que_fazer: o,
      quem_testou_no_pais: Q ? { assinantes: Q.ass, vende_1_a_cada_cliques: Q.cada, custo_por_venda_usd: Q.cpa, pausa_com_cliques_sem_venda: Q.pausa } : null,
    };
  }).sort((x, y) => (ORD[x.veredito] - ORD[y.veredito]) || (y.gasto_14_dias - x.gasto_14_dias));
  const fazer = camps.filter((c) => ["pausar", "prejuizo", "revisar", "baixar_lance", "subir_orcamento"].includes(c.veredito)).slice(0, 3).map((c) => `${c.campanha}: ${c.o_que_fazer}`);
  const ac = extra.acoes || [], vd = extra.vendas || [];
  return {
    ligada: true, ultimo_dia: dias[dias.length - 1] || null, moeda,
    ordem_do_dia: fazer.length ? fazer : ["Nada pra mexer hoje: as campanhas estão dentro da régua ou ainda juntando dado."],
    campanhas: camps.slice(0, 15),
    acoes_do_zenspy: ac.length ? { esperando_o_script: ac.filter((a) => a.estado === "aprovada" || a.estado === "enviada").length, falharam_14_dias: ac.filter((a) => a.estado === "falhou").length } : null,
    vendas_que_voltaram_pro_google: vd.length ? { total_14_dias: vd.length, contadas: vd.filter((v) => v.estado === "subiu").length, falharam: vd.filter((v) => v.estado === "falhou").length } : null,
    aviso: "Números que o Script da tua conta mandou (até ontem), com a régua do ZenSpy: meta de custo por venda = 60% da comissão. O painel tem a leitura completa (termos, horário, aparelho, página). Mexe numa coisa por vez.",
  };
}

// ---------- Escalar pro próximo país pela IA (ideias 76, 109 e 128 levadas pra minha_conta) ----------
// Campanha que vende dentro da meta ganha o próximo país Tier 1 onde o produto ainda não roda: quem testou e lucrou
// vem antes, prejuízo vai pro fim, e o mês que vem (mesmo mês do ano passado) pesa a folga de busca por anunciante.
export function proximoPaisIA(p: any, ativos: string[], comu: any[], mp: any, hoje = new Date()) {
  const pay = +p.payout || 0, ord = (R: any) => !R ? 1 : R.k === "lucra" ? 0 : R.k === "empata" ? 1 : 2;
  const L = TIER1.filter((cc) => !ativos.includes(cc)).map((cc) => {
    const v = p.paises && p.paises[cc]; if (!Array.isArray(v) || v[1] == null || !(+v[0] > 0)) return null;
    const z = saltoProxMes(mp, cc, hoje);
    const lr = lucroRealDe((comu || []).filter((x: any) => +x.produto_id === +p.id && ok(x.pais).trim() === cc), pay);
    return { cc, per: (+v[0] || 0) / ((+v[1] || 0) + 1) * pesoSazon(z), z, lr, busca: +v[0] || 0, anunciantes: +v[1] || 0 };
  }).filter(Boolean) as any[];
  L.sort((a, b) => ord(a.lr) - ord(b.lr) || b.per - a.per);
  return L[0] || null;
}
export function escalarConta(res: any, produtos: any[], comu: any[], mpDe: Record<string, any>, hoje = new Date()) {
  if (!res || !res.ligada) return res;
  const ativos: Record<string, string[]> = {};
  for (const c of res.campanhas || []) {
    const p = produtoDaCampanha(c.campanha, produtos), cc = paisDaCampanha(c.campanha);
    if (p && cc && c.veredito !== "pausada") (ativos[p.id] ||= []).push(cc);
  }
  const extra: string[] = [];
  for (const c of res.campanhas || []) {
    if (!["segurar", "subir_orcamento"].includes(c.veredito) || !(c.vendas_google >= 2)) continue;
    const p = produtoDaCampanha(c.campanha, produtos); if (!p || /google/i.test(ok((Array.isArray(p.ofertas) ? p.ofertas[0] || {} : {}).restricoes))) continue;
    const cc0 = paisDaCampanha(c.campanha), at = [...new Set([...(ativos[p.id] || []), ...(cc0 ? [cc0] : [])])];
    const x = proximoPaisIA(p, at, comu, mpDe[p.id], hoje); if (!x) continue;
    const em = EM_PAIS[x.cc] || `em ${NOME_PAIS[x.cc] || x.cc}`;
    let t = `Dá pra levar ${p.nome} ${em}: ${fmtN(x.busca)} buscas por mês pra ${fmtN(x.anunciantes)} ${x.anunciantes === 1 ? "anunciante" : "anunciantes"}.`;
    if (x.lr) t += ` Quem testou lá: cada venda saiu por US$ ${usdN(x.lr.cpa)} pra comissão de US$ ${usdN(x.lr.pay)}${x.lr.k === "lucra" ? ", sobra lucro com folga" : x.lr.k === "empata" ? ", lucra pouco" : ", deu prejuízo: só leva com página e anúncio melhores que a média"}.`;
    if (x.z && Math.abs(x.z.pct) >= 25) t += x.z.pct > 0 ? ` No ano passado a procura lá subiu ${x.z.pct}% de ${x.z.de} pra ${x.z.para}: bom momento pra entrar.` : ` No ano passado a procura lá caiu ${-x.z.pct}% de ${x.z.de} pra ${x.z.para}: se der, espera o mês seguinte.`;
    t += ` A ferramenta montar_campanha com pais ${x.cc} devolve a campanha pronta no idioma de lá.`;
    c.escalar_para = { pais: NOME_PAIS[x.cc] || x.cc, codigo: x.cc, o_que_fazer: t };
    if (extra.length < 2 && !extra.some((e) => e.startsWith(p.nome))) extra.push(`${p.nome}: ${t}`);
  }
  if (extra.length) {
    const nada = res.ordem_do_dia.length === 1 && /^Nada pra mexer/.test(res.ordem_do_dia[0]);
    res.ordem_do_dia = (nada ? [] : res.ordem_do_dia).concat(extra).slice(0, 4);
  }
  return res;
}

// ---------- Termos da conta pela IA (ideias 74 e 78 levadas pra minha_conta) ----------
// O relatório de termos que o Script manda (rel 'termo'): busca de quem já comprou ou que não cita o produto e só
// gastou vira negativa exata; busca que vendeu dentro da meta, não veio de [exata] e ainda não é palavra vira palavra exata.
const EXATA = /\b(exact|exata|exacta|exakt|exacte|esatta)\b/i, PERTO = /close|variant|pr[oó]xim|cercan|nah|proche|simil/i;
const chaveT = (t: any) => semAcento(ok(t)).replace(/[\[\]"+]/g, " ").replace(/\s+/g, " ").trim();
export function termosConta(termos: any[], kws: any[], produtos: any[], max = 6) {
  const ja = new Set((kws || []).map((k: any) => chaveT(k.txt)));
  const P = new Map<string, any>();
  for (const r of termos || []) {
    const p = produtoDaCampanha(r.campanha, produtos), t = chaveT(r.txt); if (!p || !t) continue;
    const g = P.get(p.id) || { p, M: new Map<string, any>() };
    const a = g.M.get(t) || { txt: t, cliques: 0, custo: 0, conv: 0, exata: false, tipos: new Set<string>() };
    a.cliques += +r.cliques || 0; a.custo += +r.custo || 0; a.conv += +r.conv || 0;
    if (r.corresp) { a.tipos.add(ok(r.corresp)); if (EXATA.test(ok(r.corresp)) && !PERTO.test(ok(r.corresp))) a.exata = true; }
    g.M.set(t, a); P.set(p.id, g);
  }
  const out: any[] = [];
  for (const { p, M } of P.values()) {
    const nome = chaveT(p.nome).toLowerCase(), ped = nome.split(" ").filter((x: string) => x.length >= 3);
    const pay = +p.payout || 0, meta = pay > 0 ? pay * CPA_PCT : 0;
    const L = [...M.values()];
    const neg = L.filter((a) => !(a.conv > 0) && a.custo > 0).map((a) => {
      const t = a.txt.toLowerCase();
      const por = JA_COMPROU.test(t) ? "busca de quem já comprou" : ped.length && !ped.some((x: string) => t.includes(x)) ? "não cita o produto" : "";
      return por ? { termo: a.txt, gasto_usd: r2(a.custo), cliques: a.cliques, por } : null;
    }).filter(Boolean).sort((x: any, y: any) => y.gasto_usd - x.gasto_usd).slice(0, max);
    const pal = L.filter((a) => a.conv > 0 && !a.exata && !ja.has(a.txt) && !JA_COMPROU.test(a.txt.toLowerCase()) && a.txt.split(" ").length <= 10 && a.txt.length <= 80)
      .map((a) => ({ termo: a.txt, vendas: r2(a.conv), custo_por_venda_usd: r2(a.custo / a.conv), dentro_da_meta: meta > 0 ? a.custo / a.conv <= meta : null, cita_o_produto: !ped.length || ped.some((x: string) => a.txt.toLowerCase().includes(x)) }))
      .sort((x: any, y: any) => (+!!y.dentro_da_meta - +!!x.dentro_da_meta) || y.vendas - x.vendas).slice(0, max);
    if (!neg.length && !pal.length) continue;
    out.push({ produto: p.nome,
      negativas_exatas: neg.length ? { o_que_fazer: `Pôr em [exata] como negativa: ${neg.map((x: any) => `[${x.termo}]`).join(", ")}. Só gastaram, sem venda.`, termos: neg } : null,
      viram_palavra_exata: pal.length ? { o_que_fazer: `Pôr como palavra em [exata] no grupo onde vendeu, com o lance do grupo: ${pal.map((x: any) => `[${x.termo}]`).join(", ")}.${pal.some((x: any) => !x.cita_o_produto) ? " A que não cita o produto começa com lance mais baixo." : ""}`, termos: pal } : null });
  }
  return out.sort((a, b) => (b.negativas_exatas?.termos.reduce((s: number, x: any) => s + x.gasto_usd, 0) || 0) - (a.negativas_exatas?.termos.reduce((s: number, x: any) => s + x.gasto_usd, 0) || 0)).slice(0, 8);
}

// ---------- Gasto da ampla que o Google esconde, pela IA (ideia 136 levada pra minha_conta) ----------
// o relatório de termos só mostra busca com volume; o que a ampla gastou além do que os termos dela mostram foi pra
// busca escondida, que não dá pra negativar. Mesma régua do painel (js/gastocego.js): 3+ termos na campanha, ampla
// US$ 30+, escondido 30%+ e US$ 20+ e nenhuma venda nele. Perto das 5000 linhas de termo a soma fica curta: pula.
const AMPLA_T = /^(BROAD|AI_MAX_BROAD_MATCH)$/;
export function escondidoConta(termos: any[], kws: any[], produtos: any[]) {
  if ((termos || []).length >= 4900) return [];
  const C = new Map<string, any>();
  const de = (c: string) => { if (!C.has(c)) C.set(c, { campanha: c, kB: 0, cB: 0, tB: 0, vB: 0, nT: 0, K: new Map<string, number>(), V: new Map<string, number>() }); return C.get(c); };
  for (const r of kws || []) {
    if (!r || !r.campanha || ok(r.corresp) !== "BROAD") continue;
    const a = de(r.campanha), t = chaveT(r.txt); a.kB += +r.custo || 0; a.cB += +r.conv || 0; if (t) a.K.set(t, (a.K.get(t) || 0) + (+r.custo || 0));
  }
  for (const r of termos || []) {
    if (!r || !r.campanha) continue;
    const a = de(r.campanha); a.nT++;
    if (AMPLA_T.test(ok(r.corresp))) { a.tB += +r.custo || 0; a.vB += +r.conv || 0; if (+r.conv > 0) { const t = chaveT(r.txt); if (t) a.V.set(t, (a.V.get(t) || 0) + (+r.conv || 0)); } }
  }
  const out: any[] = [];
  for (const a of C.values()) {
    if (a.nT < 3 || a.kB < 30) continue;
    const cego = a.kB - a.tB, parte = cego / a.kB;
    if (parte < 0.3 || cego < 20 || Math.max(0, a.cB - a.vB) >= 0.5) continue;
    const p = produtoDaCampanha(a.campanha, produtos);
    const amplas = [...a.K].filter(([, c]) => c > 0).sort((x, y) => y[1] - x[1]).slice(0, 4).map(([palavra, c]) => ({ palavra, gasto_usd: r2(c) }));
    const venderam = [...a.V].sort((x, y) => y[1] - x[1]).slice(0, 4).map(([termo, v]) => ({ termo, vendas: r2(v) }));
    out.push({ campanha: a.campanha, produto: p ? p.nome : null, gasto_da_ampla_usd: r2(a.kB), aparece_no_relatorio_usd: r2(a.tB), escondido_usd: r2(cego), parte_escondida_pct: Math.round(parte * 100), amplas,
      venderam_na_ampla: venderam,
      o_que_fazer: `Pôr as mesmas palavras como frase (${amplas.map((x) => `"${x.palavra}"`).join(", ")}) e pausar as amplas.${venderam.length ? ` Antes, pôr em [exata] as buscas da ampla que venderam: ${venderam.map((x) => `[${x.termo}]`).join(", ")}.` : ""} Busca escondida não dá pra negativar.` });
  }
  return out.sort((x, y) => y.escondido_usd - x.escondido_usd).slice(0, 3);
}

// ideia 139 (a 138 pela IA): a mesma palavra, no mesmo tipo de correspondência, com gasto em 2+ campanhas. Fica a que
// mais vendeu (sem venda, a do clique mais barato); a pausa por um toque é no painel (o Script pausa pelo texto, então
// só quando a campanha que sai tem essa palavra num tipo só). Régua em dólar: chamar só com a conta em USD.
export function duplicadasConta(kws: any[], produtos: any[]) {
  const TIPOS: Record<string, string> = { EXACT: "exata", PHRASE: "frase", BROAD: "ampla" };
  const K = new Map<string, any>(), T = new Map<string, Map<string, Set<string>>>();
  for (const r of kws || []) {
    if (!r || !r.campanha) continue;
    const t = chaveT(r.txt), tp = ok(r.corresp); if (!t || !TIPOS[tp]) continue;
    const c = String(r.campanha);
    if (!T.has(c)) T.set(c, new Map()); const tc = T.get(c)!; if (!tc.has(t)) tc.set(t, new Set()); tc.get(t)!.add(tp);
    const k = t + "|" + tp; if (!K.has(k)) K.set(k, { txt: t, tipo: tp, C: new Map<string, any>() });
    const g = K.get(k), a = g.C.get(c) || { campanha: c, custo: 0, conv: 0, cliques: 0 };
    a.custo += +r.custo || 0; a.conv += +r.conv || 0; a.cliques += +r.cliques || 0; g.C.set(c, a);
  }
  const mostra = (t: string, tp: string) => tp === "EXACT" ? `[${t}]` : tp === "PHRASE" ? `"${t}"` : t;
  const lado = (a: any) => ({ campanha: a.campanha, gasto_usd: r2(a.custo), cliques: a.cliques, cpc_usd: r2(a.custo / a.cliques), vendas: r2(a.conv) });
  const out: any[] = [];
  for (const g of K.values()) {
    const L = [...g.C.values()].filter((a: any) => a.custo > 0 && a.cliques > 0);
    if (L.length < 2) continue;
    L.sort((x: any, y: any) => (y.conv - x.conv) || (x.custo / x.cliques - y.custo / y.cliques) || (y.custo - x.custo));
    const fica = L[0], sai = L.slice(1), custoSai = sai.reduce((s: number, a: any) => s + a.custo, 0);
    if (custoSai < 10 || fica.custo + custoSai < 20) continue;
    const p = produtoDaCampanha(fica.campanha, produtos) || sai.map((a: any) => produtoDaCampanha(a.campanha, produtos)).find((x: any) => x);
    const kw = mostra(g.txt, g.tipo);
    out.push({ palavra: kw, tipo: TIPOS[g.tipo], produto: p ? p.nome : null, fica: lado(fica), sai: sai.map(lado), gasto_na_que_sai_usd: r2(custoSai),
      o_que_fazer: `Deixar ${kw} só em "${fica.campanha}" e pausar nas outras (${sai.map((a: any) => `"${a.campanha}"`).join(", ")}). A cada busca o Google escolhe uma delas: as vendas e o que o lance aprende ficam divididos. No painel do ZenSpy, com o Piloto ligado, dá pra pausar em um toque.` });
  }
  return out.sort((x, y) => y.gasto_na_que_sai_usd - x.gasto_na_que_sai_usd).slice(0, 4);
}

// ideia 142: vendia e caiu, pela IA. A mesma régua do painel (js/caiu.js porQueCaiu, ideia 93): por campanha de produto
// ativa, os 3 últimos dias que o Script mandou contra até 7 dias antes; vendia (3+ vendas na base, 0,3+ por dia) e as
// vendas por dia caíram pela metade ou mais. Diz onde mais mudou (aparece, clique mais caro, menos gente clica, depois do
// clique) e se pode ser só atraso da venda. Valores na moeda da conta. O cruzamento com checkout, preço e anunciante novo
// fica no painel (precisa da coleta do produto).
export function quedasConta(rows: any[], produtos: any[], moeda = "USD") {
  const DIA = 864e5, base = (rows || []).some((r) => r && r.rel === "camp") ? "camp" : "kw";
  const by = new Map<string, Map<string, any>>(), est = new Map<string, any>();
  for (const r of rows || []) {
    if (!r || r.rel !== base || !r.campanha || !r.dia) continue;
    const c = String(r.campanha), d = ok(r.dia).slice(0, 10);
    if (!by.has(c)) by.set(c, new Map()); const M = by.get(c)!;
    const a = M.get(d) || { dia: d, custo: 0, cliques: 0, impr: 0, vendas: 0 };
    a.custo += +r.custo || 0; a.cliques += +r.cliques || 0; a.impr += +r.imp || 0; a.vendas += +r.conv || 0; M.set(d, a);
    const e = est.get(c); if (r.estado && (!e || d >= e.d)) est.set(c, { d, v: ok(r.estado) });
  }
  const media = (L: any[]) => {
    const s = L.reduce((a, d) => ({ custo: a.custo + d.custo, cliques: a.cliques + d.cliques, impr: a.impr + d.impr, vendas: a.vendas + d.vendas }), { custo: 0, cliques: 0, impr: 0, vendas: 0 }), n = L.length || 1;
    return { dias: L.length, de: L[0]?.dia, ate: L.length ? L[L.length - 1].dia : "", impr: s.impr / n, cliques: s.cliques / n, vendas: s.vendas / n,
      ctr: s.impr ? s.cliques / s.impr : null, cpc: s.cliques ? s.custo / s.cliques : null, conv: s.cliques ? s.vendas / s.cliques : null };
  };
  const varia = (a: any, b: any) => a != null && b != null && b > 0 ? a / b - 1 : null;
  const pc = (x: number) => Math.round(Math.abs(x) * 100) + "%", r1 = (v: number) => Math.round(v * 10) / 10;
  const out: any[] = [];
  for (const [c, M] of by) {
    const e = est.get(c); if (e && e.v && e.v !== "ENABLED") continue;
    const p = produtoDaCampanha(c, produtos); if (!p) continue;
    const D = [...M.values()].sort((a, b) => a.dia < b.dia ? -1 : 1);
    if (D.length < 6) continue;
    const rec = D.slice(-3), bs = D.slice(-10, -3);
    if (!rec.every((d, i) => !i || Date.parse(d.dia) - Date.parse(rec[i - 1].dia) === DIA)) continue;
    const B = media(bs), R = media(rec);
    if (B.vendas * bs.length < 3 || B.vendas < .3 || R.vendas > B.vendas * .5) continue;
    const vI = varia(R.impr, B.impr), vC = varia(R.cliques, B.cliques), vCtr = varia(R.ctr, B.ctr), vCpc = varia(R.cpc, B.cpc), vConv = varia(R.conv, B.conv);
    const I: string[] = []; let onde = "";
    if (vI != null && vI <= -.4) { onde = onde || "o anúncio parou de aparecer"; I.push(`O anúncio aparece ${pc(vI)} menos (${r1(R.impr)} impressões por dia contra ${r1(B.impr)}): conferir anúncio ou palavra reprovada ou limitada, orçamento ou pagamento travado e a parcela de impressões perdida por classificação.`); }
    if (vCpc != null && vCpc >= .3) { onde = onde || "o clique ficou mais caro"; I.push(`O clique ficou ${pc(vCpc)} mais caro (${r2(R.cpc!)} contra ${r2(B.cpc!)} ${moeda}): alguém disputa o leilão; olhar Insights do leilão e se o lance ou a estratégia mudou nesses dias.`); }
    if (vCtr != null && vCtr <= -.3 && (vI == null || vI > -.4)) { onde = onde || "menos gente clica"; I.push(`Menos gente clica no anúncio (${(R.ctr! * 100).toFixed(1)}% contra ${(B.ctr! * 100).toFixed(1)}%): costuma ser anúncio novo de concorrente acima; procurar o produto no Google e comparar os títulos.`); }
    if (vConv != null && vConv <= -.5 && (vC == null || vC > -.4)) { onde = onde || "a venda some depois do clique"; I.push(`Os cliques continuam, mas a venda por clique caiu ${pc(vConv)}: o problema está depois do clique; abrir o link de afiliado no celular até o checkout e conferir se o produtor trocou checkout ou preço (ferramenta produto).`); }
    const ult = rec[rec.length - 1];
    const soOntem = rec.slice(0, -1).reduce((a, d) => a + d.vendas, 0) >= B.vendas * (rec.length - 1) * .5 && ult.vendas === 0;
    I.push(soOntem ? "A queda é só no último dia: a venda pode demorar pra chegar no Google (a rede manda depois). Esperar mais um dia antes de mexer."
      : "A venda dos últimos 1 ou 2 dias ainda pode chegar no Google. Conferir na rede se as vendas caíram lá: se lá venderam e no Google não, é o retorno da venda.");
    out.push({ campanha: c, produto: p.nome, vendas_por_dia_antes: r1(B.vendas), vendas_por_dia_agora: r1(R.vendas), dias_antes: `${B.de} a ${B.ate}`, dias_agora: `${R.de} a ${R.ate}`,
      onde_mais_mudou: soOntem ? "pode ser só atraso da venda" : (onde || "os números do Google mudaram pouco"), o_que_olhar: I,
      lembrete: "Mexer numa coisa por vez e esperar uns 3 dias pra ver o efeito." });
  }
  return out.sort((a, b) => b.vendas_por_dia_antes - a.vendas_por_dia_antes).slice(0, 3);
}

// ideia 141: negativa que bloqueia o que vende, pela IA. A mesma conferência do painel (js/negbloqueia.js, ideia 119):
// o Script v28 manda as negativas da campanha e das listas compartilhadas (rel 'neg', corresp "E|C", "P|L"...); cada uma
// é comparada, do jeito que o Google compara negativa (sem plural nem variação: exata igual, frase na ordem, ampla com
// todas as palavras), com as palavras da campanha (rel kw) e as buscas que venderam (rel termo com venda). Só lê.
export function bloqueiosConta(negs: any[], kws: any[], termos: any[], produtos: any[]) {
  const TIPO: Record<string, string> = { E: "exata", P: "frase", B: "ampla" };
  const pal = (s: any) => chaveT(s).split(" ").filter(Boolean);
  const bloq = (n: any, b: string) => {
    const N = pal(n.txt), B = pal(b); if (!N.length || !B.length) return false;
    if (n.tipo === "exata") return N.length === B.length && N.every((w, i) => w === B[i]);
    if (n.tipo === "frase") { for (let i = 0; i + N.length <= B.length; i++) if (N.every((w, j) => w === B[i + j])) return true; return false; }
    const S = new Set(B); return N.every((w) => S.has(w));
  };
  const N = new Map<string, Map<string, any>>(), K = new Map<string, Set<string>>(), V = new Map<string, Map<string, number>>();
  for (const r of negs || []) {
    if (!r || !r.campanha) continue;
    const m = /^([EPB])\|([CL])$/.exec(ok(r.corresp)), t = chaveT(r.txt); if (!m || !t) continue;
    const c = String(r.campanha); if (!N.has(c)) N.set(c, new Map());
    N.get(c)!.set(t + "|" + m[1], { txt: t, tipo: TIPO[m[1]], nivel: m[2] });
  }
  for (const r of kws || []) { if (!r || !r.campanha) continue; const t = chaveT(r.txt); if (!t) continue; const c = String(r.campanha); if (!K.has(c)) K.set(c, new Set()); K.get(c)!.add(t); }
  for (const r of termos || []) {
    if (!r || !r.campanha || !(+r.conv > 0)) continue; const t = chaveT(r.txt); if (!t) continue;
    const c = String(r.campanha); if (!V.has(c)) V.set(c, new Map()); const M = V.get(c)!; M.set(t, (M.get(t) || 0) + (+r.conv || 0));
  }
  const mostra = (t: string, tp: string) => tp === "exata" ? `[${t}]` : tp === "frase" ? `"${t}"` : t;
  const out: any[] = [];
  for (const [c, ns] of N) {
    const kw = [...(K.get(c) || [])], vd = [...(V.get(c) || new Map()).entries()];
    for (const n of ns.values()) {
      const bk = kw.filter((k) => bloq(n, k)), bv = vd.filter(([t]) => bloq(n, t) && !bk.includes(t)).sort((a, b) => b[1] - a[1]).slice(0, 3);
      if (!bk.length && !bv.length) continue;
      const p = produtoDaCampanha(c, produtos), neg = mostra(n.txt, n.tipo);
      const onde = n.nivel === "L" ? "numa lista compartilhada de negativas ligada a essa campanha (Ferramentas > Biblioteca compartilhada > Lista de palavras-chave negativas): tirar da lista, que vale pras outras campanhas ligadas também, ou tirar a lista dessa campanha"
        : `na própria campanha (Campanhas > ${c} > Palavras-chave > Palavras-chave negativas): tirar`;
      out.push({ campanha: c, produto: p ? p.nome : null, negativa: neg, tipo: n.tipo, onde_esta: n.nivel === "L" ? "lista compartilhada" : "campanha",
        palavras_bloqueadas: bk.slice(0, 4), buscas_que_venderam_bloqueadas: bv.map(([t, v]) => ({ busca: t, vendas: r2(v) })),
        o_que_fazer: `A negativa ${neg} está ${onde}. ${bk.length ? "Palavra bloqueada por negativa não aparece em nenhuma busca." : "A busca que vendeu deixou de aparecer."} Negativa não pega plural nem variação, só a palavra igual.` });
    }
  }
  const vs = (b: any) => b.buscas_que_venderam_bloqueadas.reduce((s: number, x: any) => s + x.vendas, 0);
  return out.sort((a, b) => b.palavras_bloqueadas.length - a.palavras_bloqueadas.length || vs(b) - vs(a)).slice(0, 6);
}

// ideia 143: preço ou garantia do anúncio que não bate com a página, pela IA. A mesma conferência do painel
// (js/precoanuncio.js, ideia 98): os títulos e descrições que o Script manda (rel 'tit', corresp "id|H|0") contra a
// ficha que o robô leu na página do produtor (paginas_produtor.sinais.ficha): preço em dólar (ignora economia, frete e
// pedido mínimo), dias de garantia e % de desconto (só com preço cheio na ficha). Mostra o texto corrigido (só o número
// muda). Sem o ajuste que o assinante fez à mão na página que vende (esse fica no navegador dele). Só lê.
const numP = (v: any) => { const n = +String(v ?? "").replace(",", "."); return Number.isFinite(n) ? n : 0; };
export function reguaFicha(f: any) {
  if (!f || typeof f !== "object") return null;
  const pac: any[] = [];
  for (const p of Array.isArray(f.pacotes) ? f.pacotes : []) {
    const q = Math.round(numP(p && p.q)), pg = numP(p && p.pg); if (!q || q > 12 || !pg || pac.some((x) => x.q === q)) continue;
    const tot = numP(p.total); pac.push({ q, pg, total: tot && tot >= pg ? tot : Math.round(pg * q * 100) / 100 });
  }
  const dias0 = Math.round(numP(f.dias ?? f.garantia_dias)), dias = dias0 > 0 && dias0 <= 365 ? dias0 : null;
  const pg = pac.map((p) => p.pg), tot = pac.map((p) => p.total);
  if (!pg.length && !dias) return null;
  const min = pg.length ? Math.min(...pg) : null, max = pg.length ? Math.max(...pg) : null;
  const c0 = numP(f.preco_cheio), cheio = c0 && max && c0 > max ? c0 : null;
  const pct = cheio && min ? Math.round((1 - min / cheio) * 100) : null;
  return { pg, tot, min, max, cheio, dias, pct, em: /^\d{4}-\d{2}-\d{2}/.test(f.em || "") ? String(f.em).slice(0, 10) : "" };
}
const RE_PRECO_A = /(?:US\$|USD\s?|\$)\s?(\d{1,4}(?:[.,]\d{1,2})?)(?!\d)|(?<![\d.,])(\d{1,4}(?:[.,]\d{1,2})?)\s?(?:USD|US\$|\$)/gi;
const ECON_A = /\b(save|saving|savings|economize|economia|ahorr\w*|spar\w*|économis\w*|risparmi\w*)\s*(up\s+to\s+|até\s+|hasta\s+|bis\s+zu\s+)?$/i;
const DEPOIS_A = /^\s*(off\b|de desconto|de descuento|rabatt|de réduction|di sconto|shipping|s&h|frete|envío|versand|livraison|spedizione)/i;
const ACIMA_A = /\b(over|above|orders? of|more than|acima de|mais de|más de|ab|über|plus de|oltre)\s*$/i;
const ABAIXO_A = /\b(under|below|less than|menos de|abaixo de|unter|moins de|meno di|por menos de)\s*$/i;
const GAR_A = /guarantee|money.?back|refund|garantia|reembolso|garantía|devoluci|garantie|rückerstattung|remboursement|rimborso/i;
const DIAS_A = /(?<!\d)(\d{2,3})[\s-]*(?:day|days|dias|días|tage|tagen|jours|giorni)\b/gi;
const PCT_A = /(?<!\d)(\d{1,2})\s?%/g;
const OFF_A = /\boff\b|discount|desconto|descuento|rabatt|réduction|remise|sconto/i;
const usP = (v: number) => `US$ ${v % 1 ? v.toFixed(2) : String(v)}`;
const pertoP = (x: number, v: number) => Math.abs(x - v) <= Math.max(1, v * .02);
function igualP(orig: string, v: number) {
  const dec = /[.,]\d/.test(orig), vir = /,/.test(orig), s = dec || v % 1 ? v.toFixed(2) : String(Math.round(v));
  return vir ? s.replace(".", ",") : s;
}
export function conferirAnuncio(txt: any, R: any, tipo = "H") {
  const s = String(txt || ""), erros: string[] = [], troca: any[] = [];
  if (!R || !s) return { erros, novo: null as string | null };
  if (R.pg.length) {
    const validos = [...R.pg, ...R.tot, ...(R.cheio ? [R.cheio] : [])];
    for (const m of s.matchAll(RE_PRECO_A)) {
      const bruto = m[1] || m[2], x = numP(bruto), i = m.index || 0, antes = s.slice(Math.max(0, i - 24), i), depois = s.slice(i + m[0].length, i + m[0].length + 14);
      if (!(x > 0) || ECON_A.test(antes) || ACIMA_A.test(antes) || DEPOIS_A.test(depois)) continue;
      if (ABAIXO_A.test(antes)) {
        if (R.min <= x) continue;
        erros.push(`diz abaixo de ${usP(x)}; o frasco mais barato na página sai por ${usP(R.min)}`);
        const novo = Math.ceil(R.min / 10) * 10 + (Math.ceil(R.min / 10) * 10 === R.min ? 10 : 0);
        troca.push({ i: i + m[0].indexOf(bruto), n: bruto.length, por: igualP(bruto, novo) }); continue;
      }
      if (validos.some((v: number) => pertoP(x, v))) continue;
      const alvo = [...R.pg, ...R.tot].reduce((a: number, v: number) => Math.abs(v - x) < Math.abs(a - x) ? v : a);
      erros.push(`diz ${usP(x)}; na página o frasco sai por ${R.min === R.max ? usP(R.min) : `${usP(R.min)} a ${usP(R.max)}`}`);
      troca.push({ i: i + m[0].indexOf(bruto), n: bruto.length, por: igualP(bruto, alvo) });
    }
  }
  if (R.dias && GAR_A.test(s)) for (const m of s.matchAll(DIAS_A)) {
    const x = +m[1]; if (x === R.dias || x < 14) continue;
    erros.push(`diz garantia de ${x} dias; o produtor dá ${R.dias}`);
    troca.push({ i: m.index || 0, n: m[1].length, por: String(R.dias) });
  }
  if (R.pct != null && OFF_A.test(s)) for (const m of s.matchAll(PCT_A)) {
    const x = +m[1]; if (x <= R.pct + 2) continue;
    erros.push(`diz ${x}% de desconto; o maior desconto na página é ${R.pct}%`);
    troca.push(R.pct >= 5 ? { i: m.index || 0, n: m[1].length, por: String(R.pct) } : null);
  }
  if (!erros.length || troca.some((x) => !x)) return { erros, novo: null };
  let novo = s;
  for (const x of [...troca].sort((a, b) => b.i - a.i)) novo = novo.slice(0, x.i) + x.por + novo.slice(x.i + x.n);
  return { erros, novo: novo !== s && novo.length <= (tipo === "D" ? 90 : 30) && !/\|/.test(s + novo) ? novo : null };
}
// tit: linhas rel 'tit'; fichaDe: id do produto -> ficha (ou null)
export function precoErradoConta(tit: any[], produtos: any[], fichaDe: Record<string, any>) {
  const G = new Map<string, any>(), vist = new Set<string>();
  for (const r of tit || []) {
    if (!r || !r.txt) continue;
    const m = /^(\d{1,20})\|([HD])\|([01])$/.exec(String(r.corresp || "")); if (!m) continue;
    const camp = ok(r.campanha), k = `${camp}|${m[1]}|${m[2]}|${String(r.txt).toLowerCase()}`;
    if (vist.has(k)) continue; vist.add(k);
    const p = produtoDaCampanha(camp, produtos); if (!p) continue;
    const R = reguaFicha(fichaDe[p.id]); if (!R) continue;
    const c = conferirAnuncio(r.txt, R, m[2]); if (!c.erros.length) continue;
    const g = `${camp}|${m[1]}`;
    if (!G.has(g)) G.set(g, { campanha: camp, produto: p.nome, ficha_lida_em: R.em || null, imp: 0, textos: [] });
    const x = G.get(g); x.imp += Math.max(0, +r.imp || 0);
    x.textos.push({ tipo: m[2] === "H" ? "título" : "descrição", texto: String(r.txt), fixado: m[3] === "1", o_que_nao_bate: c.erros, texto_corrigido: c.novo });
  }
  return [...G.values()].sort((a, b) => b.imp - a.imp).slice(0, 4).map(({ imp, ...g }) => ({ ...g, impressoes_30_dias: imp }));
}

// ideia 144: o botão da página no ar paga outra pessoa, pela IA. A mesma conferência do painel (js/linkpagina.js,
// ideia 116), com a página que o Script v26 manda (gestor_paginas, ideia 112): link de compra encurtado (perde o código
// do clique), texto de exemplo esquecido (TEUAPELIDO), hoplink da ClickBank sem apelido ou com apelido diferente do que
// o assinante disse, formulário de pedido sem afiliado, botão pra página do produtor sem ID, apelidos diferentes entre
// as páginas e página sem nada que leve o gclid. O link salvo no ZenSpy fica no navegador do assinante, então aqui o
// apelido só confere quando ele diz qual é (argumento apelido_clickbank). Só lê.
const ENCURTA_L = /^(bit\.ly|tinyurl\.com|cutt\.ly|t\.co|ow\.ly|is\.gd|rebrand\.ly|shorturl\.at|rb\.gy|tiny\.cc|buff\.ly|s\.id|v\.gd)$/i;
const MARCA_L = /^(teu_?apelido|seu_?apelido|apelido|your_?(nick|nickname|id|affiliate|aff|name)|affiliate_?id|aff_?id|nick|nickname|x{3,})$/i;
const REDE_L: [RegExp, string][] = [[/(^|\.)clickbank\.net$|(^|\.)clkbank\.com$/, "ClickBank"], [/(^|\.)buygoods\.com$/, "BuyGoods"], [/(^|\.)maxweb\.com$|(^|\.)mxweb\.com$/, "MaxWeb"],
  [/(^|\.)digistore24\.com$/, "Digistore24"], [/(^|\.)smartadv\.com$|(^|\.)smartadvertising\.com$/, "SmartAdv"], [/(^|\.)mediascalers\.com$/, "MediaScalers"]];
const redeL = (h: string) => { for (const [re, r] of REDE_L) if (re.test(h)) return r; return ""; };
const hostL = (u: string) => { try { return new URL(u).hostname.toLowerCase().replace(/^www\./, ""); } catch (_) { return ""; } };
const domL = (h: string) => String(h || "").split(".").slice(-2).join(".");
const curtoL = (u: string) => { try { const x = new URL(u); return (x.hostname.replace(/^www\./, "") + x.pathname).replace(/\/$/, "").slice(0, 60); } catch (_) { return String(u).slice(0, 60); } };
const entL = (s: string) => String(s).replace(/&amp;/gi, "&").replace(/&#0*38;/g, "&").replace(/&#x0*26;/gi, "&");
const ALVO_L = [/\b(?:href|action|data-(?:href|url|link))\s*=\s*["']\s*(https?:\/\/[^"'\s<>]+)/gi, /(?:location(?:\.href)?\s*=|location\.(?:assign|replace)\(|window\.open\()\s*["'](https?:\/\/[^"'\s<>]+)/gi];
export function linksDaPaginaL(html: any) {
  const L = new Set<string>(), t = String(html || "").slice(0, 200000);
  for (const re of ALVO_L) for (const m of t.matchAll(re)) {
    let u = entL(m[1]).replace(/[.,;]+$/, "");
    try { u = new URL(u).href; } catch (_) { continue; }
    L.add(u);
  }
  return [...L];
}
function apelidoHopL(u: string) {
  let x: URL; try { x = new URL(u); } catch (_) { return ""; }
  const a = x.searchParams.get("affiliate"); if (a) return a.toLowerCase();
  const p = x.hostname.toLowerCase().split("."); return p.length >= 5 ? p[p.length - 5] : "";
}
function exemploL(u: string) {
  let t = u; try { t = decodeURIComponent(u); } catch (_) { /* fica */ }
  if (/[{}\[\]]/.test(t) && !/\{(gclid|gbraid|wbraid|lpurl)\}/i.test(t)) return true;
  let x: URL; try { x = new URL(u); } catch (_) { return false; }
  return [...x.hostname.split("."), ...x.pathname.split("/"), ...x.searchParams.values()].some((s) => { try { s = decodeURIComponent(s); } catch (_) { /* fica */ } return MARCA_L.test(String(s).trim()); });
}
function semGclidL(html: string, url: string) {
  const t = String(html || ""); if (/gclid|gbraid|wbraid|_gcl_|gclsrc/i.test(t)) return false;
  const h = hostL(url);
  for (const m of t.matchAll(/<script\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/gi)) { const s = entL(m[1]); if (!/^https?:|^\/\//i.test(s) || domL(hostL(s.replace(/^\/\//, "https://"))) === domL(h)) return false; }
  return true;
}
// um link de compra -> problemas [{k, nivel: r (perde a venda) | a (aviso), ...}]
export function conferirLinkL(u: string, nick: string, prod: string[]) {
  const h = hostL(u), A: any[] = []; if (!h) return A;
  const r = redeL(h), P = new Set(prod.map(domL));
  if (ENCURTA_L.test(h)) return [{ k: "encurta", nivel: "r", link: curtoL(u) }];
  if (!r && !P.has(domL(h))) return A;
  if (exemploL(u)) return [{ k: "exemplo", nivel: "r", link: curtoL(u) }];
  if (r === "ClickBank") {
    if (/(^|\.)hop\.clickbank\.net$/.test(h)) {
      const a = apelidoHopL(u);
      if (!a) A.push({ k: "semid", nivel: "r", link: curtoL(u) });
      else if (nick && a !== nick) A.push({ k: "outroid", nivel: "r", apelido: a, link: curtoL(u) });
      return A;
    }
    if (/(^|\.)pay\.clickbank\.net$/.test(h)) { let x: URL | null = null; try { x = new URL(u); } catch (_) { /* fica */ }
      if (x && !x.searchParams.get("affiliate")) A.push({ k: "semid", nivel: "r", link: curtoL(u) }); return A; }
  }
  if (!r && P.has(domL(h))) { let x: URL | null = null; try { x = new URL(u); } catch (_) { /* fica */ }
    if (x && !x.search && !/\/(aff|ref|go|redir|track|r|order|checkout|buy)\b/i.test(x.pathname) && !/\.(css|js|png|jpe?g|gif|webp|svg|ico|woff2?|pdf)$/i.test(x.pathname)) A.push({ k: "produtor", nivel: "r", link: curtoL(u) }); }
  return A;
}
const FRASE_L: Record<string, (x: any) => string> = {
  encurta: (x) => `o link de compra ${x.link} é encurtado: o código do clique (gclid) e às vezes o teu ID se perdem no caminho. Troca pelo link de afiliado completo.`,
  exemplo: (x) => `o link ${x.link} ainda tem o texto de exemplo do modelo no lugar do teu ID: a venda não é tua.`,
  semid: (x) => `o botão vai pra ${x.link} sem ID de afiliado: a venda não cai na tua conta.`,
  outroid: (x) => `o hoplink usa o apelido "${x.apelido}", que não é o teu: a comissão vai pra outra pessoa.`,
  produtor: (x) => `um botão vai direto pra página do produtor (${x.link}) sem o teu ID.`,
  gclid: () => "nada no código leva o gclid pro link de afiliado: a venda não volta pro Google pelo postback.",
  varios: (x) => `as tuas páginas usam apelidos diferentes da ClickBank (${x.apelidos.join(", ")}): confere qual é o teu.`,
};
// pags: linhas de gestor_paginas (url, html, campanhas); nick: apelido da ClickBank que o assinante disse
export function linkPaginaConta(pags: any[], produtos: any[], nick = "") {
  nick = String(nick || "").trim().toLowerCase();
  const out: any[] = [], hops = new Map<string, string[]>();
  for (const p of pags || []) {
    if (!p || !p.url || !p.html) continue;
    const camp = String(p.campanhas || "").split(", ").filter(Boolean);
    const prodObj = camp.map((c) => produtoDaCampanha(c, produtos)).find((x) => x) || null;
    const prod = prodObj ? sitesProdutor(prodObj) : [];
    const self = domL(hostL(p.url)), L = linksDaPaginaL(p.html).filter((u) => domL(hostL(u)) !== self);
    const A: any[] = [], vist = new Set<string>(); let rede = 0, bom = 0;
    for (const u of L) {
      const h = hostL(u); if (redeL(h)) rede++;
      if (/(^|\.)hop\.clickbank\.net$/.test(h)) { const a = apelidoHopL(u); if (a && !MARCA_L.test(a)) { if (!hops.has(a)) hops.set(a, []); hops.get(a)!.push(p.url); } }
      const X = conferirLinkL(u, nick, prod);
      if (!X.length && (redeL(h) || new Set(prod.map(domL)).has(domL(h)))) bom++;
      for (const x of X) { const c = x.k + "|" + (x.link || "") + "|" + (x.apelido || ""); if (!vist.has(c)) { vist.add(c); A.push(x); } }
    }
    for (const x of A) if (x.k === "produtor" && bom) x.nivel = "a";
    if (rede && semGclidL(p.html, p.url)) A.push({ k: "gclid", nivel: "a" });
    out.push({ pagina: curtoL(String(p.url)), campanhas: camp.slice(0, 3), produto: prodObj ? prodObj.nome : null, A });
  }
  if (!nick && hops.size > 1) {
    const ns = [...hops.keys()];
    for (const o of out) if (ns.some((a) => hops.get(a)!.some((u) => curtoL(u) === o.pagina))) o.A.push({ k: "varios", nivel: "a", apelidos: ns.slice(0, 4) });
  }
  return out.filter((o) => o.A.length)
    .sort((a, b) => b.A.filter((x: any) => x.nivel === "r").length - a.A.filter((x: any) => x.nivel === "r").length).slice(0, 4)
    .map((o) => ({ pagina: o.pagina, campanhas: o.campanhas, produto: o.produto,
      perde_a_venda: o.A.filter((x: any) => x.nivel === "r").map((x: any) => FRASE_L[x.k](x)),
      avisos: o.A.filter((x: any) => x.nivel === "a").map((x: any) => x.k === "produtor" ? `um botão vai direto pra página do produtor (${x.link}) sem o teu ID; os outros botões estão certos.` : FRASE_L[x.k](x)) }));
}

// ideia 145: o rastreio da venda conferido pela IA. A mesma conferência do painel (js/rastreio.js, ideias 85 e 99), com
// as linhas 'ras' que o Script manda (campanha '__conta'): marcação automática desligada (nenhuma venda volta pro
// Google), ação principal que não é compra somando na coluna Conversões (o lance e os vereditos desta resposta contam
// isso como venda), a ZenSpy - Compra como secundária, compra contando duas vezes e venda que o ZenSpy devolveu e o
// Google recusou nos últimos 7 dias, com o motivo e o que fazer. Só lê.
const NOME_CONV_IA = "ZenSpy - Compra";
const COMPRA_IA = new Set(["PURCHASE", "STORE_SALE"]);
const CAT_IA: Record<string, string> = { PAGE_VIEW: "visita à página", OUTBOUND_CLICK: "clique pra fora", ENGAGEMENT: "engajamento", ADD_TO_CART: "adição ao carrinho", BEGIN_CHECKOUT: "início do checkout", DEFAULT: "outra", SIGNUP: "cadastro", LEAD: "lead", SUBMIT_LEAD_FORM: "formulário", CONTACT: "contato", PHONE_CALL_LEAD: "ligação", DOWNLOAD: "download", SUBSCRIBE_PAID: "assinatura" };
const SEM_PERDA_IA = new Set(["CLICK_CONVERSION_ALREADY_EXISTS", "DUPLICATE_CLICK_CONVERSION_IN_REQUEST", "ORDER_ID_ALREADY_IN_USE"]);
const CLIQUE_IA = ["o código do clique (gclid) que voltou com a venda não é de um clique desta conta, ou chegou cortado", "Conferir no link de afiliado se o {gclid} vai inteiro no campo de rastreio da rede (subid ou tid) e se o postback devolve esse mesmo valor. Mesmo link em mais de uma conta: cada conta precisa do script do ZenSpy."];
const ERRO_IA: Record<string, string[]> = {
  CLICK_NOT_FOUND: CLIQUE_IA, UNPARSEABLE_GCLID: CLIQUE_IA, INVALID_CUSTOMER_FOR_CLICK: CLIQUE_IA, UNAUTHORIZED_CUSTOMER: CLIQUE_IA,
  EXPIRED_EVENT: ["a venda veio mais de 90 dias depois do clique", "Não tem o que fazer: o Google só aceita venda até 90 dias depois do clique."],
  CONVERSION_PRECEDES_EVENT: ["a hora da venda ficou antes da hora do clique", "Quase sempre é fuso: conferir o fuso da hora no relatório da rede antes de mandar pela Ponte de conversões."],
  TOO_RECENT_EVENT: ["a venda chegou poucas horas depois do clique e o Google ainda não tinha o clique", "Costuma passar sozinho."],
  TOO_RECENT_CONVERSION_ACTION: ["a ação ZenSpy - Compra tinha acabado de ser criada", "Passa sozinho em algumas horas."],
  NO_CONVERSION_ACTION_FOUND: ["a ação ZenSpy - Compra não existe ou está desativada", "Em Metas > Conversões > Resumo, reativar a ZenSpy - Compra (ou apagar e deixar o script criar de novo)."],
  INVALID_CONVERSION_ACTION_TYPE: ["a ação ZenSpy - Compra não é do tipo que recebe venda por envio", "Apagar a ZenSpy - Compra errada e rodar o script de novo pra ele criar a certa."],
};
const CAMINHO_IA = "No Google Ads: Metas > Conversões > Resumo, toca na ação, Editar configurações, e em Otimização da meta de ação escolhe";
const r1 = (x: number) => Math.round(x * 10) / 10;
export function rastreioConta(rows: any[]) {
  let auto: boolean | null = null, envio: any = null; const A: any[] = [], E: any[] = [];
  for (const r of rows || []) {
    if (!r || r.rel !== "ras") continue;
    const t = String(r.txt || "");
    if (t === "__auto") { auto = r.corresp === "1"; continue; }
    if (t === "__envio") { envio = { ok: +r.cliques || 0, falhou: +r.custo || 0, pend: +r.imp || 0 }; continue; }
    if (t === "__erro") { E.push({ c: String(r.corresp || ""), pct: +r.conv || 0 }); continue; }
    if (t.startsWith("__")) continue;
    const [cat = "", p = "0"] = String(r.corresp || "").split("|");
    A.push({ nome: t, cat, principal: p === "1", conv: +r.conv || 0 });
  }
  const V: any[] = [];
  if (auto === false) V.push({ gravidade: "grave", problema: "A marcação automática está desligada: o clique não leva o gclid e nenhuma venda volta pro Google, então o lance não aprende.", o_que_fazer: "No Google Ads: Administrador > Configurações da conta > Marcação automática, marcar \"Marcar o URL em que as pessoas clicam\" e salvar." });
  if (envio && envio.falhou > 0 && !(E.length && E.every((x) => SEM_PERDA_IA.has(x.c))) && envio.falhou >= Math.max(1, (envio.ok + envio.falhou) * 0.2)) {
    const tot = envio.ok + envio.falhou + envio.pend;
    V.push({ gravidade: envio.ok > 0 ? "atenção" : "grave",
      problema: `Das ${Math.round(tot)} vendas que o ZenSpy devolveu pro Google nos últimos 7 dias, ${Math.round(envio.falhou)} foram recusadas (${Math.round(envio.ok)} contadas${envio.pend ? `, ${Math.round(envio.pend)} em análise` : ""}). Venda recusada não entra no lance nem na coluna Conversões: o lance aprende menos e o custo por venda parece maior do que é.`,
      motivos: E.filter((x) => !SEM_PERDA_IA.has(x.c)).sort((a, b) => b.pct - a.pct).slice(0, 3).map((x) => { const m = ERRO_IA[x.c]; return m ? `Em ${Math.round(x.pct)}% das recusadas, ${m[0]}. ${m[1]}` : `Em ${Math.round(x.pct)}% das recusadas, o Google respondeu ${x.c}; abrir o envio no Google Ads pra ver o detalhe.`; }),
      o_que_fazer: "Pra ver cada envio: Metas > Conversões > Uploads." });
  }
  const zs = A.find((a) => a.nome === NOME_CONV_IA);
  for (const a of A) if (a.principal && a.conv > 0 && !COMPRA_IA.has(a.cat) && a.nome !== NOME_CONV_IA)
    V.push({ gravidade: "atenção", conta_como_venda_sem_ser: true, problema: `A ação "${a.nome}" (${CAT_IA[a.cat] || "outra"}) conta como conversão principal e somou ${r1(a.conv)} nos últimos 30 dias. O lance inteligente e os vereditos desta resposta contam isso como venda, então o custo por venda parece menor do que é.`, o_que_fazer: `${CAMINHO_IA} Ação secundária.` });
  if (zs && !zs.principal) V.push({ gravidade: "atenção", problema: `A ação ${NOME_CONV_IA} está como secundária: as vendas sobem pro Google, mas o lance não aprende com elas.`, o_que_fazer: `${CAMINHO_IA} Ação principal.` });
  if (zs && zs.principal && zs.conv > 0) for (const a of A) if (a !== zs && a.principal && a.conv > 0 && COMPRA_IA.has(a.cat))
    V.push({ gravidade: "atenção", conta_como_venda_sem_ser: true, problema: `Além da ${NOME_CONV_IA}, a ação "${a.nome}" também conta compra como principal e somou ${r1(a.conv)} em 30 dias: a mesma venda pode contar duas vezes.`, o_que_fazer: `${CAMINHO_IA} Ação secundária numa delas, a que não vem da rede.` });
  const ord = (v: any) => (v.gravidade === "grave" ? 2 : 0) + (/marcação/.test(v.problema) ? 4 : 0);
  return V.sort((a, b) => ord(b) - ord(a)).slice(0, 5);
}

// ideia 146: campanha que não aparece, pela IA. A mesma leitura do painel (js/naoaparece.js, ideia 91): o Script v24
// manda por campanha de pesquisa ativa o status principal que o Google dá e os motivos, impressões e custo de 7 dias e
// quantas palavras estão com volume baixo, abaixo da primeira página ou reprovadas (rel 'apa', corresp
// "status|palavras|reprovadas"). Avisa a campanha que quase não aparece (menos de 100 impressões em 7 dias) ou que o
// Google segura, com o motivo em português e o que fazer. Só lê.
const ST_APA: Record<string, string> = { NOT_ELIGIBLE: "não pode rodar", MISCONFIGURED: "está com configuração errada", LIMITED: "está limitada", PENDING: "ainda não começou", ENDED: "já terminou", LEARNING: "está com o lance aprendendo", ELIGIBLE: "pode rodar", PAUSED: "está pausada" };
const ANALISE_APA = "O Google costuma analisar em 24 a 48 horas, e em conta nova até 5 dias úteis. Esperar a análise antes de mexer.";
const SOC_APA = "O Socorro do ZenSpy (no painel) mostra a política e monta o anúncio corrigido.";
const MOT_APA: Record<string, [string, string, boolean]> = {
  CAMPAIGN_PENDING: ["a data de início ainda não chegou", "Conferir a data de início nas configurações da campanha.", true],
  CAMPAIGN_ENDED: ["a data de fim já passou", "Tirar a data de fim ou pôr uma nova nas configurações da campanha.", true],
  NO_AD_GROUPS: ["não tem grupo de anúncios", "Criar o grupo (montar_campanha devolve tudo pronto).", true],
  AD_GROUPS_PAUSED: ["os grupos de anúncios estão pausados", "Ativar o grupo de anúncios do teste.", true],
  NO_KEYWORDS: ["não tem palavra-chave ativa", "Pôr as palavras no grupo de anúncios (montar_campanha devolve a lista).", true],
  KEYWORDS_PAUSED: ["as palavras-chave estão pausadas", "Ativar as palavras do teste.", true],
  NO_AD_GROUP_ADS: ["não tem anúncio", "Criar o anúncio (montar_campanha devolve os textos).", true],
  AD_GROUP_ADS_PAUSED: ["os anúncios estão pausados", "Ativar o anúncio do teste.", true],
  HAS_ADS_DISAPPROVED: ["tem anúncio reprovado", SOC_APA, true],
  HAS_ADS_LIMITED_BY_POLICY: ["tem anúncio limitado por política", SOC_APA, false],
  MOST_ADS_UNDER_REVIEW: ["os anúncios ainda estão em análise", ANALISE_APA, true],
  BUDGET_MISCONFIGURED: ["o orçamento está com problema", "Abrir o orçamento da campanha e conferir o valor por dia.", true],
  BIDDING_STRATEGY_MISCONFIGURED: ["a estratégia de lance está com problema", "Abrir Lances na campanha. Meta de CPA sem nenhuma venda ainda costuma travar: voltar pra Maximizar cliques até ter vendas.", true],
  BIDDING_STRATEGY_LIMITED: ["a meta do lance está apertada", "A meta de CPA (ou ROAS) está apertada demais e o Google entra em poucos leilões. Afrouxar a meta uns 10% a 20%, só até onde cabe na comissão.", false],
  BIDDING_STRATEGY_CONSTRAINED: ["o lance está travado por um limite", "Um limite de lance máximo ou de orçamento está segurando a estratégia. Conferir o limite em Lances.", false],
  BIDDING_STRATEGY_LEARNING: ["o lance está aprendendo", "Depois de trocar lance ou meta, o Google leva uns dias aprendendo. Esperar antes de mexer de novo.", false],
  SEARCH_VOLUME_LIMITED: ["pouca gente busca essas palavras", "Conferir no dossiê (ferramenta produto) se o produto tem busca no país e deixar as palavras com review e price em frase.", false],
  BUDGET_CONSTRAINED: ["o orçamento acaba antes do fim do dia", "Só subir o orçamento quando a campanha vende dentro da meta.", false],
};
const plA = (n: number, um: string, v: string) => `${n} ${n === 1 ? um : v}`;
export function naoApareceConta(rows: any[], produtos: any[] = []) {
  const out: any[] = [];
  for (const r of rows || []) {
    if (!r || r.rel !== "apa") continue;
    const [st = "", kws0 = "0", rep0 = "0"] = String(r.corresp || "").split("|");
    const t = String(r.txt || ""), mot = t && t !== "-" ? t.split(",").filter(Boolean) : [];
    const imp = +r.imp || 0, kws = +kws0 || 0, rep = +rep0 || 0, raras = +r.cliques || 0, abaixo = +r.conv || 0;
    const pouca = imp < 100;
    const M = mot.filter((m) => m !== "BUDGET_CONSTRAINED" || pouca).filter((m) => m !== "BIDDING_STRATEGY_LEARNING" || pouca);
    const trava = M.some((m) => (MOT_APA[m] || [])[2]);
    const kwRuim = kws >= 2 && (raras + abaixo + rep) * 2 >= kws;
    const segura = ["NOT_ELIGIBLE", "MISCONFIGURED"].includes(st) || trava || M.includes("BIDDING_STRATEGY_LIMITED") || M.includes("BIDDING_STRATEGY_CONSTRAINED");
    if (!pouca && !segura && !kwRuim) continue;
    const it: any[] = M.map((m) => MOT_APA[m] ? { motivo: MOT_APA[m][0], o_que_fazer: MOT_APA[m][1] } : { motivo: `outro motivo do Google (${m.toLowerCase().replace(/_/g, " ")})`, o_que_fazer: "Passar o mouse no status da campanha no Google Ads pra ver o detalhe." });
    if (raras) it.push({ motivo: `${raras} de ${plA(kws, "palavra", "palavras")} com volume de pesquisa baixo`, o_que_fazer: "O Google quase não mostra palavra com pouca busca. Deixar as palavras com review e price em frase e conferir no dossiê se o produto tem busca no país." });
    if (abaixo) it.push({ motivo: `${plA(abaixo, "palavra", "palavras")} com lance abaixo do da primeira página`, o_que_fazer: "Subir o lance máximo aos poucos, só até onde cabe na meta, ou melhorar o Índice de qualidade delas." });
    if (rep) it.push({ motivo: `${plA(rep, "palavra reprovada", "palavras reprovadas")} por política`, o_que_fazer: "Passar o mouse no status da palavra no Google Ads pra ver a política." });
    if (pouca && !trava && !rep) it.push({ motivo: st === "NOT_ELIGIBLE" && !M.length ? "o Google não diz o motivo" : "se nada acima explica", o_que_fazer: "Conferir nesta ordem: faturamento em dia e conta sem aviso no topo, verificação do anunciante concluída, local do país com \"Presença\" e a Visualização e diagnóstico de anúncios (em Ferramentas) com uma busca do produto." });
    const p = produtoDaCampanha(ok(r.campanha), produtos);
    out.push({ campanha: ok(r.campanha), produto: p ? p.nome : null, status_do_google: ST_APA[st] || st.toLowerCase() || null, impressoes_7_dias: imp, gasto_7_dias: Math.round((+r.custo || 0) * 100) / 100, quase_nao_aparece: pouca, o_google_segura: trava, motivos: it.slice(0, 5) });
  }
  return out.sort((a, b) => (b.o_google_segura ? 1 : 0) - (a.o_google_segura ? 1 : 0) || a.impressoes_7_dias - b.impressoes_7_dias).slice(0, 4);
}

// ideia 140: o que só gasta, pela IA. As mesmas réguas do painel (js/forapais.js, aparelho.js, horario.js, redes.js),
// lidas das linhas que o Script já manda (rel geo, dev, hor, net; a linha mais nova de cada campanha vale): gente fora do
// país (5%+ do gasto e 3+ cliques), aparelho sem venda (30+ cliques ou 1/4 do gasto) com os outros vendendo 3+, faixa do
// dia e rede de parceiros/Display sem venda quando, no ritmo do resto, já deviam ter saído 2,3 vendas (azar de 10%).
// O corte em um toque fica no painel (Piloto). Valores na moeda da conta.
export function cortesConta(rows: any[], produtos: any[]) {
  const ult = new Map<string, any>();
  for (const r of rows || []) {
    if (!r || !r.campanha || !["geo", "dev", "hor", "net"].includes(r.rel)) continue;
    const k = `${r.rel}|${r.campanha}|${r.txt}`, a = ult.get(k);
    if (!a || String(r.dia || "") >= String(a.dia || "")) ult.set(k, r);
  }
  const C = new Map<string, any>();
  for (const r of ult.values()) {
    const c = String(r.campanha); if (!C.has(c)) C.set(c, { geo: {}, dev: {}, hor: {}, net: {}, tipoLocal: "", liga: "" });
    const a = C.get(c), v = { custo: +r.custo || 0, cliques: +r.cliques || 0, conv: +r.conv || 0 };
    a[r.rel][r.txt] = v;
    if (r.rel === "geo") a.tipoLocal = String(r.corresp || a.tipoLocal);
    if (r.rel === "net") a.liga = String(r.corresp || "");
  }
  const AP: Record<string, string> = { MOBILE: "celular", DESKTOP: "computador", TABLET: "tablet" };
  const FX: Record<string, string> = { MAD: "madrugada (0h às 6h)", MAN: "manhã (6h às 12h)", TAR: "tarde (12h às 18h)", NOI: "noite (18h às 24h)" };
  const RD: Record<string, [string, string]> = { PARC: ["parceiros de pesquisa", "P"], DISP: ["Rede de Display", "D"] };
  const out: any[] = [];
  for (const [c, a] of C) {
    const p = produtoDaCampanha(c, produtos), base = { campanha: c, produto: p ? p.nome : null };
    const f = a.geo.fora, t = a.geo.tudo;
    if (f && t && t.custo > 0 && f.custo > 0 && f.cliques >= 3 && f.custo / t.custo >= 0.05 && a.tipoLocal !== "PRESENCE")
      out.push({ ...base, onde: "gente fora do país", gasto: r2(f.custo), cliques: f.cliques, vendas: r2(f.conv), parte_do_gasto_pct: Math.round(f.custo / t.custo * 100),
        o_que_fazer: "Trocar a opção de local da campanha pra Presença (Configurações › Locais › Opções de local), pra o anúncio aparecer só pra quem está no país." });
    const D = Object.entries(a.dev).filter(([k]) => AP[k]) as [string, any][], totD = D.reduce((s, [, v]) => s + v.custo, 0);
    const rD = D.filter(([, v]) => v.conv === 0 && v.custo > 0 && (v.cliques >= 30 || v.custo >= totD * 0.25)).sort((x, y) => y[1].custo - x[1].custo)[0];
    if (rD) { const vend = D.filter(([k]) => k !== rD[0]).reduce((s, [, v]) => s + v.conv, 0);
      if (vend >= 3) out.push({ ...base, onde: `aparelho: ${AP[rD[0]]}`, gasto: r2(rD[1].custo), cliques: rD[1].cliques, vendas: 0, vendas_no_resto: r2(vend),
        o_que_fazer: `Pôr ajuste de lance -100% no ${AP[rD[0]]} nessa campanha (Público-alvo › Dispositivos). Os outros aparelhos venderam ${r2(vend)} em 30 dias.` }); }
    const H = Object.entries(a.hor).filter(([k]) => FX[k]) as [string, any][], totH = H.reduce((s, [, v]) => s + v.custo, 0);
    const cH = H.filter(([, v]) => v.conv === 0 && v.cliques >= 20 && v.custo >= totH * 0.1).map(([k, v]) => {
      const o = H.filter(([j]) => j !== k), vend = o.reduce((s, [, x]) => s + x.conv, 0), cli = o.reduce((s, [, x]) => s + x.cliques, 0);
      return { k, v, vend, esp: cli > 0 ? v.cliques * vend / cli : 0 };
    }).filter((x) => x.vend >= 3 && x.esp >= 2.3).sort((x, y) => y.v.custo - x.v.custo)[0];
    if (cH) out.push({ ...base, onde: `horário: ${FX[cH.k]}`, gasto: r2(cH.v.custo), cliques: cH.v.cliques, vendas: 0, vendas_esperadas: r2(cH.esp), chance_de_ser_azar_pct: Math.round(Math.exp(-cH.esp) * 100),
      o_que_fazer: `Tirar essa faixa na programação de anúncios da campanha (no fuso da conta). No ritmo do resto do dia, ela já devia ter dado umas ${r2(cH.esp)} vendas.` });
    const b = a.net.BUSCA;
    if (b && b.conv >= 3 && b.cliques > 0) {
      const totN = Object.values(a.net).reduce((s: number, v: any) => s + v.custo, 0);
      for (const k of ["PARC", "DISP"]) {
        const v = a.net[k]; if (!v || !a.liga.includes(RD[k][1]) || v.conv > 0 || v.custo <= 0) continue;
        if (v.cliques < 20 && v.custo < totN * 0.1) continue;
        const esp = v.cliques * b.conv / b.cliques; if (esp < 2.3) continue;
        out.push({ ...base, onde: `rede: ${RD[k][0]}`, gasto: r2(v.custo), cliques: v.cliques, vendas: 0, vendas_esperadas: r2(esp),
          o_que_fazer: `Desligar ${RD[k][0]} nas configurações da campanha (Redes). A busca do Google vendeu ${r2(b.conv)} em 30 dias.` });
      }
    }
  }
  return out.sort((x, y) => y.gasto - x.gasto).slice(0, 6);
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
  {
    name: "o_que_anunciar",
    title: "O que anunciar agora",
    description: "O ZenSpy escolhe de 1 a 3 produtos com mais chance de vender agora (num país Tier 1 ou cada um no seu melhor país), diz por que em português simples (procura, espaço por anunciante, conta do clique, conversão da rede, resultado dos assinantes) e entrega o plano pronto: palavras com review, lance, CPA desejado, verba do teste e régua de pausa. Mostra a data da coleta e quando o dado é fino.",
    inputSchema: {
      type: "object",
      properties: {
        pais: { type: "string", description: "País Tier 1 (ex.: US, Reino Unido, Austrália). Sem país: cada produto no seu melhor país." },
        verba_dia_usd: { type: "number", minimum: 1, description: "Verba por dia do teste em dólares (padrão 20)." },
        quantos: { type: "integer", minimum: 1, maximum: 3, description: "Quantas escolhas (padrão 3)." },
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "montar_campanha",
    title: "Montar a campanha",
    description: "Monta a campanha de pesquisa pronta pra colar no Google Ads pra um produto num país: palavras [exata] e \"frase\" com o nome (sempre com review), negativas (base + as que outros assinantes puseram), buscas que venderam pra outros assinantes, títulos e descrições em inglês, orçamento, lance inicial (pela conversão real de quem testou, quando tem), CPA depois da venda e régua de pausa. Use quando pedirem pra montar, criar ou subir a campanha de um produto.",
    inputSchema: {
      type: "object",
      properties: {
        nome: { type: "string", description: "Nome do produto (como no radar)." },
        pais: { type: "string", description: "País Tier 1 (ex.: US, Reino Unido). Sem país: o melhor país do produto." },
        verba_dia_usd: { type: "number", minimum: 1, description: "Orçamento por dia em dólares (padrão 20)." },
      },
      required: ["nome"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "minha_conta",
    title: "Minha conta do Google Ads",
    description: "Como estão as campanhas do assinante no Google Ads, pelos números que o Script do ZenSpy manda da conta dele (14 dias): gasto, vendas, custo por venda, o veredito de cada campanha com a régua do ZenSpy (pausar, revisar, baixar lance, subir orçamento, segurar), a ordem do dia, as buscas que viram negativa ou palavra e quanto a palavra ampla gastou em buscas que o Google esconde do relatório e a palavra ligada em duas campanhas, o que só gasta (gente fora do país, aparelho, horário, parceiros ou Display) a negativa que bloqueia uma palavra ou uma busca que vendeu a campanha que vendia e caiu, com onde olhar, o anúncio que diz um preço ou uma garantia que a página do produtor não mostra, o botão da página no ar que manda a venda pra outra pessoa, se o rastreio da venda está certo (venda recusada pelo Google, ação que conta como venda sem ser) e a campanha que quase não aparece ou que o Google segura, com o motivo. Use quando perguntarem da conta, das campanhas, se pausa ou escala.",
    inputSchema: { type: "object", properties: { apelido_clickbank: { type: "string", description: "Opcional: o apelido (nickname) do assinante na ClickBank, pra conferir se os hoplinks das páginas no ar são dele." } }, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
];

export const INSTRUCOES = "ZenSpy é o radar de produtos de afiliado pra Google Ads (fundo de funil, palavras com o nome do produto + review). Use 'o_que_anunciar' quando pedirem o que anunciar ou testar agora, 'radar' pra achar produtos e 'produto' pro dossiê completo 'montar_campanha' pra montar a campanha de um produto e 'minha_conta' quando perguntarem das campanhas dele no Google Ads. Os dados são da última coleta do robô; diga a data da coleta quando citar números. Não prometa resultado nem cura; o selo e a escolha são sinal de mais chance, não garantia de venda.";

export function erroRpc(id: any, code: number, message: string) {
  return { jsonrpc: "2.0", id: id ?? null, error: { code, message } };
}
export function resultadoFerramenta(dados: any, erro = false) {
  const texto = typeof dados === "string" ? dados : JSON.stringify(dados);
  const r: any = { content: [{ type: "text", text: texto }], isError: erro };
  if (!erro && dados && typeof dados === "object") r.structuredContent = dados;
  return r;
}
