// Vendas voltam sozinhas pro Google Ads: a venda acontece na rede e o Google Ads não vê. Com a ponte de conversões
// o afiliado tinha que baixar o relatório, montar o arquivo e subir em Metas → Conversões → Uploads, toda semana.
// Aqui ele cria UMA vez um endereço secreto de postback e cola no painel da rede: a cada venda a rede avisa a função
// zenspy-gestor, que guarda só o clique, a hora e a comissão (supabase/gestor_vendas.sql). Rede sem postback
// (ClickBank): depois de ler o relatório na ponte, um toque manda as vendas. O Script v5 da conta (js/gestorauto.js)
// sobe tudo na ação "ZenSpy - Compra" (cria se faltar). Ligado com config vendasAuto.
import {S} from './state.js';
import {$,esc,fmt,load,save,toast} from './util.js';
import {pilotoLigado,NOME_CONV} from './gestorauto.js?v=23';

const cfg=()=>((typeof window!=='undefined'&&window.ZENCI_CONFIG)||{});
export const vendasLigado=()=>!!(pilotoLigado()&&cfg().vendasAuto);
const base=()=>`${String(cfg().url||'').replace(/\/+$/,'')}/functions/v1/zenspy-gestor/venda/`;
// redes com postback que o ZenSpy conferiu na ajuda delas (BuyGoods: Profile → Postback Pixels, buygoods.ticksy.com/article/19340)
export const REDES={
  buygoods:{nome:'BuyGoods',onde:'Profile → Postback Pixels',q:'clique={SUBID}&valor={COMMISSION_AMOUNT}&pedido={ORDERID}&tipo={CONV_TYPE}',campo:'subid',dominio:'buygoods.com'},
  outra:{nome:'Outra rede',onde:'a página de postback (ou S2S) do painel da rede',q:'clique={CAMPO_DO_CLIQUE}&valor={COMISSAO}&pedido={PEDIDO}',campo:'',dominio:''}
};
export function urlPostback(tok,rede='buygoods'){
  const R=REDES[rede]||REDES.outra;
  return`${base()}${/^zsv_[0-9a-f]{48}$/.test(String(tok))?tok:'zsv_TEU_ENDERECO'}?${R.q}`;
}
const ESTADOS={nova:'esperando o script',enviada:'com o script agora',subiu:'enviadas ao Google',falhou:'não subiram',reembolsada:['reembolsada antes de subir (não foi)','reembolsadas antes de subir (não foram)']};
const AJUSTES={retirada:['retirada do Google','retiradas do Google'],pedido:'esperando o script tirar',enviado:'com o script agora',falhou:'o script não conseguiu tirar'};
const DEMO={nova:0,enviada:0,subiu:3,falhou:0,reembolsada:1,aj:{retirada:1,pedido:0,enviado:0,falhou:0},end:true};

export function caixaVendas(){
  return`<div class="kvend" id="kVd"><h4>⚡ Vendas voltam sozinhas pro Google Ads</h4>
   <p>Em vez de baixar relatório e subir arquivo toda semana: cria um endereço secreto e cola no painel da rede. A cada venda a rede avisa o ZenSpy, e o script da tua conta sobe a venda como conversão na ação <b>${esc(NOME_CONV)}</b> (ele cria a ação se faltar). O lance aprende com venda de verdade e o Piloto sabe qual palavra vende.</p>
   <div class="convg"><label>Tua rede<select id="kVdR">${Object.entries(REDES).map(([k,r])=>`<option value="${k}">${esc(r.nome)}</option>`).join('')}</select></label></div>
   <p class="kcsv"><button type="button" class="kbtn on" id="kVdP">🔗 Criar meu endereço de postback</button></p>
   <div id="kVdU" aria-live="polite"></div>
   <p class="cnote">Precisa do script do ZenSpy na conta com <b>SO_LER = false</b> (versão v5 ou mais nova). O ZenSpy guarda só o clique do anúncio, a hora e a comissão: nada do comprador. Reembolso ou estorno que a rede avisar tira a venda do Google sozinho (script v14): a que ainda não subiu nem vai, a que já subiu o script retira. Rede sem postback, como a ClickBank: lê o relatório aqui embaixo e toca em <b>Mandar estas vendas pela conta</b>.</p>
   <div id="kVdE" aria-live="polite"></div></div>`;
}

// "2026-12-19 22:41:00" no fuso escolhido -> ISO em UTC
export function paraIso(t,tz){
  const m=/^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/.exec(String(t||''));if(!m)return null;
  const alvo=Date.UTC(+m[1],m[2]-1,+m[3],+m[4],+m[5],+m[6]);
  const parede=ms=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:tz||'UTC',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date(ms)).map(x=>[x.type,x.value]));return Date.UTC(+p.year,p.month-1,+p.day,+p.hour,+p.minute,+p.second)};
  let ms=alvo;for(let i=0;i<2;i++)ms+=alvo-parede(ms);
  return new Date(ms).toISOString();
}

async function contagem(){
  if(S.demo){const d=load('zs_venddemo',null)||DEMO;return{...DEMO,...d,aj:{...DEMO.aj,...(d.aj||{})}}}
  if(!S.sb||!S.email)return null;
  try{
    const desde=new Date(Date.now()-30*864e5).toISOString();
    const[{data:v,error:e1},{data:p}]=await Promise.all([S.sb.from('gestor_vendas').select('estado,ajuste').gte('criado_em',desde).limit(5000),S.sb.from('gestor_postback').select('fim,usado_em').limit(1)]);
    if(e1)return null;
    const C={nova:0,enviada:0,subiu:0,falhou:0,reembolsada:0,aj:{retirada:0,pedido:0,enviado:0,falhou:0},end:!!(p&&p[0]),usado:p&&p[0]&&p[0].usado_em};
    for(const r of v||[]){if(r.estado in ESTADOS)C[r.estado]++;if(r.ajuste&&r.ajuste in C.aj)C.aj[r.ajuste]++}
    return C;
  }catch(e){return null}
}
export function contagemH(C){
  if(!C)return'';
  const nm=(e,n)=>Array.isArray(e)?e[n>1?1:0]:e;
  const t=Object.keys(ESTADOS).filter(k=>C[k]).map(k=>`${fmt(C[k])} ${nm(ESTADOS[k],C[k])}`);
  const end=C.end?`<p class="ksest">🔗 Endereço de postback criado${C.usado?`; a rede chamou pela última vez em ${String(C.usado).slice(8,10)}/${String(C.usado).slice(5,7)}`:'; a rede ainda não chamou'}.</p>`:'';
  const A=C.aj||{},ta=Object.keys(AJUSTES).filter(k=>A[k]).map(k=>`${fmt(A[k])} ${nm(AJUSTES[k],A[k])}`);
  return end+(t.length?`<p class="ksest">Vendas dos últimos 30 dias: ${esc(t.join(' · '))}.</p>`:'')
    +(ta.length?`<p class="ksest">↩️ Reembolsos de vendas que já tinham subido: ${esc(ta.join(' · '))}.${A.falhou?' <button type="button" class="kbtn" data-vdaj>⬇ arquivo de ajuste pra subir na mão</button>':''}</p>`:'');
}
// vendas reembolsadas que o script não conseguiu tirar -> arquivo de ajuste do Google (hora em UTC, igual ao que o
// script subiu; support.google.com/google-ads/answer/7686280)
const utc=x=>new Date(x).toISOString().slice(0,19).replace('T',' ');
export function csvAjuste(rows){
  const L=(rows||[]).filter(r=>/^[A-Za-z0-9_-]{20,256}$/.test(String(r.clique||''))&&Number.isFinite(Date.parse(r.hora))).map(r=>{
    const t=Date.parse(r.hora),a=Math.max(Number.isFinite(Date.parse(r.reemb_em))?Date.parse(r.reemb_em):Date.now(),t+6e4);
    return[r.clique,NOME_CONV,utc(t),utc(Math.min(a,Date.now()-6e4)),'RETRACT','',''].join(',')});
  return L.length?'Parameters:TimeZone=UTC\nGoogle Click ID,Conversion Name,Conversion Time,Adjustment Time,Adjustment Type,Adjusted Value,Adjusted Value Currency\n'+L.join('\n')+'\n':'';
}
const pintar=async()=>{const e=$('kVdE');if(e)e.innerHTML=contagemH(await contagem())};

export function ligarVendas(aoTrocarRede){
  const box=$('kVd');if(!box)return;
  pintar();
  const R=$('kVdR');
  if(R)R.onchange=()=>{const r=REDES[R.value];if(aoTrocarRede&&r&&r.campo)aoTrocarRede(r.campo,r.dominio);const u=$('kVdU');if(u&&u.dataset.tok)u.innerHTML=enderecoH(u.dataset.tok,R.value)};
  const b=$('kVdP');
  if(b)b.onclick=async()=>{
    const u=$('kVdU');const rede=R?R.value:'buygoods';
    if(S.demo){u.dataset.tok='';u.innerHTML=enderecoH('',rede)+'<p class="cnote">Na demo o endereço é de exemplo. Com a tua conta, o ZenSpy gera o teu.</p>';return}
    if(!S.sb||!S.email){toast('Entra com a tua conta do ZenSpy pra criar o endereço.');return}
    const C=await contagem();
    if(C&&C.end&&!confirm('Você já tem um endereço. Criar outro troca o antigo: a rede só vai conseguir avisar pelo novo. Criar mesmo?'))return;
    b.disabled=true;
    try{const{data,error}=await S.sb.rpc('criar_postback');
      if(error||!data){toast('Não deu pra criar agora. Tenta de novo daqui a pouco.');return}
      u.dataset.tok=String(data);u.innerHTML=enderecoH(String(data),rede);pintar();
    }catch(e){toast('Não deu pra criar agora. Tenta de novo daqui a pouco.')}finally{b.disabled=false}
  };
  box.addEventListener('click',async e=>{
    if(e.target.closest('[data-vdaj]')){
      if(S.demo){toast('Na demo não tem venda de verdade. Com a tua conta, baixa as que o script não tirou.');return}
      if(!S.sb||!S.email)return;
      const{data}=await S.sb.from('gestor_vendas').select('clique,hora,reemb_em').eq('ajuste','falhou').limit(2000);
      const txt=csvAjuste(data);if(!txt){toast('Nada pra baixar agora.');return}
      const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([txt],{type:'text/csv;charset=utf-8'}));a.download='zenspy-ajustes-reembolso.csv';
      document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4e3);
      toast('Arquivo baixado. No Google Ads: Metas → Conversões → Uploads.');return;
    }
    const c=e.target.closest('[data-vdcp]');if(!c)return;
    const pre=$('kVdT');if(!pre)return;
    try{await navigator.clipboard.writeText(pre.textContent);toast('Endereço copiado. Cola no painel da rede.')}catch(x){toast('Não deu pra copiar. Seleciona e copia na mão.')}
  });
}
export function enderecoH(tok,rede){
  const R=REDES[rede]||REDES.outra;
  return`<pre class="convs" id="kVdT">${esc(urlPostback(tok,rede))}</pre>
   <p class="kcsv"><button type="button" class="kbtn" data-vdcp>copiar endereço</button></p>
   <p>Na ${esc(R.nome==='Outra rede'?'tua rede':R.nome)}: cola em <b>${esc(R.onde)}</b>.${rede==='outra'?' Troca o que está entre chaves pelo código da rede pro clique (o campo onde o script da presell põe o gclid), pra comissão e pro número do pedido.':''} Na presell, o script da ponte põe o gclid no campo <b>${esc(R.campo||'da rede')}</b> do link de afiliado.</p>
   ${tok?'<p class="cnote">Guarda esse endereço como senha: quem tiver ele consegue mandar venda pra tua conta. O ZenSpy não mostra ele de novo; se perder, cria outro (o antigo para de valer).</p>':''}`;
}

// vendas lidas do relatório na ponte -> gestor_vendas (só as dos últimos 89 dias, até 1000 por vez)
export async function mandarArquivo(linhas,tz,reemb=[]){
  const lim=Date.now()-89*864e5;
  const L=(linhas||[]).map(l=>({clique:l[0],hora:paraIso(l[2],tz),valor:l[3]===''?null:+l[3],moeda:l[4]||'USD'}))
    .filter(x=>x.hora&&Date.parse(x.hora)>lim&&Date.parse(x.hora)<Date.now()+864e5).slice(0,1000);
  const RB=(reemb||[]).map(x=>({clique:x.clique||'',pedido:String(x.pedido||'').slice(0,100),valor:x.valor,hora:paraIso(x.t,tz)}))
    .filter(x=>x.hora&&(x.clique||x.pedido)).slice(0,500);
  if(!L.length&&!RB.length){toast('Nenhuma venda dos últimos 90 dias pra mandar.');return{n:0}}
  if(S.demo){const d={...DEMO,...(load('zs_venddemo',null)||{})};d.nova+=L.length;d.aj={...DEMO.aj,...(d.aj||{})};d.aj.pedido+=RB.length;save('zs_venddemo',d);pintar();toast(`Na demo nada vai pra conta. Com a tua conta, o script sobe as vendas${RB.length?' e retira as reembolsadas':''} na próxima execução.`);return{n:L.length,reemb:RB.length}}
  if(!S.sb||!S.email){toast('Entra com a tua conta do ZenSpy pra mandar as vendas.');return{n:0}}
  let n=0,rep=0;
  for(const x of L){
    const{error}=await S.sb.from('gestor_vendas').insert(x);
    if(!error)n++;else if(/duplicate|23505/i.test(String(error.code||'')+String(error.message||'')))rep++;
  }
  let rb=null;
  if(RB.length){try{const{data,error}=await S.sb.rpc('marcar_reembolsos',{itens:RB});if(!error&&data)rb=data}catch(e){}}
  pintar();
  const tr=rb&&(rb.retirar||rb.fora)?` ${rb.retirar?`${fmt(rb.retirar)} reembolsada${rb.retirar>1?'s':''} sai${rb.retirar>1?'em':''} do Google na próxima execução.`:''}${rb.fora?` ${fmt(rb.fora)} reembolsada${rb.fora>1?'s':''} antes de subir não vai${rb.fora>1?'o':''}.`:''}`:'';
  toast((n?`${fmt(n)} venda${n>1?'s':''} na fila. O script sobe na próxima execução (1x por dia).${rep?` ${fmt(rep)} já estava${rep>1?'m':''} lá.`:''}`:rep?'Essas vendas já estavam na fila.':RB.length?(tr?'':'Os reembolsos não acharam venda que o ZenSpy mandou.'):'Não deu pra mandar agora. Tenta de novo daqui a pouco.')+tr);
  return{n,rep,reemb:rb?(rb.retirar||0)+(rb.fora||0):0};
}
