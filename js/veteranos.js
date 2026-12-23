// Onde quem escala acabou de entrar (ideia 104): sem precisar seguir ninguém, o ZenSpy olha o histórico de anúncios
// de todo o radar e aponta o produto em que entrou, nesta coleta, um site que já paga clique há 2 semanas ou mais
// em OUTRO produto e segue no ar. Quem mantém anúncio tanto tempo costuma ter a conta fechando; quando ele abre
// frente nova, é sinal cedo de produto que vende, antes de o produto encher de anunciantes.
// O banco calcula (supabase/veteranos.sql, função veteranos_entraram, só lê a tabela anuncios com a mesma regra do
// site). Na demonstração, a mesma regra roda aqui em cima do histórico de exemplo (calcular).
// Loja genérica (no ar em 12+ produtos ao mesmo tempo) não conta: aparece em tudo e não diz nada.
import {S} from './state.js';
import {esc,fmt,cname,listPt} from './util.js';

export const SPAN=14,JANELA=3,LOJA=12,MAX=4;
const DIA=864e5;
const dd=(a,b)=>Math.round((Date.parse(b+'T12:00:00Z')-Date.parse(a+'T12:00:00Z'))/DIA);
let rows=null,pedido=null;

// estilo próprio (fica aqui pra não mexer no styles.css junto com outras mudanças em andamento)
if(typeof document!=='undefined'&&!document.getElementById('vetcss')){
  const st=document.createElement('style');st.id='vetcss';
  st.textContent='.vetx{margin:14px 0 4px;padding:10px 14px;border-radius:14px;border:1px solid rgba(255,179,71,.4);background:rgba(255,179,71,.06)}.vetx p{margin:4px 0}.vetx small{opacity:.75;font-weight:400}'
    +'.vtl{list-style:none;margin:6px 0;padding:0;display:grid;gap:8px}.vtl li{display:grid;gap:4px;padding:8px 0;border-top:1px solid var(--line)}.vtl li:first-child{border-top:0}'
    +'.vtb{display:flex;gap:8px;flex-wrap:wrap}.vtb button{padding:6px 12px}'
    +'html[data-tema=claro] .vetx{background:#fff8ee;border-color:#f3d3a0}';
  document.head.appendChild(st);
}

// rows: [{n,pais,dominio,data}] (histórico) -> [{n,produto_id?,pais,dominio,desde,veterano_de,dias_veterano}]
export function calcular(H){
  const ult=new Map(),PD=new Map();
  for(const r of H||[]){
    const d=String(r.dominio||'').toLowerCase().trim(),dt=String(r.data||'');
    if(!r.n||!d||!/^\d{4}-\d{2}-\d{2}$/.test(dt))continue;
    if(!ult.has(r.n)||dt>ult.get(r.n))ult.set(r.n,dt);
    const k=d+'\n'+r.n,x=PD.get(k)||{d,n:r.n,prim:dt,ult:dt,paises:new Set()};
    if(dt<x.prim)x.prim=dt;if(dt>x.ult)x.ult=dt;if(r.pais)x.paises.add(String(r.pais).trim());
    PD.set(k,x);
  }
  const porDom=new Map();
  for(const x of PD.values()){x.ativo=dd(x.ult,ult.get(x.n))<=JANELA;(porDom.get(x.d)||porDom.set(x.d,[]).get(x.d)).push(x)}
  const out=[];
  for(const[d,L]of porDom){
    const at=L.filter(x=>x.ativo);if(at.length>=LOJA)continue;
    const vet=at.filter(x=>dd(x.prim,x.ult)>=SPAN);if(!vet.length)continue;
    for(const x of at){
      if(dd(x.prim,ult.get(x.n))>JANELA)continue;   // não entrou nesta coleta
      const outros=vet.filter(v=>v.n!==x.n);if(!outros.length)continue;
      out.push({n:x.n,pais:[...x.paises].sort().join(','),dominio:d,desde:x.prim,veterano_de:outros.length,dias_veterano:Math.max(...outros.map(v=>dd(v.prim,v.ult)))});
    }
  }
  return out;
}

// linhas -> produtos, do que mais juntou veteranos pro que menos
export function porProduto(R){
  const M=new Map();
  for(const r of R||[]){
    if(!r.n||!S.products[r.n])continue;
    const x=M.get(r.n)||{n:r.n,doms:[],paises:new Set(),desde:r.desde};
    x.doms.push({d:r.dominio,vet:r.veterano_de|0,dias:r.dias_veterano|0});
    for(const p of String(r.pais||'').split(','))if(p.trim())x.paises.add(p.trim());
    if(r.desde>x.desde)x.desde=r.desde;M.set(r.n,x);
  }
  return[...M.values()].map(x=>({...x,paises:[...x.paises],forca:x.doms.reduce((a,o)=>a+Math.min(o.vet,4),0)}))
    .sort((a,b)=>b.doms.length-a.doms.length||b.forca-a.forca||a.n.localeCompare(b.n));
}

async function carregar(){
  if(S.demo){
    const m=await import('./demo.js?v=19');
    rows=calcular(Object.keys(S.products).flatMap(n=>m.demoExtra(n).hist.map(r=>({n,pais:r.pais,dominio:r.dominio,data:r.data}))));
    return;
  }
  if(!S.sb)return;
  try{
    const{data,error}=await S.sb.rpc('veteranos_entraram');
    if(error){rows=null;return}   // sem o SQL: a caixa não aparece
    const porId={};for(const n in S.meta)porId[S.meta[n].id]=n;
    rows=(data||[]).map(r=>({n:porId[r.produto_id],pais:String(r.pais||''),dominio:String(r.dominio||''),desde:String(r.desde||''),veterano_de:r.veterano_de|0,dias_veterano:r.dias_veterano|0})).filter(r=>r.n);
  }catch(e){rows=null}
}
// a chave muda quando os produtos chegam (na demo e no login eles chegam depois da primeira tela)
const chave=()=>(S.demo?'demo':String(S.ultima||''))+'|'+Object.keys(S.products||{}).length+'|'+Object.keys(S.meta||{}).length;
export const veteranosVelhos=()=>!pedido||pedido.k!==chave();
export function carregarVeteranos(){
  const k=chave();
  if(pedido&&pedido.k===k)return pedido.p;
  pedido={k,p:carregar().then(()=>true)};
  return pedido.p;
}
export const veteranos=()=>rows?porProduto(rows):[];
export const veteranosDe=n=>veteranos().find(x=>x.n===n)||null;

// caixa no O que anunciar agora
export function veteranosH(V,{paisSel=''}={}){
  const L=(V||[]).filter(x=>!paisSel||x.paises.includes(paisSel)).slice(0,MAX);
  if(!L.length)return'';
  const li=x=>{
    const o=x.doms.slice().sort((a,b)=>b.vet-a.vet)[0],cc=paisSel||(x.paises.includes('US')?'US':x.paises[0]||'US');
    const quem=x.doms.length===1?`<b>${esc(o.d)}</b>, no ar há ${fmt(o.dias)} dias em ${o.vet===1?'outro produto':`${fmt(o.vet)} outros produtos`},`:`<b>${fmt(x.doms.length)} sites</b> que já anunciam há 2+ semanas em outros produtos (${esc(listPt(x.doms.slice(0,2).map(d=>d.d)))}${x.doms.length>2?' e mais':''})`;
    return`<li><span class="vtn"><b>${esc(x.n)}</b> <small>${esc(x.paises.map(cname).join(', '))}</small></span><span class="vtq">${quem} ${x.doms.length===1?'entrou':'entraram'} nesta coleta.</span>
      <span class="vtb"><button type="button" class="agver" data-p="${esc(x.n)}">Ver o produto</button><button type="button" class="agmonta" data-agmonta="${esc(x.n)}" data-cc="${esc(cc)}">⚡ Montar</button></span></li>`;
  };
  return`<div class="comu vetx"><p><b>🧭 Onde quem escala acabou de entrar</b>${S.demo?' <small>(exemplo)</small>':''}</p>
    <ul class="vtl">${L.map(li).join('')}</ul>
    <p class="cnote">Site que paga clique há ${SPAN}+ dias num produto e segue no ar costuma ter a conta fechando; quando abre frente nova, vale olhar cedo. Não é garantia: quem escala também testa, e se ele sumir na próxima coleta foi teste curto. Loja genérica não conta.</p></div>`;
}
