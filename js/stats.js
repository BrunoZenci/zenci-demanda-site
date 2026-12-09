// Regras de negocio puras: vereditos e sinais. Leem o estado (S), nao tocam no DOM.
import {S,ALVOS,EUROPA,CONHECIDOS} from './state.js';
import {nf,fmt,cname} from './util.js';

export const ofertas=m=>m.ofertas||[];
export const restricaoBruta=m=>(ofertas(m)[0]||{}).restricoes||'';
export const restr=m=>{const r=restricaoBruta(m);return r?(/google/i.test(r)?'⛔ proíbe Google':'⚠ sem brand bidding'):''};
export const proibeGoogle=m=>/google/i.test(restricaoBruta(m));

// "Novo no radar": entrou nos ultimos 8 dias (a coleta e semanal). Carga grande de uma vez (banco novo,
// fonte nova com centenas de ofertas) nao e novidade: acima de 20% do catalogo, nada aparece como novo.
export function marcarNovos(){
  S.novos=new Set();
  const ts=Object.values(S.meta).map(m=>Date.parse(m.criado_em)).filter(Number.isFinite);
  if(!ts.length)return;
  const desde=Math.max(Date.now()-8*864e5,Math.min(...ts)+2*864e5);
  for(const[n,m]of Object.entries(S.meta))if(Date.parse(m.criado_em)>=desde)S.novos.add(n);
  if(S.novos.size>Object.keys(S.meta).length*.2)S.novos=new Set();
}

// Procura escalando ou em queda nos ultimos 3 meses: o ultimo mes contra o nivel de 3 meses antes
// (mediana dos 3 meses em volta, pra um pico isolado nao enganar). Buscas de comprador das GEOs Tier 1,
// mes a mes, do Google Ads. +25% e "escalando"; -20% ou pior e "em queda" (queda brusca: o veredito vira
// "Com cautela", ver QUEDA); abaixo de 300 buscas/mes nao da pra medir.
// Subiu, mas o ultimo mes ja caiu 20% ou mais do pico recente: tambem conta como em queda (esfriando).
export const QUEDA=20;
const MESES=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
export function tend3m(m){
  const t=m&&m.mensal;
  if(!t||!Array.isArray(t.v)||t.v.length<6||!/^\d{4}-\d{2}$/.test(t.ate||''))return null;
  const v=t.v.slice(-6).map(x=>Math.max(0,+x||0));
  const[a,mm]=t.ate.split('-').map(Number);const fim=a*12+mm-1;
  const meses=v.map((_,i)=>MESES[(fim-5+i)%12]);
  const antes=[v[1],v[2],v[3]].sort((x,y)=>x-y)[1],agora=v[5];
  const base={v,meses,antes,agora};
  if(Math.max(antes,agora)<300)return{...base,k:'pouca',rot:'Pouca busca pra medir',pct:null};
  const pct=antes?(agora-antes)/antes*100:null;
  if(pct==null||pct>=25){
    const ip=v[4]>=v[3]?4:3,pico=v[ip];
    if(pico>=300&&agora<=pico*(1-QUEDA/100))return{...base,k:'down',rot:'Em queda',pct:(agora-pico)/pico*100,pico,picoMes:meses[ip]};
    return{...base,k:'up',rot:'Escalando',pct};
  }
  const k=pct<=-QUEDA?'down':'flat';
  return{...base,k,pct,rot:{down:'Em queda',flat:'Estável'}[k]};
}
// "Saia na frente": lancamento recente, antes da concorrencia chegar. Dois sinais:
// 1) procura nova no Google: os 2 primeiros meses da serie com no maximo 10% do pico dos ultimos 3 meses e
//    procura viva agora (ultimo mes com 500+ buscas e pelo menos metade desse pico: o que explodiu e ja morreu fica fora);
// 2) lancado na plataforma ha ate 120 dias (data de ativacao da ClickBank), desde que o nome nao tenha procura
//    antiga (produto velho que so entrou numa plataforma nova nao e lancamento).
const MESES_LONGOS=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
export const LANC_DIAS=120;
export function saiaNaFrente(m){
  const t=m&&m.mensal;let procura=null,antiga=false;
  if(t&&Array.isArray(t.v)&&t.v.length>=6&&/^\d{4}-\d{2}$/.test(t.ate||'')){
    const v=t.v.map(x=>Math.max(0,+x||0)),n=v.length;
    const rec=Math.max(...v.slice(-3)),ant=Math.max(...v.slice(0,n-4)),ult=v[n-1];
    antiga=ant>=300;
    if(rec>=500&&ant<=rec*.1&&ult>=500&&ult>=rec*.5){
      const i=v.findIndex(x=>x>=Math.max(100,rec*.1));
      const[a,mm]=t.ate.split('-').map(Number);const idx=a*12+mm-1-(n-1-i);
      procura={desde:MESES_LONGOS[idx%12],ts:Date.UTC(Math.floor(idx/12),idx%12,1),agora:ult};
    }
  }
  const datas=ofertas(m).map(o=>o&&o.lancado_em).filter(d=>/^\d{4}-\d{2}-\d{2}$/.test(d||'')).sort();
  const lanc=datas[0]||null;
  const dias=lanc?Math.floor((Date.now()-Date.parse(lanc))/864e5):null;
  const plat=lanc&&dias>=0&&dias<=LANC_DIAS&&!antiga?{lanc,dias,plataforma:(ofertas(m).find(o=>o&&o.lancado_em===lanc)||{}).plataforma||m.plataforma}:null;
  if(!procura&&!plat)return null;
  return{procura,plat,ts:plat?Date.parse(plat.lanc):procura.ts};
}
export function marcarSaia(){S.saia=new Map();for(const[n,m]of Object.entries(S.meta)){const r=saiaNaFrente(m);if(r)S.saia.set(n,r)}}
const haQuanto=d=>d<14?`${d} ${d===1?'dia':'dias'}`:d<60?`${Math.round(d/7)} semanas`:`${Math.round(d/30)} meses`;
// curto (card) e longo (dossie)
export const saiaTxt=r=>r.plat?`🚀 lançado há ${haQuanto(r.plat.dias)}`:`🚀 procura nova desde ${r.procura.desde}`;
export const saiaLongo=r=>r.plat?`🚀 Lançado há ${haQuanto(r.plat.dias)}${r.plat.plataforma?' na '+r.plat.plataforma:''}${r.procura?', procura subindo desde '+r.procura.desde:''}`:`🚀 Procura nova: as buscas começaram em ${r.procura.desde}`;

// +38% / −27%; a partir de 4x vira multiplicador (fica mais facil de ler que +1.900%)
export const pctTxt=p=>p>=300?`${fmt(1+p/100)}x`:`${p>0?'+':p<0?'−':''}${fmt(Math.abs(p))}%`;

export const isEPC=m=>m.sinal_venda!=null&&(m.sinal_nome||'EPC')==='EPC';
export const isGrav=m=>m.sinal_venda!=null&&m.sinal_nome==='Gravity';
export const sinalTxt=m=>isGrav(m)?`Gravity ${nf(m.sinal_venda,1)}`:`EPC US$ ${nf(m.sinal_venda)}`;

export function stats(p){
  const {noise}=S;
  // pais sem contagem de anunciantes (ads == null) fica de fora do "melhor pais":
  // senao o volume inteiro viraria "buscas por anunciante" e inflaria o veredito.
  // Europa fica separada: so tem volume (sem anunciantes) e nao entra no total de comprador Tier 1
  const tudo=Object.entries(p.c).filter(([cc])=>CONHECIDOS.has(cc)||noise.has(cc));
  const eu=tudo.filter(([cc])=>EUROPA.includes(cc)).map(([cc,d])=>({cc,...d})).sort((a,b)=>(b.vol||0)-(a.vol||0));
  const euTot=eu.reduce((a,r)=>a+(r.vol||0),0);
  const rows=tudo.filter(([cc])=>!EUROPA.includes(cc)).map(([cc,d])=>{const isN=noise.has(cc);const per=(d.vol||0)/((d.ads||0)+1);return{cc,...d,isN,per}});
  const clean=rows.filter(r=>!r.isN).reduce((a,r)=>a+(r.vol||0),0);
  const nz=rows.filter(r=>r.isN).reduce((a,r)=>a+(r.vol||0),0);
  const tot=clean+nz;const pct=tot?nz/tot*100:0;
  // melhor pais: so onde os anunciantes foram contados e tem procura minima
  const best=rows.filter(r=>!r.isN&&r.ads!=null&&(r.vol||0)>=S.th.m).sort((a,b)=>b.per-a.per)[0];
  return{rows,clean,nz,tot,pct,best,eu,euTot,n:p.n};
}
// Queda brusca da procura (QUEDA% ou mais nos ultimos 3 meses, ou desde o pico recente): produto com pouca
// concorrencia mas comprador sumindo nao e "Vale testar", e "Com cautela". Sem nome (foto de coleta antiga,
// no historico) nao da pra saber a tendencia daquela epoca: fica o selo da conta.
export const quedaDe=n=>{const t=n&&S.meta[n]?tend3m(S.meta[n]):null;return t&&t.k==='down'?t:null};
export const sinal=per=>per>=S.th.g?['g','Vale testar']:per>=S.th.y?['y','Com cautela']:['r','Saturado'];
// Zero anunciante quer dizer "nenhum anuncio encontrado" nas buscas que o robo faz ("produto review" e "produto buy"
// nos GEOs Tier 1), nunca "ninguem anunciando". Desde a coleta de 08/12/2026 a busca e no computador e no celular:
// muito afiliado desliga o computador na campanha pro produtor nao achar o anuncio. Antes, so computador.
export const CELULAR_DESDE='2026-12-08';
const MARCA_CEL=' · celular';   // o robo marca assim a busca do anuncio que so aparece no celular
export const soCelular=x=>String((x&&x.busca)||'').endsWith(MARCA_CEL);
// a ultima contagem de anunciantes do produto ja olhou o celular? (a demonstracao mostra como e hoje)
export const comCelular=n=>!!S.demo||String((S.meta[n]||{}).ads_em||'')>=CELULAR_DESDE;
export const ondeBusca=n=>comCelular(n)?'no computador e no celular':'só no computador (até 08/12 o ZenSpy não olhava o celular)';
export const NENHUM='nenhum anúncio encontrado';
// Selo de UM pais. "Saturado" so quando tem anunciante demais pra procura que existe:
// pais com pouca busca e "Pouca procura"; pais sem anuncio encontrado e "Livre".
export function sinalPais(r){
  if(r.isN)return['z','Afiliado'];
  if(r.ads==null)return['z','Sem contagem'];
  if((r.vol||0)<S.th.m)return['z','Pouca procura'];
  if(r.ads===0)return['g','Livre'];
  return sinal(r.per);
}
// Texto do numero principal: "1.820 buscas por anunciante" ou "nenhum anuncio encontrado".
export const perTxt=r=>r.ads===0?`${fmt(r.vol)} buscas/mês e ${NENHUM}`:`${fmt(r.per)} buscas por anunciante`;
export function veredito(s){
  if(!s.best){
    // contado e sem procura suficiente = nao e falta de coleta, e falta de procura
    const contado=s.rows.some(r=>!r.isN&&r.ads!=null);
    if(!contado)return['z','Aguardando coleta'];
    return s.clean?['z','Pouca procura']:['z','Sem procura'];
  }
  const v=s.best.ads===0?['g','Vale testar']:sinal(s.best.per);
  // o 3o item diz por que caiu pra cautela (o dossie explica): busca de afiliado demais ou procura em queda
  if(v[0]==='g'&&s.pct>=S.th.n)return['y','Com cautela','afiliado'];
  if(v[0]==='g'&&quedaDe(s.n))return['y','Com cautela','queda'];
  return v;
}
// Veredito olhando so um pais (usado no filtro por pais).
export function vereditoPais(p,cc){
  const d=p.c[cc];if(!d)return['z','Sem procura'];
  const r={...d,cc,isN:false,per:(d.vol||0)/((d.ads||0)+1)};
  const v=sinalPais(r);
  const w=v[1]==='Livre'?['g','Vale testar']:v[1]==='Sem contagem'?['z','Aguardando coleta']:v;
  return w[0]==='g'&&quedaDe(p.n)?['y','Com cautela','queda']:w;
}
export const trendDe=n=>S.trend[S.meta[n]?.id];
// Tendencia sem as datas comparadas (antes do SQL v18): a contagem com celular contra uma so do computador
// pareceria "anunciante subindo". Sem saber as datas, some a tendencia de quem ja foi contado com o celular.
// Com o v18 a propria view nao compara contagens de antes e depois do celular.
export const delta=n=>{const t=trendDe(n);if(!t||t.atual==null||t.anterior==null)return null;
  if(!S.demo&&!('atual_em' in t)&&comCelular(n))return null;return t.atual-t.anterior};
export const ads=n=>{const t=trendDe(n);return t&&t.atual!=null?t.atual:null};

// CPC estimado (lance do topo da pagina no Google Ads) usado pra comparar "clique mais barato".
// So conta pais com procura de verdade (>= procura minima), senao um clique barato onde ninguem busca
// apareceria no topo. Com pais escolhido no filtro, usa o daquele pais; sem filtro, o mais barato do Tier 1.
export function cpcRef(p,cc){
  const ok=d=>d&&d.cpc>0&&(d.vol||0)>=S.th.m;
  if(cc){const d=p.c[cc];return ok(d)?{cpc:d.cpc,cc}:null}
  let r=null;
  for(const k of ALVOS){const d=p.c[k];if(ok(d)&&(!r||d.cpc<r.cpc))r={cpc:d.cpc,cc:k}}
  return r;
}
