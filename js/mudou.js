// "Mudou desde a sua última visita": o painel guarda neste navegador uma foto de cada coleta que você viu
// (selo e anunciantes de cada produto). Quando chega coleta nova, compara com a última que você viu e mostra
// o que virou "Vale testar", o que saturou, o que entrou no radar e onde a concorrência entrou ou saiu.
// O banco só guarda a coleta atual: essa comparação existe só aqui, por pessoa.
import {S} from './state.js';
import {$,esc,fmt,fmtData,load,save} from './util.js';
import {stats,veredito,ads,CELULAR_DESDE} from './stats.js?v=14';

const K='zs_radar';
S.mudou=S.mudou||new Map();S.radar=S.radar||null;
// a régua e os países de afiliado mudam o selo: com régua diferente da foto, só compara anunciantes e novos.
// 'q20': desde 09/12/2026 procura em queda de 20%+ derruba o "Vale testar" pra "Com cautela" (regra nova do selo,
// não mudança do mercado): foto de antes da regra não compara selo.
const assinatura=()=>JSON.stringify([S.th.g,S.th.y,S.th.n,S.th.m,[...S.noise].sort(),'q20']);
// A coleta roda segunda e quinta, mas a data pode mudar no meio do caminho: o robô mede produto novo, repete um
// país que falhou ou atrasa e vira o dia. A chave da coleta é o dia em que ela começa: de segunda a quarta é a
// coleta de segunda, de quinta a domingo é a de quinta. Medição extra atualiza a mesma coleta, não vira "coleta nova".
export function chaveColeta(d){
  const t=Date.parse(String(d||'')+'T12:00:00Z');if(!Number.isFinite(t))return String(d||'');
  const dt=new Date(t),w=(dt.getUTCDay()+6)%7;   // 0 = segunda ... 6 = domingo
  dt.setUTCDate(dt.getUTCDate()-(w<3?w:w-3));
  return dt.toISOString().slice(0,10);
}

function foto(){
  const i=[],a=[];let v='';
  for(const n of Object.keys(S.products)){
    const m=S.meta[n];if(!m||m.id==null)continue;
    i.push(m.id);v+=veredito(stats(S.products[n]))[0];const x=ads(n);a.push(x==null?-1:x);
  }
  return{c:chaveColeta(S.ultima),d:S.ultima,t:assinatura(),i,v,a};
}
const mapa=f=>{const M=new Map();if(f&&Array.isArray(f.i))f.i.forEach((id,k)=>M.set(id,{v:f.v[k],a:f.a[k]}));return M};

// Chamado uma vez por carga, depois dos dados. A foto da coleta atual vira "base" quando chega coleta nova.
export function registrarRadar(){
  S.radar=null;S.mudou=new Map();S.radarCel=false;
  if(!S.ultima||!Object.keys(S.products).length)return;
  const atual=foto();
  if(S.demo){   // demonstração: base inventada no demo.js, nada vai pro navegador
    const d=S.demoBase;if(!d)return;
    const base={...atual,c:chaveColeta(d.c),d:d.c,i:[],v:'',a:[]};
    for(const n of Object.keys(S.products)){
      const m=S.meta[n];if(d.fora.includes(n))continue;
      base.i.push(m.id);base.v+=(d.v[n]||veredito(stats(S.products[n]))[0]);base.a.push(d.a[n]??(ads(n)??-1));
    }
    S.radar={base:mapa(base),c:base.d,t:base.t};return;
  }
  let R=load(K,null);
  if(!R||!R.cur||!Array.isArray(R.cur.i)){save(K,{cur:atual});return}
  if(R.cur.c!==atual.c)R={base:R.cur,cur:atual};   // coleta nova desde a última visita
  else R.cur=atual;                                 // mesma coleta: atualiza a foto e mantém a base
  // foto de antes da contagem no celular (08/12/2026): os anunciantes e o selo mudariam só porque o robô passou a
  // olhar o celular ("concorrência entrando" que já estava lá). Sem comparação até a próxima coleta.
  if(R.base&&String(R.base.d||R.base.c||'')<CELULAR_DESDE&&String(atual.d||'')>=CELULAR_DESDE){delete R.base;S.radarCel=true}
  save(K,R);
  if(R.base&&Array.isArray(R.base.i))S.radar={base:mapa(R.base),c:R.base.d||R.base.c,t:R.base.t};
}

const TAGS={
  g:['↑','viraram Vale testar','virou Vale testar'],
  m:['↗','saíram do Saturado','saiu do Saturado'],
  r:['↓','saturaram','saturou'],
  p:['↓','saíram do Vale testar','saiu do Vale testar'],
  n:['+','entraram no radar','entrou no radar'],
  a:['▲','com concorrência entrando','com concorrência entrando'],
  s:['▼','com anunciantes saindo','com anunciantes saindo'],
};
export const rotuloMudou=t=>TAGS[t]?TAGS[t][1]:'';
const ORDEM=['g','m','n','a','s','r','p'];

// Compara as linhas da tela (já recortadas por tipo e nicho) com a base. Guarda em S.mudou: nome -> {tags,de,para,da,aa}
export function calcMudou(L){
  S.mudou=new Map();const R=S.radar;if(!R)return;
  const sel=R.t===assinatura();   // régua igual à da foto: dá pra comparar o selo
  for(const x of L){
    const b=R.base.get(x.m.id),tags=new Set(),a=ads(x.n);
    if(!b){tags.add('n');S.mudou.set(x.n,{tags});continue}
    const de=b.v,para=x.v[0];
    if(sel&&de!==para){
      if(para==='g')tags.add('g');
      else if(para==='r'&&(de==='g'||de==='y'))tags.add('r');
      else if(de==='g')tags.add('p');
      else if(de==='r'&&para==='y')tags.add('m');
    }
    if(b.a>=0&&a!=null){const d=a-b.a;if(d>=Math.max(3,b.a*.5))tags.add('a');else if(-d>=Math.max(3,b.a*.4))tags.add('s')}
    if(tags.size)S.mudou.set(x.n,{tags,de,para,da:b.a,aa:a});
  }
}

// filtro da lista: "mud" = tudo que mudou; "mud:g" = só quem virou Vale testar; "mud:f" = minha lista
export function passaMudou(n,f){
  const x=S.mudou.get(n);if(!x)return false;
  const t=f.slice(4);
  if(!t)return true;
  if(t==='f')return S.fav.has(n);
  return x.tags.has(t);
}
export function rotuloFiltroMudou(f){
  const t=f.slice(4);
  return t==='f'?'📡 Mudou na minha lista':t?`📡 ${TAGS[t][1][0].toUpperCase()+TAGS[t][1].slice(1)}`:'📡 Mudou pra você';
}

// selo antigo -> novo, em palavras (pro card e pro dossiê)
const NOME_SELO={g:'Vale testar',y:'Com cautela',r:'Saturado',z:'Pouca procura'};
export function chipMudou(n){
  const x=S.mudou.get(n);if(!x)return null;
  const T=x.tags;
  if(T.has('g'))return[`↑ virou Vale testar`,'up',`Era ${NOME_SELO[x.de]} na coleta de ${fmtData(S.radar.c)}`];
  if(T.has('r'))return[`↓ saturou`,'queda',`Era ${NOME_SELO[x.de]} na coleta de ${fmtData(S.radar.c)}`];
  if(T.has('p'))return[`↓ saiu do Vale testar`,'queda',`Agora é ${NOME_SELO[x.para]}`];
  if(T.has('m'))return[`↗ saiu do Saturado`,'up',`Era Saturado na coleta de ${fmtData(S.radar.c)}; agora é Com cautela`];
  if(T.has('a'))return[`▲ +${fmt(x.aa-x.da)} anunciantes desde ${fmtData(S.radar.c)}`,'',`Eram ${fmt(x.da)}, agora ${fmt(x.aa)}`];
  if(T.has('s'))return[`▼ ${fmt(x.da-x.aa)} anunciantes saíram`,'up',`Eram ${fmt(x.da)}, agora ${fmt(x.aa)}`];
  if(T.has('n')&&!S.novos.has(n))return['novo pra você','novo',`Entrou no radar depois da coleta de ${fmtData(S.radar.c)}`];
  return null;
}
// frase pro dossiê
export function fraseMudou(n){
  const x=S.mudou.get(n);if(!x||!S.radar)return'';
  const desde=`na coleta de ${fmtData(S.radar.c)}, a última que você viu`;
  const p=[];
  if(x.tags.has('n'))return`📡 Entrou no radar depois da coleta de ${fmtData(S.radar.c)}, a última que você viu.`;
  if(x.de!==x.para&&(x.tags.has('g')||x.tags.has('r')||x.tags.has('p')||x.tags.has('m')))p.push(`era ${NOME_SELO[x.de]} ${desde}; agora é ${NOME_SELO[x.para]}`);
  if(x.tags.has('a')||x.tags.has('s'))p.push(`os anunciantes foram de ${fmt(x.da)} pra ${fmt(x.aa)}${p.length?'':' desde a coleta de '+fmtData(S.radar.c)}`);
  return p.length?`📡 Mudou: ${p.join(', e ')}.`:'';
}

/* ---------- faixa no topo do painel ---------- */
export function renderMudou(){
  const box=$('mudou');if(!box)return;
  const R=S.radar;
  if(!R){
    // a foto que você viu era de antes da contagem no celular: explica por que o radar pulou esta coleta (× até a próxima)
    if(S.radarCel&&load('zs_radar_x','')!==chaveColeta(S.ultima)){
      box.hidden=false;
      box.innerHTML=`<div class="wrap"><div class="mbox mdica"><span class="mic" aria-hidden="true">📱</span><p><b>Agora o ZenSpy conta os anúncios também no celular.</b> Muito afiliado desliga o computador pro produtor não ver o anúncio, então o número de anunciantes pode ter subido em alguns produtos sem ninguém novo ter entrado. O radar volta a comparar na próxima coleta, com as duas contagens do mesmo jeito.</p><button type="button" class="mx" data-mx="x" aria-label="Esconder até a próxima coleta">×</button></div></div>`;
      return;
    }
    // sem base ainda: avisa uma vez que o radar está ligado (some pra sempre no ×)
    if(S.demo||!S.ultima||load('zs_radar_dica',0)){box.hidden=true;return}
    box.hidden=false;
    box.innerHTML=`<div class="wrap"><div class="mbox mdica"><span class="mic" aria-hidden="true">📡</span><p><b>Radar de mudanças ligado.</b> Volta depois da próxima coleta (segunda ou quinta): aqui vai aparecer o que virou Vale testar, o que saturou e o que entrou no radar desde a tua visita.</p><button type="button" class="mx" data-mx="dica" aria-label="Esconder aviso">×</button></div></div>`;
    return;
  }
  const cnt={g:0,m:0,r:0,p:0,n:0,a:0,s:0},fav=[];
  for(const[n,x]of S.mudou){for(const t of x.tags)cnt[t]++;if(S.fav.has(n))fav.push(n)}
  const tot=S.mudou.size;
  if(!S.demo&&load('zs_radar_x','')===chaveColeta(S.ultima)){box.hidden=true;return}
  box.hidden=false;
  const desde=`Coleta de ${fmtData(S.ultima)} comparada com a de ${fmtData(R.c)}, a última que você viu${R.t===assinatura()?'':String(R.t||'').includes('"q20"')?' (você mudou a régua do selo: comparo só anunciantes e novos)':' (o selo ganhou uma regra nova, procura em queda vira Com cautela: comparo só anunciantes e novos)'}.`;
  if(!tot){
    box.innerHTML=`<div class="wrap"><div class="mbox"><span class="mic" aria-hidden="true">📡</span><div class="mt"><b>Nada mudou de selo desde a tua última visita</b><small>${esc(desde)}</small></div><button type="button" class="mx" data-mx="x" aria-label="Esconder até a próxima coleta">×</button></div></div>`;
    return;
  }
  const chips=ORDEM.filter(t=>cnt[t]).map(t=>`<button type="button" class="mc ${t}" data-mf="mud:${t}"><b>${TAGS[t][0]} ${fmt(cnt[t])}</b> ${esc(cnt[t]===1?TAGS[t][2]:TAGS[t][1])}</button>`);
  if(fav.length)chips.unshift(`<button type="button" class="mc f" data-mf="mud:f"><b>★ ${fmt(fav.length)}</b> ${fav.length===1?'da tua lista mudou':'da tua lista mudaram'}</button>`);
  // destaques: até 3 nomes, primeiro os que viraram Vale testar (mais procura primeiro)
  const pri=n=>{const x=S.mudou.get(n);return(S.fav.has(n)?0:5)+(x.tags.has('g')?0:x.tags.has('m')?1:x.tags.has('n')?2:x.tags.has('a')?3:4)};
  const vol=n=>stats(S.products[n]).clean;
  const top=[...S.mudou.keys()].sort((p,q)=>pri(p)-pri(q)||vol(q)-vol(p)).slice(0,3);
  const linha=n=>{const c=chipMudou(n)||[S.mudou.get(n).tags.has('n')?'entrou no radar':'mudou'];return`<button type="button" data-p="${esc(n)}"><span>${esc(n)}</span><em>${esc(c[0])}</em></button>`};
  box.innerHTML=`<div class="wrap"><div class="mbox"><span class="mic" aria-hidden="true">📡</span>
    <div class="mt"><b>Mudou desde a tua última visita</b><small>${esc(desde)}</small></div>
    <button type="button" class="mx" data-mx="x" aria-label="Esconder até a próxima coleta">×</button>
    <div class="mchips">${chips.join('')}<button type="button" class="mc todos" data-mf="mud">${tot===1?'Ver na lista →':`Ver os ${fmt(tot)} →`}</button></div>
    <div class="mtop">${top.map(linha).join('')}</div></div></div>`;
}
// fechar: até a próxima coleta (ou o aviso, pra sempre)
export function fecharMudou(qual){
  if(qual==='dica')save('zs_radar_dica',1);else save('zs_radar_x',chaveColeta(S.ultima));
  const box=$('mudou');if(box)box.hidden=true;
}
