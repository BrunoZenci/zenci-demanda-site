// Funil fora do ar: o Script v11 da conta abre em toda execução a página final de cada campanha ativa e, 1x por dia,
// segue o link de afiliado dela até o fim (linhas rel 'lnk' da gestor_dias: txt = página -> host do link, corresp =
// estado, cliques = conferências ruins seguidas, imp = código da página, conv = código do link).
// A faixa da conta avisa na hora; com o freio armado no produto, o script pausa a campanha na 2ª conferência ruim.
// Ligado com config funAuto, depois de supabase/gestor_funil.sql e da função zenspy-gestor nova.
import {esc} from './util.js';

const EST={
  pagina:{g:3,ic:'⛔',o:'A página da campanha',fim:'não abre',faz:'Quem clica no anúncio cai num erro e o clique é pago. Confere a hospedagem (domínio, arquivo, plano vencido) e abre a página no celular.'},
  link:{g:3,ic:'⛔',o:'O link de afiliado da página',fim:'não chega na oferta',faz:'A página abre, mas o botão de compra cai num erro. Confere se a oferta segue ativa na rede e se o teu link é o atual.'},
  oferta:{g:2,ic:'⚠',o:'O link de afiliado da página',fim:'cai numa página que diz que a oferta não está disponível',faz:'Abre o link no celular e confere na rede se o produtor pausou a oferta.'},
  bloq:{g:1,ic:'·',o:'A página',fim:'não deixou o script conferir (barra robô)',faz:'Não quer dizer que está fora do ar. Se você usa proteção contra robô, dá pra liberar o Google Ads Scripts.'},
};
// Script v26: o funil também olha o código da página que abriu (estado 'inf:' + letras, ver invasao em gestorauto.js)
const INV={m:'minerador de moeda escondido',d:'código que manda quem vem do Google pra outro site',c:'código que copia o cartão de quem compra',e:'script embaralhado (código escondido de propósito)',i:'quadro escondido que abre outro site',s:'link de cassino ou remédio pra outro site',h:'"hacked by" escrito na página'};
export const invDe=e=>/^inf:[a-z]+$/.test(String(e||''))?String(e).slice(4).split('').filter(c=>INV[c]):[];
// página com sinal de invasão -> caixa no topo do funil, com o Socorro (caixa 🧹 Site infectado) a um toque
export function invH(F,{ex=false}={}){
  const L=(F||[]).map((f,i)=>({f,i})).filter(x=>x.f.inv&&x.f.inv.length);
  if(!L.length)return'';
  const li=L.slice(0,4).map(({f,i})=>`<li class="gpol p">🧹 <b>${esc(f.pag)}</b> (campanha <b>${esc(f.campanha)}</b>): ${esc(f.inv.map(c=>INV[c]).join('; '))}. <button type="button" class="mini" data-funinf="${i}">🧹 Achar e tirar no Socorro</button></li>`).join('');
  return`<div class="gpolb gfunb"><p class="gctit"><b>Sinal de site invadido</b></p><ul>${li}</ul>
  <p class="cnote">O script olhou o código da página que o anúncio abre${ex?' (aqui é um exemplo)':''}. Se não foi você que pôs, alguém entrou no site: o Google reprova o anúncio por site comprometido e pode suspender a conta. No Socorro você cola o código da página, o ZenSpy aponta o trecho e devolve a página limpa; depois troca as senhas da hospedagem e confere no Search Console, em Segurança e ações manuais.</p></div>`;
}
const cod=c=>{const v=+c;return v===0?'sem resposta':`erro ${v}`};
export function lerFunil(rows){
  const L=(rows||[]).filter(r=>r.rel==='lnk');
  const P=L.map(r=>{const[pag,host='']=String(r.txt||'').split(' -> ');return{campanha:String(r.campanha||''),pag,host,st:String(r.corresp||''),n:+r.cliques||0,cp:+r.imp||0,ca:+r.conv||0,em:String(r.em||''),inv:invDe(r.estado)}});
  return P;
}
export const ruinsFunil=F=>(F||[]).filter(f=>EST[f.st]).sort((a,b)=>EST[b.st].g-EST[a.st].g||b.n-a.n);
export function funilH(F,{hora=()=>'',ex=false,freio=()=>false}={}){
  if(!F||!F.length)return'';
  return invH(F,{ex})+funilH0(F,{hora,ex,freio});
}
function funilH0(F,{hora,ex,freio}){
  const R=ruinsFunil(F),ok=F.filter(f=>f.st==='ok'||f.st==='semlink'),em=F.reduce((a,f)=>f.em>a?f.em:a,'');
  if(!R.filter(f=>f.st!=='bloq').length){
    if(!ok.length)return`<p class="cnote gfun">🔗 ${R.length===1?'A página':'As páginas'} das campanhas ${R.length===1?'barrou':'barraram'} a conferência do script (proteção contra robô). Não quer dizer que ${R.length===1?'está':'estão'} fora do ar.</p>`;
    const sl=F.filter(f=>f.st==='semlink').length;
    const b=R.length?` ${R.length===1?'1 página barrou':R.length+' páginas barraram'} a conferência (não quer dizer fora do ar).`:'';
    return`<p class="cnote gfun">🔗 Funil conferido${em?` ${esc(hora(em))}`:''}: ${ok.length===1?'a página abre':`as ${ok.length} páginas abrem`}${ok.length-sl>0?(ok.length-sl===1?' e o link de afiliado chega na oferta':' e os links de afiliado chegam na oferta'):''}.${sl?` Em ${sl===1?'1 página':sl+' páginas'} não achei o botão de compra pra seguir.`:''}${b}</p>`;
  }
  const li=R.filter(f=>f.st!=='bloq').slice(0,5).map(f=>{
    const s=EST[f.st],c=f.st==='pagina'?f.cp:f.ca;
    const fr=f.st==='oferta'?'':freio(f.campanha)?(f.n>=2?' O freio pausou a campanha.':' O freio pausa a campanha se a próxima conferência der o mesmo.'):' Liga o freio do produto pra o script pausar sozinho na próxima vez.';
    return`<li class="gpol ${f.st==='oferta'?'a':'p'}">${s.ic} <b>${esc(s.o)}</b> <b>${esc(f.campanha)}</b> ${esc(s.fim)}${f.st==='oferta'?'':` (${esc(cod(c))}${f.n>=2?`, ${f.n} conferências seguidas`:''})`}. <small>${esc(f.pag)}${f.host&&f.st!=='pagina'?' → '+esc(f.host):''}</small><br>${esc(s.faz)}${esc(fr)}</li>`;
  }).join('');
  return`<div class="gpolb gfunb"><p class="gctit"><b>Funil fora do ar</b>${em?` <small>conferido ${esc(hora(em))}</small>`:''}</p><ul>${li}</ul>
  <p class="cnote">O script abre a página de cada campanha ativa a cada execução e segue o link de afiliado 1x por dia${ex?' (aqui é um exemplo)':''}. Na ClickBank ele usa o tid zscheck, que fica fora dos teus hops. Depois de arrumar, o aviso some na próxima conferência.</p></div>`;
}
// demo: o link do 2º produto caiu (2 conferências) e o 1º está ok, mas com código que desvia quem vem do Google
export function demoFunil(nomes,em=new Date().toISOString()){
  const[a,b]=nomes||[],R=[],dia=em.slice(0,10),sl=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]+/g,'');
  if(a)R.push({rel:'lnk',dia,campanha:`${a} · US`,txt:`https://${sl(a)}review.com/ -> hop.clickbank.net`,corresp:'ok',cliques:0,custo:0,conv:200,imp:200,moeda:'USD',em,estado:'inf:d'});
  if(b)R.push({rel:'lnk',dia,campanha:`${b} · Search`,txt:`https://${sl(b)}review.com/ -> buygoods.com`,corresp:'link',cliques:2,custo:0,conv:404,imp:200,moeda:'USD',em});
  return R;
}
