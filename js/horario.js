// Horário que só gasta (Script v18, supabase/gestor_horario.sql): o script manda na chamada leve, por campanha ativa
// e faixa do dia (madrugada 0h-6h, manhã 6h-12h, tarde 12h-18h, noite 18h-24h, no fuso da conta do Google Ads), o
// custo, os cliques e as vendas dos últimos 30 dias, e se a campanha já tem programação de anúncios. A função guarda
// na gestor_dias como rel 'hor' (txt = faixa, corresp = 'agenda' quando já tem programação).
// A faixa da conta avisa quando uma faixa gastou sem nenhuma venda e o resto do dia vendeu 3+ vezes, só quando, no
// ritmo de venda do resto do dia, essa faixa já devia ter dado umas 2,3 vendas ou mais (chance de ser azar de 10% ou
// menos, Poisson: e^-esperado). Com o Piloto que aplica, o botão vira ação tipo desfazer com o item sem_madrugada,
// sem_manha, sem_tarde ou sem_noite e o Script v18 põe na campanha uma programação de anúncios com as outras faixas,
// todos os dias. Campanha que já tem programação fica só com o passo a passo (o script não mexe numa agenda que já
// existe). Nunca tira a última faixa que vende.
// Fonte: support.google.com/google-ads/answer/2404244 (programação de anúncios, no fuso da conta).
// Ligado com config horAuto.
import {esc} from './util.js';

export const FAIXAS={MAD:{nome:'madrugada',de:0,ate:6,item:'sem_madrugada'},MAN:{nome:'manhã',de:6,ate:12,item:'sem_manha'},TAR:{nome:'tarde',de:12,ate:18,item:'sem_tarde'},NOI:{nome:'noite',de:18,ate:24,item:'sem_noite'}};
export const ITENS_HOR=Object.values(FAIXAS).map(f=>f.item);
const MIN_CLIQUES=20,MIN_PARTE=0.1,MIN_VENDAS=3,MIN_ESPERADO=2.3;
// linhas 'hor' -> um aviso por campanha (a faixa que mais gastou sem vender, se passar na régua)
export function lerHorarios(rows){
  const M=new Map();
  for(const r of rows||[]){
    if(r.rel!=='hor'||!FAIXAS[r.txt])continue;
    const k=String(r.campanha||'');if(!k)continue;
    const a=M.get(k)||{campanha:k,moeda:r.moeda||'USD',agenda:false,fx:{}};
    if(r.corresp==='agenda')a.agenda=true;
    a.fx[r.txt]={custo:+r.custo||0,cliques:+r.cliques||0,conv:+r.conv||0};
    M.set(k,a);
  }
  const R=[];
  for(const a of M.values()){
    const L=Object.entries(a.fx),tot=L.reduce((s,[,v])=>s+v.custo,0);
    const cand=[];
    for(const[f,v]of L){
      if(v.conv>0||v.cliques<MIN_CLIQUES||v.custo<tot*MIN_PARTE)continue;
      const outros=L.filter(([k])=>k!==f),vendas=outros.reduce((s,[,o])=>s+o.conv,0),cliques=outros.reduce((s,[,o])=>s+o.cliques,0);
      if(vendas<MIN_VENDAS||cliques<=0)continue;
      const esperado=v.cliques*vendas/cliques;
      if(esperado<MIN_ESPERADO)continue;
      cand.push({campanha:a.campanha,moeda:a.moeda,agenda:a.agenda,fx:f,custo:v.custo,cliques:v.cliques,pct:tot>0?v.custo/tot:0,vendas,esperado,azar:Math.exp(-esperado),fica:L.map(([k])=>k).filter(k=>k!==f)});
    }
    if(cand.length)R.push(cand.sort((x,y)=>y.custo-x.custo)[0]);
  }
  return R.sort((x,y)=>y.custo-x.custo);
}
const din=(v,m)=>{try{return new Intl.NumberFormat('pt-BR',{style:'currency',currency:m||'USD',maximumFractionDigits:2}).format(v)}catch(e){return`${m} ${(+v).toFixed(2)}`}};
const n1=x=>String(Math.round(x*10)/10).replace('.',',');
const hh=h=>`${h}h`;
// horas que ficam (todos os dias), em faixas seguidas: "das 6h às 24h" / "das 0h às 6h e das 12h às 24h"
export function horasQueFicam(fx){
  const F=FAIXAS[fx];if(!F)return[];
  const R=[];let a=null;
  for(let h=0;h<=24;h++){
    const fica=h<24&&!(h>=F.de&&h<F.ate);
    if(fica&&a===null)a=h;
    if(!fica&&a!==null){R.push([a,h]);a=null}
  }
  return R;
}
const faixasTxt=fx=>horasQueFicam(fx).map(([a,b])=>`das ${hh(a)} às ${hh(b)}`).join(' e ');
const nomeFx=fx=>`${FAIXAS[fx].nome} (${hh(FAIXAS[fx].de)} às ${hh(FAIXAS[fx].ate)})`;
// linha pra gestor_acoes (tipo desfazer, item sem_*: o Script v18 põe a programação sem essa faixa)
export function acaoHorario(g){
  if(!g||!g.campanha||!FAIXAS[g.fx]||g.agenda)return null;
  return{produto:String(g.campanha).slice(0,120),tipo:'desfazer',campanhas:[String(g.campanha).slice(0,200)],itens:[FAIXAS[g.fx].item],texto:`Mostrar o anúncio só ${faixasTxt(g.fx)}, todos os dias, sem a ${FAIXAS[g.fx].nome}, na campanha "${g.campanha}".`.slice(0,300)};
}
export function horarioVivo(acoes,campanha,item,ag=Date.now()){
  return(acoes||[]).filter(a=>a.tipo==='desfazer'&&Array.isArray(a.itens)&&a.itens.includes(item)&&Array.isArray(a.campanhas)&&a.campanhas[0]===campanha&&(a.estado==='aprovada'||a.estado==='enviada'||((a.estado==='aplicada'||a.estado==='falhou')&&ag-Date.parse(a.aplicado_em||a.criado_em||0)<3*864e5)))
    .reduce((a,b)=>!a||b.id>a.id?b:a,null);
}
function botaoH(g,i,{aplica,podeAplicar,acoes,est}){
  const F=FAIXAS[g.fx];
  if(g.agenda)return`<p class="cnote">A campanha já tem programação de anúncios, então o ZenSpy não mexe nela. No Google Ads, abre a campanha → <b>Programação de anúncios</b> e tira a ${esc(nomeFx(g.fx))} de todos os dias.</p>`;
  if(!aplica)return`<p class="cnote">No Google Ads, abre a campanha → <b>Programação de anúncios</b>, adiciona <b>Todos os dias</b> ${esc(faixasTxt(g.fx))} e salva.</p>`;
  const A=horarioVivo(acoes,g.campanha,F.item);
  if(A&&(A.estado==='aprovada'||A.estado==='enviada'))return est?est(A):'';
  const feito=A&&est?est(A):'';
  return`${feito}<p class="kcsv gcbt"><button type="button" class="kbtn on" data-hr1="${i}">🕒 Tirar a ${esc(F.nome)}</button></p><div class="gcconf" data-hrc="${i}" hidden><p><b>O ZenSpy vai fazer na tua conta:</b> pôr na campanha <b>${esc(g.campanha)}</b> uma programação de anúncios que mostra o anúncio todos os dias ${esc(faixasTxt(g.fx))}, no fuso da tua conta. A ${esc(F.nome)} sai.</p>${podeAplicar?'':`<p class="cnote">O script que está na tua conta ainda não faz isso. Troca pelo script novo: o botão gera e copia, aí no Google Ads abre <b>Scripts</b>, edita o do ZenSpy, apaga tudo, cola e salva.</p>`}<p class="cnote">Não mexe em orçamento, lance nem palavras. Entra na próxima execução do script e dá pra cancelar até lá. Pra voltar, apaga a programação em Programação de anúncios.</p><p class="kcsv">${podeAplicar?'':`<button type="button" class="kbtn" data-agera>🔑 Gerar e copiar o script novo</button> `}<button type="button" class="kbtn on" data-hrk="${i}">Confirmar</button> <button type="button" class="kbtn" data-hrn>agora não</button></p></div>`;
}
export function horarioH(G,{ex=false,aplica=false,podeAplicar=false,acoes=[],est=null}={}){
  if(!G||!G.length)return'';
  const li=G.slice(0,5).map((g,i)=>{
    const az=Math.max(1,Math.round(g.azar*100));
    return`<li class="ggeo g"><span>🕒 Na campanha <b>${esc(g.campanha)}</b>, a <b>${esc(nomeFx(g.fx))}</b> gastou ${esc(din(g.custo,g.moeda))} (${Math.round(g.pct*100)}% do gasto, ${g.cliques} ${g.cliques===1?'clique':'cliques'}) em 30 dias sem nenhuma venda. O resto do dia trouxe ${esc(n1(g.vendas))} ${g.vendas===1?'venda':'vendas'}: nesse ritmo, essa faixa já devia ter dado umas ${esc(n1(g.esperado))}. A chance de ser azar é de uns ${az}%.</span>${botaoH(g,i,{aplica,podeAplicar,acoes,est})}</li>`;
  }).join('');
  return`<div class="ggeob"><p class="gctit"><b>Horário que só gasta</b></p><ul>${li}</ul>
  <p class="cnote">Do relatório por hora da tua conta${ex?' (aqui é um exemplo)':''}, no fuso da conta do Google Ads. Quem procura review de madrugada ou no meio do expediente nem sempre compra; com 30 dias sem venda numa faixa e vendas no resto do dia, tirar essa faixa guarda verba pras horas que vendem. Se a página ou o lance mudou nesses dias, espera mais antes de decidir.</p></div>`;
}
// demo: 2º produto, madrugada sem venda e o resto do dia vendendo
export function demoHorarios(nomes,em=new Date().toISOString()){
  const[,b]=nomes||[],R=[],dia=em.slice(0,10);
  if(!b)return R;
  const L=(txt,custo,cliques,conv)=>R.push({rel:'hor',dia,campanha:`${b} · Search`,txt,corresp:'',cliques,custo,conv,imp:0,moeda:'USD',em});
  L('MAD',52.8,61,0);L('MAN',71.4,52,2);L('TAR',88.1,63,3);L('NOI',64.9,45,2);
  return R;
}
