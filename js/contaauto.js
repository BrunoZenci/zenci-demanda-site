// Conta ligada: o Script que o assinante cola uma vez na conta do Google Ads (js/gestorauto.js) manda todo dia os
// números dos últimos 14 dias, e aqui o painel junta tudo sozinho: acha o produto de cada campanha pelo nome
// (ou pelo que o assinante escolheu), monta a ordem do dia de cada produto com a mesma régua do Piloto (pausar,
// negativar, baixar ou subir lance, escalar, próximo país), soma o dia de ontem e diz se o corte é orçamento ou lance
// pela parcela de impressões. Avisa quando o Script para de mandar. Só lê: não muda nada na conta.
import {S} from './state.js';
import {esc,fmt,load,save,toast} from './util.js';
import {nomeKw} from './kit.js?v=22';
import {juntar,decidir,negativasDe,proximos,comReal,dadosPiloto,guardarOrdem} from './piloto.js?v=88';
import {ordemDoDia,porDia,paisDaCampanha} from './gestor.js?v=9';
import {leituraParcela} from './parcela.js?v=4';
import {autoLigado,scriptAds,paraRelatorio,carregarDaConta,chaveNova} from './gestorauto.js?v=3';

const KV='zs_campprod';   // {campanha: produto} escolhido pelo assinante; '-' = não é de produto
const KD='zs_contaoff';   // "agora não" no convite de ligar a conta
const KG='zs_contager';   // dia em que gerou o script (pra mostrar "esperando o primeiro envio")
const H=36e5;
export const PARADO_H=30;   // o Script roda 1x por dia: mais de 30 h sem envio = parou

const vinculos=()=>{const v=load(KV,{});return v&&typeof v==='object'&&!Array.isArray(v)?v:{}};
export function vincular(camp,n){const v=vinculos();if(n)v[camp]=n;else delete v[camp];save(KV,v)}

// palavras do nome do produto (3+ letras) que precisam estar no nome da campanha
const pedacos=n=>String(nomeKw(n)||n).toLowerCase().split(/\s+/).filter(x=>x.length>=3);
export function produtoDaCampanha(camp,nomes,V=vinculos()){
  if(Object.prototype.hasOwnProperty.call(V,camp))return V[camp]==='-'?'-':(nomes.includes(V[camp])?V[camp]:null);
  const c=String(camp).toLowerCase();let melhor=null,tam=0;
  for(const n of nomes){const p=pedacos(n);if(!p.length||!p.every(x=>c.includes(x)))continue;const t=p.join(' ').length;if(t>tam){melhor=n;tam=t}}
  return melhor;
}

// rows do banco (ou da demo) -> conta lida: último envio, moeda, ontem, produtos e campanhas sem produto
export function lerConta(rows,nomes,{V=vinculos()}={}){
  const R=rows||[];
  const env=R.filter(r=>r.rel==='env').reduce((a,r)=>!a||r.em>a.em?r:a,null);
  const ult=R.reduce((a,r)=>r.em>a?r.em:a,'');
  const mo=new Map();for(const r of R)if(r.moeda)mo.set(r.moeda,(mo.get(r.moeda)||0)+1);
  const moeda=[...mo].sort((a,b)=>b[1]-a[1])[0]?.[0]||'';
  const camps=new Map();   // nome -> {custo, conv, cliques}
  const base=R.some(r=>r.rel==='camp')?'camp':'kw';
  for(const r of R){if(r.rel!==base||!r.campanha)continue;const a=camps.get(r.campanha)||{campanha:r.campanha,custo:0,conv:0,cliques:0};a.custo+=+r.custo||0;a.conv+=+r.conv||0;a.cliques+=+r.cliques||0;camps.set(r.campanha,a)}
  const prods={},soltas=[];
  for(const c of camps.values()){
    const n=produtoDaCampanha(c.campanha,nomes,V);
    if(n==='-')continue;
    if(!n){soltas.push(c);continue}
    (prods[n]=prods[n]||{n,camps:[]}).camps.push(c.campanha);
  }
  soltas.sort((a,b)=>b.custo-a.custo);
  // ontem = o último dia completo que veio (o Script pede os 14 dias antes de hoje)
  const dias=[...new Set(R.filter(r=>r.rel===base).map(r=>String(r.dia)))].sort();
  const dOnt=dias[dias.length-1]||'';
  const ont=R.filter(r=>r.rel===base&&String(r.dia)===dOnt).reduce((a,r)=>({custo:a.custo+(+r.custo||0),conv:a.conv+(+r.conv||0)}),{custo:0,conv:0});
  const nCamp=new Set(R.filter(r=>r.rel===base&&String(r.dia)===dOnt).map(r=>r.campanha)).size;
  return{env,em:env?env.em:ult,moeda,ontem:{dia:dOnt,...ont,camps:nCamp},prods:Object.values(prods),soltas,total:camps.size};
}

// parcela de impressões dos últimos 7 dias das campanhas do produto (média pesada pelas impressões)
export function parcelaDe(rows,camps){
  const L=(rows||[]).filter(r=>r.rel==='camp'&&camps.includes(r.campanha));
  if(!L.length)return null;
  const fim=L.reduce((a,r)=>String(r.dia)>a?String(r.dia):a,''),ini=new Date(Date.parse(fim+'T00:00:00Z')-6*864e5).toISOString().slice(0,10);
  const M=new Map();
  for(const r of L){if(String(r.dia)<ini)continue;const a=M.get(r.campanha)||{camp:r.campanha,impr:0,custo:0,w:{is:[0,0],orc:[0,0],cls:[0,0]}};
    const w=+r.imp||0;a.impr+=w;a.custo+=+r.custo||0;
    for(const[k,f]of[['is','parc'],['orc','perd_orc'],['cls','perd_rank']])if(r[f]!=null&&r[f]!==''){a.w[k][0]+=(+r[f])*w;a.w[k][1]+=w}
    M.set(r.campanha,a)}
  const linhas=[...M.values()].map(a=>{const m=k=>a.w[k][1]?a.w[k][0]/a.w[k][1]:null;return{camp:a.camp,impr:a.impr,custo:a.custo,is:m('is'),orc:m('orc'),cls:m('cls')}})
    .filter(l=>l.is!=null||l.orc!=null||l.cls!=null).sort((a,b)=>b.custo-a.custo);
  return linhas.length?{linhas}:null;
}

// ordem do dia de um produto, com a régua do Piloto
export function ordemDoProduto(P,rows,{com0,cot=1,gd={},taxa=0,prox=null,cc=null}={}){
  const com=comReal(com0,+gd.reemb||0,taxa);
  if(!com)return{n:P.n,falta:'com'};
  const kw=paraRelatorio(rows,'kw',P.camps),termo=paraRelatorio(rows,'termo',P.camps);
  if(!kw&&!termo)return{n:P.n,falta:'dados'};
  const kws=kw?juntar(kw.linhas,cot):[],ter=termo?juntar(termo.linhas,cot):[];
  const lista=kws.length?kws:ter;
  const tot=lista.reduce((a,k)=>({custo:a.custo+k.custo,vendas:a.vendas+k.vendas,cliques:a.cliques+k.cliques}),{custo:0,vendas:0,cliques:0});
  const neg=ter.length?negativasDe(ter,P.n):[];
  const pr=prox||proximos(P.n).map(p=>p.x);
  const ccC=cc||gd.cc||paisDaCampanha(P.n);
  const O=ordemDoDia({n:P.n,lista,neg,tot,com,dec:k=>decidir(k,com),trava:+gd.trava||0,dias:porDia((kw||termo).linhas,cot),cc:ccC,prox:pr,chk:+gd.chk||0});
  const par=leituraParcela(parcelaDe(rows,P.camps),{escalar:O.c==='e',parar:O.c==='p',prox:O.pais?O.pais.cc:''});
  return{n:P.n,O,tot,com,lucro:tot.vendas*com-tot.custo,par,camps:P.camps};
}

// o Script parou? (horas desde o último envio)
export function saude(em,agora=Date.now()){
  if(!em)return{st:'nunca'};
  const h=(agora-Date.parse(em))/H;
  return{st:h>=PARADO_H?'parado':'ok',h};
}

/* ---------- carga (banco ou demo) ---------- */
let MEM=null,carregando=null;
export const contaCache=()=>MEM;
export function limparConta(){MEM=null;carregando=null}
export function carregarConta(){
  if(MEM)return Promise.resolve(MEM);
  if(carregando)return carregando;
  if(S.demo){MEM={rows:null,demo:true};return Promise.resolve(MEM)}   // os produtos da demo chegam no painelContaH
  if(!autoLigado()||!S.sb||!S.email)return Promise.resolve({rows:null,off:true});   // sem guardar: o painel liga antes do login e da demo, e pede de novo depois
  carregando=carregarDaConta().then(r=>{MEM=r.rows?{rows:r.rows}:{rows:null,vazio:!!r.vazio,erro:r.vazio?'':r.erro};carregando=null;return MEM});
  return carregando;
}

// demo: uma conta fictícia com 3 produtos da tela e uma campanha sem produto, lida hoje cedo
let DEMO_NOMES=[];
export function nomesDemo(L){DEMO_NOMES=(L||[]).slice(0,3)}
export function demoRows(nomes=DEMO_NOMES,hoje=new Date()){
  const R=[],d=i=>new Date(hoje.getTime()-i*864e5).toISOString().slice(0,10);
  const em=new Date(hoje.getTime()-((hoje.getHours()>=8?hoje.getHours()-7:1)*H)).toISOString();
  const add=(rel,i,camp,txt,cor,cli,custo,conv,imp,x={})=>R.push({rel,dia:d(i),campanha:camp,txt,corresp:cor,cliques:cli,custo,conv,imp,moeda:'USD',em,...x});
  const kw=n=>String(nomeKw(n)||n).toLowerCase();
  const [a,b,c]=nomes;
  if(a){const camp=`${a} · US`,k=kw(a);   // vende dentro da meta nos 3 últimos dias, perde busca por orçamento
    for(let i=14;i>=1;i--){const cli=i<=3?28:18,custo=i<=3?96:62,conv=i<=3?2:(i%3===0?1:0);
      add('kw',i,camp,`${k} review`,'EXACT',cli,custo,conv,cli*9);
      add('camp',i,camp,'campanha','',cli,custo,conv,cli*9,{estado:'ENABLED',orc:100,parc:.52,perd_orc:.36,perd_rank:.12})}}
  if(b){const camp=`${b} · Search`,k=kw(b);   // lucra pouco e tem termo de quem já comprou gastando
    for(let i=14;i>=1;i--){add('kw',i,camp,`${k} review`,'PHRASE',9,21,i===4||i===9?1:0,80);
      add('camp',i,camp,'campanha','',11,27,i===4||i===9?1:0,95,{estado:'ENABLED',orc:30,parc:.71,perd_orc:.04,perd_rank:.25})}
    for(const i of [2,5,7,11])add('termo',i,camp,`${k} login`,'NEAR_PHRASE',2,6,0,20);
    add('termo',4,camp,`${k} review`,'EXACT',9,21,1,80);add('termo',9,camp,`${k} review`,'EXACT',9,21,1,80)}
  if(c){const camp=`${c} · teste`,k=kw(c);   // gastou 3x a meta sem venda
    for(let i=14;i>=1;i--){add('kw',i,camp,`${k} review`,'EXACT',8,26,0,70);add('camp',i,camp,'campanha','',8,26,0,70,{estado:'ENABLED',orc:30,parc:.8,perd_orc:.02,perd_rank:.18})}}
  for(let i=14;i>=1;i--)add('camp',i,'Teste marca própria','campanha','',3,4,0,40,{estado:'ENABLED',orc:5,parc:.9,perd_orc:0,perd_rank:.1});
  R.push({rel:'env',dia:d(0),campanha:'',txt:'script',corresp:'v2',cliques:R.length,custo:0,conv:0,imp:0,moeda:'USD',em});
  return R;
}

/* ---------- tela ---------- */
const dinheiro=(v,m)=>{try{return new Intl.NumberFormat('pt-BR',{style:'currency',currency:m||'USD',maximumFractionDigits:v>=100?0:2}).format(v)}catch(e){return(m||'')+' '+fmt(Math.round(v))}};
const us=v=>dinheiro(v,'USD');
const dm=d=>d?`${d.slice(8,10)}/${d.slice(5,7)}`:'';
const hora=em=>{try{const t=new Date(em),h=new Date();const mesmo=t.toDateString()===h.toDateString();return(mesmo?'hoje':`em ${dm(t.toISOString().slice(0,10))}`)+' às '+t.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}catch(e){return''}};

function linhaProduto(X,ex){
  if(X.falta==='com')return`<li class="gl a"><button type="button" data-p="${esc(X.n)}" data-gopil="1"><b>${esc(X.n)}</b><span>Põe a comissão no Piloto</span><small>Sem a comissão por venda não dá pra saber se dá lucro.</small></button></li>`;
  if(X.falta==='cot')return`<li class="gl a"><button type="button" data-p="${esc(X.n)}" data-gopil="1"><b>${esc(X.n)}</b><span>Põe a cotação no Piloto</span><small>A conta não é em dólar: põe uma vez quanto vale 1 dólar.</small></button></li>`;
  if(X.falta)return'';
  const O=X.O,t=X.tot;
  const res=`14 dias: ${us(t.custo)} gastos, ${fmt(t.vendas)} ${t.vendas===1?'venda':'vendas'}, ${X.lucro>=0?'lucro':'prejuízo'} de ${us(Math.abs(X.lucro))}`;
  const pf=X.par&&X.par.frases[0]?` · 📈 ${X.par.frases[1]||X.par.frases[0]}`:'';
  const bt=O.cp?`<p class="kcsv gcbt"><button type="button" class="kbtn" data-cp="${esc(O.cp)}">${esc(O.cpRot)}</button></p>`:'';
  return`<li class="gl ${O.c}"><button type="button" data-p="${esc(X.n)}" data-gopil="1"><b>${esc(X.n)}</b><span>${esc(O.t)}</span><small>${esc(O.p)}</small><small class="gcres">${esc(res+pf)}</small></button>${bt}</li>`;
}

function soltaH(c,nomes,moeda){
  const ops=nomes.map(n=>`<option value="${esc(n)}">${esc(n)}</option>`).join('');
  return`<li class="gsolta"><span>Campanha <b>${esc(c.campanha)}</b> (${esc(dinheiro(c.custo,moeda))} em 14 dias) não tem produto do ZenSpy no nome.</span> <label>De qual produto é? <select data-cvinc="${esc(c.campanha)}"><option value="">escolher</option><option value="-">não é de produto</option>${ops}</select></label></li>`;
}

// convite pra ligar a conta (logado, sem dados): gera a chave e copia o script já pronto
export function convidarH(){
  const ger=load(KG,'');
  const esperando=ger?`<p class="cnote">Script gerado em ${esc(dm(ger))}. Ainda não chegou nada: no Google Ads, abre <b>Scripts</b>, confere se ele está com frequência <b>Diariamente</b> e se a última execução deu certo (link <b>Registros</b>). <button type="button" class="kbtn" data-crecarr>conferir agora</button></p>`:'';
  return`<div class="gfaixa gconta gliga"><p class="agkick">📡 Liga a tua conta do Google Ads em 1 minuto</p>
  <p>O ZenSpy lê a conta todo dia e te entrega aqui a ordem do dia de cada produto: o que pausar, que negativa pôr, onde escalar e quando levar pro próximo país. Sem baixar relatório. O script só lê: não pausa, não muda lance, não cria nada.</p>
  <p class="kcsv"><button type="button" class="kbtn on" data-cgera>🔑 Gerar e copiar o meu script</button> <button type="button" class="kbtn" data-cdesl>agora não</button></p>
  <div class="gcpassos" hidden><ol><li>No Google Ads, abre <b>Ferramentas → Ações em massa → Scripts</b> e toca no <b>+</b> (Novo script).</li>
  <li>Apaga o que vier na caixa, cola o script (já está copiado, com a tua chave) e toca em <b>Autorizar</b>.</li>
  <li>Toca em <b>Executar</b> uma vez. Depois, em <b>Frequência</b>, escolhe <b>Diariamente</b> e salva.</li></ol>
  <p class="cnote">Se ao autorizar o Google disser que o app está bloqueado (<i>This app is blocked</i>), autoriza com a conta do Google que administra o Google Ads; em conta de empresa, quem cuida dela pode liberar.</p>
  <p class="cnote">Pronto. Volta aqui depois de executar: a ordem do dia aparece neste lugar. Se a cópia não funcionou, copia daqui:</p>
  <textarea class="gcscript" readonly rows="4" aria-label="Script do ZenSpy pro Google Ads"></textarea>
  <p class="kcsv"><button type="button" class="kbtn" data-crecarr>já executei, conferir</button></p>
  <p class="cnote">A chave dentro do script é a senha dele: não manda pra ninguém. Pra parar, pausa o script ou apaga a chave no botão 🤖 IA.</p></div>${esperando}</div>`;
}

// faixa do painel: a conta lida, com a ordem do dia de cada produto
export function contaH(C,nomes,{ex=false}={}){
  const L=lerConta(C.rows,nomes);
  const sd=saude(L.em);
  const gd=n=>dadosPiloto(n),taxa=+load('zs_taxa',0)||0,cot=L.moeda&&L.moeda!=='USD'?(+load('zs_cot',0)||0):1;
  const itens=L.prods.map(P=>{
    if(!cot)return{n:P.n,falta:'cot'};
    const g=gd(P.n),com0=+g.com||+((S.meta[P.n]||{}).payout)||0;
    return ordemDoProduto(P,C.rows,{com0,cot,gd:g,taxa});
  });
  const ord={p:0,r:1,e:2,a:3};
  itens.sort((a,b)=>(a.O?ord[a.O.c]:4)-(b.O?ord[b.O.c]:4)||((b.tot||{}).custo||0)-((a.tot||{}).custo||0));
  const fazer=itens.filter(x=>x.O&&x.O.c!=='a').length;
  const ont=L.ontem.dia?`<p class="gcontem">${esc(dm(L.ontem.dia))}: ${esc(dinheiro(L.ontem.custo,L.moeda||'USD'))} gastos e ${fmt(Math.round(L.ontem.conv*10)/10)} ${Math.round(L.ontem.conv)===1?'venda':'vendas'} em ${fmt(L.ontem.camps)} ${L.ontem.camps===1?'campanha':'campanhas'}.</p>`:'';
  const aviso=sd.st==='parado'?`<p class="gcaviso">⚠ O script não manda nada desde ${esc(hora(L.em))}. No Google Ads, abre <b>Scripts</b> e confere se ele está ativo, com frequência <b>Diariamente</b>, e se a última execução deu erro (link <b>Registros</b>). A ordem abaixo é de números velhos.</p>`:'';
  const tit=fazer?`${fazer} ${fazer===1?'produto pede':'produtos pedem'} uma ação hoje`:itens.length?'Nada pra mexer hoje':'Nenhuma campanha com produto do ZenSpy ainda';
  return`<div class="gfaixa gconta"><p class="agkick">📡 Tua conta do Google Ads${ex?' (exemplo)':''} <small>${L.em?`lida ${esc(hora(L.em))}`:''}</small></p>
  <p class="gctit"><b>${esc(tit)}</b></p>${ont}${aviso}
  ${itens.length?`<ul>${itens.map(x=>linhaProduto(x,ex)).join('')}</ul>`:''}
  ${L.soltas.length?`<ul class="gsoltas">${L.soltas.slice(0,3).map(c=>soltaH(c,nomes,L.moeda)).join('')}</ul>`:''}
  <p class="cnote">Números que o script mandou da tua conta (só leitura). Cada ordem usa a comissão do Piloto e a mesma régua dele; uma mudança por vez e uns 3 dias pra ver o efeito.${ex?' Na tua conta, vêm os teus números todo dia.':''}</p></div>`;
}

// o que o painel mostra: faixa da conta, convite ou nada
export function painelContaH(nomes){
  const C=MEM;
  if(!C)return'';
  if(C.demo){if(!C.rows&&nomes&&nomes.length){nomesDemo(nomes);C.rows=demoRows(nomes)}return C.rows?contaH(C,Object.keys(S.products),{ex:true}):''}
  if(C.rows&&C.rows.length)return contaH(C,Object.keys(S.products));
  if(C.off||load(KD,0))return'';
  return convidarH();
}
// produtos que a faixa da conta já cobre (a faixa antiga de ordens não repete esses)
export function cobertos(){
  const C=MEM;if(!C||!C.rows||!C.rows.length)return[];
  return lerConta(C.rows,Object.keys(S.products)).prods.map(p=>p.n);
}
// guarda a ordem de cada produto lido (Ordem da semana e Continuar leem de lá)
export function guardarOrdens(){
  const C=MEM;if(!C||C.demo||!C.rows||!C.rows.length)return 0;
  const L=lerConta(C.rows,Object.keys(S.products)),cot=L.moeda&&L.moeda!=='USD'?(+load('zs_cot',0)||0):1;if(!cot)return 0;
  const hj=new Date().toISOString().slice(0,10),taxa=+load('zs_taxa',0)||0;let k=0;
  for(const P of L.prods){const g=dadosPiloto(P.n),X=ordemDoProduto(P,C.rows,{com0:+g.com||+((S.meta[P.n]||{}).payout)||0,cot,gd:g,taxa});
    if(X.O&&!(g.ordem&&g.ordem.em===hj&&g.ordem.t===X.O.t)){guardarOrdem(P.n,{t:X.O.t,c:X.O.c,em:hj,auto:1});k++}}
  return k;
}

async function gerar(box,rerender){
  const b=box.querySelector('[data-cgera]');if(b)b.disabled=true;
  if(S.demo){const sc=scriptAds();mostrarPassos(box,sc);await copiar(sc);toast('Na demo, o script vem sem chave. Na tua conta, ele já vem com a tua chave.');if(b)b.disabled=false;return}
  const r=await chaveNova();
  if(r.erro){toast(r.erro);if(b)b.disabled=false;return}
  const sc=scriptAds(r.chave);
  save(KG,new Date().toISOString().slice(0,10));
  mostrarPassos(box,sc);
  toast(await copiar(sc)?'Script copiado, já com a tua chave. Agora cola no Google Ads.':'Copia o script da caixa e cola no Google Ads.');
}
function mostrarPassos(box,sc){const p=box.querySelector('.gcpassos');if(!p)return;p.hidden=false;const t=p.querySelector('textarea');if(t)t.value=sc}
async function copiar(t){try{await navigator.clipboard.writeText(t);return true}catch(e){return false}}
export async function gerarECopiar(){   // botão do Piloto
  if(S.demo){await copiar(scriptAds());toast('Na demo, o script vem sem chave. Na tua conta, ele já vem com a tua chave.');return}
  const r=await chaveNova();if(r.erro){toast(r.erro);return}
  save(KG,new Date().toISOString().slice(0,10));
  toast(await copiar(scriptAds(r.chave))?'Script copiado, já com a tua chave. Agora cola no Google Ads.':'Não consegui copiar. Usa o botão 📡 Ligar a conta no painel.');
}

// cliques e escolhas na faixa (el = o bloco do painel)
export function ligarConta(el,rerender){
  el.addEventListener('click',e=>{
    const g=e.target.closest('[data-cgera]');if(g){gerar(g.closest('.gconta'),rerender);return}
    if(e.target.closest('[data-cdesl]')){save(KD,1);rerender();toast('Tudo bem. Dá pra ligar depois pelo Piloto, no passo 4.');return}
    if(e.target.closest('[data-crecarr]')){limparConta();carregarConta().then(C=>{rerender();toast(C.rows&&C.rows.length?'Chegou! A ordem do dia está no painel.':'Ainda não chegou nada. Executa o script uma vez no Google Ads e confere de novo.')});return}
  });
  el.addEventListener('change',e=>{
    const s=e.target.closest('[data-cvinc]');if(!s||!s.value)return;
    vincular(s.dataset.cvinc,s.value);rerender();
    toast(s.value==='-'?'Certo, essa campanha fica fora da ordem do dia.':`Campanha ligada a ${s.value}.`);
  });
}
