// "Antes de subir": a lista do que conferir antes de ligar a campanha, juntando o que o ZenSpy já sabe do produto
// (regra de marca, troca de checkout ou preço do produtor, regras da rede) com os passos que só o assinante faz.
// O que ele marca fica só neste navegador (zs_antes), por produto.
import {esc,fmtData,load,save} from './util.js';

const CHAVE='zs_antes';
const ylista=a=>a.length<2?a.join(''):`${a.slice(0,-1).join(', ')} e ${a[a.length-1]}`;

// ctx: {marca:{st,txt}, ck:{em,para}, prc:{em}, regras:texto}
export function itensAntes(n,ctx={}){
  const it=[],add=(k,txt,av)=>it.push({k,txt,av:av||''});
  const mc=ctx.marca||{};
  if(mc.st==='proibido')add('marca','Anuncia pelas palavras do nicho, não pelo nome do produto.',mc.txt||'A rede ou o produtor não deixa anunciar no nome.');
  else if(mc.st==='permitido')add('marca','Guarda o print da página do produtor que deixa anunciar no nome.');
  else add('marca','Confirma na página de afiliados do produtor, ou com o gerente da rede, se pode anunciar no nome do produto.');
  if(ctx.regras)add('regras','Lê as regras de anúncio que a rede publica pra essa oferta.','A rede tem regras pra essa oferta.');
  const ck=ctx.ck&&Array.isArray(ctx.ck.para)&&ctx.ck.para.length?ctx.ck:null;
  add('link','Abre o teu link de afiliado e vai até o checkout: tem que cair na página do produtor e no checkout de hoje.',
    ck?`O produtor trocou o checkout pra ${ylista(ck.para)}${ck.em?` em ${fmtData(ck.em)}`:''}.`:'');
  add('preco','Se o anúncio ou a página cita preço ou pacote, confere com o checkout de hoje.',
    ctx.prc&&ctx.prc.em?`O produtor mexeu no preço em ${fmtData(ctx.prc.em)}.`:'');
  add('pagina','A tua página tem política de privacidade, termos, contato, aviso de afiliado e, se for suplemento, o aviso da FDA. A página do kit já sai com eles.');
  add('textos','Títulos, descrições e página sem promessa de cura, resultado garantido ou "site oficial". O radar e o checador aqui em cima conferem.');
  add('campanha','Campanha de Pesquisa, um país por campanha com o local "Presença", idioma igual ao do anúncio e da página, sem Parceiros de pesquisa, sem Display, com o AI Max desligado, os recursos criados automaticamente desligados na campanha e na conta e as recomendações aplicadas automaticamente desligadas (Recomendações → Configurações de aplicação automática).');
  add('conversao','Ação de conversão "Venda afiliado" criada (Compra, contagem Todas, janela de 90 dias, ação principal), Marcação automática ligada e o script da ponte na página, testado no passo 2 do Piloto (o botão de compra tem que levar o código de teste), pra venda contar palavra por palavra.');
  add('regua','Orçamento do dia e a régua de pausa anotados: quanto gastar sem venda antes de revisar e de pausar.');
  return it;
}

const marcados=n=>{const a=(load(CHAVE,{})||{})[n];return new Set(Array.isArray(a)?a:[])};

export function caixaAntes(n,ctx){
  const it=itensAntes(n,ctx),ok=marcados(n),feitos=it.filter(x=>ok.has(x.k)).length;
  const li=x=>`<li class="${x.av?'av':''}"><label><input type="checkbox" data-antes="${esc(x.k)}"${ok.has(x.k)?' checked':''}> <span>${esc(x.txt)}</span></label>${x.av?`<small>⚠ ${esc(x.av)}</small>`:''}</li>`;
  return`<div class="kbox antes" id="kAntes"><h4>✅ Antes de subir a campanha <span class="kant" id="kAntesN">${feitos} de ${it.length}</span></h4>
    <p>Confere um por um antes de ativar. O que tem ⚠ é o que o ZenSpy viu nesse produto. O que você marca fica salvo só neste navegador.</p>
    <ul class="antes">${it.map(li).join('')}</ul>
    <p class="kcsv"><button type="button" class="kbtn" id="kAntesL">desmarcar tudo</button></p></div>`;
}

export function ligarAntes(n){
  const box=document.getElementById('kAntes');if(!box)return;
  const total=box.querySelectorAll('[data-antes]').length;
  const gravar=()=>{
    const S=load(CHAVE,{})||{},on=[...box.querySelectorAll('[data-antes]:checked')].map(e=>e.dataset.antes);
    if(on.length)S[n]=on;else delete S[n];save(CHAVE,S);
    const c=document.getElementById('kAntesN');if(c)c.textContent=`${on.length} de ${total}`;
  };
  box.querySelectorAll('[data-antes]').forEach(e=>e.addEventListener('change',gravar));
  const l=document.getElementById('kAntesL');
  if(l)l.onclick=()=>{box.querySelectorAll('[data-antes]').forEach(e=>{e.checked=false});gravar()};
}
