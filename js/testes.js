// Mesa de testes: o status de cada produto na tua operação (quero testar, testando, escalando, pausei,
// descartei), se já vendeu (com o "Vendi, e agora?", vendi.js), há quantos dias está rodando e uma anotação curta. Fica na conta do cliente
// (tabela testes, v16) e no navegador como cópia; sem a tabela, só no navegador.
// Prova de venda: quantos clientes testaram e venderam cada produto, sem dizer quem (só com 2+ testando).
import {S} from './state.js';
import {$,esc,fmt,fmtData,load,save,cname} from './util.js';
import {vendiBox,atualizarVendi,contaParaVendi} from './vendi.js?v=18';

export const ST=[['quero','🎯','Quero testar'],['testando','🧪','Testando'],['escalando','🚀','Escalando'],['pausado','⏸','Pausei'],['descartado','✖','Descartei']];
const K='zs_testes';
S.testes=S.testes||load(K,{});
if(!S.testes||typeof S.testes!=='object'||Array.isArray(S.testes))S.testes={};
let aoMudar=()=>{},abrirNota=null,nuvem=false,abrirFrase=null;

const hoje=()=>{const d=new Date();return`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const dias=d=>{const t=Date.parse(d+'T12:00:00');return Number.isFinite(t)?Math.max(0,Math.round((Date.parse(hoje()+'T12:00:00')-t)/864e5)):null};
const info=k=>ST.find(x=>x[0]===k);
export const temTeste=n=>!!(S.testes[n]&&S.testes[n].st);
export const nTestes=()=>Object.keys(S.testes).filter(n=>S.testes[n].st&&S.products[n]).length;
export const ondeSalva=()=>nuvem?'fica salvo na tua conta':'fica salvo só neste navegador';

// etiqueta do card: [texto, classe]
export function chipTeste(n){
  const t=S.testes[n];if(!t||!t.st)return null;const i=info(t.st);if(!i)return null;
  const d=(t.st==='testando'||t.st==='escalando')&&t.ini?dias(t.ini):null;
  return[`${i[1]} ${i[2].toLowerCase()}${d!=null?(d===0?' desde hoje':` há ${d} ${d===1?'dia':'dias'}`):''}${t.vendeu?' · 💰 vendeu':''}`,t.st];
}

/* ---------- prova de venda: contagem entre clientes ---------- */
export const provaDe=n=>{const m=S.meta[n];return m&&S.provas?S.provas.get(m.id)||null:null};
// texto curto do card e da lista: "💰 3 venderam · 8 testaram" ou "🧪 5 testaram"
export function provaTxt(n){
  const p=provaDe(n);if(!p||!p.testaram)return'';
  return p.venderam?`💰 ${fmt(p.venderam)} ${p.venderam===1?'vendeu':'venderam'} · ${fmt(p.testaram)} testaram`:`🧪 ${fmt(p.testaram)} clientes testaram`;
}
export const PROVA_TIT='Clientes do ZenSpy que marcaram esse produto na mesa de testes (sem dizer quem; aparece com 2 ou mais)';
export async function carregarProvas(){
  if(!S.sb||S.demo)return;
  try{
    const{data,error}=await S.sb.rpc('testes_dos_clientes');
    if(error)return;   // v16 ainda nao rodou: sem contagem
    S.provas=new Map((data||[]).map(r=>[r.produto_id,{testaram:r.testaram|0,venderam:r.venderam|0}]));
    aoMudar();if(S.aberto)renderTeste(S.aberto);
  }catch(e){}
}

/* ---------- conta: a mesa sincroniza entre aparelhos ---------- */
// apagar vira linha vazia com data nova (os outros aparelhos entendem que saiu)
const vazio=t=>!t||(!t.st&&!t.nota&&!t.vendeu);
const linhaDe=(n,t)=>({produto_id:S.meta[n].id,st:t.st||null,vendeu:!!t.vendeu,ini:t.ini||null,nota:t.nota||null,em:new Date(t.ts||Date.now()).toISOString()});
async function subir(nomes){
  if(!nuvem||!S.sb)return;
  const rows=nomes.filter(n=>S.meta[n]&&S.meta[n].id).map(n=>linhaDe(n,S.testes[n]||{ts:Date.now()}));
  if(!rows.length)return;
  try{await S.sb.from('testes').upsert(rows,{onConflict:'email,produto_id'})}catch(e){}
}
export async function sincronizarTestes(){
  if(!S.sb||S.demo)return;
  let data,error;
  try{({data,error}=await S.sb.from('testes').select('produto_id,st,vendeu,ini,nota,em'))}catch(e){return}
  if(error)return;   // sem a tabela (v16): segue so no navegador
  nuvem=true;
  const porId=new Map(Object.entries(S.meta).map(([n,m])=>[m.id,n])),remoto=new Map(),pra=[];
  for(const r of data||[]){const n=porId.get(r.produto_id);if(n)remoto.set(n,r)}
  for(const[n,r]of remoto){
    const t=S.testes[n],ts=Date.parse(r.em)||0,tl=t?(t.ts||Date.parse((t.em||'1970-01-01')+'T00:00:00')||0):0;
    if(!t||tl<ts){
      const novo={ts,em:String(r.em||'').slice(0,10)};
      if(r.st)novo.st=r.st;if(r.vendeu)novo.vendeu=true;if(r.ini)novo.ini=r.ini;if(r.nota)novo.nota=r.nota;
      if(vazio(novo))delete S.testes[n];else S.testes[n]=novo;
    }else if(tl>ts)pra.push(n);
  }
  for(const n of Object.keys(S.testes))if(!remoto.has(n))pra.push(n);   // o que so este navegador tinha vai pra conta
  guardar();subir(pra);aoMudar();if(S.aberto)renderTeste(S.aberto);
}

function guardar(){save(K,S.testes)}
function mexeu(n,t){
  t.ts=Date.now();
  if(vazio(t))delete S.testes[n];else S.testes[n]=t;
  guardar();subir([n]);
}
function marcar(n,st){
  const t=S.testes[n]||{};
  if(t.st===st){delete t.st;delete t.ini}   // tocar no mesmo status desmarca
  else{
    if(st==='testando'&&!(t.st==='escalando'||t.st==='pausado'))t.ini=hoje();   // teste novo: conta do zero
    if(st==='escalando'&&!t.ini)t.ini=hoje();
    t.st=st;t.em=hoje();
  }
  mexeu(n,t);renderTeste(n);aoMudar();
}
function vendeu(n){
  const t=S.testes[n]||{};
  t.vendeu=!t.vendeu;
  if(t.vendeu&&!t.st){t.st='testando';t.ini=t.ini||hoje()}   // vendeu = testou
  t.em=hoje();mexeu(n,t);renderTeste(n);aoMudar();
  if(t.vendeu){const b=$('tVendi');if(b&&b.scrollIntoView)b.scrollIntoView({block:'nearest',behavior:'smooth'})}
}

export function renderTeste(n){
  const box=$('dTeste');if(!box)return;
  const t=S.testes[n]||{},p=S.demo?null:provaDe(n);
  const d=t.ini&&(t.st==='testando'||t.st==='escalando')?dias(t.ini):null;
  const quando=d==null?(t.em?` desde ${fmtData(t.em)}`:''):d===0?' desde hoje':` há ${d} ${d===1?'dia':'dias'} (desde ${fmtData(t.ini)})`;
  const linha=t.st?`${info(t.st)[1]} ${info(t.st)[2]}${quando}${t.vendeu?' · 💰 já vendeu':''}`:'Marca em que pé está esse produto na tua operação.';
  // sem status nem anotacao: so a linha de botoes (a anotacao abre no "+ anotar")
  const cheio=!!(t.st||t.nota||abrirNota===n);
  const prova=p&&p.testaram?`<p class="tprova" title="${esc(PROVA_TIT)}">👥 Entre os clientes do ZenSpy: <b>${fmt(p.testaram)} testaram</b>${p.venderam?`, <b class="v">${fmt(p.venderam)} ${p.venderam===1?'vendeu':'venderam'}</b>`:', ninguém marcou venda ainda'}.</p>`:'';
  box.innerHTML=`<div class="tbox${cheio?'':' tcurto'}"><div class="th"><b>Meu teste</b><small>${ondeSalva()}</small></div>${prova}
    <div class="tst" role="group" aria-label="Status do teste">${ST.map(([k,e,r])=>`<button type="button" data-st="${k}" class="${k}" aria-pressed="${t.st===k}">${e} ${r}</button>`).join('')}<button type="button" data-vendeu class="vend" aria-pressed="${!!t.vendeu}" title="${t.vendeu?'Toca de novo pra desmarcar a venda':'Marca que esse produto vendeu e vê o próximo passo'}">💰 Vendi, e agora?</button>${cheio?'':'<button type="button" class="tadd" data-tnota>+ anotar</button>'}</div>
    ${cheio?`<p class="tdias">${esc(linha)}</p>
    <label class="tnota"><span>Anotações</span><textarea id="tNota" maxlength="600" rows="2" placeholder="Lance, página, país, o que funcionou...">${esc(t.nota||'')}</textarea></label>`:''}
    ${t.vendeu?vendiBox(n):''}
    ${!S.demo&&nuvem?'<p class="tpriv">Status e venda entram na contagem entre clientes, sem dizer quem. A anotação é só tua.</p>':''}</div>`;
  if(t.vendeu)contaParaVendi(n,()=>renderTeste(n));
}

export function ligarTestes(mudou,opts={}){
  aoMudar=mudou||aoMudar;abrirFrase=opts.frase||abrirFrase;
  const box=$('dTeste');if(!box)return;
  box.addEventListener('click',e=>{
    if(e.target.closest('[data-tnota]')&&S.aberto){abrirNota=S.aberto;renderTeste(S.aberto);const t=$('tNota');if(t)t.focus();return}
    if(e.target.closest('[data-vendeu]')&&S.aberto){vendeu(S.aberto);return}
    const vp=e.target.closest('[data-vdpais]');if(vp&&S.aberto){if(abrirFrase)abrirFrase(`${S.aberto} ${cname(vp.dataset.vdpais)}`);return}
    const b=e.target.closest('[data-st]');if(b&&S.aberto)marcar(S.aberto,b.dataset.st)});
  let h=null;
  const vd=e=>{const k=e.target.dataset&&e.target.dataset.vd;if(!k||!S.aberto)return false;atualizarVendi(S.aberto,k,e.target.value);return true};
  box.addEventListener('change',e=>{if(e.target.tagName==='SELECT')vd(e)});
  box.addEventListener('input',e=>{
    if(e.target.tagName!=='SELECT'&&vd(e))return;
    if(e.target.id!=='tNota'||!S.aberto)return;
    const n=S.aberto,v=e.target.value.slice(0,600);
    clearTimeout(h);h=setTimeout(()=>{const t=S.testes[n]||{};t.nota=v;mexeu(n,t)},600);
  });
}
