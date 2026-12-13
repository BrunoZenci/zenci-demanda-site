// Busca esperta: nome sem espaço/acento/pontuação ("gluco trust" acha GlucoTrust), erro de digitação
// ("prodentin" sugere ProDentim), nicho por palavra em português ou inglês ("sono", "sleep") e
// frases com filtros ("vale testar eua cpc até 1"). Usado pela busca da lista e pela paleta (Ctrl+K).
import {S} from './state.js';
import {short,usd,cname} from './util.js';
import {ofertas} from './stats.js?v=14';
import {NICHOS,rotuloNicho} from './nicho.js';
import {partesAv} from './avancado.js';

export const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
export const compacto=s=>norm(s).replace(/[^a-z0-9]/g,'');

// distancia de edicao com teto (para cedo quando passa do limite)
export function lev(a,b,max=2){
  if(Math.abs(a.length-b.length)>max)return max+1;
  let prev=Array.from({length:b.length+1},(_,j)=>j);
  for(let i=1;i<=a.length;i++){
    const cur=[i];let menor=i;
    for(let j=1;j<=b.length;j++){const c=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));cur.push(c);if(c<menor)menor=c}
    if(menor>max)return max+1;prev=cur;
  }
  return prev[b.length];
}

// nota de 0 a 100 do quanto o nome bate com a busca (0 = nao bate)
export function notaNome(nome,q){
  const n=compacto(nome),c=compacto(q);if(!c||!n)return 0;
  if(n===c)return 100;
  if(n.startsWith(c))return 92-Math.min(10,n.length-c.length);
  if(n.includes(c))return 78;
  const pal=norm(q).split(/[^a-z0-9]+/).filter(Boolean),pn=norm(nome).split(/[^a-z0-9]+/).filter(Boolean);
  if(pal.length>1&&pal.every(w=>pn.some(x=>x.startsWith(w))))return 72;
  if(c.length>=4){
    const lim=c.length>=8?2:1;
    const d=Math.min(lev(c,n,lim),lev(c,n.slice(0,c.length),lim),...pn.map(x=>lev(c,x,lim)));
    if(d<=lim)return 60-d*8;
  }
  // letras na ordem (subsequencia), so pra busca de 3+ letras e bem densa
  if(c.length>=3){let i=0,ini=-1,fim=0;for(let k=0;k<n.length&&i<c.length;k++)if(n[k]===c[i]){if(ini<0)ini=k;i++;fim=k}
    if(i===c.length){const dens=c.length/(fim-ini+1);if(dens>=.6)return Math.round(30+dens*15)}}
  return 0;
}

/* ---------- nichos por palavra ---------- */
const NICHO_PT={
  glicose:'diabetes diabete glicose acucar glicemia insulina',
  bucal:'dente dentes bucal gengiva boca halito',
  audicao:'audicao ouvido ouvidos zumbido surdez tinnitus',
  visao:'visao olho olhos vista enxergar',
  nervos:'nervo nervos neuropatia formigamento ciatico',
  feminina:'mulher mulheres feminina feminino menopausa fertilidade',
  masculina:'homem homens masculina masculino prostata testosterona erecao libido potencia',
  cerebro:'cerebro memoria foco concentracao mente cognitivo',
  beleza:'pele cabelo cabelos unha unhas beleza rugas colageno fungo micose',
  emagrecer:'emagrecer emagrecimento peso gordura dieta barriga obesidade metabolismo',
  intestino:'intestino digestao probiotico estomago inchaco',
  detox:'figado rim rins detox desintoxicacao bexiga',
  coracao:'coracao pressao circulacao colesterol cardio arterial',
  articulacao:'articulacao articulacoes dor dores joelho artrite ossos',
  sono:'sono dormir insonia',
  energia:'energia imunidade cansaco fadiga pulmao respiracao tireoide estresse ansiedade',
};
// devolve a chave do nicho se a busca for o nome de um nicho, senao null.
// so=pt: so o dicionario em portugues (palavra de nicho de verdade); senao tambem as regras em ingles
// ("sleep", "weight loss"), que acertam nicho mas tambem casam com nome de produto ("GlucoTrust")
export function nichoDaBusca(q,so){
  const t=norm(q).trim();if(t.length<3)return null;
  const pal=t.split(/\s+/);
  for(const[k,ws]of Object.entries(NICHO_PT)){const W=ws.split(' ');if(pal.every(p=>W.some(w=>w===p||(p.length>=4&&w.startsWith(p)))))return k}
  if(so==='pt')return null;
  if(pal.length<=3)for(const[k,,rx]of NICHOS)if(rx.test(t))return k;
  return null;
}

/* ---------- frase com filtros (paleta) ---------- */
const PAISES=[['US',/\b(eua|usa|us|estados unidos|america(no)?s?|norte.?americano)\b/],['GB',/\b(uk|gb|reino unido|inglaterra|england|britain)\b/],['CA',/\b(canada|ca)\b/],
  ['AU',/\b(australia|au)\b/],['NZ',/\b(nova zelandia|new zealand|nz)\b/],['IE',/\b(irlanda|ireland|ie)\b/],['DE',/\b(alemanha|germany)\b/],['FR',/\b(franca|france)\b/],
  ['IT',/\b(italia|italy)\b/],['ES',/\b(espanha|spain)\b/],['NL',/\b(holanda|netherlands|holland)\b/],['BE',/\b(belgica|belgium)\b/],['SE',/\b(suecia|sweden)\b/],
  ['NO',/\b(noruega|norway)\b/],['DK',/\b(dinamarca|denmark)\b/],['CH',/\b(suica|switzerland)\b/],['AT',/\b(austria)\b/]];
const SELOS=[['g',/\b(vale testar|vale a pena|verdes?|oportunidades?)\b/],['y',/\b(com cautela|cautela|amarelos?)\b/],['r',/\b(saturados?|vermelhos?)\b/],
  ['fav',/\b(minha lista|favoritos?|salvos?)\b/],['testes',/\b(meus testes|testando|em teste|mesa de testes?)\b/],['nv',/\b(ainda nao vi|nao vistos?|nunca abri|ainda nao abri)\b/],['saia',/\b(saia na frente|lancamentos?|lancados?)\b/],['novo',/\b(novos?( na semana)?|recem.?chegados?)\b/],['mud',/\b(mudou|mudaram|mudancas?)\b/]];
const ORDENS=[['nota',/\b(maior nota|melhor nota|melhores notas|nota zenspy)\b/],['cpc',/\b(mais barato|cpc barato|clique barato|cpc mais baixo|menor cpc)\b/],['tend',/\b(escalando|subindo|crescendo|em alta)\b/],['vol',/\b(mais procura(do)?s?|mais buscados?|mais volume|maior volume)\b/],
  ['up',/\b(anunciantes subindo|mais anunciantes)\b/],['conv',/\b(maior conversao|conversao da rede|carrinho|checkout)\b/],['epc',/\b(maior epc|epc)\b/],['grav',/\b(gravity)\b/],['tr',/\b(trending)\b/],['az',/\b(a.?z|alfabetica)\b/]];
const TIPOS=[['nutra',/\b(nutra|suplementos?)\b/],['ecommerce',/\b(e.?commerce|ecom|gadgets?)\b/]];

// plats: nomes das plataformas no radar; ehNome(txt): true se o texto e nome de produto (nao vira nicho).
// Devolve {pais,selo,ordem,tipo,nicho,plat,cpc,vol,resto}
export function lerFrase(q,plats=[],ehNome=()=>false){
  let t=' '+norm(q).replace(/[^a-z0-9$.,<>+ ]/g,' ').replace(/\s+/g,' ')+' ';
  const r={};
  const tirar=rx=>{const m=t.match(rx);if(m){t=t.replace(m[0],' ');return m}return null};
  let m=tirar(/\bcpc\s*(?:ate|<=?|menor que|abaixo de|max(?:imo)?|de no maximo)?\s*(?:us\$|\$|r\$)?\s*(\d+(?:[.,]\d+)?)\s*(?:dolar(?:es)?|usd)?/);
  if(m){r.cpc=parseFloat(m[1].replace(',','.'))}
  m=tirar(/(?:mais de|acima de|>=?|minimo(?: de)?)?\s*(\d+(?:[.,]\d+)?)\s*(mil|k)?\s*\+?\s*(?:buscas|procura|volume|pesquisas)(?:\s*(?:por mes|\/mes|mensais))?/);
  if(m){let v=parseFloat(m[1].replace(',','.'));if(m[2])v*=1000;if(v>0)r.vol=Math.round(v)}
  // faixas dos filtros avancados: "nota 70+", "comissao acima de 100", "ate 3 anunciantes", "afiliado abaixo de 10%", "conversao ate 1%"
  const av={},num=s=>parseFloat(String(s).replace(',','.'));
  if((m=tirar(/\bnota\s*(?:acima de|maior que|a partir de|minima de|de|>=?)?\s*(\d{1,3})\s*\+?/)))av.nota=num(m[1]);
  if((m=tirar(/\bcomiss(?:ao|oes)\s*(?:acima de|maior que|a partir de|minima de|de|>=?)?\s*(?:us\$|\$)?\s*(\d+(?:[.,]\d+)?)\s*\+?/)))av.pay=num(m[1]);
  if((m=tirar(/\b(?:ate|no maximo|<=?|menos de)\s*(\d+)\s*anunciantes?\b/))||(m=tirar(/\banunciantes?\s*(?:ate|<=?|no maximo)\s*(\d+)/)))av.ads=num(m[1]);
  if((m=tirar(/\b(?:busca de )?afiliados?\s*(?:abaixo de|ate|<=?|menos de|no maximo)\s*(\d+(?:[.,]\d+)?)\s*%?/)))av.af=num(m[1]);
  if((m=tirar(/\b(?:conversao|empata(?:r)?(?: com)?)\s*(?:ate|abaixo de|<=?|de)?\s*(\d+(?:[.,]\d+)?)\s*%?/)))av.conv=num(m[1]);
  // "explodindo" / "bombando": procura que dobrou em 3 meses (mesma regra do chip 🚀 explodindo)
  if(tirar(/\b(explodindo|bombando|disparando)\b/)){av.tend=100;r.ordem=r.ordem||'tend'}
  if(Object.keys(av).length)r.av=av;
  for(const[k,rx]of SELOS)if(r.selo==null&&tirar(rx))r.selo=k;
  for(const[k,rx]of ORDENS)if(r.ordem==null&&tirar(rx))r.ordem=k;
  for(const[k,rx]of TIPOS)if(r.tipo==null&&tirar(rx))r.tipo=k;
  for(const[k,rx]of PAISES)if(r.pais==null&&tirar(rx))r.pais=k;
  for(const p of plats){const c=norm(p);const rx=new RegExp('\\b'+c.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\b');if(r.plat==null&&rx.test(t)){t=t.replace(rx,' ');r.plat=p}}
  // nicho: com o que sobrou (palavra solta em pt/en)
  const sobra=t.replace(/\b(com|de|do|da|dos|das|no|na|nos|nas|em|e|o|a|os|as|pra|para|por|ate|que|produtos?|ofertas?|mais|ordenar|ordem)\b/g,' ').replace(/\s+/g,' ').trim();
  if(sobra&&ehNome(sobra))r.resto=sobra;
  else if(sobra){
    const ws=sobra.split(' ');
    for(let i=0;i<ws.length&&!r.nicho;i++)for(let j=Math.min(ws.length,i+3);j>i;j--){const k=nichoDaBusca(ws.slice(i,j).join(' '));if(k){r.nicho=k;ws.splice(i,j-i);break}}
    r.resto=ws.join(' ').trim();
  }else r.resto='';
  return r;
}
// tem algum filtro na frase?
export const temFiltro=r=>['pais','selo','ordem','tipo','nicho','plat','cpc','vol'].some(k=>r[k]!=null)||!!(r.av&&Object.keys(r.av).length);

/* ---------- pecas usadas pela busca da lista e pela paleta ---------- */
const NOME_SELO={g:'Vale testar',y:'Com cautela',r:'Saturado',z:'Pouca procura',w:'Aguardando coleta',fav:'★ Minha lista',testes:'🧪 Meus testes',nv:'◌ Ainda não vi',saia:'🚀 Saia na frente',novo:'Novos na semana',mud:'📡 Mudou pra você'};
export const NOME_ORD={op:'mais espaço pra anunciar',nota:'maior nota ZenSpy',up:'anunciantes subindo',tend:'procura escalando',vol:'mais procura',cpc:'CPC mais barato',epc:'maior EPC',conv:'maior conversão da rede',grav:'maior gravity',tr:'mais trending',az:'nome A–Z'};
export const plataformas=()=>[...new Set(Object.values(S.meta).flatMap(m=>[m.plataforma,...ofertas(m).map(o=>o&&o.plataforma)]).filter(Boolean))];
export const ehNome=t=>Object.keys(S.products).some(n=>notaNome(n,t)>=70);
// filtros da frase em palavras (chips e aviso depois de aplicar)
export function partesFiltro(r){
  return[r.selo&&NOME_SELO[r.selo],r.pais&&cname(r.pais),r.plat,r.tipo&&(r.tipo==='nutra'?'só nutra':'só e-commerce'),r.nicho&&rotuloNicho(r.nicho),
    r.cpc!=null&&`CPC até US$ ${usd(r.cpc)}`,r.vol!=null&&`${short(r.vol)}+ buscas/mês`,...(r.av?partesAv(r.av):[]),r.ordem&&`ordem: ${NOME_ORD[r.ordem]}`,r.resto&&`nome “${r.resto}”`].filter(Boolean);
}
