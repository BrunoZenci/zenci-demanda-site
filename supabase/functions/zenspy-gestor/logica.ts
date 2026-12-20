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
const TIPOS = new Set(["pausar_camp", "pausar_kw", "negativa", "lance", "orcamento"]);
const lista = (v: unknown, max: number) => (Array.isArray(v) ? v : []).map((x) => limpa(x, 200)).filter(Boolean).slice(0, max);
// linha do banco -> o que o Script recebe (só o necessário, já limpo de novo)
export function paraScript(r: any) {
  if (!r || !TIPOS.has(r.tipo) || !Number.isInteger(Number(r.id))) return null;
  const campanhas = lista(r.campanhas, 20);
  if (!campanhas.length) return null;
  const itens = lista(r.itens, 20).map((s) => s.toLowerCase());
  if (["pausar_kw", "negativa", "lance"].includes(r.tipo) && !itens.length) return null;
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
