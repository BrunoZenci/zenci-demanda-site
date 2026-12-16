// Busca automática do vídeo review: o assinante toca em "achar vídeo sozinho" na página de review
// e o ZenSpy pergunta à API oficial do YouTube (YouTube Data API v3) e escolhe até 3 vídeos (escolha.ts).
// Só devolve o ID e os dados públicos do vídeo; a página usa o player oficial (youtube-nocookie).
// Nada é baixado.
//
// Publicar (SO COM O SIM DO BRUNO): criar a funcao zenspy-video com "Verify JWT" LIGADO e colar
// index.ts + escolha.ts. Segredo: YOUTUBE_API_KEY (chave grátis do Google Cloud, com a
// "YouTube Data API v3" ativada e restrita a essa API). Cota grátis: 10 mil unidades por dia; cada
// busca nova gasta ~101 (search 100 + videos 1), então ~99 buscas novas por dia. Repetidas saem do cache.
// Sem a chave a funcao responde 503 {erro:"sem_chave"} e o site mostra a busca manual.
import { BUSCA, escolher, IDIOMAS, normal, produtoOk } from "./escolha.ts";

const URL_SB = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY") || "";
const YT = "https://www.googleapis.com/youtube/v3";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
};
const json = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...CORS, "Content-Type": "application/json; charset=utf-8" } });

const ativo = (c: any, agora = new Date()) =>
  !!c && c.ativo === true && (!c.expira_em || new Date(c.expira_em) > agora);

async function clienteAtivo(email: string) {
  const e = encodeURIComponent(email.replace(/[\\%_*]/g, (c: string) => "\\" + c));
  const r = await fetch(`${URL_SB}/rest/v1/clientes?email=ilike.${e}&select=ativo,expira_em&limit=1`, {
    headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}` },
  });
  if (!r.ok) throw new Error(`banco ${r.status}`);
  const cs = await r.json();
  return ativo(cs && cs[0]);
}

// e-mail do assinante pelo token da sessão do site; 1 min de memória
const tokens = new Map<string, { email: string | null; ate: number }>();
async function quem(token: string): Promise<string | null> {
  const m = tokens.get(token);
  if (m && m.ate > Date.now()) return m.email;
  const r = await fetch(`${URL_SB}/auth/v1/user`, { headers: { apikey: ANON || SERVICE, Authorization: `Bearer ${token}` } });
  let email: string | null = null;
  if (r.ok) {
    const u = await r.json();
    email = u && u.email && (await clienteAtivo(u.email)) ? String(u.email).toLowerCase() : null;
  } else await r.body?.cancel();
  if (tokens.size > 500) tokens.clear();
  tokens.set(token, { email, ate: Date.now() + 60_000 });
  return email;
}

// limite por assinante (protege a cota grátis): 20 buscas novas por hora
const uso = new Map<string, number[]>();
function podeBuscar(email: string) {
  const agora = Date.now(), l = (uso.get(email) || []).filter((t) => agora - t < 3_600_000);
  if (l.length >= 20) { uso.set(email, l); return false; }
  l.push(agora); uso.set(email, l); return true;
}

// mesmo produto e idioma: 12 h de cache
const cache = new Map<string, { em: number; corpo: unknown }>();

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return json({ erro: "metodo" }, 405);
  try {
    const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    const email = token ? await quem(token) : null;
    if (!email) return json({ erro: "login" }, 401);

    let b: any = {};
    try { b = await req.json(); } catch { /* corpo vazio */ }
    const produto = produtoOk(b && b.produto);
    const idioma = IDIOMAS.includes(b && b.idioma) ? b.idioma : "en";
    if (!produto) return json({ erro: "produto" }, 400);

    const chaveCache = `${normal(produto)}|${idioma}`;
    const c = cache.get(chaveCache);
    if (c && Date.now() - c.em < 43_200_000) return json(c.corpo);

    const KEY = Deno.env.get("YOUTUBE_API_KEY") || "";
    if (!KEY) return json({ erro: "sem_chave" }, 503);
    if (!podeBuscar(email)) return json({ erro: "limite" }, 429);

    const q = new URLSearchParams({
      part: "snippet", type: "video", maxResults: "15", videoEmbeddable: "true", safeSearch: "strict",
      order: "relevance", relevanceLanguage: idioma, q: `${produto} ${BUSCA[idioma]}`, key: KEY,
    });
    const r1 = await fetch(`${YT}/search?${q}`);
    if (!r1.ok) {
      const e = await r1.json().catch(() => ({}));
      const motivo = (((e || {}).error || {}).errors || [])[0]?.reason || "";
      return json({ erro: /quota|rateLimit/i.test(motivo) ? "cota" : "youtube" }, r1.status === 403 && /quota|rateLimit/i.test(motivo) ? 429 : 502);
    }
    const s = await r1.json();
    const ids = (s.items || []).map((x: any) => x && x.id && x.id.videoId).filter(Boolean).slice(0, 15);
    let videos: unknown[] = [];
    if (ids.length) {
      const q2 = new URLSearchParams({ part: "snippet,contentDetails,statistics,status", id: ids.join(","), key: KEY });
      const r2 = await fetch(`${YT}/videos?${q2}`);
      if (!r2.ok) { await r2.body?.cancel(); return json({ erro: "youtube" }, 502); }
      videos = escolher((await r2.json()).items || [], produto);
    }
    const corpo = { produto, idioma, em: new Date().toISOString().slice(0, 10), videos };
    if (cache.size > 300) cache.clear();
    cache.set(chaveCache, { em: Date.now(), corpo });
    return json(corpo);
  } catch (_e) {
    return json({ erro: "falha" }, 500);
  }
});
