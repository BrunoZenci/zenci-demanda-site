// Mapa de calor da procura: 12 meses por país (dossiê). Lê mensal_paises do produto aberto
// ({"US":{"ate":"2026-10","v":[12 meses]},...}, gravado pelo robô a cada medição de volume).
// Cada linha é pintada contra o melhor mês do próprio país: mostra a sazonalidade e quem está crescendo.
import {S,ALVOS,EUROPA} from './state.js';
import {$,esc,fmt,short} from './util.js';
import {pctTxt} from './stats.js?v=14';

const MESES=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
const MESES_LONGOS=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const CURTO={US:'EUA',GB:'Reino Unido',CA:'Canadá',AU:'Austrália',NZ:'Nova Zelândia',IE:'Irlanda',DE:'Alemanha',FR:'França',IT:'Itália',ES:'Espanha',NL:'Holanda',BE:'Bélgica',SE:'Suécia',NO:'Noruega',DK:'Dinamarca',CH:'Suíça',AT:'Áustria',BR:'Brasil',IN:'Índia',PH:'Filipinas'};
const nomeCurto=cc=>CURTO[cc]||cc;
const MINI={'Reino Unido':'R. Unido','Nova Zelândia':'N. Zelândia','Tier 1 (soma)':'Tier 1','Dinamarca':'Dinam.','Filipinas':'Filip.'};
const idx=a=>{const m=/^(\d{4})-(\d{2})$/.exec(a||'');return m?(+m[1])*12+(+m[2])-1:null};

const cache=new Map();
async function mensalPaises(n){
  if(cache.has(n))return cache.get(n);
  let r=null;
  if(S.demo){const d=await import('./demo.js?v=10');r=d.demoMensalPaises?d.demoMensalPaises(n):null}
  else if(S.sb&&S.meta[n]&&S.meta[n].id!=null){
    const{data,error}=await S.sb.from('produtos').select('mensal_paises').eq('id',S.meta[n].id).limit(1);
    if(error)throw error;
    r=(data&&data[0]&&data[0].mensal_paises)||null;
  }
  cache.set(n,r);return r;
}

// alinha os países no mesmo calendário (cada um pode ter sido medido num mês diferente)
export function montar(mp){
  const ok=Object.entries(mp||{}).filter(([,s])=>s&&Array.isArray(s.v)&&s.v.length&&idx(s.ate)!=null);
  if(!ok.length)return null;
  // ultimo mes = o mais comum entre as GEOs Tier 1 (um pais medido antes ou depois nao puxa o calendario)
  const base=ok.filter(([cc])=>ALVOS.includes(cc)).length?ok.filter(([cc])=>ALVOS.includes(cc)):ok;
  const cnt=new Map();for(const[,s]of base){const k=idx(s.ate);cnt.set(k,(cnt.get(k)||0)+1)}
  const fim=[...cnt].sort((a,b)=>b[1]-a[1]||b[0]-a[0])[0][0];
  const linhas=ok.map(([cc,s])=>{
    // coluna j = mes (fim-11+j); a serie do pais termina em idx(ate)
    const v=s.v.slice(-12),al=Array.from({length:12},(_,j)=>{const m=fim-11+j,k=v.length-1-(idx(s.ate)-m);return k>=0&&k<v.length&&m<=idx(s.ate)?Math.max(0,+v[k]||0):null});
    const vals=al.filter(x=>x!=null);
    return{cc,v:al,tot:vals.reduce((a,b)=>a+b,0),max:Math.max(0,...vals)};
  }).filter(r=>r.tot>0);
  return{fim,linhas};
}
const media=a=>{const b=a.filter(x=>x!=null);return b.length?b.reduce((p,q)=>p+q,0)/b.length:null};
// ultimo trimestre x trimestre anterior
function variacao(v){
  const a=media(v.slice(9,12)),b=media(v.slice(6,9));
  if(a==null||b==null||Math.max(a,b)<100||!b)return null;
  return(a-b)/b*100;
}
const rotMes=(fim,j,ano)=>{const m=fim-11+j;return MESES[m%12]+(ano?'/'+String(Math.floor(m/12)).slice(2):'')};

// "Vem aí" (como a sazonalidade dos buscadores de tendência gringos): os próximos 3 meses do calendário,
// no ano passado, contra o resto do ano. É o que aconteceu, não previsão. Se o resto do ano subiu ou caiu
// muito, fica de fora: com um ano só de dado, a tendência se passaria por época forte ou fraca.
export function vemAi(v,fim,hoje=new Date()){
  const m0=hoje.getFullYear()*12+hoje.getMonth(),js=[0,1,2].map(k=>m0+k-12-(fim-11));
  if(js.some(j=>j<0||j>11||v[j]==null))return null;
  const resto=v.map((x,j)=>[j,x]).filter(([j,x])=>x!=null&&!js.includes(j));
  if(resto.length<7)return null;
  const med=resto.reduce((a,[,x])=>a+x,0)/resto.length;if(med<100)return null;
  const mj=resto.reduce((a,[j])=>a+j,0)/resto.length;
  const incl=resto.reduce((a,[j,x])=>a+(j-mj)*(x-med),0)/resto.reduce((a,[j])=>a+(j-mj)**2,0);
  if(Math.abs(incl*11/med)>.3)return null;   // o resto do ano nao ficou estavel
  const p=(js.reduce((a,j)=>a+v[j],0)/3-med)/med*100;
  if(Math.abs(p)<15)return null;
  const de=`de ${MESES[m0%12]} a ${MESES[(m0+2)%12]}`,q=pctTxt(Math.abs(p)).replace(/^\+/,'');
  return p>0?`🗓️ Vem aí época forte: no ano passado, ${de} a procura ficou ${q} acima do resto do ano nas GEOs Tier 1.`
    :`🗓️ Vem aí época fraca: no ano passado, ${de} a procura ficou ${q} abaixo do resto do ano. Conta com menos busca nesses meses.`;
}

function leituras(t1,linhas,fim){
  const out=[],mes=j=>rotMes(fim,j,true),abs=p=>pctTxt(Math.abs(p)).replace(/^\+/,'');
  if(t1&&t1.max>=300){
    const v=t1.v,ok=v.map((x,j)=>[x,j]).filter(([x])=>x!=null);
    const[pv,pj]=ok.reduce((a,b)=>b[0]>a[0]?b:a),[mv,mj]=ok.reduce((a,b)=>b[0]<a[0]?b:a);
    const d=variacao(v),r=mv?pv/mv:null,vezes=r?(r<1.95?`${String(Math.round(r*10)/10).replace('.',',')}x`:`cerca de ${fmt(r)}x`):'';
    if(pj>=10&&d!=null&&d>=25)out.push(`📈 Na subida: o mês mais forte dos últimos 12 foi ${mes(pj)} (${short(pv)} buscas)${mv>=100?`, ${vezes} o mais fraco (${mes(mj)})`:''}.`);
    else if(pj<=1&&d!=null&&d<=-25)out.push(`📉 Na descida: o mês mais forte foi ${mes(pj)} (${short(pv)} buscas) e a procura vem caindo desde então.`);
    else if(r&&r>=1.6&&mv>=100)out.push(`📅 Varia bastante: pico em ${mes(pj)} (${short(pv)} buscas), ${vezes} o mês mais fraco (${mes(mj)}).`);
    else if(r&&r<1.3)out.push(`📅 Procura constante: entre ${short(mv)} e ${short(pv)} buscas/mês nas GEOs Tier 1 nos últimos 12 meses.`);
    const med=media(v),ult=v[11];
    if(ult!=null&&med){const p=(ult-med)/med*100;if(Math.abs(p)>=15)out.push(`${p>0?'🔥':'🧊'} Em ${mes(11)}, a procura ficou ${abs(p)} ${p>0?'acima':'abaixo'} da média dos 12 meses.`)}
    const vem=vemAi(v,fim);if(vem)out.push(vem);
  }
  // so pais que aparece no mapa e com procura de verdade no trimestre
  const cand=linhas.map(r=>({...r,d:variacao(r.v),q:media(r.v.slice(9,12))})).filter(r=>r.d!=null&&r.q>=200);
  const sobe=cand.filter(r=>r.d>=25).sort((a,b)=>b.d-a.d)[0],cai=cand.filter(r=>r.d<=-25).sort((a,b)=>a.d-b.d)[0];
  if(sobe&&cand.length>1)out.push(`🚀 Crescendo mais rápido: ${nomeCurto(sobe.cc)}, ${pctTxt(sobe.d)} no último trimestre contra o anterior.`);
  if(cai)out.push(`⚠️ Esfriando: ${nomeCurto(cai.cc)}, ${pctTxt(cai.d)} no último trimestre contra o anterior.`);
  return out;
}

function cor(t,af){
  if(t==null)return'';
  if(af)return`background:hsla(268,30%,62%,${(.1+.55*t).toFixed(2)})`;
  return`background:hsla(${(330+70*t).toFixed(0)},96%,${(34+28*t).toFixed(0)}%,${(.16+.84*t).toFixed(2)})`;
}

export async function renderSazonal(n){
  const box=$('dSaz');if(!box)return;
  if(!S.temMensal){box.innerHTML='';return}
  box.innerHTML=`<div class="saz"><div class="sh"><b>Mês a mês por país</b></div><p class="count" style="margin:0">Carregando os 12 meses…</p></div>`;
  let mp;try{mp=await mensalPaises(n)}catch(e){console.error(e);mp=null}
  if(S.aberto!==n)return;
  const M=montar(mp);
  if(!M){box.innerHTML=`<div class="saz"><div class="sh"><b>Mês a mês por país</b></div><p class="count" style="margin:0">Os 12 meses por país desse produto entram na próxima medição de volume.</p></div>`;return}
  const{fim}=M;
  const grupo=cc=>ALVOS.includes(cc)?'t1':S.noise.has(cc)?'af':EUROPA.includes(cc)?'eu':null;
  const L=M.linhas.map(r=>({...r,g:grupo(r.cc)})).filter(r=>r.g);
  const ord=g=>L.filter(r=>r.g===g).sort((a,b)=>b.tot-a.tot);
  const t1=ord('t1'),eu=ord('eu'),af=ord('af');
  const soma=t1.length?{cc:'T1',v:Array.from({length:12},(_,j)=>{const xs=t1.map(r=>r.v[j]).filter(x=>x!=null);return xs.length?xs.reduce((a,b)=>a+b,0):null})}:null;
  if(soma){const vs=soma.v.filter(x=>x!=null);soma.max=Math.max(0,...vs);soma.tot=vs.reduce((a,b)=>a+b,0)}
  const EU_MAX=4,euV=eu.slice(0,EU_MAX);
  const ins=leituras(soma,[...t1,...euV],fim);
  const cab=`<div class="szr szh"><span class="szn"></span>${Array.from({length:12},(_,j)=>{const m=fim-11+j;return`<span class="szm${m%12===0?' ano':''}${j===11?' ult':''}">${MESES[m%12]}${m%12===0?`<small>${String(Math.floor(m/12)).slice(2)}</small>`:''}</span>`}).join('')}<span class="szv">últ. mês</span></div>`;
  const linha=(r,rot,cls='')=>{
    const af=r.g==='af',pouca=r.max<50,d=variacao(r.v);
    const cells=r.v.map((x,j)=>{const t=x==null||!r.max?null:x/r.max;return`<i class="szc${j===11?' ult':''}" style="${cor(t,af)}${pouca&&t!=null?';opacity:.45':''}" data-sz="${esc(rot)}|${esc(rotMes(fim,j,true))}|${x==null?'':x}"></i>`}).join('');
    const ult=r.v[11];
    return`<div class="szr${cls}${af?' af':''}"><span class="szn" title="${esc(rot)}">${MINI[rot]?`<span class="lg">${esc(rot)}</span><span class="sm">${esc(MINI[rot])}</span>`:esc(rot)}</span>${cells}<span class="szv"><b>${ult==null?'—':short(ult)}</b>${d!=null&&Math.abs(d)>=10?`<em class="${d>0?'up':'dn'}">${d>0?'▲':'▼'}${esc(pctTxt(d).replace(/^[+−]/,''))}</em>`:''}</span></div>`;
  };
  const sep=t=>`<div class="szg">${t}</div>`;
  const body=(soma&&t1.length>1?linha({...soma,g:'t1'},'Tier 1 (soma)',' tot'):'')
    +t1.map(r=>linha(r,nomeCurto(r.cc))).join('')
    +(euV.length?sep(`Europa${eu.length>EU_MAX?` · ${eu.length-EU_MAX} ${eu.length-EU_MAX===1?'país menor fica':'países menores ficam'} de fora`:''}`)+euV.map(r=>linha(r,nomeCurto(r.cc))).join(''):'')
    +(af.length?sep('Busca de afiliado (não compra)')+af.map(r=>linha(r,nomeCurto(r.cc))).join(''):'');
  const resumo=ins.length?ins.join(' '):'Procura mês a mês por país.';
  box.innerHTML=`<div class="saz"><div class="sh"><b>Mês a mês por país · 12 meses</b><span class="szleg"><i></i>fraco<i class="f"></i>forte</span></div>
    ${ins.length?`<ul class="szins">${ins.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`:''}
    <div class="szt" role="img" aria-label="${esc(resumo)}">${cab}${body}</div>
    <p class="szread" aria-live="polite">Cada linha compara o país com o melhor mês dele: mais claro = mais procura. ${matchMedia('(hover:hover)').matches?'Passa o mouse':'Toca'} num quadrinho pra ver o número.</p></div>`;
}

// leitura do quadrinho (mouse ou toque)
export function ligarSazonal(){
  const box=$('dSaz');if(!box)return;
  const ler=e=>{
    const c=e.target.closest('[data-sz]');if(!c)return;
    const[pais,mes,v]=c.dataset.sz.split('|');const r=box.querySelector('.szread');if(!r)return;
    box.querySelectorAll('.szc.on').forEach(x=>x.classList.remove('on'));c.classList.add('on');
    r.textContent=v===''?`${pais} · ${mes}: sem medição`:`${pais} · ${mes}: ${fmt(+v)} buscas`;
  };
  box.addEventListener('pointerover',ler);box.addEventListener('click',ler);
}
