// Relatório do produto em planilha: país por país (procura, anunciantes, CPC e selo), Europa, as palavras
// medidas e os anunciantes da última coleta. Sai em .csv com tabulação em UTF-16, que o Excel e o Google
// Planilhas abrem com acento certo em qualquer idioma. Tudo montado no navegador: nada vai pro servidor.
import {S} from './state.js';
import {fmtData,cname,toast} from './util.js';
import {stats,veredito,sinalPais,ads} from './stats.js?v=14';
import {dadosExtra} from './api.js?v=10';

// célula segura: sem tab/quebra de linha e sem virar fórmula (texto de anúncio vem de fora: "=HYPERLINK(...)")
export function cel(v){
  if(v==null||v==='')return '';
  if(typeof v==='number')return Number.isFinite(v)?String(Math.round(v*100)/100).replace('.',','):'';
  let t=String(v).replace(/[\t\r\n]+/g,' ').trim();
  if(/^[=+\-@]/.test(t))t="'"+t;
  return t;
}
const linha=a=>a.map(cel).join('\t');

export function montarRelatorio(n,X,hoje=new Date()){
  const p=S.products[n];if(!p)return '';
  const s=stats(p),v=veredito(s),m=S.meta[n]||{};
  const L=[];
  L.push(linha([`ZenSpy · relatório de ${n}`]));
  L.push(linha([`Gerado em ${hoje.toLocaleDateString('pt-BR')}${m.coleta?` · última coleta ${fmtData(m.coleta)}`:''}${m.plataforma?` · ${m.plataforma}`:''}`]));
  L.push(linha(['Selo',v[1]||'']));
  L.push(linha(['Buscas/mês de comprador (Tier 1)',s.clean]));
  L.push(linha(['% das buscas de países de afiliado',s.tot?Math.round(s.pct):'']));
  const a=ads(n);L.push(linha(['Anunciantes nas GEOs Tier 1',a==null?'ainda não contados':a]));
  L.push('');
  L.push(linha(['País por país']));
  L.push(linha(['País','Conta como','Buscas/mês','Anunciantes','Buscas por anunciante','CPC US$','Selo do país']));
  const ord=[...s.rows].sort((x,y)=>x.isN-y.isN||(x.isN?(y.vol||0)-(x.vol||0):y.per-x.per));
  for(const r of ord)L.push(linha([cname(r.cc),r.isN?'afiliado':'comprador',r.vol||0,r.isN?'':(r.ads==null?'não contado':r.ads),r.isN||r.ads==null?'':Math.round(r.per),r.cpc?+r.cpc:'',sinalPais(r)[1]]));
  if(s.eu.some(r=>r.vol)){
    L.push('');L.push(linha(['Europa (só volume)']));L.push(linha(['País','Buscas/mês','CPC US$']));
    for(const r of s.eu.filter(r=>r.vol))L.push(linha([cname(r.cc),r.vol,r.cpc?+r.cpc:'']));
  }
  const pal=(X&&X.pal)||[];
  if(pal.length){
    L.push('');L.push(linha(['Palavras medidas']));L.push(linha(['Palavra','País','Buscas/mês','CPC mín US$','CPC máx US$']));
    for(const r of [...pal].sort((x,y)=>(y.volume||0)-(x.volume||0)))L.push(linha([r.palavra,cname(r.pais),r.volume||0,r.cpc_baixo!=null?+r.cpc_baixo:'',r.cpc_alto!=null?+r.cpc_alto:'']));
  }
  const ad=(X&&X.ads)||[];
  if(ad.length){
    const by=new Map();
    for(const x of ad){const k=String(x.dominio||'').toLowerCase();const o=by.get(k)||{...x,ps:new Set()};o.ps.add(x.pais);by.set(k,o)}
    L.push('');L.push(linha([`Anunciantes da última coleta${ad[0].data?` (${fmtData(ad[0].data)})`:''}`]));
    L.push(linha(['Domínio','Países','Título','Descrição','Página']));
    for(const o of by.values())L.push(linha([o.dominio,[...o.ps].map(cname).join(', '),o.titulo,o.descricao,o.url]));
  }
  return L.join('\r\n')+'\r\n';
}

export const nomeArquivo=n=>`zenspy-relatorio-${String(n).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'produto'}.csv`;

function baixarUtf16(txt,arquivo){
  const b=new Uint8Array(2+txt.length*2);b[0]=0xFF;b[1]=0xFE;
  for(let i=0;i<txt.length;i++){const c=txt.charCodeAt(i);b[2+i*2]=c&255;b[3+i*2]=c>>8}
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([b],{type:'text/csv;charset=utf-16le'}));a.download=arquivo;
  document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000);
}

export const BOTAO_REL='<button type="button" class="kbtn drel" id="dRel">⬇ baixar relatório do produto (.csv)</button><small>País por país, palavras e anunciantes numa planilha. Abre no Excel e no Google Planilhas.</small>';

let ligado=false;
export function ligarRelatorio(){
  if(ligado)return;ligado=true;
  document.addEventListener('click',async e=>{
    const b=e.target.closest&&e.target.closest('#dRel');if(!b)return;
    const n=S.aberto;if(!n||!S.products[n])return;
    b.disabled=true;
    try{
      const X=await dadosExtra(n).catch(()=>({pal:[],ads:[]}));
      baixarUtf16(montarRelatorio(n,X),nomeArquivo(n));
      toast('⬇ Relatório baixado. Abre no Excel ou no Google Planilhas.');
    }catch(err){toast('Não consegui montar o relatório agora. Tenta de novo.')}
    finally{b.disabled=false}
  });
}
