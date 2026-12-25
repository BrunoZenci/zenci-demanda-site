// Recurso de preço do anúncio (price asset): os pacotes da ficha do produtor (1, 3, 6 frascos) aparecem como cartões
// com o preço embaixo do anúncio de pesquisa. Quem clica já viu quanto custa, então o clique chega mais perto da compra.
// Regras do Google (support.google.com/google-ads/answer/7065415 e support.google.com/adspolicy/answer/7048464):
// mínimo de 3 itens, cabeçalho e descrição até 25 caracteres, sem preço nem promoção no cabeçalho ou na descrição
// ("Sale", "Free shipping"), URL no mesmo domínio do anúncio, preço igual ao do destino (Oferta indisponível).
// Tipo "Níveis de produto" (Product tiers): o cabeçalho é o nível (1 frasco, 3 frascos) e a descrição fala desse nível.
// O arquivo do Editor não leva esse recurso (as colunas de preço não estão confirmadas): o assinante cria na conta.
import {esc} from './util.js';
import {limparDados} from './pagina.js?v=47';
import {IDIOMA_ADS} from './idioma/anuncio.js?v=2';

export const LIM_PRECO=25;
const TX={
  en:{h:q=>q===1?'1 Bottle':`${q} Bottles`,d:q=>q===1?'Single bottle order':`${q}-bottle package`},
  es:{h:q=>q===1?'1 frasco':`${q} frascos`,d:q=>q===1?'Pedido de un frasco':`Paquete de ${q} frascos`},
  pt:{h:q=>q===1?'1 frasco':`${q} frascos`,d:q=>q===1?'Pedido de um frasco':`Pacote com ${q} frascos`},
  de:{h:q=>q===1?'1 Flasche':`${q} Flaschen`,d:q=>q===1?'Einzelne Flasche':`Paket mit ${q} Flaschen`},
  fr:{h:q=>q===1?'1 flacon':`${q} flacons`,d:q=>q===1?'Un seul flacon':`Lot de ${q} flacons`},
  it:{h:q=>q===1?'1 flacone':`${q} flaconi`,d:q=>q===1?'Un solo flacone':`Confezione da ${q} flaconi`}};
// holandês, sueco, dinamarquês e norueguês
TX.nl={h:q=>q===1?'1 flesje':`${q} flesjes`,d:q=>q===1?'Eén flesje':`Pakket van ${q} flesjes`};
TX.sv={h:q=>q===1?'1 burk':`${q} burkar`,d:q=>q===1?'En burk':`Paket med ${q} burkar`};
TX.da={h:q=>q===1?'1 flaske':`${q} flasker`,d:q=>q===1?'Én flaske':`Pakke med ${q} flasker`};
TX.no={h:q=>q===1?'1 flaske':`${q} flasker`,d:q=>q===1?'Én flaske':`Pakke med ${q} flasker`};
// idiomas que escrevem o decimal com vírgula (a ajuda do Google pede assim)
const VIRG=new Set(['es','pt','de','fr','it','nl','sv','da','no']);

// ok:false quando faltam pacotes com preço (o Google pede 3 ou mais)
export function recursoPreco(dados,idioma='en',url=''){
  const D=limparDados(dados||{}),P=D.pacotes;
  if(P.length<3)return{ok:false,n:P.length};
  const T=TX[idioma]?TX[idioma]:TX.en,id=TX[idioma]?idioma:'en';
  const u=/^https:\/\/\S+$/i.test(String(url||'').trim())?String(url).trim().replace(/#.*$/,'')+'#price':'';
  const itens=P.slice(0,8).map(p=>{const v=p.total.toFixed(2);return{h:T.h(p.q),d:T.d(p.q),preco:VIRG.has(id)?v.replace('.',','):v,url:u}})
    .filter(x=>x.h.length<=LIM_PRECO&&x.d.length<=LIM_PRECO);
  return itens.length>=3?{ok:true,itens,moeda:'USD',idioma:id,em:D.em}:{ok:false,n:itens.length};
}

export function textoPreco(R){
  if(!R||!R.ok)return'';
  return[`Recurso de preço (Níveis de produto, ${R.moeda}, sem qualificador):`,...R.itens.map(x=>`${x.h} | ${x.d} | ${x.preco}${x.url?' | '+x.url:''}`)].join('\n');
}

// prc: troca de preço que o monitor do produtor viu ({em}) ou null
export function caixaPreco(R,{prc=null,fmtData=x=>x}={}){
  const cp=(txt,rot)=>`<button type="button" class="kbtn" data-cp="${esc(txt)}">${rot}</button>`;
  if(!R)return'';
  if(!R.ok)return`<div class="kbox kpreco"><h4>Recurso de preço: os pacotes no anúncio</h4>
    <p>O Google mostra os pacotes com o preço embaixo do anúncio, mas pede pelo menos 3. ${R.n?`A ficha deste produto tem ${R.n} ${R.n===1?'pacote':'pacotes'} com preço.`:'O robô ainda não leu os preços deste produto.'} Põe os preços em <b>Ajustar dados</b>, na caixa da página aqui embaixo, e baixa a página: o recurso aparece aqui com os mesmos números.</p></div>`;
  const it=R.itens.map(x=>`<li><span><b>${esc(x.h)}</b> <small>${x.h.length}/${LIM_PRECO}</small><br>${esc(x.d)} <small>${x.d.length}/${LIM_PRECO}</small><br>US$ ${esc(x.preco)}</span><small>${cp([x.h,x.d,x.preco].join('\n'),'copiar')}</small></li>`).join('');
  const url=R.itens[0].url;
  return`<div class="kbox kpreco"><h4>Recurso de preço: os pacotes no anúncio ${cp(textoPreco(R),'copiar tudo')}</h4>
    <p>O Google mostra os pacotes com o preço em cartões embaixo do anúncio. Quem clica já viu quanto custa, então o clique chega mais perto da compra. No Google Ads: <b>Anúncios e recursos → Recursos → + → Preço</b>. Tipo <b>Níveis de produto</b>, idioma <b>${esc(IDIOMA_ADS[R.idioma]||'inglês')}</b>, moeda <b>${esc(R.moeda)}</b>, sem qualificador. Um item por pacote:</p>
    <ul class="cp">${it}</ul>
    <p class="cnote">${url?`URL de cada item: ${esc(url)} (a seção de preços da tua review).`:'URL de cada item: a tua página de review, na seção de preços (#price). Põe a URL no campo do arquivo do Editor, aqui em cima, e ela aparece aqui.'} O arquivo do Editor não leva esse recurso: cria direto na conta.</p>
    ${prc&&prc.em?`<p class="cnote">⚠ O produtor mexeu no preço em ${esc(fmtData(prc.em))}. Confere no checkout antes de criar.</p>`:''}
    <p class="cnote">O preço do cartão precisa ser o mesmo da tua página e do checkout de hoje, senão o Google reprova por oferta indisponível. Quando o produtor mudar o preço, troca aqui também. Não escreve "frete grátis", "promoção" nem preço no texto do cartão: o Google também reprova. Se o produtor cobra em outra moeda, troca a moeda e os valores.</p></div>`;
}
