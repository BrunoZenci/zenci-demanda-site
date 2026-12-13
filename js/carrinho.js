// Sinal de venda perto do checkout. Ninguém de fora vê quantas pessoas chegam no carrinho de um produto:
// isso só o produtor e a rede veem. O mais perto que dá pra mostrar sem inventar é a conversão que a
// própria rede publica (Digistore24: conversão do carrinho; MaxWeb, BuyGoods, Scaleo: conversão da oferta)
// e quantos clientes do ZenSpy estão testando o produto (testes.js).
import {ofertas,sinalTxt as sinalBase} from './stats.js?v=14';
import {nf} from './util.js';

const CARRINHO=/carrinho|cart/i;
export const ehCarrinho=o=>!!o&&CARRINHO.test(String(o.sinal_nome||''));

// melhor conversão publicada entre as ofertas do produto: {pct, plataforma, carrinho}
export function convRede(m){
  if(!m)return null;
  const L=[...ofertas(m),{plataforma:m.plataforma,conversao:m.conversao,sinal_nome:m.sinal_nome}]
    .filter(o=>o&&o.conversao!=null&&+o.conversao>0&&+o.conversao<100);
  if(!L.length)return null;
  const o=L.reduce((a,b)=>+b.conversao>+a.conversao?b:a);
  return{pct:+o.conversao,plataforma:o.plataforma||'',carrinho:ehCarrinho(o)};
}
export const convTxt=c=>c.carrinho?`🛒 carrinho converte ${nf(c.pct)}%`:`📈 conversão ${nf(c.pct)}% na rede`;
export const convTit=c=>c.carrinho
  ?`Conversão do carrinho que a ${c.plataforma||'rede'} publica: de cada 100 pessoas que chegam no checkout, quantas compram. Número da rede, não do ZenSpy.`
  :`Conversão que a ${c.plataforma||'rede'} publica pra essa oferta. Número da rede, não do ZenSpy: quantas pessoas chegam no carrinho só o produtor vê.`;
// conversao "forte" pro destaque: 3% ou mais
export const convForte=c=>!!c&&c.pct>=3;

// texto do sinal de venda que entende a conversão do carrinho (sem ela, "EPC US$ 4,2" ficaria errado)
export const sinalTxt=m=>m&&ehCarrinho(m)?`Carrinho converte ${nf(m.sinal_venda)}%`:sinalBase(m);
export const sinalOferta=o=>o.sinal_venda==null?'':ehCarrinho(o)?`carrinho converte ${nf(o.sinal_venda)}%`:o.sinal_nome==='Gravity'?`gravity ${nf(o.sinal_venda,1)}`:`EPC US$ ${nf(o.sinal_venda)}`;
