// Meus números e a média da comunidade: na ficha, o cliente anota cliques, vendas e gasto do teste dele.
// Os números ficam na conta (tabela testes_numeros, SQL v25 no repositório do robô) e entram, sem dizer quem,
// na média de conversão da comunidade: só aparece com 3 ou mais clientes com 100+ cliques no produto.
// Sem a tabela, os números ficam só neste navegador e a média não aparece.
import {S} from './state.js';
import {$,esc,fmt,nf,load,save} from './util.js';

const MIN_CLI=3,MIN_CLIQ=100;
export const COM_TIT=`Soma dos números que clientes do ZenSpy informaram nesse produto, sem dizer quem. Só entra quem tem ${MIN_CLIQ}+ cliques e só aparece com ${MIN_CLI}+ clientes.`;
let nuvem=false,carregou=null,aberto=null,aoMudar=()=>{},h=null;
const K=()=>S.demo?'zs_numeros_demo':'zs_numeros';
let N=null;const meus=()=>{if(!N){N=load(K(),{});if(!N||typeof N!=='object'||Array.isArray(N))N={}}return N};

// estilo próprio (fica aqui pra não mexer no styles.css junto com outras mudanças em andamento)
if(typeof document!=='undefined'&&!document.getElementById('numcss')){
  const st=document.createElement('style');st.id='numcss';
  st.textContent='.nbox .nin{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:2px 0 10px}'
    +'.nbox .nin label{display:flex;flex-direction:column;gap:4px;font-size:12px;color:var(--mute)}'
    +'.nbox .nin input{font:inherit;font-size:14px;color:var(--ink);background:rgba(255,255,255,.05);border:1px solid var(--line);border-radius:8px;padding:7px 9px;min-width:0}'
    +'.nbox p{margin:6px 0 0;font-size:14px;line-height:1.45}.nbox .ncom{color:var(--ink)}.nbox .ncom b{color:var(--teal)}'
    +'.nbox .nerr{color:#ff8a8a}.nbox .nup{color:var(--teal)}.nbox .ndown{color:#ffb347}'
    +'.nbox .tadd{margin-top:8px}.cres.ccom{border-left:3px solid var(--teal)}'
    +'html[data-tema=claro] .nbox .nin input{background:#fff}html[data-tema=claro] .nbox .ndown{color:#8a4b00}';
  document.head.appendChild(st);
}

const num=v=>{const x=parseFloat(String(v??'').replace(',','.'));return Number.isFinite(x)&&x>0?x:0};
const pct=v=>nf(v,v<1?2:1)+'%';
const usd0=v=>'US$ '+(v<10?nf(v,2):fmt(v));

/* ---------- media da comunidade ---------- */
const DEMO={'Exemplo Gluco':{clientes:4,cliques:3900,vendas:31,gasto:2380},'Exemplo Vision':{clientes:3,cliques:1450,vendas:9,gasto:1130}};
export function comDe(n){
  if(S.demo)return DEMO[n]||null;
  const m=S.meta[n];return m&&S.convCom?S.convCom.get(m.id)||null:null;
}
// conversao, CPC e custo por venda da comunidade
export function medias(c){
  if(!c||!c.cliques)return null;
  return{conv:c.vendas/c.cliques*100,cpc:c.gasto/c.cliques,cpa:c.vendas?c.gasto/c.vendas:null,clientes:c.clientes,cliques:c.cliques};
}
export const convComunidade=n=>medias(comDe(n));

async function carregar(){
  if(S.demo||!S.sb)return;
  try{
    const{data,error}=await S.sb.rpc('conversao_da_comunidade');
    if(!error)S.convCom=new Map((data||[]).map(r=>[r.produto_id,{clientes:r.clientes|0,cliques:+r.cliques||0,vendas:+r.vendas||0,gasto:+r.gasto||0}]));
  }catch(e){}
  // os numeros do cliente na conta (sincroniza entre aparelhos; o mais novo vale)
  try{
    const{data,error}=await S.sb.from('testes_numeros').select('produto_id,cliques,vendas,gasto,em');
    if(error)return;   // sem a tabela (v25): fica so no navegador
    nuvem=true;
    const porId=new Map(Object.entries(S.meta).map(([n,m])=>[m.id,n])),L=meus(),pra=[];const vistos=new Set();
    for(const r of data||[]){
      const n=porId.get(r.produto_id);if(!n)continue;vistos.add(n);
      const ts=Date.parse(r.em)||0,l=L[n];
      if(!l||(l.ts||0)<ts){if(!r.cliques&&!r.vendas&&!+r.gasto)delete L[n];else L[n]={cl:r.cliques|0,vd:r.vendas|0,gs:+r.gasto||0,ts}}
      else if((l.ts||0)>ts)pra.push(n);
    }
    for(const n of Object.keys(L))if(!vistos.has(n))pra.push(n);
    save(K(),L);subir(pra);
  }catch(e){}
}
export function carregarNumeros(){
  if(!carregou)carregou=carregar().then(()=>{if(S.aberto)renderNumeros(S.aberto);aoMudar()});
  return carregou;
}
async function subir(nomes){
  if(!nuvem||!S.sb||S.demo)return;
  const L=meus();
  const rows=nomes.filter(n=>S.meta[n]&&S.meta[n].id).map(n=>{const t=L[n]||{};return{produto_id:S.meta[n].id,cliques:t.cl|0,vendas:t.vd|0,gasto:Math.round((t.gs||0)*100)/100,em:new Date(t.ts||Date.now()).toISOString()}});
  if(!rows.length)return;
  try{await S.sb.from('testes_numeros').upsert(rows,{onConflict:'email,produto_id'})}catch(e){}
}

/* ---------- textos ---------- */
function linhaMeu(t,cm){
  if(!t||!t.cl)return'Põe os números do teu teste (do Google Ads) pra ver a tua conversão e o teu custo por venda.';
  if(t.vd>t.cl)return'<span class="nerr">Vendas não pode passar de cliques: confere os números.</span>';
  const cv=t.vd/t.cl*100,cpc=t.gs?t.gs/t.cl:null,cpa=t.gs&&t.vd?t.gs/t.vd:null;
  let s=t.vd?`Tua conversão: <b>${pct(cv)}</b> (${fmt(t.vd)} ${t.vd===1?'venda':'vendas'} em ${fmt(t.cl)} cliques)`:`Nenhuma venda em ${fmt(t.cl)} cliques ainda`;
  if(cpc)s+=` · CPC US$ ${nf(cpc,2)}`;if(cpa)s+=` · custo por venda ${usd0(cpa)}`;
  if(cm&&t.cl>=MIN_CLIQ){
    if(!t.vd){const esp=t.cl*cm.conv/100;if(esp>=1)s+=`. Na conversão média da comunidade, esse volume daria ~${nf(esp,esp<10?1:0)} vendas: confere página, país e lance antes de escalar.`}
    else{const d=(cv/cm.conv-1)*100;if(Math.abs(d)>=10)s+=`. <span class="${d>0?'nup':'ndown'}">Tua conversão está ${fmt(Math.abs(d))}% ${d>0?'acima':'abaixo'} da média da comunidade.</span>`;else s+='. Tua conversão está na média da comunidade.'}
  }else if(cm&&t.cl<MIN_CLIQ)s+=`. Com menos de ${MIN_CLIQ} cliques, ainda é cedo pra comparar.`;
  return s;
}
function linhaCom(cm){
  if(!cm)return`👥 A média da comunidade aparece quando ${MIN_CLI} ou mais clientes informarem os números desse produto (com ${MIN_CLIQ}+ cliques cada).`;
  return`👥 Média da comunidade: conversão <b>${pct(cm.conv)}</b> · CPC US$ ${nf(cm.cpc,2)}${cm.cpa?` · custo por venda ${usd0(cm.cpa)}`:''} <small>(${fmt(cm.clientes)} clientes, ${fmt(cm.cliques)} cliques)</small>`;
}

/* ---------- caixa na ficha ---------- */
function caixa(){
  let box=$('dNum');if(box)return box;
  const ref=$('dTeste');if(!ref)return null;
  box=document.createElement('div');box.id='dNum';ref.after(box);
  box.addEventListener('click',e=>{if(e.target.closest('[data-nabre]')&&S.aberto){aberto=S.aberto;renderNumeros(S.aberto);const i=box.querySelector('input');if(i)i.focus()}});
  box.addEventListener('input',e=>{
    const k=e.target.dataset.nk,n=S.aberto;if(!k||!n)return;
    const L=meus(),t=L[n]?{...L[n]}:{cl:0,vd:0,gs:0};
    t[k]=k==='gs'?Math.min(num(e.target.value),1e7):Math.min(Math.floor(num(e.target.value)),1e7);
    t.ts=Date.now();
    const cm=convComunidade(n);
    $('nMeu').innerHTML=linhaMeu(t,cm);
    if(t.vd>t.cl)return;   // nao guarda numero impossivel
    if(!t.cl&&!t.vd&&!t.gs)delete L[n];else L[n]=t;
    save(K(),L);aoMudar();
    clearTimeout(h);h=setTimeout(()=>subir([n]),700);
  });
  return box;
}
export function renderNumeros(n){
  const box=caixa();if(!box)return;
  if(!S.demo&&S.sb)carregarNumeros();
  const t=meus()[n],cm=convComunidade(n),cheio=!!(t&&(t.cl||t.vd||t.gs))||aberto===n;
  const onde=S.demo?'fica salvo só neste navegador':nuvem?'fica salvo na tua conta':'fica salvo só neste navegador';
  const v=x=>x?esc(String(x)):'';
  box.innerHTML=`<div class="tbox nbox${cheio?'':' tcurto'}"><div class="th"><b>Meus números</b><small>${onde}</small></div>
    <p class="ncom" title="${esc(COM_TIT)}">${linhaCom(cm)}</p>
    ${cheio?`<div class="nin">
      <label>Cliques<input data-nk="cl" type="number" inputmode="numeric" min="0" step="1" value="${v(t&&t.cl)}" placeholder="0"></label>
      <label>Vendas<input data-nk="vd" type="number" inputmode="numeric" min="0" step="1" value="${v(t&&t.vd)}" placeholder="0"></label>
      <label>Gasto (US$)<input data-nk="gs" type="number" inputmode="decimal" min="0" step="0.01" value="${v(t&&t.gs)}" placeholder="0"></label>
    </div><p id="nMeu" aria-live="polite">${linhaMeu(t,cm)}</p>
    <p class="tpriv">${S.demo?'Na demonstração, a média é fictícia.':`Os teus números entram na média sem dizer quem, só com ${MIN_CLI}+ clientes. A média mostra o que aconteceu com quem testou, não é garantia de venda.`}</p>`
    :'<button type="button" class="tadd" data-nabre>+ informar cliques, vendas e gasto</button>'}</div>`;
}
export function ligarNumeros(fn){aoMudar=fn||aoMudar}

// linha extra da Conta do teste: o que a conversao media da comunidade daria com esse orcamento
export function contaComunidade(n,cpc,com,orc){
  const cm=convComunidade(n);if(!cm||!cpc||!com||!orc)return'';
  const vd=orc/cpc*cm.conv/100,rec=vd*com,saldo=rec-orc;
  return`<div class="cres ccom"><b>~${nf(vd,vd<10?1:0)} ${vd>=1.5||vd<0.5?'vendas':'venda'} por dia</b><span>na conversão média da comunidade (${pct(cm.conv)}): US$ ${fmt(rec)} de comissão pra US$ ${fmt(orc)} de gasto, saldo ${saldo>=0?'+':'−'}US$ ${fmt(Math.abs(saldo))}. Média de quem testou, não garantia.</span></div>`;
}
