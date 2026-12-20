// O Google mexeu sozinho: o Script v8 da conta do assinante lê o histórico de alterações (change_event) dos últimos 14
// dias e manda só o que não foi ele (linhas rel 'mud' da gestor_dias: dia da mudança, corresp = quem, txt =
// recurso|operação|campos, cliques = quantas). A faixa da conta mostra em português o que mudou, quando e onde
// desligar, porque recomendação aplicada sozinha pode abrir correspondência, ligar parceiros ou mexer no lance e no
// orçamento sem o assinante saber, e a ordem do dia passa a ler números de uma campanha que já não é a dele.
// Ligado com config mudAuto, depois de supabase/gestor_mudancas.sql e da função zenspy-gestor nova (sim do Bruno).
import {esc} from './util.js';

const QUEM={auto:'recomendação aplicada sozinha pelo Google',rec:'recomendação aceita na aba Recomendações',regra:'regra automática da conta',google:'a equipe do Google'};

// recurso|operação|campos -> o que mudou, em palavras; g = mexe no gasto ou no alcance
const MAPA=[
  [/target_cpa|target_roas/,'a meta de CPA ou ROAS',1],
  [/bidding_strategy|maximize_|manual_cpc|target_spend|BIDDING_STRATEGY/,'a estratégia de lance',1],
  [/CAMPAIGN_BUDGET|amount_micros|budget/,'o orçamento',1],
  [/target_search_network|target_partner/,'os parceiros de pesquisa',1],
  [/target_content_network/,'a rede de Display',1],
  [/ai_max|final_url_expansion|url_expansion|asset_automation|text_guidelines|keyword_match_type/,'o AI Max ou a expansão de URL',1],
  [/match_type/,'a correspondência das palavras',1],
  [/geo_target_type|positive_geo|location/,'o tipo de local (presença ou interesse)',1],
  [/^AD_GROUP_CRITERION\|CREATE/,'palavras novas',1],
  [/^AD_GROUP_CRITERION/,'as palavras',1],
  [/^CAMPAIGN_CRITERION/,'a segmentação (local, idioma ou negativas)',1],
  [/^(AD_GROUP_AD|AD)\|/,'os anúncios',0],
  [/ASSET/,'os recursos do anúncio (títulos, sitelinks, frases)',0],
  [/status/,'o status (ligar ou pausar)',1],
];
export function oQueMudou(txt){
  const t=String(txt||'');
  for(const[rx,pt,g]of MAPA)if(rx.test(t))return{pt,g:!!g};
  return{pt:'outra configuração',g:false};
}
const dm=d=>{const[,m,dd]=String(d||'').split('-');return dd&&m?`${dd}/${m}`:''};

// linhas 'mud' -> uma por campanha e quem mudou, com o que mudou junto e o dia mais recente
export function lerMudancas(rows){
  const L=(rows||[]).filter(r=>r.rel==='mud'&&QUEM[r.corresp]);
  if(!L.length)return[];
  const M=new Map();
  for(const r of L){
    const k=(r.campanha||'')+'|'+r.corresp;
    const a=M.get(k)||{campanha:String(r.campanha||''),quem:r.corresp,n:0,oque:new Map(),dia:'',gasto:false};
    a.n+=+r.cliques||1;
    const o=oQueMudou(r.txt);a.oque.set(o.pt,o.g);if(o.g)a.gasto=true;
    if(String(r.dia||'')>a.dia)a.dia=String(r.dia||'');
    M.set(k,a);
  }
  return[...M.values()].map(a=>({...a,oque:[...a.oque.keys()].sort((x,y)=>(a.oque.get(y)?1:0)-(a.oque.get(x)?1:0))}))
    .sort((x,y)=>(y.gasto?1:0)-(x.gasto?1:0)||(y.dia>x.dia?1:y.dia<x.dia?-1:0));
}
const lista=L=>L.length<2?L.join(''):L.slice(0,-1).join(', ')+' e '+L[L.length-1];

// bloco da faixa da conta
export function mudouH(D,{ex=false}={}){
  if(!D||!D.length)return'';
  const tot=D.reduce((a,d)=>a+d.n,0);
  const li=D.slice(0,5).map(d=>`<li class="gmud${d.gasto?' g':''}"><span>${d.gasto?'💸':'✏️'} ${d.campanha?`Na campanha <b>${esc(d.campanha)}</b>`:'Na conta'}, ${esc(QUEM[d.quem])} mudou <b>${esc(lista(d.oque.slice(0,3)))}</b>${d.dia?` (até ${esc(dm(d.dia))})`:''}.${d.gasto?' Isso mexe no gasto ou em quem vê o anúncio.':''}</span></li>`).join('');
  const mais=D.length>5?`<p class="cnote">E mais ${D.length-5} ${D.length-5===1?'campanha':'campanhas'}. O Histórico de alterações do Google Ads mostra todas.</p>`:'';
  const auto=D.some(d=>d.quem==='auto');
  return`<div class="gmudb"><p class="gctit"><b>🤖 O Google mexeu sozinho na tua conta: ${tot} ${tot===1?'mudança':'mudanças'} nos últimos 14 dias</b></p><ul>${li}</ul>${mais}
  <p class="cnote">Não foi você${ex?' (aqui é um exemplo)':''}. No Google Ads, <b>Histórico de alterações</b> mostra o antes e o depois de cada uma, pra desfazer o que não quer.${auto?' Pra parar, abre <b>Recomendações → Configurações de aplicação automática</b> e desliga as que não quer.':''} Se o custo ou as vendas mudaram depois dessas datas, essa pode ser a causa: a ordem do dia compara dias com campanhas diferentes, então espera uns 3 dias antes de decidir.</p></div>`;
}

// demo: recomendação automática no 1º produto (parceiros e correspondência) e regra no 3º (orçamento)
export function demoMudancas(nomes,em=new Date().toISOString()){
  const[a,,c]=nomes||[],R=[],d=n=>new Date(Date.parse(em)-n*864e5).toISOString().slice(0,10);
  const L=(dia,campanha,corresp,txt,cliques=1)=>R.push({rel:'mud',dia,campanha,txt,corresp,cliques,custo:0,conv:0,imp:0,moeda:'USD',em});
  if(a){L(d(2),`${a} · US`,'auto','CAMPAIGN|UPDATE|network_settings.target_search_network');L(d(2),`${a} · US`,'auto','AD_GROUP_CRITERION|CREATE|',3)}
  if(c)L(d(5),`${c} · teste`,'regra','CAMPAIGN_BUDGET|UPDATE|amount_micros');
  return R;
}
