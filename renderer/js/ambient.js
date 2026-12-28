// 环境声。先根据当前镜头选择能听见的声音，再加载所需的噪声底和洞穴混响。
// Web Audio 的长缓冲按音色共享。每层有独立的起点、速度、滤波和缓慢起伏。
(function ambient(){
  'use strict';
  const PP=window.PP, G=PP.G, U=PP.U, clamp=x=>Math.max(0,Math.min(1,x));
  const SOURCES=[
    ['scene','场景本身','树叶、溪水、海浪、列车和洞穴回声'],
    ['weather','天气','雨、雪、风和雷声，随当地天气改变'],
    ['creature','小动物','鸟叫、虫鸣、蛙鸣、海鸥和牛铃'],
    ['indoor','屋里','室内底声和地窖石炉里的柴火']
  ];
  const off=src=>!!G.save?.settings?.ambOff?.[src];
  // 名称、分类、噪声颜色、主滤波器、频率、Q、可选的第二道滤波。
  const sounds={
    rain:['雨丝','weather','pink','highpass',500,.5,'lowpass',4200],
    rainBody:['雨落地','weather','brown','lowpass',700,.6],
    wind:['风','weather','brown','bandpass',420,.7],
    snowHush:['落雪','weather','pink','lowpass',900,.4],
    water:['水波','scene','brown','lowpass',520,.5],
    leaves:['树叶沙沙','scene','pink','bandpass',2600,.6,'lowpass',5200],
    grass:['风吹草','scene','pink','bandpass',1300,.5],
    stream:['溪水','scene','pink','bandpass',1500,1.4,'highpass',600],
    streamLow:['溪水低音','scene','brown','lowpass',380,.7],
    under:['水下低鸣','scene','brown','lowpass',260,.8],
    roomTone:['洞穴空气','scene','brown','lowpass',160,.7],
    sand:['风卷细沙','scene','pink','highpass',3200,.4,'lowpass',7000],
    whistle:['风哨','scene','pink','bandpass',700,6],
    insects:['虫鸣','creature','pink','bandpass',5200,6],
    surf:['海浪','scene','brown','lowpass',520,.6],
    surfHiss:['浪退沙沙','scene','pink','highpass',1800,.5,'lowpass',6000],
    city:['街巷远响','scene','brown','bandpass',235,.65,'lowpass',860],
    steel:['轮轨低鸣','scene','brown','bandpass',157,1.76,'lowpass',496],
    wake:['轮缘水花','scene','pink','bandpass',875,.92,'lowpass',3116],
    cable:['绞盘转动','scene','brown','bandpass',246,3.3,'lowpass',769],
    launch:['补给艇引擎','scene','brown','bandpass',108,3,'lowpass',420],
    bees:['蜂箱嗡鸣','creature','pink','bandpass',224,14,'lowpass',520],
    room:['屋内微响','indoor','brown','bandpass',185,.6],
    fire:['炉火','indoor','brown','lowpass',320,.6]
  };
  let ac=null, master, outBus, inBus, outLP, echo, echoBus;
  let insideTide=false;
  let nextWave=0,nextLap=0,last=0,place='',pageAway=false,windowHidden=false;
  const heard=new Map(), beds={}, buffers={}, playing=new Set();
  let worker=null, currentJob=null, workerBlocked=false, sleeping=false;

  // Worker 与无 Worker 时的分段回退共用生成器。种子只抽一次，不占用游戏里的事件随机流。
  function noise(kind,hz,seed){
    const ir=kind==='echo',len=Math.round(hz*(ir?2.8:30)),fade=Math.round(hz*1.5);
    const channels=Array.from({length:ir?2:1},()=>new Float32Array(len)),d=channels[0];
    let i=0,b0=0,b1=0,b2=0,b3=0,b4=0,b5=0,b6=0,last=0;
    const white=()=>{
      seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
      return (seed>>>0)/2147483648-1;
    };
    return count=>{
      const end=Math.min(len,i+count);
      if(ir){
        for(;i<end;i++){
          const damp=Math.pow(1-i/len,3.2);
          d[i]=white()*damp;channels[1][i]=white()*damp;
        }
      }else for(;i<end;i++){
        const w=white();
        if(kind==='brown'){last=(last+.02*w)/1.02;d[i]=last*3.2;}
        else{
          b0=.99886*b0+w*.0555179;b1=.99332*b1+w*.0750759;b2=.969*b2+w*.153852;
          b3=.8665*b3+w*.3104856;b4=.55*b4+w*.5329522;b5=-.7616*b5-w*.016898;
          d[i]=(b0+b1+b2+b3+b4+b5+b6+w*.5362)*.11;b6=w*.115926;
        }
        const j=i-len+fade;
        if(j>=0)d[j]=d[j]*(j/fade)+d[i]*(1-j/fade);
      }
      return i===len?channels:null;
    };
  }
  function stopWorker(){
    worker?.terminate();worker=null;
  }
  function cancelJob(){
    if(currentJob)clearTimeout(currentJob.timer);
    currentJob=null;
    stopWorker();
  }
  function accept(job,channels){
    if(job!==currentJob)return;
    clearTimeout(job.timer);currentJob=null;
    const p=listen();
    if(!p||!ac||ac.state!=='running'){stopWorker();if(!p)stop();return;}
    if(p.wanted.has(job.kind)){
      const b=ac.createBuffer(channels.length,channels[0].length,job.hz);
      channels.forEach((c,i)=>b.copyToChannel(c,i));
      buffers[job.kind]=b;
    }
    tick();
  }
  function fallback(job){
    if(job!==currentJob)return;
    workerBlocked=true;
    stopWorker();clearTimeout(job.timer);
    let fill;
    function chunk(){
      if(job!==currentJob)return;
      fill??=noise(job.kind,job.hz,job.seed);
      const samples=fill(16384);
      if(samples)accept(job,samples);
      else job.timer=setTimeout(chunk,0);
    }
    job.timer=setTimeout(chunk,0);
  }
  function load(p){
    if(currentJob&&!p.wanted.has(currentJob.kind))cancelJob();
    if(currentJob)return;
    const kind=[...p.wanted].find(k=>!buffers[k]);
    if(!kind){stopWorker();return;}
    const hz=kind==='echo'?ac.sampleRate:Math.min(48000,ac.sampleRate);
    const seed=(Math.random()*4294967296)>>>0||1,job=currentJob={kind,hz,seed};
    if(workerBlocked||typeof Worker==='undefined'){fallback(job);return;}
    try{
      if(!worker){
        // 与城堡建模相同的本地 Blob Worker，可直接从桌面版的归档资源启动。
        const source=noise.toString()+`
          self.onmessage=({data:{kind,hz,seed}})=>{
            const channels=noise(kind,hz,seed)(Infinity);
            self.postMessage(channels,channels.map(c=>c.buffer));
          };`;
        const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
        try{worker=new Worker(url,{name:'Desktopia ambient'});}
        finally{URL.revokeObjectURL(url);}
      }
      worker.onmessage=({data})=>accept(job,data);
      worker.onmessageerror=()=>fallback(job);
      worker.onerror=e=>{e.preventDefault?.();fallback(job);};
      worker.postMessage({kind,hz,seed});
      job.timer=setTimeout(()=>fallback(job),5000);
    }catch{fallback(job);}
  }

  function resume(gesture=false){
    if(!ac||ac.state==='running'||(sleeping&&!gesture))return;
    sleeping=true;
    const context=ac;
    context.resume().then(()=>{
      if(context!==ac||context.state!=='running')return;
      sleeping=false;tick();
    },()=>{ /* 浏览器需要一次真实按键或点击，等下一次手势。 */ });
  }
  function init(){
    if(ac&&ac.state==='closed')stop(true);
    if(!ac){
      try{ac=new (window.AudioContext||window.webkitAudioContext)();}
      catch{return false;}
      const context=ac;
      context.onstatechange=()=>{
        if(ac!==context)return;
        sleeping=false;
        if(context.state==='running')tick();
      };
      master=ac.createGain();master.gain.value=0;
      const lp=ac.createBiquadFilter();lp.type='lowpass';lp.frequency.value=6500;
      const comp=ac.createDynamicsCompressor();
      comp.threshold.value=-24;comp.ratio.value=3;comp.attack.value=.05;comp.release.value=.4;
      master.connect(lp).connect(comp).connect(ac.destination);
      outLP=ac.createBiquadFilter();outLP.type='lowpass';outLP.frequency.value=12000;
      outBus=ac.createGain();outBus.connect(outLP).connect(master);
      inBus=ac.createGain();inBus.connect(master);
    }
    if(ac.state!=='running'){resume();return false;}
    return true;
  }
  function fade(param,tc=.02){
    const t=ac.currentTime;
    param.cancelScheduledValues(t);
    param.setValueAtTime(param.value,t);param.setTargetAtTime(0,t,tc);
  }
  function bed(k){
    const [,src,color,type,freq,q,type2,freq2]=sounds[k],buffer=buffers[color];
    const source=ac.createBufferSource(),osc=[];
    source.buffer=buffer;source.loop=true;source.loopStart=0;source.loopEnd=buffer.duration-1.5;
    source.playbackRate.value=U.rand(.94,1.06);
    const f=ac.createBiquadFilter();f.type=type;f.frequency.value=freq;f.Q.value=q;
    let tail=f;
    if(type2){
      const f2=ac.createBiquadFilter();f2.type=type2;f2.frequency.value=freq2;
      f.connect(f2);tail=f2;
    }
    const swell=ac.createGain(),g=ac.createGain();g.gain.value=0;
    function modulate(target,hz,level){
      const o=ac.createOscillator(),a=ac.createGain();o.frequency.value=hz;a.gain.value=level;
      o.connect(a).connect(target);o.start();osc.push(o);
    }
    modulate(f.frequency,U.rand(.013,.043),freq*.18);
    modulate(swell.gain,U.rand(.021,.061),.22);
    if(k==='insects'){
      swell.gain.value=.75;
      modulate(swell.gain,23,.22);
    }
    if(k==='bees')modulate(swell.gain,5.6,.19);
    if(k==='steel')modulate(swell.gain,4.3,.077);
    if(k==='cable')modulate(swell.gain,2.7,.158);
    if(k==='launch')modulate(swell.gain,12,.13);
    // 只有具有世界坐标的声源做声像定位。环绕背景和雨幕仍然铺满双耳。
    const pan=['bees','launch','stream','streamLow','water','fire'].includes(k)?ac.createStereoPanner?.():null;
    source.connect(f);tail.connect(swell).connect(g);
    (pan?g.connect(pan):g).connect(src==='indoor'?inBus:outBus);
    source.start(0,U.rand(0,buffer.duration-3));
    return {source,osc,g,f,pan};
  }
  function retire(k){
    const b=beds[k];delete beds[k];
    fade(b.g.gain,.04);
    const t=ac.currentTime+.2;
    b.source.stop(t);
    for(const o of b.osc)o.stop(t);
  }
  function removeEcho(){
    if(!echo)return;
    echoBus.disconnect();echo.disconnect();
    echoBus=echo=null;
  }
  function watch(node,g){
    const entry={node,g};playing.add(entry);
    node.onended=()=>playing.delete(entry);
  }
  function stopNotes(){
    for(const {node,g} of playing){
      fade(g.gain);node.stop(ac.currentTime+.1);
    }
    playing.clear();heard.clear();nextWave=nextLap=last=0;
  }
  function stop(immediate=false){
    insideTide=false;
    cancelJob();
    if(!ac)return;
    const context=ac;
    context.onstatechange=null;
    if(ac.state!=='closed'){
      fade(master.gain);
      stopNotes();
      for(const k in beds)retire(k);
    }else{
      for(const k in beds)delete beds[k];
      playing.clear();heard.clear();
    }
    removeEcho();
    for(const k in buffers)delete buffers[k];
    ac=master=outLP=outBus=inBus=null;
    sleeping=false;place='';
    if(context.state==='closed')return;
    const close=()=>context.close().catch(()=>{});
    if(immediate||context.state!=='running')close();
    else setTimeout(close,100);
  }
  const hear=(name,src)=>heard.set(name,[src,performance.now()]);
  // ---------- 点缀音 ----------
  function tone(bus, f0, f1, dur, vol, type = 'sine', at = 0) {
    const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.7);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.03, dur * 0.25)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    watch(o,g);o.connect(g).connect(bus); o.start(t); o.stop(t + dur + 0.02);
  }
  function burst(bus, buf, type, freq, q, vol, dur, at = 0) {
    if(!buf)return;
    const t = ac.currentTime + at, src = ac.createBufferSource();src.buffer=buf;
    const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.01, dur * 0.2)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    watch(src,g);src.connect(f).connect(g).connect(bus); src.start(t, Math.random() * 4); src.stop(t + dur + 0.05);
  }
  // 几种不同的鸟叫，轻轻的
  function bird() { if (off('creature')) return; hear('鸟叫', 'creature');
    const kind = Math.floor(Math.random() * 3), base = U.rand(2400, 3600);
    if (kind === 0) for (let i = 0; i < U.randi(2, 4); i++) tone(outBus, base, base * 1.3, 0.09, 0.018, 'sine', i * 0.13);
    else if (kind === 1) { tone(outBus, base * 1.2, base * 0.8, 0.22, 0.016); tone(outBus, base * 0.9, base * 1.1, 0.16, 0.014, 'sine', 0.28); }
    else for (let i = 0; i < 5; i++) tone(outBus, base * (1 + i * 0.05), base * (1.1 + i * 0.05), 0.05, 0.012, 'sine', i * 0.07);
  }
  function owl() { if (off('creature')) return; hear('猫头鹰', 'creature'); tone(outBus, 390, 360, 0.35, 0.02); tone(outBus, 370, 340, 0.5, 0.018, 'sine', 0.55); }
  function cricket() { if (off('creature')) return; hear('蟋蟀', 'creature'); const f = U.rand(4300, 4700); for (let i = 0; i < 3; i++) tone(outBus, f, f, 0.04, 0.005, 'sine', i * 0.07); }
  function frog() { if (off('creature')) return; hear('蛙鸣', 'creature'); for (let i = 0; i < 2; i++) burst(outBus, buffers.brown, 'bandpass', U.rand(380, 520), 6, 0.05, 0.12, i * 0.16); }
  function drip() { if (off('scene')) return; hear('水滴', 'scene'); tone(outBus, U.rand(900, 1300), U.rand(1500, 1900), 0.07, 0.012); }
  function rainTick() { if (off('weather')) return; hear('雨点', 'weather'); burst(outBus, buffers.pink, 'bandpass', U.rand(1800, 3200), 3, U.rand(0.008, 0.016), 0.04); }
  function crackle() { if (off('indoor')) return; hear('柴火噼啪', 'indoor'); burst(inBus, buffers.pink, 'bandpass', U.rand(900, 1700), 1.6, U.rand(0.012, 0.028), U.rand(0.02, 0.05)); }
  function thunder(near) { if (off('weather')) return; hear('雷声', 'weather');
    const at = near ? 0.05 : U.rand(0.4, 1.4);
    burst(outBus, buffers.brown, 'lowpass', near ? 260 : 150, 0.7, near ? 0.32 : 0.2, U.rand(2.4, 3.6), at);
  }
  // 洞里的水滴：清脆一声 + 长长的回声
  function caveDrip() { if (off('scene')) return; hear('洞里滴水', 'scene'); const f = U.rand(1100, 1900), t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.6, t + 0.05); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.03, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12); watch(o,g);o.connect(g);g.connect(outBus);if(echoBus)g.connect(echoBus);o.start(t); o.stop(t + 0.15); }
  function batSqueak() { if (off('creature')) return; hear('蝙蝠', 'creature'); const f = U.rand(5200, 6800); for (let i = 0; i < U.randi(2, 4); i++) tone(echoBus||outBus, f, f * 0.8, 0.03, 0.006, 'sine', i * 0.05); }
  // 一个浪头：慢慢涌上来、拍一下、再沙沙地退回去（每个浪的大小和间隔都不一样）
  function wave(big) {
    const t = ac.currentTime, up = U.rand(2.5, 4.5), hold = U.rand(0.3, 0.8), down = U.rand(3.5, 6.5), pk = (big ? 0.12 : 0.08) * U.rand(0.7, 1.15);
    const g = beds.surf.g.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(pk, t + up); g.linearRampToValueAtTime(pk * 0.8, t + up + hold); g.linearRampToValueAtTime(pk * 0.18, t + up + hold + down);
    const h = beds.surfHiss.g.gain; h.cancelScheduledValues(t); h.setValueAtTime(h.value, t); h.linearRampToValueAtTime(0.004, t + up); h.linearRampToValueAtTime(pk * 0.32, t + up + hold + 0.6); h.linearRampToValueAtTime(0.002, t + up + hold + down);
    return up + hold + down * U.rand(0.55, 0.95);
  }
  // 湖边：小小的水波拍岸
  function lap() { if (off('scene')) return; hear('水拍岸', 'scene'); burst(outBus, buffers.brown, 'lowpass', U.rand(380, 600), 0.8, U.rand(0.02, 0.04), U.rand(0.5, 1.1)); }
  function gullCall() { if (off('creature')) return; hear('海鸥', 'creature'); const f = U.rand(1500, 1900); tone(outBus, f, f * 0.7, 0.28, 0.012); tone(outBus, f * 0.95, f * 0.65, 0.22, 0.01, 'sine', 0.32); }
  function cowbell() { if (off('creature')) return; hear('牛铃', 'creature'); const f = U.rand(560, 640); for (const [m, v] of [[1, 0.012], [2.7, 0.006], [5.4, 0.003]]) tone(outBus, f * m, f * m, 1.4, v, 'sine', 0); }
  function hen() { if (off('creature')) return; hear('母鸡', 'creature'); for (let i = 0; i < U.randi(2, 4); i++) burst(outBus, buffers.pink, 'bandpass', U.rand(700, 900), 5, 0.02, 0.08, i * 0.14); }
  function bubbles() { if (off('scene')) return; hear('水泡', 'scene'); for (let i = 0; i < U.randi(2, 5); i++) { const f = U.rand(300, 700); tone(outBus, f, f * 2.2, 0.08, 0.01, 'sine', i * U.rand(0.08, 0.2)); } }
  function woodpecker() { if (off('creature')) return; hear('啄木鸟', 'creature'); for (let i = 0; i < U.randi(6, 12); i++) burst(outBus, buffers.pink, 'bandpass', 1400, 4, 0.03, 0.025, i * 0.06); }
  function parrotCall() { if (off('creature')) return; hear('鹦鹉', 'creature'); const f = U.rand(1800, 2600); tone(outBus, f, f * 1.4, 0.12, 0.012, 'triangle'); tone(outBus, f * 1.3, f * 0.9, 0.16, 0.01, 'triangle', 0.16); }
  function iceCreak() { if (off('scene')) return; hear('冰裂声', 'scene'); burst(outBus, buffers.brown, 'bandpass', U.rand(160, 260), 8, 0.04, U.rand(0.6, 1.2)); }
  function penguinCall() { if (off('creature')) return; hear('企鹅', 'creature'); const f = U.rand(500, 700); for (let i = 0; i < 3; i++) tone(outBus, f, f * 1.15, 0.14, 0.012, 'triangle', i * 0.18); }

  // 门内的三维地点沿用渲染时的房间范围。二维珊瑚礁镜头在水下，三维海岸则须看实际入水状态。
  function roomAt(id,fp){
    const q=fp?.q;
    if(id==='castle'){
      if(q)return PP.FORT?.roomAt?.(q.u,q.v,q.lv)?.id||'';
      return PP.isle.inside?.()?(PP.isle.focus?.()||'inside'):'';
    }
    if(!q)return '';
    const rooms=PP.DEST?.rooms?.(id)||[];
    const i=rooms.findIndex(({a,b})=>{
      const x=q.u-a[0],y=q.v-a[1];
      return Math.abs(x*a[2]+y*a[3])<b[0]&&Math.abs(y*a[2]-x*a[3])<b[1]&&q.z+.5<b[3]&&q.z>=b[2]-1;
    });
    return i<0?'':'room'+i;
  }
  // 使用游戏里的交互点。镜头向右的世界方向与第一人称相机一致，转身时声像会随之翻转。
  // 维洛拉的水声来自浮漂落在水里的位置，不能把执竿人脚下的高桥当作水面。
  let shoreMarks,waveSources;
  function waveSites(port){
    if(!port?.spots)return null;
    if(port.spots!==shoreMarks){
      shoreMarks=port.spots;
      waveSources=shoreMarks.map(s=>({u:s.aim?.[0]??s.u,v:s.aim?.[1]??s.v,z:port.water??0}));
    }
    return waveSources;
  }
  function closest(fp,points,radius){
    const q=fp?.q;
    if(!q||!points?.length)return null;
    let best=Infinity,pan=0;
    const yaw=fp.yaw||0;
    for(const point of points){
      const x=point.u-q.u,y=point.v-q.v;
      const z=Number.isFinite(point.z)&&Number.isFinite(q.z)?(point.z-q.z)*1.155/2.83:0;
      const d=Math.hypot(x,y,z);
      if(d>=best)continue;
      best=d;
      pan=.78*(y*Math.cos(yaw)-x*Math.sin(yaw))/Math.max(1,d);
    }
    const strength=clamp(1-best/radius);
    return {volume:strength*strength*(3-2*strength),pan};
  }
  const profiles={
    castle:{grass:.012,leaves:.012},skyisle:{grass:.014,whistle:.005},
    forest:{leaves:.02,stream:.012,streamLow:.02,water:.022},
    jungle:{leaves:.024,stream:.016,streamLow:.03},
    meadow:{grass:.018,leaves:.006},savanna:{grass:.022,sand:.004},
    desert:{sand:.012},mountain:{stream:.014,streamLow:.03,whistle:.004},
    cave:{roomTone:.05},undergrove:{roomTone:.035,stream:.006,streamLow:.016},
    snow:{whistle:.008},antarctic:{whistle:.01},lake:{leaves:.006,stream:.004,water:.05},
    beach:{grass:.004},sea:{},academy:{leaves:.01,grass:.006},
    farm:{grass:.018,leaves:.006},garden:{leaves:.014,grass:.006},
    orchard:{leaves:.026,grass:.008},pasture:{grass:.024,leaves:.004},
    coffee:{leaves:.024,grass:.009},brook:{stream:.028,streamLow:.034,leaves:.015},
    metro:{city:.024}
  };
  const songbirds=new Set(['castle','skyisle','forest','jungle','meadow','mountain','lake','garden','orchard',
    'farm','pasture','coffee','brook','academy']);
  const chirp=new Set([...songbirds,'savanna']);
  // 只由真实的车轴、门闩和海上钟标触发，不能在展开桌宠或读档时补播。
  // 这里复用场景环境声的两种噪声，不用独立播放器，不读音频文件。
  function rail(f,prior,phase){
    if(ac?.state!=='running'||!insideTide||!G.isle||document.hidden||windowHidden||pageAway)return;
    const s=G.save?.settings;
    if(!s?.ambient||s.quiet||off('scene')||s.ambientVol===0||PP.sleepTime?.())return;
    if(phase!==f.phase&&(f.phase==='close'||f.phase==='open')){
      const shuts=f.phase==='close',at=shuts?.013:.285;
      hear(shuts?'车门合拢':'车门开启','scene');
      burst(inBus,buffers.pink,'bandpass',shuts?1670:1980,.74,.014,.61,at);
      burst(inBus,buffers.brown,'bandpass',191,2.4,.066,.68,at+.051);
      tone(inBus,shuts?139:112,71,.161,.012,'sine',at+.86);
      burst(inBus,buffers.pink,'bandpass',721,1.7,.021,.127,at+.85);
    }
    const now=f.train.s,v=clamp(Math.abs(f.train.speed)*.107),rails=PP.TIDE_RAILS;
    if(!rails||v<.04||now===prior||Math.abs(now-prior)>3.2)return;
    const j=rails.joint;
    for(const x of PP.TIDE_CAR.axles){
      if(Math.floor((now+x)/j)===Math.floor((prior+x)/j))continue;
      const d=Math.abs((f.seat>=0?PP.TIDE_CAR.seats[f.seat].x:f.x)-x),a=v*(1.1-.048*d);
      hear('轮对过缝','scene');
      // 木地板的低响和短促钢声随距离分别衰减，前后两组车轮先后压过接缝。
      burst(inBus,buffers.brown,'bandpass',123,1.4,.089*a,.172);
      tone(inBus,119+x*.81,73,.113,.012*a);
      burst(inBus,buffers.pink,'bandpass',714+x*4,2.5,.018*a*a,.065,.006);
    }
    for(const m of rails.marks){
      if(m.kind!=='sound'||(prior<m.s)===(now<m.s))continue;
      // 浮筒里铜片碰铃，只留一次散去的非谐和余响。隔着关上的窗更轻。
      hear('浮标铜铃','scene');
      const a=clamp(1-Math.hypot(m.frame.x-f.train.x,m.frame.y-f.train.y)/48);
      const hz=583+41*Math.sin(.61*m.s);
      for(const [r,g,d] of [[1,.013,1.68],[2.471,.006,.88],[3.859,.0013,.41]])tone(outBus,hz*r,hz*r,d,g*a);
    }
  }
  function listen(){
    const s=G.save?.settings;
    if(!s?.ambient||s.quiet||pageAway||windowHidden||document.hidden||!PP.started||PP.sleepTime?.())return null;
    const volume=clamp(Number(s.ambientVol??.5));
    if(!volume||SOURCES.every(([k])=>off(k)))return null;
    const island=!!G.isle;
    if(!island&&(!PP.scene?.active?.()||PP.scene.hidden?.()))return null;
    const fp=island?PP.isle.fpState?.():null,r=fp?.rail;
    // 坐到海上后不能还听见出发岛炉火、蝉鸣和林鸟。以当前最近岛的气候修正风雨。
    const id=r?'tide':island?(PP.isle.dest?.()||'castle'):PP.scene.view();
    const cabin=r&&r.view==='eyes'&&PP.TIDE_RIDE?.inside(r)&&r.door<.46;
    const room=r?(cabin?'coach':''):island?roomAt(id,fp):PP.scene.inside?.();
    const under=island?!!fp?.under:id==='sea'&&!room;
    const cave=!under&&(id==='cave'||id==='undergrove'),inside=!under&&!cave&&!!room;
    const e=island?PP.env.get():PP.env.at(id),raw=e.fx||{};
    const climate=r?r.layer||r.st.key:id;
    const local=island?PP.WEATHER3D?.climate?.(climate==='home'?null:climate,raw):null;
    const air=!under&&!cave,ice=id==='snow'||id==='antarctic';
    const rain=air&&!ice&&id!=='desert'?(local?.rain??raw.rain??0):0;
    const snow=air&&id!=='desert'?(ice?Math.max(raw.rain||0,raw.snow||0):local?.flakes??raw.snow??0):0;
    const storm=!!(rain&&raw.storm),wind=air?Math.min(3,raw.wind||0):0;
    const phase=e.time.phase,night=phase==='night',season=e.season,temp=e.weather?.temp??18;
    const tropical=id==='jungle'||id==='coffee',green=tropical||season!=='winter';
    const calm=!rain&&!storm&&!snow,open=air&&!inside;
    const t=Number.isFinite(G.t)?G.t:performance.now()/1000;
    const levels={},pan={},wanted=new Set(),notes=[];
    function level(key,value,point){
      const gain=value*(point?.volume??1);
      if(gain>.0001&&!off(sounds[key][1])){
        levels[key]=gain;wanted.add(sounds[key][2]);
        if(point)pan[key]=point.pan;
      }
    }
    function note(category,perSecond,fn,color){
      if(off(category))return;
      notes.push([perSecond,fn,color]);
      if(color)wanted.add(color);
    }
    level('rain',rain*.075);
    level('rainBody',rain>.5?(rain-.4)*.09:0);
    level('snowHush',snow ? .008+snow*.01 : 0);
    level('wind',([0,.018,.04,.065][wind]||0)*(1+Math.sin(t*.21)*.35));
    if(rain>0&&rain<.6)note('weather',4,rainTick,'pink');
    if(storm&&island)note('weather',.03,()=>thunder(false),'brown');
    const roll=r?clamp(Math.abs(r.train.speed)*.106):0;
    if(r){
      const swash=.038+.009*Math.sin(t*.573)+.006*Math.sin(t*1.42);
      level('water',swash*(.61+.39*clamp(1-r.hoist.z/68)));
      level('steel',roll*(cabin?.222:.116));
      level('wake',roll*roll*(cabin?.031:.021));
      if(cabin)level('room',.008);
      if(r.hoist.to)level('cable',.058);
      // 离开浅滩便不再有海鸥跟着车厢叫，隔窗和室外使用同一套环境滤波。
      const gull=!night&&calm&&PP.TIDE_GULLS?.audible(r.train,performance.now()*.001);
      if(!night&&calm)note('creature',gull?(cabin?.011:.068):0,gullCall);
      if(!off('scene'))wanted.add('pink');
    }else if(under){
      level('under',.09);
      level('water',.08+Math.sin(t*.25)*.02);
      note('scene',.25,bubbles);
    }else if(inside){
      level('room',.014);
      const fuel=G.save.econ?.fort?.fuel||0;
      // 圆形卧室和起居室没有旧图的壁炉。地窖石炉与 fort.dyn 的火焰用同一燃料阈值。
      const boiler=id==='castle'&&PP.FORT?.FIX?.find(s=>s.do==='stoke'&&s.room===room);
      if(boiler&&fuel>.2){
        const source=closest(fp,[{u:boiler.at[0],v:boiler.at[1]}],14);
        level('fire',.015+.024*clamp(fuel/100),source);
        note('indoor',1.6,crackle,'pink');
      }
    }else{
      const brook=id==='brook'?closest(fp,PP.BROOK?.spots,23):null;
      for(const [k,value] of Object.entries(profiles[id]||{})){
        let v=value;
        if(k==='grass'||k==='leaves')v*=(green?1:.35)*(1+wind*.55);
        if(k==='sand')v*=Math.max(id==='desert'?.25:0,wind);
        if(k==='whistle')v*=wind;
        if(k==='water'&&!green)v=0;
        if((k==='stream'||k==='streamLow')&&!green&&!cave)v*=.3;
        if(k==='city'&&night)v*=.35;
        level(k,v,brook&&k.startsWith('stream')?{...brook,volume:.26+.74*brook.volume}:null);
      }
      if(id==='castle'&&fp?.q){
        // 溶洞上方是岩石，只有林间泉通向空气，东侧出水口冬季结冰。
        const fall=PP.FORT?.FALL,pool=PP.CITY?.POND||PP.FORT?.POOL_L;
        if(fall&&season!=='winter'&&snow<=.3){
          const point=closest(fp,[{u:fall[0],v:fall[1],z:0}],18);
          level('stream',.027,point);level('streamLow',.048,point);
        }
        if(pool){
          const pond={u:(pool.u0+pool.u1)/2,v:(pool.v0+pool.v1)/2,z:PP.FORT?.LAKE?.z};
          level('water',.05,closest(fp,[pond],14));
        }
      }
      if(id==='metro'&&fp?.q){
        const shore=PP.METRO3D?.spots,water=closest(fp,waveSites(PP.METRO3D),12);
        if(water)level('water',.052,water);
        const m=G.save.econ?.metro,batch=Array.isArray(m?.road)&&PP.METRO?.activeBoat?.(m);
        const dock=shore?.find(s=>s.id==='landing');
        const now=Date.now();
        if(dock&&batch?.sail<=now&&batch.until>now){
          level('launch',.04,closest(fp,[dock],14));
        }
      }
    }
    if(cave){
      note('scene',.55,caveDrip);
      if(night)note('creature',.095,batSqueak);
      if(!off('scene'))wanted.add('echo');
    }
    const waves=open&&['beach','sea','antarctic'].includes(id)&&!off('scene');
    if(waves){level('surf',.08);level('surfHiss',.012);}
    if(open&&ice){
      note('scene',.01,iceCreak,'brown');
      if(id==='antarctic'&&!night&&calm)note('creature',.03,penguinCall);
    }
    const lapOn=open&&green&&id==='lake'&&!off('scene');
    if(lapOn)note('scene',.16,drip);
    if(open&&calm){
      if(!night&&green&&songbirds.has(id))note('creature',(id==='forest'||tropical ? .18 : .09)*(phase==='dawn'?2.5:1),bird);
      if(!night&&green&&id==='forest')note('creature',.012,woodpecker,'pink');
      if(!night&&id==='jungle')note('creature',.05,parrotCall);
      if(night&&id==='forest')note('creature',.025,owl);
      if(!night&&(id==='sea'||id==='beach'))note('creature',.03,gullCall);
      if(!island&&!night&&id==='farm'){
        const visible=id=>G.pets?.some(p=>p.d?.species===id&&!p.held&&!p.sleeping&&!p.inDen);
        if(visible('cow'))note('creature',.025,cowbell);
        if(visible('chick'))note('creature',.021,hen,'pink');
      }
      if(!night&&(id==='orchard'||id==='pasture')){
        const spots=PP.COUNTRY3D?.sites?.(id)||[];
        const by=(kind,r)=>closest(fp,spots.filter(s=>s.kind===kind),r);
        if(id==='orchard'){
          const hive=by('hive',8);
          if(hive&&green&&temp>10)level('bees',.043,hive);
        }else{
          const cow=by('trough',19),nest=by('nest',16);
          if(!cow||cow.volume>.04)note('creature',.025*(cow?.volume??1),cowbell);
          if(!nest||nest.volume>.04)note('creature',.021*(nest?.volume??1),hen,'pink');
        }
      }
      if(id==='academy')note('scene',.006,bell);
      if(chirp.has(id)&&green&&(tropical||temp>12)){
        const abundance=G.save.econ?.eco?.pop?.cricket??.6;
        if(tropical||night)level('insects',(tropical ? .009 : .006)*(.35+abundance));
        if(night)note('creature',.35+abundance,cricket);
        if(night&&season==='summer'&&(id==='lake'||id==='brook'))note('creature',.15,frog,'brown');
      }
    }
    if(!notes.length&&!Object.keys(levels).length)return null;
    const key=[island,id,under,room,season,phase,rain,snow,storm,levels.fire>0,
      ...SOURCES.map(([src])=>off(src)),...notes.map(n=>n[1].name)].join('|');
    const duck=s.autoQuiet!==false&&PP.F?.working?.() ? .45 : 1;
    return {key,rail:!!r,roll,levels,pan,wanted,notes,inside,under,waves,lapOn,t,wind,rain,storm,gain:.9*volume*duck};
  }
  function bell(){
    hear('学院钟声','scene');
    for(const [m,v] of [[1,.014],[2.4,.006],[3.9,.003]])tone(outBus,330*m,330*m,3,v);
  }

  function tick(){
    const p=listen();
    if(!p){stop(document.hidden||pageAway||windowHidden);return;}
    if(!init())return;
    insideTide=p.rail;
    const t=ac.currentTime;
    if(place!==p.key){
      stopNotes();place=p.key;
      outLP.frequency.setTargetAtTime(p.inside?650:p.under?550:12000,t,.12);
      outBus.gain.setTargetAtTime(p.inside ? .3 : 1,t,.12);
    }
    master.gain.setTargetAtTime(p.gain,t,.22);
    for(const k of Object.keys(beds))if(!p.levels[k])retire(k);
    if(!p.wanted.has('echo'))removeEcho();
    for(const k in buffers)if(!p.wanted.has(k))delete buffers[k];
    for(const [k,v] of Object.entries(p.levels)){
      if(!buffers[sounds[k][2]])continue;
      const b=beds[k]??=bed(k);
      if(k==='surf'||k==='surfHiss')continue;
      b.g.gain.setTargetAtTime(v,t,k==='wind'?1.2:.28);
      b.pan?.pan.setTargetAtTime(p.pan[k]??0,t,.11);
      if(k==='rain')b.f.frequency.setTargetAtTime(700-p.rain*250,t,2);
      if(k==='wind')b.f.frequency.setTargetAtTime(330+Math.sin(p.t*.13)*120+p.wind*40,t,1.5);
      if(k==='steel')b.f.frequency.setTargetAtTime(86+113*p.roll,t,.148);
      if(k==='wake')b.f.frequency.setTargetAtTime(637+838*p.roll,t,.24);
      if(k==='whistle')b.f.frequency.setTargetAtTime(600+Math.sin(p.t*.07)*260+Math.sin(p.t*.19)*90,t,2);
    }
    if(buffers.echo&&!echo){
      echo=ac.createConvolver();echo.buffer=buffers.echo;
      echoBus=ac.createGain();echoBus.gain.value=.9;echoBus.connect(echo).connect(outBus);
    }
    if(p.waves&&beds.surf&&beds.surfHiss&&t>=nextWave)nextWave=t+wave(p.wind>=2||p.storm);
    if(p.lapOn&&buffers.brown&&t>=nextLap){lap();nextLap=t+U.rand(1.2,3.5);}
    const now=performance.now(),dt=last?clamp((now-last)/1000):0;
    last=now;
    for(const [rate,fn,color] of p.notes){
      if(dt&&(!color||buffers[color])&&Math.random()<1-Math.exp(-dt*rate))fn();
    }
    load(p);
  }
  function layers(){
    if(ac?.state!=='running')return [];
    const p=listen();
    if(!p||p.key!==place)return [];
    const result=[];
    for(const k in beds){
      if(k==='surf'&&!beds.surfHiss||k==='surfHiss'&&!beds.surf)continue;
      if(p.levels[k])result.push({name:sounds[k][0],src:sounds[k][1]});
    }
    if(echo)result.push({name:'洞穴回声',src:'scene'});
    const now=performance.now();
    for(const [name,[src,at]] of heard){
      if(now-at<25000&&!off(src))result.push({name:name+'（偶尔）',src});
    }
    return result;
  }
  PP.ambientThunder=near=>{
    if(ac?.state==='running'&&buffers.brown&&listen()?.storm)thunder(near);
  };
  PP.ambient={tick,layers,SOURCES,stop,rail};
  function gesture(){if(ac&&ac.state!=='running'&&listen())resume(true);}
  window.addEventListener('pointerdown',gesture,true);
  window.addEventListener('keydown',gesture,true);
  window.addEventListener('pagehide',()=>{pageAway=true;stop(true);});
  window.addEventListener('pageshow',()=>{pageAway=false;tick();});
  // 桌面壳保持后台计时，托盘隐藏可在 document.hidden 仍为 false 时发生。
  window.petAPI?.onWindowHidden?.(hidden=>{windowHidden=!!hidden;if(windowHidden)stop(true);else tick();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop(true);else tick();});
  setInterval(tick,250);
})();
