// Campanha direto na conta em um toque: no kit, em vez de baixar o arquivo e importar no Google Ads Editor, o
// assinante confere o que vai subir, põe orçamento e lance na moeda da conta e aprova. O plano vai pra
// gestor_campanhas (supabase/gestor_campanhas.sql) e o Script v4 da conta dele (js/gestorauto.js) cria tudo de uma
// vez na próxima execução, sempre PAUSADA. O resultado volta pra cá. Sem o clique do assinante nada sobe, e nada
// roda antes de ele ativar no Google Ads. Ligado com config campanhaAuto (depois do SQL e da função nova).
import {S} from './state.js';
import {$,esc,fmt,load,save,toast} from './util.js';
import {pilotoLigado,scriptAds,chaveNova,VERSAO} from './gestorauto.js?v=32';

const cfg=()=>((typeof window!=='undefined'&&window.ZENCI_CONFIG)||{});
export const subirLigado=()=>!!(pilotoLigado()&&cfg().campanhaAuto);
const NOME_PAIS={US:'Estados Unidos',GB:'Reino Unido',CA:'Canadá',AU:'Austrália',NZ:'Nova Zelândia',IE:'Irlanda'};
const LINGUA={en:'inglês',es:'espanhol',pt:'português',de:'alemão',fr:'francês',it:'italiano',nl:'holandês',sv:'sueco',da:'dinamarquês',no:'norueguês'};
const ESTADO={aprovada:'⏳ Aprovada: o script cria na próxima execução (ele roda 1x por dia). Dá pra cancelar até lá.',
  enviada:'📤 O script recebeu e está criando.',criada:'✅ Criada pausada na tua conta',falhou:'⚠ Não criou',vencida:'⌛ Venceu sem sair em 3 dias. Aprova de novo se ainda quiser subir.'};
const versaoN=v=>{const m=/^v(\d+)/.exec(String(v||''));return m?+m[1]:0};
// o script da conta já cria campanha? (v4 ou mais novo, no modo que aplica)
export function scriptCria(env){return!!(env&&versaoN(env.corresp)>=4&&/aplica/.test(String(env.corresp||'')))}

export function caixaSubir(){
  return`<div class="ksub" id="kSub"><p class="kcsv"><button type="button" class="kbtn on" id="kSubB">🚀 Subir pausada direto na minha conta</button></p>
  <p class="cnote">Sem Editor e sem arquivo: o script do ZenSpy que está na tua conta cria a campanha inteira, pausada, na próxima execução.</p>
  <div class="ksconf" id="kSubC" hidden></div><div id="kSubE" aria-live="polite"></div></div>`;
}

// o que vai subir, em palavras (o assinante confere antes de aprovar)
export function resumoH(p){
  const kw=p.kws.length/2|0;
  return`<p><b>O ZenSpy vai criar na tua conta, pausada:</b> a campanha de pesquisa <b>${esc(p.nome)}</b> só pra ${esc(NOME_PAIS[p.pais]||p.pais)}, em ${esc(LINGUA[p.idioma]||'inglês')}, com ${fmt(kw)} ${kw===1?'palavra':'palavras'} em exata e frase, ${fmt(p.negs.length)} ${p.negs.length===1?'negativa':'negativas'}, 1 anúncio com ${p.tit.length} títulos e ${p.des.length} descrições${p.sl.length?`, ${p.sl.length} sitelinks`:''}${p.co.length?` e ${p.co.length} frases de destaque`:''}. O anúncio leva pra ${esc(p.url)}.</p>`;
}

// envio mais novo do script (versão e moeda da conta)
async function envDaConta(){
  if(S.demo)return{corresp:`${VERSAO}-aplica`,moeda:'USD',em:new Date().toISOString()};
  if(!S.sb||!S.email)return null;
  try{const{data,error}=await S.sb.from('gestor_dias').select('corresp,moeda,em').eq('rel','env').order('em',{ascending:false}).limit(1);return error?null:(data&&data[0])||null}catch(e){return null}
}
let ULT=null;
async function ultimaDo(n){
  if(S.demo){const d=load('zs_subdemo',{});return d[n]||null}
  if(!S.sb||!S.email)return null;
  try{const{data,error}=await S.sb.from('gestor_campanhas').select('id,produto,nome,estado,criado_em,aplicado_em,resposta').eq('produto',String(n).slice(0,120)).order('id',{ascending:false}).limit(1);return error?null:(data&&data[0])||null}catch(e){return null}
}
export function estadoH(A){
  if(!A||!ESTADO[A.estado])return'';
  const q=A.aplicado_em?` em ${String(A.aplicado_em).slice(8,10)}/${String(A.aplicado_em).slice(5,7)}`:'';
  const txt=A.estado==='criada'||A.estado==='falhou'?`${ESTADO[A.estado]}${q}${A.resposta?`: ${A.resposta}`:'.'}`:ESTADO[A.estado];
  const cancel=A.estado==='aprovada'?` <button type="button" class="kbtn" data-scanc="${esc(String(A.id))}">cancelar</button>`:'';
  return`<p class="ksest ${esc(A.estado)}">${esc(A.nome?`${A.nome}: `:'')}${esc(txt)}${cancel}</p>`;
}
const pintar=A=>{ULT=A;const e=$('kSubE');if(e)e.innerHTML=estadoH(A)};

// montar(): os mesmos dados do arquivo do Editor, menos orçamento, lance e moeda (vêm da caixa de confirmação)
// plano(args): planoCampanha do kit
export function ligarSubir(n,montar,plano){
  const box=$('kSub');if(!box)return;
  ultimaDo(n).then(pintar);
  let ENV=null;
  box.addEventListener('click',async e=>{
    if(e.target.closest('#kSubB')){
      const c=$('kSubC');if(!c)return;
      if(!c.hidden){c.hidden=true;return}
      if(!S.demo&&(!S.sb||!S.email)){toast('Entra com a tua conta do ZenSpy pra subir direto na conta.');return}
      ENV=await envDaConta();
      if(!ENV){c.innerHTML=`<p>Primeiro liga a tua conta do Google Ads: no painel, toca em <b>📡 Liga a tua conta</b> e cola o script do ZenSpy uma vez. Depois, a campanha sobe daqui em um toque.</p><p class="kcsv"><button type="button" class="kbtn on" data-sgera>🔑 Gerar e copiar o script</button></p>`;c.hidden=false;return}
      const a=montar(),moeda=/^[A-Z]{3}$/.test(ENV.moeda||'')?ENV.moeda:'USD',usd=moeda==='USD';
      const orc=usd?(+S.orc||10):'',cpc=usd&&+a.cpc>0?Math.round(+a.cpc*100)/100:'';
      const prev=plano({...a,orc:1e6,cpc:1e-2,moeda});
      if(prev.erro){c.innerHTML=`<p>${esc(prev.erro)}</p>`;c.hidden=false;return}
      c.innerHTML=`${resumoH(prev.plano)}
        <div class="ksgrid"><label class="kurl">Orçamento por dia (${esc(moeda)})<input id="kSubO" type="number" inputmode="decimal" min="1" step="0.01" value="${esc(String(orc))}"></label>
        <label class="kurl">Lance máximo por clique (${esc(moeda)})<input id="kSubL" type="number" inputmode="decimal" min="0.01" step="0.01" value="${esc(String(cpc))}"></label></div>
        ${usd?'':`<p class="cnote">A tua conta é em ${esc(moeda)}: põe orçamento e lance nessa moeda.</p>`}
        ${scriptCria(ENV)?'':`<p class="cnote">O script que está na tua conta ainda não cria campanha. Troca pelo novo: o botão abaixo gera e copia, aí no Google Ads abre <b>Scripts</b>, edita o do ZenSpy, apaga tudo, cola e salva.</p><p class="kcsv"><button type="button" class="kbtn" data-sgera>🔑 Gerar e copiar o script novo</button></p>`}
        <p class="cnote">Ela entra pausada: nada gasta antes de você ativar no Google Ads. Confere lá o lance, o orçamento e que o AI Max para Pesquisa ficou desligado. Dá pra cancelar até o script rodar.</p>
        <p class="kcsv"><button type="button" class="kbtn on" id="kSubOk">Confirmar e subir</button> <button type="button" class="kbtn" data-snao>agora não</button></p>`;
      c.hidden=false;return;
    }
    if(e.target.closest('[data-snao]')){const c=$('kSubC');if(c)c.hidden=true;return}
    if(e.target.closest('[data-sgera]')){gerar();return}
    const ok=e.target.closest('#kSubOk');if(ok){aprovar(n,ok,montar,plano,ENV);return}
    const ca=e.target.closest('[data-scanc]');if(ca){cancelar(n,ca);return}
  });
}

async function gerar(){
  const cp=async t=>{try{await navigator.clipboard.writeText(t);return true}catch(e){return false}};
  if(S.demo){await cp(scriptAds('',true));toast('Na demo, o script vem sem chave. Na tua conta, ele já vem com a tua chave.');return}
  const r=await chaveNova();if(r.erro){toast(r.erro);return}
  toast(await cp(scriptAds(r.chave,true))?'Script copiado, já com a tua chave. Agora cola no Google Ads.':'Não consegui copiar. Usa o botão 📡 Liga a tua conta no painel.');
}

async function aprovar(n,btn,montar,plano,ENV){
  const orc=+(($('kSubO')||{}).value||0),cpc=+(($('kSubL')||{}).value||0),moeda=ENV&&/^[A-Z]{3}$/.test(ENV.moeda||'')?ENV.moeda:'USD';
  const r=plano({...montar(),orc,cpc,moeda});
  if(r.erro){toast(r.erro);return}
  const linha={produto:String(n).slice(0,120),nome:r.plano.nome,plano:r.plano};
  btn.disabled=true;
  if(S.demo){const d=load('zs_subdemo',{});d[n]={id:Date.now(),nome:linha.nome,estado:'aprovada',criado_em:new Date().toISOString()};save('zs_subdemo',d);
    const c=$('kSubC');if(c)c.hidden=true;pintar(d[n]);toast('Na demo nada vai pra conta. Na tua, o script cria a campanha pausada na próxima execução.');return}
  try{const{data,error}=await S.sb.from('gestor_campanhas').insert(linha).select('id,produto,nome,estado,criado_em,aplicado_em,resposta').single();
    if(error||!data){toast('Não consegui aprovar agora. Tenta de novo daqui a pouco.');btn.disabled=false;return}
    const c=$('kSubC');if(c)c.hidden=true;pintar(data);
    toast(scriptCria(ENV)?'Aprovada. O script cria a campanha pausada na próxima execução.':'Aprovada. Troca o script na conta pelo novo pra ele criar.');
  }catch(e){toast('Não consegui aprovar agora. Tenta de novo daqui a pouco.');btn.disabled=false}
}
async function cancelar(n,btn){
  btn.disabled=true;
  if(S.demo){const d=load('zs_subdemo',{});delete d[n];save('zs_subdemo',d);pintar(null);toast('Cancelado.');return}
  try{const{data,error}=await S.sb.from('gestor_campanhas').delete().eq('id',+btn.dataset.scanc).eq('estado','aprovada').select('id');
    if(error){toast('Não consegui cancelar agora.');btn.disabled=false;return}
    if(!data||!data.length){toast('O script já pegou essa campanha: não dá mais pra cancelar.');ultimaDo(n).then(pintar);return}
    pintar(null);toast('Cancelado. Nada vai subir na conta.');
  }catch(e){toast('Não consegui cancelar agora.');btn.disabled=false}
}
export const ultimaSubida=()=>ULT;
