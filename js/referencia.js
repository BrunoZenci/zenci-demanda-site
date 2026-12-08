// Copy e páginas de referência (o "norte" do card e do dossiê). Ninguém de fora vê as vendas de um anunciante:
// o que dá pra ver é quem continua pagando clique. O robô (robo/campeao.py) escolhe, a cada coleta, o anúncio
// que fala do produto com o mesmo texto há mais tempo, em mais países e mais no topo (o mesmo raciocínio do
// "days running" do AdPlexity e do histórico de anúncios do SpyFu) e grava em produtos.campeao:
// {t, d, dom, url, dias, seg, ddias, p:[países], pos, em, pg:[{dom, url, ddias, p, pos}], fora}
// Fica de fora o site do produtor e anúncio que se diz site oficial, usa urgência falsa ou promete resultado
// (fora = quantos sites saíram por isso): o norte não pode apontar pro que derruba conta no Google Ads.
import {esc,pl,cname,urlSegura} from './util.js';
import {tempoNoAr} from './vida.js?v=2';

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

const link=(href,rotulo,aria)=>href?`<a class="crl" href="${esc(href)}" target="_blank" rel="noopener nofollow noreferrer" aria-label="${esc(aria)}">${rotulo}</a>`:'';

// bloco do card: o título do anúncio, o site, por que ele é a referência e o link da página
export function refCardH(n,c){
  if(!c||!c.t||!c.dom)return'';
  const por=porqueRef(c);
  return`<div class="cref" title="${esc(DICA)}"><span class="crk"><span aria-hidden="true">🏆</span> Copy de referência</span><p class="crt">“${esc(c.t)}”</p><small>${esc(c.dom)}${por?' · '+esc(por):''}</small>${link(urlSegura(c.url),'ver a página ↗',`Ver a página de ${c.dom}, a referência de ${n} (abre em nova aba)`)}</div>`;
}

// bloco do dossiê: a copy inteira (título e descrição) e até 3 páginas de referência
export function refDossieH(n,c){
  if(!c||!c.t||!c.dom)return'';
  const por=porqueRef(c);
  const pgs=[{dom:c.dom,url:c.url,ddias:c.ddias,p:c.p,pos:c.pos},...(Array.isArray(c.pg)?c.pg:[])].filter(x=>x&&x.dom);
  const li=x=>{const h=urlSegura(x.url),pq=porqueRef(x,true);return`<li>${h?link(h,`${esc(x.dom)} ↗`,`Ver a página de ${x.dom} (abre em nova aba)`):`<b>${esc(x.dom)}</b>`}${pq?`<small>${esc(pq)}</small>`:''}</li>`};
  return`<div class="refbox"><div class="ah"><b><span aria-hidden="true">🏆</span> Copy e páginas de referência</b><small>${esc(DICA)}</small></div>
    <div class="ad refad"><div class="du"><span>Patrocinado · <b>${esc(c.dom)}</b></span>${por?`<span><span class="refpq">${esc(por)}</span></span>`:''}</div><h5>${esc(c.t)}</h5>${c.d?`<p>${esc(c.d)}</p>`:''}</div>
    ${pgs.length?`<p class="refpt">${pgs.length>1?'Páginas de referência':'Página de referência'} (veja o ângulo, a oferta e a prova que elas usam):</p><ol class="refpg">${pgs.map(li).join('')}</ol>`:''}
    ${c.fora>0?`<p class="rxd">🚫 ${c.fora} ${pl(c.fora,'site ficou','sites ficaram')} de fora da referência por se dizer site oficial, usar urgência falsa ou prometer resultado: isso esbarra nas regras do Google Ads.</p>`:''}
    <p class="rxd">💡 Use de norte pro teu ângulo e pra tua página, sem copiar: texto e página iguais aos de outro anunciante não te diferenciam e podem esbarrar nas regras do Google e da oferta.</p></div>`;
}
