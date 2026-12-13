// Campanha em um clique: sobe a campanha do kit no Google Ads do assinante, PAUSADA, pela API.
// Fica escondida ate ZENCI_CONFIG.adsApi = true (depois de publicar a funcao google-ads com os segredos).
// Na demonstracao aparece sempre, mas nada vai pro Google: mostra so o que seria criado.
// O kit.js deixa os dados prontos em S.kitCamp; aqui so olha o #dKit e poe o botao do lado do .csv.
import {S,ALVOS} from './state.js';
import {$,esc,fmt,nf,cname,toast,save} from './util.js';

const CFG=window.ZENCI_CONFIG||{};
const ligada=()=>S.demo||CFG.adsApi===true;
const CONTA_DEMO={id:'1234567890',nome:'Conta de teste (demonstração)',moeda:'USD',teste:true};
let contas=null,estado='';

export function ligarCampanha(){
  const kit=$('dKit');if(!kit)return;
  new MutationObserver(porBotao).observe(kit,{childList:true});
  // volta da tela de permissao do Google (a funcao manda pra zenspy.tech/#ads=ok)
  const h=location.hash.match(/^#ads=(\w+)$/);
  if(h){
    history.replaceState(null,'',location.pathname+location.search);
    const m={ok:'Conta do Google Ads conectada. Abre o kit de um produto e sobe a campanha.',cancelou:'Você cancelou a conexão com o Google Ads.',
      expirou:'A conexão demorou demais. Tenta de novo pelo kit.',erro:'Não deu pra conectar o Google Ads. Tenta de novo pelo kit.'}[h[1]];
    if(m)setTimeout(()=>toast(m),800);
  }
}

function porBotao(){
  if(!ligada()||!S.kitCamp||$('kAds'))return;
  const csv=$('kCsv');if(!csv)return;
  csv.insertAdjacentHTML('afterend',' <button type="button" class="kbtn kads" id="kAds">🚀 subir no Google Ads (pausada)</button>');
  $('kAds').onclick=abrir;
}

function dialogo(){
  if($('adsD'))return $('adsD');
  document.body.insertAdjacentHTML('beforeend',`<dialog class="guia adsdlg" id="adsD" aria-labelledby="adsT"><button class="x" type="button" data-adsx aria-label="Fechar">×</button>
  <h2 id="adsT">Subir no Google Ads</h2>
  <p class="adsnota">A campanha entra <b>pausada</b>: nada roda nem gasta antes de você ativar no Google Ads.</p>
  <div id="adsCon"></div>
  <div id="adsForm" hidden>
    <label>Conta<select id="adsConta"></select></label>
    <div class="adsduo"><label>País<select id="adsPais">${ALVOS.map(cc=>`<option value="${cc}">${esc(cname(cc))}</option>`).join('')}</select></label>
    <label>Orçamento por dia <small id="adsMoeda"></small><input id="adsOrc" type="number" min="1" max="1000" step="1" inputmode="decimal"></label></div>
    <fieldset class="adslance"><legend>Lance</legend>
      <label><input type="radio" name="adsL" value="cliques" checked> Maximizar cliques, com limite de CPC <input id="adsCpc" type="number" min="0.01" max="100" step="0.01" inputmode="decimal" aria-label="Limite de CPC"></label>
      <label><input type="radio" name="adsL" value="cpa"> CPA desejado, com meta de <input id="adsCpa" type="number" min="1" max="2000" step="1" inputmode="decimal" aria-label="Meta de CPA"></label>
      <small>Começa com Maximizar cliques enquanto a venda ainda não chega no Google. Troca pro CPA desejado quando chegar.</small>
    </fieldset>
    <label>URL da tua página de review<input id="adsUrl" type="url" inputmode="url" placeholder="https://teusite.com/review" autocomplete="off"></label>
    <div id="adsRes" class="adsres"></div>
    <p class="adsbt"><button type="button" class="kbtn" id="adsTestar">testar sem criar</button> <button type="button" class="kbtn pri" id="adsIr">subir pausada</button></p>
  </div>
  <div id="adsMsg" class="adsmsg" aria-live="polite"></div>
  </dialog>`);
  const d=$('adsD');
  d.querySelector('[data-adsx]').onclick=()=>d.close();
  d.addEventListener('click',e=>{if(e.target===d)d.close()});
  for(const id of['adsConta','adsPais','adsOrc','adsCpc','adsCpa','adsUrl'])$(id).addEventListener('input',resumir);
  d.querySelectorAll('[name=adsL]').forEach(r=>r.addEventListener('change',resumir));
  $('adsTestar').onclick=()=>enviar(true);
  $('adsIr').onclick=()=>enviar(false);
  return d;
}

const msg=(html,tipo='')=>{const m=$('adsMsg');m.className='adsmsg'+(tipo?' '+tipo:'');m.innerHTML=html};

async function chamar(corpo){
  const{data,error}=await S.sb.functions.invoke('google-ads',{body:corpo});
  if(!error)return data;
  let j={};try{j=await error.context.json()}catch(e){}
  throw Object.assign(new Error(j.erro||'Não deu pra falar com o servidor agora. Tenta de novo em alguns minutos.'),{reconectar:!!j.reconectar});
}

async function abrir(){
  const c=S.kitCamp;if(!c)return;
  const d=dialogo();
  $('adsPais').value=ALVOS.includes(c.pais)?c.pais:'US';
  $('adsOrc').value=String(Math.round(+S.orc||c.orc||10));
  $('adsCpc').value=c.cpc?(+c.cpc).toFixed(2):'';
  $('adsCpa').value=c.cpa?String(c.cpa):'';
  $('adsUrl').value=(($('kUrl')||{}).value||'').trim()||(S.kitUrl&&S.kitUrl[c.nome])||'';
  $('adsForm').hidden=true;$('adsCon').innerHTML='';msg('');
  if(!d.open)d.showModal();
  if(S.demo){contas=[CONTA_DEMO];return mostrarForm()}
  msg('Conferindo a conexão com o Google Ads…');
  try{
    const r=await chamar({acao:'status'});
    if(!r.conectado)return pedirConexao();
    contas=r.contas||[];
    if(!contas.length){msg('Teu login do Google não tem conta de anunciante ativa. Conta de administrador (MCC) não recebe campanha: entra com o login que acessa a conta do anunciante.','ruim');return pedirConexao(true)}
    msg('');mostrarForm();
  }catch(e){msg(esc(e.message),'ruim');if(e.reconectar)pedirConexao()}
}

function pedirConexao(trocar){
  $('adsCon').innerHTML=`<p>${trocar?'Pra usar outro login do Google:':'Pra subir direto, o ZenSpy precisa de permissão pra criar campanhas na tua conta do Google Ads. Você autoriza na tela do Google e pode tirar a permissão quando quiser.'}</p>
    <p class="adsbt"><button type="button" class="kbtn pri" id="adsConectar">${trocar?'conectar outra conta':'conectar minha conta do Google Ads'}</button></p>`;
  $('adsConectar').onclick=async()=>{
    msg('Abrindo o Google…');
    try{const r=await chamar({acao:'conectar'});if(r&&/^https:\/\/accounts\.google\.com\//.test(r.url))location.href=r.url;else msg('Não deu pra abrir o Google agora.','ruim')}
    catch(e){msg(esc(e.message),'ruim')}
  };
}

function mostrarForm(){
  const sel=$('adsConta');
  sel.innerHTML=contas.map(c=>`<option value="${esc(c.id)}">${esc(c.nome)} · ${esc(c.id.replace(/(\d{3})(\d{3})(\d{4})/,'$1-$2-$3'))}${c.teste?' · teste':''}</option>`).join('');
  $('adsForm').hidden=false;
  if(!S.demo)$('adsCon').innerHTML=`<p class="adsok">✓ Google Ads conectado. <button type="button" class="lnk" id="adsSair">desconectar</button></p>`;
  const sair=$('adsSair');
  if(sair)sair.onclick=async()=>{try{await chamar({acao:'desconectar'});toast('Google Ads desconectado.');$('adsD').close()}catch(e){msg(esc(e.message),'ruim')}};
  resumir();
}

function pedido(){
  const c=S.kitCamp,conta=contas.find(x=>x.id===$('adsConta').value)||contas[0]||{};
  const lance=($('adsD').querySelector('[name=adsL]:checked')||{}).value||'cliques';
  return{conta:conta.id,moeda:conta.moeda||'',nome:c.nome,pais:$('adsPais').value,kws:c.kws,negs:c.negs,titulos:c.titulos,descricoes:c.descricoes,
    url:$('adsUrl').value.trim(),orcamento:+$('adsOrc').value,lance,cpcMax:$('adsCpc').value?+$('adsCpc').value:undefined,cpa:$('adsCpa').value?+$('adsCpa').value:undefined};
}

// O que vai ser criado, igual ao que a funcao monta (montar.ts): conferir antes de mandar.
function resumir(){
  const p=pedido();estado='';
  const tit=p.titulos.filter(t=>t.length<=30).length,des=p.descricoes.filter(t=>t.length<=90).length;
  $('adsMoeda').textContent=p.moeda?`(${p.moeda})`:'';
  const avisoMoeda=p.moeda&&p.moeda!=='USD'?`<p class="adsav">⚠ Essa conta está em ${esc(p.moeda)}. Os valores do kit estão em dólar: confere o orçamento e o lance antes de subir.</p>`:'';
  $('adsRes').innerHTML=`${avisoMoeda}<p><b>Vai criar:</b></p><ul>
    <li>Campanha de pesquisa <b>pausada</b>, só na Pesquisa do Google, ${esc(cname(p.pais))} (quem está no país), em inglês</li>
    <li>Orçamento de ${esc(nf(p.orcamento||0,0))} ${esc(p.moeda||'')} por dia, ${p.lance==='cpa'?`CPA desejado com meta de ${esc(nf(p.cpa||0,0))}`:`Maximizar cliques${p.cpcMax?` com CPC até ${esc(nf(p.cpcMax))}`:''}`}</li>
    <li>${fmt(p.kws.length)} palavras em [exata] e "frase" (${fmt(p.kws.length*2)} no total) e ${fmt(p.negs.length)} negativas</li>
    <li>${p.url?`1 anúncio responsivo com ${tit} títulos e ${des} descrições, levando pra ${esc(p.url)}`:'<span class="ruim">Falta a URL da página de review: sem ela o Google não aceita o anúncio.</span>'}</li></ul>`;
}

function checarLocal(p){
  if(!p.conta)return'Escolhe a conta do Google Ads.';
  if(!/^https:\/\/[^\s/]+\.[^\s]+$/i.test(p.url))return'A URL da página de review precisa começar com https://.';
  if(!(p.orcamento>=1&&p.orcamento<=1000))return'O orçamento por dia precisa ficar entre 1 e 1.000.';
  if(p.lance==='cpa'&&!(p.cpa>=1))return'No CPA desejado, coloca a meta.';
  return'';
}

async function enviar(testar){
  if(estado==='indo')return;
  const p=pedido(),erro=checarLocal(p);
  if(erro)return msg(esc(erro),'ruim');
  S.kitUrl=S.kitUrl||{};S.kitUrl[p.nome]=p.url;save('zs_kiturl',S.kitUrl);
  if(S.demo){
    msg(testar?'Na demonstração nada vai pro Google. Com a conta conectada, o teste confere tudo no Google sem criar a campanha.'
      :'Na demonstração nada vai pro Google. Com a conta conectada, a campanha aparece pausada no teu Google Ads em alguns segundos.','ok');
    return;
  }
  estado='indo';$('adsIr').disabled=$('adsTestar').disabled=true;
  msg(testar?'Conferindo com o Google, sem criar nada…':'Subindo a campanha pausada…');
  try{
    const r=await chamar({acao:'subir',testar,...p});
    if(testar)msg('✓ O Google aceitou tudo. Pode subir.','ok');
    else{
      msg(`✓ Campanha criada <b>pausada</b>: “${esc(r.nome)}”. Abre o Google Ads, confere e ativa quando quiser. <a href="https://ads.google.com/" target="_blank" rel="noopener">abrir o Google Ads</a>`,'ok');
      toast('Campanha criada pausada no teu Google Ads.');
    }
  }catch(e){msg(esc(e.message),'ruim');if(e.reconectar)pedirConexao()}
  finally{estado='';$('adsIr').disabled=$('adsTestar').disabled=false}
}
