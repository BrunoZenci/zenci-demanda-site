// Casos reais dos assinantes (prova de resultado). Quem marcou "Vendi, e agora?" na mesa de testes pode contar
// o resultado: país, dias, gasto, vendas, comissão, um relato curto e até 3 prints. Nada aparece sem o dono
// conferir. Cada caso escolhe como aparece: só no número, sem nome ou com apelido (tabela casos, v22 do robô).
// Sem a tabela (v22 ainda não rodou), tudo aqui some sem travar nada.
// Na demonstração os casos são exemplos fictícios e o formulário não envia.
import {S,ALVOS,EUROPA} from './state.js';
import {$,esc,fmt,fmtData,cname,toast} from './util.js';

const AVISO='Resultado de um assinante, conferido pela equipe do ZenSpy. Não é garantia de resultado: depende de lance, página, país e momento.';
const usd0=v=>'US$ '+fmt(v);
let pub=[],meus=[],dono=false,fila=[],temTabela=false;

const idDe=n=>S.meta&&S.meta[n]?S.meta[n].id:null;
const vendeu=n=>!!(S.testes&&S.testes[n]&&S.testes[n].vendeu);

/* ---------- linha de um caso ---------- */
function numeros(c){
  const p=[`${esc(cname(c.pais))}`];
  if(c.dias)p.push(`${fmt(c.dias)} ${c.dias===1?'dia':'dias'}`);
  if(c.gasto!=null)p.push(`${usd0(c.gasto)} de gasto`);
  const v=[`<b>${fmt(c.vendas)} ${c.vendas===1?'venda':'vendas'}</b>`];
  if(c.comissao!=null)v.push(`${usd0(c.comissao)} de comissão`);
  const lucro=c.comissao!=null&&c.gasto!=null?c.comissao-c.gasto:null;
  return`${p.join(' · ')} → ${v.join(', ')}${lucro!=null?` <span class="${lucro>=0?'cpos':'cneg'}">(${lucro>=0?'lucro':'prejuízo'} de ${usd0(Math.abs(lucro))})</span>`:''}`;
}
function cartao(c,comProduto){
  const quem=c.quem?esc(c.quem):'assinante (sem nome)';
  const prod=comProduto?(c.produto?`<b class="cprod">${esc(c.produto)}</b>`:`<b class="cprod">${esc(c.categoria||'Produto nutra')}</b>`):'';
  return`<div class="caso">${prod}<p class="cnum">${numeros(c)}</p>${c.relato?`<p class="crel">“${esc(c.relato)}”</p>`:''}<small>${quem}${c.em?` · conferido em ${fmtData(c.em)}`:''}${c.exemplo?' · <i>exemplo da demonstração, não é caso real</i>':''}</small></div>`;
}

/* ---------- no produto aberto ---------- */
function renderNoProduto(){
  const box=$('dCaso');if(!box)return;
  const n=S.aberto;if(!n||(!temTabela&&!S.demo)){box.innerHTML='';return}
  const id=idDe(n),doProd=pub.filter(c=>c.produto_id===id).slice(0,3);
  const meu=meus.find(c=>c.produto_id===id);
  let botao='';
  if(meu)botao=`<p class="cmeu">${meu.status==='aprovado'?'✅ Teu caso foi conferido e aprovado. Obrigado!':meu.status==='recusado'?`Teu caso não foi aprovado${meu.motivo?`: ${esc(meu.motivo)}`:'.'}`:'⏳ Teu caso chegou e está em conferência.'}</p>`;
  else if(vendeu(n))botao=`<button type="button" class="btn ghost ccontar" data-caso>📣 Contar meu caso</button><small class="cdica">Teu resultado ajuda outros afiliados a decidir. Você escolhe se aparece com nome, sem nome ou só no número.</small>`;
  if(!doProd.length&&!botao){box.innerHTML='';return}
  box.innerHTML=`<div class="cbox"><div class="th"><b>Casos de assinantes</b>${doProd.length?`<small>${doProd.length} ${doProd.length===1?'caso conferido':'casos conferidos'}</small>`:''}</div>
    ${doProd.map(c=>cartao(c,false)).join('')}${doProd.length?`<p class="caviso">${AVISO}</p>`:''}${botao}</div>`;
}

/* ---------- formulário ---------- */
function paisesDe(n){
  const c=S.products[n]&&S.products[n].c?Object.keys(S.products[n].c):[];
  const ok=[...ALVOS,...EUROPA].filter(cc=>c.includes(cc));
  return ok.length?ok:ALVOS;
}
export function abrirCaso(n){
  const d=$('casoD');if(!d||!n)return;
  const t=S.testes[n]||{};
  d.dataset.n=n;
  $('casoProd').textContent=n;
  $('casoPais').innerHTML=paisesDe(n).map(cc=>`<option value="${cc}">${esc(cname(cc))}</option>`).join('');
  const ini=t.ini?Math.max(1,Math.round((Date.now()-Date.parse(t.ini+'T12:00:00'))/864e5)):'';
  $('casoForm').reset();$('casoDias').value=ini||'';$('casoMsg').textContent='';
  $('casoDemo').hidden=!S.demo;
  d.showModal();
}
const num=(id,inteiro)=>{const v=$(id).value.trim().replace(',','.');if(v==='')return null;const x=inteiro?parseInt(v,10):Number(v);return Number.isFinite(x)?x:NaN};
async function enviar(e){
  e.preventDefault();
  const d=$('casoD'),n=d.dataset.n,msg=$('casoMsg');
  const c={produto_id:idDe(n),pais:$('casoPais').value,dias:num('casoDias',1),gasto:num('casoGasto'),vendas:num('casoVendas',1),comissao:num('casoCom'),
    relato:$('casoRel').value.trim().slice(0,400)||null,permissao:(d.querySelector('input[name=casoPerm]:checked')||{}).value||'anonimo',
    apelido:$('casoApelido').value.trim().slice(0,40)||null,confirmou:$('casoOk').checked};
  if(!c.vendas||c.vendas<1||[c.dias,c.gasto,c.comissao].some(Number.isNaN))return msg.textContent='Confere os números: vendas é obrigatório e os campos aceitam só número.';
  if(!c.confirmou)return msg.textContent='Marca a confirmação de que os números são teus e reais.';
  if(c.permissao==='nome'&&!c.apelido)return msg.textContent='Pra aparecer com nome, escreve como quer ser chamado.';
  const arqs=[...$('casoPrints').files].slice(0,3);
  if(arqs.some(f=>f.size>5242880||!/^image\/(png|jpeg|webp)$/.test(f.type)))return msg.textContent='Os prints precisam ser PNG, JPG ou WEBP de até 5 MB.';
  if(!S.demo&&!arqs.length)return msg.textContent='Manda pelo menos 1 print das vendas: é com ele que a gente confere o caso.';
  if(S.demo){d.close();toast('Na demonstração o caso não é enviado. Na tua conta, ele vai pra conferência e só aparece depois de aprovado.');return}
  msg.textContent='Enviando...';$('casoEnviar').disabled=true;
  try{
    const{data:u}=await S.sb.auth.getUser();const uid=u&&u.user&&u.user.id;
    c.prints=[];
    for(const[i,f]of arqs.entries()){
      const caminho=`${uid}/${Date.now()}-${i}.${f.type.split('/')[1].replace('jpeg','jpg')}`;
      const{error}=await S.sb.storage.from('casos').upload(caminho,f,{contentType:f.type,upsert:false});
      if(error)throw error;c.prints.push(caminho);
    }
    const{error}=await S.sb.from('casos').insert(c);
    if(error)throw error;
    d.close();toast('Recebido! Teu caso vai pra conferência e aparece depois de aprovado.');
    await carregarCasos();
  }catch(err){console.error(err);msg.textContent='Não deu pra enviar agora. Confere se marcou "Vendi, e agora?" nesse produto e tenta de novo.'}
  finally{$('casoEnviar').disabled=false}
}

/* ---------- conferência do dono ---------- */
async function abrirFila(){
  const d=$('revD'),box=$('revLista');if(!d)return;
  box.innerHTML='<p class="crel">Carregando...</p>';d.showModal();
  const{data,error}=await S.sb.from('casos').select('*').eq('status','pendente').order('em',{ascending:true});
  if(error){box.innerHTML='<p class="crel">Não deu pra carregar os casos.</p>';return}
  fila=data||[];
  const nomes=new Map(Object.entries(S.meta).map(([nm,m])=>[m.id,nm]));
  const caminhos=fila.flatMap(c=>c.prints||[]);
  const urls=new Map();
  if(caminhos.length){const{data:s}=await S.sb.storage.from('casos').createSignedUrls(caminhos,3600);(s||[]).forEach(x=>{if(x.signedUrl)urls.set(x.path,x.signedUrl)})}
  box.innerHTML=fila.length?fila.map(c=>`<div class="caso crev" data-id="${c.id}"><b class="cprod">${esc(nomes.get(c.produto_id)||'Produto '+c.produto_id)}</b>
    <p class="cnum">${numeros(c)}</p>${c.relato?`<p class="crel">“${esc(c.relato)}”</p>`:''}
    <small>${esc(c.email)} · ${c.permissao==='nome'?`com o nome “${esc(c.apelido||'')}”`:c.permissao==='anonimo'?'sem nome':'só no número'} · enviado em ${fmtData(String(c.em).slice(0,10))}</small>
    <p class="cprints">${(c.prints||[]).map((p,i)=>urls.get(p)?`<a href="${esc(urls.get(p))}" target="_blank" rel="noopener">print ${i+1}</a>`:'').join(' ')||'sem print'}</p>
    <div class="crevb"><button type="button" class="btn cob" data-ok>Aprovar</button><button type="button" class="btn ghost" data-nao>Recusar</button></div></div>`).join(''):'<p class="crel">Nenhum caso esperando conferência.</p>';
}
async function conferir(id,status){
  let motivo=null;
  if(status==='recusado'){motivo=prompt('Motivo (o assinante vê):','Faltou print que mostre as vendas.');if(motivo===null)return;motivo=motivo.slice(0,200)}
  const{error}=await S.sb.from('casos').update({status,motivo,conferido_em:new Date().toISOString()}).eq('id',id);
  if(error){toast('Não deu pra salvar a conferência.');return}
  toast(status==='aprovado'?'Caso aprovado.':'Caso recusado.');await carregarCasos();abrirFila();
}

/* ---------- carga ---------- */
function exemplos(){
  const nomes=Object.keys(S.products||{}).slice(0,2);
  return nomes.map((n,i)=>({produto_id:idDe(n),produto:n,pais:i?'GB':'US',dias:i?9:21,gasto:i?140:620,vendas:i?3:14,comissao:i?390:2180,
    relato:i?'Rodei só exata com a palavra do produto e marca. As 3 vendas vieram no fim de semana.':'Comecei com lance baixo e subi depois da primeira venda. A presell de review segurou o CPC.',
    quem:i?null:'Ana (exemplo)',em:null,exemplo:true}));
}
export async function carregarCasos(){
  if(S.demo){temTabela=true;pub=exemplos();meus=[];renderNoProduto();return}
  if(!S.sb)return;
  try{
    const[r1,r2]=await Promise.all([S.sb.rpc('casos_publicos'),S.sb.from('casos').select('id,produto_id,status,motivo,email').eq('email',String(S.email||'').toLowerCase())]);
    if(r1.error&&r2.error){temTabela=false;renderNoProduto();return}   // v22 ainda nao rodou
    temTabela=true;pub=r1.data||[];meus=r2.data||[];
    if(!dono){const{data}=await S.sb.rpc('e_dono_gastos');dono=data===true}
    if(dono){
      const{count}=await S.sb.from('casos').select('id',{count:'exact',head:true}).eq('status','pendente');
      const b=$('casosBtn');if(b){b.hidden=false;b.textContent=`Casos${count?` (${count})`:''}`}
    }
  }catch(e){temTabela=false}
  renderNoProduto();
}

/* ---------- tela de entrada (sem login): só aparece com caso aprovado ---------- */
export async function casosVitrine(){
  const sec=$('casosL');if(!sec||!S.sb)return;
  try{
    const[{data:ct,error:e1},{data:lista,error:e2}]=await Promise.all([S.sb.rpc('casos_contagem'),S.sb.rpc('casos_publicos')]);
    if(e1||e2)return;
    const tot=(ct&&ct[0])||{casos:0,vendas:0},vis=(lista||[]).slice(0,3);
    if(!vis.length)return;
    $('casosLNum').textContent=`${fmt(tot.casos)} ${tot.casos===1?'caso conferido':'casos conferidos'} · ${fmt(tot.vendas)} vendas contadas pelos assinantes`;
    $('casosLLista').innerHTML=vis.map(c=>cartao(c,true)).join('');
    sec.hidden=false;
  }catch(e){}
}

export function ligarCasos(){
  const box=$('dTeste');
  // a mesa de testes redesenha a caixa dela ao abrir o produto e ao marcar "Vendi, e agora?": a de casos vai junto
  if(box)new MutationObserver(renderNoProduto).observe(box,{childList:true});
  const c=$('dCaso');if(c)c.addEventListener('click',e=>{if(e.target.closest('[data-caso]')&&S.aberto)abrirCaso(S.aberto)});
  const f=$('casoForm');if(f)f.addEventListener('submit',enviar);
  document.querySelectorAll('[data-casox]').forEach(b=>b.addEventListener('click',()=>b.closest('dialog').close()));
  const perm=()=>{const v=(document.querySelector('input[name=casoPerm]:checked')||{}).value;$('casoApelidoL').hidden=v!=='nome'};
  document.querySelectorAll('input[name=casoPerm]').forEach(r=>r.addEventListener('change',perm));
  const b=$('casosBtn');if(b)b.addEventListener('click',abrirFila);
  const l=$('revLista');if(l)l.addEventListener('click',e=>{
    const it=e.target.closest('[data-id]');if(!it)return;
    if(e.target.closest('[data-ok]'))conferir(+it.dataset.id,'aprovado');
    else if(e.target.closest('[data-nao]'))conferir(+it.dataset.id,'recusado');
  });
}
