// Termos ruins viram negativa (ideia 74). Com a conta ligada, o script manda todo dia os termos de pesquisa dos
// últimos 14 dias. A ordem do dia mostra uma coisa por vez; aqui ficam juntas, por produto, todas as negativas que
// a régua do Piloto acha nesses termos:
//  - termo que gastou sem vender e não cita o produto ou é de quem já comprou (login, refund…): negativa EXATA,
//    mesma régua da ordem do dia (negativasDe);
//  - palavra solta que soma gasto sem venda em 2+ termos (free, remedy…): negativa de FRASE, régua da ideia 24
//    (pedacos: sem o nome do produto, sem palavra de quem está decidindo comprar, sem bloquear palavra ativa, piso
//    de meta/2).
// Um toque aprova tudo; o script aplica na próxima execução (exata em qualquer script que aplica, frase só no v9).
// Negativa já aprovada, enviada ou aplicada sai da lista (o relatório ainda mostra o termo por até 14 dias).
// Fontes: ajuda do Google Ads answer/2453972 (regras de negativa) e answer/7102466 (negativas pelos termos).
import {negativasDe} from './piloto.js?v=132';
import {pedacos} from './ngramas.js?v=1';
import {bloqueia} from './negativas.js?v=2';
import {nomeKw} from './kit.js?v=55';
import {CPA_PCT} from './plano.js?v=30';

export const MARCA='Limpeza de termos';
export const ehLimpeza=a=>String(a&&a.texto||'').startsWith(MARCA);
const chave=s=>String(s||'').toLowerCase().replace(/[[\]"+]/g,' ').replace(/\s+/g,' ').trim();
const VIVO=new Set(['aprovada','enviada','aplicada']);

// negativas que já foram (ou vão) pra conta desse produto: não sugerir de novo
export function negativasFeitas(acoes,n){
  return(acoes||[]).filter(a=>a.produto===n&&(a.tipo==='negativa'||a.tipo==='negativa_frase')&&VIVO.has(a.estado))
    .flatMap(a=>Array.isArray(a.itens)?a.itens:[]).map(chave);
}

// ter: termos juntados (juntar), kws: palavras ativas, com: comissão real, fora: itens que não entram (ordem do dia, feitas)
// -> null ou {exatas:[{txt,custo,por}], frases:[{txt,custo,termos,ex}], custo, termos}
export function limpezaDe({n,ter,kws=[],com,fora=[]}){
  if(!ter||!ter.length||!(com>0))return null;
  const ja=new Set(fora.map(chave));
  const R=pedacos(ter,{nome:nomeKw(n),meta:com*CPA_PCT,kws});
  const frases=R.sug.filter(a=>!ja.has(chave(a.txt))).slice(0,10).map(a=>({txt:chave(a.txt),custo:a.custo,termos:a.termos,ex:a.ex}));
  const pegaFrase=t=>frases.some(f=>bloqueia({txt:f.txt,tipo:'frase'},t));
  const exatas=negativasDe(ter,n).filter(t=>!ja.has(chave(t.txt))&&!pegaFrase(t.txt)).sort((a,b)=>b.custo-a.custo)
    .slice(0,20).map(t=>({txt:chave(t.txt),custo:t.custo,por:t.por}));
  if(!exatas.length&&!frases.length)return null;
  // gasto que sai: cada termo sem venda que alguma das negativas pega, contado uma vez
  const vistos=new Set();let custo=0;
  for(const t of ter){
    if(t.vendas>0)continue;const k=chave(t.txt);
    if(exatas.some(e=>e.txt===k)||pegaFrase(k)){if(!vistos.has(k)){vistos.add(k)}custo+=t.custo}
  }
  return{exatas,frases,custo,termos:vistos.size};
}

// as linhas de ação (no máximo 2: exatas e frases), no formato da gestor_acoes
export function acoesDaLimpeza(L,camps){
  const c=(camps||[]).slice(0,20);if(!L||!c.length)return[];
  const out=[];
  if(L.exatas.length)out.push({tipo:'negativa',campanhas:c,itens:L.exatas.map(e=>e.txt).slice(0,20),pct:null,de:null,
    texto:`${MARCA}: ${L.exatas.length===1?'1 negativa exata':`${L.exatas.length} negativas exatas`}`});
  if(L.frases.length)out.push({tipo:'negativa_frase',campanhas:c,itens:L.frases.map(f=>f.txt).slice(0,10),pct:null,de:null,
    texto:`${MARCA}: ${L.frases.length===1?'1 negativa de frase':`${L.frases.length} negativas de frase`}`});
  return out;
}

const lst=(L,f)=>L.length<=3?L.map(f).join(', '):L.slice(0,3).map(f).join(', ')+` e mais ${L.length-3}`;
export function textoLimpeza(L,camps){
  const c=camps||[],cn=`${c.length===1?'na campanha':'nas campanhas'} ${lst(c,x=>`"${x}"`)}`;
  const p=[];
  if(L.exatas.length)p.push(`${L.exatas.length===1?'a negativa exata':`${L.exatas.length} negativas exatas:`} ${lst(L.exatas,x=>`[${x.txt}]`)}`);
  if(L.frases.length)p.push(`${L.frases.length===1?'a negativa de frase':`${L.frases.length} negativas de frase:`} ${lst(L.frases,x=>`"${x.txt}"`)}`);
  return`Pôr ${p.join(' e ')} ${cn}.`;
}

// o bloco dentro da linha do produto
// o: {esc,din,aplica (Piloto automático ligado), podeAplicar (script aplica), frase (script v9), ativas:[html do estado]}
export function limpezaH(n,L,camps,o){
  if(!L)return'';
  const{esc,din}=o,tot=L.exatas.length+L.frases.length;
  const linhas=[...L.frases.map(f=>`<li>"${esc(f.txt)}" <small>frase · ${f.termos} termos · ${esc(din(f.custo))} sem venda · ex.: ${esc(f.ex.slice(0,2).join(' / '))}</small></li>`),
    ...L.exatas.map(e=>`<li>[${esc(e.txt)}] <small>exata · ${esc(din(e.custo))} sem venda · ${esc(e.por)}</small></li>`)];
  const mais=linhas.length>5?`<li class="cnote">e mais ${linhas.length-5}</li>`:'';
  const cp=[...L.frases.map(f=>`"${f.txt}"`),...L.exatas.map(e=>`[${e.txt}]`)].join('\n');
  const ap=o.aplica?`<button type="button" class="kbtn on" data-limp="${esc(n)}">✅ Pôr ${tot===1?'a negativa':`as ${tot} negativas`} na conta</button> `:'';
  const v9=L.frases.length&&!o.frase?`<p class="cnote">As negativas de frase pedem o script novo (o que está na tua conta só põe exata). O botão abaixo gera e copia, aí no Google Ads abre <b>Scripts</b>, edita o do ZenSpy, apaga tudo, cola e salva. A aprovação vale por 3 dias.</p>`:'';
  const so=o.aplica&&!o.podeAplicar?`<p class="cnote">O script que está na tua conta só lê. Pra ele pôr as negativas, troca pelo script novo com o botão abaixo.</p>`:'';
  const gera=v9||so?`<button type="button" class="kbtn" data-agera>🔑 Gerar e copiar o script novo</button> `:'';
  const cf=o.aplica?`<div class="gcconf" data-lconf="${esc(n)}" hidden><p><b>O ZenSpy vai fazer na tua conta:</b> ${esc(textoLimpeza(L,camps))}</p>${so||v9}<p class="cnote">Entra na próxima execução do script e dá pra cancelar até lá. Negativa só tira busca que gastou sem vender, então pode ir junto com a ordem do dia.</p><p class="kcsv">${gera}<button type="button" class="kbtn on" data-lok="${esc(n)}">Confirmar</button> <button type="button" class="kbtn" data-lnao>agora não</button></p></div>`:'';
  return`<div class="glimp"><p><b>✂️ ${L.termos===1?'1 termo gastou':`${L.termos} termos gastaram`} ${esc(din(L.custo))} sem vender</b> nos 14 dias. ${tot===1?'Essa negativa tira':`Essas ${tot} negativas tiram`} essas buscas da campanha.</p>
  <ul class="negs">${linhas.slice(0,5).join('')}${mais}</ul>
  <p class="kcsv gcbt">${ap}<button type="button" class="kbtn" data-cp="${esc(cp)}">copiar ${tot===1?'a negativa':`as ${tot}`}</button></p>${cf}${(o.ativas||[]).join('')}</div>`;
}
