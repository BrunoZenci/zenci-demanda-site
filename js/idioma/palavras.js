// Palavras de fundo de funil no idioma do país, pra campanha fora do inglês. O robô mede as buscas em inglês,
// então estas não têm medida: o assinante confere no Planejador de palavras-chave antes de subir.
// Só as formas que quem está pra comprar usa (opinião, funciona, preço, comprar); nada de "site oficial" nem "grátis".
const P={
  de:p=>[`${p} erfahrungen`,`${p} test`,`${p} bewertung`,`${p} kaufen`,`${p} preis`],
  es:p=>[`${p} opiniones`,`${p} funciona`,`${p} precio`,`comprar ${p}`],
  fr:p=>[`${p} avis`,`${p} prix`,`acheter ${p}`,`${p} efficace`],
  it:p=>[`${p} recensioni`,`${p} opinioni`,`${p} prezzo`,`${p} funziona`],
  pt:p=>[`${p} funciona`,`${p} opiniões`,`${p} preço`,`comprar ${p}`],
};
const ING={de:'inhaltsstoffe',es:'ingredientes',fr:'composition',it:'ingredienti',pt:'ingredientes'};
export const NOME_LINGUA={de:'alemão',es:'espanhol',fr:'francês',it:'italiano',pt:'português'};
export function palavrasLocais(puro,idioma,ecom){
  const f=P[idioma];if(!f||!puro)return[];
  return[...f(puro),...(ecom?[]:[`${puro} ${ING[idioma]}`])];
}

// Negativas no idioma do país: a lista padrão é em inglês e não pega "grátis", "kostenlos" nem a loja do país.
// Só o que é claro (de graça, feito em casa, quem já comprou, loja grande, vaga); nada que confunda com quem compra
// ("receita" também é receita médica, então vai só "receita caseira"). A tela tira a que bloquear palavra ativa.
const NEG={
  de:['kostenlos','gratis','selber machen','hausmittel','dm','rossmann','kündigen','kundenservice','telefonnummer','sendung verfolgen','stellenangebot'],
  es:['gratis','receta casera','casero','mercadolibre','mercado libre','cancelar','atención al cliente','teléfono','rastrear pedido','empleo'],
  fr:['gratuit','recette','fait maison','résilier','service client','numéro de téléphone','suivi de commande','emploi'],
  it:['gratis','gratuito','fatto in casa','disdire','servizio clienti','numero di telefono','traccia ordine','lavoro'],
  pt:['grátis','gratis','receita caseira','caseiro','mercado livre','shopee','cancelar','telefone','rastrear pedido','emprego'],
};
export function negativasLocais(idioma){return(NEG[idioma]||[]).slice()}
