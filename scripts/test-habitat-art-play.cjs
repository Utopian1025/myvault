// 自然岛抵达、双向步行、近景导航与森林捡柴。独立浏览器存档、真实渲染和实际体素。
// DESKTOPIA_GPU=1 node scripts/test-habitat-art-play.cjs 输出目录 [岛名列表] [summer] [1280x720] [day] [walk|entry] [8]
// 传送使用 I.travel 的既定落脚点。门框跨越、工作台和灯具各有专项脚本。
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const {nature}=require('./test-habitat-art.cjs');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const [out,which=nature,season='summer',view='1280x720',phase='day',mode='walk',shoulder='8']=process.argv.slice(2);
const [width,height]=view.split('x').map(Number),ids=which.split(',');
if(!out||!(width>=540&&height>=360)||process.env.DESKTOPIA_GPU!=='1')throw Error('需要指定证据目录、可用视口和原生显卡');
if(!ids.every(id=>nature.split(',').includes(id))||new Set(ids).size!==ids.length)throw Error('需要不同的自然岛名');
if(!['walk','entry'].includes(mode)||!(+shoulder>=4&&+shoulder<=14))throw Error('请指定 walk 或 entry，以及第三人称视距 4 至 14');
fs.mkdirSync(out,{recursive:true});
const digest=Object.fromEntries(['dest3d','wildlands3d','isle3d','island'].map(name=>{
  const source=fs.readFileSync(path.join(__dirname,'../renderer/js/'+name+'.js'));
  return [name,crypto.createHash('sha256').update(source).digest('hex')];
}));
runPlaytest(async page=>{
  const driver=await page.evaluate(({season,phase,shoulder,mode,width,height})=>{
    const P=PP,G=P.g3,I=P.isle,D=I.fpDebug,W=P.DEST,S=P.G.save.settings;
    if(!G.init())throw Error('WebGL2 初始化失败');
    const gl=G.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const gpu=gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL||gl.RENDERER);
    if(/swiftshader|warp|software|llvmpipe|basic render/i.test(gpu))throw Error(gpu);
    Object.assign(S,{weather:season==='winter'?'snow':'sunny',seasonFix:season});
    const env=P.env.get(),[hour,light]={day:[11.45,1],dusk:[17.9,.58],night:[22.25,.03],dawn:[6.12,.41]}[phase];
    P.season=()=>season;
    P.env.get=()=>({...env,holiday:null,time:{...env.time,phase,hour,light,rise:6,set:18.15},fx:season==='winter'?{snow:1}:{}});
    // 双程辨路关闭带地名的小地图，单测抵达时保留它检查窄屏 UI。
    Object.assign(S,{fpKeysHide:true,fpFull:true,fpHands:true,fpMouse:false,fpDist:0,isleBg:true,fpQ:'fine',islePix:false,
      pet3d:true,fpMap:mode==='entry'});
    P.setView('isle');I.sync();I.fpStart();
    const img=document.createElement('canvas'),ctx=img.getContext('2d');
    img.width=P.G.W;img.height=P.G.H;
    function render(){
      ctx.clearRect(0,0,img.width,img.height);
      I.renderBack(ctx);I.renderFront(ctx);
      if(I.fpState()._herr)throw Error(I.fpState()._herr);
      if(gl.isContextLost()||gl.getError())throw Error('WebGL 输出异常');
    }
    function zoom(f,dist){
      S.fpDist=dist;f.camD=dist;f.shoulder=null;
    }
    async function shoot(f,yaw,pitch){
      Object.assign(f,{aimT:-Infinity,camZ:null,eyeH:null,land:0,_cba:0,_cam:null,_camT:null,last:performance.now(),fade:0,yaw,pitch});
      render();
      if(f.waitPick){
        gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
        await new Promise(r=>setTimeout(r,0));
      }
      render();
      const r=I.rect(),frame=document.createElement('canvas'),cam=D.camera();
      if(r.vw!==width||r.vh!==height)throw Error('实际视口尺寸不符 '+r.vw+'×'+r.vh);
      frame.width=r.vw;frame.height=r.vh;
      frame.getContext('2d').drawImage(img,-r.vx0,-r.vy0);
      return {jpeg:frame.toDataURL('image/jpeg',.96).split(',')[1],size:[r.vw,r.vh],at:{...f.q},eye:[...cam.eye],
        yaw:cam.yaw,pitch:cam.pitch,fov:cam.fov,third:cam.third};
    }
    function aim(f,x,y,z){
      const u=x-f.q.u,v=y-f.q.v;
      return [Math.atan2(v,u),Math.atan2((z-f.q.z-7.2)*1.155,Math.hypot(u,v)*2.83)];
    }
    function step(f,id){
      D.tick(1/30);
      const {u,v,z}=f.q;
      if(f.swim||f.crouch||D.blocked(u,v,z)||I.dest()!==id)
        throw Error(JSON.stringify({id,at:f.q,swim:f.swim,crouch:f.crouch,contact:D.why(u,v,z)}));
    }
    function walk(f,id,[u,v]){
      f.keys.add('f');
      try{
        for(let frames=0;frames<240;frames++){
          const x=u-f.q.u,y=v-f.q.v;
          if(Math.hypot(x,y)<.176)return frames;
          f.yaw=Math.atan2(y,x);
          step(f,id);
        }
        throw Error(JSON.stringify({id,at:f.q,goal:[u,v]}));
      }finally{f.keys.clear();}
    }
    // 起点、景物本身、相机对准的高度。近观位置由游戏内寻路决定。
    const places={
      forest:[21.12,38.96,21.94,37.47,.59],
      meadow:[19.41,39.03,19.08,34.41,1.65],
      academy:[24,38.18,24,34.45,.09],
      jungle:[22.8,37.61,18.85,31.55,2.31],
      savanna:[22.77,38.36,20.51,33.22,2.62],
      mountain:[25.07,40.18,22.06,35.07,1.31],
      desert:[24.83,38.04,20.69,33.08,1.46],
      snow:[25.07,38.94,26.46,34.71,.99],
      undergrove:[24.84,38.19,28.6,35.05,1.15],
      cave:[22.51,38.6,18.41,34.19,1.13],
      antarctic:[21.34,40.02,18.53,32.47,1.65]
    };
    function navigate(f,id,u,v,limit){
      D.nav();
      if(!D.go(u,v,1))throw Error(id+' 无法规划步行到近景');
      let frames=0;
      for(;f.auto&&frames<limit;frames++)step(f,id);
      const dist=Math.hypot(u-f.q.u,v-f.q.v),details={goal:[u,v],frames,at:{...f.q},dist};
      if(f.auto||f.air||dist>.521)throw Error(id+' 未到达近景 '+JSON.stringify(details));
      return details;
    }
    async function approach(f,id,shots){
      const point=places[id];
      if(!point)return;
      const [u,v,x,y,h]=point,details=navigate(f,id,u,v,540);
      const z=W.surfZ(id,x,y);
      shots.detail=await shoot(f,...aim(f,x,y,z+h));
      if(id!=='forest')return details;
      I.fort().fuel=65;
      for(const [X,Y,H] of [[x,y,h],[22.31,37.59,.694],[22.51,37.72,.39],[21.13,37.15,.61]]){
        f.aim=null;f.waitPick=null;G.cancelHover();
        shots.log=await shoot(f,...aim(f,X,Y,W.surfZ(id,X,Y)+H));
        const pick=D.hot();
        if(pick?.k!=='trail'||pick.i!==0||pick.lamp)continue;
        const before=I.fort().fuel;
        D.use();const first=I.fort().fuel;
        D.use();const second=I.fort().fuel;
        details.harvest={label:pick.label,i:pick.i,before,first,second};
        break;
      }
      return details;
    }
    // 学院露天浑仪在塔西，分别从背塔的一侧与近塔的一侧寻找球心并操作。
    async function armillary(f,shots){
      const visits=[],lesson=W.B.academy.know,base=W.landmark('academy'),center=W.surfZ('academy',15,23)+6.76;
      navigate(f,'academy',15.61,28.74,960);
      shots['instrument-south']=await shoot(f,...aim(f,15,23,center-.887));
      for(const [side,u,v] of [['west',11.36,24.74],['east',18.65,24.72]]){
        const hit=navigate(f,'academy',u,v,960);
        hit.side=side;hit.toTower=Math.hypot(base.u-f.q.u,base.v-f.q.v);
        hit.toSphere=Math.hypot(15-f.q.u,23-f.q.v);
        f.aim=null;f.waitPick=null;G.cancelHover();
        shots['instrument-'+side]=await shoot(f,...aim(f,15,23,center));
        const target=D.hot();
        hit.pick=target?.k;hit.label=target?.label;
        hit.before=P.CIV.has(lesson);
        if(target){
          const toast=P.ui.toast;
          hit.notices=[];
          P.ui.toast=function(...args){hit.notices.push(args[0]);return toast.apply(this,args);};
          try{D.use();}finally{P.ui.toast=toast;}
        }
        hit.after=P.CIV.has(lesson);
        visits.push(hit);
      }
      return visits;
    }
    // 栈桥远离湖畔工坊，实拍栈桥的指向标签和反馈，防止误借远处工作台的交互。
    async function dock(f,shots){
      const hit=navigate(f,'lake',17.62,33.17,740),base=W.landmark('lake');
      hit.toHut=Math.hypot(base.u-f.q.u,base.v-f.q.v);
      f.aim=null;f.waitPick=null;G.cancelHover();
      shots.pier=await shoot(f,...aim(f,17.6,30.07,2.10));
      const target=D.hot();
      hit.pick=target?.k;hit.label=target?.label;
      if(target?.k==='lmk'){
        const toast=P.ui.toast;
        hit.notices=[];
        P.ui.toast=function(...args){hit.notices.push(args[0]);return toast.apply(this,args);};
        try{D.use();}finally{P.ui.toast=toast;}
      }
      return hit;
    }
    async function caverns(f,shots){
      const crossings=[];
      for(const [name,x,y,a] of [['west',13.4,21.8,.03],['north',29,12.6,.1]]){
        const at=t=>[x-Math.sin(a)*t,y+Math.cos(a)*t],yaw=a-Math.PI/2;
        const entry=navigate(f,'cave',...at(4.8),1350),steps=[];
        shots[name+'-mouth']=await shoot(f,yaw,.228);
        for(const d of [2,0,-2,-4.1]){
          const frames=walk(f,'cave',at(d));
          steps.push({d,at:{...f.q},frames});
          if(d===2)shots[name+'-floor']=await shoot(f,yaw,-.587);
          if(d===0){
            shots[name+'-roof']=await shoot(f,yaw+.344,1.111);
            zoom(f,shoulder);
            shots[name+'-third']=await shoot(f,yaw,.048);
            zoom(f,0);
          }
        }
        shots[name+'-exit']=await shoot(f,yaw+Math.PI,.276);
        for(const d of [-2,0,2,4.8]){
          const frames=walk(f,'cave',at(d));
          steps.push({d,at:{...f.q},frames});
        }
        crossings.push({name,entry,steps});
      }
      return crossings;
    }
    async function visit(id,row){
      if(P.HORIZON&&!(await P.HORIZON.prepare(id).ready))throw Error(id+' 远景加载失败');
      await P.ATLAS?.warm(id,1)?.ready;
      I.travel(id);
      const f=I.fpState(),spawn=W.spawn(id);
      D.rebuild();f.keys.clear();f.auto=null;f.mx=null;f.my=null;
      for(let i=0;i<15;i++)step(f,id);
      if(Math.hypot(f.q.u-spawn.u,f.q.v-spawn.v)>.07||Math.abs(f.yaw-spawn.yaw)>.001)throw Error(id+' 初始机位偏离');
      const {shots}=row;
      row.triangles=D.cpu().p.length/9;
      zoom(f,0);
      shots.first=await shoot(f,f.yaw,f.pitch);
      zoom(f,shoulder);
      shots.third=await shoot(f,f.yaw,f.pitch);
      if(shots.third.third<.6||shots.first.third!==0)throw Error(id+' 第三人称未成功启用');
      zoom(f,0);
      if(mode==='entry')return row;
      if(id==='meadow')shots.north=await shoot(f,-Math.PI/2,-.144);
      const way=W.roads(id).slice(1),work=W.landmark(id);
      for(let k=1;k<way.length;k++){
        const [x,y]=way[k];
        row.walk.push(walk(f,id,way[k]));
        if(k===Math.floor(way.length/2))shots.bend=await shoot(f,Math.atan2(work.v-y,work.u-x),-.122);
      }
      shots.approach=await shoot(f,-Math.PI/2,.092);
      for(let k=way.length-2;k>=0;k--){
        const [x,y]=way[k];
        row.walk.push(walk(f,id,way[k]));
        if(k===Math.floor(way.length/2))shots.back=await shoot(f,Math.atan2(W.GATE.v-y,W.GATE.u-x),-.165);
      }
      row.near=await approach(f,id,shots);
      if(id==='jungle'){
        navigate(f,id,27.71,40.93,480);
        shots.bloom=await shoot(f,...aim(f,29.31,39.58,W.surfZ(id,29.31,39.58)+2.46));
      }
      if(id==='cave')row.crossings=await caverns(f,shots);
      if(id==='academy')row.instrument=await armillary(f,shots);
      if(id==='lake')row.pier=await dock(f,shots);
      return row;
    }
    // 单点碰撞或采集失败时，也留下抵达、折返和此前成功的洞穴机位。
    window.visitHabitat=async id=>{
      const row={id,shots:{},walk:[]};
      try{await visit(id,row);}
      catch(error){row.error=error.stack||String(error);}
      return row;
    };
    return gpu;
  },{season,phase,mode,shoulder:+shoulder,width,height});
  const rows=[],poses={};
  for(const id of ids){
    const row=await page.evaluate(id=>window.visitHabitat(id),id);
    for(const [label,shot] of Object.entries(row.shots)){
      fs.writeFileSync(path.join(out,id+'-'+label+'.jpg'),Buffer.from(shot.jpeg,'base64'));
      delete shot.jpeg;
    }
    rows.push(row);
    if(row.shots.first&&row.shots.third)poses[id]={first:row.shots.first,third:row.shots.third};
    fs.writeFileSync(path.join(out,'poses.json'),JSON.stringify(poses,null,2));
    fs.writeFileSync(path.join(out,'shots.json'),JSON.stringify({digest,driver,width,height,season,phase,mode,shoulder:+shoulder,rows},null,2));
    console.error('PLAYTEST '+id+' '+row.triangles+' '+JSON.stringify({steps:row.walk,near:row.near}));
    if(row.error)console.error(row.error);
  }
  if(rows.some(r=>r.error))throw Error('现场核对未通过，请检查 shots.json 的 '+rows.filter(r=>r.error).map(r=>r.id).join('、'));
  const forest=rows.find(r=>r.id==='forest');
  if(mode==='walk'&&forest){
    const h=forest.near.harvest;
    if(!h||h.first<=h.before||h.second!==h.first)throw Error('倒木近景点选与重复捡柴核对失败，请查看 forest-log.jpg 及 shots.json');
  }
  return {driver,width,height,season,phase,mode,shoulder:+shoulder,visits:rows.map(({id,triangles,walk,near,shots})=>({id,triangles,walk,near,frames:Object.keys(shots)}))};
},{nativeGPU:true,viewport:{width,height:height+44},async setup(page){
  page.setDefaultTimeout(120000);
  await page.addInitScript(()=>{
    window.requestAnimationFrame=()=>0;
    let seed=97531;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  });
}}).catch(e=>{console.error(e);process.exitCode=1;});
