// Acabou o dinheiro sem venda (ideia 150). O afiliado novo gasta os R$ 250 num produto, não vende e para: não
// sabe se o produto era ruim, se o clique saiu caro ou se o teste nem chegou a testar. Aqui, quando a mesa de
// testes tem um produto pausado ou descartado sem venda (ou "testando" há 7+ dias sem venda) e ele ainda não
// vendeu nada:
// - o ZenSpy lê o que o teste ensinou: cliques e custo por clique (da conta lida pelo Script, ou do que ele digita
//   olhando o Google Ads). Com isso sabe se o teste chegou a testar (30+ cliques) e quanto o clique dele sai
//   comparado com a coleta;
// - guarda esse fator do clique (zs_fator) e a escolha do O que anunciar agora passa a fazer a conta do bolso
//   com o clique de verdade dele;
// - o produto que não vendeu sai da escolha, e o próximo card já é o próximo teste, que cabe no mesmo dinheiro.
// Só no navegador: nada vai pro banco.
import {S} from './state.js';
import {load,save,fmt,usd,esc} from './util.js';

export const DIAS_FIM=7,MIN_CLIQUES=30;
const FIM=['pausado','descartado'];
const r2=v=>Math.round(v*100)/100;
const diasDe=(d,ag=Date.now())=>{const t=Date.parse(String(d||'')+'T12:00:00');return Number.isFinite(t)?Math.floor((ag-t)/864e5):null};

// ainda não vendeu nada em nenhum produto
export const novato=(T=S.testes)=>!Object.values(T||{}).some(t=>t&&t.vendeu);
// testes que acabaram sem venda, o mais recente primeiro
export function semVenda(T=S.testes,ag=Date.now()){
  const L=[];
  for(const[n,t]of Object.entries(T||{})){
    if(!t||t.vendeu||!t.st)continue;
    const d=diasDe(t.ini,ag);
    if(FIM.includes(t.st)||(t.st==='testando'&&d!=null&&d>=DIAS_FIM))L.push({n,st:t.st,dias:d,em:t.em||t.ini||''});
  }
  return L.sort((a,b)=>String(b.em).localeCompare(String(a.em)));
}
// fora da escolha: descartado, ou pausado sem venda (o "testando" velho fica, só com o aviso)
export const fora=(n,T=S.testes)=>{const t=(T||{})[n];return!!t&&!t.vendeu&&FIM.includes(t.st)};

// o que a conta do Google Ads diz do teste: soma das campanhas do produto
export function daConta(n,rows,produtoDe){
  const R=rows||[];if(!R.length)return null;
  const base=R.some(r=>r.rel==='camp')?'camp':'kw';
  let custo=0,cliques=0,conv=0,moeda='';
  for(const r of R){if(r.rel!==base||!r.campanha||produtoDe(r.campanha)!==n)continue;custo+=+r.custo||0;cliques+=+r.cliques||0;conv+=+r.conv||0;moeda=moeda||r.moeda||''}
  if(!(cliques>0))return null;
  return{cliques,custo:r2(custo),conv,moeda:moeda||'USD',fonte:'conta'};
}

// fator do clique: quanto o clique dele sai sobre a coleta, entre 0,5 e 3; média com o que já tinha
const K='zs_fator';
export const fatorCpc=()=>{const f=+(load(K,null)||{}).f;return f>0?f:1};
export function guardarFator(real,coleta){
  if(!(real>0)||!(coleta>0))return null;
  const novo=Math.min(3,Math.max(.5,real/coleta)),a=load(K,null)||{},k=+a.k||0;
  const f=k?r2((a.f*k+novo)/(k+1)):r2(novo);
  save(K,{f,k:Math.min(k+1,5)});return f;
}
export const zerarFator=()=>save(K,null);

// lição de um teste: {cliques, cpcUSD, testou, fator}
export function licao({cliques,custo,moeda},cpcColeta,cot){
  if(!(cliques>0))return null;
  const cpcLocal=custo>0?custo/cliques:0,cpcUSD=cpcLocal>0?r2(moeda==='BRL'?cpcLocal/(cot||5.5):cpcLocal):0;
  return{cliques,cpcUSD,testou:cliques>=MIN_CLIQUES,razao:cpcUSD>0&&cpcColeta>0?r2(cpcUSD/cpcColeta):null};
}

// texto curto da lição
export function licaoTxt(L,cpcColeta){
  if(!L)return[];
  const out=[];
  if(!L.testou)out.push(`Com ${fmt(L.cliques)} ${L.cliques===1?'clique':'cliques'}, o produto ainda não foi testado de verdade: o dinheiro acabou antes de dar uns ${MIN_CLIQUES}. Não dá pra dizer que ele não vende. O próximo vem com clique mais barato pra caber mais cliques no mesmo dinheiro.`);
  else out.push(`Com ${fmt(L.cliques)} cliques sem venda, o teste testou: esse produto não deu pra você agora, e ele sai da escolha.`);
  if(L.razao&&cpcColeta>0){
    if(L.razao>=1.2)out.push(`Teu clique saiu a ~US$ ${usd(L.cpcUSD)}, ${String(L.razao).replace('.',',')} vezes o da coleta (US$ ${usd(cpcColeta)}). A escolha agora faz a conta do bolso com o teu clique de verdade.`);
    else if(L.razao<=.8)out.push(`Teu clique saiu a ~US$ ${usd(L.cpcUSD)}, abaixo do da coleta (US$ ${usd(cpcColeta)}). Bom sinal pro próximo: cabem mais cliques no mesmo dinheiro.`);
    else out.push(`Teu clique saiu a ~US$ ${usd(L.cpcUSD)}, perto do da coleta (US$ ${usd(cpcColeta)}).`);
  }
  return out;
}

// antes de gastar de novo: as 3 coisas que mais fazem um teste não vender sem ser culpa do produto
export const CONFERIR=['A página abria rápido no celular e o botão levava pro checkout?','O link do botão era o teu link de afiliado (com o teu ID)?','A conversão marcava no Google Ads (a ponte ou o postback estava ligado)?'];

// caixa no topo do O que anunciar agora
export function proxTesteH(x,{L=null,cpcColeta=0,prox=null,b=null,conta=false}={}){
  if(!x)return'';
  const n=x.n,ativo=x.st==='testando';
  const tit=ativo?`O teste com ${esc(n)} está há ${fmt(x.dias)} dias sem venda`:`O teste com ${esc(n)} acabou sem venda`;
  const lic=licaoTxt(L,cpcColeta).map(t=>`<li>${esc(t)}</li>`).join('');
  const campos=conta?'':`<div class="ptcampos"><label>Cliques no teste<input type="number" min="0" step="1" inputmode="numeric" data-ptcl value="${L?L.cliques:''}"></label>
    <label>Custo total<input type="number" min="0" step="0.01" inputmode="decimal" data-ptcu value="${x.custo!=null?x.custo:''}"></label>
    <label>Moeda da conta<select data-ptmo><option value="BRL"${x.moeda!=='USD'?' selected':''}>R$</option><option value="USD"${x.moeda==='USD'?' selected':''}>US$</option></select></label></div>
    <p class="cnote">Do Google Ads, na linha da campanha: Cliques e Custo. Fica só neste navegador.</p>`;
  const vb=b&&b.ativo?`R$ ${fmt(b.reais)}`:'o mesmo dinheiro';
  const pr=prox?`<p class="ptprox">➡ O próximo teste já é o primeiro card abaixo: <b>${esc(prox.n)}</b>, que cabe em ${esc(vb)}${L&&L.razao&&L.razao>=1.2?' com o teu clique de verdade':''}. Mesmo plano: 7 dias, só as palavras de compra, e para se o dinheiro acabar.</p>`
    :`<p class="ptprox">Nenhum produto cabe agora em ${esc(vb)} com o teu clique. Junta mais um pouco ou espera a próxima coleta.</p>`;
  return`<div class="ptbox" data-ptn="${esc(n)}">
    <p class="gctit"><b>🔁 ${tit}</b></p>
    ${ativo?`<p>Se o dinheiro desse teste acabou, para ele e começa o próximo. Se ainda tem verba nele, segue a régua de pausa do plano.</p>`:''}
    ${campos}
    ${lic?`<ul class="ptlic">${lic}</ul>`:''}
    <details class="ptconf"><summary>Antes de gastar de novo, confere 3 coisas</summary><ol>${CONFERIR.map(t=>`<li>${esc(t)}</li>`).join('')}</ol><p class="cnote">Se uma delas falhou, o produto não teve chance: dá pra repetir o mesmo, já consertado, em vez de trocar.</p></details>
    ${pr}
  </div>`;
}
