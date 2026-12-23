// Termo que vendeu vira palavra sozinho (ideia 78). Com a conta ligada, o script manda todo dia os termos de pesquisa
// dos últimos 14 dias. O termo que vendeu dentro da meta, cita o produto, não veio de [exata] e ainda não é palavra
// (mesma régua de termosQueVenderam do Piloto) vira, com um toque, palavra [exata] na conta: o script v12 põe cada um
// no grupo de anúncios onde ele mais vendeu. Assim o termo ganha lance e relatório próprios e não depende mais da
// correspondência ampla ou do AI Max achar ele de novo. Termo que cita outro produto do radar fica de fora.
// Fonte: searchengineland.com/auditing-optimizing-google-ads-limited-data-461528 e ajuda do Google Ads answer/2453972.
import {termosQueVenderam} from './piloto.js?v=131';

export const MARCA='Termos que venderam';
export const ehBons=a=>String(a&&a.texto||'').startsWith(MARCA);
const chave=s=>String(s||'').toLowerCase().replace(/[[\]"+]/g,' ').replace(/\s+/g,' ').trim();
const VIVO=new Set(['aprovada','enviada','aplicada']);
const cabe=t=>t.length<=80&&t.split(' ').length<=10&&!/['"\\]/.test(t);

// termos que já foram (ou vão) pra conta como palavra desse produto
export function palavrasFeitas(acoes,n){
  return(acoes||[]).filter(a=>a.produto===n&&a.tipo==='palavra'&&VIVO.has(a.estado))
    .flatMap(a=>Array.isArray(a.itens)?a.itens:[]).map(chave);
}

// ter: termos juntados, kws: palavras ativas, com: comissão real, fora: textos que não entram (já feitos),
// nomes: outros produtos do radar ({kw}) -> null ou {itens:[{txt,vendas,custo,cpa,tipo,aiMax}], vendas, custo}
export function bonsDe({n,ter,kws=[],com,fora=[],nomes=[]}){
  if(!ter||!ter.length||!(com>0))return null;
  const ja=new Set(fora.map(chave));
  const outro=t=>nomes.some(x=>(' '+t+' ').includes(' '+x.kw+' '));
  const itens=termosQueVenderam(ter,kws,n,com).filter(t=>t.naMeta&&t.citaProduto&&!ja.has(t.txt)&&cabe(t.txt)&&!outro(t.txt)).slice(0,10)
    .map(t=>({txt:t.txt,vendas:t.vendas,custo:t.custo,cpa:t.cpa,tipo:t.tipo,aiMax:t.aiMax}));
  if(!itens.length)return null;
  return{itens,vendas:itens.reduce((a,t)=>a+t.vendas,0),custo:itens.reduce((a,t)=>a+t.custo,0)};
}

// a linha de ação, no formato da gestor_acoes
export function acaoDosBons(B,camps){
  const c=(camps||[]).slice(0,20);if(!B||!c.length)return null;
  const k=B.itens.length;
  return{tipo:'palavra',campanhas:c,itens:B.itens.map(t=>t.txt).slice(0,10),pct:null,de:null,
    texto:`${MARCA}: ${k===1?'1 palavra nova':`${k} palavras novas`} em [exata]`};
}

const lst=(L,f)=>L.length<=3?L.map(f).join(', '):L.slice(0,3).map(f).join(', ')+` e mais ${L.length-3}`;
export function textoBons(B,camps){
  const c=camps||[],cn=`${c.length===1?'na campanha':'nas campanhas'} ${lst(c,x=>`"${x}"`)}`;
  return`Pôr ${B.itens.length===1?'a palavra':`${B.itens.length} palavras`} em [exata] ${lst(B.itens,x=>`[${x.txt}]`)} ${cn}, cada uma no grupo de anúncios onde mais vendeu, com o lance do grupo.`;
}

// o bloco dentro da linha do produto
// o: {esc,din,aplica (Piloto automático ligado e nada pendente), podeAplicar (script v12 que aplica), ativas:[html do estado]}
export function bonsH(n,B,camps,o){
  if(!B)return'';
  const{esc,din}=o,k=B.itens.length;
  const linhas=B.itens.map(t=>`<li>[${esc(t.txt)}] <small>${t.vendas} ${t.vendas===1?'venda':'vendas'} · ${esc(din(t.cpa))} por venda${t.aiMax?' · veio do AI Max':t.tipo?` · veio de ${esc(String(t.tipo).toLowerCase())}`:''}</small></li>`);
  const mais=linhas.length>5?`<li class="cnote">e mais ${linhas.length-5}</li>`:'';
  const cp=B.itens.map(t=>`[${t.txt}]`).join('\n');
  const ap=o.aplica?`<button type="button" class="kbtn on" data-bons="${esc(n)}">✅ Pôr ${k===1?'a palavra':`as ${k} palavras`} na conta</button> `:'';
  const so=o.aplica&&!o.podeAplicar?`<p class="cnote">Palavra nova pede o script novo (o que está na tua conta não cria palavra). O botão abaixo gera e copia, aí no Google Ads abre <b>Scripts</b>, edita o do ZenSpy, apaga tudo, cola e salva. A aprovação vale por 3 dias.</p>`:'';
  const gera=so?`<button type="button" class="kbtn" data-agera>🔑 Gerar e copiar o script novo</button> `:'';
  const cf=o.aplica?`<div class="gcconf" data-bconf="${esc(n)}" hidden><p><b>O ZenSpy vai fazer na tua conta:</b> ${esc(textoBons(B,camps))}</p>${so}<p class="cnote">Entra na próxima execução do script e dá pra cancelar até lá. Só põe termo que já vendeu dentro da meta e cita o produto, então pode ir junto com a ordem do dia.</p><p class="kcsv">${gera}<button type="button" class="kbtn on" data-bok="${esc(n)}">Confirmar</button> <button type="button" class="kbtn" data-bnao>agora não</button></p></div>`:'';
  return`<div class="glimp gbons"><p><b>➕ ${k===1?'1 busca vendeu':`${k} buscas venderam`} dentro da meta e ainda não ${k===1?'é palavra':'são palavra'}</b> (${B.vendas} ${B.vendas===1?'venda':'vendas'} nos 14 dias). Em [exata], ${k===1?'ela ganha':'elas ganham'} lance e relatório próprios e não dependem da correspondência ampla ou do AI Max achar de novo.</p>
  <ul class="negs">${linhas.slice(0,5).join('')}${mais}</ul>
  <p class="kcsv gcbt">${ap}<button type="button" class="kbtn" data-cp="${esc(cp)}">copiar ${k===1?'a palavra':`as ${k}`}</button></p>${cf}${(o.ativas||[]).join('')}</div>`;
}
