// Onde promover enxuto no "só o essencial": quando o produto está em várias plataformas, o dossiê mostrava todas
// lado a lado. Pro afiliado novo fica à vista a melhor oferta (a primeira, que já vem marcada) e a da ClickBank se ele
// já pôs o apelido dele; as outras ficam atrás de um botão que diz quais são. No "ver tudo" fica como sempre foi.
// O texto das ofertas não muda.
import {$} from './util.js';
import {essencial} from './modo.js?v=1';

function css(){
  if($('ofxCss'))return;
  const s=document.createElement('style');s.id='ofxCss';
  s.textContent='.ofmais{font:inherit;font-size:13px;min-height:36px;margin:8px 0 4px;padding:4px 12px;border-radius:999px;border:1px solid var(--line,#334);background:transparent;color:inherit;cursor:pointer;text-align:left}'
   +'.ofmais:focus-visible{outline:2px solid var(--teal,#19e3cf);outline-offset:2px}';
  document.head.appendChild(s);
}
const nome=el=>{const b=el.querySelector(':scope>div>b');return b?b.textContent.trim():''};
// oferta que fica à vista mesmo no essencial: a primeira e a que tem o apelido da ClickBank já preenchido
const fica=(el,i)=>i===0||!!(el.querySelector('input.cbnick')||{}).value;
const rotulo=(G,ver)=>ver
  ?'Guardar as outras plataformas'
  :`＋ Ver ${G.length===1?'a outra plataforma':'as outras '+G.length+' plataformas'}: ${G.map(nome).filter(Boolean).join(', ')}`;

export function mapearOfertas(box){
  if(!box||!essencial())return 0;
  const ofs=box.querySelector(':scope>.ofs');if(!ofs||ofs.nextElementSibling&&ofs.nextElementSibling.matches('.ofmais'))return 0;
  const L=[...ofs.children].filter(el=>el.classList.contains('of'));
  const G=L.filter((el,i)=>!fica(el,i));
  if(!G.length)return 0;
  css();
  G.forEach(el=>{el.dataset.ofx='1';el.hidden=true});
  const b=document.createElement('button');b.type='button';b.className='ofmais';
  b.setAttribute('aria-expanded','false');b.dataset.n=String(G.length);
  b.textContent=rotulo(G,false);
  ofs.after(b);
  return G.length;
}
function desfazer(box){
  if(!box)return;
  box.querySelectorAll(':scope>.ofmais').forEach(b=>b.remove());
  box.querySelectorAll('.ofs>[data-ofx]').forEach(e=>{e.hidden=false;delete e.dataset.ofx});
}
export function ofertasEnxutas(){
  const box=$('dOfertas');if(!box)return;
  if(essencial())mapearOfertas(box);else desfazer(box);
}
function alternar(box,b){
  const G=[...box.querySelectorAll('.ofs>[data-ofx]')];if(!G.length)return;
  const ver=b.getAttribute('aria-expanded')!=='true';
  G.forEach(e=>e.hidden=!ver);
  b.setAttribute('aria-expanded',ver?'true':'false');
  b.textContent=rotulo(G,ver);
  if(ver){const e=G[0];if(!e.hasAttribute('tabindex'))e.setAttribute('tabindex','-1');try{e.focus({preventScroll:false})}catch(x){}}
}
export function ligarOfertasEnxutas(){
  if(document.body.dataset.ofxLig)return;document.body.dataset.ofxLig='1';
  document.addEventListener('click',e=>{
    const t=e.target;if(!(t instanceof Element))return;
    if(t.closest('#dModoB')||t.closest('[data-pex="tudo"]')){setTimeout(ofertasEnxutas,0);return}
    const b=t.closest('.ofmais');if(b&&b.closest('#dOfertas'))alternar(b.closest('#dOfertas'),b);
  });
  const box=$('dOfertas');
  if(box){let h=0;new MutationObserver(()=>{clearTimeout(h);h=setTimeout(ofertasEnxutas,60)}).observe(box,{childList:true})}
  ofertasEnxutas();
}
