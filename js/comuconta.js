// O que a comunidade já aprendeu e a tua conta ainda não usa (ideia 117). As negativas da comunidade (101) e as
// buscas que venderam pra outros assinantes (102) só entravam no kit, ou seja, em quem ainda vai montar o teste.
// Quem já roda o produto continuava pagando o clique que a comunidade já pagou. Aqui a faixa da conta cruza as duas
// listas com o que o Script manda da conta (palavras e termos de pesquisa dos 14 dias):
// - negativa que 3+ assinantes puseram nesse produto (ou 5+ em vários) e que pega termo que já gastou sem vender na
//   tua conta. Só entra a que a tua conta confirma (gastou e não vendeu), pra não repetir às cegas o que veio dos
//   outros, e nunca a que bloquearia uma palavra tua ou um termo que vendeu;
// - busca que vendeu pra 3+ assinantes e ainda não é palavra na tua conta. Se ela já apareceu nos teus termos, o
//   script põe em [exata] no grupo onde ela apareceu (mesmo caminho da ideia 78); se não apareceu, fica pra copiar.
// Tudo com um toque e confirmação, no mesmo modo aprovação do Piloto. Só site: usa o que o banco já devolve.
import {filtrarComunidade,filtrarPalavras} from './negcomu.js?v=3';
import {bloqueia} from './negativas.js?v=2';

export const MARCA='Da comunidade';
export const ehComu=a=>String(a&&a.texto||'').startsWith(MARCA);
const chave=s=>String(s||'').toLowerCase().replace(/[[\]"+]/g,' ').replace(/\s+/g,' ').trim();
const MAX_NEG=8,MAX_PAL=6;

// n: produto, ter/kws: termos e palavras juntados da conta ({txt,custo,vendas,cliques}), neg/pal: listas brutas da
// comunidade, foraN/foraP: negativas e palavras que já foram (ou vão) pra conta ou que outra caixa já sugere
// -> null ou {negs:[{txt,assinantes,geral,custo,termos,ex}], pals:[{txt,assinantes,visto,cliques,custo}], custo}
export function comuContaDe({n,ter=[],kws=[],neg=[],pal=[],foraN=[],foraP=[]}){
  if(!ter.length&&!kws.length)return null;
  const kwTxt=kws.map(k=>chave(k.txt)).filter(Boolean),jaN=new Set(foraN.map(chave)),jaP=new Set([...foraP.map(chave),...kwTxt]);
  const vendeu=ter.filter(t=>t.vendas>0).map(t=>chave(t.txt));
  const negs=[];
  for(const r of filtrarComunidade(neg,{kws:kwTxt,nome:n})){
    const f={txt:r.palavra,tipo:'frase'};
    if(jaN.has(r.palavra)||vendeu.some(v=>bloqueia(f,v)))continue;
    const pegos=ter.filter(t=>!(t.vendas>0)&&t.custo>0&&bloqueia(f,chave(t.txt)));
    if(!pegos.length)continue;
    const custo=pegos.reduce((a,t)=>a+t.custo,0);
    negs.push({txt:r.palavra,assinantes:r.assinantes,geral:r.geral,custo,termos:pegos.length,ex:pegos.sort((a,b)=>b.custo-a.custo).slice(0,2).map(t=>chave(t.txt))});
  }
  negs.sort((a,b)=>b.custo-a.custo);negs.splice(MAX_NEG);
  const negF=negs.map(x=>`"${x.txt}"`);
  const terM=new Map(ter.map(t=>[chave(t.txt),t]));
  const pals=filtrarPalavras(pal,{kws:[...jaP],negs:negF,nome:n}).slice(0,MAX_PAL).map(r=>{const t=terM.get(r.termo);
    return{txt:r.termo,assinantes:r.assinantes,visto:!!t,cliques:t?t.cliques|0:0,custo:t?+t.custo||0:0}});
  if(!negs.length&&!pals.length)return null;
  // gasto sem venda que as negativas tiram, cada termo contado uma vez
  const vistos=new Set();let custo=0;
  for(const t of ter){if(t.vendas>0)continue;const k=chave(t.txt);if(vistos.has(k))continue;if(negs.some(x=>bloqueia({txt:x.txt,tipo:'frase'},k))){vistos.add(k);custo+=+t.custo||0}}
  return{negs,pals,custo};
}

// as linhas de ação no formato da gestor_acoes: negativas de frase e palavras [exata] (só as que já apareceram nos
// termos da conta: o script põe no grupo onde o termo apareceu)
export function acaoComuNeg(Q,camps){
  const c=(camps||[]).slice(0,20);if(!Q||!Q.negs.length||!c.length)return null;
  const k=Q.negs.length;
  return{tipo:'negativa_frase',campanhas:c,itens:Q.negs.map(x=>x.txt).slice(0,10),pct:null,de:null,texto:`${MARCA}: ${k===1?'1 negativa de frase':`${k} negativas de frase`}`};
}
export function acaoComuPal(Q,camps){
  const c=(camps||[]).slice(0,20),it=Q?Q.pals.filter(p=>p.visto):[];if(!it.length||!c.length)return null;
  return{tipo:'palavra',campanhas:c,itens:it.map(p=>p.txt).slice(0,10),pct:null,de:null,texto:`${MARCA}: ${it.length===1?'1 palavra nova':`${it.length} palavras novas`} em [exata]`};
}

// o bloco dentro da linha do produto
// o: {esc,din,aplica (Piloto ligado e nada pendente dessa caixa), ex (demo), ativas:[html do estado]}
export function comuContaH(n,Q,o){
  if(!Q)return(o.ativas||[]).length?`<div class="glimp gcomu">${o.ativas.join('')}</div>`:'';
  const{esc,din}=o,nN=Q.negs.length,vis=Q.pals.filter(p=>p.visto),nV=vis.length;
  const tag=r=>`<span class="tag" title="${r.geral?`${r.assinantes} assinantes puseram em 2 ou mais produtos`:`${r.assinantes} assinantes puseram nesse produto`}">👥 ${r.assinantes}${r.geral?' · geral':''}</span>`;
  const neg=nN?`<p><b>🚫 ${nN===1?'1 negativa':`${nN} negativas`} que outros assinantes já puseram nesse produto ${nN===1?'pega':'pegam'} buscas que gastaram ${esc(din(Q.custo))} sem vender na tua conta</b> (14 dias).</p>
  <ul class="negs">${Q.negs.map(x=>`<li>"${esc(x.txt)}" frase ${tag(x)} <small>${esc(din(x.custo))} sem venda · ${x.termos} ${x.termos===1?'termo':'termos'} · ex.: ${x.ex.map(esc).join(' / ')}</small></li>`).join('')}</ul>
  <p class="kcsv gcbt">${o.aplica?`<button type="button" class="kbtn on" data-qneg="${esc(n)}">✅ Pôr ${nN===1?'a negativa':`as ${nN} negativas`} na conta</button> `:''}<button type="button" class="kbtn" data-cp="${esc(Q.negs.map(x=>`"${x.txt}"`).join('\n'))}">copiar ${nN===1?'a negativa':`as ${nN}`}</button></p>
  ${o.aplica?`<div class="gcconf" data-qconf="neg" hidden><p><b>O ZenSpy vai fazer na tua conta:</b> pôr ${nN===1?'a negativa':`as ${nN} negativas`} de frase ${esc(Q.negs.map(x=>`"${x.txt}"`).join(', '))} nas campanhas do produto.</p><p class="cnote">Entra na próxima execução do script e dá pra cancelar até lá. Nenhuma delas pega palavra tua nem busca que vendeu.</p><p class="kcsv"><button type="button" class="kbtn on" data-qnok="${esc(n)}">Confirmar</button> <button type="button" class="kbtn" data-qnao>agora não</button></p></div>`:''}`:'';
  const pal=Q.pals.length?`<p><b>➕ ${Q.pals.length===1?'1 busca vendeu':`${Q.pals.length} buscas venderam`} pra outros assinantes nesse produto e ainda não ${Q.pals.length===1?'é palavra':'são palavra'} na tua conta.</b></p>
  <ul class="negs">${Q.pals.map(p=>`<li>[${esc(p.txt)}] <span class="tag" title="${p.assinantes} assinantes venderam com essa busca">👥 ${p.assinantes}</span> <small>${p.visto?`já apareceu nos teus termos: ${p.cliques} ${p.cliques===1?'clique':'cliques'}, ${esc(din(p.custo))}`:'ainda não apareceu na tua conta: põe à mão num grupo do produto'}</small></li>`).join('')}</ul>
  <p class="kcsv gcbt">${o.aplica&&nV?`<button type="button" class="kbtn on" data-qpal="${esc(n)}">✅ Pôr ${nV===1?'a que já apareceu':`as ${nV} que já apareceram`} na conta</button> `:''}<button type="button" class="kbtn" data-cp="${esc(Q.pals.map(p=>`[${p.txt}]`).join('\n'))}">copiar ${Q.pals.length===1?'a palavra':`as ${Q.pals.length}`}</button></p>
  ${o.aplica&&nV?`<div class="gcconf" data-qconf="pal" hidden><p><b>O ZenSpy vai fazer na tua conta:</b> pôr em [exata] ${esc(vis.map(p=>`[${p.txt}]`).join(', '))}, cada uma no grupo de anúncios onde ela apareceu nos teus termos, com o lance do grupo.</p><p class="cnote">Entra na próxima execução do script e dá pra cancelar até lá.${nV<Q.pals.length?' A busca que ainda não apareceu na tua conta fica pra você pôr à mão.':''}</p><p class="kcsv"><button type="button" class="kbtn on" data-qpok="${esc(n)}">Confirmar</button> <button type="button" class="kbtn" data-qnao>agora não</button></p></div>`:''}`:'';
  const pe=`<p class="cnote">Da soma anônima de quem compartilha no kit (negativas e buscas que o ZenSpy aplicou na conta de cada um)${o.ex?', com palavras fictícias na demonstração':''}, cruzada com os termos que o script mandou da tua conta. Negativa só aparece quando a tua conta confirma: gastou e não vendeu.</p>`;
  return`<div class="glimp gcomu">${neg}${pal}${pe}${(o.ativas||[]).join('')}</div>`;
}

