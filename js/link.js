// Conferência do link de afiliado, antes de ele ir pra página: os erros que fazem a venda não ser tua ou não voltar
// pro Google, sem sair do navegador e sem visitar o link.
//  - texto de exemplo esquecido no link (TEUAPELIDO, YOUR_ID, {affiliate}): a rede não sabe de quem é a venda;
//  - endereço da página do produtor sem nenhum parâmetro: é a página de vendas, não o teu link;
//  - ClickBank sem affiliate= ou vendor=, com vendor de outro produto ou apelido diferente do teu;
//  - link encurtado (bit.ly e parecidos): o código do clique não passa e a venda não volta pro Google;
//  - http: a ClickBank pede https (support.clickbank.com, artigo 10535018).
// Teste final da ClickBank: no formulário de pedido, o valor depois de affiliate= vai no Decode das HopLink Tools
// e tem que mostrar o teu apelido (onboarding.clickbank.com, artigo 10562395).
import {ofertas} from './stats.js?v=14';

// texto de exemplo: um pedaço inteiro do link (valor, pasta ou subdomínio) igual a um marcador, ou chaves e colchetes
const MARCA=/^(teu_?apelido|seu_?apelido|apelido|your_?(nick|nickname|id|affiliate|aff|name)|affiliate_?id|aff_?id|nick|nickname|x{3,})$/i;
// olha só os valores (subdomínio, pastas e valores dos parâmetros), nunca o nome do parâmetro (affiliate_id=123 é normal)
const temExemplo=L=>{let t=L;try{t=decodeURIComponent(L)}catch(e){}if(/[{}<>\[\]]/.test(t))return true;
  let u;try{u=new URL(L)}catch(e){return false}
  const partes=[...u.hostname.split('.'),...u.pathname.split('/'),...[...u.searchParams.values()]].map(x=>{try{return decodeURIComponent(x)}catch(e){return x}});
  return partes.some(x=>MARCA.test(x.trim()))};
const ENCURTA=/^(bit\.ly|tinyurl\.com|cutt\.ly|t\.co|ow\.ly|is\.gd|rebrand\.ly|shorturl\.at|rb\.gy|tiny\.cc|buff\.ly|s\.id|v\.gd)$/i;
const host=u=>{try{return new URL(u).hostname.toLowerCase().replace(/^www\./,'')}catch(e){return''}};
const dom=h=>h.split('.').slice(-2).join('.');

// {erros:[], avisos:[], rede:'clickbank'|'', teste:''}; meta = S.meta[n] (opcional), nick = apelido salvo na ClickBank
export function checarLink(link,{meta=null,nick=''}={}){
  const L=String(link||'').trim(),erros=[],avisos=[];let rede='',teste='';
  if(!L)return{erros,avisos,rede,teste,vazio:true};
  if(/^http:\/\//i.test(L))erros.push('O link começa com http://. Usa o link com https://, que é o que a rede entrega hoje.');
  let u=null;try{u=new URL(L)}catch(e){}
  if(!u||!/^https?:$/.test(u.protocol)){erros.push('Isso não parece um endereço. Cola o link de afiliado inteiro, começando com https://.');return{erros,avisos,rede,teste}}
  const h=host(L);
  if(temExemplo(L))erros.push('O link ainda tem o texto de exemplo no lugar do teu ID (como TEUAPELIDO ou YOUR_ID). Assim a rede não sabe que a venda é tua: troca pelo teu apelido ou pega o link pronto no painel da rede.');
  if(ENCURTA.test(h))erros.push(`O link é encurtado (${h}). O código do clique não passa pelo encurtador, então a venda não volta pro Google. Usa o link direto da rede.`);
  if(/(^|\.)hop\.clickbank\.net$/.test(h)){
    rede='clickbank';
    const q=u.searchParams,aff=(q.get('affiliate')||'').toLowerCase(),ven=(q.get('vendor')||'').toLowerCase();
    if(h==='hop.clickbank.net'){
      if(!aff)erros.push('O link da ClickBank está sem affiliate= (o teu apelido). Sem ele a venda não é tua.');
      if(!ven)erros.push('O link da ClickBank está sem vendor= (o produto). Pega o link pronto no botão Promote do produto.');
    }
    const cbs=(meta?ofertas(meta):[]).filter(o=>o&&/clickbank/i.test(o.plataforma||'')&&o.id_plataforma).map(o=>String(o.id_plataforma).toLowerCase());
    const venSub=h.split('.').length>=4?h.split('.')[h.split('.').length-4]:'';
    const v=ven||venSub;
    if(v&&cbs.length&&!cbs.includes(v))avisos.push(`O link é do vendor ${v}, e este produto na ClickBank é ${cbs.join(' ou ')}. Confere se não copiou o link de outro produto.`);
    if(aff&&nick&&aff!==String(nick).toLowerCase()&&!MARCA.test(aff))avisos.push(`O apelido no link é ${aff}, e o que você salvou no ZenSpy é ${nick}. Se não for teu, a comissão vai pra outra pessoa.`);
    teste='Teste antes de ligar: abre o link, clica em comprar até o formulário de pedido da ClickBank, copia o valor que aparece depois de affiliate= no rodapé e cola no Decode das HopLink Tools, no painel da ClickBank. Tem que aparecer o teu apelido.';
  }else if(meta&&!erros.length){
    // página do produtor colada no lugar do link: mesmo domínio da oferta e nenhum parâmetro
    const prod=new Set(ofertas(meta).map(o=>o&&host(o.url||'')).concat(host(meta.url||'')).filter(Boolean).map(dom));
    if(prod.has(dom(h))&&!u.search&&!/\/(aff|ref|go|redir|track|r)\//i.test(u.pathname))
      erros.push('Esse é o endereço da página de vendas do produtor, sem o teu ID de afiliado. Sem ele a venda não é tua: pega o teu link no painel da rede.');
    else avisos.push('Fora da ClickBank, confere no painel da rede qual campo volta no relatório de vendas (subid, sid ou parecido) e escreve esse nome na ponte de conversões. Depois faz uma compra de teste ou pede pro gerente conferir o link.');
  }
  return{erros,avisos,rede,teste};
}

export function linkH(R,esc){
  if(!R||R.vazio)return'';
  if(!R.erros.length&&!R.avisos.length&&!R.teste)return'';
  const li=(c,x)=>`<li class="${c}">${esc(x)}</li>`;
  const ok=!R.erros.length&&R.rede==='clickbank'?'<li class="lkok">✅ Link da ClickBank com apelido e produto.</li>':'';
  return`<ul class="lkchk">${R.erros.map(x=>li('lkerr','⛔ '+x)).join('')}${R.avisos.map(x=>li('lkav','⚠ '+x)).join('')}${ok}${R.teste&&!R.erros.length?li('lkt','🧪 '+R.teste):''}</ul>`;
}

// liga a conferência num campo (id) e mostra embaixo, num elemento (outId)
export function ligarLink(id,outId,ctx,esc){
  const i=document.getElementById(id),o=document.getElementById(outId);if(!i||!o||i.dataset.lk)return;
  i.dataset.lk='1';
  const pinta=()=>{o.innerHTML=linkH(checarLink(i.value,typeof ctx==='function'?ctx():ctx),esc)};
  i.addEventListener('input',pinta);pinta();
}
// pra travar o download: primeiro erro ou ''
export const erroLink=(link,ctx)=>checarLink(link,ctx).erros[0]||'';
