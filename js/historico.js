// Concorrência coleta a coleta: anunciantes somados nas GEOs Tier 1 e o CPC mediano em cada coleta
// semanal do produto aberto (tabela medicoes). Aparece sozinho quando o produto tem 2 coletas ou mais.
import {S,ALVOS} from './state.js';
import {$,esc,fmt,usd,fmtData,pl} from './util.js';

const cache=new Map();
async function linhas(n){
  if(cache.has(n))return cache.get(n);
  let r=[];
  if(S.demo){const d=await import('./demo.js?v=5');r=d.demoHistorico?d.demoHistorico(n):[]}
  else if(S.sb&&S.meta[n]&&S.meta[n].id!=null){
    // as mais novas primeiro (com limite, em ordem crescente viriam as mais antigas), depois em ordem de data
    const{data,error}=await S.sb.from('medicoes').select('pais,data,anunciantes,cpc').eq('produto_id',S.meta[n].id).in('pais',ALVOS).not('anunciantes','is',null).order('data',{ascending:false}).limit(400);
    if(error)throw error;r=(data||[]).reverse();
  }
  cache.set(n,r);return r;
}
// datas em que os anunciantes do produto foram contados (base do "no ar há N semanas" dos anúncios)
export async function coletasDe(n){try{return[...new Set((await linhas(n)).map(r=>r.data))].sort()}catch(e){console.error(e);return[]}}
const mediana=a=>{if(!a.length)return null;const b=[...a].sort((x,y)=>x-y),k=b.length>>1;return b.length%2?b[k]:(b[k-1]+b[k])/2};

export async function renderHistorico(n){
  const box=$('dHist');if(!box)return;
  box.innerHTML='';
  let L;try{L=await linhas(n)}catch(e){console.error(e);return}
  if(S.aberto!==n)return;
  // por coleta: soma dos anunciantes (so paises contados nas duas pontas pesam igual) e CPC mediano
  const por=new Map();
  for(const r of L){const d=por.get(r.data)||{data:r.data,por:{},cpcs:[]};d.por[r.pais]=+r.anunciantes||0;if(+r.cpc>0)d.cpcs.push(+r.cpc);por.set(r.data,d)}
  let C=[...por.values()].sort((a,b)=>a.data<b.data?-1:1).slice(-12);
  if(C.length<2)return;
  // so os paises contados em todas as coletas da janela: coleta parcial nao parece queda de concorrencia
  const comuns=ALVOS.filter(cc=>C.every(d=>cc in d.por)),usa=comuns.length?comuns:ALVOS;
  C=C.map(d=>({...d,ads:usa.reduce((a,cc)=>a+(d.por[cc]||0),0),cpc:mediana(d.cpcs)}));
  const mx=Math.max(...C.map(c=>c.ads),1),pri=C[0],ult=C[C.length-1],dif=ult.ads-pri.ads;
  const cpcs=C.filter(c=>c.cpc!=null),dc=cpcs.length>=2?cpcs[cpcs.length-1].cpc-cpcs[0].cpc:null;
  const leitura=dif>0?`Entraram ${fmt(dif)} ${pl(dif,'anunciante')} desde ${fmtData(pri.data)} (de ${fmt(pri.ads)} pra ${fmt(ult.ads)}): concorrência aquecendo, sinal de que tá vendendo.`
    :dif<0?`Saíram ${fmt(-dif)} ${pl(-dif,'anunciante')} desde ${fmtData(pri.data)} (de ${fmt(pri.ads)} pra ${fmt(ult.ads)}): menos briga agora, mas confere se a oferta ainda converte.`
    :`O número de anunciantes ficou igual desde ${fmtData(pri.data)} (${fmt(ult.ads)}).`;
  box.innerHTML=`<div class="hist"><div class="hh"><b>Concorrência coleta a coleta</b><small>${C.length} coletas · ${comuns.length&&comuns.length<ALVOS.length?esc(comuns.join(', ')):'GEOs Tier 1'}</small></div>
    <div class="hbars" role="img" aria-label="${esc(C.map(c=>`${fmtData(c.data)}: ${c.ads} anunciantes`).join(', '))}">${C.map((c,i)=>`<div class="hb${i===C.length-1?' u':''}" title="${esc(fmtData(c.data))}: ${fmt(c.ads)} ${pl(c.ads,'anunciante')}${c.cpc!=null?` · CPC mediano US$ ${usd(c.cpc)}`:''}"><em>${fmt(c.ads)}</em><i style="height:${Math.max(4,c.ads/mx*100)}%"></i><small>${esc(fmtData(c.data).replace(' de ','/').replace('.',''))}</small></div>`).join('')}</div>
    <p>${esc(leitura)}${dc!=null&&Math.abs(dc)>=.05?` O CPC mediano ${dc>0?'subiu':'caiu'} de US$ ${usd(cpcs[0].cpc)} pra US$ ${usd(cpcs[cpcs.length-1].cpc)}.`:''}</p></div>`;
}
