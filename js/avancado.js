// Filtros avançados (faixas de mínimo/máximo) e atalhos prontos, como os buscadores de produto gringos
// (Helium 10 Black Box, Jungle Scout): combina nota, espaço, procura, concorrência, clique, comissão,
// conta do teste, tráfego e tendência. Guardado neste navegador; entra nas buscas salvas e no link.
import {S} from './state.js';
import {$,esc,fmt,nf,load,save} from './util.js';
import {cpcRef,tend3m,ads} from './stats.js?v=12';
import {notaDe} from './nota.js';

const conv=x=>{const c=cpcRef(S.products[x.n]),p=+x.m.payout||0;return c&&p?c.cpc/p*100:null};
// [chave, rótulo, 'min'|'max', unidade, como ler do produto]
export const CAMPOS=[
  ['nota','Nota ZenSpy','min','',x=>{const N=notaDe(x);return N?N.tot:null},'Nota'],
  ['per','Buscas por anunciante','min','',x=>x.s.best?(x.s.best.ads===0?Infinity:x.s.best.per):null,'Buscas/anunciante'],
  ['vol','Procura de comprador (buscas/mês)','min','',x=>x.s.tot?x.s.clean:null,'Procura'],
  ['ads','Anunciantes nas GEOs Tier 1','max','',x=>ads(x.n),'Anunciantes'],
  ['cpc','CPC mais barato','max','US$',x=>{const c=cpcRef(S.products[x.n]);return c?c.cpc:null},'CPC'],
  ['pay','Comissão por venda','min','US$',x=>+x.m.payout||null,'Comissão'],
  ['conv','Conversão pra empatar','max','%',conv,'Empata com'],
  ['af','Busca de afiliado','max','%',x=>x.s.tot?x.s.pct:null,'Afiliado'],
  // procura que comecou agora (sem base pra %) conta como crescimento sem teto
  ['tend','Procura em 3 meses','min','%',x=>{const t=tend3m(x.m);return!t||t.k==='pouca'?null:t.pct==null?(t.k==='up'?Infinity:null):t.pct},'Procura em 3 meses'],
];
const POR={};CAMPOS.forEach(c=>POR[c[0]]=c);
export const ATALHOS=[
  ['🚀 Escalando com pouca briga',{tend:25,per:1000},'Procura subindo 25%+ em 3 meses e 1.000+ buscas por anunciante'],
  ['💸 Clique barato, comissão alta',{conv:1,pay:100},'Empata com até 1% de conversão e paga US$ 100+ por venda'],
  ['💎 Joia escondida',{nota:65,ads:3},'Nota 65+ e no máximo 3 anunciantes'],
  ['🔥 Muita procura, pouca concorrência',{vol:10000,ads:5},'10 mil+ buscas de comprador e até 5 anunciantes'],
  ['🧼 Tráfego limpo',{af:10,vol:3000},'Até 10% de busca de afiliado e 3 mil+ buscas de comprador'],
  ['💥 Procura explodindo',{tend:100,vol:1000},'Procura dobrou em 3 meses, com 1.000+ buscas de comprador'],
];

const limpo=o=>{const r={};for(const[k,v]of Object.entries(o||{}))if(POR[k]&&v!==''&&v!=null&&Number.isFinite(+v))r[k]=+v;return r};
S.av=limpo(load('zs_av',{}));
export const nAv=()=>Object.keys(S.av).length;
export function definirAv(o){S.av=limpo(o);save('zs_av',S.av)}

// passa no filtro? produto sem o dado fica de fora quando o campo esta em uso
// teste de um conjunto de faixas (o da tela ou o de uma busca salva)
export function passaAvCom(av){
  const E=Object.entries(av||{}).filter(([k])=>POR[k]);
  return x=>{
    for(const[k,lim]of E){
      const c=POR[k];const v=c[4](x);
      if(v==null||Number.isNaN(v))return false;
      if(c[2]==='min'?v<lim:v>lim)return false;
    }
    return true;
  };
}
export function passaAv(x){
  return passaAvCom(S.av)(x);
}
// "Nota ≥ 65", "Anunciantes ≤ 3"
export function partesAv(o=S.av){
  return Object.entries(limpo(o)).map(([k,v])=>{const c=POR[k];const val=c[3]==='US$'?`US$ ${nf(v,v%1?2:0)}`:c[3]==='%'?`${nf(v,v%1?1:0)}%`:fmt(v);
    return`${c[5]} ${c[2]==='min'?'≥':'≤'} ${val}`});
}
const igual=(a,b)=>{const ka=Object.keys(a),kb=Object.keys(b);return ka.length===kb.length&&ka.every(k=>a[k]===b[k])};
// link: av=nota:65,ads:3
export const avTexto=(o=S.av)=>Object.entries(limpo(o)).map(([k,v])=>`${k}:${v}`).join(',');
export const avDeTexto=t=>limpo(Object.fromEntries(String(t||'').split(',').map(p=>p.split(':')).filter(p=>p.length===2)));

/* ---------- painel ---------- */
export function renderAvTopo(){
  const btn=$('avBtn'),ativos=$('avAtivos');if(!btn)return;
  const n=nAv(),aberto=btn.getAttribute('aria-expanded')==='true';
  btn.textContent=`⚡ Atalhos e filtros avançados${n?` · ${n}`:''} ${aberto?'▴':'▾'}`;
  btn.classList.toggle('on',n>0);
  // filtros ligados ficam a vista mesmo com o painel fechado (cada um com ×)
  if(ativos){ativos.hidden=!n;ativos.innerHTML=n?`<span class="avl">Filtros avançados:</span>${Object.keys(S.av).map(k=>`<button type="button" data-avx="${k}" aria-label="Tirar o filtro ${esc(partesAv({[k]:S.av[k]})[0])}">${esc(partesAv({[k]:S.av[k]})[0])} ×</button>`).join('')}<button type="button" class="avlimpa" data-avlimpa>limpar</button>`:''}
}
export function renderAv(){
  renderAvTopo();
  const btn=$('avBtn'),box=$('avP');if(!btn||!box)return;
  if(btn.getAttribute('aria-expanded')!=='true'){box.hidden=true;return}
  box.hidden=false;
  box.innerHTML=`<div class="ava"><span class="avl">Atalhos prontos</span>${ATALHOS.map(([r,o,d],i)=>`<button type="button" data-ava="${i}" title="${esc(d)}" aria-pressed="${igual(limpo(o),S.av)}">${esc(r)}</button>`).join('')}</div>
    <div class="avg">${CAMPOS.map(([k,r,mm,u])=>`<label><span>${esc(r)}</span><span class="avin"><em>${mm==='min'?'mín.':'máx.'}</em>${u==='US$'?'<i>US$</i>':''}<input type="number" inputmode="decimal" min="0" step="any" data-av="${k}" value="${S.av[k]!=null?S.av[k]:''}" placeholder="—" aria-label="${esc(r)} ${mm==='min'?'mínimo':'máximo'}">${u==='%'?'<i>%</i>':''}</span></label>`).join('')}</div>
    <p class="avn">Produto sem o dado (sem CPC medido, sem comissão, sem procura mês a mês) fica de fora do filtro que usa esse dado.</p>`;
}

export function ligarAv(aoMudar){
  const btn=$('avBtn'),box=$('avP'),ativos=$('avAtivos');if(!btn||!box)return;
  btn.addEventListener('click',()=>{btn.setAttribute('aria-expanded',btn.getAttribute('aria-expanded')!=='true');renderAv()});
  let h=null;
  box.addEventListener('input',e=>{
    const i=e.target.closest('[data-av]');if(!i)return;
    clearTimeout(h);h=setTimeout(()=>{const o={...S.av};if(i.value==='')delete o[i.dataset.av];else o[i.dataset.av]=+i.value;definirAv(o);renderAvTopo();
      box.querySelectorAll('[data-ava]').forEach(b=>b.setAttribute('aria-pressed',igual(limpo(ATALHOS[+b.dataset.ava][1]),S.av)));aoMudar(false)},250);
  });
  box.addEventListener('click',e=>{
    const a=e.target.closest('[data-ava]');if(!a)return;
    const o=limpo(ATALHOS[+a.dataset.ava][1]);definirAv(igual(o,S.av)?{}:o);renderAv();aoMudar(true);   // tocar de novo desliga
  });
  ativos&&ativos.addEventListener('click',e=>{
    const x=e.target.closest('[data-avx]');if(x){const o={...S.av};delete o[x.dataset.avx];definirAv(o);renderAv();aoMudar(false);return}
    if(e.target.closest('[data-avlimpa]')){definirAv({});renderAv();aoMudar(false)}
  });
  renderAv();
}
