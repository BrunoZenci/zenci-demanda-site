// Meta de CPA automática (ideia 80): quando a campanha do produto já vende dentro da comissão, o assinante liga a meta
// automática dela. O Script v15 da conta (SO_LER = false), 1x por dia, troca o lance pra CPA desejado com a meta no
// custo por venda dos 30 dias (com 5+ vendas abaixo da comissão) e depois, no máximo 1x a cada 7 dias, baixa a meta 10%
// rumo à meta final (60% da comissão) ou sobe 20% quando sobra margem com 30+ vendas. Nunca passa da comissão, nunca
// mexe em portfólio, ROAS ou campanha pausada, e respeita a meta que o assinante mudar à mão no Google Ads.
// A ajuda do Google recomenda começar a meta na média dos últimos 30 dias e julgar com 30+ conversões (answer 6268632).
// Só liga com o freio de prejuízo armado no produto. Ligado com config metaAuto, depois de supabase/gestor_meta.sql.
import {esc} from './util.js';
import {CPA_PCT} from './plano.js?v=42';

const r2=x=>Math.round(x*100)/100;
const dm=d=>d?`${String(d).slice(8,10)}/${String(d).slice(5,7)}`:'';

// a meta que vale pra campanha: a mais nova
export function metaDe(M,camp){return(M||[]).filter(a=>a.campanha===camp).reduce((a,b)=>!a||+b.id>+a.id?b:a,null)}
// script da conta já ajusta a meta? (v15 ou mais novo, aplicando)
export function scriptMeta(rows){
  const e=(rows||[]).filter(r=>r.rel==='env').reduce((a,r)=>!a||r.em>a.em?r:a,null);
  const v=String(e&&e.corresp||'');
  return/^v(1[5-9]|[2-9]\d|\d{3,})(\D|$)/.test(v)&&/aplica/.test(v);
}
const freioCobre=(F,n,camp)=>(F||[]).some(f=>f.produto===n&&f.estado==='armado'&&(f.campanhas||[]).includes(camp));
// já vende dentro da comissão nos 14 dias lidos? (o script confere de novo nos 30 dias antes de mexer)
export const vendeNaComissao=X=>!!(X&&X.tot&&X.tot.vendas>=3&&X.com>0&&X.tot.custo/X.tot.vendas<=X.com);

// o que vai pro banco quando liga: empate (comissão) e meta final na moeda da conta. Só produto com 1 campanha.
export function planoMeta(X,{cot=1}={}){
  if(!X||X.falta||!X.camps||X.camps.length!==1||!(X.com>0)||!(cot>0))return null;
  const empate=r2(X.com*cot),alvo=r2(X.com*CPA_PCT*cot);
  if(!(alvo>0&&alvo<empate))return null;
  return{produto:String(X.n).slice(0,120),campanha:String(X.camps[0]).slice(0,255),empate,alvo,moeda:X.moeda||'USD'};
}

// linha da meta automática na faixa da conta (debaixo do produto)
export function metaH(X,{M,F,cot=1,ajusta=false,din,hora}){
  if(!X||X.falta||!X.camps||X.camps.length!==1)return'';
  const camp=X.camps[0],m=metaDe(M,camp),n=esc(X.n);
  const novo=ajusta?'':` <span class="cnote">O script que está na tua conta ainda não ajusta a meta: gera o novo e cola no lugar do antigo.</span> <button type="button" class="kbtn" data-agera>🔑 gerar e copiar o script novo</button>`;
  if(m){
    const at=m.meta_atual?` Meta de hoje: <b>${esc(din(+m.meta_atual,m.moeda))}</b>${m.ultimo_em?`, mudada em ${esc(dm(m.ultimo_em))}${+m.mudancas>1?` (${esc(String(m.mudancas))} ajustes desde ${esc(dm(m.desde))})`:''}`:''}.`:' Ainda sem meta: ela entra quando a campanha tiver 5 vendas em 30 dias abaixo da comissão.';
    const vis=m.conferido_em?` Conferido ${esc(hora(m.conferido_em))}${m.resposta?`: ${esc(String(m.resposta).replace(/(\d{4})-(\d{2})-(\d{2})/g,'$3/$2'))}`:'.'}`:' O script confere na próxima execução do dia.';
    const fim=m.meta_atual&&+m.meta_atual<=+m.alvo+.005?' Chegou na meta final: daqui pra frente ele só segura.':'';
    return`<p class="gmeta on">🎯 Meta automática ligada em "${esc(camp)}": vai de onde a campanha está até <b>${esc(din(+m.alvo,m.moeda))}</b> por venda, nunca acima da comissão de ${esc(din(+m.empate,m.moeda))}.${at}${esc(fim)}${vis} <button type="button" class="kbtn" data-mdesl="${esc(String(m.id))}">desligar</button>${novo}</p>`;
  }
  if(!vendeNaComissao(X))return'';
  if(!freioCobre(F,X.n,camp))return`<p class="gmeta">🎯 Dá pra deixar o script cuidar da meta de CPA desta campanha sozinho. Antes, liga o 🛑 freio de prejuízo do produto: ele segura se o teste virar.</p>`;
  const P=planoMeta(X,{cot});if(!P)return'';
  return`<p class="kcsv gcbt"><button type="button" class="kbtn" data-mliga="${n}">🎯 Ligar a meta automática</button></p>
  <div class="gcconf" data-mconf="${n}" hidden><p><b>O script vai cuidar do lance</b> de "${esc(P.campanha)}" 1x por dia: com 5 vendas ou mais em 30 dias abaixo da comissão, troca pra <b>CPA desejado</b> com a meta no custo por venda desses 30 dias. Depois, no máximo 1x a cada 7 dias, baixa a meta 10% rumo a <b>${esc(din(P.alvo,P.moeda))}</b> por venda quando a semana vendeu perto dela, ou sobe 20% quando sobra margem com 30 vendas ou mais.</p>
  <p class="cnote">A meta nunca passa da comissão de ${esc(din(P.empate,P.moeda))}. Se você mudar a meta à mão no Google Ads, ele segue a partir da tua. Ele não mexe em estratégia de portfólio nem em campanha pausada, e o freio de prejuízo continua ligado. Com CPA desejado o Google pode gastar menos nos primeiros dias, enquanto aprende.</p>${ajusta?'':`<p class="cnote">O script que está na tua conta ainda não ajusta a meta. O botão abaixo gera e copia o novo: no Google Ads, abre <b>Scripts</b>, edita o do ZenSpy, apaga tudo, cola e salva. <button type="button" class="kbtn" data-agera>🔑 gerar e copiar o script novo</button></p>`}
  <p class="kcsv"><button type="button" class="kbtn on" data-mtok="${n}">Ligar a meta automática</button> <button type="button" class="kbtn" data-mnao>agora não</button></p></div>`;
}

// demo: meta automática do segundo produto que vende, baixada há 3 dias
export function demoMeta(nomes,camps,hoje=new Date()){
  const d=i=>new Date(hoje.getTime()-i*864e5).toISOString().slice(0,10),a=(nomes||[])[0];
  if(!a||!camps[a])return[];
  return[{id:1,produto:a,campanha:camps[a],empate:150,alvo:90,moeda:'USD',desde:d(16),estado:'armado',meta_atual:108,ultimo_em:d(3),mudancas:2,
    conferido_em:new Date(hoje.getTime()-5*36e5).toISOString(),resposta:`Mudou em ${d(3)}: espera 7 dias pra ver o efeito.`}];
}
