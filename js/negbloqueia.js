// Negativa que bloqueia o que vende (ideia 119). Afiliado copia lista de negativas de curso ou grupo ("review",
// "official", "price"...), liga uma lista compartilhada em todas as campanhas, ou uma negativa automática pega uma
// busca que vendia: a palavra para de aparecer e ninguém avisa (o Google só mostra isso escondido nas
// recomendações). O Script v28 manda as negativas que valem pra campanha inteira (da campanha e das listas
// compartilhadas; a de grupo fica de fora porque costuma separar um grupo do outro de propósito). Aqui o ZenSpy
// confere cada uma contra as palavras da campanha (rel 'kw') e as buscas que venderam nos 14 dias (rel 'termo' com
// venda), do jeito que o Google compara negativa: sem plural nem variação, exata igual, frase na ordem, ampla com
// todas as palavras. Mostra o que tirar e onde. Só lê; não muda Script de ação, banco nem função além do envio.
import {esc} from './util.js';
import {bloqueia} from './negativas.js?v=2';

const TIPO={E:'exata',P:'frase',B:'ampla'};
const MAX=6;
const chave=s=>String(s||'').toLowerCase().replace(/[[\]"+]/g,' ').replace(/\s+/g,' ').trim();
export const mostraNeg=(t,tipo)=>tipo==='exata'?`[${t}]`:tipo==='frase'?`"${t}"`:t;

// rows do Script -> [{campanha, neg, tipo, nivel, kws:[txt], vendas:[{txt,conv}]}]
export function lerBloqueios(rows){
  const N=new Map(),K=new Map(),V=new Map();
  for(const r of rows||[]){
    const c=String(r.campanha||'');if(!c)continue;
    if(r.rel==='neg'){const m=/^([EPB])\|([CL])$/.exec(String(r.corresp||''));const t=chave(r.txt);if(!m||!t)continue;
      if(!N.has(c))N.set(c,new Map());N.get(c).set(`${t}|${m[1]}`,{txt:t,tipo:TIPO[m[1]],nivel:m[2]});}
    else if(r.rel==='kw'){const t=chave(r.txt);if(!t)continue;if(!K.has(c))K.set(c,new Set());K.get(c).add(t)}
    else if(r.rel==='termo'&&+r.conv>0){const t=chave(r.txt);if(!t)continue;if(!V.has(c))V.set(c,new Map());const M=V.get(c);M.set(t,(M.get(t)||0)+(+r.conv||0))}
  }
  const out=[];
  for(const[c,negs]of N){
    const kws=[...(K.get(c)||[])],vend=[...((V.get(c)||new Map()).entries())];
    for(const n of negs.values()){
      const bk=kws.filter(k=>bloqueia(n,k)),bv=vend.filter(([t])=>bloqueia(n,t)&&!bk.includes(t)).map(([txt,conv])=>({txt,conv:Math.round(conv*10)/10}));
      if(bk.length||bv.length)out.push({campanha:c,neg:n.txt,tipo:n.tipo,nivel:n.nivel,kws:bk.slice(0,4),vendas:bv.sort((a,b)=>b.conv-a.conv).slice(0,3)});
    }
  }
  // primeiro a que tira palavra do ar, depois a que tira mais venda
  return out.sort((a,b)=>b.kws.length-a.kws.length||b.vendas.reduce((s,x)=>s+x.conv,0)-a.vendas.reduce((s,x)=>s+x.conv,0)).slice(0,MAX);
}

const vezes=v=>v===1?'1 vez':`${String(v).replace('.',',')} vezes`;
export function bloqueiosH(L,{ex=false}={}){
  if(!L||!L.length)return'';
  const li=L.map(b=>{
    const o=[];
    if(b.kws.length)o.push(`${b.kws.length===1?'a palavra':'as palavras'} ${b.kws.map(k=>`<b>${esc(k)}</b>`).join(', ')}`);
    if(b.vendas.length)o.push(`${b.vendas.length===1?'a busca':'as buscas'} ${b.vendas.map(v=>`"${esc(v.txt)}" (vendeu ${vezes(v.conv)})`).join(', ')}`);
    const onde=b.nivel==='L'?`Está numa <b>lista compartilhada</b> de negativas ligada a essa campanha: em <b>Ferramentas › Biblioteca compartilhada › Lista de palavras-chave negativas</b>, tira ela da lista (a lista vale pras outras campanhas ligadas também) ou tira a lista dessa campanha.`
      :`Está na própria campanha: em <b>Campanhas › ${esc(b.campanha)} › Palavras-chave › Palavras-chave negativas</b>, tira ela.`;
    return`<li class="ggeo"><span>🚫 A negativa <b>${esc(mostraNeg(b.neg,b.tipo))}</b> (${esc(b.tipo)}) na campanha <b>${esc(b.campanha)}</b> bloqueia ${o.join(' e ')}.</span><p class="cnote">${onde}</p><p class="kcsv gcbt"><button type="button" class="kbtn" data-cp="${esc(mostraNeg(b.neg,b.tipo))}">copiar a negativa</button></p></li>`;
  }).join('');
  const nk=L.filter(b=>b.kws.length).length;
  return`<div class="ggeob gnegb"><p class="gctit"><b>${L.length===1?'1 negativa da tua conta bloqueia':`${L.length} negativas da tua conta bloqueiam`} o que vende</b></p><p class="cnote">${nk?'Palavra bloqueada por negativa da mesma campanha não aparece em nenhuma busca. ':''}Negativa não pega plural nem variação: só a palavra igual.</p><ul>${li}</ul><p class="cnote">Lido das negativas da campanha e das listas compartilhadas que o script mandou${ex?' (exemplo fictício na demonstração)':''}. Negativa de grupo de anúncios fica de fora, porque costuma ser de propósito.</p></div>`;
}

// demonstração: uma negativa de frase que pega a busca que mais vendeu e uma lista copiada que tira a palavra do ar
export function demoBloqueios(camps,em=new Date().toISOString()){
  const dia=em.slice(0,10),R=[];
  const L=(campanha,txt,corresp)=>R.push({rel:'neg',dia,campanha,txt,corresp,cliques:0,custo:0,conv:0,imp:0,moeda:'USD',em});
  if(camps[0])L(camps[0],'official','P|C');
  if(camps[1]){L(camps[1],'review','B|L');L(camps[1],'free','B|L');L(camps[1],'login','P|L')}
  return R;
}
