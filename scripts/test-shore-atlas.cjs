// 五处水域实景同机位复拍。摄影台只用于比较画面和姿态，完整进出与交互另跑 wildlands / brook-play / city-scene。
// DESKTOPIA_GPU=1 node scripts/test-shore-atlas.cjs <输出目录> [all|sea,beach,lake,brook,city] [spring|summer|autumn|winter] [day|dusk|night|rain] [full|quick|detail|wake] [宽度]
// sea,lake summer day wake 900 只检查实测穿过镜头的游线，未避让和正常避让共用同一时刻。
// 可选 DESKTOPIA_WATER_BEFORE 指向该轮改动前备份的七份水域模块，必须命中所有旧文件才出具结果。
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {runPlaytest}=require('./playtest-browser.cjs');
const [folder,which='all',season='spring',sky='day',visit='full',size='984']=process.argv.slice(2);
if(!folder||process.env.DESKTOPIA_GPU!=='1')throw Error('需要输出目录和原生显卡');
const out=path.resolve(folder),width=+size,height=Math.round(width*.6)+45;
fs.mkdirSync(out,{recursive:true});
const locations=which==='all'?['city','sea','beach','lake','brook']:which.split(',');
if(visit==='wake'&&(locations.some(id=>id!=='sea'&&id!=='lake')||season!=='summer'||sky!=='day'))
  throw Error('镜头交汇复拍使用 sea,lake summer day wake');
const snapshot=process.env.DESKTOPIA_WATER_BEFORE;
const backup=['aqua3d','brook3d','dest3d','fort_city','fort','wildlands3d','isle3d'];
const used=new Set(),notes={season,sky,visit,width,height,baseline:!!snapshot,sites:{},problems:[]};
const opts={viewport:{width,height},nativeGPU:true,async setup(page){
  if(snapshot)await page.route(/\/renderer\/js\/[\w-]+\.js(?:\?.*)?$/,route=>{
    const name=path.basename(new URL(route.request().url()).pathname,'.js');
    if(!backup.includes(name))return route.continue();
    used.add(name);
    return route.fulfill({path:path.resolve(snapshot,name+'.js'),contentType:'application/javascript; charset=utf-8'});
  });
  await page.addInitScript(()=>{
    window.requestAnimationFrame=()=>0;
    let seed=1234567;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  });
  await page.exposeFunction('storeWater',(name,s)=>{
    if(!/^[a-z0-9-]+$/.test(name))throw Error('摄影文件名异常');
    const jpeg=Buffer.from(s,'base64');
    if(jpeg.length<3558)throw Error('图像过小 '+name);
    fs.writeFileSync(path.join(out,name+'.jpg'),jpeg);
  });
}};
async function run(page){
  if(snapshot&&used.size!==backup.length)throw Error('缺旧模块，停止旧图对照 '+[...used]);
  notes.driver=await page.evaluate(async({season,sky})=>{
    const P=window.PP,I=P.isle,g=P.g3;
    if(!g.init()||!await g.fullWorld())throw Error('未加载精细材质');
    const gl=g.canvas().getContext('webgl2'),debug=gl.getExtension('WEBGL_debug_renderer_info');
    const driver=gl.getParameter(debug?debug.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
    if(/software|swiftshader|warp|llvmpipe|basic render/i.test(driver))throw Error(driver);
    const env=P.env.get(),phase=sky==='rain'?'day':sky,hour={day:10.37,dusk:17.93,night:21.22}[phase];
    const light={day:1,dusk:.47,night:.07}[phase],fx={rain:0,wind:.22,snow:0,storm:false,cloud:0};
    if(sky==='rain')Object.assign(fx,{rain:.78,wind:.53,cloud:.82});
    else if(season==='winter')fx.snow=.8;
    P.season=()=>season;
    P.env.get=()=>({...env,season,holiday:null,time:{...env.time,hour,phase,light,rise:6,set:18.15},fx});
    Object.assign(P.G.save.settings,{fpKeysHide:true,fpFull:true,fpHands:true,fpMouse:false,fpDist:0,fpMap:true,
      fpQ:'fine',fpAdaptive:false,fpFov:75,isleBg:true,islePix:false,seasonFix:season,weather:sky==='rain'?'rain':'sunny'});
    P.G.save.flags.journalWelcome=1;
    if(!P.JOURNEY.enter(true)||!I.fpState())throw Error('不能进入实际场景');
    return driver;
  },{season,sky});
  for(const id of locations){
    const site=await page.evaluate(async({id,visit})=>{
      const P=window.PP,I=P.isle,T=I.fpDebug,W=P.DEST,g=P.g3;
      const gl=g.canvas().getContext('webgl2'),canvas=document.getElementById('stage');
      const ctx=canvas.getContext('2d'),tiny=document.createElement('canvas');
      tiny.width=156;tiny.height=99;const c=tiny.getContext('2d',{willReadFrequently:true});
      const start=performance.now();
      if(id==='city'){
        if(I.dest())I.travel(null);
      }else{
        if(!await P.HORIZON.prepare(id).ready)throw Error('缺远景 '+id);
        I.travel(id);
        if(I.dest()!==id)throw Error('进门失败 '+id);
      }
      const f=I.fpState();f.mx=f.my=null;f.keys.clear();
      const draw=()=>{
        f.last=performance.now();f._cam=f._camT=null;
        ctx.clearRect(0,0,P.G.W,P.G.H);I.renderBack(ctx);I.renderFront(ctx);
        if(f._herr||f._err||gl.getError()||gl.isContextLost())throw Error('渲染失败 '+[id,f._herr,f._err]);
      };
      draw();
      if(id==='city'){
        T.dive();
        for(let j=0;j<60;j++)T.tick(1/60);
        if(!f.under||!f.swim)throw Error('未进入池下古城');
      }
      const site={tri:T.cpu().p.length/9,setup:Math.round(performance.now()-start),views:{},problems:[]};
      const views=[],view=(tag,x,y,z,yaw,pitch,wet=false)=>views.push({tag,x,y,z,yaw,pitch,wet});
      const quick=visit==='quick',details=visit==='detail';
      if(id==='city'){
        view('arrival',f.q.u,f.q.v,f.q.z,-Math.PI/2,-.88,true);
        view('bell',25.44,6.33,-20.16,-1.646,-.218,true);
        if(!quick){
          view('dome',25.44,6.33,-20.16,-1.637,1.09,true);
          view('canal',34.66,25.336,-17.18,2.359,-.242,true);
          // 第一轮取景时喷泉外沿只能游到这里，花瓣重做后可再近两步，旧机位仍单独保留。
          view('market',38.574,19.012,-21.283,2.405,-.222,true);
          view('petals',37.713,19.012,-22.13,2.405,-.222,true);
          view('avenue',27.713,10.912,-14.785,1.638,-.237,true);
        }
      }else{
        if(!details)view('entry',f.q.u,f.q.v,f.q.z,f.yaw,-.095);
        const aim=W.landmark(id),brook=id==='brook';
        const walk=(tag,x,y,yaw,pitch)=>{
          const z=T.surf(x,y,W.walkZ(id,x,y)+.977).z;
          view(tag,x,y,z,yaw,pitch);
        };
        const {u:x,v:y}=aim;
        walk('table',x,y+(brook?1.46:1.8),-Math.PI/2,-.453);
        if(!quick){
          if(brook){
            walk('rest',31.56,36.746,.448,-.656);
            walk('pier',22.25,29.25,-1.74,-.078);
            walk('willow',12,24,-.175,-.123);
            walk('maple',34,26,-2.899,-.163);
          }else{
            walk('left',x,y,id==='beach'?-2.688:-3.19,id==='lake'?-.696:-.324);
            walk('right',x,y,id==='beach'?-1.126:id==='sea'?-.052:.142,id==='lake'?-.691:-.325);
            walk('loft',x,y,-1.569,.566);
            walk('return',x,y,1.571,-.249);
          }
        }
        const water={sea:[9.24,14.11,-2.31,-1.446,-.148],beach:[26,7.22,-2.417,-1.57,-.191],
          lake:[22,25.56,-2.68,-1.57,-.131],brook:[22.69,26.96,-5.34,-1.37,-.099]}[id];
        view('dive',...water,true);
        if(!quick){
          const [u,v,z,yaw]=water;
          view('up',u,v,z,yaw+.424,.71,true);
          view('bottom',u,v,z,yaw-.726,-.456,true);
        }
      }
      // 仅摄影台局部控制鱼群时间。玩家、注视角、水面和实际模型绘制仍走同一个场景。
      const wake=visit==='wake',veer=P.AQUA.veer,real=W.dyn;
      let clock,nearest,target,last;
      if(wake){
        views.length=0;
        const mark=id==='sea'?[9.24,14.11,-2.31,.095,-.122,26.87,'mackerel']:
          [21.59,18.1,-4.42,-.224,-.04,27.02,'crucian'];
        const [x,y,z,yaw,pitch,t,species]=mark;
        target=species;
        // 正前方核对视点是否被堵，侧向追看偏航后的同一条鱼，防止移出取景框就误判为修复。
        for(const side of [false,true])for(const evade of [false,true])for(const frame of [-23,-9,-3,0,5,16]){
          const tag=(side?'side-':'')+(evade?'passing':'through')+(frame<0?'-pre':'-post')+Math.abs(frame);
          views.push({tag,x,y,z,yaw:side?(id==='sea'?1.519:1.338):yaw,pitch,wet:true,evade,
            start:frame===-23,impact:frame===0,time:t+frame/20});
        }
        W.dyn=(kind,o)=>{
          if(kind!==id)return real(kind,o);
          const mesh=real(kind,{...o,t:clock});
          nearest=Infinity;
          for(const a of mesh.school||[])if(a.id===target){
            for(const [d,r]of [[-.327,.096],[0,.194],[.327,.147]]){
              const cos=Math.cos(a.pose.pitch),sin=Math.sin(a.pose.pitch);
              const u=a.u-f.q.u+Math.cos(a.yaw)*d*a.len*cos;
              const v=a.v-f.q.v+Math.sin(a.yaw)*d*a.len*cos;
              const h=(a.z-f.q.z-.75)*1.155/2.83+d*a.len*sin;
              nearest=Math.min(nearest,Math.hypot(u,v,h)-r*a.len);
            }
          }
          return mesh;
        };
      }
      for(const plan of views){
        const {tag,yaw,pitch,wet}=plan;
        let {x,y,z}=plan;
        // 实际跟游会停在目标附近。固定摄影位也只在同片水域的小范围内找身体可容纳的落点。
        // 保留计划和实测位置，前后对照时另核查是否相同。附近全挡住则该机位失败。
        if(wet&&T.bodyHits(x,y,z+.147,1.18)){
          outer:for(let i=1;i<=7;i++)for(let j=0;j<8;j++)for(const offset of [0,.121,-.121]){
            const u=x+i*.123*Math.cos(j*Math.PI/4),v=y+i*.123*Math.sin(j*Math.PI/4),h=z+offset*i;
            if(T.bodyHits(u,v,h+.147,1.18)||T.bodyHits(u,v,h,1.18))continue;
            x=u;y=v;z=h;break outer;
          }
        }
        if(!Number.isFinite(x+y+z+yaw+pitch)||T.bodyHits(x,y,z+.147,wet?1.18:7.02)){
          site.problems.push({id,tag,reason:'机位碰撞',at:[x,y,z]});continue;
        }
        Object.assign(f.q,{u:x,v:y,z,lv:1});
        Object.assign(f,{camD:0,yaw,pitch,air:false,swim:wet,under:wet,vz:0,aimT:-Infinity,
          camZ:null,eyeH:null,glide:false,crouch:false,auto:null,fade:0,waitPick:null});
        if(wake){
          if(x!==plan.x||y!==plan.y||z!==plan.z)throw Error('交汇镜头不可重定位 '+id);
          P.AQUA.veer=plan.evade?veer:undefined;
          clock=plan.time;
          if(plan.start)last=undefined;
          if(plan.evade){
            for(let v=(last??(clock-1))+.05;v<clock-.001;v+=.05)W.shoals(id,v,'day','summer',f.q);
            last=clock;
          }
        }
        draw();const ms=performance.now();draw();c.drawImage(canvas,0,0,156,99);
        const read=performance.now()-ms,b=c.getImageData(0,0,156,99).data;
        let n=0,sum=0,sq=0,dark=0,white=0,cyan=0,bright=0;
        for(let i=0;i<b.length;i+=4){
          const [r,g,l]=[b[i],b[i+1],b[i+2]],lum=.213*r+.715*g+.072*l;
          if(b[i+3]<177)continue;
          n++;sum+=lum;sq+=lum*lum;
          if(lum<18)dark++;
          if(lum>241)white++;
          if(Math.max(r,g,l)>248)bright++;
          if(r<98&&g>152&&l>154)cyan++;
        }
        const mean=sum/n,sd=Math.sqrt(Math.max(0,sq/n-mean*mean)),round=v=>+v.toFixed(3);
        if(n<7600||sd<3||!Number.isFinite(mean))throw Error('机位不完整 '+id+' '+tag);
        site.views[tag]={planned:[plan.x,plan.y,plan.z].map(round),at:[f.q.u,f.q.v,f.q.z,f.yaw,f.pitch].map(round),
          swim:f.swim,mean:round(mean),sd:round(sd),
          dark:round(dark/n),white:round(white/n),cyan:round(cyan/n),bright:round(bright/n),read:round(read)};
        if(wake){
          Object.assign(site.views[tag],{time:round(clock),eye:round(nearest),species:target});
          if(!Number.isFinite(nearest)||plan.evade&&nearest<.12||!plan.evade&&plan.impact&&nearest>=.25/2.83)
            site.problems.push({id,tag,reason:'交汇距离与几何回归不一致',nearest});
        }
        await window.storeWater(id+'-'+tag,canvas.toDataURL('image/jpeg',.94).split(',')[1]);
      }
      if(wake){W.dyn=real;P.AQUA.veer=veer;}
      return site;
    },{id,visit});
    if(visit==='full')await page.screenshot({path:path.join(out,id+'-ui.png')});
    notes.sites[id]=site;notes.problems.push(...site.problems);
    fs.writeFileSync(path.join(out,'shots.json'),JSON.stringify(notes,null,2));
    console.error(id,site.tri,site.setup,Object.keys(site.views).length,JSON.stringify(site.problems));
  }
  if(notes.problems.length)throw Error('机位需调整 '+JSON.stringify(notes.problems));
  return {driver:notes.driver,locations,season,sky,visit,backup:[...used]};
}
runPlaytest(run,opts).catch(e=>{console.error(e);process.exitCode=1;});
