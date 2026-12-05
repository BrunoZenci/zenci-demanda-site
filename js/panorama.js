// Panorama do mercado: o radar inteiro resumido em 3 quadros. Nichos com a procura subindo ou caindo
// (soma da procura mês a mês dos produtos do nicho, GEOs Tier 1), países Tier 1 com mais produtos com
// folga pra anunciar e plataformas com mais ofertas "Vale testar". Tudo calculado aqui, da coleta atual.
import {S,ALVOS} from './state.js';
import {$,esc,fmt,short,usd,cname,pl} from './util.js';
import {pctTxt,tend3m} from './stats.js?v=12';
import {nichoDe,rotuloNicho} from './nicho.js';
import {carregarConc,cardConc} from './concorrentes.js';

const idx=a=>{const m=/^(\d{4})-(\d{2})$/.exec(a||'');return m?(+m[1])*12+(+m[2])-1:null};
const MESES=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
const media=a=>a.reduce((p,q)=>p+q,0)/a.length;
const mediana=a=>{if(!a.length)return null;const b=[...a].sort((x,y)=>x-y),k=b.length>>1;return b.length%2?b[k]:(b[k-1]+b[k])/2};

// L: linhas do tipo escolhido (todos os nichos)
function nichos(L){
  const ates=new Map();
  for(const x of L){const t=x.m.mensal;if(t&&Array.isArray(t.v)&&t.v.length>=6&&idx(t.ate)!=null)ates.set(t.ate,(ates.get(t.ate)||0)+1)}
  if(!ates.size)return null;
  const ate=[...ates].sort((a,b)=>b[1]-a[1])[0][0];
  const G=new Map();
  for(const x of L){
    const t=x.m.mensal;if(!t||t.ate!==ate||!Array.isArray(t.v)||t.v.length<6)continue;
    const k=nichoDe(x.n,x.m);if(k==='outros'||k==='ecom')continue;
    const g=G.get(k)||{k,v:[0,0,0,0,0,0],n:0};t.v.slice(-6).forEach((y,i)=>g.v[i]+=Math.max(0,+y||0));g.n++;G.set(k,g);
  }
  const fim=idx(ate);
  // demonstracao tem 1 produto por nicho: la o minimo cai pra mostrar o quadro
  const minN=S.demo?1:3,minV=S.demo?1000:3000;
  // mesma regra do selo do produto (escalando / em queda): ultimo mes x mediana de 3 meses antes, esfriando se caiu do pico
  const L2=[...G.values()].filter(g=>g.n>=minN&&media(g.v.slice(3))>=minV).map(g=>{const t=tend3m({mensal:{ate,v:g.v}});return{...g,t,pct:t&&t.pct,agora:g.v[5]}}).filter(g=>g.t&&g.pct!=null);
  return{meses:Array.from({length:6},(_,i)=>MESES[(fim-5+i)%12]),sobe:L2.filter(g=>g.t.k==='up').sort((a,b)=>b.pct-a.pct).slice(0,4),cai:L2.filter(g=>g.t.k==='down').sort((a,b)=>a.pct-b.pct).slice(0,3),todos:L2.length};
}
function paises(L){
  return ALVOS.map(cc=>{
    let g=0,y=0;const cpcs=[];
    for(const x of L){
      const d=S.products[x.n].c[cc];if(!d||d.ads==null||(d.vol||0)<S.th.m)continue;
      const per=(d.vol||0)/(d.ads+1);
      if(d.ads===0||per>=S.th.g){g++;if(d.cpc>0)cpcs.push(d.cpc)}else if(per>=S.th.y)y++;
    }
    return{cc,g,y,cpc:mediana(cpcs)};
  }).filter(r=>r.g||r.y).sort((a,b)=>b.g-a.g||b.y-a.y);
}
function plataformas(L){
  const P=new Map();
  for(const x of L){
    const p=x.m.plataforma;if(!p||/^(lista|pedido de cliente)$/i.test(p))continue;
    const r=P.get(p)||{p,g:0,tot:0,pay:[]};r.tot++;if(x.v[0]==='g'){r.g++;if(x.m.payout)r.pay.push(+x.m.payout)}P.set(p,r);
  }
  return[...P.values()].filter(r=>r.g).sort((a,b)=>b.g-a.g||b.tot-a.tot).slice(0,5).map(r=>({...r,pay:mediana(r.pay)}));
}

const barras=v=>{const mx=Math.max(...v,1);return`<span class="pbars" aria-hidden="true">${v.map((y,i)=>`<i style="height:${Math.max(8,y/mx*100)}%"${i>2?' class="r"':''}></i>`).join('')}</span>`};

// L: linhas na tela (tipo + nicho); Ltipo: todas do tipo escolhido (o quadro de nichos ignora o filtro de nicho)
export function renderPanorama(L,Ltipo){
  const box=$('pano');if(!box)return;
  if(!L.some(x=>x.s.tot)){box.hidden=true;return}
  const N=S.temMensal?nichos(Ltipo):null,P=paises(L),F=plataformas(L);
  if(!(N&&(N.sobe.length||N.cai.length))&&!P.length&&!F.length){box.hidden=true;return}
  box.hidden=false;
  const linhaN=g=>`<li><button type="button" data-pn="nicho:${esc(g.k)}"><span class="pnm">${esc(rotuloNicho(g.k))}<small>${fmt(g.n)} ${pl(g.n,'produto')} · ${short(g.agora)} buscas em ${esc(N.meses[5])}</small></span>${barras(g.v)}<em class="${g.pct>0?'up':'dn'}">${esc(pctTxt(g.pct))}</em></button></li>`;
  const cardN=N&&(N.sobe.length||N.cai.length)?`<div class="pcard n"><h3>Nichos <span class="grad">esquentando</span></h3><p>Procura de ${esc(N.meses[5])} contra os 3 meses antes, somando os produtos do nicho nas GEOs Tier 1 (mesma regra do “escalando” do produto).</p>
    <ol>${N.sobe.map(linhaN).join('')||'<li class="pvazio">Nenhum nicho escalando agora (+25% ou mais).</li>'}</ol>${N.cai.length?`<p class="pesf">Esfriando</p><ol>${N.cai.map(linhaN).join('')}</ol>`:''}</div>`:'';
  const mx=Math.max(...P.map(r=>r.g+r.y),1);
  const cardP=P.length?`<div class="pcard p"><h3>Onde tem <span class="grad">espaço</span></h3><p>Produtos com folga pra anunciar em cada país${S.nicho?` (${esc(rotuloNicho(S.nicho))})`:''}: procura de ${fmt(S.th.m)}+ buscas e ${fmt(S.th.g)}+ buscas por anunciante.</p>
    <ol>${P.map(r=>`<li><button type="button" data-pn="pais:${r.cc}"><span class="pnm">${esc(cname(r.cc))}<small>${r.cpc!=null?`CPC mediano US$ ${usd(r.cpc)}`:'sem CPC medido'}</small></span><span class="pbar" aria-hidden="true"><i class="g" style="width:${r.g/mx*100}%"></i><i class="y" style="width:${r.y/mx*100}%"></i></span>${r.g?`<em><b>${fmt(r.g)}</b> com folga</em>`:`<em class="cau"><b>${fmt(r.y)}</b> com cautela</em>`}</button></li>`).join('')}</ol>
    <p class="pleg"><i class="g"></i>com folga <i class="y"></i>com cautela</p></div>`:'';
  const cardF=F.length?`<div class="pcard f"><h3>Plataformas <span class="grad">com folga</span></h3><p>Quantas ofertas de cada plataforma estão com selo Vale testar${S.nicho?` em ${esc(rotuloNicho(S.nicho))}`:''} nesta coleta.</p>
    <ol>${F.map(r=>`<li><button type="button" data-pn="plat:${esc(r.p)}"><span class="pnm">${esc(r.p)}<small>${fmt(r.tot)} no radar${r.pay?` · comissão ~US$ ${fmt(r.pay)}`:''}</small></span><em><b>${fmt(r.g)}</b> Vale testar</em></button></li>`).join('')}</ol></div>`:'';
  box.innerHTML=`<div class="wrap"><div class="phead"><h2>Panorama <span class="grad">do mercado</span></h2><p>O radar inteiro num olhar. Toca numa linha pra filtrar a lista.</p></div><div class="pngrid">${cardN}${cardP}${cardF}${cardConc()}</div></div>`;
  // anuncios chegam depois (leve, uma vez so): troca o "carregando" pelo quadro
  if(!S.dom)carregarConc().then(()=>{const el=$('pConc');if(el)el.outerHTML=cardConc()});
}
