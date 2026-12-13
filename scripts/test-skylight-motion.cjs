// 游戏主循环实际计时。用 W 步行、V 切换视角，在测量窗外才截图或读回像素。
// node scripts/test-skylight-motion.cjs [目录] [sea,antarctic,metro,forest,castle] [1280x720] [每个测量窗毫秒]
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const [out,ids='sea,antarctic,metro,forest,castle',size='1280x720',duration='2500']=process.argv.slice(2);
const [width,height]=size.split('x').map(Number);
assert(out&&width>=380&&height>=280&&+duration>=850);
if(process.env.DESKTOPIA_GPU!=='1')throw Error('需设置 DESKTOPIA_GPU=1，以原生显卡运行');
fs.mkdirSync(out,{recursive:true});
async function main(page){
  const spec=await page.evaluate(()=>{
    const P=window.PP,I=P.isle,G=P.g3,H=P.HORIZON,S=P.G.save.settings;
    if(!G.init()||!H?.lighting||window.petAPI)throw Error('应在独立浏览器上下文运行');
    const gl=G.canvas().getContext('webgl2'),debug=gl.getExtension('WEBGL_debug_renderer_info');
    const driver=gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL||gl.RENDERER);
    if(/swiftshader|warp|llvmpipe|software|basic render/i.test(driver))throw Error(driver);
    const get=P.env.get;
    let env;
    function setTime(hour,weather){
      S.weather=weather;S.seasonFix='spring';get();S.seasonFix='summer';
      const e=get();
      if(e.weather.kind!==weather)throw Error('没有应用指定天气 '+weather);
      const phase=hour>18.7?'night':hour>17.1?'dusk':'day';
      const date=new Date(2026,11,24,0,Math.round(hour*60));
      const light=Math.max(0,Math.min(1,(18.9-hour)/1.8));
      env={...e,holiday:null,date,time:{...e.time,phase,hour,light,rise:6,set:18}};
    }
    setTime(13,'windy');
    P.env.get=()=>env;P.season=()=>'summer';
    Object.assign(S,{fpKeysHide:true,fpFull:true,fpHands:true,fpMouse:false,fpMap:false,fpDist:0,
      isleBg:true,fpQ:'fine',islePix:false,fpAdaptive:true});
    // 记录实际提交给天球的位移，测量窗内不查询 GPU。事后冻结主时钟、复用该参数重绘。
    let motionLoc=null,stamp=null,replay=null;
    const sky=H.draw,uniform3f=gl.uniform3f;
    H.draw=(gl,o,make)=>sky(gl,o,(v,f)=>{
      const p=make(v,f);motionLoc=p.u.uMotion;
      return p;
    });
    gl.uniform3f=function(key,x,y,z){
      if(key===motionLoc&&key){
        if(replay)return uniform3f.call(this,key,...replay);
        stamp=[x,y,z];
      }
      return uniform3f.call(this,key,x,y,z);
    };
    P.setView('isle');I.sync();I.fpStart();
    const D=I.fpDebug,back=I.renderBack,draw=G.draw,now=()=>performance.now(),round=x=>Math.round(x*1e4)/1e4;
    const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    async function delay(ms){const t=now();do await frame();while(now()-t<ms);}
    function check(){
      const code=gl.getError(),f=I.fpState();
      if(code||gl.isContextLost()||!f||f._herr)throw Error('渲染异常 '+[code,f?._herr]);
    }
    const pose=()=>{
      const f=I.fpState(),q=f.q;
      return {u:q.u,v:q.v,z:q.z,yaw:f.yaw,pitch:f.pitch,blocked:D.blocked(q.u,q.v,q.z)};
    };
    let active=null,live=null,facing=0;
    G.draw=function(s,o){
      if(o.fp&&o.horizon&&!o.mode&&!o.pickAt&&!o.scissor&&!o.occ&&!o.cutPass)live=o;
      return draw.apply(this,arguments);
    };
    I.renderBack=function(ctx){
      if(!active)return back.apply(this,arguments);
      const run=active,f=I.fpState(),start=now(),elapsed=(start-run.begin)/1000;
      // 轻微转头和抬头，前景遮挡率会变化。步行和人称切换另由真实按键完成。
      f.yaw=facing+.358*Math.sin(1.42*elapsed);
      f.pitch=run.pitch+.102*Math.sin(.97*elapsed);
      live=null;
      const value=back.apply(this,arguments),end=now(),o=live;
      if(o){
        if(!o.horizon?.info?.loaded||!o.horizon.solar)throw Error('远景未解码');
        const row={start:round(start),cpu:round(end-start),time:round(o.time),w:o.w,h:o.h,aa:!!o.msaa,
          distance:round(o.fp.third),yaw:round(o.fp.yaw),pitch:round(o.fp.pitch)};
        if(!stamp||stamp[2]!==o.time)throw Error('没有记录该帧的云层运动参数');
        if(!run.rows.length){run.first=o;run.firstStamp=stamp;}
        run.last=o;run.lastStamp=stamp;run.rows.push(row);
        if(run.capture){
          const rect=I.rect(),cv=document.createElement('canvas');
          cv.width=rect.vw;cv.height=rect.vh;
          cv.getContext('2d').drawImage(ctx.canvas,-rect.vx0,-rect.vy0);
          run.photo=cv.toDataURL('image/jpeg',.96).split(',')[1];run.capture=false;
        }
      }
      return value;
    };
    // 取实际经过的前后两帧时间。锁定同一朝向，关掉近景和降水粒子，量化云层自身的位移。
    function cloudMotion({first,last,firstStamp,lastStamp}){
      const tmp=document.createElement('canvas'),w=tmp.width=480,h=tmp.height=270;
      const c=tmp.getContext('2d',{willReadFrequently:true}),weather=P.WEATHER3D;
      const render=(o,coords)=>{
        replay=coords;
        const opts={...o,time:live.time,fp:{...o.fp,yaw:facing,pitch:.58},w,h,msaa:false,contactShadows:false,motionShadows:false,
          vm:null,trackView:null,lake:null,pond:null,shadow:false};
        c.drawImage(draw.call(G,[],opts),0,0);check();return c.getImageData(0,0,w,h).data;
      };
      try{
        P.WEATHER3D=null;
        const a=render(first,firstStamp),b=render(last,lastStamp);
        let n=0,mean=0,peak=0;
        for(let i=0;i<a.length;i+=4){
          const v=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));
          mean+=v;peak=Math.max(peak,v);if(v>3)n++;
        }
        return {seconds:round(last.time-first.time),changed:n,total:w*h,mean:round(mean/(w*h)),peak,firstStamp,lastStamp};
      }finally{P.WEATHER3D=weather;replay=null;}
    }
    async function enter(name){
      if(D.mapState())D.mapToggle();
      const id=name==='castle'?null:name;
      if(id&&!P.DEST.LIST.includes(id))throw Error(name);
      setTime(13,'windy');S.fpDist=0;
      await Promise.all([H.prepare(id).ready,P.ATLAS.warm(id,1).ready]);
      I.travel(id);D.rebuild();
      const f=I.fpState();f.mx=f.my=null;f.auto=null;f.freeMouse=false;f.keys.clear();
      facing=f.yaw;
      await delay(760);check();
      if((I.dest()||null)!==id)throw Error('未到达 '+name);
      return pose();
    }
    async function measure({name,hour,weather,third,ms}){
      setTime(hour,weather);
      const f=I.fpState(),pitch=third?.078:.214;
      if(third!==(S.fpDist>=.5))throw Error('V 键视角未生效');
      if(name==='castle')facing=Math.PI*.5;
      const capture=async run=>{
        run.capture=true;
        const t=now();
        while(run.capture&&now()-t<2600)await frame();
        if(!run.photo)throw Error('未取得主循环截图');
        return run.photo;
      };
      const pre=active={rows:[],begin:now(),pitch};
      await delay(1090);check();
      const before=await capture(pre);
      await delay(360);
      const run=active={rows:[],begin:now(),pitch};
      await delay(ms);
      active=null;check();
      const rows=run.rows;
      if(rows.length<7||f!==I.fpState()||(I.dest()||'castle')!==name)throw Error('测量时场景改变');
      const post=active={rows:[],begin:run.begin,pitch};
      const after=await capture(post);active=null;
      const deltas=rows.slice(1).map((r,i)=>r.start-rows[i].start);
      const quantile=(v,q)=>round([...v].sort((a,b)=>a-b)[Math.min(v.length-1,Math.floor(q*v.length))]);
      const motion=cloudMotion(run);
      if(!motion.changed||motion.seconds<.5)throw Error('天球运动读数异常 '+JSON.stringify(motion));
      const modes={};
      for(const r of rows){
        const tag=r.w+'x'+r.h+(r.aa?' AA':'');
        modes[tag]=(modes[tag]||0)+1;
      }
      const coverage=rows.filter(r=>r.distance>.6).length/rows.length;
      const summary={hour,weather,third,frames:rows.length,modes,coverage:round(coverage),motion,
        fps:round((rows.length-1)*1000/(rows.at(-1).start-rows[0].start)),p50:quantile(deltas,.5),
        p95:quantile(deltas,.95),peak:quantile(deltas,1),cpu:quantile(rows.map(r=>r.cpu),.5),
        stalls:deltas.filter(x=>x>100).length};
      f.yaw=facing;
      if(!third&&summary.coverage>0)throw Error(name+' 第一人称异常');
      // 门口、桥头的镜头可能被近处栏杆推近。保留真实帧，单独标出实际使用远镜头的比例。
      if(third&&summary.coverage<.95)summary.cameraNote='转头过程中碰撞保护收近了镜头';
      return {summary,rows,before,after};
    }
    window.skyMotion={enter,pose,measure};
    return {driver,viewport:[innerWidth,innerHeight],dpr:devicePixelRatio};
  });
  const report={spec,worlds:[]};
  const save=()=>fs.writeFileSync(path.join(out,'motion.json'),JSON.stringify(report,null,2));
  for(const name of ids.split(',')){
    const start=await page.evaluate(name=>window.skyMotion.enter(name),name);
    await page.keyboard.down('w');await page.waitForTimeout(395);await page.keyboard.up('w');
    await page.waitForTimeout(130);
    const end=await page.evaluate(()=>window.skyMotion.pose());
    const walked=Math.hypot(end.u-start.u,end.v-start.v);
    assert(walked>.05&&!end.blocked,JSON.stringify({name,start,end,walked}));
    const record={name,start,end,walked,runs:[]};report.worlds.push(record);
    let far=false;
    const states={wind:[13,'windy',false],dusk:[17.64,'clear',true],storm:[22,'storm',true],night:[22,'clear',false]};
    for(const [tag,[hour,weather,third]] of Object.entries(states)){
      if(far!==third){
        await page.keyboard.press('v');
        if(!third)await page.keyboard.press('v');
        far=third;
      }
      const data=await page.evaluate(o=>window.skyMotion.measure(o),{name,hour,weather,third,ms:+duration});
      const stem=name+'-'+tag;
      for(const key of ['before','after'])fs.writeFileSync(path.join(out,stem+'-'+key+'.jpg'),Buffer.from(data[key],'base64'));
      fs.writeFileSync(path.join(out,stem+'.json'),JSON.stringify(data.rows,null,2));
      console.error('PLAYTEST motion',stem,JSON.stringify(data.summary));
      record.runs.push({tag,...data.summary});save();
    }
  }
  return {spec,places:report.worlds.length,cases:report.worlds.reduce((n,r)=>n+r.runs.length,0)};
}
runPlaytest(main,{viewport:{width,height},nativeGPU:true}).catch(e=>{console.error(e);process.exitCode=1;});
