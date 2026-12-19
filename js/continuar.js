// Continuar de onde parou: o afiliado novo começa o Piloto de um produto (marca o passo 1, baixa a página) e, na volta,
// não acha mais onde estava. No topo do "O que anunciar agora", uma faixa lista até 3 produtos com o Piloto começado
// e ainda sem ordem do dia (quem já tem ordem aparece na faixa "Ordem do dia"), com o próximo passo. Tocar abre o
// produto no Piloto. Só lê o que já está salvo neste navegador (zs_piloto); sem dado novo, sem custo.
import {$,esc,load} from './util.js';
import {S} from './state.js';

export const PASSOS=['Montar tudo de uma vez','Ligar a ponte de conversões','Rodar com a régua de pausa','Ler o resultado e decidir'];
// produtos com Piloto começado e sem ordem -> [{n, i (próximo passo), feitos, em}]
export function emAndamento(D,max=3){
  return Object.entries(D||{}).filter(([n,v])=>v&&Array.isArray(v.p)&&v.p.some(Boolean)&&!(v.ordem&&v.ordem.t)&&S.products&&S.products[n])
    .map(([n,v])=>{const p=[0,1,2,3].map(j=>!!v.p[j]);const i=p.indexOf(false);return{n,i,feitos:p.filter(Boolean).length,em:+v.em||0}})
    .filter(o=>o.i>=0)
    .sort((a,b)=>b.em-a.em).slice(0,max);
}
export function faixaH(L,ex=false){
  if(!L.length)return'';
  return`<div class="cfaixa" data-cont="1"><p class="agkick">▶ Continuar de onde parou${ex?' (exemplo)':''}</p><ul>${L.map(o=>`<li><button type="button" data-p="${esc(o.n)}" data-gopil="1"><b>${esc(o.n)}</b><span>Próximo: passo ${o.i+1} de 4, ${esc(PASSOS[o.i].charAt(0).toLowerCase()+PASSOS[o.i].slice(1))}</span><small>${ex?'exemplo: na tua conta aparece o produto que você começou no Piloto':`${o.feitos} de 4 passos feitos no Piloto`}</small></button></li>`).join('')}</ul></div>`;
}
function css(){
  if($('contCss'))return;
  const s=document.createElement('style');s.id='contCss';
  s.textContent='.cfaixa{margin:0 0 14px;padding:10px 12px;border:1px solid var(--teal,#19e3cf);border-radius:12px}'
   +'.cfaixa ul{list-style:none;margin:6px 0 0;padding:0;display:grid;gap:6px}'
   +'.cfaixa button{display:grid;gap:2px;width:100%;min-height:44px;text-align:left;font:inherit;color:inherit;background:rgba(127,127,127,.08);border:1px solid var(--line,#334);border-radius:10px;padding:8px 10px;cursor:pointer}'
   +'.cfaixa button small{opacity:.75;font-size:12px}'
   +'.cfaixa button:focus-visible{outline:2px solid var(--teal,#19e3cf);outline-offset:2px}';
  document.head.appendChild(s);
}
export function continuar(){
  const el=$('agora');if(!el)return;
  let L=emAndamento(load('zs_piloto',{})),ex=false;
  // demonstração sem Piloto começado: mostra como fica com o primeiro produto do "O que anunciar"
  if(!L.length&&S.demo){const c=el.querySelector('.aggrid [data-p]');if(c&&c.dataset.p){L=[{n:c.dataset.p,i:1,feitos:1,em:0}];ex=true}}
  const velha=el.querySelector(':scope>.cfaixa');
  if(!L.length){if(velha)velha.remove();return}
  const k=(ex?'ex|':'')+L.map(o=>o.n+':'+o.i+':'+o.feitos).join('|');
  if(velha){if(velha.dataset.k===k)return;velha.remove()}
  css();
  const t=document.createElement('div');t.innerHTML=faixaH(L,ex);const f=t.firstElementChild;f.dataset.k=k;
  const g=el.querySelector(':scope>.gfaixa');
  if(g)g.after(f);else el.insertBefore(f,el.firstChild);
}
export function ligarContinuar(){
  if(document.body.dataset.contLig)return;document.body.dataset.contLig='1';
  const el=$('agora');
  if(el){let h=0;new MutationObserver(()=>{clearTimeout(h);h=setTimeout(continuar,60)}).observe(el,{childList:true})}
  // volta do dossiê: o passo pode ter mudado
  document.addEventListener('click',e=>{const t=e.target;if(t instanceof Element&&t.closest('[data-pp],#pPack,#pEx'))setTimeout(continuar,120)});
  continuar();
}
