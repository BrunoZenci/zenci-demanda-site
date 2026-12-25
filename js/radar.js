// Radar de política da presell: o afiliado cola o código da página (Ctrl+U, copiar tudo) ou escolhe o
// arquivo .html, e o ZenSpy passa a página inteira pela régua do Google Ads pra saúde: frases que
// costumam reprovar (as mesmas do checador), e o que só a página mostra (redirecionamento automático,
// pop-up de saída, contador falso, iframe da página do produtor, script que esconde a página do robô do
// Google, antes e depois, selo da FDA, pouco texto, falta de aviso de afiliado, de política de
// privacidade e de contato).
// Tudo roda no navegador: o código é lido com DOMParser, que não executa script nem carrega imagem,
// e nada sai daqui. É uma régua de cautela, não a palavra do Google.
import {acharInfeccao} from './infeccao.js?v=1';
import {$,esc,fmt} from './util.js';
import {R} from './checador.js?v=5';

const MAX=3e6; // 3 MB de HTML é muito mais que uma presell
const BLOCO='p,h1,h2,h3,h4,h5,h6,li,td,th,blockquote,figcaption,button,a,label,summary,dt,dd,div,section,article,header,footer,main,aside,form,body';
// aviso de suplemento ("not intended to diagnose, treat, cure…") cita "cure" e não é promessa
// também nas línguas da página de review do ZenSpy: espanhol, alemão, francês, italiano, holandês, sueco, dinamarquês e norueguês
const AVISO_SAUDE=/not (?:been )?(?:intended|meant) to (?:diagnose|treat|cure|prevent)|ha(?:s|ve) not been evaluated by the (?:fda|food and drug)|n[aã]o (?:se destina|substitui|foi avaliad|foram avaliad)|consult (?:your|a) (?:doctor|physician|healthcare)|consulte (?:o |a )?seu m[eé]dico|no est[aá] destinad[oa] a|no (?:han|ha) sido evaluad|consulte a su m[eé]dico|nicht dazu bestimmt|nicht von der .{0,60}gepr[uü]ft|fragen sie (?:vorher )?ihre[nm]? arzt|n['’]est pas destin[eé]|n['’]ont pas [eé]t[eé] [eé]valu|consultez votre m[eé]decin|non [eè] destinat[oa]|non sono state valutat|consulta(?:re)? il (?:tuo |proprio )?medico|niet bedoeld om|niet beoordeeld door|raadpleeg uw arts|inte avsedd att|inte utvärderats|rådgör med din läkare|ikke beregnet til|ikke vurderet|tal med din læge|ikke ment å|ikke vurdert|snakk med legen/i;
const DIVULGA=/\b(affiliate|commission|compensat(?:ed|ion)|we (?:may )?earn|paid (?:link|partnership)|advertorial|sponsored|this is an advertisement|afiliad[oa]|comiss[aã]o|publicidade|comisi[oó]n|publicidad|provision|werbung|commissione|publicit[eé]|pubblicit[aà]|commissie|provisjon|reclame|advertentiemelding|affiliatemelding|reklam|reklame|reklameinformasjon|reklameoplysning|reklaminformation)(?![a-zà-úæøåäö])/i;

const corta=(t,n=150)=>t.length>n?t.slice(0,n-1).trimEnd()+'…':t;
const oculto=el=>{for(let e=el;e&&e.nodeType===1;e=e.parentElement){
  if(e.hasAttribute('hidden')||e.getAttribute('aria-hidden')==='true')return true;
  if(/(?:display\s*:\s*none|visibility\s*:\s*hidden|font-size\s*:\s*0)/i.test(e.getAttribute('style')||''))return true}
  return false};

// texto visível da página em frases, mais o que o robô do Google lê (título, descrição, alt das imagens)
function textos(doc){
  const por=new Map();let escondidas=0;
  const w=doc.createTreeWalker(doc.body||doc.documentElement,4);
  for(let n=w.nextNode();n;n=w.nextNode()){
    const t=n.nodeValue.replace(/\s+/g,' ').trim();if(!t)continue;
    const pai=n.parentElement;if(!pai||pai.closest('script,style,noscript,template,svg'))continue;
    if(oculto(pai)){escondidas+=t.split(' ').length;continue}
    const b=pai.closest(BLOCO)||pai;por.set(b,(por.get(b)||'')+' '+t);
  }
  const blocos=[...por.values()].map(t=>t.replace(/\s+/g,' ').trim()).filter(Boolean);
  const frases=[];
  for(const b of blocos)for(const f of b.split(/(?<=[.!?])\s+(?=[A-Z0-9"“(])/))if(f.trim())frases.push(f.trim());
  const extra=[doc.title,(doc.querySelector('meta[name=description]')||{}).content,...[...doc.querySelectorAll('img[alt]')].map(i=>i.alt)]
    .map(t=>String(t||'').replace(/\s+/g,' ').trim()).filter(Boolean);
  const palavras=blocos.join(' ').split(/\s+/).filter(x=>/[A-Za-zÀ-ú]{2,}/.test(x)).length;
  return{frases:[...frases,...extra],palavras,escondidas,corpo:blocos.join(' \n')};
}

const p=(nivel,titulo,motivo,troca='')=>({nivel,titulo,motivo,troca});

export function radar(entrada,nome=''){
  const src=String(entrada||'');
  if(!src.trim())return null;
  if(src.length>MAX)return{erro:'Esse código passa de 3 MB. Cola só o HTML da presell, sem imagens embutidas.'};
  const ehHtml=/<(?:html|body|head|p|div|h1|h2|script|a|img|section)\b/i.test(src);
  const doc=new DOMParser().parseFromString(ehHtml?src:`<body>${src.split(/\r?\n/).map(l=>`<p>${esc(l)}</p>`).join('')}</body>`,'text/html');
  const scripts=ehHtml?[...doc.querySelectorAll('script')].map(s=>s.textContent||'').join('\n'):'';
  const srcs=ehHtml?[...doc.querySelectorAll('script[src]')].map(s=>s.getAttribute('src')||'').join(' '):'';
  const handlers=ehHtml?[...doc.querySelectorAll('*')].flatMap(e=>[...e.attributes].filter(a=>/^on/i.test(a.name)).map(a=>a.name+'='+a.value)).join('\n'):'';
  const js=scripts+'\n'+handlers;
  const T=textos(doc);
  const tudo=T.corpo+' '+T.frases.join(' ');
  const A=[],ok=[];

  // 1. frases: a mesma régua do checador, agrupada por motivo
  const grupos=new Map();
  for(const f of T.frases){
    if(AVISO_SAUDE.test(f))continue;
    for(const[nv,rx,motivo,troca]of R){
      if(/Telefone/.test(motivo))continue; // telefone na página é permitido; o checador olha o anúncio
      const m=rx.exec(f);if(!m)continue;
      const g=grupos.get(motivo)||{nivel:nv,motivo,troca,termos:new Set(),ex:[],n:0};
      g.n++;g.termos.add(m[0].trim().toLowerCase());if(g.ex.length<2)g.ex.push(corta(f));grupos.set(motivo,g);
    }
  }
  for(const g of grupos.values())A.push({nivel:g.nivel,titulo:`“${[...g.termos].slice(0,3).join('”, “')}” ${g.n>1?`em ${g.n} frases`:'em 1 frase'}`,motivo:g.motivo,troca:g.troca,ex:g.ex});

  if(ehHtml){
    // 2. o que só o código mostra
    const meta=[...doc.querySelectorAll('meta[http-equiv]')].some(m=>/refresh/i.test(m.getAttribute('http-equiv'))&&/url\s*=/i.test(m.getAttribute('content')||''));
    const jsRedir=/setTimeout\s*\([^)]*?(?:location(?:\.href)?\s*=|location\.(?:replace|assign)\s*\()/is.test(js)||/(?:window\.|document\.|top\.)?location(?:\.href)?\s*=\s*['"`]https?:/i.test(scripts)&&!/addEventListener\s*\(\s*['"]click|onclick/i.test(js);
    if(meta||jsRedir)A.push(p('r','Redirecionamento automático',`A página manda o visitante pra outro endereço sozinha${meta?' (meta refresh)':' (script)'}. O Google trata como página ponte ou destino que não confere com o anúncio, e é um dos motivos mais comuns de reprovação e de suspensão por contornar sistemas.`,'Deixa a pessoa ler a página e clicar no botão pra ir à oferta.'));
    else ok.push('Sem redirecionamento automático');

    if(/navigator\.userAgent[\s\S]{0,200}(?:bot|google|crawl|spider|lighthouse|headless)|(?:googlebot|adsbot)[\s\S]{0,200}(?:location|display|innerHTML|document\.write)/i.test(js))
      A.push(p('r','Página diferente pro robô do Google','Tem script que olha se quem visita é robô (Googlebot, AdsBot) e muda a página. Isso é cloaking: o Google suspende a conta sem aviso e sem volta.','Mostra a mesma página pra todo mundo.'));
    if(/eval\s*\(\s*(?:atob|unescape|decodeURIComponent|function\s*\(p,a,c,k,e)|document\.write\s*\(\s*(?:unescape|atob)/i.test(js))
      A.push(p('r','Código embaralhado','Script escondido com eval/atob ou document.write(unescape). O revisor do Google vê como tentativa de esconder o que a página faz.','Tira o script ou usa a versão legível dele.'));

    // sinais de site invadido (js/infeccao.js): o que não é embaralhado, que já tem linha própria acima
    const inv=acharInfeccao(src);
    if(inv&&!inv.erro)for(const x of inv.achados.filter(x=>x.nivel==='r'&&!/embaralhado/i.test(x.titulo)).slice(0,4))
      A.push(p('r','Sinal de site invadido: '+x.titulo,x.motivo,'Abre o Socorro em "Site infectado ou invadido": ele aponta a linha e devolve a página sem o trecho.'));
    if(/\bbeforeunload\b|onbeforeunload/i.test(js))
      A.push(p('r','Trava pra sair da página','A página pede confirmação quando a pessoa tenta fechar ou voltar. O Google não aceita destino que atrapalha a saída.','Tira o evento beforeunload.'));
    else if(/mouse(?:leave|out)[\s\S]{0,300}clientY|exit[-_ ]?intent|history\.pushState[\s\S]{0,200}popstate|popstate[\s\S]{0,200}history\.pushState/i.test(js+' '+srcs))
      A.push(p('a','Pop-up de saída ou botão voltar sequestrado','Tem script de pop-up quando o mouse sai da página ou que mexe no botão voltar. O Google reprova destino que atrapalha a navegação, e o botão voltar sequestrado costuma derrubar o anúncio.','Se usar pop-up, que feche fácil e não apareça ao voltar.'));
    else ok.push('Sem trava ou pop-up de saída');

    const contador=[...doc.querySelectorAll('[id],[class]')].some(e=>/count-?down|timer|cronometro|contador/i.test((e.id||'')+' '+(e.getAttribute('class')||'')))
      ||/setInterval[\s\S]{0,400}(?:minutes?|seconds?|getMinutes|getSeconds|countdown)/i.test(js);
    if(contador)A.push(p('a','Contador regressivo','Tem cara de cronômetro de oferta. Se ele zera e volta, ou se a promoção não acaba de verdade na página do produtor, o Google trata como urgência falsa.','Só use com a data real da promoção, ou tira.'));

    const ifr=[...doc.querySelectorAll('iframe')].find(f=>!/youtube|vimeo|wistia|vturb|converteai|player|google\.com\/maps/i.test(f.getAttribute('src')||'')&&(/100(?:%|vh|vw)/.test((f.getAttribute('width')||'')+(f.getAttribute('height')||'')+(f.getAttribute('style')||''))));
    if([...doc.querySelectorAll('iframe')].some(f=>/youtube(?:-nocookie)?\.com\/embed\/|player\.vimeo\.com/i.test(f.getAttribute('src')||'')))
      A.push(p('a','Vídeo na página','O radar lê o texto da página, não o que é falado no vídeo. Se o vídeo promete cura, mostra antes e depois ou garante resultado, o Google reprova a página do mesmo jeito.','Assiste o vídeo inteiro antes de publicar e troca se tiver promessa.'));
    if(ifr)A.push(p('r','Página do produtor dentro de um iframe','A presell mostra outra página inteira num iframe. Pro Google isso é página ponte sem conteúdo próprio.','Escreve a review na tua página e deixa o link pra oferta.'));

    const imgs=[...doc.querySelectorAll('img')].map(i=>((i.getAttribute('src')||'')+' '+(i.getAttribute('alt')||'')+' '+(i.getAttribute('title')||'')).toLowerCase());
    if(imgs.some(s=>/before[-_ ]?(?:and[-_ ]?|&[-_ ]?|n[-_ ]?)?after|antes[-_ ]?(?:e[-_ ]?)?depois|transformation/.test(s)))
      A.push(p('r','Foto de antes e depois','Antes e depois em produto de saúde e emagrecimento é resultado irreal pras regras do Google, e reprova anúncio.','Usa foto do produto, do rótulo ou dos ingredientes.'));
    if(imgs.some(s=>/\bfda\b|as[-_ ]?seen[-_ ]?on|cnn|fox[-_ ]?news|\bnbc\b|\babc\b|forbes|gmp[-_ ]?certified|clinically/.test(s)))
      A.push(p('a','Selo ou logo de mídia na imagem','Imagem com FDA, "as seen on" ou logo de TV e jornal. Se o produto não tem esse aval de verdade, o Google trata como deturpação.','Mostra só selo que você consegue provar.'));

    if(T.escondidas>=60)A.push(p('a','Texto escondido','Tem '+fmt(T.escondidas)+' palavras em blocos ocultos (display:none, hidden). Texto que o visitante não vê e o robô lê é tratado como tentativa de enganar o revisor.','Tira o texto escondido ou deixa visível.'));

    if(!doc.querySelector('meta[name=viewport]'))A.push(p('a','Sem ajuste pro celular','Falta a tag viewport. A maior parte do clique de pesquisa vem do celular, e página que abre minúscula pesa na qualidade e no CPC.','<meta name="viewport" content="width=device-width, initial-scale=1">'));

    const links=[...doc.querySelectorAll('a[href]')].map(a=>((a.getAttribute('href')||'')+' '+(a.textContent||'')).toLowerCase());
    const temLink=re=>links.some(l=>re.test(l));
    if(temLink(/privacy|privacidade|privacidad/))ok.push('Política de privacidade');
    else A.push(p('a','Sem link pra política de privacidade','Página que pede clique e não diz como trata dado costuma cair em deturpação por falta de transparência, ainda mais em saúde.','Põe no rodapé o link da Privacy Policy.'));
    if(temLink(/contact|contato|mailto:|about|sobre/))ok.push('Contato ou "sobre"');
    else A.push(p('a','Sem contato nem "sobre"','O Google quer saber quem está por trás da página. Sem contato ou "about", a página parece anônima.','Põe no rodapé um Contact ou About Us.'));
    if(!temLink(/terms|termos|disclaimer/))A.push(p('a','Sem termos de uso','Não reprova sozinho, mas é o trio que o revisor procura com privacidade e contato.','Põe no rodapé os Terms of Use.'));
    else ok.push('Termos de uso');
  }

  // 3. o que vale pra texto e pra HTML
  if(DIVULGA.test(tudo))ok.push('Aviso de afiliado ou publicidade');
  else A.push(p('a','Sem aviso de afiliado','A página não diz que ganha comissão. A FTC exige o aviso nos EUA, e o Google cobra que fique claro quem vende o produto.','Ex.: "We may earn a commission if you buy through our links."'));
  if(AVISO_SAUDE.test(tudo))ok.push('Aviso de saúde (FDA ou consulte o médico)');
  else A.push(p('a','Sem aviso de saúde','Suplemento sem "These statements have not been evaluated by the FDA…" ou "consult your doctor" fica mais exposto na revisão de saúde.','Põe o aviso padrão de suplemento no rodapé.'));

  if(T.palavras<150)A.push(p('r','Pouco texto próprio',`A página tem só ${fmt(T.palavras)} palavras. Pro Google, presell curta que só empurra pra oferta é página ponte, e reprova por conteúdo insuficiente.`,'Escreve uma review de verdade: o que é, ingredientes, prós e contras, preço, garantia.'));
  else if(T.palavras<400)A.push(p('a','Texto curto',`${fmt(T.palavras)} palavras. Passa, mas página com mais conteúdo próprio sofre menos com página ponte e ganha nota de qualidade.`,'Mira em 600 palavras ou mais.'));
  else ok.push(`${fmt(T.palavras)} palavras de conteúdo`);

  const nm=String(nome||'').trim();
  if(nm){
    const puro=nm.toLowerCase().replace(/[^a-z0-9 ]+/g,' ').trim();
    if(puro&&!tudo.toLowerCase().replace(/[^a-z0-9 ]+/g,' ').includes(puro))A.push(p('a',`O nome ${nm} não aparece`,'Os anúncios do kit usam o nome do produto. Se a página não fala dele, o Google pode ver o destino como irrelevante pro anúncio, e a qualidade cai.','Usa o nome no título e no primeiro parágrafo.'));
    else ok.push(`Fala de ${nm}`);
  }

  const ord={r:0,a:1};A.sort((x,y)=>ord[x.nivel]-ord[y.nivel]);
  return{achados:A,ok,html:ehHtml,palavras:T.palavras};
}

export function htmlRadar(res){
  if(!res)return'';
  if(res.erro)return`<p class="chk a">${esc(res.erro)}</p>`;
  const r=res.achados.filter(a=>a.nivel==='r').length,a=res.achados.length-r;
  const top=r?`<p class="chk r"><b>${r} ${r===1?'ponto costuma':'pontos costumam'} reprovar ou pôr a conta em risco.</b> Ajusta antes de subir o anúncio.${a?` E ${a} pra revisar.`:''}</p>`
    :a?`<p class="chk a"><b>Nada que costuma reprovar.</b> ${a} ${a===1?'ponto pede':'pontos pedem'} uma revisada.</p>`
    :`<p class="chk ok"><b>Página limpa pela régua do ZenSpy.</b> O Google ainda revisa a página e o anúncio.</p>`;
  const aviso=res.html?'':`<p class="cnote">Você colou texto, não o código. Pra checar redirecionamento, pop-up, contador e rodapé, cola o código da página (Ctrl+U, copiar tudo) ou escolhe o arquivo .html.</p>`;
  return top+aviso+(res.achados.length?`<ul class="chkl">${res.achados.map(x=>`<li class="${x.nivel}"><span class="chkt">${x.nivel==='r'?'⛔':'⚠️'} ${esc(x.titulo)}</span><p>${esc(x.motivo)} <i>${esc(x.troca)}</i></p>${(x.ex||[]).map(e=>`<small>“${esc(e)}”</small>`).join('')}</li>`).join('')}</ul>`:'')
    +(res.ok.length?`<p class="radok">✓ ${res.ok.map(esc).join(' · ')}</p>`:'');
}

const EXEMPLO=n=>`<!doctype html><html><head><title>${n} Official Site - Lose 30 lbs in 30 Days</title>
<meta http-equiv="refresh" content="25;url=https://produtor.example/checkout"></head><body>
<h1>${n}: The Miracle Formula Doctors Recommend!</h1>
<div class="countdown" id="timer">Offer ends in 09:59</div>
<p>${n} cures diabetes naturally and has no side effects. Results guaranteed for everyone.</p>
<img src="before-after-${n.toLowerCase().replace(/\W+/g,'-')}.jpg" alt="before and after"><img src="fda-approved.png" alt="FDA approved">
<a href="https://produtor.example/checkout">Buy now</a>
<script>document.addEventListener('mouseout',e=>{if(e.clientY<0)document.getElementById('pop').style.display='block'})</script>
</body></html>`;

// liga a caixa do kit: botão checar, arquivo .html e exemplo
export function ligarRadar(nome){
  const t=$('kRadT'),out=$('kRadR');if(!t||!out)return;
  const rodar=()=>{out.innerHTML=htmlRadar(radar(t.value,nome))};
  const b=$('kRad');if(b)b.onclick=rodar;
  const ex=$('kRadEx');if(ex)ex.onclick=()=>{t.value=EXEMPLO(nome||'Produto');rodar()};
  const f=$('kRadF');
  if(f)f.onchange=()=>{const a=f.files&&f.files[0];if(!a)return;
    if(a.size>MAX){out.innerHTML=htmlRadar({erro:'Esse arquivo passa de 3 MB. Escolhe só o .html da presell.'});return}
    const rd=new FileReader();rd.onload=()=>{t.value=String(rd.result||'');rodar()};rd.readAsText(a)};
}

export function caixaRadar(n){
  if(!document.getElementById('radcss')){const s=document.createElement('style');s.id='radcss';
    s.textContent='.kbox p.radok{margin-top:10px;font-size:13px;color:var(--teal)}html[data-tema=claro] .kbox p.radok{color:#0b7d72}.kbox .radf{display:inline-flex;align-items:center;gap:6px;cursor:pointer}.kbox .radf input{position:absolute;width:1px;height:1px;opacity:0}.kbox .radf:focus-within{outline:2px solid var(--teal);outline-offset:2px}.chkl li small{margin-top:4px;font-style:italic}';
    document.head.appendChild(s)}
  return`<div class="kbox"><h4>Radar de política da presell</h4><p>Cola o código da tua presell (abre a página, Ctrl+U, copia tudo) ou escolhe o arquivo .html. O ZenSpy lê a página inteira como o revisor do Google: frases de saúde que reprovam, redirecionamento, pop-up de saída, contador, antes e depois, texto escondido, aviso de afiliado e rodapé. Nada sai do teu navegador, e nenhum script da página roda.</p>
   <label class="kurl"><span class="sr">Código ou texto da presell</span><textarea id="kRadT" rows="5" spellcheck="false" placeholder="&lt;!doctype html&gt;&#10;&lt;html&gt;…"></textarea></label>
   <p class="kcsv"><button type="button" class="kbtn" id="kRad">passar no radar</button> <label class="kbtn radf">escolher .html<input type="file" id="kRadF" accept=".html,.htm,text/html,text/plain"></label> <button type="button" class="kbtn" id="kRadEx">ver um exemplo</button></p>
   <div id="kRadR" aria-live="polite"></div>
   <p class="cnote">É uma régua de cautela, não a palavra do Google. Uma página limpa aqui ainda passa pela revisão de saúde do Google.</p></div>`;
}
