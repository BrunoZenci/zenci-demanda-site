// O que os anúncios do lado oferecem e o teu não (ideia 118). Na mesma busca, os outros sites dizem "Free Shipping",
// "60-Day Money Back Guarantee" ou "Up To 70% Off" e o anúncio do assinante não diz nada disso: quem compara os
// anúncios clica no que mostra a oferta, e o CTR baixo encarece o clique. O ZenSpy já tem os dois lados: os anúncios
// da última coleta no país (tabela anuncios) e os textos do anúncio que roda na conta (rel 'tit', Script v22).
// Aqui ele conta, por campanha de produto, quantos sites do país usam cada gancho (frete grátis, garantia, desconto,
// preço, selo de fabricação) e, quando a maioria usa e o anúncio do assinante não, propõe um título com o número
// verdadeiro da ficha do produtor (nunca copia o texto do concorrente e nunca promete o que a página não tem).
// O título novo entra no lugar do título solto que o Google menos mostra. Com o Piloto que aplica, "✍️ Trocar na
// conta" vira a mesma ação tipo 'titulo' das ideias 90 e 98. Só em país de língua inglesa (os títulos são em inglês)
// e preço e frete só nos EUA (a ficha é da página americana). Não usa "official": afiliado não é o site oficial.
// A parte que lê e decide não mexe na tela.
import {esc} from './util.js';
import {titVivo} from './titfracos.js?v=10';

const INGLES=new Set(['US','GB','UK','CA','AU','NZ','IE']);
const MAX_H=30,MAX_ITENS=2,MAX_CAMPS=3,MIN_SITES=3;
export const GANCHOS=[
  {k:'frete',rot:'frete grátis',re:/free (us |u\.s\. )?(shipping|delivery|s&h)|ships free/i},
  {k:'garantia',rot:'garantia de devolução',re:/money.?back|\bguarantee/i},
  {k:'desconto',rot:'desconto',re:/\d{1,2}\s?% off|discount|save up to/i},
  {k:'preco',rot:'preço',re:/\$\s?\d/},
  {k:'selo',rot:'selo de fabricação',re:/made in (the )?usa|\bgmp\b|non.?gmo|third.?party tested/i},
];
const SELO=/made in (the )?usa|\bgmp\b|non.?gmo|third.?party tested/i;
const pais=c=>String(c||'').toUpperCase()==='UK'?'GB':String(c||'').toUpperCase();
const cap=s=>String(s).toLowerCase().replace(/\b[a-z]/g,c=>c.toUpperCase()).replace(/\bUsa\b/,'USA').replace(/\bGmp\b/,'GMP').replace(/\bNon-Gmo\b/i,'Non-GMO');
const dolar=v=>v%1?v.toFixed(2):String(Math.round(v));

// país no fim do nome da campanha ("Produto · US"), senão null
export const paisDoNome=c=>{const m=/·\s*([A-Z]{2})\s*$/.exec(String(c||''));return m?pais(m[1]):null};

// o título verdadeiro pra cada gancho, só com o que a ficha (limparDados) confirma; null quando não dá
export function tituloDe(k,D,cc){
  if(!D)return null;
  const pac=D.pacotes||[],us=pais(cc)==='US';
  let t=null;
  if(k==='frete'&&us&&pac.length){const f=pac.filter(p=>p.frete);
    if(f.length===pac.length)t='Free Shipping On Every Order';else if(f.length)t=`Free Shipping On ${f[0].q} Bottles`;}
  else if(k==='garantia'&&D.dias)t=`${D.dias}-Day Money Back Guarantee`;
  else if(k==='desconto'&&D.cheio&&pac.length){const min=Math.min(...pac.map(p=>p.pg)),pct=Math.floor((1-min/D.cheio)*100);if(pct>=10&&pct<=90)t=`Up To ${pct}% Off The Full Price`;}
  else if(k==='preco'&&us&&pac.length){const min=Math.min(...pac.map(p=>p.pg));t=`From $${dolar(min)} Per Bottle`;}
  else if(k==='selo'){const s=(D.selos||[]).find(x=>SELO.test(x)&&!/fda/i.test(x));if(s)t=cap(s.trim());}
  return t&&t.length<=MAX_H?t:null;
}

// ads: anúncios da última coleta do produto ({pais,dominio,titulo,descricao}); meus: textos do anúncio da conta
// ({tipo,txt,fix,imp}); D: ficha; fora: textos que outra caixa já troca -> {sites,itens:[{k,rot,usam,novo,troca}]} ou null
export function ganchosDe({ads=[],meus=[],D=null,cc='US',fora=[]}){
  const c=pais(cc);if(!INGLES.has(c)||!D)return null;
  const porSite=new Map();
  for(const a of ads||[]){if(!a||pais(a.pais)!==c||!a.dominio)continue;
    const s=porSite.get(a.dominio)||'';porSite.set(a.dominio,s+' '+(a.titulo||'')+' '+(a.descricao||''));}
  const sites=porSite.size;if(sites<MIN_SITES)return null;
  const meuTxt=meus.map(m=>m.txt).join(' ');
  const cand=[];
  for(const G of GANCHOS){
    const usam=[...porSite.values()].filter(t=>G.re.test(t)).length;
    if(usam<2||usam/sites<.4||G.re.test(meuTxt))continue;
    const novo=tituloDe(G.k,D,c);if(!novo)continue;
    if(meus.some(m=>m.txt.toLowerCase()===novo.toLowerCase()))continue;
    cand.push({k:G.k,rot:G.rot,usam,novo});
  }
  if(!cand.length)return null;
  cand.sort((a,b)=>b.usam-a.usam);
  // troca o título solto que o Google menos mostra (nunca o fixado nem o que outra caixa já corrige)
  const ja=new Set(fora.map(s=>String(s).toLowerCase()));
  const fracos=meus.filter(m=>m.tipo==='H'&&!m.fix&&!ja.has(m.txt.toLowerCase())).sort((a,b)=>a.imp-b.imp);
  // o anúncio responsivo precisa de 3 títulos: só troca se sobram outros
  if(meus.filter(m=>m.tipo==='H').length<4)return null;
  const itens=cand.slice(0,Math.min(MAX_ITENS,fracos.length)).map((x,i)=>({...x,troca:fracos[i]}));
  return itens.length?{sites,itens}:null;
}

// rows do Script -> até 3 campanhas com ganchos que faltam
// produtoDe(camp) -> nome; paisDe(camp,n) -> 'US'; adsDe(n,cc) -> lista ou null (ainda carregando); dadosDe(camp) -> ficha
export function lerGanchos(rows,{produtoDe,paisDe,adsDe,dadosDe,fora=()=>[]}){
  const C=new Map(),vist=new Set();
  for(const r of rows||[]){
    if(r.rel!=='tit'||!r.txt)continue;
    const m=/^(\d{1,20})\|([HD])\|([01])$/.exec(String(r.corresp||''));if(!m)continue;
    const camp=String(r.campanha||''),k=`${camp}|${m[1]}|${m[2]}|${String(r.txt).toLowerCase()}`;
    if(vist.has(k))continue;vist.add(k);
    if(!C.has(camp))C.set(camp,new Map());
    const A=C.get(camp);if(!A.has(m[1]))A.set(m[1],[]);
    A.get(m[1]).push({tipo:m[2],txt:String(r.txt),fix:m[3]==='1',imp:Math.max(0,+r.imp||0)});
  }
  const out=[];
  for(const[camp,A]of C){
    const n=produtoDe(camp);if(!n||n==='-')continue;
    const cc=paisDe(camp,n),ads=adsDe(n,cc);if(!ads)continue;
    // o anúncio que mais aparece na campanha
    const[ad,meus]=[...A.entries()].sort((a,b)=>b[1].reduce((s,x)=>s+x.imp,0)-a[1].reduce((s,x)=>s+x.imp,0))[0];
    let g=null;try{g=ganchosDe({ads,meus,D:dadosDe(camp),cc,fora:fora(camp,ad)})}catch(e){g=null}
    if(g)out.push({campanha:camp,ad,n,cc:pais(cc),...g});
  }
  return out.sort((a,b)=>b.itens.length-a.itens.length).slice(0,MAX_CAMPS);
}

export function acaoGancho(g){
  if(!g||!g.campanha||!/^\d{1,20}$/.test(g.ad)||!g.itens||!g.itens.length)return null;
  return{produto:String(g.campanha).slice(0,120),tipo:'titulo',campanhas:[String(g.campanha).slice(0,200)],
    itens:g.itens.map(x=>`${g.ad}|H|${x.troca.txt}|${x.novo}`),
    texto:`Pôr no anúncio da campanha "${g.campanha}" o que os outros sites oferecem: ${g.itens.map(x=>`"${x.troca.txt}" por "${x.novo}"`).join(', ')}.`.slice(0,300)};
}

const NOME_PAIS={US:'nos EUA',GB:'no Reino Unido',CA:'no Canadá',AU:'na Austrália',NZ:'na Nova Zelândia',IE:'na Irlanda'};

export function ganchosH(L,{ex=false,aplica=false,podeAplicar=false,acoes=[],est=null}={}){
  if(!L||!L.length)return'';
  const li=L.map((g,i)=>{
    const itens=g.itens.map(x=>`<li><b>${esc(x.rot)}</b>: ${x.usam} de ${g.sites} sites ${esc(NOME_PAIS[g.cc]||'')} falam disso e o teu anúncio não. Pela página do produtor: <b>"${esc(x.novo)}"</b>, no lugar de "${esc(x.troca.txt)}"${x.troca.imp?` (um dos títulos que o Google menos mostra)`:''}.</li>`).join('');
    const A=aplica?titVivo(acoes,g.campanha,g.ad):null;
    const pend=A&&(A.estado==='aprovada'||A.estado==='enviada');
    const feito=A&&est?est(A):'';
    const cp=g.itens.map(x=>x.novo).join('\n');
    let bt=`<p class="kcsv gcbt"><button type="button" class="kbtn" data-cp="${esc(cp)}">copiar ${g.itens.length===1?'o título':'os títulos'}</button></p>`;
    if(aplica&&!pend)bt=`<p class="kcsv gcbt"><button type="button" class="kbtn on" data-gn1="${i}">✍️ Trocar na conta</button> <button type="button" class="kbtn" data-cp="${esc(cp)}">copiar</button></p><div class="gcconf" data-gnc="${i}" hidden><p><b>O ZenSpy vai fazer na tua conta:</b> no anúncio da campanha <b>${esc(g.campanha)}</b>, trocar ${g.itens.map(x=>`"${esc(x.troca.txt)}" por "${esc(x.novo)}"`).join(' e ')}.</p>${podeAplicar?'':`<p class="cnote">O script que está na tua conta ainda não troca texto. Troca pelo script novo (o botão gera e copia) e cola no lugar do antigo em <b>Scripts</b>.</p>`}<p class="cnote">O resto do anúncio, o link e o lance ficam iguais. O Google revisa o anúncio de novo depois da troca. Entra na próxima execução do script e dá pra cancelar até lá.</p><p class="kcsv">${podeAplicar?'':'<button type="button" class="kbtn" data-agera>🔑 Gerar e copiar o script novo</button> '}<button type="button" class="kbtn on" data-gnk="${i}">Confirmar</button> <button type="button" class="kbtn" data-gnn>agora não</button></p></div>`;
    else if(!aplica)bt+=`<p class="cnote">No Google Ads, abre <b>Anúncios</b>, edita esse anúncio e troca o título.</p>`;
    return`<li class="ggeo"><span>🏷️ Anúncio da campanha <b>${esc(g.campanha)}</b>:</span><ul class="gqsd">${itens}</ul>${pend?(est?est(A):''):feito+bt}</li>`;
  }).join('');
  return`<div class="ggeob gganc"><p class="gctit"><b>Os anúncios do lado oferecem o que o teu não mostra</b></p><ul>${li}</ul><p class="cnote">Contado nos anúncios da última coleta do ZenSpy no mesmo país${ex?' (exemplo fictício na demonstração)':''}. O número vem da página do produtor, nunca do anúncio de outro site; confere a página antes de trocar.</p></div>`;
}

// demonstração: anúncios do lado no país do Exemplo Gluco (frete e garantia que o anúncio de exemplo não tem)
export function demoGanchosAds(n,cc='US'){
  const b=String(n||'');
  return[['healthline-reviews.com',`${b} Review 2026`,'Free shipping on 6 bottles and a 60-day money back guarantee.'],
    ['supplementfacts.net',`${b} - Read Before Buying`,'Backed by a money back guarantee. See the real price today.'],
    ['trustedpicks.org',`${b} Honest Review`,'Free shipping offer and full refund policy explained.'],
    ['vitaminshop.com','Vitamins & Supplements','Trusted brands. Shop online.']]
    .map(([d,t,ds])=>({pais:cc,dominio:d,titulo:t,descricao:ds}));
}
