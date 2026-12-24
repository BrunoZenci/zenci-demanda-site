const ENCHE = new Set(['my', 'the', 'a', 'an', 'of', 'for', 'and', '&', 'pro', 'plus', 'max', 'ultra', 'mini', 'lite', 'x', 'xl', '2', '3', '4', 'one', 'new', 'original', 'official', 'by']);
const GENERICO = new Set(('heated heat vest jacket hoodie socks sock gloves glove blanket scarf hat boots shoes insoles '
+ 'solar power bank generator battery light lights lamp flashlight lantern camera cam drone charger fan heater cooler '
+ 'massager massage gun neck back knee foot feet hand shoulder brace support posture corrector pillow mattress topper '
+ 'cream serum oil oils drops drop gummies gummy tea coffee supplement supplements vitamin vitamins probiotic probiotics '
+ 'face skin body lip lips nail nails toe wrinkle anti aging acne scar stretch marks dark spot spots collagen protein powder capsules pills keto diet weight loss fat burner sleep aid hair growth teeth tooth whitening '
+ 'kit tool tools knife knives cleaner cleaning vacuum mop filter water air purifier humidifier dehumidifier band bands belt '
+ 'mask patch patches spray shampoo brush trimmer shaver razor smart watch ring wireless portable electric led bluetooth '
+ 'earbuds headphones speaker phone case stand holder mount glasses sunglasses lens survival food emergency garden hose '
+ 'grill pan pot blender juicer scale monitor tracker sensor alarm lock cable adapter translator sugar blood pressure joint '
+ 'joints pain relief nerve nerves eye eyes vision hearing ear brain memory focus energy testosterone booster men mens women '
+ 'womens kids dog dogs cat cats pet pets baby home car kitchen outdoor travel ice cold hot warm infrared red therapy device '
+ 'machine trainer fitness gym yoga mat bottle cup mug bag backpack wallet pen pad charging station tv antenna router '
+ 'signal booster security doorbell plug socket strip cord extension').split(' '));
const FAMOSOS = ('optiplex inspiron latitude alienware thinkpad ideapad macbook iphone ipad airpods imac galaxy pixel kindle '
+ 'alexa echo roku fitbit garmin gopro xbox playstation nintendo switch dyson roomba ninja vitamix keurig nespresso peloton '
+ 'ozempic wegovy mounjaro zepbound saxenda viagra cialis rogaine minoxidil botox tylenol advil ibuprofen ensure centrum '
+ 'prevagen nutrafol olaplex cerave neutrogena nivea sonicare waterpik invisalign medicare medicaid tesla starlink '
+ 'chatgpt netflix spotify amazon walmart costco').split(' ');
function dist(a: string, b: string): number {
if (Math.abs(a.length - b.length) > 1)
return 9;
const d = Array.from({ length: a.length + 1 }, (_: unknown, i: number) => [i, ...Array(b.length).fill(0)]);
for (let j = 1; j <= b.length; j++)
d[0][j] = j;
for (let i = 1; i <= a.length; i++)
for (let j = 1; j <= b.length; j++)
d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
return d[a.length][b.length];
}
const pedacos = (n: unknown): string[] => String(n || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9& ]+/g, ' ').split(/\s+/).filter(Boolean);
export function riscoNome(nome: unknown): {
k: "generico" | "parecido";
txt: string;
com?: string;
} | null {
const p = pedacos(nome);
if (!p.length)
return null;
const forte = p.filter(x => !ENCHE.has(x));
if (forte.length && forte.every(x => GENERICO.has(x)))
return { k: 'generico', txt: 'O nome é de categoria, não de um produto: quem busca isso quer qualquer marca, e lojas grandes disputam o clique. Não serve pra campanha no nome do produto.' };
const tentar = [...forte, p.join('')];
for (const t of tentar) {
if (t.length < 5)
continue;
for (const f of FAMOSOS) {
if (t === f || (f.length >= 6 && dist(t, f) <= 1))
return { k: 'parecido', com: f, txt: `O nome é igual ou quase igual a \u201c${f}\u201d, que é outra coisa e muito mais buscada: o Google mistura as buscas e a procura medida não é só desse produto.` };
}
}
return null;
}
export type Regua = {
g: number;
y: number;
n: number;
m: number;
noise: string[];
};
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
export function analisar(p: any, rg: Regua) {
const c = (p && p.paises) || {};
const linhas = Object.entries(c).filter(([cc]) => CONHECIDOS.has(cc) || rg.noise.includes(cc)).map(([cc, v]: [
string,
any
]) => {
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
if (!melhor)
selo = fora.some((l) => !l.afiliado && l.ads != null) ? (limpo ? "Pouca procura" : "Sem procura") : "Aguardando coleta";
else if (melhor.ads === 0 || melhor.por >= rg.g)
selo = pctAfil >= rg.n ? "Com cautela" : "Vale testar";
else
selo = melhor.por >= rg.y ? "Com cautela" : "Saturado";
const t = tendencia(p && p.mensal);
const queda = !!(t && t.k === "down");
if (queda && selo === "Vale testar")
selo = "Com cautela";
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
const semAcento = (s: string) => ok(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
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
if (busca)
lista = lista.filter((x) => semAcento(x.p.nome).includes(busca) || semAcento(x.p.categoria).includes(busca));
if (plat)
lista = lista.filter((x) => semAcento(x.p.plataforma).includes(plat));
if (args.so_liberados_google !== false)
lista = lista.filter((x) => !x.r.proibe_google);
if (cc)
lista = lista.filter((x) => Array.isArray((x.p.paises || {})[cc]));
const seloDe = (x: any) => (x.a ? x.a.selo : x.r.selo);
if (selo)
lista = lista.filter((x) => seloDe(x) === selo);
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
export const reguaPausa = (com: number | null) => com && com > 0
? { meta_cpa_usd: r2(com * 0.6), revisar_sem_venda_usd: r2(com * 1.2), pausar_sem_venda_usd: r2(com * 1.8) }
: null;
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
if (!n)
return null;
return Object.entries(n.paises).filter(([, m]: any) => m.agora).map(([cc, m]: any) => frasesMarca(m, cc, n.livres)).join(" ") || null;
}
export function detalhe(p: any, palavras: any[], anuncios: any[], rg: Regua, comunidade: any[] = []) {
const a = analisar(p, rg);
const mensal = p.mensal && typeof p.mensal === "object" ? p.mensal : null;
const pal = (palavras || []).slice().sort((x, y) => (y.volume || 0) - (x.volume || 0));
const vistas = new Set<string>();
const kws = pal.filter((k) => { const t = ok(k.palavra).toLowerCase(); if (vistas.has(t))
return false; vistas.add(t); return true; })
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
const QUEDA = 20, CPA_PCT = 0.6, DIAS_TESTE = 7;
export function tendencia(mensal: any): {
k: string;
pct: number | null;
} | null {
const t = mensal;
if (!t || !Array.isArray(t.v) || t.v.length < 6 || !/^\d{4}-\d{2}$/.test(ok(t.ate)))
return null;
const v = t.v.slice(-6).map((x: any) => Math.max(0, +x || 0));
const antes = [v[1], v[2], v[3]].sort((x: number, y: number) => x - y)[1], agora = v[5];
if (Math.max(antes, agora) < 300)
return { k: "pouca", pct: null };
const pct = antes ? ((agora - antes) / antes) * 100 : null;
if (pct == null || pct >= 25) {
const pico = v[4] >= v[3] ? v[4] : v[3];
if (pico >= 300 && agora <= pico * (1 - QUEDA / 100))
return { k: "down", pct: ((agora - pico) / pico) * 100 };
return { k: "up", pct };
}
return { k: pct <= -QUEDA ? "down" : "flat", pct };
}
function notaEscolha(per: number, vol: number, pay: number, tend: any, cautela: boolean, queda: boolean) {
let sc = 0.45 * Math.min(Math.log10(Math.max(per, 1)) / 4, 1) + 0.3 * Math.min(Math.log10(Math.max(vol, 1)) / 5, 1)
+ 0.15 * Math.min((pay || 100) / 200, 1) + 0.1 * (tend && tend.k === "up" && tend.pct != null ? Math.min(tend.pct, 100) / 100 : 0);
if (cautela)
sc *= 0.85;
if (queda)
sc *= 0.7;
return sc;
}
function convRede(p: any) {
const L = [...(Array.isArray(p.ofertas) ? p.ofertas : []), { plataforma: p.plataforma, conversao: p.conversao }]
.filter((o: any) => o && o.conversao != null && +o.conversao > 0 && +o.conversao < 100);
if (!L.length)
return null;
const o = L.reduce((a: any, b: any) => (+b.conversao > +a.conversao ? b : a));
return { pct: +o.conversao, plataforma: ok(o.plataforma) };
}
export const contaClique = (cpc: number, pay: number) => cpc > 0 && pay > 0 ? { cliques: Math.floor(pay / cpc), empate: (cpc / pay) * 100 } : null;
const nomeKw = (n: any) => ok(n).toLowerCase().replace(/[^a-z0-9'&\- ]+/g, " ").split(/\s+/).filter(Boolean).slice(0, 10).join(" ");
const JA_COMPROU = /\b(login|log in|my account|cancel|cancellation|customer service|phone number|contact|track order|tracking|unsubscribe|refund request|get (?:a |my )?refund|return label)\b/;
export function palavrasPlano(nome: any, pal: any[], cc: string, tipo: any = null) {
const puro = nomeKw(nome), soma = new Map<string, number>(), ecom = tipo === "ecommerce";
for (const r of pal || []) {
if (cc && r.pais !== cc)
continue;
const k = ok(r.palavra).toLowerCase().trim();
if (k)
soma.set(k, (soma.get(k) || 0) + (+r.volume || 0));
}
const medidas = [...soma].sort((a, b) => b[1] - a[1]).map(([k]) => k).filter((k) => !JA_COMPROU.test(k) && !(ecom && /\bingredients?\b/.test(k)));
const base = [`${puro} review`, `${puro} reviews`, `is ${puro} legit`, `does ${puro} work`, `${puro} price`, `buy ${puro}`, `${puro} where to buy`, ...(ecom ? [] : [`${puro} ingredients`])];
const L = [...new Set([...medidas, ...base])].slice(0, 14);
if (!L.some((k) => k.includes("review")))
L.unshift(`${puro} review`);
return L;
}
const fmtN = (v: number) => Math.round(v).toLocaleString("pt-BR");
const pctN = (v: number) => (Math.round(v * 100) / 100).toLocaleString("pt-BR");
const usdN = (v: number) => v >= 100 || Math.abs(v - Math.round(v)) < 0.005 ? fmtN(v) : v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const EM_PAIS: Record<string, string> = { US: "nos Estados Unidos", GB: "no Reino Unido", CA: "no Canadá", AU: "na Austrália", NZ: "na Nova Zelândia", IE: "na Irlanda" };
const HOSPEDA = /(^|\.)(example\.com|clickfunnels\.com|myshopify\.com|wixsite\.com|wordpress\.com|blogspot\.com|amazon\.[a-z.]+|walmart\.com|ebay\.[a-z.]+|google\.com|youtube\.com|facebook\.com)$/i;
const REDES = /(^|\.)(clickbank\.net|clkbank\.com|buygoods\.com|maxweb\.com|mxweb\.com|digistore24\.com|smartadv\.com|smartadvertising\.com|mediascalers\.com)$/i;
const hostDe = (u: any) => { try {
const s = ok(u).trim();
return s ? new URL(/^https?:/i.test(s) ? s : "https://" + s).hostname.toLowerCase().replace(/^www\./, "") : "";
}
catch (_) {
return "";
} };
export function domReg(h: any) {
const p = ok(h).toLowerCase().replace(/^www\./, "").split(".").filter(Boolean);
if (p.length < 2)
return "";
const dois = p.length >= 3 && /^(co|com|org|net|gov|ac)$/.test(p[p.length - 2]) && p[p.length - 1].length === 2;
return p.slice(dois ? -3 : -2).join(".");
}
export function sitesProdutor(p: any): string[] {
const S = new Set<string>();
for (const u of [p && p.url, ...((Array.isArray(p && p.ofertas) ? p.ofertas : []).map((o: any) => o && o.url))]) {
const h = hostDe(u);
if (!h || REDES.test(h) || HOSPEDA.test(h))
continue;
const d = domReg(h);
if (d)
S.add(d);
}
return [...S];
}
function chaveColeta(d: string) {
const t = Date.parse(d + "T12:00:00Z");
if (!Number.isFinite(t))
return d;
const dt = new Date(t), w = (dt.getUTCDay() + 6) % 7;
dt.setUTCDate(dt.getUTCDate() - (w < 3 ? w : w - 3));
return dt.toISOString().slice(0, 10);
}
export function produtorNaBusca(ads: any[], sites: string[]) {
const D = new Set((sites || []).map(domReg).filter(Boolean));
if (!D.size || !Array.isArray(ads) || !ads.length)
return null;
const por = new Map<string, Map<string, {
tem: boolean;
topo: boolean;
}>>();
for (const r of ads) {
const cc = ok(r && r.pais).trim(), dt = ok(r && r.data).slice(0, 10);
if (!cc || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(dt))
continue;
const k = chaveColeta(dt);
if (!por.has(cc))
por.set(cc, new Map());
const M = por.get(cc)!;
if (!M.has(k))
M.set(k, { tem: false, topo: false });
if (D.has(domReg(r.dominio))) {
const x = M.get(k)!;
x.tem = true;
if (+r.posicao === 1)
x.topo = true;
}
}
const paises: Record<string, any> = {}, livres: string[] = [];
for (const [cc, M] of por) {
const ks = [...M.keys()].sort(), ap = ks.filter((k) => M.get(k)!.tem).length;
if (!ap) {
livres.push(cc);
continue;
}
paises[cc] = { ap, tot: ks.length, topo: ks.filter((k) => M.get(k)!.topo).length, agora: M.get(ks[ks.length - 1])!.tem };
}
return Object.keys(paises).length ? { paises, livres } : null;
}
export const pesoMarca = (m: any) => !m || !m.agora ? 1 : m.ap >= 2 && m.topo * 2 >= m.ap ? 0.8 : 0.9;
export function frasesMarca(m: any, cc: string, livres: string[] = []) {
const em = EM_PAIS[cc] || `em ${NOME_PAIS[cc] || cc}`;
const fora = livres.filter((c) => c !== cc && TIER1.includes(c)).map((c) => NOME_PAIS[c] || c);
return `O produtor anuncia a própria marca ${em}: apareceu em ${m.ap} de ${m.tot} ${m.tot === 1 ? "coleta" : "coletas"}${m.topo ? `, em 1º em ${m.topo}` : ""}. O clique na marca sai mais caro e muito produtor que anuncia proíbe afiliado nela: confere a regra dele antes de montar.${fora.length ? ` Onde ele não apareceu: ${fora.join(", ")}.` : ""}`;
}
export function aplicarMarca(r: any, adsDe: Record<string, any[]>) {
const L = (r && r.cands) || [];
for (const x of L) {
const n = produtorNaBusca(adsDe[x.p.id] || [], sitesProdutor(x.p));
const m = n && n.paises[x.cc];
if (m && m.agora) {
x.marca = m;
x.marcaLivres = n!.livres;
x.sc *= pesoMarca(m);
}
}
L.sort((a: any, b: any) => b.sc - a.sc);
r.top = L.slice(0, r.max || 3);
return r;
}
const MES_LONGO = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const idxMes = (a: any) => { const m = /^([0-9]{4})-([0-9]{2})$/.exec(ok(a)); return m ? (+m[1]) * 12 + (+m[2]) - 1 : null; };
export function saltoProxMes(mp: any, cc: string, hoje = new Date()) {
const s = mp && mp[cc];
if (!s || !Array.isArray(s.v) || !s.v.length)
return null;
const fim = idxMes(s.ate);
if (fim == null)
return null;
const a = hoje.getUTCFullYear() * 12 + hoje.getUTCMonth() - 12, b = a + 1, ini = fim - s.v.length + 1;
if (a < ini || b > fim)
return null;
const va = Math.max(0, +s.v[a - ini] || 0), vb = Math.max(0, +s.v[b - ini] || 0);
if (Math.max(va, vb) < 500 || !va)
return null;
return { pct: Math.round((vb - va) / va * 100), de: MES_LONGO[a % 12], para: MES_LONGO[b % 12] };
}
export const pesoSazon = (z: any) => !z ? 1 : z.pct >= 25 ? 1.12 : z.pct <= -25 ? 0.88 : 1;
export function aplicarSazon(r: any, mpDe: Record<string, any>, hoje = new Date()) {
const L = (r && r.cands) || [];
for (const x of L) {
const z = saltoProxMes(mpDe[x.p.id], x.cc, hoje);
if (z && Math.abs(z.pct) >= 25) {
x.sazon = z;
x.sc *= pesoSazon(z);
}
}
L.sort((a: any, b: any) => b.sc - a.sc);
r.top = L.slice(0, r.max || 3);
return r;
}
export function lucroRealDe(rows: any[], pay: number) {
const r = (rows || []).reduce((a: any, x: any) => ({ ass: Math.max(a.ass, x.assinantes | 0), cl: a.cl + (+x.cliques || 0), v: a.v + (+x.vendas || 0), c: a.c + (+x.custo || 0) }), { ass: 0, cl: 0, v: 0, c: 0 });
if (!(pay > 0) || r.ass < 5 || r.cl < 300 || r.v < 3 || !(r.c > 0))
return null;
const cpa = r2(r.c / r.v), folga = pay / cpa, conv = r.v / r.cl;
return { cpa, pay, folga, k: folga >= 1 / CPA_PCT ? "lucra" : folga >= 1 ? "empata" : "perde", ass: r.ass, vendas: r.v, cliques: r.cl, conv, teto: r2(pay * conv * CPA_PCT) };
}
export const pesoLucro = (R: any) => !R ? 1 : R.k === "lucra" ? 1.3 : R.k === "empata" ? 1.1 : 0.6;
export function frasesLucro(R: any) {
return `Quem testou: ${R.ass}+ assinantes, ${fmtN(R.vendas)} vendas; cada venda saiu por US$ ${usdN(R.cpa)} pra comissão de US$ ${usdN(R.pay)}${R.k === "lucra" ? ", sobra lucro com folga" : R.k === "empata" ? ", lucra pouco" : ", deu prejuízo: só vale com página e anúncio melhores que a média"}.`;
}
export function escolherAnunciar(produtos: any[], comunidade: any[], args: any, rg: Regua) {
const cc = args && args.pais ? paisDe(args.pais) : null;
if (args && args.pais && (!cc || !TIER1.includes(cc)))
throw new Error(`País fora do radar: use um destes: ${TIER1.map((c) => NOME_PAIS[c]).join(", ")}.`);
const max = Math.max(1, Math.min(3, Math.floor(+(args && args.quantos) || 3)));
const out: any[] = [];
let medidos = 0, coleta = "";
for (const p of produtos) {
if (ok(p.coleta) > coleta)
coleta = ok(p.coleta);
const of = Array.isArray(p.ofertas) ? p.ofertas[0] || {} : {};
const restr = ok(of.restricoes);
const c = p.paises || {};
const linhas = (cc ? [cc] : TIER1).map((k) => {
const v = c[k];
if (!Array.isArray(v))
return null;
const [vol, ads, cpc] = v;
return { cc: k, vol: +vol || 0, ads: ads == null ? null : +ads, cpc: +cpc || 0 };
}).filter((l: any) => l && l.ads != null) as any[];
if (linhas.length)
medidos++;
if (p.nome_confuso || riscoNome(p.nome) || /google/i.test(restr) || /brand/i.test(restr))
continue;
const cand = linhas.filter((l) => l.vol >= rg.m).map((l) => ({ ...l, per: l.vol / (l.ads + 1) })).sort((a, b) => b.per - a.per);
const l = cand[0];
if (!l)
continue;
let selo = l.ads === 0 || l.per >= rg.g ? "Vale testar" : l.per >= rg.y ? "Com cautela" : null;
if (!selo)
continue;
if (!cc && selo === "Vale testar" && analisar(p, rg).pct_busca_afiliado >= rg.n)
selo = "Com cautela";
const tend = tendencia(p.mensal), queda = !!tend && tend.k === "down";
if (queda && selo === "Vale testar")
selo = "Com cautela";
const pay = +p.payout || 0;
let sc = notaEscolha(l.per, l.vol, pay, tend, selo === "Com cautela", queda);
const conta = contaClique(l.cpc, pay), conv = convRede(p);
if (conta) {
if (conta.empate > 5)
continue;
if (conv && conv.pct >= conta.empate * 2)
sc *= 1.12;
else if (conv && conv.pct < conta.empate)
sc *= 0.85;
}
const com = resultadoAssinantes((comunidade || []).filter((r: any) => +r.produto_id === +p.id && String(r.pais).trim() === l.cc));
const brutos = (comunidade || []).filter((r: any) => +r.produto_id === +p.id && String(r.pais).trim() === l.cc);
const lucro = lucroRealDe(brutos, pay);
if (lucro)
sc *= pesoLucro(lucro);
else if (com.length)
sc *= com.reduce((a, r) => a + r.vendas, 0) > 0 ? 1.15 : 0.9;
out.push({ p, ...l, selo, tend, queda, pay, conta, conv, com, lucro, restr, sc });
}
out.sort((a, b) => b.sc - a.sc);
return { pais: cc, top: out.slice(0, max), cands: out.slice(0, max * 3), max, total: out.length, medidos, coleta };
}
export function veteranosIA(vets: any[], produtos: any[], cc: string | null, max = 4) {
const P = new Map((produtos || []).map((p: any) => [+p.id, p]));
const out: any[] = [];
for (const v of vets || []) {
const p: any = P.get(+v.produto_id);
if (!p)
continue;
const of = Array.isArray(p.ofertas) ? p.ofertas[0] || {} : {};
if (/google/i.test(ok(of.restricoes)))
continue;
const ps = ok(v.pais).split(",").map((x) => x.trim()).filter((x) => TIER1.includes(x));
if (!ps.length || (cc && !ps.includes(cc)))
continue;
if (out.some((o) => o.produto === p.nome))
continue;
out.push({ produto: p.nome, paises: ps.map((x) => NOME_PAIS[x] || x), site: ok(v.dominio), entrou_em: ok(v.desde).slice(0, 10) || null,
ja_paga_clique_em: `${v.veterano_de | 0} ${(v.veterano_de | 0) === 1 ? "outro produto" : "outros produtos"}, há ${v.dias_veterano | 0}+ dias` });
if (out.length >= max)
break;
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
if (x.sazon)
(x.sazon.pct > 0 ? porque : atencao).push(x.sazon.pct > 0
? `Mês que vem: no ano passado a procura ${em} subiu ${fmtN(x.sazon.pct)}% de ${x.sazon.de} pra ${x.sazon.para}. Montando agora, o teste aprende antes da alta e dos outros afiliados chegarem.`
: `Mês que vem: no ano passado a procura ${em} caiu ${fmtN(Math.abs(x.sazon.pct))}% de ${x.sazon.de} pra ${x.sazon.para}. Se for testar agora, vai com verba curta ou espera o mês seguinte.`);
if (x.conta) {
let s = `Conta do clique: com o clique a ~US$ ${usdN(x.cpc)} e a comissão de US$ ${usdN(x.pay)}, uma venda a cada ${fmtN(x.conta.cliques)} cliques já empata (conversão de ${pctN(x.conta.empate)}%).`;
if (x.conv)
s += ` A ${x.conv.plataforma || "rede"} publica conversão de ${pctN(x.conv.pct)}%${x.conv.pct >= x.conta.empate ? ", acima do empate" : ", abaixo do empate"}.`;
(x.conv && x.conv.pct < x.conta.empate ? atencao : porque).push(s);
}
if (x.lucro)
(x.lucro.k === "perde" ? atencao : porque).push(frasesLucro(x.lucro));
else if (x.com.length) {
const cl = x.com.reduce((a: number, c: any) => a + c.cliques, 0), v = x.com.reduce((a: number, c: any) => a + c.vendas, 0);
(v ? porque : atencao).push(`Resultado dos assinantes: ${x.com[0].assinantes}+ assinantes somaram ${fmtN(cl)} cliques e ${fmtN(v)} ${v === 1 ? "venda" : "vendas"} (soma anônima).`);
}
if (x.marca)
atencao.push(frasesMarca(x.marca, x.cc, x.marcaLivres || []));
if (x.queda)
atencao.push("A procura vem caindo: teste curto, sem esticar a verba.");
if (x.restr)
atencao.push("A rede tem regras de anúncio pra essa oferta: ler antes de subir.");
if (x.vol < 1000)
fino.push("procura pequena (menos de mil buscas por mês)");
if (!(x.cpc > 0))
fino.push("CPC ainda não medido nesse país");
if (!(x.pay > 0))
fino.push("comissão não informada pela rede");
if (!t)
fino.push("sem histórico de procura mês a mês");
if (!x.conv && !x.com.length)
fino.push("sem conversão publicada nem resultado de assinantes");
const meta = x.pay > 0 ? Math.round(x.pay * CPA_PCT) : null;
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
const uni = (L: string[]) => { const v = new Set<string>(); return L.filter((x) => { const k = x.toLowerCase().replace(/\s+/g, " ").trim(); if (v.has(k))
return false; v.add(k); return true; }); };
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
if (cpc > 0)
return { limite: r2(cpc * 1.2), texto: `Limite de CPC de US$ ${usdN(r2(cpc * 1.2))} (o CPC medido com 20% de folga) até a primeira venda.`, real: false };
return { limite: null, texto: "CPC ainda não medido no país: começa com limite baixo e sobe aos poucos até aparecer.", real: false };
}
export function melhorTier1(p: any) {
let m: string | null = null, best = -1;
for (const cc of TIER1) {
const v = p && p.paises && p.paises[cc];
if (!Array.isArray(v) || v[1] == null)
continue;
const por = (+v[0] || 0) / ((+v[1] || 0) + 1);
if (por > best) {
best = por;
m = cc;
}
}
return m;
}
export function montarCampanha(p: any, cc: string, pal: any[], negComu: any[], palComu: any[], comu: any[], args: any = {}) {
const pais = NOME_PAIS[cc] || cc, of = Array.isArray(p.ofertas) ? p.ofertas[0] || {} : {}, restr = ok(of.restricoes);
if (/google/i.test(restr))
return { pode: false, motivo: `A rede proíbe Google Ads pra ${p.nome}. Não monta campanha: escolha outro produto.` };
const v = p.paises && p.paises[cc];
const cpc = Array.isArray(v) && +v[2] > 0 ? +v[2] : 0, pay = +p.payout || 0;
const orc = Math.max(1, Math.min(10000, +(args && args.verba_dia_usd) || 20));
const kws = palavrasPlano(p.nome, pal, cc, p.tipo);
const nomeLow = nomeKw(p.nome);
const pc = (palComu || []).map((x: any) => ok(x.termo).toLowerCase().trim()).filter((t: string) => t && t.includes(nomeLow) && !kws.includes(t));
const todas = [...kws, ...pc].filter((k) => !NEG_BASE.some((n) => bloqueia(n, k)));
const negs = [...new Set([...NEG_BASE, ...(negComu || []).map((x: any) => ok(x.palavra).toLowerCase().trim()).filter(Boolean)])]
.filter((n) => !todas.some((k) => bloqueia(n, k)));
const daComu = negs.filter((n) => !NEG_BASE.includes(n));
const meuComu = (comu || []).find((r: any) => ok(r.pais).trim() === cc && +r.produto_id === +p.id);
const lance = lanceInicial(cpc, pay, meuComu);
const meta = pay > 0 ? Math.round(pay * CPA_PCT) : null;
const ing = ING.includes(cc), tx = ing ? textosAnuncio(p.nome) : null;
const atencao: string[] = [];
if (p.nome_confuso || riscoNome(p.nome))
atencao.push("O nome se confunde com outra busca: deixa só as palavras com review, buy e price e olha os termos de pesquisa nos primeiros dias.");
if (restr)
atencao.push(`A rede tem regras pra anunciar essa oferta${restr ? ` ("${restr.slice(0, 120)}")` : ""}: ler antes de subir.`);
if (!pay)
atencao.push("Comissão não informada pela rede: sem a régua de pausa em dólar.");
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
const pedacosNome = (n: any) => ok(n).toLowerCase().replace(/^exemplo\s+/, "").split(/\s+/).filter((x) => x.length >= 3);
export function produtoDaCampanha(camp: string, produtos: any[]) {
const c = ok(camp).toLowerCase();
let melhor: any = null, tam = 0;
for (const p of produtos || []) {
const ps = pedacosNome(p.nome);
if (!ps.length || !ps.every((x) => c.includes(x)))
continue;
const t = ps.join(" ").length;
if (t > tam) {
melhor = p;
tam = t;
}
}
return melhor;
}
const din = (v: number, m: string) => m && m !== "USD" ? `${m} ${usdN(v)}` : `US$ ${usdN(v)}`;
export function paisDaCampanha(nome: string) {
const m = ok(nome).match(/[·|\-\u2013]\s*([A-Za-z]{2,3}|[A-Za-zÀ-ú ]{4,})\s*$/);
return m ? paisDe(m[1].trim()) : null;
}
export function convReal(rows: any[], pay: number) {
const r = (rows || []).reduce((a: any, x: any) => ({ ass: Math.max(a.ass, x.assinantes | 0), cl: a.cl + (+x.cliques || 0), v: a.v + (+x.vendas || 0), c: a.c + (+x.custo || 0) }), { ass: 0, cl: 0, v: 0, c: 0 });
if (r.ass < 5 || r.cl < 300 || r.v < 3)
return null;
const c = r.v / r.cl;
if (!(c > 0 && c < 1))
return null;
const k = (p: number) => Math.ceil(Math.log(p) / Math.log(1 - c));
return { conv: c, cada: Math.round(1 / c), rev: k(0.2), pausa: k(0.05), ass: r.ass, cpa: r.c > 0 ? r2(r.c / r.v) : null, pay };
}
export function minhaConta(rows: any[], produtos: any[], extra: {
acoes?: any[];
vendas?: any[];
comu?: any[];
} = {}) {
const R = (rows || []).filter((r) => r && r.campanha);
if (!R.length)
return { ligada: false, como_ligar: "A conta do Google Ads ainda não mandou dados pro ZenSpy. No painel do ZenSpy, em Minha conta, o Script é colado uma vez no Google Ads e manda os números todo dia." };
const base = R.some((r) => r.rel === "camp") ? "camp" : "kw";
const dias = [...new Set(R.filter((r) => r.rel === base).map((r) => ok(r.dia).slice(0, 10)))].sort();
const corte = dias.length > 3 ? dias[dias.length - 3] : null;
const mo = new Map<string, number>();
for (const r of R)
if (r.moeda)
mo.set(r.moeda, (mo.get(r.moeda) || 0) + 1);
const moeda = [...mo].sort((a, b) => b[1] - a[1])[0]?.[0] || "USD";
const C = new Map<string, any>();
for (const r of R) {
if (r.rel !== base)
continue;
const a = C.get(r.campanha) || { campanha: r.campanha, custo: 0, conv: 0, cliques: 0, imp: 0, c3: 0, v3: 0, ult: "", orc: null, perd: null, estado: "" };
const d = ok(r.dia).slice(0, 10);
a.custo += +r.custo || 0;
a.conv += +r.conv || 0;
a.cliques += +r.cliques || 0;
a.imp += +r.imp || 0;
if (corte && d >= corte) {
a.c3 += +r.custo || 0;
a.v3 += +r.conv || 0;
}
if (d >= a.ult) {
a.ult = d;
if (r.orc != null)
a.orc = +r.orc;
if (r.perd_orc != null)
a.perd = +r.perd_orc;
if (r.estado)
a.estado = ok(r.estado);
}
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
if (/PAUSED|REMOVED/i.test(a.estado)) {
k = "pausada";
o = "Pausada no Google Ads.";
}
else if (!p) {
k = "sem_produto";
o = "Não achei o produto do ZenSpy pelo nome da campanha: no painel dá pra ligar a campanha ao produto.";
}
else if (!pay || !usd) {
k = "testando";
o = !usd ? `Conta em ${moeda}: a régua em dólar fica no painel, que usa a cotação que você salvou.` : "Sem comissão no radar: põe a comissão no Piloto do painel pra ter a régua.";
}
else if (!a.conv && Q && a.cliques >= Q.pausa) {
k = "pausar";
o = `${a.cliques} cliques sem venda.${quem}: com esses cliques, a chance de a campanha ainda vender sem mudar nada é de 5%. Pausa e revisa palavras e página, mesmo antes das 3 metas (US$ ${3 * meta}).`;
}
else if (!a.conv && Q && a.cliques >= Q.rev && a.custo < 3 * meta) {
k = "revisar";
o = `${a.cliques} cliques sem venda.${quem}, e a esta altura 4 em 5 já teriam vendido. Revisa termos e página; a régua pausa com ${Q.pausa} cliques sem venda.`;
}
else if (!a.conv && a.custo >= 3 * meta) {
k = "pausar";
o = `Gastou ${din(a.custo, moeda)} sem venda, passou de 3 metas (US$ ${3 * meta}). Pausa a campanha.`;
}
else if (!a.conv && a.custo >= 2 * meta) {
k = "revisar";
o = `Gastou ${din(a.custo, moeda)} sem venda, passou de 2 metas (US$ ${2 * meta}). Revisa palavras, termos e página antes de chegar em US$ ${3 * meta}.`;
}
else if (!a.conv) {
k = "testando";
o = `Gastou ${din(a.custo, moeda)} sem venda ainda; a régua pausa em US$ ${3 * meta}${Q ? ` ou com ${Q.pausa} cliques sem venda (quem testou vendeu 1 a cada ${Q.cada})` : ""}.`;
}
else if (cpa! > pay) {
k = "prejuizo";
o = `Cada venda saiu por ${din(cpa!, moeda)} pra comissão de US$ ${usdN(pay)}: dá prejuízo.${Q && Q.cpa && Q.cpa < cpa! ? `${quem}, a US$ ${usdN(Q.cpa)} por venda: dá pra vender mais barato, olha preço do clique e página.` : ""} Pausa as palavras que gastam sem vender ou baixa o lance.`;
}
else if (cpa! > meta) {
k = "baixar_lance";
o = `Cada venda saiu por ${din(cpa!, moeda)}, acima da meta de US$ ${meta} e abaixo da comissão. Baixa o lance 10 a 15% e espera uns 3 dias.`;
}
else if (a.perd != null && a.perd >= 0.2) {
k = "subir_orcamento";
o = `Cada venda saiu por ${din(cpa!, moeda)}, dentro da meta de US$ ${meta}, e a campanha perde ${Math.round(a.perd * 100)}% das buscas por orçamento. Sobe o orçamento em até 20% e espera uns 3 dias.`;
}
else {
k = "segurar";
o = `Cada venda saiu por ${din(cpa!, moeda)}, dentro da meta de US$ ${meta}. Segura uns 3 dias sem mexer e confere de novo.`;
}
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
export function proximoPaisIA(p: any, ativos: string[], comu: any[], mp: any, hoje = new Date()) {
const pay = +p.payout || 0, ord = (R: any) => !R ? 1 : R.k === "lucra" ? 0 : R.k === "empata" ? 1 : 2;
const L = TIER1.filter((cc) => !ativos.includes(cc)).map((cc) => {
const v = p.paises && p.paises[cc];
if (!Array.isArray(v) || v[1] == null || !(+v[0] > 0))
return null;
const z = saltoProxMes(mp, cc, hoje);
const lr = lucroRealDe((comu || []).filter((x: any) => +x.produto_id === +p.id && ok(x.pais).trim() === cc), pay);
return { cc, per: (+v[0] || 0) / ((+v[1] || 0) + 1) * pesoSazon(z), z, lr, busca: +v[0] || 0, anunciantes: +v[1] || 0 };
}).filter(Boolean) as any[];
L.sort((a, b) => ord(a.lr) - ord(b.lr) || b.per - a.per);
return L[0] || null;
}
export function escalarConta(res: any, produtos: any[], comu: any[], mpDe: Record<string, any>, hoje = new Date()) {
if (!res || !res.ligada)
return res;
const ativos: Record<string, string[]> = {};
for (const c of res.campanhas || []) {
const p = produtoDaCampanha(c.campanha, produtos), cc = paisDaCampanha(c.campanha);
if (p && cc && c.veredito !== "pausada")
(ativos[p.id] ||= []).push(cc);
}
const extra: string[] = [];
for (const c of res.campanhas || []) {
if (!["segurar", "subir_orcamento"].includes(c.veredito) || !(c.vendas_google >= 2))
continue;
const p = produtoDaCampanha(c.campanha, produtos);
if (!p || /google/i.test(ok((Array.isArray(p.ofertas) ? p.ofertas[0] || {} : {}).restricoes)))
continue;
const cc0 = paisDaCampanha(c.campanha), at = [...new Set([...(ativos[p.id] || []), ...(cc0 ? [cc0] : [])])];
const x = proximoPaisIA(p, at, comu, mpDe[p.id], hoje);
if (!x)
continue;
const em = EM_PAIS[x.cc] || `em ${NOME_PAIS[x.cc] || x.cc}`;
let t = `Dá pra levar ${p.nome} ${em}: ${fmtN(x.busca)} buscas por mês pra ${fmtN(x.anunciantes)} ${x.anunciantes === 1 ? "anunciante" : "anunciantes"}.`;
if (x.lr)
t += ` Quem testou lá: cada venda saiu por US$ ${usdN(x.lr.cpa)} pra comissão de US$ ${usdN(x.lr.pay)}${x.lr.k === "lucra" ? ", sobra lucro com folga" : x.lr.k === "empata" ? ", lucra pouco" : ", deu prejuízo: só leva com página e anúncio melhores que a média"}.`;
if (x.z && Math.abs(x.z.pct) >= 25)
t += x.z.pct > 0 ? ` No ano passado a procura lá subiu ${x.z.pct}% de ${x.z.de} pra ${x.z.para}: bom momento pra entrar.` : ` No ano passado a procura lá caiu ${-x.z.pct}% de ${x.z.de} pra ${x.z.para}: se der, espera o mês seguinte.`;
t += ` A ferramenta montar_campanha com pais ${x.cc} devolve a campanha pronta no idioma de lá.`;
c.escalar_para = { pais: NOME_PAIS[x.cc] || x.cc, codigo: x.cc, o_que_fazer: t };
if (extra.length < 2 && !extra.some((e) => e.startsWith(p.nome)))
extra.push(`${p.nome}: ${t}`);
}
if (extra.length) {
const nada = res.ordem_do_dia.length === 1 && /^Nada pra mexer/.test(res.ordem_do_dia[0]);
res.ordem_do_dia = (nada ? [] : res.ordem_do_dia).concat(extra).slice(0, 4);
}
return res;
}
const EXATA = /\b(exact|exata|exacta|exakt|exacte|esatta)\b/i, PERTO = /close|variant|pr[oó]xim|cercan|nah|proche|simil/i;
const chaveT = (t: any) => semAcento(ok(t)).replace(/[\[\]"+]/g, " ").replace(/\s+/g, " ").trim();
export function termosConta(termos: any[], kws: any[], produtos: any[], max = 6) {
const ja = new Set((kws || []).map((k: any) => chaveT(k.txt)));
const P = new Map<string, any>();
for (const r of termos || []) {
const p = produtoDaCampanha(r.campanha, produtos), t = chaveT(r.txt);
if (!p || !t)
continue;
const g = P.get(p.id) || { p, M: new Map<string, any>() };
const a = g.M.get(t) || { txt: t, cliques: 0, custo: 0, conv: 0, exata: false, tipos: new Set<string>() };
a.cliques += +r.cliques || 0;
a.custo += +r.custo || 0;
a.conv += +r.conv || 0;
if (r.corresp) {
a.tipos.add(ok(r.corresp));
if (EXATA.test(ok(r.corresp)) && !PERTO.test(ok(r.corresp)))
a.exata = true;
}
g.M.set(t, a);
P.set(p.id, g);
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
if (!neg.length && !pal.length)
continue;
out.push({ produto: p.nome,
negativas_exatas: neg.length ? { o_que_fazer: `Pôr em [exata] como negativa: ${neg.map((x: any) => `[${x.termo}]`).join(", ")}. Só gastaram, sem venda.`, termos: neg } : null,
viram_palavra_exata: pal.length ? { o_que_fazer: `Pôr como palavra em [exata] no grupo onde vendeu, com o lance do grupo: ${pal.map((x: any) => `[${x.termo}]`).join(", ")}.${pal.some((x: any) => !x.cita_o_produto) ? " A que não cita o produto começa com lance mais baixo." : ""}`, termos: pal } : null });
}
return out.sort((a, b) => (b.negativas_exatas?.termos.reduce((s: number, x: any) => s + x.gasto_usd, 0) || 0) - (a.negativas_exatas?.termos.reduce((s: number, x: any) => s + x.gasto_usd, 0) || 0)).slice(0, 8);
}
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
description: "Como estão as campanhas do assinante no Google Ads, pelos números que o Script do ZenSpy manda da conta dele (14 dias): gasto, vendas, custo por venda, o veredito de cada campanha com a régua do ZenSpy (pausar, revisar, baixar lance, subir orçamento, segurar) e a ordem do dia. Use quando perguntarem da conta, das campanhas, se pausa ou escala.",
inputSchema: { type: "object", properties: {}, additionalProperties: false },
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
if (!erro && dados && typeof dados === "object")
r.structuredContent = dados;
return r;
}
export const META = "/.well-known/oauth-protected-resource";
export const recurso = (sbUrl: string) => `${sbUrl.replace(/\/+$/, "")}/functions/v1/zenspy-ia`;
export function metadados(sbUrl: string) {
const base = sbUrl.replace(/\/+$/, "");
return {
resource: recurso(base),
authorization_servers: [`${base}/auth/v1`],
bearer_methods_supported: ["header"],
resource_name: "ZenSpy",
resource_documentation: "https://zenspy.tech/",
};
}
export function desafio(sbUrl: string, tokenRuim = false) {
const m = `${recurso(sbUrl)}${META}`;
return tokenRuim
? `Bearer error="invalid_token", error_description="Login vencido ou sem acesso", resource_metadata="${m}"`
: `Bearer resource_metadata="${m}"`;
}
export function tokenDe(auth: string | null, anon = ""): string | null {
const m = /^Bearer\s+(\S+)\s*$/i.exec(auth || "");
if (!m)
return null;
const t = m[1];
if (anon && t === anon)
return null;
if (/^(sb_publishable_|sb_secret_)/.test(t))
return null;
return t.split(".").length === 3 ? t : null;
}
export const ehMetadados = (caminho: string) => caminho.replace(/\/+$/, "").endsWith(META);
export const ativo = (c: any, agora = new Date()) => !!c && c.ativo === true && (!c.expira_em || new Date(c.expira_em) > agora);
const URL_SB = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY") || "";
const COLS = "id,nome,plataforma,categoria,sinal_venda,sinal_nome,conversao,payout,nome_confuso,ofertas,tipo,paises,coleta,mensal";
const CHAVE_OK = /^zs_[0-9a-f]{48}$/;
async function rest(caminho: string, init: RequestInit = {}) {
const r = await fetch(`${URL_SB}/rest/v1/${caminho}`, {
...init,
headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, "Content-Type": "application/json", ...(init.headers || {}) },
});
if (!r.ok)
throw new Error(`banco ${r.status}`);
return r.status === 204 ? null : r.json();
}
const enc = encodeURIComponent;
async function sha256(t: string) {
const b = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)));
return [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
}
async function quemE(chave: string): Promise<string | null> {
if (!CHAVE_OK.test(chave))
return null;
const h = await sha256(chave);
const ks = await rest(`chaves_ia?hash=eq.${h}&select=id,email`);
const k = ks && ks[0];
if (!k)
return null;
if (!(await clienteAtivo(k.email)))
return null;
rest(`chaves_ia?id=eq.${k.id}`, { method: "PATCH", body: JSON.stringify({ usado_em: new Date().toISOString() }) }).catch(() => { });
return k.email;
}
async function clienteAtivo(email: string) {
const cs = await rest(`clientes?email=ilike.${enc(email.replace(/[\\%_*]/g, (c: string) => "\\" + c))}&select=ativo,expira_em&limit=1`);
return ativo(cs && cs[0]);
}
const tokens = new Map<string, {
email: string | null;
ate: number;
}>();
async function quemPeloToken(token: string): Promise<string | null> {
const h = await sha256(token);
const m = tokens.get(h);
if (m && m.ate > Date.now())
return m.email;
const r = await fetch(`${URL_SB}/auth/v1/user`, { headers: { apikey: ANON || SERVICE, Authorization: `Bearer ${token}` } });
let email: string | null = null;
if (r.ok) {
const u = await r.json();
email = u && u.email && (await clienteAtivo(u.email)) ? String(u.email) : null;
}
else if (r.status !== 401 && r.status !== 403) {
throw new Error(`auth ${r.status}`);
}
else {
await r.body?.cancel();
}
if (tokens.size > 500)
tokens.clear();
tokens.set(h, { email, ate: Date.now() + 60000 });
return email;
}
async function reguaDo(email: string) {
try {
const r = await rest(`preferencias?email=eq.${enc(email.toLowerCase())}&select=regua&limit=1`);
return reguaDe(r && r[0] && r[0].regua);
}
catch {
return reguaDe(null);
}
}
let cache: {
em: number;
lista: any[];
} | null = null;
async function produtos() {
if (cache && Date.now() - cache.em < 600000)
return cache.lista;
const out: any[] = [];
for (let i = 0; i < 10; i++) {
const pg = await rest(`produtos?select=${COLS}&ativo=not.is.false&order=id`, { headers: { Range: `${i * 1000}-${i * 1000 + 999}` } });
out.push(...(pg || []));
if (!pg || pg.length < 1000)
break;
}
cache = { em: Date.now(), lista: out };
return out;
}
let comu: {
em: number;
lista: any[];
} | null = null;
async function comunidade() {
if (comu && Date.now() - comu.em < 600000)
return comu.lista;
let lista: any[] = [];
try {
lista = (await rest("rpc/resultados_comunidade", { method: "POST", body: "{}" })) || [];
}
catch (_) {
lista = [];
}
comu = { em: Date.now(), lista };
return lista;
}
async function chamar(nome: string, args: any, email: string) {
const rg = await reguaDo(email);
if (nome === "radar")
return radar(await produtos(), args || {}, rg);
if (nome === "produto") {
const alvo = String((args && args.nome) || "").trim().toLowerCase();
if (!alvo)
throw new Error("Diga o nome do produto.");
const lista = await produtos();
const p = lista.find((x) => String(x.nome).toLowerCase() === alvo) || lista.find((x) => String(x.nome).toLowerCase().includes(alvo));
if (!p)
return `Não achei "${args.nome}" no radar. Use a ferramenta radar com busca pra ver os nomes parecidos.`;
const [pal, ads, cm] = await Promise.all([
rest(`palavras?produto_id=eq.${p.id}&select=palavra,pais,volume,cpc_baixo,cpc_alto&order=volume.desc.nullslast&limit=200`),
rest(`anuncios?produto_id=eq.${p.id}&select=dominio,pais,data,titulo,descricao,posicao&order=data.desc&limit=200`),
comunidade(),
]);
return detalhe(p, pal || [], ads || [], rg, (cm || []).filter((r: any) => +r.produto_id === +p.id));
}
if (nome === "montar_campanha") {
const alvo = String((args && args.nome) || "").trim().toLowerCase();
if (!alvo)
throw new Error("Diga o nome do produto.");
const lista = await produtos();
const p = lista.find((x) => String(x.nome).toLowerCase() === alvo) || lista.find((x) => String(x.nome).toLowerCase().includes(alvo));
if (!p)
return `Não achei "${args.nome}" no radar. Use a ferramenta radar com busca pra ver os nomes parecidos.`;
const cc = args.pais ? paisDe(args.pais) : melhorTier1(p);
if (!cc || !["US", "GB", "CA", "AU", "NZ", "IE"].includes(cc))
return "Diga um país Tier 1 (Estados Unidos, Reino Unido, Canadá, Austrália, Nova Zelândia ou Irlanda): esse produto ainda não tem dado em nenhum deles.";
const pid = +p.id, rpcPid = JSON.stringify({ p_produto: pid });
const [pal, neg, pc, cm] = await Promise.all([
rest(`palavras?produto_id=eq.${pid}&pais=eq.${cc}&select=palavra,pais,volume&order=volume.desc.nullslast&limit=200`).catch(() => []),
rest("rpc/negativas_comunidade", { method: "POST", body: rpcPid }).catch(() => []),
rest("rpc/palavras_comunidade", { method: "POST", body: rpcPid }).catch(() => []),
comunidade(),
]);
return montarCampanha(p, cc, pal || [], neg || [], pc || [], cm || [], args || {});
}
if (nome === "minha_conta") {
const em = enc(email.toLowerCase()), desde = new Date(Date.now() - 15 * 864e5).toISOString().slice(0, 10);
const cols = "rel,dia,campanha,cliques,custo,conv,imp,orc,perd_orc,estado,moeda";
let rows = await rest(`gestor_dias?email=eq.${em}&rel=eq.camp&dia=gte.${desde}&select=${cols}&limit=3000`);
if (!rows || !rows.length)
rows = await rest(`gestor_dias?email=eq.${em}&rel=eq.kw&dia=gte.${desde}&select=${cols}&limit=5000`);
const desde14 = new Date(Date.now() - 14 * 864e5).toISOString();
const [acoes, vendas] = await Promise.all([
rest(`gestor_acoes?email=eq.${em}&criado_em=gte.${desde14}&select=estado&limit=500`).catch(() => []),
rest(`gestor_vendas?email=eq.${em}&criado_em=gte.${desde14}&select=estado&limit=1000`).catch(() => []),
]);
const P = await produtos(), CM = await comunidade();
const res: any = minhaConta(rows || [], P, { acoes: acoes || [], vendas: vendas || [], comu: CM });
const ids = [...new Set((res.campanhas || []).filter((c: any) => ["segurar", "subir_orcamento"].includes(c.veredito)).map((c: any) => +(produtoDaCampanha(c.campanha, P) || {}).id).filter((n: number) => Number.isFinite(n)))];
let mpDe: Record<string, any> = {};
if (ids.length) {
try {
for (const x of (await rest(`produtos?id=in.(${ids.join(",")})&select=id,mensal_paises`)) || [])
mpDe[x.id] = x.mensal_paises;
}
catch (_) {
mpDe = {};
}
}
escalarConta(res, P, CM, mpDe);
if (res.ligada) {
try {
const [ter, kw] = await Promise.all([
rest(`gestor_dias?email=eq.${em}&rel=eq.termo&dia=gte.${desde}&select=campanha,txt,corresp,cliques,custo,conv&limit=5000`),
rest(`gestor_dias?email=eq.${em}&rel=eq.kw&dia=gte.${desde}&select=txt&limit=5000`),
]);
const T = termosConta(ter || [], kw || [], P);
if (T.length)
res.termos_da_conta = { o_que_e: "Buscas reais das tuas campanhas nos últimos 15 dias. No painel do ZenSpy, a ordem do dia põe essas negativas e palavras na conta em um toque, se o Piloto estiver ligado.", produtos: T };
}
catch (_) { }
}
return res;
}
if (nome === "o_que_anunciar") {
const r = escolherAnunciar(await produtos(), await comunidade(), args || {}, rg);
const ic = r.cands.map((x: any) => +x.p.id).filter((n: number) => Number.isFinite(n));
if (ic.length) {
try {
const mps = await rest(`produtos?id=in.(${ic.join(",")})&select=id,mensal_paises`);
const mpDe: Record<string, any> = {};
for (const x of mps || [])
mpDe[x.id] = x.mensal_paises;
aplicarSazon(r, mpDe);
}
catch (_) { }
}
const cm = r.cands.filter((x: any) => sitesProdutor(x.p).length).map((x: any) => +x.p.id).filter((n: number) => Number.isFinite(n));
if (cm.length) {
try {
const ads = await rest(`anuncios?produto_id=in.(${cm.join(",")})&select=produto_id,dominio,pais,data,posicao&order=data.desc&limit=4000`);
const adsDe: Record<string, any[]> = {};
for (const x of ads || [])
(adsDe[x.produto_id] ||= []).push(x);
aplicarMarca(r, adsDe);
}
catch (_) { }
}
const ids = r.top.map((x: any) => +x.p.id).filter((n: number) => Number.isFinite(n));
const pal = ids.length ? await rest(`palavras?produto_id=in.(${ids.join(",")})&select=produto_id,palavra,pais,volume&order=volume.desc.nullslast&limit=600`) : [];
const palDe: Record<string, any[]> = {};
for (const k of pal || [])
(palDe[k.produto_id] ||= []).push(k);
let vets: any[] = [];
try {
vets = veteranosIA((await rest("rpc/veteranos_entraram", { method: "POST", body: "{}" })) || [], await produtos(), r.pais);
}
catch (_) {
vets = [];
}
return respostaAnunciar(r, palDe, args || {}, vets);
}
throw new Error(`Ferramenta desconhecida: ${nome}`);
}
const CORS = {
"Access-Control-Allow-Origin": "*",
"Access-Control-Allow-Methods": "GET, POST, OPTIONS",
"Access-Control-Allow-Headers": "content-type, accept, mcp-session-id, mcp-protocol-version, authorization",
"Access-Control-Expose-Headers": "WWW-Authenticate, Mcp-Session-Id",
};
const json = (corpo: any, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { ...CORS, "Content-Type": "application/json" } });
Deno.serve(async (req) => {
if (req.method === "OPTIONS")
return new Response(null, { status: 204, headers: CORS });
const u = new URL(req.url);
if (req.method === "GET" && ehMetadados(u.pathname))
return json(metadados(URL_SB));
if (req.method !== "POST")
return new Response("Use POST (MCP).", { status: 405, headers: { ...CORS, Allow: "GET, POST, OPTIONS" } });
const chave = u.searchParams.get("chave") || u.pathname.split("/").filter(Boolean).pop() || "";
const temChave = CHAVE_OK.test(chave);
const token = temChave ? null : tokenDe(req.headers.get("authorization"), ANON);
let email: string | null = null;
try {
email = temChave ? await quemE(chave) : token ? await quemPeloToken(token) : null;
}
catch {
return json(erroRpc(null, -32603, "Banco indisponível, tenta de novo daqui a pouco."), 503);
}
if (!email && temChave)
return json(erroRpc(null, -32001, "Chave inválida ou assinatura sem acesso. Cria uma chave nova no ZenSpy."), 401);
if (!email) {
return new Response(JSON.stringify(erroRpc(null, -32001, token
? "Login vencido ou assinatura sem acesso. Entra de novo com a conta do ZenSpy."
: "Entra com a conta do ZenSpy pra usar.")), {
status: 401,
headers: { ...CORS, "Content-Type": "application/json", "WWW-Authenticate": desafio(URL_SB, !!token) },
});
}
let msg: any;
try {
msg = await req.json();
}
catch {
return json(erroRpc(null, -32700, "JSON inválido."), 400);
}
if (Array.isArray(msg))
return json(erroRpc(null, -32600, "Mande uma mensagem por vez."), 400);
const { id, method, params } = msg || {};
if (id === undefined || id === null)
return new Response(null, { status: 202, headers: CORS });
try {
if (method === "initialize") {
const pedida = params && params.protocolVersion;
return json({ jsonrpc: "2.0", id, result: {
protocolVersion: VERSOES.includes(pedida) ? pedida : VERSOES[0],
capabilities: { tools: { listChanged: false } },
serverInfo: { name: "zenspy", title: "ZenSpy", version: "1.1.0" },
instructions: INSTRUCOES,
} });
}
if (method === "ping")
return json({ jsonrpc: "2.0", id, result: {} });
if (method === "tools/list")
return json({ jsonrpc: "2.0", id, result: { tools: FERRAMENTAS } });
if (method === "tools/call") {
try {
return json({ jsonrpc: "2.0", id, result: resultadoFerramenta(await chamar(params && params.name, params && params.arguments, email)) });
}
catch (e) {
return json({ jsonrpc: "2.0", id, result: resultadoFerramenta(String((e as Error).message || e), true) });
}
}
if (method === "resources/list")
return json({ jsonrpc: "2.0", id, result: { resources: [] } });
if (method === "prompts/list")
return json({ jsonrpc: "2.0", id, result: { prompts: [] } });
return json(erroRpc(id, -32601, `Método não suportado: ${method}`));
}
catch {
return json(erroRpc(id, -32603, "Erro interno."), 500);
}
});
