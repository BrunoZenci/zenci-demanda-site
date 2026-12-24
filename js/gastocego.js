// Gasto que o relatório de termos não mostra (ideia 136). O Google só mostra no relatório de termos a busca que
// "um número significativo de pessoas" fez (ajuda do Google Ads 11127882) e, em busca de IA, às vezes mostra a
// intenção e não o que a pessoa digitou. O resto some do relatório: o clique é pago, mas o afiliado não vê a busca
// e não consegue negativar. Quem mais sofre é a palavra ampla, que abre pra milhares de buscas de pouco volume.
// Com a conta ligada, o Script já manda o gasto de cada palavra (rel 'kw', keyword_view, 14 dias) e de cada termo
// que aparece (rel 'termo', search_term_view, 14 dias, custo > 0). Aqui o ZenSpy compara, por campanha, o que a
// ampla gastou com o que os termos da ampla mostram: a diferença é o gasto às cegas. Quando passa de 30% e US$ 20
// sem venda nele, mostra quanto foi, as amplas que mais gastaram e a troca pra frase (com copiar), e lembra de levar
// pra [exata] as buscas da ampla que venderam antes de pausar. Só lê; sem Script, banco ou função novos.
import {esc} from './util.js';

const AMPLA=new Set(['BROAD','AI_MAX_BROAD_MATCH']);
const MAX_TERMO=4900;   // o Script manda até 5000 linhas de termo: perto disso a soma fica curta e a conta erra
const chave=s=>String(s||'').toLowerCase().replace(/[[\]"+]/g,' ').replace(/\s+/g,' ').trim();

// rows do Script -> [{campanha, produto, ampla, visto, cego, parte, vendasCego, vendasAmpla, kws:[{txt,custo,vendas}], venderam:[{txt,conv}]}]
// cot: multiplica o dinheiro da conta pra dólar (régua em US$); produtoDe(campanha) -> nome do produto ou null
export function lerGastoCego(rows,{produtoDe=()=>null,cot=1}={}){
  const R=rows||[];
  if(R.filter(r=>r.rel==='termo').length>=MAX_TERMO)return[];
  const C=new Map();
  const de=c=>{if(!C.has(c))C.set(c,{campanha:c,kB:0,cB:0,tB:0,vB:0,nT:0,K:new Map(),V:new Map()});return C.get(c)};
  for(const r of R){
    const c=String(r.campanha||'');if(!c)continue;
    if(r.rel==='kw'&&String(r.corresp)==='BROAD'){
      const a=de(c),t=chave(r.txt);a.kB+=+r.custo||0;a.cB+=+r.conv||0;
      const k=a.K.get(t)||{txt:t,custo:0,vendas:0};k.custo+=+r.custo||0;k.vendas+=+r.conv||0;a.K.set(t,k);
    }else if(r.rel==='termo'){
      const a=de(c);a.nT++;
      if(AMPLA.has(String(r.corresp))){a.tB+=+r.custo||0;a.vB+=+r.conv||0;
        if(+r.conv>0){const t=chave(r.txt);a.V.set(t,(a.V.get(t)||0)+(+r.conv||0))}}
    }
  }
  const f=cot>0?cot:1,out=[];
  for(const a of C.values()){
    if(a.nT<3||a.kB*f<30)continue;
    const cego=a.kB-a.tB,parte=cego/a.kB,vc=Math.max(0,a.cB-a.vB);
    if(parte<.3||cego*f<20||vc>=.5)continue;
    const p=produtoDe(a.campanha);
    out.push({campanha:a.campanha,produto:p&&p!=='-'?p:null,ampla:a.kB,visto:a.tB,cego,parte,vendasCego:vc,vendasAmpla:a.cB,
      kws:[...a.K.values()].filter(k=>k.txt&&k.custo>0).sort((x,y)=>y.custo-x.custo).slice(0,4),
      venderam:[...a.V].sort((x,y)=>y[1]-x[1]).slice(0,4).map(([txt,conv])=>({txt,conv}))});
  }
  return out.sort((x,y)=>y.cego-x.cego).slice(0,3);
}

const pl=(n,a,b)=>n===1?a:b;
const vz=n=>{const v=Math.round(n*10)/10;return`${String(v).replace('.',',')} ${v===1?'vez':'vezes'}`};
// din(v) -> texto do dinheiro na moeda da conta
export function gastoCegoH(L,{ex=false,din=v=>'US$ '+Math.round(v)}={}){
  if(!L||!L.length)return'';
  const li=L.map(g=>{
    const fr=g.kws.map(k=>`"${k.txt}"`);
    const kw=g.kws.length?` Ampla que mais gastou: ${g.kws.map(k=>`<b>${esc(k.txt)}</b> (${esc(din(k.custo))}${k.vendas?`, ${vz(k.vendas)} venda`:''})`).join(', ')}.`:'';
    const ven=g.venderam.length?`<p class="cnote">Antes de pausar, põe como [exata] as buscas da ampla que venderam: ${g.venderam.map(v=>`"${esc(v.txt)}" (${vz(v.conv)})`).join(', ')}. Assim a venda que ela achou fica.</p>`:'';
    return`<li class="ggeo"><span>🙈 Na campanha <b>${esc(g.campanha)}</b>${g.produto?` (${esc(g.produto)})`:''}, a palavra ampla gastou ${esc(din(g.ampla))} em 14 dias e só ${esc(din(g.visto))} aparece no relatório de termos. Os outros <b>${esc(din(g.cego))}</b> (${Math.round(g.parte*100)}%) foram em buscas que o Google não mostra, sem venda nelas.${kw}</span>
<p class="cnote">Busca escondida não dá pra negativar. O jeito é fechar a porta: põe a mesma palavra como <b>frase</b>, que só aparece quando a busca tem essas palavras nessa ordem, e pausa a ampla. Em <b>Campanhas › ${esc(g.campanha)} › Palavras-chave</b>, adiciona as frases e pausa as amplas.</p>${ven}${fr.length?`<p class="kcsv gcbt"><button type="button" class="kbtn" data-cp="${esc(fr.join('\n'))}">copiar ${fr.length===1?'a frase':`as ${fr.length} frases`}</button></p>`:''}</li>`;
  }).join('');
  const tot=L.reduce((a,g)=>a+g.cego,0);
  return`<div class="ggeob gcego"><p class="gctit"><b>${esc(din(tot))} da tua ampla foram pra buscas que o Google esconde</b></p><p class="cnote">O Google só mostra a busca que bastante gente fez. O resto entra no gasto, mas não aparece no relatório de termos, então nem o ZenSpy nem você conseguem negativar.</p><ul>${li}</ul><p class="cnote">Conta do gasto das palavras amplas menos o dos termos da ampla que o script mandou (14 dias)${ex?', exemplo fictício na demonstração':''}. Só aparece quando passa de 30% do gasto da ampla e não teve venda nesse pedaço.</p></div>`;
}

// demonstração: uma ampla que gasta muito mais do que os termos dela mostram, numa campanha que não vende
export function demoGastoCego(camp,k,hoje=new Date()){
  if(!camp||!k)return[];
  const R=[],em=hoje.toISOString(),d=i=>new Date(hoje.getTime()-i*864e5).toISOString().slice(0,10);
  const add=(rel,i,txt,cor,cli,custo,conv=0)=>R.push({rel,dia:d(i),campanha:camp,txt,corresp:cor,cliques:cli,custo,conv,imp:cli*9,moeda:'USD',em});
  for(let i=14;i>=1;i--){add('kw',i,k,'BROAD',4,9);add('termo',i,`${k} review`,'EXACT',8,26)}
  for(const[i,t,cli,custo]of[[3,`${k} pills`,2,7],[8,`${k} side effects`,2,6],[11,`is ${k} legit`,2,6]])add('termo',i,t,'BROAD',cli,custo);
  return R;
}
