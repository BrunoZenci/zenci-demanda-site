// Minhas contas: o assinante anota as contas do Google Ads que ele JA tem (nao cria conta, nao faz rodizio).
// Guarda so o que ajuda a cuidar da conta: apelido, ID, status, motivo do aviso, produto, gasto e resultado.
// Nunca guarda senha, e-mail de login, cartao, proxy ou perfil de navegador: o formulario recusa.
// Fica no navegador; se a conta tiver a tabela contas_ads (so com o sim do Bruno), sincroniza entre aparelhos.
import {S} from './state.js';
import {$,esc,usd,fmt,load,save,toast,NOMES} from './util.js';
import {proibeGoogle} from './stats.js?v=14';

const CHAVE='zs_contas';
export const STATUS={ativa:'Ativa',analise:'Em análise',limitada:'Limitada',suspensa:'Suspensa',encerrada:'Encerrada'};
export const MOEDAS={USD:'US$',EUR:'€',GBP:'£',CAD:'C$',AUD:'A$',BRL:'R$'};
const PAISES=['US','GB','CA','AU','NZ','IE','DE','FR','IT','ES','NL','BE','SE','NO','DK','CH','AT','PL','BR'];
const TXT=['apelido','motivo','produtos','obs','mcc','cid'];   // campos de texto livre (passam pela trava)

/* ---------- trava: nada de acesso ---------- */
const RX_EMAIL=/[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}/i;
const RX_CARTAO=/(?:\d[ -]?){13,19}/;
const RX_ACESSO=/\b(?:senha|password|passwd|login\s*:|pin\s*:|2fa|token|proxy|proxies|anti.?detect|multilogin|adspower|gologin|dolphin|perfil d[eo] navegador|browser profile|c[oó]digo de recupera[cç][aã]o|recovery code)\b/i;
// devolve o motivo da recusa (ou '' se pode guardar)
export function proibido(txt){
  const s=String(txt||'');if(!s)return'';
  if(RX_EMAIL.test(s))return'e-mail';
  if(RX_CARTAO.test(s.replace(/\b\d{3}-\d{3}-\d{4}\b/g,'')))return'número de cartão';
  if(RX_ACESSO.test(s))return'dado de acesso';
  return'';
}

/* ---------- ID do Google Ads ---------- */
export const soDigitos=s=>String(s||'').replace(/\D/g,'');
export const fmtId=s=>{const d=soDigitos(s);return d.length===10?`${d.slice(0,3)}-${d.slice(3,6)}-${d.slice(6)}`:d};
export const idValido=s=>!s||soDigitos(s).length===10;

/* ---------- uma conta, limpa ---------- */
const num=v=>{if(v===''||v==null)return null;const n=Number(String(v).replace(',','.'));return isFinite(n)&&n>=0?Math.round(n*100)/100:null};
const inteiro=v=>{const n=num(v);return n==null?null:Math.round(n)};
const data=v=>/^\d{4}-\d{2}-\d{2}$/.test(String(v||''))?String(v):'';
const corta=(v,n)=>String(v??'').trim().slice(0,n);
export function limpar(c){
  const o={
    id:corta(c.id,40)||novoId(),
    apelido:corta(c.apelido,60),
    cid:fmtId(c.cid),mcc:fmtId(c.mcc),
    pais:PAISES.includes(c.pais)?c.pais:'',
    moeda:MOEDAS[c.moeda]?c.moeda:'USD',
    criada:data(c.criada),
    ativa:c.ativa!==false&&c.ativa!=='false',
    status:STATUS[c.status]?c.status:'ativa',
    statusEm:data(c.statusEm),
    motivo:corta(c.motivo,400),
    avisoAberto:!!c.avisoAberto&&c.avisoAberto!=='false',
    reprov:inteiro(c.reprov),
    produtos:corta(c.produtos,200),
    orcDia:num(c.orcDia),gasto:num(c.gasto),vendas:inteiro(c.vendas),comissao:num(c.comissao),
    obs:corta(c.obs,600),
    em:Number(c.em)||Date.now()
  };
  if(o.status==='encerrada')o.ativa=false;
  return o;
}
// campos com dado de acesso: devolve [campo, motivo] da primeira recusa
export function recusa(c){for(const k of TXT){const p=proibido(c[k]);if(p)return[k,p]}return null}
const novoId=()=>'c'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);

/* ---------- contas ---------- */
export const custoVenda=c=>c.gasto!=null&&c.vendas?c.gasto/c.vendas:null;
export const resultado=c=>c.gasto!=null||c.comissao!=null?(c.comissao||0)-(c.gasto||0):null;
export const listaProdutos=c=>String(c.produtos||'').split(/[,;\n]+/).map(s=>s.trim()).filter(Boolean);
const metaDe=nome=>{const k=nome.toLowerCase();for(const[n,m]of Object.entries(S.meta||{}))if(n.toLowerCase()===k)return m;return null};

// o que pede atencao, do mais grave pro mais leve: [nivel r|a, texto]
export function riscos(c){
  const R=[];
  if(c.status==='suspensa')R.push(['r','Suspensa: corrige e contesta pelo Socorro. Abrir outra conta pra fugir da suspensão faz o Google suspender as outras também.']);
  if(c.status==='analise')R.push(['a','Em análise: espera o Google terminar antes de mexer em anúncio ou página.']);
  if(c.status==='limitada')R.push(['a','Limitada: algum anúncio roda com alcance reduzido por política.']);
  if(c.avisoAberto)R.push(['a','Aviso de política aberto: resolve antes que vire suspensão.']);
  if(c.reprov)R.push(['a',`${fmt(c.reprov)} ${c.reprov===1?'anúncio reprovado':'anúncios reprovados'} há pouco.`]);
  for(const p of listaProdutos(c)){const m=metaDe(p);if(m&&proibeGoogle(m))R.push(['r',`${p}: a rede ou o produtor proíbe anunciar no Google.`])}
  if(c.ativa){
    const r=resultado(c);
    if(c.gasto>0&&!c.vendas)R.push(['a','Gastou e ainda não anotou venda.']);
    else if(r!=null&&r<0&&c.gasto>0)R.push(['a','No prejuízo: o gasto passa da comissão.']);
  }
  return R.sort((a,b)=>(a[0]==='r'?0:1)-(b[0]==='r'?0:1));
}

// totais das contas ativas, separados por moeda
export function totais(lista){
  const T={};
  for(const c of lista){if(!c.ativa)continue;
    const t=T[c.moeda]||(T[c.moeda]={contas:0,orcDia:0,gasto:0,vendas:0,comissao:0});
    t.contas++;t.orcDia+=c.orcDia||0;t.gasto+=c.gasto||0;t.vendas+=c.vendas||0;t.comissao+=c.comissao||0}
  for(const t of Object.values(T))t.resultado=t.comissao-t.gasto;
  return T;
}

// ordem: risco grave, risco leve, ativas, inativas
export function ordenar(lista){
  const peso=c=>{const r=riscos(c);return r.some(x=>x[0]==='r')?0:r.length?1:c.ativa?2:3};
  return lista.slice().sort((a,b)=>peso(a)-peso(b)||a.apelido.localeCompare(b.apelido,'pt-BR'));
}

/* ---------- guardar (navegador + conta) ---------- */
let todas=[];            // inclui as apagadas ({id, apagada:true, em}) pra outro aparelho saber que saiu
let nuvem=false,carregado=false;
const vivas=()=>todas.filter(c=>!c.apagada);
const DEMO=()=>[
  limpar({id:'d1',apelido:'Conta EUA 1',cid:'1234567890',pais:'US',moeda:'USD',criada:'2026-10-02',status:'ativa',produtos:'Exemplo Nerve',orcDia:40,gasto:612.4,vendas:9,comissao:1188}),
  limpar({id:'d2',apelido:'Conta Reino Unido',cid:'2345678901',pais:'GB',moeda:'GBP',criada:'2026-11-18',status:'limitada',avisoAberto:true,motivo:'Ad disapproved: Unreliable claims',reprov:2,produtos:'Exemplo Gluco',orcDia:25,gasto:180,vendas:1,comissao:95}),
  limpar({id:'d3',apelido:'Conta EUA antiga',cid:'3456789012',pais:'US',moeda:'USD',criada:'2026-06-10',ativa:false,status:'suspensa',statusEm:'2026-12-09',motivo:'Your account was suspended for Circumventing systems',gasto:930,vendas:6,comissao:702})
];
function guardar(){
  if(S.demo)return;
  const corte=Date.now()-60*864e5;
  todas=todas.filter(c=>!c.apagada||c.em>corte);
  save(CHAVE,todas);
}
async function subir(cs){
  if(!nuvem||!S.sb||S.demo||!cs.length)return;
  const rows=cs.map(({em,...c})=>({id:c.id,dados:c.apagada?{apagada:true}:c,em:new Date(em).toISOString()}));   // sem o em dentro de dados (13 digitos: o banco recusa)
  try{await S.sb.from('contas_ads').upsert(rows,{onConflict:'email,id'})}catch(e){}
}
export async function carregar(){
  if(S.demo){if(!carregado){todas=DEMO();carregado=true}return}
  todas=(load(CHAVE,[])||[]).filter(c=>c&&c.id).map(c=>c.apagada?{id:String(c.id),apagada:true,em:Number(c.em)||0}:limpar(c));
  carregado=true;nuvem=false;
  if(!S.sb)return;
  let data,error;
  try{({data,error}=await S.sb.from('contas_ads').select('id,dados,em'))}catch(e){return}
  if(error)return;   // sem a tabela: segue so no navegador
  nuvem=true;
  const local=new Map(todas.map(c=>[c.id,c])),pra=[];
  for(const r of data||[]){
    const ts=Date.parse(r.em)||0,l=local.get(r.id);
    if(!l||l.em<ts){const d=r.dados||{};local.set(r.id,d.apagada?{id:r.id,apagada:true,em:ts}:limpar({...d,id:r.id,em:ts}))}
    else if(l.em>ts)pra.push(l);
  }
  const remotos=new Set((data||[]).map(r=>r.id));
  for(const c of local.values())if(!remotos.has(c.id))pra.push(c);
  todas=[...local.values()];guardar();subir(pra);
}
export const ondeFica=()=>S.demo?'Na demonstração nada fica salvo.':nuvem?'Fica salvo na tua conta do ZenSpy.':'Fica salvo só neste navegador. Usa "Exportar" pra levar pra outro aparelho.';

export function gravar(c){
  const r=recusa(c);if(r)return r;
  const o=limpar({...c,em:Date.now()});
  const i=todas.findIndex(x=>x.id===o.id);
  if(i>=0)todas[i]=o;else todas.push(o);
  guardar();subir([o]);
  return null;
}
export function apagar(id){
  const i=todas.findIndex(x=>x.id===id);if(i<0)return;
  todas[i]={id,apagada:true,em:Date.now()};guardar();subir([todas[i]]);
}
export const contas=()=>vivas();
export const _set=l=>{todas=l;carregado=true};   // so pros testes

/* ---------- exportar e importar ---------- */
export const exportar=()=>JSON.stringify({zenspy:'contas',v:1,contas:vivas().map(({em,...c})=>c)},null,1);
export function importar(txt){
  let j;try{j=JSON.parse(txt)}catch(e){return{erro:'Esse arquivo não é um .json do ZenSpy.'}}
  const lista=Array.isArray(j)?j:j&&Array.isArray(j.contas)?j.contas:null;
  if(!lista)return{erro:'Não achei contas nesse arquivo.'};
  let novas=0,recusadas=0;const mudou=[];
  for(const x of lista.slice(0,300)){
    if(!x||typeof x!=='object')continue;
    if(recusa(x)){recusadas++;continue}
    const o=limpar({...x,em:Date.now()}),i=todas.findIndex(c=>c.id===o.id);
    if(i>=0)todas[i]=o;else{todas.push(o);novas++}
    mudou.push(o);
  }
  guardar();subir(mudou);
  return{novas,atualizadas:mudou.length-novas,recusadas};
}

/* ---------- tela ---------- */
const din=(v,m)=>v==null?'–':`${v<0?'−':''}${MOEDAS[m]||m} ${usd(Math.abs(v))}`;
const hoje=()=>new Date().toISOString().slice(0,10);
const dias=d=>d?Math.max(0,Math.round((Date.now()-Date.parse(d+'T12:00:00'))/864e5)):null;
// a conta anotada que roda esse produto (o nome aparece no campo de produtos) e há quantos dias foi criada
export function contaDoProduto(n,lista=null){
  const t=String(n||'').toLowerCase().trim();if(!t)return null;
  const L=(lista||load(CHAVE,[])||[]).filter(c=>c&&!c.apagada&&c.criada&&c.ativa!==false&&String(c.produtos||'').toLowerCase().includes(t));
  if(!L.length)return null;
  const c=L.sort((a,b)=>a.criada<b.criada?1:-1)[0];   // a mais nova é a que pede mais cuidado
  return{apelido:String(c.apelido||''),idade:dias(c.criada)};
}
const dataBr=d=>d?d.slice(8,10)+'/'+d.slice(5,7)+'/'+d.slice(0,4):'';
let editando=null,verInativas=true;

function topoH(L){
  const T=totais(L),moedas=Object.keys(T);
  const at=L.filter(c=>riscos(c).length).length;
  const tot=moedas.length?moedas.map(m=>{const t=T[m];return`<div class="mctot">
    <span><b>${fmt(t.contas)}</b> ${t.contas===1?'ativa':'ativas'}${moedas.length>1?' em '+esc(m):''}</span>
    <span>Orçamento/dia <b>${din(t.orcDia,m)}</b></span>
    <span>Gasto <b>${din(t.gasto,m)}</b></span>
    <span>Comissão <b>${din(t.comissao,m)}</b></span>
    <span>Resultado <b class="${t.resultado<0?'neg':'pos'}">${din(t.resultado,m)}</b></span></div>`}).join(''):'<p class="mcvazio">Nenhuma conta ativa anotada.</p>';
  return`${tot}${at?`<p class="chk a">${fmt(at)} ${at===1?'conta pede':'contas pedem'} atenção. Elas aparecem primeiro.</p>`:L.length?'<p class="chk ok">Nenhuma conta com aviso anotado.</p>':''}`;
}

function cardH(c){
  const R=riscos(c),cpv=custoVenda(c),r=resultado(c),idade=dias(c.criada);
  const socorro=c.motivo||c.status==='suspensa'||c.status==='limitada'||c.avisoAberto||c.reprov;
  return`<article class="mcc${c.ativa?'':' off'}" data-mcid="${esc(c.id)}">
  <header><h4>${esc(c.apelido||'Sem apelido')}</h4>
  <span class="mcst ${c.status}">${STATUS[c.status]}${c.statusEm?' desde '+dataBr(c.statusEm):''}</span>
  <label class="mctog" title="Marca se você está rodando campanha nessa conta"><input type="checkbox" data-mcativa${c.ativa?' checked':''}${c.status==='encerrada'?' disabled':''}> ${c.ativa?'Ativa':'Inativa'}</label></header>
  <p class="mcid">${c.cid?'ID '+esc(c.cid):'Sem ID anotado'}${c.mcc?' · MCC '+esc(c.mcc):''}${c.pais?' · '+esc(NOMES[c.pais]||c.pais):''} · ${esc(c.moeda)}${idade!=null?` · criada há ${fmt(idade)} ${idade===1?'dia':'dias'}`:''}</p>
  ${listaProdutos(c).length?`<p class="mcprod">Rodando: ${listaProdutos(c).map(p=>`<b>${esc(p)}</b>`).join(', ')}</p>`:''}
  <div class="mcnum"><span>Orçamento/dia<b>${din(c.orcDia,c.moeda)}</b></span><span>Gasto<b>${din(c.gasto,c.moeda)}</b></span><span>Vendas<b>${c.vendas==null?'–':fmt(c.vendas)}</b></span><span>Comissão<b>${din(c.comissao,c.moeda)}</b></span><span>Custo por venda<b>${din(cpv,c.moeda)}</b></span><span>Resultado<b class="${r!=null&&r<0?'neg':'pos'}">${din(r,c.moeda)}</b></span></div>
  ${R.length?`<ul class="chkl">${R.map(([n,t])=>`<li class="${n}"><span class="chkt">${esc(t)}</span></li>`).join('')}</ul>`:''}
  ${c.motivo?`<p class="mcmot">Aviso do Google: <i>${esc(c.motivo)}</i></p>`:''}
  ${c.obs?`<p class="mcobs">${esc(c.obs)}</p>`:''}
  <p class="kcsv">${socorro?'<button type="button" class="btn sig" data-mcsoc><b>🛟 Abrir o Socorro</b></button> ':''}<button type="button" class="kbtn" data-mced>editar</button> <button type="button" class="kbtn" data-mcdel>apagar</button></p>
  </article>`;
}

function formH(c){
  const v=k=>esc(c[k]??'');
  const opt=(o,sel)=>Object.entries(o).map(([k,t])=>`<option value="${k}"${k===sel?' selected':''}>${esc(t)}</option>`).join('');
  const nomes=Object.keys(S.meta||{}).slice(0,1500);
  return`<form class="mcform" id="mcForm" novalidate>
  <h3>${c.id&&todas.some(x=>x.id===c.id)?'Editar conta':'Nova conta'}</h3>
  <p class="mcaviso">Não anota senha, e-mail de login, cartão, proxy nem nada de acesso. O ZenSpy recusa.</p>
  <div class="mcgrid">
   <label>Apelido<input name="apelido" maxlength="60" value="${v('apelido')}" placeholder="Ex.: Conta EUA 1" required></label>
   <label>ID do Google Ads<input name="cid" inputmode="numeric" maxlength="12" value="${v('cid')}" placeholder="123-456-7890"></label>
   <label>MCC (se tiver)<input name="mcc" inputmode="numeric" maxlength="12" value="${v('mcc')}" placeholder="123-456-7890"></label>
   <label>País<select name="pais"><option value="">–</option>${PAISES.map(p=>`<option value="${p}"${p===c.pais?' selected':''}>${esc(NOMES[p]||p)}</option>`).join('')}</select></label>
   <label>Moeda<select name="moeda">${opt(Object.fromEntries(Object.keys(MOEDAS).map(m=>[m,m])),c.moeda||'USD')}</select></label>
   <label>Criada em<input type="date" name="criada" value="${v('criada')}" max="${hoje()}"></label>
   <label>Status no Google<select name="status">${opt(STATUS,c.status||'ativa')}</select></label>
   <label>Desde<input type="date" name="statusEm" value="${v('statusEm')}" max="${hoje()}"></label>
   <label class="mcchk"><input type="checkbox" name="ativa"${c.ativa!==false?' checked':''}> Rodando campanha agora</label>
   <label class="mcl2">Motivo do aviso (cola o texto do Google)<textarea name="motivo" rows="2" maxlength="400" placeholder="Ex.: Ad disapproved: Unreliable claims">${v('motivo')}</textarea></label>
   <label class="mcchk"><input type="checkbox" name="avisoAberto"${c.avisoAberto?' checked':''}> Aviso de política em aberto</label>
   <label>Anúncios reprovados (últimos dias)<input type="number" min="0" step="1" name="reprov" value="${v('reprov')}"></label>
   <label class="mcl2">Produtos rodando (separa por vírgula)<input name="produtos" maxlength="200" list="mcProds" value="${v('produtos')}" placeholder="Ex.: Exemplo Nerve"></label>
   <label>Orçamento por dia<input type="number" min="0" step="0.01" name="orcDia" value="${v('orcDia')}"></label>
   <label>Gasto até hoje<input type="number" min="0" step="0.01" name="gasto" value="${v('gasto')}"></label>
   <label>Vendas<input type="number" min="0" step="1" name="vendas" value="${v('vendas')}"></label>
   <label>Comissão recebida<input type="number" min="0" step="0.01" name="comissao" value="${v('comissao')}"></label>
   <label class="mcl2">Observações<textarea name="obs" rows="2" maxlength="600">${v('obs')}</textarea></label>
  </div>
  <datalist id="mcProds">${nomes.map(n=>`<option value="${esc(n)}">`).join('')}</datalist>
  <p class="mcerro" id="mcErro" role="alert"></p>
  <p class="kcsv"><button type="submit" class="btn sig"><b>Salvar conta</b></button> <button type="button" class="kbtn" data-mccancela>cancelar</button></p>
  </form>`;
}

function desenhar(){
  const box=$('contasC');if(!box)return;
  const L=ordenar(contas()),vis=verInativas?L:L.filter(c=>c.ativa);
  box.innerHTML=`<div class="fr mc">
  <p class="frk">📒 Minhas contas</p>
  <h2 id="contasT">Tuas contas do <span class="grad">Google Ads</span></h2>
  <p class="frsub">Anota as contas que você já tem: o que roda em cada uma, quanto gastou e o que voltou. O ZenSpy mostra o que está em risco e abre o Socorro já com o aviso da conta. Os números são os que você anota: o ZenSpy não entra na tua conta do Google.</p>
  ${topoH(L)}
  ${editando?formH(editando):`<p class="kcsv"><button type="button" class="btn sig" id="mcNova"><b>+ Anotar uma conta</b></button>${L.some(c=>!c.ativa)?` <button type="button" class="kbtn" id="mcInat" aria-pressed="${!verInativas}">${verInativas?'esconder inativas':'mostrar inativas'}</button>`:''}</p>`}
  <div class="mclista">${vis.map(cardH).join('')||(L.length?'':'<p class="mcvazio">Nenhuma conta anotada ainda.</p>')}</div>
  <p class="mcpe">${esc(ondeFica())} Conta suspensa se resolve contestando, não abrindo outra: abrir conta nova pra contornar suspensão é evasão de sistemas pro Google.</p>
  <p class="kcsv"><button type="button" class="kbtn" id="mcExp"${L.length?'':' disabled'}>exportar (.json)</button> <label class="kbtn mcimp">importar<input type="file" id="mcImp" accept=".json,application/json" hidden></label></p>
  </div>`;
}

function lerForm(f){
  const o={...editando};
  for(const el of f.elements){if(!el.name)continue;o[el.name]=el.type==='checkbox'?el.checked:el.value}
  return o;
}

const NOME_CAMPO={apelido:'Apelido',motivo:'Motivo do aviso',produtos:'Produtos rodando',obs:'Observações',mcc:'MCC',cid:'ID do Google Ads'};
function salvarForm(f){
  const o=lerForm(f),erro=$('mcErro');
  if(!o.apelido.trim()){erro.textContent='Dá um apelido pra conta.';return}
  if(!idValido(o.cid)){erro.textContent='O ID do Google Ads tem 10 números (ex.: 123-456-7890).';return}
  if(!idValido(o.mcc)){erro.textContent='O MCC também tem 10 números.';return}
  const r=gravar(o);
  if(r){erro.textContent=`${NOME_CAMPO[r[0]]||r[0]}: parece ${r[1]}. O ZenSpy não guarda dado de acesso. Tira isso e salva de novo.`;f.elements[r[0]]&&f.elements[r[0]].focus();return}
  editando=null;desenhar();toast(S.demo?'Salvo só nesta demonstração.':'Conta salva.');
}

let ligado=false;
function ligar(){
  const d=$('contasD');
  d.addEventListener('click',e=>{
    const t=e.target;
    if(t.closest('[data-contasx]')){d.close?d.close():d.removeAttribute('open');return}
    if(t.closest('#mcNova')){editando={id:novoId(),moeda:'USD',status:'ativa',ativa:true};desenhar();d.querySelector('[name=apelido]')?.focus();return}
    if(t.closest('[data-mccancela]')){editando=null;desenhar();return}
    if(t.closest('#mcInat')){verInativas=!verInativas;desenhar();return}
    if(t.closest('#mcExp')){baixar();return}
    const card=t.closest('[data-mcid]');if(!card)return;
    const c=contas().find(x=>x.id===card.dataset.mcid);if(!c)return;
    if(t.closest('[data-mced]')){editando={...c};desenhar();d.querySelector('#mcForm')?.scrollIntoView?.({block:'start'});return}
    if(t.closest('[data-mcdel]')){if(confirm(`Apagar "${c.apelido||'conta'}" das tuas anotações? Isso não mexe na conta do Google.`)){apagar(c.id);desenhar()}return}
    if(t.closest('[data-mcsoc]')){abrirNoSocorro(c);return}
  });
  d.addEventListener('change',e=>{
    const t=e.target;
    if(t.matches('[data-mcativa]')){const card=t.closest('[data-mcid]'),c=contas().find(x=>x.id===card.dataset.mcid);if(c){gravar({...c,ativa:t.checked});desenhar()}return}
    if(t.id==='mcImp'){const a=t.files&&t.files[0];if(!a)return;
      if(a.size>1e6){toast('Esse arquivo passa de 1 MB.');return}
      const rd=new FileReader();rd.onload=()=>{const r=importar(String(rd.result||''));
        if(r.erro)toast(r.erro);else toast(`${fmt(r.novas)} ${r.novas===1?'conta nova':'contas novas'}, ${fmt(r.atualizadas)} ${r.atualizadas===1?'atualizada':'atualizadas'}${r.recusadas?`, ${fmt(r.recusadas)} recusada${r.recusadas===1?'':'s'} por ter dado de acesso`:''}.`);
        desenhar()};rd.readAsText(a)}
  });
  d.addEventListener('submit',e=>{if(e.target.id==='mcForm'){e.preventDefault();salvarForm(e.target)}});
}

function baixar(){
  const b=new Blob([exportar()],{type:'application/json'}),a=document.createElement('a');
  a.href=URL.createObjectURL(b);a.download=`zenspy-contas-${hoje()}.json`;document.body.appendChild(a);a.click();
  setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500);
}

// tipo pro Socorro: suspensa e conta; o resto e anuncio
export const tipoSocorro=c=>c.status==='suspensa'||/suspen|suspend/i.test(c.motivo||'')?'conta':'anuncio';
function abrirNoSocorro(c){
  const d=$('contasD');d.close?d.close():d.removeAttribute('open');
  import('./socorro.js?v=12').then(m=>m.abrirSocorro({texto:c.motivo||'',tipo:tipoSocorro(c),produto:listaProdutos(c)[0]||''}))
    .catch(e=>{console.error(e);toast('Não deu pra abrir o Socorro agora. Recarrega a página.')});
}

export async function abrirContas(){
  const d=$('contasD');if(!d)return;
  editando=null;
  if(!carregado||!S.demo)await carregar();
  desenhar();
  if(!ligado){ligar();ligado=true}
  d.showModal?d.showModal():d.setAttribute('open','');
}
