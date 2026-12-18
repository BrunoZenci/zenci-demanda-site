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
