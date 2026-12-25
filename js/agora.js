// O que anunciar agora: a primeira coisa que o assinante vê ao entrar. O ZenSpy escolhe de 1 a 3 produtos
// (em todos os países ou num país escolhido), diz em português simples por que cada um tem mais chance de
// vender e entrega o plano pronto: país, palavras, lance, verba do teste, régua de pausa e o botão que monta
// a página de review e a campanha do Editor (o "Da frase à campanha", js/frase.js).
// Só dados que o ZenSpy já tem: a última coleta, a procura mês a mês, o alerta de saturação, o monitor do
// produtor, a conversão que a rede publica e o resultado anônimo dos assinantes. Nunca promete venda:
// "mais chance", com os motivos, a data da coleta e o aviso quando o dado é fino.
import {S,ALVOS} from './state.js';
import {$,esc,fmt,nf,usd,cname,emPais,fmtData,load,save} from './util.js';
import {candidatos,palavras} from './frase.js?v=85';
import {pctTxt} from './stats.js?v=14';
import {satDe} from './saturacao.js?v=11';
import {prodDe,fraseMud} from './produtor.js?v=3';
import {provaDe} from './testes.js?v=30';
import {resultadosDe,carregarComunidade} from './comunidade.js?v=1';
import {convRede} from './carrinho.js?v=1';
import {temAprov,aprovEm} from './oculto.js?v=2';
import {marcaDe} from './marca.js?v=3';
import {caixaGerenteH} from './gerente.js?v=2';
import {liberado,pesoLib,motivoLib} from './liberado.js?v=1';
import {ordensSalvas,faixaOrdensH,semanaDe} from './gestor.js?v=38';
import {painelContaH,cobertos,carregarConta,guardarOrdens,ligarConta,contaCache,lerConta,produtoDaCampanha} from './contaauto.js?v=59';
import {lucroReal,pesoLucro} from './lancereal.js?v=5';
import {comparar,versusContaH,DEMO_CONTA} from './versusconta.js?v=3';
import {resultadosDaConta,enviarComuAuto,comuAutoH,comuAutoLigada,mudarComuAuto,demoComuAuto} from './comuauto.js?v=2';
import {carregarVeteranos,veteranos,veteranosH,veteranosVelhos} from './veteranos.js?v=4';
import {brigaMarca,lerMarcas,pesoMarca,motivoMarca} from './produtormarca.js?v=1';
import {dadosExtra} from './api.js?v=18';
import {saltoProxMes,pesoSazon,motivoSazon,sazonDe,lerSazon} from './proxmes.js?v=1';
import {bolso,cabe,pesoBolso,filtrarBolso,motivoBolso,verbaBolso,bolsoH,guardarBolso,poucaVerba,soComprador,SO_EXATA_TXT} from './bolso.js?v=2';
import {nomeKw} from './kit.js?v=58';
import {semVenda,novato,fora as foraTeste,daConta,fatorCpc,guardarFator,licao,proxTesteH} from './proxteste.js?v=1';
import {metodoH} from './metodo.js?v=1';

export const CPA_PCT=.6;          // meta do CPA desejado: 60% da comissão (o mesmo do kit, do planejador e do Piloto)
export const PAUSA=3,REVISA=2;    // régua do Piloto do teste: múltiplos da meta gastos sem venda
export const DIAS_TESTE=7;
const VELHA=10;                   // coleta com mais dias que isso: avisa

const us=v=>'US$ '+(v>=100||Math.abs(v-Math.round(v))<.005?fmt(v):usd(v));
const diasDesde=d=>{if(!d)return null;const t=new Date(d+'T12:00:00');return Math.max(0,Math.round((Date.now()-t)/864e5))};

/* ---------- a conta do clique ---------- */
// quantos cliques cabem numa comissão e que conversão empata (sem contar a meta de lucro)
export function contaClique(cpc,pay){
  if(!(cpc>0)||!(pay>0))return null;
  return{cliques:Math.floor(pay/cpc),empate:cpc/pay*100,folga:cpc<pay*CPA_PCT};
}

/* ---------- escolha ---------- */
// Ordem interna ("mais chance"): a nota da escolha da frase (espaço, procura, comissão, tendência) ajustada
// pelo que pesa a favor ou contra. O número não aparece pro assinante: ele vê a ordem e os motivos.
export function chance(c,{sat,prod,conv,prova,com,pm,sz,bo,lib}={}){
  let sc=c.sc;
  const cc=contaClique(c.cpc,c.pay);
  if(cc){if(cc.empate>5)return-1;if(conv&&conv.pct>=cc.empate*2)sc*=1.12;else if(conv&&conv.pct<cc.empate)sc*=.85}
  if(sat)sc*=sat.k==='r'?.8:.92;
  // ideia 108: com dado bastante, pesa o lucro real de quem testou no país (lancereal.js); senão, só se vendeu
  const lr=lucroReal(c.n,c.cc);
  if(lr)sc*=pesoLucro(lr);
  else if(com&&com.length){const v=com.reduce((a,r)=>a+(r.vendas||0),0);sc*=v>0?1.15:.9}
  else if(prova&&prova.testaram){sc*=prova.venderam?1.08:1}
  if(prod)sc*=.97;   // a página mudou: ainda vale, mas confere antes
  if(pm)sc*=pesoMarca(pm,c.cc);   // ideia 123: o produtor disputa a marca nesse país (clique mais caro, regra dele)
  if(sz)sc*=pesoSazon(saltoProxMes(sz,c.cc));   // ideia 126: a procura do mês que vem, pelo mesmo mês do ano passado
  if(bo)sc*=pesoBolso(bo);   // ideia 147: a 1ª venda cabe no dinheiro que o assinante tem
  if(lib)sc*=pesoLib(lib);   // ideia 149: só sai com aprovação do gerente, que quem começa ainda não tem
  return sc;
}

// {top, total, medidos, pais}: até 3 escolhas no país pedido (ou cada produto no seu melhor país)
export function recomendar(pais=null,max=3,b=bolso()){
  const{lista,medidos}=candidatos({pais});
  const fc=fatorCpc();   // ideia 150: o clique de verdade dele, do teste que acabou
  const sv=novato()?new Set(semVenda().map(x=>x.n)):new Set();   // quem ainda não vendeu: o que acabou sem venda sai
  const L0=lista.filter(c=>!foraTeste(c.n)&&!sv.has(c.n)).map(c=>{
    const cf=fc!==1&&c.cpc>0?Math.round(c.cpc*fc*100)/100:0;
    const m=S.meta[c.n]||{};
    const x={sat:satDe(c.n,c.v),prod:prodDe(c.n),conv:convRede(m),prova:provaDe(c.n),com:resultadosDe(c.n).filter(r=>!r.pais||r.pais===c.cc),pm:brigaMarca(c.n),sz:sazonDe(c.n),bo:cabe(cf?{...c,cpc:cf}:c,b),lib:liberado(m)};
    return{...c,...x,cpcF:cf||0,bolso:x.bo,aprov:temAprov(m)?aprovEm(m):null,chance:chance(c,x)};
  }).filter(c=>c.chance>0).sort((a,c)=>c.chance-a.chance);
  const{L,nada,fora}=filtrarBolso(L0,b);   // ideia 147: primeiro o que cabe no bolso
  return{top:L.slice(0,max),total:L.length,medidos,pais,cands:L0.slice(0,max*3).map(c=>c.n),bolso:b,nada,fora:fora||0};
}

/* ---------- o porquê, em português simples ---------- */
// cada motivo: [tipo, texto]; tipo b = a favor, a = atenção, i = informação
export function porque(c){
  const m=S.meta[c.n]||{},out=[],pais=emPais(c.cc);
  {const mb=c.bolso&&motivoBolso(c.cpcF?{...c,cpc:c.cpcF}:c);if(mb)out.push(mb)}   // ideia 147: primeiro, se a 1ª venda cabe no dinheiro dele
  // procura e tendência
  const t=c.tend;
  out.push(['b',`Procura: ${fmt(c.vol)} buscas por mês ${pais}${t&&t.k==='up'&&t.pct!=null?`, subindo ${t.pct>=300?pctTxt(t.pct):fmt(t.pct)+'%'} em 3 meses`:t&&t.k==='down'&&t.pct!=null?`, mas caindo ${fmt(Math.abs(t.pct))}% em 3 meses`:''}.`]);
  {const z=c.sz&&motivoSazon(saltoProxMes(c.sz,c.cc),c.cc);if(z)out.push(z)}
  // espaço por anunciante
  out.push(c.ads===0
    ?['b',`Espaço: nenhum anúncio encontrado na coleta ${pais}. Pode ser espaço livre, mas também pode ser procura que ainda não vende: começa pequeno.`]
    :['b',`Espaço: ${fmt(c.per)} buscas pra cada anunciante (${fmt(c.ads)} ${c.ads===1?'anunciante':'anunciantes'}). Quanto mais busca por anunciante, menos briga pelo clique.`]);
  // conta do clique x comissão, e a conversão que a rede publica
  const cc=contaClique(c.cpc,c.pay);
  if(cc){
    let s=`Conta do clique: com o clique a ~${us(c.cpc)} e a comissão de ${us(c.pay)}, uma venda a cada ${fmt(cc.cliques)} cliques já empata (conversão de ${nf(cc.empate)}%).`;
    if(c.conv)s+=` A ${c.conv.plataforma||'rede'} publica ${c.conv.carrinho?'carrinho convertendo':'conversão de'} ${nf(c.conv.pct)}%${c.conv.pct>=cc.empate*2?', bem acima do empate':c.conv.pct>=cc.empate?', acima do empate':', abaixo do empate: cuidado'}.`;
    out.push([c.conv&&c.conv.pct<cc.empate?'a':'b',s]);
  }
  // comunidade e assinantes
  if(c.com&&c.com.length){
    const cl=c.com.reduce((a,r)=>a+(r.cliques||0),0),v=c.com.reduce((a,r)=>a+(r.vendas||0),0),as=Math.max(...c.com.map(r=>r.assinantes||0));
    const lr=lucroReal(c.n,c.cc);
    out.push([lr?(lr.k==='perde'?'a':'b'):v?'b':'a',`Resultado dos assinantes: ${fmt(as)}+ assinantes somaram ${fmt(cl)} cliques e ${fmt(v)} ${v===1?'venda':'vendas'} nesse produto (soma anônima, sem dizer quem).${lr?` Cada venda saiu por ${us(lr.cpa)} pra comissão de ${us(lr.pay)}: ${lr.k==='lucra'?'sobra lucro com folga':lr.k==='empata'?'lucra pouco, o lance precisa ser justo':'quem testou perdeu dinheiro, só entra com página e anúncio melhores que a média'}.`:''}`]);
  }else if(c.prova&&c.prova.testaram){
    out.push(['i',c.prova.venderam?`Mesa de testes: ${fmt(c.prova.testaram)} clientes testaram e ${fmt(c.prova.venderam)} ${c.prova.venderam===1?'marcou':'marcaram'} venda.`:`Mesa de testes: ${fmt(c.prova.testaram)} clientes do ZenSpy estão testando.`]);
  }
  // saturação, produtor, aprovação, queda
  if(c.sat)out.push(['a',`Concorrência entrando: no ritmo das últimas coletas, a folga deve acabar ${c.sat.dias!=null?`em ~${fmt(c.sat.dias)} dias`:'logo'}. Se for testar, começa nesta semana.`]);
  if(c.prod)out.push(['a',`O produtor mexeu na página ${c.prod.dias===0?'hoje':c.prod.dias===1?'ontem':`há ${c.prod.dias} dias`} (${c.prod.o.map(fraseMud).join('; ')}). Confere a página antes de montar.`]);
  {const mm=c.pm&&motivoMarca(c.pm,c.cc);if(mm)out.push(['a',mm])}
  if(c.lib)out.push([c.lib.k==='troca'?'i':'a',motivoLib(c.lib)]);   // ideia 149
  else if(c.aprov)out.push(['a',`Pede aprovação do gerente na ${c.aprov.join(', ')}: pede o acesso antes de montar a campanha.`]);
  if(c.queda)out.push(['a','A procura vem caindo: vale um teste curto e sem esticar a verba.']);
  if(m.restricoes||(m.ofertas||[]).some(o=>o.restricoes))out.push(['i','A rede tem regras de anúncio pra essa oferta: lê antes de subir.']);
  const mk=marcaDe(m);   // selo "pode usar a marca?" (js/marca.js)
  if(mk.st==='proibido')out.push(['a',`${mk.txt} Vai de palavras do nicho.`]);
  else if(mk.st==='confirmar')out.push(['i','Pode usar a marca? Confere na página de afiliados do produtor se ele deixa anunciar no nome do produto: muitos proíbem e cortam a comissão.']);
  return out;
}

// avisos de dado fino: o assinante precisa saber quando a escolha se apoia em pouco
export function fino(c){
  const a=[],m=S.meta[c.n]||{};
  if(c.vol<1000)a.push('procura pequena (menos de mil buscas por mês)');
  if(!(c.cpc>0))a.push('CPC ainda não medido nesse país');
  if(!(c.pay>0))a.push('comissão não informada pela rede');
  if(!c.tend)a.push('sem histórico de procura mês a mês');
  if(!c.conv&&!(c.com&&c.com.length))a.push('sem conversão publicada nem resultado de assinantes');
  if(m.ads_em&&S.ultima&&m.ads_em<S.ultima)a.push(`anunciantes contados em ${fmtData(m.ads_em)}`);
  return a;
}

/* ---------- o plano pronto ---------- */
export function plano(c,orc=S.orc||20,vb=null){
  if(vb)orc=vb.dia;   // ideia 147: o dinheiro do primeiro teste, em 7 dias
  const{L:L0}=palavras(c.n,[],c.cc);
  const so=!!vb&&poucaVerba();   // ideia 148: pouca verba vai toda nas palavras do comprador, em [exata]
  const L=so?soComprador(L0,nomeKw(c.n)):L0;
  const meta=c.pay>0?Math.round(c.pay*CPA_PCT):null;
  const teto=c.cpc>0?Math.round(c.cpc*1.2*100)/100:null;
  const semana=Math.round(orc*DIAS_TESTE*100)/100;
  const pausa=meta?PAUSA*meta:null,revisa=meta?REVISA*meta:null;
  return{pais:c.cc,kws:L.slice(0,5),nKws:L.length,meta,teto,orc,semana,pausa,revisa,semanaCurta:!!pausa&&semana<pausa,vb,so};
}

/* ---------- tela ---------- */
const PAISES=['',...ALVOS];
let ctx=null;   // {abrir, frase}
let paisSel=load('zs_agora_pais','');
if(!PAISES.includes(paisSel))paisSel='';

function cardH(c,i,orc,vb){
  const P=plano(c,orc,vb),F=fino(c),M=porque(c);
  const motivo=([k,t])=>`<li class="ag${k}">${k==='b'?'✓':k==='a'?'!':'·'} ${esc(t)}</li>`;
  const kws=P.kws.map(k=>`<code>${esc(P.so?`[${k}]`:k)}</code>`).join(' ');
  const lance=P.teto
    ?`Maximizar cliques com limite de CPC de ${us(P.teto)} até a primeira venda chegar no Google; depois, CPA desejado${P.meta?` de ${us(P.meta)} (60% da comissão)`:''}.`
    :`Maximizar cliques com limite de CPC baixo até medir o clique; depois, CPA desejado${P.meta?` de ${us(P.meta)} (60% da comissão)`:''}.`;
  const regua=vb?`Para quando acabar os R$ ${fmt(vb.reais)} sem venda: não estica nem põe mais dinheiro nesse produto. Na metade (R$ ${fmt(Math.round(vb.reais/2))}) sem venda, confere se a página abre, se o link de afiliado é o teu e se a conversão está marcando.`:P.meta?`Revisa se gastar ${us(P.revisa)} sem venda; pausa em ${us(P.pausa)} sem venda.${P.semanaCurta?` A semana do teste (${us(P.semana)}) não chega na régua: deixa rodar mais uns dias antes de decidir.`:''}`:'Pausa quando gastar umas 3 comissões sem venda.';
  return`<article class="agcard${i===0?' ag1':''}">
    <header><b class="agn">${i+1}</b><div><h3><button type="button" class="agnome" data-p="${esc(c.n)}">${esc(c.n)}</button></h3><small>${esc(cname(c.cc))} · ${esc(c.v[1])}${c.pay?` · ${us(c.pay)}/venda`:''}</small></div>${i===0?'<span class="agtag">mais chance agora</span>':''}</header>
    <p class="agsub">Por que este</p>
    <ul class="agporq">${M.map(motivo).join('')}</ul>
    ${F.length?`<p class="agfino" title="Quando o dado é fino, a escolha pode mudar mais de uma coleta pra outra.">⚠ Dado fino: ${esc(F.join('; '))}.</p>`:''}
    <details class="agplano"${i===0?' open':''}><summary>O plano pronto</summary><dl>
      <dt>País</dt><dd>${esc(cname(c.cc))}, só ele na campanha.</dd>
      <dt>Palavras</dt><dd>${kws}${P.so?` <small>Só essas ${P.kws.length}, em [exata]. ${esc(SO_EXATA_TXT)}</small>`:P.nKws>5?` <small>+${P.nKws-5} na campanha</small>`:''}</dd>
      <dt>Lance</dt><dd>${esc(lance)}</dd>
      <dt>Verba do teste</dt><dd>${vb?`Orçamento diário de R$ ${fmt(vb.diaR)} (~${us(vb.dia)}) por ${DIAS_TESTE} dias: os teus R$ ${fmt(vb.reais)} inteiros, sem passar. Se a conta do Google Ads for em dólar, põe ${us(vb.dia)} por dia.`:`${us(P.orc)} por dia por ${DIAS_TESTE} dias (${us(P.semana)}). Dá pra mudar o valor na Conta do teste, dentro do produto.`}</dd>
      <dt>Régua de pausa</dt><dd>${esc(regua)}</dd>
      <dt>Página e campanha</dt><dd>O botão abaixo monta a página de review e a campanha pausada pro Google Ads Editor.</dd>
      <dt>Gerente</dt><dd>${caixaGerenteH(c.n,c.cc)}</dd>
    </dl></details>
    <div class="agbtns"><button type="button" class="agmonta" data-agmonta="${esc(c.n)}" data-cc="${esc(c.cc)}">⚡ Montar página e campanha</button><button type="button" class="agver" data-p="${esc(c.n)}">Ver o produto</button></div>
  </article>`;
}

// resultado real dos assinantes alimentado sozinho pela conta ligada (ideia 103, js/comuauto.js)
let COMU=[];
function comuAutoAgora(top){
  const C=contaCache();
  if(!C||!C.rows||!C.rows.length)return'';
  if(C.demo)return comuAutoH(demoComuAuto(top),{ex:true})+versusContaH(comparar(DEMO_CONTA,resultadosDe),{demo:true});
  const nomes=Object.keys(S.products),Lc=lerConta(C.rows,nomes);
  const cot=Lc.moeda&&Lc.moeda!=='USD'?(+load('zs_cot',0)||0):1;
  COMU=resultadosDaConta(C.rows,{produtoDe:c=>produtoDaCampanha(c,nomes),idDe:n=>(S.meta[n]||{}).id,moeda:Lc.moeda,cot});
  if(comuAutoLigada())enviarComuAuto(COMU).catch(()=>{});
  // tua conta x quem testou o mesmo, sem baixar relatório (ideia 106)
  return comuAutoH(COMU)+versusContaH(comparar(COMU,resultadosDe));
}

// ideia 150: o teste que acabou sem venda (só pra quem ainda não vendeu): lição pela conta lida ou pelo que ele digitou
const KPT='zs_ptm';
function cpcColeta(n){
  const p=S.products[n];if(!p||!p.c)return 0;
  let best=null;for(const cc of ALVOS){const r=p.c[cc];if(r&&+r.cpc>0&&(!best||(+r.vol||0)>(+best.vol||0)))best=r}
  return best?+best.cpc:0;
}
// cliques e custo de um teste: da conta lida pelo Script (não a demo) ou do que ele digitou na caixa
function dadosTeste(n){
  const C=contaCache(),m=load(KPT,{})[n]||{};
  const dc=C&&!C.demo&&C.rows?daConta(n,C.rows,cam=>produtoDaCampanha(cam,Object.keys(S.products))):null;
  return{d:dc||(+m.cliques>0?{cliques:+m.cliques,custo:+m.custo||0,moeda:m.moeda||'BRL'}:null),conta:!!dc};
}
function proxTeste(B){
  if(!novato())return null;
  const x=semVenda()[0];if(!x)return null;
  const M=load(KPT,{}),m=M[x.n]||{},{d,conta:dc}=dadosTeste(x.n);
  const cc0=cpcColeta(x.n),L=d?licao(d,cc0,B.cot):null;
  // o fator entra uma vez por teste (e de novo se ele corrigir os números)
  const chave=d?`${d.cliques}|${d.custo}|${d.moeda}`:'';
  if(L&&L.cpcUSD>0&&cc0>0&&m.f!==chave){guardarFator(L.cpcUSD,cc0);M[x.n]={...m,f:chave};save(KPT,M)}
  return{x:{...x,custo:d?d.custo:null,moeda:d?d.moeda:(m.moeda||'BRL')},L,cpcColeta:cc0,conta:dc};
}

export function renderAgora(){
  const el=$('agora');if(!el)return;
  if(!Object.keys(S.products).length){el.hidden=true;return}
  const B=bolso(),vb=verbaBolso(B);
  const PT=proxTeste(B);   // ideia 150: antes de recomendar, porque pode guardar o fator do clique
  const R=recomendar(paisSel||null,3,B);
  const orc=+S.orc||20,dias=diasDesde(S.ultima);
  const abas=PAISES.map(cc=>`<button type="button" class="agpais${cc===paisSel?' on':''}" data-agpais="${cc}" aria-pressed="${cc===paisSel}">${cc?esc(cname(cc)):'Todos os países'}</button>`).join('');
  const quando=S.ultima?`Pelos dados da coleta de ${fmtData(S.ultima)}${dias!=null&&dias>VELHA?` (há ${fmt(dias)} dias: a próxima pode mudar a escolha)`:''}.`:'';
  const CONTA=painelContaH(R.top.map(c=>c.n)),cob=cobertos();   // conta do Google Ads lida sozinha (js/contaauto.js)
  const CA=comuAutoAgora(R.top.map(c=>c.n));   // resultado da conta somado sozinho na comunidade (ideia 103)
  let ords=ordensSalvas(load('zs_piloto',{})).filter(o=>!cob.includes(o.n)),ex=false;
  let sem=ordensSalvas(load('zs_piloto',{}),20);
  if(!ords.length&&!CONTA&&S.demo&&R.top[0]){ords=[{n:R.top[0].n,t:'⏸ Pausa a palavra "'+R.top[0].n.toLowerCase()+'"',c:'p',em:''}];ex=true;   // demo: mostra como fica
    const tt=['🚀 Pode escalar','⏸ Esse produto não deu: pausa a campanha','⏳ Hoje não mexe em nada'];sem=R.top.slice(0,3).map((c,i)=>({n:c.n,t:tt[i],c:'epa'[i],em:''}))}
  el.innerHTML=`${CONTA}${CA}${faixaOrdensH(ords,esc,ex,semanaDe(sem))}<div class="aghead"><div><p class="agkick">🎯 O que anunciar agora</p><h2>${R.top.length?(R.nada?`Nada cabe inteiro em R$ ${fmt(B.reais)} ${paisSel?esc(emPais(paisSel)):'nesta coleta'}: ${R.top.length===1?'o que chega':'os que chegam'} mais perto`:`${R.top.length===1?'O produto':`Os ${R.top.length} produtos`} com mais chance de vender ${paisSel?esc(emPais(paisSel)):'agora'}${B.ativo?` com os teus R$ ${fmt(B.reais)}`:''}`):'Nada com folga '+(paisSel?esc(emPais(paisSel)):'nesta coleta')}</h2><p class="agquando">${esc(quando)} Espaço pra anunciar, procura, conta do clique, tendência, concorrência entrando, página do produtor, conversão da rede e o resultado dos assinantes.</p></div>
    <div class="agpaises" role="group" aria-label="País">${abas}</div></div>
    ${bolsoH(B,esc)}
    ${novato()?metodoH({top:R.top[0]||null,b:B,vb,lic:n=>dadosTeste(n).d,cpcColeta,aberto:!load('zs_metodo_f',false)}):''}
    ${PT?proxTesteH(PT.x,{...PT,prox:R.top[0]||null,b:B}):''}
    ${R.top.length?`<div class="aggrid">${R.top.map((c,i)=>cardH(c,i,orc,vb)).join('')}</div>`
      :`<p class="agvaz">${paisSel?`Nenhum produto com folga e procura ${esc(emPais(paisSel))} nesta coleta. Olha em “Todos os países”.`:'Aparece quando a coleta tiver procura e anunciantes medidos.'}</p>`}
    ${veteranosH(veteranos(),{paisSel})}
    <p class="agnota">“Mais chance” não é venda garantida: é a leitura dos dados de fora (busca, anúncios, rede). O que decide é o teu teste, com a régua de pausa. Anúncio sem promessa de cura ou de resultado, dentro das regras do Google.</p>`;
  el.hidden=false;
  // ideia 123: lê onde o produtor anuncia a marca nos candidatos do topo; redesenha se mudar a escolha
  if(R.cands&&R.cands.length)lerMarcas([...R.cands,...cob],dadosExtra,{demo:S.demo,meta:S.meta,alvos:ALVOS}).then(m=>{if(m)renderAgora()}).catch(()=>{});
  // ideia 126: 12 meses de procura dos candidatos (o mesmo mês do ano passado diz o que vem)
  if((R.cands&&R.cands.length)||cob.length)lerSazon([...(R.cands||[]),...cob]).then(m=>{if(m)renderAgora()}).catch(()=>{});
  if(veteranosVelhos())Promise.resolve(carregarVeteranos()).then(()=>renderAgora()).catch(()=>{});   // produtos chegaram depois: lê de novo
  if(!contaCache())carregarConta().then(C=>{if(C&&!C.off){guardarOrdens();renderAgora()}}).catch(()=>{});   // depois do login ou da demo
}

export function ligarAgora(opts){
  ctx=opts;const el=$('agora');if(!el)return;
  // resultado dos assinantes chega depois: redesenha quando vier
  try{Promise.resolve(carregarComunidade()).then(()=>renderAgora()).catch(()=>{})}catch(e){}
  // onde quem escala acabou de entrar (ideia 104): chega depois, redesenha quando vier
  try{Promise.resolve(carregarVeteranos()).then(()=>renderAgora()).catch(()=>{})}catch(e){}
  ligarConta(el,()=>{renderAgora()},{frase:t=>ctx&&ctx.frase&&ctx.frase(t)});
  el.addEventListener('change',e=>{
    if(e.target&&e.target.id==='agBolso'){guardarBolso(e.target.value===''?0:e.target.value,null);renderAgora();const i=$('agBolso');if(i)i.focus();return}
    if(e.target&&e.target.id==='agCot'){guardarBolso(null,e.target.value);renderAgora();return}
    {const bx=e.target&&e.target.closest&&e.target.closest('.ptbox');   // ideia 150: números do teste digitados
     if(bx&&e.target.matches('[data-ptcl],[data-ptcu],[data-ptmo]')){const n=bx.dataset.ptn,M=load(KPT,{}),m=M[n]||{};
      M[n]={...m,cliques:Math.max(0,Math.round(+bx.querySelector('[data-ptcl]').value||0)),custo:Math.max(0,+bx.querySelector('[data-ptcu]').value||0),moeda:bx.querySelector('[data-ptmo]').value==='USD'?'USD':'BRL'};
      save(KPT,M);renderAgora();return}}
    if(e.target&&e.target.id==='caAceito')mudarComuAuto(e.target.checked,COMU).then(()=>renderAgora()).catch(()=>{})});
  el.addEventListener('click',e=>{
    const p=e.target.closest('[data-agpais]');
    if(p){paisSel=p.dataset.agpais;save('zs_agora_pais',paisSel);renderAgora();return}
    const mo=e.target.closest('[data-agmonta]');
    if(mo){ctx&&ctx.frase&&ctx.frase(`${mo.dataset.agmonta} ${cname(mo.dataset.cc).toLowerCase()}`);return}
    if(e.target.closest('[data-mtsum]')){const d=e.target.closest('details');if(d)save('zs_metodo_f',d.open);return}   // Método ZenSpy: lembra se fechou
    if(e.target.closest('[data-p]')&&ctx&&ctx.abreDe){ctx.abreDe(e);const ir=e.target.closest('[data-gopil]')?'dPiloto':e.target.closest('[data-goteste]')?'dTeste':'';
      if(ir)setTimeout(()=>{const pl=$(ir);if(pl)pl.scrollIntoView({behavior:'smooth',block:'start'})},450)}
  });
}
