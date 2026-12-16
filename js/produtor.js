// Monitor do produtor: o robô (robo/produtor.py, no repositório do robô) visita uma vez por dia a página de vendas
// pública dos produtos que algum assinante favoritou e guarda o que mudou (preço, checkout, título, fora do ar).
// Aqui: chip "🔔 produtor mexeu" no card e na lista, filtro "🔔 Produtor mexeu" e, na ficha, o que mudou e o que
// conferir antes de subir verba. Dado da tabela paginas_produtor (SQL v24); sem ela, nada aparece.
import {S} from './state.js';
import {esc,fmtData} from './util.js';

export const RECENTE=14;   // dias em que o chip fica no card
const FICHA=30,LOTE=200,DIA=864e5;
let chave='',feitos=new Set(),correndo=null;

// estilo próprio (fica aqui pra não mexer no styles.css junto com outras mudanças em andamento)
if(typeof document!=='undefined'&&!document.getElementById('prodcss')){
  const st=document.createElement('style');st.id='prodcss';
  st.textContent='.chip.prod,.lnew.lprod{background:rgba(255,179,71,.16);color:#ffd39a;border-color:rgba(255,179,71,.45)}'
    +'.dprod{border-left-color:#ffb347;color:#ffe6c4}.dprod small{display:block;margin-top:4px;opacity:.75}'
    +'html[data-tema=claro] .chip.prod,html[data-tema=claro] .lnew.lprod{color:#8a4b00}html[data-tema=claro] .dprod{color:#5a3200}';
  document.head.appendChild(st);
}

const dl=em=>{const d=new Date(em);return`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};   // dia local, no formato do fmtData
const dias=em=>Math.max(0,Math.floor((Date.now()-Date.parse(em))/DIA));
const usdL=a=>(a||[]).map(v=>`US$ ${Number(v).toLocaleString('pt-BR',{minimumFractionDigits:v%1?2:0,maximumFractionDigits:2})}`);
const lista=a=>a.length<2?a.join(''):`${a.slice(0,-1).join(', ')} e ${a[a.length-1]}`;

// uma mudança em português, do jeito que o afiliado lê
export function fraseMud(m){
  const de=m.de||[],pa=m.para||[];
  if(m.c==='fora')return`a página saiu do ar (erro ${m.para||'de conexão'})`;
  if(m.c==='voltou')return'a página voltou ao ar';
  if(m.c==='host')return`a página agora abre em ${m.para} (antes ${m.de})`;
  if(m.c==='preco'){
    const ent=usdL(pa.filter(v=>!de.includes(v))),sai=usdL(de.filter(v=>!pa.includes(v)));
    if(!pa.length)return'a página parou de mostrar preço';
    if(!de.length)return`a página passou a mostrar preço (${lista(usdL(pa))})`;
    return`preço mudou: ${[ent.length?`entrou ${lista(ent)}`:'',sai.length?`saiu ${lista(sai)}`:''].filter(Boolean).join(', ')}`;
  }
  if(m.c==='checkout'){
    const ent=pa.filter(h=>!de.includes(h)),sai=de.filter(h=>!pa.includes(h));
    if(!pa.length)return`o botão de compra deixou de levar pra ${lista(sai)}`;
    return`o botão de compra ${ent.length?`agora leva pra ${lista(ent)}`:''}${ent.length&&sai.length?' e ':''}${sai.length?`não leva mais pra ${lista(sai)}`:''}`;
  }
  if(m.c==='titulo')return`título mudou pra “${m.para}”`;
  if(m.c==='texto')return`o texto da página mudou bastante (de ~${m.de} pra ~${m.para} palavras)`;
  return'a página mudou';
}
function dica(o){
  const c=new Set(o.map(m=>m.c));
  if(c.has('fora'))return'Se tem campanha rodando, pausa até a página voltar: clique pago numa página fora do ar não vende';
  if(c.has('checkout')||c.has('host'))return'Confere se o teu link de afiliado ainda leva pro checkout certo antes de subir verba';
  if(c.has('preco'))return'Confere se a tua presell e os teus anúncios citam preço';
  return'Vale reler a página pra ver se mudou a promessa ou o público';
}

// mudança mais nova dentro da janela (em dias), juntando as páginas do produto
function ultima(n,janela){
  const R=(S.prod&&S.prod.get(n))||[];let best=null;
  for(const r of R)for(const h of r.mudancas||[]){
    const d=dias(h.em);if(d<=janela&&(!best||Date.parse(h.em)>Date.parse(best.em)))best={em:h.em,dias:d,o:h.o||[],url:r.url};
  }
  return best;
}
// troca mais nova de um tipo (30 dias): {em:'AAAA-MM-DD', de:[...], para:[...]} ou null. c = 'checkout' ou 'preco'.
// O dossiê cruza com o que as páginas de referência mostravam quando o robô tirou o print
function troca(n,c){
  const R=(S.prod&&S.prod.get(n))||[];let best=null;
  for(const r of R)for(const h of r.mudancas||[])for(const o of h.o||[]){
    if(o.c!==c||dias(h.em)>FICHA||(best&&Date.parse(h.em)<=best.t))continue;
    best={t:Date.parse(h.em),em:dl(h.em),de:Array.isArray(o.de)?o.de:[],para:Array.isArray(o.para)?o.para:[]};
  }
  return best;
}
export const checkoutTroca=n=>troca(n,'checkout');
export const precoTroca=n=>troca(n,'preco');
export const prodDe=n=>ultima(n,RECENTE);
export const prodChip=p=>`🔔 produtor mexeu ${p.dias===0?'hoje':p.dias===1?'ontem':`há ${p.dias} dias`}`;
export const prodTit=p=>`A página de vendas mudou em ${fmtData(dl(p.em))}: ${p.o.map(fraseMud).join('; ')}. Visto pelo robô do ZenSpy, que visita a página pública uma vez por dia.`;

// parágrafo da ficha (HTML) ou '' quando não há o que dizer
export function textoProd(n){
  const R=(S.prod&&S.prod.get(n))||[],m=S.meta[n]||{},fav=S.fav&&S.fav.has(n);
  const temUrl=(m.ofertas||[]).some(o=>o&&/^https?:/.test(o.url||''))||/^https?:/.test(m.url||'');
  const u=ultima(n,FICHA);
  if(u){
    const D=dica(u.o);
    return`<b>🔔 Monitor do produtor:</b> em ${esc(fmtData(dl(u.em)))} a página de vendas mudou: ${esc(u.o.map(fraseMud).join('; '))}. ${esc(D)}.`
      +`<small>O robô visita a página pública uma vez por dia e compara com a visita anterior.</small>`;
  }
  if(R.length){
    const v=R.map(r=>r.visto_em).filter(Boolean).sort().pop();
    return`<b>👁 Monitor do produtor:</b> nada importante mudou na página de vendas nos últimos ${FICHA} dias${v?` (última visita em ${esc(fmtData(dl(v)))})`:''}.`;
  }
  if(!temUrl)return'';
  return fav?'<b>👁 Monitor do produtor:</b> a página de vendas entra na vigia na próxima visita do robô (uma por dia).'
    :'<b>👁 Monitor do produtor:</b> favorita esse produto e o ZenSpy vigia a página de vendas, te avisando aqui quando o produtor mexer em preço, checkout ou texto.';
}

// demonstração: dois produtos com página vigiada, um com mudança há 2 dias
function demoRows(){
  const ag=Date.now(),iso=d=>new Date(ag-d*DIA).toISOString(),M=new Map();
  if(S.meta['Exemplo Gluco'])M.set('Exemplo Gluco',[{url:'https://exemplo-gluco.example/',visto_em:iso(0),mudou_em:iso(2),
    mudancas:[{em:iso(2),o:[{c:'preco',de:[49,59,69],para:[49,59,79]},{c:'checkout',de:['pay.clickbank.net'],para:['buygoods.com']}]}]}]);
  if(S.meta['Exemplo Nerve'])M.set('Exemplo Nerve',[{url:'https://exemplo-nerve.example/',visto_em:iso(0),mudou_em:null,mudancas:[]}]);
  return M;
}

// busca as páginas vigiadas dos produtos da lista; devolve true quando chegou dado novo (pra redesenhar)
export async function atualizarProdutor(L){
  if(correndo)await correndo.catch(()=>{});
  const k=String(S.ultima||'')+(S.demo?'·demo':'');
  if(k!==chave){chave=k;feitos=new Set();S.prod=new Map()}
  const pedir=L.filter(x=>!feitos.has(x.n));
  if(!pedir.length)return false;
  correndo=(async()=>{
    if(S.demo){pedir.forEach(x=>feitos.add(x.n));S.prod=demoRows();return}
    if(!S.sb)return;
    const porId=new Map();for(const x of pedir){feitos.add(x.n);const id=(S.meta[x.n]||{}).id;if(id!=null)porId.set(id,x.n)}
    const ids=[...porId.keys()];
    for(let i=0;i<ids.length;i+=LOTE){
      const{data,error}=await S.sb.from('paginas_produtor').select('produto_id,url,visto_em,mudou_em,mudancas').in('produto_id',ids.slice(i,i+LOTE));
      if(error){console.warn('monitor do produtor:',error.message);return}   // tabela ainda não criada: segue sem
      for(const r of data||[]){const n=porId.get(r.produto_id);if(!n)continue;const a=S.prod.get(n)||[];a.push(r);S.prod.set(n,a)}
    }
  })();
  try{await correndo}finally{correndo=null}
  return S.prod.size>0;
}
