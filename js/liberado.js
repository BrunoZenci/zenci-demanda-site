// Liberado pra quem começa (ideia 149). Quem não tem histórico costuma travar antes do primeiro clique: escolhe um
// produto, a oferta pede aprovação do gerente, o gerente pede resultado que ele ainda não tem, e o teste nunca sai.
// Aqui, com as ofertas que o robô lê em cada rede (meta.ofertas, campo visibilidade):
// - quando a oferta pede aprovação numa rede e está aberta em outra, o ZenSpy manda começar pela aberta e pedir
//   a outra depois da primeira venda (com venda na mão o gerente aprova mais fácil);
// - quando só existe com aprovação, a escolha pesa um pouco menos pra quem começa e o card avisa pra mandar a
//   mensagem de quem está começando antes de gastar.
// "Aberta" quer dizer só que o robô não viu pedido de aprovação na oferta: a rede ainda pede a conta de afiliado,
// e na ClickBank alguns produtores pedem pré-aprovação (support da ClickBank: "Some sellers require affiliates to
// be pre-approved"). Por isso o texto fala em "sem pedido de aprovação listado", nunca em garantia.
import {ofertasDoProduto} from './outrarede.js?v=2';

const SEMNOME=/brand\s*bid|brand\s*terms|trademark|nome do produto|marca/i;
// {k:'troca', livre, presa} | {k:'gerente', redes} | null
export function liberado(m){
  const O=ofertasDoProduto(m||{});
  const presas=O.filter(o=>o.aprov);if(!presas.length)return null;
  const livres=O.filter(o=>!o.aprov&&!SEMNOME.test(o.rest)).sort((a,b)=>b.payout-a.payout);
  const presa=[...presas].sort((a,b)=>b.payout-a.payout)[0];
  if(livres.length)return{k:'troca',livre:livres[0],presa};
  return{k:'gerente',redes:presas.map(o=>o.rede)};
}
// só pede aprovação: a 1ª venda pode esperar o gerente; com outra rede aberta, não perde nada
export const pesoLib=l=>l&&l.k==='gerente'?.85:1;
const us=v=>`US$ ${Math.round(v)}`;
export function motivoLib(l){
  if(!l)return'';
  if(l.k==='troca'){
    const a=l.livre,p=l.presa,menos=p.payout>a.payout;
    if(!menos)return`Começa pela ${a.rede}: lá a oferta não lista pedido de aprovação, paga ${us(a.payout)} por venda e você pega o link hoje. Na ${p.rede} ela pede aprovação do gerente.`;
    return`Começa pela ${a.rede}: lá a oferta não lista pedido de aprovação e você pega o link hoje (paga ${us(a.payout)} por venda; a ${p.rede} paga ${us(p.payout)}, mas pede aprovação do gerente). Depois da primeira venda, com resultado pra mostrar, pede a da ${p.rede}.`;
  }
  return`Pede aprovação do gerente na ${l.redes.join(', ')}. Quem está começando ainda não tem venda pra mostrar: manda a mensagem pronta de quem está começando antes de gastar, e só monta a campanha com o link liberado.`;
}
