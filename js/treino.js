// Treino antes de gastar: 8 dias fictícios de campanha. O afiliado decide o que faria e o Gestor corrige,
// com a mesma ordem do dia que o Piloto dá na conta de verdade (ordemDoDia + a régua do Piloto).
// Produtos e números são inventados, em dólar, com comissão de US$ 100 (meta de CPA US$ 60).
// Ninguém gasta nada: serve pra aprender a ler o relatório antes do primeiro teste.
// cenarios, categoria e resposta não mexem na tela: dá pra testar fora do navegador.
import {ordemDoDia} from './gestor.js?v=27';
import {CPA_PCT} from './plano.js?v=31';

const COM=100;
const kw=(txt,cliques,custo,vendas=0)=>({txt,cliques,custo,vendas,impr:cliques*12});
const dia=(d,custo,vendas)=>({dia:d,custo,vendas});
export const CENARIOS=[
  {p:'Vitaxa',d:2,lista:[kw('vitaxa review',12,21),kw('buy vitaxa',8,14)],lic:'Dois dias depois de ligar, nada de venda ainda.'},
  {p:'Vitaxa',d:4,lista:[kw('vitaxa review',30,55),kw('buy vitaxa',21,40)],ter:[{txt:'vitaxa login',custo:22,por:'quem já comprou'}],lic:'Olha os termos de pesquisa também.'},
  {p:'Vitaxa',d:6,lista:[kw('vitaxa reviews',96,190),kw('buy vitaxa',30,60,2)],lic:'Saíram as primeiras vendas.'},
  {p:'Vitaxa',d:7,lista:[kw('vitaxa price',60,130,1),kw('vitaxa official',20,40,1)],lic:'Cada palavra está num custo por venda diferente.'},
  {p:'Vitaxa',d:9,lista:[kw('vitaxa official',50,100,3),kw('vitaxa review',25,50,1)],lic:'O relatório ainda não está por dia.'},
  {p:'Vitaxa',d:12,lista:[kw('vitaxa official',90,170,5),kw('vitaxa review',40,80,2)],dias:[dia('2026-01-10',80,2),dia('2026-01-11',85,2),dia('2026-01-12',85,3)],lic:'Agora o relatório veio dia a dia.'},
  {p:'Nervalo',d:8,lista:[kw('nervalo review',55,110),kw('nervalo buy',45,90)],lic:'Outro produto, 8 dias rodando.'},
  {p:'Slimora',d:5,lista:[kw('slimora review',22,45),kw('slimora official',18,35)],trava:75,lic:'Você pôs uma trava de prejuízo de US$ 75 nesse produto.'}
];
export const OPCOES=[['nada','Não mexer em nada'],['palavra','Pausar uma palavra'],['negativa','Pôr uma negativa'],['lance','Mexer no lance de uma palavra'],['escalar','Subir o orçamento'],['produto','Pausar o produto']];

export function resposta(c,dec){
  const lista=[...c.lista].sort((a,b)=>b.custo-a.custo);
  const tot=lista.reduce((a,k)=>({custo:a.custo+k.custo,vendas:a.vendas+k.vendas,cliques:a.cliques+k.cliques,impr:a.impr+k.impr}),{custo:0,vendas:0,cliques:0,impr:0});
  return{O:ordemDoDia({n:c.p,lista,neg:c.ter||[],tot,com:COM,dec:k=>dec(k,COM),trava:c.trava||0,dias:c.dias||[],cc:'US'}),tot};
}
export function categoria(O){
  const t=O.t||'';
  if(/^⛔|^⏸ Esse produto/.test(t))return'produto';
  if(/^⏸ Pausa a palavra/.test(t))return'palavra';
  if(/^🚫/.test(t))return'negativa';
  if(/^⬇|^⬆/.test(t))return'lance';
  if(/^🚀/.test(t))return'escalar';
  return'nada';
}
export const novo=()=>({i:0,certo:0,r:null});
export function responder(st,k,dec){
  if(st.r||!OPCOES.some(o=>o[0]===k))return st;
  const {O}=resposta(CENARIOS[st.i],dec),c=categoria(O);
  return{...st,certo:st.certo+(c===k?1:0),r:{k,c,O}};
}
export const seguir=st=>({...st,i:st.i+1,r:null});

// html (esc, us e fmt vêm de quem chama)
export function treinoH(st,{esc,us,fmt,dec,melhor=0}){
  if(!st)return`<p>8 dias de campanha com números inventados. Você decide o que faria e o Gestor corrige, com a mesma conta da ordem do dia. Não gasta nada.${melhor?` Teu melhor até agora: ${melhor} de ${CENARIOS.length}.`:''}</p><p class="kcsv"><button type="button" class="kbtn" data-tr="start">🎓 começar o treino</button></p>`;
  if(st.i>=CENARIOS.length){const n=st.certo,T=CENARIOS.length;
    return`<p><b>Você acertou ${n} de ${T}.</b> ${n>=7?'Pronto pra ler a conta de verdade: a ordem do dia vai confirmar.':n>=5?'Quase lá. Olha de novo os dias que errou: a régua é sempre a mesma conta.':'Vale treinar de novo antes de pôr dinheiro: a régua parece simples, mas pega em quem mexe cedo.'}</p><p class="kcsv"><button type="button" class="kbtn" data-tr="start">treinar de novo</button></p>`}
  const c=CENARIOS[st.i],{tot}=resposta(c,dec);
  const tab=`<table class="pdec"><tr><th>Palavra</th><th>cliques</th><th>custo</th><th>vendas</th></tr>${c.lista.map(k=>`<tr><td>${esc(k.txt)}</td><td class="n">${fmt(k.cliques)}</td><td class="n">${us(k.custo)}</td><td class="n">${fmt(k.vendas)}</td></tr>`).join('')}</table>`;
  const ter=c.ter?`<p class="cnote">Termo de pesquisa: ${c.ter.map(t=>`"${esc(t.txt)}" gastou ${us(t.custo)} sem venda`).join('; ')}.</p>`:'';
  const ds=c.dias?`<p class="cnote">Por dia: ${c.dias.map(d=>`${esc(d.dia.slice(8))}/${esc(d.dia.slice(5,7))} ${us(d.custo)} e ${fmt(d.vendas)} ${d.vendas===1?'venda':'vendas'}`).join(' · ')}.</p>`:'';
  const bt=OPCOES.map(([k,t])=>{const cl=st.r?(k===st.r.c?' ok':k===st.r.k?' er':''):'';return`<button type="button" class="kbtn trop${cl}" data-tr="op:${k}"${st.r?' disabled':''}>${esc(t)}</button>`}).join(' ');
  const r=st.r?`<p class="trres ${st.r.k===st.r.c?'ok':'er'}"><b>${st.r.k===st.r.c?'✅ Acertou.':'❌ Não era isso.'}</b> O Gestor mandaria: <b>${esc(st.r.O.t)}</b>. ${esc(st.r.O.p)}</p><p class="kcsv"><button type="button" class="kbtn" data-tr="next">${st.i+1<CENARIOS.length?'próximo dia':'ver meu resultado'}</button></p>`:'';
  return`<p class="gtit"><small>Dia ${c.d} de ${esc(c.p)} (fictício) · ${st.i+1} de ${CENARIOS.length} · comissão ${us(COM)}, meta ${us(COM*CPA_PCT)}</small></p>
   <p>${esc(c.lic)} Total: ${us(tot.custo)} gastos, ${fmt(tot.vendas)} ${tot.vendas===1?'venda':'vendas'}.</p>${tab}${ter}${ds}
   <p><b>O que você faria hoje?</b></p><p class="kcsv trops">${bt}</p>${r}`;
}
