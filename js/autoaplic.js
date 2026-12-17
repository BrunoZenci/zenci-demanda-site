// Recomendações aplicadas automaticamente (ajuda do Google Ads, answer/10279006 e answer/10276359):
// com a aplicação automática ligada, o Google pode, sozinho, adicionar palavras (inclusive em ampla),
// ligar parceiros de pesquisa e expansão, trocar a estratégia de lance e as metas de CPA/ROAS.
// O kit do ZenSpy monta só [exata] e "frase"; palavra em ampla no relatório é sinal de que algo mudou fora do plano.
import {fmt} from './util.js';
const ehAmpla=t=>/^\s*(broad|ampla|correspondência ampla|broad match)\s*$/i.test(String(t||''));
const ehAiMax=t=>/\bai\s*max\b/i.test(String(t||''));
// kws: [{txt,tipo,custo,cliques,vendas}] -> {n, custo, vendas, ex:[txt]} das palavras em ampla
export function amplas(kws){
  const L=(kws||[]).filter(k=>ehAmpla(k.tipo)&&!ehAiMax(k.tipo));
  return{n:L.length,custo:L.reduce((a,k)=>a+(+k.custo||0),0),vendas:L.reduce((a,k)=>a+(+k.vendas||0),0),ex:L.slice(0,3).map(k=>k.txt)};
}
export const ONDE_DESLIGA='Recomendações → Configurações de aplicação automática: desmarca o que mexe na campanha (adicionar palavras-chave, palavras de correspondência ampla, parceiros de pesquisa, expansão de segmentação, metas de CPA/ROAS e estratégia de lance) e salva. A aba Histórico mostra o que já foi aplicado e quando.';
export function amplasH(A,{esc,us}){
  if(!A||!A.n)return'';
  return`<div class="paut"><p><b>🧩 ${fmt(A.n)} ${A.n===1?'palavra está':'palavras estão'} em correspondência ampla</b> <small>${us(A.custo)} gastos · ${fmt(A.vendas)} ${A.vendas===1?'venda':'vendas'}</small></p>
   <p class="cnote">${esc(A.ex.join(', '))}${A.n>3?'…':''}. O plano do ZenSpy usa só [exata] e "frase". Se você não pôs em ampla, pode ter sido o Google, pelas recomendações aplicadas automaticamente. Pra conferir e desligar: ${esc(ONDE_DESLIGA)}</p>
   <p class="cnote">Se foi você e ela vende abaixo da meta, pode manter; se gasta sem vender, troca pra frase.</p></div>`;
}
export const AUT_CSS='.paut{margin:.8em 0}';
