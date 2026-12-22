// Onde a venda escapa: o Piloto lê o relatório de tráfego da rede (na ClickBank, Reporting → Analytics, aba Traffic:
// Hops, Initial Impressions, Initial Sales) e junta com os cliques do Google Ads. Mostra o caminho inteiro
// clique no anúncio → clique no botão da página (hop) → checkout aberto → compra, e diz em que degrau mais gente se perde.
// Fonte dos nomes das colunas: support.clickbank.com/en/articles/10535317 (aba Traffic e Checkout; desde 30/05/2024
// as impressões contam pessoa única). A régua de cada degrau é do ZenSpy, ponto de partida, não número da rede.
// Só lê o arquivo, nada sai do navegador.
import {lerCsv,numero} from './conversoes.js?v=16';

const tira=s=>String(s||'').toLowerCase().replace(/^\uFEFF/,'').replace(/["']/g,'').replace(/\s+/g,' ').trim();
const RX={
  hop:/^(hops|unique hops|hop|visitors|visitantes|visits|visitas|cliques no link|clicks on link)$/,
  chk:/^(initial impressions|unique initial impressions|order form impressions|unique order form impressions|order form views|order page views|checkout views|checkouts|checkout|carrinho|checkouts abertos|impressões do checkout|impressoes do checkout)$/,
  ven:/^(initial sales|sales|vendas|orders|pedidos|front end sales|vendas iniciais)$/,
  tid:/^(tid|tracking id|vtid|subid|sub id|sub_id|tracking)$/,
  // quanto rendeu: o ganho do afiliado com upsell; sem ele, o total da venda; por último, inicial + upsell
  ganho:[/^(affiliate earnings|ganhos do afiliado|comissões|comissoes|commissions)$/,/^(total sale earnings|total earnings|ganhos totais)$/],
  gIni:/^(initial sales earnings|initial earnings)$/,gUp:/^(upsell earnings)$/,ups:/^(upsells|upsell sales)$/,
};
// -> {funil:true, hops, chk, vendas, tids:[{tid,hops,chk,vendas}]} ou {erro}
export function lerFunil(txt){
  const L0=String(txt||'').split(/\r?\n/);
  let h=-1;
  for(let i=0;i<Math.min(10,L0.length);i++){const t=(lerCsv(L0[i])[0]||[]).map(tira);if(t.some(x=>RX.hop.test(x))&&t.some(x=>RX.chk.test(x))&&t.some(x=>RX.ven.test(x))){h=i;break}}
  if(h<0)return{erro:'Não achei as colunas Hops, Initial Impressions e Initial Sales.'};
  const L=lerCsv(L0.slice(h).join('\n')),cab=L[0].map(tira);
  const ch=cab.findIndex(x=>RX.hop.test(x)),ck=cab.findIndex(x=>RX.chk.test(x)),cv=cab.findIndex(x=>RX.ven.test(x)),ct=cab.findIndex(x=>RX.tid.test(x));
  // contagem: "1,200" e "1.200" são mil e duzentos; "6.00" e "6,00" são seis
  const n0=v=>{const t=String(v||'').replace(/[^\d.,]/g,'');const x=/^\d{1,3}([.,]\d{3})+$/.test(t)?+t.replace(/[.,]/g,''):numero(t);return Number.isFinite(x)&&x>0?Math.round(x):0};
  const cg=(()=>{for(const rx of RX.ganho){const i=cab.findIndex(x=>rx.test(x));if(i>=0)return i}return -1})(),ci=cab.findIndex(x=>RX.gIni.test(x)),cu=cab.findIndex(x=>RX.gUp.test(x)),cs=cab.findIndex(x=>RX.ups.test(x));
  const din=v=>{const x=numero(v);return Number.isFinite(x)&&x>0?x:0};
  const temG=cg>=0||ci>=0;let ganho=0,ups=0;
  const M=new Map();let hops=0,chk=0,vendas=0,linhas=0;
  for(const r of L.slice(1)){
    if(r.some(x=>/^(total|totais|grand total)/i.test(String(x||'').trim())))continue;
    const a=n0(r[ch]),b=n0(r[ck]),c=n0(r[cv]);if(!a&&!b&&!c)continue;
    hops+=a;chk+=b;vendas+=c;linhas++;
    const g=temG?(cg>=0?din(r[cg]):din(r[ci])+(cu>=0?din(r[cu]):0)):0;
    if(cs>=0)ups+=n0(r[cs]);
    ganho+=g;
    if(ct>=0){const t=String(r[ct]||'').trim()||'(sem tid)';const o=M.get(t)||{tid:t,hops:0,chk:0,vendas:0,ganho:0};o.hops+=a;o.chk+=b;o.vendas+=c;o.ganho+=g;M.set(t,o)}
  }
  if(!linhas)return{erro:'O relatório da rede não tem linhas com hops ou vendas no período.'};
  return{funil:true,hops,chk,vendas,ganho:temG?ganho:null,temG,ups:cs>=0?ups:null,tids:[...M.values()].sort((a,b)=>b.hops-a.hops)};
}

// Reembolso real pela rede: na ClickBank, Reporting → Analytics, aba Earnings (Gross Earnings, Refund Debits,
// Chargeback Debits, Net Earnings). Os débitos ficam na data da venda original, então o período recente ainda cresce.
// Fonte: support.clickbank.com/en/articles/10535317. Só lê o arquivo, nada sai do navegador.
const RG={bruto:/^(gross earnings|ganhos brutos|earnings before debits)$/,ref:/^(refund debits|refunds|reembolsos|débitos de reembolso|debitos de reembolso)$/,cb:/^(chargeback debits|chargebacks|estornos|débitos de chargeback|debitos de chargeback)$/,liq:/^(net earnings|ganhos líquidos|ganhos liquidos)$/};
// -> {ganhosRede:true, bruto, reemb, cb, liq, vendas} ou {erro}
export function lerGanhosRede(txt){
  const L0=String(txt||'').split(/\r?\n/);
  let h=-1;
  for(let i=0;i<Math.min(10,L0.length);i++){const t=(lerCsv(L0[i])[0]||[]).map(tira);if(t.some(x=>RG.bruto.test(x))&&t.some(x=>RG.ref.test(x)||RG.cb.test(x))){h=i;break}}
  if(h<0)return{erro:'Não achei as colunas Gross Earnings e Refund Debits.'};
  const L=lerCsv(L0.slice(h).join('\n')),cab=L[0].map(tira);
  const cb=cab.findIndex(x=>RG.bruto.test(x)),cr=cab.findIndex(x=>RG.ref.test(x)),cc=cab.findIndex(x=>RG.cb.test(x)),cl=cab.findIndex(x=>RG.liq.test(x)),cv=cab.findIndex(x=>RX.ven.test(x));
  const din=v=>{const x=numero(String(v||'').replace(/[()−-]/g,''));return Number.isFinite(x)&&x>0?x:0};
  let bruto=0,reemb=0,cbk=0,liq=0,vendas=0,linhas=0;
  for(const r of L.slice(1)){
    if(r.some(x=>/^(total|totais|grand total)/i.test(String(x||'').trim())))continue;
    const b=din(r[cb]);if(!b&&!(cr>=0&&din(r[cr]))&&!(cc>=0&&din(r[cc])))continue;
    bruto+=b;reemb+=cr>=0?din(r[cr]):0;cbk+=cc>=0?din(r[cc]):0;liq+=cl>=0?din(r[cl]):0;vendas+=cv>=0?Math.round(din(r[cv])):0;linhas++;
  }
  if(!linhas||!(bruto>0))return{erro:'O relatório de ganhos da rede não tem valor bruto no período.'};
  return{ganhosRede:true,bruto,reemb,cb:cbk,liq:cl>=0?liq:bruto-reemb-cbk,vendas:cv>=0?vendas:null};
}
// -> {pct, pctRef, pctCb, bruto, reemb, cb, vendas, pouco} ; pct em % com 1 casa
export function reembRede(G){
  if(!G||!G.ganhosRede||!(G.bruto>0))return null;
  const r1=x=>Math.round(x*1000)/10;
  return{pct:r1((G.reemb+G.cb)/G.bruto),pctRef:r1(G.reemb/G.bruto),pctCb:r1(G.cb/G.bruto),bruto:G.bruto,reemb:G.reemb,cb:G.cb,vendas:G.vendas,pouco:G.vendas!=null&&G.vendas<10};
}
export function reembH(R,{atual=0,fmt}={}){
  if(!R)return'';
  const us=x=>'US$ '+x.toFixed(2).replace('.',',').replace(/,00$/,''),p=x=>String(x).replace('.',',')+'%';
  const F=[];
  F.push(`Do que a rede pagou no período (${us(R.bruto)}${R.vendas!=null?`, ${fmt(R.vendas)} ${R.vendas===1?'venda':'vendas'}`:''}), ${R.reemb||R.cb?`voltaram ${us(R.reemb)} em reembolso${R.cb?` e ${us(R.cb)} em chargeback`:''}: <b>${p(R.pct)}</b>.`:'nada voltou em reembolso nem chargeback até agora.'}`);
  if(R.cb>0)F.push(`Chargeback é a pessoa contestando a compra no cartão (${p(R.pctCb)} do bruto). Se ele cresce, confere se a página e o anúncio prometem o que a oferta entrega e se o nome do produto aparece igual na fatura.`);
  const dif=Math.abs(R.pct-(+atual||0));
  if(R.pouco)F.push('Com menos de 10 vendas a taxa ainda muda muito: usa como sinal e volta com mais vendas.');
  if(dif>=1&&!(R.pct===0&&!atual))F.push(`${atual?`No Piloto está ${p(+atual)}.`:'O campo de reembolso do Piloto está vazio.'} <button type="button" class="kbtn" data-preemb="${R.pct}">usar ${p(R.pct)} como reembolso</button>`);
  else if(atual||R.pct)F.push('Bate com o reembolso do Piloto.');
  return`<div class="fun"><h4>↩️ Reembolso real pela rede</h4>${F.map(t=>`<p>${t}</p>`).join('')}
   <p class="cnote">A rede lança o reembolso na data da venda original: o número do último mês ainda pode subir. Pra uma taxa mais firme, escolhe um período que terminou uns 60 dias atrás.</p></div>`;
}

// régua do ZenSpy por degrau, só julgada com volume mínimo
const REG={pagina:{min:30,ok:.3},oferta:{min:50,ok:.05},carrinho:{min:20,ok:.05}};
// -> {cliques, hops, chk, vendas, pg, pk, pv, escapa:'pagina'|'oferta'|'carrinho'|'', cedo, outro, tids}
// comissão média real: o que a rede pagou dividido pelas vendas iniciais (com upsell), só com 3+ vendas
export function comMedia(F){
  if(!F||F.ganho==null||F.vendas<3||!(F.ganho>0))return null;
  return{media:F.ganho/F.vendas,vendas:F.vendas,ups:F.ups};
}
export function leituraFunil(F,{cliques=0,redePct=null,com=0}={}){
  if(!F||!F.funil)return null;
  const pg=cliques>0?F.hops/cliques:null,pk=F.hops>0?F.chk/F.hops:null,pv=F.chk>0?F.vendas/F.chk:null;
  const okCar=redePct!=null&&redePct>0?redePct/100*.5:REG.carrinho.ok;
  let escapa='';
  if(pg!=null&&cliques>=REG.pagina.min&&pg<REG.pagina.ok)escapa='pagina';
  else if(pk!=null&&F.hops>=REG.oferta.min&&pk<REG.oferta.ok)escapa='oferta';
  else if(pv!=null&&F.chk>=REG.carrinho.min&&pv<okCar)escapa='carrinho';
  const cedo=!escapa&&cliques<REG.pagina.min&&F.hops<REG.oferta.min;
  const tids=F.tids.filter(t=>t.hops>=20);
  const cm=comMedia(F);
  return{cliques,hops:F.hops,chk:F.chk,vendas:F.vendas,pg,pk,pv,escapa,cedo,cm,com,outro:cliques>0&&F.hops>cliques*1.2,redePct,temG:!!F.temG,tids:tids.length>=2?tids.slice(0,6):[]};
}

const pct=x=>x==null?'':x<.01&&x>0?'menos de 1%':`${Math.round(x*100)}%`;
const CONSELHO={
  pagina:'A maior perda está na <b>tua página</b>: muita gente clica no anúncio e não clica no botão pra oferta. Confere se o topo responde o que a pessoa buscou (o bloco 🔗 Mesmo recado ajuda), se o botão aparece sem rolar no celular e se a página abre rápido. Régua do ZenSpy: 3 de cada 10 cliques no anúncio deveriam chegar na oferta.',
  oferta:'A maior perda está na <b>página do produtor</b>: a pessoa chega na oferta e não abre o checkout. Confere se o teu link cai na página certa do país, se a tua página promete o que a oferta mostra (preço, formato, idioma) e se o produtor trocou a página. Régua do ZenSpy: 5 de cada 100 que chegam na oferta deveriam abrir o checkout.',
  carrinho:'A maior perda está no <b>checkout</b>: a pessoa abre o carrinho e não paga. Confere preço, moeda, frete e forma de pagamento do país do teste; se a rede mostra a conversão do carrinho, compara com ela.',
};
export function funilH(R,{esc,fmt}){
  if(!R)return'';
  const passo=(n,t,p)=>`<div><b>${fmt(Math.round(n))}</b><span>${t}${p?` <i>${p}</i>`:''}</span></div>`;
  const F=[];
  if(R.escapa)F.push(CONSELHO[R.escapa]);
  else if(R.cedo)F.push('Ainda é cedo pra dizer onde a venda escapa: com 30 cliques no anúncio e 50 hops dá pra comparar os degraus.');
  else F.push('Nenhum degrau está abaixo da régua do ZenSpy. Se ainda não dá lucro, a conta está no preço do clique: olha a ordem do dia e as palavras que gastam sem vender.');
  if(R.outro)F.push('A rede contou mais hops que cliques no anúncio: entra também quem clicou no teu link por outro lugar ou voltou depois. Usa só o tid da campanha do Google se der.');
  if(R.redePct!=null&&R.pv!=null&&R.chk>=REG.carrinho.min)F.push(`A rede publica ${String(R.redePct).replace('.',',')}% de conversão do carrinho; no teu teste ficou ${pct(R.pv)}.`);
  if(R.cm){
    const m=R.cm.media,d=R.com>0?(m-R.com)/R.com:null,us=x=>'US$ '+x.toFixed(2).replace('.',',').replace(/,00$/,'');
    const up=R.cm.ups?` e ${fmt(R.cm.ups)} ${R.cm.ups===1?'upsell':'upsells'}`:'';
    F.push(`💵 Pela rede, cada venda rendeu em média <b>${us(m)}</b> (${fmt(R.cm.vendas)} vendas${up}).${d==null?'':Math.abs(d)<.05?' Bate com a comissão do Piloto.':` No Piloto está ${us(R.com)}: ${d>0?'o upsell paga mais que isso, e a régua fica mais folgada com o número real':'rendeu menos que isso (pacote menor ou comissão diferente), e a régua fica mais apertada com o número real'}. <button type="button" class="kbtn" data-pcom="${Math.round(m*100)/100}">usar ${us(m)} como comissão</button>`}`);
  }
  const usd=x=>'US$ '+x.toFixed(2).replace('.',',').replace(/,00$/,'');
  const G=R.temG&&R.tids.some(t=>t.ganho>0);
  let lider='';
  if(G){const T=R.tids.filter(t=>t.hops>=50).map(t=>({...t,epc:t.ganho/t.hops})).sort((a,b)=>b.epc-a.epc);
    if(T.length>=2&&T[0].vendas>=3&&T[0].epc>=T[1].epc*1.3)lider=`<p>💰 <b>${esc(T[0].tid)}</b> rende ${usd(T[0].epc)} por hop, contra ${usd(T[1].epc)} de ${esc(T[1].tid)}. Pra dividir a verba, olha o quanto cada um rende por pessoa que chega na oferta, não só o número de vendas.</p>`;
    else if(R.tids.filter(t=>t.ganho>0).length>=2)lider='<p class="cnote">Ainda não dá pra dizer qual tid rende mais por hop: precisa de 50 hops em cada e 3 vendas no da frente, com 30% de diferença.</p>';}
  const tb=R.tids.length?`<table class="pdec fnt"><tr><th>tid</th><th>hops</th><th>checkout</th><th>vendas</th><th>chegou no checkout</th>${G?'<th>rendeu</th><th>por hop</th>':''}</tr>${R.tids.map(t=>`<tr><td>${esc(t.tid)}</td><td class="n">${fmt(t.hops)}</td><td class="n">${fmt(t.chk)}</td><td class="n">${fmt(t.vendas)}</td><td class="n">${pct(t.hops?t.chk/t.hops:null)}</td>${G?`<td class="n">${usd(t.ganho)}</td><td class="n">${t.hops?usd(t.ganho/t.hops):''}</td>`:''}</tr>`).join('')}</table>${lider}<p class="cnote">Com um tid por campanha ou por versão da página, dá pra ver qual leva mais gente ao checkout antes da venda chegar.</p>`:'';
  return`<div class="fun"><h4>🧭 Onde a venda escapa</h4>
   <div class="fpas">${R.cliques?passo(R.cliques,'cliques no anúncio',''):''}${passo(R.hops,'foram pra oferta',R.cliques?pct(R.pg):'')}${passo(R.chk,'abriram o checkout',pct(R.pk))}${passo(R.vendas,R.vendas===1?'comprou':'compraram',pct(R.pv))}</div>
   ${F.map(t=>`<p>${t}</p>`).join('')}${tb}
   <p class="cnote">Os números da rede e do Google nunca batem certinho (clique repetido, bloqueador, fuso): escolhe o mesmo período nos dois relatórios. Com o campo de checkouts vazio, o ZenSpy usa o checkout da rede.</p></div>`;
}
export const FUN_CSS='.pil .fun{border:1px solid var(--line,#333);border-radius:12px;padding:10px 12px;margin:12px 0}.pil .fun h4{margin:0 0 8px}.pil .fpas{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px;margin:0 0 8px}.pil .fpas>div{background:var(--card2,rgba(127,127,127,.08));border-radius:10px;padding:8px}.pil .fpas b{display:block;font-size:1.15em}.pil .fpas span{font-size:.85em;opacity:.85}.pil .fpas i{font-style:normal;font-weight:600}';
