// Resultado real dos assinantes: a soma anônima dos testes que os assinantes compartilham pelo Piloto do teste,
// por produto e país ("quais produtos convertem em cada país").
// Só entra quem marca, a cada envio, que aceita compartilhar (desligado por padrão). Vai só: produto, país,
// cliques, checkouts (se a pessoa puser), vendas e custo em dólar. Nada de e-mail, conta do Google Ads,
// palavras ou termos de pesquisa. O banco guarda um código no lugar de quem mandou (pra contar assinantes
// diferentes) e só devolve produto/país com 5 ou mais assinantes (supabase/comunidade.sql).
// A parte que calcula (linhasDe, ordenar, validar) não mexe na tela: dá pra testar fora.
import {S} from './state.js';
import {$,esc,fmt,nf,usd,cname,NOMES,toast} from './util.js';

export const MIN_ASS=5;
let carregou=null,aoMudar=()=>{};
// produto_id -> [{pais,assinantes,cliques,vendas,custo,com_checkout,checkouts,vendas_com_checkout}]
let somas=new Map(),meus=new Set(),ligada=false;

// na demonstração, números fictícios pros produtos de exemplo
const DEMO={'Exemplo Nerve':[{pais:'US',assinantes:9,cliques:4120,vendas:52,custo:3310,com_checkout:6,checkouts:118,vendas_com_checkout:31},{pais:'GB',assinantes:5,cliques:980,vendas:7,custo:690,com_checkout:2}],
  'Exemplo Gluco':[{pais:'US',assinantes:7,cliques:2650,vendas:21,custo:2040,com_checkout:5,checkouts:64,vendas_com_checkout:15},{pais:'CA',assinantes:5,cliques:610,vendas:6,custo:420,com_checkout:1}]};

export const ligadaComunidade=()=>ligada;
export function ligarComunidade(fn){aoMudar=fn||aoMudar}

async function carregar(){
  if(S.demo||!S.sb)return;
  try{
    const[{data,error},{data:mm,error:e2}]=await Promise.all([S.sb.rpc('resultados_comunidade'),S.sb.rpc('meus_resultados')]);
    if(error)return;   // sem o SQL da comunidade: a caixa não aparece
    ligada=true;
    somas=new Map();
    for(const r of data||[]){
      const id=+r.produto_id;if(!somas.has(id))somas.set(id,[]);
      somas.get(id).push({pais:String(r.pais||'').trim(),assinantes:r.assinantes|0,cliques:+r.cliques||0,vendas:+r.vendas||0,custo:+r.custo||0,
        com_checkout:r.com_checkout|0,checkouts:r.checkouts==null?null:+r.checkouts,vendas_com_checkout:r.vendas_com_checkout==null?null:+r.vendas_com_checkout});
    }
    meus=new Set(e2?[]:(mm||[]).map(r=>`${+r.produto_id}|${String(r.pais||'').trim()}`));
  }catch(e){}
}
export function carregarComunidade(){
  if(!carregou)carregou=carregar().then(()=>aoMudar());
  return carregou;
}
const recarregar=()=>{carregou=null;return carregarComunidade()};

/* ---------- conta ---------- */
export function linhasDe(rs){
  return (rs||[]).filter(r=>r&&r.cliques>0&&r.assinantes>=MIN_ASS).map(r=>({
    ...r,conv:r.vendas/r.cliques*100,cpa:r.vendas?r.custo/r.vendas:null,cpc:r.custo/r.cliques,
    chk:r.checkouts&&r.vendas_com_checkout!=null&&(r.com_checkout|0)>=MIN_ASS?r.vendas_com_checkout/r.checkouts*100:null
  })).sort((a,b)=>b.conv-a.conv||b.cliques-a.cliques);
}
export function resultadosDe(n){
  if(S.demo)return linhasDe(DEMO[n]);
  const m=S.meta[n];return m&&m.id!=null?linhasDe(somas.get(+m.id)):[];
}

// confere os números antes de mandar (o banco confere de novo)
export function validar(x){
  if(!x||!/^[A-Z]{2}$/.test(x.pais||''))return'Escolhe o país em que o teste rodou.';
  if(!(x.cliques>=1))return'O relatório não tem cliques pra compartilhar.';
  if(!(x.vendas>=0)||x.vendas>x.cliques)return'Vendas não pode passar de cliques.';
  if(!(x.custo>=0))return'O custo não está certo.';
  if(x.checkouts!=null&&(x.checkouts<x.vendas||x.checkouts>x.cliques))return'Checkouts fica entre as vendas e os cliques.';
  if(x.cliques>1e6||x.vendas>1e5||x.custo>1e7||(x.checkouts||0)>1e6)return'Números grandes demais pra um teste.';
  return'';
}

/* ---------- tela ---------- */
const pct=v=>nf(v,v<1?2:1)+'%';
const usd0=v=>'US$ '+(v<100?nf(v,2):fmt(v));

// caixa com o resultado por país (vai no topo do Piloto do teste)
export function blocoResultado(n){
  if(!S.demo&&!ligada)return'';
  const L=resultadosDe(n);
  const tit='<b>👥 Resultado real dos assinantes</b>';
  if(!L.length)return`<div class="comu"><p>${tit}: ainda não há ${MIN_ASS} assinantes com resultado compartilhado nesse produto no mesmo país. Quando houver, aparece aqui a conversão por país.</p></div>`;
  const rows=L.map(r=>`<tr><td>${esc(cname(r.pais))}</td><td class="n">${pct(r.conv)}</td><td class="n">${r.cpa!=null?usd0(r.cpa):'sem venda'}</td><td class="n">${r.chk!=null?pct(r.chk):'–'}</td><td class="n">${fmt(r.assinantes)} · ${fmt(r.cliques)}</td></tr>`).join('');
  return`<div class="comu"><p>${tit} <small>${S.demo?'(números fictícios na demonstração)':'soma anônima do que assinantes compartilharam'}</small></p>
   <table class="pdec"><tr><th>País</th><th>conversão</th><th>custo por venda</th><th>checkout → venda</th><th>assinantes · cliques</th></tr>${rows}</table>
   <p class="cnote">Conversão = vendas ÷ cliques. Só aparece país com ${MIN_ASS}+ assinantes. É o que aconteceu com quem testou, não garantia de venda.</p></div>`;
}

// caixa pra compartilhar o resultado do relatório lido no Piloto
export function blocoCompartilhar(n,tot,ehExemplo){
  if(S.demo||!ligada||ehExemplo||!tot||!(tot.cliques>0))return'';
  const m=S.meta[n]||{};if(m.id==null)return'';
  const doProd=Object.keys((S.products&&S.products[n]&&S.products[n].c)||{}).filter(cc=>NOMES[cc]);
  const resto=Object.keys(NOMES).filter(cc=>!doProd.includes(cc));
  const op=cc=>`<option value="${cc}">${esc(cname(cc))}</option>`;
  const ja=[...meus].filter(k=>k.startsWith(`${+m.id}|`)).map(k=>cname(k.split('|')[1]));
  return`<div class="comu ccomp"><p><b>Compartilhar este resultado com a comunidade</b> <small>opcional</small></p>
   <label class="cacc"><input type="checkbox" id="cAceito"> Aceito compartilhar estes números de forma anônima no Resultado real dos assinantes.</label>
   <p class="cnote">Vai só: produto, país, ${fmt(tot.cliques)} cliques, ${fmt(tot.vendas)} ${tot.vendas===1?'venda':'vendas'}, US$ ${usd(tot.custo)} de custo e os checkouts, se você puser. Não vai teu e-mail, tua conta do Google Ads, as palavras nem os termos de pesquisa. Os outros só veem a soma, e só quando ${MIN_ASS}+ assinantes compartilharem o mesmo produto no mesmo país. Mandar de novo no mesmo país troca o anterior.</p>
   <div class="convg"><label>País do teste<select id="cPais"><option value="">escolhe</option>${doProd.length?`<optgroup label="Países desse produto">${doProd.map(op).join('')}</optgroup><optgroup label="Outros">${resto.map(op).join('')}</optgroup>`:resto.map(op).join('')}</select></label>
   <label>Checkouts (opcional)<input id="cChk" type="number" inputmode="numeric" min="0" step="1" placeholder="da rede de afiliados"></label></div>
   <p class="kcsv"><button type="button" class="kbtn" id="cEnviar" disabled>compartilhar</button>${ja.length?` <button type="button" class="kbtn" id="cTirar">tirar meus resultados</button>`:''}</p>
   ${ja.length?`<p class="cnote">Você já compartilhou ${esc(ja.join(', '))} desse produto.</p>`:''}</div>`;
}

export async function enviar(n,tot){
  const m=S.meta[n]||{};
  const chkV=String(($('cChk')||{}).value||'').trim();
  const x={pais:(($('cPais')||{}).value||''),cliques:Math.round(tot.cliques),vendas:Math.round(tot.vendas),custo:Math.round(tot.custo*100)/100,checkouts:chkV===''?null:Math.floor(+chkV)};
  if(!($('cAceito')||{}).checked){toast('Marca que aceita compartilhar antes de mandar.');return false}
  const er=validar(x);if(er){toast(er);return false}
  try{
    const{error}=await S.sb.rpc('compartilhar_resultado',{p_produto:m.id,p_pais:x.pais,p_cliques:x.cliques,p_checkouts:x.checkouts,p_vendas:x.vendas,p_custo:x.custo});
    if(error)throw error;
  }catch(e){console.error(e);toast('Não deu pra compartilhar agora. Tenta de novo daqui a pouco.');return false}
  toast(`Compartilhado, obrigado. Entra na soma de ${cname(x.pais)} quando ${MIN_ASS}+ assinantes tiverem resultado.`);
  await recarregar();return true;
}

export async function tirarTudo(){
  if(!confirm('Tirar todos os resultados que você compartilhou, de todos os produtos?'))return false;
  try{const{error}=await S.sb.rpc('apagar_meus_resultados');if(error)throw error}
  catch(e){console.error(e);toast('Não deu pra tirar agora. Tenta de novo daqui a pouco.');return false}
  toast('Pronto: teus resultados saíram da soma.');
  await recarregar();return true;
}

// pro resto da tela: liga o botão só com o aceite e o país escolhidos
export function atualizarBotao(){
  const b=$('cEnviar');if(b)b.disabled=!(($('cAceito')||{}).checked&&($('cPais')||{}).value);
}
