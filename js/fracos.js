// Títulos que o Google quase não mostra: lê o relatório de recursos do anúncio responsivo (Anúncios → Ver detalhes
// do recurso, baixado em .csv) e aponta os títulos e descrições que ficaram de fora da rotação, com troca pronta do kit.
// Desde 5/6/2025 o Google tirou o rótulo "Baixo/Bom/Melhor" e passou a dar impressões, cliques, custo e conversões por
// recurso. A própria ajuda do Google diz que esses números são só direção (dependem de quais recursos saíram juntos) e
// que recurso com quase nenhuma impressão é o que o sistema prevê que vai mal: vale trocar depois de algumas semanas.
// Fonte: support.google.com/google-ads/answer/9564897. A parte que lê e decide não mexe na tela.
import {lerCsv,numero} from './conversoes.js?v=13';

const tira=s=>String(s||'').toLowerCase().replace(/^\uFEFF/,'').replace(/["']/g,'').replace(/\s+/g,' ').trim();
const RX={
  rec:/^(asset|asset text|recurso|texto do recurso|ativo)$/,
  tipo:/^(asset type|type|tipo de recurso|tipo do recurso|tipo de ativo|tipo)$/,
  pin:/^(pinned|pinned position|position pinning|pinned field|posição fixada|fixação de posição|fixado|fixação)$/,
  impr:/^(impr\.|impressions|impressões|impr)$/,
  cliques:/^(clicks|cliques)$/,
  custo:/^(cost|custo)$/,
  conv:/^(conversions|conversões|conv\.)$/,
  status:/^(status|estado)$/,
};
const tipoDe=v=>{const t=tira(v);if(/^(headline|título|titulo|long headline)$/.test(t))return't';if(/^(description|descrição|descricao)$/.test(t))return'd';return''};
const vazio=v=>{const s=String(v||'').trim();return!s||s==='--'||s==='-'};

// .csv dos detalhes do recurso -> {recursos:true, itens:[{txt,tipo:'t'|'d',pin,impr,cliques,custo,vendas}]} ou {erro}
export function lerRecursos(txt){
  const L0=String(txt||'').split(/\r?\n/);
  let h=-1;
  for(let i=0;i<Math.min(10,L0.length);i++){const t=(lerCsv(L0[i])[0]||[]).map(tira);if(t.some(x=>RX.rec.test(x))&&t.some(x=>RX.tipo.test(x))&&t.some(x=>RX.impr.test(x))){h=i;break}}
  if(h<0)return{erro:'Não achei as colunas de recurso, tipo e impressões.'};
  const L=lerCsv(L0.slice(h).join('\n')),cab=L[0].map(tira),ix=re=>cab.findIndex(x=>re.test(x));
  const c={rec:ix(RX.rec),tipo:ix(RX.tipo),pin:ix(RX.pin),impr:ix(RX.impr),cliques:ix(RX.cliques),custo:ix(RX.custo),conv:ix(RX.conv),status:ix(RX.status)};
  const n0=v=>{const x=numero(v);return Number.isFinite(x)?x:0};
  const M=new Map();
  for(const r of L.slice(1)){
    const txt=String(r[c.rec]||'').trim(),tp=tipoDe(r[c.tipo]);
    if(!txt||!tp||/^total/i.test(txt))continue;
    if(c.status>=0&&/(removed|removido|paused|pausado)/i.test(String(r[c.status]||'')))continue;
    const pin=c.pin>=0&&!vazio(r[c.pin])&&!/^(none|nenhum|nenhuma|não fixado|not pinned)$/i.test(String(r[c.pin]).trim())?String(r[c.pin]).trim():'';
    // o mesmo texto em mais de um anúncio vira uma linha só
    const k=tp+'|'+txt.toLowerCase().replace(/\s+/g,' ');let a=M.get(k);
    if(!a){a={txt,tipo:tp,pin,impr:0,cliques:0,custo:0,vendas:0};M.set(k,a)}
    a.impr+=n0(r[c.impr]);a.cliques+=c.cliques>=0?n0(r[c.cliques]):0;a.custo+=c.custo>=0?n0(r[c.custo]):0;a.vendas+=c.conv>=0?n0(r[c.conv]):0;
    if(pin&&!a.pin)a.pin=pin;
  }
  const itens=[...M.values()];
  if(!itens.some(x=>x.tipo==='t'))return{erro:'O relatório de recursos não tem títulos.'};
  return{recursos:true,itens};
}

const MIN_T=3000;   // impressões somadas dos títulos (um anúncio mostra ~3 títulos: ~1.000 impressões do anúncio)
const chave=s=>String(s||'').toLowerCase().replace(/\s+/g,' ').trim();
// R: lerRecursos; kit: {t:[...],d:[...]} do kit (titulos()) pra sugerir troca
export function fracos(R,{kit={t:[],d:[]},max=3}={}){
  if(!R||!R.itens)return null;
  const T=R.itens.filter(x=>x.tipo==='t'),D=R.itens.filter(x=>x.tipo==='d');
  const tot=L=>L.reduce((a,x)=>a+x.impr,0);
  const tT=tot(T),tD=tot(D);
  const marca=(L,t)=>L.map(x=>({...x,pct:t?x.impr/t*100:0})).sort((a,b)=>b.impr-a.impr);
  const LT=marca(T,tT),LD=marca(D,tD);
  const cedo=tT<MIN_T;
  // fraco: sem fixar e com menos de 1/4 da parte que caberia a ele se o Google dividisse por igual
  const fraco=(L,t)=>cedo?[]:L.filter(x=>!x.pin&&x.impr<t/L.length/4);
  const ft=fraco(LT,tT),fd=D.length>2?fraco(LD,tD):[];
  const usados=new Set(R.itens.map(x=>chave(x.txt)));
  const novosT=(kit.t||[]).filter(x=>!usados.has(chave(x))&&x.length<=30);
  const novosD=(kit.d||[]).filter(x=>!usados.has(chave(x))&&x.length<=90);
  const faltaT=Math.max(0,15-T.length),faltaD=Math.max(0,4-D.length);
  // primeiro completa o anúncio (mais recurso = mais combinação), depois troca no máximo `max` por vez
  const trocaT=ft.slice(0,max).map((x,i)=>({sai:x.txt,entra:novosT[faltaT+i]||''}));
  const trocaD=fd.slice(0,1).map((x,i)=>({sai:x.txt,entra:novosD[faltaD+i]||''}));
  const pinT=T.filter(x=>x.pin).length;
  return{LT,LD,tT,tD,cedo,ft,fd,trocaT,trocaD,addT:novosT.slice(0,faltaT),addD:novosD.slice(0,faltaD),faltaT,faltaD,pinT,
    top:LT.filter(x=>x.impr>0).slice(0,3)};
}

const pctTxt=p=>p>=10?Math.round(p)+'%':p>=1?p.toFixed(1).replace('.',',')+'%':p>0?'menos de 1%':'0%';
export function fracosH(F,{esc,fmt,ex=false}){
  if(!F)return'';
  const P=[];
  if(F.cedo)P.push(`<p>Os títulos somam ${fmt(F.tT)} impressões. Com menos de ${fmt(MIN_T)}, o Google ainda está testando as combinações: olha de novo em 1 a 2 semanas antes de trocar.</p>`);
  if(F.top.length)P.push(`<p>Os que o Google mais mostra: ${F.top.map(x=>`“${esc(x.txt)}” <small>(${pctTxt(x.pct)})</small>`).join(' · ')}. Esses dizem o que a busca quer ler: usa a mesma ideia na página.</p>`);
  const linhas=F.trocaT.map(x=>`<li>sai “${esc(x.sai)}” <small>${pctTxt((F.LT.find(y=>y.txt===x.sai)||{}).pct||0)} das impressões</small>${x.entra?` → entra <b>“${esc(x.entra)}”</b>`:''}</li>`)
    .concat(F.trocaD.map(x=>`<li>descrição: sai “${esc(x.sai)}”${x.entra?` → entra <b>“${esc(x.entra)}”</b>`:''}</li>`));
  if(linhas.length){
    const q=[];if(F.ft.length)q.push(F.ft.length===1?'1 título quase não aparece':`${F.ft.length} títulos quase não aparecem`);
    if(F.fd.length)q.push(F.fd.length===1?'1 descrição quase não aparece':`${F.fd.length} descrições quase não aparecem`);
    P.push(`<p>${q.join(' e ')}: o Google prevê que vão mal e deixa de fora da rotação.${F.ft.length>F.trocaT.length?` Troca só ${F.trocaT.length} agora:`:''}</p><ul>${linhas.join('')}</ul>`);
  }
  const entra=F.trocaT.map(x=>x.entra).filter(Boolean).concat(F.addT);
  if(F.faltaT)P.push(`<p>O anúncio tem ${15-F.faltaT} de 15 títulos. Antes de trocar, completa os que faltam: mais títulos dão mais combinações pro Google testar.${F.addT.length?` Do kit: ${F.addT.map(x=>`“${esc(x)}”`).join(' · ')}.`:''}</p>`);
  if(F.faltaD&&F.addD.length)P.push(`<p>${F.faltaD===1?'Falta 1 descrição':`Faltam ${F.faltaD} descrições`} das 4. Do kit: ${F.addD.map(x=>`“${esc(x)}”`).join(' · ')}</p>`);
  if(F.pinT>2)P.push(`<p>${F.pinT} títulos estão fixados. Cada título fixado corta combinações: deixa fixo só o que precisa (o nome do produto ou o domínio na posição 1).</p>`);
  if(!F.cedo&&!linhas.length&&!F.faltaT)P.push('<p>Nenhum título ficou de fora da rotação: o Google está usando todos. Não precisa trocar nada agora.</p>');
  const cp=entra.length?`<p class="kcsv"><button type="button" class="kbtn" data-cp="${esc(entra.join('\n'))}">copiar ${entra.length===1?'o título novo':`os ${entra.length} títulos novos`}</button></p>`:'';
  return`<div class="pnv frc"><p><b>🔤 Títulos que o Google quase não mostra</b></p>${P.join('')}${cp}
   <p class="cnote">${ex?'No exemplo, os números são inventados. ':''}Os números por título são direção, não prova: cada impressão junta 3 títulos. Troca no máximo 2 ou 3 de uma vez, anota em “Uma mudança por vez” e espera umas 2 semanas. Os títulos novos vêm do kit, sem promessa de resultado. No Google Ads: Anúncios → no anúncio, Ver detalhes do recurso → baixa em .csv.</p></div>`;
}
export const FRC_CSS='.frc ul{margin:.4em 0;padding-left:1.1em}.frc li{margin:.3em 0}';
