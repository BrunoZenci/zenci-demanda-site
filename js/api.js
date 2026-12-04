// Acesso ao Supabase: leitura dos dados, favoritos, pedidos e palavras/anuncios do dossie.
// A seguranca real mora no banco (RLS, ver supabase/rls.sql). Aqui so se trata o erro.
import {S,ALVOS} from './state.js';
import {$,toast,save} from './util.js';
import {limparNichos} from './nicho.js';
import {marcarNovos,marcarSaia} from './stats.js?v=12';

const CFG=window.ZENCI_CONFIG||{};
export const config=CFG;
S.sb=(window.supabase&&CFG.url&&CFG.anonKey)?window.supabase.createClient(CFG.url,CFG.anonKey):null;

const cache={};   // palavras/anuncios ja buscados por produto

// Sessao caiu ou perdeu permissao: volta pra tela de login.
export async function sessaoInvalida(error){
  if(!error)return false;
  const ruim=error.status===401||error.status===403||error.code==='PGRST301'||/jwt/i.test(error.message||'');
  if(ruim){await S.sb.auth.signOut({scope:'local'});location.reload()}
  return ruim;
}

// Escapa curingas do ilike pra comparar e-mail sem diferenciar maiuscula.
const likeLiteral=s=>s.replace(/[\\%_*]/g,c=>'\\'+c);

// true = cliente ativo (e nao vencido). Sempre confere a linha do PROPRIO e-mail.
export async function clienteAtivo(userEmail){
  const{data,error}=await S.sb.from('clientes').select('email,ativo,expira_em').ilike('email',likeLiteral(userEmail)).limit(1);
  if(error){await sessaoInvalida(error);return false}
  const c=data&&data[0];
  return !!c&&c.ativo===true&&(!c.expira_em||new Date(c.expira_em)>new Date());
}

// Le a tabela inteira em paginas de 1000. A primeira pagina traz o total;
// as outras vao todas ao mesmo tempo (antes era uma por vez e travava a entrada).
async function lerTudo(tabela,cols,ordem){
  const pag=(i,contar)=>S.sb.from(tabela).select(cols,contar?{count:'exact'}:undefined)
    .order(ordem[0]).order(ordem[1]||ordem[0]).range(i,i+999);
  const{data,error,count}=await pag(0,true);
  if(error)throw error;
  const out=data||[];
  if(!count||count<=out.length)return out;
  const resto=[];for(let i=1000;i<count;i+=1000)resto.push(pag(i,false));
  for(const{data:d,error:e}of await Promise.all(resto)){if(e)throw e;out.push(...(d||[]))}
  return out;
}

// paises = resumo pronto que o robo grava a cada coleta: {"US":[volume,anunciantes,cpc],...}
const COLS='id,nome,plataforma,categoria,sinal_venda,sinal_nome,trending,conversao,payout,ativo,nome_confuso,nome_alerta,ofertas,tipo,paises,coleta';
// colunas mais novas: se o banco ainda nao tiver alguma, carrega sem ela em vez de quebrar a tela
// (criado_em = "novos na semana"; mensal = procura mes a mes, base do "escalando / em queda")
const OPCIONAIS=['criado_em','mensal'];
async function lerProdutos(){
  let extra=[...OPCIONAIS];
  for(;;){
    try{return await lerTudo('produtos',[COLS,...extra].join(','),['id'])}
    catch(e){
      if(!(e&&e.code==='42703')||!extra.length)throw e;
      const falta=extra.filter(c=>(e.message||'').includes(c));
      extra=falta.length?extra.filter(c=>!falta.includes(c)):[];
    }
  }
}
export async function carregarDados(){
  const[prods,tend]=await Promise.all([lerProdutos(),lerTudo('tendencia','produto_id,atual,anterior',['produto_id'])]);
  S.products={};S.meta={};S.trend={};S.ultima='';
  for(const p of prods){
    if(p.ativo===false)continue;const n=String(p.nome);const c={};
    for(const[cc,v]of Object.entries(p.paises||{})){if(!Array.isArray(v))continue;c[String(cc)]={vol:Math.max(0,+v[0]||0),ads:v[1]==null?null:+v[1],cpc:v[2]==null?0:+v[2]}}
    S.products[n]={c};const{paises,...meta}=p;S.meta[n]=meta;
    if(p.coleta&&p.coleta>S.ultima)S.ultima=p.coleta;
  }
  for(const t of tend)S.trend[t.produto_id]=t;
  limparNichos();marcarNovos();marcarSaia();S.temMensal=prods.some(p=>p.mensal);
  await carregarFav();
}

export async function dadosExtra(n){
  const m=S.meta[n]||{};
  if(cache[n])return cache[n];
  if(S.demo){const{demoExtra}=await import('./demo.js');return cache[n]=demoExtra(n)}
  if(!S.sb||!m.id)return {pal:[],ads:[]};
  const [a,b]=await Promise.all([
    S.sb.from('palavras').select('pais,palavra,volume,cpc_baixo,cpc_alto').eq('produto_id',m.id).in('pais',ALVOS),
    S.sb.from('anuncios').select('pais,dominio,data,busca,titulo,descricao,url,posicao').eq('produto_id',m.id).order('data',{ascending:false}).limit(80)]);
  const lista=b.data||[];const ult=lista.length?lista[0].data:null;
  return cache[n]={pal:a.data||[],ads:lista.filter(x=>x.data===ult)};
}

/* ---------- favoritos ---------- */
// Em producao o servidor manda; so a demonstracao guarda no navegador.
export const favSave=()=>{if(S.demo)save('zs_fav',[...S.fav])};
async function carregarFav(){
  if(!S.sb)return;
  const{data,error}=await S.sb.from('favoritos').select('produto_id');if(error){console.error(error);return}
  const porId={};for(const n in S.meta)porId[S.meta[n].id]=n;
  S.fav=new Set((data||[]).map(r=>porId[r.produto_id]).filter(Boolean));
}
// Devolve true se salvou (ou se nao ha servidor pra salvar).
export async function salvarFav(n,on){
  const id=S.meta[n]?.id;if(S.demo||!S.sb||!id)return true;
  const{error}=on?await S.sb.from('favoritos').insert({produto_id:id}):await S.sb.from('favoritos').delete().eq('produto_id',id);
  if(error&&!(on&&error.code==='23505')){console.error(error);return false}
  return true;
}

/* ---------- pedidos ---------- */
// O e-mail vai junto, mas nao da pra forjar: a regra do banco so aceita o e-mail do proprio login.
export async function pedir(){
  const termo=$('q').value.trim().slice(0,80);if(!termo)return;
  if(S.demo)return toast(`No modo demonstração nada é gravado. No real, “${termo}” entra na próxima coleta.`);
  const{error}=await S.sb.from('pedidos').insert({termo,email:String(S.email||'').toLowerCase()});
  if(error)console.error('pedido',error);
  toast(error?'Não rolou anotar agora. Tenta de novo daqui a pouco.':`Anotado! “${termo}” entra na próxima coleta (segunda).`);
}
