// Busca de outro produto do radar: termos de pesquisa da campanha que citam outro produto que o ZenSpy acompanha.
// Quem busca "gluco vs nerve" ou "nerve or vision" está comparando: se o termo gasta sem vender na campanha
// de um produto, a negativa de frase com o nome do outro tira essas buscas; se vendeu, é sinal de que o outro
// produto também tem comprador e vale olhar o dossiê dele. Só lê o relatório de termos que o assinante subiu
// e os nomes da lista do ZenSpy, sem custo e sem dado novo.
// Fonte: ajuda do Google Ads sobre o relatório de termos de pesquisa e negativas (answer/2453972, answer/7102466).
import {bloqueia} from './negativas.js?v=2';

const limpa=s=>String(s||'').toLowerCase().replace(/[^a-z0-9'&\- ]+/g,' ').split(/\s+/).filter(Boolean);

// nomes: [{n (nome no ZenSpy), kw (nome em palavra-chave)}]; só nome que não é parte do nome do produto atual
// (nem o contrário) e que não é curto demais pra pegar busca por acaso.
export function nomesDoRadar(lista,nome){
  const meu=limpa(nome).join(' '),vistos=new Set(),out=[];
  for(const n of lista||[]){
    const w=limpa(n),kw=w.join(' ');
    if(!kw||vistos.has(kw)||kw===meu)continue;
    if((' '+meu+' ').includes(' '+kw+' ')||(' '+kw+' ').includes(' '+meu+' '))continue;
    if(w.length===1&&w[0].length<5)continue;
    vistos.add(kw);out.push({n,kw});
  }
  return out.sort((a,b)=>b.kw.length-a.kw.length);   // nome mais comprido primeiro: "x max" antes de "x"
}

// termos: [{txt,custo,cliques,vendas}]; nomes: saída de nomesDoRadar; kws: [{txt}] palavras ativas.
// -> {itens:[{n,kw,custo,cliques,vendas,termos,ex,neg,bloq}], custo, vendas}
export function outros(termos,{nomes=[],kws=[]}={}){
  const M=new Map();
  for(const t of termos||[]){
    const b=' '+limpa(t.txt).join(' ')+' ';
    const achou=nomes.find(x=>b.includes(' '+x.kw+' '));
    if(!achou)continue;
    const a=M.get(achou.kw)||{n:achou.n,kw:achou.kw,custo:0,cliques:0,vendas:0,termos:0,ex:[]};
    a.custo+=+t.custo||0;a.cliques+=+t.cliques||0;a.vendas+=+t.vendas||0;a.termos++;
    if(a.ex.length<2)a.ex.push(t.txt);M.set(a.kw,a);
  }
  const itens=[...M.values()].sort((a,b)=>b.vendas-a.vendas||b.custo-a.custo);
  for(const a of itens){
    const neg={txt:a.kw,tipo:'frase'};
    const k=(kws||[]).find(x=>bloqueia(neg,x.txt));
    a.bloq=k?k.txt:'';a.neg=!a.vendas&&!a.bloq;
  }
  return{itens,custo:itens.reduce((s,a)=>s+a.custo,0),vendas:itens.reduce((s,a)=>s+a.vendas,0)};
}

export function outrosH(O,{esc,us}){
  if(!O||!O.itens.length)return '';
  const negs=O.itens.filter(a=>a.neg),bons=O.itens.filter(a=>a.vendas>0);
  const pl=(k,s,p)=>k===1?s:p;
  const li=a=>`<li><span class="pnext"><button type="button" class="kbtn" data-p="${esc(a.n)}">abrir ${esc(a.n)}</button></span> ${a.termos} ${pl(a.termos,'termo','termos')} · ${a.cliques} ${pl(a.cliques,'clique','cliques')} · ${us(a.custo)} · ${a.vendas} ${pl(a.vendas,'venda','vendas')}<small>ex.: ${a.ex.map(esc).join(' / ')}${a.bloq?` · a negativa bloquearia a tua palavra “${esc(a.bloq)}”, então fica de fora`:''}</small></li>`;
  return `<div class="pout"><p><b>🔀 Buscas que citam outro produto do radar</b> ${O.itens.length} ${pl(O.itens.length,'produto','produtos')} · ${us(O.custo)} gastos · ${O.vendas} ${pl(O.vendas,'venda','vendas')}
  ${negs.length?` <button type="button" class="kbtn" data-cp="${esc(negs.map(a=>`"${a.kw}"`).join('\n'))}">copiar ${negs.length} como ${pl(negs.length,'negativa','negativas')} de frase</button>`:''}</p>
  <p>Quem digita o nome de outro produto está comparando ou procurando aquele. ${negs.length?'O que gastou sem vender pode virar negativa de frase com o nome do outro produto.':''}${bons.length?` ${pl(bons.length,'Um vendeu','Alguns venderam')} mesmo assim: sinal de que o comprador desse nicho também procura ${pl(bons.length,'esse produto','esses produtos')}. Abre o dossiê antes de decidir.`:''}</p>
  <ul>${O.itens.map(li).join('')}</ul>
  <p class="pout-n">Só conta produto que o ZenSpy acompanha, com o nome inteiro no termo. Se a tua página compara os dois e vende, pode manter.</p></div>`;
}

export const OUT_CSS='.pil .pout{border:1px solid var(--line,#333);border-radius:12px;padding:8px 12px;margin:10px 0}.pil .pout ul{margin:6px 0;padding-left:18px;display:grid;gap:6px;font-size:14px}.pil .pout small{display:block;opacity:.85}.pil .pout .pnext{display:inline}.pil .pout .kbtn{font-size:12px;padding:2px 8px}.pil .pout-n{font-size:12px;opacity:.8}';
