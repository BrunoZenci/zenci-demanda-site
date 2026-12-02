// Regras de negocio puras: vereditos e sinais. Leem o estado (S), nao tocam no DOM.
import {S} from './state.js';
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
  const rows=Object.entries(p.c).map(([cc,d])=>{const isN=noise.has(cc);const per=(d.vol||0)/((d.ads||0)+1);return{cc,...d,isN,per}});
  const clean=rows.filter(r=>!r.isN).reduce((a,r)=>a+(r.vol||0),0);
  const nz=rows.filter(r=>r.isN).reduce((a,r)=>a+(r.vol||0),0);
  const tot=clean+nz;const pct=tot?nz/tot*100:0;
  const best=rows.filter(r=>!r.isN&&r.vol&&r.ads!=null).sort((a,b)=>b.per-a.per)[0];
  return{rows,clean,nz,tot,pct,best};
}
export const sinal=per=>per>=S.th.g?['g','Vale testar']:per>=S.th.y?['y','Com cautela']:['r','Saturado'];
export function veredito(s){
  if(!s.tot||!s.best)return['z','Aguardando coleta'];
  const v=sinal(s.best.per);
  return v[0]==='g'&&s.pct>=S.th.n?['y','Com cautela']:v;
}
export const trendDe=n=>S.trend[S.meta[n]?.id];
export const delta=n=>{const t=trendDe(n);return t&&t.atual!=null&&t.anterior!=null?t.atual-t.anterior:null};
export const ads=n=>{const t=trendDe(n);return t&&t.atual!=null?t.atual:null};
