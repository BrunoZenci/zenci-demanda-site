// Sitelinks e frases de destaque que faltam na campanha (ideia 120). O anúncio de pesquisa com sitelinks e frases de
// destaque ocupa mais espaço na busca e o Google conta o efeito esperado desses recursos na classificação do anúncio,
// então quem não tem paga mais pelo mesmo lugar ou nem aparece em cima. Afiliado que sobe campanha pelo app ou
// copia de curso quase nunca põe. O Script v28 manda quantos sitelinks, frases de destaque e snippets cada campanha
// de pesquisa ativa usa (rel 'rec': txt sl/co/sn, imp = quantos; a conta toda vem em '__conta'). Aqui o ZenSpy
// aponta a campanha que gasta e tem menos de 4 de algum dos dois, com os textos do kit no idioma do país:
// frase de destaque entra na conta em um toque (ação 'recurso', Script v28); sitelink fica pra copiar, porque
// cada um precisa levar pra uma seção diferente da página do afiliado.
// Recurso de preço (ideia 121): o anúncio com os pacotes e o preço de cada um mostra o valor antes do clique, então
// quem clica já aceitou o preço (menos clique pago de quem só olhava) e o anúncio fica maior. O Google só aceita se o
// preço estiver fácil de achar na página (support.google.com/adspolicy/answer/7048464). Por isso o ZenSpy só oferece
// quando a página no ar (Script v26, gestor_paginas) mostra o total de 3 pacotes ou mais da ficha do produtor, conta
// em dólar e campanha dos EUA; o Script v28 cria o recurso com o endereço do próprio anúncio.
import {esc} from './util.js';
import {recursos} from './recursos.js?v=4';
import {blocos} from './paginaprodutor.js?v=6';

export const MIN_REC=4,MAX_CAMPS=4,MAX_CO=6,MIN_PR=3,MAX_PR=6;
const PAIS_IDIOMA={DE:'de',AT:'de',CH:'de',FR:'fr',BE:'fr',LU:'fr',ES:'es',MX:'es',AR:'es',CO:'es',CL:'es',PE:'es',IT:'it',PT:'pt',BR:'pt',NL:'nl',SE:'sv',DK:'da',NO:'no'};
export const idiomaCC=cc=>PAIS_IDIOMA[String(cc||'').toUpperCase()]||'en';
const ccDoNome=c=>{const m=/·\s*([A-Z]{2})\s*$/.exec(String(c||''));return m?(m[1]==='UK'?'GB':m[1]):''};

const UNID=[['bottle','Bottle','Bottles'],['jar','Jar','Jars'],['pouch','Pouch','Pouches'],['bag','Bag','Bags'],['tube','Tube','Tubes'],['box','Box','Boxes'],['pack','Pack','Packs']];
// preços em dólar que o leitor vê na página (US$ 177, $177.00, $1,077)
export function precosVistos(txt){
  const V=new Set();
  for(const m of String(txt||'').matchAll(/(?:US\s?)?\$\s?([0-9]{1,3}(?:,[0-9]{3})+|[0-9]+)(?:\.([0-9]{1,2}))?/g)){
    const v=Number(m[1].replace(/,/g,'')+(m[2]?'.'+m[2]:''));if(v>0)V.add(Math.round(v*100)/100)}
  return[...V];
}
// página no ar + dados do produtor -> [{q,h,d,v}] dos pacotes cujo total aparece na página (3 a 6), ou null
export function precosDaPagina(html,D){
  if(!html||!D||!Array.isArray(D.pacotes))return null;
  const txt=blocos(html).join('\n'),V=precosVistos(txt);if(V.length<MIN_PR)return null;
  const low=txt.toLowerCase(),u=UNID.map(x=>[x,(low.match(new RegExp('\\b'+x[0]+'(e?s)?\\b','g'))||[]).length]).sort((a,b)=>b[1]-a[1])[0];
  const U=u&&u[1]?u[0]:UNID[UNID.length-1];
  const P=[];
  for(const p of D.pacotes){
    const t=+p.total;if(!(t>=1&&t<=9999)||!V.some(x=>Math.abs(x-t)<0.01))continue;
    const h=p.q===1?`1 ${U[1]}`:`${p.q} ${U[2]}`,d=p.q===1?`Single ${U[1]}`:`Bundle of ${p.q} ${U[2]}`;
    if(h.length<=25&&d.length<=25)P.push({q:p.q,h,d,v:t});
  }
  return P.length>=MIN_PR?P.slice(0,MAX_PR):null;
}

// rows -> [{campanha, n, cc, custo, sl, co, faltaSl, faltaCo, R:{sl,co}, novas:[frase], precos:[{q,h,d,v}]|null}]
export function lerExtensoes(rows,{produtoDe=()=>null,paisDe=()=>'',ano,precosDe=()=>null}={}){
  const Rr=(rows||[]).filter(r=>r.rel==='rec');
  if(!Rr.length)return[];
  const C=new Map(),A={sl:0,co:0,sn:0,pr:0};let dolar=false,temPr=false;
  for(const r of Rr){const c=String(r.campanha||''),t=String(r.txt||'');if(!c||!['sl','co','sn','pr'].includes(t))continue;
    if(t==='pr')temPr=true;if(r.moeda==='USD')dolar=true;
    if(c==='__conta'){A[t]=+r.imp||0;continue}
    if(!C.has(c))C.set(c,{sl:0,co:0,sn:0,pr:0});C.get(c)[t]=+r.imp||0}
  const base=(rows||[]).some(r=>r.rel==='camp')?'camp':'kw',G=new Map();
  for(const r of rows||[])if(r.rel===base&&r.campanha)G.set(r.campanha,(G.get(r.campanha)||0)+(+r.custo||0));
  const out=[];
  for(const[c,x]of C){
    const custo=G.get(c)||0;if(!(custo>0))continue;
    const n=produtoDe(c);if(!n||n==='-')continue;
    const sl=x.sl||A.sl,co=x.co||A.co;   // recurso da campanha (ou do grupo) vale no lugar do da conta
    const cc=ccDoNome(c)||String(paisDe(c,n)||'').toUpperCase();
    // preço: só quando o Script v28+ contou (pr veio), conta em dólar, EUA e nenhum recurso de preço
    let precos=null;
    if(temPr&&dolar&&cc==='US'&&!x.pr&&!A.pr){try{precos=precosDe(c,n)}catch(e){precos=null}if(!Array.isArray(precos)||precos.length<MIN_PR)precos=null}
    if(sl>=MIN_REC&&co>=MIN_REC&&!precos)continue;
    const R=recursos(ano,idiomaCC(cc));
    out.push({campanha:c,n,cc,custo,sl,co,faltaSl:sl<MIN_REC,faltaCo:co<MIN_REC,R,novas:co<MIN_REC?R.co.slice(0,Math.min(MAX_CO,Math.max(MIN_REC,MAX_CO-co))):[],precos});
  }
  return out.sort((a,b)=>b.custo-a.custo).slice(0,MAX_CAMPS);
}

export function acaoFrases(x){
  if(!x||!x.campanha||!x.novas||!x.novas.length)return null;
  const it=x.novas.filter(t=>t&&t.length<=25&&!/[|<>{}]/.test(t)).slice(0,MAX_CO);
  if(!it.length)return null;
  return{produto:String(x.n||x.campanha).slice(0,120),tipo:'recurso',campanhas:[String(x.campanha).slice(0,200)],itens:it.map(t=>`CO|${t}`),
    texto:`Pôr ${it.length} frases de destaque na campanha "${x.campanha}": ${it.join(', ')}.`.slice(0,300)};
}
export function acaoPrecos(x){
  if(!x||!x.campanha||!Array.isArray(x.precos))return null;
  const it=x.precos.filter(p=>/^[A-Za-z0-9 -]{1,25}$/.test(p.h)&&/^[A-Za-z0-9 -]{1,25}$/.test(p.d)&&p.v>=1&&p.v<=9999).slice(0,MAX_PR);
  if(it.length<MIN_PR)return null;
  const v=p=>String(Math.round(p.v*100)/100);
  return{produto:String(x.n||x.campanha).slice(0,120),tipo:'recurso',campanhas:[String(x.campanha).slice(0,200)],itens:it.map(p=>`PR|${p.h}|${p.d}|${v(p)}`),
    texto:`Pôr o preço dos pacotes na campanha "${x.campanha}": ${it.map(p=>`${p.h} US$ ${v(p)}`).join(', ')}.`.slice(0,300)};
}
const ePreco=a=>String((a.itens||[])[0]||'').startsWith('PR|');
export function recVivo(acoes,campanha,ag=Date.now(),preco=false){
  return(acoes||[]).filter(a=>a.tipo==='recurso'&&ePreco(a)===preco&&Array.isArray(a.campanhas)&&a.campanhas[0]===campanha
    &&(a.estado==='aprovada'||a.estado==='enviada'||((a.estado==='aplicada'||a.estado==='falhou')&&ag-Date.parse(a.aplicado_em||a.criado_em||0)<14*864e5)))
    .reduce((a,b)=>!a||b.id>a.id?b:a,null);
}
// script v28 que aplica: põe frase de destaque
export function scriptFrases(rows){
  const e=(rows||[]).filter(r=>r.rel==='env').reduce((a,r)=>!a||r.em>a.em?r:a,null);
  const v=String(e&&e.corresp||'');
  return/^v(2[8-9]|[3-9][0-9]|[0-9]{3,})([^0-9]|$)/.test(v)&&/aplica/.test(v);
}

const NOME_IDI={en:'inglês',es:'espanhol',pt:'português',de:'alemão',fr:'francês',it:'italiano',nl:'holandês',sv:'sueco',da:'dinamarquês',no:'norueguês'};
export function extensoesH(L,{ex=false,aplica=false,podeAplicar=false,acoes=[],est=null}={}){
  if(!L||!L.length)return'';
  const li=L.map((x,i)=>{
    const fl=[x.faltaSl?(x.sl?`só ${x.sl} ${x.sl===1?'sitelink':'sitelinks'}`:'nenhum sitelink'):'',x.faltaCo?(x.co?`só ${x.co} ${x.co===1?'frase':'frases'} de destaque`:'nenhuma frase de destaque'):'',x.precos?'nenhum preço de pacote':''].filter(Boolean);
    const falta=fl.length>1?fl.slice(0,-1).join(', ')+' e '+fl[fl.length-1]:fl[0]||'';
    let co='';
    if(x.faltaCo){
      const A=aplica?recVivo(acoes,x.campanha):null,pend=A&&(A.estado==='aprovada'||A.estado==='enviada');
      const cp=x.novas.join('\n');
      let bt=`<button type="button" class="kbtn" data-cp="${esc(cp)}">copiar as frases</button>`;
      if(aplica&&!pend)bt=`<button type="button" class="kbtn on" data-ex1="${i}">✅ Pôr na conta</button> ${bt}`;
      co=`<li>💬 Frases de destaque em ${esc(NOME_IDI[idiomaCC(x.cc)]||'inglês')}: ${x.novas.map(t=>`<b>${esc(t)}</b>`).join(' · ')}</li>`
        +(pend?(est?est(A):''):(A&&est?est(A):'')+`<p class="kcsv gcbt">${bt}</p>`)
        +(aplica&&!pend?`<div class="gcconf" data-exc="${i}" hidden><p><b>O ZenSpy vai fazer na tua conta:</b> pôr ${x.novas.length} frases de destaque na campanha <b>${esc(x.campanha)}</b> (a que já estiver lá não repete).</p>${podeAplicar?'':`<p class="cnote">O script que está na tua conta ainda não põe frase de destaque. Troca pelo script novo (o botão gera e copia) e cola no lugar do antigo em <b>Scripts</b>.</p>`}<p class="cnote">Anúncio, link e lance ficam iguais. O Google revisa as frases antes de mostrar. Entra na próxima execução do script e dá pra cancelar até lá.</p><p class="kcsv">${podeAplicar?'':'<button type="button" class="kbtn" data-agera>🔑 Gerar e copiar o script novo</button> '}<button type="button" class="kbtn on" data-exk="${i}">Confirmar</button> <button type="button" class="kbtn" data-exn>agora não</button></p></div>`:'');
    }
    let pr='';
    if(x.precos){
      const A=aplica?recVivo(acoes,x.campanha,Date.now(),true):null,pend=A&&(A.estado==='aprovada'||A.estado==='enviada');
      const us=v=>`US$ ${v%1?v.toFixed(2).replace('.',','):v}`;
      let bt=`<button type="button" class="kbtn" data-cp="${esc(x.precos.map(p=>[p.h,p.d,p.v].join(' | ')).join('\n'))}">copiar os pacotes</button>`;
      if(aplica&&!pend)bt=`<button type="button" class="kbtn on" data-ep1="${i}">✅ Pôr na conta</button> ${bt}`;
      pr=`<li>💲 Preço dos pacotes, igual ao que tua página mostra: ${x.precos.map(p=>`<b>${esc(p.h)}</b> ${us(p.v)}`).join(' · ')}</li>`
        +(pend?(est?est(A):''):(A&&est?est(A):'')+`<p class="kcsv gcbt">${bt}</p>`)
        +(aplica&&!pend?`<div class="gcconf" data-epc="${i}" hidden><p><b>O ZenSpy vai fazer na tua conta:</b> criar um recurso de preço com ${x.precos.length} pacotes na campanha <b>${esc(x.campanha)}</b>, levando pra mesma página do anúncio.</p>${podeAplicar?'':`<p class="cnote">O script que está na tua conta ainda não põe recurso. Troca pelo script novo (o botão gera e copia) e cola no lugar do antigo em <b>Scripts</b>.</p>`}<p class="cnote">Se o produtor mudar o preço, o recurso precisa ser trocado junto (a caixa da página que ficou pra trás avisa). O Google revisa antes de mostrar. Entra na próxima execução do script e dá pra cancelar até lá.</p><p class="kcsv">${podeAplicar?'':'<button type="button" class="kbtn" data-agera>🔑 Gerar e copiar o script novo</button> '}<button type="button" class="kbtn on" data-epk="${i}">Confirmar</button> <button type="button" class="kbtn" data-exn>agora não</button></p></div>`:'');
    }
    const sl=x.faltaSl?`<li>🔗 Sitelinks pra apontar cada um a uma seção da tua página: ${x.R.sl.slice(0,6).map(s=>`<b>${esc(s.t)}</b>`).join(' · ')}</li><p class="kcsv gcbt"><button type="button" class="kbtn" data-cp="${esc(x.R.sl.slice(0,6).map(s=>[s.t,s.d1,s.d2].join(' | ')).join('\n'))}">copiar os sitelinks</button></p>`:'';
    const cab=x.faltaSl||x.faltaCo?`tem ${falta}`:'não mostra o preço dos pacotes';
    return`<li class="ggeo"><span>📎 A campanha <b>${esc(x.campanha)}</b> ${cab}.</span><ul class="gqsd">${co}${pr}${sl}</ul></li>`;
  }).join('');
  return`<div class="ggeob gext"><p class="gctit"><b>${L.length===1?'Teu anúncio aparece menor que o dos outros':`${L.length} campanhas com anúncio menor que o dos outros`}</b></p><p class="cnote">Sitelink e frase de destaque deixam o anúncio maior na busca, e o Google conta o efeito deles na classificação do anúncio. Quem não tem costuma pagar mais pelo mesmo lugar. O ideal é 4 ou mais de cada.${L.some(x=>x.precos)?' O preço dos pacotes mostra o valor antes do clique, então quem clica já sabe quanto custa.':''}</p><ul>${li}</ul><p class="cnote">Contado nos recursos da campanha, dos grupos e da conta que o script mandou${ex?' (exemplo fictício na demonstração)':''}. Os textos são os do kit do ZenSpy: sem nome do produto, sem promessa e sem "site oficial". Sitelink no Google Ads: <b>Anúncios e recursos › Recursos › +</b>, Sitelink, com o endereço da seção da tua página que fala daquilo.</p></div>`;
}

// demonstração: a campanha do 1º produto sem frase de destaque e com 2 sitelinks; a do 2º completa
export function demoExtensoes(camps,em=new Date().toISOString()){
  const dia=em.slice(0,10),R=[];
  const L=(campanha,txt,n,cor='C')=>R.push({rel:'rec',dia,campanha,txt,corresp:cor,cliques:0,custo:0,conv:0,imp:n,moeda:'USD',em});
  L('__conta','sl',0,'A');L('__conta','co',0,'A');L('__conta','sn',0,'A');L('__conta','pr',0,'A');
  if(camps[0]){L(camps[0],'sl',2);L(camps[0],'co',0);L(camps[0],'sn',0);L(camps[0],'pr',0)}
  if(camps[1]){L(camps[1],'sl',4);L(camps[1],'co',5);L(camps[1],'sn',1);L(camps[1],'pr',1)}
  return R;
}
// demonstração: página com os totais dos pacotes da ficha
export function demoPaginaPrecos(D){
  const P=(D&&D.pacotes||[]);
  return`<main><h2>Choose your package</h2>${P.map(p=>`<div><h3>${p.q} ${p.q===1?'Bottle':'Bottles'}</h3><p>$${p.pg} per bottle</p><p>Total: $${p.total}</p></div>`).join('')}</main>`;
}
