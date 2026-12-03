// Radio ZenSpy: musica original composta e tocada no navegador (Web Audio).
// Nao tem arquivo de musica: cada nota e gerada na hora. Nada de musica de terceiros e nada pesando no carregamento.
// Carregado so quando a pessoa liga o radio (import dinamico em radio.js).

const SEMI={C:0,'C#':1,D:2,'D#':3,E:4,F:5,'F#':6,G:7,'G#':8,A:9,'A#':10,B:11};
export const hz=n=>{const m=/^([A-G]#?)(-?\d)$/.exec(n);return 440*2**((SEMI[m[1]]+(+m[2]+1)*12-69)/12)};
const mel=(I,e,p,comp,t,s,inst,v)=>{if(e.melodia&&comp%8>=4)for(const[pp,n,d]of e.melodia[comp%4])if(pp===p)I[inst](t,hz(n),s*d,v)};

// ---------- estilos (cada estacao agenda o passo p, de 0 a 15, do compasso comp; s = duracao de 1/16) ----------
function lofi(I,p,comp,t,s,e){
  const[raiz,notas]=e.acordes[comp%4],fb=hz(raiz);
  const ts=t+(p%4===2?s*e.swing:p%2?s*e.swing*.5:0);   // balanco "arrastado" do lofi
  if(p===0||p===10||(p===7&&comp%2===0))I.bumbo(ts,p?.6:.75,{suave:true,bomba:.72});
  if(p===4||p===12)I.caixa(ts,.7,true);
  if(e.aro&&p===14&&comp%2===1)I.aro(ts,.45);
  if(p%2===0)I.chimbal(ts,p%4===0?.5:.85,false,true);
  if(p===0)I.baixoSuave(t,fb,s*9,.75);
  if(p===10)I.baixoSuave(ts,comp%2?fb*1.5:fb,s*5,.6);
  if(p===0)I.rhodes(t+.025,notas,s*15,1,1.25);
  if(p===8&&comp%2===1)I.rhodes(ts,notas.slice(-2),s*6,.5,1.25);
  mel(I,e,p,comp,ts,s,'piano',1.1);
}
function brisa(I,p,comp,t,s,e){
  const[raiz,notas]=e.acordes[comp%4],fb=hz(raiz)*2;
  if(p===0){I.pad(t,notas,s*16,1.1,true);I.baixoSuave(t,fb,s*15,.75)}
  if(p===8&&comp%2===1)I.baixoSuave(t,fb*1.5,s*7,.55);
  if(p%4===0){const ton=notas.map(hz);I.sino(t,ton[(p/4+comp)%ton.length]*2,s*7,.5)}
  if(p%2===0)I.shaker(t,p%4?.55:.3);
  if(p===0)I.bumbo(t,.35,{suave:true,bomba:.85});
  mel(I,e,p,comp,t,s,'sax',.75);
}
function synthpop(I,p,comp,t,s,e){
  const[raiz,notas]=e.acordes[comp%4],fb=hz(raiz);
  if(p===0||p===8||(p===10&&comp%2===0))I.bumbo(t,1,{bomba:.55});
  if(p===4||p===12){I.caixa(t,1);I.palma(t,.65)}
  if(p%4===2)I.chimbal(t,.9);else if(p%2===1)I.chimbal(t,.4);
  if(comp%8===7&&p>=12)I.tom(t,[200,165,135,110][p-12],.9);
  const b={0:fb,3:fb*2,6:fb,8:fb,11:fb*2,14:fb*1.5}[p];
  if(b)I.baixoFM(t,b,s*(p===14?2:1.6),p%8===0?1:.8);
  if(p===0)I.pad(t,notas,s*16,.5);
  if(p%4===2)I.rhodes(t,notas,s*1.3,.5,1.9);
  mel(I,e,p,comp,t,s,'lead',.9);
}
function disco(I,p,comp,t,s,e){
  const[raiz,notas]=e.acordes[comp%4],fb=hz(raiz);
  if(p%4===0)I.bumbo(t,1,{bomba:.6});
  if(p===4||p===12)I.palma(t,.9);
  if(p%4===2)I.chimbal(t,.75,true);else if(p%2===1)I.chimbal(t,.35);
  if(p%2===0)I.baixo(t,p%4?fb*2:fb,s*1.7,p%4?.75:1);
  if(p===7||p===15)I.baixo(t,fb,s*.8,.5);
  if(p===0)I.cordas(t,notas,s*16,.85);
  if(p===3||p===6||p===10||p===13)I.clav(t,notas.slice(-3).map(hz),s*.9,.8);
  mel(I,e,p,comp,t,s,'sax',.85);
}
function synthwave(I,p,comp,t,s,e){
  const[raiz,notas]=e.acordes[comp%4],volta=comp%8,fb=hz(raiz);
  const virada=volta===7&&p>=12;
  if(e.bat==='meio'){
    if(p===0||p===10)I.bumbo(t,p?.75:1);
    if(p===8)I.caixa(t);
    if(p%2===0)I.chimbal(t,p%4?.8:.45);
    if(virada&&p>=13)I.caixa(t,.35+.2*(p-13));
  }else{
    if(p%4===0)I.bumbo(t);
    if(p===4||p===12)I.caixa(t);
    if(virada&&p>12)I.caixa(t,.45+.2*(p-13));
    if(e.bat==='corrido')I.chimbal(t,p%4===2?1:.5,p===14&&comp%2===1);
    else if(p%4===2)I.chimbal(t,1,p===14&&comp%2===1);
    else if(p%2===1)I.chimbal(t,.35);
  }
  if(e.baixo==='oitavas'&&p%2===0)I.baixo(t,p%4?fb*2:fb,s*1.8);
  if(e.baixo==='galope')I.baixo(t,p%4===2?fb*2:fb,s*.9,p%4===0?1:.8);
  if(e.baixo==='longo'){if(p===0)I.baixo(t,fb,s*6);if(p===6)I.baixo(t,fb,s*2,.8);if(p===8)I.baixo(t,fb*1.5,s*4,.9);if(p===12)I.baixo(t,fb*2,s*4,.85)}
  if(p===0)I.pad(t,notas,s*16,e.bat==='meio'?1.1:1);
  const tons=[...notas.map(hz),...notas.map(n=>hz(n)*2)];
  if(e.arp==='sobe'){const ord=[0,1,2,3,4,5,4,3];I.pluck(t,tons[ord[p%8]%tons.length],s*.9,(p%4===0?1:.7)*(e.melodia&&volta>=4?.6:1))}
  if(e.arp==='lento'&&p%2===0){const ord=[0,1,2,3,4,3,2,1];I.pluck(t,tons[ord[(p/2)%8]%tons.length]*2,s*3,.8,'triangle')}
  if(e.arp==='pingue'){const i=Math.floor(p/2)%notas.length;I.pluck(t,hz(notas[i])*(p%2?4:2),s*.85,p%2?.55:.85)}
  mel(I,e,p,comp,t,s,'lead',1);
}

// ---------- estacoes ----------
// tom = filtro geral (lofi abafado), wobble = fita "tremendo" (cents), amb = fundo (vinil, chuva, mar),
// ganho = acerto de volume entre estacoes. Melodia: 4 compassos [passo, nota, duracao], toca nos compassos 5 a 8.
export const ESTACOES=[
  {id:'lofi-cafe',nome:'Lofi Café 87.7',sub:'lofi pra garimpar com calma',bpm:78,swing:.55,tom:6500,wobble:9,trem:.12,amb:'vinil',ganho:1.15,toque:lofi,
    acordes:[['F2',['F3','A3','C4','E4']],['E2',['E3','G3','B3','D4']],['D2',['D3','F3','A3','C4']],['C2',['E3','G3','B3','D4']]],
    melodia:[[[2,'A4',4],[6,'C5',2],[8,'E5',6],[14,'D5',2]],[[0,'B4',6],[8,'G4',4],[12,'E4',4]],
             [[2,'F4',2],[4,'A4',4],[8,'C5',6],[14,'A4',2]],[[0,'G4',8],[10,'E4',6]]]},
  {id:'lofi-chuva',nome:'Lofi na Chuva 92.1',sub:'lofi com chuva lá fora',bpm:72,swing:.6,tom:5500,wobble:12,trem:.1,amb:'chuva',aro:true,ganho:1.2,toque:lofi,
    acordes:[['A2',['C4','E4','G4','B4']],['D2',['F3','A3','C4','E4']],['G2',['F3','B3','D4','G4']],['C2',['E3','G3','B3','D4']]],
    melodia:[[[0,'E5',6],[6,'D5',2],[8,'C5',4],[12,'A4',4]],[[0,'F5',4],[4,'E5',4],[8,'C5',8]],
             [[2,'D5',4],[6,'B4',2],[8,'G4',6],[14,'A4',2]],[[0,'E5',8],[8,'G4',8]]]},
  {id:'brisa',nome:'Brisa 96.5',sub:'relax de fim de tarde',bpm:64,tom:9000,trem:.08,amb:'mar',ganho:1.1,toque:brisa,
    acordes:[['D2',['F#3','A3','C#4','E4']],['B1',['D3','F#3','A3','C#4']],['G1',['B3','D4','F#4','A4']],['A1',['C#4','E4','F#4','B4']]],
    melodia:[[[0,'F#4',8],[8,'A4',4],[12,'C#5',4]],[[0,'D5',10],[10,'B4',6]],[[0,'D5',6],[6,'B4',2],[8,'A4',8]],[[0,'E4',4],[4,'A4',4],[8,'C#5',8]]]},
  {id:'flamingo',nome:'Flamingo FM 89.9',sub:'synth-pop anos 80',bpm:112,ganho:1.6,toque:synthpop,
    acordes:[['C2',['E3','G3','C4']],['G1',['D3','G3','B3']],['A1',['E3','A3','C4']],['F1',['F3','A3','C4']]],
    melodia:[[[0,'E5',3],[3,'D5',1],[4,'C5',4],[8,'G5',6],[14,'E5',2]],[[0,'D5',6],[6,'B4',2],[8,'D5',4],[12,'G5',4]],
             [[0,'C5',4],[4,'E5',4],[8,'A5',6],[14,'G5',2]],[[0,'A5',6],[6,'G5',2],[8,'F5',4],[12,'C5',4]]]},
  {id:'boulevard',nome:'Boulevard 105.3',sub:'disco funk anos 80',bpm:118,ganho:1.1,toque:disco,
    acordes:[['A1',['C4','E4','G4','A4']],['D2',['C4','E4','F#4','A4']],['G1',['B3','D4','F#4','G4']],['E2',['B3','D4','E4','G4']]],
    melodia:[[[0,'E5',2],[2,'G5',2],[4,'A5',4],[8,'G5',2],[10,'E5',6]],[[0,'F#5',4],[4,'E5',2],[6,'D5',2],[8,'A4',8]],
             [[0,'B4',2],[2,'D5',2],[4,'F#5',6],[10,'E5',2],[12,'D5',4]],[[0,'G5',6],[6,'F#5',2],[8,'E5',8]]]},
  {id:'zen-fm',nome:'ZEN FM 98.3',sub:'synthwave pra garimpar',bpm:108,bat:'reto',baixo:'oitavas',arp:'sobe',ganho:1,toque:synthwave,
    acordes:[['A1',['A3','C4','E4']],['F1',['F3','A3','C4']],['C2',['G3','C4','E4']],['G1',['G3','B3','D4']]],
    melodia:[[[0,'E5',6],[6,'D5',2],[8,'C5',4],[12,'B4',4]],[[0,'C5',8],[8,'A4',6],[14,'C5',2]],
             [[0,'G4',4],[4,'C5',4],[8,'E5',6],[14,'D5',2]],[[0,'D5',6],[6,'B4',2],[8,'G4',8]]]},
  {id:'por-do-sol',nome:'Pôr do Sol 104',sub:'chill pra analisar',bpm:86,bat:'meio',baixo:'longo',arp:'lento',ganho:1,toque:synthwave,
    acordes:[['D2',['A3','C4','D4','F4']],['A#1',['A#3','D4','F4','A4']],['F1',['A3','C4','E4','F4']],['C2',['G3','C4','D4','E4']]]},
  {id:'neon-drive',nome:'Neon Drive 101',sub:'outrun pra escalar',bpm:118,bat:'corrido',baixo:'galope',arp:'pingue',ganho:1,toque:synthwave,
    acordes:[['E2',['E3','G3','B3']],['C2',['E3','G3','C4']],['G1',['D3','G3','B3']],['D2',['D3','F#3','A3']]],
    melodia:[[[0,'B4',4],[4,'E5',4],[8,'G5',6],[14,'F#5',2]],[[0,'E5',8],[8,'G5',4],[12,'E5',4]],
             [[0,'D5',4],[4,'B4',4],[8,'D5',6],[14,'E5',2]],[[0,'F#5',6],[6,'E5',2],[8,'D5',8]]]}
];

function impulso(ctx,seg){
  const n=Math.floor(ctx.sampleRate*seg),b=ctx.createBuffer(2,n,ctx.sampleRate);
  for(let c=0;c<2;c++){const d=b.getChannelData(c);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/n,2.4)}
  return b;
}
// fundos em loop (gerados uma vez): chiado de vinil, chuva e ondas do mar
function fundo(ctx,tipo){
  const sr=ctx.sampleRate,seg={vinil:4,chuva:6,mar:12}[tipo],n=Math.floor(sr*seg),b=ctx.createBuffer(2,n,sr);
  for(let c=0;c<2;c++){
    const d=b.getChannelData(c);let lp=0,lp2=0,cr=0;
    for(let i=0;i<n;i++){
      const w=Math.random()*2-1;
      if(tipo==='vinil'){
        lp+=(w-lp)*.25;let x=lp*.035;
        if(Math.random()<22/sr)cr=(Math.random()*.5+.1)*(Math.random()<.5?-1:1);
        if(Math.random()<1.5/sr)cr=(Math.random()*.6+.5)*(Math.random()<.5?-1:1);
        x+=cr;cr*=.88;d[i]=x;
      }else if(tipo==='chuva'){
        lp+=(w-lp)*.33;lp2+=(lp-lp2)*.02;let x=(lp-lp2)*.22;
        if(Math.random()<70/sr)cr=(Math.random()*.25+.05)*(Math.random()<.5?-1:1);
        x+=cr*Math.sin(i*.9);cr*=.93;d[i]=x;
      }else{
        const fase=(i/n)*2,onda=Math.pow(Math.sin(Math.PI*(fase%1)),2);   // 2 ondas por volta, emenda sem estalo
        lp+=(w-lp)*(.03+.1*onda);d[i]=lp*(.15+.75*onda)+w*.012*onda;
      }
    }
  }
  return b;
}

// ---------- instrumentos e mixagem (AudioContext ao vivo ou OfflineAudioContext no teste) ----------
export function criarMotor(ctx){
  const saida=ctx.createDynamicsCompressor();
  saida.threshold.value=-18;saida.knee.value=12;saida.ratio.value=3.5;saida.attack.value=.004;saida.release.value=.22;
  saida.connect(ctx.destination);
  const hp=ctx.createBiquadFilter();hp.type='highpass';hp.frequency.value=38;hp.connect(saida);
  const tom=ctx.createBiquadFilter();tom.type='lowpass';tom.frequency.value=18000;tom.Q.value=.5;tom.connect(hp);
  const volume=ctx.createGain();volume.gain.value=0;volume.connect(tom);
  const rev=ctx.createConvolver();rev.buffer=impulso(ctx,2.6);
  const revG=ctx.createGain();revG.gain.value=.5;rev.connect(revG);revG.connect(volume);
  const eco=ctx.createDelay(2),ecoFb=ctx.createGain(),ecoLp=ctx.createBiquadFilter(),ecoG=ctx.createGain();
  ecoFb.gain.value=.34;ecoLp.type='lowpass';ecoLp.frequency.value=2600;ecoG.gain.value=.45;
  eco.connect(ecoLp);ecoLp.connect(ecoFb);ecoFb.connect(eco);ecoLp.connect(ecoG);ecoG.connect(volume);
  const duck=ctx.createGain();duck.connect(volume);   // baixo, pad e teclado abaixam em cada bumbo
  // teclado com tremolo (rhodes) e fita tremendo (lofi): dois osciladores lentos que ficam ligados
  const keysT=ctx.createGain();keysT.connect(duck);
  const trem=ctx.createOscillator(),tremG=ctx.createGain();trem.frequency.value=4.2;tremG.gain.value=0;trem.connect(tremG);tremG.connect(keysT.gain);trem.start(0);
  const wob=ctx.createOscillator(),wobG=ctx.createGain();wob.frequency.value=.45;wobG.gain.value=0;wob.connect(wobG);wob.start(0);
  const bus=(g,destino,r=0,e=0)=>{const n=ctx.createGain();n.gain.value=g;n.connect(destino);
    if(r){const x=ctx.createGain();x.gain.value=r;n.connect(x);x.connect(rev)}
    if(e){const x=ctx.createGain();x.gain.value=e;n.connect(x);x.connect(eco)}return n};
  const B={bat:bus(.5,volume,.08),hat:bus(.9,volume,.05),cx:bus(.9,volume,.6),baixo:bus(.42,duck),pad:bus(1.25,duck,.7),
    arp:bus(.85,volume,.3,.55),lead:bus(.8,volume,.35,.6),keys:bus(1.1,keysT,.35,.12)};
  const ruido=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);
  {const d=ruido.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}
  const fundos={};

  const env=(g,t,pico,ataque,fim)=>{g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(pico,t+ataque);g.gain.exponentialRampToValueAtTime(.0001,fim)};
  const osc=(tipo,f)=>{const o=ctx.createOscillator();o.type=tipo;o.frequency.value=f;return o};
  const filtro=(tipo,f,q=.7)=>{const x=ctx.createBiquadFilter();x.type=tipo;x.frequency.value=f;x.Q.value=q;return x};
  const toca=(nos,t,fim)=>{for(const o of nos){o.start(t);o.stop(fim)}};
  const fita=o=>{wobG.connect(o.detune);o.onended=()=>{try{wobG.disconnect(o.detune)}catch(e){}}};
  function ruidoCurto(t,v,tipo,freq,q,dur,destino){
    const n=ctx.createBufferSource(),f=filtro(tipo,freq,q),g=ctx.createGain();
    n.buffer=ruido;env(g,t,v,.002,t+dur);n.connect(f);f.connect(g);g.connect(destino);n.start(t,Math.random()*.6);n.stop(t+dur+.02);
  }
  const I={
    bumbo(t,v=1,o={}){
      const x=osc('sine',o.suave?120:165),g=ctx.createGain();
      x.frequency.setValueAtTime(o.suave?120:165,t);x.frequency.exponentialRampToValueAtTime(o.suave?48:54,t+(o.suave?.12:.09));
      env(g,t,.9*v,.003,t+(o.suave?.42:.3));x.connect(g);g.connect(B.bat);toca([x],t,t+.46);
      duck.gain.setValueAtTime(o.bomba??.4,t);duck.gain.linearRampToValueAtTime(1,t+.26);
    },
    caixa(t,v=1,lofi=false){
      if(lofi){ruidoCurto(t,.42*v,'bandpass',1400,.8,.24,B.cx);ruidoCurto(t,.1*v,'highpass',3000,.7,.08,B.cx)}
      else{ruidoCurto(t,.5*v,'bandpass',1900,.6,.2,B.cx);ruidoCurto(t,.22*v,'highpass',3500,.7,.11,B.cx)}
      const x=osc('triangle',lofi?185:215),g=ctx.createGain();
      x.frequency.setValueAtTime(lofi?185:215,t);x.frequency.exponentialRampToValueAtTime(155,t+.08);
      env(g,t,.3*v,.002,t+.12);x.connect(g);g.connect(B.cx);toca([x],t,t+.14);
    },
    aro(t,v=1){ruidoCurto(t,.3*v,'bandpass',2600,2,.05,B.cx);const x=osc('triangle',420),g=ctx.createGain();env(g,t,.18*v,.001,t+.05);x.connect(g);g.connect(B.cx);toca([x],t,t+.06)},
    palma(t,v=1){for(const d of[0,.011,.023])ruidoCurto(t+d,.35*v,'bandpass',1150,.9,d===.023?.16:.02,B.cx)},
    chimbal(t,v=1,aberto=false,lofi=false){
      if(lofi)ruidoCurto(t,.3*v,'bandpass',5800,.9,.05,B.hat);
      else ruidoCurto(t,.3*v,'highpass',6800,.7,aberto?.3:.055,B.hat);
    },
    shaker(t,v=1){const n=ctx.createBufferSource(),f=filtro('highpass',6000),g=ctx.createGain();n.buffer=ruido;
      g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.12*v,t+.03);g.gain.exponentialRampToValueAtTime(.0001,t+.11);
      n.connect(f);f.connect(g);g.connect(B.hat);n.start(t,Math.random()*.6);n.stop(t+.13)},
    tom(t,f,v=1){const x=osc('sine',f),g=ctx.createGain();x.frequency.setValueAtTime(f,t);x.frequency.exponentialRampToValueAtTime(f*.6,t+.3);
      env(g,t,.55*v,.003,t+.45);x.connect(g);g.connect(B.cx);toca([x],t,t+.5)},
    baixo(t,f,dur,v=1){
      const o1=osc('sawtooth',f),o2=osc('square',f),m=ctx.createGain(),lp=filtro('lowpass',320,4),g=ctx.createGain();
      o2.detune.value=-7;m.gain.value=.45;
      lp.frequency.setValueAtTime(320,t);lp.frequency.exponentialRampToValueAtTime(2200,t+.02);lp.frequency.exponentialRampToValueAtTime(700,t+Math.min(dur,.28));
      g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.5*v,t+.008);g.gain.setValueAtTime(.5*v,t+dur*.8);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
      o1.connect(lp);o2.connect(m);m.connect(lp);lp.connect(g);g.connect(B.baixo);toca([o1,o2],t,t+dur+.03);
    },
    baixoSuave(t,f,dur,v=1){
      const o1=osc('triangle',f),o2=osc('sine',f*2),m=ctx.createGain(),lp=filtro('lowpass',650),g=ctx.createGain();
      m.gain.value=.3;g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.62*v,t+.025);
      g.gain.setValueAtTime(.62*v,t+dur*.75);g.gain.linearRampToValueAtTime(.0001,t+dur+.1);
      o1.connect(lp);o2.connect(m);m.connect(lp);lp.connect(g);g.connect(B.baixo);toca([o1,o2],t,t+dur+.12);
    },
    baixoFM(t,f,dur,v=1){   // baixo "estalado" de teclado FM dos anos 80
      const c=osc('sine',f),mo=osc('sine',f),mg=ctx.createGain(),g=ctx.createGain(),sub=osc('sine',f),sg=ctx.createGain();
      mg.gain.setValueAtTime(f*4.5,t);mg.gain.exponentialRampToValueAtTime(f*.4,t+.09);mo.connect(mg);mg.connect(c.frequency);
      g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.42*v,t+.004);g.gain.exponentialRampToValueAtTime(.16*v,t+.18);
      g.gain.setValueAtTime(.16*v,t+Math.max(dur,.19));g.gain.exponentialRampToValueAtTime(.0001,t+Math.max(dur,.19)+.06);
      sg.gain.setValueAtTime(.0001,t);sg.gain.exponentialRampToValueAtTime(.25*v,t+.006);sg.gain.exponentialRampToValueAtTime(.0001,t+dur+.05);
      c.connect(g);sub.connect(sg);g.connect(B.baixo);sg.connect(B.baixo);toca([c,mo,sub],t,t+Math.max(dur,.19)+.08);
    },
    pad(t,notas,dur,v=1,macio=false){
      for(const n of notas)for(const d of[-9,9]){
        const o=osc('sawtooth',hz(n)),lp=filtro('lowpass',macio?700:1300,.8),g=ctx.createGain();
        o.detune.value=d;lp.frequency.setValueAtTime(macio?700:1300,t);lp.frequency.linearRampToValueAtTime(macio?1700:3400,t+dur*.6);
        const at=macio?Math.min(1.6,dur*.4):Math.min(.7,dur*.3);
        g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.045*v,t+at);g.gain.setValueAtTime(.045*v,t+dur);g.gain.linearRampToValueAtTime(.0001,t+dur+.6);
        o.connect(lp);lp.connect(g);g.connect(B.pad);toca([o],t,t+dur+.65);
      }
    },
    cordas(t,notas,dur,v=1){   // naipe de cordas de discoteca: agudo, entrada suave
      for(const n of notas)for(const d of[-12,0,12]){
        const o=osc('sawtooth',hz(n)*2),lp=filtro('lowpass',4800,.5),g=ctx.createGain();o.detune.value=d;
        g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.022*v,t+.28);g.gain.setValueAtTime(.022*v,t+dur*.9);g.gain.linearRampToValueAtTime(.0001,t+dur+.35);
        o.connect(lp);lp.connect(g);g.connect(B.pad);toca([o],t,t+dur+.4);
      }
    },
    pluck(t,f,dur,v=1,tipo='square'){
      const o=osc(tipo,f),lp=filtro('lowpass',6000),g=ctx.createGain();
      lp.frequency.setValueAtTime(6000,t);lp.frequency.exponentialRampToValueAtTime(1600,t+dur);
      env(g,t,.22*v,.005,t+dur);o.connect(lp);lp.connect(g);g.connect(B.arp);toca([o],t,t+dur+.02);
    },
    clav(t,freqs,dur,v=1){
      for(const f of freqs){const o=osc('square',f),o2=osc('sawtooth',f),bp=filtro('bandpass',1700,1.8),g=ctx.createGain();
        o2.detune.value=6;env(g,t,.13*v,.002,t+Math.min(dur,.16));o.connect(bp);o2.connect(bp);bp.connect(g);g.connect(B.arp);toca([o,o2],t,t+.2)}
    },
    sino(t,f,dur,v=1){   // sino FM, macio
      const c=osc('sine',f),mo=osc('sine',f*3.5),mg=ctx.createGain(),g=ctx.createGain(),fim=t+Math.max(dur,2.2);
      mg.gain.setValueAtTime(f*2.2,t);mg.gain.exponentialRampToValueAtTime(f*.15,t+1.2);mo.connect(mg);mg.connect(c.frequency);
      env(g,t,.12*v,.004,fim);c.connect(g);g.connect(B.arp);toca([c,mo],t,fim+.05);
    },
    rhodes(t,notas,dur,v=1,brilho=1){   // piano eletrico FM (o teclado do lofi e do synth-pop)
      const d=Math.max(dur,.71);
      for(const n of notas){
        const f=hz(n),c=osc('sine',f),mo=osc('sine',f),mg=ctx.createGain(),g=ctx.createGain();
        mg.gain.setValueAtTime(f*1.9*brilho,t);mg.gain.exponentialRampToValueAtTime(f*.22*brilho+1,t+.4);mo.connect(mg);mg.connect(c.frequency);
        fita(c);fita(mo);
        g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.085*v,t+.006);g.gain.exponentialRampToValueAtTime(.04*v,t+.7);
        g.gain.setValueAtTime(.04*v,t+d);g.gain.exponentialRampToValueAtTime(.0001,t+d+.45);
        c.connect(g);g.connect(B.keys);toca([c,mo],t,t+d+.5);
      }
    },
    piano(t,f,dur,v=1){
      const o1=osc('triangle',f),o2=osc('sine',f*2),m=ctx.createGain(),lp=filtro('lowpass',2600),g=ctx.createGain();
      m.gain.value=.35;fita(o1);fita(o2);const fim=t+Math.min(Math.max(dur*1.6,.5),2.4);
      env(g,t,.2*v,.005,fim);o1.connect(lp);o2.connect(m);m.connect(lp);lp.connect(g);g.connect(B.lead);toca([o1,o2],t,fim+.02);
    },
    lead(t,f,dur,v=1){
      const o=osc('sawtooth',f),o2=osc('sawtooth',f),vib=osc('sine',5.4),vg=ctx.createGain(),lp=filtro('lowpass',4200,1.6),g=ctx.createGain();
      o2.detune.value=11;vg.gain.setValueAtTime(0,t);vg.gain.linearRampToValueAtTime(f*.007,t+Math.min(dur,.5));
      vib.connect(vg);vg.connect(o.frequency);vg.connect(o2.frequency);
      g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.12*v,t+.04);g.gain.setValueAtTime(.12*v,t+dur*.85);g.gain.linearRampToValueAtTime(.0001,t+dur+.08);
      o.connect(lp);o2.connect(lp);lp.connect(g);g.connect(B.lead);toca([o,o2,vib],t,t+dur+.12);
    },
    sax(t,f,dur,v=1){   // "sax" de sintetizador: o som do por do sol de Miami nos anos 80
      const o=osc('sawtooth',f),o2=osc('square',f),vib=osc('sine',5.1),vg=ctx.createGain(),lp=filtro('lowpass',1200,1.4),bp=filtro('bandpass',1250,.8),m=ctx.createGain(),g=ctx.createGain();
      o.frequency.setValueAtTime(f*.97,t);o.frequency.exponentialRampToValueAtTime(f,t+.07);o2.frequency.setValueAtTime(f*.97,t);o2.frequency.exponentialRampToValueAtTime(f,t+.07);
      o2.detune.value=5;m.gain.value=.35;
      vg.gain.setValueAtTime(0,t);vg.gain.setValueAtTime(0,t+.25);vg.gain.linearRampToValueAtTime(f*.01,t+Math.max(.3,dur*.6));
      vib.connect(vg);vg.connect(o.frequency);vg.connect(o2.frequency);
      lp.frequency.setValueAtTime(1000,t);lp.frequency.linearRampToValueAtTime(2800,t+.09);lp.frequency.linearRampToValueAtTime(2000,t+Math.max(dur,.1));
      g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.16*v,t+.07);g.gain.setValueAtTime(.15*v,t+Math.max(dur*.85,.08));g.gain.linearRampToValueAtTime(.0001,t+dur+.12);
      o.connect(lp);o2.connect(m);m.connect(lp);lp.connect(bp);lp.connect(g);bp.connect(g);g.connect(B.lead);
      ruidoCurto(t,.025*v,'bandpass',1800,1.2,Math.min(dur,.25),B.lead);
      toca([o,o2,vib],t,t+dur+.15);
    }
  };

  // jeito da estacao: filtro geral, fita e tremolo (a partir do tempo t)
  function estilo(e,t){
    tom.frequency.setValueAtTime(e.tom||18000,t);
    wobG.gain.setValueAtTime(e.wobble||0,t);
    tremG.gain.setValueAtTime(e.trem||0,t);
  }
  // fundo em loop (vinil, chuva, mar); devolve como parar
  function ambiente(tipo,t){
    if(!tipo)return{parar(){}};
    const buf=fundos[tipo]||(fundos[tipo]=fundo(ctx,tipo)),src=ctx.createBufferSource(),g=ctx.createGain(),alvo={vinil:.55,chuva:.5,mar:.45}[tipo];
    src.buffer=buf;src.loop=true;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(alvo,t+1.5);
    src.connect(g);g.connect(volume);src.start(t);
    return{parar(t2){g.gain.cancelScheduledValues(t2);g.gain.setValueAtTime(alvo,t2);g.gain.linearRampToValueAtTime(.0001,t2+.3);src.stop(t2+.35)}};
  }
  const agendar=(e,passo,t)=>e.toque(I,passo%16,Math.floor(passo/16),t,60/e.bpm/4,e);
  function chiado(t){
    const n=ctx.createBufferSource(),f=filtro('bandpass',300,1.4),g=ctx.createGain();
    n.buffer=ruido;f.frequency.setValueAtTime(300,t);f.frequency.exponentialRampToValueAtTime(3400,t+.22);f.frequency.exponentialRampToValueAtTime(900,t+.45);
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.2,t+.04);g.gain.exponentialRampToValueAtTime(.0001,t+.48);
    n.connect(f);f.connect(g);g.connect(saida);n.start(t);n.stop(t+.5);
  }
  return{volume,agendar,chiado,estilo,ambiente};
}

export const NIVEL=.42;
// Teste fora do ar: agenda a estacao i inteira por "seg" segundos num OfflineAudioContext.
export function renderizar(ctx,i,seg){
  const m=criarMotor(ctx),e=ESTACOES[i],s=60/e.bpm/4;
  m.estilo(e,0);m.ambiente(e.amb,0);
  m.volume.gain.setValueAtTime(0,0);m.volume.gain.linearRampToValueAtTime(NIVEL*(e.ganho||1),1.2);
  for(let p=0,t=.05;t<seg-.6;p++,t+=s)m.agendar(e,p,t);
}

// Controle ao vivo: toca, troca de estacao, para. O agendador olha 0,15 s pra frente a cada 25 ms.
export function criarRadio(ctx){
  const m=criarMotor(ctx);
  let idx=0,passo=0,prox=0,timer=null,ligado=false,ger=0,amb=null;
  const tick=()=>{const e=ESTACOES[idx],s=60/e.bpm/4;
    if(prox<ctx.currentTime)prox=ctx.currentTime+.05;   // voltou de uma pausa: nao tenta tocar o atrasado
    while(prox<ctx.currentTime+.15){m.agendar(e,passo,prox);passo++;prox+=s}};
  const rodar=()=>{clearInterval(timer);timer=setInterval(tick,25);tick()};
  const nivel=()=>NIVEL*(ESTACOES[idx].ganho||1);
  const fundoEm=t=>{if(amb)amb.parar(t);amb=m.ambiente(ESTACOES[idx].amb,t)};
  return{
    estacoes:ESTACOES,
    tocar(i){ger++;ligado=true;idx=i%ESTACOES.length;ctx.resume();const t=ctx.currentTime,g=m.volume.gain;
      m.estilo(ESTACOES[idx],t);fundoEm(t);passo=0;prox=t+.08;
      g.cancelScheduledValues(t);g.setValueAtTime(g.value,t);g.linearRampToValueAtTime(nivel(),t+1.2);rodar()},
    trocar(i){if(!ligado)return this.tocar(i);idx=i%ESTACOES.length;const t=ctx.currentTime,g=m.volume.gain;
      g.cancelScheduledValues(t);g.setValueAtTime(g.value,t);g.linearRampToValueAtTime(0,t+.1);
      m.chiado(t);m.estilo(ESTACOES[idx],t+.45);fundoEm(t+.45);passo=0;prox=t+.5;
      g.setValueAtTime(0,t+.48);g.linearRampToValueAtTime(nivel(),t+.9)},
    parar(){ligado=false;const t=ctx.currentTime,g=m.volume.gain,eu=++ger;
      g.cancelScheduledValues(t);g.setValueAtTime(g.value,t);g.linearRampToValueAtTime(0,t+.4);
      setTimeout(()=>{if(eu!==ger)return;clearInterval(timer);timer=null;if(amb){amb.parar(ctx.currentTime);amb=null}ctx.suspend()},450)},
    pausar(){clearInterval(timer);timer=null;if(ligado)ctx.suspend()},   // aba escondida
    continuar(){if(!ligado)return;ctx.resume();prox=ctx.currentTime+.06;rodar()}
  };
}
