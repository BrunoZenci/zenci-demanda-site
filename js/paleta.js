// Paleta de comandos (Ctrl/⌘+K): acha produto pelo nome (mesmo com erro de digitação), entende filtros
// escritos em português ("vale testar eua cpc até 1", "lançamentos diabetes") e tem os atalhos do painel.
// Carregada só na primeira vez que abre.
import {S} from './state.js';
import {$,esc,fmt,short,emPais,load} from './util.js';
import {stats,veredito,ofertas} from './stats.js?v=14';
import {notaNome,lerFrase,temFiltro,norm,plataformas,ehNome,partesFiltro} from './busca.js?v=10';
import {nTestes} from './testes.js?v=30';
import {lerBuscas} from './visoes.js?v=12';
import {ATALHOS} from './avancado.js';

let ctx=null,itens=[],sel=0;
function produtos(q,lim=7){
  const out=[];
  for(const n of Object.keys(S.products)){const s=notaNome(n,q);if(s>=40)out.push([n,s])}
  return out.sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,lim).map(x=>x[0]);
}
function infoProduto(n){
  const s=stats(S.products[n]),v=veredito(s),m=S.meta[n]||{};
  const num=s.best?(s.best.ads===0?`${short(s.best.vol)} buscas e nenhum anúncio encontrado ${emPais(s.best.cc)}`:`${fmt(s.best.per)} buscas por anunciante ${emPais(s.best.cc)}`):s.clean?`${short(s.clean)} buscas/mês`:'ainda sem medição';
  return`<span class="stk ${v[0]}">${esc(v[1])}</span><span class="pit"><b>${esc(n)}</b><small>${esc([m.plataforma,num].filter(Boolean).join(' · '))}</small></span>`;
}

const CMD=[
  {t:'Vale testar agora',k:'vale testar verde oportunidade melhores',run:()=>ctx.aplicar({selo:'g'})},
  {t:'🚀 Saia na frente: lançamentos',k:'saia na frente lancamentos lancados novidades',run:()=>ctx.aplicar({selo:'saia'})},
  {t:'★ Minha lista',k:'minha lista favoritos salvos estrela',run:()=>ctx.aplicar({selo:'fav'})},
  {t:'🧪 Meus testes',k:'meus testes testando escalando pausei descartei mesa anotacoes',se:()=>nTestes()>0,run:()=>ctx.aplicar({selo:'testes'})},
  {t:'📡 Mudou desde a minha última visita',k:'mudou mudancas radar visita semana',se:()=>S.mudou&&S.mudou.size,run:()=>ctx.aplicar({selo:'mud'})},
  {t:'⇄ Comparar os escolhidos',k:'comparar lado a lado comparacao',se:()=>S.cmp&&S.cmp.length>=2,run:()=>ctx.comparar()},
  ...ATALHOS.map(([r,o,d])=>({t:r,k:'atalho pronto filtro avancado '+d,run:()=>ctx.aplicar({av:o},`Atalho “${r.replace(/^\S+\s/,'')}”`)})),
  {t:'Limpar todos os filtros',k:'limpar filtros resetar tudo todos zerar',run:()=>ctx.aplicar({})},
  {t:'Trocar modo claro / escuro',k:'tema modo claro escuro dark light noite dia',run:()=>ctx.tema()},
  {t:'🏆 Operação dos Campeões: como trabalham as operações de 7 dígitos',k:'operacao operação campeoes campeões milhao milhão lance lances estrategia estratégia escala manual metodo método guia sete digitos cpa cpc',run:()=>{location.href='campeoes.html'}},
  {t:'Como ler o ZenSpy em 1 minuto',k:'como ler guia ajuda tutorial explicar',run:()=>ctx.guia()},
  {t:'🚀 Primeiros passos: teu primeiro produto em 10 minutos',k:'primeiros passos comecar começar primeiro produto passo a passo onboarding',se:()=>!S.demo,run:()=>ctx.primeiro()},
  {t:'Ver a lista em linhas',k:'ver lista tabela linhas',run:()=>ctx.vista('lista')},
  {t:'Ver a lista em cards',k:'ver cards cartoes grade',run:()=>ctx.vista('cards')},
  {t:'Ver o mapa de oportunidades',k:'ver mapa grafico oportunidades dispersao',run:()=>ctx.vista('mapa')},
  {t:'◫ Nichos lado a lado',k:'ver nichos lado a lado comparar nicho mercado tabela',run:()=>ctx.vista('nichos')},
];
const EXEMPLOS=['vale testar eua cpc até 1','emagrecimento escalando','lançamentos diabetes','saturados no canadá','clickbank sono','e-commerce mais procurados'];
const bate=(q,txt)=>{const w=norm(q).split(/\s+/).filter(Boolean),t=norm(txt);return w.length&&w.every(p=>t.split(/[^a-z0-9]+/).some(x=>x.startsWith(p)))};

function montar(q){
  itens=[];const add=(g,html,run,cls='')=>itens.push({g,html,run,cls});
  const t=q.trim();
  if(!t){
    const rec=(load('zs_recentes',[])||[]).filter(n=>S.products[n]).slice(0,5);
    rec.forEach(n=>add('Vistos por último',infoProduto(n),()=>ctx.abrir(n)));
    lerBuscas().slice(-5).reverse().forEach(b=>add('Minhas buscas',`<span class="pit"><b>☆ ${esc(b.nome)}</b></span>`,()=>ctx.aplicar(b.r,`Busca “${b.nome}”`)));
    CMD.filter(c=>!c.se||c.se()).slice(0,4).forEach(c=>add('Atalhos',`<span class="pit"><b>${esc(c.t)}</b></span>`,c.run));
    EXEMPLOS.forEach(e=>add('Experimenta escrever',`<span class="pit"><b>⚡ ${esc(e)}</b></span>`,()=>{const i=$('palQ');i.value=e;atualizar()},'ex'));
    return;
  }
  const r=lerFrase(t,plataformas(),ehNome);
  const P=produtos(r.resto&&temFiltro(r)?r.resto:t);
  if(temFiltro(r)){
    const rr={...r};if(rr.resto&&!ehNome(rr.resto))delete rr.resto;
    const ps=partesFiltro(rr);
    add('Filtrar a lista',`<span class="pit"><b>⚡ Aplicar filtros</b><span class="pch">${ps.map(p=>`<i>${esc(p)}</i>`).join('')}</span></span>`,()=>ctx.aplicar(rr),'apl');
  }
  P.forEach(n=>add('Produtos',infoProduto(n),()=>ctx.abrir(n)));
  // anunciante (dominio) que aparece nos anuncios coletados: "healthline", "reviews.com"
  if(S.dom&&t.length>=3){const tq=norm(t).replace(/\s+/g,'');[...S.dom.values()].filter(x=>x.d.includes(tq)).sort((a,b)=>b.prods.size-a.prods.size).slice(0,3)
    .forEach(x=>add('Anunciantes',`<span class="pit"><b>🕵️ ${esc(x.d)}</b><small>aparece anunciando em ${x.prods.size} ${x.prods.size===1?'produto':'produtos'}</small></span>`,()=>ctx.dominio(x.d)))}
  lerBuscas().filter(b=>bate(t,b.nome)).slice(0,3).forEach(b=>add('Minhas buscas',`<span class="pit"><b>☆ ${esc(b.nome)}</b></span>`,()=>ctx.aplicar(b.r,`Busca “${b.nome}”`)));
  CMD.filter(c=>(!c.se||c.se())&&bate(t,c.t+' '+c.k)).slice(0,4).forEach(c=>add('Atalhos',`<span class="pit"><b>${esc(c.t)}</b></span>`,c.run));
  if(t.length>=3&&!temFiltro(r)&&!P.some(n=>notaNome(n,t)>=70)&&!itens.some(i=>i.g==='Anunciantes'))
    add('Não achou?',`<span class="pit"><b>Pedir pra espiar “${esc(t)}”</b><small>o robô mede na próxima coleta (segunda ou quinta)</small></span>`,()=>ctx.pedir(t));
}

function render(){
  const R=$('palR');
  if(!itens.length){R.innerHTML='<p class="pvz">Nada por aqui. Tenta o nome do produto, um nicho (sono, diabetes) ou um filtro (vale testar eua).</p>';return}
  let g='',h='';
  itens.forEach((it,i)=>{
    if(it.g!==g){g=it.g;h+=`<p class="pgr" role="presentation">${esc(g)}</p>`}
    h+=`<button type="button" class="pli ${it.cls}" role="option" id="pal${i}" data-i="${i}" aria-selected="${i===sel}">${it.html}<span class="pgo" aria-hidden="true">↵</span></button>`;
  });
  R.innerHTML=h;
  $('palQ').setAttribute('aria-activedescendant','pal'+sel);
  const a=$('pal'+sel);if(a)a.scrollIntoView({block:'nearest'});
}
function atualizar(){sel=0;montar($('palQ').value);render()}
function mover(d){if(!itens.length)return;sel=(sel+d+itens.length)%itens.length;render()}
function rodar(i){const it=itens[i];if(!it)return;if(it.cls!=='ex')fechar();it.run()}

function criar(){
  const d=document.createElement('dialog');d.className='pal';d.id='palD';d.setAttribute('aria-label','Busca turbinada');
  d.innerHTML=`<div class="palin"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M20 20l-4.6-4.6"/></svg>
    <input id="palQ" type="text" role="combobox" aria-expanded="true" aria-controls="palR" aria-autocomplete="list" autocomplete="off" spellcheck="false" placeholder="Produto, nicho ou filtro: “vale testar eua cpc até 1”">
    <button type="button" class="palx" aria-label="Fechar">esc</button></div>
    <div class="palr" id="palR" role="listbox" aria-label="Resultados"></div>
    <p class="palf"><span><kbd>↑</kbd><kbd>↓</kbd> navegar</span><span><kbd>Enter</kbd> abrir</span><span><kbd>Ctrl</kbd>+<kbd>K</kbd> abre de qualquer lugar</span></p>`;
  document.body.appendChild(d);
  const q=$('palQ');
  q.addEventListener('input',atualizar);
  q.addEventListener('keydown',e=>{
    if(e.key==='ArrowDown'){e.preventDefault();mover(1)}
    else if(e.key==='ArrowUp'){e.preventDefault();mover(-1)}
    else if(e.key==='Enter'){e.preventDefault();rodar(sel)}
  });
  d.addEventListener('click',e=>{
    if(e.target===d||e.target.closest('.palx')){fechar();return}
    const b=e.target.closest('[data-i]');if(b)rodar(+b.dataset.i);
  });
  return d;
}
export function abrirPaleta(c,inicial=''){
  ctx=c;const d=$('palD')||criar();
  if(d.open)return;
  d.showModal?d.showModal():d.setAttribute('open','');
  const q=$('palQ');q.value=inicial;atualizar();q.focus();q.select();
}
export function fechar(){const d=$('palD');if(d&&d.open)d.close?d.close():d.removeAttribute('open')}
