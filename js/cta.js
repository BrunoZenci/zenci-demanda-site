// Chamada pra ação dos anúncios (como o "calls-to-action" do Similarweb Search Ads): o que cada anúncio
// pede pra pessoa fazer depois do clique. Conta por anúncio (título + descrição), uma vez cada chamada.
// Inglês primeiro (Tier 1), com as formas comuns em alemão, francês, italiano e espanhol.
export const CTAS=[
  ['Ler a análise',/\b(read|learn more|find out|discover|see (why|how|if|what|the|our|real)|check (out|if|it|the|our)|lesen|erfahren|entdecken|lire|d[ée]couvr\w*|leggi|scopri|lee|descubr\w*)\b/i],
  ['Comprar ou pedir',/\b(buy|order|shop|purchase|get yours|grab yours|kaufen|bestellen|bestelle|commandez|commander|acheter|compra|comprar|ordina)\b/i],
  ['Pegar a oferta',/\b(claim|unlock|redeem|get (your |the |an? )?(discount|deal|offer|bonus|coupon)|sichern|profitez|approfitta|aprovecha)\b/i],
  ['Comparar',/\b(compare|vergleich\w*|compar\w*)\b/i],
  ['Assistir',/\b(watch|video|ansehen|regardez|guarda)\b/i],
  ['Experimentar',/\b(try|start|testen|essayez|prova)\b/i],
  ['Visitar o site',/\b(click|visit|go to|tap|besuchen|visitez|visita)\b/i]];

// "before you buy" e "don't buy" sao alerta, nao chamada pra comprar
const tira=t=>String(t||'').replace(/\b(before (you )?buy(ing)?|don.?t buy|vor dem kauf|avant d.acheter)\b/gi,' ');

// ads: [{titulo,descricao}]. Devolve [[rotulo,quantos anuncios]] com quantos>0, do mais usado pro menos
export function chamadas(ads){
  const L=(ads||[]).map(x=>tira(`${x&&x.titulo||''} ${x&&x.descricao||''}`));
  return CTAS.map(([r,re])=>[r,L.filter(t=>re.test(t)).length]).filter(([,c])=>c>0).sort((a,b)=>b[1]-a[1]);
}

// paragrafo do Raio-X. esc vem de quem chama (mesmo escape do dossie)
export function chamadasH(ads,esc){
  const tot=(ads||[]).length;if(tot<2)return'';
  const C=chamadas(ads);
  if(!C.length)return tot>=3?`<p class="rxd">💬 Nenhum anúncio diz o que fazer depois do clique (ler, pedir, assistir): fechar a descrição com o próximo passo é uma diferença fácil.</p>`:'';
  return`<p>💬 O que os anúncios pedem pra fazer: ${C.slice(0,4).map(([r,c])=>`<b>${esc(r.toLowerCase())}</b> (${c} de ${tot})`).join(', ')}. A chamada combina com a página: review pede “ler”, página de oferta pede “pedir”.</p>`;
}
