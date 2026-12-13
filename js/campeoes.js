// Operacao dos Campeoes (campeoes.html). Calculadoras e sumario sao abertos; o manual completo vem da tabela
// "conteudos" e so assinante ativo com aparelho valido le (RLS e_cliente, SQL v17). A pagina so decide o que MOSTRAR.
const CFG=window.ZENCI_CONFIG||{};
const sb=(window.supabase&&CFG.url&&CFG.anonKey)?window.supabase.createClient(CFG.url,CFG.anonKey):null;
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ---------- numeros ---------- */
const nf=(v,d=0)=>v.toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d});
const us=(v,d=2)=>'US$ '+nf(v,d);
const rs=(v,d=0)=>'R$ '+nf(v,d);
const pc=(v,d=0)=>nf(v,d)+'%';
// aceita "1,5", "1.5", "1.000.000" e "R$ 5,70"; campo inteiro ignora separador de milhar
function lerNum(txt,inteiro){
  let s=String(txt).replace(/[^\d.,-]/g,'');
  if(inteiro)s=s.replace(/[.,]/g,'');
  else if(s.includes(','))s=s.replace(/\./g,'').replace(',','.');
  else if((s.match(/\./g)||[]).length>1)s=s.replace(/\./g,'');
  const v=parseFloat(s);
  return Number.isFinite(v)?v:NaN;
}

/* ---------- calculadoras ----------
   Campo com a mesma chave e o mesmo valor em todas (comissao, dolar, conversao, CPA em %): mudou numa, muda nas outras.
   O CPA e pensado em % da comissao: CPA alvo = comissao x %; CPC teto = CPA alvo x conversao. */
const PADRAO={meta:1000000,comissao:150,dolar:5.7,porCamp:0.75,conv:1.5,cpaPct:60,reemb:8,extra:5,orcDia:50,
  gAntes:200,vAntes:2.5,gDepois:260,vDepois:3,cpaAlvo:90,cpaReal:110,buscas:12000,parcela:85,ctr:15,gDia:500,diasPag:30,folga:7};
const CAMPOS={
  meta:{r:'Meta de faturamento no ano',u:'R$',int:true,min:1},
  comissao:{r:'Comissão média por venda',u:'US$',d:2,min:.01},
  dolar:{r:'Dólar',u:'R$',d:2,min:.01},
  porCamp:{r:'Vendas por dia de cada campanha vencedora',d:2,min:.01},
  conv:{r:'De cada 100 cliques, quantos compram',s:'%',d:2,min:.01,max:100},
  cpaPct:{r:'CPA alvo: quanto da comissão vai pro anúncio',s:'%',d:0,min:1,max:300},
  reemb:{r:'Reembolso',s:'%',d:1,min:0,max:99},
  extra:{r:'IOF + spread do cartão',s:'%',d:1,min:0,max:50},
  orcDia:{r:'Orçamento do teste por dia',u:'US$',d:0,min:1},
  gAntes:{r:'Gasto por dia antes',u:'US$',d:0,min:.01},
  vAntes:{r:'Vendas por dia antes',d:2,min:.01},
  gDepois:{r:'Gasto por dia depois',u:'US$',d:0,min:.01},
  vDepois:{r:'Vendas por dia depois',d:2,min:.01},
  cpaAlvo:{r:'CPA alvo',u:'US$',d:2,min:.01},
  cpaReal:{r:'CPA real das últimas 2 a 4 semanas',u:'US$',d:2,min:.01},
  buscas:{r:'Buscas por mês no país',int:true,min:1},
  parcela:{r:'Parcela de impressões',s:'%',d:0,min:1,max:100},
  ctr:{r:'CTR do anúncio',s:'%',d:1,min:.1,max:100},
  gDia:{r:'Gasto por dia',u:'US$',d:0,min:1},
  diasPag:{r:'Dias até a rede pagar',int:true,min:0},
  folga:{r:'Folga',s:'dias',int:true,min:0}
};
const sinal=v=>(v<0?'− ':'');
// cada saida: [rotulo, valor, dica, destaque] (destaque: 1, 'ok' ou 'ruim')
const CALC={
  milhao:{campos:['meta','comissao','dolar','cpaPct','porCamp'],usa:['reemb','extra'],conta(v){
    const venda=v.comissao*v.dolar,ano=v.meta/venda,dia=ano/365,camp=Math.ceil(dia/v.porCamp-1e-9);
    const gasto=v.meta*v.cpaPct/100*(1+v.extra/100),sobra=v.meta*(1-v.reemb/100)-gasto;
    return[['Vendas por dia',nf(dia,1),'todo dia, o ano inteiro',1],
      ['Campanhas vencedoras ao mesmo tempo',nf(camp),`no ritmo de ${nf(v.porCamp,2)} venda por dia cada uma`,1],
      ['Sobra no ano',sinal(sobra)+rs(Math.abs(sobra)),`antes de imposto e ferramentas, com reembolso de ${pc(v.reemb,1)} e IOF + spread de ${pc(v.extra,1)} (da calculadora de lance)`,sobra<0?'ruim':1],
      ['Cada venda vale',rs(venda),'comissão × dólar'],['Vendas no ano',nf(Math.round(ano))],
      ['Gasto em anúncio no ano',rs(gasto),`${pc(v.cpaPct)} do faturamento, mais IOF e spread`],
      ['Comissão por mês',us(v.meta/v.dolar/12,0),'o que a meta pede em dólar']];
  }},
  lance:{campos:['comissao','conv','cpaPct','reemb','extra','orcDia'],viz:['venda','regua'],conta(v){
    const cpa=v.comissao*v.cpaPct/100,teto=cpa*v.conv/100,liq=v.comissao*(1-v.reemb/100);
    const empPct=(1-v.reemb/100)/(1+v.extra/100)*100,sobra=liq-cpa*(1+v.extra/100),pausa=3*cpa;
    return[['CPC teto',us(teto),'o máximo por clique (CPA alvo × conversão): o limite de quem começa com cliques',1],
      ['CPA alvo',us(cpa),`${pc(v.cpaPct)} da comissão: a meta do CPA desejado`,1],
      ['Pausar se gastar sem venda',us(pausa,0),'3× o CPA alvo: só 5% de chance de ser azar',1],
      ['Sobra por venda',sinal(sobra)+us(Math.abs(sobra)),sobra<0?'prejuízo: o CPA passou do empate':`${pc(sobra/v.comissao*100)} da comissão, já sem reembolso e IOF`,sobra<0?'ruim':0],
      ['CPA de empate',pc(empPct,1),`${us(v.comissao*empPct/100)}: acima disso, cada venda dá prejuízo`],
      ['Ganho por clique (EPC)',us(liq*v.conv/100),'quanto vale cada clique, já sem o reembolso'],
      ['ROAS alvo',pc(10000/v.cpaPct),'100 ÷ CPA em %'],
      ['Revisar se gastar sem venda',us(2*cpa,0),'2× o CPA alvo: 14% de chance de ser azar'],
      ['Duração máxima do teste',nf(Math.max(1,Math.ceil(pausa/v.orcDia)))+' dias','com o orçamento por dia acima']];
  }},
  marginal:{campos:['gAntes','vAntes','gDepois','vDepois','cpaAlvo'],viz:['degraus'],conta(v){
    const a=v.gAntes/v.vAntes,d=v.gDepois/v.vDepois,dv=v.vDepois-v.vAntes,dg=v.gDepois-v.gAntes;
    if(dg<=0)return[['CPA médio antes',us(a)],['CPA médio depois',us(d)],['CPA marginal','—','o gasto depois tem que ser maior que o de antes']];
    const m=dv>0?dg/dv:Infinity,ok=m<=v.cpaAlvo;
    return[['CPA marginal',Number.isFinite(m)?us(m):'sem venda nova','quanto custou cada venda que o degrau trouxe',1],
      ['Veredito',ok?'Degrau pago':'Degrau caro',ok?'pode subir mais um degrau':'volta pro degrau anterior',ok?'ok':'ruim'],
      ['CPA médio antes',us(a)],['CPA médio depois',us(d)]];
  }},
  meta:{campos:['cpaReal','cpaAlvo','comissao'],emOrdem:true,conta(v){
    const pct=x=>pc(x/v.comissao*100);
    if(v.cpaReal<=v.cpaAlvo)return[['Degrau 1',`${us(v.cpaReal,0)} · ${pct(v.cpaReal)}`,'o CPA real já está no alvo: a meta começa nele',1]];
    const out=[];let c=v.cpaReal;
    for(let i=1;i<=15;i++){
      const chegou=c<=v.cpaAlvo+1e-9;
      out.push([`Degrau ${i}`,`${us(c,0)} · ${pct(c)}`,i===1?'começa no CPA real':chegou?'chegou no alvo':'10% abaixo do anterior, depois de 1 a 2 ciclos de venda estáveis',i===1||chegou?1:0]);
      if(chegou)break;c=Math.max(v.cpaAlvo,c*.9);
    }
    return out;
  }},
  teto:{campos:['buscas','parcela','ctr','conv','comissao'],conta(v){
    const cliques=v.buscas*v.parcela/100*v.ctr/100,vendas=cliques*v.conv/100;
    return[['Vendas por mês',nf(vendas,1),'o teto desse nome nesse país',1],['Cliques por mês',nf(Math.round(cliques))],
      ['Vendas por dia',nf(vendas/30,2)],['Comissão por mês',us(vendas*v.comissao,0)]];
  }},
  caixa:{campos:['gDia','diasPag','folga','dolar'],conta(v){
    const c=v.gDia*(v.diasPag+v.folga);
    return[['Caixa rodando',us(c,0),'antes do primeiro pagamento cobrir o gasto',1],['Em reais',rs(c*v.dolar),'no dólar acima',1]];
  }}
};

/* ---------- graficos (HTML desenhado, com a cor da marca; texto sempre em tinta de texto) ----------
   Sem data-v: acompanham as calculadoras ao vivo. Com data-v='{"...":...}': numeros fixos do exemplo do capitulo. */
const VIZ={
  // 100 cliques: quantos viram venda e quanto vale cada clique
  cem(v){
    const conv=Math.min(100,v.conv),cheios=Math.floor(conv),parte=conv-cheios,epc=v.comissao*v.conv/100;
    let g='';for(let i=0;i<100;i++)g+=i<cheios?'<i class="s"></i>':(i===cheios&&parte>0?`<i class="s p" style="--p:${Math.round(parte*100)}%"></i>`:'<i></i>');
    return`<p class="vt">De cada 100 cliques, quantos viram venda</p><div class="cem"><div class="cemG" role="img" aria-label="${esc(`De 100 cliques, ${nf(v.conv,1)} viram venda`)}">${g}</div>
      <ol class="cemT"><li><b>100</b> cliques</li><li><b>${nf(v.conv,1)}</b> viram venda (${pc(v.conv,1)})</li>
      <li>${nf(v.conv,1)} × ${us(v.comissao,0)} = <b>${us(v.conv*v.comissao,0)}</b></li><li>${us(v.conv*v.comissao,0)} ÷ 100 = <b>${us(epc)}</b> por clique</li></ol></div>
      <p class="vcap"><span class="vk s"></span> venda &nbsp; <span class="vk"></span> clique que não comprou</p>`;
  },
  // pra onde vai cada venda: anuncio, IOF/spread, reembolso e o que sobra
  venda(v){
    const C=v.comissao,ad=C*v.cpaPct/100,io=ad*v.extra/100,re=C*v.reemb/100,sobra=C-ad-io-re,tot=Math.max(C,ad+io+re);
    const partes=[['Anúncio',ad,'v1'],['IOF + spread',io,'v2'],['Reembolso',re,'v3']];if(sobra>0)partes.push(['Sobra',sobra,'v4']);
    const seg=([n,x,c])=>{const pr=x/C*100,tip=`${n}: ${us(x)} · ${pc(pr)} da comissão`;
      return x>0?`<span class="vseg ${c}" style="flex:${x/tot}" tabindex="0" role="img" aria-label="${esc(tip)}" data-tip="${esc(tip)}"><span>${esc(pc(pr))}</span></span>`:''};
    const marca=sobra<0?`<span class="vfim" style="left:${C/tot*100}%"><span>a comissão acaba aqui</span></span>`:'';
    return`<p class="vt">Pra onde vai cada venda de ${us(C,0)}</p><div class="vbarw"><div class="vbar">${partes.map(seg).join('')}</div>${marca}</div>
      <ul class="vleg">${partes.map(([n,x,c])=>`<li><i class="${c}"></i>${esc(n)} <b>${us(x)}</b></li>`).join('')}${sobra<0?`<li class="vneg"><span class="sem bad">✕ Prejuízo</span> <b>${us(-sobra)}</b> por venda</li>`:''}</ul>`;
  },
  // regua do CPA em %: folga, aperto e prejuizo
  regua(v){
    const emp=(1-v.reemb/100)/(1+v.extra/100)*100,folga=emp*.7,cpa=v.cpaPct;
    const fim=Math.max(110,Math.ceil(Math.max(emp*1.2,cpa*1.12)/10)*10),x=p=>Math.min(100,p/fim*100);
    const zona=cpa<=folga?['ok','✓ folga']:cpa<=emp?['warn','! aperto']:['bad','✕ prejuízo'];
    const rot=`Teu CPA: ${pc(cpa)}`;
    return`<p class="vt">A régua do CPA, em % da comissão</p>
      <div class="rg" role="img" aria-label="${esc(`${rot}, na faixa de ${zona[1].slice(2)}. Folga até ${pc(folga)}, aperto até ${pc(emp)}, prejuízo acima.`)}">
        <div class="rgT"><span class="rgz ok" style="flex:${folga}"></span><span class="rgz warn" style="flex:${emp-folga}"></span><span class="rgz bad" style="flex:${fim-emp}"></span></div>
        <span class="rgM" style="left:${x(cpa)}%"></span><span class="rgL${x(cpa)<24?' esq':x(cpa)>76?' dir':''}" style="left:${x(cpa)}%"><b>${esc(rot)}</b> <span class="sem ${zona[0]}">${esc(zona[1])}</span></span>
        <span class="rgK ini" style="left:0">0%</span><span class="rgK" style="left:${x(folga)}%">${pc(folga)}</span><span class="rgK" style="left:${x(emp)}%">${pc(emp)}</span><span class="rgK fim" style="left:100%">${pc(fim)}</span>
      </div>
      <ul class="rgLeg"><li><span class="sem ok">✓ Folga</span> até ${pc(folga)}: sobra 30% ou mais do que fica com você</li>
        <li><span class="sem warn">! Aperto</span> de ${pc(folga)} a ${pc(emp)}: ainda dá lucro, mas fino</li>
        <li><span class="sem bad">✕ Prejuízo</span> acima de ${pc(emp)}: o empate, com reembolso de ${pc(v.reemb,1)} e IOF + spread de ${pc(v.extra,1)}</li></ul>`;
  },
  // chance de zero venda so por azar, gastando 1 a 4 vezes o CPA alvo
  azar(v){
    const cpa=v.cpa||v.comissao*v.cpaPct/100,alt=130;
    const cols=[1,2,3,4].map(k=>{const p=Math.exp(-k)*100,cl=k===2?'warn':k===3?'bad':'',tag=k===2?'<span class="sem warn">! revisa</span>':k===3?'<span class="sem bad">✕ pausa</span>':'';
      const tip=`${k}× o CPA alvo (${us(cpa*k,0)}) sem venda: ${pc(p)} de chance de ser azar`;
      return`<div class="azc ${cl}" tabindex="0" role="img" aria-label="${esc(tip)}" data-tip="${esc(tip)}"><div class="azp"><b>${pc(p)}</b><span class="azb" style="height:${Math.max(3,p/40*alt)}px"></span></div><em>${k}×</em><small>${us(cpa*k,0)}</small><span class="aztag">${tag}</span></div>`});
    return`<p class="vt">Chance de não vender nada só por azar</p><div class="az">${cols.join('')}</div><p class="vcap">Gasto sem nenhuma venda, em CPAs alvo (e em dólar, no exemplo)</p>`;
  },
  // degrau de orcamento: quanto custou cada venda nova
  degraus(v){
    const dg=v.gDepois-v.gAntes,dv=v.vDepois-v.vAntes;
    if(!(dg>0))return'<p class="vcap">Põe um gasto depois maior que o de antes pra ver o degrau.</p>';
    const m=dv>0?dg/dv:Infinity,ok=m<=v.cpaAlvo,w=x=>x/v.gDepois*100;
    return`<p class="vt">O degrau de orçamento</p><div class="dg">
      <div class="dgL"><span class="dgR">Antes</span><div class="dgB"><span class="p1" style="width:${w(v.gAntes)}%"></span></div><span class="dgV"><b>${us(v.gAntes,0)}</b>/dia · ${nf(v.vAntes,1)} vendas · ${us(v.gAntes/v.vAntes)} cada</span></div>
      <div class="dgL"><span class="dgR">Depois</span><div class="dgB"><span class="p1" style="width:${w(v.gAntes)}%"></span><span class="p2 ${ok?'ok':'bad'}" style="width:${w(dg)}%"></span></div><span class="dgV"><b>${us(v.gDepois,0)}</b>/dia · ${nf(v.vDepois,1)} vendas · ${us(v.gDepois/v.vDepois)} cada (média)</span></div>
      <p class="dgN"><span class="sem ${ok?'ok':'bad'}">${ok?'✓ Degrau pago':'✕ Degrau caro'}</span> Os <b>${us(dg,0)}</b> a mais trouxeram <b>${dv>0?nf(dv,1)+' venda'+(dv>1?'s':''):'nenhuma venda'}</b>${Number.isFinite(m)?`: <b>${us(m)}</b> por venda nova, ${ok?'dentro':'acima'} do alvo de ${us(v.cpaAlvo,0)}`:''}.</p></div>`;
  }
};

const CHAVE='zs_campeoes';
const V=(()=>{let s={};try{s=JSON.parse(localStorage.getItem(CHAVE)||'{}')||{}}catch(e){}
  const v={...PADRAO};for(const k in PADRAO)if(Number.isFinite(s[k]))v[k]=s[k];return v})();
const guardar=()=>{try{localStorage.setItem(CHAVE,JSON.stringify(V))}catch(e){}};
const mostrar=k=>{const c=CAMPOS[k];return c.int?nf(V[k]):nf(V[k],c.d??2).replace(/,?0+$/,m=>m.startsWith(',')?'':m)};
const montadas=[];
let esconderDica=()=>{};
const redesenhar=()=>{esconderDica();montadas.forEach(f=>f())};

// tabela que nao cabe na tela rola de lado: precisa receber foco pra rolar pelo teclado
function rolaveis(){document.querySelectorAll('.tabw').forEach(w=>{
  const rola=w.scrollWidth>w.clientWidth+1,cap=w.querySelector('caption');
  if(rola){w.tabIndex=0;w.setAttribute('role','region');w.setAttribute('aria-label',(cap?cap.textContent:'Tabela')+' (role pro lado)')}
  else{w.removeAttribute('tabindex');w.removeAttribute('role');w.removeAttribute('aria-label')}})}
// quantas colunas pra n cartoes: 1 a 4 numa linha; mais que isso, 3 ou 4 por linha, o que deixar menos sobra
const colunas=n=>n<=4?n:(n%3===0?3:n%4===0?4:(n%4>=n%3?4:3));
// rotulo de % dentro do pedaco da barra: so aparece se couber com folga (o valor continua na legenda e na dica)
function caberRotulos(el){el.querySelectorAll('.vseg').forEach(s=>{const t=s.firstElementChild;if(!t)return;t.hidden=false;
  t.hidden=t.getBoundingClientRect().width+16>s.getBoundingClientRect().width})}

function montarViz(el){
  const nome=el.dataset.viz;if(!VIZ[nome]||el.dataset.pronta)return;
  el.dataset.pronta='1';
  let fixo=null;try{fixo=el.dataset.v?JSON.parse(el.dataset.v):null}catch(e){}
  const render=()=>{
    const v=fixo?{...PADRAO,...fixo}:V;
    if(Object.values(v).some(x=>typeof x==='number'&&!Number.isFinite(x))){el.innerHTML='<p class="vcap">Confere os números da calculadora.</p>';return}
    el.innerHTML=VIZ[nome](v);caberRotulos(el);
  };
  if(!fixo)montadas.push(render);
  render();
}

function montarCalc(el){
  const nome=el.dataset.calc,def=CALC[nome];if(!def||el.dataset.pronta)return;
  el.dataset.pronta='1';
  const id='c'+nome;
  el.innerHTML=`<div class="cin">${def.campos.map(k=>{const c=CAMPOS[k];return`<label class="cf"><span class="cr">${esc(c.r)}</span>
    <span class="ciw">${c.u?`<i>${esc(c.u)}</i>`:''}<input type="text" inputmode="decimal" autocomplete="off" data-k="${k}" id="${id}_${k}" value="${esc(mostrar(k))}">${c.s?`<i>${esc(c.s)}</i>`:''}</span></label>`}).join('')}</div>
    <div class="cout" aria-live="polite"></div>${(def.viz||[]).map(n=>`<div class="viz dentro" data-viz="${n}"></div>`).join('')}<button type="button" class="creset">Voltar aos números do exemplo</button>`;
  const out=el.querySelector('.cout');
  const render=()=>{
    const ok=[...def.campos,...(def.usa||[])].every(k=>Number.isFinite(V[k]));
    if(!ok){out.innerHTML='<p class="cerro">Confere os números destacados.</p>';return}
    const tile=([r,val,dica,dest])=>`<div class="co${dest?' dest':''}${dest==='ok'||dest==='ruim'?' '+dest:''}"><span class="cr">${esc(r)}</span><b>${esc(val)}</b>${dica?`<small>${esc(dica)}</small>`:''}</div>`;
    const itens=def.conta(V);
    // em ordem (a escada da meta) ou os principais primeiro, em destaque, e o resto embaixo
    const grade=(cl,xs)=>`<div class="cg ${cl}" style="--c:${colunas(xs.length)}">${xs.map(tile).join('')}</div>`;
    if(def.emOrdem){out.innerHTML=grade('cg1',itens);return}
    const dest=itens.filter(x=>x[3]),resto=itens.filter(x=>!x[3]);
    out.innerHTML=(dest.length?grade('cg1',dest):'')+(resto.length?grade('cg2',resto):'');
  };
  montadas.push(render);
  el.querySelectorAll('.viz[data-viz]').forEach(montarViz);
  el.addEventListener('input',e=>{
    const inp=e.target.closest('input[data-k]');if(!inp)return;
    const k=inp.dataset.k,c=CAMPOS[k],v=lerNum(inp.value,c.int);
    const ruim=!Number.isFinite(v)||v<(c.min??-Infinity)||v>(c.max??Infinity);
    inp.setAttribute('aria-invalid',ruim?'true':'false');
    V[k]=ruim?NaN:v;
    // mesma chave nas outras calculadoras acompanha
    if(!ruim)document.querySelectorAll(`input[data-k="${k}"]`).forEach(o=>{if(o!==inp){o.value=mostrar(k);o.removeAttribute('aria-invalid')}});
    redesenhar();
    if(!ruim)guardar();
  });
  el.addEventListener('focusout',e=>{const inp=e.target.closest('input[data-k]');if(inp&&Number.isFinite(V[inp.dataset.k]))inp.value=mostrar(inp.dataset.k)});
  el.querySelector('.creset').addEventListener('click',()=>{
    for(const k of def.campos)V[k]=PADRAO[k];
    document.querySelectorAll('input[data-k]').forEach(o=>{if(def.campos.includes(o.dataset.k)){o.value=mostrar(o.dataset.k);o.removeAttribute('aria-invalid')}});
    redesenhar();guardar();
  });
  render();
}

// dica dos graficos: no mouse e no teclado (o mesmo texto tambem esta na legenda ou no nome acessivel)
function ligarDicas(){
  const d=document.createElement('div');d.className='vtip';d.setAttribute('role','tooltip');d.hidden=true;document.body.append(d);
  let ancora=null;
  const posicionar=()=>{if(!ancora)return;const r=ancora.getBoundingClientRect(),w=d.offsetWidth,h=d.offsetHeight;
    d.style.left=Math.max(8,Math.min(innerWidth-w-8,r.left+r.width/2-w/2))+'px';d.style.top=(r.top+scrollY-h-10)+'px'};
  const mostrarDica=a=>{ancora=a;d.textContent=a.dataset.tip;d.hidden=false;posicionar()};
  const esconder=()=>{ancora=null;d.hidden=true};
  esconderDica=esconder;
  document.addEventListener('pointerover',e=>{const a=e.target.closest('[data-tip]');if(a)mostrarDica(a)});
  document.addEventListener('pointerout',e=>{const a=e.target.closest('[data-tip]');if(a&&a!==document.activeElement)esconder()});
  document.addEventListener('focusin',e=>{const a=e.target.closest('[data-tip]');if(a)mostrarDica(a);else esconder()});
  document.addEventListener('focusout',e=>{if(e.target.closest('[data-tip]'))esconder()});
  // o foco pelo teclado rola a pagina ate o grafico: a dica acompanha em vez de sumir
  addEventListener('scroll',posicionar,{passive:true});
  const medir=()=>{document.querySelectorAll('.viz').forEach(caberRotulos);rolaveis()};
  addEventListener('resize',medir);
  // a fonte da marca chega depois: mede de novo os rotulos das barras
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(medir);
}

/* ---------- sumario, progresso, tema ---------- */
const travado=()=>document.body.dataset.estado!=='aberto';
function ligarSumario(){
  const toc=$('toc'),btn=$('tocBtn');
  const fechar=()=>{document.body.classList.remove('tocAberto');btn.setAttribute('aria-expanded','false')};
  btn.addEventListener('click',()=>{const a=!document.body.classList.contains('tocAberto');document.body.classList.toggle('tocAberto',a);btn.setAttribute('aria-expanded',String(a))});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('tocAberto')){fechar();btn.focus()}});
  toc.addEventListener('click',e=>{
    const a=e.target.closest('a');if(!a)return;fechar();
    // capitulo trancado: leva pro aviso do manual
    if(a.dataset.cap&&travado()&&!document.getElementById(a.hash.slice(1))){e.preventDefault();irPara('trava')}
  });
}
function irPara(id){
  const el=$(id);if(!el)return;
  el.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});
  const foco=id==='trava'?$('travaT'):el;
  if(foco){if(!foco.hasAttribute('tabindex'))foco.setAttribute('tabindex','-1');foco.focus({preventScroll:true})}
}
let observador=null;
function vigiarSecoes(){
  if(observador)observador.disconnect();
  const links=[...document.querySelectorAll('#toc a')],porId=new Map(links.map(a=>[a.hash.slice(1),a]));
  observador=new IntersectionObserver(es=>{
    for(const e of es){if(!e.isIntersecting)continue;
      links.forEach(a=>a.removeAttribute('aria-current'));
      const a=porId.get(e.target.id);if(a){a.setAttribute('aria-current','true');$('miniT').textContent=a.textContent.replace(/^\d+/,'').trim()}
      else if(e.target.id==='trava')$('miniT').textContent='O manual completo'}
  },{rootMargin:'-20% 0px -70% 0px'});
  for(const id of [...porId.keys(),'trava']){const s=$(id);if(s)observador.observe(s)}
}
function ligarProgresso(){
  const p=$('prog');let pedido=0;
  const atualizar=()=>{pedido=0;const h=document.documentElement,max=h.scrollHeight-innerHeight;p.style.transform=`scaleX(${max>0?Math.min(1,scrollY/max):0})`;
    document.body.classList.toggle('rolou',scrollY>innerHeight*.6)};
  addEventListener('scroll',()=>{if(!pedido)pedido=requestAnimationFrame(atualizar)},{passive:true});
  addEventListener('resize',atualizar);atualizar();
}
function ligarTema(){
  const b=$('temaBtn');
  const ui=()=>{const c=document.documentElement.dataset.tema==='claro';b.textContent=c?'☾':'☀';b.setAttribute('aria-label',c?'Mudar para o modo escuro':'Mudar para o modo claro')};
  b.addEventListener('click',()=>{const c=document.documentElement.dataset.tema!=='claro';if(c)document.documentElement.dataset.tema='claro';else delete document.documentElement.dataset.tema;
    try{localStorage.setItem('zs_tema',c?'claro':'escuro')}catch(e){}ui()});
  ui();
}

/* ---------- manual (so assinante) ---------- */
const ZAP='https://wa.me/5547988356496?text='+encodeURIComponent('Oi! Quero falar sobre a minha assinatura do ZenSpy.');
const likeLiteral=s=>s.replace(/[\\%_*]/g,c=>'\\'+c);
function estado(e,msg){
  document.body.dataset.estado=e;
  const m=$('travaMsg');m.innerHTML=msg||'';m.hidden=!msg;
  document.querySelectorAll('#toc a[data-cap]').forEach(a=>{
    a.classList.toggle('lock',e!=='aberto');
    if(e!=='aberto')a.setAttribute('aria-label',a.textContent.replace(/^\d+/,'').trim()+' (só assinantes)');else a.removeAttribute('aria-label');
  });
}
function abrirManual(linha){
  const c=$('manualC');
  // HTML do proprio ZenSpy: so o robo grava (service_role) e o robo/conteudo.py barra script e atributo de evento
  c.innerHTML=linha.html;
  c.querySelectorAll('a[href^="http"]').forEach(a=>{a.target='_blank';a.rel='noopener'});
  c.querySelectorAll('.calc[data-calc]').forEach(montarCalc);
  c.querySelectorAll('.viz[data-viz]').forEach(montarViz);
  rolaveis();
  if(linha.atualizado_em){const d=new Date(linha.atualizado_em);if(!isNaN(d)){const t=$('atualizado');t.textContent='Manual atualizado em '+d.toLocaleDateString('pt-BR',{day:'numeric',month:'long',year:'numeric'});t.hidden=false}}
  estado('aberto');
  $('heroCta').innerHTML='<a class="btn sig" href="#virada">Começar a ler</a><a class="btn ghost" href="#lances">Ir pros lances</a>';
  vigiarSecoes();
  // quem chegou com #capitulo no endereco: a secao so existe agora
  const alvo=decodeURIComponent(location.hash.slice(1));
  if(alvo&&c.querySelector('#'+CSS.escape(alvo)))requestAnimationFrame(()=>$(alvo).scrollIntoView({block:'start'}));
}
async function carregarManual(){
  if(!sb)return estado('trava');
  let session=null;
  try{({data:{session}}=await sb.auth.getSession())}catch(e){}
  if(!session)return estado('trava');
  const email=String(session.user.email||'');
  const[cont,cli,val]=await Promise.all([
    sb.from('conteudos').select('html,atualizado_em').eq('slug','campeoes').maybeSingle(),
    sb.from('clientes').select('ativo,expira_em').ilike('email',likeLiteral(email)).limit(1),
    sb.rpc('sessao_valida')]);
  if(cont.data&&cont.data.html)return abrirManual(cont.data);
  const jwtRuim=[cont.error,cli.error].some(e=>e&&(e.status===401||e.code==='PGRST301'||/jwt/i.test(e.message||'')));
  if(jwtRuim)return estado('trava','Tua sessão venceu. Entra de novo pelo painel e volta aqui.');
  if(!val.error&&val.data===false)return estado('trava','Tua conta foi aberta em outro aparelho e este foi desconectado. Entra de novo pelo painel pra ler aqui.');
  const c=cli.data&&cli.data[0];
  const ativo=!!c&&c.ativo===true&&(!c.expira_em||new Date(c.expira_em)>new Date());
  if(!ativo){$('travaCta').innerHTML=`<a class="btn sig" href="./#planos">Ver os planos</a><a class="btn ghost" href="${ZAP}" target="_blank" rel="noopener">Falar com o suporte</a>`;
    return estado('trava',`${esc(email)} não está com a assinatura ativa. Se acha que é engano, chama o suporte.`)}
  // assinante ativo e o manual nao veio: ainda nao publicado ou falha de rede
  if(cont.error)console.error('conteudos',cont.error);
  estado('publicando');
}

document.querySelectorAll('.calc[data-calc]').forEach(montarCalc);
document.querySelectorAll('.viz[data-viz]').forEach(montarViz);
ligarDicas();ligarSumario();ligarProgresso();ligarTema();vigiarSecoes();
estado('carregando');
carregarManual().catch(e=>{console.error(e);estado('trava')});
