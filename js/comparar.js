// Comparar até 3 ofertas lado a lado: os mesmos números do card e do dossiê, linha por linha,
// com o melhor de cada linha marcado. Escolha guardada neste navegador.
import {S,ALVOS} from './state.js';
import {$,esc,fmt,nf,usd,short,pl,cname,emPais,load,save,toast,copiar} from './util.js';
import {stats,veredito,ads,delta,isGrav,ofertas,cpcRef,tend3m,pctTxt,restr,saiaTxt} from './stats.js?v=13';
import {notaDe,rotNivel} from './nota.js';
import {sparkSvg} from './spark.js';

const MAX=3;
S.cmp=(S.cmp||load('zs_cmp',[])).filter(n=>typeof n==='string').slice(0,MAX);
export const naComparacao=n=>S.cmp.includes(n);
let aoMudar=()=>{};

function guardar(){save('zs_cmp',S.cmp);renderBarra();aoMudar()}
export function togCmp(n){
  if(naComparacao(n)){S.cmp=S.cmp.filter(x=>x!==n);guardar();return}
  if(S.cmp.length>=MAX){toast(`Dá pra comparar até ${MAX}. Tira um da comparação primeiro.`);return}
  S.cmp=[...S.cmp,n];guardar();
  if(S.cmp.length===1)toast(`⇄ ${n} na comparação. Escolhe mais um pra ver lado a lado.`);
}
// botao do dossie
export function cmpBtn(n){const b=$('dCmp');if(!b)return;const on=naComparacao(n);b.setAttribute('aria-pressed',on);b.textContent=on?'⇄ Na comparação':'⇄ Comparar'}

/* ---------- barra de baixo ---------- */
export function renderBarra(){
  const bar=$('cmpBar');if(!bar)return;
  // antes dos dados chegarem nao mostra; depois, produto que saiu do radar sai da comparacao
  if(!Object.keys(S.products).length){bar.hidden=true;return}
  const antes=S.cmp.length;S.cmp=S.cmp.filter(n=>S.products[n]);if(S.cmp.length!==antes)save('zs_cmp',S.cmp);
  if(!S.cmp.length){bar.hidden=true;document.body.classList.remove('cmpon');return}
  bar.hidden=false;document.body.classList.add('cmpon');
  bar.innerHTML=`<span class="cbt">⇄ <b>${S.cmp.length}/${MAX}</b></span><div class="cbn">${S.cmp.map(n=>`<span class="cbi"><span>${esc(n)}</span><button type="button" data-cmpx="${esc(n)}" aria-label="Tirar ${esc(n)} da comparação">×</button></span>`).join('')}</div>
    <button type="button" class="btn sig cbgo" data-cmpgo ${S.cmp.length<2?'disabled title="Escolhe pelo menos 2"':''}>${S.cmp.length<2?'Escolhe mais 1':'Comparar'}</button>`;
}

/* ---------- a comparacao ---------- */
const PESO={g:3,y:2,r:1,z:0};
// cada linha: rotulo, valor pra comparar (null = sem dado), texto, regra do melhor ('max'|'min'|null), dica
function linhasDe(n){
  const p=S.products[n],m=S.meta[n]||{},s=stats(p),v=veredito(s),a=ads(n),d=delta(n),t=tend3m(m),c=cpcRef(p),O=ofertas(m);
  const per=s.best?(s.best.ads===0?Infinity:s.best.per):null;
  const conv=c&&m.payout?c.cpc/m.payout*100:null;
  const plats=[...new Set([m.plataforma,...O.map(o=>o&&o.plataforma)].filter(Boolean))];
  const N=notaDe(n);
  return{
    nota:[N?N.tot:null,N?`<b>${N.tot}/100</b><small>${esc(rotNivel(N.nivel))}</small>`:'—'],
    selo:[PESO[v[0]],`<span class="stk ${v[0]}">${esc(v[1])}</span>`],
    per:[per,per==null?'—':per===Infinity?`<b>livre</b><small>${short(s.best.vol)} buscas e nenhum anúncio encontrado</small>`:`<b>${fmt(per)}</b><small>${esc(emPais(s.best.cc))}</small>`],
    vol:[s.tot?s.clean:null,s.tot?`<b>${short(s.clean)}</b><small>buscas/mês Tier 1</small>`:'—'],
    af:[s.tot?s.pct:null,s.tot?`<b>${fmt(s.pct)}%</b><small>da busca é de afiliado</small>`:'—'],
    ads:[a,a==null?'—':`<b>${fmt(a)}</b><small>${d>0?`▲ +${fmt(d)} desde a contagem anterior`:d<0?`▼ ${fmt(d)} desde a contagem anterior`:'anunciantes Tier 1'}</small>`],
    spark:(()=>{const g=sparkSvg(m,120,34);return[g?1:null,g||'<small>sem procura mês a mês</small>']})(),
    tend:[t&&t.k!=='pouca'&&t.pct!=null?t.pct:null,!t||t.k==='pouca'?'<small>pouca busca pra medir</small>':`<b>${{up:'▲',down:'▼',flat:'▬'}[t.k]} ${esc(t.rot)}</b><small>${t.pct==null?'começou a ser buscado':esc(pctTxt(t.pct))+' em 3 meses'}</small>`],
    cpc:[c?c.cpc:null,c?`<b>US$ ${usd(c.cpc)}</b><small>${esc(cname(c.cc))}</small>`:'—'],
    com:[m.payout||null,m.payout?`<b>US$ ${nf(m.payout,0)}</b><small>por venda</small>`:'—'],
    conv:[conv,conv==null?'—':`<b>${nf(conv,conv<1?2:1)}%</b><small>1 venda a cada ${fmt(100/conv)} cliques</small>`],
    epc:[m.sinal_venda!=null&&!isGrav(m)?+m.sinal_venda:null,m.sinal_venda!=null&&!isGrav(m)?`<b>US$ ${nf(m.sinal_venda)}</b><small>EPC na ${esc(m.plataforma||'plataforma')}</small>`:'—'],
    grav:[isGrav(m)?+m.sinal_venda:null,isGrav(m)?`<b>${nf(m.sinal_venda,1)}</b><small>gravity ClickBank</small>`:'—'],
    plat:[null,plats.length?esc(plats.join(', ')):'—'],
    reg:[restr(m)?(/proíbe/.test(restr(m))?0:1):2,restr(m)?`<span class="cwarn">${esc(restr(m))}</span>`:m.nome_confuso?'<span class="cwarn">⚠ nome confuso</span>':'<small>liberado</small>'],
    lanc:[null,S.saia.has(n)?esc(saiaTxt(S.saia.get(n))):'<small>—</small>'],
  };
}
const LINHAS=[
  ['nota','Nota ZenSpy','max','Resumo de espaço, procura, conta, momento e tráfego'],
  ['selo','Selo','max'],
  ['per','Buscas por anunciante','max','No melhor país Tier 1: quanto maior, mais espaço pra você'],
  ['vol','Procura de comprador','max'],
  ['af','Busca de afiliado','min','Busca de afiliado não compra: quanto menos, melhor'],
  ['ads','Anunciantes',null,'Mais anunciante = mais briga, mas também sinal de que vende'],
  ['spark','Procura em 6 meses',null,'GEOs Tier 1, mês a mês'],
  ['tend','Procura em 3 meses','max'],
  ['cpc','CPC mais barato','min','Lance estimado pra aparecer no topo da busca'],
  ['com','Comissão','max'],
  ['conv','Conversão pra empatar','min','CPC ÷ comissão: quanto menor, mais fácil a conta fechar'],
  ['epc','EPC','max'],
  ['grav','Gravity','max'],
  ['reg','Regras','max'],
  ['plat','Plataformas',null],
  ['lanc','Lançamento',null],
];

// link compartilhado (?cmp=A|B|C): poe os produtos na comparacao e abre a janela; tira do endereco
export function cmpDoLink(){
  const sp=new URLSearchParams(location.search),v=sp.get('cmp');if(!v)return false;
  try{const u=new URL(location.href);u.searchParams.delete('cmp');history.replaceState(history.state,'',u.pathname+u.search+u.hash)}catch(e){}
  const N=v.split('|').map(s=>s.trim()).filter(n=>S.products[n]).slice(0,MAX);
  if(N.length<2)return false;
  S.cmp=N;save('zs_cmp',S.cmp);renderBarra();aoMudar();abrirComparacao();return true;
}
export function abrirComparacao(){
  const N=S.cmp.filter(n=>S.products[n]);if(N.length<2)return;
  const D=N.map(linhasDe),vit=N.map(()=>0);let cont=0;
  const corpo=LINHAS.map(([k,rot,regra,dica])=>{
    const vals=D.map(d=>d[k][0]);
    const ok=vals.filter(x=>x!=null);
    if(!ok.length&&k!=='plat'&&k!=='lanc')return'';   // linha sem dado em ninguem some
    let melhor=null;
    if(regra&&ok.length>=2&&new Set(ok).size>1){melhor=regra==='max'?Math.max(...ok):Math.min(...ok);cont++}
    const cels=D.map((d,i)=>{const w=melhor!=null&&d[k][0]===melhor;if(w)vit[i]++;return`<div class="cv${w?' win':''}">${d[k][1]}${w?'<i class="cw" aria-label="melhor">★</i>':''}</div>`}).join('');
    return`<div class="cl"><div class="ck">${esc(rot)}${dica?`<small>${esc(dica)}</small>`:''}</div><div class="cr" style="--n:${N.length}">${cels}</div></div>`;
  }).join('');
  const topo=Math.max(...vit),lider=vit.filter(x=>x===topo).length===1?N[vit.indexOf(topo)]:null;
  const head=`<div class="cr chd" style="--n:${N.length}">${N.map((n,i)=>`<div class="cv"><strong>${esc(n)}</strong><small>${esc(S.meta[n]?.plataforma||'')}</small><span class="cvb"><button type="button" class="kbtn" data-cmpopen="${esc(n)}">abrir</button><button type="button" class="kbtn" data-cmpx="${esc(n)}">tirar</button></span><em class="cpl">★ ${vit[i]} de ${cont}</em></div>`).join('')}</div>`;
  const dlg=$('cmpD');
  dlg.querySelector('.cmpc').innerHTML=`<h2 id="cmpT">Lado a lado</h2>
    <p class="count">${lider?`<b>${esc(lider)}</b> leva ${topo} de ${cont} critérios.`:`Empate: cada um ganha em critérios diferentes.`} ★ marca o melhor de cada linha. Números da última coleta. <button type="button" class="kbtn" data-cmplink>🔗 copiar link desta comparação</button></p>
    <div class="ctab">${head}${corpo}</div>`;
  if(!dlg.open)dlg.showModal?dlg.showModal():dlg.setAttribute('open','');
}
const fecharDlg=()=>{const d=$('cmpD');d.close?d.close():d.removeAttribute('open')};

// abrir: callback que abre o dossie de um produto; mudou: redesenha a lista e o dossie
export function ligarComparar({abrir,mudou}){
  aoMudar=mudou||aoMudar;
  const bar=$('cmpBar'),dlg=$('cmpD');
  bar.addEventListener('click',e=>{
    const x=e.target.closest('[data-cmpx]');if(x){togCmp(x.dataset.cmpx);return}
    if(e.target.closest('[data-cmpgo]'))abrirComparacao();
  });
  dlg.addEventListener('click',e=>{
    if(e.target===dlg){fecharDlg();return}   // clique fora da caixa
    if(e.target.closest('[data-cmpclose]')){fecharDlg();return}
    const o=e.target.closest('[data-cmpopen]');if(o){fecharDlg();abrir(o.dataset.cmpopen);return}
    const x=e.target.closest('[data-cmpx]');if(x){togCmp(x.dataset.cmpx);if(S.cmp.length>=2)abrirComparacao();else fecharDlg();return}
    if(e.target.closest('[data-cmplink]')){const u=new URL(location.href);u.search='';u.searchParams.set('cmp',S.cmp.join('|'));if(S.demo)u.hash='demo';copiar(u.toString());if(!S.demo)setTimeout(()=>toast('Link da comparação copiado. Quem abrir precisa estar logado.'),900)}
  });
  $('dCmp').addEventListener('click',()=>{if(S.aberto){togCmp(S.aberto);cmpBtn(S.aberto)}});
  renderBarra();
}
