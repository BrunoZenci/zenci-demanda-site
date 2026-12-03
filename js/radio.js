// Botao do Radio ZenSpy (canto de baixo, a esquerda). Comeca desligado: o navegador so libera som depois de um
// toque, e musica do nada espanta quem ta no trabalho ou no onibus. Ligou uma vez, o site lembra e volta a tocar
// no primeiro toque da proxima visita. A musica (radio-som.js) so e baixada quando a pessoa liga.
// config.js: radio:false some com o botao; radioSozinho:true toca no primeiro toque ate pra quem nunca ligou.
import {$,load,save} from './util.js';

const CFG=window.ZENCI_CONFIG||{};
const AC=window.AudioContext||window.webkitAudioContext;
let ctx=null,radio=null,carregando=null,ligado=false,est=0,estSalva='',flashT=0;

function ui(estado){
  const box=$('radio'),e=radio&&radio.estacoes[est];
  box.classList.toggle('on',estado==='on');
  $('radioBtn').setAttribute('aria-pressed',String(estado==='on'));
  $('radioBtn').setAttribute('aria-label',estado==='on'?`Desligar o rádio (tocando ${e.nome})`:'Ligar o rádio ZenSpy: synthwave dos anos 80');
  $('radioNext').hidden=estado!=='on';
  $('radioNome').textContent=estado==='on'?e.nome:'Rádio ZenSpy';
  $('radioSub').textContent=estado==='on'?e.sub:estado==='carregando'?'sintonizando…':estado==='erro'?'sem som neste navegador':'liga o som';
}
function flash(){
  const e=radio.estacoes[est],f=$('radioFlash');
  f.innerHTML='';f.append(e.nome);const sm=document.createElement('small');sm.textContent=e.sub;f.append(sm);
  f.classList.add('on');clearTimeout(flashT);flashT=setTimeout(()=>f.classList.remove('on'),2300);
}
function guardar(){save('zs_radio',{on:ligado,st:radio?radio.estacoes[est].id:est})}

function ligar(){
  try{
    // tudo isto dentro do toque: e o que libera o som no iPhone
    if(!ctx){ctx=new AC();try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch(e){}}
    ctx.resume();
    const b=ctx.createBuffer(1,1,22050),s=ctx.createBufferSource();s.buffer=b;s.connect(ctx.destination);s.start(0);
  }catch(e){ui('erro');return}
  ligado=true;ui('carregando');
  carregando=carregando||import('./radio-som.js').then(m=>radio=m.criarRadio(ctx));
  carregando.then(r=>{if(!ligado)return;
    if(estSalva){est=Math.max(0,r.estacoes.findIndex(x=>x.id===estSalva));estSalva=''}
    est%=r.estacoes.length;r.tocar(est);ui('on');flash();guardar()})
    .catch(()=>{ligado=false;carregando=null;ui('erro')});
}
function desligar(){ligado=false;if(radio)radio.parar();ui('off');guardar()}
function proxima(){
  if(!radio||!ligado)return;
  est=(est+1)%radio.estacoes.length;radio.trocar(est);ui('on');flash();guardar();
}

export function iniciarRadio(){
  const box=$('radio');
  if(!box||!AC||CFG.radio===false)return;
  const salvo=load('zs_radio',{on:false,st:''});
  // estacao guardada pelo nome (id); antes era a posicao na lista. Sem nome conhecido, comeca no lofi.
  estSalva=typeof salvo.st==='string'?salvo.st:'';
  box.hidden=false;ui('off');
  $('radioBtn').addEventListener('click',()=>ligado?desligar():ligar());
  $('radioNext').addEventListener('click',proxima);
  if(salvo.on||CFG.radioSozinho){
    // ligou da outra vez: volta a tocar no primeiro toque (o navegador nao deixa antes)
    const primeiro=ev=>{
      if(ev.target.closest&&ev.target.closest('#radio'))return;
      document.removeEventListener('click',primeiro,true);
      if(!ligado)ligar();
    };
    document.addEventListener('click',primeiro,true);
    $('radioSub').textContent='volta no 1º toque';
  }
  document.addEventListener('visibilitychange',()=>{if(radio)document.hidden?radio.pausar():radio.continuar()});
}
