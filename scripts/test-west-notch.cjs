// node scripts/test-west-notch.cjs OUT [--live] [--winter] [--night] [--through] [--turns] [--profile] [--bands]
// 主岛岩壁与纵谷入口。两侧都从原始场景取面，沿同一条行走线从谷底到第一道弯，再转回来。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const out=path.resolve(process.argv[2]),season=process.argv.includes('--winter')?'winter':'summer';
fs.mkdirSync(out,{recursive:true});
const save=(key,data)=>fs.writeFileSync(path.join(out,key+'.json'),JSON.stringify(data,null,2));
if(process.argv.includes('--live'))live().catch(e=>{console.error(e);process.exitCode=1;});
else check();

async function live(){
  const night=process.argv.includes('--night'),through=process.argv.includes('--through');
  const bands=through&&process.argv.includes('--bands'),probe=bands||process.argv.includes('--profile');
  const {runPlaytest}=require('./playtest-browser.cjs');
  await runPlaytest(async page=>{
    await page.evaluate(async ({season,night})=>{
      window.westObserve?.();
      const P=PP,I=P.isle,D=I.fpDebug,S=P.G.save.settings;
      if(!P.g3.init()||!await P.g3.fullWorld())throw Error('缺少完整材质');
      Object.assign(S,{fpMouse:false,fpFull:true,fpDist:0,fpMap:true,fpKeysHide:true,fpSpeed:1.47,
        fpQ:'fine',fpAdaptive:false,weather:'clear',seasonFix:season,sound:false,ambient:false});
      const env=P.env.get();
      const phase=night?{hour:21.34,phase:'night',light:.126}:{hour:11.25,phase:'day',light:1};
      P.env.get=()=>({...env,season,holiday:null,time:{...env.time,...phase}});
      await document.fonts.ready;
      await P.HORIZON.prepare(null).ready;
      P.setView('isle');I.sync();I.fpStart();D.rebuild();D.nav();
      await Promise.all([0,1].map(l=>P.ATLAS.warm(null,l).ready));
      const f=I.fpState(),{hypot,atan2,abs}=Math;
      const c=document.getElementById('stage'),g=c.getContext('2d'),gl=P.g3.canvas().getContext('webgl2');
      f.mx=f.my=null;
      const need=(ok,title)=>{if(!ok)throw Error(title+' '+JSON.stringify(f.q));};
      const key=type=>window.dispatchEvent(new KeyboardEvent(type,{code:'KeyW',key:'w',cancelable:true,bubbles:true}));
      const trace=[];
      let cameraMs=0,walkMs=0,peek=0;
      const tick=()=>{
        const a={...f.q},time=performance.now();D.tick(1/30);
        const dt=performance.now()-time;walkMs+=dt;peek=Math.max(peek,dt);
        const q=f.q,d=hypot(q.u-a.u,q.v-a.v);
        need(!f.swim&&!f.air&&!f.under&&(!f.depth||f.depth.index===-1&&!f.depth.run),'意外切换地点');
        if(!f.depth)need(!D.blocked(q.u,q.v,q.z,7.8),'撞到实体');
        need(d<.801&&abs(q.z-a.z)<1.51,'行走跳动');
        if(q.z<-32&&q.u<15){
          const g=f.stride;
          trace.push([q.u,q.v,q.z,d,!!f.depth,f.yaw,{routed:!!g.routed,manual:!!g.manual,
            vx:g.vx,vy:g.vy,cy:g.cy,distance:g.distance}]);
        }
        return d;
      };
      // 使用本次测试生成的隔离档反复进入。每次均由正式键盘逻辑走到对面，
      // 校验穿越帧的速度、横向偏差和地面。一次在洞内起跳，不能把人钉回地面。
      window.westTurns=()=>{
        const G=P.GROUND_STEP,{direct,guided}=G;
        let span=0;
        G.direct=(...args)=>{const d=direct(...args);span=d?hypot(...d):0;return d;};
        G.guided=(...args)=>{const v=guided(...args);span=v*args[1];return v;};
        const W=D.vale,rows=[],f=I.fpState(),start={u:13.07,v:24,z:-33.5};
        const event=(code,down)=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',
          {key:code==='KeyW'?'w':code,code,cancelable:true,bubbles:true}));
        const reset=(v,yaw,u=12.066)=>{
          if(f.depth)W.leave();
          f.keys.clear();
          S.worldPoint={rev:1,dest:null,depth:{rev:2,id:'neck',u,v,z:-33.5,yaw,pitch:-.17}};
          W.restore();
          for(let i=0;i<8&&f.depth?.pending;i++)W.prepare();
          need(f.depth&&!f.depth.pending,'未能从临时位置进入');
          return Math.hypot(f.q.u-u,f.q.v-v);
        };
        for(const [offset,yaw,key,extra] of [
          [-.966,-.058],[-.655,.251,'ShiftLeft'],[.1,-.441,'ShiftLeft'],
          [.581,-.123],[.945,.056,'ControlLeft'],[-.712,.097,'ShiftLeft','jump'],
          [.135,.015,null,'guide'],[-.892,.117,null,'wall'],[.892,-.117,null,'wall']
        ]){
          need(reset(24+offset,yaw)<.001,'读档变更脚位');
          const r={offset,yaw,key,extra},guide=extra==='guide';
          rows.push(r);
          if(extra==='wall'){
            f.yaw=Math.sign(offset)*Math.PI/2;
            event('KeyW',true);
            const mx=performance.now();
            for(let n=0;n<22;n++){
              D.tick(1/30);
              need(f.depth&&!P.DEPTH_WALK.hits(null,f.q.u,f.q.v,f.q.z),'穿过隘口侧墙');
            }
            event('KeyW',false);
            for(let n=0;n<12;n++)D.tick(1/30);
            r.edge=Math.abs(f.q.v-24);r.wallMs=performance.now()-mx;
            need(r.edge>1.14&&r.edge<1.291,'未碰到西隘壁');
            f.yaw=yaw;
          }
          if(key)event(key,true);
          if(guide)W.guide(true);else event('KeyW',true);
          let n=0;
          while(f.depth&&n++<84){
            const q={...f.q},d=f.stride?.distance||0,step=f.stride?.cy||0;
            if(extra==='jump'&&!r.lift&&q.u>12.628){
              event('Space',true);event('Space',false);
              r.lift=f.air;
              need(f.air,'未起跳');
            }
            span=0;D.tick(1/30);
            if(!f.depth){
              r.request=span;
              const dx=f.q.u-q.u,dy=f.q.v-q.v;
              Object.assign(r,{from:q,to:{...f.q},span:hypot(dx,dy),air:f.air,advance:f.stride.distance-d,cy:f.stride.cy-step,
                slip:Math.abs(dy*Math.cos(yaw)-dx*Math.sin(yaw)),n});
            }
          }
          if(!guide)event('KeyW',false);
          if(key)event(key,false);
          need(r.to,'无法离开西隘');
          need(r.span<=r.request+.00001&&r.span>0&&
            (r.air?r.cy===0&&r.advance===0:abs(r.span-r.advance)<.00001&&r.cy>0),
            '换景的脚滑动或停顿 '+JSON.stringify(r));
          if(!guide)need(r.slip<.001,'被拉到路中');
          need(!D.blocked(f.q.u,f.q.v,f.q.z,7.8),'出洞后撞石');
          if(extra==='jump')need(r.air&&r.to.z>-33.29,'越过边界时跳跃中止');
          for(let k=0;k<49;k++)D.tick(1/30);
          need(!f.depth&&!f.air&&!f.swim,'出洞没有落回实地');
          f.yaw=Math.PI;event('KeyW',true);
          for(let i=0;i<76&&!f.depth;i++){
            const was={...f.q},d=f.stride.distance;
            D.tick(1/30);
            if(f.depth)r.back={gap:hypot(f.q.u-was.u,f.q.v-was.v),advance:f.stride.distance-d};
          }
          event('KeyW',false);
          need(r.back&&r.back.gap>.0001&&abs(r.back.gap-r.back.advance)<.00001,'回头不能正常接步');
        }
        const adjusted=reset(27.947,0);
        need(adjusted>1.3&&!P.DEPTH_WALK.hits(null,f.q.u,f.q.v,f.q.z),'无效旧档能钻入山里');
        W.leave();
        need(!f.depth&&Math.hypot(f.q.u-start.u,f.q.v-start.v,f.q.z-start.z)<.001,'强制离开失败');
        Object.assign(G,{direct,guided});
        return {rows,adjusted};
      };
      window.westPass=({label,go,x,at,distance=0,route})=>{
        window.westMark?.(label);
        cameraMs=walkMs=peek=0;
        let n=0,idle=0,restored;
        if(route){
          const W=D.vale,L=P.DEPTH_LINKS;
          const run=()=>L.neckPoint(f.q.u,f.q.v).run;
          const returning=route<0,target=abs(route);
          W.guide(returning);
          need(f.depth?.go,'没有开始隘口引路');
          while(n<570&&f.depth?.go&&(returning?run()>target:run()<target)){
            idle=tick()<.0001?idle+1:0;n++;
            need(idle<15,'引路停住');
          }
          W.abandon(false);
          need(f.depth&&abs(run()-target)<.119,'行进没有到达目标弯道');
          if(route===4.6){
            const at={...f.q};
            need(W.persist(false),'写入隔离测试位置失败');
            const point=JSON.parse(JSON.stringify(S.worldPoint));
            need(point.depth?.id==='neck','临时位置未记录隘口');
            W.leave();
            S.worldPoint=point;
            W.restore();
            for(let j=0;j<8&&f.depth?.pending;j++)W.prepare();
            need(f.depth?.index===-1&&!f.depth.pending,'弯中重入失败');
            const d=hypot(f.q.u-at.u,f.q.v-at.v,f.q.z-at.z);
            need(d<.018,'弯中重入偏离');
            restored={at,point:point.depth,d};
          }
        }
        if(go){
          need(D.go(...go,0),'无法到达 '+label);
          while(f.auto&&n<5000){idle=tick()<.0001?idle+1:0;n++;need(idle<9,'导航卡住');}
          need(!f.auto&&hypot(f.q.u-go[0],f.q.v-go[1])<.513,'落脚偏离 '+label);
        }
        if(x!=null){
          const s=x<f.q.u?-1:1;
          f.yaw=s<0?Math.PI:0;f.pitch=-.11;
          key('keydown');
          try{
            while((x-f.q.u)*s>0&&n<120){
              idle=tick()<.0001?idle+1:0;n++;
              need(idle<14,'西隘受阻 '+label);
            }
          }finally{key('keyup');}
          need(abs(f.q.u-x)<.32,'沿隘口前行未抵达 '+label);
        }
        S.fpDist=distance;
        const face=(u,v,z)=>{
          f.yaw=atan2(at[1]-v,at[0]-u);
          f.pitch=atan2((at[2]-z)*1.155/2.83,hypot(at[0]-u,at[1]-v));
        };
        face(f.q.u,f.q.v,f.q.z+5.106);
        for(let i=0;i<42;i++){
          tick();f._cam=f._camT=null;
          const t=performance.now(),cam=D.cam();cameraMs+=performance.now()-t;
          if(!distance)face(...cam.eye);
        }
        f.last=performance.now();f._cam=f._camT=null;f.aimT=-Infinity;
        const t=performance.now();
        g.clearRect(0,0,c.width,c.height);I.renderBack(g);I.renderFront(g);
        const drawMs=performance.now()-t;
        need(!f._err&&!f._herr&&!gl.getError()&&!gl.isContextLost(),'绘制失败');
        const eye=D.cam().eye;
        need(eye.every(Number.isFinite),'摄像机位置无效');
        return {label,steps:n,p:{...f.q},eye,yaw:f.yaw,pitch:f.pitch,depth:!!f.depth,restored,
          timing:{walkMs,peakTick:peek,cameraMs,drawMs},
          image:c.toDataURL('image/jpeg',.965).split(',')[1],trace:trace.splice(0)};
      };
    },{season,night});
    if(process.argv.includes('--turns-only')){
      const turns=await page.evaluate(()=>window.westTurns());
      save('turns',turns);return {turns:turns.rows.length};
    }
    const rows=[],log=[];
    const shots=[
      {label:'07-out',go:[20.751,24.707],at:[8.321,24.145,-27.748]},
      {label:'08-steps',go:[18.241,24.289],at:[14.34,24.221,-33.5]},
      {label:'09-cross',distance:6,at:[8.452,24,-28.449]},
      {label:'10-door',go:[13.07,24],at:[7.213,24,-28.718]},
      {label:'11-cornice',at:[7.8,24,-21.437]},
      {label:'12-pillar',at:[11.262,21.582,-30.618]},
      {label:'13-sill',x:11.42,at:[9.14,24,-33.612]},
      {label:'14-flank',x:10.24,at:[8.767,25.803,-30.224]},
      {label:'15-drift',x:8.371,at:[3.115,24.77,-30.586]},
      {label:'16-bend',x:5.253,at:[13.774,24,-28.783]},
      {label:'17-beam',at:[9.154,23.739,-21.712]},
      ...through?[
        {label:'17a-inner',route:4.6,at:[1.76,28.13,-34.716]},
        {label:'17b-ribs',route:6.31,distance:5.7,at:[-3.61,32.52,-38.006]},
        {label:'17c-quay',route:8.564,at:[-8.05,31.15,-37.93]},
        {label:'17d-climb',route:-5.23,at:[2.857,24.097,-32.35]},
        {label:'17e-way',route:-2.74,at:[10,24,-26.2]}
      ]:[],
      {label:'18-look',x:7.624,at:[10.185,22.293,-29.183]},
      {label:'19-back',x:8.936,at:[18.198,24.194,-30.183]},
      {label:'20-home',x:13.428,distance:5.5,at:[19.733,24.313,-32.918]}
    ];
    for(const shot of shots){
      const {image,trace,...r}=await page.evaluate(args=>window.westPass(args),shot);
      rows.push(r);log.push(...trace);
      fs.writeFileSync(path.join(out,r.label+'.jpg'),Buffer.from(image,'base64'));
      save('live',rows);save('walk',log);
      if(bands&&shot.label==='17c-quay'){
        const handoff=await page.evaluate(async args=>{
          const wait=ms=>new Promise(done=>setTimeout(done,ms)),p=window.PP,records=window.westTime.programs;
          const gl=p.g3.canvas().getContext('webgl2');
          const render=(label)=>window.westPass({...args,label,route:undefined});
          const timed=async (layer,band)=>{
            const start=performance.now();
            while(!records.find(m=>m.band===band)?.confirm){
              p.g3.warmDepth(layer);
              if(gl.isContextLost()||performance.now()-start>97000)throw Error('未取得地层 '+band);
              await wait(57);
            }
          };
          await timed(4,1);
          await wait(1600);
          const detail=render('17c2-graded');
          // 三张图都取井室同一机位。确认下层热区程序完成时，上部灯火、砂岩颜色不变。
          await timed(2,2);
          await wait(1600);
          const kiln=render('17c3-kiln');
          return {detail,kiln};
        },shot);
        const notes=[];
        for(const {image,trace,...follow} of Object.values(handoff)){
          fs.writeFileSync(path.join(out,follow.label+'.jpg'),Buffer.from(image,'base64'));
          notes.push(follow);
          assert(Math.hypot(...follow.eye.map((n,j)=>n-r.eye[j]))<.018,'材质切换时镜头漂移');
        }
        save('tiers',notes);
      }
      if(probe)save('calls',await page.evaluate(()=>window.westTime));
    }
    assert(rows.find(r=>r.label==='16-bend').depth&&!rows.at(-1).depth);
    const changes=log.filter((r,i)=>i&&r[4]!==log[i-1][4]).length;
    assert.equal(changes,2);
    if(through)assert(rows.find(r=>r.restored)?.restored?.d<.018,'读回路径缺少证据');
    const result={season,night,through,views:rows.length,changes,steps:rows.reduce((n,s)=>n+s.steps,0),
      dh:Math.max(...log.slice(1).map((q,i)=>Math.abs(q[2]-log[i][2])))};
    save('steps',result);
    if(process.argv.includes('--turns'))save('turns',await page.evaluate(()=>window.westTurns()));
    return result;
  },{nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width:1060,height:666},
    setup:async page=>{
      if(probe)await page.addInitScript(require('./test-west-light.cjs').meter,false);
      await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
    }});
}

function check(){
  const {P,econ,load}=require('./isolated-castle.cjs')();
  for(const f of ['depthLand','depthRelief','depthLinks','depthWalk','depthLight'])load('js/'+f);
  const G=P.g3,M=G.MAT,L=P.DEPTH_LINKS,S=P.RAVINE_SILL;
  const {min,max,hypot,abs}=Math;
  const dock=P.DEPTH_LAND.throat[2];
  const mesh=new G.Mesh(),o={season,snow:season==='winter',furn:econ.layout,deco:[]};
  const orig=S.build;
  let report,earth,begin;
  S.build=(m,a,F,lo,hi,cap)=>{
    begin=m.p.length/9;
    earth=(hi-lo)/9;
    return report=orig(m,a,F,lo,hi,cap);
  };
  P.RAVINE_ART.build(mesh,o,P.FORT);
  S.build=orig;
  const count=mesh.p.length/9;
  L.build(mesh,0);
  const p=mesh.p;
  const box=[],stats={season,earth,sill:report.triangles,mouth:report.faces.pass,total:earth+report.triangles,ravine:count};
  save('budget',stats);
  for(let j=0;j<p.length;j+=9){
    if(![M.rock,M.stone,M.moss].includes(mesh.m[j/3]&31))continue;
    if(max(p[j],p[j+3],p[j+6])<6.46||min(p[j],p[j+3],p[j+6])>13.54||
       max(p[j+1],p[j+4],p[j+7])<20.51||min(p[j+1],p[j+4],p[j+7])>27.49||
       max(p[j+2],p[j+5],p[j+8])< -36||min(p[j+2],p[j+5],p[j+8])> -11)continue;
    box.push(j);
  }
  // 分别按俯视和沿宽度的三角投影求精确相交，保留原始三角序号便于复查。
  const section=(a,b,h)=>{
    const plane=[];
    for(const j of box){
      const x=p[j+a],y=p[j+b],u=p[j+a+3]-x,v=p[j+b+3]-y,w=p[j+a+6]-x,d=p[j+b+6]-y,det=u*d-v*w;
      if(abs(det)<1e-10)continue;
      const z=p[j+h];
      plane.push({j,x,y,u,v,w,d,det,z,du:p[j+h+3]-z,dv:p[j+h+6]-z,
        x0:min(x,x+u,x+w)-1e-7,x1:max(x,x+u,x+w)+1e-7,y0:min(y,y+v,y+d)-1e-7,y1:max(y,y+v,y+d)+1e-7});
    }
    return (x,y,hit)=>{
      for(const r of plane){
        if(x<r.x0||x>r.x1||y<r.y0||y>r.y1)continue;
        const a=((x-r.x)*r.d-(y-r.y)*r.w)/r.det,b=((y-r.y)*r.u-(x-r.x)*r.v)/r.det;
        if(a>=-1e-7&&b>=-1e-7&&a+b<=1.0000001)hit(r.z+r.du*a+r.dv*b,r.j/9);
      }
    };
  };
  const side=section(0,2,1),vertical=section(0,1,2);
  const floor={samples:0,above:-1e4,below:1e4,air:1e4,lip:0};
  const missing=[];
  for(let i=0;i<=198;i++)for(let k=-20;k<=20;k++){
    const x=dock[0]+.029*i,y=dock[1]+k*.062;
    const h=L.neckPoint(x,y).z;
    let low=-1e4,high=1e4,id,lip=-1e4;
    vertical(x,y,(z,j)=>{
      if(z<h+.38){if(j<earth)lip=max(lip,z);if(z>low){low=z;id=j;}}
      else high=min(high,z);
    });
    // 出了岩隘就是露天的萤石泉，不在外侧要求封顶。
    if((low===-1e4||x<9.53&&high===1e4)&&missing.length<5)missing.push([x,y,low,high]);
    floor.samples++;
    if(low-h<floor.below){floor.below=low-h;floor.min=[x,y,id];}
    if(low-h>floor.above){floor.above=low-h;floor.max=[x,y,id];}
    if(high-h<floor.air){floor.air=high-h;floor.roof=[x,y];}
    // 井口整条首剖面同高。转弯一侧的实际脚底会投影到下一道斜坡，这个偏差照计在上下限内。
    if(!i)floor.lip=max(floor.lip,abs(lip-dock[2]));
  }
  // 拱肩可以收向中央，实际净空仍要和回看的双向转身范围对得上。
  for(let i=0;i<=122;i++)for(let k=-2;k<=2;k++)if(k){
    const x=dock[0]+.02*i,y=dock[1]+Math.sign(k)*(1.24+.13*abs(k)),h=L.neckPoint(x,y).z;
    let air=1e4;
    vertical(x,y,z=>{if(z-h>.38)air=min(air,z-h);});
    if(air===1e4&&missing.length<5)missing.push([x,y,air]);
    if(air<floor.air){floor.air=air;floor.roof=[x,y];}
  }
  const walls=[];
  for(const s of [-1,1]){
    let width=5,maxFace=0,cover=0,samples=0,lip=0;
    const hits=new Map(),waves=[];
    for(let i=0;i<=64;i++){
      const x=7.213+(s>0?1.751:3.587)*i/64;
      let low=5,high=0;
      for(let k=0;k<=72;k++){
        const z=-33.051+.118*k;
        let d=Infinity,id;
        side(x,z,(y,j)=>{const q=(y-24)*s;if(q>0&&q<d){d=q;id=j;}});
        samples++;
        if(!Number.isFinite(d)){if(missing.length<5)missing.push([x,z,s]);continue;}
        width=min(width,d);low=min(low,d);high=max(high,d);
        if(!i)lip=max(lip,abs(d-1.703));
        hits.set(id,(hits.get(id)||0)+1);cover++;
      }
      waves.push(high-low);
    }
    for(const n of hits.values())maxFace=max(maxFace,n/samples);
    walls.push({s,width,samples,cover,faces:hits.size,maxFace,lip,wave:waves.sort((a,b)=>a-b)[32]});
  }
  // 铺石的顶面三角围着同一磨亮点，下缘在原石内。只查入口这几块；
  // 转入井道后的石阶还有独立的 test-depth-sill 全程检查。
  const pavers={faces:0,stones:0,top:1,heel:-1,gap:10};
  const pieces=new Map();
  const mark=begin+report.faces.lamps,stop=mark+report.faces.pass;
  for(const j of box){
    if(j/9<mark||j/9>=stop)continue;
    if(min(p[j],p[j+3],p[j+6])<7.213||max(p[j],p[j+3],p[j+6])>9.67||
       max(abs(p[j+1]-24),abs(p[j+4]-24),abs(p[j+7]-24))>1.16||
       max(p[j+2],p[j+5],p[j+8])>-33.17)continue;
    pavers.faces++;
    const top=[],heel=[];
    for(let k=j;k<=j+6;k+=3){
      const x=p[k],y=p[k+1];let z=-1e6;
      vertical(x,y,(h,i)=>{if(i<earth&&h<-33.1)z=max(z,h);});
      assert(z>-35,'脚石下没有母岩');
      const diff=p[k+2]-z;(diff>0?top:heel).push([x,y,diff]);
    }
    if(top.length===3){
      const id=p.slice(j+6,j+8).join('/');
      if(!pieces.has(id))pieces.set(id,[]);
      pieces.get(id).push(top[0]);
      pavers.top=min(pavers.top,...top.map(q=>q[2]));
    }else{
      assert(heel.length===1||heel.length===2,'脚石侧面没有嵌入岩床');
      pavers.heel=max(pavers.heel,...heel.map(q=>q[2]));
    }
  }
  pavers.stones=pieces.size;
  // 在各石的每条边的法线方向量投影间隙，避免表面齐平时互相闪烁。
  const groups=[...pieces.values()];
  for(let i=0;i<groups.length;i++)for(let j=i+1;j<groups.length;j++){
    let clear=-Infinity;
    for(const ring of [groups[i],groups[j]])for(let k=0;k<ring.length;k++){
      const [x,y]=ring[k],[u,v]=ring[(k+1)%ring.length],d=hypot(u-x,v-y);
      const project=a=>a.map(([p,q])=>(p*(v-y)-q*(u-x))/d);
      const a=project(groups[i]),b=project(groups[j]);
      clear=max(clear,min(...a)-max(...b),min(...b)-max(...a));
    }
    pavers.gap=min(pavers.gap,clear);
  }
  // 首截面的墙高和颜色连续仍不足以消除接缝，比较法线可直接检出反向硬折。
  const rim=new Map(),join={samples:0,color:0,normal:0};
  for(const j of box)for(let i=j;i<j+9;i+=3){
    if(abs(p[i]-dock[0])>1e-6||p[i+2]<dock[2]+.17||abs(p[i+1]-24)>dock[3]+1e-6)continue;
    if(j/9>=earth&&j/9<count)continue;
    const key=[p[i+1],p[i+2]].map(z=>z.toFixed(4)).join('/'),a=rim.get(key)??[];
    a[+(j/9>=count)]=i;
    rim.set(key,a);
  }
  for(const [i,j] of rim.values())if(i!=null&&j!=null){
    join.samples++;
    join.color=max(join.color,...mesh.c.slice(i,i+3).map((x,k)=>abs(x-mesh.c[j+k])));
    join.normal=max(join.normal,hypot(...mesh.n.slice(i,i+3).map((x,k)=>x-mesh.n[j+k])));
  }
  const r={...stats,begin,box:box.length,missing,floor,walls,pavers,join};
  save('edge-'+season,r);
  console.log(JSON.stringify(r));
  assert(join.samples===21&&join.normal<.241&&join.color<.081,'两道剖面存在法线或颜色突跳');
  assert(pavers.stones===7&&pavers.top>.009&&pavers.heel<-.023&&pavers.gap>.015,'补石悬空、交叉或与岩面争深');
  assert(earth+report.triangles<=12876+7755,'西隘新增面数超出原组');
  assert(report.triangles<=7800&&report.triangles>=5500);
  assert(!missing.length,'西隘壁面或脚面有漏口');
  assert(floor.air>11&&floor.below>-.163&&floor.above<.163&&floor.lip<.002,'地面偏离实际脚道或头顶净空不足');
  for(const w of walls){
    assert(w.cover===w.samples&&w.width>1.495&&w.lip<.012,'井道与两侧墙体不连续');
    assert(w.maxFace<.145&&w.wave>.128,'一片墙面占据过多通道，缺少可读的凹凸起伏');
  }
}
