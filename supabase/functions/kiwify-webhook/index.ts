// Webhook da Kiwify -> libera, renova ou encerra o acesso no ZenSpy.
//
// Formato conferido em https://docs.kiwify.com.br/api-reference/webhooks/receiving.md (dez/2026):
//  - POST com JSON; a Kiwify acrescenta ?signature=<HMAC-SHA1 hex do corpo cru, chave = token do webhook>.
//  - webhook_event_type: order_approved, order_refunded, chargeback, subscription_renewed,
//    subscription_canceled, subscription_late (no painel aparecem como compra_aprovada etc.).
//  - Assinatura: Subscription.customer_access.{has_access, access_until} diz ate quando vale o acesso.
//  - O mesmo evento pode chegar mais de uma vez: chave idempotente = order_id + webhook_event_type
//    (renovacao e atraso tambem levam a data do periodo, pra cada mes contar mesmo se o order_id se repetir).
//
// Publicar: Supabase > Edge Functions > kiwify-webhook, com "Verify JWT" DESLIGADO (a Kiwify nao manda JWT).
// Segredo: KIWIFY_TOKEN (token do webhook na Kiwify). Opcional KIWIFY_TOKEN_ANTIGO durante uma troca de token.
// SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY ja existem na funcao. A service role nunca vai pro site.
import { createClient } from "npm:@supabase/supabase-js@2";

const CARENCIA_MS = 3 * 86400_000; // folga apos a data de renovacao (cobranca pode atrasar algumas horas)
const EMAIL_OK = /^[a-z0-9._%+-]{1,64}@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*\.[a-z]{2,}$/;

async function hmacHex(chave: string, corpo: Uint8Array): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(chave), { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, corpo));
  return [...sig].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function iguais(a: string, b: string): boolean { // comparacao em tempo constante
  if (a.length !== b.length) return false;
  let dif = 0;
  for (let i = 0; i < a.length; i++) dif |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return dif === 0;
}

async function assinaturaConfere(corpo: Uint8Array, recebida: string | null): Promise<boolean> {
  if (!recebida) return false;
  const tokens = [Deno.env.get("KIWIFY_TOKEN"), Deno.env.get("KIWIFY_TOKEN_ANTIGO")].filter((t): t is string => !!t);
  for (const t of tokens) if (iguais(await hmacHex(t, corpo), recebida.toLowerCase())) return true;
  return false;
}

// "2026-12-02 14:30" (Brasilia) ou ISO -> Date | null
function data(v: unknown): Date | null {
  if (!v || typeof v !== "string") return null;
  const d = new Date(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(v) ? v.replace(" ", "T") + "-03:00" : v);
  return isNaN(d.getTime()) ? null : d;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("metodo nao permitido", { status: 405 });
  const bruto = new Uint8Array(await req.arrayBuffer());
  if (!(await assinaturaConfere(bruto, new URL(req.url).searchParams.get("signature")))) {
    return new Response("assinatura invalida", { status: 401 });
  }

  let p: any;
  try { p = JSON.parse(new TextDecoder().decode(bruto)); } catch { return new Response("json invalido", { status: 400 }); }

  const evento = String(p.webhook_event_type ?? "");
  const tratados = ["order_approved", "subscription_renewed", "subscription_canceled", "subscription_late", "order_refunded", "chargeback"];
  if (!tratados.includes(evento)) return new Response("evento ignorado", { status: 200 });

  const email = String(p?.Customer?.email ?? p?.customer?.email ?? "").trim().toLowerCase();
  const pedido = String(p.order_id ?? p.subscription_id ?? p?.Subscription?.id ?? "");
  if (!pedido || email.length > 254 || !EMAIL_OK.test(email)) return new Response("e-mail ou pedido invalido", { status: 400 });

  const sub = p?.Subscription ?? {};
  const acesso = sub.customer_access ?? p.customer_access ?? {};
  const ate = data(acesso.access_until) ?? data(sub.next_payment);
  const agora = new Date();

  // decide o acesso
  let ativo: boolean;
  let expira: Date | null;
  if (evento === "order_approved" || evento === "subscription_renewed") {
    ativo = true;
    expira = ate ? new Date(ate.getTime() + CARENCIA_MS) : null; // sem data = sem vencimento ate o proximo aviso
  } else if (evento === "subscription_canceled") {
    // cancelou: vale ate o fim do periodo pago. Reembolso vem com has_access=false.
    const reembolso = p.order_status === "refunded" || acesso.has_access === false;
    ativo = !reembolso && !!ate && ate > agora;
    expira = ativo ? ate : agora;
  } else if (evento === "subscription_late") {
    // cobranca recusada depois do fim do periodo: sem acesso ate pagar (renovacao religa)
    ativo = acesso.has_access === true && !!ate && ate > agora;
    expira = ativo ? ate : agora;
  } else { // order_refunded, chargeback: corta na hora
    ativo = false;
    expira = agora;
  }

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });

  // idempotencia: o mesmo (pedido, evento) so vale uma vez; renovacao/atraso contam uma vez por periodo
  const chave = (evento === "subscription_renewed" || evento === "subscription_late") && ate
    ? `${pedido}|${ate.toISOString().slice(0, 10)}` : pedido;
  const { error: dup } = await db.from("kiwify_eventos").insert({ order_id: chave, evento, email });
  if (dup) {
    if (dup.code === "23505") return new Response("ja processado", { status: 200 });
    console.error("kiwify_eventos", dup.message);
    return new Response("erro", { status: 500 });
  }

  const plano = String(sub?.plan?.name ?? p?.Product?.product_offer_name ?? p?.Product?.product_name ?? "").slice(0, 120) || null;
  const { error } = await db.from("clientes").upsert(
    { email, ativo, expira_em: expira ? expira.toISOString() : null, plano },
    { onConflict: "email" },
  );
  if (error) { // desfaz a marca pra Kiwify poder reenviar
    console.error("clientes", error.message);
    await db.from("kiwify_eventos").delete().eq("order_id", chave).eq("evento", evento);
    return new Response("erro ao gravar", { status: 500 });
  }

  if (ativo) { // garante o usuario de login (ignora se ja existe)
    const { error: e2 } = await db.auth.admin.createUser({ email, email_confirm: true });
    if (e2 && !/already|registered|exists/i.test(e2.message)) console.error("createUser", e2.message);
  }
  console.log(`${evento} ${email} -> ${ativo ? "ativo ate " + (expira?.toISOString() ?? "sem data") : "sem acesso"}`);
  return new Response("ok", { status: 200 });
});
