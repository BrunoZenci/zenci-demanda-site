// Mesmo recado do clique à página: a palavra que mais gasta precisa aparecer no anúncio e no topo da página.
// O Google mede isso na Relevância do anúncio e na Experiência na página; quem busca "does X work" e cai num
// anúncio que só fala de preço, ou numa página que abre com outro assunto, volta pra busca.
// Lê o relatório de Anúncios do Google Ads (Títulos 1 a 15, Descrições 1 a 4) e o título do topo da página que o
// assinante escreve. Não abre a página dele: tudo fica no navegador. A parte que lê e compara não mexe na tela.
import {lerCsv} from './conversoes.js?v=24';

const tira=s=>String(s||'').toLowerCase().replace(/^\uFEFF/,'').replace(/["']/g,'').replace(/\s+/g,' ').trim();
const RXT=/^(headline|título|titulo|title)( \d{1,2})?$/;
const RXD=/^(description|descrição|descricao)( \d)?$/;
const RXU=/^(final url|url final|urls finais|final urls)$/;

// relatório da tela Anúncios -> {anuncios:true, titulos:[...], descricoes:[...], urls:[...]} ou {erro}
export function lerAnuncios(txt){
  const L0=String(txt||'').split(/\r?\n/);
  let h=-1;
  for(let i=0;i<Math.min(10,L0.length);i++){const t=(lerCsv(L0[i])[0]||[]).map(tira);if(t.some(x=>RXT.test(x))){h=i;break}}
  if(h<0)return{erro:'Não achei as colunas de título do anúncio.'};
  const L=lerCsv(L0.slice(h).join('\n')),cab=L[0].map(tira);
  const it=cab.map((x,i)=>RXT.test(x)?i:-1).filter(i=>i>=0),id=cab.map((x,i)=>RXD.test(x)?i:-1).filter(i=>i>=0),iu=cab.findIndex(x=>RXU.test(x));
  const T=new Set(),D=new Set(),U=new Set();
  const ok=v=>{const s=String(v||'').trim();return s&&s!=='--'&&!/^total/i.test(s)?s:''};
  for(const r of L.slice(1)){
    if(/^total/i.test(String(r[0]||'').trim()))continue;
    for(const i of it){const s=ok(r[i]);if(s)T.add(s)}
    for(const i of id){const s=ok(r[i]);if(s)D.add(s)}
    if(iu>=0){const s=ok(r[iu]);if(s)U.add(s.replace(/^\[|\]$/g,'').replace(/^"|"$/g,''))}
  }
  if(!T.size)return{erro:'O relatório de anúncios não tem títulos.'};
  return{anuncios:true,titulos:[...T],descricoes:[...D],urls:[...U]};
}

// palavras que não carregam o recado
const VAZIA=new Set('a an and the of for to in on at by with is are it its does do did can should what how where when which who why my your this that vs or from'.split(' '));
// mesma ideia dita de outro jeito (o anúncio pode dizer "Reviews" e a palavra "review")
const SIN=[['review','reviews','reviewed','rating','ratings','analysis','análise','reseña','avis','bewertung'],
  ['price','prices','pricing','cost','costs','cheap','discount','deal','preço','precio','prix','preis'],
  ['legit','legitimate','scam','real','fake','trust','honest'],
  ['work','works','working','effective','results','result','worth'],
  ['buy','order','purchase','shop','official','store','comprar'],
  ['ingredient','ingredients','formula','label','contains'],
  ['side','effects','effect','safe','safety','risks'],
  ['complaint','complaints','problem','problems','issue','issues']];
const raiz=w=>{for(const g of SIN)if(g.includes(w))return g[0];return w.length>4?w.replace(/(es|s)$/,''):w};
const palavras=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9& ]+/g,' ').split(/\s+/).filter(Boolean);

// a palavra-chave em 2 partes: o nome do produto e o que a pessoa quer saber dele
export function partes(kw,nome){
  const n=new Set(palavras(nome)),w=palavras(String(kw||'').replace(/^[\["+]+|[\]"]+$/g,''));
  return{nome:w.filter(x=>n.has(x)),quer:[...new Set(w.filter(x=>!n.has(x)&&!VAZIA.has(x)).map(raiz))]};
}
// o texto fala do nome e do que a pessoa quer?
export function cobre(textos,kw,nome){
  const P=partes(kw,nome),txt=(Array.isArray(textos)?textos:[textos]).join(' '),W=new Set(palavras(txt)),R=new Set([...W].map(raiz));
  const temNome=!P.nome.length||P.nome.every(x=>W.has(x));
  const falta=P.quer.filter(x=>!R.has(x));
  return{temNome,falta,ok:temNome&&!falta.length};
}

// kws: palavras juntadas (do maior gasto pro menor); ads: lerAnuncios; pagina: título do topo da página
export function recado({kws,ads,pagina,nome,ehAiMax=()=>false,max=3}){
  const top=(kws||[]).filter(k=>k.custo>0&&!ehAiMax(k.tipo));
  const vistos=new Set(),L=[];
  for(const k of top){const t=String(k.txt).toLowerCase();if(vistos.has(t))continue;vistos.add(t);L.push(k);if(L.length>=max)break}
  if(!L.length)return null;
  const tot=top.reduce((a,k)=>a+k.custo,0)||1;
  const linhas=L.map(k=>({txt:k.txt,custo:k.custo,pct:Math.round(k.custo/tot*100),quer:partes(k.txt,nome).quer,
    anuncio:ads?cobre(ads.titulos,k.txt,nome):null,
    descricao:ads&&ads.descricoes.length?cobre(ads.descricoes,k.txt,nome):null,
    pagina:pagina?cobre(pagina,k.txt,nome):null}));
  return{linhas,temAds:!!ads,temPagina:!!pagina,ruins:linhas.filter(l=>(l.anuncio&&!l.anuncio.ok)||(l.pagina&&!l.pagina.ok)).length};
}

const lista=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' e '+a[a.length-1];
function marca(c,onde){
  if(!c)return'';
  if(c.ok)return`<span class="rc ok">✅ ${onde}</span>`;
  const o=[];if(!c.temNome)o.push('o nome do produto');if(c.falta.length)o.push(`“${lista(c.falta)}”`);
  return`<span class="rc no">⚠ ${onde} sem ${o.join(' nem ')}</span>`;
}
// R: recado(); h1: o que já está salvo no campo; ex: exemplo
export function recadoH(R,{esc,us,h1='',ex=false}){
  if(!R)return'';
  const it=R.linhas.map(l=>`<li><b>${esc(l.txt)}</b> <small>${us(l.custo)} · ${l.pct}% do gasto</small><br>${marca(l.anuncio,'nos títulos do anúncio')} ${l.anuncio&&!l.anuncio.ok&&l.descricao&&l.descricao.ok?'<small>(aparece só na descrição)</small> ':''}${marca(l.pagina,'no topo da página')}</li>`).join('');
  const dica=[];
  if(R.linhas.some(l=>l.anuncio&&!l.anuncio.ok))dica.push('Põe a palavra marcada com ⚠, do jeito que a pessoa busca, em 2 ou 3 títulos e numa descrição. Se ela é de outro assunto do resto do grupo, separa num grupo só dela com o anúncio dela.');
  if(R.linhas.some(l=>l.pagina&&!l.pagina.ok))dica.push('Faz o topo da página responder o que a pessoa buscou: o mesmo nome e a mesma pergunta no título grande. Quem busca se funciona e cai num topo que só fala de preço volta pra busca.');
  if(!R.ruins&&(R.temAds||R.temPagina))dica.push('Recado igual do clique à página nas palavras que mais gastam. Se o Índice de qualidade ainda vier baixo, olha a velocidade da página no celular.');
  return`<div class="pnv rec"><p><b>🔗 Mesmo recado do clique à página</b> As palavras que mais gastam precisam aparecer no anúncio e no topo da página: é o que o Google mede na relevância do anúncio e na experiência na página.</p>
   <ul>${it}</ul>
   ${dica.map(d=>`<p>${d}</p>`).join('')}
   ${R.temAds?'':'<p class="cnote">Pra conferir os títulos, baixa também a tela <b>Anúncios</b> do Google Ads em .csv (com as colunas de títulos e descrições) e escolhe junto com os outros relatórios.</p>'}
   <div class="convg"><label>Título do topo da tua página (o título grande que aparece primeiro)<input id="pH1" type="text" maxlength="160" autocomplete="off" placeholder="ex.: Does Produto Work? An Honest Review" value="${esc(h1)}"${ex?' disabled':''}></label></div>
   <p class="cnote">${ex?'No exemplo, o título da página é inventado. ':''}Usa a página do kit? Ela já abre com o nome do produto e a palavra review. A página não sai do teu navegador: o ZenSpy só compara as palavras.</p></div>`;
}
export const RECADO_CSS='.rec ul{margin:.4em 0;padding-left:1.1em}.rec li{margin:.35em 0}.rc{display:inline-block;font-size:.85em;margin-right:.6em}.rc.no{color:#ffb86b}.rc.ok{color:#5be3c6}';
