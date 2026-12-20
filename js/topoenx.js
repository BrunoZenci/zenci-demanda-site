// Topo enxuto no "só o essencial": pro afiliado novo, a barra de cima fica com 🛟 Socorro, 🧭 Tour e Sair;
// Operação dos Campeões, Contas, IA, Como ler (e Casos e Gastos, pra quem vê) vão pra um menu "☰ Mais".
// Os botões são os mesmos (mudam de lugar, não perdem o que fazem); no "ver tudo" voltam pra barra.
import {$} from './util.js';
import {essencial} from './modo.js?v=1';

export const MOVER=['campBtn','contasBtn','iaBtn','guiaBtn','casosBtn','gastosBtn'];
const marcas=new Map();

function css(){
  if($('tenxCss'))return;
  const s=document.createElement('style');s.id='tenxCss';
  s.textContent='.tmais{position:relative;display:inline-flex}'
   +'.tmaism{position:absolute;right:0;top:calc(100% + 8px);z-index:60;display:flex;flex-direction:column;align-items:stretch;gap:8px;padding:12px;min-width:240px;border:1px solid var(--line,#334);border-radius:14px;background:var(--night2,#1e0d33);box-shadow:0 12px 32px rgba(0,0,0,.45)}'
   +'.tmaism[hidden]{display:none!important}'
   +'.tmaism .btn{justify-content:flex-start;width:100%;white-space:nowrap}'
   +'.tmaism small{font-size:12px;opacity:.75;padding:0 4px}'
   +'html[data-tema=claro] .tmaism{background:#fff}'
   +'@media(max-width:600px){.tmaism{right:auto;left:0;min-width:min(260px,86vw)}}';
  document.head.appendChild(s);
}
function menu(){
  let w=$('tMais');if(w)return w;
  const who=$('who');if(!who||!who.parentNode)return null;
  w=document.createElement('div');w.id='tMais';w.className='tmais';
  w.innerHTML='<button class="btn ghost" type="button" id="maisBtn" style="min-height:40px" aria-expanded="false" aria-controls="tMaisM" title="Operação dos Campeões, Contas, IA e Como ler">☰ Mais</button>'
   +'<div class="tmaism" id="tMaisM" role="group" aria-label="Mais opções" hidden><small>Guardado pra deixar o topo leve. Em "Ver tudo", volta pra barra.</small></div>';
  who.parentNode.insertBefore(w,who);
  return w;
}
export function abrirMais(on){
  const m=$('tMaisM'),b=$('maisBtn');if(!m||!b)return;
  m.hidden=!on;b.setAttribute('aria-expanded',on?'true':'false');
  if(on){const f=[...m.querySelectorAll('.btn')].find(x=>!x.hidden);if(f)f.focus({preventScroll:true})}
}
export function topoEnxuto(){
  css();
  const on=essencial();
  if(on){
    const w=menu();if(!w)return;
    const m=$('tMaisM');
    for(const id of MOVER){
      const el=$(id);if(!el||m.contains(el))continue;
      const c=document.createComment('topo:'+id);el.parentNode.insertBefore(c,el);marcas.set(id,c);
      m.appendChild(el);
    }
  }else{
    for(const id of MOVER){
      const el=$(id),c=marcas.get(id);
      if(el&&c&&c.parentNode){c.parentNode.insertBefore(el,c);c.remove()}
      marcas.delete(id);
    }
    const w=$('tMais');if(w)w.remove();
  }
}
export function ligarTopoEnxuto(){
  document.addEventListener('click',e=>{
    const t=e.target;if(!(t instanceof Element))return;
    if(t.closest('#dModoB')||t.closest('[data-pex="tudo"]')){setTimeout(topoEnxuto,0);return}
    if(t.closest('#maisBtn')){abrirMais($('tMaisM').hidden);return}
    const m=$('tMaisM');if(!m||m.hidden)return;
    if(t.closest('#tMaisM .btn')){abrirMais(false);return}
    if(!t.closest('#tMais'))abrirMais(false);
  });
  document.addEventListener('keydown',e=>{
    if(e.key!=='Escape')return;const m=$('tMaisM');if(!m||m.hidden)return;
    abrirMais(false);const b=$('maisBtn');if(b)b.focus({preventScroll:true});
  });
  topoEnxuto();
}
