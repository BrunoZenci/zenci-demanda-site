// Escolha do vídeo review (sem rede, dá pra testar fora do Supabase).
// Recebe o que a API do YouTube devolveu (videos.list com snippet, contentDetails, statistics e status)
// e devolve até 3 vídeos, o melhor primeiro. Só entra vídeo público, que pode ser incorporado,
// com o nome do produto no título, entre 2 e 30 minutos, e sem título de alarme, cura ou antes e depois.

export const IDIOMAS = ["en", "es", "pt", "de", "fr", "it"];

// palavra que vai na busca, no idioma da página
export const BUSCA: Record<string, string> = {
  en: "review", es: "reseña", pt: "review", de: "erfahrungen", fr: "avis", it: "recensione",
};

// título que conta como review, em qualquer um dos 6 idiomas
const REVIEW = /\b(review|reviews|reviewed|honest|resena|resenas|opinion|opiniones|avaliacao|resenha|opiniao|erfahrung|erfahrungen|bewertung|test|avis|recensione|recensioni|opinioni|analise|analisis)\b/;

// título que não serve pra página: alarme, golpe, cura, milagre, antes e depois
const RUIM = /\b(scam|scams|fraud|lawsuit|exposed|warning|beware|fake|dont buy|do not buy|estafa|fraude|golpe|betrug|arnaque|truffa|before and after|antes y despues|antes e depois|vorher nachher|avant apres|prima e dopo|cure|cures|cured|cura|curar|heilt|heilung|guerit|guarisce|miracle|milagre|milagro|wunder|miracolo)\b/;

export function normal(s: unknown): string {
  return String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/[’']/g, "").replace(/[^a-z0-9]+/g, " ").trim();
}
const junto = (s: string) => s.replace(/ /g, "");

export function duracaoSeg(iso: unknown): number {
  const m = String(iso || "").match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!m) return 0;
  return (+(m[1] || 0)) * 86400 + (+(m[2] || 0)) * 3600 + (+(m[3] || 0)) * 60 + (+(m[4] || 0));
}

export type Escolhido = {
  id: string; titulo: string; canal: string; seg: number; views: number; data: string; por: string[];
};

export function escolher(itens: any[], produto: string, agora = new Date()): Escolhido[] {
  const np = junto(normal(produto));
  if (np.length < 3) return [];
  const out: (Escolhido & { nota: number })[] = [];
  const vistos = new Set<string>();
  for (const v of itens || []) {
    const id = String(v && v.id || "");
    if (!/^[A-Za-z0-9_-]{11}$/.test(id) || vistos.has(id)) continue;
    vistos.add(id);
    const sn = v.snippet || {}, st = v.status || {}, cd = v.contentDetails || {}, es = v.statistics || {};
    if (st.privacyStatus !== "public" || st.embeddable === false || st.madeForKids === true) continue;
    if (sn.liveBroadcastContent && sn.liveBroadcastContent !== "none") continue;
    const tit = normal(sn.title);
    if (!junto(tit).includes(np)) continue;           // tem que falar desse produto
    if (RUIM.test(tit)) continue;                      // nada de alarme, cura ou antes e depois
    const seg = duracaoSeg(cd.duration);
    if (seg < 120 || seg > 1800) continue;             // sem shorts e sem live de horas
    const views = Math.max(0, Number(es.viewCount) || 0);
    const data = String(sn.publishedAt || "").slice(0, 10);
    const idade = data ? (agora.getTime() - Date.parse(data + "T00:00:00Z")) / 864e5 : 9999;
    const por: string[] = [];
    let nota = 0;
    if (REVIEW.test(tit)) { nota += 30; por.push("review no título"); }
    nota += Math.min(30, 6 * Math.log10(views + 1));
    if (views >= 1000) por.push(`${Math.round(views).toLocaleString("pt-BR")} visualizações`);
    if (idade < 365) { nota += 15; por.push("do último ano"); } else if (idade < 730) nota += 8;
    if (!junto(normal(sn.channelTitle)).includes(np)) nota += 5; // canal de fora do produtor
    out.push({ id, titulo: String(sn.title || "").slice(0, 140), canal: String(sn.channelTitle || "").slice(0, 80), seg, views, data, por, nota });
  }
  out.sort((a, b) => b.nota - a.nota || b.views - a.views);
  return out.slice(0, 3).map(({ nota: _n, ...x }) => x);
}

// nome do produto que pode ir pra busca: letras, números e poucos sinais, até 60
export function produtoOk(s: unknown): string {
  const t = String(s ?? "").replace(/\s+/g, " ").trim();
  return t.length >= 2 && t.length <= 60 && /^[\p{L}\p{N} .'’&+-]+$/u.test(t) ? t : "";
}
