// Aparelho que só gasta (Script v17, supabase/gestor_forapais.sql): o script manda na chamada leve, por campanha ativa
// e aparelho (celular, computador, tablet), o custo, os cliques e as vendas dos últimos 30 dias. A função guarda na
// gestor_dias como rel 'dev' (txt = aparelho). A faixa da conta avisa quando um aparelho gastou bem (30+ cliques ou
// 1/4 do gasto) sem nenhuma venda enquanto os outros da mesma campanha venderam 3+; com o Piloto que aplica, o botão
// vira ação tipo desfazer com o item sem_celular, sem_pc ou sem_tablet e o Script v17 põe o ajuste de lance -100%
// nesse aparelho (o lance inteligente também respeita o -100%). Nunca tira o último aparelho que vende.
// Fonte: support.google.com/google-ads/answer/2732132 (ajustes de lance por dispositivo; -100% exclui o aparelho).
// Ligado com config geoAuto, junto da gente fora do país.
import {esc} from './util.js';

const NOME={MOBILE:'celular',DESKTOP:'computador',TABLET:'tablet'};
const ITEM={MOBILE:'sem_celular',DESKTOP:'sem_pc',TABLET:'sem_tablet'};
export const ITENS_AP=Object.values(ITEM);
const MIN_CLIQUES=30,MIN_PARTE=0.25,MIN_VENDAS=3;
// linhas 'dev' -> um aviso por campanha (o aparelho que mais gastou sem vender)
export function lerAparelhos(rows){
  const M=new Map();
  for(const r of rows||[]){
    if(r.rel!=='dev'||!NOME[r.txt])continue;
    const k=String(r.campanha||'');if(!k)continue;
    const a=M.get(k)||{campanha:k,moeda:r.moeda||'USD',ap:{}};
    a.ap[r.txt]={custo:+r.custo||0,cliques:+r.cliques||0,conv:+r.conv||0};
    M.set(k,a);
  }
  const R=[];
  for(const a of M.values()){
    const L=Object.entries(a.ap),tot=L.reduce((s,[,v])=>s+v.custo,0);
    const ruins=L.filter(([,v])=>v.conv===0&&v.custo>0&&(v.cliques>=MIN_CLIQUES||v.custo>=tot*MIN_PARTE)).sort((x,y)=>y[1].custo-x[1].custo);
    if(!ruins.length)continue;
    const[d,v]=ruins[0],outros=L.filter(([k])=>k!==d),vendas=outros.reduce((s,[,o])=>s+o.conv,0);
    if(vendas<MIN_VENDAS||!outros.some(([,o])=>o.conv>0))continue;
    const bom=outros.slice().sort((x,y)=>y[1].conv-x[1].conv)[0];
    R.push({campanha:a.campanha,moeda:a.moeda,dev:d,custo:v.custo,cliques:v.cliques,pct:tot>0?v.custo/tot:0,vendas,bom:bom[0],bomVendas:bom[1].conv});
  }
  return R.sort((x,y)=>y.custo-x.custo);
}
const din=(v,m)=>{try{return new Intl.NumberFormat('pt-BR',{style:'currency',currency:m||'USD',maximumFractionDigits:2}).format(v)}catch(e){return`${m} ${(+v).toFixed(2)}`}};
const vd=n=>{const x=Math.round(n*10)/10;return`${String(x).replace('.',',')} ${x===1?'venda':'vendas'}`};
// linha pra gestor_acoes (tipo desfazer, item sem_*: o Script v17 põe -100% no aparelho)
export function acaoAparelho(g){
  if(!g||!g.campanha||!ITEM[g.dev])return null;
  return{produto:String(g.campanha).slice(0,120),tipo:'desfazer',campanhas:[String(g.campanha).slice(0,200)],itens:[ITEM[g.dev]],texto:`Parar de mostrar o anúncio no ${NOME[g.dev]} (ajuste de lance -100%) na campanha "${g.campanha}".`.slice(0,300)};
}
export function aparelhoVivo(acoes,campanha,item,ag=Date.now()){
  return(acoes||[]).filter(a=>a.tipo==='desfazer'&&Array.isArray(a.itens)&&a.itens.includes(item)&&Array.isArray(a.campanhas)&&a.campanhas[0]===campanha&&(a.estado==='aprovada'||a.estado==='enviada'||((a.estado==='aplicada'||a.estado==='falhou')&&ag-Date.parse(a.aplicado_em||a.criado_em||0)<3*864e5)))
    .reduce((a,b)=>!a||b.id>a.id?b:a,null);
}
function botaoH(g,i,{aplica,podeAplicar,acoes,est}){
  const nome=NOME[g.dev];
  if(!aplica)return`<p class="cnote">No Google Ads, abre a campanha → <b>Dispositivos</b>, toca no ajuste de lance do ${esc(nome)} e escolhe <b>Diminuir 100%</b>.</p>`;
  const A=aparelhoVivo(acoes,g.campanha,ITEM[g.dev]);
  if(A&&(A.estado==='aprovada'||A.estado==='enviada'))return est?est(A):'';
  const feito=A&&est?est(A):'';
  return`${feito}<p class="kcsv gcbt"><button type="button" class="kbtn on" data-ap1="${i}">📵 Tirar o ${esc(nome)}</button></p><div class="gcconf" data-apc="${i}" hidden><p><b>O ZenSpy vai fazer na tua conta:</b> pôr o ajuste de lance do <b>${esc(nome)}</b> em -100% na campanha <b>${esc(g.campanha)}</b>, pra o anúncio parar de aparecer nele. O ${esc(NOME[g.bom])} segue igual.</p>${podeAplicar?'':`<p class="cnote">O script que está na tua conta ainda não faz isso. Troca pelo script novo: o botão gera e copia, aí no Google Ads abre <b>Scripts</b>, edita o do ZenSpy, apaga tudo, cola e salva.</p>`}<p class="cnote">Não mexe em orçamento, palavras nem nos outros aparelhos. Entra na próxima execução do script e dá pra cancelar até lá. Dá pra voltar em Dispositivos.</p><p class="kcsv">${podeAplicar?'':`<button type="button" class="kbtn" data-agera>🔑 Gerar e copiar o script novo</button> `}<button type="button" class="kbtn on" data-apk="${i}">Confirmar</button> <button type="button" class="kbtn" data-apn>agora não</button></p></div>`;
}
export function aparelhoH(G,{ex=false,aplica=false,podeAplicar=false,acoes=[],est=null}={}){
  if(!G||!G.length)return'';
  const li=G.slice(0,5).map((g,i)=>`<li class="ggeo g"><span>📵 Na campanha <b>${esc(g.campanha)}</b>, o <b>${esc(NOME[g.dev])}</b> gastou ${esc(din(g.custo,g.moeda))} (${Math.round(g.pct*100)}% do gasto, ${g.cliques} ${g.cliques===1?'clique':'cliques'}) em 30 dias sem nenhuma venda. Os outros aparelhos trouxeram ${esc(vd(g.vendas))}, a maioria no ${esc(NOME[g.bom])}.</span>${botaoH(g,i,{aplica,podeAplicar,acoes,est})}</li>`).join('');
  return`<div class="ggeob"><p class="gctit"><b>Aparelho que só gasta</b></p><ul>${li}</ul>
  <p class="cnote">Do relatório de dispositivos da tua conta${ex?' (aqui é um exemplo)':''}. Página de review costuma vender mais num aparelho que no outro; com 30 dias sem venda num deles e vendas no resto, tirar esse aparelho guarda verba pro que vende. Se a página mudou nesses dias, espera mais antes de decidir.</p></div>`;
}
// demo: 1º produto, celular sem venda e computador vendendo
export function demoAparelhos(nomes,em=new Date().toISOString()){
  const[a]=nomes||[],R=[],dia=em.slice(0,10);
  if(!a)return R;
  const L=(txt,custo,cliques,conv)=>R.push({rel:'dev',dia,campanha:`${a} · US`,txt,corresp:'',cliques,custo,conv,imp:0,moeda:'USD',em});
  L('MOBILE',96.3,71,0);L('DESKTOP',148.9,88,5);L('TABLET',6.1,4,0);
  return R;
}
