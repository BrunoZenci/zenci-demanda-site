// Modo demonstracao (#demo): dados ficticios. So e carregado quando a URL pede, via import().
import {S,ALVOS} from './state.js';
import {limparNichos} from './nicho.js';
import {marcarNovos,marcarSaia} from './stats.js?v=14';

export function carregarDemo(){
  const P=[['Exemplo Gluco','MaxWeb','Diabetes',4.59,43.2,[22000,14],[3600,3],[2900,2],[1900,1],[9900],[8100],[5400],11,7],
    ['Exemplo Slim','SmartAdv','Weight Loss',2.76,40.9,[4400,2],[1300,0],[1000,1],[720,0],[390],[260],[170],3,1],
    ['Exemplo Dental','GuruMedia','Dental',3.14,0.9,[6600,22],[880,6],[720,1],[590,0],[14800],[4400],[2400],29,31],
    ['Exemplo Nerve','MaxWeb','Nerve Health',4.59,31.3,[9100,4],[1600,1],[1300,1],[880,0],[2900],[1900],[880],6,2],
    ['Exemplo Sleep','ClickBank','Sleep',1.6,5.5,[2900,9],[480,2],[390,2],[260,1],[1300],[720],[480],14,15],
    ['Exemplo Joint','MaxWeb','Joint',2.04,22.4,[5400,5],[1000,1],[880,1],[590,0],[720],[480],[260],7,4],
    ['Exemplo Vision','SmartAdv','Vision',4.41,39,[8100,6],[1300,2],[1000,1],[720,0],[1600],[1300],[720],9,5],
    ['Exemplo Hear','GuruMedia','Tinnitus',2.9,28,[3600,12],[590,3],[480,2],[390,2],[2400],[1900],[1000],19,19],
    ['Exemplo Lung','MediaScalers','Lung Health',2.52,19.4,[1900,1],[320,0],[260,0],[170,0],[140],[90],[70],1,0],
    ['Exemplo Man','ClicksAdv','Men\'s Health',3.67,12,[12100,26],[1900,5],[1600,4],[1000,3],[6600],[5400],[2900],38,33],
    ['Exemplo Prost','pedido de cliente','Prostate',null,null,[3900,4],[700,1],[590,1],[390,0],[880],[590],[320],8,5]];
  const cc=['US','GB','CA','AU','BR','IN','PH'];
  P.forEach((p,i)=>{const[n,pl,cat,epc,tr]=p;S.products[n]={c:{},n};const cb=pl==='ClickBank';S.meta[n]={id:i+1,plataforma:pl,categoria:cat,sinal_venda:cb?epc*10:epc,sinal_nome:cb?'Gravity':'EPC',trending:cb?null:tr,conversao:2.1,payout:150};
    cc.forEach((c,j)=>{const d=p[5+j];S.products[n].c[c]={vol:d[0],ads:d.length>1?d[1]:null,cpc:+((j<4?1.2+j*0.3:0.2)*(0.45+((i*7)%10)/10)).toFixed(2)}});const C=S.products[n].c;C.NZ={vol:Math.round(C.AU.vol*.22),ads:Math.round(C.AU.ads*.3),cpc:1.1};C.IE={vol:Math.round(C.GB.vol*.14),ads:Math.round(C.GB.ads*.3),cpc:1.3};[['DE',.09],['FR',.06],['IT',.04],['ES',.04],['NL',.03],['SE',.02],['BE',.015],['NO',.015],['DK',.012],['CH',.012],['AT',.01]].forEach(([e,f])=>{C[e]={vol:Math.round(C.US.vol*f),ads:null,cpc:.8}});S.trend[i+1]={atual:p[12],anterior:p[13]}});
  // fora dos catálogos: veio de pedido de cliente, tem anunciante, nenhuma plataforma aberta
  Object.assign(S.meta['Exemplo Prost'],{sinal_venda:null,sinal_nome:null,trending:null,conversao:null,payout:null});
  // conversão publicada pela rede varia de produto pra produto; Dental vem da Digistore24 (conversão do carrinho)
  [['Exemplo Gluco',3.4],['Exemplo Nerve',2.8],['Exemplo Slim',2.4],['Exemplo Sleep',null],['Exemplo Joint',1.6],['Exemplo Vision',3.1],['Exemplo Hear',1.2],['Exemplo Lung',0.9],['Exemplo Man',2.2]].forEach(([n,c])=>{S.meta[n].conversao=c});
  Object.assign(S.meta['Exemplo Dental'],{plataforma:'Digistore24',sinal_nome:'Conversão do carrinho (%)',sinal_venda:4.6,conversao:4.6,trending:null});
  S.meta['Exemplo Lung'].tipo='ecommerce';S.meta['Exemplo Hear'].tipo='ecommerce';
  S.meta['Exemplo Slim'].payout=172;S.meta['Exemplo Slim'].ofertas=[{plataforma:'SmartAdv',sinal_nome:'EPC',sinal_venda:2.76,payout:172,conversao:2.4,url:'https://example.com/exemplo-slim'},{plataforma:'BuyGoods',sinal_nome:'EPC',sinal_venda:3.1,payout:190,restricoes:'proíbe brand bidding (anunciar no nome do produto)'},{plataforma:'ClickBank',sinal_nome:'Gravity',sinal_venda:31.2,payout:149,id_plataforma:'EXSLIM'},{plataforma:'MaxWeb',sinal_nome:'EPC',sinal_venda:2.1,payout:140,trending:12.5}];
  S.meta['Exemplo Gluco'].ofertas=[{plataforma:'MaxWeb',sinal_nome:'EPC',sinal_venda:4.59,payout:150,conversao:3.4,trending:43.2,url:'https://example.com/exemplo-gluco'}];
  S.meta['Exemplo Nerve'].ofertas=[{plataforma:'MaxWeb',sinal_nome:'EPC',sinal_venda:4.59,payout:150,conversao:2.8,url:'https://example.com/exemplo-nerve'},{plataforma:'ClickBank',sinal_nome:'Gravity',sinal_venda:22.4,payout:150,id_plataforma:'EXNERVE'},{plataforma:'BuyGoods',sinal_nome:'EPC',sinal_venda:3.9,payout:195,conversao:2.6}];   // a mesma oferta em 3 redes (ideia 114)
  // ofertas que pedem aprovacao do gerente (Everflow: visibility require_approval)
  S.meta['Exemplo Vision'].ofertas=[{plataforma:'SmartAdv',sinal_nome:'EPC',sinal_venda:4.41,payout:150,visibilidade:'require_approval'}];
  S.meta['Exemplo Sleep'].ofertas=[{plataforma:'ClickBank',sinal_nome:'Gravity',sinal_venda:16,payout:150,id_plataforma:'EXSLEEP'}];
  // "novos no radar": dois produtos entraram essa semana
  const dia=864e5,agora=Date.now();
  Object.keys(S.meta).forEach(n=>{S.meta[n].criado_em=new Date(agora-(['Exemplo Vision','Exemplo Lung'].includes(n)?2:90)*dia).toISOString()});
  const MS={'Exemplo Gluco':[9100,9400,9900,11800,13900,16400],'Exemplo Slim':[6100,6300,6500,7100,7700,8300],'Exemplo Dental':[12100,11400,10100,8600,7600,6700],
    'Exemplo Nerve':[11000,10800,11200,11500,11000,11300],'Exemplo Sleep':[2100,2300,2600,7900,9600,4300],'Exemplo Joint':[8900,8600,8100,7300,6500,5900],
    'Exemplo Vision':[0,0,0,300,900,2100],'Exemplo Hear':[5100,5000,5300,5200,5400,5100],'Exemplo Lung':[40,50,60,50,70,80],'Exemplo Man':[14100,14800,15900,18200,19900,21800]};
  Object.entries(MS).forEach(([n,v])=>{if(S.meta[n])S.meta[n].mensal={ate:'2026-10',v}});
  // copy de referencia (no banco vem do robo/campeao.py): o anuncio do demoExtra que roda ha 6 coletas
  Object.keys(S.meta).forEach(n=>{if((S.products[n].c.US||{}).ads>0)S.meta[n].campeao={t:`${n} Honest Review`,d:'Ingredients, price and refund policy explained.',dom:'healthline-reviews.com',url:'',dias:35,seg:6,ddias:35,p:['US'],pos:1,tec:{pagina:['WordPress','Elementor'],rastreio:['Google Tag','Conversão do Google Ads'],video:['VTurb'],checkout:['ClickBank']},reg:'2019-06-12',leg:['privacidade','termos','contato','afiliado','fda'],precos:[49,59,69],pacotes:[{q:1,pg:69,total:69},{q:3,pg:59,total:177},{q:6,pg:49,total:294}],pg:[{dom:'supplementfacts.net',url:'',ddias:14,p:['US'],pos:2,tec:{pagina:['ClickFunnels'],rastreio:['Google Tag','Microsoft Clarity'],checkout:['BuyGoods']},reg:new Date(Date.now()-45*864e5).toISOString().slice(0,10),leg:['privacidade','afiliado'],precos:[49,59,79],pacotes:[{q:2,pg:69,total:138},{q:3,pg:59,total:177},{q:6,pg:49,total:294}]}]}});
  // "Saia na frente": o Vision tem procura nova (mensal acima); o Lung foi lancado ha 5 semanas, procura ainda baixa
  S.meta['Exemplo Lung'].ofertas=[{plataforma:'MediaScalers',sinal_nome:'EPC',sinal_venda:2.52,payout:150,visibilidade:'require_approval',lancado_em:new Date(agora-36*dia).toISOString().slice(0,10)}];
  limparNichos();marcarNovos();marcarSaia();S.temMensal=true;
  S.ultima='2026-11-23';
  // "Mudou desde a tua ultima visita": como estava na coleta anterior (o radar compara com a atual)
  S.demoBase={c:'2026-11-16',fora:['Exemplo Vision','Exemplo Lung'],
    v:{'Exemplo Nerve':'y','Exemplo Slim':'y','Exemplo Sleep':'y','Exemplo Dental':'g'},
    a:{'Exemplo Sleep':9,'Exemplo Man':24,'Exemplo Hear':33}};
}

export function demoExtra(n){
  const b=n.toLowerCase();const r=(i)=>[2400,880,880,320,140,390][i];
  const pal=['','review','reviews','buy','official website','scam'].flatMap((v,i)=>ALVOS.map((cc,j)=>({pais:cc,palavra:(b+' '+v).trim(),volume:Math.round(r(i)/(j+1)),cpc_baixo:.4+i*.1,cpc_alto:1.6+i*.3})));
  const ads=[['healthline-reviews.com','US','Honest Review','Ingredients, price and refund policy explained. Read the full review.'],['supplementfacts.net','US','Read Before Buying','Pros, cons and real customer feedback. See if it works for you.'],['bestbuyreviews.co.uk','GB','2026 Review','Our full breakdown with prices in GBP. Compare before you order.'],['vitaminshop.com','US','','']]
    .map(([d,cc,t,ds])=>({pais:cc,dominio:d,data:S.ultima,titulo:t?`${n} ${t}`:'Vitamins & Supplements - Shop Online',descricao:ds||'Free shipping on orders over $49. Trusted brands.',url:'#',
      busca:b+' review'+(d==='bestbuyreviews.co.uk'?' · celular':'')}));   // esse so aparece na busca pelo celular
  // historico das 6 coletas semanais (mesmas datas do demoHistorico): coleta 0 = mais antiga, 5 = a ultima
  const fim=Date.parse(S.ultima+'T12:00:00Z'),dt=i=>new Date(fim-(5-i)*7*864e5).toISOString().slice(0,10);
  const vez={'healthline-reviews.com':[0,1,2,3,4,5],'supplementfacts.net':[3,4,5],'bestbuyreviews.co.uk':[5],'vitaminshop.com':[0,1,5]};
  // supplementfacts trocou o texto nesta coleta; os outros mantem o mesmo
  const titDe=(a,i)=>a.dominio==='supplementfacts.net'&&i<5?`${n} Review - Is It Legit?`:a.titulo;
  // na demo, o site seguido (supplementfacts) entrou em Vision e Lung so na ultima coleta
  const novoSeg=a=>a.dominio==='supplementfacts.net'&&['Exemplo Vision','Exemplo Lung'].includes(n);
  // posicao no topo: a loja generica ficava em 1o antes do healthline chegar; depois o healthline lidera nos EUA
  const posDe=(a,i)=>({'healthline-reviews.com':i<2?2:1,'supplementfacts.net':2,'vitaminshop.com':i<2?1:3,'bestbuyreviews.co.uk':1})[a.dominio]||3;
  const hist=ads.flatMap(a=>(novoSeg(a)?[5]:vez[a.dominio]||[5]).map(i=>({pais:a.pais,dominio:a.dominio,data:dt(i),titulo:titDe(a,i),posicao:posDe(a,i)})));
  return {pal,ads,hist};
}

// 12 meses por pais (mapa de calor do dossie): formato do mensal Tier 1 + um pouco de sazonalidade
// e tendencia propria de cada pais. Numeros arredondados como os do Google Ads.
export function demoMensalPaises(n){
  const p=S.products[n],m=S.meta[n];if(!p)return null;
  const t=m&&m.mensal&&m.mensal.v,ult=t?(t[t.length-1]||1):1;
  const forma=t?t.map(x=>x/ult):[1,1,1,1,1,1];
  const h=s=>{let x=7;for(const ch of s)x=(x*31+ch.charCodeAt(0))%9973;return x};
  const r2=v=>{if(v<10)return v<5?0:10;const e=Math.pow(10,Math.floor(Math.log10(v))-1);return Math.round(v/e)*e};
  const saz=(mes,a)=>1+a*Math.cos(2*Math.PI*mes/12);   // pico em janeiro
  const out={};
  for(const[cc,d]of Object.entries(p.c)){
    if(!d.vol)continue;
    const k=h(n+cc),g=1+((k%5)-2)*.035,a=.08+(k%4)*.05;
    out[cc]={ate:'2026-10',v:Array.from({length:12},(_,j)=>{
      const mes=(10+j)%12;   // j=0 -> nov/25
      const base=j>=6?forma[j-6]:forma[0]*saz(mes,a)/saz(4,a);
      const ruido=1+(((k*(j+3))%11)-5)/100;
      return r2(d.vol*base*Math.pow(g,j-11)*ruido);
    })};
  }
  return out;
}

// historico de anunciantes por coleta (concorrencia coleta a coleta no dossie): 6 segundas ate a coleta atual
// anunciantes das coletas anteriores que dao o selo da coleta passada do radar da demo (Com cautela):
// Nerve e Slim viraram Vale testar nesta coleta, o Sleep saturou
const ANTES={'Exemplo Nerve':{US:10,GB:2,CA:2,AU:1},'Exemplo Slim':{US:5,GB:2,CA:2,AU:1},'Exemplo Sleep':{US:5,GB:2,CA:2}};
// Vision: anunciantes nos EUA subindo rapido (2,3,3,4,5 -> 6) e os outros paises parados, pra demo mostrar o alerta de saturacao
const SUBIDA={'Exemplo Vision':{US:[2,3,3,4,5],GB:[2,2,2,2,2],CA:[1,1,1,1,1],AU:[0,0,0,0,0],NZ:[0,0,0,0,0],IE:[1,1,1,1,1]}};
export function demoHistorico(n){
  const p=S.products[n];if(!p)return[];
  const h=s=>{let x=11;for(const ch of s)x=(x*37+ch.charCodeAt(0))%7919;return x};
  const datas=[];const fim=Date.parse(S.ultima+'T12:00:00Z');for(let i=5;i>=0;i--)datas.push(new Date(fim-i*7*864e5).toISOString().slice(0,10));
  const out=[];
  for(const cc of ALVOS){
    const d=p.c[cc];if(!d||d.ads==null)continue;
    const k=h(n+cc),passo=((k%5)-2)*.12,pv=((k%7)-3)*.06;   // uns sobem, outros caem
    const ant=ANTES[n]&&ANTES[n][cc];
    datas.forEach((dt,i)=>{const t=5-i;const sb=SUBIDA[n]&&SUBIDA[n][cc];out.push({pais:cc,data:dt,anunciantes:t&&sb?sb[i]:t&&ant!=null?ant+((k*(i+1))%2):Math.max(0,Math.round(d.ads*(1-passo*t/5)+(t?((k*(i+1))%3)-1:0))),cpc:+(d.cpc*(1-passo*t/12)).toFixed(2),
      volume:i%2&&t?null:Math.round((d.vol||0)*(1-pv*t/5))})});   // volume medido de 2 em 2 coletas
  }
  return out;
}
