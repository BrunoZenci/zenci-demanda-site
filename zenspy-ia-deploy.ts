// zenspy-ia (nomes.ts + logica.ts + oauth.ts + index.ts do repo zenci-demanda-site, juntos num arquivo)
const ENCHE=new Set(['my','the','a','an','of','for','and','&','pro','plus','max','ultra','mini','lite','x','xl','2','3','4','one','new','original','official','by']);
const GENERICO=new Set(('heated heat vest jacket hoodie socks sock gloves glove blanket scarf hat boots shoes insoles '
+'solar power bank generator battery light lights lamp flashlight lantern camera cam drone charger fan heater cooler '
+'massager massage gun neck back knee foot feet hand shoulder brace support posture corrector pillow mattress topper '
+'cream serum oil oils drops drop gummies gummy tea coffee supplement supplements vitamin vitamins probiotic probiotics '
+'face skin body lip lips nail nails toe wrinkle anti aging acne scar stretch marks dark spot spots collagen protein powder capsules pills keto diet weight loss fat burner sleep aid hair growth teeth tooth whitening '
+'kit tool tools knife knives cleaner cleaning vacuum mop filter water air purifier humidifier dehumidifier band bands belt '
+'mask patch patches spray shampoo brush trimmer shaver razor smart watch ring wireless portable electric led bluetooth '
+'earbuds headphones speaker phone case stand holder mount glasses sunglasses lens survival food emergency garden hose '
+'grill pan pot blender juicer scale monitor tracker sensor alarm lock cable adapter translator sugar blood pressure joint '
+'joints pain relief nerve nerves eye eyes vision hearing ear brain memory focus energy testosterone booster men mens women '
+'womens kids dog dogs cat cats pet pets baby home car kitchen outdoor travel ice cold hot warm infrared red therapy device '
+'machine trainer fitness gym yoga mat bottle cup mug bag backpack wallet pen pad charging station tv antenna router '
+'signal booster security doorbell plug socket strip cord extension').split(' '));
const FAMOSOS=('optiplex inspiron latitude alienware thinkpad ideapad macbook iphone ipad airpods imac galaxy pixel kindle '
+'alexa echo roku fitbit garmin gopro xbox playstation nintendo switch dyson roomba ninja vitamix keurig nespresso peloton '
+'ozempic wegovy mounjaro zepbound saxenda viagra cialis rogaine minoxidil botox tylenol advil ibuprofen ensure centrum '
+'prevagen nutrafol olaplex cerave neutrogena nivea sonicare waterpik invisalign medicare medicaid tesla starlink '
+'chatgpt netflix spotify amazon walmart costco').split(' ');
function dist(a: string, b: string): number {
if(Math.abs(a.length-b.length)>1)return 9;
const d=Array.from({length:a.length+1},(_: unknown,i: number)=>[i,...Array(b.length).fill(0)]);
for(let j=1;j<=b.length;j++)d[0][j]=j;
for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++)
d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));
return d[a.length][b.length];
}
const pedacos=(n: unknown): string[]=>String(n||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9& ]+/g,' ').split(/\s+/).filter(Boolean);
export function riscoNome(nome: unknown): { k: "generico" | "parecido"; txt: string; com?: string } | null {
const p=pedacos(nome);if(!p.length)return null;
const forte=p.filter(x=>!ENCHE.has(x));
if(forte.length&&forte.every(x=>GENERICO.has(x)))
return{k:'generico',txt:'O nome é de categoria, não de um produto: quem busca isso quer qualquer marca, e lojas grandes disputam o clique. Não serve pra campanha no nome do produto.'};
const tentar=[...forte,p.join('')];
for(const t of tentar){
if(t.length<5)continue;
for(const f of FAMOSOS){
if(t===f||(f.length>=6&&dist(t,f)<=1))
return{k:'parecido',com:f,txt:`O nome é igual ou quase igual a “${f}”, que é outra coisa e muito mais buscada: o Google mistura as buscas e a procura medida não é só desse produto.`};
}
}
return null;
}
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
if (com.length) sc *= com.reduce((a, r) => a + r.vendas, 0) > 0 ? 1.15 : 0.9;
out.push({ p, ...l, selo, tend, queda, pay, conta, conv, com, restr, sc });
}
out.sort((a, b) => b.sc - a.sc);
return { pais: cc, top: out.slice(0, max), total: out.length, medidos, coleta };
}
export function respostaAnunciar(r: any, palDe: Record<string, any[]>, args: any) {
const orc = Math.max(1, Math.min(10000, +(args && args.verba_dia_usd) || 20));
const dias = r.coleta ? Math.max(0, Math.round((Date.now() - new Date(r.coleta + "T12:00:00Z").getTime()) / 864e5)) : null;
const escolhas = r.top.map((x: any, i: number) => {
const pais = NOME_PAIS[x.cc] || x.cc, em = EM_PAIS[x.cc] || `em ${pais}`, porque: string[] = [], atencao: string[] = [], fino: string[] = [];
const t = x.tend;
porque.push(`Procura: ${fmtN(x.vol)} buscas por mês ${em}${t && t.k === "up" && t.pct != null ? `, subindo ${fmtN(t.pct)}% em 3 meses` : t && t.k === "down" && t.pct != null ? `, mas caindo ${fmtN(Math.abs(t.pct))}% em 3 meses` : ""}.`);
porque.push(x.ads === 0
? `Espaço: nenhum anúncio encontrado na coleta ${em}. Pode ser espaço livre ou procura que ainda não vende: começa pequeno.`
: `Espaço: ${fmtN(x.per)} buscas pra cada anunciante (${x.ads} ${x.ads === 1 ? "anunciante" : "anunciantes"}).`);
if (x.conta) {
let s = `Conta do clique: com o clique a ~US$ ${usdN(x.cpc)} e a comissão de US$ ${usdN(x.pay)}, uma venda a cada ${fmtN(x.conta.cliques)} cliques já empata (conversão de ${pctN(x.conta.empate)}%).`;
if (x.conv) s += ` A ${x.conv.plataforma || "rede"} publica conversão de ${pctN(x.conv.pct)}%${x.conv.pct >= x.conta.empate ? ", acima do empate" : ", abaixo do empate"}.`;
(x.conv && x.conv.pct < x.conta.empate ? atencao : porque).push(s);
}
if (x.com.length) {
const cl = x.com.reduce((a: number, c: any) => a + c.cliques, 0), v = x.com.reduce((a: number, c: any) => a + c.vendas, 0);
(v ? porque : atencao).push(`Resultado dos assinantes: ${x.com[0].assinantes}+ assinantes somaram ${fmtN(cl)} cliques e ${fmtN(v)} ${v === 1 ? "venda" : "vendas"} (soma anônima).`);
}
if (x.queda) atencao.push("A procura vem caindo: teste curto, sem esticar a verba.");
if (x.restr) atencao.push("A rede tem regras de anúncio pra essa oferta: ler antes de subir.");
if (x.vol < 1000) fino.push("procura pequena (menos de mil buscas por mês)");
if (!(x.cpc > 0)) fino.push("CPC ainda não medido nesse país");
if (!(x.pay > 0)) fino.push("comissão não informada pela rede");
if (!t) fino.push("sem histórico de procura mês a mês");
if (!x.conv && !x.com.length) fino.push("sem conversão publicada nem resultado de assinantes");
const meta = x.pay > 0 ? Math.round(x.pay * CPA_PCT) : null;
const teto = x.cpc > 0 ? r2(x.cpc * 1.2) : null;
const semana = r2(orc * DIAS_TESTE);
const kws = palavrasPlano(x.p.nome, palDe[x.p.id] || [], x.cc, x.p.tipo);
return {
ordem: i + 1, produto: x.p.nome, plataforma: x.p.plataforma, nicho: x.p.categoria || null, pais, selo: x.selo,
comissao_usd: x.pay || null, por_que: porque, atencao, dado_fino: fino,
plano: {
pais: `${pais}, só ele na campanha`, palavras: kws,
lance: teto ? `Maximizar cliques com limite de CPC de US$ ${usdN(teto)} até a primeira venda; depois, CPA desejado${meta ? ` de US$ ${meta} (60% da comissão)` : ""}.`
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
vazio: escolhas.length ? null : r.pais ? `Nenhum produto com espaço pra anunciar em ${NOME_PAIS[r.pais]} nesta coleta. Tente sem país.` : "Nenhum produto com espaço pra anunciar nesta coleta.",
aviso: '"Mais chance" não é venda garantida: é a leitura dos dados de fora (busca, anúncios, rede) e do resultado anônimo dos assinantes. O que decide é o teste, com a régua de pausa. Anúncio sem promessa de cura ou de resultado, dentro das regras do Google. O painel mostra também concorrência entrando e mudança na página do produtor.',
};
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
];
export const INSTRUCOES = "ZenSpy é o radar de produtos de afiliado pra Google Ads (fundo de funil, palavras com o nome do produto + review). Use 'o_que_anunciar' quando pedirem o que anunciar ou testar agora, 'radar' pra achar produtos e 'produto' pro dossiê completo. Os dados são da última coleta do robô; diga a data da coleta quando citar números. Não prometa resultado nem cura; o selo e a escolha são sinal de mais chance, não garantia de venda.";
export function erroRpc(id: any, code: number, message: string) {
return { jsonrpc: "2.0", id: id ?? null, error: { code, message } };
}
export function resultadoFerramenta(dados: any, erro = false) {
const texto = typeof dados === "string" ? dados : JSON.stringify(dados);
const r: any = { content: [{ type: "text", text: texto }], isError: erro };
if (!erro && dados && typeof dados === "object") r.structuredContent = dados;
return r;
}
export const META = "/.well-known/oauth-protected-resource";
export const recurso = (sbUrl: string) => `${sbUrl.replace(new RegExp("/+$"), "")}/functions/v1/zenspy-ia`;
export function metadados(sbUrl: string) {
const base = sbUrl.replace(new RegExp("/+$"), "");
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
if (!m) return null;
const t = m[1];
if (anon && t === anon) return null;
if (/^(sb_publishable_|sb_secret_)/.test(t)) return null;
return t.split(".").length === 3 ? t : null;
}
export const ehMetadados = (caminho: string) => caminho.replace(new RegExp("/+$"), "").endsWith(META);
export const ativo = (c: any, agora = new Date()) =>
!!c && c.ativo === true && (!c.expira_em || new Date(c.expira_em) > agora);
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
if (!r.ok) throw new Error(`banco ${r.status}`);
return r.status === 204 ? null : r.json();
}
const enc = encodeURIComponent;
async function sha256(t: string) {
const b = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)));
return [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
}
async function quemE(chave: string): Promise<string | null> {
if (!CHAVE_OK.test(chave)) return null;
const h = await sha256(chave);
const ks = await rest(`chaves_ia?hash=eq.${h}&select=id,email`);
const k = ks && ks[0];
if (!k) return null;
if (!(await clienteAtivo(k.email))) return null;
rest(`chaves_ia?id=eq.${k.id}`, { method: "PATCH", body: JSON.stringify({ usado_em: new Date().toISOString() }) }).catch(() => {});
return k.email;
}
async function clienteAtivo(email: string) {
const cs = await rest(`clientes?email=ilike.${enc(email.split("").map((c: string) => "%_*".includes(c) || c.charCodeAt(0) === 92 ? String.fromCharCode(92) + c : c).join(""))}&select=ativo,expira_em&limit=1`);
return ativo(cs && cs[0]);
}
const tokens = new Map<string, { email: string | null; ate: number }>();
async function quemPeloToken(token: string): Promise<string | null> {
const h = await sha256(token);
const m = tokens.get(h);
if (m && m.ate > Date.now()) return m.email;
const r = await fetch(`${URL_SB}/auth/v1/user`, { headers: { apikey: ANON || SERVICE, Authorization: `Bearer ${token}` } });
let email: string | null = null;
if (r.ok) {
const u = await r.json();
email = u && u.email && (await clienteAtivo(u.email)) ? String(u.email) : null;
} else if (r.status !== 401 && r.status !== 403) {
throw new Error(`auth ${r.status}`);
} else { await r.body?.cancel(); }
if (tokens.size > 500) tokens.clear();
tokens.set(h, { email, ate: Date.now() + 60_000 });
return email;
}
async function reguaDo(email: string) {
try {
const r = await rest(`preferencias?email=eq.${enc(email.toLowerCase())}&select=regua&limit=1`);
return reguaDe(r && r[0] && r[0].regua);
} catch { return reguaDe(null); }
}
let cache: { em: number; lista: any[] } | null = null; // a coleta muda 1x por semana; 10 min de cache basta
async function produtos() {
if (cache && Date.now() - cache.em < 600_000) return cache.lista;
const out: any[] = [];
for (let i = 0; i < 10; i++) {
const pg = await rest(`produtos?select=${COLS}&ativo=not.is.false&order=id`, { headers: { Range: `${i * 1000}-${i * 1000 + 999}` } });
out.push(...(pg || []));
if (!pg || pg.length < 1000) break;
}
cache = { em: Date.now(), lista: out };
return out;
}
let comu: { em: number; lista: any[] } | null = null;
async function comunidade() {
if (comu && Date.now() - comu.em < 600_000) return comu.lista;
let lista: any[] = [];
try { lista = (await rest("rpc/resultados_comunidade", { method: "POST", body: "{}" })) || []; } catch (_) { lista = []; }   // sem o SQL: fica vazio
comu = { em: Date.now(), lista };
return lista;
}
async function chamar(nome: string, args: any, email: string) {
const rg = await reguaDo(email);
if (nome === "radar") return radar(await produtos(), args || {}, rg);
if (nome === "produto") {
const alvo = String((args && args.nome) || "").trim().toLowerCase();
if (!alvo) throw new Error("Diga o nome do produto.");
const lista = await produtos();
const p = lista.find((x) => String(x.nome).toLowerCase() === alvo) || lista.find((x) => String(x.nome).toLowerCase().includes(alvo));
if (!p) return `Não achei "${args.nome}" no radar. Use a ferramenta radar com busca pra ver os nomes parecidos.`;
const [pal, ads, cm] = await Promise.all([
rest(`palavras?produto_id=eq.${p.id}&select=palavra,pais,volume,cpc_baixo,cpc_alto&order=volume.desc.nullslast&limit=200`),
rest(`anuncios?produto_id=eq.${p.id}&select=dominio,pais,data,titulo,descricao,posicao&order=data.desc&limit=60`),
comunidade(),
]);
return detalhe(p, pal || [], ads || [], rg, (cm || []).filter((r: any) => +r.produto_id === +p.id));
}
if (nome === "o_que_anunciar") {
const r = escolherAnunciar(await produtos(), await comunidade(), args || {}, rg);
const ids = r.top.map((x: any) => +x.p.id).filter((n: number) => Number.isFinite(n));
const pal = ids.length ? await rest(`palavras?produto_id=in.(${ids.join(",")})&select=produto_id,palavra,pais,volume&order=volume.desc.nullslast&limit=600`) : [];
const palDe: Record<string, any[]> = {};
for (const k of pal || []) (palDe[k.produto_id] ||= []).push(k);
return respostaAnunciar(r, palDe, args || {});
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
if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
const u = new URL(req.url);
if (req.method === "GET" && ehMetadados(u.pathname)) return json(metadados(URL_SB)); // RFC 9728
if (req.method !== "POST") return new Response("Use POST (MCP).", { status: 405, headers: { ...CORS, Allow: "GET, POST, OPTIONS" } });
const chave = u.searchParams.get("chave") || u.pathname.split("/").filter(Boolean).pop() || "";
const temChave = CHAVE_OK.test(chave);
const token = temChave ? null : tokenDe(req.headers.get("authorization"), ANON);
let email: string | null = null;
try { email = temChave ? await quemE(chave) : token ? await quemPeloToken(token) : null; }
catch { return json(erroRpc(null, -32603, "Banco indisponível, tenta de novo daqui a pouco."), 503); }
if (!email && temChave) return json(erroRpc(null, -32001, "Chave inválida ou assinatura sem acesso. Cria uma chave nova no ZenSpy."), 401);
if (!email) {
return new Response(JSON.stringify(erroRpc(null, -32001, token
? "Login vencido ou assinatura sem acesso. Entra de novo com a conta do ZenSpy."
: "Entra com a conta do ZenSpy pra usar.")), {
status: 401,
headers: { ...CORS, "Content-Type": "application/json", "WWW-Authenticate": desafio(URL_SB, !!token) },
});
}
let msg: any;
try { msg = await req.json(); } catch { return json(erroRpc(null, -32700, "JSON inválido."), 400); }
if (Array.isArray(msg)) return json(erroRpc(null, -32600, "Mande uma mensagem por vez."), 400);
const { id, method, params } = msg || {};
if (id === undefined || id === null) return new Response(null, { status: 202, headers: CORS }); // notificacao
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
if (method === "ping") return json({ jsonrpc: "2.0", id, result: {} });
if (method === "tools/list") return json({ jsonrpc: "2.0", id, result: { tools: FERRAMENTAS } });
if (method === "tools/call") {
try {
return json({ jsonrpc: "2.0", id, result: resultadoFerramenta(await chamar(params && params.name, params && params.arguments, email)) });
} catch (e) {
return json({ jsonrpc: "2.0", id, result: resultadoFerramenta(String((e as Error).message || e), true) });
}
}
if (method === "resources/list") return json({ jsonrpc: "2.0", id, result: { resources: [] } });
if (method === "prompts/list") return json({ jsonrpc: "2.0", id, result: { prompts: [] } });
return json(erroRpc(id, -32601, `Método não suportado: ${method}`));
} catch {
return json(erroRpc(id, -32603, "Erro interno."), 500);
}
});
