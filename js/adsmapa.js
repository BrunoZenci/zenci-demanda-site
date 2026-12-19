// Anúncios enxutos no "só o essencial": no dossiê, a parte "Anúncios" juntou muitas leituras em volta dos anúncios
// (página de referência, há quanto tempo rodam, raio-X, versões de título, quem mais aparece, quem também anuncia).
// Pro afiliado novo ficam à vista quantos anunciam e os próprios anúncios; as leituras viram atalhos que abrem uma a
// uma ao tocar, e "Ver todas" abre tudo. No "ver tudo" fica como sempre foi. O texto não muda.
import {$,esc} from './util.js';
import {essencial} from './modo.js?v=1';

const MIN=2;
export const LEITURAS=[
  ['.refbox','Página de referência'],
  ['p.vres','Há quanto tempo os anúncios rodam'],
  ['.raiox','Raio-X dos anúncios'],
  ['details.vers:not(.leil)','Versões de título que mais rodaram'],
  ['details.vers.leil','Quem mais aparece nessa busca'],
  ['.alt.tamb','Quem anuncia esse também anuncia'],
];
export function leituras(box){
  const out=[];
  for(const el of box.children){
    if(el.classList.contains('amapa'))continue;
    const l=LEITURAS.find(([s])=>el.matches(s));
    if(l&&el.textContent.trim())out.push({t:l[1],el});
  }
  return out;
}
function css(){
  if($('amCss'))return;
  const s=document.createElement('style');s.id='amCss';
  s.textContent='.amapa{margin:12px 0;padding:10px 12px;border:1px dashed var(--line,#334);border-radius:10px}'
   +'.amapa p{margin:0 0 8px}.amch{display:flex;flex-wrap:wrap;gap:6px}'
   +'.amc,.amapa .kbtn{font:inherit;font-size:13px;min-height:36px;padding:4px 10px;border-radius:999px;border:1px solid var(--line,#334);background:transparent;color:inherit;cursor:pointer;text-align:left}'
   +'.amc[aria-expanded="true"]{border-color:var(--teal,#19e3cf)}'
   +'.amc:focus-visible,.amapa .kbtn:focus-visible{outline:2px solid var(--teal,#19e3cf);outline-offset:2px}';
  document.head.appendChild(s);
}
const cab=(n,ver)=>ver
  ?`<p><b>🔎 ${n} leituras dos anúncios abertas</b> <button type="button" class="kbtn" data-amt="0">Guardar de novo</button></p>`
  :`<p><b>🔎 A parte dos anúncios tem mais ${n} leituras</b> <button type="button" class="kbtn" data-amt="1">Ver todas</button></p><p class="cnote">Ficaram guardadas pra deixar à vista quem anuncia e o que os anúncios dizem. Toca numa pra abrir.</p>`;

export function mapearAds(box){
  if(!box||!essencial()||box.querySelector(':scope>.amapa'))return 0;
  const G=leituras(box);if(G.length<MIN)return 0;
  css();
  G.forEach((g,i)=>{g.el.dataset.amg=String(i);g.el.hidden=true});
  const m=document.createElement('div');m.className='amapa';m.dataset.n=String(G.length);
  m.setAttribute('role','group');m.setAttribute('aria-label','Leituras dos anúncios');
  m.innerHTML=`<div class="amcab">${cab(G.length,false)}</div><div class="amch">${G.map((g,i)=>`<button type="button" class="amc" data-ami="${i}" aria-expanded="false">${esc(g.t)}</button>`).join('')}</div>`;
  const c=box.querySelector(':scope>p.count:not(.espd)');
  if(c)c.after(m);else box.insertBefore(m,box.firstChild);
  return G.length;
}
function desfazer(box){
  if(!box)return;
  box.querySelectorAll(':scope>.amapa').forEach(m=>m.remove());
  box.querySelectorAll(':scope>[data-amg]').forEach(e=>{e.hidden=false;delete e.dataset.amg});
}
export function adsEnxutos(){
  const box=$('dAds');if(!box)return;
  if(essencial())mapearAds(box);else desfazer(box);
}
function abrir(box,i,chip){
  const el=box.querySelector(`:scope>[data-amg="${i}"]`);if(!el)return;
  if(chip.getAttribute('aria-expanded')==='true'){el.hidden=true;chip.setAttribute('aria-expanded','false');return}
  el.hidden=false;chip.setAttribute('aria-expanded','true');
  if(el.tagName==='DETAILS')el.open=true;
  if(!el.hasAttribute('tabindex'))el.setAttribute('tabindex','-1');
  try{el.scrollIntoView({block:'start',behavior:'smooth'})}catch(e){}
  try{el.focus({preventScroll:true})}catch(e){}
}
function todas(box,ver){
  const m=box.querySelector(':scope>.amapa');if(!m)return;
  box.querySelectorAll(':scope>[data-amg]').forEach(e=>e.hidden=!ver);
  m.querySelectorAll('.amc').forEach(c=>c.setAttribute('aria-expanded',ver?'true':'false'));
  const c=m.querySelector('.amcab');if(c){c.innerHTML=cab(+m.dataset.n,ver);const b=c.querySelector('[data-amt]');if(b)b.focus({preventScroll:true})}
}
export function ligarAdsEnxutos(){
  if(document.body.dataset.amLig)return;document.body.dataset.amLig='1';
  document.addEventListener('click',e=>{
    const t=e.target;if(!(t instanceof Element))return;
    if(t.closest('#dModoB')||t.closest('[data-pex="tudo"]')){setTimeout(adsEnxutos,0);return}
    const box=t.closest('#dAds');if(!box)return;
    const c=t.closest('.amc');if(c){abrir(box,c.dataset.ami,c);return}
    const b=t.closest('[data-amt]');if(b&&b.closest('.amapa'))todas(box,b.dataset.amt==='1');
  });
  const box=$('dAds');
  if(box){let h=0;new MutationObserver(()=>{clearTimeout(h);h=setTimeout(adsEnxutos,60)}).observe(box,{childList:true})}
  adsEnxutos();
}
