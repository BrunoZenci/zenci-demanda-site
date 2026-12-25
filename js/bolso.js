// Cabe no teu bolso (ideia 147): o O que anunciar agora escolhia pra quem tem US$ 20 por dia por 7 dias
// (US$ 140, uns R$ 770). Quem está começando costuma ter uns R$ 250 pro primeiro teste, e com isso um
// produto de comissão alta quase nunca mostra a primeira venda: o dinheiro acaba antes e ele desiste sem
// aprender nada. Aqui o assinante diz quanto tem, em reais, e a escolha passa a pesar se a 1ª venda cabe.
// A conta: quando o produto dá lucro, a venda sai por até 60% da comissão (a meta do CPA); com o resultado
// real de quem testou no país, pelo custo por venda de verdade. Chance de ver a 1ª venda nesse dinheiro =
// 1 - e^(-verba ÷ custo da venda). Só calcula no navegador: sem Script, banco ou função.
import {load,save,fmt,usd} from './util.js';
import {lucroReal} from './lancereal.js?v=5';

export const PADRAO=250,COT_PAD=5.5,CPA_PCT=.6,DIAS=7,MIN_CLIQUES=30;
const r2=v=>Math.round(v*100)/100;

// {reais, cot, usd, ativo}: reais 0 = sem limite (quem já tem verba e quer a escolha de antes)
export function bolso(){
  const b=load('zs_bolso',null)||{};
  const reais=b.reais===0?0:(+b.reais>0?+b.reais:PADRAO);
  const cot=+b.cot>0?+b.cot:(+load('zs_cot',0)>1?+load('zs_cot',0):COT_PAD);
  return{reais,cot,usd:reais>0?r2(reais/cot):0,ativo:reais>0};
}
export function guardarBolso(reais,cot){
  const a=load('zs_bolso',null)||{};
  const r=reais==null?a.reais:(+reais>0?Math.round(+reais):0),c=cot==null?a.cot:(+cot>0?Math.round(+cot*100)/100:undefined);
  save('zs_bolso',{reais:r,cot:c});
}

// quanto costuma custar a primeira venda: real de quem testou no país, senão 60% da comissão
export function custoVenda(c){
  const lr=lucroReal(c.n,c.cc);
  if(lr&&lr.cpa>0)return{v:lr.cpa,real:true,ass:lr.ass};
  return c.pay>0?{v:r2(c.pay*CPA_PCT),real:false}:null;
}

// {cliques, custo, chance (0 a 1), k: 'cabe' | 'aperta' | 'nao', real} ou null sem dado pra fazer a conta
export function cabe(c,b=bolso()){
  if(!b.ativo||!(b.usd>0))return null;
  const cv=custoVenda(c);if(!cv)return null;
  const cliques=c.cpc>0?Math.floor(b.usd/c.cpc):null;
  const chance=1-Math.exp(-b.usd/cv.v);
  let k=chance>=.6?'cabe':chance>=.35?'aperta':'nao';
  if(cliques!=null&&cliques<MIN_CLIQUES)k='nao';   // poucos cliques: o teste não diz nada
  return{cliques,custo:cv.v,chance,k,real:cv.real,ass:cv.ass};
}
export const pesoBolso=f=>!f?1:f.k==='cabe'?1.25:f.k==='aperta'?.9:.5;

// separa o que cabe; se nada cabe, devolve os que chegam mais perto com o aviso
export function filtrarBolso(L,b=bolso()){
  if(!b.ativo)return{L,nada:false};
  const ok=L.filter(c=>!c.bolso||c.bolso.k!=='nao');
  if(ok.length)return{L:ok,nada:false,fora:L.length-ok.length};
  return{L:[...L].sort((a,c)=>((c.bolso||{}).chance||0)-((a.bolso||{}).chance||0)),nada:true};
}

const reais=(v,b)=>'R$ '+fmt(Math.round(v*b.cot));
const us=v=>'US$ '+(v>=100?fmt(v):usd(v));
// motivo pro "Por que este": [tipo, texto]
export function motivoBolso(c,b=bolso()){
  const f=c.bolso||cabe(c,b);if(!f)return null;
  const pct=Math.round(f.chance*100),cl=f.cliques!=null?` dá uns ${fmt(f.cliques)} cliques a ~${us(c.cpc)}`:'';
  const base=f.real
    ?`Quem testou ${f.ass?`(${fmt(f.ass)} assinantes) `:''}pagou ~${us(f.custo)} (${reais(f.custo,b)}) por venda nesse país`
    :`Quando o produto dá lucro, a venda sai por até ${us(f.custo)} (${reais(f.custo,b)}), 60% da comissão`;
  const fim=f.k==='cabe'?`a conta dá uns ${pct}% de chance de a 1ª venda aparecer dentro desse dinheiro.`
    :f.k==='aperta'?`a chance de a 1ª venda aparecer dentro desse dinheiro fica em uns ${pct}%: dá, mas é apertado.`
    :f.cliques!=null&&f.cliques<MIN_CLIQUES?`são poucos cliques pra o teste dizer alguma coisa.`
    :`a chance de a 1ª venda aparecer dentro desse dinheiro é só de uns ${pct}%: guarda esse pra quando tiver mais.`;
  return[f.k==='nao'?'a':f.k==='aperta'?'i':'b',`Cabe no teu bolso: com ${'R$ '+fmt(b.reais)} (~${us(b.usd)})${cl}. ${base}, então ${fim}`];
}

// verba do plano: o dinheiro todo em 7 dias (orçamento diário em reais pra conta em real)
export function verbaBolso(b=bolso()){
  if(!b.ativo)return null;
  return{dia:r2(b.usd/DIAS),diaR:Math.max(1,Math.round(b.reais/DIAS)),semana:b.usd,reais:b.reais};
}

// a caixa do topo
export function bolsoH(b=bolso(),esc=s=>s){
  return`<div class="agbolso"><label>💰 Quanto você tem pro primeiro teste? <span class="agbin">R$ <input id="agBolso" type="number" inputmode="numeric" min="0" step="10" value="${b.ativo?b.reais:''}" placeholder="sem limite" aria-describedby="agBolsoN"></span></label>
    <label class="agcot">US$ 1 = R$ <input id="agCot" type="number" inputmode="decimal" min="1" step="0.01" value="${b.cot.toFixed(2)}" aria-label="Cotação do dólar em reais"></label>
    <small id="agBolsoN">${b.ativo?esc(`A escolha mostra primeiro onde a 1ª venda cabe nesse dinheiro (~US$ ${usd(b.usd)}), gasto em ${DIAS} dias. Apaga o valor pra ver sem limite.`):'Sem limite: a escolha é a de quem já tem verba. Põe o valor pra ver só o que cabe.'}</small></div>`;
}

// Só as palavras do comprador (ideia 148): com pouco dinheiro, 14 palavras em [exata] e "frase" dividem uns 40 a
// 80 cliques entre curioso, quem pergunta se é golpe e quem quer o ingrediente. O dinheiro todo vai em 3 a 5
// palavras de quem já está decidindo a compra (nome + review, price, buy, where to buy, discount), só em [exata].
export const POUCA=150;   // US$ do teste inteiro: abaixo disso, só as palavras do comprador
export const poucaVerba=(b=bolso())=>!!b.ativo&&b.usd>0&&b.usd<POUCA;
export const poucaDia=dia=>+dia>0&&dia*DIAS<POUCA;
// em inglês e nas línguas da página (as de js/idioma/palavras.js)
const COMPRA=/\b(buy|order|price|prices|pricing|cost|discount|coupon|promo|deals?|where to buy|bottles?|kaufen|preis|precio|comprar|prix|acheter|prezzo|preço|kopen|prijs|köpa|köp|pris|køb|købe|kjøpe|kjøp)\b/,
  REVIEW=/\b(reviews?|legit|worth it|does .+ work|honest|erfahrungen|test|bewertung|opiniones|funciona|avis|efficace|recensioni|opinioni|funziona|opiniões|ervaringen|werkt het|recension|omdöme|anmeldelse|erfaringer)\b/,
  FORA=/\b(official|oficial|offiziell|officiel|ufficiale|ingredients?|ingredientes|inhaltsstoffe|composition|ingredienti|ingrediënten|ingredienser|bijwerkingen|biverkningar|bivirkninger|officiële|officiell|officielle|offisielle|kosteloos|kostnadsfri|side effects?|scam|complaints?|reddit|free|gratis|grátis|kostenlos|gratuit|amazon|walmart|what is|how to|login|refund|cancel|fda|recipe|diy)\b/;
// mantém a ordem de quem chegou (a mais buscada primeiro); "review" sempre entra e vem primeiro
export function soComprador(L,puro,max=5){
  const lim=k=>String(k||'').toLowerCase().trim(),vistas=new Set(),cmp=[],rev=[];
  for(const k0 of L){const k=lim(k0);if(!k||vistas.has(k)||!k.includes(puro)||FORA.test(k))continue;vistas.add(k);
    if(COMPRA.test(k))cmp.push(k);else if(REVIEW.test(k))rev.push(k)}
  const r1=`${puro} review`,fora1=rev.filter(k=>k!==r1);
  const out=[r1,...cmp.slice(0,max-2),...fora1.slice(0,1)];
  for(const k of[...cmp,...fora1])if(out.length<max&&!out.includes(k))out.push(k);
  return[...new Set(out)].slice(0,max);
}
export const SO_EXATA_TXT='Com pouco dinheiro, cada clique vai pra quem buscou exatamente isso: nada de [frase] nem ampla, que levam o anúncio pra curioso, golpe e ingrediente.';
// tira as linhas de "frase" do arquivo do Editor (o kit monta [exata] e "frase" pra cada palavra)
export const soExata=csv=>String(csv).split('\r\n').filter(l=>!/\tPhrase(\t|$)/.test(l)).join('\r\n');
