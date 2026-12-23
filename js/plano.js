// Monta meu teste da semana: com o orçamento por dia, escolhe até 3 produtos de nichos diferentes pra
// testar em 7 dias, divide a verba entre eles e dá a régua de quando pausar.
// Candidatos: os mesmos filtros do Top 3 (liberado pro Google, sem nome confuso, Vale testar ou Com cautela,
// procura de comprador), fora o que o cliente já marcou como pausado ou descartado na mesa de testes.
// Ordem: Nota ZenSpy; empate vai pra conta mais folgada (menor conversão pra empatar).
// A parte de escolher (escolher) não lê a tela nem o estado: dá pra testar fora do navegador.

export const CLIQUES_DIA=15;   // ~100 cliques em 7 dias: o bastante pra ver se sai venda
export const MINIMO_DIA=5;     // menos que isso o Google mal entrega
export const CPA_PCT=.6;       // meta do CPA desejado: 60% da comissao (Operacao dos Campeoes, cap. 2 e 5)

// c: [{n, nota, cpc, cc, payout, nicho}] ; orc: US$ por dia ; max: quantos produtos no máximo
export function escolher(c,orc,max=3){
  orc=+orc||0;max=Math.max(1,Math.min(3,+max||3));
  const ok=c.filter(x=>x.cpc>0&&x.payout>0&&x.cpc<x.payout)
    .map(x=>({...x,conv:x.cpc/x.payout*100,custo:Math.max(MINIMO_DIA,x.cpc*CLIQUES_DIA)}))
    .filter(x=>x.conv<=5)
    .sort((a,b)=>(b.nota-a.nota)||(a.conv-b.conv));
  if(!ok.length)return{itens:[],motivo:'vazio'};
  const pega=[],nichos=new Set();let resta=orc;
  for(const x of ok){
    if(pega.length>=max)break;
    if(nichos.has(x.nicho))continue;   // um por nicho: se um nicho esfriar, o teste não morre inteiro
    if(x.custo>resta)continue;
    pega.push(x);nichos.add(x.nicho);resta-=x.custo;
  }
  if(!pega.length){const menor=Math.min(...ok.map(x=>x.custo));return{itens:[],motivo:'curto',menor:Math.ceil(menor)}}
  // a verba toda vai pros escolhidos, na proporção do que cada um precisa
  const soma=pega.reduce((a,x)=>a+x.custo,0);
  const itens=pega.map(x=>{
    const dia=Math.round(orc*x.custo/soma*10)/10,cl=dia/x.cpc,sem=dia*7,pare=x.payout*2;
    // lance: CPA desejado quando o dia paga ao menos uma meta; abaixo disso, cliques com teto ate a venda chegar no Google
    const meta=Math.round(x.payout*CPA_PCT),tcpa=dia>=meta;
    return{n:x.n,nicho:x.nicho,cc:x.cc,nota:x.nota,cpc:x.cpc,payout:x.payout,conv:x.conv,dia,cliques7:Math.floor(cl*7),sem,pare,semanaNaoChega:sem<pare,meta,tcpa,sat:x.sat||null};
  });
  // quando cabe menos do que o pedido: quanto a mais por dia faria entrar o próximo (de outro nicho)
  let mais=null;
  if(pega.length<max){const x=ok.find(y=>!pega.includes(y)&&!nichos.has(y.nicho));if(x)mais={n:x.n,falta:Math.ceil(x.custo-resta)}}
  return{itens,motivo:'',mais};
}

// Minha banca: o dinheiro que o afiliado tem pra anúncio contra o que o plano pode perder e o que escalar pede.
// O Google cobra todo dia e a comissão cai dias ou semanas depois (prazo da rede + reembolso retido), então quem
// escala sem caixa quebra justo quando começa a vender (altery.com, "fund ad spend while waiting for delayed
// commissions"; ClickBank: reembolso tira a comissão, janela padrão de 60 dias).
// itens: os produtos do plano (pare = quanto gastar sem venda antes de pausar). -> números pra tela, sem texto.
export function banca({valor=0,itens=[],dias=30,reemb=0,alvo=0}){
  valor=Math.max(0,+valor||0);dias=Math.max(1,Math.round(+dias||30));reemb=Math.min(90,Math.max(0,+reemb||0));alvo=Math.max(0,+alvo||0);
  const rodada=itens.reduce((a,x)=>a+(x.pare||0),0);
  const rodadas=rodada>0?Math.floor(valor/rodada*10)/10:0;
  const caixa=Math.round(alvo*dias);                 // gasto que sai antes da primeira comissão desse ritmo cair
  const aguenta=Math.floor(valor/dias);               // US$ por dia que a banca segura nesse prazo
  const x=itens[0],metaR=x?Math.round(x.payout*(1-reemb/100)*CPA_PCT):0;
  return{valor,rodada,rodadas,dias,reemb,alvo,caixa,aguenta,ex:x?{n:x.n,meta:x.meta,metaR}:null};
}
const BK='zs_banca';

const vg=v=>String(v).replace('.',',');   // decimal com vírgula
export const lanceTxt=x=>x.tcpa?`lance: CPA desejado com meta de US$ ${x.meta}`:`lance: cliques com limite perto de US$ ${vg(x.cpc.toFixed(2))} até a venda chegar no Google, depois CPA desejado com meta de US$ ${x.meta}`;
// texto pra copiar e colar (anotação, grupo, planilha)
export function planoTxt(P,orc,rot=x=>x){
  if(!P.itens.length)return'';
  return[`Meu teste da semana no ZenSpy (US$ ${orc}/dia, 7 dias)`,...P.itens.map((x,i)=>
    `${i+1}. ${x.n} · ${rot(x.nicho)} · ${x.cc} · US$ ${vg(x.dia)}/dia · CPC US$ ${vg(x.cpc.toFixed(2))} · empata com ${vg(x.conv.toFixed(1))}% · ${lanceTxt(x)} · pausa se gastar US$ ${Math.round(x.pare)} sem venda${x.sat?` · ${x.sat.k==='r'?'deve lotar':'folga acaba'} em ~${x.sat.dias} dias`:''}`)].join('\n');
}

/* ---------- tela ---------- */
let ligado=false,abrirProd=null,pegarLinhas=null;
async function deps(){
  const [st,ut,sa,ni,no,te,sat]=await Promise.all([import('./state.js'),import('./util.js'),import('./stats.js?v=14'),import('./nicho.js'),import('./nota.js'),import('./testes.js?v=19'),import('./saturacao.js?v=10')]);
  return{S:st.S,...ut,...sa,...ni,...no,te,sat};
}
function candidatos(L,d){
  const {S,ads,proibeGoogle,cpcRef,nichoDe,notaDe}=d;
  const fora=n=>{const t=S.testes&&S.testes[n];return t&&(t.st==='pausado'||t.st==='descartado')};
  return L.filter(x=>x.s.best&&ads(x.n)!=null&&!x.m.nome_confuso&&!proibeGoogle(x.m)&&(x.v[0]==='g'||x.v[0]==='y')&&x.s.clean>=300&&!fora(x.n))
    .map(x=>{const p=S.products[x.n],c=cpcRef(p,x.s.best.cc)||cpcRef(p),N=notaDe(x);
      return{n:x.n,nota:N?N.tot:0,cpc:c?c.cpc:0,cc:c?c.cc:x.s.best.cc,payout:+x.m.payout||0,nicho:nichoDe(x.n,x.m),sat:d.sat.satDe(x.n,x.v)}});
}
function desenhar(d){
  const {S,$,esc,fmt,nf,cname,rotuloNicho,save}=d;
  const dlg=$('planoD'),out=dlg.querySelector('.plout');
  const orc=Math.max(1,Math.round(+String($('plOrc').value).replace(',','.')||0)),max=+$('plMax').value||3;
  if(orc!==S.orc){S.orc=orc;save('zs_orc',orc)}
  const P=escolher(candidatos(pegarLinhas(),d),orc,max);
  dlg._plano={P,orc};
  if(!P.itens.length){
    out.innerHTML=P.motivo==='curto'
      ?`<p class="plvaz">Com US$ ${fmt(orc)} por dia não dá ${CLIQUES_DIA} cliques por dia nem no produto mais barato da lista. O mais barato pede uns <b>US$ ${fmt(P.menor)} por dia</b>.</p>`
      :`<p class="plvaz">Nenhum produto desta coleta passa nos filtros do teste (liberado pro Google, conta que fecha, procura de comprador). Tenta outro tipo de produto ou nicho no topo da página.</p>`;
    return;
  }
  const rot=k=>rotuloNicho(k);
  out.innerHTML=`<ol class="plist">${P.itens.map(x=>`<li><div class="plh"><button type="button" class="pln" data-planopen="${esc(x.n)}">${esc(x.n)}</button><span class="plnota">Nota ${fmt(x.nota)}</span></div>
    <p class="pld"><b>US$ ${nf(x.dia,x.dia%1?1:0)}/dia</b> · ${esc(rot(x.nicho))} · ${esc(cname(x.cc))} · CPC US$ ${nf(x.cpc,2)} · comissão US$ ${fmt(x.payout)}</p>
    <p class="plr">~${fmt(x.cliques7)} cliques em 7 dias. Empata com ${nf(x.conv,x.conv<1?2:1)}% de conversão. <b>Pausa se gastar US$ ${fmt(Math.round(x.pare))} sem venda</b>${x.semanaNaoChega?' (a semana toda custa menos que isso: vê o resultado no 7º dia)':''}.</p>
    <p class="plr">${x.tcpa?`Lance: <b>CPA desejado com meta de US$ ${fmt(x.meta)}</b> (60% da comissão).`:`Lance: <b>cliques com limite perto de US$ ${nf(x.cpc,2)}</b>, porque o dia é menor que a meta de US$ ${fmt(x.meta)}. Troca pro CPA desejado quando a venda chegar no Google.`}</p>${x.sat?`<p class="plr plsat ${x.sat.k}" title="${esc(d.sat.satTit(x.sat))}"><b>${esc(d.sat.satChip(x.sat))}</b>: ${esc(d.sat.satDica(x.sat))}.</p>`:''}</li>`).join('')}</ol>
    ${P.mais?`<p class="plmais">Com mais <b>US$ ${fmt(P.mais.falta)} por dia</b> entra mais um: ${esc(P.mais.n)}.</p>`:''}
    <p class="plpe">Um produto por nicho, pra um nicho fraco não derrubar o teste inteiro. A régua de pausa (2 comissões sem venda) e a meta de 60% são pontos de partida, não regra: ajusta ao teu caixa. A Operação dos Campeões explica o lance. Números da última coleta.</p>
    <div class="plact"><button type="button" class="kbtn" data-plcopy>📋 Copiar o plano</button></div>
    ${bancaH(d,P.itens)}`;
}
export function bancaH(d,itens){
  const {esc,fmt,load}=d,v=load(BK,{})||{};
  const B=banca({valor:v.valor,itens,dias:v.dias||30,reemb:v.reemb,alvo:v.alvo||100});
  const u=x=>'US$ '+fmt(Math.round(x));
  const l1=!B.valor?'Põe quanto tem pra gastar em anúncio e eu digo quantas rodadas deste plano você aguenta.'
    :B.rodadas<1?`⚠ ${u(B.valor)} não cobre nem uma rodada deste plano, que pode perder até ${u(B.rodada)} antes das pausas. Testa 1 produto só ou baixa o orçamento.`
    :`Uma rodada deste plano pode perder até ${u(B.rodada)} antes das pausas. Com ${u(B.valor)}, você aguenta ${String(B.rodadas).replace('.',',')} ${B.rodadas<2?'rodada':'rodadas'} sem nenhuma venda.`;
  const l2=B.alvo?`Pra rodar ${u(B.alvo)} por dia num produto que vende, precisa de uns <b>${u(B.caixa)}</b> em caixa ou limite no cartão: o Google cobra todo dia e a comissão cai uns ${B.dias} dias depois.${B.valor?` Hoje a banca segura uns ${u(B.aguenta)} por dia nesse prazo.`:''}`:'';
  const l3=B.reemb&&B.ex?`Com ${B.reemb}% de reembolso, cada comissão rende menos: em ${esc(B.ex.n)}, a meta do CPA cai de US$ ${fmt(B.ex.meta)} pra uns US$ ${fmt(B.ex.metaR)}.`:'';
  return`<details class="plbanca"${B.valor?' open':''}><summary><b>💰 Minha banca</b>: quanto aguento testar e escalar</summary>
    <div class="plin"><label>Dinheiro pra anúncio (US$) <input id="bnV" type="number" min="0" step="10" inputmode="numeric" value="${B.valor||''}" placeholder="ex.: 500"></label>
    <label>Dias até a comissão cair na conta <input id="bnD" type="number" min="1" step="1" inputmode="numeric" value="${B.dias}"></label>
    <label>Reembolso esperado (%) <input id="bnR" type="number" min="0" max="90" step="1" inputmode="numeric" value="${B.reemb||''}" placeholder="ex.: 10"></label>
    <label>Quero chegar em (US$ por dia) <input id="bnA" type="number" min="0" step="10" inputmode="numeric" value="${B.alvo||''}"></label></div>
    <p class="plr">${l1}</p>${l2?`<p class="plr">${l2}</p>`:''}${l3?`<p class="plr">${l3}</p>`:''}
    <p class="plpe">O prazo e o reembolso estão no painel da tua rede. Reembolso que entra depois do pagamento sai das comissões seguintes. Fica salvo só neste navegador.</p></details>`;
}
export async function abrirPlano({abrir,linhas}){
  abrirProd=abrir;pegarLinhas=linhas;
  const d=await deps();const {S,$,copiar,rotuloNicho}=d;
  const dlg=$('planoD');if(!dlg)return;
  if(!ligado){
    ligado=true;
    $('plOrc').value=S.orc||20;
    let h=null;
    dlg.addEventListener('input',e=>{if(e.target.id==='plOrc'||e.target.id==='plMax'){clearTimeout(h);h=setTimeout(()=>desenhar(d),250)}});
    dlg.addEventListener('change',e=>{const f={bnV:'valor',bnD:'dias',bnR:'reemb',bnA:'alvo'}[e.target.id];if(!f)return;
      const v=d.load(BK,{})||{};v[f]=Math.max(0,+String(e.target.value).replace(',','.')||0);d.save(BK,v);desenhar(d);
      const el=dlg.querySelector('#'+e.target.id);if(el)el.focus()});
    dlg.addEventListener('change',e=>{if(e.target.id==='plMax')desenhar(d)});
    dlg.addEventListener('click',e=>{
      if(e.target===dlg||e.target.closest('[data-plx]')){dlg.close?dlg.close():dlg.removeAttribute('open');return}
      const o=e.target.closest('[data-planopen]');if(o){dlg.close?dlg.close():dlg.removeAttribute('open');abrirProd(o.dataset.planopen);return}
      if(e.target.closest('[data-plcopy]')&&dlg._plano)copiar(planoTxt(dlg._plano.P,dlg._plano.orc,rotuloNicho))
    });
  }
  desenhar(d);
  if(!dlg.open)dlg.showModal?dlg.showModal():dlg.setAttribute('open','');
}
