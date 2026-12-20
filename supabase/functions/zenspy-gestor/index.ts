// Gestor de tráfego automático do ZenSpy: recebe o resumo diário que o Script do Google Ads do assinante
// manda (só leitura da conta dele: palavra/termo, campanha, dia, impressões, cliques, custo, conversões; por
// campanha, status, orçamento e parcela de impressões) e grava em
// public.gestor_dias (supabase/gestor.sql). O Piloto lê de lá e dá a ordem do dia sem subir relatório.
// Endereço: https://<projeto>.supabase.co/functions/v1/zenspy-gestor/<chave zs_...> (a mesma do Acesso por IA).
// Cada chamada confere: chave existe + assinante ativo e não vencido. Apaga as linhas dele com mais de 60 dias.
//
// Publicar (SÓ COM O SIM DO BRUNO): rodar supabase/gestor.sql no SQL Editor e criar a função zenspy-gestor com
// Piloto automático (supabase/gestor_acoes.sql, também SÓ COM O SIM DO BRUNO): o Script v3 com SO_LER = false manda
// aplica: true e recebe as ordens que o assinante aprovou no painel; depois devolve {resultados:[{id,ok,msg}]}.
// "Verify JWT" DESLIGADO (o Script do Google Ads não tem JWT do Supabase; a chave no endereço é a senha).
// Sem segredo novo e sem custo (plano grátis: 500 mil chamadas por mês; 1 chamada por assinante por dia).
import { linhas, campanhas, envio, moedaOk, paraScript, resultados, MAX_ACOES } from "./logica.ts";

const URL_SB = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const CHAVE_OK = /^zs_[0-9a-f]{48}$/;
const MAX_BYTES = 3_000_000;

async function rest(caminho: string, init: RequestInit = {}) {
  const r = await fetch(`${URL_SB}/rest/v1/${caminho}`, {
    ...init,
    headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, "Content-Type": "application/json", ...(init.headers || {}) },
  });
  if (!r.ok) throw new Error(`banco ${r.status}`);
  return r.status === 204 || r.status === 201 ? null : r.json();
}
const enc = encodeURIComponent;
async function sha256(t: string) {
  const b = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)));
  return [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
}
function ativo(c: any) {
  if (!c || !c.ativo) return false;
  return !c.expira_em || new Date(c.expira_em).getTime() > Date.now();
}
async function quemE(chave: string): Promise<string | null> {
  if (!CHAVE_OK.test(chave)) return null;
  const ks = await rest(`chaves_ia?hash=eq.${await sha256(chave)}&select=id,email`);
  const k = ks && ks[0];
  if (!k) return null;
  const cs = await rest(`clientes?email=ilike.${enc(String(k.email).replace(/[\\%_*]/g, (c: string) => "\\" + c))}&select=ativo,expira_em&limit=1`);
  if (!ativo(cs && cs[0])) return null;
  rest(`chaves_ia?id=eq.${k.id}`, { method: "PATCH", body: JSON.stringify({ usado_em: new Date().toISOString() }) }).catch(() => {});
  return String(k.email).toLowerCase();
}
const json = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json" } });

// aprovadas com mais de 3 dias vencem (os números mudaram); enviada sem resposta em 2 dias vira falhou; o resto
// vai pro Script e passa a "enviada" (só quem ainda está "aprovada": um cancelamento no meio do caminho vence)
async function entregar(email: string) {
  const e = enc(email), agora = Date.now();
  const d3 = new Date(agora - 3 * 864e5).toISOString(), d2 = new Date(agora - 2 * 864e5).toISOString();
  await rest(`gestor_acoes?email=eq.${e}&estado=eq.aprovada&criado_em=lt.${d3}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ estado: "vencida" }) });
  await rest(`gestor_acoes?email=eq.${e}&estado=eq.enviada&enviado_em=lt.${d2}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ estado: "falhou", resposta: "O Script não confirmou se aplicou." }) });
  const A = (await rest(`gestor_acoes?email=eq.${e}&estado=eq.aprovada&select=id,tipo,campanhas,itens,pct,de&order=id.asc&limit=${MAX_ACOES}`)) || [];
  const ok = A.map(paraScript).filter(Boolean) as any[];
  if (!ok.length) return [];
  const marcadas = (await rest(`gestor_acoes?email=eq.${e}&estado=eq.aprovada&id=in.(${ok.map((a) => a.id).join(",")})&select=id`, {
    method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify({ estado: "enviada", enviado_em: new Date().toISOString() }),
  })) || [];
  const ids = new Set(marcadas.map((m: any) => Number(m.id)));
  return ok.filter((a) => ids.has(a.id));
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Use POST (Script do Google Ads).", { status: 405, headers: { Allow: "POST" } });
  const chave = new URL(req.url).pathname.split("/").filter(Boolean).pop() || "";
  let email: string | null = null;
  try { email = await quemE(chave); } catch { return json({ ok: false, erro: "Banco indisponível, o Script tenta de novo amanhã." }, 503); }
  if (!email) return json({ ok: false, erro: "Chave inválida ou assinatura sem acesso. Cria uma chave nova no ZenSpy (Acesso por IA)." }, 401);
  const tam = Number(req.headers.get("content-length") || 0);
  if (tam > MAX_BYTES) return json({ ok: false, erro: "Resumo grande demais." }, 413);
  let b: any;
  try { b = await req.json(); } catch { return json({ ok: false, erro: "JSON inválido." }, 400); }
  if (b && Array.isArray(b.resultados) && !b.kw && !b.termo && !b.camp) {   // segunda chamada: o que o Script conseguiu aplicar
    const R = resultados(b.resultados), em = new Date().toISOString();
    try {
      for (const r of R) {
        await rest(`gestor_acoes?id=eq.${r.id}&email=eq.${enc(email)}&estado=eq.enviada`, {
          method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ estado: r.estado, resposta: r.resposta, aplicado_em: em }),
        });
      }
    } catch { return json({ ok: false, erro: "Não consegui gravar o resultado agora." }, 503); }
    return json({ ok: true, resultados: R.length });
  }
  const moeda = moedaOk(b && b.moeda);
  const agora = new Date(), em = agora.toISOString();
  const L = [...linhas("kw", b && b.kw, email, moeda, agora, em), ...linhas("termo", b && b.termo, email, moeda, agora, em)];
  const C = campanhas(b && b.camp, email, moeda, agora, em);
  L.push(envio(email, moeda, b && b.versao, L.length + C.length, agora, em));   // o painel sabe que o Script rodou hoje
  try {
    // PostgREST pede as mesmas colunas em cada lote: palavras, termos e envio num; campanhas no outro
    for (const G of [L, C]) {
      for (let i = 0; i < G.length; i += 1000) {
        await rest("gestor_dias?on_conflict=email,rel,dia,campanha,txt,corresp", {
          method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(G.slice(i, i + 1000)),
        });
      }
    }
    const corte = new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10);
    await rest(`gestor_dias?email=eq.${enc(email)}&dia=lt.${corte}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
  } catch { return json({ ok: false, erro: "Não consegui gravar agora, o Script tenta de novo amanhã." }, 503); }
  let acoes: any[] = [];
  if (b && b.aplica === true) acoes = await entregar(email).catch(() => []);   // falhar aqui não perde o resumo do dia
  return json({ ok: true, linhas: L.length - 1, campanhas: C.length, acoes });
});
