// Mini gráfico da procura dos últimos 6 meses (GEOs Tier 1), como os cards dos buscadores de tendência
// gringos (Exploding Topics): o formato da curva e a fase dela num relance.
import {esc,short} from './util.js';
import {tend3m,pctTxt} from './stats.js?v=13';

// fase da tendência: explodindo, subindo, estável, caindo, passou do pico (mesma regra do selo do produto)
export function fase(m){
  const t=tend3m(m);if(!t)return null;
  if(t.k==='pouca')return{...t,cls:'z',rot:'pouca busca'};
  if(t.k==='up')return{...t,cls:'up',rot:t.pct==null||t.pct>=100?'explodindo':'subindo'};
  if(t.k==='down')return{...t,cls:'dn',rot:t.pico?'passou do pico':'caindo'};
  return{...t,cls:'eq',rot:'estável'};
}

export function sparkSvg(m,w=66,h=20){
  const f=fase(m);if(!f||!f.v)return'';
  const v=f.v,mx=Math.max(...v,1),pad=2,step=(w-pad*2)/(v.length-1);
  const pts=v.map((y,i)=>[pad+i*step,h-pad-(y/mx)*(h-pad*2)]);
  const line=pts.map(p=>p.map(n=>n.toFixed(1)).join(',')).join(' ');
  const area=`${pad},${h-pad} ${line} ${(w-pad).toFixed(1)},${h-pad}`;
  const ult=pts[pts.length-1];
  const tit=`Procura nas GEOs Tier 1: ${f.meses.map((ms,i)=>`${ms} ${short(v[i])}`).join(' · ')}${f.pct!=null&&f.k!=='pouca'?` (${f.rot}, ${pctTxt(f.pct)})`:''}`;
  return`<svg class="spk ${f.cls}" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(tit)}"><title>${esc(tit)}</title><polygon points="${area}"/><polyline points="${line}"/><circle cx="${ult[0].toFixed(1)}" cy="${ult[1].toFixed(1)}" r="2.2"/></svg>`;
}
