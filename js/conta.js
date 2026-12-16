// Conta do cliente (tabela preferencias, v16): a régua do veredito vai junto pra outro aparelho e pro resumo por
// e-mail (o robô monta o selo com a mesma régua), e o botão de ligar/desligar o resumo depois de cada coleta.
// Sem a tabela, tudo segue só neste navegador, como antes.
import {S} from './state.js';
import {$,load,save,toast} from './util.js';
import {config} from './api.js?v=10';

let naConta=false,resumo=true,ultimo=null,t=null,aoMudar=()=>{};
const regua=()=>({th:{g:S.th.g,y:S.th.y,n:S.th.n,m:S.th.m},noise:[...S.noise].sort()});
const gravar=campos=>Promise.resolve(S.sb.from('preferencias').upsert({...campos,em:new Date().toISOString()},{onConflict:'email'}))
  .then(r=>!(r&&r.error),()=>false);

// mudou: chamado quando a régua da conta (mudada em outro aparelho) passa a valer aqui
export async function sincronizarConta(mudou){
  aoMudar=mudou||aoMudar;
  if(!S.sb||S.demo)return;
  let data,error;
  try{({data,error}=await S.sb.from('preferencias').select('resumo_email,regua,em').limit(1))}catch(e){return}
  if(error)return;
  naConta=true;
  const r=(data||[])[0],tl=+load('zs_regua_em',0),tr=r?(Date.parse(r.em)||0):0;
  if(r)resumo=r.resumo_email!==false;
  if(r&&r.regua&&tr>tl&&JSON.stringify(r.regua)!==JSON.stringify(regua())){
    const g=r.regua;S.th={...S.th,...(g.th||{})};if(Array.isArray(g.noise))S.noise=new Set(g.noise);
    save('zs_regua_em',tr);ultimo=JSON.stringify(regua());aoMudar();
  }else{
    ultimo=JSON.stringify(regua());
    if(!r||JSON.stringify(r.regua||null)!==ultimo)gravar({regua:regua()});   // primeira vez ou régua daqui mais nova
  }
  // "Desligar o resumo por e-mail" (link do próprio e-mail)
  const sp=new URLSearchParams(location.search);
  if(sp.get('resumo')==='off'){
    sp.delete('resumo');
    try{history.replaceState(history.state,'',location.pathname+(sp.toString()?'?'+sp:'')+location.hash)}catch(e){}
    if(resumo&&await gravar({resumo_email:false}))resumo=false;
    toast(resumo?'Não deu pra desligar agora. Tenta de novo no botão 📧 Resumo por e-mail, em cima da lista.':'Resumo por e-mail desligado. Pra religar, toca em 📧 Resumo por e-mail, em cima da lista.');
  }
  renderResumo();
}
// a cada desenho da tela (main.js): régua mudada aqui vai pra conta (com folga pra quem está digitando)
export function reguaMudou(){
  if(!naConta)return;
  const j=JSON.stringify(regua());if(j===ultimo)return;
  ultimo=j;save('zs_regua_em',Date.now());clearTimeout(t);t=setTimeout(()=>gravar({regua:regua()}),1500);
}
function renderResumo(){
  const nota=$('reguaNota');if(nota&&naConta)nota.textContent=config.resumoEmail?'Vale só pra você: fica na tua conta e vale também no resumo por e-mail.':'Vale só pra você: fica na tua conta, em qualquer aparelho.';
  const b=$('resumoBtn');if(!b)return;
  b.hidden=!(naConta&&config.resumoEmail);
  b.setAttribute('aria-pressed',String(resumo));
}
export function ligarResumo(){
  const b=$('resumoBtn');if(!b)return;
  b.addEventListener('click',async()=>{
    resumo=!resumo;renderResumo();
    if(!await gravar({resumo_email:resumo})){resumo=!resumo;renderResumo();toast('Não deu pra salvar agora. Tenta de novo.');return}
    toast(resumo?'📧 Resumo ligado: depois de cada coleta chega no teu e-mail o que entrou nas tuas buscas salvas e o que mudou na tua lista.':'Resumo por e-mail desligado.');
  });
}
