// Painel lateral do produto: resumo, paises, ofertas, kit e anuncios dos concorrentes.
import {S,ALVOS} from '../state.js';
import {$,esc,fmt,nf,usd,short,pl,cname,emPais,listPt,selo,urlSegura,save,fmtData} from '../util.js';
import {stats,veredito,sinalPais,perTxt,delta,ads,isGrav,ofertas,cpcRef,tend3m,pctTxt,saiaLongo,soCelular,comCelular,CELULAR_DESDE,quedaDe} from '../stats.js?v=14';
import {nichoDe,rotuloNicho} from '../nicho.js';
import {dadosExtra} from '../api.js?v=18';
import {renderKit} from '../kit.js?v=58';
import {fraseMudou,chaveColeta} from '../mudou.js?v=7';
import {renderSazonal,ligarSazonal} from '../sazonal.js';
import {cmpBtn} from '../comparar.js?v=7';
import {renderTeste} from '../testes.js?v=27';
import {renderNota,notaDe,anel} from '../nota.js';
import {faltaTxt,renderAlternativas} from '../alternativas.js?v=4';
import {renderHistorico,coletasDe} from '../historico.js?v=11';
import {chamadasH} from '../cta.js?v=1';
import {vidaDosAnuncios,vidaTxt,textoTxt,firme,pesoVida,versoesTexto} from '../vida.js?v=6';
import {refDossieH,pacoteDifTxt} from '../referencia.js?v=13';
import {leilao,leilaoLeitura} from '../leilao.js?v=1';
import {produtorNaBusca,sitesDoProdutor,produtorMarcaH,demoProdutorHist} from '../produtormarca.js?v=1';
import {carregarConc,qtdDominio,tambemAnuncia} from '../concorrentes.js?v=13';
import {desdeFav} from '../favdesde.js';
import {textoProd,checkoutTroca,precoTroca} from '../produtor.js?v=3';
import {pedeAprov,temAprov,foraCat} from '../oculto.js?v=2';
import {sinalTxt,ehCarrinho,sinalOferta,convRede,convTit} from '../carrinho.js?v=1';
import {provaTxt} from '../testes.js?v=27';
import {renderNumeros,ligarNumeros,contaComunidade} from '../numeros.js?v=1';
import {linkTransp,ESPIAO_TIT,ESPIAO_DICA} from '../espiao.js?v=1';
import {BOTAO_REL,ligarRelatorio} from '../relatorio.js?v=10';
import {renderPiloto} from '../piloto.js?v=141';
import {seloMarcaH,carregarMarca} from '../marca.js?v=3';
import {caixaGerenteH} from '../gerente.js?v=1';
ligarSazonal();ligarRelatorio();
ligarNumeros(()=>contaCalc());

export function favBtn(n){const on=S.fav.has(n);$('dFav').setAttribute('aria-pressed',on);$('dFav').textContent=on?'★ Favoritado · tá na Minha lista':'☆ Favoritar'}

function resumo(n,s,v,m){
  const pc=Math.round(s.pct);
  const bp=s.best?`${cname(s.best.cc)} tem ${perTxt(s.best)}`:'';
  const sem=m.sinal_venda!=null?`Ainda sem volume ou anunciantes medidos. Na ${m.plataforma||'plataforma'}, ele tem ${isGrav(m)?'gravity '+nf(m.sinal_venda,1):'EPC de US$ '+nf(m.sinal_venda)}${m.trending?` e tá com trending ${nf(m.trending,1)}`:''}. Os números entram na próxima coleta.`:'O robô ainda não mediu esse produto. Ele entra na próxima coleta.';
  const pouca=`Pouca procura de comprador: nenhum país Tier 1 chega a ${fmt(S.th.m)} buscas por mês. Dá pra testar com orçamento bem pequeno, mas não espere escala.`;
  const nada='Ninguém procura esse nome nos países Tier 1. Antes de anunciar, confira se o produto é conhecido por outro nome.';
  let say={g:`Tem comprador procurando e pouca briga: ${bp}.`,y:`Tem procura, mas já tem gente anunciando. ${bp?bp+'. ':''}Vai com teste pequeno.`,r:`Muito anunciante pra pouca procura. ${bp?bp+'. ':''}Melhor guardar a bala.`,z:v[1]==='Pouca procura'?pouca:v[1]==='Sem procura'?nada:sem}[v[0]];
  // cautela que nao vem da concorrencia: o texto do "y" ("ja tem gente anunciando") nao serve
  if(v[2]==='afiliado')say=`Tem comprador procurando e pouca briga: ${bp}.`;
  if(v[2]==='queda'){const q=quedaDe(n);if(q)say=`Tem comprador procurando e pouca briga: ${bp}. Mas a procura caiu ${pctTxt(q.pct).replace('−','')} ${q.pico?`desde o pico de ${q.picoMes}`:'nos últimos 3 meses'}: vai com teste pequeno até ela firmar.`}
  if(s.tot&&pc>=S.th.n)say+=` Atenção: ${pc}% das buscas vêm de países cheios de afiliado.`;
  if(m.nome_confuso)say='⚠ Nome confuso: o volume conta só as buscas com review/buy/scam. '+say;
  return say;
}
/* ---------- escalando ou em queda (ultimos 3 meses) ---------- */
export const tendPill=t=>!t||t.k==='pouca'?'':`<span class="tend ${t.k}">${{up:'▲',down:'▼',flat:'▬'}[t.k]} ${t.rot}${t.pct==null?' · começou a ser buscado':t.k==='flat'?` nos últimos 3 meses`:t.pico?` · ${pctTxt(t.pct)} desde o pico de ${t.picoMes}`:` · ${pctTxt(t.pct)} em 3 meses`}</span>`;
function renderTendencia(n,m){
  const t=tend3m(m);
  $('dTend').innerHTML=tendPill(t);
  if(!S.temMensal){$('dSerie').innerHTML='';return}   // banco ainda sem a procura mes a mes
  if(!t){$('dSerie').innerHTML=`<div class="serie"><p class="count" style="margin:0">A procura mês a mês desse produto entra na próxima medição.</p></div>`;return}
  const max=Math.max(...t.v,1),antes=`três meses antes (${t.meses[1]} a ${t.meses[3]})`,ult=t.meses[5];
  const exp=t.k==='pouca'?`Menos de 300 buscas por mês nas GEOs Tier 1: pouco pra dizer se sobe ou cai.`
    :t.pico?`Subiu até ${t.picoMes} (${fmt(t.pico)} buscas/mês) e caiu pra ${fmt(t.agora)} em ${ult}: ${pctTxt(t.pct)} desde o pico. ${t.antes?`Três meses antes (${t.meses[1]} a ${t.meses[3]}) eram cerca de ${fmt(t.antes)}.`:'É um produto novo que já está esfriando.'}`
    :t.pct==null?`Quase ninguém buscava ${antes}; em ${ult} foram ${fmt(t.agora)} buscas/mês. Produto aparecendo agora.`
    :`Em ${ult} foram ${fmt(t.agora)} buscas/mês, contra cerca de ${fmt(t.antes)} ${antes}: ${pctTxt(t.pct)}.`;
  $('dSerie').innerHTML=`<div class="serie"><div class="sh"><b>Procura nos últimos 6 meses</b>${tendPill(t)}</div>
    <div class="sbars" role="img" aria-label="${esc(t.meses.map((mm,i)=>`${mm}: ${fmt(t.v[i])}`).join(', '))}">${t.v.map((x,i)=>`<div class="sb${i>2?' r':''}"><em>${esc(short(x))}</em><i style="height:${Math.max(x/max*100,2)}%"></i><small>${t.meses[i]}</small></div>`).join('')}</div>
    <p>${esc(exp)} Buscas de comprador nas GEOs Tier 1, mês a mês, do Google Ads.</p></div>`;
}

function porPais(s,n){
  const t=s.rows.filter(r=>!r.isN&&r.vol).map(r=>({...r,sel:sinalPais(r)[1]}));
  const ord=arr=>arr.sort((p,q)=>q.per-p.per);
  const nomes=arr=>ord(arr).map(r=>cname(r.cc));
  const livre=nomes(t.filter(r=>r.sel==='Livre')),go=nomes(t.filter(r=>r.sel==='Vale testar')),
        may=nomes(t.filter(r=>r.sel==='Com cautela')),av=nomes(t.filter(r=>r.sel==='Saturado')),pouca=nomes(t.filter(r=>r.sel==='Pouca procura'));
  return s.tot?[
    go.length?['g','Onde anunciar',`Começa por ${listPt(go)}.`]:null,
    livre.length?['g','Nenhum anúncio encontrado',comCelular(n)?`${listPt(livre)}: tem procura e nenhum anúncio nessa busca, nem no computador nem no celular. Bom pra um teste pequeno.`
      :`${listPt(livre)}: tem procura e nenhum anúncio nessa busca no computador. O celular entra na próxima contagem desse produto.`]:null,
    may.length?['','Com cautela',`${listPt(may)}: tem procura, mas já tem concorrência.`]:null,
    av.length?['','Evitar',`${listPt(av)}: muito anunciante pra pouca procura.`]:null,
    pouca.length?['','Pouca procura',`${listPt(pouca)}: menos de ${fmt(S.th.m)} buscas por mês.`]:null
  ].filter(Boolean).map(([c,h,p])=>`<div class="${c}"><b>${h}</b>${esc(p)}</div>`).join(''):'';
}

export function abrir(n){
  if(!S.products[n])return;S.aberto=n;const s=stats(S.products[n]);const v=veredito(s);const m=S.meta[n]||{};const pc=Math.round(s.pct);
  const ni=nichoDe(n,m);
  const chips=[S.saia.has(n)?saiaLongo(S.saia.get(n)):null,m.plataforma,ni!=='outros'&&ni!=='ecom'?rotuloNicho(ni):m.categoria,S.novos.has(n)?'novo no radar':null,m.sinal_venda!=null&&!ehCarrinho(m)?sinalTxt(m):null,m.trending?`Trending ${nf(m.trending,1)}`:null,(cv=>cv?(cv.carrinho?`🛒 Carrinho converte ${nf(cv.pct)}%`:`Conversão ${nf(cv.pct)}%`):null)(convRede(m)),temAprov(m)?'🔒 pede aprovação do gerente':null,foraCat(n)?'🗝 fora dos catálogos':null,m.payout?`${isGrav(m)?'Comissão média':'Payout'} US$ ${nf(m.payout,0)}`:null,m.coleta?`medido em ${fmtData(m.coleta)}`:null].filter(Boolean);
  $('dChips').innerHTML=chips.map(c=>`<span class="chip" style="margin:0 6px 6px 0">${esc(c)}</span>`).join('');
  $('dNome').textContent=n;favBtn(n);cmpBtn(n);renderTeste(n);renderNumeros(n);renderNota(n);
  $('dStk').innerHTML=selo(v);
  renderTendencia(n,m);renderSazonal(n);
  $('dSay').textContent=resumo(n,s,v,m);
  const fm=fraseMudou(n);$('dMud').hidden=!fm;$('dMud').textContent=fm;
  const fd=desdeFav(n);$('dFavD').hidden=!fd;$('dFavD').textContent=fd;
  renderProd(n);
  const ft=faltaTxt(n);$('dFalta').hidden=!ft;$('dFalta').textContent=ft;
  navDossie(n);
  const cw=s.tot?Math.round(s.clean/s.tot*50):0;
  $('dMeter').innerHTML=s.tot?Array.from({length:50},(_,i)=>i<cw?'<i style="height:100%"></i>':`<i class="n" style="height:${30+((i*37)%55)}%"></i>`).join(''):'';
  $('dMeter').setAttribute('aria-label',s.tot?`${Math.round(s.clean/s.tot*100)}% das buscas são de comprador`:'sem dados');
  const a=ads(n),d=delta(n);
  $('dNums').innerHTML=[
    [short(s.clean),'buscas/mês de comprador'],
    [s.tot?pc+'%':'—','das buscas são de afiliado'],
    [a!=null?fmt(a)+(d>0?' ▲':d<0?' ▼':''):'—',a!=null?`anunciantes nas GEOs Tier 1 (${comCelular(n)?'computador e celular':'só computador'}${d!=null?'; '+(d>0?'+':'')+fmt(d)+' desde a contagem anterior':''})`:'anunciantes (ainda não contados)']
  ].map(([b,t])=>`<div class="num"><b>${b}</b><span>${t}</span></div>`).join('');
  const tcc=s.best?s.best.cc:'US';
  $('dLinks').innerHTML=`<a href="https://trends.google.com/trends/explore?date=today%2012-m&geo=${tcc}&q=${encodeURIComponent(n)}" target="_blank" rel="noopener nofollow noreferrer">Ver a procura dos últimos 12 meses no Google Trends (${esc(cname(tcc))}) ↗</a><small>Subindo ou caindo? O Trends mostra a curva; aqui você vê o tamanho.</small>${BOTAO_REL}`;
  $('dTodo').innerHTML=porPais(s,n);
  const max=Math.max(...s.rows.map(r=>r.vol||0),1);
  const ord=[...s.rows].sort((p,q)=>p.isN-q.isN||(p.isN?q.vol-p.vol:q.per-p.per));
  $('dCtry').innerHTML=ord.length?ord.map(r=>{const[c,l]=sinalPais(r);return `<div class="cty"><div class="l1"><span><span class="cc">${esc(cname(r.cc))}</span><button type="button" class="grp" data-cc="${esc(r.cc)}">${r.isN?'conta como afiliado':'conta como comprador'}</button></span><span class="stk ${c}" style="font-size:12px">${l}</span></div>
    <div class="vb"><i class="${r.isN?'n':''}" style="width:${Math.max((r.vol||0)/max*100,1)}%"></i></div>
    <div class="l2"><span><b>${fmt(r.vol)}</b> buscas/mês</span>${r.isN?'':`${r.ads==null?'<span>anunciantes ainda não contados</span>':r.ads===0?'<span><b>nenhum</b> anúncio encontrado</span>':`<span><b>${fmt(r.ads)}</b> ${pl(r.ads,'anunciante')}</span><span><b>${fmt(r.per)}</b> por anunciante</span>`}`}${r.cpc?`<span>CPC US$ <b>${esc(usd(r.cpc))}</b></span>`:''}</div></div>`}).join(''):'<p class="count">Sem dados por país ainda.</p>';
  const emax=Math.max(...s.eu.map(r=>r.vol||0),1);
  $('dEuT').textContent=s.euTot?`Europa · ${fmt(s.euTot)} buscas/mês`:'Europa';
  $('dEu').innerHTML=s.eu.some(r=>r.vol)?s.eu.filter(r=>r.vol).map(r=>`<div class="cty"><div class="l1"><span><span class="cc">${esc(cname(r.cc))}</span></span><span class="stk z" style="font-size:12px">Só volume</span></div>
    <div class="vb"><i style="width:${Math.max((r.vol||0)/emax*100,1)}%"></i></div>
    <div class="l2"><span><b>${fmt(r.vol)}</b> buscas/mês</span>${r.cpc?`<span>CPC US$ <b>${esc(usd(r.cpc))}</b></span>`:''}</div></div>`).join(''):'<p class="count">A Europa entra na próxima coleta desse produto.</p>';
  renderAlternativas(n);renderHistorico(n);
  renderOfertas(n,m,s.best?s.best.cc:'US');carregarMarca(n,esc);
  renderConta(n,s,m);
  renderToc();
  extras(n,s);
  document.body.classList.add('open');$('dossie').setAttribute('aria-hidden','false');
  if(!tituloBase)tituloBase=document.title;document.title=`${n} · ZenSpy`;
}
// anterior / proximo na ordem da lista que esta na tela (some se o produto nao esta nela)
export function vizinhos(n){
  const L=S.listaAtual||[],i=L.findIndex(x=>x.n===n);
  return i<0?null:{i,tot:L.length,ant:i>0?L[i-1].n:null,prox:i<L.length-1?L[i+1].n:null};
}
function navDossie(n){
  const v=vizinhos(n),nav=$('dNav');if(!nav)return;
  if(!v||v.tot<2){nav.hidden=true;return}
  nav.hidden=false;$('dPos').textContent=`${fmt(v.i+1)} de ${fmt(v.tot)}`;
  $('dPrev').disabled=!v.ant;$('dNext').disabled=!v.prox;
}
// atalhos pras secoes do dossie (ele e comprido, principalmente no celular)
const TOC=[['dNota','Nota'],['dSaz','12 meses'],['dTodo','Onde anunciar'],['dAlt','Alternativas'],['dOfertas','Ofertas'],['sConta','Conta'],['sPiloto','Piloto'],['sKit','Kit'],['sAds','Anúncios'],['sPaises','Países']];
function renderToc(){
  const nav=$('dToc');if(!nav)return;
  nav.innerHTML=TOC.filter(([id])=>{const el=$(id);return el&&(el.tagName==='H3'||el.innerHTML.trim())}).map(([id,r])=>`<a href="#${id}" data-toc="${id}">${esc(r)}</a>`).join('');
}
let tituloBase='';
export function fechar(){document.body.classList.remove('open');$('dossie').setAttribute('aria-hidden','true');S.aberto=null;if(tituloBase)document.title=tituloBase}

// Hoplink da ClickBank (formato publico: hop.clickbank.net/?affiliate=APELIDO&vendor=VENDEDOR)
const CB_VENDOR=/^[a-z0-9]{2,15}$/i;
const apelidoCB=()=>S.cbNick||'TEUAPELIDO';
export const hoplink=v=>`https://hop.clickbank.net/?affiliate=${apelidoCB()}&vendor=${String(v).toLowerCase()}`;
const SEM_DADO=/^(lista|pedido de cliente)$/i;   // origem interna, nao e plataforma de afiliado

// Sinal de venda perto do checkout: conversão que a rede publica + clientes do ZenSpy testando.
// Quantas pessoas chegam no carrinho só o produtor vê; aqui fica só o que dá pra mostrar sem inventar.
function sinalVendaH(n,m){
  const cv=convRede(m),pv=provaTxt(n);if(!cv&&!pv)return'';
  const L=[];
  if(cv)L.push(cv.carrinho?`<li><b>🛒 ${nf(cv.pct)}% do carrinho compra</b> na ${esc(cv.plataforma)}: de cada 100 pessoas que chegam no checkout, ${cv.pct<.5?'menos de 1 compra':`cerca de ${Math.round(cv.pct)} ${Math.round(cv.pct)===1?'compra':'compram'}`}.</li>`:`<li><b>📈 Conversão de ${nf(cv.pct)}%</b> informada pela ${esc(cv.plataforma||'rede')}.</li>`);
  if(pv)L.push(`<li><b>${esc(pv)}</b> entre os clientes do ZenSpy.</li>`);
  return`<div class="sinalv" title="${esc(cv?convTit(cv):'')}"><b class="sinalt">Sinal de venda</b><ul>${L.join('')}</ul><small>${cv?'Conversão publicada pela rede'+(pv?' e marcações dos clientes, sem dizer quem':'')+'.':'Marcações dos clientes, sem dizer quem.'} Quantas pessoas chegam no carrinho só o produtor vê.</small></div>`;
}
function renderOfertas(n,m,cc){
  let O=ofertas(m).filter(o=>o&&o.plataforma&&!SEM_DADO.test(o.plataforma));
  if(!O.length&&m.plataforma&&!SEM_DADO.test(m.plataforma))O=[{plataforma:m.plataforma,payout:m.payout,sinal_nome:m.sinal_nome,sinal_venda:m.sinal_venda,trending:m.trending,conversao:m.conversao}];
  if(!O.length){$('dOfertas').innerHTML=foraCat(n)?`<h3>Onde promover</h3><div class="fora"><b>🗝 Fora dos catálogos</b><p>Tem ${fmt(ads(n))} ${ads(n)===1?'anunciante rodando':'anunciantes rodando'} esse nome no Google, mas o ZenSpy não achou o produto em nenhuma plataforma aberta. Costuma ser oferta privada, que só sai a pedido.</p><p>Pede pro gerente da tua rede, ou procura o produtor pelo site do produto e pergunta se tem programa de afiliados. Confirma a comissão e se libera Google Ads antes de montar a campanha.</p></div>`:'';return}
  const multi=O.length>1;
  const linha=(o,i)=>{const g=o.sinal_nome==='Gravity';const sinalO=sinalOferta(o);
    const ex=[sinalO,o.trending?`trending ${nf(o.trending,1)}`:'',o.conversao&&!(ehCarrinho(o)&&+o.conversao===+o.sinal_venda)?`conversão ${nf(o.conversao)}%`:''].filter(Boolean).join(' · ');
    const href=urlSegura(o.url);
    const cb=/clickbank/i.test(o.plataforma)&&CB_VENDOR.test(o.id_plataforma||'');
    const hop=cb?`<div class="hop"><span class="hopt">Teu hoplink <button type="button" class="kbtn" data-hopcp="${esc(o.id_plataforma)}">copiar</button></span><code data-hop="${esc(o.id_plataforma)}">${esc(hoplink(o.id_plataforma))}</code>
      <label>Teu apelido na ClickBank <input type="text" class="cbnick" value="${esc(S.cbNick)}" placeholder="ex.: zenci01" maxlength="15" autocomplete="off" autocapitalize="off" spellcheck="false"></label></div>`:'';
    return `<div class="of${multi&&i===0?' of1':''}"><div><b>${esc(o.plataforma)}</b>${multi&&i===0?'<span class="tag1">melhor oferta</span>':''}<small>${esc(ex)}</small>${pedeAprov(o)?'<small class="ofa">🔒 Pede aprovação do gerente: a rede só libera o link depois que ele aprovar. Pede acesso antes de montar a campanha.</small>':''}${o.restricoes?`<small class="ofr">⚠ ${esc(o.restricoes)}. Confirme com o gerente antes de rodar no Google Ads.</small>`:''}${o.obs?`<small class="ofo">${esc(o.obs)}</small>`:''}${href?`<a class="oflk" href="${esc(href)}" target="_blank" rel="noopener nofollow noreferrer">Ver a página da oferta ↗</a>`:''}${hop}</div><strong>${o.payout?'US$ '+nf(o.payout,0)+'<em>por venda</em>':'—'}</strong></div>`};
  $('dOfertas').innerHTML=`<h3>Onde promover</h3><p class="count" style="margin:-4px 0 10px">${multi?`Esse produto está em ${O.length} plataformas. A melhor é a que libera Google Ads e paga mais comissão por venda.`:`Comissão e sinais de venda na ${esc(O[0].plataforma)}. Pra pegar o link de afiliado, entra na tua conta da plataforma.`}</p>${sinalVendaH(n,m)}<div class="ofs">${O.map(linha).join('')}</div>${seloMarcaH(n,m,esc)}${caixaGerenteH(n,cc)}`;
}
// apelido digitado: atualiza todos os hoplinks abertos sem redesenhar o campo
export function trocarApelido(v){
  S.cbNick=String(v||'').replace(/[^a-z0-9]/gi,'').slice(0,15).toLowerCase();save('zs_cbnick',S.cbNick);
  document.querySelectorAll('[data-hop]').forEach(c=>{c.textContent=hoplink(c.dataset.hop)});
}

/* ---------- conta do teste: CPC x comissao x orcamento ---------- */
function renderConta(n,s,m){
  const p=S.products[n];
  const b=s.best&&p.c[s.best.cc];
  const ref=b&&b.cpc>0?{cpc:b.cpc,cc:s.best.cc}:cpcRef(p);
  $('dConta').innerHTML=`<div class="kbox calc">
    <div class="cin">
      <label>CPC (US$)<input id="cCpc" type="number" inputmode="decimal" min="0" step="0.01" value="${ref?ref.cpc.toFixed(2):''}"><small>${ref?'medido '+esc(emPais(ref.cc)):'sem CPC medido: põe um chute'}</small></label>
      <label>Comissão por venda (US$)<input id="cCom" type="number" inputmode="decimal" min="0" step="1" value="${m.payout?Math.round(m.payout):''}"><small>${m.payout?'da melhor oferta':'confere na plataforma'}</small></label>
      <label>Orçamento por dia (US$)<input id="cOrc" type="number" inputmode="decimal" min="1" step="1" value="${esc(S.orc)}"><small>fica salvo pros próximos</small></label>
    </div>
    <div class="cout" id="cOut" aria-live="polite"></div>
    <p class="cnote">Conta de padaria: o CPC real muda com o leilão e com a qualidade do anúncio, e reembolso sai da comissão. Serve pra ver se o teste fecha antes de gastar.</p>
  </div>`;
  contaCalc();
}
export function contaCalc(){
  const v=id=>{const x=parseFloat(String(($(id)||{}).value||'').replace(',','.'));return Number.isFinite(x)&&x>0?x:0};
  const cpc=v('cCpc'),com=v('cCom'),orc=v('cOrc');
  if(orc&&orc!==S.orc){S.orc=orc;save('zs_orc',orc)}
  const out=$('cOut');if(!out)return;
  if(!cpc||!com||!orc){out.innerHTML='<p>Preenche CPC, comissão e orçamento pra ver a conta.</p>';return}
  if(cpc>=com){out.innerHTML=`<p><span class="risk a">Não fecha</span>Cada clique custa mais que a comissão de uma venda. Procura um país com CPC menor ou uma oferta que pague mais.</p>`;return}
  const cl=orc/cpc,cada=com/cpc,conv=cpc/com*100,sem=orc*7,v7=Math.max(1,Math.ceil(sem/com));
  const [c,r,t]=conv<=1?['b','Conta folgada','Empata com menos de 1 venda a cada 100 cliques.']:conv<=2.5?['m','Conta no limite','Dá pra fechar, mas a página de review precisa converter bem.']:['a','Conta apertada','Precisa converter muito só pra empatar: tenta um país com CPC menor ou uma oferta com comissão maior.'];
  out.innerHTML=`<div class="cres"><b>${cl<10?nf(cl,1):fmt(cl)} ${pl(Math.round(cl),'clique','cliques')}</b><span>por dia com US$ ${fmt(orc)}</span></div>
    <div class="cres"><b>1 venda a cada ${fmt(cada)} cliques</b><span>já empata (conversão de ${nf(conv,1)}%)</span></div>
    <div class="cres"><b>US$ ${fmt(sem)}</b><span>em 7 dias de teste: ${v7} ${pl(v7,'venda')} já ${v7>1?'pagam':'paga'} tudo</span></div>
    ${contaComunidade(S.aberto,cpc,com,orc)}
    <p><span class="risk ${c}">${r}</span>${t}</p>`;
}

// Raio-X dos anuncios: que angulo os concorrentes usam (review, oficial, desconto...) e as palavras que mais
// se repetem. Angulo que ninguem usa vira dica pra se diferenciar.
const ANG=[['Review',/\breviews?\b/i],['Site oficial',/\bofficial\b/i],['Desconto e preço',/(\d+\s*%\s*off|discount|\bsale\b|\bsave\b|\$\s?\d|\bprice|\bdeal|coupon|cheap)/i],
  ['Frete grátis',/free\s+shipping/i],['Garantia',/(guarantee|money.?back|refund|risk.?free)/i],['Alerta de golpe',/(\bscam|warning|beware|exposed|\btruth|before you buy|don.?t buy)/i],
  ['Ingredientes',/(ingredient|formula|natural)/i],['Ano no título',/\b20\d\d\b/]];
const PARAR=new Set('the and for with your from this that what are you our all get now buy best more how its it\'s here today only new top just why does real does read before official review reviews site com www'.split(' '));
function raioX(n,rel,camp){
  const txt=x=>`${x.titulo||''} ${x.descricao||''}`;
  const usa=ANG.map(([r,re])=>[r,rel.filter(x=>re.test(txt(x))).length]);
  const nome=new Set(String(n).toLowerCase().split(/[^a-z0-9]+/));
  const cnt=new Map();
  for(const x of rel)for(const w of new Set(String(x.titulo||'').toLowerCase().split(/[^a-z0-9']+/))){if(w.length<4||PARAR.has(w)||nome.has(w)||/^\d+$/.test(w))continue;cnt.set(w,(cnt.get(w)||0)+1)}
  const pal=[...cnt].filter(([,c])=>c>=2).sort((a,b)=>b[1]-a[1]).slice(0,6);
  // 'site oficial' fica fora da dica: afiliado se passando por site oficial fere a regra do Google
  const nin=usa.filter(([r,c])=>!c&&!['Ano no título','Alerta de golpe','Site oficial'].includes(r)).map(([r])=>r);
  return`<div class="raiox"><b>Raio-X dos anúncios</b><div class="rxa">${usa.filter(([,c])=>c).map(([r,c])=>`<span>${esc(r)} <i>${c}/${rel.length}</i></span>`).join('')||'<span>nenhum ângulo comum</span>'}</div>
    ${pal.length?`<p>Palavras que mais se repetem nos títulos: ${pal.map(([w,c])=>`<b>${esc(w)}</b> (${c})`).join(', ')}.</p>`:''}
    ${chamadasH(rel,esc)}
    ${camp?`<p>🏆 Texto que roda há mais tempo sem mudar: <b>“${esc(camp.x.titulo)}”</b> (${esc(camp.x.dominio)}, ${Math.max(1,Math.round(camp.t.dias/7))} semanas). Chamada que segura tanto tempo costuma ser a que converte: serve de referência pro teu ângulo, sem copiar.</p>`:''}
    ${nin.length&&rel.length>=3?`<p class="rxd">💡 Ninguém usa ${esc(nin.slice(0,3).join(', ').replace(/, ([^,]*)$/,' nem $1').toLowerCase())}: dá pra se diferenciar por aí (dentro das regras do Google e da oferta).</p>`:''}</div>`;
}

function renderAds(n,X,C){
  const a=ads(n),livre=comCelular(n)?`Nenhum anúncio encontrado em "${esc(n)} review" e "${esc(n)} buy" nos GEOs Tier 1 na última coleta, nem no computador nem no celular. Espaço livre.`
    :`Nenhum anúncio encontrado em "${esc(n)} review" e "${esc(n)} buy" nos GEOs Tier 1 na última contagem, que olhou só o computador (até 08/12 o ZenSpy não olhava o celular, onde muito afiliado anuncia escondido do produtor). A próxima contagem confere o celular.`;
  if(!X.ads.length){$('dAds').innerHTML=`<div class="kbox"><p>${a==null?'Os anúncios desse produto entram quando o robô contar os anunciantes dele.':livre}</p></div>`;return}
  // ha quanto tempo cada um esta no ar (com 2 coletas ou mais). antigo = a ultima contagem nao achou ninguem
  const V=vidaDosAnuncios(X.hist,C),vale=V&&!V.antigo;
  const vd=x=>vale?V.por.get(String(x.dominio||'').toLowerCase()):null;
  // cel: o site so apareceu na busca pelo celular (em todo pais onde apareceu)
  const by={};for(const x of X.ads){const k=x.dominio,o=by[k]||(by[k]={...x,ps:new Set(),cel:true});o.ps.add(x.pais);if(!soCelular(x))o.cel=false}
  // so no celular e visto pela primeira vez na primeira contagem do produto com celular: pode rodar ha meses
  // (antes o robo nao olhava o celular), entao nao ganha "novo"
  const c1=(C||[]).filter(d=>d>=CELULAR_DESDE).sort()[0];
  const semIdade=x=>{const v=vd(x);return x.cel&&!!c1&&!!v&&v.seg===1&&!v.voltou&&chaveColeta(v.prim)===chaveColeta(c1)};
  const L=Object.values(by).sort((p,q)=>(vale?pesoVida(vd(q))-pesoVida(vd(p)):0)||q.ps.size-p.ps.size||(p.posicao||9)-(q.posicao||9));
  const norm=t=>String(t||'').toLowerCase().replace(/[^a-z0-9]/g,'');const alvo=norm(n);
  const fala=x=>alvo.length>2&&[x.titulo,x.descricao,x.url,x.dominio].some(t=>norm(t).includes(alvo));
  const rel=L.filter(fala),out=L.filter(x=>!fala(x));
  // texto que roda ha mais tempo sem mudar (entre os que falam do produto): o "anuncio campeao"
  const txv=x=>vale?V.texto(x.dominio,x.titulo):null;
  const camp=vale?rel.map(x=>({x,t:txv(x),v:vd(x)})).filter(o=>o.t&&o.t.seg>=2&&o.t.dias>=14&&firme(o.v)).sort((a,b)=>b.t.dias-a.t.dias)[0]:null;
  const rx=rel.length>=2?raioX(n,rel,camp):'';
  const vers=vale&&rel.length?versoesH(n,X.hist,C):'';
  const leil=vale&&rel.length?leilaoH(n,X.hist):'';
  // o produtor anuncia a própria marca (ideia 122): país a país, pelo site dele nos anúncios coletados
  let pmar='';try{pmar=vale?produtorMarcaH(n,produtorNaBusca(S.demo?demoProdutorHist(n,X.hist):X.hist,sitesDoProdutor(S.meta[n],S.demo),ALVOS),{ex:S.demo}):''}catch(e){pmar=''}
  // copy de referencia do robo (a mesma do card): vem primeiro na lista e ganha a etiqueta (se ja nao for o texto firme)
  const ref=(S.meta[n]||{}).campeao,refDom=ref&&ref.dom?String(ref.dom).toLowerCase():'';
  const eRef=x=>!!refDom&&String(x.dominio||'').toLowerCase()===refDom;
  if(refDom)rel.sort((a,b)=>eRef(b)-eRef(a));
  const celH=x=>x.cel?`<span class="vida vc" title="${esc(semIdade(x)?'Só aparece na busca pelo celular. O ZenSpy começou a olhar o celular em 08/12, então não dá pra saber há quanto tempo ele roda.':'Só aparece na busca pelo celular: muito afiliado desliga o computador na campanha pro produtor não achar o anúncio.')}">📱 só no celular</span>`:'';
  const adH=x=>{const href=urlSegura(x.url),q=qtdDominio(String(x.dominio||'').toLowerCase()),v=vd(x),t=semIdade(x)?null:vidaTxt(v),tt=textoTxt(v,txv(x)),cp=camp&&camp.x===x,rf=eRef(x)&&!cp;
    return `<div class="ad${cp?' camp':''}">${cp?'<div class="adc">🏆 Texto que roda há mais tempo sem mudar</div>':''}<div class="du"><span>Patrocinado · <b>${esc(x.dominio)}</b> <button type="button" class="kbtn" data-anu="${esc(String(x.dominio).toLowerCase())}" title="Em quais produtos e países esse site anuncia, desde quando, e se está escalando">👁 anunciante</button>${q>1?` <button type="button" class="kbtn" data-dom="${esc(String(x.dominio).toLowerCase())}">ver os ${q} produtos dele</button>`:''}</span><span>${rf?'<span class="refb" title="A mesma copy de referência do card (no topo dos anúncios)">🏆 referência</span>':''}${celH(x)}${t?`<span class="vida ${t.cls}" title="${esc(t.dica)}">${esc(t.txt)}</span>`:''}${tt?`<span class="vida ${tt.cls}" title="${esc(tt.dica)}">${esc(tt.txt)}</span>`:''}<em class="adp">${[...x.ps].map(cname).join(', ')}</em></span></div>
    <h5>${esc(x.titulo||'(sem título)')}</h5><p>${esc(x.descricao||'')}</p>${(()=>{const tr=linkTransp(x.dominio,x.ps);return [href?`<a href="${esc(href)}" target="_blank" rel="noopener nofollow noreferrer">ver a página ↗</a>`:'',tr?`<a href="${esc(tr)}" target="_blank" rel="noopener nofollow noreferrer" title="${esc(ESPIAO_TIT)}">todos os anúncios dele no Google ↗</a>`:''].filter(Boolean).join(' <span class="adsep">·</span> ')})()}</div>`};
  if(V&&V.antigo){   // zero anunciante na ultima contagem: os guardados sao de antes, sem etiqueta de tempo no ar
    $('dAds').innerHTML=`<div class="kbox"><p>${livre}</p></div><details class="adx"><summary>Quem anunciava na coleta de ${esc(fmtData(V.ult))} (${L.length} ${pl(L.length,'anúncio')})</summary>${L.map(adH).join('')}</details>`;return}
  const vres=vale&&rel.length?resumoVida(rel.map(x=>semIdade(x)?null:vd(x)),rel.filter(semIdade).length):'';
  const ncel=rel.filter(x=>x.cel).length;
  $('dAds').innerHTML=(rel.length&&ref?refDossieH(n,ref,(S.meta[n]||{}).prints,checkoutTroca(n),precoTroca(n)):'')+(rel.length?`<p class="count" style="margin:0">${rel.length} ${pl(rel.length,'anunciante')} falando de ${esc(n)} na última coleta ("${esc(n)} review" e "${esc(n)} buy", ${comCelular(n)?'no computador e no celular':'só no computador'})${ncel?`. 📱 <b>${ncel}</b> ${pl(ncel,'só aparece','só aparecem')} no celular: ${pl(ncel,'desligou','desligaram')} o computador pro produtor não ver`:''}.</p>`+vres+rx+pmar+vers+leil+`<p class="count espd">${esc(ESPIAO_DICA)}</p>`+rel.map(adH).join('')
     :`<div class="kbox"><p>Nenhum anúncio cita ${esc(n)} pelo nome. Quem aparece nessa busca são lojas genéricas: espaço pra um anúncio focado no produto.</p></div>`)
   +(out.length?`<details class="adx"${rel.length?'':' open'}><summary>${out.length} ${pl(out.length,'outro')} ${pl(out.length,'anúncio')} na mesma busca (lojas genéricas)</summary>${out.map(adH).join('')}</details>`:'')+tambemH(n);
  // pacotes da referencia x ficha do produtor (a ficha chega depois, do banco; na demo, na hora)
  if(document.getElementById('refPac'))import('../pagina.js?v=46').then(m=>m.carregarFicha(n)).then(f=>{
    const el=document.getElementById('refPac');if(!el||S.aberto!==n)return;
    const pgs=[ref,...(Array.isArray(ref.pg)?ref.pg:[])].filter(x=>x&&x.dom),t=pacoteDifTxt((S.meta[n]||{}).prints,pgs,f);
    if(t){el.textContent=t;el.hidden=false}
  }).catch(()=>{});
}

// ranking das versoes de titulo (como o "Top Ads" do SpyFu): qual chamada apareceu em mais coletas, de quem, e se segue no ar
function versoesH(n,hist,C){
  const norm=t=>String(t||'').toLowerCase().replace(/[^a-z0-9]/g,''),al=norm(n);
  const L=versoesTexto(hist,C,t=>al.length>2&&norm(t).includes(al));
  if(L.length<2)return'';
  const li=v=>`<li><b>“${esc(v.titulo)}”</b><span>${esc(v.dom)}${v.doms.length>1?` <em class="vrep" title="O mesmo título aparece em sites diferentes nas coletas">mesmo texto em ${v.doms.length} sites</em>`:''} · em ${v.vezes} de ${v.total} ${pl(v.total,'coleta')}${v.deDom>=2&&v.deDom<v.total?` · ${v.pct}% das ${v.deDom} coletas em que ${esc(v.dom)} apareceu`:''} · desde ${esc(fmtData(v.desde))} · ${v.agora?'<b class="vno">no ar agora</b>':`saiu depois de ${esc(fmtData(v.ate))}`}</span></li>`;
  return `<details class="vers"><summary>📊 Versões de título que mais rodaram (${L.length})</summary><p class="count">Contadas coleta a coleta, só as que citam ${esc(n)}. Título que volta em muitas coletas é o que o anunciante mantém pagando: serve de referência pro ângulo, sem copiar.</p><ol>${L.map(li).join('')}</ol></details>`;
}

// quem mais aparece na busca do produto, coleta a coleta e pais a pais (o "Leilão" do Google, visto de fora)
function leilaoH(n,hist){
  const R=leilao(hist,5);if(!R)return'';
  const li=x=>`<li><b>${esc(x.d)}</b> <span>aparece em ${x.ap} de ${R.tot} (${x.pct}%)${x.topo==null?'':x.topo?` · em 1º lugar em ${x.topo} delas`:' · nunca em 1º'}</span></li>`;
  const lt=leilaoLeitura(R);
  return `<details class="vers leil"><summary>📶 Quem mais aparece nessa busca (${R.tot} ${pl(R.tot,'olhada')})</summary><p class="count">Cada olhada é uma coleta num país, nas buscas "${esc(n)} review" e "${esc(n)} buy". Conta em quantas cada site apareceu${R.temPos?' e em quantas ficou em 1º':''}. É a leitura de fora do que o Google mostra no Leilão da tua conta: aproximação pelas coletas, não o número do Google.</p>${lt?`<p class="count"><b>${esc(lt)}</b></p>`:''}<ol>${R.L.map(li).join('')}</ol></details>`;
}

// outros produtos dos mesmos anunciantes (descoberta: o que os sites que rodam esse produto também rodam)
function tambemH(n){
  const T=tambemAnuncia(n,5);if(!T.length)return'';
  const li=({n:y,doms})=>{const s=stats(S.products[y]),v=veredito(s);
    return`<li><button type="button" data-p="${esc(y)}">${anel(notaDe(y),1)}<span class="an"><b>${esc(y)}</b><small>${doms.length} ${pl(doms.length,'anunciante')} em comum: ${esc(doms.slice(0,2).join(', '))}${doms.length>2?'…':''}</small></span><span class="stk ${v[0]}">${esc(v[1])}</span></button></li>`};
  return`<div class="alt tamb"><div class="ah"><b>Quem anuncia esse também anuncia</b><small>outros produtos dos mesmos sites, na última coleta</small></div><ol>${T.map(li).join('')}</ol></div>`;
}

// resumo do tempo no ar dos anunciantes que falam do produto: firmes (2+ semanas), novos e os que voltaram.
// sem: so no celular vistos pela primeira vez na primeira contagem com celular (tempo no ar desconhecido)
function resumoVida(vs,sem=0){
  const f=vs.filter(firme).length,nv=vs.filter(v=>v&&v.seg===1&&!v.voltou).length,vt=vs.filter(v=>v&&v.voltou).length,tot=vs.length;
  const p=[];
  if(f)p.push(`🕐 <b>${f} de ${tot}</b> no ar há 2 semanas ou mais: quem paga clique tanto tempo no mesmo produto costuma ter a conta fechando`);
  if(nv)p.push(`🆕 <b>${nv}</b> ${pl(nv,'entrou','entraram')} nesta coleta`);
  if(vt)p.push(`↩ <b>${vt}</b> ${pl(vt,'voltou','voltaram')} depois de sumir`);
  if(sem)p.push(`📱 <b>${sem}</b> só no celular, ${pl(sem,'visto','vistos')} agora que o ZenSpy olha o celular (sem data de entrada)`);
  if(!p.length)p.push(`🕐 Todos já estavam na coleta anterior`);
  return`<p class="vres">${p.join('. ')}. <small>Ordem: há mais tempo no ar primeiro.</small></p>`;
}

export async function extras(n,s){
  $('dKit').innerHTML='<div class="kbox"><p>Carregando…</p></div>';$('dAds').innerHTML='';if($('dPiloto'))$('dPiloto').innerHTML='';
  let X,C=[];try{[X,C]=await Promise.all([dadosExtra(n),coletasDe(n),carregarConc()])}catch(e){console.error(e);X={pal:[],ads:[],hist:[]}}
  if(S.aberto!==n)return;
  renderKit(n,s,X);renderPiloto(n);renderAds(n,X,C);
}

// monitor do produtor (js/produtor.js): parágrafo logo depois do "desde que você favoritou", criado aqui
export function renderProd(n){
  const fd=$('dFavD');if(!fd)return;
  let p=$('dProd');if(!p){p=document.createElement('p');p.id='dProd';p.className='dmud dprod';fd.after(p)}
  const h=textoProd(n);p.hidden=!h;p.innerHTML=h;
}
