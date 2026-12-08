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
   Campo com a mesma chave e o mesmo valor em todas (comissao, dolar, conversao): mudou numa, muda nas outras. */
const PADRAO={meta:1000000,comissao:150,dolar:5.7,porCamp:0.75,conv:1.5,reemb:8,margem:30,extra:5,orcDia:50,
  gAntes:200,vAntes:2.5,gDepois:260,vDepois:3,cpaAlvo:92,buscas:12000,parcela:85,ctr:15,gDia:500,diasPag:30,folga:7};
const CAMPOS={
  meta:{r:'Meta de faturamento no ano',u:'R$',int:true,min:1},
  comissao:{r:'Comissão média por venda',u:'US$',d:2,min:.01},
  dolar:{r:'Dólar',u:'R$',d:2,min:.01},
  porCamp:{r:'Vendas por dia de cada campanha vencedora',d:2,min:.01},
  conv:{r:'Conversão do clique em venda',s:'%',d:2,min:.01,max:100},
  reemb:{r:'Reembolso',s:'%',d:1,min:0,max:99},
  margem:{r:'Margem que você quer guardar',s:'%',d:0,min:0,max:95},
  extra:{r:'Custo extra do gasto (IOF + spread)',s:'%',d:1,min:0,max:50},
  orcDia:{r:'Orçamento do teste por dia',u:'US$',d:0,min:1},
  gAntes:{r:'Gasto por dia antes',u:'US$',d:0,min:.01},
  vAntes:{r:'Vendas por dia antes',d:2,min:.01},
  gDepois:{r:'Gasto por dia depois',u:'US$',d:0,min:.01},
  vDepois:{r:'Vendas por dia depois',d:2,min:.01},
  cpaAlvo:{r:'CPA alvo',u:'US$',d:2,min:.01},
  buscas:{r:'Buscas por mês no país',int:true,min:1},
  parcela:{r:'Parcela de impressões',s:'%',d:0,min:1,max:100},
  ctr:{r:'CTR do anúncio',s:'%',d:1,min:.1,max:100},
  gDia:{r:'Gasto por dia',u:'US$',d:0,min:1},
  diasPag:{r:'Dias até a rede pagar',int:true,min:0},
  folga:{r:'Folga',s:'dias',int:true,min:0}
};
// cada saida: [rotulo, valor, dica, destaque?]
const CALC={
  milhao:{campos:['meta','comissao','dolar','porCamp'],conta(v){
    const venda=v.comissao*v.dolar,ano=v.meta/venda,dia=ano/365,camp=Math.ceil(dia/v.porCamp-1e-9);
    return[['Cada venda vale',rs(venda,0),'comissão × dólar'],['Vendas no ano',nf(Math.round(ano))],
      ['Vendas por dia',nf(dia,1),'todo dia, o ano inteiro',1],
      ['Campanhas vencedoras ao mesmo tempo',nf(camp),`no ritmo de ${nf(v.porCamp,2)} venda por dia cada uma`,1],
      ['Comissão por mês',us(v.meta/v.dolar/12,0),'o que a meta pede em dólar']];
  }},
  lance:{campos:['comissao','conv','reemb','margem','extra','orcDia'],conta(v){
    const liq=v.comissao*(1-v.reemb/100),epc=liq*v.conv/100,eq=epc/(1+v.extra/100),teto=eq*(1-v.margem/100),
      cpa=liq*(1-v.margem/100)/(1+v.extra/100),roas=v.comissao/cpa*100,pausa=3*cpa;
    return[['Comissão líquida',us(liq),'sem o reembolso'],['EPC',us(epc),'quanto vale cada clique'],
      ['CPC de equilíbrio',us(eq),'acima disso, cada clique dá prejuízo'],
      ['CPC teto',us(teto),'limite máximo de lance na fase de teste',1],
      ['CPA alvo',us(cpa),'o número do CPA desejado na fase 3',1],
      ['ROAS alvo',pc(roas),'se o valor enviado ao Google for a comissão'],
      ['Revisar se gastar sem venda',us(2*cpa,0),'2× o CPA alvo: chance de ser só azar, 14%'],
      ['Pausar se gastar sem venda',us(pausa,0),'3× o CPA alvo: chance de ser só azar, 5%',1],
      ['Duração máxima do teste',nf(Math.max(1,Math.ceil(pausa/v.orcDia)))+' dias','com o orçamento por dia acima']];
  }},
  marginal:{campos:['gAntes','vAntes','gDepois','vDepois','cpaAlvo'],conta(v){
    const a=v.gAntes/v.vAntes,d=v.gDepois/v.vDepois,dv=v.vDepois-v.vAntes,dg=v.gDepois-v.gAntes;
    if(dg<=0)return[['CPA médio antes',us(a)],['CPA médio depois',us(d)],['CPA marginal','—','o gasto depois tem que ser maior que o de antes']];
    const m=dv>0?dg/dv:Infinity,ok=m<=v.cpaAlvo;
    return[['CPA médio antes',us(a)],['CPA médio depois',us(d)],
      ['CPA marginal',Number.isFinite(m)?us(m):'sem venda nova','o custo das vendas que o degrau trouxe',1],
      ['Veredito',ok?'Degrau pago':'Degrau caro',ok?'pode subir mais um degrau':'volta pro degrau anterior',ok?'ok':'ruim']];
  }},
  teto:{campos:['buscas','parcela','ctr','conv','comissao'],conta(v){
    const cliques=v.buscas*v.parcela/100*v.ctr/100,vendas=cliques*v.conv/100;
    return[['Cliques por mês',nf(Math.round(cliques))],['Vendas por mês',nf(vendas,1),'o teto desse nome nesse país',1],
      ['Vendas por dia',nf(vendas/30,2)],['Comissão por mês',us(vendas*v.comissao,0)]];
  }},
  caixa:{campos:['gDia','diasPag','folga','dolar'],conta(v){
    const c=v.gDia*(v.diasPag+v.folga);
    return[['Caixa rodando',us(c,0),'antes do primeiro pagamento cobrir o gasto',1],['Em reais',rs(c*v.dolar,0),'no dólar acima',1]];
  }}
};

const CHAVE='zs_campeoes';
const V=(()=>{let s={};try{s=JSON.parse(localStorage.getItem(CHAVE)||'{}')||{}}catch(e){}
  const v={...PADRAO};for(const k in PADRAO)if(Number.isFinite(s[k]))v[k]=s[k];return v})();
const guardar=()=>{try{localStorage.setItem(CHAVE,JSON.stringify(V))}catch(e){}};
const mostrar=k=>{const c=CAMPOS[k];return c.int?nf(V[k]):nf(V[k],c.d??2).replace(/,?0+$/,m=>m.startsWith(',')?'':m)};
const montadas=[];

function montarCalc(el){
  const nome=el.dataset.calc,def=CALC[nome];if(!def||el.dataset.pronta)return;
  el.dataset.pronta='1';
  const id='c'+nome;
  el.innerHTML=`<div class="cin">${def.campos.map(k=>{const c=CAMPOS[k];return`<label class="cf"><span class="cr">${esc(c.r)}</span>
    <span class="ciw">${c.u?`<i>${esc(c.u)}</i>`:''}<input type="text" inputmode="decimal" autocomplete="off" data-k="${k}" id="${id}_${k}" value="${esc(mostrar(k))}">${c.s?`<i>${esc(c.s)}</i>`:''}</span></label>`}).join('')}</div>
    <div class="cout" aria-live="polite"></div><button type="button" class="creset">Voltar aos números do exemplo</button>`;
  const out=el.querySelector('.cout');
  const render=()=>{
    const ok=def.campos.every(k=>Number.isFinite(V[k]));
    if(!ok){out.innerHTML='<p class="cerro">Confere os números destacados.</p>';return}
    // resultados principais primeiro, em destaque; o resto embaixo
    const tile=([r,val,dica,dest])=>`<div class="co${dest?' dest':''}${dest==='ok'||dest==='ruim'?' '+dest:''}"><span class="cr">${esc(r)}</span><b>${esc(val)}</b>${dica?`<small>${esc(dica)}</small>`:''}</div>`;
    const itens=def.conta(V),dest=itens.filter(x=>x[3]),resto=itens.filter(x=>!x[3]);
    out.innerHTML=(dest.length?`<div class="cg cg1">${dest.map(tile).join('')}</div>`:'')+(resto.length?`<div class="cg cg2">${resto.map(tile).join('')}</div>`:'');
  };
  montadas.push(render);
  el.addEventListener('input',e=>{
    const inp=e.target.closest('input[data-k]');if(!inp)return;
    const k=inp.dataset.k,c=CAMPOS[k],v=lerNum(inp.value,c.int);
    const ruim=!Number.isFinite(v)||v<(c.min??-Infinity)||v>(c.max??Infinity);
    inp.setAttribute('aria-invalid',ruim?'true':'false');
    V[k]=ruim?NaN:v;
    // mesma chave nas outras calculadoras acompanha
    if(!ruim)document.querySelectorAll(`input[data-k="${k}"]`).forEach(o=>{if(o!==inp){o.value=mostrar(k);o.removeAttribute('aria-invalid')}});
    montadas.forEach(f=>f());
    if(!ruim)guardar();
  });
  el.addEventListener('focusout',e=>{const inp=e.target.closest('input[data-k]');if(inp&&Number.isFinite(V[inp.dataset.k]))inp.value=mostrar(inp.dataset.k)});
  el.querySelector('.creset').addEventListener('click',()=>{
    for(const k of def.campos)V[k]=PADRAO[k];
    document.querySelectorAll('input[data-k]').forEach(o=>{if(def.campos.includes(o.dataset.k)){o.value=mostrar(o.dataset.k);o.removeAttribute('aria-invalid')}});
    montadas.forEach(f=>f());guardar();
  });
  render();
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
ligarSumario();ligarProgresso();ligarTema();vigiarSecoes();
estado('carregando');
carregarManual().catch(e=>{console.error(e);estado('trava')});
