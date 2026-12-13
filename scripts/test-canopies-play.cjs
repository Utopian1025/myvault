// 隔离存档中的树木实拍。相机高度取实心树干，旧版与新版使用同一组落脚点。
// node scripts/test-canopies-play.cjs out [forest,jungle,lake,snow] [summer] [1152x750] [旧 wildlands3d.js 或 -] [day]
// 只有 walk 记录算自动导航到树下。其余机位在落脚校验后定位，风幅对照固定同帧的场景、时间、相机。
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const [out,which='forest,jungle,lake,snow',season='summer',view='1152x750',baseline='-',phase='day']=process.argv.slice(2);
const [width,height]=view.split('x').map(Number);
if(!out||!(width>=540&&height>=360)||process.env.DESKTOPIA_GPU!=='1')throw Error('请指定证据目录、可用视口和原生显卡');
const source=baseline!=='-'?path.resolve(baseline):path.join(__dirname,'../renderer/js/wildlands3d.js');
const code=fs.readFileSync(source,'utf8'),digest=crypto.createHash('sha256').update(code).digest('hex');
const ids=which.split(',');
fs.mkdirSync(out,{recursive:true});
runPlaytest(async page=>{
  // file 协议下用测试页加载指定的受信任本地版本，重建捕获了 under 引用的 DEST。
  if(baseline!=='-'){
    await page.evaluate(code);
    await page.evaluate(()=>PP.geometryModules.dest3d());
  }
  const driver=await page.evaluate(({season,phase,ids,expect})=>{
    const P=window.PP,G=P.g3,I=P.isle,D=I.fpDebug,W=P.DEST;
    if(!G.init())throw Error('WebGL2 初始化失败');
    if(!ids.every(id=>Object.hasOwn(W.B,id)&&!W.local(id)))throw Error('请提供自然或田园岛名');
    if(P.geometryModules.wildlands3d.toString().replace(/\r\n/g,'\n')!==expect)throw Error('未载入指定树形版本');
    const gl=G.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const gpu=gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL||gl.RENDERER);
    if(/swiftshader|warp|software|llvmpipe|basic render/i.test(gpu))throw Error(gpu);
    const env=P.env.get();
    P.season=()=>season;
    P.env.get=()=>({...env,time:{...env.time,phase},fx:season==='winter'?{snow:1}:{}});
    Object.assign(P.G.save.settings,{fpKeysHide:true,fpFull:true,fpHands:true,fpMouse:false,fpDist:0,isleBg:true,fpQ:'fine',islePix:false});
    P.setView('isle');I.sync();I.fpStart();
    const img=document.createElement('canvas'),ctx=img.getContext('2d');
    img.width=P.G.W;img.height=P.G.H;
    const draw=G.draw;
    let pass=null;
    G.draw=function(s,o){
      if(o?.fp&&!o.pickAt&&!o.mode)pass={s,o};
      return draw(s,o);
    };
    function render(){
      ctx.clearRect(0,0,img.width,img.height);
      I.renderBack(ctx);I.renderFront(ctx);
      if(I.fpState()._herr)throw Error(I.fpState()._herr);
      if(gl.isContextLost()||gl.getError()!==0)throw Error('WebGL 输出异常');
    }
    function wind(){
      const {s,o}=pass,buffer=document.createElement('canvas');
      buffer.width=o.w;buffer.height=o.h;
      const temp=buffer.getContext('2d',{willReadFrequently:true});
      const h=Math.floor(.69*o.h);
      function row(w){
        temp.clearRect(0,0,o.w,o.h);
        temp.drawImage(draw(s,{...o,time:3.25,wind:w}),0,0);
        return temp.getImageData(0,0,o.w,h).data;
      }
      const a=row(0),b=row(1),r=row(0);
      let moved=0,repeat=0;
      for(let i=0;i<a.length;i+=4){
        for(const f of [b,r])if(Math.max(Math.abs(a[i]-f[i]),Math.abs(a[i+1]-f[i+1]),Math.abs(a[i+2]-f[i+2]))>8){
          if(f===b)moved++;
          else repeat++;
        }
      }
      return {pixels:a.length/4,moved,repeat};
    }
    async function shoot(yaw,pitch,gust=false,first=false){
      const f=I.fpState();
      Object.assign(f,{aimT:-Infinity,camZ:null,eyeH:null,land:0,_cba:0,_cam:null,_camT:null,last:performance.now(),fade:0,yaw,pitch});
      const begin=performance.now();
      render();
      if(first||f.waitPick)gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
      const firstDrawMs=first?Math.round(10*(performance.now()-begin))/10:undefined;
      if(f.waitPick)await new Promise(r=>setTimeout(r,0));
      render();
      const r=I.rect(),frame=document.createElement('canvas'),cam=D.camera();
      frame.width=r.vw;frame.height=r.vh;
      frame.getContext('2d').drawImage(img,-r.vx0,-r.vy0);
      const shot={jpeg:frame.toDataURL('image/jpeg',.96).split(',')[1],size:[r.vw,r.vh],at:{...f.q},eye:[...cam.eye],
        yaw:cam.yaw,pitch:cam.pitch,fov:cam.fov,third:cam.third,firstDrawMs};
      if(gust)shot.wind=wind();
      return shot;
    }
    function stand(id,u,v){
      if(!W.inside(u,v,.59,id))return null;
      const {z}=D.surf(u,v,W.surfZ(id,u,v)+.267);
      return !Number.isFinite(z)||z<(W.B[id].wl??-100)+.39||D.blocked(u,v,z)?null:{u,v,z,lv:1};
    }
    function place(q){
      if(!q)return false;
      const f=I.fpState();
      Object.assign(f.q,q);
      Object.assign(f,{swim:false,under:false,vz:0,air:false,crouch:false,glide:false,auto:null});
      f.keys.clear();D.tick(1/30);
      return !f.swim&&!f.air&&!D.blocked(f.q.u,f.q.v,f.q.z);
    }
    function angle(q,x,y,z){
      const dx=x-q.u,dy=y-q.v,d=Math.hypot(dx,dy);
      return [Math.atan2(dy,dx),Math.min(1.34,Math.max(-1.1,Math.atan2((z-q.z-7.2)*.408,d)))];
    }
    // 同一站位下环看一圈，记录越肩镜头在树干和软叶附近实际能退多远。
    async function shoulder(t){
      const f=I.fpState(),S=P.G.save.settings,dist=S.fpDist,original=f.camD;
      const yaw=Math.atan2(t.y-f.q.v,t.x-f.q.u),pitch=-.176,distances=[];
      try{
        S.fpDist=6;f.camD=6;
        for(let i=0;i<24;i++){
          Object.assign(f,{_cam:null,_camT:null,yaw:yaw+i*Math.PI/12,pitch});
          distances.push(Math.round(D.camera().third*100)/100);
        }
        t.shoulder=distances;
        return await shoot(yaw,pitch);
      }finally{
        S.fpDist=dist;f.camD=original;f._cam=null;f._camT=null;
      }
    }
    // 从出生点往树下走，到达后检测准星点选及两次拾取的实际燃料变化。
    function walk(t){
      const f=I.fpState(),started=D.go(t.base.u,t.base.v,1);
      let frames=0;
      while(f.auto&&frames<480){D.tick(1/30);frames++;}
      const distance=Math.hypot(t.x-f.q.u,t.y-f.q.v),error=Math.hypot(t.base.u-f.q.u,t.base.v-f.q.v);
      const row={started,frames,distance,error,at:{...f.q},reached:started&&!f.auto&&error<.5&&!f.swim&&!f.air};
      if(!row.reached)return row;
      I.fort().fuel=65;
      for(const h of [3.5,1.5,5,.86]){
        const [yaw,pitch]=angle(f.q,t.x,t.y,t.z+h);
        Object.assign(f,{yaw,pitch,last:performance.now(),_cam:null,aimT:-Infinity,fade:0});
        render();
        const pick=D.hot();
        if(pick?.k!=='trail'||pick.lamp||pick.i!==t.i)continue;
        const before=I.fort().fuel;
        D.use();const first=I.fort().fuel;
        D.use();const second=I.fort().fuel;
        return {...row,label:pick.label,i:pick.i,before,first,second,picked:first>before&&second===first};
      }
      return row;
    }
    window.inspectGrove=async id=>{
      if(P.HORIZON&&!(await P.HORIZON.prepare(id).ready))throw Error(id+' 远景加载失败');
      await P.ATLAS?.warm(id,1)?.ready;
      I.travel(id);
      const f=I.fpState();
      D.rebuild();f.keys.clear();f.auto=null;f.mx=null;f.my=null;
      for(let i=0;i<15;i++)D.tick(1/30);
      const spawn={...f.q},cpu=D.cpu(),shots={},trees=[];
      const forms={forest:['oak','birch','birch-west'],lake:['oak','birch'],meadow:['birch'],jungle:['jungle'],coffee:['jungle'],savanna:['acacia'],
        mountain:['pine'],snow:['pine','pine-east'],academy:['oak'],beach:['palm'],sea:['palm'],desert:['cactus'],undergrove:['shroom']};
      shots.spawn=await shoot(f.yaw,f.pitch,false,true);
      const roots=W.trees(id).map(([x,y,sp,z],i)=>({x,y,sp,z,i,top:z,dist:Math.hypot(x-spawn.u,y-spawn.v)}));
      for(let j=0;j<cpu.m.length;j++){
        const t=roots[Math.floor(cpu.m[j]/32)-W.PK.tree];
        if(t&&!(cpu.w[j]>0))t.top=Math.max(t.top,cpu.p[j*3+2]);
      }
      for(const form of forms[id]||[roots[0]?.sp]){
        const [species,side]=form.split('-');
        const sorted=roots.filter(t=>t.sp===species&&t.top>t.z+1&&(!side||(side==='west'?t.x<8:t.x>32&&t.y>31)))
          .sort((a,b)=>Math.abs(a.dist-6.7)-Math.abs(b.dist-6.7));
        target:for(const t of sorted){
          const dir=Math.atan2(spawn.v-t.y,spawn.u-t.x);
          for(let j=0;j<16;j++){
            const a=dir+j*2.4,r=j<8?2.36:3.25;
            t.base=stand(id,t.x+r*Math.cos(a),t.y+r*Math.sin(a));
            if(t.base){trees.push({...t,form});break target;}
          }
        }
      }
      if(!trees.length)throw Error(id+' 未找到可站立的近树点');
      const route=walk(trees[0]);
      for(const t of trees){
        const h=t.top-t.z;
        const take=(z,gust)=>shoot(...angle(f.q,t.x,t.y,z),gust);
        if(place(spawn))shots[t.form+'-far']=await take(t.z+h*.59);
        if(!place(t.base))throw Error(id+' 不能在 '+t.i+' 号树旁站稳');
        shots[t.form+'-near']=await take(t.z+h*.83,true);
        shots[t.form+'-bark']=await take(t.z+6.26);
        shots[t.form+'-foot']=await take(t.z+1.12);
        shots[t.form+'-shoulder']=await shoulder(t);
      }
      if(id==='snow'&&place(stand(id,33.12,15.15)))shots.bank=await shoot(...angle(f.q,32,18,W.B[id].wl+.12));
      return {id,triangles:cpu.p.length/9,route,trees,shots};
    };
    return gpu;
  },{season,phase,ids,expect:code.slice(code.indexOf('function loadWildlands3d()'),code.lastIndexOf('})()')+1).replace(/\r\n/g,'\n')});
  const rows=[];
  for(const id of ids){
    const row=await page.evaluate(id=>window.inspectGrove(id),id);
    for(const [label,shot] of Object.entries(row.shots)){
      fs.writeFileSync(path.join(out,id+'-'+label+'.jpg'),Buffer.from(shot.jpeg,'base64'));
      delete shot.jpeg;
    }
    console.error('PLAYTEST '+id+' '+row.triangles+' '+JSON.stringify(row.route));
    rows.push(row);
    fs.writeFileSync(path.join(out,'shots.json'),JSON.stringify({digest,driver,width,height,season,phase,rows},null,2));
  }
  const issues=rows.filter(r=>!r.route.reached||!r.route.picked).map(r=>r.id);
  if(issues.length)throw Error('树下实走或重复捡柴核对失败，查看 shots.json 中的 route。涉及 '+issues.join(', '));
  return {digest,driver,width,height,season,phase,visits:rows.map(({id,triangles,route,shots})=>({id,triangles,route,frames:Object.keys(shots)}))};
},{nativeGPU:true,viewport:{width,height},async setup(page){
  page.setDefaultTimeout(120000);
  await page.addInitScript(()=>{
    window.requestAnimationFrame=()=>0;
    let seed=97531;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  });
}}).catch(e=>{console.error(e);process.exitCode=1;});
