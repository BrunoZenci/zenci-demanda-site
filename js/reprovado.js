// Anúncio reprovado: o assinante cola o próprio anúncio (títulos, descrições, sitelinks, frases de destaque e URL
// final) e o ZenSpy aponta, linha por linha, o que provavelmente fez o Google reprovar, com a política oficial,
// e monta uma versão corrigida dentro das regras. Usa as regras do checador (6 idiomas) e mais as do Editorial
// (emoji, letra espaçada, "clique aqui") e as do destino (encurtador, link de afiliado direto, "official" no domínio).
// Roda só no navegador e não envia nada: ele copia, troca no Google Ads e o anúncio volta pra revisão.
// É uma régua de cautela, não a palavra do Google. Fontes: support.google.com/adspolicy/answer/6021546 (Editorial),
// /6368661 (destino), /15936857 (afirmações não confiáveis), /6020955 (deturpação), /15595718 (saúde).
import {checar} from './checador.js?v=5';
import {titulos} from './kit.js?v=59';
import {recursos} from './recursos.js?v=4';

export const CAMPOS={t:{nome:'Título',max:30},d:{nome:'Descrição',max:90},s:{nome:'Sitelink',max:25},f:{nome:'Frase de destaque',max:25}};
export const IDIOMAS={en:'inglês',es:'espanhol',pt:'português',de:'alemão',fr:'francês',it:'italiano',nl:'holandês',sv:'sueco',da:'dinamarquês',no:'norueguês'};

// política provável de cada achado do checador (pelo motivo que ele dá)
const POL_DE=[
  [/telefone|exclamação|"!"|pontuação|maiúscula|emoji|espaçad|clique aqui/i,['editorial']],
  [/cura ou tratamento|aval que não/i,['afirmacoes','saude']],
  [/resultado garantido|milagre|segurança absoluta|emagrecimento|antes e depois|superlativo/i,['afirmacoes']],
  [/site oficial/i,['praticas','deturpacao']],
  [/urgência|grátis|"free"/i,['deturpacao']],
  [/nome de doença/i,['saude']],
];
export const politicasDe=motivo=>{for(const[rx,p]of POL_DE)if(rx.test(motivo))return p;return[]};

// regras que o checador não tem e que o Google cobra no texto do anúncio (política Editorial)
const L=x=>new RegExp(`(?<![\\p{L}])(?:${x})(?![\\p{L}])`,'iu');
const EXTRA=[
  ['r',/[☀-➿\u{1F000}-\u{1FAFF}⭐⬆⬇⤴⤵〰〽]/u,'Emoji ou símbolo no texto: o Google não aceita em anúncio de pesquisa.','Tire o símbolo e escreva em palavras.'],
  ['r',/(?<![\p{L}])(?:\p{L}[ .]){3,}\p{L}(?![\p{L}])/u,'Letra espaçada ou com ponto entre as letras ("F R E E"): o Google reprova espaçamento fora do normal.','Escreva a palavra junta.'],
  ['a',L('click here|clique aqui|haga clic aquí|haz clic aquí|hier klicken|cliquez ici|clicca qui'),'"Clique aqui" no texto: o Google reprova quando não diz pra onde leva.','Diga o que a pessoa vai ver ("ingredients and price").'],
  ['a',L('before (?:and|&) after|antes e depois|antes y después|vorher[- ]nachher|avant[- ]après|prima e dopo'),'Antes e depois: em emagrecimento e saúde o Google trata como promessa de resultado.','Fale do produto e não do resultado.'],
];

const ENCURTA=/^(?:bit\.ly|tinyurl\.com|t\.co|goo\.gl|ow\.ly|is\.gd|buff\.ly|rebrand\.ly|cutt\.ly|shorturl\.at|t\.ly|rb\.gy|tiny\.cc|bl\.ink|s\.id)$/i;
const AFILIADO=/(?:^|\.)(?:clickbank\.net|clkbank\.com|hop\.clickbank\.net|buygoods\.com|maxweb\.com|digistore24\.com|checkout-ds24\.com|warriorplus\.com|jvzoo\.com|everflow\.io|cartpanda\.com|hotmart\.com|kiwify\.com\.br)$/i;

// achados do URL final: {nivel,termo,motivo,troca,pol}
export function checarUrl(url){
  const u=String(url||'').trim();if(!u)return[];
  let h;try{h=new URL(/^[a-z]+:\/\//i.test(u)?u:'https://'+u)}catch(e){return[{nivel:'a',termo:u.slice(0,60),motivo:'Não parece um endereço completo.',troca:'Cola o URL final como está no anúncio (https://…).',pol:['destino']}]}
  const A=[],host=h.hostname.replace(/^www\./,'');
  if(!/^https?:$/.test(h.protocol))return[{nivel:'a',termo:h.protocol,motivo:'Não parece um endereço de página.',troca:'Cola o URL final como está no anúncio (https://…).',pol:['destino']}];
  if(h.protocol==='http:')A.push({nivel:'a',termo:'http://',motivo:'Página sem https: o navegador avisa que não é segura e o Google pode ver como destino ruim.',troca:'Liga o certificado (https) na hospedagem.',pol:['destino']});
  if(ENCURTA.test(host))A.push({nivel:'r',termo:host,motivo:'Encurtador no URL final: o Google não aceita, porque esconde pra onde a pessoa vai. Repetir isso pode virar evasão de sistemas.',troca:'Usa o endereço da tua página direto.',pol:['destino','evasao']});
  if(AFILIADO.test(host)||/[?&](?:hop|affid|aff_id|affiliate_id|affiliate)=/i.test(h.search))A.push({nivel:'r',termo:host,motivo:'Link de afiliado ou checkout direto no anúncio: o domínio do anúncio não bate com onde a pessoa chega, e a página não é tua.',troca:'Aponta o anúncio pra tua página de review e põe o link de afiliado dentro dela.',pol:['destino']});
  if(/official|oficial|officiel|ufficiale|offiziell/i.test(host+h.pathname))A.push({nivel:'r',termo:/official|oficial|officiel|ufficiale|offiziell/i.exec(host+h.pathname)[0],motivo:'"Official" no endereço: dá a entender que a página é do fabricante.',troca:'Usa um domínio e um caminho sem "official".',pol:['praticas','deturpacao']});
  return A;
}

function achadosDe(linha,max){
  const A=checar(linha)[0]?.achados||[];
  for(const[nv,rx,motivo,troca]of EXTRA){const m=rx.exec(linha);if(m)A.push({nivel:nv,termo:m[0].trim(),motivo,troca})}
  // o checador marca "!" só até 30; em sitelink e frase (até 25) também não pode
  if(max<=30&&/!/.test(linha)&&!A.some(a=>a.termo==='!'))A.push({nivel:'r',termo:'!',motivo:'Ponto de exclamação em título, sitelink ou frase de destaque: o Google não aceita.',troca:'Tire o "!".'});
  if(linha.length>max)A.push({nivel:'r',termo:`${linha.length}/${max}`,motivo:`Passa do limite de ${max} caracteres desse campo: o Google não deixa salvar.`,troca:'Encurta o texto.'});
  return A.map(a=>({...a,pol:politicasDe(a.motivo)}));
}

/* ---------- versão corrigida ---------- */
const SIGLAS=/^(?:FDA|USA|UK|EU|CBD|DIY|MCT|GLP|PDF|FAQ|USD|EUR|GBP|DNA|ADHD|SEO|CNPJ|NAD)$/;
const titulo=w=>w.charAt(0)+w.slice(1).toLowerCase();
// promessa de saúde não se salva apagando uma palavra: a linha inteira troca por um texto pronto
const TROCA_LINHA=/cura ou tratamento|resultado garantido|aval que não|milagre|segurança absoluta|emagrecimento|antes e depois/i;
const APAGA=[/(?<![\p{L}])(?:the )?(?:official (?:site|website|store|page)|site oficial|loja oficial|p[aá]gina oficial|sitio oficial|tienda oficial|offizielle(?:r)? (?:seite|website|webseite|shop)|site officiel|boutique officielle|sito ufficiale|negozio ufficiale)(?![\p{L}])/giu,
  /(?<![\p{L}])(?:only today|today only|last chance|hurry(?: up)?|act now|limited time(?: offer)?|ends (?:today|tonight)|s[oó] hoje|[uú]ltima chance|corra|acaba hoje|solo hoy|sólo hoy|última oportunidad|date prisa|nur heute|letzte chance|jetzt zugreifen|aujourd'hui seulement|dernière chance|dépêchez-vous|solo oggi|ultima occasione|affrettati|click here|clique aqui|haga clic aquí|haz clic aquí|hier klicken|cliquez ici|clicca qui)(?![\p{L}])/giu,
  /\(?\+?\d[\d ().-]{8,}\d/g,
  /[☀-➿\u{1F000}-\u{1FAFF}⭐⬆⬇⤴⤵〰〽️]/gu];

function limpar(linha,max){
  let x=linha;
  for(const rx of APAGA)x=x.replace(rx,' ');
  x=x.replace(/(?<![\p{L}])((?:\p{L}[ .]){3,}\p{L})(?![\p{L}])/gu,m=>m.replace(/[ .]/g,''));
  x=x.replace(/[A-ZÀ-ÖØ-Þ]{3,}/g,w=>SIGLAS.test(w)?w:titulo(w));
  x=x.replace(/([!?.,])\1+/g,'$1');
  if(max<=30)x=x.replace(/!/g,'');else{let n=0;x=x.replace(/!/g,()=>n++?'':'!')}
  x=x.replace(/\s+/g,' ').replace(/\s+([,.:;!?])/g,'$1').replace(/^[\s\-–—|:,.;]+|[\s\-–—|:,;]+$/g,'').trim();
  return x.charAt(0).toUpperCase()+x.slice(1);
}

// textos prontos de troca, no idioma do anúncio (os mesmos do kit, já dentro das regras)
function prontos(campo,produto,idi){
  const n=String(produto||'').trim();
  const R=recursos(undefined,idi);
  if(campo==='s')return R.sl.map(s=>s.t);
  if(campo==='f')return R.co;
  if(!n)return campo==='t'?R.co:[];
  const T=titulos(n,idi);
  return campo==='t'?T.t:T.d;
}

const limpo=(t,max)=>t&&t.length<=max&&!achadosDe(t,max).some(a=>a.nivel==='r');

// analisa tudo e devolve as linhas, os achados do URL, as políticas prováveis e o anúncio corrigido
export function analisarAnuncio({t='',d='',s='',f='',url='',produto='',idioma='en'}={}){
  const idi=IDIOMAS[idioma]?idioma:'en';
  const linhas=[],usados=new Set();
  const entrada={t,d,s,f};
  for(const campo of['t','d','s','f']){
    const max=CAMPOS[campo].max;
    const L2=String(entrada[campo]||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean).slice(0,campo==='t'?15:campo==='d'?4:20);
    for(const linha of L2){
      const ach=achadosDe(linha,max);
      linhas.push({campo,max,linha,achados:ach,nova:linha,troca:null});
    }
  }
  // corrige só o que tem problema; o resto fica como está
  const k=(c,t)=>c+'|'+t.toLowerCase();
  for(const x of linhas)usados.add(k(x.campo,x.linha));
  for(const x of linhas){
    if(!x.achados.length)continue;
    const precisa=x.achados.some(a=>a.nivel==='r')||x.achados.some(a=>/urgência|clique aqui|maiúscula/i.test(a.motivo));
    if(!precisa)continue;
    let nova=x.achados.some(a=>TROCA_LINHA.test(a.motivo))?'':limpar(x.linha,x.max);
    // apagar não pode deixar a linha vazia ou sem sentido
    if(nova&&(nova.length<(x.campo==='t'||x.campo==='s'||x.campo==='f'?6:20)||!limpo(nova,x.max)))nova='';
    if(nova&&nova.toLowerCase()!==x.linha.toLowerCase()&&usados.has(k(x.campo,nova)))nova='';
    if(!nova){
      const op=prontos(x.campo,produto,idi).find(p=>limpo(p,x.max)&&!usados.has(k(x.campo,p)));
      if(op){nova=op;x.troca='pronto'}
      else{x.nova='';x.troca='falta';continue}
    }else x.troca=nova===x.linha?null:'editado';
    x.nova=nova;usados.add(k(x.campo,nova));
  }
  const urlA=checarUrl(url);
  const conta={};
  for(const a of[...linhas.flatMap(x=>x.achados),...urlA])for(const p of a.pol||[])conta[p]=(conta[p]||0)+(a.nivel==='r'?2:1);
  const politicas=Object.keys(conta).sort((a,b)=>conta[b]-conta[a]);
  const nr=linhas.filter(x=>x.achados.some(a=>a.nivel==='r')).length,na=linhas.filter(x=>!x.achados.some(a=>a.nivel==='r')&&x.achados.length).length;
  const corrigido={};for(const c of['t','d','s','f'])corrigido[c]=linhas.filter(x=>x.campo===c&&x.nova).map(x=>x.nova);
  return{linhas,url:urlA,politicas,nr,na,total:linhas.length,corrigido,idioma:idi};
}

// texto pra copiar: o anúncio corrigido por campo
export function textoCorrigido(R){
  const bl=(c,rot)=>R.corrigido[c].length?[rot+':',...R.corrigido[c],'']:[];
  return[...bl('t','Títulos'),...bl('d','Descrições'),...bl('s','Sitelinks'),...bl('f','Frases de destaque')].join('\n').trim();
}
