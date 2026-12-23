// Tua conta x quem testou o mesmo, lido sozinho (ideia 106): o "Teu teste x quem testou" (versus.js) só
// aparecia no Piloto, depois de baixar o relatório e mandar. Com a conta ligada pelo Script, os números de cada
// produto e país já chegam (comuauto.resultadosDaConta: cliques, custo em dólar e vendas que o Google contou),
// então a comparação com a soma anônima dos assinantes roda sozinha e diz, logo abaixo da faixa da conta, onde
// cada teste está atrás: o preço do clique ou a página e a oferta. Só lê: não manda nada, sem Script, SQL ou função.
import {esc,fmt,cname,usd} from './util.js';
import {versus,versusH} from './versus.js?v=1';

const us=v=>'US$ '+usd(v);
const ONDE={cpc:'o preço do clique',conv:'a página e a oferta',chk:'o checkout'};
const juntaE=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' e '+a[a.length-1];

// L: [{n,pais,cliques,vendas,custo}] da conta; rsDe(n): linhas da comunidade (comunidade.resultadosDe)
export function comparar(L,rsDe){
  const out=[];
  for(const x of L||[]){
    if(!x||!x.n||!x.pais)continue;
    const R=versus({tot:{custo:+x.custo||0,cliques:+x.cliques||0,vendas:+x.vendas||0},rs:rsDe(x.n),cc:x.pais});
    if(R&&R.k==='ok')out.push({x,R});
  }
  return out.sort((a,b)=>b.R.atras.length-a.R.atras.length||b.x.custo-a.x.custo);
}

const emP=cc=>cc==='US'?'nos EUA':'em '+cname(cc);
export function versusContaH(C,{demo=false}={}){
  if(!C||!C.length)return'';
  const atr=C.filter(c=>c.R.atras.length),ok=C.length-atr.length;
  if(!document.getElementById('vsccss')){const st=document.createElement('style');st.id='vsccss';
    st.textContent='.vsc{margin:10px 0;padding:10px 12px;border:1px solid var(--line,#ddd);border-radius:10px}.vsc details{margin:6px 0}.vsc summary{cursor:pointer;font-size:14px}.vsc .pvsl{margin:6px 0;padding-left:20px;display:grid;gap:4px;font-size:14px;line-height:1.45}.vsc .comu{margin:6px 0 0}';
    document.head.appendChild(st)}
  const it=atr.slice(0,3).map(({x,R})=>`<details><summary>${R.atras[0]==='cpc'?'💸':'🧲'} <b>${esc(x.n)} ${esc(emP(x.pais))}</b>: atrás em ${esc(juntaE(R.atras.map(k=>ONDE[k])))} (${fmt(x.cliques)} cliques, ${fmt(x.vendas)} ${x.vendas===1?'venda':'vendas'}, ${esc(us(x.custo))})</summary>${versusH(R,{esc,us,fmt,cname,demo})}</details>`).join('');
  const bom=ok?`<p class="cnote">✓ ${ok===1?(atr.length?'No outro produto comparado':'No produto comparado'):`${atr.length?'Nos outros':'Nos'} ${fmt(ok)} produtos comparados`}, nada mostra você atrás de quem testou o mesmo no país.</p>`:'';
  return`<div class="vsc"><p><b>👥 Tua conta x quem testou o mesmo</b> <small>${demo?'exemplo com números fictícios':'lido sozinho da conta ligada'}</small></p>
   ${it}${bom}<p class="cnote">Compara os últimos dias que o Script mandou com a soma anônima dos assinantes no mesmo país (100+ cliques teus). Quem compartilha costuma ser quem foi bem: é referência, não meta.</p></div>`;
}

// demonstração: Exemplo Nerve nos EUA pagando caro e convertendo abaixo
export const DEMO_CONTA=[{n:'Exemplo Nerve',pais:'US',cliques:520,vendas:1,custo:598}];
