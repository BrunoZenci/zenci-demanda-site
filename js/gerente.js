// Mensagem pronta pro gerente da rede: em inglês, pede a aprovação da oferta e pergunta se pode anunciar
// no nome do produto (brand bidding), já dizendo de onde vem o tráfego, o país, as palavras, a página, a
// verba e o rastreio. É o que o gerente costuma perguntar antes de aprovar; quem manda já sai na frente.
// Só monta o texto: o assinante copia e manda pelo chat ou e-mail do gerente. Nada sai do navegador,
// e o nome e o ID ficam só no aparelho (localStorage).
// Regras: sem promessa de volume ou venda, sem colchete pra preencher, e o texto muda com o selo da marca
// (proibido: só palavras do nicho; permitido: pede pra confirmar que vale pro Google Search).
import {S,ALVOS} from './state.js';
import {esc,cname,load,save,copiar} from './util.js';
import {ofertas} from './stats.js?v=14';
import {aprovEm} from './oculto.js?v=2';
import {marcaDe} from './marca.js?v=3';
import {verbaBolso} from './bolso.js?v=2';

const SEM_DADO=/^(lista|pedido de cliente)$/i;
const PAIS_EN={US:'United States',GB:'United Kingdom',CA:'Canada',AU:'Australia',NZ:'New Zealand',IE:'Ireland'};
// mesmo corte do kit (kit.js nomeKw), copiado aqui pra não puxar o kit inteiro
const kwNome=n=>String(n||'').toLowerCase().replace(/[^a-z0-9'&\- ]+/g,' ').split(/\s+/).filter(Boolean).slice(0,10).join(' ');
const limpa=(s,max)=>String(s||'').replace(/[\r\n<>]+/g,' ').trim().slice(0,max);

// novo: primeira campanha na rede (ideia 149). Sem nada salvo, parte de que está começando.
export const dadosGer=()=>{const d=load('zs_ger',{});return{nome:limpa(d.nome,60),id:limpa(d.id,60),novo:d.novo!==false}};

// plataforma: a que pede aprovação vem primeiro; senão a melhor oferta listada
export function plataformaDe(m){
  const ap=aprovEm(m);if(ap.length)return ap[0];
  const o=ofertas(m||{}).find(x=>x&&x.plataforma&&!SEM_DADO.test(x.plataforma));
  return o?o.plataforma:'';
}

export function msgGerente(n,cc,eu){
  const m=S.meta[n]||{};eu=eu||dadosGer();
  const pais=PAIS_EN[cc]||cname(cc)||'United States';
  const plat=plataformaDe(m),k=marcaDe(m),kw=kwNome(n);
  const novo=eu.novo===true,vb=novo?verbaBolso():null;
  const orc=Math.max(5,Math.round(vb?vb.dia:(+S.orc||20)));
  const pede=aprovEm(m).length>0;
  const assunto=`${pede?'Approval request':'Question before launch'}: ${n} – Google Search traffic (${pais})`;
  const intro=pede
    ?`I'd like to request approval to promote ${n}${plat?` on ${plat}`:''}.`
    :`I'm getting ready to promote ${n}${plat?` on ${plat}`:''} and want to confirm a few points before launch.`
  // ideia 149: quem começa diz isso com franqueza (sem inventar volume) e mostra o plano, que é o que o gerente olha
  const intro2=novo?` I'm new to your network and this would be my first campaign with you, so I don't have past stats to share yet. Here is exactly how I'll run it.`:'';
  const palavras=k.st==='proibido'
    ?`- Keywords: niche and problem searches only. I won't bid on the product name or any brand terms.`
    :`- Keywords: bottom-of-funnel searches such as "${kw} review", "is ${kw} legit" and "does ${kw} work", in exact and phrase match.`;
  const q1=k.st==='proibido'
    ?`1. Are there any niche terms or claims I must avoid in ads and on the page?`
    :k.st==='permitido'
    ?`1. Your affiliate page says bidding on the product name is allowed. Does that still apply to Google Search ads in ${pais}?`
    :`1. Am I allowed to bid on "${kw} review" and other searches that include the product name?`;
  const corpo=[
    'Hi,','',
    intro+(eu.id?` My affiliate ID is ${eu.id}.`:'')+intro2,'',
    'My traffic plan:',
    '- Source: Google Ads Search only. No display, native, email, push or incentivized traffic.',
    `- Country: ${pais}.`,
    palavras,
    '- Landing page: my own review page with an affiliate disclosure, FDA disclaimer, privacy policy and terms. No cure claims, fake testimonials, "official website" wording or countdown timers.',
    novo?`- Budget: a small test of about US$ ${orc}/day for 7 days. I'll only scale after the first sales.`:`- Budget: starting at US$ ${orc}/day, scaling only after the first sales.`,
    ...(novo?['- Before launch: happy to send you the landing page link and the ad copy for review.']:[]),
    '- Tracking: Google Ads conversion tracking with the gclid. Could you set up a postback, or tell me which parameter carries my click ID, so sales are reported back?','',
    'Before I launch, could you confirm:',
    q1,
    '2. Any required negative keywords, restricted countries or wording I should avoid?',
    '3. Is there a compliance guide or approved copy for ads and pages?',
    ...(novo&&pede?['4. If this offer is not open to new affiliates yet, is there a similar offer in this niche you can approve for me now?']:[]),'',
    eu.nome?`Thanks,\n${eu.nome}`:'Thanks!'
  ].join('\n');
  return{assunto,corpo,pede,plat,k,novo};
}

// linha curta que explica por que mandar
function porque(n,m,novo){
  const ap=aprovEm(m),k=marcaDe(m);
  if(ap.length)return novo?`A oferta pede aprovação na ${ap[0]}. Sem venda ainda, o que pesa pro gerente é o plano: a mensagem diz com franqueza que é a tua primeira campanha, mostra como vai rodar e pergunta qual oferta parecida ele libera agora, se essa ainda não abrir pra quem começa.`:`A oferta pede aprovação na ${ap[0]}: manda isso pro gerente antes de montar a campanha.`;
  if(k.st==='proibido')return'A regra proíbe usar o nome do produto: a mensagem já diz que você vai só no nicho e pergunta o que evitar.';
  if(k.st==='permitido')return'O produtor diz que pode usar o nome: a mensagem pede pro gerente confirmar que vale pro Google Search.';
  return'Ninguém marcou se pode usar o nome do produto: a mensagem pergunta isso antes de você gastar.';
}

// caixa fechada; o texto só é montado quando abre (o selo da marca pode chegar depois)
export function caixaGerenteH(n,cc){
  ligarGerente();
  const m=S.meta[n]||{};
  cc=ALVOS.includes(cc)?cc:'US';
  const eu=dadosGer();
  const opts=ALVOS.map(c=>`<option value="${c}"${c===cc?' selected':''}>${esc(cname(c))}</option>`).join('');
  return`<details class="gmsg" data-gmsg="${esc(n)}"><summary>✉ Mensagem pronta pro gerente <small>aprovação e uso do nome do produto</small></summary>
    <p class="gpq">${esc(porque(n,m,eu.novo))}</p>
    <div class="gcampos">
      <label>Teu nome <small>(opcional)</small><input type="text" data-gnome maxlength="60" value="${esc(eu.nome)}" autocomplete="given-name"></label>
      <label>Teu ID de afiliado <small>(opcional)</small><input type="text" data-gid maxlength="60" value="${esc(eu.id)}" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
      <label>País<select data-gcc>${opts}</select></label>
      <label class="gnovo"><input type="checkbox" data-gnovo${eu.novo?' checked':''}> É minha primeira campanha nessa rede</label>
    </div>
    <label class="gtx">Assunto<input type="text" data-gassunto readonly></label>
    <label class="gtx">Mensagem<textarea data-gcorpo rows="14" readonly></textarea></label>
    <p class="gbtns"><button type="button" class="kbtn" data-gcopia>Copiar mensagem</button><button type="button" class="kbtn" data-gcopiaa>Copiar assunto</button></p>
    <p class="gnota">Manda pelo chat ou e-mail do teu gerente na plataforma. É um pedido: quem aprova é a rede. Só promete o que você vai fazer de verdade e nunca manda senha nem dados de cartão.</p>
  </details>`;
}

const lerEu=d=>({nome:limpa(d.querySelector('[data-gnome]')?.value,60),id:limpa(d.querySelector('[data-gid]')?.value,60),novo:!!d.querySelector('[data-gnovo]')?.checked});
function preencher(d){
  const n=d.dataset.gmsg;if(!n)return;
  const eu=lerEu(d);
  const cc=d.querySelector('[data-gcc]')?.value||'US';
  const r=msgGerente(n,cc,eu);
  const a=d.querySelector('[data-gassunto]'),c=d.querySelector('[data-gcorpo]'),p=d.querySelector('.gpq');
  if(a)a.value=r.assunto;if(c)c.value=r.corpo;if(p)p.textContent=porque(n,S.meta[n]||{},eu.novo);
}

let ligado=false;
export function ligarGerente(){
  if(ligado||typeof document==='undefined')return;ligado=true;
  document.addEventListener('toggle',e=>{const d=e.target;if(d&&d.classList&&d.classList.contains('gmsg')&&d.open)preencher(d)},true);
  document.addEventListener('input',e=>{
    const d=e.target.closest&&e.target.closest('.gmsg');if(!d)return;
    if(e.target.matches('[data-gnome],[data-gid],[data-gnovo]'))save('zs_ger',lerEu(d));
    preencher(d);
  });
  document.addEventListener('change',e=>{const d=e.target.closest&&e.target.closest('.gmsg');if(!d)return;if(e.target.matches('[data-gnovo]'))save('zs_ger',lerEu(d));if(e.target.matches('[data-gcc],[data-gnovo]'))preencher(d)});
  document.addEventListener('click',e=>{
    const d=e.target.closest&&e.target.closest('.gmsg');if(!d)return;
    if(e.target.closest('[data-gcopia]')){preencher(d);copiar(d.querySelector('[data-gcorpo]').value)}
    else if(e.target.closest('[data-gcopiaa]')){preencher(d);copiar(d.querySelector('[data-gassunto]').value)}
  });
}
