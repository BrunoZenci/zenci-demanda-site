// Quem divide o leilão contigo: o Piloto lê o relatório "Insights do leilão" da tua campanha (Auction insights,
// baixado em .csv) e cruza cada site com o que o radar do ZenSpy viu nas coletas: em quantos produtos e países ele
// anuncia, se o radar já tinha visto ele nesse produto, e abre a ficha do anunciante. Site que o radar nunca viu
// ganha o atalho pros anúncios dele no Centro de Transparência do Google.
// Colunas da ajuda do Google (support.google.com/google-ads/answer/2579754): parcela de impressões, taxa de
// sobreposição, taxa de posição acima, taxa de parte superior da página, taxa absoluta e parcela de superação.
// "< 10%" vem do Google quando o número é baixo. Só lê o arquivo; nada sai do navegador.
import {lerCsv} from './conversoes.js?v=30';
import {pctGoogle} from './parcela.js?v=30';
import {dominioLimpo,linkTransp} from './espiao.js?v=1';

const tira=s=>String(s||'').toLowerCase().replace(/^\uFEFF/,'').replace(/["']/g,'').replace(/\s+/g,' ').trim();
const RX={
  dom:s=>/(display url|url de visualiza|url de exibi|domínio|dominio|domain)/.test(s),
  is:s=>/(impression share|impr\. share|parcela de impr|parc\. de impr)/.test(s)&&!/(lost|perdid)/.test(s),
  sob:s=>/(overlap|sobreposi)/.test(s),
  acima:s=>/(position above|posição acima|posicao acima)/.test(s),
  topo:s=>/(top of page|parte superior|topo da página|topo da pagina)/.test(s)&&!/abs/.test(s),
  sup:s=>/(outranking|superação|superacao)/.test(s),
};
const EU=/^(you|você|voce|vous|tú|tu|du|sie)$/i;

// -> {leilao:true, eu:{is,isMenor,topo}|null, outros:[{d,is,isMenor,sob,acima,topo,sup}]} ou {erro}
export function lerLeilao(txt){
  const L0=String(txt||'').split(/\r?\n/);
  let h=-1;
  for(let i=0;i<Math.min(10,L0.length);i++){const t=(lerCsv(L0[i])[0]||[]).map(tira);if(t.some(RX.dom)&&(t.some(RX.sob)||t.some(RX.acima)||t.some(RX.sup))){h=i;break}}
  if(h<0)return{erro:'Não achei as colunas do Insights do leilão.'};
  const L=lerCsv(L0.slice(h).join('\n')),cab=L[0].map(tira),ix=f=>cab.findIndex(f);
  const c={dom:ix(RX.dom),is:ix(RX.is),sob:ix(RX.sob),acima:ix(RX.acima),topo:ix(RX.topo),sup:ix(RX.sup)};
  const p=(r,k)=>{if(c[k]<0)return null;const x=pctGoogle(r[c[k]]);return x?x:null};
  let eu=null;const M=new Map();
  for(const r of L.slice(1)){
    const bruto=String(r[c.dom]||'').trim();
    if(!bruto||/^total/i.test(bruto))continue;
    const I=p(r,'is'),row={is:I?I.v:null,isMenor:!!(I&&I.menor),sob:(p(r,'sob')||{}).v??null,acima:(p(r,'acima')||{}).v??null,topo:(p(r,'topo')||{}).v??null,sup:(p(r,'sup')||{}).v??null};
    if(EU.test(bruto)){if(!eu||(row.is||0)>(eu.is||0))eu=row;continue}
    const d=dominioLimpo(bruto);if(!d)continue;
    // relatório segmentado (por campanha ou dia) repete o site: fica a linha em que ele mais apareceu
    const a=M.get(d);if(!a||(row.sob||0)>(a.sob||0))M.set(d,{d,...row});
  }
  const outros=[...M.values()];
  if(!outros.length)return{erro:'O Insights do leilão não tem nenhum outro site no período.'};
  outros.sort((a,b)=>(b.sob||0)-(a.sob||0)||(b.is||0)-(a.is||0));
  return{leilao:true,eu,outros};
}

// cruza com o radar. dom: Map dominio -> {prods:Set, paises:Set} (S.dom); n: o produto do teste
export function cruzar(R,{dom=null,n=''}={}){
  if(!R||!R.outros)return null;
  const itens=R.outros.slice(0,8).map(x=>{
    const r=dom&&dom.get(x.d);
    return{...x,radar:!!r,prods:r?r.prods.size:0,paises:r?[...r.paises]:[],nesse:!!(r&&n&&r.prods.has(n))};
  });
  return{eu:R.eu,itens,total:R.outros.length,carregando:!dom};
}

const pc=x=>x==null?'—':Math.round(x*100)+'%';
const pctTxt=(v,menor)=>menor?'menos de 10%':pc(v);
export function leilaoH(C,{esc,fmt,cname=c=>c}){
  if(!C||!C.itens.length)return'';
  const F=[];
  if(C.eu&&C.eu.is!=null)F.push(`Você apareceu em <b>${pctTxt(C.eu.is,C.eu.isMenor)}</b> das buscas em que podia aparecer.`);
  const top=C.itens[0];
  if(top&&top.sob!=null)F.push(`Quem mais aparece junto contigo é <b>${esc(top.d)}</b>: está em ${pc(top.sob)} das tuas impressões${top.acima!=null?` e fica acima de você em ${pc(top.acima)} delas`:''}.`);
  const escala=C.itens.filter(x=>x.radar&&(x.prods>=3||x.paises.length>=2));
  if(escala.length)F.push(`${escala.length===1?`<b>${esc(escala[0].d)}</b> anuncia`:`${fmt(escala.length)} desses sites anunciam`} vários produtos do radar${escala.length===1?` (${fmt(escala[0].prods)})`:''}: é afiliado que escala. A ficha mostra os títulos e as páginas que ele usa.`);
  const forte=C.itens.filter(x=>!x.radar&&x.acima!=null&&x.acima>=.5);
  if(forte.length&&!C.carregando)F.push(`${forte.map(x=>`<b>${esc(x.d)}</b>`).join(', ')} ${forte.length===1?'fica':'ficam'} acima de você na maioria das vezes e o radar ainda não viu nas coletas: pode ser site novo. Vale abrir os anúncios dele no Google.`);
  const novo=C.itens.filter(x=>x.radar&&!x.nesse);
  if(novo.length)F.push(`${novo.map(x=>`<b>${esc(x.d)}</b>`).join(', ')} já ${novo.length===1?'anuncia':'anunciam'} outros produtos do radar, mas o robô ainda não tinha visto nesse: ${novo.length===1?'entrou':'entraram'} agora ou ${novo.length===1?'anuncia':'anunciam'} só no teu país.`);
  const cel=x=>x.radar
    ?`<button type="button" class="kbtn" data-anu="${esc(x.d)}">ficha</button><small>${fmt(x.prods)} ${x.prods===1?'produto':'produtos'} · ${esc(x.paises.map(cname).join(', '))}${x.nesse?'':' · novo nesse'}</small>`
    :(C.carregando?'<small>carregando…</small>':`<a href="${esc(linkTransp(x.d,['US']))}" target="_blank" rel="noopener">anúncios dele no Google</a><small>fora do radar</small>`);
  return`<div class="lconta"><p><b>🥊 Quem divide o leilão contigo</b> ${fmt(C.total)} ${C.total===1?'site':'sites'} no Insights do leilão</p>
   ${F.length?`<ul>${F.map(f=>`<li>${f}</li>`).join('')}</ul>`:''}
   <table class="lctab"><tr><th>Site</th><th>junto contigo</th><th>acima de você</th><th>no radar</th></tr>${C.itens.map(x=>`<tr><td>${esc(x.d)}<small>parcela ${pctTxt(x.is,x.isMenor)}</small></td><td class="n">${pc(x.sob)}</td><td class="n">${pc(x.acima)}</td><td>${cel(x)}</td></tr>`).join('')}</table>
   <p class="cnote">“Junto contigo” é a taxa de sobreposição e “acima de você” a taxa de posição acima, do Google, só das buscas em que vocês dois apareceram. O radar é o que o robô do ZenSpy viu nas coletas: site que anuncia vários produtos e segue no ar costuma ter a conta fechando. Antes de subir o lance pra passar alguém, compara a página e o anúncio dele com os teus.</p></div>`;
}
export const LCONTA_CSS='.pil .lconta{border:1px solid var(--line,#333);border-radius:12px;padding:8px 12px;margin:10px 0}.pil .lconta ul{margin:6px 0;padding-left:18px;display:grid;gap:6px;font-size:14px}.pil .lctab{width:100%;border-collapse:collapse;font-size:13px}.pil .lctab th,.pil .lctab td{padding:4px 6px;text-align:left;vertical-align:top}.pil .lctab td small{display:block;opacity:.8}.pil .lctab .n{text-align:right}.pil .lctab .kbtn{font-size:12px;padding:2px 8px}';
