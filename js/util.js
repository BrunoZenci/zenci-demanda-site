// Helpers genericos: DOM, formatacao, localStorage e toast. Nada aqui conhece o dominio do app.
export const NOMES={US:'Estados Unidos',GB:'Reino Unido',CA:'Canadá',AU:'Austrália',NZ:'Nova Zelândia',IE:'Irlanda',DE:'Alemanha',FR:'França',IT:'Itália',ES:'Espanha',NL:'Holanda',BE:'Bélgica',SE:'Suécia',NO:'Noruega',DK:'Dinamarca',CH:'Suíça',AT:'Áustria',PL:'Polônia',BR:'Brasil',IN:'Índia',PH:'Filipinas'};
export const cname=cc=>NOMES[cc]||cc;
// "nos Estados Unidos", "no Canadá", "na Austrália"...
const PREP={US:'nos',GB:'no',CA:'no',BR:'no',PH:'nas'};
export const emPais=cc=>`${PREP[cc]||(NOMES[cc]?'na':'em')} ${cname(cc)}`;

export const $=id=>document.getElementById(id);
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// So deixa passar http(s): o esc() sozinho nao barra "javascript:" em href.
export const urlSegura=u=>/^https?:\/\//i.test(String(u||''))?String(u):'';

// E-mail em formato simples e seguro: sem espacos, aspas, <> ou curingas; exige dominio com ponto e TLD.
export const emailValido=e=>typeof e==='string'&&e.length<=254&&/^[a-z0-9._%+-]{1,64}@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*\.[a-z]{2,}$/i.test(e);

// formatadores guardados: toLocaleString monta um formatador novo a cada chamada (pesa com 1.400 produtos)
const NF=new Map(),nfDe=d=>{let f=NF.get(d);if(!f){f=new Intl.NumberFormat('pt-BR',{maximumFractionDigits:d});NF.set(d,f)}return f};
export const fmt=n=>nfDe(0).format(Math.round(+n||0));
export const nf=(v,d=2)=>nfDe(d).format(Number(v));
// dinheiro sempre com 2 casas: 0,90 e nao 0,9
const USD=new Intl.NumberFormat('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
export const usd=v=>USD.format(Number(v));
export const short=n=>n>=1000?nf(n/1000,1)+' mil':fmt(n);
export const pl=(n,um,varios=um+'s')=>n===1?um:varios;
export const listPt=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' e '+a[a.length-1];
const DF=new Intl.DateTimeFormat('pt-BR',{day:'2-digit',month:'short'});
export const fmtData=d=>d?DF.format(new Date(d+'T12:00:00')):'';

export const load=(k,d)=>{try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}};
export const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};

export const toast=t=>{const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(toast.h);toast.h=setTimeout(()=>e.classList.remove('on'),4200)};
export function copiar(txt){
  (navigator.clipboard?navigator.clipboard.writeText(txt):Promise.reject()).then(()=>toast('Copiado!')).catch(()=>toast('Não deu pra copiar. Seleciona e copia na mão.'));
}
// Pedacinhos de HTML que se repetiam pela tela.
export const selo=v=>`<span class="stk ${v[0]}">${v[1]}</span>`;
export const chip=(t,cls='')=>`<span class="chip${cls?' '+cls:''}">${esc(t)}</span>`;
