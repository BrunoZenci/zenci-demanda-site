// Há quanto tempo cada anunciante está no ar, como o "days running" dos espiões de anúncio gringos (AdPlexity):
// quem segue pagando clique no mesmo produto coleta após coleta é sinal de que a conta fecha pra ele.
// E há quanto tempo o TEXTO do anúncio é o mesmo (como o histórico de anúncios do SpyFu): texto que roda semanas
// sem mudar é o que está convertendo; texto trocado nesta coleta é anunciante testando outra chamada.
// Usa o histórico da tabela anuncios (guardado a cada coleta) e as coletas de anunciantes do produto (medicoes).
// Aparece sozinho quando o produto tem 2 coletas de anúncios ou mais.
import {fmtData,pl} from './util.js';
import {chaveColeta} from './mudou.js?v=7';

const DIA=864e5;
const nt=t=>String(t||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();   // texto comparável
const dias=(a,b)=>Math.round((Date.parse(b+'T12:00:00Z')-Date.parse(a+'T12:00:00Z'))/DIA);

// hist: [{pais,dominio,data}] do produto. coletas: datas em que os anunciantes do produto foram contados.
// Devolve null sem histórico; senão {ult, ultColeta, antigo, por: Map(dominio -> {seg, desde, dias, prim, voltou}),
// texto(dominio, titulo) -> {seg, desde, dias} do mesmo título (só quando o histórico traz o título)}.
// "seg" conta coletas seguidas do PRÓPRIO produto (nem todo produto tem anúncio contado em toda coleta: o robô
// faz rodízio), e "dias" vai da primeira coleta dessa sequência até a última.
export function vidaDosAnuncios(hist,coletas){
  const sem=new Map(),prim=new Map(),dia=new Map(),tit=new Map();let ult='',comTit=false;
  for(const r of hist||[]){
    const d=String(r.dominio||'').toLowerCase(),dt=String(r.data||'');if(!d||!/^\d{4}-\d{2}-\d{2}$/.test(dt))continue;
    const w=chaveColeta(dt);
    if(!sem.has(w))sem.set(w,new Set());sem.get(w).add(d);
    if(!prim.has(d)||dt<prim.get(d))prim.set(d,dt);
    const k=w+'|'+d;if(!dia.has(k)||dt<dia.get(k))dia.set(k,dt);
    if(r.titulo!=null){comTit=true;const t=nt(r.titulo);if(t){if(!tit.has(k))tit.set(k,new Set());tit.get(k).add(t)}}
    if(dt>ult)ult=dt;
  }
  if(!ult)return null;
  // coletas em que o produto teve anunciantes contados (com ou sem anúncio) + as que têm anúncio guardado
  const W=[...new Set([...(coletas||[]).filter(Boolean).map(chaveColeta),...sem.keys()])].sort();
  if(W.length<2)return null;
  const wa=chaveColeta(ult),i0=W.indexOf(wa),por=new Map();
  for(const d of sem.get(wa)){
    let k=i0;while(k>=0&&sem.has(W[k])&&sem.get(W[k]).has(d))k--;
    const seg=i0-k,desde=dia.get(W[k+1]+'|'+d)||ult,p=prim.get(d);
    por.set(d,{seg,desde,dias:Math.max(0,dias(desde,ult)),prim:p,voltou:seg===1&&chaveColeta(p)<wa});
  }
  const ultColeta=[...(coletas||[])].filter(Boolean).sort().pop()||ult;
  // mesmo título em coletas seguidas (qualquer país), contando da última pra trás
  const texto=(dom,titulo)=>{
    const d=String(dom||'').toLowerCase(),t=nt(titulo);if(!comTit||!t)return null;
    const tem=w=>tit.has(w+'|'+d)&&tit.get(w+'|'+d).has(t);
    if(!tem(wa))return null;
    let k=i0;while(k>=0&&tem(W[k]))k--;
    const desde=dia.get(W[k+1]+'|'+d)||ult;
    return{seg:i0-k,desde,dias:Math.max(0,dias(desde,ult))};
  };
  // a última contagem achou zero anúncio: os guardados são de uma coleta anterior
  return{ult,ultColeta,antigo:chaveColeta(ultColeta)>wa,por,texto};
}

// "3 dias", "2 semanas": com coleta na segunda e na quinta, duas coletas seguidas podem ter só 3 dias entre elas
export const tempoNoAr=d=>{if(d<7){const n=Math.max(1,d);return`${n} ${pl(n,'dia')}`}const s=Math.round(d/7);return`${s} ${pl(s,'semana')}`};

// etiqueta de cada anúncio: no ar há N dias ou semanas / voltou / novo
export function vidaTxt(v){
  if(!v)return null;
  if(v.seg>=2)return{cls:'vf',txt:`🕐 no ar há ${tempoNoAr(v.dias)}`,dica:`Visto anunciando esse produto em ${v.seg} coletas seguidas, desde ${fmtData(v.desde)}`};
  if(v.voltou)return{cls:'vv',txt:'↩ voltou',dica:`Já anunciou esse produto antes (visto pela primeira vez em ${fmtData(v.prim)}), sumiu e voltou nesta coleta`};
  return{cls:'vn',txt:'🆕 novo',dica:'Primeira coleta em que esse site aparece anunciando esse produto'};
}

// etiqueta do texto: mesmo texto desde que entrou, mesmo texto há M dias ou semanas, ou texto trocado nesta coleta
export function textoTxt(v,t){
  if(!v||v.seg<2||!t)return null;
  if(t.seg>=v.seg)return{cls:'tm',txt:'mesmo texto',dica:'O texto do anúncio é o mesmo desde que ele apareceu: chamada que segura semanas costuma ser a que converte'};
  if(t.seg>=2)return{cls:'tm',txt:`mesmo texto há ${tempoNoAr(t.dias)}`,dica:`Trocou o texto antes, mas esse está no ar desde ${fmtData(t.desde)}`};
  return{cls:'tn',txt:'✏️ texto novo',dica:'Trocou o texto do anúncio nesta coleta: está testando outra chamada'};
}

// firme = no ar há 2 semanas ou mais (visto em 2+ coletas seguidas, com 14+ dias entre a primeira e a última)
export const firme=v=>!!v&&v.seg>=2&&v.dias>=14;
// ordem "há mais tempo no ar primeiro": firme > no ar > voltou > novo
export const pesoVida=v=>!v?-1:v.seg>=2?1000+v.dias:v.voltou?1:0;

// Ranking das versões de título (como o painel "Top Ads" do histórico de anúncios do SpyFu): cada título que os
// anunciantes usaram nas coletas guardadas, do que mais apareceu pro que menos. Título que volta coleta após coleta
// é o que segura; título que sumiu rápido foi teste. alvo(titulo) diz se o título fala do produto (fica só esses).
// Devolve [] sem 2 versões ou sem 2 coletas; senão até `max` versões
// {titulo, dom, doms, vezes, deDom, pct, desde, ate, agora, total}:
// vezes = coletas em que o título apareceu; deDom = coletas em que o anunciante principal dele apareceu (qualquer texto);
// pct = vezes do anunciante principal com esse título / deDom; agora = está na última coleta com anúncio guardado.
export function versoesTexto(hist,coletas,alvo=()=>true,max=6){
  const V=new Map(),domW=new Map(),W=new Set((coletas||[]).filter(Boolean).map(chaveColeta));let ult='';
  for(const r of hist||[]){
    const d=String(r.dominio||'').toLowerCase(),dt=String(r.data||'');if(!d||!/^\d{4}-\d{2}-\d{2}$/.test(dt))continue;
    const w=chaveColeta(dt);W.add(w);if(dt>ult)ult=dt;
    if(!domW.has(d))domW.set(d,new Set());domW.get(d).add(w);
    const raw=String(r.titulo||'').trim(),k=nt(raw);if(!k||!alvo(raw))continue;
    let v=V.get(k);if(!v)V.set(k,v={titulo:raw,dt,ws:new Set(),por:new Map(),desde:dt,ate:dt});
    if(dt>v.dt){v.dt=dt;v.titulo=raw}       // mostra a grafia mais recente
    v.ws.add(w);if(!v.por.has(d))v.por.set(d,new Set());v.por.get(d).add(w);
    if(dt<v.desde)v.desde=dt;if(dt>v.ate)v.ate=dt;
  }
  if(V.size<2||W.size<2)return[];
  const wa=chaveColeta(ult);
  return[...V.values()].map(v=>{
    const doms=[...v.por.keys()].sort((a,b)=>v.por.get(b).size-v.por.get(a).size||(a<b?-1:1)),dom=doms[0];
    const deDom=domW.get(dom).size,n=v.por.get(dom).size;
    return{titulo:v.titulo,dom,doms,vezes:v.ws.size,deDom,pct:Math.round(n/deDom*100),desde:v.desde,ate:v.ate,agora:v.ws.has(wa),total:W.size};
  }).sort((a,b)=>b.vezes-a.vezes||b.agora-a.agora||b.pct-a.pct||(a.ate<b.ate?1:-1)).slice(0,max);
}
