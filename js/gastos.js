// Gastos da operação (gastos.html): MCCs, contas, campanhas, gasto, comissão, cobranças e o acerto entre os sócios.
// Os dados ficam na tabela gastos_docs (SQL v20), um registro por item. Quem barra de verdade é o RLS do banco:
// só e-mail que está em gastos_socios lê ou grava. A página só decide o que MOSTRAR.
const CFG=window.ZENCI_CONFIG||{};
// Link do e-mail vencido volta com #error=...: lê antes do cliente do Supabase limpar o endereço.
const ERRO_LINK=(()=>{
  const h=new URLSearchParams(location.hash.slice(1)),q=new URLSearchParams(location.search);
  const cod=h.get('error_code')||q.get('error_code'),desc=h.get('error_description')||q.get('error_description')||h.get('error')||q.get('error');
  if(!cod&&!desc)return'';
  try{history.replaceState(null,'',location.pathname)}catch(e){}
  return cod==='otp_expired'||/expired|invalid|used/i.test(desc||'')?'Esse link já foi usado ou venceu. Peça um código novo aqui embaixo.':'Não rolou entrar com esse link. Peça um código novo aqui embaixo.';
})();
const sb=(window.supabase&&CFG.url&&CFG.anonKey)?window.supabase.createClient(CFG.url,CFG.anonKey):null;

const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const emailValido=e=>typeof e==='string'&&e.length<=254&&/^[a-z0-9._%+-]{1,64}@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*\.[a-z]{2,}$/i.test(e);
const espera=ms=>new Promise(r=>setTimeout(r,ms));
const pad=n=>String(n).padStart(2,'0');
const ymd=t=>t.getFullYear()+'-'+pad(t.getMonth()+1)+'-'+pad(t.getDate());
const hoje=()=>ymd(new Date());
const somaDia=(s,n)=>{const[y,m,d]=s.split('-').map(Number);return ymd(new Date(y,m-1,d+n))};
const dias=(a,b)=>{const out=[];for(let d=a;d<=b&&out.length<1200;d=somaDia(d,1))out.push(d);return out};
const MESES=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const dm=s=>s?s.slice(8,10)+'/'+s.slice(5,7):'';
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
const nomeMes=m=>{const[y,mm]=m.split('-');return MESES[+mm-1]+(y!==hoje().slice(0,4)?' de '+y:'')};
const novoId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const num=v=>{const n=Number(v);return isFinite(n)?n:0};
const ICO='<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M4 2l4 4-4 4" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
const ST_CONTA={ativa:'Ativa',analise:'Em análise',suspensa:'Suspensa',pausada:'Pausada',encerrada:'Encerrada'};
const ST_CAMP={ativa:'Ativa',pausada:'Pausada',removida:'Removida'};
const REDES=['ClickBank','Digistore24','BuyGoods','MaxWeb','MediaScalers','SmartAdv','ClicksAdv','Gurumedia','AdCombo'];
const PAISES=['US','GB','CA','AU','NZ','IE','DE','AT','CH','FR','ES','IT','PT','NL','SE','DK','NO','FI','PL','BR','MX'];
const CATS=['Ferramenta','Domínio e hospedagem','Compra ou aquecimento de conta','Proxy ou VPS','Criativos','Imposto','Outro'];
const CFG0={moeda:'BRL',cambio:{USD:5.1,EUR:5.95},iof:3.5,socios:[],recebe:'',alerta:{semVenda:3,roi:0,estouro:1.2,parado:2}};
const COLS=['mccs','contas','camps','met','pags','custos'];
const vazioDados=()=>({mccs:{},contas:{},camps:{},met:{},pags:{},custos:{},cfg:CFG0});
const R=vazioDados();let D=R;
const S={demo:false,real:false,carregado:false,view:'',email:'',dono:false,acesso:[],gen:0,salvando:0,syncEm:null,erroSync:false,undo:null,
  ui:{per:'mes',mcc:'',conta:'',mes:'',lconta:'',dmes:'',sper:'mes',aberto:{},semGuia:false}};
try{Object.assign(S.ui,JSON.parse(localStorage.getItem('zs_gastos_ui')||'{}'))}catch(e){}
const guardaUI=()=>{try{localStorage.setItem('zs_gastos_ui',JSON.stringify(S.ui))}catch(e){}};
const mescla=(a,b)=>{const o={...a};for(const k in b){o[k]=b[k]&&typeof b[k]==='object'&&!Array.isArray(b[k])&&a[k]&&typeof a[k]==='object'?mescla(a[k],b[k]):b[k]}return o};

/* ---------- números e moeda ---------- */
const fN=(v,d=0)=>new Intl.NumberFormat('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d}).format(v);
const fM=(v,c,d)=>{c=c||D.cfg.moeda;const a=Math.abs(v);d=d??(a>=1000?0:2);return new Intl.NumberFormat('pt-BR',{style:'currency',currency:c,minimumFractionDigits:d,maximumFractionDigits:d}).format(v).replace('-','−')};
const fC=v=>(D.cfg.moeda==='USD'?'US$ ':D.cfg.moeda==='EUR'?'€ ':'R$ ')+new Intl.NumberFormat('pt-BR',{notation:'compact',maximumFractionDigits:1}).format(v);
const fP=v=>isFinite(v)?((v>0?'+':'')+fN(v*100)+'%').replace('-','−'):'—';
const paraBase=(v,m)=>{const c=D.cfg.cambio||{},usd=num(c.USD)||5,eur=num(c.EUR)||6;const brl=m==='USD'?v*usd:m==='EUR'?v*eur:v;return D.cfg.moeda==='USD'?brl/usd:D.cfg.moeda==='EUR'?brl/eur:brl};

/* ---------- soma tudo num intervalo; filtro f: {mcc:'' | '-' | id, conta:''|id} ---------- */
const z=()=>({g:0,r:0,v:0,cl:0,im:0,cv:0});
const passa=(ct,cid,f)=>!(f.mcc&&f.mcc!==((ct&&ct.mcc)||'-'))&&!(f.conta&&f.conta!==cid);
function agrega(ini,fim,f={}){
  const T=z(),dia={},camp={},conta={},mcc={},iof=1+num(D.cfg.iof)/100;
  for(const k in D.met){const doc=D.met[k],c=D.camps[doc.c];if(!c)continue;const ct=D.contas[c.conta]||{};
    if(!passa(ct,c.conta,f)||doc.m+'-31'<ini||doc.m+'-01'>fim)continue;
    const fx=ct.iof?iof:1,mc=ct.mcc||'-';
    for(const dd in doc.d||{}){const d=doc.m+'-'+dd;if(d<ini||d>fim)continue;const a=doc.d[dd]||[];
      const x={g:paraBase(num(a[0])*fx,ct.moeda||'BRL'),cl:num(a[1]),im:num(a[2]),cv:num(a[3]),v:num(a[4]),r:paraBase(num(a[5]),'USD')};
      for(const t of [T,dia[d]||(dia[d]=z()),camp[doc.c]||(camp[doc.c]=z()),conta[c.conta]||(conta[c.conta]=z()),mcc[mc]||(mcc[mc]=z())])for(const q in x)t[q]+=x[q];}}
  return{T,dia,camp,conta,mcc};
}
const datas=()=>{let a='',b='';for(const k in D.met){const doc=D.met[k];for(const dd in doc.d||{}){const d=doc.m+'-'+dd;if(!a||d<a)a=d;if(!b||d>b)b=d}}return[a,b]};
const ultimoDia=cid=>{let u='';for(const k in D.met){const doc=D.met[k];if(doc.c!==cid)continue;for(const dd in doc.d||{}){const d=doc.m+'-'+dd;if(num(doc.d[dd][0])>0&&d>u)u=d}}return u};
const PER=[['hoje','Hoje'],['ontem','Ontem'],['7d','7 dias'],['30d','30 dias'],['mes','Este mês'],['mesant','Mês passado'],['tudo','Tudo']];
function intervalo(p){const h=hoje();
  if(p==='hoje')return[h,h];if(p==='ontem'){const o=somaDia(h,-1);return[o,o]}
  if(p==='7d')return[somaDia(h,-6),h];if(p==='30d')return[somaDia(h,-29),h];
  if(p==='mesant'){const[y,m]=h.split('-').map(Number);return[ymd(new Date(y,m-2,1)),ymd(new Date(y,m-1,0))]}
  if(p==='tudo'){const[a]=datas();return[a&&a<h?a:h,h]}
  return[h.slice(0,8)+'01',h]}
const nomePer=p=>({hoje:'Hoje',ontem:'Ontem','7d':'Últimos 7 dias','30d':'Últimos 30 dias',mes:cap(nomeMes(hoje().slice(0,7)))+' até agora',mesant:cap(nomeMes(intervalo('mesant')[0].slice(0,7))),tudo:'Desde o começo'})[p];
const anterior=([a,b])=>{const n=dias(a,b).length;return[somaDia(a,-n),somaDia(a,-1)]};
const lucro=x=>x.r-x.g;const roi=x=>x.g>0?(x.r-x.g)/x.g:NaN;

/* ---------- alertas de agora (não do período), cada um com o que fazer ---------- */
function alertas(f){
  const h=hoje(),a=mescla(CFG0.alerta,D.cfg.alerta||{}),out=[],N=Math.max(1,Math.round(num(a.semVenda))||3);
  const rN=agrega(somaDia(h,-(N-1)),h,f),r7=agrega(somaDia(h,-6),h,f),r30=agrega(somaDia(h,-29),h,f),parados=[];
  for(const[id,ct]of Object.entries(D.contas)){if(!passa(ct,id,f))continue;const g=(r30.conta[id]||z()).g;
    if(ct.status==='suspensa')out.push({n:3,t:`${ct.nome}: conta suspensa${ct.suspensa_em?' em '+dm(ct.suspensa_em):''}`,d:(g?`Gastou ${fM(g)} nos últimos 30 dias. `:'')+(ct.motivo?'Motivo: '+ct.motivo+'.':''),f:'Não coloque mais dinheiro nela. Leia o motivo no e-mail do Google Ads antes de decidir se vale contestar.'});
    if(ct.status==='analise')out.push({n:2,t:`${ct.nome}: conta em análise`,d:'O Google está revisando a conta.',f:'Segure o orçamento até a análise acabar e confira o e-mail do Google Ads.'})}
  for(const[id,c]of Object.entries(D.camps)){const ct=D.contas[c.conta];if(!ct||!passa(ct,c.conta,f)||c.status!=='ativa'||ct.status==='suspensa'||ct.status==='encerrada')continue;
    const x=rN.camp[id];if(x&&x.g>0&&x.v===0)out.push({n:2,t:`${c.nome}: ${fM(x.g)} em ${N} ${N>1?'dias':'dia'} sem venda`,d:ct.nome,f:'Confira se o link de afiliado e o rastreio estão abrindo certo. Se estiverem, pause ou baixe o lance.'});
    const y=r7.camp[id];if(y&&y.g>0&&y.v>0&&roi(y)<num(a.roi)/100)out.push({n:2,t:`${c.nome}: ROI de ${fP(roi(y))} em 7 dias`,d:`Gasto ${fM(y.g)}, comissão ${fM(y.r)}.`,f:'Abra os termos de pesquisa: corte os que gastam sem vender e reveja o CPC máximo.'});
    if(num(c.orc)>0)for(let i=0;i<3;i++){const d=somaDia(h,-i),doc=D.met[id+'_'+d.slice(0,7)],v=doc&&doc.d&&doc.d[d.slice(8)];if(v&&num(v[0])>num(c.orc)*num(a.estouro||1.2)){out.push({n:1,t:`${c.nome}: gastou ${fM(num(v[0]),ct.moeda)} em ${dm(d)}`,d:`Orçamento diário de ${fM(num(c.orc),ct.moeda)}.`,f:'O Google pode gastar até o dobro do orçamento num dia e compensa no mês. Se repetir, baixe o orçamento.'});break}}
    const u=ultimoDia(id);if(!u||u<somaDia(h,-Math.max(1,num(a.parado)||2)))parados.push(c.nome)}
  if(parados.length)out.push({n:1,t:`${parados.length} ${parados.length>1?'campanhas ativas':'campanha ativa'} sem número recente`,d:parados.slice(0,4).join(', ')+(parados.length>4?'…':'')+'.',f:'Importe o relatório mais recente do Google Ads em Lançamentos.'});
  return out.sort((p,q)=>q.n-p.n)}

/* ---------- guia "Comece por aqui" (olha só os dados de verdade, não o exemplo) ---------- */
function passos(){
  const r=R,temSoc=(r.cfg.socios||[]).length>0,contas=Object.values(r.contas),temConta=contas.length>0,temMet=Object.keys(r.met).length>0;
  const temVenda=Object.values(r.met).some(doc=>Object.values(doc.d||{}).some(a=>num(a[4])||num(a[5])));
  const L=[
    {ok:temSoc,t:'Diga quem são os sócios',d:'Nome e a parte de cada um no lucro. É isso que faz o acerto do mês sair sozinho.',a:'editaSocios',b:'Cadastrar sócios'},
    {ok:temConta,t:'Cadastre o MCC e as contas',d:'Ou pule pro passo 3: o relatório do Google Ads cria contas e campanhas sozinho.',a:'novaConta',b:'Nova conta'},
    {ok:temMet,t:'Importe o relatório do Google Ads',d:'Campanhas segmentadas por dia, em CSV. Pode importar toda semana: dia repetido só se atualiza.',a:'importar',b:'Importar relatório'},
    {ok:temVenda,t:'Lance as vendas e a comissão',d:'O Google não sabe quanto a rede pagou. Lance as vendas do dia e a comissão sai do valor por venda da campanha.',a:'novaVenda',b:'Lançar vendas'},
    {ok:temConta&&contas.every(c=>c.socio),t:'Marque de quem é cada cartão',d:'Em cada conta, diga qual sócio paga. Sem isso o acerto não sabe quem bancou o gasto.',h:'#estrutura',b:'Abrir as contas'}];
  if(S.dono)L.push({ok:S.acesso.length>1,t:'Libere os outros sócios',d:'Coloque o e-mail do ZenSpy de cada sócio. Só quem está na lista abre esta página.',h:'#socios',b:'Liberar acesso'});
  return L}
function guiaHTML(){
  if(S.ui.semGuia)return'';const L=passos(),feitos=L.filter(p=>p.ok).length;if(feitos===L.length)return'';
  return`<div class="guia"><div class="ph"><h2>Comece por aqui <span class="grad">${feitos} de ${L.length} feitos</span></h2><button type="button" class="lk" data-acao="semGuia">Esconder o guia</button></div>
<ol>${L.map((p,i)=>`<li class="${p.ok?'ok':''}"><i aria-hidden="true">${p.ok?'✓':i+1}</i><div><b>${esc(p.t)}${p.ok?'<span class="sr"> (feito)</span>':''}</b><small>${esc(p.d)}</small></div>${p.ok?'':p.h?`<a class="lk" href="${p.h}">${esc(p.b)} →</a>`:`<button type="button" class="lk" data-acao="${p.a}">${esc(p.b)} →</button>`}</li>`).join('')}</ol></div>`}

const DICIONARIO=`<details class="dic"><summary>Dicionário rápido</summary><dl>
<dt>MCC</dt><dd>A conta administradora do Google Ads, que junta várias contas de anúncio.</dd>
<dt>Conta</dt><dd>A conta de anúncios, com o cartão que paga. Conta suspensa para de rodar, mas o gasto dela fica no histórico.</dd>
<dt>Campanha</dt><dd>O que roda dentro da conta. Normalmente um produto num país.</dd>
<dt>Gasto</dt><dd>O que as campanhas consumiram no Google. Em conta paga em dólar ou euro com cartão brasileiro, já soma o IOF.</dd>
<dt>Comissão</dt><dd>O que a rede (ClickBank, Digistore24, BuyGoods…) paga pelas vendas. Entra sempre em dólar e vira reais pelo câmbio dos Ajustes.</dd>
<dt>Lucro</dt><dd>Comissão menos gasto.</dd>
<dt>ROI</dt><dd>Lucro dividido pelo gasto. ROI de +50% quer dizer que cada R$ 100 no Google voltaram R$ 150.</dd>
<dt>CPA</dt><dd>Gasto dividido pelas vendas: quanto custou cada venda. Precisa ficar abaixo da comissão por venda.</dd>
<dt>CPC</dt><dd>Gasto dividido pelos cliques: o preço médio de cada clique.</dd>
<dt>Cobrança</dt><dd>O que o Google tirou do cartão. Não bate com o gasto do dia, porque o Google cobra quando chega no limite ou no fim do mês.</dd>
<dt>IOF</dt><dd>Imposto da compra internacional no cartão brasileiro. A taxa fica nos Ajustes.</dd>
<dt>Acerto</dt><dd>Quanto cada sócio passa pro outro pra todo mundo ficar com a parte combinada do resultado.</dd>
</dl></details><p class="note" id="volGuia"></p>`;

/* ---------- telas ---------- */
const VIEWS={};
const app=$('#app');
const optsMcc=(todos)=>{const o=Object.entries(D.mccs).sort((a,b)=>String(a[1].nome).localeCompare(b[1].nome));return(todos?`<option value="">${todos}</option>`:'')+o.map(([id,m])=>`<option value="${esc(id)}">${esc(m.nome)}</option>`).join('')+(Object.values(D.contas).some(c=>!c.mcc)||!todos?'<option value="-">Sem MCC</option>':'')};
const optsConta=(todos,mcc)=>(todos?`<option value="">${todos}</option>`:'')+Object.entries(D.contas).filter(([,c])=>!mcc||(c.mcc||'-')===mcc).sort((a,b)=>String(a[1].nome).localeCompare(b[1].nome)).map(([id,c])=>`<option value="${esc(id)}">${esc(c.nome)}</option>`).join('');
const optsCamp=()=>Object.entries(D.contas).sort((a,b)=>String(a[1].nome).localeCompare(b[1].nome)).map(([cid,c])=>{const cs=Object.entries(D.camps).filter(([,k])=>k.conta===cid).sort((a,b)=>String(a[1].nome).localeCompare(b[1].nome));return cs.length?`<optgroup label="${esc(c.nome)}">${cs.map(([id,k])=>`<option value="${esc(id)}">${esc(k.nome)}</option>`).join('')}</optgroup>`:''}).join('');
const optsSocio=v=>'<option value="">—</option>'+(D.cfg.socios||[]).map(s=>`<option value="${esc(s.id)}"${s.id===v?' selected':''}>${esc(s.nome)}</option>`).join('');
const setSel=(el,html,val)=>{if(!el)return;if(el.dataset.h!==html){el.innerHTML=html;el.dataset.h=html}el.value=val;if(el.value!==val&&el.options.length)el.selectedIndex=0};
const nomeSocio=id=>((D.cfg.socios||[]).find(s=>s.id===id)||{}).nome||'';
const abreFecha=e=>{const t=e.target.closest('[data-tg]');if(t){S.ui.aberto[t.dataset.tg]=t.getAttribute('aria-expanded')!=='true';guardaUI();agenda();return true}return false};

VIEWS.painel={
mount(){return`<section class="band"><div class="wrap">
<div id="guia"></div>
<div class="ctl"><div class="seg" role="group" aria-label="Período">${PER.map(([k,t])=>`<button type="button" data-per="${k}">${t}</button>`).join('')}</div>
<label class="sel">MCC<select id="fmcc"></select></label><label class="sel">Conta<select id="fconta"></select></label></div>
<h1 id="ptit"></h1><p class="lede" id="psub"></p><div class="figs" id="pfig"></div>
<div class="grafbox"><div class="ph"><h2>Comissão x gasto, somados dia a dia</h2><small id="pgs"></small></div>
<div class="leg" aria-hidden="true"><span><i class="k kr"></i>Comissão acumulada</span><span><i class="k kg"></i>Gasto acumulado</span></div>
<div class="fig" id="pgraf"><svg tabindex="0" role="img"></svg><div class="tip" hidden></div></div>
<p class="como"><b>Como ler:</b> a linha verde-água soma a comissão dia a dia e a rosa soma o gasto. Verde-água por cima quer dizer lucro no período; a faixa entre as duas é o tamanho do lucro (ou do prejuízo, quando a rosa passa na frente). Passe o dedo ou o mouse no gráfico pra ver cada dia.</p></div>
<div class="pan"><div class="ph"><h2>Alertas</h2><small>o que pede atenção agora, seja qual for o período</small></div><ul class="alertas" id="palert"></ul></div>
<div class="pan"><div class="ph"><h2>Por MCC, conta e campanha</h2><small id="parvs"></small></div><p class="intro">Toque na setinha pra abrir as contas de um MCC e as campanhas de uma conta. A barrinha rosa é a fatia de cada uma no gasto do período.</p><div class="scroll" tabindex="0" role="region" aria-label="Tabela: role pro lado pra ver todas as colunas"><table id="parv" class="arv"></table></div></div>
${DICIONARIO}</div></section>`},
fill(){const u=S.ui;$('#guia').innerHTML=guiaHTML();$('#volGuia').innerHTML=u.semGuia?'<button type="button" class="lk" data-acao="comGuia">Mostrar o guia “Comece por aqui” de novo</button>':'';
  $$('[data-per]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.per===u.per));
  setSel($('#fmcc'),optsMcc('Todos'),u.mcc);u.mcc=$('#fmcc').value;setSel($('#fconta'),optsConta('Todas',u.mcc),u.conta);u.conta=$('#fconta').value;
  const f={mcc:u.mcc,conta:u.conta},iv=intervalo(u.per),A=agrega(...iv,f),P=agrega(...anterior(iv),f),T=A.T,L=lucro(T);
  const temDado=T.g||T.r||T.cl;
  $('#ptit').innerHTML=esc(nomePer(u.per))+': '+(temDado?(L>=0?`<span class="grad">lucro de ${esc(fM(L))}</span>`:`<span class="ruim">prejuízo de ${esc(fM(-L))}</span>`):'<span class="grad">nada lançado</span>');
  const iof=Object.values(D.contas).some(c=>c.iof&&passa(c,'',{mcc:f.mcc}));
  $('#psub').textContent=temDado?`${fM(T.g)} de gasto e ${fM(T.r)} de comissão${T.g?`, ROI de ${fP(roi(T))}`:''}. ${u.per!=='tudo'&&(P.T.g||P.T.r)?`No período anterior, de mesmo tamanho, o resultado foi ${fM(lucro(P.T))}.`:''}${iof?` O gasto das contas com cobrança internacional já inclui ${fN(num(D.cfg.iof),1)}% de IOF.`:''}`:'Importe o relatório do Google Ads em Lançamentos, ou escolha outro período.';
  const cada=T.g>0?`a cada ${fM(100,null,0)} no Google, voltaram ${fM(100*T.r/T.g,null,0)}`:'quanto o gasto rendeu';
  const tiles=[['Gasto',T.g,P.T.g,fM,0,'o que as campanhas consumiram'+(iof?', já com IOF':'')],['Comissão',T.r,P.T.r,fM,1,'o que as redes pagam pelas vendas'],['Lucro',L,lucro(P.T),fM,1,'comissão menos gasto'],['ROI',roi(T),roi(P.T),fP,1,cada],
    ['Vendas',T.v,P.T.v,v=>fN(v),1,'vendas lançadas no período'],['CPA',T.v?T.g/T.v:NaN,P.T.v?P.T.g/P.T.v:NaN,v=>isFinite(v)?fM(v):'—',-1,'quanto custou cada venda'],['CPC',T.cl?T.g/T.cl:NaN,P.T.cl?P.T.g/P.T.cl:NaN,v=>isFinite(v)?fM(v):'—',-1,'preço médio de cada clique'],['Cliques',T.cl,P.T.cl,v=>fN(v),0,'vezes que clicaram nos anúncios']];
  $('#pfig').innerHTML=tiles.map(([n,v,p,fmt,bom,ex])=>{let dl='';if(u.per!=='tudo'&&isFinite(v)&&isFinite(p)&&(v||p)){const d=v-p,cl=!bom||!d?'':(d>0)===(bom>0)?'up':'dn';dl=`<small class="${cl}">${d>0?'▲':d<0?'▼':'='} ${n==='ROI'?fN(Math.abs(d)*100)+' p.p.':n==='Vendas'||n==='Cliques'?fN(Math.abs(d)):fM(Math.abs(d))} vs anterior</small>`}return`<div class="fg"><span>${n}</span><b>${fmt(v)}</b><em>${esc(ex)}</em>${dl||'<small>&nbsp;</small>'}</div>`}).join('');
  $('#pgs').textContent=temDado?`${dm(iv[0])} a ${dm(iv[1])}`:'';
  grafico($('#pgraf'),dias(...iv).map(d=>({d,...(A.dia[d]||z())})));
  const al=alertas(f);$('#palert').innerHTML=al.length?al.map(a=>`<li class="n${a.n}">${esc(a.t)}<small>${esc(a.d)}</small>${a.f?`<span class="faz">${esc(a.f)}</span>`:''}</li>`).join(''):'<li class="n1">Nada pedindo atenção agora.<small>Contas ativas, campanhas vendendo e números em dia.</small></li>';
  $('#parv').innerHTML=arvore(A);$('#parvs').textContent=temDado?`${dm(iv[0])} a ${dm(iv[1])}`:''},
evt(e){const p=e.target.closest('[data-per]');if(p){S.ui.per=p.dataset.per;guardaUI();agenda()}abreFecha(e)},
chg(e){if(e.target.id==='fmcc'){S.ui.mcc=e.target.value;S.ui.conta='';guardaUI();agenda()}if(e.target.id==='fconta'){S.ui.conta=e.target.value;guardaUI();agenda()}}};

function arvore(A){
  const cel=x=>{const l=lucro(x);return`<td>${fM(x.g)}</td><td>${fM(x.r)}</td><td class="${l<0?'neg':''}">${fM(l)}</td><td>${fP(roi(x))}</td><td>${fN(x.v)}</td><td>${x.v?fM(x.g/x.v):'—'}</td><td>${fN(x.cl)}</td><td>${x.cl?fM(x.g/x.cl):'—'}</td>`};
  const tot=A.T.g||1,grupos={};
  for(const[id,c]of Object.entries(D.contas)){if(!passa(c,id,{mcc:S.ui.mcc,conta:S.ui.conta}))continue;const g=c.mcc&&D.mccs[c.mcc]?c.mcc:'-';(grupos[g]||(grupos[g]=[])).push(id)}
  const ordem=Object.keys(grupos).sort((a,b)=>((A.mcc[b]||z()).g-(A.mcc[a]||z()).g)||(a==='-')-(b==='-'));
  if(!ordem.length)return'<tbody><tr><td class="vazio">Nenhuma conta cadastrada. Importe o relatório do Google Ads ou cadastre em MCCs e contas.</td></tr></tbody>';
  let h='<thead><tr><th scope="col">Nome</th><th scope="col">Gasto</th><th scope="col">Comissão</th><th scope="col">Lucro</th><th scope="col">ROI</th><th scope="col">Vendas</th><th scope="col">CPA</th><th scope="col">Cliques</th><th scope="col">CPC</th></tr></thead><tbody>';
  const barra=g=>`<span class="bar" aria-hidden="true"><i style="width:${Math.max(0,Math.min(100,g/tot*100)).toFixed(1)}%"></i></span>`;
  for(const m of ordem){const xm=A.mcc[m]||z(),km='m:'+m,am=S.ui.aberto[km]!==false;
    h+=`<tr class="l0"><th scope="row"><span class="nm"><button type="button" class="tg" data-tg="${esc(km)}" aria-expanded="${am}" aria-label="Mostrar contas">${ICO}</button>${esc(m==='-'?'Sem MCC':D.mccs[m].nome)}</span></th>${cel(xm)}</tr>`;
    if(!am)continue;
    for(const cid of grupos[m].sort((a,b)=>(A.conta[b]||z()).g-(A.conta[a]||z()).g)){const ct=D.contas[cid],x=A.conta[cid]||z(),kc='c:'+cid,ac=!!S.ui.aberto[kc];
      h+=`<tr class="l1"><td><span class="nm"><button type="button" class="tg" data-tg="${esc(kc)}" aria-expanded="${ac}" aria-label="Mostrar campanhas">${ICO}</button><span>${esc(ct.nome)} <span class="st ${esc(ct.status||'ativa')}">${esc(ST_CONTA[ct.status]||'Ativa')}</span>${barra(x.g)}</span></span></td>${cel(x)}</tr>`;
      if(!ac)continue;
      const cs=Object.entries(D.camps).filter(([,k])=>k.conta===cid).sort((a,b)=>(A.camp[b[0]]||z()).g-(A.camp[a[0]]||z()).g);
      if(!cs.length)h+=`<tr class="l2"><td colspan="9">Nenhuma campanha nesta conta.</td></tr>`;
      for(const[kid,k]of cs){const y=A.camp[kid]||z();h+=`<tr class="l2"><td>${esc(k.nome)}${k.status&&k.status!=='ativa'?` <span class="st">${esc(ST_CAMP[k.status])}</span>`:''}${barra(y.g)}</td>${cel(y)}</tr>`}}}
  return h+'</tbody>'}

/* ---------- gráfico: comissão e gasto acumulados ---------- */
function grafico(box,serie){
  const s=$('svg',box);let cg=0,cr=0;const P=serie.map(x=>(cg+=x.g,cr+=x.r,{...x,cg,cr}));box._p=P;
  s.setAttribute('aria-label',P.length?`Comissão acumulada ${fM(cr)} e gasto acumulado ${fM(cg)} de ${dm(P[0].d)} a ${dm(P[P.length-1].d)}`:'Sem dados');
  if(!box._ro){box._ro=new ResizeObserver(()=>desenha(box));box._ro.observe(box);
    const mv=i=>{const P=box._p;if(!P||!P.length)return;i=Math.max(0,Math.min(P.length-1,i));box._i=i;marca(box)};
    s.addEventListener('pointermove',e=>{const r=s.getBoundingClientRect(),g=box._g;if(!g)return;mv(Math.round((e.clientX-r.left-g.l)/Math.max(1,g.w)*(box._p.length-1)))});
    s.addEventListener('pointerleave',()=>{box._i=null;marca(box)});s.addEventListener('blur',()=>{box._i=null;marca(box)});
    s.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();mv((box._i??box._p.length-1)+(e.key==='ArrowRight'?1:-1))}})}
  desenha(box)}
function ticks(max){max=max||1;const p=10**Math.floor(Math.log10(max/5));let k=p;for(const f of[1,2,2.5,5,10,20,25,50]){k=f*p;if(Math.ceil(max/k)<=5)break}const n=Math.max(2,Math.ceil(max/k));return[...Array(n+1)].map((_,i)=>i*k)}
function desenha(box){const s=$('svg',box),P=box._p||[],W=s.clientWidth,H=s.clientHeight;if(!W||!H)return;
  if(!P.length||!P[P.length-1].cg&&!P[P.length-1].cr){s.innerHTML=`<text x="${W/2}" y="${H/2}" text-anchor="middle">Sem gasto nem comissão neste período</text>`;box._g=null;return}
  const estreito=W<520,m={l:estreito?46:64,r:estreito?14:104,t:estreito?30:14,b:28},w=W-m.l-m.r,h=H-m.t-m.b,max=Math.max(...P.map(p=>Math.max(p.cg,p.cr))),tk=ticks(max),top=tk[tk.length-1];
  const X=i=>m.l+(P.length<2?w/2:i*w/(P.length-1)),Y=v=>m.t+h-(v/top)*h;box._g={l:m.l,w,X,Y,t:m.t};
  let o=tk.map(v=>`<line x1="${m.l}" x2="${W-m.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${m.l-8}" y="${Y(v)+4}" text-anchor="end">${esc(v?(estreito?fC(v).replace(/^\S+ /,''):fC(v)):'0')}</text>`).join('');
  const n=P.length,step=Math.max(1,Math.ceil(n/(W<520?4:7)));for(let i=0;i<n;i+=step)o+=`<text x="${X(i)}" y="${H-8}" text-anchor="middle">${dm(P[i].d)}</text>`;
  /* faixa entre as curvas: verde-água quando a comissão está na frente, rosa quando o gasto está */
  for(let i=0;i<n-1;i++){const a=P[i],b=P[i+1],da=a.cr-a.cg,db=b.cr-b.cg;
    const quad=(x1,r1,g1,x2,r2,g2,pos)=>`<polygon points="${x1},${Y(r1)} ${x2},${Y(r2)} ${x2},${Y(g2)} ${x1},${Y(g1)}" fill="var(${pos?'--cr':'--cg'})" fill-opacity=".16"/>`;
    if(da*db>=0)o+=quad(X(i),a.cr,a.cg,X(i+1),b.cr,b.cg,da+db>=0);
    else{const t=da/(da-db),xm=X(i)+t*(X(i+1)-X(i)),vm=a.cg+t*(b.cg-a.cg);o+=quad(X(i),a.cr,a.cg,xm,vm,vm,da>0)+quad(xm,vm,vm,X(i+1),b.cr,b.cg,db>0)}}
  const linha=(k,c)=>`<polyline points="${P.map((p,i)=>X(i)+','+Y(p[k])).join(' ')}" fill="none" stroke="var(${c})" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
  o+=linha('cg','--cg')+linha('cr','--cr');const e=P[n-1],L=e.cr-e.cg;
  o+=`<circle cx="${X(n-1)}" cy="${Y(e.cr)}" r="4.5" fill="var(--cr)" stroke="var(--night2)" stroke-width="2"/><circle cx="${X(n-1)}" cy="${Y(e.cg)}" r="4.5" fill="var(--cg)" stroke="var(--night2)" stroke-width="2"/>`;
  const ya=Y(e.cr),yb=Y(e.cg);if(estreito)o+=`<text x="${X(n-1)}" y="${Math.min(ya,yb)-12}" text-anchor="end" style="font-weight:700;fill:var(--ink)">${esc((L>=0?'lucro ':'prejuízo ')+fC(Math.abs(L)))}</text>`;
  else if(Math.abs(ya-yb)>=34){o+=`<text x="${X(n-1)+10}" y="${ya+4}">${esc(fC(e.cr))}</text><text x="${X(n-1)+10}" y="${yb+4}">${esc(fC(e.cg))}</text><text x="${X(n-1)+10}" y="${(ya+yb)/2+4}" style="font-weight:700;fill:var(--ink)">${L>=0?'lucro':'prejuízo'}</text>`}
  else o+=`<text x="${X(n-1)+10}" y="${Math.min(ya,yb)-8}" style="font-weight:700;fill:var(--ink)">${esc((L>=0?'lucro ':'prejuízo ')+fC(Math.abs(L)))}</text>`;
  o+=`<g class="cruz"></g>`;s.innerHTML=o;marca(box)}
function marca(box){const g=box._g,c=$('.cruz',box),tip=$('.tip',box);if(!g||!c)return;const i=box._i;if(i==null){c.innerHTML='';tip.hidden=true;return}
  const p=box._p[i],x=g.X(i);c.innerHTML=`<line x1="${x}" x2="${x}" y1="${g.Y(0)}" y2="${g.t}" stroke="var(--mute)"/><circle cx="${x}" cy="${g.Y(p.cr)}" r="4.5" fill="var(--cr)" stroke="var(--night2)" stroke-width="2"/><circle cx="${x}" cy="${g.Y(p.cg)}" r="4.5" fill="var(--cg)" stroke="var(--night2)" stroke-width="2"/>`;
  tip.innerHTML=`<div><b>${esc(dm(p.d))}</b><span>no dia</span></div><div><span><i class="k kr"></i>Comissão</span><b>${esc(fM(p.r))}</b></div><div><span><i class="k kg"></i>Gasto</span><b>${esc(fM(p.g))}</b></div><div><span>Lucro do dia</span><b>${esc(fM(p.r-p.g))}</b></div><div><span>Acumulado</span><b>${esc(fM(p.cr-p.cg))}</b></div>`;
  tip.hidden=false;const W=box.clientWidth,tw=tip.offsetWidth;tip.style.left=Math.max(0,Math.min(W-tw,x+12))+'px';tip.style.top='8px'}

VIEWS.estrutura={
mount(){return`<section class="band"><div class="wrap"><div class="ph"><h1 id="etit"></h1><div class="ctl" style="margin:0"><button class="b" type="button" data-acao="novaConta">Nova conta</button><button class="b ghost" type="button" data-acao="novaCamp">Nova campanha</button><button class="b ghost" type="button" data-acao="novoMcc">Novo MCC</button></div></div>
<p class="lede" id="esub"></p><p class="intro">Aqui ficam os MCCs, as contas e as campanhas. Dá pra cadastrar na mão ou deixar o relatório do Google Ads criar sozinho. Em cada conta, marque o status, a moeda e de qual sócio é o cartão: é isso que alimenta os alertas e o acerto.</p>
<label class="sel" style="max-width:380px;margin-bottom:6px">Procurar conta, campanha ou produto<input id="ebusca" type="search" autocomplete="off"></label><div id="elist"></div></div></section>`},
fill(){const q=($('#ebusca')||{}).value?.toLowerCase().trim()||'',mes=hoje().slice(0,7),A=agrega(mes+'-01',hoje()),TT=agrega('0000-01-01',hoje());
  const nC=Object.keys(D.contas).length,susp=Object.values(D.contas).filter(c=>c.status==='suspensa').length,at=Object.values(D.camps).filter(c=>c.status==='ativa').length,nM=Object.keys(D.mccs).length;
  $('#etit').textContent=`${nM} ${nM===1?'MCC':'MCCs'}, ${nC} ${nC===1?'conta':'contas'} e ${at} ${at===1?'campanha ativa':'campanhas ativas'}`;
  $('#esub').textContent=susp?`${susp} ${susp>1?'contas suspensas':'conta suspensa'}. O gasto ${susp>1?'delas':'dela'} continua contando no histórico.`:'Toque na setinha de uma conta pra ver as campanhas. O gasto do mês já inclui IOF nas contas com cobrança internacional.';
  const casa=(...t)=>!q||t.some(v=>String(v||'').toLowerCase().includes(q));
  const grupos=[...Object.entries(D.mccs).sort((a,b)=>String(a[1].nome).localeCompare(b[1].nome)),['-',{nome:'Sem MCC'}]];let h='';
  for(const[mid,m]of grupos){const cs=Object.entries(D.contas).filter(([cid,c])=>(c.mcc&&D.mccs[c.mcc]?c.mcc:'-')===mid&&(casa(m.nome,c.nome,c.gid)||Object.values(D.camps).some(k=>k.conta===cid&&casa(k.nome,k.produto,k.rede))));
    if(mid==='-'&&!cs.length)continue;if(q&&!cs.length)continue;
    h+=`<div class="pan"><div class="ph"><h2>${esc(m.nome)}</h2><small>${esc(m.gid||'')}${mid!=='-'?` <button type="button" class="lk" data-ed="mcc:${esc(mid)}">Editar MCC</button>`:''}</small></div>`;
    if(!cs.length){h+='<p class="note">Nenhuma conta neste MCC ainda.</p></div>';continue}
    h+='<div class="scroll" tabindex="0" role="region" aria-label="Tabela: role pro lado pra ver todas as colunas"><table class="est"><colgroup><col style="width:30%"><col style="width:11%"><col style="width:9%"><col style="width:11%"><col style="width:11%"><col style="width:11%"><col style="width:9%"><col style="width:8%"></colgroup><thead><tr><th scope="col">Conta</th><th scope="col">Status</th><th scope="col">Moeda</th><th scope="col">Quem paga</th><th scope="col">Gasto no mês</th><th scope="col">Gasto total</th><th scope="col">Último gasto</th><th scope="col"><span class="sr">Ações</span></th></tr></thead><tbody>';
    for(const[cid,c]of cs.sort((a,b)=>(A.conta[b[0]]||z()).g-(A.conta[a[0]]||z()).g)){const kc='e:'+cid,ac=!!S.ui.aberto[kc]||!!q,ks=Object.entries(D.camps).filter(([,k])=>k.conta===cid),ult=ks.map(([id])=>ultimoDia(id)).sort().pop()||'';
      h+=`<tr class="l1"><td><span class="nm"><button type="button" class="tg" data-tg="${esc(kc)}" aria-expanded="${ac}" aria-label="Mostrar campanhas">${ICO}</button><span>${esc(c.nome)}<small class="note" style="display:block;margin:0">${esc([c.gid,c.cartao?'cartão '+c.cartao:''].filter(Boolean).join(' · '))}</small></span></span></td><td><span class="st ${esc(c.status||'ativa')}">${esc(ST_CONTA[c.status]||'Ativa')}</span></td><td>${esc(c.moeda||'BRL')}${c.iof?' + IOF':''}</td><td>${esc(nomeSocio(c.socio)||'—')}</td><td>${fM((A.conta[cid]||z()).g)}</td><td>${fM((TT.conta[cid]||z()).g)}</td><td>${ult?dm(ult):'—'}</td><td><button type="button" class="lk" data-ed="conta:${esc(cid)}">Editar</button></td></tr>`;
      if(!ac)continue;
      if(!ks.length)h+=`<tr class="l2"><td colspan="8">Nenhuma campanha. <button type="button" class="lk" data-acao="novaCamp" data-conta="${esc(cid)}">Adicionar campanha</button></td></tr>`;
      for(const[kid,k]of ks.sort((a,b)=>String(a[1].nome).localeCompare(b[1].nome))){if(q&&!casa(k.nome,k.produto,k.rede,c.nome,m.nome))continue;
        h+=`<tr class="l2"><td>${esc(k.nome)}<small class="note" style="display:block;margin:0">${esc([k.produto,k.rede,k.pais,num(k.orc)?fM(num(k.orc),c.moeda||'BRL')+'/dia':'',num(k.payout)?'US$ '+fN(num(k.payout))+' por venda':''].filter(Boolean).join(' · '))}</small></td><td><span class="st ${k.status==='ativa'?'ativa':''}">${esc(ST_CAMP[k.status]||'Ativa')}</span></td><td></td><td></td><td>${fM((A.camp[kid]||z()).g)}</td><td>${fM((TT.camp[kid]||z()).g)}</td><td>${ultimoDia(kid)?dm(ultimoDia(kid)):'—'}</td><td><button type="button" class="lk" data-ed="camp:${esc(kid)}">Editar</button></td></tr>`}}
    h+='</tbody></table></div></div>'}
  $('#elist').innerHTML=h||(q?'<p class="vazio">Nada encontrado.</p>':'<p class="vazio">Nenhuma conta ainda. Use “Nova conta” ou importe o relatório do Google Ads em Lançamentos.</p>')},
evt(e){abreFecha(e)},
inp(e){if(e.target.id==='ebusca')agenda()}};

VIEWS.lancamentos={
mount(){return`<section class="band"><div class="wrap"><div class="ph"><h1 id="ltit"></h1></div>
<p class="intro">Cada linha é um dia. Gasto, cliques e conversões vêm do relatório do Google Ads; as vendas e a comissão você lança aqui (o Google não sabe quanto a rede pagou).</p>
<div class="ctl"><label class="sel">Mês<select id="lmes"></select></label><label class="sel">Conta<select id="lconta"></select></label>
<button class="b" type="button" data-acao="importar">Importar relatório do Google Ads</button><button class="b ghost" type="button" data-acao="novaVenda">Lançar vendas</button><button class="b ghost" type="button" data-acao="novoDia">Lançar dia à mão</button></div>
<p class="lede" id="lsub"></p><div class="pan"><div class="scroll" tabindex="0" role="region" aria-label="Tabela: role pro lado pra ver todas as colunas"><table id="ltab"></table></div></div></div></section>`},
fill(){const u=S.ui,ms=new Set([hoje().slice(0,7)]);for(const k in D.met)ms.add(D.met[k].m);const lista=[...ms].sort().reverse();
  setSel($('#lmes'),lista.map(m=>`<option value="${m}">${esc(cap(nomeMes(m)))}</option>`).join(''),u.mes||lista[0]);u.mes=$('#lmes').value;
  setSel($('#lconta'),optsConta('Todas'),u.lconta);u.lconta=$('#lconta').value;
  const ini=u.mes+'-01',fim=somaDia(ymd(new Date(+u.mes.slice(0,4),+u.mes.slice(5,7),1)),-1),A=agrega(ini,fim,{conta:u.lconta}),ds=Object.keys(A.dia).filter(d=>A.dia[d].g||A.dia[d].r||A.dia[d].cl).sort().reverse();
  $('#ltit').textContent=ds.length?`${cap(nomeMes(u.mes))}: ${fM(A.T.g)} de gasto em ${ds.length} ${ds.length>1?'dias':'dia'}`:`${cap(nomeMes(u.mes))}: nada lançado`;
  $('#lsub').textContent=ds.length?`Comissão de ${fM(A.T.r)} e ${fN(A.T.v)} ${A.T.v===1?'venda':'vendas'}. Toque na setinha de um dia pra ver e corrigir cada campanha. Gasto em ${D.cfg.moeda}, com IOF onde a conta tem.`:'Importe o relatório do Google Ads (segmentado por dia) ou lance um dia à mão.';
  if(!ds.length){$('#ltab').innerHTML='<tbody><tr><td class="vazio">Nenhum dia lançado neste mês.</td></tr></tbody>';return}
  let h='<thead><tr><th scope="col">Dia</th><th scope="col">Gasto</th><th scope="col">Cliques</th><th scope="col">Conv. Google</th><th scope="col">Vendas</th><th scope="col">Comissão</th><th scope="col">Lucro</th></tr></thead><tbody>';
  const linha=x=>`<td>${fM(x.g)}</td><td>${fN(x.cl)}</td><td>${fN(x.cv,x.cv%1?1:0)}</td><td>${fN(x.v)}</td><td>${fM(x.r)}</td><td class="${lucro(x)<0?'neg':''}">${fM(lucro(x))}</td>`;
  for(const d of ds){const k='d:'+d,ab=!!S.ui.aberto[k];h+=`<tr class="l1"><td><span class="nm"><button type="button" class="tg" data-tg="${k}" aria-expanded="${ab}" aria-label="Mostrar campanhas do dia">${ICO}</button>${esc(dm(d))}</span></td>${linha(A.dia[d])}</tr>`;
    if(!ab)continue;const A1=agrega(d,d,{conta:u.lconta});
    for(const[kid,x]of Object.entries(A1.camp).sort((a,b)=>b[1].g-a[1].g)){const k2=D.camps[kid];h+=`<tr class="l2"><td>${esc(k2.nome)} <button type="button" class="lk" data-dia="${esc(kid)}|${d}">Corrigir</button></td>${linha(x)}</tr>`}}
  $('#ltab').innerHTML=h+'</tbody>'},
evt(e){if(abreFecha(e))return;const d=e.target.closest('[data-dia]');if(d){if(S.demo)return avisoDemo();const[k,dt]=d.dataset.dia.split('|');formDia(k,dt)}},
chg(e){if(e.target.id==='lmes'){S.ui.mes=e.target.value;guardaUI();agenda()}if(e.target.id==='lconta'){S.ui.lconta=e.target.value;guardaUI();agenda()}}};

VIEWS.dinheiro={
mount(){return`<section class="band"><div class="wrap"><div class="ph"><h1 id="dtit"></h1></div>
<p class="intro">Cobrança é o que o Google tirou do cartão; o gasto do painel é o que as campanhas consumiram. Os dois não batem no mesmo dia, porque o Google cobra quando chega no limite ou no fim do mês. A conferência lá embaixo mostra a diferença de cada conta no mês. Outros custos (ferramenta, domínio, aquecimento de conta) entram no acerto dos sócios.</p>
<div class="ctl"><label class="sel">Mês<select id="dmes"></select></label><button class="b" type="button" data-acao="novaCobranca">Nova cobrança do Google</button><button class="b ghost" type="button" data-acao="novoCusto">Novo custo</button></div>
<div class="two"><div class="pan"><h2>Cobranças do Google</h2><div class="scroll" tabindex="0" role="region" aria-label="Tabela: role pro lado pra ver todas as colunas"><table id="dpag"></table></div></div><div class="pan"><h2>Outros custos</h2><div class="scroll" tabindex="0" role="region" aria-label="Tabela: role pro lado pra ver todas as colunas"><table id="dcus"></table></div></div></div>
<div class="pan"><div class="ph"><h2>Conferência: gasto lançado x cobrado</h2><small>na moeda de cada conta, sem IOF</small></div><div class="scroll" tabindex="0" role="region" aria-label="Tabela: role pro lado pra ver todas as colunas"><table id="dconf"></table></div></div></div></section>`},
fill(){const u=S.ui,ms=new Set([hoje().slice(0,7)]);for(const o of[D.pags,D.custos])for(const k in o)if(o[k].data)ms.add(o[k].data.slice(0,7));for(const k in D.met)ms.add(D.met[k].m);
  const lista=[...ms].sort().reverse();setSel($('#dmes'),lista.map(m=>`<option value="${m}">${esc(cap(nomeMes(m)))}</option>`).join(''),u.dmes||lista[0]);u.dmes=$('#dmes').value;
  const doMes=o=>Object.entries(o).filter(([,x])=>String(x.data||'').startsWith(u.dmes)).sort((a,b)=>String(b[1].data).localeCompare(a[1].data));
  const ps=doMes(D.pags),cs=doMes(D.custos),tp=ps.reduce((s,[,x])=>s+paraBase(num(x.valor),x.moeda||'BRL'),0),tc=cs.reduce((s,[,x])=>s+paraBase(num(x.valor),x.moeda||'BRL'),0);
  $('#dtit').textContent=`${cap(nomeMes(u.dmes))}: ${fM(tp)} cobrados no cartão e ${fM(tc)} em outros custos`;
  const vaz=t=>`<tbody><tr><td class="vazio">${t}</td></tr></tbody>`;
  $('#dpag').innerHTML=ps.length?'<thead><tr><th scope="col">Data e conta</th><th scope="col">Valor</th><th scope="col">Pago por</th><th scope="col"><span class="sr">Ações</span></th></tr></thead><tbody>'+ps.map(([id,x])=>`<tr><td>${esc(dm(x.data))} · ${esc((D.contas[x.conta]||{}).nome||'Conta apagada')}${x.cartao?`<small class="note" style="display:block;margin:0">cartão ${esc(x.cartao)}</small>`:''}</td><td>${esc(fM(num(x.valor),x.moeda||'BRL'))}</td><td>${esc(nomeSocio(x.socio)||'—')}</td><td><button type="button" class="lk" data-ed="pag:${esc(id)}">Editar</button></td></tr>`).join('')+'</tbody>':vaz('Nenhuma cobrança neste mês.');
  $('#dcus').innerHTML=cs.length?'<thead><tr><th scope="col">Data e custo</th><th scope="col">Valor</th><th scope="col">Pago por</th><th scope="col"><span class="sr">Ações</span></th></tr></thead><tbody>'+cs.map(([id,x])=>`<tr><td>${esc(dm(x.data))} · ${esc(x.desc||x.cat||'Custo')}<small class="note" style="display:block;margin:0">${esc(x.cat||'')}${x.conta&&D.contas[x.conta]?' · '+esc(D.contas[x.conta].nome):''}</small></td><td>${esc(fM(num(x.valor),x.moeda||'BRL'))}</td><td>${esc(nomeSocio(x.socio)||'—')}</td><td><button type="button" class="lk" data-ed="custo:${esc(id)}">Editar</button></td></tr>`).join('')+'</tbody>':vaz('Nenhum custo neste mês.');
  let h='',algum=false;
  for(const[cid,c]of Object.entries(D.contas)){let g=0;for(const k in D.met){const doc=D.met[k];if(doc.m!==u.dmes||(D.camps[doc.c]||{}).conta!==cid)continue;for(const dd in doc.d||{})g+=num(doc.d[dd][0])}
    const cob=ps.filter(([,x])=>x.conta===cid).reduce((s,[,x])=>s+num(x.valor),0);if(!g&&!cob)continue;algum=true;const dif=g-cob;
    h+=`<tr><td>${esc(c.nome)}</td><td>${esc(fM(g,c.moeda||'BRL'))}</td><td>${esc(fM(cob,c.moeda||'BRL'))}</td><td>${Math.abs(dif)<0.5?'Bate':dif>0?esc(fM(dif,c.moeda||'BRL'))+' a cobrar':esc(fM(-dif,c.moeda||'BRL'))+' cobrado a mais'}</td></tr>`}
  $('#dconf').innerHTML=algum?'<thead><tr><th scope="col">Conta</th><th scope="col">Gasto lançado</th><th scope="col">Cobrado</th><th scope="col">Diferença</th></tr></thead><tbody>'+h+'</tbody>':vaz('Sem gasto nem cobrança neste mês.')},
chg(e){if(e.target.id==='dmes'){S.ui.dmes=e.target.value;guardaUI();agenda()}}};

VIEWS.socios={
mount(){return`<section class="band"><div class="wrap"><div class="ph"><h1 id="stit"></h1></div>
<p class="intro">O acerto junta o que cada sócio pagou (cartão das contas e outros custos), a comissão que entrou e a parte combinada de cada um, e diz quem passa quanto pra quem.</p>
<div class="ctl"><div class="seg" role="group" aria-label="Período do acerto">${[['mes','Este mês'],['mesant','Mês passado'],['tudo','Tudo']].map(([k,t])=>`<button type="button" data-sper="${k}">${t}</button>`).join('')}</div><button class="b ghost" type="button" data-acao="editaSocios">Sócios e divisão</button></div>
<p class="lede" id="ssub"></p><div class="pan"><div class="scroll" tabindex="0" role="region" aria-label="Tabela: role pro lado pra ver todas as colunas"><table id="stab"></table></div><ul class="alertas" id="strans"></ul><p class="note" id="snota"></p></div>
<div id="sacesso"></div></div></section>`},
fill(){const u=S.ui;$$('[data-sper]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.sper===u.sper));
  const ac=$('#sacesso'),k=JSON.stringify(S.acesso)+S.dono+S.email;if(ac.dataset.k!==k){ac.innerHTML=acessoHTML();ac.dataset.k=k}
  const so=D.cfg.socios||[],iv=intervalo(u.sper),A=agrega(...iv);
  if(!so.length){$('#stit').textContent='Cadastre os sócios pra fazer o acerto';$('#ssub').textContent='Diga quem são e a parte de cada um. Depois, em cada conta, marque quem paga o cartão; em cada custo, quem pagou.';$('#stab').innerHTML='<tbody><tr><td class="vazio">Sem sócios cadastrados ainda. Use “Sócios e divisão”.</td></tr></tbody>';$('#strans').innerHTML='';$('#snota').textContent='';return}
  const pago={},semDono=[];for(const s of so)pago[s.id]=0;
  for(const[cid,x]of Object.entries(A.conta)){const ct=D.contas[cid]||{};if(ct.socio&&ct.socio in pago)pago[ct.socio]+=x.g;else if(x.g)semDono.push(ct.nome||'?')}
  let outros=0;for(const c of Object.values(D.custos)){if(!c.data||c.data<iv[0]||c.data>iv[1])continue;const v=paraBase(num(c.valor),c.moeda||'BRL');if(c.socio&&c.socio in pago){pago[c.socio]+=v;outros+=v}else semDono.push(c.desc||c.cat||'custo')}
  const custo=Object.values(pago).reduce((a,b)=>a+b,0),rec=D.cfg.recebe&&D.cfg.recebe in pago?A.T.r:0,L=rec-custo,soma=so.reduce((a,s)=>a+num(s.pct),0)||1;
  const linhas=so.map(s=>{const parte=num(s.pct)/soma,devia=parte*L,pos=(s.id===D.cfg.recebe?rec:0)-pago[s.id];return{...s,parte,pago:pago[s.id],rec:s.id===D.cfg.recebe?rec:0,saldo:devia-pos}});
  $('#stab').innerHTML='<thead><tr><th scope="col">Sócio</th><th scope="col">Parte</th><th scope="col">Pagou</th><th scope="col">Recebeu</th><th scope="col">Fica com</th><th scope="col">Acerto</th></tr></thead><tbody>'+linhas.map(l=>`<tr><td>${esc(l.nome)}</td><td>${fN(l.parte*100)}%</td><td>${fM(l.pago)}</td><td>${fM(l.rec)}</td><td class="${l.parte*L<0?'neg':''}">${fM(l.parte*L)}</td><td>${Math.abs(l.saldo)<1?'Em dia':l.saldo>0?'Recebe '+fM(l.saldo):'Paga '+fM(-l.saldo)}</td></tr>`).join('')+'</tbody>';
  const deve=linhas.filter(l=>l.saldo<-1).map(l=>({n:l.nome,v:-l.saldo})),rece=linhas.filter(l=>l.saldo>1).map(l=>({n:l.nome,v:l.saldo})),tr=[];
  while(deve.length&&rece.length){const a=deve[0],b=rece[0],v=Math.min(a.v,b.v);tr.push(`${a.n} paga ${fM(v)} para ${b.n}`);a.v-=v;b.v-=v;if(a.v<1)deve.shift();if(b.v<1)rece.shift()}
  $('#stit').innerHTML=tr.length?`Acerto: <span class="grad">${esc(tr[0])}</span>${tr.length>1?` e mais ${tr.length-1}`:''}`:'Acerto <span class="grad">em dia</span>: ninguém deve ninguém';
  $('#ssub').textContent=`${nomePer(u.sper)}: ${fM(custo)} pagos (${fM(custo-outros)} em anúncio e ${fM(outros)} em outros custos)${rec?` e ${fM(rec)} de comissão recebidos por ${nomeSocio(D.cfg.recebe)}`:''}. Resultado de ${fM(L)}, dividido pela parte de cada um.`;
  $('#strans').innerHTML=tr.map(t=>`<li class="n1">${esc(t)}</li>`).join('');
  $('#snota').textContent=(semDono.length?`Ficou fora da conta por não ter dono: ${[...new Set(semDono)].slice(0,5).join(', ')}. Marque quem paga em cada conta e custo. `:'')+(D.cfg.recebe?'':'Sem quem recebe as comissões, o acerto divide só os gastos.')},
evt(e){const p=e.target.closest('[data-sper]');if(p){S.ui.sper=p.dataset.sper;guardaUI();agenda()}
  const t=e.target.closest('[data-tira]');if(t){if(t.dataset.c!=='1'){t.dataset.c='1';t.textContent='Confirmar: tirar o acesso';t.classList.add('perigo');return}t.disabled=true;tiraAcesso(t.dataset.tira)}}};
function acessoHTML(){const L=S.acesso;
  return`<div class="pan"><div class="ph"><h2>Quem abre esta página</h2><small>${L.length} ${L.length===1?'pessoa':'pessoas'}</small></div>
<p class="intro">Entra quem está nesta lista, com o mesmo e-mail do login do ZenSpy. ${S.dono?'Só você, como dono, libera ou tira acesso.':'Só o dono libera ou tira acesso.'}</p>
<ul class="acesso">${L.map(x=>`<li><span>${esc(x.email)}${x.email===S.email?` <small class="note" style="display:inline">(você${S.dono?', dono':''})</small>`:''}</span>${S.dono&&x.email!==S.email?`<button type="button" class="lk" data-tira="${esc(x.email)}">Tirar acesso</button>`:''}</li>`).join('')}</ul>
${S.dono?`<form id="flibera" class="ctl" style="margin:14px 0 0" novalidate><label class="sel" style="flex:1 1 260px">E-mail do sócio (o mesmo do login do ZenSpy)<input id="lEmail" type="email" autocomplete="off" inputmode="email"></label><button class="b" type="submit">Liberar acesso</button></form><p class="note">Depois de liberar, mande pra pessoa o endereço zenspy.tech/gastos.html. Ela entra com o código que chega no e-mail. Se ela não tiver login no ZenSpy, o código não chega.</p>`:''}</div>`}

VIEWS.ajustes={
mount(){return`<section class="band"><div class="wrap"><h1>Ajustes</h1><p class="lede">Câmbio, IOF e quando um alerta aparece. Vale pra todos os sócios.</p>
<div class="pan" style="max-width:860px"><form id="aform" class="db" style="padding:0"></form></div>
<div class="pan" style="max-width:860px"><h2>Cópia de segurança</h2><p class="note">Copia tudo (contas, campanhas, números, cobranças, custos e ajustes) em texto. Pra restaurar, cole o texto e confirme: o que tiver o mesmo código é sobrescrito.</p>
<div class="ctl" style="margin-top:10px"><button class="b ghost" type="button" data-acao="copiaBackup">Copiar cópia de segurança</button></div>
<label class="sel" style="display:grid">Restaurar de uma cópia<textarea id="arest" spellcheck="false"></textarea></label><div class="ctl" style="margin-top:10px"><button class="b ghost" type="button" data-acao="restaura">Restaurar</button></div></div></div></section>`},
fill(){const f=$('#aform');if(f.dataset.ok)return;f.dataset.ok=1;const c=mescla(CFG0,D.cfg),a=c.alerta;
  f.innerHTML=`<label>Moeda do painel<select name="moeda">${['BRL','USD','EUR'].map(m=>`<option${m===c.moeda?' selected':''}>${m}</option>`).join('')}</select><span class="help">Em que moeda aparecem os totais.</span></label>
<label>1 dólar em reais<input name="usd" type="number" step="0.01" min="0" value="${esc(c.cambio.USD)}"><span class="help">Converte as comissões e as contas em dólar.</span></label><label>1 euro em reais<input name="eur" type="number" step="0.01" min="0" value="${esc(c.cambio.EUR)}"></label>
<label>IOF das contas com cobrança internacional (%)<input name="iof" type="number" step="0.01" min="0" value="${esc(c.iof)}"><span class="help">Somado ao gasto das contas marcadas com IOF.</span></label>
<label>Alertar gasto sem venda depois de (dias)<input name="semVenda" type="number" min="1" value="${esc(a.semVenda)}"></label><label>Alertar ROI de 7 dias abaixo de (%)<input name="roi" type="number" step="1" value="${esc(a.roi)}"><span class="help">0 = avisa quando a campanha der prejuízo na semana.</span></label>
<label>Alertar gasto do dia acima do orçamento em (x)<input name="estouro" type="number" step="0.1" min="1" value="${esc(a.estouro)}"><span class="help">1,2 = avisa quando gastar 20% a mais que o orçamento.</span></label><label>Alertar campanha sem números há (dias)<input name="parado" type="number" min="1" value="${esc(a.parado)}"></label>
<p class="help w" style="grid-column:1/-1;margin:0">Comissões entram sempre em dólar, como as redes pagam. O câmbio não se atualiza sozinho: ajuste quando mudar.</p><div style="grid-column:1/-1"><button class="b" type="submit">Salvar ajustes</button></div>`}};

/* ---------- formulários ---------- */
const dlg=$('#dlg'),dlgf=$('#dlgf');let aoSalvar=null,aoApagar=null,aoMudar=null;
function campo(c,v){const id='f-'+c.k,val=v??c.v??'',w=c.w?' w':'';
  if(c.t==='select')return`<label class="${w}" for="${id}">${esc(c.l)}<select id="${id}" name="${c.k}">${c.o}</select>${c.h?`<span class="help">${esc(c.h)}</span>`:''}</label>`;
  if(c.t==='ck')return`<label class="ck${w}"><input type="checkbox" id="${id}" name="${c.k}"${val?' checked':''}> ${esc(c.l)}</label>`;
  if(c.t==='area')return`<label class="w" for="${id}">${esc(c.l)}<textarea id="${id}" name="${c.k}">${esc(val)}</textarea></label>`;
  return`<label class="${w}" for="${id}">${esc(c.l)}${c.r?' *':''}<input id="${id}" name="${c.k}" type="${c.t||'text'}"${c.t==='number'?` step="${c.s||'0.01'}"`:''}${c.list?` list="${id}-l"`:''} value="${esc(val)}" autocomplete="off">${c.list?`<datalist id="${id}-l">${c.list.map(x=>`<option value="${esc(x)}">`).join('')}</datalist>`:''}${c.h?`<span class="help">${esc(c.h)}</span>`:''}</label>`}
function abre(titulo,campos,vals,salvar,apagar,mudar){
  $('#dlgt').textContent=titulo;$('#dlgb').innerHTML=campos.map(c=>campo(c,vals[c.k])).join('')+'<p class="erro w" id="dlge" style="grid-column:1/-1;margin:0" hidden></p>';
  for(const c of campos)if(c.t==='select'){const el=$('#f-'+c.k);if(vals[c.k]!=null)el.value=vals[c.k];if(el.selectedIndex<0&&el.options.length)el.selectedIndex=0}
  $('#dlgp').innerHTML=(apagar?'<button type="button" class="b ghost esq" id="dlgx">Excluir</button>':'')+'<button type="button" class="b ghost" data-fecha>Cancelar</button><button type="submit" class="b">Salvar</button>';
  aoSalvar=salvar;aoApagar=apagar;aoMudar=mudar||null;if(!dlg.open)dlg.showModal();const p=$('#dlgb input,#dlgb select');if(p)p.focus()}
const valores=()=>{const o={};for(const el of $$('#dlgb [name]'))o[el.name]=el.type==='checkbox'?el.checked:el.type==='number'?(el.value===''?'':num(el.value)):el.value.trim();return o};
const erroForm=t=>{const e=$('#dlge');if(!e)return;e.textContent=t;e.hidden=!t};
dlgf.addEventListener('submit',async e=>{e.preventDefault();if(!aoSalvar)return;const b=$('#dlgp [type=submit]');b.disabled=true;try{const r=await aoSalvar(valores());if(r!==false)dlg.close()}finally{b.disabled=false}});
dlg.addEventListener('click',async e=>{if(e.target.closest('[data-fecha]')){dlg.close();return}
  const x=e.target.closest('#dlgx');if(x&&aoApagar){if(x.dataset.c!=='1'){x.dataset.c='1';x.textContent=aoApagar.aviso||'Confirmar exclusão';x.classList.add('danger');return}x.disabled=true;if(await aoApagar.fn()!==false)dlg.close();else x.disabled=false}});
dlg.addEventListener('change',e=>{if(aoMudar)aoMudar(e)});
dlg.addEventListener('close',()=>{aoSalvar=aoApagar=aoMudar=null});
const cartaoSeguro=s=>{const d=String(s||'').replace(/\D/g,'');return d.length>=4?'final '+d.slice(-4):String(s||'').replace(/\d{5,}/g,'').trim()};
const gidFmt=s=>{const d=String(s||'').replace(/\D/g,'');return d.length===10?d.slice(0,3)+'-'+d.slice(3,6)+'-'+d.slice(6):String(s||'').trim()};

function formMcc(id){const m=id?D.mccs[id]:{};abre(id?'Editar MCC':'Novo MCC',[{k:'nome',l:'Nome do MCC',r:1,w:1},{k:'gid',l:'ID do MCC',h:'Aparece no topo do Google Ads. Ex.: 123-456-7890'},{k:'obs',l:'Observações',t:'area'}],m,
  async v=>{if(!v.nome)return erroForm('Dê um nome ao MCC.'),false;return grava('mccs/'+(id||novoId()),{nome:v.nome,gid:gidFmt(v.gid),obs:v.obs})},
  id&&{aviso:'Confirmar: as contas vão pra "Sem MCC"',fn:async()=>{const ant={...D.mccs[id]},mov=Object.entries(D.contas).filter(([,c])=>c.mcc===id);
    if(mov.length&&!await gravaVarios(mov.map(([cid,c])=>['contas/'+cid,{...c,mcc:''}])))return false;if(!await apaga('mccs/'+id))return false;
    desfaz('MCC excluído',()=>gravaVarios([['mccs/'+id,ant],...mov.map(([cid,c])=>['contas/'+cid,c])]))}})}
function formConta(id){const c=id?D.contas[id]:{moeda:'BRL',status:'ativa',mcc:S.ui.mcc&&S.ui.mcc!=='-'?S.ui.mcc:''};
  abre(id?'Editar conta':'Nova conta',[{k:'nome',l:'Nome da conta',r:1,w:1,h:'Como vocês chamam a conta. Ex.: Conta 04 · EUA'},{k:'mcc',l:'MCC',t:'select',o:optsMcc('')},{k:'gid',l:'ID da conta',h:'Ex.: 123-456-7890'},
   {k:'status',l:'Status',t:'select',o:Object.entries(ST_CONTA).map(([k,t])=>`<option value="${k}">${t}</option>`).join('')},{k:'moeda',l:'Moeda da conta',t:'select',o:'<option>BRL</option><option>USD</option><option>EUR</option>',h:'A moeda em que o Google cobra essa conta.'},
   {k:'socio',l:'Quem paga o cartão',t:'select',o:optsSocio(c.socio)},{k:'cartao',l:'Cartão',h:'Só o final, ex.: final 4417. Número inteiro não fica salvo.'},
   {k:'iof',l:'Cobrança internacional em cartão brasileiro (soma IOF ao gasto)',t:'ck',w:1},{k:'desde',l:'Criada em',t:'date'},{k:'suspensa_em',l:'Suspensa em',t:'date'},{k:'motivo',l:'Motivo da suspensão',list:['Deturpação','Evasão de sistemas','Atividade suspeita de pagamento','Políticas de saúde','Práticas comerciais inaceitáveis']},{k:'obs',l:'Observações',t:'area'}],
  {...c,mcc:c.mcc||'-'},async v=>{if(!v.nome)return erroForm('Dê um nome à conta.'),false;const st=v.status==='suspensa'&&!v.suspensa_em?{suspensa_em:hoje()}:{};
    return grava('contas/'+(id||novoId()),{nome:v.nome,mcc:v.mcc==='-'?'':v.mcc,gid:gidFmt(v.gid),status:v.status,moeda:v.moeda,socio:v.socio,cartao:cartaoSeguro(v.cartao),iof:!!v.iof,desde:v.desde,suspensa_em:v.suspensa_em,motivo:v.motivo,obs:v.obs,...st})},
  id&&{aviso:'Confirmar: apaga a conta, as campanhas e os números delas',fn:async()=>{const ks=Object.entries(D.camps).filter(([,k])=>k.conta===id),ms=Object.entries(D.met).filter(([,x])=>ks.some(([k])=>k===x.c)),ant={...D.contas[id]};
    if(!await apagaVarios([...ms.map(([mid])=>'met/'+mid),...ks.map(([kid])=>'camps/'+kid),'contas/'+id]))return false;
    desfaz('Conta excluída',()=>gravaVarios([['contas/'+id,ant],...ks.map(([kid,k])=>['camps/'+kid,k]),...ms.map(([mid,x])=>['met/'+mid,x])]))}})}
function formCamp(id,conta){const k=id?D.camps[id]:{status:'ativa',conta:conta||S.ui.conta||Object.keys(D.contas)[0]||''};
  if(!Object.keys(D.contas).length){toast('Cadastre uma conta antes da campanha.');return formConta()}
  abre(id?'Editar campanha':'Nova campanha',[{k:'nome',l:'Nome da campanha',r:1,w:1,h:'Use o mesmo nome do Google Ads: é assim que o relatório acha a campanha.'},{k:'conta',l:'Conta',t:'select',o:optsConta('')},{k:'gid',l:'ID da campanha'},{k:'produto',l:'Produto'},{k:'rede',l:'Rede',list:REDES},{k:'pais',l:'País',list:PAISES},
   {k:'status',l:'Status',t:'select',o:Object.entries(ST_CAMP).map(([a,t])=>`<option value="${a}">${t}</option>`).join('')},{k:'orc',l:'Orçamento diário (moeda da conta)',t:'number'},{k:'payout',l:'Comissão por venda (US$)',t:'number',h:'Com isso, lançar vendas já calcula a comissão.'},{k:'obs',l:'Observações',t:'area'}],k,
  async v=>{if(!v.nome||!v.conta)return erroForm('Nome e conta são obrigatórios.'),false;return grava('camps/'+(id||novoId()),{nome:v.nome,conta:v.conta,gid:String(v.gid||'').replace(/\D/g,''),produto:v.produto,rede:v.rede,pais:String(v.pais||'').toUpperCase().slice(0,2),status:v.status,orc:num(v.orc),payout:num(v.payout),obs:v.obs})},
  id&&{aviso:'Confirmar: apaga a campanha e os números dela',fn:async()=>{const ms=Object.entries(D.met).filter(([,x])=>x.c===id),ant={...D.camps[id]};
    if(!await apagaVarios([...ms.map(([mid])=>'met/'+mid),'camps/'+id]))return false;
    desfaz('Campanha excluída',()=>gravaVarios([['camps/'+id,ant],...ms.map(([mid,x])=>['met/'+mid,x])]))}})}
const linhaDia=(k,d)=>{const doc=D.met[k+'_'+d.slice(0,7)];return(doc&&doc.d&&doc.d[d.slice(8)])||[0,0,0,0,0,0]};
// lê o mês da campanha direto do banco antes de mexer: se um sócio lançou agora, não apaga o que ele fez
async function fresco(col,id){if(!sb||S.demo)return undefined;try{const{data,error}=await sb.from('gastos_docs').select('dados').eq('col',col).eq('id',id).maybeSingle();if(error)return undefined;return data?data.dados:null}catch(e){return undefined}}
async function gravaDia(k,d,arr,soma){const m=d.slice(0,7),dd=d.slice(8),id=k+'_'+m,f=await fresco('met',id),cur=f===undefined?D.met[id]:f,o={...((cur&&cur.d)||{})},old=(o[dd]||[0,0,0,0,0,0]).map(num);
  o[dd]=soma?old.map((v,i)=>v+num(arr[i])):arr.map(num);if(o[dd].every(v=>!v))delete o[dd];
  if(Object.keys(o).length)return grava('met/'+id,{c:k,m,d:o});
  return cur?apaga('met/'+id):true}
function formDia(k,d){if(!Object.keys(D.camps).length){toast('Cadastre uma campanha antes.');return formCamp()}
  const a=k&&d?linhaDia(k,d):[0,0,0,0,0,0];
  abre(k?'Corrigir dia':'Lançar dia à mão',[{k:'data',l:'Dia',t:'date',r:1},{k:'camp',l:'Campanha',t:'select',o:optsCamp()},{k:'g',l:'Gasto (moeda da conta)',t:'number'},{k:'cl',l:'Cliques',t:'number',s:'1'},{k:'im',l:'Impressões',t:'number',s:'1'},{k:'cv',l:'Conversões no Google',t:'number'},{k:'v',l:'Vendas',t:'number',s:'1'},{k:'r',l:'Comissão (US$)',t:'number'}],
  {data:d||hoje(),camp:k||'',g:a[0]||'',cl:a[1]||'',im:a[2]||'',cv:a[3]||'',v:a[4]||'',r:a[5]||''},
  async v=>{if(!v.data||!v.camp)return erroForm('Escolha o dia e a campanha.'),false;if(k&&d&&(k!==v.camp||d!==v.data)&&!await gravaDia(k,d,[0,0,0,0,0,0]))return false;return gravaDia(v.camp,v.data,[v.g,v.cl,v.im,v.cv,v.v,v.r])},
  k&&{aviso:'Confirmar: zera este dia',fn:async()=>{const ant=linhaDia(k,d);if(!await gravaDia(k,d,[0,0,0,0,0,0]))return false;desfaz('Dia apagado',()=>gravaDia(k,d,ant))}})}
function formVenda(){if(!Object.keys(D.camps).length){toast('Cadastre uma campanha antes.');return formCamp()}
  abre('Lançar vendas',[{k:'data',l:'Dia da venda',t:'date',r:1},{k:'camp',l:'Campanha',t:'select',o:optsCamp()},{k:'v',l:'Vendas',t:'number',s:'1'},{k:'r',l:'Comissão total (US$)',t:'number',h:'Já vem preenchida com vendas x comissão por venda da campanha. Soma ao que já estiver lançado no dia.'}],{data:hoje()},
  async v=>{if(!v.data||!v.camp||(!v.v&&!v.r))return erroForm('Preencha o dia, a campanha e as vendas ou a comissão.'),false;
    const k=D.camps[v.camp];const r=v.r||(num(k&&k.payout)*num(v.v));return gravaDia(v.camp,v.data,[0,0,0,0,v.v,r],true)},null,
  e=>{if(e.target.name==='v'||e.target.name==='camp'){const k=D.camps[$('#f-camp').value],rr=$('#f-r');if(k&&num(k.payout)&&!rr.dataset.mexeu)rr.value=(num(k.payout)*num($('#f-v').value)).toFixed(2)}if(e.target.name==='r')e.target.dataset.mexeu=1})}
function formPag(id){const p=id?D.pags[id]:{data:hoje(),conta:S.ui.conta||Object.keys(D.contas)[0]||''};const ct=D.contas[p.conta]||{};
  if(!Object.keys(D.contas).length){toast('Cadastre uma conta antes.');return formConta()}
  abre(id?'Editar cobrança':'Nova cobrança do Google',[{k:'data',l:'Data',t:'date',r:1},{k:'conta',l:'Conta',t:'select',o:optsConta('')},{k:'valor',l:'Valor',t:'number',r:1},{k:'moeda',l:'Moeda',t:'select',o:'<option>BRL</option><option>USD</option><option>EUR</option>'},{k:'cartao',l:'Cartão',h:'Só o final.'},{k:'socio',l:'Pago por',t:'select',o:optsSocio(p.socio??ct.socio)},{k:'obs',l:'Observações',t:'area'}],
  {...p,moeda:p.moeda||ct.moeda||'BRL',cartao:p.cartao??ct.cartao,socio:p.socio??ct.socio},
  async v=>{if(!v.data||!v.conta||!v.valor)return erroForm('Data, conta e valor são obrigatórios.'),false;return grava('pags/'+(id||novoId()),{data:v.data,conta:v.conta,valor:num(v.valor),moeda:v.moeda,cartao:cartaoSeguro(v.cartao),socio:v.socio,obs:v.obs})},
  id&&{fn:async()=>{const ant={...D.pags[id]};if(!await apaga('pags/'+id))return false;desfaz('Cobrança excluída',()=>grava('pags/'+id,ant))}},
  e=>{if(e.target.name==='conta'){const c=D.contas[e.target.value]||{};$('#f-moeda').value=c.moeda||'BRL';if(c.cartao)$('#f-cartao').value=c.cartao;if(c.socio)$('#f-socio').value=c.socio}})}
function formCusto(id){const c=id?D.custos[id]:{data:hoje(),moeda:'BRL',cat:'Ferramenta'};
  abre(id?'Editar custo':'Novo custo',[{k:'data',l:'Data',t:'date',r:1},{k:'cat',l:'Categoria',t:'select',o:CATS.map(x=>`<option>${esc(x)}</option>`).join('')},{k:'desc',l:'Descrição',w:1,h:'Ex.: ferramenta de presell, domínio, aquecimento de conta'},{k:'valor',l:'Valor',t:'number',r:1},{k:'moeda',l:'Moeda',t:'select',o:'<option>BRL</option><option>USD</option><option>EUR</option>'},{k:'socio',l:'Pago por',t:'select',o:optsSocio(c.socio)},{k:'conta',l:'Conta (se for de uma conta)',t:'select',o:'<option value="">Nenhuma</option>'+optsConta('')}],c,
  async v=>{if(!v.data||!v.valor)return erroForm('Data e valor são obrigatórios.'),false;return grava('custos/'+(id||novoId()),{data:v.data,cat:v.cat,desc:v.desc,valor:num(v.valor),moeda:v.moeda,socio:v.socio,conta:v.conta})},
  id&&{fn:async()=>{const ant={...D.custos[id]};if(!await apaga('custos/'+id))return false;desfaz('Custo excluído',()=>grava('custos/'+id,ant))}})}
function formSocios(){const so=(D.cfg.socios||[]).concat([{},{},{}]).slice(0,Math.max(3,(D.cfg.socios||[]).length+1));
  const cs=[];so.forEach((s,i)=>{cs.push({k:'n'+i,l:`Sócio ${i+1}`},{k:'p'+i,l:'Parte no lucro (%)',t:'number',s:'0.1'})});
  cs.push({k:'recebe',l:'Quem recebe as comissões das redes',t:'select',o:optsSocio(D.cfg.recebe),w:1,h:'Usado no acerto: quem recebe repassa a parte dos outros.'});
  const vals={};so.forEach((s,i)=>{vals['n'+i]=s.nome||'';vals['p'+i]=s.pct??''});
  abre('Sócios e divisão',cs,vals,async v=>{const lista=so.map((s,i)=>({id:s.id||novoId(),nome:v['n'+i],pct:num(v['p'+i])})).filter(s=>s.nome);
    const tot=lista.reduce((a,s)=>a+s.pct,0);if(lista.length&&Math.abs(tot-100)>0.5)return erroForm(`As partes somam ${fN(tot,1)}%. Ajuste pra 100%.`),false;
    return grava('cfg/geral',{...mescla(CFG0,D.cfg),socios:lista,recebe:lista.some(s=>s.id===v.recebe)?v.recebe:''})})}

/* ---------- importação do relatório do Google Ads ---------- */
const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const CAB={camp:['campanha','campaign','nome da campanha','campaign name'],dia:['dia','day','data','date'],custo:['custo','cost'],conta:['conta','account','nome da conta','account name','nome do cliente','client name','nome descritivo da conta'],cid:['id do cliente','customer id','id da conta','account id','id externo do cliente'],campid:['id da campanha','campaign id'],cl:['cliques','clicks'],im:['impr','impressoes','impressions'],cv:['conversoes','conversions','conv'],moeda:['codigo da moeda','moeda','currency code','currency']};
const PT=new Set(['campanha','nome da campanha','dia','data','custo','conta','nome da conta','nome do cliente','id do cliente','id da conta','id da campanha','cliques','impressoes','conversoes','codigo da moeda','moeda']);
function pnum(s,pt){s=String(s??'').trim().replace(/[^\d,.\-]/g,'');if(!s||s==='-')return 0;const c=s.includes(','),p=s.includes('.');
  if(c&&p)s=s.lastIndexOf(',')>s.lastIndexOf('.')?s.replace(/\./g,'').replace(',','.'):s.replace(/,/g,'');
  else if(c)s=pt||(/,\d{1,2}$/.test(s)&&!/^-?\d{1,3}(,\d{3})+$/.test(s))?s.replace(',','.'):s.replace(/,/g,'');
  else if(p&&pt&&/^-?\d{1,3}(\.\d{3})+$/.test(s))s=s.replace(/\./g,'');
  const n=parseFloat(s);return isFinite(n)?n:0}
const MES3={jan:1,fev:2,feb:2,mar:3,abr:4,apr:4,mai:5,may:5,jun:6,jul:7,ago:8,aug:8,set:9,sep:9,out:10,oct:10,nov:11,dez:12,dec:12};
function pdata(s,pt){s=String(s||'').trim();let m;
  const ok=(y,mo,d)=>y>1999&&mo>=1&&mo<=12&&d>=1&&d<=31?y+'-'+pad(mo)+'-'+pad(d):null;
  if((m=s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/)))return ok(+m[1],+m[2],+m[3]);
  if((m=s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/))){const a=+m[1],b=+m[2];let y=+m[3];if(y<100)y+=2000;return pt||a>12?ok(y,b,a):ok(y,a,b)}
  const t=norm(s);
  if((m=t.match(/^(?:[a-z]+ )?(\d{1,2}) (?:de )?([a-z]{3})[a-z]* (?:de )?(\d{4})$/)))return ok(+m[3],MES3[m[2]],+m[1]);
  if((m=t.match(/^(?:[a-z]+ )?([a-z]{3})[a-z]* (\d{1,2}) (\d{4})$/)))return ok(+m[3],MES3[m[1]],+m[2]);
  return null}
function parseCSV(t,del){const rows=[];let row=[],f='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];
  if(q){if(ch==='"'){if(t[i+1]==='"'){f+='"';i++}else q=false}else f+=ch}
  else if(ch==='"')q=true;else if(ch===del){row.push(f);f=''}else if(ch==='\n'){row.push(f);rows.push(row);row=[];f=''}else if(ch!=='\r')f+=ch}
  if(f!==''||row.length){row.push(f);rows.push(row)}return rows}
function lerRelatorio(buf){let t;const u=new Uint8Array(buf);
  if(u[0]===0xff&&u[1]===0xfe)t=new TextDecoder('utf-16le').decode(u.subarray(2));else if(u[0]===0xfe&&u[1]===0xff)t=new TextDecoder('utf-16be').decode(u.subarray(2));else t=new TextDecoder('utf-8').decode(u).replace(/^﻿/,'');
  const am=t.slice(0,4000),tabs=(am.match(/\t/g)||[]).length,pv=(am.match(/;/g)||[]).length,vg=(am.match(/,/g)||[]).length,del=tabs>3?'\t':pv>vg?';':',';
  const rows=parseCSV(t,del);let hi=-1,col={},pt=false,moedaCab='';
  for(let i=0;i<Math.min(rows.length,15);i++){const nc=rows[i].map(norm),c={};nc.forEach((h,j)=>{for(const k in CAB)if(c[k]==null&&CAB[k].includes(h))c[k]=j;const mm=h.match(/^(custo|cost) ([a-z]{3})$/);if(mm&&c.custo==null){c.custo=j;moedaCab=mm[2].toUpperCase()}});
    if(c.camp!=null&&c.custo!=null){hi=i;col=c;pt=nc.some(h=>PT.has(h));break}}
  if(hi<0)return{erro:'Não achei as colunas Campanha e Custo. Baixe o relatório de campanhas do Google Ads em CSV.'};
  if(col.dia==null)return{erro:'O relatório não tem a coluna Dia. No Google Ads, clique em Segmentar → Tempo → Dia e baixe de novo.'};
  const linhas=[];let ign=0;
  for(const r of rows.slice(hi+1)){const nome=(r[col.camp]||'').trim();if(!nome||/^(total|--)/i.test(nome))continue;const d=pdata(r[col.dia],pt);if(!d){ign++;continue}
    linhas.push({camp:nome,campid:col.campid!=null?String(r[col.campid]||'').replace(/\D/g,''):'',conta:col.conta!=null?(r[col.conta]||'').trim():'',cid:col.cid!=null?gidFmt(r[col.cid]):'',moeda:col.moeda!=null?String(r[col.moeda]||'').trim().toUpperCase().slice(0,3):moedaCab,d,
      g:pnum(r[col.custo],pt),cl:col.cl!=null?pnum(r[col.cl],pt):0,im:col.im!=null?pnum(r[col.im],pt):0,cv:col.cv!=null?pnum(r[col.cv],pt):0})}
  if(!linhas.length)return{erro:'Achei as colunas, mas nenhuma linha de campanha com data.'};
  return{linhas,ign,temConta:col.conta!=null||col.cid!=null,temMoeda:col.moeda!=null||!!moedaCab}}
function planeja(rel,op){const contas={},camps={},novasC=[],novasK=[],dia={};
  const achaConta=(nome,gid)=>Object.keys(D.contas).find(id=>gid&&D.contas[id].gid===gid)||Object.keys(D.contas).find(id=>nome&&String(D.contas[id].nome).toLowerCase()===nome.toLowerCase());
  for(const l of rel.linhas){let cid;
    if(rel.temConta){const key=l.cid||l.conta;cid=contas[key];if(!cid){cid=achaConta(l.conta,l.cid);if(!cid){cid=novoId();novasC.push({id:cid,nome:l.conta||('Conta '+l.cid),gid:l.cid,moeda:['BRL','USD','EUR'].includes(l.moeda)?l.moeda:op.moeda})}contas[key]=cid}}
    else cid=op.conta;
    const kk=cid+'|'+(l.campid||l.camp.toLowerCase());let kid=camps[kk];
    if(!kid){kid=Object.keys(D.camps).find(id=>D.camps[id].conta===cid&&(l.campid&&D.camps[id].gid===l.campid||String(D.camps[id].nome).toLowerCase()===l.camp.toLowerCase()));if(!kid){kid=novoId();novasK.push({id:kid,conta:cid,nome:l.camp,gid:l.campid})}camps[kk]=kid}
    const dk=kid+'|'+l.d,x=dia[dk]||(dia[dk]=[0,0,0,0]);x[0]+=l.g;x[1]+=l.cl;x[2]+=l.im;x[3]+=l.cv}
  return{novasC,novasK,dia,nContas:new Set(Object.values(contas)).size||1,nCamps:Object.keys(camps).length}}
const COMO_BAIXAR=`<b>Como baixar o relatório</b><ol><li>No Google Ads (no MCC, pra pegar todas as contas de uma vez, ou dentro de uma conta), abra <b>Campanhas</b>.</li><li>Escolha o período lá em cima, à direita.</li><li>Clique em <b>Segmentar → Tempo → Dia</b>.</li><li>Se estiver no MCC, deixe as colunas <b>Conta</b> e <b>ID do cliente</b> à vista.</li><li>Clique em <b>Baixar → CSV</b> e solte o arquivo aqui.</li></ol><span class="help">Dia que já existe é atualizado com o relatório. Vendas e comissões lançadas ficam como estão.</span>`;
function formImportar(){let rel=null;
  $('#dlgt').textContent='Importar relatório do Google Ads';
  $('#dlgb').innerHTML=`<div class="drop" id="idrop"><label for="ifile" style="display:block;margin:0 0 8px"><b>Solte aqui o CSV do Google Ads</b> ou escolha o arquivo</label><input type="file" id="ifile" accept=".csv,.tsv,.txt,text/csv,text/plain"></div><div class="prev" id="iprev">${COMO_BAIXAR}</div><p class="erro w" id="dlge" style="grid-column:1/-1;margin:0" hidden></p>`;
  $('#dlgp').innerHTML='<button type="button" class="b ghost" data-fecha>Cancelar</button><button type="submit" class="b" disabled>Importar</button>';
  aoApagar=null;aoMudar=null;if(!dlg.open)dlg.showModal();
  const lb='display:grid;gap:4px;color:var(--mute);font-size:14px;font-weight:600;margin-top:8px';
  const mostra=()=>{if(!rel)return;if(rel.erro){erroForm(rel.erro);$('#dlgp [type=submit]').disabled=true;return}erroForm('');
    const ds=rel.linhas.map(l=>l.d).sort(),tot={};for(const l of rel.linhas){const mo=l.moeda||'?';tot[mo]=(tot[mo]||0)+l.g}
    const pl=planeja(rel,{moeda:'BRL',conta:'x'});
    $('#iprev').innerHTML=`<b>${fN(rel.linhas.length)} linhas de ${esc(dm(ds[0]))} a ${esc(dm(ds[ds.length-1]))}</b><ul>${rel.temConta?`<li>${pl.nContas} ${pl.nContas>1?'contas':'conta'}${pl.novasC.length?`, ${pl.novasC.length} ${pl.novasC.length>1?'novas':'nova'}`:''}</li>`:''}<li>${pl.nCamps} ${pl.nCamps>1?'campanhas':'campanha'}${rel.temConta&&pl.novasK.length?`, ${pl.novasK.length} ${pl.novasK.length>1?'novas':'nova'}`:''}</li><li>Gasto no arquivo: ${Object.entries(tot).map(([m,v])=>esc(m==='?'?fN(v,2):fM(v,m))).join(' + ')}</li>${rel.ign?`<li>${rel.ign} linhas sem data ficaram de fora</li>`:''}</ul>`+
      (rel.temConta?(pl.novasC.length?`<label style="${lb}">MCC das contas novas<select id="imcc">${optsMcc('')}<option value="+">Novo MCC…</option></select></label><label id="imccn" hidden style="${lb}">Nome do novo MCC<input id="imccnome"></label>`:''):
       `<label style="${lb}">De qual conta é este relatório<select id="iconta">${optsConta('')}<option value="+">Nova conta…</option></select></label><label id="icontan" hidden style="${lb}">Nome da nova conta<input id="icontanome"></label>`)+
      (rel.temMoeda?'':`<label style="${lb}">Moeda do gasto<select id="imoeda"><option>BRL</option><option>USD</option><option>EUR</option></select></label>`);
    if($('#iconta')&&!Object.keys(D.contas).length){$('#iconta').value='+';$('#icontan').hidden=false}
    $('#dlgp [type=submit]').disabled=false};
  const le=async f=>{if(!f)return;if(f.size>30e6){rel={erro:'Arquivo grande demais (máximo 30 MB).'};return mostra()}rel=lerRelatorio(await f.arrayBuffer());mostra()};
  $('#ifile').addEventListener('change',e=>le(e.target.files[0]));const dz=$('#idrop');
  dz.addEventListener('dragover',e=>{e.preventDefault();dz.classList.add('on')});dz.addEventListener('dragleave',()=>dz.classList.remove('on'));dz.addEventListener('drop',e=>{e.preventDefault();dz.classList.remove('on');le(e.dataTransfer.files[0])});
  aoMudar=e=>{if(e.target.id==='imcc')$('#imccn').hidden=e.target.value!=='+';if(e.target.id==='iconta')$('#icontan').hidden=e.target.value!=='+'};
  aoSalvar=async()=>{if(!rel||rel.erro)return false;const b=$('#dlgp [type=submit]'),moeda=($('#imoeda')||{}).value||'BRL';let mcc=($('#imcc')||{}).value||'',conta=($('#iconta')||{}).value||'';
    const nMcc=mcc==='+'?$('#imccnome').value.trim():'',nConta=!rel.temConta&&conta==='+'?$('#icontanome').value.trim():'';
    if(mcc==='+'&&!nMcc)return erroForm('Dê um nome ao novo MCC.'),false;
    if(!rel.temConta&&conta==='+'&&!nConta)return erroForm('Dê um nome à nova conta.'),false;
    if(!rel.temConta&&!conta)return erroForm('Escolha a conta.'),false;
    b.textContent='Conferindo o que já tem…';await recarrega();   // dados frescos: não pisa no que um sócio lançou agora
    const lista=[];
    if(mcc==='+'){mcc=novoId();lista.push(['mccs/'+mcc,{nome:nMcc,gid:'',obs:''}])}
    if(mcc==='-')mcc='';
    if(nConta){conta=novoId();lista.push(['contas/'+conta,{nome:nConta,mcc:'',gid:'',status:'ativa',moeda,socio:'',cartao:'',iof:false}])}
    const pl=planeja(rel,{moeda,conta});
    for(const c of pl.novasC)lista.push(['contas/'+c.id,{nome:c.nome,mcc,gid:c.gid,status:'ativa',moeda:c.moeda,socio:'',cartao:'',iof:false}]);
    for(const k of pl.novasK)lista.push(['camps/'+k.id,{nome:k.nome,conta:k.conta,gid:k.gid,produto:'',rede:'',pais:'',status:'ativa',orc:0,payout:0,obs:''}]);
    const docs={};for(const[dk,x]of Object.entries(pl.dia)){const[kid,d]=dk.split('|'),id=kid+'_'+d.slice(0,7);(docs[id]||(docs[id]={c:kid,m:d.slice(0,7),dias:{}})).dias[d.slice(8)]=x}
    for(const[id,o]of Object.entries(docs)){const d={...((R.met[id]||{}).d||{})};for(const[dd,x]of Object.entries(o.dias)){const old=(d[dd]||[0,0,0,0,0,0]).map(num);d[dd]=[+x[0].toFixed(2),Math.round(x[1]),Math.round(x[2]),+x[3].toFixed(2),old[4],old[5]]}lista.push(['met/'+id,{c:o.c,m:o.m,d}])}
    b.textContent=`Salvando ${fN(lista.length)} ${lista.length>1?'registros':'registro'}…`;
    if(!await gravaVarios(lista)){b.textContent='Importar';return erroForm('Não salvou. Confira a internet e importe de novo: dia repetido não duplica.'),false}
    toast(`Relatório importado: ${fN(rel.linhas.length)} linhas${pl.novasC.length?`, ${pl.novasC.length} contas novas`:''}${pl.novasK.length?`, ${pl.novasK.length} campanhas novas`:''}.`);return true}}

/* ---------- banco (Supabase, tabela gastos_docs) ---------- */
const transitorio=e=>!e||e.status===0||e.status>=500||/fetch|network|timeout|load failed/i.test(e.message||'');
const sessaoRuim=e=>!!e&&(e.status===401||e.code==='PGRST301'||e.code==='PGRST303'||/jwt/i.test(e.message||''));
async function tenta(fn){let r;try{r=await fn()}catch(e){r={error:e}}if(r.error&&transitorio(r.error)){await espera(600+Math.random()*700);try{r=await fn()}catch(e){r={error:e}}}return r}
const parteDe=path=>{const i=path.indexOf('/');return[path.slice(0,i),path.slice(i+1)]};
function poeLocal(col,id,data){if(col==='cfg')R.cfg=data===undefined?CFG0:mescla(CFG0,data);else{const o={...R[col]};if(data===undefined)delete o[id];else o[id]=data;R[col]=o}}
async function grava(path,data){return gravaVarios([[path,data]])}
async function gravaVarios(lista){
  if(!lista.length)return true;if(S.demo)saiDemo();
  const antes=lista.map(([p])=>{const[col,id]=parteDe(p);return[col,id,col==='cfg'?R.cfg:R[col][id]]});
  for(const[p,data]of lista){const[col,id]=parteDe(p);poeLocal(col,id,data)}
  S.gen++;S.salvando++;marcaSync();agenda();let ok=false;
  try{const rows=lista.map(([p,dados])=>{const[col,id]=parteDe(p);return{col,id,dados}});
    for(let i=0;i<rows.length;i+=300){const parte=rows.slice(i,i+300);const{error}=await tenta(()=>sb.from('gastos_docs').upsert(parte,{onConflict:'col,id'}));if(error)throw error}
    ok=true;S.syncEm=new Date();S.erroSync=false;return true}
  catch(e){for(const[col,id,ant]of antes.reverse())poeLocal(col,id,ant);agenda();return erroDb(e)}
  finally{S.salvando--;if(ok)S.gen++;marcaSync()}}
async function apaga(path){return apagaVarios([path])}
async function apagaVarios(paths){
  if(S.demo)return avisoDemo(),false;if(!paths.length)return true;
  const antes=paths.map(p=>{const[col,id]=parteDe(p);return[col,id,R[col][id]]});
  for(const[col,id]of antes)poeLocal(col,id,undefined);
  S.gen++;S.salvando++;marcaSync();agenda();let ok=false;
  try{const por={};for(const[col,id]of antes)(por[col]||(por[col]=[])).push(id);
    for(const[col,ids]of Object.entries(por))for(let i=0;i<ids.length;i+=150){const parte=ids.slice(i,i+150);const{error}=await tenta(()=>sb.from('gastos_docs').delete().eq('col',col).in('id',parte));if(error)throw error}
    ok=true;S.syncEm=new Date();return true}
  catch(e){for(const[col,id,ant]of antes)if(ant!==undefined)poeLocal(col,id,ant);agenda();return erroDb(e)}
  finally{S.salvando--;if(ok)S.gen++;marcaSync()}}
async function erroDb(e){
  if(sessaoRuim(e)||(e&&(e.code==='42501'||e.status===403))){if(!await confereAcesso())return false;toast('O banco não deixou salvar isso. Atualize a página e tente de novo.');return false}
  if(e&&(e.code==='23514'||e.code==='22P02'||e.code==='22001'))return toast('O banco recusou um campo desse registro. Confira e tente de novo.'),false;
  if(transitorio(e))return toast('Sem conexão agora: não salvou. Tente de novo em instantes.'),false;
  toast('Não deu pra salvar: '+((e&&e.message)||'erro desconhecido'));return false}
// Lê a tabela inteira em páginas de 1000. É pouca coisa: 1 registro por conta, campanha, mês de campanha, cobrança e custo.
async function lerTudo(){
  const X=vazioDados();
  for(let de=0;de<200000;de+=1000){const{data,error}=await tenta(()=>sb.from('gastos_docs').select('col,id,dados').order('col').order('id').range(de,de+999));if(error)throw error;
    for(const r of data||[]){if(r.col==='cfg'){if(r.id==='geral')X.cfg=mescla(CFG0,r.dados||{})}else if(X[r.col])X[r.col][r.id]=r.dados||{}}
    if(!data||data.length<1000)break}
  return X}
async function recarrega(){const g0=S.gen;try{const X=await lerTudo();if(S.gen!==g0||S.salvando)return false;Object.assign(R,X);S.carregado=true;S.syncEm=new Date();S.erroSync=false;
    const af=$('#aform');if(af&&!af.contains(document.activeElement))delete af.dataset.ok;agenda();return true}
  catch(e){if(sessaoRuim(e)||(e&&e.code==='42501')){await confereAcesso();return false}S.erroSync=true;marcaSync();if(!S.carregado)throw e;return false}finally{marcaSync()}}
async function carregaAcesso(){try{const{data,error}=await sb.from('gastos_socios').select('email,criado_em').order('criado_em');if(!error&&data){S.acesso=data.map(x=>({email:String(x.email).toLowerCase(),criado_em:x.criado_em}));agenda()}}catch(e){}}
async function liberaAcesso(em){em=String(em||'').trim().toLowerCase();
  if(!emailValido(em))return toast('Esse e-mail não parece válido. Confere e tenta de novo.'),false;
  if(S.acesso.some(x=>x.email===em))return toast('Esse e-mail já está na lista.'),false;
  const{error}=await tenta(()=>sb.from('gastos_socios').insert({email:em}));
  if(error){toast(error.code==='23505'?'Esse e-mail já está na lista.':error.code==='42501'?'Só o dono libera acesso.':error.code==='23514'?'Esse e-mail não parece válido.':'Não deu pra liberar: '+(error.message||'erro'));return false}
  await carregaAcesso();toast(`${em} liberado. Mande pra pessoa: zenspy.tech/gastos.html`);return true}
async function tiraAcesso(em){const{data,error}=await tenta(()=>sb.from('gastos_socios').delete().eq('email',em).select('email'));
  if(error||!data||!data.length){toast(error?'Não deu pra tirar: '+(error.message||'erro'):'Não deu pra tirar esse acesso.');await carregaAcesso();const ac=$('#sacesso');if(ac)delete ac.dataset.k;agenda();return}
  await carregaAcesso();toast(`${em} não abre mais esta página.`)}
function desfaz(msg,fn){S.undo=fn;toast(msg,'Desfazer')}
let tt;function toast(msg,acao){const t=$('#toast');t.innerHTML=`<span>${esc(msg)}</span>${acao?`<button type="button" id="tundo">${esc(acao)}</button>`:''}`;t.hidden=false;clearTimeout(tt);tt=setTimeout(()=>{t.hidden=true;S.undo=null},acao?9000:5500)}
$('#toast').addEventListener('click',async e=>{if(e.target.id==='tundo'&&S.undo){const f=S.undo;S.undo=null;$('#toast').hidden=true;if(await f()!==false)toast('Desfeito.')}});
function marcaSync(){const el=$('#sync');if(!el)return;
  el.textContent=!S.email?'':S.demo?'Exemplo · nada salvo':S.salvando?'Salvando…':S.erroSync?'Sem conexão · mostrando o último que carregou':S.syncEm?'Salvo · '+pad(S.syncEm.getHours())+':'+pad(S.syncEm.getMinutes()):'Carregando…'}

/* ---------- exemplo (só quando o caixa ainda está vazio) ---------- */
let DEMO=null;
function geraDemo(){let s=11;const rnd=()=>(s=s*16807%2147483647)/2147483647,h=hoje(),X=vazioDados();
  X.cfg={...CFG0,socios:[{id:'sa',nome:'Sócio A',pct:34},{id:'sb',nome:'Sócio B',pct:33},{id:'sc',nome:'Sócio C',pct:33}],recebe:'sa'};
  X.mccs={m1:{nome:'MCC principal',gid:'123-456-7890'},m2:{nome:'MCC reserva',gid:'234-567-8901'}};
  X.contas={c1:{mcc:'m1',nome:'Conta 01 · EUA',gid:'345-678-9012',moeda:'USD',status:'ativa',socio:'sa',cartao:'final 4417',iof:true,desde:somaDia(h,-80)},
    c2:{mcc:'m1',nome:'Conta 02 · Europa',gid:'456-789-0123',moeda:'BRL',status:'ativa',socio:'sb',cartao:'final 2208',desde:somaDia(h,-60)},
    c3:{mcc:'m2',nome:'Conta 03 · Reino Unido',gid:'567-890-1234',moeda:'BRL',status:'suspensa',socio:'sc',cartao:'final 9931',suspensa_em:somaDia(h,-6),motivo:'Deturpação',desde:somaDia(h,-50)}};
  X.camps={k1:{conta:'c1',nome:'Visiolux · Search US',produto:'Visiolux',rede:'ClickBank',pais:'US',status:'ativa',orc:70,payout:118},k2:{conta:'c1',nome:'Dentavex · Search US',produto:'Dentavex',rede:'BuyGoods',pais:'US',status:'ativa',orc:45,payout:96},
    k3:{conta:'c2',nome:'SlimPura · Search DE',produto:'SlimPura',rede:'Digistore24',pais:'DE',status:'ativa',orc:220,payout:82},k4:{conta:'c2',nome:'Artrivex · Search FR',produto:'Artrivex',rede:'MaxWeb',pais:'FR',status:'ativa',orc:160,payout:74},
    k5:{conta:'c3',nome:'Glicoben · Search UK',produto:'Glicoben',rede:'ClickBank',pais:'GB',status:'pausada',orc:180,payout:105}};
  const perfil={k1:[.9,.0125],k2:[.85,.013],k3:[.8,.014],k4:[.75,.006],k5:[.9,.011]};
  for(let i=44;i>=0;i--){const d=somaDia(h,-i);for(const[kid,k]of Object.entries(X.camps)){if(kid==='k5'&&i<6)continue;if(kid==='k4'&&i>30)continue;const[f,cr]=perfil[kid];
    const g=+(k.orc*f*(0.7+rnd()*0.5)).toFixed(2),cpc=(kid==='k1'||kid==='k2'?1.1:5.2)*(0.8+rnd()*0.4),cl=Math.round(g/cpc),im=Math.round(cl*(9+rnd()*8)),v=[...Array(cl)].reduce(a=>a+(rnd()<cr*(kid==='k4'&&i<5?0:1)?1:0),0),cv=v+(rnd()<.3?1:0);
    const id=kid+'_'+d.slice(0,7),doc=X.met[id]||(X.met[id]={c:kid,m:d.slice(0,7),d:{}});doc.d[d.slice(8)]=[g,cl,im,cv,v,+(v*k.payout).toFixed(2)]}}
  X.pags={p1:{data:somaDia(h,-12),conta:'c1',valor:500,moeda:'USD',cartao:'final 4417',socio:'sa'},p2:{data:somaDia(h,-5),conta:'c1',valor:500,moeda:'USD',cartao:'final 4417',socio:'sa'},p3:{data:somaDia(h,-8),conta:'c2',valor:2500,moeda:'BRL',cartao:'final 2208',socio:'sb'},p4:{data:somaDia(h,-7),conta:'c3',valor:1800,moeda:'BRL',cartao:'final 9931',socio:'sc'}};
  X.custos={u1:{data:somaDia(h,-9),cat:'Ferramenta',desc:'Ferramenta de presell (mensal)',valor:97,moeda:'BRL',socio:'sb'},u2:{data:somaDia(h,-3),cat:'Domínio e hospedagem',desc:'Dois domínios .com',valor:21,moeda:'USD',socio:'sc'},u3:{data:somaDia(h,-14),cat:'Compra ou aquecimento de conta',desc:'Aquecimento da conta 03',valor:350,moeda:'BRL',socio:'sc'}};
  return X}
const vazio=()=>COLS.every(c=>!Object.keys(R[c]).length)&&!(R.cfg.socios||[]).length;
function modo(){const demo=!S.real&&S.carregado&&vazio();if(demo!==S.demo){S.demo=demo;if(demo&&!DEMO)DEMO=geraDemo();D=demo?DEMO:R;S.view=''}
  $('#demo').hidden=!S.demo;marcaSync()}
function saiDemo(){S.real=true;if(!S.demo)return;S.demo=false;D=R;$('#demo').hidden=true;S.view='';agenda()}
function avisoDemo(){toast('Isto é só o exemplo. Pra mexer, cadastre os seus dados: botões na faixa verde lá em cima.')}

/* ---------- ciclo de tela ---------- */
let pend=false;function agenda(){if(pend||!S.email)return;pend=true;requestAnimationFrame(()=>{pend=false;render()})}
let primeira=true;
function render(){if(!S.email)return;modo();const v=(location.hash||'#painel').slice(1),V=VIEWS[v]?v:'painel';
  if(S.view!==V){S.view=V;app.innerHTML=VIEWS[V].mount();$$('.gnav a').forEach(a=>{if(a.getAttribute('href')==='#'+V)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});if(primeira)primeira=false;else window.scrollTo(0,0)}
  try{VIEWS[V].fill()}catch(e){console.error(e)}}
window.addEventListener('hashchange',agenda);
app.addEventListener('click',e=>{const v=VIEWS[S.view];if(v&&v.evt)v.evt(e)});
app.addEventListener('change',e=>{const v=VIEWS[S.view];if(v&&v.chg)v.chg(e)});
app.addEventListener('input',e=>{const v=VIEWS[S.view];if(v&&v.inp)v.inp(e)});
app.addEventListener('submit',async e=>{
  if(e.target.id==='flibera'){e.preventDefault();const b=$('button[type=submit]',e.target);b.disabled=true;try{if(await liberaAcesso($('#lEmail').value))$('#lEmail').value=''}finally{b.disabled=false}return}
  if(e.target.id!=='aform')return;e.preventDefault();if(S.demo)saiDemo();const f=new FormData(e.target),g=k=>num(f.get(k));
  const c=mescla(CFG0,R.cfg);if(await grava('cfg/geral',{...c,moeda:f.get('moeda'),cambio:{USD:g('usd')||c.cambio.USD,EUR:g('eur')||c.cambio.EUR},iof:g('iof'),alerta:{semVenda:Math.max(1,Math.round(g('semVenda'))),roi:g('roi'),estouro:Math.max(1,g('estouro')),parado:Math.max(1,Math.round(g('parado')))}}))toast('Ajustes salvos.')});
const CRIA=new Set(['importar','novaConta','novoMcc','novaCamp','novoDia','novaVenda','novaCobranca','novoCusto','editaSocios']);
document.addEventListener('click',async e=>{const b=e.target.closest('[data-acao],[data-ed]');if(!b||b.closest('#dlg')||!S.email)return;
  if(b.dataset.ed){if(S.demo)return avisoDemo();const[t,id]=b.dataset.ed.split(':');({mcc:formMcc,conta:formConta,camp:formCamp,pag:formPag,custo:formCusto})[t](id);return}
  const a=b.dataset.acao;if(S.demo&&CRIA.has(a))saiDemo();
  if(a==='importar')formImportar();if(a==='novaConta')formConta();if(a==='novoMcc')formMcc();if(a==='novaCamp')formCamp(null,b.dataset.conta);if(a==='novoDia')formDia();if(a==='novaVenda')formVenda();
  if(a==='novaCobranca')formPag();if(a==='novoCusto')formCusto();if(a==='editaSocios')formSocios();
  if(a==='semGuia'||a==='comGuia'){S.ui.semGuia=a==='semGuia';guardaUI();agenda()}
  if(a==='copiaBackup'){const txt=JSON.stringify({app:'zlm-gastos',v:1,em:hoje(),dados:R});try{await navigator.clipboard.writeText(txt);toast('Cópia de segurança copiada. Cole num lugar seguro.')}catch(err){$('#arest').value=txt;$('#arest').select();toast('Não deu pra copiar sozinho: o texto está na caixa de restaurar, copie de lá.')}}
  if(a==='restaura'){let o;try{o=JSON.parse($('#arest').value)}catch(err){toast('Esse texto não é uma cópia de segurança válida.');return}
    if(!o||o.app!=='zlm-gastos'||!o.dados){toast('Esse texto não é uma cópia deste painel.');return}
    if(b.dataset.c!=='1'){b.dataset.c='1';b.textContent='Confirmar: sobrescrever com a cópia';b.classList.add('danger');return}
    b.disabled=true;const lista=[];for(const col of COLS)for(const[id,x]of Object.entries(o.dados[col]||{}))if(/^[A-Za-z0-9_.~:@+-]{1,120}$/.test(id)&&x&&typeof x==='object')lista.push([col+'/'+id,x]);
    if(o.dados.cfg)lista.push(['cfg/geral',mescla(CFG0,o.dados.cfg)]);
    if(await gravaVarios(lista))toast(`Cópia restaurada: ${fN(lista.length)} registros.`);b.disabled=false;b.dataset.c='';b.textContent='Restaurar';b.classList.remove('danger')}});

/* ---------- porta: entrar, conferir se é sócio, sair ---------- */
function porta(q,email){
  $('#porta').hidden=false;app.hidden=true;$('#gnav').hidden=true;$('#demo').hidden=true;$('#sair').hidden=q!=='sem';
  for(const[id,k]of[['pCarrega','carrega'],['pEntra','entra'],['pSem','sem']])$('#'+id).hidden=k!==q;
  if(q==='sem')$('#pSemTx').textContent=`${email} não está na lista de quem abre os gastos. Peça pro dono liberar teu e-mail (o mesmo do ZenSpy) em Gastos → Sócios e acesso.`;
  marcaSync()}
const msg=t=>{$('#pMsg').textContent=t};
function mostraApp(){$('#porta').hidden=true;app.hidden=false;$('#gnav').hidden=false;$('#sair').hidden=false;$('#gemail').textContent=S.email;S.view='';agenda()}
let emailCod='',pedindo=false;
async function pedeCodigo(e){e.preventDefault();if(pedindo)return;
  const em=$('#gEmail').value.trim().toLowerCase();if(!emailValido(em))return msg('Esse e-mail não parece válido. Confere e tenta de novo.');
  pedindo=true;msg('Mandando…');
  try{const{error}=await sb.auth.signInWithOtp({email:em,options:{emailRedirectTo:location.origin+location.pathname,shouldCreateUser:false}});
    const limite=!!error&&(error.status===429||/rate limit/i.test(error.message||'')),desconhecido=!!error&&/signups? not allowed|user not found|otp_disabled/i.test((error.message||'')+' '+(error.code||''));
    if(limite)return msg('Muita gente pedindo agora. Espera uns minutinhos e tenta de novo. Se um e-mail anterior chegou, o código dele ainda vale.');
    if(error&&!desconhecido)return msg('Não rolou enviar. Confere o e-mail e tenta de novo.');
    // e-mail desconhecido recebe a mesma resposta: a página não entrega quem tem login
    emailCod=em;$('#fCodigo').hidden=false;$('#gCodigo').focus();
    msg(`Se ${em} tem login no ZenSpy, chegou um e-mail com um código e um link. Digite o código aqui ou toque no link (olha o spam também).`)}
  finally{pedindo=false}}
async function entraComCodigo(e){e.preventDefault();const tok=$('#gCodigo').value.replace(/\D/g,'');
  if(tok.length<6||tok.length>10)return msg('Confere o código: são só os números que chegaram no e-mail.');
  msg('Conferindo…');const{error}=await sb.auth.verifyOtp({email:emailCod,token:tok,type:'email'});
  if(error)msg('Código errado ou vencido. Confere o último e-mail ou peça um novo.')}
let entrando=null;
function entra(session){if(!entrando)entrando=entraDeVerdade(session).finally(()=>{entrando=null});return entrando}
async function entraDeVerdade(session){
  porta('carrega');
  const[r1,r2]=await Promise.all([tenta(()=>sb.rpc('e_socio')),tenta(()=>sb.rpc('e_dono_gastos'))]);
  if(r1.error){if(sessaoRuim(r1.error)){await sb.auth.signOut({scope:'local'});porta('entra');msg('Tua sessão venceu. Peça um código novo pra entrar.');return}
    porta('entra');msg('Não deu pra conferir teu acesso agora. Atualize a página daqui a pouco.');return}
  if(r1.data!==true){porta('sem',session.user.email);return}
  S.email=String(session.user.email||'').toLowerCase();S.dono=r2.data===true;
  try{await Promise.all([recarrega(),carregaAcesso()])}catch(e){S.carregado=false}
  if(!S.email)return;   // o acesso caiu no meio (confereAcesso já mostrou a porta certa)
  if(!S.carregado){S.email='';porta('entra');msg('Não deu pra abrir os gastos agora. Atualize a página daqui a pouco.');return}
  mostraApp()}
async function confereAcesso(){const{data,error}=await tenta(()=>sb.rpc('e_socio'));
  if(error&&sessaoRuim(error)){S.email='';await sb.auth.signOut({scope:'local'});porta('entra');msg('Tua sessão venceu. Peça um código novo pra entrar.');return false}
  if(!error&&data!==true){const em=S.email;S.email='';porta('sem',em);return false}
  return true}
async function sincroniza(){if(!S.email||S.salvando||dlg.open)return;await Promise.all([recarrega(),carregaAcesso()])}
function ligaTema(){const b=$('#temaBtn'),ui=()=>{const c=document.documentElement.dataset.tema==='claro';b.textContent=c?'☾':'☀';b.setAttribute('aria-label',c?'Mudar para o modo escuro':'Mudar para o modo claro');const m=$('meta[name=theme-color]');if(m)m.content=c?'#fff4ec':'#14081f'};ui();
  b.addEventListener('click',()=>{const c=document.documentElement.dataset.tema!=='claro';if(c)document.documentElement.dataset.tema='claro';else delete document.documentElement.dataset.tema;try{localStorage.setItem('zs_tema',c?'claro':'escuro')}catch(e){}ui()})}
async function inicia(){
  ligaTema();
  if(!sb){porta('entra');msg('Site ainda não configurado.');return}
  $('#fEntra').addEventListener('submit',pedeCodigo);$('#fCodigo').addEventListener('submit',entraComCodigo);
  // scope local: sair aqui não desconecta o outro aparelho
  $('#sair').addEventListener('click',async()=>{await sb.auth.signOut({scope:'local'});location.reload()});
  $('#trocar').addEventListener('click',async()=>{await sb.auth.signOut({scope:'local'});S.email='';porta('entra');$('#gEmail').focus()});
  sb.auth.onAuthStateChange((ev,s)=>{if(ev==='SIGNED_IN'&&s&&!S.email)entra(s);else if(ev==='SIGNED_OUT'&&S.email){S.email='';porta('entra');msg('Tua sessão terminou. Peça um código novo pra entrar.')}});
  const{data}=await sb.auth.getSession();
  if(data&&data.session)entra(data.session);else{porta('entra');if(ERRO_LINK)msg(ERRO_LINK)}
  setInterval(()=>{if(document.visibilityState==='visible')sincroniza()},60000);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')sincroniza()})}
inicia();
