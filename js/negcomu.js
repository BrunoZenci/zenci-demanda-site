// Negativas da comunidade (ideia 101). Cada assinante que liga a conta paga clique pra descobrir as palavras
// que gastam sem vender naquele produto ("insulin", "diy", "for dogs"). A Limpeza de termos (ideia 74) já põe
// essas palavras como negativa de frase na conta dele. Aqui, quem aceita compartilha essas negativas aplicadas de
// forma anônima, e quem vai testar o mesmo produto recebe no kit as que 3+ assinantes diferentes já puseram,
// mais as gerais (5+ assinantes em 2+ produtos). Elas entram no "copiar todas" e no arquivo do Editor desde o
// primeiro dia: o teste novo não paga de novo o clique que a comunidade já pagou.
// Vai só produto e palavra (1 ou 2 palavras, só letras, sem o nome do produto). O banco lê as ações aplicadas
// do próprio assinante (supabase/comunidade_negativas.sql), não recebe palavra do site.
// Fica de fora palavra de quem está decidindo comprar (review, price, scam…): pro afiliado de fundo de funil essas
// são as buscas que vendem, mesmo que tenham gastado sem vender numa conta. E palavra que bloquearia palavra-chave
// do kit também fica de fora.
// Ideia 102, no mesmo aceite: as buscas que venderam dentro da meta e o ZenSpy pôs como palavra na conta (ideia
// 78). Quem vai testar recebe as que venderam pra 3+ assinantes, e elas entram nas palavras do kit e da campanha.
import {S} from './state.js';
import {$,esc,toast} from './util.js';
import {bloqueadaPor} from './negativas.js?v=2';
import {COMPRADOR} from './ngramas.js?v=1';

export const MIN_NEG=3,MIN_GERAL=5,MAX_NEG=15;
export const RX=/^[a-z][a-z'&-]{1,19}( [a-z][a-z'&-]{1,19})?$/;
const LS='zs_negcomu';

// na demonstração, palavras fictícias pros produtos de exemplo
const DEMO={
  'Exemplo Gluco':[{palavra:'insulin',assinantes:6},{palavra:'metformin',assinantes:5},{palavra:'cinnamon pills',assinantes:4},{palavra:'fasting app',assinantes:3},{palavra:'diy',assinantes:9,geral:true},{palavra:'wholesale',assinantes:6,geral:true}],
  'Exemplo Nerve':[{palavra:'for dogs',assinantes:5},{palavra:'neuropathy shoes',assinantes:4},{palavra:'diy',assinantes:9,geral:true}],
  'Exemplo Slim':[{palavra:'ozempic',assinantes:7},{palavra:'diy',assinantes:9,geral:true}]
};

// buscas que venderam (ideia 102), fictícias na demonstração
const DEMO_PAL={
  'Exemplo Gluco':[{termo:'exemplo gluco 6 bottles',assinantes:5},{termo:'exemplo gluco official website',assinantes:4},{termo:'exemplo gluco customer reviews',assinantes:3}],
  'Exemplo Nerve':[{termo:'exemplo nerve discount code',assinantes:4}]
};
const cache=new Map();   // produto_id -> [{palavra,assinantes,geral}]
const cachePal=new Map();   // produto_id -> [{termo,assinantes}]
let ligada=false,mandou=false;
const ligou=()=>{try{return localStorage.getItem(LS)==='1'}catch(e){return false}};
const marcar=v=>{try{v?localStorage.setItem(LS,'1'):localStorage.removeItem(LS)}catch(e){}};

// limpa a lista que veio do banco: formato, régua de assinantes, sem palavra de comprador, sem a que já está nas
// negativas do kit e sem a que bloquearia palavra-chave do kit. Locais antes das gerais, as mais repetidas primeiro.
// L: [{palavra,assinantes,geral}], base: negativas que o kit já tem, kws: palavras-chave do kit, nome: do produto
export function filtrarComunidade(L,{base=[],kws=[],nome=''}={}){
  const ja=new Set(base.map(x=>String(x||'').toLowerCase().replace(/["[\]]/g,'').trim()));
  const doNome=new Set(String(nome||'').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean));
  const vistos=new Set(),out=[];
  for(const r of (L||[]).slice().sort((a,b)=>(!!a.geral-!!b.geral)||(b.assinantes-a.assinantes))){
    const p=String(r&&r.palavra||'').toLowerCase().trim(),a=r&&r.assinantes|0,g=!!(r&&r.geral);
    if(!RX.test(p)||vistos.has(p)||ja.has(p))continue;
    if(a<(g?MIN_GERAL:MIN_NEG))continue;
    const ws=p.split(' ');
    if(ws.some(w=>COMPRADOR.test(w)||doNome.has(w)))continue;
    const neg=ws.length>1?`"${p}"`:p;
    if(kws.some(k=>bloqueadaPor(k,[neg])))continue;
    vistos.add(p);out.push({palavra:p,neg,assinantes:a,geral:g});
    if(out.length>=MAX_NEG)break;
  }
  return out;
}

// buscas que venderam pra outros: formato, régua, citam o produto, não repetem palavra do kit e nenhuma negativa do
// kit bloqueia. As mais repetidas primeiro, até 10.
export const RX_PAL=/^[a-z0-9][a-z0-9'&-]*( [a-z0-9'&-]+){0,5}$/;
export function filtrarPalavras(L,{kws=[],negs=[],nome=''}={}){
  const ja=new Set(kws.map(x=>String(x||'').toLowerCase().trim()));
  const doNome=String(nome||'').toLowerCase().split(/[^a-z0-9]+/).filter(w=>w.length>=3);
  const out=[];
  for(const r of (L||[]).slice().sort((a,b)=>b.assinantes-a.assinantes)){
    const k=String(r&&r.termo||'').toLowerCase().replace(/\s+/g,' ').trim(),a=r&&r.assinantes|0;
    if(!RX_PAL.test(k)||k.length<3||k.length>80||a<MIN_NEG||ja.has(k))continue;
    if(!doNome.length||!k.split(' ').some(w=>doNome.includes(w)))continue;
    if(bloqueadaPor(k,negs))continue;
    ja.add(k);out.push({termo:k,assinantes:a});
    if(out.length>=10)break;
  }
  return out;
}

const idDe=n=>{const m=S.meta[n];return m&&m.id!=null?+m.id:null};
// o que já chegou do banco pra esse produto (síncrono, pro kit montar a lista)
export function brutasDe(n){
  if(S.demo)return DEMO[n]||[];
  const id=idDe(n);return id!=null?cache.get(id)||[]:[];
}
export function palavrasBrutasDe(n){
  if(S.demo)return DEMO_PAL[n]||[];
  const id=idDe(n);return id!=null?cachePal.get(id)||[]:[];
}
export const negComuLigada=()=>S.demo||ligada;

// busca as palavras do produto; quem já aceitou manda as suas de novo uma vez por visita (o banco atualiza a data)
export async function carregarNegComu(n){
  if(S.demo||!S.sb)return false;
  const id=idDe(n);if(id==null)return false;
  if(ligou()&&!mandou){mandou=true;try{await S.sb.rpc('compartilhar_negativas')}catch(e){}}
  if(cache.has(id))return false;
  try{
    const[{data,error},pal]=await Promise.all([S.sb.rpc('negativas_comunidade',{p_produto:id}),S.sb.rpc('palavras_comunidade',{p_produto:id}).catch(()=>({error:1}))]);
    if(error)return false;   // sem o SQL: a parte da comunidade não aparece
    ligada=true;
    cache.set(id,(data||[]).map(r=>({palavra:String(r.palavra||''),assinantes:r.assinantes|0,geral:!!r.geral})));
    cachePal.set(id,pal&&!pal.error?(pal.data||[]).map(r=>({termo:String(r.termo||''),assinantes:r.assinantes|0})):[]);
    return true;
  }catch(e){return false}
}

// trecho dentro da caixa de negativas do kit
export function blocoNegComu(L){
  if(!negComuLigada())return'';
  const dica=S.demo?' <small>(palavras fictícias na demonstração)</small>':'';
  const lista=L.length?`<p class="cnote">👥 <b>Mais ${L.length} que outros assinantes já pagaram clique pra descobrir</b>${dica}: puseram como negativa depois de gastar sem vender. Entram no "copiar todas" e no arquivo do Editor. Se alguma for o que o teu público procura, tira antes de subir.</p><ul class="negs">${L.map(r=>`<li>${esc(r.neg)} <span class="tag" title="${r.geral?`${r.assinantes} assinantes puseram essa negativa em 2 ou mais produtos`:`${r.assinantes} assinantes puseram essa negativa nesse produto`}">👥 ${r.assinantes}${r.geral?' · geral':''}</span></li>`).join('')}</ul>`
    :`<p class="cnote">👥 Ainda não há ${MIN_NEG} assinantes com a mesma negativa nesse produto. Quando houver, ela aparece aqui e entra no arquivo do Editor.</p>`;
  if(S.demo)return lista;
  const on=ligou();
  return lista+`<label class="cacc"><input type="checkbox" id="ncAceito"${on?' checked':''}> Compartilhar de forma anônima as negativas de frase e as buscas que venderam que o ZenSpy aplicou na minha conta</label>
   <p class="cnote">Vai só o produto, a palavra negativa (como "insulin" ou "for dogs") e a busca que virou palavra porque vendeu. Não vai teu e-mail, tua conta, custo, venda nem campanha. Os outros só veem quando ${MIN_NEG}+ assinantes puseram a mesma. Desmarcar tira tudo que você mandou.</p>`;
}

// liga o aceite (o kit chama depois de pintar a caixa); repintar: refaz a caixa com a lista nova
export function ligarNegComu(repintar){
  const ck=$('ncAceito');if(!ck)return;
  ck.onchange=async()=>{
    try{
      if(ck.checked){
        const{data,error}=await S.sb.rpc('compartilhar_negativas');if(error)throw error;
        marcar(true);mandou=true;
        toast(data>0?`Obrigado: ${data} ${data===1?'negativa entrou':'negativas entraram'} na soma anônima.`:'Ligado. As negativas de frase que o ZenSpy aplicar na tua conta entram na soma anônima.');
      }else{
        const{error}=await S.sb.rpc('apagar_minhas_negativas');if(error)throw error;
        marcar(false);toast('Pronto: tuas negativas saíram da soma.');
      }
      cache.clear();cachePal.clear();if(repintar)repintar();
    }catch(e){console.error(e);ck.checked=!ck.checked;toast('Não deu agora. Tenta de novo daqui a pouco.')}
  };
}

// caixa das buscas que venderam pra outros assinantes (no kit, logo depois das palavras)
export function blocoPalComu(L,fmtKw=k=>k){
  if(!negComuLigada()||!L.length)return'';
  const dica=S.demo?' <small>(buscas fictícias na demonstração)</small>':'';
  return`<div class="kbox"><h4>👥 Buscas que venderam pra outros assinantes</h4><p class="cnote">${L.length===1?'Essa busca vendeu':`Essas ${L.length} buscas venderam`} dentro da meta pra ${MIN_NEG}+ assinantes, que puseram como palavra na conta${dica}. Entram no arquivo do Editor e na campanha direto na conta junto com as tuas.</p><ul class="negs">${L.map(r=>`<li>${esc(fmtKw(r.termo))} <span class="tag" title="${r.assinantes} assinantes venderam com essa busca">👥 ${r.assinantes}</span></li>`).join('')}</ul></div>`;
}
