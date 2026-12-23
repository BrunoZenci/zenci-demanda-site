// O mesmo produto paga mais em outra rede (ideia 114): a faixa da conta sabe por qual rede o assinante vende cada
// produto (o funil do Script segue o link de afiliado até o host da rede; sem isso, a única oferta listada) e quanto
// ganha por venda (a comissão do Piloto; sem ela, a da oferta dessa rede). O robô do ZenSpy lê a mesma oferta em
// várias redes (meta.ofertas). Quando outra rede paga 10%+ a mais pela mesma venda, sem proibir anunciar no nome do
// produto e sem valer menos por clique (comissão x conversão publicada), a faixa mostra quanto isso daria no mês com
// as vendas da conta, a mensagem pronta pro gerente atual cobrir o valor e o passo a passo da troca. É dinheiro a mais
// com o mesmo gasto no Google. Só lê o que já está no painel; não muda nada na conta nem no link.
import {esc,fmt} from './util.js';

// host do link de afiliado -> rede (o funil grava o host onde o link termina)
const HOSTS=[[/(^|\.)clickbank\.net$|(^|\.)clkbank\.com$/,'ClickBank'],[/(^|\.)buygoods\.com$/,'BuyGoods'],[/(^|\.)maxweb\.com$|(^|\.)mxweb\.com$/,'MaxWeb'],
  [/(^|\.)digistore24\.com$/,'Digistore24'],[/(^|\.)smartadv\.com$|(^|\.)smartadvertising\.com$/,'SmartAdv'],[/(^|\.)mediascalers\.com$/,'MediaScalers']];
const norm=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]+/g,'');
export function redeDoHost(h){
  h=String(h||'').toLowerCase().replace(/^https?:\/\//,'').split(/[/?#:]/)[0];
  for(const[re,r]of HOSTS)if(re.test(h))return r;
  return'';
}
// proíbe anunciar no nome do produto: não serve pra campanha de review (palavra com o nome)
const SEMNOME=/brand\s*bid|brand\s*terms|trademark|nome do produto|marca/i;

// ofertas do produto, uma por rede (a principal do meta entra se não estiver na lista), a maior comissão de cada rede
export function ofertasDoProduto(m){
  m=m||{};const L=[...(Array.isArray(m.ofertas)?m.ofertas:[])];
  if(m.plataforma&&!L.some(o=>o&&norm(o.plataforma)===norm(m.plataforma)))L.unshift({plataforma:m.plataforma,payout:m.payout,conversao:m.conversao,restricoes:m.restricoes});
  const P={};
  for(const o of L){
    if(!o||!o.plataforma)continue;const k=norm(o.plataforma),pay=+o.payout||0;
    if(!(pay>0))continue;
    if(!P[k]||pay>P[k].payout)P[k]={rede:String(o.plataforma),payout:pay,conv:+o.conversao||0,rest:String(o.restricoes||''),aprov:/approval|aprova/i.test(String(o.visibilidade||''))};
  }
  return Object.values(P);
}

// itens = produtos da conta ({n, tot:{custo,vendas}, com, camps}); redeDe(n) = rede pelo funil; metaDe(n) = S.meta[n]
export function lerOutraRede(itens,{redeDe=()=>'',metaDe=()=>({}),dias=14}={}){
  const R=[];
  for(const x of itens||[]){
    if(!x||!x.n||!x.tot||!(x.tot.custo>0))continue;
    const O=ofertasDoProduto(metaDe(x.n));if(O.length<2)continue;
    let rede=redeDe(x.n)||'';
    const cur=rede?O.find(o=>norm(o.rede)===norm(rede)):null;
    if(rede&&!cur)rede='';
    const atual=+x.com>0?+x.com:cur?cur.payout:0;if(!(atual>0))continue;
    const conv0=cur?cur.conv:0;
    const C=O.filter(o=>(!rede||norm(o.rede)!==norm(rede))&&o.payout>=atual*1.1&&o.payout-atual>=10)
      .filter(o=>!SEMNOME.test(o.rest))
      .filter(o=>!(conv0>0&&o.conv>0&&o.conv*o.payout<conv0*atual))   // vale menos por clique: fica
      .sort((a,b)=>b.payout-a.payout);
    if(!C.length)continue;
    const b=C[0],v=+x.tot.vendas||0,dif=b.payout-atual;
    R.push({n:x.n,rede,atual,melhor:b,dif,pct:Math.round(dif/atual*100),vendas:Math.round(v*10)/10,
      mes:v>0?Math.round(v*dif*30/dias):0,conv0,dias,camp:(x.camps||[])[0]||''});
  }
  return R.sort((a,b)=>b.mes-a.mes||b.dif-a.dif).slice(0,3);
}

const us=v=>`US$ ${fmt(Math.round(v))}`;
const pc=v=>String(Math.round(v*10)/10).replace('.',',');
// mensagem curta, em inglês, pro gerente da rede atual cobrir o valor (só com venda na conta: é o que dá força ao pedido)
export function msgCobrir(r,{pais='',nome=''}={}){
  const v=Math.round(r.vendas);
  return['Hi,','',
    `I'm promoting ${r.n} on Google Search${pais?` (${pais})`:''} and made ${v} ${v===1?'sale':'sales'} in the last ${r.dias} days through your network.`,
    `The same offer is listed at ${us(r.melhor.payout).replace('US$ ','$')} per sale on ${r.melhor.rede}, and I'm getting ${us(r.atual).replace('US$ ','$')} here.`,
    `Could you match ${us(r.melhor.payout).replace('US$ ','$')} so I keep sending this traffic to you?`,'',
    nome?`Thanks,\n${nome}`:'Thanks!'].join('\n');
}

const PAIS={US:'United States',GB:'United Kingdom',CA:'Canada',AU:'Australia',NZ:'New Zealand',IE:'Ireland'};
const paisDe=c=>{const m=/·\s*([A-Z]{2})\s*$/.exec(String(c||''));return m&&PAIS[m[1]]?PAIS[m[1]]:''};
function linha(r,{nome}){
  const b=r.melhor;
  const hoje=r.rede?`Você vende pela ${esc(r.rede)} a ${esc(us(r.atual))} por venda`:`Tua comissão é de ${esc(us(r.atual))} por venda`;
  const ganho=r.mes>0?` Com ${esc(fmt(r.vendas))} ${r.vendas===1?'venda':'vendas'} nos últimos ${r.dias} dias, seriam uns <b>${esc(us(r.mes))} a mais por mês</b>, com o mesmo gasto no Google.`
    :' Ainda sem venda nesta campanha: cada venda pagaria isso a mais, e o teste se paga com menos vendas.';
  const obs=[b.aprov?`lá a oferta pede aprovação do gerente`:'',b.conv>0&&r.conv0>0?`a ${esc(b.rede)} publica conversão de ${esc(pc(b.conv))}% contra ${esc(pc(r.conv0))}%`:''].filter(Boolean);
  const msg=r.rede&&r.vendas>=1?msgCobrir(r,{pais:paisDe(r.camp),nome}):'';
  const passos=`<details class="gpex"><summary>Como trocar sem perder venda</summary><ol>
   <li>${b.aprov?`Pede aprovação na ${esc(b.rede)} (a mensagem pro gerente fica no produto) e pega`:`Pega na ${esc(b.rede)}`} o teu link de afiliado dessa oferta.</li>
   <li>Troca o link do botão na tua página e sobe de novo.</li>
   <li>Põe o postback da ${esc(b.rede)} na Ponte de conversões, pra venda continuar voltando pro Google.</li>
   <li>Atualiza a comissão no Piloto do produto pra ${esc(us(b.payout))}: a meta, o freio e o acelerador passam a usar o valor novo.</li>
   <li>No dia seguinte, o script confere se o link novo chega na oferta e avisa se a página ainda leva pro checkout velho.</li></ol></details>`;
  return`<li class="gpol a">💵 <b>${esc(r.n)}</b>: ${hoje}; na <b>${esc(b.rede)}</b> o mesmo produto paga <b>${esc(us(b.payout))}</b> (+${esc(fmt(r.pct))}%).${ganho}${obs.length?` <small>${obs.join('; ')}.</small>`:''}
   ${msg?`<p class="kcsv gcbt"><button type="button" class="kbtn" data-cp="${esc(msg)}">✉ copiar pedido pro gerente da ${esc(r.rede)}</button></p>`:''}${passos}</li>`;
}
export function outraRedeH(L,{ex=false,nome=''}={}){
  if(!L||!L.length)return'';
  return`<div class="ggeob gorede"><p class="gctit"><b>💵 ${L.length===1?'Um produto teu paga mais':`${L.length} produtos teus pagam mais`} em outra rede</b></p><ul>${L.map(r=>linha(r,{nome})).join('')}</ul>
  <p class="cnote">Da oferta que o robô do ZenSpy leu em cada rede na última coleta e da rede que o script viu no teu link${ex?' (aqui é um exemplo)':''}. Antes de trocar, dá pra pedir pro gerente atual cobrir o valor: quem já vende costuma conseguir. Comissão muda: confere na rede antes. Checkout novo pode mexer na conversão por uns dias, então troca um produto por vez e acompanha 3 dias. Só a oferta que deixa anunciar no nome do produto entra aqui.</p></div>`;
}
