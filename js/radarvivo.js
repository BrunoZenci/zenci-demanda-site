// Radar das páginas no ar (ideia 112): o Script v26 da conta já abre a página final de cada campanha ativa (funil);
// quando o código dela muda, manda uma cópia enxuta pro ZenSpy (tabela gestor_paginas). Aqui a cópia passa pela
// mesma régua do Radar da página (js/radar.js: frase que reprova em saúde, contador falso, pop-up de saída, script
// que esconde a página do robô, falta de privacidade, contato e aviso de afiliado, sinal de site invadido) e a faixa
// da conta avisa o que costuma reprovar antes de o Google revisar, sem o afiliado colar nada.
// Ligado com config pagAuto, depois de supabase/gestor_paginas.sql e da função zenspy-gestor nova.
import {S} from './state.js';
import {esc} from './util.js';
import {radar,htmlRadar} from './radar.js?v=7';

const cfg=()=>(typeof window!=='undefined'&&window.ZENCI_CONFIG)||{};
export const pagLigado=()=>!!(cfg().gestorAuto&&cfg().funAuto&&cfg().pagAuto);
export async function carregarPaginas(){
  if(!pagLigado()||!S.sb||!S.email)return[];
  try{const{data,error}=await S.sb.from('gestor_paginas').select('url,html,campanhas,mudou_em,em').order('url').limit(10);return error?[]:(data||[])}catch(e){return[]}
}
// cada página guardada -> resultado do radar (com o nome do produto da campanha, quando dá pra saber)
export function lerPaginas(P,produtoDe=()=>''){
  return(P||[]).filter(p=>p&&p.url&&p.html).map(p=>{
    const camp=String(p.campanhas||'').split(', ').filter(Boolean),nome=camp.map(produtoDe).find(n=>n&&n!=='-')||'';
    let res=null;try{res=radar(String(p.html),nome)}catch(e){res=null}
    const A=res&&res.achados?res.achados:[];
    return{url:String(p.url),camp,nome,res,r:A.filter(a=>a.nivel==='r'),a:A.filter(a=>a.nivel!=='r'),mudou:String(p.mudou_em||''),em:String(p.em||'')};
  }).filter(x=>x.res&&!x.res.erro);
}
export function radarVivoH(L,{hora=()=>'',ex=false}={}){
  if(!L||!L.length)return'';
  const ruins=L.filter(x=>x.r.length).sort((x,y)=>y.r.length-x.r.length),em=L.reduce((a,x)=>x.em>a?x.em:a,'');
  if(!ruins.length){
    const a=L.reduce((s,x)=>s+x.a.length,0);
    return`<p class="cnote gfun">🛡️ Radar ${L.length===1?'da página no ar':`das ${L.length} páginas no ar`}${em?` (${esc(hora(em))})`:''}: nada que costuma reprovar${a?`, ${a} ${a===1?'ponto pra revisar':'pontos pra revisar'}`:''}.</p>`;
  }
  const recente=x=>x.mudou&&Date.now()-new Date(x.mudou).getTime()<2*864e5;
  const li=ruins.slice(0,4).map(x=>`<li class="gpol p">⛔ <b>${esc(x.url)}</b>${x.camp.length?` (${esc(x.camp.slice(0,2).join(', '))})`:''}: ${x.r.length===1?'1 ponto costuma':`${x.r.length} pontos costumam`} reprovar: ${esc(x.r.slice(0,3).map(a=>a.titulo).join('; '))}.${recente(x)?` <small>O código da página mudou ${esc(hora(x.mudou))}.</small>`:''}
    <details><summary>Ver o radar completo</summary>${htmlRadar(x.res)}</details></li>`).join('');
  return`<div class="gpolb gfunb"><p class="gctit"><b>Radar das páginas no ar</b>${em?` <small>conferido ${esc(hora(em))}</small>`:''}</p><ul>${li}</ul>
  <p class="cnote">O script abre a página de cada campanha ativa e, quando o código muda, o ZenSpy passa a régua do Radar da página nela${ex?' (aqui é um exemplo)':''}. Arruma na página e sobe de novo: na próxima execução o aviso some sozinho. É uma régua de cautela, não a palavra do Google.</p></div>`;
}
// demo: a página do 1º produto com promessa de cura e contador; a do 2º limpa
export function demoPaginas(nomes,em=new Date().toISOString()){
  const[a,b]=nomes||[],sl=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]+/g,'');
  const texto=n=>Array.from({length:12},(_,i)=>`<p>${n} review, part ${i+1}: what the label says, how people use it, what the ingredients are studied for and what to expect in the first weeks, written by our editors after reading the producer page and the studies it cites.</p>`).join('');
  const rod=`<footer><p>We may earn a commission if you buy through our links. These statements have not been evaluated by the FDA. Consult your doctor.</p><a href="/privacy">Privacy Policy</a> <a href="/contact">Contact</a> <a href="/terms">Terms</a></footer>`;
  const R=[];
  if(a)R.push({url:`https://${sl(a)}review.com/`,campanhas:`${a} · US`,mudou_em:em,em,html:`<!doctype html><html><head><title>${a} Review</title></head><body><h1>${a} cures neuropathy in 7 days, guaranteed</h1><div class="countdown" id="timer">Offer ends in 09:59</div>${texto(a)}${rod}</body></html>`});
  if(b)R.push({url:`https://${sl(b)}review.com/`,campanhas:`${b} · Search`,mudou_em:new Date(Date.parse(em)-9*864e5).toISOString(),em,html:`<!doctype html><html><head><title>${b} Review</title></head><body><h1>${b} review</h1>${texto(b)}${rod}</body></html>`});
  return R;
}
