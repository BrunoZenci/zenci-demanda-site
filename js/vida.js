// Há quanto tempo cada anunciante está no ar, como o "days running" dos espiões de anúncio gringos (AdPlexity):
// quem segue pagando clique no mesmo produto coleta após coleta é sinal de que a conta fecha pra ele.
// Usa o histórico da tabela anuncios (guardado a cada coleta) e as coletas de anunciantes do produto (medicoes).
// Aparece sozinho quando o produto tem 2 coletas de anúncios ou mais.
import {fmtData,pl} from './util.js';
import {semana} from './mudou.js?v=3';

const DIA=864e5;
const dias=(a,b)=>Math.round((Date.parse(b+'T12:00:00Z')-Date.parse(a+'T12:00:00Z'))/DIA);

// hist: [{pais,dominio,data}] do produto. coletas: datas em que os anunciantes do produto foram contados.
// Devolve null sem histórico; senão {ult, ultColeta, antigo, por: Map(dominio -> {seg, desde, dias, prim, voltou})}.
// "seg" conta coletas seguidas do PRÓPRIO produto (nem todo produto tem anúncio contado toda semana: o robô
// faz rodízio), e "dias" vai da primeira coleta dessa sequência até a última.
export function vidaDosAnuncios(hist,coletas){
  const sem=new Map(),prim=new Map(),dia=new Map();let ult='';
  for(const r of hist||[]){
    const d=String(r.dominio||'').toLowerCase(),dt=String(r.data||'');if(!d||!/^\d{4}-\d{2}-\d{2}$/.test(dt))continue;
    const w=semana(dt);
    if(!sem.has(w))sem.set(w,new Set());sem.get(w).add(d);
    if(!prim.has(d)||dt<prim.get(d))prim.set(d,dt);
    const k=w+'|'+d;if(!dia.has(k)||dt<dia.get(k))dia.set(k,dt);
    if(dt>ult)ult=dt;
  }
  if(!ult)return null;
  // semanas em que o produto teve anunciantes contados (com ou sem anúncio) + as que têm anúncio guardado
  const W=[...new Set([...(coletas||[]).filter(Boolean).map(semana),...sem.keys()])].sort();
  if(W.length<2)return null;
  const wa=semana(ult),i0=W.indexOf(wa),por=new Map();
  for(const d of sem.get(wa)){
    let k=i0;while(k>=0&&sem.has(W[k])&&sem.get(W[k]).has(d))k--;
    const seg=i0-k,desde=dia.get(W[k+1]+'|'+d)||ult,p=prim.get(d);
    por.set(d,{seg,desde,dias:Math.max(0,dias(desde,ult)),prim:p,voltou:seg===1&&semana(p)<wa});
  }
  const ultColeta=[...(coletas||[])].filter(Boolean).sort().pop()||ult;
  // a última contagem achou zero anúncio: os guardados são de uma coleta anterior
  return{ult,ultColeta,antigo:semana(ultColeta)>wa,por};
}

// etiqueta de cada anúncio: no ar há N semanas / voltou / novo
export function vidaTxt(v){
  if(!v)return null;
  if(v.seg>=2){const s=Math.max(1,Math.round(v.dias/7));
    return{cls:'vf',txt:`🕐 no ar há ${s} ${pl(s,'semana')}`,dica:`Visto anunciando esse produto em ${v.seg} coletas seguidas, desde ${fmtData(v.desde)}`}}
  if(v.voltou)return{cls:'vv',txt:'↩ voltou',dica:`Já anunciou esse produto antes (visto pela primeira vez em ${fmtData(v.prim)}), sumiu e voltou nesta coleta`};
  return{cls:'vn',txt:'🆕 novo',dica:'Primeira coleta em que esse site aparece anunciando esse produto'};
}

// firme = no ar há 2 semanas ou mais (3 coletas semanais seguidas, ou 2 coletas com 14+ dias entre elas)
export const firme=v=>!!v&&v.seg>=2&&v.dias>=14;
// ordem "há mais tempo no ar primeiro": firme > no ar > voltou > novo
export const pesoVida=v=>!v?-1:v.seg>=2?1000+v.dias:v.voltou?1:0;
