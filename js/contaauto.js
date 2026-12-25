// Conta ligada: o Script que o assinante cola uma vez na conta do Google Ads (js/gestorauto.js) manda todo dia os
// números dos últimos 14 dias, e aqui o painel junta tudo sozinho: acha o produto de cada campanha pelo nome
// (ou pelo que o assinante escolheu), monta a ordem do dia de cada produto com a mesma régua do Piloto (pausar,
// negativar, baixar ou subir lance, escalar, próximo país), soma o dia de ontem e diz se o corte é orçamento ou lance
// pela parcela de impressões. Avisa quando o Script para de mandar. Só lê: não muda nada na conta.
// Piloto automático (config pilotoAuto): cada ordem que dá pra aplicar ganha "✅ Aplicar na conta". O assinante
// confere o que vai mudar, aprova, e a linha vai pra gestor_acoes; o Script (SO_LER = false) aplica na próxima
// execução e devolve o resultado, que aparece aqui. Sem o clique do assinante nada muda na conta.
// Freio automático (config freioAuto, js/freio.js): o assinante liga uma vez por produto e o script pausa sozinho as
// campanhas quando o prejuízo chega na trava do Piloto.
import {S} from './state.js';
import {esc,fmt,load,save,toast,cname} from './util.js';
import {nomeKw,titulos,NEGATIVAS} from './kit.js?v=59';
import {juntar,decidir,negativasDe,proximos,comReal,dadosPiloto,guardarOrdem,termosQueVenderam,guardarCom} from './piloto.js?v=145';
import {ordemDoDia,porDia,paisDaCampanha} from './gestor.js?v=39';
import {leituraParcela} from './parcela.js?v=31';
import {autoLigado,pilotoLigado,freioLigado,acelLigado,metaLigado,polLigado,mudLigado,funLigado,geoLigado,horLigado,rasLigado,netLigado,qsLigado,titLigado,apaLigado,scriptAds,paraRelatorio,carregarDaConta,chaveNova} from './gestorauto.js?v=32';
import {freioH,demoFreios,planoFreio,scriptFreia} from './freio.js?v=3';
import {lerPoliticas,politicaH,textoSocorro,demoPoliticas} from './politica.js?v=3';
import {lerMudancas,mudouH,demoMudancas,acaoDesfazer} from './gmexeu.js?v=4';
import {lerFunil,funilH,demoFunil} from './foradoar.js?v=2';
import {lerForaPais,foraPaisH,demoForaPais,acaoPresenca} from './forapais.js?v=2';
import {lerAparelhos,aparelhoH,demoAparelhos,acaoAparelho} from './aparelho.js?v=3';
import {lerHorarios,horarioH,demoHorarios,acaoHorario} from './horario.js?v=2';
import {lerRedes,redesH,demoRedes,acaoRede,scriptRede} from './redes.js?v=2';
import {lerQualidade,qualidadeH,demoQualidade} from './qualidade.js?v=1';
import {lerTitulos,titulosH,demoTitulos,trocas,acaoTitulo,scriptTitulo} from './titfracos.js?v=10';
import {lerRastreio,rastreioH,demoRastreio} from './rastreio.js?v=13';
import {lerParadas,paradasH,demoParadas} from './naoaparece.js?v=1';
import {irmaosDe,irmaosH} from './irmao.js?v=1';
import {aiMaxDe,aiMaxH} from './aimaxconta.js?v=29';
import {lerQuedas,quedasH,demoQuedas} from './caiuconta.js?v=2';
import {lerPrecoErrado,precoErradoH,acaoPreco,dadosProduto,demoPreco,scriptFixado} from './precoanuncio.js?v=10';
import {carregarFicha} from './pagina.js?v=47';
import {lerValor,valorH,demoValor} from './lancevalor.js?v=1';
import {checkoutTroca,precoTroca} from './produtor.js?v=3';
import {delta} from './stats.js?v=14';
import {limpezaDe,limpezaH,acoesDaLimpeza,negativasFeitas,ehLimpeza} from './limpeza.js?v=50';
import {aprendizado} from './levar.js?v=41';
import {bonsDe,bonsH,acaoDosBons,palavrasFeitas,ehBons} from './bons.js?v=43';
import {comuContaDe,comuContaH,acaoComuNeg,acaoComuPal,ehComu} from './comuconta.js?v=1';
import {lerGanchos,ganchosH,acaoGancho,paisDoNome,demoGanchosAds} from './ganchos.js?v=2';
import {brigaMarca,marcaContaH} from './produtormarca.js?v=1';
import {mesQueVemConta,mesQueVemH} from './proxmes.js?v=1';
import {dadosExtra} from './api.js?v=18';
import {lerBloqueios,bloqueiosH,demoBloqueios} from './negbloqueia.js?v=1';
import {lerGastoCego,gastoCegoH,demoGastoCego} from './gastocego.js?v=1';
import {lerDuplicadas,duplicadasH,acaoDuplicada,demoDuplicada} from './duplicada.js?v=1';
import {lerExtensoes,extensoesH,acaoFrases,acaoPrecos,scriptFrases,demoExtensoes,precosDaPagina,demoPaginaPrecos} from './extconta.js?v=2';
import {brutasDe as negComuDe,palavrasBrutasDe as palComuDe,carregarNegComu} from './negcomu.js?v=3';
import {nomesDoRadar} from './outros.js?v=1';
import {subirLigado,scriptCria} from './subirconta.js?v=31';
import {escalarH,demoSubidas,planoPronto,comValores} from './escalarpais.js?v=31';
import {acelH,demoAcel,planoAcel,scriptAcelera} from './acelerador.js?v=31';
import {metaH,demoMeta,planoMeta,scriptMeta} from './metacpa.js?v=30';
import {pagLigado,carregarPaginas,lerPaginas,radarVivoH,demoPaginas} from './radarvivo.js?v=2';
import {lerPaginaProdutor,paginaProdutorH,demoDefasada} from './paginaprodutor.js?v=6';
import {lerLinkPagina,linkPaginaH,demoLinkPagina,NICK_DEMO} from './linkpagina.js?v=4';
import {lerOutraRede,outraRedeH,redeDoHost} from './outrarede.js?v=2';
import {valoresDaConta,valoresDoPostback,lerComissaoReal,comissaoRealH,demoComissao} from './comreal.js?v=1';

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
export function ordemDoProduto(P,rows,{com0,cot=1,gd={},taxa=0,prox=null,cc=null,feitas=[],feitasP=[]}={}){
  const com=comReal(com0,+gd.reemb||0,taxa);
  if(!com)return{n:P.n,falta:'com'};
  const kw=paraRelatorio(rows,'kw',P.camps),termo=paraRelatorio(rows,'termo',P.camps);
  if(!kw&&!termo)return{n:P.n,falta:'dados'};
  const kws=kw?juntar(kw.linhas,cot):[],ter=termo?juntar(termo.linhas,cot):[];
  const lista=kws.length?kws:ter;
  const tot=lista.reduce((a,k)=>({custo:a.custo+k.custo,vendas:a.vendas+k.vendas,cliques:a.cliques+k.cliques}),{custo:0,vendas:0,cliques:0});
  const fe=new Set(feitas),neg=ter.length?negativasDe(ter,P.n).filter(t=>!fe.has(t.txt)):[];
  const pr=prox||proximos(P.n).map(p=>p.x);
  const ccC=cc||gd.cc||paisDaCampanha(P.n);
  const O=ordemDoDia({n:P.n,lista,neg,tot,com,dec:k=>decidir(k,com),trava:+gd.trava||0,dias:porDia((kw||termo).linhas,cot),cc:ccC,prox:pr,chk:+gd.chk||0});
  const par=leituraParcela(parcelaDe(rows,P.camps),{escalar:O.c==='e',parar:O.c==='p',prox:O.pais?O.pais.cc:''});
  const ac=acaoDe(O,P,rows);
  const lim=limpezaDe({n:P.n,ter,kws,com,fora:[...feitas,...(ac&&ac.tipo==='negativa'?ac.itens:[])]});
  const nomes=nomesDoRadar(Object.keys(S.products||{}),P.n);
  // termo que vendeu dentro da meta e ainda não é palavra vira palavra [exata] com um toque (ideia 78)
  const bons=ter.length?bonsDe({n:P.n,ter,kws,com,fora:feitasP,nomes}):null;
  // o AI Max vende ou só gasta (ideia 95, Script v25 marca o termo que veio dele)
  const aim=ter.length?aiMaxDe({ter,com,linhas:termo?termo.linhas:[]}):null;
  // escalar pro próximo país: o que o teste ensinou na conta vai junto (ideia 76)
  const apr=O.c==='e'&&O.pais&&kws.length?aprendizado({cc:ccC,kws,dec:k=>decidir(k,com),termosV:ter.length?termosQueVenderam(ter,kws,P.n,com):[],
    nomes,negEx:neg.map(t=>t.txt),negFr:lim?[...lim.exatas,...lim.frases].map(t=>t.txt):[]}):null;
  // o que a comunidade já aprendeu nesse produto e a conta ainda não usa (ideia 117)
  let comu=null;try{comu=comuContaDe({n:P.n,ter,kws,neg:negComuDe(P.n),pal:palComuDe(P.n),
    foraN:[...feitas,...(ac&&/^negativa/.test(ac.tipo)?ac.itens:[]),...(lim?[...lim.exatas,...lim.frases].map(t=>t.txt):[])],
    foraP:[...feitasP,...(bons?bons.itens.map(t=>t.txt):[])]})}catch(e){comu=null}
  return{n:P.n,O,tot,com,lucro:tot.vendas*com-tot.custo,par,camps:P.camps,ac,lim,apr,bons,aim,comu};
}

// a ordem no formato que o Script aplica: campanhas do produto e, pro orçamento, o valor de agora (o Script só
// sobe se ninguém mexeu nele desde a ordem). Orçamento só com 1 campanha (cada uma tem o seu).
export function orcamentoAtual(rows,camp){
  const L=(rows||[]).filter(r=>r.rel==='camp'&&r.campanha===camp&&+r.orc>0);
  if(!L.length)return null;
  return +L.reduce((a,r)=>String(r.dia)>String(a.dia)?r:a).orc;
}
export function acaoDe(O,P,rows){
  const a=O&&O.ac;if(!a||!P||!P.camps||!P.camps.length)return null;
  const camps=P.camps.slice(0,20),itens=(a.itens||[]).slice(0,20);
  if(a.tipo==='orcamento'){if(camps.length!==1)return null;const de=orcamentoAtual(rows,camps[0]);if(!de)return null;return{tipo:a.tipo,campanhas:camps,itens:[],pct:a.pct,de}}
  if(['pausar_kw','negativa','lance'].includes(a.tipo)&&!itens.length)return null;
  return{tipo:a.tipo,campanhas:camps,itens,pct:a.pct==null?null:a.pct,de:null};
}
const lst=(L,f=x=>x)=>L.length<=3?L.map(f).join(', '):L.slice(0,3).map(f).join(', ')+` e mais ${L.length-3}`;
// o que o assinante confirma antes de aprovar (em palavras, sem jargão)
export function textoAcao(a,moeda='USD'){
  const c=a.campanhas,cn=`${c.length===1?'a campanha':'as campanhas'} ${lst(c,x=>`"${x}"`)}`,em=` em ${cn}`;
  const pc=x=>`${Math.round(Math.abs(x)*100)}%`;
  if(a.tipo==='pausar_camp')return`Pausar ${cn}.`;
  if(a.tipo==='orcamento')return`Subir o orçamento diário d${cn} de ${dinheiro(a.de,moeda)} pra ${dinheiro(Math.round(a.de*(1+a.pct)*100)/100,moeda)} (+${pc(a.pct)}).`;
  if(a.tipo==='pausar_kw')return`Pausar ${a.itens.length===1?'a palavra':`${a.itens.length} palavras:`} ${lst(a.itens,x=>`"${x}"`)}${em}.`;
  if(a.tipo==='negativa')return`Pôr ${a.itens.length===1?'a negativa exata':`${a.itens.length} negativas exatas:`} ${lst(a.itens,x=>`[${x}]`)}${em}.`;
  if(a.tipo==='lance')return`${a.pct<0?'Baixar':'Subir'} em ${pc(a.pct)} o lance de "${a.itens[0]}"${em} (só se a campanha usa CPC manual).`;
  return'';
}
// estado da última ação aprovada de cada produto (a mais nova vale)
const ESTADO={aprovada:'⏳ Aprovado: entra na próxima execução do script (ele roda 1x por dia).',enviada:'📤 O script recebeu e está aplicando.',aplicada:'✅ Aplicado na conta',falhou:'⚠ Não aplicou',vencida:'⌛ Venceu sem sair em 3 dias (os números mudaram): confere a ordem de hoje.'};
export function ultimaAcao(acoes,n){return(acoes||[]).filter(a=>a.produto===n&&!ehLimpeza(a)&&!ehBons(a)&&!ehComu(a)&&a.tipo!=='desfazer'&&a.tipo!=='palavra'&&a.tipo!=='titulo'&&a.tipo!=='recurso').reduce((a,b)=>!a||b.id>a.id?b:a,null)}
export function estadoH(A){
  if(!A)return'';
  const q=A.aplicado_em?` em ${dm(String(A.aplicado_em).slice(0,10))}`:'';
  const txt=A.estado==='aplicada'||A.estado==='falhou'?`${ESTADO[A.estado]}${q}${A.resposta?`: ${A.resposta}`:'.'}`:ESTADO[A.estado]||'';
  const cancel=A.estado==='aprovada'?` <button type="button" class="kbtn" data-acanc="${esc(String(A.id))}">cancelar</button>`:'';
  return`<p class="gcest ${esc(A.estado)}">${esc(A.texto?`${A.texto} `:'')}${esc(txt)}${cancel}</p>`;
}
// script da conta já aplica? (o v3 com SO_LER = false manda a versão "v3-aplica")
export function scriptAplica(rows){
  const e=(rows||[]).filter(r=>r.rel==='env').reduce((a,r)=>!a||r.em>a.em?r:a,null);
  return!!(e&&/aplica/.test(String(e.corresp||'')));
}
// script v9+ que aplica: põe negativa de frase (limpeza de termos)
export function scriptFrase(rows){
  const e=(rows||[]).filter(r=>r.rel==='env').reduce((a,r)=>!a||r.em>a.em?r:a,null);
  const v=String(e&&e.corresp||'');
  return/^v(9|\d{2,})(\D|$)/.test(v)&&/aplica/.test(v);
}
// script v10+ que aplica: desfaz o que a recomendação automática do Google fez
export function scriptDesfaz(rows){
  const e=(rows||[]).filter(r=>r.rel==='env').reduce((a,r)=>!a||r.em>a.em?r:a,null);
  const v=String(e&&e.corresp||'');
  return/^v\d{2,}(\D|$)/.test(v)&&/aplica/.test(v);
}

// script v17+ que aplica: troca o local da campanha pra Presença (gente fora do país)
export function scriptPresenca(rows){
  const e=(rows||[]).filter(r=>r.rel==='env').reduce((a,r)=>!a||r.em>a.em?r:a,null);
  const v=String(e&&e.corresp||'');
  return/^v(1[7-9]|[2-9]\d|\d{3,})(\D|$)/.test(v)&&/aplica/.test(v);
}
// script v25+ que aplica: desliga o AI Max da campanha (ideia 97)
export function scriptAiMax(rows){
  const e=(rows||[]).filter(r=>r.rel==='env').reduce((a,r)=>!a||r.em>a.em?r:a,null);
  const v=String(e&&e.corresp||'');
  return/^v(2[5-9]|[3-9][0-9]|[0-9]{3,})([^0-9]|$)/.test(v)&&/aplica/.test(v);
}
// script v18+ que aplica: põe a programação de anúncios sem a faixa que só gasta
export function scriptHorario(rows){
  const e=(rows||[]).filter(r=>r.rel==='env').reduce((a,r)=>!a||r.em>a.em?r:a,null);
  const v=String(e&&e.corresp||'');
  return/^v(1[8-9]|[2-9]\d|\d{3,})(\D|$)/.test(v)&&/aplica/.test(v);
}
// script v12+ que aplica: põe palavra nova (termo que vendeu)
export function scriptPalavra(rows){
  const e=(rows||[]).filter(r=>r.rel==='env').reduce((a,r)=>!a||r.em>a.em?r:a,null);
  const v=String(e&&e.corresp||'');
  return/^v(1[2-9]|[2-9]\d|\d{3,})(\D|$)/.test(v)&&/aplica/.test(v);
}

// o Script parou? (horas desde o último envio)
export function saude(em,agora=Date.now()){
  if(!em)return{st:'nunca'};
  const h=(agora-Date.parse(em))/H;
  return{st:h>=PARADO_H?'parado':'ok',h};
}

/* ---------- carga (banco ou demo) ---------- */
let MEM=null,carregando=null,MUD=[],DUP=[],GEO=[],DEV=[],HOR=[],NET=[],TIT=[],PRE=[],GAN=[],EXT=[];
const ADS={};   // anúncios da última coleta de cada produto da conta (ideia 118)   // MUD: mudanças do Google na tela (o botão Desfazer usa o índice)
export const contaCache=()=>MEM;
export function limparConta(){MEM=null;carregando=null}
export function carregarConta(){
  if(MEM)return Promise.resolve(MEM);
  if(carregando)return carregando;
  if(S.demo){MEM={rows:null,demo:true};return Promise.resolve(MEM)}   // os produtos da demo chegam no painelContaH
  if(!autoLigado()||!S.sb||!S.email)return Promise.resolve({rows:null,off:true});   // sem guardar: o painel liga antes do login e da demo, e pede de novo depois
  carregando=Promise.all([carregarDaConta(),carregarAcoes(),carregarFreios(),carregarSubidas(),carregarAcel(),carregarMetas(),carregarVendas(),carregarPaginas()]).then(async([r,a,f,s,x,m,v,pg])=>{await fichasDaConta(r.rows,pg);MEM=r.rows?{rows:r.rows,acoes:a,freios:f,subidas:s,acel:x,metas:m,vendas:v,paginas:pg}:{rows:null,vazio:!!r.vazio,erro:r.vazio?'':r.erro};carregando=null;return MEM});
  return carregando;
}

async function carregarAcoes(){
  if(!pilotoLigado()||!S.sb||!S.email)return[];
  try{const{data,error}=await S.sb.from('gestor_acoes').select('id,produto,tipo,campanhas,itens,estado,texto,criado_em,aplicado_em,resposta').order('id',{ascending:false}).limit(60);return error?[]:(data||[])}catch(e){return[]}
}

async function carregarFreios(){
  if(!freioLigado()||!S.sb||!S.email)return[];
  try{const{data,error}=await S.sb.from('gestor_freios').select('id,produto,campanhas,limite,comissao,moeda,desde,estado,perda,conferido_em,disparou_em,resposta').order('id',{ascending:false}).limit(60);return error?[]:(data||[])}catch(e){return[]}
}
const freiosDe=()=>(MEM&&MEM.freios)||[];
// aceleradores da conta (gestor_aceleradores): o script sobe o orçamento sozinho enquanto vende dentro da meta
async function carregarAcel(){
  if(!acelLigado()||!S.sb||!S.email)return[];
  try{const{data,error}=await S.sb.from('gestor_aceleradores').select('id,produto,campanha,meta,teto,passo,moeda,desde,estado,ultimo_em,orcamento,subidas,conferido_em,resposta').order('id',{ascending:false}).limit(40);return error?[]:(data||[])}catch(e){return[]}
}
const acelsDe=()=>(MEM&&MEM.acel)||[];
// metas de CPA automáticas da conta (gestor_metas): o script põe e ajusta a meta sozinho entre a meta final e a comissão
async function carregarMetas(){
  if(!metaLigado()||!S.sb||!S.email)return[];
  try{const{data,error}=await S.sb.from('gestor_metas').select('id,produto,campanha,empate,alvo,moeda,desde,estado,meta_atual,ultimo_em,mudancas,conferido_em,resposta').order('id',{ascending:false}).limit(40);return error?[]:(data||[])}catch(e){return[]}
}
const metasDe=()=>(MEM&&MEM.metas)||[];
// vendas da rede dos últimos 30 dias (gestor_vendas), só valor e estado: o lance pelo valor da comissão (ideia 100)
const valorLigado=()=>!!(pilotoLigado()&&((typeof window!=='undefined'&&window.ZENCI_CONFIG)||{}).vendasAuto);
async function carregarVendas(){
  if(!valorLigado()||!S.sb||!S.email)return[];
  try{const{data,error}=await S.sb.from('gestor_vendas').select('valor,hora,estado,reemb_em').gte('hora',new Date(Date.now()-30*864e5).toISOString()).limit(2000);return error?[]:(data||[])}catch(e){return[]}
}
// campanhas que subiram pelo ZenSpy (gestor_campanhas): o escalar pro próximo país clona o plano da que deu certo
async function carregarSubidas(){
  if(!subirLigado()||!S.sb||!S.email)return[];
  try{const{data,error}=await S.sb.from('gestor_campanhas').select('id,produto,nome,estado,plano,criado_em,aplicado_em,resposta').order('id',{ascending:false}).limit(20);return error?[]:(data||[])}catch(e){return[]}
}
const subidasDe=()=>(MEM&&MEM.subidas)||[];
// script v4+ que aplica: cria campanha
function scriptCriaRows(rows){const e=(rows||[]).filter(r=>r.rel==='env').reduce((a,r)=>!a||r.em>a.em?r:a,null);return scriptCria(e)}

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
      add('camp',i,camp,'campanha','',cli,custo,conv,cli*9,{estado:'ENABLED',orc:100,parc:.52,perd_orc:.36,perd_rank:.12})}
    // termos que gastam sem vender: "free" em 3 termos (negativa de frase) e uma busca que não cita o produto (exata)
    for(const[i,t,cli,custo]of[[3,`${k} free sample`,6,19],[6,`free ${k} trial`,5,17],[10,`${k} free pills`,5,16],[8,'blood sugar home remedy',4,12]])add('termo',i,camp,t,'BROAD',cli,custo,0,cli*10);
    // termos que venderam e ainda não são palavra (viram [exata] com um toque)
    for(const[i,t,cli,custo,conv]of[[2,`${k} official website`,7,21,1],[5,`${k} official website`,6,18,1],[7,`buy ${k} online`,5,16,1]])add('termo',i,camp,t,'BROAD',cli,custo,conv,cli*10);}
  if(b){const camp=`${b} · Search`,k=kw(b);   // lucra pouco e tem termo de quem já comprou gastando
    for(let i=14;i>=1;i--){add('kw',i,camp,`${k} review`,'PHRASE',9,21,i===4||i===9?1:0,80);
      add('camp',i,camp,'campanha','',11,27,i===4||i===9?1:0,95,{estado:'ENABLED',orc:30,parc:.71,perd_orc:.04,perd_rank:.25})}
    for(const i of [2,5,7,11])add('termo',i,camp,`${k} login`,'NEAR_PHRASE',2,6,0,20);
    add('termo',4,camp,`${k} review`,'EXACT',9,21,1,80);add('termo',9,camp,`${k} review`,'EXACT',9,21,1,80);
    // o que a comunidade já aprendeu (ideia 117): termos sem venda que as negativas dela pegam e uma busca que vendeu pra outros
    for(const[i,t,cli,custo]of[[3,`${k} for dogs`,3,7.4],[8,`neuropathy shoes ${k}`,2,5.1],[12,`diy ${k} recipe`,1,2.9],[6,`${k} discount code`,3,4.2]])add('termo',i,camp,t,'BROAD',cli,custo,0,cli*10)
    // AI Max (Script v25): buscas que as palavras não pegavam, gastando sem venda
    for(const[i,t,cor,cli,custo]of[[3,'nerve pain relief cream','AI_MAX_BROAD_MATCH',18,62],[6,'why do my feet tingle at night','AI_MAX_KEYWORDLESS',16,52],[9,'best vitamins for nerves','AI_MAX_BROAD_MATCH',12,38]])add('termo',i,camp,t,cor,cli,custo,0,cli*12)}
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
  const A=pilotoLigado()?ultimaAcao(acoesDe(),X.n):null,ativa=A&&(A.estado==='aprovada'||A.estado==='enviada');
  const ap=pilotoLigado()&&X.ac&&!ativa?` <button type="button" class="kbtn on" data-aplic="${esc(X.n)}">✅ Aplicar na conta</button>`:'';
  const bt=O.cp||ap?`<p class="kcsv gcbt">${O.cp?`<button type="button" class="kbtn" data-cp="${esc(O.cp)}">${esc(O.cpRot)}</button>`:''}${ap}</p>`:'';
  const cf=ap?`<div class="gcconf" data-conf="${esc(X.n)}" hidden><p><b>O ZenSpy vai fazer na tua conta:</b> ${esc(textoAcao(X.ac,X.moeda))}</p>${X.podeAplicar?'':`<p class="cnote">O script que está na tua conta só lê. Pra ele aplicar, troca pelo script novo: o botão abaixo gera e copia, aí no Google Ads abre <b>Scripts</b>, edita o do ZenSpy, apaga tudo, cola e salva.</p>`}<p class="cnote">Entra na próxima execução do script (1x por dia) e dá pra cancelar até lá. Uma mudança por vez e uns 3 dias pra ver o efeito.</p><p class="kcsv">${X.podeAplicar?'':`<button type="button" class="kbtn" data-agera>🔑 Gerar e copiar o script novo</button> `}<button type="button" class="kbtn on" data-aok="${esc(X.n)}">Confirmar</button> <button type="button" class="kbtn" data-anao>agora não</button></p></div>`:'';
  const fr=freioLigado()?freioH(X,{F:freiosDe(),trava:+dadosPiloto(X.n).trava||0,cot:X.cot||1,freia:X.freia,din:dinheiro,hora,fun:funLigado()}):'';
  const xl=acelLigado()?acelH(X,{A:acelsDe(),F:freiosDe(),rows:MEM&&MEM.rows,cot:X.cot||1,acelera:X.acelera,din:dinheiro,hora}):'';
  const ml=metaLigado()?metaH(X,{M:metasDe(),F:freiosDe(),cot:X.cot||1,ajusta:X.ajusta,din:dinheiro,hora}):'';
  const lim=aiMaxH(X.n,X.aim,X.camps,{din:v=>dinheiro(v,'USD'),aplica:pilotoLigado(),podeAplicar:X.aim?X.desliga:false,acoes:acoesDe(),est:estadoH})+limpezaLinha(X)+bonsLinha(X)+comuLinha(X);
  const esp=subirLigado()?escalarH(X,{subidas:subidasDe(),cria:X.cria,freio:freioLigado(),din:dinheiro}):'';
  return`<li class="gl ${O.c}"><button type="button" data-p="${esc(X.n)}" data-gopil="1"><b>${esc(X.n)}</b><span>${esc(O.t)}</span><small>${esc(O.p)}</small><small class="gcres">${esc(res+pf)}</small></button>${bt}${cf}${A?estadoH(A):''}${esp}${lim}${fr}${xl}${ml}</li>`;
}
// limpeza de termos do produto: negativas juntas, com o estado das que já foram aprovadas (aplicada some em 3 dias)
function limpezaLinha(X){
  const ag=Date.now(),vivas=pilotoLigado()?acoesDe().filter(a=>a.produto===X.n&&ehLimpeza(a)&&(a.estado==='aprovada'||a.estado==='enviada'||((a.estado==='aplicada'||a.estado==='falhou')&&ag-Date.parse(a.aplicado_em||a.criado_em||0)<3*864e5))):[];
  const pend=vivas.some(a=>a.estado==='aprovada'||a.estado==='enviada');
  const ativas=vivas.slice(0,2).map(estadoH);
  if(!X.lim)return ativas.length?`<div class="glimp">${ativas.join('')}</div>`:'';
  return limpezaH(X.n,X.lim,X.camps,{esc,din:v=>dinheiro(v,'USD'),aplica:pilotoLigado()&&!pend,podeAplicar:X.podeAplicar,frase:X.frase,ativas});
}
// termos que venderam do produto: viram palavra [exata], com o estado da que já foi aprovada (aplicada some em 3 dias)
function bonsLinha(X){
  const ag=Date.now(),vivas=pilotoLigado()?acoesDe().filter(a=>a.produto===X.n&&ehBons(a)&&(a.estado==='aprovada'||a.estado==='enviada'||((a.estado==='aplicada'||a.estado==='falhou')&&ag-Date.parse(a.aplicado_em||a.criado_em||0)<3*864e5))):[];
  const pend=vivas.some(a=>a.estado==='aprovada'||a.estado==='enviada');
  const ativas=vivas.slice(0,1).map(estadoH);
  if(!X.bons)return ativas.length?`<div class="glimp gbons">${ativas.join('')}</div>`:'';
  return bonsH(X.n,X.bons,X.camps,{esc,din:v=>dinheiro(v,'USD'),aplica:pilotoLigado()&&!pend,podeAplicar:X.pal,ativas});
}
const acoesDe=()=>(MEM&&MEM.acoes)||[];
// o que a comunidade já aprendeu e a conta ainda não usa (ideia 117), com o estado do que já foi aprovado
function comuLinha(X){
  const ag=Date.now(),vivas=pilotoLigado()?acoesDe().filter(a=>a.produto===X.n&&ehComu(a)&&(a.estado==='aprovada'||a.estado==='enviada'||((a.estado==='aplicada'||a.estado==='falhou')&&ag-Date.parse(a.aplicado_em||a.criado_em||0)<3*864e5))):[];
  const pend=vivas.some(a=>a.estado==='aprovada'||a.estado==='enviada');
  try{return comuContaH(X.n,X.comu,{esc,din:v=>dinheiro(v,'USD'),aplica:pilotoLigado()&&!pend,ex:!!(MEM&&MEM.demo),ativas:vivas.slice(0,2).map(estadoH)})}catch(e){return''}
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
  <p>O ZenSpy lê a conta todo dia e te entrega aqui a ordem do dia de cada produto: o que pausar, que negativa pôr, onde escalar e quando levar pro próximo país. Sem baixar relatório. ${pilotoLigado()?'O script só muda alguma coisa na conta depois que você aprova a ordem aqui no painel.':'O script só lê: não pausa, não muda lance, não cria nada.'}</p>
  <p class="kcsv"><button type="button" class="kbtn on" data-cgera>🔑 Gerar e copiar o meu script</button> <button type="button" class="kbtn" data-cdesl>agora não</button></p>
  <div class="gcpassos" hidden><ol><li>No Google Ads, abre <b>Ferramentas → Ações em massa → Scripts</b> e toca no <b>+</b> (Novo script).</li>
  <li>Apaga o que vier na caixa, cola o script (já está copiado, com a tua chave) e toca em <b>Autorizar</b>.</li>
  <li>Toca em <b>Executar</b> uma vez. Depois, em <b>Frequência</b>, escolhe ${freioLigado()?'<b>de hora em hora</b> (o resumo vem 1x por dia; nas outras horas ele só confere o freio, se você ligar) ou <b>Diariamente</b>':'<b>Diariamente</b>'} e salva.</li></ol>
  <p class="cnote">Se ao autorizar o Google disser que o app está bloqueado (<i>This app is blocked</i>), autoriza com a conta do Google que administra o Google Ads; em conta de empresa, quem cuida dela pode liberar.</p>
  <p class="cnote">Pronto. Volta aqui depois de executar: a ordem do dia aparece neste lugar. Se a cópia não funcionou, copia daqui:</p>
  <textarea class="gcscript" readonly rows="4" aria-label="Script do ZenSpy pro Google Ads"></textarea>
  <p class="kcsv"><button type="button" class="kbtn" data-crecarr>já executei, conferir</button></p>
  <p class="cnote">A chave dentro do script é a senha dele: não manda pra ninguém. Pra parar, pausa o script ou apaga a chave no botão 🤖 IA.</p></div>${esperando}</div>`;
}

let ULT=[];   // ordens da última faixa desenhada (o clique em Aplicar pega daqui)
let CRE=[];   // comissões de verdade da última faixa (o botão Usar pega daqui)
const comLigado=()=>!!(pilotoLigado()&&((typeof window!=='undefined'&&window.ZENCI_CONFIG)||{}).comAuto);
let POL=[];   // reprovações da última faixa desenhada (o botão do Socorro pega daqui)
let FUN=[];   // funil da última faixa desenhada (o botão 🧹 do Socorro pega daqui)
// faixa do painel: a conta lida, com a ordem do dia de cada produto
// ficha do produtor + ajuste da página que vende, do produto da campanha (a ficha chega antes, em carregarConta)
function fichaDaCampanha(c,nomes){
  const n=produtoDaCampanha(c,nomes);if(!n||n==='-')return null;
  S.ficha=S.ficha||{};if(!(n in S.ficha))carregarFicha(n);
  return dadosProduto(S.ficha[n],(S.pgLink||{})[n]);
}
async function fichasDaConta(rows,pg=[]){
  if(!rows)return;
  const nomes=Object.keys(S.products||{});
  const camps=[...(titLigado()?rows.filter(r=>r.rel==='tit').map(r=>r.campanha):[]),...(pagLigado()?(pg||[]).flatMap(p=>String(p&&p.campanhas||'').split(', ')):[])];   // página no ar x produtor (ideia 113) também precisa da ficha
  const L=[...new Set(camps.map(c=>produtoDaCampanha(c,nomes)).filter(n=>n&&n!=='-'))].slice(0,8);
  await Promise.all(L.map(n=>carregarFicha(n).catch(()=>null)));
  // negativas e buscas da comunidade dos produtos que têm termos na conta (ideia 117); sem o SQL, nada aparece
  const LC=[...new Set(rows.filter(r=>r.rel==='termo'||r.rel==='kw').map(r=>produtoDaCampanha(r.campanha,nomes)).filter(n=>n&&n!=='-'))].slice(0,8);
  await Promise.all(LC.map(n=>carregarNegComu(n).catch(()=>false)));
  // anúncios do lado no país de cada campanha (ideia 118)
  if(titLigado()&&!S.demo)await Promise.all(L.map(n=>dadosExtra(n).then(x=>{ADS[n]=(x&&x.ads)||[]}).catch(()=>null)));
}
export function contaH(C,nomes,{ex=false}={}){
  const L=lerConta(C.rows,nomes);
  const sd=saude(L.em);
  const gd=n=>dadosPiloto(n),taxa=+load('zs_taxa',0)||0,cot=L.moeda&&L.moeda!=='USD'?(+load('zs_cot',0)||0):1;
  const itens=L.prods.map(P=>{
    if(!cot)return{n:P.n,falta:'cot'};
    const g=gd(P.n),com0=+g.com||+((S.meta[P.n]||{}).payout)||0;
    return ordemDoProduto(P,C.rows,{com0,cot,gd:g,taxa,feitas:negativasFeitas(acoesDe(),P.n),feitasP:palavrasFeitas(acoesDe(),P.n)});
  });
  const ord={p:0,r:1,e:2,a:3};
  itens.sort((a,b)=>(a.O?ord[a.O.c]:4)-(b.O?ord[b.O.c]:4)||((b.tot||{}).custo||0)-((a.tot||{}).custo||0));
  const pa=ex||scriptAplica(C.rows),fz=ex||scriptFreia(C.rows),fr=ex||scriptFrase(C.rows);const cr=ex||scriptCriaRows(C.rows),pl=ex||scriptPalavra(C.rows),xa=ex||scriptAcelera(C.rows),xm=ex||scriptMeta(C.rows);const am=ex||scriptAiMax(C.rows);for(const x of itens){x.desliga=am;x.moeda=L.moeda||'USD';x.podeAplicar=pa;x.freia=fz;x.frase=fr;x.cot=cot;x.cria=cr;x.pal=pl;x.acelera=xa;x.ajusta=xm}
  ULT=itens;
  // repetir o que deu certo (ideia 94): produto escalando aponta produtos irmãos do radar ainda sem teste
  const naConta=L.prods.map(P=>P.n);
  const irm=irmaosH(itens.filter(x=>x.O&&x.O.c==='e').map(x=>{const cc=gd(x.n).cc||paisDaCampanha(x.n);return{n:x.n,cc,I:irmaosDe(x.n,{cc,fora:naConta})}}),{ex});
  const fazer=itens.filter(x=>x.O&&x.O.c!=='a').length;
  const ont=L.ontem.dia?`<p class="gcontem">${esc(dm(L.ontem.dia))}: ${esc(dinheiro(L.ontem.custo,L.moeda||'USD'))} gastos e ${fmt(Math.round(L.ontem.conv*10)/10)} ${Math.round(L.ontem.conv)===1?'venda':'vendas'} em ${fmt(L.ontem.camps)} ${L.ontem.camps===1?'campanha':'campanhas'}.</p>`:'';
  const aviso=sd.st==='parado'?`<p class="gcaviso">⚠ O script não manda nada desde ${esc(hora(L.em))}. No Google Ads, abre <b>Scripts</b> e confere se ele está ativo, com frequência <b>Diariamente</b>, e se a última execução deu erro (link <b>Registros</b>). A ordem abaixo é de números velhos.</p>`:'';
  POL=polLigado()?lerPoliticas(C.rows):[];
  const pol=politicaH(POL,{hora,ex});
  const armadas=new Set((C.freios||[]).filter(f=>f.estado==='armado').flatMap(f=>f.campanhas||[]));
  FUN=funLigado()?lerFunil(C.rows):[];
  const fun=FUN.length?funilH(FUN,{hora,ex,freio:c=>armadas.has(c)}):'';
  // o mesmo produto paga mais em outra rede (ideia 114): rede pelo host do link no funil, comissão do Piloto
  const redeFun={};for(const f of FUN){const n=produtoDaCampanha(f.campanha,nomes);const r=redeDoHost(f.host);if(n&&n!=='-'&&r&&!redeFun[n])redeFun[n]=r}
  const gn=String((load('zs_ger',{})||{}).nome||'').replace(/[\r\n<>]+/g,' ').trim().slice(0,60);
  const ore=outraRedeH(lerOutraRede(itens.filter(x=>x.tot),{redeDe:n=>redeFun[n]||'',metaDe:n=>(S.meta||{})[n]||{}}),{ex,nome:gn});
  const rpv=pagLigado()&&C.paginas&&C.paginas.length?radarVivoH(lerPaginas(C.paginas,c=>produtoDaCampanha(c,Object.keys(S.products||{}))),{hora,ex}):'';
  // página no ar que ficou pra trás do produtor (ideia 113): preço, garantia e checkout da página contra o produtor
  const ppr=pagLigado()&&C.paginas&&C.paginas.length?paginaProdutorH(lerPaginaProdutor(C.paginas,{produtoDe:c=>produtoDaCampanha(c,nomes),dadosDe:(n,c)=>fichaDaCampanha(c,nomes),trocas:n=>({prc:precoTroca(n),ck:checkoutTroca(n)})}),{ex}):'';
  // o botão da página no ar paga outra pessoa (ideia 116): ID de afiliado dos links de compra da página
  let lpg='';try{lpg=pagLigado()&&C.paginas&&C.paginas.length?linkPaginaH(lerLinkPagina(C.paginas,{produtoDe:c=>produtoDaCampanha(c,nomes),nick:ex?NICK_DEMO:S.cbNick,refDe:n=>(((S.pgLink||{})[n]||{}).link||''),metaDe:n=>(S.meta||{})[n]||{}}),{ex}):''}catch(e){lpg=''}
  MUD=mudLigado()?lerMudancas(C.rows):[];
  const mud=mudLigado()?mudouH(MUD,{ex,aplica:pilotoLigado(),podeAplicar:ex||scriptDesfaz(C.rows),acoes:acoesDe(),est:estadoH}):'';
  GEO=geoLigado()?lerForaPais(C.rows):[];
  const geo=geoLigado()?foraPaisH(GEO,{ex,aplica:pilotoLigado(),podeAplicar:ex||scriptPresenca(C.rows),acoes:acoesDe(),est:estadoH}):'';
  DEV=geoLigado()?lerAparelhos(C.rows):[];
  const dev=geoLigado()?aparelhoH(DEV,{ex,aplica:pilotoLigado(),podeAplicar:ex||scriptPresenca(C.rows),acoes:acoesDe(),est:estadoH}):'';
  HOR=horLigado()?lerHorarios(C.rows):[];
  NET=netLigado()?lerRedes(C.rows):[];
  const net=netLigado()?redesH(NET,{ex,aplica:pilotoLigado(),podeAplicar:ex||scriptRede(C.rows),acoes:acoesDe(),est:estadoH}):'';
  const hor=horLigado()?horarioH(HOR,{ex,aplica:pilotoLigado(),podeAplicar:ex||scriptHorario(C.rows),acoes:acoesDe(),est:estadoH}):'';
  const tit=fazer?`${fazer} ${fazer===1?'produto pede':'produtos pedem'} uma ação hoje`:itens.length?'Nada pra mexer hoje':'Nenhuma campanha com produto do ZenSpy ainda';
  const ras=rasLigado()?rastreioH(lerRastreio(C.rows),{ex}):'';
  const apa=apaLigado()?paradasH(lerParadas(C.rows),{ex}):'';
  // vendia e caiu, avisado sozinho (ideia 93): campanha de produto que vendia e caiu nos 3 últimos dias
  const cai=quedasH(lerQuedas(C.rows,c=>produtoDaCampanha(c,nomes),n=>({ck:checkoutTroca(n),prc:precoTroca(n),ads:delta(n)})),{ex});
  const qs=qsLigado()?qualidadeH(lerQualidade(C.rows),{ex}):'';
  // o dono do produto disputa a busca da marca no país da campanha (ideia 124); o histórico é lido pelo O que anunciar agora
  let pmc='';try{pmc=marcaContaH(L.prods.flatMap(P=>{const R=brigaMarca(P.n);if(!R)return[];const c0=gd(P.n).cc||paisDaCampanha(P.n),ccs=[...new Set(P.camps.map(c=>paisDoNome(c)||c0).filter(Boolean))];return ccs.map(cc=>({n:P.n,cc,R,ja:ccs}))}),{ex})}catch(e){pmc=''}
  // o mês que vem nas campanhas (ideia 127): mesmo mês do ano passado, por produto e país; os 12 meses são lidos pelo O que anunciar agora
  let mqv='';try{const bs=C.rows.some(r=>r.rel==='camp')?'camp':'kw',gc=new Map();for(const r of C.rows){if(r.rel!==bs||!r.campanha)continue;const a=gc.get(r.campanha)||{custo:0,conv:0};a.custo+=+r.custo||0;a.conv+=+r.conv||0;gc.set(r.campanha,a)}
    mqv=mesQueVemH(mesQueVemConta(L.prods.flatMap(P=>{const c0=gd(P.n).cc||paisDaCampanha(P.n);return P.camps.map(c=>({n:P.n,cc:paisDoNome(c)||c0,...(gc.get(c)||{custo:0,conv:0})})).filter(x=>x.cc)})),{ex,esc})}catch(e){mqv=''}
  TIT=titLigado()?lerTitulos(C.rows).slice(0,4).map(g=>{const n=produtoDaCampanha(g.campanha,nomes);return{...g,sug:trocas(g,n&&n!=='-'?titulos(n):null)}}):[];
  const tf=titLigado()?titulosH(TIT,{ex,aplica:pilotoLigado(),podeAplicar:ex||scriptTitulo(C.rows),acoes:acoesDe(),est:estadoH}):'';
  // preço ou garantia do anúncio que não bate com a página (ideia 98): textos do Script contra a ficha do produtor
  PRE=titLigado()?lerPrecoErrado(C.rows,c=>fichaDaCampanha(c,nomes)):[];
  // lance pelo valor real da comissão (ideia 100): comissões que variam e campanha com vendas suficientes
  // comissão de verdade de cada produto (ideia 115): valor da ação do ZenSpy por campanha (Script v27) ou o postback
  const valsC=comLigado()?valoresDaConta(C.rows,{produtoDe:c=>produtoDaCampanha(c,nomes),cot}):{};
  const vals=Object.keys(valsC).length?valsC:comLigado()?valoresDoPostback(C.vendas||(MEM&&MEM.vendas)||[],C.rows,{produtoDe:c=>produtoDaCampanha(c,nomes)}):{};
  CRE=comLigado()?lerComissaoReal(itens,{valores:vals,comDe:n=>+gd(n).com||+((S.meta[n]||{}).payout)||0,piloto:n=>+gd(n).com>0}):[];
  const cre=comissaoRealH(CRE,{ex,freio:n=>(C.freios||freiosDe()).some(f=>f.produto===n&&f.estado==='armado'),meta:n=>(C.metas||metasDe()).some(m=>m.produto===n&&m.estado==='armado')});
  const val=valorLigado()?valorH(lerValor(C.vendas||(MEM&&MEM.vendas)||[],C.rows,{metas:C.metas||metasDe()}),{ex,din:dinheiro}):'';
  GAN=titLigado()?lerGanchos(C.rows,{produtoDe:c=>produtoDaCampanha(c,nomes),paisDe:(c,n)=>paisDoNome(c)||gd(n).cc||paisDaCampanha(n),
    adsDe:(n,cc)=>ex?demoGanchosAds(n,cc):(ADS[n]||null),dadosDe:c=>fichaDaCampanha(c,nomes),
    fora:(c,ad)=>PRE.filter(g=>g.campanha===c&&g.ad===ad).flatMap(g=>g.itens.map(x=>x.txt))}):[];
  let nbl='';try{nbl=bloqueiosH(lerBloqueios(C.rows),{ex})}catch(e){nbl=''}
  // gasto da ampla em buscas que o Google esconde do relatório de termos (ideia 136)
  let dup='';try{DUP=lerDuplicadas(C.rows,{produtoDe:c=>produtoDaCampanha(c,nomes),cot});dup=duplicadasH(DUP,{ex,din:v=>dinheiro(v,L.moeda||'USD'),aplica:pilotoLigado(),podeAplicar:ex||scriptAplica(C.rows),acoes:acoesDe(),est:estadoH})}catch(e){DUP=[];dup=''}
  let gce='';try{gce=gastoCegoH(lerGastoCego(C.rows,{produtoDe:c=>produtoDaCampanha(c,nomes),cot}),{ex,din:v=>dinheiro(v,L.moeda||'USD')})}catch(e){gce=''}
  let ext='';try{const pgDe=c=>pagLigado()&&(C.paginas||[]).find(p=>p&&String(p.campanhas||'').split(', ').includes(c));EXT=lerExtensoes(C.rows,{produtoDe:c=>produtoDaCampanha(c,nomes),paisDe:(c,n)=>gd(n).cc||paisDaCampanha(n),precosDe:c=>{const D=fichaDaCampanha(c,nomes);if(ex)return precosDaPagina(demoPaginaPrecos(D),D);const p=pgDe(c);return p?precosDaPagina(p.html,D):null}});ext=extensoesH(EXT,{ex,aplica:pilotoLigado(),podeAplicar:ex||scriptFrases(C.rows),acoes:acoesDe(),est:estadoH})}catch(e){EXT=[];ext=''}
  const gan=titLigado()?ganchosH(GAN,{ex,aplica:pilotoLigado(),podeAplicar:ex||scriptTitulo(C.rows),acoes:acoesDe(),est:estadoH}):'';
  const pre=titLigado()?precoErradoH(PRE,{ex,aplica:pilotoLigado(),podeAplicar:ex||scriptTitulo(C.rows),fixado:ex||scriptFixado(C.rows),acoes:acoesDe(),est:estadoH}):'';
  return`<div class="gfaixa gconta"><p class="agkick">📡 Tua conta do Google Ads${ex?' (exemplo)':''} <small>${L.em?`lida ${esc(hora(L.em))}`:''}</small></p>
  ${apa}${ras}${pol}${fun}${rpv}${lpg}${ppr}${cai}${pmc}${mqv}${geo}${dev}${hor}${net}${qs}${cre}${val}${ore}${pre}${gan}${tf}${mud}${nbl}${gce}${dup}${ext}<p class="gctit"><b>${esc(tit)}</b></p>${ont}${aviso}
  ${itens.length?`<ul>${itens.map(x=>linhaProduto(x,ex)).join('')}</ul>`:''}
  ${irm}
  ${L.soltas.length?`<ul class="gsoltas">${L.soltas.slice(0,3).map(c=>soltaH(c,nomes,L.moeda)).join('')}</ul>`:''}
  <p class="cnote">Números que o script mandou da tua conta${pilotoLigado()?'':' (só leitura)'}. Cada ordem usa a comissão do Piloto e a mesma régua dele; uma mudança por vez e uns 3 dias pra ver o efeito.${ex?' Na tua conta, vêm os teus números todo dia.':''}${pilotoLigado()?' Com ✅ Aplicar na conta, o script faz a mudança por você depois que você confirma.':''}</p></div>`;
}

// o que o painel mostra: faixa da conta, convite ou nada
export function painelContaH(nomes){
  const C=MEM;
  if(!C)return'';
  if(C.demo){if(!C.rows&&nomes&&nomes.length){nomesDemo(nomes);C.rows=demoRows(nomes);C.freios=demoFreios(nomes,{[nomes[0]]:`${nomes[0]} · US`,[nomes[2]]:`${nomes[2]} · teste`});C.subidas=demoSubidas(nomes,'',{titulos,negativas:NEGATIVAS});if(acelLigado())C.acel=demoAcel(nomes,{[nomes[0]]:`${nomes[0]} · US`});if(metaLigado())C.metas=demoMeta(nomes,{[nomes[0]]:`${nomes[0]} · US`});if(polLigado())C.rows.push(...demoPoliticas(nomes));if(mudLigado())C.rows.push(...demoMudancas(nomes));if(funLigado())C.rows.push(...demoFunil(nomes));if(pagLigado()){C.paginas=demoDefasada(demoPaginas(nomes),nomes[1]);try{C.paginas=demoLinkPagina(C.paginas,nomes[0])}catch(e){}}if(geoLigado())C.rows.push(...demoForaPais(nomes),...demoAparelhos(nomes));if(horLigado())C.rows.push(...demoHorarios(nomes));if(rasLigado())C.rows.push(...demoRastreio());if(netLigado())C.rows.push(...demoRedes(nomes));if(qsLigado())C.rows.push(...demoQualidade(nomes));if(titLigado())C.rows.push(...demoTitulos(nomes,titulos),...demoPreco(nomes[1]));C.rows.push(...demoBloqueios([nomes[0]&&`${nomes[0]} · US`,nomes[1]&&`${nomes[1]} · Search`]),...demoExtensoes([nomes[0]&&`${nomes[0]} · US`,nomes[1]&&`${nomes[1]} · Search`]));if(apaLigado())C.rows.push(...demoParadas(nomes));if(valorLigado())C.vendas=demoValor();if(comLigado())C.rows.push(...demoComissao(nomes));C.rows.push(...demoQuedas(nomes));if(nomes[0])C.rows.push(...demoDuplicada(`${nomes[0]} · US 2`,`${String(nomeKw(nomes[0])||nomes[0]).toLowerCase()} review`));if(nomes[2])C.rows.push(...demoGastoCego(`${nomes[2]} · teste`,String(nomeKw(nomes[2])||nomes[2]).toLowerCase()))}return C.rows?contaH(C,Object.keys(S.products),{ex:true}):''}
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
export async function gerarECopiar(aplica=false){   // botão do Piloto (e o do Aplicar na conta, com aplica)
  if(S.demo){await copiar(scriptAds('',aplica));toast('Na demo, o script vem sem chave. Na tua conta, ele já vem com a tua chave.');return}
  const r=await chaveNova();if(r.erro){toast(r.erro);return}
  save(KG,new Date().toISOString().slice(0,10));
  toast(await copiar(scriptAds(r.chave,aplica))?'Script copiado, já com a tua chave. Agora cola no Google Ads.':'Não consegui copiar. Usa o botão 📡 Ligar a conta no painel.');
}

// aprova: grava a ordem pro script aplicar (na demo fica só na tela)
export async function aprovar(n,btn,rerender){
  const X=ULT.find(x=>x.n===n);if(!X||!X.ac)return;
  const linha={produto:String(n).slice(0,120),tipo:X.ac.tipo,campanhas:X.ac.campanhas,itens:X.ac.itens,pct:X.ac.pct,de:X.ac.de,texto:String(X.O.t).slice(0,300)};
  if(btn)btn.disabled=true;
  if(S.demo||(MEM&&MEM.demo)){MEM.acoes=[{...linha,id:Date.now(),estado:'aprovada',criado_em:new Date().toISOString()},...acoesDe()];rerender();toast('Na demo nada vai pra conta. Na tua, o script aplica na próxima execução.');return}
  if(!S.sb||!S.email){toast('Entra com a tua conta do ZenSpy pra aprovar.');if(btn)btn.disabled=false;return}
  try{const{data,error}=await S.sb.from('gestor_acoes').insert(linha).select('id,produto,tipo,estado,texto,criado_em,aplicado_em,resposta').single();
    if(error||!data){toast('Não consegui aprovar agora. Tenta de novo daqui a pouco.');if(btn)btn.disabled=false;return}
    MEM.acoes=[data,...acoesDe()];rerender();toast(X.podeAplicar?'Aprovado. O script aplica na próxima execução.':'Aprovado. Troca o script na conta pelo novo pra ele aplicar.');
  }catch(e){toast('Não consegui aprovar agora. Tenta de novo daqui a pouco.');if(btn)btn.disabled=false}
}
// aprova a limpeza de termos: até 2 linhas (exatas e frases) pro script aplicar (na demo fica só na tela)
export async function aprovarLimpeza(n,btn,rerender){
  const X=ULT.find(x=>x.n===n);if(!X||!X.lim)return;
  const L=acoesDaLimpeza(X.lim,X.camps).map(a=>({...a,produto:String(n).slice(0,120)}));if(!L.length)return;
  if(btn)btn.disabled=true;
  const cols='id,produto,tipo,itens,estado,texto,criado_em,aplicado_em,resposta';
  if(S.demo||(MEM&&MEM.demo)){MEM.acoes=[...L.map((a,i)=>({...a,id:Date.now()+i,estado:'aprovada',criado_em:new Date().toISOString()})),...acoesDe()];rerender();toast('Na demo nada vai pra conta. Na tua, o script põe as negativas na próxima execução.');return}
  if(!S.sb||!S.email){toast('Entra com a tua conta do ZenSpy pra aprovar.');if(btn)btn.disabled=false;return}
  try{const{data,error}=await S.sb.from('gestor_acoes').insert(L).select(cols);
    if(error||!data||!data.length){toast('Não consegui aprovar agora. Tenta de novo daqui a pouco.');if(btn)btn.disabled=false;return}
    MEM.acoes=[...data,...acoesDe()];rerender();toast(X.podeAplicar?'Aprovado. O script põe as negativas na próxima execução.':'Aprovado. Troca o script na conta pelo novo pra ele aplicar.');
  }catch(e){toast('Não consegui aprovar agora. Tenta de novo daqui a pouco.');if(btn)btn.disabled=false}
}
// aprova os termos que venderam: uma linha 'palavra' pro script v12 pôr em [exata] (na demo fica só na tela)
export async function aprovarBons(n,btn,rerender){
  const X=ULT.find(x=>x.n===n);if(!X||!X.bons)return;
  const a=acaoDosBons(X.bons,X.camps);if(!a)return;
  const linha={...a,produto:String(n).slice(0,120)};
  if(btn)btn.disabled=true;
  if(S.demo||(MEM&&MEM.demo)){MEM.acoes=[{...linha,id:Date.now(),estado:'aprovada',criado_em:new Date().toISOString()},...acoesDe()];rerender();toast('Na demo nada vai pra conta. Na tua, o script põe as palavras na próxima execução.');return}
  if(!S.sb||!S.email){toast('Entra com a tua conta do ZenSpy pra aprovar.');if(btn)btn.disabled=false;return}
  try{const{data,error}=await S.sb.from('gestor_acoes').insert(linha).select('id,produto,tipo,campanhas,itens,estado,texto,criado_em,aplicado_em,resposta').single();
    if(error||!data){toast('Não consegui aprovar agora. Tenta de novo daqui a pouco.');if(btn)btn.disabled=false;return}
    MEM.acoes=[data,...acoesDe()];rerender();toast(X.pal?'Aprovado. O script põe as palavras na próxima execução.':'Aprovado. Troca o script na conta pelo novo pra ele pôr as palavras.');
  }catch(e){toast('Não consegui aprovar agora. Tenta de novo daqui a pouco.');if(btn)btn.disabled=false}
}
// aprova o que a comunidade já aprendeu (ideia 117): negativas de frase ou palavras [exata]
export async function aprovarComu(n,qual,btn,rerender){
  const X=ULT.find(x=>x.n===n);if(!X||!X.comu)return;
  const a=qual==='neg'?acaoComuNeg(X.comu,X.camps):acaoComuPal(X.comu,X.camps);if(!a)return;
  return aprovarLinha({...a,produto:String(n).slice(0,120)},btn,rerender,qual==='neg'?'põe as negativas':'põe as palavras',scriptPalavra);
}
// aprova tirar o aparelho que só gasta (-100%)
export async function aprovarAparelho(i,btn,rerender){return aprovarLinha(acaoAparelho(DEV[+i]),btn,rerender,'tira o aparelho')}
// aprova tirar a faixa do dia que só gasta (programação de anúncios)
// aprova pausar a palavra repetida na campanha que sai (ideia 138)
export async function aprovarDuplicada(ij,btn,rerender){const[i,j]=String(ij).split(':').map(Number);return aprovarLinha(acaoDuplicada(DUP[i],j),btn,rerender,'pausa a palavra nessa campanha',scriptAplica)}
export async function aprovarAiMax(camp,btn,rerender){return aprovarLinha(acaoAiMax(camp),btn,rerender,'desliga o AI Max',scriptAiMax)}
export async function aprovarHorario(i,btn,rerender){return aprovarLinha(acaoHorario(HOR[+i]),btn,rerender,'tira esse horário',scriptHorario)}
// aprova desligar parceiros de pesquisa ou Display que só gastam
// aprova trocar os textos fracos do anúncio pelos do kit
export async function aprovarFrases(i,btn,rerender){return aprovarLinha(acaoFrases(EXT[+i]),btn,rerender,'põe essas frases de destaque na campanha',scriptFrases)}
export async function aprovarPrecos(i,btn,rerender){return aprovarLinha(acaoPrecos(EXT[+i]),btn,rerender,'põe o preço dos pacotes na campanha',scriptFrases)}
export async function aprovarGancho(i,btn,rerender){return aprovarLinha(acaoGancho(GAN[+i]),btn,rerender,'troca esses títulos no anúncio',scriptTitulo)}
export async function aprovarPreco(i,btn,rerender){return aprovarLinha(acaoPreco(PRE[+i],!!(MEM&&(MEM.demo||scriptFixado(MEM.rows)))),btn,rerender,'corrige esses textos no anúncio',scriptTitulo)}
export async function aprovarTitulo(i,btn,rerender){return aprovarLinha(acaoTitulo(TIT[+i]),btn,rerender,'troca esses textos no anúncio',scriptTitulo)}
export async function aprovarRede(i,btn,rerender){return aprovarLinha(acaoRede(NET[+i]),btn,rerender,'desliga essa rede',scriptRede)}
// aprova trocar o local da campanha pra Presença (gente fora do país)
export async function aprovarPresenca(i,btn,rerender){return aprovarLinha(acaoPresenca(GEO[+i]),btn,rerender,'troca o local')}
async function aprovarLinha(linha,btn,rerender,faz,novo=scriptPresenca){
  if(!linha)return;
  if(btn)btn.disabled=true;
  if(S.demo||(MEM&&MEM.demo)){MEM.acoes=[{...linha,id:Date.now(),estado:'aprovada',criado_em:new Date().toISOString()},...acoesDe()];rerender();toast(`Na demo nada vai pra conta. Na tua, o script ${faz} na próxima execução.`);return}
  if(!S.sb||!S.email){toast('Entra com a tua conta do ZenSpy pra aprovar.');if(btn)btn.disabled=false;return}
  try{const{data,error}=await S.sb.from('gestor_acoes').insert(linha).select('id,produto,tipo,campanhas,itens,estado,texto,criado_em,aplicado_em,resposta').single();
    if(error||!data){toast('Não consegui aprovar agora. Tenta de novo daqui a pouco.');if(btn)btn.disabled=false;return}
    MEM.acoes=[data,...acoesDe()];rerender();toast(novo(MEM.rows)?`Aprovado. O script ${faz} na próxima execução.`:'Aprovado. Troca o script na conta pelo novo pra ele fazer isso.');
  }catch(e){toast('Não consegui aprovar agora. Tenta de novo daqui a pouco.');if(btn)btn.disabled=false}
}
// aprova o desfazer de uma mudança do Google (na demo fica só na tela)
export async function aprovarDesfazer(i,btn,rerender){
  const linha=acaoDesfazer(MUD[+i]);if(!linha)return;
  if(btn)btn.disabled=true;
  if(S.demo||(MEM&&MEM.demo)){MEM.acoes=[{...linha,id:Date.now(),estado:'aprovada',criado_em:new Date().toISOString()},...acoesDe()];rerender();toast('Na demo nada vai pra conta. Na tua, o script desfaz na próxima execução.');return}
  if(!S.sb||!S.email){toast('Entra com a tua conta do ZenSpy pra aprovar.');if(btn)btn.disabled=false;return}
  try{const{data,error}=await S.sb.from('gestor_acoes').insert(linha).select('id,produto,tipo,campanhas,itens,estado,texto,criado_em,aplicado_em,resposta').single();
    if(error||!data){toast('Não consegui aprovar agora. Tenta de novo daqui a pouco.');if(btn)btn.disabled=false;return}
    MEM.acoes=[data,...acoesDe()];rerender();toast(scriptDesfaz(MEM.rows)?'Aprovado. O script desfaz na próxima execução.':'Aprovado. Troca o script na conta pelo novo pra ele desfazer.');
  }catch(e){toast('Não consegui aprovar agora. Tenta de novo daqui a pouco.');if(btn)btn.disabled=false}
}
export async function cancelar(id,btn,rerender){
  if(btn)btn.disabled=true;
  if(S.demo||(MEM&&MEM.demo)){MEM.acoes=acoesDe().filter(a=>String(a.id)!==String(id));rerender();toast('Cancelado.');return}
  try{const{data,error}=await S.sb.from('gestor_acoes').delete().eq('id',+id).eq('estado','aprovada').select('id');
    if(error){toast('Não consegui cancelar agora.');if(btn)btn.disabled=false;return}
    if(!data||!data.length){toast('O script já pegou essa ordem: não dá mais pra cancelar.');limparConta();carregarConta().then(rerender);return}
    MEM.acoes=acoesDe().filter(a=>String(a.id)!==String(id));rerender();toast('Cancelado. Nada vai mudar na conta.');
  }catch(e){toast('Não consegui cancelar agora.');if(btn)btn.disabled=false}
}

// escalar pro próximo país: grava o plano em gestor_campanhas pro script criar pausada (na demo fica só na tela)
export async function aprovarEscala(n,btn,rerender){
  const P=planoPronto(n);if(!P)return;
  const box=btn.closest('[data-econf]'),v=s=>+((box&&box.querySelector(s)||{}).value||0);
  const r=comValores(P,v('[data-eorc]'),v('[data-ecpc]'));if(r.erro){toast(r.erro);return}
  const linha={produto:String(n).slice(0,120),nome:r.plano.nome,plano:r.plano};
  if(btn)btn.disabled=true;
  if(S.demo||(MEM&&MEM.demo)){MEM.subidas=[{...linha,id:Date.now(),estado:'aprovada',criado_em:new Date().toISOString(),aplicado_em:null,resposta:''},...subidasDe()];rerender();toast('Na demo nada vai pra conta. Na tua, o script cria a campanha pausada na próxima execução.');return}
  if(!S.sb||!S.email){toast('Entra com a tua conta do ZenSpy pra subir.');if(btn)btn.disabled=false;return}
  try{const{data,error}=await S.sb.from('gestor_campanhas').insert(linha).select('id,produto,nome,estado,plano,criado_em,aplicado_em,resposta').single();
    if(error||!data){toast('Não consegui aprovar agora. Tenta de novo daqui a pouco.');if(btn)btn.disabled=false;return}
    MEM.subidas=[data,...subidasDe()];rerender();toast(scriptCriaRows(MEM.rows)?'Aprovada. O script cria a campanha pausada na próxima execução.':'Aprovada. Troca o script na conta pelo novo pra ele criar.');
  }catch(e){toast('Não consegui aprovar agora. Tenta de novo daqui a pouco.');if(btn)btn.disabled=false}
}
export async function cancelarEscala(id,btn,rerender){
  if(btn)btn.disabled=true;
  if(S.demo||(MEM&&MEM.demo)){MEM.subidas=subidasDe().filter(s=>String(s.id)!==String(id));rerender();toast('Cancelado.');return}
  try{const{data,error}=await S.sb.from('gestor_campanhas').delete().eq('id',+id).eq('estado','aprovada').select('id');
    if(error){toast('Não consegui cancelar agora.');if(btn)btn.disabled=false;return}
    if(!data||!data.length){toast('O script já pegou essa campanha: não dá mais pra cancelar.');limparConta();carregarConta().then(rerender);return}
    MEM.subidas=subidasDe().filter(s=>String(s.id)!==String(id));rerender();toast('Cancelado. Nada vai subir na conta.');
  }catch(e){toast('Não consegui cancelar agora.');if(btn)btn.disabled=false}
}

// põe a comissão de verdade no Piloto (ideia 115) e liga de novo o freio e a meta do produto com ela
export async function usarComissao(i,btn,rerender){
  const r=CRE[+i];if(!r)return;
  if(btn)btn.disabled=true;
  const reF=freiosDe().some(f=>f.produto===r.n&&f.estado==='armado'),reM=metasDe().some(m=>m.produto===r.n&&m.estado==='armado');
  guardarCom(r.n,r.media);rerender();
  if(reF)await ligarFreio(r.n,null,rerender);
  if(reM)await ligarMeta(r.n,null,rerender);
  toast(`Comissão de ${r.n} no ZenSpy: ${String(r.media).replace('.',',')} dólares por venda. A ordem do dia já usa o valor novo${reF||reM?`, e ${[reF?'o freio':'',reM?'a meta automática':''].filter(Boolean).join(' e ')} também`:''}.`);
}

// liga o freio do produto (na demo fica só na tela)
export async function ligarFreio(n,btn,rerender){
  const X=ULT.find(x=>x.n===n);if(!X)return;
  const P=planoFreio(X,+dadosPiloto(n).trava||0,X.cot||1);if(!P){toast('Não deu pra montar o freio: confere a comissão no Piloto.');return}
  const{sug,...linha}=P;
  if(btn)btn.disabled=true;
  const hj=new Date().toISOString().slice(0,10);
  if(S.demo||(MEM&&MEM.demo)){MEM.freios=[{...linha,id:Date.now(),estado:'armado',desde:hj,perda:null},...freiosDe()];rerender();toast('Na demo nada vai pra conta. Na tua, o script confere o freio a cada execução.');return}
  if(!S.sb||!S.email){toast('Entra com a tua conta do ZenSpy pra ligar o freio.');if(btn)btn.disabled=false;return}
  try{
    const velho=freiosDe().find(f=>f.produto===n&&f.estado==='armado');
    if(velho){const{error:e1}=await S.sb.from('gestor_freios').delete().eq('id',+velho.id);if(e1){toast('Não consegui ligar o freio agora.');if(btn)btn.disabled=false;return}}
    const{data,error}=await S.sb.from('gestor_freios').insert(linha).select('id,produto,campanhas,limite,comissao,moeda,desde,estado,perda,conferido_em,disparou_em,resposta').single();
    if(error||!data){toast('Não consegui ligar o freio agora. Tenta de novo daqui a pouco.');if(btn)btn.disabled=false;return}
    MEM.freios=[data,...freiosDe().filter(f=>!velho||f.id!==velho.id)];rerender();
    toast(X.freia?'Freio ligado. O script confere na próxima execução.':'Freio ligado. Troca o script na conta pelo novo pra ele conferir.');
  }catch(e){toast('Não consegui ligar o freio agora. Tenta de novo daqui a pouco.');if(btn)btn.disabled=false}
}
export async function desligarFreio(id,btn,rerender){
  if(btn)btn.disabled=true;
  if(S.demo||(MEM&&MEM.demo)){MEM.freios=freiosDe().filter(f=>String(f.id)!==String(id));rerender();toast('Freio desligado.');return}
  try{const{error}=await S.sb.from('gestor_freios').delete().eq('id',+id);
    if(error){toast('Não consegui desligar agora.');if(btn)btn.disabled=false;return}
    MEM.freios=freiosDe().filter(f=>String(f.id)!==String(id));rerender();toast('Freio desligado. O script não pausa mais esse produto sozinho.');
  }catch(e){toast('Não consegui desligar agora.');if(btn)btn.disabled=false}
}

// liga o acelerador da campanha do produto (na demo fica só na tela); só com o freio armado
export async function ligarAcel(n,btn,rerender,teto=0){
  const X=ULT.find(x=>x.n===n);if(!X)return;
  const P=planoAcel(X,{rows:MEM&&MEM.rows,teto,cot:X.cot||1});if(!P){toast('O teto precisa ser maior que o orçamento de hoje.');return}
  const{orc,...linha}=P;
  if(btn)btn.disabled=true;
  const hj=new Date().toISOString().slice(0,10);
  if(S.demo||(MEM&&MEM.demo)){MEM.acel=[{...linha,id:Date.now(),estado:'armado',desde:hj,ultimo_em:null,orcamento:null,subidas:0,conferido_em:null,resposta:''},...acelsDe().filter(a=>a.campanha!==P.campanha)];rerender();toast('Na demo nada vai pra conta. Na tua, o script confere 1x por dia.');return}
  if(!S.sb||!S.email){toast('Entra com a tua conta do ZenSpy pra ligar o acelerador.');if(btn)btn.disabled=false;return}
  try{
    const velho=acelsDe().find(a=>a.campanha===P.campanha);
    if(velho){const{error:e1}=await S.sb.from('gestor_aceleradores').delete().eq('id',+velho.id);if(e1){toast('Não consegui ligar o acelerador agora.');if(btn)btn.disabled=false;return}}
    const{data,error}=await S.sb.from('gestor_aceleradores').insert(linha).select('id,produto,campanha,meta,teto,passo,moeda,desde,estado,ultimo_em,orcamento,subidas,conferido_em,resposta').single();
    if(error||!data){toast('Não consegui ligar o acelerador agora. Tenta de novo daqui a pouco.');if(btn)btn.disabled=false;return}
    MEM.acel=[data,...acelsDe().filter(a=>!velho||a.id!==velho.id)];rerender();
    toast(X.acelera?'Acelerador ligado. O script confere na próxima execução do dia.':'Acelerador ligado. Troca o script na conta pelo novo pra ele subir o orçamento.');
  }catch(e){toast('Não consegui ligar o acelerador agora. Tenta de novo daqui a pouco.');if(btn)btn.disabled=false}
}
export async function desligarAcel(id,btn,rerender){
  if(btn)btn.disabled=true;
  if(S.demo||(MEM&&MEM.demo)){MEM.acel=acelsDe().filter(a=>String(a.id)!==String(id));rerender();toast('Acelerador desligado.');return}
  try{const{error}=await S.sb.from('gestor_aceleradores').delete().eq('id',+id);
    if(error){toast('Não consegui desligar agora.');if(btn)btn.disabled=false;return}
    MEM.acel=acelsDe().filter(a=>String(a.id)!==String(id));rerender();toast('Acelerador desligado. O orçamento fica como está e o script não sobe mais sozinho.');
  }catch(e){toast('Não consegui desligar agora.');if(btn)btn.disabled=false}
}

// liga a meta de CPA automática da campanha do produto (na demo fica só na tela); só com o freio armado
export async function ligarMeta(n,btn,rerender){
  const X=ULT.find(x=>x.n===n);if(!X)return;
  const P=planoMeta(X,{cot:X.cot||1});if(!P){toast('Põe a comissão no Piloto antes de ligar a meta automática.');return}
  if(btn)btn.disabled=true;
  const hj=new Date().toISOString().slice(0,10);
  if(S.demo||(MEM&&MEM.demo)){MEM.metas=[{...P,id:Date.now(),estado:'armado',desde:hj,meta_atual:null,ultimo_em:null,mudancas:0,conferido_em:null,resposta:''},...metasDe().filter(a=>a.campanha!==P.campanha)];rerender();toast('Na demo nada vai pra conta. Na tua, o script confere 1x por dia.');return}
  if(!S.sb||!S.email){toast('Entra com a tua conta do ZenSpy pra ligar a meta automática.');if(btn)btn.disabled=false;return}
  try{
    const velho=metasDe().find(a=>a.campanha===P.campanha);
    if(velho){const{error:e1}=await S.sb.from('gestor_metas').delete().eq('id',+velho.id);if(e1){toast('Não consegui ligar a meta automática agora.');if(btn)btn.disabled=false;return}}
    const{data,error}=await S.sb.from('gestor_metas').insert(P).select('id,produto,campanha,empate,alvo,moeda,desde,estado,meta_atual,ultimo_em,mudancas,conferido_em,resposta').single();
    if(error||!data){toast('Não consegui ligar a meta automática agora. Tenta de novo daqui a pouco.');if(btn)btn.disabled=false;return}
    MEM.metas=[data,...metasDe().filter(a=>!velho||a.id!==velho.id)];rerender();
    toast(X.ajusta?'Meta automática ligada. O script confere na próxima execução do dia.':'Meta automática ligada. Troca o script na conta pelo novo pra ele cuidar da meta.');
  }catch(e){toast('Não consegui ligar a meta automática agora. Tenta de novo daqui a pouco.');if(btn)btn.disabled=false}
}
export async function desligarMeta(id,btn,rerender){
  if(btn)btn.disabled=true;
  if(S.demo||(MEM&&MEM.demo)){MEM.metas=metasDe().filter(a=>String(a.id)!==String(id));rerender();toast('Meta automática desligada.');return}
  try{const{error}=await S.sb.from('gestor_metas').delete().eq('id',+id);
    if(error){toast('Não consegui desligar agora.');if(btn)btn.disabled=false;return}
    MEM.metas=metasDe().filter(a=>String(a.id)!==String(id));rerender();toast('Meta automática desligada. A meta fica como está no Google Ads e o script não mexe mais nela.');
  }catch(e){toast('Não consegui desligar agora.');if(btn)btn.disabled=false}
}

// anúncio reprovado -> Socorro já com o motivo e o produto da campanha
function abrirSocorroPol(P){
  if(!P)return;
  const n=produtoDaCampanha(P.campanha,Object.keys(S.products||{}));
  import('./socorro.js?v=62').then(m=>m.abrirSocorro({texto:textoSocorro(P),tipo:'anuncio',produto:n&&n!=='-'?n:''})).catch(()=>toast('Não deu pra abrir agora. Recarrega a página.'));
}
// sinal de invasão na página -> Socorro já em Site infectado, com o domínio da página
function abrirSocorroInf(f){
  if(!f)return;
  const n=produtoDaCampanha(f.campanha,Object.keys(S.products||{}));
  const dom=String(f.pag||'').replace(/^https?:\/\//i,'').replace(/^www\./i,'').replace(/[\/?#].*$/,'');
  import('./socorro.js?v=62').then(m=>m.abrirSocorro({texto:'Ad disapproved: Compromised sites',tipo:'anuncio',produto:n&&n!=='-'?n:'',dominio:dom})).catch(()=>toast('Não deu pra abrir agora. Recarrega a página.'));
}
// cliques e escolhas na faixa (el = o bloco do painel)
export function ligarConta(el,rerender,{frase}={}){
  el.addEventListener('click',e=>{
    const es=e.target.closest('[data-esub]');if(es){const c=es.closest('li').querySelector('[data-econf]');if(c)c.hidden=!c.hidden;return}
    if(e.target.closest('[data-enao]')){const c=e.target.closest('[data-econf]');if(c)c.hidden=true;return}
    const eo=e.target.closest('[data-eok]');if(eo){aprovarEscala(eo.dataset.eok,eo,rerender);return}
    const ec=e.target.closest('[data-ecanc]');if(ec){cancelarEscala(ec.dataset.ecanc,ec,rerender);return}
    const ef=e.target.closest('[data-efrase]');if(ef){if(frase)frase(`${ef.dataset.en} ${cname(ef.dataset.efrase)}`);else toast('Abre o produto e usa a Da frase à campanha pra montar no país novo.');return}
    const g=e.target.closest('[data-cgera]');if(g){gerar(g.closest('.gconta'),rerender);return}
    if(e.target.closest('[data-cdesl]')){save(KD,1);rerender();toast('Tudo bem. Dá pra ligar depois pelo Piloto, no passo 4.');return}
    const ap=e.target.closest('[data-aplic]');if(ap){const c=ap.closest('li').querySelector('[data-conf]');if(c)c.hidden=!c.hidden;return}
    if(e.target.closest('[data-anao]')){const c=e.target.closest('[data-conf]');if(c)c.hidden=true;return}
    if(e.target.closest('[data-agera]')){gerarECopiar(true);return}
    const c1=e.target.closest('[data-cr1]');if(c1){const c=c1.closest('li').querySelector('[data-crc]');if(c)c.hidden=!c.hidden;return}
    if(e.target.closest('[data-crn]')){const c=e.target.closest('[data-crc]');if(c)c.hidden=true;return}
    const ck=e.target.closest('[data-crk]');if(ck){usarComissao(ck.dataset.crk,ck,rerender);return}
    const ok=e.target.closest('[data-aok]');if(ok){aprovar(ok.dataset.aok,ok,rerender);return}
    const li=e.target.closest('[data-limp]');if(li){const c=li.closest('.glimp').querySelector('[data-lconf]');if(c)c.hidden=!c.hidden;return}
    if(e.target.closest('[data-lnao]')){const c=e.target.closest('[data-lconf]');if(c)c.hidden=true;return}
    const lo=e.target.closest('[data-lok]');if(lo){aprovarLimpeza(lo.dataset.lok,lo,rerender);return}
    const bo=e.target.closest('[data-bons]');if(bo){const c=bo.closest('.gbons').querySelector('[data-bconf]');if(c)c.hidden=!c.hidden;return}
    if(e.target.closest('[data-bnao]')){const c=e.target.closest('[data-bconf]');if(c)c.hidden=true;return}
    const bk=e.target.closest('[data-bok]');if(bk){aprovarBons(bk.dataset.bok,bk,rerender);return}
    const qb=e.target.closest('[data-qneg],[data-qpal]');if(qb){const c=qb.closest('.gcomu').querySelector(`[data-qconf="${qb.dataset.qneg!=null?'neg':'pal'}"]`);if(c)c.hidden=!c.hidden;return}
    if(e.target.closest('[data-qnao]')){const c=e.target.closest('[data-qconf]');if(c)c.hidden=true;return}
    const qk=e.target.closest('[data-qnok],[data-qpok]');if(qk){aprovarComu(qk.dataset.qnok!=null?qk.dataset.qnok:qk.dataset.qpok,qk.dataset.qnok!=null?'neg':'pal',qk,rerender);return}
    const md=e.target.closest('[data-mdesf]');if(md){const c=md.closest('li').querySelector('[data-mconf]');if(c)c.hidden=!c.hidden;return}
    if(e.target.closest('[data-mnao]')){const c=e.target.closest('[data-mconf]');if(c)c.hidden=true;return}
    const mo=e.target.closest('[data-mok]');if(mo){aprovarDesfazer(mo.dataset.mok,mo,rerender);return}
    const gg=e.target.closest('[data-geo]');if(gg){const c=gg.closest('li').querySelector('[data-gconf]');if(c)c.hidden=!c.hidden;return}
    if(e.target.closest('[data-gnao]')){const c=e.target.closest('[data-gconf]');if(c)c.hidden=true;return}
    const gk=e.target.closest('[data-gok]');if(gk){aprovarPresenca(gk.dataset.gok,gk,rerender);return}
    const a1=e.target.closest('[data-ap1]');if(a1){const c=a1.closest('li').querySelector('[data-apc]');if(c)c.hidden=!c.hidden;return}
    if(e.target.closest('[data-apn]')){const c=e.target.closest('[data-apc]');if(c)c.hidden=true;return}
    const ak=e.target.closest('[data-apk]');if(ak){aprovarAparelho(ak.dataset.apk,ak,rerender);return}
    const am1=e.target.closest('[data-am1]');if(am1){const c=am1.closest('.gaimax').querySelector(`[data-amc="${am1.dataset.am1}"]`);if(c)c.hidden=!c.hidden;return}
    const dp1=e.target.closest('[data-dp1]');if(dp1){const c=dp1.closest('li').querySelector(`[data-dpc="${dp1.dataset.dp1}"]`);if(c)c.hidden=!c.hidden;return}
    if(e.target.closest('[data-dpn]')){const c=e.target.closest('[data-dpc]');if(c)c.hidden=true;return}
    const dpk=e.target.closest('[data-dpk]');if(dpk){aprovarDuplicada(dpk.dataset.dpk,dpk,rerender);return}
    const amk=e.target.closest('[data-amk]');if(amk){aprovarAiMax(amk.dataset.amk,amk,rerender);return}
    const amn=e.target.closest('[data-amn]');if(amn){const c=amn.closest('.gcconf');if(c)c.hidden=true;return}
    const h1=e.target.closest('[data-hr1]');if(h1){const c=h1.closest('li').querySelector('[data-hrc]');if(c)c.hidden=!c.hidden;return}
    if(e.target.closest('[data-hrn]')){const c=e.target.closest('[data-hrc]');if(c)c.hidden=true;return}
    const hk=e.target.closest('[data-hrk]');if(hk){aprovarHorario(hk.dataset.hrk,hk,rerender);return}
    const n1=e.target.closest('[data-nt1]');if(n1){const c=n1.closest('li').querySelector('[data-ntc]');if(c)c.hidden=!c.hidden;return}
    if(e.target.closest('[data-ntn]')){const c=e.target.closest('[data-ntc]');if(c)c.hidden=true;return}
    const nk=e.target.closest('[data-ntk]');if(nk){aprovarRede(nk.dataset.ntk,nk,rerender);return}
    const t1=e.target.closest('[data-tt1]');if(t1){const c=t1.closest('li').querySelector('[data-ttc]');if(c)c.hidden=!c.hidden;return}
    if(e.target.closest('[data-ttn]')){const c=e.target.closest('[data-ttc]');if(c)c.hidden=true;return}
    const tk=e.target.closest('[data-ttk]');if(tk){aprovarTitulo(tk.dataset.ttk,tk,rerender);return}
    const pe1=e.target.closest('[data-pe1]');if(pe1){const c=pe1.closest('li').querySelector('[data-pec]');if(c)c.hidden=!c.hidden;return}
    if(e.target.closest('[data-pen]')){const c=e.target.closest('[data-pec]');if(c)c.hidden=true;return}
    const pek=e.target.closest('[data-pek]');if(pek){aprovarPreco(pek.dataset.pek,pek,rerender);return}
    const gn1=e.target.closest('[data-gn1]');if(gn1){const c=gn1.closest('li').querySelector('[data-gnc]');if(c)c.hidden=!c.hidden;return}
    if(e.target.closest('[data-gnn]')){const c=e.target.closest('[data-gnc]');if(c)c.hidden=true;return}
    const gnk=e.target.closest('[data-gnk]');if(gnk){aprovarGancho(gnk.dataset.gnk,gnk,rerender);return}
    const ex1=e.target.closest('[data-ex1]');if(ex1){const c=ex1.closest('li').querySelector('[data-exc]');if(c)c.hidden=!c.hidden;return}
    if(e.target.closest('[data-exn]')){const c=e.target.closest('[data-exc],[data-epc]');if(c)c.hidden=true;return}
    const exk=e.target.closest('[data-exk]');if(exk){aprovarFrases(exk.dataset.exk,exk,rerender);return}
    const ep1=e.target.closest('[data-ep1]');if(ep1){const c=ep1.closest('li.ggeo').querySelector('[data-epc]');if(c)c.hidden=!c.hidden;return}
    const epk=e.target.closest('[data-epk]');if(epk){aprovarPrecos(epk.dataset.epk,epk,rerender);return}
    const ca=e.target.closest('[data-acanc]');if(ca){cancelar(ca.dataset.acanc,ca,rerender);return}
    const fl=e.target.closest('[data-fliga]');if(fl){const c=fl.closest('li').querySelector('[data-fconf]');if(c)c.hidden=!c.hidden;return}
    if(e.target.closest('[data-fnao]')){const c=e.target.closest('[data-fconf]');if(c)c.hidden=true;return}
    const fo=e.target.closest('[data-fok]');if(fo){ligarFreio(fo.dataset.fok,fo,rerender);return}
    const fd=e.target.closest('[data-fdesl]');if(fd){desligarFreio(fd.dataset.fdesl,fd,rerender);return}
    const xl=e.target.closest('[data-xliga]');if(xl){const c=xl.closest('li').querySelector('[data-xconf]');if(c)c.hidden=!c.hidden;return}
    if(e.target.closest('[data-xnao]')){const c=e.target.closest('[data-xconf]');if(c)c.hidden=true;return}
    const xo=e.target.closest('[data-xok]');if(xo){const t=xo.closest('[data-xconf]').querySelector('[data-xteto]');ligarAcel(xo.dataset.xok,xo,rerender,t?+t.value||0:0);return}
    const xd=e.target.closest('[data-xdesl]');if(xd){desligarAcel(xd.dataset.xdesl,xd,rerender);return}
    const mg=e.target.closest('[data-mliga]');if(mg){const c=mg.closest('li').querySelector('[data-mconf]');if(c)c.hidden=!c.hidden;return}
    if(e.target.closest('[data-mnao]')){const c=e.target.closest('[data-mconf]');if(c)c.hidden=true;return}
    const mk=e.target.closest('[data-mtok]');if(mk){ligarMeta(mk.dataset.mtok,mk,rerender);return}
    const mx=e.target.closest('[data-mdesl]');if(mx){desligarMeta(mx.dataset.mdesl,mx,rerender);return}
    const ps=e.target.closest('[data-polsoc]');if(ps){abrirSocorroPol(POL[+ps.dataset.polsoc]);return}
    const fi=e.target.closest('[data-funinf]');if(fi){abrirSocorroInf(FUN[+fi.dataset.funinf]);return}
    if(e.target.closest('[data-crecarr]')){limparConta();carregarConta().then(C=>{rerender();toast(C.rows&&C.rows.length?'Chegou! A ordem do dia está no painel.':'Ainda não chegou nada. Executa o script uma vez no Google Ads e confere de novo.')});return}
  });
  el.addEventListener('change',e=>{
    const s=e.target.closest('[data-cvinc]');if(!s||!s.value)return;
    vincular(s.dataset.cvinc,s.value);rerender();
    toast(s.value==='-'?'Certo, essa campanha fica fora da ordem do dia.':`Campanha ligada a ${s.value}.`);
  });
}
