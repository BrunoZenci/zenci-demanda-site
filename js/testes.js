// Mesa de testes: o status de cada produto na tua operação (quero testar, testando, escalando, pausei,
// descartei), há quantos dias está rodando e uma anotação curta. Fica guardado só neste navegador.
import {S} from './state.js';
import {$,esc,fmtData,load,save} from './util.js';

export const ST=[['quero','🎯','Quero testar'],['testando','🧪','Testando'],['escalando','🚀','Escalando'],['pausado','⏸','Pausei'],['descartado','✖','Descartei']];
const K='zs_testes';
S.testes=S.testes||load(K,{});
if(!S.testes||typeof S.testes!=='object'||Array.isArray(S.testes))S.testes={};
let aoMudar=()=>{},abrirNota=null;

const hoje=()=>{const d=new Date();return`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const dias=d=>{const t=Date.parse(d+'T12:00:00');return Number.isFinite(t)?Math.max(0,Math.round((Date.parse(hoje()+'T12:00:00')-t)/864e5)):null};
const info=k=>ST.find(x=>x[0]===k);
export const temTeste=n=>!!(S.testes[n]&&S.testes[n].st);
export const nTestes=()=>Object.keys(S.testes).filter(n=>S.testes[n].st&&S.products[n]).length;

// etiqueta do card: [texto, classe]
export function chipTeste(n){
  const t=S.testes[n];if(!t||!t.st)return null;const i=info(t.st);if(!i)return null;
  const d=(t.st==='testando'||t.st==='escalando')&&t.ini?dias(t.ini):null;
  return[`${i[1]} ${i[2].toLowerCase()}${d!=null?(d===0?' desde hoje':` há ${d} ${d===1?'dia':'dias'}`):''}`,t.st];
}

function guardar(){save(K,S.testes)}
function marcar(n,st){
  const t=S.testes[n]||{};
  if(t.st===st){delete t.st;delete t.ini}   // tocar no mesmo status desmarca
  else{
    if(st==='testando'&&!(t.st==='escalando'||t.st==='pausado'))t.ini=hoje();   // teste novo: conta do zero
    if(st==='escalando'&&!t.ini)t.ini=hoje();
    t.st=st;t.em=hoje();
  }
  if(!t.st&&!t.nota)delete S.testes[n];else S.testes[n]=t;
  guardar();renderTeste(n);aoMudar();
}

export function renderTeste(n){
  const box=$('dTeste');if(!box)return;
  const t=S.testes[n]||{};
  const d=t.ini&&(t.st==='testando'||t.st==='escalando')?dias(t.ini):null;
  const quando=d==null?(t.em?` desde ${fmtData(t.em)}`:''):d===0?' desde hoje':` há ${d} ${d===1?'dia':'dias'} (desde ${fmtData(t.ini)})`;
  const linha=t.st?`${info(t.st)[1]} ${info(t.st)[2]}${quando}`:'Marca em que pé está esse produto na tua operação.';
  // sem status nem anotacao: so a linha de botoes (a anotacao abre no "+ anotar")
  const cheio=!!(t.st||t.nota||abrirNota===n);
  box.innerHTML=`<div class="teste${cheio?'':' tcurto'}"><div class="th"><b>Meu teste</b><small>fica salvo só neste navegador</small></div>
    <div class="tst" role="group" aria-label="Status do teste">${ST.map(([k,e,r])=>`<button type="button" data-st="${k}" class="${k}" aria-pressed="${t.st===k}">${e} ${r}</button>`).join('')}${cheio?'':'<button type="button" class="tadd" data-tnota>+ anotar</button>'}</div>
    ${cheio?`<p class="tdias">${esc(linha)}</p>
    <label class="tnota"><span>Anotações</span><textarea id="tNota" maxlength="600" rows="2" placeholder="Lance, página, país, o que funcionou...">${esc(t.nota||'')}</textarea></label>`:''}</div>`;
}

export function ligarTestes(mudou){
  aoMudar=mudou||aoMudar;
  const box=$('dTeste');if(!box)return;
  box.addEventListener('click',e=>{
    if(e.target.closest('[data-tnota]')&&S.aberto){abrirNota=S.aberto;renderTeste(S.aberto);const t=$('tNota');if(t)t.focus();return}
    const b=e.target.closest('[data-st]');if(b&&S.aberto)marcar(S.aberto,b.dataset.st)});
  let h=null;
  box.addEventListener('input',e=>{
    if(e.target.id!=='tNota'||!S.aberto)return;
    const n=S.aberto,v=e.target.value.slice(0,600);
    clearTimeout(h);h=setTimeout(()=>{const t=S.testes[n]||{};t.nota=v;if(!t.st&&!t.nota)delete S.testes[n];else S.testes[n]=t;guardar()},300);
  });
}
