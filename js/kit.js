// Kit pra Google Ads: risco do nome, palavras-chave, titulos e descricoes.
import {S,ALVOS} from './state.js';
import {$,esc,fmt,nf,usd,cname,listPt,load,save,toast,fmtData} from './util.js';
import {sinalPais,perTxt,ofertas} from './stats.js?v=14';
import {checar,htmlChecagem} from './checador.js?v=4';
import {caixaRadar,ligarRadar} from './radar.js?v=5';
import {caixaConversoes,ligarConversoes} from './conversoes.js?v=27';
import {caixaPrevia,ligarPrevia} from './previa.js?v=3';
import {recursos,caixaRecursos,textoRecursos,linhasRecursos} from './recursos.js?v=3';
import {caixaPagina,ligarPagina,idiomaInicial,carregarFicha,dadosDe} from './pagina.js?v=41';
import {recursoPreco,caixaPreco} from './preco.js?v=26';
import {nomeEmpresa,caixaNome,resultadoNome} from './nomeemp.js?v=1';
import {ANUNCIO,IDIOMA_ADS} from './idioma/anuncio.js?v=1';
import {palavrasLocais,negativasLocais,NOME_LINGUA} from './idioma/palavras.js?v=2';
import {riscoNome} from './nomes.js?v=1';
import {caixaKit as caixaMarca,linhaKit as linhaMarca,marcaDe} from './marca.js?v=3';
import {checkoutTroca,precoTroca} from './produtor.js?v=3';
import {caixaAntes,ligarAntes} from './antes.js?v=5';
import {caixaForca} from './forca.js?v=3';
import {bloqueadaPor} from './negativas.js?v=2';
import {brutasDe,filtrarComunidade,blocoNegComu,ligarNegComu,carregarNegComu,palavrasBrutasDe,filtrarPalavras,blocoPalComu} from './negcomu.js?v=2';
import {ONDE_DESLIGA} from './autoaplic.js?v=1';
import {PAIS_EN} from './prevoo.js?v=28';
import {caixaSubir,ligarSubir,subirLigado} from './subirconta.js?v=25';
import {cpcInicial,lanceTxt} from './lancereal.js?v=1';
import {carregarComunidade} from './comunidade.js?v=1';

// Nome como o robo grava a palavra-chave (so letras, numeros, espaco, ' & -): "Mino+" vira "mino".
// Sem isto o risco do nome e as sugestoes saiam com "+" e nao batiam com as palavras medidas.
export const nomeKw=n=>String(n||'').toLowerCase().replace(/[^a-z0-9'&\- ]+/g,' ').split(/\s+/).filter(Boolean).slice(0,10).join(' ');

export function titulos(n,idioma='en'){
  const y=new Date().getFullYear();
  const A=ANUNCIO[idioma];
  // até 15 títulos distintos e 4 descrições, o máximo do anúncio responsivo (o Google mede a força por isso, js/forca.js)
  if(A){const t=A.t(n,y).filter(x=>x.length<=30);return{t:juntar([...t,n],A.g),d:A.d(n).filter(x=>x.length<=90).slice(0,4)}}
  const T=[`${n} Review`,`${n} Review ${y}`,`${n} Honest Review`,`Is ${n} Worth It?`,`Is ${n} Legit?`,`${n}: Pros and Cons`,`${n} Customer Reviews`,`Before You Buy ${n}`,`${n} Ingredients & Price`,`Where to Buy ${n}`,`Compare ${n} Prices`,`${n} Reviews: Read First`,n];
  const D=[`Independent ${n} review: ingredients, price, refund policy and what customers report.`,
    `Read this before you buy ${n}. Pros, cons, pricing and where to find the real product.`,
    `We looked at ${n}'s ingredients, price and refund policy. See the full breakdown here.`,
    `Thinking about ${n}? Compare prices, bundles and the refund policy in one place.`,
    `Honest ${n} review with pros and cons. No hype, just the facts before you decide.`,
    `${n} explained: what is inside, how it is used and how much it costs. Read more.`,
    // versões curtas e sem o nome: nome comprido não deixa o anúncio sem descrição (o Google pede 2 a 4)
    `Independent ${n} review: ingredients, price and refund policy.`,
    `Read this before you buy ${n}: pros, cons and prices.`,
    `${n}: ingredients, price and refund policy in one place.`,
    `Compare ${n} prices, bundles and the refund policy here.`,
    'Independent review: ingredients, price, refund policy and what customers report.',
    'Read this before you buy. Pros, cons, pricing and where to find the real product.',
    'We looked at the ingredients, price and refund policy. See the full breakdown here.',
    'Compare prices, bundles and the refund policy in one place before you decide.'];
  const G=['Independent Review','Pros and Cons','Read Before You Buy','Prices and Refund Policy','Ingredients Explained','Where to Buy'];
  return {t:juntar(T,G),d:D.filter(x=>x.length<=90).slice(0,4)};
}
// títulos com o nome primeiro, mas sempre com espaço pros gerais (preço, reembolso, prós e contras): variedade
function juntar(com,gen){
  const C=unicos(com.filter(x=>x.length<=30)),G=unicos(gen.filter(x=>x.length<=30)),g=G.slice(0,6);
  return unicos([...C.slice(0,15-g.length),...g,...C.slice(15-g.length)]).slice(0,15);
}
// tira repetido sem olhar caixa nem espaço (o Google conta "Review" e "review" como o mesmo título)
function unicos(L){const v=new Set();return L.filter(x=>{const k=String(x).toLowerCase().replace(/\s+/g,' ').trim();if(v.has(k))return false;v.add(k);return true})}
// Negativas pra campanha de pesquisa de produto: quem quer loja, quem ja comprou e quem nao compra.
export const NEGATIVAS=['amazon','walmart','ebay','costco','target','cvs','walgreens','gnc','aliexpress','free sample','pdf','reddit','youtube','tiktok','lawsuit','cancel','customer service','phone number','login','track order','affiliate','clickbank','jobs','recipe','homemade'];
// URL da página de review que o cliente usou em cada produto (só neste navegador), pra campanha do Editor
if(S.fixaDom==null)S.fixaDom=load('zs_fixadom',true)!==false;
if(!S.kitUrl){const v=load('zs_kiturl',{});S.kitUrl=v&&typeof v==='object'&&!Array.isArray(v)?v:{}}
// Intenção de cada palavra (como os rótulos de intenção das ferramentas de palavra-chave gringas):
// quem já comprou vira negativa; compra e pesquisa são o fundo do funil do afiliado.
const INT=[
  ['j','⛔ já comprou','Cliente atual (login, reembolso, cancelar, rastrear): não compra de novo pelo teu anúncio. Vira negativa.',/\b(login|log in|my account|cancel|cancellation|customer service|phone number|contact|track order|tracking|unsubscribe|refund request|get (?:a |my )?refund|return label)\b/],
  ['c','🛒 compra','Pronto pra comprar: preço, onde comprar, desconto, site.',/\b(buy|order|price|prices|pricing|cost|discount|coupon|promo|deal|deals|sale|cheap|where to buy|official|website|shop|purchase|bottles?|free shipping)\b/],
  ['p','🔍 pesquisa','Comparando antes de comprar: review, funciona, é confiável. Fundo do funil pro afiliado.',/\b(reviews?|legit|scam|works?|working|results?|vs|versus|complaints?|worth|honest|real|testimonials?|before and after|side effects?|safe|fda|consumer reports?|ratings?|refund policy|money back|guarantee)\b/],
  ['i','ℹ️ informação','Curiosidade: ingredientes, o que é, como usar. Converte menos.',/\b(ingredients?|what is|how to|how does|dosage|label|benefits|contains|formula)\b/],
];
export function intencao(k,puro){
  for(const[c,r,d,rx]of INT)if(rx.test(k))return[c,r,d];
  const resto=k.replace(puro,'').replace(/\b(supplement|supplements|pills?|capsules?|gummies|drops|powder|tablets?|formula)\b/g,'').trim();
  return resto?null:['n','🏷️ nome','Buscou só o nome: pode ser comprador ou curioso. Com nome confuso, evite.'];
}
export const kwFmt=k=>S.fmtKw==='exata'?`[${k}]`:S.fmtKw==='frase'?`"${k}"`:k;

// [classe, rotulo, texto] ou null quando ainda nao ha palavras medidas.
function riscoDoNome(n,m,pal){
  const puro=nomeKw(n);
  if(m.nome_confuso)return['a','Alto',m.nome_alerta||'O Google mistura esse nome com outra busca. Use só palavras com review/buy.'];
  const rn=riscoNome(n);if(rn)return['a','Alto',rn.txt];   // nome de categoria ou quase igual a outra coisa muito buscada (js/nomes.js)
  if(!pal.length)return null;
  const soma={};for(const r of pal){soma[r.palavra]=(soma[r.palavra]||0)+(r.volume||0)}
  const base=soma[puro]||0,mods=Object.entries(soma).filter(([k])=>k!==puro).reduce((a,[,v])=>a+v,0);
  if(base>=1000&&mods<base*.05)return['m','Médio',`"${n}" sozinho tem bem mais busca que "${n} review/buy". Pode ter gente procurando outra coisa: comece pelas palavras com review e buy e acompanhe os termos de pesquisa.`];
  return['b','Baixo','Quem busca esse nome está procurando o produto mesmo.'];
}

/* ---------- campanha pronta pro Google Ads Editor ---------- */
// Planilha que o Google Ads Editor importa (Conta → Importar → Do arquivo): campanha de pesquisa PAUSADA,
// um grupo de anúncios, cada palavra em [exata] e "frase", as negativas na campanha e, com a URL da página de
// review, o anúncio responsivo com os títulos e descrições do kit e os sitelinks da campanha (colunas da ajuda do Editor:
// Campaign, Link text, Description line 1 e 2, Final URL), cada um numa seção da página (#ingredients…), e as frases
// de destaque (coluna Callout text). Sai em UTF-16 com tabulação, o formato
// "Texto Unicode" que a ajuda do Editor recomenda (abre certo no Windows e no Mac).
const COLS=['Campaign','Campaign Type','Networks','Budget','Budget type','Campaign Status','Location','Ad Group','Max CPC','Ad Group Status','Keyword','Criterion Type','Ad type',
  ...Array.from({length:15},(_,i)=>`Headline ${i+1}`),'Headline 1 position',...Array.from({length:4},(_,i)=>`Description ${i+1}`),'Final URL','Path 1','Link text','Description line 1','Description line 2','Callout text'];
const limpa=v=>String(v??'').replace(/[\t\r\n]+/g,' ').trim();
// Título com o endereço do site (sem www), pra fixar na posição 1: o Google recomenda pra anunciante novo ou pouco
// conhecido deixar claro quem anuncia (política "Exibição limitada de anúncios", support.google.com/adspolicy/answer/13889491).
// Vazio quando a URL não é https ou o endereço passa dos 30 caracteres do título.
export function tituloDominio(url){
  const m=/^https:\/\/([^\s/:?#]+)/i.exec(String(url||'').trim());if(!m)return'';
  const h=m[1].toLowerCase().replace(/^www\./,'');
  return h.includes('.')&&h.length<=30?h:'';
}
export function planilhaEditor({nome,pais,kws,negs,titulos:T,descricoes:D,url,orc,cpc,sitelinks:SL,frases:FD,fixaDom}){
  const camp=`ZenSpy · ${limpa(nome)}${pais?' · '+pais:''}`.slice(0,120),grupo=`${limpa(nome)} review`.slice(0,120);
  const L=[],lin=o=>L.push(COLS.map(c=>limpa(o[c])));
  lin({Campaign:camp,'Campaign Type':'Search',Networks:'Google search',Budget:(+orc>0?+orc:10).toFixed(2),'Budget type':'Daily','Campaign Status':'Paused'});
  if(PAIS_EN[pais])lin({Campaign:camp,Location:PAIS_EN[pais]});   // país na própria campanha: cópia em massa no Editor costuma perder o local
  lin({Campaign:camp,'Ad Group':grupo,'Max CPC':+cpc>0?(+cpc).toFixed(2):'','Ad Group Status':'Enabled'});
  const vistas=new Set();
  for(const k of kws){const kk=limpa(k).toLowerCase();if(!kk||vistas.has(kk)||bloqueadaPor(kk,negs))continue;vistas.add(kk);   // palavra que a própria negativa bloqueia não vai: nunca apareceria
    for(const t of['Exact','Phrase'])lin({Campaign:camp,'Ad Group':grupo,Keyword:kk,'Criterion Type':t})}
  for(const k of negs)lin({Campaign:camp,Keyword:limpa(k),'Criterion Type':'Campaign negative'});
  const u=String(url||'').trim();
  if(/^https:\/\/[^\s/]+\.[^\s]+$/i.test(u)){
    const ad={Campaign:camp,'Ad Group':grupo,'Ad type':'Responsive search ad','Final URL':u,'Path 1':'review'};
    const dom=fixaDom?tituloDominio(u):'';
    // com o domínio fixado: ele vira o título 1 (posição 1, coluna "Headline 1 position") e os outros ficam soltos
    (dom?[dom,...T.filter(x=>x.toLowerCase()!==dom)]:T).filter(x=>x.length<=30).slice(0,15).forEach((x,i)=>ad[`Headline ${i+1}`]=x);
    if(dom)ad['Headline 1 position']='1';
    D.filter(x=>x.length<=90).slice(0,4).forEach((x,i)=>ad[`Description ${i+1}`]=x);
    lin(ad);
    const base=u.replace(/#.*$/,'');
    for(const s of(SL||[]))if(s&&s.t&&s.a)lin({Campaign:camp,'Link text':s.t,'Description line 1':s.d1,'Description line 2':s.d2,'Final URL':`${base}#${s.a}`});
  }
  // frases de destaque no nível da campanha (coluna "Callout text" da ajuda do Editor); não dependem da URL
  for(const c of(FD||[])){const x=limpa(c);if(x&&x.length<=25)lin({Campaign:camp,'Callout text':x})}
  return[COLS,...L].map(r=>r.join('\t')).join('\r\n')+'\r\n';
}
// A mesma campanha do arquivo do Editor, mas como plano pro Script da conta criar sozinho (js/subirconta.js):
// campanha de pesquisa PAUSADA, um grupo, cada palavra em exata e frase, as negativas, o anúncio responsivo, os
// sitelinks e as frases de destaque. Orçamento e lance na moeda da conta. Sem URL https não tem anúncio, então
// não tem plano. A função zenspy-gestor confere tudo de novo antes de entregar.
export const PAISES_CONTA=['US','GB','CA','AU','NZ','IE'];
export function planoCampanha({nome,pais,idioma='en',kws,negs,titulos:T,descricoes:D,url,orc,cpc,moeda='USD',sitelinks:SL,frases:FD,fixaDom}){
  const u=String(url||'').trim();
  if(!/^https:\/\/[^\s/]+\.[^\s]+$/i.test(u))return{erro:'Põe a URL da tua página de review (com https://): sem ela a campanha sobe sem anúncio.'};
  if(!PAISES_CONTA.includes(pais))return{erro:pais?'Esse país ainda não sobe direto pela conta. Usa o arquivo do Google Ads Editor.':'Ainda não tem um país bom pra este produto na coleta. Usa o arquivo do Google Ads Editor e escolhe o país lá.'};
  const o=Math.round((+orc||0)*100)/100,c=Math.round((+cpc||0)*100)/100;
  if(!(o>0))return{erro:'Põe o orçamento por dia.'};
  if(!(c>0)||c>o)return{erro:'Põe o lance máximo por clique (maior que zero e até o orçamento do dia).'};
  const nomeC=`ZenSpy · ${limpa(nome)}${pais?' · '+pais:''}`.slice(0,120),grupo=`${limpa(nome)} review`.slice(0,120);
  const P=[],vistas=new Set();
  for(const k of kws||[]){const kk=limpa(k).toLowerCase().replace(/[[\]"+]/g,' ').replace(/\s+/g,' ').trim().slice(0,80);
    if(!kk||vistas.has(kk)||bloqueadaPor(kk,negs||[]))continue;vistas.add(kk);P.push({t:kk,m:'EXACT'},{t:kk,m:'PHRASE'});if(P.length>=160)break}
  if(!P.length)return{erro:'Nenhuma palavra sobrou depois das negativas.'};
  const dom=fixaDom?tituloDominio(u):'';
  const tit=[...new Set((dom?[dom,...(T||[]).filter(x=>x.toLowerCase()!==dom)]:(T||[])).map(limpa).filter(x=>x&&x.length<=30))].slice(0,15);
  const des=[...new Set((D||[]).map(limpa).filter(x=>x&&x.length<=90))].slice(0,4);
  if(tit.length<3||des.length<2)return{erro:'O anúncio precisa de pelo menos 3 títulos e 2 descrições.'};
  const base=u.replace(/#.*$/,'');
  const sl=(SL||[]).filter(s=>s&&s.t&&s.a).slice(0,8).map(s=>({t:limpa(s.t).slice(0,25),d1:limpa(s.d1).slice(0,35),d2:limpa(s.d2).slice(0,35),u:`${base}#${s.a}`}));
  const co=(FD||[]).map(limpa).filter(x=>x&&x.length<=25).slice(0,10);
  return{plano:{v:1,nome:nomeC,grupo,pais,idioma:ANUNCIO[idioma]||idioma==='en'?idioma:'en',moeda:/^[A-Z]{3}$/.test(moeda)?moeda:'USD',orc:o,cpc:c,url:u,path1:'review',
    kws:P,negs:[...new Set((negs||[]).map(x=>limpa(x).toLowerCase().slice(0,80)).filter(Boolean))].slice(0,200),tit,fixa:!!dom,des,sl,co}};
}
function baixarUtf16(txt,arquivo){
  const b=new Uint8Array(2+txt.length*2);b[0]=0xFF;b[1]=0xFE;
  for(let i=0;i<txt.length;i++){const c=txt.charCodeAt(i);b[2+i*2]=c&255;b[3+i*2]=c>>8}
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([b],{type:'text/csv;charset=utf-16le'}));a.download=arquivo;
  document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000);
}

export function renderKit(n,s,X){
  const m=S.meta[n]||{};const puro=nomeKw(n);
  const risco=riscoDoNome(n,m,X.pal);
  const kws={};for(const r of X.pal){const k=kws[r.palavra]||(kws[r.palavra]={vol:0,cpc:0,cpcUS:null});k.vol+=r.volume||0;if(r.pais==='US'&&r.cpc_alto)k.cpcUS=[r.cpc_baixo,r.cpc_alto];k.cpc=Math.max(k.cpc,+r.cpc_alto||0)}
  const lista=Object.entries(kws).filter(([k])=>!(m.nome_confuso&&k===puro)).sort((a,b)=>b[1].vol-a[1].vol);
  if(!lista.some(([k])=>k.includes('review')))lista.push([`${puro} review`,{vol:null}]);
  const sug=[`${puro} price`,`${puro} where to buy`,`${puro} ingredients`,`does ${puro} work`].filter(k=>!kws[k]);
  const itg=k=>{const it=intencao(k,puro);return it?`<span class="kint ${it[0]}" title="${esc(it[2])}">${esc(it[1])}</span>`:''};
  const bq=k=>{const b=bloqueadaPor(k,NEGATIVAS);return b?`<span class="tag" title="A negativa ${esc(b.txt)} bloqueia essa busca, então ela não vai pro arquivo do Editor. Se quiser essa palavra, tira a negativa.">⛔ negativa ${esc(b.txt)}</span>`:''};
  const kwRows=lista.map(([k,v])=>`<tr><td>${esc(kwFmt(k))}${itg(k)}${bq(k)}</td><td>${v.vol==null?'—':fmt(v.vol)+'/mês'}</td><td>${v.cpcUS?'US$ '+usd(v.cpcUS[0]||0)+'–'+usd(v.cpcUS[1]):'—'}</td></tr>`).join('')
    +sug.map(k=>`<tr class="sug"><td>${esc(kwFmt(k))}${itg(k)}<span class="tag">sugestão</span></td><td>—</td><td>—</td></tr>`).join('');
  // quanto da busca medida e de quem esta comprando ou comparando (fundo do funil)
  const volT=lista.reduce((a,[,v])=>a+(v.vol||0),0),volF=lista.reduce((a,[k,v])=>{const it=intencao(k,puro);return a+(it&&(it[0]==='c'||it[0]==='p')?(v.vol||0):0)},0);
  const fundo=volT>=100?`<p class="kfun">🎯 <b>${Math.round(volF/volT*100)}%</b> da busca medida é de quem está comprando ou comparando (🛒 compra + 🔍 pesquisa). O resto é só o nome ou curiosidade.</p>`:'';
  const todas=[...lista.map(([k])=>k),...sug].filter(k=>!bloqueadaPor(k,NEGATIVAS)).map(kwFmt).join('\n');
  // so paises com selo bom (Vale testar / Livre / Com cautela), do mais folgado pro menos
  const t=s.rows.filter(r=>!r.isN&&ALVOS.includes(r.cc)&&['Vale testar','Livre','Com cautela'].includes(sinalPais(r)[1])).sort((p,q)=>q.per-p.per);
  const paises=t.slice(0,2).map(r=>`${cname(r.cc)} (${perTxt(r)}${r.cpc?', CPC ~US$ '+usd(r.cpc):''})`);
  // configuracao sugerida pra subir a campanha (1 pais por campanha)
  const p1=t[0];
  // anuncio no idioma da pagina de review (o seletor da caixa da pagina troca os dois juntos)
  let idi=idiomaInicial(n,p1&&p1.cc);
  let{t:T,d:D}=titulos(n,idi),R=recursos(undefined,idi);
  // palavras de fundo de funil no idioma da pagina (alemao, espanhol...): o robo mede so em ingles, entao vao sem medida
  const locaisDe=()=>palavrasLocais(puro,idi,m.tipo==='ecommerce').filter(k=>!kws[k]&&!bloqueadaPor(k,NEGATIVAS));
  // negativas no idioma da página (grátis, kostenlos, loja do país); fica de fora a que bloquear palavra do kit
  const negsLocDe=()=>{const ks=[...lista.map(([k])=>k),...sug,...locaisDe()];return negativasLocais(idi).filter(g=>!NEGATIVAS.includes(g)&&!ks.some(k=>bloqueadaPor(k,[g])))};
  // negativas que 3+ assinantes já puseram nesse produto depois de pagar clique sem venda (ideia 101)
  // buscas que venderam pra 3+ assinantes nesse produto (ideia 102)
  const palsComuR=()=>filtrarPalavras(palavrasBrutasDe(n),{kws:[...lista.map(([k])=>k),...sug,...locaisDe()],negs:[...NEGATIVAS,...negsLocDe()],nome:puro});
  const palsComuDe=()=>palsComuR().map(r=>r.termo);
  const negsComuDe=()=>filtrarComunidade(brutasDe(n),{base:[...NEGATIVAS,...negsLocDe()],kws:[...lista.map(([k])=>k),...sug,...locaisDe(),...palsComuDe()],nome:puro});
  const negsDe=()=>[...NEGATIVAS,...negsLocDe(),...negsComuDe().map(r=>r.neg)];
  // meta do CPA desejado: 60% da comissao, o exemplo da Operacao dos Campeoes (cap. 2 e 5)
  const pay=+m.payout||0,metaCpa=pay?Math.round(pay*.6):0;
  const cfgDe=()=>[['Tipo','Pesquisa. Desmarca Parceiros de pesquisa e Rede de Display.'],
    ['Local',`${p1?cname(p1.cc):'um país Tier 1 por campanha'}, com a opção de local "Presença" (só quem está no país).`],
    ['Idioma',`${IDIOMA_ADS[idi]||'inglês'}, o mesmo do anúncio e da página.`],
    ['Lance',`CPA desejado com a meta em ${metaCpa?`US$ ${metaCpa} (60% da comissão de US$ ${pay%1?usd(pay):fmt(pay)})`:'60% da comissão'}, nunca acima do empate. Se a venda ainda não chega no Google, ou o orçamento do dia é bem menor que a meta, começa com Maximizar cliques e limite de CPC${p1&&p1.cpc?` perto de US$ ${usd(p1.cpc)} (o CPC medido)`:''} e troca pro CPA desejado quando a venda chegar.${(t=>t?' '+t:'')(lanceTxt(n,p1&&p1.cc,p1&&p1.cpc))}`],
    ['Orçamento',`o da Conta do teste, ali em cima. No CPA desejado, de preferência uns ${metaCpa?`US$ ${metaCpa}`:'1 meta'} por dia ou mais.`],
    ['Palavras','as da lista, em [exata] e "frase", mais as negativas.'],
    ['AI Max para Pesquisa','desligado. É opcional, mas o Google costuma sugerir ligar: ele abre a campanha pra buscas largas, fora de quem procura o produto pelo nome.'],
    ['Recursos criados automaticamente','desligados, pra rodar só os textos que você escreveu. Na campanha: Configurações → Recursos criados automaticamente → Desativado (usar só os recursos que eu forneço). Na conta: Recursos → Associações → ⋮ → Recursos automáticos no nível da conta → Configurações avançadas, desliga sitelinks, frases de destaque, snippets e imagens dinâmicas. Ligados, o Google tira frases e fotos da tua página e da do produtor (depoimento, antes e depois, promessa) e monta anúncio que pode ser reprovado.'],
    ['Recomendações automáticas','desligadas, pro teste rodar do jeito que você montou. '+ONDE_DESLIGA],
    ['Anúncio','os títulos e descrições daqui, com a tua página de review como URL final.'],
    ['Conta nova','o Google pode limitar a exibição dos anúncios de quem ainda não tem histórico e cita a marca de outro (Exibição limitada de anúncios). Pra deixar claro quem anuncia: o endereço do teu site fixo no título 1 (o arquivo do Editor já sai assim), a verificação do anunciante completa e a página dizendo que é uma review independente, não o fabricante.']];
  const kitTxtDe=cfg=>[`ZenSpy · ${n}`,paises.length?`Países pra começar: ${listPt(paises)}`:'',risco?`Risco do nome: ${risco[1]}`:'',linhaMarca(m),'',`Palavras-chave:`,[todas,...locaisDe().map(kwFmt)].filter(Boolean).join('\n'),'',`Palavras negativas:`,negsDe().join('\n'),'',`Títulos:`,T.join('\n'),'',`Descrições:`,D.join('\n'),'',textoRecursos(R),'',`Configuração sugerida:`,cfg.map(([k,v])=>`${k}: ${v}`).join('\n')].filter((x,i,a)=>x!==''||a[i-1]!=='').join('\n');
  const btnCp=(txt,rot)=>`<button type="button" class="kbtn" data-cp="${esc(txt)}">${rot}</button>`;
  const li=(x,max)=>`<li><span>${esc(x)}</span><small>${x.length}/${max} ${btnCp(x,'copiar')}</small></li>`;
  const caixa=(h,corpo)=>`<div class="kbox"><h4>${h}</h4>${corpo}</div>`;
  const htmlLocais=()=>{const L=locaisDe();if(!L.length)return'';const lng=NOME_LINGUA[idi]||'';
    return caixa(`Palavras em ${esc(lng)} ${btnCp(L.map(kwFmt).join('\n'),'copiar todas')}`,`<p class="cnote">🗣️ ${L.length} palavras de quem está comprando ou comparando, em ${esc(lng)}, o idioma da página e dos anúncios. O robô mede as buscas em inglês, então estas vão sem medida: confere no Planejador de palavras-chave do Google antes de subir e tira a que não tiver busca. Elas entram no arquivo do Editor junto com as outras; voltando a página pro inglês, saem.</p><ul class="negs">${L.map(k=>`<li>${esc(kwFmt(k))} <span class="tag">sem medida</span></li>`).join('')}</ul>`)};
  const htmlNegs=()=>{const L=negsLocDe(),lng=L.length?NOME_LINGUA[idi]||'':'';
    return caixa(`Palavras negativas ${btnCp(negsDe().join('\n'),'copiar todas')}`,`<p>Corta quem procura loja (Amazon, Walmart…), quem já comprou (cancelar, rastrear pedido) e quem não compra (vídeo, receita caseira, vaga de afiliado). Revisa antes de subir: se o produto vende na Amazon, tira "amazon".</p>${lng?`<p class="cnote">🗣️ Mais ${L.length} em ${esc(lng)}, o idioma da página e dos anúncios: quem busca de graça, feito em casa, a loja do país ou já comprou. Elas entram no arquivo do Editor junto com as outras; voltando a página pro inglês, saem.</p>`:''}<ul class="negs">${NEGATIVAS.map(k=>`<li>${esc(k)}</li>`).join('')}${L.map(k=>`<li>${esc(k)} <span class="tag">em ${esc(lng)}</span></li>`).join('')}</ul>${blocoNegComu(negsComuDe())}`)};
  const pintarNeg=()=>{const kp=$('kPalC');if(kp)kp.innerHTML=blocoPalComu(palsComuR(),kwFmt);const kn=$('kNeg');if(!kn)return;kn.innerHTML=htmlNegs();ligarNegComu(()=>{carregarNegComu(n).then(()=>{if(S.aberto===n)pintarNeg()})})};
  // oferta sem brand bidding (a rede proibe anunciar no nome): o nome fica so pra medir a procura; o anuncio vai
  // pelas palavras do nicho que a rede indicar na nota da oferta ("palavras do nicho: a, b, c")
  const semBrand=/brand/i.test((ofertas(m)[0]||{}).restricoes||'');
  const notaNicho=semBrand?(ofertas(m).map(o=>(o&&o.obs)||'').find(t=>/palavras do nicho:/i.test(t))||''):'';
  const kwNicho=(notaNicho.match(/palavras do nicho:\s*(.+)$/i)||['',''])[1].split(',').map(x=>x.trim().replace(/\.$/,'')).filter(Boolean);
  if(kwNicho.length&&!kwNicho.some(k=>/review/i.test(k)))kwNicho.push(`${kwNicho[1]||kwNicho[0]} review`);
  const avisoBrand=semBrand?caixa('⚠ Sem brand bidding',`<p>A rede não deixa anunciar no nome desse produto. As palavras e os títulos com o nome, aqui embaixo, servem pra medir a procura, não pra anunciar: vai de palavras do nicho e confirma com o gerente antes de subir a campanha.</p>${kwNicho.length?`<p class="kniche">Palavras do nicho que a rede indica ${btnCp(kwNicho.join('\n'),'copiar todas')}</p><ul class="negs">${kwNicho.map(k=>`<li>${esc(k)}</li>`).join('')}</ul>`:''}`):'';
  // recurso de preço: pacotes da ficha (ou do Ajustar dados da página) no idioma do anúncio
  const htmlPreco=()=>{const f=(S.ficha||{})[n];if(f===undefined)return'';
    return caixaPreco(recursoPreco(dadosDe(f,S.pgLink&&S.pgLink[n]),idi,S.kitUrl&&S.kitUrl[n]||''),{prc:precoTroca(n),fmtData})};
  const pintarPreco=()=>{const el=$('kPreco');if(el)el.innerHTML=htmlPreco()};
  // nome da empresa: sai do domínio da review (o que está no campo agora) ou do nome verificado
  if(typeof S.nomeVer!=='string'){const v=load('zs_nomever','');S.nomeVer=typeof v==='string'?v:''}
  const urlAgora=()=>{const u=$('kUrl');return u?u.value:(S.kitUrl&&S.kitUrl[n]||'')};
  const pintarNome=()=>{const el=$('kNomeR');if(el)el.innerHTML=resultadoNome(nomeEmpresa(urlAgora(),n,S.nomeVer))};
  const blocoAds=()=>{const cfg=cfgDe(),kitTxt=kitTxtDe(cfg),fora=idi!=='en'?`<p class="cnote">Anúncio em ${esc(IDIOMA_ADS[idi])}, no idioma da página de review. Troca o idioma na caixa da página, aqui embaixo, e o anúncio troca junto.</p>`:'';
   return caixa(`Kit completo ${btnCp(kitTxt,'copiar tudo')}`,`<p>Países, palavras, negativas, títulos, descrições, sitelinks e configuração num texto só, pra colar no Google Ads Editor, no bloco de notas ou mandar pra alguém.</p>`)
   +caixa(`Títulos (até 30) ${btnCp(T.join('\n'),'copiar todos')}`,`${fora}<ul class="cp">${T.map(x=>li(x,30)).join('')}</ul>`)
   +caixa(`Descrições (até 90) ${btnCp(D.join('\n'),'copiar todas')}`,`<ul class="cp">${D.map(x=>li(x,90)).join('')}</ul>
     <p style="margin-top:10px">Sem promessa de cura, resultado garantido ou "site oficial": tudo dentro das regras de saúde do Google Ads. Use com uma página de review sua.</p>`)
   +caixaForca(n,T,D,esc)
   +caixaRecursos(R)
   +`<div id="kPreco">${htmlPreco()}</div>`
   +caixaNome(nomeEmpresa(S.kitUrl&&S.kitUrl[n]||'',n,S.nomeVer))
   +(semBrand?'':caixaPrevia(T,D,S.kitUrl&&S.kitUrl[n]||'',R))
   +caixa('Configuração sugerida pra começar',`<ul class="cfg">${cfg.map(([k,v])=>`<li><b>${esc(k)}:</b> <span${k==='Lance'?' id="kLance"':''}>${esc(v)}</span></li>`).join('')}</ul>`);};
  $('dKit').innerHTML=avisoBrand+caixaMarca(n,m,esc)+(X.pal.length||s.tot?'':`<div class="kbox"><p>As palavras e o CPC aparecem depois que o robô medir esse produto.</p></div>`)
   +(risco?caixa('Risco do nome confundir',`<p><span class="risk ${risco[0]}">${risco[1]}</span>${esc(risco[2])}</p>`):'')
   +(paises.length?caixa('Países pra começar',`<p>${esc(listPt(paises))}.</p>`):'')
   +(X.pal.length?caixa(`Palavras-chave <span><button type="button" class="kbtn" data-kf="exata" aria-pressed="${S.fmtKw==='exata'}">[exata]</button> <button type="button" class="kbtn" data-kf="frase" aria-pressed="${S.fmtKw==='frase'}">"frase"</button> ${btnCp(todas,'copiar todas')}</span>`,
      `${fundo}<table class="kw"><tr><td></td><td>buscas (Tier 1)</td><td>CPC topo EUA</td></tr>${kwRows}</table>`):'')
   +(semBrand?'':`<div id="kKwL">${htmlLocais()}</div>`)
   +`<div id="kPalC">${blocoPalComu(palsComuR(),kwFmt)}</div>`
   +`<div id="kNeg">${htmlNegs()}</div>`
   +(semBrand||!lista.length?'':caixa('Campanha pronta pro Google Ads Editor',`<p>Não é planilha pra abrir: é a campanha inteira num arquivo pro <b>Google Ads Editor</b>, o programa gratuito do Google que monta campanhas no teu computador e sobe pra conta. Em vez de criar tudo na mão, entram de uma vez a campanha de pesquisa, o grupo de anúncios, as palavras em [exata] e "frase", as negativas e, com a URL da tua review, o anúncio com os títulos e descrições daqui e os sitelinks. As frases de destaque entram sempre.</p>
     <ol style="margin:8px 0 10px;padding-left:20px"><li>Baixa o arquivo no botão aqui embaixo (ele termina em .csv, o formato que o Editor lê; não precisa abrir).</li><li>No Editor, abre a tua conta e vai em <b>Conta → Importar → Do arquivo…</b> e escolhe o arquivo.</li><li>Clica em <b>Importar</b> e depois em <b>Manter as mudanças propostas</b>.</li><li>Confere o lance (o do item Lance, aqui em cima), o país, o idioma e o orçamento, e publica a conta pelo Editor.</li></ol>
     <label class="kurl">URL da tua página de review <small>(opcional: sem ela, o anúncio fica de fora)</small><input id="kUrl" type="url" inputmode="url" placeholder="https://teusite.com/review" autocomplete="off" value="${esc(S.kitUrl&&S.kitUrl[n]||'')}"></label>
     <label class="kfix"><input type="checkbox" id="kFix"${S.fixaDom?' checked':''}> Conta nova ou com pouco histórico: fixar o endereço do teu site no título 1 <small>(o Google recomenda pra mostrar quem anuncia e não limitar o anúncio; os outros títulos ficam soltos)</small></label>
     <p class="kcsv"><button type="button" class="kbtn" id="kCsv">⬇ baixar campanha pro Google Ads Editor</button></p>${subirLigado()?caixaSubir():''}
     <p class="cnote">Depois de importar, confere no Editor o país${p1?` (${esc(cname(p1.cc))})`:''}, o idioma (<span id="kIdN">${esc(IDIOMA_ADS[idi]||'inglês')}</span>) e o orçamento de US$ ${esc(fmt(S.orc||10))}/dia. A campanha entra pausada: nada roda antes de você ativar. Confere também que o AI Max para Pesquisa ficou desligado. Os sitelinks levam pras seções da página de review que o ZenSpy gera (#ingredients, #price…); se a tua página é outra, ajusta os links no Editor.</p>`))
   +`<div id="kAds">${blocoAds()}</div>`
   +caixaPagina(n,p1&&p1.cc)
   +caixaRadar(n)
   +caixaConversoes()
   +caixa('Checador de política do Google Ads',`<p>Cola aqui os teus títulos, descrições ou frases da tua página de review, uma por linha. O ZenSpy marca o que costuma reprovar anúncio de saúde ou derrubar conta e sugere a troca. O texto não sai do teu navegador.</p>
     <label class="kurl"><span class="sr">Texto pra checar</span><textarea id="kChkT" rows="5" placeholder="Cures joint pain fast!&#10;Official Site - 70% Off&#10;Is ${esc(n)} Worth It?"></textarea></label>
     <p class="kcsv"><button type="button" class="kbtn" id="kChk">checar</button> <button type="button" class="kbtn" id="kChkKit">checar os textos do kit</button></p>
     <div id="kChkR" aria-live="polite"></div>`)
   +caixaAntes(n,{marca:marcaDe(m),ck:checkoutTroca(n),prc:precoTroca(n),regras:m.restricoes||ofertas(m).some(o=>o&&o.restricoes)});
  const ck=$('kChk'),ckk=$('kChkKit');
  if(ck)ck.onclick=()=>{$('kChkR').innerHTML=htmlChecagem(checar(($('kChkT')||{}).value))};
  if(ckk)ckk.onclick=()=>{$('kChkT').value=[...T,...D,...linhasRecursos(R)].join('\n');$('kChkR').innerHTML=htmlChecagem(checar($('kChkT').value))};
  ligarRadar(n); ligarPagina(n,m.tipo);
  ligarNegComu(()=>{carregarNegComu(n).then(()=>{if(S.aberto===n)pintarNeg()})});
  carregarNegComu(n).then(mudou=>{if(mudou&&S.aberto===n)pintarNeg()});
  carregarFicha(n).then(pintarPreco);
  const dk=$('dKit');
  // #dKit fica na página entre um produto e outro: troca o ouvinte em vez de somar
  if(dk){if(dk._zsNome)dk.removeEventListener('input',dk._zsNome);
    dk._zsNome=e=>{const id=e.target&&e.target.id;
      if(id==='kUrl')pintarNome();
      else if(id==='kNomeV'){S.nomeVer=e.target.value.trim().slice(0,80);save('zs_nomever',S.nomeVer);pintarNome()}};
    dk.addEventListener('input',dk._zsNome)}
  const pgB=$('kPgB');if(pgB)pgB.addEventListener('click',()=>setTimeout(pintarPreco,300));
  ligarConversoes();
  ligarAntes(n);
  ligarPrevia(T,D,R);
  const sel=$('kPgI');
  if(sel)sel.addEventListener('change',()=>{
    idi=ANUNCIO[sel.value]?sel.value:'en';
    S.pgLink=S.pgLink||{};S.pgLink[n]={...(S.pgLink[n]||{}),idioma:idi};save('zs_pglink',S.pgLink);
    ({t:T,d:D}=titulos(n,idi));R=recursos(undefined,idi);
    const box=$('kAds');if(box)box.innerHTML=blocoAds();
    const nm=$('kIdN');if(nm)nm.textContent=IDIOMA_ADS[idi]||'inglês';
    const kl=$('kKwL');if(kl)kl.innerHTML=htmlLocais();
    pintarNeg();
    ligarPrevia(T,D,R);
  });
  // lance pela conversão real (js/lancereal.js): a soma da comunidade pode chegar depois do kit na tela
  if(p1&&!S.demo)Promise.resolve(carregarComunidade()).then(()=>{const el=$('kLance'),c=cfgDe().find(x=>x[0]==='Lance');if(el&&c)el.textContent=c[1]}).catch(()=>{});
  const bt=$('kCsv');
  if(bt)bt.onclick=()=>{
    const url=($('kUrl')||{}).value||'';
    if(url&&!/^https:\/\/[^\s/]+\.[^\s]+$/i.test(url.trim())){toast('A URL precisa começar com https://. Sem URL, a campanha sai sem o anúncio.');return}
    S.kitUrl=S.kitUrl||{};if(url.trim())S.kitUrl[n]=url.trim();else delete S.kitUrl[n];save('zs_kiturl',S.kitUrl);
    const fx=$('kFix');if(fx){S.fixaDom=fx.checked;save('zs_fixadom',S.fixaDom)}
    const txt=planilhaEditor({nome:n,pais:p1?p1.cc:'',kws:[...lista.map(([k])=>k),...locaisDe(),...palsComuDe()],negs:negsDe(),titulos:T,descricoes:D,url,orc:S.orc,cpc:p1?cpcInicial(n,p1.cc,p1.cpc):'',sitelinks:R.sl,frases:R.co,fixaDom:S.fixaDom});
    pintarPreco();
    baixarUtf16(txt,`zenspy-${puro.replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'campanha'}-editor.csv`);
    toast(url.trim()?'Campanha baixada. No Google Ads Editor: Conta → Importar → Do arquivo…':'Campanha baixada sem o anúncio (faltou a URL). No Google Ads Editor: Conta → Importar → Do arquivo…');
  };
  // mesma campanha, direto na conta pelo script (js/subirconta.js): URL e "fixar domínio" lidos na hora do clique
  if(subirLigado())ligarSubir(n,()=>{
    const url=(($('kUrl')||{}).value||'').trim(),fx=$('kFix');
    if(url&&/^https:\/\/[^\s/]+\.[^\s]+$/i.test(url)){S.kitUrl=S.kitUrl||{};S.kitUrl[n]=url;save('zs_kiturl',S.kitUrl)}
    if(fx){S.fixaDom=fx.checked;save('zs_fixadom',S.fixaDom)}
    return{nome:n,pais:p1?p1.cc:'',idioma:idi,kws:[...lista.map(([k])=>k),...locaisDe(),...palsComuDe()],negs:negsDe(),titulos:T,descricoes:D,url,cpc:p1?cpcInicial(n,p1.cc,p1.cpc):'',sitelinks:R.sl,frases:R.co,fixaDom:fx?fx.checked:S.fixaDom};
  },planoCampanha);
}
