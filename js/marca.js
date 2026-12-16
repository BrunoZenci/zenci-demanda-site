// Selo "pode usar a marca?": muitos produtores proíbem o afiliado de anunciar no nome do produto (brand bidding)
// e cortam a comissão de quem faz. Três estados:
//  proibido  : a rede marcou a restrição na oferta (restricoes com brand/trademark/marca ou que proíbe Google),
//              ou a página pública de afiliados do produtor disse que não pode (m.marca, quando o robô ler);
//  permitido : a página pública de afiliados do produtor disse que pode (m.marca='permitido', quando o robô ler);
//  confirmar : ninguém disse nada. O ZenSpy não sabe, então lembra de conferir antes de subir a campanha.
// Nunca diz "liberado" sem fonte: sem dado, é sempre "confirmar".
import {restricaoBruta,proibeGoogle} from './stats.js?v=14';

const PROIBE_MARCA=/brand|trademark|\bmarca\b/i;

export function marcaDe(m){
  m=m||{};
  if(proibeGoogle(m))return{st:'proibido',rot:'Não pode',por:'rede',txt:'A rede proíbe anunciar essa oferta no Google Ads.'};
  if(PROIBE_MARCA.test(restricaoBruta(m)))return{st:'proibido',rot:'Não pode',por:'rede',txt:'A rede proíbe anunciar no nome desse produto (sem brand bidding).'};
  const p=String(m.marca||'').toLowerCase();
  if(p==='proibido')return{st:'proibido',rot:'Não pode',por:'produtor',txt:'A página de afiliados do produtor diz que não pode anunciar no nome do produto.'};
  if(p==='permitido')return{st:'permitido',rot:'Pode',por:'produtor',txt:'A página de afiliados do produtor diz que pode anunciar no nome do produto.'};
  return{st:'confirmar',rot:'Confirmar antes',por:'',txt:'Nem a rede nem o produtor marcaram uma regra pra essa oferta.'};
}

// busca no Google pela regra de afiliados do produtor (abre numa aba; o ZenSpy não lê nada disso)
export const buscaRegra=n=>`https://www.google.com/search?q=${encodeURIComponent(`"${n}" affiliate program brand bidding OR trademark OR PPC`)}`;

const ICONE={proibido:'⛔',permitido:'✓',confirmar:'?'};
const COMO='Procura na página de afiliados do produtor (costuma ser "Affiliates", "JV" ou "Partners", no rodapé do site) por "brand bidding", "trademark" ou "PPC", ou pergunta pro gerente da rede.';

// bloco curto pro dossiê (embaixo de "Onde promover")
export function seloMarcaH(n,m,esc){
  const k=marcaDe(m);
  const corpo=k.st==='confirmar'
    ?`<p>Muitos produtores proíbem o afiliado de anunciar com o nome do produto e cortam a comissão de quem faz. ${COMO} Confirma antes de subir a campanha.</p>`
    :k.st==='permitido'
    ?`<p>${esc(k.txt)} Guarda um print da regra: ela pode mudar.</p>`
    :`<p>${esc(k.txt)} Usa palavras do nicho e confirma com o gerente antes de subir.</p>`;
  return`<div class="marca m-${k.st}"><b><span class="mi" aria-hidden="true">${ICONE[k.st]}</span>Pode usar a marca? <span class="mst">${esc(k.rot)}</span></b>${corpo}${k.st!=='proibido'?`<a class="oflk" href="${esc(buscaRegra(n))}" target="_blank" rel="noopener nofollow noreferrer">Procurar a regra de afiliados do produtor ↗</a>`:''}</div>`;
}

// linha pro texto do kit completo
export function linhaKit(m){
  const k=marcaDe(m);
  return k.st==='confirmar'?'Marca: confirmar na página de afiliados do produtor (brand bidding) antes de subir.'
    :k.st==='permitido'?'Marca: o produtor permite anunciar no nome do produto.':'Marca: não pode anunciar no nome do produto.';
}

// caixa do kit; a de "sem brand bidding" já existe no kit, então aqui só os outros casos
export function caixaKit(n,m,esc){
  const k=marcaDe(m);
  if(/brand/i.test(restricaoBruta(m)))return'';   // o kit já mostra "⚠ Sem brand bidding"
  return seloMarcaH(n,m,esc).replace('class="marca','class="kbox marca');
}
