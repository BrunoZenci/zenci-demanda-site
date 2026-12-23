// Lance pelo valor real da comissão (ideia 100): as vendas que voltam pelo postback (69) já sobem pro Google com a
// comissão de cada pedido (pote de 6 paga mais que pote de 1). Quando as comissões variam bastante e uma campanha já
// tem vendas suficientes, a faixa da conta mostra que dá pra trocar o lance de "Maximizar conversões" (qualquer venda
// vale igual) por "Maximizar valor de conversão" com ROAS desejado, e o Google passa a buscar quem compra o pacote
// maior. Calcula o ROAS desejado pela campanha (vendas dos 14 dias × comissão média dos 30 dias ÷ gasto), com folga de
// 10%, e só sugere quando a campanha já se paga. Só avisa e mostra o caminho; não muda nada na conta.
// Fontes: support.google.com/google-ads/answer/15099424 (lance por valor) e answer/6268637 (ROAS desejado: pede
// histórico de conversões com valor).
import {esc} from './util.js';

const DIA=864e5;
const valido=v=>v&&!v.reemb_em&&v.estado!=='falhou'&&+v.valor>0;
// vendas da conta (gestor_vendas) + linhas 'camp' do Script -> sugestão ou null
export function lerValor(vendas,rows,{hoje=new Date(),metas=[]}={}){
  const t30=hoje.getTime()-30*DIA,V=(vendas||[]).filter(v=>valido(v)&&new Date(v.hora).getTime()>=t30).map(v=>+v.valor).sort((a,b)=>a-b);
  if(V.length<15)return null;
  const q=p=>V[Math.min(V.length-1,Math.floor(p*(V.length-1)))],p25=q(.25),p75=q(.75),med=q(.5);
  if(!(p25>0)||p75/p25<1.5)return null;   // comissão quase fixa: lance por valor não muda nada
  const media=V.reduce((a,b)=>a+b,0)/V.length;
  const C={};let ult='';
  for(const r of rows||[])if(r.rel==='camp'&&r.dia>ult)ult=r.dia;
  if(!ult)return null;
  const de=new Date(new Date(ult+'T12:00:00Z').getTime()-13*DIA).toISOString().slice(0,10);
  for(const r of rows||[]){
    if(r.rel!=='camp'||r.dia<de||r.dia>ult)continue;
    const c=C[r.campanha]||(C[r.campanha]={campanha:r.campanha,custo:0,conv:0,moeda:r.moeda||'USD'});
    c.custo+=+r.custo||0;c.conv+=+r.conv||0;
  }
  const top=Object.values(C).filter(c=>c.conv>=8&&c.custo>0).sort((a,b)=>b.conv-a.conv)[0];
  if(!top)return null;
  const roas=top.conv*media/top.custo;
  if(roas<1.15)return null;   // ainda não se paga com folga: primeiro acertar o custo por venda
  const alvo=Math.max(100,Math.floor(roas*9)*10);
  return{n:V.length,min:V[0],max:V[V.length-1],med,media,campanha:top.campanha,conv:top.conv,custo:top.custo,moeda:top.moeda,roas,alvo,meta:(metas||[]).some(m=>m.campanha===top.campanha)};
}
export function valorH(X,{ex=false,din=(v,m)=>(m||'US$')+' '+Math.round(v)}={}){
  if(!X)return'';
  const d=v=>esc(din(v,X.moeda));
  return`<div class="ggeob gvalor"><p class="gctit"><b>💰 Tuas vendas não valem igual: dá pra o Google buscar quem compra o pacote maior</b></p>
  <p>Nas ${esc(String(X.n))} vendas dos últimos 30 dias, a comissão foi de ${d(X.min)} a ${d(X.max)} (metade pagou ${d(X.med)} ou mais). Hoje o lance busca qualquer venda. Na <b>${esc(X.campanha)}</b>, com ${esc(String(Math.round(X.conv)))} vendas em 14 dias, a comissão volta ${esc(String(Math.round(X.roas*100)))}% do gasto.</p>
  <p class="cnote">No Google Ads, abre a campanha <b>${esc(X.campanha)}</b> → <b>Configurações</b> → <b>Lances</b>, troca pra <b>Maximizar valor de conversão</b>, marca <b>Definir um ROAS desejado</b> e põe <b>${esc(String(X.alvo))}%</b> (o que ela já faz, com 10% de folga). Troca só nessa campanha e espera 2 semanas antes de mexer de novo: nos primeiros dias o Google aprende e o custo oscila.${X.meta?' A meta de CPA automática do ZenSpy para de mexer nessa campanha depois da troca.':''}</p>
  <p class="cnote">Das vendas que a rede devolveu e do gasto da campanha${ex?' (aqui é um exemplo)':''}. Se a comissão não varia (um pacote só), o lance por valor não muda nada e este aviso não aparece.</p></div>`;
}
// demo: comissões de pote de 1, 3 e 6 nos últimos 30 dias
export function demoValor(hoje=new Date()){
  const V=[],h=i=>new Date(hoje.getTime()-(i+1)*DIA*1.4).toISOString(),P=[45,120,210,120,45,210,120,210,45,120,210,120,45,210,120,210,45,210,120,210];
  P.forEach((v,i)=>V.push({valor:v,hora:h(i),estado:'subiu',reemb_em:null}));
  return V;
}
