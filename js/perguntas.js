// O que as pessoas perguntam: o relatório de termos de pesquisa mostra a dúvida que o comprador digitou antes de
// clicar ("is X legit", "X side effects", "where to buy X"). Aqui o ZenSpy junta os termos por dúvida, soma cliques,
// gasto e vendas de cada uma e diz quais a página tem que responder logo no começo: o Google mede se a página
// responde o que a pessoa buscou (relevância da página de destino, parte do Índice de qualidade; ajuda do Google Ads,
// answer/6167118), e quem chega com uma dúvida e não acha a resposta volta pra busca.
// Cada dúvida aponta pra seção da página de review que o kit gera (#pros-cons, #price…), que vira sitelink.
// Resposta só com o que o produtor e o rótulo dizem, sem prometer resultado (regras de saúde do Google).

// texto em minúsculas, sem acento e com pontuação virando espaço, pra casar em qualquer idioma da página
export const normal=s=>' '+String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim()+' ';
const rx=alts=>new RegExp(` (?:${alts}) `);

// [id, dúvida, âncora da página do kit, sitelink (até 25 letras), o que a página mostra, regex]
export const TEMAS=[
  ['legit','É confiável ou golpe?','pros-cons','Is It Legit?','quem fabrica, a garantia, onde comprar com segurança e os prós e contras',
    rx('legit|legitimate|scam|scams|fake|real or fake|is [a-z0-9 ]+ real|trust|trustworthy|complaints?|bbb|reddit|consumer reports?|estafa|fraude|golpe|betrug|arnaque|truffa|confiable|confiavel|affidabile|serios')],
  ['funciona','Funciona?','how-it-works','How It Works','como o produtor diz que funciona, com "segundo o fabricante", sem prometer resultado',
    rx('work|works|working|effective|effectiveness|results?|does it|before and after|worth it|funciona|funcionam|funziona|wirkt|wirkung|fonctionne|resultados|resultats|risultati')],
  ['efeitos','Efeitos colaterais e segurança','faq','Side Effects & Safety','o que o rótulo avisa, pra quem não é indicado e o lembrete de falar com o médico',
    rx('side effects?|safe|safety|dangers?|dangerous|risks?|warnings?|fda|efectos secundarios|efeitos colaterais|nebenwirkungen|effets secondaires|effetti collaterali|contraindicaciones|contraindicacoes')],
  ['ingredientes','Ingredientes','ingredients','Ingredients Explained','a lista do rótulo e pra que cada ingrediente é usado',
    rx('ingredients?|what is in|whats in|what s in|label|formula|contains|ingredientes|inhaltsstoffe|zutaten|composition|ingredienti|composicao|composicion')],
  ['preco','Preço e desconto','price','Price & Packages','os pacotes com o total e o frete, o pacote que mais vale a pena no meio',
    rx('price|prices|pricing|cost|costs|how much|discount|coupons?|promo|codes?|cheap|cheapest|deals?|precio|precios|preco|precos|preis|prix|prezzo|kosten|descuento|desconto|cupom|cupon|sconto')],
  ['onde','Onde comprar','where-to-buy','Where To Buy','onde o produtor vende, com o link certo, e se tem ou não na Amazon e nas farmácias',
    rx('where to buy|where can i buy|buy|order|amazon|walmart|ebay|gnc|cvs|walgreens|costco|target|stores?|official website|website|donde comprar|onde comprar|kaufen|acheter|comprare|comprar|farmacia|pharmacy|apotheke|pharmacie')],
  ['garantia','Garantia e reembolso','refund','Refund Policy','quantos dias de garantia, como pedir e quem devolve o dinheiro',
    rx('refund|money back|guarantee|return policy|returns?|reembolso|garantia|garantie|rueckerstattung|ruckerstattung|remboursement|rimborso|devolucion|devolucao')],
  ['uso','Como tomar','how-to-use','How To Use It','o modo de uso do rótulo',
    rx('how to take|how to use|dosage|dose|when to take|how many|directions|como tomar|como usar|modo de uso|einnahme|dosierung|posologie|comment prendre|comment utiliser|come prendere|come usare')],
  ['oque','O que é','what-is','What Is It?','o que é o produto, em duas linhas',
    rx('what is|whats|what s|what are|que es|o que e|was ist|qu est ce|cos e|che cos e')],
];
// pergunta escrita como pergunta: começa com palavra de pergunta ou termina com "?"
const ehPergunta=t=>/^ (?:is|are|does|do|can|could|how|what|whats|where|why|should|will|which|que|como|donde|onde|cual|wie|was|wo|ist|est ce|qu est ce|comment|ou|come|cosa|dove|quanto|cuanto) /.test(t)||/\?\s*$/.test(String(t));

// termos: [{txt,cliques,custo,vendas}]; meta: custo por venda alvo; ja(txt): true pra quem já comprou (login,
// reembolso pedido, cancelar), que vira negativa e fica fora daqui.
// -> {temas:[{id,tit,anc,sl,dica,termos,cliques,custo,vendas,cpa,dec,ex}], total:{cliques,custo,vendas},
//     topo:[temas que a página responde no começo], lit:[{txt,cliques,custo,vendas}]}
export function perguntas(termos,{meta=0,ja=()=>false}={}){
  const M=new Map(),lit=new Map();let tc=0,tg=0,tv=0;
  for(const t of termos||[]){
    const txt=String(t.txt||'').trim();if(!txt||ja(txt))continue;
    const cl=+t.cliques||0,cu=+t.custo||0,vd=+t.vendas||0,n=normal(txt);
    tc+=cl;tg+=cu;tv+=vd;
    for(const[id,tit,anc,sl,dica,re]of TEMAS){
      if(!re.test(n))continue;
      const a=M.get(id)||{id,tit,anc,sl,dica,termos:0,cliques:0,custo:0,vendas:0,ex:[]};
      a.termos++;a.cliques+=cl;a.custo+=cu;a.vendas+=vd;if(a.ex.length<3)a.ex.push(txt);M.set(id,a);
    }
    if(ehPergunta(n)||/\?\s*$/.test(txt)){const k=n.trim();const a=lit.get(k)||{txt,cliques:0,custo:0,vendas:0};a.cliques+=cl;a.custo+=cu;a.vendas+=vd;lit.set(k,a)}
  }
  const piso=meta>0?meta/2:0;
  const temas=[...M.values()].map(a=>{
    const cpa=a.vendas?a.custo/a.vendas:null;
    const dec=a.vendas?(meta&&cpa>meta?'c':'v'):(a.custo>0&&a.custo>=piso&&a.cliques>=5?'g':'a');
    return{...a,cpa,dec};
  }).sort((a,b)=>(b.cliques-a.cliques)||(b.custo-a.custo));
  // responder no topo: as dúvidas com 10%+ dos cliques dos termos, ou que gastam sem vender; até 3
  const topo=temas.filter(a=>a.cliques>0&&(tc&&a.cliques/tc>=.1||a.dec==='g')).slice(0,3).map(a=>a.id);
  return{temas,total:{cliques:tc,custo:tg,vendas:tv},topo,lit:[...lit.values()].sort((a,b)=>(b.cliques-a.cliques)||(b.custo-a.custo)).slice(0,8)};
}

const LEIT={
  v:['e','vende','Quem pergunta isso compra: deixa a resposta à vista e no anúncio.'],
  c:['r','vende acima da meta','Vende, mas caro: a resposta pode estar escondida ou longe do botão.'],
  g:['p','gasta sem vender','Clica e não compra: confere se a página responde essa dúvida logo no começo.'],
  a:['a','pouco dado','Ainda pouco clique pra julgar.'],
};
const LN={en:'inglês',es:'espanhol',pt:'português',de:'alemão',fr:'francês',it:'italiano',nl:'holandês',sv:'sueco',da:'dinamarquês',no:'norueguês'};
// ad(ids): títulos e descrição pras dúvidas do topo (js/duvanuncio.js); l: idioma da página do kit
export function perguntasH(R,{esc,us,fmt=String,levar=false,ad=null,l='en'}){
  if(!R||!R.temas.length)return'';
  const T=R.temas,top=R.topo.map(id=>T.find(a=>a.id===id)).filter(Boolean);
  const sl=T.slice(0,6).map(a=>`${a.sl} → #${a.anc}`).join('\n');
  const A=typeof ad==='function'&&R.topo.length?(ad(R.topo)||[]):[],nt=A.reduce((s,x)=>s+x.t.length,0),nd=A.filter(x=>x.d).length;
  return`<div class="pqs"><p><b>❓ O que as pessoas perguntam</b> <small>${fmt(T.reduce((s,a)=>s+a.termos,0))} termos com dúvida nos teus termos de pesquisa</small></p>
   <table class="pdec"><tr><th>Dúvida</th><th>cliques</th><th>gasto</th><th>vendas</th><th>leitura</th></tr>${T.map(a=>{const L=LEIT[a.dec];return`<tr><td><b>${esc(a.tit)}</b><br><small>ex.: ${esc(a.ex.slice(0,2).join(' / '))}</small></td><td>${fmt(a.cliques)}</td><td>${us(a.custo)}</td><td>${fmt(a.vendas)}${a.cpa!=null?`<br><small>${us(a.cpa)} por venda</small>`:''}</td><td><span class="dz ${L[0]}">${L[1]}</span></td></tr>`}).join('')}</table>
   ${top.length?`<p><b>Responde no começo da página:</b></p><ul class="negs">${top.map(a=>`<li><b>${esc(a.tit)}</b> ${esc(LEIT[a.dec][2])} <small>Mostra ${esc(a.dica)}. Seção #${esc(a.anc)} da página do kit.</small></li>`).join('')}</ul>`:''}
   <p class="kcsv"><button type="button" class="kbtn" data-cp="${esc(sl)}">copiar ${T.slice(0,6).length===1?'o sitelink':`os ${T.slice(0,6).length} sitelinks`} dessas dúvidas</button>${R.lit.length?` <button type="button" class="kbtn" data-cp="${esc(R.lit.map(a=>a.txt).join('\n'))}">copiar ${R.lit.length===1?'a pergunta':`as ${R.lit.length} perguntas`} pro FAQ</button>`:''}</p>
   ${levar&&R.topo.length?`<p class="kcsv"><button type="button" class="kbtn" data-pduv="${esc(R.topo.join(','))}"${levar==='ex'?' data-ex="1"':''}>🔎 abrir a página do kit por ${R.topo.length===1?'essa dúvida':'essas dúvidas'}</button> <small>atalhos no topo e as seções delas logo depois do topo</small></p>`:''}
   ${A.length?`<div class="pqad"><p><b>📣 No anúncio, a mesma pergunta</b> <small>em ${esc(LN[l]||LN.en)}, o idioma da página</small></p><ul class="negs">${A.map(x=>{const a=T.find(y=>y.id===x.id);return`<li><b>${esc(a?a.tit:x.id)}</b> ${x.t.map(t=>`“${esc(t)}”`).join(' · ')}${x.d?`<br><small>${esc(x.d)}</small>`:''}</li>`}).join('')}</ul>
    <p class="kcsv"><button type="button" class="kbtn" data-cp="${esc([...A.flatMap(x=>x.t),...A.map(x=>x.d).filter(Boolean)].join('\n'))}">copiar ${nt===1?'o título':`os ${nt} títulos`}${nd?` e ${nd===1?'a descrição':`as ${nd} descrições`}`:''}</button></p>
    <p class="cnote">Quem busca uma dúvida e vê a mesma pergunta no anúncio clica mais, e o Google mede isso na relevância do anúncio. Põe esses no lugar dos títulos que o Google quase não mostra, no máximo 2 ou 3 por vez, e anota em “Uma mudança por vez”. O anúncio tem até 15 títulos e 4 descrições.</p></div>`:''}
   ${R.lit.length?`<p class="cnote">Perguntas que as pessoas digitaram: ${R.lit.slice(0,5).map(a=>`“${esc(a.txt)}” <small>(${fmt(a.cliques)} ${a.cliques===1?'clique':'cliques'}${a.vendas?`, ${fmt(a.vendas)} ${a.vendas===1?'venda':'vendas'}`:''})</small>`).join(' · ')}. Viram perguntas do FAQ com a resposta do produtor.</p>`:''}
   <p class="cnote">Um termo pode cair em mais de uma dúvida. Os sitelinks levam pras seções da página de review do kit; se a tua página é outra, troca o #. Responde só com o que o produtor e o rótulo dizem, sem prometer resultado.</p></div>`;
}
export const PQS_CSS='.pqs{margin:.8em 0}.pqs td small{opacity:.75}.pqad{margin:.6em 0}.pqad li small{opacity:.8}';
