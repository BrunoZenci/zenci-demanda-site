// A mesma palavra em duas campanhas (ideia 138). Afiliado copia a campanha pra testar outro país, outro lance ou
// outra página e esquece a palavra ligada nas duas. A cada busca o Google escolhe uma delas: as vendas e o que o
// lance automático aprende ficam divididos, e parte das buscas vai pra campanha pior. O Piloto já avisava disso
// ("Campanha picada"), mas só quando o assinante baixava o relatório. Com a conta ligada, o Script já manda as
// palavras de cada campanha (rel 'kw', 14 dias); aqui o ZenSpy acha a mesma palavra, no mesmo tipo de
// correspondência, com gasto em 2+ campanhas, diz qual fica (a que mais vendeu; sem venda, a do clique mais barato)
// e pausa a outra em um toque (ação pausar_kw, que o Script já faz). O botão só aparece quando a campanha que sai tem
// essa palavra só nesse tipo, porque o Script pausa a palavra pelo texto. Só site, sem Script, banco ou função novos.
import {esc} from './util.js';

const TIPO={EXACT:'exata',PHRASE:'frase',BROAD:'ampla'};
const chave=s=>String(s||'').toLowerCase().replace(/[[\]"+]/g,' ').replace(/\s+/g,' ').trim();
export const mostraKw=(t,tipo)=>tipo==='EXACT'?`[${t}]`:tipo==='PHRASE'?`"${t}"`:t;

// rows do Script -> [{txt, tipo, fica:{camp,custo,conv,cliques}, sai:[{camp,custo,conv,cliques,botao}], produto, custoSai}]
// cot: multiplica o dinheiro da conta pra dólar (régua em US$)
export function lerDuplicadas(rows,{produtoDe=()=>null,cot=1}={}){
  const K=new Map(),T=new Map();
  for(const r of rows||[]){
    if(r.rel!=='kw'||!r.campanha)continue;
    const t=chave(r.txt),tp=String(r.corresp||'');if(!t||!TIPO[tp])continue;
    const c=String(r.campanha);
    if(!T.has(c))T.set(c,new Map());const tc=T.get(c);if(!tc.has(t))tc.set(t,new Set());tc.get(t).add(tp);
    const k=t+'|'+tp;if(!K.has(k))K.set(k,{txt:t,tipo:tp,C:new Map()});
    const a=K.get(k).C.get(c)||{camp:c,custo:0,conv:0,cliques:0};a.custo+=+r.custo||0;a.conv+=+r.conv||0;a.cliques+=+r.cliques||0;K.get(k).C.set(c,a);
  }
  const f=cot>0?cot:1,out=[];
  for(const g of K.values()){
    const L=[...g.C.values()].filter(a=>a.custo>0&&a.cliques>0);
    if(L.length<2)continue;
    const cpc=a=>a.custo/a.cliques;
    L.sort((x,y)=>(y.conv-x.conv)||(cpc(x)-cpc(y))||(y.custo-x.custo));
    const fica=L[0],sai=L.slice(1);
    const custoSai=sai.reduce((s,a)=>s+a.custo,0);
    if(custoSai*f<10||(fica.custo+custoSai)*f<20)continue;
    const p=produtoDe(fica.camp)||sai.map(a=>produtoDe(a.camp)).find(x=>x&&x!=='-')||null;
    out.push({txt:g.txt,tipo:g.tipo,fica,produto:p&&p!=='-'?p:null,custoSai,
      sai:sai.map(a=>({...a,botao:(T.get(a.camp).get(g.txt)||new Set()).size===1}))});
  }
  return out.sort((x,y)=>y.custoSai-x.custoSai).slice(0,4);
}

// linha pra gestor_acoes: pausar a palavra na campanha que sai (o Script já faz pausar_kw)
export function acaoDuplicada(d,i=0){
  const s=d&&d.sai&&d.sai[i];if(!s||!s.botao)return null;
  return{produto:String(d.produto||s.camp).slice(0,120),tipo:'pausar_kw',campanhas:[String(s.camp).slice(0,200)],itens:[d.txt.slice(0,80)],pct:null,de:null,
    texto:`Pausar a palavra ${mostraKw(d.txt,d.tipo)} na campanha "${s.camp}", que repete a de "${d.fica.camp}".`.slice(0,300)};
}
export function duplicadaViva(acoes,d,s,ag=Date.now()){
  return(acoes||[]).filter(a=>a.tipo==='pausar_kw'&&Array.isArray(a.campanhas)&&a.campanhas[0]===s.camp&&Array.isArray(a.itens)&&a.itens.includes(d.txt)&&(a.estado==='aprovada'||a.estado==='enviada'||((a.estado==='aplicada'||a.estado==='falhou')&&ag-Date.parse(a.aplicado_em||a.criado_em||0)<3*864e5)))
    .reduce((a,b)=>!a||b.id>a.id?b:a,null);
}

const vz=n=>{const v=Math.round(n*10)/10;return`${String(v).replace('.',',')} ${v===1?'venda':'vendas'}`};
const lado=(a,din)=>`${din(a.custo)}, ${a.cliques} ${a.cliques===1?'clique':'cliques'} a ${din(a.custo/a.cliques)}, ${a.conv>0?vz(a.conv):'nenhuma venda'}`;
// din(v) -> texto do dinheiro na moeda da conta
export function duplicadasH(L,{ex=false,din=v=>'US$ '+Math.round(v),aplica=false,podeAplicar=false,acoes=[],est=null}={}){
  if(!L||!L.length)return'';
  const li=L.map((d,i)=>{
    const kw=mostraKw(d.txt,d.tipo);
    const sai=d.sai.map((s,j)=>{
      const A=duplicadaViva(acoes,d,s);
      const viva=A&&(A.estado==='aprovada'||A.estado==='enviada');
      const bt=!aplica||!s.botao||viva?'':`<p class="kcsv gcbt"><button type="button" class="kbtn on" data-dp1="${i}:${j}">⏸️ Pausar em ${esc(s.camp)}</button></p><div class="gcconf" data-dpc="${i}:${j}" hidden><p><b>O ZenSpy vai fazer na tua conta:</b> pausar a palavra <b>${esc(kw)}</b> na campanha <b>${esc(s.camp)}</b>. Ela segue ligada em <b>${esc(d.fica.camp)}</b>.</p>${podeAplicar?'':'<p class="cnote">O script que está na tua conta só lê. Troca pelo script novo: o botão gera e copia, aí no Google Ads abre <b>Scripts</b>, edita o do ZenSpy, apaga tudo, cola e salva.</p>'}<p class="cnote">Entra na próxima execução do script e dá pra cancelar até lá. Pra voltar, ativa a palavra de novo na campanha.</p><p class="kcsv">${podeAplicar?'':'<button type="button" class="kbtn" data-agera>🔑 Gerar e copiar o script novo</button> '}<button type="button" class="kbtn on" data-dpk="${i}:${j}">Confirmar</button> <button type="button" class="kbtn" data-dpn>agora não</button></p></div>`;
      const mao=!s.botao?`<p class="cnote">Nessa campanha a mesma palavra também está em outro tipo de correspondência, então pausa à mão: <b>Campanhas › ${esc(s.camp)} › Palavras-chave</b>, só a ${esc(TIPO[d.tipo])}.</p>`:!aplica?`<p class="cnote">No Google Ads: <b>Campanhas › ${esc(s.camp)} › Palavras-chave</b>, pausa a ${esc(kw)}.</p>`:'';
      return`<p class="cnote">Sai de <b>${esc(s.camp)}</b>: ${esc(lado(s,din))}.</p>${A&&est?est(A):''}${bt}${mao}`;
    }).join('');
    return`<li class="ggeo"><span>👯 A palavra <b>${esc(kw)}</b>${d.produto?` (${esc(d.produto)})`:''} está ligada em ${d.sai.length+1} campanhas. Fica em <b>${esc(d.fica.camp)}</b> (${esc(lado(d.fica,din))}).</span>${sai}</li>`;
  }).join('');
  return`<div class="ggeob gdup"><p class="gctit"><b>${L.length===1?'1 palavra está':`${L.length} palavras estão`} em mais de uma campanha</b></p><p class="cnote">A cada busca o Google escolhe uma delas. As vendas e o que o lance aprende ficam divididos, e parte das buscas vai pra campanha que vende menos ou paga mais caro.</p><ul>${li}</ul><p class="cnote">Das palavras que o script mandou (14 dias, mesmo tipo de correspondência)${ex?', exemplo fictício na demonstração':''}. Fica a que mais vendeu; sem venda, a do clique mais barato.</p></div>`;
}

// demonstração: a palavra que vende numa campanha também ligada numa campanha de teste esquecida
export function demoDuplicada(camp,txt,hoje=new Date()){
  if(!camp||!txt)return[];
  const R=[],em=hoje.toISOString(),d=i=>new Date(hoje.getTime()-i*864e5).toISOString().slice(0,10);
  for(let i=14;i>=1;i--)R.push({rel:'kw',dia:d(i),campanha:camp,txt,corresp:'EXACT',cliques:2,custo:i%2?7:6,conv:0,imp:18,moeda:'USD',em});
  return R;
}
