// Nota ZenSpy (0 a 100): resume num número os sinais que o painel já mostra separados.
// Espaço 35 (buscas por anunciante), Procura 25 (buscas de comprador), Conta 20 (CPC ÷ comissão),
// Momento 10 (procura escalando ou lançamento), Tráfego 10 (pouca busca de afiliado).
// Descontos: nome confuso, oferta sem brand bidding; oferta que proíbe Google não passa de 25.
import {S} from './state.js';
import {$,esc,fmt,nf,short,cname} from './util.js';
import {stats,veredito,tend3m,cpcRef,restricaoBruta,pctTxt} from './stats.js?v=14';

const cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const lg=Math.log10;

// guardada por produto ate mudar a coleta, a regua ou os paises de afiliado
const memo=new Map();let memoSig='';
// x: {n,s,m} (linha da lista) ou so o nome
// a assinatura (coleta, regua, paises de afiliado...) e calculada uma vez por passada de desenho, nao uma vez
// por produto: ordenar 1.400 produtos por nota recalculava ela 1.400 vezes (e contava os produtos a cada vez)
let sigTmp=null;
function assinatura(){
  if(sigTmp==null){sigTmp=JSON.stringify([S.ultima,S.th,[...S.noise].sort(),Object.keys(S.products).length,S.saia.size]);queueMicrotask(()=>{sigTmp=null})}
  return sigTmp;
}
export function notaDe(x){
  const n=typeof x==='string'?x:x.n;const p=S.products[n];if(!p)return null;
  const sig=assinatura();
  if(sig!==memoSig){memo.clear();memoSig=sig}
  const c=memo.get(n);if(c&&c.p===p)return c.N;
  const N=calc(n,p,x);memo.set(n,{p,N});return N;
}
function calc(n,p,x){
  const s=typeof x==='string'||!x.s?stats(p):x.s,m=(typeof x==='string'?S.meta[n]:x.m)||{};
  if(!s.best&&!s.clean)return null;   // sem medicao: sem nota
  const partes=[],pen=[];
  // espaco: 100 buscas por anunciante = 0, 5.000+ = cheio; nenhum anuncio encontrado com procura = cheio
  let esp=0,te='';
  if(s.best){if(s.best.ads===0){esp=35;te=`${short(s.best.vol)} buscas e nenhum anúncio encontrado ${s.best.cc==='US'?'nos':'no'} ${cname(s.best.cc)}`}
    else{esp=35*cl((lg(Math.max(s.best.per,1))-2)/(lg(5000)-2));te=`${fmt(s.best.per)} buscas por anunciante (${cname(s.best.cc)})`}}
  else te='anunciantes ainda não contados';
  partes.push(['Espaço',esp,35,te]);
  // procura: 300 buscas/mes = 0, 50 mil+ = cheio
  const pro=s.clean?25*cl((lg(s.clean)-lg(300))/(lg(50000)-lg(300))):0;
  partes.push(['Procura',pro,25,s.clean?`${short(s.clean)} buscas/mês de comprador`:'sem procura medida']);
  // conta: 0,3% de conversao pra empatar = cheio, 5% = zero; sem CPC ou comissao = meio termo
  const c=cpcRef(p),pay=+m.payout||0;let ct=8,tc='sem CPC medido ou comissão: meio termo';
  if(c&&pay){const conv=c.cpc/pay*100;ct=20*cl((lg(5)-lg(conv))/(lg(5)-lg(.3)));tc=`empata com ${nf(conv,conv<1?2:1)}% de conversão (CPC US$ ${nf(c.cpc,2)} ÷ US$ ${fmt(pay)})`}
  partes.push(['Conta',ct,20,tc]);
  // momento: escalando 6-10, estavel 5, sem dado 4, em queda 1; lancamento recente = 9
  const t=tend3m(m);let mo=4,tm='sem procura mês a mês ainda';
  if(t&&t.k==='up'){mo=6+4*cl((t.pct==null?100:t.pct)/100);tm=`procura escalando${t.pct!=null?' '+pctTxt(t.pct):''} em 3 meses`}
  else if(t&&t.k==='flat'){mo=5;tm='procura estável'}
  else if(t&&t.k==='down'){mo=1;tm=`procura em queda${t.pct!=null?' '+pctTxt(t.pct):''}`}
  else if(t&&t.k==='pouca'){mo=4;tm='pouca busca pra medir a tendência'}
  if(S.saia.has(n)&&mo<9){mo=9;tm='lançamento recente (saia na frente)'}
  partes.push(['Momento',mo,10,tm]);
  // trafego: 0% de busca de afiliado = cheio, 50%+ = zero
  const tr=s.tot?10*cl(1-s.pct/50):5;
  partes.push(['Tráfego',tr,10,s.tot?`${fmt(s.pct)}% da busca vem de país de afiliado`:'sem busca medida']);
  let tot=partes.reduce((a,x)=>a+x[1],0);
  if(m.nome_confuso){tot-=8;pen.push(['Nome confuso',-8])}
  const r=restricaoBruta(m);
  if(r&&/google/i.test(r)){if(tot>25){pen.push(['Proíbe Google Ads: no máximo 25',25-tot]);tot=25}}
  else if(r){tot-=5;pen.push(['Sem brand bidding',-5])}
  tot=Math.round(cl(tot,0,100));
  return{tot,partes:partes.map(([a,b,c,d])=>[a,Math.round(b),c,d]),pen,nivel:tot>=70?'a':tot>=50?'b':tot>=30?'c':'d'};
}
const NIVEL={a:'forte',b:'boa',c:'fraca',d:'baixa'};
export const rotNivel=k=>NIVEL[k]||'';

// selinho redondo (card e linha)
export function anel(N,peq){
  if(!N)return'';
  return`<span class="nz ${N.nivel}${peq?' p':''}" style="--v:${N.tot}" title="Nota ZenSpy ${N.tot} de 100 (${rotNivel(N.nivel)})"><b>${N.tot}</b></span>`;
}

// quadro do dossie
export function renderNota(n){
  const box=$('dNota');if(!box)return;
  const N=notaDe(n);
  if(!N){box.innerHTML='';return}
  box.innerHTML=`<div class="nota"><div class="nh">${anel(N)}<div><b>Nota ZenSpy · ${N.tot}/100</b><small>${esc(rotNivel(N.nivel))}: resumo dos números abaixo, não é garantia de venda</small></div></div>
    <ul class="np">${N.partes.map(([r,v,mx,t])=>`<li><span class="npr">${esc(r)}</span><span class="npb" aria-hidden="true"><i style="width:${v/mx*100}%"></i></span><span class="npv">${v}/${mx}</span><small>${esc(t)}</small></li>`).join('')}</ul>
    ${N.pen.length?`<p class="npen">${N.pen.map(([r,v])=>`${esc(r)} (${Math.round(v)})`).join(' · ')}</p>`:''}</div>`;
}
