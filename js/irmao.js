// Repetir o que deu certo (ideia 94): quando a conta ligada mostra um produto escalando (a ordem do dia diz "Pode
// escalar"), a faixa da conta aponta até 2 produtos do radar pra repetir a receita: mesmo nicho (o mesmo público, a
// mesma página de review e as mesmas negativas servem) ou a mesma rede (o gerente e a conta de afiliado já são teus),
// marcados Vale testar (ou Com cautela, só com espaço no país que está vendendo), que o assinante ainda não testou nem tem campanha. Um
// toque abre a Da frase à campanha já com o produto e o país. É descoberta de produto puxada pelo resultado real da
// conta, não pela nota: o afiliado que achou um vencedor costuma parar nele até saturar. Só usa a coleta e a conta que
// já estão no painel; sem custo e sem dado novo. Só sugere; não muda nada na conta.
import {S,ALVOS} from './state.js';
import {esc,fmt,short,cname,emPais} from './util.js';
import {stats,veredito} from './stats.js?v=14';
import {nichoDe,rotuloNicho} from './nicho.js';

// n = o produto que está escalando; cc = país da campanha que vende; fora = produtos que já têm campanha na conta
export function irmaosDe(n,{cc='',fora=[]}={}){
  const P=S.products||{},M=S.meta||{};
  if(!P[n])return[];
  const k=nichoDe(n,M[n]||{}),rede=(M[n]||{}).plataforma||'';
  const out=new Set(fora),C=[];
  for(const x of Object.keys(P)){
    if(x===n||out.has(x)||(S.testes&&S.testes[x]&&S.testes[x].st))continue;
    const kx=nichoDe(x,M[x]||{}),rx=(M[x]||{}).plataforma||'';
    const nicho=k!=='outros'&&kx===k,mesmaRede=!!rede&&rx===rede;
    if(!nicho&&!mesmaRede)continue;
    let s;try{s=stats(P[x])}catch(e){continue}
    const v=s?veredito(s):null;
    if(!v||(v[0]!=='g'&&v[0]!=='y'))continue;
    // país: o mesmo da campanha que vende, se tiver espaço lá; senão o melhor do produto
    const d=cc&&P[x].c&&P[x].c[cc];
    const noPais=d&&(d.vol||0)>=S.th.m&&d.ads!=null&&(d.ads===0||(d.vol||0)/d.ads>=S.th.g);
    const alvo=noPais?{cc,vol:d.vol||0,ads:d.ads,per:d.ads?Math.round((d.vol||0)/d.ads):null}:s.best?{cc:s.best.cc,vol:s.best.vol||0,ads:s.best.ads,per:s.best.per}:null;
    if(!alvo||!ALVOS.includes(alvo.cc))continue;
    // Com cautela só entra com espaço no país que já vende (o resto do selo costuma ser busca de afiliado)
    if(v[0]==='y'&&!noPais)continue;
    C.push({x,v,nicho,mesmaRede,rede:rx,rot:nicho?rotuloNicho(k):'',alvo,mesmoPais:!!noPais,pay:+(M[x]||{}).payout||0,vol:alvo.vol});
  }
  // Vale testar primeiro, depois mesmo nicho, mesmo país, mesma rede e a procura no país
  C.sort((a,b)=>((a.v[0]==='g'?0:1)-(b.v[0]==='g'?0:1))||(b.nicho-a.nicho)||(b.mesmoPais-a.mesmoPais)||(b.mesmaRede-a.mesmaRede)||(b.vol-a.vol));
  return C.slice(0,2);
}

const cap=t=>t?t[0].toUpperCase()+t.slice(1):'';
const porque=c=>[c.nicho?`mesmo nicho (${c.rot})`:'',c.mesmaRede?`mesma rede (${c.rede})`:''].filter(Boolean).join(' e ');
function linha(c){
  const a=c.alvo,esp=a.ads===0?`${short(a.vol)} buscas/mês e nenhum anúncio encontrado`:`${fmt(a.per)} buscas pra cada anunciante`;
  return`<li><button type="button" class="glink" data-p="${esc(c.x)}"><b>${esc(c.x)}</b></button> ${esc(emPais(a.cc))}: ${esc(esp)}${c.pay?`, US$ ${esc(fmt(c.pay))} por venda`:''}. ${esc(cap(porque(c)))}${c.v[0]==='y'?`; o selo é ${esc(c.v[1])}, confere o porquê no produto`:''}.
   <button type="button" class="kbtn" data-efrase="${esc(a.cc)}" data-en="${esc(c.x)}">⚡ montar ${esc(emPais(a.cc))}</button></li>`;
}

// V = [{n, cc, I:[irmãos]}] dos produtos que estão escalando
export function irmaosH(V,{ex=false}={}){
  const L=(V||[]).filter(v=>v.I&&v.I.length).slice(0,2);
  if(!L.length)return'';
  return L.map(v=>`<div class="ggeob girmao"><p class="gctit"><b>🧬 ${esc(v.n)} está escalando: repete a receita em ${v.I.length===1?'mais um produto':`mais ${v.I.length} produtos`}</b></p>
  <ul>${v.I.map(linha).join('')}</ul>
  <p class="cnote">Com espaço pra anunciar na última coleta e ainda sem teste teu${ex?' (aqui é um exemplo)':''}. O modelo da página de review, o jeito de dar o lance e a régua de pausa servem (no mesmo nicho, as negativas também); confere se o produtor deixa anunciar no nome antes de subir. Testa um por vez, com verba baixa: o que vendeu num produto não garante venda no outro.</p></div>`).join('');
}
