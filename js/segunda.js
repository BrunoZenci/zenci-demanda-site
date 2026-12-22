// Segunda chance do produto pausado: o afiliado marca "⏸ Pausei" na mesa de testes e nunca mais olha o produto.
// Muitas vezes o teste perdeu pro mercado daquele momento (concorrência demais, preço alto, checkout com problema,
// página do produtor fora do ar), não pro produto. Aqui o ZenSpy cruza a data da pausa com o que viu depois dela:
//   - anunciantes no país do teste: a contagem na coleta de antes da pausa contra a da última coleta;
//   - o monitor do produtor: preço que baixou, checkout trocado ou página que voltou ao ar depois da pausa.
// O freio automático (gestor_freios) que pausou campanha do produto também conta como pausa.
// Quando o motivo provável mudou e o país ainda tem procura, uma faixa no topo do "O que anunciar agora" lista até
// 3 produtos com o porquê e o que o teste já ensinou (palavras e negativas guardadas), e tocar abre o Piloto.
// Só lê o que já existe (mesa de testes, tabela medicoes, paginas_produtor); sem coleta nova, sem custo.
import {$,esc,fmt,fmtData,load,emPais,pl} from './util.js';
import {S,ALVOS} from './state.js';
import {aprendeuDe} from './levar.js?v=28';

const DIA=864e5,ESPERA=7,MAX=3;
const dIso=t=>new Date(t).toISOString().slice(0,10);
const diasEntre=(a,b)=>Math.round((Date.parse(b+'T12:00:00Z')-Date.parse(a+'T12:00:00Z'))/DIA);
const minimo=a=>{const v=(a||[]).map(Number).filter(x=>x>0);return v.length?Math.min(...v):null};

// pausa: 'AAAA-MM-DD'; hoje: 'AAAA-MM-DD'; cc: país do teste; med: [{pais,data,anunciantes}];
// mud: [{em (ISO), o:[{c,de,para}]}] do monitor do produtor; vol: procura do país hoje; minVol: procura mínima
// -> null ou {cc, dias, motivos:[{k:'ads'|'preco'|'checkout'|'voltou', t}]}
export function lerSegunda({pausa,hoje,cc,med=[],mud=[],vol=null,minVol=0,quem='você'}={}){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(pausa||'')||!/^\d{4}-\d{2}-\d{2}$/.test(hoje||''))return null;
  const dias=diasEntre(pausa,hoje);
  if(!(dias>=ESPERA))return null;   // pausa recente: o mercado ainda é o mesmo
  if(vol!=null&&vol<minVol)return null;   // sem procura no país, não adianta voltar
  const M=[];
  // 1. concorrência: coleta de antes da pausa contra a última depois dela
  const L=(med||[]).filter(r=>r&&r.pais===cc&&r.anunciantes!=null&&/^\d{4}-\d{2}-\d{2}/.test(r.data||'')).sort((a,b)=>a.data<b.data?-1:1);
  const antes=[...L].reverse().find(r=>r.data.slice(0,10)<=pausa),depois=L.filter(r=>r.data.slice(0,10)>pausa).pop();
  if(antes&&depois){
    const a=+antes.anunciantes,b=+depois.anunciantes;
    if((a>=3&&b<=a*.6)||(a>=1&&b===0))
      M.push({k:'ads',a,b,t:`${emPais(cc).replace(/^./,c=>c.toUpperCase())}, ${fmt(a)} ${pl(a,'site anunciava','sites anunciavam')} quando ${quem} pausou (coleta de ${fmtData(antes.data.slice(0,10))}); na última coleta, ${b===0?'nenhum':fmt(b)} (${fmtData(depois.data.slice(0,10))}).`});
  }
  // 2. o produtor mexeu depois da pausa (fica a mudança mais nova de cada tipo)
  const vis=new Set();
  const novas=(mud||[]).filter(h=>h&&h.em&&dIso(Date.parse(h.em))>pausa).sort((x,y)=>Date.parse(y.em)-Date.parse(x.em));
  for(const h of novas)for(const o of h.o||[]){
    const quando=fmtData(dIso(Date.parse(h.em)));
    if(o.c==='preco'&&!vis.has('preco')){
      const de=minimo(o.de),pa=minimo(o.para);
      if(de&&pa&&pa<de){vis.add('preco');M.push({k:'preco',t:`O produtor baixou o preço em ${quando}: o pacote mais barato foi de US$ ${fmt(de)} pra US$ ${fmt(pa)}.`})}
    }else if(o.c==='checkout'&&!vis.has('checkout')&&Array.isArray(o.para)&&o.para.length){
      vis.add('checkout');M.push({k:'checkout',t:`O produtor trocou o checkout em ${quando}: o botão de compra agora leva pra ${o.para.slice(0,2).join(' e ')}.`});
    }else if(o.c==='voltou'&&!vis.has('voltou')){
      vis.add('voltou');M.push({k:'voltou',t:`A página de vendas do produtor voltou ao ar em ${quando}.`});
    }
  }
  return M.length?{cc,dias,motivos:M}:null;
}

// o que o teste já deixou guardado (Levar pro próximo país), em uma frase
export function ensinouTxt(A){
  if(!A)return'';
  const v=(A.vende||[]).length+(A.exatas||[]).length,n=(A.negs||[]).length;
  if(!v&&!n)return'';
  const p=[v?`${fmt(v)} ${pl(v,'palavra que vendeu','palavras que venderam')}`:'',n?`${fmt(n)} ${pl(n,'negativa','negativas')}`:''].filter(Boolean).join(' e ');
  return`O teste anterior deixou guardadas ${p}: entram na campanha nova.`;
}

export function faixaH(L,{exemplo=false}={}){
  if(!L.length)return'';
  return`<div class="sfaixa" data-seg="1"><p class="agkick">🔁 Segunda chance${exemplo?' (exemplo)':''}: o mercado mudou desde que você pausou</p><ul>${L.map(o=>`<li><button type="button" data-p="${esc(o.n)}" data-gopil="1"><b>${esc(o.n)}</b><small>${o.freio?'O freio pausou':'Pausado'} há ${fmt(o.dias)} ${pl(o.dias,'dia')}</small>${o.motivos.map(m=>`<span>${esc(m.t)}</span>`).join('')}${o.ens?`<small>${esc(o.ens)}</small>`:''}</button></li>`).join('')}</ul><p class="snota">É sinal, não certeza: a pausa pode ter tido outro motivo (página, anúncio, oferta). Se testar de novo, começa com verba baixa e a mesma régua de pausa.</p></div>`;
}

/* ---------- dados ---------- */
let chave='',res=null,correndo=null;
const hojeLocal=()=>{const d=new Date();return`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const paisDo=n=>{const g=(load('zs_piloto',{})||{})[n]||{};if(ALVOS.includes(g.cc))return g.cc;
  const p=S.products[n];let b=null;for(const cc of ALVOS){const d=p&&p.c&&p.c[cc];if(d&&(!b||(d.vol||0)>(b.v||0)))b={cc,v:d.vol||0}}return b?b.cc:'US'};
const pausados=()=>Object.entries(S.testes||{}).filter(([n,t])=>t&&t.st==='pausado'&&/^\d{4}-\d{2}-\d{2}$/.test(t.em||'')&&S.products&&S.products[n]).map(([n,t])=>({n,em:t.em}));
// freio que disparou: o mais novo de cada produto (F: linhas da gestor_freios) -> [{n,em,freio:true}]
export function pausasDoFreio(F){
  const M=new Map();
  for(const f of F||[]){
    if(!f||f.estado!=='disparou'||!f.produto||!S.products||!S.products[f.produto])continue;
    const t=Date.parse(f.disparou_em);if(!Number.isFinite(t))continue;
    const a=M.get(f.produto);if(!a||t>a.t)M.set(f.produto,{n:f.produto,t,em:dIso(t),freio:true});
  }
  return[...M.values()].map(({n,em,freio})=>({n,em,freio}));
}
// junta as duas pausas do mesmo produto: vale a mais nova (o mercado tem de ter mudado depois dela)
export function juntarPausas(A,B){
  const M=new Map();for(const x of[...(A||[]),...(B||[])]){const a=M.get(x.n);if(!a||x.em>a.em)M.set(x.n,x)}
  return[...M.values()];
}
async function freiosDisparados(){
  if(S.demo||!S.sb)return[];
  try{const{data,error}=await S.sb.from('gestor_freios').select('produto,estado,disparou_em').eq('estado','disparou').limit(60);return error?[]:(data||[])}catch(e){return[]}
}

async function medicoesDe(L){
  const R=new Map();
  if(S.demo){const d=await import('./demo.js?v=18');for(const x of L)R.set(x.n,d.demoHistorico?d.demoHistorico(x.n):[]);return R}
  if(!S.sb)return R;
  const porId=new Map();for(const x of L){const id=(S.meta[x.n]||{}).id;if(id!=null)porId.set(id,x.n)}
  if(!porId.size)return R;
  const desde=dIso(Date.parse(L.map(x=>x.em).sort()[0]+'T12:00:00Z')-35*DIA);
  const{data,error}=await S.sb.from('medicoes').select('produto_id,pais,data,anunciantes').in('produto_id',[...porId.keys()]).in('pais',ALVOS).gte('data',desde).not('anunciantes','is',null).limit(2000);
  if(error)return R;
  for(const r of data||[]){const n=porId.get(r.produto_id);if(!n)continue;const a=R.get(n)||[];a.push(r);R.set(n,a)}
  return R;
}
async function mudancasDe(L){
  const R=new Map();
  for(const x of L){const a=(S.prod&&S.prod.get(x.n))||[];if(a.length)R.set(x.n,a.flatMap(r=>r.mudancas||[]))}
  if(S.demo||!S.sb)return R;
  const porId=new Map();for(const x of L){if(R.has(x.n))continue;const id=(S.meta[x.n]||{}).id;if(id!=null)porId.set(id,x.n)}
  if(!porId.size)return R;
  const{data,error}=await S.sb.from('paginas_produtor').select('produto_id,mudancas').in('produto_id',[...porId.keys()]);
  if(error)return R;
  for(const r of data||[]){const n=porId.get(r.produto_id);if(!n)continue;R.set(n,[...(R.get(n)||[]),...(r.mudancas||[])])}
  return R;
}
// na demo sem pausa marcada: o Exemplo Nerve pausado há 3 coletas (os anunciantes nos EUA caíram desde então)
function demoPausa(){
  if(!S.demo||!S.products['Exemplo Nerve']||!S.ultima)return[];
  return[{n:'Exemplo Nerve',em:dIso(Date.parse(S.ultima+'T12:00:00Z')-17*DIA),ex:true}];
}
async function calcular(){
  let L=juntarPausas(pausados(),pausasDoFreio(await freiosDisparados())),ex=false;
  if(!L.length){L=demoPausa();ex=L.length>0}
  if(!L.length)return{L:[],ex};
  const hoje=S.demo&&S.ultima?S.ultima:hojeLocal();
  const[med,mud]=await Promise.all([medicoesDe(L),mudancasDe(L)]);
  const out=[];
  for(const x of L){
    const cc=ex?'US':paisDo(x.n),d=(S.products[x.n].c||{})[cc]||{};
    const r=lerSegunda({pausa:x.em,hoje,cc,med:med.get(x.n)||[],mud:mud.get(x.n)||[],vol:d.vol??null,minVol:(S.th&&S.th.m)||0,quem:x.freio?'o freio':'você'});
    if(r)out.push({n:x.n,...r,freio:!!x.freio,ens:ensinouTxt(aprendeuDe(x.n))});
  }
  out.sort((a,b)=>b.motivos.length-a.motivos.length||a.dias-b.dias);
  return{L:out.slice(0,MAX),ex};
}

function css(){
  if($('segCss'))return;
  const s=document.createElement('style');s.id='segCss';
  s.textContent='.sfaixa{margin:0 0 14px;padding:10px 12px;border:1px solid #ffb347;border-radius:12px}'
   +'.sfaixa ul{list-style:none;margin:6px 0 0;padding:0;display:grid;gap:6px}'
   +'.sfaixa button{display:grid;gap:3px;width:100%;min-height:44px;text-align:left;font:inherit;color:inherit;background:rgba(127,127,127,.08);border:1px solid var(--line,#334);border-radius:10px;padding:8px 10px;cursor:pointer}'
   +'.sfaixa button small,.sfaixa .snota{opacity:.75;font-size:12px}.sfaixa .snota{margin:6px 0 0}'
   +'.sfaixa button:focus-visible{outline:2px solid #ffb347;outline-offset:2px}';
  document.head.appendChild(s);
}
export async function segundaChance(){
  const el=$('agora');if(!el)return;
  const k=String(S.ultima||'')+(S.demo?'·d':'')+'|'+pausados().map(x=>x.n+x.em).join(',');
  if(k!==chave){chave=k;res=null;if(correndo)await correndo.catch(()=>{});
    correndo=calcular().then(r=>{res=r}).catch(()=>{res={L:[],ex:false}}).finally(()=>{correndo=null});await correndo}
  else if(correndo)await correndo;
  if(!res)return;
  const velha=el.querySelector(':scope>.sfaixa');
  if(!res.L.length){if(velha)velha.remove();return}
  const kk=res.L.map(o=>o.n+':'+o.motivos.map(m=>m.k).join('')).join('|');
  if(velha){if(velha.dataset.k===kk)return;velha.remove()}
  css();
  const t=document.createElement('div');t.innerHTML=faixaH(res.L,{exemplo:res.ex});const f=t.firstElementChild;f.dataset.k=kk;
  const ant=el.querySelector(':scope>.cfaixa')||el.querySelector(':scope>.gfaixa');
  if(ant)ant.after(f);else el.insertBefore(f,el.firstChild);
}
export function ligarSegunda(){
  if(document.body.dataset.segLig)return;document.body.dataset.segLig='1';
  const el=$('agora');
  if(el){let h=0;new MutationObserver(()=>{clearTimeout(h);h=setTimeout(()=>segundaChance().catch(()=>{}),80)}).observe(el,{childList:true})}
  segundaChance().catch(()=>{});
}
