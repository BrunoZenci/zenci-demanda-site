// Mapa da procura no mundo: a procura mensal do Google (Planejador de palavras-chave) somada por país,
// mês a mês, dos produtos que estão na tela (respeita o tipo e o nicho escolhidos). A animação passa pelos
// 12 meses: o tamanho da bolha é a procura do mês e a cor diz se o país está esquentando (+25% contra a
// mediana dos 3 meses antes), estável ou esfriando (-20%). Lê mensal_paises (o mesmo do mapa de calor do
// dossiê), uma vez só, quando a seção aparece na tela. Atualiza a cada coleta: a data fica escrita embaixo.
import {S,ALVOS,EUROPA} from './state.js';
import {$,esc,fmt,short,cname,fmtData} from './util.js';

// pontos de terra a cada 2,5° (world-atlas 110m), linhas de 75°N a 50°S e colunas de 170°W a 190°E
const GRADE='AAA8A0AD//AAAABgB/+ACAAABAAHxv4B/+AAAABh3///f4AIf//9Q7OB/4AAH+Bev//////wP////8Ph/AQAf9P/////////D////1HB8AgA9//////////gP////AYA4AAD5////////++AHgf//gfgAAAD5///////+AgACAH//4fgAAAhT///////4DgAAAD//+/4AADR////////8DAAAAB////8AAA/////////8AAAAAA///9OAAA/////////8AAAAAA////AAAAf/19/////4AAAAAA///8AAAAevg7/////xAAAAAA///4AAAD4b28/////CAAAAAAf//wAAADwKf8////iCAAAAAAf//wAAAAPAH/////xMAAAAAAH//gAAAB/AD/////wQAAAAAAF/+AAAAD/7r/////4AAAAAAAD/BAAAAD///7////4AAAAAAAA+BAAAAP//98////wAAAAAAAAeAAAAAP//9/h///oAAAAAAAAOIAAAAf//+/w/n4AAAAAAAAAPYGAAAP//+/gfD0AAAAAAAAAB4AAAAf///eAeB4IAAAAAAAAAOAAAAf///4AMB8MAAAAAAAAAAKAAAP///kAMBYAAAAAAAAAABfwAAH///8AABACAAAAAAAAAAf4AAD7//8ACAgAAAAAAAAAAAf/AAAA//4AABhgAAAAAAAAAA//AAAA//wAAAzgAAAAAAAAAA//wAAA//gAAAzowAAAAAAAAA//+AAA//AAAAQIPAAAAAAAAA///AAAf/AAAAIAHgAAAAAAAA///AAAf/AAAAAaCAAAAAAAAAf/+AAAf/AAAAAAAAAAAAAAAAf/8AAAf/EAAAAAwAAAAAAAAAH/8AAAf/MAAAAH5AAAAAAAAAD/8AAAf8MAAAAH/gAAAAAAAAD/8AAAf8YAAAA//wAAAAAAAAD/wAAAP8YAAAB//wAAAAAAAAD/gAAAP4AAAAB//4AAAAAAAAH/AAAAH4AAAAA//4AAAAAAAAH/AAAAHwAAAAA//4AAAAAAAAH+AAAAHAAAAAA8P4AAAAAAAAH4AAAAAAAAAAAADwAAAAAAAAHwAAAAAAAAAAAAAgAgAAAAAAPAAAAAAAAAAAAAAgBAAAAAAAHAAAAAAAAAAAAAAACAAAAAAAOAAAAAAAAAAAAAAAEAAAAAAAOAAAAAAAAAAAAAAAAAAAAAAAMIAAAAAAAAAAAAAAAA';
const COL=144,LIN=51,PASSO=2.5,LAT0=75,LON0=-170,U=10,W=COL*U,H=LIN*U;
const px=lon=>(((lon-LON0)%360+360)%360)/PASSO*U,py=lat=>(LAT0-lat)/PASSO*U;
// centro aproximado de cada país (onde a bolha fica)
const CENTRO={US:[39,-98],GB:[53.5,-2],CA:[56,-104],AU:[-25,134],NZ:[-41.5,173],IE:[53.2,-8],DE:[51,10.5],FR:[46.5,2.5],IT:[42.5,12.5],
  ES:[40,-3.7],NL:[52.3,5.4],BE:[50.6,4.6],SE:[62,15.5],NO:[61,9],DK:[56,10],CH:[46.8,8.2],AT:[47.5,14.5]};
const PAISES=[...ALVOS,...EUROPA].filter(cc=>CENTRO[cc]);
const MESES=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
const SOBE=25,CAI=20,MIN=300,RMAX=46,PASSO_MS=900;
const idx=a=>{const m=/^(\d{4})-(\d{2})$/.exec(a||'');return m?(+m[1])*12+(+m[2])-1:null};
const rotMes=k=>`${MESES[k%12]}/${String(Math.floor(k/12)).slice(2)}`;
const mediana=a=>{const b=[...a].sort((x,y)=>x-y);return b[b.length>>1]};

let terra=null;
function pontosTerra(){
  if(terra)return terra;
  const b=atob(GRADE);let d='';
  for(let i=0;i<COL*LIN;i++)if(b.charCodeAt(i>>3)&(128>>(i&7))){const x=(i%COL)*U+U/2,y=Math.floor(i/COL)*U+U/2;d+=`M${x-1.6} ${y}a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0`}
  return terra=d;
}

/* ---------- os números ---------- */
// mp: [[nome, mensal_paises], ...] -> {fim, meses:[12 rótulos], v:{cc:[12 somas ou null]}, n: produtos somados}
export function somar(mp){
  const ok=mp.filter(([,s])=>s&&typeof s==='object');
  const cnt=new Map();
  for(const[,s]of ok)for(const cc of ALVOS){const k=s[cc]&&idx(s[cc].ate);if(k!=null)cnt.set(k,(cnt.get(k)||0)+1)}
  if(!cnt.size)return null;
  const fim=[...cnt].sort((a,b)=>b[1]-a[1]||b[0]-a[0])[0][0];
  const v={};let n=0;
  for(const[,s]of ok){
    let usou=false;
    for(const cc of PAISES){
      const r=s[cc];if(!r||!Array.isArray(r.v)||idx(r.ate)==null)continue;
      const a=v[cc]||(v[cc]=Array(12).fill(null)),fimP=idx(r.ate);
      for(let j=0;j<12;j++){const m=fim-11+j,k=r.v.length-1-(fimP-m);if(m>fimP||k<0||k>=r.v.length)continue;a[j]=(a[j]||0)+Math.max(0,+r.v[k]||0);usou=true}
    }
    if(usou)n++;
  }
  return{fim,meses:Array.from({length:12},(_,j)=>rotMes(fim-11+j)),v,n};
}
// no mês j: procura e comparação com a mediana dos 3 meses antes (j-4, j-3, j-2), a regra do "escalando"
export function leitura(serie,j){
  const agora=serie[j];if(agora==null)return null;
  const ant=[serie[j-4],serie[j-3],serie[j-2]].filter(x=>x!=null);
  if(j<4||ant.length<3)return{agora,k:'z',pct:null};
  const antes=mediana(ant);
  if(Math.max(antes,agora)<MIN)return{agora,k:'z',pct:null};
  const pct=antes?(agora-antes)/antes*100:null;
  return{agora,antes,pct,k:pct==null||pct>=SOBE?'up':pct<=-CAI?'dn':'eq'};
}
// países que mais esquentaram e esfriaram no mês j
export function ranking(D,j){
  const L=Object.entries(D.v).map(([cc,s])=>({cc,...(leitura(s,j)||{})})).filter(r=>r.pct!=null);
  return{sobe:L.filter(r=>r.k==='up').sort((a,b)=>b.pct-a.pct).slice(0,4),cai:L.filter(r=>r.k==='dn').sort((a,b)=>a.pct-b.pct).slice(0,3)};
}
const pctTxt=p=>p==null?'':`${p>0?'+':'−'}${fmt(Math.abs(Math.round(p)))}%`;

/* ---------- dados ---------- */
let todos=null,carregando=null;   // Map nome -> mensal_paises
async function carregar(){
  if(todos)return todos;
  if(carregando)return carregando;
  carregando=(async()=>{
    const out=new Map();
    if(S.demo){const d=await import('./demo.js?v=11');for(const n of Object.keys(S.products)){const r=d.demoMensalPaises&&d.demoMensalPaises(n);if(r)out.set(n,r)}}
    else if(S.sb){
      const porId=new Map(Object.entries(S.meta).filter(([,m])=>m&&m.id!=null).map(([n,m])=>[+m.id,n]));
      for(let i=0;i<20;i++){
        const{data,error}=await S.sb.from('produtos').select('id,mensal_paises').not('mensal_paises','is',null).order('id').range(i*1000,i*1000+999);
        if(error)throw error;
        for(const r of data||[]){const n=porId.get(+r.id);if(n)out.set(n,r.mensal_paises)}
        if(!data||data.length<1000)break;
      }
    }
    return todos=out;
  })();
  try{return await carregando}finally{carregando=null}
}

/* ---------- tela ---------- */
let nomes=[],D=null,mes=11,timer=null,visto=false,olhando=false,ctx={};
const calmo=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;

function bolhas(){
  const mx=Math.max(1,...Object.values(D.v).flatMap(s=>s.filter(x=>x!=null)));
  return PAISES.filter(cc=>D.v[cc]).map(cc=>{
    const r=leitura(D.v[cc],mes),[la,lo]=CENTRO[cc],x=px(lo),y=py(la),t1=ALVOS.includes(cc);
    const rad=r&&r.agora?Math.max(t1?5:3,Math.sqrt(r.agora/mx)*RMAX*(t1?1:.8)):0;
    const tit=`${cname(cc)}: ${r?fmt(r.agora):'sem dado'} buscas em ${D.meses[mes]}${r&&r.pct!=null?` (${pctTxt(r.pct)} contra os 3 meses antes)`:''}`;
    return{cc,x,y,rad,k:r?r.k:'z',t1,tit,pct:r&&r.pct,agora:r?r.agora:0};
  });
}
// Irlanda e Reino Unido ficam colados no mapa: um rótulo vai pra esquerda, o outro pra direita
const LADO={IE:-1,GB:1};
const dxR=cc=>LADO[cc]?LADO[cc]*14:0, ancR=cc=>LADO[cc]?` text-anchor="${LADO[cc]<0?'end':'start'}"`:'';
function desenhar(){
  const box=$('mundo');if(!box||!D)return;
  const B=bolhas(),R=ranking(D,mes);
  const svg=box.querySelector('svg.mmapa');
  if(svg&&svg.dataset.n===String(D.n)){   // só mexe nas bolhas: a transição do raio anima a passagem do mês
    svg.setAttribute('aria-label',`Mapa da procura por país em ${D.meses[mes]}`);
    for(const b of B){const g=svg.querySelector(`[data-cc="${b.cc}"]`);if(!g)continue;
      g.setAttribute('class',`mb ${b.k}${b.t1?' t1':''}`);const c=g.querySelector('circle');c.setAttribute('r',b.rad.toFixed(1));
      g.querySelector('title').textContent=b.tit;const tx=g.querySelector('.mbv');if(tx)tx.textContent=b.agora?`${short(b.agora)}${b.pct!=null?' '+pctTxt(b.pct):''}`:''}
  }else{
    box.querySelector('.mmwrap').innerHTML=`<svg class="mmapa" data-n="${D.n}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Mapa da procura por país em ${esc(D.meses[mes])}">
      <path class="mterra" d="${pontosTerra()}"/>
      ${B.sort((a,b)=>b.agora-a.agora).map(b=>`<g class="mb ${b.k}${b.t1?' t1':''}" data-cc="${b.cc}"${b.t1?` role="button" tabindex="0" aria-label="Ver os produtos com espaço ${esc(cname(b.cc))}"`:''}><title>${esc(b.tit)}</title>
        <circle cx="${b.x.toFixed(1)}" cy="${b.y.toFixed(1)}" r="${b.rad.toFixed(1)}"/>
        ${b.t1?`<text class="mbn" x="${(b.x+dxR(b.cc)).toFixed(1)}" y="${(b.y-6).toFixed(1)}"${ancR(b.cc)}>${esc(cname(b.cc))}</text><text class="mbv" x="${(b.x+dxR(b.cc)).toFixed(1)}" y="${(b.y+12).toFixed(1)}"${ancR(b.cc)}>${b.agora?esc(short(b.agora)+(b.pct!=null?' '+pctTxt(b.pct):'')):''}</text>`:''}</g>`).join('')}
    </svg>`;
  }
  box.querySelector('.mmes').textContent=D.meses[mes];
  const sl=box.querySelector('.mslider');if(sl&&+sl.value!==mes)sl.value=mes;
  const li=(r,c)=>`<li><button type="button" data-mpais="${r.cc}"${ALVOS.includes(r.cc)?'':' disabled title="Europa: só procura, sem contagem de anunciantes"'}><span>${esc(cname(r.cc))}<small>${fmt(r.agora)} buscas</small></span><em class="${c}">${pctTxt(r.pct)}</em></button></li>`;
  box.querySelector('.mrank').innerHTML=mes<4?`<p class="mvazio">A comparação começa em ${esc(D.meses[4])}: precisa de 3 meses antes pra medir.</p>`
    :`<p class="pesf">Esquentando em ${esc(D.meses[mes])}</p><ol>${R.sobe.map(r=>li(r,'up')).join('')||'<li class="mvazio">Nenhum país +25% ou mais nesse mês.</li>'}</ol>${R.cai.length?`<p class="pesf">Esfriando</p><ol>${R.cai.map(r=>li(r,'dn')).join('')}</ol>`:''}`;
}
function parar(){clearInterval(timer);timer=null;const b=$('mundo')&&$('mundo').querySelector('.mplay');if(b){b.textContent='▶ Ver os 12 meses';b.setAttribute('aria-pressed','false')}}
function tocar(){
  if(!D)return;parar();
  if(mes>=11)mes=0;desenhar();
  const b=$('mundo').querySelector('.mplay');b.textContent='❚❚ Pausar';b.setAttribute('aria-pressed','true');
  timer=setInterval(()=>{if(mes>=11){parar();return}mes++;desenhar()},PASSO_MS);
}

async function montar(){
  const box=$('mundo');if(!box)return;
  try{await carregar()}catch(e){console.error(e);box.querySelector('.mmwrap').innerHTML='<p class="mvazio">Não deu pra carregar o mapa agora. Tenta de novo daqui a pouco.</p>';return}
  const novo=somar(nomes.map(n=>[n,todos.get(n)]));
  if(!novo){box.hidden=true;return}
  const primeira=!D;D=novo;mes=Math.min(mes,11);
  if(primeira){mes=calmo()?11:0}
  desenhar();
  box.querySelector('.mnota').textContent=`Procura mensal do Google por país (Planejador de palavras-chave), somando ${fmt(D.n)} ${D.n===1?'produto':'produtos'}${S.nicho?' do nicho escolhido':' da lista'}. Último mês: ${D.meses[11]}. Dados da coleta de ${fmtData(S.ultima)}, atualizados a cada coleta.`;
  if(primeira&&!calmo())tocar();
}

// L: linhas na tela (tipo + nicho), como o panorama
export function renderMundo(L){
  const box=$('mundo');if(!box)return;
  const ns=L.map(x=>x.n).sort();
  if(!ns.length||!S.ultima){box.hidden=true;return}
  box.hidden=false;
  if(!box.dataset.ok){
    box.dataset.ok='1';
    box.innerHTML=`<div class="wrap"><div class="phead"><h2>A procura <span class="grad">no mundo</span></h2><p>Onde a busca dos produtos está crescendo, mês a mês. Toca num país Tier 1 pra ver os produtos com espaço lá.</p></div>
      <div class="mcard"><div class="mtopo"><button type="button" class="mplay" aria-pressed="false">▶ Ver os 12 meses</button><b class="mmes"></b>
        <input class="mslider" type="range" min="0" max="11" step="1" value="11" aria-label="Mês"><span class="mleg"><i class="up"></i>esquentando <i class="eq"></i>estável <i class="dn"></i>esfriando</span></div>
      <div class="mcorpo"><div class="mmwrap"><p class="mvazio">Carregando o mapa...</p></div><aside class="mrank" aria-live="polite"></aside></div>
      <p class="mnota"></p></div></div>`;
    box.addEventListener('click',e=>{
      if(e.target.closest('.mplay')){timer?parar():tocar();return}
      const p=e.target.closest('[data-mpais],g.mb.t1');if(!p)return;
      const cc=p.dataset.mpais||p.dataset.cc;if(ALVOS.includes(cc)&&ctx.pais){parar();ctx.pais(cc)}
    });
    box.addEventListener('keydown',e=>{const g=e.target.closest('g.mb.t1');if(g&&(e.key==='Enter'||e.key===' ')){e.preventDefault();parar();ctx.pais&&ctx.pais(g.dataset.cc)}});
    box.querySelector('.mslider').addEventListener('input',e=>{parar();mes=+e.target.value;desenhar()});
  }
  const mudou=ns.join('|')!==nomes.join('|');nomes=ns;
  if(todos){if(mudou||!D)montar();return}
  if(visto||olhando)return;
  // só busca os dados quando a seção chega perto da tela
  if('IntersectionObserver' in window){
    olhando=true;
    const io=new IntersectionObserver(es=>{if(es.some(x=>x.isIntersecting)){io.disconnect();visto=true;montar()}},{rootMargin:'300px'});
    io.observe(box);
  }else{visto=true;montar()}
}
export function ligarMundo(c){ctx=c||{}}
