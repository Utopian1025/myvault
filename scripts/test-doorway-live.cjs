// 实际屏幕渲染、计时与键盘移动。按测试目的摆一次起点和朝向，门两侧均连续行走，期间不改坐标或游戏时钟。
// node scripts/test-doorway-live.cjs 证据目录 forest,metro 0,8 960x640 [photo|timing|keys] [spring]
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const [out,places='forest,sea,metro,brook',distances='0,4,8,14',size='960x640',kind='photo',season='spring']=process.argv.slice(2);
const [width,height]=size.split('x').map(Number);
assert(out&&width>=320&&height>=300);
fs.mkdirSync(out,{recursive:true});
const save=(name,obj)=>fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify(obj,null,2));
async function test(page){
  page.setDefaultTimeout(90000);
  page.on('console',m=>{if(m.type()==='warning'&&/GL_|WebGL|门|错误|失败/.test(m.text()))console.warn(m.text().slice(0,370));});
  await page.exposeFunction('proof',(file,base64)=>fs.writeFileSync(path.join(out,file+'.jpg'),Buffer.from(base64,'base64')));
  const driver=await page.evaluate(({season,kind})=>{
    const P=window.PP,I=P.isle,S=P.G.save.settings,G=P.g3,D=I.fpDebug,W=P.DOORWAY;
    if(window.petAPI||!G.init()||!W)throw Error('需要隔离档与已载入的渲染器');
    const gl=G.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const driver=gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL||gl.RENDERER);
    if(/basic render|software|warp|swiftshader|llvmpipe/i.test(driver))throw Error(driver);
    P.season=()=>season;
    Object.assign(S,{fpFull:true,fpMap:false,fpHands:true,fpMouse:false,fpKeysHide:true,fpDist:0,
      fpAdaptive:true,fpSpeed:1,isleBg:true,fpQ:'fine',islePix:false,weather:'sunny',seasonFix:season});
    const old=P.env.get,env=old(),hour=season==='autumn'?17.9:11.45;
    P.env.get=()=>({...env,holiday:null,time:{...env.time,phase:hour>17?'dusk':'day',hour,light:hour>17?.58:1,rise:6,set:18.15}});
    P.setView('isle');I.sync();I.fpStart();
    const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve)),now=()=>performance.now();
    async function delay(ms){const t=now();do await frame();while(now()-t<ms);}
    const f=I.fpState(),draw=G.draw;
    let capture=null,latest,store=null;
    const signed=()=>{
      const id=I.dest(),p=D.portalFrame(id),q=D.portalLocal(f.q,p);
      return {...q,id};
    };
    const check=()=>{
      const code=gl.getError();
      if(code||gl.isContextLost()||f._herr||W.stats().failed)throw Error('绘制错误 '+JSON.stringify([code,f._herr,W.stats()]));
    };
    function shot(name,frame){
      if(!store||store.has(name))return;
      const c=document.createElement('canvas');c.width=frame.width;c.height=frame.height;
      c.getContext('2d').drawImage(frame,0,0);store.set(name,c);
    }
    G.draw=function(s,o){
      if(!o.fp||!o.horizon||o.pickAt||o.mode||o.occ||o.cutPass||o.scissor)return draw.apply(this,arguments);
      const start=now(),cv=draw.apply(this,arguments),end=now();
      latest=o;
      if(capture&&cv){
        const {id,depth,side}=signed(),arrived=id!==capture.from,frames=capture.frames;
        const event=arrived&&!capture.arrived;
        if(event){capture.arrived=true;capture.index=frames.length;}
        const entry={id,depth,side,cross:event,eye:o.fp.eye,yaw:o.fp.yaw,pitch:o.fp.pitch,cam:o.fp.third,z:f.q.z,
          fade:f.fade||0,time:start,submit:end-start,w:cv.width,h:cv.height,ticks:W.stats().draws,blocked:D.bodyHits(f.q.u,f.q.v,f.q.z+.03,7.65)};
        frames.push(entry);
        if(store){
          if(!arrived){
            if(depth<-.55&&depth>-1.52)shot('approach',cv);
            if(depth>=-.47)shot('threshold',cv);
            if(depth>=-.148)shot('lip',cv);
          }else if(event)shot('step',cv);
          else if(depth<-1.52)shot('beyond',cv);
        }
      }
      return cv;
    };
    function pondState(){const {poses,...stats}=P.FORT.aquaState();return {...stats,seen:poses.length};}
    function newCapture(from){
      capture={from,frames:[],arrived:false,index:-1};
      if(kind!=='timing')store=new Map();
    }
    const percentile=(a,p)=>a.slice().sort((a,b)=>a-b)[Math.min(a.length-1,Math.floor(a.length*p))];
    window.testPassage={
      async setup(id,dist,side){
        if(I.dest())throw Error('需要从城堡起步');
        S.gateSel=id;S.fpDist=dist;
        const p=D.portalFrame(null),back=kind==='keys'?2.61:8.67,u=p.u-p.nx*back-p.ny*side,v=p.v-p.ny*back+p.nx*side;
        const g=D.surf(u,v,p.z+2.1);
        if(!Number.isFinite(g.z)||D.bodyHits(u,v,g.z,7.8))throw Error('不可站立的起点 '+[u,v,g.z]);
        f.keys.clear();
        Object.assign(f.q,{u,v,z:g.z,lv:1});
        Object.assign(f,{yaw:Math.atan2(p.ny,p.nx),pitch:-.144,air:false,vz:0,camZ:null,swim:false,under:false,auto:null,pose:null,crouch:false,crouchT:false,bankAim:null});
        D.doorWalk();
        await delay(650);
        check();
        return {p,q:{...f.q},hot:D.hot()?.k,fp:latest?.fp};
      },
      async faceBack(){
        const id=I.dest(),p=D.portalFrame(id);
        if(!id)throw Error('未离开浮岛');
        f.yaw=Math.atan2(p.ny,p.nx);f.pitch=-.135;
        await delay(490);check();return signed();
      },
      async ready(back,push){
        const from=I.dest();
        if(push)D.doorPush(back);
        const begin=now();
        for(;;){
          const d=D.portalStatus();
          if(d.error||d.fallback||now()-begin>30000)throw Error('准备门后景观 '+JSON.stringify(d));
          if(d.ready)break;
          await frame();
        }
        await delay(990);
        check();
        if(!latest.beyond)throw Error('门未打开 '+JSON.stringify([D.hot()?.k,from,latest.fp,signed(),D.portalStatus()]));
        const stats=W.stats(),view={...latest.fp},hot=D.hot()?.k;
        if(!stats.draws)throw Error('门内没有绘制对岸');
        const state={from,view,stats,hot,aquatic:pondState(),ready:D.portalStatus(),q:{...f.q}};
        if(kind!=='timing'){store=new Map();shot('open',G.canvas());
          await this.saveShot('open',store.get('open'));store=null;}
        newCapture(from);return state;
      },
      reached(){return capture?.arrived&&signed().depth<(capture.from?-8.61:-2.19);},
      async saveShot(name,c){
        const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
        let samples=0,visible=0,max=0,min=900,mean=0;
        for(let x=.37*c.width|0;x<c.width*.63;x+=3)for(let y=.30*c.height|0;y<c.height*.68;y+=3){
          const i=4*(x+c.width*y),k=pixels[i]+pixels[i+1]+pixels[i+2];
          samples++;if(k>20&&pixels[i+3]>80)visible++;max=Math.max(max,k);min=Math.min(min,k);mean+=k;
        }
        await window.proof(this.prefix+'-'+name,c.toDataURL('image/jpeg',.94).split(',')[1]);
        return {name,visible:visible/samples,max,min,mean:mean/(3*samples)};
      },
      async finish(){
        const result=capture,pics=store;capture=null;store=null;
        check();
        const rows=result.frames,j=result.index,images=[];
        if(pics)for(const [name,c]of pics)images.push(await this.saveShot(name,c));
        const dt=rows.slice(1).map((r,i)=>r.time-rows[i].time);
        const a=rows[j-1],b=rows[j];
        let change;
        if(a&&b){
          const f=W.camera({eye:a.eye,yaw:a.yaw,pitch:a.pitch},D.portalFrame(a.id),D.portalFrame(b.id));
          change={yaw:Math.atan2(Math.sin(b.yaw-f.yaw),Math.cos(b.yaw-f.yaw)),pitch:b.pitch-f.pitch,
            z:b.eye[2]-f.eye[2],xy:Math.hypot(b.eye[0]-f.eye[0],b.eye[1]-f.eye[1]),ms:b.time-a.time};
        }
        return {summary:{n:rows.length,j,change,max:Math.max(...dt),p95:percentile(dt,.95),maxDraw:Math.max(...rows.map(r=>r.submit)),fade:rows.filter(r=>r.fade).length,blocked:rows.filter(r=>r.blocked).length,
          shots:images,state:W.stats(),aquatic:pondState(),end:signed()},frames:rows};
      }
    };
    return driver;
  },{season,kind});
  const photos=kind!=='timing',results={driver,size,kind,season,pairs:[]};
  const cdp=process.env.DESKTOPIA_DOOR_PROFILE==='1'?await page.context().newCDPSession(page):null;
  if(cdp)await cdp.send('Profiler.enable');
  let seq=0;
  for(const id of places.split(','))for(const dist of distances.split(',').map(Number)){
    const start=await page.evaluate(({id,dist,side})=>testPassage.setup(id,dist,side),{id,dist,side:(seq++%2?.24:-.16)});
    for(const back of [false,true]){
      const prefix=id+'-'+dist+(back?'-return':'-go');
      await page.evaluate(name=>{testPassage.prefix=name;},prefix);
      if(back)await page.evaluate(()=>testPassage.faceBack());
      if(!back&&kind==='keys')await page.keyboard.press('e');
      const ready=await page.evaluate(({back,push})=>testPassage.ready(back,push),{back,push:kind!=='keys'&&!back});
      if(photos)await page.screenshot({path:path.join(out,prefix+'-hud.jpg'),quality:94});
      if(cdp)await cdp.send('Profiler.start');
      await page.keyboard.down('w');
      try{await page.waitForFunction(()=>testPassage.reached(),null,{timeout:6800});}
      catch(err){
        const state=await page.evaluate(()=>testPassage.finish());
        save(prefix+'-failed',state);await page.screenshot({path:path.join(out,prefix+'-failed.jpg')});
        throw Error(prefix+' 行走未到达 '+JSON.stringify(state.summary));
      }finally{await page.keyboard.up('w');}
      const row=await page.evaluate(()=>testPassage.finish());
      if(cdp){
        const {profile}=await cdp.send('Profiler.stop');
        fs.writeFileSync(path.join(out,prefix+'.cpuprofile'),JSON.stringify(profile));
      }
      const r=row.summary;
      save(prefix,{start,ready,...row});
      console.warn('PLAYTEST '+prefix+' '+JSON.stringify([r.n,r.j,r.p95.toFixed(1),r.max.toFixed(1),r.change?.ms.toFixed(1),r.blocked,r.fade]));
      assert.equal(r.end.id,back?null:id);
      assert.equal(r.blocked+r.fade,0,'穿模或淡出 '+prefix);
      assert(r.j>0&&r.change&&r.change.xy<1.3&&Math.abs(r.change.yaw)<.015&&Math.abs(r.change.pitch)<.02,'过门视角跳变 '+prefix);
      if(back){
        assert(r.aquatic.ready&&r.aquatic.habitats>26,'栖息地未就绪 '+JSON.stringify(r.aquatic));
        assert.equal(r.aquatic.calculated,ready.aquatic.calculated,'行走时同步重算了栖息地');
      }
      if(photos){
        assert(r.shots.some(s=>s.name==='step')&&r.shots.some(s=>s.name==='approach'));
        for(const s of r.shots)assert(s.visible>.884&&s.max-s.min>32,prefix+' '+JSON.stringify(s));
      }
      results.pairs.push({prefix,...r});
      save('trips',results);
    }
  }
  return {driver,walks:results.pairs.length,frames:results.pairs.reduce((n,x)=>n+x.n,0)};
}
runPlaytest(test,{viewport:{width,height},nativeGPU:true}).catch(err=>{console.error(err);process.exitCode=1;});
