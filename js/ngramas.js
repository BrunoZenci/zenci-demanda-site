// Palavras soltas que gastam sem vender (análise de n-gramas do relatório de termos de pesquisa).
// Um termo sozinho quase nunca gasta o bastante pra virar negativa, mas a mesma palavra ("free", "remedy",
// "home") repetida em vários termos soma o gasto. Aqui o ZenSpy quebra cada termo em palavras e pares de
// palavras, soma cliques, custo e vendas de todos os termos que têm cada pedaço e mostra os que gastaram sem
// vender em 2+ termos. Sugere a negativa de frase com o pedaço, que pega qualquer busca com ele.
// Fontes: wordstream.com/blog/n-gram-google-ads-script e ajuda do Google Ads (answer/7102466, ideias de
// negativas pelo relatório de termos; answer/2453972, regras de negativa).
// Fica de fora: o nome do produto, palavras vazias (the, for, is…) e palavras de quem está decidindo comprar
// (review, scam, price…): pro afiliado de fundo de funil essas são as buscas que vendem. Quando uma delas
// gasta sem vender, o problema costuma estar na página ou no anúncio, não na busca.
import {bloqueia,palavras} from './negativas.js?v=2';

const VAZIA=new Set('a an the of for to in on at by with and or is are be it its my me i you your this that what which how does do did can should will vs versus from about as near best top'.split(' '));
export const COMPRADOR=/^(reviews?|legit|scam|scams|complaints?|price|prices|pricing|cost|costs|buy|order|official|website|site|discount|coupon|codes?|works?|working|real|honest|results?|worth|safe|ingredients?|side|effects?|amazon|walmart|bottles?)$/;

const toks=s=>palavras(s).map(w=>w.replace(/[^a-z0-9'&-]/g,'')).filter(w=>w.length>1&&!/^\d+$/.test(w));

// termos: [{txt,custo,cliques,vendas}]; nome: nome do produto em palavras-chave; meta: custo por venda alvo;
// kws: [{txt}] palavras ativas (não sugere pedaço que bloqueia palavra tua).
// -> {sug:[{txt,custo,cliques,termos,ex}], comprador:[{txt,custo,termos}], bloq:[{txt,kw}]}
export function pedacos(termos,{nome='',meta=0,kws=[]}={}){
  const doNome=new Set(toks(nome)),M=new Map();
  for(const t of termos||[]){
    const w=toks(t.txt);if(!w.length)continue;
    const vistos=new Set();
    for(let i=0;i<w.length;i++){
      for(const g of[[w[i]],w[i+1]?[w[i],w[i+1]]:null]){
        if(!g||g.some(x=>doNome.has(x)||VAZIA.has(x)))continue;
        const k=g.join(' ');if(vistos.has(k))continue;vistos.add(k);
        const a=M.get(k)||{txt:k,n:g.length,custo:0,cliques:0,vendas:0,termos:0,ex:[]};
        a.custo+=+t.custo||0;a.cliques+=+t.cliques||0;a.vendas+=+t.vendas||0;a.termos++;
        if(a.ex.length<3)a.ex.push(t.txt);M.set(k,a);
      }
    }
  }
  const piso=meta>0?meta/2:0;
  const ruins=[...M.values()].filter(a=>a.vendas===0&&a.termos>=2&&a.custo>0&&a.custo>=piso).sort((a,b)=>b.custo-a.custo);
  const cand=[],comprador=[],bloq=[];
  for(const a of ruins){
    const ws=a.txt.split(' ');
    if(ws.some(w=>COMPRADOR.test(w))){if(a.n===1)comprador.push(a);continue}
    const kw=(kws||[]).find(k=>bloqueia({txt:a.txt,tipo:'frase'},k.txt));
    if(kw){bloq.push({...a,kw:kw.txt});continue}
    cand.push(a);
  }
  // par x palavras soltas: se uma palavra do par aparece em mais termos ruins, ela sozinha já pega o par (sai o par);
  // se as duas aparecem só nos termos do par, fica o par, que diz mais e bloqueia menos
  const um=new Map(cand.filter(a=>a.n===1).map(a=>[a.txt,a])),fora=new Set();
  for(const p of cand.filter(a=>a.n===2)){
    const ws=p.txt.split(' ').map(w=>um.get(w));
    if(ws.some(w=>w&&w.termos>p.termos))fora.add(p.txt);
    else ws.forEach(w=>{if(w)fora.add(w.txt)});
  }
  const fim=cand.filter(a=>!fora.has(a.txt));
  return{sug:fim.slice(0,10),comprador:comprador.slice(0,5),bloq:bloq.slice(0,5)};
}

export function pedacosH(R,{esc,us}){
  if(!R||(!R.sug.length&&!R.comprador.length))return'';
  const it=a=>`<small>${a.termos} termos · ${us(a.custo)} sem venda · ex.: ${esc(a.ex.slice(0,2).join(' / '))}</small>`;
  return`<div class="pngr"><p><b>✂️ Palavras soltas que gastam sem vender</b>${R.sug.length?` <button type="button" class="kbtn" data-cp="${esc(R.sug.map(a=>`"${a.txt}"`).join('\n'))}">copiar ${R.sug.length} como negativas de frase</button>`:''}</p>
   ${R.sug.length?`<p class="cnote">Nenhum termo sozinho gastou muito, mas a mesma palavra aparece em vários e soma o gasto. Negativa de frase com ela tira todas essas buscas de uma vez.</p>
   <ul class="negs">${R.sug.map(a=>`<li>"${esc(a.txt)}" ${it(a)}</li>`).join('')}</ul>`:''}
   ${R.bloq.length?`<p class="cnote">Ficou de fora porque bloquearia palavra tua: ${R.bloq.map(a=>`"${esc(a.txt)}" (${esc(a.kw)})`).join(', ')}.</p>`:''}
   ${R.comprador.length?`<p class="cnote">Gastaram sem vender, mas são palavras de quem está decidindo comprar: ${R.comprador.map(a=>`<b>${esc(a.txt)}</b> (${us(a.custo)} em ${a.termos} termos)`).join(', ')}. Não negativa: confere se o anúncio e a página respondem essa dúvida.</p>`:''}
   <p class="cnote">Confere a lista antes de subir: uma palavra pode estar em busca boa que ainda não vendeu por pouco dado.</p></div>`;
}
export const NGR_CSS='.pngr{margin:.8em 0}';
