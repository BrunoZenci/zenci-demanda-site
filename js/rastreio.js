// Rastreio da venda conferido sozinho (Script v19, supabase/gestor_rastreio.sql): o script manda na chamada leve se a
// marcação automática está ligada e as ações de conversão ativas, com a categoria, se é principal, o tipo e quanto
// cada uma somou na coluna Conversões nos últimos 30 dias. A função guarda na gestor_dias como rel 'ras', campanha
// '__conta' (txt '__auto' com corresp '1'/'0'; nas ações, txt = nome e corresp = categoria|principal|tipo).
// A faixa da conta avisa três coisas que fazem o lance e a ordem do dia errarem sem ninguém notar:
// 1) marcação automática desligada: o clique não leva o gclid e nenhuma venda volta pro Google;
// 2) ação principal que não é compra (visita, clique no botão, carrinho) somando na coluna Conversões: o lance
//    inteligente e a ordem do dia do ZenSpy contam isso como venda;
// 3) a ação "ZenSpy - Compra" como secundária: as vendas sobem, mas o lance não aprende com elas;
// e, com a ZenSpy - Compra somando, outra ação de compra principal também somando (a venda pode contar duas vezes).
// Só avisa e mostra o caminho no Google Ads; não muda nada na conta.
// Fontes: support.google.com/google-ads/answer/3095550 (marcação automática) e answer/11461796 (ações principais
// e secundárias).
// Ligado com config rasAuto.
import {esc} from './util.js';
import {NOME_CONV} from './gestorauto.js?v=27';

const COMPRA=new Set(['PURCHASE','STORE_SALE']);
const NOME_CAT={PAGE_VIEW:'visita à página',OUTBOUND_CLICK:'clique pra fora',ENGAGEMENT:'engajamento',ADD_TO_CART:'adição ao carrinho',BEGIN_CHECKOUT:'início do checkout',DEFAULT:'outra',SIGNUP:'cadastro',LEAD:'lead',SUBMIT_LEAD_FORM:'formulário',CONTACT:'contato',PHONE_CALL_LEAD:'ligação',DOWNLOAD:'download',BOOK_APPOINTMENT:'agendamento',REQUEST_QUOTE:'pedido de orçamento',GET_DIRECTIONS:'rota',SUBSCRIBE_PAID:'assinatura',IMPORTED_LEAD:'lead importado',QUALIFIED_LEAD:'lead qualificado',CONVERTED_LEAD:'lead convertido',STORE_VISIT:'visita à loja'};
const nomeCat=c=>NOME_CAT[c]||'outra';
const n1=x=>String(Math.round(x*10)/10).replace('.',',');

// linhas 'ras' -> {auto: true|false|null, acoes: [{nome,cat,principal,tipo,conv}]}; null sem nada
export function lerRastreio(rows){
  let auto=null;const A=[];
  for(const r of rows||[]){
    if(r.rel!=='ras')continue;
    if(r.txt==='__auto'){auto=r.corresp==='1';continue}
    const[cat='',p='0',tipo='']=String(r.corresp||'').split('|');
    A.push({nome:String(r.txt||''),cat,principal:p==='1',tipo,conv:+r.conv||0});
  }
  if(auto===null&&!A.length)return null;
  return{auto,acoes:A};
}
// os avisos, do mais grave pro menos
export function avisosRastreio(R){
  if(!R)return[];
  const V=[],zs=R.acoes.find(a=>a.nome===NOME_CONV);
  if(R.auto===false)V.push({k:'auto',grave:true});
  for(const a of R.acoes)if(a.principal&&a.conv>0&&!COMPRA.has(a.cat)&&a.nome!==NOME_CONV)V.push({k:'falsa',a});
  if(zs&&!zs.principal)V.push({k:'zs2',a:zs});
  if(zs&&zs.principal&&zs.conv>0)for(const a of R.acoes)if(a!==zs&&a.principal&&a.conv>0&&COMPRA.has(a.cat))V.push({k:'dupla',a,zs});
  return V.sort((x,y)=>(y.grave?1:0)-(x.grave?1:0)||((y.a&&y.a.conv)||0)-((x.a&&x.a.conv)||0)).slice(0,5);
}
const CAMINHO='No Google Ads, abre <b>Metas</b> → <b>Conversões</b> → <b>Resumo</b>, toca na ação, depois em <b>Editar configurações</b>, e em <b>Otimização da meta de ação</b> escolhe';
function linha(v){
  if(v.k==='auto')return`<li class="ggeo g"><span>⛔ A <b>marcação automática</b> está desligada. Sem ela o clique não leva o código do Google (gclid) e nenhuma venda volta pro Google: o lance não aprende e o ZenSpy não consegue subir as vendas.</span><p class="cnote">No Google Ads, abre <b>Administrador</b> → <b>Configurações da conta</b> → <b>Marcação automática</b>, marca "Marcar o URL em que as pessoas clicam" e salva.</p></li>`;
  if(v.k==='falsa')return`<li class="ggeo g"><span>⚠ A ação <b>${esc(v.a.nome)}</b> (${esc(nomeCat(v.a.cat))}) conta como conversão principal e somou ${esc(n1(v.a.conv))} nos últimos 30 dias. O lance inteligente e a ordem do dia do ZenSpy contam isso como venda, então o custo por venda parece menor do que é.</span><p class="cnote">${CAMINHO} <b>Ação secundária</b>. Se você usa de propósito pra o lance aprender no começo, a ordem do dia segue contando como venda até trocar.</p></li>`;
  if(v.k==='zs2')return`<li class="ggeo g"><span>⚠ A ação <b>${esc(v.a.nome)}</b> está como secundária. As vendas da rede sobem pro Google, mas o lance não aprende com elas.</span><p class="cnote">${CAMINHO} <b>Ação principal</b>.</p></li>`;
  return`<li class="ggeo g"><span>⚠ Além da <b>${esc(v.zs.nome)}</b>, a ação <b>${esc(v.a.nome)}</b> também conta compra como principal e somou ${esc(n1(v.a.conv))} em 30 dias. A mesma venda pode estar contando duas vezes.</span><p class="cnote">${CAMINHO} <b>Ação secundária</b> numa delas, a que não vem da rede.</p></li>`;
}
export function rastreioH(R,{ex=false}={}){
  const V=avisosRastreio(R);
  if(!V.length)return'';
  return`<div class="ggeob"><p class="gctit"><b>${V.some(v=>v.grave)?'As vendas não estão voltando pro Google':'O lance pode estar contando venda que não é venda'}</b></p><ul>${V.map(linha).join('')}</ul>
  <p class="cnote">Das configurações de conversão da tua conta${ex?' (aqui é um exemplo)':''}. O script confere a cada execução; depois de arrumar, o aviso some sozinho.</p></div>`;
}
// demo: clique no botão de compra como principal, somando junto da ZenSpy - Compra
export function demoRastreio(em=new Date().toISOString()){
  const dia=em.slice(0,10),b={rel:'ras',dia,campanha:'__conta',cliques:0,custo:0,imp:0,moeda:'USD',em};
  return[{...b,txt:'__auto',corresp:'1',conv:0},{...b,txt:'Clique no botão de compra',corresp:'OUTBOUND_CLICK|1|WEB',conv:38},{...b,txt:NOME_CONV,corresp:'PURCHASE|1|UP',conv:9}];
}
