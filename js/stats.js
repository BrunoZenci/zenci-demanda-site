// Regras de negocio puras: vereditos e sinais. Leem o estado (S), nao tocam no DOM.
import {S,EUROPA} from './state.js';
import {nf} from './util.js';

export const ofertas=m=>m.ofertas||[];
export const restricaoBruta=m=>(ofertas(m)[0]||{}).restricoes||'';
export const restr=m=>{const r=restricaoBruta(m);return r?(/google/i.test(r)?'⛔ proíbe Google':'⚠ sem brand bidding'):''};
export const proibeGoogle=m=>/google/i.test(restricaoBruta(m));

export const isEPC=m=>m.sinal_venda!=null&&(m.sinal_nome||'EPC')==='EPC';
export const isGrav=m=>m.sinal_venda!=null&&m.sinal_nome==='Gravity';
export const sinalTxt=m=>isGrav(m)?`Gravity ${nf(m.sinal_venda,1)}`:`EPC US$ ${nf(m.sinal_venda)}`;

export function stats(p){
  const {noise}=S;
  // pais sem contagem de anunciantes (ads == null) fica de fora do "melhor pais":
  // senao o volume inteiro viraria "buscas por anunciante" e inflaria o veredito.
  // Europa fica separada: so tem volume (sem anunciantes) e nao entra no total de comprador Tier 1
  const tudo=Object.entries(p.c);
  const eu=tudo.filter(([cc])=>EUROPA.includes(cc)).map(([cc,d])=>({cc,...d})).sort((a,b)=>(b.vol||0)-(a.vol||0));
  const euTot=eu.reduce((a,r)=>a+(r.vol||0),0);
  const rows=tudo.filter(([cc])=>!EUROPA.includes(cc)).map(([cc,d])=>{const isN=noise.has(cc);const per=(d.vol||0)/((d.ads||0)+1);return{cc,...d,isN,per}});
  const clean=rows.filter(r=>!r.isN).reduce((a,r)=>a+(r.vol||0),0);
  const nz=rows.filter(r=>r.isN).reduce((a,r)=>a+(r.vol||0),0);
  const tot=clean+nz;const pct=tot?nz/tot*100:0;
  const best=rows.filter(r=>!r.isN&&r.vol&&r.ads!=null).sort((a,b)=>b.per-a.per)[0];
  return{rows,clean,nz,tot,pct,best,eu,euTot};
}
export const sinal=per=>per>=S.th.g?['g','Vale testar']:per>=S.th.y?['y','Com cautela']:['r','Saturado'];
export function veredito(s){
  // contado e sem busca de comprador = nao e falta de coleta, e falta de procura
  const contado=s.rows.some(r=>!r.isN&&r.ads!=null);
  if(!s.clean&&contado)return['z','Sem procura'];
  if(!s.tot||!s.best)return['z','Aguardando coleta'];
  const v=sinal(s.best.per);
  return v[0]==='g'&&s.pct>=S.th.n?['y','Com cautela']:v;
}
export const trendDe=n=>S.trend[S.meta[n]?.id];
export const delta=n=>{const t=trendDe(n);return t&&t.atual!=null&&t.anterior!=null?t.atual-t.anterior:null};
export const ads=n=>{const t=trendDe(n);return t&&t.atual!=null?t.atual:null};
