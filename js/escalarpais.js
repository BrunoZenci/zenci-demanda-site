// Escalar pro próximo país em um toque (ideia 76). Quando a ordem do dia da conta diz "Pode escalar" e a coleta
// já aponta um próximo país bom, a faixa da conta mostra "🚀 Subir <no país>, pausada". O ZenSpy pega o plano da
// campanha que já subiu por ele (gestor_campanhas, a criada mais nova do produto), troca o país e junta o que o teste
// ensinou na própria conta: palavras que venderam entram primeiro, termos que venderam viram palavra, palavras que só
// gastaram ficam de fora e as negativas aprendidas vão junto. O assinante confere, ajusta orçamento e lance e aprova;
// o script v4+ da conta cria tudo pausado na próxima execução (mesma tabela e mesma função da subida direta,
// js/subirconta.js). Sem plano anterior (campanha feita no Editor), o botão abre a Da frase à campanha já no país
// novo. Nada gasta antes de ele ativar no Google Ads. Quando a campanha nova aparece na conta, o freio do produto
// oferece incluir ela (js/freio.js).
import {esc,fmt,cname,emPais} from './util.js';
import {planoCampanha,PAISES_CONTA} from './kit.js?v=30';
import {levarPara,levarTxt} from './levar.js?v=12';

const VIVA=['aprovada','enviada','criada'];
const ESTADO={aprovada:'⏳ Aprovada: o script cria pausada na próxima execução (ele roda 1x por dia). Dá pra cancelar até lá.',
  enviada:'📤 O script recebeu e está criando.',criada:'✅ Criada pausada na tua conta',falhou:'⚠ Não criou',vencida:'⌛ Venceu sem sair em 3 dias.'};
const dm=d=>d?`${String(d).slice(8,10)}/${String(d).slice(5,7)}`:'';
const PL={};   // plano pronto de cada produto, da última faixa desenhada (o Confirmar pega daqui)
export const planoPronto=n=>PL[n]||null;

// o plano que serve de base: a campanha do produto que já subiu pelo ZenSpy (a mais nova)
export function basePlano(L,n){
  return(L||[]).filter(s=>s&&s.produto===n&&s.estado==='criada'&&s.plano&&typeof s.plano==='object'&&!Array.isArray(s.plano))
    .reduce((a,b)=>!a||+b.id>+a.id?b:a,null);
}
// já subiu (ou está subindo) nesse país? A mais nova vale; falhou e vencida deixam pedir de novo.
export function noPais(L,n,cc){
  return(L||[]).filter(s=>s&&s.produto===n&&s.plano&&s.plano.pais===cc).reduce((a,b)=>!a||+b.id>+a.id?b:a,null);
}
// a conta já tem campanha do produto nesse país? (nome terminando no código, como o ZenSpy e muita gente nomeia)
export const contaTemPais=(camps,cc)=>(camps||[]).some(c=>new RegExp(`(^|[\\s·|_\\-(\\[])${cc}([\\s)\\]]|$)`).test(String(c)));

// plano novo: o mesmo da campanha que deu certo, no país novo, com o que o teste ensinou
export function planoNoPais(B,cc,A){
  const p=B&&B.plano;if(!p)return{erro:'sem'};
  if(!PAISES_CONTA.includes(cc))return{erro:'pais'};
  if((p.idioma||'en')!=='en')return{erro:'idioma'};   // os países que sobem pela conta são de anúncio em inglês
  if(p.pais===cc)return{erro:'mesmo'};
  const kws0=[...new Set((p.kws||[]).map(k=>k&&k.t).filter(Boolean))];
  const L=levarPara(A&&A.cc&&A.cc!==cc?A:null,{kws:kws0,negs:p.negs||[],cc});
  const nome=String(p.grupo||'').replace(/\s+review$/i,'').trim()||String(p.nome||'').replace(/^ZenSpy · /,'').replace(/ · [A-Z]{2}$/,'');
  const sl=(p.sl||[]).map(s=>({t:s&&s.t,d1:s&&s.d1,d2:s&&s.d2,a:String(s&&s.u||'').split('#')[1]||''})).filter(s=>s.t&&s.a);
  const r=planoCampanha({nome,pais:cc,idioma:'en',kws:L.kws,negs:L.negs,titulos:p.tit,descricoes:p.des,url:p.url,orc:p.orc,cpc:p.cpc,
    moeda:p.moeda,sitelinks:sl,frases:p.co,fixaDom:!!p.fixa});
  return r.erro?r:{plano:r.plano,lev:L.lev,de:p.pais};
}
// orçamento e lance que o assinante confirmou
export function comValores(P,orc,cpc){
  const o=Math.round((+orc||0)*100)/100,c=Math.round((+cpc||0)*100)/100;
  if(!(o>0))return{erro:'Põe o orçamento por dia.'};
  if(!(c>0)||c>o)return{erro:'Põe o lance máximo por clique (maior que zero e até o orçamento do dia).'};
  return{plano:{...P,orc:o,cpc:c}};
}

function estadoH(s){
  if(!s||!ESTADO[s.estado])return'';
  const q=s.aplicado_em?` em ${dm(String(s.aplicado_em).slice(0,10))}`:'';
  const txt=s.estado==='criada'||s.estado==='falhou'?`${ESTADO[s.estado]}${q}${s.resposta?`: ${s.resposta}`:'.'}`:ESTADO[s.estado];
  const c=s.estado==='aprovada'?` <button type="button" class="kbtn" data-ecanc="${esc(String(s.id))}">cancelar</button>`:'';
  return`<p class="gcest ${esc(s.estado)}">🌍 ${esc(s.nome?`${s.nome}: `:'')}${esc(txt)}${c}</p>`;
}

// bloco na linha do produto (faixa da conta). X: ordem do produto (X.O, X.apr, X.camps, X.n)
// o: {subidas, cria (script v4+ aplicando), freio (freio automático ligado), din}
export function escalarH(X,{subidas=[],cria=true,freio=false,din=v=>String(v)}={}){
  const O=X&&X.O;delete PL[X&&X.n];
  if(!O||O.c!=='e'||!O.pais||!O.pais.cc)return'';
  const n=X.n,cc=O.pais.cc,v=noPais(subidas,n,cc);
  if(v&&VIVA.includes(v.estado))return estadoH(v);
  if(contaTemPais(X.camps,cc))return'';
  const ant=v?estadoH(v):'';
  const B=basePlano(subidas,n),r=B?planoNoPais(B,cc,X.apr):{erro:'sem'};
  if(r.erro)return`${ant}<p class="kcsv gcbt"><button type="button" class="kbtn" data-efrase="${esc(cc)}" data-en="${esc(n)}">🌍 montar a campanha ${esc(emPais(cc))}</button></p>`;
  const P=r.plano;PL[n]=P;
  const kw=P.kws.length/2|0,lv=levarTxt(r.lev,cname);
  return`${ant}<p class="kcsv gcbt"><button type="button" class="kbtn on" data-esub="${esc(n)}">🚀 Subir ${esc(emPais(cc))}, pausada</button></p>
  <div class="gcconf" data-econf="${esc(n)}" hidden><p><b>O ZenSpy vai criar na tua conta, pausada:</b> a campanha <b>${esc(P.nome)}</b> só pra ${esc(cname(cc))}, com o mesmo anúncio e a mesma página da que deu certo ${esc(emPais(r.de))}, ${fmt(kw)} ${kw===1?'palavra':'palavras'} em exata e frase e ${fmt(P.negs.length)} ${P.negs.length===1?'negativa':'negativas'}.</p>
  ${lv?`<p class="cnote">${esc(lv)}</p>`:''}
  <div class="ksgrid"><label class="kurl">Orçamento por dia (${esc(P.moeda)})<input data-eorc type="number" inputmode="decimal" min="1" step="0.01" value="${esc(String(P.orc))}"></label>
  <label class="kurl">Lance máximo por clique (${esc(P.moeda)})<input data-ecpc type="number" inputmode="decimal" min="0.01" step="0.01" value="${esc(String(P.cpc))}"></label></div>
  <p class="cnote">Vem com o orçamento e o lance da campanha ${esc(emPais(r.de))} (${esc(din(P.orc,P.moeda))} por dia). Lá a procura e o preço do clique são outros: começa pequeno e deixa o Piloto julgar de novo com os números de lá.</p>
  ${cria?'':`<p class="cnote">O script que está na tua conta ainda não cria campanha. Troca pelo novo: o botão abaixo gera e copia, aí no Google Ads abre <b>Scripts</b>, edita o do ZenSpy, apaga tudo, cola e salva. <button type="button" class="kbtn" data-agera>🔑 Gerar e copiar o script novo</button></p>`}
  <p class="cnote">Ela entra pausada: nada gasta antes de você ativar no Google Ads. Confere lá que o AI Max para Pesquisa ficou desligado.${freio?' Quando ela aparecer na conta, o ZenSpy te oferece pôr ela no freio do produto.':''} Dá pra cancelar até o script rodar.</p>
  <p class="kcsv"><button type="button" class="kbtn on" data-eok="${esc(n)}">Confirmar e subir</button> <button type="button" class="kbtn" data-enao>agora não</button></p></div>`;
}

// demo: a campanha do primeiro produto já subiu pelo ZenSpy, então o "Pode escalar" dele sai em um toque
export function demoSubidas(nomes,camp,{titulos,negativas},hoje=new Date()){
  const a=(nomes||[])[0];if(!a)return[];
  const T=titulos(a),k=String(a).toLowerCase();
  const r=planoCampanha({nome:a,pais:'US',idioma:'en',kws:[`${k} review`,k,`${k} reviews`,`${k} official website`,`${k} price`],negs:negativas,
    titulos:T.t,descricoes:T.d,url:'https://example.com/review',orc:100,cpc:3.5,moeda:'USD',
    sitelinks:[{t:'Ingredients',d1:'What is inside',d2:'Full label explained',a:'ingredients'},{t:'Pricing',d1:'Bundles and prices',d2:'Compare before you buy',a:'pricing'}],
    frases:['Independent Review','Refund Policy Explained'],fixaDom:false});
  if(r.erro)return[];
  const d=new Date(hoje.getTime()-20*864e5).toISOString();
  return[{id:1,produto:a,nome:camp||r.plano.nome,estado:'criada',plano:r.plano,criado_em:d,aplicado_em:d,resposta:''}];
}
