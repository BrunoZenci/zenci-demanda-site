// Um caminho só no começo, no "só o essencial": quando o "O que anunciar agora" já mostra os produtos,
// o Top 3 do lado (os mesmos produtos) e os "Primeiros passos" (o caminho antigo, de garimpar a lista)
// ficam guardados, e o topo fica com um ponto de partida. Com filtro de nicho o Top 3 segue (aí é outra conta);
// sem produto no "O que anunciar", os dois voltam; pedir os Primeiros passos pela busca turbinada mostra de novo. No "ver tudo" nada muda.
import {S} from './state.js';
import {$} from './util.js';
import {essencial} from './modo.js?v=1';

function css(){
  if($('henxCss'))return;
  const s=document.createElement('style');s.id='henxCss';
  s.textContent='body.henx #podio,body.henx:not(.henxpr) #primeiro{display:none!important}'
   +'body.henx .hero{grid-template-columns:minmax(0,1fr)}';
  document.head.appendChild(s);
}
// quem pede os Primeiros passos pela busca turbinada vê de novo, mesmo no só o essencial
export function verPrimeiroMesmo(){css();document.body.classList.add('henxpr')}
export function caminhoUnico(){
  const a=$('agora');
  return essencial()&&!S.nicho&&!!a&&!a.hidden&&!!a.querySelector('.aggrid');
}
export function heroEnxuto(){
  css();
  const on=caminhoUnico();
  if(document.body.classList.contains('henx')!==on)document.body.classList.toggle('henx',on);
  return on;
}
export function ligarHeroEnxuto(){
  if(document.body.dataset.henxLig)return;document.body.dataset.henxLig='1';
  document.addEventListener('click',e=>{
    const t=e.target;if(!(t instanceof Element))return;
    if(t.closest('#dModoB')||t.closest('[data-pex="tudo"]'))setTimeout(heroEnxuto,0);
  });
  let h=0;const ver=()=>{clearTimeout(h);h=setTimeout(heroEnxuto,40)};
  for(const id of ['agora','podio']){const el=$(id);if(el)new MutationObserver(ver).observe(el,{childList:true,attributes:true,attributeFilter:['hidden']})}
  heroEnxuto();
}
