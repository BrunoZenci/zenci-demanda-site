// Filtro de clique ruim, dentro das regras do Google: o Piloto lê o log de acesso do site do afiliado (o arquivo que a
// hospedagem guarda, uma linha por visita) e acha os IPs que clicaram no anúncio várias vezes ou que se dizem robô.
// Sai uma lista pronta pra colar em Exclusões de IP da campanha (até 500 por campanha, aceita 1.2.3.* pra faixa).
// Excluir IP só tira o anúncio pra esse endereço: a página segue igual pra todo mundo, sem esconder nada de robô ou do
// revisor do Google (isso seria cloaking, que o Google pune com suspensão). Os IPs do próprio Google nunca entram.
// Fontes: ajuda do Google Ads sobre exclusão de IP (support.google.com/google-ads/answer/2456098) e cliques inválidos
// (answer/42995); formato "combined" de log do Apache e do Nginx, que as hospedagens usam.

export const LIM_IP=500;
// visita que veio de anúncio: o Google põe um destes no endereço (com a marcação automática ligada)
const CLIQUE=/[?&](gclid|gbraid|wbraid)=([^&#\s"]+)/i;
// robô que se apresenta como robô (ferramenta, script, navegador sem tela)
const ROBO=/bot\b|bot\/|crawl|spider|headless|phantom|python|curl\/|wget|scrapy|httpclient|java\/|go-http|okhttp|axios|node-fetch|puppeteer|playwright|selenium|libwww|^-?$/i;
// o Google visita a página pra revisar o anúncio: nunca excluir nem tratar diferente
const GOOGLE=/google|adsbot|mediapartners|apis-google|feedfetcher/i;
const LINHA=/^(\S+) \S+ \S+ \[([^\]]+)\] "(?:\S+) (\S+)[^"]*" (\d{3}) \S+(?: "([^"]*)" "([^"]*)")?/;
const MES={jan:0,feb:1,mar:2,apr:3,may:4,jun:5,jul:6,aug:7,sep:8,oct:9,nov:10,dec:11};

export function ipValido(s){
  s=String(s||'').trim();
  if(/^\d{1,3}(\.\d{1,3}){3}$/.test(s))return s.split('.').every(x=>+x<=255);
  return /^[0-9a-f:]+$/i.test(s)&&s.includes(':')&&s.length>=3;
}
function quando(s){
  const m=/^(\d{1,2})\/(\w{3})\/(\d{4}):(\d{2}):(\d{2}):(\d{2})(?: ([+-])(\d{2})(\d{2}))?/.exec(String(s||''));
  if(!m||!(m[2].toLowerCase() in MES))return null;
  const t=Date.UTC(+m[3],MES[m[2].toLowerCase()],+m[1],+m[4],+m[5],+m[6]),off=m[7]?(m[7]==='-'?-1:1)*(+m[8]*60+ +m[9]):0;
  return t-off*6e4;
}

// txt: o log de acesso inteiro -> {log:true, ips:[...], visitas, cliques, google} ou {erro}
export function lerLog(txt){
  const L=String(txt||'').split(/\r?\n/);let visitas=0,cliques=0,google=0;
  const M=new Map();
  for(const l of L){
    const m=LINHA.exec(l.trim());if(!m||!ipValido(m[1]))continue;
    visitas++;
    const c=CLIQUE.exec(m[3]);if(!c)continue;
    const ua=m[6]||'',temUa=m[6]!==undefined;
    if(GOOGLE.test(ua)){google++;continue}
    cliques++;
    let a=M.get(m[1]);if(!a){a={ip:m[1],ids:new Set(),hits:0,robo:false,ua:'',t:[]};M.set(m[1],a)}
    a.hits++;a.ids.add(c[2]);if(temUa&&ROBO.test(ua)){a.robo=true;a.ua=ua.slice(0,60)}
    const t=quando(m[2]);if(t!=null)a.t.push(t);
  }
  if(!visitas)return{erro:'Não achei linhas de log de acesso (o formato com IP, data entre colchetes e "GET /…").'};
  const ips=[...M.values()].map(a=>{
    const t=a.t.sort((x,y)=>x-y),cl=a.ids.size;
    // 3 cliques no anúncio em 24 horas, de qualquer jeito que se conte
    let dia=0;for(let i=0,j=0;i<t.length;i++){while(t[i]-t[j]>864e5)j++;dia=Math.max(dia,i-j+1)}
    const repetido=cl>=3||dia>=3;
    return{ip:a.ip,cliques:Math.max(cl,a.hits?1:0),visitas:a.hits,robo:a.robo,ua:a.ua,repetido,dia,de:t[0]||null,ate:t[t.length-1]||null,ruim:a.robo||repetido};
  }).sort((x,y)=>(y.ruim-x.ruim)||(y.cliques-x.cliques));
  return{log:true,ips,visitas,cliques,google};
}

// junta 3+ IPv4 ruins da mesma faixa (mesmos 3 primeiros números) em 1.2.3.* -> lista pra colar, no máximo 500
export function listaExclusao(ips){
  const ruins=ips.filter(x=>x.ruim),F=new Map(),out=[];
  for(const x of ruins){const v4=/^(\d+\.\d+\.\d+)\.\d+$/.exec(x.ip);if(v4){const k=v4[1];F.set(k,(F.get(k)||[]).concat(x.ip))}else out.push(x.ip)}
  const faixas=[];
  for(const [k,L] of F){if(L.length>=3){out.unshift(k+'.*');faixas.push(k+'.*')}else out.push(...L)}
  return{lista:[...new Set(out)].slice(0,LIM_IP),faixas,passou:new Set(out).size>LIM_IP};
}

export function leituraLog(R){
  if(!R||!R.log)return null;
  const ruins=R.ips.filter(x=>x.ruim),clRuim=ruins.reduce((a,x)=>a+x.cliques,0);
  const {lista,faixas,passou}=listaExclusao(R.ips);
  const cs=[];
  if(!R.cliques)cs.push(`O log tem ${R.visitas} ${R.visitas===1?'visita':'visitas'}, mas nenhuma veio de anúncio (sem gclid no endereço). Confere se a Marcação automática está ligada em Administrador → Configurações da conta, e se o log é do período em que a campanha rodou.`);
  else if(!ruins.length)cs.push(`${R.cliques} ${R.cliques===1?'clique':'cliques'} de anúncio no log, e nenhum IP clicou 3 vezes ou se disse robô. Não tem o que excluir: o gasto está indo pra gente de verdade.`);
  else{
    const pc=Math.round(clRuim/R.cliques*1000)/10;
    cs.push(`${ruins.length} ${ruins.length===1?'IP fez':'IPs fizeram'} ${clRuim} dos ${R.cliques} cliques de anúncio (${String(pc).replace('.',',')}%): ${ruins.filter(x=>x.repetido).length} clicando 3 vezes ou mais e ${ruins.filter(x=>x.robo).length} se dizendo robô ou ferramenta.`);
    cs.push(`Cola a lista em campanha → Configurações → Mais configurações → Exclusões de IP${faixas.length?` (${faixas.length===1?'a faixa':'as faixas'} com * ${faixas.length===1?'cobre':'cobrem'} vários IPs vizinhos)`:''}. O anúncio deixa de aparecer pra esses endereços; a página continua igual pra todo mundo.`);
    if(passou)cs.push(`Passou de ${LIM_IP}, o máximo do Google por campanha: a lista leva os ${LIM_IP} primeiros, que mais clicaram.`);
    if(pc<5)cs.push('É pouco do total. O Google já filtra boa parte e não cobra (coluna Cliques inválidos): excluir ajuda, mas não muda a conta do teste.');
  }
  if(R.google)cs.push(`${R.google} ${R.google===1?'visita veio':'visitas vieram'} do próprio Google (revisão do anúncio). Esses ficam de fora da lista sempre: a página tem que abrir igual pra eles.`);
  const top=R.ips[0];
  if(R.cliques>=20&&top&&top.cliques/R.cliques>.5)cs.push(`Mais da metade dos cliques aparece com o mesmo IP (${top.ip}). Se o site passa pela Cloudflare ou outro proxy, o log mostra o IP dele, não o da pessoa: aí não exclui, liga o IP real do visitante no painel da hospedagem antes.`);
  if(ruins.length)cs.push('IP de celular muda e é dividido entre muita gente. Exclui o que está na lista e não a operadora inteira; e nunca usa script que mostra página diferente pra robô, que é cloaking.');
  return{ruins,lista,faixas,cs,cliques:R.cliques,visitas:R.visitas};
}

const hora=t=>t?new Date(t).toISOString().slice(0,16).replace('T',' '):'';
export function ipsH(L,esc){
  if(!L)return'';
  return`<div class="pseg pip"><p><b>🛡 Filtro de clique ruim</b>${L.lista.length?` <button type="button" class="kbtn" data-cp="${esc(L.lista.join('\n'))}">copiar ${L.lista.length} pra excluir</button>`:''}</p>
   ${L.ruins.length?`<table class="pdec"><tr><th>IP</th><th>cliques no anúncio</th><th>por quê</th><th>quando (UTC)</th></tr>${L.ruins.slice(0,12).map(x=>`<tr><td>${esc(x.ip)}</td><td class="n">${x.cliques}</td><td>${esc([x.repetido?`${Math.max(x.cliques,x.dia)} cliques`+(x.dia>=3?' em 24 h':''):'',x.robo?'diz ser robô':''].filter(Boolean).join(' · '))}</td><td>${esc(hora(x.de))}${x.ate&&x.ate!==x.de?` a ${esc(hora(x.ate).slice(11))}`:''}</td></tr>`).join('')}</table>${L.ruins.length>12?`<p class="cnote">Mostrando 12 de ${L.ruins.length}; a lista copiada leva todos.</p>`:''}`:''}
   <ul class="pseg-c">${L.cs.map(c=>`<li>${esc(c)}</li>`).join('')}</ul></div>`;
}
