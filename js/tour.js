// Tour guiado do afiliado novo: poucas paradas, só no caminho principal
// (o que anunciar agora → montar a página e a campanha → voltar no Piloto com o relatório → onde pedir ajuda).
// Abre sozinho na primeira visita, no lugar do guia "Como ler" (que continua no botão), e o botão 🧭 Tour mostra de novo.
// Destaca cada parte da tela com um recorte e um cartão; nada sai do navegador, guarda só que já viu (zs_tour).
import {S} from './state.js';
import {$,esc,load,save} from './util.js';

const K='zs_tour';
const vis=el=>el&&!el.hidden&&el.offsetParent!==null&&el.getBoundingClientRect().height>0?el:null;
const qs=s=>vis(document.querySelector(s));

// cada parada: o alvo (o primeiro que estiver na tela) e o texto; sem alvo, o cartão fica no meio
export const PARADAS=[
  {k:'agora',alvos:['#agora','#fraseBtn'],t:'Comece por aqui',
   d:'O ZenSpy escolhe de 1 a 3 produtos com mais chance de vender no país e mostra o porquê. Não precisa garimpar a lista inteira.',
   dSem:'Quando não há produto com folga, escreva o que quer vender e o ZenSpy monta a campanha pra você.'},
  {k:'montar',alvos:['#agora [data-agmonta]','#fraseBtn'],t:'Monte a página e a campanha',
   d:'Um clique monta a página de review e a campanha pro Google Ads Editor. Você sobe a página, importa a campanha e liga.'},
  {k:'piloto',alvos:['#agora .agver'],t:'Depois de rodar, volte no Piloto',
   d:'Com alguns dias de campanha, abra o produto e vá no 🧭 Piloto do teste. Suba o relatório de palavras do Google Ads e o ZenSpy diz, palavra por palavra, o que escalar, manter e pausar.',
   acao:'Ver o Piloto'},
  {k:'ajuda',alvos:['#tourBtn','#guiaBtn'],t:'Pronto, esse é o caminho',
   d:'Travou? O 🛟 Socorro ajuda com conta suspensa e anúncio reprovado, e o Como ler explica cada número. Pra ver este tour de novo, toque em 🧭 Tour.'},
];

let ctx={},i=0,lista=[],box=null,furo=null,cartao=null,antes=null;
const reduz=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;

// monta a lista com os alvos que existem agora; a mesma tela não aparece duas vezes seguidas
export function paradasDaTela(){
  const out=[];let ult=null;
  for(const p of PARADAS){
    let el=null,sel='';
    for(const s of p.alvos){const e=qs(s);if(e){el=e;sel=s;break}}
    if(el&&el===ult)continue;
    if(!el&&p.k!=='piloto'&&p.k!=='ajuda')continue;
    const sem=p.k==='agora'&&sel==='#fraseBtn';
    let d=sem&&p.dSem?p.dSem:p.d;
    if(p.k==='ajuda'&&qs('#maisBtn'))d=d.replace('e o Como ler explica','e o Como ler, no ☰ Mais, explica');
    out.push({...p,el,d,acao:el?p.acao:''});
    if(el)ult=el;
  }
  return out;
}
export const tourVisto=()=>!!load(K,0);

// c: {abrir(nome), noDossie(id)}
export function ligarTour(c){
  ctx=c||{};
  const b=$('tourBtn');if(b&&!b.dataset.lig){b.dataset.lig='1';b.addEventListener('click',()=>abrirTour())}
}
// primeira visita: só se nada estiver aberto por cima (dossiê ou janela)
export function tourPrimeiraVez(){
  if(tourVisto()||S.aberto||document.querySelector('dialog[open]'))return false;
  return abrirTour({auto:true});
}

export function abrirTour(o={}){
  if(box)fechar(false);
  lista=paradasDaTela();
  if(!lista.length)return false;
  antes=document.activeElement;i=0;css();
  box=document.createElement('div');box.className='tourx';box.id='tour';
  box.innerHTML=`<div class="tourfuro" aria-hidden="true"></div><div class="tourcard" role="dialog" aria-labelledby="tourT" aria-describedby="tourD"></div>`;
  document.body.appendChild(box);
  furo=box.querySelector('.tourfuro');cartao=box.querySelector('.tourcard');
  cartao.addEventListener('click',clique);
  box.addEventListener('keydown',tecla);
  addEventListener('resize',posicionar,{passive:true});addEventListener('scroll',posicionar,{passive:true});
  if(o.auto)save(K,1);
  mostrar();
  return true;
}

function mostrar(){
  const p=lista[i];if(!p)return fechar(true);
  const n=lista.length,ult=i===n-1;
  cartao.innerHTML=`<p class="tourp">${i+1} de ${n}</p><h3 id="tourT">${esc(p.t)}</h3><p id="tourD">${esc(p.d)}</p>
   <div class="tourbt">${ult?'':'<button type="button" class="tourpula" data-tour="pular">Pular</button>'}${i?'<button type="button" class="tourvolta" data-tour="voltar">Voltar</button>':''}${p.acao?`<button type="button" class="touracao" data-tour="acao">${esc(p.acao)}</button>`:''}<button type="button" class="tourok" data-tour="${ult?'fim':'prox'}">${ult?'Entendi':'Próximo'}</button></div>`;
  if(p.el){
    const alto=p.el.getBoundingClientRect().height>innerHeight*.6;
    p.el.scrollIntoView({block:alto?'start':'center',behavior:reduz()?'auto':'smooth'});
  }
  posicionar();setTimeout(posicionar,380);
  const ok=cartao.querySelector('.tourok');if(ok)ok.focus({preventScroll:true});
}

function posicionar(){
  if(!box)return;
  const p=lista[i];if(!p)return;
  const W=innerWidth,H=innerHeight,cw=Math.min(360,W-24);
  cartao.style.width=cw+'px';
  const ch=cartao.offsetHeight||180;
  if(!p.el||!p.el.isConnected||!vis(p.el)){
    furo.style.cssText='left:50%;top:50%;width:0;height:0';
    cartao.style.left=Math.round((W-cw)/2)+'px';cartao.style.top=Math.max(12,Math.round((H-ch)/2))+'px';return;
  }
  const r=p.el.getBoundingClientRect(),pad=6;
  const t=Math.max(4,r.top-pad),b=Math.min(H-4,r.bottom+pad),l=Math.max(4,r.left-pad),rr=Math.min(W-4,r.right+pad);
  furo.style.cssText=`left:${l}px;top:${t}px;width:${Math.max(0,rr-l)}px;height:${Math.max(0,b-t)}px`;
  let top;
  if(H-b>=ch+20)top=b+12;else if(t>=ch+20)top=t-ch-12;else top=H-ch-12;
  const left=Math.min(W-cw-12,Math.max(12,r.left+r.width/2-cw/2));
  cartao.style.left=Math.round(left)+'px';cartao.style.top=Math.round(Math.max(12,top))+'px';
}

function clique(e){
  const a=e.target.closest('[data-tour]');if(!a)return;
  const v=a.dataset.tour;
  if(v==='prox'){i++;mostrar()}
  else if(v==='voltar'){i=Math.max(0,i-1);mostrar()}
  else if(v==='pular'||v==='fim')fechar(true);
  else if(v==='acao'){
    const p=lista[i],n=p.el&&p.el.dataset.p;fechar(false);save(K,1);
    if(n&&ctx.abrir){ctx.abrir(n);ctx.noDossie&&ctx.noDossie('dPiloto')}
  }
}
function tecla(e){
  if(e.key==='Escape'){e.preventDefault();fechar(true);return}
  if(e.key==='ArrowRight'&&i<lista.length-1){e.preventDefault();i++;mostrar();return}
  if(e.key==='ArrowLeft'&&i){e.preventDefault();i--;mostrar();return}
  if(e.key==='Tab'){   // o foco fica dentro do cartão
    const bs=[...cartao.querySelectorAll('button')];if(!bs.length)return;
    const f=bs[0],l=bs[bs.length-1];
    if(e.shiftKey&&document.activeElement===f){e.preventDefault();l.focus()}
    else if(!e.shiftKey&&document.activeElement===l){e.preventDefault();f.focus()}
  }
}
export function fechar(voltaFoco=true){
  if(!box)return;
  save(K,1);
  removeEventListener('resize',posicionar);removeEventListener('scroll',posicionar);
  box.remove();box=furo=cartao=null;lista=[];
  if(voltaFoco&&antes&&antes.focus&&antes.isConnected)antes.focus({preventScroll:true});
  antes=null;
}

function css(){
  if($('tourCss'))return;
  const s=document.createElement('style');s.id='tourCss';
  s.textContent='.tourx{position:fixed;inset:0;z-index:9000;pointer-events:none}'
   +'.tourfuro{position:fixed;border-radius:14px;box-shadow:0 0 0 200vmax rgba(4,8,22,.62);outline:2px solid var(--teal,#00e5c8);outline-offset:2px;transition:all .25s ease;pointer-events:none}'
   +'.tourcard{position:fixed;pointer-events:auto;background:var(--card,#12182b);color:var(--ink,#eef);border:1px solid var(--line,#334);border-radius:16px;padding:14px 16px 12px;box-shadow:0 18px 50px rgba(0,0,0,.45);transition:top .25s ease,left .25s ease}'
   +'.tourcard h3{margin:2px 0 6px;font-size:18px;line-height:1.25}.tourcard p{margin:0 0 10px;font-size:15px;line-height:1.5}.tourcard .tourp{margin:0;font-size:12px;opacity:.7;text-transform:uppercase;letter-spacing:.06em}'
   +'.tourbt{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;align-items:center}.tourbt button{font:inherit;font-size:14px;min-height:40px;padding:6px 14px;border-radius:999px;border:1px solid var(--line,#334);background:transparent;color:inherit;cursor:pointer}'
   +'.tourbt .tourpula{margin-right:auto;border-color:transparent;opacity:.75;padding-left:4px}.tourbt .tourok{background:var(--teal,#00e5c8);border-color:var(--teal,#00e5c8);color:#04121a;font-weight:700}'
   +'.tourbt button:focus-visible{outline:2px solid var(--gold,#ffc857);outline-offset:2px}'
   +'@media (prefers-reduced-motion: reduce){.tourfuro,.tourcard{transition:none}}';
  document.head.appendChild(s);
}
