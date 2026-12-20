// Rede, aparelho e local: o Piloto lê os relatórios segmentados do Google Ads e diz se corta parceiros de pesquisa,
// um aparelho ou um local. O afiliado baixa Campanhas com Segmento → Rede (com parceiros de pesquisa) ou
// Segmento → Dispositivo, e a tela Locais (onde estavam as pessoas). A decisão de cada linha é a mesma régua do Piloto
// (a função decidir vem de fora, pra este arquivo não depender do piloto.js); aqui ficam só a leitura e os conselhos.
// Fontes: ajuda do Google Ads sobre parceiros de pesquisa, ajustes de lance por dispositivo (com lance automático
// só o -100% vale) e opções de local (Presença x Presença ou interesse).
// Horário e dia da semana: Segmento → Tempo → Hora do dia ou Dia da semana. O relatório e a Programação de anúncios
// seguem o fuso da conta (support.google.com/google-ads/answer/6372656), que pra afiliado brasileiro quase nunca é o
// do país do teste; o ZenSpy junta as horas em 4 faixas já na hora de lá. Lance inteligente ignora ajuste de lance por
// horário, mas respeita a programação (answer/2732132). Com menos de 30 vendas, não manda cortar horário.
import {lerCsv,numero} from './conversoes.js?v=10';

const tira=s=>String(s||'').toLowerCase().replace(/^\uFEFF/,'').replace(/["']/g,'').replace(/\s+/g,' ').trim();
const RX={
  rede:/^(network \(with search partners\)|network|ad network type( 1)?|rede \(com parceiros de pesquisa\)|rede|tipo de rede( 1)?)$/,
  aparelho:/^(device|dispositivo|aparelho)$/,
  hora:/^(hour of (the )?day|hour|hora do dia|hora)$/,
  dia:/^(day of (the )?week|dia da semana)$/,
  local:/^(country\/territory|país\/território|country|país|location|local|localização|matched location|local correspondente|city|cidade|region|região|state|estado|metro area|área metropolitana)( \((user location|physical location|local do usuário|local físico)\))?$/,
  cliques:/^(clicks|cliques)$/,
  custo:/^(cost|custo)$/,
  conv:/^(conversions|conversões|conv\.)$/,
  moeda:/^(currency code|currency|código da moeda|moeda)$/,
  // clique inválido: colunas de campanha (Cliques inválidos) ou o relatório de créditos por atividade inválida
  inval:/^(invalid clicks|cliques inválidos)$/,
  cred:/^(credited clicks|cliques creditados)$/,
  credv:/^(credited amount|valor creditado|valor do crédito|valor creditado \(.*\))$/,
};
// -> {seg:true, tipo:'rede'|'aparelho'|'local'|'hora'|'dia', nivel:'pais'|'regiao', linhas:[{seg,cliques,custo,vendas}], moeda} ou {erro}
export function lerSegmento(txt){
  txt=String(txt||'');
  const L0=txt.split(/\r?\n/);
  let h=-1,tipo='',col=-1;
  for(let i=0;i<Math.min(10,L0.length)&&h<0;i++){
    const t=(lerCsv(L0[i])[0]||[]).map(tira);
    if(!t.some(x=>RX.cliques.test(x))||!t.some(x=>RX.custo.test(x)))continue;
    for(const k of ['rede','aparelho','local','hora','dia']){const j=t.findIndex(x=>RX[k].test(x));if(j>=0){h=i;tipo=k;col=j;break}}
  }
  if(h<0)return lerInvalido(L0);
  const L=lerCsv(L0.slice(h).join('\n'));
  const cab=L[0].map(tira),ix=re=>cab.findIndex(x=>re.test(x));
  const c={cliques:ix(RX.cliques),custo:ix(RX.custo),conv:ix(RX.conv),moeda:ix(RX.moeda)};
  const nivel=tipo==='local'&&/^(country|país)/.test(cab[col])?'pais':'regiao';
  const n0=v=>{const x=numero(v);return Number.isFinite(x)?x:0};
  const M=new Map(),moedas=new Map();
  for(const r of L.slice(1)){
    const s=String(r[col]||'').trim();
    if(!s||s==='--'||/^total/i.test(s)||/^total/i.test(String(r[0]||'').trim()))continue;
    const m=c.moeda>=0?String(r[c.moeda]||'').trim().toUpperCase():'';if(m)moedas.set(m,(moedas.get(m)||0)+1);
    const k=s.toLowerCase();let a=M.get(k);if(!a){a={seg:s,cliques:0,custo:0,vendas:0};M.set(k,a)}
    a.cliques+=n0(r[c.cliques]);a.custo+=n0(r[c.custo]);a.vendas+=c.conv>=0?n0(r[c.conv]):0;
  }
  if(!M.size)return{erro:'O relatório segmentado não tem linhas.'};
  const moeda=[...moedas].sort((a,b)=>b[1]-a[1])[0]?.[0]||'';
  return{seg:true,tipo,nivel,linhas:[...M.values()].sort((a,b)=>b.custo-a.custo),moeda,temConv:c.conv>=0};
}

// relatório de campanhas com Cliques inválidos, ou o de créditos por atividade inválida -> {seg:true,tipo:'invalido',...}
function lerInvalido(L0){
  let h=-1,cab=[];
  for(let i=0;i<Math.min(10,L0.length);i++){
    const t=(lerCsv(L0[i])[0]||[]).map(tira);
    if(t.some(x=>RX.cliques.test(x)||RX.cred.test(x))&&t.some(x=>RX.inval.test(x)||RX.cred.test(x)||RX.credv.test(x))){h=i;cab=t;break}
  }
  if(h<0)return{erro:'Não achei coluna de rede, dispositivo, local, hora, dia da semana ou clique inválido.'};
  const L=lerCsv(L0.slice(h).join('\n')),ix=re=>cab.findIndex(x=>re.test(x));
  const c={cliques:ix(RX.cliques),custo:ix(RX.custo),inval:ix(RX.inval),cred:ix(RX.cred),credv:ix(RX.credv),moeda:ix(RX.moeda)};
  const n0=v=>{const x=numero(v);return Number.isFinite(x)?x:0};
  const T={cliques:0,custo:0,invalidos:0,creditados:0,credito:0};let moeda='',linhas=0;
  for(const r of L.slice(1)){
    if(!r.some(x=>String(x||'').trim())||r.some(x=>/^total/i.test(String(x||'').trim())))continue;
    linhas++;
    if(c.cliques>=0)T.cliques+=n0(r[c.cliques]);if(c.custo>=0)T.custo+=n0(r[c.custo]);
    if(c.inval>=0)T.invalidos+=n0(r[c.inval]);if(c.cred>=0)T.creditados+=n0(r[c.cred]);if(c.credv>=0)T.credito+=n0(r[c.credv]);
    if(!moeda&&c.moeda>=0)moeda=String(r[c.moeda]||'').trim().toUpperCase();
  }
  if(!linhas)return{erro:'O relatório de cliques inválidos não tem linhas.'};
  return{seg:true,tipo:'invalido',linhas:[],T,moeda,temInval:c.inval>=0,temCred:c.cred>=0||c.credv>=0};
}

export const ehParceiro=s=>/search partners|parceiros de pesquisa|search network partners/i.test(s);
export const ehDisplay=s=>/display/i.test(s);
const APARELHO=[['celular',/mobile|celular|smartphone|phone/i],['computador',/computer|desktop|computador/i],['tablet',/tablet/i],['tv',/\btv\b|tela de tv|connected tv/i]];
export const aparelhoDe=s=>(APARELHO.find(([,re])=>re.test(s))||['outro'])[0];
const NOME_AP={celular:'celulares',computador:'computadores',tablet:'tablets',tv:'telas de TV',outro:'outros aparelhos'};
// nomes do país do teste em inglês e português, pra achar no relatório de locais
export function nomesPais(cc){
  const out=[];
  for(const l of ['en','pt-BR'])try{out.push(new Intl.DisplayNames([l],{type:'region'}).of(cc))}catch(e){}
  if(cc==='US')out.push('USA','EUA');if(cc==='GB')out.push('UK','United Kingdom','Reino Unido');
  return[...new Set(out.filter(Boolean).map(x=>x.toLowerCase()))];
}

// fuso de cada país do teste (nos EUA, o do leste, o mais populoso dos 4)
const FUSO={US:['America/New_York','no leste dos EUA'],GB:['Europe/London','no Reino Unido'],CA:['America/Toronto','no leste do Canadá'],AU:['Australia/Sydney','em Sydney'],NZ:['Pacific/Auckland','na Nova Zelândia'],IE:['Europe/Dublin','na Irlanda']};
// minutos que o fuso está à frente do UTC naquele momento (null se o navegador não conhece o fuso)
export function offMin(tz,d=new Date()){
  try{
    const p=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:tz,hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}).formatToParts(d).map(x=>[x.type,x.value]));
    const u=Date.UTC(+p.year,+p.month-1,+p.day,+p.hour%24,+p.minute),z=Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate(),d.getUTCHours(),d.getUTCMinutes());
    return Math.round((u-z)/6e4);
  }catch(e){return null}
}
// quantas horas o país do teste está à frente da conta (negativo: atrás)
export function difHoras(tzConta,cc,d){
  const a=offMin(tzConta||'UTC',d),b=offMin((FUSO[cc]||FUSO.US)[0],d);
  return a==null||b==null?0:Math.round((b-a)/60);
}
const FAIXAS=[['Madrugada',0],['Manhã',6],['Tarde',12],['Noite',18]];
const DIAS=[[/^(monday|mon|segunda)/i,0],[/^(tuesday|tue|terça|terca)/i,1],[/^(wednesday|wed|quarta)/i,2],[/^(thursday|thu|quinta)/i,3],[/^(friday|fri|sexta)/i,4],[/^(saturday|sat|sábado|sabado)/i,5],[/^(sunday|sun|domingo)/i,6]];
const diaIx=s=>{const d=DIAS.find(([re])=>re.test(String(s).trim()));return d?d[1]:9};
const h24=x=>((x%24)+24)%24;

// R: lista de relatórios de lerSegmento; o: {com, cot, cc, decidir, meta, tzConta}
// -> [{tipo, linhas:[{...,dec}], conselhos:[texto]}]
export function lerSegmentos(R,o){
  const us=o.us||(v=>'US$ '+v.toFixed(2)),meta=o.meta,cot=o.cot||1;
  return(R||[]).map(r=>{
    if(r.tipo==='invalido'){
      const T=r.T,cs=[],tx=T.invalidos/((T.cliques+T.invalidos)||1);
      if(r.temInval){
        cs.push(T.invalidos?`${T.invalidos} ${T.invalidos===1?'clique inválido':'cliques inválidos'} (${Math.round(tx*1000)/10}% de todos os cliques). O Google filtrou e não cobrou esses: o custo do relatório já vem sem eles. Clique repetido de concorrente ou de robô entra aqui.`:'Nenhum clique inválido no período.');
        if(tx>=.2)cs.push('Passa de 1 em cada 5 cliques. Confere se a campanha está só na Pesquisa Google (sem parceiros de pesquisa nem Display) e com Presença no local: é por onde clique ruim costuma entrar. Se seguir alto, dá pra pedir uma análise ao suporte do Google.');
      }
      if(r.temCred)cs.push(T.credito||T.creditados?`Depois da fatura, o Google ainda devolveu ${us(T.credito/cot)}${T.creditados?` por ${T.creditados} ${T.creditados===1?'clique':'cliques'}`:''} como crédito por atividade inválida. Esse dinheiro volta na conta, às vezes num mês seguinte.`:'Sem crédito por atividade inválida no período.');
      cs.push('Com a ponte de conversões ligada, a régua do ZenSpy olha custo por venda: clique inválido que passou só pesa se o custo por venda subir.');
      return{tipo:'invalido',linhas:[],conselhos:cs,T};
    }
    let base=r.linhas,dif=0;
    if(r.tipo==='hora'){
      // junta as 24 horas em 4 faixas, já na hora do país do teste
      dif=difHoras(o.tzConta,o.cc||'US');
      base=FAIXAS.map(([nm,ini])=>{
        const a=h24(ini-dif),b=h24(ini+6-dif);
        const F={seg:`${nm} (${ini}h a ${ini+5}h${dif?' lá':''})`,faixa:nm.toLowerCase(),ini,a,b,cliques:0,custo:0,vendas:0};
        for(const x of r.linhas){const hc=parseInt(x.seg,10);if(!Number.isFinite(hc))continue;const hp=h24(hc+dif);if(hp>=ini&&hp<ini+6){F.cliques+=x.cliques;F.custo+=x.custo;F.vendas+=x.vendas}}
        return F;
      });
    }
    if(r.tipo==='dia')base=[...r.linhas].sort((x,y)=>diaIx(x.seg)-diaIx(y.seg));
    const linhas=base.map(x=>{const k={...x,custo:x.custo/cot};return{...k,dec:o.decidir(k,o.com)}});
    const cs=[];let excluir=[];const soma=f=>linhas.filter(f).reduce((a,x)=>({custo:a.custo+x.custo,vendas:a.vendas+x.vendas,cliques:a.cliques+x.cliques}),{custo:0,vendas:0,cliques:0});
    if(r.tipo==='rede'){
      const P=soma(x=>ehParceiro(x.seg)),D=soma(x=>ehDisplay(x.seg)&&!ehParceiro(x.seg)),G=soma(x=>!ehParceiro(x.seg)&&!ehDisplay(x.seg));
      if(D.custo>0)cs.push(`A campanha também apareceu na Rede de Display (${us(D.custo)}${D.vendas?`, ${D.vendas} venda${D.vendas>1?'s':''}`:', sem venda'}). Pra fundo de funil é só Pesquisa: em Configurações → Redes, desmarca Rede de Display.`);
      if(P.cliques||P.custo){
        const cpaP=P.vendas?P.custo/P.vendas:0,cpaG=G.vendas?G.custo/G.vendas:0;
        if(!P.vendas&&P.custo>=2*meta)cs.push(`Os parceiros de pesquisa gastaram ${us(P.custo)} sem venda${G.vendas?`, enquanto a Pesquisa Google vendeu ${G.vendas}`:''}. Desmarca Parceiros de pesquisa em Configurações → Redes.`);
        else if(P.vendas&&cpaP>o.com)cs.push(`Nos parceiros de pesquisa cada venda saiu por ${us(cpaP)}, acima da comissão. Desmarca Parceiros de pesquisa em Configurações → Redes.`);
        else if(P.vendas&&cpaG&&cpaP>cpaG*1.5)cs.push(`Os parceiros vendem (${us(cpaP)} por venda), mas bem mais caro que a Pesquisa Google (${us(cpaG)}). Pode manter, mas se o orçamento for curto, desmarca eles e deixa a verba na Pesquisa Google.`);
        else if(P.vendas)cs.push(`Os parceiros de pesquisa vendem dentro da conta (${us(cpaP)} por venda): pode deixar ligado.`);
        else cs.push(`Os parceiros de pesquisa gastaram ${us(P.custo)} e ainda não venderam. Pouco dado: olha de novo quando chegarem a ${us(2*meta)}.`);
      }else cs.push('Só Pesquisa Google no relatório: os parceiros de pesquisa já estão desligados ou não gastaram.');
    }
    if(r.tipo==='aparelho'){
      const vende=linhas.filter(x=>x.vendas>0);
      const corta=linhas.filter(x=>x.dec[0]==='p');
      for(const x of corta){
        const nm=NOME_AP[aparelhoDe(x.seg)];
        cs.push(vende.length&&!vende.includes(x)
          ?`Em ${nm} foram ${us(x.custo)} ${x.vendas?`e cada venda saiu por ${us(x.custo/x.vendas)}`:'sem venda'}, enquanto ${vende.map(v=>NOME_AP[aparelhoDe(v.seg)]).join(' e ')} ${vende.length>1?'venderam':'vendeu'}. Põe ajuste de lance de −100% em ${nm} (campanha → Dispositivos).`
          :`Em ${nm} foram ${us(x.custo)}${x.vendas?`, cada venda por ${us(x.custo/x.vendas)}`:' sem venda'}. Como nenhum aparelho vende bem, o problema não parece ser o aparelho: olha a página e os termos primeiro.`);
      }
      if(!corta.length){const top=[...vende].sort((a,b)=>b.vendas-a.vendas)[0];cs.push(top?`Nenhum aparelho passou da régua de corte. Quem mais vendeu: ${NOME_AP[aparelhoDe(top.seg)]} (${top.vendas}).`:'Nenhum aparelho gastou o bastante pra cortar ainda.')}
      cs.push('Com CPA desejado ou Maximizar conversões, o Google ignora ajuste de lance por aparelho, menos o −100%, que tira o aparelho da campanha.');
    }
    if(r.tipo==='local'){
      const nomes=nomesPais(o.cc||'US'),dentro=x=>nomes.some(nm=>x.seg.toLowerCase().includes(nm));
      const fora=linhas.filter(x=>!dentro(x));const F=fora.reduce((a,x)=>({custo:a.custo+x.custo,vendas:a.vendas+x.vendas}),{custo:0,vendas:0});
      if(fora.length&&F.custo>0)cs.push(`${us(F.custo)} foram gastos fora do país da campanha (${fora.slice(0,3).map(x=>x.seg).join(', ')}${fora.length>3?'…':''})${F.vendas?`, com ${F.vendas} venda${F.vendas>1?'s':''}`:', sem venda'}. Em Configurações → Locais → Opções de local, escolhe “Presença: pessoas no local ou que estão regularmente nele”.`);
      if(r.nivel==='regiao'){
        const corta=linhas.filter(x=>dentro(x)&&x.dec[0]==='p');
        if(corta.length)cs.push(`Gastaram sem dar conta: ${corta.slice(0,3).map(x=>`${x.seg} (${us(x.custo)})`).join(', ')}. Dá pra excluir esse${corta.length>1?'s':''} local${corta.length>1?'is':''} em Configurações → Locais, se o resto do país vender.`);
      }
      if(!cs.length)cs.push('Todo o gasto ficou no país da campanha e nenhum local passou da régua de corte.');
      // lista pronta pra Locais em massa: fora do país sem venda e, dentro, o que passou da régua de corte
      excluir=[...fora.filter(x=>!x.vendas&&x.custo>0),...(r.nivel==='regiao'?linhas.filter(x=>dentro(x)&&x.dec[0]==='p'):[])].map(x=>x.seg);
      if(excluir.length)cs.push('Pra excluir de uma vez: copia a lista e cola em campanha → Locais → Pesquisa avançada → Locais em massa, escolhendo Excluir. Confere no mapa antes de salvar: nome de cidade repetido em outro estado aparece pra escolher.');
    }
    if(r.tipo==='hora'||r.tipo==='dia'){
      const V=linhas.reduce((a,x)=>a+x.vendas,0),hora=r.tipo==='hora',onde=(FUSO[o.cc]||FUSO.US)[1];
      if(hora&&dif)cs.push(`O relatório e a Programação de anúncios usam o fuso da conta${o.tzConta?` (${o.tzConta}, o deste aparelho; se a conta foi criada em outro fuso, vê em Administrador → Configurações da conta)`:''}. ${onde[0].toUpperCase()+onde.slice(1)} é ${Math.abs(dif)}h ${dif>0?'mais tarde':'mais cedo'}: 12h da conta são ${h24(12+dif)}h lá. A tabela já está na hora de lá.`);
      if(V<30){
        cs.push(`Com ${V} venda${V===1?'':'s'} no período, a diferença entre ${hora?'horários':'dias'} ainda é acaso. Deixa ${hora?'as 24 horas':'todos os dias'} ligad${hora?'as':'os'} e olha de novo com 30 vendas.`);
        const g=[...linhas].filter(x=>!x.vendas&&x.custo>0).sort((a,b)=>b.custo-a.custo)[0];
        if(g&&linhas.some(x=>x.vendas))cs.push(`${hora?g.faixa[0].toUpperCase()+g.faixa.slice(1)+' foi a faixa':g.seg+' foi o dia'} que mais gastou sem venda (${us(g.custo)}). Só anota: ainda não é motivo pra cortar.`);
      }else{
        const vende=linhas.filter(x=>x.vendas>0),corta=linhas.filter(x=>x.dec[0]==='p'&&vende.some(v=>v!==x));
        for(const x of corta.slice(0,2))cs.push(hora
          ?`${x.faixa[0].toUpperCase()+x.faixa.slice(1)} gastou ${us(x.custo)}${x.vendas?` e cada venda saiu por ${us(x.custo/x.vendas)}`:' sem venda'}. Dá pra tirar essa faixa em campanha → Programação de anúncios: das ${x.a}h às ${x.b}h no fuso da conta.`
          :`${x.seg} gastou ${us(x.custo)}${x.vendas?` e cada venda saiu por ${us(x.custo/x.vendas)}`:' sem venda'}. Dá pra tirar esse dia em campanha → Programação de anúncios.`);
        if(!corta.length)cs.push(`Nenhum${hora?'a faixa':' dia'} passou da régua de corte: deixa ${hora?'as 24 horas':'a semana toda'}.`);
        if(!hora&&Math.abs(difHoras(o.tzConta,o.cc||'US'))>=3)cs.push('Perto da meia-noite, o dia da conta e o dia de lá não batem: confere o Hora do dia antes de tirar um dia.');
      }
      if(hora)cs.push('A venda entra na hora do clique, não na hora da compra: quem clica à noite e compra de manhã conta na noite.');
      if(hora||!R.some(y=>y.tipo==='hora'))cs.push('Com CPA desejado ou Maximizar conversões, o Google já muda o lance por hora sozinho e ignora ajuste de lance por horário. Só ligar e desligar horários na Programação é respeitado.');
    }
    return{tipo:r.tipo,nivel:r.nivel,linhas,conselhos:cs,excluir};
  });
}

const TIT={rede:'Rede',aparelho:'Aparelho',local:'Local',hora:'Horário',dia:'Dia da semana',invalido:'Clique inválido'};
export function segH(L,esc,us,fmt=String){
  if(!L||!L.length)return'';
  const tempo=s=>s.tipo==='hora'||s.tipo==='dia';
  const tit=L.every(s=>s.tipo==='invalido')?'📡 Clique inválido':L.filter(s=>s.tipo!=='invalido').every(tempo)?'🕒 Horário e dia da semana':`📡 ${L.some(tempo)?'Rede, aparelho, local e horário':'Rede, aparelho e local'}`;
  return`<div class="pseg"><p><b>${tit}</b></p>${L.map(s=>s.tipo==='invalido'?`<p class="pseg-t">${TIT.invalido}</p><ul class="pseg-c">${s.conselhos.map(c=>`<li>${esc(c)}</li>`).join('')}</ul>`:`<p class="pseg-t">${TIT[s.tipo]}</p>
   <table class="pdec"><tr><th>${TIT[s.tipo]}</th><th>cliques</th><th>custo</th><th>vendas</th><th>régua</th></tr>${s.linhas.slice(0,12).map(x=>`<tr><td>${esc(x.seg)}</td><td class="n">${fmt(x.cliques)}</td><td class="n">${us(x.custo)}</td><td class="n">${fmt(x.vendas)}</td><td><span class="dz ${x.dec[0]}">${x.dec[1]}</span></td></tr>`).join('')}</table>
   <ul class="pseg-c">${s.conselhos.map(c=>`<li>${esc(c)}</li>`).join('')}</ul>${(s.excluir||[]).length?`<p class="kcsv"><button type="button" class="kbtn" data-cp="${esc(s.excluir.join('\n'))}">copiar ${s.excluir.length} ${s.excluir.length>1?'locais':'local'} pra excluir</button></p>`:''}`).join('')}</div>`;
}
