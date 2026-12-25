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
import {checarLink,linkH,erroLink} from './link.js?v=1';
import {scriptPresell} from './conversoes.js?v=31';
import {headConsent,bannerConsent,campoConsent,lerConsent,ehEuropa} from './consent.js?v=3';
import {radar,htmlRadar} from './radar.js?v=7';
import {nichoDe} from './nicho.js';
import {zipar} from './zip.js?v=1';
import {TX,NIL,INGL,IDIOMAS,idiomaDoPais,idiomaOk,dataLonga,mesAno,dinheiro,lerDose,doseFrase,dicaFrase,porcaoFrase,seloL,alergL} from './pagina-texto.js?v=3';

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
  [/turmeric|curcumin/i,'Turmeric','A spice from the ginger family; curcumin is the compound it is known for.',''],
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
// vídeo review do YouTube: só o ID (11 caracteres) sai do que o assinante colou; a página usa o player
// oficial (youtube-nocookie), nada é baixado nem copiado
export function videoId(s){
  const t=String(s||'').trim(),ok=x=>/^[A-Za-z0-9_-]{11}$/.test(x);if(ok(t))return t;
  let u;try{u=new URL(t)}catch(e){return''}
  if(!/^https?:$/.test(u.protocol))return'';
  const h=u.hostname.toLowerCase().replace(/^(?:www|m|music)\./,'');let id='';
  if(h==='youtu.be')id=u.pathname.slice(1).split('/')[0];
  else if(h==='youtube.com'||h==='youtube-nocookie.com'){
    if(u.pathname==='/watch')id=u.searchParams.get('v')||'';
    else{const m=u.pathname.match(/^\/(?:embed|shorts|live|v)\/([^/?#]+)/);if(m)id=m[1]}}
  return ok(id)?id:'';
}
const VID={
  en:['Video review','Video from YouTube, made by its author. The opinions in it are the author’s own, not ours or the manufacturer’s.'],
  es:['Reseña en video','Video de YouTube, hecho por su autor. Las opiniones son del autor, no nuestras ni del fabricante.'],
  pt:['Review em vídeo','Vídeo do YouTube, feito pelo autor. As opiniões são do autor, não nossas nem do fabricante.'],
  de:['Video-Review','Video von YouTube, erstellt von seinem Autor. Die Meinungen darin sind die des Autors, nicht unsere oder die des Herstellers.'],
  fr:['Avis en vidéo','Vidéo YouTube réalisée par son auteur. Les opinions sont celles de l’auteur, pas les nôtres ni celles du fabricant.'],
  it:['Recensione video','Video da YouTube, realizzato dal suo autore. Le opinioni sono dell’autore, non nostre né del produttore.']};
// holandês, sueco, dinamarquês e norueguês
VID.nl=['Videoreview','Video van YouTube, gemaakt door de maker ervan. De meningen erin zijn van de maker, niet van ons of van de fabrikant.'];
VID.sv=['Videorecension','Video från YouTube, gjord av sin skapare. Åsikterna i den är skaparens egna, inte våra eller tillverkarens.'];
VID.da=['Videoanmeldelse','Video fra YouTube, lavet af dens skaber. Meningerne i den er skaberens egne, ikke vores eller producentens.'];
VID.no=['Videoanmeldelse','Video fra YouTube, laget av skaperen. Meningene i den er skaperens egne, ikke våre eller produsentens.'];
// código de rastreamento do assinante (tag do Google Ads, GA4, pixel): entra no <head> do jeito que ele colou
export const limparRastreio=c=>String(c||'').replace(/<\/head>|<\/?html[^>]*>|<\/?body[^>]*>/gi,'').trim().slice(0,20000);

// Ordem da página e teste A/B: A = história primeiro (como sempre foi), B = preços logo depois do topo.
// No A/B cada visitante cai numa versão (metade cada, guardada no navegador dele) e o link de afiliado leva zsA ou zsB
// num campo de rastreio da rede; o relatório de vendas da rede, lido na ponte de conversões, conta as vendas de cada uma.
export const ORDENS=[['a','História primeiro (A)'],['b','Preços logo no topo (B)'],['ab','Testar as duas (A/B, metade dos visitantes em cada)']];
export const ordemOk=o=>ORDENS.some(x=>x[0]===o)?o:'a';
export const ORDEM_CSS='<style>html[data-v="B"] body{display:flex;flex-direction:column}html[data-v="B"] body>*{flex-shrink:0}html[data-v="B"] .hero{order:-2}html[data-v="B"] #price{order:-1}</style>';
// Página na ordem das dúvidas: o Piloto lê os termos de pesquisa e acha o que as pessoas querem saber antes de
// comprar (perguntas.js). Com até 3 dúvidas, a página abre com atalhos "Respostas rápidas" pra elas no topo, o
// índice começa por elas e, na ordem A, as seções delas sobem pra logo depois do topo (o Google mede se a página
// responde o que a pessoa buscou: relevância da página de destino). Na ordem B ou no A/B as seções não mudam de
// lugar, pra não misturar com o teste.
export const DUV_SEC={legit:'pros-cons',funciona:'how-it-works',efeitos:'faq',ingredientes:'ingredients',preco:'price',onde:'where-to-buy',garantia:'refund',uso:'how-to-use',oque:'what-is'};
const DUV_TX={
  en:['Quick answers',{legit:'Is it legit?',funciona:'Does it work?',efeitos:'Side effects and safety',ingredientes:'Ingredients',preco:'Price and packages',onde:'Where to buy',garantia:'Refund policy',uso:'How to use it',oque:'What is it?'}],
  es:['Respuestas rápidas',{legit:'¿Es confiable?',funciona:'¿Funciona?',efeitos:'Efectos secundarios y seguridad',ingredientes:'Ingredientes',preco:'Precio y paquetes',onde:'Dónde comprar',garantia:'Política de reembolso',uso:'Cómo usarlo',oque:'¿Qué es?'}],
  pt:['Respostas rápidas',{legit:'É confiável?',funciona:'Funciona?',efeitos:'Efeitos colaterais e segurança',ingredientes:'Ingredientes',preco:'Preço e pacotes',onde:'Onde comprar',garantia:'Política de reembolso',uso:'Como usar',oque:'O que é?'}],
  de:['Schnelle Antworten',{legit:'Ist es seriös?',funciona:'Wirkt es?',efeitos:'Nebenwirkungen und Sicherheit',ingredientes:'Inhaltsstoffe',preco:'Preis und Pakete',onde:'Wo kaufen?',garantia:'Rückerstattung',uso:'Anwendung',oque:'Was ist das?'}],
  fr:['Réponses rapides',{legit:'Est-ce fiable ?',funciona:'Est-ce que ça marche ?',efeitos:'Effets secondaires et sécurité',ingredientes:'Ingrédients',preco:'Prix et packs',onde:'Où acheter ?',garantia:'Remboursement',uso:'Comment l’utiliser',oque:'Qu’est-ce que c’est ?'}],
  it:['Risposte rapide',{legit:'È affidabile?',funciona:'Funziona?',efeitos:'Effetti collaterali e sicurezza',ingredientes:'Ingredienti',preco:'Prezzo e confezioni',onde:'Dove comprare',garantia:'Rimborso',uso:'Come usarlo',oque:'Che cos’è?'}]};
// holandês, sueco, dinamarquês e norueguês
DUV_TX.nl=['Snelle antwoorden',{legit:'Is het betrouwbaar?',funciona:'Werkt het?',efeitos:'Bijwerkingen en veiligheid',ingredientes:'Ingrediënten',preco:'Prijs en pakketten',onde:'Waar kopen?',garantia:'Terugbetaling',uso:'Hoe gebruikt u het?',oque:'Wat is het?'}];
DUV_TX.sv=['Snabba svar',{legit:'Är det seriöst?',funciona:'Fungerar det?',efeitos:'Biverkningar och säkerhet',ingredientes:'Ingredienser',preco:'Pris och paket',onde:'Var köper man det?',garantia:'Återbetalning',uso:'Hur använder man det?',oque:'Vad är det?'}];
DUV_TX.da=['Hurtige svar',{legit:'Er det seriøst?',funciona:'Virker det?',efeitos:'Bivirkninger og sikkerhed',ingredientes:'Ingredienser',preco:'Pris og pakker',onde:'Hvor køber man det?',garantia:'Refusion',uso:'Hvordan bruger man det?',oque:'Hvad er det?'}];
DUV_TX.no=['Raske svar',{legit:'Er det seriøst?',funciona:'Virker det?',efeitos:'Bivirkninger og sikkerhet',ingredientes:'Ingredienser',preco:'Pris og pakker',onde:'Hvor kjøper man det?',garantia:'Refusjon',uso:'Hvordan bruker man det?',oque:'Hva er det?'}];
// ids válidos, sem repetir seção, até 3
export function duvidasOk(ids){const out=[],sec=new Set();for(const id of Array.isArray(ids)?ids:[]){const a=DUV_SEC[id];if(!a||sec.has(a))continue;sec.add(a);out.push(id);if(out.length===3)break}return out}
export const duvRotulo=(id,l='pt')=>((DUV_TX[l]||DUV_TX.en)[1][id])||'';
function duvCss(dv){
  return'<style>body{display:flex;flex-direction:column}body>*{flex-shrink:0}body>.nav{order:-20}body>.hero{order:-19}body>.toc{order:-18}'+dv.map((id,i)=>`body>#${DUV_SEC[id]}{order:${-17+i}}`).join('')+'</style>';
}
// campo da versão no link: na ClickBank o tid (sai no relatório de transações); em outra rede, o subid que o assinante escolher
export function campoVersao(link,campo){
  let h='';try{h=new URL(link).hostname.toLowerCase()}catch(e){}
  if(/(^|\.)clickbank\.net$/.test(h))return'tid';
  return String(campo||'').replace(/[^A-Za-z0-9_]/g,'').slice(0,40);
}
export function scriptAB(){
  return`<script>(function(){var v,q;try{q=new URLSearchParams(location.search).get('zsv')}catch(e){}
if(q==='A'||q==='B')v=q;else{try{v=localStorage.getItem('zsab')}catch(e){}
if(v!=='A'&&v!=='B'){v=Math.random()<.5?'A':'B';try{localStorage.setItem('zsab',v)}catch(e){}}}
document.documentElement.setAttribute('data-v',v);})();</script>`;
}
export function scriptABlinks(campo,dominio){
  const p=String(campo).replace(/[^A-Za-z0-9_]/g,'')||'tid';
  const d=String(dominio).toLowerCase().replace(/[^a-z0-9.-]/g,'');
  return`<script>
(function(){var v=document.documentElement.getAttribute('data-v');if(v!=='A'&&v!=='B')return;
document.querySelectorAll('a[href]').forEach(function(a){try{
var u=new URL(a.href);if((u.hostname+'').indexOf('${d}')<0)return;
var o=(u.searchParams.get('${p}')||'').replace(/zs[AB]$/,'');u.searchParams.set('${p}',o+'zs'+v);a.href=u.toString();}catch(e){}});})();
</script>`;
}
export function campoOrdem(p,v={}){
  const o=ordemOk(v.ordem);
  return`<div class="pgab"><label>Ordem da página <select id="${p}Ord">${ORDENS.map(([c,t])=>`<option value="${c}"${c===o?' selected':''}>${esc(t)}</option>`).join('')}</select></label>
   <label class="pgabc"${o==='ab'?'':' hidden'}>Campo da versão na rede <small>(na ClickBank é o tid, automático; em outra rede, o subid que sai no relatório dela)</small><input id="${p}AbC" value="${esc(v.campoAB||'')}" placeholder="subid2" autocomplete="off" spellcheck="false"></label>
   <p class="cnote">No teste A/B metade dos visitantes vê a história primeiro e a outra metade os preços logo depois do topo. O link de afiliado leva zsA ou zsB; quando as vendas chegarem, escolhe o relatório da rede na ponte de conversões e o ZenSpy diz qual versão vendeu mais. Pra conferir as duas no ar, abre a página com ?zsv=A ou ?zsv=B no fim do endereço.</p></div>`;
}
export function lerOrdem(p){
  const ordem=ordemOk((($(p+'Ord')||{}).value)||'a');
  const campoAB=(($(p+'AbC')||{}).value||'').replace(/[^A-Za-z0-9_]/g,'').slice(0,40);
  return{ordem,campoAB};
}
if(typeof document!=='undefined'&&!globalThis.__zsOrd){globalThis.__zsOrd=1;
  document.addEventListener('change',e=>{const el=e.target;if(!el||!el.id||!/Ord$/.test(el.id))return;
    const w=el.closest('.pgab');const c=w&&w.querySelector('.pgabc');if(c)c.hidden=el.value!=='ab'});
}
export function htmlPagina({nome,link,site,tipo,campo,ano,mes,nicho,dados,rastreio,idioma,video,ordem,campoAB,consent,duvidas}){
  const l=idiomaOk(idioma),X=TX[l],en=l==='en';
  const nm=String(nome||'').trim()||'Product',n=esc(nm);
  const L=String(link||'').trim(),href=esc(L||'#where-to-buy');
  const y=ano||new Date().getFullYear(),mi=mes!=null?mes:new Date().getMonth(),mz=mesAno(l,y,mi);
  const st=String(site||'').trim()?esc(String(site).trim()):'';
  const nutra=tipo!=='ecommerce';
  const k=nicho||(nutra?nichoDe(nm,(S.meta||{})[nm]||{}):'ecom');
  const T0=NI[k]||NI.outros,TL=en?null:(NIL[k]||NIL.outros)[l],cor=T0.cor,D=limparDados(dados||{});
  const T=en?T0:{...T0,tema:TL[0],lead:TL[1],foco:T0.foco.map((f,i)=>[f[0],...TL[2][i]])};
  let host='';try{host=new URL(L).hostname}catch(e){}
  const ck=!!consent;
  const script=host?scriptPresell(campoRede(L,campo),host,ck):'';
  const ord=ordemOk(ordem),cAB=ord==='ab'&&host?campoVersao(L,campoAB):'';
  const abHead=ord==='b'?'':ord==='ab'?scriptAB():'';
  const abFim=cAB&&cAB!==campoRede(L,campo)?scriptABlinks(cAB,host):'';
  const rast=limparRastreio(rastreio);
  const a=(t,cls='btn')=>`<a class="${cls}" href="${href}" rel="nofollow sponsored noopener" target="_blank">${t}</a>`;
  const lead=esc(T.lead).replace(/\{n\}/g,n),tema=esc(T.tema);
  const P=D.pacotes,menor=P.length?P.reduce((m,x)=>x.pg<m.pg?x:m):null,mini=P.length?P[0]:null;
  const [unid,unids]=X.unidade(nutra),U=q=>q===1?unid:unids;
  const caps=(D.porcao.match(/^(\d+)\s+(capsules|tablets|softgels|gummies|pills|veggie caps|strips)/i)||[]);
  const porDia=/\b(one|1|a single)\b[^.]{0,25}(capsule|tablet|softgel|gumm|pill)[^.]{0,30}(daily|a day|per day|each day)|once[- ]daily/i.test(D.dose)?1:/\b(two|2)\b[^.]{0,25}(capsule|tablet|softgel|gumm|pill)/i.test(D.dose)?2:null;
  const diasFr=caps[1]&&porDia?Math.round(+caps[1]/porDia):null;   // dias que um frasco dura
  const fretes=P.filter(p=>p.frete).map(p=>p.q);
  const visto=D.em?(()=>{const[yy,mm,dd]=D.em.split('-').map(Number);return dataLonga(l,yy,mm-1,dd)})():mz;
  const {cartoes:cart0,resto:resto0}=explicar(D.ingr,k);
  const biotina=D.ingr.some(x=>/biotin/i.test(x));
  // fora do inglês, o que veio da página do produtor (em inglês) passa pelos padrões traduzíveis; o que não casa sai
  const dl=en?null:lerDose(D.dose);
  const dose=en?D.dose:doseFrase(l,dl),dica=en?D.dica:dicaFrase(l,D.dica),porcao=en?D.porcao:porcaoFrase(l,D.porcao);
  const contem=en?D.contem:[...new Set(D.contem.map(x=>alergL(l,x)))],selos=en?D.selos:D.selos.map(s=>seloL(l,s));
  const ingL=x=>{if(en)return x;const m=ING.find(([rx])=>rx.test(x));return m&&INGL[m[1]]?INGL[m[1]][l][0]:x};
  const cartoes=en?cart0:cart0.map(c=>[c[0],(INGL[c[1]]||{})[l]?INGL[c[1]][l][0]:c[1],(INGL[c[1]]||{})[l]?INGL[c[1]][l][1]:c[2],c[3],c[1]]);
  const resto=resto0,ingr=en?D.ingr:D.ingr.map(ingL);
  const forma1=en?(caps[2]?caps[2].replace(/s$/,''):''):(dl?X.forma(dl.forma,1):''),formaN=en?(caps[2]||''):(dl?X.forma(dl.forma,2):'');
  const c={l,n,nm,y,mz,visto,nutra,unid,unids,U,din:en?din:v=>dinheiro(l,v),D,menor,mini,P,fretes,diasFr,porDia:en?porDia:(dl?dl.q*dl.vezes:null),
    forma1,formaN,formaEsc:en?(caps[2]?esc(caps[2].replace(/s$/,'')):''):esc(forma1),st,temaRaw:T.tema,tema,um:en?um(T.tema):'',
    dose,doseEsc:esc(dose),doseCap:dose?esc(Cap(dose)):'',dica:esc(dica),dicaRaw:dica,porcao:esc(porcao),porcaoRaw:porcao,
    contem,contemTxt:esc(contem.join(', ')),contemOu:esc(contem.join(en?' or ':' '+X.ou+' ')),ingr,biotina,nCart:cartoes.length,
    selosPro:selos.filter((s,i)=>/usa|vegetarian|vegan|gmp|non-gmo|gluten|third/i.test(D.selos[i])).slice(0,2).map(s=>esc(s))};
  c.autor=esc(X.autor(st));
  if(!en){c.porDia=dl?dl.q*dl.vezes:null;c.porDiaTxt=dl?X.num(dl.forma,c.porDia):''}
  const sel=selos.map(s=>esc(s));

  const checks=[X.check1(c),X.check2(c),X.check3(c)];
  if(sel.length)checks.push(sel.slice(0,4).join(' · '));
  const verdict=X.vered(c);
  const ics=[[nutra?'fa-capsules':'fa-box-open'],[nutra?'fa-prescription-bottle':'fa-box'],['fa-flask'],['fa-rotate-left']];
  const cards=X.card(c).map((x,i)=>[ics[i][0],...x]);
  const oQue=en&&D.desc.length
    ?X.oQueDesc(c,esc(D.desc[0]),D.desc[1]&&D.desc[1].slice(0,50)!==D.desc[0].slice(0,50)?esc(D.desc[1]):'')
    :X.oQue(c);
  const naoVi=(o)=>`<p class="small muted"><i class="fa-solid fa-circle-info"></i> ${o}</p>`;
  const ingrH=D.ingr.length
    ?`<div class="chips">${ingr.map(x=>`<span><i class="fa-solid fa-check"></i>${esc(x)}</span>`).join('')}</div><p class="small muted">${X.rotFonte(c)}</p>`
    :naoVi(X.rotFalta(c));
  const apoio=cartoes.length
    ?`<p class="center muted narrow">${X.apoioP(c)}</p>
<div class="cards${Math.min(4,Math.max(2,cartoes.slice(0,4).length))===3?'3':'4'}">${cartoes.slice(0,4).map(([,t,s])=>`<div class="card"><div class="ico"><i class="fa-solid fa-leaf"></i></div><p class="ti">${esc(t)}</p><p class="sm">${esc(s)}</p></div>`).join('')}</div>
${cartoes.length>4||resto.length?`<p class="small muted center" style="margin-top:14px">${X.tambem(esc([...cartoes.slice(4).map(c=>c[1]),...resto].slice(0,14).join(', ')))}</p>`:''}`
    :`<p class="center muted narrow">${X.apoioFoco}</p>
<div class="cards4">${T.foco.map(([ic,t,s])=>`<div class="card"><div class="ico"><i class="fa-solid ${ic}"></i></div><p class="ti">${esc(t)}</p><p class="sm">${esc(s)}</p></div>`).join('')}</div>`;
  const pros=X.pros(c).filter(Boolean);
  const contras=X.contras(c).filter(Boolean);
  const suit=X.para(c);
  const medico=X.medico(c).filter(Boolean);
  c.passo1=dose?esc(X.passo1(dose)):'';
  const passos=X.passos(c);
  const precoH=P.length
    ?`<p class="small muted center">${X.precoP(c)}</p>
<div class="prices">${ordemPrecos(P,menor).map(p=>{const best=menor&&p.q===menor.q&&P.length>1;const sup=diasFr?X.supri(c,p.q*diasFr):'',sv=X.poupa(c,p);
  return`<div class="price-card${best?' top':''}">${best?'<span class="tag">'+X.menorTag(c)+'</span>':''}<div class="pk">${pacoteIco(p.q,nutra)}</div><p class="q">${X.pacote(c,p)}${sup?` · ${sup}`:''}</p>${D.cheio?`<p class="was">${c.din(D.cheio)}</p>`:''}<div class="big">${c.din(p.pg)}<small>${X.porUn(c)}</small></div>${sv?`<p class="save"><i class="fa-solid fa-tag"></i> ${sv}</p>`:''}<p class="tot">${X.total(c,p)}</p>${a(X.escolher(c,p),'btn w')}</div>`}).join('')}</div>
<p class="gar"><i class="fa-solid fa-shield-halved"></i> ${X.garLinha(c)} ${X.micro}</p>`
    :naoVi(X.precoFalta(c))+`<p class="center">${a(X.verPacotes(c))}</p>`;
  const refundH=X.reemb(c);
  const faq=X.faq(c);
  const refs=[...cartoes.filter(c=>c[3]).slice(0,4).map(c=>`<li>${X.refOds(esc((en?c[1]:c[4]).replace(/ \(.*\)/,'')))} <a href="${ODS(c[3])}" rel="nofollow noopener" target="_blank">ods.od.nih.gov</a></li>`),
    `<li>${X.refRot(c)}</li>`];
  const ld={'@context':'https://schema.org','@graph':[
    {'@type':'Article',headline:X.h1({...c,n:nm},T.tema),...(en?{}:{inLanguage:l}),datePublished:D.em||`${y}-${String(mi+1).padStart(2,'0')}-01`,dateModified:D.em||undefined,author:{'@type':'Organization',name:X.autorLd(st?String(site).trim():'')},...(D.img?{image:D.img}:{})},
    {'@type':'FAQPage',mainEntity:faq.map(([q,r])=>({'@type':'Question',name:q,acceptedAnswer:{'@type':'Answer',text:r}}))},
    ...(P.length?[{'@type':'Product',name:nm,...(D.img?{image:D.img}:{}),offers:{'@type':'AggregateOffer',priceCurrency:'USD',lowPrice:Math.min(...P.map(p=>p.pg)),highPrice:Math.max(...P.map(p=>p.pg)),offerCount:P.length,...(linkOk(L)?{url:L}:{})}}]:[])]};
  const foto=(cls='')=>D.img?`<img src="${esc(D.img)}" alt="${X.alt(c)}" width="420" height="420"${cls?'':' fetchpriority="high"'}>`
    :`<div class="mock${nutra?'':' box'}${cls}" role="img" aria-label="${X.alt(c)}">${nutra?'<div class="cap"></div>':''}<div class="bot"><div class="lab"><i class="fa-solid ${T.ic}"></i><b>${n}</b><span>${tema}</span></div>${porcao?`<small>${esc(porcao)}</small>`:''}</div></div>`;
  const glance=X.rapido(c);
  const vid=videoId(video),[vidH,vidN]=VID[l]||VID.en;
  const toc1=X.toc(c),toc2=vid?toc1.flatMap(t=>t[0]==='pros-cons'?[t,['video',vidH]]:[t]):toc1;
  const dv=duvidasOk(duvidas),dvA=dv.map(id=>DUV_SEC[id]);
  const toc=dv.length?[...dvA.map(a=>toc2.find(t=>t[0]===a)).filter(Boolean),...toc2.filter(t=>!dvA.includes(t[0]))]:toc2;
  const [dvH,dvL]=DUV_TX[l]||DUV_TX.en;
  const qa=dv.length?`<p class="qa"><b><i class="fa-solid fa-bolt" style="color:var(--c)"></i> ${esc(dvH)}</b>${dv.map(id=>`<a class="qb" href="#${DUV_SEC[id]}">${esc(dvL[id])}</a>`).join('')}</p>`:'';
  const vidB=vid?`<div class="narrow vid" id="video"><h3><i class="fa-brands fa-youtube"></i> ${esc(vidH)}</h3><div class="fr"><iframe src="https://www.youtube-nocookie.com/embed/${vid}" title="${esc(vidH)}: ${n}" loading="lazy" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div><p class="small muted">${esc(vidN)}</p></div>`:'';
  const falta=faltam(dados||{});
  return`<!DOCTYPE html>
<html lang="${l}"${ord==='b'?' data-v="B"':''}>
<head>
<meta charset="UTF-8">
${ck?headConsent()+'\n':''}${abHead}
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${X.titulo(c)}</title>
<meta name="description" content="${X.desc(c)}">
<meta name="robots" content="index, follow, max-image-preview:large">
<meta property="og:type" content="article">
<meta property="og:title" content="${X.h1(c,tema)}">
<meta property="og:description" content="${X.desc(c)}">
<meta name="twitter:card" content="${D.img?'summary_large_image':'summary'}">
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
.stage{position:relative;padding:18px 0}.stage::before{content:"";position:absolute;inset:4% 10%;border-radius:50%;background:radial-gradient(circle,color-mix(in srgb,var(--c) 32%,#fff) 0%,color-mix(in srgb,var(--c) 10%,#fff) 55%,transparent 72%)}.stage>*{position:relative}
.photo img{filter:drop-shadow(0 18px 28px rgba(11,27,38,.22))}
.mock{width:210px;margin:0 auto;filter:drop-shadow(0 22px 30px rgba(11,27,38,.25))}
.mock .cap{width:118px;height:42px;margin:0 auto;border-radius:12px 12px 4px 4px;background:linear-gradient(90deg,#16232d,#3b4d5b 45%,#16232d);border-bottom:4px solid #0d161c}
.mock .bot{position:relative;height:290px;border-radius:30px 30px 24px 24px;background:linear-gradient(90deg,#dfe6ec 0%,#fff 38%,#f3f6f9 62%,#d3dce4 100%);padding:54px 0 0;overflow:hidden}
.mock .bot::after{content:"";position:absolute;top:0;bottom:0;left:22%;width:14px;background:rgba(255,255,255,.7);filter:blur(4px)}
.mock .lab{background:linear-gradient(160deg,var(--c),color-mix(in srgb,var(--c) 60%,#0b1b26));color:#fff;padding:22px 12px;text-align:center;line-height:1.25}
.mock .lab i{font-size:1.7rem;display:block;margin-bottom:.5rem;opacity:.9}.mock .lab b{display:block;font-size:1.35rem;letter-spacing:.3px}.mock .lab span{display:block;font-size:.72rem;text-transform:uppercase;letter-spacing:.6px;margin-top:.35rem;opacity:.92}
.mock .bot small{display:block;text-align:center;color:var(--gray);font-size:.78rem;margin-top:.8rem;font-weight:600}
.mock.box .bot{height:250px;border-radius:14px;padding-top:44px;background:linear-gradient(135deg,#fff,#e8eef3)}
.mock.sm{width:130px}.mock.sm .cap{width:74px;height:26px}.mock.sm .bot{height:180px;padding-top:30px;border-radius:20px 20px 16px 16px}.mock.sm .lab{padding:12px 6px}.mock.sm .lab b{font-size:.92rem}.mock.sm .lab i{font-size:1.1rem}.mock.sm .lab span,.mock.sm .bot small{display:none}
.micro{font-size:.88rem;color:var(--gray);margin:.7rem 0 0}.micro i{color:#1a9a5b;margin-right:.35rem}
.trust{list-style:none;padding:0;margin:1.2rem 0 0;display:flex;flex-wrap:wrap;gap:8px 18px;font-size:.88rem;font-weight:600;color:var(--ink)}.trust i{color:var(--c);margin-right:.4rem}
.verdict{display:grid;grid-template-columns:7fr 5fr;gap:24px;align-items:start;background:#fff;border-top:5px solid var(--c);border-radius:16px;padding:1.4rem 1.6rem;box-shadow:0 10px 32px rgba(11,27,38,.10);margin-top:36px}
.verdict p{margin:0}.verdict .t{font-weight:800;margin-bottom:.4rem;font-size:1.1rem}.verdict .t i{color:var(--c);margin-right:.3rem}
.glance{width:100%;border-collapse:collapse;font-size:.92rem;background:var(--ice);border-radius:12px;overflow:hidden}.glance caption{text-align:left;font-weight:800;padding:0 0 .4rem;font-size:.8rem;text-transform:uppercase;letter-spacing:.4px;color:var(--c)}
.glance th,.glance td{padding:.5rem .8rem;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}.glance th{color:var(--gray);font-weight:600;white-space:nowrap}.glance td{font-weight:600}.glance tr:last-child th,.glance tr:last-child td{border-bottom:0}
.prog{position:absolute;left:0;bottom:0;height:3px;width:100%;background:var(--c);transform-origin:0 50%;transform:scaleX(0)}
@supports (animation-timeline:scroll()){.prog{animation:prog linear both;animation-timeline:scroll(root)}@keyframes prog{to{transform:scaleX(1)}}}
.final{display:grid;grid-template-columns:3fr 7fr;gap:26px;align-items:center;background:#fff;border:2px solid var(--c);border-radius:20px;padding:1.6rem;margin:1.6rem 0 0;box-shadow:0 14px 40px rgba(11,27,38,.12)}
.final p{margin:0 0 .7rem}.final .fh{font-weight:800;font-size:1.35rem;margin-bottom:.4rem}.final .fph{text-align:center}.final .fph img{max-height:220px}
.from{font-weight:800;font-size:1.15rem;color:var(--c)}
.save{margin:.1rem 0 .4rem;font-size:.86rem;font-weight:700;color:#1a7a4b}.save i{margin-right:.3rem}
.pk{color:var(--c);font-size:1.25rem;letter-spacing:2px;margin-bottom:.4rem;opacity:.85}
.gar{text-align:center;margin:22px auto 0;max-width:640px;font-size:.92rem;color:var(--gray)}.gar i{color:var(--c);margin-right:.35rem}
section{padding:56px 0}section.alt{background:var(--ice)}
h2{font-weight:800;font-size:clamp(1.5rem,3vw,2rem);line-height:1.25;margin:0 0 1rem}h2 i{color:var(--c);margin-right:.45rem}.center{text-align:center}
.toc{padding:28px 0}.qa{margin:0 0 1rem;padding:.8rem 1rem;background:var(--ice);border-radius:12px;display:flex;flex-wrap:wrap;gap:.5rem;align-items:center}.toc a.qb{display:inline-block;border:1px solid var(--c);border-radius:999px;padding:.3rem .8rem;font-weight:700;font-size:.9rem;color:var(--c);background:#fff}.toc a{display:block;padding:.35rem 0;text-decoration:none;color:var(--ink);border-bottom:1px dashed #d7e6ef}.toc a:hover{color:var(--c)}
.two{display:grid;grid-template-columns:7fr 5fr;gap:28px;align-items:center}
.cards{display:grid;grid-template-columns:1fr 1fr;gap:14px}.cards4{display:grid;grid-template-columns:repeat(4,1fr);gap:16px}.cards3{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}
.card{background:#fff;border:1px solid var(--line);border-radius:14px;padding:1.3rem;box-shadow:0 4px 16px rgba(11,27,38,.05)}
.card p{margin:0}.card .ti{font-weight:700;margin-bottom:.2rem}.card .sm{font-size:.92rem;color:var(--gray)}
.ico{width:46px;height:46px;border-radius:50%;background:color-mix(in srgb,var(--c) 18%,#fff);color:var(--c);display:flex;align-items:center;justify-content:center;font-size:1.2rem;margin-bottom:.7rem;font-weight:800}
.cards3 .ico{margin:0 auto .7rem}.cards3 .card{text-align:center}
.chips{display:flex;flex-wrap:wrap;gap:10px;margin:8px 0 14px}.chips span{background:#fff;border:1px solid var(--line);border-radius:50px;padding:.4rem .9rem;font-size:.95rem}.chips i{color:var(--c);margin-right:.4rem}
.note{background:#fff8e6;border:1px solid #f3dc9c;border-radius:12px;padding:1rem 1.2rem;font-size:.97rem;margin-top:18px}
.small{font-size:.9rem}.muted{color:var(--gray)}${vid?"\n.vid{margin-top:40px}.vid h3{font-size:1.25rem;margin:0 0 .8rem}.vid h3 i{color:#e62117}.vid .fr{position:relative;aspect-ratio:16/9;border-radius:14px;overflow:hidden;background:#000;box-shadow:0 6px 24px rgba(11,27,38,.12)}.vid iframe{position:absolute;inset:0;width:100%;height:100%;border:0}.vid p{margin:.5rem 0 0}":""}
.pc{display:grid;grid-template-columns:1fr 1fr;gap:20px}.pc ul{list-style:none;padding:0;margin:0}.pc li{position:relative;padding-left:1.8rem;margin-bottom:.55rem}
.pc .pro li::before{content:"\\f00c";font-family:"Font Awesome 6 Free";font-weight:900;color:#1a9a5b;position:absolute;left:0}
.pc .con li::before{content:"\\f068";font-family:"Font Awesome 6 Free";font-weight:900;color:#c0392b;position:absolute;left:0}
.pc .doc li::before{content:"\\f0f0";font-family:"Font Awesome 6 Free";font-weight:900;color:var(--c);position:absolute;left:0}
.prices{display:grid;grid-template-columns:repeat(${Math.max(1,P.length)},minmax(0,300px));gap:22px;justify-content:center;align-items:stretch;margin-top:18px}
.price-card{background:#fff;border:2px solid var(--line);border-radius:18px;padding:1.6rem 1.2rem;text-align:center;position:relative}
.price-card.top{border-color:var(--c);box-shadow:0 18px 44px rgba(11,27,38,.18);transform:scale(1.04);background:linear-gradient(180deg,color-mix(in srgb,var(--c) 7%,#fff),#fff 40%)}
.price-card{transition:transform .15s}.card{transition:transform .15s,box-shadow .15s}.card:hover{transform:translateY(-2px);box-shadow:0 10px 26px rgba(11,27,38,.09)}
.price-card .tag{position:absolute;top:-14px;left:50%;transform:translateX(-50%);background:var(--c);color:#fff;font-weight:700;font-size:.78rem;padding:.3rem .9rem;border-radius:50px;white-space:nowrap}
.price-card .q{font-weight:700;margin:0}.was{margin:.4rem 0 0;color:var(--gray);text-decoration:line-through}.big{font-size:2.6rem;font-weight:800;line-height:1.1;margin:.2rem 0 .4rem}.big small{font-size:1rem;color:var(--gray);font-weight:600}.tot{font-size:.9rem;color:var(--gray)}
.badge{width:140px;height:140px;border-radius:50%;background:radial-gradient(circle,color-mix(in srgb,var(--c) 75%,#fff),var(--c));color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;font-weight:800;text-align:center;margin:auto;box-shadow:0 10px 30px rgba(11,27,38,.2)}
.badge .n{font-size:2.6rem;line-height:1}.ref{display:grid;grid-template-columns:4fr 8fr;gap:24px;align-items:center}
details.q{background:#fff;border:1px solid var(--line);border-radius:12px;margin:10px 0;padding:0 1.1rem}
details.q summary{cursor:pointer;font-weight:700;padding:.9rem 0;list-style:none}details.q summary::after{content:"+";float:right;color:var(--c);font-weight:800}details.q[open] summary::after{content:"\u2212"}
details.q p{margin:0 0 1rem}.refs{font-size:.9rem;color:var(--gray)}.refs li{margin:.3rem 0}
footer{background:var(--ink);color:#c9d6de;font-size:.88rem;padding:44px 0 32px}footer a{color:#fff}footer h3{font-size:1rem;color:#fff;margin:1.2rem 0 .3rem}
footer details{border-top:1px solid #23384a;padding:.7rem 0}footer summary{cursor:pointer;color:#fff;font-weight:600}
.mbar{position:fixed;left:0;right:0;bottom:0;z-index:20;background:#fff;box-shadow:0 -4px 16px rgba(11,27,38,.15);padding:.6rem .8rem;display:none;align-items:center;gap:10px}.mbar .from{font-size:.82rem;line-height:1.2;flex:0 1 40%}.mbar .btn{flex:1;padding:.75rem 1rem}
@media (max-width:820px){.hero .grid,.two,.ref,.pc,.verdict,.final{grid-template-columns:1fr}.cards4{grid-template-columns:1fr 1fr}.cards3{grid-template-columns:1fr}.prices{grid-template-columns:1fr}.price-card.top{order:-1;transform:none}.mbar{display:flex}.mock{width:160px}.mock .cap{width:90px;height:32px}.mock .bot{height:210px;padding-top:36px}.mock .lab{padding:14px 8px}.mock .lab b{font-size:1.1rem}.hero{padding-top:24px}.final{text-align:center}.disc{padding-bottom:84px}.photo{order:-1}.photo img{max-height:280px}.nav .btn{display:none}}
</style>
${ord!=='a'?ORDEM_CSS+'\n':''}${dv.length&&ord==='a'?duvCss(dv)+'\n':''}${rast?rast+'\n':''}</head>
<body>
<nav class="nav"><div class="prog"></div><div class="wrap"><a class="brand" href="#top">${n} <span>${X.review}</span></a>${a(X.verPreco,'btn sm')}</div></nav>
<header class="hero" id="top"><div class="wrap">
<div class="grid"><div>
<p class="eyebrow"><i class="fa-solid ${T.ic}"></i> ${X.eyebrow(c)}</p>
<h1>${X.h1(c,tema)}</h1>
<p class="by">${X.by(c)}</p>
<p class="lead">${lead}${X.leadFim(c)}</p>
<ul class="checks">${checks.map(c=>`<li><i class="fa-solid fa-circle-check"></i>${c}</li>`).join('')}</ul>
${a(`${X.btnTopo} <i class="fa-solid fa-arrow-right"></i>`,'btn lg')}
<p class="micro"><i class="fa-solid fa-circle-check"></i> ${X.micro}</p>
<ul class="trust">${X.confia(c).map(([ic,t])=>`<li><i class="fa-solid ${ic}"></i>${t}</li>`).join('')}</ul>
</div><div class="photo"><div class="stage">${foto()}</div></div></div>
<div class="verdict"><div><p class="t"><i class="fa-solid fa-clipboard-check"></i> ${X.veredT}</p><p>${verdict}</p></div>
<table class="glance"><caption>${X.rapidoH}</caption><tbody>${glance.map(([k,v])=>`<tr><th scope="row">${k}</th><td>${v}</td></tr>`).join('')}</tbody></table></div>
</div></header>
<section class="toc"><div class="wrap"><div class="narrow">${qa}<p><b><i class="fa-solid fa-list" style="color:var(--c)"></i> ${X.tocH}</b></p>${toc.map(([id,t])=>`<a href="#${id}">${t}</a>`).join('')}</div></div></section>
<section class="alt" id="what-is"><div class="wrap"><div class="two"><div>
<h2><i class="fa-solid ${T.ic}"></i>${X.oQueH(c)}</h2>
${oQue}
${X.oQue2(c)}
${X.oQue3(c)}
</div><div class="cards">${cards.map(([ic,t,s])=>`<div class="card"><div class="ico"><i class="fa-solid ${ic}"></i></div><p class="ti">${esc(t)}</p><p class="sm">${s}</p></div>`).join('')}</div></div></div></section>
<section id="ingredients"><div class="wrap"><div class="narrow">
<h2><i class="fa-solid fa-flask"></i>${X.rotH(c)}</h2>
<p>${X.rotP(c)}</p>
${ingrH}
<div class="note"><i class="fa-solid fa-circle-info"></i> ${X.rotNota(c)}</div>
</div></div></section>
<section class="alt" id="how-it-works"><div class="wrap">
<h2 class="center"><i class="fa-solid fa-magnifying-glass"></i>${X.apoioH(c)}</h2>
${apoio}
<p class="center" style="margin-top:26px">${a(X.saibaMais(c))}</p>
</div></section>
<section id="pros-cons"><div class="wrap">
<h2 class="center"><i class="fa-solid fa-scale-balanced"></i>${X.pcH(c)}</h2>
<div class="pc">
<div class="card pro"><p class="ti" style="color:#1a9a5b">${X.gosta}</p><ul>${pros.map(x=>`<li>${x}</li>`).join('')}</ul></div>
<div class="card con"><p class="ti" style="color:#c0392b">${X.atencao}</p><ul>${contras.map(x=>`<li>${x}</li>`).join('')}</ul></div>
</div>${vidB}</div></section>
<section class="alt" id="who"><div class="wrap"><div class="pc">
<div class="card pro"><p class="ti">${X.paraH}</p><ul>${suit.map(x=>`<li>${x}</li>`).join('')}</ul></div>
<div class="card doc"><p class="ti">${X.medicoH}</p><ul>${medico.map(x=>`<li>${x}</li>`).join('')}</ul></div>
</div></div></section>
<section id="how-to-use"><div class="wrap">
<h2 class="center"><i class="fa-solid fa-list-check"></i>${X.usoH(c)}</h2>
<div class="cards3">${passos.map(([t,s],i)=>`<div class="card"><div class="ico">${i+1}</div><p class="ti">${t}</p><p class="sm">${s}</p></div>`).join('')}</div>
</div></section>
<section class="alt" id="price"><div class="wrap">
<h2 class="center"><i class="fa-solid fa-tags"></i>${X.precoH(c)}</h2>
${precoH}
</div></section>
<section id="refund"><div class="wrap"><div class="ref">
<div class="badge">${X.selo(c)}</div>
<div><h2>${X.reembH(c)}</h2>${refundH}${a(X.reembBtn(c))}</div>
</div></div></section>
<section class="alt" id="where-to-buy"><div class="wrap"><div class="narrow center">
<h2><i class="fa-solid fa-cart-shopping"></i>${X.ondeH(c)}</h2>
<p>${X.onde(c)}</p>
${a(`${X.ondeBtn(c)} <i class="fa-solid fa-arrow-right"></i>`,'btn lg')}
</div></div></section>
<section id="faq"><div class="wrap"><div class="narrow">
<h2 class="center"><i class="fa-solid fa-circle-question"></i>${X.faqH(c)}</h2>
${faq.map(([q,r])=>`<details class="q"><summary>${esc(q)}</summary><p>${esc(r)}</p></details>`).join('\n')}
</div></div></section>
<section class="alt"><div class="wrap"><div class="narrow">
<h2 class="center">${X.fimH}</h2>
<p>${X.fim(c)}</p>
<div class="final"><div class="fph">${foto(' sm')}</div><div>
<p class="fh">${X.fimCardH(c)}</p><p>${X.fimCardP(c)}</p>
${menor?`<p class="from">${X.aPartir(c)}</p>`:''}
${a(`${X.fimBtn(c)} <i class="fa-solid fa-arrow-right"></i>`,'btn lg')}
<p class="micro"><i class="fa-solid fa-circle-check"></i> ${X.micro}</p></div></div>
<h3 style="margin-top:2rem">${X.refsH}</h3><ul class="refs">${refs.join('')}</ul>
</div></div></section>
<footer><div class="wrap"><div class="narrow">
<h3>${X.afilH}</h3>
<p>${X.afil(c)}</p>
${nutra?`<h3>${X.saudeH}</h3><p>${X.saude}</p>`:`<h3>${X.avisoH}</h3><p>${X.aviso}</p>`}
<details id="privacy"><summary><a href="#privacy">${X.privH}</a></summary><p>${X.priv}</p></details>
<details id="terms"><summary><a href="#terms">${X.termH}</a></summary><p>${X.term}</p></details>
<details id="contact"><summary><a href="#contact">${X.contH}</a></summary><p>${X.cont}</p></details>
<p style="margin-top:1.2rem">© ${y} ${X.marca(c)}</p>
</div></div></footer>
<p class="disc">${X.publi}</p>
<div class="mbar">${menor?`<span class="from">${X.aPartir(c)}</span>`:''}${a(X.barra(c),'btn')}</div>
${script}${abFim?'\n'+abFim:''}${ck?'\n'+bannerConsent(l):''}
</body>
</html>
`;
}
const Cap=s=>s?s[0].toUpperCase()+s.slice(1):s;
// 3 pacotes: o de menor preço por unidade vai pro meio (no celular ele sobe pro topo pelo CSS)
function ordemPrecos(P,menor){
  if(P.length!==3||!menor)return P;
  const i=P.findIndex(p=>p.q===menor.q);if(i!==2)return P;
  return[P[0],P[2],P[1]];
}
// frascos desenhados no cartão do pacote (até 6), só ícone
const pacoteIco=(q,nutra)=>`<span aria-hidden="true">${`<i class="fa-solid ${nutra?'fa-prescription-bottle':'fa-box'}"></i>`.repeat(Math.min(6,q))}</span>`;
const um=t=>/^[aeiou]/i.test(t)?'an':'a';

// Ficha que o robô leu na página pública do produtor (paginas_produtor.sinais.ficha). Uma por produto, em cache.
// Fica com a mais completa das páginas do produto (a oferta principal e a segunda).
// Fichas inventadas pra demo: mostram a página como ela sai quando o robô leu a página do produtor. Produtos fictícios.
const fic=(dose,porcao,ingr,selos,precos,dias,dica='')=>({imagem:'',dose,dose_dica:dica,porcao,ingredientes:ingr,selos,garantia_dias:dias,em:'2026-12-14',
  pacotes:precos.map(([q,pg])=>({q,pg,total:q*pg,frete_gratis:q>=3})),
  descricao:['This is a fictional product used in the ZenSpy demo to show how the review page looks once the manufacturer page has been read.']});
const DEMO_FICHA={
  'Exemplo Vision':{imagem:'',pacotes:[{q:1,pg:69,total:69},{q:3,pg:59,total:177,frete_gratis:true},{q:6,pg:49,total:294,frete_gratis:true}],
    garantia_dias:60,dose:'take one capsule daily with water.',porcao:'30 capsules',ingredientes:['Vitamin A','Vitamin C','Zinc','Lutein','Bilberry'],
    selos:['Made in USA','Non-GMO'],descricao:['Exemplo Vision is a fictional product used in the ZenSpy demo to show how the review page is filled.'],em:'2026-12-14'},
  'Exemplo Gluco':fic('take two capsules daily with water.','60 capsules',['Chromium','Berberine','Cinnamon bark extract','Magnesium','Zinc','Biotin'],['Made in USA','GMP certified facility','Non-GMO'],[[1,69],[3,59],[6,49]],60,'Take them 20 to 30 minutes before a meal.'),
  'Exemplo Slim':fic('take one capsule daily with water.','30 capsules',['Green tea extract','Chromium','Apple cider vinegar','Psyllium fiber','Vitamin B12'],['Made in USA','Gluten free'],[[2,79],[3,69],[6,49]],90,'Many people take it in the morning.'),
  'Exemplo Dental':fic('take one capsule daily with water.','30 capsules',['Lactobacillus paracasei','Lactobacillus reuteri','Vitamin C','Vitamin D3','Zinc'],['Made in USA','Non-GMO','Gluten free'],[[1,69],[3,59],[6,49]],60),
  'Exemplo Nerve':fic('take two capsules daily with water.','60 capsules',['Vitamin B12','Vitamin B6','Thiamin','Magnesium','Turmeric'],['GMP certified facility','Vegetarian capsule'],[[1,69],[3,59],[6,49]],60),
  'Exemplo Sleep':fic('take two capsules daily with water.','60 capsules',['Magnesium','L-theanine','Chamomile','Lemon balm','Valerian root','Melatonin'],['Made in USA','Non-GMO'],[[1,59],[3,49],[6,39]],60,'Take them in the evening, before bed.'),
  'Exemplo Joint':fic('take two capsules daily with water.','60 capsules',['Glucosamine','Chondroitin','MSM','Turmeric','Collagen'],['Made in USA','GMP certified facility'],[[1,69],[3,59],[6,49]],180),
  'Exemplo Man':fic('take two capsules daily with water.','60 capsules',['Zinc','Tongkat ali','L-arginine','Maca root','Fenugreek'],['Made in USA','Third-party tested'],[[1,69],[3,59],[6,49]],60),
  'Exemplo Prost':fic('take one capsule daily with water.','30 capsules',['Saw palmetto','Stinging nettle','Zinc','Selenium','Vitamin D3'],['Made in USA','Non-GMO'],[[1,69],[3,59],[6,49]],60)};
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
  return`<p class="cnote">✅ Lido na página do produtor${quando?` em ${quando}`:''}: ${tem.join(', ')||'pouca coisa'}.${fl.length?` Não estava lá: ${fl.join(', ')} (a página não inventa, o texto contorna).`:''}${D.img?'':' No lugar da foto entra um frasco desenhado com o nome do produto; a foto do produtor vai em Ajustar dados.'}</p>`;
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
// Vídeo review: o botão abre a busca do YouTube numa aba nova; o assinante escolhe e cola o link
export function campoVideo(p,n,val=''){
  const q=encodeURIComponent(String(n||'').trim()+' review');
  return`<div class="pgvid"><label>Vídeo review do YouTube <small>(opcional: entra na página depois dos prós e contras)</small><input id="${p}Vid" type="url" inputmode="url" placeholder="https://www.youtube.com/watch?v=..." autocomplete="off" spellcheck="false" value="${esc(val||'')}"></label>
   <p class="kcsv">${videoAutoLigado()?`<button type="button" class="kbtn kbtnv" data-vauto="${p}" data-n="${esc(n)}">🤖 achar vídeo sozinho</button> `:''}<a class="kbtn" id="${p}VidB" href="https://www.youtube.com/results?search_query=${q}" target="_blank" rel="noopener">🔎 procurar vídeo review no YouTube</a></p>
   <div id="${p}VidOk" aria-live="polite">${previaVideo(val)}</div><div id="${p}VidR" class="vidr" aria-live="polite"></div>
   <p class="cnote">O vídeo toca do YouTube, pelo player oficial: nada é baixado nem copiado. Escolhe review de alguém que usou ou analisou o produto. O radar confere o texto da página, não o que é falado no vídeo: assiste antes e evita vídeo que promete cura, mostra antes e depois ou garante resultado.</p></div>`;
}
export function previaVideo(v){
  const t=String(v||'').trim();if(!t)return'';const id=videoId(t);
  return id?`<p class="cnote pgvidok">${miniVideo(id)} ✅ Esse vídeo entra na página.</p>`
    :`<p class="cnote">⚠️ Esse link não é de um vídeo do YouTube. Cola o link do vídeo (youtube.com/watch?v=… ou youtu.be/…).</p>`;
}
// lê o campo: '' sem vídeo, null se o link não é de vídeo do YouTube (aí não baixa)
export function lerVideo(p){const t=(($(p+'Vid')||{}).value||'').trim();if(!t)return'';return videoId(t)?t:null}
export function ligarVideo(p){const i=$(p+'Vid');if(!i||i.dataset.vid)return;i.dataset.vid='1';i.addEventListener('input',()=>{const o=$(p+'VidOk');if(o)o.innerHTML=previaVideo(i.value)})}
// ---------- busca automática do vídeo review (função zenspy-video, API oficial do YouTube) ----------
// ligada com config videoAuto:true (depois da chave do YouTube no Supabase); na demo sempre, com vídeos fictícios
export const videoAutoLigado=()=>!!(S.demo||((typeof window!=='undefined'&&window.ZENCI_CONFIG)||{}).videoAuto);
const DEMO_VID=/^zsDemoVid\d\d$/;
function miniVideo(id){
  return DEMO_VID.test(id)?`<span class="vidmini" aria-hidden="true">▶</span>`
    :`<img src="https://i.ytimg.com/vi/${id}/mqdefault.jpg" alt="" width="120" height="68" loading="lazy">`;
}
const durTxt=s=>{const m=Math.floor(s/60),x=s%60;return`${m}:${String(x).padStart(2,'0')}`};
const viewsTxt=v=>v>=1e6?`${(v/1e6).toLocaleString('pt-BR',{maximumFractionDigits:1})} mi`:v>=1e3?`${Math.round(v/1e3).toLocaleString('pt-BR')} mil`:String(v);
export function demoVideos(n){
  const a=new Date(Date.now()-40*864e5).toISOString().slice(0,10),b=new Date(Date.now()-150*864e5).toISOString().slice(0,10),c=new Date(Date.now()-420*864e5).toISOString().slice(0,10);
  return{produto:n,videos:[
    {id:'zsDemoVid01',titulo:`${n} Review: My Honest Opinion After 60 Days`,canal:'Canal fictício da demo',seg:552,views:128000,data:a,por:['review no título','128.000 visualizações','do último ano']},
    {id:'zsDemoVid02',titulo:`${n} Reviews: Ingredients, Price and Refund`,canal:'Outro canal da demo',seg:741,views:36500,data:b,por:['review no título','36.500 visualizações','do último ano']},
    {id:'zsDemoVid03',titulo:`What I Learned Testing ${n}`,canal:'Terceiro canal da demo',seg:487,views:9200,data:c,por:['9.200 visualizações']}]};
}
const ERRO_VID={
  sem_chave:'A busca automática ainda não está ligada. Usa o botão de procurar no YouTube e cola o link.',
  cota:'A busca automática chegou no limite grátis de hoje do YouTube. Tenta amanhã ou usa o botão de procurar no YouTube.',
  limite:'Muitas buscas automáticas nesta hora. Tenta daqui a pouco ou usa o botão de procurar no YouTube.',
  login:'Entra de novo no ZenSpy pra usar a busca automática.'};
export function htmlAchados(p,res){
  const vs=res&&Array.isArray(res.videos)?res.videos.filter(v=>v&&videoId(v.id||'')):null;
  if(!vs)return`<p class="cnote">⚠️ ${esc(ERRO_VID[res&&res.erro]||'A busca automática falhou agora. Usa o botão de procurar no YouTube.')}</p>`;
  if(!vs.length)return`<p class="cnote">Não achei vídeo review desse produto que passe nos filtros: nome do produto no título, de 2 a 30 minutos, sem promessa de cura, alarme de golpe nem antes e depois. Usa o botão de procurar no YouTube.</p>`;
  return`<p class="cnote">${vs.length>1?`Escolhi o primeiro e deixei ${vs.length-1} ${vs.length>2?'opções':'opção'} pra trocar`:'Achei este'}. O ZenSpy escolhe pelo título, duração, visualizações e data, não pelo que é falado: assiste antes de publicar.${S.demo?' Na demo os vídeos são fictícios.':''}</p>
   <ul class="vidl">${vs.map((v,i)=>`<li${i?'':' class="on"'} data-vid="${v.id}">${miniVideo(v.id)}<div><b>${esc(v.titulo||'')}</b><small>${esc(v.canal||'')} · ${durTxt(+v.seg||0)} · ${viewsTxt(+v.views||0)} visualizações${v.data?` · ${esc(dataBr(v.data))}`:''}</small>${(v.por||[]).length?`<small class="vidpor">${esc(v.por.join(' · '))}</small>`:''}</div><button type="button" class="kbtn" data-vusar="${p}" data-id="${v.id}"${i?'':' aria-pressed="true"'}>${i?'Usar este':'✓ na página'}</button></li>`).join('')}</ul>`;
}
const dataBr=d=>/^\d{4}-\d{2}-\d{2}$/.test(d)?d.slice(8,10)+'/'+d.slice(5,7)+'/'+d.slice(0,4):'';
export function usarVideo(p,id){
  const i=$(p+'Vid');if(!i||!videoId(id))return;
  i.value=`https://www.youtube.com/watch?v=${id}`;i.dispatchEvent(new Event('input',{bubbles:true}));
  const o=$(p+'VidOk');if(o)o.innerHTML=previaVideo(i.value);
  const R=$(p+'VidR');if(R)R.querySelectorAll('[data-vusar]').forEach(b=>{const on=b.dataset.id===id;b.setAttribute('aria-pressed',on?'true':'false');b.textContent=on?'✓ na página':'Usar este';const li=b.closest('li');if(li)li.classList.toggle('on',on)});
}
export async function acharVideo(p,n){
  const R=$(p+'VidR');if(!R)return null;
  const idioma=idiomaOk(($(p+'I')||{}).value||((S.pgLink||{})[n]||{}).idioma||'en');
  R.innerHTML='<p class="cnote">🤖 Procurando vídeo review no YouTube...</p>';
  let res;
  try{
    if(S.demo)res=demoVideos(n);
    else if(!S.sb||!S.sb.functions)res={erro:'falha'};
    else{
      const{data,error}=await S.sb.functions.invoke('zenspy-video',{body:{produto:n,idioma}});
      if(error){let e={};try{e=await error.context.json()}catch(_){}res={erro:(e&&e.erro)||'falha'}}else res=data;
    }
  }catch(e){res={erro:'falha'}}
  R.innerHTML=htmlAchados(p,res);
  const v=res&&Array.isArray(res.videos)&&res.videos.find(x=>x&&videoId(x.id||''));
  if(v)usarVideo(p,v.id);
  return res;
}
if(typeof document!=='undefined'&&!globalThis.__zsVidAuto){globalThis.__zsVidAuto=1;
  document.addEventListener('click',e=>{const el=e.target&&e.target.closest?e.target:null;if(!el)return;
    const a=el.closest('[data-vauto]');if(a){e.preventDefault();a.disabled=true;acharVideo(a.dataset.vauto,a.dataset.n).finally(()=>{a.disabled=false});return}
    const u=el.closest('[data-vusar]');if(u){e.preventDefault();usarVideo(u.dataset.vusar,u.dataset.id)}});
}
export const avisoVideoRuim='Esse link não é de um vídeo do YouTube. Cola o link do vídeo ou apaga o campo.';
let ultPag=null;   // a última página baixada nesta visita, pro .zip de pôr no ar
export function baixarPagina(n,html){
  const slug=String(n).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'produto';
  ultPag={n,slug,html};
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));a.download=`${slug}-review.html`;
  document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000);
}
// .zip com a página como index.html: no Cloudflare Drop é só arrastar e a página abre no endereço que ele der
export function baixarZip(){
  if(!ultPag){toast('Baixa a página primeiro (o botão logo acima). O .zip leva a mesma página.');return false}
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([zipar([['index.html',ultPag.html]])],{type:'application/zip'}));a.download=`${ultPag.slug}-site.zip`;
  document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000);
  toast('.zip baixado. Arrasta ele no Cloudflare Drop e reivindica o site com a conta grátis pra ele não sumir em 1 hora.');return true;
}
export function guiaNoAr(){
  return`<details class="noar"><summary>🌐 Não tem hospedagem? Põe a página no ar grátis</summary><ol>
    <li>Baixa a página no botão acima e depois o <button type="button" class="kbtn" data-noar>⬇ .zip pronto pra subir</button> (dentro dele a página já se chama index.html).</li>
    <li>Abre o <a href="https://cloudflare.com/drop" target="_blank" rel="noopener noreferrer">Cloudflare Drop</a> e arrasta o .zip. Em segundos a página abre num endereço da Cloudflare: confere no celular.</li>
    <li>Esse endereço dura 1 hora. Pra página ficar, clica pra reivindicar o site e cria a conta grátis da Cloudflare com o teu e-mail.</li>
    <li>No painel da Cloudflare, liga um domínio teu (ou um subdomínio dele) ao site e cola esse endereço em “URL da tua página”: a campanha sai com ele.</li></ol>
   <p class="cnote">Pro anúncio, usa domínio próprio. Endereço grátis compartilhado serve pra conferir a página, mas o Google já parou campanha por causa de site de outro usuário no mesmo endereço (caso relatado no fórum da Netlify).</p></details>`;
}
export const avisoFalta=d=>{const f=faltam(d);return f.length?`Página baixada. Não estava na página do produtor: ${f.join(', ')}. O texto contorna sem deixar buraco.`:'Página baixada e completa. É só subir na tua hospedagem.'};

// idioma da página: o que o assinante já escolheu pra esse produto, ou o do país (Tier 1 e a maior parte da Europa medida ficam em inglês)
export const idiomaInicial=(n,cc)=>idiomaOk(((S.pgLink||{})[n]||{}).idioma||idiomaDoPais(cc));
export function seletorIdioma(id,val){
  return`<p class="pgidi"><label>Idioma da página <select id="${id}">${IDIOMAS.map(([c,nm])=>`<option value="${c}"${c===val?' selected':''}>${esc(nm)}</option>`).join('')}</select></label><small>Texto, avisos (afiliado, FDA, privacidade, termos) e botões no idioma escolhido, e o radar confere nele. Os títulos, descrições, sitelinks e frases de destaque do anúncio seguem o mesmo idioma. As palavras-chave continuam as medidas na coleta.</small></p>`;
}
// linha do kit que diz que a página vai abrir respondendo as dúvidas que o Piloto achou
export function duvLinha(duv){
  const ids=duvidasOk(duv&&duv.ids);if(!ids.length)return'';
  const em=/^\d{4}-\d\d-\d\d$/.test(duv.em||'')?duv.em.split('-').reverse().slice(0,2).join('/'):'';
  return`<p class="cnote">🔎 A página abre respondendo o que mais buscaram no teu teste: <b>${ids.map(id=>esc(duvRotulo(id))).join(', ')}</b>${em?` <small>(do Piloto em ${em})</small>`:''}. Atalhos no topo, índice começando por elas e, na ordem A, as seções delas logo depois do topo. <button type="button" class="kbtn" data-pgduv0>voltar à ordem normal</button></p>`;
}
export function caixaPagina(n,cc){
  const v=S.pgLink&&S.pgLink[n]||{};
  return`<div class="kbox"><h4>Página de review pronta (.html)</h4>
   <p>Presell de review no formato das que aprovam e convertem em saúde, já preenchida com o que o robô do ZenSpy leu na página do produtor: foto, pacotes e preços, rótulo, modo de uso, garantia e selos. Texto no tema do produto e dentro das regras do Google Ads (aviso de afiliado, aviso da FDA, privacidade, termos, sem promessa e sem contador), com o script da ponte de conversões.</p>
   <div id="kPgF">${resumoFicha((S.ficha||{})[n])}</div>
   <div class="convg"><label>Link de afiliado<input id="kPgL" type="url" inputmode="url" placeholder="https://..." autocomplete="off" spellcheck="false" value="${esc(v.link||'')}"></label><label>Nome do teu site <small>(opcional)</small><input id="kPgS" autocomplete="off" value="${esc(v.site||'')}"></label></div>
   <div id="kPgLk" aria-live="polite">${linkH(checarLink(v.link,{meta:S.meta[n],nick:S.cbNick}),esc)}</div>
   ${seletorIdioma('kPgI',idiomaInicial(n,cc))}
   ${campoVideo('kPg',n,v.video)}
   ${campoRastreio('kPg')}
   ${campoOrdem('kPg',v)}
   <div id="kPgDuv">${duvLinha(v.duv)}</div>
   ${campoConsent('kPg',v.consent!=null?v.consent:ehEuropa(cc))}
   ${camposPagina('kPg',v)}
   <p class="kcsv"><button type="button" class="kbtn" id="kPgB">⬇ baixar página (.html)</button></p>
   <div id="kPgR" aria-live="polite"></div>
   ${guiaNoAr()}
   <p class="cnote">Sem nota em estrelas e sem depoimento (nem os do produtor): o Google pede prova pra isso, e copiar derruba a conta. Na ClickBank o script usa o extclid; em outra rede, usa o campo que estiver na ponte de conversões.</p></div>`;
}

export function ligarPagina(n,tipo){
  const b=$('kPgB');if(!b)return;
  carregarFicha(n).then(f=>{const el=$('kPgF');if(el)el.innerHTML=resumoFicha(f)});
  ligarVideo('kPg');
  const il=$('kPgL');if(il&&!il.dataset.lk){il.dataset.lk='1';il.addEventListener('input',()=>{const o=$('kPgLk');if(o)o.innerHTML=linkH(checarLink(il.value,{meta:S.meta[n],nick:S.cbNick}),esc)})}
  const cx=b.closest('.kbox');if(cx&&!cx.dataset.noar){cx.dataset.noar='1';cx.addEventListener('click',e=>{if(e.target.closest('[data-noar]'))baixarZip();if(e.target.closest('[data-pgduv0]')){const v=(S.pgLink||{})[n];if(v){delete v.duv;save('zs_pglink',S.pgLink)}const el=$('kPgDuv');if(el)el.innerHTML='';toast('A página volta pra ordem normal.')}})}
  b.onclick=async()=>{
    const link=(($('kPgL')||{}).value||'').trim(),site=(($('kPgS')||{}).value||'').trim().slice(0,60);
    if(!linkOk(link)){toast('Cola o teu link de afiliado começando com https://.');return}
    const erl=erroLink(link,{meta:S.meta[n],nick:S.cbNick});if(erl){toast(erl);$('kPgL').focus();return}
    const video=lerVideo('kPg');if(video===null){toast(avisoVideoRuim);$('kPgVid').focus();return}
    const ajuste=lerCampos('kPg'),rastreio=lerRastreio('kPg'),idioma=idiomaOk(($('kPgI')||{}).value),ab=lerOrdem('kPg'),consent=lerConsent('kPg');
    if(ab.ordem==='ab'){const cv=campoVersao(link,ab.campoAB),cp=campoRede(link,($('kCvP')||{}).value);
      if(!cv){toast('Pro teste A/B, escreve o campo da versão na rede (o subid que sai no relatório dela).');$('kPgAbC').focus();return}
      if(cv===cp){toast(`O campo da versão não pode ser o mesmo da ponte (${cp}): escolhe outro subid.`);$('kPgAbC').focus();return}}
    const duv=((S.pgLink||{})[n]||{}).duv;
    S.pgLink=S.pgLink||{};S.pgLink[n]={link,site,...ajuste,idioma,video,...ab,consent,...(duv?{duv}:{})};save('zs_pglink',S.pgLink);
    const dados=dadosDe(await carregarFicha(n),ajuste);
    const html=htmlPagina({nome:n,link,site,tipo,campo:($('kCvP')||{}).value,dados,rastreio,idioma,video,...ab,consent,duvidas:duv&&duv.ids});
    const out=$('kPgR');if(out)out.innerHTML=`<p class="cnote">A página baixada passou pelo radar de política do ZenSpy:</p>`+htmlRadar(radar(html,n));
    baixarPagina(n,html);toast(avisoFalta(dados));
  };
}
