// Login do ZenSpy nos apps de IA (OAuth do Supabase Auth). Usado pela tela autorizar.html e pelo 🤖 IA do painel.
// A versao do supabase-js em js/vendor nao tem auth.oauth, entao chama a API do Auth direto, com a sessao do assinante.
const CFG=window.ZENCI_CONFIG||{};
const base=()=>String(CFG.url||'').replace(/\/+$/,'');
export const loginIaLigado=()=>CFG.iaLogin===true;
// endereco unico que o assinante cola no app (sem chave)
export const conectorUrl=()=>`${base()}/functions/v1/zenspy-ia`;
export const idOk=id=>/^[A-Za-z0-9_-]{8,200}$/.test(String(id||''));
// pra onde o app manda de volta: nunca javascript:, data: etc.
export function destinoSeguro(u){try{return !/^(javascript|data|vbscript|file|blob|about):$/i.test(new URL(String(u)).protocol)}catch(e){return false}}
// o que aparece na tela: so o dominio de volta (o nome do app quem escolhe e o proprio app)
export function hostDe(u){try{const x=new URL(String(u));return /^https?:$/.test(x.protocol)?x.host:x.protocol.replace(':','')}catch(e){return''}}
const ESC={openid:'confirmar que é tu',email:'ver teu e-mail',profile:'ver teu nome',phone:'ver teu telefone'};
export const escoposPt=s=>[...new Set(String(s||'').split(/\s+/).filter(Boolean))].map(x=>ESC[x]||x);

export async function authApi(sb,metodo,caminho,corpo,fetcher=fetch){
  const{data}=await sb.auth.getSession();const s=data&&data.session;
  if(!s)return{data:null,error:{status:401,message:'sem sessão'}};
  let r;
  try{r=await fetcher(base()+'/auth/v1'+caminho,{method:metodo,headers:{apikey:CFG.anonKey,Authorization:'Bearer '+s.access_token,'X-Supabase-Api-Version':'2024-01-01',...(corpo?{'Content-Type':'application/json'}:{})},body:corpo?JSON.stringify(corpo):undefined})}
  catch(e){return{data:null,error:{status:0,message:'rede'}}}
  let d=null;try{d=r.status===204?{}:await r.json()}catch(e){d=r.ok?{}:null}
  if(r.ok)return{data:d,error:null};
  return{data:null,error:{status:r.status,code:d&&(d.error_code||d.code),message:(d&&(d.msg||d.message||d.error_description||d.error))||('erro '+r.status)}};
}
export const detalhes=(sb,id,f)=>authApi(sb,'GET','/oauth/authorizations/'+encodeURIComponent(id),null,f);
export const decidir=(sb,id,ok,f)=>authApi(sb,'POST','/oauth/authorizations/'+encodeURIComponent(id)+'/consent',{action:ok?'approve':'deny'},f);
export const conexoes=(sb,f)=>authApi(sb,'GET','/user/oauth/grants',null,f);
export const desconectar=(sb,clientId,f)=>authApi(sb,'DELETE','/user/oauth/grants?client_id='+encodeURIComponent(clientId),null,f);
