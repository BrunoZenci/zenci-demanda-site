// Radio ZenSpy: synthwave original composta e tocada no navegador (Web Audio).
// Nao tem arquivo de musica: cada nota e gerada na hora. Nada de musica de terceiros e nada pesando no carregamento.
// Carregado so quando a pessoa liga o radio (import dinamico em radio.js).

const SEMI={C:0,'C#':1,D:2,'D#':3,E:4,F:5,'F#':6,G:7,'G#':8,A:9,'A#':10,B:11};
export const hz=n=>{const m=/^([A-G]#?)(-?\d)$/.exec(n);return 440*2**((SEMI[m[1]]+(+m[2]+1)*12-69)/12)};

// Cada estacao: andamento, 4 acordes (baixo + notas do pad), padroes de bateria/baixo/arpejo e, se tiver, melodia
// (4 compassos, [passo de 16, nota, duracao em passos]) que entra nos compassos 5 a 8 de cada volta de 8.
export const ESTACOES=[
  {nome:'ZEN FM 98.3',sub:'synthwave pra garimpar',bpm:108,bat:'reto',baixo:'oitavas',arp:'sobe',
    acordes:[['A1',['A3','C4','E4']],['F1',['F3','A3','C4']],['C2',['G3','C4','E4']],['G1',['G3','B3','D4']]],
    melodia:[[[0,'E5',6],[6,'D5',2],[8,'C5',4],[12,'B4',4]],[[0,'C5',8],[8,'A4',6],[14,'C5',2]],
             [[0,'G4',4],[4,'C5',4],[8,'E5',6],[14,'D5',2]],[[0,'D5',6],[6,'B4',2],[8,'G4',8]]]},
  {nome:'Pôr do Sol 104',sub:'chill pra analisar',bpm:86,bat:'meio',baixo:'longo',arp:'lento',
    acordes:[['D2',['A3','C4','D4','F4']],['A#1',['A#3','D4','F4','A4']],['F1',['A3','C4','E4','F4']],['C2',['G3','C4','D4','E4']]]},
  {nome:'Neon Drive 101',sub:'outrun pra escalar',bpm:118,bat:'corrido',baixo:'galope',arp:'pingue',
    acordes:[['E2',['E3','G3','B3']],['C2',['E3','G3','C4']],['G1',['D3','G3','B3']],['D2',['D3','F#3','A3']]],
    melodia:[[[0,'B4',4],[4,'E5',4],[8,'G5',6],[14,'F#5',2]],[[0,'E5',8],[8,'G5',4],[12,'E5',4]],
             [[0,'D5',4],[4,'B4',4],[8,'D5',6],[14,'E5',2]],[[0,'F#5',6],[6,'E5',2],[8,'D5',8]]]}
];

function impulso(ctx,seg){
  const n=Math.floor(ctx.sampleRate*seg),b=ctx.createBuffer(2,n,ctx.sampleRate);
  for(let c=0;c<2;c++){const d=b.getChannelData(c);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/n,2.4)}
  return b;
}

// Instrumentos e mixagem. Funciona com AudioContext (ao vivo) e OfflineAudioContext (teste).
export function criarMotor(ctx){
  const saida=ctx.createDynamicsCompressor();
  saida.threshold.value=-18;saida.knee.value=12;saida.ratio.value=3.5;saida.attack.value=.004;saida.release.value=.22;
  saida.connect(ctx.destination);
  const hp=ctx.createBiquadFilter();hp.type='highpass';hp.frequency.value=38;hp.connect(saida);
  const volume=ctx.createGain();volume.gain.value=0;volume.connect(hp);
  const rev=ctx.createConvolver();rev.buffer=impulso(ctx,2.6);
  const revG=ctx.createGain();revG.gain.value=.5;rev.connect(revG);revG.connect(volume);
  const eco=ctx.createDelay(2),ecoFb=ctx.createGain(),ecoLp=ctx.createBiquadFilter(),ecoG=ctx.createGain();
  ecoFb.gain.value=.34;ecoLp.type='lowpass';ecoLp.frequency.value=2600;ecoG.gain.value=.45;
  eco.connect(ecoLp);ecoLp.connect(ecoFb);ecoFb.connect(eco);ecoLp.connect(ecoG);ecoG.connect(volume);
  // "pump": baixo e pad abaixam em cada bumbo (o balanco do synthwave)
  const duck=ctx.createGain();duck.connect(volume);
  const bus=(g,destino,r=0,e=0)=>{const n=ctx.createGain();n.gain.value=g;n.connect(destino);
    if(r){const s=ctx.createGain();s.gain.value=r;n.connect(s);s.connect(rev)}
    if(e){const s=ctx.createGain();s.gain.value=e;n.connect(s);s.connect(eco)}return n};
  const B={bat:bus(.5,volume,.08),hat:bus(.9,volume,.05),cx:bus(.9,volume,.6),baixo:bus(.42,duck),pad:bus(1.25,duck,.7),arp:bus(.85,volume,.3,.55),lead:bus(.8,volume,.35,.6)};
  const ruido=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);
  {const d=ruido.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}

  const env=(g,t,pico,ataque,fim)=>{g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(pico,t+ataque);g.gain.exponentialRampToValueAtTime(.0001,fim)};
  function bumbo(t,v=1){
    const o=ctx.createOscillator(),g=ctx.createGain();o.type='sine';
    o.frequency.setValueAtTime(165,t);o.frequency.exponentialRampToValueAtTime(54,t+.09);
    env(g,t,.9*v,.003,t+.3);o.connect(g);g.connect(B.bat);o.start(t);o.stop(t+.36);
    duck.gain.setValueAtTime(.4,t);duck.gain.linearRampToValueAtTime(1,t+.26);
  }
  function ruidoCurto(t,v,tipo,freq,q,dur,destino){
    const n=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();
    n.buffer=ruido;f.type=tipo;f.frequency.value=freq;f.Q.value=q;env(g,t,v,.002,t+dur);
    n.connect(f);f.connect(g);g.connect(destino);n.start(t,Math.random()*.6);n.stop(t+dur+.02);
  }
  function caixa(t,v=1){
    ruidoCurto(t,.5*v,'bandpass',1900,.6,.2,B.cx);ruidoCurto(t,.22*v,'highpass',3500,.7,.11,B.cx);
    const o=ctx.createOscillator(),g=ctx.createGain();o.type='triangle';
    o.frequency.setValueAtTime(215,t);o.frequency.exponentialRampToValueAtTime(160,t+.08);
    env(g,t,.3*v,.002,t+.12);o.connect(g);g.connect(B.cx);o.start(t);o.stop(t+.14);
  }
  const chimbal=(t,v=1,aberto=false)=>ruidoCurto(t,.3*v,'highpass',6800,.7,aberto?.3:.055,B.hat);
  function baixo(t,f,dur,v=1){
    const o1=ctx.createOscillator(),o2=ctx.createOscillator(),m=ctx.createGain(),lp=ctx.createBiquadFilter(),g=ctx.createGain();
    o1.type='sawtooth';o2.type='square';o1.frequency.value=f;o2.frequency.value=f;o2.detune.value=-7;m.gain.value=.45;
    lp.type='lowpass';lp.Q.value=4;lp.frequency.setValueAtTime(320,t);
    lp.frequency.exponentialRampToValueAtTime(2200,t+.02);lp.frequency.exponentialRampToValueAtTime(700,t+Math.min(dur,.28));
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.5*v,t+.008);
    g.gain.setValueAtTime(.5*v,t+dur*.8);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
    o1.connect(lp);o2.connect(m);m.connect(lp);lp.connect(g);g.connect(B.baixo);
    o1.start(t);o2.start(t);o1.stop(t+dur+.03);o2.stop(t+dur+.03);
  }
  function pad(t,notas,dur,v=1){
    for(const n of notas)for(const d of[-9,9]){
      const o=ctx.createOscillator(),lp=ctx.createBiquadFilter(),g=ctx.createGain();
      o.type='sawtooth';o.frequency.value=hz(n);o.detune.value=d;
      lp.type='lowpass';lp.Q.value=.8;lp.frequency.setValueAtTime(1300,t);lp.frequency.linearRampToValueAtTime(3400,t+dur*.6);
      g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.045*v,t+Math.min(.7,dur*.3));
      g.gain.setValueAtTime(.045*v,t+dur);g.gain.linearRampToValueAtTime(.0001,t+dur+.6);
      o.connect(lp);lp.connect(g);g.connect(B.pad);o.start(t);o.stop(t+dur+.65);
    }
  }
  function pluck(t,f,dur,v=1,tipo='square'){
    const o=ctx.createOscillator(),lp=ctx.createBiquadFilter(),g=ctx.createGain();
    o.type=tipo;o.frequency.value=f;lp.type='lowpass';lp.frequency.setValueAtTime(6000,t);lp.frequency.exponentialRampToValueAtTime(1600,t+dur);
    env(g,t,.22*v,.005,t+dur);o.connect(lp);lp.connect(g);g.connect(B.arp);o.start(t);o.stop(t+dur+.02);
  }
  function lead(t,f,dur,v=1){
    const o=ctx.createOscillator(),o2=ctx.createOscillator(),vib=ctx.createOscillator(),vg=ctx.createGain(),lp=ctx.createBiquadFilter(),g=ctx.createGain();
    o.type=o2.type='sawtooth';o.frequency.value=o2.frequency.value=f;o2.detune.value=11;
    vib.frequency.value=5.4;vg.gain.setValueAtTime(0,t);vg.gain.linearRampToValueAtTime(f*.007,t+Math.min(dur,.5));
    vib.connect(vg);vg.connect(o.frequency);vg.connect(o2.frequency);
    lp.type='lowpass';lp.frequency.value=4200;lp.Q.value=1.6;
    g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.12*v,t+.04);g.gain.setValueAtTime(.12*v,t+dur*.85);g.gain.linearRampToValueAtTime(.0001,t+dur+.08);
    o.connect(lp);o2.connect(lp);lp.connect(g);g.connect(B.lead);
    for(const x of[o,o2,vib]){x.start(t);x.stop(t+dur+.12)}
  }

  // Um passo de 1/16 da estacao e, no tempo t (segundos do contexto).
  function agendar(e,passo,t){
    const p=passo%16,comp=Math.floor(passo/16),[raiz,notas]=e.acordes[comp%4],s=60/e.bpm/4,volta=comp%8,fb=hz(raiz);
    // bateria (no fim de cada 8 compassos, virada na caixa)
    const virada=volta===7&&p>=12;
    if(e.bat==='meio'){
      if(p===0||p===10)bumbo(t,p?.75:1);
      if(p===8)caixa(t);
      if(p%2===0)chimbal(t,p%4?.8:.45);
      if(virada&&p>=13)caixa(t,.35+.2*(p-13));
    }else{
      if(p%4===0)bumbo(t);
      if(p===4||p===12)caixa(t);
      if(virada&&p>12)caixa(t,.45+.2*(p-13));
      if(e.bat==='corrido')chimbal(t,p%4===2?1:.5,p===14&&comp%2===1);
      else if(p%4===2)chimbal(t,1,p===14&&comp%2===1);
      else if(p%2===1)chimbal(t,.35);
    }
    // baixo
    if(e.baixo==='oitavas'&&p%2===0)baixo(t,p%4?fb*2:fb,s*1.8);
    if(e.baixo==='galope')baixo(t,p%4===2?fb*2:fb,s*.9,p%4===0?1:.8);
    if(e.baixo==='longo'){if(p===0)baixo(t,fb,s*6);if(p===6)baixo(t,fb,s*2,.8);if(p===8)baixo(t,fb*1.5,s*4,.9);if(p===12)baixo(t,fb*2,s*4,.85)}
    // pad: o compasso inteiro
    if(p===0)pad(t,notas,s*16,e.bat==='meio'?1.1:1);
    // arpejo
    const tons=[...notas.map(hz),...notas.map(n=>hz(n)*2)];
    if(e.arp==='sobe'){const ord=[0,1,2,3,4,5,4,3];pluck(t,tons[ord[p%8]%tons.length],s*.9,(p%4===0?1:.7)*(e.melodia&&volta>=4?.6:1))}
    if(e.arp==='lento'&&p%2===0){const ord=[0,1,2,3,4,3,2,1];pluck(t,tons[ord[(p/2)%8]%tons.length]*2,s*3,.8,'triangle')}
    if(e.arp==='pingue'){const i=Math.floor(p/2)%notas.length;pluck(t,hz(notas[i])*(p%2?4:2),s*.85,p%2?.55:.85)}
    // melodia nos compassos 5 a 8
    if(e.melodia&&volta>=4)for(const[pp,n,d]of e.melodia[comp%4])if(pp===p)lead(t,hz(n),s*d);
  }
  // chiado de troca de estacao (direto na saida, sem passar pelo volume da musica)
  function chiado(t){
    const n=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();
    n.buffer=ruido;f.type='bandpass';f.Q.value=1.4;f.frequency.setValueAtTime(300,t);
    f.frequency.exponentialRampToValueAtTime(3400,t+.22);f.frequency.exponentialRampToValueAtTime(900,t+.45);
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.2,t+.04);g.gain.exponentialRampToValueAtTime(.0001,t+.48);
    n.connect(f);f.connect(g);g.connect(saida);n.start(t);n.stop(t+.5);
  }
  return {volume,agendar,chiado};
}

// Controle ao vivo: toca, troca de estacao, para. O agendador olha 0,15 s pra frente a cada 25 ms.
export const NIVEL=.42;
export function criarRadio(ctx){
  const m=criarMotor(ctx);
  let idx=0,passo=0,prox=0,timer=null,ligado=false,ger=0;
  const tick=()=>{const e=ESTACOES[idx],s=60/e.bpm/4;
    if(prox<ctx.currentTime)prox=ctx.currentTime+.05;   // voltou de uma pausa: nao tenta tocar o atrasado
    while(prox<ctx.currentTime+.15){m.agendar(e,passo,prox);passo++;prox+=s}};
  const rodar=()=>{clearInterval(timer);timer=setInterval(tick,25);tick()};
  const sobe=(t,ate)=>{const g=m.volume.gain;g.cancelScheduledValues(t);g.setValueAtTime(g.value,t);g.linearRampToValueAtTime(ate,t+1.2)};
  return {
    estacoes:ESTACOES,
    tocar(i){ger++;ligado=true;idx=i%ESTACOES.length;ctx.resume();const t=ctx.currentTime;passo=0;prox=t+.08;sobe(t,NIVEL);rodar()},
    trocar(i){if(!ligado)return this.tocar(i);idx=i%ESTACOES.length;const t=ctx.currentTime,g=m.volume.gain;
      g.cancelScheduledValues(t);g.setValueAtTime(g.value,t);g.linearRampToValueAtTime(0,t+.1);
      m.chiado(t);passo=0;prox=t+.5;g.setValueAtTime(0,t+.48);g.linearRampToValueAtTime(NIVEL,t+.9)},
    parar(){ligado=false;const t=ctx.currentTime,g=m.volume.gain,eu=++ger;
      g.cancelScheduledValues(t);g.setValueAtTime(g.value,t);g.linearRampToValueAtTime(0,t+.4);
      setTimeout(()=>{if(eu!==ger)return;clearInterval(timer);timer=null;ctx.suspend()},450)},
    pausar(){clearInterval(timer);timer=null;if(ligado)ctx.suspend()},   // aba escondida
    continuar(){if(!ligado)return;ctx.resume();prox=ctx.currentTime+.06;rodar()}
  };
}
