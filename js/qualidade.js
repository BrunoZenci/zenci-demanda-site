// Índice de qualidade lido sozinho (Script v21, supabase/gestor_qualidade.sql): o script manda na chamada leve a nota
// (1 a 10) e as 3 partes de cada palavra ativa que gastou nos últimos 30 dias (as 60 que mais gastaram), com custo,
// cliques e vendas. A função guarda na gestor_dias como rel 'qs' (txt = palavra, corresp = "nota|ctr relevância
// página", 1 abaixo da média, 2 na média, 3 acima, 0 sem dado).
// A faixa da conta avisa as palavras com alguma parte abaixo da média que já gastaram (US$ 5+ ou 10+ cliques), com o
// que fazer em cada parte, e compara o clique das palavras de nota 7+ com o das de nota 4 ou menos da própria conta
// (só com 20+ cliques em cada lado e diferença de 15%+). Sem ligar coluna nem baixar relatório (o Piloto lê o mesmo
// do .csv, js/piloto.js). Fonte: support.google.com/google-ads/answer/6167118 (Índice de qualidade e as 3 partes).
// Ligado com config qsAuto.
import {esc} from './util.js';

const PARTES={ctr:'CTR esperada',rel:'relevância do anúncio',pag:'experiência na página'};
const DICA={
  rel:'Põe essa palavra, do jeito que a pessoa busca, em 2 ou 3 títulos e numa descrição. Se o grupo mistura assuntos, separa essa num grupo só dela.',
  ctr:'Abre um título com o nome do produto + Review e usa outro com preço, reembolso ou prós e contras, pra ficar mais clicável nessa busca.',
  pag:'A página precisa falar dessa busca logo no topo, abrir rápido no celular e ter política, contato e aviso de afiliado. Passa ela no radar do ZenSpy.',
};
const MIN_CUSTO=5,MIN_CLIQUES=10,MIN_LADO=20,MIN_DIF=1.15;
// linhas 'qs' -> {ruins, cmp}
export function lerQualidade(rows){
  const kws=[],vist=new Set();
  for(const r of rows||[]){
    if(r.rel!=='qs')continue;
    const m=/^(\d{1,2})\|([0-3])([0-3])([0-3])$/.exec(String(r.corresp||''));if(!m)continue;
    const k=`${r.campanha}|${r.txt}`;if(!r.txt||vist.has(k))continue;vist.add(k);
    const nota=+m[1];if(nota<1||nota>10)continue;
    kws.push({campanha:String(r.campanha||''),txt:String(r.txt),nota,ctr:+m[2],rel:+m[3],pag:+m[4],custo:+r.custo||0,cliques:+r.cliques||0,conv:+r.conv||0,moeda:r.moeda||'USD'});
  }
  const ruins=kws.filter(k=>(k.ctr===1||k.rel===1||k.pag===1)&&(k.custo>=MIN_CUSTO||k.cliques>=MIN_CLIQUES))
    .map(k=>({...k,partes:['pag','rel','ctr'].filter(f=>k[f]===1)})).sort((a,b)=>b.custo-a.custo);
  const soma=L=>L.reduce((a,k)=>({custo:a.custo+k.custo,cliques:a.cliques+k.cliques}),{custo:0,cliques:0});
  const moeda=(kws[0]||{}).moeda||'USD',um=kws.every(k=>k.moeda===moeda);
  const A=soma(kws.filter(k=>k.nota>=7)),B=soma(kws.filter(k=>k.nota<=4));
  let cmp=null;
  if(um&&A.cliques>=MIN_LADO&&B.cliques>=MIN_LADO){
    const ca=A.custo/A.cliques,cb=B.custo/B.cliques;
    if(ca>0&&cb>=ca*MIN_DIF)cmp={alto:ca,baixo:cb,vezes:cb/ca,moeda};
  }
  return{n:kws.length,ruins,cmp,custo:ruins.reduce((s,k)=>s+k.custo,0)};
}
const din=(v,m)=>{try{return new Intl.NumberFormat('pt-BR',{style:'currency',currency:m||'USD',maximumFractionDigits:2}).format(v)}catch(e){return`${m} ${(+v).toFixed(2)}`}};
const n1=x=>String(Math.round(x*10)/10).replace('.',',');
export function qualidadeH(Q,{ex=false}={}){
  if(!Q||!Q.ruins||!Q.ruins.length)return'';
  const li=Q.ruins.slice(0,5).map(k=>{
    const ab=k.partes.map(f=>PARTES[f]).join(' e ');
    const dic=k.partes.map(f=>`<li>${esc(DICA[f])}</li>`).join('');
    return`<li class="ggeo g"><span>📈 <b>${esc(k.txt)}</b> na campanha <b>${esc(k.campanha)}</b>: nota ${k.nota}/10, com ${esc(ab)} abaixo da média. Gastou ${esc(din(k.custo,k.moeda))} em 30 dias (${k.cliques} ${k.cliques===1?'clique':'cliques'}, ${esc(n1(k.conv))} ${k.conv===1?'venda':'vendas'}).</span><ul class="gqsd">${dic}</ul></li>`;
  }).join('');
  const c=Q.cmp;
  const cmp=c?`<p>Na tua conta, o clique das palavras com nota 7 ou mais saiu em média <b>${esc(din(c.alto,c.moeda))}</b>; nas com nota 4 ou menos, <b>${esc(din(c.baixo,c.moeda))}</b> (${esc(n1(c.vezes))} vezes mais).</p>`:'';
  const mais=Q.ruins.length>5?`<p class="cnote">Mostrando as 5 que mais gastaram de ${Q.ruins.length}.</p>`:'';
  return`<div class="ggeob"><p class="gctit"><b>Nota de qualidade baixa: ${Q.ruins.length} ${Q.ruins.length===1?'palavra pede':'palavras pedem'} ajuste</b></p>${cmp}<ul>${li}</ul>${mais}
  <p class="cnote">Do Índice de qualidade que o Google dá a cada palavra da tua conta${ex?' (aqui é um exemplo)':''}, lido pelo script a cada execução, sem ligar coluna nem baixar relatório. Nota mais alta costuma baixar o custo por clique e subir a posição. É o Google que calcula e muda com o tempo: o aviso some quando a parte sai do "abaixo da média".</p></div>`;
}
// demo: 1º produto, palavra da página oficial com a página abaixo da média e outra com anúncio fraco
export function demoQualidade(nomes,em=new Date().toISOString()){
  const[a]=nomes||[],R=[],dia=em.slice(0,10);
  if(!a)return R;
  const b=String(a).replace(/^Exemplo\s+/,'').toLowerCase();
  const L=(txt,corresp,custo,cliques,conv)=>R.push({rel:'qs',dia,campanha:`${a} · US`,txt,corresp,cliques,custo,conv,imp:0,moeda:'USD',em});
  L(`${b} review`,'8|332',120,150,6);L(`${b} reviews`,'7|322',90,120,3);
  L(`${b} official site`,'3|221',64.2,41,1);L(`${b} ingredients`,'4|112',38.5,27,0);
  return R;
}
