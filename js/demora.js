// Quanto a venda demora: o Piloto lê Campanhas com Segmento → Conversões → Dias até a conversão (baixado em .csv) e
// diz em quantos dias depois do clique chegam metade e 9 de 10 das vendas. O Google conta a venda no dia do clique,
// então os últimos dias do relatório ainda vão crescer: é isso que diz quanto esperar antes de julgar ou pausar.
// Fonte: support.google.com/google-ads/answer/6239119 (o segmento divide só as colunas de conversão em até 19 faixas;
// o período precisa terminar 30+ dias atrás, ou mais se a janela de conversão for maior). Só lê o arquivo.
import {lerCsv,numero} from './conversoes.js?v=26';

const tira=s=>String(s||'').toLowerCase().replace(/^\uFEFF/,'').replace(/["']/g,'').replace(/\s+/g,' ').trim();
const RX={
  dias:/(days to conversion|dias até a conversão|dias ate a conversao|dias para a conversão|dias até conversão|dias para conversão)/,
  conv:/^(conversions|conversões|conv\.|all conv\.|todas as conv\.)$/,
};
// "<1 day" / "< 1 dia" / "less than 1 day" -> [0,0]; "3 days" -> [3,3]; "13-20 days" / "13 a 20 dias" -> [13,20];
// ">90 days" / "more than 90" -> [90,90]
export function faixa(v){
  const s=tira(v);if(!s||/^-+$/.test(s))return null;
  const ns=(s.match(/\d+/g)||[]).map(Number);if(!ns.length)return null;
  if(/^(<|less than|menos de)/.test(s))return[0,0];
  if(/^(>|more than|mais de)/.test(s))return[ns[0],ns[0]];
  return ns.length>1?[ns[0],ns[1]]:[ns[0],ns[0]];
}
// -> {demora:true, faixas:[{ini,fim,vendas}], total} ou {erro}
export function lerDemora(txt){
  const L0=String(txt||'').split(/\r?\n/);
  let h=-1;
  for(let i=0;i<Math.min(10,L0.length);i++){const t=(lerCsv(L0[i])[0]||[]).map(tira);if(t.some(x=>RX.dias.test(x))&&t.some(x=>RX.conv.test(x))){h=i;break}}
  if(h<0)return{erro:'Não achei a coluna Dias até a conversão.'};
  const L=lerCsv(L0.slice(h).join('\n')),cab=L[0].map(tira);
  const cd=cab.findIndex(x=>RX.dias.test(x)),cc=cab.findIndex(x=>RX.conv.test(x));
  const M=new Map();
  for(const r of L.slice(1)){
    if(r.some(x=>/^total/i.test(String(x||'').trim())))continue;
    const f=faixa(r[cd]);if(!f)continue;
    const v=numero(r[cc]);if(!Number.isFinite(v)||v<=0)continue;
    const k=f.join('-');const a=M.get(k)||{ini:f[0],fim:f[1],vendas:0};a.vendas+=v;M.set(k,a);
  }
  const faixas=[...M.values()].sort((a,b)=>a.ini-b.ini);
  const total=faixas.reduce((s,x)=>s+x.vendas,0);
  if(!total)return{erro:'O relatório de dias até a conversão não tem venda no período.'};
  return{demora:true,faixas,total};
}

// dia em que a fração p das vendas já chegou (usa o fim da faixa: a leitura fica do lado de esperar mais)
const quando=(D,p)=>{let s=0;for(const x of D.faixas){s+=x.vendas;if(s>=D.total*p-1e-9)return x.fim}return D.faixas[D.faixas.length-1].fim};
export function leituraDemora(D,{pausar=false}={}){
  if(!D||!D.faixas)return null;
  const p50=quando(D,.5),p90=quando(D,.9);
  const mesmo=D.faixas.filter(x=>x.fim===0).reduce((s,x)=>s+x.vendas,0)/D.total;
  const tarde=D.faixas.filter(x=>x.ini>30).reduce((s,x)=>s+x.vendas,0);
  return{p50,p90,mesmo,tarde,total:D.total,pouco:D.total<10,pausar:pausar&&p90>=3};
}

const dTxt=d=>d===0?'no mesmo dia':d===1?'até 1 dia depois':`até ${d} dias depois`;
export function demoraH(R,{esc,fmt}){
  if(!R)return'';
  const F=[];
  F.push(`Metade das vendas chega <b>${dTxt(R.p50)}</b> do clique; 9 de 10 chegam <b>${dTxt(R.p90)}</b>.${R.mesmo>0?` ${Math.round(R.mesmo*100)}% vendem no mesmo dia.`:''}`);
  F.push(R.p90>=2
    ?`O Google conta a venda no dia do clique, então os últimos ${fmt(R.p90)} dias do relatório ainda vão ganhar venda. Antes de pausar uma palavra pelo que gastou nesses dias, espera ${fmt(R.p90)} ${R.p90===1?'dia':'dias'}.`
    :'A venda chega quase sempre no mesmo dia ou no seguinte: dá pra julgar o relatório de ontem sem esperar muito.');
  if(R.pausar)F.push(`A ordem de hoje é pausar. Confere se o gasto sem venda é de antes dos últimos ${fmt(R.p90)} dias: o que veio depois ainda pode vender.`);
  if(R.tarde)F.push(`${fmt(R.tarde)} ${R.tarde===1?'venda chegou':'vendas chegaram'} mais de 30 dias depois do clique: confere se a janela de conversão da ação está em 90 dias, senão o Google deixa de contar essas.`);
  if(R.pouco)F.push(`Com ${fmt(R.total)} ${R.total===1?'venda':'vendas'} a conta ainda é aproximada: volta com 10 ou mais.`);
  return`<div class="pdem"><p><b>⏱ Quanto a venda demora</b> <span class="pdem-n">${fmt(R.total)} ${R.total===1?'venda':'vendas'}</span></p><ul>${F.map(f=>`<li>${f}</li>`).join('')}</ul>
   <p class="cnote">Pro número sair inteiro, o período do relatório precisa terminar uns 30 dias atrás. Na ClickBank e nas redes que mandam a venda pela ponte, conta o tempo do clique até a compra.</p></div>`;
}
export const DEM_CSS='.pil .pdem{border:1px solid var(--line,#333);border-radius:12px;padding:8px 12px;margin:10px 0}.pil .pdem ul{margin:6px 0;padding-left:18px;display:grid;gap:6px;font-size:14px}.pil .pdem-n{font-size:12px;opacity:.8}';
