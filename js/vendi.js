// Vendi, e agora?: o assinante marca no produto que vendeu e o ZenSpy diz o próximo passo daquele produto, com a
// conta da comissão feita: se a venda chegou no Google, se segura, mantém, acerta ou escala, quanto sobe, quando
// trocar o lance, quando levar pro próximo país e o que vigiar enquanto escala.
// A régua é a mesma do Piloto e da ordem do dia (meta = 60% da comissão, uma venda só pode ser sorte, sobe até
// 20% a cada 3 dias). É sinal pra decidir, não garantia de venda.
// Os números vêm do que o assinante digita (gasto e vendas do produto até agora) ou, com a conta ligada pelo
// script, dos 14 dias que o script mandou. Fica salvo neste navegador (zs_vendi).
import {S,ALVOS} from './state.js';
import {$,esc,fmt,usd,load,save,emPais} from './util.js';
import {CPA_PCT} from './plano.js?v=41';
import {horaLance,proximoPais,paisDaCampanha,LANCES,CONTA_NOVA} from './gestor.js?v=37';
import {lucroPaisTxt} from './lancereal.js?v=5';
import {sazonPaisTxt} from './proxmes.js?v=1';

const K='zs_vendi';
const us=v=>'US$ '+(v>=100||Math.abs(v-Math.round(v))<.005?fmt(v):usd(v));
const num=v=>{const x=+String(v??'').replace(',','.');return Number.isFinite(x)&&x>=0?x:0};
const dados=()=>{const D=load(K,{});return D&&typeof D==='object'&&!Array.isArray(D)?D:{}};
export const vendiDe=n=>dados()[n]||{};
function guardar(n,v){const D=dados();if(v&&Object.values(v).some(x=>x!==''&&x!=null&&x!==0))D[n]=v;else delete D[n];save(K,D)}

// comissão do produto: a que o assinante pôs no Piloto, senão a da rede; tira o reembolso que ele marcou lá
export function comissaoDe(n){
  const P=load('zs_piloto',{}),g=(P&&P[n])||{},m=S.meta[n]||{};
  const bruta=num(g.com)||num(m.payout),re=Math.min(90,num(g.reemb));
  return{com:bruta*(1-re/100),bruta,reemb:re};
}

// soma dos 14 dias que o script mandou, só das campanhas do produto
export function daConta(rows,camps){
  const R=(rows||[]).filter(r=>camps.includes(r.campanha));
  const base=R.some(r=>r.rel==='camp')?'camp':'kw';
  const L=R.filter(r=>r.rel===base);
  if(!L.length)return null;
  return{custo:L.reduce((a,r)=>a+(+r.custo||0),0),vendas:Math.round(L.reduce((a,r)=>a+(+r.conv||0),0))};
}

// o próximo passo. go: a venda apareceu na coluna Conversões do Google Ads ('s', 'n' ou '' = não sei);
// lance: tipo do lance (LANCES) e alvo (meta do CPA desejado, se tiver); idade: dias da conta do Google Ads
export function vendiAgora({n='',com=0,custo=0,vendas=0,go='',lance='',alvo=0,cc='US',idade=null,auto=false}={}){
  if(!(com>0))return{falta:'com'};
  if(!(vendas>=1))return{falta:'vendas'};
  const meta=com*CPA_PCT,cpa=custo/vendas,lucro=vendas*com-custo;
  const conta=`Comissão de ${us(com)}, meta de ${us(meta)} por venda. Até agora: ${us(custo)} gastos, ${fmt(vendas)} ${vendas===1?'venda':'vendas'}${custo>0?`, ${us(cpa)} por venda`:''}, ${lucro>=0?`lucro de ${us(lucro)}`:`prejuízo de ${us(-lucro)}`}.`;
  const passos=[];
  if(go==='n')passos.push({t:'Primeiro: faz essa venda aparecer no Google Ads',p:`Sem a venda na coluna Conversões, o Google não sabe que essa busca vende e não aprende a trazer mais gente igual. ${auto?'Com a conta ligada pelo script, liga as vendas que voltam sozinhas (postback da rede) no painel da conta.':'Sobe o relatório da rede na Ponte de conversões, no kit do produto, ou liga a conta pelo script pra elas voltarem sozinhas.'} Até ela aparecer, não troca o lance.`});
  else if(go!=='s')passos.push({t:'Confere se a venda chegou no Google Ads',p:'Em Campanhas, a coluna Conversões tem que mostrar essa venda (pode levar até 1 dia). Se não aparecer, marca "não" aqui embaixo que o ZenSpy diz como ligar.'});
  let c,tit,p;
  if(custo>0&&cpa>com){
    if(custo>=3*meta&&cpa>=1.5*com){c='p';tit='Vendeu, mas cada venda dá prejuízo';p=`Cada venda saiu por ${us(cpa)}, bem mais que a comissão de ${us(com)}. Não sobe o orçamento: abre o Piloto, corta as palavras que gastam sem vender e põe as negativas. Se o custo por venda não cair abaixo de ${us(com)} na próxima semana, pausa e passa pro próximo produto.`}
    else{c='r';tit='Vendeu, mas acima da comissão: ainda não escala';p=`Cada venda saiu por ${us(cpa)}, acima da comissão de ${us(com)}. Subir o orçamento agora só aumenta o prejuízo. Primeiro acerta: negativas dos termos que não vendem e lance 15 a 20% mais baixo nas palavras caras. Escala quando o custo por venda ficar abaixo de ${us(com)}.`}
  }else if(custo>0&&cpa>meta){c='m';tit='Lucra, mas ainda não escala';p=`Cada venda saiu por ${us(cpa)}: dá lucro, mas acima da meta de ${us(meta)}. Deixa rodar uns 3 dias sem mexer, pro lance aprender. Escala quando o custo por venda ficar abaixo de ${us(meta)}.`}
  else if(vendas===1){c='m';tit='Primeira venda dentro da meta: segura 3 dias';p=`Uma venda${custo>0?` por ${us(cpa)}`:''}, dentro da meta de ${us(meta)}. Uma venda só pode ser sorte: não mexe no orçamento, no lance nem na página por uns 3 dias e espera a segunda. Vindo a segunda dentro da meta, sobe o orçamento.`}
  else{const nova=idade!=null&&idade<CONTA_NOVA;c='e';tit='Pode escalar';p=`${fmt(vendas)} vendas${custo>0?` a ${us(cpa)} cada`:''}, dentro da meta de ${us(meta)}. Sobe o orçamento em até ${nova?'10%':'20%'} e espera uns 3 dias antes do próximo aumento${nova?': a conta é nova e mudar o gasto de uma vez costuma chamar revisão':''}. ${auto?'Ou liga o acelerador no painel da conta e o script faz esses aumentos sozinho, só enquanto vender dentro da meta.':'Antes de subir, liga a trava de prejuízo no Piloto.'}`}
  passos.push({t:tit,p,c,escalar:c==='e'});
  if(go!=='n'&&lance&&c!=='p'){const HL=horaLance({tipo:lance,alvo,tot:{custo,vendas},com});if(HL)passos.push({t:'O lance',p:HL.txt,c:HL.c})}
  let pais=null;
  if(c==='e'){
    pais=proximoPais(n,cc);
    if(pais)passos.push({t:`Depois, leva ${emPais(pais.cc)}`,p:`${emPais(pais.cc).replace(/^./,x=>x.toUpperCase())} tem ${fmt(pais.vol)} buscas por mês e ${fmt(pais.ads)} ${pais.ads===1?'anunciante':'anunciantes'} na última coleta. Leva quando os aumentos daqui pararem de trazer venda dentro da meta: a campanha sai pronta, traduzida, com o que vendeu aqui.${lucroPaisTxt(pais.lr)}${sazonPaisTxt(pais.z)}`,pais:pais.cc});
  }
  const pc=S.products[n]&&S.products[n].c&&S.products[n].c[cc];
  const vigiar=[
    'Reembolso: a venda só é tua depois do prazo de reembolso da rede. Se vier reembolso, tira 1 das vendas aqui e o próximo passo muda.',
    pc&&pc.ads!=null?`Concorrência: hoje são ${fmt(pc.ads)} ${pc.ads===1?'anunciante':'anunciantes'} ${emPais(cc)}. Se o produto aparecer com concorrência entrando, o clique tende a encarecer: confere o custo por venda antes de cada aumento.`:'Concorrência: se o produto aparecer com concorrência entrando, o clique tende a encarecer. Confere o custo por venda antes de cada aumento.',
    'Página do produtor: se o preço ou o checkout mudar, o aviso aparece no topo do produto. Confere o teu link de afiliado na hora.',
    'Uma mudança por vez: orçamento, lance ou página, nunca dois juntos, e uns 3 dias entre uma e outra.'
  ];
  return{c,conta,passos,vigiar,pais};
}

export function vendiH(R,{ex=false,st=''}={}){
  if(!R||R.falta)return`<p class="vdfalta">${R&&R.falta==='com'?'Põe a comissão por venda pra fazer a conta.':'Põe quantas vendas saíram até agora.'}</p>`;
  const li=x=>`<li class="${x.c||''}"><b>${esc(x.t)}</b><span>${esc(x.p)}</span>${x.escalar&&st!=='escalando'?`<span class="vdbt"><button type="button" class="kbtn" data-st="escalando">🚀 marcar como escalando</button></span>`:''}${x.pais?`<span class="vdbt"><button type="button" class="kbtn" data-vdpais="${esc(x.pais)}">🌍 montar a campanha ${esc(emPais(x.pais))}</button></span>`:''}</li>`;
  return`<ol class="vdpas">${R.passos.map(li).join('')}</ol><p class="cnote">🧮 ${esc(R.conta)}</p>
   <details class="vdvig"><summary><b>👀 O que vigiar</b> enquanto escala</summary><ul>${R.vigiar.map(v=>`<li>${esc(v)}</li>`).join('')}</ul></details>
   <p class="cnote">${ex?'Exemplo com números fictícios. ':''}Mesma régua do Piloto: é sinal pra decidir, não garantia de venda.</p>`;
}

const CSS='.vdbox{margin-top:12px;border:1px solid var(--teal);border-radius:12px;padding:10px 12px;background:rgba(0,229,200,.05)}.vdbox h5{margin:0 0 6px;font-size:15px}'
  +'.vdbox .vdin{display:flex;flex-wrap:wrap;gap:8px 12px;margin:6px 0 8px}.vdbox .vdin label{display:flex;flex-direction:column;gap:3px;font-size:12px;color:var(--mute)}.vdbox .vdin input,.vdbox .vdin select{font:inherit;font-size:14px;min-height:36px;width:9.5em;max-width:100%}.vdbox .vdin select{width:auto}'
  +'.vdpas{margin:6px 0;padding-left:20px;display:grid;gap:8px;font-size:14px;line-height:1.45}.vdpas b{display:block}.vdpas li.e b{color:var(--teal)}.vdpas li.r b{color:#ffb347}.vdpas li.p b{color:#ff8a8a}.vdbt{display:block;margin-top:4px}'
  +'html[data-tema=claro] .vdpas li.e b{color:#0b7d72}html[data-tema=claro] .vdpas li.r b{color:#8a4b00}html[data-tema=claro] .vdpas li.p b{color:#b00020}'
  +'.vdvig summary{cursor:pointer}.vdvig ul{margin:6px 0;padding-left:18px;display:grid;gap:5px;font-size:13px}.vdfalta{font-size:13px;color:var(--mute)}';
function css(){if(document.getElementById('vdcss'))return;const s=document.createElement('style');s.id='vdcss';s.textContent=CSS;document.head.appendChild(s)}

// demo: números de exemplo, pra mostrar a resposta sem ninguém digitar
const EX={g:'120',v:'2',go:'s',l:'cliques'};
let daContaN={};
const stDe=n=>(S.testes&&S.testes[n]&&S.testes[n].st)||'';   // produto -> {custo, vendas} vindo do script (preenchido quando a conta carrega)

function valores(n){
  const v=vendiDe(n),cn=daContaN[n];
  if(S.demo&&!Object.keys(v).length)return{...EX,ex:true};
  return{g:v.g??(cn?String(Math.round(cn.custo)):''),v:v.v??(cn?String(cn.vendas):''),go:v.go||'',l:v.l||'',a:v.a||'',c:v.c||'',conta:!!cn&&v.g==null&&v.v==null};
}
function resultado(n){
  const V=valores(n),cm=comissaoDe(n),com=num(V.c)||cm.com,P=load('zs_piloto',{}),g=(P&&P[n])||{};
  const cc=ALVOS.includes(g.cc)?g.cc:paisDaCampanha(n);
  return{V,cm,R:vendiAgora({n,com,custo:num(V.g),vendas:Math.floor(num(V.v)),go:V.go,lance:V.l,alvo:num(V.a)||num((g.lance||{}).m),cc,auto:!!daContaN[n]||!!S.demo})};
}
export function vendiBox(n){
  css();
  const{V,cm,R}=resultado(n);
  const sel=(k,L)=>`<select data-vd="${k}">${L.map(([v,t])=>`<option value="${v}" ${v===V[k]?'selected':''}>${esc(t)}</option>`).join('')}</select>`;
  return`<div class="vdbox" id="tVendi"><h5>💰 Vendi, e agora?</h5>
   <p class="cnote">${V.conta?'Números dos 14 dias que o script mandou da tua conta. Dá pra trocar.':'Põe o que esse produto gastou e vendeu até agora, somando os dias do teste.'}</p>
   <div class="vdin"><label>Gastei (US$)<input type="number" inputmode="decimal" min="0" step="1" data-vd="g" value="${esc(V.g)}" placeholder="ex.: 120"></label>
    <label>Vendas<input type="number" inputmode="numeric" min="0" step="1" data-vd="v" value="${esc(V.v)}" placeholder="ex.: 1"></label>
    ${cm.com?'':`<label>Comissão por venda (US$)<input type="number" inputmode="decimal" min="0" step="1" data-vd="c" value="${esc(V.c)}" placeholder="ex.: 150"></label>`}
    <label>A venda apareceu no Google Ads?${sel('go',[['','não sei'],['s','sim, em Conversões'],['n','não']])}</label>
    <label>Lance da campanha${sel('l',LANCES)}</label></div>
   <div id="tVendiR" aria-live="polite">${vendiH(R,{ex:!!V.ex,st:stDe(n)})}</div></div>`;
}
// redesenha só a resposta, pra não perder o foco do campo
export function atualizarVendi(n,campo,valor){
  const v={...vendiDe(n)};
  if(S.demo&&!Object.keys(v).length)Object.assign(v,EX);
  const cn=daContaN[n];if(cn&&v.g==null&&v.v==null){v.g=String(Math.round(cn.custo));v.v=String(cn.vendas)}
  v[campo]=String(valor).slice(0,12);guardar(n,v);
  const r=$('tVendiR');if(r){const{R}=resultado(n);r.innerHTML=vendiH(R,{st:stDe(n)})}
}
// com a conta ligada, traz os números do script (só preenche o que o assinante ainda não digitou)
export async function contaParaVendi(n,redesenha){
  if(S.demo||daContaN[n])return;
  try{
    const A=await import('./contaauto.js?v=58');
    const M=await A.carregarConta();if(!M||!M.rows)return;
    const C=A.lerConta(M.rows,Object.keys(S.products||{}));
    const P=C.prods.find(p=>p.n===n);if(!P)return;
    const d=daConta(M.rows,P.camps);if(!d)return;
    daContaN[n]=d;const v=vendiDe(n);if(v.g==null&&v.v==null&&S.aberto===n&&redesenha)redesenha();
  }catch(e){}
}
