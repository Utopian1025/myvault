(function coffeeSound(){
  'use strict';
  // 仅复用游戏音效的 AudioContext。一件工序一个声道，走开或暂停时统一淡出。
  const PP=window.PP;
  let noise=null,playing=null;
  function stop(){
    if(!playing)return;
    const {bus,ctx}=playing;playing=null;
    const t=ctx.currentTime;
    bus.gain.cancelScheduledValues(t);
    bus.gain.setTargetAtTime(.00001,t,.016);
  }
  function play(ctx,verb,ms,iced){
    stop();
    if(!ctx||ctx.state==='closed')return;
    const base=ctx.currentTime+.006, seconds=ms*.001;
    const bus=ctx.createGain();bus.gain.value=.64;bus.connect(ctx.destination);playing={ctx,bus};
    if(noise?.sampleRate!==ctx.sampleRate){
      noise=ctx.createBuffer(1,Math.round(ctx.sampleRate*.77),ctx.sampleRate);
      const ch=noise.getChannelData(0);
      for(let i=0;i<ch.length;i++)ch[i]=Math.random()*2-1;
    }
    const start=(f)=>base+seconds*f;
    function tone(frac,life,hz,to,peak){
      const src=ctx.createOscillator(),v=ctx.createGain();
      const t=start(frac);
      src.frequency.setValueAtTime(hz,t);
      src.frequency.exponentialRampToValueAtTime(to,t+life);
      v.gain.setValueAtTime(.00001,t);v.gain.linearRampToValueAtTime(peak,t+.005);
      v.gain.exponentialRampToValueAtTime(.00001,t+life);
      src.connect(v).connect(bus);src.start(t);src.stop(t+life+.005);
    }
    function brushing(frac,life,hz,to,peak,q=.66){
      const src=ctx.createBufferSource(),b=ctx.createBiquadFilter(),v=ctx.createGain();
      const t=start(frac),attack=Math.min(.1,life*.16);
      src.buffer=noise;src.loop=true;
      b.type='bandpass';b.frequency.setValueAtTime(hz,t);b.frequency.exponentialRampToValueAtTime(to,t+life);
      b.Q.value=q;
      v.gain.setValueAtTime(.00001,t);
      v.gain.linearRampToValueAtTime(peak,t+attack);
      v.gain.linearRampToValueAtTime(peak*.69,t+life*.74);
      v.gain.exponentialRampToValueAtTime(.00001,t+life);
      src.connect(b).connect(v).connect(bus);
      src.start(t,Math.random()*.7);src.stop(t+life+.005);
    }
    function ceramic(f,level=1){
      tone(f,.29,1546,1540,.026*level);
      tone(f,.15,2373,2368,.009*level);
      tone(f,.13,388,344,.029*level);
      brushing(f,.065,1700,600,.039*level);
    }
    function water(from,to,n,level){
      const span=to-from;
      brushing(from,span*seconds,1270,1870,level*.5,.82);
      brushing(from+.035,(span-.04)*seconds,465,820,level*.55,.9);
      for(let i=0;i<n;i++){
        const pitch=410+Math.random()*390+(i/n)*150;
        tone(from+span*(i+Math.random()*.5)/n,.056+Math.random()*.052,pitch,pitch*1.57,level*(.12+Math.random()*.21));
      }
    }
    switch(verb){
      case 'roastBeans':case 'grindBeans':case 'chull':{
        const hot=verb==='roastBeans',n=hot?7:5;
        for(let i=0;i<n;i++){
          const t=(i+.39)/(n+1);
          brushing(t,seconds/n*.61,hot?1760:1220,hot?1050:370,.055,.83);
          brushing(t+.041,.076,1312,839,.055,1.3);
          tone(t+.012,.114,253+25*(i%2),155,.021);
        }
        brushing(.095,seconds*.78,190,475,.036,.81);ceramic(.91,.48);break;
      }
      case 'tamp':
        for(const t of [.29,.42,.68]){
          const dyn=t>.5?1:.62;
          tone(t,.17,307,92,.082*dyn);brushing(t,.117,940,330,.082*dyn);
        }
        ceramic(.735,.26);break;
      case 'espresso':
        ceramic(.07,.65);brushing(.12,seconds*.7,206,356,.029,1.4);
        water(.29,.827,27,.032);
        tone(.867,.144,618,960,.014);break;
      case 'steam':
        ceramic(.124,.45);
        brushing(.185,seconds*.62,2618,3900,.054);
        brushing(.233,seconds*.57,665,1165,.037,.6);
        brushing(.265,seconds*.455,1230,1810,.037,5);ceramic(.884,.39);break;
      case 'art':case 'bloom':case 'pour':case 'dilute':
        if(iced&&(verb==='dilute'||verb==='art'||verb==='pour')){
          for(let i=0;i<4;i++)tone(.08+i*.033,.22,2200+170*i,2198+170*i,.019);
        }
        water(.216,.804,verb==='bloom'?8:21,verb==='art'?.026:.035);ceramic(.888,.57);break;
      case 'sip':
        brushing(.368,.48,440,1010,.038,1.5);tone(.588,.187,390,226,.016);break;
      default:playing=null;bus.disconnect();return;
    }
  }
  PP.coffeeSound={play,stop};
})();
