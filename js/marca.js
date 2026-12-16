// Selo "pode usar a marca?": muitos produtores proíbem o afiliado de anunciar no nome do produto (brand bidding)
// e cortam a comissão de quem faz. Três estados:
//  proibido  : a rede marcou a restrição na oferta (restricoes com brand/trademark/marca ou que proíbe Google),
//              ou a página pública de afiliados do produtor disse que não pode (m.marca, quando o robô ler);
//  permitido : a página pública de afiliados do produtor disse que pode (m.marca='permitido', quando o robô ler);
//  confirmar : ninguém disse nada. O ZenSpy não sabe, então lembra de conferir antes de subir a campanha.
// Nunca diz "liberado" sem fonte: sem dado, é sempre "confirmar".
import {restricaoBruta,proibeGoogle} from './stats.js?v=14';
import {S} from './state.js';
import {urlSegura} from './util.js';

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

const dataBr=d=>{const t=Date.parse(d);return isNaN(t)?'':new Date(t).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit',timeZone:'America/Sao_Paulo'})};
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
  const fonte=k.por==='produtor'&&urlSegura(m.marca_url)?`<a class="oflk" href="${esc(urlSegura(m.marca_url))}" target="_blank" rel="noopener nofollow noreferrer">Ver a página de afiliados do produtor ↗</a>${m.marca_em?`<small class="mem">Lida pelo robô do ZenSpy em ${esc(dataBr(m.marca_em))}.</small>`:''}`:'';
  const busca=k.st!=='proibido'&&!fonte?`<a class="oflk" href="${esc(buscaRegra(n))}" target="_blank" rel="noopener nofollow noreferrer">Procurar a regra de afiliados do produtor ↗</a>`:'';
  return`<div class="marca m-${k.st}" data-marca="${esc(n)}"><b><span class="mi" aria-hidden="true">${ICONE[k.st]}</span>Pode usar a marca? <span class="mst">${esc(k.rot)}</span></b>${corpo}${fonte}${busca}</div>`;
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

// Regra que o robô leu na página de afiliados do produtor (paginas_produtor.sinais.marca, robo/marca.py).
// Só "permitido" ou "proibido" mudam o selo; "confirmar" (achou a página, sem regra) segue como sem dado.
// Depois de carregar, redesenha os selos abertos desse produto.
const DEMO_MARCA={'Exemplo Nerve':{st:'permitido',url:'https://example.com/exemplo-nerve/affiliates',em:'2026-12-14T10:41:00+00:00'}};
const feitos=new Set();
export async function carregarMarca(n,esc){
  const m=S.meta[n];if(!m||feitos.has(n))return;
  feitos.add(n);
  let r=null;
  if(S.demo)r=DEMO_MARCA[n]||null;
  else if(S.sb&&m.id){
    try{
      const{data,error}=await S.sb.from('paginas_produtor').select('marca:sinais->marca').eq('produto_id',m.id);
      if(error)throw error;
      const L=(data||[]).map(x=>x.marca).filter(x=>x&&typeof x==='object');
      r=L.find(x=>x.st==='proibido')||L.find(x=>x.st==='permitido')||null;   // proibido vence
    }catch(e){feitos.delete(n);return}
  }
  if(!r||(r.st!=='permitido'&&r.st!=='proibido'))return;
  m.marca=r.st;m.marca_url=r.url||'';m.marca_em=r.em||'';
  if(typeof document==='undefined')return;
  document.querySelectorAll('.marca[data-marca]').forEach(el=>{
    if(el.dataset.marca!==n)return;
    const kit=el.classList.contains('kbox');
    const h=kit?caixaKit(n,m,esc):seloMarcaH(n,m,esc);
    if(!h){el.remove();return}
    el.outerHTML=h;
  });
}
