// Gestor de tráfego automático: o Script que o assinante cola na própria conta do Google Ads manda 1x por dia
// os números dos últimos 14 dias pra função zenspy-gestor (supabase/functions/zenspy-gestor), e o Piloto lê
// daqui a ordem do dia sem subir .csv. O Script só LÊ a conta (AdsApp.search) e não muda nada nela.
// Ligado com config gestorAuto:true, só depois de rodar supabase/gestor.sql e publicar a função (sim do Bruno).
import {S} from './state.js';

const cfg=()=>((typeof window!=='undefined'&&window.ZENCI_CONFIG)||{});
export const autoLigado=()=>!!(cfg().gestorAuto&&cfg().url);
const endereco=()=>`${String(cfg().url||'').replace(/\/+$/,'')}/functions/v1/zenspy-gestor/`;

// texto do Script do Google Ads (Ferramentas → Ações em massa → Scripts → +). A chave fica a cargo do assinante.
export function scriptAds(){
  return `// ZenSpy: manda pro teu Piloto os números dos últimos 14 dias desta conta (palavra, termo de pesquisa,
// campanha, dia, cliques, custo e conversões). Só LÊ a conta: não pausa, não muda lance, não cria nada.
// Programação: diariamente. Pra parar, é só pausar ou apagar o script.
var CHAVE = 'COLE_AQUI_A_TUA_CHAVE_DO_ZENSPY'; // a chave zs_... que você cria no botão 🤖 IA do ZenSpy
var ENDERECO = '${endereco()}';

function main() {
  if (!/^zs_[0-9a-f]{48}$/.test(CHAVE)) throw new Error('Cola a tua chave do ZenSpy na linha CHAVE.');
  var kw = [], termo = [], it, r;
  it = AdsApp.search("SELECT segments.date, campaign.name, ad_group_criterion.keyword.text, ad_group_criterion.keyword.match_type, metrics.impressions, metrics.clicks, metrics.cost_micros, metrics.conversions FROM keyword_view WHERE segments.date DURING LAST_14_DAYS AND metrics.impressions > 0");
  while (it.hasNext() && kw.length < 5000) {
    r = it.next();
    kw.push([r.segments.date, r.campaign.name, r.adGroupCriterion.keyword.text, r.adGroupCriterion.keyword.matchType, Number(r.metrics.clicks), Number(r.metrics.costMicros) / 1e6, Number(r.metrics.conversions)]);
  }
  it = AdsApp.search("SELECT segments.date, campaign.name, search_term_view.search_term, segments.search_term_match_type, metrics.clicks, metrics.cost_micros, metrics.conversions FROM search_term_view WHERE segments.date DURING LAST_14_DAYS AND metrics.cost_micros > 0");
  while (it.hasNext() && termo.length < 5000) {
    r = it.next();
    termo.push([r.segments.date, r.campaign.name, r.searchTermView.searchTerm, r.segments.searchTermMatchType, Number(r.metrics.clicks), Number(r.metrics.costMicros) / 1e6, Number(r.metrics.conversions)]);
  }
  var resp = UrlFetchApp.fetch(ENDERECO + CHAVE, {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    payload: JSON.stringify({ moeda: AdsApp.currentAccount().getCurrencyCode(), kw: kw, termo: termo })
  });
  Logger.log('ZenSpy respondeu ' + resp.getResponseCode() + ': ' + resp.getContentText());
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
    linhas:L.map(r=>({txt:String(r.txt),tipo:MATCH[r.corresp]||String(r.corresp||''),cliques:+r.cliques||0,custo:+r.custo||0,vendas:+r.conv||0,camp:String(r.campanha||''),dia:String(r.dia||''),qs:0,ctr:0,rel:0,pag:0}))};
}
// campanhas que parecem do produto (o nome da campanha cita o nome do produto); senão todas
export function campanhasDo(rows,kwNome){
  const C=[...new Set((rows||[]).map(r=>String(r.campanha||'')))].filter(Boolean);
  const p=String(kwNome||'').toLowerCase().split(' ').filter(x=>x.length>=3);
  const doP=C.filter(c=>p.length&&p.every(x=>c.toLowerCase().includes(x)));
  return{todas:C,doProduto:doP};
}
// busca os números da conta do assinante (só as linhas dele: RLS)
export async function carregarDaConta(){
  if(!S.sb||!S.email)return{erro:'Entra com a tua conta do ZenSpy pra usar os números automáticos.'};
  const desde=new Date(Date.now()-15*864e5).toISOString().slice(0,10);
  try{
    const{data,error}=await S.sb.from('gestor_dias').select('rel,dia,campanha,txt,corresp,cliques,custo,conv,moeda,em').gte('dia',desde).order('dia').limit(20000);
    if(error)return{erro:'Não consegui ler os números agora. Tenta de novo daqui a pouco.'};
    if(!data||!data.length)return{erro:'Ainda não chegou nada do Script. Confere se ele rodou na conta (Scripts → Registros) e se a chave está certa.'};
    const ult=data.reduce((a,r)=>r.em>a?r.em:a,'');
    return{rows:data,em:ult};
  }catch(e){return{erro:'Não consegui ler os números agora. Tenta de novo daqui a pouco.'}}
}
