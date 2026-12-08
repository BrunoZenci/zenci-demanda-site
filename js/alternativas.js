// Dossiê: o que falta pra virar "Vale testar" e as alternativas do mesmo nicho com nota maior.
import {S,ALVOS} from './state.js';
import {$,esc,fmt,short,cname,emPais,pl} from './util.js';
import {stats,veredito} from './stats.js?v=13';
import {nichoDe,rotuloNicho} from './nicho.js';
import {notaDe,anel} from './nota.js';

// "Vira Vale testar no Canada com ate 3 anunciantes (hoje 5)": quantos anunciantes cabem pra dar
// 1.000+ buscas por anunciante (regua do usuario), nos paises Tier 1 com procura minima.
export function faltaTxt(n){
  const p=S.products[n];if(!p)return'';
  const s=stats(p),v=veredito(s);
  if(v[0]==='g')return'';
  const afOk0=!(s.tot&&s.pct>=S.th.n);
  // o melhor pais ja tem espaco: o que segura o selo e so a busca de afiliado
  if(s.best&&(s.best.ads===0||s.best.per>=S.th.g))return afOk0?'':`🎯 Já tem espaço ${emPais(s.best.cc)}: pra virar Vale testar, falta a busca de afiliado ficar abaixo de ${fmt(S.th.n)}% (hoje ${fmt(s.pct)}%).`;
  const ops=[];
  for(const cc of ALVOS){
    const d=p.c[cc];if(!d||d.ads==null||(d.vol||0)<S.th.m)continue;
    const cabe=Math.floor((d.vol||0)/S.th.g)-1;
    if(cabe<0||d.ads<=cabe)continue;
    ops.push({cc,cabe,ads:d.ads,gap:(d.ads-cabe)/Math.max(d.ads,1)});
  }
  const afOk=!(s.tot&&s.pct>=S.th.n),afT=`a busca de afiliado abaixo de ${fmt(S.th.n)}% (hoje ${fmt(s.pct)}%)`;
  if(!ops.length){
    if(!afOk)return`🎯 Pra virar Vale testar, falta ${afT}.`;
    if(!s.rows.some(r=>!r.isN&&(r.vol||0)>=S.th.m))return`🎯 Pra virar Vale testar: precisaria de ${fmt(S.th.m)}+ buscas/mês em algum país Tier 1.`;
    return'';
  }
  ops.sort((a,b)=>a.gap-b.gap);
  const t=ops.slice(0,2).map(o=>`${emPais(o.cc)} com até ${fmt(o.cabe)} ${pl(o.cabe,'anunciante')} (hoje ${fmt(o.ads)})`);
  return`🎯 Vira Vale testar ${t.join(' ou ')}${afOk?'':`, e com ${afT}`}.`;
}

export function renderAlternativas(n){
  const box=$('dAlt');if(!box)return;
  const m=S.meta[n]||{},k=nichoDe(n,m);
  if(k==='outros'){box.innerHTML='';return}
  const N0=notaDe(n);
  const doNicho=Object.keys(S.products).filter(x=>x!==n&&nichoDe(x,S.meta[x]||{})===k);
  if(!doNicho.length){box.innerHTML='';return}
  const C=doNicho.map(x=>({x,N:notaDe(x)})).filter(c=>c.N&&(!N0||c.N.tot>N0.tot)).sort((a,b)=>b.N.tot-a.N.tot).slice(0,4);
  const rot=rotuloNicho(k);
  if(!C.length){box.innerHTML=N0?`<div class="alt"><div class="ah"><b>Alternativas em ${esc(rot)}</b></div><p class="count" style="margin:0">🏆 É a maior nota ZenSpy entre os ${fmt(doNicho.length+1)} produtos desse nicho nesta coleta.</p></div>`:'';return}
  const linha=({x,N})=>{const s=stats(S.products[x]),v=veredito(s);
    const num=s.best?(s.best.ads===0?`${short(s.best.vol)} buscas e nenhum anúncio encontrado`:`${fmt(s.best.per)} buscas por anunciante ${emPais(s.best.cc)}`):`${short(s.clean)} buscas/mês`;
    return`<li><button type="button" data-p="${esc(x)}">${anel(N,1)}<span class="an"><b>${esc(x)}</b><small>${esc([S.meta[x]?.plataforma,num].filter(Boolean).join(' · '))}</small></span><span class="stk ${v[0]}">${esc(v[1])}</span></button></li>`};
  box.innerHTML=`<div class="alt"><div class="ah"><b>Alternativas em ${esc(rot)}</b><small>nota ZenSpy maior que ${N0?N0.tot:'a deste'}</small></div><ol>${C.map(linha).join('')}</ol></div>`;
}
