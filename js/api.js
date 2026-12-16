// Acesso ao Supabase: leitura dos dados, favoritos, pedidos e palavras/anuncios do dossie.
// A seguranca real mora no banco (RLS, ver supabase/rls.sql). Aqui so se trata o erro.
import {S,ALVOS} from './state.js';
import {$,toast,load,save} from './util.js';
import {limparNichos} from './nicho.js';
import {marcarNovos,marcarSaia} from './stats.js?v=14';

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

// Le a tabela inteira em paginas de 1000, todas ao mesmo tempo. Pede logo as paginas que devem existir
// (quantas deram da ultima vez; o radar tem ~1.400 produtos = 2 paginas) em vez de esperar o total da primeira
// pra so depois pedir o resto: uma ida ao banco a menos no reload. Se a ultima vier cheia, pede as seguintes.
const PAG=1000;
async function lerTudo(tabela,cols,ordem,filtro){
  const chave='zs_pags_'+tabela;
  const pag=i=>{let q=S.sb.from(tabela).select(cols);if(filtro)q=filtro(q);for(const c of ordem)q=q.order(c);return q.range(i*PAG,i*PAG+PAG-1)};
  const out=[];let i=0,n=Math.min(10,Math.max(1,+load(chave,2)||2));
  for(;;){
    const rs=await Promise.all(Array.from({length:n},(_,k)=>pag(i+k)));
    for(const{data,error}of rs){if(error)throw error;out.push(...(data||[]))}
    i+=n;
    if((rs[n-1].data||[]).length<PAG)break;
    n=2;
  }
  save(chave,Math.floor(out.length/PAG)+1);
  return out;
}

// paises = resumo pronto que o robo grava a cada coleta: {"US":[volume,anunciantes,cpc],...}
const COLS='id,nome,plataforma,categoria,sinal_venda,sinal_nome,trending,conversao,payout,ativo,nome_confuso,nome_alerta,ofertas,tipo,paises,coleta';
// colunas mais novas: se o banco ainda nao tiver alguma, carrega sem ela em vez de quebrar a tela
// (criado_em = "novos na semana"; mensal = procura mes a mes, base do "escalando / em queda";
// campeao = copy e paginas de referencia, gravadas pelo robo/campeao.py; ads_em = data da ultima contagem de
// anunciantes, que diz se ela ja olhou o celular)
const OPCIONAIS=['criado_em','mensal','campeao','prints','ads_em'];
// produto desativado nem vem do banco (o painel nao mostra)
const soAtivos=q=>q.not('ativo','is',false);
async function lerProdutos(){
  let extra=[...OPCIONAIS];
  for(;;){
    try{return await lerTudo('produtos',[COLS,...extra].join(','),['id'],soAtivos)}
    catch(e){
      if(!(e&&e.code==='42703')||!extra.length)throw e;
      const falta=extra.filter(c=>(e.message||'').includes(c));
      extra=falta.length?extra.filter(c=>!falta.includes(c)):[];
    }
  }
}
// Tudo que o painel precisa, ao mesmo tempo. Comeca assim que a sessao salva aparece (auth.js), junto com a
// conferencia da assinatura e do aparelho: o banco so entrega dado pra cliente ativo com aparelho valido (RLS),
// e a tela so mostra depois que as duas conferencias passam. Antes ia um pedido depois do outro e o reload engasgava.
// tendencia: "*" traz as datas comparadas quando a view ja e a do SQL v18 (atual_em, ant_em) sem dar erro antes
// dele; sem as datas, o stats.js esconde o que nao da pra comparar
export function buscarDados(){
  return Promise.all([lerProdutos(),lerTudo('tendencia','*',['produto_id']),lerFav()]);
}
export async function carregarDados(pre){
  const[prods,tend,favs]=await(pre||buscarDados());
  S.products={};S.meta={};S.trend={};S.ultima='';
  for(const p of prods){
    if(p.ativo===false)continue;const n=String(p.nome);const c={};
    for(const[cc,v]of Object.entries(p.paises||{})){if(!Array.isArray(v))continue;c[String(cc)]={vol:Math.max(0,+v[0]||0),ads:v[1]==null?null:+v[1],cpc:v[2]==null?0:+v[2]}}
    S.products[n]={c,n};const{paises,...meta}=p;S.meta[n]=meta;
    if(p.coleta&&p.coleta>S.ultima)S.ultima=p.coleta;
  }
  for(const t of tend)S.trend[t.produto_id]=t;
  limparNichos();marcarNovos();marcarSaia();S.temMensal=prods.some(p=>p.mensal);
  if(favs){const porId={};for(const n in S.meta)porId[S.meta[n].id]=n;S.fav=new Set(favs.map(r=>porId[r.produto_id]).filter(Boolean))}
}

export async function dadosExtra(n){
  const m=S.meta[n]||{};
  if(cache[n])return cache[n];
  if(S.demo){const{demoExtra}=await import('./demo.js?v=18');return cache[n]=demoExtra(n)}
  if(!S.sb||!m.id)return {pal:[],ads:[],hist:[]};
  // hist: dominio, data e titulo das coletas anteriores, pra saber ha quanto tempo cada anunciante (e cada texto) esta no ar
  const [a,b,h]=await Promise.all([
    S.sb.from('palavras').select('pais,palavra,volume,cpc_baixo,cpc_alto').eq('produto_id',m.id).in('pais',ALVOS),
    S.sb.from('anuncios').select('pais,dominio,data,busca,titulo,descricao,url,posicao').eq('produto_id',m.id).order('data',{ascending:false}).limit(80),
    S.sb.from('anuncios').select('pais,dominio,data,titulo,posicao').eq('produto_id',m.id).order('data',{ascending:false}).limit(1000)]);
  const lista=b.data||[];const ult=lista.length?lista[0].data:null;
  return cache[n]={pal:a.data||[],ads:lista.filter(x=>x.data===ult),hist:h.error?[]:(h.data||[])};
}

/* ---------- favoritos ---------- */
// Em producao o servidor manda; so a demonstracao guarda no navegador.
export const favSave=()=>{if(S.demo)save('zs_fav',[...S.fav])};
// null = nao deu pra ler (fica o que ja tinha); erro aqui nao derruba o painel
async function lerFav(){
  const{data,error}=await S.sb.from('favoritos').select('produto_id');
  if(error){console.error(error);return null}
  return data||[];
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
