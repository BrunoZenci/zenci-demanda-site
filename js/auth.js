// Login por link no e-mail e porteiro da tela. O porteiro so decide o que MOSTRAR:
// quem barra os dados de verdade e o RLS do banco.
import {S} from './state.js';
import {$,emailValido} from './util.js';
import {config,clienteAtivo} from './api.js?v=14';

// volta pra pagina de venda (e tira o "abrindo o radar" que o tema-init.js pos pra quem tinha sessao salva)
const bloquear=()=>{document.body.classList.add('locked');document.documentElement.classList.remove('entrando','carregando')};
const gateMsg=t=>{$('loginMsg').textContent=t};
const MSG_DERRUBADO='Tua conta foi aberta em outro aparelho e este foi desconectado. Cada assinatura vale pra 2 aparelhos: pede um link novo aqui embaixo pra usar neste (o aparelho mais antigo sai).';
const MSG_ENVIADO=em=>`Foi! Se ${em} tem acesso, o link já tá na caixa de entrada (dá uma olhada no spam também). Vale só o último link que chegar.`;
const MSG_LINK_VENCIDO='Esse link de acesso já foi usado ou venceu: ele vale 1 hora e só o último que chegou funciona. Pede um novo aqui embaixo e toca no mais recente.';

// Link do e-mail vencido/usado volta com #error=...: sem isto a pessoa so via a tela de entrada de novo.
// Le antes do cliente do Supabase limpar o endereco.
const ERRO_LINK=(()=>{
  const h=new URLSearchParams(location.hash.slice(1)),q=new URLSearchParams(location.search);
  const cod=h.get('error_code')||q.get('error_code'),desc=h.get('error_description')||q.get('error_description')||h.get('error')||q.get('error');
  if(!cod&&!desc)return'';
  try{history.replaceState(null,'',location.pathname)}catch(e){}
  return cod==='otp_expired'||/expired|invalid|used/i.test(desc||'')?MSG_LINK_VENCIDO:'Não rolou entrar com esse link. Pede um novo aqui embaixo.';
})();
// Pagina de obrigado da Kiwify manda pra ?comprou=1: boas-vindas e o campo de e-mail pronto.
const COMPROU=(()=>{
  const q=new URLSearchParams(location.search);
  if(!q.has('comprou'))return false;
  q.delete('comprou');
  try{history.replaceState(history.state,'',location.pathname+(q.toString()?'?'+q:'')+location.hash)}catch(e){}
  return true;
})();
const MSG_COMPROU='Compra aprovada, bem-vindo ao ZenSpy! Põe no campo acima o mesmo e-mail da compra e toca no botão: o link de acesso chega na hora.';
let entrando=null;   // getSession e SIGNED_IN chegam juntos ao abrir o link: entra uma vez so
let preCarregar=null;   // busca dos dados do painel (api.js), disparada junto com as conferencias

function entrar(session,aoLiberar){
  if(!session){bloquear();return}
  if(!entrando)entrando=entrarDeVerdade(session,aoLiberar).finally(()=>{if(!S.email)entrando=null});
  return entrando;
}
async function entrarDeVerdade(session,aoLiberar){
  // Os dados ja vem vindo enquanto confere assinatura e aparelho (o banco so entrega pra quem passa nas duas);
  // a tela so mostra depois que as duas conferencias passam. Antes era uma coisa depois da outra.
  const dados=preCarregar?preCarregar():null;
  if(dados)dados.catch(()=>{});   // erro e tratado em quem usa (main.js); se a conta nao passar, ninguem usa
  // limite de aparelhos: o banco mantem esta sessao + a outra usada mais recentemente.
  // false = esta sessao ja foi derrubada por um login em outro aparelho.
  const[ativo,{data:ok,error}]=await Promise.all([clienteAtivo(session.user.email),S.sb.rpc('limitar_aparelhos')]);
  if(!ativo){
    bloquear();
    gateMsg(`Opa, ${session.user.email} ainda não tá liberado ou a assinatura venceu. Chama o suporte no WhatsApp (botão no canto) que a gente resolve.`);
    await S.sb.auth.signOut({scope:'local'});return;
  }
  if(!error&&ok===false){bloquear();await S.sb.auth.signOut({scope:'local'});gateMsg(MSG_DERRUBADO);return}
  S.email=session.user.email;$('who').textContent=S.email;
  document.body.classList.remove('locked');document.documentElement.classList.remove('entrando');
  aoLiberar(dados);
}

const espera=ms=>new Promise(r=>setTimeout(r,ms));
async function enviarLink(em){
  const{error}=await S.sb.auth.signInWithOtp({email:em,options:{
    emailRedirectTo:location.origin+location.pathname,
    // false = so entra quem a compra ja cadastrou (ver supabase/functions/kiwify-webhook)
    shouldCreateUser:config.criarUsuario!==false}});
  return{error,limite:!!error&&(error.status===429||/rate limit/i.test(error.message||'')),
    desconhecido:!!error&&/signups? not allowed|user not found|otp_disabled/i.test((error.message||'')+' '+(error.code||''))};
}
let pedindo=false;
async function pedirLink(e){
  e.preventDefault();if(pedindo)return;
  const em=$('email').value.trim().toLowerCase();
  if(!emailValido(em))return gateMsg('Esse e-mail não parece válido. Confere e tenta de novo.');
  pedindo=true;gateMsg('Mandando…');
  try{
    let r=await enviarLink(em);
    // acabou de comprar: o aviso da Kiwify pode levar alguns segundos pra liberar o e-mail. Tenta de novo por ~1 min.
    for(let i=0;COMPROU&&r.desconhecido&&i<7;i++){
      gateMsg('Liberando teu acesso: a compra acabou de ser aprovada, leva só alguns segundos…');
      await espera(9000);r=await enviarLink(em);
    }
    if(!r.error){gateMsg(MSG_ENVIADO(em));mostrarCodigo(em);return}
    // e-mail desconhecido recebe a mesma resposta: nao entrega quem e cliente
    gateMsg(r.limite?'Muita gente pedindo link agora. Espera uns minutinhos e tenta de novo. Se o link anterior chegou, ele ainda funciona.'
      :r.desconhecido?MSG_ENVIADO(em)+(COMPROU?' Não chegou em 2 minutos? Confere se é o mesmo e-mail da compra ou chama no WhatsApp.':'')
      :'Não rolou enviar o link. Confere o e-mail e tenta de novo.');
  }finally{pedindo=false}
}

// Codigo numerico do mesmo e-mail (o Supabase manda 8 digitos; aceita de 6 a 10): entra sem abrir link (bom no celular, no app de e-mail
// e quando o e-mail esta num aparelho e o ZenSpy em outro). So aparece se o e-mail mandar o codigo.
let emailDoCodigo='';
function mostrarCodigo(em){
  if(!config.codigoNoEmail)return;
  emailDoCodigo=em;$('codigoForm').hidden=false;$('codigoMsg').textContent='';
}
async function entrarComCodigo(e){
  e.preventDefault();const tok=$('codigo').value.replace(/\D/g,'');
  if(tok.length<6||tok.length>10)return void($('codigoMsg').textContent='Confere o código: são só os números que chegaram no e-mail.');
  $('codigoMsg').textContent='Conferindo…';
  const{error}=await S.sb.auth.verifyOtp({email:emailDoCodigo,token:tok,type:'email'});
  $('codigoMsg').textContent=error?'Código errado ou vencido. Confere o último e-mail ou pede um novo.':'';
}

export function iniciarAuth(aoLiberar,buscar){
  preCarregar=buscar||null;
  if(!S.sb){bloquear();gateMsg('Site ainda não configurado.');return}
  if(ERRO_LINK||COMPROU){gateMsg(ERRO_LINK||MSG_COMPROU);setTimeout(()=>{$('loginForm').scrollIntoView({behavior:'smooth',block:'center'});$('email').focus()},400)}
  $('codigoForm').addEventListener('submit',entrarComCodigo);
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
