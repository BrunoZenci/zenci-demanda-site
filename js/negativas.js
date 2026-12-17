// Negativa que bloqueia a tua palavra: lê a lista de negativas que o assinante baixa do Google Ads (tela
// Palavras-chave negativas, ou uma lista de negativas) e confere, pelas regras do Google, se alguma bloqueia
// uma palavra da campanha ou um termo de pesquisa que já vendeu. Lista de negativa baixada da internet costuma
// trazer "review", "reviews", "scam" e "complaints", que matam o fundo de funil do afiliado.
// Regras (support.google.com/google-ads/answer/2453972): ampla bloqueia quando a busca tem todas as palavras da
// negativa, em qualquer ordem; frase, quando as palavras vêm juntas e na mesma ordem; exata, quando a busca é só
// a negativa. A negativa não pega variação: "pill" não bloqueia "pills"; caixa não importa; símbolo importa.
// Só leitura e conta: não mexe na tela.

const RX={
  neg:/^(negative keyword|negative keywords|keyword|palavra-chave negativa|palavras-chave negativas|palavra-chave)$/,
  tipo:/^(match type|negative keyword match type|tipo de correspondência|tipo de correspondência da palavra-chave negativa)$/,
  camp:/^(campaign|campanha)$/,
  lista:/^(negative keyword list|shared set|lista de palavras-chave negativas|lista de palavras negativas|lista)$/,
  nivel:/^(level|added to|nível|adicionada a|adicionado a)$/,
  cliques:/^(clicks|cliques)$/,
};
const tira=s=>String(s||'').replace(/^\uFEFF/,'').trim().toLowerCase();

// separa uma linha de .csv (vírgula ou tabulação, com aspas)
function linhaCsv(l,sep){
  const r=[];let c='',q=false;
  for(let i=0;i<l.length;i++){const ch=l[i];
    if(q){if(ch==='"'){if(l[i+1]==='"'){c+='"';i++}else q=false}else c+=ch}
    else if(ch==='"')q=true;else if(ch===sep){r.push(c);c=''}else c+=ch}
  r.push(c);return r;
}

// tipo da negativa pelo texto ([x] exata, "x" frase) ou pela coluna de correspondência
export function tipoNeg(txt,col=''){
  const t=String(txt||'').trim(),c=tira(col);
  if(/^\[.*\]$/.test(t)||/exact|exata/.test(c))return'exata';
  if(/^".*"$/.test(t)||/phrase|frase/.test(c))return'frase';
  return'ampla';
}
// palavras como o Google compara: sem caixa, sem colchete ou aspas em volta, sem o + da antiga ampla modificada
export function palavras(s){
  return String(s||'').normalize('NFKC').toLowerCase().replace(/^[\s\["]+|[\s\]"]+$/g,'').split(/\s+/).map(w=>w.replace(/^\+/,'')).filter(Boolean);
}
// a negativa bloqueia essa busca?
export function bloqueia(neg,busca){
  const N=palavras(neg.txt),B=palavras(busca);if(!N.length||!B.length)return false;
  if(neg.tipo==='exata')return N.length===B.length&&N.every((w,i)=>w===B[i]);
  if(neg.tipo==='frase'){for(let i=0;i+N.length<=B.length;i++)if(N.every((w,j)=>w===B[i+j]))return true;return false}
  const S=new Set(B);return N.every(w=>S.has(w));
}
// mesma negativa com plural/singular trocado (só tira o "s" do fim): o Google não pega sozinho
const sing=w=>w.length>3&&/s$/.test(w)&&!/ss$/.test(w)?w.slice(0,-1):w;
function quaseBloqueia(neg,busca){
  if(bloqueia(neg,busca))return false;
  const s=x=>palavras(x).map(sing).join(' ');
  return bloqueia({...neg,txt:s(neg.txt)},s(busca));
}

// -> {negativas:[{txt,tipo,camp,lista}]} ou {erro}
export function lerNegativas(txt){
  txt=String(txt||'');
  const L0=txt.split(/\r?\n/);let h=-1,sep=',',cab=[];
  const titulo=L0.slice(0,3).join(' ').toLowerCase();
  for(let i=0;i<Math.min(10,L0.length);i++){
    const s=L0[i].includes('\t')?'\t':',';const cs=linhaCsv(L0[i],s).map(tira);
    if(cs.some(x=>RX.cliques.test(x)))continue;              // relatório com cliques é de palavras ou termos, não de negativas
    const ehNeg=cs.some(x=>/negativ/.test(x))||/negativ/.test(titulo);
    if(ehNeg&&cs.filter(Boolean).length>=2&&cs.some(x=>RX.neg.test(x))){h=i;sep=s;cab=cs;break}
  }
  if(h<0)return{erro:'Não achei a coluna de palavras negativas.'};
  const ix=re=>cab.findIndex(x=>re.test(x)),c={neg:ix(RX.neg),tipo:ix(RX.tipo),camp:ix(RX.camp),lista:ix(RX.lista),nivel:ix(RX.nivel)};
  const negativas=[],vistas=new Set();
  for(const l of L0.slice(h+1)){
    if(!l.trim())continue;const r=linhaCsv(l,sep);
    const t=String(r[c.neg]||'').trim();if(!t||/^(total|--)/i.test(t))continue;
    const tipo=tipoNeg(t,c.tipo>=0?r[c.tipo]:'');
    const camp=c.camp>=0?String(r[c.camp]||'').trim():'';
    const k=tipo+'|'+palavras(t).join(' ')+'|'+camp.toLowerCase();if(vistas.has(k))continue;vistas.add(k);
    negativas.push({txt:palavras(t).join(' '),tipo,camp:/^(--|all|todas)/i.test(camp)?'':camp,lista:c.lista>=0?String(r[c.lista]||'').trim():''});
  }
  if(!negativas.length)return{erro:'A lista de negativas veio vazia.'};
  return{negativas};
}

// mesma campanha? (negativa sem campanha vale pra conta toda ou pra lista ligada)
const mesmaCamp=(n,x)=>!n.camp||!x.camp||n.camp.toLowerCase()===String(x.camp).toLowerCase();

// {kws, ter} juntados pelo Piloto (txt, tipo, camp, custo, vendas, cliques)
export function conflitos(negs,{kws=[],ter=[]}={}){
  const pal=[],vend=[],plural=[];
  for(const n of negs){
    const k=kws.filter(x=>mesmaCamp(n,x)&&bloqueia(n,x.txt));
    if(k.length)pal.push({neg:n,itens:k});
    const v=ter.filter(x=>x.vendas>0&&mesmaCamp(n,x)&&bloqueia(n,x.txt));
    if(v.length)vend.push({neg:n,itens:v,vendas:v.reduce((a,x)=>a+x.vendas,0)});
    const p=ter.filter(x=>!x.vendas&&x.custo>0&&mesmaCamp(n,x)&&quaseBloqueia(n,x.txt));
    if(p.length)plural.push({neg:n,itens:p,custo:p.reduce((a,x)=>a+x.custo,0)});
  }
  vend.sort((a,b)=>b.vendas-a.vendas);plural.sort((a,b)=>b.custo-a.custo);
  return{pal,vend,plural,n:negs.length};
}

// palavras da lista que alguma negativa da mesma campanha bloqueia (o kit usa pra não exportar palavra morta)
export function bloqueadaPor(kw,negs){return(negs||[]).map(n=>typeof n==='string'?{txt:n,tipo:tipoNeg(n)}:n).find(n=>bloqueia(n,kw))||null}

const fmtNeg=n=>n.tipo==='exata'?`[${n.txt}]`:n.tipo==='frase'?`"${n.txt}"`:n.txt;
export function negativasH(C,{esc,us}){
  if(!C)return'';
  const onde=n=>n.lista?` (na lista ${esc(n.lista)})`:n.camp?` (na campanha ${esc(n.camp)})`:'';
  const tipo=n=>n.tipo==='exata'?'exata':n.tipo==='frase'?'de frase':'ampla';
  if(!C.pal.length&&!C.vend.length&&!C.plural.length)
    return`<div class="pneg"><p><b>🚫 Negativas</b></p><p class="cnote">Conferi ${C.n} ${C.n===1?'negativa':'negativas'}: nenhuma bloqueia palavra tua nem termo que vendeu.</p></div>`;
  const li=(g,f)=>`<li><b>${esc(fmtNeg(g.neg))}</b>${onde(g.neg)} <small>${f(g)}</small></li>`;
  const lst=L=>L.slice(0,4).map(x=>esc(x.txt)).join(', ')+(L.length>4?` e mais ${L.length-4}`:'');
  return`<div class="pneg"><p><b>🚫 Negativas que atrapalham</b></p>
   ${C.pal.length?`<p>${C.pal.length===1?'Uma negativa bloqueia':`${C.pal.length} negativas bloqueiam`} palavra tua: o anúncio não aparece nessas buscas, mesmo com a palavra ativa. Tira essa negativa da campanha ou da lista.</p><ul class="negs">${C.pal.slice(0,8).map(g=>li(g,g=>`negativa ${tipo(g.neg)} · bloqueia ${lst(g.itens)}`)).join('')}</ul>`:''}
   ${C.vend.length?`<p>${C.vend.length===1?'Uma negativa bloqueia':`${C.vend.length} negativas bloqueiam`} termo que já vendeu. Se ela entrou depois da venda, está cortando comprador.</p><ul class="negs">${C.vend.slice(0,8).map(g=>li(g,g=>`${g.vendas} ${g.vendas===1?'venda':'vendas'} em ${lst(g.itens)}`)).join('')}</ul>`:''}
   ${C.plural.length?`<p>A negativa não pega plural nem singular sozinha. Esses termos gastaram sem vender e passaram por ela:</p><ul class="negs">${C.plural.slice(0,8).map(g=>li(g,g=>`não pegou ${lst(g.itens)} · ${us(g.custo)}`)).join('')}</ul><p class="kcsv"><button type="button" class="kbtn" data-cp="${esc([...new Set(C.plural.flatMap(g=>g.itens.map(x=>`[${x.txt}]`)))].join('\n'))}">copiar como negativas exatas</button></p>`:''}
   <p class="cnote">Regra do Google: ampla bloqueia quando a busca tem todas as palavras dela, frase quando vêm juntas na ordem, exata quando a busca é só ela. Lista de negativa pronta da internet costuma trazer review, reviews, scam e complaints: pro afiliado de fundo de funil, essas são as buscas que vendem.</p></div>`;
}
export const NEG_CSS='.pneg{margin:.8em 0}.pneg .negs b{font-weight:600}';
