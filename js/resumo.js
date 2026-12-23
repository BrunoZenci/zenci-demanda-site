// Usada só pelo robô (robo/resumo_email.py, no GitHub Actions, depois de cada coleta): recebe os dados do banco
// e, pra cada cliente, roda a mesma conta da tela com a régua dele: o que bate em cada busca salva, o selo dos
// favoritos e o Top 3. Assim o e-mail diz exatamente o que o cliente vai ver no painel. Sem dado nenhum aqui.
import {S,NOISE_DEFAULT,ALVOS} from './state.js';
import {carregarDados} from './api.js?v=17';
import {produtosDaBusca,podio,itensDe} from './views/lista.js?v=133';
import {stats,veredito,ads,delta} from './stats.js?v=14';
import {avTexto} from './avancado.js';
import {partesFiltro} from './busca.js?v=10';

const TH={g:1000,y:300,n:30,m:300};
const PARAMS={q:'q',selo:'f',pais:'pais',tipo:'tipo',nicho:'nicho',plat:'plat',cpc:'cpc',vol:'vol',ordem:'ord'};
// pilulas pessoais (minha lista, testes, mudou, ainda nao vi, anunciante) mudam sem coleta: ficam fora do resumo
const avisavel=r=>!/^(fav|testes|nv|mud|dom:)/.test(String((r||{}).selo||''));
function linkDe(r){
  const u=new URL('https://zenspy.tech/');
  for(const[k,p]of Object.entries(PARAMS))if(r[k]!=null&&r[k]!=='')u.searchParams.set(p,String(r[k]));
  if(r.av&&Object.keys(r.av).length)u.searchParams.set('av',avTexto(r.av));
  return u.toString();
}
const resumoDe=n=>{const s=stats(S.products[n]),v=veredito(s),m=S.meta[n]||{};
  return{n,selo:v[1],c:v[0],ads:ads(n),d:delta(n),vol:Math.round(s.clean||0),best:s.best?s.best.cc:null,per:s.best?Math.round(s.best.per):null,payout:m.payout||null,plat:m.plataforma||null}};

window.zsResumo={
  async carregar(prods,tend){
    await carregarDados(Promise.resolve([prods,tend,null]));
    return{produtos:Object.keys(S.products).length,ultima:S.ultima};
  },
  // c: {regua:{th,noise}, favs:[produto_id], buscas:[{nome, filtros}]}
  cliente(c){
    const rg=c.regua||{};
    S.th={...TH,...(rg.th||{})};S.noise=new Set(Array.isArray(rg.noise)?rg.noise:NOISE_DEFAULT);
    const porId=new Map(Object.entries(S.meta).map(([n,m])=>[m.id,n]));
    S.fav=new Set((c.favs||[]).map(id=>porId.get(id)).filter(Boolean));
    // cada busca: os nomes que batem e o detalhe de cada um do jeito que a busca mostra (pais escolhido: selo,
    // procura e anunciantes daquele pais)
    const buscas={};
    for(const b of c.buscas||[]){
      const r=b.filtros||{};if(!avisavel(r))continue;
      try{
        const R=produtosDaBusca(r,true),cc=ALVOS.includes(r.pais)?r.pais:'',d={};
        for(const x of R){const o=resumoDe(x.n);o.selo=x.selo;o.c=x.c;if(cc){const p=(S.products[x.n].c||{})[cc]||{};o.vol=Math.round(p.vol||0);o.ads=p.ads??null;o.cc=cc}d[x.n]=o}
        buscas[b.nome]={n:R.map(x=>x.n),d,link:linkDe(r),filtros:partesFiltro({...r,resto:r.q}).join(' · ')};
      }catch(e){}
    }
    const favs={};for(const n of S.fav)favs[n]=resumoDe(n);
    const top=podio(itensDe('','')).map(x=>resumoDe(x.n));
    return{buscas,favs,top};
  }
};
document.documentElement.dataset.pronto='1';
