// Uma mudança por vez: o assinante anota no Piloto o que mexeu na campanha em cada dia (lance, palavra, anúncio,
// página…). O ZenSpy avisa quando ele mexeu em 2+ coisas no mesmo dia (aí não dá pra saber qual fez efeito),
// lembra de esperar 3 dias antes de mexer de novo e, com o relatório segmentado por dia, compara até 3 dias antes
// com até 3 dias depois de cada mudança. Dor do afiliado novo: muda tudo junto e não sabe o que funcionou
// (blackhatworld.com/posts/20852006). Fica salvo só no navegador, em zs_piloto[n].mud. É leitura, não garantia:
// o resultado de poucos dias também muda sozinho.
export const TIPOS={lance:'lance',palavra:'palavra nova ou pausada',negativa:'negativas',anuncio:'texto do anúncio',
  pagina:'página',orcamento:'orçamento',pais:'país ou local',outro:'outra coisa'};
const DIA=864e5,ISO=/^\d{4}-\d{2}-\d{2}$/;
const t=d=>Date.parse(d+'T00:00:00Z');
export const somaDias=(d,k)=>new Date(t(d)+k*DIA).toISOString().slice(0,10);
export const hojeIso=(agora=new Date())=>`${agora.getFullYear()}-${String(agora.getMonth()+1).padStart(2,'0')}-${String(agora.getDate()).padStart(2,'0')}`;
const dm=d=>`${d.slice(8,10)}/${d.slice(5,7)}`;
const lista=ks=>{const x=ks.map(k=>TIPOS[k]);return x.length<2?x.join(''):x.slice(0,-1).join(', ')+' e '+x[x.length-1]};

// [{dia,k:[tipos]}] limpo, sem repetir dia, do mais antigo pro mais novo, no máximo 30 dias anotados
export function limparMud(L){
  const M=new Map();
  for(const m of Array.isArray(L)?L:[]){
    if(!m||!ISO.test(m.dia)||!Number.isFinite(t(m.dia))||!Array.isArray(m.k))continue;
    const k=m.k.filter(x=>Object.hasOwn(TIPOS,x));if(!k.length)continue;
    M.set(m.dia,[...new Set([...(M.get(m.dia)||[]),...k])]);
  }
  return[...M].map(([dia,k])=>({dia,k:Object.keys(TIPOS).filter(x=>k.includes(x))})).sort((a,b)=>a.dia<b.dia?-1:1).slice(-30);
}
export const anotar=(L,dia,ks)=>limparMud([...limparMud(L),{dia,k:ks||[]}]);
export const tirar=(L,dia)=>limparMud(L).filter(m=>m.dia!==dia);

// linhas do relatório (com .dia) -> [{dia,custo,vendas,cliques}] em ordem; custo em dólar (cot)
export function diasDe(linhas,cot=1){
  const M=new Map();
  for(const r of linhas||[]){if(!r.dia)continue;const a=M.get(r.dia)||{dia:r.dia,custo:0,vendas:0,cliques:0};
    a.custo+=(+r.custo||0)/cot;a.vendas+=+r.vendas||0;a.cliques+=+r.cliques||0;M.set(r.dia,a)}
  return[...M.values()].sort((a,b)=>a.dia<b.dia?-1:1);
}

// até 3 dias antes (sem o dia da mudança) x o dia da mudança e os 2 seguintes; null sem um lado
export function efeito(m,dias){
  const ant=(dias||[]).filter(d=>d.dia<m.dia&&t(m.dia)-t(d.dia)<=3*DIA),dep=(dias||[]).filter(d=>d.dia>=m.dia&&t(d.dia)-t(m.dia)<3*DIA);
  if(!ant.length||!dep.length)return null;
  const r=A=>{const s=A.reduce((a,d)=>({custo:a.custo+d.custo,vendas:a.vendas+d.vendas,cliques:a.cliques+d.cliques}),{custo:0,vendas:0,cliques:0});
    return{dia:s.custo/A.length,cpc:s.cliques?s.custo/s.cliques:null,cpa:s.vendas?s.custo/s.vendas:null,vpd:s.vendas/A.length}};
  return{na:ant.length,nd:dep.length,a:r(ant),b:r(dep),fecha:somaDias(m.dia,2),completo:ant.length>=3&&dep.length>=3};
}

// juntas: dias com 2+ mudanças; recente: a última mudança cujo efeito ainda não fechou (dia >= hoje-2)
export function leitura(L,dias,hoje){
  const M=limparMud(L);
  const ult=M[M.length-1];
  return{M,juntas:M.filter(m=>m.k.length>1),recente:ult&&ult.dia<=hoje&&t(hoje)-t(ult.dia)<=2*DIA?{...ult,espera:somaDias(ult.dia,3)}:null,
    itens:M.slice(-5).reverse().map(m=>({m,ef:efeito(m,dias)}))};
}

// linha logo abaixo da ordem do dia (só quando a última mudança ainda não teve tempo de aparecer)
export function esperaH(R,esc,ordemC){
  const r=R&&R.recente;if(!r)return'';
  return`<p class="cnote pmudw">⏳ Você mexeu em ${esc(lista(r.k))} em ${dm(r.dia)}. O efeito aparece até ${dm(somaDias(r.dia,2))}: ${ordemC==='p'?'a ordem de hoje é parar o prejuízo, essa vale mesmo assim.':`até ${dm(r.espera)}, só mexe de novo se for pra parar prejuízo.`}</p>`;
}

const seta=(a,b,f,menor)=>{if(a==null&&b==null)return'';const sa=a==null?'—':f(a),sb=b==null?'—':f(b);
  const bom=a!=null&&b!=null&&a!==b?((b<a)===menor?' ✓':''):'';return`${sa} → ${sb}${bom}`};
export function mudH(R,{esc,us,ex=false,hoje}){
  const it=R.itens.map(({m,ef})=>{
    const base=`<b>${dm(m.dia)}</b> · ${esc(lista(m.k))}`;
    if(!ef)return`<li>${base}<small>${m.dia>=hoje?'sem dias depois no relatório ainda: sobe o relatório por dia nos próximos dias.':'o relatório não tem dias antes e depois dessa data (segmenta por Dia no Google Ads).'}</small></li>`;
    const p=[`gasto por dia ${seta(ef.a.dia,ef.b.dia,us,true)}`,ef.a.cpc!=null||ef.b.cpc!=null?`custo por clique ${seta(ef.a.cpc,ef.b.cpc,us,true)}`:'',
      `vendas por dia ${seta(ef.a.vpd,ef.b.vpd,v=>String(Math.round(v*10)/10).replace('.',','),false)}`,ef.a.cpa!=null||ef.b.cpa!=null?`custo por venda ${seta(ef.a.cpa,ef.b.cpa,us,true)}`:''].filter(Boolean);
    return`<li>${base}<small>${esc(p.join(' · '))} (${ef.na} ${ef.na===1?'dia':'dias'} antes x ${ef.nd} depois${ef.completo?'':`; fecha em ${dm(ef.fecha)}`})${m.k.length>1?'. Foram '+m.k.length+' mudanças juntas: o efeito é da soma delas.':''}</small>${ex?'':`<button type="button" class="kbtn pmudx" data-mtira="${esc(m.dia)}" aria-label="tirar a anotação de ${dm(m.dia)}">tirar</button>`}</li>`;
  }).join('');
  const jt=R.juntas.slice(-2).map(m=>`<p class="cnote pmudj">⚠ Em ${dm(m.dia)} você mexeu em ${esc(lista(m.k))} no mesmo dia. Se o resultado mudar, não dá pra saber qual delas fez efeito. Da próxima, uma coisa por vez e 3 dias de espera.</p>`).join('');
  const form=ex?'<p class="cnote">No exemplo, as mudanças são inventadas e não ficam salvas.</p>':
    `<div class="pmudf"><label>Dia <input type="date" id="pMudDia" value="${esc(hoje)}" max="${esc(hoje)}"></label>
      <div class="pmudk">${Object.entries(TIPOS).map(([k,v])=>`<label><input type="checkbox" data-mk="${k}"> ${esc(v)}</label>`).join('')}</div>
      <p class="kcsv"><button type="button" class="kbtn" id="pMudOk">anotar</button></p></div>`;
  return`<details class="pmud"${R.M.length||ex?' open':''}><summary>📝 Uma mudança por vez: o que você mexeu</summary>
   <p>Anota aqui o dia em que mexeu na campanha. O ZenSpy avisa quando foram várias coisas juntas e, com o relatório por dia, compara os dias antes e depois de cada mudança. Fica salvo só neste navegador.</p>
   ${jt}${it?`<ul class="pmudl">${it}</ul>`:''}${form}
   <p class="cnote">Poucos dias de anúncio sobem e descem sozinhos: a comparação é um sinal, não prova. ✓ marca o que melhorou.</p></details>`;
}
