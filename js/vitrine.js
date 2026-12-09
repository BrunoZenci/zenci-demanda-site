// Pagina de venda: numeros de verdade da ultima coleta no "Radar da semana" e 3 achados sem o nome.
// Vem da funcao publica vitrine() do banco (so contagens e exemplos sem nome, id ou link; schema.sql v14 do robo).
// Sem resposta, fica o texto fixo do HTML: nada aqui pode travar a entrada.
import {S} from './state.js';
import {$,esc,fmt,short,emPais} from './util.js';
import {pctTxt} from './stats.js?v=14';
import {contar,revelar} from './efeitos.js';

const ddmm=d=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(d||'');return m?`${m[3]}/${m[2]}`:''};
const nOk=v=>Number.isFinite(+v)&&+v>=0;

// "▲ +52% em 3 meses"; produto novo (sem busca antes) ou subida de 5x+ vira "produto novo em alta"
const subida=p=>p==null||+p>=400?'▲ produto novo em alta':`▲ ${pctTxt(+p)} em 3 meses`;

function radar(v){
  const linhas=[
    ['Ofertas no radar',+v.ofertas,''],
    nOk(v.vale)?['Com selo Vale testar',+v.vale,'']:null,
    nOk(v.escalando)?['Procura escalando (3 meses)',+v.escalando,'']:null,
    +v.comissao>0?['Comissão típica por venda',+v.comissao,'US$ ']:null
  ].filter(Boolean);
  $('vitNums').innerHTML=linhas.map(([a,n,pre])=>`<div><span>${esc(a)}</span><em>${esc(pre+fmt(n))}</em></div>`).join('');
  // os numeros sobem contando (fica o valor final pra quem prefere menos movimento)
  $('vitNums').querySelectorAll('em').forEach((em,i)=>contar(em,linhas[i][1],linhas[i][2]));
  const d=ddmm(v.coleta);if(d)$('vitData').textContent=`coleta de ${d}`;
}

function achados(v){
  const ex=(Array.isArray(v.exemplos)?v.exemplos:[]).filter(e=>e&&nOk(e.vol)&&+e.vol>0&&e.cc).slice(0,3);
  if(!ex.length)return;
  $('achGrid').innerHTML=ex.map((e,i)=>{
    const ads=e.ads==null?'—':+e.ads===0?'nenhum encontrado':fmt(e.ads);
    return `<article class="ach">
      <div class="achtop"><span class="stk g">Vale testar</span><span class="tend up">${esc(subida(e.pct))}</span></div>
      <span class="tarja" style="width:${[68,80,58][i%3]}%" aria-hidden="true"></span>
      <b class="achn">Oferta nutra ${esc(emPais(e.cc))}</b>
      <dl>
        <div><dt>Buscas/mês de comprador</dt><dd>${esc(short(+e.vol))}</dd></div>
        <div><dt>Anunciantes no Google</dt><dd>${esc(ads)}</dd></div>
        ${+e.pago>0?`<div><dt>Comissão</dt><dd>US$ ${esc(fmt(e.pago))}/venda</dd></div>`:''}
      </dl>
      <span class="lock">🔒 Nome liberado pra assinante</span>
    </article>`}).join('');
  const d=ddmm(v.coleta);
  if(d)$('achData').textContent=`dados reais da coleta de ${d}, sem o nome do produto`;
  $('achados').hidden=false;$('vitLink').hidden=false;
  revelar([...$('achGrid').querySelectorAll('.ach')]);
}

function comissao(v){
  if(!(+v.comissao>0))return;
  $('proi').innerHTML=`Metade das ofertas no radar paga <b>US$ ${esc(fmt(v.comissao))} ou mais por venda</b>. Uma venda dessas já paga meses de ZenSpy.`;
  $('proi').hidden=false;
}

export async function iniciarVitrine(){
  if(S.demo||!S.sb||!$('vitNums'))return;
  try{
    const{data:sess}=await S.sb.auth.getSession();
    if(sess&&sess.session)return;   // assinante logado nao ve a pagina de venda
    const r=await Promise.race([S.sb.rpc('vitrine'),new Promise(ok=>setTimeout(()=>ok({error:'demorou'}),8000))]);
    const v=r&&!r.error&&r.data;
    if(!v||!(+v.ofertas>0))return;
    radar(v);achados(v);comissao(v);
  }catch(e){/* fica o texto fixo */}
}
