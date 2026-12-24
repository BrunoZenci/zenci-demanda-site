// O produtor anuncia a própria marca (ideia 122): quando o dono do produto paga clique na busca do nome dele no país,
// o afiliado disputa o topo com a página oficial, que tem Índice de qualidade alto, e o clique sai mais caro; muitos
// produtores que fazem isso também proíbem afiliado de anunciar a marca. O robô já guarda quem apareceu em cada
// coleta e país (anuncios) e o ZenSpy já sabe o site do produtor (meta.url e as ofertas). Aqui ele cruza os dois e
// mostra, país a país, onde o produtor aparece, quantas vezes em 1º, se começou agora, e onde ele não anuncia.
// Só lê o que o robô já coletou: não gasta dado novo.
import {esc,pl,cname,emPais} from './util.js';
import {redeDoHost} from './outrarede.js?v=2';
import {chaveColeta} from './mudou.js?v=7';

// sites que hospedam a página de muitos produtores: aparecer neles não é o produtor anunciando
const HOSPEDA=/(^|\.)(example\.com|clickfunnels\.com|myshopify\.com|wixsite\.com|wordpress\.com|blogspot\.com|amazon\.[a-z.]+|walmart\.com|ebay\.[a-z.]+|google\.com|youtube\.com|facebook\.com)$/i;
const host=u=>{try{return new URL(/^https?:/i.test(u)?u:'https://'+u).hostname.toLowerCase().replace(/^www\./,'')}catch(e){return''}};
// domínio registrável aproximado (exemplo.co.uk fica com 3 partes)
export function dom(h){
  const p=String(h||'').toLowerCase().replace(/^www\./,'').split('.').filter(Boolean);
  if(p.length<2)return'';
  const dois=p.length>=3&&/^(co|com|org|net|gov|ac)$/.test(p[p.length-2])&&p[p.length-1].length===2;
  return p.slice(dois?-3:-2).join('.');
}
// sites do produtor: o da ficha e os das ofertas, menos rede de afiliado, loja e hospedagem genérica
export function sitesDoProdutor(meta,hospedaDemo=false){
  const m=meta||{},S=new Set();
  for(const u of[m.url,...((Array.isArray(m.ofertas)?m.ofertas:[]).map(o=>o&&o.url))]){
    const h=host(String(u||''));if(!h)continue;
    if(redeDoHost(h))continue;
    if(HOSPEDA.test(h)&&!(hospedaDemo&&/(^|\.)example\.com$/.test(h)))continue;
    const d=dom(h);if(d)S.add(d);
  }
  return[...S];
}

// hist [{pais,dominio,data,posicao}] + sites do produtor -> {paises:[{cc,ap,tot,topo,agora,novo}], livres:[cc], doms}
// ou null quando o produtor não aparece. agora = apareceu na última coleta do país; novo = só na última.
export function produtorNaBusca(hist,sites,paisesAlvo=[]){
  const D=new Set((sites||[]).map(dom).filter(Boolean));
  if(!D.size||!Array.isArray(hist)||!hist.length)return null;
  const por=new Map();   // cc -> Map(coleta -> {tem, pos})
  for(const r of hist){
    const cc=String(r&&r.pais||''),dt=String(r&&r.data||'');
    if(!cc||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(dt))continue;
    const k=chaveColeta(dt);
    if(!por.has(cc))por.set(cc,new Map());
    const M=por.get(cc);if(!M.has(k))M.set(k,{tem:false,topo:false});
    if(D.has(dom(r.dominio))){const x=M.get(k);x.tem=true;if(Number(r.posicao)===1)x.topo=true}
  }
  const paises=[],vistos=new Set();
  for(const[cc,M]of por){
    vistos.add(cc);
    const ks=[...M.keys()].sort(),ult=ks[ks.length-1],ap=ks.filter(k=>M.get(k).tem).length;
    if(!ap)continue;
    const agora=M.get(ult).tem,novo=agora&&ap===1&&ks.length>=2;
    paises.push({cc,ap,tot:ks.length,topo:ks.filter(k=>M.get(k).topo).length,agora,novo});
  }
  if(!paises.length)return null;
  paises.sort((a,b)=>b.agora-a.agora||b.ap/b.tot-a.ap/a.tot);
  const livres=[...new Set([...vistos,...(paisesAlvo||[])])].filter(cc=>vistos.has(cc)&&!paises.some(p=>p.cc===cc));
  return{paises,livres,doms:[...D]};
}

// o produtor disputa a marca agora no país? (pra quem escolhe país ou lê a conta)
export function disputaNoPais(R,cc){
  const p=R&&R.paises.find(x=>x.cc===String(cc||'').toUpperCase());
  return p&&p.agora?p:null;
}

export function produtorMarcaH(n,R,{ex=false}={}){
  if(!R)return'';
  const ag=R.paises.filter(p=>p.agora),ant=R.paises.filter(p=>!p.agora);
  if(!ag.length&&!ant.length)return'';
  const nome=cc=>esc(cname(cc)||cc);
  const li=p=>`<li><b>${nome(p.cc)}</b>: apareceu em ${p.ap} de ${p.tot} ${pl(p.tot,'olhada')}${p.topo?`, em 1º lugar em ${p.topo}`:''}${p.novo?' · <b>começou agora</b>':p.agora?'':' · não apareceu na última'}</li>`;
  const tit=ag.length?`O produtor anuncia a própria marca ${ag.length===1?esc(emPais(ag[0].cc)):`em ${ag.length} países`}`:'O produtor já anunciou a própria marca';
  const livres=R.livres.length?`<p class="cnote">Onde o produtor não apareceu: ${R.livres.slice(0,6).map(nome).join(', ')}. Nesses o topo fica entre afiliados.</p>`:'';
  return`<div class="kbox pmarca"><p><b>🏷️ ${tit}</b></p><ul>${[...ag,...ant].slice(0,6).map(li).join('')}</ul><p class="cnote">${ag.length?'Onde ele anuncia, o afiliado disputa o topo com a página oficial, que costuma ter Índice de qualidade alto, e o clique sai mais caro. Produtor que anuncia a marca muitas vezes também proíbe afiliado de anunciar nela: confere a regra na página de afiliados dele antes de subir.':'Ele não apareceu na última coleta, mas pode voltar: confere a regra de marca na página de afiliados dele.'}</p>${livres}<p class="cnote">Visto pelo site do produtor (${esc(R.doms.slice(0,2).join(', '))}) nos anúncios que o robô já coletou${ex?' (exemplo fictício na demonstração)':''}. O robô olha poucas vezes por semana: é sinal, não o número do Google.</p></div>`;
}

// demonstração: o produtor do Exemplo Gluco entra nos EUA nas 3 últimas coletas, em 1º nas 2 últimas
export function demoProdutorHist(n,hist){
  if(n!=='Exemplo Gluco'||!Array.isArray(hist)||!hist.length)return hist;
  const ds=[...new Set(hist.filter(r=>r.pais==='US').map(r=>r.data))].sort().slice(-3);
  return hist.concat(ds.map((data,i)=>({pais:'US',dominio:'example.com',data,titulo:'Exemplo Gluco Official Site',posicao:i?1:2})));
}

// ideia 123: o O que anunciar agora pesa o país onde o produtor disputa a marca. Lê o histórico só dos
// candidatos do topo (o mesmo que o dossiê lê, guardado no cache do api.js) e guarda o resultado aqui.
const MARCA={},LENDO=new Set();
export const brigaMarca=n=>MARCA[n]||null;
export async function lerMarcas(ns,dadosExtra,{demo=false,meta={},alvos}={}){
  const falta=[...new Set(ns||[])].filter(n=>!(n in MARCA)&&!LENDO.has(n));
  if(!falta.length)return false;
  falta.forEach(n=>LENDO.add(n));
  await Promise.all(falta.map(n=>Promise.resolve().then(()=>dadosExtra(n)).then(X=>{
    const h=(X&&X.hist)||[];MARCA[n]=produtorNaBusca(demo?demoProdutorHist(n,h):h,sitesDoProdutor(meta[n],demo),alvos);
  }).catch(()=>{MARCA[n]=null}).finally(()=>LENDO.delete(n))));
  return falta.some(n=>MARCA[n]);
}
// produtor na busca do país agora: em 1º na metade ou mais das vezes em que apareceu (2+), pesa mais
export function pesoMarca(R,cc){
  const p=disputaNoPais(R,cc);if(!p)return 1;
  return p.ap>=2&&p.topo*2>=p.ap?.8:.9;
}
// o motivo, em português simples, pro O que anunciar agora
export function motivoMarca(R,cc){
  const p=disputaNoPais(R,cc);if(!p)return null;
  const lv=R.livres.filter(x=>x!==p.cc).slice(0,3);
  return `O produtor anuncia a própria marca ${emPais(p.cc)}${p.novo?' (começou na última coleta)':`: apareceu em ${p.ap} de ${p.tot} ${pl(p.tot,'olhada')}${p.topo?`, em 1º em ${p.topo}`:''}`}. O clique na marca sai mais caro e muito produtor que anuncia proíbe afiliado nela: confere a regra dele antes de montar${lv.length?`. Onde ele não apareceu: ${lv.map(cname).join(', ')}`:''}.`;
}

// ideia 124: na faixa da conta, o produto que roda num país onde o dono do produto disputa a busca da marca.
// itens: [{n, cc, R, ja}] (R = brigaMarca(n); ja = países onde o produto já tem campanha). Até 3 linhas; diz onde ele não apareceu (pra onde levar o teste).
export function marcaContaH(itens,{ex=false}={}){
  const vistos=new Set();
  const L=(itens||[]).map(x=>({...x,p:disputaNoPais(x.R,x.cc)})).filter(x=>{const k=x.n+'|'+(x.p&&x.p.cc);if(!x.p||vistos.has(k))return false;vistos.add(k);return true}).slice(0,3);
  if(!L.length)return'';
  const li=({n,R,p,ja=[]})=>{const lv=R.livres.filter(c=>c!==p.cc&&!ja.includes(c)).slice(0,3);
    return`<li><b>${esc(n)} ${esc(emPais(p.cc))}</b>: ${p.novo?'o produtor <b>começou a anunciar a marca</b> na última coleta':`o produtor anuncia a marca (apareceu em ${p.ap} de ${p.tot} ${pl(p.tot,'olhada')}${p.topo?`, em 1º em ${p.topo}`:''})`}.${lv.length?` Onde ele não apareceu: ${lv.map(c=>esc(cname(c))).join(', ')}.`:''}</li>`};
  return`<div class="ggeob pmarca"><p><b>🏷️ O dono do produto disputa a tua busca</b></p><ul>${L.map(li).join('')}</ul><p class="cnote">Com ele no leilão, o clique na marca tende a subir. Confere na página de afiliados dele se ele deixa afiliado anunciar no nome do produto: se proíbe, a comissão pode ser cortada, e o mais seguro é pausar ali e levar o teste pro país onde ele não aparece. Visto pelo site do produtor nos anúncios que o robô coletou${ex?' (exemplo)':''}; o robô olha poucas vezes por semana.</p></div>`;
}
