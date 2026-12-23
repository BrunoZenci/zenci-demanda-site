// O botão da página no ar paga outra pessoa (ideia 116): o Script v26 já manda pro ZenSpy uma cópia enxuta da página
// que cada campanha ativa abre (tabela gestor_paginas, ideia 112). Aqui o ZenSpy lê os links de compra dessa página
// e confere de quem é a venda: hoplink da ClickBank com apelido que não é o teu, ID de afiliado diferente do link que
// você salvou no ZenSpy, botão que vai direto pro formulário de pedido ou pra página do produtor sem o teu ID, texto
// de exemplo esquecido (TEUAPELIDO), link encurtado que perde o código do clique, e página sem nada que leve o gclid
// pro link. Página copiada de outro afiliado, modelo comprado, freelancer ou site invadido costumam trocar o ID sem o
// afiliado ver: o Google cobra o clique e a comissão vai pra outra conta. Antes só a compra de teste mostrava isso;
// agora a faixa da conta aponta o botão e o ID certo. Só lê: não muda a conta nem a página. Precisa da 112 (pagAuto).
import {esc} from './util.js';
import {redeDoHost} from './outrarede.js?v=2';

const MAX_PAG=4;
const ENCURTA=/^(bit\.ly|tinyurl\.com|cutt\.ly|t\.co|ow\.ly|is\.gd|rebrand\.ly|shorturl\.at|rb\.gy|tiny\.cc|buff\.ly|s\.id|v\.gd)$/i;
const MARCA=/^(teu_?apelido|seu_?apelido|apelido|your_?(nick|nickname|id|affiliate|aff|name)|affiliate_?id|aff_?id|nick|nickname|x{3,})$/i;
// nomes de parâmetro que costumam levar o ID do afiliado (só compara o mesmo nome entre o link da página e o salvo)
const IDPAR=/^(aff|affid|aff_id|affiliate|affiliate_id|affiliateid|a|aid|ref|refid|ref_id|partner|partner_id|pid)$/i;
const host=u=>{try{return new URL(u).hostname.toLowerCase().replace(/^www\./,'')}catch(e){return''}};
const dom=h=>String(h||'').split('.').slice(-2).join('.');
const curto=u=>{try{const x=new URL(u);return(x.hostname.replace(/^www\./,'')+x.pathname).replace(/\/$/,'').slice(0,60)}catch(e){return String(u).slice(0,60)}};
const ent=s=>String(s).replace(/&amp;/gi,'&').replace(/&#0*38;/g,'&').replace(/&#x0*26;/gi,'&');

// endereços completos que o visitante segue: href, action, data-href/url/link e botão com location ou window.open
// (fora daí, endereço em texto, imagem ou schema não leva ninguém a comprar)
const ALVO=[/\b(?:href|action|data-(?:href|url|link))\s*=\s*["']\s*(https?:\/\/[^"'\s<>]+)/gi,/(?:location(?:\.href)?\s*=|location\.(?:assign|replace)\(|window\.open\()\s*["'](https?:\/\/[^"'\s<>]+)/gi];
export function linksDaPagina(html){
  const L=new Set(),t=String(html||'').slice(0,200000);
  for(const re of ALVO)for(const m of t.matchAll(re)){
    let u=ent(m[1]).replace(/[.,;]+$/,'');
    try{u=new URL(u).href}catch(e){continue}
    L.add(u);
  }
  return[...L];
}
function idsDe(u){
  const R={};let x;try{x=new URL(u)}catch(e){return R}
  for(const[k,v]of x.searchParams)if(IDPAR.test(k)&&v)R[k.toLowerCase()]=v.toLowerCase();
  const p=x.pathname.split('/').filter(Boolean);
  if(/digistore24\.com$/.test(x.hostname)&&p[0]==='redir'&&p[2])R['/redir']=p[2].toLowerCase();
  return R;
}
const temExemplo=u=>{let t=u;try{t=decodeURIComponent(u)}catch(e){}if(/[{}\[\]]/.test(t)&&!/\{(gclid|gbraid|wbraid|lpurl)\}/i.test(t))return true;
  let x;try{x=new URL(u)}catch(e){return false}
  return[...x.hostname.split('.'),...x.pathname.split('/'),...x.searchParams.values()].some(s=>{try{s=decodeURIComponent(s)}catch(e){}return MARCA.test(String(s).trim())})};
// apelido de um hoplink: affiliate= ou o subdomínio antigo apelido.vendor.hop.clickbank.net
function apelidoHop(u){
  let x;try{x=new URL(u)}catch(e){return''}
  const a=x.searchParams.get('affiliate');if(a)return a.toLowerCase();
  const p=x.hostname.toLowerCase().split('.');return p.length>=5?p[p.length-5]:'';
}

// confere um link de compra; nick = apelido da ClickBank salvo, ref = link de afiliado salvo pro produto,
// prod = domínios do produtor (meta.url e ofertas)
export function conferirLink(u,{nick='',ref='',prod=[]}={}){
  const h=host(u),A=[];
  if(!h)return A;
  const r=redeDoHost(h),P=new Set((prod||[]).map(dom).filter(Boolean));
  if(ENCURTA.test(h)){A.push({k:'encurta',nivel:'r',x:h,link:curto(u)});return A}
  if(!r&&!P.has(dom(h)))return A;
  if(temExemplo(u)){A.push({k:'exemplo',nivel:'r',link:curto(u)});return A}
  nick=String(nick||'').trim().toLowerCase();
  if(r==='ClickBank'){
    if(/(^|\.)hop\.clickbank\.net$/.test(h)){
      const a=apelidoHop(u);
      if(!a)A.push({k:'semid',nivel:'r',x:'hop',link:curto(u)});
      else if(nick&&a!==nick)A.push({k:'outroid',nivel:'r',x:a,v:nick,rede:r,cb:1,link:curto(u)});
      return A;
    }
    // formulário de pedido: o affiliate= vem codificado, então só confere se está lá
    if(/(^|\.)pay\.clickbank\.net$/.test(h)){let x;try{x=new URL(u)}catch(e){}
      if(x&&!x.searchParams.get('affiliate'))A.push({k:'semid',nivel:'r',x:'pay',link:curto(u)});
      return A}
  }
  // mesmo domínio do link salvo: o ID de cada parâmetro tem que ser o mesmo
  if(ref&&dom(host(ref))===dom(h)){
    const I=idsDe(u),R=idsDe(ref);
    for(const k of Object.keys(R))if(I[k]&&I[k]!==R[k]&&!MARCA.test(I[k])){A.push({k:'outroid',nivel:'r',x:I[k],v:R[k],par:k,rede:r,link:curto(u)});break}
    if(A.length)return A;
  }
  // página de vendas do produtor sem parâmetro nenhum
  if(!r&&P.has(dom(h))){let x;try{x=new URL(u)}catch(e){}
    if(x&&!x.search&&!/\/(aff|ref|go|redir|track|r|order|checkout|buy)\b/i.test(x.pathname)&&!/\.(css|js|png|jpe?g|gif|webp|svg|ico|woff2?|pdf)$/i.test(x.pathname))A.push({k:'produtor',nivel:'r',x:h,link:curto(u)});
  }
  return A;
}

// o código leva o gclid pro link? (nome do parâmetro, ou script do próprio site onde isso pode estar)
function semGclid(html,url){
  const t=String(html||'');
  if(/gclid|gbraid|wbraid|_gcl_|gclsrc/i.test(t))return false;
  const h=host(url);
  for(const m of t.matchAll(/<script\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/gi)){const s=ent(m[1]);if(!/^https?:|^\/\//i.test(s)||dom(host(s.replace(/^\/\//,'https://')))===dom(h))return false}
  return true;
}

// P = linhas de gestor_paginas; produtoDe(campanha) -> nome; refDe(nome) -> link salvo; metaDe(nome) -> meta
export function lerLinkPagina(P,{produtoDe=()=>'',nick='',refDe=()=>'',metaDe=()=>({})}={}){
  const out=[],hops=new Map();
  for(const p of P||[]){
    if(!p||!p.url||!p.html)continue;
    const camp=String(p.campanhas||'').split(', ').filter(Boolean),nome=camp.map(produtoDe).find(n=>n&&n!=='-')||'';
    const m=(nome&&metaDe(nome))||{},prod=[m.url,...((m.ofertas||[]).map(o=>o&&o.url))].map(host).filter(Boolean);
    const self=dom(host(p.url)),L=linksDaPagina(p.html).filter(u=>dom(host(u))!==self);
    const A=[],vistos=new Set();let rede=0,bom=0;
    for(const u of L){
      const h=host(u);if(redeDoHost(h))rede++;
      if(/(^|\.)hop\.clickbank\.net$/.test(h)){const a=apelidoHop(u);if(a&&!MARCA.test(a)){if(!hops.has(a))hops.set(a,[]);hops.get(a).push(p.url)}}
      const X=conferirLink(u,{nick,ref:nome?refDe(nome):'',prod});
      if(!X.length&&(redeDoHost(h)||new Set(prod.map(dom)).has(dom(h))))bom++;
      for(const x of X){const c=x.k+'|'+(x.x||'')+'|'+(x.v||'');if(!vistos.has(c)){vistos.add(c);A.push(x)}}
    }
    // link solto pra página do produtor numa página que já tem botão com o teu ID: só aviso
    for(const x of A)if(x.k==='produtor'&&bom)x.nivel='a';
    if(rede&&semGclid(p.html,p.url))A.push({k:'gclid',nivel:'a'});
    out.push({url:String(p.url),camp,nome,achados:A});
  }
  // sem apelido salvo: apelidos diferentes nas tuas páginas
  if(!String(nick||'').trim()&&hops.size>1){
    const nomes=[...hops.keys()];
    for(const o of out)if(nomes.some(a=>hops.get(a).includes(o.url)))o.achados.push({k:'varios',nivel:'a',x:nomes.slice(0,4)});
  }
  return out.filter(o=>o.achados.length)
    .sort((a,b)=>b.achados.filter(x=>x.nivel==='r').length-a.achados.filter(x=>x.nivel==='r').length).slice(0,MAX_PAG);
}

function frase(x){
  if(x.k==='outroid')return x.cb
    ?`o botão leva pro hoplink da ClickBank com o apelido <b>${esc(x.x)}</b>; o teu é <b>${esc(x.v)}</b>. Toda venda que sai dessa página vai pra ${esc(x.x)}: troca pelo teu hoplink (botão Promote do produto, na ClickBank).`
    :`o botão usa o ID <b>${esc(x.x)}</b>${x.rede?` na ${esc(x.rede)}`:''}; o link de afiliado que você salvou no ZenSpy usa <b>${esc(x.v)}</b>. Se não é teu, a comissão vai pra outra conta: troca pelo link do teu painel.`;
  if(x.k==='semid')return x.x==='pay'
    ?`o botão vai direto pro formulário de pedido da ClickBank (<b>pay.clickbank.net</b>) sem o teu apelido. Quem chega do Google não passou pelo teu hoplink, então a venda não é tua: troca pelo teu hoplink.`
    :`o hoplink da ClickBank está sem o apelido (affiliate=). A ClickBank não sabe que a venda é tua: pega o link pronto no botão Promote do produto.`;
  if(x.k==='exemplo')return`o link de compra ainda tem o texto de exemplo no lugar do ID (como TEUAPELIDO ou YOUR_ID). A rede não sabe de quem é a venda: troca pelo teu link.`;
  if(x.k==='encurta')return`o botão usa link encurtado (<b>${esc(x.x)}</b>). O código do clique não passa pelo encurtador e a venda não volta pro Google: usa o link inteiro da rede.`;
  if(x.k==='produtor')return x.nivel==='r'
    ?`o botão leva pra página de vendas do produtor (<b>${esc(x.x)}</b>) sem o teu ID de afiliado. A venda que sai daí não é tua: troca pelo teu link de afiliado.`
    :`um link vai pra página do produtor (<b>${esc(x.x)}</b>) sem o teu ID. O botão principal está certo; quem clica nesse outro compra sem ser venda tua.`;
  if(x.k==='varios')return`as tuas páginas usam apelidos diferentes na ClickBank: <b>${x.x.map(esc).join(', ')}</b>. Confere qual é o teu e troca os outros; dá pra salvar o teu apelido no dossiê de um produto da ClickBank.`;
  return`não achei no código da página nada que leve o código do clique (gclid) pro link de afiliado. Sem ele, a venda não volta pro Google pela ponte e o lance não aprende. A página que o ZenSpy monta já faz isso; numa página tua, confere com quem fez.`;
}
export function linkPaginaH(L,{ex=false}={}){
  if(!L||!L.length)return'';
  const todos=L.flatMap(p=>p.achados),outro=todos.some(x=>x.k==='outroid'),r=todos.some(x=>x.nivel==='r'),n=L.length;
  const tit=outro?`${n===1?'O botão da tua página no ar paga':'Botões das tuas páginas no ar pagam'} outro afiliado`
    :r?`${n===1?'O botão da tua página no ar não paga':'Botões das tuas páginas no ar não pagam'} comissão pra você`
    :`Confere o link de compra ${n===1?'da tua página no ar':'das tuas páginas no ar'}`;
  const li=L.map(p=>`<li class="gpol ${p.achados.some(x=>x.nivel==='r')?'p':''}"><span>🔗 <b>${esc(p.url)}</b>${p.camp.length?` (${esc(p.camp.slice(0,2).join(', '))})`:''}:</span><ul class="gqsd">${p.achados.map(x=>`<li>${x.nivel==='r'?'⛔ ':'⚠ '}${frase(x)}${x.link?` <small>Link: ${esc(x.link)}</small>`:''}</li>`).join('')}</ul></li>`).join('');
  return`<div class="gpolb gfunb glinkpag"><p class="gctit"><b>💸 ${tit}</b></p><ul>${li}</ul>
  <p class="cnote">Do código da página que o script mandou${ex?' (aqui é um exemplo)':''}, conferido com o teu apelido da ClickBank e o link de afiliado que você salvou no ZenSpy. Página copiada de outro afiliado, modelo comprado ou site invadido costumam trocar o ID sem você ver: o Google cobra o clique e a comissão vai pra outra conta. Troca na página e sobe de novo: na próxima execução o aviso some. Pra ter certeza, faz uma compra de teste ou pede pro gerente da rede conferir. Só lê, não muda nada.</p></div>`;
}

// demo: as páginas passam o gclid (script da ponte) e o botão da 1ª ganhou o hoplink de outro afiliado
export const NICK_DEMO='zenspydemo';
export function demoLinkPagina(P,nome){
  const sl=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]+/g,'').slice(0,10);
  const ponte=`<script>(function(){var g=new URLSearchParams(location.search).get('gclid');if(g)document.querySelectorAll('a[href*="clickbank.net"]').forEach(function(a){a.href+=(a.href.indexOf('?')<0?'?':'&')+'tid='+encodeURIComponent(g)})})();</script>`;
  return(P||[]).map(p=>{
    let html=String(p.html).replace('</body>',`${ponte}</body>`);
    if(nome&&String(p.campanhas||'').includes(nome))html=html.replace('</h1>',`</h1><p><a class="btn" href="https://hop.clickbank.net/?affiliate=bestdeals24&amp;vendor=${sl(nome)}">Visit the official ${esc(nome)} website</a></p>`);
    else html=html.replace(/(href="https:\/\/pay\.clickbank\.net\/\?[^"]*)"/,`$1&amp;affiliate=${NICK_DEMO}"`);
    return{...p,html};
  });
}
