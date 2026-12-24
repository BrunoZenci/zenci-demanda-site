// Gestor de tráfego do afiliado novo: em vez de uma tabela pra interpretar, UMA ordem por dia, já com a conta
// da comissão feita. Lê o mesmo relatório do Google Ads que o Piloto já lê (nada sai do navegador).
// Ordem de prioridade (a primeira que valer é a ordem do dia):
//   1. trava de prejuízo: o assinante diz quanto aceita perder; chegou nela, a ordem é parar a campanha.
//   2. produto que não deu (régua de pausa no total): pausa e troca pro próximo parecido.
//   3. pode escalar: custo por venda dentro da meta em 3 dias seguidos (relatório segmentado por dia):
//      sobe 20% e leva a campanha pro próximo país, pela Da frase à campanha.
//   4. palavra pra pausar, 5. negativa, 6. palavra pra baixar o lance, 7. palavra pra subir o lance,
//   8. não mexer (pouco dado), dizendo quando a régua decide.
// Conta da comissão: custo por venda de equilíbrio = comissão (acima disso cada venda dá prejuízo);
// meta = CPA_PCT da comissão. É sinal pra decidir, não garantia de venda.
// Teto por checkout: quanto dá pra pagar por cada pessoa que chega no carrinho. Com 1 venda a cada X checkouts,
// o teto é a meta ÷ X (e o empate é a comissão ÷ X). Mostra cedo, antes da venda chegar no Google, se o clique
// está levando gente ao carrinho por um preço que fecha a conta. A taxa vem dos teus números (3+ vendas) ou,
// sem eles, da conversão do carrinho que a rede publica.
import {S,ALVOS} from './state.js';
import {fmt,usd,cname,emPais} from './util.js';
import {CPA_PCT} from './plano.js?v=39';
import {stats} from './stats.js?v=14';
import {lucroReal,ordemLucro,lucroPaisTxt} from './lancereal.js?v=5';
import {sazonPais,sazonPaisTxt,pesoSazon} from './proxmes.js?v=1';

const us=v=>'US$ '+(v>=100||Math.abs(v-Math.round(v))<.005?fmt(v):usd(v));
const DIA=864e5;

// "2026-12-14", "14/12/2026" (pt), "12/14/2026" (en), "Dec 14, 2026" -> "2026-12-14" ou ''
export function diaIso(v,pt){
  const s=String(v||'').trim();if(!s)return'';
  let m=s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);if(m)return`${m[1]}-${m[2].padStart(2,'0')}-${m[3].padStart(2,'0')}`;
  m=s.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/);
  if(m){let[a,b]=[+m[1],+m[2]];let d=pt?a:b,mo=pt?b:a;if(mo>12&&d<=12)[d,mo]=[mo,d];if(mo<1||mo>12||d<1||d>31)return'';return`${m[3]}-${String(mo).padStart(2,'0')}-${String(d).padStart(2,'0')}`}
  const t=Date.parse(s+' UTC');if(!Number.isFinite(t))return'';
  return new Date(t).toISOString().slice(0,10);
}

// linhas do relatório (com .dia) -> [{dia,custo,vendas}] em ordem; custo já em dólar (cot)
export function porDia(linhas,cot=1){
  const M=new Map();
  for(const r of linhas||[]){if(!r.dia)continue;const a=M.get(r.dia)||{dia:r.dia,custo:0,vendas:0};a.custo+=r.custo/cot;a.vendas+=r.vendas;M.set(r.dia,a)}
  return[...M.values()].sort((a,b)=>a.dia<b.dia?-1:1);
}

// os 3 últimos dias do relatório: seguidos no calendário, com venda, e custo por venda até a meta
export function podeEscalar(dias,com){
  const meta=com*CPA_PCT,u=(dias||[]).slice(-3);
  const seg=u.length===3&&u.every((d,i)=>!i||Date.parse(d.dia)-Date.parse(u[i-1].dia)===DIA);
  const L=u.map(d=>({...d,cpa:d.vendas?d.custo/d.vendas:null,ok:d.vendas>0&&d.custo/d.vendas<=meta}));
  return{tem:(dias||[]).length>0,dias:L,ok:seg&&L.every(d=>d.ok),seguidos:seg};
}

// próximo país pra levar a campanha: país de comprador (Tier 1) com procura mínima e mais busca por anunciante
export function proximoPais(n,atual){
  const p=S.products[n];if(!p||!p.c)return null;
  const L=ALVOS.filter(cc=>cc!==atual&&p.c[cc]&&p.c[cc].ads!=null&&(p.c[cc].vol||0)>=(S.th&&S.th.m||0))
    .map(cc=>{const z=sazonPais(n,cc);return{cc,vol:p.c[cc].vol||0,ads:p.c[cc].ads,per:(p.c[cc].vol||0)/((p.c[cc].ads||0)+1)*pesoSazon(z),lr:lucroReal(n,cc),z}})
    // ideia 128: o mês que vem (mesmo mês do ano passado) pesa a folga; ideia 109: com resultado real de quem testou, o país que dá lucro vem antes e o que deu prejuízo vai pro fim
    .sort((a,b)=>ordemLucro(a.lr)-ordemLucro(b.lr)||b.per-a.per);
  return L[0]||null;
}
export const paisDaCampanha=n=>{const p=S.products[n];const b=p?stats(p).best:null;return b&&b.cc||'US'};

// {taxa (vendas por checkout), fonte 'teus'|'rede', porVenda (checkouts por venda), teto, empate, custo (por checkout) ou null}
export function tetoCheckout({com,chk,vendas=0,custo=0,redePct=null}){
  if(!(com>0))return null;
  let taxa=null,fonte='';
  if(chk>0&&vendas>=3&&chk>=vendas){taxa=vendas/chk;fonte='teus'}
  else if(redePct>0&&redePct<100){taxa=redePct/100;fonte='rede'}
  if(!taxa)return null;
  const porVenda=1/taxa,teto=com*CPA_PCT*taxa,empate=com*taxa,cpk=chk>0?custo/chk:null;
  return{taxa,fonte,porVenda,teto,empate,chk:chk>0?chk:0,custo:cpk,
    nivel:cpk==null?'':cpk<=teto?'ok':cpk<=empate?'r':'p'};
}
export function tetoTxt(T){
  if(!T)return'';
  const pv=T.porVenda>=10?fmt(Math.round(T.porVenda)):String(Math.round(T.porVenda*10)/10).replace('.',',');
  const de=T.fonte==='teus'?`pelos teus números, 1 venda a cada ${pv} checkouts`:`pela conversão do carrinho que a rede publica, 1 venda a cada ${pv} checkouts`;
  const ag=T.custo==null?'':` Agora: ${us(T.custo)} por checkout (${fmt(T.chk)} ${T.chk===1?'checkout':'checkouts'})${T.nivel==='ok'?', dentro do teto':T.nivel==='r'?', acima do teto mas abaixo do empate':', acima do empate'}.`;
  return`Teto por checkout: ${us(T.teto)} (${de}; empate em ${us(T.empate)}).${ag}`;
}

// Hora de mudar o lance: cliques até a venda chegar no Google pela ponte; com venda dentro da comissão, CPA desejado
// começando no custo por venda real (o Google recomenda a média dos últimos 30 dias: meta muito abaixo corta cliques)
// e descendo aos poucos até a meta de 60%. Com CPA desejado, só julgar a meta com 30+ vendas (ajuda do Google, 6268632).
export const LANCES=[['','não sei / ainda não marquei'],['cliques','Maximizar cliques ou CPC manual'],['conv','Maximizar conversões, sem meta'],['tcpa','CPA desejado (com meta)']];
export function tipoLance(v){
  const s=String(v||'').toLowerCase();
  if(/target cpa|cpa desejado|cpa-alvo/.test(s))return'tcpa';
  if(/maximi[sz]e conversions|maximizar convers/.test(s))return'conv';
  if(/maximi[sz]e clicks|maximizar cliques|manual cpc|cpc manual|enhanced cpc|cpc otimizado/.test(s))return'cliques';
  return'';
}
export function horaLance({tipo='',alvo=0,tot,com}){
  if(!(com>0)||!tot)return null;
  const meta=com*CPA_PCT,v=tot.vendas||0,cpa=v?tot.custo/v:null,r=x=>Math.max(1,Math.round(x));
  if(!tipo)return{c:'a',txt:'Marca no passo 3 qual lance a campanha usa e o ZenSpy diz quando trocar pro CPA desejado.'};
  if(tipo==='cliques'){
    if(!v)return{c:'a',txt:'Fica em cliques até a primeira venda chegar no Google pela ponte. Sem conversão, o CPA desejado não tem do que aprender.'};
    if(cpa>com)return{c:'r',txt:`Já tem venda, mas cada uma saiu por ${us(cpa)}, acima da comissão de ${us(com)}. Ainda não troca o lance: acerta as palavras primeiro e troca quando o custo por venda ficar abaixo da comissão.`};
    return{c:'e',txt:`Hora de trocar pra CPA desejado, com meta de ${us(r(cpa))}, o custo por venda até agora (o Google recomenda a média dos últimos 30 dias).${cpa>meta?` Depois baixa uns 10% por semana até ${us(r(meta))}: meta muito abaixo do real corta cliques.`:' Já está dentro da meta de 60% da comissão.'}`};
  }
  if(tipo==='conv'){
    if(v<5)return{c:'a',txt:`Maximizar conversões sem meta gasta o orçamento todo atrás de venda. Com ${v} ${v===1?'venda':'vendas'}, espera chegar a 5 pra pôr uma meta de CPA.`};
    if(cpa>com)return{c:'r',txt:`Cada venda saiu por ${us(cpa)}, acima da comissão. Põe meta de CPA de ${us(r(com))} (o empate) e baixa uns 10% por semana até ${us(r(meta))}.`};
    return{c:'e',txt:`Põe uma meta de CPA de ${us(r(cpa))}, o custo por venda até agora${cpa>meta?`, e baixa uns 10% por semana até ${us(r(meta))}`:''}. Sem meta, o Google pode gastar mais por venda quando o orçamento sobe.`};
  }
  if(!(alvo>0))return{c:'a',txt:'Põe no passo 3 a meta do CPA desejado que está na campanha, pra comparar com o custo real.'};
  if(alvo>com)return{c:'p',txt:`A meta de ${us(alvo)} passa da comissão de ${us(com)}: o Google pode pagar mais do que a venda rende. Baixa pra ${us(r(com))} ou menos.`};
  if(v<30)return{c:'a',txt:`Meta de ${us(alvo)}. Com ${v} ${v===1?'venda':'vendas'}, ainda não julga a meta: o Google recomenda olhar com 30 ou mais. Muda só se a trava ou a régua mandarem.`};
  if(cpa>alvo*1.2)return{c:'r',txt:`Com ${v} vendas, cada uma saiu por ${us(cpa)}, acima da meta de ${us(alvo)}. Baixar mais a meta só corta cliques: mexe nas palavras e na página.`};
  if(cpa<alvo*.8&&alvo*1.2<=meta)return{c:'e',txt:`Com ${v} vendas, cada uma saiu por ${us(cpa)}, abaixo da meta de ${us(alvo)}. Dá pra subir a meta pra ${us(r(alvo*1.2))} e ganhar mais vendas, ainda dentro dos 60% da comissão.`};
  return{c:'m',txt:`Com ${v} vendas, o custo por venda (${us(cpa)}) bate com a meta de ${us(alvo)}. Deixa o lance como está.`};
}

// a ordem do dia. dec(k) é a régua do Piloto (decidir) já com a comissão; lista: palavras (ou termos) juntadas
// Conta nova (menos de 30 dias): sobe a verba pela metade do passo. Afiliados relatam revisão e bloqueio em conta
// nova que muda o gasto de uma vez (blackhatworld.com/posts/21065634); é relato de fórum, não regra do Google.
export const CONTA_NOVA=30;
// ac: a mesma ordem num formato que o Script do Google Ads sabe aplicar quando o assinante aprova no painel
// (js/contaauto.js põe as campanhas e o orçamento de agora). Só sai pra pausar, negativar, lance e orçamento.
export function ordemDoDia({n,lista,neg=[],tot,com,dec,trava=0,dias=[],cc,prox=[],chk=0,redePct=null,lance=null,conta:cn=null}){
  const meta=com*CPA_PCT,perda=Math.max(0,tot.custo-tot.vendas*com),cpa=tot.vendas?tot.custo/tot.vendas:null;
  const conta=`Comissão de ${us(com)} = custo por venda de equilíbrio (acima disso, cada venda dá prejuízo). Meta: ${us(meta)} por venda. Até agora: ${us(tot.custo)} gastos, ${fmt(tot.vendas)} ${tot.vendas===1?'venda':'vendas'}${cpa!=null?`, ${us(cpa)} por venda`:''}.`;
  const T=tetoCheckout({com,chk,vendas:tot.vendas,custo:tot.custo,redePct});
  const tv=trava>0?{trava,perda,falta:Math.max(0,trava-perda),pct:Math.min(1,perda/trava)}:null;
  const avisoTrava=tv&&tv.pct>=.75&&tv.pct<1?` Faltam ${us(tv.falta)} pra tua trava de prejuízo.`:'';
  const E=podeEscalar(dias,com);
  const HL=lance?horaLance({...lance,tot,com}):null;
  const o=(c,t,p,x={})=>({c,t,p:p+avisoTrava,conta,trava:tv,esc:E,teto:T,lance:HL,...x});
  if(tv&&perda>=trava)return o('p','⛔ Pausa a campanha hoje',`O prejuízo chegou a ${us(perda)}, a trava que você pôs é ${us(trava)}. Pausa e não põe mais dinheiro nesse produto agora.`,{prox:prox[0]||null,avisoTrava:'',ac:{tipo:'pausar_camp'}});
  const dg=dec(tot);
  if(dg[0]==='p')return o('p','⏸ Esse produto não deu: pausa a campanha',`${dg[2]}${prox[0]?` O próximo parecido pra testar é ${prox[0]}.`:''}`,{prox:prox[0]||null,ac:{tipo:'pausar_camp'}});
  if(E.ok){const pp=proximoPais(n,cc);
    return o('e','🚀 Pode escalar',`O custo por venda ficou dentro da meta de ${us(meta)} nos 3 últimos dias. ${cn&&cn.idade!=null&&cn.idade<CONTA_NOVA?`A conta${cn.apelido?` ${cn.apelido}`:''} tem só ${cn.idade} ${cn.idade===1?'dia':'dias'}: sobe o orçamento em até 10% e espera uns 3 dias antes do próximo aumento. Conta nova que muda o gasto de uma vez costuma chamar revisão.`:'Sobe o orçamento em até 20% e espera uns 3 dias antes do próximo aumento.'}${pp?` E já dá pra levar ${emPais(pp.cc)}: a campanha sai pronta, traduzida no idioma de lá.${lucroPaisTxt(pp.lr)}${sazonPaisTxt(pp.z)}`:''}`,{pais:pp,ac:{tipo:'orcamento',pct:cn&&cn.idade!=null&&cn.idade<CONTA_NOVA?.1:.2}})}
  const by=c=>lista.filter(k=>dec(k)[0]===c);   // a lista já vem do maior custo pro menor
  const P=by('p');if(P.length)return o('p',`⏸ Pausa a palavra "${P[0].txt}"`,dec(P[0])[2]+(P.length>1?` Tem mais ${fmt(P.length-1)} pra pausar na tabela.`:''),{cp:P.map(k=>k.txt).join('\n'),cpRot:P.length>1?`copiar as ${fmt(P.length)}`:'copiar a palavra',ac:{tipo:'pausar_kw',itens:P.slice(0,20).map(k=>k.txt)}});
  if(neg.length){const g=[...neg].sort((a,b)=>b.custo-a.custo);
    return o('r',`🚫 Põe a negativa [${g[0].txt}]`,`Gastou ${us(g[0].custo)} sem vender: ${g[0].por}. Em correspondência exata, pra não bloquear busca boa.${g.length>1?` Tem mais ${fmt(g.length-1)} na lista.`:''}`,{cp:g.map(t=>`[${t.txt}]`).join('\n'),cpRot:g.length>1?`copiar as ${fmt(g.length)}`:'copiar a negativa',ac:{tipo:'negativa',itens:g.slice(0,20).map(t=>t.txt)}})}
  const R=by('r');if(R.length)return o('r',`⬇ Baixa o lance da palavra "${R[0].txt}" em 15 a 20%`,dec(R[0])[2],{cp:R[0].txt,cpRot:'copiar a palavra',ac:{tipo:'lance',itens:[R[0].txt],pct:-.15}});
  const U=by('e');if(U.length)return o('e',`⬆ Sobe o lance da palavra "${U[0].txt}" em até 20%`,dec(U[0])[2],{cp:U[0].txt,cpRot:'copiar a palavra',ac:{tipo:'lance',itens:[U[0].txt],pct:.2}});
  const falta=Math.max(0,3*meta-(tot.vendas?0:tot.custo));
  // sem venda ainda, mas com checkouts: o teto diz cedo se o clique leva gente ao carrinho por um preço que fecha
  if(!tot.vendas&&T&&T.custo!=null){
    if(T.nivel==='p')return o('r','⚠ Hoje não mexe no lance, mas fica de olho no checkout',`Ainda sem venda. Cada checkout está saindo a ${us(T.custo)}, acima do empate de ${us(T.empate)}: se a venda não vier, a régua manda pausar com ${us(3*meta)} gastos${falta?` (faltam ${us(falta)})`:''}. Confere se a página leva pro link certo e se o preço bate com o anúncio.`);
    if(T.nivel==='ok')return o('a','⏳ Hoje não mexe em nada',`Ainda sem venda, mas o clique está levando gente ao carrinho a ${us(T.custo)} por checkout, dentro do teto de ${us(T.teto)}. Bom sinal: espera a venda chegar.`);
  }
  return o('a','⏳ Hoje não mexe em nada',tot.vendas?`As vendas estão dentro do que a régua aceita. Mexer agora atrapalha o Google a aprender: confere de novo amanhã.`:`Pouco dado ainda: o Google está aprendendo. Se o gasto sem venda chegar a ${us(3*meta)}${falta?` (faltam ${us(falta)})`:''}, a ordem vira pausar.`);
}

// html da ordem (esc vem de quem chama)
export function ordemH(O,esc,ex){
  const tv=O.trava;
  const barra=tv?`<div class="gtrava"><span>Trava de prejuízo: ${us(tv.perda)} de ${us(tv.trava)}</span><i style="width:${Math.round(tv.pct*100)}%" class="${tv.pct>=1?'p':tv.pct>=.75?'r':''}"></i></div>`:'';
  const E=O.esc;
  const esc3=E.tem?`<p class="gesc">Pode escalar? ${E.dias.map(d=>`<span class="${d.ok?'ok':''}" title="${esc(d.dia)}">${d.ok?'✓':'·'} ${esc(d.dia.slice(8))}/${esc(d.dia.slice(5,7))}</span>`).join(' ')} <small>${E.ok?'3 dias seguidos dentro da meta':!E.seguidos&&E.dias.length===3?'os 3 últimos dias do relatório não são seguidos':'precisa de 3 dias seguidos com venda dentro da meta'}</small></p>`
    :'<p class="gesc"><small>Pra saber quando escalar, baixa o relatório de palavras com <b>Segmento → Tempo → Dia</b>.</small></p>';
  const bt=[O.cp?`<button type="button" class="kbtn" data-cp="${esc(O.cp)}">${esc(O.cpRot)}</button>`:'',
    O.pais?`<button type="button" class="kbtn" data-proxpais="${esc(O.pais.cc)}">🌍 montar a campanha ${esc(emPais(O.pais.cc))}</button>`:'',
    O.prox?`<span class="pnext"><button type="button" class="kbtn" data-p="${esc(O.prox)}">abrir ${esc(O.prox)}</button></span>`:''].filter(Boolean).join(' ');
  return`<div class="gordem ${O.c}"><p class="gtit"><small>📌 Ordem do dia${ex?' (exemplo)':''}</small><b>${esc(O.t)}</b></p><p>${esc(O.p)}</p>${bt?`<p class="kcsv">${bt}</p>`:''}${barra}${esc3}<p class="cnote">🧮 ${esc(O.conta)}</p>${O.teto?`<p class="cnote gteto ${O.teto.nivel}">🛒 ${esc(tetoTxt(O.teto))}</p>`:''}${O.lance?`<p class="cnote glance ${O.lance.c}">🎯 <b>Lance:</b> ${esc(O.lance.txt)}</p>`:''}</div>`;
}
export const nomePaisFrase=cc=>cname(cc);

// faixa do painel: a última ordem do dia de cada produto em teste (o Piloto guarda em zs_piloto[n].ordem)
const hoje=()=>new Date().toISOString().slice(0,10);
export function ordensSalvas(D,max=5){
  return Object.entries(D||{}).filter(([n,v])=>v&&v.ordem&&v.ordem.t&&S.products[n])
    .map(([n,v])=>({n,t:String(v.ordem.t),c:/^[epra]$/.test(v.ordem.c)?v.ordem.c:'a',em:String(v.ordem.em||'')}))
    .sort((a,b)=>a.em<b.em?1:-1).slice(0,max);
}
// Ordem da semana da carteira: uma decisão por produto em teste (escalar, cortar, manter ou ler de novo) e pra onde
// vai a verba. Sai da última ordem do dia de cada um; ordem com 7+ dias não decide nada, pede relatório novo.
const DIAS=(a,b)=>Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/DIA);
export function semanaDe(L,h=hoje()){
  const G={escalar:[],cortar:[],manter:[],ler:[]};
  for(const o of L||[]){const d=/^\d{4}-\d{2}-\d{2}$/.test(o.em)?DIAS(o.em,h):null;
    if(d!=null&&d>=7)G.ler.push({...o,dias:d});else G[o.c==='e'?'escalar':o.c==='p'?'cortar':'manter'].push(o)}
  const nomes=a=>{const x=a.map(o=>o.n);return x.length<2?x.join(''):x.slice(0,-1).join(', ')+' e '+x[x.length-1]};
  let verba;
  if(G.escalar.length&&G.cortar.length)verba=`Tira a verba de ${nomes(G.cortar)} e passa pra ${nomes(G.escalar)}, subindo até 20% a cada 3 dias. O que não couber volta pra banca.`;
  else if(G.escalar.length)verba=`Sobe ${nomes(G.escalar)} até 20% a cada 3 dias, sem passar do que a tua banca aguenta.`;
  else if(G.cortar.length)verba=`A verba de ${nomes(G.cortar)} volta pra banca ou vai pro próximo produto do Meu teste da semana.`;
  else if(G.manter.length)verba='Semana sem mexer na verba: deixa o Google aprender e segue a ordem do dia.';
  else verba='';
  return{...G,verba,total:(L||[]).length};
}
export function semanaH(W,esc,ex,aberto){
  if(!W||W.total<2)return'';
  const lin=(a,c,rot,f)=>a.map(o=>`<li class="gl ${c}"><button type="button" data-p="${esc(o.n)}" data-gopil="1"><b>${esc(o.n)}</b><span>${rot}</span><small>${esc(f(o))}</small></button></li>`).join('');
  const L=lin(W.escalar,'e','🚀 Escalar',o=>o.t)+lin(W.cortar,'p','✂ Cortar',o=>o.t)+lin(W.manter,'a','✅ Manter',o=>o.t)
    +lin(W.ler,'r','📄 Ler de novo',o=>`A última ordem é de ${o.dias} dias atrás: sobe o relatório no Piloto antes de decidir.`);
  return`<details class="gsem"${aberto?' open':''}><summary><b>🗓 Ordem da semana</b>${ex?' (exemplo)':''}: ${W.escalar.length} pra escalar, ${W.cortar.length} pra cortar, ${W.manter.length} pra manter${W.ler.length?`, ${W.ler.length} sem leitura`:''}</summary><ul>${L}</ul>${W.verba?`<p class="gverba">💸 ${esc(W.verba)}</p>`:''}<p class="cnote">Sai da última ordem do dia de cada produto. Faz uma mudança por vez e espera uns 3 dias pra ver o efeito.</p></details>`;
}
export function faixaOrdensH(L,esc,ex,W=null){
  if(!L.length)return'';
  const h=hoje();
  const lin=L.map(o=>{const velha=o.em&&o.em<h;
    return`<li class="gl ${o.c}"><button type="button" data-p="${esc(o.n)}" data-gopil="1"><b>${esc(o.n)}</b><span>${esc(o.t)}</span><small>${ex?'exemplo':velha?`ordem de ${esc(o.em.slice(8))}/${esc(o.em.slice(5,7))}: sobe o relatório de hoje no Piloto pra ordem nova`:'ordem de hoje'}</small></button></li>`}).join('');
  return`<div class="gfaixa"><p class="agkick">📌 Ordem do dia dos teus testes</p><ul>${lin}</ul>${W?semanaH(W,esc,ex,new Date().getDay()===0):''}</div>`;
}
