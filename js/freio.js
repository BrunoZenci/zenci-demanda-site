// Freio automático de prejuízo: o assinante liga uma vez por produto, na faixa da conta, e o Script v6 da conta dele
// (SO_LER = false) confere a cada execução o prejuízo das campanhas do produto desde aquele dia (gasto menos vendas ×
// comissão). Quando chega na trava do Piloto, o script pausa as campanhas sozinho, sem esperar o painel ser aberto, e
// o aviso aparece aqui. Com o script de hora em hora, o freio olha de hora em hora (o resumo de 14 dias segue 1x por
// dia). Ligado com config freioAuto, depois de supabase/gestor_freios.sql e da função zenspy-gestor nova.
// Só pausa: nunca ativa, nunca sobe orçamento. Venda que ainda não voltou pro Google não conta, então o freio erra pro
// lado de gastar menos.
import {esc} from './util.js';

export const SUGESTAO=1.8;   // sem trava no Piloto: a régua dele (pausa com 3 metas de CPA de 60% da comissão)
const r2=x=>Math.round(x*100)/100;
const dm=d=>d?`${String(d).slice(8,10)}/${String(d).slice(5,7)}`:'';
const lst=c=>c.length===1?`a campanha "${c[0]}"`:c.length<=3?`as campanhas ${c.map(x=>`"${x}"`).join(', ')}`:`as ${c.length} campanhas do produto`;

// o freio que vale pro produto: o mais novo
export function ultimoFreio(F,n){return(F||[]).filter(f=>f.produto===n).reduce((a,b)=>!a||+b.id>+a.id?b:a,null)}
// script da conta já tem o freio? (v6 ou mais novo, aplicando)
export function scriptFreia(rows){
  const e=(rows||[]).filter(r=>r.rel==='env').reduce((a,r)=>!a||r.em>a.em?r:a,null);
  const v=String(e&&e.corresp||'');
  return/^v([6-9]|\d{2,})(\D|$)/.test(v)&&/aplica/.test(v);
}
// o que vai pro banco quando liga: trava (US$) e comissão real (US$) na moeda da conta, com a cotação do assinante
export function planoFreio(X,trava,cot=1){
  if(!X||!X.camps||!X.camps.length||!(cot>0))return null;
  const com=+X.com||0,usd=trava>0?trava:r2(SUGESTAO*com);
  const limite=r2(usd*cot),comissao=r2(com*cot);
  if(!(limite>0)||!(comissao>=0))return null;
  return{produto:String(X.n).slice(0,120),campanhas:X.camps.slice(0,20).map(c=>String(c).slice(0,255)),limite,comissao,moeda:X.moeda||'USD',sug:!(trava>0)};
}

// linha do produto na faixa da conta
export function freioH(X,{F,trava=0,cot=1,freia=false,din,hora,fun=false}){
  if(!X||X.falta||!X.camps||!X.camps.length)return'';
  const n=esc(X.n),f=ultimoFreio(F,X.n);
  const P=planoFreio(X,trava,cot);
  const novo=freia?'':`<p class="cnote">O script que está na tua conta ainda não tem o freio. O botão abaixo gera e copia o novo: no Google Ads, abre <b>Scripts</b>, edita o do ZenSpy, apaga tudo, cola e salva. <button type="button" class="kbtn" data-agera>🔑 gerar e copiar o script novo</button></p>`;
  const conf=(extra='')=>P?`<div class="gcconf" data-fconf="${n}" hidden><p><b>O script vai pausar sozinho</b> ${esc(lst(P.campanhas))} se o prejuízo, contando de hoje, chegar a <b>${esc(din(P.limite,P.moeda))}</b>${P.sug?' (a régua do Piloto: 3 metas de CPA sem venda; dá pra mudar a trava no passo 4)':' (a tua trava do Piloto)'}.${fun?' Também pausa a campanha cuja página ou link de afiliado ficar fora do ar em 2 conferências seguidas.':''}${extra}</p>
  <p class="cnote">Prejuízo = gasto menos vendas × ${esc(din(P.comissao,P.moeda))} de comissão. Venda que a rede ainda não mandou pro Google não conta, então o freio pode pausar antes de uma venda atrasada aparecer. Ele só pausa: pra voltar, é só ativar no Google Ads. Pra olhar de hora em hora, no Google Ads abre <b>Scripts</b> e põe o do ZenSpy pra rodar de hora em hora.</p>${novo}
  <p class="kcsv"><button type="button" class="kbtn on" data-fok="${n}">Ligar o freio</button> <button type="button" class="kbtn" data-fnao>agora não</button></p></div>`:'';
  if(f&&f.estado==='armado'){
    const p=f.perda==null||f.perda===''?null:+f.perda;
    const pd=p==null?' O script ainda não conferiu: confere na próxima execução.':p<=0?` Desde ${dm(f.desde)}, sem prejuízo.`:` Prejuízo desde ${dm(f.desde)}: ${din(p,f.moeda)}.`;
    const q=f.conferido_em?` Conferido ${hora(f.conferido_em)}.`:'';
    const lig=`<p class="gfreio on">🛑 Freio ligado: o script pausa sozinho ${esc(lst(f.campanhas||[]))} se o prejuízo chegar a <b>${esc(din(+f.limite,f.moeda))}</b>${fun?' ou se a página ou o link de afiliado ficar fora do ar 2 vezes seguidas':''}.${esc(pd+q)} <button type="button" class="kbtn" data-fdesl="${esc(String(f.id))}">desligar</button></p>`;
    // campanha nova do produto (outro país, por exemplo) que ainda não está no freio
    const fora=foraDoFreio(f,X.camps);
    if(!fora.length||!P)return lig;
    return`${lig}<p class="gfreio">${fora.length===1?`A campanha "${esc(fora[0])}" ainda está fora do freio.`:`${fora.length} campanhas do produto ainda estão fora do freio.`} <button type="button" class="kbtn" data-fliga="${n}">pôr no freio</button></p>${conf(' O prejuízo volta a contar de hoje, com todas as campanhas juntas.')}`;
  }
  if(!P)return'';
  const fu=f&&f.estado==='disparou'&&/^funil:(pagina|link)/.exec(String(f.resposta||''));
  const disp=fu?`<p class="gfreio p">⛔ Em ${esc(dm(String(f.disparou_em||'').slice(0,10)))}, ${fu[1]==='pagina'?'a página':'o link de afiliado'} de uma campanha do produto ficou fora do ar em 2 conferências seguidas e o freio pausou essa campanha. Depois de arrumar, ativa no Google Ads e liga o freio outra vez.</p>`:f&&f.estado==='disparou'?`<p class="gfreio p">⛔ O freio pausou ${esc(lst(f.campanhas||[]))} em ${esc(dm(String(f.disparou_em||'').slice(0,10)))}: o prejuízo chegou a ${esc(din(+f.perda,f.moeda))} (trava de ${esc(din(+f.limite,f.moeda))}). Se for testar de novo, ativa no Google Ads e liga o freio outra vez.</p>`:'';
  return`${disp}<p class="kcsv gcbt"><button type="button" class="kbtn" data-fliga="${n}">🛑 ${f?'Ligar o freio de novo':'Ligar o freio automático'}</button></p>${conf()}`;
}
// campanhas do produto que o freio armado não cobre
export function foraDoFreio(f,camps){const t=new Set((f&&f.campanhas)||[]);return(camps||[]).filter(c=>!t.has(c))}

// demo: um freio ligado sem prejuízo e um que já pausou, pra mostrar os dois estados
export function demoFreios(nomes,camps,hoje=new Date()){
  const d=i=>new Date(hoje.getTime()-i*864e5).toISOString(),[a,,c]=nomes||[],F=[];
  if(a&&camps[a])F.push({id:1,produto:a,campanhas:[camps[a]],limite:150,comissao:90,moeda:'USD',desde:d(5).slice(0,10),estado:'armado',perda:-118,conferido_em:new Date(hoje.getTime()-40*6e4).toISOString()});
  if(c&&camps[c])F.push({id:2,produto:c,campanhas:[camps[c]],limite:150,comissao:90,moeda:'USD',desde:d(8).slice(0,10),estado:'disparou',perda:156,conferido_em:new Date(hoje.getTime()-3*36e5).toISOString(),disparou_em:new Date(hoje.getTime()-3*36e5).toISOString()});
  return F;
}
