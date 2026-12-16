// Alerta de saturação: em cima da previsão de concorrência (reta dos anunciantes coleta a coleta), avisa
// quando o selo do produto deve piorar nas próximas 2 semanas: de Vale testar ou Com cautela pra Saturado
// ("deve lotar") ou de Vale testar pra Com cautela ("folga acabando").
// Conta por país: o selo vem do país com mais buscas por anunciante, então ele só cai quando TODOS os países
// que hoje seguram o selo passarem do limite. País sem tendência clara de subida segura o selo (sem alerta).
// Mesma régua da previsão do dossiê: 4 coletas ou mais, cobrindo 10 dias ou mais, reta firme (R² >= 0,5),
// só coletas contadas do mesmo jeito (computador e celular, desde 08/12/2026). É estimativa, não promessa.
import {S,ALVOS} from './state.js';
import {fmt,fmtData,pl} from './util.js';
import {stats,veredito,CELULAR_DESDE} from './stats.js?v=14';
import {chaveColeta} from './mudou.js?v=7';

export const HORIZ=14;      // dias à frente que o alerta olha
const JANELA=42;            // dias de coleta usados na reta (as ~12 últimas coletas, como o dossiê)
const LOTE=60;              // produtos por consulta ao banco
const JANELA_AR=63;         // dias de coleta olhados pro "no ar há N semanas" (filtro da lista)

// reta dos mínimos quadrados em P=[{data,ads}]: inclinação por dia e R². null sem coletas suficientes.
export function reta(P){
  if(!P||P.length<4)return null;
  const x=P.map(p=>Date.parse(p.data+'T12:00:00')/864e5),y=P.map(p=>+p.ads||0),n=P.length;
  if(!x.every(Number.isFinite)||x[n-1]-x[0]<10)return null;
  const mx=x.reduce((a,b)=>a+b)/n,my=y.reduce((a,b)=>a+b)/n;
  let sxy=0,sxx=0,syy=0;for(let i=0;i<n;i++){sxy+=(x[i]-mx)*(y[i]-my);sxx+=(x[i]-mx)**2;syy+=(y[i]-my)**2}
  if(!sxx)return null;
  const b=sxy/sxx;
  return{b,r2:syy?sxy*sxy/(sxx*syy):1,agora:Math.max(0,my+b*(x[n-1]-mx))};
}

// linhas da tabela medicoes de UM produto ({pais,data,anunciantes}) -> {pais: anunciantes a mais por dia}.
// 0 = sem subida firme (estável, caindo ou oscilando). País sem coletas suficientes fica de fora.
export function inclinacoes(rows){
  const fim=Date.parse((S.ultima||'')+'T12:00:00Z'),desde=Number.isFinite(fim)?new Date(fim-JANELA*864e5).toISOString().slice(0,10):'';
  const por={};
  for(const r of rows||[]){
    if(r.anunciantes==null||!ALVOS.includes(r.pais))continue;
    if(!S.demo&&r.data<CELULAR_DESDE)continue;   // contagem só do computador não se compara com a de hoje
    if(desde&&r.data<desde)continue;
    const m=por[r.pais]||(por[r.pais]=new Map()),k=chaveColeta(r.data),o=m.get(k);
    if(!o||r.data>o.data)m.set(k,{data:r.data,ads:+r.anunciantes||0});   // medição extra atualiza a mesma coleta
  }
  const B={};
  for(const[cc,m]of Object.entries(por)){
    const t=reta([...m.values()].sort((a,b)=>a.data<b.data?-1:1));
    if(t)B[cc]=t.r2>=.5&&t.b*7>=.5?t.b:0;
  }
  return B;
}

// "No ar há N semanas", como o "days running" dos espiões gringos, no nível do produto: quantas coletas
// seguidas (da última pra trás) o produto teve anunciante pagando clique em algum país Tier 1. Aqui só importa
// se tinha anunciante (0 ou mais), então vale também a coleta contada só no computador, antes de 08/12/2026.
// Coleta em que o robô não contou o produto (rodízio) não quebra a sequência. null sem anunciante na última coleta.
export function noAr(rows){
  const por=new Map();
  for(const r of rows||[]){
    if(r.anunciantes==null||!ALVOS.includes(r.pais)||!/^\d{4}-\d{2}-\d{2}$/.test(String(r.data||'')))continue;
    const k=chaveColeta(r.data),o=por.get(k)||{data:r.data,pais:new Map()};
    if(r.data>o.data)o.data=r.data;
    const q=o.pais.get(r.pais);if(!q||r.data>q.data)o.pais.set(r.pais,{data:r.data,ads:+r.anunciantes||0});   // medição extra atualiza a mesma coleta
    por.set(k,o);
  }
  const C=[...por.keys()].sort();if(!C.length)return null;
  const tem=k=>[...por.get(k).pais.values()].some(x=>x.ads>0);
  let i=C.length-1;if(!tem(C[i]))return null;
  while(i>0&&tem(C[i-1]))i--;
  const desde=por.get(C[i]).data,ult=por.get(C[C.length-1]).data;
  return{coletas:C.length-i,desde,dias:Math.max(0,Math.round((Date.parse(ult+'T12:00:00Z')-Date.parse(desde+'T12:00:00Z'))/864e5))};
}
// filtro da lista: anunciado sem parar há 2 semanas ou mais (2+ coletas, 14+ dias entre a primeira e a última)
export const AR_DIAS=14;
export const firmeNoAr=n=>{const a=S.noAr&&S.noAr.get(n);return!!a&&a.coletas>=2&&a.dias>=AR_DIAS};

// dias até o selo do produto cair abaixo de `lim` buscas por anunciante, no ritmo de B. null = não cai nesse ritmo
// (ou não dá pra saber). Mesmos países que o stats() usa pro "melhor país": contado, sem ruído, procura mínima.
function diasAte(p,B,lim){
  let pior=-1;
  for(const[cc,d]of Object.entries(p.c||{})){
    if(!ALVOS.includes(cc)||S.noise.has(cc)||!d||d.ads==null||(d.vol||0)<S.th.m)continue;
    const vol=d.vol||0,a=+d.ads||0;
    if(vol/(a+1)<lim)continue;                    // esse país já está abaixo: não segura o selo (com 0 anunciante
                                                  // e procura abaixo do limite, ele não é o melhor país quando os outros cruzarem)
    const b=B[cc];if(b==null||!(b>0))return null;  // segura o selo e não tem subida firme
    const alvo=Math.max(.5,vol/lim-1);             // anunciantes que levam o país pra baixo do limite
    pior=Math.max(pior,(alvo-a)/b);
  }
  return pior>0?pior:null;
}

// {k:'r'|'y', dias, ate, de} ou null. k 'r' = deve virar Saturado; 'y' = deve sair do Vale testar.
export function alertaDe(n,B,v){
  const p=S.products[n];if(!p||!B)return null;
  v=v||veredito(stats(p));
  if(v[0]!=='g'&&v[0]!=='y')return null;
  const fim=Date.parse((S.ultima||'')+'T12:00:00Z');
  const sai=(k,t)=>{const dias=Math.max(1,Math.round(t));return{k,dias,de:v[1],ate:Number.isFinite(fim)?new Date(fim+dias*864e5).toISOString().slice(0,10):''}};
  const r=diasAte(p,B,S.th.y);if(r!=null&&r<=HORIZ)return sai('r',r);
  if(v[0]==='g'){const y=diasAte(p,B,S.th.g);if(y!=null&&y<=HORIZ)return sai('y',y)}
  return null;
}
// alerta com as inclinações já carregadas pra lista (card, Top 3, planejador)
export const satDe=(n,v)=>S.satB&&S.satB.has(n)?alertaDe(n,S.satB.get(n),v):null;

// textos
const quando=a=>`${a.dias<=7?`em ~${fmt(a.dias)} ${pl(a.dias,'dia')}`:`em ~${fmt(a.dias)} dias`}`;
export const satChip=a=>a.k==='r'?`⏳ deve lotar ${quando(a)}`:`⏳ folga acaba ${quando(a)}`;
export const satFrase=a=>`No ritmo em que os anunciantes estão entrando, o selo deve ${a.k==='r'?'virar Saturado':'sair de Vale testar pra Com cautela'} ${quando(a)}${a.ate?` (por volta de ${fmtData(a.ate)})`:''}.`;
export const SAT_NOTA='Estimativa pela reta das últimas coletas, não garantia.';
export const satTit=a=>satFrase(a)+' '+SAT_NOTA;
export const satDica=a=>a.k==='r'?'se for testar, começa nesta semana':'se for testar, melhor começar já';

// Carrega as coletas dos produtos com selo bom (Vale testar ou Com cautela) de uma vez, em lotes, e guarda as
// inclinações em S.satB. Busca só o que falta: troca de régua que põe produto novo no bom não refaz tudo.
// Devolve true quando chegou coisa nova (a tela redesenha o Top 3 e a lista).
let chave='',feitos=new Set(),correndo=null;
export async function atualizarSaturacao(L){
  if(correndo)await correndo.catch(()=>{});
  const k=String(S.ultima||'')+(S.demo?'·demo':'');
  if(k!==chave){chave=k;feitos=new Set();S.satB=new Map();S.noAr=new Map()}
  const pedir=L.filter(x=>(x.v[0]==='g'||x.v[0]==='y')&&x.s.best&&!feitos.has(x.n));
  if(!pedir.length)return false;
  correndo=(async()=>{
    if(S.demo){
      const d=await import('./demo.js?v=17');
      for(const x of pedir){feitos.add(x.n);const h=d.demoHistorico?d.demoHistorico(x.n):[];S.satB.set(x.n,inclinacoes(h));S.noAr.set(x.n,noAr(h))}
      return;
    }
    if(!S.sb)return;
    const porId=new Map();for(const x of pedir){const id=(S.meta[x.n]||{}).id;if(id!=null)porId.set(id,x.n);else feitos.add(x.n)}
    const ids=[...porId.keys()];
    const fim=Date.parse((S.ultima||'')+'T12:00:00Z');
    // a janela do "no ar há N semanas" é maior que a da reta: a reta (inclinacoes) recorta a dela sozinha
    const desde=Number.isFinite(fim)?new Date(fim-JANELA_AR*864e5).toISOString().slice(0,10):'2000-01-01';
    for(let i=0;i<ids.length;i+=LOTE){
      const lote=ids.slice(i,i+LOTE),rows=[];
      for(let pg=0;pg<20;pg++){
        const{data,error}=await S.sb.from('medicoes').select('produto_id,pais,data,anunciantes').in('produto_id',lote).in('pais',ALVOS)
          .not('anunciantes','is',null).gte('data',desde).order('data').order('produto_id').order('pais').range(pg*1000,pg*1000+999);
        if(error)throw error;
        rows.push(...(data||[]));if(!data||data.length<1000)break;
      }
      const por=new Map();for(const r of rows){const a=por.get(r.produto_id)||[];a.push(r);por.set(r.produto_id,a)}
      for(const id of lote){const n=porId.get(id),h=por.get(id)||[];feitos.add(n);S.satB.set(n,inclinacoes(h));S.noAr.set(n,noAr(h))}
    }
  })();
  try{await correndo}finally{correndo=null}
  return true;
}
