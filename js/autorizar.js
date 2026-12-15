// Tela de login do ZenSpy pros apps de IA (Authorization Path do OAuth Server do Supabase = /autorizar.html).
// O app de IA manda o assinante pra ca com ?authorization_id=...; ele entra com o e-mail (codigo ou link),
// ve qual app pediu e pra onde volta, e permite ou nega. Quem nao tem assinatura ativa nao consegue permitir.
import {$,emailValido} from './util.js';
import {idOk,destinoSeguro,hostDe,escoposPt,detalhes,decidir} from './loginia.js?v=1';

// O Supabase junta Site URL (com barra no fim) e o caminho, e o endereco chega como //autorizar.html: arruma a barra.
if(String(location.pathname||'').startsWith('//'))history.replaceState(null,'',location.pathname.replace(/^\/+/,'/')+location.search+location.hash);
const CFG=window.ZENCI_CONFIG||{};
const sb=(window.supabase&&CFG.url&&CFG.anonKey)?window.supabase.createClient(CFG.url,CFG.anonKey):null;
const ID=new URLSearchParams(location.search).get('authorization_id')||'';
const msg=t=>{$('pMsg').textContent=t};
function tela(q){for(const[id,k]of[['pCarrega','carrega'],['pEntra','entra'],['pPede','pede'],['pFim','fim']])$(id).hidden=k!==q}
function fim(titulo,texto){tela('fim');$('fimT').textContent=titulo;$('fimTx').textContent=texto}
const likeLiteral=s=>s.replace(/[\\%_*]/g,c=>'\\'+c);
function vai(u){if(!destinoSeguro(u))return fim('Endereço de volta estranho','O app mandou um endereço de volta que não parece seguro. Por segurança o ZenSpy parou aqui.');location.assign(u)}

let emailCod='',pedindo=false;
async function pedeCodigo(e){e.preventDefault();if(pedindo)return;
  const em=$('aEmail').value.trim().toLowerCase();if(!emailValido(em))return msg('Esse e-mail não parece válido. Confere e tenta de novo.');
  pedindo=true;msg('Mandando…');
  try{const{error}=await sb.auth.signInWithOtp({email:em,options:{emailRedirectTo:location.href,shouldCreateUser:false}});
    const limite=!!error&&(error.status===429||/rate limit/i.test(error.message||'')),desconhecido=!!error&&/signups? not allowed|user not found|otp_disabled/i.test((error.message||'')+' '+(error.code||''));
    if(limite)return msg('Muita gente pedindo agora. Espera uns minutinhos e tenta de novo. Se um e-mail anterior chegou, o código dele ainda vale.');
    if(error&&!desconhecido)return msg('Não rolou enviar. Confere o e-mail e tenta de novo.');
    emailCod=em;$('fCodigo').hidden=false;$('aCodigo').focus();
    msg(`Se ${em} é assinante, chegou um e-mail com um código. Digite aqui (olha o spam também).`)}
  finally{pedindo=false}}
async function entraComCodigo(e){e.preventDefault();const tok=$('aCodigo').value.replace(/\D/g,'');
  if(tok.length<6||tok.length>10)return msg('Confere o código: são só os números que chegaram no e-mail.');
  msg('Conferindo…');const{error}=await sb.auth.verifyOtp({email:emailCod,token:tok,type:'email'});
  if(error)msg('Código errado ou vencido. Confere o último e-mail ou peça um novo.')}

let entrando=null;
function entra(s){if(!entrando)entrando=entraDeVerdade(s).finally(()=>{entrando=null});return entrando}
async function entraDeVerdade(s){
  tela('carrega');
  const email=String(s.user.email||'');
  const[{data:cs,error:e1},{data:okAp,error:e2}]=await Promise.all([
    sb.from('clientes').select('ativo,expira_em').ilike('email',likeLiteral(email)).limit(1),
    sb.rpc('limitar_aparelhos')]);
  if(!e2&&okAp===false){await sb.auth.signOut({scope:'local'});tela('entra');return msg('Tua conta foi aberta em outro aparelho e este saiu. Pede um código novo pra continuar.')}
  const c=cs&&cs[0];
  if(e1||!c||c.ativo!==true||(c.expira_em&&new Date(c.expira_em)<=new Date()))
    return fim('Assinatura sem acesso',`${email} não tem assinatura ativa do ZenSpy agora. Sem assinatura o app de IA não consegue ver o radar. Chama o suporte no WhatsApp se achar que é engano.`);
  const{data:d,error}=await detalhes(sb,ID);
  if(error)return fim('Pedido vencido',error.status===404||error.status===400?'Esse pedido de login venceu ou já foi usado. Volta no app de IA e conecta o ZenSpy de novo.':'Não deu pra abrir o pedido agora. Volta no app de IA e tenta conectar de novo daqui a pouco.');
  if(d&&d.redirect_url&&!d.authorization_id)return vai(d.redirect_url);   // ja tinha permitido antes
  tela('pede');
  $('aApp').textContent=(d.client&&d.client.name)||'Um app';
  $('aVolta').textContent=hostDe(d.redirect_uri)||'endereço desconhecido';
  $('aQuem').textContent=email;
  const esc=escoposPt(d.scope);$('aEscopo').textContent=esc.length?' Ele também pede pra '+esc.join(', ')+'.':'';
}
async function decide(ok){
  for(const b of document.querySelectorAll('[data-dec]'))b.disabled=true;
  const{data,error}=await decidir(sb,ID,ok);
  if(error||!data||!data.redirect_url){for(const b of document.querySelectorAll('[data-dec]'))b.disabled=false;return void($('pedeMsg').textContent='Não deu pra concluir agora. Tenta de novo ou volta no app e conecta de novo.')}
  if(!ok)fim('Acesso negado','Pronto, o app não vai ver o ZenSpy. Pode fechar esta aba.');
  vai(data.redirect_url);
}

if(!sb)fim('Site sem configuração','Tenta de novo mais tarde.');
else if(!idOk(ID))fim('Link incompleto','Esse endereço só funciona aberto pelo app de IA. Volta no Claude ou no ChatGPT e conecta o ZenSpy de novo.');
else{
  $('fEntra').addEventListener('submit',pedeCodigo);$('fCodigo').addEventListener('submit',entraComCodigo);
  $('permitir').addEventListener('click',()=>decide(true));$('negar').addEventListener('click',()=>decide(false));
  $('outra').addEventListener('click',async()=>{await sb.auth.signOut({scope:'local'});tela('entra');msg('')});
  sb.auth.getSession().then(({data})=>data.session?entra(data.session):tela('entra'));
  sb.auth.onAuthStateChange((ev,s)=>{if(ev==='SIGNED_IN'&&s)entra(s)});
}
