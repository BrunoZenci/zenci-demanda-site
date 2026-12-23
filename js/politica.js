// Reprovação avisa sozinha: o Script v7 da conta do assinante manda, em toda execução, os anúncios ativos que o Google
// reprovou ou limitou (linhas rel 'pol' da gestor_dias: corresp = status, txt = tópicos da política, cliques = quantos).
// A faixa da conta mostra na hora, com o motivo em português, e o botão abre o Socorro já com o motivo e o produto.
// Ligado com config polAuto, depois de supabase/gestor_politica.sql e da função zenspy-gestor nova (sim do Bruno).
import {esc} from './util.js';

// tópico da política do Google (ex.: DESTINATION_NOT_WORKING) -> motivo do Socorro (js/socorro.js)
const MAPA=[
  [/COMPROMIS|MALWARE|MALICIOUS|UNWANTED_SOFTWARE|HACKED/,'infectado','Site infectado ou invadido (tem código de outra pessoa na página)','Compromised sites'],
  [/DESTINATION/,'destino','Destino (página não funciona, não abre no celular ou não bate com o anúncio)','Destination requirements'],
  [/CIRCUMVENT|CLOAK/,'evasao','Evasão de sistemas','Circumventing systems'],
  [/UNACCEPTABLE_BUSINESS/,'praticas','Práticas comerciais inaceitáveis','Unacceptable business practices'],
  [/HEALTH|MEDIC|PHARMA|UNAPPROVED|PRESCRIPTION|SUPPLEMENT|DIETARY|DRUG/,'saude','Saúde e medicamentos','Healthcare and medicines'],
  [/UNRELIABLE|UNREALISTIC|CLAIM/,'afirmacoes','Afirmações não confiáveis','Unreliable claims'],
  [/INSUFFICIENT_ORIGINAL|BRIDGE|GATEWAY|DOORWAY/,'ponte','Conteúdo original insuficiente (página ponte)','Insufficient original content'],
  [/MISREPRESENT|MISLEAD|DISHONEST/,'deturpacao','Deturpação','Misrepresentation'],
  [/TRADEMARK/,'marca','Marca registrada','Trademarks'],
  [/LIMITED_AD_SERVING|UNQUALIFIED|ADVERTISER_IDENTITY|VERIFICATION/,'limitado','Exibição limitada (quem anuncia não está claro)','Limited ad serving'],
  [/EDITORIAL|CAPITALI|PUNCTUATION|SPACING|SPELLING|SYMBOL|REPETITION|GIMMICK|PHONE/,'editorial','Editorial (pontuação, maiúsculas, símbolos)','Editorial'],
];
export function motivo(t){
  const T=String(t||'').toUpperCase();
  for(const[rx,id,pt,en]of MAPA)if(rx.test(T))return{id,pt,en};
  if(!T||T==='SEM_MOTIVO')return{id:'',pt:'o Google não disse o motivo',en:''};
  return{id:'',pt:T.toLowerCase().replace(/_/g,' '),en:''};
}

const ST={DISAPPROVED:{g:3,ic:'⛔',um:'anúncio reprovado',v:'anúncios reprovados',fim:'não aparece até corrigir',fimP:'não aparecem até corrigir'},
  APPROVED_LIMITED:{g:2,ic:'⚠',um:'anúncio com exibição limitada',v:'anúncios com exibição limitada',fim:'aparece menos que o normal',fimP:'aparecem menos que o normal'},
  AREA_OF_INTEREST_ONLY:{g:1,ic:'⚠',um:'anúncio aprovado só em parte dos locais',v:'anúncios aprovados só em parte dos locais',fim:'não aparece em todos os países da campanha',fimP:'não aparecem em todos os países da campanha'}};

// linhas 'pol' -> uma por campanha e status, com os motivos juntos (mais grave primeiro)
export function lerPoliticas(rows){
  const L=(rows||[]).filter(r=>r.rel==='pol'&&ST[r.corresp]);
  if(!L.length)return[];
  const M=new Map();
  for(const r of L){
    const k=r.campanha+'|'+r.corresp;
    const a=M.get(k)||{campanha:String(r.campanha||''),st:r.corresp,n:0,topicos:new Set(),em:''};
    a.n+=+r.cliques||1;
    for(const t of String(r.txt||'').split(','))if(t)a.topicos.add(t);
    if(String(r.em||'')>a.em)a.em=String(r.em||'');
    M.set(k,a);
  }
  return[...M.values()].map(a=>{
    const ms=[],vistos=new Set();
    for(const t of[...a.topicos].sort()){const m=motivo(t),k=m.id||m.pt;if(vistos.has(k))continue;vistos.add(k);ms.push(m)}
    ms.sort((x,y)=>(x.id?0:1)-(y.id?0:1));
    return{...a,topicos:[...a.topicos],motivos:ms};
  }).sort((x,y)=>ST[y.st].g-ST[x.st].g||y.n-x.n);
}

// texto pro Socorro: o reconhecer() de lá acha o tipo pelo "disapproved"/"limited" e o motivo pelo nome em inglês
export function textoSocorro(P){
  const en=P.motivos.map(m=>m.en).filter(Boolean);
  const cab=P.st==='DISAPPROVED'?'Ad disapproved':'Limited ad serving';
  return`${cab}${en.length?': '+en.join(', '):''} (campanha ${P.campanha})`;
}

// bloco da faixa da conta (P = lerPoliticas; prod(c) = produto do ZenSpy da campanha, se houver)
export function politicaH(P,{hora=()=>'',ex=false}={}){
  if(!P||!P.length)return'';
  const rep=P.filter(p=>p.st==='DISAPPROVED').reduce((a,p)=>a+p.n,0);
  const tit=rep?`${rep} ${rep===1?'anúncio reprovado':'anúncios reprovados'} pelo Google agora`:'O Google limitou anúncios da tua conta';
  const em=P.reduce((a,p)=>p.em>a?p.em:a,'');
  const li=P.slice(0,5).map((p,i)=>{
    const s=ST[p.st],m=p.motivos.map(x=>x.pt).join('; ')||'o Google não disse o motivo';
    return`<li class="gpol ${p.st==='DISAPPROVED'?'p':'a'}"><span>${s.ic} <b>${p.n} ${esc(p.n===1?s.um:s.v)}</b> na campanha <b>${esc(p.campanha)}</b>: ${esc(m)}. ${esc(p.n===1?'Ele':'Eles')} ${esc(p.n===1?s.fim:s.fimP)}.</span> <button type="button" class="kbtn" data-polsoc="${i}">🛟 Ver como corrigir</button></li>`;
  }).join('');
  const mais=P.length>5?`<p class="cnote">E mais ${P.length-5} ${P.length-5===1?'campanha':'campanhas'} com aviso. No Google Ads, a coluna <b>Status</b> dos anúncios mostra todos.</p>`:'';
  return`<div class="gpolb"><p class="gctit"><b>${esc(tit)}</b>${em?` <small>visto ${esc(hora(em))}</small>`:''}</p><ul>${li}</ul>${mais}
  <p class="cnote">O script olha os anúncios a cada execução${ex?' (aqui é um exemplo)':''}. O Socorro mostra as causas mais comuns desse motivo, confere a tua página e monta o pedido de revisão pra você mesmo enviar. Depois de corrigir, o aviso some na próxima execução em que o Google aprovar.</p></div>`;
}

// demo: um anúncio reprovado por destino no 2º produto e um limitado na campanha sem produto
export function demoPoliticas(nomes,em=new Date().toISOString()){
  const[,b]=nomes||[],R=[],dia=em.slice(0,10);
  if(b)R.push({rel:'pol',dia,campanha:`${b} · Search`,txt:'DESTINATION_NOT_WORKING',corresp:'DISAPPROVED',cliques:2,custo:0,conv:0,imp:0,moeda:'USD',em});
  R.push({rel:'pol',dia,campanha:'Teste marca própria',txt:'LIMITED_AD_SERVING',corresp:'APPROVED_LIMITED',cliques:1,custo:0,conv:0,imp:0,moeda:'USD',em});
  return R;
}
