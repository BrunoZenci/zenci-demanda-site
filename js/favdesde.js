// "Desde que você favoritou" (como o histórico de preço das listas de desejo gringas): guarda neste navegador
// os números do produto no dia em que ele entrou na Minha lista e mostra no dossiê o que mudou desde então.
import {S} from './state.js';
import {load,save,fmt,short,fmtData} from './util.js';
import {stats,veredito,ads} from './stats.js?v=14';
import {chaveColeta} from './mudou.js?v=7';

const K='zs_favfoto';
const ler=()=>{const o=load(K,{});return o&&typeof o==='object'&&!Array.isArray(o)?o:{}};
const regua=()=>JSON.stringify([S.th.g,S.th.y,S.th.n,S.th.m,[...S.noise].sort()]);
function fotoDe(n){
  const p=S.products[n];if(!p||!S.ultima)return null;
  const s=stats(p),v=veredito(s);
  return{c:chaveColeta(S.ultima),d:S.ultima,g:regua(),v:v[1],ads:ads(n),vol:s.tot?s.clean:null};
}
// favoritou: foto nova (base do "desde"); tirou: apaga
export function favFoto(n,on){
  if(S.demo)return;   // demonstracao nao grava nada neste navegador
  const o=ler();
  if(on){const f=fotoDe(n);if(f)o[n]=f}else delete o[n];
  save(K,o);
}
// favorito sem foto (de antes deste recurso ou de outro aparelho): tira agora, sem aviso
export function conferirFavs(){
  if(S.demo||!S.ultima||!S.fav||!S.fav.size)return;
  const o=ler();let mudou=false;
  for(const n of S.fav)if(!o[n]){const f=fotoDe(n);if(f){o[n]=f;mudou=true}}
  if(mudou)save(K,o);
}
export function desdeFav(n){
  if(!S.fav||!S.fav.has(n))return'';
  const f=ler()[n];if(!f||f.c===chaveColeta(S.ultima))return'';
  const a=fotoDe(n);if(!a)return'';
  const p=[];
  if(f.g===a.g&&f.v!==a.v)p.push(`selo ${f.v} → ${a.v}`);   // com a regua mudada, o selo nao compara
  if(f.ads!=null&&a.ads!=null&&f.ads!==a.ads)p.push(`anunciantes ${fmt(f.ads)} → ${fmt(a.ads)}`);
  if(f.vol&&a.vol&&Math.abs(a.vol-f.vol)/f.vol>=.1)p.push(`procura ${short(f.vol)} → ${short(a.vol)} buscas/mês`);
  return p.length?`★ Desde que você favoritou (${fmtData(f.d)}): ${p.join(' · ')}.`:`★ Nada importante mudou desde que você favoritou (${fmtData(f.d)}).`;
}
