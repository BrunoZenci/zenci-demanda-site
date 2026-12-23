// Resultado real dos assinantes alimentado sozinho pela conta ligada (ideia 103).
// Antes, o assinante só entrava na soma da comunidade se baixasse o relatório, abrisse o Piloto e mandasse na mão.
// Com a conta ligada pelo Script, o site já tem cliques, custo e vendas de cada campanha: quem marca uma vez
// "somar sozinho" passa a mandar, por produto e país, o total dos dias que o Script mandou, no máximo 1x por dia.
// Só entra campanha com o país no fim do nome (" · US", como as que o ZenSpy cria) e com produto do ZenSpy;
// o resto fica de fora em vez de chutar o país. Usa a mesma função do banco do envio manual
// (compartilhar_resultado, supabase/comunidade.sql): sem SQL novo, sem e-mail, conta, palavras ou termos.
// A parte que calcula (paisDoNome, resultadosDaConta, pendentes) não mexe na tela: dá pra testar fora.
import {S} from './state.js';
import {esc,fmt,cname,NOMES,load,save,toast} from './util.js';
import {MIN_ASS,ligadaComunidade,tirarTudo} from './comunidade.js?v=1';

export const MIN_CLIQUES=30,MIN_DIAS=3;
const KA='zs_comuauto',KE='zs_comuauto_env';

// estilo próprio (a caixa .comu só tinha estilo dentro do Piloto)
if(typeof document!=='undefined'&&!document.getElementById('cautocss')){
  const st=document.createElement('style');st.id='cautocss';
  st.textContent='.cauto{margin:0 0 14px;padding:8px 14px;border-radius:14px;border:1px solid var(--line)}.cauto p{margin:4px 0}.cauto small{opacity:.75;font-weight:400}.cauto .cacc{display:flex;gap:8px;align-items:flex-start;margin:6px 0}';
  document.head.appendChild(st);
}
export const comuAutoLigada=()=>load(KA,0)===1;

// país do fim do nome da campanha ("ZenSpy · Exemplo Gluco · US"); UK vira GB
export function paisDoNome(camp){
  const m=/\s·\s([A-Za-z]{2})\s*$/.exec(String(camp||''));if(!m)return null;
  const c=m[1].toUpperCase()==='UK'?'GB':m[1].toUpperCase();
  return NOMES[c]?c:null;
}

// linhas 'camp' do Script -> [{n,id,pais,cliques,vendas,custo,dias}] prontas pro banco (custo em dólar)
export function resultadosDaConta(rows,{produtoDe,idDe,moeda='USD',cot=1}){
  const usd=moeda&&moeda!=='USD'?(cot>0?1/cot:0):1;
  if(!usd)return[];   // conta fora do dólar sem cotação no Piloto: não chuta
  const M=new Map();
  for(const r of rows||[]){
    if(!r||r.rel!=='camp'||!r.campanha)continue;
    const n=produtoDe(r.campanha);if(!n||n==='-')continue;
    const pais=paisDoNome(r.campanha);if(!pais)continue;
    const id=idDe(n);if(id==null)continue;
    const k=`${id}|${pais}`;
    const a=M.get(k)||{n,id:+id,pais,cliques:0,conv:0,custo:0,ds:new Set()};
    a.cliques+=+r.cliques||0;a.conv+=+r.conv||0;a.custo+=+r.custo||0;
    if((+r.cliques||0)>0)a.ds.add(String(r.dia));
    M.set(k,a);
  }
  return[...M.values()].map(a=>({n:a.n,id:a.id,pais:a.pais,cliques:Math.round(a.cliques),vendas:Math.round(a.conv),custo:Math.round(a.custo*usd*100)/100,dias:a.ds.size}))
    .filter(x=>x.cliques>=MIN_CLIQUES&&x.dias>=MIN_DIAS&&x.vendas<=x.cliques&&x.cliques<=1e6&&x.custo<=1e7)
    .sort((a,b)=>b.cliques-a.cliques);
}

// o que ainda não foi hoje (ou mudou desde o último envio)
export function pendentes(L,env,hoje){
  return(L||[]).filter(x=>{const e=env&&env[`${x.id}|${x.pais}`];return!e||e.dia!==hoje&&e.sig!==`${x.cliques}|${x.vendas}|${x.custo}`});
}

const diaHoje=()=>new Date().toISOString().slice(0,10);
let indo=null;
export async function enviarComuAuto(L,{forcar=false}={}){
  if(S.demo||!S.sb||!S.email||!comuAutoLigada()||!ligadaComunidade())return 0;
  if(indo)return indo;
  const env=load(KE,{})||{},hoje=diaHoje();
  const P=forcar?L:pendentes(L,env,hoje);if(!P.length)return 0;
  indo=(async()=>{let n=0;
    for(const x of P.slice(0,20)){
      try{const{error}=await S.sb.rpc('compartilhar_resultado',{p_produto:x.id,p_pais:x.pais,p_cliques:x.cliques,p_checkouts:null,p_vendas:x.vendas,p_custo:x.custo});
        if(error)continue;env[`${x.id}|${x.pais}`]={dia:hoje,sig:`${x.cliques}|${x.vendas}|${x.custo}`};n++}catch(e){}
    }
    save(KE,env);indo=null;return n})();
  return indo;
}

// exemplo da demonstração
export function demoComuAuto(nomes){
  const n=(nomes||[])[0];return n?[{n,id:0,pais:'US',cliques:412,vendas:6,custo:318.4,dias:14}]:[];
}

const linha=x=>`${esc(x.n)} ${x.pais==='US'?'nos EUA':'em '+esc(cname(x.pais))} (${fmt(x.cliques)} cliques, ${fmt(x.vendas)} ${x.vendas===1?'venda':'vendas'}, US$ ${fmt(Math.round(x.custo))})`;

// caixa logo abaixo da faixa da conta
export function comuAutoH(L,{ex=false}={}){
  if(!ex&&(S.demo||!ligadaComunidade()))return'';
  const on=!ex&&comuAutoLigada();
  if(!ex&&!on&&!(L&&L.length))return'';
  const lst=(L||[]).slice(0,4).map(linha);
  return`<div class="comu cauto"><p><b>👥 Somar sozinho no Resultado real dos assinantes</b>${ex?' <small>(exemplo)</small>':''}</p>
   <label class="cacc"><input type="checkbox" id="caAceito"${on?' checked':''}${ex?' disabled':''}> Mandar sozinho, 1 vez por dia, o resultado das minhas campanhas de produto do ZenSpy, de forma anônima.</label>
   ${lst.length?`<p class="cnote">${on?'Entra na soma':'Entraria hoje'}: ${lst.join('; ')}${L.length>4?` e mais ${L.length-4}`:''}.</p>`:'<p class="cnote">Nenhuma campanha com produto e país no nome e pelo menos 30 cliques ainda.</p>'}
   <p class="cnote">Vai só: produto, país, cliques, custo em dólar e as vendas que o Google contou, somando os dias que o script mandou. Só campanha com o país no fim do nome (como as que o ZenSpy cria) e com ${MIN_CLIQUES}+ cliques em ${MIN_DIAS}+ dias. Não vai teu e-mail, tua conta, palavras nem termos. Os outros só veem a soma, com ${MIN_ASS}+ assinantes no mesmo produto e país. Desmarcar tira tudo que você compartilhou.</p></div>`;
}

// marcar manda na hora; desmarcar para e oferece tirar o que já foi
export async function mudarComuAuto(on,L){
  if(on){save(KA,1);const n=await enviarComuAuto(L,{forcar:true});toast(n?`Pronto: ${n} ${n===1?'resultado entrou':'resultados entraram'} na soma. Daqui pra frente vai sozinho.`:'Ligado. Vai sozinho quando a campanha tiver números suficientes.');return}
  save(KA,0);save(KE,{});await tirarTudo();
}
