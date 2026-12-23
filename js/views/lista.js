// Podio, destaques, filtros e a lista (cards ou linhas).
import {S,ALVOS} from '../state.js';
import {$,esc,fmt,nf,usd,short,pl,cname,emPais,selo,chip} from '../util.js';
import {stats,veredito,vereditoPais,cpcRef,delta,ads,restr,restricaoBruta,proibeGoogle,isEPC,isGrav,ofertas,tend3m,pctTxt,saiaTxt} from '../stats.js?v=14';
import {nichoDe,rotuloNicho} from '../nicho.js';
import {chipMudou,passaMudou,rotuloFiltroMudou} from '../mudou.js?v=7';
import {naComparacao} from '../comparar.js?v=7';
import {notaNome,nichoDaBusca,norm} from '../busca.js?v=10';
import {renderPraVc} from '../pravc.js';
import {chipTeste,temTeste,provaTxt,PROVA_TIT,ondeSalva} from '../testes.js?v=18';
import {mapaH} from '../mapa.js';
import {notaDe,anel} from '../nota.js';
import {produtosDoDominio} from '../concorrentes.js?v=12';
import {passaAvCom,partesAv} from '../avancado.js';
import {sparkSvg,fase} from '../spark.js';
import {nichosH} from '../nichos.js';
import {refCardH} from '../referencia.js?v=13';
import {conferirPrimeiro} from '../primeiro.js?v=18';
import {temAprov,aprovEm,APROV_TIT,foraCat,FORA_TIT} from '../oculto.js?v=2';
import {sinalTxt,ehCarrinho,convRede,convTxt,convTit,convForte} from '../carrinho.js?v=1';
import {satDe,satChip,satTit,firmeNoAr} from '../saturacao.js?v=10';
import {prodDe,prodChip,prodTit} from '../produtor.js?v=3';
import {recomendar} from '../agora.js?v=110';

// tipo e nicho recortam tudo (podio, destaques e lista); pais, volume e CPC so a lista
// stats e selo de cada produto ficam guardados ate mudar a coleta, a regua ou os paises de afiliado
// (a tela chama linhas() varias vezes por desenho: podio, destaques, panorama, lista)
const memo=new Map();let memoSig='';
function itens(tp,ni){
  const sig=JSON.stringify([S.ultima,S.th,[...S.noise].sort(),Object.keys(S.products).length]);
  if(sig!==memoSig){memo.clear();memoSig=sig}
  return Object.keys(S.products).filter(n=>{const m=S.meta[n]||{};return(!tp||(m.tipo||'nutra')===tp)&&(!ni||nichoDe(n,m)===ni)})
    .map(n=>{let c=memo.get(n);if(!c||c.p!==S.products[n]){const s=stats(S.products[n]);c={p:S.products[n],s,v:veredito(s)};memo.set(n,c)}return{n,s:c.s,v:c.v,m:S.meta[n]||{},d:delta(n)}});
}
export const linhas=semNicho=>itens($('tipof').value,semNicho?'':S.nicho);
export const itensDe=(tp,ni)=>itens(tp||'',ni||'');   // sem tela (resumo por e-mail)

// busca, plataforma, pais, volume, CPC e faixas: o recorte da lista antes da pilula (selo, minha lista...).
// f = filtros da tela ou de uma busca salva: {q, pais, plat, vol, cpc, av}
function recorte(L,f){
  const q=String(f.q||'').trim(),cc=f.pais||'',plat=f.plat||'',volMin=+f.vol||0,cpcMax=+f.cpc||0;
  // busca esperta: nome sem espaco/acento/erro de digitacao + nicho por palavra ("sono", "sleep") + plataforma/categoria
  const nota=new Map();let qNicho=null;
  if(q){
    for(const x of L){const s=notaNome(x.n,q);if(s>=40)nota.set(x.n,s)}
    const forte=[...nota.values()].some(s=>s>=70);
    if(forte)for(const[n,s]of nota)if(s<70)nota.delete(n);   // achou pelo nome: tira os parecidos
    qNicho=nichoDaBusca(q,forte?'pt':null);
  }
  const nq=norm(q);
  const casa=x=>nota.has(x.n)||(qNicho&&nichoDe(x.n,x.m)===qNicho)||norm(x.m.plataforma).includes(nq)||(nq.length>=4&&norm(x.m.categoria).includes(nq));
  // filtro por pais: so produto com busca la; o volume minimo passa a valer pra esse pais
  const vp=x=>cc?((S.products[x.n].c[cc]||{}).vol||0):x.s.clean;
  const cp=x=>cpcRef(S.products[x.n],cc);
  let R=L.filter(x=>(!q||casa(x))&&(!plat||x.m.plataforma===plat||ofertas(x.m).some(o=>o.plataforma===plat))&&(!cc||vp(x)>0)&&(!volMin||vp(x)>=volMin)&&(!cpcMax||((cp(x)||{}).cpc??1e9)<=cpcMax));
  if(f.av&&Object.keys(f.av).length)R=R.filter(passaAvCom(f.av));   // filtros avancados (faixas)
  // pais Tier 1 escolhido: o selo passa a ser o daquele pais (Europa nao tem anunciantes contados)
  if(cc&&ALVOS.includes(cc))R=R.map(x=>({...x,v:vereditoPais(S.products[x.n],cc)}));
  return{R,q,nota,qNicho,nq,cc,plat,volMin,cpcMax,vp,cp};
}
// a pilula escolhida: selo, minha lista, testes, ainda nao vi, anunciante, mudou, novos, lancamentos
function porPilula(R,filtro){
  const fm=filtro.startsWith('mud:')?filtro:null,fd=filtro.startsWith('dom:')?filtro:null;
  if(filtro==='fav')return R.filter(x=>S.fav.has(x.n));
  if(filtro==='testes')return R.filter(x=>temTeste(x.n));
  if(filtro==='nv'){const viu=S.vistos||new Set();return R.filter(x=>!viu.has(x.n))}
  if(fd){const dp=produtosDoDominio(fd.slice(4))||new Set();return R.filter(x=>dp.has(x.n))}
  if(filtro==='mud'||fm)return R.filter(x=>passaMudou(x.n,fm||'mud'));
  if(filtro==='novo')return R.filter(x=>S.novos.has(x.n));
  if(filtro==='saia')return R.filter(x=>S.saia.has(x.n));
  if(filtro==='ar')return R.filter(x=>firmeNoAr(x.n));
  if(filtro==='aprov')return R.filter(x=>temAprov(x.m));
  if(filtro==='prod')return R.filter(x=>prodDe(x.n));
  if(filtro==='fora')return R.filter(x=>foraCat(x.n));
  // "Pouca procura" (z) e o que o robo mediu e achou pouca busca; produto ainda nao medido fica a parte (w)
  if(filtro==='w')return R.filter(x=>x.v[1]==='Aguardando coleta');
  if(filtro==='z')return R.filter(x=>x.v[0]==='z'&&x.v[1]!=='Aguardando coleta');
  if(filtro!=='all')return R.filter(x=>x.v[0]===filtro);
  return R;
}
// produtos de uma busca salva com os dados de agora (base do aviso "+N novos" na busca)
// comSelo: {n, selo, c} com o selo do jeito que a busca mostra (com pais escolhido, o selo daquele pais)
export function produtosDaBusca(r,comSelo){
  const L=itens(r.tipo||'',r.nicho||'');
  const R=porPilula(recorte(L,r).R,r.selo||'all');
  return comSelo?R.map(x=>({n:x.n,selo:x.v[1],c:x.v[0]})):R.map(x=>x.n);
}

/* ---------- destaques ---------- */
// Top 3: espaço pra anunciar + procura de comprador + comissão (também vai no resumo por e-mail)
export function podio(L){
  return L.filter(x=>x.s.best&&ads(x.n)!=null&&!x.m.nome_confuso&&!proibeGoogle(x.m)&&(x.v[0]==='g'||x.v[0]==='y')&&x.s.clean>=300)
    .map(x=>{const per=Math.max(x.s.best.per,1),cl=Math.max(x.s.clean,1),pay=Math.min((x.m.payout||100)/200,1),d=x.d>0?Math.min(x.d,5)/5:0;
      let sc=.45*Math.min(Math.log10(per)/4,1)+.3*Math.min(Math.log10(cl)/5,1)+.15*pay+.1*d;
      if(restr(x.m))sc*=.85;return{...x,sc}}).sort((a,b)=>b.sc-a.sc).slice(0,3);
}
// abre o planejador (js/plano.js): divide o orçamento do dia entre até 3 produtos de nichos diferentes
const PLBTN='<button type="button" class="kbtn plbtn" data-plano>🧪 Monta meu teste da semana</button>';
// sem filtro de nicho, o Top 3 é o mesmo do "O que anunciar agora" (js/agora.js), no mesmo país, pra
// tela não mostrar duas escolhas diferentes; com nicho, segue a conta própria (o "O que anunciar" não filtra nicho)
function podioTela(L){
  if(!S.nicho){
    let R=[];try{R=recomendar(null,3).top}catch(e){}
    const by=new Map(L.map(x=>[x.n,x])),C=R.map(r=>by.get(r.n)&&{...by.get(r.n),cc:r.cc,vol:r.vol,nAds:r.ads}).filter(Boolean);
    if(C.length)return C;
  }
  return podio(L);
}
export function renderPodio(L){
  const C=podioTela(L);
  S.podio=C.map(x=>x.n);   // a busca nao sugere quem ja esta no Top 3
  const em=S.nicho?`<small>em ${esc(rotuloNicho(S.nicho))}</small>`:'<small>essa semana</small>';
  if(!C.length){$('podio').innerHTML=`<h2>Top 3 <span class="grad">pra apostar</span>${S.nicho?em:''}</h2><p class="pvaz">${S.nicho?'Nenhum produto desse nicho com folga e procura nesta coleta. Tenta outro nicho ou olha a lista abaixo.':'Aparece depois da primeira coleta com volume e anunciantes.'}</p>`;return}
  const why=x=>(x.cc?[`${short(x.vol)} buscas/mês ${emPais(x.cc)}`,`${fmt(x.nAds)} ${pl(x.nAds,'anunciante')}`]:[`${short(x.s.clean)} buscas/mês`,`${fmt(ads(x.n))} ${pl(ads(x.n),'anunciante')}`]).concat([x.m.payout?`US$ ${nf(x.m.payout,0)}/venda`:null,x.d>0&&!x.cc?`▲ ${fmt(x.d)} desde a contagem anterior`:null]).filter(Boolean).map(t=>`<span class="nw">${esc(t)}</span>`).join(' · ')
    +(sa=>sa?` · <span class="nw psat ${sa.k}" title="${esc(satTit(sa))}">${esc(satChip(sa))}</span>`:'')(satDe(x.n,x.v));
  $('podio').innerHTML=`<h2>Top 3 <span class="grad">pra apostar</span>${em}</h2>`+C.map((x,i)=>`<button type="button" class="pod" data-p="${esc(x.n)}"><b class="pn">${i+1}</b><span class="pt"><strong>${esc(x.n)}${anel(notaDe(x),1)}</strong><small>${why(x)}</small><em>${esc(x.m.plataforma||'')}${restr(x.m)?' · '+restr(x.m):''} · ${x.cc?'pra anunciar':'melhor'} ${esc(emPais(x.cc||x.s.best.cc))}</em></span></button>`).join('')
    +`<p class="pfoot">${C[0].cc?'Os mesmos do “O que anunciar agora”, lá em cima, com o porquê e o plano.':'Espaço pra anunciar + procura de comprador + comissão. Só produto liberado pro Google e sem nome confuso.'}</p>`+PLBTN;
}
const item=x=>`<li><button type="button" data-p="${esc(x.n)}"><span>${esc(x.n)}</span><em>${x.t}</em></button></li>`;
const destaque=(cls,t,sub,arr,vazio)=>`<div class="hcard ${cls}"><h3>${t}<span class="n">${arr.length}</span></h3><p>${sub}</p>${arr.length?`<ol>${arr.map(item).join('')}</ol>`:`<p style="margin:0">${vazio}</p>`}</div>`;
const topo=(L,filtro,ord,txt)=>L.filter(filtro).sort(ord).slice(0,4).map(x=>({n:x.n,t:txt(x)}));
const PROCURA_SUB='Buscas por mês nas GEOs Tier 1: EUA, Reino Unido, Canadá, Austrália, Nova Zelândia e Irlanda.';

export function renderHighs(L){
  const procura=topo(L,x=>x.s.clean,(p,q)=>q.s.clean-p.s.clean,x=>short(x.s.clean)+'/mês');
  if(!L.some(x=>x.s.tot)){
    const tr=topo(L,x=>x.m.trending,(p,q)=>q.m.trending-p.m.trending,x=>'trending '+nf(x.m.trending,1));
    const ep=topo(L,x=>isEPC(x.m),(p,q)=>q.m.sinal_venda-p.m.sinal_venda,x=>'EPC US$ '+nf(x.m.sinal_venda));
    $('highs').innerHTML=destaque('a','Em alta na plataforma','Os que mais cresceram em vendas na rede.',tr,'Sem dado de trending ainda.')+
      destaque('b','Maior EPC','Quanto cada clique tá pagando pros afiliados.',ep,'Sem dado de EPC ainda.')+
      destaque('c','Mais procura de comprador',PROCURA_SUB,[],'Aparece assim que o robô medir o volume de busca.');
    return;
  }
  const a=topo(L,x=>x.v[0]==='g'&&x.s.best,(p,q)=>q.s.best.per-p.s.best.per,x=>x.s.best.ads===0?'nenhum anúncio encontrado':fmt(x.s.best.per)+' por anunciante');
  const b=topo(L,x=>x.d>0,(p,q)=>q.d-p.d,x=>'▲ +'+fmt(x.d)+' anunciantes');
  $('highs').innerHTML=destaque('a','Vale testar agora','Procura de comprador com pouca briga.',a,'Nenhum produto com folga nesta coleta.')+
    destaque('b','Anunciantes subindo','Mais gente anunciando que na contagem anterior: sinal de que tá vendendo.',b,'Aparece a partir da segunda coleta.')+
    destaque('c','Mais procura de comprador',PROCURA_SUB,procura,'Aparece depois da primeira coleta.');
}

/* ---------- lista ---------- */
// Filtros ligados, todos à vista: cada um com × e um "Limpar filtros" que volta pra lista inteira (tela inicial).
// País, tipo, nicho e filtros avançados ficam guardados entre visitas: sem essa barra, sair e entrar não limpava.
const LIMPA='<button type="button" class="flimpa" data-flimpa>✕ Limpar filtros</button>';
function barraAtivos(P,{cc,plat,volMin,cpcMax}){
  const box=$('avAtivos');if(!box)return 0;
  const rot=id=>{const o=$(id).selectedOptions[0];return o?o.textContent.trim():''};
  const q=$('q').value.trim(),it=[];
  if(q)it.push(['q',`Busca: “${q}”`]);
  if(S.filtro&&S.filtro!=='all'){const p=P.find(([f])=>f===S.filtro);it.push(['selo',p?p[1]:S.filtro])}
  if($('tipof').value)it.push(['tipo',rot('tipof')]);
  if(S.nicho)it.push(['nicho',rotuloNicho(S.nicho)]);
  if(plat)it.push(['plat',plat]);
  if(cc)it.push(['pais',rot('paisf')]);
  if(+volMin)it.push(['vol',rot('volf')]);
  if(+cpcMax)it.push(['cpc',rot('cpcf')]);
  const av=Object.keys(S.av||{}).map(k=>[k,partesAv({[k]:S.av[k]})[0]]),n=it.length+av.length;
  box.hidden=!n;
  box.innerHTML=n?`<span class="avl">Filtros ligados:</span>${it.map(([k,t])=>`<button type="button" data-fx="${k}" aria-label="Tirar o filtro ${esc(t)}">${esc(t)} ×</button>`).join('')}${av.map(([k,t])=>`<button type="button" data-avx="${k}" aria-label="Tirar o filtro ${esc(t)}">${esc(t)} ×</button>`).join('')}<button type="button" class="avlimpa" data-flimpa>✕ Limpar filtros</button>`:'';
  return n;
}

export function renderLista(){
  const L=linhas();renderPraVc(L);
  const F=recorte(L,{q:$('q').value,pais:$('paisf').value,plat:$('plat').value,vol:$('volf').value,cpc:$('cpcf').value,av:S.av});
  const{q,nota,qNicho,nq,cc,plat,volMin,cpcMax,vp,cp}=F;let R=F.R;
  const cont={all:R.length,g:0,y:0,r:0,z:0,w:0,fav:0,novo:0,saia:0,mud:0,testes:0,nv:0,aprov:0,fora:0,prod:0,ar:0};const viu=S.vistos||new Set(),nvOk=viu.size>=5;const fm=S.filtro.startsWith('mud:')?S.filtro:null;if(fm)cont[fm]=0;
  const fd=S.filtro.startsWith('dom:')?S.filtro:null,dp=fd?produtosDoDominio(fd.slice(4))||new Set():null;if(fd)cont[fd]=0;
  R.forEach(x=>{cont[x.v[1]==='Aguardando coleta'?'w':x.v[0]]++;if(S.fav.has(x.n))cont.fav++;if(S.novos.has(x.n))cont.novo++;if(S.saia.has(x.n))cont.saia++;if(firmeNoAr(x.n))cont.ar++;if(temAprov(x.m))cont.aprov++;if(prodDe(x.n))cont.prod++;if(foraCat(x.n))cont.fora++;if(temTeste(x.n))cont.testes++;if(nvOk&&!viu.has(x.n))cont.nv++;if(dp&&dp.has(x.n))cont[fd]++;if(S.mudou.has(x.n)){cont.mud++;if(fm&&passaMudou(x.n,fm))cont[fm]++}});
  R=porPilula(R,S.filtro);
  const peso={g:0,y:1,r:2,z:3};
  // com pais escolhido, "melhor oportunidade" e "volume" olham so esse pais
  const perP=x=>{const d=S.products[x.n].c[cc]||{};return d.ads==null?-1:(d.vol||0)/(d.ads+1)};
  const k={op:cc?(x=>[-perP(x),-vp(x)]):x=>[peso[x.v[0]],-(x.s.best?.per||0),-(x.m.trending||0),-(x.m.sinal_venda||0)],nota:x=>[-((notaDe(x)||{tot:-1}).tot),peso[x.v[0]],-vp(x)],up:x=>[-(x.d??-1e9)],vol:x=>[-vp(x)],cpc:x=>[(cp(x)||{cpc:1e9}).cpc,-vp(x)],epc:x=>[-(isEPC(x.m)?x.m.sinal_venda:0)],conv:x=>[-((convRede(x.m)||{pct:0}).pct),-vp(x)],grav:x=>[-(isGrav(x.m)?x.m.sinal_venda:0)],tr:x=>[-(x.m.trending||0)],az:x=>[x.n.toLowerCase()],
    tend:x=>{const t=tend3m(x.m);return[!t||t.k==='pouca'?1e9:t.pct==null?-1e9:-t.pct,-vp(x)]}}[$('ord').value];
  // com busca: quem bate pelo nome vem primeiro (exato, comeca com, contem, parecido); o resto na ordem escolhida
  const kq=q?(x=>[-(nota.get(x.n)||0),...k(x)]):k;
  const KS=new Map(R.map(x=>[x,kq(x)]));   // chave calculada uma vez por produto (a nota e o pais custam)
  R.sort((a,b)=>{const A=KS.get(a),B=KS.get(b);for(let i=0;i<A.length;i++){if(A[i]<B[i])return-1;if(A[i]>B[i])return 1}return 0});
  const P=[['all','Todos'],['fav','★ Minha lista'],['testes','🧪 Meus testes'],['mud','📡 Mudou pra você'],['nv','◌ Ainda não vi'],...(fm?[[fm,rotuloFiltroMudou(fm)]]:[]),...(fd?[[fd,`🕵️ ${fd.slice(4)}`]]:[]),['saia','🚀 Saia na frente'],['ar','🕐 No ar há 2+ semanas'],['prod','🔔 Produtor mexeu'],['aprov','🔒 Pede aprovação'],['fora','🗝 Fora dos catálogos'],['novo','Novos na semana'],['g','Vale testar'],['y','Com cautela'],['r','Saturado'],['z','Pouca procura'],['w','Aguardando coleta']].filter(([f])=>f==='all'||f==='fav'||f===S.filtro||cont[f]);
  // o que cada pilula cinza quer dizer: medido e pouca busca, ou ainda nao medido
  const dica={ar:'Vale testar ou Com cautela com anunciante pagando clique em todas as coletas das últimas 2 semanas ou mais, nos países Tier 1. Quem segue anunciando semana após semana costuma estar com a conta fechando',prod:'O produtor mexeu na página de vendas nos últimos 14 dias (preço, checkout, título ou fora do ar). O robô vigia a página dos produtos favoritados',fora:'Tem anunciante rodando, mas o produto não está em nenhuma plataforma aberta: costuma ser oferta privada',aprov:'Ofertas que a rede só libera depois que o gerente aprova: muitas não aparecem na vitrine aberta da plataforma',z:`Medidos: menos de ${fmt(S.th.m)} buscas por mês pelo nome em todos os países Tier 1`,w:'Entraram depois da última coleta: o robô mede na próxima'};
  $('pills').innerHTML=P.map(([f,t])=>`<button type="button" class="pill" data-f="${f}" aria-pressed="${S.filtro===f}"${dica[f]?` title="${esc(dica[f])}"`:''}>${t} · ${cont[f]}</button>`).join('');
  const ligados=barraAtivos(P,{cc,plat,volMin,cpcMax});
  // celular: os filtros ficam recolhidos num botao que conta quantos estao ligados
  const nAt=[$('tipof').value,S.nicho,plat,cc,volMin,cpcMax].filter(Boolean).length,ft=$('fTog');
  if(ft)ft.textContent=`⚙ Filtros${nAt?` · ${nAt} ${nAt===1?'ativo':'ativos'}`:''} ${ft.getAttribute('aria-expanded')==='true'?'▴':'▾'}`;
  const nT=S.nicho?rotuloNicho(S.nicho):'';
  $('listT').textContent=q?`Resultado pra “${q}”${qNicho&&!norm(rotuloNicho(qNicho)).includes(nq)?` · ${rotuloNicho(qNicho)}`:''}`:cc?`${nT||'Produtos'} com busca ${emPais(cc)}`:nT||'Todos os produtos';
  S.listaAtual=R;conferirPrimeiro();   // primeiros passos: pais e Vale testar se marcam sozinhos
  $('count').textContent=R.length?`${fmt(R.length)} ${pl(R.length,'produto')}`:'';
  if(S.vista==='nichos'){   // nichos lado a lado: o nicho escolhido nao recorta, o resto dos filtros vale
    const Rn=porPilula(recorte(linhas(true),{q,pais:cc,plat,vol:volMin,cpc:cpcMax,av:S.av}).R,S.filtro);
    $('grid').classList.remove('modo-lista','modo-mapa');$('grid').classList.add('modo-nichos');
    document.querySelectorAll('.vtog [data-v]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===S.vista));
    $('listT').textContent='Nichos lado a lado';$('count').textContent=Rn.length?`${fmt(Rn.length)} ${pl(Rn.length,'produto')}`:'';
    $('grid').innerHTML=nichosH(Rn,{cc,vp,cp});$('mais').hidden=true;return;
  }
  $('grid').classList.remove('modo-nichos');
  if(!R.length){
    const t=$('q').value.trim();
    if(S.filtro==='fav'&&!t){$('grid').innerHTML=`<div class="empty"><h3>Sua lista tá vazia</h3><p>Toca na estrela ☆ de um produto pra guardar aqui os que você quer testar. Fica salvo na sua conta.</p></div>`;$('mais').hidden=true;return}
    if(fd&&!t){$('grid').innerHTML=`<div class="empty"><h3>Nada desse anunciante com esses filtros</h3><p>${esc(fd.slice(4))} aparece anunciando em produtos que estão fora dos filtros de agora. Tira algum filtro pra ver todos.</p>${LIMPA}</div>`;$('mais').hidden=true;return}
    if(S.filtro==='testes'&&!t){$('grid').innerHTML=`<div class="empty"><h3>Tua mesa de testes tá vazia</h3><p>Abre um produto e marca em que pé ele está: Quero testar, Testando, Escalando, Pausei ou Descartei. Dá pra anotar lance, página e o que funcionou. ${ondeSalva()[0].toUpperCase()+ondeSalva().slice(1)}.</p></div>`;$('mais').hidden=true;return}
    if((S.filtro==='mud'||fm)&&!t){$('grid').innerHTML=`<div class="empty"><h3>Nada mudou com esses filtros</h3><p>Aqui aparece o que mudou desde a coleta que você viu por último: selo novo, produto que entrou no radar e concorrência entrando ou saindo. Tira algum filtro pra ver tudo.</p></div>`;$('mais').hidden=true;return}
    if(S.filtro==='saia'&&!t){$('grid').innerHTML=`<div class="empty"><h3>Nenhum lançamento com esses filtros</h3><p>Aqui aparecem os produtos lançados nos últimos meses: quem foi ativado na plataforma há pouco ou começou a ser procurado no Google agora. Tira algum filtro pra ver todos.</p></div>`;$('mais').hidden=true;return}
    if(S.filtro==='ar'&&!t){$('grid').innerHTML=`<div class="empty"><h3>Nenhum produto no ar há 2+ semanas com esses filtros</h3><p>Aqui aparecem os produtos com selo Vale testar ou Com cautela que têm anunciante pagando clique em todas as coletas das últimas 2 semanas ou mais. Tira algum filtro pra ver todos.</p>${LIMPA}</div>`;$('mais').hidden=true;return}
    if(S.filtro==='fora'&&!t){$('grid').innerHTML=`<div class="empty"><h3>Nenhum produto fora dos catálogos nesses filtros</h3><p>Aqui aparecem os produtos que têm anunciante rodando mas não estão em nenhuma plataforma aberta. Tira algum filtro pra ver todos.</p></div>`;$('mais').hidden=true;return}
    if(S.filtro==='aprov'&&!t){$('grid').innerHTML=`<div class="empty"><h3>Nenhuma oferta com aprovação nesses filtros</h3><p>Aqui aparecem as ofertas que a rede só libera depois que o gerente aprova. Tira algum filtro pra ver todas.</p></div>`;$('mais').hidden=true;return}
    if(S.filtro==='novo'&&!t){$('grid').innerHTML=`<div class="empty"><h3>Nenhum produto novo com esses filtros</h3><p>Os produtos que entram no radar aparecem aqui por uma semana depois da coleta em que entraram.</p></div>`;$('mais').hidden=true;return}
    // parecidos no radar inteiro (ignora os filtros): erro de digitacao ou produto escondido por filtro
    const par=t?Object.keys(S.products).map(n=>[n,notaNome(n,t)]).filter(x=>x[1]>=40).sort((a,b)=>b[1]-a[1]).slice(0,4).map(x=>x[0]):[];
    const sug=par.length?`<p class="quis">Você quis dizer: ${par.map(n=>`<button type="button" data-p="${esc(n)}">${esc(n)}</button>`).join('')}</p>`:'';
    $('grid').innerHTML=t?`<div class="empty">${par.length?`<h3>Nada com “${esc(t)}” nesses filtros</h3>${sug}<p>Ou pede pra gente espiar esse nome: o robô passa a medir na próxima coleta (segunda ou quinta).</p>`:`<h3>“${esc(t)}” ainda não tá no radar</h3><p>Pede pra gente espiar: o robô passa a medir essa palavra na próxima coleta (segunda ou quinta) e ela aparece aqui.</p>`}<button class="btn cob" type="button" id="pedir">Espiar “${esc(t)}”</button>${ligados>1?LIMPA:''}</div>`:
      ligados?`<div class="empty"><h3>Nenhum produto com esses filtros</h3><p>Os filtros ligados juntos não deixam nenhum produto passar. Tira um deles ou volta pra lista inteira.</p>${LIMPA}</div>`
      :`<div class="empty"><h3>Nada por aqui ainda</h3><p>Assim que o robô fizer a coleta, os produtos aparecem aqui.</p></div>`;
    $('mais').hidden=true;return;
  }
  $('grid').classList.toggle('modo-lista',S.vista==='lista');$('grid').classList.toggle('modo-mapa',S.vista==='mapa');
  document.querySelectorAll('.vtog [data-v]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===S.vista));
  if(S.vista==='mapa'){$('grid').innerHTML=mapaH(R);$('mais').hidden=true;return}   // o mapa mostra tudo de uma vez
  const pag=R.slice(0,S.limite);
  $('grid').innerHTML=S.vista==='lista'?listaH(pag):pag.map(card).join('');
  $('mais').hidden=R.length<=S.limite;
}

const favAria=n=>S.fav.has(n);
// nome com o trecho buscado marcado (so quando o texto aparece igual no nome)
function nomeH(n){
  const q=$('q').value.trim();const i=q.length>=2?n.toLowerCase().indexOf(q.toLowerCase()):-1;
  return i<0?esc(n):`${esc(n.slice(0,i))}<mark>${esc(n.slice(i,i+q.length))}</mark>${esc(n.slice(i+q.length))}`;
}
// numeros do pais escolhido no filtro (vazio sem filtro)
function paisTxt(n){
  const cc=$('paisf').value;if(!cc)return'';const d=S.products[n].c[cc]||{};
  return `${cname(cc)}: ${short(d.vol||0)}/mês${d.ads!=null?` · ${fmt(d.ads)} ${pl(d.ads,'anunciante')}`:''}`;
}
function listaH(R){
  const lin=x=>{const{n,s,v,m,d}=x;const a=ads(n);const pc=s.tot?Math.round(s.pct):null;const nO=ofertas(m).length;
    const sinal=m.sinal_venda!=null?(isGrav(m)?`<b>${nf(m.sinal_venda,1)}</b><small>gravity</small>`:`<b>US$ ${usd(m.sinal_venda)}</b><small>EPC</small>`):'—';
    return `<div class="lrow" data-p="${esc(n)}">
      <button type="button" class="lfav" data-fav="${esc(n)}" aria-pressed="${favAria(n)}" aria-label="${favAria(n)?'Tirar dos favoritos':'Favoritar'}">${favAria(n)?'★':'☆'}</button>
      <div class="lnm"><strong><button type="button" class="cnome" data-p="${esc(n)}">${nomeH(n)}</button></strong><small>${(te=>te?`<span class="lnew lteste ${te[1]}">${esc(te[0])}</span> `:'')(chipTeste(n))}${(pv=>pv?`<span class="lnew lprova" title="${esc(PROVA_TIT)}">${esc(pv)}</span> `:'')(provaTxt(n))}${(mu=>mu?`<span class="lnew lmud ${mu[1]}" title="${esc(mu[2])}">${esc(mu[0])}</span> `:'')(chipMudou(n))}${(sa=>sa?`<span class="lnew lsat ${sa.k}" title="${esc(satTit(sa))}">${esc(satChip(sa))}</span> `:'')(satDe(n,v))}${(pd=>pd?`<span class="lnew lprod" title="${esc(prodTit(pd))}">${esc(prodChip(pd))}</span> `:'')(prodDe(n))}${S.saia.has(n)?'<span class="lnew lsaia">🚀 lançamento</span> ':''}${temAprov(m)?`<span class="lnew laprov" title="${esc(APROV_TIT)}">🔒 pede aprovação</span> `:''}${foraCat(n)?`<span class="lnew lfora" title="${esc(FORA_TIT)}">🗝 fora dos catálogos</span> `:''}${S.novos.has(n)?'<span class="lnew">novo</span> ':''}${m.tipo==='ecommerce'?'🛒 ':''}${esc(m.plataforma||'—')}${nO>1?` <span class="lbest">+${nO-1}</span>`:''}${m.nome_confuso?' <span class="lwarn">⚠ nome confuso</span>':''}${restr(m)?' <span class="lwarn">'+restr(m)+'</span>':''}${paisTxt(n)?' <span class="lbest">'+esc(paisTxt(n))+'</span>':''}</small></div>
      <div class="lst">${selo(v)}${anel(notaDe(x),1)}</div>
      <div class="lc" data-l="Busca/anunc."><b class="lbig">${s.best?(s.best.ads===0?'livre':fmt(s.best.per)):'—'}</b><small>${s.best?esc(cname(s.best.cc)):'por anunciante'}</small></div>
      <div class="lc" data-l="Comprador"><b>${s.tot?short(s.clean):'—'} ${sparkSvg(m,44,14)}</b><small>${pc!=null?(100-pc)+'% comprador':'por mês'}</small></div>
      <div class="lc" data-l="Anunciantes"><b>${a!=null?fmt(a):'—'}${d>0?' <i class="up">▲'+fmt(d)+'</i>':d<0?' <i>▼'+fmt(-d)+'</i>':''}</b><small>anunciantes</small></div>
      <div class="lc" data-l="EPC/Gravity">${sinal}</div>
      <div class="lc" data-l="Comissão"><b>${m.payout?'US$ '+nf(m.payout,0):'—'}</b><small>por venda</small></div>
      <div class="lc" data-l="CPC">${(c=>c?`<b>US$ ${usd(c.cpc)}</b><small>${esc(cname(c.cc))}</small>`:'<b>—</b><small>sem dado</small>')(cpcRef(S.products[n],$('paisf').value))}</div>
    </div>`};
  return `<div class="lhead" aria-hidden="true"><span></span><span>Produto</span><span>Selo</span><span>Buscas por anunciante</span><span>Comprador</span><span>Anunciantes</span><span>EPC / gravity</span><span>Comissão</span><span>CPC</span></div>${R.map(lin).join('')}`;
}
function bigDoCard(s,m){
  if(s.best&&s.best.ads===0)return`<div class="big"><b>${short(s.best.vol)}</b><span>buscas/mês ${esc(emPais(s.best.cc))}<br>e nenhum anúncio encontrado</span></div>`;
  if(s.best)return`<div class="big"><b>${fmt(s.best.per)}</b><span>buscas pra cada anunciante<br>${esc(emPais(s.best.cc))}</span></div>`;
  if(s.clean)return`<div class="big"><b>${short(s.clean)}</b><span>buscas/mês de comprador<br>(pouca procura por país)</span></div>`;
  if(isGrav(m))return`<div class="big"><b>${esc(nf(m.sinal_venda,1))}</b><span>gravity na ClickBank<br>(quanto maior, mais afiliado vendendo)</span></div>`;
  if(m.sinal_venda!=null)return`<div class="big"><b>${esc(usd(m.sinal_venda))}</b><span>dólares por clique pro afiliado<br>(EPC na ${esc(m.plataforma||'plataforma')}, não é o preço)</span></div>`;
  return`<div class="big"><span>O robô ainda não mediu esse produto.</span></div>`;
}
function card(x){
  const{n,s,v,m,d}=x;const cw=s.tot?Math.round(s.clean/s.tot*100):0;const O=ofertas(m);
  const chips=[];
  const te=chipTeste(n);if(te)chips.push(`<span class="chip teste ${te[1]}">${esc(te[0])}</span>`);
  const pv=provaTxt(n);if(pv)chips.push(`<span class="chip prova" title="${esc(PROVA_TIT)}">${esc(pv)}</span>`);   // prova de venda entre clientes
  const mu=chipMudou(n);if(mu)chips.push(`<span class="chip mud ${mu[1]}" title="${esc(mu[2])}">${esc(mu[0])}</span>`);
  if(S.saia.has(n))chips.push(chip(saiaTxt(S.saia.get(n)),'saia'));
  if(S.novos.has(n))chips.push(chip('novo no radar','novo'));
  // fase da procura como nos buscadores de tendencia: explodindo (+100%), subindo, caindo, passou do pico
  const tt=fase(m);if(tt&&(tt.k==='up'||tt.k==='down'))chips.push(chip(`${tt.rot==='explodindo'?'🚀 explodindo':tt.k==='up'?'▲ escalando':tt.rot==='passou do pico'?'▼ passou do pico':'▼ em queda'}${tt.pct!=null?' '+pctTxt(tt.pct):''}`,tt.k==='up'?'up':'queda'));
  const pd=prodDe(n);if(pd)chips.push(`<span class="chip prod" title="${esc(prodTit(pd))}">${esc(prodChip(pd))}</span>`);   // monitor do produtor (js/produtor.js)
  const sa=satDe(n,v);if(sa)chips.push(`<span class="chip satur ${sa.k}" title="${esc(satTit(sa))}">${esc(satChip(sa))}</span>`);   // alerta de saturacao (js/saturacao.js)
  const pt=paisTxt(n);if(pt)chips.push(chip(pt,'best'));
  const cr=cpcRef(S.products[n],$('paisf').value);if(cr)chips.push(chip(`CPC ~US$ ${usd(cr.cpc)} · ${cname(cr.cc)}`,'cpc'));
  if(m.sinal_venda!=null&&s.best&&!ehCarrinho(m))chips.push(chip(sinalTxt(m)));
  const cv=convRede(m);if(cv)chips.push(`<span class="chip conv${convForte(cv)?' forte':''}" title="${esc(convTit(cv))}">${esc(convTxt(cv))}</span>`);   // o mais perto do checkout que a rede publica
  if(m.tipo==='ecommerce')chips.push(chip('🛒 e-commerce'));
  if(m.nome_confuso)chips.push(chip('⚠ nome confuso','alerta'));
  if(temAprov(m))chips.push(`<span class="chip aprov" title="${esc(APROV_TIT)}">🔒 pede aprovação do gerente</span>`);
  if(foraCat(n))chips.push(`<span class="chip fora" title="${esc(FORA_TIT)}">🗝 fora dos catálogos</span>`);
  if(restr(m))chips.push(`<span class="chip alerta" title="${esc(restricaoBruta(m))}">${restr(m)}</span>`);
  if(m.trending)chips.push(chip('Trending '+nf(m.trending,1)));
  const a=ads(n);if(a!=null)chips.push(chip(`${fmt(a)} ${pl(a,'anunciante')}${d>0?' ▲ +'+fmt(d):d<0?' ▼ '+fmt(d):''}`,d>0?'up':''));
  const strip=s.tot?`<div><div class="strip" role="img" aria-label="${cw}% comprador, ${100-cw}% afiliado"><i class="c" style="width:${cw}%"></i><i class="n" style="width:${100-cw}%"></i></div><div class="scap"><span>${cw}% comprador · ${100-cw}% afiliado · ${short(s.clean)} buscas/mês</span>${sparkSvg(m)}</div></div>`:'';
  const multi=O.length>1;
  // o card inteiro abre o produto no clique; pro teclado, o botao e o nome (botao dentro de botao confunde leitor de tela)
  return `<article class="card" data-p="${esc(n)}">
    <div class="chead">${anel(notaDe(x))}<span class="chip${multi?' best':''}" title="${multi?'Melhor oferta na '+esc(m.plataforma)+'. Também em: '+esc(O.slice(1).map(o=>o.plataforma).join(', ')):''}">${multi?'★ '+esc(m.plataforma)+' +'+(O.length-1):esc(m.plataforma||'—')}</span>${selo(v)}</div>
    <h3><button type="button" class="cnome" data-p="${esc(n)}">${nomeH(n)}</button></h3>${strip}${bigDoCard(s,m)}${refCardH(n,m.campeao,m.prints)}<div class="cfoot">${chips.join('')}</div>
    <div class="cact"><button type="button" class="fav" data-fav="${esc(n)}" aria-pressed="${favAria(n)}">${favAria(n)?'★ Favoritado':'☆ Favoritar'}</button><button type="button" class="cmpb" data-cmp="${esc(n)}" aria-pressed="${naComparacao(n)}" title="Comparar lado a lado (até 3)">${naComparacao(n)?'⇄ Na comparação':'⇄ Comparar'}</button>${S.vistos&&S.vistos.has(n)?'<span class="cvisto" title="Você já abriu esse produto">visto</span>':''}</div></article>`;
}
