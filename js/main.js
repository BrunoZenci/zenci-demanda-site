// Ponto de entrada: liga os eventos da tela e orquestra a renderizacao.
import {S} from './state.js';
import {$,esc,fmt,fmtData,short,usd,pl,load,save,toast,copiar} from './util.js';
import {stats,ofertas} from './stats.js?v=14';
import {renderAgora,ligarAgora} from './agora.js?v=61';
import {linhas,renderPodio,renderHighs,renderLista,produtosDaBusca} from './views/lista.js?v=83';
import {abrir,fechar,favBtn,extras,contaCalc,trocarApelido,hoplink,vizinhos,renderProd} from './views/dossie.js?v=134';
import {ligarPiloto} from './piloto.js?v=86';
import {registrarRadar,calcMudou,renderMudou,fecharMudou,chaveColeta} from './mudou.js?v=7';
import {togCmp,cmpBtn,renderBarra,ligarComparar,abrirComparacao,cmpDoLink} from './comparar.js?v=7';
import {lerFrase,temFiltro,plataformas,ehNome,partesFiltro} from './busca.js?v=10';
import {ligarTestes,sincronizarTestes,carregarProvas} from './testes.js?v=2';
import {ligarMapa} from './mapa.js';
import {ligarVisoes,lerDoLink,renderBuscas,sincronizarBuscas} from './visoes.js?v=12';
import {sincronizarConta,reguaMudou,ligarResumo} from './conta.js';
import {favFoto,conferirFavs} from './favdesde.js';
import {ligarAv,renderAv,definirAv} from './avancado.js';
import {renderPanorama} from './panorama.js?v=15';
import {renderMundo,ligarMundo} from './mundo.js?v=10';
import {NICHOS,nichoDe,rotuloNicho} from './nicho.js';
import {carregarDados,buscarDados,favSave,salvarFav,pedir,sessaoInvalida} from './api.js?v=17';
import {iniciarAuth} from './auth.js?v=17';
import {iniciarPlanos} from './planos.js';
import {iniciarVitrine} from './vitrine.js';
import {iniciarRadio} from './radio.js';
import {iniciarEfeitos} from './efeitos.js';
import {registrarApp,convidarApp} from './app.js';
import {procuraFirme} from './firme.js';
import {atualizarSaturacao} from './saturacao.js?v=10';
import {atualizarProdutor} from './produtor.js?v=3';
import {iniciarPrimeiro,passoPrimeiro,reabrirPrimeiro} from './primeiro.js?v=2';
import {ligarTour,tourPrimeiraVez} from './tour.js?v=2';
import {ligarModo} from './modo.js?v=1';
import {ligarGlossario} from './glossario.js?v=1';
import {ligarMapaPiloto} from './pilmapa.js?v=1';
import {ligarPainelEnxuto,painelEnxuto} from './painelenx.js?v=1';
import {ligarMapaKit} from './kitmapa.js?v=1';
import {ligarTopoEnxuto,topoEnxuto} from './topoenx.js?v=1';
import {ligarCartoesEnxutos,cartoesEnxutos} from './cardenx.js?v=1';
import {ligarHeroEnxuto,heroEnxuto,verPrimeiroMesmo} from './heroenx.js?v=1';
import {ligarAdsEnxutos} from './adsmapa.js?v=1';
import {ligarOfertasEnxutas} from './ofenx.js?v=1';
import {ligarPilotoPassos} from './pilpasso.js?v=1';
import {ligarContinuar} from './continuar.js?v=2';
import {ligarPorqueEnxuto,porqueEnxuto} from './agenx.js?v=1';
import {ligarPrints} from './referencia.js?v=13';
import {ligarCasos,carregarCasos,casosVitrine} from './casos.js?v=1';
import {ligarIA,mostrarIA} from './ia.js?v=2';

/* ---------- renderizacao ---------- */
// a coleta roda toda segunda de manha (horario de Brasilia): "segunda, 7/12" ou "hoje"
// coleta na segunda e na quinta: "hoje" enquanto a de hoje não chegou, senão o próximo dia de coleta
// PULADAS: coletas agendadas que nao vao rodar (a mesma lista do PULAR_COLETAS do robo). Quinta 10/12/2026 saiu:
// todos os produtos foram contados em 08/12 e a proxima e a de segunda 14/12
const PULADAS=new Set(['2026-12-10']);
const isoDia=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const diaDeColeta=d=>(d.getDay()===1||d.getDay()===4)&&!PULADAS.has(isoDia(d));
function proxColeta(){
  const d=new Date(),hoje=isoDia(d);
  if(diaDeColeta(d)&&(!S.ultima||chaveColeta(S.ultima)<hoje))return'hoje';
  do d.setDate(d.getDate()+1);while(!diaDeColeta(d));
  return`${d.getDay()===1?'segunda':'quinta'}, ${d.getDate()}/${d.getMonth()+1}`;
}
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
  $('greetS').textContent=L.length?`${fmt(L.length)} produtos no radar${medidos?` · ${fmt(medidos)} já medidos`:''}${S.ultima?` · última coleta ${fmtData(S.ultima)}`:''}${S.demo?'':` · próxima ${proxColeta()}`}`:'';
  $('fraseBtn').hidden=!L.length;
  calcMudou(L);renderMudou();renderBarra();avisoSeguidos();
  renderAgora();renderPodio(L);renderHighs(L);renderPanorama(L,S.nicho?linhas(true):L);renderMundo(L);renderLista();renderBuscas();conferirFavs();
  // alerta de saturacao: busca as coletas dos produtos com selo bom e redesenha o Top 3 e a lista quando chegam
  atualizarSaturacao(linhas(true)).then(novo=>{if(novo){renderAgora();renderPodio(linhas());renderLista()}}).catch(e=>console.error(e));
  // monitor do produtor: paginas de vendas vigiadas (js/produtor.js); chip no card e paragrafo na ficha aberta
  atualizarProdutor(linhas(true)).then(novo=>{if(novo){renderAgora();renderLista();if(S.aberto)renderProd(S.aberto)}}).catch(e=>console.error(e));   // +N nas buscas salvas; foto dos favoritos sem foto
  // sugestoes embaixo da busca: procura firme e estavel, fora do Top 3 (firme.js).
  // Enquanto confere os nomes no banco (1a vez da coleta), a linha fica guardada: o Top 3 nao pula quando ela chega.
  const dica=$('hint');if(!dica.innerHTML)dica.classList.add('reserva');
  procuraFirme(L).then(top=>{if(top==null)return;dica.classList.remove('reserva');dica.innerHTML=top.length?`<span title="Procura de comprador alta e estável nos últimos 6 meses, com espaço pra anunciar">Procura firme:</span> ${top.map(x=>`<button type="button" data-try="${esc(x.n)}" title="~${fmt(Math.round(x.media))} buscas/mês nos últimos 6 meses">${esc(x.n)}</button>`).join('')}`:''}).catch(()=>{dica.classList.remove('reserva');dica.innerHTML=''});
  if(S.aberto)abrir(S.aberto);
  save('zs_noise',[...S.noise]);save('zs_th',S.th);reguaMudou();
}

async function togFav(n){
  const on=!S.fav.has(n);on?S.fav.add(n):S.fav.delete(n);favSave();favFoto(n,on);if(S.aberto===n){favBtn(n);renderProd(n)}renderLista();
  toast(on?`★ ${n} favoritado! Tá na sua Minha lista.`:`${n} saiu da Minha lista.`);
  if(await salvarFav(n,on))return;
  on?S.fav.delete(n):S.fav.add(n);favSave();favFoto(n,!on);if(S.aberto===n)favBtn(n);renderLista();toast('Não deu pra salvar agora. Tenta de novo.');
}

/* ---------- produto aberto no historico ----------
   O "voltar" do celular fecha o produto em vez de sair do site, e o endereco (?p=Nome) reabre o mesmo produto. */
const urlCom=n=>{const u=new URL(location.href);if(n)u.searchParams.set('p',n);else u.searchParams.delete('p');return u.pathname+u.search+u.hash};
S.vistos=new Set(load('zs_vistos',[]));   // produtos ja abertos (etiqueta "visto" no card)
function abrirNav(n){
  if(!S.products[n])return;
  save('zs_recentes',[n,...load('zs_recentes',[]).filter(x=>x!==n)].slice(0,8));   // "vistos por ultimo" da paleta
  if(!S.vistos.has(n)){S.vistos.add(n);save('zs_vistos',[...S.vistos].slice(-3000));
    try{document.querySelectorAll(`.card[data-p="${CSS.escape(n)}"] .cact`).forEach(c=>{if(!c.querySelector('.cvisto'))c.insertAdjacentHTML('beforeend','<span class="cvisto" title="Você já abriu esse produto">visto</span>')})}catch(e){}}
  try{const st={zsP:n};history.state&&history.state.zsP?history.replaceState(st,'',urlCom(n)):history.pushState(st,'',urlCom(n))}catch(e){}
  abrir(n);passoPrimeiro('abrir');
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
  abrir(n);passoPrimeiro('abrir');
}

/* ---------- eventos ---------- */
const NOVID='2026-12d';   // muda quando tiver novidade grande pra avisar quem ja usa
const reset=fn=>()=>{S.limite=24;fn()};
const guia=()=>$('guia');
const abreGuia=()=>{const d=guia();d.showModal?d.showModal():d.setAttribute('open','')};
const fechaGuia=()=>{const d=guia();d.close?d.close():d.removeAttribute('open');save('zs_guia',1)};
const abrirComFoco=n=>{abrirNav(n);$('fechar').focus()};
const abreDe=e=>{const c=e.target.closest('[data-p]');if(c)abrirComFoco(c.dataset.p)};
const irPraLista=()=>document.querySelector('.list').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
const suave=()=>matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth';
// rola o dossie aberto ate uma secao (espera ela ter conteudo: o kit chega depois das palavras-chave)
const irNoDossie=(id,t=0)=>setTimeout(()=>{const el=$(id),d=$('dossie');
  if(S.aberto&&el&&el.offsetHeight)d.scrollTo({top:el.getBoundingClientRect().top-d.getBoundingClientRect().top+d.scrollTop-$('dToc').offsetHeight-10,behavior:suave()});
  else if(t<40)irNoDossie(id,t+1)},120);
// primeiros passos: mostra onde guardar o produto aberto (estrela no topo do dossie)
const mostrarGuardar=()=>setTimeout(()=>{const b=$('dFav');if(!b)return;$('dossie').scrollTo({top:0,behavior:suave()});b.focus({preventScroll:true});
  b.classList.add('pulsa');setTimeout(()=>b.classList.remove('pulsa'),2600);toast('★ Favoritar guarda na Minha lista. Ou marca 🎯 Quero testar mais abaixo, na mesa de testes.')},350);

/* ---------- filtros escritos ("vale testar eua cpc ate 1") ---------- */
// valor que nao existe no select (CPC 1,50; 2 mil buscas): cria a opcao na hora
function porNoSelect(id,v,rot){const s=$(id),val=String(v);if(![...s.options].some(o=>o.value===val)){const o=document.createElement('option');o.value=val;o.textContent=rot;s.appendChild(o)}s.value=val}
// r: filtros (como os da busca escrita); rotulo: nome pra mostrar no aviso (busca guardada, link)
function aplicarFiltros(r,rotulo){
  $('q').value=r.q!=null?String(r.q):r.resto&&ehNome(r.resto)?r.resto:'';
  S.filtro=r.selo&&(r.selo!=='mud'||S.mudou.size)?r.selo:'all';
  $('paisf').value=r.pais||'';save('zs_pais',$('paisf').value);
  $('tipof').value=r.tipo||'';save('zs_tipo',$('tipof').value);
  S.nicho=r.nicho||'';save('zs_nicho',S.nicho);
  $('plat').value=r.plat||'';
  if(r.cpc!=null)porNoSelect('cpcf',r.cpc,`CPC até US$ ${usd(r.cpc)}`);else $('cpcf').value='0';
  if(r.vol!=null)porNoSelect('volf',r.vol,`${short(r.vol)}+ buscas/mês`);else $('volf').value='0';
  definirAv(r.av||{});renderAv();
  const o=$('ord');o.value=r.ordem&&o.querySelector(`option[value="${r.ordem}"]`)?r.ordem:'op';
  S.limite=24;renderTudo();entendi();irPraLista();
  const ps=partesFiltro({...r,resto:$('q').value});
  toast(rotulo?`${rotulo} aplicada${ps.length?': '+ps.join(' · '):''}`:ps.length?`Filtros: ${ps.join(' · ')}`:'Filtros limpos: mostrando tudo.');
}
// linha "Entendi:" embaixo da busca quando o texto vira filtro (so nicho a lista ja resolve sozinha)
function entendi(){
  const box=$('entendi'),q=$('q').value.trim();box._r=null;
  if(/\b(quero|vou|queria|gostaria de|preciso) (vender|anunciar|divulgar)\b|\bcampanha (de|pra|para)\b/i.test(q)){
    box.hidden=false;box.innerHTML=`<span>✨ Quer a campanha pronta?</span><i>${esc(q.slice(0,80))}</i><button type="button" id="entendiFrase">Montar da frase</button>`;return null}
  const r=q.length>=3?lerFrase(q,plataformas(),ehNome):null;
  const util=r&&temFiltro(r)&&(['pais','selo','ordem','tipo','plat','cpc','vol'].some(k=>r[k]!=null)||!!r.av);
  if(!util){box.hidden=true;box.innerHTML='';return null}
  if(r.resto&&!ehNome(r.resto))r.resto='';
  box._r=r;box.hidden=false;
  box.innerHTML=`<span>⚡ Entendi:</span>${partesFiltro(r).map(p=>`<i>${esc(p)}</i>`).join('')}<button type="button" id="entendiOk">Aplicar filtros</button>`;
  return r;
}
let paleta=null;
async function abrePaleta(inicial){
  if(!Object.keys(S.products).length)return;
  try{paleta=paleta||await import('./paleta.js?v=19')}catch(e){console.error(e);return}
  paleta.abrirPaleta({abrir:abrirComFoco,aplicar:aplicarFiltros,comparar:abrirComparacao,tema:()=>$('temaBtn').click(),guia:abreGuia,primeiro:()=>{verPrimeiroMesmo();reabrirPrimeiro()},
    vista:v=>{S.vista=v;save('zs_vista',v);renderLista();irPraLista()},pedir:t=>{$('q').value=t;pedir()},dominio:verDominio},inicial);
}

// lista so com os produtos que um anunciante (dominio) esta anunciando
// anunciantes seguidos (js/anunciante.js): só carrega quando o assinante segue alguém (ou na demonstração)
const anu=()=>import('./anunciante.js?v=12');
function avisoSeguidos(){if(S.demo||load('zs_seguindo',null))anu().then(m=>m.renderSeguidos()).catch(e=>console.error(e))}
function verDominio(d){
  if(S.aberto)fecharNav();
  S.filtro='dom:'+d;S.limite=24;renderLista();irPraLista();toast(`Produtos em que ${d} aparece anunciando.`);
}

function ligarEventos(){
  $('q').addEventListener('input',()=>{S.limite=24;renderLista();entendi()});
  $('busca').addEventListener('submit',e=>{e.preventDefault();
    const r=entendi();if(document.getElementById('entendiFrase')){abreFrase($('q').value.trim());return}
    if(r&&!ehNome($('q').value.trim())){aplicarFiltros(r);return}   // "vale testar eua" + Enter = filtros
    S.limite=24;renderLista();irPraLista()});
  // panorama: nicho, pais ou plataforma vira filtro (mantem o tipo; pais e plataforma mantem o nicho);
  // copy de referencia abre o produto direto no bloco da copy e das paginas (chega junto com os anuncios)
  const irPraRef=(t=0)=>setTimeout(()=>{const r=document.querySelector('#dossie.on #dAds .refbox, body.open #dAds .refbox');
    if(r)r.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});else if(t<40)irPraRef(t+1)},120);
  $('pano').addEventListener('click',e=>{
    const b=e.target.closest('[data-pn]');if(!b)return;
    const i=b.dataset.pn.indexOf(':'),k=b.dataset.pn.slice(0,i),v=b.dataset.pn.slice(i+1),tipo=$('tipof').value||undefined;
    if(k==='nicho')aplicarFiltros({nicho:v,tipo,ordem:S.temMensal?'tend':undefined});
    else if(k==='pais')aplicarFiltros({pais:v,selo:'g',tipo,nicho:S.nicho||undefined});
    else if(k==='plat')aplicarFiltros({plat:v,selo:'g',tipo,nicho:S.nicho||undefined});
    else if(k==='ref'&&S.products[v]){abrirComFoco(v);irPraRef()}
  });
  // mapa da procura no mundo: tocar num país Tier 1 filtra a lista pelos produtos com espaço lá
  ligarMundo({pais:cc=>aplicarFiltros({pais:cc,selo:'g',tipo:$('tipof').value||undefined,nicho:S.nicho||undefined})});
  $('entendi').addEventListener('click',e=>{if(e.target.closest('#entendiOk')&&$('entendi')._r)aplicarFiltros($('entendi')._r)});
  $('palBtn').addEventListener('click',()=>abrePaleta($('q').value.trim()));
  $('palBtn').textContent=/Mac|iPhone|iPad/.test(navigator.platform||navigator.userAgent)?'⌘K':'Ctrl K';
  // Ctrl/⌘+K abre a paleta de qualquer lugar; "/" vai pra busca
  document.addEventListener('keydown',e=>{
    if(document.body.classList.contains('locked'))return;
    if((e.ctrlKey||e.metaKey)&&!e.altKey&&!e.shiftKey&&(e.key==='k'||e.key==='K')){e.preventDefault();abrePaleta('');return}
    const a=document.activeElement;
    const livre=!e.ctrlKey&&!e.metaKey&&!e.altKey&&!(a&&(/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)||a.isContentEditable))&&!document.querySelector('dialog[open]');
    if(e.key==='/'&&livre&&!S.aberto){e.preventDefault();$('q').focus()}
    else if(e.key==='?'&&livre){e.preventDefault();abreGuia()}
  });
  $('hint').addEventListener('click',e=>{const b=e.target.closest('[data-try]');if(b){$('q').value=b.dataset.try;renderLista();abrirComFoco(b.dataset.try)}});
  $('pills').addEventListener('click',e=>{const b=e.target.closest('[data-f]');if(b){S.filtro=b.dataset.f;S.limite=24;renderLista()}});
  $('plat').addEventListener('change',reset(renderLista));$('volf').addEventListener('change',reset(renderLista));$('cpcf').addEventListener('change',reset(renderLista));
  $('paisf').value=load('zs_pais','');$('paisf').addEventListener('change',()=>{save('zs_pais',$('paisf').value);reset(renderLista)()});
  $('tipof').value=load('zs_tipo','');$('tipof').addEventListener('change',()=>{S.limite=24;save('zs_tipo',$('tipof').value);renderTudo()});
  $('nichof').addEventListener('change',()=>{S.nicho=$('nichof').value;save('zs_nicho',S.nicho);S.limite=24;renderTudo()});
  $('dConta').addEventListener('input',contaCalc);
  $('dOfertas').addEventListener('input',e=>{if(e.target.matches('.cbnick'))trocarApelido(e.target.value)});
  $('dOfertas').addEventListener('click',e=>{const b=e.target.closest('[data-hopcp]');if(!b)return;
    if(!S.cbNick){toast('Escreve o teu apelido da ClickBank no campo aqui embaixo antes de copiar. Sem ele o link sai com TEUAPELIDO e a venda não é tua.');const i=$('dOfertas').querySelector('.cbnick');if(i)i.focus();return}
    copiar(hoplink(b.dataset.hopcp))});
  $('ord').addEventListener('change',renderLista);
  $('fTog').addEventListener('click',()=>{const t=$('fTog'),ab=t.getAttribute('aria-expanded')!=='true';t.setAttribute('aria-expanded',ab);document.querySelector('.tools').classList.toggle('fab',ab);t.textContent=t.textContent.replace(/[▾▴]$/,ab?'▴':'▾')});
  $('mais').addEventListener('click',()=>{S.limite+=24;renderLista()});
  // barra de filtros ligados: × tira um, "Limpar filtros" volta pra lista inteira (o foco fica na barra ou no título)
  const focoNaBarra=()=>requestAnimationFrame(()=>{const bx=$('avAtivos'),b=!bx.hidden&&bx.querySelector('button');if(b)b.focus();else{const h=$('listT');h.tabIndex=-1;h.focus({preventScroll:true})}});
  const tirar={q:()=>{$('q').value='';entendi()},selo:()=>{S.filtro='all'},tipo:()=>{$('tipof').value='';save('zs_tipo','')},nicho:()=>{S.nicho='';save('zs_nicho','')},
    plat:()=>{$('plat').value=''},pais:()=>{$('paisf').value='';save('zs_pais','')},vol:()=>{$('volf').value='0'},cpc:()=>{$('cpcf').value='0'}};
  const limparTudo=()=>{aplicarFiltros({});focoNaBarra()};
  $('avAtivos').addEventListener('click',e=>{
    if(e.target.closest('[data-flimpa]'))return limparTudo();
    const x=e.target.closest('[data-fx]');
    if(x&&tirar[x.dataset.fx]){tirar[x.dataset.fx]();S.limite=24;renderTudo();focoNaBarra();return}
    if(e.target.closest('[data-avx]'))focoNaBarra();   // o filtro avançado sai no avancado.js
  });
  $('grid').addEventListener('click',e=>{if(e.target.closest('a[href],[data-print]'))return;   // link e print de dentro do card (página de referência) abrem sozinhos
    if(e.target.closest('#pedir'))return pedir();if(e.target.closest('[data-flimpa]'))return limparTudo();
    const nk=e.target.closest('[data-nicho]');   // vista de nichos: abre os produtos do nicho em cards, com os mesmos filtros
    if(nk){S.nicho=nk.dataset.nicho;save('zs_nicho',S.nicho);S.vista='cards';save('zs_vista','cards');S.limite=24;renderTudo();irPraLista();toast(`${rotuloNicho(S.nicho)}: ${fmt(S.listaAtual.length)} ${pl(S.listaAtual.length,'produto')} com os filtros de agora.`);return}const c=e.target.closest('[data-cmp]');if(c){e.stopPropagation();togCmp(c.dataset.cmp);return}const f=e.target.closest('[data-fav]');if(f){e.stopPropagation();togFav(f.dataset.fav);return}abreDe(e)});
  $('grid').addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('.card,.lrow')){e.preventDefault();abrirComFoco(e.target.dataset.p)}});
  $('highs').addEventListener('click',abreDe);$('podio').addEventListener('click',e=>{if(e.target.closest('[data-plano]')){import('./plano.js?v=14').then(m=>m.abrirPlano({abrir:abrirComFoco,linhas})).catch(err=>{console.error(err);toast('Não deu pra abrir o planejador agora. Recarrega a página.')});return}abreDe(e)});$('dAlt').addEventListener('click',abreDe);$('dPiloto').addEventListener('click',e=>{if(e.target.closest('.pnext'))abreDe(e)});ligarPiloto({frase:t=>abreFrase(t)});$('dAds').addEventListener('click',e=>{if(e.target.closest('.tamb'))abreDe(e)});$('praVc').addEventListener('click',abreDe);
  // anterior / proximo no dossie: setas, teclado (<- ->) e deslizar o dedo no topo
  const passo=d=>{if(!S.aberto)return;const v=vizinhos(S.aberto);const n=v&&(d<0?v.ant:v.prox);if(n){abrirNav(n);$('dossie').scrollTop=0}};
  $('dToc').addEventListener('click',e=>{const a=e.target.closest('[data-toc]');if(!a)return;e.preventDefault();const el=$(a.dataset.toc);if(!el)return;
    const d=$('dossie');d.scrollTo({top:el.getBoundingClientRect().top-d.getBoundingClientRect().top+d.scrollTop-$('dToc').offsetHeight-10,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})});
  $('dPrev').addEventListener('click',()=>passo(-1));$('dNext').addEventListener('click',()=>passo(1));
  document.addEventListener('keydown',e=>{
    if(!S.aberto||e.altKey||e.ctrlKey||e.metaKey||document.querySelector('dialog[open]'))return;
    const a=document.activeElement;if(a&&(/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)||a.isContentEditable))return;
    if(e.key==='ArrowLeft'){e.preventDefault();passo(-1)}else if(e.key==='ArrowRight'){e.preventDefault();passo(1)}
  });
  let tx=null,ty=0;
  document.querySelector('.dhead').addEventListener('touchstart',e=>{const t=e.touches[0];tx=t.clientX;ty=t.clientY},{passive:true});
  document.querySelector('.dhead').addEventListener('touchend',e=>{if(tx==null)return;const t=e.changedTouches[0],dx=t.clientX-tx,dy=t.clientY-ty;tx=null;if(Math.abs(dx)>70&&Math.abs(dy)<45)passo(dx<0?1:-1)},{passive:true});
  // faixa "mudou desde a tua ultima visita": chips filtram a lista, nomes abrem o produto
  $('mudou').addEventListener('click',e=>{
    const x=e.target.closest('[data-mx]');if(x){fecharMudou(x.dataset.mx);return}
    const f=e.target.closest('[data-mf]');if(f){S.filtro=f.dataset.mf;S.limite=24;renderLista();irPraLista();return}
    abreDe(e);
  });
  $('fechar').addEventListener('click',fecharNav);$('scrim').addEventListener('click',fecharNav);
  $('dFav').addEventListener('click',()=>S.aberto&&togFav(S.aberto));
  $('dLink').addEventListener('click',()=>{if(!S.aberto)return;const u=new URL(location.href);u.search='';u.searchParams.set('p',S.aberto);if(S.demo)u.hash='demo';copiar(u.toString());if(!S.demo)setTimeout(()=>toast('Link do produto copiado. Quem abrir precisa estar logado.'),900)});
  document.querySelector('.vtog').addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(!b)return;S.vista=b.dataset.v;save('zs_vista',S.vista);renderLista()});
  $('guiaBtn').addEventListener('click',abreGuia);
  ligarTour({abrir:abrirComFoco,noDossie:irNoDossie});
  ligarModo();
  ligarGlossario();   // termos técnicos com explicação curta ao tocar
  ligarMapaPiloto();  // no só o essencial, as leituras extras do Piloto viram atalhos
  ligarPainelEnxuto();  // no só o essencial, destaques, panorama e mapa da procura ficam guardados no painel
  ligarMapaKit();  // no só o essencial, as caixas extras do kit viram atalhos
  ligarTopoEnxuto();  // no só o essencial, Campeões, Contas, IA e Como ler vão pro menu ☰ Mais do topo
  ligarCartoesEnxutos();  // no só o essencial, cada cartão da lista mostra só os selos que mudam a decisão
  ligarHeroEnxuto();  // no só o essencial, com o O que anunciar na tela, o Top 3 repetido e os Primeiros passos ficam guardados
  ligarAdsEnxutos();  // no só o essencial, as leituras em volta dos anúncios do dossiê viram atalhos
  ligarOfertasEnxutas();  // no só o essencial, Onde promover mostra a melhor oferta e guarda as outras plataformas
  ligarPilotoPassos();  // no só o essencial, o Piloto abre só o passo em que a pessoa está
  ligarPorqueEnxuto();  // no só o essencial, o "Por que este" mostra os avisos e os 2 primeiros motivos
  ligarContinuar();  // faixa "Continuar de onde parou" com o próximo passo do Piloto de cada produto começado
  const fechaNovid=()=>{$('novid').hidden=true;save('zs_novid',NOVID)};
  $('novidX').addEventListener('click',fechaNovid);
  $('novidVer').addEventListener('click',()=>{fechaNovid();location.href='campeoes.html'});$('guiaX').addEventListener('click',fechaGuia);$('guiaOk').addEventListener('click',fechaGuia);
  guia().addEventListener('close',()=>save('zs_guia',1));
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&S.aberto&&!document.querySelector('dialog[open]'))fecharNav()});   // Esc com janela aberta (print, guia) fecha so a janela
  // logo = voltar ao inicio: na demonstracao segue o link (pagina inicial do site); na venda e no painel sobe pro topo e fecha o produto aberto
  document.addEventListener('click',e=>{
    if(S.demo||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||!e.target.closest('[data-inicio]'))return;
    e.preventDefault();if(S.aberto)fecharNav();
    scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
  });
  // copiar e trocar formato das palavras-chave (botoes gerados dentro do dossie)
  document.addEventListener('click',e=>{
    const an=e.target.closest('[data-anu]');if(an){anu().then(m=>m.abrirAnunciante(an.dataset.anu)).catch(err=>{console.error(err);toast('Não deu pra abrir agora. Recarrega a página.')});return}
    const ad=e.target.closest('#anuD [data-anudom]');if(ad){verDominio(ad.dataset.anudom);return}
    const ap=e.target.closest('#anuD [data-p], #seguidos [data-p]');if(ap){abrirComFoco(ap.dataset.p);return}
    if(e.target.closest('#seguidos [data-segx]')){anu().then(m=>{m.marcarVisto();$('seguidos').hidden=true}).catch(err=>console.error(err));return}
    const dm=e.target.closest('[data-dom]');if(dm){verDominio(dm.dataset.dom);return}
    const c=e.target.closest('[data-cp]');if(c){copiar(c.dataset.cp);if(c.closest('#dossie'))passoPrimeiro('kit');return}
    const f=e.target.closest('[data-kf]');if(f&&S.aberto){S.fmtKw=f.dataset.kf;extras(S.aberto,stats(S.products[S.aberto]))}
  });
  $('dCtry').addEventListener('click',e=>{const b=e.target.closest('[data-cc]');if(!b)return;const cc=b.dataset.cc;S.noise.has(cc)?S.noise.delete(cc):S.noise.add(cc);renderTudo()});
  const ids={tGreen:S.th.g,tYellow:S.th.y,tNoise:S.th.n,tMin:S.th.m};
  Object.keys(ids).forEach(id=>{$(id).value=ids[id];$(id).addEventListener('input',()=>{S.th={g:+$('tGreen').value||1000,y:+$('tYellow').value||300,n:+$('tNoise').value||30,m:+$('tMin').value||300};renderTudo()})});
  // da frase a campanha (js/frase.js): carrega so quando abre
  const abreFrase=t=>import('./frase.js?v=47').then(m=>m.abrirFrase({abrir:abrirComFoco},t||'')).catch(e=>{console.error(e);toast('Não deu pra abrir agora. Recarrega a página.')});
  $('fraseBtn').addEventListener('click',()=>abreFrase(''));
  // socorro de conta suspensa ou anúncio reprovado (js/socorro.js): carrega so quando abre
  $('contasBtn').addEventListener('click',()=>import('./contas.js?v=24').then(m=>m.abrirContas()).catch(e=>{console.error(e);toast('Não deu pra abrir agora. Recarrega a página.')}));
  $('socBtn').addEventListener('click',()=>import('./socorro.js?v=25').then(m=>m.abrirSocorro()).catch(e=>{console.error(e);toast('Não deu pra abrir agora. Recarrega a página.')}));
  ligarAgora({abreDe,frase:t=>abreFrase(t)});
  $('entendi').addEventListener('click',e=>{if(e.target.closest('#entendiFrase'))abreFrase($('q').value.trim())});
  ligarTestes(()=>renderLista());ligarCasos();ligarIA();ligarMapa();ligarPrints();ligarResumo();ligarVisoes({aplicar:aplicarFiltros,produtos:produtosDaBusca,abrir:n=>abrirComFoco(n)});
  ligarAv(rolar=>{S.limite=24;renderLista();if(rolar)irPraLista()});
  ligarComparar({abrir:abrirComFoco,mudou:()=>{renderLista();if(S.aberto)cmpBtn(S.aberto)}});
  ligarTema();
}
// régua que veio da conta (mudada em outro aparelho): campos da régua e tela de novo
function aplicarRegua(){
  const ids={tGreen:S.th.g,tYellow:S.th.y,tNoise:S.th.n,tMin:S.th.m};
  Object.keys(ids).forEach(id=>{const el=$(id);if(el)el.value=ids[id]});renderTudo();
}
function mostrarGastos(){
  S.sb.rpc('e_socio').then(({data})=>{if(data===true)$('gastosBtn').hidden=false},()=>{});
}
function ligarTema(){
  const ui=()=>{const c=document.documentElement.dataset.tema==='claro';$('temaBtn').textContent=c?'☾':'☀';$('temaBtn').setAttribute('aria-label',c?'Mudar para o modo escuro':'Mudar para o modo claro')};ui();
  $('temaBtn').addEventListener('click',()=>{const c=document.documentElement.dataset.tema!=='claro';if(c)document.documentElement.dataset.tema='claro';else delete document.documentElement.dataset.tema;try{localStorage.setItem('zs_tema',c?'claro':'escuro')}catch(e){}ui()});
}

/* ---------- partida ---------- */
// pre = busca que o auth.js ja disparou junto com a conferencia da conta
async function carregar(pre){
  try{
    await carregarDados(pre);
    registrarRadar();renderTudo();
    const lk=lerDoLink();if(lk)aplicarFiltros(lk,'Busca do link');   // link compartilhado com filtros
    if(!cmpDoLink())abrirDoEndereco();   // link de comparacao abre a janela; senao, produto do endereco
    convidarApp();
    mostrarGastos();mostrarIA();   // botao dos gastos da operacao: so aparece pra quem esta em gastos_socios (SQL v20)
    sincronizarTestes();carregarProvas();carregarCasos();   // mesa de testes da conta e a contagem entre clientes (sem esperar)
    sincronizarBuscas();sincronizarConta(aplicarRegua);   // buscas salvas e régua na conta (vão pro resumo por e-mail)
    iniciarPrimeiro({aplicar:aplicarFiltros,abrir:abrirComFoco,noDossie:irNoDossie,guardar:mostrarGuardar});   // antes do guia marcar "ja viu"
    if(!load('zs_guia',0)){save('zs_novid',NOVID);save('zs_guia',1);if(!load('zs_modo',''))save('zs_modo','ess');ligarModo();painelEnxuto();topoEnxuto();cartoesEnxutos();heroEnxuto();porqueEnxuto();setTimeout(tourPrimeiraVez,900)}   // quem chega agora ve o tour do caminho principal; o guia completo fica no Como ler
    else if(load('zs_novid','')!==NOVID)$('novid').hidden=false;   // quem ja usava: aviso das novidades
  }catch(e){console.error(e);if(await sessaoInvalida(e))return;$('greetT').textContent='Deu ruim ao carregar.';$('greetS').textContent='Atualiza a página daqui a pouco.'}
  finally{document.documentElement.classList.remove('carregando','entrando')}
}

ligarEventos();
iniciarPlanos();
iniciarRadio();
iniciarEfeitos();
registrarApp();
if(location.hash==='#demo'){
  S.demo=true;S.fav=new Set(load('zs_fav',[]));
  document.documentElement.classList.remove('carregando','entrando');
  document.body.classList.remove('locked');$('demoBar').hidden=false;$('who').textContent='demonstração';
  $('sair').addEventListener('click',()=>{location.hash='';location.reload()});
  import('./demo.js?v=18').then(m=>{m.carregarDemo();registrarRadar();renderTudo();carregarCasos();const lk=lerDoLink();if(lk)aplicarFiltros(lk,'Busca do link');if(!cmpDoLink())abrirDoEndereco();setTimeout(tourPrimeiraVez,900)});
}else{iniciarAuth(carregar,buscarDados);iniciarVitrine();casosVitrine()}
