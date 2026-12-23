// Quem mais anuncia: junta os anúncios coletados (última coleta de cada produto) por domínio.
// Mostra os anunciantes que aparecem em mais produtos e deixa filtrar a lista pelo que cada um anuncia.
import {S} from './state.js';
import {esc,fmt,pl,cname} from './util.js';

S.dom=S.dom||null;   // dominio -> {d, prods:Set(nome), paises:Set, tit:{nome:[títulos da última coleta]}}
S.ultAd=S.ultAd||null;   // produto -> data da última coleta com anúncio guardado
let pedido=null;

export function carregarConc(){
  if(S.dom)return Promise.resolve(S.dom);
  if(pedido)return pedido;
  pedido=(async()=>{
    let rows=[];
    if(S.demo){const d=await import('./demo.js?v=19');S.ultAd={};Object.keys(S.products).forEach(n=>{S.ultAd[n]=S.ultima});rows=Object.keys(S.products).flatMap(n=>d.demoExtra(n).ads.map(a=>({n,pais:a.pais,dominio:a.dominio,data:'x',titulo:a.titulo})))}
    else if(S.sb){
      const porId={};for(const n in S.meta)porId[S.meta[n].id]=n;
      const{data,error}=await S.sb.from('anuncios').select('produto_id,pais,dominio,data,titulo').order('data',{ascending:false}).limit(5000);
      if(error)throw error;
      const ult={};for(const r of data||[]){if(!(r.produto_id in ult))ult[r.produto_id]=r.data}
      S.ultAd={};for(const id in ult)if(porId[id])S.ultAd[porId[id]]=String(ult[id]);
      rows=(data||[]).filter(r=>r.data===ult[r.produto_id]&&porId[r.produto_id]).map(r=>({n:porId[r.produto_id],pais:r.pais,dominio:String(r.dominio||'').toLowerCase(),titulo:r.titulo}));
    }
    const M=new Map();
    for(const r of rows){if(!r.dominio)continue;const x=M.get(r.dominio)||{d:r.dominio,prods:new Set(),paises:new Set(),tit:{}};x.prods.add(r.n);x.paises.add(r.pais);const t=String(r.titulo||'').trim();if(t){const l=x.tit[r.n]||(x.tit[r.n]=[]);if(!l.includes(t)&&l.length<12)l.push(t)}M.set(r.dominio,x)}
    S.dom=M;return M;
  })().catch(e=>{console.error(e);pedido=null;return null});
  return pedido;
}
export const produtosDoDominio=d=>(S.dom&&S.dom.get(d)&&S.dom.get(d).prods)||null;
// "Quem anuncia esse também anuncia" (como o "quem compra isso também compra", e o cruzamento de concorrentes
// dos espiões gringos): outros produtos dos mesmos sites na última coleta. Site que anuncia muita coisa
// (loja genérica) pesa menos que um site focado.
export function tambemAnuncia(n,max=5){
  if(!S.dom)return[];
  const sc=new Map(),comum=new Map();
  for(const x of S.dom.values()){
    if(!x.prods.has(n)||x.prods.size<2)continue;
    const w=1/Math.log(1+x.prods.size);
    for(const y of x.prods){if(y===n||!S.products[y])continue;sc.set(y,(sc.get(y)||0)+w);if(!comum.has(y))comum.set(y,[]);comum.get(y).push(x.d)}
  }
  return[...sc].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,max).map(([y])=>({n:y,doms:comum.get(y)}));
}
export const qtdDominio=d=>{const p=produtosDoDominio(d);return p?p.size:0};

// quadro do panorama (vai pro lugar do "carregando" quando os anuncios chegam)
export function cardConc(){
  if(!S.dom)return`<div class="pcard d" id="pConc"><h3>Quem mais <span class="grad">anuncia</span></h3><p>Carregando os anúncios da última coleta…</p></div>`;
  const top=[...S.dom.values()].filter(x=>x.prods.size>=2).sort((a,b)=>b.prods.size-a.prods.size||b.paises.size-a.paises.size).slice(0,6);
  if(!top.length)return'';
  return`<div class="pcard d" id="pConc"><h3>Quem mais <span class="grad">anuncia</span></h3><p>Sites que aparecem anunciando em mais produtos do radar (buscas review/buy, última coleta). Toca pra ver tudo que cada um anuncia.</p>
    <ol>${top.map(x=>`<li><button type="button" data-pn="dom:${esc(x.d)}"><span class="pnm">${esc(x.d)}<small>${esc([...x.paises].map(cname).join(', '))}</small></span><em><b>${fmt(x.prods.size)}</b> ${pl(x.prods.size,'produto')}</em></button></li>`).join('')}</ol></div>`;
}
