// Página no ar que ficou pra trás do produtor (ideia 113): o Script v26 já manda pro ZenSpy uma cópia enxuta da
// página que cada campanha ativa abre (tabela gestor_paginas, ideia 112), e o robô vigia a página de vendas do
// produtor (preço e checkout, js/produtor.js) e lê a ficha dele (pacotes, garantia). Aqui o ZenSpy cruza as duas:
// a página do afiliado ainda diz "Only $69" quando o produtor já cobra US$ 79, promete 90 dias de garantia quando o
// produtor dá 60, ou o botão ainda leva pro checkout antigo. O Google reprova por oferta indisponível
// (support.google.com/adspolicy/answer/7048464), quem chega esperando um preço e vê outro não compra, e link pro
// checkout antigo não paga comissão. Antes o afiliado tinha que perceber sozinho; agora a faixa da conta aponta a
// frase, o lugar e o número certo. Só lê: não muda a conta, nem a página. Precisa da 112 (pagAuto) no ar.
import {esc} from './util.js';
import {regua,conferirTexto} from './precoanuncio.js?v=6';

const MAX_PAG=4,MAX_ITENS=4,DIA=864e5;
const BLOCO=/<\/?(?:p|li|h[1-6]|div|td|th|tr|br|section|article|button|header|footer|ul|ol|table|form|option|figcaption|blockquote|dd|dt|label)\b[^>]*>/gi;
const VELHO=/\b(retail|regular(?:ly)?|normal(?:ly)?|original(?:ly)?|list price|was|instead of|value|valor real|de)\s*[:\-]?\s*$/i;
const ENT={amp:'&',nbsp:' ',quot:'"',apos:"'",lt:'<',gt:'>',dollar:'$',ndash:'-',mdash:'-',rsquo:"'",lsquo:"'",rdquo:'"',ldquo:'"',hellip:'...'};
const us=v=>`US$ ${v%1?v.toFixed(2).replace('.',','):v}`;
const dm=d=>d?`${String(d).slice(8,10)}/${String(d).slice(5,7)}`:'';
const perto=(x,v)=>Math.abs(x-v)<=Math.max(1,v*.02);

function ent(s){
  return s.replace(/&#x([0-9a-f]{1,5});/gi,(_,h)=>String.fromCodePoint(parseInt(h,16)))
    .replace(/&#([0-9]{1,6});/g,(_,d)=>String.fromCodePoint(+d))
    .replace(/&([a-z]{2,7});/gi,(m,k)=>ENT[k.toLowerCase()]??m);
}
// código da página -> blocos de texto que o leitor vê (sem script, estilo, preço riscado nem comentário)
export function blocos(html){
  let s=String(html||'').slice(0,200000)
    .replace(/<!--[\s\S]*?-->/g,' ')
    .replace(/<(script|style|noscript|template|svg|s|del|strike)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,' ')
    .replace(BLOCO,'\n').replace(/<[^>]+>/g,' ');
  s=ent(s);
  const L=[];
  for(let b of s.split(/\n+/)){
    b=b.replace(/\s+/g,' ').trim();if(b.length<4)continue;
    if(b.length<=300){L.push(b);continue}
    for(const f of b.split(/(?<=[.!?])\s+/))if(f.trim().length>=4)L.push(f.trim().slice(0,300));
  }
  return L.slice(0,800);
}
// endereços pra fora (links, botões e scripts que mandam pra outro site)
export function hosts(html){
  const H=new Set();
  for(const m of String(html||'').matchAll(/https?:\/\/([a-z0-9][a-z0-9.-]{0,120}\.[a-z]{2,24})(?=[\/?#:"'\s)]|$)/gi))H.add(m[1].toLowerCase());
  return[...H];
}
const casa=(h,alvo)=>h===alvo||h.endsWith('.'+alvo);

// régua da página do produtor: a ficha (pacotes, garantia) com o preço que o robô viu depois dela, se for mais novo
export function reguaAtual(D,prc){
  const R=regua(D);
  if(!prc||!prc.para||!prc.para.length)return R;
  const em=String(prc.em||'');
  if(R&&R.em&&em&&em<R.em)return R;   // a ficha é mais nova que a troca: vale a ficha
  const pg=prc.para.map(Number).filter(v=>v>0);
  const tot=[...new Set(pg.flatMap(v=>[2,3,4,5,6].map(q=>Math.round(v*q*100)/100)))];   // total de 2 a 6 frascos no preço novo
  return{...(R||{dias:null,cheio:null,pct:null,em:''}),pg,tot,min:Math.min(...pg),max:Math.max(...pg),em:em||(R&&R.em)||''};
}
function trecho(b,x){
  const i=b.indexOf(String(x).split('.')[0]);
  if(b.length<=110)return b;
  const c=Math.max(0,(i<0?0:i)-50);
  return(c?'…':'')+b.slice(c,c+110).trim()+(c+110<b.length?'…':'');
}

// uma página guardada contra o produtor -> achados [{k,x,v,velho,trecho,n}]
export function conferirPagina(html,D,{prc=null,ck=null,nome=''}={}){
  const R=reguaAtual(D,prc),A=new Map();
  const deS=prc?(prc.de||[]).map(Number).filter(v=>!(prc.para||[]).map(Number).some(p=>perto(v,p))):[];
  const entrou=prc?(prc.para||[]).map(Number).filter(v=>!(prc.de||[]).map(Number).some(d=>perto(v,d))):[];
  const nomeRe=nome?new RegExp(String(nome).split(/\s+/).filter(w=>w.length>=4).map(w=>w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')||'^$','i'):null;
  const ctx=/bottle|jar|pack|order|frasco|pote|per |each|only|today|price|cost|pay|buy|discount|off\b|deal|special/i;
  if(R)for(const b of blocos(html)){
    if(!/\d/.test(b))continue;
    const c=conferirTexto(b,R,'D');
    for(const e of c.erros){
      if(e.k==='preco'){
        if(e.abaixo)continue;   // "menos de US$ X" em página é comparação solta demais
        const i=b.search(new RegExp(`\\$\\s?${String(e.x).replace('.','[.,]')}(?!\\d)|${String(e.x).replace('.','[.,]')}\\s?(?:USD|US\\$|\\$)`));
        if(i>=0&&VELHO.test(b.slice(Math.max(0,i-22),i)))continue;   // preço "de" ou riscado, não o que se paga
        const velho=deS.some(v=>perto(e.x,v));
        if(!velho&&!((nomeRe&&nomeRe.test(b))||ctx.test(b)))continue;   // preço solto, sem falar do produto: fica de fora
        const v=velho&&entrou.length?entrou.reduce((a,y)=>Math.abs(y-e.x)<Math.abs(a-e.x)?y:a):e.v;
        const k=`p${e.x}`;if(A.has(k)){A.get(k).n++;continue}
        A.set(k,{k:'preco',x:e.x,v,velho,trecho:trecho(b,e.x),n:1});
      }else{
        const k=`${e.k[0]}${e.x}`;if(A.has(k)){A.get(k).n++;continue}
        A.set(k,{k:e.k,x:e.x,v:e.v,velho:false,trecho:trecho(b,e.x),n:1});
      }
    }
  }
  if(ck&&ck.de&&ck.de.length){
    const H=hosts(html),para=(ck.para||[]).map(String);
    for(const h of ck.de.map(String).filter(h=>!para.some(p=>casa(h,p)||casa(p,h)))){
      if(H.some(x=>casa(x,h)))A.set(`c${h}`,{k:'checkout',x:h,v:para[0]||'',velho:true,trecho:'',n:1,em:ck.em||''});
    }
  }
  const ord={checkout:0,preco:1,garantia:2,desconto:3};
  return[...A.values()].sort((a,b)=>(b.velho-a.velho)||(ord[a.k]-ord[b.k])||(b.n-a.n)).slice(0,MAX_ITENS).map(x=>({...x,desde:x.k==='checkout'?(ck&&ck.em)||'':x.velho?(prc&&prc.em)||'':(R&&R.em)||''}));
}

// páginas guardadas (gestor_paginas) -> [{url,camp,nome,achados}] só das que têm achado
export function lerPaginaProdutor(P,{produtoDe=()=>'',dadosDe=()=>null,trocas=()=>({})}={}){
  const out=[];
  for(const p of P||[]){
    if(!p||!p.url||!p.html)continue;
    const camp=String(p.campanhas||'').split(', ').filter(Boolean),nome=camp.map(produtoDe).find(n=>n&&n!=='-')||'';
    if(!nome)continue;
    const T=trocas(nome)||{},D=dadosDe(nome,camp[0]);
    if(!D&&!T.prc&&!T.ck)continue;
    let A=[];try{A=conferirPagina(String(p.html),D,{prc:T.prc,ck:T.ck,nome})}catch(e){A=[]}
    if(A.length)out.push({url:String(p.url),camp,nome,achados:A});
  }
  return out.sort((a,b)=>b.achados.filter(x=>x.velho).length-a.achados.filter(x=>x.velho).length).slice(0,MAX_PAG);
}

function frase(x){
  const vezes=x.n>1?` (${x.n} lugares)`:'';
  if(x.k==='checkout')return`o botão ainda leva pra <b>${esc(x.x)}</b>; o produtor passou a vender por ${x.v?`<b>${esc(x.v)}</b>`:'outro checkout'}${x.desde?` em ${esc(dm(x.desde))}`:''}. Venda por lá pode não pagar comissão: troca pelo teu link de afiliado novo.`;
  if(x.k==='preco')return x.velho
    ?`diz <b>${esc(us(x.x))}</b>${vezes}, o preço antigo; o produtor cobra <b>${esc(us(x.v))}</b>${x.desde?` desde ${esc(dm(x.desde))}`:''}.`
    :`diz <b>${esc(us(x.x))}</b>${vezes}; na página do produtor o frasco sai por outro valor (o mais perto é <b>${esc(us(x.v))}</b>).`;
  if(x.k==='garantia')return`promete garantia de <b>${x.x} dias</b>${vezes}; o produtor dá <b>${x.v}</b>.`;
  return`diz <b>${x.x}% de desconto</b>${vezes}; o maior desconto na página do produtor é <b>${x.v}%</b>.`;
}
export function paginaProdutorH(L,{ex=false}={}){
  if(!L||!L.length)return'';
  const n=L.length,velho=L.some(p=>p.achados.some(x=>x.velho));
  const li=L.map(p=>`<li class="gpol p"><span>💲 <b>${esc(p.url)}</b>${p.camp.length?` (${esc(p.camp.slice(0,2).join(', '))})`:''}:</span><ul class="gqsd">${p.achados.map(x=>`<li>${frase(x)}${x.trecho?` <small>Na página: “${esc(x.trecho)}”</small>`:''}</li>`).join('')}</ul></li>`).join('');
  return`<div class="gpolb gfunb gpagprod"><p class="gctit"><b>${n===1?'Tua página no ar':`${n} páginas no ar`} ${velho?'ficou pra trás do produtor':'não bate com o produtor'}</b></p><ul>${li}</ul>
  <p class="cnote">Da página que o script mandou, conferida com a página de vendas do produtor que o robô do ZenSpy lê todo dia${ex?' (aqui é um exemplo)':''}. O Google reprova anúncio que leva pra oferta que não está lá (oferta indisponível), e quem chega esperando um preço e vê outro não compra. Troca na página, sobe de novo e confere o link de afiliado: na próxima execução o script manda a página nova e o aviso some. Se o produtor mudou de novo, vale o que está na página dele.</p></div>`;
}

// demo: a página do 2º produto ficou com o preço antigo, a garantia copiada e o checkout de antes
export function demoDefasada(P,nome){
  return(P||[]).map(p=>{
    if(!nome||!String(p.campanhas||'').includes(nome))return p;
    const extra=`<h2>Where to buy ${nome}</h2><p>${nome} costs only $69 per bottle today on the official website, with free shipping on 3 or 6 bottles.</p><p>Every order is backed by a 90-day money back guarantee.</p><p><a class="btn" href="https://pay.clickbank.net/?cbitems=1&amp;vtid=zs">Order ${nome} now</a></p>`;
    return{...p,html:String(p.html).replace('</h1>',`</h1>${extra}`)};
  });
}
