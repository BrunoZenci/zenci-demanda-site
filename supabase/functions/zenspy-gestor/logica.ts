// Parte da zenspy-gestor que não fala com o banco: confere e limpa o que o Script do Google Ads mandou.
export const MAX_LINHAS = 5000;
const DIA = /^\d{4}-\d{2}-\d{2}$/;
const limpa = (s: unknown, max: number) => String(s ?? "").replace(/[\u0000-\u001f<>]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
const num = (v: unknown) => { const x = Number(v); return Number.isFinite(x) && x >= 0 ? x : 0; };

// linha do Script: [dia, campanha, texto, correspondência, cliques, custo, conversões]
export function linhas(rel: "kw" | "termo", L: unknown, email: string, moeda: string, hoje = new Date()) {
  if (!Array.isArray(L)) return [];
  const min = new Date(hoje.getTime() - 60 * 864e5).toISOString().slice(0, 10);
  const max = new Date(hoje.getTime() + 864e5).toISOString().slice(0, 10);
  const M = new Map<string, any>();
  for (const r of L.slice(0, MAX_LINHAS)) {
    if (!Array.isArray(r)) continue;
    const dia = String(r[0] || "");
    if (!DIA.test(dia) || dia < min || dia > max) continue;
    const txt = limpa(r[2], 200).toLowerCase();
    if (!txt) continue;
    const o = { email, rel, dia, campanha: limpa(r[1], 255), txt, corresp: limpa(r[3], 30), cliques: Math.round(num(r[4])), custo: Math.round(num(r[5]) * 100) / 100, conv: Math.round(num(r[6]) * 100) / 100, moeda };
    const k = [o.dia, o.campanha, o.txt, o.corresp].join("|");
    const a = M.get(k);
    if (a) { a.cliques += o.cliques; a.custo += o.custo; a.conv += o.conv; } else M.set(k, o);   // mesma chave em 2 grupos de anúncio
  }
  return [...M.values()];
}
export const moedaOk = (m: unknown) => (/^[A-Z]{3}$/.test(String(m || "")) ? String(m) : "");
