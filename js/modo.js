// Só o essencial no dossiê: pro afiliado novo, esconde o que não faz parte do caminho principal
// (nota, procura mês a mês, sazonalidade, alternativas, histórico, país por país, Europa e a régua)
// e deixa onde anunciar, onde promover, conta, Piloto, kit e anúncios. Um botão troca, e a escolha fica no navegador (zs_modo).
// Liga sozinho pra quem chega agora (main.js grava 'ess' na primeira visita); quem já usava continua vendo tudo.
import {$,load,save} from './util.js';

const K='zs_modo';
export const OCULTOS=['dNota','dSerie','dSaz','dLinks','dAlt','dHist','sPaises','dCtry','dEuT','dEuC','dEu'];
export const essencial=()=>load(K,'')==='ess';

function css(){
  if($('modoCss'))return;
  const s=document.createElement('style');s.id='modoCss';
  s.textContent=OCULTOS.map(id=>`#dossie.essencial #${id}`).join(',')+',#dossie.essencial details.rules,'
   +OCULTOS.map(id=>`#dossie.essencial .dtoc a[data-toc="${id}"]`).join(',')+'{display:none!important}'
   +'.dmodo{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:8px 0 12px;font-size:14px;opacity:.9}'
   +'.dmodo button{font:inherit;font-size:13px;min-height:36px;padding:4px 12px;border-radius:999px;border:1px solid var(--line,#334);background:transparent;color:inherit;cursor:pointer}'
   +'.dmodo button:focus-visible{outline:2px solid var(--teal,#00e5c8);outline-offset:2px}';
  document.head.appendChild(s);
}
export function aplicarModo(){
  css();
  const d=$('dossie'),on=essencial();if(d)d.classList.toggle('essencial',on);
  const p=$('dModo');if(!p)return;
  p.innerHTML=on
    ?'<span>🌱 Mostrando só o essencial pra montar e rodar o teste.</span><button type="button" id="dModoB" aria-pressed="true">Ver tudo</button>'
    :'<span>Mostrando tudo.</span><button type="button" id="dModoB" aria-pressed="false">🌱 Só o essencial</button>';
}
export function trocarModo(){save(K,essencial()?'tudo':'ess');aplicarModo();const b=$('dModoB');if(b)b.focus({preventScroll:true})}
export function ligarModo(){
  const p=$('dModo');if(p&&!p.dataset.lig){p.dataset.lig='1';p.addEventListener('click',e=>{if(e.target.closest('#dModoB'))trocarModo()})}
  aplicarModo();
}
