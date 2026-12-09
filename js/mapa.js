// Mapa de oportunidades: todos os produtos filtrados num gráfico só. Para a esquerda, a conta fecha mais
// fácil (conversão pra empatar = CPC ÷ comissão); para cima, mais buscas por anunciante. Tamanho = procura
// de comprador, cor = selo. O canto de cima à esquerda é o "ponto doce".
import {S,ALVOS} from './state.js';
import {$,esc,fmt,nf,short,usd,cname} from './util.js';
import {cpcRef} from './stats.js?v=14';

// no celular o desenho e mais estreito e alto (letra e bolinha nao ficam minusculas)
let W=1000,H=560,ML=64,MR=24,MT=22,MB=50,RB=3.2,RK=11;
function medidas(){const m=matchMedia('(max-width:600px)').matches;[W,H,ML,MR,MT,MB,RB,RK]=m?[560,640,58,14,22,58,4.2,13]:[1000,560,64,24,22,50,3.2,11]}
const X0=Math.log10(.1),X1=Math.log10(10),Y0=Math.log10(30),Y1=Math.log10(100000);
const sx=c=>ML+(Math.log10(Math.min(10,Math.max(.1,c)))-X0)/(X1-X0)*(W-ML-MR);
const sy=p=>H-MB-(Math.log10(Math.min(100000,Math.max(30,p)))-Y0)/(Y1-Y0)*(H-MT-MB);
const COR={g:'var(--teal)',y:'var(--gold)',r:'#ff4f9a',z:'#8d7aa3'};
const CONV_DOCE=1.5;   // ate 1,5% de conversao pra empatar = conta folgada

// R: linhas da lista (ja filtradas e com o selo do pais, se tiver pais escolhido)
export function pontos(R){
  const cc=ALVOS.includes($('paisf').value)?$('paisf').value:'';
  const out=[];let fora=0;
  for(const x of R){
    const p=S.products[x.n],pay=+x.m.payout||0;
    let per,vol;
    if(cc){const d=p.c[cc]||{};if(d.ads==null||(d.vol||0)<S.th.m){fora++;continue}per=d.ads===0?Infinity:(d.vol||0)/(d.ads+1);vol=d.vol||0}
    else{if(!x.s.best){fora++;continue}per=x.s.best.ads===0?Infinity:x.s.best.per;vol=x.s.clean}
    const c=cpcRef(p,cc);
    if(!c||!pay){fora++;continue}
    out.push({n:x.n,v:x.v[0],sel:x.v[1],per,vol,cpc:c.cpc,cc:c.cc,pay,conv:c.cpc/pay*100});
  }
  return{P:out,fora,cc};
}

export function mapaH(R){
  medidas();
  const{P,fora,cc}=pontos(R);
  if(!P.length)return`<div class="empty"><h3>Nada pra pôr no mapa</h3><p>O mapa precisa de CPC medido e comissão. ${fora?`${fmt(fora)} ${fora===1?'produto ficou':'produtos ficaram'} de fora por falta desses números.`:''} Tira algum filtro ou volta pros cards.</p></div>`;
  const mx=Math.max(...P.map(p=>p.vol),1),rr=v=>RB+RK*Math.sqrt(v/mx);
  const yDoce=sy(S.th.g),xDoce=sx(CONV_DOCE);
  const mob=W<700,xt=mob?[.1,.5,1,2,5,10]:[.1,.25,.5,1,2,5,10],yt=[100,300,1000,3000,10000,30000,100000];
  const grade=xt.map(t=>`<line x1="${sx(t)}" x2="${sx(t)}" y1="${MT}" y2="${H-MB}" class="mg"/><text x="${sx(t)}" y="${H-MB+18}" class="mtk" text-anchor="middle">${nf(t,2)}%</text>`).join('')
    +yt.map(t=>`<line x1="${ML}" x2="${W-MR}" y1="${sy(t)}" y2="${sy(t)}" class="mg"/><text x="${ML-8}" y="${sy(t)+4}" class="mtk" text-anchor="end">${t>=1000?fmt(t/1000)+' mil':fmt(t)}</text>`).join('');
  // maiores primeiro (os pequenos ficam por cima); pouca procura no fundo
  const ord=[...P].sort((a,b)=>((b.v==='z')-(a.v==='z'))||(b.vol-a.vol));
  const bolas=ord.map(p=>{const y=p.per===Infinity?MT+6:sy(p.per);
    return`<circle cx="${sx(p.conv).toFixed(1)}" cy="${y.toFixed(1)}" r="${rr(p.vol).toFixed(1)}" fill="${COR[p.v]}" class="mb${p.v==='z'?' z':''}" data-p="${esc(p.n)}" data-m="${esc(`${p.n}|${p.sel}|${p.per===Infinity?'livre':fmt(p.per)}|${nf(p.conv,p.conv<1?2:1)}|${short(p.vol)}|${usd(p.cpc)}|${cname(p.cc)}|${fmt(p.pay)}`)}"><title>${esc(p.n)}</title></circle>`}).join('');
  // nomes: os maiores do ponto doce, sem encavalar
  const doce=P.filter(p=>p.conv<=CONV_DOCE&&p.per>=S.th.g).sort((a,b)=>b.vol-a.vol);
  const caixas=[];let rot='';
  for(const p of doce){
    if(caixas.length>=7)break;
    const x=sx(p.conv)+rr(p.vol)+5,y=(p.per===Infinity?MT+6:sy(p.per))+4,w=p.n.length*(mob?8.6:7.4),b=[x,y-13,x+w,y+4];
    if(x+w>W-MR)continue;
    if(caixas.some(c=>!(b[2]<c[0]||b[0]>c[2]||b[3]<c[1]||b[1]>c[3])))continue;
    caixas.push(b);rot+=`<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" class="ml">${esc(p.n)}</text>`;
  }
  const nDoce=doce.length;
  return`<div class="mapa">
    <div class="mtopo"><p><b>${fmt(nDoce)}</b> ${nDoce===1?'produto':'produtos'} no ponto doce${cc?` ${cc==='US'?'nos':'no'} ${esc(cname(cc))}`:''}: conta folgada (até ${nf(CONV_DOCE,1)}% de conversão pra empatar) e ${fmt(S.th.g)}+ buscas por anunciante.</p>
      <p class="mpleg"><span><i style="background:var(--teal)"></i>Vale testar</span><span><i style="background:var(--gold)"></i>Com cautela</span><span><i style="background:#ff4f9a"></i>Saturado</span><span><i style="background:#8d7aa3"></i>Pouca procura</span><span>tamanho = procura de comprador</span></p></div>
    <div class="mbox2"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Mapa de oportunidades: ${fmt(P.length)} produtos. ${fmt(nDoce)} no ponto doce.">
      <rect x="${ML}" y="${MT}" width="${xDoce-ML}" height="${Math.max(0,yDoce-MT)}" class="mdoce"/>
      <text x="${ML+10}" y="${MT+18}" class="mdl">PONTO DOCE</text>
      ${grade}
      <line x1="${xDoce}" x2="${xDoce}" y1="${MT}" y2="${H-MB}" class="mref"/><line x1="${ML}" x2="${W-MR}" y1="${yDoce}" y2="${yDoce}" class="mref"/>
      <text x="${(ML+W-MR)/2}" y="${H-12}" class="max" text-anchor="middle">${mob?'← conta mais fácil · conversão pra empatar →':'← conta mais fácil · conversão pra empatar (CPC ÷ comissão) · conta mais difícil →'}</text>
      <text transform="translate(16 ${(MT+H-MB)/2}) rotate(-90)" class="max" text-anchor="middle">buscas por anunciante →</text>
      ${bolas}${rot}
    </svg><div class="mtip" id="mTip" hidden></div></div>
    <p class="mnota">${fora?`${fmt(fora)} ${fora===1?'produto ficou':'produtos ficaram'} de fora por não ter CPC medido, comissão ou anunciantes contados. `:''}Toca numa bolinha pra abrir o produto.</p></div>`;
}

// dica flutuante (mouse) e destaque
export function ligarMapa(){
  const g=$('grid');if(!g)return;
  g.addEventListener('pointerover',e=>{
    const c=e.target.closest('circle[data-m]');const tip=$('mTip');if(!tip)return;
    if(!c){tip.hidden=true;return}
    const[n,sel,per,conv,vol,cpc,pais,pay]=c.dataset.m.split('|');
    tip.innerHTML=`<b>${esc(n)}</b><span>${esc(sel)}</span><small>${per==='livre'?'nenhum anúncio encontrado':esc(per)+' buscas por anunciante'} · ${esc(vol)} buscas/mês<br>CPC US$ ${esc(cpc)} (${esc(pais)}) · comissão US$ ${esc(pay)} · empata com ${esc(conv)}%</small>`;
    const box=c.closest('.mbox2').getBoundingClientRect(),r=c.getBoundingClientRect();
    tip.hidden=false;
    const x=r.left-box.left+r.width/2,y=r.top-box.top;
    tip.style.left=Math.max(8,Math.min(box.width-tip.offsetWidth-8,x-tip.offsetWidth/2))+'px';
    tip.style.top=Math.max(4,y-tip.offsetHeight-10)+'px';
  });
  g.addEventListener('pointerleave',()=>{const tip=$('mTip');if(tip)tip.hidden=true});
}
