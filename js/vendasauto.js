// Vendas voltam sozinhas pro Google Ads: a venda acontece na rede e o Google Ads não vê. Com a ponte de conversões
// o afiliado tinha que baixar o relatório, montar o arquivo e subir em Metas → Conversões → Uploads, toda semana.
// Aqui ele cria UMA vez um endereço secreto de postback e cola no painel da rede: a cada venda a rede avisa a função
// zenspy-gestor, que guarda só o clique, a hora e a comissão (supabase/gestor_vendas.sql). Rede sem postback
// (ClickBank): depois de ler o relatório na ponte, um toque manda as vendas. O Script v5 da conta (js/gestorauto.js)
// sobe tudo na ação "ZenSpy - Compra" (cria se faltar). Ligado com config vendasAuto.
import {S} from './state.js';
import {$,esc,fmt,load,save,toast} from './util.js';
import {pilotoLigado,NOME_CONV} from './gestorauto.js?v=12';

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
const ESTADOS={nova:'esperando o script',enviada:'com o script agora',subiu:'enviadas ao Google',falhou:'não subiram'};

export function caixaVendas(){
  return`<div class="kvend" id="kVd"><h4>⚡ Vendas voltam sozinhas pro Google Ads</h4>
   <p>Em vez de baixar relatório e subir arquivo toda semana: cria um endereço secreto e cola no painel da rede. A cada venda a rede avisa o ZenSpy, e o script da tua conta sobe a venda como conversão na ação <b>${esc(NOME_CONV)}</b> (ele cria a ação se faltar). O lance aprende com venda de verdade e o Piloto sabe qual palavra vende.</p>
   <div class="convg"><label>Tua rede<select id="kVdR">${Object.entries(REDES).map(([k,r])=>`<option value="${k}">${esc(r.nome)}</option>`).join('')}</select></label></div>
   <p class="kcsv"><button type="button" class="kbtn on" id="kVdP">🔗 Criar meu endereço de postback</button></p>
   <div id="kVdU" aria-live="polite"></div>
   <p class="cnote">Precisa do script do ZenSpy na conta com <b>SO_LER = false</b> (versão v5 ou mais nova). O ZenSpy guarda só o clique do anúncio, a hora e a comissão: nada do comprador. Reembolso não vira conversão. Rede sem postback, como a ClickBank: lê o relatório aqui embaixo e toca em <b>Mandar estas vendas pela conta</b>.</p>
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
  if(S.demo){return load('zs_venddemo',null)||{nova:0,enviada:0,subiu:3,falhou:0,end:true}}
  if(!S.sb||!S.email)return null;
  try{
    const desde=new Date(Date.now()-30*864e5).toISOString();
    const[{data:v,error:e1},{data:p}]=await Promise.all([S.sb.from('gestor_vendas').select('estado').gte('criado_em',desde).limit(5000),S.sb.from('gestor_postback').select('fim,usado_em').limit(1)]);
    if(e1)return null;
    const C={nova:0,enviada:0,subiu:0,falhou:0,end:!!(p&&p[0]),usado:p&&p[0]&&p[0].usado_em};
    for(const r of v||[])if(r.estado in C)C[r.estado]++;
    return C;
  }catch(e){return null}
}
export function contagemH(C){
  if(!C)return'';
  const t=Object.keys(ESTADOS).filter(k=>C[k]).map(k=>`${fmt(C[k])} ${ESTADOS[k]}`);
  const end=C.end?`<p class="ksest">🔗 Endereço de postback criado${C.usado?`; a rede chamou pela última vez em ${String(C.usado).slice(8,10)}/${String(C.usado).slice(5,7)}`:'; a rede ainda não chamou'}.</p>`:'';
  return end+(t.length?`<p class="ksest">Vendas dos últimos 30 dias: ${esc(t.join(' · '))}.</p>`:'');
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
export async function mandarArquivo(linhas,tz){
  const lim=Date.now()-89*864e5;
  const L=(linhas||[]).map(l=>({clique:l[0],hora:paraIso(l[2],tz),valor:l[3]===''?null:+l[3],moeda:l[4]||'USD'}))
    .filter(x=>x.hora&&Date.parse(x.hora)>lim&&Date.parse(x.hora)<Date.now()+864e5).slice(0,1000);
  if(!L.length){toast('Nenhuma venda dos últimos 90 dias pra mandar.');return{n:0}}
  if(S.demo){const d=load('zs_venddemo',null)||{nova:0,enviada:0,subiu:3,falhou:0,end:true};d.nova+=L.length;save('zs_venddemo',d);pintar();toast('Na demo nada vai pra conta. Com a tua conta, o script sobe na próxima execução.');return{n:L.length}}
  if(!S.sb||!S.email){toast('Entra com a tua conta do ZenSpy pra mandar as vendas.');return{n:0}}
  let n=0,rep=0;
  for(const x of L){
    const{error}=await S.sb.from('gestor_vendas').insert(x);
    if(!error)n++;else if(/duplicate|23505/i.test(String(error.code||'')+String(error.message||'')))rep++;
  }
  pintar();
  toast(n?`${fmt(n)} venda${n>1?'s':''} na fila. O script sobe na próxima execução (1x por dia).${rep?` ${fmt(rep)} já estava${rep>1?'m':''} lá.`:''}`:rep?'Essas vendas já estavam na fila.':'Não deu pra mandar agora. Tenta de novo daqui a pouco.');
  return{n,rep};
}
