// Copy e páginas de referência (o "norte" do card e do dossiê). Ninguém de fora vê as vendas de um anunciante:
// o que dá pra ver é quem continua pagando clique. O robô (robo/campeao.py) escolhe, a cada coleta, o anúncio
// que fala do produto com o mesmo texto há mais tempo, em mais países e mais no topo (o mesmo raciocínio do
// "days running" do AdPlexity e do histórico de anúncios do SpyFu) e grava em produtos.campeao:
// {t, d, dom, url, dias, seg, ddias, p:[países], pos, em, pg:[{dom, url, ddias, p, pos}], fora}
// Fica de fora o site do produtor e anúncio que se diz site oficial, usa urgência falsa ou promete resultado
// (fora = quantos sites saíram por isso): o norte não pode apontar pro que derruba conta no Google Ads.
import {esc,pl,cname,urlSegura,fmtData} from './util.js';
import {tempoNoAr} from './vida.js?v=6';

const DICA='Escolhido pelo que dá pra ver de fora: o mesmo texto no ar há mais tempo, em mais países e mais no topo da busca. Quem paga clique tanto tempo costuma ter a conta fechando. Fica de fora anúncio que se diz site oficial, usa urgência falsa ou promete resultado.';

// "mesmo texto há 3 semanas · 4 países · 1º lugar"
export function porqueRef(c,pagina){
  if(!c)return'';
  const r=[],d=pagina?c.ddias:c.dias;
  if(!pagina&&c.seg>=2&&c.dias>0)r.push(`mesmo texto há ${tempoNoAr(c.dias)}`);
  else if(d>0)r.push(`no ar há ${tempoNoAr(d)}`);
  const p=Array.isArray(c.p)?c.p:[];
  if(p.length>1)r.push(`${p.length} ${pl(p.length,'país','países')}`);else if(p.length===1)r.push(cname(p[0]));
  if(c.pos===1)r.push('1º lugar');
  return r.join(' · ');
}

// print das paginas (robo/prints.py, a cada coleta): {url: {k, em, h}} em produtos.prints; arquivo no Storage publico
const BASE=()=>String((window.ZENCI_CONFIG||{}).url||'').replace(/\/$/,'')+'/storage/v1/object/public/prints/';
export function printDe(prints,url){
  const p=prints&&url?prints[url]:null;
  if(!p||!/^[0-9a-f]{8,40}$/.test(String(p.k||'')))return null;
  const v=encodeURIComponent(p.em||'');return{...p,g:`${BASE()}${p.k}.jpg?v=${v}`,m:`${BASE()}${p.k}_m.jpg?v=${v}`};
}
// o que a pagina usa (robo/tecnologia.py, lido junto com o print): {pagina, rastreio, video, checkout} com nomes
const GT=[['pagina',''],['rastreio','rastreio: '],['video','vídeo: '],['checkout','leva pra ']];
// o mesmo, como objeto limpo ({pagina:[...], ...}), pra somar entre produtos (panorama)
export function tecObj(prints,x){
  const t=(prints&&x&&x.url&&prints[x.url]&&prints[x.url].tec)||(x&&x.tec);
  if(!t||typeof t!=='object')return null;
  const o={};for(const[g]of GT){const l=(Array.isArray(t[g])?t[g]:[]).filter(v=>typeof v==='string'&&v&&v.length<40).slice(0,6);if(l.length)o[g]=[...new Set(l)]}
  return Object.keys(o).length?o:null;
}
export function tecDe(prints,x){
  const t=(prints&&x&&x.url&&prints[x.url]&&prints[x.url].tec)||(x&&x.tec);
  if(!t||typeof t!=='object')return null;
  const out=GT.map(([g,r])=>{const l=(Array.isArray(t[g])?t[g]:[]).filter(v=>typeof v==='string'&&v&&v.length<40).slice(0,6);return l.length?r+l.join(g==='pagina'?' + ':', '):''}).filter(Boolean);
  return out.length?out:null;
}
// dominios de cada checkout (os mesmos do robo/tecnologia.py)
const CKD={ClickBank:['clickbank.net','clickbank.com'],BuyGoods:['buygoods.com'],Digistore24:['digistore24.com'],JVZoo:['jvzoo.com'],
  WarriorPlus:['warriorplus.com'],Hotmart:['hotmart.com'],Kiwify:['kiwify.com.br','kiwify.app'],Eduzz:['eduzz.com'],CartPanda:['cartpanda.com'],
  Stripe:['buy.stripe.com','checkout.stripe.com'],PayPal:['paypal.com']};
const casa=(h,ds)=>{h=String(h||'').toLowerCase();return ds.some(d=>h===d||h.endsWith('.'+d))};
// a pagina de referencia ainda manda pro checkout que o produtor largou? tr = checkoutTroca(n) do produtor.js.
// Devolve os nomes (ex.: ['ClickBank']) so quando o nome casa com um host que saiu e com nenhum que entrou
export function checkoutVelho(prints,x,tr){
  const t=(prints&&x&&x.url&&prints[x.url]&&prints[x.url].tec)||(x&&x.tec);
  if(!tr||!t||typeof t!=='object'||!Array.isArray(t.checkout))return null;
  const v=t.checkout.filter(k=>typeof k==='string'&&CKD[k]&&(tr.de||[]).some(h=>casa(h,CKD[k]))&&!(tr.para||[]).some(h=>casa(h,CKD[k])));
  return v.length?v:null;
}
// precos que a pagina mostrava no print (robo/tecnologia.py precos): numeros de 1 a 2000, no maximo 6
export function precosDe(prints,x){
  const p=(prints&&x&&x.url&&prints[x.url]&&prints[x.url].precos)||(x&&x.precos);
  if(!Array.isArray(p))return null;
  const v=[...new Set(p.filter(n=>typeof n==='number'&&isFinite(n)&&n>=1&&n<=2000))].sort((a,b)=>a-b).slice(0,6);
  return v.length?v:null;
}
// precos da pagina que o produtor tirou da pagina dele (estavam no "de" e nao estao no "para")
export function precoVelho(prints,x,tr){
  const p=precosDe(prints,x);if(!p||!tr||!Array.isArray(tr.de)||!Array.isArray(tr.para)||!tr.para.length)return null;
  const v=p.filter(n=>tr.de.includes(n)&&!tr.para.includes(n));
  return v.length?v:null;
}
// pacotes que a pagina mostrava no print (robo/tecnologia.py pacotes): [{q,pg,total}], q de 1 a 12, no maximo 4
export function pacotesDe(prints,x){
  const p=(prints&&x&&x.url&&prints[x.url]&&prints[x.url].pacotes)||(x&&x.pacotes);
  if(!Array.isArray(p))return null;
  const v=[];
  for(const o of p){const q=Math.round(Number(o&&o.q)),pg=Number(o&&o.pg);
    if(!(q>=1&&q<=12)||!(pg>=1&&pg<=2000)||v.some(a=>a.q===q))continue;v.push({q,pg})}
  v.sort((a,b)=>a.q-b.q);
  return v.length?v.slice(0,4):null;
}
// diferencas entre os pacotes da referencia e os da ficha do produtor (pagina.js carregarFicha): por pagina,
// pacote que o produtor nao oferece ou preco por unidade diferente (1 dolar ou mais). null quando bate ou falta dado
export function pacoteDif(prints,pgs,ficha){
  const prod=pacotesDe(null,ficha||{});if(!prod||!Array.isArray(pgs))return null;
  const out=[];
  for(const x of pgs){const r=pacotesDe(prints,x);if(!r)continue;
    const d=[];
    for(const a of r){const b=prod.find(o=>o.q===a.q);
      if(!b)d.push({q:a.q,pg:a.pg,falta:true});else if(Math.abs(b.pg-a.pg)>=1)d.push({q:a.q,pg:a.pg,prod:b.pg})}
    if(d.length)out.push({dom:x.dom,d:d.slice(0,3)});
  }
  return out.length?{pags:out.slice(0,3),prod,em:/^\d{4}-\d{2}-\d{2}/.test((ficha&&ficha.em)||'')?ficha.em.slice(0,10):''}:null;
}
const usd=v=>`US$ ${v.toLocaleString('pt-BR',{minimumFractionDigits:v%1?2:0,maximumFractionDigits:2})}`;
const ylista=a=>a.length<2?a.join(''):`${a.slice(0,-1).join(', ')} e ${a[a.length-1]}`;
const precoH=p=>p?`<small class="prc"><span aria-hidden="true">💲</span> ${p.length>1?'preços na página':'preço na página'}: ${esc(ylista(p.map(usd)))}</small>`:'';
const pacTxt=(a,cada)=>a.map(o=>o.q===1?`1 por ${usd(o.pg)}`:`${o.q} por ${usd(o.pg)}${cada?' cada':''}`);
const pacH=p=>p?`<small class="prc pac"><span aria-hidden="true">📦</span> ${p.length>1?'pacotes na página':'pacote na página'}: ${esc(ylista(pacTxt(p,true)))}</small>`:'';
// aviso (texto) quando os pacotes da referencia nao batem com os do produtor; '' quando bate ou falta dado
export function pacoteDifTxt(prints,pgs,ficha){
  const r=pacoteDif(prints,pgs,ficha);if(!r)return'';
  const fr=r.pags.map(o=>`${o.dom} mostra ${ylista(o.d.map(x=>x.falta?`pacote de ${x.q} (o produtor não vende esse pacote)`:`${x.q===1?'1':x.q} por ${usd(x.pg)}${x.q>1?' cada':''} (no produtor, ${usd(x.prod)})`))}`);
  return`📦 Os pacotes da referência não batem com os do produtor${r.em?`, lidos na página dele em ${fmtData(r.em)}`:''}: ${fr.join('; ')}. Monta a tua página e o teu anúncio com os pacotes e preços do produtor, que são os do checkout.`;
}
// idade do site (robo/dominio.py): data em que o dominio foi registrado, lida no RDAP publico junto com o print
export function idadeDe(prints,x,hoje){
  const r=(prints&&x&&x.url&&prints[x.url]&&prints[x.url].reg)||(x&&x.reg);
  if(typeof r!=='string'||!/^(19[89]\d|20\d\d)-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(r))return null;
  const h=hoje?new Date(`${hoje}T12:00:00Z`):new Date(),dias=Math.floor((h-new Date(`${r}T12:00:00Z`))/864e5);
  return dias>=0?{reg:r,dias}:null;
}
export function idadeTxt(d){
  if(d<60){const n=Math.max(1,d);return`${n} ${pl(n,'dia')}`}
  const m=Math.floor(d/30.44);if(m<24)return`${m} ${pl(m,'mês','meses')}`;
  const a=Math.floor(d/365.25);return`${a} ${pl(a,'ano')}`;
}
const NOVO=90;   // site com menos de 3 meses de registro
const mesAno=r=>`${r.slice(5,7)}/${r.slice(0,4)}`;
const idadeH=i=>i?`<small class="idd${i.dias<NOVO?' novo':''}"><span aria-hidden="true">🌐</span> ${i.dias<NOVO?'site novo, registrado':'site registrado'} há ${esc(idadeTxt(i.dias))} (${esc(mesAno(i.reg))})</small>`:'';
// frase de leitura embaixo das paginas: '' sem dado
export function idadeLeitura(prints,pgs,hoje){
  const L=(pgs||[]).map(x=>({dom:x.dom,i:idadeDe(prints,x,hoje)})).filter(o=>o.i);
  if(!L.length)return'';
  const nv=L.filter(o=>o.i.dias<NOVO);
  if(nv.length)return`🌐 ${esc(ylista(nv.map(o=>o.dom)))} ${nv.length>1?'rodam':'roda'} com site de menos de 3 meses: dá pra entrar nesse produto com domínio novo. Se o teu também for novo, sobe já com as páginas de política, termos e contato prontas.`;
  const min=Math.min(...L.map(o=>o.i.dias));
  return`🌐 ${L.length>1?'As páginas de referência rodam em sites':'A página de referência roda num site'} com ${min>=365?'mais de 1 ano':`${esc(idadeTxt(min))} ou mais`} de registro. Domínio novo também pode rodar, mas quem está há mais tempo no ar nesse produto usa site antigo.`;
}
// paginas e avisos que a pagina de referencia leva (robo/tecnologia.py legais): [] = o robo leu e nao achou
const LEG={privacidade:'política de privacidade',termos:'termos',contato:'contato',afiliado:'aviso de afiliado',fda:'aviso da FDA'};
const BASE3=['privacidade','termos','contato'];
export function legDe(prints,x){
  const l=(prints&&x&&x.url&&prints[x.url]&&prints[x.url].leg)||(x&&x.leg);
  return Array.isArray(l)?Object.keys(LEG).filter(k=>l.includes(k)):null;
}
const legH=l=>{
  if(!l)return'';
  const sem=BASE3.filter(k=>!l.includes(k));
  if(!l.length)return`<small class="leg falta"><span aria-hidden="true">📄</span> o robô não achou link de política, termos nem contato</small>`;
  return`<small class="leg${sem.length?' falta':''}"><span aria-hidden="true">📄</span> tem ${esc(ylista(l.map(k=>LEG[k])))}${sem.length?` · não achou ${esc(ylista(sem.map(k=>LEG[k])))}`:''}</small>`;
};
// frase de leitura: quantas paginas que rodam levam o basico. '' sem dado
export function legLeitura(prints,pgs){
  const L=(pgs||[]).map(x=>legDe(prints,x)).filter(Boolean);
  if(!L.length)return'';
  const n=L.length,tudo=L.filter(l=>BASE3.every(k=>l.includes(k))).length,af=L.filter(l=>l.includes('afiliado')).length;
  const base=n>1?`📄 ${tudo} de ${n} páginas de referência ${tudo===1?'leva':'levam'} política de privacidade, termos e contato; ${af} de ${n} ${af===1?'tem':'têm'} aviso de afiliado`
    :`📄 ${tudo?'A página de referência leva política de privacidade, termos e contato':'O robô não achou na página de referência todos os links de política de privacidade, termos e contato'}${af?', e ela tem aviso de afiliado':''}`;
  return`${base}. O Google pede que a página de destino diga quem é o site e como falar com ele. A página de review do kit já sai com política, termos, contato e os avisos de afiliado e da FDA.`;
}
const tecH=t=>t?`<small class="tec"><span aria-hidden="true">🧰</span> ${t.map(esc).join(' · ')}</small>`:'';
const botaoPrint=(p,dom,url,dentro)=>`<button type="button" class="${dentro?'rpr':'crp'}" data-print="${esc(p.g)}" data-pdom="${esc(dom)}" data-pem="${esc(p.em||'')}" data-purl="${esc(urlSegura(url)||'')}" aria-label="${esc(`Ver o print da página de ${dom}`)}">${dentro?`<img src="${esc(p.m)}" width="120" height="200" loading="lazy" alt=""><span>${esc(dom)}</span>`:'📸 print'}</button>`;

const link=(href,rotulo,aria)=>href?`<a class="crl" href="${esc(href)}" target="_blank" rel="noopener nofollow noreferrer" aria-label="${esc(aria)}">${rotulo}</a>`:'';

// bloco do card: o título do anúncio, o site, por que ele é a referência e o link da página
export function refCardH(n,c,prints){
  if(!c||!c.t||!c.dom)return'';
  const por=porqueRef(c),p=printDe(prints,c.url);
  return`<div class="cref" title="${esc(DICA)}"><span class="crk"><span aria-hidden="true">🏆</span> Copy de referência</span><p class="crt">“${esc(c.t)}”</p><small>${esc(c.dom)}${por?' · '+esc(por):''}</small>${link(urlSegura(c.url),'ver a página ↗',`Ver a página de ${c.dom}, a referência de ${n} (abre em nova aba)`)}${p?botaoPrint(p,c.dom,c.url,false):''}</div>`;
}

// bloco do dossiê: a copy inteira (título e descrição) e até 3 páginas de referência
export function refDossieH(n,c,prints,tr,trp){
  if(!c||!c.t||!c.dom)return'';
  const por=porqueRef(c);
  const pgs=[{dom:c.dom,url:c.url,ddias:c.ddias,p:c.p,pos:c.pos,tec:c.tec,reg:c.reg,leg:c.leg,precos:c.precos,pacotes:c.pacotes},...(Array.isArray(c.pg)?c.pg:[])].filter(x=>x&&x.dom);
  const fotos=pgs.map(x=>({x,p:printDe(prints,x.url)})).filter(f=>f.p);
  const em=fotos.length?fotos.map(f=>f.p.em).sort().pop():'';
  const temTec=pgs.some(x=>tecDe(prints,x));
  const velhos=tr&&tr.para&&tr.para.length?pgs.map(x=>({dom:x.dom,v:checkoutVelho(prints,x,tr)})).filter(o=>o.v):[];
  const nomesV=[...new Set(velhos.flatMap(o=>o.v))];
  const pv=trp?pgs.map(x=>({dom:x.dom,v:precoVelho(prints,x,trp)})).filter(o=>o.v):[];
  const pvH=pv.length?(()=>{const tir=[...new Set(trp.de.filter(n=>!trp.para.includes(n)))].sort((a,b)=>a-b),mos=[...new Set(pv.flatMap(o=>o.v))].sort((a,b)=>a-b);
    return`<p class="rxd ckv">⚠ O produtor tirou ${esc(ylista(tir.map(usd)))} da página dele em ${esc(fmtData(trp.em))}, e ${pv.length>1?`as páginas ${esc(pv.map(o=>o.dom).join(', '))} ainda mostravam`:`a página ${esc(pv[0].dom)} ainda mostrava`} ${esc(ylista(mos.map(usd)))} quando o robô abriu. Se a tua página ou o teu anúncio cita preço, confere o de agora antes de subir: preço diferente do checkout derruba a confiança e pode esbarrar nas regras do Google.</p>`})():'';
  const ckH=velhos.length?`<p class="rxd ckv">⚠ O produtor trocou o checkout pra ${esc(tr.para.join(', '))} em ${esc(fmtData(tr.em))}, e ${velhos.length>1?`as páginas ${esc(velhos.map(o=>o.dom).join(', '))} ainda mandavam`:`a página ${esc(velhos[0].dom)} ainda mandava`} pra ${esc(nomesV.join(', '))} quando o robô abriu. Se o teu link de afiliado também é ${esc(nomesV.join(' ou '))}, confere com a rede se a venda ainda conta pra você antes de subir verba.</p>`:'';
  const li=x=>{const h=urlSegura(x.url),pq=porqueRef(x,true);return`<li>${h?link(h,`${esc(x.dom)} ↗`,`Ver a página de ${x.dom} (abre em nova aba)`):`<b>${esc(x.dom)}</b>`}${pq?`<small>${esc(pq)}</small>`:''}${tecH(tecDe(prints,x))}${idadeH(idadeDe(prints,x))}${legH(legDe(prints,x))}${pacotesDe(prints,x)?pacH(pacotesDe(prints,x)):precoH(precosDe(prints,x))}</li>`};
  const temPac=pgs.some(x=>pacotesDe(prints,x));
  return`<div class="refbox"><div class="ah"><b><span aria-hidden="true">🏆</span> Copy e páginas de referência</b><small>${esc(DICA)}</small></div>
    <div class="ad refad"><div class="du"><span>Patrocinado · <b>${esc(c.dom)}</b></span>${por?`<span><span class="refpq">${esc(por)}</span></span>`:''}</div><h5>${esc(c.t)}</h5>${c.d?`<p>${esc(c.d)}</p>`:''}</div>
    ${pgs.length?`<p class="refpt">${pgs.length>1?'Páginas de referência':'Página de referência'} (veja o ângulo, a oferta e a prova que elas usam):</p><ol class="refpg">${pgs.map(li).join('')}</ol>${temTec?`<p class="rxd">🧰 O que cada página usa, visto pelo robô quando abriu a página: o construtor, o rastreio, o player de vídeo e pra onde o botão de compra leva. Serve de norte pra montar a tua com ferramentas que já rodam nesse produto.</p>`:''}${idadeLeitura(prints,pgs)?`<p class="rxd">${idadeLeitura(prints,pgs)}</p>`:''}${legLeitura(prints,pgs)?`<p class="rxd">${legLeitura(prints,pgs)}</p>`:''}`:''}
    ${ckH}${pvH}${temPac?'<p class="rxd ckv" id="refPac" hidden></p>':''}
    ${fotos.length?`<div class="refprints">${fotos.map(f=>botaoPrint(f.p,f.x.dom,f.x.url,true)).join('')}</div><p class="rxd">📸 ${fotos.length>1?'Prints tirados':'Print tirado'} pelo robô em ${esc(fmtData(em))}, do jeito que um celular nos EUA abre a página. Algumas páginas mostram outra versão pra quem não veio do anúncio; o link abre a de agora.</p>`:''}
    ${c.fora>0?`<p class="rxd">🚫 ${c.fora} ${pl(c.fora,'site ficou','sites ficaram')} de fora da referência por se dizer site oficial, usar urgência falsa ou prometer resultado: isso esbarra nas regras do Google Ads.</p>`:''}
    <p class="rxd">💡 Use de norte pro teu ângulo e pra tua página, sem copiar: texto e página iguais aos de outro anunciante não te diferenciam e podem esbarrar nas regras do Google e da oferta.</p></div>`;
}

// toque no print: abre grande, com a data e o link da pagina de agora
let ligado=false;
export function ligarPrints(){
  if(ligado)return;ligado=true;
  const d=document.getElementById('printD');if(!d)return;
  const fechar=()=>{d.close?d.close():d.removeAttribute('open')};
  document.addEventListener('click',e=>{
    const b=e.target.closest('[data-print]');if(!b)return;
    e.preventDefault();e.stopPropagation();
    const dom=b.dataset.pdom||'',u=b.dataset.purl;
    d.querySelector('#printT').textContent=`Página de ${dom}`;
    const img=d.querySelector('img');img.removeAttribute('src');img.alt=`Print da página de ${dom}, tirado pelo robô em ${fmtData(b.dataset.pem)}`;img.src=b.dataset.print;
    d.querySelector('.printp').innerHTML=`Print de ${esc(fmtData(b.dataset.pem))}, como um celular nos EUA abre a página.${u?` <a href="${esc(u)}" target="_blank" rel="noopener nofollow noreferrer">Abrir a página de agora ↗</a>`:''}`;
    d.querySelector('.printimg').scrollTop=0;
    d.showModal?d.showModal():d.setAttribute('open','');
  },true);
  d.addEventListener('click',e=>{if(e.target.closest('[data-printx]')||e.target===d)fechar()});
}
