// Piloto automático do Google Ads, MODO SUGESTÃO.
// Lê direto da conta do assinante a campanha que o ZenSpy criou (função piloto-ads), passa pela mesma régua do
// Piloto do teste (meta de CPA = 60% da comissão; pausa com 3 metas gastas sem venda) e monta o plano do dia:
// negativas, palavras pra pausar, orçamento pra subir ou o teste pra fechar. Nada muda na conta sem a pessoa
// marcar a ação e clicar em aplicar; a função confere tudo de novo contra a conta antes de mandar pro Google.
// O que é só do ZenSpy: as negativas da comunidade. Quando 3 assinantes ou mais negativaram o mesmo termo no
// mesmo produto e país, ele já entra no plano de quem está começando (supabase/autopiloto.sql).
// Fica escondido até ZENCI_CONFIG.adsApi = true (o mesmo interruptor da Campanha em um clique). Na
// demonstração aparece com números inventados e nada vai pro Google.
// A parte que decide (planoDoDia) não mexe na tela: dá pra testar fora (node).
import {S} from './state.js';
import {$,esc,fmt,usd,cname,toast} from './util.js';
import {juntar,decidir,negativasDe,proximos} from './piloto.js?v=2';
import {CPA_PCT} from './plano.js?v=4';

const CFG=window.ZENCI_CONFIG||{};
const ligado=()=>S.demo||CFG.adsApi===true;
export const SOBE=0.2,NEG_MAX=20;

/* ---------- a decisão (sem tela) ---------- */
// kw: [{txt,tipo,cliques,custo,vendas,id,ativa}] e termo: [{txt,tipo,cliques,custo,vendas}], custo na moeda da conta;
// cot: quantas unidades da moeda valem 1 dólar (1 se a conta é em dólar); com: comissão por venda (US$);
// orc: orçamento por dia de agora e teto: o máximo que a pessoa aceita (moeda da conta);
// comunidade: [{termo,assinantes}] (já filtrado em 3+ pelo banco).
// -> {tot, decisao, acoes:[{chave,tipo,alvo,motivo,envio,marcada}], proximos}
export function planoDoDia({n,kw=[],termo=[],cot=1,com,orc=0,teto=0,comunidade=[]}){
  const us=v=>'US$ '+usd(v);
  const kws=kw.map(k=>({...k,custo:k.custo/cot}));
  const tot=kws.reduce((a,k)=>({custo:a.custo+k.custo,vendas:a.vendas+k.vendas,cliques:a.cliques+k.cliques}),{custo:0,vendas:0,cliques:0});
  const decisao=decidir(tot,com),acoes=[];
  // teste perdido: a única ação é fechar a campanha (e ir pro próximo parecido)
  if(decisao[0]==='p'){
    acoes.push({chave:'fechar',tipo:'fechar',alvo:'a campanha inteira',motivo:decisao[2],envio:{tipo:'fechar'},marcada:false});
    return{tot,decisao,acoes,proximos:n?proximos(n):[]};
  }
  for(const k of kws){
    if(!k.ativa)continue;
    const d=decidir(k,com);
    if(d[0]==='p')acoes.push({chave:'p|'+k.id,tipo:'pausar',alvo:k.txt+(k.tipo?` (${k.tipo})`:''),motivo:d[2],envio:{tipo:'pausar',id:k.id},marcada:true});
    else if(d[0]==='r')acoes.push({chave:'r|'+k.id,tipo:'revisar',alvo:k.txt+(k.tipo?` (${k.tipo})`:''),motivo:d[2],envio:null,marcada:false});
  }
  // negativas: os termos que gastaram sem vender e não são de comprador, depois os da comunidade
  const ativas=new Set(kws.filter(k=>k.ativa).map(k=>k.txt.toLowerCase()));
  const vistas=new Set();
  const neg=(t,motivo,marcada)=>{
    const x=String(t||'').toLowerCase().replace(/\s+/g,' ').trim();
    if(!x||vistas.has(x)||ativas.has(x)||vistas.size>=NEG_MAX)return;vistas.add(x);
    acoes.push({chave:'n|'+x,tipo:'negativa',alvo:`[${x}]`,motivo,envio:{tipo:'negativa',texto:x},marcada});
  };
  if(n)for(const t of negativasDe(juntar(termo,cot),n))neg(t.txt,`${t.por}: gastou ${us(t.custo)} sem venda`,true);
  for(const c of comunidade)neg(c.termo,`${fmt(c.assinantes)} assinantes já negativaram esse termo nesse produto`,true);
  // orçamento: só quando o produto todo está pra escalar, +20% no máximo e nunca acima do teto
  if(decisao[0]==='e'&&orc>0){
    if(!(teto>0))acoes.push({chave:'o',tipo:'orcamento',alvo:'orçamento por dia',motivo:'Dá pra subir o orçamento, mas põe antes o teto que você aceita gastar por dia.',envio:null,marcada:false});
    else{
      const novo=Math.floor(Math.min(orc*(1+SOBE),teto)*100)/100;
      if(novo>orc+0.009)acoes.push({chave:'o',tipo:'orcamento',alvo:`orçamento de ${fmt2(orc)} pra ${fmt2(novo)} por dia`,motivo:`${decisao[2]} Sobe no máximo 20% por vez e espera uns 3 dias antes do próximo.`,envio:{tipo:'orcamento',valor:novo},marcada:false});
    }
  }
  return{tot,decisao,acoes,proximos:[]};
}
const fmt2=v=>(Math.round(v*100)/100).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});

/* ---------- conversa com a função ---------- */
async function chamar(corpo){
  const{data,error}=await S.sb.functions.invoke('piloto-ads',{body:corpo});
  if(error){let j=null;try{j=await error.context.json()}catch(e){}throw new Error((j&&j.erro)||'Não deu pra falar com o piloto agora. Tenta de novo em alguns minutos.')}
  if(data&&data.erro)throw new Error(data.erro);
  return data;
}

/* ---------- demonstração ---------- */
function demo(n){
  const p=(n||'produto').toLowerCase().replace(/^exemplo\s+/,'');
  return{camp:{id:'777',nome:`ZenSpy · ${n} · US`,status:'ENABLED',orcamentoMicros:20e6,moeda:'USD'},pais:'US',
    kw:[{txt:`${p} review`,tipo:'Exact',cliques:64,custo:88,vendas:3,id:'1~1',ativa:true},
      {txt:p,tipo:'Phrase',cliques:120,custo:196,vendas:0,id:'1~2',ativa:true},
      {txt:`does ${p} work`,tipo:'Exact',cliques:45,custo:128,vendas:1,id:'1~3',ativa:true},
      {txt:`${p} price`,tipo:'Exact',cliques:38,custo:27,vendas:1,id:'1~4',ativa:true}],
    termo:[{txt:`${p} login`,tipo:'Phrase',cliques:14,custo:20,vendas:0},{txt:`${p} customer service phone number`,tipo:'Phrase',cliques:9,custo:12,vendas:0},
      {txt:'blood sugar home remedy',tipo:'Phrase',cliques:18,custo:25,vendas:0},{txt:`${p} review`,tipo:'Exact',cliques:60,custo:85,vendas:3}],
    comunidade:[{termo:`${p} amazon`,assinantes:6},{termo:`${p} walmart`,assinantes:4},{termo:`${p} side effects lawsuit`,assinantes:3}]};
}

/* ---------- tela ---------- */
const E={};   // estado por produto: {camps, sel, dias, lido, com, cot, teto, marcadas:Set, msg, partilhar}
const est=n=>E[n]||(E[n]={camps:null,sel:'',dias:14,lido:null,com:0,cot:0,teto:0,marcadas:null,msg:'',partilhar:false,feitas:new Set()});

function css(){
  if($('apcss'))return;
  const s=document.createElement('style');s.id='apcss';
  s.textContent='.ap .apg{display:flex;flex-wrap:wrap;gap:8px;align-items:flex-end;margin:8px 0}.ap .apg label{display:flex;flex-direction:column;font-size:12px;gap:2px}.ap .apg input,.ap .apg select{font:inherit;min-width:0}'
    +'.ap ul.apl{list-style:none;padding:0;margin:8px 0;display:grid;gap:6px}.ap .apl li{display:flex;gap:8px;align-items:flex-start;border:1px solid var(--line,#333);border-radius:10px;padding:6px 8px}'
    +'.ap .apl li.feita{opacity:.55}.ap .apl input{width:18px;height:18px;flex:none;accent-color:var(--teal);margin-top:2px}.ap .apl small{display:block;opacity:.75}.ap .apl .tg{font-size:11px;font-weight:600;opacity:.8;text-transform:uppercase;letter-spacing:.04em}'
    +'.ap .apmsg{min-height:1em}.ap .apdz{display:inline-block;padding:2px 8px;border-radius:999px;font-size:12px;font-weight:600;background:rgba(127,127,127,.15)}';
  document.head.appendChild(s);
}

const ROT={negativa:'negativa',pausar:'pausar palavra',revisar:'revisar à mão',orcamento:'orçamento',fechar:'fechar o teste'};

export function renderAutopiloto(n){
  const box=$('dAutopiloto');if(!box)return;
  if(!n||!ligado()){box.innerHTML='';return}
  css();
  const st=est(n),m=S.meta[n]||{};
  if(!st.com)st.com=Math.round(+m.payout||0);
  const camps=S.demo?[{id:'1',nome:`ZenSpy · ${n} · US`,pais:'US'}]:(st.camps||[]).filter(c=>String(c.produto||'').toLowerCase()===String(n).toLowerCase());
  if(!st.sel&&camps[0])st.sel=String(camps[0].id);
  const L=st.lido,moeda=L&&L.camp.moeda||'USD',cot=moeda==='USD'?1:st.cot;
  let plano=null;
  if(L&&st.com&&cot)plano=planoDoDia({n,kw:L.kw,termo:L.termo,cot,com:st.com,orc:L.camp.orcamentoMicros/1e6,teto:st.teto,comunidade:L.comunidade||[]});
  if(plano&&!st.marcadas)st.marcadas=new Set(plano.acoes.filter(a=>a.marcada&&a.envio).map(a=>a.chave));
  const marcadas=st.marcadas||new Set();
  const lista=plano?plano.acoes.map(a=>{
    const feita=st.feitas.has(a.chave);
    return`<li class="${feita?'feita':''}">${a.envio&&!feita?`<input type="checkbox" data-apk="${esc(a.chave)}" ${marcadas.has(a.chave)?'checked':''} aria-label="aplicar">`:'<span style="width:18px;flex:none">'+(feita?'✓':'·')+'</span>'}
      <span><span class="tg">${esc(ROT[a.tipo]||a.tipo)}</span> <b>${esc(a.alvo)}</b><small>${esc(a.motivo)}</small></span></li>`}).join(''):'';
  const nMarc=plano?plano.acoes.filter(a=>a.envio&&marcadas.has(a.chave)&&!st.feitas.has(a.chave)).length:0;
  const tot=plano&&plano.tot,lucro=tot?tot.vendas*st.com-tot.custo:0;
  box.innerHTML=`<div class="kbox pil ap"><h4>🤖 Piloto automático <span class="apdz">modo sugestão</span></h4>
   <p>Lê direto da tua conta a campanha que o ZenSpy criou, passa pela régua do Piloto do teste e monta o plano do dia. Nada muda na conta antes de você marcar e clicar em aplicar.</p>
   ${camps.length?`<div class="apg"><label>Campanha<select id="apCamp">${camps.map(c=>`<option value="${esc(c.id)}" ${String(c.id)===st.sel?'selected':''}>${esc(c.nome)} · ${esc(cname(c.pais))}</option>`).join('')}</select></label>
     <label>Período<select id="apDias">${[7,14,30].map(d=>`<option value="${d}" ${d===st.dias?'selected':''}>${d} dias</option>`).join('')}</select></label>
     <button type="button" class="kbtn" id="apLer">📥 ler da conta</button></div>`
   :st.camps?'<p class="cnote">Nenhuma campanha desse produto criada pelo ZenSpy na tua conta. Sobe uma pelo kit ("🚀 subir no Google Ads") e volta aqui.</p>'
   :'<p class="kcsv"><button type="button" class="kbtn" id="apCamps">🔌 ver minhas campanhas do ZenSpy</button></p>'}
   ${L?`<div class="apg"><label>Comissão (US$)<input id="apCom" type="number" min="0" step="1" inputmode="decimal" value="${st.com||''}"></label>
     ${moeda!=='USD'?`<label>Cotação (${esc(moeda)} por US$)<input id="apCot" type="number" min="0" step="0.01" inputmode="decimal" value="${st.cot||''}"></label>`:''}
     <label>Teto do orçamento por dia (${esc(moeda)})<input id="apTeto" type="number" min="0" step="1" inputmode="decimal" value="${st.teto||''}"></label></div>`:''}
   ${L&&!st.com?'<p>Põe a comissão por venda pra ver o plano.</p>':''}${L&&st.com&&!cot?`<p>A conta está em ${esc(moeda)}: põe a cotação pra comparar com a comissão.</p>`:''}
   ${plano?`<div class="pres"><div><b>US$ ${usd(tot.custo)}</b><span>gasto em ${st.dias} dias</span></div><div><b>${fmt(tot.vendas)}</b><span>vendas no Google</span></div><div><b>${lucro>=0?'':'−'}US$ ${usd(Math.abs(lucro))}</b><span>${lucro>=0?'lucro':'prejuízo'} com a comissão</span></div><div><b>US$ ${usd(st.com*CPA_PCT)}</b><span>meta de CPA</span></div></div>
     <p><span class="dz ${plano.decisao[0]}">${esc(plano.decisao[1])} o produto</span> ${esc(plano.decisao[2])}</p>
     ${plano.acoes.length?`<ul class="apl">${lista}</ul>`:'<p>Nada pra mudar hoje: as palavras estão dentro da régua e nenhum termo de pesquisa tem cara de negativa.</p>'}
     ${plano.acoes.some(a=>a.tipo==='negativa')?`<label class="cacc"><input type="checkbox" id="apPart" ${st.partilhar?'checked':''}> <span>Compartilhar as negativas que eu aplicar com a comunidade, sem o meu nome nem a minha conta. Elas só aparecem pros outros quando 3 assinantes ou mais negativaram o mesmo termo.</span></label>`:''}
     ${nMarc?`<p class="kcsv"><button type="button" class="kbtn" id="apTestar">testar sem mudar</button> <button type="button" class="kbtn pri" id="apIr">✅ aplicar ${nMarc} ${nMarc===1?'ação':'ações'} na conta</button></p>`:''}
     ${plano.proximos.length?`<p><b>Próximo pra testar</b></p><ul class="pnext">${plano.proximos.map(({x,v})=>`<li><button type="button" data-p="${esc(x)}"><span class="an"><b>${esc(x)}</b><small>${esc(S.meta[x]?.plataforma||'')}</small></span><span class="stk ${v[0]}">${esc(v[1])}</span></button></li>`).join('')}</ul>`:''}`:''}
   <p class="apmsg" id="apMsg" aria-live="polite">${esc(st.msg)}</p>
   <p class="cnote">Por enquanto o piloto só sugere. Depois dá pra ligar cada tipo de ação pra rodar sozinho todo dia, só se você ativar, com o orçamento subindo no máximo 20% por vez e nunca acima do teto.</p></div>`;
}

async function campanhas(n){
  const st=est(n);
  try{st.msg='Buscando as campanhas…';renderAutopiloto(n);const d=await chamar({acao:'campanhas'});st.camps=d.campanhas||[];st.msg=''}
  catch(e){st.msg=e.message}
  renderAutopiloto(n);
}

async function ler(n){
  const st=est(n);st.msg='Lendo a conta…';st.marcadas=null;st.feitas=new Set();renderAutopiloto(n);
  try{
    if(S.demo){await new Promise(r=>setTimeout(r,400));st.lido=demo(n);st.msg='Demonstração: números inventados, nada foi lido de conta nenhuma.';}
    else{
      const d=await chamar({acao:'ler',campanha:st.sel,dias:st.dias});
      let comunidade=[];
      const m=S.meta[n]||{};
      if(m.id!=null&&d.pais){const r=await S.sb.rpc('negativas_da_comunidade',{p_produto:+m.id,p_pais:d.pais});if(!r.error)comunidade=r.data||[]}
      st.lido={...d,comunidade};st.msg='';
    }
  }catch(e){st.msg=e.message}
  renderAutopiloto(n);
}

async function aplicar(n,testar){
  const st=est(n),L=st.lido;if(!L)return;
  const cot=L.camp.moeda==='USD'?1:st.cot;
  const plano=planoDoDia({n,kw:L.kw,termo:L.termo,cot,com:st.com,orc:L.camp.orcamentoMicros/1e6,teto:st.teto,comunidade:L.comunidade||[]});
  const escolhidas=plano.acoes.filter(a=>a.envio&&st.marcadas&&st.marcadas.has(a.chave)&&!st.feitas.has(a.chave));
  if(!escolhidas.length)return;
  if(!testar&&!confirm(`Aplicar ${escolhidas.length} ${escolhidas.length===1?'ação':'ações'} na campanha "${L.camp.nome}"?\n\n${escolhidas.map(a=>`• ${ROT[a.tipo]}: ${a.alvo}`).join('\n')}`))return;
  st.msg=testar?'Conferindo com o Google…':'Aplicando…';renderAutopiloto(n);
  try{
    if(S.demo){await new Promise(r=>setTimeout(r,400));st.msg=testar?'Demonstração: o Google aceitaria essas ações.':'Demonstração: nada foi enviado pro Google.'}
    else{
      const d=await chamar({acao:'aplicar',campanha:st.sel,acoes:escolhidas.map(a=>a.envio),teto:st.teto,testar});
      if(testar)st.msg=`O Google aceita as ${d.feitas} ações. Nada mudou na conta.`;
      else{
        escolhidas.forEach(a=>st.feitas.add(a.chave));
        st.msg=`Pronto: ${d.feitas} ${d.feitas===1?'ação aplicada':'ações aplicadas'} na conta.`;
        const negs=escolhidas.filter(a=>a.tipo==='negativa').map(a=>a.envio.texto),m=S.meta[n]||{};
        if(st.partilhar&&negs.length&&m.id!=null&&L.pais){const r=await S.sb.rpc('compartilhar_negativas',{p_produto:+m.id,p_pais:L.pais,p_termos:negs.slice(0,30)});if(!r.error)st.msg+=' Negativas compartilhadas sem o teu nome.'}
      }
    }
  }catch(e){st.msg=e.message}
  renderAutopiloto(n);
}

let ligou=false;
export function ligarAutopiloto(){
  const box=$('dAutopiloto'),pil=$('dPiloto');if(!box||!pil||ligou)return;ligou=true;
  // o dossiê limpa e redesenha o #dPiloto ao abrir um produto: redesenha junto
  new MutationObserver(()=>renderAutopiloto(pil.innerHTML?S.aberto:null)).observe(pil,{childList:true});
  box.addEventListener('click',e=>{
    const n=S.aberto;if(!n)return;
    if(e.target.closest('#apCamps')){campanhas(n);return}
    if(e.target.closest('#apLer')){ler(n);return}
    if(e.target.closest('#apTestar')){aplicar(n,true);return}
    if(e.target.closest('#apIr')){aplicar(n,false);return}
  });
  box.addEventListener('change',e=>{
    const n=S.aberto;if(!n)return;const st=est(n),t=e.target,v=parseFloat(String(t.value||'').replace(',','.'));
    if(t.id==='apCamp'){st.sel=t.value;st.lido=null;st.marcadas=null}
    else if(t.id==='apDias')st.dias=+t.value||14;
    else if(t.id==='apCom'){st.com=v>0?v:0;st.marcadas=null}
    else if(t.id==='apCot'){st.cot=v>0?v:0;st.marcadas=null}
    else if(t.id==='apTeto')st.teto=v>0?v:0;
    else if(t.id==='apPart')st.partilhar=t.checked;
    else if(t.dataset.apk){if(!st.marcadas)st.marcadas=new Set();t.checked?st.marcadas.add(t.dataset.apk):st.marcadas.delete(t.dataset.apk)}
    else return;
    renderAutopiloto(n);
  });
}
