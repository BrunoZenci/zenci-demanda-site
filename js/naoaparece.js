// Campanha que não aparece, lida sozinha (ideia 91, Script v24, supabase/gestor_aparece.sql): o script manda na chamada
// leve, pra cada campanha de pesquisa ativa, o status principal que o Google dá (pode rodar, limitada, não pode rodar…),
// os motivos dele, impressões e custo dos últimos 7 dias e quantas palavras ativas estão com volume de pesquisa baixo,
// abaixo do lance da primeira página (só lance manual) ou reprovadas. A função guarda na gestor_dias como rel 'apa'
// (campanha, txt = motivos separados por vírgula ou '-', corresp = "status|palavras|reprovadas", cliques = palavras com
// volume baixo, conv = palavras abaixo da primeira página, imp e custo = 7 dias).
// A faixa da conta avisa a campanha que o Google não está mostrando, ou está segurando, com o motivo em português e o
// que fazer, antes de o assinante perder dias esperando clique. É a versão sozinha do "📵 Por que não aparece" do
// Piloto (js/aparece.js), que pede o relatório de palavras. Só avisa; não muda nada na conta.
// Fonte: developers.google.com/google-ads/api/reference/rpc/latest/CampaignPrimaryStatusReasonEnum.CampaignPrimaryStatusReason
// e a ajuda "Why ads aren't showing" (support.google.com/google-ads/answer/9208915).
// Ligado com config apaAuto.
import {esc} from './util.js';

const POUCA=100;   // menos que isso em 7 dias = quase não aparece
const ST={NOT_ELIGIBLE:'não pode rodar',MISCONFIGURED:'está com configuração errada',LIMITED:'está limitada',PENDING:'ainda não começou',ENDED:'já terminou',LEARNING:'está com o lance aprendendo',ELIGIBLE:'pode rodar',PAUSED:'está pausada'};
const ANALISE='O Google costuma analisar em 24 a 48 horas, e em conta nova até 5 dias úteis. Espera a análise antes de mexer.';
const SOC='O aviso de anúncio reprovado nesta faixa mostra a política; o 🛟 Socorro monta o anúncio corrigido.';
// motivo do Google -> [o que é, o que fazer, trava (true = segura a campanha toda)]
const MOT={
  CAMPAIGN_PENDING:['a data de início ainda não chegou','Confere a data de início nas configurações da campanha.',true],
  CAMPAIGN_ENDED:['a data de fim já passou','Tira a data de fim ou põe uma nova nas configurações da campanha.',true],
  NO_AD_GROUPS:['não tem grupo de anúncios','Cria o grupo pelo kit ou sobe a campanha pronta pelo ZenSpy.',true],
  AD_GROUPS_PAUSED:['os grupos de anúncios estão pausados','Ativa o grupo de anúncios do teste.',true],
  NO_KEYWORDS:['não tem palavra-chave ativa','Põe as palavras do kit no grupo de anúncios.',true],
  KEYWORDS_PAUSED:['as palavras-chave estão pausadas','Ativa as palavras do teste.',true],
  NO_AD_GROUP_ADS:['não tem anúncio','Cria o anúncio com os textos do kit.',true],
  AD_GROUP_ADS_PAUSED:['os anúncios estão pausados','Ativa o anúncio do teste.',true],
  HAS_ADS_DISAPPROVED:['tem anúncio reprovado',SOC,true],
  HAS_ADS_LIMITED_BY_POLICY:['tem anúncio limitado por política',SOC,false],
  MOST_ADS_UNDER_REVIEW:['os anúncios ainda estão em análise',ANALISE,true],
  BUDGET_MISCONFIGURED:['o orçamento está com problema','Abre o orçamento da campanha e confere o valor por dia.',true],
  BIDDING_STRATEGY_MISCONFIGURED:['a estratégia de lance está com problema','Abre Lances na campanha. Meta de CPA sem nenhuma venda ainda costuma travar: volta pra Maximizar cliques até ter vendas.',true],
  BIDDING_STRATEGY_LIMITED:['a meta do lance está apertada','A meta de CPA (ou ROAS) está apertada demais e o Google entra em poucos leilões. Afrouxa a meta uns 10% a 20%, só até onde cabe na comissão.',false],
  BIDDING_STRATEGY_CONSTRAINED:['o lance está travado por um limite','Um limite de lance máximo ou de orçamento está segurando a estratégia. Confere o limite em Lances.',false],
  BIDDING_STRATEGY_LEARNING:['o lance está aprendendo','Depois de trocar lance ou meta, o Google leva uns dias aprendendo. Espera antes de mexer de novo.',false],
  SEARCH_VOLUME_LIMITED:['pouca gente busca essas palavras','Confere no dossiê se o produto tem busca no país e deixa as palavras com review e price em frase.',false],
  BUDGET_CONSTRAINED:['o orçamento acaba antes do fim do dia','Só sobe o orçamento quando a ordem do dia liberar.',false],
};
const plural=(n,um,v)=>`${n} ${n===1?um:v}`;
const num=x=>Number(x)||0;

// linhas 'apa' -> [{campanha, st, motivos, imp, custo, kws, raras, abaixo, reprov}]
export function lerParadas(rows){
  const P=[];
  for(const r of rows||[]){
    if(r.rel!=='apa')continue;
    const[st='',kws='0',reprov='0']=String(r.corresp||'').split('|');
    const t=String(r.txt||'');
    P.push({campanha:String(r.campanha||''),st,motivos:t&&t!=='-'?t.split(',').filter(Boolean):[],imp:num(r.imp),custo:num(r.custo),kws:num(kws),raras:num(r.cliques),abaixo:num(r.conv),reprov:num(reprov)});
  }
  return P;
}
// o que dizer de cada campanha; só entra a que o Google segura ou que quase não aparece
export function avisosParadas(P){
  const out=[];
  for(const c of P||[]){
    const pouca=c.imp<POUCA;
    const M=c.motivos.filter(m=>m!=='BUDGET_CONSTRAINED'||pouca).filter(m=>m!=='BIDDING_STRATEGY_LEARNING'||pouca);
    const trava=M.some(m=>(MOT[m]||[])[2]);
    const kwRuim=c.kws>=2&&(c.raras+c.abaixo+c.reprov)*2>=c.kws;
    const segura=['NOT_ELIGIBLE','MISCONFIGURED'].includes(c.st)||trava||M.includes('BIDDING_STRATEGY_LIMITED')||M.includes('BIDDING_STRATEGY_CONSTRAINED');
    if(!pouca&&!segura&&!kwRuim)continue;
    const itens=M.map(m=>MOT[m]?{o:MOT[m][0],f:MOT[m][1],trava:MOT[m][2]}:{o:`outro motivo do Google (${m.toLowerCase().replace(/_/g,' ')})`,f:'Passa o mouse no status da campanha no Google Ads pra ver o detalhe.',trava:false});
    if(c.raras)itens.push({o:`${c.raras} de ${plural(c.kws,'palavra','palavras')} com volume de pesquisa baixo`,f:'O Google quase não mostra palavra com pouca busca. Deixa as palavras com review e price em frase e confere no dossiê se o produto tem busca no país.'});
    if(c.abaixo)itens.push({o:`${plural(c.abaixo,'palavra','palavras')} com lance abaixo do da primeira página`,f:'Sobe o lance máximo aos poucos, só até onde cabe na tua meta, ou melhora o Índice de qualidade delas.'});
    if(c.reprov)itens.push({o:`${plural(c.reprov,'palavra reprovada','palavras reprovadas')} por política`,f:'Passa o mouse no status da palavra no Google Ads pra ver a política.'});
    if(pouca&&!trava&&!c.reprov)itens.push({o:c.st==='NOT_ELIGIBLE'&&!M.length?'o Google não diz o motivo':'se nada acima explica',f:'Confere nesta ordem: faturamento em dia e conta sem aviso no topo, verificação do anunciante concluída, local do país do teste com "Presença" e a Visualização e diagnóstico de anúncios (em Ferramentas) com uma busca do produto.',geral:true});
    out.push({...c,pouca,segura,trava,itens:itens.slice(0,5)});
  }
  return out.sort((a,b)=>(b.trava?1:0)-(a.trava?1:0)||a.imp-b.imp).slice(0,4);
}
function linha(a){
  const st=ST[a.st]||'';
  const topo=a.pouca?`teve ${plural(a.imp,'impressão','impressões')} em 7 dias${st&&a.st!=='ELIGIBLE'?` e ${st}`:''}`:`${st||'está limitada'} (${plural(a.imp,'impressão','impressões')} em 7 dias)`;
  return`<li class="ggeo g"><span>📵 <b>${esc(a.campanha)}</b> ${esc(topo)}.</span><ul>${a.itens.map(i=>`<li>${i.geral?'':'<b>'}${esc(i.o[0].toUpperCase()+i.o.slice(1))}${i.geral?'':'</b>'}. ${esc(i.f)}</li>`).join('')}</ul></li>`;
}
export function paradasH(P,{ex=false}={}){
  const A=avisosParadas(P);
  if(!A.length)return'';
  const n=A.filter(a=>a.pouca).length;
  const tit=n?(n===1?'Uma campanha quase não aparece':`${n} campanhas quase não aparecem`):(A.length===1?'O Google está segurando uma campanha':`O Google está segurando ${A.length} campanhas`);
  return`<div class="ggeob"><p class="gctit"><b>${esc(tit)}</b></p><ul>${A.map(linha).join('')}</ul>
  <p class="cnote">Do status que o Google dá a cada campanha${ex?' (aqui é um exemplo)':''}. O script confere a cada execução; depois de arrumar, o aviso some sozinho. Só avisa, não muda nada na conta.</p></div>`;
}
// demo: campanha de teste com a meta apertada e palavras com pouca busca
export function demoParadas(nomes,em=new Date().toISOString()){
  const c=(nomes||[])[2];
  if(!c)return[];
  return[{rel:'apa',dia:em.slice(0,10),campanha:`${c} · teste`,txt:'BIDDING_STRATEGY_LIMITED,SEARCH_VOLUME_LIMITED',corresp:'LIMITED|8|0',cliques:3,conv:0,imp:41,custo:3.1,moeda:'USD',em}];
}
