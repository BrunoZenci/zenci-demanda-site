// Minhas buscas: guarda combinações de filtro com nome (neste navegador) e gera link da lista filtrada
// pra mandar pro sócio ou guardar nos favoritos do navegador (quem abre precisa estar logado).
import {S} from './state.js';
import {$,esc,load,save,toast,copiar} from './util.js';
import {partesFiltro} from './busca.js?v=5';
import {nAv,avTexto,avDeTexto} from './avancado.js';

const K='zs_buscas',MAX=12;
const PARAMS={q:'q',selo:'f',pais:'pais',tipo:'tipo',nicho:'nicho',plat:'plat',cpc:'cpc',vol:'vol',ordem:'ord'};
let ctx=null,salvando=false;
export const lerBuscas=()=>{const b=load(K,[]);return Array.isArray(b)?b.filter(x=>x&&x.nome&&x.r):[]};

// filtros que estao na tela agora
export function estadoAtual(){
  const r={},v=id=>$(id).value;
  if(v('q').trim())r.q=v('q').trim();
  if(S.filtro&&S.filtro!=='all')r.selo=S.filtro;
  if(v('paisf'))r.pais=v('paisf');
  if(v('tipof'))r.tipo=v('tipof');
  if(S.nicho)r.nicho=S.nicho;
  if(v('plat'))r.plat=v('plat');
  if(+v('cpcf'))r.cpc=+v('cpcf');
  if(+v('volf'))r.vol=+v('volf');
  if(v('ord')&&v('ord')!=='op')r.ordem=v('ord');
  if(nAv())r.av={...S.av};
  return r;
}
const vazio=r=>!Object.keys(r).length;
export const nomeSugerido=r=>{const{q,...f}=r;const p=partesFiltro(f);if(q)p.unshift(`“${q}”`);return(p.join(' · ')||'Minha busca').slice(0,60)};

export function linkDe(r){
  const u=new URL(location.href);u.search='';u.hash=S.demo?'demo':'';
  if(S.demo)u.searchParams.set('demo','');
  for(const[k,p]of Object.entries(PARAMS))if(r[k]!=null&&r[k]!=='')u.searchParams.set(p,String(r[k]));
  if(r.av&&Object.keys(r.av).length)u.searchParams.set('av',avTexto(r.av));
  return u.toString().replace('demo=&','demo&').replace(/demo=(#|$)/,'demo$1');
}
// filtros que vieram no endereco (link compartilhado); tira do endereco depois de ler
export function lerDoLink(){
  const sp=new URLSearchParams(location.search),r={};
  for(const[k,p]of Object.entries(PARAMS)){const v=sp.get(p);if(v!=null&&v!=='')r[k]=k==='cpc'||k==='vol'?+v:v}
  const av=avDeTexto(sp.get('av'));if(Object.keys(av).length)r.av=av;
  if(vazio(r))return null;
  try{const u=new URL(location.href);[...Object.values(PARAMS),'av'].forEach(p=>u.searchParams.delete(p));history.replaceState(history.state,'',u.pathname+u.search.replace('demo=','demo')+u.hash)}catch(e){}
  return r;
}

export function renderBuscas(){
  const box=$('buscas');if(!box)return;
  const B=lerBuscas();
  if(!B.length&&!salvando){box.hidden=true;box.innerHTML='';return}
  box.hidden=false;
  const form=salvando?`<form class="bsave" id="bForm"><input id="bNome" maxlength="60" aria-label="Nome da busca" value="${esc(nomeSugerido(estadoAtual()))}"><button type="submit" class="lbtn ok">Salvar</button><button type="button" class="lbtn" data-bx="cancelar">Cancelar</button></form>`:'';
  box.innerHTML=`<span class="blab">Minhas buscas</span>${B.map((b,i)=>`<span class="bch"><button type="button" data-bi="${i}" title="${esc(partesFiltro({...b.r,resto:b.r.q}).join(' · '))}">${esc(b.nome)}</button><button type="button" class="bdel" data-bd="${i}" aria-label="Apagar a busca ${esc(b.nome)}">×</button></span>`).join('')}${form}`;
  if(salvando){const i=$('bNome');i.focus();i.select()}
}

export function ligarVisoes(c){
  ctx=c;
  $('salvarBusca').addEventListener('click',()=>{
    if(vazio(estadoAtual())){toast('Escolhe algum filtro (ou busca) antes de salvar.');return}
    if(lerBuscas().length>=MAX){toast(`Dá pra guardar até ${MAX} buscas. Apaga uma primeiro.`);return}
    salvando=true;renderBuscas();
  });
  $('linkBusca').addEventListener('click',()=>{
    const r=estadoAtual();copiar(linkDe(r));
    if(!S.demo)setTimeout(()=>toast(vazio(r)?'Link copiado. Quem abrir precisa estar logado.':'Link desta lista copiado. Quem abrir precisa estar logado.'),900);
  });
  const box=$('buscas');
  box.addEventListener('submit',e=>{
    e.preventDefault();const nome=$('bNome').value.trim().slice(0,60)||nomeSugerido(estadoAtual());
    const B=lerBuscas().filter(b=>b.nome!==nome);B.push({nome,r:estadoAtual()});save(K,B.slice(-MAX));
    salvando=false;renderBuscas();toast(`Busca “${nome}” guardada.`);
  });
  box.addEventListener('click',e=>{
    if(e.target.closest('[data-bx]')){salvando=false;renderBuscas();return}
    const d=e.target.closest('[data-bd]');if(d){const B=lerBuscas();const[x]=B.splice(+d.dataset.bd,1);save(K,B);renderBuscas();if(x)toast(`Busca “${x.nome}” apagada.`);return}
    const a=e.target.closest('[data-bi]');if(a){const b=lerBuscas()[+a.dataset.bi];if(b)ctx.aplicar(b.r,`Busca “${b.nome}”`)}
  });
  box.addEventListener('keydown',e=>{if(e.key==='Escape'&&salvando){salvando=false;renderBuscas()}});
  renderBuscas();
}
