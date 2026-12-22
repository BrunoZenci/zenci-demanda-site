// Acelerador automático (ideia 79): quando a ordem do dia diz "pode escalar", o assinante liga o acelerador da campanha
// com um teto de orçamento diário. O Script v13 da conta (SO_LER = false), 1x por dia, sobe o orçamento em até 20% (10%
// em conta nova) quando cada um dos 3 últimos dias completos teve venda com custo por venda dentro da meta, a campanha
// perde busca por orçamento e o último aumento foi há 3+ dias. Nunca passa do teto, nunca baixa, nunca ativa nada.
// Só liga com o freio de prejuízo armado no produto: se o teste virar, o freio pausa como sempre.
// Ligado com config acelAuto, depois de supabase/gestor_acelerador.sql e da função zenspy-gestor nova.
import {esc} from './util.js';
import {CPA_PCT} from './plano.js?v=16';

export const TETO_X=2;   // teto sugerido: o dobro do orçamento de hoje (o assinante muda antes de ligar)
const r2=x=>Math.round(x*100)/100;
const dm=d=>d?`${String(d).slice(8,10)}/${String(d).slice(5,7)}`:'';

// o acelerador que vale pra campanha: o mais novo
export function acelDe(A,camp){return(A||[]).filter(a=>a.campanha===camp).reduce((a,b)=>!a||+b.id>+a.id?b:a,null)}
// script da conta já acelera? (v13 ou mais novo, aplicando)
export function scriptAcelera(rows){
  const e=(rows||[]).filter(r=>r.rel==='env').reduce((a,r)=>!a||r.em>a.em?r:a,null);
  const v=String(e&&e.corresp||'');
  return/^v(1[3-9]|[2-9]\d|\d{3,})(\D|$)/.test(v)&&/aplica/.test(v);
}
// orçamento diário mais recente da campanha (linhas 'camp' do script)
export function orcamentoDe(rows,camp){
  const L=(rows||[]).filter(r=>r.rel==='camp'&&r.campanha===camp&&+r.orc>0);
  if(!L.length)return null;
  return+L.reduce((a,r)=>String(r.dia)>String(a.dia)?r:a).orc;
}
// freio armado cobrindo a campanha?
export const freioCobre=(F,n,camp)=>(F||[]).some(f=>f.produto===n&&f.estado==='armado'&&(f.campanhas||[]).includes(camp));

// o que vai pro banco quando liga: meta (CPA) e teto na moeda da conta. Só produto com 1 campanha (orçamento é por campanha).
export function planoAcel(X,{rows,teto=0,cot=1}={}){
  if(!X||X.falta||!X.camps||X.camps.length!==1||!(X.com>0)||!(cot>0))return null;
  const camp=X.camps[0],orc=orcamentoDe(rows,camp);if(!orc)return null;
  const passo=X.O&&X.O.ac&&X.O.ac.tipo==='orcamento'&&X.O.ac.pct===.1?.1:.2;
  const t=teto>0?r2(teto):r2(orc*TETO_X);
  if(!(t>orc))return null;
  return{produto:String(X.n).slice(0,120),campanha:String(camp).slice(0,255),meta:r2(X.com*CPA_PCT*cot),teto:t,passo,moeda:X.moeda||'USD',orc};
}

// linha do acelerador na faixa da conta (debaixo do produto)
export function acelH(X,{A,F,rows,cot=1,acelera=false,din,hora}){
  if(!X||X.falta||!X.camps||X.camps.length!==1)return'';
  const camp=X.camps[0],a=acelDe(A,camp),n=esc(X.n);
  if(a){
    const pc=Math.round((+a.passo||.2)*100);
    const ult=a.ultimo_em?` Último aumento em ${dm(a.ultimo_em)}${a.orcamento?`, pra ${din(+a.orcamento,a.moeda)}`:''}${+a.subidas>1?` (${a.subidas} aumentos desde ${dm(a.desde)})`:''}.`:' Ainda não subiu.';
    const vis=a.conferido_em?` Conferido ${hora(a.conferido_em)}${a.resposta?`: ${String(a.resposta).replace(/(\d{4})-(\d{2})-(\d{2})/g,'$3/$2')}`:'.'}`:' O script confere na próxima execução do dia.';
    const teto=a.orcamento&&+a.orcamento>=+a.teto-.005?' Chegou no teto: pra crescer mais, sobe o teto ou leva pro próximo país.':'';
    const novo=acelera?'':` <span class="cnote">O script que está na tua conta ainda não tem o acelerador: gera o novo e cola no lugar do antigo.</span> <button type="button" class="kbtn" data-agera>🔑 gerar e copiar o script novo</button>`;
    return`<p class="gacel on">📈 Acelerador ligado: o script sobe o orçamento de "${esc(camp)}" em até ${pc}% quando os 3 últimos dias vendem dentro da meta de <b>${esc(din(+a.meta,a.moeda))}</b> por venda, até <b>${esc(din(+a.teto,a.moeda))}</b> por dia.${esc(ult+teto+vis)} <button type="button" class="kbtn" data-xdesl="${esc(String(a.id))}">desligar</button>${novo}</p>`;
  }
  if(!X.O||X.O.c!=='e')return'';   // só oferece quando a ordem do dia já diz que pode escalar
  if(!freioCobre(F,X.n,camp))return`<p class="gacel">📈 Dá pra deixar o script subir o orçamento sozinho enquanto vender dentro da meta. Antes, liga o 🛑 freio de prejuízo do produto: ele segura se o teste virar.</p>`;
  const P=planoAcel(X,{rows,cot});if(!P)return'';
  const pc=Math.round(P.passo*100);
  return`<p class="kcsv gcbt"><button type="button" class="kbtn" data-xliga="${n}">📈 Ligar o acelerador</button></p>
  <div class="gcconf" data-xconf="${n}" hidden><p><b>O script vai subir sozinho</b> o orçamento de "${esc(P.campanha)}" (hoje ${esc(din(P.orc,P.moeda))} por dia) em até ${pc}% de cada vez, no máximo a cada 3 dias, só quando cada um dos 3 últimos dias tiver venda com custo por venda até <b>${esc(din(P.meta,P.moeda))}</b> e a campanha estiver perdendo busca por falta de orçamento.</p>
  <p><label>Teto por dia <input type="number" min="${esc(String(Math.ceil(P.orc+1)))}" step="1" value="${esc(String(P.teto))}" data-xteto="${n}" aria-label="Teto do orçamento diário"> ${esc(P.moeda)}</label></p>
  <p class="cnote">Ele nunca passa do teto, nunca baixa e nunca ativa campanha pausada. O freio de prejuízo continua ligado. Pra parar, é só desligar aqui ou mudar o orçamento no Google Ads (o acelerador segue a partir do valor novo).${pc===10?' Conta nova: sobe 10% por vez, porque mudar o gasto de uma vez costuma chamar revisão.':''}</p>${acelera?'':`<p class="cnote">O script que está na tua conta ainda não tem o acelerador. O botão abaixo gera e copia o novo: no Google Ads, abre <b>Scripts</b>, edita o do ZenSpy, apaga tudo, cola e salva. <button type="button" class="kbtn" data-agera>🔑 gerar e copiar o script novo</button></p>`}
  <p class="kcsv"><button type="button" class="kbtn on" data-xok="${n}">Ligar o acelerador</button> <button type="button" class="kbtn" data-xnao>agora não</button></p></div>`;
}

// demo: o acelerador do primeiro produto (o que pode escalar), que subiu há 2 dias e espera o próximo aumento
export function demoAcel(nomes,camps,hoje=new Date()){
  const d=i=>new Date(hoje.getTime()-i*864e5).toISOString().slice(0,10),a=(nomes||[])[0];
  if(!a||!camps[a])return[];
  return[{id:1,produto:a,campanha:camps[a],meta:90,teto:200,passo:.2,moeda:'USD',desde:d(9),estado:'armado',ultimo_em:d(2),orcamento:100,subidas:2,
    conferido_em:new Date(hoje.getTime()-5*36e5).toISOString(),resposta:`Subiu em ${d(2)}: espera 3 dias antes do próximo aumento.`}];
}
