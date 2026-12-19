// Mapa do resultado do Piloto: o resultado juntou muitas leituras (onde a venda escapa, reembolso, índice de
// qualidade, negativas, rede e aparelho...). Pro afiliado novo, no modo "só o essencial", ficam à vista a ordem do
// dia, o resumo, a decisão do produto e a tabela por palavra; as outras leituras viram uma lista de atalhos e abrem
// uma a uma ao tocar. No "ver tudo" a lista aparece como índice e nada se esconde. O texto das leituras não muda.
import {$,esc} from './util.js';
import {essencial} from './modo.js?v=1';

const MIN=4;   // com menos leituras que isso, não precisa de mapa
const NUCLEO='.gordem,.pmudw,.pres,table.pdec,.kcsv,.pmapa';
const ehNucleo=el=>el.matches(NUCLEO)||(el.tagName==='P'&&!!el.querySelector(':scope>.dz'));
const semLetra=s=>!/\p{L}/u.test(String(s||''));

// título curto da leitura: h4, summary ou o primeiro negrito, sem botões nem contadores
function titulo(el){
  const t=el.querySelector('h4')||el.querySelector('summary')||el.querySelector('b,strong');
  let s='';
  if(t){const c=t.cloneNode(true);c.querySelectorAll('button,.prog,small').forEach(x=>x.remove());s=c.textContent}
  if(!s.trim())s=el.textContent;
  s=s.replace(/\s+/g,' ').trim();
  return s.length>70?s.slice(0,67).trimEnd()+'…':s;
}
// parágrafo que abre leitura: tem negrito logo no começo (só emoji antes dele)
function abreLeitura(el){
  if(el.tagName==='DIV'||el.tagName==='DETAILS'||el.tagName==='SECTION')return true;
  if(el.tagName!=='P')return false;
  const b=el.querySelector('b,strong');if(!b)return false;
  let antes='';for(const n of el.childNodes){if(n===b||n.contains&&n.contains(b))break;antes+=n.textContent||''}
  return semLetra(antes);
}
// separa os filhos do resultado em núcleo e leituras -> [{t, els:[...]}]
export function leituras(out){
  const G=[];let cur=null;
  for(const el of [...out.children]){
    if(ehNucleo(el)){cur=null;continue}
    if(abreLeitura(el)){cur={t:titulo(el),els:[el]};G.push(cur);continue}
    if(cur)cur.els.push(el);
  }
  return G;
}

function css(){
  if($('pmCss'))return;
  const s=document.createElement('style');s.id='pmCss';
  s.textContent='.pmapa{margin:14px 0;padding:10px 12px;border:1px dashed var(--line,#334);border-radius:10px}'
   +'.pmapa p{margin:0 0 8px}.pmch{display:flex;flex-wrap:wrap;gap:6px}'
   +'.pmc{font:inherit;font-size:13px;min-height:36px;padding:4px 10px;border-radius:999px;border:1px solid var(--line,#334);background:transparent;color:inherit;cursor:pointer;text-align:left}'
   +'.pmc[aria-expanded="true"]{border-color:var(--teal,#00e5c8)}'
   +'.pmc:focus-visible,.pmapa .kbtn:focus-visible{outline:2px solid var(--teal,#00e5c8);outline-offset:2px}';
  document.head.appendChild(s);
}

function cabeca(n,fechado){
  return fechado
    ?`<p><b>📋 O relatório mostrou mais ${n} leituras</b> <button type="button" class="kbtn" data-pmt="1">Ver todas</button></p><p class="cnote">Ficaram guardadas pra deixar à vista a ordem do dia e a decisão por palavra. Toca numa pra abrir.</p>`
    :`<p><b>📋 ${n} leituras do relatório</b>${essencial()?' <button type="button" class="kbtn" data-pmt="0">Guardar de novo</button>':''}</p><p class="cnote">Toca numa pra ir até ela.</p>`;
}

// monta o mapa num resultado do Piloto; devolve quantas leituras achou (0 = não mexeu)
export function mapear(out){
  if(!out||out.querySelector(':scope>.pmapa'))return 0;
  const G=leituras(out);if(G.length<MIN)return 0;
  css();
  const fechado=essencial();
  G.forEach((g,i)=>g.els.forEach(el=>{el.dataset.pmg=String(i);if(fechado)el.hidden=true}));
  const m=document.createElement('div');m.className='pmapa';m.dataset.n=String(G.length);
  m.innerHTML=`<div class="pmcab">${cabeca(G.length,fechado)}</div><div class="pmch">${G.map((g,i)=>`<button type="button" class="pmc" data-pmi="${i}" aria-expanded="${fechado?'false':'true'}">${esc(g.t)}</button>`).join('')}</div>`;
  // depois dos botões de copiar da tabela; sem eles, depois da tabela; sem tabela, no fim do núcleo do topo
  const ref=out.querySelector(':scope>.kcsv:not([data-pmg])')||out.querySelector(':scope>table.pdec:not([data-pmg])');
  if(ref)ref.after(m);
  else{const primeiro=out.querySelector(':scope>[data-pmg]');out.insertBefore(m,primeiro)}
  return G.length;
}

function grupo(out,i){return[...out.querySelectorAll(`:scope>[data-pmg="${i}"]`)]}
function abrir(out,i,chip){
  const els=grupo(out,i);if(!els.length)return;
  const fechado=essencial()&&out.querySelector(':scope>.pmapa [data-pmt="1"]');
  if(fechado&&chip.getAttribute('aria-expanded')==='true'){els.forEach(e=>e.hidden=true);chip.setAttribute('aria-expanded','false');return}
  els.forEach(e=>e.hidden=false);chip.setAttribute('aria-expanded','true');
  const a=els[0];if(!a.hasAttribute('tabindex'))a.setAttribute('tabindex','-1');
  try{a.scrollIntoView({block:'start',behavior:'smooth'})}catch(e){}
  try{a.focus({preventScroll:true})}catch(e){}
}
function todas(out,ver){
  const m=out.querySelector(':scope>.pmapa');if(!m)return;
  out.querySelectorAll(':scope>[data-pmg]').forEach(e=>e.hidden=!ver);
  m.querySelectorAll('.pmc').forEach(c=>c.setAttribute('aria-expanded',ver?'true':'false'));
  const cab=m.querySelector('.pmcab');
  if(cab){
    cab.innerHTML=ver
      ?`<p><b>📋 ${m.dataset.n} leituras do relatório</b> <button type="button" class="kbtn" data-pmt="0">Guardar de novo</button></p><p class="cnote">Toca numa pra ir até ela.</p>`
      :cabeca(+m.dataset.n,true);
    const b=cab.querySelector('[data-pmt]');if(b)b.focus({preventScroll:true});
  }
}
// trocou "só o essencial" / "ver tudo": refaz o mapa no jeito novo
function refazer(){
  const out=$('pRes');if(!out)return;
  out.querySelectorAll(':scope>.pmapa').forEach(m=>m.remove());
  out.querySelectorAll(':scope>[data-pmg]').forEach(e=>{e.hidden=false;delete e.dataset.pmg});
  mapear(out);
}

export function ligarMapaPiloto(){
  if(document.body.dataset.pmLig)return;document.body.dataset.pmLig='1';
  document.addEventListener('click',e=>{
    const t=e.target;if(!t||!t.closest)return;
    if(t.closest('#dModoB')){setTimeout(refazer,0);return}
    const out=t.closest('#pRes');if(!out)return;
    const c=t.closest('.pmc');if(c){abrir(out,c.dataset.pmi,c);return}
    const b=t.closest('[data-pmt]');if(b&&b.closest('.pmapa'))todas(out,b.dataset.pmt==='1');
  });
  let h=0;
  const ver=()=>{clearTimeout(h);h=setTimeout(()=>{const out=$('pRes');if(out&&out.children.length)mapear(out)},120)};
  new MutationObserver(ver).observe(document.body,{childList:true,subtree:true});
  ver();
}
