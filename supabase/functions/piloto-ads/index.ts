// Piloto automático do Google Ads, MODO SUGESTÃO: lê a campanha que o ZenSpy criou na conta do assinante e
// aplica só as ações que ELE escolhe na tela, com um clique. Nada roda sozinho aqui: não tem agendamento.
//
// Rotas (POST com o login do site):
//  { acao: "campanhas" }                         -> as campanhas que o ZenSpy criou pra essa pessoa
//  { acao: "ler", campanha, dias }               -> { camp, kw, termo } do período (até 30 dias)
//  { acao: "aplicar", campanha, acoes, teto, testar } -> confere tudo contra uma leitura nova e manda um
//                                                   googleAds:mutate só (tudo ou nada). testar = só valida.
//
// Depende da função google-ads (PR "Campanha em um clique"): ela conecta a conta e guarda o refresh token
// cifrado em ads_conexoes, e registra as campanhas criadas em ads_campanhas. Esta função só LÊ o token,
// com a mesma chave ADS_TOKEN_KEY (o código de decifrar é cópia do de lá; juntar num _shared depois).
// Tabelas desta função: supabase/autopiloto.sql (piloto_uso).
//
// Publicar: Supabase > Edge Functions > piloto-ads, com "Verify JWT" ligado (todas as rotas pedem login).
// Segredos (os mesmos da google-ads): GOOGLE_OAUTH_CLIENT_ID/SECRET, ADS_TOKEN_KEY. GOOGLE_ADS_DEVELOPER_TOKEN
// é opcional: desde set/2026 o Google ignora o token e usa o nível de acesso do projeto do Cloud.
import { createClient } from "npm:@supabase/supabase-js@2";
import { VERSAO_API, consultas, consultasEstado, lerRespostas, montarAcoes, erroLegivel } from "./ops.ts";

const env = (k: string) => Deno.env.get(k) || "";
const API = `https://googleads.googleapis.com/${VERSAO_API}`;
const LEITURAS_DIA = 40;   // por assinante a cada 24h (cada leitura usa 3 operações da cota do projeto)
const APLICAR_DIA = 20;    // envios por assinante a cada 24h
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const admin = () => createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });

// ---------- token (cópia da google-ads) ----------
const deB64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
async function decifrar(s: string) {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(env("ADS_TOKEN_KEY")));
  const k = await crypto.subtle.importKey("raw", h, "AES-GCM", false, ["decrypt"]);
  const [iv, c] = s.split(".");
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: deB64(iv) }, k, deB64(c)));
}
async function acessoDe(uid: string) {
  const { data } = await admin().from("ads_conexoes").select("refresh_cifrado").eq("user_id", uid).maybeSingle();
  if (!data) throw new Error("SEM_CONEXAO");
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: env("GOOGLE_OAUTH_CLIENT_ID"), client_secret: env("GOOGLE_OAUTH_CLIENT_SECRET"), refresh_token: await decifrar(data.refresh_cifrado), grant_type: "refresh_token" }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw new Error(j.error === "invalid_grant" ? "RECONECTAR" : "GOOGLE_TOKEN");
  return j.access_token as string;
}
function cabecalhos(acesso: string): Record<string, string> {
  const h: Record<string, string> = { Authorization: `Bearer ${acesso}`, "Content-Type": "application/json" };
  if (env("GOOGLE_ADS_DEVELOPER_TOKEN")) h["developer-token"] = env("GOOGLE_ADS_DEVELOPER_TOKEN");
  return h;
}

async function quem(req: Request) {
  const auth = req.headers.get("Authorization") || "";
  const sb = createClient(env("SUPABASE_URL"), env("SUPABASE_ANON_KEY"), { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
  const { data } = await sb.auth.getUser();
  if (!data?.user) return null;
  const { data: cliente } = await sb.rpc("e_cliente");
  return cliente ? data.user : null;
}

// conta o uso nas últimas 24h e registra este (tipo: 'ler' | 'aplicar')
async function dentroDoLimite(uid: string, tipo: string, max: number, ops = 0) {
  const db = admin();
  const desde = new Date(Date.now() - 86400_000).toISOString();
  const { count } = await db.from("piloto_uso").select("id", { count: "exact", head: true }).eq("user_id", uid).eq("tipo", tipo).gte("em", desde);
  if ((count || 0) >= max) return false;
  await db.from("piloto_uso").insert({ user_id: uid, tipo, ops });
  return true;
}

// só campanha que o ZenSpy criou pra essa pessoa
async function campanhaDe(uid: string, id: unknown) {
  if (!/^\d{1,18}$/.test(String(id ?? ""))) return null;
  const { data } = await admin().from("ads_campanhas").select("id, conta, campanha_id, produto, pais").eq("user_id", uid).eq("id", id).maybeSingle();
  return data && /^\d+$/.test(data.campanha_id) ? data : null;
}

// deno-lint-ignore no-explicit-any
async function buscar(conta: string, acesso: string, query: string): Promise<any[]> {
  // deno-lint-ignore no-explicit-any
  const out: any[] = [];
  let pageToken = "";
  for (let i = 0; i < 5; i++) {   // até 5 páginas: campanha de teste nunca chega perto disso
    const r = await fetch(`${API}/customers/${conta}/googleAds:search`, { method: "POST", headers: cabecalhos(acesso), body: JSON.stringify(pageToken ? { query, pageToken } : { query }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error("ADS"), { corpo: j });
    out.push(...(j.results || []));
    if (!j.nextPageToken) break;
    pageToken = j.nextPageToken;
  }
  return out;
}

const dia = (d: Date) => d.toISOString().slice(0, 10);
async function ler(c: { conta: string; campanha_id: string }, acesso: string, dias: number) {
  const ate = new Date(), desde = new Date(Date.now() - (dias - 1) * 86400_000);
  const q = consultas(c.campanha_id, dia(desde), dia(ate));
  const [kw, termo, camp] = await Promise.all([buscar(c.conta, acesso, q.kw), buscar(c.conta, acesso, q.termo), buscar(c.conta, acesso, q.camp)]);
  return lerRespostas({ kw, termo, camp });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ erro: "método" }, 405);
  if (!env("GOOGLE_OAUTH_CLIENT_ID") || !env("ADS_TOKEN_KEY")) return json({ erro: "O piloto automático ainda não foi ligado." }, 503);
  const user = await quem(req);
  if (!user) return json({ erro: "Entra com a tua conta de assinante." }, 401);
  const corpo = await req.json().catch(() => ({})) as Record<string, unknown>;
  try {
    if (corpo.acao === "campanhas") {
      const { data } = await admin().from("ads_campanhas").select("id, conta, campanha_id, nome, produto, pais, em").eq("user_id", user.id).order("em", { ascending: false }).limit(50);
      return json({ campanhas: data || [] });
    }
    const c = await campanhaDe(user.id, corpo.campanha);
    if (!c) return json({ erro: "Essa campanha não foi criada pelo ZenSpy na tua conta." }, 404);
    if (corpo.acao === "ler") {
      const dias = Math.min(30, Math.max(1, Math.round(Number(corpo.dias) || 14)));
      if (!await dentroDoLimite(user.id, "ler", LEITURAS_DIA)) return json({ erro: `Você já leu ${LEITURAS_DIA} vezes nas últimas 24 horas. O Google só atualiza os números algumas vezes por dia.` }, 429);
      const lido = await ler(c, await acessoDe(user.id), dias);
      return json({ ok: true, produto: c.produto, pais: c.pais, dias, ...lido });
    }
    if (corpo.acao === "aplicar") {
      const testar = corpo.testar === true;
      const acesso = await acessoDe(user.id);
      const q = consultasEstado(c.campanha_id);   // leitura nova: confere status e orçamento de agora
      const [kw, camp] = await Promise.all([buscar(c.conta, acesso, q.kw), buscar(c.conta, acesso, q.camp)]);
      const lido = lerRespostas({ kw, camp });
      const m = montarAcoes(c.conta, lido, corpo.acoes, Number(corpo.teto) || 0);
      if (!m.ok) return json({ erro: m.erro }, 400);
      if (!testar && !await dentroDoLimite(user.id, "aplicar", APLICAR_DIA, m.ops.length)) return json({ erro: `Você já aplicou ${APLICAR_DIA} vezes nas últimas 24 horas.` }, 429);
      const r = await fetch(`${API}/customers/${c.conta}/googleAds:mutate`, {
        method: "POST", headers: cabecalhos(acesso),
        body: JSON.stringify({ mutateOperations: m.ops, validateOnly: testar, responseContentType: "RESOURCE_NAME_ONLY" }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return json({ erro: erroLegivel(j) }, 400);
      return json({ ok: true, testou: testar, feitas: m.ops.length });
    }
    return json({ erro: "ação desconhecida" }, 400);
  } catch (e) {
    const msg = (e as Error).message;
    if (msg === "SEM_CONEXAO") return json({ erro: "Conecta tua conta do Google Ads primeiro.", reconectar: true }, 400);
    if (msg === "RECONECTAR") return json({ erro: "O Google pediu pra conectar a conta de novo.", reconectar: true }, 400);
    if (msg === "SEM_CAMPANHA") return json({ erro: "Não achei essa campanha na conta. Ela foi removida no Google Ads?" }, 404);
    if (msg === "ADS") return json({ erro: erroLegivel((e as { corpo?: unknown }).corpo) }, 400);
    console.error("piloto-ads", msg);
    return json({ erro: "Algo falhou do lado do Google. Tenta de novo em alguns minutos." }, 502);
  }
});
