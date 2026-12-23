// Levar o que o teste ensinou pro próximo país: quando o produto vende num país e o Gestor manda escalar pro
// próximo, a campanha nova não começa do zero. Leva, do relatório que o Piloto já leu:
//   - as palavras que venderam dentro da conta (Escalar ou Manter), que entram primeiro;
//   - os termos de pesquisa que venderam dentro da meta e ainda não eram palavra;
//   - as negativas aprendidas (termos de quem já comprou ou que não citam o produto, palavras soltas que
//     gastaram sem vender e buscas de outro produto do radar), menos as que bloqueariam palavra da campanha;
//   - e deixa de fora as palavras que a régua mandou pausar.
// A Da frase à campanha usa isso quando monta o mesmo produto em outro país. Nada sai do navegador: só os
// textos das palavras ficam salvos no aparelho. Lá a procura e o preço do clique são outros, então é ponto de
// partida e o Piloto julga de novo com o relatório de lá.
import {bloqueia} from './negativas.js?v=2';
import {NEGATIVAS} from './kit.js?v=55';

const K='zs_aprende',MAX=30,MEM={};
const ld=()=>{try{const v=JSON.parse(localStorage.getItem(K)||'{}');return v&&typeof v==='object'?v:{}}catch(e){return{}}};
const lw=s=>String(s||'').toLowerCase().replace(/^[\s\["]+|[\s\]"]+$/g,'').replace(/\s+/g,' ').trim();
const uniq=L=>[...new Set(L.map(lw).filter(Boolean))];
const amplaBloqueia=(neg,L)=>L.some(k=>bloqueia({txt:neg,tipo:'ampla'},k));

// kws: palavras do relatório ({txt,vendas,custo}); dec(k) -> [classe,...] (a régua do Piloto);
// termosV: termosQueVenderam (com naMeta); negEx: textos (termos de quem já comprou ou que não citam o produto);
// negFr: textos (palavras soltas e outros produtos); nomes: [{kw}] de nomesDoRadar (outros produtos do radar).
// Termo que cita outro produto do radar não vira palavra no país novo: anunciar no nome de outro produto é
// comprar busca de quem procura aquele (e o produtor dele pode proibir). -> null quando nada vendeu.
const pedaco=s=>' '+String(s||'').toLowerCase().replace(/[^a-z0-9'&\- ]+/g,' ').split(/\s+/).filter(Boolean).join(' ')+' ';
export function aprendizado({cc,kws=[],dec,termosV=[],negEx=[],negFr=[],nomes=[]}={}){
  const cl=k=>(dec?dec(k):[''])[0];
  const vende=uniq((kws||[]).filter(k=>k.vendas>0&&(cl(k)==='e'||cl(k)==='m'))
    .sort((a,b)=>b.vendas-a.vendas||a.custo-b.custo).map(k=>k.txt)).slice(0,10);
  const cita=t=>(nomes||[]).some(x=>x&&x.kw&&pedaco(t).includes(' '+x.kw+' '));
  const ex0=uniq((termosV||[]).filter(t=>t.naMeta).map(t=>t.txt)).filter(t=>!vende.includes(t));
  const exatas=ex0.filter(t=>!cita(t)).slice(0,6),outro=ex0.filter(cita).slice(0,6);
  if(!vende.length&&!exatas.length)return null;
  const pausar=uniq((kws||[]).filter(k=>cl(k)==='p').map(k=>k.txt)).filter(t=>!vende.includes(t)).slice(0,20);
  const todas=uniq([...vende,...exatas,...(kws||[]).map(k=>k.txt)]);
  const cand=uniq([...(negFr||[]),...(negEx||[])]).filter(x=>!amplaBloqueia(x,todas));
  const cobre=(b,x)=>b!==x&&bloqueia({txt:b,tipo:'ampla'},x);   // a padrão da campanha ou outra mais curta já pega essa
  const negs=cand.filter(x=>!NEGATIVAS.some(b=>cobre(b,x))&&!cand.some(y=>cobre(y,x))).slice(0,30);
  return{cc:cc||'',vende,exatas,outro,pausar,negs,em:new Date().toISOString().slice(0,10)};
}

// guarda o aprendizado do produto (o do exemplo fica só na memória da página)
export function guardar(n,A,ex=false){
  if(!n)return;
  if(!A){delete MEM[n];if(!ex){const D=ld();if(D[n]){delete D[n];try{localStorage.setItem(K,JSON.stringify(D))}catch(e){}}}return}
  MEM[n]=A;if(ex)return;
  const D=ld();D[n]=A;
  const ks=Object.keys(D).sort((a,b)=>String(D[b].em||'').localeCompare(String(D[a].em||'')));
  for(const k of ks.slice(MAX))delete D[k];
  try{localStorage.setItem(K,JSON.stringify(D))}catch(e){}
}
export const aprendeuDe=n=>MEM[n]||ld()[n]||null;

// junta o aprendizado na campanha de outro país. kws/negs: as da campanha montada; cc: o país novo.
// -> {kws,negs,lev:null|{de,vende,exatas,fora,negs}}
export function levarPara(A,{kws=[],negs=[],cc=''}={}){
  if(!A||!A.cc||!cc||A.cc===cc)return{kws,negs,lev:null};
  const fora=new Set(A.pausar||[]);
  const base=uniq(kws),vem=uniq([...(A.vende||[]),...(A.exatas||[])]);
  let L=uniq([...vem,...base]).filter(k=>!fora.has(k));
  L=L.slice(0,Math.max(14,Math.min(20,vem.length+6)));
  if(!L.some(k=>k.includes('review'))){const r=base.find(k=>k.includes('review'));if(r)L=[r,...L.slice(0,L.length-1)]}
  // fora as que bloqueariam palavra e as que uma negativa já na campanha (ou outra aprendida, mais curta) já cobre
  const N0=uniq(negs),cand=uniq(A.negs||[]).filter(x=>!N0.includes(x)&&!amplaBloqueia(x,L));
  const extra=cand.filter(x=>!N0.some(b=>bloqueia({txt:b,tipo:'ampla'},x))&&!cand.some(y=>y!==x&&bloqueia({txt:y,tipo:'ampla'},x)));
  return{kws:L,negs:[...negs,...extra],
    lev:{de:A.cc,vende:(A.vende||[]).filter(k=>L.includes(k)).length,exatas:(A.exatas||[]).filter(k=>L.includes(k)).length,
      fora:base.filter(k=>fora.has(k)).length,negs:extra.length,lista:extra}};
}

// linha da Da frase à campanha
export function levarTxt(lev,cname){
  if(!lev)return'';
  const p=[];
  if(lev.vende)p.push(`${lev.vende} ${lev.vende===1?'palavra que vendeu entra':'palavras que venderam entram'} primeiro`);
  if(lev.exatas)p.push(`${lev.exatas} ${lev.exatas===1?'termo que vendeu vira':'termos que venderam viram'} palavra`);
  if(lev.negs)p.push(`${lev.negs} ${lev.negs===1?'negativa aprendida':'negativas aprendidas'}`);
  if(lev.fora)p.push(`${lev.fora} ${lev.fora===1?'palavra que só gastou ficou':'palavras que só gastaram ficaram'} de fora`);
  if(!p.length)return'';
  return`Com o que o teu teste ${cname(lev.de)} ensinou: ${p.join(', ')}.`;
}

// bloco do Piloto: o que vai junto pro próximo país
export function levarH(A,{esc,cname,emPais,prox=null}={}){
  if(!A)return'';
  const li=[];
  if(A.vende.length)li.push(`<li>✓ <b>${A.vende.length} ${A.vende.length===1?'palavra que vendeu':'palavras que venderam'}</b> ${A.vende.length===1?'entra':'entram'} primeiro: ${esc(A.vende.slice(0,4).join(', '))}${A.vende.length>4?'…':''}</li>`);
  if(A.exatas.length)li.push(`<li>➕ <b>${A.exatas.length} ${A.exatas.length===1?'termo que vendeu':'termos que venderam'}</b> ${A.exatas.length===1?'vira':'viram'} palavra: ${esc(A.exatas.slice(0,3).join(', '))}${A.exatas.length>3?'…':''}</li>`);
  if(A.negs.length)li.push(`<li>✂️ <b>${A.negs.length} ${A.negs.length===1?'negativa aprendida':'negativas aprendidas'}</b>, pra não pagar de novo o que já gastou sem venda <button type="button" class="kbtn" data-cp="${esc(A.negs.join('\n'))}">copiar</button></li>`);
  const ou=A.outro||[];
  if(ou.length)li.push(`<li>🔀 <b>${ou.length} ${ou.length===1?'termo que cita outro produto do radar fica':'termos que citam outro produto do radar ficam'}</b> de fora: ${esc(ou.slice(0,2).join(', '))}${ou.length>2?'…':''}. Vendeu aqui, mas no país novo seria anunciar no nome de outro produto.</li>`);
  if(A.pausar.length)li.push(`<li>⏸ <b>${A.pausar.length} ${A.pausar.length===1?'palavra que só gastou fica':'palavras que só gastaram ficam'}</b> de fora</li>`);
  return`<div class="plev"><p><b>🧳 O que o teste ${esc(emPais(A.cc))} ensinou, pro próximo país</b></p><ul class="plevl">${li.join('')}</ul>
   ${prox?`<p class="kcsv"><button type="button" class="kbtn" data-proxpais="${esc(prox)}">🌍 montar ${esc(emPais(prox))} com isso</button></p>`:''}
   <p class="cnote">A Da frase à campanha usa isso quando monta esse produto em outro país. As negativas entram como as outras da campanha; confere no Editor. Lá a procura e o preço do clique são outros: é ponto de partida, e o Piloto julga de novo com o relatório de lá.</p></div>`;
}
export const LEV_CSS='.pil .plevl{margin:6px 0;padding-left:20px;display:grid;gap:4px;font-size:14px;line-height:1.45}';
