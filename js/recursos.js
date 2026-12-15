// Recursos do anúncio: sitelinks e frases de destaque prontos pra campanha de pesquisa do afiliado.
// O Google mostra esses recursos junto com o anúncio responsivo e o anúncio fica maior na busca.
// Limites do Google Ads: texto do sitelink até 25 caracteres, cada linha de descrição até 35, frase de destaque até 25.
// Cada sitelink aponta (a) pra uma seção da página de review que o ZenSpy gera (pagina.js), pelo id do título.
// Os textos não levam o nome do produto (cabem em qualquer um) e ficam dentro das regras de saúde:
// sem cura, sem resultado garantido, sem "site oficial" e sem urgência falsa.
import {esc} from './util.js';
import {ANUNCIO} from './idioma/anuncio.js?v=1';

export const LIM_REC={sl:25,d:35,co:25};

export function recursos(ano,idioma='en'){
  const y=ano||new Date().getFullYear();
  const A=ANUNCIO[idioma];
  if(A)return{sl:A.sl.map(([t,a,d1,d2])=>({t,a,d1,d2})).filter(s=>s.t.length<=LIM_REC.sl&&s.d1.length<=LIM_REC.d&&s.d2.length<=LIM_REC.d),
    co:A.co(y).filter(x=>x.length<=LIM_REC.co)};
  const sl=[
    {t:'Ingredients Explained',a:'ingredients',d1:'What is inside each bottle',d2:'and what each one is for'},
    {t:'Price and Bundles',a:'price',d1:'Compare the bottle packages',d2:'and the cost per bottle'},
    {t:'Refund Policy',a:'refund',d1:'How the refund terms work',d2:'before you decide to order'},
    {t:'Pros and Cons',a:'pros-cons',d1:'What we liked and what we',d2:'did not like about it'},
    {t:'How It Is Used',a:'how-to-use',d1:'The suggested use, as the',d2:'maker describes it'},
    {t:'Where to Buy',a:'where-to-buy',d1:'Where the product is sold',d2:'and what to check first'},
  ].filter(s=>s.t.length<=LIM_REC.sl&&s.d1.length<=LIM_REC.d&&s.d2.length<=LIM_REC.d);
  const co=['Independent Review','Pros and Cons Listed','Ingredients Explained','Price Comparison','Refund Terms Explained',`Updated ${y}`,'No Hype, Just Facts','Read Before You Buy']
    .filter(x=>x.length<=LIM_REC.co);
  return{sl,co};
}

// Texto corrido pro "Kit completo".
export function textoRecursos(R){
  return ['Sitelinks (texto | descrição 1 | descrição 2):',...R.sl.map(s=>`${s.t} | ${s.d1} | ${s.d2}`),'','Frases de destaque:',...R.co].join('\n');
}

// Todos os textos, um por linha, pro checador de política.
export const linhasRecursos=R=>[...R.sl.flatMap(s=>[s.t,s.d1,s.d2]),...R.co];

export function caixaRecursos(R){
  const cp=(txt,rot)=>`<button type="button" class="kbtn" data-cp="${esc(txt)}">${rot}</button>`;
  const n=(x,max)=>`<small>${x.length}/${max}</small>`;
  const sl=R.sl.map(s=>`<li><span><b>${esc(s.t)}</b> ${n(s.t,LIM_REC.sl)}<br>${esc(s.d1)} ${n(s.d1,LIM_REC.d)}<br>${esc(s.d2)} ${n(s.d2,LIM_REC.d)}</span><small>${cp([s.t,s.d1,s.d2].join('\n'),'copiar')}</small></li>`).join('');
  const co=R.co.map(x=>`<li><span>${esc(x)}</span><small>${x.length}/${LIM_REC.co} ${cp(x,'copiar')}</small></li>`).join('');
  return `<div class="kbox krec"><h4>Sitelinks e frases de destaque ${cp(textoRecursos(R),'copiar tudo')}</h4>
    <p>Recursos que o Google mostra junto com o anúncio, que fica maior na busca. No Google Ads: <b>Anúncios e recursos → Recursos → +</b>, escolhe Sitelink ou Frase de destaque e cola.</p>
    <p class="kniche">Sitelinks (texto até 25, cada descrição até 35)</p><ul class="cp">${sl}</ul>
    <p class="kniche">Frases de destaque (até 25)</p><ul class="cp">${co}</ul>
    <p class="cnote">Cada sitelink precisa levar a um endereço diferente: aponta cada um pra seção ou página da tua review que fala daquilo. Se a tua página não tem a seção, deixa esse sitelink de fora.</p></div>`;
}
