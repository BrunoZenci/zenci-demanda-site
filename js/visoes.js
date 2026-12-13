// Minhas buscas: guarda combinações de filtro com nome (na conta, tabela buscas_salvas; sem ela, neste navegador)
// e gera link da lista filtrada
// pra mandar pro sócio ou guardar nos favoritos do navegador (quem abre precisa estar logado).
// Alerta de busca salva (como os "saved searches" com aviso dos espiões gringos): cada busca guarda uma foto
// dos produtos que batiam nela; depois da coleta seguinte, o que entrou aparece como "+N" no botão da busca.
import {S} from './state.js';
import {$,esc,load,save,toast,copiar,fmtData,pl} from './util.js';
import {partesFiltro} from './busca.js?v=10';
import {nAv,avTexto,avDeTexto} from './avancado.js';
import {chaveColeta} from './mudou.js?v=7';

const K='zs_buscas',MAX=12;
const PARAMS={q:'q',selo:'f',pais:'pais',tipo:'tipo',nicho:'nicho',plat:'plat',cpc:'cpc',vol:'vol',ordem:'ord'};
let ctx=null,salvando=false,aviso=null;
export const lerBuscas=()=>{const b=load(K,[]);return Array.isArray(b)?b.filter(x=>x&&x.nome&&x.r):[]};

/* ---------- conta: as buscas vão junto pra outro aparelho e pro resumo por e-mail (v16) ---------- */
// KS = nomes que estavam na conta na última vez: o que sumiu de lá foi apagado em outro aparelho
const KS='zs_buscas_conta';
let naConta=false;
const linhaConta=b=>({nome:b.nome,filtros:b.r,em:new Date(b.em||Date.now()).toISOString()});
export async function sincronizarBuscas(){
  if(!S.sb||S.demo)return;
  let data,error;
  try{({data,error}=await S.sb.from('buscas_salvas').select('nome,filtros,em'))}catch(e){return}
  if(error)return;   // sem a tabela: ficam só neste navegador
  naConta=true;
  // conta vazia de repente (e tinha busca aqui que já estava lá) é mais provável falha do que "apagou tudo
  // no outro aparelho": nesse caso nada sai daqui, tudo sobe de novo
  const remoto=new Map((data||[]).map(r=>[r.nome,r])),antes=new Set(remoto.size?load(KS,[]):[]),out=[],subir=[];
  for(const b of lerBuscas()){
    const r=remoto.get(b.nome);
    if(r){
      const tr=Date.parse(r.em)||0;
      // filtro mudado em outro aparelho: vale o de lá (a foto do aviso é refeita sem aviso)
      if((b.em||0)<tr&&JSON.stringify(r.filtros||{})!==JSON.stringify(b.r)){b.r=r.filtros||{};delete b.f;delete b.fd}
      b.em=Math.max(b.em||0,tr);out.push(b);remoto.delete(b.nome);
    }else if(!antes.has(b.nome)){out.push(b);subir.push(b)}   // só este navegador tinha: vai pra conta
  }
  for(const r of remoto.values())if(r.filtros)out.push({nome:r.nome,r:r.filtros,em:Date.parse(r.em)||0});   // veio de outro aparelho
  save(K,out.slice(-MAX));
  let subiu=!subir.length;
  if(subir.length)try{const{error}=await S.sb.from('buscas_salvas').upsert(subir.map(linhaConta),{onConflict:'email,nome'});subiu=!error}catch(e){}
  // só conta como "está na conta" o que o banco confirmou (senão uma falha de envio viraria "apagada lá")
  const la=new Set([...remoto.keys(),...(data||[]).map(r=>r.nome),...(subiu?subir.map(b=>b.nome):[])]);
  save(KS,lerBuscas().map(b=>b.nome).filter(n=>la.has(n)));
  renderBuscas();
}
async function subirBusca(b){
  if(!naConta)return;
  try{const{error}=await S.sb.from('buscas_salvas').upsert(linhaConta(b),{onConflict:'email,nome'});if(!error)save(KS,[...new Set([...load(KS,[]),b.nome])])}catch(e){}
}
async function apagarBusca(nome){
  if(!naConta)return;
  try{const{error}=await S.sb.from('buscas_salvas').delete().eq('nome',nome);if(!error)save(KS,load(KS,[]).filter(n=>n!==nome))}catch(e){}
}

/* ---------- alerta: o que entrou na busca desde a coleta vista ---------- */
// pilulas pessoais (minha lista, testes, mudou, ainda nao vi, anunciante) mudam sem coleta nova: sem aviso
const avisavel=b=>!/^(fav|testes|nv|mud|dom:)/.test(String(b.r.selo||''));
// a regua e os paises de afiliado mudam o selo: com regua diferente da foto, a foto e refeita sem aviso
const regua=()=>JSON.stringify([S.th.g,S.th.y,S.th.n,S.th.m,[...S.noise].sort()]);
const pronto=()=>!!(ctx&&ctx.produtos&&S.ultima&&Object.keys(S.products).length);
let memo=new Map(),memoSig='';
function produtos(r){
  const sig=S.ultima+'|'+regua()+'|'+Object.keys(S.products).length;
  if(sig!==memoSig){memo.clear();memoSig=sig}
  const k=JSON.stringify(r);if(!memo.has(k))memo.set(k,ctx.produtos(r));
  return memo.get(k);
}
// a demonstracao (produtos ficticios) guarda a foto dela em outro lugar: nao mistura com a do painel de verdade
const KF=()=>S.demo?'fd':'f';
const foto=b=>({c:chaveColeta(S.ultima),g:regua(),n:produtos(b.r)});
const fotoServe=f=>!!f&&f.g===regua();
// quem entrou na busca desde a foto (so quando a foto e de uma coleta anterior)
function novosDe(b){
  const f=b[KF()];
  if(!pronto()||!avisavel(b)||!fotoServe(f)||f.c===chaveColeta(S.ultima))return[];
  const antes=new Set(f.n||[]);return produtos(b.r).filter(n=>!antes.has(n));
}
// busca sem foto (salva antes do alerta existir) ou com regua diferente: tira a foto agora, sem aviso
function conferirFotos(){
  if(!pronto())return;
  const B=lerBuscas();let mudou=false;
  for(const b of B)if(avisavel(b)&&!fotoServe(b[KF()])){b[KF()]=foto(b);mudou=true}
  if(mudou)save(K,B);
}
// uma vez por coleta: avisa no canto se alguma busca salva ganhou produto
function avisarUmaVez(){
  if(!pronto()||S.demo)return;
  const c=chaveColeta(S.ultima);if(load('zs_buscas_av','')===c)return;
  const N=lerBuscas().map(b=>[b.nome,novosDe(b).length]).filter(x=>x[1]);
  save('zs_buscas_av',c);
  if(N.length)setTimeout(()=>toast(`🔔 ${N.length===1?`Tua busca “${N[0][0]}” ganhou ${N[0][1]} ${pl(N[0][1],'produto')}`:`${N.length} buscas tuas ganharam produto`} nesta coleta. Toca no +${N.length===1?N[0][1]:'N'} em Minhas buscas.`),1800);
}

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
  conferirFotos();
  const B=lerBuscas();
  if(!B.length&&!salvando){box.hidden=true;box.innerHTML='';return}
  box.hidden=false;
  const form=salvando?`<form class="bsave" id="bForm"><input id="bNome" maxlength="60" aria-label="Nome da busca" value="${esc(nomeSugerido(estadoAtual()))}"><button type="submit" class="lbtn ok">Salvar</button><button type="button" class="lbtn" data-bx="cancelar">Cancelar</button></form>`:'';
  const chip=(b,i)=>{const nv=novosDe(b).length,dica=partesFiltro({...b.r,resto:b.r.q}).join(' · ');
    return`<span class="bch${nv?' tem':''}"><button type="button" data-bi="${i}" title="${esc(nv?`${nv} ${pl(nv,'produto entrou','produtos entraram')} nessa busca desde a coleta de ${fmtData(b[KF()].c)}${dica?` · ${dica}`:''}`:dica)}">${esc(b.nome)}${nv?` <b class="bnv" aria-label="${nv} ${pl(nv,'novo','novos')}">+${nv}</b>`:''}</button><button type="button" class="bdel" data-bd="${i}" aria-label="Apagar a busca ${esc(b.nome)}">×</button></span>`};
  const av=aviso?`<div class="bavi" role="status"><span>🔔 ${aviso.novos.length===1?'Entrou':'Entraram'} em <b>${esc(aviso.nome)}</b> desde a coleta de ${esc(fmtData(aviso.c))}:</span>${aviso.novos.slice(0,8).map(n=>`<button type="button" class="kbtn" data-p="${esc(n)}">${esc(n)}</button>`).join('')}${aviso.novos.length>8?`<em>+${aviso.novos.length-8}</em>`:''}<button type="button" class="bdel" data-bavx aria-label="Fechar o aviso">×</button></div>`:'';
  box.innerHTML=`<span class="blab">Minhas buscas</span>${B.map(chip).join('')}${form}${av}`;
  if(salvando){const i=$('bNome');i.focus();i.select()}
  avisarUmaVez();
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
    const r=estadoAtual(),B=lerBuscas().filter(b=>b.nome!==nome),nova={nome,r,em:Date.now()};
    if(pronto()&&avisavel(nova))nova[KF()]=foto(nova);   // foto de agora: o aviso conta o que entrar daqui pra frente
    B.push(nova);save(K,B.slice(-MAX));subirBusca(nova);
    salvando=false;renderBuscas();toast(`Busca “${nome}” guardada.`);
  });
  box.addEventListener('click',e=>{
    if(e.target.closest('[data-bx]')){salvando=false;renderBuscas();return}
    if(e.target.closest('[data-bavx]')){aviso=null;renderBuscas();return}
    const p=e.target.closest('[data-p]');if(p){if(ctx.abrir)ctx.abrir(p.dataset.p);return}
    const d=e.target.closest('[data-bd]');if(d){const B=lerBuscas();const[x]=B.splice(+d.dataset.bd,1);save(K,B);if(x)apagarBusca(x.nome);if(x&&aviso&&aviso.nome===x.nome)aviso=null;renderBuscas();if(x)toast(`Busca “${x.nome}” apagada.`);return}
    const a=e.target.closest('[data-bi]');
    if(a){
      const B=lerBuscas(),b=B[+a.dataset.bi];if(!b)return;
      // abriu a busca: mostra quem entrou e atualiza a foto (o +N some)
      const nv=novosDe(b);
      aviso=nv.length?{nome:b.nome,c:b[KF()].c,novos:nv}:aviso&&aviso.nome===b.nome?null:aviso;
      if(pronto()&&avisavel(b)){b[KF()]=foto(b);save(K,B)}
      ctx.aplicar(b.r,`Busca “${b.nome}”`);renderBuscas();
    }
  });
  box.addEventListener('keydown',e=>{if(e.key==='Escape'&&salvando){salvando=false;renderBuscas()}});
  renderBuscas();
}
