// O AI Max vende ou só gasta? (ideia 95): o AI Max para Pesquisa abre a campanha pra buscas que as palavras do
// afiliado não pegavam (ampla do AI Max e "sem palavra-chave") e o Google costuma ligar ou sugerir ligar. Com a conta
// ligada pelo Script v25, cada termo de pesquisa chega marcado com a origem (segments.search_term_match_source:
// AI_MAX_BROAD_MATCH ou AI_MAX_KEYWORDLESS, ajuda da API: ai-max-reporting) e as vendas que voltam pelo postback
// (ideia 69) entram no termo. A faixa da conta junta, por produto, o que o AI Max gastou e vendeu em 14 dias e diz se
// ele paga a comissão: gasta sem vender ou vende acima da comissão, desliga; vende dentro dela, deixa e leva os termos
// que venderam pra palavra (ideia 78). Script antigo manda o termo sem a origem: nada aparece.
// Desligar em um toque (ideia 97, supabase/gestor_aimax.sql): com o Piloto que aplica, o botão vira ação tipo desfazer
// com o item sem_aimax (uma campanha por ação) e o Script v25 desliga o AI Max para Pesquisa nela.
import {esc} from './util.js';
import {ehAiMax} from './piloto.js?v=127';

// ter: termos juntados do produto (juntar do Piloto, {txt,tipo,cliques,custo,vendas}); com: comissão real por venda
// linhas: termos do relatório com a campanha ({camp,tipo,custo}), pra saber em qual campanha o AI Max gastou
export function aiMaxDe({ter=[],com=0,linhas=[]}={}){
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
  const pc=new Map();for(const l of linhas)if(ehAiMax(l.tipo)&&l.camp&&+l.custo>0)pc.set(l.camp,(pc.get(l.camp)||0)+(+l.custo));
  const camps=[...pc].sort((a,b)=>b[1]-a[1]).slice(0,3).map(([camp,custo])=>({camp,custo}));
  return{c,camps,custo:A.custo,vendas:A.vendas,cliques:A.cliques,n:ai.length,cpa,parte:T.custo?A.custo/T.custo:0,
    palavras:{custo:P.custo,vendas:P.vendas,cpa:cpaP},sem,
    semPalavra:ai.some(t=>/keywordless|sem palavra/i.test(String(t.tipo)))};
}

const pct=v=>`${Math.round(v*100)}%`;
const pl=(n,a,b)=>n===1?a:b;
// din(v) -> texto do dinheiro; camps: campanhas do produto
export function aiMaxH(n,M,camps=[],{din=v=>'US$ '+Math.round(v),aplica=false,podeAplicar=false,acoes=[],est=null}={}){
  if(!M)return'';
  const ca=camps.length===1?`a campanha <b>${esc(camps[0])}</b>`:camps.length>1&&camps.length<=3?`cada campanha do produto (${camps.map(c=>`<b>${esc(c)}</b>`).join(', ')})`:'cada campanha do produto';
  const vend=M.vendas?`${M.vendas} ${pl(M.vendas,'venda','vendas')}`:'nenhuma venda';
  const pal=M.palavras.vendas?`Tuas palavras: ${din(M.palavras.custo)} e ${M.palavras.vendas} ${pl(M.palavras.vendas,'venda','vendas')} (${din(M.palavras.cpa)} cada).`:M.palavras.custo?`Tuas palavras: ${din(M.palavras.custo)} e nenhuma venda.`:'';
  const sem=M.sem.length?` Buscas dele que mais gastaram sem vender: ${M.sem.map(t=>`"${esc(t.txt)}" (${esc(din(t.custo))})`).join(', ')}.`:'';
  const como=`No Google Ads, abre ${ca}, vai em <b>Configurações</b> e desliga o <b>AI Max para Pesquisa</b>. Tuas palavras seguem rodando como antes.`;
  const bts=M.c==='desliga'&&aplica?botoes(M,{podeAplicar,acoes,est}):'';
  let t,p;
  if(M.c==='desliga'){
    t=M.vendas?`🤖 O AI Max vende caro: ${esc(din(M.cpa))} por venda, acima da comissão`:`🤖 O AI Max gastou ${esc(din(M.custo))} sem vender`;
    p=`Em 14 dias ele levou o anúncio pra ${M.n} ${pl(M.n,'busca','buscas')} que tuas palavras não pegavam${M.semPalavra?' (parte delas sem palavra-chave nenhuma)':''}: ${esc(din(M.custo))}, ${pct(M.parte)} do gasto do produto, e ${vend}. ${pal}${sem} ${bts?'':como}`;
  }else if(M.c==='deixa'){
    t=`🤖 O AI Max vende dentro da comissão: ${esc(din(M.cpa))} por venda`;
    p=`Em 14 dias ele achou ${M.n} ${pl(M.n,'busca','buscas')} que tuas palavras não pegavam: ${esc(din(M.custo))} e ${vend}. ${pal} Pode deixar ligado. O que vendeu vale virar palavra [exata], pra não depender dele achar de novo.`;
  }else{
    t=`🤖 O AI Max gastou ${esc(din(M.custo))} e ainda não vendeu`;
    p=`Em 14 dias ele levou o anúncio pra ${M.n} ${pl(M.n,'busca','buscas')} que tuas palavras não pegavam. Ainda está abaixo de uma comissão; se passar disso sem venda, o ZenSpy avisa pra desligar.${sem} ${pal}`;
  }
  return`<div class="glimp gaimax ${M.c}"><p><b>${t}</b></p><p>${p.trim()}</p>${bts}<p class="cnote">Conta pelos termos de pesquisa que o script manda (14 dias, venda que voltou pro Google).</p></div>`;
}

// linha pra gestor_acoes (tipo desfazer, item sem_aimax: o Script v25 desliga o AI Max nessa campanha)
export function acaoAiMax(campanha){
  if(!campanha)return null;
  const c=String(campanha).slice(0,200);
  return{produto:String(campanha).slice(0,120),tipo:'desfazer',campanhas:[c],itens:['sem_aimax'],texto:`Desligar o AI Max para Pesquisa na campanha "${c}".`.slice(0,300)};
}
export function aiMaxVivo(acoes,campanha,ag=Date.now()){
  return(acoes||[]).filter(a=>a.tipo==='desfazer'&&Array.isArray(a.itens)&&a.itens.includes('sem_aimax')&&Array.isArray(a.campanhas)&&a.campanhas[0]===campanha&&(a.estado==='aprovada'||a.estado==='enviada'||((a.estado==='aplicada'||a.estado==='falhou')&&ag-Date.parse(a.aplicado_em||a.criado_em||0)<3*864e5)))
    .reduce((a,b)=>!a||b.id>a.id?b:a,null);
}
function botoes(M,{podeAplicar,acoes,est}){
  const L=(M.camps||[]).map((x,i)=>{
    const A=aiMaxVivo(acoes,x.camp);
    if(A&&(A.estado==='aprovada'||A.estado==='enviada'))return est?est(A):'';
    const feito=A&&est?est(A):'';
    return`${feito}<p class="kcsv gcbt"><button type="button" class="kbtn on" data-am1="${i}">🤖 Desligar o AI Max${M.camps.length>1?` em ${esc(x.camp)}`:''}</button></p><div class="gcconf" data-amc="${i}" hidden><p><b>O ZenSpy vai fazer na tua conta:</b> desligar o AI Max para Pesquisa na campanha <b>${esc(x.camp)}</b>. Se a personalização de texto ou a expansão de URL estiverem ligadas, saem junto (o Google pede). Tuas palavras, anúncios, lance e orçamento ficam iguais.</p>${podeAplicar?'':'<p class="cnote">O script que está na tua conta ainda não faz isso. Troca pelo script novo: o botão gera e copia, aí no Google Ads abre <b>Scripts</b>, edita o do ZenSpy, apaga tudo, cola e salva.</p>'}<p class="cnote">Entra na próxima execução do script e dá pra cancelar até lá. Se o Google recusar, o aviso mostra o porquê e você desliga em Configurações da campanha. Pra voltar, liga de novo lá.</p><p class="kcsv">${podeAplicar?'':'<button type="button" class="kbtn" data-agera>🔑 Gerar e copiar o script novo</button> '}<button type="button" class="kbtn on" data-amk="${esc(x.camp)}">Confirmar</button> <button type="button" class="kbtn" data-amn>agora não</button></p></div>`;
  }).join('');
  return L;
}
