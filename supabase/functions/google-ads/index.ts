// Campanha em um clique: liga a conta do Google Ads do assinante e sobe a campanha do kit PAUSADA.
// Nada roda nem gasta: a campanha entra pausada e a pessoa ativa no Google Ads quando quiser.
//
// Rotas (POST com o login do site, exceto o retorno do Google):
//  { acao: "conectar" }       -> { url } da tela de permissao do Google (escopo adwords)
//  GET ?code=&state=           -> retorno do Google: guarda o refresh token cifrado e volta pro site (#ads=ok)
//  { acao: "status" }         -> { conectado, contas: [{ id, nome, moeda, teste }] }
//  { acao: "subir", ...kit }  -> cria orcamento, campanha, pais, idioma, negativas, grupo, palavras e anuncio
//                                numa chamada so (tudo ou nada). { testar: true } so valida, nao cria nada.
//  { acao: "desconectar" }    -> revoga o acesso no Google e apaga o token
//
// Publicar: Supabase > Edge Functions > google-ads, com "Verify JWT" DESLIGADO (o retorno do Google
// chega sem login). As outras rotas conferem o login do site aqui dentro.
// Segredos:
//  GOOGLE_ADS_DEVELOPER_TOKEN     token da Central de API (conta de administrador do Google Ads)
//  GOOGLE_OAUTH_CLIENT_ID/SECRET  cliente OAuth "Aplicativo da Web" do projeto no Google Cloud
//  ADS_TOKEN_KEY                  32+ caracteres aleatorios, cifra o refresh token no banco
//  SITE_URL (opcional)            pra onde voltar depois do Google, padrao https://zenspy.tech/
// SUPABASE_URL, SUPABASE_ANON_KEY e SUPABASE_SERVICE_ROLE_KEY ja existem na funcao.
// Tabelas: ads_conexoes e ads_campanhas (schema.sql v23 no repo do robo).
import { createClient } from "npm:@supabase/supabase-js@2";
import { VERSAO_API, validar, montarOperacoes, resumo, erroLegivel } from "./montar.ts";

const env = (k: string) => Deno.env.get(k) || "";
const API = `https://googleads.googleapis.com/${VERSAO_API}`;
const SITE = env("SITE_URL") || "https://zenspy.tech/";
const REDIRECT = `${env("SUPABASE_URL")}/functions/v1/google-ads`;
const LIMITE_DIA = 10; // campanhas por assinante a cada 24h (protege a cota diaria do token)
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const admin = () => createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });

// ---------- cifra do refresh token (AES-GCM) e assinatura do state (HMAC) ----------
const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const deB64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
async function chaveAes() {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(env("ADS_TOKEN_KEY")));
  return crypto.subtle.importKey("raw", h, "AES-GCM", false, ["encrypt", "decrypt"]);
}
async function cifrar(txt: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const c = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await chaveAes(), new TextEncoder().encode(txt)));
  return `${b64(iv)}.${b64(c)}`;
}
async function decifrar(s: string) {
  const [iv, c] = s.split(".");
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: deB64(iv) }, await chaveAes(), deB64(c)));
}
async function assinar(txt: string) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(env("ADS_TOKEN_KEY")), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64(new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(txt))));
}
function iguais(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

// ---------- Google ----------
async function tokenDeAcesso(refresh: string): Promise<string> {
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: env("GOOGLE_OAUTH_CLIENT_ID"), client_secret: env("GOOGLE_OAUTH_CLIENT_SECRET"), refresh_token: refresh, grant_type: "refresh_token" }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw new Error(j.error === "invalid_grant" ? "RECONECTAR" : "GOOGLE_TOKEN");
  return j.access_token;
}
function cabecalhos(acesso: string) {
  return { Authorization: `Bearer ${acesso}`, "developer-token": env("GOOGLE_ADS_DEVELOPER_TOKEN"), "Content-Type": "application/json" };
}

// ---------- quem esta chamando ----------
async function quem(req: Request) {
  const auth = req.headers.get("Authorization") || "";
  const sb = createClient(env("SUPABASE_URL"), env("SUPABASE_ANON_KEY"), { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
  const { data } = await sb.auth.getUser();
  if (!data?.user) return null;
  const { data: cliente } = await sb.rpc("e_cliente");
  return cliente ? data.user : null;
}

async function refreshDo(uid: string) {
  const { data } = await admin().from("ads_conexoes").select("refresh_cifrado").eq("user_id", uid).maybeSingle();
  return data ? await decifrar(data.refresh_cifrado) : null;
}

// ---------- rotas ----------
async function retornoDoGoogle(url: URL) {
  const volta = (s: string) => Response.redirect(`${SITE}#ads=${s}`, 302);
  const code = url.searchParams.get("code"), state = url.searchParams.get("state") || "";
  if (!code) return volta("cancelou");
  const [uid, validade, sig] = state.split(".");
  if (!uid || !sig || !iguais(sig, await assinar(`${uid}.${validade}`)) || Date.now() > Number(validade)) return volta("expirou");
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code, client_id: env("GOOGLE_OAUTH_CLIENT_ID"), client_secret: env("GOOGLE_OAUTH_CLIENT_SECRET"), redirect_uri: REDIRECT, grant_type: "authorization_code" }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.refresh_token) return volta("erro");
  const { error } = await admin().from("ads_conexoes").upsert({ user_id: uid, refresh_cifrado: await cifrar(j.refresh_token), atualizado: new Date().toISOString() });
  return volta(error ? "erro" : "ok");
}

async function contas(refresh: string) {
  const acesso = await tokenDeAcesso(refresh);
  const h = cabecalhos(acesso);
  const r = await fetch(`${API}/customers:listAccessibleCustomers`, { headers: h });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error("ADS"), { corpo: j });
  const ids: string[] = (j.resourceNames || []).map((n: string) => n.split("/")[1]).slice(0, 20);
  const lista = await Promise.all(ids.map(async (id) => {
    const q = await fetch(`${API}/customers/${id}/googleAds:search`, {
      method: "POST", headers: h,
      body: JSON.stringify({ query: "SELECT customer.id, customer.descriptive_name, customer.currency_code, customer.manager, customer.test_account, customer.status FROM customer LIMIT 1" }),
    });
    const c = (await q.json().catch(() => ({}))).results?.[0]?.customer;
    if (!q.ok || !c || c.manager || c.status !== "ENABLED") return null; // conta de administrador nao recebe campanha
    return { id: String(c.id), nome: c.descriptiveName || `Conta ${id}`, moeda: c.currencyCode, teste: !!c.testAccount };
  }));
  return lista.filter(Boolean);
}

async function subir(uid: string, corpo: Record<string, unknown>) {
  const v = validar(corpo as never);
  if (!v.ok) return json({ erro: v.erro }, 400);
  const testar = corpo.testar === true;
  const db = admin();
  if (!testar) {
    const desde = new Date(Date.now() - 86400_000).toISOString();
    const { count } = await db.from("ads_campanhas").select("id", { count: "exact", head: true }).eq("user_id", uid).gte("em", desde);
    if ((count || 0) >= LIMITE_DIA) return json({ erro: `Você já subiu ${LIMITE_DIA} campanhas nas últimas 24 horas. Tenta de novo amanhã.` }, 429);
  }
  const refresh = await refreshDo(uid);
  if (!refresh) return json({ erro: "Conecta tua conta do Google Ads primeiro.", reconectar: true }, 400);
  const acesso = await tokenDeAcesso(refresh);
  const { nome, ops } = montarOperacoes(v.pedido);
  const r = await fetch(`${API}/customers/${v.pedido.conta}/googleAds:mutate`, {
    method: "POST", headers: cabecalhos(acesso),
    body: JSON.stringify({ mutateOperations: ops, validateOnly: testar, responseContentType: "RESOURCE_NAME_ONLY" }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) return json({ erro: erroLegivel(j) }, 400);
  if (testar) return json({ ok: true, testou: true, nome, resumo: resumo(v.pedido) });
  const campanha = (j.mutateOperationResponses || []).map((o: Record<string, { resourceName?: string }>) => o.campaignResult?.resourceName).find(Boolean) || "";
  const campanhaId = campanha.split("/").pop() || "";
  await db.from("ads_campanhas").insert({ user_id: uid, conta: v.pedido.conta, campanha_id: campanhaId, nome, produto: v.pedido.nome, pais: v.pedido.pais });
  return json({ ok: true, nome, campanhaId, resumo: resumo(v.pedido) });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const url = new URL(req.url);
  if (req.method === "GET") return retornoDoGoogle(url);
  if (req.method !== "POST") return json({ erro: "método" }, 405);
  if (!env("GOOGLE_ADS_DEVELOPER_TOKEN") || !env("GOOGLE_OAUTH_CLIENT_ID") || !env("ADS_TOKEN_KEY")) return json({ erro: "A campanha em um clique ainda não foi ligada." }, 503);
  const user = await quem(req);
  if (!user) return json({ erro: "Entra com a tua conta de assinante." }, 401);
  const corpo = await req.json().catch(() => ({})) as Record<string, unknown>;
  try {
    switch (corpo.acao) {
      case "conectar": {
        const validade = String(Date.now() + 15 * 60_000);
        const state = `${user.id}.${validade}.${await assinar(`${user.id}.${validade}`)}`;
        const q = new URLSearchParams({
          client_id: env("GOOGLE_OAUTH_CLIENT_ID"), redirect_uri: REDIRECT, response_type: "code",
          scope: "https://www.googleapis.com/auth/adwords", access_type: "offline", prompt: "consent", include_granted_scopes: "true", state,
        });
        return json({ url: `https://accounts.google.com/o/oauth2/v2/auth?${q}` });
      }
      case "status": {
        const refresh = await refreshDo(user.id);
        if (!refresh) return json({ conectado: false, contas: [] });
        return json({ conectado: true, contas: await contas(refresh) });
      }
      case "subir":
        return await subir(user.id, corpo);
      case "desconectar": {
        const refresh = await refreshDo(user.id);
        if (refresh) await fetch("https://oauth2.googleapis.com/revoke", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ token: refresh }) }).catch(() => {});
        await admin().from("ads_conexoes").delete().eq("user_id", user.id);
        return json({ ok: true });
      }
      default:
        return json({ erro: "ação desconhecida" }, 400);
    }
  } catch (e) {
    const m = (e as Error).message;
    if (m === "RECONECTAR") {
      await admin().from("ads_conexoes").delete().eq("user_id", user.id);
      return json({ erro: "O Google pediu pra conectar a conta de novo.", reconectar: true }, 400);
    }
    if (m === "ADS") return json({ erro: erroLegivel((e as { corpo?: unknown }).corpo) }, 400);
    console.error("google-ads", m);
    return json({ erro: "Algo falhou do lado do Google. Tenta de novo em alguns minutos." }, 502);
  }
});
