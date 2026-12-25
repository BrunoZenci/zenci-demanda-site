// Piloto do teste: o ciclo inteiro de um produto dentro do ZenSpy, do produto escolhido à decisão de cada palavra.
// 1. Montar: um botão baixa a página de review (com o script da ponte) e a campanha do Google Ads Editor
//    apontando pra ela (usa as caixas do kit, que já fazem cada parte).
// 2. Ponte: a ação de conversão no Google Ads, pra venda da rede chegar como conversão na palavra certa.
// 3. Rodar: a régua de pausa do produto (meta de CPA e quanto gastar sem venda antes de pausar).
// 4. Ler: o afiliado sobe o relatório de palavras-chave do Google Ads (e, se quiser, o de termos de pesquisa)
//    e o ZenSpy diz, palavra por palavra, se escala, mantém, revisa ou pausa, pela conta de custo por venda
//    contra a comissão; sugere negativas pelos termos e aponta os próximos produtos parecidos pra testar.
// Régua (a mesma da Operação dos Campeões): meta de CPA = 60% da comissão; sem venda, 2× a meta é hora de
// revisar e 3× a meta é pausa (com a conversão esperada, a chance de 3 metas sem venda serem azar é ~5%).
// Tudo roda no navegador: os relatórios são lidos com FileReader e nada sai daqui.
// A parte que lê e decide (lerRelatorio, juntar, decidir, negativasDe) não mexe na tela: dá pra testar fora.
import {S,ALVOS} from './state.js';
import {$,esc,fmt,usd,load,save,toast,cname,emPais} from './util.js';  // copiar: o clique em data-cp é tratado no main.js
import {lerCsv,numero} from './conversoes.js?v=31';
import {linkOk,campoRede,idiomaInicial,duvidasOk,duvRotulo,duvLinha} from './pagina.js?v=47';
import {checarLink,linkH,erroLink} from './link.js?v=1';
import {nomeKw,intencao,titulos} from './kit.js?v=59';
import {CPA_PCT} from './plano.js?v=43';
import {stats,veredito,proibeGoogle,delta} from './stats.js?v=14';
import {nichoDe,rotuloNicho} from './nicho.js';
import {notaDe,anel} from './nota.js';
import {ordemDoDia,ordemH,porDia,paisDaCampanha,diaIso,LANCES,tipoLance,proximoPais} from './gestor.js?v=39';
import {leitura,esperaH,mudH,anotar,tirar,diasDe,hojeIso} from './mudancas.js?v=1';
import {convRede} from './carrinho.js?v=1';
import {contaDoProduto} from './contas.js?v=61';
import {faseDe,trintaH,icsDe} from './trinta.js?v=1';
import {treinoH,novo as treinoNovo,responder,seguir,CENARIOS} from './treino.js?v=33';
import {lerSegmento,lerSegmentos,segH} from './segmentos.js?v=34';
import {lerLog,leituraLog,ipsH} from './ipruim.js?v=1';
import {porQueNaoVendi,naoVendiH} from './naovendi.js?v=96';
import {naoAparece,apareceH} from './aparece.js?v=1';
import {porQueCaiu,caiuH} from './caiu.js?v=1';
import {checkoutTroca,precoTroca} from './produtor.js?v=3';
import {lerAnuncios,recado,recadoH,RECADO_CSS} from './recado.js?v=30';
import {lerNegativas,conflitos,negativasH,NEG_CSS} from './negativas.js?v=2';
import {lerEditor,campanhaDo,conferir,prevooH,PVOO_CSS} from './prevoo.js?v=33';
import {pedacos,pedacosH,NGR_CSS} from './ngramas.js?v=1';
import {perguntas,perguntasH,PQS_CSS} from './perguntas.js?v=4';
import {anuncioDuvidas} from './duvanuncio.js?v=3';
import {lerRecursos,fracos,fracosH,FRC_CSS} from './fracos.js?v=29';
import {nomesDoRadar,outros,outrosH,OUT_CSS} from './outros.js?v=1';
import {lerLeilao,cruzar,leilaoH,LCONTA_CSS} from './leilaoconta.js?v=29';
import {lerDemora,leituraDemora,demoraH,DEM_CSS} from './demora.js?v=28';
import {lerFunil,leituraFunil,funilH,FUN_CSS,lerGanhosRede,reembRede,reembH} from './funil.js?v=31';
import {carregarConc} from './concorrentes.js?v=13';
import {amplas,amplasH,ONDE_DESLIGA,AUT_CSS} from './autoaplic.js?v=1';
import {lerParcela,leituraParcela,parcelaH} from './parcela.js?v=31';
import {autoLigado,paraRelatorio,campanhasDo,carregarDaConta} from './gestorauto.js?v=32';
import {pausaReal} from './lancereal.js?v=5';
import {blocoResultado,blocoCompartilhar,carregarComunidade,ligarComunidade,enviar,tirarTudo,atualizarBotao,resultadosDe} from './comunidade.js?v=1';
import {versus,versusH,VS_CSS} from './versus.js?v=1';
import {aprendizado,guardar as guardarAp,levarH,LEV_CSS} from './levar.js?v=41';

const MAX=2e7;           // 20 MB de relatório é muito mais que o normal
const PAUSA=3,REVISA=2;  // múltiplos da meta de CPA gastos sem venda

/* ---------- leitura do relatório do Google Ads ---------- */
// O .csv do Google Ads vem com 1 ou 2 linhas de título ("Relatório de palavras-chave", o período) antes do
// cabeçalho, em inglês ou português, e às vezes em UTF-16 com tabulação ("CSV para Excel").
const RX={
  kw:/^(keyword|search keyword|palavra-chave|palavra-chave de pesquisa|palavras-chave de pesquisa)$/,
  termo:/^(search term|termo de pesquisa|termos de pesquisa)$/,
  tipo:/^(match type|keyword match type|search term match type|tipo de correspondência|tipo de correspondência da palavra-chave|tipo de correspondência do termo de pesquisa)$/,
  cliques:/^(clicks|cliques)$/,
  impr:/^(impr\.|impressions|impressões|impr)$/,
  custo:/^(cost|custo)$/,
  conv:/^(conversions|conversões|conv\.)$/,
  moeda:/^(currency code|currency|código da moeda|moeda)$/,
  camp:/^(campaign|campanha)$/,
  dia:/^(day|dia|date|data)$/,
  lance:/^(bid strategy type|campaign bid strategy type|tipo de estratégia de lances|estratégia de lances|tipo de estratégia de lance)$/,   // relatório segmentado por dia (Segmento → Tempo → Dia): o Gestor vê se pode escalar
  // Índice de qualidade e os 3 componentes (colunas que o anunciante liga na tela Palavras-chave; "(hist.)" é a versão histórica)
  qs:/^(quality score|qual\. score|índice de qualidade|índ\. de qualidade)( \(hist\.\))?$/,
  ctr:/^(exp\. ctr|expected ctr|ctr esperada|ctr esperado)( \(hist\.\))?$/,
  rel:/^(ad relevance|ad relev\.|relevância do anúncio|relev\. do anúncio)( \(hist\.\))?$/,
  // status da palavra (Status e Motivos do status), lance máximo e estimativa da primeira página: "Por que não aparece"
  st:/^(status|keyword status|status da palavra-chave|estado)$/,
  stm:/^(status reasons|motivos do status|motivo do status)$/,
  fpb:/^(est\. first page bid|first page bid estimate|first page bid|estimativa de lance da primeira página|lance est\. da primeira página|estimativa de lance para a primeira página)$/,
  cpcm:/^(max\. cpc|max cpc|cpc máx\.|cpc máx|cpc máximo|cpc máximo da palavra-chave)$/,
  pag:/^(landing page exp\.|landing page experience|experiência na página de destino|exp\. na página de destino|experiência da página de destino)( \(hist\.\))?$/,
};
// "Below average"/"Abaixo da média" -> 1, "Average"/"Média" -> 2, "Above average"/"Acima da média" -> 3, "--" -> 0
export function nivelQs(v){
  const t=tira(v);
  if(/below|abaixo/.test(t))return 1;
  if(/above|acima/.test(t))return 3;
  if(/^(average|média|media|na média)$/.test(t))return 2;
  return 0;
}
// "7/10", "7" ou "--" -> 7 ou 0
export function notaQs(v){const m=String(v||'').match(/^\s*(10|[1-9])(\s*\/\s*10)?\s*$/);return m?+m[1]:0}
const tira=s=>String(s||'').toLowerCase().replace(/^﻿/,'').replace(/\s+/g,' ').trim();
export function decodificar(buf){
  const b=new Uint8Array(buf);
  if(b[0]===0xFF&&b[1]===0xFE)return new TextDecoder('utf-16le').decode(b.subarray(2));
  if(b[0]===0xFE&&b[1]===0xFF)return new TextDecoder('utf-16be').decode(b.subarray(2));
  return new TextDecoder('utf-8').decode(b);
}
// -> {tipo:'kw'|'termo', linhas:[{txt,tipo,cliques,custo,vendas,camp}], moeda} ou {erro}
export function lerRelatorio(txt){
  txt=String(txt||'');
  if(txt.length>MAX)return{erro:'Esse arquivo passa de 20 MB. Baixa só o período do teste.'};
  const L0=txt.split(/\r?\n/);
  // cabeçalho: a primeira linha (das 10 primeiras) que tem palavra ou termo e cliques
  let h=-1;
  for(let i=0;i<Math.min(10,L0.length);i++){
    const cs=lerCsv(L0[i])[0]||[];const t=cs.map(tira);
    if(t.some(x=>RX.cliques.test(x))&&t.some(x=>RX.kw.test(x)||RX.termo.test(x))){h=i;break}
  }
  if(h<0)return{erro:'Não achei as colunas de palavra-chave e cliques. Baixa o relatório na tela Palavras-chave (ou Termos de pesquisa) do Google Ads, em .csv.'};
  const L=lerCsv(L0.slice(h).join('\n'));
  const cab=L[0].map(tira),ix=re=>cab.findIndex(x=>re.test(x));
  const c={termo:ix(RX.termo),kw:ix(RX.kw),tipo:ix(RX.tipo),cliques:ix(RX.cliques),impr:ix(RX.impr),custo:ix(RX.custo),conv:ix(RX.conv),moeda:ix(RX.moeda),camp:ix(RX.camp),dia:ix(RX.dia),qs:ix(RX.qs),ctr:ix(RX.ctr),rel:ix(RX.rel),pag:ix(RX.pag),lance:ix(RX.lance),st:ix(RX.st),stm:ix(RX.stm),fpb:ix(RX.fpb),cpcm:ix(RX.cpcm)};
  const tipo=c.termo>=0?'termo':'kw',col=tipo==='termo'?c.termo:c.kw;
  if(c.custo<0)return{erro:'Não achei a coluna Custo no relatório. Confere se ela está visível na tabela antes de baixar.'};
  const n0=v=>{const x=numero(v);return Number.isFinite(x)?x:0};
  const linhas=[];const moedas=new Map();
  for(const r of L.slice(1)){
    const t=String(r[col]||'').trim();
    if(!t||/^(total|--)/i.test(t)||/^total/i.test(String(r[0]||'')))continue;   // linhas de total do Google
    const m=c.moeda>=0?String(r[c.moeda]||'').trim().toUpperCase():'';if(m)moedas.set(m,(moedas.get(m)||0)+1);
    const q={qs:c.qs>=0?notaQs(r[c.qs]):0,ctr:c.ctr>=0?nivelQs(r[c.ctr]):0,rel:c.rel>=0?nivelQs(r[c.rel]):0,pag:c.pag>=0?nivelQs(r[c.pag]):0};
    linhas.push({txt:t,tipo:c.tipo>=0?String(r[c.tipo]||'').trim():'',cliques:n0(r[c.cliques]),impr:c.impr>=0?n0(r[c.impr]):0,custo:n0(r[c.custo]),vendas:c.conv>=0?n0(r[c.conv]):0,camp:c.camp>=0?String(r[c.camp]||'').trim():'',dia:c.dia>=0?diaIso(r[c.dia],/^(dia|data)$/.test(cab[c.dia])):'',...q,st:[c.st,c.stm].filter(x=>x>=0).map(x=>String(r[x]||'').trim()).filter(x=>x&&x!=='--').join(' '),fpb:c.fpb>=0?n0(r[c.fpb]):0,cpcm:c.cpcm>=0?n0(r[c.cpcm]):0});
  }
  if(!linhas.length)return{erro:'O relatório não tem linhas com palavra e custo. Confere o período escolhido no Google Ads.'};
  const moeda=[...moedas].sort((a,b)=>b[1]-a[1])[0]?.[0]||'';
  const lance=c.lance>=0?tipoLance((L.slice(1).find(r=>tipoLance(r[c.lance]))||[])[c.lance]):'';
  return{tipo,linhas,moeda,lance,temDia:c.dia>=0,temConv:c.conv>=0,temQs:tipo==='kw'&&[c.qs,c.ctr,c.rel,c.pag].some(x=>x>=0),temSt:tipo==='kw'&&c.st>=0};
}

// um arquivo qualquer do Google Ads: palavras ou termos; se não for, relatório segmentado por rede, aparelho ou local
export function lerArquivo(txt){
  const r=lerRelatorio(txt);if(!r.erro)return r;
  if(String(txt||'').length>MAX)return r;
  const rc=lerRecursos(txt);if(!rc.erro)return rc;   // detalhes do recurso do anúncio responsivo (antes da tela Anúncios: as linhas dele têm "Headline")
  const lc=lerLeilao(txt);if(!lc.erro)return lc;
  const fu=lerFunil(txt);if(!fu.erro)return fu;   // relatório de tráfego da rede: hops, checkout e vendas
  const gr=lerGanhosRede(txt);if(!gr.erro)return gr;   // aba Earnings da rede: reembolso e chargeback reais
  const dm=lerDemora(txt);if(!dm.erro)return dm;   // Dias até a conversão: quanto a venda demora   // Insights do leilão: quem divide o leilão, cruzado com o radar
  const a=lerAnuncios(txt);if(!a.erro)return a;
  const ng=lerNegativas(txt);if(!ng.erro)return ng;
  const s=lerSegmento(txt),pc=lerParcela(txt);
  if(!pc.erro)return s.erro?pc:{...s,par:pc};   // campanhas com parcela de impressões (e às vezes clique inválido junto)
  if(!s.erro)return s;
  const lg=lerLog(txt);return lg.erro?r:lg;      // log de acesso do site: filtro de clique ruim
}

// junta a mesma palavra (ou termo) que aparece em mais de uma campanha ou linha
const chave=t=>String(t).toLowerCase().replace(/^[\["+]+|[\]"]+$/g,'').replace(/\s+/g,' ').trim();
export function juntar(linhas,cot=1){
  const M=new Map();
  for(const r of linhas){
    const k=chave(r.txt)+'|'+tira(r.tipo);let a=M.get(k);
    if(!a){a={txt:chave(r.txt),tipo:r.tipo,cliques:0,impr:0,custo:0,vendas:0,qs:0,ctr:0,rel:0,pag:0,st:'',fpb:0,cpcm:0};M.set(k,a)}
    if(r.st&&!a.st)a.st=r.st;if(r.fpb)a.fpb=Math.max(a.fpb,r.fpb/cot);if(r.cpcm&&!a.cpcm)a.cpcm=r.cpcm/cot;
    a.cliques+=r.cliques;a.impr+=r.impr||0;a.custo+=r.custo/cot;a.vendas+=r.vendas;
    // a mesma palavra em mais de uma campanha: fica a pior nota (o que mais pede conserto)
    for(const f of ['qs','ctr','rel','pag'])if(r[f])a[f]=a[f]?Math.min(a[f],r[f]):r[f];
  }
  return[...M.values()].sort((a,b)=>b.custo-a.custo||b.cliques-a.cliques);
}

/* ---------- a decisão ---------- */
const us=v=>'US$ '+(v>=100||Math.abs(v-Math.round(v))<.005?fmt(v):usd(v));
// k: {custo (US$), vendas, cliques}; com: comissão por venda (US$); R: pausaReal (lancereal.js) ou nada -> [classe, rótulo, motivo]
export function decidir(k,com,R){
  const meta=com*CPA_PCT,c=k.custo,v=k.vendas;
  if(v>0){
    const cpa=c/v;
    if(cpa<=meta)return v>=2
      ?['e','🚀 Escalar',`Cada venda saiu por ${us(cpa)}, abaixo da meta de ${us(meta)}. Sobe o orçamento ou a meta do CPA em até 20% por vez e espera uns 3 dias entre um aumento e outro.`]
      :['m','✅ Manter',`Uma venda por ${us(cpa)}, dentro da meta. Espera a segunda antes de escalar: uma venda só pode ser sorte.`];
    if(cpa<=com)return['m','✅ Manter',`Cada venda saiu por ${us(cpa)}: lucra, mas acima da meta de ${us(meta)}. Deixa o lance aprender; se o custo por venda cair abaixo da meta, escala.`];
    if(c>=PAUSA*meta&&cpa>=1.5*com)return['p','⏸ Pausar',`Cada venda saiu por ${us(cpa)}, bem mais que a comissão de ${us(com)}. Dá prejuízo a cada venda.`];
    return['r','⚠ Revisar',`Cada venda saiu por ${us(cpa)}, acima da comissão de ${us(com)}. Baixa o lance em 15 a 20% ou testa outro anúncio antes de pausar.`];
  }
  // ideia 107: com a conversão de quem testou no país, os cliques sem venda dizem antes se é azar
  const cl=+k.cliques||0,deles=R?` Quem testou no país vende 1 a cada ${fmt(R.cada)} cliques.`:'';
  if(R&&cl>=R.pausa&&c<PAUSA*meta)return['p','⏸ Pausar',`${fmt(cl)} cliques e ${us(c)} sem venda.${deles} Com a conversão deles, a chance de ser azar é de uns 5%: o problema está na página, no link ou no clique, não na sorte.`];
  if(c>=PAUSA*meta)return['p','⏸ Pausar',`Gastou ${us(c)} sem venda, ${PAUSA}× a meta de ${us(meta)} ou mais. A chance de ser azar é de uns 5%.`];
  if(R&&cl>=R.rev&&c<REVISA*meta)return['r','⚠ Revisar',`${fmt(cl)} cliques sem venda.${deles} Confere a página, o link de afiliado e os termos de pesquisa; pausa se chegar a ${fmt(R.pausa)} cliques ou ${us(PAUSA*meta)}.`];
  if(c>=REVISA*meta)return['r','⚠ Revisar',`Gastou ${us(c)} sem venda. Confere os termos de pesquisa e baixa o lance; pausa se chegar a ${R?`${fmt(R.pausa)} cliques ou `:''}${us(PAUSA*meta)}.`];
  return['a','⏳ Deixar rodar',`Pouco dado ainda. Pausa se chegar a ${us(PAUSA*meta)}${R?` ou ${fmt(R.pausa)} cliques`:''} sem venda (faltam ${us(PAUSA*meta-c)}${R?` ou ${fmt(Math.max(0,R.pausa-cl))} cliques`:''}).`];
}

// termos de pesquisa que gastaram sem vender e não são de comprador: quem já comprou (login, reembolso…)
// ou busca que nem cita o produto. Saem como negativas de correspondência exata, pra não bloquear demais.
export function negativasDe(termos,n){
  const puro=nomeKw(n),pedacos=puro.split(' ').filter(x=>x.length>=3);
  const fora=t=>pedacos.length&&!pedacos.some(p=>t.includes(p));
  return termos.filter(t=>t.vendas===0&&t.custo>0).map(t=>{
    const it=intencao(t.txt,puro);
    const por=it&&it[0]==='j'?'quem já comprou':fora(t.txt)?'não cita o produto':'';
    return por?{...t,por}:null;
  }).filter(Boolean);
}

// Termos que venderam e ainda não são palavra: o relatório de termos mostra a busca que a pessoa digitou e o tipo
// de correspondência da palavra que disparou. Termo com venda, que não veio de [exata] nem já está na lista de
// palavras, vira sugestão de palavra em [exata] (assim o lance dele fica sob controle e o Google não perde o termo).
// Ordem: dentro da meta primeiro, depois mais vendas. Fonte: searchengineland.com/auditing-optimizing-google-ads-limited-data-461528.
export const ehExata=t=>/\b(exact|exata|exacta|exakt|exacte|esatta)\b/i.test(String(t||''))&&!/close|variant|pr[oó]xim|cercan|nah|proche|simil/i.test(String(t||''));
export function termosQueVenderam(termos,kws,n,com){
  const puro=nomeKw(n),ja=new Set((kws||[]).map(k=>chave(k.txt))),meta=com*CPA_PCT;
  const M=new Map();
  for(const t of termos||[]){if(!(t.vendas>0))continue;const k=chave(t.txt);if(!k||ja.has(k))continue;
    const a=M.get(k)||{txt:k,vendas:0,custo:0,cliques:0,tipos:new Set(),exata:false};
    a.vendas+=t.vendas;a.custo+=t.custo;a.cliques+=t.cliques;if(t.tipo)a.tipos.add(t.tipo);if(ehExata(t.tipo))a.exata=true;M.set(k,a)}
  return[...M.values()].filter(a=>!a.exata).filter(a=>{const it=intencao(a.txt,puro);return!(it&&it[0]==='j')})
    .map(a=>({txt:a.txt,vendas:a.vendas,custo:a.custo,cliques:a.cliques,cpa:a.custo/a.vendas,naMeta:a.custo/a.vendas<=meta,aiMax:[...a.tipos].some(ehAiMax),
      tipo:[...a.tipos][0]||'',citaProduto:!puro||a.txt.includes(puro)}))
    .sort((a,b)=>(b.naMeta-a.naMeta)||(b.vendas-a.vendas)||(a.cpa-b.cpa)).slice(0,20);
}
export function termosH(L,esc,us){
  if(!L.length)return'';
  return`<div class="ptv"><p><b>➕ Termos que venderam e ainda não são palavra</b> <button type="button" class="kbtn" data-cp="${esc(L.map(t=>`[${t.txt}]`).join('\n'))}">copiar ${L.length}</button></p>
   <ul class="negs">${L.map(t=>`<li>[${esc(t.txt)}] <small>${t.vendas} ${t.vendas===1?'venda':'vendas'} · ${us(t.cpa)} por venda${t.naMeta?' · dentro da meta':' · acima da meta'}${t.aiMax?' · veio do AI Max':t.tipo?` · veio de ${esc(t.tipo)}`:''}${t.citaProduto?'':' · não cita o produto: começa com lance mais baixo'}</small></li>`).join('')}</ul>
   <p class="cnote">Sobe em [exata] no mesmo grupo: o termo vira palavra, com lance e relatório próprios, e não depende mais da correspondência ampla ou do AI Max achar ele de novo. O que está acima da meta entra com lance menor.</p></div>`;
}

// AI Max para Pesquisa: recurso opcional do Google que expande a campanha pra buscas largas (correspondência
// ampla e sem palavra-chave). No relatório de termos de pesquisa, o termo que veio dele tem o tipo de
// correspondência "AI Max" (ajuda do Google Ads, answer/15910187). -> {n, custo, vendas, cliques} dos termos dele
export const ehAiMax=t=>/\bai\s*max\b/i.test(String(t||''));
export function aiMax(termos){
  return termos.filter(t=>ehAiMax(t.tipo)).reduce((a,t)=>({n:a.n+1,custo:a.custo+t.custo,vendas:a.vendas+t.vendas,cliques:a.cliques+t.cliques}),{n:0,custo:0,vendas:0,cliques:0});
}

// Índice de qualidade (ajuda do Google Ads, answer/6167118): nota de 1 a 10 por palavra, feita de 3 partes,
// cada uma "abaixo da média", "na média" ou "acima da média". -> palavras que pedem conserto, com o que fazer.
const DICA_QS={
  rel:'Relevância do anúncio abaixo da média: põe essa palavra, do jeito que a pessoa busca, em 2 ou 3 títulos e numa descrição. Se o grupo tem palavras de assuntos diferentes, separa essa num grupo só dela.',
  ctr:'CTR esperada abaixo da média: os anúncios parecem pouco clicáveis pra essa busca. Abre com o nome do produto + Review num título e usa outro com preço, reembolso ou prós e contras.',
  pag:'Experiência na página abaixo da média: a página precisa falar dessa busca logo no topo, abrir rápido no celular e ter política, contato e aviso de afiliado. Confere ela no radar do ZenSpy.',
  qs:'Nota baixa sem as 3 partes no relatório: liga as colunas CTR esperada, Relevância do anúncio e Experiência na página de destino pra saber qual delas puxa pra baixo.',
};
export function qualidade(kws){
  const com=kws.filter(k=>k.qs||k.ctr||k.rel||k.pag);
  const ruins=com.map(k=>{
    const d=['rel','ctr','pag'].filter(f=>k[f]===1).map(f=>DICA_QS[f]);
    if(!d.length&&k.qs&&k.qs<=5&&!k.ctr&&!k.rel&&!k.pag)d.push(DICA_QS.qs);
    return d.length?{...k,dicas:d}:null;
  }).filter(Boolean);
  const notas=com.filter(k=>k.qs).map(k=>k.qs);
  return{n:com.length,ruins,min:notas.length?Math.min(...notas):0};
}

/* ---------- próximos parecidos ---------- */
export function proximos(n,max=3){
  const k=nichoDe(n,S.meta[n]||{});
  const fora=x=>{const t=S.testes&&S.testes[x];return t&&(t.st==='pausado'||t.st==='descartado'||t.st==='testando'||t.st==='escalando')};
  return Object.keys(S.products).filter(x=>x!==n&&nichoDe(x,S.meta[x]||{})===k&&!fora(x)).map(x=>{
    const m=S.meta[x]||{},s=stats(S.products[x]),v=veredito(s),N=notaDe(x);
    return{x,v,N,ok:(v[0]==='g'||v[0]==='y')&&!m.nome_confuso&&!proibeGoogle(m)};
  }).filter(c=>c.ok&&c.N).sort((a,b)=>b.N.tot-a.N.tot).slice(0,max);
}

/* ---------- tela ---------- */
const K='zs_piloto';
let P=null;const dados=()=>{if(!P){P=load(K,{});if(!P||typeof P!=='object'||Array.isArray(P))P={}}return P};
const passos=n=>{const v=dados()[n];return Array.isArray(v&&v.p)?v.p:[]};
// o painel (js/contaauto.js) lê a comissão e guarda a ordem do dia pelo mesmo objeto, pra um não apagar o do outro
export const dadosPiloto=n=>dados()[n]||{};
export function guardarOrdem(n,O){const D=dados();D[n]={...(D[n]||{p:[]}),ordem:O};save(K,D)}
let tr=null;   // treino em andamento (só na memória)
const treinoBox=()=>treinoH(tr,{esc,us,fmt,dec:decidir,melhor:+load('zs_treino',0)||0});
let ult=null;   // último resultado lido: {n, kw, termo}
let concTentou=false;   // anunciantes do radar pedidos uma vez pro Insights do leilão

function css(){
  if(document.getElementById('pilcss'))return;
  const s=document.createElement('style');s.id='pilcss';
  s.textContent=LEV_CSS+VS_CSS+RECADO_CSS+NEG_CSS+PVOO_CSS+NGR_CSS+PQS_CSS+FRC_CSS+OUT_CSS+LCONTA_CSS+DEM_CSS+FUN_CSS+AUT_CSS+'.pil ol.pps{list-style:none;padding:0;margin:10px 0 0;display:grid;gap:10px}.pil .pps>li{border:1px solid var(--line,#333);border-radius:12px;padding:10px 12px}'
    +'.pil .pps>li.ok{border-color:var(--teal)}.pil .pph{display:flex;align-items:center;gap:8px;font-weight:600}.pil .pph input{width:18px;height:18px;accent-color:var(--teal)}'
    +'.pil .pps p{margin:6px 0 0;font-size:14px;line-height:1.45}.pil .prog{font-size:12px;opacity:.8}'
    +'.pil .pmud{border:1px solid var(--line,#333);border-radius:12px;padding:8px 12px;margin:10px 0}.pil .pmud summary{cursor:pointer;font-weight:700}.pil .pmudl{margin:8px 0;padding-left:18px;display:grid;gap:6px;font-size:14px}.pil .pmudl small{display:block;opacity:.85}.pil .pmudx{margin-top:4px;font-size:12px;padding:2px 8px}.pil .pmudk{display:flex;flex-wrap:wrap;gap:6px 14px;margin:8px 0;font-size:14px}.pil .pmudf input[type=date]{font:inherit;min-height:36px;margin-left:6px}.pil .pmudj{color:#ffb347}.pil .pmudw{margin-top:-4px}'
    +'.pil .ptv{border-left:3px solid var(--teal);padding:2px 0 2px 10px;margin:10px 0}'
    +'.pil .pnv{border:1px solid var(--line,#333);border-radius:12px;padding:10px 12px;margin:10px 0}.pil .pnv ol{margin:6px 0 0;padding-left:20px;display:grid;gap:6px;font-size:14px;line-height:1.45}.pil .pnv li.olha{color:var(--amber,#f5b942)}.pil .pnv li.ok{opacity:.75}.pil .pnv li span{display:inline-block;width:1.3em}'
    +'.pil table.pdec{width:100%;border-collapse:collapse;font-size:13px;margin:8px 0}.pil .pdec td,.pil .pdec th{padding:6px 4px;border-bottom:1px solid var(--line,#333);text-align:left;vertical-align:top}'
    +'.pil .pseg{margin:12px 0;padding:10px 12px;border:1px solid var(--line,#333);border-radius:10px}.pil .pseg-t{margin:10px 0 0;font-weight:600;font-size:13px;opacity:.85}.pil .pseg-c{margin:4px 0 0;padding-left:18px;font-size:13px}.pil .pseg-c li{margin:4px 0}'
    +'.pil .pdec th{font-weight:600;font-size:12px;opacity:.8}.pil .pdec td.n{text-align:right;white-space:nowrap}.pil .pdec small{display:block;opacity:.75;margin-top:2px}'
    +'.pil .dz{display:inline-block;padding:2px 8px;border-radius:999px;font-size:12px;font-weight:600;white-space:nowrap}'
    +'.pil .dz.e{background:rgba(0,229,200,.18);color:var(--teal)}.pil .dz.m{background:rgba(120,200,120,.18)}.pil .dz.r{background:rgba(255,179,71,.2);color:#ffb347}.pil .dz.p{background:rgba(255,110,110,.2);color:#ff8a8a}.pil .dz.a{background:rgba(127,127,127,.18)}'
    +'html[data-tema=claro] .pil .dz.e{color:#0b7d72}html[data-tema=claro] .pil .dz.r{color:#8a4b00}html[data-tema=claro] .pil .dz.p{color:#b00020}'
    +'.pil .pres{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin:8px 0}.pil .pres div{border-radius:10px;padding:8px 10px;background:rgba(127,127,127,.1)}.pil .pres b{display:block;font-size:17px}.pil .pres span{font-size:12px;opacity:.8}'
    +'.pil ul.pnext{list-style:none;padding:0;margin:6px 0 0;display:grid;gap:6px}.pil .pnext button{display:flex;align-items:center;gap:8px;width:100%;text-align:left;font:inherit;color:inherit;background:rgba(127,127,127,.08);border:1px solid var(--line,#333);border-radius:10px;padding:6px 8px;cursor:pointer}'
    +'.pil .pnext .an{flex:1;min-width:0}.pil .pnext small{display:block;opacity:.75}'
    +'.pil .comu{border:1px solid var(--line,#333);border-radius:12px;padding:8px 12px;margin:10px 0 0}.pil .comu p{margin:4px 0}.pil .comu small{opacity:.75;font-weight:400}'
    +'.pil .ccomp{border-style:dashed}.pil .cacc{display:flex;gap:8px;align-items:flex-start;font-size:14px;margin:6px 0}.pil .cacc input{width:18px;height:18px;flex:none;accent-color:var(--teal)}'
    +'.pil .comu select{font:inherit}'
    +'.pil .gordem{border:2px solid var(--teal);border-radius:14px;padding:10px 14px;margin:8px 0 12px;background:rgba(0,229,200,.06)}.pil .gordem.p{border-color:#ff8a8a;background:rgba(255,110,110,.07)}.pil .gordem.r{border-color:#ffb347;background:rgba(255,179,71,.07)}.pil .gordem.a{border-color:var(--line,#555);background:rgba(127,127,127,.06)}'
    +'.pil .gordem p{margin:6px 0}.pil .gtit small{display:block;font-size:12px;opacity:.8}.pil .gtit b{font-size:17px;line-height:1.3}'
    +'.pil .gtrava{position:relative;margin:8px 0;height:22px;border-radius:999px;background:rgba(127,127,127,.15);overflow:hidden;font-size:12px}.pil .gtrava span{position:relative;z-index:1;padding:0 10px;line-height:22px}.pil .gtrava i{position:absolute;left:0;top:0;bottom:0;background:rgba(0,229,200,.35)}.pil .gtrava i.r{background:rgba(255,179,71,.45)}.pil .gtrava i.p{background:rgba(255,110,110,.5)}'
    +'.pil .gesc{font-size:13px}.pil .gesc span{display:inline-block;padding:1px 7px;border-radius:999px;background:rgba(127,127,127,.15);margin-right:2px}.pil .gesc span.ok{background:rgba(0,229,200,.22)}.pil .gesc small{opacity:.75}'
    +'.pil .gteto.ok{color:var(--teal)}.pil .gteto.r{color:#ffb347}.pil .gteto.p{color:#ff8a8a}'
    +'.pil .glance.e{color:var(--teal)}.pil .glance.r{color:#ffb347}.pil .glance.p{color:#ff8a8a}'
    +'.pil select{font:inherit}'
    +'.pil .ptreino{border:1px solid var(--line,#333);border-radius:12px;padding:8px 12px;margin:10px 0}.pil .ptreino summary{cursor:pointer}.pil .trops{display:flex;flex-wrap:wrap;gap:6px}.pil .trop.ok{border-color:var(--teal);background:rgba(0,229,200,.18)}.pil .trop.er{border-color:#ff8a8a;background:rgba(255,110,110,.15)}.pil .trres.ok b:first-child{color:var(--teal)}.pil .trres.er b:first-child{color:#ff8a8a}'
    +'.pil .ptrinta{border:1px solid var(--line,#333);border-radius:12px;padding:8px 12px;margin:10px 0}.pil .ptrinta summary{cursor:pointer}.pil .ptl{margin:8px 0;padding-left:20px;display:grid;gap:6px;font-size:14px;line-height:1.45}.pil .ptl>li{opacity:.7}.pil .ptl>li.ag{opacity:1}.pil .ptl>li.ok{opacity:.55}.pil .ptl ul{margin:4px 0;padding-left:18px}.pil .ptl small{opacity:.8}.pil .ptav{color:var(--amber,#f5b942)}.pil .ptrinta input[type=date]{font:inherit;min-height:36px}'
    +'.pil .gauto{border:1px dashed var(--line,#444);border-radius:12px;padding:8px 12px;margin:8px 0}.pil .gauto summary{cursor:pointer;font-weight:600}.pil .gauto ol{margin:6px 0;padding-left:20px;font-size:14px;line-height:1.5}';
  document.head.appendChild(s);
}

export function renderPiloto(n){
  const box=$('dPiloto');if(!box)return;
  css();
  const m=S.meta[n]||{},com=Math.round(+(dados()[n]||{}).com||+m.payout||0),meta=com?Math.round(com*CPA_PCT):0,pp=passos(n),feitos=pp.filter(Boolean).length;
  const v=(S.pgLink&&S.pgLink[n])||{},url=(S.kitUrl&&S.kitUrl[n])||'';
  const g=dados()[n]||{},trava=+g.trava||0,cc=ALVOS.includes(g.cc)?g.cc:paisDaCampanha(n);
  const orc=+S.orc||10,dias=meta?Math.max(1,Math.ceil(PAUSA*meta/orc)):0;
  const ch=(i,t)=>`<label class="pph"><input type="checkbox" data-pp="${i}" ${pp[i]?'checked':''}> ${t}</label>`;
  box.innerHTML=`<div class="kbox pil"><h4>🧭 Piloto do teste <span class="prog">${feitos}/4 passos</span></h4>
   <p>O caminho inteiro desse produto: monta tudo de uma vez, liga a ponte, roda e, com o relatório do Google Ads, o ZenSpy diz o que fazer com cada palavra. Fica salvo neste navegador em que passo você está.</p>
   ${blocoResultado(n)}
   ${trintaH(faseDe({ini:g.ini,hoje:hojeIso(),p:pp,ordem:g.ordem}),g.ini,esc,hojeIso())}
   <details class="ptreino"${tr?' open':''}><summary><b>🎓 Treino antes de gastar</b>: decide 8 dias fictícios</summary><div id="pTreino" aria-live="polite">${treinoBox()}</div></details>
   <ol class="pps">
    <li class="${pp[0]?'ok':''}">${ch(0,'1. Montar tudo de uma vez')}
     <p>Cola o teu link de afiliado e o endereço onde a página vai ficar. Sai a página de review (com o script da ponte já dentro) e a campanha pro Google Ads Editor apontando pra ela, com sitelinks e frases de destaque.</p>
     <div class="convg"><label>Link de afiliado<input id="pLink" type="url" inputmode="url" placeholder="https://..." autocomplete="off" spellcheck="false" value="${esc(v.link||'')}"></label>
     <label>Endereço da página de review<input id="pUrl" type="url" inputmode="url" placeholder="https://teusite.com/review" autocomplete="off" spellcheck="false" value="${esc(url)}"></label></div>
     <div id="pLinkLk" aria-live="polite">${linkH(checarLink(v.link,{meta:m,nick:S.cbNick}),esc)}</div>
     <p class="kcsv"><button type="button" class="kbtn" id="pPack">📦 baixar página + campanha</button></p>
     <p class="cnote">O navegador pode perguntar se deixa baixar 2 arquivos: deixa. Preenche o que está em amarelo na página e sobe ela nesse endereço antes de publicar a campanha.</p></li>
    <li class="${pp[1]?'ok':''}">${ch(1,'2. Ligar a ponte de conversões')}
     <p>No Google Ads, em <b>Metas → Conversões → Nova ação → Importar → cliques</b>, cria a ação "Venda afiliado". Confere em <b>Administrador → Configurações da conta</b> que a <b>Marcação automática</b> está ligada: sem ela o Google não manda o gclid e nenhuma venda volta. O script da página já guarda o gclid no teu link. Se usa modelo de acompanhamento ou redirecionador, põe o rastreio no <b>Sufixo do URL final</b>: redirecionador no meio costuma perder o gclid. Quando sair venda, sobe o relatório da rede na <b>Ponte de conversões</b>, lá no kit: é isso que faz a coluna Conversões aparecer palavra por palavra.</p>
     <p class="kcsv"><button type="button" class="kbtn" id="pTstP">🧪 testar a ponte antes de gastar</button></p><div id="pTstR" aria-live="polite"></div></li>
    <li class="${pp[2]?'ok':''}">${ch(2,'3. Rodar com a régua de pausa')}
     <p>${com?`Meta do CPA: <b>US$ ${fmt(meta)}</b> (60% da comissão de US$ ${fmt(com)}). Sem venda, revisa com US$ ${fmt(REVISA*meta)} gastos e <b>pausa com US$ ${fmt(PAUSA*meta)}</b>. Com US$ ${fmt(orc)} por dia, isso dá uns ${dias} ${dias===1?'dia':'dias'} de teste.${(R=>R?` Pelo resultado de quem testou em ${esc(cname(cc))} (1 venda a cada ${fmt(R.cada)} cliques), pausa também com <b>${fmt(R.pausa)} cliques sem venda</b>, se chegar antes.`:'')(pausaReal(n,cc))}`:'Confere a comissão na plataforma e põe no passo 4: a régua sai dela (meta de 60% da comissão, pausa com 3 metas sem venda).'}</p>
     <div class="convg"><label>Trava de prejuízo: quanto você aceita perder nesse produto (US$)<input id="pTrava" type="number" inputmode="decimal" min="0" step="1" placeholder="${meta?`a régua sugere ${fmt(PAUSA*meta)}`:'ex.: 100'}" value="${trava||''}"></label>
     <label>País da campanha<select id="pCc">${ALVOS.map(c=>`<option value="${c}" ${c===cc?'selected':''}>${esc(cname(c))}</option>`).join('')}</select></label></div>
     <div class="convg"><label>Lance da campanha agora<select id="pLance">${LANCES.map(([v,t])=>`<option value="${v}" ${v===((g.lance||{}).t||'')?'selected':''}>${esc(t)}</option>`).join('')}</select></label>
     <label>Meta do CPA desejado, se tiver (US$)<input id="pAlvo" type="number" inputmode="decimal" min="0" step="1" placeholder="${meta?`a meta de 60% é ${fmt(meta)}`:'ex.: 40'}" value="${+(g.lance||{}).m||''}"></label></div>
     <p class="cnote">Com a trava, a ordem do dia manda parar antes do prejuízo passar desse valor. Com o lance marcado, ela diz quando trocar pro CPA desejado e com que meta. Fica salvo só neste navegador.</p>
     <p>Deixa o <b>AI Max para Pesquisa</b> desligado nessa campanha. Ele é opcional, mas o Google costuma sugerir ligar: abre a campanha pra buscas largas e gasta fora de quem procura o produto pelo nome. Desliga também os <b>recursos criados automaticamente</b>, na campanha e no nível da conta, pra rodar só os textos que você escreveu: ligados, o Google tira frases e fotos da página e monta anúncio que pode ser reprovado. E desliga as <b>recomendações aplicadas automaticamente</b>, senão o Google pode pôr palavra em ampla, ligar parceiros ou trocar o lance no meio do teste: ${esc(ONDE_DESLIGA)}</p>
     <p class="kcsv"><label class="kbtn convf">🛫 conferir a campanha antes de ligar (.csv do Editor)<input type="file" id="pVoo" accept=".csv,.tsv,.txt,text/csv,text/plain"></label> <button type="button" class="kbtn" id="pVooEx">ver um exemplo</button></p>
     <p class="cnote">No Google Ads Editor, escolhe a campanha e vai em <b>Conta → Exportar → Exportar campanhas selecionadas</b>. O ZenSpy confere rede, orçamento, país, palavras, negativas, anúncio e lance antes do primeiro clique pago.</p>
     <div id="pVooR" aria-live="polite"></div></li>
    <li class="${pp[3]?'ok':''}">${ch(3,'4. Ler o resultado e decidir')}
     <p>No Google Ads, abre <b>Palavras-chave</b>, escolhe o período do teste, liga <b>Segmento → Tempo → Dia</b> e baixa em <b>⬇ → .csv</b>. O ZenSpy te dá uma ordem só pro dia, com a conta da comissão feita. Se quiser as negativas, baixa também <b>Termos de pesquisa</b>. Pra saber se corta parceiros de pesquisa, aparelho ou local, baixa <b>Campanhas</b> com <b>Segmento → Rede (com parceiros de pesquisa)</b> ou <b>Segmento → Dispositivo</b>, e a tela <b>Locais → Onde estavam as pessoas</b>. Pra ver se algum horário ou dia só gasta, baixa Campanhas com <b>Segmento → Tempo → Hora do dia</b> ou <b>Dia da semana</b>: o ZenSpy já converte pro fuso do país. Com medo de clique inválido? Baixa Campanhas com a coluna <b>Cliques inválidos</b>. Pra achar robô e clique repetido, baixa também o <b>log de acesso</b> do teu site no painel da hospedagem (o arquivo .log, ou o texto colado num .txt): o ZenSpy acha os IPs que clicaram no anúncio 3 vezes ou se dizem robô e monta a lista pra <b>Exclusões de IP</b>, sem mudar a página pra ninguém. Pra ver se o anúncio fala o que a pessoa buscou, baixa a tela <b>Anúncios</b>. Pra saber qual título trocar, abre o anúncio em <b>Ver detalhes do recurso</b> e baixa também. Pra saber se alguma negativa tua bloqueia palavra boa, baixa a tela <b>Palavras-chave negativas</b> (ou a lista de negativas). Antes de subir o orçamento, baixa Campanhas com <b>Parcela de impressões de pesquisa</b> e as duas de <b>parcela perdida</b> (orçamento e classificação): o ZenSpy diz se escala pela verba ou pelo lance. Pra saber quanto a venda demora pra chegar, baixa Campanhas com <b>Segmento → Conversões → Dias até a conversão</b>: o ZenSpy diz quantos dias esperar antes de julgar. Pra ver quem divide o leilão contigo, baixa também <b>Insights do leilão</b> (Campanhas → Insights do leilão): o ZenSpy cruza cada site com o radar. Pra ver em que degrau a venda escapa (tua página, página do produtor ou checkout), traz o relatório de tráfego da rede: na ClickBank, <b>Reporting → Analytics → Traffic</b>, com Hops, Initial Impressions e Initial Sales do mesmo período (se não tiver botão de baixar, copia a tabela numa planilha e salva em .csv). Pra saber quanto volta em reembolso de verdade, traz também a aba <b>Earnings</b> (Refund Debits e Chargeback Debits). Escolhe todos aqui de uma vez.</p>
     <div class="convg"><label>Comissão por venda (US$)<input id="pCom" type="number" inputmode="decimal" min="0" step="1" value="${com||''}"></label>
     <label>Cotação, se a conta não for em dólar<input id="pCot" type="number" inputmode="decimal" min="0" step="0.01" placeholder="ex.: 5,40 (R$ por US$)" value="${+load('zs_cot',0)||''}"></label>
     <label>Reembolso esperado (%) <small>(opcional, desse produto)</small><input id="pReemb" type="number" inputmode="decimal" min="0" max="90" step="0.5" placeholder="o painel da rede mostra a tua taxa" value="${+g.reemb||''}"></label>
     <label>Taxas e câmbio (%) <small>(opcional: IOF, spread, saque)</small><input id="pTaxa" type="number" inputmode="decimal" min="0" max="90" step="0.5" placeholder="ex.: quanto some entre a rede e a tua conta" value="${+load('zs_taxa',0)||''}"></label>
     <label>Checkouts até agora (opcional, da rede ou do FlowSpy)<input id="pChk" type="number" inputmode="numeric" min="0" step="1" placeholder="quantos chegaram no carrinho" value="${+g.chk||''}"></label></div>
     <p class="kcsv"><label class="kbtn convf">escolher relatório(s) (.csv)<input type="file" id="pArq" multiple accept=".csv,.tsv,.txt,.log,text/csv,text/plain"></label> <button type="button" class="kbtn" id="pEx">ver um exemplo</button> <button type="button" class="kbtn" id="pExNv">exemplo sem venda</button> <button type="button" class="kbtn" id="pExCa">exemplo que caiu</button></p>
     ${autoLigado()||S.demo?`<details class="gauto"><summary>📡 Sem subir relatório: a conta lida todo dia</summary>
      <p>Um script que você cola uma vez na tua conta do Google Ads manda, todo dia, os números dos últimos 14 dias pro ZenSpy, e a ordem do dia de cada produto aparece sozinha no painel. Ele só lê a conta: não pausa, não muda lance, não cria nada.</p>
      <ol><li>Toca em <b>gerar e copiar o meu script</b> (ele já vem com a tua chave).</li>
      <li>No Google Ads: <b>Ferramentas → Ações em massa → Scripts → +</b>, apaga o que vier, cola e toca em <b>Autorizar</b>.</li>
      <li>Toca em <b>Executar</b> uma vez e põe a <b>Frequência</b> em <b>Diariamente</b>.</li></ol>
      <p class="kcsv"><button type="button" class="kbtn" id="pGera">🔑 gerar e copiar o meu script</button> <button type="button" class="kbtn" id="pAuto">📡 usar os números da conta aqui</button></p>
      <p class="cnote">A chave é a senha do script: não manda pra ninguém. Pra parar, pausa o script ou apaga a chave no botão 🤖 IA.</p></details>`:''}
     <div id="pRes" aria-live="polite"></div>
     <p class="cnote">Os relatórios não saem do teu navegador. A conta usa a comissão que você pôs: o upsell só entra se você puser a média que a rede pagou (o relatório de tráfego da rede mostra), e o reembolso entra pelo campo dele. A régua é ponto de partida, não garantia: o Google precisa de alguns dias e vendas pra aprender.</p></li>
   </ol></div>`;
  if(ult&&ult.n===n)mostrar(n);
  if(!S.demo&&S.sb)carregarComunidade();
}

const comAtual=()=>{const x=parseFloat(String(($('pCom')||{}).value||'').replace(',','.'));return Number.isFinite(x)&&x>0?x:0};
const cotAtual=()=>{const x=parseFloat(String(($('pCot')||{}).value||'').replace(',','.'));return Number.isFinite(x)&&x>0?x:0};

const ROTQ=['','abaixo','na média','acima'];
// Campanha picada: as palavras do produto espalhadas em várias campanhas (ou a mesma palavra em mais de uma)
// dividem as vendas que o lance automático usa pra aprender e fazem a conta competir com ela mesma.
// Só conta campanha com palavra que cita o produto, porque o relatório pode trazer outros produtos da conta.
// Fonte: searchengineland.com/ppc-mistakes-hiding-ad-accounts-459538 (oversegmenting fragments conversion data).
export function picada(linhas,n){
  const puro=nomeKw(n),pd=puro.split(' ').filter(x=>x.length>=3);if(!pd.length)return null;
  const C=new Map(),K=new Map();
  for(const r of linhas||[]){if(!r.camp)continue;const t=chave(r.txt);if(!pd.some(p=>t.includes(p)))continue;
    const c=C.get(r.camp)||{vendas:0,custo:0};c.vendas+=r.vendas;c.custo+=r.custo;C.set(r.camp,c);
    const k=K.get(t)||new Set();k.add(r.camp);K.set(t,k)}
  const vendas=[...C.values()].reduce((a,c)=>a+c.vendas,0);
  const dup=[...K.entries()].filter(([,s])=>s.size>1).map(([t,s])=>({txt:t,n:s.size}));
  const muitas=C.size>=3&&vendas<30;
  return muitas||dup.length?{camps:C.size,vendas,dup,muitas}:null;
}
export function picadaH(P,esc){
  if(!P)return'';
  const a=P.muitas?`As palavras do produto estão em <b>${P.camps} campanhas</b>, com ${P.vendas} ${P.vendas===1?'venda':'vendas'} no total. O lance automático aprende com as vendas de cada campanha: com tão poucas, junta tudo numa campanha só antes de escalar.`:'';
  const b=P.dup.length?`A mesma palavra está em mais de uma campanha: ${P.dup.slice(0,5).map(d=>`"${esc(d.txt)}" (${d.n})`).join(', ')}${P.dup.length>5?` e mais ${P.dup.length-5}`:''}. Elas disputam a mesma busca entre si: deixa cada palavra em uma campanha só.`:'';
  return`<div class="pnv"><b>🧩 Campanha picada</b>${a?`<p>${a}</p>`:''}${b?`<p>${b}</p>`:''}<p class="cnote">Junta mudando uma coisa por vez: pausa a campanha menor e põe as palavras dela na maior.</p></div>`;
}
function blocoQs(kws,rel){
  if(!kws.length||!rel)return'';
  if(!rel.temQs)return'<p class="cnote">📈 Liga as colunas Índice de qualidade, CTR esperada, Relevância do anúncio e Experiência na página de destino antes de baixar o relatório de palavras: o ZenSpy diz o que melhorar em cada palavra.</p>';
  const Q=qualidade(kws);
  if(!Q.n)return'<p class="cnote">📈 O Google ainda não deu Índice de qualidade pra essas palavras (aparece "--" até ter buscas suficientes).</p>';
  if(!Q.ruins.length)return`<p class="cnote">📈 <b>Índice de qualidade sem alerta</b>: ${fmt(Q.n)} ${Q.n===1?'palavra tem':'palavras têm'} nota, nenhuma parte abaixo da média${Q.min?` e a menor nota é ${Q.min}/10`:''}.</p>`;
  const it=Q.ruins.slice(0,8).map(k=>`<li><b>${esc(k.txt)}</b>${k.qs?` <small>nota ${k.qs}/10</small>`:''}<small>${['ctr','rel','pag'].filter(f=>k[f]).map(f=>`${{ctr:'CTR esperada',rel:'relevância',pag:'página'}[f]} ${ROTQ[k[f]]}`).join(' · ')}</small><ul>${k.dicas.map(d=>`<li>${esc(d)}</li>`).join('')}</ul></li>`).join('');
  return`<div class="pqs"><p><b>📈 Índice de qualidade: ${fmt(Q.ruins.length)} ${Q.ruins.length===1?'palavra pede':'palavras pedem'} ajuste</b></p><ul>${it}</ul>${Q.ruins.length>8?`<p class="cnote">Mostrando as 8 que mais gastaram de ${fmt(Q.ruins.length)}.</p>`:''}<p class="cnote">Nota mais alta costuma baixar o custo por clique. É o Google que calcula, e ela muda com o tempo: confere de novo depois de uns dias.</p></div>`;
}

// Lucro real: a comissão que sobra depois do reembolso esperado e das taxas (câmbio, IOF, saque da rede).
// Tudo no Piloto (régua, ordem do dia, lucro) passa a usar essa comissão, porque é ela que paga o clique.
const pct=v=>{const x=parseFloat(String(v??'').replace(',','.'));return Number.isFinite(x)&&x>0?Math.min(90,x):0};
export function comReal(com,reemb=0,taxa=0){return com>0?com*(1-pct(reemb)/100)*(1-pct(taxa)/100):0}
export function comRealTxt(com,reemb,taxa){
  const r=pct(reemb),t=pct(taxa);if(!(com>0)||(!r&&!t))return'';
  const p=[r&&`${String(r).replace('.',',')}% de reembolso`,t&&`${String(t).replace('.',',')}% de taxas e câmbio`].filter(Boolean).join(' e ');
  return`Comissão real: ${us(comReal(com,r,t))} por venda (US$ ${fmt(com)} menos ${p}). A régua, a ordem do dia e o lucro usam esse valor.`;
}
// lance da campanha: o que o assinante marcou no passo 3; sem marcar, o que veio no relatório (coluna de estratégia)
function lanceDe(gd,u){
  const l=gd.lance||{};const t=l.t||(u&&((u.kw||{}).lance||(u.termo||{}).lance))||(u&&u.ex?'cliques':'');
  return{tipo:t,alvo:+l.m||0};
}
function mostrar(n){
  const out=$('pRes');if(!out||!ult)return;
  const IPS=ult.log?ipsH(leituraLog(ult.log),esc):'';
  const LEI=ult.lei?leilaoH(cruzar(ult.lei,{dom:S.dom,n}),{esc,fmt,cname}):'';
  const DEMs=ult.dem?leituraDemora(ult.dem):null;
  const crF=convRede(S.meta[n]),redeF=crF&&crF.carrinho?crF.pct:null;
  const GAN=ult.gan?reembH(reembRede(ult.gan),{atual:+(dados()[n]||{}).reemb||0,fmt}):'';
  const FUN0=(ult.fun?funilH(leituraFunil(ult.fun,{redePct:redeF,com:comAtual()}),{esc,fmt}):'')+GAN;
  if(ult.lei&&!S.dom&&!concTentou){concTentou=true;carregarConc().then(()=>{if(S.aberto===n&&ult&&ult.lei)mostrar(n)})}
  if((IPS||DEMs||FUN0)&&!ult.kw&&!ult.termo&&!(ult.seg||[]).length&&!ult.par&&!ult.ads&&!ult.neg){out.innerHTML=FUN0+demoraH(DEMs,{esc,fmt})+IPS+LEI+'<p class="cnote">Pra ordem do dia e a decisão por palavra, escolhe também o relatório de Palavras-chave.</p>';return}
  const com0=comAtual(),gdR=dados()[n]||{},reemb=+gdR.reemb||0,taxa=+load('zs_taxa',0)||0,com=comReal(com0,reemb,taxa),comTxt=comRealTxt(com0,reemb,taxa);
  if(!com){out.innerHTML='<p>Põe a comissão por venda (US$) pra ver a decisão.</p>';return}
  const base=ult.kw||ult.termo||(ult.seg||[])[0]||ult.par||{},moeda=base.moeda;
  const cot=moeda&&moeda!=='USD'?cotAtual():1;
  if(!cot){out.innerHTML=`<p>O relatório está em ${esc(moeda)}. Põe a cotação (quantos ${esc(moeda)} vale 1 dólar) pra comparar com a comissão.</p>`;return}
  const kws=ult.kw?juntar(ult.kw.linhas,cot):[],ter=ult.termo?juntar(ult.termo.linhas,cot):[];
  const gd0=dados()[n]||{},SG=lerSegmentos(ult.seg,{com,cot,cc:ALVOS.includes(gd0.cc)?gd0.cc:paisDaCampanha(n),decidir,meta:com*CPA_PCT,us,tzConta:fusoAqui()});
  if(!ult.kw&&!ult.termo){out.innerHTML=ult.neg&&!SG.length&&!ult.ads&&!ult.par&&!LEI&&!DEMs&&!FUN0?'<p>Recebi as negativas. Escolhe junto o relatório de Palavras-chave e o de Termos de pesquisa pra eu conferir se alguma bloqueia palavra tua ou termo que vendeu.</p>':SG.length||ult.ads||ult.par||IPS||LEI||DEMs||FUN0?FUN0+demoraH(DEMs,{esc,fmt})+parcelaH(leituraParcela(ult.par),esc)+LEI+segH(SG,esc,us,fmt)+IPS+(ult.ads?'<p class="cnote">Pra conferir se os títulos do anúncio falam das palavras que mais gastam, escolhe junto o relatório de Palavras-chave.</p>':'')+'<p class="cnote">Pra ordem do dia e a decisão por palavra, escolhe também o relatório de Palavras-chave.</p>':'<p>Escolhe o relatório de Palavras-chave.</p>';return}
  const lista=kws.length?kws:ter;
  const tot=lista.reduce((a,k)=>({custo:a.custo+k.custo,vendas:a.vendas+k.vendas,cliques:a.cliques+k.cliques,impr:a.impr+(k.impr||0)}),{custo:0,vendas:0,cliques:0,impr:0});
  const lucro=tot.vendas*com-tot.custo,dg=decidir(tot,com,pausaReal(n,(g0=>ALVOS.includes(g0.cc)?g0.cc:paisDaCampanha(n))(dados()[n]||{})));
  ult.tot=tot;
  const semConv=!base.temConv||tot.vendas===0;
  const linhas=lista.slice(0,60).map(k=>{const d=decidir(k,com);return`<tr><td>${esc(k.txt)}${k.tipo?`<small>${ehAiMax(k.tipo)?'🤖 AI Max (expansão do Google)':esc(k.tipo)}</small>`:''}</td><td class="n">${fmt(k.cliques)}</td><td class="n">${us(k.custo)}</td><td class="n">${fmt(k.vendas)}</td><td><span class="dz ${d[0]}">${d[1]}</span><small>${esc(d[2])}</small></td></tr>`}).join('');
  const grupo=c=>lista.filter(k=>decidir(k,com)[0]===c).map(k=>k.txt);
  const pausar=grupo('p'),escalar=grupo('e');
  const neg=ter.length?negativasDe(ter,n):[];
  const am=aiMax(ter);
  const amB=am.n?`<p class="cnote">🤖 <b>${fmt(am.n)} ${am.n===1?'termo veio':'termos vieram'} do AI Max</b>, a expansão automática do Google: ${fmt(am.cliques)} ${am.cliques===1?'clique':'cliques'}, ${us(am.custo)} gastos e ${fmt(am.vendas)} ${am.vendas===1?'venda':'vendas'}. ${am.vendas&&am.custo/am.vendas<=com*CPA_PCT?'Ele vendeu dentro da meta: dá pra manter e negativar só os termos que gastaram sem venda.':'Pra fundo de funil com o nome do produto, desliga o AI Max nas configurações da campanha e deixa só as tuas palavras.'}</p>`:'';
  const prox=proximos(n);
  const stAlvo=dg[0]==='e'?['escalando','🚀 Escalando']:dg[0]==='p'?['pausado','⏸ Pausei']:null;
  const stAgora=S.testes&&S.testes[n]&&S.testes[n].st;
  const gd=dados()[n]||{},ccC=ALVOS.includes(gd.cc)?gd.cc:paisDaCampanha(n);
  const cr=convRede(S.meta[n]),chk=ult.fun&&!+gd.chk?Math.round(ult.fun.chk):ult.ex?Math.max(+gd.chk||0,Math.round(tot.vendas*9)):(+gd.chk||0);
  const O=ordemDoDia({n,lista,neg,tot,com,dec:k=>decidir(k,com),trava:+gd.trava||0,dias:porDia((ult.kw||ult.termo).linhas,cot),cc:ccC,prox:prox.map(p=>p.x),chk,redePct:cr&&cr.carrinho?cr.pct:null,lance:lanceDe(gd,ult),conta:ult.ex?null:contaDoProduto(n)});
  if(!ult.ex)guardarOrdem(n,{t:O.t,c:O.c,em:new Date().toISOString().slice(0,10)});
  // uma mudança por vez: no exemplo, lance e anúncio mexidos juntos no penúltimo dia do relatório
  const hoje=hojeIso(),dias=diasDe((ult.kw||ult.termo).linhas,cot);
  // o que o teste ensinou, pra campanha do próximo país (Da frase à campanha usa)
  const PED=ter.length?pedacos(ter,{nome:nomeKw(n),meta:com*CPA_PCT,kws}):null,OUT=ter.length?outros(ter,{nomes:nomesDoRadar(Object.keys(S.products),n),kws}):null,TV=ter.length?termosQueVenderam(ter,kws,n,com):[];
  const AP=kws.length?aprendizado({cc:ccC,kws,dec:k=>decidir(k,com),termosV:TV,nomes:nomesDoRadar(Object.keys(S.products),n),negEx:neg.map(t=>t.txt),negFr:[...(PED?PED.sug.map(a=>a.txt):[]),...(OUT?OUT.itens.filter(a=>a.neg).map(a=>a.kw):[])]}):null;
  if(kws.length)guardarAp(n,AP,!!ult.ex);
  const ppAp=AP&&(O.pais||escalar.length)?(O.pais||proximoPais(n,ccC)):null;
  const RM=leitura(ult.ex?(dias.length>=2?[{dia:dias[dias.length-2].dia,k:['lance','anuncio']}]:[]):gd.mud,dias,ult.ex&&dias.length?dias[dias.length-1].dia:hoje);
  out.innerHTML=`${ult.auto?`<p class="cnote">📡 Números da conta ${ult.camps&&ult.camps.length?`(${ult.camps.length===1?'campanha':'campanhas'} ${esc(ult.camps.slice(0,3).join(', '))}${ult.camps.length>3?'…':''}) `:''}que o script mandou em ${esc(String(ult.auto).slice(8,10))}/${esc(String(ult.auto).slice(5,7))}.</p>`:''}${ordemH(O,esc,!!ult.ex)}${esperaH(RM,esc,O.c)}<div class="pres"><div><b>${us(tot.custo)}</b><span>gasto${moeda&&moeda!=='USD'?` (de ${esc(moeda)})`:''}</span></div><div><b>${fmt(tot.vendas)}</b><span>${tot.vendas===1?'venda':'vendas'} no Google</span></div>
    <div><b>${lucro>=0?'':'−'}${us(Math.abs(lucro))}</b><span>${lucro>=0?'lucro':'prejuízo'} com comissão ${comTxt?'real ':''}de ${us(com)}</span></div><div><b>${fmt(tot.cliques)}</b><span>cliques</span></div></div>
   ${comTxt?`<p class="cnote">💵 ${esc(comTxt)}</p>`:''}
   <p><span class="dz ${dg[0]}">${dg[1]} o produto</span> ${esc(dg[2])}</p>
   ${semConv&&tot.custo>0?'<p class="cnote">Nenhuma conversão no relatório. Se já saiu venda na rede, a ponte ainda não subiu ela pro Google (passo 2): a decisão abaixo olha só o gasto sem venda.</p>':''}
   ${kws.length?apareceH(naoAparece({kws,tot,temSt:!!(ult.kw&&ult.kw.temSt),us}),esc):''}
   ${tot.vendas===0&&tot.custo>0?naoVendiH(porQueNaoVendi({kws,ter,tot,com,temConv:!!(ult.kw||ult.termo).temConv,chk,neg,am,n}),esc):''}
   ${versusH(versus({tot,rs:ult.ex&&!S.demo?[]:resultadosDe(n),cc:ccC,chk}),{esc,us,fmt,cname,demo:!!S.demo})}
   ${ult.fun?funilH(leituraFunil(ult.fun,{cliques:tot.cliques,redePct:cr&&cr.carrinho?cr.pct:null,com:com0}),{esc,fmt}):''}${GAN}
   ${ult.par?parcelaH(leituraParcela(ult.par,{escalar:O.c==='e'&&!!(O.esc&&O.esc.ok),parar:O.c==='p',prox:(O.pais&&O.pais.cc)?cname(O.pais.cc):''}),esc):''}
   ${tot.vendas>0?caiuH(porQueCaiu({linhas:(ult.kw||ult.termo).linhas,cot,mercado:ult.ex?(ult.mercado||{}):{ck:checkoutTroca(n),prc:precoTroca(n),ads:delta(n)}}),esc):''}
   ${AP&&(O.pais||escalar.length)?levarH(AP,{esc,emPais,prox:ppAp?ppAp.cc:null}):''}
   ${stAlvo&&stAgora!==stAlvo[0]?`<p class="kcsv"><button type="button" class="kbtn" data-pst="${stAlvo[0]}">marcar ${stAlvo[1]} no Meu teste</button></p>`:''}
   ${lista.length?`<table class="pdec"><tr><th>${kws.length?'Palavra':'Termo'}</th><th>cliques</th><th>custo</th><th>vendas</th><th>o que fazer</th></tr>${linhas}</table>${lista.length>60?`<p class="cnote">Mostrando as 60 que mais gastaram de ${fmt(lista.length)}.</p>`:''}`:''}
   <p class="kcsv">${pausar.length?`<button type="button" class="kbtn" data-cp="${esc(pausar.join('\n'))}">${pausar.length>1?`copiar as ${fmt(pausar.length)} pra pausar`:'copiar a palavra pra pausar'}</button> `:''}${escalar.length?`<button type="button" class="kbtn" data-cp="${esc(escalar.join('\n'))}">${escalar.length>1?`copiar as ${fmt(escalar.length)} pra escalar`:'copiar a palavra pra escalar'}</button>`:''}</p>
   ${mudH(RM,{esc,us,ex:!!ult.ex,hoje:ult.ex&&dias.length?dias[dias.length-1].dia:hoje})}
   ${ult.dem?demoraH(leituraDemora(ult.dem,{pausar:O.c==='p'}),{esc,fmt}):''}
   ${ult.kw?picadaH(picada(ult.kw.linhas,n),esc):''}
   ${amplasH(amplas(kws),{esc,us})}
   ${blocoQs(kws,ult.kw)}
   ${kws.length?recadoH(recado({kws,ads:ult.ads,pagina:ult.ex?EX_H1(n):String(gd.h1||''),nome:nomeKw(n),ehAiMax}),{esc,us,h1:ult.ex?EX_H1(n):String(gd.h1||''),ex:!!ult.ex}):''}
   ${ult.rec?fracosH(fracos(ult.rec,{kit:titulos(n,idiomaInicial(n))}),{esc,fmt,ex:!!ult.ex}):''}
   ${LEI}
   ${ult.neg?negativasH(conflitos(ult.neg,{kws,ter}),{esc,us}):''}
   ${segH(SG,esc,us,fmt)}
   ${IPS}
   ${amB}
   ${ter.length?termosH(TV,esc,us):''}
   ${ter.length?perguntasH(perguntas(ter,{meta:com*CPA_PCT,ja:t=>{const it=intencao(chave(t),nomeKw(n));return!!(it&&it[0]==='j')}}),{esc,us,fmt,levar:ult.ex?'ex':true,ad:ids=>anuncioDuvidas(ids,n,idiomaInicial(n)),l:idiomaInicial(n)}):''}
   ${PED?pedacosH(PED,{esc,us}):''}
   ${OUT?outrosH(OUT,{esc,us}):''}
   ${ter.length?(neg.length?`<p><b>Negativas pelos termos de pesquisa</b> ${`<button type="button" class="kbtn" data-cp="${esc(neg.map(t=>`[${t.txt}]`).join('\n'))}">copiar ${fmt(neg.length)}</button>`}</p><ul class="negs">${neg.slice(0,20).map(t=>`<li>[${esc(t.txt)}] <small>${esc(t.por)} · ${us(t.custo)}</small></li>`).join('')}</ul><p class="cnote">Em correspondência exata, pra não bloquear busca boa. Confere antes de pôr na campanha.</p>`:'<p class="cnote">Nenhum termo de pesquisa com cara de negativa: nada de quem já comprou nem de busca que não cita o produto.</p>'):(kws.length?'<p class="cnote">Escolhe também o relatório de Termos de pesquisa pra ver as negativas sugeridas.</p>':'')}
   ${blocoCompartilhar(n,tot,!!ult.ex)}
   ${prox.length?`<p><b>${dg[0]==='p'?'Próximo pra testar':'Pra testar junto'} em ${esc(rotuloNicho(nichoDe(n,S.meta[n]||{})))}</b></p><ul class="pnext">${prox.map(({x,v,N})=>`<li><button type="button" data-p="${esc(x)}">${anel(N,1)}<span class="an"><b>${esc(x)}</b><small>${esc(S.meta[x]?.plataforma||'')}</small></span><span class="stk ${v[0]}">${esc(v[1])}</span></button></li>`).join('')}</ul>`:''}`;
}

function marcarPasso(n,i,on){
  const D=dados(),v=D[n]||{p:[]};v.p=[0,1,2,3].map(j=>j===i?!!on:!!(v.p||[])[j]);v.em=Date.now();
  if(v.p.some(Boolean)||v.trava||v.cc||v.chk||v.ordem||v.lance||v.reemb||v.ini||v.h1||(v.mud&&v.mud.length))D[n]=v;else delete D[n];save(K,D);
}

function guardar(n,campo,val){
  const D=dados(),v=D[n]||{p:[]};if(val&&!(Array.isArray(val)&&!val.length))v[campo]=val;else delete v[campo];
  if((v.p||[]).some(Boolean)||v.com||v.trava||v.cc||v.chk||v.ordem||v.lance||v.reemb||v.ini||v.h1||(v.mud&&v.mud.length))D[n]=v;else delete D[n];save(K,D);
}
// comissão do produto vinda de fora da tela do Piloto (ideia 115: média das vendas de verdade)
export function guardarCom(n,v){if(n&&v>0){guardar(n,'com',Math.round(v*100)/100);P=null}}

// título de página inventado pro exemplo: fala de preço e não de "se funciona", pra o aviso aparecer
const EX_H1=n=>{const p=nomeKw(n).replace(/\b\w/g,c=>c.toUpperCase())||'Produto';return`${p} Review: Ingredients, Price and Refund`};
// testar a ponte: o endereço da página com um gclid de teste; quem abre e toca no botão de compra vê se o código
// chega no link de afiliado (sem marcação automática ou com redirecionador no meio, ele se perde)
export function linkTestePonte(url,campo='extclid',dia=hojeIso()){
  url=String(url||'').trim();if(!linkOk(url))return null;
  let u;try{u=new URL(url)}catch(e){return null}
  const cod='ZenSpyTeste_'+String(dia).replace(/\D/g,'').slice(0,8);
  u.searchParams.set('gclid',cod);u.hash='';
  return{url:u.toString(),cod,campo:String(campo||'extclid').replace(/[^A-Za-z0-9_]/g,'')||'extclid'};
}
export function testePonteH(T,esc){
  if(!T)return'<p class="cnote">Põe o endereço da página no passo 1 (https://...) e aperta de novo.</p>';
  return`<ol class="ptst"><li>Abre <a href="${esc(T.url)}" target="_blank" rel="noopener">este endereço da tua página</a> no celular ou aqui. <button type="button" class="kbtn" data-cp="${esc(T.url)}">copiar</button></li>
   <li>Toca no botão de compra da página.</li>
   <li>Na página que abrir (ou no endereço dela), procura <b>${esc(T.campo)}=${esc(T.cod)}</b>. Achou: a ponte funciona. Não achou: o script da ponte não está na página, o link de afiliado não é da rede certa, ou tem um redirecionador no meio que joga o código fora.</li></ol>
   <p class="cnote">O código de teste não vira venda nem clique no Google: serve só pra ver se ele passa.</p>`;
}
// fuso deste aparelho, que costuma ser o fuso em que o afiliado criou a conta do Google Ads
function fusoAqui(){try{return Intl.DateTimeFormat().resolvedOptions().timeZone||''}catch(e){return''}}

// log de acesso inventado, só com IPs reservados pra exemplo (192.0.2.x, 198.51.100.x, 203.0.113.x): gente normal,
// uma faixa clicando 3 vezes, uma ferramenta que se diz robô e a revisão do Google, que nunca entra na lista
function logEx(d){
  const M=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],p=x=>String(x).padStart(2,'0');
  const q=t=>{const x=new Date(t);return`${p(x.getUTCDate())}/${M[x.getUTCMonth()]}/${x.getUTCFullYear()}:${p(x.getUTCHours())}:${p(x.getUTCMinutes())}:00 +0000`};
  const UA='Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1';
  const L=[],v=(ip,t,g,ua=UA)=>L.push(`${ip} - - [${q(t)}] "GET /review${g?`?gclid=${g}`:''} HTTP/1.1" 200 5120 "https://www.google.com/" "${ua}"`);
  let k=0;const t0=+d-6*864e5;
  for(let i=1;i<=40;i++)v(`198.51.100.${i}`,t0+i*3.6e6,'Cj0Kp'+(k++));
  for(const ip of ['203.0.113.10','203.0.113.11','203.0.113.12'])for(let j=0;j<3;j++)v(ip,t0+j*9e5+(+ip.split('.')[3])*6e4,'Cj0Kr'+(k++));
  v('192.0.2.50',t0+5e6,'Cj0Kb'+(k++),'python-requests/2.31');
  v('192.0.2.77',t0+6e6,'Cj0Kg'+(k++),'AdsBot-Google (+http://www.google.com/adsbot.html)');
  for(let i=1;i<=15;i++)v(`198.51.100.${i}`,t0+i*7e6,'');
  return L.join('\n');
}

function exemplo(n,com,semVenda=false,caiu=false){
  // números inventados, na proporção da comissão, pra cada decisão aparecer pelo menos uma vez
  const puro=nomeKw(n)||'produto',d=new Date(),f=x=>x.toISOString().slice(0,10),ini=new Date(d-7*864e5);
  const c=x=>(x*(com||100)).toFixed(2);
    const D3=[2,1,0].map(k=>f(new Date(d-k*864e5)));   // relatório por dia: os 3 últimos dias
  const kw=[['Search keyword report'],[`${f(ini)} - ${f(d)}`],['Day','Keyword','Match type','Campaign','Clicks','Impr.','Currency code','Cost','Conversions','Quality Score','Exp. CTR','Ad relevance','Landing page exp.','Status','Status reasons','Max. CPC','Est. first page bid'],
    [D3[0],`${puro} review`,'Exact','ZenSpy · teste','20','300','USD',c(.3),'1','8','Above average','Above average','Average'],
    [D3[1],`${puro} review`,'Exact','ZenSpy · teste','22','310','USD',c(.3),'1','8','Above average','Above average','Average'],
    [D3[2],`${puro} review`,'Exact','ZenSpy · teste','22','300','USD',c(.3),'1','8','Above average','Above average','Average'],
    [D3[2],`${puro} review`,'Phrase','ZenSpy · teste','22','400','USD',c(.3),'0','7','Average','Above average','Average'],
    [D3[1],`${puro}`,'Phrase','ZenSpy · teste','60','1150','USD',c(1),'0','5','Average','Below average','Average'],
    [D3[2],`${puro}`,'Phrase','ZenSpy · teste','60','1150','USD',c(1),'0','5','Average','Below average','Average'],
    [D3[2],`${puro} price`,'Exact','ZenSpy · teste','38','520','USD',c(.28),'1','6','Below average','Average','Average'],
    [D3[2],`does ${puro} work`,'Exact','ZenSpy · teste','45','610','USD',c(1.3),'1','4','Average','Average','Below average'],
    [D3[2],`${puro} where to buy`,'Broad','ZenSpy · teste','9','140','USD',c(.07),'0','--','--','--','--','Eligible (limited)','Below first page bid estimate',c(.009),c(.016)],
    ['Total: Search','','','','298','4880','USD',c(4.85),'5','','','','']];
  const te=[['Search terms report'],[`${f(ini)} - ${f(d)}`],['Search term','Match type','Campaign','Keyword','Clicks','Currency code','Cost','Conversions'],
    [`${puro} review`,'Exact','ZenSpy · teste',`${puro} review`,'60','USD',c(.85),'3'],
    [`${puro} login`,'Phrase','ZenSpy · teste',`${puro}`,'14','USD',c(.2),'0'],
    [`${puro} supplement reviews`,'Phrase match','ZenSpy · teste',`${puro} review`,'11','USD',c(.12),'1'],
    [`${puro} customer service phone number`,'Phrase','ZenSpy · teste',`${puro}`,'9','USD',c(.12),'0'],
    ['nerve pain home remedy','Phrase','ZenSpy · teste',`${puro}`,'18','USD',c(.25),'0'],
    [`${puro} reviews complaints`,'Phrase','ZenSpy · teste',`${puro} review`,'12','USD',c(.17),'0'],
    ['best vitamins for tingling feet','AI Max','ZenSpy · teste','','16','USD',c(.22),'0'],
    ['home remedy for tingling feet','Broad','ZenSpy · teste',`${puro}`,'11','USD',c(.16),'0'],
    ['free nerve pain remedies','Broad','ZenSpy · teste',`${puro}`,'10','USD',c(.14),'0'],
    [`is ${puro} legit`,'Phrase','ZenSpy · teste',`${puro} review`,'9','USD',c(.2),'0'],
    [`${puro} side effects`,'Phrase','ZenSpy · teste',`${puro} review`,'10','USD',c(.15),'0'],
    [`does ${puro} really work`,'Phrase','ZenSpy · teste',`${puro} review`,'7','USD',c(.1),'0'],
    [`where to buy ${puro}`,'Phrase','ZenSpy · teste',`${puro}`,'5','USD',c(.06),'0'],
    ...Object.keys(S.products).filter(x=>x!==n).slice(0,2).map((x,i)=>i?[`${puro} or ${nomeKw(x)}`,'Phrase','ZenSpy · teste',`${puro}`,'4','USD',c(.05),'1']:[`${nomeKw(x)} vs ${puro}`,'Phrase','ZenSpy · teste',`${puro}`,'6','USD',c(.1),'0'])];
  const csv=A=>A.map(r=>r.map(x=>/[",]/.test(x)?`"${x.replace(/"/g,'""')}"`:x).join(',')).join('\n');
  const rd=[['Campaign report'],[`${f(ini)} - ${f(d)}`],['Campaign','Network (with search partners)','Clicks','Currency code','Cost','Conversions'],
    ['ZenSpy · teste','Google search','250','USD',c(3.6),'5'],['ZenSpy · teste','Search partners','48','USD',c(1.25),'0']];
  const ap=[['Device report'],[`${f(ini)} - ${f(d)}`],['Campaign','Device','Clicks','Currency code','Cost','Conversions'],
    ['ZenSpy · teste','Mobile phones','170','USD',c(1.65),'4'],['ZenSpy · teste','Computers','80','USD',c(1.2),'1'],['ZenSpy · teste','Tablets','48','USD',c(2),'0']];
  const lc=[['User locations report'],[`${f(ini)} - ${f(d)}`],['Country/Territory (User location)','Clicks','Currency code','Cost','Conversions'],
    ['United States','286','USD',c(4.7),'5'],['India','12','USD',c(.15),'0']];
  // parcela de impressões: no exemplo o orçamento cortou um terço das buscas
  const pc=[['Campaign report'],[`${f(ini)} - ${f(d)}`],['Campaign','Impr.','Clicks','Currency code','Cost','Conversions','Search impr. share','Search lost IS (budget)','Search lost IS (rank)'],['ZenSpy · teste','5200','298','USD',c(4.85),'5','61.40%','31.20%','7.40%']];
  // hora do dia, no fuso da conta: 5 vendas espalhadas e a madrugada de lá gastando sem venda
  const hr=[['Campaign report'],[`${f(ini)} - ${f(d)}`],['Hour of day','Clicks','Currency code','Cost','Conversions']];
  for(let h=0;h<24;h++)hr.push([String(h),String(h<8?6:14),'USD',c(h<8?.09:.17),[12,15,21,22,23].includes(h)?'1':'0']);
  const iv=[['Campaign report'],[`${f(ini)} - ${f(d)}`],['Campaign','Clicks','Invalid clicks','Currency code','Cost','Conversions'],['ZenSpy · teste','298','21','USD',c(4.85),'5']];
  // negativas: uma lista geral com reviews e scam, uma de frase em cima de palavra ativa e uma no plural
  const ng=[['Negative keywords'],['Negative keyword','Match type','Campaign','Negative keyword list'],
    ['reviews','Broad','','Negativas gerais'],['scam','Broad','','Negativas gerais'],['free','Broad','','Negativas gerais'],
    [`"${puro} price"`,'Phrase','ZenSpy · teste',''],['"phone numbers"','Phrase','ZenSpy · teste','']];
  const T=s=>s.replace(/\b\w/g,c=>c.toUpperCase()),P=T(puro);
  const an=[['Ads report'],[`${f(ini)} - ${f(d)}`],['Campaign','Ad group','Ad type','Headline 1','Headline 2','Headline 3','Headline 4','Headline 5','Description 1','Description 2','Final URL','Clicks','Currency code','Cost'],
    ['ZenSpy · teste','Review','Responsive search ad',`${P} Review`,`${P} Reviews 2026`,'Read Before You Buy','Ingredients And Price','Refund Policy Explained','Ingredients, price and refund policy explained.',`See if ${P} works for you. Read the full review.`,'https://example.com/review','298','USD',c(4.85)]];
  // detalhes do recurso: 8 títulos (2 quase sem impressão, 1 fixado) e 3 descrições
  const rc=[['Asset details'],[`${f(ini)} - ${f(d)}`],['Asset','Asset type','Pinned position','Status','Impr.','Clicks','Currency code','Cost','Conversions'],
    [`${P} Review`,'Headline','Headline position 1','Enabled','2410','150','USD',c(2.4),'3'],[`${P} Reviews 2026`,'Headline','','Enabled','1650','96','USD',c(1.6),'2'],
    ['Read Before You Buy','Headline','','Enabled','1380','70','USD',c(1.2),'1'],['Ingredients And Price','Headline','','Enabled','1120','48','USD',c(.9),'1'],
    ['Refund Policy Explained','Headline','','Enabled','640','22','USD',c(.4),'0'],['Honest Opinion','Headline','','Enabled','260','8','USD',c(.15),'0'],
    ['Best Deal Today','Headline','','Enabled','60','1','USD',c(.02),'0'],['Click Here Now','Headline','','Enabled','0','0','USD','0','0'],
    ['Ingredients, price and refund policy explained.','Description','','Enabled','2100','150','USD',c(2.4),'3'],
    [`See if ${P} works for you. Read the full review.`,'Description','','Enabled','1900','120','USD',c(2),'2'],
    ['Learn more on our website.','Description','','Enabled','90','4','USD',c(.1),'0']];
  // dias até a conversão: metade no mesmo dia ou no seguinte, a última 5 dias depois
  const dm=[['Campaign report'],[`${f(ini)} - ${f(d)}`],['Campaign','Days to conversion','Conversions'],
    ['ZenSpy · teste','<1 day','2'],['ZenSpy · teste','1 day','1'],['ZenSpy · teste','2 days','1'],['ZenSpy · teste','5 days','1']];
  // tráfego da rede (ClickBank Analytics, aba Traffic): 74 hops dos ~300 cliques, a página segura pouca gente
  const gr=[['Affiliate','Initial Sales','Initial Sales Earnings','Upsells','Upsell Earnings','Gross Earnings','Refund Debits','Chargeback Debits','Net Earnings'],['teuapelido','5','$750.00','3','$148.00','$898.00','$89.80','$0.00','$808.20'],['Total','5','$750.00','3','$148.00','$898.00','$89.80','$0.00','$808.20']];
  const fu=[['TID','Hops','Initial Impressions','Initial Sales','Hop Conversion Rate','Upsells','Affiliate Earnings'],['zsA','40','23','3','7.50%','2','$552.00'],['zsB','34','18','2','5.88%','1','$346.00'],['Total','74','41','5','6.76%','3','$898.00']];
  // Insights do leilão: 3 sites que o radar conhece e 1 que ele nunca viu, acima de você na maioria das vezes
  const le=[['Auction insights'],[`${f(ini)} - ${f(d)}`],['Display URL domain','Impression share','Overlap rate','Position above rate','Top of page rate','Abs. Top of page rate','Outranking share'],
    ['You','61.20%','--','--','78.40%','32.10%','--'],['healthline-reviews.com','72.50%','68.30%','55.20%','85.10%','41.00%','28.40%'],
    [`${puro.replace(/[^a-z0-9]+/g,'')}truth.com`,'23.80%','21.90%','62.00%','74.00%','30.20%','45.30%'],['supplementfacts.net','44.10%','40.60%','31.70%','70.20%','22.50%','39.80%'],
    ['vitaminshop.com','< 10%','12.40%','8.30%','40.00%','5.10%','58.90%']];
  if(caiu){
    // 10 dias por dia: vendia 1 a 2 por dia e os 3 últimos ficaram sem venda, com os mesmos cliques
    kw.splice(3,kw.length-3);
    for(let k=9;k>=0;k--){
      const dia=f(new Date(d-k*864e5)),v=k<3?'0':String(1+(k%2));
      kw.push([dia,`${puro} review`,'Exact','ZenSpy · teste','30','420','USD',c(.32),v,'8','Above average','Above average','Average']);
      kw.push([dia,`${puro} price`,'Exact','ZenSpy · teste','12','200','USD',c(.12),'0','6','Average','Average','Average']);
    }
  }
  if(semVenda)for(const A of [kw,te,rd,ap,lc,hr,iv,pc])for(const r of A.slice(3))r[A[2].indexOf('Conversions')]='0';
  if(semVenda)for(const r of fu.slice(1))r[3]='0',r[4]='0%',r[5]='0',r[6]='$0.00';
  const ganEx=semVenda?null:lerGanhosRede(csv(gr));
  return{kw:lerRelatorio(csv(kw)),termo:lerRelatorio(csv(te)),seg:[rd,ap,lc,hr,iv].map(A=>lerSegmento(csv(A))),ads:lerAnuncios(csv(an)),rec:lerRecursos(csv(rc)),lei:lerLeilao(csv(le)),dem:lerDemora(csv(dm)),fun:lerFunil(csv(fu)),gan:ganEx,par:lerParcela(csv(pc)),neg:lerNegativas(csv(ng)).negativas,log:lerLog(logEx(d)),
    mercado:caiu?{ck:{em:f(new Date(d-4*864e5)),para:['checkout.exemplo.com']},ads:2}:null};
}

function pacote(n){
  const link=(($('pLink')||{}).value||'').trim(),url=(($('pUrl')||{}).value||'').trim();
  if(!linkOk(link)){toast('Cola o teu link de afiliado começando com https://.');return}
  {const erl=erroLink(link,{meta:S.meta[n],nick:S.cbNick});if(erl){toast(erl);$('pLink').focus();return}}
  if(!/^https:\/\/[^\s/]+\.[^\s]+$/i.test(url)){toast('Põe o endereço da página começando com https://. É pra onde o anúncio e os sitelinks vão levar.');return}
  const pl=$('kPgL'),pb=$('kPgB'),ku=$('kUrl'),kc=$('kCsv');
  if(!pl||!pb){toast('O kit ainda está carregando. Tenta de novo em um instante.');return}
  pl.value=link;pb.click();
  if(ku&&kc){ku.value=url;setTimeout(()=>{kc.click();toast('Página e campanha baixadas. Sobe a página nesse endereço e importa a campanha no Google Ads Editor.')},700)}
  else toast('Baixei a página. A campanha pro Editor não sai nesse produto (sem palavras medidas ou sem brand bidding): monta pelo kit.');
  marcarPasso(n,0,true);renderPiloto(n);
}

async function usarConta(n){
  const out=$('pRes');if(!out)return;
  if(S.demo){ult={n,ex:true,...exemplo(n,comAtual())};mostrar(n);toast('Na demo, mostra o exemplo. Na tua conta, vêm os números que o script mandou.');return}
  out.innerHTML='<p>Lendo os números da conta…</p>';
  const r=await carregarDaConta();
  if(r.erro){out.innerHTML=`<p>${esc(r.erro)}</p>`;return}
  const C=campanhasDo(r.rows,nomeKw(n)),camps=C.doProduto.length?C.doProduto:C.todas;
  const kw=paraRelatorio(r.rows,'kw',camps),termo=paraRelatorio(r.rows,'termo',camps);
  if(!kw&&!termo){out.innerHTML='<p>O script mandou, mas sem números nessas campanhas nos últimos 14 dias.</p>';return}
  ult={n,kw,termo,auto:r.em||new Date().toISOString(),camps:C.doProduto.length?camps:null};
  if(!C.doProduto.length&&C.todas.length>1)toast('Nenhuma campanha com o nome do produto: somei todas. Põe o nome do produto no nome da campanha pra separar.');
  marcarPasso(n,3,true);renderPiloto(n);
}

let ligado=false;
// 🛫 confere o .csv da campanha exportado do Editor antes de ligar (js/prevoo.js)
function voo(n,txt){
  const o=$('pVooR');if(!o)return;
  const E=lerEditor(txt);if(E.erro){o.innerHTML=`<p>${esc(E.erro)}</p>`;return}
  const g=dados()[n]||{},cc=ALVOS.includes(g.cc)?g.cc:paisDaCampanha(n),m=S.meta[n]||{},com=+(($('pCom')||{}).value)||+m.payout||0;
  const x=campanhaDo(E,n),url=(($('pUrl')||{}).value||'').trim()||(S.kitUrl&&S.kitUrl[n])||'';
  const vendas=ult&&ult.n===n&&!ult.ex&&ult.tot?ult.tot.vendas:0;
  o.innerHTML=prevooH(conferir(x,{cc,orcPlano:+S.orc||10,meta:com?com*CPA_PCT:0,vendas,url}),{esc,nome:E.camps.length>1?x.nome:''});
}
function vooExemplo(n){
  const g=dados()[n]||{},cc=ALVOS.includes(g.cc)?g.cc:paisDaCampanha(n),orc=+S.orc||10,p=String(n).toLowerCase(),c=`ZenSpy · ${n}`;
  const outro=cc==='US'?'India':'United States';
  const H=['Campaign','Campaign Type','Networks','Budget','Budget type','Campaign Status','Bid Strategy Type','Location','Ad Group','Keyword','Criterion Type','Ad type','Headline 1','Headline 2','Headline 3','Headline 4','Headline 5','Final URL'];
  const r=o=>H.map(h=>o[h]||'').join('\t');
  return[H.join('\t'),
    r({Campaign:c,'Campaign Type':'Search',Networks:'Google search;Search Partners;Display',Budget:(orc*10).toFixed(2),'Budget type':'Daily','Campaign Status':'Paused','Bid Strategy Type':'Target CPA'}),
    r({Campaign:c,Location:outro}),
    r({Campaign:c,'Ad Group':`${n} review`,Keyword:`${p} review`,'Criterion Type':'Phrase'}),
    r({Campaign:c,'Ad Group':`${n} review`,Keyword:`${p} reviews`,'Criterion Type':'Broad'}),
    r({Campaign:c,'Ad Group':`${n} review`,Keyword:p,'Criterion Type':'Exact'}),
    r({Campaign:c,Keyword:'reviews','Criterion Type':'Campaign negative'}),
    r({Campaign:c,'Ad Group':`${n} review`,'Ad type':'Responsive search ad','Headline 1':`${n} Review`,'Headline 2':'Official Website','Headline 3':'Read Before You Buy','Headline 4':'See The Ingredients','Headline 5':'Honest Review','Final URL':'https://example.com/review'})
  ].join('\r\n');
}
export function ligarPiloto(opts={}){
  if(ligado)return;const box=$('dPiloto');if(!box)return;ligado=true;
  ligarComunidade(()=>{if(S.aberto)renderPiloto(S.aberto)});
  box.addEventListener('input',e=>{if(e.target.id!=='pLink'||!S.aberto)return;const o=$('pLinkLk');if(o)o.innerHTML=linkH(checarLink(e.target.value,{meta:S.meta[S.aberto],nick:S.cbNick}),esc)});
  box.addEventListener('change',e=>{
    const n=S.aberto;if(!n)return;
    const c=e.target.closest('[data-pp]');if(c){marcarPasso(n,+c.dataset.pp,c.checked);renderPiloto(n);return}
    if(e.target.id==='pArq'){
      const fs=[...(e.target.files||[])].slice(0,8);if(!fs.length)return;
      Promise.all(fs.map(f=>f.size>MAX?Promise.resolve({erro:`${f.name} passa de 20 MB.`}):f.arrayBuffer().then(b=>lerArquivo(decodificar(b)))))
        .then(R=>{
          const er=R.filter(r=>r.erro);const ok=R.filter(r=>!r.erro);
          if(!ok.length){$('pRes').innerHTML=`<p>${esc(er[0].erro)}</p>`;return}
          ult={n,kw:ok.find(r=>r.tipo==='kw')||null,termo:ok.find(r=>r.tipo==='termo')||null,seg:ok.filter(r=>r.seg),ads:ok.find(r=>r.anuncios)||null,rec:ok.find(r=>r.recursos)||null,lei:ok.find(r=>r.leilao)||null,dem:ok.find(r=>r.demora)||null,fun:ok.find(r=>r.funil)||null,gan:ok.find(r=>r.ganhosRede)||null,par:ok.find(r=>r.parcela)||(ok.find(r=>r.par)||{}).par||null,neg:(ok.find(r=>r.negativas)||{}).negativas||null,log:ok.find(r=>r.log)||null};
          marcarPasso(n,3,true);renderPiloto(n);
          if(er.length)toast(er[0].erro);
        }).catch(()=>{$('pRes').innerHTML='<p>Não consegui ler esse arquivo. Baixa de novo em .csv no Google Ads.</p>'});
      return;
    }
    if(e.target.id==='pVoo'){const f=(e.target.files||[])[0];if(!f)return;
      if(f.size>MAX){toast(`${f.name} passa de 20 MB.`);return}
      f.arrayBuffer().then(b=>voo(n,decodificar(b))).catch(()=>{const o=$('pVooR');if(o)o.innerHTML='<p>Não consegui ler esse arquivo. Exporta de novo pelo Editor.</p>'});return}
    if(e.target.id==='pCom'){const x=comAtual();guardar(n,'com',x?Math.round(x*100)/100:0);mostrar(n)}
    if(e.target.id==='pCot'){const x=cotAtual();save('zs_cot',x?Math.round(x*10000)/10000:0);mostrar(n)}
    if(e.target.id==='pTrava'){const x=parseFloat(String(e.target.value||'').replace(',','.'));guardar(n,'trava',Number.isFinite(x)&&x>0?Math.round(x):0);mostrar(n)}
    if(e.target.id==='pChk'){const x=parseInt(String(e.target.value||'').replace(/\D/g,''),10);guardar(n,'chk',Number.isFinite(x)&&x>0?x:0);mostrar(n)}
    if(e.target.id==='pReemb'){const x=pct(e.target.value);guardar(n,'reemb',x?Math.round(x*10)/10:0);mostrar(n)}
    if(e.target.id==='pTaxa'){const x=pct(e.target.value);save('zs_taxa',x?Math.round(x*10)/10:0);mostrar(n)}
    if(e.target.id==='pLance'||e.target.id==='pAlvo'){const t=(($('pLance')||{}).value)||'',x=parseFloat(String((($('pAlvo')||{}).value)||'').replace(',','.'));
      guardar(n,'lance',t||(Number.isFinite(x)&&x>0)?{t:LANCES.some(l=>l[0]===t)?t:'',m:Number.isFinite(x)&&x>0?Math.round(x):0}:0);mostrar(n)}
    if(e.target.id==='pIni'){const x=String(e.target.value||'');guardar(n,'ini',/^\d{4}-\d{2}-\d{2}$/.test(x)&&x<=hojeIso()?x:0);renderPiloto(n);return}
    if(e.target.id==='pH1'){guardar(n,'h1',String(e.target.value||'').replace(/\s+/g,' ').trim().slice(0,160));mostrar(n);return}
    if(e.target.id==='pCc'){guardar(n,'cc',ALVOS.includes(e.target.value)?e.target.value:0);mostrar(n)}
    if(e.target.id==='cAceito'||e.target.id==='cPais')atualizarBotao();
  });
  box.addEventListener('input',e=>{if((e.target.id==='pCom'||e.target.id==='pCot')&&S.aberto)mostrar(S.aberto)});
  box.addEventListener('click',e=>{
    const n=S.aberto;if(!n)return;
    if(e.target.closest('#pPack')){pacote(n);return}
    if(e.target.closest('#pGera')){import('./contaauto.js?v=60').then(m=>m.gerarECopiar()).catch(()=>toast('Não consegui gerar agora. Tenta de novo.'));return}
    const pp=e.target.closest('[data-proxpais]');if(pp&&opts.frase){if(ALVOS.includes(pp.dataset.proxpais))opts.frase(`${n} ${cname(pp.dataset.proxpais)}`);return}
    const trb=e.target.closest('[data-tr]');if(trb){const a=trb.dataset.tr;
      if(a==='start')tr=treinoNovo();else if(a==='next')tr=tr&&seguir(tr);else if(tr&&a.startsWith('op:'))tr=responder(tr,a.slice(3),decidir);
      if(tr&&tr.i>=CENARIOS.length&&tr.certo>(+load('zs_treino',0)||0))save('zs_treino',tr.certo);
      const b=$('pTreino');if(b)b.innerHTML=treinoBox();return}
    if(e.target.closest('#pIcs')){const t=icsDe(n,(dados()[n]||{}).ini);if(!t)return;const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([t],{type:'text/calendar'}));a.download='zenspy-plano-30-dias.ics';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000);toast('Abre o arquivo pra pôr os 5 lembretes no teu calendário.');return}
    if(e.target.closest('#pAuto')){usarConta(n);return}
    if(e.target.closest('#pTstP')){const v=(S.pgLink&&S.pgLink[n])||{},u=(($('pUrl')||{}).value||'').trim()||(S.kitUrl&&S.kitUrl[n])||'',link=(($('pLink')||{}).value||'').trim()||v.link||'';
      const o=$('pTstR');if(o)o.innerHTML=testePonteH(linkTestePonte(u,campoRede(link,($('kCvP')||{}).value)),esc);return}
    if(e.target.closest('#pMudOk')){
      const ks=[...document.querySelectorAll('#pRes [data-mk]:checked')].map(x=>x.dataset.mk),dia=(($('pMudDia')||{}).value||'').trim(),hoje=hojeIso();
      if(!ks.length){toast('Marca o que você mexeu nesse dia.');return}
      if(!/^\d{4}-\d{2}-\d{2}$/.test(dia)||dia>hoje){toast('Escolhe um dia até hoje.');return}
      guardar(n,'mud',anotar((dados()[n]||{}).mud,dia,ks));mostrar(n);toast('Anotado. Agora espera 3 dias antes de mexer de novo.');return}
    const mt=e.target.closest('[data-mtira]');if(mt){guardar(n,'mud',tirar((dados()[n]||{}).mud,mt.dataset.mtira));mostrar(n);return}
    const pr=e.target.closest('[data-preemb]');if(pr){const x=+pr.dataset.preemb;const i=$('pReemb');if(i)i.value=x||'';guardar(n,'reemb',x?Math.round(x*10)/10:0);mostrar(n);toast('Reembolso trocado pelo que a rede descontou. A régua e o lucro já usam ele.');return}
    const pd=e.target.closest('[data-pduv]');if(pd){const ids=duvidasOk(pd.dataset.pduv.split(','));if(!ids.length)return;
      if(pd.dataset.ex){toast(`No exemplo não salva. Num teste teu, a página do kit abre por: ${ids.map(id=>duvRotulo(id)).join(', ')}.`);return}
      S.pgLink=S.pgLink||{};S.pgLink[n]={...(S.pgLink[n]||{}),duv:{ids,em:hojeIso()}};save('zs_pglink',S.pgLink);
      const el=$('kPgDuv');if(el)el.innerHTML=duvLinha(S.pgLink[n].duv);
      toast('Pronto. Baixa a página de novo no kit: ela abre respondendo essas dúvidas.');return}
    const pc=e.target.closest('[data-pcom]');if(pc){const i=$('pCom');if(i){i.value=pc.dataset.pcom;mostrar(n);toast('Comissão trocada pela média que a rede pagou. Reembolso e taxas seguem nos campos deles.')}return}
    if(e.target.closest('#pVooEx')){voo(n,vooExemplo(n));toast('Exemplo de campanha com erros de propósito.');return}
    if(e.target.closest('#pExCa')){ult={n,ex:true,...exemplo(n,comAtual(),false,true)};mostrar(n);toast('Exemplo de produto que vendia e caiu, com números e mercado inventados.');return}
    if(e.target.closest('#pExNv')){ult={n,ex:true,...exemplo(n,comAtual(),true)};mostrar(n);toast('Exemplo sem venda, com números inventados.');return}
    if(e.target.closest('#pEx')){ult={n,ex:true,...exemplo(n,comAtual())};mostrar(n);toast('Exemplo com números inventados, só pra mostrar a leitura.');return}
    const ce=e.target.closest('#cEnviar');if(ce&&ult&&ult.tot){ce.disabled=true;enviar(n,ult.tot).then(ok=>{if(!ok)atualizarBotao()});return}
    if(e.target.closest('#cTirar')){tirarTudo();return}
    const st=e.target.closest('[data-pst]');if(st){const b=document.querySelector(`#dTeste [data-st="${st.dataset.pst}"]`);if(b&&b.getAttribute('aria-pressed')!=='true'){b.click();mostrar(n)}return}
  });
}
