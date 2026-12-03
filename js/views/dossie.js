// Painel lateral do produto: resumo, paises, ofertas, kit e anuncios dos concorrentes.
import {S} from '../state.js';
import {$,esc,fmt,nf,usd,short,pl,cname,listPt,selo,urlSegura} from '../util.js';
import {stats,veredito,sinalPais,perTxt,delta,ads,isGrav,sinalTxt,ofertas} from '../stats.js';
import {dadosExtra} from '../api.js';
import {renderKit} from '../kit.js';

export function favBtn(n){const on=S.fav.has(n);$('dFav').setAttribute('aria-pressed',on);$('dFav').textContent=on?'★ Favoritado · tá na Minha lista':'☆ Favoritar'}

function resumo(n,s,v,m){
  const pc=Math.round(s.pct);
  const bp=s.best?`${cname(s.best.cc)} tem ${perTxt(s.best)}`:'';
  const sem=m.sinal_venda!=null?`Ainda sem volume ou anunciantes medidos. Na ${m.plataforma||'plataforma'}, ele tem ${isGrav(m)?'gravity '+nf(m.sinal_venda,1):'EPC de US$ '+nf(m.sinal_venda)}${m.trending?` e tá com trending ${nf(m.trending,1)}`:''}. Os números entram na próxima coleta.`:'O robô ainda não mediu esse produto. Ele entra na próxima coleta.';
  const pouca=`Pouca procura de comprador: nenhum país Tier 1 chega a ${fmt(S.th.m)} buscas por mês. Dá pra testar com orçamento bem pequeno, mas não espere escala.`;
  const nada='Ninguém procura esse nome nos países Tier 1. Antes de anunciar, confira se o produto é conhecido por outro nome.';
  let say={g:`Tem comprador procurando e pouca briga: ${bp}.`,y:`Tem procura, mas já tem gente anunciando. ${bp?bp+'. ':''}Vai com teste pequeno.`,r:`Muito anunciante pra pouca procura. ${bp?bp+'. ':''}Melhor guardar a bala.`,z:v[1]==='Pouca procura'?pouca:v[1]==='Sem procura'?nada:sem}[v[0]];
  if(s.tot&&pc>=S.th.n)say+=` Atenção: ${pc}% das buscas vêm de países cheios de afiliado.`;
  if(m.nome_confuso)say='⚠ Nome confuso: o volume conta só as buscas com review/buy/scam. '+say;
  return say;
}
function porPais(s){
  const t=s.rows.filter(r=>!r.isN&&r.vol).map(r=>({...r,sel:sinalPais(r)[1]}));
  const ord=arr=>arr.sort((p,q)=>q.per-p.per);
  const nomes=arr=>ord(arr).map(r=>cname(r.cc));
  const livre=nomes(t.filter(r=>r.sel==='Livre')),go=nomes(t.filter(r=>r.sel==='Vale testar')),
        may=nomes(t.filter(r=>r.sel==='Com cautela')),av=nomes(t.filter(r=>r.sel==='Saturado')),pouca=nomes(t.filter(r=>r.sel==='Pouca procura'));
  return s.tot?[
    go.length?['g','Onde anunciar',`Começa por ${listPt(go)}.`]:null,
    livre.length?['g','Ninguém anunciando',`${listPt(livre)}: tem procura e nenhum anúncio nessa busca. Bom pra um teste pequeno.`]:null,
    may.length?['','Com cautela',`${listPt(may)}: tem procura, mas já tem concorrência.`]:null,
    av.length?['','Evitar',`${listPt(av)}: muito anunciante pra pouca procura.`]:null,
    pouca.length?['','Pouca procura',`${listPt(pouca)}: menos de ${fmt(S.th.m)} buscas por mês.`]:null
  ].filter(Boolean).map(([c,h,p])=>`<div class="${c}"><b>${h}</b>${esc(p)}</div>`).join(''):'';
}

export function abrir(n){
  if(!S.products[n])return;S.aberto=n;const s=stats(S.products[n]);const v=veredito(s);const m=S.meta[n]||{};const pc=Math.round(s.pct);
  const chips=[m.plataforma,m.categoria,m.sinal_venda!=null?sinalTxt(m):null,m.trending?`Trending ${nf(m.trending,1)}`:null,m.conversao?`Conversão ${nf(m.conversao)}%`:null,m.payout?`${isGrav(m)?'Comissão média':'Payout'} US$ ${nf(m.payout,0)}`:null].filter(Boolean);
  $('dChips').innerHTML=chips.map(c=>`<span class="chip" style="margin:0 6px 6px 0">${esc(c)}</span>`).join('');
  $('dNome').textContent=n;favBtn(n);
  $('dStk').innerHTML=selo(v);
  $('dSay').textContent=resumo(n,s,v,m);
  const cw=s.tot?Math.round(s.clean/s.tot*50):0;
  $('dMeter').innerHTML=s.tot?Array.from({length:50},(_,i)=>i<cw?'<i style="height:100%"></i>':`<i class="n" style="height:${30+((i*37)%55)}%"></i>`).join(''):'';
  $('dMeter').setAttribute('aria-label',s.tot?`${Math.round(s.clean/s.tot*100)}% das buscas são de comprador`:'sem dados');
  const a=ads(n),d=delta(n);
  $('dNums').innerHTML=[
    [short(s.clean),'buscas/mês de comprador'],
    [s.tot?pc+'%':'—','das buscas são de afiliado'],
    [a!=null?fmt(a)+(d>0?' ▲':d<0?' ▼':''):'—',a!=null?`anunciantes nas GEOs Tier 1${d!=null?' ('+(d>0?'+':'')+fmt(d)+' na semana)':''}`:'anunciantes (ainda não contados)']
  ].map(([b,t])=>`<div class="num"><b>${b}</b><span>${t}</span></div>`).join('');
  $('dTodo').innerHTML=porPais(s);
  const max=Math.max(...s.rows.map(r=>r.vol||0),1);
  const ord=[...s.rows].sort((p,q)=>p.isN-q.isN||(p.isN?q.vol-p.vol:q.per-p.per));
  $('dCtry').innerHTML=ord.length?ord.map(r=>{const[c,l]=sinalPais(r);return `<div class="cty"><div class="l1"><span><span class="cc">${esc(cname(r.cc))}</span><button type="button" class="grp" data-cc="${esc(r.cc)}">${r.isN?'conta como afiliado':'conta como comprador'}</button></span><span class="stk ${c}" style="font-size:12px">${l}</span></div>
    <div class="vb"><i class="${r.isN?'n':''}" style="width:${Math.max((r.vol||0)/max*100,1)}%"></i></div>
    <div class="l2"><span><b>${fmt(r.vol)}</b> buscas/mês</span>${r.isN?'':`${r.ads==null?'<span>anunciantes ainda não contados</span>':r.ads===0?'<span><b>ninguém</b> anunciando</span>':`<span><b>${fmt(r.ads)}</b> ${pl(r.ads,'anunciante')}</span><span><b>${fmt(r.per)}</b> por anunciante</span>`}`}${r.cpc?`<span>CPC US$ <b>${esc(usd(r.cpc))}</b></span>`:''}</div></div>`}).join(''):'<p class="count">Sem dados por país ainda.</p>';
  const emax=Math.max(...s.eu.map(r=>r.vol||0),1);
  $('dEuT').textContent=s.euTot?`Europa · ${fmt(s.euTot)} buscas/mês`:'Europa';
  $('dEu').innerHTML=s.eu.some(r=>r.vol)?s.eu.filter(r=>r.vol).map(r=>`<div class="cty"><div class="l1"><span><span class="cc">${esc(cname(r.cc))}</span></span><span class="stk z" style="font-size:12px">Só volume</span></div>
    <div class="vb"><i style="width:${Math.max((r.vol||0)/emax*100,1)}%"></i></div>
    <div class="l2"><span><b>${fmt(r.vol)}</b> buscas/mês</span>${r.cpc?`<span>CPC US$ <b>${esc(usd(r.cpc))}</b></span>`:''}</div></div>`).join(''):'<p class="count">A Europa entra na próxima coleta desse produto.</p>';
  renderOfertas(m);
  extras(n,s);
  document.body.classList.add('open');$('dossie').setAttribute('aria-hidden','false');
}
export function fechar(){document.body.classList.remove('open');$('dossie').setAttribute('aria-hidden','true');S.aberto=null}

function renderOfertas(m){
  const O=ofertas(m);
  if(O.length<2){$('dOfertas').innerHTML=O[0]&&O[0].restricoes?`<div class="warn" style="margin:0 0 22px"><b>Atenção:</b> na ${esc(O[0].plataforma)}, essa oferta ${esc(O[0].restricoes)}. Confirme com o gerente antes de rodar no Google Ads.</div>`:'';return}
  const linha=(o,i)=>{const g=o.sinal_nome==='Gravity';const sinalO=o.sinal_venda!=null?(g?`gravity ${nf(o.sinal_venda,1)}`:`EPC US$ ${nf(o.sinal_venda)}`):'';
    const ex=[sinalO,o.trending?`trending ${nf(o.trending,1)}`:'',o.conversao?`conversão ${nf(o.conversao)}%`:''].filter(Boolean).join(' · ');
    return `<div class="of${i===0?' of1':''}"><div><b>${esc(o.plataforma)}</b>${i===0?'<span class="tag1">melhor oferta</span>':''}<small>${esc(ex)}</small>${o.restricoes?`<small class="ofr">⚠ ${esc(o.restricoes)}</small>`:''}</div><strong>${o.payout?'US$ '+nf(o.payout,0)+'<em>por venda</em>':'—'}</strong></div>`};
  $('dOfertas').innerHTML=`<h3>Onde promover</h3><p class="count" style="margin:-4px 0 10px">Esse produto está em ${O.length} plataformas. A melhor é a que libera Google Ads e paga mais comissão por venda.</p><div class="ofs">${O.map(linha).join('')}</div>`;
}

function renderAds(n,X){
  const a=ads(n);
  if(!X.ads.length){$('dAds').innerHTML=`<div class="kbox"><p>${a==null?'Os anúncios desse produto entram quando o robô contar os anunciantes dele.':`Ninguém anunciando em "${esc(n)} review" e "${esc(n)} buy" nos GEOs Tier 1 na última coleta. Espaço livre.`}</p></div>`;return}
  const by={};for(const x of X.ads){const k=x.dominio;(by[k]||(by[k]={...x,ps:new Set()})).ps.add(x.pais)}
  const L=Object.values(by).sort((p,q)=>q.ps.size-p.ps.size||(p.posicao||9)-(q.posicao||9));
  const norm=t=>String(t||'').toLowerCase().replace(/[^a-z0-9]/g,'');const alvo=norm(n);
  const fala=x=>alvo.length>2&&[x.titulo,x.descricao,x.url,x.dominio].some(t=>norm(t).includes(alvo));
  const rel=L.filter(fala),out=L.filter(x=>!fala(x));
  const adH=x=>{const href=urlSegura(x.url);return `<div class="ad"><div class="du"><span>Patrocinado · <b>${esc(x.dominio)}</b></span><span>${[...x.ps].map(cname).join(', ')}</span></div>
    <h5>${esc(x.titulo||'(sem título)')}</h5><p>${esc(x.descricao||'')}</p>${href?`<a href="${esc(href)}" target="_blank" rel="noopener nofollow noreferrer">ver a página ↗</a>`:''}</div>`};
  $('dAds').innerHTML=(rel.length?`<p class="count" style="margin:0">${rel.length} ${pl(rel.length,'anunciante')} falando de ${esc(n)} na última coleta ("${esc(n)} review" e "${esc(n)} buy").</p>`+rel.map(adH).join('')
     :`<div class="kbox"><p>Nenhum anúncio cita ${esc(n)} pelo nome. Quem aparece nessa busca são lojas genéricas: espaço pra um anúncio focado no produto.</p></div>`)
   +(out.length?`<details class="adx"${rel.length?'':' open'}><summary>${out.length} ${pl(out.length,'outro')} ${pl(out.length,'anúncio')} na mesma busca (lojas genéricas)</summary>${out.map(adH).join('')}</details>`:'');
}

export async function extras(n,s){
  $('dKit').innerHTML='<div class="kbox"><p>Carregando…</p></div>';$('dAds').innerHTML='';
  let X;try{X=await dadosExtra(n)}catch(e){console.error(e);X={pal:[],ads:[]}}
  if(S.aberto!==n)return;
  renderKit(n,s,X);renderAds(n,X);
}
