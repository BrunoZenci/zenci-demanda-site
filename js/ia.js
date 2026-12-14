// Acesso por IA: o assinante cria uma chave e cola o endereco no Claude ou no ChatGPT (conector MCP).
// O servidor e a funcao zenspy-ia do Supabase (supabase/functions/zenspy-ia); as chaves ficam em chaves_ia
// (supabase/ia.sql). So aparece com window.ZENCI_CONFIG.ia = true, depois que o banco e a funcao existirem.
import {S} from './state.js';
import {$,esc,toast} from './util.js';

const CFG=window.ZENCI_CONFIG||{};
export const iaLigada=()=>CFG.ia===true&&!!S.sb&&!S.demo;
const endereco=k=>`${String(CFG.url||'').replace(/\/+$/,'')}/functions/v1/zenspy-ia/${k}`;
const quando=d=>d?new Date(d).toLocaleDateString('pt-BR',{day:'2-digit',month:'short'}):'nunca';

async function listar(){
  const box=$('iaLista');if(!box)return;
  box.innerHTML='<p class="crel">Carregando...</p>';
  const{data,error}=await S.sb.from('chaves_ia').select('id,fim,criado_em,usado_em').order('criado_em');
  if(error){box.innerHTML='<p class="crel">Não deu pra ler tuas chaves agora. Tenta de novo daqui a pouco.</p>';return}
  box.innerHTML=(data||[]).length?`<ul class="ialist">${data.map(k=>`<li data-id="${+k.id}"><span>Chave terminada em <b>${esc(k.fim)}</b><small>criada em ${quando(k.criado_em)} · último uso: ${quando(k.usado_em)}</small></span><button type="button" class="kbtn" data-iadel>apagar</button></li>`).join('')}</ul>`
    :'<p class="crel">Nenhuma chave ainda.</p>';
  $('iaNova').disabled=(data||[]).length>=3;
}

async function criar(){
  const b=$('iaNova');b.disabled=true;
  const{data,error}=await S.sb.rpc('criar_chave_ia');
  if(error||!data){toast(/limite/i.test(error&&error.message||'')?'Já tem 3 chaves: apaga uma antes de criar outra.':'Não deu pra criar a chave agora.');b.disabled=false;return}
  const url=endereco(data);
  $('iaNovaBox').hidden=false;
  $('iaUrl').value=url;$('iaCopiar').dataset.cp=url;
  await listar();
}

async function apagar(id){
  if(!confirm('Apagar essa chave? O app que usa ela para de ver o ZenSpy na hora.'))return;
  const{error}=await S.sb.from('chaves_ia').delete().eq('id',id);
  if(error){toast('Não deu pra apagar agora.');return}
  $('iaNovaBox').hidden=true;$('iaUrl').value='';
  toast('Chave apagada.');listar();
}

export function abrirIA(){
  const d=$('iaD');if(!d)return;
  $('iaNovaBox').hidden=true;$('iaUrl').value='';
  if(!d.open)d.showModal();
  listar();
}

export function ligarIA(){
  const b=$('iaBtn');if(!b)return;
  b.addEventListener('click',abrirIA);
  $('iaNova').addEventListener('click',criar);
  $('iaLista').addEventListener('click',e=>{const li=e.target.closest('[data-id]');if(li&&e.target.closest('[data-iadel]'))apagar(+li.dataset.id)});
  document.querySelectorAll('[data-iax]').forEach(x=>x.addEventListener('click',()=>x.closest('dialog').close()));
}
// depois do login (fica escondido na demonstracao e enquanto a config nao liga)
export function mostrarIA(){const b=$('iaBtn');if(b)b.hidden=!iaLigada()}
