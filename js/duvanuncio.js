// Anúncio pelas dúvidas: o bloco "O que as pessoas perguntam" do Piloto já diz quais dúvidas a página tem que
// responder no topo (js/perguntas.js). Aqui o ZenSpy escreve, no idioma da página, 2 títulos e 1 descrição
// pra cada uma dessas dúvidas, pra pôr no anúncio a mesma pergunta que a pessoa digitou: o Google mede se o
// anúncio fala o que a busca pediu (relevância do anúncio, parte do Índice de qualidade; ajuda do Google Ads,
// answer/6167118). Mesmas regras do kit: sem cura, sem resultado garantido, sem "site oficial", sem urgência
// falsa e sem "!". Títulos até 30 letras, descrições até 90: o que passa cai fora.

// [id]: [títulos(n), descrição(n)]
const AD={
  en:{
    legit:[n=>[`Is ${n} Legit?`,`${n}: Pros and Cons`],n=>`Is ${n} legit? Who makes it, the refund policy and where to buy it safely.`],
    funciona:[n=>[`How ${n} Works`,`Does ${n} Work? Our Review`],n=>`How ${n} works, according to the maker, plus pros, cons and price.`],
    efeitos:[n=>[`${n} Side Effects`,`${n}: Safety Info`],n=>`What the ${n} label says about side effects and who should not take it.`],
    ingredientes:[n=>[`${n} Ingredients`,`What Is in ${n}?`],n=>`Every ${n} ingredient from the label and what it is used for.`],
    preco:[n=>[`${n} Price`,`${n} Price & Packages`],n=>`Compare ${n} packages: total price, shipping and cost per bottle.`],
    onde:[n=>[`Where to Buy ${n}`,`${n}: Where to Order`],n=>`Where ${n} is sold, the right link, and whether it is on Amazon.`],
    garantia:[n=>[`${n} Refund Policy`,`${n} Money-Back Policy`],n=>`How many days the ${n} refund policy lasts, how to ask and who pays.`],
    uso:[n=>[`How to Take ${n}`,`${n}: How to Use It`],n=>`How to use ${n}, as the label describes it.`],
    oque:[n=>[`What Is ${n}?`,`${n} Explained`],n=>`What ${n} is, in plain words, plus price and refund policy.`],
  },
  es:{
    legit:[n=>[`¿${n} es confiable?`,`${n}: pros y contras`],n=>`¿${n} es confiable? Quién lo fabrica, el reembolso y dónde comprarlo.`],
    funciona:[n=>[`Cómo funciona ${n}`,`¿${n} funciona?`],n=>`Cómo funciona ${n} según el fabricante, con pros, contras y precio.`],
    efeitos:[n=>[`${n}: efectos secundarios`,`${n}: seguridad`],n=>`Lo que dice la etiqueta de ${n} sobre efectos y quién no debe tomarlo.`],
    ingredientes:[n=>[`${n}: ingredientes`,`¿Qué contiene ${n}?`],n=>`Los ingredientes de ${n} según la etiqueta y para qué se usa cada uno.`],
    preco:[n=>[`${n}: precio`,`${n}: precios y paquetes`],n=>`Compara los paquetes de ${n}: precio total, envío y costo por frasco.`],
    onde:[n=>[`Dónde comprar ${n}`,`${n}: dónde pedirlo`],n=>`Dónde se vende ${n}, el enlace correcto y si está en Amazon.`],
    garantia:[n=>[`${n}: reembolso`,`${n}: garantía`],n=>`Cuántos días dura la garantía de ${n}, cómo pedirla y quién devuelve.`],
    uso:[n=>[`Cómo tomar ${n}`,`${n}: modo de uso`],n=>`Cómo usar ${n}, tal como lo describe la etiqueta.`],
    oque:[n=>[`¿Qué es ${n}?`,`${n} explicado`],n=>`Qué es ${n} en pocas palabras, con precio y reembolso.`],
  },
  pt:{
    legit:[n=>[`${n} é confiável?`,`${n}: prós e contras`],n=>`${n} é confiável? Quem fabrica, o reembolso e onde comprar com segurança.`],
    funciona:[n=>[`Como ${n} funciona`,`${n} funciona?`],n=>`Como ${n} funciona segundo o fabricante, com prós, contras e preço.`],
    efeitos:[n=>[`${n}: efeitos colaterais`,`${n}: segurança`],n=>`O que o rótulo de ${n} diz sobre efeitos e quem não deve tomar.`],
    ingredientes:[n=>[`${n}: ingredientes`,`O que tem no ${n}?`],n=>`Os ingredientes de ${n} pelo rótulo e para que serve cada um.`],
    preco:[n=>[`${n}: preço`,`${n}: preços e pacotes`],n=>`Compare os pacotes de ${n}: preço total, frete e custo por frasco.`],
    onde:[n=>[`Onde comprar ${n}`,`${n}: onde pedir`],n=>`Onde ${n} é vendido, o link certo e se tem na Amazon.`],
    garantia:[n=>[`${n}: reembolso`,`${n}: garantia`],n=>`Quantos dias dura a garantia de ${n}, como pedir e quem devolve.`],
    uso:[n=>[`Como tomar ${n}`,`${n}: modo de uso`],n=>`Como usar ${n}, do jeito que o rótulo descreve.`],
    oque:[n=>[`O que é ${n}?`,`${n} explicado`],n=>`O que é ${n} em poucas palavras, com preço e reembolso.`],
  },
  de:{
    legit:[n=>[`Ist ${n} seriös?`,`${n}: Vor- und Nachteile`],n=>`Ist ${n} seriös? Hersteller, Rückerstattung und wo man sicher kauft.`],
    funciona:[n=>[`Wie ${n} funktioniert`,`Funktioniert ${n}?`],n=>`Wie ${n} laut Hersteller funktioniert, mit Vor- und Nachteilen und Preis.`],
    efeitos:[n=>[`${n}: Nebenwirkungen`,`${n}: Sicherheit`],n=>`Was das Etikett von ${n} zu Nebenwirkungen sagt und für wen es nicht ist.`],
    ingredientes:[n=>[`${n}: Inhaltsstoffe`,`Was steckt in ${n}?`],n=>`Die Inhaltsstoffe von ${n} laut Etikett und wofür sie verwendet werden.`],
    preco:[n=>[`${n}: Preis`,`${n}: Preise und Pakete`],n=>`Vergleiche die Pakete von ${n}: Gesamtpreis, Versand und Preis pro Flasche.`],
    onde:[n=>[`Wo kauft man ${n}?`,`${n}: wo bestellen`],n=>`Wo ${n} verkauft wird, der richtige Link und ob es bei Amazon ist.`],
    garantia:[n=>[`${n}: Rückerstattung`,`${n}: Garantie`],n=>`Wie lange die Garantie von ${n} gilt, wie man sie nutzt und wer erstattet.`],
    uso:[n=>[`${n} richtig einnehmen`,`${n}: Anwendung`],n=>`So wird ${n} angewendet, wie es auf dem Etikett steht.`],
    oque:[n=>[`Was ist ${n}?`,`${n} erklärt`],n=>`Was ${n} ist, kurz erklärt, mit Preis und Rückerstattung.`],
  },
  fr:{
    legit:[n=>[`${n} est-il fiable?`,`${n} avantages et limites`],n=>`${n} est-il fiable? Fabricant, remboursement et où l'acheter en sécurité.`],
    funciona:[n=>[`Comment agit ${n}`,`${n} fonctionne-t-il?`],n=>`Comment ${n} agit selon le fabricant, avec avantages, limites et prix.`],
    efeitos:[n=>[`${n} effets secondaires`,`${n} sécurité`],n=>`Ce que dit l'étiquette de ${n} sur les effets et qui ne doit pas le prendre.`],
    ingredientes:[n=>[`${n} composition`,`Que contient ${n}?`],n=>`La composition de ${n} selon l'étiquette et à quoi sert chaque ingrédient.`],
    preco:[n=>[`${n} prix`,`${n} prix et packs`],n=>`Compare les packs de ${n}: prix total, livraison et prix par flacon.`],
    onde:[n=>[`Où acheter ${n}`,`${n} où commander`],n=>`Où ${n} est vendu, le bon lien et s'il est sur Amazon.`],
    garantia:[n=>[`${n} remboursement`,`${n} garantie`],n=>`Durée de la garantie de ${n}, comment la demander et qui rembourse.`],
    uso:[n=>[`Comment prendre ${n}`,`${n} mode d'emploi`],n=>`Comment utiliser ${n}, comme l'indique l'étiquette.`],
    oque:[n=>[`Qu'est-ce que ${n}?`,`${n} expliqué`],n=>`Ce qu'est ${n} en quelques mots, avec le prix et le remboursement.`],
  },
  it:{
    legit:[n=>[`${n} è affidabile?`,`${n}: pro e contro`],n=>`${n} è affidabile? Chi lo produce, il rimborso e dove comprarlo sicuro.`],
    funciona:[n=>[`Come funziona ${n}`,`${n} funziona?`],n=>`Come funziona ${n} secondo il produttore, con pro, contro e prezzo.`],
    efeitos:[n=>[`${n}: effetti collaterali`,`${n}: sicurezza`],n=>`Cosa dice l'etichetta di ${n} sugli effetti e chi non deve prenderlo.`],
    ingredientes:[n=>[`${n}: ingredienti`,`Cosa contiene ${n}?`],n=>`Gli ingredienti di ${n} secondo l'etichetta e a cosa serve ognuno.`],
    preco:[n=>[`${n}: prezzo`,`${n}: prezzi e confezioni`],n=>`Confronta le confezioni di ${n}: prezzo totale, spedizione e costo a flacone.`],
    onde:[n=>[`Dove comprare ${n}`,`${n}: dove ordinarlo`],n=>`Dove si vende ${n}, il link giusto e se è su Amazon.`],
    garantia:[n=>[`${n}: rimborso`,`${n}: garanzia`],n=>`Quanti giorni dura la garanzia di ${n}, come chiederla e chi rimborsa.`],
    uso:[n=>[`Come prendere ${n}`,`${n}: modo d'uso`],n=>`Come usare ${n}, come descritto in etichetta.`],
    oque:[n=>[`Cos'è ${n}?`,`${n} spiegato`],n=>`Cos'è ${n} in poche parole, con prezzo e rimborso.`],
  },
};
// holandês, sueco, dinamarquês e norueguês
AD.nl={
    legit:[n=>[`Is ${n} betrouwbaar?`,`${n}: voor- en nadelen`],n=>`Is ${n} betrouwbaar? Wie het maakt, de terugbetaling en waar je het koopt.`],
    funciona:[n=>[`Hoe ${n} werkt`,`Werkt ${n}? Review`],n=>`Hoe ${n} werkt volgens de fabrikant, met voor- en nadelen en prijs.`],
    efeitos:[n=>[`${n}: bijwerkingen`,`${n}: veiligheid`],n=>`Wat het etiket van ${n} zegt over bijwerkingen en wie het beter niet neemt.`],
    ingredientes:[n=>[`${n}: ingrediënten`,`Wat zit er in ${n}?`],n=>`De ingrediënten van ${n} volgens het etiket en waarvoor elk dient.`],
    preco:[n=>[`${n}: prijs`,`${n}: pakketten`],n=>`Vergelijk de pakketten van ${n}: totaalprijs, verzending en prijs per flesje.`],
    onde:[n=>[`Waar koop je ${n}?`,`${n}: waar bestellen`],n=>`Waar ${n} te koop is, de juiste link en of het op Amazon staat.`],
    garantia:[n=>[`${n}: terugbetaling`,`${n}: geld terug`],n=>`Hoeveel dagen de terugbetaling van ${n} geldt, hoe je die vraagt en wie betaalt.`],
    uso:[n=>[`Hoe neem je ${n} in?`,`${n}: gebruik`],n=>`Hoe je ${n} gebruikt, zoals het etiket het beschrijft.`],
    oque:[n=>[`Wat is ${n}?`,`${n} uitgelegd`],n=>`Wat ${n} is, in gewone woorden, met prijs en terugbetaling.`],
};
AD.sv={
    legit:[n=>[`Är ${n} seriöst?`,`${n}: för och emot`],n=>`Är ${n} seriöst? Vem som gör det, återbetalningen och var du köper det.`],
    funciona:[n=>[`Så fungerar ${n}`,`Fungerar ${n}?`],n=>`Så fungerar ${n} enligt tillverkaren, med för- och nackdelar och pris.`],
    efeitos:[n=>[`${n}: biverkningar`,`${n}: säkerhet`],n=>`Vad etiketten för ${n} säger om biverkningar och vem som inte bör ta det.`],
    ingredientes:[n=>[`${n}: ingredienser`,`Vad innehåller ${n}?`],n=>`Ingredienserna i ${n} enligt etiketten och vad varje används till.`],
    preco:[n=>[`${n}: pris`,`${n}: priser och paket`],n=>`Jämför paketen för ${n}: totalpris, frakt och pris per burk.`],
    onde:[n=>[`Var köper man ${n}?`,`${n}: var beställa`],n=>`Var ${n} säljs, rätt länk och om det finns på Amazon.`],
    garantia:[n=>[`${n}: återbetalning`,`${n}: retur`],n=>`Hur många dagar återbetalningen för ${n} gäller, hur du begär den och vem betalar.`],
    uso:[n=>[`Hur tar man ${n}?`,`${n}: användning`],n=>`Hur du använder ${n}, som etiketten beskriver det.`],
    oque:[n=>[`Vad är ${n}?`,`${n} förklarat`],n=>`Vad ${n} är, med enkla ord, plus pris och återbetalning.`],
};
AD.da={
    legit:[n=>[`Er ${n} seriøst?`,`${n}: fordele, ulemper`],n=>`Er ${n} seriøst? Hvem der laver det, refusionen og hvor du køber det.`],
    funciona:[n=>[`Sådan virker ${n}`,`Virker ${n}?`],n=>`Sådan virker ${n} ifølge producenten, med fordele, ulemper og pris.`],
    efeitos:[n=>[`${n}: bivirkninger`,`${n}: sikkerhed`],n=>`Hvad etiketten for ${n} siger om bivirkninger, og hvem der ikke bør tage det.`],
    ingredientes:[n=>[`${n}: ingredienser`,`Hvad indeholder ${n}?`],n=>`Ingredienserne i ${n} ifølge etiketten, og hvad hver bruges til.`],
    preco:[n=>[`${n}: pris`,`${n}: priser og pakker`],n=>`Sammenlign pakkerne for ${n}: samlet pris, fragt og pris pr. flaske.`],
    onde:[n=>[`Hvor køber man ${n}?`,`${n}: hvor bestille`],n=>`Hvor ${n} sælges, det rigtige link og om det findes på Amazon.`],
    garantia:[n=>[`${n}: refusion`,`${n}: returret`],n=>`Hvor længe refusionen for ${n} gælder, hvordan du beder om den og hvem betaler.`],
    uso:[n=>[`Sådan tager du ${n}`,`${n}: brug`],n=>`Hvordan du bruger ${n}, som etiketten beskriver det.`],
    oque:[n=>[`Hvad er ${n}?`,`${n} forklaret`],n=>`Hvad ${n} er, med enkle ord, plus pris og refusion.`],
};
AD.no={
    legit:[n=>[`Er ${n} seriøst?`,`${n}: for og imot`],n=>`Er ${n} seriøst? Hvem som lager det, refusjonen og hvor du kjøper det.`],
    funciona:[n=>[`Slik virker ${n}`,`Virker ${n}?`],n=>`Slik virker ${n} ifølge produsenten, med fordeler, ulemper og pris.`],
    efeitos:[n=>[`${n}: bivirkninger`,`${n}: sikkerhet`],n=>`Hva etiketten til ${n} sier om bivirkninger, og hvem som ikke bør ta det.`],
    ingredientes:[n=>[`${n}: ingredienser`,`Hva inneholder ${n}?`],n=>`Ingrediensene i ${n} ifølge etiketten, og hva hver brukes til.`],
    preco:[n=>[`${n}: pris`,`${n}: priser og pakker`],n=>`Sammenlign pakkene for ${n}: totalpris, frakt og pris per flaske.`],
    onde:[n=>[`Hvor kjøper man ${n}?`,`${n}: hvor bestille`],n=>`Hvor ${n} selges, riktig lenke og om det finnes på Amazon.`],
    garantia:[n=>[`${n}: refusjon`,`${n}: returrett`],n=>`Hvor lenge refusjonen for ${n} gjelder, hvordan du ber om den og hvem betaler.`],
    uso:[n=>[`Slik tar du ${n}`,`${n}: bruk`],n=>`Hvordan du bruker ${n}, slik etiketten beskriver det.`],
    oque:[n=>[`Hva er ${n}?`,`${n} forklart`],n=>`Hva ${n} er, med enkle ord, pluss pris og refusjon.`],
};
// sem o nome, pra quando o nome é comprido e nenhum título com ele cabe em 30 letras (é o rótulo da página)
const SEM={
  en:{legit:'Is It Legit?',funciona:'How It Works',efeitos:'Side Effects & Safety',ingredientes:'Ingredients Explained',preco:'Price & Packages',onde:'Where To Buy',garantia:'Refund Policy',uso:'How To Use It',oque:'What Is It?'},
  es:{legit:'¿Es confiable?',funciona:'Cómo funciona',efeitos:'Efectos y seguridad',ingredientes:'Ingredientes explicados',preco:'Precio y paquetes',onde:'Dónde comprar',garantia:'Política de reembolso',uso:'Cómo se usa',oque:'¿Qué es?'},
  pt:{legit:'É confiável?',funciona:'Como funciona',efeitos:'Efeitos e segurança',ingredientes:'Ingredientes explicados',preco:'Preço e pacotes',onde:'Onde comprar',garantia:'Política de reembolso',uso:'Como usar',oque:'O que é?'},
  de:{legit:'Ist es seriös?',funciona:'So funktioniert es',efeitos:'Nebenwirkungen',ingredientes:'Inhaltsstoffe erklärt',preco:'Preise und Pakete',onde:'Wo kaufen?',garantia:'Rückerstattung',uso:'Anwendung',oque:'Was ist das?'},
  fr:{legit:'Est-ce fiable?',funciona:'Comment ça agit',efeitos:'Effets et sécurité',ingredientes:'Composition expliquée',preco:'Prix et packs',onde:'Où acheter',garantia:'Remboursement',uso:"Mode d'emploi",oque:"Qu'est-ce que c'est?"},
  it:{legit:'È affidabile?',funciona:'Come funziona',efeitos:'Effetti e sicurezza',ingredientes:'Ingredienti spiegati',preco:'Prezzi e confezioni',onde:'Dove comprare',garantia:'Rimborso',uso:'Come si usa',oque:"Cos'è?"},
};
// holandês, sueco, dinamarquês e norueguês
SEM.nl={legit:'Is het betrouwbaar?',funciona:'Hoe het werkt',efeitos:'Bijwerkingen',ingredientes:'Ingrediënten uitgelegd',preco:'Prijs en pakketten',onde:'Waar te koop',garantia:'Terugbetaling',uso:'Gebruik',oque:'Wat is het?'};
SEM.sv={legit:'Är det seriöst?',funciona:'Så fungerar det',efeitos:'Biverkningar',ingredientes:'Ingredienser förklarade',preco:'Pris och paket',onde:'Var man köper',garantia:'Återbetalning',uso:'Användning',oque:'Vad är det?'};
SEM.da={legit:'Er det seriøst?',funciona:'Sådan virker det',efeitos:'Bivirkninger',ingredientes:'Ingredienser forklaret',preco:'Pris og pakker',onde:'Hvor man køber',garantia:'Refusion',uso:'Brug',oque:'Hvad er det?'};
SEM.no={legit:'Er det seriøst?',funciona:'Slik virker det',efeitos:'Bivirkninger',ingredientes:'Ingredienser forklart',preco:'Pris og pakker',onde:'Hvor man kjøper',garantia:'Refusjon',uso:'Bruk',oque:'Hva er det?'};
export const IDIOMAS_AD=Object.keys(AD);
const chave=s=>String(s).toLowerCase().replace(/\s+/g,' ').trim();

// ids: dúvidas do topo (ordem do Piloto); n: nome do produto; l: idioma da página
// -> [{id,t:[títulos até 30],d:descrição até 90 ou ''}], sem título repetido entre as dúvidas
export function anuncioDuvidas(ids,n,l='en'){
  const A=AD[l]||AD.en,S=SEM[l]||SEM.en,nome=String(n||'').trim(),vistos=new Set(),out=[];
  for(const id of Array.isArray(ids)?ids:[]){
    const m=A[id];if(!m||out.some(x=>x.id===id))continue;
    let t=nome?m[0](nome).filter(x=>x.length<=30):[];
    if(!t.length&&S[id])t=[S[id]];
    t=t.filter(x=>{const k=chave(x);if(vistos.has(k))return false;vistos.add(k);return true});
    const d=nome?m[1](nome):'';
    out.push({id,t,d:d.length<=90?d:''});
    if(out.length===3)break;
  }
  return out.filter(x=>x.t.length||x.d);
}
// texto pra copiar: um por linha, títulos primeiro
export const textoAnuncio=L=>[...L.flatMap(x=>x.t),...L.map(x=>x.d).filter(Boolean)].join('\n');
