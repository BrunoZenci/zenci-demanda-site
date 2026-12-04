// Movimento da pagina de venda: blocos que aparecem ao rolar e numeros que sobem contando.
// Quem pede menos movimento no sistema (prefers-reduced-motion) ve tudo parado e ja no lugar.
import {fmt} from './util.js';

const calmo=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
let io=null;

// Esconde o elemento ate ele entrar na tela; depois tira as classes pra nao atrapalhar o hover.
export function revelar(els){
  if(!io)return;
  els.forEach((el,i)=>{
    if(el.classList.contains('rv'))return;
    el.classList.add('rv');el.style.setProperty('--i',i%4);
    io.observe(el);
  });
}

// "1.380" subindo de 0 ate o valor em ~1,3 s (pre = "US$ ").
export function contar(el,alvo,pre=''){
  const fim=pre+fmt(alvo);
  if(calmo()||!(alvo>0)){el.textContent=fim;return}
  const t0=performance.now(),dur=1300;
  const passo=t=>{const k=Math.min(1,(t-t0)/dur),e=1-Math.pow(1-k,3);el.textContent=k<1?pre+fmt(alvo*e):fim;if(k<1)requestAnimationFrame(passo)};
  el.textContent=pre+'0';requestAnimationFrame(passo);
}

export function iniciarEfeitos(){
  if(calmo()){
    // o cenario anima so com CSS (ja parado pela regra de movimento reduzido); SVG com SMIL, se um dia tiver, para aqui
    document.querySelectorAll('.scene svg').forEach(s=>{try{s.pauseAnimations()}catch(e){}});
    return;
  }
  if(!('IntersectionObserver' in window)||!document.body.classList.contains('locked'))return;
  // apareceu: depois da transicao tira as classes (o hover dos planos volta a ser imediato)
  const pronto=el=>()=>{el.classList.remove('rv','vis');el.style.removeProperty('--i')};
  io=new IntersectionObserver(es=>{for(const e of es)if(e.isIntersecting){const el=e.target;io.unobserve(el);
    el.addEventListener('transitionend',pronto(el),{once:true});setTimeout(pronto(el),1400);el.classList.add('vis')}},
    {rootMargin:'0px 0px -6% 0px',threshold:.06});
  for(const sel of['.planos .pkick','.planos h2','.planos .psub','.passo','.prevs figure','.pdemo','.pchips li','.plano','.pgarantia','.pinclui li','.faqs details'])
    revelar([...document.querySelectorAll(sel)]);
}
