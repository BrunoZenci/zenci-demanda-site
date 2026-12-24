// Acesso por IA do ZenSpy: servidor MCP (Model Context Protocol) pra o assinante consultar o radar
// direto do Claude, do ChatGPT ou de outro app de IA que aceite conector MCP.
//
// Dois jeitos de entrar:
//  1) Login do ZenSpy (OAuth, oauth.ts): o assinante cola https://<projeto>.supabase.co/functions/v1/zenspy-ia
//     e o app abre a tela de login do ZenSpy. Precisa do "OAuth Server" ligado no Supabase.
//  2) Chave (apps sem login): https://<projeto>.supabase.co/functions/v1/zenspy-ia/<chave>
// A chave (zs_...) e criada pelo proprio assinante no site (supabase/ia.sql, funcao criar_chave_ia);
// no banco fica so o sha256 dela. Cada chamada confere: chave existe + cliente ativo + nao vencido.
// So le o que o assinante ja ve no painel: produtos ativos, palavras e anuncios. Nada de outros clientes.
//
// Publicar (SO COM O SIM DO BRUNO): rodar supabase/ia.sql no SQL Editor e criar a funcao zenspy-ia
// com "Verify JWT" DESLIGADO (o app de IA nao manda JWT do Supabase; a chave no endereco e a senha).
// SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY ja existem na funcao. Sem segredo novo e sem custo:
// o plano gratis do Supabase inclui 500 mil chamadas de Edge Function por mes.
import {
  detalhe, erroRpc, escolherAnunciar, veteranosIA, minhaConta, escalarConta, termosConta, escondidoConta, duplicadasConta, cortesConta, bloqueiosConta, quedasConta, precoErradoConta, linkPaginaConta, rastreioConta, naoApareceConta, produtoDaCampanha, montarCampanha, melhorTier1, paisDe, aplicarMarca, aplicarSazon, sitesProdutor, FERRAMENTAS, INSTRUCOES, radar, reguaDe, respostaAnunciar, resultadoFerramenta, VERSOES,
} from "./logica.ts";
import { ativo, desafio, ehMetadados, metadados, tokenDe } from "./oauth.ts";

const URL_SB = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY") || "";
const COLS = "id,nome,plataforma,categoria,sinal_venda,sinal_nome,conversao,payout,nome_confuso,ofertas,tipo,paises,coleta,mensal";
const CHAVE_OK = /^zs_[0-9a-f]{48}$/;

async function rest(caminho: string, init: RequestInit = {}) {
  const r = await fetch(`${URL_SB}/rest/v1/${caminho}`, {
    ...init,
    headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, "Content-Type": "application/json", ...(init.headers || {}) },
  });
  if (!r.ok) throw new Error(`banco ${r.status}`);
  return r.status === 204 ? null : r.json();
}
const enc = encodeURIComponent;

async function sha256(t: string) {
  const b = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)));
  return [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
}

// devolve o e-mail do assinante dono da chave, se ele ainda tem acesso
async function quemE(chave: string): Promise<string | null> {
  if (!CHAVE_OK.test(chave)) return null;
  const h = await sha256(chave);
  const ks = await rest(`chaves_ia?hash=eq.${h}&select=id,email`);
  const k = ks && ks[0];
  if (!k) return null;
  if (!(await clienteAtivo(k.email))) return null;
  rest(`chaves_ia?id=eq.${k.id}`, { method: "PATCH", body: JSON.stringify({ usado_em: new Date().toISOString() }) }).catch(() => {});
  return k.email;
}

async function clienteAtivo(email: string) {
  const cs = await rest(`clientes?email=ilike.${enc(email.replace(/[\\%_*]/g, (c: string) => "\\" + c))}&select=ativo,expira_em&limit=1`);
  return ativo(cs && cs[0]);
}

// Login do ZenSpy: o Supabase Auth confere o token (assinatura, validade e se a sessao nao foi revogada)
// e devolve o e-mail; depois confere a assinatura. 1 min de memoria pra nao bater no Auth a cada pergunta.
const tokens = new Map<string, { email: string | null; ate: number }>();
async function quemPeloToken(token: string): Promise<string | null> {
  const h = await sha256(token);
  const m = tokens.get(h);
  if (m && m.ate > Date.now()) return m.email;
  const r = await fetch(`${URL_SB}/auth/v1/user`, { headers: { apikey: ANON || SERVICE, Authorization: `Bearer ${token}` } });
  let email: string | null = null;
  if (r.ok) {
    const u = await r.json();
    email = u && u.email && (await clienteAtivo(u.email)) ? String(u.email) : null;
  } else if (r.status !== 401 && r.status !== 403) {
    throw new Error(`auth ${r.status}`);
  } else { await r.body?.cancel(); }
  if (tokens.size > 500) tokens.clear();
  tokens.set(h, { email, ate: Date.now() + 60_000 });
  return email;
}

async function reguaDo(email: string) {
  try {
    // preferencias guarda a regua pessoal (mesma do painel), com o e-mail em minusculas
    const r = await rest(`preferencias?email=eq.${enc(email.toLowerCase())}&select=regua&limit=1`);
    return reguaDe(r && r[0] && r[0].regua);
  } catch { return reguaDe(null); }
}

let cache: { em: number; lista: any[] } | null = null; // a coleta muda 1x por semana; 10 min de cache basta
async function produtos() {
  if (cache && Date.now() - cache.em < 600_000) return cache.lista;
  const out: any[] = [];
  for (let i = 0; i < 10; i++) {
    const pg = await rest(`produtos?select=${COLS}&ativo=not.is.false&order=id`, { headers: { Range: `${i * 1000}-${i * 1000 + 999}` } });
    out.push(...(pg || []));
    if (!pg || pg.length < 1000) break;
  }
  cache = { em: Date.now(), lista: out };
  return out;
}

// resultado real dos assinantes (soma anônima por produto e país, só com 5+ assinantes; supabase/comunidade.sql)
let comu: { em: number; lista: any[] } | null = null;
async function comunidade() {
  if (comu && Date.now() - comu.em < 600_000) return comu.lista;
  let lista: any[] = [];
  try { lista = (await rest("rpc/resultados_comunidade", { method: "POST", body: "{}" })) || []; } catch (_) { lista = []; }   // sem o SQL: fica vazio
  comu = { em: Date.now(), lista };
  return lista;
}

async function chamar(nome: string, args: any, email: string) {
  const rg = await reguaDo(email);
  if (nome === "radar") return radar(await produtos(), args || {}, rg);
  if (nome === "produto") {
    const alvo = String((args && args.nome) || "").trim().toLowerCase();
    if (!alvo) throw new Error("Diga o nome do produto.");
    const lista = await produtos();
    const p = lista.find((x) => String(x.nome).toLowerCase() === alvo) || lista.find((x) => String(x.nome).toLowerCase().includes(alvo));
    if (!p) return `Não achei "${args.nome}" no radar. Use a ferramenta radar com busca pra ver os nomes parecidos.`;
    const [pal, ads, cm] = await Promise.all([
      rest(`palavras?produto_id=eq.${p.id}&select=palavra,pais,volume,cpc_baixo,cpc_alto&order=volume.desc.nullslast&limit=200`),
      rest(`anuncios?produto_id=eq.${p.id}&select=dominio,pais,data,titulo,descricao,posicao&order=data.desc&limit=200`),
      comunidade(),
    ]);
    return detalhe(p, pal || [], ads || [], rg, (cm || []).filter((r: any) => +r.produto_id === +p.id));
  }
  if (nome === "montar_campanha") {
    // ideia 130: o kit da campanha pela IA (o mesmo do painel), só leitura
    const alvo = String((args && args.nome) || "").trim().toLowerCase();
    if (!alvo) throw new Error("Diga o nome do produto.");
    const lista = await produtos();
    const p = lista.find((x) => String(x.nome).toLowerCase() === alvo) || lista.find((x) => String(x.nome).toLowerCase().includes(alvo));
    if (!p) return `Não achei "${args.nome}" no radar. Use a ferramenta radar com busca pra ver os nomes parecidos.`;
    const cc = args.pais ? paisDe(args.pais) : melhorTier1(p);
    if (!cc || !["US", "GB", "CA", "AU", "NZ", "IE"].includes(cc)) return "Diga um país Tier 1 (Estados Unidos, Reino Unido, Canadá, Austrália, Nova Zelândia ou Irlanda): esse produto ainda não tem dado em nenhum deles.";
    const pid = +p.id, rpcPid = JSON.stringify({ p_produto: pid });
    const [pal, neg, pc, cm] = await Promise.all([
      rest(`palavras?produto_id=eq.${pid}&pais=eq.${cc}&select=palavra,pais,volume&order=volume.desc.nullslast&limit=200`).catch(() => []),
      rest("rpc/negativas_comunidade", { method: "POST", body: rpcPid }).catch(() => []),
      rest("rpc/palavras_comunidade", { method: "POST", body: rpcPid }).catch(() => []),
      comunidade(),
    ]);
    return montarCampanha(p, cc, pal || [], neg || [], pc || [], cm || [], args || {});
  }
  if (nome === "minha_conta") {
    // ideia 129: só as linhas da conta do próprio assinante (o e-mail vem da chave ou do login, nunca do pedido)
    const em = enc(email.toLowerCase()), desde = new Date(Date.now() - 15 * 864e5).toISOString().slice(0, 10);
    const cols = "rel,dia,campanha,cliques,custo,conv,imp,orc,perd_orc,estado,moeda";
    let rows = await rest(`gestor_dias?email=eq.${em}&rel=eq.camp&dia=gte.${desde}&select=${cols}&limit=3000`);
    if (!rows || !rows.length) rows = await rest(`gestor_dias?email=eq.${em}&rel=eq.kw&dia=gte.${desde}&select=${cols}&limit=5000`);
    const desde14 = new Date(Date.now() - 14 * 864e5).toISOString();
    const [acoes, vendas] = await Promise.all([
      rest(`gestor_acoes?email=eq.${em}&criado_em=gte.${desde14}&select=estado&limit=500`).catch(() => []),
      rest(`gestor_vendas?email=eq.${em}&criado_em=gte.${desde14}&select=estado&limit=1000`).catch(() => []),
    ]);
    const P = await produtos(), CM = await comunidade();
    const res: any = minhaConta(rows || [], P, { acoes: acoes || [], vendas: vendas || [], comu: CM });   // 133: régua pela conversão real
    // ideia 134: campanha que vende dentro da meta ganha o próximo país (lucro real de quem testou + mês que vem)
    const ids = [...new Set((res.campanhas || []).filter((c: any) => ["segurar", "subir_orcamento"].includes(c.veredito)).map((c: any) => +(produtoDaCampanha(c.campanha, P) || {}).id).filter((n: number) => Number.isFinite(n)))];
    let mpDe: Record<string, any> = {};
    if (ids.length) { try { for (const x of (await rest(`produtos?id=in.(${ids.join(",")})&select=id,mensal_paises`)) || []) mpDe[x.id] = x.mensal_paises; } catch (_) { mpDe = {}; } }
    escalarConta(res, P, CM, mpDe);
    // ideia 142: campanha de produto que vendia e caiu nos 3 últimos dias, com onde olhar (régua do painel, ideia 93)
    if (res.ligada) { try { const Q = quedasConta(rows || [], P, res.moeda || "USD"); if (Q.length) res.vendia_e_caiu = { o_que_e: "Campanhas de produto que vendiam e cujas vendas por dia caíram pela metade ou mais nos 3 últimos dias que o Script mandou, contra os dias antes. No painel do ZenSpy o mesmo aviso cruza com troca de checkout, preço e anunciante novo no produto.", campanhas: Q }; } catch (_) { /* segue sem */ } }
    // ideia 135: termos que só gastam viram negativa e termos que venderam viram palavra (relatório de termos do Script)
    if (res.ligada) {
      try {
        const [ter, kw] = await Promise.all([
          rest(`gestor_dias?email=eq.${em}&rel=eq.termo&dia=gte.${desde}&select=campanha,txt,corresp,cliques,custo,conv&limit=5000`),
          rest(`gestor_dias?email=eq.${em}&rel=eq.kw&dia=gte.${desde}&select=campanha,txt,corresp,cliques,custo,conv&limit=5000`),
        ]);
        const T = termosConta(ter || [], kw || [], P);
        if (T.length) res.termos_da_conta = { o_que_e: "Buscas reais das tuas campanhas nos últimos 15 dias. No painel do ZenSpy, a ordem do dia põe essas negativas e palavras na conta em um toque, se o Piloto estiver ligado.", produtos: T };
        // ideia 136: o que a ampla gastou em buscas que o Google esconde do relatório de termos (só conta em dólar)
        const E = res.moeda && res.moeda !== "USD" ? [] : escondidoConta(ter || [], kw || [], P);
        if (E.length) res.gasto_escondido_da_ampla = { o_que_e: "O Google só mostra no relatório de termos a busca que bastante gente fez. O que a palavra ampla gastou além do que os termos dela mostram foi pra busca escondida, sem venda, que não dá pra negativar.", campanhas: E };
        // ideia 139: a mesma palavra ligada em 2+ campanhas (só conta em dólar)
        const D = res.moeda && res.moeda !== "USD" ? [] : duplicadasConta(kw || [], P);
        if (D.length) res.palavra_em_duas_campanhas = { o_que_e: "Palavras iguais, no mesmo tipo de correspondência, ligadas em mais de uma campanha nos últimos 15 dias. Fica a que mais vendeu; sem venda, a do clique mais barato.", palavras: D };
        // ideia 141: negativa (da campanha ou de lista compartilhada) que bloqueia palavra da campanha ou busca que vendeu
        try {
          const ng = await rest(`gestor_dias?email=eq.${em}&rel=eq.neg&select=campanha,txt,corresp&limit=3000`);
          const B = bloqueiosConta(ng || [], kw || [], ter || [], P);
          if (B.length) res.negativa_que_bloqueia_o_que_vende = { o_que_e: "Negativas da campanha e das listas compartilhadas (o Script manda) que bloqueiam uma palavra da própria campanha ou uma busca que vendeu nos últimos 15 dias. Negativa de grupo de anúncios fica de fora, porque costuma ser de propósito.", negativas: B };
        } catch (_) { /* sem negativas: segue sem */ }
      } catch (_) { /* sem termos: segue sem */ }
    }
    // ideia 143: preço ou garantia do anúncio que não bate com a página do produtor (títulos que o Script manda x ficha)
    if (res.ligada) {
      try {
        const tit = await rest(`gestor_dias?email=eq.${em}&rel=eq.tit&select=campanha,txt,corresp,imp&limit=3000`);
        const ids2 = [...new Set((tit || []).map((r: any) => +(produtoDaCampanha(r.campanha, P) || {}).id).filter((n: number) => Number.isFinite(n)))].slice(0, 40);
        if (ids2.length) {
          const fs = await rest(`paginas_produtor?produto_id=in.(${ids2.join(",")})&select=produto_id,ficha:sinais->ficha`);
          const pts = (f: any) => f && typeof f === "object" ? Object.keys(f).filter((k) => Array.isArray(f[k]) ? f[k].length : f[k]).length : -1;
          const fichaDe: Record<string, any> = {};
          for (const r of fs || []) if (pts(r.ficha) > pts(fichaDe[r.produto_id])) fichaDe[r.produto_id] = r.ficha;
          const PE = precoErradoConta(tit || [], P, fichaDe);
          if (PE.length) res.anuncio_que_nao_bate_com_a_pagina = { o_que_e: "Títulos e descrições dos teus anúncios (o Script manda) que dizem um preço, uma garantia ou um desconto que a página do produtor não mostra. O Google reprova oferta que a página não confirma, e quem clica esperando um preço e vê outro não compra. Conferido com a página do produtor que o robô leu; se você ajustou o preço à mão no ZenSpy ou o produtor mudou depois, confere na página antes. No painel, com o Piloto ligado, a correção vai pra conta em um toque.", anuncios: PE };
        }
      } catch (_) { /* sem textos ou fichas: segue sem */ }
    }
    // ideia 144: o botão da página no ar paga outra pessoa (página que o Script v26 manda, gestor_paginas)
    if (res.ligada) {
      try {
        const pg = await rest(`gestor_paginas?email=eq.${em}&select=url,html,campanhas&limit=20`);
        const nick = typeof (args || {}).apelido_clickbank === "string" ? String(args.apelido_clickbank).replace(/[^A-Za-z0-9_-]/g, "").slice(0, 40) : "";
        const LP = linkPaginaConta(pg || [], P, nick);
        if (LP.length) res.link_da_pagina_que_paga_outra_pessoa = { o_que_e: `Os links de compra das tuas páginas no ar (o Script manda uma cópia da página que cada campanha abre), conferidos pra ver se a venda cai na tua conta${nick ? ` e se o hoplink usa o apelido ${nick}` : ". Diga o teu apelido da ClickBank pra conferir também os hoplinks"}. Página copiada de outro afiliado, modelo comprado ou site invadido costumam trocar o ID sem você ver: o Google cobra o clique e a comissão vai pra outra conta. Confere com uma compra de teste depois de corrigir.`, paginas: LP };
      } catch (_) { /* sem páginas: segue sem */ }
    }
    // ideia 145: o rastreio da venda (configuração das ações de conversão e envios recusados que o Script lê)
    if (res.ligada) {
      try {
        const ras = await rest(`gestor_dias?email=eq.${em}&rel=eq.ras&select=rel,txt,corresp,cliques,custo,imp,conv&limit=200`);
        const RV = rastreioConta(ras || []);
        if (RV.length) res.rastreio_da_venda = { o_que_e: "Configurações de conversão e envios de venda da tua conta (o Script lê a cada execução). Sem rastreio certo o lance aprende errado e os números de venda desta resposta podem estar acima ou abaixo do real.", avisos: RV, ...(RV.some((v: any) => v.conta_como_venda_sem_ser) ? { atencao_aos_vereditos: "Há conversão principal que não é venda somando: os vereditos e o custo por venda acima podem estar otimistas." } : {}) };
      } catch (_) { /* sem rastreio: segue sem */ }
    }
    // ideia 146: campanha que quase não aparece ou que o Google segura (status que o Script v24 lê)
    if (res.ligada) {
      try {
        const apa = await rest(`gestor_dias?email=eq.${em}&rel=eq.apa&select=rel,campanha,txt,corresp,cliques,conv,imp,custo&limit=300`);
        const NA = naoApareceConta(apa || [], P);
        if (NA.length) res.campanha_que_nao_aparece = { o_que_e: `Campanhas de pesquisa ativas que tiveram menos de 100 impressões em 7 dias ou que o Google está segurando, pelo status e os motivos que o Google dá (o Script lê a cada execução; gasto em ${res.moeda || "USD"}).`, campanhas: NA };
      } catch (_) { /* sem status: segue sem */ }
    }
    // ideia 140: o que só gasta (país de fora, aparelho, horário, rede), das linhas que o Script já manda (a função troca
    // essas linhas inteiras a cada envio, então são sempre o retrato mais novo)
    if (res.ligada) {
      try {
        const cr = await rest(`gestor_dias?email=eq.${em}&rel=in.(geo,dev,hor,net)&select=rel,dia,campanha,txt,corresp,cliques,custo,conv&order=dia.asc&limit=3000`);
        const X = cortesConta(cr || [], P);
        if (X.length) res.o_que_so_gasta = { o_que_e: `Partes das campanhas que gastaram sem vender enquanto o resto vendia, pelos relatórios que o Script manda (valores em ${res.moeda || "USD"}). No painel do ZenSpy, com o Piloto ligado, cada corte vai pra conta em um toque.`, cortes: X };
      } catch (_) { /* sem essas linhas: segue sem */ }
    }
    return res;
  }
  if (nome === "o_que_anunciar") {
    const r = escolherAnunciar(await produtos(), await comunidade(), args || {}, rg);
    // ideia 126: 12 meses de procura por país dos candidatos (o mesmo mês do ano passado diz o que vem)
    const ic = r.cands.map((x: any) => +x.p.id).filter((n: number) => Number.isFinite(n));
    if (ic.length) {
      try {
        const mps = await rest(`produtos?id=in.(${ic.join(",")})&select=id,mensal_paises`);
        const mpDe: Record<string, any> = {};
        for (const x of mps || []) mpDe[x.id] = x.mensal_paises;
        aplicarSazon(r, mpDe);
      } catch (_) { /* sem a coluna: segue sem */ }
    }
    // ideia 125: o produtor anunciando a própria marca no país pesa a escolha (só candidatos com site do produtor)
    const cm = r.cands.filter((x: any) => sitesProdutor(x.p).length).map((x: any) => +x.p.id).filter((n: number) => Number.isFinite(n));
    if (cm.length) {
      try {
        const ads = await rest(`anuncios?produto_id=in.(${cm.join(",")})&select=produto_id,dominio,pais,data,posicao&order=data.desc&limit=4000`);
        const adsDe: Record<string, any[]> = {};
        for (const x of ads || []) (adsDe[x.produto_id] ||= []).push(x);
        aplicarMarca(r, adsDe);
      } catch (_) { /* sem anúncios: segue a escolha sem o peso */ }
    }
    const ids = r.top.map((x: any) => +x.p.id).filter((n: number) => Number.isFinite(n));
    const pal = ids.length ? await rest(`palavras?produto_id=in.(${ids.join(",")})&select=produto_id,palavra,pais,volume&order=volume.desc.nullslast&limit=600`) : [];
    const palDe: Record<string, any[]> = {};
    for (const k of pal || []) (palDe[k.produto_id] ||= []).push(k);
    // ideia 104 na IA: onde quem escala acabou de entrar (sem a função no banco, segue sem)
    let vets: any[] = [];
    try { vets = veteranosIA((await rest("rpc/veteranos_entraram", { method: "POST", body: "{}" })) || [], await produtos(), r.pais); } catch (_) { vets = []; }
    return respostaAnunciar(r, palDe, args || {}, vets);
  }
  throw new Error(`Ferramenta desconhecida: ${nome}`);
}

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "content-type, accept, mcp-session-id, mcp-protocol-version, authorization",
  "Access-Control-Expose-Headers": "WWW-Authenticate, Mcp-Session-Id",
};
const json = (corpo: any, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { ...CORS, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  const u = new URL(req.url);
  if (req.method === "GET" && ehMetadados(u.pathname)) return json(metadados(URL_SB)); // RFC 9728
  if (req.method !== "POST") return new Response("Use POST (MCP).", { status: 405, headers: { ...CORS, Allow: "GET, POST, OPTIONS" } });
  // chave no fim do endereco (padrao) ou em ?chave= (apps que nao aceitam caminho); sem chave = login do ZenSpy
  const chave = u.searchParams.get("chave") || u.pathname.split("/").filter(Boolean).pop() || "";
  const temChave = CHAVE_OK.test(chave);
  const token = temChave ? null : tokenDe(req.headers.get("authorization"), ANON);
  let email: string | null = null;
  try { email = temChave ? await quemE(chave) : token ? await quemPeloToken(token) : null; }
  catch { return json(erroRpc(null, -32603, "Banco indisponível, tenta de novo daqui a pouco."), 503); }
  if (!email && temChave) return json(erroRpc(null, -32001, "Chave inválida ou assinatura sem acesso. Cria uma chave nova no ZenSpy."), 401);
  if (!email) {
    return new Response(JSON.stringify(erroRpc(null, -32001, token
      ? "Login vencido ou assinatura sem acesso. Entra de novo com a conta do ZenSpy."
      : "Entra com a conta do ZenSpy pra usar.")), {
      status: 401,
      headers: { ...CORS, "Content-Type": "application/json", "WWW-Authenticate": desafio(URL_SB, !!token) },
    });
  }

  let msg: any;
  try { msg = await req.json(); } catch { return json(erroRpc(null, -32700, "JSON inválido."), 400); }
  if (Array.isArray(msg)) return json(erroRpc(null, -32600, "Mande uma mensagem por vez."), 400);
  const { id, method, params } = msg || {};
  if (id === undefined || id === null) return new Response(null, { status: 202, headers: CORS }); // notificacao

  try {
    if (method === "initialize") {
      const pedida = params && params.protocolVersion;
      return json({ jsonrpc: "2.0", id, result: {
        protocolVersion: VERSOES.includes(pedida) ? pedida : VERSOES[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "zenspy", title: "ZenSpy", version: "1.1.0" },
        instructions: INSTRUCOES,
      } });
    }
    if (method === "ping") return json({ jsonrpc: "2.0", id, result: {} });
    if (method === "tools/list") return json({ jsonrpc: "2.0", id, result: { tools: FERRAMENTAS } });
    if (method === "tools/call") {
      try {
        return json({ jsonrpc: "2.0", id, result: resultadoFerramenta(await chamar(params && params.name, params && params.arguments, email)) });
      } catch (e) {
        return json({ jsonrpc: "2.0", id, result: resultadoFerramenta(String((e as Error).message || e), true) });
      }
    }
    if (method === "resources/list") return json({ jsonrpc: "2.0", id, result: { resources: [] } });
    if (method === "prompts/list") return json({ jsonrpc: "2.0", id, result: { prompts: [] } });
    return json(erroRpc(id, -32601, `Método não suportado: ${method}`));
  } catch {
    return json(erroRpc(id, -32603, "Erro interno."), 500);
  }
});
