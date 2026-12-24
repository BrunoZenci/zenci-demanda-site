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
// Campanha direto na conta (supabase/gestor_campanhas.sql, SÓ COM O SIM DO BRUNO): o Script v4 que aplica recebe também
// as campanhas do kit aprovadas ({novas:[{id,plano}]}, até 3 por execução), cria pausadas e devolve {resultados_camp}.
// Vendas voltam sozinhas (supabase/gestor_vendas.sql, SÓ COM O SIM DO BRUNO): a rede chama
// GET .../zenspy-gestor/venda/<zsv_...>?clique=&valor=&moeda=&pedido=&tipo= a cada venda (o endereço secreto é a senha,
// até 500 por dia); o Script v5 que aplica avisa se a ação "ZenSpy - Compra" existe (conv:"ok") e recebe {vendas},
// sobe como conversão off-line e devolve {resultados_vendas:{ids,ok,msg}}.
// Freio automático (supabase/gestor_freios.sql, SÓ COM O SIM DO BRUNO): o Script v6 que aplica começa cada execução com
// uma chamada leve {leve:true}; a resposta traz os freios armados e diz se o resumo completo já foi hoje (completo).
// O Script confere o prejuízo de cada freio, pausa quando chega na trava e devolve {resultados_freios:[{id,perda,disparou,msg}]}.
// Com o Script de hora em hora, o resumo de 14 dias continua indo 1x por dia (a cada 20 h); nas outras horas, só o freio.
// Reprovação avisa sozinha (supabase/gestor_politica.sql, SÓ COM O SIM DO BRUNO): o Script v7 manda na chamada leve
// {pol:[[campanha, status, [tópicos]]]}, os anúncios ativos reprovados ou limitados, e a função troca as linhas 'pol'.
// O Google mexeu sozinho (supabase/gestor_mudancas.sql, SÓ COM O SIM DO BRUNO): o Script v8 manda na chamada leve
// {mud:[[quando, quem, recurso, operação, campanha, [campos]]]}, e a função troca as linhas 'mud' quando mudou.
// Funil fora do ar (supabase/gestor_funil.sql): o Script v11 manda {funil:[[campanha, página, código, host do link,
// código do link, oferta encerrada]]} depois da chamada leve; a função troca as linhas 'lnk', conta as conferências
// ruins seguidas e devolve {parar:[{id, campanhas}]}: campanhas de freio armado com a página ou o link fora do ar 2x seguidas.
// Acelerador automático (supabase/gestor_acelerador.sql): o Script v13 que aplica recebe no resumo do dia {aceleradores},
// sobe o orçamento da campanha até o teto quando os 3 últimos dias ficaram dentro da meta e devolve {resultados_acel}.
// Meta de CPA automática (supabase/gestor_meta.sql): o Script v15 que aplica recebe no resumo do dia {metas}, põe ou
// ajusta a meta de CPA da campanha (1x a cada 7 dias, entre a meta final e a comissão) e devolve {resultados_metas}.
// "Verify JWT" DESLIGADO (o Script do Google Ads não tem JWT do Supabase; a chave no endereço é a senha).
// Sem segredo novo e sem custo (plano grátis: 500 mil chamadas por mês; 1 chamada por assinante por dia).
import { linhas, campanhas, envio, moedaOk, paraScript, tiposFora, resultados, MAX_ACOES, paraCampanha, MAX_NOVAS, daPostback, paraVenda, MAX_VENDAS, paraFreio, resultadosFreio, MAX_FREIOS, precisaCompleto, politicas, assinaturaPol, mudancas, assinaturaMud, foraPais, aparelhos, valores, horarios, rastreio, redes, qualidadeKw, recursos, paradas, negativasDe, extensoesDe, funil, refazLink, pararFunil, invNovos, paginas, urlsPag, MAX_PAG, paraAcel, resultadosAcel, MAX_ACEL, paraRetirada, MAX_RETIRAR, paraMeta, resultadosMeta, MAX_METAS } from "./logica.ts";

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
async function donoPostback(tok: string): Promise<string | null> {
  if (!/^zsv_[0-9a-f]{48}$/.test(tok)) return null;
  const ks = await rest(`gestor_postback?hash=eq.${await sha256(tok)}&select=email`);
  const k = ks && ks[0];
  if (!k) return null;
  const cs = await rest(`clientes?email=ilike.${enc(String(k.email).replace(/[\\%_*]/g, (c: string) => "\\" + c))}&select=ativo,expira_em&limit=1`);
  if (!ativo(cs && cs[0])) return null;
  rest(`gestor_postback?email=eq.${enc(k.email)}`, { method: "PATCH", body: JSON.stringify({ usado_em: new Date().toISOString() }) }).catch(() => {});
  return String(k.email).toLowerCase();
}
const texto = (t: string, status = 200) => new Response(t, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });
// postback da rede: responde 200 mesmo pra venda repetida (senão a rede tenta de novo sem parar)
async function receberVenda(req: Request, tok: string) {
  let email: string | null = null;
  try { email = await donoPostback(tok); } catch { return texto("banco indisponível", 503); }
  if (!email) return texto("endereço inválido ou assinatura sem acesso", 401);
  const x: any = daPostback(new URL(req.url).searchParams);
  if (x.reembolso) {
    try { await rest("rpc/marcar_reembolso_de", { method: "POST", body: JSON.stringify({ mail: email, itens: [x.reembolso] }) }); } catch { return texto("não consegui gravar agora", 503); }
    return texto("ok: reembolso anotado");
  }
  if (x.ignorar) return texto("ok: " + x.ignorar);
  if (x.erro) return texto(x.erro, 400);
  const e = enc(email), L = x.linha;
  try {
    const hoje = new Date(Date.now() - 864e5).toISOString();
    const n = (await rest(`gestor_vendas?email=eq.${e}&origem=eq.postback&criado_em=gt.${hoje}&select=id&limit=501`)) || [];
    if (n.length > 500) return texto("limite de 500 vendas por dia", 429);
    if (L.pedido && ((await rest(`gestor_vendas?email=eq.${e}&pedido=eq.${enc(L.pedido)}&select=id&limit=1`)) || []).length) return texto("ok: já tinha");
    await rest("gestor_vendas?on_conflict=email,clique,hora", { method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=minimal" }, body: JSON.stringify([{ ...L, email }]) });
  } catch { return texto("não consegui gravar agora", 503); }
  return texto("ok");
}

const json = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json" } });

// aprovadas com mais de 3 dias vencem (os números mudaram); enviada sem resposta em 2 dias vira falhou; o resto
// vai pro Script e passa a "enviada" (só quem ainda está "aprovada": um cancelamento no meio do caminho vence)
async function entregar(email: string, frase = false, desf = false, pal = false, geo = false, hor = false, tit = false, aim = false, rec = false) {   // frase só pro Script v9, desfazer só pro v10, palavra só pro v12, título só pro v23
  const e = enc(email), agora = Date.now();
  const d3 = new Date(agora - 3 * 864e5).toISOString(), d2 = new Date(agora - 2 * 864e5).toISOString();
  await rest(`gestor_acoes?email=eq.${e}&estado=eq.aprovada&criado_em=lt.${d3}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ estado: "vencida" }) });
  await rest(`gestor_acoes?email=eq.${e}&estado=eq.enviada&enviado_em=lt.${d2}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ estado: "falhou", resposta: "O Script não confirmou se aplicou." }) });
  const A = (await rest(`gestor_acoes?email=eq.${e}&estado=eq.aprovada${tiposFora(frase, desf, pal, tit, rec)}&select=id,tipo,campanhas,itens,pct,de&order=id.asc&limit=${MAX_ACOES}`)) || [];
  const ok = A.map((a: any) => paraScript(a, geo, hor, aim)).filter(Boolean) as any[];
  if (!ok.length) return [];
  const marcadas = (await rest(`gestor_acoes?email=eq.${e}&estado=eq.aprovada&id=in.(${ok.map((a) => a.id).join(",")})&select=id`, {
    method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify({ estado: "enviada", enviado_em: new Date().toISOString() }),
  })) || [];
  const ids = new Set(marcadas.map((m: any) => Number(m.id)));
  return ok.filter((a) => ids.has(a.id));
}

// mesma régua das ações: aprovada há mais de 3 dias vence, enviada sem resposta em 2 dias vira falhou. Só o Script v4
// ou mais novo sabe criar campanha; plano que não passa na conferência falha aqui e não vai pra conta.
const V4 = /^v([4-9]|\d{2,})(\D|$)/;
async function entregarCampanhas(email: string) {
  const e = enc(email), agora = Date.now();
  const d3 = new Date(agora - 3 * 864e5).toISOString(), d2 = new Date(agora - 2 * 864e5).toISOString();
  await rest(`gestor_campanhas?email=eq.${e}&estado=eq.aprovada&criado_em=lt.${d3}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ estado: "vencida" }) });
  await rest(`gestor_campanhas?email=eq.${e}&estado=eq.enviada&enviado_em=lt.${d2}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ estado: "falhou", resposta: "O Script não confirmou se criou." }) });
  const A = (await rest(`gestor_campanhas?email=eq.${e}&estado=eq.aprovada&select=id,plano&order=id.asc&limit=${MAX_NOVAS}`)) || [];
  const ok: any[] = [], ruins: number[] = [];
  for (const r of A) { const x = paraCampanha(r); if (x) ok.push(x); else if (Number.isInteger(Number(r.id))) ruins.push(Number(r.id)); }
  if (ruins.length) await rest(`gestor_campanhas?email=eq.${e}&estado=eq.aprovada&id=in.(${ruins.join(",")})`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ estado: "falhou", resposta: "O plano não passou na conferência. Monta de novo no kit." }) });
  if (!ok.length) return [];
  const marcadas = (await rest(`gestor_campanhas?email=eq.${e}&estado=eq.aprovada&id=in.(${ok.map((a) => a.id).join(",")})&select=id`, {
    method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify({ estado: "enviada", enviado_em: new Date().toISOString() }),
  })) || [];
  const ids = new Set(marcadas.map((m: any) => Number(m.id)));
  return ok.filter((a) => ids.has(a.id));
}

// vendas "nova" vão pro Script (mais antigas primeiro); enviada sem resposta em 2 dias vira falhou
async function entregarVendas(email: string) {
  const e = enc(email), d2 = new Date(Date.now() - 2 * 864e5).toISOString();
  await rest(`gestor_vendas?email=eq.${e}&estado=eq.enviada&enviado_em=lt.${d2}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ estado: "falhou", resposta: "O Script não confirmou se subiu." }) });
  const A = (await rest(`gestor_vendas?email=eq.${e}&estado=eq.nova&select=id,clique,hora,valor,moeda&order=hora.asc&limit=${MAX_VENDAS}`)) || [];
  const ok: any[] = [], ruins: number[] = [];
  for (const r of A) { const x = paraVenda(r); if (x) ok.push(x); else if (Number.isInteger(Number(r.id))) ruins.push(Number(r.id)); }
  if (ruins.length) await rest(`gestor_vendas?email=eq.${e}&estado=eq.nova&id=in.(${ruins.join(",")})`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ estado: "falhou", resposta: "Fora dos 90 dias que o Google aceita ou com dado inválido." }) });
  if (!ok.length) return [];
  const marcadas = (await rest(`gestor_vendas?email=eq.${e}&estado=eq.nova&id=in.(${ok.map((a) => a.id).join(",")})&select=id`, {
    method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify({ estado: "enviada", enviado_em: new Date().toISOString() }),
  })) || [];
  const ids = new Set(marcadas.map((m: any) => Number(m.id)));
  return ok.filter((a) => ids.has(a.id));
}
async function vendasLigadas(email: string) {
  const e = enc(email);
  const a = (await rest(`gestor_postback?email=eq.${e}&select=email&limit=1`)) || [];
  if (a.length) return true;
  return ((await rest(`gestor_vendas?email=eq.${e}&select=id&limit=1`)) || []).length > 0;
}
const V5 = /^v([5-9]|\d{2,})(\D|$)/;
const V6 = /^v([6-9]|\d{2,})(\D|$)/;
const V7 = /^v([7-9]|\d{2,})(\D|$)/;
// anúncios reprovados ou limitados que o Script v7 viu agora: troca as linhas 'pol' do assinante só quando mudou
async function gravarPoliticas(email: string, P: any[]) {
  const e = enc(email);
  const velhas = (await rest(`gestor_dias?email=eq.${e}&rel=eq.pol&select=campanha,corresp,txt,cliques`)) || [];
  if (assinaturaPol(velhas) === assinaturaPol(P)) return;
  await rest(`gestor_dias?email=eq.${e}&rel=eq.pol`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
  if (P.length) await rest("gestor_dias?on_conflict=email,rel,dia,campanha,txt,corresp", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(P) });
}
const V17 = /^v(1[7-9]|[2-9]\d|\d{3,})(\D|$)/; const V18 = /^v(1[8-9]|[2-9]\d|\d{3,})(\D|$)/; const V19 = /^v(19|[2-9]\d|\d{3,})(\D|$)/; const V20 = /^v([2-9]\d|\d{3,})(\D|$)/; const V21 = /^v(2[1-9]|[3-9]\d|\d{3,})(\D|$)/; const V22 = /^v(2[2-9]|[3-9]\d|\d{3,})(\D|$)/; const V23 = /^v(2[3-9]|[3-9]\d|\d{3,})(\D|$)/; const V24 = /^v(2[4-9]|[3-9]\d|\d{3,})(\D|$)/; const V25 = /^v(2[5-9]|[3-9]\d|\d{3,})(\D|$)/; const V26 = /^v(2[6-9]|[3-9]\d|\d{3,})(\D|$)/; const V27 = /^v(2[7-9]|[3-9]\d|\d{3,})(\D|$)/; const V28 = /^v(2[8-9]|[3-9]\d|\d{3,})(\D|$)/;
// gasto com gente fora do local escolhido (Script v17): troca as linhas 'geo' do assinante a cada chamada leve
async function gravarForaPais(email: string, P: any[], rel = "geo") {
  const e = enc(email);
  await rest(`gestor_dias?email=eq.${e}&rel=eq.${rel}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
  if (P.length) await rest("gestor_dias?on_conflict=email,rel,dia,campanha,txt,corresp", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(P) });
}
const V8 = /^v([8-9]|\d{2,})(\D|$)/; const V9 = /^v(9|\d{2,})(\D|$)/; const V10 = /^v\d{2,}(\D|$)/; const V11 = /^v(1[1-9]|[2-9]\d|\d{3,})(\D|$)/; const V12 = /^v(1[2-9]|[2-9]\d|\d{3,})(\D|$)/; const V13 = /^v(1[3-9]|[2-9]\d|\d{3,})(\D|$)/;
// o que o Google mudou sozinho nos últimos 14 dias (Script v8): troca as linhas 'mud' do assinante só quando mudou
async function gravarMudancas(email: string, P: any[]) {
  const e = enc(email);
  const velhas = (await rest(`gestor_dias?email=eq.${e}&rel=eq.mud&select=dia,campanha,corresp,txt,cliques`)) || [];
  if (assinaturaMud(velhas) === assinaturaMud(P)) return;
  await rest(`gestor_dias?email=eq.${e}&rel=eq.mud`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
  if (P.length) await rest("gestor_dias?on_conflict=email,rel,dia,campanha,txt,corresp", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(P) });
}
async function linhasFunil(email: string) {
  return (await rest(`gestor_dias?email=eq.${enc(email)}&rel=eq.lnk&select=campanha,txt,corresp,cliques,conv,imp,estado`)) || [];
}
// radar das páginas no ar (ideia 112): md5 de cada página guardada, pro Script só mandar a que mudou
async function hashesPag(email: string) {
  const A = (await rest(`gestor_paginas?email=eq.${enc(email)}&select=url,hash&limit=${MAX_PAG * 3}`)) || [];
  return Object.fromEntries(A.map((r: any) => [String(r.url), String(r.hash)]));
}
async function gravarPaginas(email: string, pag: unknown, urls: unknown, funilL: unknown) {
  const U = urlsPag(urls);
  if (!U) return;
  const P = paginas(pag, email, funilL);
  if (P.length) await rest("gestor_paginas?on_conflict=email,url", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(P) });
  const fora = U.length ? `&url=not.in.(${U.map((u) => '"' + u.replace(/["\\]/g, "") + '"').map(enc).join(",")})` : "";
  await rest(`gestor_paginas?email=eq.${enc(email)}${fora}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
}
async function freiosDe(email: string, moeda: string) {
  const A = (await rest(`gestor_freios?email=eq.${enc(email)}&estado=eq.armado&select=id,campanhas,limite,comissao,moeda,desde,estado&order=id.asc&limit=${MAX_FREIOS}`)) || [];
  return A.map((r: any) => paraFreio(r, moeda)).filter(Boolean);
}
async function gravarFreios(email: string, L: ReturnType<typeof resultadosFreio>) {
  const em = new Date().toISOString();
  for (const r of L) {
    const corpo: any = r.perda === null ? { conferido_em: em } : { perda: r.perda, conferido_em: em };   // freio do funil não sabe a perda
    if (r.disparou) Object.assign(corpo, { estado: "disparou", disparou_em: em, resposta: r.resposta });
    await rest(`gestor_freios?id=eq.${r.id}&email=eq.${enc(email)}&estado=eq.armado`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify(corpo) });
  }
}
async function aceleradoresDe(email: string, moeda: string) {
  const A = (await rest(`gestor_aceleradores?email=eq.${enc(email)}&estado=eq.armado&select=id,campanha,meta,teto,passo,moeda,estado,ultimo_em&order=id.asc&limit=${MAX_ACEL}`)) || [];
  return A.map((r: any) => paraAcel(r, moeda)).filter(Boolean);
}
async function gravarAcel(email: string, L: ReturnType<typeof resultadosAcel>) {
  const em = new Date().toISOString();
  for (const r of L) {
    const corpo: any = { conferido_em: em, resposta: r.resposta };
    if (r.orc !== null) corpo.orcamento = r.orc;
    if (r.subiu) {
      const v = (await rest(`gestor_aceleradores?id=eq.${r.id}&email=eq.${enc(email)}&select=subidas`)) || [];
      Object.assign(corpo, { ultimo_em: r.dia, subidas: (Number(v[0] && v[0].subidas) || 0) + 1 });
    }
    await rest(`gestor_aceleradores?id=eq.${r.id}&email=eq.${enc(email)}&estado=eq.armado`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify(corpo) });
  }
}

async function metasDe(email: string, moeda: string) {
  const M = (await rest(`gestor_metas?email=eq.${enc(email)}&estado=eq.armado&select=id,campanha,empate,alvo,moeda,estado,meta_atual,ultimo_em&order=id.asc&limit=${MAX_METAS}`)) || [];
  return M.map((r: any) => paraMeta(r, moeda)).filter(Boolean);
}
async function gravarMeta(email: string, L: ReturnType<typeof resultadosMeta>) {
  const em = new Date().toISOString();
  for (const r of L) {
    const corpo: any = { conferido_em: em, resposta: r.resposta };
    if (r.meta !== null) corpo.meta_atual = r.meta;
    if (r.mudou) {
      const v = (await rest(`gestor_metas?id=eq.${r.id}&email=eq.${enc(email)}&select=mudancas`)) || [];
      Object.assign(corpo, { ultimo_em: r.dia, mudancas: (Number(v[0] && v[0].mudancas) || 0) + 1 });
    }
    await rest(`gestor_metas?id=eq.${r.id}&email=eq.${enc(email)}&estado=eq.armado`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify(corpo) });
  }
}
const V15 = /^v(1[5-9]|[2-9]\d|\d{3,})(\D|$)/;

// Reembolso desfaz a venda (gestor_reembolso.sql): ajuste "pedido" de venda que já subiu vai pro Script v14, que manda
// a retratação; "enviado" sem resposta em 2 dias vira falhou (o painel oferece o arquivo pra subir na mão).
const V14 = /^v(1[4-9]|[2-9]\d|\d{3,})(\D|$)/;
async function entregarRetiradas(email: string) {
  const e = enc(email), agora = Date.now(), d2 = new Date(agora - 2 * 864e5).toISOString();
  await rest(`gestor_vendas?email=eq.${e}&ajuste=eq.enviado&ajuste_em=lt.${d2}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ ajuste: "falhou", ajuste_resp: "O Script não confirmou se tirou." }) });
  const A = (await rest(`gestor_vendas?email=eq.${e}&ajuste=eq.pedido&estado=eq.subiu&select=id,clique,hora,reemb_em&order=hora.asc&limit=${MAX_RETIRAR}`)) || [];
  const ok: any[] = [], fora: number[] = [];
  for (const r of A) { const x: any = paraRetirada(r, agora); if (x.ok) ok.push(x.ok); else if (x.fora && Number.isInteger(Number(r.id))) fora.push(Number(r.id)); }
  if (fora.length) await rest(`gestor_vendas?email=eq.${e}&ajuste=eq.pedido&id=in.(${fora.join(",")})`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ ajuste: "falhou", ajuste_resp: "Passou dos 54 dias em que o Google aceita ajuste, ou dado inválido." }) });
  if (!ok.length) return [];
  const marcadas = (await rest(`gestor_vendas?email=eq.${e}&ajuste=eq.pedido&id=in.(${ok.map((a) => a.id).join(",")})&select=id`, {
    method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify({ ajuste: "enviado", ajuste_em: new Date(agora).toISOString() }),
  })) || [];
  const ids = new Set(marcadas.map((m: any) => Number(m.id)));
  return ok.filter((a) => ids.has(a.id));
}
async function gravarRetiradas(email: string, RR: any) {
  const ids = (Array.isArray(RR.ids) ? RR.ids : []).map(Number).filter((n: number) => Number.isInteger(n) && n > 0).slice(0, MAX_RETIRAR);
  if (!ids.length) return;
  await rest(`gestor_vendas?email=eq.${enc(email)}&ajuste=eq.enviado&id=in.(${ids.join(",")})`, {
    method: "PATCH", headers: { Prefer: "return=minimal" },
    body: JSON.stringify({ ajuste: RR.ok === true ? "retirada" : "falhou", ajuste_resp: String(RR.msg || "").replace(/[\u0000-\u001f<>]+/g, " ").slice(0, 300) }),
  });
}

Deno.serve(async (req) => {
  const partes = new URL(req.url).pathname.split("/").filter(Boolean);
  if (partes[partes.length - 2] === "venda" && (req.method === "GET" || req.method === "POST")) return receberVenda(req, partes[partes.length - 1] || "");
  if (req.method !== "POST") return new Response("Use POST (Script do Google Ads).", { status: 405, headers: { Allow: "POST" } });
  const chave = new URL(req.url).pathname.split("/").filter(Boolean).pop() || "";
  let email: string | null = null;
  try { email = await quemE(chave); } catch { return json({ ok: false, erro: "Banco indisponível, o Script tenta de novo amanhã." }, 503); }
  if (!email) return json({ ok: false, erro: "Chave inválida ou assinatura sem acesso. Cria uma chave nova no ZenSpy (Acesso por IA)." }, 401);
  const tam = Number(req.headers.get("content-length") || 0);
  if (tam > MAX_BYTES) return json({ ok: false, erro: "Resumo grande demais." }, 413);
  let b: any;
  try { b = await req.json(); } catch { return json({ ok: false, erro: "JSON inválido." }, 400); }
  if (b && b.leve === true) {   // começo de cada execução do Script v6: freios armados e se o resumo completo já foi
    let completo = true, freios: any[] = [];
    try {
      const u = (await rest(`gestor_dias?email=eq.${enc(email)}&rel=eq.env&select=em&order=em.desc&limit=1`)) || [];
      completo = precisaCompleto(u[0] && u[0].em);
      if (b.aplica === true && V6.test(String(b.versao || ""))) freios = await freiosDe(email, moedaOk(b.moeda));
    } catch { return json({ ok: false, erro: "Banco indisponível, o Script tenta de novo na próxima execução." }, 503); }
    if (V7.test(String(b.versao || ""))) {   // falhar aqui (tabela sem 'pol' ainda) não atrapalha o freio
      const P = politicas(b.pol, email, moedaOk(b.moeda));
      if (P) await gravarPoliticas(email, P).catch(() => {});
    }
    if (V8.test(String(b.versao || ""))) {   // falhar aqui (tabela sem 'mud' ainda) não atrapalha o resto
      const D = mudancas(b.mud, email, moedaOk(b.moeda));
      if (D) await gravarMudancas(email, D).catch(() => {});
    }
    if (V17.test(String(b.versao || ""))) {   // falhar aqui (tabela sem 'geo' ainda) não atrapalha o resto
      const G = foraPais(b.geo, email, moedaOk(b.moeda));
      if (G) await gravarForaPais(email, G).catch(() => {});
      const A = aparelhos(b.dev, email, moedaOk(b.moeda));
      if (A) await gravarForaPais(email, A, "dev").catch(() => {});
    }
    if (V18.test(String(b.versao || ""))) {   // falhar aqui (tabela sem 'hor' ainda) não atrapalha o resto
      const H = horarios(b.hor, email, moedaOk(b.moeda));
      if (H) await gravarForaPais(email, H, "hor").catch(() => {});
    }
    if (V19.test(String(b.versao || ""))) {   // falhar aqui (tabela sem 'ras' ainda) não atrapalha o resto
      const R = rastreio(b.ras, email, moedaOk(b.moeda));
      if (R) await gravarForaPais(email, R, "ras").catch(() => {});
    }
    if (V20.test(String(b.versao || ""))) {   // falhar aqui (tabela sem 'net' ainda) não atrapalha o resto
      const N = redes(b.net, email, moedaOk(b.moeda));
      if (N) await gravarForaPais(email, N, "net").catch(() => {});
    }
    if (V21.test(String(b.versao || ""))) {   // falhar aqui (tabela sem 'qs' ainda) não atrapalha o resto
      const Q = qualidadeKw(b.qs, email, moedaOk(b.moeda));
      if (Q) await gravarForaPais(email, Q, "qs").catch(() => {});
    }
    if (V22.test(String(b.versao || ""))) {   // falhar aqui (tabela sem 'tit' ainda) não atrapalha o resto
      const T = recursos(b.tit, email, moedaOk(b.moeda));
      if (T) await gravarForaPais(email, T, "tit").catch(() => {});
    }
    if (V24.test(String(b.versao || ""))) {   // falhar aqui (tabela sem 'apa' ainda) não atrapalha o resto
      const A = paradas(b.apa, email, moedaOk(b.moeda));
      if (A) await gravarForaPais(email, A, "apa").catch(() => {});
    }
    if (V27.test(String(b.versao || ""))) {   // falhar aqui (tabela sem 'val' ainda) não atrapalha o resto
      const W = valores(b.val, email, moedaOk(b.moeda));
      if (W) await gravarForaPais(email, W, "val").catch(() => {});
    }
    if (V28.test(String(b.versao || ""))) {   // falhar aqui (tabela sem 'neg' ainda) não atrapalha o resto
      const N = negativasDe(b.neg, email, moedaOk(b.moeda));
      if (N) await gravarForaPais(email, N, "neg").catch(() => {});
      const X = extensoesDe(b.rec, email, moedaOk(b.moeda));
      if (X) await gravarForaPais(email, X, "rec").catch(() => {});
    }
    let VL: any[] = [];
    if (V11.test(String(b.versao || ""))) VL = await linhasFunil(email).catch(() => []);
    let pagHash: Record<string, string> | undefined;
    if (V26.test(String(b.versao || ""))) pagHash = await hashesPag(email).catch(() => undefined);   // sem a tabela: o Script não manda página
    return json({ ok: true, leve: true, completo, freios, refaz_link: refazLink(VL), tem_funil: VL.length > 0, ...(pagHash ? { pag_hash: pagHash } : {}) });
  }
  if (b && Array.isArray(b.funil) && V11.test(String(b.versao || ""))) {   // Script v11: página e link de cada campanha ativa
    let parar: any[] = [], inv: any[] = [];
    try {
      const velhas = await linhasFunil(email), P = funil(b.funil, email, moedaOk(b.moeda), velhas) || [];
      await rest(`gestor_dias?email=eq.${enc(email)}&rel=eq.lnk`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
      if (P.length) await rest("gestor_dias?on_conflict=email,rel,dia,campanha,txt,corresp", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(P) });
      if (b.aplica === true) parar = pararFunil(await freiosDe(email, moedaOk(b.moeda)), P);
      inv = invNovos(P, velhas);
    } catch { return json({ ok: false, erro: "Não consegui gravar a conferência da página agora." }, 503); }
    if (Array.isArray(b.pag_urls) && V26.test(String(b.versao || ""))) await gravarPaginas(email, b.pag, b.pag_urls, b.funil).catch(() => {});   // radar das páginas: falha não derruba o funil
    return json({ ok: true, funil: true, parar, inv });
  }
  if (b && (Array.isArray(b.resultados) || Array.isArray(b.resultados_camp) || Array.isArray(b.resultados_freios) || Array.isArray(b.resultados_acel) || Array.isArray(b.resultados_metas) || (b.resultados_retiradas && typeof b.resultados_retiradas === "object") || (b.resultados_vendas && typeof b.resultados_vendas === "object")) && !b.kw && !b.termo && !b.camp) {   // segunda chamada: o que o Script conseguiu aplicar
    const R = resultados(b.resultados), RC = resultados(b.resultados_camp).map((r) => ({ ...r, estado: r.estado === "aplicada" ? "criada" : r.estado }));
    const em = new Date().toISOString();
    try {
      for (const [tab, L] of [["gestor_acoes", R], ["gestor_campanhas", RC]] as const) {
        for (const r of L) {
          await rest(`${tab}?id=eq.${r.id}&email=eq.${enc(email)}&estado=eq.enviada`, {
            method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ estado: r.estado, resposta: r.resposta, aplicado_em: em }),
          });
        }
      }
      const RV = b.resultados_vendas;
      const ids = (RV && Array.isArray(RV.ids) ? RV.ids : []).map(Number).filter((n: number) => Number.isInteger(n) && n > 0).slice(0, MAX_VENDAS);
      if (ids.length) {
        await rest(`gestor_vendas?email=eq.${enc(email)}&estado=eq.enviada&id=in.(${ids.join(",")})`, {
          method: "PATCH", headers: { Prefer: "return=minimal" },
          body: JSON.stringify({ estado: RV.ok === true ? "subiu" : "falhou", resposta: String(RV.msg || "").replace(/[\u0000-\u001f<>]+/g, " ").slice(0, 300) }),
        });
      }
      await gravarFreios(email, resultadosFreio(b.resultados_freios));
      if (b.resultados_retiradas && typeof b.resultados_retiradas === "object") await gravarRetiradas(email, b.resultados_retiradas).catch(() => {});
      if (Array.isArray(b.resultados_acel)) await gravarAcel(email, resultadosAcel(b.resultados_acel)).catch(() => {});   // tabela ainda sem rodar não atrapalha o resto
      if (Array.isArray(b.resultados_metas)) await gravarMeta(email, resultadosMeta(b.resultados_metas)).catch(() => {});
    } catch { return json({ ok: false, erro: "Não consegui gravar o resultado agora." }, 503); }
    return json({ ok: true, resultados: R.length + RC.length });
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
  let acoes: any[] = [], novas: any[] = [];
  if (b && b.aplica === true) acoes = await entregar(email, V9.test(String(b.versao || "")), V10.test(String(b.versao || "")), V12.test(String(b.versao || "")), V17.test(String(b.versao || "")), V18.test(String(b.versao || "")), V23.test(String(b.versao || "")), V25.test(String(b.versao || "")), V28.test(String(b.versao || ""))).catch(() => []);   // falhar aqui não perde o resumo do dia
  if (b && b.aplica === true && V4.test(String(b.versao || ""))) novas = await entregarCampanhas(email).catch(() => []);
  let vendas: any[] = [], ligadas = false, retiradas: any[] = [];
  if (b && b.aplica === true && V5.test(String(b.versao || ""))) {
    ligadas = await vendasLigadas(email).catch(() => false);
    if (ligadas && b.conv === "ok") vendas = await entregarVendas(email).catch(() => []);
    if (ligadas && b.conv === "ok" && V14.test(String(b.versao || ""))) retiradas = await entregarRetiradas(email).catch(() => []);
  }
  let aceleradores: any[] = [];
  if (b && b.aplica === true && V13.test(String(b.versao || ""))) aceleradores = await aceleradoresDe(email, moeda).catch(() => []);
  let metas: any[] = [];
  if (b && b.aplica === true && V15.test(String(b.versao || ""))) metas = await metasDe(email, moeda).catch(() => []);
  return json({ ok: true, linhas: L.length - 1, campanhas: C.length, acoes, novas, vendas, vendas_ligadas: ligadas, aceleradores, retiradas, metas });
});
