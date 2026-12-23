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
// E (Script v25) a venda que o ZenSpy devolveu e o Google não contou: o script lê o resumo de envio da ação ZenSpy - Compra
// dos últimos 7 dias (contadas, recusadas, em análise e os motivos) e a faixa avisa quando uma parte foi recusada,
// com o motivo e o que fazer. Venda recusada não entra no lance nem na coluna Conversões, então o lance fica cego,
// a meta automática (80) e o acelerador (79A) contam menos venda do que houve. Rows: txt '__envio' (corresp = status,
// cliques = contadas, custo = recusadas, imp = em análise) e txt '__erro' (corresp = código, conv = %).
// Fonte: developers.google.com/google-ads/api/docs/conversions/upload-summaries.
// Só avisa e mostra o caminho no Google Ads; não muda nada na conta.
// Fontes: support.google.com/google-ads/answer/3095550 (marcação automática) e answer/11461796 (ações principais
// e secundárias).
// Ligado com config rasAuto.
import {esc} from './util.js';
import {NOME_CONV} from './gestorauto.js?v=30';

const COMPRA=new Set(['PURCHASE','STORE_SALE']);
const NOME_CAT={PAGE_VIEW:'visita à página',OUTBOUND_CLICK:'clique pra fora',ENGAGEMENT:'engajamento',ADD_TO_CART:'adição ao carrinho',BEGIN_CHECKOUT:'início do checkout',DEFAULT:'outra',SIGNUP:'cadastro',LEAD:'lead',SUBMIT_LEAD_FORM:'formulário',CONTACT:'contato',PHONE_CALL_LEAD:'ligação',DOWNLOAD:'download',BOOK_APPOINTMENT:'agendamento',REQUEST_QUOTE:'pedido de orçamento',GET_DIRECTIONS:'rota',SUBSCRIBE_PAID:'assinatura',IMPORTED_LEAD:'lead importado',QUALIFIED_LEAD:'lead qualificado',CONVERTED_LEAD:'lead convertido',STORE_VISIT:'visita à loja'};
const nomeCat=c=>NOME_CAT[c]||'outra';
const n1=x=>String(Math.round(x*10)/10).replace('.',',');

// linhas 'ras' -> {auto: true|false|null, acoes: [{nome,cat,principal,tipo,conv}]}; null sem nada
export function lerRastreio(rows){
  let auto=null,envio=null;const A=[],E=[];
  for(const r of rows||[]){
    if(r.rel!=='ras')continue;
    if(r.txt==='__auto'){auto=r.corresp==='1';continue}
    if(r.txt==='__envio'){envio={st:String(r.corresp||''),ok:+r.cliques||0,falhou:+r.custo||0,pend:+r.imp||0};continue}
    if(r.txt==='__erro'){E.push({c:String(r.corresp||''),pct:+r.conv||0});continue}
    if(String(r.txt||'').startsWith('__'))continue;
    const[cat='',p='0',tipo='']=String(r.corresp||'').split('|');
    A.push({nome:String(r.txt||''),cat,principal:p==='1',tipo,conv:+r.conv||0});
  }
  if(envio)envio.erros=E.sort((a,b)=>b.pct-a.pct).slice(0,3);
  if(auto===null&&!A.length&&!envio)return null;
  return{auto,acoes:A,envio};
}
// recusa que não é perda: a mesma venda mandada de novo
const SEM_PERDA=new Set(['CLICK_CONVERSION_ALREADY_EXISTS','DUPLICATE_CLICK_CONVERSION_IN_REQUEST','ORDER_ID_ALREADY_IN_USE']);
// envio com venda recusada de verdade: pelo menos 1 recusada e 1 em cada 5 das que já tiveram resposta
export function envioRuim(e){
  if(!e||!(e.falhou>0))return false;
  if(e.erros&&e.erros.length&&e.erros.every(x=>SEM_PERDA.has(x.c)))return false;
  return e.falhou>=Math.max(1,(e.ok+e.falhou)*0.2);
}
// os avisos, do mais grave pro menos
export function avisosRastreio(R){
  if(!R)return[];
  const V=[],zs=R.acoes.find(a=>a.nome===NOME_CONV);
  if(R.auto===false)V.push({k:'auto',grave:true});
  if(envioRuim(R.envio))V.push({k:'envio',grave:!(R.envio.ok>0),e:R.envio});
  for(const a of R.acoes)if(a.principal&&a.conv>0&&!COMPRA.has(a.cat)&&a.nome!==NOME_CONV)V.push({k:'falsa',a});
  if(zs&&!zs.principal)V.push({k:'zs2',a:zs});
  if(zs&&zs.principal&&zs.conv>0)for(const a of R.acoes)if(a!==zs&&a.principal&&a.conv>0&&COMPRA.has(a.cat))V.push({k:'dupla',a,zs});
  return V.sort((x,y)=>(y.k==='auto'?1:0)-(x.k==='auto'?1:0)||(y.grave?1:0)-(x.grave?1:0)||(y.k==='envio'?1:0)-(x.k==='envio'?1:0)||((y.a&&y.a.conv)||0)-((x.a&&x.a.conv)||0)).slice(0,5);
}
// o que cada recusa do Google quer dizer pro afiliado e o que fazer (códigos de ConversionUploadError)
const CLIQUE='o código do clique (gclid) que voltou com a venda não é de um clique desta conta, ou chegou cortado';
const FAZ_CLIQUE='Confere no link de afiliado da campanha se o <b>{gclid}</b> vai inteiro no campo de rastreio da rede (subid ou tid) e se o postback ou o relatório devolve esse mesmo valor. Se você usa o mesmo link em mais de uma conta, cada conta precisa do script do ZenSpy colado nela.';
const ERRO={
  CLICK_NOT_FOUND:[CLIQUE,FAZ_CLIQUE],UNPARSEABLE_GCLID:[CLIQUE,FAZ_CLIQUE],INVALID_CUSTOMER_FOR_CLICK:[CLIQUE,FAZ_CLIQUE],UNAUTHORIZED_CUSTOMER:[CLIQUE,FAZ_CLIQUE],
  EXPIRED_EVENT:['a venda veio mais de 90 dias depois do clique','Não tem o que fazer nessas: o Google só aceita venda até 90 dias depois do clique.'],
  CONVERSION_PRECEDES_EVENT:['a hora da venda ficou antes da hora do clique','Quase sempre é fuso: no relatório da rede, confere se a hora está no fuso certo antes de mandar pela Ponte de conversões. No postback, a rede manda a hora sozinha.'],
  TOO_RECENT_EVENT:['a venda chegou poucas horas depois do clique e o Google ainda não tinha o clique','Costuma ser raro e passa sozinho nas próximas vendas.'],
  TOO_RECENT_CONVERSION_ACTION:['a ação ZenSpy - Compra tinha acabado de ser criada','Passa sozinho: o Google pede umas horas depois de criar a ação.'],
  NO_CONVERSION_ACTION_FOUND:['a ação ZenSpy - Compra não existe ou está desativada','No Google Ads, abre <b>Metas</b> → <b>Conversões</b> → <b>Resumo</b> e reativa a <b>ZenSpy - Compra</b> (ou apaga e deixa o script criar de novo).'],
  INVALID_CONVERSION_ACTION_TYPE:['a ação ZenSpy - Compra não é do tipo que recebe venda por envio','Deixa o script criar a ação: apaga a <b>ZenSpy - Compra</b> errada e roda o script de novo.']
};
const n0=x=>String(Math.round(x));
function motivo(er){
  const m=ERRO[er.c];
  return`<li>${m?`Em ${esc(n0(er.pct))}% das recusadas, ${m[0]}. ${m[1]}`:`Em ${esc(n0(er.pct))}% das recusadas, o Google respondeu <b>${esc(er.c)}</b>. Abre o envio no Google Ads pra ver o detalhe.`}</li>`;
}
const CAMINHO='No Google Ads, abre <b>Metas</b> → <b>Conversões</b> → <b>Resumo</b>, toca na ação, depois em <b>Editar configurações</b>, e em <b>Otimização da meta de ação</b> escolhe';
function linha(v){
  if(v.k==='envio'){
    const e=v.e,tot=e.ok+e.falhou+e.pend,er=(e.erros||[]).filter(x=>!SEM_PERDA.has(x.c));
    return`<li class="ggeo g"><span>${v.grave?'⛔':'⚠'} Das <b>${esc(n0(tot))} vendas</b> que o ZenSpy devolveu pro Google nos últimos 7 dias, <b>${esc(n0(e.falhou))} foram recusadas</b> (${esc(n0(e.ok))} contadas${e.pend?`, ${esc(n0(e.pend))} ainda em análise`:''}). Venda recusada não entra no lance nem na coluna Conversões: o lance aprende menos e o custo por venda parece maior do que é.</span>${er.length?`<ul>${er.map(motivo).join('')}</ul>`:''}<p class="cnote">Pra ver cada envio: no Google Ads, abre <b>Metas</b> → <b>Conversões</b> → <b>Uploads</b>.</p></li>`;
  }
  if(v.k==='auto')return`<li class="ggeo g"><span>⛔ A <b>marcação automática</b> está desligada. Sem ela o clique não leva o código do Google (gclid) e nenhuma venda volta pro Google: o lance não aprende e o ZenSpy não consegue subir as vendas.</span><p class="cnote">No Google Ads, abre <b>Administrador</b> → <b>Configurações da conta</b> → <b>Marcação automática</b>, marca "Marcar o URL em que as pessoas clicam" e salva.</p></li>`;
  if(v.k==='falsa')return`<li class="ggeo g"><span>⚠ A ação <b>${esc(v.a.nome)}</b> (${esc(nomeCat(v.a.cat))}) conta como conversão principal e somou ${esc(n1(v.a.conv))} nos últimos 30 dias. O lance inteligente e a ordem do dia do ZenSpy contam isso como venda, então o custo por venda parece menor do que é.</span><p class="cnote">${CAMINHO} <b>Ação secundária</b>. Se você usa de propósito pra o lance aprender no começo, a ordem do dia segue contando como venda até trocar.</p></li>`;
  if(v.k==='zs2')return`<li class="ggeo g"><span>⚠ A ação <b>${esc(v.a.nome)}</b> está como secundária. As vendas da rede sobem pro Google, mas o lance não aprende com elas.</span><p class="cnote">${CAMINHO} <b>Ação principal</b>.</p></li>`;
  return`<li class="ggeo g"><span>⚠ Além da <b>${esc(v.zs.nome)}</b>, a ação <b>${esc(v.a.nome)}</b> também conta compra como principal e somou ${esc(n1(v.a.conv))} em 30 dias. A mesma venda pode estar contando duas vezes.</span><p class="cnote">${CAMINHO} <b>Ação secundária</b> numa delas, a que não vem da rede.</p></li>`;
}
export function rastreioH(R,{ex=false}={}){
  const V=avisosRastreio(R);
  if(!V.length)return'';
  const tit=V.some(v=>v.k==='auto')?'As vendas não estão voltando pro Google':V[0].k==='envio'?'O Google recusou vendas que o ZenSpy devolveu':'O lance pode estar contando venda que não é venda';
  return`<div class="ggeob"><p class="gctit"><b>${tit}</b></p><ul>${V.map(linha).join('')}</ul>
  <p class="cnote">Das configurações e dos envios de conversão da tua conta${ex?' (aqui é um exemplo)':''}. O script confere a cada execução; depois de arrumar, o aviso some sozinho.</p></div>`;
}
// demo: clique no botão de compra como principal, somando junto da ZenSpy - Compra
export function demoRastreio(em=new Date().toISOString()){
  const dia=em.slice(0,10),b={rel:'ras',dia,campanha:'__conta',cliques:0,custo:0,imp:0,moeda:'USD',em};
  return[{...b,txt:'__auto',corresp:'1',conv:0},{...b,txt:'Clique no botão de compra',corresp:'OUTBOUND_CLICK|1|WEB',conv:38},{...b,txt:NOME_CONV,corresp:'PURCHASE|1|UP',conv:9},
    {...b,txt:'__envio',corresp:'NEEDS_ATTENTION',cliques:5,custo:3,imp:1,conv:0},{...b,txt:'__erro',corresp:'CLICK_NOT_FOUND',conv:66.7},{...b,txt:'__erro',corresp:'CONVERSION_PRECEDES_EVENT',conv:33.3}];
}
