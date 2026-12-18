// Minha campanha não aparece: quando o relatório de palavras tem poucas impressões, ou palavra que o Google
// marcou como parada ou limitada (coluna Status), diz por que a palavra não aparece e o que fazer, antes de existir clique.
// Complementa o "Por que não vendi?", que começa com clique e gasto.
// Fontes: ajuda do Google Ads "About keyword status" (support.google.com/google-ads/answer/2453978) e
// "Why ads aren't showing" (answer/9208915): pagamento, datas, pausado ou reprovado, lance, orçamento, local por
// presença, negativas, análise de 24 a 48 horas (até 5 dias úteis em conta nova), Visualização e diagnóstico.
// Só lê o que o Piloto já leu (nada sai do navegador). Não mexe na tela: dá pra testar fora.

const tira=s=>String(s||'').toLowerCase().replace(/\s+/g,' ').trim();
// ordem = do que trava tudo pro que só limita
const CAT=[
  {k:'camp',est:'parada porque a campanha está pausada ou fora das datas',re:/campaign (paused|pending|ended|removed)|campanha (pausada|pendente|encerrada|removida|finalizada)/,rot:'campanha pausada, ainda não começou ou já terminou',fazer:'Ativa a campanha e confere a data de início e de fim nas configurações.'},
  {k:'grupo',est:'parada porque o grupo de anúncios está pausado',re:/ad group (paused|removed)|grupo de anúncios (pausado|removido)/,rot:'grupo de anúncios pausado',fazer:'Ativa o grupo de anúncios.'},
  {k:'reprov',est:'reprovada por política',re:/disapproved|reprovad/,rot:'reprovada por política',fazer:'Passa o mouse no status pra ver a política e abre o 🛟 Socorro com o motivo.'},
  {k:'pausa',est:'pausada',re:/^(paused|pausad[ao])\b/,rot:'pausada',fazer:'Se é palavra do teste, ativa de novo.'},
  {k:'pend',est:'ainda em análise',re:/pending|em análise|under review|pendente/,rot:'ainda em análise',fazer:'O Google costuma analisar em 24 a 48 horas, e em conta nova pode levar até 5 dias úteis. Espera a análise antes de mexer.'},
  {k:'lance',est:'abaixo do lance da primeira página',re:/below first page|abaixo d[ao] (lance|estimativa)/,rot:'abaixo do lance da primeira página',fazer:''},
  {k:'qs',est:'quase sem aparecer por Índice de qualidade baixo',re:/rarely shown|raramente (exibid|mostrad)/,rot:'quase não aparece por Índice de qualidade baixo',fazer:'Põe a palavra no título do anúncio e na página. O bloco do Índice de qualidade mostra qual parte está abaixo da média.'},
  {k:'vol',est:'com volume de pesquisa baixo',re:/low search volume|volume de pesquisa baixo|baixo volume de pesquisa/,rot:'volume de pesquisa baixo',fazer:'Quase ninguém busca exatamente assim. Deixa as palavras com review e price em frase e confere no dossiê se o produto tem busca no país.'},
];
export function statusDe(st){
  const t=tira(st);if(!t)return'';
  if(/^(removed|removid[ao])\b/.test(t))return'rem';
  const c=CAT.find(c=>c.re.test(t));
  return c?c.k:'';
}

// {kws (juntar, com st, fpb, cpcm em US$), tot:{impr,cliques}, temSt, us} -> null | {prov, grupos:[{k,rot,fazer,kws}], itens:[texto], pouca}
export function naoAparece({kws=[],tot,temSt=false,us=v=>'US$ '+v}){
  const ativas=kws.filter(k=>statusDe(k.st)!=='rem');
  const G=CAT.map(c=>({k:c.k,est:c.est,rot:c.rot,fazer:c.fazer,kws:ativas.filter(k=>statusDe(k.st)===c.k)})).filter(g=>g.kws.length);
  const pouca=(tot.impr||0)<100;
  if(!G.length&&!pouca)return null;
  for(const g of G)if(g.k==='lance'){
    const com=g.kws.filter(k=>k.fpb>0);
    if(com.length){const k=com[0];
      g.fazer=`O Google estima ${us(k.fpb)} por clique pra aparecer na primeira página com "${k.txt}"${k.cpcm>0?`, e teu lance máximo é ${us(k.cpcm)}`:''}. Sobe o lance até perto disso só se ainda cabe na tua meta; senão, melhora o Índice de qualidade dessa palavra.`;
    }else g.fazer='Sobe o lance máximo dessa palavra aos poucos, só até onde cabe na tua meta, ou melhora o Índice de qualidade dela.';
  }
  const I=[];
  if(pouca){
    if(!temSt)I.push('Baixa de novo o relatório de Palavras-chave com a coluna Status (e Estimativa de lance da primeira página): é ela que diz se a palavra está pausada, reprovada ou limitada.');
    I.push('Faturamento em dia e conta sem suspensão: em Faturamento e nos avisos do topo da conta.');
    I.push('Anúncio aprovado: tela Anúncios, coluna Status. Anúncio novo leva de 24 a 48 horas pra ser analisado, e em conta nova até 5 dias úteis.');
    I.push('Verificação do anunciante concluída: conta nova sem verificação pode ter o alcance limitado.');
    I.push('Local do país do teste com "Presença", programação de anúncios e datas da campanha.');
    I.push('Orçamento e lance: lance muito baixo quase não ganha leilão, e lance por conversão sem nenhuma venda ainda pode gastar pouco.');
    I.push('Negativas: sobe também a tela de Palavras-chave negativas pra eu ver se alguma bloqueia a tua palavra.');
    I.push('Pra ver uma busca específica, usa a Visualização e diagnóstico de anúncios (Ferramentas) em vez de buscar no Google: ela diz por que o anúncio não aparece naquela busca.');
  }
  const g0=G[0];
  const prov=g0?(g0.kws.length===1?`a palavra "${g0.kws[0].txt}" está ${g0.est}.`:`${g0.kws.length} palavras têm o mesmo motivo: ${g0.rot}.`)
    :`a campanha teve só ${tot.impr||0} ${tot.impr===1?'impressão':'impressões'} no período, e o relatório não mostra o motivo.`;
  return{prov,grupos:G,itens:I,pouca};
}

export function apareceH(R,esc){
  if(!R)return'';
  const g=R.grupos.map(g=>`<li><b>${esc(g.rot[0].toUpperCase()+g.rot.slice(1))}</b> (${g.kws.length===1?'1 palavra':g.kws.length+' palavras'}: ${esc(g.kws.slice(0,4).map(k=>k.txt).join(', '))}${g.kws.length>4?'…':''}). ${esc(g.fazer)}</li>`).join('');
  return`<div class="pnv pap"><p><b>📵 Por que não aparece</b> O mais provável: ${esc(R.prov)}</p>${g?`<ol>${g}</ol>`:''}${R.itens.length?`<p class="cnote">${R.grupos.length?'Com tão poucas impressões, confere também:':'Confere nesta ordem:'}</p><ol>${R.itens.map(t=>`<li class="q"><span>❓</span> ${esc(t)}</li>`).join('')}</ol>`:''}</div>`;
}
