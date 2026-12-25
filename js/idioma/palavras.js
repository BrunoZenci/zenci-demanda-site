// Palavras de fundo de funil no idioma do país, pra campanha fora do inglês. O robô mede as buscas em inglês,
// então estas não têm medida: o assinante confere no Planejador de palavras-chave antes de subir.
// Só as formas que quem está pra comprar usa (opinião, funciona, preço, comprar); nada de "site oficial" nem "grátis".
const P={
  de:p=>[`${p} erfahrungen`,`${p} test`,`${p} bewertung`,`${p} kaufen`,`${p} preis`],
  es:p=>[`${p} opiniones`,`${p} funciona`,`${p} precio`,`comprar ${p}`],
  fr:p=>[`${p} avis`,`${p} prix`,`acheter ${p}`,`${p} efficace`],
  it:p=>[`${p} recensioni`,`${p} opinioni`,`${p} prezzo`,`${p} funziona`],
  pt:p=>[`${p} funciona`,`${p} opiniões`,`${p} preço`,`comprar ${p}`],
  nl:p=>[`${p} review`,`${p} ervaringen`,`${p} prijs`,`${p} kopen`,`${p} werkt het`],
  sv:p=>[`${p} recension`,`${p} omdöme`,`${p} pris`,`köpa ${p}`,`${p} review`],
  da:p=>[`${p} anmeldelse`,`${p} erfaringer`,`${p} pris`,`køb ${p}`,`${p} review`],
  no:p=>[`${p} anmeldelse`,`${p} erfaringer`,`${p} pris`,`kjøpe ${p}`,`${p} review`],
};
const ING={de:'inhaltsstoffe',es:'ingredientes',fr:'composition',it:'ingredienti',pt:'ingredientes',nl:'ingrediënten',sv:'ingredienser',da:'ingredienser',no:'ingredienser'};
export const NOME_LINGUA={de:'alemão',es:'espanhol',fr:'francês',it:'italiano',pt:'português',nl:'holandês',sv:'sueco',da:'dinamarquês',no:'norueguês'};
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
  nl:['gratis','zelf maken','huismiddel','opzeggen','klantenservice','telefoonnummer','bestelling volgen','vacature','bol.com','kruidvat','etos'],
  sv:['gratis','gör det själv','huskur','säga upp','kundtjänst','telefonnummer','spåra paket','jobb','apotek','apoteket'],
  da:['gratis','gør det selv','husråd','opsig','kundeservice','telefonnummer','spor pakke','job','apotek','matas'],
  no:['gratis','gjør det selv','husråd','si opp','kundeservice','telefonnummer','spor pakke','jobb','apotek','vitusapotek'],
};
export function negativasLocais(idioma){return(NEG[idioma]||[]).slice()}
