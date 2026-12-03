// Nicho do produto, estimado pelo nome e pelas categorias das plataformas.
// Aproximado: nomes de marca ("Quietum", "Mitolyn") nem sempre dizem o nicho, entao parte fica em "Outros".
// A ordem importa: o primeiro que bate vence (ex.: "Gluco Cleanse Tea" e glicose, nao detox).
export const NICHOS=[
  ['glicose','Glicose e diabetes',/gluc|sugar|diabet|insulin|insu[a-z]|sulin|a1c|glyc|sugr|gl ?defend|type ?2/],
  ['bucal','Saúde bucal',/dent|teeth|tooth|\bgums?\b|gumak|\boral|smile|bite\b/],
  ['audicao','Audição',/hear(?!t)|tinnit|\bears?\b|sharpear|quietum|cortexi|zencortex|sonus|sonovive|audi|aural|whisp|echo|\bverti|vertig|vidacalm|claritox|aquapeace|serenity prime/],
  ['visao','Visão',/vision|sight|eye|ocular|optic|retin(?!ol)|visi[a-z]|\bigenics|vitrafoxin/],
  ['nervos','Nervos',/nerv|neuropath|tingl|sciati|neuro ?pure/],
  ['feminina','Saúde feminina',/women|menopaus|meno[a-z]|female|femi|vaginal|fertil|pregnan|pelvic|\blash|femme|thyrafem/],
  ['masculina','Saúde masculina',/prost|testo|\bmale|\bmen\b|men'?s|manforce|libido|erec|erex|potent|alpha|stamina|viri|vigo|vigueur|\bed\b|manhood|enhancement|goliath|intim|growth matrix|growth code|endo ?peak|boostaro|red boost|nitric|max ?force|primordial|steel flow|flow ?force|fluxactive|protoflow|flow care|vital ?flow|total control|phalo|stallion|jelly force|t-max|titan|forti prime|primal grow|montezuma|booster xt|endura|mann\b/],
  ['cerebro','Cérebro e memória',/brain|memo|cogni|focus|\bmind|neur|nootrop|mental|genius|synap|cortex|promind|phytomem|lion'?s mane/],
  ['beleza','Pele, cabelo e unhas',/skin|hair|beauty|collagen|wrinkl|anti.?ag|glow|nail|derm|youth|serum|fung|myco|kera|cellu|firm|hydra|neotonic|lift|terracalm|foli|revitag/],
  ['emagrecer','Emagrecimento',/weight|slim|keto|\bfat|burn|diet|\blean|lean\b|trim|thin\b|appetite|metabo|mitolyn|ikaria|lipo|glp|belly|sculpt|puravive|java|shred|curb|craving|liv ?pure|sumatra|exipure|fitspresso|nagano|biovanish|tonic|carbofix|stoffwechsel|\bfit\b/],
  ['intestino','Intestino e digestão',/gut|digest|finessa|probiot|bloat|colon|bowel|biome|stomach|constip|flora/],
  ['detox','Fígado, rim e detox',/liver|livarix|detox|cleanse|kidney|toxin|bladder|urin|flush/],
  ['coracao','Coração e circulação',/blood|pressure|heart|cardio|cholest|colest|circul|varic|vari-?x|arter|vascul|\bbp\b|krill|omega|veno|rhythm/],
  ['articulacao','Articulações e dor',/joint|pain|arthr|flex|knee|shoulder|cartil|inflam|relief|mobility|bone|arctic blast|ease\b|balmorex/],
  ['sono','Sono',/sleep|insomn|night|melaton|dream|restolin|\brest\b/],
  ['energia','Energia e imunidade',/immun|energy|vital|fatigue|mitochond|lung|pulmo|respir|breath|vapo|thyroid|stress|anxi|mood|defense|longevity/],
];
const ROTULO={...Object.fromEntries(NICHOS.map(([k,rot])=>[k,rot])),ecom:'E-commerce (gadgets)',outros:'Outros'};
export const rotuloNicho=k=>ROTULO[k]||'Outros';
// categorias genericas das plataformas ("Dietary Supplements", "Health & Beauty") nao dizem o nicho: saem do texto
const GENERICA=/health ?(?:&|and) ?beauty|beauty ?(?:&|and) ?health|dietary supplements?|supplements?|nutra\w*|remedies|general|body|health|wellness/g;

const memo=new Map();
// m: meta do produto (categoria e ofertas de todas as plataformas entram no texto)
export function nichoDe(n,m={}){
  if(memo.has(n))return memo.get(n);
  let k='outros';
  if(m.tipo==='ecommerce')k='ecom';
  else{
    const cats=[m.categoria,...(m.ofertas||[]).map(o=>o&&o.categoria)].filter(Boolean).join(' ').toLowerCase().replace(GENERICA,' ');
    const t=`${cats} ${n.toLowerCase()}`;
    for(const[chave,,rx]of NICHOS)if(rx.test(t)){k=chave;break}
  }
  memo.set(n,k);return k;
}
export const limparNichos=()=>memo.clear();
