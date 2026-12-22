// Rede que só gasta (Script v20, supabase/gestor_redes.sql): o script manda na chamada leve, por campanha de pesquisa
// ativa e rede (busca do Google, parceiros de pesquisa, Display), o custo, os cliques e as vendas dos últimos 30 dias,
// e se parceiros e Display seguem ligados. A função guarda na gestor_dias como rel 'net' (txt = BUSCA, PARC ou DISP;
// corresp = 'P' parceiros ligados, 'D' Display ligada).
// A faixa da conta avisa quando os parceiros ou a Display gastaram sem nenhuma venda e a busca do Google vendeu 3+
// vezes, só quando, no ritmo de venda da busca, essa rede já devia ter dado umas 2,3 vendas ou mais (chance de ser azar
// de 10% ou menos, Poisson: e^-esperado). Rede já desligada não aparece. Com o Piloto que aplica, o botão vira ação tipo
// desfazer com o item 'parceiros' e/ou 'display' e o Script (v10+) desliga a rede só nessa campanha.
// Fonte: support.google.com/google-ads/answer/1722047 (Rede de pesquisa e parceiros) e answer/2404191 (relatório por
// rede: Segmentar → Rede com parceiros de pesquisa).
// Ligado com config netAuto.
import {esc} from './util.js';

export const REDES={PARC:{nome:'parceiros de pesquisa',curto:'os parceiros',item:'parceiros',liga:'P',caixa:'Parceiros de pesquisa do Google'},DISP:{nome:'Rede de Display',curto:'a Display',item:'display',liga:'D',caixa:'Rede de Display do Google'}};
const MIN_CLIQUES=20,MIN_PARTE=0.1,MIN_VENDAS=3,MIN_ESPERADO=2.3;
// linhas 'net' -> um aviso por campanha (as redes que gastaram sem vender, se passarem na régua)
export function lerRedes(rows){
  const M=new Map();
  for(const r of rows||[]){
    if(r.rel!=='net'||!/^(BUSCA|PARC|DISP)$/.test(r.txt))continue;
    const k=String(r.campanha||'');if(!k)continue;
    const a=M.get(k)||{campanha:k,moeda:r.moeda||'USD',liga:'',nt:{}};
    a.liga=String(r.corresp||'');
    a.nt[r.txt]={custo:+r.custo||0,cliques:+r.cliques||0,conv:+r.conv||0};
    M.set(k,a);
  }
  const R=[];
  for(const a of M.values()){
    const b=a.nt.BUSCA;if(!b||b.conv<MIN_VENDAS||b.cliques<=0)continue;
    const tot=Object.values(a.nt).reduce((s,v)=>s+v.custo,0),ruins=[];
    for(const k of ['PARC','DISP']){
      const v=a.nt[k],R0=REDES[k];
      if(!v||!a.liga.includes(R0.liga)||v.conv>0||v.custo<=0)continue;
      if(v.cliques<MIN_CLIQUES&&v.custo<tot*MIN_PARTE)continue;
      const esperado=v.cliques*b.conv/b.cliques;
      if(esperado<MIN_ESPERADO)continue;
      ruins.push({rede:k,custo:v.custo,cliques:v.cliques,pct:tot>0?v.custo/tot:0,esperado,azar:Math.exp(-esperado)});
    }
    if(!ruins.length)continue;
    R.push({campanha:a.campanha,moeda:a.moeda,ruins,vendas:b.conv,custo:ruins.reduce((s,x)=>s+x.custo,0)});
  }
  return R.sort((x,y)=>y.custo-x.custo);
}
const din=(v,m)=>{try{return new Intl.NumberFormat('pt-BR',{style:'currency',currency:m||'USD',maximumFractionDigits:2}).format(v)}catch(e){return`${m} ${(+v).toFixed(2)}`}};
const n1=x=>String(Math.round(x*10)/10).replace('.',',');
const quais=g=>g.ruins.map(x=>REDES[x.rede].curto).join(' e ');
export const itensRede=g=>g.ruins.map(x=>REDES[x.rede].item);
// linha pra gestor_acoes (tipo desfazer, itens parceiros/display: o Script desliga a rede na campanha)
export function acaoRede(g){
  if(!g||!g.campanha||!g.ruins||!g.ruins.length)return null;
  return{produto:String(g.campanha).slice(0,120),tipo:'desfazer',campanhas:[String(g.campanha).slice(0,200)],itens:itensRede(g),texto:`Desligar ${quais(g)} na campanha "${g.campanha}"; a busca do Google segue igual.`.slice(0,300)};
}
export function redeVivo(acoes,campanha,itens,ag=Date.now()){
  return(acoes||[]).filter(a=>a.tipo==='desfazer'&&Array.isArray(a.itens)&&itens.some(x=>a.itens.includes(x))&&!a.itens.some(x=>x==='presenca'||/^sem_/.test(x))&&Array.isArray(a.campanhas)&&a.campanhas[0]===campanha&&(a.estado==='aprovada'||a.estado==='enviada'||((a.estado==='aplicada'||a.estado==='falhou')&&ag-Date.parse(a.aplicado_em||a.criado_em||0)<3*864e5)))
    .reduce((a,b)=>!a||b.id>a.id?b:a,null);
}
// script v10+ que aplica: desliga parceiros e Display (o mesmo desfazer do "Google mexeu sozinho")
export function scriptRede(rows){
  const e=(rows||[]).filter(r=>r.rel==='env').reduce((a,r)=>!a||r.em>a.em?r:a,null);
  const v=String(e&&e.corresp||'');
  return/^v\d{2,}(\D|$)/.test(v)&&/aplica/.test(v);
}
function botaoH(g,i,{aplica,podeAplicar,acoes,est}){
  const caixas=g.ruins.map(x=>`<b>${esc(REDES[x.rede].caixa)}</b>`).join(' e ');
  if(!aplica)return`<p class="cnote">No Google Ads, abre a campanha → <b>Configurações</b> → <b>Redes</b>, desmarca ${caixas} e salva.</p>`;
  const A=redeVivo(acoes,g.campanha,itensRede(g));
  if(A&&(A.estado==='aprovada'||A.estado==='enviada'))return est?est(A):'';
  const feito=A&&est?est(A):'';
  return`${feito}<p class="kcsv gcbt"><button type="button" class="kbtn on" data-nt1="${i}">📡 Tirar ${esc(quais(g))}</button></p><div class="gcconf" data-ntc="${i}" hidden><p><b>O ZenSpy vai fazer na tua conta:</b> desligar ${esc(quais(g))} na campanha <b>${esc(g.campanha)}</b>. O anúncio segue na busca do Google, que é onde as vendas vieram.</p>${podeAplicar?'':`<p class="cnote">O script que está na tua conta ainda não faz isso. Troca pelo script novo: o botão gera e copia, aí no Google Ads abre <b>Scripts</b>, edita o do ZenSpy, apaga tudo, cola e salva.</p>`}<p class="cnote">Não mexe em orçamento, lance nem palavras. Entra na próxima execução do script e dá pra cancelar até lá. Pra voltar, marca de novo em Configurações → Redes.</p><p class="kcsv">${podeAplicar?'':`<button type="button" class="kbtn" data-agera>🔑 Gerar e copiar o script novo</button> `}<button type="button" class="kbtn on" data-ntk="${i}">Confirmar</button> <button type="button" class="kbtn" data-ntn>agora não</button></p></div>`;
}
export function redesH(G,{ex=false,aplica=false,podeAplicar=false,acoes=[],est=null}={}){
  if(!G||!G.length)return'';
  const li=G.slice(0,5).map((g,i)=>{
    const fr=g.ruins.map(x=>`os <b>${esc(REDES[x.rede].nome)}</b> gastaram ${esc(din(x.custo,g.moeda))} (${Math.round(x.pct*100)}% do gasto, ${x.cliques} ${x.cliques===1?'clique':'cliques'}) sem nenhuma venda; no ritmo da busca do Google, já deviam ter dado umas ${esc(n1(x.esperado))} (chance de ser azar de uns ${Math.max(1,Math.round(x.azar*100))}%)`).map(s=>s.replace(/^os <b>Rede de Display<\/b> gastaram/,'a <b>Rede de Display</b> gastou'));
    return`<li class="ggeo g"><span>📡 Na campanha <b>${esc(g.campanha)}</b>, em 30 dias, ${fr.join('; e ')}. A busca do Google trouxe ${esc(n1(g.vendas))} ${g.vendas===1?'venda':'vendas'}.</span>${botaoH(g,i,{aplica,podeAplicar,acoes,est})}</li>`;
  }).join('');
  return`<div class="ggeob"><p class="gctit"><b>Rede que só gasta</b></p><ul>${li}</ul>
  <p class="cnote">Do relatório por rede da tua conta${ex?' (aqui é um exemplo)':''}. Os parceiros de pesquisa e a Display vêm ligados por padrão na campanha de pesquisa e mostram o anúncio fora do Google, onde quem procura review do produto quase não está. Com 30 dias sem venda numa rede e vendas na busca, desligar guarda verba pra onde vende.</p></div>`;
}
// demo: 2º produto, parceiros sem venda e a busca vendendo
export function demoRedes(nomes,em=new Date().toISOString()){
  const[,b]=nomes||[],R=[],dia=em.slice(0,10);
  if(!b)return R;
  const L=(txt,custo,cliques,conv)=>R.push({rel:'net',dia,campanha:`${b} · Search`,txt,corresp:'P',cliques,custo,conv,imp:0,moeda:'USD',em});
  L('BUSCA',231.4,170,7);L('PARC',45.8,58,0);
  return R;
}
