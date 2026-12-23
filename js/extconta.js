// Sitelinks e frases de destaque que faltam na campanha (ideia 120). O anúncio de pesquisa com sitelinks e frases de
// destaque ocupa mais espaço na busca e o Google conta o efeito esperado desses recursos na classificação do anúncio,
// então quem não tem paga mais pelo mesmo lugar ou nem aparece em cima. Afiliado que sobe campanha pelo app ou
// copia de curso quase nunca põe. O Script v28 manda quantos sitelinks, frases de destaque e snippets cada campanha
// de pesquisa ativa usa (rel 'rec': txt sl/co/sn, imp = quantos; a conta toda vem em '__conta'). Aqui o ZenSpy
// aponta a campanha que gasta e tem menos de 4 de algum dos dois, com os textos do kit no idioma do país:
// frase de destaque entra na conta em um toque (ação 'recurso', Script v28); sitelink fica pra copiar, porque
// cada um precisa levar pra uma seção diferente da página do afiliado.
import {esc} from './util.js';
import {recursos} from './recursos.js?v=3';

export const MIN_REC=4,MAX_CAMPS=4,MAX_CO=6;
const PAIS_IDIOMA={DE:'de',AT:'de',CH:'de',FR:'fr',BE:'fr',LU:'fr',ES:'es',MX:'es',AR:'es',CO:'es',CL:'es',PE:'es',IT:'it',PT:'pt',BR:'pt'};
export const idiomaCC=cc=>PAIS_IDIOMA[String(cc||'').toUpperCase()]||'en';
const ccDoNome=c=>{const m=/·\s*([A-Z]{2})\s*$/.exec(String(c||''));return m?(m[1]==='UK'?'GB':m[1]):''};

// rows -> [{campanha, n, cc, custo, sl, co, faltaSl, faltaCo, R:{sl,co}, novas:[frase]}]
export function lerExtensoes(rows,{produtoDe=()=>null,paisDe=()=>'',ano}={}){
  const Rr=(rows||[]).filter(r=>r.rel==='rec');
  if(!Rr.length)return[];
  const C=new Map(),A={sl:0,co:0,sn:0};
  for(const r of Rr){const c=String(r.campanha||''),t=String(r.txt||'');if(!c||!['sl','co','sn'].includes(t))continue;
    if(c==='__conta'){A[t]=+r.imp||0;continue}
    if(!C.has(c))C.set(c,{sl:0,co:0,sn:0});C.get(c)[t]=+r.imp||0}
  const base=(rows||[]).some(r=>r.rel==='camp')?'camp':'kw',G=new Map();
  for(const r of rows||[])if(r.rel===base&&r.campanha)G.set(r.campanha,(G.get(r.campanha)||0)+(+r.custo||0));
  const out=[];
  for(const[c,x]of C){
    const custo=G.get(c)||0;if(!(custo>0))continue;
    const n=produtoDe(c);if(!n||n==='-')continue;
    const sl=x.sl||A.sl,co=x.co||A.co;   // recurso da campanha (ou do grupo) vale no lugar do da conta
    if(sl>=MIN_REC&&co>=MIN_REC)continue;
    const cc=ccDoNome(c)||String(paisDe(c,n)||'').toUpperCase();
    const R=recursos(ano,idiomaCC(cc));
    out.push({campanha:c,n,cc,custo,sl,co,faltaSl:sl<MIN_REC,faltaCo:co<MIN_REC,R,novas:co<MIN_REC?R.co.slice(0,Math.min(MAX_CO,Math.max(MIN_REC,MAX_CO-co))):[]});
  }
  return out.sort((a,b)=>b.custo-a.custo).slice(0,MAX_CAMPS);
}

export function acaoFrases(x){
  if(!x||!x.campanha||!x.novas||!x.novas.length)return null;
  const it=x.novas.filter(t=>t&&t.length<=25&&!/[|<>{}]/.test(t)).slice(0,MAX_CO);
  if(!it.length)return null;
  return{produto:String(x.n||x.campanha).slice(0,120),tipo:'recurso',campanhas:[String(x.campanha).slice(0,200)],itens:it.map(t=>`CO|${t}`),
    texto:`Pôr ${it.length} frases de destaque na campanha "${x.campanha}": ${it.join(', ')}.`.slice(0,300)};
}
export function recVivo(acoes,campanha,ag=Date.now()){
  return(acoes||[]).filter(a=>a.tipo==='recurso'&&Array.isArray(a.campanhas)&&a.campanhas[0]===campanha
    &&(a.estado==='aprovada'||a.estado==='enviada'||((a.estado==='aplicada'||a.estado==='falhou')&&ag-Date.parse(a.aplicado_em||a.criado_em||0)<14*864e5)))
    .reduce((a,b)=>!a||b.id>a.id?b:a,null);
}
// script v28 que aplica: põe frase de destaque
export function scriptFrases(rows){
  const e=(rows||[]).filter(r=>r.rel==='env').reduce((a,r)=>!a||r.em>a.em?r:a,null);
  const v=String(e&&e.corresp||'');
  return/^v(2[8-9]|[3-9][0-9]|[0-9]{3,})([^0-9]|$)/.test(v)&&/aplica/.test(v);
}

const NOME_IDI={en:'inglês',es:'espanhol',pt:'português',de:'alemão',fr:'francês',it:'italiano'};
export function extensoesH(L,{ex=false,aplica=false,podeAplicar=false,acoes=[],est=null}={}){
  if(!L||!L.length)return'';
  const li=L.map((x,i)=>{
    const falta=[x.faltaSl?(x.sl?`só ${x.sl} ${x.sl===1?'sitelink':'sitelinks'}`:'nenhum sitelink'):'',x.faltaCo?(x.co?`só ${x.co} ${x.co===1?'frase':'frases'} de destaque`:'nenhuma frase de destaque'):''].filter(Boolean).join(' e ');
    let co='';
    if(x.faltaCo){
      const A=aplica?recVivo(acoes,x.campanha):null,pend=A&&(A.estado==='aprovada'||A.estado==='enviada');
      const cp=x.novas.join('\n');
      let bt=`<button type="button" class="kbtn" data-cp="${esc(cp)}">copiar as frases</button>`;
      if(aplica&&!pend)bt=`<button type="button" class="kbtn on" data-ex1="${i}">✅ Pôr na conta</button> ${bt}`;
      co=`<li>💬 Frases de destaque em ${esc(NOME_IDI[idiomaCC(x.cc)]||'inglês')}: ${x.novas.map(t=>`<b>${esc(t)}</b>`).join(' · ')}</li>`
        +(pend?(est?est(A):''):(A&&est?est(A):'')+`<p class="kcsv gcbt">${bt}</p>`)
        +(aplica&&!pend?`<div class="gcconf" data-exc="${i}" hidden><p><b>O ZenSpy vai fazer na tua conta:</b> pôr ${x.novas.length} frases de destaque na campanha <b>${esc(x.campanha)}</b> (a que já estiver lá não repete).</p>${podeAplicar?'':`<p class="cnote">O script que está na tua conta ainda não põe frase de destaque. Troca pelo script novo (o botão gera e copia) e cola no lugar do antigo em <b>Scripts</b>.</p>`}<p class="cnote">Anúncio, link e lance ficam iguais. O Google revisa as frases antes de mostrar. Entra na próxima execução do script e dá pra cancelar até lá.</p><p class="kcsv">${podeAplicar?'':'<button type="button" class="kbtn" data-agera>🔑 Gerar e copiar o script novo</button> '}<button type="button" class="kbtn on" data-exk="${i}">Confirmar</button> <button type="button" class="kbtn" data-exn>agora não</button></p></div>`:'');
    }
    const sl=x.faltaSl?`<li>🔗 Sitelinks pra apontar cada um a uma seção da tua página: ${x.R.sl.slice(0,6).map(s=>`<b>${esc(s.t)}</b>`).join(' · ')}</li><p class="kcsv gcbt"><button type="button" class="kbtn" data-cp="${esc(x.R.sl.slice(0,6).map(s=>[s.t,s.d1,s.d2].join(' | ')).join('\n'))}">copiar os sitelinks</button></p>`:'';
    return`<li class="ggeo"><span>📎 A campanha <b>${esc(x.campanha)}</b> tem ${falta}.</span><ul class="gqsd">${co}${sl}</ul></li>`;
  }).join('');
  return`<div class="ggeob gext"><p class="gctit"><b>${L.length===1?'Teu anúncio aparece menor que o dos outros':`${L.length} campanhas com anúncio menor que o dos outros`}</b></p><p class="cnote">Sitelink e frase de destaque deixam o anúncio maior na busca, e o Google conta o efeito deles na classificação do anúncio. Quem não tem costuma pagar mais pelo mesmo lugar. O ideal é 4 ou mais de cada.</p><ul>${li}</ul><p class="cnote">Contado nos recursos da campanha, dos grupos e da conta que o script mandou${ex?' (exemplo fictício na demonstração)':''}. Os textos são os do kit do ZenSpy: sem nome do produto, sem promessa e sem "site oficial". Sitelink no Google Ads: <b>Anúncios e recursos › Recursos › +</b>, Sitelink, com o endereço da seção da tua página que fala daquilo.</p></div>`;
}

// demonstração: a campanha do 1º produto sem frase de destaque e com 2 sitelinks; a do 2º completa
export function demoExtensoes(camps,em=new Date().toISOString()){
  const dia=em.slice(0,10),R=[];
  const L=(campanha,txt,n,cor='C')=>R.push({rel:'rec',dia,campanha,txt,corresp:cor,cliques:0,custo:0,conv:0,imp:n,moeda:'USD',em});
  L('__conta','sl',0,'A');L('__conta','co',0,'A');L('__conta','sn',0,'A');
  if(camps[0]){L(camps[0],'sl',2);L(camps[0],'co',0);L(camps[0],'sn',0)}
  if(camps[1]){L(camps[1],'sl',4);L(camps[1],'co',5);L(camps[1],'sn',1)}
  return R;
}
