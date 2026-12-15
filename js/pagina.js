// Página de review pronta, no padrão das presells de review que convertem no Google Ads pra saúde (modelo:
// review de produto nutra pros EUA): barra fixa com o botão, topo com a chamada e a foto, veredito, índice,
// "o que é", rótulo, pra que serve o tipo de produto, prós e contras, como usar, preços em cards, garantia,
// onde comprar, FAQ e rodapé com aviso de afiliado, aviso da FDA, privacidade, termos e contato. No celular,
// botão fixo embaixo. O texto muda com o nicho do produto (o ZenSpy já sabe qual é).
// Preço, pacotes, rótulo, modo de uso, garantia, selos e foto vêm da ficha que o robô lê na página pública do
// produtor (robo/ficha.py); o que não estava lá o texto contorna, sem buraco nem colchete. Sem nota em estrelas, sem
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
const txt=(v,max)=>String(v??'').replace(/\s+/g,' ').trim().slice(0,max);
const lista=(v,max,tam)=>(Array.isArray(v)?v:String(v||'').split(/[,;\n]+/)).map(x=>txt(x,tam)).filter(Boolean).slice(0,max);
// frase do produtor com promessa não entra (o robô já filtra; aqui é a segunda trava)
const PROMESSA=/\b(cure[sd]?|treat(s|ed|ment)?|heal(s|ed)?|reverse[sd]?|guarantee[sd]? (results?|to)|miracle|diabetes|cancer|alzheimer|disease|fda[- ]approved|clinically proven|risk[- ]free|no side effects|official)\b|!/i;

// Ficha lida pelo robô na página do produtor (sinais.ficha em paginas_produtor) + o que o afiliado ajustar à mão.
// Ajuste vence a ficha; campo vazio no ajuste não apaga a ficha. Tudo limpo e com teto.
export function limparDados(d={}){
  const pac=[];
  for(const p of Array.isArray(d.pacotes)?d.pacotes:[]){
    const q=Math.round(num(p&&p.q)||0),pg=num(p&&p.pg);if(!q||q>12||!pg||pac.some(x=>x.q===q))continue;
    const tot=num(p.total);pac.push({q,pg,total:tot&&tot>=pg?tot:Math.round(pg*q*100)/100,frete:!!p.frete_gratis});
  }
  // ajuste manual (pacote menor de 1 ou 2, 3 e 6), mesmo formato de antes
  const q1=Math.round(num(d.q1)||1)===2?2:1;
  for(const[q,v]of[[q1,d.p1],[3,d.p3],[6,d.p6]]){const pg=num(v);if(!pg)continue;const i=pac.findIndex(x=>x.q===q);const novo={q,pg,total:Math.round(pg*q*100)/100,frete:i>=0?pac[i].frete:false};if(i>=0)pac[i]=novo;else pac.push(novo)}
  pac.sort((a,b)=>a.q-b.q);
  const dias=Math.round(num(d.dias??d.garantia_dias)||0);
  const cheio=num(d.preco_cheio);
  const desc=lista(d.descricao,3,260).filter(s=>s.length>=40&&!PROMESSA.test(s));
  return{img:imgOk(d.img||d.imagem)?String(d.img||d.imagem).trim():'',pacotes:pac.slice(0,4),
    cheio:cheio&&pac.length&&cheio>Math.max(...pac.map(p=>p.pg))?cheio:null,
    dias:dias>0&&dias<=365?dias:null,dose:txt(String(d.dose||'').replace(/\s*\(\d+\)/g,''),160),dica:PROMESSA.test(d.dose_dica||'')?'':Cap(txt(d.dose_dica,160).replace(/^for (the )?best results,?\s*/i,'')),
    porcao:txt(d.porcao,30),ingr:lista(d.ingr??d.ingredientes,24,60),selos:lista(d.selos,8,40).filter(s=>!/fda/i.test(s)),
    contem:lista(d.contem,6,20).map(s=>s.toLowerCase()),desc,frete:!!d.frete_gratis||pac.some(p=>p.frete),
    em:/^\d{4}-\d{2}-\d{2}/.test(d.em||'')?String(d.em).slice(0,10):''};
}
// junta ficha + ajuste: o que o afiliado digitou (não vazio) por cima da ficha
export function dadosDe(ficha,ajuste){
  const o={...(ficha||{})};
  for(const[k,v]of Object.entries(ajuste||{}))if(v!=null&&String(v).trim()!=='')o[k]=v;
  return o;
}

// O que diz cada ingrediente comum, em tom neutro (papel conhecido do nutriente, sem prometer efeito) e a ficha
// do NIH quando existe. Só entra o que está no rótulo do produto.
const ODS=f=>`https://ods.od.nih.gov/factsheets/${f}-HealthProfessional/`;
const ING=[
  [/vitamin a\b|beta[- ]?carotene|retinol/i,'Vitamin A','Vitamin A is important for normal vision, including seeing in low light, and for normal immune function.','VitaminA'],
  [/vitamin c\b|ascorbic/i,'Vitamin C','An antioxidant vitamin that helps protect cells from oxidative stress and supports normal collagen formation.','VitaminC'],
  [/vitamin d\d?\b|cholecalciferol/i,'Vitamin D','Helps the body absorb calcium and supports normal bones, muscles and immune function.','VitaminD'],
  [/vitamin e\b|tocopher/i,'Vitamin E','A fat-soluble antioxidant that helps protect cells from oxidative stress.','VitaminE'],
  [/vitamin k\d?\b/i,'Vitamin K','Involved in normal blood clotting and bone metabolism. Talk to your doctor if you take blood thinners.','VitaminK'],
  [/thiamin|vitamin b1\b/i,'Thiamin (B1)','Helps the body turn food into energy.','Thiamin'],
  [/riboflavin|vitamin b2\b/i,'Riboflavin (B2)','Part of normal energy metabolism and helps maintain normal skin and vision.','Riboflavin'],
  [/niacin|vitamin b3\b/i,'Niacin (B3)','Supports normal energy metabolism.','Niacin'],
  [/pantothen|vitamin b5\b/i,'Pantothenic acid (B5)','Supports normal energy metabolism.','PantothenicAcid'],
  [/vitamin b6\b|pyridox/i,'Vitamin B6','Involved in protein metabolism and normal nervous system function.','VitaminB6'],
  [/biotin/i,'Biotin','A B vitamin involved in energy metabolism. High doses can affect some lab tests, so tell your doctor you take it.','Biotin'],
  [/folate|folic/i,'Folate','A B vitamin needed for normal cell division.','Folate'],
  [/vitamin b12\b|cobalamin/i,'Vitamin B12','Supports normal energy metabolism, red blood cell formation and the nervous system.','VitaminB12'],
  [/zinc/i,'Zinc','Supports normal immune function and is found in high concentration in eye tissue.','Zinc'],
  [/magnesium(?! stearate)/i,'Magnesium','Involved in hundreds of enzyme reactions, including normal muscle and nerve function.','Magnesium'],
  [/selenium/i,'Selenium','A trace mineral that helps protect cells from oxidative stress.','Selenium'],
  [/chromium/i,'Chromium','A trace mineral involved in the normal metabolism of carbohydrates and fats.','Chromium'],
  [/\biron\b/i,'Iron','Helps carry oxygen in the blood. Too much can be harmful, so count every source you take.','Iron'],
  [/calcium/i,'Calcium','The main mineral in bones and teeth.','Calcium'],
  [/potassium/i,'Potassium','Supports normal muscle and nerve function and fluid balance.','Potassium'],
  [/iodine/i,'Iodine','Needed to make thyroid hormones.','Iodine'],
  [/copper/i,'Copper','Helps the body use iron and supports normal connective tissue.','Copper'],
  [/manganese/i,'Manganese','A trace mineral involved in normal bone formation and metabolism.','Manganese'],
  [/omega|fish oil|dha\b|epa\b/i,'Omega-3 fatty acids','Fats that are part of cell membranes throughout the body, including the eyes and brain.','Omega3FattyAcids'],
  [/probiotic|lactobacill|bifidobacter/i,'Probiotics','Live microorganisms similar to those found in the gut and in fermented foods.','Probiotics'],
  [/ashwagandha/i,'Ashwagandha','An herb used in traditional Ayurvedic practice, often taken in the evening.','Ashwagandha'],
  [/lutein|zeaxanthin/i,'Lutein and zeaxanthin','Carotenoids naturally found in the retina and in leafy greens.',''],
  [/bilberry/i,'Bilberry','A berry related to the blueberry, rich in plant pigments called anthocyanins.',''],
  [/saffron/i,'Saffron','A spice from the crocus flower, studied for several uses.',''],
  [/spirulina/i,'Spirulina','A blue-green algae that provides protein, vitamins and pigments such as phycocyanin.',''],
  [/turmeric|curcumin/i,'Turmeric','A spice from the ginger family; curcumin is its best-known compound.',''],
  [/ginger/i,'Ginger','A common kitchen root, used for centuries in traditional practice.',''],
  [/ginkgo/i,'Ginkgo biloba','Leaf extract from one of the oldest tree species. Talk to your doctor if you take blood thinners.',''],
  [/green tea|egcg/i,'Green tea extract','Contains catechins and a small amount of caffeine.',''],
  [/berberine/i,'Berberine','A compound found in several plants, such as barberry.',''],
  [/cinnamon/i,'Cinnamon','A common spice from tree bark.',''],
  [/theanine/i,'L-theanine','An amino acid naturally found in tea leaves.',''],
  [/chamomile/i,'Chamomile','A flower traditionally used in evening teas.',''],
  [/lemon balm/i,'Lemon balm','An herb from the mint family, traditionally used in calming teas.',''],
  [/valerian/i,'Valerian root','An herb traditionally used at bedtime.',''],
  [/melatonin/i,'Melatonin','A hormone the body makes in the evening as part of the sleep and wake cycle.',''],
  [/collagen/i,'Collagen','A protein that is part of skin, joints and connective tissue.',''],
  [/hyaluron/i,'Hyaluronic acid','A substance naturally found in skin and joint fluid.',''],
  [/glucosamine/i,'Glucosamine','A natural compound found in cartilage.',''],
  [/chondroitin/i,'Chondroitin','A natural compound found in cartilage.',''],
  [/\bmsm\b|methylsulfonylmethane/i,'MSM','A sulfur compound found in small amounts in some foods.',''],
  [/coq10|coenzyme q/i,'CoQ10','A compound the body uses in energy production inside cells.',''],
  [/milk thistle|silymarin/i,'Milk thistle','A flowering herb; silymarin is its main group of compounds.',''],
  [/dandelion/i,'Dandelion','A common plant whose root and leaves are used in teas.',''],
  [/garlic/i,'Garlic','A common food plant also sold as a supplement.',''],
  [/hawthorn/i,'Hawthorn','A shrub whose berries and leaves are used in traditional practice.',''],
  [/resveratrol/i,'Resveratrol','A compound found in grape skins and berries.',''],
  [/maca/i,'Maca','A root vegetable from the Andes, usually taken as a powder.',''],
  [/tongkat|eurycoma/i,'Tongkat ali','A shrub root traditionally used in Southeast Asia.',''],
  [/arginine/i,'L-arginine','An amino acid the body uses to make nitric oxide.',''],
  [/citrulline/i,'L-citrulline','An amino acid found in watermelon.',''],
  [/fenugreek/i,'Fenugreek','A seed used in cooking and in traditional practice.',''],
  [/saw palmetto/i,'Saw palmetto','Extract from the berries of a small palm.',''],
  [/nettle/i,'Stinging nettle','A leafy plant used in teas and extracts.',''],
  [/horsetail/i,'Horsetail','A plant naturally rich in silica.',''],
  [/psyllium|inulin|fiber/i,'Fiber','Plant fiber that adds bulk and feeds gut bacteria.',''],
  [/apple cider/i,'Apple cider vinegar','Fermented apple juice, here in supplement form.',''],
  [/caffeine/i,'Caffeine','A stimulant. Count it alongside coffee, tea and energy drinks.',''],
  [/vitamin b\b|b[- ]complex/i,'B vitamins','Support normal energy metabolism.',''],
];
// por nicho, quais ingredientes vêm primeiro nos cartões (os outros seguem na ordem do rótulo)
const PRIO={visao:/vitamin a|zinc|lutein|bilberry|saffron|vitamin c|vitamin e|omega/i,glicose:/chromium|berberine|cinnamon|magnesium/i,
  sono:/magnes|melatonin|theanine|chamomile|valerian|lemon balm|ashwag/i,articulacao:/glucos|chondroitin|msm|collagen|turmeric|hyaluron/i,
  intestino:/probiot|fiber|ginger/i,cerebro:/omega|ginkgo|b12|theanine|b vitamins/i,masculina:/zinc|tongkat|arginine|citrulline|fenugreek|maca|saw palmetto/i,
  beleza:/collagen|biotin|hyaluron|vitamin c/i,coracao:/coq10|omega|garlic|hawthorn|magnes/i,energia:/b12|iron|coq10|b vitamins|caffeine/i,
  emagrecer:/green tea|chromium|fiber|apple|caffeine|berberine/i,nervos:/b12|b6|thiamin|magnes/i,audicao:/magnes|zinc|ginkgo|b12/i,
  bucal:/probiot|vitamin c|vitamin d|zinc/i,feminina:/probiot|vitamin d|calcium|iron|folate/i,detox:/milk thistle|dandelion|fiber/i};
function explicar(ingr,nicho){
  const vistos=new Set(),out=[],resto=[];
  for(const x of ingr){
    const m=ING.find(([rx])=>rx.test(x));
    if(m&&!vistos.has(m[1])){vistos.add(m[1]);out.push(m)}else if(!m)resto.push(x);
  }
  const pr=PRIO[nicho];
  if(pr)out.sort((a,b)=>(pr.test(b[1])?1:0)-(pr.test(a[1])?1:0));
  return{cartoes:out,resto};
}

// o que falta na ficha, pro aviso no ZenSpy (a página não mostra buraco pra quem lê)
export function faltam(d){const D=limparDados(d),f=[];if(!D.img)f.push('foto');if(!D.pacotes.length)f.push('preços');if(!D.dias)f.push('garantia');if(!D.ingr.length)f.push('ingredientes');if(!D.dose)f.push('modo de uso');return f}
// código de rastreamento do assinante (tag do Google Ads, GA4, pixel): entra no <head> do jeito que ele colou
export const limparRastreio=c=>String(c||'').replace(/<\/head>|<\/?html[^>]*>|<\/?body[^>]*>/gi,'').trim().slice(0,20000);

export function htmlPagina({nome,link,site,tipo,campo,ano,mes,nicho,dados,rastreio}){
  const nm=String(nome||'').trim()||'Product',n=esc(nm);
  const L=String(link||'').trim(),href=esc(L||'#where-to-buy');
  const y=ano||new Date().getFullYear(),mi=mes!=null?mes:new Date().getMonth(),mz=MESES[mi];
  const st=String(site||'').trim()?esc(String(site).trim()):'';
  const nutra=tipo!=='ecommerce';
  const k=nicho||(nutra?nichoDe(nm,(S.meta||{})[nm]||{}):'ecom');
  const T=NI[k]||NI.outros,cor=T.cor,D=limparDados(dados||{});
  let host='';try{host=new URL(L).hostname}catch(e){}
  const script=host?scriptPresell(campoRede(L,campo),host):'';
  const rast=limparRastreio(rastreio);
  const a=(t,cls='btn')=>`<a class="${cls}" href="${href}" rel="nofollow sponsored noopener" target="_blank">${t}</a>`;
  const lead=esc(T.lead).replace(/\{n\}/g,n),tema=esc(T.tema);
  const P=D.pacotes,menor=P.length?P.reduce((m,x)=>x.pg<m.pg?x:m):null,mini=P.length?P[0]:null;
  const unid=nutra?'bottle':'unit',unids=nutra?'bottles':'units',U=q=>q===1?unid:unids;
  const caps=(D.porcao.match(/^(\d+)\s+(capsules|tablets|softgels|gummies|pills|veggie caps|strips)/i)||[]);
  const porDia=/\b(one|1|a single)\b[^.]{0,25}(capsule|tablet|softgel|gumm|pill)[^.]{0,30}(daily|a day|per day|each day)|once[- ]daily/i.test(D.dose)?1:/\b(two|2)\b[^.]{0,25}(capsule|tablet|softgel|gumm|pill)/i.test(D.dose)?2:null;
  const diasFr=caps[1]&&porDia?Math.round(+caps[1]/porDia):null;   // dias que um frasco dura
  const fretes=P.filter(p=>p.frete).map(p=>p.q);
  const marca=st||`${n} Review`,autor=st?`${st} Editorial Team`:'Our Editorial Team';
  const visto=D.em?(()=>{const[yy,mm,dd]=D.em.split('-').map(Number);return`${MESES[mm-1]} ${dd}, ${yy}`})():`${mz} ${y}`;
  const fonte=`the manufacturer's website`;
  const sel=D.selos.map(s=>esc(s));
  const {cartoes,resto}=explicar(D.ingr,k);
  const biotina=D.ingr.some(x=>/biotin/i.test(x)),soja=D.contem.includes('soy');
  const doseCap=D.dose?esc(D.dose[0].toUpperCase()+D.dose.slice(1)):'';

  const checks=[
    D.dose?`${doseCap.replace(/\.$/,'')}${D.porcao?` · ${esc(D.porcao)} per ${unid}`:''}`:nutra?'Label, serving and ingredients reviewed':'Product page and specs reviewed',
    menor?`From ${din(menor.pg)} per ${unid} on the ${menor.q}-${unid} package${fretes.includes(menor.q)?', free shipping in the US':''}`:'Packages and checkout total explained',
    D.dias?`${D.dias}-day money-back guarantee, per the manufacturer`:'Refund terms explained before you order'];
  if(sel.length)checks.push(sel.slice(0,4).join(' · '));
  const verdict=`${n} is ${nutra?`${um(T.tema)} ${T.tema.toLowerCase()}`:'a product'}${D.porcao&&porDia?` taken as ${porDia===1?'one':'two'} ${porDia===1?caps[2].replace(/s$/,''):caps[2]} a day`:''}${D.ingr.length?`, with ${D.ingr.length} ingredients listed on the label`:''}, sold online by its manufacturer${menor?` from ${din(menor.pg)} per ${unid}`:''}. It may suit adults who want a simple ${nutra?'daily wellness':'everyday'} habit and who read the ${nutra?'label':'product details'} first${D.dias?`, and the ${D.dias}-day refund window lowers the cost of trying it`:''}. Results vary from person to person.`;
  const cards=[
    [nutra?'fa-capsules':'fa-box-open',nutra?'Daily use':'How it is used',D.dose?doseCap:'As the label directs'],
    [nutra?'fa-prescription-bottle':'fa-box',nutra?'Per bottle':'In the box',D.porcao?`${esc(D.porcao)}${diasFr?`, about a ${diasFr}-day supply`:''}`:'See the product page'],
    ['fa-flask',nutra?'Ingredients':'Specs',D.ingr.length?`${D.ingr.length} on the label${D.contem.length?`, contains ${esc(D.contem.join(', '))}`:''}`:'Listed on the seller page'],
    ['fa-rotate-left','Refund policy',D.dias?`${D.dias} days, per the manufacturer`:'Stated at checkout']];
  const oQue=D.desc.length
    ?`<p>Here is how the manufacturer describes it: <q>${esc(D.desc[0])}</q>${D.desc[1]&&D.desc[1].slice(0,50)!==D.desc[0].slice(0,50)?` It also says: <q>${esc(D.desc[1])}</q>`:''}</p>`
    :`<p>${n} is ${nutra?`a dietary supplement sold online by its manufacturer and positioned as ${um(T.tema)} ${tema.toLowerCase()}`:'a product sold online by its seller'}.${D.dose?` The label suggests ${esc(D.dose.replace(/\.$/,''))}.`:''}</p>`;
  const naoVi=(o)=>`<p class="small muted"><i class="fa-solid fa-circle-info"></i> ${o}</p>`;
  const ingrH=D.ingr.length
    ?`<div class="chips">${D.ingr.map(x=>`<span><i class="fa-solid fa-check"></i>${esc(x)}</span>`).join('')}</div><p class="small muted">From the ${nutra?'Supplement Facts label':'product page'} on ${fonte}, checked ${visto}. Amounts per serving are on the label.${D.contem.length?` <b>Contains ${esc(D.contem.join(', '))}.</b>`:''}</p>`
    :naoVi(`The manufacturer's page did not list the ingredients when we checked (${visto}). Ask the seller for the full label before you order.`);
  const apoio=cartoes.length
    ?`<p class="center muted narrow">${n} does not publish a single secret mechanism. What it offers is a daily mix of ingredients with known roles in the body. Here is what the main ones are known for.</p>
<div class="cards${Math.min(4,Math.max(2,cartoes.slice(0,4).length))===3?'3':'4'}">${cartoes.slice(0,4).map(([,t,s])=>`<div class="card"><div class="ico"><i class="fa-solid fa-leaf"></i></div><p class="ti">${esc(t)}</p><p class="sm">${esc(s)}</p></div>`).join('')}</div>
${cartoes.length>4||resto.length?`<p class="small muted center" style="margin-top:14px">Also on the label: ${esc([...cartoes.slice(4).map(c=>c[1]),...resto].slice(0,14).join(', '))}.</p>`:''}`
    :`<p class="center muted narrow">These are the points most buyers in this category compare. They describe what the product is positioned for, not a promised result.</p>
<div class="cards4">${T.foco.map(([ic,t,s])=>`<div class="card"><div class="ico"><i class="fa-solid ${ic}"></i></div><p class="ti">${esc(t)}</p><p class="sm">${esc(s)}</p></div>`).join('')}</div>`;
  const pros=[
    D.dose&&`Easy routine: ${esc(D.dose.replace(/\.$/,''))}`,
    D.ingr.length&&`Full ingredient list shown on the manufacturer's website (${D.ingr.length} items)`,
    ...D.selos.filter(s=>/usa|vegetarian|vegan|gmp|non-gmo|gluten|third/i.test(s)).slice(0,2).map(s=>esc(s)),
    menor&&P.length>1&&`Price drops to ${din(menor.pg)} per ${unid} on the ${menor.q}-${unid} package`,
    fretes.length&&`Free shipping in the US on the ${fretes.join(' and ')}-${unid} package${fretes.length>1?'s':''}`,
    D.dias&&`${D.dias}-day refund window, per the manufacturer`,
    'The checkout shows the full total before you pay'].filter(Boolean);
  const contras=[
    'Sold online through the manufacturer\'s website',
    mini&&mini.q>1&&`Smallest package is ${mini.q} ${unids}`,
    D.contem.length&&`Contains ${esc(D.contem.join(', '))}`,
    biotina&&'High biotin doses can affect some lab tests',
    'Results vary and take consistent daily use',
    D.dias&&'Read the return conditions: return shipping is not always refunded'].filter(Boolean);
  const suit=[
    nutra?`Adults looking for ${um(T.tema)} ${tema.toLowerCase()} that fits into a simple daily routine`:'People who want to check the specs before they order',
    porDia===1?`People who prefer one ${caps[2]?esc(caps[2].replace(/s$/,'')):'capsule'} a day over several products`:'People who like to read the label before they try something new',
    D.dias?`Anyone who wants to try it with a ${D.dias}-day refund window`:'Anyone who reads the refund terms before ordering'];
  const medico=[
    'You are pregnant or nursing','You are under 18','You have a medical condition or take prescription medication',
    D.contem.length&&`You have an allergy to ${esc(D.contem.join(' or '))}`,
    biotina&&'You have blood tests coming up (biotin can affect some results)'].filter(Boolean);
  const passos=[
    [D.dose?esc(Cap(D.dose.replace(/^take\s+/i,'').replace(/\.$/,'')).split(/ with | before | after /i)[0]):nutra?'Follow the label':'Read the instructions',
      D.dose?doseCap:nutra?'Take the serving printed on the label and do not go beyond it.':'Set it up as the seller describes.'],
    D.dica?['Timing',esc(D.dica)]:['Make it a routine',nutra?'Supplements are meant to be used consistently, at about the same time each day.':'Use it as described for a fair trial.'],
    ['Stay consistent',nutra?'Daily use over several weeks gives you a fair picture. Do not exceed the suggested use. Keep out of reach of children.':'Keep your order details if you need the return policy.']];
  const precoH=P.length
    ?`<p class="small muted center">Prices as shown on the manufacturer's order page on ${visto}. They can change, so confirm the total at checkout.</p>
<div class="prices">${P.map(p=>{const best=menor&&p.q===menor.q&&P.length>1;const sup=diasFr?`${p.q*diasFr}-day supply`:'';
  return`<div class="price-card${best?' top':''}">${best?'<span class="tag">Lowest price per '+unid+'</span>':''}<p class="q">${p.q} ${U(p.q)}${sup?` · ${sup}`:''}</p>${D.cheio?`<p class="was">${din(D.cheio)}</p>`:''}<div class="big">${din(p.pg)}<small>/${unid}</small></div><p class="tot">${din(p.total)} total${p.frete?' · free shipping in the US':' + shipping'}</p>${a(`Choose ${p.q} ${Cap(U(p.q))}`,'btn w')}</div>`}).join('')}</div>`
    :naoVi(`The manufacturer's order page did not show the package prices when we checked (${visto}). The checkout shows the packages and the final total before you pay.`)+`<p class="center">${a(`See Today's ${n} Packages`)}</p>`;
  const refundH=D.dias
    ?`<p>According to the manufacturer, ${n} comes with a ${D.dias}-day money-back guarantee. That gives you time to see whether it fits your routine. Read the terms before you order: some sellers ask you to send back the ${unids}, even empty ones, and return shipping is not always refunded.</p>`
    :`<p>Read the refund terms on the checkout page before you order: some sellers ask you to send back the ${unids}, even empty ones, and return shipping is not always refunded.</p>`;
  const faq=[
    [`What is ${nm}?`,`${nm} is ${nutra?`a dietary supplement positioned as ${um(T.tema)} ${T.tema.toLowerCase()}`:'a product'} sold online through the manufacturer's website.${D.porcao?` Each ${unid} has ${D.porcao}.`:''}`],
    [`What ingredients are in ${nm}?`,D.ingr.length?`According to the label: ${D.ingr.join(', ')}.${D.contem.length?` It contains ${D.contem.join(', ')}.`:''} Check the label for the amount of each one.`:`The full list is on the ${nutra?'Supplement Facts label':'product page'}. Check it before you order, especially if you have allergies.`],
    [`How do I take ${nm}?`,D.dose?`${Cap(D.dose.replace(/\.$/,''))}.${D.dica?' '+D.dica:''}`:'Follow the directions on the label and do not go beyond the suggested use.'],
    [`How much does ${nm} cost?`,P.length?`On the manufacturer's order page (${visto}): ${P.map(p=>`${p.q} ${U(p.q)} at ${din(p.pg)} each (${din(p.total)} total${p.frete?', free shipping in the US':''})`).join('; ')}. Prices can change, so check the checkout total before you pay.`:"The current packages are on the manufacturer's order page. The checkout shows the final total before you pay."],
    [`How long until I notice anything?`,'It varies from person to person, and no review can tell you how it will work for you. Most people give a daily supplement several weeks of consistent use before they judge it.'],
    [`Does ${nm} have side effects?`,nutra?`Talk to your doctor before you start any new supplement, especially if you are pregnant or nursing, take medication or have a medical condition.${D.contem.length?` ${nm} contains ${D.contem.join(', ')}.`:''}${biotina?' Biotin can affect some lab test results.':''}`:'Read the safety notes and instructions that come with the product.'],
    [`Can I get a refund?`,D.dias?`The manufacturer states a ${D.dias}-day money-back guarantee. Read the return terms before you order.`:'The seller states its refund policy on the checkout page. Read the terms before you order.'],
    [`Where can I buy ${nm}?`,"Through the manufacturer's website. Buying there means the seller's refund policy applies to your order. Listings on other marketplaces may come from third parties."]];
  const refs=[...cartoes.filter(c=>c[3]).slice(0,4).map(c=>`<li>NIH Office of Dietary Supplements. ${esc(c[1].replace(/ \(.*\)/,''))}, Fact Sheet for Health Professionals. <a href="${ODS(c[3])}" rel="nofollow noopener" target="_blank">ods.od.nih.gov</a></li>`),
    `<li>${n} ${nutra?'label (Supplement Facts), ':''}order page and refund policy on the manufacturer's website, viewed ${visto}.</li>`];
  const ld={'@context':'https://schema.org','@graph':[
    {'@type':'Article',headline:`${nm} Review ${y}: What's Really Inside This ${T.tema}?`,datePublished:D.em||`${y}-${String(mi+1).padStart(2,'0')}-01`,dateModified:D.em||undefined,author:{'@type':'Organization',name:st?String(site).trim()+' Editorial Team':'Editorial Team'},...(D.img?{image:D.img}:{})},
    {'@type':'FAQPage',mainEntity:faq.map(([q,r])=>({'@type':'Question',name:q,acceptedAnswer:{'@type':'Answer',text:r}}))}]};
  const toc=[['what-is','What is '+n+'?'],['ingredients',nutra?"What's on the label":"What's in the box"],['how-it-works',cartoes.length?'What the ingredients are known for':'What people look for'],['pros-cons','Pros and cons'],['who','Who it may suit'],['how-to-use','How to use it'],['price','Price and packages'],['refund','Refund policy'],['faq','FAQ']];
  const falta=faltam(dados||{});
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
<!-- Made with ZenSpy from the manufacturer's public page${D.em?` (read ${D.em})`:''}.${falta.length?` Not found there: ${falta.map(x=>({foto:'photo','preços':'prices',garantia:'guarantee',ingredientes:'ingredients','modo de uso':'directions'}[x]||x)).join(', ')}.`:''} -->
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g,'\\u003c')}</script>
<style>
:root{--c:${cor};--ink:#0b1b26;--gray:#4a5560;--ice:#f5f8fe;--line:#e1edf4}
*{box-sizing:border-box}html{scroll-behavior:smooth;scroll-padding-top:76px}
body{margin:0;font:1.05rem/1.65 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;color:var(--ink);background:#fff}
a{color:var(--c)}img{max-width:100%;height:auto}q{font-style:italic}
.wrap{max-width:1080px;margin:0 auto;padding:0 18px}.narrow{max-width:820px;margin:0 auto}
.nav{position:fixed;top:0;left:0;right:0;z-index:20;background:#fff;box-shadow:0 2px 10px rgba(11,27,38,.08)}
.nav .wrap{display:flex;justify-content:space-between;align-items:center;height:60px}
.brand{font-weight:800;color:var(--ink);text-decoration:none;font-size:1.15rem}.brand span{color:var(--c)}
.btn{display:inline-block;background:var(--c);color:#fff;font-weight:700;text-decoration:none;border-radius:50px;padding:.8rem 1.6rem;box-shadow:0 6px 18px rgba(11,27,38,.18);text-align:center}
.btn:hover{filter:brightness(1.08)}.btn.sm{padding:.45rem 1rem;font-size:.9rem;box-shadow:none}.btn.lg{font-size:1.1rem;padding:1rem 2rem}.btn.w{display:block;width:100%}
.disc{background:#f3f4f6;color:#4b5563;font-size:.8rem;text-align:center;padding:10px 12px;margin:0}
.hero{margin-top:60px;background:linear-gradient(160deg,#fff 0%,var(--ice) 55%,color-mix(in srgb,var(--c) 22%,#fff) 100%);padding:40px 0 56px}
.hero .grid{display:grid;grid-template-columns:7fr 5fr;gap:32px;align-items:center}
.eyebrow{color:var(--c);font-weight:700;font-size:.8rem;text-transform:uppercase;letter-spacing:.4px;margin:0 0 .5rem}
h1{font-weight:800;font-size:clamp(1.8rem,4vw,2.7rem);line-height:1.2;margin:0 0 .6rem}
.by{color:var(--gray);font-size:.92rem;margin:0 0 1rem}.lead{font-size:1.15rem}
.checks{list-style:none;padding:0;margin:0 0 1.4rem}.checks li{margin:.35rem 0}.checks i{color:var(--c);margin-right:.5rem}
.photo{text-align:center}.photo img{max-height:420px}
.ph{border-radius:22px;padding:56px 20px;color:#fff;background:linear-gradient(150deg,var(--c),color-mix(in srgb,var(--c) 55%,#0b1b26));box-shadow:0 14px 36px rgba(11,27,38,.18)}.ph i{font-size:4rem;display:block;margin-bottom:.8rem;opacity:.9}.ph b{font-size:1.5rem}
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
.small{font-size:.9rem}.muted{color:var(--gray)}
.pc{display:grid;grid-template-columns:1fr 1fr;gap:20px}.pc ul{list-style:none;padding:0;margin:0}.pc li{position:relative;padding-left:1.8rem;margin-bottom:.55rem}
.pc .pro li::before{content:"\\f00c";font-family:"Font Awesome 6 Free";font-weight:900;color:#1a9a5b;position:absolute;left:0}
.pc .con li::before{content:"\\f068";font-family:"Font Awesome 6 Free";font-weight:900;color:#c0392b;position:absolute;left:0}
.pc .doc li::before{content:"\\f0f0";font-family:"Font Awesome 6 Free";font-weight:900;color:var(--c);position:absolute;left:0}
.prices{display:grid;grid-template-columns:repeat(${Math.max(1,P.length)},minmax(0,300px));gap:22px;justify-content:center;align-items:stretch;margin-top:18px}
.price-card{background:#fff;border:2px solid var(--line);border-radius:18px;padding:1.6rem 1.2rem;text-align:center;position:relative}
.price-card.top{border-color:var(--c);box-shadow:0 14px 36px rgba(11,27,38,.16)}
.price-card .tag{position:absolute;top:-14px;left:50%;transform:translateX(-50%);background:var(--c);color:#fff;font-weight:700;font-size:.78rem;padding:.3rem .9rem;border-radius:50px;white-space:nowrap}
.price-card .q{font-weight:700;margin:0}.was{margin:.4rem 0 0;color:var(--gray);text-decoration:line-through}.big{font-size:2.6rem;font-weight:800;line-height:1.1;margin:.2rem 0 .4rem}.big small{font-size:1rem;color:var(--gray);font-weight:600}.tot{font-size:.9rem;color:var(--gray)}
.badge{width:140px;height:140px;border-radius:50%;background:radial-gradient(circle,color-mix(in srgb,var(--c) 75%,#fff),var(--c));color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;font-weight:800;text-align:center;margin:auto;box-shadow:0 10px 30px rgba(11,27,38,.2)}
.badge .n{font-size:2.6rem;line-height:1}.ref{display:grid;grid-template-columns:4fr 8fr;gap:24px;align-items:center}
details.q{background:#fff;border:1px solid var(--line);border-radius:12px;margin:10px 0;padding:0 1.1rem}
details.q summary{cursor:pointer;font-weight:700;padding:.9rem 0;list-style:none}details.q summary::after{content:"+";float:right;color:var(--c);font-weight:800}details.q[open] summary::after{content:"\u2212"}
details.q p{margin:0 0 1rem}.refs{font-size:.9rem;color:var(--gray)}.refs li{margin:.3rem 0}
footer{background:var(--ink);color:#c9d6de;font-size:.88rem;padding:44px 0 32px}footer a{color:#fff}footer h3{font-size:1rem;color:#fff;margin:1.2rem 0 .3rem}
footer details{border-top:1px solid #23384a;padding:.7rem 0}footer summary{cursor:pointer;color:#fff;font-weight:600}
.mbar{position:fixed;left:0;right:0;bottom:0;z-index:20;background:#fff;box-shadow:0 -4px 16px rgba(11,27,38,.15);padding:.6rem .8rem;display:none}
@media (max-width:820px){.hero .grid,.two,.ref,.pc{grid-template-columns:1fr}.cards4{grid-template-columns:1fr 1fr}.cards3{grid-template-columns:1fr}.prices{grid-template-columns:1fr}.mbar{display:block}.disc{padding-bottom:84px}.photo{order:-1}.photo img{max-height:280px}.nav .btn{display:none}}
</style>
${rast?rast+'\n':''}</head>
<body>
<nav class="nav"><div class="wrap"><a class="brand" href="#top">${n} <span>Review</span></a>${a('Check Price','btn sm')}</div></nav>
<header class="hero" id="top"><div class="wrap">
<div class="grid"><div>
<p class="eyebrow"><i class="fa-solid ${T.ic}"></i> Independent Product Review · Updated ${mz} ${y}</p>
<h1>${n} Review ${y}: What's Really Inside This ${tema}?</h1>
<p class="by">By ${esc(autor)} · Facts checked on the manufacturer's website on ${visto} · 7 min read</p>
<p class="lead">${lead} We read the ${nutra?'label':'product page'}, the order page and the refund policy so you can decide with the facts in front of you.</p>
<ul class="checks">${checks.map(c=>`<li><i class="fa-solid fa-circle-check"></i>${c}</li>`).join('')}</ul>
${a(`Check Today's Price on the Manufacturer's Website <i class="fa-solid fa-arrow-right"></i>`,'btn lg')}
</div><div class="photo">${D.img?`<img src="${esc(D.img)}" alt="${n} ${nutra?'bottle':'product photo'}" width="420" height="420" fetchpriority="high">`:`<div class="ph"><i class="fa-solid ${nutra?'fa-prescription-bottle':'fa-box-open'}"></i><b>${n}</b><br><span class="small">${tema}</span></div>`}</div></div>
<div class="verdict"><p class="t">Quick verdict</p><p>${verdict}</p></div>
</div></header>
<section class="toc"><div class="wrap"><div class="narrow"><p><b><i class="fa-solid fa-list" style="color:var(--c)"></i> In this review</b></p>${toc.map(([id,t])=>`<a href="#${id}">${t}</a>`).join('')}</div></div></section>
<section class="alt" id="what-is"><div class="wrap"><div class="two"><div>
<h2><i class="fa-solid ${T.ic}"></i>What is ${n}?</h2>
${oQue}
<p>It is meant for adults who want to add it to their daily routine${nutra?', alongside balanced meals, movement, sleep and regular checkups, not as a replacement for medical care':''}. Experiences vary from person to person.</p>
<p>This site is not run by the maker of ${n}. We only describe what we could check on the ${nutra?'label':'product page'} and the order page.</p>
</div><div class="cards">${cards.map(([ic,t,s])=>`<div class="card"><div class="ico"><i class="fa-solid ${ic}"></i></div><p class="ti">${esc(t)}</p><p class="sm">${s}</p></div>`).join('')}</div></div></div></section>
<section id="ingredients"><div class="wrap"><div class="narrow">
<h2><i class="fa-solid fa-flask"></i>${nutra?`What's on the ${n} Label`:`What You Get With ${n}`}</h2>
<p>${nutra?'Here is what the manufacturer lists on the Supplement Facts label.':'Here is what the seller lists on the product page.'}</p>
${ingrH}
<div class="note"><i class="fa-solid fa-circle-info"></i> ${nutra?'Read the full label before you buy, especially if you take medication, are pregnant or nursing, or have allergies.':'Check the size, materials and what comes in the box before you buy.'}</div>
</div></div></section>
<section class="alt" id="how-it-works"><div class="wrap">
<h2 class="center"><i class="fa-solid fa-magnifying-glass"></i>${cartoes.length?`What the ${n} Ingredients Are Known For`:`What People Look For in ${um(T.tema)} ${tema}`}</h2>
${apoio}
<p class="center" style="margin-top:26px">${a(`Learn More About ${n}`)}</p>
</div></section>
<section id="pros-cons"><div class="wrap">
<h2 class="center"><i class="fa-solid fa-scale-balanced"></i>${n} Pros and Cons</h2>
<div class="pc">
<div class="card pro"><p class="ti" style="color:#1a9a5b">What we like</p><ul>${pros.map(x=>`<li>${x}</li>`).join('')}</ul></div>
<div class="card con"><p class="ti" style="color:#c0392b">What to keep in mind</p><ul>${contras.map(x=>`<li>${x}</li>`).join('')}</ul></div>
</div></div></section>
<section class="alt" id="who"><div class="wrap"><div class="pc">
<div class="card pro"><p class="ti">Who it may suit</p><ul>${suit.map(x=>`<li>${x}</li>`).join('')}</ul></div>
<div class="card doc"><p class="ti">Talk to your doctor first if</p><ul>${medico.map(x=>`<li>${x}</li>`).join('')}</ul></div>
</div></div></section>
<section id="how-to-use"><div class="wrap">
<h2 class="center"><i class="fa-solid fa-list-check"></i>How to Use ${n}</h2>
<div class="cards3">${passos.map(([t,s],i)=>`<div class="card"><div class="ico">${i+1}</div><p class="ti">${t}</p><p class="sm">${s}</p></div>`).join('')}</div>
</div></section>
<section class="alt" id="price"><div class="wrap">
<h2 class="center"><i class="fa-solid fa-tags"></i>${n} Price and Packages</h2>
${precoH}
</div></section>
<section id="refund"><div class="wrap"><div class="ref">
<div class="badge">${D.dias?`<span class="n">${D.dias}</span><span>DAY</span><span class="small">money-back</span>`:'<i class="fa-solid fa-rotate-left" style="font-size:2.6rem"></i><span class="small" style="margin-top:.4rem">refund policy</span>'}</div>
<div><h2>${D.dias?`The ${D.dias}-Day Refund Policy`:`${n} Refund Policy`}</h2>${refundH}${a(D.dias?`Try ${n} With the ${D.dias}-Day Policy`:`See the Refund Terms`)}</div>
</div></div></section>
<section class="alt" id="where-to-buy"><div class="wrap"><div class="narrow center">
<h2><i class="fa-solid fa-cart-shopping"></i>Where to Buy ${n}</h2>
<p>${n} is sold through the manufacturer's website. Buying there means the seller's refund policy applies to your order, and you see the current packages and the final total before you pay. Listings on other marketplaces may come from third parties.</p>
${a(`Go to the ${n} Website <i class="fa-solid fa-arrow-right"></i>`,'btn lg')}
</div></div></section>
<section id="faq"><div class="wrap"><div class="narrow">
<h2 class="center"><i class="fa-solid fa-circle-question"></i>${n} FAQ</h2>
${faq.map(([q,r])=>`<details class="q"><summary>${esc(q)}</summary><p>${esc(r)}</p></details>`).join('\n')}
</div></div></section>
<section class="alt"><div class="wrap"><div class="narrow">
<h2 class="center">Final Verdict</h2>
<p>${n} is ${nutra?`a daily ${tema.toLowerCase()}`:'a product'}${D.ingr.length?` with a published label`:''}${menor?`, priced from ${din(menor.pg)} per ${unid}`:''}${D.dias?` and backed by a ${D.dias}-day refund window`:''}. If you have read the label and the price fits your budget, the manufacturer's website shows today's packages and the final total before you pay. ${nutra?'If you take medication or have a health condition, check with your doctor first.':''}</p>
<p class="center">${a(`Check the ${n} Price <i class="fa-solid fa-arrow-right"></i>`,'btn lg')}</p>
<h3 style="margin-top:2rem">References</h3><ul class="refs">${refs.join('')}</ul>
</div></div></section>
<footer><div class="wrap"><div class="narrow">
<h3>Affiliate Disclosure</h3>
<p>${st||'This site'} is an independent review site and is not run by the maker of ${n}. When you buy through links on this page we may earn a commission from the seller. This does not change the price you pay.</p>
${nutra?`<h3>Health Disclaimer</h3><p>These statements have not been evaluated by the Food and Drug Administration. This product is not intended to diagnose, treat, cure or prevent any disease. The information on this page is for general education and is not medical advice. Consult your doctor before using any supplement. Individual results vary.</p>`:`<h3>Disclaimer</h3><p>The information on this page is for general education. Check the product details and the return policy on the seller's website before you buy.</p>`}
<details id="privacy"><summary><a href="#privacy">Privacy Policy</a></summary><p>This site does not ask you for personal information. Links to the seller may carry a tracking code so the seller can credit this site for a purchase, and this page may use analytics or advertising tags to measure visits. On the seller's website, its own privacy policy applies.</p></details>
<details id="terms"><summary><a href="#terms">Terms of Use</a></summary><p>The content on this site is provided as is, for information only. Prices, offers and policies belong to the seller and may change. We are not responsible for orders placed on third-party websites.</p></details>
<details id="contact"><summary><a href="#contact">Contact</a></summary><p>Questions or corrections about this review: use the contact details of the site that publishes this page.</p></details>
<p style="margin-top:1.2rem">© ${y} ${marca}</p>
</div></div></footer>
<p class="disc">Advertising disclosure: independent review. We may earn a commission if you buy through links on this page, at no extra cost to you.</p>
<div class="mbar">${a(`Check ${n} Price`,'btn w')}</div>
${script}
</body>
</html>
`;
}
const Cap=s=>s?s[0].toUpperCase()+s.slice(1):s;
const um=t=>/^[aeiou]/i.test(t)?'an':'a';

// Ficha que o robô leu na página pública do produtor (paginas_produtor.sinais.ficha). Uma por produto, em cache.
// Fica com a mais completa das páginas do produto (a oferta principal e a segunda).
const DEMO_FICHA={'Exemplo Vision':{imagem:'',pacotes:[{q:1,pg:69,total:69},{q:3,pg:59,total:177,frete_gratis:true},{q:6,pg:49,total:294,frete_gratis:true}],
  garantia_dias:60,dose:'take one capsule daily with water.',porcao:'30 capsules',ingredientes:['Vitamin A','Vitamin C','Zinc','Lutein','Bilberry'],
  selos:['Made in USA','Non-GMO'],descricao:['Exemplo Vision is a fictional product used in the ZenSpy demo to show how the review page is filled.'],em:'2026-12-14'}};
const pontos=f=>f?Object.keys(f).filter(k=>Array.isArray(f[k])?f[k].length:f[k]).length:0;
export async function carregarFicha(n){
  S.ficha=S.ficha||{};
  if(n in S.ficha)return S.ficha[n];
  if(S.demo)return S.ficha[n]=DEMO_FICHA[n]||null;
  const id=(S.meta[n]||{}).id;if(!S.sb||!id)return null;
  try{
    const{data,error}=await S.sb.from('paginas_produtor').select('url,ficha:sinais->ficha').eq('produto_id',id);
    if(error)throw error;
    const melhor=(data||[]).map(r=>r.ficha).filter(f=>f&&typeof f==='object').sort((a,b)=>pontos(b)-pontos(a))[0]||null;
    return S.ficha[n]=melhor;
  }catch(e){return null}
}
// linha que o assinante vê no ZenSpy: o que veio da página do produtor e o que não estava lá
export function resumoFicha(f){
  if(!f)return`<p class="cnote">O robô do ZenSpy ainda não leu a página do produtor deste produto (ele lê uma vez por semana, primeiro os favoritos). A página sai sem preços, rótulo e garantia, sem buraco nem colchete: o texto avisa o leitor e manda conferir no site do produtor. Favoritar o produto adianta a leitura.</p>`;
  const D=limparDados(f),tem=[];
  if(D.img)tem.push('foto');if(D.pacotes.length)tem.push(`${D.pacotes.length} pacotes com preço`);if(D.ingr.length)tem.push(`${D.ingr.length} ingredientes`);
  if(D.dose)tem.push('modo de uso');if(D.dias)tem.push(`garantia de ${D.dias} dias`);if(D.selos.length)tem.push('selos');
  const fl=faltam(f),quando=D.em?D.em.split('-').reverse().slice(0,2).join('/'):'';
  return`<p class="cnote">✅ Lido na página do produtor${quando?` em ${quando}`:''}: ${tem.join(', ')||'pouca coisa'}.${fl.length?` Não estava lá: ${fl.join(', ')} (a página não inventa, o texto contorna).`:''}</p>`;
}

// Ajuste opcional: só se o assinante quiser trocar algo que o robô leu. Vazio = vale a ficha.
export function camposPagina(p,v={}){
  const i=(id,rot,ph,val,extra='')=>`<label>${rot}<input id="${p}${id}" ${extra} placeholder="${ph}" autocomplete="off" spellcheck="false" value="${esc(val==null?'':val)}"></label>`;
  return`<details class="pgdados"><summary>Ajustar dados <small>(opcional: o ZenSpy já preenche com a página do produtor)</small></summary>
   <p class="cnote">Só preenche o que quiser trocar. Campo vazio usa o que o robô leu na página do produtor.</p>
   <div class="convg">${i('Img','Foto do produto <small>(link https)</small>','https://...',v.img,'type="url" inputmode="url"')}${i('Dose','Modo de uso','1 capsule a day with water',v.dose)}</div>
   <div class="convg pg3">${i('Q1','Frascos no pacote menor','1',v.q1,'inputmode="numeric"')}${i('P1','Preço por frasco nele (US$)','69',v.p1,'inputmode="decimal"')}${i('P3','Preço por frasco no de 3','59',v.p3,'inputmode="decimal"')}${i('P6','Preço por frasco no de 6','49',v.p6,'inputmode="decimal"')}${i('Dias','Garantia (dias)','60',v.dias,'inputmode="numeric"')}</div>
   <label class="pgingr">Ingredientes <small>(separados por vírgula)</small><textarea id="${p}Ingr" rows="2" placeholder="Zinc, Vitamin C, Lutein...">${esc(Array.isArray(v.ingr)?v.ingr.join(', '):v.ingr||'')}</textarea></label></details>`;
}
export function lerCampos(p){
  const g=id=>(($(p+id)||{}).value||'').trim();
  return{img:g('Img'),dose:g('Dose'),q1:g('Q1'),p1:g('P1'),p3:g('P3'),p6:g('P6'),dias:g('Dias'),ingr:g('Ingr')};
}
// Código de rastreamento do assinante: um só pra todas as páginas, guardado no navegador dele
export function campoRastreio(p){
  const v=load('zs_rastreio','');
  return`<label class="pgingr pgrast">Código de rastreamento <small>(opcional: tag do Google Ads, GA4, Meta Pixel... cola o HTML inteiro, ele entra no &lt;head&gt; da página)</small><textarea id="${p}Rast" rows="3" spellcheck="false" placeholder="&lt;!-- Google tag (gtag.js) --&gt;&#10;&lt;script async src=&quot;https://www.googletagmanager.com/gtag/js?id=AW-...&quot;&gt;&lt;/script&gt;">${esc(typeof v==='string'?v:'')}</textarea></label>`;
}
export function lerRastreio(p){const v=limparRastreio((($(p+'Rast')||{}).value||''));save('zs_rastreio',v);return v}
export function baixarPagina(n,html){
  const slug=String(n).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'produto';
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));a.download=`${slug}-review.html`;
  document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000);
}
export const avisoFalta=d=>{const f=faltam(d);return f.length?`Página baixada. Não estava na página do produtor: ${f.join(', ')}. O texto contorna sem deixar buraco.`:'Página baixada e completa. É só subir na tua hospedagem.'};

export function caixaPagina(n){
  const v=S.pgLink&&S.pgLink[n]||{};
  return`<div class="kbox"><h4>Página de review pronta (.html)</h4>
   <p>Presell de review em inglês no formato das que aprovam e convertem em saúde, já preenchida com o que o robô do ZenSpy leu na página do produtor: foto, pacotes e preços, rótulo, modo de uso, garantia e selos. Texto no tema do produto e dentro das regras do Google Ads (aviso de afiliado, aviso da FDA, privacidade, termos, sem promessa e sem contador), com o script da ponte de conversões.</p>
   <div id="kPgF">${resumoFicha((S.ficha||{})[n])}</div>
   <div class="convg"><label>Link de afiliado<input id="kPgL" type="url" inputmode="url" placeholder="https://..." autocomplete="off" spellcheck="false" value="${esc(v.link||'')}"></label><label>Nome do teu site <small>(opcional)</small><input id="kPgS" autocomplete="off" value="${esc(v.site||'')}"></label></div>
   ${campoRastreio('kPg')}
   ${camposPagina('kPg',v)}
   <p class="kcsv"><button type="button" class="kbtn" id="kPgB">⬇ baixar página (.html)</button></p>
   <div id="kPgR" aria-live="polite"></div>
   <p class="cnote">Sem nota em estrelas e sem depoimento (nem os do produtor): o Google pede prova pra isso, e copiar derruba a conta. Na ClickBank o script usa o extclid; em outra rede, usa o campo que estiver na ponte de conversões.</p></div>`;
}

export function ligarPagina(n,tipo){
  const b=$('kPgB');if(!b)return;
  carregarFicha(n).then(f=>{const el=$('kPgF');if(el)el.innerHTML=resumoFicha(f)});
  b.onclick=async()=>{
    const link=(($('kPgL')||{}).value||'').trim(),site=(($('kPgS')||{}).value||'').trim().slice(0,60);
    if(!linkOk(link)){toast('Cola o teu link de afiliado começando com https://.');return}
    const ajuste=lerCampos('kPg'),rastreio=lerRastreio('kPg');
    S.pgLink=S.pgLink||{};S.pgLink[n]={link,site,...ajuste};save('zs_pglink',S.pgLink);
    const dados=dadosDe(await carregarFicha(n),ajuste);
    const html=htmlPagina({nome:n,link,site,tipo,campo:($('kCvP')||{}).value,dados,rastreio});
    const out=$('kPgR');if(out)out.innerHTML=`<p class="cnote">A página baixada passou pelo radar de política do ZenSpy:</p>`+htmlRadar(radar(html,n));
    baixarPagina(n,html);toast(avisoFalta(dados));
  };
}
