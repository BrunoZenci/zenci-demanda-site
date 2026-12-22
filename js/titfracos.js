// Títulos fracos lidos sozinhos (Script v22, supabase/gestor_titulos.sql): o script manda na chamada leve quantas vezes
// o Google mostrou cada título e descrição dos anúncios responsivos ativos nos últimos 30 dias (os 8 anúncios que mais
// apareceram, até 160 recursos). A função guarda na gestor_dias como rel 'tit' (txt = texto, corresp = "id do
// anúncio|H ou D|1 se fixado", imp = impressões).
// A faixa da conta avisa o título (ou descrição) solto que o Google quase não mostra: com 3.000+ impressões somadas
// no tipo e 3+ recursos soltos, o que ficou abaixo de 1/4 da média dos soltos. Sugere trocar por títulos do kit que
// o anúncio ainda não tem, no máximo 3 por vez. Fixado fica fora da conta (o Google é obrigado a mostrar).
// Fonte: support.google.com/google-ads/answer/7684791 (anúncio responsivo de pesquisa e o relatório de recursos).
// Com o Piloto que aplica, "✍️ Trocar na conta" vira ação tipo 'titulo' na gestor_acoes (itens "id do anúncio|H ou D|
// texto que sai|texto que entra", até 3) e o Script v23 troca só esses textos soltos no anúncio, o resto fica igual.
// Ligado com config titAuto.
import {esc} from './util.js';

const MIN_IMP=3000,MIN_SOLTOS=3,FRACO=1/4,MAX_TROCA=3;
const NOME={H:['título','títulos'],D:['descrição','descrições']};
// linhas 'tit' -> [{campanha, ad, tipo, fracos, top, textos, media}]
export function lerTitulos(rows){
  const G=new Map(),vist=new Set();
  for(const r of rows||[]){
    if(r.rel!=='tit')continue;
    const m=/^(\d{1,20})\|([HD])\|([01])$/.exec(String(r.corresp||''));if(!m||!r.txt)continue;
    const k=`${r.campanha}|${m[1]}|${m[2]}|${String(r.txt).toLowerCase()}`;if(vist.has(k))continue;vist.add(k);
    const g=`${r.campanha}|${m[1]}`;
    if(!G.has(g))G.set(g,{campanha:String(r.campanha||''),ad:m[1],H:[],D:[]});
    G.get(g)[m[2]].push({txt:String(r.txt),imp:Math.max(0,+r.imp||0),fix:m[3]==='1'});
  }
  const out=[];
  for(const a of G.values())for(const tipo of['H','D']){
    const L=a[tipo],total=L.reduce((s,x)=>s+x.imp,0),soltos=L.filter(x=>!x.fix);
    if(total<MIN_IMP||soltos.length<MIN_SOLTOS)continue;
    const media=soltos.reduce((s,x)=>s+x.imp,0)/soltos.length;
    const fracos=soltos.filter(x=>x.imp<media*FRACO).sort((x,y)=>x.imp-y.imp);
    if(!fracos.length)continue;
    out.push({campanha:a.campanha,ad:a.ad,tipo,fracos,media,total,
      top:[...L].sort((x,y)=>y.imp-x.imp).slice(0,3),textos:[...a.H,...a.D].map(x=>x.txt)});
  }
  return out.sort((x,y)=>(x.tipo===y.tipo?0:x.tipo==='H'?-1:1)||y.total-x.total);
}
// parece inglês: os textos do kit saem em inglês; noutro idioma, a troca vem do kit no idioma do país
const OUTRA=/\b(de|del|la|el|los|und|der|die|das|le|les|des|du|para|não|por|il|che|una|ein|eine)\b|[à-ÿ]/i;
export function emIngles(textos){const L=textos||[];return L.length>0&&L.filter(t=>OUTRA.test(t)).length<=L.length/4}
// troca pro grupo: até MAX_TROCA textos do kit que o anúncio ainda não tem
export function trocas(g,kit){
  if(!kit||!emIngles(g.textos))return[];
  const tem=new Set(g.textos.map(t=>t.trim().toLowerCase()));
  const L=(g.tipo==='H'?kit.t:kit.d)||[];
  return L.filter(t=>!tem.has(String(t).trim().toLowerCase())).slice(0,Math.min(MAX_TROCA,g.fracos.length));
}
const n0=x=>new Intl.NumberFormat('pt-BR').format(Math.round(x));
// pares que saem e entram: o mais fraco sai primeiro
export function paresTroca(g,sug){
  const S=sug||g.sug||[];
  return g.fracos.slice(0,S.length).map((f,i)=>({de:f.txt,para:S[i]})).filter(p=>p.para&&!/\|/.test(p.de+p.para));
}
// linha pra gestor_acoes (o Script v23 troca no anúncio)
export function acaoTitulo(g,sug){
  const P=g?paresTroca(g,sug):[];
  if(!g||!g.campanha||!/^\d{1,20}$/.test(g.ad)||!P.length)return null;
  const[um,varios]=NOME[g.tipo];
  return{produto:String(g.campanha).slice(0,120),tipo:'titulo',campanhas:[String(g.campanha).slice(0,200)],
    itens:P.map(p=>`${g.ad}|${g.tipo}|${p.de}|${p.para}`),
    texto:`Trocar ${P.length===1?`1 ${um}`:`${P.length} ${varios}`} do anúncio na campanha "${g.campanha}": ${P.map(p=>`"${p.de}" por "${p.para}"`).join(', ')}.`.slice(0,300)};
}
export function titVivo(acoes,campanha,ad,ag=Date.now()){
  return(acoes||[]).filter(a=>a.tipo==='titulo'&&Array.isArray(a.campanhas)&&a.campanhas[0]===campanha&&Array.isArray(a.itens)&&a.itens.some(x=>String(x).startsWith(ad+'|'))
    &&(a.estado==='aprovada'||a.estado==='enviada'||((a.estado==='aplicada'||a.estado==='falhou')&&ag-Date.parse(a.aplicado_em||a.criado_em||0)<14*864e5)))
    .reduce((a,b)=>!a||b.id>a.id?b:a,null);
}
// script v23 que aplica: troca texto do anúncio
export function scriptTitulo(rows){
  const e=(rows||[]).filter(r=>r.rel==='env').reduce((a,r)=>!a||r.em>a.em?r:a,null);
  const v=String(e&&e.corresp||'');
  return/^v(2[3-9]|[3-9]\d|\d{3,})(\D|$)/.test(v)&&/aplica/.test(v);
}
function botaoH(g,i,P,{aplica,podeAplicar,acoes,est}){
  if(!P.length)return'';
  const[um,varios]=NOME[g.tipo],qt=P.length===1?`o ${um}`:`os ${P.length} ${varios}`;
  if(!aplica)return`<p class="cnote">No Google Ads, abre <b>Anúncios</b>, edita esse anúncio e troca ${qt} acima pelos do kit. Deixa os que mais aparecem e o que estiver fixado.</p>`;
  const A=titVivo(acoes,g.campanha,g.ad);
  if(A&&(A.estado==='aprovada'||A.estado==='enviada'))return est?est(A):'';
  if(A&&A.estado==='aplicada')return`${est?est(A):''}<p class="cnote">Trocado há menos de 2 semanas: espera o Google testar os textos novos antes de mexer de novo.</p>`;
  const feito=A&&est?est(A):'';
  const lista=P.map(p=>`<li>"${esc(p.de)}" sai, entra <b>"${esc(p.para)}"</b></li>`).join('');
  return`${feito}<p class="kcsv gcbt"><button type="button" class="kbtn on" data-tt1="${i}">✍️ Trocar na conta</button></p><div class="gcconf" data-ttc="${i}" hidden><p><b>O ZenSpy vai fazer na tua conta:</b> no anúncio da campanha <b>${esc(g.campanha)}</b>, trocar ${qt}:</p><ul class="gqsd">${lista}</ul>${podeAplicar?'':`<p class="cnote">O script que está na tua conta ainda não troca texto. Troca pelo script novo: o botão gera e copia, aí no Google Ads abre <b>Scripts</b>, edita o do ZenSpy, apaga tudo, cola e salva.</p>`}<p class="cnote">Só esses textos mudam; os outros títulos, descrições, o que está fixado, o link e o lance ficam iguais. O Google revisa o anúncio de novo depois da troca. Entra na próxima execução do script e dá pra cancelar até lá.</p><p class="kcsv">${podeAplicar?'':`<button type="button" class="kbtn" data-agera>🔑 Gerar e copiar o script novo</button> `}<button type="button" class="kbtn on" data-ttk="${i}">Confirmar</button> <button type="button" class="kbtn" data-ttn>agora não</button></p></div>`;
}
// kitDe(campanha) -> {t,d} do kit do produto da campanha, ou null
export function titulosH(T,{ex=false,kitDe=()=>null,aplica=false,podeAplicar=false,acoes=[],est=null}={}){
  if(!T||!T.length)return'';
  const li=T.slice(0,4).map((g,i)=>{
    const[um,varios]=NOME[g.tipo],sug=g.sug||trocas(g,kitDe(g.campanha));
    const fr=g.fracos.slice(0,5).map(x=>`<li>"${esc(x.txt)}": ${n0(x.imp)} ${x.imp===1?'vez':'vezes'}</li>`).join('');
    const top=g.top.map(x=>`"${esc(x.txt)}"`).join(', ');
    const tr=sug.length?`<p>Pra trocar, do kit do ZenSpy: ${sug.map(t=>`<b>${esc(t)}</b>`).join(', ')}.</p>`
      :emIngles(g.textos)?'':`<p>O anúncio não está em inglês: gera o kit no idioma do país e troca por ${varios} de lá.</p>`;
    return`<li class="ggeo g"><span>✍️ No anúncio da campanha <b>${esc(g.campanha)}</b>, ${g.fracos.length===1?`1 ${um} quase não aparece`:`${g.fracos.length} ${varios} quase não aparecem`} (os outros soltos aparecem ${n0(g.media)} vezes em média nos últimos 30 dias):</span><ul class="gqsd">${fr}</ul><p>Os que o Google mais mostra: ${top}.</p>${tr}${botaoH(g,i,paresTroca(g,sug),{aplica,podeAplicar,acoes,est})}</li>`;
  }).join('');
  const nf=T.reduce((s,g)=>s+g.fracos.length,0);
  return`<div class="ggeob"><p class="gctit"><b>${nf===1?'1 texto de anúncio':`${nf} textos de anúncio`} que o Google quase não mostra</b></p><ul>${li}</ul>
  <p class="cnote">Do relatório de recursos que o Google tem pra cada anúncio responsivo${ex?' (aqui é um exemplo)':''}, lido pelo script a cada execução. Texto que quase não aparece não ajuda o anúncio; trocar dá ao Google outra opção pra testar. Troca no máximo 3 por vez, deixa os que mais aparecem e espera umas 2 semanas antes de mexer de novo. Texto fixado fica de fora da conta.</p></div>`;
}
// demo: 1º produto, anúncio com 12 títulos do kit, 2 quase sem aparecer
export function demoTitulos(nomes,titulos,em=new Date().toISOString()){
  const[a]=nomes||[],R=[],dia=em.slice(0,10);
  if(!a||!titulos)return R;
  const k=titulos(a)||{},H=(k.t||[]).slice(0,12),D=(k.d||[]).slice(0,4);
  if(H.length<6)return R;
  const L=(txt,t,n)=>R.push({rel:'tit',dia,campanha:`${a} · US`,txt,corresp:`700000000001|${t}|0`,cliques:0,custo:0,conv:0,imp:n,moeda:'USD',em});
  const alto=[2310,1980,1640,1420,1210,980,860,720,610,540];
  H.forEach((t,i)=>L(t,'H',i>=H.length-2?(i===H.length-1?38:62):alto[i]??500));
  D.forEach((t,i)=>L(t,'D',[3900,3400,2600,2100][i]??1500));
  return R;
}
