// Preço do anúncio que não bate com a página (ideia 98): o Script já manda todo dia os títulos e descrições dos
// anúncios responsivos (rel 'tit', Script v22). Aqui o ZenSpy confere cada texto com a ficha que o robô leu na página
// do produtor (e o que o assinante ajustou à mão na página que vende): preço em dólar, dias de garantia e % de
// desconto. Afiliado copia "Only $39/Bottle" ou "90-Day Money Back" de outro anunciante, o produtor muda o preço, e o
// anúncio fica dizendo o que a página não mostra: o Google reprova por oferta indisponível
// (support.google.com/adspolicy/answer/7048464) e quem clica esperando US$ 39 vê US$ 49 e não compra.
// A faixa da conta mostra o texto, o que a página diz e o texto corrigido (só o número muda). Com o Piloto que aplica,
// "✍️ Corrigir na conta" vira ação tipo 'titulo' (mesma troca da ideia 90); texto fixado só com o Script v25.
// Só confere o que dá pra conferir: preço em outra moeda, desconto sem preço cheio na ficha e garantia que a ficha
// não tem ficam de fora. Valor de economia ("Save $120"), de frete e de pedido mínimo ("over $100") não contam como preço.
import {esc,fmt} from './util.js';
import {limparDados,dadosDe} from './pagina.js?v=47';
import {titVivo} from './titfracos.js?v=10';

const MAX={H:30,D:90},MAX_ITENS=3,MAX_ADS=4;
const RE_PRECO=/(?:US\$|USD\s?|\$)\s?(\d{1,4}(?:[.,]\d{1,2})?)(?!\d)|(?<![\d.,])(\d{1,4}(?:[.,]\d{1,2})?)\s?(?:USD|US\$|\$)/gi;
const ECONOMIA=/\b(save|saving|savings|economize|economia|ahorr\w*|spar\w*|économis\w*|risparmi\w*)\s*(up\s+to\s+|até\s+|hasta\s+|bis\s+zu\s+)?$/i;
const DEPOIS=/^\s*(off\b|de desconto|de descuento|rabatt|de réduction|di sconto|shipping|s&h|frete|envío|versand|livraison|spedizione)/i;
const ACIMA=/\b(over|above|orders? of|more than|acima de|mais de|más de|ab|über|plus de|oltre)\s*$/i;
const ABAIXO=/\b(under|below|less than|menos de|abaixo de|unter|moins de|meno di|por menos de)\s*$/i;
const GAR=/guarantee|money.?back|refund|garantia|reembolso|garantía|devoluci|garantie|rückerstattung|remboursement|rimborso/i;
const RE_DIAS=/(?<!\d)(\d{2,3})[\s-]*(?:day|days|dias|días|tage|tagen|jours|giorni)\b/gi;
const RE_PCT=/(?<!\d)(\d{1,2})\s?%/g;
const OFF=/\boff\b|discount|desconto|descuento|rabatt|réduction|remise|sconto/i;

const num=s=>+String(s).replace(',','.');
const us=v=>`US$ ${v%1?v.toFixed(2):fmt(v)}`;
const perto=(x,v)=>Math.abs(x-v)<=Math.max(1,v*.02);
// número no mesmo jeito do original: com centavos só se o original tinha ou o valor tem
function igual(orig,v){
  const dec=/[.,]\d/.test(orig),vir=/,/.test(orig);
  const s=dec||v%1?v.toFixed(2):String(Math.round(v));
  return vir?s.replace('.',','):s;
}

// dados da página (ficha + ajuste) -> o que dá pra conferir, ou null
export function regua(D){
  if(!D)return null;
  const pg=D.pacotes.map(p=>p.pg),tot=D.pacotes.map(p=>p.total);
  if(!pg.length&&!D.dias)return null;
  const min=pg.length?Math.min(...pg):null;
  const pct=D.cheio&&min?Math.round((1-min/D.cheio)*100):null;
  return{pg,tot,min,max:pg.length?Math.max(...pg):null,cheio:D.cheio||null,dias:D.dias||null,pct,em:D.em||''};
}

// um texto do anúncio contra a régua -> {erros:[{k,t}], novo} (novo null quando não dá pra corrigir só o número)
export function conferirTexto(txt,R,tipo='H'){
  const s=String(txt||''),erros=[],troca=[];
  if(!R||!s)return{erros,novo:null};
  if(R.pg.length){
    const validos=[...R.pg,...R.tot,...(R.cheio?[R.cheio]:[])];
    for(const m of s.matchAll(RE_PRECO)){
      const bruto=m[1]||m[2],x=num(bruto),i=m.index,antes=s.slice(Math.max(0,i-24),i),depois=s.slice(i+m[0].length,i+m[0].length+14);
      if(!(x>0)||ECONOMIA.test(antes)||ACIMA.test(antes)||DEPOIS.test(depois))continue;
      if(ABAIXO.test(antes)){
        if(R.min<=x)continue;
        erros.push({k:'preco',x,v:R.min,abaixo:true,t:`diz abaixo de ${us(x)}; o frasco mais barato na página sai por ${us(R.min)}`});
        const novo=Math.ceil(R.min/10)*10+(Math.ceil(R.min/10)*10===R.min?10:0);
        troca.push({i:i+m[0].indexOf(bruto),n:bruto.length,por:igual(bruto,novo)});continue;
      }
      if(validos.some(v=>perto(x,v)))continue;
      const alvo=[...R.pg,...R.tot].reduce((a,v)=>Math.abs(v-x)<Math.abs(a-x)?v:a);
      erros.push({k:'preco',x,v:alvo,t:`diz ${us(x)}; na página o frasco sai por ${R.min===R.max?us(R.min):`${us(R.min)} a ${us(R.max)}`}`});
      troca.push({i:i+m[0].indexOf(bruto),n:bruto.length,por:igual(bruto,alvo)});
    }
  }
  if(R.dias&&GAR.test(s))for(const m of s.matchAll(RE_DIAS)){
    const x=+m[1];if(x===R.dias||x<14)continue;
    erros.push({k:'garantia',x,v:R.dias,t:`diz garantia de ${x} dias; o produtor dá ${R.dias}`});
    troca.push({i:m.index,n:m[1].length,por:String(R.dias)});
  }
  if(R.pct!=null&&OFF.test(s))for(const m of s.matchAll(RE_PCT)){
    const x=+m[1];if(x<=R.pct+2)continue;
    erros.push({k:'desconto',x,v:R.pct,t:`diz ${x}% de desconto; o maior desconto na página é ${R.pct}%`});
    troca.push(R.pct>=5?{i:m.index,n:m[1].length,por:String(R.pct)}:null);
  }
  if(!erros.length)return{erros,novo:null};
  if(troca.some(x=>!x))return{erros,novo:null};
  let novo=s;
  for(const x of[...troca].sort((a,b)=>b.i-a.i))novo=novo.slice(0,x.i)+x.por+novo.slice(x.i+x.n);
  return{erros,novo:novo!==s&&novo.length<=MAX[tipo]&&!/\|/.test(s+novo)?novo:null};
}

// linhas 'tit' + dadosDe(campanha) -> [{campanha, ad, itens:[{tipo,txt,fix,imp,erros,novo}], em, imp}]
export function lerPrecoErrado(rows,dadosDaCampanha){
  const G=new Map(),vist=new Set(),Rc=new Map();
  for(const r of rows||[]){
    if(r.rel!=='tit'||!r.txt)continue;
    const m=/^(\d{1,20})\|([HD])\|([01])$/.exec(String(r.corresp||''));if(!m)continue;
    const camp=String(r.campanha||''),k=`${camp}|${m[1]}|${m[2]}|${String(r.txt).toLowerCase()}`;
    if(vist.has(k))continue;vist.add(k);
    if(!Rc.has(camp))Rc.set(camp,regua(dadosDaCampanha(camp)));
    const R=Rc.get(camp);if(!R)continue;
    const c=conferirTexto(r.txt,R,m[2]);if(!c.erros.length)continue;
    const g=`${camp}|${m[1]}`;
    if(!G.has(g))G.set(g,{campanha:camp,ad:m[1],itens:[],em:R.em,imp:0});
    const x=G.get(g);x.itens.push({tipo:m[2],txt:String(r.txt),fix:m[3]==='1',imp:Math.max(0,+r.imp||0),erros:c.erros,novo:c.novo});x.imp+=Math.max(0,+r.imp||0);
  }
  return[...G.values()].sort((a,b)=>b.imp-a.imp).slice(0,MAX_ADS);
}

// o que vai pro Script: até 3 textos com correção; fixado só se o Script já troca fixado (v25)
export function corrigiveis(g,fixado=false){return(g&&g.itens||[]).filter(x=>x.novo&&(fixado||!x.fix)).slice(0,MAX_ITENS)}
export function acaoPreco(g,fixado=false){
  const P=corrigiveis(g,fixado);
  if(!g||!g.campanha||!/^\d{1,20}$/.test(g.ad)||!P.length)return null;
  return{produto:String(g.campanha).slice(0,120),tipo:'titulo',campanhas:[String(g.campanha).slice(0,200)],
    itens:P.map(x=>`${g.ad}|${x.tipo}|${x.txt}|${x.novo}`),
    texto:`Corrigir ${P.length===1?'1 texto':`${P.length} textos`} do anúncio na campanha "${g.campanha}" pra bater com a página: ${P.map(x=>`"${x.txt}" por "${x.novo}"`).join(', ')}.`.slice(0,300)};
}
// script v25+ que aplica: troca também texto fixado (mantém a posição)
export function scriptFixado(rows){
  const e=(rows||[]).filter(r=>r.rel==='env').reduce((a,r)=>!a||r.em>a.em?r:a,null);
  const v=String(e&&e.corresp||'');
  return/^v(2[5-9]|[3-9]\d|\d{3,})(\D|$)/.test(v)&&/aplica/.test(v);
}
const dm=d=>d?`${d.slice(8,10)}/${d.slice(5,7)}`:'';

function botao(g,i,{aplica,podeAplicar,fixado,acoes,est}){
  const P=corrigiveis(g,fixado);
  const presos=g.itens.filter(x=>x.novo&&x.fix&&!fixado).length,semFix=g.itens.filter(x=>!x.novo).length;
  const manual=`<p class="cnote">No Google Ads, abre <b>Anúncios</b>, edita esse anúncio e troca ${g.itens.length===1?'o texto':'os textos'} acima pelo que está em negrito${semFix?' (o que não tem correção pronta, tira o número ou escreve de novo)':''}.</p>`;
  if(!aplica||!P.length)return manual;
  const A=titVivo(acoes,g.campanha,g.ad);
  if(A&&(A.estado==='aprovada'||A.estado==='enviada'))return est?est(A):'';
  const feito=A&&est?est(A):'';
  const lista=P.map(x=>`<li>"${esc(x.txt)}" vira <b>"${esc(x.novo)}"</b>${x.fix?' (fixado, continua na mesma posição)':''}</li>`).join('');
  const resto=presos?`<p class="cnote">${presos===1?'1 texto fixado fica':`${presos} textos fixados ficam`} pra trocar à mão: o script que está na tua conta só troca texto solto.</p>`:'';
  return`${feito}${resto}<p class="kcsv gcbt"><button type="button" class="kbtn on" data-pe1="${i}">✍️ Corrigir na conta</button></p><div class="gcconf" data-pec="${i}" hidden><p><b>O ZenSpy vai fazer na tua conta:</b> no anúncio da campanha <b>${esc(g.campanha)}</b>, trocar:</p><ul class="gqsd">${lista}</ul>${podeAplicar?'':`<p class="cnote">O script que está na tua conta ainda não troca texto. Troca pelo script novo: o botão gera e copia, aí no Google Ads abre <b>Scripts</b>, edita o do ZenSpy, apaga tudo, cola e salva.</p>`}<p class="cnote">Só o número muda; o resto do anúncio, o link e o lance ficam iguais. O Google revisa o anúncio de novo depois da troca. Entra na próxima execução do script e dá pra cancelar até lá.</p><p class="kcsv">${podeAplicar?'':`<button type="button" class="kbtn" data-agera>🔑 Gerar e copiar o script novo</button> `}<button type="button" class="kbtn on" data-pek="${i}">Confirmar</button> <button type="button" class="kbtn" data-pen>agora não</button></p></div>`;
}

export function precoErradoH(G,{ex=false,aplica=false,podeAplicar=false,fixado=false,acoes=[],est=null}={}){
  if(!G||!G.length)return'';
  const n=G.reduce((s,g)=>s+g.itens.length,0);
  const li=G.map((g,i)=>{
    const L=g.itens.map(x=>`<li>"${esc(x.txt)}"${x.fix?' (fixado)':''}: ${esc(x.erros.map(e=>e.t).join('; '))}.${x.novo?` Corrigido: <b>"${esc(x.novo)}"</b>`:''}</li>`).join('');
    return`<li class="ggeo"><span>💲 No anúncio da campanha <b>${esc(g.campanha)}</b>:</span><ul class="gqsd">${L}</ul>${botao(g,i,{aplica,podeAplicar,fixado,acoes,est})}</li>`;
  }).join('');
  const em=G.map(g=>g.em).filter(Boolean).sort().pop();
  return`<div class="ggeob gpreco"><p class="gctit"><b>${n===1?'1 texto de anúncio não bate':`${n} textos de anúncio não batem`} com o preço ou a garantia da página</b></p><ul>${li}</ul>
  <p class="cnote">O Google reprova anúncio que promete preço, desconto ou garantia que a página não mostra (oferta indisponível), e quem clica esperando um preço e vê outro não compra. Conferido com a página do produtor${em?` lida em ${esc(dm(em))}`:''} e o que você ajustou na página que vende${ex?' (aqui é um exemplo)':''}. Se o produtor mudou o preço depois disso, confere na página antes.</p></div>`;
}

// dados da campanha: ficha do produtor + ajuste do assinante, já limpos
export function dadosProduto(ficha,ajuste){return ficha||ajuste?limparDados(dadosDe(ficha||{},ajuste||{})):null}

// demo: anúncio do 2º produto com preço e garantia copiados de outro anunciante
export function demoPreco(nome,em=new Date().toISOString()){
  if(!nome)return[];
  const dia=em.slice(0,10),camp=`${nome} · Search`;
  const L=(txt,cor,imp)=>({rel:'tit',dia,campanha:camp,txt,corresp:cor,cliques:0,custo:0,conv:0,imp,moeda:'USD',em});
  return[L('Only $39 Per Bottle Today','700000000002|H|1',1240),
    L('Every order has a 90-Day Money Back Guarantee. Read the full review first.','700000000002|D|0',980)];
}
