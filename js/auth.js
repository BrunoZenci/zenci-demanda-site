// Login por link no e-mail e porteiro da tela. O porteiro so decide o que MOSTRAR:
// quem barra os dados de verdade e o RLS do banco.
import {S} from './state.js';
import {$,emailValido} from './util.js';
import {config,clienteAtivo} from './api.js';

const bloquear=()=>document.body.classList.add('locked');
const gateMsg=t=>{$('loginMsg').textContent=t};
const MSG_DERRUBADO='Tua conta foi aberta em outro aparelho e este foi desconectado. Cada assinatura vale pra 2 aparelhos: pede um link novo aqui embaixo pra usar neste (o aparelho mais antigo sai).';
const MSG_ENVIADO=em=>`Foi! Se ${em} tem acesso, o link já tá na caixa de entrada (dá uma olhada no spam também).`;

async function entrar(session,aoLiberar){
  if(!session){bloquear();return}
  if(!(await clienteAtivo(session.user.email))){
    bloquear();
    gateMsg(`Opa, ${session.user.email} ainda não tá liberado ou a assinatura venceu. Chama o suporte no WhatsApp (botão no canto) que a gente resolve.`);
    await S.sb.auth.signOut({scope:'local'});return;
  }
  // limite de aparelhos: o banco mantem esta sessao + a outra usada mais recentemente.
  // false = esta sessao ja foi derrubada por um login em outro aparelho.
  const{data:ok,error}=await S.sb.rpc('limitar_aparelhos');
  if(!error&&ok===false){bloquear();await S.sb.auth.signOut({scope:'local'});gateMsg(MSG_DERRUBADO);return}
  S.email=session.user.email;$('who').textContent=S.email;
  document.body.classList.remove('locked');
  aoLiberar();
}

async function pedirLink(e){
  e.preventDefault();const em=$('email').value.trim().toLowerCase();
  if(!emailValido(em))return gateMsg('Esse e-mail não parece válido. Confere e tenta de novo.');
  gateMsg('Mandando…');
  const{error}=await S.sb.auth.signInWithOtp({email:em,options:{
    emailRedirectTo:location.origin+location.pathname,
    // false = so entra quem a compra ja cadastrou (ver supabase/functions/kiwify-webhook)
    shouldCreateUser:config.criarUsuario!==false}});
  if(!error)return gateMsg(MSG_ENVIADO(em));
  const limite=error.status===429||/rate limit/i.test(error.message||'');
  // e-mail desconhecido recebe a mesma resposta: nao entrega quem e cliente
  const desconhecido=/signups? not allowed|user not found/i.test(error.message||'');
  gateMsg(limite?'Muita gente pedindo link agora. Espera uns minutinhos e tenta de novo. Se o link anterior chegou, ele ainda funciona.'
    :desconhecido?MSG_ENVIADO(em):'Não rolou enviar o link. Confere o e-mail e tenta de novo.');
}

export function iniciarAuth(aoLiberar){
  if(!S.sb){bloquear();gateMsg('Site ainda não configurado.');return}
  S.sb.auth.getSession().then(({data})=>entrar(data.session,aoLiberar));
  S.sb.auth.onAuthStateChange((ev,session)=>{if(ev==='SIGNED_IN')entrar(session,aoLiberar)});
  $('loginForm').addEventListener('submit',pedirLink);
  // scope local: sair aqui nao desconecta o outro aparelho do cliente
  $('sair').addEventListener('click',async()=>{await S.sb.auth.signOut({scope:'local'});location.reload()});
  // Assinatura cancelada/vencida derruba a sessao quando a pessoa volta pra aba.
  document.addEventListener('visibilitychange',async()=>{
    if(document.visibilityState!=='visible'||!S.email)return;
    if(!(await clienteAtivo(S.email))){await S.sb.auth.signOut({scope:'local'});location.reload();return}
    const{data:ok,error}=await S.sb.rpc('sessao_valida');
    if(!error&&ok===false){bloquear();S.email='';await S.sb.auth.signOut({scope:'local'});gateMsg(MSG_DERRUBADO)}
  });
}
