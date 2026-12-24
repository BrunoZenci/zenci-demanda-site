// A procura do mês que vem (ideia 126): o robô já grava 12 meses de procura por país (mensal_paises, a mesma
// base do mapa de calor do dossiê). O mesmo mês do ano passado diz o que vem: se a procura do produto no país
// subiu 25%+ do mês de agora pro próximo no ano passado, quem monta agora pega a alta antes dos outros; se caiu
// 25%+, o teste começa com menos busca. Pesa o O que anunciar agora e diz o porquê. Só lê o que o banco já tem.
import {S} from './state.js';
import {fmt,emPais} from './util.js';

const MES=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const idx=a=>{const m=/^([0-9]{4})-([0-9]{2})$/.exec(a||'');return m?(+m[1])*12+(+m[2])-1:null};
const MIN=500;   // procura pequena demais pra ler mês a mês

// mp {cc:{ate,v:[12 meses]}} -> {pct, de, para, va, vb} do mês de agora pro próximo, no ano passado; ou null
export function saltoProxMes(mp,cc,hoje=new Date()){
  const s=mp&&mp[cc];if(!s||!Array.isArray(s.v)||!s.v.length)return null;
  const fim=idx(s.ate);if(fim==null)return null;
  const agora=hoje.getUTCFullYear()*12+hoje.getUTCMonth(),a=agora-12,b=a+1,ini=fim-s.v.length+1;
  if(a<ini||b>fim)return null;
  const va=Math.max(0,+s.v[a-ini]||0),vb=Math.max(0,+s.v[b-ini]||0);
  if(Math.max(va,vb)<MIN||!va)return null;
  return{pct:Math.round((vb-va)/va*100),de:MES[a%12],para:MES[b%12],va,vb};
}
export const pesoSazon=z=>!z?1:z.pct>=25?1.12:z.pct<=-25?.88:1;
export function motivoSazon(z,cc){
  if(!z||Math.abs(z.pct)<25)return null;
  const em=emPais(cc);
  return z.pct>0
    ?['b',`Mês que vem: no ano passado a procura ${em} subiu ${fmt(z.pct)}% de ${z.de} pra ${z.para}. Montando agora, o teste aprende antes da alta e dos outros afiliados chegarem.`]
    :['a',`Mês que vem: no ano passado a procura ${em} caiu ${fmt(Math.abs(z.pct))}% de ${z.de} pra ${z.para}. Se for testar agora, vai com verba curta ou espera o mês seguinte.`];
}

// cache por produto; lê em lote só os que faltam. Devolve true se chegou dado novo de algum.
const MP=new Map(),LENDO=new Set();
export const sazonDe=n=>MP.get(n)||null;
export async function lerSazon(ns,{demo=S.demo,meta=S.meta,sb=S.sb}={}){
  const falta=[...new Set(ns||[])].filter(n=>n&&!MP.has(n)&&!LENDO.has(n)&&meta&&meta[n]);
  if(!falta.length)return false;
  falta.forEach(n=>LENDO.add(n));
  let novo=false;
  try{
    if(demo){
      const d=await import('./demo.js?v=19');
      for(const n of falta){const mp=d.demoMensalPaises?d.demoMensalPaises(n):null;MP.set(n,demoAjuste(n,mp));if(mp)novo=true}
    }else if(sb){
      const ids=falta.map(n=>meta[n].id).filter(x=>x!=null);
      const{data,error}=ids.length?await sb.from('produtos').select('id,mensal_paises').in('id',ids):{data:[]};
      if(error)throw error;
      const porId=new Map((data||[]).map(r=>[String(r.id),r.mensal_paises||null]));
      for(const n of falta){const mp=porId.get(String(meta[n].id))||null;MP.set(n,mp);if(mp)novo=true}
    }
  }finally{falta.forEach(n=>LENDO.delete(n))}
  return novo;
}
// demo: o Exemplo Slim (emagrecimento) sobe no mês seguinte, como a virada do ano costuma fazer nesse nicho
function demoAjuste(n,mp,hoje=new Date()){
  if(!mp||n!=='Exemplo Slim'||!mp.US)return mp;
  const s=mp.US,fim=idx(s.ate),ini=fim-s.v.length+1,b=hoje.getUTCFullYear()*12+hoje.getUTCMonth()-11;
  if(b<ini||b>fim)return mp;
  const v=s.v.slice();v[b-ini]=Math.round(v[b-ini]*1.45/10)*10;
  return{...mp,US:{...s,v}};
}
