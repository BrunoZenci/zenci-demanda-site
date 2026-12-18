// Teu teste x quem testou o mesmo: compara o relatório lido no Piloto com a soma anônima dos assinantes
// (comunidade.js) no país do teste. Diz em que ponto o assinante está atrás: o preço do clique (lance e
// qualidade), a conversão (página, link e oferta) ou o checkout. Conta pura: não lê o estado nem mexe na tela.
// Quem compartilha costuma ser quem foi bem, então a soma é referência, não meta.

export const MIN_CLQ=100;      // cliques do assinante pra comparar
export const MIN_VENDAS=10;    // vendas na soma pra comparar a conversão
export const MIN_CHK=20;       // checkouts do assinante pra comparar o fechamento
const CARO=1.3,BARATO=1/1.3,AZAR=.1;

// Poisson: chance de sair k ou menos (le) / k ou mais (ge) com média m
function pois(k,m){let p=Math.exp(-m),s=p;for(let i=1;i<=k;i++){p*=m/i;s+=p}return Math.min(1,s)}
const le=(k,m)=>pois(k,m),ge=(k,m)=>k<=0?1:1-pois(k-1,m);

// tot: {custo (US$), cliques, vendas}; rs: linhas de comunidade.linhasDe; cc: país do teste; chk: checkouts do assinante
export function versus({tot,rs,cc,chk=0}={}){
  if(!tot||!(tot.cliques>0))return null;
  const L=(rs||[]).filter(r=>r&&r.cliques>0);
  if(!L.length)return null;
  const r=L.find(x=>x.pais===cc);
  if(!r)return{k:'outro',cc,paises:L.map(x=>x.pais)};
  const ch=chk>0&&chk>=tot.vendas&&chk<=tot.cliques?chk:0;
  const eu={cpc:tot.custo/tot.cliques,conv:tot.vendas/tot.cliques*100,cpa:tot.vendas?tot.custo/tot.vendas:null,chk:ch?tot.vendas/ch*100:null};
  const ele={cpc:r.cpc!=null?r.cpc:r.custo/r.cliques,conv:r.conv!=null?r.conv:r.vendas/r.cliques*100,cpa:r.vendas?r.custo/r.vendas:null,chk:r.chk!=null?r.chk:null};
  const base={cc,eu,ele,r,tot,chk:ch};
  if(tot.cliques<MIN_CLQ)return{...base,k:'cedo',falta:MIN_CLQ-tot.cliques};
  const pts=[];
  // 1. preço do clique
  const rc=ele.cpc>0?eu.cpc/ele.cpc:1;
  pts.push({k:'cpc',l:rc>=CARO?'atras':rc<=BARATO?'frente':'igual',rc});
  // 2. conversão (vendas por clique)
  if(r.vendas>=MIN_VENDAS){
    const esp=tot.cliques*r.vendas/r.cliques;
    if(tot.vendas<esp){const p=le(tot.vendas,esp);pts.push({k:'conv',l:p<AZAR?'atras':'igual',esp,p})}
    else{const p=ge(tot.vendas,esp);pts.push({k:'conv',l:p<AZAR&&tot.vendas>=3?'frente':'igual',esp,p})}
  }else pts.push({k:'conv',l:'pouca'});
  // 3. checkout até a venda
  if(ch>=MIN_CHK&&ele.chk!=null){
    const esp=ch*ele.chk/100;
    if(tot.vendas<esp){const p=le(tot.vendas,esp);pts.push({k:'chk',l:p<AZAR?'atras':'igual',esp,p})}
    else{const p=ge(tot.vendas,esp);pts.push({k:'chk',l:p<AZAR&&tot.vendas>=3?'frente':'igual',esp,p})}
  }
  const atras=pts.filter(p=>p.l==='atras').map(p=>p.k);
  return{...base,k:'ok',pts,atras};
}

const ONDE={cpc:'o preço do clique',conv:'a página e a oferta',chk:'o checkout'};
const juntaE=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' e '+a[a.length-1];

export function versusH(R,{esc,us,fmt,cname,demo=false}){
  if(!R)return'';
  const nf=(v,d)=>Number(v).toFixed(d).replace('.',',');
  const pct=v=>v==null?'–':nf(v,v<1?2:1)+'%';
  const usx=v=>v==null?'sem venda':us(v);
  const tit='<b>👥 Teu teste x quem testou o mesmo</b>';
  if(R.k==='outro')return`<div class="comu pvs"><p>${tit}</p><p>Os assinantes compartilharam resultado desse produto em ${esc(juntaE(R.paises.map(cname)))}, não em ${esc(cname(R.cc))}. Não comparo país diferente: clique e conversão mudam muito de um país pro outro.</p></div>`;
  const sub=`<small>${esc(cname(R.cc))} · ${fmt(R.r.assinantes)} assinantes · ${fmt(R.r.cliques)} cliques${demo?' · números fictícios na demonstração':''}</small>`;
  const row=(t,a,b)=>`<tr><td>${t}</td><td class="n">${a}</td><td class="n">${b}</td></tr>`;
  const tab=`<table class="pdec"><tr><th></th><th>teu teste</th><th>assinantes</th></tr>
    ${row('custo por clique',usx(R.eu.cpc),usx(R.ele.cpc))}${row('vendas por clique',pct(R.eu.conv),pct(R.ele.conv))}${row('custo por venda',usx(R.eu.cpa),usx(R.ele.cpa))}${R.eu.chk!=null&&R.ele.chk!=null?row('checkout → venda',pct(R.eu.chk),pct(R.ele.chk)):''}</table>`;
  const nota=`<p class="cnote">Soma anônima de quem compartilhou, só com 5+ assinantes no país. Quem compartilha costuma ser quem foi bem: é referência, não meta. Lance, página e período diferentes mudam o número.</p>`;
  if(R.k==='cedo')return`<div class="comu pvs"><p>${tit} ${sub}</p>${tab}<p>Com ${fmt(R.tot.cliques)} ${R.tot.cliques===1?'clique':'cliques'} ainda é cedo pra dizer se você está atrás ou na frente. Volta com ${MIN_CLQ} ou mais (faltam ${fmt(R.falta)}).</p>${nota}</div>`;
  const li=[];
  for(const p of R.pts){
    if(p.k==='cpc'){
      if(p.l==='atras')li.push(`💸 Teu clique custa ${nf(p.rc,1)}× o deles (${usx(R.eu.cpc)} contra ${usx(R.ele.cpc)}). Com a mesma conversão, cada venda sai mais cara só por isso: confere o Índice de qualidade, o Mesmo recado e o lance máximo antes de mexer na página.`);
      else if(p.l==='frente')li.push(`✓ Teu clique sai mais barato que o deles (${usx(R.eu.cpc)} contra ${usx(R.ele.cpc)}): sinal de anúncio relevante pra busca.`);
      else li.push(`✓ Teu custo por clique está perto do deles.`);
    }else if(p.k==='conv'){
      if(p.l==='pouca')li.push(`Eles somam só ${fmt(R.r.vendas)} ${R.r.vendas===1?'venda':'vendas'}: ainda não dá pra comparar a conversão.`);
      else if(p.l==='atras')li.push(`🧲 Com a conversão deles (${pct(R.ele.conv)}), teus ${fmt(R.tot.cliques)} cliques davam umas ${nf(p.esp,1)} vendas, e você fez ${fmt(R.tot.vendas)}. A chance de ser só azar é de uns ${Math.max(1,Math.round(p.p*100))}%. O clique chega e não compra: confere se o topo da página responde a busca, se o link de afiliado funciona e se leva pro checkout certo.`);
      else if(p.l==='frente')li.push(`✓ Tua conversão (${pct(R.eu.conv)}) está acima da deles (${pct(R.ele.conv)}): a página está ajudando.`);
      else li.push(`✓ Tua conversão (${pct(R.eu.conv)}) está dentro do que eles tiveram (${pct(R.ele.conv)}).`);
    }else if(p.k==='chk'){
      if(p.l==='atras')li.push(`🛒 Do checkout à venda você fecha ${pct(R.eu.chk)} e eles ${pct(R.ele.chk)}. Quem chega no checkout e não compra costuma travar no preço ou no pacote: confere se o link leva pro pacote que a página mostra.`);
      else if(p.l==='frente')li.push(`✓ No checkout você fecha mais que eles (${pct(R.eu.chk)} contra ${pct(R.ele.chk)}).`);
      else li.push(`✓ No checkout você fecha perto deles (${pct(R.eu.chk)} contra ${pct(R.ele.chk)}).`);
    }
  }
  const fim=R.atras.length?`<p><b>Onde você está atrás: ${esc(juntaE(R.atras.map(k=>ONDE[k])))}.</b> ${R.atras[0]==='cpc'?'Barateia o clique primeiro: é o que mais pesa no custo por venda.':R.atras[0]==='conv'?'Arruma a página e o link antes de subir lance ou verba.':'Arruma o checkout antes de subir lance ou verba.'}</p>`
    :`<p><b>Nada mostra você atrás deles.</b> Segue a ordem do dia.</p>`;
  return`<div class="comu pvs"><p>${tit} ${sub}</p>${tab}<ul class="pvsl">${li.map(x=>`<li>${x}</li>`).join('')}</ul>${fim}${nota}</div>`;
}
export const VS_CSS='.pil .pvsl{margin:6px 0;padding-left:20px;display:grid;gap:4px;font-size:14px;line-height:1.45}';
