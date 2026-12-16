// Quem mais aparece no leilão do produto (como a "parcela de impressões" e a "taxa de 1º lugar" que o Google mostra
// no Leilão da própria conta, mas olhando de fora, pra qualquer produto): das vezes que o robô olhou a busca do
// produto (cada coleta em cada país), em quantas cada site apareceu e em quantas ficou em 1º.
// É aproximação: o robô olha poucas vezes por semana, uma busca de cada; não é o número do Google.
import {chaveColeta} from './mudou.js?v=7';

// hist: [{pais,dominio,data,posicao?}]. Devolve null com menos de 3 olhadas ou menos de 2 sites;
// senão {tot, temPos, L:[{d,ap,pct,topo}]} ordenado por quem mais aparece (topo = vezes em 1º; null sem posição)
export function leilao(hist,max=5){
  const vez=new Map(),pos=new Map();let temPos=false;
  for(const r of hist||[]){
    const d=String(r.dominio||'').toLowerCase(),dt=String(r.data||''),cc=String(r.pais||'');
    if(!d||!cc||!/^\d{4}-\d{2}-\d{2}$/.test(dt))continue;
    const k=chaveColeta(dt)+'|'+cc;
    if(!vez.has(k))vez.set(k,new Set());vez.get(k).add(d);
    const p=+r.posicao;if(p>0){temPos=true;const kk=k+'|'+d;if(!pos.has(kk)||p<pos.get(kk))pos.set(kk,p)}
  }
  const tot=vez.size;if(tot<3)return null;
  const M=new Map();
  for(const[k,ds]of vez)for(const d of ds){const o=M.get(d)||{d,ap:0,topo:0};o.ap++;if(pos.get(k+'|'+d)===1)o.topo++;M.set(d,o)}
  if(M.size<2)return null;
  const L=[...M.values()].map(o=>({...o,pct:Math.round(o.ap/tot*100),topo:temPos?o.topo:null}))
    .sort((a,b)=>b.ap-a.ap||(b.topo||0)-(a.topo||0)||a.d.localeCompare(b.d)).slice(0,max);
  return{tot,temPos,L};
}

// leitura em uma frase pra quem vai entrar
export function leilaoLeitura(R){
  if(!R||!R.L.length)return'';
  const[a]=R.L;
  if(a.pct>=60)return`${a.d} aparece em ${a.pct}% das olhadas: dá pra entrar, mas espera disputar o topo com ele.`;
  if(R.L.every(x=>x.pct<40))return'Ninguém aparece sempre: o leilão está aberto, e quem aparecer com constância ganha espaço.';
  return'';
}
