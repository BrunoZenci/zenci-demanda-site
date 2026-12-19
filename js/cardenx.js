// Cartão enxuto no "só o essencial": pro afiliado novo, cada cartão da lista mostra só os selos que mudam a decisão
// (o teu teste, alerta, pede aprovação, deve lotar, produtor mexeu, melhor país). Os outros sinais ficam atrás de
// "+N sinais" no próprio cartão; tocar mostra, "menos" guarda. No "ver tudo" os cartões voltam como eram.
import {$} from './util.js';
import {essencial} from './modo.js?v=1';

export const FICA='.chip.teste,.chip.alerta,.chip.aprov,.chip.satur,.chip.prod,.chip.best';
const MIN=2;

function css(){
  if($('cenxCss'))return;
  const s=document.createElement('style');s.id='cenxCss';
  s.textContent='.card:not(.cver) .cfoot .chip.cx{display:none!important}'
   +'.cfoot .cmais{font:inherit;font-size:12.5px;min-height:32px;padding:2px 10px;border-radius:999px;border:1px dashed var(--line,#334);background:transparent;color:inherit;cursor:pointer;opacity:.85}'
   +'.cfoot .cmais:focus-visible{outline:2px solid var(--teal,#19e3cf);outline-offset:2px}';
  document.head.appendChild(s);
}
const rot=(n,ver)=>ver?'menos sinais':`+${n} ${n===1?'sinal':'sinais'}`;
function limpar(card){
  card.querySelectorAll('.cfoot .cx').forEach(c=>c.classList.remove('cx'));
  card.querySelectorAll('.cfoot .cmais').forEach(b=>b.remove());
  card.classList.remove('cver');delete card.dataset.cx;
}
export function enxugarCard(card){
  const f=card.querySelector('.cfoot');if(!f)return 0;
  if(card.dataset.cx)return Number(card.dataset.cx);
  const extras=[...f.querySelectorAll(':scope>.chip')].filter(c=>!c.matches(FICA));
  card.dataset.cx=String(extras.length>=MIN?extras.length:0);
  if(extras.length<MIN)return 0;
  extras.forEach(c=>c.classList.add('cx'));
  const b=document.createElement('button');b.type='button';b.className='cmais';b.dataset.cmais='1';
  b.setAttribute('aria-expanded','false');b.textContent=rot(extras.length,false);
  b.title='Outros sinais deste produto: procura, CPC, anunciantes, prova de venda e mais';
  f.appendChild(b);
  return extras.length;
}
export function cartoesEnxutos(){
  css();
  const g=$('grid');if(!g)return;
  const cards=g.querySelectorAll('article.card');
  if(!essencial()){cards.forEach(c=>{if(c.dataset.cx)limpar(c)});return}
  cards.forEach(enxugarCard);
}
export function ligarCartoesEnxutos(){
  if(document.body.dataset.cenxLig)return;document.body.dataset.cenxLig='1';
  // na captura: o cartão inteiro abre o produto, e o "+N sinais" não deve abrir
  document.addEventListener('click',e=>{
    const t=e.target;if(!(t instanceof Element))return;
    if(t.closest('#dModoB')||t.closest('[data-pex="tudo"]')){setTimeout(cartoesEnxutos,0);return}
    const b=t.closest('[data-cmais]');if(!b)return;
    e.stopPropagation();e.preventDefault();
    const card=b.closest('.card');if(!card)return;
    const ver=!card.classList.contains('cver');card.classList.toggle('cver',ver);
    b.setAttribute('aria-expanded',ver?'true':'false');b.textContent=rot(Number(card.dataset.cx)||0,ver);
  },true);
  document.addEventListener('keydown',e=>{
    if((e.key==='Enter'||e.key===' ')&&e.target instanceof Element&&e.target.matches('[data-cmais]'))e.stopPropagation();
  },true);
  const g=$('grid');
  if(g){let h=0;new MutationObserver(()=>{clearTimeout(h);h=setTimeout(cartoesEnxutos,60)}).observe(g,{childList:true,subtree:true})}
  cartoesEnxutos();
}
