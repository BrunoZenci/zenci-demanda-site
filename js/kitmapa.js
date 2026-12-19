// Kit enxuto no "só o essencial": o kit do dossiê juntou muitas caixas (palavras, negativas, títulos, descrições,
// força, recursos, preço, nome da empresa, prévia, configuração, radar, ponte, checador). Pro afiliado novo ficam à
// vista o aviso da marca, os países, a campanha pro Google Ads Editor, a página de review e a lista "Antes de subir";
// as outras caixas viram atalhos e abrem uma a uma ao tocar. No "ver tudo" a lista vira índice. O texto não muda.
import {$,esc} from './util.js';
import {essencial} from './modo.js?v=1';

const MIN=3;   // com menos caixas guardadas que isso, não precisa de mapa
const NOMES={kAds:'Títulos, descrições e prévia do anúncio'};
// caixa que fica sempre à vista: marca, risco do nome, países, campanha do Editor, página de review, antes de subir
function nucleo(el){
  if(el.classList.contains('kmapa'))return true;
  if(el.id==='kAntes'||el.classList.contains('marca'))return true;
  if(el.querySelector('#kCsv,#kPgL,#kAntes'))return true;
  const h=el.querySelector('h4');const t=h?h.textContent.trim():'';
  if(/^(⚠|Risco do nome|Países pra começar)/.test(t))return true;
  return !h;   // aviso sem título ("as palavras aparecem depois que o robô medir")
}
function titulo(el){
  if(NOMES[el.id])return NOMES[el.id];
  const h=el.querySelector('h4');if(!h)return'';
  const c=h.cloneNode(true);c.querySelectorAll('button,span,small').forEach(x=>x.remove());
  const s=c.textContent.replace(/\s+/g,' ').trim();
  return s.length>60?s.slice(0,57).trimEnd()+'…':s;
}
// caixas que podem ser guardadas -> [{t, el}]
export function caixas(kit){
  return [...kit.children].filter(el=>!nucleo(el)&&el.textContent.trim()).map(el=>({t:titulo(el),el})).filter(g=>g.t);
}

function css(){
  if($('kmCss'))return;
  const s=document.createElement('style');s.id='kmCss';
  s.textContent='.kmapa{margin:14px 0;padding:10px 12px;border:1px dashed var(--line,#334);border-radius:10px}'
   +'.kmapa p{margin:0 0 8px}.kmch{display:flex;flex-wrap:wrap;gap:6px}'
   +'.kmc{font:inherit;font-size:13px;min-height:36px;padding:4px 10px;border-radius:999px;border:1px solid var(--line,#334);background:transparent;color:inherit;cursor:pointer;text-align:left}'
   +'.kmc[aria-expanded="true"]{border-color:var(--teal,#00e5c8)}'
   +'.kmc:focus-visible,.kmapa .kbtn:focus-visible{outline:2px solid var(--teal,#00e5c8);outline-offset:2px}';
  document.head.appendChild(s);
}
function cabeca(n,fechado){
  return fechado
    ?`<p><b>🧰 O kit tem mais ${n} caixas</b> <button type="button" class="kbtn" data-kmt="1">Ver todas</button></p><p class="cnote">Ficaram guardadas pra deixar à vista a campanha, a página e a lista antes de subir. O arquivo do Editor já leva palavras, negativas e anúncios. Toca numa pra abrir.</p>`
    :`<p><b>🧰 ${n} caixas do kit</b>${essencial()?' <button type="button" class="kbtn" data-kmt="0">Guardar de novo</button>':''}</p><p class="cnote">Toca numa pra ir até ela.</p>`;
}

// monta o mapa no kit; devolve quantas caixas achou (0 = não mexeu)
export function mapearKit(kit){
  if(!kit||kit.querySelector(':scope>.kmapa'))return 0;
  const G=caixas(kit);if(G.length<MIN)return 0;
  css();
  const fechado=essencial();
  G.forEach((g,i)=>{g.el.dataset.kmg=String(i);if(fechado)g.el.hidden=true});
  const m=document.createElement('div');m.className='kmapa';m.dataset.n=String(G.length);
  m.innerHTML=`<div class="kmcab">${cabeca(G.length,fechado)}</div><div class="kmch">${G.map((g,i)=>`<button type="button" class="kmc" data-kmi="${i}" aria-expanded="${fechado?'false':'true'}">${esc(g.t)}</button>`).join('')}</div>`;
  // depois da campanha do Editor; sem ela, antes da primeira caixa guardada
  const csv=[...kit.children].find(el=>el.querySelector('#kCsv'));
  if(csv)csv.after(m);else kit.insertBefore(m,kit.querySelector(':scope>[data-kmg]'));
  return G.length;
}

function abrir(kit,i,chip){
  const el=kit.querySelector(`:scope>[data-kmg="${i}"]`);if(!el)return;
  const fechado=essencial()&&kit.querySelector(':scope>.kmapa [data-kmt="1"]');
  if(fechado&&chip.getAttribute('aria-expanded')==='true'){el.hidden=true;chip.setAttribute('aria-expanded','false');return}
  el.hidden=false;chip.setAttribute('aria-expanded','true');
  if(!el.hasAttribute('tabindex'))el.setAttribute('tabindex','-1');
  try{el.scrollIntoView({block:'start',behavior:'smooth'})}catch(e){}
  try{el.focus({preventScroll:true})}catch(e){}
}
function todas(kit,ver){
  const m=kit.querySelector(':scope>.kmapa');if(!m)return;
  kit.querySelectorAll(':scope>[data-kmg]').forEach(e=>e.hidden=!ver);
  m.querySelectorAll('.kmc').forEach(c=>c.setAttribute('aria-expanded',ver?'true':'false'));
  const cab=m.querySelector('.kmcab');
  if(cab){
    cab.innerHTML=ver
      ?`<p><b>🧰 ${m.dataset.n} caixas do kit</b> <button type="button" class="kbtn" data-kmt="0">Guardar de novo</button></p><p class="cnote">Toca numa pra ir até ela.</p>`
      :cabeca(+m.dataset.n,true);
    const b=cab.querySelector('[data-kmt]');if(b)b.focus({preventScroll:true});
  }
}
// trocou "só o essencial" / "ver tudo": refaz o mapa no jeito novo
function refazer(){
  const kit=$('dKit');if(!kit)return;
  kit.querySelectorAll(':scope>.kmapa').forEach(m=>m.remove());
  kit.querySelectorAll(':scope>[data-kmg]').forEach(e=>{e.hidden=false;delete e.dataset.kmg});
  mapearKit(kit);
}

export function ligarMapaKit(){
  if(document.body.dataset.kmLig)return;document.body.dataset.kmLig='1';
  document.addEventListener('click',e=>{
    const t=e.target;if(!t||!t.closest)return;
    if(t.closest('#dModoB')){setTimeout(refazer,0);return}
    const kit=t.closest('#dKit');if(!kit)return;
    const c=t.closest('.kmc');if(c&&c.closest('.kmapa')){abrir(kit,c.dataset.kmi,c);return}
    const b=t.closest('[data-kmt]');if(b&&b.closest('.kmapa'))todas(kit,b.dataset.kmt==='1');
  });
  let h=0;
  const ver=()=>{clearTimeout(h);h=setTimeout(()=>{const kit=$('dKit');if(kit&&kit.children.length)mapearKit(kit)},120)};
  new MutationObserver(ver).observe(document.body,{childList:true,subtree:true});
  ver();
}
