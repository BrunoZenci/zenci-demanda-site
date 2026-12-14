// Página de review pronta: o afiliado cola o link de afiliado e baixa um .html de presell que já nasce
// dentro da régua do Google Ads pra saúde: aviso de afiliado no topo e no rodapé, aviso da FDA, privacidade,
// termos e contato, viewport, sem redirecionamento, sem contador, sem "site oficial", sem promessa e sem
// depoimento inventado. O que só o afiliado sabe (preço, ingredientes, garantia) vem marcado em amarelo
// entre colchetes pra ele preencher com o que está na página do produtor. Já vem com o script da ponte
// de conversões, que põe o gclid no link de afiliado. Tudo é montado no navegador e nada sai daqui.
import {$,esc,load,save,toast} from './util.js';
import {S} from './state.js';
import {scriptPresell} from './conversoes.js?v=1';
import {radar,htmlRadar} from './radar.js?v=1';

if(!S.pgLink){const v=load('zs_pglink',{});S.pgLink=v&&typeof v==='object'&&!Array.isArray(v)?v:{}}

export const linkOk=u=>/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(?:[/?#][^\s"'<>]*)?$/i.test(String(u||'').trim());

// campo de rastreio pelo domínio do link: na ClickBank é o extclid; nas outras, o que a pessoa pôs na ponte
export function campoRede(link,campoPonte){
  let h='';try{h=new URL(link).hostname.toLowerCase()}catch(e){}
  if(/(^|\.)clickbank\.net$/.test(h))return'extclid';
  return String(campoPonte||'').replace(/[^A-Za-z0-9_]/g,'')||'extclid';
}

// [preencher] destacado: o afiliado vê na hora o que falta
const F=t=>`<mark>[${esc(t)}]</mark>`;

export function htmlPagina({nome,link,site,tipo,campo,ano}){
  const n=esc(String(nome||'').trim()||'Product');
  const L=String(link||'').trim();
  const y=ano||new Date().getFullYear();
  const st=String(site||'').trim()?esc(String(site).trim()):F('Your site name');
  const nutra=tipo!=='ecommerce';
  let host='';try{host=new URL(L).hostname}catch(e){}
  const href=esc(L);
  const cta=`<p class="cta"><a class="btn" href="${href}" rel="sponsored nofollow noopener">Check the current price on the manufacturer's website</a></p>`;
  const oQue=nutra?'dietary supplement':'product';
  const script=host?scriptPresell(campoRede(L,campo),host):'';
  return`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${n} Review ${y}: Ingredients, Price and Refund Policy</title>
<meta name="description" content="An independent ${n} review: what is inside, how it is used, price, bundles and refund terms, and what to check before you buy.">
<!-- Made with ZenSpy. Replace every highlighted [text] with facts from the label and the seller's page before you publish. -->
<style>
body{margin:0;font:17px/1.65 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;color:#1d1d1f;background:#fff}
main,header,footer{max-width:760px;margin:0 auto;padding:0 18px}
.disc{background:#f3f4f6;font-size:13px;padding:8px 18px;text-align:center}
h1{font-size:30px;line-height:1.25;margin:28px 0 6px}h2{font-size:23px;margin:34px 0 8px}
.by{color:#6b7280;font-size:14px;margin:0 0 18px}
table{width:100%;border-collapse:collapse;margin:12px 0}td,th{border:1px solid #e5e7eb;padding:9px 11px;text-align:left;vertical-align:top}th{background:#f9fafb;width:38%}
.box{border:1px solid #e5e7eb;border-radius:12px;padding:6px 16px;margin:18px 0}
.cta{text-align:center;margin:26px 0}.btn{display:inline-block;background:#0a7c66;color:#fff;text-decoration:none;font-weight:700;padding:14px 22px;border-radius:10px}
mark{background:#fff3b0;padding:0 2px}
footer{border-top:1px solid #e5e7eb;margin-top:40px;padding-top:18px;font-size:14px;color:#4b5563}footer h3{font-size:16px;color:#1d1d1f;margin:18px 0 4px}
nav.legal a{margin-right:14px;color:#0a7c66}
</style>
</head>
<body>
<p class="disc">Advertising disclosure: this is an independent review. We may earn a commission if you buy through links on this page, at no extra cost to you.</p>
<header>
<h1>${n} Review ${y}: What to Know Before You Buy</h1>
<p class="by">By ${F('Your name')} · Updated ${F('Month Day, Year')}</p>
</header>
<main>
<p>${n} is a ${oQue} sold online by its manufacturer. In this review we look at what the label lists, how the product is meant to be used, what it costs, how the refund policy works and what buyers report, so you can decide whether it fits you. This site is not run by the maker of ${n}, and we only describe what we could check.</p>

<div class="box">
<table>
<tr><th>Product</th><td>${n}</td></tr>
<tr><th>Type</th><td>${nutra?'Dietary supplement':'Consumer product'}</td></tr>
<tr><th>Where it is sold</th><td>The manufacturer's website</td></tr>
<tr><th>Price</th><td>${F('price of one unit, as shown on the seller page')}</td></tr>
<tr><th>Refund policy</th><td>${F('number')} days, according to the seller</td></tr>
<tr><th>Our take</th><td>${F('one honest sentence about who it may suit')}</td></tr>
</table>
</div>

<h2>What is ${n}?</h2>
<p>${F('Describe the product in two or three sentences, using the words the seller uses on its page, without promises.')}</p>
<p>Like any ${oQue}, ${n} is not a replacement for ${nutra?'medical care, a balanced diet or the advice of your doctor':'professional advice or a product that fits your specific needs'}. Results vary from person to person, and no review can tell you how it will work for you.</p>

<h2 id="ingredients">What is inside</h2>
<p>We copied the list below from the product page. Check the label before you buy, ${nutra?'especially if you take medication, are pregnant or nursing, or have allergies':'especially the size, materials and what comes in the box'}.</p>
<ul>
<li>${F('Item 1')}: ${F('what the label or the seller says about it')}</li>
<li>${F('Item 2')}: ${F('what the label or the seller says about it')}</li>
<li>${F('Item 3')}: ${F('what the label or the seller says about it')}</li>
</ul>

<h2 id="how-to-use">How it is used</h2>
<p>${F(nutra?'Serving size and how often, exactly as printed on the label':'How it is set up and used, as described by the seller')}. Follow the directions on the label and do not go beyond them.</p>

<h2 id="pros-cons">Pros and cons</h2>
<p><b>Pros</b></p>
<ul>
<li>${F('A fact you can show, such as the refund window')}</li>
<li>${F('Another fact, such as bundle pricing')}</li>
<li>Clear information about the price and the refund policy on the seller's checkout page</li>
</ul>
<p><b>Cons</b></p>
<ul>
<li>Results vary from person to person</li>
<li>${F('A real limitation, such as being sold only online')}</li>
<li>Prices and stock can change without notice</li>
</ul>

<h2 id="price">Price and bundles</h2>
<table>
<tr><th>1 unit</th><td>${F('price')}</td></tr>
<tr><th>3 units</th><td>${F('price')}</td></tr>
<tr><th>6 units</th><td>${F('price')}</td></tr>
</table>
<p>Shipping costs and bundle prices change often. The manufacturer's checkout always shows the current total before you pay.</p>

<h2 id="refund">Refund policy</h2>
<p>According to the seller, ${n} comes with a ${F('number')}-day refund policy. Read the refund terms on the checkout page before you order: some sellers ask you to return the bottles or the packaging, and shipping is not always refunded.</p>

<h2>What buyers say</h2>
<p>${F('Summarize what real buyers say and name where you read it.')} We do not publish testimonials we cannot verify, and we do not edit reviews to make them sound better.</p>

<h2 id="where-to-buy">Where to buy ${n}</h2>
<p>${n} is sold through the manufacturer's website. Buying there means the refund policy above applies to your order. Listings on other marketplaces may come from third parties.</p>
${cta}

<h2>Frequently asked questions</h2>
<p><b>Is ${n} safe for me?</b><br>${nutra?'Talk to your doctor before you start any new supplement, especially if you are pregnant or nursing, take medication or have a medical condition.':'Read the safety notes and the instructions that come with the product before you use it.'}</p>
<p><b>Does ${n} work?</b><br>Results vary, and we cannot promise any result. Look at what is inside, the price and the refund policy, and decide whether a trial makes sense for you.</p>
<p><b>How long does shipping take?</b><br>${F('Delivery time stated by the seller')}.</p>
<p><b>Can I get my money back?</b><br>The seller states a ${F('number')}-day refund policy. Check the terms on the checkout page.</p>
</main>
<footer>
<p><b>Affiliate disclosure:</b> ${st} is an independent review site. When you buy through links on this page we may earn a commission from the seller. This does not change the price you pay.</p>
${nutra?`<p><b>Disclaimer:</b> These statements have not been evaluated by the Food and Drug Administration. This product is not intended to diagnose, treat, cure or prevent any disease. The information on this page is for general education and is not medical advice. Consult your doctor before using any supplement.</p>`:`<p><b>Disclaimer:</b> The information on this page is for general education. Check the product details and the return policy on the seller's website before you buy.</p>`}
<nav class="legal"><a href="#privacy">Privacy Policy</a><a href="#terms">Terms of Use</a><a href="#contact">Contact</a></nav>
<h3 id="privacy">Privacy Policy</h3>
<p>This site does not ask you for personal information. Links to the seller may carry a tracking code so the seller can credit this site for a purchase. On the seller's website, its own privacy policy applies. ${F('If you use analytics or cookies, describe them here.')}</p>
<h3 id="terms">Terms of Use</h3>
<p>The content on this site is provided as is, for information only. Prices, offers and policies belong to the seller and may change. We are not responsible for orders placed on third-party websites.</p>
<h3 id="contact">Contact</h3>
<p>Questions or corrections: ${F('your contact email')}.</p>
<p>© ${y} ${st}</p>
</footer>
${script}
</body>
</html>
`;
}

export function caixaPagina(n){
  const v=S.pgLink&&S.pgLink[n]||{};
  return`<div class="kbox"><h4>Página de review pronta (.html)</h4>
   <p>Cola o teu link de afiliado e baixa uma presell de review que já nasce dentro das regras de saúde do Google Ads: aviso de afiliado, aviso da FDA, privacidade, termos e contato, versão de celular, sem redirecionamento, sem contador e sem promessa. Já vem com o script da ponte de conversões, que põe o gclid no teu link.</p>
   <div class="convg"><label>Link de afiliado<input id="kPgL" type="url" inputmode="url" placeholder="https://..." autocomplete="off" spellcheck="false" value="${esc(v.link||'')}"></label><label>Nome do teu site <small>(opcional)</small><input id="kPgS" autocomplete="off" value="${esc(v.site||'')}"></label></div>
   <p class="kcsv"><button type="button" class="kbtn" id="kPgB">⬇ baixar página (.html)</button></p>
   <div id="kPgR" aria-live="polite"></div>
   <p class="cnote">O que só você sabe (preço, ingredientes, garantia, o que os compradores dizem) vem marcado em amarelo entre colchetes: troca pelo que está na página do produtor antes de publicar. Inventar dado ou depoimento derruba a página na revisão. Na ClickBank o script usa o extclid; em outra rede, usa o campo que estiver na ponte de conversões.</p></div>`;
}

export function ligarPagina(n,tipo){
  const b=$('kPgB');if(!b)return;
  b.onclick=()=>{
    const link=(($('kPgL')||{}).value||'').trim(),site=(($('kPgS')||{}).value||'').trim().slice(0,60);
    if(!linkOk(link)){toast('Cola o teu link de afiliado começando com https://.');return}
    S.pgLink=S.pgLink||{};S.pgLink[n]={link,site};save('zs_pglink',S.pgLink);
    const html=htmlPagina({nome:n,link,site,tipo,campo:($('kCvP')||{}).value});
    const out=$('kPgR');if(out)out.innerHTML=`<p class="cnote">A página baixada passou pelo radar de política do ZenSpy:</p>`+htmlRadar(radar(html,n));
    const slug=String(n).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'produto';
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));a.download=`${slug}-review.html`;
    document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000);
    toast('Página baixada. Preenche o que está em amarelo e sobe na tua hospedagem.');
  };
}
