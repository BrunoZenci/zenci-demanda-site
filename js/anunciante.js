// Seguir anunciante (como o "follow advertiser" do AdPlexity e do PowerAdSpy, e o "escala x testa" do GetHookd):
// a ficha de um site que anuncia no radar mostra em quais produtos e países ele aparece nas coletas, desde quando,
// e se está escalando (2+ semanas no ar, em mais de um produto ou país) ou foi teste curto (sumiu em menos de 1 semana).
// O assinante pode seguir o site: o painel avisa quando ele aparece anunciando um produto novo, ou com título de
// anúncio que ainda não tinha aparecido num produto que ele já anunciava (como o aviso de "updated creatives" do AdSpyder).
// Só usa o que o robô já guarda (tabela anuncios); seguir fica salvo neste aparelho.
import {S} from './state.js';
import {$,esc,fmt,fmtData,pl,cname,listPt,load,save,toast} from './util.js';
import {carregarConc} from './concorrentes.js?v=11';
import {chaveColeta} from './mudou.js?v=7';
import {tempoNoAr} from './vida.js?v=6';

const DIA=864e5;
const dias=(a,b)=>Math.round((Date.parse(b+'T12:00:00Z')-Date.parse(a+'T12:00:00Z'))/DIA);
const MAX_SEG=30;
const chave=()=>S.demo?'zs_seg_demo':'zs_seguindo';
const limpaDom=d=>String(d||'').trim().toLowerCase().replace(/^https?:\/\//,'').replace(/^www\./,'').replace(/[/?#].*$/,'');

/* ---------- quem você segue: {dominio: {desde, vistos:[produtos já vistos], tit:{produto:[títulos já vistos]}}} ---------- */
const normT=t=>String(t||'').toLowerCase().replace(/\s+/g,' ').trim();
// títulos da última coleta do site, por produto, já normalizados
const titAgora=d=>{const x=S.dom&&S.dom.get(d),o={};if(x&&x.tit)for(const n in x.tit)o[n]=[...new Set(x.tit[n].map(normT).filter(Boolean))];return o};
export function seguidos(){
  const v=load(chave(),null);
  if(v&&typeof v==='object'&&!Array.isArray(v))return v;
  if(S.demo){   // demonstração: já segue um site que entrou em 2 produtos novos desde então
    const todos=Object.keys(S.products||{});
    // e já tinha visto os títulos antigos dele (na última coleta ele trocou pra "Read Before Buying")
    const vistos=todos.filter(n=>!['Exemplo Vision','Exemplo Lung'].includes(n));
    return{'supplementfacts.net':{desde:Date.now()-9*DIA,vistos,tit:Object.fromEntries(vistos.map(n=>[n,[normT(`${n} Review - Is It Legit?`)]]))}};
  }
  return{};
}
const gravar=o=>save(chave(),o);
export const segue=d=>!!seguidos()[limpaDom(d)];
export function seguir(d,on){
  d=limpaDom(d);if(!d)return false;
  const o=seguidos();
  if(on){
    if(!o[d]&&Object.keys(o).length>=MAX_SEG){toast(`Dá pra seguir até ${MAX_SEG} anunciantes. Deixa de seguir algum antes.`);return false}
    const x=S.dom&&S.dom.get(d);o[d]={desde:Date.now(),vistos:x?[...x.prods]:[],tit:titAgora(d)};
  }else delete o[d];
  gravar(o);return true;
}

/* ---------- histórico do site nas coletas ---------- */
// linhas [{n, pais, data, titulo}] de todos os produtos em que o site apareceu
export async function histDoDominio(d){
  d=limpaDom(d);if(!d)return[];
  if(S.demo){
    const m=await import('./demo.js?v=17');
    return Object.keys(S.products).flatMap(n=>m.demoExtra(n).hist.filter(r=>r.dominio===d).map(r=>({n,pais:r.pais,data:r.data,titulo:r.titulo})));
  }
  if(!S.sb)return[];
  const porId={};for(const n in S.meta)porId[S.meta[n].id]=n;
  const{data,error}=await S.sb.from('anuncios').select('produto_id,pais,data,titulo').eq('dominio',d).order('data',{ascending:false}).limit(3000);
  if(error)throw error;
  return(data||[]).filter(r=>porId[r.produto_id]).map(r=>({n:porId[r.produto_id],pais:r.pais,data:String(r.data||''),titulo:r.titulo}));
}

// junta as linhas por produto e classifica o site. ultAd(n) = data da última coleta de anúncios do produto.
export function perfil(rows,ultAd){
  const P=new Map();
  for(const r of rows||[]){
    if(!r.n||!/^\d{4}-\d{2}-\d{2}$/.test(r.data||''))continue;
    const x=P.get(r.n)||{n:r.n,prim:r.data,ult:r.data,sem:new Set(),paises:new Set(),titulo:'',tData:''};
    if(r.data<x.prim)x.prim=r.data;if(r.data>x.ult)x.ult=r.data;
    x.sem.add(chaveColeta(r.data));if(r.pais)x.paises.add(r.pais);
    if(r.titulo&&r.data>=x.tData){x.titulo=String(r.titulo);x.tData=r.data}
    P.set(r.n,x);
  }
  if(!P.size)return null;
  const prods=[...P.values()].map(x=>{
    const ua=ultAd(x.n)||x.ult,ativo=chaveColeta(x.ult)>=chaveColeta(ua),span=Math.max(0,dias(x.prim,x.ult));
    const novo=ativo&&x.sem.size===1;
    const est=novo?'novo':ativo?(span>=14?'firme':'noar'):(span<7?'curto':'parou');
    return{n:x.n,prim:x.prim,ult:x.ult,span,coletas:x.sem.size,paises:[...x.paises],titulo:x.titulo,ativo,est};
  });
  const ord={firme:0,noar:1,novo:2,parou:3,curto:4};
  prods.sort((a,b)=>ord[a.est]-ord[b.est]||b.span-a.span||a.n.localeCompare(b.n));
  const at=prods.filter(p=>p.ativo),pa=new Set(at.flatMap(p=>p.paises));
  const prim=prods.reduce((m,p)=>p.prim<m?p.prim:m,prods[0].prim),ult=prods.reduce((m,p)=>p.ult>m?p.ult:m,prods[0].ult);
  const spanAt=at.reduce((m,p)=>Math.max(m,p.span),0);
  let tipo;
  if(!at.length)tipo=prods.every(p=>p.span<7)?'curto':'parou';
  else if(spanAt>=14&&(at.length>=2||pa.size>=2))tipo='escala';
  else if(at.every(p=>p.est==='novo'))tipo='novo';
  else tipo=spanAt>=14?'firme':'noar';
  return{prods,ativos:at.length,paisesAtivos:[...pa],prim,ult,spanAt,tipo};
}

const TIPO={
  escala:['📈','Escalando','No ar há 2 semanas ou mais e em mais de um produto ou país. Quem segue pagando clique tanto tempo e ainda abre frente nova costuma ter a conta fechando.'],
  firme:['🕐','No ar há tempo','Segue anunciando há 2 semanas ou mais, num produto e num país só.'],
  noar:['🟢','No ar','Aparece na última coleta, há menos de 2 semanas.'],
  novo:['🆕','Novo','Apareceu pela primeira vez na última coleta.'],
  parou:['⏸','Parou','Anunciou por um tempo e não aparece mais nas coletas.'],
  curto:['🧪','Teste curto','Apareceu e sumiu em menos de 1 semana: costuma ser teste que não fechou a conta.']
};
const estTxt=p=>{
  const ps=p.paises.map(cname).join(', ');
  if(p.est==='novo')return`🆕 entrou nesta coleta${ps?` · ${ps}`:''}`;
  if(p.ativo)return`${p.est==='firme'?'🕐 ':''}visto desde ${fmtData(p.prim)}, em ${p.coletas} ${pl(p.coletas,'coleta')}${ps?` · ${ps}`:''}`;
  if(p.est==='curto')return`🧪 teste curto: sumiu depois de ${tempoNoAr(Math.max(1,p.span))} (visto em ${fmtData(p.ult)})`;
  return`⏸ sumiu: anunciou de ${fmtData(p.prim)} a ${fmtData(p.ult)}`;
};

/* ---------- ficha do anunciante ---------- */
let atual='',ligado=false;
const ultAd=n=>(S.ultAd&&S.ultAd[n])||(S.demo?S.ultima:'');
export async function abrirAnunciante(d){
  const dlg=$('anuD');d=limpaDom(d);if(!dlg||!d)return;
  atual=d;
  $('anuC').innerHTML=`<h2 id="anuT">${esc(d)}</h2><p class="count">Lendo as coletas…</p>`;
  if(!ligado){ligar();ligado=true}
  if(!dlg.open)dlg.showModal?dlg.showModal():dlg.setAttribute('open','');
  let rows=[];
  try{await carregarConc();rows=await histDoDominio(d)}catch(e){console.error(e)}
  if(atual!==d)return;
  desenhar(d,perfil(rows,ultAd));
}
function desenhar(d,F){
  const sg=segue(d),btn=`<button type="button" class="btn ${sg?'ghost':''}" data-seg="${esc(d)}" aria-pressed="${sg}">${sg?'✓ Seguindo':'👁 Seguir'}</button>`;
  if(!F){$('anuC').innerHTML=`<h2 id="anuT">${esc(d)}</h2><p>Esse site não aparece nos anúncios guardados das coletas. O robô guarda os anúncios das buscas "produto review" e "produto buy" de cada produto do radar.</p>${btn}`;return}
  const t=TIPO[F.tipo],P=F.prods;
  const resumo=F.ativos
    ?`Anunciando ${fmt(F.ativos)} ${pl(F.ativos,'produto')} do radar na última coleta${F.paisesAtivos.length?` (${esc(listPt(F.paisesAtivos.map(cname)))})`:''}. Visto pela primeira vez em ${esc(fmtData(F.prim).replace(/\.$/,''))}.`
    :`Não aparece na última coleta. Anunciou ${fmt(P.length)} ${pl(P.length,'produto')} do radar entre ${esc(fmtData(F.prim))} e ${esc(fmtData(F.ult))}.`;
  const linha=p=>`<li class="${p.ativo?'':'off'}"><button type="button" data-p="${esc(p.n)}"><b>${esc(p.n)}</b><small>${esc(estTxt(p))}</small>${p.titulo?`<small class="atit">Último anúncio: “${esc(p.titulo)}”</small>`:''}</button></li>`;
  $('anuC').innerHTML=`<p class="anuk">Anunciante</p><h2 id="anuT">${esc(d)}</h2>
    <div class="anuh"><span class="anut ${F.tipo}" title="${esc(t[2])}">${t[0]} ${esc(t[1])}</span>${btn}</div>
    <p>${resumo}</p><p class="count">${esc(t[2])}</p>
    <ol class="anul">${P.map(linha).join('')}</ol>
    <p class="count">Pelas coletas do ZenSpy (buscas "review" e "buy" de cada produto, segunda e quinta). Mostra o que dá pra ver de fora: não diz quanto ele vende. Seguir fica salvo neste aparelho, e o painel avisa quando ele aparecer num produto novo.</p>
    <p><button type="button" class="kbtn" data-anudom="${esc(d)}">ver esses produtos na lista</button></p>`;
}
function ligar(){
  const dlg=$('anuD');
  dlg.addEventListener('click',e=>{
    const t=e.target;
    if(t===dlg||t.closest('[data-anux]')){dlg.close?dlg.close():dlg.removeAttribute('open');return}
    const s=t.closest('[data-seg]');
    if(s){const d=s.dataset.seg,on=!segue(d);if(seguir(d,on)){s.textContent=on?'✓ Seguindo':'👁 Seguir';s.classList.toggle('ghost',on);s.setAttribute('aria-pressed',String(on));toast(on?`Seguindo ${d}: o painel avisa quando ele entrar num produto novo.`:`Deixou de seguir ${d}.`);renderSeguidos()}return}
    if(t.closest('[data-p],[data-anudom]')){dlg.close?dlg.close():dlg.removeAttribute('open')}   // main abre o produto ou filtra a lista
  });
}

/* ---------- aviso no painel: site seguido entrou em produto novo ---------- */
export function novidades(){
  const o=seguidos(),out=[];
  if(!S.dom)return out;
  for(const[d,x]of Object.entries(o)){
    const agora=S.dom.get(d);if(!agora)continue;
    const vistos=new Set(x.vistos||[]),novos=[...agora.prods].filter(n=>!vistos.has(n)&&S.products[n]);
    // título novo: só em produto que ele já anunciava e cujos títulos já tinham sido guardados (sem base, não avisa)
    const base=x.tit&&typeof x.tit==='object'?x.tit:null,ta=(agora.tit)||{},trocou=[];
    if(base)for(const n of agora.prods){
      if(!vistos.has(n)||!S.products[n]||!Array.isArray(base[n]))continue;
      const ja=new Set(base[n]),t=(ta[n]||[]).find(v=>normT(v)&&!ja.has(normT(v)));
      if(t)trocou.push({n,t});
    }
    if(novos.length||trocou.length)out.push({d,novos,trocou});
  }
  return out.sort((a,b)=>b.novos.length-a.novos.length||b.trocou.length-a.trocou.length||a.d.localeCompare(b.d));
}
export function marcarVisto(){
  const o=seguidos();if(!S.dom)return;
  for(const d of Object.keys(o)){const a=S.dom.get(d);if(!a)continue;o[d].vistos=[...new Set([...(o[d].vistos||[]),...a.prods])];
    const b=o[d].tit&&typeof o[d].tit==='object'?o[d].tit:{},ag=titAgora(d);for(const n in ag)b[n]=[...new Set([...(b[n]||[]),...ag[n]])].slice(-20);o[d].tit=b}
  gravar(o);
}
export async function renderSeguidos(){
  const box=$('seguidos');if(!box)return;
  if(!Object.keys(seguidos()).length){box.hidden=true;return}
  await carregarConc();
  // quem já seguia antes do aviso de título novo: guarda os títulos de agora como base, sem avisar
  const o=seguidos();let mudou=false;
  if(S.dom&&!S.demo)for(const d of Object.keys(o))if(!o[d].tit&&S.dom.get(d)){o[d].tit=titAgora(d);mudou=true}
  if(mudou)gravar(o);
  const N=novidades();
  if(!N.length){box.hidden=true;return}
  const tot=N.length,nNovo=N.filter(x=>x.novos.length).length,nTit=N.filter(x=>x.trocou.length).length;
  const pb=n=>`<button type="button" class="segp" data-p="${esc(n)}">${esc(n)}</button>`;
  const site=d=>`<button type="button" data-anu="${esc(d)}"><b>${esc(d)}</b></button>`;
  const linha=({d,novos,trocou})=>(novos.length?`<div class="segl">${site(d)} <span>entrou em</span> ${novos.slice(0,4).map(pb).join(' ')}${novos.length>4?` <span>+${novos.length-4}</span>`:''}</div>`:'')
    +(trocou.length?`<div class="segl">${site(d)} <span>apareceu com título novo em</span> ${pb(trocou[0].n)} <q class="segq">${esc(trocou[0].t)}</q>${trocou.length>1?` <span>e em mais ${trocou.length-1} ${pl(trocou.length-1,'produto')}</span>`:''}</div>`:'');
  const titulo=nTit&&!nNovo?(tot===1?'Um anunciante que você segue apareceu com título novo':`${fmt(tot)} anunciantes que você segue apareceram com título novo`)
    :nTit?'Novidade nos anunciantes que você segue'
    :(tot===1?'Um anunciante que você segue entrou em produto novo':`${fmt(tot)} anunciantes que você segue entraram em produto novo`);
  const dica=nTit?' Título novo é sinal de teste de ângulo: abre o produto pra ver o texto inteiro e se o antigo saiu.':'';
  box.hidden=false;
  box.innerHTML=`<div class="wrap"><div class="mbox seg"><span class="mic" aria-hidden="true">👁</span>
    <div class="mt"><b>${titulo}</b><small>Na última coleta (${esc(fmtData(S.ultima))}). Toca no produto pra ver o espaço que sobra, ou no site pra ver a ficha dele.${dica}</small></div>
    <button type="button" class="mx" data-segx aria-label="Já vi, esconder">×</button>
    <div class="mtop segt">${N.slice(0,5).map(linha).join('')}</div></div></div>`;
}
