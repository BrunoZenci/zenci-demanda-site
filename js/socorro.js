// Socorro de conta suspensa ou anúncio reprovado: o assinante cola o aviso do Google ("Circumventing systems",
// "Unacceptable business practices", "Insufficient original content"...), o ZenSpy reconhece a política, mostra
// as causas mais comuns pra afiliado, passa a página dele no radar e monta um rascunho de contestação com só o
// que ele marcou que corrigiu de verdade. Nada é enviado daqui: ele copia e manda pela própria conta do Google Ads.
// Tudo roda no navegador. Não promete a volta da conta: o Google só reativa quando foi engano ou com motivo forte.
// Fontes: páginas de política do Google Ads (links em cada motivo) e
// support.google.com/adspolicy/answer/9841640 (suspensões) e /9338593 (contestar anúncio reprovado).
import {$,esc,copiar,toast} from './util.js';
import {radar,htmlRadar} from './radar.js?v=4';

const G='https://support.google.com/adspolicy/answer/';
const VISAO=G+'9841640?hl=pt-BR';

// [id, texto pra marcar (pt), frase do rascunho (en), frase do rascunho (pt)]
const c=(id,txt,en,pt)=>({id,txt,en,pt});

// id, nome em pt, nome oficial em inglês, reconhece (en, pt, es), link, grave (suspende a conta sem aviso),
// causas comuns pra afiliado, o que dá pra corrigir, achados do radar que batem (título do radar)
export const MOTIVOS=[
  {id:'evasao',nome:'Evasão de sistemas',en:'Circumventing systems',grave:true,link:G+'15938075?hl=pt-BR',
    rx:/circumvent|evas[aã]o d[eo]s? sistemas?|(?:burlar|contornar|evitar) (?:os )?sistemas|elusi[oó]n de (?:los )?sistemas|cloaking/i,
    causas:['Presell que manda o visitante sozinha pra oferta (redirecionamento automático, meta refresh ou script).',
      'Página diferente pro robô do Google e pro visitante (cloaking, filtro de bot, "white page").',
      'Conta nova depois de uma suspensão, ou conta usando cartão, dados ou acesso de uma conta suspensa.',
      'Anúncio ou página reprovada subida de novo com troca pequena, em outra campanha, outro domínio ou outra conta.',
      'Link de rastreamento ou encurtador que leva pra uma página diferente da que o Google revisou.',
      'Pop-up que tampa a maior parte da página.',
      'Dado falso ou de outra pessoa na verificação de anunciante.'],
    corr:[c('redir','Tirei o redirecionamento automático: a pessoa lê a página e escolhe clicar pra ir à oferta.','I removed the automatic redirect from my landing page. Visitors now stay on the review page and decide for themselves whether to click through to the offer.','Tirei o redirecionamento automático da minha página. Agora o visitante fica na página de review e decide se clica pra ir à oferta.'),
      c('cloak','Tirei qualquer script ou filtro que mostra outra página pra algum visitante ou robô.','I removed every script or filter that showed different content to some visitors. Google and every user now see exactly the same page.','Tirei todo script ou filtro que mostrava conteúdo diferente pra algum visitante. O Google e qualquer pessoa agora veem a mesma página.'),
      c('track','Conferi o rastreamento: o link final e o modelo de rastreamento abrem a mesma página do anúncio.','I checked my tracking setup. The final URL and every tracking template now open the same page that is shown in the ad.','Conferi o rastreamento. O URL final e os modelos de rastreamento abrem a mesma página mostrada no anúncio.'),
      c('pop','Tirei o pop-up que tampava a página.','I removed the pop-up that covered the page content.','Tirei o pop-up que cobria o conteúdo da página.'),
      c('repete','Parei de subir de novo o que foi reprovado; só subo depois de corrigir o motivo.','I stopped resubmitting ads or pages that had been disapproved. I only resubmit after fixing the reason for the disapproval.','Parei de reenviar anúncios ou páginas reprovados. Só reenvio depois de corrigir o motivo da reprovação.')]},
  {id:'praticas',nome:'Práticas comerciais inaceitáveis',en:'Unacceptable business practices',grave:true,link:G+'15938071?hl=pt-BR',
    rx:/unacceptable business|pr[aá]ticas? comerciais? inaceit|pr[aá]cticas? comerciales? inacept/i,
    causas:['Anúncio ou página que parece ser do produtor: "site oficial", logo, cores e layout copiados da página de vendas.',
      'Domínio com o nome do produto que dá a entender que é a loja da marca.',
      'Dizer que vende ou entrega o produto quando a página só indica a oferta de outra empresa.',
      'Nome, foto ou vídeo de famoso, médico ou apresentador que não autorizou (inclusive feito com IA).',
      'Página que pede pagamento ou dado pessoal parecendo ser de outra marca.'],
    corr:[c('oficial','Tirei "site oficial", "official" e parecidos do anúncio e da página, e a página diz que é uma review independente de afiliado.','I removed wording such as "official site" from my ads and landing page. The page now states clearly that it is an independent affiliate review site and not the manufacturer.','Tirei palavras como "site oficial" dos anúncios e da página. A página agora diz com clareza que é um site independente de review de afiliado, e não o fabricante.'),
      c('visual','Tirei logo, cores e layout copiados do produtor.','I removed the manufacturer\'s logo and copied design elements, so my page cannot be mistaken for the brand\'s own website.','Tirei o logo e os elementos de design copiados do fabricante, pra minha página não ser confundida com o site da marca.'),
      c('famoso','Tirei nome, foto ou vídeo de famoso ou médico que não autorizou.','I removed every name, image and video of public figures or doctors who have not authorized their use.','Tirei todo nome, imagem e vídeo de pessoa pública ou médico que não autorizou o uso.'),
      c('dono','Pus no rodapé quem é o dono da página e um contato.','My page now shows who runs the website and how to contact me.','Minha página agora mostra quem é o responsável pelo site e como entrar em contato.')]},
  {id:'deturpacao',nome:'Deturpação',en:'Misrepresentation',grave:false,link:G+'6020955?hl=pt-BR',
    rx:/misrepresent|misleading representation|deturpa[cç]|representa[cç][aã]o enganosa|tergiversaci[oó]n|representaci[oó]n enga[nñ]osa/i,
    causas:['Página que não diz que é de afiliado nem quem está por trás dela.',
      'Preço, garantia ou condição que não bate com a página do produtor, ou que fica escondida.',
      '"Grátis" ou desconto que a oferta não dá de verdade.',
      'Contador regressivo ou "só hoje" que zera e volta.',
      'Selo de mídia, de FDA ou de "clinicamente comprovado" que não dá pra provar.'],
    corr:[c('afiliado','Pus o aviso de afiliado na página.','I added a clear affiliate disclosure explaining that I may earn a commission from purchases made through my links.','Coloquei um aviso claro de afiliado dizendo que posso ganhar comissão nas compras feitas pelos meus links.'),
      c('preco','Preço, garantia e condições batem com a página do produtor e estão à vista.','Prices, guarantee and conditions on my page now match the manufacturer\'s page and are clearly visible.','Preço, garantia e condições na minha página agora batem com a página do fabricante e estão à vista.'),
      c('urgencia','Tirei contador falso e "grátis" ou desconto que a oferta não dá.','I removed the countdown timer and any "free" or discount wording that the offer does not actually provide.','Tirei o contador regressivo e qualquer "grátis" ou desconto que a oferta não dá de verdade.'),
      c('selo','Tirei selos de mídia, FDA ou "comprovado" que não consigo provar.','I removed media logos, FDA references and "clinically proven" badges that I cannot substantiate.','Tirei logos de mídia, menções à FDA e selos de "comprovado" que não consigo comprovar.'),
      c('rodape','Pus no rodapé política de privacidade, termos e contato.','My page footer now links to a privacy policy, terms of use and a contact page.','O rodapé da minha página agora tem política de privacidade, termos de uso e contato.')]},
  {id:'afirmacoes',nome:'Afirmações não confiáveis',en:'Unreliable claims',grave:false,link:G+'15936857?hl=pt-BR',
    rx:/unreliable claims|unrealistic|false,? misleading|afirma[cç][oõ]es? (?:n[aã]o confi|irrealista|falsa)|declara[cç][oõ]es? (?:n[aã]o confi|irrealista)|reivindica[cç][oõ]es? n[aã]o confi|declaraciones? (?:poco fiables|no fiables|poco realistas)/i,
    causas:['Promessa de cura ou tratamento de doença (diabetes, artrite, Alzheimer, câncer).',
      'Emagrecimento com número e prazo ("perca 10 kg em 30 dias") ou sem esforço.',
      'Resultado garantido, "funciona pra todo mundo", "sem efeito colateral".',
      'Foto de antes e depois.',
      '"Aprovado pela FDA" ou "clinicamente comprovado" em suplemento.'],
    corr:[c('cura','Tirei toda promessa de cura, tratamento ou resultado garantido do anúncio e da página.','I removed every claim of curing or treating a disease and every guaranteed-result claim from my ads and landing page.','Tirei toda afirmação de cura ou tratamento de doença e toda promessa de resultado garantido dos anúncios e da página.'),
      c('peso','Tirei emagrecimento com número e prazo.','I removed weight-loss claims with specific amounts or timeframes.','Tirei as afirmações de emagrecimento com quantidade ou prazo.'),
      c('antes','Tirei as fotos de antes e depois.','I removed all before-and-after images.','Tirei todas as fotos de antes e depois.'),
      c('checador','Passei os textos no checador e no radar do ZenSpy e corrigi o que marcou.','I reviewed all ad text and page copy against the Healthcare and Unreliable claims policies and rewrote anything that could be read as an unrealistic claim.','Revisei todos os textos dos anúncios e da página pelas políticas de saúde e de afirmações não confiáveis e reescrevi o que podia parecer promessa irreal.')]},
  {id:'ponte',nome:'Conteúdo original insuficiente (página ponte)',en:'Insufficient original content',grave:false,link:G+'16427718?hl=pt-BR',
    rx:/insufficient original|original insuficiente|conte[uú]do (?:original )?insuficiente|contenido original insuficiente|bridge page|p[aá]gina[s]? ponte|doorway|gateway page/i,
    causas:['Presell curta, que é quase só um botão pra oferta.',
      'Página do produtor mostrada dentro de um iframe.',
      'Texto copiado da página de vendas ou de outra review.',
      'A mesma página-modelo usada em muitos produtos sem texto próprio.',
      'Mais anúncio e botão do que conteúdo.'],
    corr:[c('texto','Escrevi uma review própria com o que é o produto, ingredientes, prós e contras, preço e garantia.','I rewrote the landing page with original content: what the product is, its ingredients, pros and cons, pricing and the refund policy, so the page is useful on its own.','Reescrevi a página com conteúdo próprio: o que é o produto, ingredientes, prós e contras, preço e política de reembolso, pra página ser útil por si só.'),
      c('iframe','Tirei a página do produtor de dentro do iframe.','I removed the frame that displayed another website inside my page.','Tirei o quadro que mostrava outro site dentro da minha página.'),
      c('copia','Tirei o texto copiado de outro site.','I replaced copied text with my own writing.','Troquei o texto copiado por texto meu.')]},
  {id:'destino',nome:'Destino (não funciona, incompatível ou não rastreável)',en:'Destination requirements',grave:false,link:G+'6368661?hl=pt-BR',
    rx:/destination (?:not working|mismatch|not crawlable|requirements|experience)|destino (?:que )?n[aã]o (?:funciona|rastre)|incompatibilidade de destino|requisitos de destino|experi[eê]ncia (?:no|de) destino|destino no (?:disponible|funciona|rastreable)|discrepancia de destino|requisitos (?:del|de) destino/i,
    causas:['Domínio do anúncio diferente do domínio onde a pessoa chega.',
      'Link de afiliado direto no anúncio, que cai na página de outro domínio.',
      'Página fora do ar, lenta, com erro ou que bloqueia o robô do Google (Cloudflare, robots.txt, senha).',
      'Página que só abre em alguns países ou só no celular.'],
    corr:[c('dominio','O domínio do anúncio e o da página final são o mesmo.','The display URL and the final URL of my ads now use the same domain.','O URL de visualização e o URL final dos meus anúncios agora usam o mesmo domínio.'),
      c('direto','Tirei o link de afiliado direto do anúncio: o anúncio vai pra minha página.','My ads no longer point directly to an affiliate link. They point to my own review page.','Meus anúncios não apontam mais direto pro link de afiliado. Apontam pra minha página de review.'),
      c('abre','A página abre rápido, em qualquer país e aparelho, sem bloquear o robô do Google.','My landing page loads quickly on mobile and desktop in every country I target, and it no longer blocks Google\'s crawler.','Minha página abre rápido no celular e no computador em todos os países que anuncio, e não bloqueia mais o robô do Google.')]},
  {id:'saude',nome:'Saúde e medicamentos / substâncias não aprovadas',en:'Healthcare and medicines',grave:false,link:G+'15595718?hl=pt-BR',
    rx:/healthcare and medicines|unapproved (?:substance|pharma)|sa[uú]de e medicamentos|subst[aâ]ncias? n[aã]o aprovad|cuidados de sa[uú]de|atenci[oó]n sanitaria|sustancias? no aprobad|prescription drug|medicamento(?:s)? (?:com|sob) receita/i,
    causas:['Ingrediente que está na lista de substâncias não aprovadas do Google (ex.: efedra; hCG pra emagrecer).',
      'Suplemento apresentado como se fizesse o efeito de um remédio de receita (ex.: "o novo Ozempic natural").',
      'Nome de remédio de receita no anúncio ou na palavra-chave sem certificação.',
      'Produto com aviso ou ação de órgão do governo.'],
    corr:[c('rotulo','Conferi o rótulo com a lista de substâncias não aprovadas do Google.','I checked the product label against Google\'s list of unapproved substances.','Conferi o rótulo do produto com a lista de substâncias não aprovadas do Google.'),
      c('remedio','Tirei comparação com remédio de receita e nome de remédio do anúncio, das palavras e da página.','I removed every comparison to prescription drugs and every prescription drug name from my ads, keywords and landing page.','Tirei toda comparação com remédio de receita e todo nome de remédio dos anúncios, das palavras-chave e da página.')]},
  {id:'pagamento',nome:'Atividade de pagamento suspeita',en:'Suspicious payment activity',grave:true,link:VISAO,
    rx:/suspicious payment|pagamento suspeit|atividade de pagamento|actividad de pago sospechosa|payment (?:verification|method)|verifica[cç][aã]o (?:do )?pagamento/i,
    causas:['Cartão de outra pessoa, ou cartão que já pagou uma conta suspensa.',
      'Cartão de um país e conta, IP ou anúncios de outro, sem explicação.',
      'Muitas contas no mesmo cartão, ou troca de cartão logo depois de uma recusa.',
      'Pedido de verificação de pagamento que ficou sem resposta.'],
    corr:[c('titular','O cartão é meu (ou da minha empresa) e está no mesmo nome da conta.','The payment method on the account is mine (or my company\'s) and is in the same name as the account.','A forma de pagamento da conta é minha (ou da minha empresa) e está no mesmo nome da conta.'),
      c('verificou','Fiz a verificação de pagamento que o Google pediu.','I completed the payment verification that Google requested.','Fiz a verificação de pagamento que o Google pediu.')]},
  {id:'marca',nome:'Marcas registradas',en:'Trademarks',grave:false,link:G+'6118?hl=pt-BR',
    rx:/trademark|marcas? registradas?|marcas? comerciales?/i,
    causas:['O dono da marca reclamou do nome do produto no texto do anúncio.',
      'A página parece loja da marca em vez de review (aí o uso do nome fica confuso).',
      'O produtor proíbe afiliado de anunciar com o nome do produto (confere a página de afiliados dele).'],
    corr:[c('info','A página é uma review que explica o produto, e deixa claro que não sou o fabricante.','My landing page is an informational review of the product and makes clear that I am not the manufacturer.','Minha página é uma review informativa do produto e deixa claro que não sou o fabricante.')]},
];

// o que vale pra qualquer motivo (só entra no rascunho se ele marcar)
export const GERAIS=[
  c('contas','Não criei outra conta pra continuar anunciando enquanto isso.','I have not created any other account to keep advertising while this is under review.','Não criei outra conta pra continuar anunciando enquanto isso está em análise.'),
  c('ligadas','Conferi as outras contas ligadas a mim (mesmo e-mail, cartão ou MCC).','I reviewed the other accounts linked to me (same login, payment method or manager account) and made sure they follow the same policies.','Revisei as outras contas ligadas a mim (mesmo login, forma de pagamento ou conta de administrador) e deixei todas dentro das mesmas políticas.'),
];

// o que o radar acha que bate com cada motivo (pelo título do achado)
const RADAR_DE={evasao:/redirecionamento|rob[oô] do google|embaralhado|trava pra sair|pop-up/i,praticas:/oficial|selo ou logo/i,
  deturpacao:/aviso de afiliado|contador|privacidade|contato|termos de uso|selo ou logo|\baval\b/i,
  afirmacoes:/\bcura\b|garantido|\baval\b|milagre|emagrec|antes e depois|doen[cç]a/i,
  ponte:/pouco texto|texto curto|iframe|texto escondido/i,destino:/redirecionamento|celular/i,saude:/\bcura\b|\baval\b|rem[eé]dio|receita|aviso de sa[uú]de/i,marca:/oficial/i};

export function reconhecer(texto){
  const t=String(texto||'');
  const ms=MOTIVOS.filter(m=>m.rx.test(t)).map(m=>m.id);
  const tipo=/suspen(?:s|d)|suspensa|suspendid/i.test(t)?'conta':/disapprov|reprovad|rechazad|limited|limitad|eligible|qualificad/i.test(t)?'anuncio':null;
  return{motivos:ms,tipo};
}

const porId=id=>MOTIVOS.find(m=>m.id===id);

// rascunho só com o que ele marcou; sem marcar nada, pede ao Google que diga o que foi
export function rascunho({motivos=[],tipo='conta',marcados=[],idioma='en',url='',produto=''}={}){
  const en=idioma!=='pt',M=motivos.map(porId).filter(Boolean);
  const nomes=M.map(m=>en?m.en:m.nome);
  const lista=nomes.length?(nomes.length===1?`"${nomes[0]}"`:nomes.slice(0,-1).map(n=>`"${n}"`).join(', ')+(en?' and ':' e ')+`"${nomes[nomes.length-1]}"`):'';
  const todos=[...M.flatMap(m=>m.corr),...GERAIS];
  const feitos=todos.filter(x=>marcados.includes(x.id));
  const vistos=new Set(),linhas=[];
  for(const x of feitos){if(vistos.has(x.id))continue;vistos.add(x.id);linhas.push('- '+(en?x.en:x.pt))}
  const o=[];
  o.push(en?'Hello Google Ads team,':'Olá, equipe do Google Ads,');
  o.push('');
  if(tipo==='anuncio')o.push(en?`I'm asking for a new review of my ads that were disapproved${lista?` under the ${lista} ${nomes.length>1?'policies':'policy'}`:''}.`:`Peço uma nova revisão dos meus anúncios reprovados${lista?` pela política ${lista}`:''}.`);
  else o.push(en?`I'm asking for a review of the suspension of my Google Ads account${lista?` for ${lista}`:''}. My customer ID is [your customer ID].`:`Peço a revisão da suspensão da minha conta do Google Ads${lista?` por ${lista}`:''}. O ID da minha conta é [ID da tua conta].`);
  const quem=produto?(en?`I run an independent review website about ${produto} as an affiliate.`:`Tenho um site independente de review sobre ${produto}, como afiliado.`):(en?'I run an independent product review website as an affiliate.':'Tenho um site independente de review de produtos, como afiliado.');
  o.push(quem+(url?(en?` My landing page is ${url}`:` Minha página é ${url}`):''));
  o.push('');
  if(linhas.length){
    o.push(en?'I read the policy and made these changes:':'Li a política e fiz estas mudanças:');
    o.push(...linhas);
  }else{
    o.push(en?'I read the policy carefully but could not identify which ad, page or setting caused this decision. Could you tell me what was flagged, so I can correct it?':'Li a política com atenção, mas não consegui identificar qual anúncio, página ou configuração causou essa decisão. Vocês podem me dizer o que foi marcado, pra eu corrigir?');
  }
  o.push('');
  o.push(en?'Thank you for reviewing it.':'Obrigado pela revisão.');
  o.push(en?'[your name]':'[teu nome]');
  return o.join('\n');
}

/* ---------- tela ---------- */
const EXEMPLO='Your Google Ads account has been suspended due to a violation of the Google Ads policy on Circumventing systems.';
const novo=()=>({motivos:[],tipo:'conta',marcados:new Set(),idioma:'en',pagina:'',produto:'',url:'',radar:false});
let estado=novo();

function casca(){
  return`<div class="fr soc">
  <p class="frk">🛟 Socorro do afiliado</p>
  <h2 id="socT">Conta suspensa ou <span class="grad">anúncio reprovado?</span></h2>
  <p class="frsub">Cola o aviso do Google. O ZenSpy diz o que costuma causar isso em afiliado, confere a tua página e monta um rascunho de contestação pra você mesmo mandar. Nada sai do teu navegador.</p>
  <label class="kurl"><span class="sr">Aviso do Google</span><textarea id="socTxt" rows="3" spellcheck="false" placeholder="Ex.: Your account was suspended for Circumventing systems…"></textarea></label>
  <p class="kcsv"><button type="button" class="btn sig" id="socLer"><b>Entender o aviso</b></button> <button type="button" class="kbtn" id="socEx">ver um exemplo</button></p>
  <div id="socEsc"></div>
  <div id="socRes" aria-live="polite"></div>
  </div>`;
}

function escolhaH(){
  return`<details class="socesc"${estado.motivos.length?'':' open'}><summary>${estado.motivos.length?'Corrigir o motivo ou o tipo':'Não achei o motivo no texto: escolhe aqui'}</summary>
  <p class="socrad"><label><input type="radio" name="socTipo" value="conta"${estado.tipo==='conta'?' checked':''}> Conta suspensa</label> <label><input type="radio" name="socTipo" value="anuncio"${estado.tipo==='anuncio'?' checked':''}> Anúncio reprovado ou limitado</label></p>
  <div class="socmot">${MOTIVOS.map(m=>`<label><input type="checkbox" data-socm="${m.id}"${estado.motivos.includes(m.id)?' checked':''}> ${esc(m.nome)} <small>${esc(m.en)}</small></label>`).join('')}</div></details>`;
}

function comoH(){
  return estado.tipo==='anuncio'
    ?`<ol class="socpassos"><li>Corrige o anúncio e a página primeiro. Se só editar e salvar, o anúncio volta pra revisão.</li>
      <li>Pra contestar: Ferramentas → Solução de problemas → Gerenciador de políticas → Contestar. Escolhe "Fiz mudanças pra seguir a política" ou "Contestar a decisão" (se acha que foi engano).</li>
      <li>Espera pelo menos 24 horas entre uma contestação e outra do mesmo anúncio. Depois de 3 recusas no mesmo anúncio, só pelo suporte.</li></ol>`
    :`<ol class="socpassos"><li>Corrige tudo antes, na página e na conta. A contestação é lida por uma pessoa, e uma contestação com a página ainda errada costuma ser recusada.</li>
      <li>Na conta suspensa, toca em "Fale conosco" no aviso no alto da tela. A contestação abre ali. Se o Google pedir, faz antes a verificação de anunciante ou de pagamento.</li>
      <li>Uma contestação por vez e uma por conta. Muitas seguidas podem não ser lidas. Você tem pelo menos 6 meses desde a suspensão.</li>
      <li>Não cria conta nova pra continuar anunciando: o Google trata isso como evasão de sistemas e suspende as contas novas e as ligadas.</li></ol>`;
}

function resH(){
  const M=estado.motivos.map(porId).filter(Boolean);
  if(!M.length)return`<p class="chk a">Marca acima o motivo que aparece no aviso do Google pra ver as causas e montar o rascunho.</p>`;
  const grave=M.some(m=>m.grave);
  const topo=estado.tipo==='conta'
    ?`<p class="chk ${grave?'r':'a'}"><b>${grave?'Esse motivo suspende a conta sem aviso.':'Esse motivo costuma suspender só depois de avisos.'}</b> O Google só reativa quando vê que foi engano ou quando a correção convence. Não tem garantia de volta, então corrige tudo antes de contestar.</p>`
    :`<p class="chk a"><b>Anúncio reprovado ainda não é conta suspensa.</b> Corrige o motivo antes de subir de novo: repetir o mesmo erro em outro anúncio ou domínio vira evasão de sistemas.</p>`;
  const motivosH=M.map(m=>`<div class="kbox socm"><h4>${esc(m.nome)} <small>${esc(m.en)}</small></h4>
    <p class="socl">O que mais causa isso em afiliado:</p><ul>${m.causas.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>
    <p class="socl">Marca só o que você já corrigiu de verdade (entra no rascunho):</p>
    <div class="socchk">${m.corr.map(x=>`<label><input type="checkbox" data-socc="${x.id}"${estado.marcados.has(x.id)?' checked':''}> ${esc(x.txt)}</label>`).join('')}</div>
    <p class="cnote"><a href="${esc(m.link)}" target="_blank" rel="noopener">Política do Google: ${esc(m.en)}</a></p></div>`).join('');
  const gerais=`<div class="kbox socm"><h4>Pra qualquer motivo</h4><div class="socchk">${GERAIS.map(x=>`<label><input type="checkbox" data-socc="${x.id}"${estado.marcados.has(x.id)?' checked':''}> ${esc(x.txt)}</label>`).join('')}</div></div>`;
  const pagina=`<div class="kbox"><h4>Confere a tua página no radar</h4>
    <p>Cola o código da página do anúncio (abre a página, Ctrl+U, copia tudo) ou escolhe o arquivo .html. O radar marca o que bate com esse motivo.</p>
    <label class="kurl"><span class="sr">Código da página</span><textarea id="socPg" rows="4" spellcheck="false" placeholder="&lt;!doctype html&gt;…"></textarea></label>
    <p class="kcsv"><input id="socProd" class="socin" placeholder="Nome do produto (opcional)" aria-label="Nome do produto" maxlength="80"> <button type="button" class="kbtn" id="socRad">passar no radar</button> <label class="kbtn radf">escolher .html<input type="file" id="socArq" accept=".html,.htm,text/html,text/plain"></label></p>
    <div id="socRadR" aria-live="polite"></div></div>`;
  const rasc=`<div class="kbox"><h4>Rascunho da contestação</h4>
    <p class="socrad"><label><input type="radio" name="socIdi" value="en"${estado.idioma==='en'?' checked':''}> em inglês</label> <label><input type="radio" name="socIdi" value="pt"${estado.idioma==='pt'?' checked':''}> em português</label></p>
    <p class="kcsv"><input id="socUrl" class="socin" type="url" inputmode="url" placeholder="URL da tua página (opcional)" aria-label="URL da tua página" spellcheck="false"></p>
    <label class="kurl"><span class="sr">Rascunho</span><textarea id="socRasc" rows="11" spellcheck="false"></textarea></label>
    <p class="kcsv"><button type="button" class="btn sig" id="socCp"><b>Copiar o rascunho</b></button></p>
    <p class="cnote">Troca o que está entre colchetes e lê antes de mandar. Escreve só o que você fez de verdade: informação falsa na contestação ou na verificação é motivo de suspensão sem volta. O ZenSpy não manda nada: você copia e envia pela tua conta.</p></div>`;
  return topo+`<details class="socpd" open><summary>Como contestar</summary>${comoH()}</details>`+motivosH+gerais+pagina+rasc;
}

function atualizaRasc(){
  const t=$('socRasc');if(!t)return;
  t.value=rascunho({motivos:estado.motivos,tipo:estado.tipo,marcados:[...estado.marcados],idioma:estado.idioma,
    url:(($('socUrl')||{}).value||'').trim().replace(/\s/g,'').slice(0,200),produto:(($('socProd')||{}).value||'').trim().slice(0,80)});
}

// a tela se redesenha quando muda o motivo ou o tipo: devolve o que ele já tinha colado
function devolve(){
  const pg=$('socPg');if(pg)pg.value=estado.pagina;
  const pr=$('socProd');if(pr)pr.value=estado.produto;
  const u=$('socUrl');if(u)u.value=estado.url;
  if(estado.radar&&estado.pagina&&pg)rodarRadar();
  atualizaRasc();
}
function desenhar(){
  $('socEsc').innerHTML=escolhaH();
  $('socRes').innerHTML=resH();
  devolve();
}

function rodarRadar(){
  const t=$('socPg'),out=$('socRadR');if(!t||!out)return;
  const nome=(($('socProd')||{}).value||'').trim();
  estado.pagina=t.value;estado.radar=true;
  const r=radar(t.value,nome);
  if(!r){out.innerHTML='<p class="chk a">Cola o código da página primeiro.</p>';return}
  let extra='';
  if(!r.erro){
    const bate=r.achados.filter(a=>estado.motivos.some(id=>RADAR_DE[id]&&RADAR_DE[id].test(a.titulo+' '+(a.motivo||''))));
    extra=bate.length?`<p class="chk r"><b>${bate.length===1?'1 ponto da página bate':bate.length+' pontos da página batem'} com o motivo do aviso:</b> ${bate.map(a=>esc(a.titulo)).join('; ')}. Corrige isso antes de contestar.</p>`
      :`<p class="chk ok"><b>Nada na página bate direto com esse motivo.</b> Se o motivo é da conta (pagamento, conta nova, verificação), confere a conta também.</p>`;
  }
  out.innerHTML=extra+htmlRadar(r);
}

function ler(txt){
  const r=reconhecer(txt);
  estado.motivos=r.motivos;if(r.tipo)estado.tipo=r.tipo;
  desenhar();
  if(!r.motivos.length)toast('Não achei o nome da política no texto. Marca o motivo na lista.');
}

let ligado=false;
function ligar(){
  const d=$('socD');
  d.addEventListener('click',e=>{
    if(e.target.closest('[data-socx]')){d.close?d.close():d.removeAttribute('open');return}
    if(e.target.closest('#socLer')){ler($('socTxt').value);return}
    if(e.target.closest('#socEx')){$('socTxt').value=EXEMPLO;ler(EXEMPLO);return}
    if(e.target.closest('#socRad')){rodarRadar();return}
    if(e.target.closest('#socCp')){atualizaRasc();copiar($('socRasc').value);toast('Rascunho copiado. Troca o que está entre colchetes antes de mandar.');return}
  });
  d.addEventListener('change',e=>{
    const t=e.target;
    if(t.name==='socTipo'){estado.tipo=t.value;desenhar();return}
    if(t.name==='socIdi'){estado.idioma=t.value;atualizaRasc();return}
    if(t.dataset.socm){const id=t.dataset.socm;estado.motivos=t.checked?[...new Set([...estado.motivos,id])]:estado.motivos.filter(x=>x!==id);
      estado.motivos=MOTIVOS.map(m=>m.id).filter(x=>estado.motivos.includes(x));$('socRes').innerHTML=resH();devolve();return}
    if(t.dataset.socc){t.checked?estado.marcados.add(t.dataset.socc):estado.marcados.delete(t.dataset.socc);atualizaRasc();return}
    if(t.id==='socArq'){const a=t.files&&t.files[0];if(!a)return;
      if(a.size>3e6){$('socRadR').innerHTML='<p class="chk a">Esse arquivo passa de 3 MB. Escolhe só o .html da página.</p>';return}
      const rd=new FileReader();rd.onload=()=>{$('socPg').value=String(rd.result||'');rodarRadar()};rd.readAsText(a)}
  });
  d.addEventListener('input',e=>{const id=e.target.id;
    if(id==='socPg'){estado.pagina=e.target.value;return}
    if(id==='socUrl'||id==='socProd'){estado[id==='socUrl'?'url':'produto']=e.target.value;atualizaRasc()}});
}

export function abrirSocorro(){
  const d=$('socD');if(!d)return;
  estado=novo();
  $('socC').innerHTML=casca();
  if(!ligado){ligar();ligado=true}
  d.showModal?d.showModal():d.setAttribute('open','');
  $('socTxt').focus();
}
