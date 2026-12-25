// Textos da página de review por idioma. O inglês é o texto original da página (pagina.js); os outros são
// traduções feitas à mão, no mesmo tom: sem promessa, sem "site oficial", sem nota em estrelas, sem urgência.
// Cada função recebe o contexto c montado em htmlPagina (nome, pacotes, garantia, ficha já traduzida...).
// Regras de cada idioma que o radar e o checador do ZenSpy cobram: não usar "grátis/gratis" solto (frete vira
// "gratuito"/"sin costo"), não usar "melhor/best", não escrever "trata de" nem "cura" fora do aviso de saúde.

import * as ES from './idioma/es.js?v=1';
import * as PT from './idioma/pt.js?v=1';
import * as DE from './idioma/de.js?v=1';
import * as FR from './idioma/fr.js?v=1';
import * as IT from './idioma/it.js?v=1';
import * as NL from './idioma/nl.js?v=1';
import * as SV from './idioma/sv.js?v=1';
import * as DA from './idioma/da.js?v=1';
import * as NO from './idioma/no.js?v=1';
// idiomas que trazem também as peças da tabela (forma, mês, dose...) no próprio arquivo
const NOVOS={nl:NL,sv:SV,da:DA,no:NO};

export const IDIOMAS=[['en','English'],['es','Español'],['pt','Português'],['de','Deutsch'],['fr','Français'],['it','Italiano'],['nl','Nederlands'],['sv','Svenska'],['da','Dansk'],['no','Norsk']];
const PAIS_IDIOMA={DE:'de',AT:'de',CH:'de',FR:'fr',BE:'fr',LU:'fr',ES:'es',MX:'es',AR:'es',CO:'es',CL:'es',PE:'es',IT:'it',PT:'pt',BR:'pt',NL:'nl',SE:'sv',DK:'da',NO:'no'};
export const idiomaDoPais=cc=>PAIS_IDIOMA[String(cc||'').toUpperCase()]||'en';
export const idiomaOk=l=>IDIOMAS.some(([k])=>k===l)?l:'en';

const MES={
  en:['January','February','March','April','May','June','July','August','September','October','November','December'],
  es:['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'],
  pt:['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'],
  de:['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'],
  fr:['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'],
  it:['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre','novembre','dicembre']};
// data completa (dia em que o robô leu a página do produtor) e mês/ano (atualizado em)
export function dataLonga(l,y,m,d){const M=MES[l]||MES.en,mm=M[m];
  if(NOVOS[l])return NOVOS[l].DATA(d,mm,y);
  return l==='en'?`${mm} ${d}, ${y}`:l==='de'?`${d}. ${mm} ${y}`:l==='es'||l==='pt'?`${d} de ${mm} de ${y}`:`${d} ${mm} ${y}`}
export function mesAno(l,y,m){const M=MES[l]||MES.en,mm=M[m];return l==='es'||l==='pt'?`${mm} de ${y}`:`${mm} ${y}`}
export const dinheiro=(l,v)=>{const s=Math.round(v*100)%100?v.toFixed(2):String(Math.round(v));return l==='en'?'$'+s:'US$ '+(l==='en'?s:s.replace('.',','))};
const lista=(l,a)=>{const e={en:'and',es:'y',pt:'e',de:'und',fr:'et',it:'e'}[l]||(NOVOS[l]&&NOVOS[l].E)||'and';return a.length<2?a.join(''):a.slice(0,-1).join(', ')+' '+e+' '+a[a.length-1]};
const listaOu=(l,a)=>{const e={en:'or',es:'o',pt:'ou',de:'oder',fr:'ou',it:'o'}[l]||(NOVOS[l]&&NOVOS[l].OU)||'or';return a.length<2?a.join(''):a.slice(0,-1).join(', ')+' '+e+' '+a[a.length-1]};
const Cap=s=>s?s[0].toUpperCase()+s.slice(1):s;

// ---------- o que vem da ficha (em inglês, da página do produtor) traduzido por padrão, sem tradutor pago ----------
const FORMA={capsule:{es:['cápsula','cápsulas'],pt:['cápsula','cápsulas'],de:['Kapsel','Kapseln'],fr:['gélule','gélules'],it:['capsula','capsule']},
  tablet:{es:['tableta','tabletas'],pt:['comprimido','comprimidos'],de:['Tablette','Tabletten'],fr:['comprimé','comprimés'],it:['compressa','compresse']},
  softgel:{es:['cápsula blanda','cápsulas blandas'],pt:['cápsula gelatinosa','cápsulas gelatinosas'],de:['Weichkapsel','Weichkapseln'],fr:['capsule molle','capsules molles'],it:['perla','perle']},
  gummy:{es:['gomita','gomitas'],pt:['goma','gomas'],de:['Fruchtgummi','Fruchtgummis'],fr:['gomme','gommes'],it:['caramella gommosa','caramelle gommose']},
  pill:{es:['cápsula','cápsulas'],pt:['cápsula','cápsulas'],de:['Kapsel','Kapseln'],fr:['gélule','gélules'],it:['capsula','capsule']},
  scoop:{es:['medida','medidas'],pt:['dosador','dosadores'],de:['Messlöffel','Messlöffel'],fr:['dose','doses'],it:['misurino','misurini']},
  drop:{es:['gota','gotas'],pt:['gota','gotas'],de:['Tropfen','Tropfen'],fr:['goutte','gouttes'],it:['goccia','gocce']},
  strip:{es:['tira','tiras'],pt:['tira','tiras'],de:['Streifen','Streifen'],fr:['bande','bandes'],it:['striscia','strisce']}};
const NUM={es:['','una','dos','tres'],pt:['','uma','duas','três'],de:['','eine','zwei','drei'],fr:['','une','deux','trois'],it:['','una','due','tre']};
const NUM_M={es:['','un','dos','tres'],pt:['','um','dois','três'],de:['','einen','zwei','drei'],fr:['','un','deux','trois'],it:['','un','due','tre']};
const MASC={es:{},pt:{comprimido:1,dosador:1},de:{Messlöffel:1,Tropfen:1,Streifen:1,Fruchtgummi:1},fr:{comprimé:1},it:{misurino:1}};
function formaDe(t){const m=String(t||'').toLowerCase();
  return /soft ?gel/.test(m)?'softgel':/gumm/.test(m)?'gummy':/tablet/.test(m)?'tablet':/scoop/.test(m)?'scoop':/drop/.test(m)?'drop':/strip/.test(m)?'strip':/pill/.test(m)?'pill':/cap/.test(m)?'capsule':null}
// "take one (1) capsule daily with an 8 oz glass of water." -> {q:1,forma:'capsule',vezes:1,agua:true,refeicao:null}
export function lerDose(dose){
  const s=String(dose||'').toLowerCase();if(!s)return null;
  const m=s.match(/\b(one|two|three|1|2|3|a single|a)\b\s*(?:\(\d\)\s*)?(?:veggie\s+|vegetarian\s+|vegetable\s+)?(capsules?|tablets?|softgels?|soft gels?|gumm(?:y|ies)|pills?|scoops?|drops?|strips?|caps)\b/);
  if(!m)return null;
  const q={one:1,1:1,'a single':1,a:1,two:2,2:2,three:3,3:3}[m[1]]||null,forma=formaDe(m[2]);
  if(!q||!forma)return null;
  const vezes=/twice|two times|2 times/.test(s)?2:/daily|a day|per day|each day|once|every day|every morning|every evening/.test(s)?1:null;
  if(!vezes)return null;
  const refeicao=/empty stomach/.test(s)?'jejum':/before (?:a |your |each )?(?:meal|breakfast|food)/.test(s)?'antes':/after (?:a |your )?(?:meal|breakfast|food)/.test(s)?'depois':/with (?:a |your )?(?:meal|breakfast|food|dinner|lunch)/.test(s)?'com':null;
  return{q,forma,vezes,agua:/water/.test(s),refeicao};
}
const fNome=(l,forma,q)=>{const f=FORMA[forma]&&FORMA[forma][l];return f?f[q===1?0:1]:''};
const qtd=(l,forma,q)=>{const f=fNome(l,forma,1);return(MASC[l]&&MASC[l][f]?NUM_M:NUM)[l][q]||String(q)};
export function doseFrase(l,d){
  if(!d)return'';const f=fNome(l,d.forma,d.q),n=qtd(l,d.forma,d.q);
  const X={
    es:`tome ${n} ${f} ${d.vezes===2?'dos veces al día':'al día'}${d.agua?' con un vaso de agua':''}${{com:', con una comida',antes:', antes de una comida',depois:', después de una comida',jejum:', en ayunas'}[d.refeicao]||''}.`,
    pt:`tome ${n} ${f} ${d.vezes===2?'duas vezes ao dia':'por dia'}${d.agua?' com um copo de água':''}${{com:', junto com uma refeição',antes:', antes de uma refeição',depois:', depois de uma refeição',jejum:', em jejum'}[d.refeicao]||''}.`,
    de:`${n} ${f} ${d.vezes===2?'zweimal täglich':'täglich'}${d.agua?' mit einem Glas Wasser':''}${{com:' zu einer Mahlzeit',antes:' vor einer Mahlzeit',depois:' nach einer Mahlzeit',jejum:' auf nüchternen Magen'}[d.refeicao]||''} einnehmen.`,
    fr:`prendre ${n} ${f} ${d.vezes===2?'deux fois par jour':'par jour'}${d.agua?' avec un verre d’eau':''}${{com:', au cours d’un repas',antes:', avant un repas',depois:', après un repas',jejum:', à jeun'}[d.refeicao]||''}.`,
    it:`assumere ${n} ${f} ${d.vezes===2?'due volte al giorno':'al giorno'}${d.agua?' con un bicchiere d’acqua':''}${{com:', durante un pasto',antes:', prima di un pasto',depois:', dopo un pasto',jejum:', a stomaco vuoto'}[d.refeicao]||''}.`};
  return X[l]||(NOVOS[l]?NOVOS[l].DOSE(n,f,d):'');
}
// dica de horário que o produtor deu (só os padrões que dá pra traduzir sem erro)
export function dicaFrase(l,dica){
  const s=String(dica||'').toLowerCase();if(!s)return'';
  const mm=s.match(/(\d+)\s*(?:to|-|–)\s*(\d+)\s*minutes? before (?:a |your |each )?(?:meal|breakfast|food)/);
  const T={
    min:{es:(a,b)=>`Tómelo de ${a} a ${b} minutos antes de una comida.`,pt:(a,b)=>`Tome de ${a} a ${b} minutos antes de uma refeição.`,de:(a,b)=>`${a} bis ${b} Minuten vor einer Mahlzeit einnehmen.`,fr:(a,b)=>`À prendre ${a} à ${b} minutes avant un repas.`,it:(a,b)=>`Da assumere ${a}-${b} minuti prima di un pasto.`},
    manha:{es:'Mucha gente lo toma por la mañana.',pt:'Muita gente toma pela manhã.',de:'Viele nehmen es morgens ein.',fr:'Beaucoup le prennent le matin.',it:'Molti lo assumono al mattino.'},
    noite:{es:'Se suele tomar por la noche, antes de dormir.',pt:'Costuma ser tomado à noite, antes de dormir.',de:'Wird meist abends vor dem Schlafengehen eingenommen.',fr:'Se prend en général le soir, avant le coucher.',it:'Di solito si assume la sera, prima di dormire.'},
    refeicao:{es:'Tómelo con una comida.',pt:'Tome junto com uma refeição.',de:'Zu einer Mahlzeit einnehmen.',fr:'À prendre au cours d’un repas.',it:'Da assumere durante un pasto.'},
    jejum:{es:'Tómelo en ayunas.',pt:'Tome em jejum.',de:'Auf nüchternen Magen einnehmen.',fr:'À prendre à jeun.',it:'Da assumere a stomaco vuoto.'}};
  if(NOVOS[l]){const D=NOVOS[l].DICA;for(const k in T)T[k][l]=D[k]}
  if(mm)return T.min[l]?T.min[l](mm[1],mm[2]):'';
  const k=/empty stomach/.test(s)?'jejum':/at night|before bed|bedtime|in the evening/.test(s)?'noite':/in the morning|morning/.test(s)?'manha':/with (?:a |your )?(?:meal|food)/.test(s)?'refeicao':null;
  return k&&T[k][l]||'';
}
export function porcaoFrase(l,p){
  const m=String(p||'').match(/^(\d+)\s+(capsules|tablets|softgels|gummies|pills|veggie caps|strips)/i);if(!m)return'';
  return`${m[1]} ${fNome(l,formaDe(m[2]),+m[1])}`;
}
const SELO={'Made in USA':{es:'Hecho en EE. UU.',pt:'Fabricado nos Estados Unidos',de:'Hergestellt in den USA',fr:'Fabriqué aux États-Unis',it:'Prodotto negli Stati Uniti'},
  'GMP certified facility':{es:'Fábrica con certificación GMP',pt:'Fábrica com certificação GMP',de:'GMP-zertifizierte Herstellung',fr:'Site de fabrication certifié GMP',it:'Stabilimento certificato GMP'},
  'Non-GMO':{es:'Sin transgénicos',pt:'Sem transgênicos',de:'Ohne Gentechnik',fr:'Sans OGM',it:'Senza OGM'},
  'Gluten free':{es:'Sin gluten',pt:'Sem glúten',de:'Glutenfrei',fr:'Sans gluten',it:'Senza glutine'},
  'Vegetarian capsule':{es:'Cápsula vegetal',pt:'Cápsula vegetal',de:'Vegetarische Kapsel',fr:'Gélule végétale',it:'Capsula vegetale'},
  'Vegan':{es:'Vegano',pt:'Vegano',de:'Vegan',fr:'Vegan',it:'Vegano'},
  'Third-party tested':{es:'Probado por un laboratorio independiente',pt:'Testado por laboratório independente',de:'Von unabhängigem Labor geprüft',fr:'Testé par un laboratoire indépendant',it:'Testato da un laboratorio indipendente'},
  'Soy free':{es:'Sin soja',pt:'Sem soja',de:'Sojafrei',fr:'Sans soja',it:'Senza soia'},
  'Dairy free':{es:'Sin lácteos',pt:'Sem lactose',de:'Milchfrei',fr:'Sans produits laitiers',it:'Senza latticini'}};
export const seloL=(l,s)=>l==='en'?s:(SELO[s]&&SELO[s][l])||s;
const ALERG={soy:{es:'soja',pt:'soja',de:'Soja',fr:'soja',it:'soia'},milk:{es:'leche',pt:'leite',de:'Milch',fr:'lait',it:'latte'},wheat:{es:'trigo',pt:'trigo',de:'Weizen',fr:'blé',it:'grano'},
  egg:{es:'huevo',pt:'ovo',de:'Ei',fr:'œuf',it:'uovo'},eggs:{es:'huevo',pt:'ovo',de:'Ei',fr:'œuf',it:'uovo'},fish:{es:'pescado',pt:'peixe',de:'Fisch',fr:'poisson',it:'pesce'},
  shellfish:{es:'mariscos',pt:'frutos do mar',de:'Schalentiere',fr:'crustacés',it:'crostacei'},'tree nuts':{es:'frutos secos',pt:'castanhas',de:'Schalenfrüchte',fr:'fruits à coque',it:'frutta a guscio'},
  peanuts:{es:'cacahuete',pt:'amendoim',de:'Erdnüsse',fr:'arachides',it:'arachidi'}};
export const alergL=(l,a)=>l==='en'?a:(ALERG[a]&&ALERG[a][l])||a;

// ---------- textos da página ----------
// c: contexto. Campos: n (nome escapado), nm (nome cru), y, mz (mês/ano atualizado), visto (data lida), nutra, unid, unids, U(q),
// din(v), D (dados limpos), menor, mini, P, fretes, diasFr, porDia, forma1 (forma no singular), formaN, st, autor, tema, temaRaw, um,
// dose, doseCap, dica, porcao, contem (lista), contemTxt, ingr (nomes), biotina, nCart
export const TX={};
TX.en={
  lang:'en',review:'Review',ou:'or',unidade:nutra=>nutra?['bottle','bottles']:['unit','units'],forma:(f,q)=>q===1?f:f+'s',
  titulo:c=>`${c.n} Review ${c.y}: Ingredients, Price &amp; What to Know Before You Buy`,
  desc:c=>`An honest ${c.n} review: what is on the label, how to use it, package prices, the refund policy and who it may suit.`,
  h1:(c,tema)=>`${c.n} Review ${c.y}: What's Really Inside This ${tema}?`,
  autor:st=>st?`${st} Editorial Team`:'Our Editorial Team',autorLd:st=>st?st+' Editorial Team':'Editorial Team',
  verPreco:'Check Price',
  eyebrow:c=>`Independent Product Review · Updated ${c.mz}`,
  by:c=>`By ${c.autor} · Facts checked on the manufacturer's website on ${c.visto} · 7 min read`,
  leadFim:c=>` We read the ${c.nutra?'label':'product page'}, the order page and the refund policy so you can decide with the facts in front of you.`,
  check1:c=>c.dose?`${c.doseCap.replace(/\.$/,'')}${c.porcao?` · ${c.porcao} per ${c.unid}`:''}`:c.nutra?'Label, serving and ingredients reviewed':'Product page and specs reviewed',
  check2:c=>c.menor?`From ${c.din(c.menor.pg)} per ${c.unid} on the ${c.menor.q}-${c.unid} package${c.fretes.includes(c.menor.q)?', free shipping in the US':''}`:'Packages and checkout total explained',
  check3:c=>c.D.dias?`${c.D.dias}-day money-back guarantee, per the manufacturer`:'Refund terms explained before you order',
  btnTopo:`Check Today's Price on the Manufacturer's Website`,
  alt:c=>`${c.n} ${c.nutra?'bottle':'product photo'}`,
  veredT:'Quick verdict',
  vered:c=>`${c.n} is ${c.nutra?`${c.um} ${c.temaRaw.toLowerCase()}`:'a product'}${c.D.porcao&&c.porDia?` taken as ${c.porDia===1?'one':'two'} ${c.porDia===1?c.forma1:c.formaN} a day`:''}${c.D.ingr.length?`, with ${c.D.ingr.length} ingredients listed on the label`:''}, sold online by its manufacturer${c.menor?` from ${c.din(c.menor.pg)} per ${c.unid}`:''}. It may suit adults who want a simple ${c.nutra?'daily wellness':'everyday'} habit and who read the ${c.nutra?'label':'product details'} first${c.D.dias?`, and the ${c.D.dias}-day refund window lowers the cost of trying it`:''}. Results vary from person to person.`,
  card:c=>[[c.nutra?'Daily use':'How it is used',c.dose?c.doseCap:'As the label directs'],
    [c.nutra?'Per bottle':'In the box',c.porcao?`${c.porcao}${c.diasFr?`, about a ${c.diasFr}-day supply`:''}`:'See the product page'],
    [c.nutra?'Ingredients':'Specs',c.D.ingr.length?`${c.D.ingr.length} on the label${c.contem.length?`, contains ${c.contemTxt}`:''}`:'Listed on the seller page'],
    ['Refund policy',c.D.dias?`${c.D.dias} days, per the manufacturer`:'Stated at checkout']],
  oQueDesc:(c,d0,d1)=>`<p>Here is how the manufacturer describes it: <q>${d0}</q>${d1?` It also says: <q>${d1}</q>`:''}</p>`,
  oQue:c=>`<p>${c.n} is ${c.nutra?`a dietary supplement sold online by its manufacturer and positioned as ${c.um} ${c.tema.toLowerCase()}`:'a product sold online by its seller'}.${c.dose?` The label suggests ${c.doseEsc.replace(/\.$/,'')}.`:''}</p>`,
  oQue2:c=>`<p>It is meant for adults who want to add it to their daily routine${c.nutra?', alongside balanced meals, movement, sleep and regular checkups, not as a replacement for medical care':''}. Experiences vary from person to person.</p>`,
  oQue3:c=>`<p>This site is not run by the maker of ${c.n}. We only describe what we could check on the ${c.nutra?'label':'product page'} and the order page.</p>`,
  oQueH:c=>`What is ${c.n}?`,
  rotH:c=>c.nutra?`What's on the ${c.n} Label`:`What You Get With ${c.n}`,
  rotP:c=>c.nutra?'Here is what the manufacturer lists on the Supplement Facts label.':'Here is what the seller lists on the product page.',
  rotFonte:c=>`From the ${c.nutra?'Supplement Facts label':'product page'} on the manufacturer's website, checked ${c.visto}. Amounts per serving are on the label.${c.contem.length?` <b>Contains ${c.contemTxt}.</b>`:''}`,
  rotFalta:c=>`The manufacturer's page did not list the ingredients when we checked (${c.visto}). Ask the seller for the full label before you order.`,
  rotNota:c=>c.nutra?'Read the full label before you buy, especially if you take medication, are pregnant or nursing, or have allergies.':'Check the size, materials and what comes in the box before you buy.',
  apoioH:c=>c.nCart?`What the ${c.n} Ingredients Are Known For`:`What People Look For in ${c.um} ${c.tema}`,
  apoioP:c=>`${c.n} does not publish a single secret mechanism. What it offers is a daily mix of ingredients with known roles in the body. Here is what the main ones are known for.`,
  apoioFoco:'These are the points most buyers in this category compare. They describe what the product is positioned for, not a promised result.',
  tambem:x=>`Also on the label: ${x}.`,
  saibaMais:c=>`Learn More About ${c.n}`,
  pcH:c=>`${c.n} Pros and Cons`,gosta:'What we like',atencao:'What to keep in mind',
  pros:c=>[c.dose&&`Easy routine: ${c.doseEsc.replace(/\.$/,'')}`,
    c.D.ingr.length&&`Full ingredient list shown on the manufacturer's website (${c.D.ingr.length} items)`,
    ...c.selosPro,
    c.menor&&c.P.length>1&&`Price drops to ${c.din(c.menor.pg)} per ${c.unid} on the ${c.menor.q}-${c.unid} package`,
    c.fretes.length&&`Free shipping in the US on the ${c.fretes.join(' and ')}-${c.unid} package${c.fretes.length>1?'s':''}`,
    c.D.dias&&`${c.D.dias}-day refund window, per the manufacturer`,
    'The checkout shows the full total before you pay'],
  contras:c=>['Sold online through the manufacturer\'s website',
    c.mini&&c.mini.q>1&&`Smallest package is ${c.mini.q} ${c.unids}`,
    c.contem.length&&`Contains ${c.contemTxt}`,
    c.biotina&&'High biotin doses can affect some lab tests',
    'Results vary and take consistent daily use',
    c.D.dias&&'Read the return conditions: return shipping is not always refunded'],
  paraH:'Who it may suit',medicoH:'Talk to your doctor first if',
  para:c=>[c.nutra?`Adults looking for ${c.um} ${c.tema.toLowerCase()} that fits into a simple daily routine`:'People who want to check the specs before they order',
    c.porDia===1?`People who prefer one ${c.formaEsc?c.formaEsc:'capsule'} a day over several products`:'People who like to read the label before they try something new',
    c.D.dias?`Anyone who wants to try it with a ${c.D.dias}-day refund window`:'Anyone who reads the refund terms before ordering'],
  medico:c=>['You are pregnant or nursing','You are under 18','You have a medical condition or take prescription medication',
    c.contem.length&&`You have an allergy to ${c.contemOu}`,
    c.biotina&&'You have blood tests coming up (biotin can affect some results)'],
  usoH:c=>`How to Use ${c.n}`,
  passos:c=>[[c.dose?c.passo1:c.nutra?'Follow the label':'Read the instructions',
      c.dose?c.doseCap:c.nutra?'Take the serving printed on the label and do not go beyond it.':'Set it up as the seller describes.'],
    c.dica?['Timing',c.dica]:['Make it a routine',c.nutra?'Supplements are meant to be used consistently, at about the same time each day.':'Use it as described for a fair trial.'],
    ['Stay consistent',c.nutra?'Daily use over several weeks gives you a fair picture. Do not exceed the suggested use. Keep out of reach of children.':'Keep your order details if you need the return policy.']],
  passo1:d=>Cap(d.replace(/^take\s+/i,'').replace(/\.$/,'')).split(/ with | before | after /i)[0],
  precoH:c=>`${c.n} Price and Packages`,
  precoP:c=>`Prices as shown on the manufacturer's order page on ${c.visto}. They can change, so confirm the total at checkout.`,
  menorTag:c=>'Lowest price per '+c.unid,
  supri:(c,d)=>`${d}-day supply`,
  pacote:(c,p)=>`${p.q} ${c.U(p.q)}`,
  porUn:c=>`/${c.unid}`,
  total:(c,p)=>`${c.din(p.total)} total${p.frete?' · free shipping in the US':' + shipping'}`,
  escolher:(c,p)=>`Choose ${p.q} ${Cap(c.U(p.q))}`,
  precoFalta:c=>`The manufacturer's order page did not show the package prices when we checked (${c.visto}). The checkout shows the packages and the final total before you pay.`,
  verPacotes:c=>`See Today's ${c.n} Packages`,
  selo:c=>c.D.dias?`<span class="n">${c.D.dias}</span><span>DAY</span><span class="small">money-back</span>`:'<i class="fa-solid fa-rotate-left" style="font-size:2.6rem"></i><span class="small" style="margin-top:.4rem">refund policy</span>',
  reembH:c=>c.D.dias?`The ${c.D.dias}-Day Refund Policy`:`${c.n} Refund Policy`,
  reemb:c=>c.D.dias?`<p>According to the manufacturer, ${c.n} comes with a ${c.D.dias}-day money-back guarantee. That gives you time to see whether it fits your routine. Read the terms before you order: some sellers ask you to send back the ${c.unids}, even empty ones, and return shipping is not always refunded.</p>`
    :`<p>Read the refund terms on the checkout page before you order: some sellers ask you to send back the ${c.unids}, even empty ones, and return shipping is not always refunded.</p>`,
  reembBtn:c=>c.D.dias?`Try ${c.n} With the ${c.D.dias}-Day Policy`:`See the Refund Terms`,
  ondeH:c=>`Where to Buy ${c.n}`,
  onde:c=>`${c.n} is sold through the manufacturer's website. Buying there means the seller's refund policy applies to your order, and you see the current packages and the final total before you pay. Listings on other marketplaces may come from third parties.`,
  ondeBtn:c=>`Go to the ${c.n} Website`,
  faqH:c=>`${c.n} FAQ`,
  faq:c=>{const nm=c.nm,D=c.D;return[
    [`What is ${nm}?`,`${nm} is ${c.nutra?`a dietary supplement positioned as ${c.um} ${c.temaRaw.toLowerCase()}`:'a product'} sold online through the manufacturer's website.${c.porcaoRaw?` Each ${c.unid} has ${c.porcaoRaw}.`:''}`],
    [`What ingredients are in ${nm}?`,D.ingr.length?`According to the label: ${c.ingr.join(', ')}.${c.contem.length?` It contains ${c.contem.join(', ')}.`:''} Check the label for the amount of each one.`:`The full list is on the ${c.nutra?'Supplement Facts label':'product page'}. Check it before you order, especially if you have allergies.`],
    [`How do I take ${nm}?`,c.dose?`${Cap(c.dose.replace(/\.$/,''))}.${c.dicaRaw?' '+c.dicaRaw:''}`:'Follow the directions on the label and do not go beyond the suggested use.'],
    [`How much does ${nm} cost?`,c.P.length?`On the manufacturer's order page (${c.visto}): ${c.P.map(p=>`${p.q} ${c.U(p.q)} at ${c.din(p.pg)} each (${c.din(p.total)} total${p.frete?', free shipping in the US':''})`).join('; ')}. Prices can change, so check the checkout total before you pay.`:"The current packages are on the manufacturer's order page. The checkout shows the final total before you pay."],
    [`How long until I notice anything?`,'It varies from person to person, and no review can tell you how it will work for you. Most people give a daily supplement several weeks of consistent use before they judge it.'],
    [`Does ${nm} have side effects?`,c.nutra?`Talk to your doctor before you start any new supplement, especially if you are pregnant or nursing, take medication or have a medical condition.${c.contem.length?` ${nm} contains ${c.contem.join(', ')}.`:''}${c.biotina?' Biotin can affect some lab test results.':''}`:'Read the safety notes and instructions that come with the product.'],
    [`Can I get a refund?`,D.dias?`The manufacturer states a ${D.dias}-day money-back guarantee. Read the return terms before you order.`:'The seller states its refund policy on the checkout page. Read the terms before you order.'],
    [`Where can I buy ${nm}?`,"Through the manufacturer's website. Buying there means the seller's refund policy applies to your order. Listings on other marketplaces may come from third parties."]]},
  fimH:'Final Verdict',
  fim:c=>`${c.n} is ${c.nutra?`a daily ${c.tema.toLowerCase()}`:'a product'}${c.D.ingr.length?` with a published label`:''}${c.menor?`, priced from ${c.din(c.menor.pg)} per ${c.unid}`:''}${c.D.dias?` and backed by a ${c.D.dias}-day refund window`:''}. If you have read the label and the price fits your budget, the manufacturer's website shows today's packages and the final total before you pay. ${c.nutra?'If you take medication or have a health condition, check with your doctor first.':''}`,
  fimBtn:c=>`Check the ${c.n} Price`,
  refsH:'References',
  refOds:nome=>`NIH Office of Dietary Supplements. ${nome}, Fact Sheet for Health Professionals.`,
  refRot:c=>`${c.n} ${c.nutra?'label (Supplement Facts), ':''}order page and refund policy on the manufacturer's website, viewed ${c.visto}.`,
  afilH:'Affiliate Disclosure',
  afil:c=>`${c.st||'This site'} is an independent review site and is not run by the maker of ${c.n}. When you buy through links on this page we may earn a commission from the seller. This does not change the price you pay.`,
  saudeH:'Health Disclaimer',
  saude:'These statements have not been evaluated by the Food and Drug Administration. This product is not intended to diagnose, treat, cure or prevent any disease. The information on this page is for general education and is not medical advice. Consult your doctor before using any supplement. Individual results vary.',
  avisoH:'Disclaimer',
  aviso:"The information on this page is for general education. Check the product details and the return policy on the seller's website before you buy.",
  privH:'Privacy Policy',priv:"This site does not ask you for personal information. Links to the seller may carry a tracking code so the seller can credit this site for a purchase, and this page may use analytics or advertising tags to measure visits. On the seller's website, its own privacy policy applies.",
  termH:'Terms of Use',term:'The content on this site is provided as is, for information only. Prices, offers and policies belong to the seller and may change. We are not responsible for orders placed on third-party websites.',
  contH:'Contact',cont:'Questions or corrections about this review: use the contact details of the site that publishes this page.',
  marca:c=>c.st||`${c.n} Review`,
  publi:'Advertising disclosure: independent review. We may earn a commission if you buy through links on this page, at no extra cost to you.',
  barra:c=>`Check ${c.n} Price`,
  toc:c=>[['what-is','What is '+c.n+'?'],['ingredients',c.nutra?"What's on the label":"What's in the box"],['how-it-works',c.nCart?'What the ingredients are known for':'What people look for'],['pros-cons','Pros and cons'],['who','Who it may suit'],['how-to-use','How to use it'],['price','Price and packages'],['refund','Refund policy'],['faq','FAQ']],
  tocH:'In this review',
};

// os outros idiomas: textos da página (tx), nichos (ni) e ingredientes (ing), um arquivo por idioma
const LS={es:ES,pt:PT,de:DE,fr:FR,it:IT,...NOVOS};
// tabelas da ficha (forma, número, mês, selo, alérgeno) dos idiomas novos
for(const[l,M]of Object.entries(NOVOS)){
  MES[l]=M.MES;NUM[l]=M.NUM;NUM_M[l]=M.NUM_M;MASC[l]=M.MASC;
  for(const k in FORMA)FORMA[k][l]=M.FORMA[k];
  for(const k in SELO)SELO[k][l]=M.SELO[k];
  for(const k in ALERG)ALERG[k][l]=M.ALERG[k];
}
export const NIL={},INGL={};
for(const[l,M]of Object.entries(LS)){
  TX[l]={...M.tx,forma:(f,q)=>fNome(l,f,q),num:(f,q)=>qtd(l,f,q)};
  for(const[k,v]of Object.entries(M.ni))(NIL[k]=NIL[k]||{})[l]=v;
  for(const[k,v]of Object.entries(M.ing))(INGL[k]=INGL[k]||{})[l]=v;
}

// ---------- peças de conversão (resumo no topo, faixa de confiança, economia nos pacotes, cartão final) ----------
// Só fato da ficha: nada de "mais vendido", estrelas, depoimento, contador ou "site oficial".
const pct=(c,p)=>c.mini&&p.q>c.mini.q&&p.pg<c.mini.pg?Math.round((1-p.pg/c.mini.pg)*100):0;
const EXTRA={
  en:{
    confia:c=>[['fa-rotate-left',c.D.dias?`${c.D.dias}-day refund policy`:'Refund terms shown before you pay'],['fa-store',"Sold on the manufacturer's website"],['fa-receipt','Final total shown before you pay']],
    rapidoH:'At a glance',
    rapido:c=>[['Type',c.nutra?Cap(c.temaRaw.toLowerCase()):'Product'],c.dose&&['Daily use',c.doseCap],c.porcao&&[`Per ${c.unid}`,`${c.porcao}${c.diasFr?`, about ${c.diasFr} days`:''}`],
      c.D.ingr.length&&['Ingredients',`${c.D.ingr.length} listed on the label`],c.menor&&['Price',`From ${c.din(c.menor.pg)} per ${c.unid}`],c.D.dias&&['Refund policy',`${c.D.dias} days, per the manufacturer`],['Where to buy',"The manufacturer's website"]].filter(Boolean),
    poupa:(c,p)=>{const x=pct(c,p);return x>=5?`${x}% less per ${c.unid} than the ${c.mini.q}-${c.unid} package`:''},
    aPartir:c=>c.menor?`From ${c.din(c.menor.pg)} per ${c.unid}`:'',
    micro:'You see the final total before you pay.',
    garLinha:c=>c.D.dias?`Every package is covered by the ${c.D.dias}-day money-back guarantee, per the manufacturer.`:'The refund terms are shown at checkout, before you pay.',
    fimCardH:c=>`Ready to try ${c.n}?`,
    fimCardP:c=>`Read the label, pick the package that fits your routine and check the total at checkout.${c.D.dias?` The ${c.D.dias}-day refund policy applies to your order.`:''}`,
  },
  es:{
    confia:c=>[['fa-rotate-left',c.D.dias?`Política de reembolso de ${c.D.dias} días`:'Reembolso explicado antes de pagar'],['fa-store','Se vende en el sitio del fabricante'],['fa-receipt','Ve el total final antes de pagar']],
    rapidoH:'En resumen',
    rapido:c=>[['Tipo',c.nutra?Cap(c.temaRaw):'Producto'],c.dose&&['Uso diario',c.doseCap],c.porcao&&[`Por ${c.unid}`,`${c.porcao}${c.diasFr?`, unos ${c.diasFr} días`:''}`],
      c.D.ingr.length&&['Ingredientes',`${c.D.ingr.length} en la etiqueta`],c.menor&&['Precio',`Desde ${c.din(c.menor.pg)} por ${c.unid}`],c.D.dias&&['Reembolso',`${c.D.dias} días, según el fabricante`],['Dónde comprar','El sitio del fabricante']].filter(Boolean),
    poupa:(c,p)=>{const x=pct(c,p);return x>=5?`${x}% menos por ${c.unid} que el paquete de ${c.mini.q}`:''},
    aPartir:c=>c.menor?`Desde ${c.din(c.menor.pg)} por ${c.unid}`:'',
    micro:'Ve el total final antes de pagar.',
    garLinha:c=>c.D.dias?`Todos los paquetes tienen la garantía de reembolso de ${c.D.dias} días, según el fabricante.`:'Las condiciones de reembolso aparecen al pagar, antes de confirmar.',
    fimCardH:c=>`¿Quiere probar ${c.n}?`,
    fimCardP:c=>`Lea la etiqueta, elija el paquete que encaja con su rutina y revise el total al pagar.${c.D.dias?` La política de reembolso de ${c.D.dias} días cubre su pedido.`:''}`,
  },
  pt:{
    confia:c=>[['fa-rotate-left',c.D.dias?`Política de reembolso de ${c.D.dias} dias`:'Reembolso explicado antes de pagar'],['fa-store','Vendido no site do fabricante'],['fa-receipt','Você vê o total final antes de pagar']],
    rapidoH:'Em resumo',
    rapido:c=>[['Tipo',c.nutra?Cap(c.temaRaw):'Produto'],c.dose&&['Uso diário',c.doseCap],c.porcao&&[`Por ${c.unid}`,`${c.porcao}${c.diasFr?`, cerca de ${c.diasFr} dias`:''}`],
      c.D.ingr.length&&['Ingredientes',`${c.D.ingr.length} no rótulo`],c.menor&&['Preço',`A partir de ${c.din(c.menor.pg)} por ${c.unid}`],c.D.dias&&['Reembolso',`${c.D.dias} dias, segundo o fabricante`],['Onde comprar','No site do fabricante']].filter(Boolean),
    poupa:(c,p)=>{const x=pct(c,p);return x>=5?`${x}% a menos por ${c.unid} que no pacote de ${c.mini.q}`:''},
    aPartir:c=>c.menor?`A partir de ${c.din(c.menor.pg)} por ${c.unid}`:'',
    micro:'Você vê o total final antes de pagar.',
    garLinha:c=>c.D.dias?`Todos os pacotes têm a garantia de reembolso de ${c.D.dias} dias, segundo o fabricante.`:'As condições de reembolso aparecem no pagamento, antes de confirmar.',
    fimCardH:c=>`Quer experimentar ${c.n}?`,
    fimCardP:c=>`Leia o rótulo, escolha o pacote que combina com a sua rotina e confira o total no pagamento.${c.D.dias?` A política de reembolso de ${c.D.dias} dias vale para o seu pedido.`:''}`,
  },
  de:{
    confia:c=>[['fa-rotate-left',c.D.dias?`${c.D.dias} Tage Rückerstattung`:'Rückerstattung vor dem Bezahlen erklärt'],['fa-store','Verkauf über die Website des Herstellers'],['fa-receipt','Sie sehen den Endbetrag vor dem Bezahlen']],
    rapidoH:'Auf einen Blick',
    rapido:c=>[['Art',c.nutra?Cap(c.temaRaw):'Produkt'],c.dose&&['Tägliche Einnahme',c.doseCap],c.porcao&&[`Pro ${c.unid}`,`${c.porcao}${c.diasFr?`, etwa ${c.diasFr} Tage`:''}`],
      c.D.ingr.length&&['Zutaten',`${c.D.ingr.length} auf dem Etikett`],c.menor&&['Preis',`Ab ${c.din(c.menor.pg)} pro ${c.unid}`],c.D.dias&&['Rückerstattung',`${c.D.dias} Tage laut Hersteller`],['Wo kaufen','Website des Herstellers']].filter(Boolean),
    poupa:(c,p)=>{const x=pct(c,p);return x>=5?`${x} % weniger pro ${c.unid} als im ${c.mini.q}er-Paket`:''},
    aPartir:c=>c.menor?`Ab ${c.din(c.menor.pg)} pro ${c.unid}`:'',
    micro:'Sie sehen den Endbetrag vor dem Bezahlen.',
    garLinha:c=>c.D.dias?`Für jedes Paket gilt laut Hersteller die ${c.D.dias}-Tage-Geld-zurück-Garantie.`:'Die Rückerstattungsbedingungen stehen an der Kasse, vor dem Bezahlen.',
    fimCardH:c=>`${c.n} ausprobieren?`,
    fimCardP:c=>`Lesen Sie das Etikett, wählen Sie das Paket, das zu Ihrer Routine passt, und prüfen Sie den Betrag an der Kasse.${c.D.dias?` Die ${c.D.dias}-Tage-Rückerstattung gilt für Ihre Bestellung.`:''}`,
  },
  fr:{
    confia:c=>[['fa-rotate-left',c.D.dias?`Remboursement sous ${c.D.dias} jours`:'Remboursement expliqué avant de payer'],['fa-store','Vendu sur le site du fabricant'],['fa-receipt','Vous voyez le total final avant de payer']],
    rapidoH:'En bref',
    rapido:c=>[['Type',c.nutra?Cap(c.temaRaw):'Produit'],c.dose&&['Usage quotidien',c.doseCap],c.porcao&&[`Par ${c.unid}`,`${c.porcao}${c.diasFr?`, environ ${c.diasFr} jours`:''}`],
      c.D.ingr.length&&['Ingrédients',`${c.D.ingr.length} sur l’étiquette`],c.menor&&['Prix',`À partir de ${c.din(c.menor.pg)} le ${c.unid}`],c.D.dias&&['Remboursement',`${c.D.dias} jours, selon le fabricant`],['Où acheter','Le site du fabricant']].filter(Boolean),
    poupa:(c,p)=>{const x=pct(c,p);return x>=5?`${x} % de moins par ${c.unid} qu’avec la formule de ${c.mini.q}`:''},
    aPartir:c=>c.menor?`À partir de ${c.din(c.menor.pg)} le ${c.unid}`:'',
    micro:'Vous voyez le total final avant de payer.',
    garLinha:c=>c.D.dias?`Chaque formule est couverte par la garantie satisfait ou remboursé de ${c.D.dias} jours, selon le fabricant.`:'Les conditions de remboursement s’affichent au paiement, avant de valider.',
    fimCardH:c=>`Envie d’essayer ${c.n} ?`,
    fimCardP:c=>`Lisez l’étiquette, choisissez la formule qui convient à votre routine et vérifiez le total au paiement.${c.D.dias?` Le remboursement sous ${c.D.dias} jours s’applique à votre commande.`:''}`,
  },
  it:{
    confia:c=>[['fa-rotate-left',c.D.dias?`Rimborso entro ${c.D.dias} giorni`:'Rimborso spiegato prima di pagare'],['fa-store','In vendita sul sito del produttore'],['fa-receipt','Vede il totale finale prima di pagare']],
    rapidoH:'In breve',
    rapido:c=>[['Tipo',c.nutra?Cap(c.temaRaw):'Prodotto'],c.dose&&['Uso quotidiano',c.doseCap],c.porcao&&[`Per ${c.unid}`,`${c.porcao}${c.diasFr?`, circa ${c.diasFr} giorni`:''}`],
      c.D.ingr.length&&['Ingredienti',`${c.D.ingr.length} in etichetta`],c.menor&&['Prezzo',`Da ${c.din(c.menor.pg)} a ${c.unid}`],c.D.dias&&['Rimborso',`${c.D.dias} giorni, secondo il produttore`],['Dove comprare','Il sito del produttore']].filter(Boolean),
    poupa:(c,p)=>{const x=pct(c,p);return x>=5?`${x}% in meno a ${c.unid} rispetto alla confezione da ${c.mini.q}`:''},
    aPartir:c=>c.menor?`Da ${c.din(c.menor.pg)} a ${c.unid}`:'',
    micro:'Vede il totale finale prima di pagare.',
    garLinha:c=>c.D.dias?`Ogni confezione è coperta dalla garanzia di rimborso di ${c.D.dias} giorni, secondo il produttore.`:'Le condizioni di rimborso compaiono al pagamento, prima di confermare.',
    fimCardH:c=>`Vuole provare ${c.n}?`,
    fimCardP:c=>`Legga l’etichetta, scelga la confezione adatta alla sua routine e controlli il totale al pagamento.${c.D.dias?` Il rimborso entro ${c.D.dias} giorni vale per il suo ordine.`:''}`,
  }};
for(const[l,M]of Object.entries(NOVOS))EXTRA[l]=M.EXTRA;
for(const[l,v]of Object.entries(EXTRA))Object.assign(TX[l],v);
