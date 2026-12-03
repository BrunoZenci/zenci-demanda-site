// Ponto de entrada: liga os eventos da tela e orquestra a renderizacao.
import {S} from './state.js';
import {$,esc,fmt,pl,cname,fmtData,load,save,toast,copiar} from './util.js';
import {stats,ofertas,isEPC,isGrav,ads} from './stats.js';
import {linhas,renderPodio,renderHighs,renderLista} from './views/lista.js';
import {abrir,fechar,favBtn,extras} from './views/dossie.js';
import {carregarDados,favSave,salvarFav,pedir,sessaoInvalida} from './api.js';
import {iniciarAuth} from './auth.js';
import {iniciarPlanos} from './planos.js';

/* ---------- renderizacao ---------- */
function renderTudo(){
  const L=linhas();
  const plats=[...new Set(L.flatMap(x=>[x.m.plataforma,...ofertas(x.m).map(o=>o.plataforma)]).filter(Boolean))].sort();
  const cur=$('plat').value;
  $('plat').innerHTML=`<option value="">Todas as plataformas</option>`+plats.map(p=>`<option${p===cur?' selected':''}>${esc(p)}</option>`).join('');
  const medidos=L.filter(x=>x.s.tot).length;
  $('greetS').textContent=L.length?`${fmt(L.length)} produtos no radar${medidos?` · ${fmt(medidos)} já medidos`:''}${S.ultima?` · última coleta ${fmtData(S.ultima)}`:''}`:'';
  const top=L.filter(x=>x.m.trending).sort((a,b)=>b.m.trending-a.m.trending).slice(0,3);
  $('hint').innerHTML=top.length?`Tenta: ${top.map(x=>`<button type="button" data-try="${esc(x.n)}">${esc(x.n)}</button>`).join('')}`:'';
  renderPodio(L);renderHighs(L);renderLista();
  if(S.aberto)abrir(S.aberto);
  save('zs_noise',[...S.noise]);save('zs_th',S.th);
}

async function togFav(n){
  const on=!S.fav.has(n);on?S.fav.add(n):S.fav.delete(n);favSave();if(S.aberto===n)favBtn(n);renderLista();
  toast(on?`★ ${n} favoritado! Tá na sua Minha lista.`:`${n} saiu da Minha lista.`);
  if(await salvarFav(n,on))return;
  on?S.fav.delete(n):S.fav.add(n);favSave();if(S.aberto===n)favBtn(n);renderLista();toast('Não deu pra salvar agora. Tenta de novo.');
}

function baixar(){
  const R=S.listaAtual;if(!R.length)return toast('Nada pra baixar com esse filtro.');
  const q=v=>{const t=String(v??'');return /[;"\n\r]/.test(t)?'"'+t.replace(/"/g,'""')+'"':t};
  // planilha abre formula se a celula comeca com = + - @ : neutraliza texto vindo da base
  const txt=v=>{const t=String(v??'');return /^[=+\-@\t\r]/.test(t)?"'"+t:t};
  const num=v=>v==null||v===''?'':String(v).replace('.',',');
  const head=['Produto','Plataforma','Veredito','Buscas de comprador/mês','% busca de afiliado','Melhor país','Buscas por anunciante','Anunciantes (Tier 1)','EPC (US$)','Gravity','Trending','Nome confuso','Na minha lista'];
  const rows=R.map(x=>[txt(x.n),txt(x.m.plataforma),x.v[1],x.s.clean||'',x.s.tot?Math.round(x.s.pct):'',x.s.best?cname(x.s.best.cc):'',x.s.best?Math.round(x.s.best.per):'',ads(x.n)??'',isEPC(x.m)?num(x.m.sinal_venda):'',isGrav(x.m)?num(x.m.sinal_venda):'',num(x.m.trending),x.m.nome_confuso?'sim':'',S.fav.has(x.n)?'sim':'']);
  const csv='﻿'+[head,...rows].map(r=>r.map(q).join(';')).join('\r\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
  a.download=`zenspy-${new Date().toISOString().slice(0,10)}.csv`;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500);
  toast(`${R.length} ${pl(R.length,'produto')} na planilha.`);
}

/* ---------- eventos ---------- */
const reset=fn=>()=>{S.limite=24;fn()};
const guia=()=>$('guia');
const abreGuia=()=>{const d=guia();d.showModal?d.showModal():d.setAttribute('open','')};
const fechaGuia=()=>{const d=guia();d.close?d.close():d.removeAttribute('open');save('zs_guia',1)};
const abrirComFoco=n=>{abrir(n);$('fechar').focus()};
const abreDe=e=>{const c=e.target.closest('[data-p]');if(c)abrirComFoco(c.dataset.p)};

function ligarEventos(){
  $('q').addEventListener('input',reset(renderLista));
  $('busca').addEventListener('submit',e=>{e.preventDefault();S.limite=24;renderLista();document.querySelector('.list').scrollIntoView({behavior:'smooth'})});
  $('hint').addEventListener('click',e=>{const b=e.target.closest('[data-try]');if(b){$('q').value=b.dataset.try;renderLista();abrirComFoco(b.dataset.try)}});
  $('pills').addEventListener('click',e=>{const b=e.target.closest('[data-f]');if(b){S.filtro=b.dataset.f;S.limite=24;renderLista()}});
  $('plat').addEventListener('change',reset(renderLista));$('volf').addEventListener('change',reset(renderLista));$('cpcf').addEventListener('change',reset(renderLista));
  $('paisf').value=load('zs_pais','');$('paisf').addEventListener('change',()=>{save('zs_pais',$('paisf').value);reset(renderLista)()});
  $('tipof').value=load('zs_tipo','');$('tipof').addEventListener('change',()=>{S.limite=24;save('zs_tipo',$('tipof').value);renderTudo()});
  $('ord').addEventListener('change',renderLista);
  $('mais').addEventListener('click',()=>{S.limite+=24;renderLista()});
  $('grid').addEventListener('click',e=>{if(e.target.closest('#pedir'))return pedir();const f=e.target.closest('[data-fav]');if(f){e.stopPropagation();togFav(f.dataset.fav);return}abreDe(e)});
  $('grid').addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('.card,.lrow')){e.preventDefault();abrirComFoco(e.target.dataset.p)}});
  $('highs').addEventListener('click',abreDe);$('podio').addEventListener('click',abreDe);
  $('fechar').addEventListener('click',fechar);$('scrim').addEventListener('click',fechar);
  $('dFav').addEventListener('click',()=>S.aberto&&togFav(S.aberto));
  document.querySelector('.vtog').addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(!b)return;S.vista=b.dataset.v;save('zs_vista',S.vista);renderLista()});
  $('guiaBtn').addEventListener('click',abreGuia);$('guiaX').addEventListener('click',fechaGuia);$('guiaOk').addEventListener('click',fechaGuia);
  guia().addEventListener('close',()=>save('zs_guia',1));
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&S.aberto)fechar()});
  // copiar e trocar formato das palavras-chave (botoes gerados dentro do dossie)
  document.addEventListener('click',e=>{
    const c=e.target.closest('[data-cp]');if(c){copiar(c.dataset.cp);return}
    const f=e.target.closest('[data-kf]');if(f&&S.aberto){S.fmtKw=f.dataset.kf;extras(S.aberto,stats(S.products[S.aberto]))}
  });
  $('dCtry').addEventListener('click',e=>{const b=e.target.closest('[data-cc]');if(!b)return;const cc=b.dataset.cc;S.noise.has(cc)?S.noise.delete(cc):S.noise.add(cc);renderTudo()});
  const ids={tGreen:S.th.g,tYellow:S.th.y,tNoise:S.th.n,tMin:S.th.m};
  Object.keys(ids).forEach(id=>{$(id).value=ids[id];$(id).addEventListener('input',()=>{S.th={g:+$('tGreen').value||1000,y:+$('tYellow').value||300,n:+$('tNoise').value||30,m:+$('tMin').value||300};renderTudo()})});
  ligarTema();
}
function ligarTema(){
  const ui=()=>{const c=document.documentElement.dataset.tema==='claro';$('temaBtn').textContent=c?'☾':'☀';$('temaBtn').setAttribute('aria-label',c?'Mudar para o modo escuro':'Mudar para o modo claro')};ui();
  $('temaBtn').addEventListener('click',()=>{const c=document.documentElement.dataset.tema!=='claro';if(c)document.documentElement.dataset.tema='claro';else delete document.documentElement.dataset.tema;try{localStorage.setItem('zs_tema',c?'claro':'escuro')}catch(e){}ui()});
}

/* ---------- partida ---------- */
async function carregar(){
  try{
    await carregarDados();
    renderTudo();
    if(!load('zs_guia',0))setTimeout(abreGuia,700);
  }catch(e){console.error(e);if(await sessaoInvalida(e))return;$('greetT').textContent='Deu ruim ao carregar.';$('greetS').textContent='Atualiza a página daqui a pouco.'}
}

ligarEventos();
iniciarPlanos();
if(location.hash==='#demo'){
  S.demo=true;S.fav=new Set(load('zs_fav',[]));
  document.body.classList.remove('locked');$('demoBar').hidden=false;$('who').textContent='demonstração';
  $('sair').addEventListener('click',()=>{location.hash='';location.reload()});
  import('./demo.js').then(m=>{m.carregarDemo();renderTudo()});
}else iniciarAuth(carregar);
