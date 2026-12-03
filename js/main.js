// Ponto de entrada: liga os eventos da tela e orquestra a renderizacao.
import {S} from './state.js';
import {$,esc,fmt,pl,cname,fmtData,load,save,toast,copiar} from './util.js';
import {stats,ofertas,isEPC,isGrav,ads,cpcRef,tend3m} from './stats.js';
import {linhas,renderPodio,renderHighs,renderLista} from './views/lista.js';
import {abrir,fechar,favBtn,extras,contaCalc,trocarApelido,hoplink} from './views/dossie.js';
import {NICHOS,nichoDe,rotuloNicho} from './nicho.js';
import {carregarDados,favSave,salvarFav,pedir,sessaoInvalida} from './api.js';
import {iniciarAuth} from './auth.js';
import {iniciarPlanos} from './planos.js';

/* ---------- renderizacao ---------- */
// opcoes do filtro de nicho com a contagem do tipo escolhido (o nicho atual some se ficar vazio)
function opcoesNicho(){
  const tp=$('tipof').value,cnt={};
  for(const n of Object.keys(S.products)){const m=S.meta[n]||{};if(tp&&(m.tipo||'nutra')!==tp)continue;const k=nichoDe(n,m);cnt[k]=(cnt[k]||0)+1}
  const ks=[...NICHOS.map(([k])=>k).filter(k=>cnt[k]).sort((a,b)=>cnt[b]-cnt[a]),...['ecom','outros'].filter(k=>cnt[k])];
  if(S.nicho&&!ks.includes(S.nicho))S.nicho='';
  $('nichof').innerHTML=`<option value="">Todos os nichos</option>`+ks.map(k=>`<option value="${k}">${esc(rotuloNicho(k))} · ${fmt(cnt[k])}</option>`).join('');
  $('nichof').value=S.nicho;
}
function renderTudo(){
  opcoesNicho();
  // ordenar por "procura escalando" so quando o banco ja tem a procura mes a mes
  const ot=$('ord').querySelector('option[value=tend]');if(ot&&!S.temMensal){if($('ord').value==='tend')$('ord').value='op';ot.remove()}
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
  const cc=$('paisf').value;
  const head=['Produto','Plataforma','Nicho','Veredito','Buscas de comprador/mês','% busca de afiliado','Melhor país','Buscas por anunciante','Anunciantes (Tier 1)','CPC (US$)','País do CPC','Comissão (US$)','Procura 3 meses','Procura 3 meses (%)','EPC (US$)','Gravity','Trending','Nome confuso','Novo na semana','Na minha lista'];
  const rows=R.map(x=>{const c=cpcRef(S.products[x.n],cc);const t=tend3m(x.m);return[txt(x.n),txt(x.m.plataforma),rotuloNicho(nichoDe(x.n,x.m)),x.v[1],x.s.clean||'',x.s.tot?Math.round(x.s.pct):'',x.s.best?cname(x.s.best.cc):'',x.s.best?Math.round(x.s.best.per):'',ads(x.n)??'',c?num(c.cpc):'',c?cname(c.cc):'',x.m.payout?num(Math.round(x.m.payout)):'',t?t.rot:'',t&&t.pct!=null?Math.round(t.pct):'',isEPC(x.m)?num(x.m.sinal_venda):'',isGrav(x.m)?num(x.m.sinal_venda):'',num(x.m.trending),x.m.nome_confuso?'sim':'',S.novos.has(x.n)?'sim':'',S.fav.has(x.n)?'sim':'']});
  const csv='﻿'+[head,...rows].map(r=>r.map(q).join(';')).join('\r\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
  a.download=`zenspy-${new Date().toISOString().slice(0,10)}.csv`;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500);
  toast(`${R.length} ${pl(R.length,'produto')} na planilha.`);
}

/* ---------- produto aberto no historico ----------
   O "voltar" do celular fecha o produto em vez de sair do site, e o endereco (?p=Nome) reabre o mesmo produto. */
const urlCom=n=>{const u=new URL(location.href);if(n)u.searchParams.set('p',n);else u.searchParams.delete('p');return u.pathname+u.search+u.hash};
function abrirNav(n){
  if(!S.products[n])return;
  try{const st={zsP:n};history.state&&history.state.zsP?history.replaceState(st,'',urlCom(n)):history.pushState(st,'',urlCom(n))}catch(e){}
  abrir(n);
}
function fecharNav(){
  if(history.state&&history.state.zsP){history.back();return}   // o popstate fecha
  fechar();try{history.replaceState(null,'',urlCom(null))}catch(e){}
}
window.addEventListener('popstate',e=>{const n=e.state&&e.state.zsP;if(n&&S.products[n])abrir(n);else if(S.aberto)fechar()});
function abrirDoEndereco(){
  const n=new URLSearchParams(location.search).get('p');
  if(!n||!S.products[n]){if(n)try{history.replaceState(null,'',urlCom(null))}catch(e){}return}
  try{history.replaceState(null,'',urlCom(null));history.pushState({zsP:n},'',urlCom(n))}catch(e){}
  abrir(n);
}

/* ---------- eventos ---------- */
const reset=fn=>()=>{S.limite=24;fn()};
const guia=()=>$('guia');
const abreGuia=()=>{const d=guia();d.showModal?d.showModal():d.setAttribute('open','')};
const fechaGuia=()=>{const d=guia();d.close?d.close():d.removeAttribute('open');save('zs_guia',1)};
const abrirComFoco=n=>{abrirNav(n);$('fechar').focus()};
const abreDe=e=>{const c=e.target.closest('[data-p]');if(c)abrirComFoco(c.dataset.p)};

function ligarEventos(){
  $('q').addEventListener('input',reset(renderLista));
  $('busca').addEventListener('submit',e=>{e.preventDefault();S.limite=24;renderLista();document.querySelector('.list').scrollIntoView({behavior:'smooth'})});
  $('hint').addEventListener('click',e=>{const b=e.target.closest('[data-try]');if(b){$('q').value=b.dataset.try;renderLista();abrirComFoco(b.dataset.try)}});
  $('pills').addEventListener('click',e=>{const b=e.target.closest('[data-f]');if(b){S.filtro=b.dataset.f;S.limite=24;renderLista()}});
  $('plat').addEventListener('change',reset(renderLista));$('volf').addEventListener('change',reset(renderLista));$('cpcf').addEventListener('change',reset(renderLista));
  $('paisf').value=load('zs_pais','');$('paisf').addEventListener('change',()=>{save('zs_pais',$('paisf').value);reset(renderLista)()});
  $('tipof').value=load('zs_tipo','');$('tipof').addEventListener('change',()=>{S.limite=24;save('zs_tipo',$('tipof').value);renderTudo()});
  $('nichof').addEventListener('change',()=>{S.nicho=$('nichof').value;save('zs_nicho',S.nicho);S.limite=24;renderTudo()});
  $('baixar').addEventListener('click',baixar);
  $('dConta').addEventListener('input',contaCalc);
  $('dOfertas').addEventListener('input',e=>{if(e.target.matches('.cbnick'))trocarApelido(e.target.value)});
  $('dOfertas').addEventListener('click',e=>{const b=e.target.closest('[data-hopcp]');if(b)copiar(hoplink(b.dataset.hopcp))});
  $('ord').addEventListener('change',renderLista);
  $('mais').addEventListener('click',()=>{S.limite+=24;renderLista()});
  $('grid').addEventListener('click',e=>{if(e.target.closest('#pedir'))return pedir();const f=e.target.closest('[data-fav]');if(f){e.stopPropagation();togFav(f.dataset.fav);return}abreDe(e)});
  $('grid').addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('.card,.lrow')){e.preventDefault();abrirComFoco(e.target.dataset.p)}});
  $('highs').addEventListener('click',abreDe);$('podio').addEventListener('click',abreDe);
  $('fechar').addEventListener('click',fecharNav);$('scrim').addEventListener('click',fecharNav);
  $('dFav').addEventListener('click',()=>S.aberto&&togFav(S.aberto));
  document.querySelector('.vtog').addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(!b)return;S.vista=b.dataset.v;save('zs_vista',S.vista);renderLista()});
  $('guiaBtn').addEventListener('click',abreGuia);$('guiaX').addEventListener('click',fechaGuia);$('guiaOk').addEventListener('click',fechaGuia);
  guia().addEventListener('close',()=>save('zs_guia',1));
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&S.aberto)fecharNav()});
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
    renderTudo();abrirDoEndereco();
    if(!load('zs_guia',0))setTimeout(abreGuia,700);
  }catch(e){console.error(e);if(await sessaoInvalida(e))return;$('greetT').textContent='Deu ruim ao carregar.';$('greetS').textContent='Atualiza a página daqui a pouco.'}
}

ligarEventos();
iniciarPlanos();
if(location.hash==='#demo'){
  S.demo=true;S.fav=new Set(load('zs_fav',[]));
  document.body.classList.remove('locked');$('demoBar').hidden=false;$('who').textContent='demonstração';
  $('sair').addEventListener('click',()=>{location.hash='';location.reload()});
  import('./demo.js').then(m=>{m.carregarDemo();renderTudo();abrirDoEndereco()});
}else iniciarAuth(carregar);
