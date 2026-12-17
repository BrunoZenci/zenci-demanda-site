// Nome da empresa no anúncio (recurso "Nome da empresa", das informações da empresa): o Google mostra o nome e o logo
// ao lado do anúncio de pesquisa, o que deixa claro quem anuncia. Regras (support.google.com/adspolicy/answer/14847993
// e support.google.com/google-ads/answer/12497613):
// - até 25 caracteres; só vale o domínio (com espaço entre as palavras), o nome verificado do anunciante ou um app;
// - afiliado não pode usar o nome do produto sozinho como nome da empresa;
// - sem nome genérico e sem promoção ("Buy…", "Sale at…");
// - com a verificação de anunciante feita, o nome tem que ser igual ao nome legal ou comercial enviado nela;
// - o recurso só fica disponível depois da verificação, e mesmo assim o Google pode não mostrar.
import {esc} from './util.js';

export const LIM_NOME=25;
// palavras comuns em domínio de review, pra separar "glucoreview" em "Gluco Review"
const PALAVRAS=['reviews','review','honest','health','healthy','report','reports','guide','guides','daily','news','insider','insights','facts','tips','info','journal','digest','lab','labs','hub','blog','best','top','wellness','life','living','smart','true','real','check','research','advisor','expert','experts','official','oficial','store','shop','buy','sale','deals','the','my','your'];
const PROMO=/\b(buy|sale|sales|discount|deal|deals|coupon|promo|offer|free|cheap|official|oficial|comprar|compre|oferta|desconto|promo[cç][aã]o|gr[aá]tis|kaufen|angebot|acheter|offre|comprare|offerta|offizielle?|officiel(le)?|ufficiale)\b/i;
const so=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'');
const cap=w=>w?w[0].toUpperCase()+w.slice(1):w;

export function dominioDe(url){
  const m=/^https:\/\/([^\/?#\s:]+)/i.exec(String(url||'').trim());
  if(!m)return'';
  return m[1].toLowerCase().replace(/^www\./,'');
}

// "glucoreview" -> ["gluco","review"]; o nome do produto também conta como palavra conhecida
function separar(rot,produto){
  const conhecidas=[...new Set([...String(produto||'').toLowerCase().split(/[^a-z0-9]+/).filter(w=>w.length>2),...PALAVRAS])].sort((a,b)=>b.length-a.length);
  const out=[];let resto=rot,solto='';
  while(resto){
    const w=conhecidas.find(k=>resto.startsWith(k));
    if(w){if(solto){out.push(solto);solto=''}out.push(w);resto=resto.slice(w.length)}
    else{solto+=resto[0];resto=resto.slice(1)}
  }
  if(solto)out.push(solto);
  if(!out.some(w=>!conhecidas.includes(w)))return out;
  // sobrou pedaço desconhecido ("healthline"): não inventa divisão, só separa as palavras conhecidas do fim
  const fim=[];let r=rot;
  for(let w;(w=PALAVRAS.find(k=>r.endsWith(k)&&r.length-k.length>=3));){fim.unshift(w);r=r.slice(0,-w.length)}
  return[r,...fim];
}

export function nomeDoDominio(dom,produto=''){
  if(!dom)return'';
  const rot=dom.split('.')[0];
  return rot.split(/[-_]+/).filter(Boolean).flatMap(p=>separar(p,produto)).map(cap).join(' ');
}

// confere um nome; ctx: {produto, dominio, verificado}
export function conferirNome(nome,{produto='',dominio='',verificado=''}={}){
  const erros=[],avisos=[],t=String(nome||'').trim();
  if(!t)return{erros,avisos};
  if(t.length>LIM_NOME)erros.push(`Tem ${t.length} caracteres: o Google aceita até ${LIM_NOME}.${verificado?' Se o teu nome legal passa disso, a saída é a verificação de marca, que pede marca registrada.':' Usa o nome do teu domínio mais curto.'}`);
  if(PROMO.test(t))erros.push('Tem palavra de venda ou de "oficial": o nome da empresa não pode ter promoção, e afiliado não é o site oficial.');
  const pn=so(produto),tn=so(t);
  if(pn&&(tn===pn||tn===so(String(produto).replace(/^exemplo\s+/i,''))))erros.push('É só o nome do produto: afiliado não pode usar o nome do produto sozinho como nome da empresa.');
  if(verificado&&tn!==so(verificado))erros.push(`Não é igual ao nome que você verificou (${verificado}): com a verificação feita, o Google só aprova o nome verificado.`);
  if(!verificado&&dominio){const dn=so(dominio.split('.')[0]);if(dn&&tn!==dn)avisos.push('Não é o nome do teu domínio. Sem verificação, o Google só aprova o domínio ou o nome verificado.')}
  return{erros,avisos};
}

// sugestão + conferência do domínio
export function nomeEmpresa(url,produto='',verificado=''){
  const dominio=dominioDe(url),ver=String(verificado||'').trim();
  const sugestao=ver||nomeDoDominio(dominio,produto);
  const R=conferirNome(sugestao,{produto,dominio,verificado:ver});
  const dom=[];
  if(dominio){
    const rot=so(dominio.split('.')[0]),pn=so(String(produto).replace(/^exemplo\s+/i,'')),pnc=so(produto);
    if(PROMO.test(dominio.replace(/[-_.]+/g,' '))||/official|oficial|offizi|officiel|ufficial/.test(rot))dom.push('O domínio diz "oficial" ou tem palavra de venda. Pra afiliado isso costuma ser lido como site que finge ser do produtor (Deturpação): troca por um domínio de review.');
    else if(pn&&(rot===pn||rot===pnc))dom.push('O domínio é só o nome do produto. O nome da empresa não pode ser só o produto, e o anúncio fica parecendo o site do produtor. Um domínio com "review", "guide" ou o teu próprio nome resolve.');
  }
  return{dominio,sugestao,verificado:ver,erros:R.erros,avisos:R.avisos,dom};
}

export function resultadoNome(N){
  if(!N)return'';
  const cp=(txt,rot)=>`<button type="button" class="kbtn" data-cp="${esc(txt)}">${rot}</button>`;
  const lin=(cls,txt)=>`<p class="lkchk ${cls}">${txt}</p>`;
  const sug=N.sugestao?`<p><b>${esc(N.sugestao)}</b> <small>${N.sugestao.length}/${LIM_NOME}</small> ${N.erros.length?'':cp(N.sugestao,'copiar')}</p>`
    :'<p class="cnote">Põe a URL da tua review no campo do arquivo do Editor, aqui em cima, e o ZenSpy sugere o nome pelo teu domínio.</p>';
  return`${sug}
    ${N.erros.map(e=>lin('lkerr','✕ '+esc(e))).join('')}${N.avisos.map(e=>lin('lkav','! '+esc(e))).join('')}${N.dom.map(e=>lin('lkav','! '+esc(e))).join('')}
    ${N.sugestao&&!N.erros.length&&!N.avisos.length?lin('lkok','✓ Dentro das regras: até 25 caracteres, sem promoção e sem ser só o nome do produto.'):''}`;
}

export function caixaNome(N){
  if(!N)return'';
  return`<div class="kbox kpreco knome"><h4>Nome da empresa e logo no anúncio</h4>
    <p>O Google mostra o nome e o logo de quem anuncia ao lado do anúncio. Deixa claro que é o teu site de review, e não o produtor. Só aparece depois da <b>verificação de anunciante</b>, e mesmo assim o Google escolhe quando mostrar. No Google Ads: <b>Anúncios e recursos → Recursos → + → Nome da empresa</b> (e Logotipo da empresa).</p>
    <div id="kNomeR" aria-live="polite">${resultadoNome(N)}</div>
    <label class="kurl">Nome que você enviou na verificação de anunciante <small>(opcional: com a verificação feita, o Google só aprova esse nome)</small><input id="kNomeV" type="text" maxlength="80" autocomplete="organization" value="${esc(N.verificado)}" placeholder="Ex.: Health Review Media LLC"></label>
    <p class="cnote">O nome só pode vir do teu domínio (com espaço entre as palavras) ou do nome verificado. Sem "oficial", sem "compre", sem desconto e nunca só o nome do produto. Logo: o teu, quadrado, nunca o do produtor ou da rede.</p></div>`;
}
