// Lance pela conversão real (ideia 105): o kit, a Da frase à campanha e a subida direto na conta começavam
// com o limite de CPC igual ao CPC medido na coleta (estimativa do Planejador). Quando o Resultado real dos
// assinantes (comunidade.js) já tem o produto no país, dá pra saber quanto cada clique vale de verdade:
// comissão × conversão de quem testou = o clique de empate. O limite inicial vira 60% do empate (a mesma folga
// da meta de CPA de 60% da comissão), nunca acima do CPC medido. E avisa quando o clique no país custa mais do
// que a venda paga. Só calcula: não manda nada, não muda Script, banco nem função.
import {S} from './state.js';
import {usd,fmt,nf,cname} from './util.js';
import {resultadosDe} from './comunidade.js?v=1';

export const MIN_CLIQUES=300,MIN_VENDAS=3,FOLGA=.6;
const r2=v=>Math.round(v*100)/100;

// {pais,conv,empate,teto,cpcReal,ass,cliques,vendas,pay} ou null quando não há dado bastante
export function lanceReal(n,cc){
  const pay=+((S.meta||{})[n]||{}).payout||0;
  if(!(pay>0)||!cc)return null;
  const r=resultadosDe(n).find(x=>x.pais===cc);
  if(!r||r.cliques<MIN_CLIQUES||r.vendas<MIN_VENDAS)return null;
  const conv=r.vendas/r.cliques,empate=r2(pay*conv),teto=r2(empate*FOLGA);
  if(!(teto>=0.01))return null;
  return{pais:cc,conv:conv*100,empate,teto,cpcReal:r2(r.custo/r.cliques),ass:r.assinantes,cliques:r.cliques,vendas:r.vendas,custo:r.custo,pay};
}

// limite de CPC pra começar: o menor entre o medido e 60% do empate; sem dado real, o medido
export function cpcInicial(n,cc,medido){
  const m=+medido>0?r2(+medido):0,L=lanceReal(n,cc);
  if(!L)return m||'';
  return m?Math.min(m,L.teto):L.teto;
}

const din=v=>'US$ '+usd(v);
// frase pra configuração do kit (texto puro, também vai no kit em texto)
export function lanceTxt(n,cc,medido){
  const L=lanceReal(n,cc);if(!L)return'';
  const m=+medido>0?+medido:0,ini=cpcInicial(n,cc,m);
  let t=`Pela conversão real de ${fmt(L.ass)} assinantes em ${cname(cc)} (${nf(L.conv,L.conv<1?2:1)}% em ${fmt(L.cliques)} cliques), com a comissão de ${din(L.pay)} cada clique vale até ${din(L.empate)} (empate). Começa com limite de ${din(ini)}${ini<m?`, abaixo do CPC medido de ${din(m)}`:''}.`;
  if(L.cpcReal>L.empate)t+=` Atenção: quem testou pagou ${din(L.cpcReal)} por clique, acima do empate. Nesse país só fecha a conta com página e anúncio acima da média; vale olhar outro país.`;
  else if(m>L.empate)t+=` Atenção: o CPC medido passa do empate, então pagar o preço cheio do leilão aqui dá prejuízo na conversão de quem testou.`;
  return t;
}

// rótulo curto pra lista de candidatos da Da frase à campanha
export function lanceCurto(n,cc,medido){
  const L=lanceReal(n,cc);if(!L)return'';
  const caro=L.cpcReal>L.empate||(+medido>0&&+medido>L.empate);
  return` · clique vale até ${din(L.empate)}${caro?' ⚠️ caro pra comissão':''}`;
}

// Quando pausar pela conversão real (ideia 107): a régua do Piloto pausa com 3 metas gastas sem venda, igual pra
// todo produto. Com a conversão de quem testou no país, dá pra dizer em quantos cliques sem venda isso deixa de
// ser azar: revisa quando a chance de zero venda cai pra 20% e pausa quando cai pra 5%. Pausa no que vier primeiro.
export function pausaReal(n,cc){
  if(!n||!cc)return null;
  const r=resultadosDe(n).find(x=>x.pais===cc);
  if(!r||r.cliques<MIN_CLIQUES||r.vendas<MIN_VENDAS)return null;
  const c=r.vendas/r.cliques;if(!(c>0&&c<1))return null;
  const k=p=>Math.ceil(Math.log(p)/Math.log(1-c));
  return{pais:cc,conv:c*100,cada:Math.round(1/c),rev:k(.2),pausa:k(.05),ass:r.assinantes};
}

// Escolha pelo lucro real (ideia 108): o O que anunciar agora dava o mesmo empurrão pra qualquer produto em que
// assinante vendeu. Agora pesa quanto a venda custou de verdade no país contra a comissão.
// -> {cpa, pay, folga: comissão ÷ custo por venda, k: 'lucra' | 'empata' | 'perde'} ou null
export function lucroReal(n,cc){
  const L=lanceReal(n,cc);if(!L||!(L.conv>0))return null;
  const cpa=r2(L.custo/L.vendas),folga=L.pay/cpa;
  return{cpa,pay:L.pay,folga,k:folga>=1/FOLGA?'lucra':folga>=1?'empata':'perde',ass:L.ass,vendas:L.vendas};
}
export const pesoLucro=R=>!R?1:R.k==='lucra'?1.3:R.k==='empata'?1.1:.6;

// Próximo país pelo lucro real (ideia 109): ao escalar, o país escolhido era só o de mais busca por anunciante.
// Onde quem testou perdeu dinheiro vai pro fim da fila; onde sobra lucro vem antes. Frase curta pra quem mostra o país.
export const ordemLucro=R=>!R?1:R.k==='lucra'?0:R.k==='empata'?1:2;
export function lucroPaisTxt(R){
  if(!R)return'';
  return ` Quem testou lá: cada venda saiu por ${din(R.cpa)} pra comissão de ${din(R.pay)}${R.k==='lucra'?', sobra lucro com folga':R.k==='empata'?', lucra pouco':', deu prejuízo: só leva com página e anúncio melhores que a média'}.`;
}
