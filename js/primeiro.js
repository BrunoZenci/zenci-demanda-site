// Primeiro acesso guiado ("teu primeiro produto em 10 minutos"): cinco passos que se marcam sozinhos
// conforme o cliente usa o painel (país, Vale testar, abrir um produto, copiar o kit, guardar o escolhido).
// Aparece pra quem chega agora ou ainda não guardou nenhum produto; o × esconde e a busca turbinada
// ("primeiros passos") traz de volta. Fica guardado neste navegador.
import {S} from './state.js';
import {$,esc,load,save} from './util.js';
import {nTestes} from './testes.js?v=18';
import {estadoAtual} from './visoes.js?v=12';

const K='zs_primeiro';
const PASSOS=[
  {k:'pais',t:'Escolher o país',d:'Primeiro, onde tu vais anunciar: cada país tem a sua procura e os seus anunciantes.'},
  {k:'vale',t:'Ficar com os Vale testar',d:'Agora só os Vale testar: muita gente procurando e pouca gente anunciando.'},
  {k:'abrir',t:'Abrir um produto',d:'Abre um produto: o dossiê mostra o porquê do selo, país por país.'},
  {k:'kit',t:'Copiar o kit',d:'No dossiê, o kit traz as palavras-chave e os anúncios prontos pro Google Ads.'},
  {k:'guardar',t:'Guardar o escolhido',d:'Guarda o escolhido: ★ na Minha lista ou 🎯 Quero testar, na mesa de testes do dossiê.'},
];
const PAISES=[['US','EUA'],['GB','Reino Unido'],['CA','Canadá'],['AU','Austrália']];
let st=null,ctx=null,ligado=false;
const hoje=()=>{const d=new Date();return`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const gravar=()=>save(K,st);
const feito=k=>!!(st&&st.f&&st.f[k]);

// c: {aplicar(filtros), abrir(nome), noDossie(id), guardar()}
export function iniciarPrimeiro(c){
  ctx=c;
  const v=load(K,null);st=v&&typeof v==='object'?v:null;
  if(!st){
    // quem ja usa (tem produto guardado e ja viu o guia) nao ve; a busca turbinada traz de volta
    if(load('zs_guia',0)&&(S.fav.size||nTestes()))return;
    st={ini:hoje(),f:{}};gravar();
  }
  st.f=st.f||{};
  ligar();conferirPrimeiro();
}

// marca o que da pra ver na tela: pais escolhido, selo Vale testar, produto guardado
export function conferirPrimeiro(){
  if(!st||S.demo)return;
  let mudou=false;const marca=k=>{if(!st.f[k]){st.f[k]=hoje();mudou=true}};
  if($('paisf')&&$('paisf').value)marca('pais');
  if(S.filtro==='g')marca('vale');
  if(S.fav.size||nTestes())marca('guardar');
  if(mudou)gravar();
  render();
}
// passos que acontecem fora da lista: abrir um produto, copiar do kit
export function passoPrimeiro(k){
  if(!st||S.demo||feito(k))return;
  st.f[k]=hoje();gravar();render();
}
export function reabrirPrimeiro(){
  if(S.demo)return;
  st=st||{ini:hoje(),f:{}};st.f=st.f||{};delete st.x;gravar();ligar();conferirPrimeiro();
  const b=$('primeiro');if(b&&!b.hidden)b.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
}

function acao(p){
  if(p.k==='pais')return`<span class="prpa" role="group" aria-label="Escolher o país">${PAISES.map(([cc,n])=>`<button type="button" data-prpais="${cc}">${n}</button>`).join('')}</span>`;
  const rot={vale:'Mostrar só os Vale testar',abrir:'Abrir o primeiro da lista',kit:'Ir pro kit',guardar:'Mostrar onde guardar'}[p.k];
  return`<button type="button" class="pra" data-pra="${p.k}">${rot} →</button>`;
}
function render(){
  const box=$('primeiro');if(!box)return;
  if(!st||st.x||S.demo){box.hidden=true;box.innerHTML='';return}
  const n=PASSOS.filter(p=>feito(p.k)).length,prox=PASSOS.find(p=>!feito(p.k));
  box.hidden=false;
  box.innerHTML=`<div class="prh"><b>🚀 Teu primeiro produto em 10 minutos</b><span class="prn" aria-label="${n} de 5 passos feitos">${n}/5</span></div>
    <button type="button" class="novx" data-prx aria-label="Fechar os primeiros passos">×</button>
    <ol class="prp">${PASSOS.map((p,i)=>`<li class="${feito(p.k)?'ok':p===prox?'ag':''}"${p===prox?' aria-current="step"':''}><i aria-hidden="true">${feito(p.k)?'✓':i+1}</i><span class="prt">${esc(p.t)}</span>${feito(p.k)?'<span class="sr"> (feito)</span>':''}</li>`).join('')}</ol>
    ${prox?`<div class="prnx"><span>${esc(prox.d)}</span>${acao(prox)}</div>`
      :`<div class="prnx fim"><span>🎉 Pronto, teu primeiro produto tá escolhido. Quando a campanha subir, marca <b>🧪 Testando</b> nele: o ZenSpy conta os dias do teste.</span><button type="button" class="pra" data-prx>Fechar</button></div>`}`;
}
function ligar(){
  if(ligado)return;const box=$('primeiro');if(!box)return;ligado=true;
  box.addEventListener('click',e=>{
    if(e.target.closest('[data-prx]')){st.x=1;gravar();render();return}
    const pp=e.target.closest('[data-prpais]');if(pp&&ctx){ctx.aplicar({...estadoAtual(),pais:pp.dataset.prpais});return}
    const a=e.target.closest('[data-pra]');if(!a||!ctx)return;
    const primeiroDaLista=()=>(S.listaAtual&&S.listaAtual[0]||{}).n;
    const k=a.dataset.pra;
    if(k==='vale')ctx.aplicar({...estadoAtual(),selo:'g'});
    else if(k==='abrir'){const n=primeiroDaLista();if(n)ctx.abrir(n)}
    else if(k==='kit'){const n=S.aberto||load('zs_recentes',[])[0]||primeiroDaLista();if(n&&S.products[n]){if(S.aberto!==n)ctx.abrir(n);ctx.noDossie('dKit')}}
    else if(k==='guardar'){const n=S.aberto||load('zs_recentes',[])[0]||primeiroDaLista();if(n&&S.products[n]){if(S.aberto!==n)ctx.abrir(n);ctx.guardar()}}
  });
}
