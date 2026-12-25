// Da frase à campanha: o assinante escreve o que quer vender ("quero vender suplemento de glicose nos EUA")
// e vê, passo a passo na tela, o ZenSpy escolher o produto pelos dados da última coleta, montar a página de
// review, gerar palavras, negativas e anúncios, mostrar a prévia no Google e entregar a campanha pronta pro
// Google Ads Editor. Sem IA paga: a frase é lida por palavras (nicho, país, orçamento e nome de produto) e,
// quando não dá pra entender, os campos aparecem pra escolher. Tudo roda no navegador.
import {riscoNome} from './nomes.js?v=1';
import {S,ALVOS,EUROPA} from './state.js';
import {checarLink,linkH,erroLink} from './link.js?v=1';
import {$,esc,fmt,usd,cname,emPais,fmtData,selo,toast,save} from './util.js';
import {stats,sinalPais,perTxt,restricaoBruta,proibeGoogle,quedaDe,tend3m,pctTxt} from './stats.js?v=14';
import {NICHOS,nichoDe,rotuloNicho} from './nicho.js';
import {nomeKw,titulos,NEGATIVAS,intencao,planilhaEditor} from './kit.js?v=59';
import {htmlPagina,seletorIdioma,idiomaInicial,linkOk,camposPagina,lerCampos,baixarPagina,avisoFalta,carregarFicha,dadosDe,resumoFicha,campoRastreio,lerRastreio,campoVideo,lerVideo,previaVideo,avisoVideoRuim,guiaNoAr,baixarZip,campoOrdem,lerOrdem,campoVersao,campoRede} from './pagina.js?v=47';
import {htmlPrevia} from './previa.js?v=3';
import {campoConsent,lerConsent,ehEuropa} from './consent.js?v=3';
import {IDIOMA_ADS} from './idioma/anuncio.js?v=2';
import {recursos} from './recursos.js?v=4';
import {linhaForca} from './forca.js?v=3';
import {aprendeuDe,levarPara,levarTxt} from './levar.js?v=41';
import {palavrasLocais,negativasLocais,NOME_LINGUA} from './idioma/palavras.js?v=3';
import {bloqueadaPor} from './negativas.js?v=2';
import {brutasDe,filtrarComunidade,carregarNegComu,palavrasBrutasDe,filtrarPalavras} from './negcomu.js?v=3';
import {essencial} from './modo.js?v=1';
import {cpcInicial,lanceCurto} from './lancereal.js?v=5';
import {verbaBolso,poucaVerba,poucaDia,soComprador,soExata,SO_EXATA_TXT} from './bolso.js?v=4';
import {produtorNaBusca,sitesDoProdutor,disputaNoPais,demoProdutorHist} from './produtormarca.js?v=1';

/* ---------- leitura da frase (sem IA) ---------- */
export const normaliza=t=>String(t||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/\s+/g,' ').trim();

// palavras em português (e as mais comuns em inglês) de cada nicho; a ordem importa (intestino antes de emagrecer)
const NICHO_PT=[
  ['glicose',/glicose|glicemia|acucar no sangue|diabet|insulina|\bsugar\b|gluc/],
  ['bucal',/\bdentes?\b|bucal|gengiva|halito|\bboca\b|dental|teeth|tooth/],
  ['audicao',/audicao|ouvid|zumbido|surdez|tinnit|hearing/],
  ['visao',/\bvisao\b|\bolhos?\b|enxerg|\bvista\b|vision|\beyes?\b/],
  ['nervos',/nervo|neuropat|formigament|ciatic|nerve/],
  ['feminina',/mulher|feminin|menopausa|women/],
  ['masculina',/masculin|\bhomens?\b|prostata|testosteron|libido|erec|disfuncao|potencia sexual|prostate|\bmen\b|\bmale\b/],
  ['cerebro',/cerebro|memoria|\bfoco\b|cognit|\bbrain\b|memory/],
  ['beleza',/\bpele\b|cabelo|calvicie|\bunhas?\b|beleza|colageno|\brugas?\b|fungo|micose|\bskin\b|\bhair\b/],
  ['intestino',/intestin|digest|estomago|prisao de ventre|inchad|inchac|probiotic|\bgut\b/],
  ['emagrecer',/emagrec|perder peso|\bpeso\b|gordura|barriga|dieta|metabolism|obesidade|weight|\bslim|\bfat\b|\bketo\b/],
  ['detox',/figado|\brins?\b|detox|bexiga|\bliver\b|kidney/],
  ['coracao',/coracao|pressao|colesterol|circulac|varizes|\bheart\b|blood pressure/],
  ['articulacao',/articulac|\bdor\b|\bdores\b|joelho|\bjuntas?\b|artrite|artrose|\bjoints?\b|\bpain\b/],
  ['sono',/\bsono\b|dormir|insonia|\bsleep/],
  ['energia',/energia|imunidade|cansaco|fadiga|pulmao|pulmoes|tireoide|ansiedade|estresse|energy|immun/],
  ['ecom',/gadget|e-?commerce|produto fisico|eletronico/],
];
const PAIS_PT=[
  ['US',/\b(eua|e\.u\.a\.?|estados unidos|usa|u\.s\.a?\.?|america|americanos?|united states)\b/],
  ['GB',/\b(reino unido|inglaterra|uk|gra[- ]bretanha|britanicos?|londres|england|united kingdom)\b/],
  ['CA',/\b(canada|canadenses?)\b/],
  ['AU',/\b(australia|australianos?)\b/],
  ['NZ',/\b(nova zelandia|new zealand)\b/],
  ['IE',/\b(irlanda|ireland)\b/],
  ['DE',/\b(alemanha|germany)\b/],['FR',/\b(franca|france)\b/],['IT',/\b(italia|italy)\b/],['ES',/\b(espanha|spain)\b/],
  ['NL',/\b(holanda|paises baixos|netherlands)\b/],['BE',/\b(belgica|belgium)\b/],['SE',/\b(suecia|sweden)\b/],['NO',/\b(noruega|norway)\b/],
  ['DK',/\b(dinamarca|denmark)\b/],['CH',/\b(suica|switzerland)\b/],['AT',/\b(austria)\b/],['EU',/\b(europa|europe)\b/],
];

// produto citado pelo nome ("quero vender Mitolyn"): o nome mais comprido que aparece inteiro na frase
function produtoNaFrase(t,nomes){
  let melhor=null;
  for(const n of nomes){
    const k=normaliza(nomeKw(n));if(k.length<4)continue;
    const i=t.indexOf(k);if(i<0)continue;
    const antes=t[i-1],depois=t[i+k.length];
    if((antes&&/[a-z0-9]/.test(antes))||(depois&&/[a-z0-9]/.test(depois)))continue;
    if(!melhor||k.length>melhor.k.length)melhor={n,k};
  }
  return melhor&&melhor.n;
}

// {nicho, pais, europa, orc, produto}: o que deu pra entender da frase. Nada é inventado: o que não bate fica null.
export function lerPedido(txt,nomes=Object.keys(S.products)){
  const t=normaliza(txt);
  const r={nicho:null,pais:null,europa:null,orc:null,produto:null};
  if(!t)return r;
  r.produto=produtoNaFrase(t,nomes);
  // o nome do produto sai do texto antes de procurar nicho ("Gluco" não precisa virar o nicho)
  const semNome=r.produto?t.replace(normaliza(nomeKw(r.produto)),' '):t;
  for(const[k,rx]of NICHO_PT)if(rx.test(semNome)){r.nicho=k;break}
  if(!r.nicho)for(const[k,,rx]of NICHOS)if(rx.test(semNome)){r.nicho=k;break}
  // país: o que aparece primeiro na frase
  let pos=1e9;
  for(const[cc,rx]of PAIS_PT){const m=rx.exec(t);if(m&&m.index<pos){pos=m.index;if(ALVOS.includes(cc)){r.pais=cc;r.europa=null}else{r.europa=cc;r.pais=null}}}
  // orçamento por dia em dólar: "20 dólares por dia", "US$ 15/dia", "$30 ao dia"
  const o=/(?:us\$|\$)\s*(\d{1,4}(?:[.,]\d{1,2})?)|(\d{1,4}(?:[.,]\d{1,2})?)\s*(?:dolares?|usd|us\$|\$)/.exec(t);
  if(o){const v=parseFloat((o[1]||o[2]).replace(',','.'));if(v>=1&&v<=5000)r.orc=v}
  return r;
}

/* ---------- escolha do produto pelos dados ---------- */
const BONS=['Vale testar','Livre','Com cautela'];
// nota de 0 a 1: espaço pra anunciar, procura, comissão e procura escalando (a mesma base do Top 3)
export function notaEscolha({per,vol,pay,tend,cautela,queda}){
  let sc=.45*Math.min(Math.log10(Math.max(per,1))/4,1)+.3*Math.min(Math.log10(Math.max(vol,1))/5,1)+.15*Math.min((pay||100)/200,1)
    +.1*(tend&&tend.k==='up'&&tend.pct!=null?Math.min(tend.pct,100)/100:0);
  if(cautela)sc*=.85;if(queda)sc*=.7;
  return sc;
}
// um país (cc) ou o melhor país Tier 1 do produto
function linhaPais(n,p,cc){
  if(cc){const d=p.c[cc];if(!d)return null;return{cc,...d,isN:false,per:(d.vol||0)/((d.ads||0)+1)}}
  return stats(p).best||null;
}
// candidatos de um nicho (ou de todos) num país (ou no melhor país de cada um), da melhor nota pra pior
export function candidatos({nicho,pais,produto}={}){
  const out=[];let medidos=0;
  for(const n of Object.keys(S.products)){
    if(produto&&n!==produto)continue;
    const m=S.meta[n]||{},p=S.products[n];
    if(!produto&&nicho&&nichoDe(n,m)!==nicho)continue;
    if(!produto&&nicho!=='ecom'&&m.tipo==='ecommerce'&&nicho)continue;
    const r=linhaPais(n,p,pais);
    if(r&&r.ads!=null)medidos++;
    // fora: nome confundido, rede que proíbe Google ou anunciar no nome (a campanha é no nome do produto)
    if(m.nome_confuso||riscoNome(n)||proibeGoogle(m)||/brand/i.test(restricaoBruta(m)))continue;   // nome genérico ou parecido com outra coisa: js/nomes.js
    if(!r||r.ads==null||(r.vol||0)<S.th.m)continue;
    const v=sinalPais(r);if(!BONS.includes(v[1]))continue;
    const tend=tend3m(m),queda=!!quedaDe(n);
    const pay=+m.payout||0;
    out.push({n,cc:r.cc,vol:r.vol||0,ads:r.ads,per:r.per,cpc:+r.cpc||0,pay,v:queda&&v[0]==='g'?['y','Com cautela']:v,tend,queda,
      sc:notaEscolha({per:r.per,vol:r.vol||0,pay,tend,cautela:v[0]==='y',queda})});
  }
  out.sort((a,b)=>b.sc-a.sc);
  return{lista:out,medidos};
}
// escolha final: no país pedido; se lá não tiver espaço, no melhor país do nicho (e diz isso)
export function escolher(ped){
  let{lista,medidos}=candidatos(ped),trocouPais=false;
  if(!lista.length&&ped.pais){const r=candidatos({...ped,pais:null});if(r.lista.length){lista=r.lista;trocouPais=true;medidos=r.medidos}}
  return{top:lista.slice(0,3),total:lista.length,medidos,trocouPais};
}

/* ---------- a campanha ---------- */
// palavras: as medidas na coleta (do país, da mais buscada pra menos) e as de fundo de funil; sempre com "review"
export function palavras(n,pal=[],cc){
  const puro=nomeKw(n),soma=new Map(),ecom=(S.meta[n]||{}).tipo==='ecommerce';   // gadget não tem ingrediente
  for(const r of pal){if(cc&&r.pais!==cc)continue;const k=String(r.palavra||'').toLowerCase().trim();if(!k)continue;soma.set(k,(soma.get(k)||0)+(+r.volume||0))}
  const medidas=[...soma].sort((a,b)=>b[1]-a[1]).map(([k])=>k).filter(k=>{const it=intencao(k,puro);return(!it||it[0]!=='j')&&!(ecom&&/\bingredients?\b/.test(k))});
  const base=[`${puro} review`,`${puro} reviews`,`is ${puro} legit`,`does ${puro} work`,`${puro} price`,`buy ${puro}`,`${puro} where to buy`,...(ecom?[]:[`${puro} ingredients`])];
  const L=[...new Set([...medidas,...base])].slice(0,14);
  if(!L.some(k=>k.includes('review')))L.unshift(`${puro} review`);
  return{L,medidas:medidas.length};
}
export function montar(c,{pal=[],orc,ano,idioma,comprador=false}={}){
  const{L:L0,medidas}=palavras(c.n,pal,c.cc);
  // o mesmo produto já testado em outro país: leva o que o teste ensinou (palavras que venderam, negativas)
  const{kws:L1,negs:NG,lev}=levarPara(aprendeuDe(c.n),{kws:L0,negs:NEGATIVAS,cc:c.cc});
  // campanha fora do inglês: soma as de fundo de funil no idioma da página (sem medida, confere no Planejador)
  const locais=palavrasLocais(nomeKw(c.n),idioma,(S.meta[c.n]||{}).tipo==='ecommerce').filter(k=>!L1.includes(k));
  // buscas que venderam pra 3+ assinantes nesse produto (ideia 102), menos as que uma negativa bloqueia
  const palsComu=filtrarPalavras(palavrasBrutasDe(c.n),{kws:[...L1,...locais],negs:NG,nome:nomeKw(c.n)}).map(r=>r.termo);
  // ideia 148: pouca verba vai toda nas 3 a 5 palavras do comprador, só em [exata] (as que venderam pra outros e as do idioma da página vêm antes)
  const L=comprador?soComprador([...palsComu,...locais,...L1],nomeKw(c.n)):[...L1,...locais,...palsComu];
  // negativas no idioma da página, menos a que bloquear palavra da campanha
  const negsLoc=negativasLocais(idioma).filter(g=>!NG.some(x=>(typeof x==='string'?x:x.txt)===g)&&!L.some(k=>bloqueadaPor(k,[g])));
  // negativas que 3+ assinantes já puseram nesse produto depois de pagar clique sem venda (ideia 101)
  const negsComu=filtrarComunidade(brutasDe(c.n),{base:[...NG.map(x=>typeof x==='string'?x:x.txt),...negsLoc],kws:L,nome:nomeKw(c.n)});
  const NGT=[...NG,...negsLoc,...negsComu.map(r=>r.neg)];
  const{t:T,d:D}=titulos(c.n,idioma);
  const R=recursos(ano,idioma);
  const m=S.meta[c.n]||{};
  const pagina=htmlPagina({nome:c.n,link:'',site:'',tipo:m.tipo,ano,dados:(S.ficha||{})[c.n]||{},idioma});
  const csv0=url=>planilhaEditor({nome:c.n,pais:c.cc,kws:L,negs:NGT,titulos:T,descricoes:D,url,orc:orc||S.orc||10,cpc:cpcInicial(c.n,c.cc,c.cpc),sitelinks:R.sl,frases:R.co});
  const csv=comprador?url=>soExata(csv0(url)):csv0;
  return{kws:L,medidas,locais:comprador?locais.filter(k=>L.includes(k)):locais,negsLoc,negsComu,palsComu:comprador?palsComu.filter(k=>L.includes(k)):palsComu,idioma,negs:NGT,lev,T,D,R,pagina,csv,comprador};
}

/* ---------- tela ---------- */
const lento=()=>!matchMedia('(prefers-reduced-motion: reduce)').matches;
const dorme=ms=>new Promise(r=>setTimeout(r,ms));
const slug=n=>nomeKw(n).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'campanha';
function baixar(blob,arquivo){
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=arquivo;
  document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000);
}
function utf16(txt){const b=new Uint8Array(2+txt.length*2);b[0]=0xFF;b[1]=0xFE;for(let i=0;i<txt.length;i++){const c=txt.charCodeAt(i);b[2+i*2]=c&255;b[3+i*2]=c>>8}return new Blob([b],{type:'text/csv;charset=utf-16le'})}

// exemplos com nicho que existe na base (e com espaço em algum país)
function exemplos(){
  const ex=[['glicose','US','quero vender suplemento de glicose nos EUA'],['emagrecer','GB','emagrecimento no Reino Unido com 20 dólares por dia'],
    ['sono','CA','algo pra sono no Canadá'],['articulacao','AU','dor nas articulações na Austrália'],['bucal','US','saúde dos dentes nos Estados Unidos'],['masculina','US','próstata nos EUA']];
  return ex.filter(([k,cc])=>candidatos({nicho:k,pais:cc}).lista.length).slice(0,4).map(x=>x[2]);
}
function nichosComDados(){
  const cnt={};for(const n of Object.keys(S.products)){const k=nichoDe(n,S.meta[n]||{});cnt[k]=(cnt[k]||0)+1}
  return[...NICHOS.map(([k])=>k),'ecom'].filter(k=>cnt[k]);
}

// lista das palavras; as do idioma do país vêm marcadas, porque não têm medida da coleta
function kwsH(K){
  const loc=new Set(K.locais||[]),lng=K.locais&&K.locais.length?NOME_LINGUA[K.idioma]||'':'';
  return`${lng?`<p class="chk">🗣️ ${fmt(K.locais.length)} em ${esc(lng)}, no idioma da página e dos anúncios. O robô mede as buscas em inglês, então estas vão sem medida: confere no Planejador de palavras-chave do Google antes de subir e tira a que não tiver busca.</p>`:''}
${K.negsLoc&&K.negsLoc.length?`<p class="chk">🚫 Mais ${fmt(K.negsLoc.length)} negativas em ${esc(NOME_LINGUA[K.idioma]||'')}: ${esc(K.negsLoc.slice(0,4).join(', '))}${K.negsLoc.length>4?' e outras':''}. Cortam quem busca de graça, feito em casa, a loja do país ou já comprou, e vão no arquivo do Editor.</p>`:''}
      <ul class="frkw">${K.kws.map((k,i)=>`<li style="--d:${i*60}ms">${esc(k)}${loc.has(k)?' <span class="tag">sem medida</span>':''}</li>`).join('')}</ul>`;
}

let ctx=null;   // {abrir}
let rodada=0;   // cada montagem nova cancela a anterior
let pular=false;

const PASSOS=[['ler','🧠','Lendo o teu pedido'],['produto','📊','Escolhendo o produto pelos dados'],['pagina','📝','Montando a página de review'],
  ['palavras','🔑','Gerando palavras-chave e negativas'],['anuncio','✍️','Escrevendo os anúncios'],['previa','👀','Mostrando o anúncio no Google'],['pronta','🚀','Entregando a campanha pronta']];

function casca(){
  const ex=exemplos();
  return`<div class="fr">
    <p class="frk">✨ Da frase à campanha</p>
    <h2 id="fraseT">O que você <span class="grad">quer vender?</span></h2>
    <p class="frsub">Escreve do teu jeito. O ZenSpy escolhe o produto pelos dados da coleta, monta a página de review, as palavras, os anúncios e a campanha pro Google Ads Editor.</p>
    <form class="frform" id="frForm" autocomplete="off"><label class="sr" for="frIn">O que você quer vender</label>
      <input id="frIn" maxlength="160" placeholder="quero vender suplemento de glicose nos EUA" enterkeyhint="go">
      <button class="btn sig" type="submit"><b>⚡ Montar</b></button></form>
    ${ex.length?`<div class="frex"><span>Exemplos:</span>${ex.map(e=>`<button type="button" class="kbtn" data-frex="${esc(e)}">${esc(e)}</button>`).join('')}</div>`:''}
    <div class="frent" id="frEnt" aria-live="polite"></div>
    <div class="frbar" id="frBar" hidden><i></i><span id="frTempo">0,0 s</span><button type="button" class="kbtn" id="frPular">pular animação</button></div>
    <ol class="frsteps" id="frSteps" aria-live="polite"></ol>
  </div>`;
}

// linha "Entendi": o que a frase virou, com os campos pra corrigir (nicho e país)
function entendiH(ped){
  const ns=nichosComDados();
  const sel=(id,ops,v,rot)=>`<label class="frsel">${rot}<select id="${id}">${ops.map(([k,t])=>`<option value="${esc(k)}"${k===(v||'')?' selected':''}>${esc(t)}</option>`).join('')}</select></label>`;
  return`<div class="frentl"><span>⚡ Entendi:</span>
    ${ped.produto?`<i>produto: ${esc(ped.produto)}</i>`:sel('frNicho',[['','qualquer nicho'],...ns.map(k=>[k,rotuloNicho(k)])],ped.nicho,'nicho')}
    ${sel('frPais',[['','o melhor país'],...ALVOS.map(cc=>[cc,cname(cc)])],ped.pais,'país')}
    ${ped.orc?`<i>US$ ${esc(usd(ped.orc))}/dia</i>`:''}
    <button type="button" class="kbtn" id="frRefaz">refazer com isso</button></div>
    ${ped.europa?`<p class="cnote">${esc(ped.europa==='EU'?'Na Europa':cname(ped.europa))}: o ZenSpy mede só o volume de busca, sem contar anunciante. Por isso a escolha vai pelo melhor país Tier 1.</p>`:''}
    ${!ped.nicho&&!ped.produto?`<p class="cnote">Não achei o nicho na frase, então olhei o radar inteiro. Escolhe o nicho aqui em cima pra refazer.</p>`:''}`;
}

function passoLi(id,ico,tit){return`<li class="frs" id="frs-${id}"><div class="frsh"><span class="frsi" aria-hidden="true">${ico}</span><b>${esc(tit)}</b><span class="frsst" aria-hidden="true"></span></div><div class="frsb"></div></li>`}
async function passo(id,html,ms,r){
  if(r!==rodada)throw new Error('cancelado');
  const li=$('frs-'+id);if(!li)return;
  li.classList.add('on');li.scrollIntoView({block:'nearest',behavior:lento()&&!pular?'smooth':'auto'});
  if(lento()&&!pular)await dorme(Math.min(ms,900));
  if(r!==rodada)throw new Error('cancelado');
  li.querySelector('.frsb').innerHTML=html;li.classList.add('ok');
  if(lento()&&!pular)await dorme(ms);
}

function barrasH(top,total,medidos,ped,trocou){
  const max=Math.max(...top.map(x=>x.sc),.01);
  const onde=ped.produto?'':trocou?` (${esc(emPais(ped.pais))} nenhum tem espaço agora, então olhei os outros países)`:ped.pais?` ${esc(emPais(ped.pais))}`:' no melhor país de cada um';
  const quem=ped.produto?esc(ped.produto):ped.nicho?`produtos de ${esc(rotuloNicho(ped.nicho))}`:'produtos do radar';
  return`<p>Comparei ${ped.produto?'':`${fmt(medidos)} `}${quem}${onde}${S.ultima?`, com os dados da coleta de ${esc(fmtData(S.ultima))}`:''}. ${total>1?`${fmt(total)} têm espaço pra anunciar; esses são os 3 melhores:`:'Esse é o que tem espaço pra anunciar:'}</p>
    <ul class="frbars">${top.map((x,i)=>`<li class="${i?'':'win'}"><div class="frbn">${i?'':'🏆 '}<b>${esc(x.n)}</b> ${selo(x.v)} <small>${esc(cname(x.cc))}</small></div>
      <div class="frbt"><i style="--w:${Math.round(x.sc/max*100)}%"></i></div>
      <small>${esc(perTxt(x))}${x.cpc?` · CPC ~US$ ${esc(usd(x.cpc))}`:''}${esc(lanceCurto(x.n,x.cc,x.cpc))}${x.pay?` · comissão US$ ${esc(fmt(x.pay))}`:''}${x.tend&&x.tend.k==='up'&&x.tend.pct!=null?` · procura ${esc(pctTxt(x.tend.pct))} em 3 meses`:''}</small></li>`).join('')}</ul>`;
}

async function rodar(txt){
  const r=++rodada;pular=false;
  const ped=lerPedido(txt);
  const nichoSel=$('frNicho'),paisSel=$('frPais');
  if(txt===null&&(nichoSel||paisSel)){   // "refazer com isso": os campos mandam
    const ant=ctx.ped||{};Object.assign(ped,{produto:ant.produto,orc:ant.orc,europa:null});
    ped.nicho=nichoSel?nichoSel.value||null:null;ped.pais=paisSel?paisSel.value||null:null;
    if(nichoSel)ped.produto=null;
  }
  ctx.ped=ped;
  $('frEnt').innerHTML=entendiH(ped);
  const t0=performance.now();
  const bar=$('frBar');bar.hidden=false;bar.classList.remove('fim');bar.style.setProperty('--p','0%');
  const relogio=setInterval(()=>{if(r!==rodada)return clearInterval(relogio);$('frTempo').textContent=`${((performance.now()-t0)/1000).toFixed(1).replace('.',',')} s`},100);
  const prog=i=>bar.style.setProperty('--p',`${Math.round(i/PASSOS.length*100)}%`);
  $('frSteps').innerHTML=PASSOS.map(p=>passoLi(...p)).join('');
  try{
    const partes=[ped.produto?`produto ${ped.produto}`:ped.nicho?`nicho ${rotuloNicho(ped.nicho)}`:'qualquer nicho',ped.pais?cname(ped.pais):'o melhor país',ped.orc?`US$ ${usd(ped.orc)} por dia`:(verbaBolso()?`R$ ${fmt(verbaBolso().diaR)} por dia (os teus R$ ${fmt(verbaBolso().reais)} em 7 dias)`:`US$ ${usd(S.orc||10)} por dia (o da tua Conta do teste)`)];
    await passo('ler',`<p>${partes.map(x=>`<i class="frtag">${esc(x)}</i>`).join(' ')}</p>`,500,r);prog(1);
    const esc1=escolher(ped);
    if(!esc1.top.length){
      await passo('produto',`<p class="chk a">Nenhum produto ${ped.nicho?`de ${esc(rotuloNicho(ped.nicho))} `:''}tem espaço pra anunciar agora${ped.pais?` ${esc(emPais(ped.pais))}`:''} pela régua do ZenSpy. Troca o nicho ou o país aqui em cima e refaz.</p>`,0,r);
      $('frs-produto').classList.add('vazio');throw new Error('vazio');
    }
    const c=esc1.top[0];ctx.c=c;
    await passo('produto',barrasH(esc1.top,esc1.total,esc1.medidos,ped,esc1.trocouPais),1300,r);prog(2);
    // palavras medidas da coleta (o mesmo que o produto aberto mostra); sem conexão, só as de fundo de funil
    let pal=[],hist=[];try{const{dadosExtra}=await import('./api.js?v=18');const X=await dadosExtra(c.n);pal=X.pal||[];hist=X.hist||[]}catch(e){console.error(e)}
    // o produtor anuncia a própria marca no país escolhido (ideia 122): aviso no passo das palavras
    let pmarH='';try{const R=produtorNaBusca(S.demo?demoProdutorHist(c.n,hist):hist,sitesDoProdutor(S.meta[c.n],S.demo),ALVOS),p=disputaNoPais(R,c.cc);
      if(p){const lv=R.livres.filter(x=>x!==c.cc).slice(0,2);pmarH=`<p class="chk a">🏷️ O produtor anuncia a própria marca ${esc(emPais(c.cc))}${p.novo?' (começou na última coleta)':`: apareceu em ${p.ap} de ${p.tot} olhadas${p.topo?`, em 1º em ${p.topo}`:''}`}. O clique na marca sai mais caro, e produtor que anuncia muitas vezes proíbe afiliado nela: confere a regra dele antes de subir${lv.length?`. Onde ele não apareceu: ${lv.map(x=>esc(cname(x))).join(', ')}`:''}.</p>`}}catch(e){pmarH=''}
    await carregarFicha(c.n);   // o que o robô leu na página do produtor: a página sai preenchida
    try{await carregarNegComu(c.n)}catch(e){}   // negativas da comunidade desse produto, se houver
    ctx.idioma=idiomaInicial(c.n,ped.europa||c.cc);
    // ideia 147/148: sem valor na frase, usa o dinheiro do primeiro teste (O que anunciar agora); pouco dinheiro, só palavras do comprador
    const vb=verbaBolso(),orcU=ped.orc||(vb?vb.dia:null),comprador=ped.orc?poucaDia(ped.orc):poucaVerba();
    const K=montar(c,{pal,orc:orcU,idioma:ctx.idioma,comprador});ctx.K=K;ctx.pal=pal;ctx.orc=orcU;ctx.comprador=comprador;
    const m=S.meta[c.n]||{};
    const radarH=await radarTxt(K.pagina,c.n);
    await passo('pagina',`<div class="frpg"><iframe id="frPgV" title="Prévia da página de review de ${esc(c.n)}" sandbox="" loading="lazy" srcdoc="${esc(K.pagina)}"></iframe></div><div id="frRad">${radarH}</div>
      <p class="cnote">Presell de review <span id="frIdN">${esc(NOME_IDI[ctx.idioma]||'em inglês')}</span> (o idioma troca no fim, em Mais ajustes da página), pronta pra subir na tua hospedagem. No formato das reviews que aprovam em saúde, no tema do produto, já com foto, preços, rótulo e garantia lidos na página do produtor.</p>${resumoFicha((S.ficha||{})[c.n])}`,1300,r);prog(3);
    await passo('palavras',`${pmarH}<p>${fmt(K.kws.length)} palavras pra ${esc(cname(c.cc))}${K.medidas?`, ${fmt(Math.min(K.medidas,K.kws.length))} delas medidas na coleta`:''}${K.comprador?`, só de quem já quer comprar e só em [exata]. ${esc(SO_EXATA_TXT)} Mais`:', em [exata] e "frase", e'} ${fmt(K.negs.length)} negativas (loja, quem já comprou, quem não compra).</p>${K.lev?`<p class="chk ok">🧳 ${esc(levarTxt(K.lev,cname))}</p>`:''}${K.palsComu&&K.palsComu.length?`<p class="chk ok">👥 ${fmt(K.palsComu.length)} ${K.palsComu.length===1?'busca vendeu':'buscas venderam'} pra outros assinantes nesse produto e ${K.palsComu.length===1?'entra':'entram'} na campanha: ${esc(K.palsComu.slice(0,3).join(', '))}${K.palsComu.length>3?' e outras':''}.</p>`:''}${K.negsComu&&K.negsComu.length?`<p class="chk ok">👥 ${fmt(K.negsComu.length)} ${K.negsComu.length===1?'negativa vem':'negativas vêm'} de outros assinantes que já pagaram clique sem venda nesse produto: ${esc(K.negsComu.slice(0,4).map(r=>r.palavra).join(', '))}${K.negsComu.length>4?' e outras':''}.</p>`:''}
      <div id="frKw">${kwsH(K)}</div>`,1100,r);prog(4);
    await passo('anuncio',`<p>${fmt(K.T.length)} títulos (até 30 letras) e ${fmt(K.D.length)} descrições (até 90) <span id="frIdA">${esc(NOME_IDI[ctx.idioma]||'em inglês')}</span>, no idioma da página, dentro das regras de saúde do Google Ads, mais ${fmt(K.R.sl.length)} sitelinks e ${fmt(K.R.co.length)} frases de destaque.</p>
      <ul class="frads" id="frAds">${K.T.slice(0,6).map((x,i)=>`<li style="--d:${i*90}ms">${esc(x)}</li>`).join('')}</ul><div id="frForB">${linhaForca(c.n,K.T,K.D,esc)}</div>`,1100,r);prog(5);
    ctx.ci=0;
    await passo('previa',`<div id="frPrev">${htmlPrevia(K.T,K.D,'',0,K.R)}</div><p><button type="button" class="kbtn" id="frOutra">↻ outra combinação</button></p>`,1300,r);prog(6);
    const seg=((performance.now()-t0)/1000).toFixed(1).replace('.',',');
    clearInterval(relogio);$('frTempo').textContent=`${seg} s`;
    await passo('pronta',fimH(c,K,ped,seg,m),0,r);prog(7);bar.classList.add('fim');
  }catch(e){clearInterval(relogio);if(e.message!=='cancelado'&&e.message!=='vazio')console.error(e);if(r===rodada)bar.classList.add('fim')}
}

const NOME_IDI={en:'em inglês',es:'em espanhol',pt:'em português',de:'em alemão',fr:'em francês',it:'em italiano',nl:'em holandês',sv:'em sueco',da:'em dinamarquês',no:'em norueguês'};
async function radarTxt(html,n){
  try{const{radar}=await import('./radar.js?v=7');const rd=radar(html,n);const rr=(rd.achados||[]).filter(a=>a.nivel==='r').length;
    return rr?`<p class="chk a">${rr} ponto pra revisar na régua de política.</p>`:`<p class="chk ok">Passou no radar de política do ZenSpy: sem promessa de cura, com aviso de afiliado, da FDA, privacidade e termos.</p>`}catch(e){console.error(e);return''}
}
// No "só o essencial", os ajustes da página (idioma, vídeo, rastreio, dados do site, ordem e consentimento) ficam
// numa caixa fechada: à vista só o link, a URL e os dois botões. Os campos continuam no lugar e com o mesmo valor.
function maisAjustes(html){
  return`<details class="frmais"${essencial()?'':' open'}><summary>⚙ Mais ajustes da página <small>(idioma, vídeo, rastreio, dados do site, ordem e consentimento)</small></summary>${html}</details>`;
}
function fimH(c,K,ped,seg){
  return`<div class="frfim"><span class="stk g frpronta">Pronta</span>
    <p class="frseg">Campanha de <b>${esc(c.n)}</b> ${esc(emPais(c.cc))} montada em <b>${esc(seg)} s</b>.</p>
    <div class="convg"><label>Teu link de afiliado <small>(pra página)</small><input id="frLink" type="url" inputmode="url" placeholder="https://..." spellcheck="false"></label>
      <label>URL da tua página de review <small>(pro anúncio, opcional)</small><input id="frUrl" type="url" inputmode="url" placeholder="https://teusite.com/review" spellcheck="false"></label></div>
    <div id="frLinkLk" aria-live="polite"></div>
    ${maisAjustes(`${seletorIdioma('frI',ctx.idioma||'en')}
    ${campoVideo('frD',c.n,((S.pgLink||{})[c.n]||{}).video)}
    ${campoRastreio('frD')}
    ${camposPagina('frD',(S.pgLink||{})[c.n]||{})}
    ${campoOrdem('frD',(S.pgLink||{})[c.n]||{})}
    ${campoConsent('frD',((S.pgLink||{})[c.n]||{}).consent!=null?(S.pgLink||{})[c.n].consent:ehEuropa(ped.europa||c.cc))}`)}
    <p class="frbtns"><button type="button" class="btn sig" id="frPg"><b>1 ⬇ Página de review (.html)</b></button><button type="button" class="btn ghost" id="frCsv"><b>2 ⬇ Campanha pro Google Ads Editor</b></button></p>
    ${guiaNoAr()}
    <p class="frbtns"><button type="button" class="kbtn" id="frAbre">abrir ${esc(c.n)} no ZenSpy</button><button type="button" class="kbtn" id="frNova">montar outra</button></p>
    <p class="cnote">Primeiro a página: sobe ela na tua hospedagem e cola o endereço acima, que a campanha sai com ele no anúncio. No Editor: Conta → Importar → Do arquivo. A campanha entra pausada, com ${esc(cname(c.cc))} e US$ ${esc(usd(ctx.orc||S.orc||10))}/dia: nada roda antes de você ativar. No Editor, confere o idioma da campanha: <b id="frIdE">${esc(IDIOMA_ADS[ctx.idioma]||'inglês')}</b>, o mesmo do anúncio e da página. Depois que rodar, o Piloto do teste, no produto, lê o relatório e diz o que escalar e o que pausar. O ZenSpy escolhe pelos dados da coleta; não é garantia de venda.</p></div>`;
}

function ligar(){
  const d=$('fraseD');
  d.addEventListener('submit',e=>{if(e.target.id!=='frForm')return;e.preventDefault();const v=$('frIn').value.trim();if(v.length<3){toast('Escreve o que você quer vender, tipo "glicose nos EUA".');return}rodar(v)});
  d.addEventListener('click',e=>{
    const x=e.target.closest('[data-frex]');if(x){$('frIn').value=x.dataset.frex;rodar(x.dataset.frex);return}
    if(e.target.closest('[data-frasex]')){rodada++;d.close?d.close():d.removeAttribute('open');return}
    if(e.target.closest('#frRefaz')){rodar(null);return}
    if(e.target.closest('#frPular')){pular=true;return}
    if(e.target.closest('#frOutra')&&ctx.K){ctx.ci++;$('frPrev').innerHTML=htmlPrevia(ctx.K.T,ctx.K.D,($('frUrl')||{}).value||'',ctx.ci,ctx.K.R);return}
    if(e.target.closest('[data-noar]')){baixarZip();return}
    if(e.target.closest('#frNova')){rodada++;$('frSteps').innerHTML='';$('frEnt').innerHTML='';$('frBar').hidden=true;$('frIn').value='';$('frIn').focus();return}
    if(e.target.closest('#frAbre')&&ctx.c){const n=ctx.c.n;rodada++;d.close?d.close():d.removeAttribute('open');ctx.abrir&&ctx.abrir(n);return}
    if(e.target.closest('#frCsv')&&ctx.K){
      const url=(($('frUrl')||{}).value||'').trim();
      if(url&&!/^https:\/\/[^\s/]+\.[^\s]+$/i.test(url)){toast('A URL precisa começar com https://. Sem URL, a campanha sai sem o anúncio.');return}
      baixar(utf16(ctx.K.csv(url)),`zenspy-${slug(ctx.c.n)}-${ctx.c.cc.toLowerCase()}-editor.csv`);
      toast(url?'Campanha baixada. No Google Ads Editor: Conta → Importar → Do arquivo…':'Campanha baixada sem o anúncio (faltou a URL da página). No Editor: Conta → Importar → Do arquivo…');return}
    if(e.target.closest('#frPg')&&ctx.c){
      const link=(($('frLink')||{}).value||'').trim();
      if(!linkOk(link)){toast('Cola o teu link de afiliado começando com https://.');$('frLink').focus();return}
      {const erl=erroLink(link,{meta:S.meta[ctx.c.n],nick:S.cbNick});if(erl){toast(erl);$('frLink').focus();return}}
      const video=lerVideo('frD');if(video===null){toast(avisoVideoRuim);$('frDVid').focus();return}
      const n=ctx.c.n,ajuste=lerCampos('frD'),rastreio=lerRastreio('frD'),ab=lerOrdem('frD'),consent=lerConsent('frD');
      if(ab.ordem==='ab'){const cv=campoVersao(link,ab.campoAB);
        if(!cv){toast('Pro teste A/B, escreve o campo da versão na rede (o subid que sai no relatório dela).');$('frDAbC').focus();return}
        if(cv===campoRede(link,'')){toast('O campo da versão não pode ser o mesmo da ponte de conversões: escolhe outro subid.');$('frDAbC').focus();return}}
      S.pgLink=S.pgLink||{};S.pgLink[n]={...(S.pgLink[n]||{}),video,...ab,consent};save('zs_pglink',S.pgLink);
      carregarFicha(n).then(f=>{const dados=dadosDe(f,ajuste);
        baixarPagina(n,htmlPagina({nome:n,link,site:'',tipo:(S.meta[n]||{}).tipo,campo:'',dados,rastreio,idioma:ctx.idioma,video,...ab,consent}));toast(avisoFalta(dados))});return}
  });
  d.addEventListener('change',async e=>{if(e.target.id!=='frI'||!ctx.c)return;
    const n=ctx.c.n;ctx.idioma=e.target.value;S.pgLink=S.pgLink||{};S.pgLink[n]={...(S.pgLink[n]||{}),idioma:ctx.idioma};save('zs_pglink',S.pgLink);
    const K=montar(ctx.c,{pal:ctx.pal||[],orc:ctx.orc,idioma:ctx.idioma,comprador:!!ctx.comprador});ctx.K=K;const h=K.pagina;
    const v=$('frPgV');if(v)v.srcdoc=h;
    for(const id of['frIdN','frIdA']){const el=$(id);if(el)el.textContent=NOME_IDI[ctx.idioma]||'em inglês'}
    const ie=$('frIdE');if(ie)ie.textContent=IDIOMA_ADS[ctx.idioma]||'inglês';
    const kw=$('frKw');if(kw)kw.innerHTML=kwsH(K);
    const ul=$('frAds');if(ul)ul.innerHTML=K.T.slice(0,6).map(x=>`<li>${esc(x)}</li>`).join('');
    const fb=$('frForB');if(fb)fb.innerHTML=linhaForca(n,K.T,K.D,esc);
    const pv=$('frPrev');if(pv)pv.innerHTML=htmlPrevia(K.T,K.D,($('frUrl')||{}).value||'',ctx.ci||0,K.R);const rd=$('frRad');if(rd)rd.innerHTML=await radarTxt(h,n)});
  d.addEventListener('input',e=>{if(e.target.id==='frDVid'){const o=$('frDVidOk');if(o)o.innerHTML=previaVideo(e.target.value);return}
    if(e.target.id==='frLink'&&ctx.c){const o=$('frLinkLk');if(o)o.innerHTML=linkH(checarLink(e.target.value,{meta:S.meta[ctx.c.n],nick:S.cbNick}),esc);return}
    if(e.target.id==='frUrl'&&ctx.K){const b=$('frPrev');if(b)b.innerHTML=htmlPrevia(ctx.K.T,ctx.K.D,e.target.value,ctx.ci||0,ctx.K.R)}});
  d.addEventListener('close',()=>{rodada++});
}

let ligado=false;
export function abrirFrase(opts={},inicial=''){
  ctx={...opts};
  const d=$('fraseD');if(!d)return;
  $('fraseC').innerHTML=casca();
  if(!ligado){ligar();ligado=true}
  d.showModal?d.showModal():d.setAttribute('open','');
  const i=$('frIn');
  if(inicial){i.value=inicial;rodar(inicial)}else i.focus();
}
