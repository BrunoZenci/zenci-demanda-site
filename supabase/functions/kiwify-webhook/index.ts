// Webhook da Kiwify -> libera ou bloqueia o acesso no ZenSpy.
// Deploy:  supabase functions deploy kiwify-webhook --no-verify-jwt
// Segredos: supabase secrets set KIWIFY_TOKEN=<token do webhook> (SUPABASE_URL e
//           SUPABASE_SERVICE_ROLE_KEY ja existem na funcao). A service role NUNCA vai pro front.
// Na Kiwify: Apps > Webhooks > URL = https://<projeto>.supabase.co/functions/v1/kiwify-webhook
// CONFIRME na documentacao da Kiwify o formato exato da assinatura e dos eventos
// (aqui: HMAC-SHA1 do corpo, token = KIWIFY_TOKEN, enviada em ?signature=...).
import { createClient } from "npm:@supabase/supabase-js@2";

const LIBERA = new Set(["order_approved", "subscription_renewed"]);
const BLOQUEIA = new Set(["order_refunded", "chargeback", "subscription_canceled", "subscription_late"]);
const CARENCIA_DIAS = 3; // folga depois da proxima cobranca

async function assinaturaConfere(corpo: string, recebida: string | null): Promise<boolean> {
  const token = Deno.env.get("KIWIFY_TOKEN");
  if (!token || !recebida) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(token), { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
  const esperada = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(corpo)));
  const hex = [...esperada].map((b) => b.toString(16).padStart(2, "0")).join("");
  if (hex.length !== recebida.length) return false;
  let dif = 0; // comparacao em tempo constante
  for (let i = 0; i < hex.length; i++) dif |= hex.charCodeAt(i) ^ recebida.charCodeAt(i);
  return dif === 0;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("metodo nao permitido", { status: 405 });
  const corpo = await req.text();
  const assinatura = new URL(req.url).searchParams.get("signature");
  if (!(await assinaturaConfere(corpo, assinatura))) return new Response("assinatura invalida", { status: 401 });

  let p: any;
  try { p = JSON.parse(corpo); } catch { return new Response("json invalido", { status: 400 }); }

  const evento: string = p.webhook_event_type ?? p.order_status ?? "";
  const email: string = String(p?.Customer?.email ?? "").trim().toLowerCase();
  const orderId: string = String(p.order_id ?? p?.Subscription?.id ?? "");
  const EMAIL_OK = /^[a-z0-9._%+-]{1,64}@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*.[a-z]{2,}$/i;
  if (!orderId || email.length > 254 || !EMAIL_OK.test(email)) return new Response("e-mail ou pedido invalido", { status: 400 });
  if (!LIBERA.has(evento) && !BLOQUEIA.has(evento)) return new Response("evento ignorado", { status: 200 });

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  // idempotencia: a Kiwify reenvia; o mesmo (pedido, evento) so vale uma vez
  const { error: dup } = await db.from("kiwify_eventos").insert({ order_id: orderId, evento });
  if (dup) return new Response(dup.code === "23505" ? "ja processado" : "erro", { status: dup.code === "23505" ? 200 : 500 });

  const ativo = LIBERA.has(evento);
  const prox = p?.Subscription?.next_payment ? new Date(p.Subscription.next_payment) : null;
  const expira_em = ativo && prox ? new Date(prox.getTime() + CARENCIA_DIAS * 86400_000).toISOString() : null;

  const { error } = await db.from("clientes").upsert({ email, ativo, expira_em }, { onConflict: "email" });
  if (error) { // desfaz a marca pra Kiwify poder reenviar
    await db.from("kiwify_eventos").delete().eq("order_id", orderId).eq("evento", evento);
    return new Response("erro ao gravar", { status: 500 });
  }

  if (ativo) { // cria o usuario de login (idempotente: ignora se ja existe)
    const { error: e2 } = await db.auth.admin.createUser({ email, email_confirm: true });
    if (e2 && !/already|registered|exists/i.test(e2.message)) console.error("createUser", e2.message);
  }
  return new Response("ok", { status: 200 });
});
