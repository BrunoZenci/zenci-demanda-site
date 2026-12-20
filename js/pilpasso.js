// Piloto um passo de cada vez no "só o essencial": os 4 passos do Piloto vinham todos abertos, com muito texto.
// Pro afiliado novo fica aberto só o passo em que ele está (o primeiro sem ✓); os outros mostram só o título e um
// botão "ver o passo". Passo com resultado na tela (relatório lido, campanha conferida, ponte testada) fica aberto.
// Ao marcar um passo, o seguinte abre sozinho. No "ver tudo" fica como sempre foi. O texto não muda.
import {$} from './util.js';
import {essencial} from './modo.js?v=1';

const SAIDAS='#pRes,#pVooR,#pTstR';
const abertos=new Set();   // passos que a pessoa abriu na mão, por produto e passo ("produto|2")
let prod='';

function css(){
  if($('ppfCss'))return;
  const s=document.createElement('style');s.id='ppfCss';
  s.textContent='#dPiloto ol.pps>li.ppf>*:not(.pph):not(.ppab){display:none!important}'
   +'.ppab{font:inherit;font-size:13px;min-height:36px;margin:4px 0 0 8px;padding:2px 12px;border-radius:999px;border:1px solid var(--line,#334);background:transparent;color:inherit;cursor:pointer}'
   +'.ppab:focus-visible{outline:2px solid var(--teal,#19e3cf);outline-offset:2px}';
  document.head.appendChild(s);
}
const temSaida=li=>[...li.querySelectorAll(SAIDAS)].some(o=>o.textContent.trim());
const passos=box=>{const ol=box&&box.querySelector('ol.pps');return ol?[...ol.children].filter(e=>e.tagName==='LI'):[]};
// índice do passo em que a pessoa está: o primeiro sem ✓; com tudo marcado, o último
export function passoAtual(L){const i=L.findIndex(li=>!li.classList.contains('ok'));return i<0?L.length-1:i}

function fechar(li,i){
  li.classList.add('ppf');
  let b=li.querySelector(':scope>.ppab');
  if(!b){b=document.createElement('button');b.type='button';b.className='ppab';b.dataset.ppi=String(i);
    const lab=li.querySelector(':scope>.pph');if(lab)lab.after(b);else li.prepend(b)}
  b.textContent='ver o passo';b.setAttribute('aria-expanded','false');
}
function abrir(li){
  li.classList.remove('ppf');
  const b=li.querySelector(':scope>.ppab');if(b){b.textContent='fechar o passo';b.setAttribute('aria-expanded','true')}
}
export function mapearPassos(box,n){
  const L=passos(box);if(L.length<2||!essencial())return -1;
  css();
  if(n!==prod){prod=n;abertos.clear()}
  const at=passoAtual(L);
  L.forEach((li,i)=>{
    if(i===at||temSaida(li)){li.classList.remove('ppf');li.querySelectorAll(':scope>.ppab').forEach(b=>b.remove());return}
    fechar(li,i);if(abertos.has(n+'|'+i))abrir(li);
  });
  return at;
}
function desfazer(box){
  passos(box).forEach(li=>{li.classList.remove('ppf');li.querySelectorAll(':scope>.ppab').forEach(b=>b.remove())});
}
const nomeAberto=()=>{const h=$('dNome');return h?h.textContent.trim():''};
export function pilotoPassos(){
  const box=$('dPiloto');if(!box)return;
  if(essencial())mapearPassos(box,nomeAberto());else desfazer(box);
}
function alternar(b){
  const li=b.closest('li');if(!li)return;
  const n=nomeAberto(),k=n+'|'+b.dataset.ppi;
  if(li.classList.contains('ppf')){abertos.add(k);abrir(li)}else{abertos.delete(k);fechar(li,+b.dataset.ppi)}
  b.focus({preventScroll:true});
}
export function ligarPilotoPassos(){
  if(document.body.dataset.ppfLig)return;document.body.dataset.ppfLig='1';
  document.addEventListener('click',e=>{
    const t=e.target;if(!(t instanceof Element))return;
    if(t.closest('#dModoB')||t.closest('[data-pex="tudo"]')){setTimeout(pilotoPassos,0);return}
    const b=t.closest('.ppab');if(b&&b.closest('#dPiloto'))alternar(b);
  });
  const box=$('dPiloto');
  if(box){let h=0;new MutationObserver(()=>{clearTimeout(h);h=setTimeout(pilotoPassos,60)}).observe(box,{childList:true})}
  pilotoPassos();
}
