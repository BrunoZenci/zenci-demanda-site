// Vendia e caiu: o produto vendia e as vendas dos últimos dias caíram. Com o relatório por dia do Piloto, compara
// os 3 últimos dias com os dias antes deles e separa onde caiu: no anúncio aparecer (impressões), no clique
// (CTR e CPC) ou depois do clique (venda por clique). Cruza com o que o ZenSpy viu no mercado do produto:
// troca de checkout ou de preço do produtor e anunciante novo desde a coleta anterior.
// Ordem de conferência baseada na ajuda do Google Ads sobre quedas de desempenho em campanhas de Pesquisa
// (answer 12266223: mudança de configuração, rastreio de conversão e atraso, orçamento, anúncio ou palavra
// em revisão, conta, concorrência no leilão). Só lê o que o Piloto já leu; não mexe na tela.
import {fmtData} from './util.js';

const DIA=864e5;
const pct=x=>Math.round(Math.abs(x)*100)+'%';
const us=v=>'US$ '+(Math.round(v*100)/100).toLocaleString('pt-BR',{minimumFractionDigits:v%1?2:0,maximumFractionDigits:2});
const num=v=>(Math.round(v*10)/10).toLocaleString('pt-BR',{maximumFractionDigits:1});

// linhas do relatório (com .dia) -> [{dia,custo,cliques,impr,vendas}] em ordem; custo em dólar (cot)
export function diasCompletos(linhas,cot=1){
  const M=new Map();
  for(const r of linhas||[]){
    if(!r.dia)continue;
    const a=M.get(r.dia)||{dia:r.dia,custo:0,cliques:0,impr:0,vendas:0};
    a.custo+=(+r.custo||0)/cot;a.cliques+=+r.cliques||0;a.impr+=+r.impr||0;a.vendas+=+r.vendas||0;M.set(r.dia,a);
  }
  return[...M.values()].sort((a,b)=>a.dia<b.dia?-1:1);
}

const soma=L=>L.reduce((a,d)=>({custo:a.custo+d.custo,cliques:a.cliques+d.cliques,impr:a.impr+d.impr,vendas:a.vendas+d.vendas}),{custo:0,cliques:0,impr:0,vendas:0});
function media(L){
  const s=soma(L),n=L.length||1;
  return{dias:L.length,de:L[0]&&L[0].dia,ate:L.length?L[L.length-1].dia:'',
    impr:s.impr/n,cliques:s.cliques/n,custo:s.custo/n,vendas:s.vendas/n,
    ctr:s.impr?s.cliques/s.impr:null,cpc:s.cliques?s.custo/s.cliques:null,conv:s.cliques?s.vendas/s.cliques:null,cpa:s.vendas?s.custo/s.vendas:null};
}
const varia=(a,b)=>a!=null&&b!=null&&b>0?a/b-1:null;

// mercado: {ck:{em,para}, prc:{em}, ads: anunciantes a mais (ou a menos) desde a coleta anterior}
// -> null quando não caiu (ou não dá pra dizer), ou {base, rec, itens:[{s:'olha'|'?'|'cedo', k, t}], onde}
export function porQueCaiu({linhas,cot=1,mercado={}}={}){
  const D=diasCompletos(linhas,cot);
  if(D.length<6)return null;
  const rec=D.slice(-3),base=D.slice(-10,-3);
  // dias seguidos no calendário nos 3 últimos (relatório com buraco não compara bem)
  if(!rec.every((d,i)=>!i||Date.parse(d.dia)-Date.parse(rec[i-1].dia)===DIA))return null;
  const B=media(base),R=media(rec);
  // vendia: pelo menos 3 vendas nos dias de base e uma por dia ou perto disso a cada 3 dias
  if(B.vendas*base.length<3||B.vendas<.3)return null;
  // caiu: metade ou menos das vendas por dia
  if(R.vendas>B.vendas*.5)return null;
  const vI=varia(R.impr,B.impr),vC=varia(R.cliques,B.cliques),vCtr=varia(R.ctr,B.ctr),vCpc=varia(R.cpc,B.cpc),vConv=varia(R.conv,B.conv);
  const I=[];let onde='';
  const desde=dt=>dt&&dt>=B.de;   // aconteceu dentro da janela comparada
  const ck=mercado.ck&&Array.isArray(mercado.ck.para)&&mercado.ck.para.length&&desde(mercado.ck.em)?mercado.ck:null;
  const prc=mercado.prc&&desde(mercado.prc.em)?mercado.prc:null;
  const novos=+mercado.ads>0?+mercado.ads:0;
  // 1. o anúncio parou de aparecer
  if(vI!=null&&vI<=-.4){
    onde=onde||'aparece';
    I.push({s:'olha',k:'aparece',t:`O anúncio aparece bem menos: ${num(R.impr)} impressões por dia contra ${num(B.impr)} antes (${pct(vI)} a menos). No Google Ads, confere se algum anúncio ou palavra foi reprovado ou ficou limitado, se o orçamento ou o pagamento travou e a coluna Parcela de impressões perdida (classificação).`});
  }
  // 2. o clique ficou mais caro
  if(vCpc!=null&&vCpc>=.3){
    onde=onde||'cpc';
    I.push({s:'olha',k:'cpc',t:`O clique ficou ${pct(vCpc)} mais caro: ${us(R.cpc)} contra ${us(B.cpc)}. Alguém está disputando o leilão: olha a tela Insights do leilão e confere se você mudou lance ou estratégia nesses dias.`});
  }
  // 3. menos gente clica
  if(vCtr!=null&&vCtr<=-.3&&(vI==null||vI>-.4)){
    onde=onde||'ctr';
    I.push({s:'?',k:'ctr',t:`Menos gente clica no anúncio: ${pct(R.ctr)} contra ${pct(B.ctr)} antes. Costuma ser anúncio novo de concorrente acima do teu. Procura o produto no Google e compara os títulos.`});
  }
  // 4. cliques iguais, venda caiu: depois do clique
  if(vConv!=null&&vConv<=-.5&&(vC==null||vC>-.4)){
    onde=onde||'venda';
    I.push({s:ck||prc?'olha':'?',k:'venda',t:`Os cliques continuam (${num(R.cliques)} por dia contra ${num(B.cliques)}), mas a venda por clique caiu ${pct(vConv)}. O problema está depois do clique: abre o teu link de afiliado no celular até o checkout e testa a ponte no passo 2.`});
  }
  if(ck)I.push({s:'olha',k:'checkout',t:`O produtor trocou o checkout em ${fmtData(ck.em)}, dentro desses dias. Se o teu link ou a tua página ainda levam pro checkout antigo, a venda some ou não volta pro Google. Confere com o gerente da rede se o teu link continua valendo.`});
  if(prc)I.push({s:'olha',k:'preco',t:`O produtor mexeu no preço em ${fmtData(prc.em)}. Se a tua página ou o anúncio citam preço, atualiza.`});
  if(novos)I.push({s:'olha',k:'novos',t:`O ZenSpy contou ${novos} ${novos===1?'anunciante a mais':'anunciantes a mais'} nesse produto desde a coleta anterior. Dá pra ver quem entrou no dossiê do produto.`});
  // 5. atraso da venda
  const ult=rec[rec.length-1];
  const soOntem=rec.slice(0,-1).reduce((a,d)=>a+d.vendas,0)>=B.vendas*(rec.length-1)*.5&&ult.vendas===0;
  I.push({s:'cedo',k:'atraso',t:soOntem
    ?'A queda é só no último dia do relatório. A venda pode demorar pra chegar no Google (a rede manda depois): espera mais um dia antes de mexer.'
    :'A venda dos últimos 1 ou 2 dias ainda pode chegar no Google, porque a rede manda depois. Confere também na rede se as vendas caíram lá: se lá venderam e aqui não, é a ponte.'});
  if(!onde)onde=ck||prc?'venda':'?';
  return{base:B,rec:R,itens:I,onde,soOntem};
}

const ONDE={aparece:'o anúncio aparecer',cpc:'o clique mais caro',ctr:'menos gente clicando',venda:'depois do clique','?':'pouca coisa mudou nos números do Google'};

export function caiuH(C,esc){
  if(!C)return'';
  const ic={olha:'🔎',cedo:'⏳','?':'❔'};
  const B=C.base,R=C.rec;
  const topo=C.soOntem
    ?'<b>Pode ser só atraso.</b> A queda está no último dia do relatório.'
    :`<b>Onde mais mudou: ${esc(ONDE[C.onde]||ONDE['?'])}.</b>`;
  return`<div class="pnv caiu"><p><b>📉 Vendia e caiu: onde olhar</b></p>
   <p>${num(R.vendas)} ${R.vendas===1?'venda':'vendas'} por dia nos 3 últimos dias (${esc(fmtData(R.de))} a ${esc(fmtData(R.ate))}), contra ${num(B.vendas)} nos ${B.dias} dias antes. ${topo}</p>
   <ol>${C.itens.map(x=>`<li class="${x.s==='?'?'q':x.s}"><span>${ic[x.s]||'•'}</span> ${esc(x.t)}</li>`).join('')}</ol>
   <p class="cnote">Mexe numa coisa por vez e espera 3 dias pra ver o efeito. Se você mudou algo na campanha nesses dias, anota no bloco Uma mudança por vez.</p></div>`;
}
