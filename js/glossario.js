// Palavras do afiliado: pro afiliado novo, o primeiro termo técnico de cada parte do produto (e do "O que anunciar agora")
// ganha um sublinhado pontilhado; tocar (ou Enter) abre uma explicação curta em português simples.
// Não muda número nem texto: só embrulha a palavra que já está na tela. Nada vai pra fora do navegador.
import {$} from './util.js';

// pre e pos garantem palavra inteira, também com acento (\b não serve pra "ç" e "ã")
const P='(^|[^\\p{L}\\p{N}_])',F='(?![\\p{L}\\p{N}_])';
const r=(s,i)=>new RegExp(P+'('+s+')'+F,'u'+(i?'i':''));
export const TERMOS=[
  ['cpad','CPA desejado','CPA desejado','Lance em que você diz ao Google quanto aceita pagar por venda, e ele ajusta o clique sozinho. Precisa de vendas registradas no Google pra funcionar.',1],
  ['cpa','CPA','CPA','Quanto custou cada venda: gasto dividido por vendas. Abaixo da comissão, a conta fecha.'],
  ['cpc','CPC','CPC','Quanto o Google cobra, em média, por um clique no teu anúncio. Muda com o leilão e com a qualidade do anúncio.'],
  ['epc','EPC','EPC','Quanto cada clique no link de afiliado rendeu em média, segundo a rede. É número da rede, não do teu teste.'],
  ['ctr','CTR','CTR','De cada 100 pessoas que viram o teu anúncio, quantas clicaram.'],
  ['payout','Payout','Payout','Quanto a rede paga por venda: a tua comissão.'],
  ['bpa','buscas (?:por|pra cada) anunciante','Buscas por anunciante','Buscas por mês divididas pelos sites que anunciam nessa busca. Quanto maior, menos briga pelo clique.',1],
  ['tier1','(?:GEOs )?Tier 1','Tier 1','Os países que o ZenSpy mede primeiro: Estados Unidos, Reino Unido, Canadá, Austrália, Nova Zelândia e Irlanda.'],
  ['funil','fundo de funil','Fundo de funil','Quem já está perto de comprar, como quem busca o nome do produto com review ou preço.',1],
  ['presell','presell|página de review','Página de review (presell)','Página tua entre o anúncio e a página do produtor, que explica o produto antes da pessoa ir comprar. Leva aviso de afiliado e de privacidade.',1],
  ['gclid','gclid','gclid','Código que o Google põe no endereço quando alguém clica no teu anúncio. É ele que liga a venda ao clique quando você sobe as vendas na Ponte de conversões.'],
  ['ponte','Ponte de conversões','Ponte de conversões','O jeito do ZenSpy de contar pro Google quais cliques viraram venda na rede, pra ele aprender a buscar mais gente parecida.',1],
  ['checkout','checkouts?','Checkout','A página de pagamento. Quantas pessoas chegam nela mostra se a página do produtor está convencendo.',1],
  ['upsell','upsells?','Upsell','Oferta extra logo depois da compra, como mais frascos. Aumenta a comissão média por venda.',1],
  ['chargeback','chargebacks?','Chargeback','Quando o comprador contesta a compra no cartão. Como no reembolso, a comissão volta pra rede.',1],
  ['hop','hops?','Hop','Um clique no teu link de afiliado, contado pela ClickBank.',1],
  ['tid','tid','tid','Etiqueta que você põe no link da ClickBank pra separar de onde veio a venda: anúncio, página ou versão.'],
  ['subid','subid','Subid','Etiqueta no link de afiliado (cada rede chama de um jeito) pra saber de onde veio a venda.',1],
  ['gravity','gravity','Gravity','Número da ClickBank que sobe quando mais afiliados diferentes vendem a oferta nas últimas semanas.',1],
  ['editor','Google Ads Editor','Google Ads Editor','Programa gratuito do Google pra montar campanhas no computador e subir tudo de uma vez. O ZenSpy gera o arquivo que ele importa.'],
  ['negativas','palavras negativas|negativas','Palavras negativas','Buscas em que o teu anúncio não deve aparecer, como amazon ou grátis. Cortam clique de quem não vai comprar.',1],
  ['ampla','correspondência ampla','Correspondência ampla','A palavra pode aparecer em buscas parecidas, não só na busca exata. Costuma gastar fora do alvo no fundo de funil.',1],
  ['sitelink','sitelinks?','Sitelinks','Links extras embaixo do anúncio que levam pra partes da tua página, como preço ou ingredientes.',1],
  ['destaque','frases de destaque','Frases de destaque','Frases curtas que aparecem junto do anúncio, sem link, pra dar mais informação.',1],
  ['iq','Índice de qualidade','Índice de qualidade','Nota de 1 a 10 que o Google dá pra cada palavra, olhando anúncio, página e chance de clique. Nota baixa deixa o clique mais caro.',1],
  ['parcela','parcela de impressões','Parcela de impressões','Em quantas das buscas possíveis o teu anúncio apareceu.',1],
  ['aimax','AI Max','AI Max','Recurso do Google que abre a campanha pra buscas parecidas e reescreve textos sozinho. Pra fundo de funil com o nome do produto, o ZenSpy recomenda deixar desligado.'],
  ['fda','FDA','Aviso da FDA','Frase que diz que o que a página fala do suplemento não foi avaliado pela FDA, o órgão de saúde dos Estados Unidos.'],
].map(([id,s,t,d,i])=>({id,re:r(s,i),t,d}));

// só o termo marcado (span.gl com data-gl): a classe gl sozinha também está nas linhas da ordem do dia (gestor.js, contaauto.js)
const TERMO='.gl[data-gl]';
const PULA='script,style,textarea,select,option,button,a,code,pre,label,input,h1,h2,h3,h4,summary,svg,[hidden],[contenteditable],[role=button],.gl,.gltip,.tourx,.dmodo,details:not([open])>:not(summary)';

// embrulha a primeira vez de cada termo dentro de "raiz"; devolve quantos marcou
export function marcar(raiz){
  if(!raiz)return 0;
  const tem=new Set([...raiz.querySelectorAll(TERMO)].map(e=>e.dataset.gl));
  const falta=TERMOS.filter(t=>!tem.has(t.id));if(!falta.length)return 0;
  const w=document.createTreeWalker(raiz,4,{acceptNode:n=>(!n.nodeValue.trim()||!n.parentElement||n.parentElement.closest(PULA))?2:1});
  const nos=[];while(w.nextNode())nos.push(w.currentNode);
  let q=0;
  for(let no of nos){
    for(let g=0;g<12&&no&&falta.length;g++){
      let b=null;
      for(const t of falta){const m=t.re.exec(no.nodeValue);if(!m)continue;const i=m.index+m[1].length;
        if(!b||i<b.i||(i===b.i&&m[2].length>b.s.length))b={t,i,s:m[2]}}
      if(!b)break;
      const meio=no.splitText(b.i),depois=meio.splitText(b.s.length);
      const sp=document.createElement('span');sp.className='gl';sp.dataset.gl=b.t.id;sp.tabIndex=0;sp.setAttribute('role','button');
      sp.setAttribute('aria-expanded','false');sp.title='O que é '+b.t.t+'?';
      meio.replaceWith(sp);sp.appendChild(meio);
      falta.splice(falta.indexOf(b.t),1);q++;no=depois;
    }
  }
  return q;
}
// cada parte do produto explica os termos dela (a parte de cima pode estar escondida no "só o essencial")
export function partes(){
  const d=$('dossie'),a=$('agora'),out=[];
  if(a)out.push(a);
  if(d){const h=d.querySelector('.dhead');if(h)out.push(h);d.querySelectorAll('.dbody>[id]').forEach(e=>{if(!/^H\d$/.test(e.tagName)&&e.id!=='dToc'&&e.id!=='dModo')out.push(e)})}
  return out;
}
export const marcarTudo=()=>partes().reduce((s,e)=>s+marcar(e),0);

let tip=null,alvo=null;
function css(){
  if($('glCss'))return;
  const s=document.createElement('style');s.id='glCss';
  s.textContent='.gl[data-gl]{border-bottom:1px dotted currentColor;cursor:help;text-decoration:none}'
   +'.gl[data-gl]:focus-visible{outline:2px solid var(--teal,#00e5c8);outline-offset:2px;border-radius:3px}'
   +'.gltip{position:fixed;z-index:2147483000;max-width:300px;background:var(--card,#12182b);color:var(--ink,#eef);border:1px solid var(--line,#334);border-radius:12px;padding:10px 12px;box-shadow:0 12px 36px rgba(0,0,0,.45);font-size:14px;line-height:1.45}'
   +'.gltip b{display:block;margin-bottom:4px;color:var(--teal,#00e5c8)}.gltip p{margin:0}';
  document.head.appendChild(s);
}
export function fecharTip(volta){
  if(alvo){alvo.setAttribute('aria-expanded','false');if(volta)alvo.focus({preventScroll:true})}
  if(tip)tip.remove();tip=null;alvo=null;
}
export function abrirTip(el){
  const t=TERMOS.find(x=>x.id===el.dataset.gl);if(!t)return;
  if(alvo===el){fecharTip();return}
  fecharTip();css();
  tip=document.createElement('div');tip.className='gltip';tip.id='glTip';tip.setAttribute('role','dialog');tip.setAttribute('aria-labelledby','glT');
  tip.innerHTML='<b id="glT"></b><p></p>';tip.querySelector('b').textContent=t.t;tip.querySelector('p').textContent=t.d;
  document.body.appendChild(tip);alvo=el;el.setAttribute('aria-expanded','true');el.setAttribute('aria-controls','glTip');
  const r=el.getBoundingClientRect(),W=window.innerWidth||800,H=window.innerHeight||600,tw=Math.min(300,W-16),th=tip.offsetHeight||110;
  const left=Math.max(8,Math.min(r.left,W-tw-8)),top=(r.bottom+8+th>H&&r.top-8-th>0)?r.top-8-th:r.bottom+8;
  tip.style.left=left+'px';tip.style.top=top+'px';
}
let obs=null,tm=0;
export function ligarGlossario(){
  if(document.documentElement.dataset.gl)return;document.documentElement.dataset.gl='1';
  css();
  document.addEventListener('click',e=>{
    const g=e.target.closest&&e.target.closest(TERMO);
    if(g){e.stopPropagation();e.preventDefault();abrirTip(g);return}
    if(tip&&!e.target.closest('.gltip'))fecharTip();
  },true);
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&tip){e.stopPropagation();fecharTip(true);return}
    const g=e.target.closest&&e.target.closest(TERMO);
    if(g&&(e.key==='Enter'||e.key===' ')){e.preventDefault();e.stopPropagation();abrirTip(g)}
  },true);
  window.addEventListener('scroll',()=>{if(tip)fecharTip()},true);
  window.addEventListener('resize',()=>{if(tip)fecharTip()});
  const vai=()=>{clearTimeout(tm);tm=setTimeout(marcarTudo,250)};
  if(typeof MutationObserver==='function'){
    obs=new MutationObserver(vai);
    for(const id of ['dossie','agora']){const e=$(id);if(e)obs.observe(e,{childList:true,subtree:true,attributes:true,attributeFilter:['open','hidden']})}
  }
  vai();
}
