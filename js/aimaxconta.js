// O AI Max vende ou só gasta? (ideia 95): o AI Max para Pesquisa abre a campanha pra buscas que as palavras do
// afiliado não pegavam (ampla do AI Max e "sem palavra-chave") e o Google costuma ligar ou sugerir ligar. Com a conta
// ligada pelo Script v25, cada termo de pesquisa chega marcado com a origem (segments.search_term_match_source:
// AI_MAX_BROAD_MATCH ou AI_MAX_KEYWORDLESS, ajuda da API: ai-max-reporting) e as vendas que voltam pelo postback
// (ideia 69) entram no termo. A faixa da conta junta, por produto, o que o AI Max gastou e vendeu em 14 dias e diz se
// ele paga a comissão: gasta sem vender ou vende acima da comissão, desliga; vende dentro dela, deixa e leva os termos
// que venderam pra palavra (ideia 78). Script antigo manda o termo sem a origem: nada aparece. Só lê; não muda a conta.
import {esc} from './util.js';
import {ehAiMax} from './piloto.js?v=119';

// ter: termos juntados do produto (juntar do Piloto, {txt,tipo,cliques,custo,vendas}); com: comissão real por venda
export function aiMaxDe({ter=[],com=0}={}){
  if(!(com>0)||!ter.length)return null;
  const ai=ter.filter(t=>ehAiMax(t.tipo));
  if(!ai.length)return null;
  const soma=L=>L.reduce((a,t)=>({custo:a.custo+(+t.custo||0),vendas:a.vendas+(+t.vendas||0),cliques:a.cliques+(+t.cliques||0)}),{custo:0,vendas:0,cliques:0});
  const A=soma(ai),T=soma(ter),P=soma(ter.filter(t=>!ehAiMax(t.tipo)));
  if(A.custo<com*.5)return null;   // pouco gasto ainda: nem dá pra julgar
  const cpa=A.vendas?A.custo/A.vendas:0,cpaP=P.vendas?P.custo/P.vendas:0;
  let c;
  if(!A.vendas)c=A.custo>=com?'desliga':'cedo';
  else c=cpa>com?'desliga':'deixa';
  const sem=ai.filter(t=>!t.vendas&&t.custo>0).sort((a,b)=>b.custo-a.custo).slice(0,3).map(t=>({txt:t.txt,custo:t.custo}));
  return{c,custo:A.custo,vendas:A.vendas,cliques:A.cliques,n:ai.length,cpa,parte:T.custo?A.custo/T.custo:0,
    palavras:{custo:P.custo,vendas:P.vendas,cpa:cpaP},sem,
    semPalavra:ai.some(t=>/keywordless|sem palavra/i.test(String(t.tipo)))};
}

const pct=v=>`${Math.round(v*100)}%`;
const pl=(n,a,b)=>n===1?a:b;
// din(v) -> texto do dinheiro; camps: campanhas do produto
export function aiMaxH(n,M,camps=[],{din=v=>'US$ '+Math.round(v)}={}){
  if(!M)return'';
  const ca=camps.length===1?`a campanha <b>${esc(camps[0])}</b>`:camps.length>1&&camps.length<=3?`cada campanha do produto (${camps.map(c=>`<b>${esc(c)}</b>`).join(', ')})`:'cada campanha do produto';
  const vend=M.vendas?`${M.vendas} ${pl(M.vendas,'venda','vendas')}`:'nenhuma venda';
  const pal=M.palavras.vendas?`Tuas palavras: ${din(M.palavras.custo)} e ${M.palavras.vendas} ${pl(M.palavras.vendas,'venda','vendas')} (${din(M.palavras.cpa)} cada).`:M.palavras.custo?`Tuas palavras: ${din(M.palavras.custo)} e nenhuma venda.`:'';
  const sem=M.sem.length?` Buscas dele que mais gastaram sem vender: ${M.sem.map(t=>`"${esc(t.txt)}" (${esc(din(t.custo))})`).join(', ')}.`:'';
  const como=`No Google Ads, abre ${ca}, vai em <b>Configurações</b> e desliga o <b>AI Max para Pesquisa</b>. Tuas palavras seguem rodando como antes.`;
  let t,p;
  if(M.c==='desliga'){
    t=M.vendas?`🤖 O AI Max vende caro: ${esc(din(M.cpa))} por venda, acima da comissão`:`🤖 O AI Max gastou ${esc(din(M.custo))} sem vender`;
    p=`Em 14 dias ele levou o anúncio pra ${M.n} ${pl(M.n,'busca','buscas')} que tuas palavras não pegavam${M.semPalavra?' (parte delas sem palavra-chave nenhuma)':''}: ${esc(din(M.custo))}, ${pct(M.parte)} do gasto do produto, e ${vend}. ${pal}${sem} ${como}`;
  }else if(M.c==='deixa'){
    t=`🤖 O AI Max vende dentro da comissão: ${esc(din(M.cpa))} por venda`;
    p=`Em 14 dias ele achou ${M.n} ${pl(M.n,'busca','buscas')} que tuas palavras não pegavam: ${esc(din(M.custo))} e ${vend}. ${pal} Pode deixar ligado. O que vendeu vale virar palavra [exata], pra não depender dele achar de novo.`;
  }else{
    t=`🤖 O AI Max gastou ${esc(din(M.custo))} e ainda não vendeu`;
    p=`Em 14 dias ele levou o anúncio pra ${M.n} ${pl(M.n,'busca','buscas')} que tuas palavras não pegavam. Ainda está abaixo de uma comissão; se passar disso sem venda, o ZenSpy avisa pra desligar.${sem} ${pal}`;
  }
  return`<div class="glimp gaimax ${M.c}"><p><b>${t}</b></p><p>${p.trim()}</p><p class="cnote">Conta pelos termos de pesquisa que o script manda (14 dias, venda que voltou pro Google).</p></div>`;
}
