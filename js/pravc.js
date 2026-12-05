// "Pra você": produtos com nota alta que você ainda não abriu, nos nichos que você mais olha.
// O interesse sai do que está neste navegador (produtos abertos, mesa de testes) e da Minha lista.
import {S} from './state.js';
import {$,esc,listPt} from './util.js';
import {nichoDe,rotuloNicho} from './nicho.js';
import {notaDe,anel} from './nota.js';

export function renderPraVc(L){
  const box=$('praVc');if(!box)return;
  const vistos=S.vistos||new Set();
  if(vistos.size<5||S.filtro!=='all'||$('q').value.trim()){box.hidden=true;return}
  // peso por nicho: aberto 1, favorito 3, em teste 4
  const peso=new Map(),soma=(n,v)=>{const m=S.meta[n];if(!m)return;const k=nichoDe(n,m);if(k==='outros')return;peso.set(k,(peso.get(k)||0)+v)};
  vistos.forEach(n=>soma(n,1));S.fav.forEach(n=>soma(n,3));Object.keys(S.testes||{}).forEach(n=>{if(S.testes[n].st)soma(n,4)});
  const top=[...peso].sort((a,b)=>b[1]-a[1]).slice(0,2).filter(([,v])=>v>=3).map(([k])=>k);
  if(!top.length){box.hidden=true;return}
  const C=L.filter(x=>top.includes(nichoDe(x.n,x.m))&&!vistos.has(x.n)&&!S.fav.has(x.n))
    .map(x=>({x,N:notaDe(x)})).filter(c=>c.N&&c.N.tot>=55).sort((a,b)=>b.N.tot-a.N.tot).slice(0,5);
  if(!C.length){box.hidden=true;return}
  box.hidden=false;
  box.innerHTML=`<span class="pvl">✨ Pra você</span><small>nota alta, ainda não aberto, em ${esc(listPt(top.map(rotuloNicho)))}</small>${C.map(({x,N})=>`<button type="button" data-p="${esc(x.n)}">${anel(N,1)}<span>${esc(x.n)}</span></button>`).join('')}`;
}
