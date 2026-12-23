// Conferir a campanha antes de ligar: o assinante exporta a campanha do Google Ads Editor (.csv) e o ZenSpy confere
// o que costuma queimar dinheiro no primeiro dia: rede de display ou parceiros ligados, orçamento com um zero a mais,
// país que sumiu na cópia em massa, segmentação por interesse em vez de presença, palavra em ampla, negativa que
// bloqueia palavra, anúncio sem URL final ou com poucos títulos, e lance por conversão numa conta sem venda.
// Fontes: searchengineland.com/ppc-mistakes-smx-next-466080 (orçamento digitado errado, local perdido em cópia pelo
// Editor, recursos automáticos e AI Max ligados por padrão) e a ajuda do Editor sobre as colunas do .csv
// (support.google.com/google-ads/editor/answer/57747: cabeçalho em inglês, sem olhar caixa nem espaço; Networks com
// "Google Search; Search Partners; Display"; "Search" liga Google e parceiros; local em linha própria, Type "Negative"
// pra excluir). Só leitura e conta: não mexe na tela.
import {lerCsv,numero} from './conversoes.js?v=27';
import {bloqueia,tipoNeg} from './negativas.js?v=2';
import {cname} from './util.js';
import {ehEuropa} from './consent.js?v=2';

export const PAIS_EN={US:'United States',GB:'United Kingdom',CA:'Canada',AU:'Australia',NZ:'New Zealand',IE:'Ireland'};
// Nome em inglês (como o Editor escreve) -> sigla, só pra mostrar o país em português.
const EN_CC={'united states':'US','united kingdom':'GB',canada:'CA',australia:'AU','new zealand':'NZ',ireland:'IE',germany:'DE',france:'FR',italy:'IT',spain:'ES',netherlands:'NL',belgium:'BE',sweden:'SE',norway:'NO',denmark:'DK',switzerland:'CH',austria:'AT',poland:'PL',brazil:'BR',india:'IN',philippines:'PH'};
const pt=l=>{const c=EN_CC[String(l).trim().toLowerCase()];return c?cname(c):l};
const k=s=>String(s||'').replace(/^\uFEFF/,'').toLowerCase().replace(/\s+/g,'');
// nomes que o Editor aceita pra cada coluna (sem espaço e minúsculo)
const COL={camp:['campaign'],tipo:['campaigntype'],rede:['networks'],orc:['budget','campaigndailybudget','dailybudget','campaignbudget'],
  status:['campaignstatus'],lance:['bidstrategytype','biddingstrategytype','biddingtype'],kw:['keyword'],crit:['criteriontype'],
  local:['location','geotargeting'],ltipo:['type','locationtype'],metodo:['targetingmethod'],url:['finalurl','finalurls'],adtipo:['adtype'],grupo:['adgroup']};

// -> {camps:[{nome,rede,orc,status,lance,tipo,metodo,locais:[],excl:[],kws:[{txt,tipo}],negs:[{txt,tipo}],ads:[{url,titulos}]}]} ou {erro}
export function lerEditor(txt){
  const L=lerCsv(String(txt||''));if(!L.length)return{erro:'Arquivo vazio.'};
  let h=-1;
  for(let i=0;i<Math.min(10,L.length);i++){const c=L[i].map(k);
    if(c.includes('campaign')&&c.some(x=>COL.rede.includes(x)||COL.crit.includes(x)||COL.orc.includes(x)||x==='headline1')){h=i;break}}
  if(h<0)return{erro:'Não parece um arquivo do Google Ads Editor. No Editor, escolhe a campanha e vai em Conta → Exportar → Exportar selecionados (.csv).'};
  const cab=L[h].map(k),ix=n=>cab.findIndex(x=>COL[n].includes(x));
  const c=Object.fromEntries(Object.keys(COL).map(n=>[n,ix(n)]));
  const hs=cab.map((x,i)=>/^headline\d+$/.test(x)?i:-1).filter(i=>i>=0);
  const M=new Map(),v=(r,n)=>c[n]>=0?String(r[c[n]]||'').trim():'';
  const camp=nome=>{let x=M.get(nome);if(!x){x={nome,rede:'',orc:0,status:'',lance:'',tipo:'',metodo:'',locais:[],excl:[],kws:[],negs:[],ads:[]};M.set(nome,x)}return x};
  for(const r of L.slice(h+1)){
    const nome=v(r,'camp');if(!nome)continue;const x=camp(nome);
    const rede=v(r,'rede'),orc=v(r,'orc');
    if(rede)x.rede=rede;if(orc&&Number.isFinite(numero(orc)))x.orc=numero(orc);
    for(const n of['status','lance','tipo','metodo'])if(v(r,n)&&!x[n])x[n]=v(r,n);
    const lc=v(r,'local');if(lc){(/negative|negativ|exclu/i.test(v(r,'ltipo'))?x.excl:x.locais).push(lc)}
    const kw=v(r,'kw'),cr=v(r,'crit');
    if(kw){if(/negative|negativ/i.test(cr))x.negs.push({txt:kw.replace(/^[\["]+|[\]"]+$/g,''),tipo:tipoNeg(kw,cr)});
      else x.kws.push({txt:kw.replace(/^[\["+]+|[\]"]+$/g,''),tipo:/exact|exata/i.test(cr)||/^\[/.test(kw)?'exata':/phrase|frase/i.test(cr)||/^"/.test(kw)?'frase':'ampla',grupo:v(r,'grupo')})}
    const u=v(r,'url');
    if(hs.some(i=>String(r[i]||'').trim())||/responsive|responsivo/i.test(v(r,'adtipo')))x.ads.push({url:u,titulos:hs.map(i=>String(r[i]||'').trim()).filter(Boolean).length});
  }
  const camps=[...M.values()].filter(x=>x.rede||x.orc||x.kws.length||x.ads.length||x.locais.length);
  if(!camps.length)return{erro:'Não achei campanha no arquivo.'};
  return{camps};
}

// escolhe a campanha do produto (pelo nome) ou a primeira
export function campanhaDo(E,nome){
  const p=String(nome||'').toLowerCase();
  return E.camps.find(x=>p&&x.nome.toLowerCase().includes(p))||E.camps[0];
}

// {cc, orcPlano (US$ por dia que ele planejou), meta (CPA alvo), vendas (vendas já registradas no Piloto), url}
// -> lista de {n:'ok'|'olha'|'arruma', t}
export function conferir(x,o={}){
  const R=[],add=(n,t)=>R.push({n,t});
  const rede=x.rede.toLowerCase();
  if(/display/.test(rede))add('arruma','A Rede de Display está ligada: na campanha de pesquisa ela gasta em site e app sem ninguém procurar o produto. Desmarca Display em Redes.');
  if(/partners|parceiros/.test(rede)||/(^|;)\s*search\s*(;|$)/.test(rede))add('olha','Os parceiros de pesquisa estão ligados. Pra começar, deixa só a Pesquisa Google; liga depois se o relatório por rede mostrar venda neles.');
  if(rede&&!/display|partners|parceiros/.test(rede)&&!/(^|;)\s*search\s*(;|$)/.test(rede))add('ok','Só na Pesquisa Google.');
  if(x.orc>0){
    const pl=+o.orcPlano||0,meta=+o.meta||0;
    if(pl&&x.orc>=pl*5)add('arruma',`O orçamento está em ${x.orc.toFixed(2)} por dia, ${Math.round(x.orc/pl)} vezes o que você planejou (${pl.toFixed(2)}). Confere se não foi um zero a mais.`);
    else if(meta&&x.orc>meta*3)add('olha',`Um dia de orçamento (${x.orc.toFixed(2)}) passa da régua de pausa (${(meta*3).toFixed(2)} sem venda): num dia ruim o teste acaba antes de você olhar.`);
    else add('ok',`Orçamento de ${x.orc.toFixed(2)} por dia.`);
  }
  const alvo=PAIS_EN[o.cc]||'',alvoPt=o.cc?cname(o.cc):'';
  if(!x.locais.length)add('arruma',`Não achei país no arquivo. Sem país, a campanha pode rodar fora do alvo: no Editor, em Locais, põe só ${alvo?`${alvoPt} (${alvo})`:'o país do teste'}.`);
  else{
    const outros=x.locais.filter(l=>alvo&&!l.toLowerCase().includes(alvo.toLowerCase()));
    if(alvo&&outros.length===x.locais.length)add('arruma',`A campanha está em ${x.locais.slice(0,3).map(pt).join(', ')}, e o teste é ${alvoPt}.`);
    else if(outros.length)add('olha',`Além de ${alvoPt}, a campanha pega ${outros.slice(0,3).map(pt).join(', ')}. Um país por campanha deixa a leitura limpa.`);
    else add('ok',`País: ${x.locais.map(pt).join(', ')}.`);
  }
  if(/interest|interesse/i.test(x.metodo))add('olha','A segmentação está em "presença ou interesse": pega quem só pesquisou sobre o país. Troca pra "Presença" (quem está no país).');
  const amp=x.kws.filter(w=>w.tipo==='ampla');
  if(!x.kws.length)add('arruma','A campanha não tem palavra-chave no arquivo.');
  else if(amp.length)add('olha',`${amp.length} ${amp.length===1?'palavra está':'palavras estão'} em ampla (${amp.slice(0,3).map(w=>w.txt).join(', ')}). Pra fundo de funil com o nome do produto, usa exata e frase.`);
  else add('ok',`${x.kws.length} ${x.kws.length===1?'palavra':'palavras'} em exata ou frase.`);
  const bl=x.kws.map(w=>({w,n:x.negs.find(n=>bloqueia(n,w.txt))})).filter(y=>y.n);
  if(bl.length)add('arruma',`A negativa ${bl[0].n.txt} bloqueia ${bl.length===1?'a palavra':`${bl.length} palavras, como`} ${bl[0].w.txt}: o anúncio nunca aparece nessa busca. Tira a negativa ou a palavra.`);
  if(!x.ads.length)add('arruma','Não achei anúncio no arquivo.');
  else{
    const semUrl=x.ads.filter(a=>!/^https:\/\//i.test(a.url));
    if(semUrl.length)add('arruma','Tem anúncio sem URL final em https. Põe o endereço da tua página de review.');
    else if(o.url){const d=u=>{try{return new URL(u).hostname.replace(/^www\./,'')}catch(e){return''}};const du=d(o.url);
      if(du&&x.ads.some(a=>d(a.url)!==du))add('olha',`O anúncio aponta pra ${d(x.ads.find(a=>d(a.url)!==du).url)}, e a tua página do passo 1 é ${du}.`)}
    const pou=x.ads.filter(a=>a.titulos&&a.titulos<8);
    if(pou.length)add('olha',`Um anúncio tem só ${pou[0].titulos} títulos. Com 15 o Google tem mais combinação pra testar.`);
    if(!semUrl.length&&!pou.length)add('ok',`${x.ads.length} ${x.ads.length===1?'anúncio':'anúncios'} com URL final.`);
  }
  if(/cpa|conversion|conversão|conversões|roas|value|valor/i.test(x.lance)&&!(+o.vendas>0))add('olha',`O lance está em "${x.lance}" e ainda não tem venda registrada: o lance por conversão não tem do que aprender. Começa com Maximizar cliques ou CPC manual; a ordem do dia avisa quando trocar.`);
  if(/enabled|ativ/i.test(x.status))add('olha','A campanha está ativa no arquivo: ela começa a gastar assim que você publicar no Editor.');
  if(ehEuropa(o.cc))add('olha',`${alvoPt} é da Europa: liga "Pedir consentimento" na página de review e, na ponte de conversões, marca Granted no consentimento. Sem isso o Google pode não atribuir a venda ao anúncio.`);
  return R;
}

export function prevooH(R,{esc,nome}){
  if(!R)return'';
  const ar=R.filter(r=>r.n==='arruma').length,ol=R.filter(r=>r.n==='olha').length;
  const ic={ok:'✓',olha:'⚠',arruma:'⛔'};
  return`<div class="pvoo"><p><b>🛫 ${ar?`${ar} ${ar===1?'ponto pra arrumar':'pontos pra arrumar'} antes de ligar`:ol?`Pronta pra ligar, com ${ol} ${ol===1?'ponto':'pontos'} pra olhar`:'Pronta pra ligar'}</b>${nome?` <small>${esc(nome)}</small>`:''}</p>
   <ul>${R.map(r=>`<li class="${r.n}">${ic[r.n]} ${esc(r.t)}</li>`).join('')}</ul>
   <p class="cnote">O arquivo do Editor não traz o AI Max, os recursos criados automaticamente nem as recomendações aplicadas automaticamente: confere esses três na tela da campanha e da conta.</p></div>`;
}
export const PVOO_CSS='.pvoo ul{list-style:none;padding:0;margin:.4em 0}.pvoo li{margin:.25em 0}.pvoo li.arruma{color:var(--bad,#e5484d)}.pvoo li.olha{color:var(--warn,#f5a524)}';
