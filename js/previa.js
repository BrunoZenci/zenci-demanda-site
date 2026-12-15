// Prévia do anúncio: como os títulos e descrições do kit aparecem na busca do Google, no celular e no computador.
// O afiliado vê o anúncio montado antes de subir a campanha, troca a combinação e confere o domínio que aparece.
// Tudo roda no navegador, com os textos do kit e a URL que a pessoa digitou. É uma aproximação: o Google escolhe
// quais títulos mostrar e pode cortar ou juntar diferente.
import {$,esc} from './util.js';

// Domínio e caminho que aparecem no anúncio: "teusite.com › review". Sem URL válida, um exemplo.
export function urlVisivel(url){
  const u=String(url||'').trim();
  const m=/^https:\/\/([^\s/?#]+)(\/[^\s?#]*)?/i.exec(u);
  if(!m)return{dom:'teusite.com',cam:['review'],exemplo:true};
  const dom=m[1].toLowerCase().replace(/^www\./,'').replace(/:\d+$/,'');
  const cam=(m[2]||'').split('/').map(x=>{try{return decodeURIComponent(x)}catch{return x}}).filter(Boolean).slice(0,2).map(x=>x.slice(0,15));
  return{dom,cam,exemplo:false};
}

// Combinação número i: 3 títulos e 2 descrições em sequência, sem repetir, girando pela lista.
export function combinacao(T,D,i){
  const t=(T||[]).filter(Boolean),d=(D||[]).filter(Boolean);
  const pega=(L,q)=>{const r=[];if(!L.length)return r;const ini=((i%L.length)+L.length)%L.length;for(let k=0;k<Math.min(q,L.length);k++)r.push(L[(ini+k)%L.length]);return r};
  return{t:pega(t,3),d:pega(d,2)};
}

// Corta como o Google faz quando falta espaço: no limite, com reticências no fim.
export const corta=(s,max)=>{s=String(s||'');return s.length<=max?s:s.slice(0,max-1).trimEnd()+'…'};

// No celular o título vai até ~60 caracteres antes de cortar; no computador, ~90. Descrição: ~120 e ~160.
const LIM={cel:{t:60,d:120},pc:{t:90,d:160}};

// Sitelinks e frases de destaque (recursos.js), quando vierem: no celular viram botões em linha,
// no computador a linha de frases de destaque e até 4 sitelinks embaixo do anúncio.
function extras(R,tipo){
  if(!R)return '';
  const sl=(R.sl||[]).slice(0,4),co=(R.co||[]).slice(0,4);
  if(tipo==='cel')return sl.length?`<div class="gsl-cel">${sl.map(s=>`<span>${esc(s.t)}</span>`).join('')}</div>`:'';
  return (co.length?`<div class="gco">${co.map(esc).join(' · ')}</div>`:'')+(sl.length?`<div class="gsl">${sl.map(s=>`<span>${esc(s.t)}</span>`).join('')}</div>`:'');
}

function anuncio(c,u,tipo,R){
  const L=LIM[tipo];
  const tit=corta(c.t.join(' | '),L.t),desc=corta(c.d.join(' '),L.d);
  const cam=u.cam.length?` › ${u.cam.map(esc).join(' › ')}`:'';
  return `<div class="gcap">${tipo==='cel'?'📱 celular':'💻 computador'}</div><div class="gad gad-${tipo}" aria-label="Prévia no ${tipo==='cel'?'celular':'computador'}">
    <div class="gtop"><span class="gfav" aria-hidden="true">${esc(u.dom[0]||'t').toUpperCase()}</span><span class="gsite"><b>Patrocinado</b><span>${esc(u.dom)}${cam}</span></span></div>
    <div class="gtit">${esc(tit)}</div>
    <div class="gdes">${esc(desc)}</div>${extras(R,tipo)}</div>`;
}

export function htmlPrevia(T,D,url,i,R){
  const c=combinacao(T,D,i),u=urlVisivel(url);
  if(!c.t.length)return '<p>Os títulos aparecem aqui quando o kit tiver o nome do produto.</p>';
  return `<div class="gprev">${anuncio(c,u,'cel',R)}${anuncio(c,u,'pc',R)}</div>
    <p class="cnote">${u.exemplo?'Domínio de exemplo: coloca a URL da tua página de review no campo da campanha, aqui em cima, e a prévia usa o teu. ':''}Aproximação: o Google escolhe quais títulos e descrições mostrar, e às vezes mostra só 2 títulos${R?' ou nenhum sitelink':''}.</p>`;
}

export function caixaPrevia(T,D,url,R){
  return `<div class="kbox"><h4>Prévia do anúncio no Google <span><button type="button" class="kbtn" id="kPrevOutra">↻ outra combinação</button></span></h4>
    <p>Como os títulos e descrições daqui aparecem na busca, no celular e no computador. Troca a combinação pra ver se todas fazem sentido juntas.</p>
    <div id="kPrev" aria-live="polite">${htmlPrevia(T,D,url,0,R)}</div></div>`;
}

// o kit pode trocar os textos (idioma da página): a prévia sempre pinta com os últimos
let cur=null;
const pinta=()=>{const box=$('kPrev');if(box&&cur)box.innerHTML=htmlPrevia(cur.T,cur.D,($('kUrl')||{}).value,cur.i,cur.R)};
export function ligarPrevia(T,D,R){
  cur={T,D,R,i:0};
  const b=$('kPrevOutra');if(b)b.onclick=()=>{cur.i++;pinta()};
  const inp=$('kUrl');if(inp&&!inp.dataset.prev){inp.dataset.prev='1';inp.addEventListener('input',pinta)}
}
