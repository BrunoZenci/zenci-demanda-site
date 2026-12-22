// Vendia e caiu, avisado sozinho (ideia 93): com a conta ligada pelo Script, o painel compara cada campanha de produto
// que vendia (3+ vendas nos dias antes) com os 3 últimos dias que o Script mandou e, quando as vendas por dia caem pela
// metade ou mais, mostra onde caiu (o anúncio parou de aparecer, o clique ficou mais caro, menos gente clica ou a venda
// some depois do clique), cruzado com o que o ZenSpy viu no mercado: o produtor trocou checkout ou preço e anunciante
// novo no produto. É o "📉 Vendia e caiu" do Piloto (js/caiu.js) sem o assinante baixar relatório nem perceber a queda
// sozinho: chega na faixa da conta no dia seguinte. Usa as linhas rel 'camp' que o Script já manda (sem mudança no
// Script, no banco ou na função). Campanha pausada fica de fora (a queda é a pausa). Só avisa; não muda nada na conta.
import {esc} from './util.js';
import {porQueCaiu} from './caiu.js?v=1';

// rows do Script -> [{campanha, n, C}] das campanhas de produto que caíram
// prodDe(campanha) -> nome do produto, '' ou '-'; mercado(n) -> {ck, prc, ads}
export function lerQuedas(rows,prodDe,mercado=()=>({})){
  const by=new Map();
  for(const r of rows||[]){if(r.rel!=='camp'||!r.campanha||!r.dia)continue;(by.get(r.campanha)||by.set(r.campanha,[]).get(r.campanha)).push(r)}
  const out=[];
  for(const[camp,L]of by){
    const n=prodDe(camp);
    if(!n||n==='-')continue;
    const ult=L.reduce((a,r)=>String(r.dia)>String(a.dia)?r:a);
    if(ult.estado&&ult.estado!=='ENABLED')continue;
    const linhas=L.map(r=>({dia:String(r.dia),custo:+r.custo||0,cliques:+r.cliques||0,impr:+r.imp||0,vendas:+r.conv||0}));
    let m={};try{m=mercado(n)||{}}catch(e){m={}}
    const C=porQueCaiu({linhas,mercado:m});
    if(C)out.push({campanha:camp,n,C});
  }
  // a que mais vendia primeiro
  return out.sort((a,b)=>b.C.base.vendas-a.C.base.vendas).slice(0,3);
}

const num=v=>(Math.round(v*10)/10).toLocaleString('pt-BR',{maximumFractionDigits:1});
const dm=d=>d?`${String(d).slice(8,10)}/${String(d).slice(5,7)}`:'';
const ONDE={aparece:'o anúncio parou de aparecer',cpc:'o clique ficou mais caro',ctr:'menos gente clica no anúncio',venda:'a venda some depois do clique','?':'os números do Google mudaram pouco'};
const ic={olha:'🔎',cedo:'⏳','?':'❔'};
// o texto do Piloto fala do passo 2 e do bloco dele; aqui o assinante está no painel
const aqui=t=>String(t).replace('testa a ponte no passo 2','testa a ponte no Piloto do produto');

function linha(Q){
  const C=Q.C,B=C.base,R=C.rec;
  const topo=C.soOntem?'Pode ser só atraso: a queda está só no último dia.':`Onde mais mudou: ${ONDE[C.onde]||ONDE['?']}.`;
  return`<li><span>📉 Na campanha <b>${esc(Q.campanha)}</b>, as vendas caíram: ${num(R.vendas)} por dia de ${esc(dm(R.de))} a ${esc(dm(R.ate))}, contra ${num(B.vendas)} nos ${B.dias} dias antes. ${esc(topo)}</span>
   <ul>${C.itens.map(x=>`<li>${ic[x.s]||'•'} ${esc(aqui(x.t))}</li>`).join('')}</ul>
   <p class="kcsv"><button type="button" class="kbtn" data-p="${esc(Q.n)}">Ver o produto</button></p></li>`;
}

export function quedasH(Q,{ex=false}={}){
  if(!Q||!Q.length)return'';
  const tit=Q.length===1?'Um produto que vendia caiu':`${Q.length} produtos que vendiam caíram`;
  return`<div class="ggeob gcaiu"><p class="gctit"><b>${esc(tit)}</b></p><ul>${Q.map(linha).join('')}</ul>
  <p class="cnote">Dos números por dia que o script manda da tua conta${ex?' (aqui é um exemplo)':''}: os 3 últimos dias contra os dias antes deles. Mexe numa coisa por vez e espera uns 3 dias pra ver o efeito. O aviso some quando as vendas voltam. Só avisa, não muda nada na conta.</p></div>`;
}

// demo: uma campanha no Reino Unido do segundo produto que vendia bem e caiu nos 3 últimos dias, com o clique mais caro
export function demoQuedas(nomes,hoje=new Date()){
  const b=(nomes||[])[1];
  if(!b)return[];
  const em=hoje.toISOString(),d=i=>new Date(hoje.getTime()-i*864e5).toISOString().slice(0,10);
  const camp=`${b} · UK`,R=[];
  for(let i=10;i>=1;i--){const rec=i<=3,cli=rec?20:22,custo=rec?cli*1.35:cli*.82,conv=rec?(i===2?1:0):(i%2?1:2);
    R.push({rel:'camp',dia:d(i),campanha:camp,txt:'campanha',corresp:'',cliques:cli,custo:Math.round(custo*100)/100,conv,imp:cli*12,moeda:'USD',em,estado:'ENABLED',orc:40,parc:.6,perd_orc:.05,perd_rank:.35})}
  return R;
}
