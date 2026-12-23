// Comissão de verdade de cada produto, lida sozinha (ideia 115). A ordem do dia, o freio de prejuízo, a meta de CPA
// automática e o lance usam a comissão do Piloto (ou o pagamento que a rede anuncia). Só que cada venda paga outra
// coisa: pacote de 3 ou 6, upsell, comissão que a rede mudou. Com a comissão errada o ZenSpy pausa quem lucra (ou
// escala quem perde) e o freio pausa cedo ou tarde demais.
// De onde vem: o Script v27 lê, por campanha, as vendas e o valor da ação "ZenSpy - Compra" nos últimos 30 dias
// (metrics.all_conversions e all_conversions_value, na moeda da conta; venda reembolsada já saiu pelo Script v14) e
// a função guarda na gestor_dias como rel 'val' (conv = vendas, custo = VALOR das vendas, não gasto).
// Antes do Script novo, se só um produto vendeu nos 30 dias, usa as vendas que a rede devolveu pelo postback
// (gestor_vendas, sem reembolsada), que são todas dele.
// Avisa com 5+ vendas quando a média passa 10% (e US$ 5) longe da comissão que o ZenSpy usa; um toque põe a média no
// Piloto e, se o freio ou a meta automática do produto estão ligados, liga de novo com o valor novo.
import {esc} from './util.js';

export const MIN_VENDAS=5,MIN_PCT=0.1,MIN_US=5;
const DIA=864e5;
const r2=x=>Math.round(x*100)/100;
const us=v=>{const x=Math.abs(v)>=100?Math.round(v):Math.round(v*100)/100;return`US$ ${Number.isInteger(x)?String(x):x.toFixed(2).replace('.',',')}`};
const pc=x=>`${Math.round(x*100)}%`;

// linhas 'val' do Script -> {produto: {vendas, valor (US$), camps}}; cot = moeda da conta por dólar
export function valoresDaConta(rows,{produtoDe,cot=1}={}){
  const M={};
  if(!(cot>0))return M;
  for(const r of rows||[]){
    if(r.rel!=='val')continue;
    const n=produtoDe?produtoDe(r.campanha):'';if(!n||n==='-')continue;
    const v=+r.conv||0,x=+r.custo||0;if(!(v>0)||!(x>0))continue;
    const a=M[n]||(M[n]={vendas:0,valor:0,camps:[]});
    a.vendas+=v;a.valor+=x/cot;if(!a.camps.includes(r.campanha))a.camps.push(r.campanha);
  }
  return M;
}
// sem 'val': vendas do postback quando um produto só vendeu nos 30 dias (campanhas 'camp' com venda)
export function valoresDoPostback(vendas,rows,{produtoDe,hoje=new Date()}={}){
  const t30=hoje.getTime()-30*DIA,d30=new Date(t30).toISOString().slice(0,10),P=new Set();
  for(const r of rows||[]){
    if(r.rel!=='camp'||!(+r.conv>0)||String(r.dia||'')<d30)continue;
    const n=produtoDe?produtoDe(r.campanha):'';if(n&&n!=='-')P.add(n);
  }
  if(P.size!==1)return{};
  const V=(vendas||[]).filter(v=>v&&!v.reemb_em&&v.estado!=='falhou'&&+v.valor>0&&new Date(v.hora).getTime()>=t30);
  if(!V.length)return{};
  const n=[...P][0];
  return{[n]:{vendas:V.length,valor:V.reduce((s,v)=>s+(+v.valor),0),camps:[],postback:true}};
}

// itens da faixa da conta (com tot e camps) + valores -> avisos, o mais longe primeiro
export function lerComissaoReal(itens,{valores={},comDe,piloto=()=>false}={}){
  const R=[];
  for(const X of itens||[]){
    if(!X||X.falta||!X.n)continue;
    const v=valores[X.n];if(!v||v.vendas<MIN_VENDAS)continue;
    const com=+(comDe?comDe(X.n):0)||0;if(!(com>0))continue;
    const media=r2(v.valor/v.vendas),dif=media-com;
    if(Math.abs(dif)<MIN_US||Math.abs(dif)/com<MIN_PCT)continue;
    const vend14=X.tot?+X.tot.vendas||0:0;
    R.push({n:X.n,vendas:Math.round(v.vendas*10)/10,media,com,dif,pct:dif/com,acima:dif>0,doPiloto:!!piloto(X.n),fonte:v.postback?'postback':'conta',
      vend14,muda14:r2(vend14*dif),custo14:X.tot?+X.tot.custo||0:0});
  }
  return R.sort((a,b)=>Math.abs(b.dif*b.vendas)-Math.abs(a.dif*a.vendas)).slice(0,3);
}

function efeito(r){
  if(r.acima){
    const luc=r.vend14>0?` Nos últimos 14 dias o ZenSpy contou ${us(r.vend14*r.com)} de comissão; com a média de verdade foram uns ${us(r.vend14*r.media)}.`:'';
    return`Com ${us(r.com)}, o ZenSpy acha que cada venda paga menos do que paga: a ordem do dia pode mandar pausar quem lucra, o freio pausa cedo e a meta de CPA fica apertada.${luc}`;
  }
  return`Com ${us(r.com)}, o ZenSpy acha que cada venda paga mais do que paga: a ordem do dia pode mandar escalar no prejuízo e o freio demora pra pausar.${r.vend14>0?` Nos últimos 14 dias são uns ${us(-r.muda14)} a menos do que o ZenSpy contou.`:''}`;
}
export function comissaoRealH(L,{ex=false,freio=()=>false,meta=()=>false}={}){
  if(!L||!L.length)return'';
  const li=L.map((r,i)=>{
    const qual=r.doPiloto?'o Piloto usa':'o ZenSpy usa o pagamento que a rede anuncia,';
    const de=r.fonte==='postback'?'pelo postback da rede':'que o Google contou na ação ZenSpy - Compra';
    const liga=[freio(r.n)?'o freio':'',meta(r.n)?'a meta automática':''].filter(Boolean);
    const conf=liga.length?` ${liga.join(' e ')} do produto ${liga.length>1?'ligam':'liga'} de novo com o valor novo${meta(r.n)?' (a meta recomeça da média dos 30 dias)':''}.`:'';
    return`<li><span>💵 <b>${esc(r.n)}</b>: tuas ${esc(String(r.vendas).replace('.',','))} vendas dos últimos 30 dias (${esc(de)}) pagaram em média <b>${esc(us(r.media))}</b> por venda; ${esc(qual)} <b>${esc(us(r.com))}</b> (${r.acima?'+':'−'}${esc(pc(Math.abs(r.pct)))}).</span>
    <p class="cnote">${esc(efeito(r))}</p>
    <p class="kcsv gcbt"><button type="button" class="kbtn on" data-cr1="${i}">✅ Usar ${esc(us(r.media))} no ZenSpy</button></p>
    <div class="gcconf" data-crc="${i}" hidden><p><b>O ZenSpy vai:</b> pôr ${esc(us(r.media))} como comissão de ${esc(r.n)} no Piloto. A ordem do dia já recalcula.${esc(conf)}</p><p class="cnote">Não mexe na conta do Google Ads. Se a rede mudar a comissão de novo, o aviso volta.</p><p class="kcsv"><button type="button" class="kbtn on" data-crk="${i}">Confirmar</button> <button type="button" class="kbtn" data-crn>agora não</button></p></div></li>`;
  }).join('');
  return`<div class="ggeob gcomreal"><p class="gctit"><b>💵 Tua comissão de verdade não é a que o ZenSpy está usando</b></p><ul>${li}</ul>
  <p class="cnote">Das vendas que voltaram pro Google pela ponte do ZenSpy${ex?' (aqui é um exemplo)':''}. Pacote maior e upsell sobem a média; venda reembolsada sai da conta. A ordem do dia, o freio, a meta automática e o lance dependem desse valor.</p></div>`;
}

// demo: Exemplo Gluco (2º produto da tela) vende pacote maior: 6 vendas a US$ 182 em média contra US$ 150
export function demoComissao(nomes,hoje=new Date(),em=hoje.toISOString()){
  const b=(nomes||[])[1];if(!b)return[];
  return[{rel:'val',dia:hoje.toISOString().slice(0,10),campanha:`${b} · Search`,txt:'compra',corresp:'',cliques:0,custo:1092,conv:6,imp:0,moeda:'USD',em}];
}
