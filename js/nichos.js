// Nichos lado a lado (como o "Niche Hunter" dos buscadores de produto gringos): espaço, procura, concorrência,
// clique e comissão de cada nicho, com os filtros de agora (menos o nicho escolhido). Toca num nicho pra ver os produtos.
import {S} from './state.js';
import {esc,fmt,short,usd,nf,pl,cname} from './util.js';
import {tend3m,pctTxt} from './stats.js?v=14';
import {nichoDe,rotuloNicho} from './nicho.js';
import {sparkSvg} from './spark.js';

const mediana=a=>{if(!a.length)return null;const b=[...a].sort((x,y)=>x-y),k=b.length>>1;return b.length%2?b[k]:(b[k-1]+b[k])/2};
const FIM=new Set(['outros','ecom']);   // sem nicho definido: sempre no fim

// R: produtos que passam nos filtros; cc: pais escolhido; vp(x): procura (do pais ou Tier 1); cp(x): CPC de referencia
export function resumoNichos(R,{cc,vp,cp}){
  const G=new Map();
  for(const x of R){
    const k=nichoDe(x.n,x.m);
    const g=G.get(k)||{k,n:0,g:0,proc:0,per:[],cpc:[],pay:[],lanc:0,men:new Map()};
    g.n++;if(x.v[0]==='g')g.g++;
    g.proc+=vp(x)||0;
    const d=cc?S.products[x.n].c[cc]:null;
    const per=cc?(d&&d.ads!=null&&(d.vol||0)>0?(d.vol||0)/(d.ads+1):null):(x.s.best?x.s.best.per:null);
    if(per!=null)g.per.push(per);
    const c=cp(x);if(c&&c.cpc>0)g.cpc.push(c.cpc);
    if(+x.m.payout>0)g.pay.push(+x.m.payout);
    if(S.saia.has(x.n))g.lanc++;
    const t=x.m.mensal;
    if(t&&Array.isArray(t.v)&&t.v.length>=6&&/^\d{4}-\d{2}$/.test(t.ate||'')){const s=g.men.get(t.ate)||[0,0,0,0,0,0];t.v.slice(-6).forEach((y,i)=>s[i]+=Math.max(0,+y||0));g.men.set(t.ate,s)}
    G.set(k,g);
  }
  return[...G.values()].map(g=>{
    // procura mes a mes do nicho: soma dos produtos medidos no mesmo calendario (o mais comum)
    const[ate,v]=[...g.men].sort((a,b)=>b[1].reduce((p,q)=>p+q,0)-a[1].reduce((p,q)=>p+q,0))[0]||[];
    const m=ate?{mensal:{ate,v}}:null;
    return{...g,per:mediana(g.per),cpc:mediana(g.cpc),pay:mediana(g.pay),m,t:m?tend3m(m):null};
  }).sort((a,b)=>FIM.has(a.k)-FIM.has(b.k)||b.g-a.g||b.proc-a.proc);
}

export function nichosH(R,o){
  const N=resumoNichos(R,o);
  if(!N.length)return`<div class="empty"><h3>Nenhum produto com esses filtros</h3><p>Tira algum filtro pra ver os nichos lado a lado.</p></div>`;
  const onde=o.cc?cname(o.cc):'GEOs Tier 1';
  const lin=g=>{
    const pg=g.n?Math.round(g.g/g.n*100):0,t=g.t&&g.t.k!=='pouca'&&g.t.pct!=null?g.t:null;
    return`<button type="button" class="nrow${S.nicho===g.k?' on':''}" data-nicho="${esc(g.k)}">
      <span class="nnm"><strong>${esc(rotuloNicho(g.k))}</strong><small>${fmt(g.n)} ${pl(g.n,'produto')}${S.nicho===g.k?' · escolhido':''}</small></span>
      <span class="nc" data-l="Vale testar"><b>${fmt(g.g)}</b><i class="nbar" aria-hidden="true"><i style="width:${pg}%"></i></i><small>${pg}% do nicho</small></span>
      <span class="nc" data-l="Procura"><b>${short(g.proc)} ${g.m&&!o.cc?sparkSvg(g.m,44,14):''}</b><small>${t&&!o.cc?`${t.k==='up'?'▲':t.k==='down'?'▼':'▬'} ${esc(pctTxt(t.pct))} em 3 meses`:`buscas/mês · ${esc(onde)}`}</small></span>
      <span class="nc" data-l="Busca/anunc."><b>${g.per!=null?fmt(g.per):'—'}</b><small>mediana</small></span>
      <span class="nc" data-l="CPC"><b>${g.cpc!=null?`US$ ${usd(g.cpc)}`:'—'}</b><small>mediano</small></span>
      <span class="nc" data-l="Comissão"><b>${g.pay!=null?`US$ ${nf(g.pay,0)}`:'—'}</b><small>mediana</small></span>
      <span class="nc" data-l="Lançamentos"><b>${g.lanc?fmt(g.lanc):'—'}</b><small>🚀 recentes</small></span>
    </button>`;
  };
  return`<p class="nint">Cada nicho com os filtros de agora${S.nicho?' (o nicho escolhido não conta aqui)':''}, em ${esc(onde)}. Ordem: mais produtos Vale testar primeiro. Toca num nicho pra ver os produtos dele.</p>
    <div class="nhead" aria-hidden="true"><span>Nicho</span><span>Vale testar</span><span>Procura</span><span>Buscas por anunciante</span><span>CPC</span><span>Comissão</span><span>Lançamentos</span></div>${N.map(lin).join('')}`;
}
