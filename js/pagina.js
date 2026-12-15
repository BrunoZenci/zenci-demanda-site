// Página de review pronta, no padrão das presells de review que convertem no Google Ads pra saúde (modelo:
// review de produto nutra pros EUA): barra fixa com o botão, topo com a chamada e a foto, veredito, índice,
// "o que é", rótulo, pra que serve o tipo de produto, prós e contras, como usar, preços em cards, garantia,
// onde comprar, FAQ e rodapé com aviso de afiliado, aviso da FDA, privacidade, termos e contato. No celular,
// botão fixo embaixo. O texto muda com o nicho do produto (o ZenSpy já sabe qual é).
// Nada é inventado: preço, ingredientes, modo de uso, garantia e foto só entram se o afiliado puser (tirados da
// página do produtor); sem eles, o bloco aparece pontilhado dizendo o que colocar. Sem nota em estrelas, sem
// depoimento, sem "site oficial", sem promessa e sem contador. Já vem com o script da ponte de conversões.
import {$,esc,load,save,toast} from './util.js';
import {S} from './state.js';
import {scriptPresell} from './conversoes.js?v=1';
import {radar,htmlRadar} from './radar.js?v=1';
import {nichoDe} from './nicho.js';

if(!S.pgLink){const v=load('zs_pglink',{});S.pgLink=v&&typeof v==='object'&&!Array.isArray(v)?v:{}}

export const linkOk=u=>/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(?:[/?#][^\s"'<>]*)?$/i.test(String(u||'').trim());

// campo de rastreio pelo domínio do link: na ClickBank é o extclid; nas outras, o que a pessoa pôs na ponte
export function campoRede(link,campoPonte){
  let h='';try{h=new URL(link).hostname.toLowerCase()}catch(e){}
  if(/(^|\.)clickbank\.net$/.test(h))return'extclid';
  return String(campoPonte||'').replace(/[^A-Za-z0-9_]/g,'')||'extclid';
}

// Texto por nicho. Só o que vale pra categoria inteira, sem nome de doença e sem prometer efeito:
// tema (o que o produto diz ser), gancho do topo (situação do dia a dia) e 4 pontos que quem procura esse tipo
// de produto costuma olhar. {n} vira o nome do produto.
const NI={
  glicose:{cor:'#1e7ba7',ic:'fa-droplet',tema:'Blood Sugar Support Formula',lead:'Energy that drops after lunch, cravings in the afternoon, a number at the yearly checkup you would like to keep an eye on. If that sounds familiar, you have probably come across {n}.',
    foco:[['fa-utensils','Meals and routine','Meant to be part of a daily routine with balanced meals.'],['fa-bolt','Steady energy','What many people in this category say they are looking for.'],['fa-person-walking','Daily movement','Supplements work alongside activity, sleep and diet, not instead of them.'],['fa-user-doctor','Keep your checkups','Talk to your doctor, especially if you take medication.']]},
  bucal:{cor:'#1a8f8a',ic:'fa-tooth',tema:'Oral Health Supplement',lead:'Brushing twice a day, flossing when you remember, and still wondering what else you can do for your teeth and gums. That is usually when people start reading about {n}.',
    foco:[['fa-tooth','Teeth and gums','Positioned as a daily addition to brushing and flossing.'],['fa-leaf','Ingredients','Check which strains or nutrients the label lists.'],['fa-calendar-check','Routine','Taken daily, as the label directs.'],['fa-user-doctor','Dentist visits','Keep your regular cleanings and checkups.']]},
  audicao:{cor:'#5a4fcf',ic:'fa-ear-listen',tema:'Hearing Support Formula',lead:'Turning the TV up a little more every month, asking people to repeat themselves in noisy places, noticing a ringing that was not there before. If that sounds familiar, you have probably come across {n}.',
    foco:[['fa-ear-listen','Ear wellness','Positioned as daily support for ear and hearing wellness.'],['fa-brain','Focus and calm','Some formulas in this category also mention focus and relaxation.'],['fa-calendar-check','Consistency','Taken daily, as the label directs.'],['fa-user-doctor','See a specialist','Any sudden change in hearing is a reason to see a doctor.']]},
  visao:{cor:'#1e7ba7',ic:'fa-eye',tema:'Eye Support Formula',lead:'Long days on screens, driving at dusk, small print that feels harder to read than it used to. If that sounds familiar, you have probably come across {n}.',
    foco:[['fa-display','Screen time','Positioned for adults who spend long hours on screens.'],['fa-sun','Light and glare','A common concern for people looking at eye formulas.'],['fa-carrot','Nutrients','Check which vitamins and plant extracts the label lists.'],['fa-user-doctor','Eye exams','Keep your regular eye exams.']]},
  nervos:{cor:'#7a4fb0',ic:'fa-hand-dots',tema:'Nerve Support Formula',lead:'Tingling in the feet at night, hands that feel numb in the morning, discomfort that makes long walks harder. That is usually when people start reading about {n}.',
    foco:[['fa-shoe-prints','Feet and hands','Positioned as daily support for nerve comfort.'],['fa-moon','Evenings','Many people notice discomfort most at night.'],['fa-capsules','Nutrients','Check which vitamins and extracts the label lists.'],['fa-user-doctor','Ask your doctor','Numbness or pain is worth a medical check.']]},
  feminina:{cor:'#c2417a',ic:'fa-venus',tema:"Women's Wellness Supplement",lead:'Changes in sleep, mood or energy that arrive with a new stage of life, and the feeling that your old routine no longer fits. If that sounds familiar, you have probably come across {n}.',
    foco:[['fa-heart','Daily balance','Positioned as daily support for women\u2019s wellness.'],['fa-moon','Sleep and mood','Common concerns for people looking at this category.'],['fa-leaf','Plant extracts','Check which botanicals the label lists.'],['fa-user-doctor','Your doctor','Ask before you start if you are pregnant, nursing or on medication.']]},
  masculina:{cor:'#1f5f99',ic:'fa-mars',tema:"Men's Health Supplement",lead:'Less energy than a few years ago, more trips to the bathroom at night, a routine that is harder to keep up with. If that sounds familiar, you have probably come across {n}.',
    foco:[['fa-bolt','Energy and drive','What many men in this category say they are looking for.'],['fa-dumbbell','Active lifestyle','Works alongside exercise, sleep and diet, not instead of them.'],['fa-leaf','Ingredients','Check which minerals and extracts the label lists.'],['fa-user-doctor','Checkups','Keep your yearly checkups.']]},
  cerebro:{cor:'#6a4cc9',ic:'fa-brain',tema:'Brain and Memory Supplement',lead:'Walking into a room and forgetting why, losing focus halfway through the afternoon, names that take longer to come back. If that sounds familiar, you have probably come across {n}.',
    foco:[['fa-lightbulb','Focus','Positioned for people who want to stay sharp through the day.'],['fa-brain','Memory','A common reason people look at this category.'],['fa-mug-hot','Daily routine','Taken daily, as the label directs.'],['fa-bed','Sleep','Rest matters as much as any supplement.']]},
  beleza:{cor:'#c2417a',ic:'fa-spa',tema:'Skin, Hair and Nails Formula',lead:'Skin that looks more tired than you feel, hair that is thinner than it used to be, nails that break too easily. If that sounds familiar, you have probably come across {n}.',
    foco:[['fa-spa','Skin','Positioned as daily support from the inside.'],['fa-feather','Hair and nails','Common concerns for people looking at this category.'],['fa-droplet','Hydration','Water and sleep still do much of the work.'],['fa-sun','Sun care','Sunscreen matters with or without a supplement.']]},
  emagrecer:{cor:'#1a9a5b',ic:'fa-weight-scale',tema:'Weight Management Supplement',lead:'Trying one diet after another, cravings that win at night, a metabolism that feels slower than it was in your twenties. If that sounds familiar, you have probably come across {n}.',
    foco:[['fa-utensils','Appetite','A common reason people look at this category.'],['fa-fire','Metabolism','Positioned as support for a healthy metabolism.'],['fa-person-running','Activity','Works alongside diet and movement, not instead of them.'],['fa-user-doctor','Your doctor','Ask before you start if you take medication.']]},
  intestino:{cor:'#c27c1a',ic:'fa-seedling',tema:'Gut Health Supplement',lead:'Bloating after meals, a stomach that feels unpredictable, days when digestion sets the tone for everything else. If that sounds familiar, you have probably come across {n}.',
    foco:[['fa-seedling','Gut balance','Positioned as daily support for digestion.'],['fa-bacteria','Strains','Check which probiotic strains or fibers the label lists.'],['fa-glass-water','Water and fiber','Diet still does much of the work.'],['fa-user-doctor','Ask your doctor','Persistent discomfort is worth a medical check.']]},
  detox:{cor:'#2e8b57',ic:'fa-leaf',tema:'Liver and Cleanse Formula',lead:'Feeling heavy after a long stretch of rich meals, low energy that coffee no longer fixes, a wish to reset your routine. If that sounds familiar, you have probably come across {n}.',
    foco:[['fa-leaf','Plant extracts','Check which botanicals the label lists.'],['fa-glass-water','Hydration','Water is part of any cleanse routine.'],['fa-utensils','Diet','Works alongside balanced meals, not instead of them.'],['fa-user-doctor','Your doctor','Ask before you start if you take medication.']]},
  coracao:{cor:'#c0392b',ic:'fa-heart-pulse',tema:'Heart and Circulation Supplement',lead:'A blood pressure reading that made you look twice, cold hands and feet, the doctor mentioning your numbers at the last visit. If that sounds familiar, you have probably come across {n}.',
    foco:[['fa-heart-pulse','Heart health','Positioned as daily support for heart wellness.'],['fa-person-walking','Circulation','A common concern for people looking at this category.'],['fa-fish','Nutrients','Check which nutrients and extracts the label lists.'],['fa-user-doctor','Keep your medication','Never stop a prescribed medication on your own.']]},
  articulacao:{cor:'#b5651d',ic:'fa-person-walking',tema:'Joint Support Formula',lead:'Stiff knees in the morning, stairs that feel longer than they used to, a favorite activity you have started to skip. If that sounds familiar, you have probably come across {n}.',
    foco:[['fa-person-walking','Mobility','Positioned as daily support for joint comfort.'],['fa-sun','Mornings','Stiffness after rest is a common concern in this category.'],['fa-capsules','Ingredients','Check which compounds the label lists.'],['fa-user-doctor','Ask your doctor','Swelling or sharp pain is worth a medical check.']]},
  sono:{cor:'#3b4fa0',ic:'fa-moon',tema:'Sleep Support Formula',lead:'Lying awake at 2 a.m., waking up more tired than when you went to bed, coffee doing the work sleep should be doing. If that sounds familiar, you have probably come across {n}.',
    foco:[['fa-moon','Falling asleep','A common reason people look at this category.'],['fa-bed','Rest','Positioned as support for a calmer night.'],['fa-mobile-screen','Evening habits','Screens and caffeine late in the day still matter.'],['fa-user-doctor','Ask your doctor','Long-term sleep trouble is worth a medical check.']]},
  energia:{cor:'#d08a00',ic:'fa-bolt',tema:'Energy and Wellness Supplement',lead:'Afternoons that drag, a to-do list that feels heavier every week, the sense that your body is not keeping up. If that sounds familiar, you have probably come across {n}.',
    foco:[['fa-bolt','Energy','What many people in this category say they are looking for.'],['fa-shield-heart','Overall wellness','Positioned as daily support for the body.'],['fa-bed','Sleep','Rest still does much of the work.'],['fa-user-doctor','Ask your doctor','Ongoing fatigue is worth a medical check.']]},
  ecom:{cor:'#1e7ba7',ic:'fa-box-open',tema:'Product',lead:'You saw {n} online and want to know what you actually get before you order. We read the product page, the price table and the return policy so you can decide with the facts in front of you.',
    foco:[['fa-box-open','What comes in the box','Check the list on the seller page.'],['fa-ruler','Size and specs','Compare them with what you need.'],['fa-truck','Shipping','Delivery time and cost stated by the seller.'],['fa-rotate-left','Returns','Read the return terms before you order.']]},
  outros:{cor:'#1e7ba7',ic:'fa-capsules',tema:'Daily Supplement',lead:'You keep seeing {n} and want to know what is really inside before you order. We read the label, the order page and the refund policy so you can decide with the facts in front of you.',
    foco:[['fa-capsules','Daily routine','Taken daily, as the label directs.'],['fa-flask','Ingredients','Check which nutrients and extracts the label lists.'],['fa-heart','Habits','Supplements work alongside diet, sleep and activity.'],['fa-user-doctor','Ask your doctor','Especially if you take medication.']]},
};

const MESES=['January','February','March','April','May','June','July','August','September','October','November','December'];
const num=v=>{const x=parseFloat(String(v??'').replace(',','.').replace(/[^0-9.]/g,''));return Number.isFinite(x)&&x>0&&x<10000?x:null};
const din=v=>'$'+(Math.round(v*100)%100?v.toFixed(2):String(Math.round(v)));
const imgOk=u=>/^https:\/\/[^\s"'<>]+$/i.test(String(u||'').trim());

// dados que o afiliado tira da página do produtor (tudo opcional)
export function limparDados(d={}){
  const ingr=String(d.ingr||'').split(/[,;\n]+/).map(x=>x.replace(/\s+/g,' ').trim()).filter(Boolean).slice(0,24).map(x=>x.slice(0,60));
  const dias=Math.round(num(d.dias)||0);
  const q1=Math.round(num(d.q1)||1);
  return{img:imgOk(d.img)?String(d.img).trim():'',q1:q1>=1&&q1<=2?q1:1,p1:num(d.p1),p3:num(d.p3),p6:num(d.p6),dias:dias>0&&dias<=365?dias:null,
    dose:String(d.dose||'').replace(/\s+/g,' ').trim().slice(0,140),ingr};
}

export function htmlPagina({nome,link,site,tipo,campo,ano,mes,nicho,dados}){
  const nm=String(nome||'').trim()||'Product',n=esc(nm);
  const L=String(link||'').trim(),href=esc(L||'#where-to-buy');
  const y=ano||new Date().getFullYear(),mz=MESES[mes!=null?mes:new Date().getMonth()];
  const st=String(site||'').trim()?esc(String(site).trim()):'';
  const nutra=tipo!=='ecommerce';
  const k=nicho||(nutra?nichoDe(nm,(S.meta||{})[nm]||{}):'ecom');
  const T=NI[k]||NI.outros,cor=T.cor,D=limparDados(dados||{});
  let host='';try{host=new URL(L).hostname}catch(e){}
  const script=host?scriptPresell(campoRede(L,campo),host):'';
  const a=(txt,cls='btn')=>`<a class="${cls}" href="${href}" rel="nofollow sponsored noopener" target="_blank">${txt}</a>`;
  const fill=(t,dica)=>`<div class="fill"><b>Add before you publish:</b> ${esc(t)}<br><small>${esc(dica)}</small></div>`;
  const lead=esc(T.lead).replace(/\{n\}/g,n);
  const tema=esc(T.tema);
  const P=[[D.q1,D.p1],[3,D.p3],[6,D.p6]].filter(x=>x[1]);
  const menor=P.length?P.reduce((m,x)=>x[1]<m[1]?x:m):null;
  const unid=nutra?'bottle':'unit',unids=nutra?'bottles':'units';
  const marca=st||`${n} Review`;
  const autor=st?`${st} Editorial Team`:'Our Editorial Team';
  const checks=[
    D.dose?`Suggested use: ${esc(D.dose)}`:nutra?'Label, serving and ingredients reviewed':'Product page and specs reviewed',
    menor?`From ${din(menor[1])} per ${unid} on the ${menor[0]}-${unid} package`:'Prices and packages compared',
    D.dias?`${D.dias}-day refund window, according to the seller`:'Refund terms explained before you order'];
  const verdict=`${n} is ${nutra?`${um(T.tema)} ${T.tema.toLowerCase()} sold online by its manufacturer`:'a product sold online by its seller'}${D.ingr.length?`, with ${D.ingr.length} ${D.ingr.length===1?'ingredient':'ingredients'} listed on the label`:''}${menor?`, and the price drops to ${din(menor[1])} per ${unid} on the ${menor[0]}-${unid} package`:''}. It may suit adults who want to add it to a ${nutra?'daily wellness routine':'routine'} and who read the ${nutra?'label':'product details'} first${D.dias?`, and the ${D.dias}-day refund window lowers the cost of trying it`:''}. Results vary from person to person, so use this review to decide with the facts in front of you.`;
  const cards=[
    [nutra?'fa-capsules':'fa-box-open',nutra?'Daily use':'How it is used',D.dose||'As the label directs'],
    ['fa-flask',nutra?'Ingredients':'Specs',D.ingr.length?`${D.ingr.length} listed on the label`:'Listed on the seller page'],
    ['fa-store','Where it is sold',"The manufacturer's website"],
    ['fa-rotate-left','Refund policy',D.dias?`${D.dias} days, per the seller`:'Stated at checkout']];
  const ingrH=D.ingr.length
    ?`<div class="chips">${D.ingr.map(x=>`<span><i class="fa-solid fa-check"></i>${esc(x)}</span>`).join('')}</div><p class="small muted">Copied from the ${nutra?'Supplement Facts label':'product page'} on the manufacturer's website. Amounts per serving are on the label.</p>`
    :fill(nutra?'the ingredient list from the Supplement Facts label':'the main specs and what comes in the box',"Copy it from the seller page. Do not guess: a wrong ingredient is a reason for the page to be rejected.");
  const precoH=P.length
    ?`<div class="prices">${P.map(([q,v])=>{const best=menor&&q===menor[0]&&P.length>1;return`<div class="price-card${best?' top':''}">${best?'<span class="tag">Lowest price per '+unid+'</span>':''}<p class="q">${q} ${q===1?unid:unids}</p><div class="big">${din(v)}<small>/${unid}</small></div><p class="tot">${din(v*q)} total, before shipping and taxes</p>${a(`Choose ${q} ${q===1?Cap(unid):Cap(unids)}`,'btn w')}</div>`}).join('')}</div>
      <p class="small muted text-center">Prices taken from the manufacturer's order page and may change. The checkout shows the final total, shipping included, before you pay.</p>`
    :fill('the price of each package (smallest, 3 and 6 '+unids+')','Copy them from the order page. The checkout shows the final total before the buyer pays.');
  const refundH=D.dias
    ?`<p>According to the seller, ${n} comes with a ${D.dias}-day refund policy. That gives you time to see whether it fits your routine. Read the terms on the checkout page before you order: some sellers ask you to send back the ${unids}, empty or not, and return shipping is not always refunded.</p>`
    :`<p>Most sellers in this category offer a refund window. Read the refund terms on the checkout page before you order: some sellers ask you to send back the ${unids}, empty or not, and return shipping is not always refunded.</p>${fill('the number of days of the refund policy','It is on the seller page or in the footer of the checkout.')}`;
  const faq=[
    [`What is ${nm}?`,`${nm} is ${nutra?`a dietary supplement positioned as ${um(T.tema)} ${T.tema.toLowerCase()}`:'a product'} sold online through the manufacturer's website.${D.dose?` The suggested use is ${D.dose}.`:''}`],
    [`What is inside ${nm}?`,D.ingr.length?`According to the label: ${D.ingr.join(', ')}. Check the label for the amount of each one.`:`The full list is on the ${nutra?'Supplement Facts label':'product page'} on the manufacturer's website. Check it before you order, especially if you have allergies.`],
    [`How much does ${nm} cost?`,P.length?`On the manufacturer's order page: ${P.map(([q,v])=>`${q} ${q===1?unid:unids} at ${din(v)} each`).join(', ')}. Prices can change, so check the checkout total before you pay.`:"The current prices and packages are on the manufacturer's order page. The checkout shows the final total before you pay."],
    [`Does ${nm} work?`,'Results vary from person to person, and no review can tell you how it will work for you. Look at the label, the price and the refund policy, and decide whether a trial makes sense for you.'],
    [`Is ${nm} safe for me?`,nutra?'Talk to your doctor before you start any new supplement, especially if you are pregnant or nursing, take medication or have a medical condition. Follow the directions on the label.':'Read the safety notes and the instructions that come with the product before you use it.'],
    [`Can I get my money back?`,D.dias?`The seller states a ${D.dias}-day refund policy. Read the return terms on the checkout page before you order.`:'The seller states its refund policy on the checkout page. Read the terms before you order.'],
    [`Where can I buy ${nm}?`,"Through the manufacturer's website. Buying there means the seller's refund policy applies to your order. Listings on other marketplaces may come from third parties."]];
  const ld={'@context':'https://schema.org','@graph':[
    {'@type':'Article',headline:`${nm} Review ${y}: What's Really Inside This ${T.tema}?`,datePublished:`${y}-${String((mes!=null?mes:new Date().getMonth())+1).padStart(2,'0')}-01`,author:{'@type':'Organization',name:st?String(site).trim()+' Editorial Team':'Editorial Team'}},
    {'@type':'FAQPage',mainEntity:faq.map(([q,r])=>({'@type':'Question',name:q,acceptedAnswer:{'@type':'Answer',text:r}}))}]};
  const toc=[['what-is','What is '+n+'?'],['ingredients',nutra?"What's on the label":"What's in the box"],['how-it-works','What people look for'],['pros-cons','Pros and cons'],['how-to-use','How to use it'],['price','Price and packages'],['refund','Refund policy'],['where-to-buy','Where to buy'],['faq','FAQ']];
  return`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${n} Review ${y}: Ingredients, Price &amp; What to Know Before You Buy</title>
<meta name="description" content="An honest ${n} review: what is on the label, how to use it, package prices, the refund policy and who it may suit.">
<meta name="robots" content="index, follow, max-image-preview:large">
<meta property="og:type" content="article">
<meta property="og:title" content="${n} Review ${y}: What's Really Inside This ${tema}?">
${D.img?`<meta property="og:image" content="${esc(D.img)}">\n`:''}<meta name="theme-color" content="${cor}">
<link href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css" rel="stylesheet">
<!-- Made with ZenSpy. Dotted boxes mark what only you can add: copy it from the seller page before you publish. -->
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g,'\\u003c')}</script>
<style>
:root{--c:${cor};--ink:#0b1b26;--gray:#4a5560;--ice:#f5f8fe;--line:#e1edf4}
*{box-sizing:border-box}html{scroll-behavior:smooth;scroll-padding-top:76px}
body{margin:0;font:1.05rem/1.65 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;color:var(--ink);background:#fff}
a{color:var(--c)}img{max-width:100%;height:auto}
.wrap{max-width:1080px;margin:0 auto;padding:0 18px}.narrow{max-width:820px;margin:0 auto}
.nav{position:fixed;top:0;left:0;right:0;z-index:20;background:#fff;box-shadow:0 2px 10px rgba(11,27,38,.08)}
.nav .wrap{display:flex;justify-content:space-between;align-items:center;height:60px}
.brand{font-weight:800;color:var(--ink);text-decoration:none;font-size:1.15rem}.brand span{color:var(--c)}
.btn{display:inline-block;background:var(--c);color:#fff;font-weight:700;text-decoration:none;border-radius:50px;padding:.8rem 1.6rem;box-shadow:0 6px 18px rgba(11,27,38,.18);text-align:center}
.btn:hover{filter:brightness(1.08)}.btn.sm{padding:.45rem 1rem;font-size:.9rem;box-shadow:none}.btn.lg{font-size:1.1rem;padding:1rem 2rem}.btn.w{display:block;width:100%}
.disc{background:#f3f4f6;color:#4b5563;font-size:.8rem;text-align:center;padding:6px 12px;margin-top:60px}
.hero{background:linear-gradient(160deg,#fff 0%,var(--ice) 55%,color-mix(in srgb,var(--c) 22%,#fff) 100%);padding:40px 0 56px}
.hero .grid{display:grid;grid-template-columns:7fr 5fr;gap:32px;align-items:center}
.eyebrow{color:var(--c);font-weight:700;font-size:.8rem;text-transform:uppercase;letter-spacing:.4px;margin:0 0 .5rem}
h1{font-weight:800;font-size:clamp(1.8rem,4vw,2.7rem);line-height:1.2;margin:0 0 .6rem}
.by{color:var(--gray);font-size:.92rem;margin:0 0 1rem}.lead{font-size:1.15rem}
.checks{list-style:none;padding:0;margin:0 0 1.4rem}.checks li{margin:.35rem 0}.checks i{color:var(--c);margin-right:.5rem}
.photo{text-align:center}.photo img{max-height:420px}
.ph{border:2px dashed color-mix(in srgb,var(--c) 45%,#fff);border-radius:18px;padding:48px 20px;color:var(--gray);background:#fff}.ph i{font-size:3.2rem;color:var(--c);display:block;margin-bottom:.6rem}
.verdict{background:#fff;border-left:6px solid var(--c);border-radius:12px;padding:1.2rem 1.5rem;box-shadow:0 6px 24px rgba(11,27,38,.08);margin-top:36px}
.verdict p{margin:0}.verdict .t{font-weight:800;margin-bottom:.3rem}
section{padding:56px 0}section.alt{background:var(--ice)}
h2{font-weight:800;font-size:clamp(1.5rem,3vw,2rem);line-height:1.25;margin:0 0 1rem}h2 i{color:var(--c);margin-right:.45rem}.center{text-align:center}
.toc{padding:28px 0}.toc a{display:block;padding:.35rem 0;text-decoration:none;color:var(--ink);border-bottom:1px dashed #d7e6ef}.toc a:hover{color:var(--c)}
.two{display:grid;grid-template-columns:7fr 5fr;gap:28px;align-items:center}
.cards{display:grid;grid-template-columns:1fr 1fr;gap:14px}.cards4{display:grid;grid-template-columns:repeat(4,1fr);gap:16px}.cards3{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}
.card{background:#fff;border:1px solid var(--line);border-radius:14px;padding:1.3rem;box-shadow:0 4px 16px rgba(11,27,38,.05)}
.card p{margin:0}.card .ti{font-weight:700;margin-bottom:.2rem}.card .sm{font-size:.92rem;color:var(--gray)}
.ico{width:46px;height:46px;border-radius:50%;background:color-mix(in srgb,var(--c) 18%,#fff);color:var(--c);display:flex;align-items:center;justify-content:center;font-size:1.2rem;margin-bottom:.7rem;font-weight:800}
.cards3 .ico{margin:0 auto .7rem}.cards3 .card{text-align:center}
.chips{display:flex;flex-wrap:wrap;gap:10px;margin:8px 0 14px}.chips span{background:#fff;border:1px solid var(--line);border-radius:50px;padding:.4rem .9rem;font-size:.95rem}.chips i{color:var(--c);margin-right:.4rem}
.note{background:#fff8e6;border:1px solid #f3dc9c;border-radius:12px;padding:1rem 1.2rem;font-size:.97rem;margin-top:18px}
.fill{border:2px dashed #e0b84a;background:#fffbea;border-radius:12px;padding:1rem 1.2rem;margin:14px 0;color:#5c4a12}
.small{font-size:.9rem}.muted{color:var(--gray)}
.pc{display:grid;grid-template-columns:1fr 1fr;gap:20px}.pc ul{list-style:none;padding:0;margin:0}.pc li{position:relative;padding-left:1.8rem;margin-bottom:.55rem}
.pc .pro li::before{content:"\\f00c";font-family:"Font Awesome 6 Free";font-weight:900;color:#1a9a5b;position:absolute;left:0}
.pc .con li::before{content:"\\f068";font-family:"Font Awesome 6 Free";font-weight:900;color:#c0392b;position:absolute;left:0}
.prices{display:grid;grid-template-columns:repeat(${Math.max(1,P.length)},minmax(0,300px));gap:22px;justify-content:center;align-items:stretch;margin-top:8px}
.price-card{background:#fff;border:2px solid var(--line);border-radius:18px;padding:1.6rem 1.2rem;text-align:center;position:relative}
.price-card.top{border-color:var(--c);box-shadow:0 14px 36px rgba(11,27,38,.16)}
.price-card .tag{position:absolute;top:-14px;left:50%;transform:translateX(-50%);background:var(--c);color:#fff;font-weight:700;font-size:.78rem;padding:.3rem .9rem;border-radius:50px;white-space:nowrap}
.price-card .q{font-weight:700;margin:0}.big{font-size:2.6rem;font-weight:800;line-height:1.1;margin:.4rem 0}.big small{font-size:1rem;color:var(--gray);font-weight:600}.tot{font-size:.9rem;color:var(--gray)}
.badge{width:140px;height:140px;border-radius:50%;background:radial-gradient(circle,color-mix(in srgb,var(--c) 75%,#fff),var(--c));color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;font-weight:800;text-align:center;margin:auto;box-shadow:0 10px 30px rgba(11,27,38,.2)}
.badge .n{font-size:2.6rem;line-height:1}.ref{display:grid;grid-template-columns:4fr 8fr;gap:24px;align-items:center}
details.q{background:#fff;border:1px solid var(--line);border-radius:12px;margin:10px 0;padding:0 1.1rem}
details.q summary{cursor:pointer;font-weight:700;padding:.9rem 0;list-style:none}details.q summary::after{content:"+";float:right;color:var(--c);font-weight:800}details.q[open] summary::after{content:"\u2212"}
details.q p{margin:0 0 1rem}
footer{background:var(--ink);color:#c9d6de;font-size:.88rem;padding:44px 0 96px}footer a{color:#fff}footer h3{font-size:1rem;color:#fff;margin:1.2rem 0 .3rem}
footer details{border-top:1px solid #23384a;padding:.7rem 0}footer summary{cursor:pointer;color:#fff;font-weight:600}
.mbar{position:fixed;left:0;right:0;bottom:0;z-index:20;background:#fff;box-shadow:0 -4px 16px rgba(11,27,38,.15);padding:.6rem .8rem;display:none}
@media (max-width:820px){.hero .grid,.two,.ref,.pc{grid-template-columns:1fr}.cards4{grid-template-columns:1fr 1fr}.cards3{grid-template-columns:1fr}.prices{grid-template-columns:1fr}.mbar{display:block}.photo{order:-1}.photo img{max-height:280px}.nav .btn{display:none}}
</style>
</head>
<body>
<nav class="nav"><div class="wrap"><a class="brand" href="#top">${n} <span>Review</span></a>${a('Check Price','btn sm')}</div></nav>
<p class="disc">Advertising disclosure: independent review. We may earn a commission if you buy through links on this page, at no extra cost to you.</p>
<header class="hero" id="top"><div class="wrap">
<div class="grid"><div>
<p class="eyebrow"><i class="fa-solid ${T.ic}"></i> Independent Product Review · Updated ${mz} ${y}</p>
<h1>${n} Review ${y}: What's Really Inside This ${tema}?</h1>
<p class="by">By ${esc(autor)} · 7 min read</p>
<p class="lead">${lead} We read the ${nutra?'label':'product page'}, the order page and the refund policy so you can decide with the facts in front of you.</p>
<ul class="checks">${checks.map(c=>`<li><i class="fa-solid fa-circle-check"></i>${c}</li>`).join('')}</ul>
${a(`Check Today's Price on the Manufacturer's Website <i class="fa-solid fa-arrow-right"></i>`,'btn lg')}
</div><div class="photo">${D.img?`<img src="${esc(D.img)}" alt="${n} ${nutra?'bottles':'product photo'}" width="420" height="420" fetchpriority="high">`:`<div class="ph"><i class="fa-solid ${nutra?'fa-prescription-bottle':'fa-box-open'}"></i><b>Product photo</b><br><small>Add the bottle or package image from the seller page.</small></div>`}</div></div>
<div class="verdict"><p class="t">Quick verdict</p><p>${verdict}</p></div>
</div></header>
<section class="toc"><div class="wrap"><div class="narrow"><p><b><i class="fa-solid fa-list" style="color:var(--c)"></i> In this review</b></p>${toc.map(([id,t])=>`<a href="#${id}">${t}</a>`).join('')}</div></div></section>
<section class="alt" id="what-is"><div class="wrap"><div class="two"><div>
<h2><i class="fa-solid ${T.ic}"></i>What is ${n}?</h2>
<p>${n} is ${nutra?`a dietary supplement sold online by its manufacturer and positioned as ${um(T.tema)} ${tema.toLowerCase()}`:'a product sold online by its seller'}. ${D.dose?`The label suggests ${esc(D.dose)}.`:''} It is meant for adults who want to add it to their daily routine${nutra?', not as a replacement for medical care':''}.</p>
<p>As with any ${nutra?'supplement':'product'}, experiences vary from person to person. ${nutra?'It is meant to sit alongside good habits: balanced meals, movement, sleep and regular checkups with your doctor.':'Check the specs and the return policy against what you need before you order.'}</p>
<p>This site is not run by the maker of ${n}. We only describe what we could check on the ${nutra?'label':'product page'} and the order page.</p>
</div><div class="cards">${cards.map(([ic,t,s])=>`<div class="card"><div class="ico"><i class="fa-solid ${ic}"></i></div><p class="ti">${esc(t)}</p><p class="sm">${esc(s)}</p></div>`).join('')}</div></div></div></section>
<section id="ingredients"><div class="wrap"><div class="narrow">
<h2><i class="fa-solid fa-flask"></i>${nutra?`What's on the ${n} Label`:`What You Get With ${n}`}</h2>
<p>${nutra?'Here is what the manufacturer lists on the Supplement Facts label.':'Here is what the seller lists on the product page.'}</p>
${ingrH}
<div class="note"><i class="fa-solid fa-circle-info"></i> ${nutra?'Read the full label before you buy, especially if you take medication, are pregnant or nursing, or have allergies.':'Check the size, materials and what comes in the box before you buy.'}</div>
</div></div></section>
<section class="alt" id="how-it-works"><div class="wrap">
<h2 class="center"><i class="fa-solid fa-magnifying-glass"></i>What People Look For in ${um(T.tema)} ${tema}</h2>
<p class="center muted narrow">These are the points most buyers in this category compare. They describe what the product is positioned for, not a promised result.</p>
<div class="cards4">${T.foco.map(([ic,t,s])=>`<div class="card"><div class="ico"><i class="fa-solid ${ic}"></i></div><p class="ti">${esc(t)}</p><p class="sm">${esc(s)}</p></div>`).join('')}</div>
<p class="center" style="margin-top:26px">${a(`Learn More About ${n}`)}</p>
</div></section>
<section id="pros-cons"><div class="wrap">
<h2 class="center"><i class="fa-solid fa-scale-balanced"></i>${n} Pros and Cons</h2>
<div class="pc">
<div class="card pro"><p class="ti" style="color:#1a9a5b">What we like</p><ul>
${D.ingr.length?`<li>Clear ingredient list on the label (${D.ingr.length} items)</li>`:''}${D.dose?`<li>Simple routine: ${esc(D.dose)}</li>`:''}${menor&&P.length>1?`<li>Lower price per ${unid} on the ${menor[0]}-${unid} package (${din(menor[1])})</li>`:''}${D.dias?`<li>${D.dias}-day refund window, according to the seller</li>`:''}
<li>Sold directly by the manufacturer, so the seller's refund policy applies</li><li>The checkout shows the full total before you pay</li></ul></div>
<div class="card con"><p class="ti" style="color:#c0392b">What to keep in mind</p><ul>
<li>Results vary from person to person</li><li>Sold online only, through the manufacturer's website</li>${nutra?'<li>Not a replacement for medical care or a balanced diet</li>':''}<li>Prices and stock can change without notice</li>${D.dias?'<li>Read the return conditions: shipping is not always refunded</li>':''}</ul></div>
</div></div></section>
<section class="alt" id="how-to-use"><div class="wrap">
<h2 class="center"><i class="fa-solid fa-list-check"></i>How to Use ${n}</h2>
<div class="cards3">
<div class="card"><div class="ico">1</div><p class="ti">${nutra?'Follow the label':'Read the instructions'}</p><p class="sm">${D.dose?esc(D.dose[0].toUpperCase()+D.dose.slice(1))+', as the label suggests.':nutra?'Take the serving printed on the label and do not go beyond it.':'Set it up as the seller describes.'}</p></div>
<div class="card"><div class="ico">2</div><p class="ti">Make it a routine</p><p class="sm">${nutra?'Supplements are meant to be used consistently, at about the same time each day.':'Use it as described for a fair trial.'}</p></div>
<div class="card"><div class="ico">3</div><p class="ti">${nutra?'Check in with your doctor':'Keep your receipt'}</p><p class="sm">${nutra?'Especially if you take medication, are pregnant or nursing, or have a medical condition.':'You will need the order details if you use the return policy.'}</p></div>
</div></div></section>
<section id="price"><div class="wrap">
<h2 class="center"><i class="fa-solid fa-tags"></i>${n} Price and Packages</h2>
${precoH}
</div></section>
<section class="alt" id="refund"><div class="wrap"><div class="ref">
<div class="badge">${D.dias?`<span class="n">${D.dias}</span><span>DAY</span><span class="small">refund window</span>`:'<i class="fa-solid fa-rotate-left" style="font-size:2.6rem"></i><span class="small" style="margin-top:.4rem">refund policy</span>'}</div>
<div><h2>${n} Refund Policy</h2>${refundH}${a(D.dias?`Try ${n} With the ${D.dias}-Day Policy`:`See the Refund Terms`)}</div>
</div></div></section>
<section id="where-to-buy"><div class="wrap"><div class="narrow center">
<h2><i class="fa-solid fa-cart-shopping"></i>Where to Buy ${n}</h2>
<p>${n} is sold through the manufacturer's website. Buying there means the seller's refund policy applies to your order, and you see the current packages and the final total before you pay. Listings on other marketplaces may come from third parties.</p>
${a(`Go to the ${n} Website <i class="fa-solid fa-arrow-right"></i>`,'btn lg')}
</div></div></section>
<section class="alt" id="faq"><div class="wrap"><div class="narrow">
<h2 class="center"><i class="fa-solid fa-circle-question"></i>${n} FAQ</h2>
${faq.map(([q,r])=>`<details class="q"><summary>${esc(q)}</summary><p>${esc(r)}</p></details>`).join('\n')}
</div></div></section>
<section><div class="wrap"><div class="narrow center">
<h2>Ready to Decide?</h2>
<p>You have the ${nutra?'label':'details'}, the prices and the refund terms. If ${n} fits what you are looking for, the manufacturer's website shows today's packages and the final total.</p>
${a(`Check the ${n} Price <i class="fa-solid fa-arrow-right"></i>`,'btn lg')}
</div></div></section>
<footer><div class="wrap"><div class="narrow">
<h3>Affiliate Disclosure</h3>
<p>${st||'This site'} is an independent review site and is not run by the maker of ${n}. When you buy through links on this page we may earn a commission from the seller. This does not change the price you pay.</p>
${nutra?`<h3>Health Disclaimer</h3><p>These statements have not been evaluated by the Food and Drug Administration. This product is not intended to diagnose, treat, cure or prevent any disease. The information on this page is for general education and is not medical advice. Consult your doctor before using any supplement. Individual results vary.</p>`:`<h3>Disclaimer</h3><p>The information on this page is for general education. Check the product details and the return policy on the seller's website before you buy.</p>`}
<details id="privacy"><summary><a href="#privacy">Privacy Policy</a></summary><p>This site does not ask you for personal information. Links to the seller may carry a tracking code so the seller can credit this site for a purchase. On the seller's website, its own privacy policy applies.</p></details>
<details id="terms"><summary><a href="#terms">Terms of Use</a></summary><p>The content on this site is provided as is, for information only. Prices, offers and policies belong to the seller and may change. We are not responsible for orders placed on third-party websites.</p></details>
<details id="contact"><summary><a href="#contact">Contact</a></summary><p>Questions or corrections about this review: use the contact details of the site that publishes this page.</p></details>
<p style="margin-top:1.2rem">© ${y} ${marca}</p>
</div></div></footer>
<div class="mbar">${a(`Check ${n} Price`,'btn w')}</div>
${script}
</body>
</html>
`;
}
const Cap=s=>s[0].toUpperCase()+s.slice(1);
const um=t=>/^[aeiou]/i.test(t)?'an':'a';

// Campos opcionais que o afiliado copia da página do produtor (mesmos no kit e na campanha em 60 s).
export function camposPagina(p,v={}){
  const i=(id,rot,ph,val,extra='')=>`<label>${rot}<input id="${p}${id}" ${extra} placeholder="${ph}" autocomplete="off" spellcheck="false" value="${esc(val==null?'':val)}"></label>`;
  return`<details class="pgdados"><summary>Dados da página do produtor <small>(opcional, deixa a página completa)</small></summary>
   <p class="cnote">Copia da página de vendas ou do rótulo. O que ficar vazio sai pontilhado na página, pra você completar depois. Não chuta: dado errado derruba a página na revisão.</p>
   <div class="convg">${i('Img','Foto do produto <small>(link https da imagem)</small>','https://...',v.img,'type="url" inputmode="url"')}${i('Dose','Modo de uso <small>(como no rótulo)</small>','1 capsule a day with water',v.dose)}</div>
   <div class="convg pg3">${i('Q1','Frascos no pacote menor','1',v.q1,'inputmode="numeric"')}${i('P1','Preço por frasco nele (US$)','69',v.p1,'inputmode="decimal"')}${i('P3','Preço por frasco no de 3','59',v.p3,'inputmode="decimal"')}${i('P6','Preço por frasco no de 6','49',v.p6,'inputmode="decimal"')}${i('Dias','Garantia (dias)','60',v.dias,'inputmode="numeric"')}</div>
   <label class="pgingr">Ingredientes do rótulo <small>(separados por vírgula)</small><textarea id="${p}Ingr" rows="2" placeholder="Zinc, Vitamin C, Lutein...">${esc(Array.isArray(v.ingr)?v.ingr.join(', '):v.ingr||'')}</textarea></label></details>`;
}
export function lerCampos(p){
  const g=id=>(($(p+id)||{}).value||'').trim();
  return{img:g('Img'),dose:g('Dose'),q1:g('Q1'),p1:g('P1'),p3:g('P3'),p6:g('P6'),dias:g('Dias'),ingr:g('Ingr')};
}
export function baixarPagina(n,html){
  const slug=String(n).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'produto';
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));a.download=`${slug}-review.html`;
  document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000);
}
const faltam=d=>{const D=limparDados(d),f=[];if(!D.img)f.push('foto');if(!D.p1&&!D.p3&&!D.p6)f.push('preços');if(!D.dias)f.push('garantia');if(!D.ingr.length)f.push('ingredientes');return f};
export const avisoFalta=d=>{const f=faltam(d);return f.length?`Página baixada. Ficou pontilhado pra completar: ${f.join(', ')}.`:'Página baixada, completa. É só subir na tua hospedagem.'};

export function caixaPagina(n){
  const v=S.pgLink&&S.pgLink[n]||{};
  return`<div class="kbox"><h4>Página de review pronta (.html)</h4>
   <p>Presell de review em inglês no formato das que aprovam e convertem em saúde: topo com a chamada e a foto, veredito, rótulo, prós e contras, preços em cards, garantia, perguntas frequentes e botão fixo no celular. O texto já vem no tema do produto e dentro das regras do Google Ads (aviso de afiliado, aviso da FDA, privacidade, termos, sem promessa e sem contador), com o script da ponte de conversões.</p>
   <div class="convg"><label>Link de afiliado<input id="kPgL" type="url" inputmode="url" placeholder="https://..." autocomplete="off" spellcheck="false" value="${esc(v.link||'')}"></label><label>Nome do teu site <small>(opcional)</small><input id="kPgS" autocomplete="off" value="${esc(v.site||'')}"></label></div>
   ${camposPagina('kPg',v)}
   <p class="kcsv"><button type="button" class="kbtn" id="kPgB">⬇ baixar página (.html)</button></p>
   <div id="kPgR" aria-live="polite"></div>
   <p class="cnote">Sem nota em estrelas e sem depoimento: o Google pede prova pra isso, e inventar derruba a conta. Na ClickBank o script usa o extclid; em outra rede, usa o campo que estiver na ponte de conversões.</p></div>`;
}

export function ligarPagina(n,tipo){
  const b=$('kPgB');if(!b)return;
  b.onclick=()=>{
    const link=(($('kPgL')||{}).value||'').trim(),site=(($('kPgS')||{}).value||'').trim().slice(0,60);
    if(!linkOk(link)){toast('Cola o teu link de afiliado começando com https://.');return}
    const dados=lerCampos('kPg');
    S.pgLink=S.pgLink||{};S.pgLink[n]={link,site,...dados};save('zs_pglink',S.pgLink);
    const html=htmlPagina({nome:n,link,site,tipo,campo:($('kCvP')||{}).value,dados});
    const out=$('kPgR');if(out)out.innerHTML=`<p class="cnote">A página baixada passou pelo radar de política do ZenSpy:</p>`+htmlRadar(radar(html,n));
    baixarPagina(n,html);toast(avisoFalta(dados));
  };
}
