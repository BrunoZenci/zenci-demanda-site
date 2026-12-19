// Painel enxuto no "só o essencial": pro afiliado novo, guarda os destaques da semana, o panorama do mercado
// e o mapa da procura, e deixa à vista o que anunciar agora, a ordem do dia, o que mudou e a lista de produtos.
// Uma faixa no lugar diz o que ficou guardado: "Mostrar" abre só agora, "Ver tudo sempre" troca o modo (zs_modo).
import {$} from './util.js';
import {essencial,trocarModo} from './modo.js?v=1';

let ver=false;

function css(){
  if($('pexCss'))return;
  const s=document.createElement('style');s.id='pexCss';
  s.textContent='body.pex:not(.pexver) section.highs,body.pex:not(.pexver) #pano,body.pex:not(.pexver) #mundo{display:none!important}'
   +'.pexbar{max-width:1240px;margin:14px auto 4px;padding:0 max(4vw,16px);box-sizing:border-box}'
   +'.pexbar>div{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;padding:10px 14px;border:1px dashed var(--line,#334);border-radius:14px;font-size:14px;opacity:.92}'
   +'.pexbar span{flex:1 1 260px}'
   +'.pexbar button{font:inherit;font-size:13px;min-height:36px;padding:4px 12px;border-radius:999px;border:1px solid var(--line,#334);background:transparent;color:inherit;cursor:pointer}'
   +'.pexbar button:focus-visible{outline:2px solid var(--teal,#00e5c8);outline-offset:2px}';
  document.head.appendChild(s);
}
function barra(){
  let b=$('pexBar');
  if(!b){
    const alvo=document.querySelector('section.highs');if(!alvo)return null;
    b=document.createElement('div');b.id='pexBar';b.className='pexbar';b.setAttribute('role','region');b.setAttribute('aria-label','Painel enxuto');
    alvo.parentNode.insertBefore(b,alvo);
  }
  return b;
}
export function painelEnxuto(){
  css();
  const on=essencial();if(!on)ver=false;
  document.body.classList.toggle('pex',on);document.body.classList.toggle('pexver',on&&ver);
  const b=barra();if(!b)return;
  b.hidden=!on;if(!on){b.innerHTML='';return}
  b.innerHTML=ver
    ?'<div><span>🌱 Destaques da semana, panorama do mercado e mapa da procura abertos agora.</span><button type="button" data-pex="0" aria-expanded="true">Guardar de novo</button></div>'
    :'<div><span>🌱 Painel enxuto: os destaques da semana, o panorama do mercado e o mapa da procura ficaram guardados, pra deixar à vista o que anunciar e a lista.</span><button type="button" data-pex="1" aria-expanded="false">Mostrar</button><button type="button" data-pex="tudo">Ver tudo sempre</button></div>';
}
export function ligarPainelEnxuto(){
  document.addEventListener('click',e=>{
    const t=e.target;if(!(t instanceof Element))return;
    if(t.closest('#dModoB')){setTimeout(painelEnxuto,0);return}
    const p=t.closest('[data-pex]');if(!p)return;
    const v=p.dataset.pex;
    if(v==='tudo'){trocarModo();painelEnxuto();return}
    ver=v==='1';painelEnxuto();
    const nb=$('pexBar')&&$('pexBar').querySelector('[data-pex]');if(nb)nb.focus({preventScroll:true});
    if(ver){const h=document.querySelector('section.highs');if(h&&h.scrollIntoView)h.scrollIntoView({behavior:'smooth',block:'start'})}
  });
  painelEnxuto();
}
