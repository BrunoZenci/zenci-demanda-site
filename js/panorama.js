// Panorama do mercado: o radar inteiro resumido em 4 quadros. Nichos com a procura subindo ou caindo
// (soma da procura mês a mês dos produtos do nicho, GEOs Tier 1), países Tier 1 com mais produtos com
// folga pra anunciar, plataformas com mais ofertas "Vale testar" e as copies de referência do momento.
// Tudo calculado aqui, da coleta atual.
import {S,ALVOS} from './state.js';
import {$,esc,fmt,short,usd,cname,pl} from './util.js';
import {pctTxt,tend3m} from './stats.js?v=14';
import {nichoDe,rotuloNicho} from './nicho.js';
import {porqueRef,tecObj} from './referencia.js?v=13';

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

// Copies de referência (robo/campeao.py): o anúncio de quem segue pagando clique nos produtos do recorte,
// Vale testar primeiro, depois o texto há mais tempo no ar. Toca e abre o produto direto na copy e nas páginas.
const ORDEM={g:0,y:1,r:2};
function referencias(L){
  const c=x=>x.m.campeao;
  return L.filter(x=>c(x)&&c(x).t&&c(x).dom)
    .sort((a,b)=>(ORDEM[a.v[0]]??3)-(ORDEM[b.v[0]]??3)||(c(b).dias||0)-(c(a).dias||0)||(c(b).p||[]).length-(c(a).p||[]).length||a.n.localeCompare(b.n))
    .slice(0,5);
}
const SELO={g:'Vale testar',y:'Com cautela',r:'Saturado'};

// O que as paginas de referencia usam (robo/tecnologia.py, lido no print): por grupo, as ferramentas que mais
// aparecem nas paginas de referencia dos produtos do recorte. Conta pagina por produto (o mesmo site em 2 produtos conta 2).
const GRUPOS=[['pagina','Construtor da página'],['video','Player de vídeo'],['checkout','Checkout'],['rastreio','Rastreio']];
export function ferramentas(L){
  let tot=0;const C={};
  for(const x of L){
    const c=x.m&&x.m.campeao;if(!c||!c.dom)continue;
    const vistos=new Set();
    for(const pg of [c,...(Array.isArray(c.pg)?c.pg:[])]){
      if(!pg||!pg.dom||vistos.has(pg.dom))continue;vistos.add(pg.dom);
      const t=tecObj(x.m.prints,pg);if(!t)continue;tot++;
      for(const g in t)for(const f of t[g]){C[g]=C[g]||new Map();C[g].set(f,(C[g].get(f)||0)+1)}
    }
  }
  if(tot<3)return null;
  const linhas=GRUPOS.map(([g,rot])=>({g,rot,top:[...(C[g]||new Map())].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,3)})).filter(r=>r.top.length);
  return linhas.length?{tot,linhas}:null;
}

// dois quadros por coluna, sem buraco: o mais alto vai pra coluna mais baixa (altura estimada pelas linhas)
// e a coluna do quadro de nichos fica na esquerda
function colunas(cards){
  const col=[[],[]],h=[0,0];
  [...cards].filter(c=>c.html).sort((a,b)=>b.h-a.h).forEach(c=>{const i=h[0]<=h[1]?0:1;col[i].push(c);h[i]+=c.h});
  if(col[1].some(c=>c.k==='n'))col.reverse();
  return col.map(cs=>cs.sort((a,b)=>a.o-b.o).map(c=>c.html).join('')).filter(Boolean).map(x=>`<div class="pcol">${x}</div>`).join('');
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
  const R=referencias(L);
  const cardR=R.length?`<div class="pcard r"><h3>Copies de <span class="grad">referência</span></h3><p>O anúncio de quem segue pagando clique${S.nicho?` em ${esc(rotuloNicho(S.nicho))}`:''}: mesmo texto há mais tempo, em mais países, mais no topo. Sem “site oficial”, urgência falsa ou promessa. Toca pra ver a página e montar a tua.</p>
    <ol>${R.map(x=>{const c=x.m.campeao,pq=porqueRef(c);return`<li><button type="button" data-pn="ref:${esc(x.n)}"><span class="pnm">${esc(x.n)}<small class="pq">“${esc(c.t)}”</small><small>${esc(c.dom)}${pq?` · ${esc(pq)}`:''}</small></span><em class="s${esc(x.v[0])}">${esc(SELO[x.v[0]]||'')}</em></button></li>`}).join('')}</ol></div>`:'';
  const T=ferramentas(L);
  const cardT=T?`<div class="pcard t"><h3>O que as páginas <span class="grad">que rodam</span> usam</h3><p>Ferramentas que o robô viu nas ${fmt(T.tot)} páginas de referência${S.nicho?` de ${esc(rotuloNicho(S.nicho))}`:''} quando tirou o print. Norte pra montar a tua, não regra: o que vende é a oferta e a página.</p>
    <ol>${T.linhas.map(r=>`<li><div class="prow"><span class="pnm">${esc(r.rot)}<small>${r.top.map(([f,n])=>`${esc(f)} em ${fmt(n)} de ${fmt(T.tot)}`).join(' · ')}</small></span></div></li>`).join('')}</ol></div>`:'';
  const nN=N?N.sobe.length+N.cai.length:0;
  const grade=colunas([{k:'n',o:0,html:cardN,h:120+nN*66+(N&&N.cai.length?32:0)},{k:'p',o:1,html:cardP,h:130+P.length*56},
    {k:'f',o:2,html:cardF,h:110+F.length*64},{k:'r',o:3,html:cardR,h:140+R.length*84},{k:'t',o:4,html:cardT,h:T?120+T.linhas.length*60:0}]);
  box.innerHTML=`<div class="wrap"><div class="phead"><h2>Panorama <span class="grad">do mercado</span></h2><p>O radar inteiro num olhar. Toca numa linha pra filtrar a lista ou abrir o produto.</p></div><div class="pngrid">${grade}</div></div>`;
}
