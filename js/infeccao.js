// Site infectado: o afiliado cola o código da página (Ctrl+U ou o arquivo do gerenciador da Hostinger) e, se tiver,
// o .htaccess. O ZenSpy aponta o trecho que costuma ser invasão (script embaralhado, script de endereço estranho,
// quadro escondido, desvio de quem vem do Google, minerador, código que copia cartão, link de cassino ou remédio,
// PHP escondido, regra do .htaccess que manda o visitante pra outro site) com a linha, e devolve o arquivo sem esses
// trechos. Tudo roda no navegador: nada do que ele cola sai daqui. É uma régua de cautela, não um antivírus.
// Fontes: support.google.com/adspolicy/answer/15938376 (Compromised sites) e /15938073 (Unwanted software).

const MAX=3e6;

// endereços comuns em página de afiliado: script daqui não entra como suspeito
const CONHECIDOS=/(?:^|\.)(?:google|googleapis|gstatic|googletagmanager|googleadservices|googlesyndication|doubleclick|google-analytics|youtube|youtube-nocookie|ytimg|vimeo|vimeocdn|wistia|wistia\.net|cloudflare|cloudflareinsights|jsdelivr|unpkg|jquery|bootstrapcdn|fontawesome|typekit|fonts|facebook|fbcdn|tiktok|clarity|hotjar|cdnjs|vturb|converteai|scripts\.converteai|clickbank|digistore24|buygoods|maxweb|hostinger|hostingersite|zenspy|wp|wordpress|gravatar|stripe|paypal|shopify|shopifycdn|cookiebot|onetrust|cookielaw|termly|elfsight|sentry-cdn|segment|mixpanel|bing|redtrack|voluum|binom|keitaro|everflow|tiktokcdn|pinterest|pinimg|twitter|twimg|licdn|linkedin|cdn\.ampproject|ampproject|cloudfront|amazonaws|jsdelivr\.net|polyfill-fastly|recaptcha|hcaptcha|trustpilot|calendly|intercom|crisp|tawk|zendesk|hubspot|hs-scripts|klaviyo|mailchimp|convertkit|activecampaign|optinmonster|wpengine|wpcdn|jetpack|wpcomstaging)\.[a-z.]+$/i;
// fim de endereço muito usado em invasão e quase nunca em presell
const TLD_RUIM=/\.(?:top|xyz|click|icu|cyou|rest|buzz|monster|bond|sbs|cfd|tk|ml|ga|cf|gq|pw|su|work|loan|zip|mov|quest|beauty|hair|skin|autos|boats)$/i;
const SPAM=/\b(?:casino|cassino|slot ?gacor|judi|togel|poker online|bet365|betting|apostas?|viagra|cialis|levitra|kamagra|porn|xxx|escort|payday loan|replica watches|essay writing|hack(?:ed)? by|hacked)\b/i;
const MINER=/coinhive|cryptonight|coinimp|webminer|crypto-?loot|minero\.cc|coin-?hive|monerominer|jsecoin/i;

const host=u=>{try{return new URL(u,'https://pagina.local/').hostname.toLowerCase()}catch{return''}};
const linhaDe=(src,i)=>src.slice(0,i).split('\n').length;
const curto=(t,n=160)=>{t=String(t).replace(/\s+/g,' ').trim();return t.length>n?t.slice(0,n-1)+'…':t};
const doMesmo=(h,dom)=>!!dom&&(h===dom||h.endsWith('.'+dom));
const limpaDom=d=>String(d||'').trim().toLowerCase().replace(/^https?:\/\//,'').replace(/^www\./,'').replace(/[\/?#].*$/,'');

function obfuscado(js){
  return /\beval\s*\(\s*(?:atob|unescape|decodeURIComponent|String\.fromCharCode|function\s*\(\s*p\s*,\s*a\s*,\s*c\s*,\s*k\s*,\s*e)/i.test(js)
    ||/document\.write\s*\(\s*(?:unescape|atob|decodeURIComponent|String\.fromCharCode)/i.test(js)
    ||(js.match(/\\x[0-9a-f]{2}/gi)||[]).length>=40
    ||/String\.fromCharCode\s*\((?:\s*\d+\s*,){20,}/.test(js)
    ||/['"`][A-Za-z0-9+/]{400,}={0,2}['"`]/.test(js)
    ||/\bnew\s+Function\s*\(\s*(?:atob|unescape)/i.test(js);
}
const desvio=js=>/document\.referrer[\s\S]{0,400}(?:google|bing|yahoo|duckduckgo|yandex)[\s\S]{0,400}(?:location|window\.open)|(?:google|bing|yahoo)[\s\S]{0,200}document\.referrer[\s\S]{0,400}location/i.test(js);
const desvioCel=js=>/(?:navigator\.userAgent[\s\S]{0,300}(?:android|iphone|mobile|ipad)|(?:android|iphone|mobile|ipad)[\s\S]{0,300}navigator\.userAgent)[\s\S]{0,300}location(?:\.href)?\s*(?:=|\.replace)/i.test(js);
const skimmer=js=>/(?:cc_?num|card_?number|cardnumber|cc-number|\bcvv\b|\bcvc\b|cc_?exp)[\s\S]{0,600}(?:XMLHttpRequest|fetch\s*\(|sendBeacon|new\s+Image\s*\(|\.src\s*=)/i.test(js);

// o que vem antes do <html> ou depois do </html> não faz parte da página: invasão costuma colar ali
function foraDaPagina(src,ini,fim){
  const a=src.search(/<html\b|<!doctype/i),z=src.toLowerCase().lastIndexOf('</html>');
  return(a>=0&&fim<=a)||(z>=0&&ini>=z+7);
}

export function acharInfeccao(entrada,{dominio=''}={}){
  const src=String(entrada||'');
  if(!src.trim())return null;
  if(src.length>MAX)return{erro:'Esse código passa de 3 MB. Cola só o HTML da página ou o .htaccess.'};
  const dom=limpaDom(dominio);
  const A=[];
  const add=(o)=>A.push({...o,linha:linhaDe(src,o.ini),trecho:curto(src.slice(o.ini,o.fim))});
  const ehHt=/^\s*(?:#|RewriteEngine|RewriteCond|RewriteRule|<IfModule|Options|ErrorDocument|Redirect|php_value|AddHandler|SetHandler)/im.test(src)&&!/<(?:html|body|head|div|script)\b/i.test(src);

  if(ehHt){
    // .htaccess: bloco de RewriteCond seguido do RewriteRule que manda pra outro site, quando a condição olha de onde vem a pessoa ou o aparelho
    const rx=/((?:^[ \t]*RewriteCond[^\n]*\n)+)^[ \t]*RewriteRule[^\n]*?(https?:\/\/[^\s\]]+)[^\n]*(?:\n|$)/gim;let m;
    while((m=rx.exec(src))){
      const h=host(m[2]);if(doMesmo(h,dom))continue;
      const cond=m[1];
      const quem=/HTTP_REFERER[^\n]*(?:google|bing|yahoo|duckduckgo|yandex)/i.test(cond)?'quem vem do Google ou de outro buscador'
        :/HTTP_USER_AGENT[^\n]*(?:android|iphone|mobile|ipad|blackberry|opera m)/i.test(cond)?'quem abre no celular'
        :/HTTP_USER_AGENT[^\n]*(?:googlebot|bot|crawl|spider)/i.test(cond)?'o robô do Google':'';
      if(!quem)continue;
      add({id:'ht'+m.index,nivel:'r',ini:m.index,fim:m.index+m[0].length,rem:true,titulo:`Regra que manda ${quem} pra ${h||'outro site'}`,
        motivo:'É o desvio mais comum de site invadido: quem chega pelo anúncio cai em outra página, e o dono do site nem vê, porque abre direto. O Google reprova o anúncio por site comprometido.'});
    }
    const er=/^[ \t]*ErrorDocument\s+\d{3}\s+(https?:\/\/\S+)[^\n]*(?:\n|$)/gim;
    while((m=er.exec(src))){const h=host(m[1]);if(doMesmo(h,dom))continue;
      add({id:'he'+m.index,nivel:'a',ini:m.index,fim:m.index+m[0].length,rem:true,titulo:`Página de erro que leva pra ${h}`,motivo:'Toda página que não existe no teu site manda o visitante pra outro domínio. Se não foi você que pôs, é invasão.'})}
    const ph=/^[ \t]*(?:AddHandler|SetHandler|AddType)[^\n]*(?:\.jpg|\.png|\.gif|\.ico|\.txt)[^\n]*(?:\n|$)/gim;
    while((m=ph.exec(src)))add({id:'hp'+m.index,nivel:'r',ini:m.index,fim:m.index+m[0].length,rem:true,titulo:'Imagem rodando como programa',motivo:'A regra faz arquivo de imagem ou de texto rodar como PHP: é o jeito de esconder uma porta de entrada no site.'});
    return{achados:ordena(A),htaccess:true,html:false};
  }

  // PHP colado do gerenciador de arquivos
  let m;const php=/<\?php[\s\S]*?(?:\?>|$)/gi;
  while((m=php.exec(src))){
    const c=m[0];
    if(/\b(?:eval|assert|create_function)\s*\(\s*(?:base64_decode|gzinflate|gzuncompress|str_rot13|stripslashes|\$_(?:POST|GET|REQUEST|COOKIE))|preg_replace\s*\(\s*['"].*\/e['"]|\$_(?:POST|GET|REQUEST|COOKIE)\s*\[[^\]]+\]\s*\(/i.test(c))
      add({id:'p'+m.index,nivel:'r',ini:m.index,fim:m.index+c.length,rem:true,titulo:'Código PHP escondido',motivo:'O trecho decodifica e roda um código escondido (eval com base64, gzinflate ou o que vier no endereço). É a porta de entrada típica de site invadido: quem pôs pode mudar a página quando quiser.'});
    if(php.lastIndex===m.index)php.lastIndex++;
  }

  // scripts
  const sc=/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;
  while((m=sc.exec(src))){
    const ini=m.index,fim=ini+m[0].length,attrs=m[1]||'',js=m[2]||'';
    const s=(attrs.match(/\bsrc\s*=\s*["']?([^"'\s>]+)/i)||[])[1]||'';
    const h=s?host(s):'';
    const fora=foraDaPagina(src,ini,fim);
    if(MINER.test(s+' '+js)){add({id:'m'+ini,nivel:'r',ini,fim,rem:true,titulo:'Minerador de moeda digital',motivo:'O script usa o aparelho de quem visita pra minerar moeda digital. O Google trata como software indesejado e reprova o anúncio.'});continue}
    if(skimmer(js)){add({id:'k'+ini,nivel:'r',ini,fim,rem:true,titulo:'Código que copia dado de cartão',motivo:'O script lê campo de cartão (número, CVV, validade) e manda pra fora. É o exemplo que o Google dá de site comprometido.'});continue}
    if(desvio(js)){add({id:'d'+ini,nivel:'r',ini,fim,rem:true,titulo:'Desvio de quem vem do Google',motivo:'O script olha se a pessoa veio do Google ou de outro buscador e manda ela pra outro site. Quem abre o site direto não vê nada, por isso o dono demora a notar.'});continue}
    if(desvioCel(js)&&!/addEventListener\s*\(\s*['"]click|onclick/i.test(js)){add({id:'c'+ini,nivel:'r',ini,fim,rem:true,titulo:'Desvio de quem abre no celular',motivo:'O script olha se é celular e manda a pessoa pra outro endereço. Quase todo clique de pesquisa vem do celular.'});continue}
    if(js&&obfuscado(js)){add({id:'o'+ini,nivel:'r',ini,fim,rem:true,titulo:fora?'Código embaralhado fora da página':'Código embaralhado',motivo:'Script escondido (eval com atob, letras em código, base64 enorme). Invasão quase sempre chega assim, e o revisor do Google trata como tentativa de esconder o que a página faz.'});continue}
    if(h&&!doMesmo(h,dom)&&h!=='pagina.local'&&!CONHECIDOS.test(h)){
      const ip=/^\d{1,3}(?:\.\d{1,3}){3}$/.test(h),ruim=ip||TLD_RUIM.test(h)||/\d{4,}/.test(h.split('.')[0]||'');
      add({id:'s'+ini,nivel:ruim||fora?'r':'a',ini,fim,rem:true,titulo:`${ruim?'Script de endereço suspeito':'Script de outro site'}: ${h}`,
        motivo:ruim?'O script vem de um endereço com cara de invasão (número no lugar do nome ou um fim muito usado em ataque). Se não foi você que pôs, tira.'
          :fora?'O script está fora do código da página (antes do <html> ou depois do </html>), onde invasão costuma colar.'
          :'O ZenSpy não reconhece esse endereço. Se foi você que pôs (rastreio, chat, vídeo), pode deixar. Se não sabe o que é, tira.'});
      continue;
    }
    if(fora&&(js.trim()||s))add({id:'f'+ini,nivel:'r',ini,fim,rem:true,titulo:'Script fora da página',motivo:'Tem script antes do <html> ou depois do </html>. Ninguém põe código ali de propósito: é onde invasão costuma colar.'});
  }

  // quadro escondido
  const fr=/<iframe\b([^>]*)>(?:[\s\S]*?<\/iframe\s*>)?/gi;
  while((m=fr.exec(src))){
    const a=m[1]||'',s=(a.match(/\bsrc\s*=\s*["']?([^"'\s>]+)/i)||[])[1]||'',h=host(s);
    if(!s||doMesmo(h,dom)||/youtube|vimeo|wistia|vturb|converteai|google\.com\/maps|googletagmanager/i.test(h))continue;
    const esc=/\b(?:width|height)\s*=\s*["']?[01](?:px)?["'\s>]|(?:width|height)\s*:\s*[01](?:px)?\b|display\s*:\s*none|visibility\s*:\s*hidden|(?:left|top)\s*:\s*-\d{3,}/i.test(a);
    if(esc)add({id:'i'+m.index,nivel:'r',ini:m.index,fim:m.index+m[0].length,rem:true,titulo:`Quadro escondido de ${h}`,motivo:'Um quadro invisível carrega outro site dentro da tua página sem a pessoa ver. É um jeito clássico de instalar coisa no aparelho de quem visita.'});
  }

  // link de cassino, remédio ou "hacked by"
  const ln=/<a\b[^>]*href\s*=\s*["']?([^"'\s>]+)[^>]*>([\s\S]*?)<\/a\s*>/gi;
  while((m=ln.exec(src))){
    const h=host(m[1]);if(doMesmo(h,dom))continue;
    const txt=(m[2]||'').replace(/<[^>]+>/g,' ');
    if(SPAM.test(txt)||SPAM.test(m[1].replace(/[-_/.]/g,' ')))add({id:'l'+m.index,nivel:'r',ini:m.index,fim:m.index+m[0].length,rem:true,titulo:`Link de spam pra ${h||'outro site'}`,motivo:'Link de cassino, aposta, remédio ou "hacked by" numa página de review de suplemento é sinal de invasão: quem invade vende link escondido no teu site.'});
  }
  const hb=/hacked\s+by\b[^<\n]{0,60}/i.exec(src.replace(/<a\b[\s\S]*?<\/a\s*>/gi,m=>' '.repeat(m.length)));
  if(hb)add({id:'h'+hb.index,nivel:'r',ini:hb.index,fim:hb.index+hb[0].length,rem:false,titulo:'Assinatura de invasor ("hacked by")',motivo:'A página traz a assinatura de quem invadiu. Troca as senhas antes de qualquer coisa.'});

  // redirecionamento automático pra outro domínio (meta refresh)
  const mr=/<meta\b[^>]*http-equiv\s*=\s*["']?refresh[^>]*>/gi;
  while((m=mr.exec(src))){const u=(m[0].match(/url\s*=\s*([^"'>\s;]+)/i)||[])[1]||'',h=host(u);
    if(!u||doMesmo(h,dom))continue;
    add({id:'r'+m.index,nivel:dom?'r':'a',ini:m.index,fim:m.index+m[0].length,rem:true,titulo:`Redirecionamento automático pra ${h}`,motivo:dom?'A página manda o visitante sozinha pra outro domínio. Se não foi você que pôs, é invasão; se foi, é motivo de reprovação do mesmo jeito.':'A página manda o visitante sozinha pra outro endereço. Se não foi você que pôs, é invasão.'})}

  return{achados:ordena(A),htaccess:false,html:/<(?:html|body|head|div|script|p)\b/i.test(src)};
}
const ordena=A=>A.sort((x,y)=>(x.nivel==='r'?0:1)-(y.nivel==='r'?0:1)||x.ini-y.ini);

// o arquivo como ele colou, sem os trechos marcados (ids); o resto fica igual, letra por letra
export function limparCodigo(entrada,achados,ids=null){
  const src=String(entrada||'');
  const T=(achados||[]).filter(a=>a.rem&&(!ids||ids.includes(a.id))).sort((a,b)=>b.ini-a.ini);
  let out=src,ate=Infinity;
  for(const a of T){if(a.fim>ate)continue;out=out.slice(0,a.ini)+out.slice(a.fim);ate=a.ini}
  return out;
}
