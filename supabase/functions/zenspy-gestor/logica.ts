// Parte da zenspy-gestor que não fala com o banco: confere e limpa o que o Script do Google Ads mandou.
export const MAX_LINHAS = 5000;
export const MAX_CAMP = 1000;
const DIA = /^\d{4}-\d{2}-\d{2}$/;
const limpa = (s: unknown, max: number) => String(s ?? "").replace(/[\u0000-\u001f<>]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
const num = (v: unknown) => { const x = Number(v); return Number.isFinite(x) && x >= 0 ? x : 0; };
// parcela de impressões: 0 a 1; vazio (o Google não mediu) fica null
const frac = (v: unknown) => { if (v === null || v === undefined || v === "") return null; const x = Number(v); return Number.isFinite(x) && x >= 0 && x <= 1 ? Math.round(x * 10000) / 10000 : null; };
const faixa = (hoje: Date) => [new Date(hoje.getTime() - 60 * 864e5).toISOString().slice(0, 10), new Date(hoje.getTime() + 864e5).toISOString().slice(0, 10)];

// linha do Script: [dia, campanha, texto, correspondência, cliques, custo, conversões, impressões]
export function linhas(rel: "kw" | "termo", L: unknown, email: string, moeda: string, hoje = new Date(), em = hoje.toISOString()) {
  if (!Array.isArray(L)) return [];
  const [min, max] = faixa(hoje);
  const M = new Map<string, any>();
  for (const r of L.slice(0, MAX_LINHAS)) {
    if (!Array.isArray(r)) continue;
    const dia = String(r[0] || "");
    if (!DIA.test(dia) || dia < min || dia > max) continue;
    const txt = limpa(r[2], 200).toLowerCase();
    if (!txt) continue;
    const o = { email, rel, dia, campanha: limpa(r[1], 255), txt, corresp: limpa(r[3], 30), cliques: Math.round(num(r[4])), custo: Math.round(num(r[5]) * 100) / 100, conv: Math.round(num(r[6]) * 100) / 100, imp: Math.round(num(r[7])), moeda, em };
    const k = [o.dia, o.campanha, o.txt, o.corresp].join("|");
    const a = M.get(k);
    if (a) { a.cliques += o.cliques; a.custo = Math.round((a.custo + o.custo) * 100) / 100; a.conv += o.conv; a.imp += o.imp; } else M.set(k, o);   // mesma chave em 2 grupos de anúncio
  }
  return [...M.values()];
}

// linha de campanha do Script: [dia, campanha, status, orçamento, cliques, custo, conversões, impressões,
// parcela de impressões, perdida por orçamento, perdida por classificação]
export function campanhas(L: unknown, email: string, moeda: string, hoje = new Date(), em = hoje.toISOString()) {
  if (!Array.isArray(L)) return [];
  const [min, max] = faixa(hoje);
  const M = new Map<string, any>();
  for (const r of L.slice(0, MAX_CAMP)) {
    if (!Array.isArray(r)) continue;
    const dia = String(r[0] || "");
    if (!DIA.test(dia) || dia < min || dia > max) continue;
    const campanha = limpa(r[1], 255);
    if (!campanha) continue;
    const o = { email, rel: "camp", dia, campanha, txt: "campanha", corresp: "", estado: limpa(r[2], 20).toUpperCase().replace(/[^A-Z_]/g, ""),
      orc: Math.round(num(r[3]) * 100) / 100, cliques: Math.round(num(r[4])), custo: Math.round(num(r[5]) * 100) / 100, conv: Math.round(num(r[6]) * 100) / 100, imp: Math.round(num(r[7])),
      parc: frac(r[8]), perd_orc: frac(r[9]), perd_rank: frac(r[10]), moeda, em };
    M.set(dia + "|" + campanha, o);   // duas campanhas com o mesmo nome: fica a última (o nome é a chave pro assinante)
  }
  return [...M.values()];
}

// uma linha por dia dizendo que o Script rodou (o painel avisa quando ele para de mandar)
export function envio(email: string, moeda: string, versao: unknown, total: number, hoje = new Date(), em = hoje.toISOString()) {
  return { email, rel: "env", dia: hoje.toISOString().slice(0, 10), campanha: "", txt: "script", corresp: limpa(versao, 30) || "v1", cliques: Math.max(0, Math.round(total)), custo: 0, conv: 0, imp: 0, moeda, em };
}
export const moedaOk = (m: unknown) => (/^[A-Z]{3}$/.test(String(m || "")) ? String(m) : "");

// Piloto automático (modo aprovação, supabase/gestor_acoes.sql). O Script só recebe ação quando diz que pode
// aplicar (aplica: true, Script v3 com SO_LER = false); o Script antigo e o de só leitura nunca recebem nada.
export const MAX_ACOES = 20;
const TIPOS = new Set(["pausar_camp", "pausar_kw", "negativa", "lance", "orcamento", "negativa_frase", "desfazer", "palavra", "titulo", "recurso"]);
// que tipo cada versão do Script sabe aplicar: negativa de frase no v9, desfazer no v10, palavra nova no v12, troca de título no v23
export function tiposFora(frase: boolean, desf: boolean, pal: boolean, tit = false, rec = false) {   // rec: frases de destaque, Script v28
  const fora = [...(frase ? [] : ["negativa_frase"]), ...(desf ? [] : ["desfazer"]), ...(pal ? [] : ["palavra"]), ...(tit ? [] : ["titulo"]), ...(rec ? [] : ["recurso"])];
  return fora.length ? `&tipo=not.in.(${fora.join(",")})` : "";
}
// termo que vendeu e vira palavra [exata]: texto que o Google aceita (até 80 letras e 10 palavras, sem aspas nem colchete)
const palavraOk = (s: string) => s.length <= 80 && s.split(" ").length <= 10 && !/["'\[\]\\+]/.test(s);
// troca de texto do anúncio responsivo (Script v23): "id do anúncio|H ou D|texto que sai|texto que entra",
// título até 30 letras, descrição até 90, os dois textos diferentes, no máximo 3 trocas por vez
export const MAX_TROCA_TIT = 3;
export function trocaOk(s: string) {
  const m = /^(\d{1,20})\|([HD])\|([^|]{1,90})\|([^|]{1,90})$/.exec(s);
  if (!m) return false;
  const max = m[2] === "H" ? 30 : 90, de = m[3].trim(), para = m[4].trim();
  return de.length > 0 && para.length > 0 && de.length <= max && para.length <= max && de.toLowerCase() !== para.toLowerCase() && !/[!]{2,}|[<>{}]/.test(para);
}
// frase de destaque que falta na campanha (Script v28, ideia 120): "CO|texto", até 25 letras, até 6 por vez
export const MAX_FRASES_REC = 6;
export const fraseRecOk = (s: string) => /^CO\|[^|<>{}]{1,25}$/.test(s) && s.slice(3).trim().length > 0 && !/[!]{2,}/.test(s);
// recurso de preço (ideia 121): "PR|título|descrição|preço em dólar", só letras e números nos textos, de 3 a 6 pacotes
export const precoRecOk = (s: string) => {
  const m = /^PR\|([A-Za-z0-9 -]{1,25})\|([A-Za-z0-9 -]{1,25})\|([0-9]{1,4}(?:\.[0-9]{1,2})?)$/.exec(s);
  return !!m && m[1].trim().length > 0 && m[2].trim().length > 0 && Number(m[3]) >= 1;
};
export const recursoOk = (it: string[]) => it.every(fraseRecOk) || (it.length >= 3 && it.every(precoRecOk));
const lista = (v: unknown, max: number) => (Array.isArray(v) ? v : []).map((x) => limpa(x, 200)).filter(Boolean).slice(0, max);
// linha do banco -> o que o Script recebe (só o necessário, já limpo de novo)
export function paraScript(r: any, geo = false, hor = false, aim = false) {   // geo: Script v17 (local pra Presença, aparelho); hor: v18 (programação sem a faixa); aim: v25 (desliga o AI Max)
  if (!r || !TIPOS.has(r.tipo) || !Number.isInteger(Number(r.id))) return null;
  const campanhas = lista(r.campanhas, 20);
  if (!campanhas.length) return null;
  const itens = r.tipo === "titulo" || r.tipo === "recurso" ? lista(r.itens, 20) : lista(r.itens, 20).map((s) => s.toLowerCase());   // título troca com as letras como o assinante viu
  if (["pausar_kw", "negativa", "lance", "negativa_frase", "desfazer", "palavra", "titulo", "recurso"].includes(r.tipo) && !itens.length) return null;
  if (r.tipo === "recurso" && (campanhas.length !== 1 || itens.length > MAX_FRASES_REC || !recursoOk(itens))) return null;
  if (r.tipo === "titulo" && (campanhas.length !== 1 || itens.length > MAX_TROCA_TIT || !itens.every(trocaOk))) return null;
  if (r.tipo === "palavra" && (itens.length > 10 || !itens.every(palavraOk))) return null;
  if (r.tipo === "desfazer" && (campanhas.length !== 1 || !itens.every((s) => ["parceiros", "display", "palavras", "presenca", "sem_celular", "sem_pc", "sem_tablet", "sem_aimax", ...ITENS_HOR].includes(s)))) return null;
  if (r.tipo === "desfazer" && itens.includes("sem_aimax") && (!aim || itens.length !== 1)) return null;
  if (r.tipo === "desfazer" && itens.some((s) => s === "presenca" || s.startsWith("sem_")) && !geo) return null;
  if (r.tipo === "desfazer" && itens.some((s) => ITENS_HOR.includes(s)) && !hor) return null;
  const pct = r.pct === null || r.pct === undefined ? null : Number(r.pct);
  if (r.tipo === "orcamento" && !(pct! > 0 && pct! <= 0.2 && Number(r.de) > 0)) return null;
  if (r.tipo === "lance" && !(Number.isFinite(pct) && pct! >= -0.5 && pct! <= 0.2 && pct !== 0)) return null;
  return { id: Number(r.id), tipo: r.tipo, campanhas, itens, pct, de: r.de === null || r.de === undefined ? null : Number(r.de) };
}
// resposta do Script depois de aplicar: [{id, ok, msg}] -> linhas pra gravar (só ids que ele recebeu)
export function resultados(L: unknown) {
  if (!Array.isArray(L)) return [];
  const vistos = new Set<number>(), out: { id: number; estado: string; resposta: string }[] = [];
  for (const r of L.slice(0, MAX_ACOES * 3)) {
    const id = Number(r && r.id);
    if (!Number.isInteger(id) || id <= 0 || vistos.has(id)) continue;
    vistos.add(id);
    out.push({ id, estado: r.ok === true ? "aplicada" : "falhou", resposta: limpa(r.msg, 300) });
  }
  return out;
}

// Campanha direto na conta (supabase/gestor_campanhas.sql): o plano que o assinante aprovou no kit vira o que o
// Script v4 recebe, conferido de novo aqui (país e idioma conhecidos, moeda, orçamento e lance com trava, URL https,
// tamanhos do Google). Plano fora da régua não vai pra conta.
export const MAX_NOVAS = 3;
export const GEO_OK = new Set(["US", "GB", "CA", "AU", "NZ", "IE"]);
export const LINGUA_OK = new Set(["en", "de", "fr", "es", "it", "pt"]);
const URL_OK = /^https:\/\/[^\s/<>"]+\.[^\s<>"]+$/i;
const host = (u: string) => { try { return new URL(u).host.toLowerCase(); } catch { return ""; } };
const textos = (v: unknown, max: number, n: number) => [...new Set((Array.isArray(v) ? v : []).map((x) => limpa(x, 400)).filter((x) => x && x.length <= max))].slice(0, n);
export function paraCampanha(r: any) {
  const p = r && r.plano;
  if (!r || !Number.isInteger(Number(r.id)) || !p || typeof p !== "object" || Array.isArray(p)) return null;
  const nome = limpa(p.nome, 120), grupo = limpa(p.grupo, 120);
  const pais = String(p.pais || ""), idioma = String(p.idioma || ""), moeda = moedaOk(p.moeda);
  const orc = Math.round(Number(p.orc) * 100) / 100, cpc = Math.round(Number(p.cpc) * 100) / 100;
  const url = String(p.url || "").trim();
  if (!nome || !grupo || !GEO_OK.has(pais) || !LINGUA_OK.has(idioma) || !moeda) return null;
  if (!(orc > 0 && orc <= 100000 && cpc > 0 && cpc <= orc)) return null;
  if (url.length > 2048 || !URL_OK.test(url)) return null;
  const kws: { t: string; m: string }[] = [], vistos = new Set<string>();
  for (const k of (Array.isArray(p.kws) ? p.kws : []).slice(0, 200)) {
    const t = limpa(k && k.t, 80).toLowerCase().replace(/[\[\]"+]/g, " ").replace(/\s+/g, " ").trim(), m = String(k && k.m);
    if (!t || !["EXACT", "PHRASE"].includes(m) || vistos.has(t + m)) continue;
    vistos.add(t + m); kws.push({ t, m });
    if (kws.length >= 160) break;
  }
  const tit = textos(p.tit, 30, 15), des = textos(p.des, 90, 4);
  if (!kws.length || tit.length < 3 || des.length < 2) return null;
  const h = host(url);
  const sl = (Array.isArray(p.sl) ? p.sl : []).slice(0, 8).map((s: any) => ({ t: limpa(s && s.t, 25), d1: limpa(s && s.d1, 35), d2: limpa(s && s.d2, 35), u: String(s && s.u || "").trim() }))
    .filter((s: any) => s.t && s.u.length <= 2048 && URL_OK.test(s.u) && host(s.u) === h);
  return {
    id: Number(r.id),
    plano: { nome, grupo, pais, idioma, moeda, orc, cpc, url, path1: limpa(p.path1, 15).replace(/[^\p{L}\p{N}-]/gu, ""), kws,
      negs: textos(p.negs, 80, 200).map((x) => x.toLowerCase()), tit, fixa: p.fixa === true, des, sl, co: textos(p.co, 25, 10) },
  };
}

// Vendas voltam sozinhas (supabase/gestor_vendas.sql): a venda que a rede mandou por postback, ou que o assinante
// mandou do relatório, vira linha de conversão off-line pro Script v5 (hora em UTC, que o Script declara no upload).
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
  if (v === null || v === undefined || v === "") return null;
  const x = Math.round(Number(v) * 100) / 100;
  return Number.isFinite(x) && x >= 0 && x <= 100000 ? x : undefined;
};
// linha do banco -> o que o Script sobe; fora da janela de 90 dias do Google ou com dado ruim fica de fora
export function paraVenda(r: any, agora = Date.now()) {
  if (!r || !Number.isInteger(Number(r.id))) return null;
  const c = String(r.clique || ""), ms = Date.parse(String(r.hora || "")), m = moedaOk(r.moeda), v = valorOk(r.valor);
  if (!GCLID.test(c) || !Number.isFinite(ms) || !m || v === undefined) return null;
  if (ms < agora - 89 * 864e5 || ms > agora + 864e5) return null;
  return { id: Number(r.id), c, t: horaUtc(Math.min(ms, agora)), v, m };
}
// parâmetros do postback da rede -> linha nova (ou o motivo de não gravar). Aceita os nomes que o ZenSpy mostra
// (clique, valor, moeda, pedido, tipo) e alguns comuns (gclid, payout, commission, order, currency).
export function daPostback(q: URLSearchParams, agora = Date.now()) {
  const pega = (...k: string[]) => { for (const x of k) { const v = q.get(x); if (v !== null && v.trim() !== "" && !/^\{.*\}$/.test(v.trim())) return v.trim(); } return ""; };
  const tipo = pega("tipo", "type", "status");
  if (tipo && REEMB.test(tipo)) return daReembolso(pega, agora);
  const clique = pega("clique", "gclid", "subid", "sub1");
  if (!GCLID.test(clique)) return { erro: "Sem o clique do anúncio (gclid) no postback. Confere o campo da rede." };
  const bruto = pega("valor", "payout", "commission", "amount");
  const num = bruto ? Number(bruto.replace(/[^\d.,-]/g, "").replace(/,(?=\d{3}\b)/g, "").replace(",", ".")) : NaN;
  if (Number.isFinite(num) && num < 0) return daReembolso(pega, agora);
  const valor = bruto ? valorOk(num) : null;
  if (valor === undefined) return { erro: "Valor da comissão fora do normal." };
  const hs = pega("hora", "time");
  let ms = hs ? (/^\d{10}$/.test(hs) ? Number(hs) * 1e3 : Date.parse(hs)) : agora;
  if (!Number.isFinite(ms) || ms > agora + 864e5 || ms < agora - 89 * 864e5) ms = agora;
  return { linha: { clique, hora: new Date(ms).toISOString(), valor, moeda: moedaOk(pega("moeda", "currency").toUpperCase()) || "USD", pedido: limpa(pega("pedido", "order", "orderid", "transaction"), 100), origem: "postback" } };
}

// Freio automático (supabase/gestor_freios.sql): o freio armado vira o que o Script v6 confere a cada execução.
// Só vai freio na moeda da conta (a trava foi convertida no painel com a cotação do assinante).
export const MAX_FREIOS = 20;
const DATA = /^\d{4}-\d{2}-\d{2}$/;
export function paraFreio(r: any, moeda = "") {
  if (!r || !Number.isInteger(Number(r.id)) || r.estado !== "armado") return null;
  const campanhas = lista(r.campanhas, 20);
  const limite = Math.round(Number(r.limite) * 100) / 100, comissao = Math.round(Number(r.comissao) * 100) / 100;
  const desde = String(r.desde || "").slice(0, 10);
  if (!campanhas.length || !(limite > 0 && limite <= 1e6) || !(comissao >= 0 && comissao <= 1e6) || !DATA.test(desde)) return null;
  if (moeda && moedaOk(r.moeda) !== moeda) return null;
  return { id: Number(r.id), campanhas, limite, comissao, desde };
}
// resposta do Script: [{id, perda, disparou, msg}] -> o que gravar (só ids novos, perda com 2 casas)
export function resultadosFreio(L: unknown) {
  if (!Array.isArray(L)) return [];
  const vistos = new Set<number>(), out: { id: number; perda: number | null; disparou: boolean; resposta: string }[] = [];
  for (const r of L.slice(0, MAX_FREIOS * 3)) {
    const id = Number(r && r.id);
    if (!Number.isInteger(id) || id <= 0 || vistos.has(id)) continue;
    vistos.add(id);
    const p = r.perda === null || r.perda === undefined || r.perda === "" ? NaN : Math.round(Number(r.perda) * 100) / 100;   // null = não conferiu o prejuízo (freio do funil)
    out.push({ id, perda: Number.isFinite(p) && Math.abs(p) <= 1e9 ? p : null, disparou: r.disparou === true, resposta: limpa(r.msg, 300) });
  }
  return out;
}
// execução de hora em hora: o resumo completo (14 dias) vai 1x a cada ~20 h; nas outras, só o freio
export const COMPLETO_H = 20;
export function precisaCompleto(ultimoEm: unknown, agora = Date.now()) {
  const t = Date.parse(String(ultimoEm || ""));
  return !Number.isFinite(t) || agora - t >= COMPLETO_H * 36e5;
}

// Reprovação avisa sozinha (supabase/gestor_politica.sql): o Script v7 manda, em toda execução, os anúncios ativos que o
// Google reprovou ou limitou: [campanha, status de aprovação, [tópicos da política]]. Vira linhas rel 'pol' na
// gestor_dias (corresp = status, txt = tópicos, cliques = quantos anúncios), sempre do dia da execução.
export const MAX_POL = 200;
const APROV = new Set(["DISAPPROVED", "APPROVED_LIMITED", "AREA_OF_INTEREST_ONLY"]);
const TOPICO = /^[A-Z0-9_]{1,60}$/;
export function politicas(L: unknown, email: string, moeda: string, hoje = new Date(), em = hoje.toISOString()) {
  if (!Array.isArray(L)) return null;
  const dia = hoje.toISOString().slice(0, 10), M = new Map<string, any>();
  for (const r of L.slice(0, MAX_POL)) {
    if (!Array.isArray(r)) continue;
    const campanha = limpa(r[0], 255), st = String(r[1] || "").toUpperCase();
    if (!campanha || !APROV.has(st)) continue;
    const T = [...new Set((Array.isArray(r[2]) ? r[2] : []).map((x: unknown) => String(x || "").toUpperCase()).filter((x: string) => TOPICO.test(x)))].sort();
    let txt = "";
    for (const t of T) { const n = txt ? txt + "," + t : t; if (n.length > 200) break; txt = n; }
    txt = txt || "SEM_MOTIVO";
    const k = campanha + "|" + st + "|" + txt, a = M.get(k);
    if (a) a.cliques++; else M.set(k, { email, rel: "pol", dia, campanha, txt, corresp: st, cliques: 1, custo: 0, conv: 0, imp: 0, moeda, em });
  }
  return [...M.values()];
}
// mudou alguma coisa desde a última leitura? (sem mudança, a função não regrava)
export const assinaturaPol = (L: any[]) => (L || []).map((r) => [r.campanha, r.corresp, r.txt, +r.cliques || 0].join("|")).sort().join("\n");

// O Google mexeu sozinho (supabase/gestor_mudancas.sql): o Script v8 manda, na chamada leve, o histórico de alterações
// (change_event) dos últimos 14 dias feito por recomendação automática, aba Recomendações, regra automática ou equipe do
// Google: [quando, quem, recurso, operação, campanha, [campos]]. Vira linhas rel 'mud' na gestor_dias (dia = dia da
// mudança, corresp = quem, txt = recurso|operação|campos, cliques = quantas iguais).
export const MAX_MUD = 100;
const QUEM: Record<string, string> = { GOOGLE_ADS_RECOMMENDATIONS_SUBSCRIPTION: "auto", GOOGLE_ADS_RECOMMENDATIONS: "rec", GOOGLE_ADS_AUTOMATED_RULE: "regra", INTERNAL_TOOL: "google" };
const RECURSO = /^[A-Z_]{1,40}$/, OPER = /^(CREATE|UPDATE|REMOVE)$/, CAMPO = /^[a-z0-9_.]{1,80}$/;
export function mudancas(L: unknown, email: string, moeda: string, hoje = new Date(), em = hoje.toISOString()) {
  if (!Array.isArray(L)) return null;
  const min = new Date(hoje.getTime() - 31 * 864e5).toISOString().slice(0, 10), max = new Date(hoje.getTime() + 864e5).toISOString().slice(0, 10);
  const M = new Map<string, any>();
  for (const r of L.slice(0, MAX_MUD)) {
    if (!Array.isArray(r)) continue;
    const dia = String(r[0] || "").slice(0, 10), quem = QUEM[String(r[1] || "")], rec = String(r[2] || "").toUpperCase(), op = String(r[3] || "").toUpperCase();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dia) || dia < min || dia > max || !quem || !RECURSO.test(rec) || !OPER.test(op)) continue;
    const campanha = limpa(r[4], 255) || "";
    const C = [...new Set((Array.isArray(r[5]) ? r[5] : []).map((x: unknown) => String(x || "").trim()).filter((x: string) => CAMPO.test(x)))].sort();
    let txt = rec + "|" + op + "|";
    for (const c of C) { const n = txt.endsWith("|") ? txt + c : txt + "," + c; if (n.length > 200) break; txt = n; }
    const k = dia + "|" + campanha + "|" + quem + "|" + txt, a = M.get(k);
    if (a) a.cliques++; else M.set(k, { email, rel: "mud", dia, campanha, txt, corresp: quem, cliques: 1, custo: 0, conv: 0, imp: 0, moeda, em });
  }
  return [...M.values()];
}
export const assinaturaMud = (L: any[]) => (L || []).map((r) => [r.dia, r.campanha, r.corresp, r.txt, +r.cliques || 0].join("|")).sort().join("\n");

// Gente fora do país (supabase/gestor_forapais.sql): o Script v17 manda, na chamada leve, por campanha ativa:
// [campanha, tipo de local, custo fora, cliques fora, conv fora, custo total, cliques total, conv total] dos últimos 14
// dias. Vira 2 linhas rel 'geo' na gestor_dias (txt 'fora' e 'tudo', corresp = tipo de local, dia = hoje).
export const MAX_GEO = 30;
const TIPO_GEO = new Set(["PRESENCE_OR_INTEREST", "PRESENCE", "SEARCH_INTEREST", "UNSPECIFIED", "UNKNOWN", ""]);
const numGeo = (x: unknown, max: number) => { const v = Number(x); return Number.isFinite(v) && v >= 0 ? Math.min(v, max) : null; };
export function foraPais(L: unknown, email: string, moeda: string, hoje = new Date(), em = hoje.toISOString()) {
  if (!Array.isArray(L)) return null;
  const dia = hoje.toISOString().slice(0, 10), M = new Map<string, any>();
  for (const r of L.slice(0, MAX_GEO)) {
    if (!Array.isArray(r)) continue;
    const campanha = limpa(r[0], 255), tipo = String(r[1] || "").toUpperCase();
    if (!campanha || !TIPO_GEO.has(tipo) || M.has(campanha)) continue;
    const cf = numGeo(r[2], 1e9), kf = numGeo(r[3], 1e8), vf = numGeo(r[4], 1e7), ct = numGeo(r[5], 1e9), kt = numGeo(r[6], 1e8), vt = numGeo(r[7], 1e7);
    if (cf === null || kf === null || vf === null || ct === null || kt === null || vt === null || cf > ct + 0.01 || kf > kt) continue;
    const L2 = (txt: string, custo: number, cliques: number, conv: number) => ({ email, rel: "geo", dia, campanha, txt, corresp: tipo, cliques: Math.round(cliques), custo: Math.round(custo * 100) / 100, conv: Math.round(conv * 100) / 100, imp: 0, moeda, em });
    M.set(campanha, [L2("fora", cf, kf, vf), L2("tudo", ct, kt, vt)]);
  }
  return [...M.values()].flat();
}

// Aparelho que só gasta: o Script v17 manda [campanha, aparelho, custo, cliques, conv] dos últimos 30 dias por campanha
// ativa e aparelho. Vira linhas rel 'dev' (txt = MOBILE, DESKTOP ou TABLET, dia = hoje).
export const MAX_DEV = 90;
export function aparelhos(L: unknown, email: string, moeda: string, hoje = new Date(), em = hoje.toISOString()) {
  if (!Array.isArray(L)) return null;
  const dia = hoje.toISOString().slice(0, 10), M = new Map<string, any>();
  for (const r of L.slice(0, MAX_DEV)) {
    if (!Array.isArray(r)) continue;
    const campanha = limpa(r[0], 255), dev = String(r[1] || "").toUpperCase();
    if (!campanha || !/^(MOBILE|DESKTOP|TABLET)$/.test(dev) || M.has(campanha + "|" + dev)) continue;
    const custo = numGeo(r[2], 1e9), cliques = numGeo(r[3], 1e8), conv = numGeo(r[4], 1e7);
    if (custo === null || cliques === null || conv === null) continue;
    M.set(campanha + "|" + dev, { email, rel: "dev", dia, campanha, txt: dev, corresp: "", cliques: Math.round(cliques), custo: Math.round(custo * 100) / 100, conv: Math.round(conv * 100) / 100, imp: 0, moeda, em });
  }
  return [...M.values()];
}

// Comissão de verdade (Script v27, supabase/gestor_comissao.sql, ideia 115): [campanha, vendas, valor] da ação
// "ZenSpy - Compra" nos últimos 30 dias, por campanha. Vira linhas rel 'val' (txt 'compra', conv = vendas,
// custo = VALOR das vendas na moeda da conta, não gasto; dia = hoje).
export const MAX_VAL = 60;
export function valores(L: unknown, email: string, moeda: string, hoje = new Date(), em = hoje.toISOString()) {
  if (!Array.isArray(L)) return null;
  const dia = hoje.toISOString().slice(0, 10), M = new Map<string, any>();
  for (const r of L.slice(0, MAX_VAL)) {
    if (!Array.isArray(r)) continue;
    const campanha = limpa(r[0], 255);
    if (!campanha || M.has(campanha)) continue;
    const conv = numGeo(r[1], 1e7), valor = numGeo(r[2], 1e9);
    if (conv === null || valor === null || !(conv > 0)) continue;
    M.set(campanha, { email, rel: "val", dia, campanha, txt: "compra", corresp: "", cliques: 0, custo: Math.round(valor * 100) / 100, conv: Math.round(conv * 100) / 100, imp: 0, moeda, em });
  }
  return [...M.values()];
}

// Negativas que valem pra campanha inteira (Script v28, supabase/gestor_negativas.sql, ideia 119): [campanha, texto,
// tipo, 'C' da campanha ou 'L' de lista compartilhada]. Vira linhas rel 'neg' (txt = negativa em minúsculas,
// corresp = "E|C", "P|L", "B|C"..., dia = hoje). O site confere se alguma bloqueia palavra ou busca que vendeu.
export const MAX_NEG = 1200;
export function negativasDe(L: unknown, email: string, moeda: string, hoje = new Date(), em = hoje.toISOString()) {
  if (!Array.isArray(L)) return null;
  const dia = hoje.toISOString().slice(0, 10), M = new Map<string, any>();
  for (const r of L.slice(0, MAX_NEG)) {
    if (!Array.isArray(r)) continue;
    const campanha = limpa(r[0], 255), txt = limpa(r[1], 80).toLowerCase(), mt = String(r[2] || "").toUpperCase(), nv = r[3] === "L" ? "L" : "C";
    const t = mt === "EXACT" ? "E" : mt === "PHRASE" ? "P" : mt === "BROAD" ? "B" : "";
    if (!campanha || !txt || !t) continue;
    const corresp = `${t}|${nv}`, k = `${campanha}|${txt}|${corresp}`;
    if (M.has(k)) continue;
    M.set(k, { email, rel: "neg", dia, campanha, txt, corresp, cliques: 0, custo: 0, conv: 0, imp: 0, moeda, em });
  }
  return [...M.values()];
}

// Sitelinks, frases de destaque e snippets por campanha (Script v28, ideia 120): [['__conta', sl, co, sn], [campanha, sl, co, sn]]
// -> linhas rel 'rec' (txt = 'sl', 'co' ou 'sn', imp = quantos; corresp 'A' pra conta toda, campanha '__conta')
export const MAX_REC = 201;
export function extensoesDe(L: unknown, email: string, moeda: string, hoje = new Date(), em = hoje.toISOString()) {
  if (!Array.isArray(L)) return null;
  const dia = hoje.toISOString().slice(0, 10), out: any[] = [], vis = new Set<string>();
  const n = (x: unknown) => Math.max(0, Math.min(999, Math.floor(Number(x) || 0)));
  for (const r of L.slice(0, MAX_REC)) {
    if (!Array.isArray(r)) continue;
    const campanha = limpa(r[0], 255);
    if (!campanha || vis.has(campanha)) continue;
    vis.add(campanha);
    const corresp = campanha === "__conta" ? "A" : "C";
    ["sl", "co", "sn", "pr"].forEach((txt, i) => out.push({ email, rel: "rec", dia, campanha, txt, corresp, cliques: 0, custo: 0, conv: 0, imp: n(r[i + 1]), moeda, em }));
  }
  return out;
}

// Horário que só gasta: o Script v18 manda [campanha, faixa, custo, cliques, conv, 1 se já tem programação] dos últimos
// 30 dias por campanha ativa e faixa do dia (MAD, MAN, TAR, NOI). Vira linhas rel 'hor' (txt = faixa, corresp =
// 'agenda' quando a campanha já tem programação de anúncios, dia = hoje).
export const MAX_HOR = 120;
export const ITENS_HOR = ["sem_madrugada", "sem_manha", "sem_tarde", "sem_noite"];
export function horarios(L: unknown, email: string, moeda: string, hoje = new Date(), em = hoje.toISOString()) {
  if (!Array.isArray(L)) return null;
  const dia = hoje.toISOString().slice(0, 10), M = new Map<string, any>();
  for (const r of L.slice(0, MAX_HOR)) {
    if (!Array.isArray(r)) continue;
    const campanha = limpa(r[0], 255), fx = String(r[1] || "").toUpperCase();
    if (!campanha || !/^(MAD|MAN|TAR|NOI)$/.test(fx) || M.has(campanha + "|" + fx)) continue;
    const custo = numGeo(r[2], 1e9), cliques = numGeo(r[3], 1e8), conv = numGeo(r[4], 1e7);
    if (custo === null || cliques === null || conv === null) continue;
    M.set(campanha + "|" + fx, { email, rel: "hor", dia, campanha, txt: fx, corresp: r[5] === 1 || r[5] === true ? "agenda" : "", cliques: Math.round(cliques), custo: Math.round(custo * 100) / 100, conv: Math.round(conv * 100) / 100, imp: 0, moeda, em });
  }
  return [...M.values()];
}

// Rede que só gasta (Script v20, supabase/gestor_redes.sql): [campanha, BUSCA|PARC|DISP, custo, cliques, conv,
// parceiros ligados 1|0, Display ligada 1|0] dos últimos 30 dias por campanha de pesquisa ativa e rede. Vira linhas
// rel 'net' (txt = rede, corresp = o que ainda está ligado: 'P' parceiros, 'D' Display, dia = hoje).
export const MAX_NET = 90;
export function redes(L: unknown, email: string, moeda: string, hoje = new Date(), em = hoje.toISOString()) {
  if (!Array.isArray(L)) return null;
  const dia = hoje.toISOString().slice(0, 10), M = new Map<string, any>();
  for (const r of L.slice(0, MAX_NET)) {
    if (!Array.isArray(r)) continue;
    const campanha = limpa(r[0], 255), rede = String(r[1] || "").toUpperCase();
    if (!campanha || !/^(BUSCA|PARC|DISP)$/.test(rede) || M.has(campanha + "|" + rede)) continue;
    const custo = numGeo(r[2], 1e9), cliques = numGeo(r[3], 1e8), conv = numGeo(r[4], 1e7);
    if (custo === null || cliques === null || conv === null) continue;
    const liga = (r[5] === 1 || r[5] === true ? "P" : "") + (r[6] === 1 || r[6] === true ? "D" : "");
    M.set(campanha + "|" + rede, { email, rel: "net", dia, campanha, txt: rede, corresp: liga, cliques: Math.round(cliques), custo: Math.round(custo * 100) / 100, conv: Math.round(conv * 100) / 100, imp: 0, moeda, em });
  }
  return [...M.values()];
}

// Índice de qualidade (Script v21, supabase/gestor_qualidade.sql): [campanha, palavra, nota 1-10, CTR esperada,
// relevância, página (1 abaixo, 2 na média, 3 acima, 0 sem dado), custo, cliques, vendas] dos últimos 30 dias, até 60
// palavras. Vira linhas rel 'qs' (txt = palavra, corresp = "nota|ctr relevância página", ex. "3|221", dia = hoje).
export const MAX_QS = 60;
const nvQs = (x: unknown) => { const n = Number(x); return n === 1 || n === 2 || n === 3 ? n : 0; };
export function qualidadeKw(L: unknown, email: string, moeda: string, hoje = new Date(), em = hoje.toISOString()) {
  if (!Array.isArray(L)) return null;
  const dia = hoje.toISOString().slice(0, 10), M = new Map<string, any>();
  for (const r of L.slice(0, MAX_QS)) {
    if (!Array.isArray(r)) continue;
    const campanha = limpa(r[0], 255), txt = limpa(r[1], 255), nota = Math.round(Number(r[2]));
    if (!campanha || !txt || !(nota >= 1 && nota <= 10) || M.has(campanha + "|" + txt)) continue;
    const custo = numGeo(r[6], 1e9), cliques = numGeo(r[7], 1e8), conv = numGeo(r[8], 1e7);
    if (custo === null || cliques === null || conv === null) continue;
    M.set(campanha + "|" + txt, { email, rel: "qs", dia, campanha, txt, corresp: `${nota}|${nvQs(r[3])}${nvQs(r[4])}${nvQs(r[5])}`, cliques: Math.round(cliques), custo: Math.round(custo * 100) / 100, conv: Math.round(conv * 100) / 100, imp: 0, moeda, em });
  }
  return [...M.values()];
}

// Campanha que não aparece (Script v24, supabase/gestor_aparece.sql): [campanha, status principal, [motivos],
// impressões 7 dias, custo 7 dias, palavras ativas, com volume baixo, abaixo da primeira página, reprovadas], até 20.
// Vira linhas rel 'apa' (txt = motivos separados por vírgula ou '-', corresp = "status|palavras|reprovadas",
// cliques = volume baixo, conv = abaixo da primeira página, imp e custo = 7 dias).
export const MAX_APA = 20;
const codApa = (x: unknown) => { const s = String(x ?? "").toUpperCase(); return /^[A-Z_]{1,40}$/.test(s) ? s : ""; };
export function paradas(L: unknown, email: string, moeda: string, hoje = new Date(), em = hoje.toISOString()) {
  if (!Array.isArray(L)) return null;
  const dia = hoje.toISOString().slice(0, 10), M = new Map<string, any>();
  for (const r of L.slice(0, MAX_APA)) {
    if (!Array.isArray(r)) continue;
    const campanha = limpa(r[0], 255), st = codApa(r[1]).slice(0, 13);
    if (!campanha || M.has(campanha)) continue;
    const mot = (Array.isArray(r[2]) ? r[2] : []).map(codApa).filter(Boolean).slice(0, 6);
    const imp = numGeo(r[3], 2e9), custo = numGeo(r[4], 1e9), kws = numGeo(r[5], 1e6), raras = numGeo(r[6], 1e6), abaixo = numGeo(r[7], 1e6), reprov = numGeo(r[8], 1e6);
    if ([imp, custo, kws, raras, abaixo, reprov].some((x) => x === null)) continue;
    let txt = "";
    for (const m of mot) if ((txt ? txt.length + 1 : 0) + m.length <= 200) txt += (txt ? "," : "") + m;
    M.set(campanha, { email, rel: "apa", dia, campanha, txt: txt || "-", corresp: `${st}|${Math.round(kws!)}|${Math.round(reprov!)}`.slice(0, 30), cliques: Math.round(raras!), conv: Math.round(abaixo!), imp: Math.round(imp!), custo: Math.round(custo! * 100) / 100, moeda, em });
  }
  return [...M.values()];
}

// Títulos e descrições (Script v22, supabase/gestor_titulos.sql): [campanha, id do anúncio, 'H' ou 'D', texto,
// impressões 30 dias, 1 se fixado] dos 8 anúncios responsivos ativos que mais apareceram, até 160 recursos. Vira linhas
// rel 'tit' (txt = texto, corresp = "id|H|0", imp = impressões, dia = hoje).
export const MAX_TIT = 160;
export function recursos(L: unknown, email: string, moeda: string, hoje = new Date(), em = hoje.toISOString()) {
  if (!Array.isArray(L)) return null;
  const dia = hoje.toISOString().slice(0, 10), M = new Map<string, any>();
  for (const r of L.slice(0, MAX_TIT)) {
    if (!Array.isArray(r)) continue;
    const campanha = limpa(r[0], 255), id = String(r[1] ?? "").trim(), tipo = String(r[2] || "").toUpperCase(), txt = limpa(r[3], 100);
    if (!campanha || !/^\d{1,20}$/.test(id) || !/^[HD]$/.test(tipo) || !txt) continue;
    const imp = numGeo(r[4], 2e9);
    if (imp === null) continue;
    const corresp = `${id}|${tipo}|${r[5] === 1 || r[5] === true ? 1 : 0}`, k = corresp + "|" + txt.toLowerCase();
    if (M.has(k)) continue;
    M.set(k, { email, rel: "tit", dia, campanha, txt, corresp, cliques: 0, custo: 0, conv: 0, imp: Math.round(imp), moeda, em });
  }
  return [...M.values()];
}

// Rastreio da venda (Script v19, supabase/gestor_rastreio.sql): [['__auto', 1|0], [ação, categoria, 1 se principal,
// tipo, conversões 30 dias], ...]. Vira linhas rel 'ras' com campanha '__conta': a marcação automática em txt '__auto'
// (corresp '1' ou '0') e cada ação em txt = nome, corresp = categoria|principal|tipo, conv = conversões.
export const MAX_RAS = 25;
const codRas = (x: unknown) => { const s = String(x || "").toUpperCase(); return /^[A-Z_0-9]{1,40}$/.test(s) ? s.slice(0, 22) : ""; };
const tipoRas = (x: unknown) => { const s = codRas(x); return /^GOOGLE_ANALYTICS/.test(s) ? "GA4" : /^UPLOAD/.test(s) ? "UP" : /^WEBPAGE/.test(s) ? "WEB" : s.slice(0, 4); };
// Venda devolvida que o Google não contou (Script v25): no mesmo 'ras' vem ["__envio", status, contadas, recusadas,
// em análise, [[erro, fração 0-1], até 3]], dos últimos 7 dias de envio da ação ZenSpy - Compra
// (offline_conversion_upload_conversion_action_summary; developers.google.com/google-ads/api/docs/conversions/upload-summaries).
// Vira txt '__envio' (corresp = status, cliques = contadas, custo = recusadas, imp = em análise) e até 3 txt '__erro'
// (corresp = código do erro, conv = % das vendas com esse erro).
const codErro = (x: unknown) => { const s = String(x || "").toUpperCase(); return /^[A-Z_0-9]{1,30}$/.test(s) ? s : ""; };
function envioRas(r: unknown[], base: Record<string, unknown>, M: Map<string, any>) {
  const ok = numGeo(r[2], 1e6), fa = numGeo(r[3], 1e6), pe = numGeo(r[4], 1e6);
  if (ok === null || fa === null || pe === null) return;
  M.set("__envio", { ...base, txt: "__envio", corresp: codErro(r[1]) || "?", cliques: Math.round(ok), custo: Math.round(fa), imp: Math.round(pe), conv: 0 });
  for (const a of (Array.isArray(r[5]) ? r[5] : []).slice(0, 3)) {
    const c = Array.isArray(a) ? codErro(a[0]) : "", p = Array.isArray(a) ? numGeo(a[1], 1) : null;
    if (!c || p === null || M.has("__erro|" + c)) continue;
    M.set("__erro|" + c, { ...base, txt: "__erro", corresp: c, conv: Math.round(p * 1000) / 10 });
  }
}
export function rastreio(L: unknown, email: string, moeda: string, hoje = new Date(), em = hoje.toISOString()) {
  if (!Array.isArray(L)) return null;
  const dia = hoje.toISOString().slice(0, 10), M = new Map<string, any>();
  const base = { email, rel: "ras", dia, campanha: "__conta", cliques: 0, custo: 0, imp: 0, moeda, em };
  for (const r of L.slice(0, MAX_RAS + 2)) {
    if (!Array.isArray(r)) continue;
    if (r[0] === "__auto") { if (!M.has("__auto")) M.set("__auto", { ...base, txt: "__auto", corresp: r[1] === 1 || r[1] === true ? "1" : "0", conv: 0 }); continue; }
    if (r[0] === "__envio") { if (!M.has("__envio")) envioRas(r, base, M); continue; }
    const nome = limpa(r[0], 200), conv = numGeo(r[4], 1e7);
    if (!nome || nome.startsWith("__") || conv === null || M.has(nome)) continue;
    M.set(nome, { ...base, txt: nome, corresp: [codRas(r[1]), r[2] === 1 || r[2] === true ? "1" : "0", tipoRas(r[3])].join("|").slice(0, 30), conv: Math.round(conv * 100) / 100 });
  }
  return [...M.values()];
}

// Funil fora do ar (supabase/gestor_funil.sql): o Script v11 abre em toda execução a página final de cada campanha
// ativa e, 1x por dia (ou de hora em hora enquanto o link estiver ruim), segue o link de afiliado dela até o fim:
// [campanha, url da página, código da página, host do link, código do link (null = não conferido agora), texto de
// oferta encerrada]. Vira linhas rel 'lnk' na gestor_dias: txt = página (+ " -> " host do link), corresp = estado,
// cliques = quantas conferências seguidas ruins, imp = código da página, conv = código do link.
export const MAX_FUN = 30;
export const RUINS = new Set(["pagina", "link"]);   // erro de verdade: o freio pode pausar na 2ª conferência
const FORA = new Set(["pagina", "link", "oferta"]);
const caiu = (c: number) => c === 0 || c === 404 || c === 410 || (c >= 500 && c !== 503);
const barrou = (c: number) => c === 401 || c === 403 || c === 429 || c === 503;
const urlOk = (u: unknown) => { const s = String(u || "").trim(); return /^https?:\/\/[^\s<>"']{3,}$/i.test(s) ? s.replace(/[?#].*$/, "").slice(0, 160) : ""; };
const hostOk = (h: unknown) => { const s = String(h || "").toLowerCase().trim(); return /^[a-z0-9.-]{3,80}$/.test(s) ? s : ""; };
const cod = (x: unknown) => { const v = Number(x); return Number.isInteger(v) && v >= 0 && v < 1000 ? v : null; };
// Script v26: 7º item = sinais de site invadido no código da página (m d c e i s h, ver js/gestorauto.js invasao);
// vira estado = "inf:" + letras na linha 'lnk' (coluna que o funil não usava; sem SQL novo)
const SINAIS = "mdceish";
export const sinaisInv = (x: unknown) => Array.isArray(x) ? [...new Set(x.map((c) => String(c)).filter((c) => c.length === 1 && SINAIS.includes(c)))].sort((a, b) => SINAIS.indexOf(a) - SINAIS.indexOf(b)) : [];
export const invDe = (estado: unknown) => /^inf:[a-z]+$/.test(String(estado || "")) ? String(estado).slice(4).split("") : [];
export function funil(L: unknown, email: string, moeda: string, velhas: any[] = [], hoje = new Date(), em = hoje.toISOString()) {
  if (!Array.isArray(L)) return null;
  const dia = hoje.toISOString().slice(0, 10), V = new Map<string, any>(), M = new Map<string, any>();
  for (const r of velhas || []) V.set(String(r.campanha) + "|" + String(r.txt || "").split(" -> ")[0], r);
  for (const r of L.slice(0, MAX_FUN)) {
    if (!Array.isArray(r)) continue;
    const campanha = limpa(r[0], 255), url = urlOk(r[1]), cp = cod(r[2]);
    if (!campanha || !url || cp === null) continue;
    const k = campanha + "|" + url;
    if (M.has(k)) continue;
    const v = V.get(k), ca = r[4] === null || r[4] === undefined ? null : cod(r[4]);
    let host = hostOk(r[3]), estado: string, conferiu = true;
    if (caiu(cp)) estado = "pagina";
    else if (barrou(cp)) estado = "bloq";
    else if (ca !== null) estado = caiu(ca) ? "link" : r[5] === true ? "oferta" : barrou(ca) ? "bloq" : "ok";
    else if (!host && r[3] === "") estado = "semlink";
    else if (v && !["pagina", "bloq"].includes(v.corresp)) { estado = v.corresp; conferiu = false; host = host || hostOk(String(v.txt || "").split(" -> ")[1]); }
    else estado = host ? "ok" : "semlink";
    const antes = v && FORA.has(v.corresp) && v.corresp === estado ? (+v.cliques || 0) : 0;
    const seguidas = FORA.has(estado) ? (conferiu ? antes + 1 : Math.max(antes, 1)) : 0;
    const conv = ca !== null ? ca : (conferiu || !v ? 0 : +v.conv || 0);
    const si = cp >= 200 && cp < 300 ? sinaisInv(r[6]) : [];
    M.set(k, { email, rel: "lnk", dia, campanha, txt: (url + (host ? " -> " + host : "")).slice(0, 200), corresp: estado, cliques: seguidas, custo: 0, conv, imp: cp, moeda, em, estado: si.length ? "inf:" + si.join("") : "" });
  }
  return [...M.values()];
}
// sinal de invasão que não estava na leitura anterior da mesma página -> o Script põe no e-mail (1x, não toda hora)
export function invNovos(P: any[], velhas: any[] = []) {
  const V = new Map<string, string[]>();
  for (const r of velhas || []) V.set(String(r.campanha) + "|" + String(r.txt || "").split(" -> ")[0], invDe(r.estado));
  const out: { campanha: string; pagina: string; sinais: string[] }[] = [];
  for (const r of P || []) {
    const s = invDe(r.estado), pagina = String(r.txt || "").split(" -> ")[0], antes = V.get(String(r.campanha) + "|" + pagina) || [];
    const novos = s.filter((c) => !antes.includes(c));
    if (novos.length) out.push({ campanha: r.campanha, pagina, sinais: s });
  }
  return out.slice(0, 10);
}
// Radar das páginas no ar (supabase/gestor_paginas.sql, ideia 112): o Script v26 manda {pag:[[url, md5, html enxuto]]}
// só da página cujo código mudou (compara com pag_hash da chamada leve) e {pag_urls:[...]} com todas as páginas
// conferidas agora; a função troca a cópia e apaga a de página que saiu do ar nas campanhas.
export const MAX_PAG = 10, MAX_HTML = 150000;
export function paginas(L: unknown, email: string, funilL: unknown = [], em = new Date().toISOString()) {
  if (!Array.isArray(L)) return [];
  const C = new Map<string, Set<string>>();
  if (Array.isArray(funilL)) for (const r of funilL.slice(0, MAX_FUN)) if (Array.isArray(r)) { const u = urlOk(r[1]), c = limpa(r[0], 255); if (u && c) (C.get(u) || C.set(u, new Set()).get(u)!).add(c); }
  const M = new Map<string, any>();
  for (const r of L.slice(0, MAX_PAG)) {
    if (!Array.isArray(r)) continue;
    const url = urlOk(r[0]), hash = String(r[1] || "").toLowerCase(), html = typeof r[2] === "string" ? r[2] : "";
    if (!url || !/^[0-9a-f]{32}$/.test(hash) || !html.trim() || html.length > MAX_HTML || M.has(url)) continue;
    M.set(url, { email, url, hash, html, campanhas: [...(C.get(url) || [])].join(", ").slice(0, 500), mudou_em: em, em });
  }
  return [...M.values()];
}
export const urlsPag = (L: unknown) => Array.isArray(L) ? [...new Set(L.slice(0, MAX_FUN).map(urlOk).filter(Boolean))] : null;
// link ruim na última leitura: o Script confere o link de novo na próxima hora (não espera o dia seguinte)
export const refazLink = (velhas: any[]) => (velhas || []).some((r) => r && (r.corresp === "link" || r.corresp === "oferta"));
// campanhas de freio armado com a página ou o link fora do ar em 2+ conferências seguidas -> o Script pausa só essas
export function pararFunil(F: { id: number; campanhas: string[] }[], L: any[]) {
  const ruim = new Map<string, string>();
  for (const r of L || []) if (RUINS.has(r.corresp) && (+r.cliques || 0) >= 2) ruim.set(limpa(r.campanha, 255), r.corresp);
  const out: { id: number; campanhas: string[]; motivo: string }[] = [];
  for (const f of F || []) {
    const C = (f.campanhas || []).filter((c) => ruim.has(limpa(c, 255)));
    if (C.length) out.push({ id: f.id, campanhas: C, motivo: C.some((c) => ruim.get(limpa(c, 255)) === "pagina") ? "pagina" : "link" });
  }
  return out;
}

// Acelerador automático (supabase/gestor_acelerador.sql, ideia 79): o acelerador armado vira o que o Script v13 confere
// 1x por dia. Só vai acelerador na moeda da conta (meta e teto foram convertidos no painel com a cotação do assinante).
export const MAX_ACEL = 10;
export function paraAcel(r: any, moeda = "") {
  if (!r || !Number.isInteger(Number(r.id)) || r.estado !== "armado") return null;
  const campanha = limpa(r.campanha, 255);
  const meta = Math.round(Number(r.meta) * 100) / 100, teto = Math.round(Number(r.teto) * 100) / 100, passo = Number(r.passo);
  const ultimo = r.ultimo_em ? String(r.ultimo_em).slice(0, 10) : "";
  if (!campanha || !(meta > 0 && meta <= 1e6) || !(teto > 0 && teto <= 1e6) || !(passo === 0.1 || passo === 0.2) || (ultimo && !DATA.test(ultimo))) return null;
  if (moeda && moedaOk(r.moeda) !== moeda) return null;
  return { id: Number(r.id), campanha, meta, teto, passo, ultimo };
}
// resposta do Script: [{id, subiu, orc, dia, msg}] -> o que gravar (só ids novos; orçamento com 2 casas; dia da conta)
export function resultadosAcel(L: unknown) {
  if (!Array.isArray(L)) return [];
  const vistos = new Set<number>(), out: { id: number; subiu: boolean; orc: number | null; dia: string; resposta: string }[] = [];
  for (const r of L.slice(0, MAX_ACEL * 3)) {
    const id = Number(r && r.id);
    if (!Number.isInteger(id) || id <= 0 || vistos.has(id)) continue;
    vistos.add(id);
    const o = r.orc === null || r.orc === undefined || r.orc === "" ? NaN : Math.round(Number(r.orc) * 100) / 100;
    const dia = DATA.test(String(r.dia || "")) ? String(r.dia) : "";
    const subiu = r.subiu === true && !!dia && Number.isFinite(o);
    out.push({ id, subiu, orc: Number.isFinite(o) && o > 0 && o <= 1e6 ? o : null, dia: subiu ? dia : "", resposta: limpa(r.msg, 300) });
  }
  return out;
}

// Meta de CPA automática (supabase/gestor_meta.sql, ideia 80): a meta armada vira o que o Script v15 confere 1x por dia.
// Só vai meta na moeda da conta (empate e meta final convertidos no painel com a cotação do assinante).
export const MAX_METAS = 10;
export function paraMeta(r: any, moeda = "") {
  if (!r || !Number.isInteger(Number(r.id)) || r.estado !== "armado") return null;
  const campanha = limpa(r.campanha, 255);
  const empate = Math.round(Number(r.empate) * 100) / 100, alvo = Math.round(Number(r.alvo) * 100) / 100;
  const atual = r.meta_atual === null || r.meta_atual === undefined || r.meta_atual === "" ? null : Math.round(Number(r.meta_atual) * 100) / 100;
  const ultimo = r.ultimo_em ? String(r.ultimo_em).slice(0, 10) : "";
  if (!campanha || !(empate > 0 && empate <= 1e6) || !(alvo > 0 && alvo < empate) || (atual !== null && !(atual > 0 && atual <= 1e6)) || (ultimo && !DATA.test(ultimo))) return null;
  if (moeda && moedaOk(r.moeda) !== moeda) return null;
  return { id: Number(r.id), campanha, empate, alvo, atual, ultimo };
}
// resposta do Script: [{id, meta, mudou, dia, msg}] -> o que gravar (só ids novos; meta com 2 casas; dia da conta)
export function resultadosMeta(L: unknown) {
  if (!Array.isArray(L)) return [];
  const vistos = new Set<number>(), out: { id: number; mudou: boolean; meta: number | null; dia: string; resposta: string }[] = [];
  for (const r of L.slice(0, MAX_METAS * 3)) {
    const id = Number(r && r.id);
    if (!Number.isInteger(id) || id <= 0 || vistos.has(id)) continue;
    vistos.add(id);
    const m = r.meta === null || r.meta === undefined || r.meta === "" ? NaN : Math.round(Number(r.meta) * 100) / 100;
    const ok = Number.isFinite(m) && m > 0 && m <= 1e6;
    const dia = DATA.test(String(r.dia || "")) ? String(r.dia) : "";
    const mudou = r.mudou === true && !!dia && ok;
    out.push({ id, mudou, meta: ok ? m : null, dia: mudou ? dia : "", resposta: limpa(r.msg, 300) });
  }
  return out;
}

// Reembolso desfaz a venda (supabase/gestor_reembolso.sql): o postback de reembolso ou estorno vira {reembolso} pra
// marcar_reembolso_de achar a venda; a venda que já subiu vai pro Script v14 como retratação (RETRACT).
export function daReembolso(pega: (...k: string[]) => string, agora = Date.now()) {
  const c = pega("clique", "gclid", "subid", "sub1"), clique = GCLID.test(c) ? c : "";
  const pedido = limpa(pega("pedido", "order", "orderid", "transaction"), 100);
  if (!clique && !pedido) return { ignorar: "reembolso sem clique nem pedido: não dá pra achar a venda" };
  const bruto = pega("valor", "payout", "commission", "amount");
  const num = bruto ? Math.abs(Number(bruto.replace(/[^\d.,-]/g, "").replace(/,(?=\d{3}\b)/g, "").replace(",", "."))) : NaN;
  const hs = pega("hora", "time");
  let ms = hs ? (/^\d{10}$/.test(hs) ? Number(hs) * 1e3 : Date.parse(hs)) : agora;
  if (!Number.isFinite(ms) || ms > agora + 864e5 || ms < agora - 120 * 864e5) ms = agora;
  return { reembolso: { clique, pedido, valor: Number.isFinite(num) && num <= 100000 ? Math.round(num * 100) / 100 : null, hora: new Date(ms).toISOString() } };
}
// venda reembolsada que já subiu -> o que o Script manda. O Google pede o ajuste 24 h depois da venda, no máximo
// 54 dias depois, com a hora do ajuste depois da venda e antes do envio (support.google.com/google-ads/answer/7686280).
export const MAX_RETIRAR = 200;
export function paraRetirada(r: any, agora = Date.now()) {
  if (!r || !Number.isInteger(Number(r.id))) return { fora: "dado inválido" };
  const c = String(r.clique || ""), ms = Date.parse(String(r.hora || "")), re = Date.parse(String(r.reemb_em || ""));
  if (!GCLID.test(c) || !Number.isFinite(ms)) return { fora: "Venda com dado inválido." };
  if (ms < agora - 54 * 864e5) return { fora: "Passou dos 54 dias em que o Google aceita ajuste." };
  if (ms > agora - 26 * 36e5) return { espera: true };
  const aj = Math.min(Math.max(Number.isFinite(re) ? re : agora, ms + 6e4), agora - 6e4);
  return { ok: { id: Number(r.id), c, t: horaUtc(ms), a: horaUtc(aj) } };
}
