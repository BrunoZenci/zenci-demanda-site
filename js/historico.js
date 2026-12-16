// Concorrência coleta a coleta: anunciantes somados nas GEOs Tier 1 e o CPC mediano em cada coleta
// (segunda e quinta) do produto aberto (tabela medicoes). Aparece sozinho quando o produto tem 2 coletas ou mais.
// Embaixo, o selo de cada coleta (como o histórico de gravity/rank dos espiões gringos): mostra se o
// Vale testar é firme ou acabou de virar. Mesma regra do selo de hoje, com a régua de quem está vendo.
import {S,ALVOS} from './state.js';
import {$,esc,fmt,usd,fmtData,pl} from './util.js';
import {stats,veredito,CELULAR_DESDE} from './stats.js?v=14';
import {chaveColeta} from './mudou.js?v=7';
import {inclinacoes,alertaDe,satFrase,satDica,SAT_NOTA} from './saturacao.js?v=10';

const cache=new Map();
async function linhas(n){
  if(cache.has(n))return cache.get(n);
  let r=[];
  if(S.demo){const d=await import('./demo.js?v=18');r=d.demoHistorico?d.demoHistorico(n):[]}
  else if(S.sb&&S.meta[n]&&S.meta[n].id!=null){
    // as mais novas primeiro (com limite, em ordem crescente viriam as mais antigas), depois em ordem de data
    const{data,error}=await S.sb.from('medicoes').select('pais,data,anunciantes,cpc,volume').eq('produto_id',S.meta[n].id).in('pais',ALVOS).not('anunciantes','is',null).order('data',{ascending:false}).limit(400);
    if(error)throw error;r=(data||[]).reverse();
  }
  cache.set(n,r);return r;
}
// datas em que os anunciantes do produto foram contados (base do "no ar há N dias/semanas" dos anúncios)
export async function coletasDe(n){try{return[...new Set((await linhas(n)).map(r=>r.data))].sort()}catch(e){console.error(e);return[]}}
const mediana=a=>{if(!a.length)return null;const b=[...a].sort((x,y)=>x-y),k=b.length>>1;return b.length%2?b[k]:(b[k-1]+b[k])/2};

// "Vale testar nas 3 últimas coletas (antes, Com cautela)"
const COR={g:'g',y:'y',r:'r',z:'z'};
// k1: primeira coleta contada no computador e no celular (> 0 quando tem coleta so do computador antes dela na janela)
function leituraSelo(C,k1=-1){
  let suf='';
  if(k1>0){
    const D=C.slice(k1),ant=C[k1-1].selo[1];
    if(D.length===1){const u=D[0].selo,r=`<span class="stk ${COR[u[0]]||'z'}">${esc(u[1])}</span>`;
      return u[1]===ant?`Selo: ${r}, também contando o celular (só no computador já era ${esc(ant)}).`
        :`Selo: ${r} contando o celular (só no computador, era ${esc(ant)}).`}
    C=D;suf=' com o celular';
  }
  const ult=C[C.length-1].selo;let k=1;while(k<C.length&&C[C.length-1-k].selo[1]===ult[1])k++;
  const rot=`<span class="stk ${COR[ult[0]]||'z'}">${esc(ult[1])}</span>`;
  if(k===C.length)return`Selo: ${rot} em todas as ${C.length} coletas${suf}.`;
  const antes=C[C.length-1-k].selo[1];
  return k===1?`Selo: virou ${rot} nesta coleta (antes, ${esc(antes)}).`:`Selo: ${rot} nas ${k} últimas coletas (antes, ${esc(antes)}).`;
}

// Previsão da concorrência: reta dos anunciantes nas coletas comparáveis (mesmo jeito de contar), com 4 coletas
// ou mais cobrindo 10 dias ou mais. Diz quantos entram por semana e em quanto tempo o número dobra nesse ritmo.
// Com a reta torta demais (R² < 0,5) diz que oscila, em vez de inventar tendência. É estimativa, não promessa.
export function previsao(P){
  if(!P||P.length<4)return null;
  const x=P.map(p=>Date.parse(p.data+'T12:00:00')/864e5),y=P.map(p=>+p.ads||0),n=P.length;
  if(!x.every(Number.isFinite)||x[n-1]-x[0]<10)return null;
  const mx=x.reduce((a,b)=>a+b)/n,my=y.reduce((a,b)=>a+b)/n;
  let sxy=0,sxx=0,syy=0;for(let i=0;i<n;i++){sxy+=(x[i]-mx)*(y[i]-my);sxx+=(x[i]-mx)**2;syy+=(y[i]-my)**2}
  if(!sxx)return null;
  const b=sxy/sxx,sem=b*7,r2=syy?sxy*sxy/(sxx*syy):1,agora=Math.max(0,my+b*(x[n-1]-mx));
  if(Math.abs(sem)<.5)return{tipo:'estavel',sem,r2};
  if(r2<.5)return{tipo:'oscila',sem,r2};
  if(sem<0)return{tipo:'caindo',sem,r2};
  return{tipo:'subindo',sem,r2,dobra:agora>=1?agora/sem:null};
}
function textoPrevisao(v,nColetas){
  if(!v)return'';
  const s=Math.round(Math.abs(v.sem)*10)/10,q=s>=2?fmt(Math.round(s)):String(s).replace('.',',');
  const base=`nas ${nColetas} últimas coletas`;
  const t=v.tipo==='estavel'?`Concorrência estável ${base}: nem entra nem sai anunciante no ritmo de 1 a cada 2 semanas.`
    :v.tipo==='oscila'?`A concorrência sobe e desce ${base}, sem tendência clara. Vale olhar de novo na próxima coleta.`
    :v.tipo==='caindo'?`Saindo uns ${q} ${pl(Math.round(s)||1,'anunciante')} por semana ${base}. Menos briga, mas confere se a oferta ainda converte.`
    :v.dobra!=null&&v.dobra<=26?`Entrando uns ${q} ${pl(Math.round(s)||1,'anunciante')} por semana ${base}. Nesse ritmo, a concorrência dobra em umas ${fmt(Math.max(1,Math.round(v.dobra)))} ${pl(Math.max(1,Math.round(v.dobra)),'semana')}: quem entra antes paga clique mais barato.`
    :`Entrando uns ${q} ${pl(Math.round(s)||1,'anunciante')} por semana ${base}. A concorrência está aquecendo.`;
  return`<p class="hprev"><b>📈 Previsão:</b> ${esc(t)} <small>Estimativa pela reta das coletas, não garantia.</small></p>`;
}

// alerta de saturação (js/saturacao.js) com as coletas que o dossiê já carregou
function textoSat(n,L){
  const B=inclinacoes(L),a=alertaDe(n,B);
  if(S.satB)S.satB.set(n,B);
  if(!a)return'';
  const d=satDica(a);
  return`<p class="hsat ${a.k}"><b>⏳ Alerta de saturação:</b> ${esc(satFrase(a))} ${esc(d.charAt(0).toUpperCase()+d.slice(1))}. <small>${esc(SAT_NOTA)}</small></p>`;
}
export async function renderHistorico(n){
  const box=$('dHist');if(!box)return;
  box.innerHTML='';
  let L;try{L=await linhas(n)}catch(e){console.error(e);return}
  if(S.aberto!==n)return;
  // por coleta (medicao extra entre uma coleta e outra atualiza a mesma coleta): anunciantes, CPC e volume por pais
  const por=new Map();
  for(const r of L){const w=chaveColeta(r.data),d=por.get(w)||{data:r.data,por:{},cpc:{},vol:{}};if(r.data>d.data)d.data=r.data;
    d.por[r.pais]=+r.anunciantes||0;if(+r.cpc>0)d.cpc[r.pais]=+r.cpc;if(r.volume!=null)d.vol[r.pais]=Math.max(0,+r.volume||0);por.set(w,d)}
  const T=[...por.values()].sort((a,b)=>a.data<b.data?-1:1);
  if(T.length<2)return;
  // selo de cada coleta: volume que nao foi medido naquela coleta repete o ultimo medido (como o resumo do robo);
  // a busca de afiliado (Brasil, India...) usa a de hoje
  const p=S.products[n]||{c:{}},ult0={},afil=Object.fromEntries(Object.entries(p.c).filter(([cc])=>!ALVOS.includes(cc)));
  for(const d of T){
    const c={...afil};
    for(const cc of ALVOS){if(cc in d.vol)ult0[cc]=d.vol[cc];const vol=ult0[cc]??(p.c[cc]||{}).vol;if(cc in d.por||vol!=null)c[cc]={vol:vol||0,ads:cc in d.por?d.por[cc]:null,cpc:d.cpc[cc]||0}}
    const s=stats({c});d.selo=veredito(s);d.per=s.best?s.best.per:null;
  }
  // a coleta de hoje mostra o mesmo selo do card
  const fimT=T[T.length-1];if(chaveColeta(fimT.data)===chaveColeta(S.meta[n]?.coleta||S.ultima)){const s=stats(p);fimT.selo=veredito(s);fimT.per=s.best?s.best.per:null}
  let C=T.slice(-12);
  // so os paises contados em todas as coletas da janela: coleta parcial nao parece queda de concorrencia
  const comuns=ALVOS.filter(cc=>C.every(d=>cc in d.por)),usa=comuns.length?comuns:ALVOS;
  C=C.map(d=>({...d,ads:usa.reduce((a,cc)=>a+(d.por[cc]||0),0),cpc:mediana(Object.values(d.cpc))}));
  // desde 08/12/2026 a contagem olha o computador e o celular: a coleta com celular nao se compara com as de antes
  // (o numero subiria so por isso). A leitura compara so as do mesmo jeito; a barra marca a virada (tracejado).
  const k1=C.findIndex(c=>c.data>=CELULAR_DESDE),vira=k1>0,Cc=vira?C.slice(k1):C;
  const mx=Math.max(...C.map(c=>c.ads),1),pri=Cc[0],ult=C[C.length-1],dif=ult.ads-pri.ads;
  const cpcs=C.filter(c=>c.cpc!=null),dc=cpcs.length>=2?cpcs[cpcs.length-1].cpc-cpcs[0].cpc:null;
  const leitura=vira&&Cc.length<2?`A partir de ${fmtData(CELULAR_DESDE)} a contagem soma quem anuncia só no celular (depois do tracejado), então a última coleta não se compara com as anteriores, que eram só do computador.`
    :dif>0?`Entraram ${fmt(dif)} ${pl(dif,'anunciante')} desde ${fmtData(pri.data)} (de ${fmt(pri.ads)} pra ${fmt(ult.ads)}): concorrência aquecendo, sinal de que tá vendendo.`
    :dif<0?`Saíram ${fmt(-dif)} ${pl(-dif,'anunciante')} desde ${fmtData(pri.data)} (de ${fmt(pri.ads)} pra ${fmt(ult.ads)}): menos briga agora, mas confere se a oferta ainda converte.`
    :`O número de anunciantes ficou igual desde ${fmtData(pri.data)} (${fmt(ult.ads)}).`;
  const qual=i=>vira?(i>=k1?' · computador e celular':' · só computador'):'';
  box.innerHTML=`<div class="hist"><div class="hh"><b>Concorrência coleta a coleta</b><small>${C.length} coletas · ${comuns.length&&comuns.length<ALVOS.length?esc(comuns.join(', ')):'GEOs Tier 1'}</small></div>
    <div class="hbars" role="img" aria-label="${esc(C.map((c,i)=>`${fmtData(c.data)}: ${c.ads} anunciantes${qual(i)}`).join(', '))}">${C.map((c,i)=>`<div class="hb${i===C.length-1?' u':''}${vira&&i===k1?' c1':''}" title="${esc(fmtData(c.data))}: ${fmt(c.ads)} ${pl(c.ads,'anunciante')}${esc(qual(i))}${c.cpc!=null?` · CPC mediano US$ ${usd(c.cpc)}`:''}"><em>${fmt(c.ads)}</em><i style="height:${Math.max(4,c.ads/mx*100)}%"></i><small>${esc(fmtData(c.data).replace(' de ','/').replace('.',''))}</small></div>`).join('')}</div>
    <div class="hsel" role="img" aria-label="${esc('Selo por coleta: '+C.map(c=>`${fmtData(c.data)}, ${c.selo[1]}`).join('; '))}">${C.map((c,i)=>`<span class="hs ${c.selo[0]}${i===C.length-1?' u':''}" title="${esc(`${fmtData(c.data)}: ${c.selo[1]}${c.per!=null?` · ${fmt(c.per)} buscas por anunciante`:''}`)}"><i></i></span>`).join('')}</div>
    <p>${esc(leitura)}${dc!=null&&Math.abs(dc)>=.05?` O CPC mediano ${dc>0?'subiu':'caiu'} de US$ ${usd(cpcs[0].cpc)} pra US$ ${usd(cpcs[cpcs.length-1].cpc)}.`:''}</p>
    <p class="hsl">${leituraSelo(C,k1)}</p>${textoPrevisao(previsao(Cc),Cc.length)}${textoSat(n,L)}</div>`;
}
