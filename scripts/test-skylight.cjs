// node scripts/test-skylight.cjs [证据目录] [待比对的天空脚本目录]
// 只验时钟、气候、天球、远山轮廓和资源生命周期。着色器和画面另用 test-skylight-gpu.cjs。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=path.resolve(__dirname,'../renderer/js');
const [out,folder=source]=process.argv.slice(2);
const settings={weather:'clear'},P={U:{clamp:(x,a,b)=>Math.max(a,Math.min(b,x))},G:{save:{settings}},holiday(){return null;}};
let now=0;
class LocalClock extends Date {
  constructor(...a){if(a.length)super(...a);else super(now);}
  static now(){return now;}
}
const env=vm.createContext({window:{PP:P},console,Date:LocalClock,performance:{now:()=>now},setInterval(){}});
const modules=['env','horizons','weather3d','dioramaSky'];
for(const name of [...modules,'dio','isle3d','wildlands3d','isleRoots','brook3d','vellora','metroTerrain','coveHouses','tideGardens','craftyards','metro3d','gateCrown3d','dest3d']){
  const root=modules.includes(name)?folder:source;
  const file=path.resolve(root,name+'.js');
  vm.runInContext(fs.readFileSync(file,'utf8'),env,{filename:file});
}
const H=P.HORIZON,places=[...P.DEST.LIST,null],report={sky:[],profiles:[],pixel:[],standins:0};
const close=(a,b,epsilon=1e-8)=>assert.ok(Math.abs(a-b)<epsilon,a+' ≠ '+b);
const vecDist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
const colors=s=>[...s.sun,...s.sky,...s.gnd,...s.top,...s.bot,s.lit,s.solar.day,s.solar.twi,s.solar.night];
function verify(s){
  assert(colors(s).every(x=>Number.isFinite(x)&&x>=0&&x<=1.19));
  for(const n of [s.dir,s.solar.sun,s.solar.moon])close(Math.hypot(...n),1);
  assert(s.dir[2]>.04);
  assert(s.solar.day>=0&&s.solar.day<=1&&s.lit>=0&&s.lit<=1);
  assert(s.solar.phase>=0&&s.solar.phase<1);
}
function sampleDate(month,day,minute,seconds=0){
  now=new Date(2026,month-1,day,0,minute,seconds).getTime();
  // env.get 只缓存一秒。重置不同月份的测试时，换一次固定季节标志触发读取。
  if(P.env.get().date.getTime()!==now){
    settings.seasonFix='autumn';P.env.get();delete settings.seasonFix;
  }
  const e=P.env.get();assert.equal(e.date.getTime(),now);return e;
}
function clocks(){
  for(const month of [1,3,6,9,12]){
    let prev=null,last='',turns=0,largest=0,step=0,upper=0,subMinute=0,shadow=0,lightingStep=0;
    const stages=[];
    for(let m=0;m<=1440;m++){
      const e=sampleDate(month,14,m),state=H.lighting(e,e.fx,0,e.season);
      const {phase,hour,rise,set}=e.time;
      assert(Number.isFinite(rise)&&Number.isFinite(set));
      verify(state);
      const solar=state.solar;
      if(hour>rise&&hour<set)assert(solar.sun[2]>-1e-6);
      else assert(solar.sun[2]<1e-6);
      const next=sampleDate(month,14,m,46);
      const late=H.lighting(next,next.fx,0,next.season);
      close(vecDist(state.dir,late.dir),0);
      subMinute=Math.max(subMinute,vecDist(solar.sun,late.solar.sun));
      lightingStep=Math.max(lightingStep,Math.abs(solar.day-late.solar.day));
      upper=Math.max(upper,solar.sun[2]);
      if(prev){
        largest=Math.max(largest,vecDist([0,...colors(state)],[0,...colors(prev)]));
        step=Math.max(step,vecDist(solar.sun,prev.solar.sun));
        shadow=Math.max(shadow,vecDist(state.dir,prev.dir));
      }
      if(last!==phase){
        if(last)turns++;
        stages.push([m,phase,+solar.day.toFixed(4),+solar.sun[2].toFixed(4)]);
      }
      prev=state;last=phase;
    }
    assert.equal(turns,4);
    assert(largest<.09&&step<.009&&subMinute>.001,JSON.stringify({month,largest,step,subMinute}));
    assert(shadow<.12&&lightingStep>.005);
    report.sky.push({month,stages,largest,step,subMinute,lightingStep,shadow,upper});
  }
  assert(report.sky[2].upper>report.sky[0].upper);
  const p=sampleDate(10,5,0);
  for(const phase of ['night','dusk','dawn','day']){
    const t=H.lighting({...p,time:{...p.time,phase}},{},0,'summer');
    if(phase==='day')assert.equal(t.solar.day,1);
    if(phase==='night')assert.equal(t.solar.day,0);
    if(/dawn|dusk/.test(phase))assert(t.solar.twi>.2);
    report.standins++;
  }
  const phases=[];
  for(let d=1;d<=31;d++)phases.push(H.lighting(sampleDate(12,d,1380),{},0,'winter').solar.lunar);
  assert(Math.min(...phases)<.005&&Math.max(...phases)>.995);
  for(let i=1;i<phases.length;i++)assert(Math.abs(phases[i]-phases[i-1])<.11);
  report.moon=phases.map(v=>+v.toFixed(4));
  // 跨月、跨节气、跨年都复测，尤其是没有城市、日出日落表按月更换的环境。
  let turn=0,bodyStep=0,moonStep=0;
  for(let day=1;day<=365;day++){
    const noon=sampleDate(1,day,720);
    const at=(e,season=e.season)=>H.lighting(e,e.fx,0,season).solar;
    const spring=at({...noon,fix:'spring'},'spring'),winter=at({...noon,fix:'winter'},'winter');
    assert(spring.sun[2]>winter.sun[2]);
    const a=at(sampleDate(1,day,1439,59)),b=at(sampleDate(1,day,1440));
    turn=Math.max(turn,Math.abs(Math.sin(a.sidereal-b.sidereal)));
    bodyStep=Math.max(bodyStep,vecDist(a.sun,b.sun));
    moonStep=Math.max(moonStep,vecDist(a.moon,b.moon));
  }
  assert(turn<.0001&&bodyStep<.0002&&moonStep<.0005);
  report.midnight={days:365,turn,bodyStep,moonStep};
}

// 不调用浏览器。记录每一张贴图的尺寸和释放，核对上行参数及穿过午夜时的时钟。
function mockContext(){
  const open=new Set(),uniforms={},hooks={};
  const no=()=>{};
  const gl={
    canvas:{addEventListener(type,fn){hooks[type]=fn;}},
    createTexture(){const q={};open.add(q);return q;},
    bindTexture(target,item){if(item)assert(open.has(item));this.bound=item;},
    deleteTexture(item){assert(open.delete(item));},
    texImage2D(...a){const value=a.at(-1);if(a.length===9)this.bound.bytes=value;},
    activeTexture(value){this.unit=value;},
    createFramebuffer:()=>({}),createVertexArray:()=>({}),checkFramebufferStatus:()=>1,FRAMEBUFFER_COMPLETE:1,
    bindFramebuffer:no,framebufferTexture2D:no,drawBuffers:no,readBuffer:no,viewport:no,clearDepth:no,clear:no,
    enable:no,disable:no,drawArraysInstanced:no,blendFuncSeparate:no,
    bindVertexArray:no,useProgram:no,texParameteri:no,generateMipmap:no,depthMask:no,drawArrays:no,
    TEXTURE0:0,TEXTURE4:4,TEXTURE5:5,TEXTURE8:8,TEXTURE10:10
  };
  function record(key,...values){
    assert(key&&values.every(Number.isFinite),'参数缺失或非法 '+key);
    uniforms[key]=values;
  }
  gl.uniform1i=gl.uniform1f=gl.uniform2f=gl.uniform3f=gl.uniform4f=record;
  gl.uniform2fv=gl.uniform3fv=(k,v)=>record(k,...v);
  function compile(v,f){
    assert(v.startsWith('#version 300 es')&&f.startsWith('#version 300 es'));
    const u={};
    for(const [,list] of (v+f).matchAll(/uniform\s+(?:(?:highp|mediump|lowp)\s+)?\w+\s+([^;{}]+);/g)){
      for(const term of list.split(',')){
        const id=term.trim().replace(/\s*\[\d+\]$/,'');
        assert(/^\w+$/.test(id),'无法读取 GLSL uniform '+term);
        u[id]=id;
      }
    }
    return {u};
  }
  return {gl,compile,open,uniforms,hooks};
}

// 用实际上传到天气着色器的风偏，核对数小时后的风向切换与周期接头。
function precip(){
  const {gl,compile,open,uniforms,hooks}=mockContext(),W=P.WEATHER3D;
  const view={fp:{eye:[0,12,3],yaw:.5,pitch:.114},rain:.45,flakes:.4,lit:1,wind:.7,
    skyBot:[.7,.8,.9],horizon:{solar:{gust:0,twi:.39}}};
  const records=[];
  gl.drawArraysInstanced=(mode,index,m,count)=>records.push({amount:uniforms.uStrength[0],count,air:uniforms.uAir});
  const step=(time,gust)=>{
    const old=records.length;
    view.time=time;view.horizon.solar.gust=gust;
    W.prepare(gl,[],view,compile);
    W.draw(gl,[],view,compile,{},null,962,668,1,.407);
    assert.equal(records.length-old,2);
    assert.equal(records.at(-1).air[3],1);
    assert.equal(records.at(-2).air[3],0);
    assert.equal(gl.unit,0);assert.equal(open.size,1);
    assert(uniforms.uLitSky.every(x=>x>0&&x<1));
    const [x,y,vx,vy]=uniforms.uDrift;
    return [x,y,uniforms.uAir[0],vx,vy];
  };
  const periodic=(a,b,n)=>Math.abs(a-b-Math.round((a-b)/n)*n);
  let driftPeak=0,dropPeak=0;
  const dt=.0125;
  for(const t of [540,5400,86400,259200,2592000]){
    const a=step(t-dt,.8),b=step(t-dt,.15),c=step(t,.15);
    assert.deepEqual(a.slice(0,3),b.slice(0,3));
    assert(a[3]>b[3]);
    close(periodic(c[0],b[0],4300),dt*(b[3]+c[3])*.5,1e-7);
    close(periodic(c[1],b[1],43),dt*(b[4]+c[4])*.5,1e-7);
    for(let k=74;k<=113;k++)driftPeak=Math.max(driftPeak,periodic(c[0]*k/100,a[0]*k/100,43));
    for(let m=25;m<=510;m++){
      if(m>54&&m<370)continue;
      const v=m/10;
      dropPeak=Math.max(dropPeak,Math.abs(periodic(c[2]*v,a[2]*v,54)-dt*v));
    }
  }
  assert(dropPeak<1e-7&&driftPeak<.016);
  for(const prop of ['cave','immersed'])W.draw(gl,[],{...view,[prop]:true},compile,{},null,962,668,1,.407);
  assert.equal(records.length,30);
  assert.equal(typeof hooks.webglcontextlost,'function');
  report.precipitation={passes:records.length,periods:5,driftPeak,dropPeak,example:records.slice(-2)};
}
// 等距小窗独立走 2D 裁切。宽矮和高窄窗口都要保住色值、变换和裁剪栈。
function isoSamples(){
  const audit=report.iso={rows:0,auroras:0,moons:0,images:0,ridgeClips:0};
  const valid=(...items)=>assert(items.every(Number.isFinite));
  const stack=[],gradient={addColorStop(at,color){assert(at>=0&&at<=1&&!color.includes('NaN'));}};
  const context={
    save(){stack.push(this.globalCompositeOperation);},
    restore(){assert(stack.length);this.globalCompositeOperation=stack.pop();},
    set globalAlpha(v){assert(v>=0&&v<=1);},
    globalCompositeOperation:'source-over',
    drawImage(im,x,y,w,h,...dims){
      valid(x,y,w,h,...dims);assert(x>=0&&y>=0&&w>0&&h>0);
      assert(x+w<=im.naturalWidth+1e-7&&y+h<=im.naturalHeight+1e-7);audit.images++;
    },
    createLinearGradient(...args){valid(...args);if(this.globalCompositeOperation==='lighter')audit.auroras++;return gradient;},
    createRadialGradient(...args){valid(...args);return gradient;},
    fillRect:valid,moveTo:valid,lineTo:valid,transform:valid,
    translate:valid,rotate:valid,scale:valid,arc:valid,
    ellipse(x,y,rx,ry,rot,a,b){valid(x,y,rx,ry,rot,a,b);assert(rx>=0&&ry>=0);},
    beginPath(){},fill(){},closePath(){},
    clip(){if(this.globalCompositeOperation==='lighter')audit.ridgeClips++;else audit.moons++;}
  };
  assert.equal(H.paint(context,0,0,12,12,{},0),false);
  return (view,weather,w,h)=>{
    const {id,phase}=view.horizon,b=H.profile(id);
    const before=audit.auroras,moon=audit.moons;
    assert(H.paint(context,31,22,w,h,view,.873*audit.rows));
    audit.rows++;
    assert.equal(audit.images,audit.rows);
    assert.equal(stack.length,0);
    assert.equal(context.globalCompositeOperation,'source-over');
    if(!b.polar||phase!=='night'||view.horizon.solar.cloud>=.93)assert.equal(audit.auroras,before);
    if(b.polar&&phase==='night'&&weather==='clear')assert.equal(audit.auroras,before+1);
    if(b.rock||phase!=='night'||view.horizon.solar.cloud>=.93)assert.equal(audit.moons,moon);
  };
}
function assets(){
  const {gl,compile,open,uniforms,hooks}=mockContext();
  const iso=isoSamples();
  let rows=0,t=0;
  const names=new Set();
  assert.equal(H.prepare('forest'),null);
  assert.equal(H.draw(gl,{},compile),false);
  for(const id of places){
    const b=H.profile(id),name=b.name;
    const {width,height}=require('./vista-image.cjs').readVista(path.resolve(source,'../art/vistas',name+'.js'));
    assert(!names.has(name));names.add(name);
    const before=[...open],info={loaded:true,im:{naturalWidth:width,naturalHeight:height}};
    const seasons=['winter','spring','summer','autumn'];
    for(const season of seasons)for(const [weather] of P.WEATHER)for(const phase of ['dawn','day','dusk','night']){
      settings.weather=weather;settings.seasonFix=season;
      now+=5100;
      const e=P.env.get(),climate=P.WEATHER3D.climate(id,e.fx);
      const fx={...e.fx,rain:climate.rain,snow:climate.flakes};
      if(b.rock){fx.cloud=0;fx.fog=0;fx.dark=0;fx.storm=false;fx.wind=0;}
      if(id==='desert'){fx.cloud=Math.min(.35,fx.cloud);fx.dark=0;fx.storm=false;}
      if(!climate.rain)fx.storm=false;
      const overcast=Math.min(1,fx.cloud*.5+(climate.rain?.35:0)+(climate.flakes?.25:0)+fx.dark);
      const result=H.lighting({...e,time:{...e.time,phase}},fx,overcast,season,id);
      verify(result);
      if(phase==='night')assert(Math.max(...result.bot)<.47);
      if(phase==='day')assert(Math.min(...result.bot)>.55);
      if(phase==='night'&&weather==='storm')assert(Math.max(...result.top)<.22);
      const horizon={id,info,phase,solar:result.solar,overcast,tint:b.air||[1,1,1]};
      const view={horizon,time:t+=.032,wind:.34,w:971,h:611,fp:{yaw:-1,pitch:.09,fov:1.1},
        skyTop:result.top,skyBot:result.bot,...climate};
      assert(H.draw(gl,view,compile));rows++;
      iso(view,weather,1409,283);iso(view,weather,253,611);
      assert(open.size<=7&&gl.unit===0);
      if(phase==='night'&&weather==='windy'){
        const motion=uniforms.uMotion;
        H.draw(gl,{...view,fp:{...view.fp,yaw:2.4}},compile);
        assert.deepEqual(motion,uniforms.uMotion);
      }
    }
    const line=[...open].find(q=>!before.includes(q)&&q.bytes?.length===1024)?.bytes;
    assert(line&&Math.min(...line)>0&&Math.max(...line)<255);
    const sea=uniforms.uBasin[0];
    if(sea)assert(Math.max(...line)/255<sea+.012,id+' 远脊进入海面');
    report.profiles.push({id,name,width,height,min:Math.min(...line),max:Math.max(...line),sea});
  }
  assert.equal(places.length,19);assert.equal(open.size,7);
  assert.equal(report.profiles.filter(row=>row.sea>0).length,7);
  const field=[...open].find(q=>q.bytes?.length===262144);
  assert(field);
  report.cloudBytes=field.bytes.length;report.cases=rows;
  assert(report.iso.auroras>0&&report.iso.auroras===report.iso.ridgeClips&&report.iso.moons>0&&report.iso.rows===rows*2);
  report.cacheTextures=open.size;
  assert.equal(typeof hooks.webglcontextlost,'function');
}

function terrain(){
  let operations=[],marks=0,reflections=0;
  const target={beginPath(){},rect(){},clip(){},drawImage(cv,x,y,w,h,dx,dy,dw,dh){
    assert.equal(cv.getContext('2d'),this);
    assert.equal(this.imageSmoothingEnabled,false);
    assert(y<dy&&Math.abs(dx)<=6&&w===dw&&h===1&&dh===1);
    reflections++;
  },fillRect(x,y,w,h){
    if(h>=75&&w===1)operations.push([x,y,h]);
    if(['#76c6ac','#83bebc','#aba5d5'].includes(this.fillStyle)){
      assert.equal(w,1);assert.equal(h,2);assert(this.globalAlpha>0&&this.globalAlpha<=.53);marks++;
    }
  }};
  env.document={createElement(){return {getContext(){return target;}};}};
  for(const id of ['forest','mountain','desert','lake','antarctic','snow','jungle','beach','farm','academy','savanna','sea']){
    const V={cw:256,ch:169,meta:{},cam:{k:1,oy:86}};
    let ref='',clear=0,storm=0,sets=0;
    for(const [phase,fx] of [['day',{}],['night',{}],['night',{snow:1}],['night',{storm:true}],['dusk',{rain:.85}],['dawn',{fog:1}]]){
      marks=0;operations=[];
      const e={fx,time:{phase},season:'summer',date:new Date(2026,11,12,22)};
      const value=P.DIORAMA_SKY.draw(V,id,e);
      assert.strictEqual(P.DIORAMA_SKY.draw(V,id,e),value);
      const positions=JSON.stringify(operations);
      if(ref)assert.equal(positions,ref,id+' 改时段后山脊位移');
      if(!ref)ref=positions;
      if(fx.storm||fx.snow)storm+=marks;
      if(phase==='night'&&!fx.storm&&!fx.snow)clear=marks;
      sets++;
    }
    assert(clear>0===['antarctic','snow'].includes(id));
    assert.equal(storm,0);
    report.pixel.push({id,sets,clear,storm,strokes:operations.length});
  }
  report.reflections=reflections;
  assert(reflections>=36);
}
// 复现游戏中雷雨在南极变成雪后，晴天仍被说成“雨停了”的情况。
function dialogue(){
  const lines=[],checks=report.localWeather=[];
  let id=null,scene=null,inside=false,sleeping=false,hearts=0;
  P.isle={dest:()=>id};
  P.scene={active:()=>!!scene,view:()=>scene,inside:()=>inside};
  P.U.dateKey=d=>d.toDateString();P.U.pick=a=>a[0];
  P.hearts=()=>hearts++;
  P.F={main:()=>({sleeping,say(msg){lines.push(msg);}})};
  P.G.pets=[{d:{species:'duck'},sleeping:false,x:12,y:16}];P.G.S=1;
  P.G.save.flags={};P.G.isle=true;
  settings.seasonFix='summer';
  now=new Date(2027,6,13,22).getTime();
  function tick(weather,expected){
    settings.weather=weather;now+=5000;
    const count=lines.length,prev=hearts;
    P.env.tick();
    const speech=lines.slice(count);
    if(expected){assert.equal(speech.length,1);assert.match(speech[0],expected);}
    else assert.deepEqual(speech,[]);
    checks.push({id:P.G.isle?id||'castle':scene||'desktop',weather,speech,hearts:hearts-prev});
  }
  id='antarctic';tick('clear');tick('storm',/雪/);tick('clear',/雪停/);
  id='snow';tick('rain');tick('clear',/雪停/);
  for(const k of ['cave','undergrove','meadow'])assert(!P.DEST.LIST.includes(k));
  id='desert';tick('clear');tick('storm',/风/);tick('snow',/云/);
  assert.equal(hearts,0);
  id='sea';tick('clear');tick('heavysnow',/雨/);tick('clear',/雨停/);
  assert.equal(hearts,1);
  id='forest';tick('rain');tick('snow',/雪/);tick('windy',/风/);tick('clear',/放晴/);
  settings.quiet=true;tick('fog');settings.quiet=false;
  sleeping=true;tick('storm');sleeping=false;
  P.G.isle=false;scene='sea';tick('rain');tick('snow');
  scene='forest';tick('clear');tick('fog',/雾/);
  inside=true;tick('snow');tick('rain');inside=false;tick('rain');
  scene='cave';tick('clear');tick('rain');
  scene='undergrove';tick('rain');tick('heavysnow');
  scene=null;tick('clear');tick('drizzle',/小雨/);tick('clear',/雨停/);
  now=new Date(2027,6,14,12).getTime();
  tick('cloudy',/阴/);tick('clear',/太阳/);
  P.G.isle=true;id='forest';delete P.WEATHER3D;
  tick('clear');tick('snow',/雪/);
  assert.equal(hearts,2);
}
clocks();assets();precip();terrain();dialogue();
if(out){
  fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,'clock.json'),JSON.stringify(report,null,2));
}
console.log(JSON.stringify({passed:true,simulatedMinutes:report.sky.length*1441,places:report.profiles.length,weatherCases:report.cases,iso:report.iso.rows,speech:report.localWeather.length,coastLines:7,
  maxMinuteDelta:Math.max(...report.sky.map(q=>q.largest)),cache:report.cacheTextures,pixelCases:report.pixel.reduce((n,p)=>n+p.sets,0)},null,2));
