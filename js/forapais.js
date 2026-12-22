// Gente fora do país (Script v17, supabase/gestor_forapais.sql): o script lê na conta o relatório "Onde estavam as
// pessoas" (user_location_view, últimos 14 dias) e manda, por campanha ativa, quanto foi gasto com quem NÃO estava no
// local escolhido e o tipo de local da campanha (presença, ou presença ou interesse, que é o padrão do Google). A
// função guarda na gestor_dias como rel 'geo': txt 'fora' (só quem estava fora) e 'tudo' (a campanha toda), corresp =
// tipo de local. A faixa da conta mostra o dinheiro que foi pra fora do país; com o Piloto que aplica, o botão "📍 Só
// quem está no país" vira uma ação tipo desfazer com o item 'presenca' e o Script v17 troca a campanha pra Presença.
// Fonte: support.google.com/google-ads/answer/1722038 (opções de local: presença x presença ou interesse).
// Ligado com config geoAuto, depois do SQL e da função zenspy-gestor nova.
import {esc} from './util.js';

const PI='PRESENCE_OR_INTEREST',PR='PRESENCE';
const MIN_PCT=0.05,MIN_CLIQUES=3;   // abaixo disso é ruído: não mostra
// linhas 'geo' -> uma por campanha, só as que vale mostrar, a que mais gastou fora primeiro
export function lerForaPais(rows){
  const M=new Map();
  for(const r of rows||[]){
    if(r.rel!=='geo'||(r.txt!=='fora'&&r.txt!=='tudo'))continue;
    const k=String(r.campanha||'');if(!k)continue;
    const a=M.get(k)||{campanha:k,tipo:'',fora:{custo:0,cliques:0,conv:0},tudo:{custo:0,cliques:0,conv:0},moeda:r.moeda||'USD',dia:''};
    a[r.txt]={custo:+r.custo||0,cliques:+r.cliques||0,conv:+r.conv||0};
    a.tipo=String(r.corresp||a.tipo||'');if(String(r.dia||'')>a.dia)a.dia=String(r.dia||'');
    M.set(k,a);
  }
  return[...M.values()].map(a=>({...a,pct:a.tudo.custo>0?a.fora.custo/a.tudo.custo:0}))
    .filter(a=>a.fora.custo>0&&a.fora.cliques>=MIN_CLIQUES&&a.pct>=MIN_PCT)
    .sort((x,y)=>y.fora.custo-x.fora.custo);
}
const din=(v,m)=>{try{return new Intl.NumberFormat('pt-BR',{style:'currency',currency:m||'USD',maximumFractionDigits:2}).format(v)}catch(e){return`${m} ${(+v).toFixed(2)}`}};
const pc=v=>`${Math.round(v*100)}%`;
// linha pra gestor_acoes (tipo desfazer, item presenca: o Script v17 troca o local pra Presença)
export function acaoPresenca(g){
  if(!g||!g.campanha||g.tipo===PR)return null;
  return{produto:String(g.campanha).slice(0,120),tipo:'desfazer',campanhas:[String(g.campanha).slice(0,200)],itens:['presenca'],texto:`Mostrar o anúncio só pra quem está no país escolhido (local por presença) na campanha "${g.campanha}".`.slice(0,300)};
}
// ação 'presenca' ainda viva pra essa campanha
export function presencaViva(acoes,campanha,ag=Date.now()){
  return(acoes||[]).filter(a=>a.tipo==='desfazer'&&Array.isArray(a.itens)&&a.itens.includes('presenca')&&Array.isArray(a.campanhas)&&a.campanhas[0]===campanha&&(a.estado==='aprovada'||a.estado==='enviada'||((a.estado==='aplicada'||a.estado==='falhou')&&ag-Date.parse(a.aplicado_em||a.criado_em||0)<3*864e5)))
    .reduce((a,b)=>!a||b.id>a.id?b:a,null);
}
function botaoH(g,i,{aplica,podeAplicar,acoes,est}){
  if(g.tipo===PR)return'';
  if(!aplica)return`<p class="cnote">No Google Ads, abre a campanha → <b>Configurações → Locais → Opções de local</b> e marca <b>Presença: pessoas que estão ou costumam estar nos locais segmentados</b>.</p>`;
  const A=presencaViva(acoes,g.campanha);
  if(A&&(A.estado==='aprovada'||A.estado==='enviada'))return est?est(A):'';
  const feito=A&&est?est(A):'';
  return`${feito}<p class="kcsv gcbt"><button type="button" class="kbtn on" data-geo="${i}">📍 Só quem está no país</button></p><div class="gcconf" data-gconf="${i}" hidden><p><b>O ZenSpy vai fazer na tua conta:</b> trocar a opção de local da campanha <b>${esc(g.campanha)}</b> pra <b>Presença</b>, pra o anúncio aparecer só pra quem está ou costuma estar no país escolhido.</p>${podeAplicar?'':`<p class="cnote">O script que está na tua conta ainda não faz isso. Troca pelo script novo: o botão gera e copia, aí no Google Ads abre <b>Scripts</b>, edita o do ZenSpy, apaga tudo, cola e salva.</p>`}<p class="cnote">Não mexe em lance, orçamento nem palavras. Entra na próxima execução do script e dá pra cancelar até lá. Dá pra voltar em Configurações → Locais.</p><p class="kcsv">${podeAplicar?'':`<button type="button" class="kbtn" data-agera>🔑 Gerar e copiar o script novo</button> `}<button type="button" class="kbtn on" data-gok="${i}">Confirmar</button> <button type="button" class="kbtn" data-gnao>agora não</button></p></div>`;
}
// bloco da faixa da conta
export function foraPaisH(G,{ex=false,aplica=false,podeAplicar=false,acoes=[],est=null}={}){
  if(!G||!G.length)return'';
  const moedas=[...new Set(G.map(g=>g.moeda))],uma=moedas.length===1;
  const tot=uma?G.reduce((a,g)=>a+g.fora.custo,0):0;
  const tit=uma?`${din(tot,moedas[0])} foram pra gente fora do país nos últimos 14 dias`:`Parte do gasto foi pra gente fora do país nos últimos 14 dias`;
  const li=G.slice(0,5).map((g,i)=>{
    const v=g.fora.conv>0?` e trouxe ${String(Math.round(g.fora.conv*10)/10).replace('.',',')} ${g.fora.conv===1?'venda':'vendas'}`:', sem venda';
    const porque=g.tipo===PR?' A campanha já está em Presença: costuma ser quem acabou de sair do país ou está de passagem.':g.tipo===PI?' A campanha está em "Presença ou interesse", o padrão do Google: mostra o anúncio também pra quem só pesquisou sobre o país.':'';
    return`<li class="ggeo${g.fora.conv>0?'':' g'}"><span>🌍 Na campanha <b>${esc(g.campanha)}</b>, ${esc(din(g.fora.custo,g.moeda))} (${pc(g.pct)} do gasto, ${g.fora.cliques} ${g.fora.cliques===1?'clique':'cliques'}) foram pra quem estava fora do local escolhido${v}.${porque}</span>${botaoH(g,i,{aplica,podeAplicar,acoes,est})}</li>`;
  }).join('');
  const mais=G.length>5?`<p class="cnote">E mais ${G.length-5} ${G.length-5===1?'campanha':'campanhas'}.</p>`:'';
  return`<div class="ggeob"><p class="gctit"><b>${esc(tit)}</b></p><ul>${li}</ul>${mais}
  <p class="cnote">Do relatório "Onde estavam as pessoas" da tua conta${ex?' (aqui é um exemplo)':''}. Produto de afiliado costuma vender só no país da oferta: clique de fora quase sempre é gasto sem chance de comissão. No Google Ads, <b>Locais → Onde estavam as pessoas</b> mostra país por país.</p></div>`;
}
// demo: 1º produto em "presença ou interesse" com gasto de fora
export function demoForaPais(nomes,em=new Date().toISOString()){
  const[a]=nomes||[],R=[],dia=em.slice(0,10);
  if(!a)return R;
  const L=(txt,custo,cliques,conv)=>R.push({rel:'geo',dia,campanha:`${a} · US`,txt,corresp:PI,cliques,custo,conv,imp:0,moeda:'USD',em});
  L('fora',38.4,29,0);L('tudo',212.6,151,4);
  return R;
}
