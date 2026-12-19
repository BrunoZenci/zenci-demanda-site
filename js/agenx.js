// "Por que este" enxuto no "só o essencial": cada cartão do "O que anunciar agora" lista até 8 motivos longos.
// Pro afiliado novo ficam à vista os avisos (!) e os 2 primeiros motivos (procura e espaço); os outros ficam atrás de
// "+N motivos" no próprio cartão. No "ver tudo" os cartões voltam como eram. Só mexe no que já está na tela.
import {$} from './util.js';
import {essencial} from './modo.js?v=1';

const VISTOS=2,MIN=2;
function css(){
  if($('agenxCss'))return;
  const s=document.createElement('style');s.id='agenxCss';
  s.textContent='.agcard:not(.pver) .agporq li.px{display:none!important}'
   +'.agporq li.pxb{list-style:none}'
   +'.agporq .pmais{font:inherit;font-size:12.5px;min-height:32px;padding:2px 10px;border-radius:999px;border:1px dashed var(--line,#334);background:transparent;color:inherit;cursor:pointer;opacity:.85}'
   +'.agporq .pmais:focus-visible{outline:2px solid var(--teal,#19e3cf);outline-offset:2px}';
  document.head.appendChild(s);
}
const rot=(n,ver)=>ver?'menos motivos':`+${n} ${n===1?'motivo':'motivos'}`;
function limpar(card){
  card.querySelectorAll('.agporq li.px').forEach(l=>l.classList.remove('px'));
  card.querySelectorAll('.agporq li.pxb').forEach(l=>l.remove());
  card.classList.remove('pver');delete card.dataset.px;
}
// quais motivos ficam guardados: tudo que não é aviso, depois dos 2 primeiros que não são aviso
export function guardados(ul){
  let n=0;
  return[...ul.querySelectorAll(':scope>li:not(.pxb)')].filter(l=>{if(l.classList.contains('aga'))return false;n++;return n>VISTOS});
}
export function enxugarPorque(card){
  const ul=card.querySelector('.agporq');if(!ul)return 0;
  if(card.dataset.px)return Number(card.dataset.px);
  const g=guardados(ul);
  card.dataset.px=String(g.length>=MIN?g.length:0);
  if(g.length<MIN)return 0;
  g.forEach(l=>l.classList.add('px'));
  const li=document.createElement('li');li.className='pxb';
  const b=document.createElement('button');b.type='button';b.className='pmais';b.dataset.pmais='1';
  b.setAttribute('aria-expanded','false');b.textContent=rot(g.length,false);
  b.title='Outros motivos: conta do clique, resultado dos assinantes, tendência e mais';
  li.appendChild(b);ul.appendChild(li);
  return g.length;
}
export function porqueEnxuto(){
  const el=$('agora');if(!el)return;
  css();
  const cards=el.querySelectorAll('article.agcard');
  if(!essencial()){cards.forEach(c=>{if(c.dataset.px)limpar(c)});return}
  cards.forEach(enxugarPorque);
}
export function ligarPorqueEnxuto(){
  if(document.body.dataset.agenxLig)return;document.body.dataset.agenxLig='1';
  document.addEventListener('click',e=>{
    const t=e.target;if(!(t instanceof Element))return;
    if(t.closest('#dModoB')||t.closest('[data-pex="tudo"]')){setTimeout(porqueEnxuto,0);return}
    const b=t.closest('[data-pmais]');if(!b)return;
    const card=b.closest('.agcard');if(!card)return;
    const ver=!card.classList.contains('pver');card.classList.toggle('pver',ver);
    b.setAttribute('aria-expanded',ver?'true':'false');b.textContent=rot(Number(card.dataset.px)||0,ver);
    if(!ver)b.focus();
  });
  const el=$('agora');
  if(el){let h=0;new MutationObserver(()=>{clearTimeout(h);h=setTimeout(porqueEnxuto,60)}).observe(el,{childList:true,subtree:true})}
  porqueEnxuto();
}
