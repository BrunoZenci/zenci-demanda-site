// Ponte de conversões: a venda acontece no painel da rede (ClickBank, BuyGoods, Digistore24…) e o
// Google Ads não vê. Sem conversão, o CPA desejado e o Maximizar conversões ficam cegos e o afiliado
// não sabe qual palavra vende. A ponte tem duas partes:
// 1. um script curto pra presell, que pega o gclid do anúncio e põe no link de afiliado (na ClickBank,
//    no extclid, que aceita até 256 caracteres e aparece no relatório de transações);
// 2. um conversor: o afiliado escolhe o relatório de vendas da rede (.csv) e o ZenSpy monta o arquivo
//    de conversões off-line no formato do Google Ads (Ferramentas → Conversões → Uploads).
// Tudo roda no navegador: o arquivo é lido com FileReader e nada sai daqui.
import {$,esc,fmt,toast} from './util.js';
import {vendasLigado,caixaVendas,ligarVendas,mandarArquivo} from './vendasauto.js?v=20';

const MAX=2e7; // 20 MB de CSV é muito mais que um relatório de vendas
// gclid (e os irmãos gbraid/wbraid) usam letras, números, - e _; os de hoje têm dezenas de caracteres
export const ehGclid=v=>/^[A-Za-z0-9_-]{20,256}$/.test(String(v||'').trim());
const ZONAS=[['America/Sao_Paulo','Brasília'],['America/Los_Angeles','Pacífico dos EUA (Los Angeles)'],['America/New_York','Leste dos EUA (Nova York)'],['America/Denver','Montanhas dos EUA (Denver)'],['Europe/Berlin','Europa central (Berlim)'],['Europe/London','Londres'],['UTC','UTC']];

// CSV com aspas, separador , ; ou tab (o que aparecer mais na primeira linha)
export function lerCsv(txt){
  txt=String(txt||'').replace(/^﻿/,'');
  const l1=txt.split(/\r?\n/,1)[0]||'';
  const sep=[',',';','\t'].map(s=>[s,l1.split(s).length]).sort((a,b)=>b[1]-a[1])[0][0];
  const L=[];let lin=[],cel='',q=false;
  for(let i=0;i<txt.length;i++){
    const c=txt[i];
    if(q){if(c==='"'){if(txt[i+1]==='"'){cel+='"';i++}else q=false}else cel+=c;continue}
    if(c==='"'&&cel==='')q=true;
    else if(c===sep){lin.push(cel);cel=''}
    else if(c==='\n'||c==='\r'){if(c==='\r'&&txt[i+1]==='\n')i++;lin.push(cel);cel='';if(lin.some(x=>x.trim()))L.push(lin);lin=[]}
    else cel+=c;
  }
  lin.push(cel);if(lin.some(x=>x.trim()))L.push(lin);
  return L.map(r=>r.map(x=>x.trim()));
}

// acha as colunas pelo nome e, pro clique, pelo conteúdo
export function detectar(L){
  const cab=(L[0]||[]).map(x=>x.toLowerCase());
  const corpo=L.slice(1,201);
  const acha=(re,evita)=>cab.findIndex(h=>re.test(h)&&!(evita&&evita.test(h)));
  let clique=acha(/\b(gclid|extclid|click ?id|clickid|ext_?clid)\b/);
  if(clique<0){
    let melhor=-1,nota=0;
    cab.forEach((_,j)=>{const n=corpo.filter(r=>ehGclid(r[j])).length;if(n>nota){nota=n;melhor=j}});
    if(nota>=Math.max(1,corpo.length*0.3))clique=melhor;
  }
  let data=acha(/(transaction|sale|order|purchase|conversion|venda|pedido|compra)[ _]?(date|time|data|hora)|^(date|time|data|hora|datetime|created|created_at|timestamp)$/);
  if(data<0)data=acha(/date|data|time|hora|created/);
  let valor=acha(/commission|comiss|payout|earn|ganho|receita do afiliado|affiliate (amount|revenue)/);
  if(valor<0)valor=acha(/amount|valor|value|total|revenue|receita|price|preço/,/currency|moeda/);
  const moeda=acha(/currency|moeda/);
  const status=acha(/status|type|tipo|transaction type|txn ?type/,/payment|pagamento|traffic/);
  const pedido=acha(/^(receipt|receipt ?(no|number|id)|order ?(id|no|number)?|pedido|n[uú]mero do pedido|transaction ?id|recibo)$/);
  return{clique,data,valor,moeda,status,pedido,cab:L[0]||[]};
}

// número em qualquer formato comum: 1,234.56 · 1.234,56 · $97.00 · 97
export function numero(v){
  let s=String(v||'').replace(/[^\d,.\-]/g,'');
  if(!s)return NaN;
  const uv=s.lastIndexOf(','),up=s.lastIndexOf('.');
  if(uv>up)s=s.replace(/\./g,'').replace(',','.');else s=s.replace(/,/g,'');
  return parseFloat(s);
}

const z2=n=>String(n).padStart(2,'0');
// hora no fuso escolhido, no formato yyyy-MM-dd HH:mm:ss que o Google aceita
function noFuso(ms,tz){
  const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date(ms)).map(x=>[x.type,x.value]));
  return`${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}:${p.second}`;
}
// lê a data da rede. ordem: 'mdy' (EUA) ou 'dmy' (Brasil) pra 03/04/2026; com fuso explícito, converte.
export function dataGoogle(v,ordem='mdy',tz='America/Sao_Paulo'){
  const s=String(v||'').trim();if(!s)return null;
  if(/^\d{10,13}$/.test(s)){const ms=s.length===10?+s*1e3:+s;return noFuso(ms,tz)}
  const iso=s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{1,2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?)?\s*(Z|[+-]\d{2}:?\d{2})?$/i);
  if(iso){
    const [,a,m,d,h='12',mi='00',se='00',fz]=iso;
    if(fz){const ms=Date.parse(`${a}-${m}-${d}T${z2(h)}:${mi}:${se}${fz.length===5&&fz!=='Z'?fz.slice(0,3)+':'+fz.slice(3):fz}`);return Number.isFinite(ms)?noFuso(ms,tz):null}
    return`${a}-${m}-${d} ${z2(h)}:${mi}:${se}`;
  }
  const br=s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})(?:,?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(am|pm)?)?$/i);
  if(br){
    let [,x,y,a,h,mi='00',se='00',ap]=br;
    if(a.length===2)a='20'+a;
    let m=+x,d=+y;
    if(+x>12)[d,m]=[+x,+y];else if(+y>12)[m,d]=[+x,+y];else if(ordem==='dmy')[d,m]=[+x,+y];
    if(m<1||m>12||d<1||d>31)return null;
    let hh=h==null?12:+h;
    if(ap){ap=ap.toLowerCase();if(ap==='pm'&&hh<12)hh+=12;if(ap==='am'&&hh===12)hh=0}
    return`${a}-${z2(m)}-${z2(d)} ${z2(hh)}:${mi}:${se}`;
  }
  const ms=Date.parse(s);
  return Number.isFinite(ms)?noFuso(ms,tz):null;
}

const csvCel=v=>/[",\n\r]/.test(v)?`"${String(v).replace(/"/g,'""')}"`:String(v);
// valores da coluna "Ad user data" no modelo de importação de cliques (support.google.com/google-ads/answer/7014069)
export const CONS=['Granted','Denied'];
const REEMB=/refund|chargeback|reembols|estorn|cancel|rfnd|cgbk|void|reverse/i;

// "2026-12-19 22:41:00" + 1 minuto (o ajuste tem que vir depois da venda)
const depois=t=>{const m=/^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/.exec(t);if(!m)return t;const d=new Date(Date.UTC(+m[1],m[2]-1,+m[3],+m[4],+m[5]+1,+m[6]));return d.toISOString().slice(0,19).replace('T',' ')};
// monta o arquivo do Google a partir das linhas da rede
export function montar(L,o){
  const c=o.col;const tz=o.tz||'America/Sao_Paulo';const nome=(o.nome||'').trim();
  const R={linhas:[],semClique:0,semData:0,reemb:0,dup:0,velhas:0,total:0,moedas:new Set(),retirar:[],ajLinhas:[]};
  const vistos=new Set();const lim=Date.now()-90*864e5;
  const ped=r=>c.pedido>=0?String(r[c.pedido]||'').trim().slice(0,100):'';
  const vendas=[];
  for(const r of L.slice(1)){
    const g=(r[c.clique]||'').trim();
    const val=c.valor>=0?numero(r[c.valor]):NaN;
    if((c.status>=0&&REEMB.test(r[c.status]||''))||(Number.isFinite(val)&&val<0)){
      R.reemb++;
      // reembolso com clique ou pedido: tira a venda do arquivo (se ela está aqui) e do Google (se já subiu)
      const t=dataGoogle(r[c.data],o.ordem,tz),pe=ped(r);
      if((ehGclid(g)||pe)&&t)R.retirar.push({clique:ehGclid(g)?g:'',pedido:pe,valor:Number.isFinite(val)?Math.abs(Math.round(val*100)/100):null,t});
      continue;
    }
    if(!ehGclid(g)){R.semClique++;continue}
    const t=dataGoogle(r[c.data],o.ordem,tz);
    if(!t){R.semData++;continue}
    const k=g+'|'+t;if(vistos.has(k)){R.dup++;continue}vistos.add(k);
    if(Date.parse(t.replace(' ','T'))<lim)R.velhas++;
    let moeda=c.moeda>=0?(r[c.moeda]||'').toUpperCase().replace(/[^A-Z]/g,''):'';
    if(moeda.length!==3)moeda=(o.moeda||'USD').toUpperCase();
    const v=Number.isFinite(val)?Math.round(val*100)/100:'';
    vendas.push({l:[g,nome,t,v===''?'':v.toFixed(2),v===''?'':moeda],pedido:ped(r),v});
  }
  // cada reembolso acha a venda do mesmo pedido, senão a do mesmo clique com o valor mais parecido
  const usadas=new Set();R.tiradas=0;
  for(const x of R.retirar){
    let best=-1,nota=Infinity;
    vendas.forEach((s,i)=>{if(usadas.has(i))return;
      const porPed=x.pedido&&s.pedido===x.pedido,porCl=x.clique&&s.l[0]===x.clique;
      if(!porPed&&!porCl)return;
      if(s.l[2]>x.t.slice(0,10)+' 23:59:59')return;
      const d=(porPed?0:1e6)+Math.abs((s.v===''?0:s.v)-(x.valor==null?(s.v===''?0:s.v):x.valor));
      if(d<nota){nota=d;best=i}});
    if(best<0)continue;
    usadas.add(best);R.tiradas++;
    const s=vendas[best];
    const aj=x.t>s.l[2]?x.t:depois(s.l[2]);
    R.ajLinhas.push([s.l[0],nome,s.l[2],aj,'RETRACT','','']);
  }
  vendas.forEach((s,i)=>{if(usadas.has(i))return;R.linhas.push(s.l);if(s.v!==''){R.total+=s.v;R.moedas.add(s.l[4])}});
  // mesmo clique com 2+ vendas (upsell, outro pacote): com a contagem "Uma" o Google conta só a primeira
  const porClique={};for(const l of R.linhas)porClique[l[0]]=(porClique[l[0]]||0)+1;
  R.multi=Object.values(porClique).filter(n=>n>1).length;
  const ck=CONS.includes(o.consent)?o.consent:'';
  if(ck)R.linhas.forEach(l=>l.push(ck));
  R.consent=ck;
  R.csv=`Parameters:TimeZone=${tz}\n`+['Google Click ID','Conversion Name','Conversion Time','Conversion Value','Conversion Currency',...(ck?['Ad user data']:[])].join(',')+'\n'
    +R.linhas.map(l=>l.map(csvCel).join(',')).join('\n')+'\n';
  R.csvAj=R.ajLinhas.length?`Parameters:TimeZone=${tz}\n`+['Google Click ID','Conversion Name','Conversion Time','Adjustment Time','Adjustment Type','Adjusted Value','Adjusted Value Currency'].join(',')+'\n'
    +R.ajLinhas.map(l=>l.map(csvCel).join(',')).join('\n')+'\n':'';
  return R;
}

// script da presell: põe o gclid nos links que apontam pro domínio da rede
// esperar=true (página com consentimento): só define window.zsPonte, que a faixa chama quando a pessoa aceita
export function scriptPresell(param='extclid',dominio='hop.clickbank.net',esperar=false){
  const p=String(param).replace(/[^A-Za-z0-9_]/g,'')||'extclid';
  const d=String(dominio).toLowerCase().replace(/[^a-z0-9.-]/g,'')||'hop.clickbank.net';
  const corpo=`function(){var g=new URLSearchParams(location.search).get('gclid');
if(!g||!/^[A-Za-z0-9_-]{10,256}$/.test(g))return;
document.querySelectorAll('a[href]').forEach(function(a){try{
var u=new URL(a.href);if((u.hostname+'').indexOf('${d}')<0)return;
u.searchParams.set('${p}',g);a.href=u.toString();}catch(e){}});}`;
  return esperar?`<script>
window.zsPonte=${corpo};
</script>`:`<script>
(${corpo})();
</script>`;
}

// exemplo com datas dos últimos dias, pra não cair na regra dos 90 dias
function exemplo(){
  const d=n=>{const t=new Date(Date.now()-n*864e5);return`${z2(t.getMonth()+1)}/${z2(t.getDate())}/${t.getFullYear()}`};
  return`Transaction Date,Receipt,Type,Product,Amount,Currency,extclid,TID
${d(5)} 10:41 PM,8XK2PL4Q,Sale,Exemplo A,148.20,USD,EAIaIQobChMI8demoZenSpyA1B2C3D4E5F6G7H8I9J0,zsA
${d(4)} 3:05 AM,9QR7ZT1M,Sale,Exemplo A,74.10,USD,Cj0KCQiAdemoZenSpyK9L8M7N6O5P4Q3R2S1T0,zsB
${d(4)} 9:12 AM,9QR7ZT1M,Refund,Exemplo A,-74.10,USD,Cj0KCQiAdemoZenSpyK9L8M7N6O5P4Q3R2S1T0,zsB
${d(3)} 6:30 PM,2JD5CX9W,Sale,Exemplo A,99.80,USD,,
${d(2)} 1:17 PM,7MF3NB2K,Sale,Exemplo A,148.20,USD,EAIaIQobChMI4demoZenSpyZ9Y8X7W6V5U4T3S2R1Q0,zsB
${d(2)} 1:21 PM,7MF3NB2K-1,Sale,Exemplo A (upsell),49.00,USD,EAIaIQobChMI4demoZenSpyZ9Y8X7W6V5U4T3S2R1Q0,zsB`;
}

export function caixaConversoes(){
  if(!document.getElementById('convcss')){const s=document.createElement('style');s.id='convcss';
    s.textContent='.kbox .convg{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;margin:8px 0}.kbox .convg label{display:flex;flex-direction:column;gap:4px;font-size:12px;opacity:.85}.kbox .convg input,.kbox .convg select{font:inherit;font-size:13px;padding:6px 8px;border-radius:8px;border:1px solid var(--line,#333);background:transparent;color:inherit}.kbox pre.convs{white-space:pre-wrap;word-break:break-all;font-size:11.5px;padding:10px;border-radius:8px;background:rgba(127,127,127,.12);margin:8px 0}.kbox .convres p{margin:6px 0}.kbox .convres .ok{color:var(--teal)}html[data-tema=claro] .kbox .convres .ok{color:#0b7d72}.kbox .convf{display:inline-flex;align-items:center;cursor:pointer}.kbox .convf input{position:absolute;width:1px;height:1px;opacity:0}.kbox .convf:focus-within{outline:2px solid var(--teal);outline-offset:2px}.kbox .cvset{margin:8px 0;font-size:13px}.kbox .cvset summary{cursor:pointer;font-weight:600}.kbox .cvset ol{margin:6px 0 0 18px;padding:0}.kbox .cvset li{margin:3px 0}';
    document.head.appendChild(s)}
  return`<div class="kbox"><h4>Ponte de conversões (venda da rede → Google Ads)</h4>
   <p>A venda cai no painel da rede e o Google Ads não fica sabendo. Sem conversão, o CPA desejado não tem do que aprender e você não descobre qual palavra vende. A ponte resolve em dois passos, sem ferramenta paga.</p>
   ${vendasLigado()?caixaVendas():''}
   <p><b>1. Na presell:</b> cola este script antes do &lt;/body&gt;. Ele pega o gclid do anúncio e põe no teu link de afiliado. Na ClickBank o campo é o <b>extclid</b> (aceita até 256 caracteres e sai no relatório de transações). Em outra rede, troca pelo campo de rastreio que o painel dela mostrar.</p>
   <div class="convg"><label>Campo da rede<input id="kCvP" value="extclid" autocomplete="off" spellcheck="false"></label><label>Domínio do link de afiliado<input id="kCvD" value="hop.clickbank.net" autocomplete="off" spellcheck="false"></label></div>
   <pre class="convs" id="kCvS">${esc(scriptPresell())}</pre>
   <p class="kcsv"><button type="button" class="kbtn" id="kCvCp">copiar script</button></p>
   <p><b>2. Depois das vendas:</b> baixa o relatório de transações da rede em .csv e escolhe aqui. O ZenSpy monta o arquivo no formato do Google Ads. No Google Ads: <b>Metas → Conversões → Uploads</b>, com uma ação de conversão do tipo importação de cliques.</p>
   <details class="cvset"><summary>Como criar a ação de conversão (uma vez só)</summary><ol>
    <li>No Google Ads: <b>Metas → Conversões → Nova ação de conversão → Importar → Cliques de outras fontes</b>.</li>
    <li><b>Categoria:</b> Compra.</li>
    <li><b>Valor:</b> usar valores diferentes pra cada conversão. O arquivo leva o valor de cada venda.</li>
    <li><b>Contagem:</b> Todas. Upsell e outro pacote da mesma pessoa são outra venda; com “Uma”, o Google conta só a primeira e o valor fica menor. O Google indica “Todas” pra venda.</li>
    <li><b>Janela de conversão por clique:</b> 90 dias, o máximo, pra não perder a venda que cai semanas depois do clique.</li>
    <li><b>Ação principal:</b> é a que o lance usa. Ação de clique no botão ou de visita fica como secundária, senão o lance aprende com quem não comprou.</li>
    <li><b>Nome:</b> o mesmo do campo abaixo, letra por letra.</li></ol></details>
   <div class="convg">
    <label>Nome da ação de conversão (igual ao Google Ads)<input id="kCvN" value="Venda afiliado" autocomplete="off"></label>
    <label>Fuso do relatório da rede<select id="kCvZ">${ZONAS.map(([v,t])=>`<option value="${v}">${esc(t)}</option>`).join('')}</select></label>
    <label>Datas como 03/04<select id="kCvO"><option value="mdy">mês/dia (EUA)</option><option value="dmy">dia/mês (Brasil)</option></select></label>
    <label>Moeda se o relatório não disser<input id="kCvM" value="USD" maxlength="3" autocomplete="off"></label>
    <label>Consentimento (venda na Europa)<select id="kCvC"><option value="">não pôr a coluna</option><option value="Granted">Granted: a página pediu e a pessoa aceitou</option><option value="Denied">Denied</option></select></label>
   </div>
   <p class="cnote">Venda de país da Europa: o Google pede o consentimento de quem clicou, e sem ele a venda pode não ser atribuída ao anúncio. Com a página do kit e “Pedir consentimento” ligado, só quem aceitou leva o clique pro link, então toda venda com clique no relatório é <b>Granted</b>. O arquivo ganha a coluna <b>Ad user data</b>.</p>
   <p class="kcsv"><label class="kbtn convf">escolher relatório (.csv)<input type="file" id="kCvF" accept=".csv,.txt,text/csv,text/plain"></label> <button type="button" class="kbtn" id="kCvEx">ver um exemplo</button></p>
   <div id="kCvR" class="convres" aria-live="polite"></div>
   <p class="cnote">O relatório não sai do teu navegador. O Google só aceita cliques dos últimos 90 dias. Numa ação de conversão nova, espera de 4 a 6 horas antes do primeiro upload, e a conversão leva até 48 horas pra aparecer.</p></div>`;
}

// Teste A/B da página: a coluna do relatório que traz zsA ou zsB no fim (o campo da versão que a página põe no link)
export function contarAB(L,col={}){
  const cab=L[0]||[],corpo=L.slice(1);
  let j=-1,nota=0;
  cab.forEach((_,k)=>{const n=corpo.filter(r=>/zs[AB]$/.test(String(r[k]||'').trim())).length;if(n>nota){nota=n;j=k}});
  if(j<0)return null;
  const R={col:j,nome:cab[j]||'',a:0,b:0,sem:0,reemb:0};
  for(const r of corpo){
    if(!r.some(x=>String(x||'').trim()))continue;
    if(col.status>=0&&REEMB.test(r[col.status]||'')){R.reemb++;continue}
    const val=col.valor>=0?numero(r[col.valor]):NaN;
    if(Number.isFinite(val)&&val<0){R.reemb++;continue}
    const m=String(r[j]||'').trim().match(/zs([AB])$/);
    if(!m){R.sem++;continue}
    m[1]==='A'?R.a++:R.b++;
  }
  return R;
}
// chance de uma diferença igual ou maior aparecer só por sorte, com o tráfego meio a meio (binomial, duas caudas)
export function chanceSorte(a,b){
  const n=a+b;if(!n)return 1;
  const m=Math.min(a,b);let lc=0,s=0;
  for(let k=0;k<=m;k++){s+=Math.exp(lc-n*Math.LN2);lc+=Math.log((n-k)/(k+1))}
  return Math.min(1,2*s);
}
export function leituraAB(R){
  if(!R||R.a+R.b===0)return null;
  const n=R.a+R.b,p=chanceSorte(R.a,R.b),pct=Math.max(1,Math.round(p*100));
  if(n<10)return{tipo:'cedo',p,txt:`Ainda cedo pra dizer: ${R.a} venda${R.a===1?'':'s'} na A e ${R.b} na B. Abaixo de 10 vendas no total a diferença costuma ser sorte. Deixa o teste rodando.`};
  if(p<0.1){const W=R.a>R.b?'A':'B',w=Math.max(R.a,R.b),l=Math.min(R.a,R.b);
    return{tipo:'ganhou',v:W,p,txt:`A versão ${W} vendeu mais: ${w} contra ${l}. Uma diferença assim aparece por sorte em só ${pct}% das vezes. Pode deixar só a ${W}: na caixa da página, em “Ordem da página”, escolhe ${W==='A'?'“História primeiro (A)”':'“Preços logo no topo (B)”'} e baixa a página de novo.`}}
  return{tipo:'empate',p,txt:`Empate por enquanto: ${R.a} na A e ${R.b} na B. Uma diferença assim aparece por sorte em ${pct}% das vezes. Deixa rodando até ela ficar clara.`};
}
export function htmlAB(R){
  const X=leituraAB(R);if(!X)return'';
  return`<div class="convab"><p><b${X.tipo==='ganhou'?' class="win"':''}>🔀 Teste A/B da página</b> (coluna <b>${esc(R.nome)}</b>)</p><p>${esc(X.txt)}</p>
   <p class="cnote">A é a história primeiro; B, os preços logo depois do topo. Conta só venda (${R.reemb?`${fmt(R.reemb)} reembolso${R.reemb>1?'s':''} fora; `:''}${R.sem?`${fmt(R.sem)} sem versão no link, de antes do teste ou de outra página`:'todas com versão'}). Vale porque cada versão recebe metade dos visitantes: se você mexeu no anúncio no meio do teste, as duas pegaram a mudança igual.</p></div>`;
}

function baixar(txt,nome,msg){
  const blob=new Blob([txt],{type:'text/csv;charset=utf-8'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=nome;
  document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4e3);
  toast(msg);
}
// reembolso: a venda que voltou sai do arquivo; a que já tinha subido sai do Google (ajuste RETRACT)
export function reembH(R,soReemb=false){
  if(!R||!R.reemb)return'';
  const s=n=>n>1?'s':'',fora=R.retirar.length-R.tiradas,lig=vendasLigado();
  const P=[];
  if(R.tiradas)P.push(`<p>↩️ <b>${fmt(R.tiradas)} venda${s(R.tiradas)} reembolsada${s(R.tiradas)}</b> ${R.tiradas>1?'ficaram':'ficou'} fora do arquivo de vendas, pro Google não contar venda que voltou e o lance não aprender com ela.</p>`);
  if(R.csvAj)P.push(`<p>Se você já tinha subido ${R.tiradas>1?'essas vendas':'essa venda'} antes, sobe também o arquivo de ajuste: ele retira cada uma da ação de conversão (Metas → Conversões → Uploads, no mesmo lugar). Se é a primeira vez, não precisa. O Google aceita ajuste até 54 dias depois da venda e pede pelo menos 24 horas depois dela.</p>`);
  if(fora>0)P.push(`<p>${fmt(fora)} reembolso${s(fora)} de venda que não está neste arquivo.${lig?' Mandando pela conta, o ZenSpy acha a venda que já subiu e o script retira ela do Google sozinho.':' Pra retirar, lê junto o relatório do período da venda.'}</p>`);
  if(!P.length)P.push(`<p>${fmt(R.reemb)} reembolso${s(R.reemb)} sem clique nem pedido: não deu pra achar a venda.</p>`);
  const bt=[soReemb&&lig&&R.retirar.length?'<button type="button" class="kbtn on" id="kCvV">⚡ Mandar os reembolsos pela conta</button>':'',R.csvAj?'<button type="button" class="kbtn" id="kCvAj">⬇ baixar arquivo de ajuste (.csv)</button>':''].filter(Boolean).join(' ');
  return`<div class="kreemb">${P.join('')}${bt?`<p class="kcsv">${bt}</p>`:''}</div>`;
}

let ultimo=null;
function mostrar(txt,arquivo){
  const out=$('kCvR');if(!out)return;
  if(txt.length>MAX){out.innerHTML='<p>Esse arquivo passa de 20 MB. Baixa só o período que você quer subir.</p>';return}
  const L=lerCsv(txt);
  if(L.length<2){out.innerHTML='<p>Não achei linhas nesse arquivo. Confere se é o relatório de transações em .csv.</p>';return}
  const col=detectar(L);
  const abH=htmlAB(contarAB(L,col));
  const falta=[col.clique<0&&'o gclid (nenhuma coluna parece ter clique do Google: confere se o script da presell já estava no ar nessas vendas)',col.data<0&&'a data da venda'].filter(Boolean);
  if(falta.length){out.innerHTML=abH+(abH?'<p>Pra ponte de conversões, não achei ':'<p>Não achei ')+`${falta.map(esc).join(' nem ')}. Colunas do arquivo: ${esc(col.cab.join(', '))}.</p>`;return}
  const nome=(($('kCvN')||{}).value||'').trim();
  if(!nome){out.innerHTML=abH+'<p>Escreve o nome da ação de conversão igual ao do Google Ads. Se o nome não bater, o Google recusa a linha.</p>';return}
  const R=montar(L,{col,nome,tz:($('kCvZ')||{}).value,ordem:($('kCvO')||{}).value,moeda:($('kCvM')||{}).value,consent:($('kCvC')||{}).value});
  ultimo={csv:R.csv,arquivo:(arquivo||'vendas').replace(/\.[^.]+$/,'').replace(/[^\w-]+/g,'-').slice(0,40)};
  const cb=col.cab;
  const fora=[R.semClique&&`${fmt(R.semClique)} sem gclid (venda de outra fonte ou de antes do script)`,R.reemb&&`${fmt(R.reemb)} reembolso${R.reemb>1?'s':''} ou estorno${R.reemb>1?'s':''}`,R.semData&&`${fmt(R.semData)} com data que não entendi`,R.dup&&`${fmt(R.dup)} repetida${R.dup>1?'s':''}`].filter(Boolean);
  out.innerHTML=abH+(R.linhas.length
   ?`<p class="ok">✓ ${fmt(R.linhas.length)} venda${R.linhas.length>1?'s':''} pronta${R.linhas.length>1?'s':''} pro Google Ads${R.total?`, somando ${esc(new Intl.NumberFormat('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}).format(R.total))}${R.moedas.size===1?' '+esc([...R.moedas][0]):''}`:''}.</p>
     <p>Li o clique em <b>${esc(cb[col.clique])}</b>, a data em <b>${esc(cb[col.data])}</b>${col.valor>=0?` e o valor em <b>${esc(cb[col.valor])}</b>`:' (sem coluna de valor: a conversão sobe sem valor)'}. Se alguma estiver errada, renomeia a coluna no arquivo e escolhe de novo.</p>
     ${fora.length?`<p>Fiquei de fora: ${esc(fora.join('; '))}.</p>`:''}
     ${R.velhas?`<p>⚠ ${fmt(R.velhas)} venda${R.velhas>1?'s':''} com mais de 90 dias: o Google vai recusar essas.</p>`:''}
     ${R.multi?`<p>⚠ ${fmt(R.multi)} clique${R.multi>1?'s':''} com mais de uma venda (upsell ou outro pacote). Confere na ação de conversão: <b>Contagem = Todas</b>. Com “Uma”, o Google conta só a primeira venda de cada clique.</p>`:''}
     ${R.consent?`<p>Consentimento: todas as linhas vão com <b>Ad user data = ${esc(R.consent)}</b>.</p>`:''}
     <p class="kcsv">${vendasLigado()?'<button type="button" class="kbtn on" id="kCvV">⚡ Mandar estas vendas pela conta</button> ':''}<button type="button" class="kbtn" id="kCvB">⬇ baixar arquivo do Google Ads (.csv)</button></p>
     ${vendasLigado()?'<p class="cnote">Pela conta: o script do ZenSpy sobe na próxima execução, na ação “ZenSpy - Compra”, sem Uploads e sem arquivo.</p>':''}
     ${reembH(R)}`
   :`<p>Nenhuma venda com gclid nesse arquivo.${fora.length?` Fiquei de fora: ${esc(fora.join('; '))}.`:''} O script da presell precisa estar no ar antes da venda.</p>${reembH(R,true)}`);
  const vb=$('kCvV');
  if(vb){const tz=($('kCvZ')||{}).value,ls=R.linhas,rt=R.retirar;vb.onclick=async()=>{vb.disabled=true;try{const r=await mandarArquivo(ls,tz,rt);if(r&&(r.n||r.rep||r.reemb)){vb.textContent='✓ Na fila do script'}else vb.disabled=false}catch(e){vb.disabled=false}}}
  const ba=$('kCvAj');
  if(ba)ba.onclick=()=>baixar(R.csvAj,`zenspy-ajustes-${ultimo.arquivo||'vendas'}.csv`,'Arquivo de ajuste baixado. No Google Ads: Metas → Conversões → Uploads, igual ao de vendas.');
  const b=$('kCvB');
  if(b)b.onclick=()=>{
    const blob=new Blob([ultimo.csv],{type:'text/csv;charset=utf-8'});
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`zenspy-conversoes-${ultimo.arquivo||'vendas'}.csv`;
    document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4e3);
    toast('Arquivo baixado. No Google Ads: Metas → Conversões → Uploads.');
  };
}

export function ligarConversoes(){
  const P=$('kCvP'),D=$('kCvD'),S=$('kCvS');
  const atu=()=>{if(S)S.textContent=scriptPresell(P&&P.value,D&&D.value)};
  if(P)P.oninput=atu;if(D)D.oninput=atu;
  if(vendasLigado())ligarVendas((campo,dom)=>{if(P)P.value=campo;if(D)D.value=dom;atu()});
  const cp=$('kCvCp');
  if(cp)cp.onclick=async()=>{try{await navigator.clipboard.writeText(S.textContent);toast('Script copiado. Cola antes do </body> da presell.')}catch(e){toast('Não deu pra copiar. Seleciona o script e copia na mão.')}};
  const f=$('kCvF');
  if(f)f.onchange=()=>{const a=f.files&&f.files[0];if(!a)return;
    if(a.size>MAX){$('kCvR').innerHTML='<p>Esse arquivo passa de 20 MB. Baixa só o período que você quer subir.</p>';f.value='';return}
    const r=new FileReader();r.onload=()=>{mostrar(String(r.result||''),a.name);f.value=''};r.onerror=()=>{$('kCvR').innerHTML='<p>Não consegui ler esse arquivo.</p>'};r.readAsText(a)};
  const ex=$('kCvEx');
  if(ex)ex.onclick=()=>{const z=$('kCvZ');if(z)z.value='America/Los_Angeles';const o=$('kCvO');if(o)o.value='mdy';mostrar(exemplo(),'exemplo')};
}
