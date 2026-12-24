export const MAX_LINHAS = 5000;
export const MAX_CAMP = 1000;
const DIA = /^\d{4}-\d{2}-\d{2}$/;
const limpa = (s: unknown, max: number) => String(s ?? "").replace(/[\u0000-\u001f<>]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
const num = (v: unknown) => { const x = Number(v); return Number.isFinite(x) && x >= 0 ? x : 0; };
const frac = (v: unknown) => { if (v === null || v === undefined || v === "")
return null; const x = Number(v); return Number.isFinite(x) && x >= 0 && x <= 1 ? Math.round(x * 10000) / 10000 : null; };
const faixa = (hoje: Date) => [new Date(hoje.getTime() - 60 * 864e5).toISOString().slice(0, 10), new Date(hoje.getTime() + 864e5).toISOString().slice(0, 10)];
export function linhas(rel: "kw" | "termo", L: unknown, email: string, moeda: string, hoje = new Date(), em = hoje.toISOString()) {
if (!Array.isArray(L))
return [];
const [min, max] = faixa(hoje);
const M = new Map<string, any>();
for (const r of L.slice(0, MAX_LINHAS)) {
if (!Array.isArray(r))
continue;
const dia = String(r[0] || "");
if (!DIA.test(dia) || dia < min || dia > max)
continue;
const txt = limpa(r[2], 200).toLowerCase();
if (!txt)
continue;
const o = { email, rel, dia, campanha: limpa(r[1], 255), txt, corresp: limpa(r[3], 30), cliques: Math.round(num(r[4])), custo: Math.round(num(r[5]) * 100) / 100, conv: Math.round(num(r[6]) * 100) / 100, imp: Math.round(num(r[7])), moeda, em };
const k = [o.dia, o.campanha, o.txt, o.corresp].join("|");
const a = M.get(k);
if (a) {
a.cliques += o.cliques;
a.custo = Math.round((a.custo + o.custo) * 100) / 100;
a.conv += o.conv;
a.imp += o.imp;
}
else
M.set(k, o);
}
return [...M.values()];
}
export function campanhas(L: unknown, email: string, moeda: string, hoje = new Date(), em = hoje.toISOString()) {
if (!Array.isArray(L))
return [];
const [min, max] = faixa(hoje);
const M = new Map<string, any>();
for (const r of L.slice(0, MAX_CAMP)) {
if (!Array.isArray(r))
continue;
const dia = String(r[0] || "");
if (!DIA.test(dia) || dia < min || dia > max)
continue;
const campanha = limpa(r[1], 255);
if (!campanha)
continue;
const o = { email, rel: "camp", dia, campanha, txt: "campanha", corresp: "", estado: limpa(r[2], 20).toUpperCase().replace(/[^A-Z_]/g, ""),
orc: Math.round(num(r[3]) * 100) / 100, cliques: Math.round(num(r[4])), custo: Math.round(num(r[5]) * 100) / 100, conv: Math.round(num(r[6]) * 100) / 100, imp: Math.round(num(r[7])),
parc: frac(r[8]), perd_orc: frac(r[9]), perd_rank: frac(r[10]), moeda, em };
M.set(dia + "|" + campanha, o);
}
return [...M.values()];
}
export function envio(email: string, moeda: string, versao: unknown, total: number, hoje = new Date(), em = hoje.toISOString()) {
return { email, rel: "env", dia: hoje.toISOString().slice(0, 10), campanha: "", txt: "script", corresp: limpa(versao, 30) || "v1", cliques: Math.max(0, Math.round(total)), custo: 0, conv: 0, imp: 0, moeda, em };
}
export const moedaOk = (m: unknown) => (/^[A-Z]{3}$/.test(String(m || "")) ? String(m) : "");
export const MAX_ACOES = 20;
const TIPOS = new Set(["pausar_camp", "pausar_kw", "negativa", "lance", "orcamento", "negativa_frase", "desfazer", "palavra", "titulo", "recurso"]);
export function tiposFora(frase: boolean, desf: boolean, pal: boolean, tit = false, rec = false) {
const fora = [...(frase ? [] : ["negativa_frase"]), ...(desf ? [] : ["desfazer"]), ...(pal ? [] : ["palavra"]), ...(tit ? [] : ["titulo"]), ...(rec ? [] : ["recurso"])];
return fora.length ? `&tipo=not.in.(${fora.join(",")})` : "";
}
const palavraOk = (s: string) => s.length <= 80 && s.split(" ").length <= 10 && !/["'\[\]\\+]/.test(s);
export const MAX_TROCA_TIT = 3;
export function trocaOk(s: string) {
const m = /^(\d{1,20})\|([HD])\|([^|]{1,90})\|([^|]{1,90})$/.exec(s);
if (!m)
return false;
const max = m[2] === "H" ? 30 : 90, de = m[3].trim(), para = m[4].trim();
return de.length > 0 && para.length > 0 && de.length <= max && para.length <= max && de.toLowerCase() !== para.toLowerCase() && !/[!]{2,}|[<>{}]/.test(para);
}
export const MAX_FRASES_REC = 6;
export const fraseRecOk = (s: string) => /^CO\|[^|<>{}]{1,25}$/.test(s) && s.slice(3).trim().length > 0 && !/[!]{2,}/.test(s);
export const precoRecOk = (s: string) => {
const m = /^PR\|([A-Za-z0-9 -]{1,25})\|([A-Za-z0-9 -]{1,25})\|([0-9]{1,4}(?:\.[0-9]{1,2})?)$/.exec(s);
return !!m && m[1].trim().length > 0 && m[2].trim().length > 0 && Number(m[3]) >= 1;
};
export const recursoOk = (it: string[]) => it.every(fraseRecOk) || (it.length >= 3 && it.every(precoRecOk));
const lista = (v: unknown, max: number) => (Array.isArray(v) ? v : []).map((x) => limpa(x, 200)).filter(Boolean).slice(0, max);
export function paraScript(r: any, geo = false, hor = false, aim = false) {
if (!r || !TIPOS.has(r.tipo) || !Number.isInteger(Number(r.id)))
return null;
const campanhas = lista(r.campanhas, 20);
if (!campanhas.length)
return null;
const itens = r.tipo === "titulo" || r.tipo === "recurso" ? lista(r.itens, 20) : lista(r.itens, 20).map((s) => s.toLowerCase());
if (["pausar_kw", "negativa", "lance", "negativa_frase", "desfazer", "palavra", "titulo", "recurso"].includes(r.tipo) && !itens.length)
return null;
if (r.tipo === "recurso" && (campanhas.length !== 1 || itens.length > MAX_FRASES_REC || !recursoOk(itens)))
return null;
if (r.tipo === "titulo" && (campanhas.length !== 1 || itens.length > MAX_TROCA_TIT || !itens.every(trocaOk)))
return null;
if (r.tipo === "palavra" && (itens.length > 10 || !itens.every(palavraOk)))
return null;
if (r.tipo === "desfazer" && (campanhas.length !== 1 || !itens.every((s) => ["parceiros", "display", "palavras", "presenca", "sem_celular", "sem_pc", "sem_tablet", "sem_aimax", ...ITENS_HOR].includes(s))))
return null;
if (r.tipo === "desfazer" && itens.includes("sem_aimax") && (!aim || itens.length !== 1))
return null;
if (r.tipo === "desfazer" && itens.some((s) => s === "presenca" || s.startsWith("sem_")) && !geo)
return null;
if (r.tipo === "desfazer" && itens.some((s) => ITENS_HOR.includes(s)) && !hor)
return null;
const pct = r.pct === null || r.pct === undefined ? null : Number(r.pct);
if (r.tipo === "orcamento" && !(pct! > 0 && pct! <= 0.2 && Number(r.de) > 0))
return null;
if (r.tipo === "lance" && !(Number.isFinite(pct) && pct! >= -0.5 && pct! <= 0.2 && pct !== 0))
return null;
return { id: Number(r.id), tipo: r.tipo, campanhas, itens, pct, de: r.de === null || r.de === undefined ? null : Number(r.de) };
}
export function resultados(L: unknown) {
if (!Array.isArray(L))
return [];
const vistos = new Set<number>(), out: {
id: number;
estado: string;
resposta: string;
}[] = [];
for (const r of L.slice(0, MAX_ACOES * 3)) {
const id = Number(r && r.id);
if (!Number.isInteger(id) || id <= 0 || vistos.has(id))
continue;
vistos.add(id);
out.push({ id, estado: r.ok === true ? "aplicada" : "falhou", resposta: limpa(r.msg, 300) });
}
return out;
}
export const MAX_NOVAS = 3;
export const GEO_OK = new Set(["US", "GB", "CA", "AU", "NZ", "IE"]);
export const LINGUA_OK = new Set(["en", "de", "fr", "es", "it", "pt"]);
const URL_OK = /^https:\/\/[^\s/<>"]+\.[^\s<>"]+$/i;
const host = (u: string) => { try {
return new URL(u).host.toLowerCase();
}
catch {
return "";
} };
const textos = (v: unknown, max: number, n: number) => [...new Set((Array.isArray(v) ? v : []).map((x) => limpa(x, 400)).filter((x) => x && x.length <= max))].slice(0, n);
export function paraCampanha(r: any) {
const p = r && r.plano;
if (!r || !Number.isInteger(Number(r.id)) || !p || typeof p !== "object" || Array.isArray(p))
return null;
const nome = limpa(p.nome, 120), grupo = limpa(p.grupo, 120);
const pais = String(p.pais || ""), idioma = String(p.idioma || ""), moeda = moedaOk(p.moeda);
const orc = Math.round(Number(p.orc) * 100) / 100, cpc = Math.round(Number(p.cpc) * 100) / 100;
const url = String(p.url || "").trim();
if (!nome || !grupo || !GEO_OK.has(pais) || !LINGUA_OK.has(idioma) || !moeda)
return null;
if (!(orc > 0 && orc <= 100000 && cpc > 0 && cpc <= orc))
return null;
if (url.length > 2048 || !URL_OK.test(url))
return null;
const kws: {
t: string;
m: string;
}[] = [], vistos = new Set<string>();
for (const k of (Array.isArray(p.kws) ? p.kws : []).slice(0, 200)) {
const t = limpa(k && k.t, 80).toLowerCase().replace(/[\[\]"+]/g, " ").replace(/\s+/g, " ").trim(), m = String(k && k.m);
if (!t || !["EXACT", "PHRASE"].includes(m) || vistos.has(t + m))
continue;
vistos.add(t + m);
kws.push({ t, m });
if (kws.length >= 160)
break;
}
const tit = textos(p.tit, 30, 15), des = textos(p.des, 90, 4);
if (!kws.length || tit.length < 3 || des.length < 2)
return null;
const h = host(url);
const sl = (Array.isArray(p.sl) ? p.sl : []).slice(0, 8).map((s: any) => ({ t: limpa(s && s.t, 25), d1: limpa(s && s.d1, 35), d2: limpa(s && s.d2, 35), u: String(s && s.u || "").trim() }))
.filter((s: any) => s.t && s.u.length <= 2048 && URL_OK.test(s.u) && host(s.u) === h);
return {
id: Number(r.id),
plano: { nome, grupo, pais, idioma, moeda, orc, cpc, url, path1: limpa(p.path1, 15).replace(/[^\p{L}\p{N}-]/gu, ""), kws,
negs: textos(p.negs, 80, 200).map((x) => x.toLowerCase()), tit, fixa: p.fixa === true, des, sl, co: textos(p.co, 25, 10) },
};
}
export const MAX_VENDAS = 1000;
export const NOME_CONV = "ZenSpy - Compra";
export const GCLID = /^[A-Za-z0-9_-]{20,256}$/;
const REEMB = /refund|chargeback|reembols|estorn|cancel|rfnd|cgbk|void|revers/i;
const z2 = (n: number) => String(n).padStart(2, "0");
export function horaUtc(ms: number) {
const d = new Date(ms);
return `${d.getUTCFullYear()}-${z2(d.getUTCMonth() + 1)}-${z2(d.getUTCDate())} ${z2(d.getUTCHours())}:${z2(d.getUTCMinutes())}:${z2(d.getUTCSeconds())}`;
}
const valorOk = (v: unknown) => {
if (v === null || v === undefined || v === "")
return null;
const x = Math.round(Number(v) * 100) / 100;
return Number.isFinite(x) && x >= 0 && x <= 100000 ? x : undefined;
};
export function paraVenda(r: any, agora = Date.now()) {
if (!r || !Number.isInteger(Number(r.id)))
return null;
const c = String(r.clique || ""), ms = Date.parse(String(r.hora || "")), m = moedaOk(r.moeda), v = valorOk(r.valor);
if (!GCLID.test(c) || !Number.isFinite(ms) || !m || v === undefined)
return null;
if (ms < agora - 89 * 864e5 || ms > agora + 864e5)
return null;
return { id: Number(r.id), c, t: horaUtc(Math.min(ms, agora)), v, m };
}
export function daPostback(q: URLSearchParams, agora = Date.now()) {
const pega = (...k: string[]) => { for (const x of k) {
const v = q.get(x);
if (v !== null && v.trim() !== "" && !/^\{.*\}$/.test(v.trim()))
return v.trim();
} return ""; };
const tipo = pega("tipo", "type", "status");
if (tipo && REEMB.test(tipo))
return daReembolso(pega, agora);
const clique = pega("clique", "gclid", "subid", "sub1");
if (!GCLID.test(clique))
return { erro: "Sem o clique do anúncio (gclid) no postback. Confere o campo da rede." };
const bruto = pega("valor", "payout", "commission", "amount");
const num = bruto ? Number(bruto.replace(/[^\d.,-]/g, "").replace(/,(?=\d{3}\b)/g, "").replace(",", ".")) : NaN;
if (Number.isFinite(num) && num < 0)
return daReembolso(pega, agora);
const valor = bruto ? valorOk(num) : null;
if (valor === undefined)
return { erro: "Valor da comissão fora do normal." };
const hs = pega("hora", "time");
let ms = hs ? (/^\d{10}$/.test(hs) ? Number(hs) * 1e3 : Date.parse(hs)) : agora;
if (!Number.isFinite(ms) || ms > agora + 864e5 || ms < agora - 89 * 864e5)
ms = agora;
return { linha: { clique, hora: new Date(ms).toISOString(), valor, moeda: moedaOk(pega("moeda", "currency").toUpperCase()) || "USD", pedido: limpa(pega("pedido", "order", "orderid", "transaction"), 100), origem: "postback" } };
}
export const MAX_FREIOS = 20;
const DATA = /^\d{4}-\d{2}-\d{2}$/;
export function paraFreio(r: any, moeda = "") {
if (!r || !Number.isInteger(Number(r.id)) || r.estado !== "armado")
return null;
const campanhas = lista(r.campanhas, 20);
const limite = Math.round(Number(r.limite) * 100) / 100, comissao = Math.round(Number(r.comissao) * 100) / 100;
const desde = String(r.desde || "").slice(0, 10);
if (!campanhas.length || !(limite > 0 && limite <= 1e6) || !(comissao >= 0 && comissao <= 1e6) || !DATA.test(desde))
return null;
if (moeda && moedaOk(r.moeda) !== moeda)
return null;
return { id: Number(r.id), campanhas, limite, comissao, desde };
}
export function resultadosFreio(L: unknown) {
if (!Array.isArray(L))
return [];
const vistos = new Set<number>(), out: {
id: number;
perda: number | null;
disparou: boolean;
resposta: string;
}[] = [];
for (const r of L.slice(0, MAX_FREIOS * 3)) {
const id = Number(r && r.id);
if (!Number.isInteger(id) || id <= 0 || vistos.has(id))
continue;
vistos.add(id);
const p = r.perda === null || r.perda === undefined || r.perda === "" ? NaN : Math.round(Number(r.perda) * 100) / 100;
out.push({ id, perda: Number.isFinite(p) && Math.abs(p) <= 1e9 ? p : null, disparou: r.disparou === true, resposta: limpa(r.msg, 300) });
}
return out;
}
export const COMPLETO_H = 20;
export function precisaCompleto(ultimoEm: unknown, agora = Date.now()) {
const t = Date.parse(String(ultimoEm || ""));
return !Number.isFinite(t) || agora - t >= COMPLETO_H * 36e5;
}
export const MAX_POL = 200;
const APROV = new Set(["DISAPPROVED", "APPROVED_LIMITED", "AREA_OF_INTEREST_ONLY"]);
const TOPICO = /^[A-Z0-9_]{1,60}$/;
export function politicas(L: unknown, email: string, moeda: string, hoje = new Date(), em = hoje.toISOString()) {
if (!Array.isArray(L))
return null;
const dia = hoje.toISOString().slice(0, 10), M = new Map<string, any>();
for (const r of L.slice(0, MAX_POL)) {
if (!Array.isArray(r))
continue;
const campanha = limpa(r[0], 255), st = String(r[1] || "").toUpperCase();
if (!campanha || !APROV.has(st))
continue;
const T = [...new Set((Array.isArray(r[2]) ? r[2] : []).map((x: unknown) => String(x || "").toUpperCase()).filter((x: string) => TOPICO.test(x)))].sort();
let txt = "";
for (const t of T) {
const n = txt ? txt + "," + t : t;
if (n.length > 200)
break;
txt = n;
}
txt = txt || "SEM_MOTIVO";
const k = campanha + "|" + st + "|" + txt, a = M.get(k);
if (a)
a.cliques++;
else
M.set(k, { email, rel: "pol", dia, campanha, txt, corresp: st, cliques: 1, custo: 0, conv: 0, imp: 0, moeda, em });
}
return [...M.values()];
}
export const assinaturaPol = (L: any[]) => (L || []).map((r) => [r.campanha, r.corresp, r.txt, +r.cliques || 0].join("|")).sort().join("\n");
export const MAX_MUD = 100;
const QUEM: Record<string, string> = { GOOGLE_ADS_RECOMMENDATIONS_SUBSCRIPTION: "auto", GOOGLE_ADS_RECOMMENDATIONS: "rec", GOOGLE_ADS_AUTOMATED_RULE: "regra", INTERNAL_TOOL: "google" };
const RECURSO = /^[A-Z_]{1,40}$/, OPER = /^(CREATE|UPDATE|REMOVE)$/, CAMPO = /^[a-z0-9_.]{1,80}$/;
export function mudancas(L: unknown, email: string, moeda: string, hoje = new Date(), em = hoje.toISOString()) {
if (!Array.isArray(L))
return null;
const min = new Date(hoje.getTime() - 31 * 864e5).toISOString().slice(0, 10), max = new Date(hoje.getTime() + 864e5).toISOString().slice(0, 10);
const M = new Map<string, any>();
for (const r of L.slice(0, MAX_MUD)) {
if (!Array.isArray(r))
continue;
const dia = String(r[0] || "").slice(0, 10), quem = QUEM[String(r[1] || "")], rec = String(r[2] || "").toUpperCase(), op = String(r[3] || "").toUpperCase();
if (!/^\d{4}-\d{2}-\d{2}$/.test(dia) || dia < min || dia > max || !quem || !RECURSO.test(rec) || !OPER.test(op))
continue;
const campanha = limpa(r[4], 255) || "";
const C = [...new Set((Array.isArray(r[5]) ? r[5] : []).map((x: unknown) => String(x || "").trim()).filter((x: string) => CAMPO.test(x)))].sort();
let txt = rec + "|" + op + "|";
for (const c of C) {
const n = txt.endsWith("|") ? txt + c : txt + "," + c;
if (n.length > 200)
break;
txt = n;
}
const k = dia + "|" + campanha + "|" + quem + "|" + txt, a = M.get(k);
if (a)
a.cliques++;
else
M.set(k, { email, rel: "mud", dia, campanha, txt, corresp: quem, cliques: 1, custo: 0, conv: 0, imp: 0, moeda, em });
}
return [...M.values()];
}
export const assinaturaMud = (L: any[]) => (L || []).map((r) => [r.dia, r.campanha, r.corresp, r.txt, +r.cliques || 0].join("|")).sort().join("\n");
export const MAX_GEO = 30;
const TIPO_GEO = new Set(["PRESENCE_OR_INTEREST", "PRESENCE", "SEARCH_INTEREST", "UNSPECIFIED", "UNKNOWN", ""]);
const numGeo = (x: unknown, max: number) => { const v = Number(x); return Number.isFinite(v) && v >= 0 ? Math.min(v, max) : null; };
export function foraPais(L: unknown, email: string, moeda: string, hoje = new Date(), em = hoje.toISOString()) {
if (!Array.isArray(L))
return null;
const dia = hoje.toISOString().slice(0, 10), M = new Map<string, any>();
for (const r of L.slice(0, MAX_GEO)) {
if (!Array.isArray(r))
continue;
const campanha = limpa(r[0], 255), tipo = String(r[1] || "").toUpperCase();
if (!campanha || !TIPO_GEO.has(tipo) || M.has(campanha))
continue;
const cf = numGeo(r[2], 1e9), kf = numGeo(r[3], 1e8), vf = numGeo(r[4], 1e7), ct = numGeo(r[5], 1e9), kt = numGeo(r[6], 1e8), vt = numGeo(r[7], 1e7);
if (cf === null || kf === null || vf === null || ct === null || kt === null || vt === null || cf > ct + 0.01 || kf > kt)
continue;
const L2 = (txt: string, custo: number, cliques: number, conv: number) => ({ email, rel: "geo", dia, campanha, txt, corresp: tipo, cliques: Math.round(cliques), custo: Math.round(custo * 100) / 100, conv: Math.round(conv * 100) / 100, imp: 0, moeda, em });
M.set(campanha, [L2("fora", cf, kf, vf), L2("tudo", ct, kt, vt)]);
}
return [...M.values()].flat();
}
export const MAX_DEV = 90;
export function aparelhos(L: unknown, email: string, moeda: string, hoje = new Date(), em = hoje.toISOString()) {
if (!Array.isArray(L))
return null;
const dia = hoje.toISOString().slice(0, 10), M = new Map<string, any>();
for (const r of L.slice(0, MAX_DEV)) {
if (!Array.isArray(r))
continue;
const campanha = limpa(r[0], 255), dev = String(r[1] || "").toUpperCase();
if (!campanha || !/^(MOBILE|DESKTOP|TABLET)$/.test(dev) || M.has(campanha + "|" + dev))
continue;
const custo = numGeo(r[2], 1e9), cliques = numGeo(r[3], 1e8), conv = numGeo(r[4], 1e7);
if (custo === null || cliques === null || conv === null)
continue;
M.set(campanha + "|" + dev, { email, rel: "dev", dia, campanha, txt: dev, corresp: "", cliques: Math.round(cliques), custo: Math.round(custo * 100) / 100, conv: Math.round(conv * 100) / 100, imp: 0, moeda, em });
}
return [...M.values()];
}
export const MAX_VAL = 60;
export function valores(L: unknown, email: string, moeda: string, hoje = new Date(), em = hoje.toISOString()) {
if (!Array.isArray(L))
return null;
const dia = hoje.toISOString().slice(0, 10), M = new Map<string, any>();
for (const r of L.slice(0, MAX_VAL)) {
if (!Array.isArray(r))
continue;
const campanha = limpa(r[0], 255);
if (!campanha || M.has(campanha))
continue;
const conv = numGeo(r[1], 1e7), valor = numGeo(r[2], 1e9);
if (conv === null || valor === null || !(conv > 0))
continue;
M.set(campanha, { email, rel: "val", dia, campanha, txt: "compra", corresp: "", cliques: 0, custo: Math.round(valor * 100) / 100, conv: Math.round(conv * 100) / 100, imp: 0, moeda, em });
}
return [...M.values()];
}
export const MAX_NEG = 1200;
export function negativasDe(L: unknown, email: string, moeda: string, hoje = new Date(), em = hoje.toISOString()) {
if (!Array.isArray(L))
return null;
const dia = hoje.toISOString().slice(0, 10), M = new Map<string, any>();
for (const r of L.slice(0, MAX_NEG)) {
if (!Array.isArray(r))
continue;
const campanha = limpa(r[0], 255), txt = limpa(r[1], 80).toLowerCase(), mt = String(r[2] || "").toUpperCase(), nv = r[3] === "L" ? "L" : "C";
const t = mt === "EXACT" ? "E" : mt === "PHRASE" ? "P" : mt === "BROAD" ? "B" : "";
if (!campanha || !txt || !t)
continue;
const corresp = `${t}|${nv}`, k = `${campanha}|${txt}|${corresp}`;
if (M.has(k))
continue;
M.set(k, { email, rel: "neg", dia, campanha, txt, corresp, cliques: 0, custo: 0, conv: 0, imp: 0, moeda, em });
}
return [...M.values()];
}
export const MAX_REC = 201;
export function extensoesDe(L: unknown, email: string, moeda: string, hoje = new Date(), em = hoje.toISOString()) {
if (!Array.isArray(L))
return null;
const dia = hoje.toISOString().slice(0, 10), out: any[] = [], vis = new Set<string>();
const n = (x: unknown) => Math.max(0, Math.min(999, Math.floor(Number(x) || 0)));
for (const r of L.slice(0, MAX_REC)) {
if (!Array.isArray(r))
continue;
const campanha = limpa(r[0], 255);
if (!campanha || vis.has(campanha))
continue;
vis.add(campanha);
const corresp = campanha === "__conta" ? "A" : "C";
["sl", "co", "sn", "pr"].forEach((txt, i) => out.push({ email, rel: "rec", dia, campanha, txt, corresp, cliques: 0, custo: 0, conv: 0, imp: n(r[i + 1]), moeda, em }));
}
return out;
}
export const MAX_HOR = 120;
export const ITENS_HOR = ["sem_madrugada", "sem_manha", "sem_tarde", "sem_noite"];
export function horarios(L: unknown, email: string, moeda: string, hoje = new Date(), em = hoje.toISOString()) {
if (!Array.isArray(L))
return null;
const dia = hoje.toISOString().slice(0, 10), M = new Map<string, any>();
for (const r of L.slice(0, MAX_HOR)) {
if (!Array.isArray(r))
continue;
const campanha = limpa(r[0], 255), fx = String(r[1] || "").toUpperCase();
if (!campanha || !/^(MAD|MAN|TAR|NOI)$/.test(fx) || M.has(campanha + "|" + fx))
continue;
const custo = numGeo(r[2], 1e9), cliques = numGeo(r[3], 1e8), conv = numGeo(r[4], 1e7);
if (custo === null || cliques === null || conv === null)
continue;
M.set(campanha + "|" + fx, { email, rel: "hor", dia, campanha, txt: fx, corresp: r[5] === 1 || r[5] === true ? "agenda" : "", cliques: Math.round(cliques), custo: Math.round(custo * 100) / 100, conv: Math.round(conv * 100) / 100, imp: 0, moeda, em });
}
return [...M.values()];
}
export const MAX_NET = 90;
export function redes(L: unknown, email: string, moeda: string, hoje = new Date(), em = hoje.toISOString()) {
if (!Array.isArray(L))
return null;
const dia = hoje.toISOString().slice(0, 10), M = new Map<string, any>();
for (const r of L.slice(0, MAX_NET)) {
if (!Array.isArray(r))
continue;
const campanha = limpa(r[0], 255), rede = String(r[1] || "").toUpperCase();
if (!campanha || !/^(BUSCA|PARC|DISP)$/.test(rede) || M.has(campanha + "|" + rede))
continue;
const custo = numGeo(r[2], 1e9), cliques = numGeo(r[3], 1e8), conv = numGeo(r[4], 1e7);
if (custo === null || cliques === null || conv === null)
continue;
const liga = (r[5] === 1 || r[5] === true ? "P" : "") + (r[6] === 1 || r[6] === true ? "D" : "");
M.set(campanha + "|" + rede, { email, rel: "net", dia, campanha, txt: rede, corresp: liga, cliques: Math.round(cliques), custo: Math.round(custo * 100) / 100, conv: Math.round(conv * 100) / 100, imp: 0, moeda, em });
}
return [...M.values()];
}
export const MAX_QS = 60;
const nvQs = (x: unknown) => { const n = Number(x); return n === 1 || n === 2 || n === 3 ? n : 0; };
export function qualidadeKw(L: unknown, email: string, moeda: string, hoje = new Date(), em = hoje.toISOString()) {
if (!Array.isArray(L))
return null;
const dia = hoje.toISOString().slice(0, 10), M = new Map<string, any>();
for (const r of L.slice(0, MAX_QS)) {
if (!Array.isArray(r))
continue;
const campanha = limpa(r[0], 255), txt = limpa(r[1], 255), nota = Math.round(Number(r[2]));
if (!campanha || !txt || !(nota >= 1 && nota <= 10) || M.has(campanha + "|" + txt))
continue;
const custo = numGeo(r[6], 1e9), cliques = numGeo(r[7], 1e8), conv = numGeo(r[8], 1e7);
if (custo === null || cliques === null || conv === null)
continue;
M.set(campanha + "|" + txt, { email, rel: "qs", dia, campanha, txt, corresp: `${nota}|${nvQs(r[3])}${nvQs(r[4])}${nvQs(r[5])}`, cliques: Math.round(cliques), custo: Math.round(custo * 100) / 100, conv: Math.round(conv * 100) / 100, imp: 0, moeda, em });
}
return [...M.values()];
}
export const MAX_APA = 20;
const codApa = (x: unknown) => { const s = String(x ?? "").toUpperCase(); return /^[A-Z_]{1,40}$/.test(s) ? s : ""; };
export function paradas(L: unknown, email: string, moeda: string, hoje = new Date(), em = hoje.toISOString()) {
if (!Array.isArray(L))
return null;
const dia = hoje.toISOString().slice(0, 10), M = new Map<string, any>();
for (const r of L.slice(0, MAX_APA)) {
if (!Array.isArray(r))
continue;
const campanha = limpa(r[0], 255), st = codApa(r[1]).slice(0, 13);
if (!campanha || M.has(campanha))
continue;
const mot = (Array.isArray(r[2]) ? r[2] : []).map(codApa).filter(Boolean).slice(0, 6);
const imp = numGeo(r[3], 2e9), custo = numGeo(r[4], 1e9), kws = numGeo(r[5], 1e6), raras = numGeo(r[6], 1e6), abaixo = numGeo(r[7], 1e6), reprov = numGeo(r[8], 1e6);
if ([imp, custo, kws, raras, abaixo, reprov].some((x) => x === null))
continue;
let txt = "";
for (const m of mot)
if ((txt ? txt.length + 1 : 0) + m.length <= 200)
txt += (txt ? "," : "") + m;
M.set(campanha, { email, rel: "apa", dia, campanha, txt: txt || "-", corresp: `${st}|${Math.round(kws!)}|${Math.round(reprov!)}`.slice(0, 30), cliques: Math.round(raras!), conv: Math.round(abaixo!), imp: Math.round(imp!), custo: Math.round(custo! * 100) / 100, moeda, em });
}
return [...M.values()];
}
export const MAX_TIT = 160;
export function recursos(L: unknown, email: string, moeda: string, hoje = new Date(), em = hoje.toISOString()) {
if (!Array.isArray(L))
return null;
const dia = hoje.toISOString().slice(0, 10), M = new Map<string, any>();
for (const r of L.slice(0, MAX_TIT)) {
if (!Array.isArray(r))
continue;
const campanha = limpa(r[0], 255), id = String(r[1] ?? "").trim(), tipo = String(r[2] || "").toUpperCase(), txt = limpa(r[3], 100);
if (!campanha || !/^\d{1,20}$/.test(id) || !/^[HD]$/.test(tipo) || !txt)
continue;
const imp = numGeo(r[4], 2e9);
if (imp === null)
continue;
const corresp = `${id}|${tipo}|${r[5] === 1 || r[5] === true ? 1 : 0}`, k = corresp + "|" + txt.toLowerCase();
if (M.has(k))
continue;
M.set(k, { email, rel: "tit", dia, campanha, txt, corresp, cliques: 0, custo: 0, conv: 0, imp: Math.round(imp), moeda, em });
}
return [...M.values()];
}
export const MAX_RAS = 25;
const codRas = (x: unknown) => { const s = String(x || "").toUpperCase(); return /^[A-Z_0-9]{1,40}$/.test(s) ? s.slice(0, 22) : ""; };
const tipoRas = (x: unknown) => { const s = codRas(x); return /^GOOGLE_ANALYTICS/.test(s) ? "GA4" : /^UPLOAD/.test(s) ? "UP" : /^WEBPAGE/.test(s) ? "WEB" : s.slice(0, 4); };
const codErro = (x: unknown) => { const s = String(x || "").toUpperCase(); return /^[A-Z_0-9]{1,30}$/.test(s) ? s : ""; };
function envioRas(r: unknown[], base: Record<string, unknown>, M: Map<string, any>) {
const ok = numGeo(r[2], 1e6), fa = numGeo(r[3], 1e6), pe = numGeo(r[4], 1e6);
if (ok === null || fa === null || pe === null)
return;
M.set("__envio", { ...base, txt: "__envio", corresp: codErro(r[1]) || "?", cliques: Math.round(ok), custo: Math.round(fa), imp: Math.round(pe), conv: 0 });
for (const a of (Array.isArray(r[5]) ? r[5] : []).slice(0, 3)) {
const c = Array.isArray(a) ? codErro(a[0]) : "", p = Array.isArray(a) ? numGeo(a[1], 1) : null;
if (!c || p === null || M.has("__erro|" + c))
continue;
M.set("__erro|" + c, { ...base, txt: "__erro", corresp: c, conv: Math.round(p * 1000) / 10 });
}
}
export function rastreio(L: unknown, email: string, moeda: string, hoje = new Date(), em = hoje.toISOString()) {
if (!Array.isArray(L))
return null;
const dia = hoje.toISOString().slice(0, 10), M = new Map<string, any>();
const base = { email, rel: "ras", dia, campanha: "__conta", cliques: 0, custo: 0, imp: 0, moeda, em };
for (const r of L.slice(0, MAX_RAS + 2)) {
if (!Array.isArray(r))
continue;
if (r[0] === "__auto") {
if (!M.has("__auto"))
M.set("__auto", { ...base, txt: "__auto", corresp: r[1] === 1 || r[1] === true ? "1" : "0", conv: 0 });
continue;
}
if (r[0] === "__envio") {
if (!M.has("__envio"))
envioRas(r, base, M);
continue;
}
const nome = limpa(r[0], 200), conv = numGeo(r[4], 1e7);
if (!nome || nome.startsWith("__") || conv === null || M.has(nome))
continue;
M.set(nome, { ...base, txt: nome, corresp: [codRas(r[1]), r[2] === 1 || r[2] === true ? "1" : "0", tipoRas(r[3])].join("|").slice(0, 30), conv: Math.round(conv * 100) / 100 });
}
return [...M.values()];
}
export const MAX_FUN = 30;
export const RUINS = new Set(["pagina", "link"]);
const FORA = new Set(["pagina", "link", "oferta"]);
const caiu = (c: number) => c === 0 || c === 404 || c === 410 || (c >= 500 && c !== 503);
const barrou = (c: number) => c === 401 || c === 403 || c === 429 || c === 503;
const urlOk = (u: unknown) => { const s = String(u || "").trim(); return /^https?:\/\/[^\s<>"']{3,}$/i.test(s) ? s.replace(/[?#].*$/, "").slice(0, 160) : ""; };
const hostOk = (h: unknown) => { const s = String(h || "").toLowerCase().trim(); return /^[a-z0-9.-]{3,80}$/.test(s) ? s : ""; };
const cod = (x: unknown) => { const v = Number(x); return Number.isInteger(v) && v >= 0 && v < 1000 ? v : null; };
const SINAIS = "mdceish";
export const sinaisInv = (x: unknown) => Array.isArray(x) ? [...new Set(x.map((c) => String(c)).filter((c) => c.length === 1 && SINAIS.includes(c)))].sort((a, b) => SINAIS.indexOf(a) - SINAIS.indexOf(b)) : [];
export const invDe = (estado: unknown) => /^inf:[a-z]+$/.test(String(estado || "")) ? String(estado).slice(4).split("") : [];
export function funil(L: unknown, email: string, moeda: string, velhas: any[] = [], hoje = new Date(), em = hoje.toISOString()) {
if (!Array.isArray(L))
return null;
const dia = hoje.toISOString().slice(0, 10), V = new Map<string, any>(), M = new Map<string, any>();
for (const r of velhas || [])
V.set(String(r.campanha) + "|" + String(r.txt || "").split(" -> ")[0], r);
for (const r of L.slice(0, MAX_FUN)) {
if (!Array.isArray(r))
continue;
const campanha = limpa(r[0], 255), url = urlOk(r[1]), cp = cod(r[2]);
if (!campanha || !url || cp === null)
continue;
const k = campanha + "|" + url;
if (M.has(k))
continue;
const v = V.get(k), ca = r[4] === null || r[4] === undefined ? null : cod(r[4]);
let host = hostOk(r[3]), estado: string, conferiu = true;
if (caiu(cp))
estado = "pagina";
else if (barrou(cp))
estado = "bloq";
else if (ca !== null)
estado = caiu(ca) ? "link" : r[5] === true ? "oferta" : barrou(ca) ? "bloq" : "ok";
else if (!host && r[3] === "")
estado = "semlink";
else if (v && !["pagina", "bloq"].includes(v.corresp)) {
estado = v.corresp;
conferiu = false;
host = host || hostOk(String(v.txt || "").split(" -> ")[1]);
}
else
estado = host ? "ok" : "semlink";
const antes = v && FORA.has(v.corresp) && v.corresp === estado ? (+v.cliques || 0) : 0;
const seguidas = FORA.has(estado) ? (conferiu ? antes + 1 : Math.max(antes, 1)) : 0;
const conv = ca !== null ? ca : (conferiu || !v ? 0 : +v.conv || 0);
const si = cp >= 200 && cp < 300 ? sinaisInv(r[6]) : [];
M.set(k, { email, rel: "lnk", dia, campanha, txt: (url + (host ? " -> " + host : "")).slice(0, 200), corresp: estado, cliques: seguidas, custo: 0, conv, imp: cp, moeda, em, estado: si.length ? "inf:" + si.join("") : "" });
}
return [...M.values()];
}
export function invNovos(P: any[], velhas: any[] = []) {
const V = new Map<string, string[]>();
for (const r of velhas || [])
V.set(String(r.campanha) + "|" + String(r.txt || "").split(" -> ")[0], invDe(r.estado));
const out: {
campanha: string;
pagina: string;
sinais: string[];
}[] = [];
for (const r of P || []) {
const s = invDe(r.estado), pagina = String(r.txt || "").split(" -> ")[0], antes = V.get(String(r.campanha) + "|" + pagina) || [];
const novos = s.filter((c) => !antes.includes(c));
if (novos.length)
out.push({ campanha: r.campanha, pagina, sinais: s });
}
return out.slice(0, 10);
}
export const MAX_PAG = 10, MAX_HTML = 150000;
export function paginas(L: unknown, email: string, funilL: unknown = [], em = new Date().toISOString()) {
if (!Array.isArray(L))
return [];
const C = new Map<string, Set<string>>();
if (Array.isArray(funilL))
for (const r of funilL.slice(0, MAX_FUN))
if (Array.isArray(r)) {
const u = urlOk(r[1]), c = limpa(r[0], 255);
if (u && c)
(C.get(u) || C.set(u, new Set()).get(u)!).add(c);
}
const M = new Map<string, any>();
for (const r of L.slice(0, MAX_PAG)) {
if (!Array.isArray(r))
continue;
const url = urlOk(r[0]), hash = String(r[1] || "").toLowerCase(), html = typeof r[2] === "string" ? r[2] : "";
if (!url || !/^[0-9a-f]{32}$/.test(hash) || !html.trim() || html.length > MAX_HTML || M.has(url))
continue;
M.set(url, { email, url, hash, html, campanhas: [...(C.get(url) || [])].join(", ").slice(0, 500), mudou_em: em, em });
}
return [...M.values()];
}
export const urlsPag = (L: unknown) => Array.isArray(L) ? [...new Set(L.slice(0, MAX_FUN).map(urlOk).filter(Boolean))] : null;
export const refazLink = (velhas: any[]) => (velhas || []).some((r) => r && (r.corresp === "link" || r.corresp === "oferta"));
export function pararFunil(F: {
id: number;
campanhas: string[];
}[], L: any[]) {
const ruim = new Map<string, string>();
for (const r of L || [])
if (RUINS.has(r.corresp) && (+r.cliques || 0) >= 2)
ruim.set(limpa(r.campanha, 255), r.corresp);
const out: {
id: number;
campanhas: string[];
motivo: string;
}[] = [];
for (const f of F || []) {
const C = (f.campanhas || []).filter((c) => ruim.has(limpa(c, 255)));
if (C.length)
out.push({ id: f.id, campanhas: C, motivo: C.some((c) => ruim.get(limpa(c, 255)) === "pagina") ? "pagina" : "link" });
}
return out;
}
export const MAX_ACEL = 10;
export function paraAcel(r: any, moeda = "") {
if (!r || !Number.isInteger(Number(r.id)) || r.estado !== "armado")
return null;
const campanha = limpa(r.campanha, 255);
const meta = Math.round(Number(r.meta) * 100) / 100, teto = Math.round(Number(r.teto) * 100) / 100, passo = Number(r.passo);
const ultimo = r.ultimo_em ? String(r.ultimo_em).slice(0, 10) : "";
if (!campanha || !(meta > 0 && meta <= 1e6) || !(teto > 0 && teto <= 1e6) || !(passo === 0.1 || passo === 0.2) || (ultimo && !DATA.test(ultimo)))
return null;
if (moeda && moedaOk(r.moeda) !== moeda)
return null;
return { id: Number(r.id), campanha, meta, teto, passo, ultimo };
}
export function resultadosAcel(L: unknown) {
if (!Array.isArray(L))
return [];
const vistos = new Set<number>(), out: {
id: number;
subiu: boolean;
orc: number | null;
dia: string;
resposta: string;
}[] = [];
for (const r of L.slice(0, MAX_ACEL * 3)) {
const id = Number(r && r.id);
if (!Number.isInteger(id) || id <= 0 || vistos.has(id))
continue;
vistos.add(id);
const o = r.orc === null || r.orc === undefined || r.orc === "" ? NaN : Math.round(Number(r.orc) * 100) / 100;
const dia = DATA.test(String(r.dia || "")) ? String(r.dia) : "";
const subiu = r.subiu === true && !!dia && Number.isFinite(o);
out.push({ id, subiu, orc: Number.isFinite(o) && o > 0 && o <= 1e6 ? o : null, dia: subiu ? dia : "", resposta: limpa(r.msg, 300) });
}
return out;
}
export const MAX_METAS = 10;
export function paraMeta(r: any, moeda = "") {
if (!r || !Number.isInteger(Number(r.id)) || r.estado !== "armado")
return null;
const campanha = limpa(r.campanha, 255);
const empate = Math.round(Number(r.empate) * 100) / 100, alvo = Math.round(Number(r.alvo) * 100) / 100;
const atual = r.meta_atual === null || r.meta_atual === undefined || r.meta_atual === "" ? null : Math.round(Number(r.meta_atual) * 100) / 100;
const ultimo = r.ultimo_em ? String(r.ultimo_em).slice(0, 10) : "";
if (!campanha || !(empate > 0 && empate <= 1e6) || !(alvo > 0 && alvo < empate) || (atual !== null && !(atual > 0 && atual <= 1e6)) || (ultimo && !DATA.test(ultimo)))
return null;
if (moeda && moedaOk(r.moeda) !== moeda)
return null;
return { id: Number(r.id), campanha, empate, alvo, atual, ultimo };
}
export function resultadosMeta(L: unknown) {
if (!Array.isArray(L))
return [];
const vistos = new Set<number>(), out: {
id: number;
mudou: boolean;
meta: number | null;
dia: string;
resposta: string;
}[] = [];
for (const r of L.slice(0, MAX_METAS * 3)) {
const id = Number(r && r.id);
if (!Number.isInteger(id) || id <= 0 || vistos.has(id))
continue;
vistos.add(id);
const m = r.meta === null || r.meta === undefined || r.meta === "" ? NaN : Math.round(Number(r.meta) * 100) / 100;
const ok = Number.isFinite(m) && m > 0 && m <= 1e6;
const dia = DATA.test(String(r.dia || "")) ? String(r.dia) : "";
const mudou = r.mudou === true && !!dia && ok;
out.push({ id, mudou, meta: ok ? m : null, dia: mudou ? dia : "", resposta: limpa(r.msg, 300) });
}
return out;
}
export function daReembolso(pega: (...k: string[]) => string, agora = Date.now()) {
const c = pega("clique", "gclid", "subid", "sub1"), clique = GCLID.test(c) ? c : "";
const pedido = limpa(pega("pedido", "order", "orderid", "transaction"), 100);
if (!clique && !pedido)
return { ignorar: "reembolso sem clique nem pedido: não dá pra achar a venda" };
const bruto = pega("valor", "payout", "commission", "amount");
const num = bruto ? Math.abs(Number(bruto.replace(/[^\d.,-]/g, "").replace(/,(?=\d{3}\b)/g, "").replace(",", "."))) : NaN;
const hs = pega("hora", "time");
let ms = hs ? (/^\d{10}$/.test(hs) ? Number(hs) * 1e3 : Date.parse(hs)) : agora;
if (!Number.isFinite(ms) || ms > agora + 864e5 || ms < agora - 120 * 864e5)
ms = agora;
return { reembolso: { clique, pedido, valor: Number.isFinite(num) && num <= 100000 ? Math.round(num * 100) / 100 : null, hora: new Date(ms).toISOString() } };
}
export const MAX_RETIRAR = 200;
export function paraRetirada(r: any, agora = Date.now()) {
if (!r || !Number.isInteger(Number(r.id)))
return { fora: "dado inválido" };
const c = String(r.clique || ""), ms = Date.parse(String(r.hora || "")), re = Date.parse(String(r.reemb_em || ""));
if (!GCLID.test(c) || !Number.isFinite(ms))
return { fora: "Venda com dado inválido." };
if (ms < agora - 54 * 864e5)
return { fora: "Passou dos 54 dias em que o Google aceita ajuste." };
if (ms > agora - 26 * 36e5)
return { espera: true };
const aj = Math.min(Math.max(Number.isFinite(re) ? re : agora, ms + 6e4), agora - 6e4);
return { ok: { id: Number(r.id), c, t: horaUtc(ms), a: horaUtc(aj) } };
}
const URL_SB = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const CHAVE_OK = /^zs_[0-9a-f]{48}$/;
const MAX_BYTES = 3000000;
async function rest(caminho: string, init: RequestInit = {}) {
const r = await fetch(`${URL_SB}/rest/v1/${caminho}`, {
...init,
headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, "Content-Type": "application/json", ...(init.headers || {}) },
});
if (!r.ok)
throw new Error(`banco ${r.status}`);
return r.status === 204 || r.status === 201 ? null : r.json();
}
const enc = encodeURIComponent;
async function sha256(t: string) {
const b = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)));
return [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
}
function ativo(c: any) {
if (!c || !c.ativo)
return false;
return !c.expira_em || new Date(c.expira_em).getTime() > Date.now();
}
async function quemE(chave: string): Promise<string | null> {
if (!CHAVE_OK.test(chave))
return null;
const ks = await rest(`chaves_ia?hash=eq.${await sha256(chave)}&select=id,email`);
const k = ks && ks[0];
if (!k)
return null;
const cs = await rest(`clientes?email=ilike.${enc(String(k.email).replace(/[\\%_*]/g, (c: string) => "\\" + c))}&select=ativo,expira_em&limit=1`);
if (!ativo(cs && cs[0]))
return null;
rest(`chaves_ia?id=eq.${k.id}`, { method: "PATCH", body: JSON.stringify({ usado_em: new Date().toISOString() }) }).catch(() => { });
return String(k.email).toLowerCase();
}
async function donoPostback(tok: string): Promise<string | null> {
if (!/^zsv_[0-9a-f]{48}$/.test(tok))
return null;
const ks = await rest(`gestor_postback?hash=eq.${await sha256(tok)}&select=email`);
const k = ks && ks[0];
if (!k)
return null;
const cs = await rest(`clientes?email=ilike.${enc(String(k.email).replace(/[\\%_*]/g, (c: string) => "\\" + c))}&select=ativo,expira_em&limit=1`);
if (!ativo(cs && cs[0]))
return null;
rest(`gestor_postback?email=eq.${enc(k.email)}`, { method: "PATCH", body: JSON.stringify({ usado_em: new Date().toISOString() }) }).catch(() => { });
return String(k.email).toLowerCase();
}
const texto = (t: string, status = 200) => new Response(t, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });
async function receberVenda(req: Request, tok: string) {
let email: string | null = null;
try {
email = await donoPostback(tok);
}
catch {
return texto("banco indisponível", 503);
}
if (!email)
return texto("endereço inválido ou assinatura sem acesso", 401);
const x: any = daPostback(new URL(req.url).searchParams);
if (x.reembolso) {
try {
await rest("rpc/marcar_reembolso_de", { method: "POST", body: JSON.stringify({ mail: email, itens: [x.reembolso] }) });
}
catch {
return texto("não consegui gravar agora", 503);
}
return texto("ok: reembolso anotado");
}
if (x.ignorar)
return texto("ok: " + x.ignorar);
if (x.erro)
return texto(x.erro, 400);
const e = enc(email), L = x.linha;
try {
const hoje = new Date(Date.now() - 864e5).toISOString();
const n = (await rest(`gestor_vendas?email=eq.${e}&origem=eq.postback&criado_em=gt.${hoje}&select=id&limit=501`)) || [];
if (n.length > 500)
return texto("limite de 500 vendas por dia", 429);
if (L.pedido && ((await rest(`gestor_vendas?email=eq.${e}&pedido=eq.${enc(L.pedido)}&select=id&limit=1`)) || []).length)
return texto("ok: já tinha");
await rest("gestor_vendas?on_conflict=email,clique,hora", { method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=minimal" }, body: JSON.stringify([{ ...L, email }]) });
}
catch {
return texto("não consegui gravar agora", 503);
}
return texto("ok");
}
const json = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json" } });
async function entregar(email: string, frase = false, desf = false, pal = false, geo = false, hor = false, tit = false, aim = false, rec = false) {
const e = enc(email), agora = Date.now();
const d3 = new Date(agora - 3 * 864e5).toISOString(), d2 = new Date(agora - 2 * 864e5).toISOString();
await rest(`gestor_acoes?email=eq.${e}&estado=eq.aprovada&criado_em=lt.${d3}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ estado: "vencida" }) });
await rest(`gestor_acoes?email=eq.${e}&estado=eq.enviada&enviado_em=lt.${d2}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ estado: "falhou", resposta: "O Script não confirmou se aplicou." }) });
const A = (await rest(`gestor_acoes?email=eq.${e}&estado=eq.aprovada${tiposFora(frase, desf, pal, tit, rec)}&select=id,tipo,campanhas,itens,pct,de&order=id.asc&limit=${MAX_ACOES}`)) || [];
const ok = A.map((a: any) => paraScript(a, geo, hor, aim)).filter(Boolean) as any[];
if (!ok.length)
return [];
const marcadas = (await rest(`gestor_acoes?email=eq.${e}&estado=eq.aprovada&id=in.(${ok.map((a) => a.id).join(",")})&select=id`, {
method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify({ estado: "enviada", enviado_em: new Date().toISOString() }),
})) || [];
const ids = new Set(marcadas.map((m: any) => Number(m.id)));
return ok.filter((a) => ids.has(a.id));
}
const V4 = /^v([4-9]|\d{2,})(\D|$)/;
async function entregarCampanhas(email: string) {
const e = enc(email), agora = Date.now();
const d3 = new Date(agora - 3 * 864e5).toISOString(), d2 = new Date(agora - 2 * 864e5).toISOString();
await rest(`gestor_campanhas?email=eq.${e}&estado=eq.aprovada&criado_em=lt.${d3}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ estado: "vencida" }) });
await rest(`gestor_campanhas?email=eq.${e}&estado=eq.enviada&enviado_em=lt.${d2}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ estado: "falhou", resposta: "O Script não confirmou se criou." }) });
const A = (await rest(`gestor_campanhas?email=eq.${e}&estado=eq.aprovada&select=id,plano&order=id.asc&limit=${MAX_NOVAS}`)) || [];
const ok: any[] = [], ruins: number[] = [];
for (const r of A) {
const x = paraCampanha(r);
if (x)
ok.push(x);
else if (Number.isInteger(Number(r.id)))
ruins.push(Number(r.id));
}
if (ruins.length)
await rest(`gestor_campanhas?email=eq.${e}&estado=eq.aprovada&id=in.(${ruins.join(",")})`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ estado: "falhou", resposta: "O plano não passou na conferência. Monta de novo no kit." }) });
if (!ok.length)
return [];
const marcadas = (await rest(`gestor_campanhas?email=eq.${e}&estado=eq.aprovada&id=in.(${ok.map((a) => a.id).join(",")})&select=id`, {
method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify({ estado: "enviada", enviado_em: new Date().toISOString() }),
})) || [];
const ids = new Set(marcadas.map((m: any) => Number(m.id)));
return ok.filter((a) => ids.has(a.id));
}
async function entregarVendas(email: string) {
const e = enc(email), d2 = new Date(Date.now() - 2 * 864e5).toISOString();
await rest(`gestor_vendas?email=eq.${e}&estado=eq.enviada&enviado_em=lt.${d2}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ estado: "falhou", resposta: "O Script não confirmou se subiu." }) });
const A = (await rest(`gestor_vendas?email=eq.${e}&estado=eq.nova&select=id,clique,hora,valor,moeda&order=hora.asc&limit=${MAX_VENDAS}`)) || [];
const ok: any[] = [], ruins: number[] = [];
for (const r of A) {
const x = paraVenda(r);
if (x)
ok.push(x);
else if (Number.isInteger(Number(r.id)))
ruins.push(Number(r.id));
}
if (ruins.length)
await rest(`gestor_vendas?email=eq.${e}&estado=eq.nova&id=in.(${ruins.join(",")})`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ estado: "falhou", resposta: "Fora dos 90 dias que o Google aceita ou com dado inválido." }) });
if (!ok.length)
return [];
const marcadas = (await rest(`gestor_vendas?email=eq.${e}&estado=eq.nova&id=in.(${ok.map((a) => a.id).join(",")})&select=id`, {
method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify({ estado: "enviada", enviado_em: new Date().toISOString() }),
})) || [];
const ids = new Set(marcadas.map((m: any) => Number(m.id)));
return ok.filter((a) => ids.has(a.id));
}
async function vendasLigadas(email: string) {
const e = enc(email);
const a = (await rest(`gestor_postback?email=eq.${e}&select=email&limit=1`)) || [];
if (a.length)
return true;
return ((await rest(`gestor_vendas?email=eq.${e}&select=id&limit=1`)) || []).length > 0;
}
const V5 = /^v([5-9]|\d{2,})(\D|$)/;
const V6 = /^v([6-9]|\d{2,})(\D|$)/;
const V7 = /^v([7-9]|\d{2,})(\D|$)/;
async function gravarPoliticas(email: string, P: any[]) {
const e = enc(email);
const velhas = (await rest(`gestor_dias?email=eq.${e}&rel=eq.pol&select=campanha,corresp,txt,cliques`)) || [];
if (assinaturaPol(velhas) === assinaturaPol(P))
return;
await rest(`gestor_dias?email=eq.${e}&rel=eq.pol`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
if (P.length)
await rest("gestor_dias?on_conflict=email,rel,dia,campanha,txt,corresp", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(P) });
}
const V17 = /^v(1[7-9]|[2-9]\d|\d{3,})(\D|$)/;
const V18 = /^v(1[8-9]|[2-9]\d|\d{3,})(\D|$)/;
const V19 = /^v(19|[2-9]\d|\d{3,})(\D|$)/;
const V20 = /^v([2-9]\d|\d{3,})(\D|$)/;
const V21 = /^v(2[1-9]|[3-9]\d|\d{3,})(\D|$)/;
const V22 = /^v(2[2-9]|[3-9]\d|\d{3,})(\D|$)/;
const V23 = /^v(2[3-9]|[3-9]\d|\d{3,})(\D|$)/;
const V24 = /^v(2[4-9]|[3-9]\d|\d{3,})(\D|$)/;
const V25 = /^v(2[5-9]|[3-9]\d|\d{3,})(\D|$)/;
const V26 = /^v(2[6-9]|[3-9]\d|\d{3,})(\D|$)/;
const V27 = /^v(2[7-9]|[3-9]\d|\d{3,})(\D|$)/;
const V28 = /^v(2[8-9]|[3-9]\d|\d{3,})(\D|$)/;
async function gravarForaPais(email: string, P: any[], rel = "geo") {
const e = enc(email);
await rest(`gestor_dias?email=eq.${e}&rel=eq.${rel}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
if (P.length)
await rest("gestor_dias?on_conflict=email,rel,dia,campanha,txt,corresp", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(P) });
}
const V8 = /^v([8-9]|\d{2,})(\D|$)/;
const V9 = /^v(9|\d{2,})(\D|$)/;
const V10 = /^v\d{2,}(\D|$)/;
const V11 = /^v(1[1-9]|[2-9]\d|\d{3,})(\D|$)/;
const V12 = /^v(1[2-9]|[2-9]\d|\d{3,})(\D|$)/;
const V13 = /^v(1[3-9]|[2-9]\d|\d{3,})(\D|$)/;
async function gravarMudancas(email: string, P: any[]) {
const e = enc(email);
const velhas = (await rest(`gestor_dias?email=eq.${e}&rel=eq.mud&select=dia,campanha,corresp,txt,cliques`)) || [];
if (assinaturaMud(velhas) === assinaturaMud(P))
return;
await rest(`gestor_dias?email=eq.${e}&rel=eq.mud`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
if (P.length)
await rest("gestor_dias?on_conflict=email,rel,dia,campanha,txt,corresp", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(P) });
}
async function linhasFunil(email: string) {
return (await rest(`gestor_dias?email=eq.${enc(email)}&rel=eq.lnk&select=campanha,txt,corresp,cliques,conv,imp,estado`)) || [];
}
async function hashesPag(email: string) {
const A = (await rest(`gestor_paginas?email=eq.${enc(email)}&select=url,hash&limit=${MAX_PAG * 3}`)) || [];
return Object.fromEntries(A.map((r: any) => [String(r.url), String(r.hash)]));
}
async function gravarPaginas(email: string, pag: unknown, urls: unknown, funilL: unknown) {
const U = urlsPag(urls);
if (!U)
return;
const P = paginas(pag, email, funilL);
if (P.length)
await rest("gestor_paginas?on_conflict=email,url", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(P) });
const fora = U.length ? `&url=not.in.(${U.map((u) => '"' + u.replace(/["\\]/g, "") + '"').map(enc).join(",")})` : "";
await rest(`gestor_paginas?email=eq.${enc(email)}${fora}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
}
async function freiosDe(email: string, moeda: string) {
const A = (await rest(`gestor_freios?email=eq.${enc(email)}&estado=eq.armado&select=id,campanhas,limite,comissao,moeda,desde,estado&order=id.asc&limit=${MAX_FREIOS}`)) || [];
return A.map((r: any) => paraFreio(r, moeda)).filter(Boolean);
}
async function gravarFreios(email: string, L: ReturnType<typeof resultadosFreio>) {
const em = new Date().toISOString();
for (const r of L) {
const corpo: any = r.perda === null ? { conferido_em: em } : { perda: r.perda, conferido_em: em };
if (r.disparou)
Object.assign(corpo, { estado: "disparou", disparou_em: em, resposta: r.resposta });
await rest(`gestor_freios?id=eq.${r.id}&email=eq.${enc(email)}&estado=eq.armado`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify(corpo) });
}
}
async function aceleradoresDe(email: string, moeda: string) {
const A = (await rest(`gestor_aceleradores?email=eq.${enc(email)}&estado=eq.armado&select=id,campanha,meta,teto,passo,moeda,estado,ultimo_em&order=id.asc&limit=${MAX_ACEL}`)) || [];
return A.map((r: any) => paraAcel(r, moeda)).filter(Boolean);
}
async function gravarAcel(email: string, L: ReturnType<typeof resultadosAcel>) {
const em = new Date().toISOString();
for (const r of L) {
const corpo: any = { conferido_em: em, resposta: r.resposta };
if (r.orc !== null)
corpo.orcamento = r.orc;
if (r.subiu) {
const v = (await rest(`gestor_aceleradores?id=eq.${r.id}&email=eq.${enc(email)}&select=subidas`)) || [];
Object.assign(corpo, { ultimo_em: r.dia, subidas: (Number(v[0] && v[0].subidas) || 0) + 1 });
}
await rest(`gestor_aceleradores?id=eq.${r.id}&email=eq.${enc(email)}&estado=eq.armado`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify(corpo) });
}
}
async function metasDe(email: string, moeda: string) {
const M = (await rest(`gestor_metas?email=eq.${enc(email)}&estado=eq.armado&select=id,campanha,empate,alvo,moeda,estado,meta_atual,ultimo_em&order=id.asc&limit=${MAX_METAS}`)) || [];
return M.map((r: any) => paraMeta(r, moeda)).filter(Boolean);
}
async function gravarMeta(email: string, L: ReturnType<typeof resultadosMeta>) {
const em = new Date().toISOString();
for (const r of L) {
const corpo: any = { conferido_em: em, resposta: r.resposta };
if (r.meta !== null)
corpo.meta_atual = r.meta;
if (r.mudou) {
const v = (await rest(`gestor_metas?id=eq.${r.id}&email=eq.${enc(email)}&select=mudancas`)) || [];
Object.assign(corpo, { ultimo_em: r.dia, mudancas: (Number(v[0] && v[0].mudancas) || 0) + 1 });
}
await rest(`gestor_metas?id=eq.${r.id}&email=eq.${enc(email)}&estado=eq.armado`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify(corpo) });
}
}
const V15 = /^v(1[5-9]|[2-9]\d|\d{3,})(\D|$)/;
const V14 = /^v(1[4-9]|[2-9]\d|\d{3,})(\D|$)/;
async function entregarRetiradas(email: string) {
const e = enc(email), agora = Date.now(), d2 = new Date(agora - 2 * 864e5).toISOString();
await rest(`gestor_vendas?email=eq.${e}&ajuste=eq.enviado&ajuste_em=lt.${d2}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ ajuste: "falhou", ajuste_resp: "O Script não confirmou se tirou." }) });
const A = (await rest(`gestor_vendas?email=eq.${e}&ajuste=eq.pedido&estado=eq.subiu&select=id,clique,hora,reemb_em&order=hora.asc&limit=${MAX_RETIRAR}`)) || [];
const ok: any[] = [], fora: number[] = [];
for (const r of A) {
const x: any = paraRetirada(r, agora);
if (x.ok)
ok.push(x.ok);
else if (x.fora && Number.isInteger(Number(r.id)))
fora.push(Number(r.id));
}
if (fora.length)
await rest(`gestor_vendas?email=eq.${e}&ajuste=eq.pedido&id=in.(${fora.join(",")})`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ ajuste: "falhou", ajuste_resp: "Passou dos 54 dias em que o Google aceita ajuste, ou dado inválido." }) });
if (!ok.length)
return [];
const marcadas = (await rest(`gestor_vendas?email=eq.${e}&ajuste=eq.pedido&id=in.(${ok.map((a) => a.id).join(",")})&select=id`, {
method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify({ ajuste: "enviado", ajuste_em: new Date(agora).toISOString() }),
})) || [];
const ids = new Set(marcadas.map((m: any) => Number(m.id)));
return ok.filter((a) => ids.has(a.id));
}
async function gravarRetiradas(email: string, RR: any) {
const ids = (Array.isArray(RR.ids) ? RR.ids : []).map(Number).filter((n: number) => Number.isInteger(n) && n > 0).slice(0, MAX_RETIRAR);
if (!ids.length)
return;
await rest(`gestor_vendas?email=eq.${enc(email)}&ajuste=eq.enviado&id=in.(${ids.join(",")})`, {
method: "PATCH", headers: { Prefer: "return=minimal" },
body: JSON.stringify({ ajuste: RR.ok === true ? "retirada" : "falhou", ajuste_resp: String(RR.msg || "").replace(/[\u0000-\u001f<>]+/g, " ").slice(0, 300) }),
});
}
Deno.serve(async (req) => {
const partes = new URL(req.url).pathname.split("/").filter(Boolean);
if (partes[partes.length - 2] === "venda" && (req.method === "GET" || req.method === "POST"))
return receberVenda(req, partes[partes.length - 1] || "");
if (req.method !== "POST")
return new Response("Use POST (Script do Google Ads).", { status: 405, headers: { Allow: "POST" } });
const chave = new URL(req.url).pathname.split("/").filter(Boolean).pop() || "";
let email: string | null = null;
try {
email = await quemE(chave);
}
catch {
return json({ ok: false, erro: "Banco indisponível, o Script tenta de novo amanhã." }, 503);
}
if (!email)
return json({ ok: false, erro: "Chave inválida ou assinatura sem acesso. Cria uma chave nova no ZenSpy (Acesso por IA)." }, 401);
const tam = Number(req.headers.get("content-length") || 0);
if (tam > MAX_BYTES)
return json({ ok: false, erro: "Resumo grande demais." }, 413);
let b: any;
try {
b = await req.json();
}
catch {
return json({ ok: false, erro: "JSON inválido." }, 400);
}
if (b && b.leve === true) {
let completo = true, freios: any[] = [];
try {
const u = (await rest(`gestor_dias?email=eq.${enc(email)}&rel=eq.env&select=em&order=em.desc&limit=1`)) || [];
completo = precisaCompleto(u[0] && u[0].em);
if (b.aplica === true && V6.test(String(b.versao || "")))
freios = await freiosDe(email, moedaOk(b.moeda));
}
catch {
return json({ ok: false, erro: "Banco indisponível, o Script tenta de novo na próxima execução." }, 503);
}
if (V7.test(String(b.versao || ""))) {
const P = politicas(b.pol, email, moedaOk(b.moeda));
if (P)
await gravarPoliticas(email, P).catch(() => { });
}
if (V8.test(String(b.versao || ""))) {
const D = mudancas(b.mud, email, moedaOk(b.moeda));
if (D)
await gravarMudancas(email, D).catch(() => { });
}
if (V17.test(String(b.versao || ""))) {
const G = foraPais(b.geo, email, moedaOk(b.moeda));
if (G)
await gravarForaPais(email, G).catch(() => { });
const A = aparelhos(b.dev, email, moedaOk(b.moeda));
if (A)
await gravarForaPais(email, A, "dev").catch(() => { });
}
if (V18.test(String(b.versao || ""))) {
const H = horarios(b.hor, email, moedaOk(b.moeda));
if (H)
await gravarForaPais(email, H, "hor").catch(() => { });
}
if (V19.test(String(b.versao || ""))) {
const R = rastreio(b.ras, email, moedaOk(b.moeda));
if (R)
await gravarForaPais(email, R, "ras").catch(() => { });
}
if (V20.test(String(b.versao || ""))) {
const N = redes(b.net, email, moedaOk(b.moeda));
if (N)
await gravarForaPais(email, N, "net").catch(() => { });
}
if (V21.test(String(b.versao || ""))) {
const Q = qualidadeKw(b.qs, email, moedaOk(b.moeda));
if (Q)
await gravarForaPais(email, Q, "qs").catch(() => { });
}
if (V22.test(String(b.versao || ""))) {
const T = recursos(b.tit, email, moedaOk(b.moeda));
if (T)
await gravarForaPais(email, T, "tit").catch(() => { });
}
if (V24.test(String(b.versao || ""))) {
const A = paradas(b.apa, email, moedaOk(b.moeda));
if (A)
await gravarForaPais(email, A, "apa").catch(() => { });
}
if (V27.test(String(b.versao || ""))) {
const W = valores(b.val, email, moedaOk(b.moeda));
if (W)
await gravarForaPais(email, W, "val").catch(() => { });
}
if (V28.test(String(b.versao || ""))) {
const N = negativasDe(b.neg, email, moedaOk(b.moeda));
if (N)
await gravarForaPais(email, N, "neg").catch(() => { });
const X = extensoesDe(b.rec, email, moedaOk(b.moeda));
if (X)
await gravarForaPais(email, X, "rec").catch(() => { });
}
let VL: any[] = [];
if (V11.test(String(b.versao || "")))
VL = await linhasFunil(email).catch(() => []);
let pagHash: Record<string, string> | undefined;
if (V26.test(String(b.versao || "")))
pagHash = await hashesPag(email).catch(() => undefined);
return json({ ok: true, leve: true, completo, freios, refaz_link: refazLink(VL), tem_funil: VL.length > 0, ...(pagHash ? { pag_hash: pagHash } : {}) });
}
if (b && Array.isArray(b.funil) && V11.test(String(b.versao || ""))) {
let parar: any[] = [], inv: any[] = [];
try {
const velhas = await linhasFunil(email), P = funil(b.funil, email, moedaOk(b.moeda), velhas) || [];
await rest(`gestor_dias?email=eq.${enc(email)}&rel=eq.lnk`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
if (P.length)
await rest("gestor_dias?on_conflict=email,rel,dia,campanha,txt,corresp", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(P) });
if (b.aplica === true)
parar = pararFunil(await freiosDe(email, moedaOk(b.moeda)), P);
inv = invNovos(P, velhas);
}
catch {
return json({ ok: false, erro: "Não consegui gravar a conferência da página agora." }, 503);
}
if (Array.isArray(b.pag_urls) && V26.test(String(b.versao || "")))
await gravarPaginas(email, b.pag, b.pag_urls, b.funil).catch(() => { });
return json({ ok: true, funil: true, parar, inv });
}
if (b && (Array.isArray(b.resultados) || Array.isArray(b.resultados_camp) || Array.isArray(b.resultados_freios) || Array.isArray(b.resultados_acel) || Array.isArray(b.resultados_metas) || (b.resultados_retiradas && typeof b.resultados_retiradas === "object") || (b.resultados_vendas && typeof b.resultados_vendas === "object")) && !b.kw && !b.termo && !b.camp) {
const R = resultados(b.resultados), RC = resultados(b.resultados_camp).map((r) => ({ ...r, estado: r.estado === "aplicada" ? "criada" : r.estado }));
const em = new Date().toISOString();
try {
for (const [tab, L] of [["gestor_acoes", R], ["gestor_campanhas", RC]] as const) {
for (const r of L) {
await rest(`${tab}?id=eq.${r.id}&email=eq.${enc(email)}&estado=eq.enviada`, {
method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ estado: r.estado, resposta: r.resposta, aplicado_em: em }),
});
}
}
const RV = b.resultados_vendas;
const ids = (RV && Array.isArray(RV.ids) ? RV.ids : []).map(Number).filter((n: number) => Number.isInteger(n) && n > 0).slice(0, MAX_VENDAS);
if (ids.length) {
await rest(`gestor_vendas?email=eq.${enc(email)}&estado=eq.enviada&id=in.(${ids.join(",")})`, {
method: "PATCH", headers: { Prefer: "return=minimal" },
body: JSON.stringify({ estado: RV.ok === true ? "subiu" : "falhou", resposta: String(RV.msg || "").replace(/[\u0000-\u001f<>]+/g, " ").slice(0, 300) }),
});
}
await gravarFreios(email, resultadosFreio(b.resultados_freios));
if (b.resultados_retiradas && typeof b.resultados_retiradas === "object")
await gravarRetiradas(email, b.resultados_retiradas).catch(() => { });
if (Array.isArray(b.resultados_acel))
await gravarAcel(email, resultadosAcel(b.resultados_acel)).catch(() => { });
if (Array.isArray(b.resultados_metas))
await gravarMeta(email, resultadosMeta(b.resultados_metas)).catch(() => { });
}
catch {
return json({ ok: false, erro: "Não consegui gravar o resultado agora." }, 503);
}
return json({ ok: true, resultados: R.length + RC.length });
}
const moeda = moedaOk(b && b.moeda);
const agora = new Date(), em = agora.toISOString();
const L = [...linhas("kw", b && b.kw, email, moeda, agora, em), ...linhas("termo", b && b.termo, email, moeda, agora, em)];
const C = campanhas(b && b.camp, email, moeda, agora, em);
L.push(envio(email, moeda, b && b.versao, L.length + C.length, agora, em));
try {
for (const G of [L, C]) {
for (let i = 0; i < G.length; i += 1000) {
await rest("gestor_dias?on_conflict=email,rel,dia,campanha,txt,corresp", {
method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(G.slice(i, i + 1000)),
});
}
}
const corte = new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10);
await rest(`gestor_dias?email=eq.${enc(email)}&dia=lt.${corte}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
}
catch {
return json({ ok: false, erro: "Não consegui gravar agora, o Script tenta de novo amanhã." }, 503);
}
let acoes: any[] = [], novas: any[] = [];
if (b && b.aplica === true)
acoes = await entregar(email, V9.test(String(b.versao || "")), V10.test(String(b.versao || "")), V12.test(String(b.versao || "")), V17.test(String(b.versao || "")), V18.test(String(b.versao || "")), V23.test(String(b.versao || "")), V25.test(String(b.versao || "")), V28.test(String(b.versao || ""))).catch(() => []);
if (b && b.aplica === true && V4.test(String(b.versao || "")))
novas = await entregarCampanhas(email).catch(() => []);
let vendas: any[] = [], ligadas = false, retiradas: any[] = [];
if (b && b.aplica === true && V5.test(String(b.versao || ""))) {
ligadas = await vendasLigadas(email).catch(() => false);
if (ligadas && b.conv === "ok")
vendas = await entregarVendas(email).catch(() => []);
if (ligadas && b.conv === "ok" && V14.test(String(b.versao || "")))
retiradas = await entregarRetiradas(email).catch(() => []);
}
let aceleradores: any[] = [];
if (b && b.aplica === true && V13.test(String(b.versao || "")))
aceleradores = await aceleradoresDe(email, moeda).catch(() => []);
let metas: any[] = [];
if (b && b.aplica === true && V15.test(String(b.versao || "")))
metas = await metasDe(email, moeda).catch(() => []);
return json({ ok: true, linhas: L.length - 1, campanhas: C.length, acoes, novas, vendas, vendas_ligadas: ligadas, aceleradores, retiradas, metas });
});
