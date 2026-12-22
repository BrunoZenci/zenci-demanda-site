// Escalar por orçamento ou por lance? O Piloto lê o relatório de Campanhas com as colunas de parcela de impressões
// de pesquisa e diz se mais orçamento traz mais vendas: se a campanha perdeu buscas por orçamento, subir a verba
// traz cliques no mesmo leilão; se perdeu por classificação, o Google já não gasta o que tem e o caminho é qualidade
// e lance; se já aparece em quase todas as buscas, o país está no teto e escalar é ir pra outro país ou outras palavras.
// Fonte: ajuda do Google Ads sobre parcela de impressões (answer 7103314: perdida por orçamento só no nível da
// campanha; perdida por classificação = Ad Rank baixo no leilão). Só lê o arquivo; nada sai do navegador.
import {lerCsv,numero} from './conversoes.js?v=24';

const tira=s=>String(s||'').toLowerCase().replace(/^\uFEFF/,'').replace(/["']/g,'').replace(/\s+/g,' ').trim();
const perd=s=>/perdid|lost/.test(s);
const RX={
  camp:s=>/^(campaign|campanha)$/.test(s),
  orc:s=>perd(s)&&/(orçam|orcam|budget)/.test(s)&&!/(topo|top)/.test(s),
  cls:s=>perd(s)&&/(classif|rank)/.test(s)&&!/(topo|top)/.test(s),
  is:s=>!perd(s)&&/(parcela de impr|parc\. (de )?impr|impr\. share|impression share)/.test(s)&&/(pesq|search)/.test(s)&&!/(exata|exact|topo|top|absolut)/.test(s),
  cliques:s=>/^(clicks|cliques)$/.test(s),
  impr:s=>/^(impr\.|impressions|impressões)$/.test(s),
  custo:s=>/^(cost|custo)$/.test(s),
  conv:s=>/^(conversions|conversões|conv\.)$/.test(s),
  moeda:s=>/^(currency code|currency|código da moeda|moeda)$/.test(s),
};
// "45,23%" -> .4523; "< 10%" -> .05 (menor); "> 90%" -> .95 (maior); "--" ou vazio -> null
export function pctGoogle(v){
  const s=String(v==null?'':v).trim();
  if(!s||/^-+$/.test(s))return null;
  if(/^</.test(s))return{v:.05,menor:true};
  if(/^>/.test(s))return{v:.95,maior:true};
  const x=numero(s);if(!Number.isFinite(x))return null;
  return{v:Math.max(0,Math.min(1,x/100))};
}

// -> {parcela:true, linhas:[{camp,is,orc,cls,isMenor,isMaior,cliques,impr,custo,vendas}], moeda} ou {erro}
export function lerParcela(txt){
  const L0=String(txt||'').split(/\r?\n/);
  let h=-1;
  for(let i=0;i<Math.min(10,L0.length);i++){
    const t=(lerCsv(L0[i])[0]||[]).map(tira);
    if(t.some(RX.orc)||t.some(RX.cls)){h=i;break}
  }
  if(h<0)return{erro:'Não achei as colunas de parcela de impressões perdida.'};
  const L=lerCsv(L0.slice(h).join('\n')),cab=L[0].map(tira),ix=f=>cab.findIndex(f);
  const c={camp:ix(RX.camp),is:ix(RX.is),orc:ix(RX.orc),cls:ix(RX.cls),cliques:ix(RX.cliques),impr:ix(RX.impr),custo:ix(RX.custo),conv:ix(RX.conv),moeda:ix(RX.moeda)};
  const n0=v=>{const x=numero(v);return Number.isFinite(x)?x:0};
  const linhas=[];let moeda='';
  for(const r of L.slice(1)){
    if(!r.some(x=>String(x||'').trim())||r.some(x=>/^total/i.test(String(x||'').trim())))continue;
    const I=c.is>=0?pctGoogle(r[c.is]):null,O=c.orc>=0?pctGoogle(r[c.orc]):null,C=c.cls>=0?pctGoogle(r[c.cls]):null;
    if(!I&&!O&&!C)continue;   // campanha sem impressão no período
    if(!moeda&&c.moeda>=0)moeda=String(r[c.moeda]||'').trim().toUpperCase();
    linhas.push({camp:c.camp>=0?String(r[c.camp]||'').trim():'',is:I?I.v:null,isMenor:!!(I&&I.menor),isMaior:!!(I&&I.maior),orc:O?O.v:null,cls:C?C.v:null,
      cliques:c.cliques>=0?n0(r[c.cliques]):0,impr:c.impr>=0?n0(r[c.impr]):0,custo:c.custo>=0?n0(r[c.custo]):0,vendas:c.conv>=0?n0(r[c.conv]):0});
  }
  if(!linhas.length)return{erro:'O relatório de campanhas não tem parcela de impressões preenchida no período.'};
  linhas.sort((a,b)=>b.custo-a.custo||b.impr-a.impr);
  return{parcela:true,linhas,moeda};
}

const p=x=>Math.round(x*100)+'%';
// tipo de trava da campanha principal (a que mais gastou)
export function travaDe(l){
  if(!l)return null;
  const orc=l.orc||0,cls=l.cls||0,is=l.is!=null?l.is:Math.max(0,1-orc-cls);
  if(orc>=.1&&orc>=cls/2)return'orcamento';
  if(is>=.85||l.isMaior)return'teto';
  if(cls>=.3)return'classif';
  if(orc>=.1)return'orcamento';
  return'folga';
}

// -> {trava, l, linhas, frases:[...]} ; escalar: a ordem do dia disse 🚀; parar: a ordem manda pausar ou revisar
export function leituraParcela(P,{escalar=false,parar=false,prox=''}={}){
  if(!P||!P.linhas||!P.linhas.length)return null;
  const l=P.linhas[0],t=travaDe(l),F=[];
  const isTxt=l.is==null?'':l.isMenor?'menos de 10%':l.isMaior?'mais de 90%':p(l.is);
  if(t==='orcamento'){
    F.push(`O orçamento acabou antes do dia e deixou de fora ${p(l.orc)} das buscas em que o anúncio podia aparecer${isTxt?` (apareceu em ${isTxt})`:''}.`);
    F.push(escalar?'É por aí que escala: subir o orçamento traz mais cliques no mesmo leilão, sem pagar mais por clique.'
      :parar?'Não sobe o orçamento agora: a ordem do dia não liberou, e mais verba com venda fora da meta só faz perder mais rápido.'
      :'Quando a ordem do dia disser 🚀 Pode escalar, é o orçamento que traz mais vendas aqui.');
  }else if(t==='classif'){
    F.push(`Perdeu ${p(l.cls)} das buscas por classificação: o lance ou a qualidade não bastaram no leilão${isTxt?` (apareceu em ${isTxt})`:''}. O orçamento cortou só ${p(l.orc||0)}.`);
    F.push(`${escalar?'A ordem do dia libera escalar, mas subir o orçamento aqui rende pouco: o Google já não gasta o que tem. ':'Subir o orçamento quase não muda nada aqui. '}Pra crescer, melhora o Índice de qualidade (anúncio que repete a busca, página que responde) e só depois sobe o limite de CPC ou a meta do CPA, sem passar dos 60% da comissão.`);
  }else if(t==='teto'){
    F.push(`O anúncio já aparece em ${isTxt||p(1-(l.orc||0)-(l.cls||0))} das buscas: quase não sobra busca nesse país pra comprar.`);
    F.push(`${escalar?'Mais orçamento não acha gente nova. Escalar agora é levar ':'Quando for escalar, o caminho é levar '}a campanha pra outro país${prox?` (${prox} é o próximo)`:''} ou somar as palavras e termos que venderam.`);
  }else{
    F.push(`Sem corte grande: apareceu em ${isTxt||'boa parte das buscas'}, perdeu ${p(l.orc||0)} por orçamento e ${p(l.cls||0)} por classificação.`);
    F.push(escalar?'Dá pra subir o orçamento devagar, como a ordem do dia diz, e olhar essa parcela de novo em 3 dias.':'Segue a ordem do dia; essa parcela não muda a decisão agora.');
  }
  const imp=P.linhas.reduce((a,x)=>a+(x.impr||0),0);
  if(imp&&imp<300)F.push(`Com ${imp} impressões no período, essas parcelas ainda mexem muito de um dia pro outro.`);
  return{trava:t,l,linhas:P.linhas,frases:F};
}

const TIT={orcamento:'trava no orçamento',classif:'trava no lance e na qualidade',teto:'no teto do país',folga:'com folga'};
export function parcelaH(R,esc){
  if(!R)return'';
  const c=x=>x==null?'–':p(x);
  const tab=R.linhas.length>1?`<table class="pdec"><tr><th>Campanha</th><th>aparece</th><th>perde por orçamento</th><th>perde por classificação</th></tr>${R.linhas.slice(0,5).map(x=>`<tr><td>${esc(x.camp||'campanha')}</td><td class="n">${x.isMenor?'&lt;10%':x.isMaior?'&gt;90%':c(x.is)}</td><td class="n">${c(x.orc)}</td><td class="n">${c(x.cls)}</td></tr>`).join('')}</table>`:'';
  return`<div class="pnv parcela"><p><b>📈 Escalar por orçamento ou por lance?</b> <small>${esc(TIT[R.trava])}${R.linhas.length>1&&R.l.camp?` · ${esc(R.l.camp)}, a que mais gastou`:''}</small></p><ul>${R.frases.map(f=>`<li>${esc(f)}</li>`).join('')}</ul>${tab}<p class="cnote">Parcela de impressões é estimativa do Google, campanha a campanha. Não diz se vende; diz onde está o limite.</p></div>`;
}
