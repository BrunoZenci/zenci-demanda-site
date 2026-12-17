// Plano de 30 dias do afiliado novo: o que fazer em cada fase do teste de um produto, ligado ao Piloto e ao Gestor.
// Fases: antes de ligar (conta verificada, página, ponte, trava), 1-3 aprender sem mexer, 4-7 primeira leitura,
// 8-14 primeira decisão, 15-21 afinar (uma mudança por vez), 22-30 escalar. Fonte do roteiro: clickbank.com/blog
// (affiliate marketing with Google Ads: comece pequeno, deixe o Google aprender, otimize pelos dados, depois escale)
// e a régua do próprio Piloto. A data em que ligou a campanha fica só no navegador (zs_piloto[n].ini).
// faseDe e icsDe não mexem na tela: dá pra testar fora do navegador.

export const FASES=[
  {de:0,ate:0,t:'Antes de ligar',it:['Conta do Google Ads com a verificação do anunciante concluída: conta nova sem ela costuma aparecer pouco','Página de review no ar e o link de afiliado testado até o checkout (passo 1)','Ação de conversão "Venda afiliado" criada (passo 2)','Trava de prejuízo, país e lance marcados (passo 3)'],ok:'Ligou a campanha? Põe a data aqui em cima.'},
  {de:1,ate:3,t:'Dias 1 a 3: deixa o Google aprender',it:['Não mexe em lance, palavra nem anúncio','Confere 1 vez por dia se a campanha gasta e aparece (impressões e cliques)','Anúncio reprovado ou quase sem impressão? Abre o 🛟 Socorro'],ok:'Segue quando já teve cliques.'},
  {de:4,ate:7,t:'Dias 4 a 7: primeira leitura',it:['Sobe os relatórios de Palavras e de Termos de pesquisa no passo 4','Põe as negativas que o ZenSpy marcar','Pausa só a palavra que a ordem do dia mandar'],ok:'Segue com uns 100 cliques ou 2 metas gastas.'},
  {de:8,ate:14,t:'Dias 8 a 14: primeira decisão',it:['Sem venda e com 3 metas gastas: pausa o produto e abre o próximo','Com venda: deixa rodar e faz só o que a ordem do dia mandar','Com clique e sem venda: abre o "Por que não vendi?" que aparece no resultado'],ok:'Segue quando a ordem do dia disser manter, escalar ou pausar.'},
  {de:15,ate:21,t:'Dias 15 a 21: afinar',it:['Uma mudança por vez, com 3 dias de espera entre elas','Os termos que venderam viram palavra em [exata]','Página: testa a ordem A/B quando já tem venda chegando'],ok:'Segue com o custo por venda dentro da meta.'},
  {de:22,ate:30,t:'Dias 22 a 30: escalar',it:['3 dias seguidos dentro da meta: sobe o orçamento até 20% e espera 3 dias','Monta a campanha do próximo país','Passa pro CPA desejado quando a linha 🎯 Lance mandar'],ok:'No dia 30, decide a próxima rodada: manter, cortar ou escalar.'}
];
const dataOk=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(Date.parse(s+'T00:00:00Z'));
const somar=(iso,d)=>new Date(Date.parse(iso+'T00:00:00Z')+d*864e5).toISOString().slice(0,10);
export const entre=(a,b)=>Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/864e5);

// ini: 'AAAA-MM-DD' em que ligou; hoje: idem; p: passos do Piloto; ordem: {c,em} da última ordem do dia
export function faseDe({ini,hoje,p=[],ordem=null}){
  const tem=dataOk(ini)&&dataOk(hoje);
  const dia=tem?Math.max(0,entre(ini,hoje)+1):0;
  let i=0;for(let k=1;k<FASES.length;k++)if(dia>=FASES[k].de)i=k;
  const fim=dia>30;
  const feito=i===0?[null,!!p[0],!!p[1],!!p[2]]:null;   // a verificação da conta o ZenSpy não vê
  let aviso='';
  if(ordem&&ordem.c==='p'&&dia>=4)aviso='A última ordem do dia mandou pausar. Se foi o produto, o plano dele acaba aqui: abre o próximo e começa de novo no dia 1.';
  else if(ordem&&ordem.c==='e'&&dia>=4&&i<5)aviso='A ordem do dia já deixou escalar: pode adiantar a fase de escalar.';
  else if(i>=2&&!ordem)aviso='Ainda não tem leitura do relatório: faz a primeira leitura no passo 4 antes de decidir qualquer coisa.';
  else if(fim)aviso='Os 30 dias passaram. Com venda dentro da meta, segue escalando; sem venda, a régua já manda pausar.';
  return{dia,i,fim,feito,aviso,datas:tem?FASES.map(f=>f.de?somar(ini,f.de-1):null):[]};
}

// .ics com um lembrete de dia inteiro no começo de cada fase (abre no Google Agenda, Apple e Outlook)
const icsTxt=s=>String(s).replace(/[\\;,]/g,m=>'\\'+m).replace(/\r?\n/g,'\\n');
export function icsDe(n,ini){
  if(!dataOk(ini))return'';
  const tira=s=>s.replace(/-/g,''),agora=new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d+/,'');
  const ev=FASES.slice(1).map((f,k)=>{const d=somar(ini,f.de-1);
    return['BEGIN:VEVENT',`UID:zenspy-${tira(ini)}-${k}-${icsTxt(n).replace(/[^\w]/g,'').slice(0,30)}@zenspy.tech`,`DTSTAMP:${agora}`,`DTSTART;VALUE=DATE:${tira(d)}`,`DTEND;VALUE=DATE:${tira(somar(d,1))}`,
      `SUMMARY:${icsTxt(`ZenSpy · ${n} · ${f.t}`)}`,`DESCRIPTION:${icsTxt(f.it.join('\n'))}`,'END:VEVENT'].join('\r\n')});
  return['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//ZenSpy//Plano de 30 dias//PT','CALSCALE:GREGORIAN',...ev,'END:VCALENDAR'].join('\r\n')+'\r\n';
}

// html (esc vem de quem chama)
export function trintaH(R,ini,esc,hoje){
  const br=iso=>iso?`${iso.slice(8)}/${iso.slice(5,7)}`:'';
  const li=FASES.map((f,k)=>{
    const st=k<R.i?'ok':k===R.i?'ag':'';
    const its=f.it.map((t,j)=>`<li>${R.feito&&k===0&&R.feito[j]?'✓ ':''}${esc(t)}</li>`).join('');
    return`<li class="${st}"><b>${k===R.i?'👉 ':k<R.i?'✓ ':''}${esc(f.t)}</b>${R.datas[k]?` <small>a partir de ${br(R.datas[k])}</small>`:''}${k===R.i?`<ul>${its}</ul><small>${esc(f.ok)}</small>`:''}</li>`}).join('');
  return`<details class="ptrinta"${R.dia?' open':''}><summary><b>📅 Plano de 30 dias</b>${R.dia?`: dia ${R.dia}${R.fim?' (passou dos 30)':''}`:': o que fazer em cada fase'}</summary>
   <div class="convg"><label>Dia em que liguei a campanha<input id="pIni" type="date" max="${esc(hoje)}" value="${ini?esc(ini):''}"></label></div>
   ${R.aviso?`<p class="cnote ptav">${esc(R.aviso)}</p>`:''}
   <ol class="ptl">${li}</ol>
   ${R.dia?'<p class="kcsv"><button type="button" class="kbtn" id="pIcs">📅 pôr os lembretes no meu calendário</button></p>':''}
   <p class="cnote">É um roteiro, não regra: a ordem do dia manda mais que a data. A data fica só neste navegador.</p></details>`;
}
