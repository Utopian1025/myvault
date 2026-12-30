// node scripts/test-brook-art.cjs [目录] [views,walk,swim,third,bench|short,walk,smooth,cross,slope|weathering] [画幅宽] [day|dawn|dusk|night|rain|shower] [季节]
// 用测试档进入真实第一人称，固定摄影点复查构图。walk 与 swim 只在开头设置一次位置，逐帧推进游戏。
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {runPlaytest}=require('./playtest-browser.cjs');
const [dir='',list='views,walk,swim',size='952',sky='day',season='summer']=process.argv.slice(2);
const modes=list.split(','),width=Number(size),height=Math.round(width*.61)+44;
const root=dir&&path.resolve(dir);
if(root)fs.mkdirSync(root,{recursive:true});
const opts={nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width,height},setup:async page=>{
  page.setDefaultTimeout(120000);
  await page.exposeFunction('captureCabinet',async()=>{
    if(root)await page.screenshot({path:path.join(root,'cabinet.png')});
  });
  await page.exposeFunction('brookUseKey',()=>page.keyboard.press('KeyE',{delay:43}));
  await page.exposeFunction('brookEvidence',(key,png)=>{
    if(!root||!/^[a-z0-9-]+$/i.test(key))throw Error('无效机位');
    fs.writeFileSync(path.join(root,key+'.png'),Buffer.from(png,'base64'));
  });
  await page.addInitScript(()=>{
    window.brookFrame=window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame=()=>0;
    let seed=261213;
    Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  });
}};
async function run(page){
  const report=await page.evaluate(async({shots,modes,sky,season})=>{
    const {isle:I,g3:g,BROOK:B,DEST:dest}=PP,D=I.fpDebug;
    if(!g.init()||!B||!dest.B.brook)throw Error('不能初始化溪湾');
    const wet=sky==='rain'||sky==='shower',phase=sky==='rain'?'day':wet?'dusk':sky,env=PP.env.get();
    const fx={rain:0,snow:0,storm:false,cloud:0,wind:.24};
    if(wet)Object.assign(fx,{rain:.83,wind:.62,cloud:.89});
    else if(season==='winter')Object.assign(fx,{snow:.78,wind:.22});
    PP.season=()=>season;
    const hour=phase==='night'?23:phase==='dusk'?18.36:phase==='dawn'?6.23:12.75;
    const time={...env.time,hour,light:phase==='night'?.07:phase==='dusk'?.391:1,rise:6,set:18.15,minutes:Math.floor(hour*60),phase,season};
    PP.env.get=()=>({...env,time,fx});
    Object.assign(PP.G.save.settings,{fpKeysHide:true,fpFull:true,fpHands:true,fpMouse:false,fpDist:0,fpQ:'fine',islePix:false,isleBg:true});
    PP.G.save.flags.journalWelcome=1;
    if(!PP.JOURNEY.enter(true))throw Error('无法展开主角所在世界');
    await PP.HORIZON.prepare('brook').ready;
    if(!await g.fullWorld())throw Error('溪湾精细材质未就绪');
    const before=performance.now();I.travel('brook');D.rebuild();const f=I.fpState();
    if(!f||I.dest()!=='brook')throw Error('未能到达钓场');
    D.nav();f.keys.clear();f.mx=f.my=null;
    for(let j=0;j<17;j++)D.tick(1/30);
    const setupMs=Math.round(performance.now()-before);
    const gl=g.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const driver=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
    // 用游戏自己的画布，核对开箱弹窗后方仍能看到刚走到的实物。
    const frame=document.getElementById('stage');
    if(frame.width!==PP.G.W||frame.height!==PP.G.H)throw Error('本测试按设备像素比 1 取样');
    const c=frame.getContext('2d'),frames=[],issues=[],legs=[],swims=[],bench=[],paced=[];
    const show=(key,msg)=>{if(!msg)return;issues.push([key,msg]);console.log('PLAYTEST '+key+' '+msg);};
    const draw=()=>{
      f.last=performance.now();c.clearRect(0,0,frame.width,frame.height);I.renderBack(c);I.renderFront(c);
      if(f._herr||gl.getError()||gl.isContextLost())throw Error('渲染出错 '+(f._herr||'WebGL'));
    };
    const flush=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
    const store=async(key,raw=false)=>{
      if(!shots)return;
      const l=I.rect(),pic=document.createElement('canvas');
      pic.width=raw?frame.width:l.vw;pic.height=raw?frame.height:l.vh;
      pic.getContext('2d').drawImage(frame,raw?0:-l.vx0,raw?0:-l.vy0);
      await window.brookEvidence(key,pic.toDataURL().split(',')[1]);
    };
    const snap=async(key,yaw=f.yaw,pitch=f.pitch)=>{
      Object.assign(f,{yaw,pitch,aimT:-Infinity,aim:null,waitPick:null,fade:0,camZ:null,eyeH:null,_cam:null,_camT:null});
      g.cancelHover?.();
      draw();flush();await new Promise(resolve=>setTimeout(resolve,2));draw();
      const h=D.hot(),hit=D.castAt(null,null,false);
      await store(key);
      const record={key,at:{...f.q},yaw,pitch,aim:f.aim,k:h?.k,pk:h?.pk,hit:hit&&[hit.u,hit.v]};
      if(key.startsWith('third-')){
        const cam=f._cam;
        record.camera={eye:cam?.eye,yaw:cam?.yaw,pitch:cam?.pitch,distance:cam?.third};
        show(key,!cam?.third&&'第三人称退回眼内 '+JSON.stringify(record.camera));
      }
      frames.push(record);return record;
    };
    function set(x,y,z=null){
      const h=z??D.surf(x,y,B.walkZ(x,y)+.99).z;
      if(!Number.isFinite(h))throw Error('机位没有脚点 '+[x,y]);
      const wet=h<0;
      Object.assign(f.q,{u:x,v:y,z:h,lv:1});
      Object.assign(f,{swim:wet,under:wet,air:false,vz:0,auto:null,mapGoal:null,crouch:false,glide:false});
      f.keys.clear();
      return D.bodyHits(x,y,h+.105,wet?1.18:7.68);
    }
    if(modes.includes('views')||modes.includes('short'))await snap('spawn');
    if(modes.includes('walk')){
      for(const site of [B.box,B.spots[2],B.spots[1],B.spots[0],{id:'gate',u:24,v:44.5,yaw:Math.PI/2}]){
        const key='route-'+site.id;
        const point=site.stand||[site.u,site.v];
        D.mapToggle();D.mapRender(c,frame.width,frame.height);const map=D.mapState();
        if(site===B.box)await store('map',true);
        const link=map.links.find(k=>k.p.address?.id===site.id);
        if(link)D.mapClick(link.x+32,link.y+11);
        else if(site.id==='gate'){D.mapToggle();D.walkAddress(site);}
        else{show(key,'缺少地图站点');D.mapToggle();D.walkAddress(site);}
        const choice=f.mapGoal?.address?.id;
        if(choice!==site.id)show(key,'选址不匹配 '+choice);
        let n=0,hits=0,wet=0,air=0;
        const rate=modes.includes('smooth')?60:30,jumps=[];
        for(;n<2200&&(f.mapGoal||f.auto);n++){
          const wasAir=f.air;
          D.tick(1/rate);
          if(D.bodyHits(f.q.u,f.q.v,f.q.z+.09,7.68))hits++;
          if(f.swim)wet++;
          if(f.air)air++;
          if(!!wasAir!==!!f.air)jumps.push({n,air:f.air,vz:f.vz,...f.q});
        }
        const d=Math.hypot(point[0]-f.q.u,point[1]-f.q.v);
        const photo=await snap(key);
        legs.push({key,n,rate,hits,wet,air,jumps,d,photo});
        show(key,(n===2200||hits||wet||d>.66)&&'寻路受阻 '+JSON.stringify(legs.at(-1)));
        if(site.pk){
          show(key,photo.pk!==site.pk&&'准星未命中鱼饵箱 '+photo.pk);
          if(photo.k==='tackle'){
            const current=()=>({fish:PP.econ.E().fish,bait:['worm','cricket','dough','lure'].map(k=>PP.econ.E().bag[PP.FISHDEX.BAIT[k].item]||0)});
            const original=current(),traces=[];
            const click=e=>traces.push([e.target.outerHTML.slice(0,90),new Error().stack]);
            window.addEventListener('click',click,true);
            await window.brookUseKey();await new Promise(resolve=>setTimeout(resolve,120));
            const el=document.querySelector('[aria-label="听瀑亭自助饵箱"]');
            const enabled=!!el?.querySelector('[data-dismiss]');
            show('cabinet',!enabled&&'按 E 未能开箱');
            window.removeEventListener('click',click,true);
            const after=current();
            legs.at(-1).cabinet={enabled,original,after,traces};
            show('cabinet',JSON.stringify(after)!==JSON.stringify(original)&&'刚打开饵箱就买了鱼饵 '+JSON.stringify(traces));
            if(enabled){
              await window.captureCabinet();el.querySelector('[data-dismiss]').click();
              show('cabinet',el.isConnected&&'关闭按钮未收起');
            }
          }
        }else if(site.id!=='gate')show(key,!photo.hit&&'抛竿方向没有水');
      }
    }
    if(modes.includes('views')||modes.includes('short')){
      const near=[
        ['path',24,38.95,-1.67,-.157],['pier',22.25,29.25,-1.74,-.078],
        ['willow',12,24,-.175,-.123],['maple',34,26,-2.899,-.163],
        ['pavilion',30.1,40.32,-1.39,.041],['bait',31,37.46,-Math.PI/2,-.56],
        ['dive',22.69,26.96,-1.37,-.099,-5.34]
      ];
      const far=[
        ['jetty',23.76,34.91,-1.82,-.331],['west',13.92,33.72,-.703,-.218],
        ['bank',26.29,34.82,-2.029,-.276],['roof',31,36.93,-1.65,.486],
        ['box-side',29.19,36.38,-.561,-.627],['return',23.94,36.14,1.59,.036],
        ['falls',11.74,19.24,-1.033,-.064],['fish',20.34,22.4,.213,-.026,-5.14],
        ['reeds',24.05,24.51,1.31,.12,-3.78],['bed',19.85,22.32,-.368,-.501,-7.916],
        ['creek',35.68,21.62,-.925,-.277],['rill',41.43,20.13,-2.466,-.226],
        ['willow-path',11.52,27.66,-1.138,-.14],['summit',15.3,3.93,1.233,-.514]
      ];
      for(const [key,x,y,a,b,z]of modes.includes('views')?[...near,...far]:near){
        const clipped=set(x,y,z);show(key,clipped&&'固定机位被挡');await snap(key,a,b);
      }
    }
    if(modes.includes('weathering')){
      // 沿桥、亭外、屋架下和脚边检查。取景点保持在真实站立或游泳范围内。
      for(const [key,x,y,a,b,z]of [
        ['approach',26.93,39.24,-.662,.123],['eaves',30.46,41.411,-1.503,.431],
        ['joinery',30.68,39.89,-1.578,.879],['lime',30.74,36.89,-1.707,.765],
        ['root',27.755,37.64,-.43,-.896],['sill',30.37,38.82,-2.269,-.761],
        ['brackets',31.792,38.658,-1.825,-.545],['column',31.48,37.21,.374,-.751],
        ['footpath',32.984,36.317,-2.839,-.74],['battens',31.81,32.687,1.884,.713],
        ['timber',23.932,36.894,-1.64,-.982],['tread',23.72,34.08,-1.931,-.953],
        ['stake',21.441,30.248,-2.211,-1.149],['tide',21.74,27.134,2.133,.197,-1.248],
        ['sand',19.85,22.32,-.368,-.501,-7.916]
      ]){
        const clipped=set(x,y,z);show(key,clipped&&'固定机位被挡');await snap(key,a,b);
      }
    }
    const itineraries={
      swim:[[22.25,29.25,0],[22.25,25,-3.7],[19.33,22.3,-4.12],[24.94,22.09,-5.98],[27.56,24.21,-3.02],[29.34,25.17,-1.01],[34.13,26,0]],
      cross:[[34,26,0],[29.25,26,-3.7],[25.61,25,-5.21],[22.58,29.77,-3.51],[21.37,25.61,-5.78],[17.129,24.35,-2.43],[15.98,24,-1.06],[12,24,0]]
    };
    for(const [trip,pts]of Object.entries(itineraries))if(modes.includes(trip)){
      set(pts[0][0],pts[0][1]);D.tick(1/60);
      let under=0,land=0;
      for(let j=1;j<pts.length;j++){
        const [x,y,z]=pts[j],last=j===pts.length-1;
        let n=0,hits=0;
        for(;n<480;n++){
          const dx=x-f.q.u,dy=y-f.q.v,d=Math.hypot(dx,dy),dz=z-f.q.z;
          if(d<.145&&(last||f.swim&&Math.abs(dz)<.27))break;
          f.keys.clear();
          if(d>=.145){f.yaw=Math.atan2(dy,dx);f.keys.add('f');}
          if(f.swim)f.keys.add(last||f.vz<Math.min(9,Math.max(-9,dz*8))?'up':'sink');
          D.tick(1/60);
          if(f.swim){if(f.under)under++;if(D.bodyHits(f.q.u,f.q.v,f.q.z))hits++;}
          else if(under&&!f.air)land++;
        }
        f.keys.clear();
        const [u,v]=pts[(j+1)%pts.length];
        await snap(trip+'-'+j,Math.atan2(v-y,u-x),-.103);
        swims.push({trip,j,n,hits,under,land,q:{...f.q},swim:f.swim});
        if(n>=480||hits||last&&(!under||!land||f.swim||f.air)){
          show(trip+'-'+j,JSON.stringify(swims.at(-1)));break;
        }
      }
    }
    if(modes.includes('slope')){
      // 从林口步行绕过两侧的老松，贴着山坡仰看枝叶后回门口。用实际双脚的高度检测树根。
      const points=[
        [21.17,44.92],[19.74,45.28],[18.51,45.19],[17.69,44.29],[16.39,44.13],
        [15.82,43.09],[16.43,41.71],[18.19,41.64],[20.36,42.43],[24,43.5],
        [26.41,44.28],[27.71,44.04],[29.6,44.17],[30.23,43.62],[31.71,42.94],
        [31.73,41.27],[29.72,41.27],[28.07,42.28],[26.21,43.61],[24,43.5]
      ];
      set(24,43.5);
      draw();flush();
      if(!await g.fullWorld()||g.worldStage()!=='full')throw Error('溪湾精细材质未就绪');
      for(let i=0;i<points.length;i++){
        const [x,y]=points[i],key='slope-'+String(i+1).padStart(2,'0');
        let n=0,hits=0,wet=0,air=0;
        for(;n<220;n++){
          f.keys.clear();
          const u=x-f.q.u,v=y-f.q.v;
          if(Math.hypot(u,v)<.112)break;
          f.yaw=Math.atan2(v,u);f.keys.add('f');D.tick(1/60);
          if(D.bodyHits(f.q.u,f.q.v,f.q.z+.09,7.68))hits++;
          if(f.swim)wet++;
          if(f.air)air++;
        }
        f.keys.clear();
        const [u,v]=points[(i+1)%points.length],q={...f.q};
        if(n===220||hits||wet)show(key,JSON.stringify({n,hits,wet,q}));
        if(n===220)break;
        legs.push({key,n,hits,wet,air,q});
        await snap(key,Math.atan2(v-q.v,u-q.u),[.052,.27,.559,.11,-.205][i%5]);
      }
    }
    if(modes.includes('third')){
      const positions=[
        ['pier',22.25,29.25,-1.624,-.25],['bait',31,37.46,-Math.PI/2,-.32],
        ['maple',34,26,-2.84,-.291],['willow',12,24,-.08,-.239]
      ];
      for(const d of [6,11]){
        PP.G.save.settings.fpDist=f.camD=d;
        for(const [name,x,y,a,b]of positions){
          const key='third-'+name+'-'+d;
          show(key,set(x,y)&&'站位被挡');await snap(key,a,b);
        }
      }
      PP.G.save.settings.fpDist=f.camD=0;
    }
    if(modes.includes('bench')){
      set(22.25,29.25);await snap('bench',-1.61,-.132);
      // 先按浏览器给出的真实帧间隔连续画，再在另一段镜头逐帧强制读像素等待 GPU。
      let prev=await new Promise(window.brookFrame);
      for(let j=0;j<70;j++){
        f.yaw=-1.61+.36*Math.sin(j*.058);draw();
        const now=await new Promise(window.brookFrame);
        if(j>=10)paced.push(+(now-prev).toFixed(2));
        prev=now;
      }
      paced.sort((a,b)=>a-b);
      for(let j=0;j<70;j++){
        const t=performance.now();f.yaw=-1.61+.36*Math.sin(j*.058);draw();flush();
        if(j>=10)bench.push(+(performance.now()-t).toFixed(2));
      }
      bench.sort((a,b)=>a-b);
    }
    return {driver,sky,season,setupMs,n:D.cpu().p.length/9,issues,legs,swims,frames,
      paced:paced.length?{median:paced[30],p95:paced[56],max:paced[59],fps:+(60000/paced.reduce((a,b)=>a+b,0)).toFixed(2)}:null,
      stats:bench.length?{median:bench[30],p95:bench[56],max:bench[59]}:null};
  },{shots:!!root,modes,sky,season});
  if(root)fs.writeFileSync(path.join(root,'evidence.json'),JSON.stringify(report,null,2));
  if(report.issues.length)throw Error(JSON.stringify(report.issues));
  return {driver:report.driver,sky,season,n:report.n,frames:report.frames.length,walk:report.legs.map(x=>x.n),swims:report.swims.map(x=>x.n),stats:report.stats,paced:report.paced};
}
runPlaytest(run,opts).catch(e=>{console.error(e);process.exitCode=1;});
