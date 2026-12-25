// Método ZenSpy (pedido do Bruno, 25/12: "anuncia assim, vc vai vender uma hora ou outra. Não tem segredo").
// Um caminho só pro afiliado novo, sem escolher nada: junta as ideias 147 a 150 num passo a passo fixo
// (produto que cabe no bolso, 3 a 5 palavras de compra, a verba em 7 dias, regra de parar, próximo teste pronto)
// e um contador do que cada teste já ensinou, pra ele não desistir no primeiro.
// A chance de pelo menos uma venda em k testes = 1 - (1 - p)^k, com p a chance de um teste (a conta do bolso
// da ideia 147). É estimativa, não promessa: o texto diz isso. Só no navegador, sem banco.
import {S} from './state.js';
import {fmt,esc,emPais} from './util.js';
import {semVenda,licao,licaoTxt,DIAS_FIM} from './proxteste.js?v=1';
import {DIAS} from './bolso.js?v=4';

const diasDe=(d,ag=Date.now())=>{const t=Date.parse(String(d||'')+'T12:00:00');return Number.isFinite(t)?Math.max(0,Math.floor((ag-t)/864e5)):null};
export const FRASE='Quem segue o método e não para no primeiro teste tem mais chance de chegar à primeira venda.';

// chance de pelo menos uma venda em 1, 2 e 3 testes
export const acumulada=(p,k)=>p>0&&p<1?1-Math.pow(1-p,k):0;

// os testes do afiliado em ordem: acabados sem venda (mais antigo primeiro) e o que está rodando agora
export function historico(T=S.testes,ag=Date.now()){
  const sv=semVenda(T,ag).slice().reverse();   // semVenda vem do mais novo pro mais antigo
  const fim=new Set(sv.map(x=>x.n));
  let atual=null;
  for(const[n,t]of Object.entries(T||{})){
    if(!t||t.vendeu||t.st!=='testando'||fim.has(n))continue;
    const d=diasDe(t.ini,ag);
    if(!atual||(t.ini||'')>(atual.ini||''))atual={n,ini:t.ini||'',dias:d==null?0:d};
  }
  return{feitos:sv,atual};
}

// passo em que ele está: 1 escolher e começar, 4 rodando, 5 acabou sem venda (o próximo está pronto)
export function passoAtual(H){
  if(H.atual)return 4;
  return H.feitos.length?5:1;
}

// lic(n) -> {cliques,custo,moeda} ou null (vem da conta lida pelo Script ou do que ele digitou na caixa da 150)
export function metodoH({top=null,b=null,vb=null,T=S.testes,lic=()=>null,cpcColeta=()=>0,ag=Date.now(),aberto=true}={}){
  if(!b||!b.ativo)return'';
  const H=historico(T,ag),passo=passoAtual(H),num=H.feitos.length+1;
  const p=top&&top.bolso&&top.bolso.chance>0?top.bolso.chance:0;
  const pc=k=>Math.round(acumulada(p,k)*100);
  const prod=top?`<b>${esc(top.n)}</b>${top.cc?` ${esc(emPais(top.cc))}`:''}`:'';
  const dia=vb?`R$ ${fmt(vb.diaR)} por dia`:'';
  const on=i=>i===passo?' class="mton"':i<passo?' class="mtfeito"':'';
  const btnProd=top?`<button type="button" class="agver" data-p="${esc(top.n)}" data-goteste>🧪 Abrir e marcar Testando</button>`:'';
  const passos=[
    [1,'Produto que cabe no bolso',top?`${prod}, o primeiro card abaixo. É o de mais chance com os teus R$ ${fmt(b.reais)}.`:'Aparece quando a coleta tiver um produto que caiba nesse dinheiro.',passo===1?btnProd:''],
    [2,'Só as palavras de quem compra','3 a 5 palavras em [exata] (nome + review, price, buy). O ⚡ Montar página e campanha do card já sai só com elas.',''],
    [3,`R$ ${fmt(b.reais)} em ${DIAS} dias`,`${dia?`${dia} de orçamento. `:''}Antes de ligar: página abrindo no celular, o teu link de afiliado no botão e a conversão marcando no Google Ads.`,''],
    [4,'Regra de parar','Não mexe em nada nos 3 primeiros dias. Para quando o dinheiro acabar ou fechar 7 dias sem venda. Vendeu? Não para: toca em 💰 Vendi, e agora? no produto.',''],
    [5,'Próximo teste pronto','Acabou sem venda: marca ⏸ Pausei. O produto sai da escolha e o próximo vem aqui, com o clique que você pagou de verdade.','']];
  const lista=passos.map(([i,t,d,x])=>`<li${on(i)}><b>${i}</b><div><p class="mtt">${esc(t)}</p><p>${d}</p>${x}</div></li>`).join('');
  // contador: o que cada teste já ensinou
  const feitos=H.feitos.map((x,i)=>{
    const d=lic(x.n),L=d?licao(d,cpcColeta(x.n),b.cot):null;
    const t=L?licaoTxt(L,cpcColeta(x.n))[0]:i===H.feitos.length-1?'Põe cliques e custo na caixa abaixo pra o ZenSpy ler o que ele ensinou.':'Sem os números desse teste: ele conta como feito.';
    return`<li><b>Teste ${i+1} · ${esc(x.n)}</b> <span>${esc(t)}</span></li>`}).join('');
  const atual=H.atual?`<li class="mtagora"><b>Teste ${num} · ${esc(H.atual.n)}</b> <span>rodando há ${fmt(H.atual.dias)} ${H.atual.dias===1?'dia':'dias'}${H.atual.dias<3?': ainda não mexe em nada.':H.atual.dias>=DIAS_FIM?`: fechou ${DIAS_FIM} dias. Sem venda, para e marca ⏸ Pausei.`:': segue a régua do plano.'}</span></li>`:'';
  const cont=feitos||atual?`<div class="mtcont"><p class="mtt">${H.feitos.length?`${H.feitos.length} ${H.feitos.length===1?'teste feito':'testes feitos'}, e cada um deixou o próximo mais certeiro`:'Teu primeiro teste'}</p><ol>${feitos}${atual}</ol></div>`:'';
  const chance=p?`<p class="mtch">Cada teste como esse tem uns <b>${pc(1)}%</b> de chance de mostrar a 1ª venda. Teste atrás de teste, a conta sobe: <b>${pc(2)}%</b> em 2 e <b>${pc(3)}%</b> em 3 (R$ ${fmt(b.reais*3)} no total). É estimativa pela conta do bolso, não garantia.</p>`:'';
  const tit=passo===4&&H.atual?`teste nº ${num} rodando`:`teste nº ${num}`;
  return`<details class="mtbox"${aberto?' open':''}><summary data-mtsum><b>🧭 Método ZenSpy</b> <span>· ${esc(tit)} · sem escolher nada</span></summary>
    <p class="mtsub">Um caminho só: o ZenSpy escolhe o produto, as palavras, quanto gastar por dia e quando parar. Não vendeu? O próximo teste já vem pronto com o que o anterior ensinou.</p>
    ${chance}
    <ol class="mtpassos">${lista}</ol>
    ${cont}
    <p class="mtfrase">${esc(FRASE)}</p>
  </details>`;
}
