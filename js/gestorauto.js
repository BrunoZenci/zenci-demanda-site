// Gestor de tráfego automático: o Script que o assinante cola na própria conta do Google Ads manda 1x por dia
// os números dos últimos 14 dias pra função zenspy-gestor (supabase/functions/zenspy-gestor), e o Piloto lê
// daqui a ordem do dia sem subir .csv. O Script só LÊ a conta (AdsApp.search) e não muda nada nela.
// Ligado com config gestorAuto:true, só depois de rodar supabase/gestor.sql e publicar a função (sim do Bruno).
// Piloto automático (config pilotoAuto:true, depois de supabase/gestor_acoes.sql): o script v3 com SO_LER = false
// também aplica as ordens que o assinante APROVOU no painel, com travas (até 20 por dia, orçamento no máximo +20%
// e só se ninguém mexeu nele, lance só em CPC manual, negativa exata; de frase só no v9, pela limpeza de termos). Sem aprovação, não muda nada.
// Campanha direto na conta (config campanhaAuto, depois de supabase/gestor_campanhas.sql): o script v4 também cria
// a campanha do kit que o assinante aprovou (js/subirconta.js), sempre PAUSADA, numa só chamada AdsApp.mutateAll
// (tudo ou nada; developers.google.com/google-ads/scripts/docs/campaigns/search/required-components).
// Vendas voltam sozinhas (config vendasAuto, depois de supabase/gestor_vendas.sql): o script v5 que aplica também
// sobe as vendas que a rede mandou por postback (ou o assinante mandou do relatório) como conversão off-line, na ação
// "ZenSpy - Compra", que ele cria se faltar (importação de cliques, Compra, contagem Todas, janela de 90 dias)
// (AdsApp.bulkUploads().newCsvUpload(...).forOfflineConversions(); developers.google.com/google-ads/scripts/docs/concepts/bulk-upload).
// Freio automático (config freioAuto, depois de supabase/gestor_freios.sql): o script v6 que aplica começa cada execução
// perguntando à função os freios armados; soma o gasto das campanhas do produto desde o dia do freio, tira vendas ×
// comissão e, quando o prejuízo chega na trava, pausa as campanhas sozinho. De hora em hora, o resumo de 14 dias segue
// indo 1x por dia (a função diz quando: completo).
// Reprovação avisa sozinha (config polAuto, depois de supabase/gestor_politica.sql): o script v7 lê em toda execução, também
// no modo só leitura, os anúncios ativos que o Google reprovou ou limitou e manda na chamada leve (js/politica.js mostra).
// O Google mexeu sozinho (config mudAuto, depois de supabase/gestor_mudancas.sql): o script v8 lê o histórico de alterações
// (change_event) dos últimos 14 dias e manda só o que não foi o assinante: recomendação aplicada sozinha ou na aba
// Recomendações, regra automática e equipe do Google (js/gmexeu.js mostra).
// Desfazer (supabase/gestor_desfazer.sql): o script v10 que aplica também desfaz, quando o assinante aprova, o que uma
// recomendação aplicada SOZINHA fez numa campanha: desliga parceiros de pesquisa ou Display e pausa as palavras que ela
// criou nos últimos 14 dias (lidas de novo no histórico de alterações, nunca as do assinante).
// Funil fora do ar (config funAuto, depois de supabase/gestor_funil.sql): o script v11 abre em toda execução a página
// final de cada campanha ativa e, 1x por dia (de hora em hora enquanto estiver ruim), segue o link de afiliado dela
// até o fim (link da ClickBank com tid=zscheck, pra não misturar com os teus hops). Com o freio armado no produto,
// página ou link fora do ar (erro 404, 410, 5xx ou sem resposta) em 2 conferências seguidas pausa só aquela campanha.
// Site que barra robô (401, 403, 429, 503) não conta como fora do ar. O script não disfarça quem ele é.
// Termo que vendeu vira palavra (supabase/gestor_palavra.sql): o script v12 que aplica põe em [exata], quando o assinante
// aprova, os termos de pesquisa que venderam dentro da meta e ainda não são palavra, cada um no grupo de anúncios onde
// ele mais vendeu nos 14 dias (lido de novo no relatório de termos). Palavra nova entra com o lance do grupo.
// Acelerador automático (config acelAuto, depois de supabase/gestor_acelerador.sql): o script v13 que aplica, 1x por dia,
// sobe o orçamento da campanha com acelerador ligado em até 20% (10% em conta nova), sem passar do teto que o assinante
// escolheu, quando cada um dos 3 últimos dias completos teve venda com custo por venda dentro da meta, a campanha perde
// busca por orçamento e o último aumento foi há 3+ dias. Nunca baixa, nunca ativa, nunca mexe em orçamento compartilhado.
// Meta de CPA automática (config metaAuto, depois de supabase/gestor_meta.sql): o script v15 que aplica, 1x por dia, põe
// a meta de CPA na campanha com meta automática ligada quando ela já tem 5+ vendas em 30 dias abaixo da comissão (meta
// = custo por venda dos 30 dias) e depois, no máximo 1x a cada 7 dias, baixa 10% rumo à meta final ou sobe 20% quando
// sobra margem com 30+ vendas. Nunca passa da comissão, nunca mexe em portfólio, ROAS ou campanha pausada.
// Aviso por e-mail (script v16, sem tabela nem função nova): quando a execução pausa pelo freio ou pelo funil, aplica
// uma ordem, cria campanha, sobe ou retira vendas, sobe orçamento ou muda a meta, o próprio script manda um e-mail
// (MailApp do Google Ads, grátis) pro endereço da linha EMAIL, que vem com o e-mail de login do assinante. No resumo do
// dia, também avisa quantos anúncios estão reprovados ou limitados. Sem nada novo, não manda nada. EMAIL vazio desliga.
// Gente fora do país (script v17, supabase/gestor_forapais.sql): na chamada leve o script manda, por campanha ativa,
// o gasto dos últimos 14 dias com quem estava fora do local escolhido (user_location_view, targeting_location falso)
// e o tipo de local da campanha. Campanha sem nenhuma linha "dentro do local" fica de fora (sem local escolhido). Com o
// Piloto que aplica, a ação desfazer com o item 'presenca' troca o local da campanha pra Presença.
// Horário que só gasta (script v18, supabase/gestor_horario.sql): na chamada leve o script manda, por campanha ativa e
// faixa do dia (madrugada, manhã, tarde, noite, no fuso da conta), custo, cliques e vendas dos últimos 30 dias, e se a
// campanha já tem programação de anúncios. Com o Piloto que aplica, a ação desfazer com o item sem_madrugada,
// sem_manha, sem_tarde ou sem_noite põe uma programação com as outras faixas, todos os dias, só em campanha sem
// programação; se o Google recusar no meio, tira o que já pôs.
import {S} from './state.js';

const cfg=()=>((typeof window!=='undefined'&&window.ZENCI_CONFIG)||{});
export const autoLigado=()=>!!(cfg().gestorAuto&&cfg().url);
export const pilotoLigado=()=>!!(autoLigado()&&cfg().pilotoAuto);
export const freioLigado=()=>!!(pilotoLigado()&&cfg().freioAuto);
export const acelLigado=()=>!!(freioLigado()&&cfg().acelAuto);
export const polLigado=()=>!!(autoLigado()&&cfg().polAuto);
export const mudLigado=()=>!!(autoLigado()&&cfg().mudAuto);
export const funLigado=()=>!!(autoLigado()&&cfg().funAuto);
export const geoLigado=()=>!!(autoLigado()&&cfg().geoAuto);
export const horLigado=()=>!!(autoLigado()&&cfg().horAuto);
export const rasLigado=()=>!!(autoLigado()&&cfg().rasAuto);
export const netLigado=()=>!!(autoLigado()&&cfg().netAuto);
export const qsLigado=()=>!!(autoLigado()&&cfg().qsAuto);
export const titLigado=()=>!!(autoLigado()&&cfg().titAuto);
export const apaLigado=()=>!!(autoLigado()&&cfg().apaAuto);
export const metaLigado=()=>!!(freioLigado()&&cfg().metaAuto);
const endereco=()=>`${String(cfg().url||'').replace(/\/+$/,'')}/functions/v1/zenspy-gestor/`;

// texto do Script do Google Ads (Ferramentas → Ações em massa → Scripts → +). Com a chave (gerada no ZenSpy na
// hora de copiar) o assinante só cola, autoriza e põe pra rodar todo dia.
export const VERSAO='v28';
export const NOME_CONV='ZenSpy - Compra';
export function scriptAds(chave='',aplica=false){
  const k=/^zs_[0-9a-f]{48}$/.test(String(chave))?String(chave):'COLE_AQUI_A_TUA_CHAVE_DO_ZENSPY';
  const so=!(aplica&&pilotoLigado());
  const em=(!S.demo&&/^[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/.test(String(S.email||'')))?String(S.email):'';
  return `// ZenSpy: manda pro teu painel os números dos últimos 14 dias desta conta (campanha, palavra, termo de pesquisa,
// dia, impressões, cliques, custo, conversões, orçamento e parcela de impressões). Programação: de hora em hora (o
// resumo completo vai 1x por dia; nas outras horas o script só confere o freio) ou diariamente.
// Pra parar, é só pausar ou apagar o script.
// SO_LER = true: só lê a conta, não pausa, não muda lance, não cria nada.
// SO_LER = false: também aplica as ordens que VOCÊ aprovou no painel do ZenSpy (botão Aplicar na conta), com travas:
// até 20 por dia, orçamento sobe no máximo 20% e só se ninguém mexeu nele desde a ordem, lance só em CPC manual,
// negativa exata (de frase só a palavra solta que você aprovou na limpeza de termos). Também cria a campanha do kit que você aprovou no ZenSpy (botão Subir
// direto na conta), sempre PAUSADA: ela só roda quando você ativar no Google Ads. Sem a tua aprovação no painel, nada
// muda. Se você ligou as vendas automáticas no ZenSpy, também sobe as vendas da rede como conversão na ação
// "ZenSpy - Compra" (cria a ação se faltar). Se você ligou o freio automático num produto, o script pausa sozinho as
// campanhas dele quando o prejuízo desde o dia do freio (gasto menos vendas × comissão) chega na tua trava; ele não
// liga nada de volta. A cada execução ele também avisa o ZenSpy dos anúncios que o Google reprovou ou limitou e do que
// o próprio Google mudou sozinho na conta nos últimos 14 dias (recomendação aplicada automaticamente, regra automática),
// pra o painel mostrar na hora. Se você aprovar o ↩️ Desfazer no painel, ele desliga os parceiros de pesquisa ou o
// Display e pausa as palavras que a recomendação aplicada sozinha criou nos últimos 14 dias naquela campanha (as tuas
// ficam). Em toda execução ele também abre a página de cada campanha ativa e, 1x por dia, segue o link de afiliado
// dela até o fim (na ClickBank com tid=zscheck); se a página ou o link ficar fora do ar 2 vezes seguidas e o freio
// do produto estiver ligado, ele pausa só aquela campanha. Se você aprovar os ➕ Termos que venderam, ele põe cada um
// como palavra [exata] no grupo de anúncios onde ele mais vendeu, com o lance do grupo. Se você ligou o 📈 acelerador
// numa campanha, 1x por dia ele sobe o orçamento dela em até 20% (10% em conta nova), sem passar do teu teto, só quando
// os 3 últimos dias tiveram venda dentro da meta, ela perde busca por orçamento e o último aumento foi há 3 dias ou mais;
// ele nunca baixa nem ativa nada. Se uma venda que ele já subiu for reembolsada ou estornada na rede, ele retira
// essa venda da ação "ZenSpy - Compra" (ajuste de conversão), pro lance não aprender com venda que voltou. Se você ligou a
// 🎯 meta automática numa campanha, 1x por dia ele confere: com 5 vendas ou mais em 30 dias abaixo da comissão, troca o
// lance pra CPA desejado com a meta no custo por venda desses 30 dias; depois, no máximo 1x a cada 7 dias, baixa a meta
// 10% rumo à tua meta final ou sobe 20% quando sobra margem com 30 vendas ou mais. Nunca passa da comissão.
// Se você aprovar a ✍️ troca de títulos, ele troca no anúncio responsivo só os textos soltos (não fixados) que você
// aprovou, no máximo 3 por vez; o resto do anúncio fica igual e o Google revisa o anúncio de novo.
// Quando o script pausa, aplica, cria, sobe vendas, sobe orçamento ou muda a meta, ele te manda um e-mail curto com o que
// fez (e, 1x por dia, quantos anúncios estão reprovados). Sem novidade, não manda nada. Pra não receber, deixa EMAIL = ''.
// No modo Visualizar, nada se aplica e nenhum e-mail sai.
var SO_LER = ${so};
var CHAVE = '${k}'; // tua chave do ZenSpy: não mostra pra ninguém
var EMAIL = '${em}'; // pra onde vão os avisos do que o script fez ('' = sem e-mail)
var ENDERECO = '${endereco()}';

function n(x) { var v = Number(x); return isFinite(v) ? v : null; }
function limpa(s) { return String(s === null || s === undefined ? '' : s).replace(/[\\u0000-\\u001f<>]+/g, ' ').replace(/\\s+/g, ' ').trim().slice(0, 255); }
function semSinal(t) { return limpa(String(t).replace(/[\\[\\]"+]/g, ' ')).toLowerCase(); }
function enviar(corpo) {
  var resp = UrlFetchApp.fetch(ENDERECO + CHAVE, { method: 'post', contentType: 'application/json', muteHttpExceptions: true, payload: JSON.stringify(corpo) });
  Logger.log('ZenSpy respondeu ' + resp.getResponseCode() + ': ' + resp.getContentText().slice(0, 500));
  if (resp.getResponseCode() !== 200) throw new Error('O ZenSpy não recebeu: ' + resp.getContentText());
  return JSON.parse(resp.getContentText());
}
// e-mail curto com o que esta execução fez (MailApp do Google Ads); sem e-mail válido, sem novidade ou no Visualizar, nada
function avisar(L) {
  if (!L.length || !/^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/.test(EMAIL) || AdsApp.getExecutionInfo().isPreview()) return;
  var conta = limpa(AdsApp.currentAccount().getName()) || AdsApp.currentAccount().getCustomerId();
  var corpo = 'O script do ZenSpy agiu na conta ' + conta + ':\\n\\n- ' + L.slice(0, 30).join('\\n- ') + '\\n\\nO painel do ZenSpy mostra tudo: https://zenspy.tech/\\nPra não receber mais, deixa EMAIL = \\'\\' no script.';
  try { MailApp.sendEmail(EMAIL, 'ZenSpy: ' + (L.length === 1 ? 'uma novidade' : L.length + ' novidades') + ' na conta ' + conta, corpo); Logger.log('Avisei por e-mail: ' + L.length + ' novidade(s).'); }
  catch (e) { Logger.log('Não consegui mandar o e-mail: ' + (e && e.message || e)); }
}
function avisosDe(o) {   // o que vale um e-mail, só do que o script fez agora
  var L = [], i;
  function em(lista, id) {   // nome da(s) campanha(s) da linha com esse id, pro e-mail dizer onde
    for (var j = 0; j < (lista || []).length; j++) if (lista[j] && lista[j].id === id) { var c = [].concat(lista[j].campanhas || lista[j].campanha || []).filter(function (x) { return x; }); return c.length ? ' (' + limpa(c.slice(0, 3).join(', ')) + ')' : ''; }
    return '';
  }
  for (i = 0; i < o.rf.length; i++) if (o.rf[i].disparou) L.push('⛔ Pausei' + em(o.F, o.rf[i].id) + ': ' + String(o.rf[i].msg).replace(/^funil:[a-z]+: /, ''));
  var IN = { m: 'minerador de moeda', d: 'desvio de quem vem do Google', c: 'código que copia cartão', e: 'script embaralhado', i: 'quadro escondido de outro site', s: 'link de cassino ou remédio', h: '"hacked by" na página' };
  for (i = 0; i < (o.inv || []).length && i < 5; i++) if (o.inv[i] && o.inv[i].pagina) L.push('🧹 Sinal de site invadido na página ' + limpa(o.inv[i].pagina) + (o.inv[i].campanha ? ' (' + limpa(o.inv[i].campanha) + ')' : '') + ': ' + [].concat(o.inv[i].sinais || []).map(function (x) { return IN[x] || ''; }).filter(function (x) { return x; }).join(', ') + '. Se não foi você que pôs, abre o Socorro do ZenSpy > Site infectado e cola o código da página: ele aponta o trecho e devolve limpa, antes que o Google reprove o anúncio.');
  for (i = 0; i < o.res.length; i++) L.push((o.res[i].ok ? '✅ Ordem aplicada: ' : '⚠ Não consegui aplicar a ordem: ') + o.res[i].msg);
  for (i = 0; i < o.rc.length; i++) L.push((o.rc[i].ok ? '🚀 ' : '⚠ Campanha não criada: ') + o.rc[i].msg);
  if (o.rv) L.push((o.rv.ok ? '💵 ' : '⚠ Vendas não subiram: ') + o.rv.msg);
  if (o.rr) L.push((o.rr.ok ? '↩️ ' : '⚠ Reembolsos não saíram do Google: ') + o.rr.msg);
  for (i = 0; i < o.ra.length; i++) if (o.ra[i].subiu) L.push('📈' + em(o.AC, o.ra[i].id) + ' ' + o.ra[i].msg);
  for (i = 0; i < o.rm.length; i++) if (o.rm[i].mudou) L.push('🎯' + em(o.MT, o.rm[i].id) + ' ' + o.rm[i].msg);
  if (o.pol && o.pol.length) L.push('⚠ ' + o.pol.length + (o.pol.length === 1 ? ' anúncio reprovado ou limitado' : ' anúncios reprovados ou limitados') + ' pelo Google agora: o Socorro do ZenSpy mostra como corrigir.');
  return L;
}
function campanhasPorNome(nomes) {
  var quer = {}, achou = [], it = AdsApp.campaigns().get(), c;
  for (var i = 0; i < nomes.length; i++) quer[limpa(nomes[i])] = 1;
  while (it.hasNext()) { c = it.next(); if (quer[limpa(c.getName())]) achou.push(c); }
  return achou;
}
function palavrasDe(c, itens) {
  var quer = {}, achou = [], it = c.keywords().withCondition("ad_group_criterion.status = ENABLED").get(), k;
  for (var i = 0; i < itens.length; i++) quer[semSinal(itens[i])] = 1;
  while (it.hasNext()) { k = it.next(); if (quer[semSinal(k.getText())]) achou.push(k); }
  return achou;
}
function aplicar(a) {
  var C = campanhasPorNome(a.campanhas || []), feito = 0, i, j, K;
  if (!C.length) return { ok: false, msg: 'Campanha não encontrada com esse nome.' };
  for (i = 0; i < C.length; i++) {
    var c = C[i];
    if (a.tipo === 'pausar_camp') { if (c.isEnabled()) { c.pause(); feito++; } }
    else if (a.tipo === 'orcamento') {
      var b = c.getBudget();
      if (b.isExplicitlyShared()) return { ok: false, msg: 'Orçamento compartilhado: muda no Google Ads.' };
      var atual = b.getAmount();
      if (!(a.pct > 0 && a.pct <= 0.2)) return { ok: false, msg: 'Aumento fora da trava.' };
      if (a.de && Math.abs(atual - a.de) > 0.01) return { ok: false, msg: 'O orçamento mudou desde a ordem (' + atual + ').' };
      b.setAmount(Math.round(atual * (1 + a.pct) * 100) / 100); feito++;
    }
    else if (a.tipo === 'negativa') {
      var tem = {}, itn = c.negativeKeywords().get();
      while (itn.hasNext()) tem[semSinal(itn.next().getText())] = 1;
      for (j = 0; j < a.itens.length; j++) { var t = semSinal(a.itens[j]); if (t && !tem[t]) { c.createNegativeKeyword('[' + t + ']'); tem[t] = 1; feito++; } }
    }
    else if (a.tipo === 'negativa_frase') {
      var temf = {}, itf = c.negativeKeywords().get(), nf;
      while (itf.hasNext()) { nf = itf.next(); if (String(nf.getMatchType()) === 'PHRASE') temf[semSinal(nf.getText())] = 1; }
      for (j = 0; j < a.itens.length; j++) { var tf = semSinal(a.itens[j]); if (tf && !temf[tf]) { c.createNegativeKeyword('"' + tf + '"'); temf[tf] = 1; feito++; } }
    }
    else if (a.tipo === 'desfazer') { var rd = desfazer(c, a.itens || []); if (!rd.ok) return rd; feito += rd.n; }
    else if (a.tipo === 'palavra') { feito += palavra(c, a.itens || []); }
    else if (a.tipo === 'titulo') { var rt = trocarTextos(c, a.itens || []); if (!rt.ok) return rt; feito += rt.n; }
    else if (a.tipo === 'recurso') { var rr = String((a.itens || [])[0] || '').indexOf('PR|') === 0 ? porPreco(c, a.itens) : porFrases(c, a.itens || []); if (!rr.ok) return rr; feito += rr.n; }
    else if (a.tipo === 'pausar_kw') { K = palavrasDe(c, a.itens); for (j = 0; j < K.length; j++) { K[j].pause(); feito++; } }
    else if (a.tipo === 'lance') {
      if (c.bidding().getStrategyType() !== 'MANUAL_CPC') return { ok: false, msg: 'A campanha não usa CPC manual: lance não muda por palavra.' };
      if (!(a.pct >= -0.5 && a.pct <= 0.2)) return { ok: false, msg: 'Mudança de lance fora da trava.' };
      K = palavrasDe(c, a.itens);
      for (j = 0; j < K.length; j++) {
        var cpc = K[j].bidding().getCpc() || K[j].getAdGroup().bidding().getCpc();
        if (cpc) { K[j].bidding().setCpc(Math.max(0.01, Math.round(cpc * (1 + a.pct) * 100) / 100)); feito++; }
      }
    }
  }
  return feito ? { ok: true, msg: 'Feito em ' + feito + (feito === 1 ? ' item.' : ' itens.') } : { ok: false, msg: 'Nada pra mudar: já estava assim ou a palavra não foi encontrada.' };
}
// termo que vendeu vira palavra [exata] no grupo de anúncios da campanha onde ele mais vendeu nos 14 dias
function palavra(c, itens) {
  var tem = {}, itk = c.keywords().withCondition("ad_group_criterion.status != REMOVED").get(), k, feito = 0, j, t, it, r, g;
  while (itk.hasNext()) { k = itk.next(); if (String(k.getMatchType()) === 'EXACT') tem[semSinal(k.getText())] = 1; }
  for (j = 0; j < itens.length; j++) {
    t = semSinal(itens[j]);
    if (!t || tem[t] || t.length > 80 || t.split(' ').length > 10 || t.indexOf("'") >= 0 || t.indexOf('\\\\') >= 0) continue;
    it = AdsApp.search("SELECT ad_group.id, metrics.conversions, metrics.clicks FROM search_term_view WHERE campaign.id = " + c.getId() + " AND search_term_view.search_term = '" + t + "' AND ad_group.status = 'ENABLED' AND segments.date DURING LAST_14_DAYS ORDER BY metrics.conversions DESC, metrics.clicks DESC LIMIT 1");
    if (!it.hasNext()) continue;
    r = it.next(); g = AdsApp.adGroups().withIds([Number(r.adGroup.id)]).get();
    if (!g.hasNext()) continue;
    if (g.next().newKeywordBuilder().withText('[' + t + ']').build().isSuccessful()) { tem[t] = 1; feito++; }
  }
  return feito;
}
// troca títulos e descrições soltos do anúncio responsivo: itens "id do anúncio|H ou D|texto que sai|texto que entra";
// só troca texto que está no anúncio e não está fixado; o texto novo não pode já estar lá nem passar do tamanho do Google
function trocarTextos(c, itens) {
  var cid = AdsApp.currentAccount().getCustomerId().replace(/-/g, ''), P = {}, ordem = [], i, j, m, ad, it, rsa, H, D, L, q, mask, r, n = 0;
  for (i = 0; i < itens.length && i < 3; i++) {
    m = String(itens[i]).split('|');
    if (m.length !== 4 || !/^[0-9]{1,20}$/.test(m[0]) || (m[1] !== 'H' && m[1] !== 'D')) continue;
    if (!P[m[0]]) { P[m[0]] = []; ordem.push(m[0]); }
    P[m[0]].push({ t: m[1], de: limpa(m[2]), para: limpa(m[3]) });
  }
  if (!ordem.length) return { ok: false, msg: 'Troca sem texto válido.' };
  for (i = 0; i < ordem.length; i++) {
    ad = ordem[i];
    it = AdsApp.search('SELECT ad_group_ad.ad.id, ad_group_ad.ad.responsive_search_ad.headlines, ad_group_ad.ad.responsive_search_ad.descriptions FROM ad_group_ad WHERE campaign.id = ' + c.getId() + ' AND ad_group_ad.ad.id = ' + ad + " AND ad_group_ad.status != 'REMOVED'");
    if (!it.hasNext()) return { ok: false, msg: 'O anúncio não está mais nessa campanha.' };
    rsa = ((it.next().adGroupAd || {}).ad || {}).responsiveSearchAd || {};
    H = (rsa.headlines || []).map(function (x) { return x.pinnedField ? { text: x.text, pinnedField: x.pinnedField } : { text: x.text }; });
    D = (rsa.descriptions || []).map(function (x) { return x.pinnedField ? { text: x.text, pinnedField: x.pinnedField } : { text: x.text }; });
    mask = {}; var feitas = 0;
    for (j = 0; j < P[ad].length; j++) {
      q = P[ad][j]; L = q.t === 'H' ? H : D;
      var max = q.t === 'H' ? 30 : 90, achou = -1, ja = false;
      for (var k = 0; k < L.length; k++) {
        if (String(L[k].text).toLowerCase() === q.de.toLowerCase()) achou = k;   // v25: fixado também troca, na mesma posição
        if (String(L[k].text).toLowerCase() === q.para.toLowerCase()) ja = true;
      }
      if (achou < 0 || ja || !q.para || q.para.length > max) continue;
      L[achou] = L[achou].pinnedField ? { text: q.para, pinnedField: L[achou].pinnedField } : { text: q.para }; feitas++;
      mask[q.t === 'H' ? 'responsive_search_ad.headlines' : 'responsive_search_ad.descriptions'] = 1;
    }
    var campos = Object.keys(mask);
    if (!campos.length) continue;
    var upd = { resourceName: 'customers/' + cid + '/ads/' + ad, responsiveSearchAd: {} };
    if (mask['responsive_search_ad.headlines']) upd.responsiveSearchAd.headlines = H;
    if (mask['responsive_search_ad.descriptions']) upd.responsiveSearchAd.descriptions = D;
    r = AdsApp.mutate({ adOperation: { update: upd, updateMask: campos.join(',') } });
    if (!r.isSuccessful()) return { ok: false, msg: 'O Google recusou a troca: ' + String(r.getErrorMessages().join('; ')).slice(0, 200) };
    n += feitas;
  }
  if (!n) return { ok: false, msg: 'Nada pra trocar: o texto já tinha saído ou o novo já está no anúncio.' };
  return { ok: true, n: n };
}
// v28: frases de destaque que faltam na campanha (ideia 120); cada item é "CO|texto", até 6; não repete a que já está
function porFrases(c, itens) {
  var cid = AdsApp.currentAccount().getCustomerId().replace(/-/g, ''), tem = {}, novas = [], i, m, t, it, ops = [], r;
  it = AdsApp.search("SELECT asset.callout_asset.callout_text FROM campaign_asset WHERE campaign.id = " + c.getId() + " AND campaign_asset.field_type = 'CALLOUT' AND campaign_asset.status = 'ENABLED'");
  while (it.hasNext()) { r = it.next(); tem[String((((r.asset || {}).calloutAsset) || {}).calloutText || '').toLowerCase()] = 1; }
  for (i = 0; i < itens.length && i < 6; i++) {
    m = String(itens[i]).split('|');
    t = m.length === 2 && m[0] === 'CO' ? limpa(m[1]) : '';
    if (!t || t.length > 25 || tem[t.toLowerCase()]) continue;
    tem[t.toLowerCase()] = 1; novas.push(t);
  }
  if (!novas.length) return { ok: false, msg: 'Nada pra pôr: essas frases de destaque já estão na campanha.' };
  for (i = 0; i < novas.length; i++) {
    var tmp = 'customers/' + cid + '/assets/-' + (i + 1);
    ops.push({ assetOperation: { create: { resourceName: tmp, calloutAsset: { calloutText: novas[i] } } } });
    ops.push({ campaignAssetOperation: { create: { campaign: 'customers/' + cid + '/campaigns/' + c.getId(), asset: tmp, fieldType: 'CALLOUT' } } });
  }
  var R = AdsApp.mutateAll(ops), n = 0, err = [];
  for (i = 0; i < R.length; i++) { if (R[i].isSuccessful()) n++; else err = err.concat(R[i].getErrorMessages()); }
  if (err.length && !n) return { ok: false, msg: 'O Google recusou as frases: ' + String(err.join('; ')).slice(0, 200) };
  return { ok: true, n: Math.floor(n / 2) || 1 };
}
function urlDaCampanha(c) {
  var it = AdsApp.search("SELECT ad_group_ad.ad.final_urls FROM ad_group_ad WHERE campaign.id = " + c.getId() + " AND ad_group_ad.status = 'ENABLED' AND ad_group.status = 'ENABLED'"), u;
  while (it.hasNext()) { u = String(((((it.next().adGroupAd || {}).ad) || {}).finalUrls || [])[0] || ''); if (/^https?:/i.test(u)) return u; }
  return '';
}
// recurso de preço com os pacotes do produtor (ideia 121): itens "PR|título|descrição|preço", de 3 a 6, um recurso só
function porPreco(c, itens) {
  var cid = AdsApp.currentAccount().getCustomerId().replace(/-/g, ''), P = [], i, m, v, it;
  if (AdsApp.currentAccount().getCurrencyCode() !== 'USD') return { ok: false, msg: 'A conta não é em dólar: o preço dos pacotes fica pra pôr à mão.' };
  it = AdsApp.search("SELECT campaign_asset.field_type FROM campaign_asset WHERE campaign.id = " + c.getId() + " AND campaign_asset.field_type = 'PRICE' AND campaign_asset.status = 'ENABLED'");
  if (it.hasNext()) return { ok: false, msg: 'A campanha já tem recurso de preço.' };
  var url = urlDaCampanha(c);
  if (!url) return { ok: false, msg: 'Não achei o endereço da página no anúncio da campanha.' };
  for (i = 0; i < itens.length && P.length < 6; i++) {
    m = String(itens[i]).split('|'); v = m.length === 4 && m[0] === 'PR' ? Number(m[3]) : 0;
    if (!(v >= 1 && v <= 9999) || !limpa(m[1]) || !limpa(m[2]) || limpa(m[1]).length > 25 || limpa(m[2]).length > 25) continue;
    P.push({ header: limpa(m[1]), description: limpa(m[2]), price: { currencyCode: 'USD', amountMicros: micros(v) }, finalUrl: url });
  }
  if (P.length < 3) return { ok: false, msg: 'O recurso de preço precisa de 3 pacotes ou mais.' };
  var tmp = 'customers/' + cid + '/assets/-1';
  var R = AdsApp.mutateAll([
    { assetOperation: { create: { resourceName: tmp, priceAsset: { type: 'PRODUCT_TIERS', languageCode: 'en', priceOfferings: P } } } },
    { campaignAssetOperation: { create: { campaign: 'customers/' + cid + '/campaigns/' + c.getId(), asset: tmp, fieldType: 'PRICE' } } }
  ]), err = [];
  for (i = 0; i < R.length; i++) if (!R[i].isSuccessful()) err = err.concat(R[i].getErrorMessages());
  if (err.length) return { ok: false, msg: 'O Google recusou o preço dos pacotes: ' + String(err.join('; ')).slice(0, 200) };
  return { ok: true, n: P.length };
}
// desfaz só o que recomendação aplicada sozinha pelo Google fez nesta campanha nos últimos 14 dias
function desfazer(c, itens) {
  var cid = AdsApp.currentAccount().getCustomerId().replace(/-/g, ''), id = String(c.getId()), quer = {}, feito = 0, it, r, i;
  for (i = 0; i < itens.length; i++) quer[itens[i]] = 1;
  if (quer.parceiros || quer.display) {
    it = AdsApp.search('SELECT campaign.network_settings.target_search_network, campaign.network_settings.target_content_network FROM campaign WHERE campaign.id = ' + id);
    var st = it.hasNext() ? ((it.next().campaign || {}).networkSettings || {}) : {}, ns = {}, mask = [];
    if (quer.parceiros && st.targetSearchNetwork) { ns.targetSearchNetwork = false; mask.push('network_settings.target_search_network'); }
    if (quer.display && st.targetContentNetwork) { ns.targetContentNetwork = false; mask.push('network_settings.target_content_network'); }
    if (mask.length) {
      r = AdsApp.mutate({ campaignOperation: { update: { resourceName: 'customers/' + cid + '/campaigns/' + id, networkSettings: ns }, updateMask: mask.join(',') } });
      if (!r.isSuccessful()) return { ok: false, msg: 'O Google recusou: ' + String(r.getErrorMessages().join('; ')).slice(0, 200) };
      feito += mask.length;
    }
  }
  if (quer.presenca) {
    it = AdsApp.search('SELECT campaign.geo_target_type_setting.positive_geo_target_type FROM campaign WHERE campaign.id = ' + id);
    var gt = it.hasNext() ? String(((it.next().campaign || {}).geoTargetTypeSetting || {}).positiveGeoTargetType || '') : '';
    if (gt !== 'PRESENCE') {
      r = AdsApp.mutate({ campaignOperation: { update: { resourceName: 'customers/' + cid + '/campaigns/' + id, geoTargetTypeSetting: { positiveGeoTargetType: 'PRESENCE' } }, updateMask: 'geo_target_type_setting.positive_geo_target_type' } });
      if (!r.isSuccessful()) return { ok: false, msg: 'O Google recusou: ' + String(r.getErrorMessages().join('; ')).slice(0, 200) };
      feito++;
    }
  }
  if (quer.sem_aimax) {
    // v25: desliga o AI Max para Pesquisa na campanha; com personalização de texto ou expansão de URL ligadas, o Google pede desligar as duas junto
    var am = false, auto = [];
    try {
      it = AdsApp.search('SELECT campaign.ai_max_setting.enable_ai_max, campaign.asset_automation_settings FROM campaign WHERE campaign.id = ' + id);
      var cm = it.hasNext() ? (it.next().campaign || {}) : {};
      am = !!((cm.aiMaxSetting || {}).enableAiMax);
      auto = (cm.assetAutomationSettings || []).filter(function (x) { return x && x.assetAutomationStatus === 'OPTED_IN' && /^(TEXT_ASSET_AUTOMATION|FINAL_URL_EXPANSION_TEXT_ASSET_AUTOMATION)$/.test(String(x.assetAutomationType || '')); });
    } catch (x) { return { ok: false, msg: 'Não consegui ler o AI Max da campanha: ' + String(x && x.message || x).slice(0, 160) }; }
    if (am) {
      var up = { resourceName: 'customers/' + cid + '/campaigns/' + id, aiMaxSetting: { enableAiMax: false } }, mk = 'ai_max_setting.enable_ai_max';
      if (auto.length) { up.assetAutomationSettings = [{ assetAutomationType: 'TEXT_ASSET_AUTOMATION', assetAutomationStatus: 'OPTED_OUT' }, { assetAutomationType: 'FINAL_URL_EXPANSION_TEXT_ASSET_AUTOMATION', assetAutomationStatus: 'OPTED_OUT' }]; mk += ',asset_automation_settings'; }
      r = AdsApp.mutate({ campaignOperation: { update: up, updateMask: mk } });
      if (!r.isSuccessful()) return { ok: false, msg: 'O Google recusou: ' + String(r.getErrorMessages().join('; ')).slice(0, 200) };
      feito++;
    }
  }
  var APS = [['sem_celular', 'mobile'], ['sem_pc', 'desktop'], ['sem_tablet', 'tablet']];
  for (i = 0; i < APS.length; i++) {
    if (!quer[APS[i][0]]) continue;
    var pl = c.targeting().platforms()[APS[i][1]]().get();
    if (!pl.hasNext()) return { ok: false, msg: 'Não achei esse aparelho na campanha.' };
    var p = pl.next();
    try { if (p.getBidModifier() !== 0) { p.setBidModifier(0); feito++; } } catch (x) { return { ok: false, msg: 'O Google recusou: ' + String(x && x.message || x).slice(0, 200) }; }
  }
  var HOR = { sem_madrugada: [0, 6], sem_manha: [6, 12], sem_tarde: [12, 18], sem_noite: [18, 24] }, corta = [], k;
  for (k in HOR) if (quer[k]) corta.push(HOR[k]);
  if (corta.length) {
    if (c.targeting().adSchedules().get().hasNext()) return { ok: false, msg: 'A campanha já tem programação de anúncios: o ZenSpy não mexe nela. Tira esse horário na mão, em Programação de anúncios.' };
    var fx = [], a0 = null, h, dias = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'], postos = [], d, j;
    for (h = 0; h <= 24; h++) {
      var fica = h < 24 && !corta.some(function (x) { return h >= x[0] && h < x[1]; });
      if (fica && a0 === null) a0 = h;
      if (!fica && a0 !== null) { fx.push([a0, h]); a0 = null; }
    }
    if (!fx.length) return { ok: false, msg: 'Não sobraria nenhum horário na campanha.' };
    for (d = 0; d < dias.length; d++) for (j = 0; j < fx.length; j++) {
      var op = c.addAdSchedule({ dayOfWeek: dias[d], startHour: fx[j][0], startMinute: 0, endHour: fx[j][1], endMinute: 0 });
      if (!op.isSuccessful()) {
        for (var q = 0; q < postos.length; q++) try { postos[q].remove(); } catch (x) {}
        return { ok: false, msg: 'O Google recusou a programação: ' + String((op.getErrors && op.getErrors().join('; ')) || '').slice(0, 200) };
      }
      postos.push(op.getResult()); feito++;
    }
  }
  if (quer.palavras) {
    var tz = AdsApp.currentAccount().getTimeZone(), de = Utilities.formatDate(new Date(Date.now() - 13 * 864e5), tz, 'yyyy-MM-dd'), ate = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd HH:mm:ss'), rns = [], alvo = [];
    it = AdsApp.search("SELECT change_event.change_resource_name, change_event.campaign FROM change_event WHERE change_event.change_date_time >= '" + de + "' AND change_event.change_date_time <= '" + ate + "' AND change_event.client_type = 'GOOGLE_ADS_RECOMMENDATIONS_SUBSCRIPTION' AND change_event.change_resource_type = 'AD_GROUP_CRITERION' AND change_event.resource_change_operation = 'CREATE' LIMIT 1000");
    while (it.hasNext() && rns.length < 200) { var e = it.next().changeEvent || {}; if (String(e.campaign || '').split('/').pop() === id && e.changeResourceName) rns.push(String(e.changeResourceName)); }
    for (i = 0; i < rns.length; i += 50) {
      var lote = rns.slice(i, i + 50).map(function (s) { return "'" + aspas(s) + "'"; }).join(', ');
      it = AdsApp.search("SELECT ad_group_criterion.resource_name FROM ad_group_criterion WHERE ad_group_criterion.resource_name IN (" + lote + ") AND ad_group_criterion.type = 'KEYWORD' AND ad_group_criterion.negative = FALSE AND ad_group_criterion.status = 'ENABLED'");
      while (it.hasNext()) alvo.push(it.next().adGroupCriterion.resourceName);
    }
    for (i = 0; i < alvo.length; i++) {
      r = AdsApp.mutate({ adGroupCriterionOperation: { update: { resourceName: alvo[i], status: 'PAUSED' }, updateMask: 'status' } });
      if (r.isSuccessful()) feito++;
    }
  }
  return { ok: true, n: feito };
}
var GEO = { US: 2840, GB: 2826, CA: 2124, AU: 2036, NZ: 2554, IE: 2372 };
var LINGUA = { en: 1000, de: 1001, fr: 1002, es: 1003, it: 1004, pt: 1014 };
function aspas(s) { return String(s).replace(/\\\\/g, '\\\\\\\\').replace(/'/g, "\\\\'"); }
function micros(v) { return String(Math.round(Number(v) * 1e6)); }
function criarCampanha(p) {
  var conta = AdsApp.currentAccount(), moeda = conta.getCurrencyCode();
  if (!p || !p.nome || !GEO[p.pais] || !LINGUA[p.idioma]) return { ok: false, msg: 'Plano incompleto.' };
  if (p.moeda !== moeda) return { ok: false, msg: 'A conta é em ' + moeda + ' e o plano veio em ' + p.moeda + '. Monta de novo no ZenSpy com a moeda da conta.' };
  if (!(p.orc > 0) || !(p.cpc > 0) || p.cpc > p.orc) return { ok: false, msg: 'Orçamento ou lance fora da trava.' };
  if (AdsApp.search("SELECT campaign.id FROM campaign WHERE campaign.name = '" + aspas(p.nome) + "' AND campaign.status != 'REMOVED'").hasNext())
    return { ok: false, msg: 'Já existe uma campanha com esse nome na conta: nada foi criado.' };
  var cid = conta.getCustomerId().replace(/-/g, ''), id = -1, ops = [], i;
  function tmp(tipo) { return 'customers/' + cid + '/' + tipo + '/' + (id--); }
  var orc = tmp('campaignBudgets'), camp = tmp('campaigns'), grupo = tmp('adGroups');
  ops.push({ campaignBudgetOperation: { create: { resourceName: orc, name: p.nome + ' · ' + new Date().getTime(), amountMicros: micros(p.orc), deliveryMethod: 'STANDARD', explicitlyShared: false } } });
  ops.push({ campaignOperation: { create: { resourceName: camp, name: p.nome, status: 'PAUSED', advertisingChannelType: 'SEARCH', campaignBudget: orc,
    manualCpc: { enhancedCpcEnabled: false }, networkSettings: { targetGoogleSearch: true, targetSearchNetwork: false, targetContentNetwork: false, targetPartnerSearchNetwork: false },
    geoTargetTypeSetting: { positiveGeoTargetType: 'PRESENCE' }, containsEuPoliticalAdvertising: 'DOES_NOT_CONTAIN_EU_POLITICAL_ADVERTISING' } } });
  ops.push({ campaignCriterionOperation: { create: { campaign: camp, location: { geoTargetConstant: 'geoTargetConstants/' + GEO[p.pais] } } } });
  ops.push({ campaignCriterionOperation: { create: { campaign: camp, language: { languageConstant: 'languageConstants/' + LINGUA[p.idioma] } } } });
  for (i = 0; i < (p.negs || []).length; i++) ops.push({ campaignCriterionOperation: { create: { campaign: camp, negative: true, keyword: { text: p.negs[i], matchType: 'BROAD' } } } });
  ops.push({ adGroupOperation: { create: { resourceName: grupo, name: p.grupo, status: 'ENABLED', campaign: camp, type: 'SEARCH_STANDARD', cpcBidMicros: micros(p.cpc) } } });
  for (i = 0; i < p.kws.length; i++) ops.push({ adGroupCriterionOperation: { create: { adGroup: grupo, status: 'ENABLED', keyword: { text: p.kws[i].t, matchType: p.kws[i].m } } } });
  var tit = [], des = [];
  for (i = 0; i < p.tit.length; i++) tit.push(i === 0 && p.fixa ? { text: p.tit[i], pinnedField: 'HEADLINE_1' } : { text: p.tit[i] });
  for (i = 0; i < p.des.length; i++) des.push({ text: p.des[i] });
  ops.push({ adGroupAdOperation: { create: { adGroup: grupo, status: 'ENABLED', ad: { finalUrls: [p.url], responsiveSearchAd: { headlines: tit, descriptions: des, path1: p.path1 || '' } } } } });
  for (i = 0; i < (p.sl || []).length; i++) {
    var a = tmp('assets'), s = p.sl[i], sl = { linkText: s.t };
    if (s.d1 && s.d2) { sl.description1 = s.d1; sl.description2 = s.d2; }
    ops.push({ assetOperation: { create: { resourceName: a, finalUrls: [s.u], sitelinkAsset: sl } } });
    ops.push({ campaignAssetOperation: { create: { campaign: camp, asset: a, fieldType: 'SITELINK' } } });
  }
  for (i = 0; i < (p.co || []).length; i++) {
    var b = tmp('assets');
    ops.push({ assetOperation: { create: { resourceName: b, calloutAsset: { calloutText: p.co[i] } } } });
    ops.push({ campaignAssetOperation: { create: { campaign: camp, asset: b, fieldType: 'CALLOUT' } } });
  }
  var R = AdsApp.mutateAll(ops, { partialFailure: false });
  for (i = 0; i < R.length; i++) if (!R[i].isSuccessful()) return { ok: false, msg: 'O Google recusou, nada foi criado: ' + String(R[i].getErrorMessages().join('; ')).slice(0, 220) };
  return { ok: true, msg: 'Campanha criada pausada: ' + p.nome + '. Confere e ativa no Google Ads.' };
}
var CONV = '${NOME_CONV}';
function convStatus() {
  var it = AdsApp.search("SELECT conversion_action.id FROM conversion_action WHERE conversion_action.name = '" + CONV + "' AND conversion_action.status != 'REMOVED'");
  return it.hasNext() ? 'ok' : 'falta';
}
function criarConv(moeda) {
  var r = AdsApp.mutate({ conversionActionOperation: { create: { name: CONV, type: 'UPLOAD_CLICKS', category: 'PURCHASE', status: 'ENABLED',
    countingType: 'MANY_PER_CLICK', clickThroughLookbackWindowDays: 90, valueSettings: { defaultValue: 0, defaultCurrencyCode: moeda, alwaysUseDefaultValue: false } } } });
  if (!r.isSuccessful()) throw new Error(r.getErrorMessages().join('; '));
}
// vendas da rede -> conversões off-line (hora em UTC, como a função manda)
function subirVendas(V) {
  var up = AdsApp.bulkUploads().newCsvUpload(['Google Click ID', 'Conversion Name', 'Conversion Time', 'Conversion Value', 'Conversion Currency'], { timeZone: 'UTC' });
  up.forOfflineConversions();
  up.setFileName('ZenSpy vendas ' + Utilities.formatDate(new Date(), 'UTC', 'yyyy-MM-dd HH:mm'));
  var n = 0;
  for (var i = 0; i < V.length; i++) {
    var v = V[i], tem = typeof v.v === 'number' && isFinite(v.v) && v.v >= 0;
    if (!/^[A-Za-z0-9_-]{20,256}$/.test(String(v.c)) || !/^[0-9]{4}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2}$/.test(String(v.t)) || !/^[A-Z]{3}$/.test(String(v.m))) continue;
    up.append({ 'Google Click ID': v.c, 'Conversion Name': CONV, 'Conversion Time': v.t, 'Conversion Value': tem ? String(v.v) : '', 'Conversion Currency': tem ? v.m : '' });
    n++;
  }
  if (n) up.apply();
  return n;
}

// reembolso: retira (RETRACT) a venda que já tinha subido; mesma hora da venda, em UTC, como a função manda
// (ajuste de conversão por clique: support.google.com/google-ads/answer/7686280)
function tirarVendas(T) {
  var up = AdsApp.bulkUploads().newCsvUpload(['Google Click ID', 'Conversion Name', 'Conversion Time', 'Adjustment Time', 'Adjustment Type', 'Adjusted Value', 'Adjusted Value Currency'], { timeZone: 'UTC' });
  up.forOfflineConversions();
  up.setFileName('ZenSpy reembolsos ' + Utilities.formatDate(new Date(), 'UTC', 'yyyy-MM-dd HH:mm'));
  var n = 0, H = /^[0-9]{4}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2}$/;
  for (var i = 0; i < T.length; i++) {
    var x = T[i];
    if (!/^[A-Za-z0-9_-]{20,256}$/.test(String(x.c)) || !H.test(String(x.t)) || !H.test(String(x.a))) continue;
    up.append({ 'Google Click ID': x.c, 'Conversion Name': CONV, 'Conversion Time': x.t, 'Adjustment Time': x.a, 'Adjustment Type': 'RETRACT', 'Adjusted Value': '', 'Adjusted Value Currency': '' });
    n++;
  }
  if (n) up.apply();
  return n;
}

// freio: prejuízo das campanhas do produto desde o dia do freio (gasto menos vendas × comissão, na moeda da conta)
function frear(F) {
  var hoje = Utilities.formatDate(new Date(), AdsApp.currentAccount().getTimeZone(), 'yyyy-MM-dd');
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(String(F.desde)) || !(F.limite > 0) || !(F.comissao >= 0)) return { id: F.id, perda: null, disparou: false, msg: 'Freio com dado inválido.' };
  var desde = F.desde > hoje ? hoje : F.desde, quer = {}, custo = 0, vendas = 0, it, r, k;
  for (k = 0; k < F.campanhas.length; k++) quer[limpa(F.campanhas[k])] = 1;
  it = AdsApp.search("SELECT campaign.name, metrics.cost_micros, metrics.conversions FROM campaign WHERE segments.date BETWEEN '" + desde + "' AND '" + hoje + "'");
  while (it.hasNext()) { r = it.next(); if (quer[limpa(r.campaign.name)]) { custo += (n(r.metrics.costMicros) || 0) / 1e6; vendas += n(r.metrics.conversions) || 0; } }
  var perda = Math.round((custo - vendas * F.comissao) * 100) / 100;
  if (perda < F.limite) return { id: F.id, perda: perda, disparou: false, msg: 'Prejuízo de ' + perda + ' de ' + F.limite + ' desde ' + desde + '.' };
  var C = campanhasPorNome(F.campanhas), p = 0;
  for (k = 0; k < C.length; k++) if (C[k].isEnabled()) { C[k].pause(); p++; }
  return { id: F.id, perda: perda, disparou: true, msg: 'O prejuízo chegou a ' + perda + ' (trava ' + F.limite + '): pausei ' + p + ' campanha(s).' };
}

// acelerador: sobe o orçamento da campanha em até A.passo, sem passar do teto, quando os 3 últimos dias completos
// tiveram venda com custo por venda até a meta, ela perde busca por orçamento e o último aumento foi há 3+ dias
function acelerar(A) {
  var tz = AdsApp.currentAccount().getTimeZone(), agora = new Date().getTime();
  function dia(k) { return Utilities.formatDate(new Date(agora - k * 864e5), tz, 'yyyy-MM-dd'); }
  var fora = { id: A.id, subiu: false, orc: null, msg: '' };
  if (!(A.meta > 0) || !(A.teto > 0) || !(A.passo > 0 && A.passo <= 0.2)) { fora.msg = 'Acelerador com dado inválido.'; return fora; }
  if (A.ultimo && A.ultimo > dia(3)) { fora.msg = 'Subiu em ' + A.ultimo + ': espera 3 dias antes do próximo aumento.'; return fora; }
  var C = campanhasPorNome([A.campanha]), c = null;
  for (var i = 0; i < C.length; i++) if (C[i].isEnabled()) c = C[i];
  if (!c) { fora.msg = 'Campanha pausada ou não encontrada: nada pra subir.'; return fora; }
  var b = c.getBudget(), atual = b.getAmount();
  fora.orc = atual;
  if (b.isExplicitlyShared()) { fora.msg = 'Orçamento compartilhado: o acelerador não mexe nele.'; return fora; }
  if (atual >= A.teto - 0.005) { fora.msg = 'Já está no teto de ' + A.teto + '.'; return fora; }
  var D = {}, it = AdsApp.search("SELECT segments.date, metrics.cost_micros, metrics.conversions, metrics.search_budget_lost_impression_share FROM campaign WHERE campaign.id = " + c.getId() + " AND segments.date BETWEEN '" + dia(3) + "' AND '" + dia(1) + "'"), r, perd = [], k;
  while (it.hasNext()) {
    r = it.next();
    D[r.segments.date] = { custo: (n(r.metrics.costMicros) || 0) / 1e6, vendas: n(r.metrics.conversions) || 0 };
    if (n(r.metrics.searchBudgetLostImpressionShare) !== null) perd.push(n(r.metrics.searchBudgetLostImpressionShare));
  }
  for (k = 1; k <= 3; k++) {
    var d = D[dia(k)];
    if (!d || !(d.vendas > 0)) { fora.msg = 'Sem venda em ' + dia(k) + ': precisa de 3 dias seguidos com venda dentro da meta.'; return fora; }
    if (d.custo / d.vendas > A.meta) { fora.msg = 'Em ' + dia(k) + ' o custo por venda (' + Math.round(d.custo / d.vendas * 100) / 100 + ') passou da meta de ' + A.meta + '.'; return fora; }
  }
  var mp = 0;
  for (k = 0; k < perd.length; k++) mp += perd[k] / perd.length;
  if (perd.length && mp < 0.05) { fora.msg = 'A campanha quase não perde busca por orçamento: subir não traz mais venda agora.'; return fora; }
  var novo = Math.min(A.teto, Math.round(atual * (1 + A.passo) * 100) / 100);
  if (!(novo > atual + 0.005)) { fora.msg = 'Já está no teto de ' + A.teto + '.'; return fora; }
  b.setAmount(novo);
  return { id: A.id, subiu: true, orc: novo, dia: dia(0), msg: 'Subi o orçamento de ' + atual + ' pra ' + novo + ': 3 dias com venda dentro da meta de ' + A.meta + '.' };
}

// meta de CPA automática: põe ou ajusta a meta da campanha (1x a cada 7 dias), entre a meta final e a comissão
function metaCpa(M) {
  var tz = AdsApp.currentAccount().getTimeZone(), agora = new Date().getTime();
  function dia(k) { return Utilities.formatDate(new Date(agora - k * 864e5), tz, 'yyyy-MM-dd'); }
  function r2(x) { return Math.round(x * 100) / 100; }
  var fora = { id: M.id, meta: M.atual || null, mudou: false, msg: '' };
  if (!(M.empate > 0) || !(M.alvo > 0) || !(M.alvo < M.empate)) { fora.msg = 'Meta automática com dado inválido.'; return fora; }
  var C = campanhasPorNome([M.campanha]), c = null;
  for (var i = 0; i < C.length; i++) if (C[i].isEnabled()) c = C[i];
  if (!c) { fora.msg = 'Campanha pausada ou não encontrada: nada pra ajustar.'; return fora; }
  var id = String(c.getId()), it = AdsApp.search('SELECT campaign.bidding_strategy_type, campaign.bidding_strategy, campaign.target_cpa.target_cpa_micros, campaign.maximize_conversions.target_cpa_micros FROM campaign WHERE campaign.id = ' + id);
  if (!it.hasNext()) { fora.msg = 'Não consegui ler o lance da campanha.'; return fora; }
  var cp = it.next().campaign || {}, tipo = String(cp.biddingStrategyType || '');
  if (cp.biddingStrategy) { fora.msg = 'A campanha usa uma estratégia de portfólio: a meta automática não mexe nela.'; return fora; }
  var cur = null;
  if (tipo === 'TARGET_CPA') cur = n(cp.targetCpa && cp.targetCpa.targetCpaMicros);
  else if (tipo === 'MAXIMIZE_CONVERSIONS') cur = n(cp.maximizeConversions && cp.maximizeConversions.targetCpaMicros);
  else if (['MANUAL_CPC', 'ENHANCED_CPC', 'TARGET_SPEND'].indexOf(tipo) < 0) { fora.msg = 'A campanha usa ' + tipo + ': a meta automática só mexe em cliques, CPC manual ou conversões.'; return fora; }
  cur = cur > 0 ? r2(cur / 1e6) : null;
  fora.meta = cur;
  function tot(a, b) {
    var q = AdsApp.search("SELECT metrics.cost_micros, metrics.conversions FROM campaign WHERE campaign.id = " + id + " AND segments.date BETWEEN '" + dia(a) + "' AND '" + dia(b) + "'"), t = { c: 0, v: 0 }, x;
    while (q.hasNext()) { x = q.next(); t.c += (n(x.metrics.costMicros) || 0) / 1e6; t.v += n(x.metrics.conversions) || 0; }
    return t;
  }
  var t30 = tot(30, 1), cpa30 = t30.v > 0 ? t30.c / t30.v : null, novo = null, porque = '';
  if (cur === null) {
    if (t30.v < 5) { fora.msg = 'Com ' + Math.round(t30.v) + ' venda(s) em 30 dias, espera chegar a 5 pra pôr a meta.'; return fora; }
    if (cpa30 > M.empate) { fora.msg = 'Cada venda saiu por ' + r2(cpa30) + ' em 30 dias, acima da comissão de ' + M.empate + ': acerta as palavras antes de pôr a meta.'; return fora; }
    novo = cpa30 >= M.alvo ? cpa30 : Math.min(M.alvo, cpa30 * 1.2);
    porque = 'troquei o lance pra CPA desejado com a meta no custo por venda dos 30 dias (' + Math.round(t30.v) + ' vendas)';
  } else {
    if (M.atual && Math.abs(cur - M.atual) > 0.01) { fora.msg = 'A meta mudou pra ' + cur + ' fora do ZenSpy: sigo a partir dela.'; return fora; }
    if (cur > M.empate) { novo = M.empate; porque = 'a meta passava da comissão, baixei pro empate'; }
    else if (M.ultimo && M.ultimo > dia(7)) { fora.msg = 'Mudou em ' + M.ultimo + ': espera 7 dias pra ver o efeito.'; return fora; }
    else {
      var t7 = tot(7, 1), cpa7 = t7.v > 0 ? t7.c / t7.v : null;
      if (t30.v >= 30 && cpa30 < cur * 0.8 && cur < M.alvo) { novo = Math.min(M.alvo, cur * 1.2); porque = 'sobrou margem com ' + Math.round(t30.v) + ' vendas em 30 dias, subi a meta pra ganhar mais vendas'; }
      else if (cur > M.alvo && t7.v >= 3 && cpa7 <= cur * 1.1) { novo = Math.max(M.alvo, cur * 0.9); porque = 'os 7 dias venderam perto da meta, baixei 10% rumo a ' + M.alvo; }
      else if (cur <= M.alvo + 0.005) { fora.msg = 'Já está na meta final de ' + M.alvo + '.'; return fora; }
      else { fora.msg = 'Com ' + Math.round(t7.v) + ' venda(s) em 7 dias' + (cpa7 ? ' a ' + r2(cpa7) : '') + ', a meta de ' + cur + ' fica como está.'; return fora; }
    }
  }
  novo = r2(Math.min(novo, M.empate));
  if (!(novo > 0) || (cur !== null && Math.abs(novo - cur) < 0.01)) { fora.msg = 'A meta de ' + cur + ' fica como está.'; return fora; }
  var cid = AdsApp.currentAccount().getCustomerId().replace(/-/g, ''), rn = 'customers/' + cid + '/campaigns/' + id, mc = String(Math.round(novo * 1e6)), r;
  if (tipo === 'MAXIMIZE_CONVERSIONS') r = AdsApp.mutate({ campaignOperation: { update: { resourceName: rn, maximizeConversions: { targetCpaMicros: mc } }, updateMask: 'maximize_conversions.target_cpa_micros' } });
  else {
    r = AdsApp.mutate({ campaignOperation: { update: { resourceName: rn, targetCpa: { targetCpaMicros: mc } }, updateMask: 'target_cpa.target_cpa_micros' } });
    if (!r.isSuccessful() && tipo !== 'TARGET_CPA') r = AdsApp.mutate({ campaignOperation: { update: { resourceName: rn, maximizeConversions: { targetCpaMicros: mc } }, updateMask: 'maximize_conversions.target_cpa_micros' } });
  }
  if (!r.isSuccessful()) { fora.msg = 'O Google recusou a meta: ' + String(r.getErrorMessages().join('; ')).slice(0, 200); return fora; }
  return { id: M.id, meta: novo, mudou: true, dia: dia(0), msg: 'Meta de ' + (cur === null ? 'CPA' : cur) + ' pra ' + novo + ': ' + porque + '.' };
}

// anúncios ativos que o Google reprovou ou limitou agora: [campanha, status, [tópicos da política]]
function politica() {
  var out = [], it;
  try {
    it = AdsApp.search("SELECT campaign.name, ad_group_ad.policy_summary.approval_status, ad_group_ad.policy_summary.policy_topic_entries FROM ad_group_ad WHERE ad_group_ad.status = 'ENABLED' AND ad_group.status != 'REMOVED' AND campaign.status != 'REMOVED' AND ad_group_ad.policy_summary.approval_status IN ('DISAPPROVED', 'APPROVED_LIMITED', 'AREA_OF_INTEREST_ONLY')");
    while (it.hasNext() && out.length < 200) {
      var r = it.next(), ps = (r.adGroupAd && r.adGroupAd.policySummary) || {}, E = ps.policyTopicEntries || [], t = [];
      for (var i = 0; i < E.length && t.length < 5; i++) {
        if (!E[i] || !E[i].topic || /^(DESCRIPTIVE|BROADENING)$/.test(String(E[i].type || ''))) continue;
        t.push(String(E[i].topic));
      }
      out.push([r.campaign.name, String(ps.approvalStatus || ''), t]);
    }
  } catch (e) { Logger.log('Não consegui ler os anúncios reprovados: ' + (e && e.message || e)); return null; }
  if (out.length) Logger.log(out.length + ' anúncio(s) reprovado(s) ou limitado(s): o ZenSpy mostra no painel.');
  return out;
}

// custo, cliques e vendas dos últimos 30 dias por campanha de pesquisa ativa e rede (busca do Google, parceiros de
// pesquisa, Display): [campanha, BUSCA|PARC|DISP, custo, cliques, conv, parceiros ligados 1|0, Display ligada 1|0]
function redes() {
  var M = {}, liga = {}, out = [], it, k, n = 0, NOME = { SEARCH: 'BUSCA', SEARCH_PARTNERS: 'PARC', CONTENT: 'DISP' };
  try {
    it = AdsApp.search("SELECT campaign.name, campaign.network_settings.target_search_network, campaign.network_settings.target_content_network FROM campaign WHERE campaign.status = 'ENABLED' AND campaign.advertising_channel_type = 'SEARCH'");
    while (it.hasNext()) { var c0 = it.next().campaign || {}, ns = c0.networkSettings || {}; if (c0.name) liga[String(c0.name)] = [ns.targetSearchNetwork ? 1 : 0, ns.targetContentNetwork ? 1 : 0]; }
    it = AdsApp.search("SELECT campaign.name, segments.ad_network_type, metrics.cost_micros, metrics.clicks, metrics.conversions FROM campaign WHERE segments.date DURING LAST_30_DAYS AND campaign.status = 'ENABLED' AND campaign.advertising_channel_type = 'SEARCH' AND metrics.cost_micros > 0");
    while (it.hasNext()) {
      var r = it.next(), c = r.campaign || {}, R = NOME[String((r.segments || {}).adNetworkType || '')], m = r.metrics || {};
      if (!c.name || !R || !liga[c.name]) continue;
      k = c.name + '|' + R;
      if (!M[k]) { if (n >= 90) continue; n++; M[k] = [String(c.name), R, 0, 0, 0, liga[c.name][0], liga[c.name][1]]; }
      M[k][2] += Number(m.costMicros || 0) / 1e6; M[k][3] += Number(m.clicks || 0); M[k][4] += Number(m.conversions || 0);
    }
  } catch (x) { Logger.log('Não consegui ler as redes: ' + (x && x.message || x)); return null; }
  for (k in M) { M[k][2] = Math.round(M[k][2] * 100) / 100; M[k][4] = Math.round(M[k][4] * 100) / 100; out.push(M[k]); }
  return out;
}

// índice de qualidade: nota (1 a 10) e as 3 partes de cada palavra ativa que gastou nos últimos 30 dias, as 60 que
// mais gastaram: [campanha, palavra, nota, CTR esperada, relevância do anúncio, experiência na página (1 abaixo da
// média, 2 na média, 3 acima, 0 sem dado), custo, cliques, vendas]
function qualidadeKw() {
  var Q = {}, out = [], it, r, k, NV = { BELOW_AVERAGE: 1, AVERAGE: 2, ABOVE_AVERAGE: 3 };
  try {
    it = AdsApp.search("SELECT campaign.name, ad_group.id, ad_group_criterion.criterion_id, ad_group_criterion.keyword.text, ad_group_criterion.quality_info.quality_score, ad_group_criterion.quality_info.search_predicted_ctr, ad_group_criterion.quality_info.creative_quality_score, ad_group_criterion.quality_info.post_click_quality_score FROM ad_group_criterion WHERE ad_group_criterion.type = 'KEYWORD' AND ad_group_criterion.negative = FALSE AND ad_group_criterion.status = 'ENABLED' AND ad_group.status = 'ENABLED' AND campaign.status = 'ENABLED' AND campaign.advertising_channel_type = 'SEARCH'");
    while (it.hasNext()) {
      r = it.next(); var c = r.adGroupCriterion || {}, qi = c.qualityInfo || {}, nota = Number(qi.qualityScore || 0);
      if (!nota) continue;
      Q[(r.adGroup || {}).id + '~' + c.criterionId] = [String((r.campaign || {}).name || ''), String((c.keyword || {}).text || ''), nota, NV[qi.searchPredictedCtr] || 0, NV[qi.creativeQualityScore] || 0, NV[qi.postClickQualityScore] || 0, 0, 0, 0];
    }
    it = AdsApp.search("SELECT ad_group.id, ad_group_criterion.criterion_id, metrics.cost_micros, metrics.clicks, metrics.conversions FROM keyword_view WHERE segments.date DURING LAST_30_DAYS AND campaign.status = 'ENABLED' AND metrics.cost_micros > 0");
    while (it.hasNext()) {
      r = it.next(); k = (r.adGroup || {}).id + '~' + (r.adGroupCriterion || {}).criterionId; var m = r.metrics || {};
      if (!Q[k]) continue;
      Q[k][6] += Number(m.costMicros || 0) / 1e6; Q[k][7] += Number(m.clicks || 0); Q[k][8] += Number(m.conversions || 0);
    }
  } catch (x) { Logger.log('Não consegui ler o índice de qualidade: ' + (x && x.message || x)); return null; }
  for (k in Q) if (Q[k][6] > 0) { Q[k][6] = Math.round(Q[k][6] * 100) / 100; Q[k][8] = Math.round(Q[k][8] * 100) / 100; out.push(Q[k]); }
  return out.sort(function (a, b) { return b[6] - a[6]; }).slice(0, 60);
}

// títulos e descrições dos anúncios responsivos ativos: quantas vezes o Google mostrou cada um nos últimos 30 dias
// (os 8 anúncios com mais impressões): [campanha, id do anúncio, 'H' título ou 'D' descrição, texto, impressões,
// 1 se fixado]. Recurso que não apareceu entra com 0 (as consultas com métrica não trazem quem não apareceu).
function recursosAnuncio() {
  var A = {}, it, r, k, ads = {}, out = [];
  try {
    it = AdsApp.search("SELECT ad_group_ad_asset_view.resource_name, ad_group_ad_asset_view.field_type, ad_group_ad_asset_view.pinned_field, campaign.name, ad_group_ad.ad.id, asset.text_asset.text FROM ad_group_ad_asset_view WHERE ad_group_ad_asset_view.field_type IN ('HEADLINE', 'DESCRIPTION') AND ad_group_ad_asset_view.enabled = TRUE AND ad_group_ad.status = 'ENABLED' AND ad_group_ad.ad.type = 'RESPONSIVE_SEARCH_AD' AND ad_group.status = 'ENABLED' AND campaign.status = 'ENABLED' AND campaign.advertising_channel_type = 'SEARCH'");
    while (it.hasNext()) {
      r = it.next(); var v = r.adGroupAdAssetView || {}, tx = String(((r.asset || {}).textAsset || {}).text || ''), id = String(((r.adGroupAd || {}).ad || {}).id || '');
      if (!v.resourceName || !tx || !id) continue;
      A[v.resourceName] = [String((r.campaign || {}).name || ''), id, v.fieldType === 'HEADLINE' ? 'H' : 'D', tx, 0, /^(HEADLINE|DESCRIPTION)_[0-9]/.test(String(v.pinnedField || '')) ? 1 : 0];
    }
    it = AdsApp.search("SELECT ad_group_ad_asset_view.resource_name, metrics.impressions FROM ad_group_ad_asset_view WHERE segments.date DURING LAST_30_DAYS AND ad_group_ad_asset_view.field_type IN ('HEADLINE', 'DESCRIPTION') AND campaign.status = 'ENABLED' AND metrics.impressions > 0");
    while (it.hasNext()) { r = it.next(); k = (r.adGroupAdAssetView || {}).resourceName; if (A[k]) A[k][4] += Number((r.metrics || {}).impressions || 0); }
  } catch (x) { Logger.log('Não consegui ler os títulos dos anúncios: ' + (x && x.message || x)); return null; }
  for (k in A) { var a = A[k]; if (!ads[a[1]]) ads[a[1]] = { h: 0, L: [] }; ads[a[1]].L.push(a); if (a[2] === 'H') ads[a[1]].h += a[4]; }
  var ids = Object.keys(ads).sort(function (x, y) { return ads[y].h - ads[x].h; }).slice(0, 8);
  for (var i = 0; i < ids.length; i++) out = out.concat(ads[ids[i]].L);
  return out.slice(0, 160);
}

// campanhas de pesquisa ativas e o que o Google diz delas: status principal, motivos, impressões e custo dos últimos
// 7 dias e quantas palavras ativas estão com volume de pesquisa baixo, abaixo do lance da primeira página (só lance
// manual) ou reprovadas: [campanha, status, [motivos], impressões, custo, palavras, raras, abaixo, reprovadas],
// as 20 com menos impressões
function paradas() {
  var C = {}, out = [], it, r, nm, k;
  try {
    it = AdsApp.search("SELECT campaign.name, campaign.primary_status, campaign.primary_status_reasons, campaign.bidding_strategy_type FROM campaign WHERE campaign.status = 'ENABLED' AND campaign.advertising_channel_type = 'SEARCH'");
    while (it.hasNext()) {
      r = it.next(); var cp = r.campaign || {}; nm = String(cp.name || '');
      if (!nm) continue;
      C[nm] = [nm, String(cp.primaryStatus || ''), (cp.primaryStatusReasons || []).slice(0, 6).map(String), 0, 0, 0, 0, 0, 0, String(cp.biddingStrategyType || '') === 'MANUAL_CPC'];
    }
    it = AdsApp.search("SELECT campaign.name, metrics.impressions, metrics.cost_micros FROM campaign WHERE campaign.status = 'ENABLED' AND campaign.advertising_channel_type = 'SEARCH' AND segments.date DURING LAST_7_DAYS");
    while (it.hasNext()) { r = it.next(); nm = String((r.campaign || {}).name || ''); if (!C[nm]) continue; var m = r.metrics || {}; C[nm][3] += Number(m.impressions || 0); C[nm][4] += Number(m.costMicros || 0) / 1e6; }
    it = AdsApp.search("SELECT campaign.name, ad_group_criterion.system_serving_status, ad_group_criterion.approval_status, ad_group_criterion.effective_cpc_bid_micros, ad_group_criterion.position_estimates.first_page_cpc_micros FROM ad_group_criterion WHERE ad_group_criterion.type = 'KEYWORD' AND ad_group_criterion.negative = FALSE AND ad_group_criterion.status = 'ENABLED' AND ad_group.status = 'ENABLED' AND campaign.status = 'ENABLED' AND campaign.advertising_channel_type = 'SEARCH'");
    while (it.hasNext()) {
      r = it.next(); nm = String((r.campaign || {}).name || ''); if (!C[nm]) continue;
      var g = r.adGroupCriterion || {}, pe = g.positionEstimates || {}, fp = Number(pe.firstPageCpcMicros || 0), lc = Number(g.effectiveCpcBidMicros || 0);
      C[nm][5]++;
      if (g.systemServingStatus === 'RARELY_SERVED') C[nm][6]++;
      if (C[nm][9] && fp > 0 && lc > 0 && lc < fp) C[nm][7]++;
      if (g.approvalStatus === 'DISAPPROVED') C[nm][8]++;
    }
  } catch (x) { Logger.log('Não consegui ler o status das campanhas: ' + (x && x.message || x)); return null; }
  for (k in C) { C[k][4] = Math.round(C[k][4] * 100) / 100; out.push(C[k].slice(0, 9)); }
  return out.sort(function (a, b) { return a[3] - b[3]; }).slice(0, 20);
}

// negativas que valem pra campanha inteira, de cada campanha de pesquisa ativa: as da própria campanha e as das
// listas compartilhadas ligadas a ela (a de grupo fica de fora: costuma ser de propósito, pra separar um grupo do
// outro): [campanha, texto, tipo (EXACT, PHRASE, BROAD), 'C' ou 'L'], até 1200
function negativasConta() {
  var out = [], vis = {}, it, r, L = {}, ids;
  function add(c, t, mt, nv) { var k = c + '|' + t + '|' + mt; if (!c || !t || vis[k] || out.length >= 1200) return; vis[k] = 1; out.push([c, t, mt, nv]); }
  try {
    it = AdsApp.search("SELECT campaign.name, campaign_criterion.keyword.text, campaign_criterion.keyword.match_type FROM campaign_criterion WHERE campaign_criterion.negative = TRUE AND campaign_criterion.type = 'KEYWORD' AND campaign.status = 'ENABLED' AND campaign.advertising_channel_type = 'SEARCH'");
    while (it.hasNext()) { r = it.next(); var kc = (r.campaignCriterion || {}).keyword || {}; add(String((r.campaign || {}).name || ''), String(kc.text || ''), String(kc.matchType || ''), 'C'); }
    it = AdsApp.search("SELECT campaign.name, shared_set.id FROM campaign_shared_set WHERE campaign_shared_set.status = 'ENABLED' AND shared_set.type = 'NEGATIVE_KEYWORDS' AND campaign.status = 'ENABLED' AND campaign.advertising_channel_type = 'SEARCH'");
    while (it.hasNext()) { r = it.next(); var sid = String((r.sharedSet || {}).id || ''); if (sid) (L[sid] = L[sid] || []).push(String((r.campaign || {}).name || '')); }
    ids = Object.keys(L).slice(0, 30);
    if (ids.length) {
      it = AdsApp.search("SELECT shared_set.id, shared_criterion.keyword.text, shared_criterion.keyword.match_type FROM shared_criterion WHERE shared_criterion.type = 'KEYWORD' AND shared_set.id IN (" + ids.join(',') + ")");
      while (it.hasNext()) { r = it.next(); var ks = (r.sharedCriterion || {}).keyword || {}, cs = L[String((r.sharedSet || {}).id || '')] || []; for (var i = 0; i < cs.length; i++) add(cs[i], String(ks.text || ''), String(ks.matchType || ''), 'L'); }
    }
  } catch (x) { Logger.log('Não consegui ler as negativas: ' + (x && x.message || x)); return out.length ? out : null; }
  return out;
}

// v28: quantos sitelinks, frases de destaque e snippets cada campanha de pesquisa ativa usa (ideia 120)
// [['__conta', sl, co, sn], [campanha, sl, co, sn], ...]: conta a campanha e os grupos de anúncios dela; a conta vem à parte
function recursosConta() {
  var out = [], C = {}, it, r, A = { sl: 0, co: 0, sn: 0, pr: 0 }, F = { SITELINK: 'sl', CALLOUT: 'co', STRUCTURED_SNIPPET: 'sn', PRICE: 'pr' }, n;
  var W = "IN ('SITELINK', 'CALLOUT', 'STRUCTURED_SNIPPET', 'PRICE')";
  try {
    it = AdsApp.search("SELECT campaign.name FROM campaign WHERE campaign.status = 'ENABLED' AND campaign.advertising_channel_type = 'SEARCH'");
    while (it.hasNext()) { n = String((it.next().campaign || {}).name || ''); if (n) C[n] = C[n] || { sl: 0, co: 0, sn: 0, pr: 0 }; }
    it = AdsApp.search("SELECT campaign.name, campaign_asset.field_type FROM campaign_asset WHERE campaign_asset.status = 'ENABLED' AND campaign_asset.field_type " + W + " AND campaign.status = 'ENABLED' AND campaign.advertising_channel_type = 'SEARCH'");
    while (it.hasNext()) { r = it.next(); n = String((r.campaign || {}).name || ''); var f = F[String((r.campaignAsset || {}).fieldType || '')]; if (C[n] && f) C[n][f]++; }
    it = AdsApp.search("SELECT campaign.name, ad_group_asset.field_type FROM ad_group_asset WHERE ad_group_asset.status = 'ENABLED' AND ad_group_asset.field_type " + W + " AND campaign.status = 'ENABLED' AND campaign.advertising_channel_type = 'SEARCH' AND ad_group.status = 'ENABLED'");
    while (it.hasNext()) { r = it.next(); n = String((r.campaign || {}).name || ''); var g = F[String((r.adGroupAsset || {}).fieldType || '')]; if (C[n] && g) C[n][g]++; }
    it = AdsApp.search("SELECT customer_asset.field_type FROM customer_asset WHERE customer_asset.status = 'ENABLED' AND customer_asset.field_type " + W);
    while (it.hasNext()) { var h = F[String((it.next().customerAsset || {}).fieldType || '')]; if (h) A[h]++; }
  } catch (x) { Logger.log('Não consegui ler os sitelinks e frases de destaque: ' + (x && x.message || x)); return null; }
  out.push(['__conta', A.sl, A.co, A.sn, A.pr]);
  for (n in C) { if (out.length > 200) break; out.push([n, C[n].sl, C[n].co, C[n].sn, C[n].pr]); }
  return out;
}

// rastreio da venda: marcação automática e ações de conversão ativas, com quanto cada uma somou na coluna
// Conversões nos últimos 30 dias (é o que o lance e a ordem do dia contam como venda):
// [['__auto', 1|0], [nome, categoria, 1 se principal, tipo, conversões 30 dias], ...] até 25 ações
function rastreio() {
  var out = [], it, conv = {}, r;
  try {
    it = AdsApp.search('SELECT customer.auto_tagging_enabled FROM customer');
    if (it.hasNext()) out.push(['__auto', (it.next().customer || {}).autoTaggingEnabled ? 1 : 0]);
    var EV = envioVendas();
    if (EV) out.push(EV);
    it = AdsApp.search('SELECT segments.conversion_action_name, metrics.conversions FROM campaign WHERE segments.date DURING LAST_30_DAYS AND metrics.conversions > 0');
    while (it.hasNext()) { r = it.next(); var nm = String((r.segments || {}).conversionActionName || ''); if (nm) conv[nm] = (conv[nm] || 0) + Number((r.metrics || {}).conversions || 0); }
    it = AdsApp.search("SELECT conversion_action.name, conversion_action.category, conversion_action.primary_for_goal, conversion_action.type FROM conversion_action WHERE conversion_action.status = 'ENABLED' LIMIT 25");
    while (it.hasNext()) {
      var a = it.next().conversionAction || {};
      if (!a.name) continue;
      out.push([String(a.name), String(a.category || ''), a.primaryForGoal ? 1 : 0, String(a.type || ''), Math.round((conv[a.name] || 0) * 100) / 100]);
    }
  } catch (x) { Logger.log('Não consegui ler o rastreio das vendas: ' + (x && x.message || x)); return null; }
  return out;
}

// venda devolvida que o Google não contou: resumo de envio da ação ZenSpy - Compra nos últimos 7 dias
// ['__envio', status, contadas, recusadas, em análise, [[erro, fração], até 3]]; null sem envio ou se a conta não deixar ler
// (developers.google.com/google-ads/api/docs/conversions/upload-summaries)
function envioVendas() {
  var P = 'offline_conversion_upload_conversion_action_summary', it, ok = 0, fa = 0, pe = 0, st = '', E = {}, tem = false, RUIM = { NEEDS_ATTENTION: 2, EXCELLENT: 1 };
  try {
    it = AdsApp.search('SELECT ' + P + '.conversion_action_name, ' + P + '.status, ' + P + '.daily_summaries, ' + P + '.alerts, ' + P + '.successful_event_count, ' + P + '.total_event_count, ' + P + '.pending_event_count FROM ' + P);
    while (it.hasNext()) {
      var s = it.next().offlineConversionUploadConversionActionSummary || {}, D = s.dailySummaries || [], A = s.alerts || [], i;
      if (String(s.conversionActionName || '') !== CONV) continue;
      tem = true;
      if ((RUIM[s.status] || 0) >= (RUIM[st] || 0)) st = String(s.status || '');
      if (D.length) for (i = 0; i < D.length; i++) { ok += Number(D[i].successfulCount || 0); fa += Number(D[i].failedCount || 0); pe += Number(D[i].pendingCount || 0); }
      else { var t = Number(s.totalEventCount || 0), o = Number(s.successfulEventCount || 0), q = Number(s.pendingEventCount || 0); ok += o; pe += q; fa += Math.max(0, t - o - q); }
      for (i = 0; i < A.length; i++) {
        var er = A[i].error || {}, k = Object.keys(er)[0], c = k ? String(er[k] || '') : '', f = Number(A[i].errorPercentage || 0);
        if (/^[A-Z_0-9]{1,30}$/.test(c) && f >= 0 && (!E[c] || E[c] < f)) E[c] = Math.min(1, f);
      }
    }
  } catch (x) { Logger.log('Não consegui ler o resumo de envio das vendas: ' + (x && x.message || x)); return null; }
  if (!tem) return null;
  var L = Object.keys(E).map(function (c) { return [c, Math.round(E[c] * 1000) / 1000]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 3);
  return ['__envio', st, ok, fa, pe, L];
}

// custo, cliques e vendas dos últimos 30 dias por campanha ativa e faixa do dia, no fuso da conta:
// [campanha, faixa (MAD 0-6h, MAN 6-12h, TAR 12-18h, NOI 18-24h), custo, cliques, conv, 1 se já tem programação]
function horarios() {
  var M = {}, ag = {}, out = [], it, k, n = 0, B = ['MAD', 'MAN', 'TAR', 'NOI'];
  try {
    it = AdsApp.search("SELECT campaign.name FROM campaign_criterion WHERE campaign_criterion.type = 'AD_SCHEDULE' AND campaign.status = 'ENABLED'");
    while (it.hasNext()) ag[String((it.next().campaign || {}).name || '')] = 1;
    it = AdsApp.search("SELECT campaign.name, segments.hour, metrics.cost_micros, metrics.clicks, metrics.conversions FROM campaign WHERE segments.date DURING LAST_30_DAYS AND campaign.status = 'ENABLED' AND metrics.cost_micros > 0");
    while (it.hasNext()) {
      var r = it.next(), c = r.campaign || {}, h = Number((r.segments || {}).hour), m = r.metrics || {};
      if (!c.name || !(h >= 0 && h < 24)) continue;
      k = c.name + '|' + B[Math.floor(h / 6)];
      if (!M[k]) { if (n >= 120) continue; n++; M[k] = [String(c.name), B[Math.floor(h / 6)], 0, 0, 0, ag[c.name] ? 1 : 0]; }
      M[k][2] += Number(m.costMicros || 0) / 1e6; M[k][3] += Number(m.clicks || 0); M[k][4] += Number(m.conversions || 0);
    }
  } catch (x) { Logger.log('Não consegui ler os horários: ' + (x && x.message || x)); return null; }
  for (k in M) { M[k][2] = Math.round(M[k][2] * 100) / 100; M[k][4] = Math.round(M[k][4] * 100) / 100; out.push(M[k]); }
  return out;
}

// vendas e valor da ação do ZenSpy nos últimos 30 dias, por campanha (comissão de verdade, ideia 115): [campanha, vendas, valor]
function valorVendas() {
  var out = [], it;
  try {
    it = AdsApp.search("SELECT campaign.name, metrics.all_conversions, metrics.all_conversions_value FROM campaign WHERE segments.date DURING LAST_30_DAYS AND segments.conversion_action_name = '" + aspas(CONV) + "' AND metrics.all_conversions > 0");
    while (it.hasNext() && out.length < 60) {
      var r = it.next(), c = r.campaign || {}, m = r.metrics || {};
      if (!c.name) continue;
      out.push([String(c.name), Math.round(Number(m.allConversions || 0) * 100) / 100, Math.round(Number(m.allConversionsValue || 0) * 100) / 100]);
    }
  } catch (x) { Logger.log('Não consegui ler o valor das vendas: ' + (x && x.message || x)); return null; }
  return out;
}

// custo, cliques e vendas dos últimos 30 dias por campanha ativa e aparelho: [campanha, aparelho, custo, cliques, conv]
function aparelhos() {
  var out = [], it;
  try {
    it = AdsApp.search("SELECT campaign.name, segments.device, metrics.cost_micros, metrics.clicks, metrics.conversions FROM campaign WHERE segments.date DURING LAST_30_DAYS AND campaign.status = 'ENABLED' AND metrics.cost_micros > 0");
    while (it.hasNext() && out.length < 90) {
      var r = it.next(), c = r.campaign || {}, s = r.segments || {}, m = r.metrics || {};
      if (!c.name || !/^(MOBILE|DESKTOP|TABLET)$/.test(String(s.device || ''))) continue;
      out.push([String(c.name), String(s.device), Math.round(Number(m.costMicros || 0) / 1e4) / 100, Number(m.clicks || 0), Math.round(Number(m.conversions || 0) * 100) / 100]);
    }
  } catch (x) { Logger.log('Não consegui ler os aparelhos: ' + (x && x.message || x)); return null; }
  return out;
}

// gasto dos últimos 14 dias com quem estava fora do local escolhido, por campanha ativa:
// [campanha, tipo de local, custo fora, cliques fora, conversões fora, custo total, cliques total, conversões total]
function foraDoPais() {
  var M = {}, dentro = {}, out = [], it, k;
  try {
    it = AdsApp.search("SELECT campaign.name, campaign.geo_target_type_setting.positive_geo_target_type, user_location_view.targeting_location, metrics.cost_micros, metrics.clicks, metrics.conversions FROM user_location_view WHERE segments.date DURING LAST_14_DAYS AND campaign.status = 'ENABLED' AND metrics.impressions > 0");
    while (it.hasNext()) {
      var r = it.next(), c = r.campaign || {}, n = String(c.name || ''), m = r.metrics || {}, u = r.userLocationView || {};
      if (!n) continue;
      var a = M[n] || (M[n] = [n, String((c.geoTargetTypeSetting || {}).positiveGeoTargetType || ''), 0, 0, 0, 0, 0, 0]);
      var custo = Number(m.costMicros || 0) / 1e6, cl = Number(m.clicks || 0), cv = Number(m.conversions || 0);
      if (u.targetingLocation === true || u.targetingLocation === 'true') dentro[n] = 1;
      else { a[2] += custo; a[3] += cl; a[4] += cv; }
      a[5] += custo; a[6] += cl; a[7] += cv;
    }
  } catch (x) { Logger.log('Não consegui ler onde estavam as pessoas: ' + (x && x.message || x)); return null; }
  for (k in M) if (dentro[k] && M[k][5] > 0) { var z = M[k]; out.push([z[0], z[1], Math.round(z[2] * 100) / 100, z[3], Math.round(z[4] * 100) / 100, Math.round(z[5] * 100) / 100, z[6], Math.round(z[7] * 100) / 100]); }
  out.sort(function (x, y) { return y[2] - x[2]; });
  out = out.slice(0, 30);
  for (k = 0; k < out.length; k++) if (out[k][3] >= 3 && out[k][2] >= out[k][5] * 0.05) Logger.log('Fora do país: ' + out[k][0] + ' gastou ' + out[k][2] + ' com gente fora do local escolhido (' + out[k][3] + ' cliques). O ZenSpy mostra no painel.');
  return out;
}

// o que o Google (não você) mudou na conta nos últimos 14 dias: [quando, quem, recurso, operação, campanha, [campos]]
function mudancas() {
  var out = [], nomes = {}, it, tz, de, ate;
  try {
    tz = AdsApp.currentAccount().getTimeZone();
    de = Utilities.formatDate(new Date(Date.now() - 13 * 864e5), tz, 'yyyy-MM-dd'); ate = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd HH:mm:ss');
    it = AdsApp.search("SELECT campaign.id, campaign.name FROM campaign");
    while (it.hasNext()) { var c = it.next(); nomes[String(c.campaign.id)] = c.campaign.name; }
    it = AdsApp.search("SELECT change_event.change_date_time, change_event.client_type, change_event.change_resource_type, change_event.resource_change_operation, change_event.changed_fields, change_event.campaign FROM change_event WHERE change_event.change_date_time >= '" + de + "' AND change_event.change_date_time <= '" + ate + "' AND change_event.client_type IN ('GOOGLE_ADS_RECOMMENDATIONS_SUBSCRIPTION', 'GOOGLE_ADS_RECOMMENDATIONS', 'GOOGLE_ADS_AUTOMATED_RULE', 'INTERNAL_TOOL') ORDER BY change_event.change_date_time DESC LIMIT 500");
    while (it.hasNext() && out.length < 100) {
      var r = it.next(), e = r.changeEvent || {}, f = e.changedFields, id = String(e.campaign || '').split('/').pop();
      if (f && typeof f === 'object') f = (f.paths || []).join(',');
      out.push([String(e.changeDateTime || ''), String(e.clientType || ''), String(e.changeResourceType || ''), String(e.resourceChangeOperation || ''), nomes[id] || '', String(f || '').split(',').slice(0, 8)]);
    }
  } catch (x) { Logger.log('Não consegui ler o histórico de alterações: ' + (x && x.message || x)); return null; }
  if (out.length) Logger.log(out.length + ' mudança(s) que o Google fez sozinho: o ZenSpy mostra no painel.');
  return out;
}

// funil: a página final de cada campanha ativa abre? E o link de afiliado dela chega até o fim?
// [campanha, página, código, host do link ('' = não achei link), código do link (null = não conferi agora), oferta encerrada]
var REDES = /(^|\\.)(hop\\.clickbank\\.net|clickbank\\.net|buygoods\\.com|digistore24\\.com|maxweb\\.com|smartadv\\.com|gurumedia\\.com|clicksadv\\.com|mediascalers\\.com)$/;
var ENCERRADA = /(offer|product|page) (is )?no longer available|this offer (has been|is) (paused|disabled|removed|inactive)|hoplink (is )?(invalid|inactive)|product (is )?(currently )?unavailable for promotion/i;
function hostDe(u) { var m = /^https?:\\/\\/([^\\/?#:]+)/i.exec(String(u)); return m ? m[1].toLowerCase() : ''; }
function seguir(u, max) {
  var atual = u, k, resp, c, loc;
  for (k = 0; k <= max; k++) {
    try { resp = UrlFetchApp.fetch(atual, { followRedirects: false, muteHttpExceptions: true }); } catch (e) { return { c: 0, u: atual, t: '' }; }
    c = resp.getResponseCode();
    if (c < 300 || c >= 400) return { c: c, u: atual, t: c < 300 ? String(resp.getContentText()).slice(0, 300000) : '' };
    var H = resp.getAllHeaders(); loc = H.Location || H.location;
    if (loc && typeof loc === 'object' && loc.length) loc = loc[0];
    if (!loc) return { c: c, u: atual, t: '' };
    atual = /^https?:/i.test(loc) ? String(loc) : (/^\\//.test(loc) ? atual.replace(/^(https?:\\/\\/[^\\/]+).*$/i, '$1') + loc : atual.replace(/[^\\/]*$/, '') + loc);
  }
  return { c: 0, u: atual, t: '' };
}
function linkAfiliado(html, pagina) {
  var A = String(html).match(/<a\\b[^>]*>/gi) || [], i, h, rede = '', casa = hostDe(pagina);
  for (i = 0; i < A.length && i < 400; i++) {
    h = /href\\s*=\\s*["']([^"']+)["']/i.exec(A[i]); if (!h || !/^https?:/i.test(h[1])) continue;
    var u = h[1].replace(/&amp;/g, '&'), hs = hostDe(u);
    if (!hs || hs === casa) continue;
    if (/rel\\s*=\\s*["'][^"']*sponsored/i.test(A[i])) return u;
    if (!rede && REDES.test(hs)) rede = u;
  }
  return rede;
}
// sinais de site invadido no código da página que o funil já abriu (mesma régua do Socorro, js/infeccao.js, só os fortes):
// m minerador, d desvio de quem vem do buscador, c código que copia cartão, e script embaralhado, i quadro escondido de
// outro site, s link de cassino ou remédio pra outro site, h "hacked by". Só olha o HTML: não muda o pedido nem o robô.
var INV_MIN = /coinhive|cryptonight|coinimp|webminer|crypto-?loot|minero\\.cc|coin-?hive|monerominer|jsecoin/i;
var INV_SPAM = /\\b(casino|cassino|slot ?gacor|judi|togel|poker online|bet365|viagra|cialis|levitra|kamagra|porn|escort|payday loan|replica watches)\\b/i;
var INV_OK = /(^|\\.)(google|googletagmanager|doubleclick|googlesyndication|gstatic|youtube|youtube-nocookie|vimeo|wistia|facebook|tiktok|bing|clarity|hotjar|cloudflare|clickbank|maxweb|buygoods|digistore24)\\.[a-z.]+$/;
function invasao(html, pagina) {
  var t = String(html || ''), c = [], casa = hostDe(pagina).replace(/^www\\./, ''), js = (t.match(/<script\\b[^>]*>[\\s\\S]*?<\\/script>/gi) || []).join('\\n').slice(0, 400000), i, h, m;
  function fora(u) { var x = hostDe(u).replace(/^www\\./, ''); return !!x && x !== casa && x.slice(-casa.length - 1) !== '.' + casa && !INV_OK.test(x); }
  if (INV_MIN.test(js)) c.push('m');
  if (/document\\.referrer[\\s\\S]{0,400}(google|bing|yahoo|duckduckgo|yandex)[\\s\\S]{0,400}(location(\\.href)?\\s*=[^=]|location\\.(replace|assign)\\s*\\(|window\\.open\\s*\\()/i.test(js)) c.push('d');
  if (/(cc_?num|card_?number|cardnumber|cc-number|\\bcvv\\b|\\bcvc\\b|cc_?exp)[\\s\\S]{0,600}(XMLHttpRequest|fetch\\s*\\(|sendBeacon|new\\s+Image\\s*\\()/i.test(js)) c.push('c');
  if (/\\beval\\s*\\(\\s*(atob|unescape|String\\.fromCharCode|function\\s*\\(\\s*p\\s*,\\s*a\\s*,\\s*c\\s*,\\s*k\\s*,\\s*e)|document\\.write\\s*\\(\\s*(unescape|atob|String\\.fromCharCode)/i.test(js)) c.push('e');
  var F = t.match(/<iframe\\b[^>]*>/gi) || [];
  for (i = 0; i < F.length && i < 50; i++) {
    h = /src\\s*=\\s*["']?([^"'\\s>]+)/i.exec(F[i]);
    if (h && /^https?:/i.test(h[1]) && fora(h[1]) && /(width|height)\\s*=\\s*["']?[01]["'\\s>\\/]|display\\s*:\\s*none|visibility\\s*:\\s*hidden/i.test(F[i])) { c.push('i'); break; }
  }
  var A = /<a\\b[^>]*href\\s*=\\s*["'](https?:[^"']+)["'][^>]*>([\\s\\S]{0,200}?)<\\/a>/gi, k = 0;
  while ((m = A.exec(t)) && k++ < 600) if (fora(m[1]) && INV_SPAM.test(m[2].replace(/<[^>]*>/g, ' '))) { c.push('s'); break; }
  if (/hacked\\s+by\\b/i.test(t.replace(/<script\\b[\\s\\S]*?<\\/script>/gi, ''))) c.push('h');
  return c;
}
// radar das páginas no ar (ideia 112): cópia enxuta da página (sem comentário, estilo, svg e imagem embutida) e o md5
// dela; só vai pro ZenSpy a que mudou desde a última (pag_hash da chamada leve), até 10 por execução
var PAGS = [], PAGU = [];
function enxugar(t) { return String(t || '').replace(/<!--[\\s\\S]*?-->/g, '').replace(/<style\\b[\\s\\S]*?<\\/style>/gi, '').replace(/<svg\\b[\\s\\S]*?<\\/svg>/gi, '<svg></svg>').replace(/(src|href|srcset)\\s*=\\s*(["'])data:[^"']*\\2/gi, '$1=$2data:$2').replace(/[ \\t\\r]+/g, ' ').replace(/\\n\\s*\\n+/g, '\\n').slice(0, 150000); }
function md5(t) { var b = Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, t, Utilities.Charset.UTF_8), h = ''; for (var i = 0; i < b.length; i++) h += (((b[i] + 256) % 256) + 256).toString(16).slice(1); return h; }
function funil(comLink, H) {
  var out = [], vistas = {}, it, r, P, L, u, p, al, iv;
  try {
    it = AdsApp.search("SELECT campaign.name, ad_group_ad.ad.final_urls FROM ad_group_ad WHERE ad_group_ad.status = 'ENABLED' AND ad_group.status = 'ENABLED' AND campaign.status = 'ENABLED' AND campaign.advertising_channel_type = 'SEARCH'");
    while (it.hasNext() && out.length < 30) {
      r = it.next(); u = String(((r.adGroupAd && r.adGroupAd.ad && r.adGroupAd.ad.finalUrls) || [])[0] || '').replace(/[?#].*$/, '');
      if (!/^https?:\\/\\//i.test(u) || vistas[r.campaign.name + '|' + u]) continue;
      vistas[r.campaign.name + '|' + u] = 1;
      if (H && PAGU.indexOf(u.slice(0, 160)) < 0) PAGU.push(u.slice(0, 160));
      P = seguir(u, 5);
      if (P.c < 200 || P.c >= 300) { out.push([r.campaign.name, u, P.c, null, null, false]); continue; }
      iv = invasao(P.t, P.u);
      if (H && PAGS.length < 10) { var ex = enxugar(P.t), hh = ex.replace(/\\s/g, '') ? md5(ex) : ''; if (hh && H[u.slice(0, 160)] !== hh && !PAGS.some(function (x) { return x[0] === u.slice(0, 160); })) PAGS.push([u.slice(0, 160), hh, ex]); }
      al = linkAfiliado(P.t, P.u);
      if (!al) { out.push([r.campaign.name, u, P.c, '', null, false, iv]); continue; }
      if (!comLink) { out.push([r.campaign.name, u, P.c, hostDe(al), null, false, iv]); continue; }
      if (/hop\\.clickbank\\.net/i.test(hostDe(al))) al = /[?&]tid=/i.test(al) ? al.replace(/([?&]tid=)[^&#]*/i, '$1zscheck') : al + (al.indexOf('?') >= 0 ? '&' : '?') + 'tid=zscheck';
      L = seguir(al, 8);
      out.push([r.campaign.name, u, P.c, hostDe(al), L.c, ENCERRADA.test(L.t), iv]);
    }
  } catch (e) { Logger.log('Não consegui conferir as páginas: ' + (e && e.message || e)); return null; }
  for (var i = 0; i < out.length; i++) if (out[i][2] < 200 || out[i][2] >= 400 || (out[i][4] !== null && (out[i][4] < 200 || out[i][4] >= 400))) Logger.log('Funil: ' + out[i][0] + ' (' + out[i][1] + ') respondeu ' + out[i][2] + (out[i][4] !== null ? ', link ' + out[i][4] : '') + '.');
  return out;
}

function main() {
  if (!/^zs_[0-9a-f]{48}$/.test(CHAVE)) throw new Error('Gera o script no ZenSpy (botão Ligar a conta) ou cola a tua chave na linha CHAVE.');
  var aplica = !SO_LER && !AdsApp.getExecutionInfo().isPreview(), moeda = AdsApp.currentAccount().getCurrencyCode();
  var POL = politica(), R0 = enviar({ versao: '${VERSAO}' + (aplica ? '-aplica' : ''), leve: true, aplica: aplica, moeda: moeda, pol: POL, mud: mudancas(), geo: foraDoPais(), dev: aparelhos(), hor: horarios(), ras: rastreio(), net: redes(), qs: qualidadeKw(), tit: recursosAnuncio(), apa: paradas(), val: valorVendas(), neg: negativasConta(), rec: recursosConta() });
  var F = (aplica && R0 && R0.freios) || [], rf = [], PA0 = [], IV0 = [];
  for (var f = 0; f < F.length && f < 20; f++) {
    var z;
    try { z = frear(F[f]); } catch (e) { z = { id: F[f].id, perda: null, disparou: false, msg: String(e && e.message || e).slice(0, 200) }; }
    Logger.log('Freio ' + F[f].id + ': ' + z.msg);
    rf.push(z);
  }
  var HP = R0 && R0.pag_hash && typeof R0.pag_hash === 'object' ? R0.pag_hash : null;
  var FU = R0 ? funil(R0.completo !== false || R0.refaz_link === true, HP) : null;
  if (FU && (FU.length || R0.tem_funil === true || (HP && Object.keys(HP).length))) {   // sem campanha ativa e sem aviso velho: nem chama
    var RF = enviar(HP ? { versao: '${VERSAO}' + (aplica ? '-aplica' : ''), aplica: aplica, moeda: moeda, funil: FU, pag: PAGS, pag_urls: PAGU } : { versao: '${VERSAO}' + (aplica ? '-aplica' : ''), aplica: aplica, moeda: moeda, funil: FU }), PA = (aplica && RF && RF.parar) || [];
    PA0 = PA; IV0 = (RF && RF.inv) || [];
    for (var pa = 0; pa < PA.length && pa < 20; pa++) {
      var CP = campanhasPorNome(PA[pa].campanhas || []), np = 0;
      for (var q = 0; q < CP.length; q++) if (CP[q].isEnabled()) { CP[q].pause(); np++; }
      var oq = PA[pa].motivo === 'pagina' ? 'a página' : 'o link de afiliado';
      var fm = 'funil:' + PA[pa].motivo + ': ' + oq + ' ficou fora do ar em 2 conferências seguidas: pausei ' + np + ' campanha(s).', ja = null;
      for (var w = 0; w < rf.length; w++) if (rf[w].id === PA[pa].id) ja = rf[w];   // o freio já conferiu o prejuízo nesta hora: mantém a perda
      if (ja && ja.disparou) continue;   // o prejuízo já tinha disparado o freio
      if (ja) { ja.disparou = true; ja.msg = fm; } else rf.push({ id: PA[pa].id, perda: null, disparou: true, msg: fm });
      Logger.log('Freio ' + PA[pa].id + ': ' + oq + ' fora do ar 2x seguidas, pausei ' + np + ' campanha(s).');
    }
  }
  if (R0 && R0.completo === false) {   // o resumo do dia já foi: nesta hora, só o freio
    if (rf.length) enviar({ resultados_freios: rf });
    avisar(avisosDe({ rf: rf, F: F.concat(PA0), res: [], rc: [], rv: null, rr: null, ra: [], rm: [], pol: null, inv: IV0 }));
    Logger.log('O resumo de hoje já foi. Nesta execução só conferi o freio.');
    return;
  }
  var kw = [], termo = [], camp = [], it, r;
  it = AdsApp.search("SELECT segments.date, campaign.name, campaign.status, campaign_budget.amount_micros, metrics.impressions, metrics.clicks, metrics.cost_micros, metrics.conversions, metrics.search_impression_share, metrics.search_budget_lost_impression_share, metrics.search_rank_lost_impression_share FROM campaign WHERE segments.date DURING LAST_14_DAYS AND campaign.advertising_channel_type = 'SEARCH' AND metrics.impressions > 0");
  while (it.hasNext() && camp.length < 1000) {
    r = it.next();
    camp.push([r.segments.date, r.campaign.name, r.campaign.status, n(r.campaignBudget.amountMicros) / 1e6, n(r.metrics.clicks), n(r.metrics.costMicros) / 1e6, n(r.metrics.conversions), n(r.metrics.impressions), n(r.metrics.searchImpressionShare), n(r.metrics.searchBudgetLostImpressionShare), n(r.metrics.searchRankLostImpressionShare)]);
  }
  it = AdsApp.search("SELECT segments.date, campaign.name, ad_group_criterion.keyword.text, ad_group_criterion.keyword.match_type, metrics.impressions, metrics.clicks, metrics.cost_micros, metrics.conversions FROM keyword_view WHERE segments.date DURING LAST_14_DAYS AND metrics.impressions > 0");
  while (it.hasNext() && kw.length < 5000) {
    r = it.next();
    kw.push([r.segments.date, r.campaign.name, r.adGroupCriterion.keyword.text, r.adGroupCriterion.keyword.matchType, n(r.metrics.clicks), n(r.metrics.costMicros) / 1e6, n(r.metrics.conversions), n(r.metrics.impressions)]);
  }
  // v25: o termo que veio do AI Max (ampla do AI Max ou sem palavra-chave) vem marcado; se a conta não aceitar o campo, lê como antes
  var origem = true;
  try { it = AdsApp.search("SELECT segments.date, campaign.name, search_term_view.search_term, segments.search_term_match_type, segments.search_term_match_source, metrics.impressions, metrics.clicks, metrics.cost_micros, metrics.conversions FROM search_term_view WHERE segments.date DURING LAST_14_DAYS AND metrics.cost_micros > 0"); }
  catch (e) { origem = false; it = AdsApp.search("SELECT segments.date, campaign.name, search_term_view.search_term, segments.search_term_match_type, metrics.impressions, metrics.clicks, metrics.cost_micros, metrics.conversions FROM search_term_view WHERE segments.date DURING LAST_14_DAYS AND metrics.cost_micros > 0"); }
  while (it.hasNext() && termo.length < 5000) {
    r = it.next();
    var fonte = origem ? String(r.segments.searchTermMatchSource || '') : '';
    termo.push([r.segments.date, r.campaign.name, r.searchTermView.searchTerm, /^AI_MAX_(BROAD_MATCH|KEYWORDLESS)$/.test(fonte) ? fonte : r.segments.searchTermMatchType, n(r.metrics.clicks), n(r.metrics.costMicros) / 1e6, n(r.metrics.conversions), n(r.metrics.impressions)]);
  }
  var conv = aplica ? convStatus() : 'nao';
  var R = enviar({ versao: '${VERSAO}' + (aplica ? '-aplica' : ''), aplica: aplica, conv: conv, moeda: moeda, camp: camp, kw: kw, termo: termo });
  var A = (aplica && R && R.acoes) || [], res = [];
  for (var i = 0; i < A.length && i < 20; i++) {
    var x;
    try { x = aplicar(A[i]); } catch (e) { x = { ok: false, msg: String(e && e.message || e).slice(0, 200) }; }
    Logger.log('Ordem ' + A[i].id + ' (' + A[i].tipo + '): ' + x.msg);
    res.push({ id: A[i].id, ok: x.ok, msg: x.msg });
  }
  var N = (aplica && R && R.novas) || [], rc = [];
  for (var j = 0; j < N.length && j < 3; j++) {
    var y;
    try { y = criarCampanha(N[j].plano); } catch (e) { y = { ok: false, msg: String(e && e.message || e).slice(0, 200) }; }
    Logger.log('Campanha ' + N[j].id + ': ' + y.msg);
    rc.push({ id: N[j].id, ok: y.ok, msg: y.msg });
  }
  if (aplica && R && R.vendas_ligadas === true && conv === 'falta') {
    // ação nova: o Google pede umas horas antes do primeiro upload, então as vendas sobem na próxima execução
    try { criarConv(moeda); Logger.log('Criei a ação de conversão ' + CONV + '. As vendas sobem amanhã.'); } catch (e) { Logger.log('Não consegui criar a ação ' + CONV + ': ' + (e && e.message || e)); }
  }
  var V = (aplica && R && R.vendas) || [], rv = null;
  if (V.length) {
    var ids = [];
    for (var k = 0; k < V.length; k++) ids.push(V[k].id);
    try { var q = subirVendas(V); rv = { ids: ids, ok: true, msg: q + ' venda(s) enviada(s) ao Google. Aparecem em até 48 horas.' }; }
    catch (e) { rv = { ids: ids, ok: false, msg: String(e && e.message || e).slice(0, 200) }; }
    Logger.log('Vendas: ' + rv.msg);
  }
  var T = (aplica && R && R.retiradas) || [], rr = null;
  if (T.length) {
    var tids = [];
    for (var tk = 0; tk < T.length; tk++) tids.push(T[tk].id);
    try { var qt = tirarVendas(T); rr = { ids: tids, ok: true, msg: qt + ' venda(s) reembolsada(s) retirada(s) do Google.' }; }
    catch (e) { rr = { ids: tids, ok: false, msg: String(e && e.message || e).slice(0, 200) }; }
    Logger.log('Reembolsos: ' + rr.msg);
  }
  var AC = (aplica && R && R.aceleradores) || [], ra = [];
  for (var ac = 0; ac < AC.length && ac < 10; ac++) {
    var za;
    try { za = acelerar(AC[ac]); } catch (e) { za = { id: AC[ac].id, subiu: false, orc: null, msg: String(e && e.message || e).slice(0, 200) }; }
    Logger.log('Acelerador ' + AC[ac].id + ': ' + za.msg);
    ra.push(za);
  }
  var MT = (aplica && R && R.metas) || [], rm = [];
  for (var mt = 0; mt < MT.length && mt < 10; mt++) {
    var zm;
    try { zm = metaCpa(MT[mt]); } catch (e) { zm = { id: MT[mt].id, meta: null, mudou: false, msg: String(e && e.message || e).slice(0, 200) }; }
    Logger.log('Meta ' + MT[mt].id + ': ' + zm.msg);
    rm.push(zm);
  }
  if (res.length || rc.length || rv || rr || rf.length || ra.length || rm.length) enviar({ resultados: res, resultados_camp: rc, resultados_vendas: rv, resultados_retiradas: rr, resultados_freios: rf, resultados_acel: ra, resultados_metas: rm });
  avisar(avisosDe({ rf: rf, F: F.concat(PA0), res: res, rc: rc, rv: rv, rr: rr, ra: ra, rm: rm, AC: AC, MT: MT, pol: POL, inv: IV0 }));
}
`;
}

// linhas gravadas -> o mesmo formato que o Piloto tira do .csv ({tipo, linhas, moeda, temDia, temConv})
const MATCH={EXACT:'Exact',PHRASE:'Phrase',BROAD:'Broad',NEAR_EXACT:'Exact (close variant)',NEAR_PHRASE:'Phrase (close variant)',AI_MAX_BROAD_MATCH:'AI Max (broad)',AI_MAX_KEYWORDLESS:'AI Max (keywordless)'};
export function paraRelatorio(rows,rel,campanhas){
  const L=(rows||[]).filter(r=>r.rel===rel&&(!campanhas||campanhas.includes(r.campanha)));
  if(!L.length)return null;
  const mo=new Map();for(const r of L)if(r.moeda)mo.set(r.moeda,(mo.get(r.moeda)||0)+1);
  return{tipo:rel,moeda:[...mo].sort((a,b)=>b[1]-a[1])[0]?.[0]||'',temDia:true,temConv:true,temQs:false,
    linhas:L.map(r=>({txt:String(r.txt),tipo:MATCH[r.corresp]||String(r.corresp||''),cliques:+r.cliques||0,impr:+r.imp||0,custo:+r.custo||0,vendas:+r.conv||0,camp:String(r.campanha||''),dia:String(r.dia||''),qs:0,ctr:0,rel:0,pag:0}))};
}
// campanhas que parecem do produto (o nome da campanha cita o nome do produto); senão todas
export function campanhasDo(rows,kwNome){
  const C=[...new Set((rows||[]).map(r=>String(r.campanha||'')))].filter(Boolean);
  const p=String(kwNome||'').toLowerCase().split(' ').filter(x=>x.length>=3);
  const doP=C.filter(c=>p.length&&p.every(x=>c.toLowerCase().includes(x)));
  return{todas:C,doProduto:doP};
}
// cria uma chave nova (a mesma do Acesso por IA, js/ia.js) pra já vir dentro do script copiado
export async function chaveNova(){
  if(!S.sb||!S.email)return{erro:'Entra com a tua conta do ZenSpy pra gerar o script.'};
  try{const{data,error}=await S.sb.rpc('criar_chave_ia');
    if(error||!data)return{erro:/limite/i.test(error&&error.message||'')?'Você já tem 3 chaves. Apaga uma no botão 🤖 IA e gera de novo.':'Não deu pra gerar a chave agora. Tenta de novo daqui a pouco.'};
    return{chave:String(data)}}catch(e){return{erro:'Não deu pra gerar a chave agora. Tenta de novo daqui a pouco.'}}
}
// busca os números da conta do assinante (só as linhas dele: RLS)
export async function carregarDaConta(){
  if(!S.sb||!S.email)return{erro:'Entra com a tua conta do ZenSpy pra usar os números automáticos.'};
  const desde=new Date(Date.now()-15*864e5).toISOString().slice(0,10);
  try{
    const{data,error}=await S.sb.from('gestor_dias').select('rel,dia,campanha,txt,corresp,cliques,custo,conv,imp,orc,parc,perd_orc,perd_rank,estado,moeda,em').gte('dia',desde).order('dia').limit(20000);
    if(error)return{erro:'Não consegui ler os números agora. Tenta de novo daqui a pouco.'};
    if(!data||!data.length)return{vazio:true,erro:'Ainda não chegou nada do Script. Confere se ele rodou na conta (Scripts → Registros) e se a chave está certa.'};
    const ult=data.reduce((a,r)=>r.em>a?r.em:a,'');
    return{rows:data,em:ult};
  }catch(e){return{erro:'Não consegui ler os números agora. Tenta de novo daqui a pouco.'}}
}
