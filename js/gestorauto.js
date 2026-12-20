// Gestor de tráfego automático: o Script que o assinante cola na própria conta do Google Ads manda 1x por dia
// os números dos últimos 14 dias pra função zenspy-gestor (supabase/functions/zenspy-gestor), e o Piloto lê
// daqui a ordem do dia sem subir .csv. O Script só LÊ a conta (AdsApp.search) e não muda nada nela.
// Ligado com config gestorAuto:true, só depois de rodar supabase/gestor.sql e publicar a função (sim do Bruno).
// Piloto automático (config pilotoAuto:true, depois de supabase/gestor_acoes.sql): o script v3 com SO_LER = false
// também aplica as ordens que o assinante APROVOU no painel, com travas (até 20 por dia, orçamento no máximo +20%
// e só se ninguém mexeu nele, lance só em CPC manual, negativa sempre exata). Sem aprovação, não muda nada.
import {S} from './state.js';

const cfg=()=>((typeof window!=='undefined'&&window.ZENCI_CONFIG)||{});
export const autoLigado=()=>!!(cfg().gestorAuto&&cfg().url);
export const pilotoLigado=()=>!!(autoLigado()&&cfg().pilotoAuto);
const endereco=()=>`${String(cfg().url||'').replace(/\/+$/,'')}/functions/v1/zenspy-gestor/`;

// texto do Script do Google Ads (Ferramentas → Ações em massa → Scripts → +). Com a chave (gerada no ZenSpy na
// hora de copiar) o assinante só cola, autoriza e põe pra rodar todo dia.
export const VERSAO='v3';
export function scriptAds(chave='',aplica=false){
  const k=/^zs_[0-9a-f]{48}$/.test(String(chave))?String(chave):'COLE_AQUI_A_TUA_CHAVE_DO_ZENSPY';
  const so=!(aplica&&pilotoLigado());
  return `// ZenSpy: manda pro teu painel os números dos últimos 14 dias desta conta (campanha, palavra, termo de pesquisa,
// dia, impressões, cliques, custo, conversões, orçamento e parcela de impressões). Programação: diariamente.
// Pra parar, é só pausar ou apagar o script.
// SO_LER = true: só lê a conta, não pausa, não muda lance, não cria nada.
// SO_LER = false: também aplica as ordens que VOCÊ aprovou no painel do ZenSpy (botão Aplicar na conta), com travas:
// até 20 por dia, orçamento sobe no máximo 20% e só se ninguém mexeu nele desde a ordem, lance só em CPC manual,
// negativa sempre em correspondência exata. Sem a tua aprovação no painel, nada muda. No modo Visualizar, nada se aplica.
var SO_LER = ${so};
var CHAVE = '${k}'; // tua chave do ZenSpy: não mostra pra ninguém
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
function main() {
  if (!/^zs_[0-9a-f]{48}$/.test(CHAVE)) throw new Error('Gera o script no ZenSpy (botão Ligar a conta) ou cola a tua chave na linha CHAVE.');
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
  it = AdsApp.search("SELECT segments.date, campaign.name, search_term_view.search_term, segments.search_term_match_type, metrics.impressions, metrics.clicks, metrics.cost_micros, metrics.conversions FROM search_term_view WHERE segments.date DURING LAST_14_DAYS AND metrics.cost_micros > 0");
  while (it.hasNext() && termo.length < 5000) {
    r = it.next();
    termo.push([r.segments.date, r.campaign.name, r.searchTermView.searchTerm, r.segments.searchTermMatchType, n(r.metrics.clicks), n(r.metrics.costMicros) / 1e6, n(r.metrics.conversions), n(r.metrics.impressions)]);
  }
  var aplica = !SO_LER && !AdsApp.getExecutionInfo().isPreview();
  var R = enviar({ versao: '${VERSAO}' + (aplica ? '-aplica' : ''), aplica: aplica, moeda: AdsApp.currentAccount().getCurrencyCode(), camp: camp, kw: kw, termo: termo });
  var A = (aplica && R && R.acoes) || [], res = [];
  for (var i = 0; i < A.length && i < 20; i++) {
    var x;
    try { x = aplicar(A[i]); } catch (e) { x = { ok: false, msg: String(e && e.message || e).slice(0, 200) }; }
    Logger.log('Ordem ' + A[i].id + ' (' + A[i].tipo + '): ' + x.msg);
    res.push({ id: A[i].id, ok: x.ok, msg: x.msg });
  }
  if (res.length) enviar({ resultados: res });
}
`;
}

// linhas gravadas -> o mesmo formato que o Piloto tira do .csv ({tipo, linhas, moeda, temDia, temConv})
const MATCH={EXACT:'Exact',PHRASE:'Phrase',BROAD:'Broad',NEAR_EXACT:'Exact (close variant)',NEAR_PHRASE:'Phrase (close variant)'};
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
