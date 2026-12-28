// node scripts/test-tidewater-edges.cjs 输出目录 [海岛名或 all] [宽x高] [day|rain|night] [flight,bridge,along,rim,foot]
// 选项 fade 对两处平桥岛检查真实初次加载和单/多采样固定覆盖率。berth 为近水诊断机位。
// yard 对应试航脚本的春日晴天。caps 在本次隔离页面保留旧版远岛水片，只供同机位反例。
// 选项 lens 核对透明层借用的颜色、深度纹理与实际镜面附件，检查水底透射仍在原位。
// 选项 plainSky 关闭该帧近岸的镜像取样，保留实时天色及同一镜头的外海，作对照。
// 选项 blind 只在绘外海的瞬间隔离岸线查表，作为验证海底不会被大海覆盖的负对照。
// 从航拍、站桥和升降机复查局部水位。使用隔离档和正式镜头，只为复现相同机位指定起始坐标。
// 另选诊断角度标为“剖面”。本检查不能代替起落、进出站和保存流程。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const [dir,ids='all',size='944x620',phase='day',modes='flight,bridge,along,rim,foot']=process.argv.slice(2);
const [w,h]=size.split('x').map(Number);
const chosen=ids==='all'?'sea,beach,metro,lake,brook,home,jungle,desert,antarctic':ids;
const report={ids:chosen,size,phase,modes,frames:[],errors:[]};
fs.mkdirSync(dir,{recursive:true});
const persist=()=>fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,null,2));
async function inspect(page){
  report.gpu=await page.evaluate(async({w,h,phase,chosen,blind,yard,lens,plainSky})=>{
    const P=PP,G=P.g3,A=P.AIRWAYS,H=P.HORIZON,I=P.isle,D=I.fpDebug,T=P.TIDEWAY,R=P.TIDE_RIDE,N=P.SAILING;
    if(!G.init()||!await G.fullWorld())throw Error('完整渲染未就绪');
    const gl=G.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const gpu=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
    const list=chosen.split(',').map(k=>A.get(k)),season=yard?'spring':'summer';
    await Promise.all([A.warm('home'),...list.map(s=>H.prepare(s.id).ready)]);
    if(A.all.length!==19||A.shells.size!==A.all.length)throw Error('远景未全部载入');
    Object.assign(P.G.save.settings,{fpHands:true,sound:false,quiet:true,fpFull:true,fpMouse:false,fpKeysHide:true,
      fpQ:'fine',fpAdaptive:false,fpFov:76,fpDist:0,fpSpeed:1,worldHigh:false,islePix:false,weather:phase==='rain'?'rain':'sun',seasonFix:season});
    P.G.save.flags.journalWelcome=1;
    const env=P.env.get(),time=phase==='rain'?'day':phase,rain=phase==='rain'?.87:0;
    const hour=({day:11.43,dusk:18.17,night:22.6,dawn:6.32})[time];
    const date=new Date(2026,6,17,Math.floor(hour),Math.round(hour%1*60));
    P.env.get=P.env.at=()=>({...env,date,season,holiday:null,time:{...env.time,phase:time,hour,
      minutes:Math.floor(hour*60),rise:6,set:18.15,season,light:time==='day'?1:time==='night'?.08:.46},
      fx:{cloud:.153+rain*.781,rain,dark:rain*.43,wind:.217+.617*rain,snow:0}});
    P.season=()=>season;
    if(yard){
      P.env.get=()=>({...env,season,holiday:null,time:{...env.time,season,hour:10.6,minutes:636,
        phase:'day',light:1,rise:6,set:18.2},fx:{cloud:.13,dark:0,rain:0,wind:.37,snow:0}});
    }
    if(!P.JOURNEY.enter(true))throw Error('无法进入实景');
    const {sin,cos,PI,atan2,hypot,min,max}=Math,wait=ms=>new Promise(done=>setTimeout(done,ms));
    const L={vw:w,vh:h},cv=document.createElement('canvas'),app=document.createElement('canvas');
    cv.width=w;cv.height=h;app.width=P.G.W;app.height=P.G.H;
    const gc=cv.getContext('2d',{willReadFrequently:true}),ui=app.getContext('2d');
    let at=null,last=null,walking=false;
    if(blind){
      const normal=P.TIDEWATER.draw;
      P.TIDEWATER.draw=function(...args){
        const saved=P.DEST.coastRadius;
        try{P.DEST.coastRadius=null;return normal(...args);}
        finally{P.DEST.coastRadius=saved;}
      };
    }
    const ocean=P.TIDEWATER.draw;
    let override=null,blend=null,maskVessel=false,airRef=false;
    let mirror=null,shared=null,stamp=0;
    const fetch=P.TIDEWATER.reflect;
    if(lens||plainSky){
      if(!fetch)throw Error('浅滩镜像接口未加载');
      const slot=k=>{gl.activeTexture(gl.TEXTURE0+k);return gl.getParameter(gl.TEXTURE_BINDING_2D);};
      P.TIDEWATER.reflect=function(driver,u,o){
        if(driver!==gl)throw Error('渲染上下文已变');
        const prev=gl.getParameter(gl.ACTIVE_TEXTURE),wet=slot(6),deep=slot(7);
        gl.activeTexture(prev);
        // 临时不传同帧视锥，走实际后备分支，透射和海面其余计算均保留。
        const used=fetch(driver,u,plainSky?{...o}:o);
        const active=gl.getParameter(gl.ACTIVE_TEXTURE);
        const p=gl.getParameter(gl.CURRENT_PROGRAM);
        const height=u.uOceanLens?gl.getUniform(p,u.uOceanLens)[2]:0;
        if(used&&plainSky||!!used!==(height>0))throw Error('共享状态与镜面眼位不一致');
        if(used){
          const z=gl.getUniform(p,u.uOceanZ),rgb=gl.getUniform(p,u.uOceanScene);
          if(!mirror||z!==14||rgb!==15||slot(z)!==mirror.depth||slot(rgb)!==mirror.color)throw Error('透明水层没有复用本帧的镜像');
          if(active!==gl.TEXTURE0)throw Error('采样器状态未恢复');
        }
        if(wet!==slot(6)||deep!==slot(7))throw Error('透射和镜像复用同一纹理槽');
        gl.activeTexture(active);
        shared={used,height,stamp,wet:!!wet,depth:!!deep};
        return used;
      };
    }
    const distant=P.SKYLANDS.draw;
    P.SKYLANDS.draw=function(...args){
      if(args[1].tideMirror?.craft)airRef=true;
      if((lens||plainSky)&&args[1].tideMirror){
        const read=k=>gl.getFramebufferAttachmentParameter(gl.FRAMEBUFFER,k,gl.FRAMEBUFFER_ATTACHMENT_OBJECT_NAME);
        mirror={depth:read(gl.DEPTH_ATTACHMENT),color:read(gl.COLOR_ATTACHMENT0)};
        if(!mirror.depth||!mirror.color||mirror.depth===mirror.color)throw Error('镜面附件异常');
        stamp++;
      }
      return distant.apply(this,args);
    };
    P.TIDEWATER.draw=function(...args){
      const saved=args[1].arch;
      let v,vessel;
      try{
        if(maskVessel&&saved?.craft)args[1].arch={...saved,craft:null};
        vessel=!!args[1].arch?.craft;
        v=ocean(...args);
      }finally{if(saved!==args[1].arch)args[1].arch=saved;}
      if(args[1].arch?.ship){
        const gl=args[0];
        blend={vessel,airRef,layered:!!args[6],samples:gl.getParameter(gl.SAMPLES),active:gl.isEnabled(gl.SAMPLE_COVERAGE)};
      }
      return v;
    };
    const paint=G.draw;
    G.draw=function(list,o){
      if(override&&o.arch?.ship){
        const {aa,shell}=override;
        if(shell===1)list=list.filter(item=>item===o.arch.ship||item.site);
        else if(!list.some(item=>item!==o.arch.ship&&!item.site))throw Error('近景未就绪，不能模拟加载完成');
        o={...o,msaa:aa,preDepth:shell<.001,arch:{...o.arch,shell}};
      }
      blend=null;airRef=false;shared=null;
      const frame=paint.call(this,list,o);
      const base=o.arch?.station||(walking&&!o.pickAt&&!o.mode&&!o.portTarget?A.get(at):null);
      if(base&&o.fp)last={station:base.key,shell:o.arch?.shell||0,coast:o.coast,localWater:o.lake,
        eye:o.fp.eye,world:A.toWorld(base,...o.fp.eye),yaw:o.fp.yaw,fov:o.fp.fov||1.15,ratio:o.projectionRatio||o.w/o.h||w/h,pitch:o.fp.pitch,third:o.fp.third,
        full:G.worldStage?.(),tide:!!o.tide,draws:list.length,blend,shared};
      return frame;
    };
    async function enter(id){
      if(at===id)return;
      const f=I.fpState();
      f.voyage=null;f.rail=null;f.orbit=null;f.auto=null;f.keys.clear();
      const st=T.stops.find(s=>s.key===id),s=A.get(id);
      if(I.dest()!==s.id)I.travel(s.id);
      D.rebuild();
      if(I.dest()!==s.id)throw Error('传送失败 '+id);
      if(st){
        P.TIDE_TRACK.prepare(st,season,false,true);
        const start=performance.now();
        while(!P.TIDE_TRACK.ready(st,season,false)){
          if(performance.now()-start>28000)throw Error('车站尚未就绪 '+id);
          await wait(19);
        }
      }
      at=id;await wait(32);
    }
    // 从航拍视线沿当地岸线跨到外海。按真实投影取样，避开飞行器与上下提示栏。
    // 码头、阴影、白浪仍可能进入，故保留取样数和中位数，不能当成逐像素的水域分割。
    function transect(pix){
      const {eye,yaw,pitch,fov,ratio}=last,s=A.get(at);
      const [u,v,z]=eye,az=atan2(v-24,u-24),cy=cos(yaw),sy=sin(yaw),cp=cos(pitch),sp=sin(pitch);
      const h0=(T.WATER-s.h-z)/A.K,lens=.5/Math.tan(fov*.5);
      const d=[-2.5,-1.5,-.86,-.48,-.21,.21,.48,.86,1.5,2.5,3.5,5];
      const values=d.map(()=>[]),pairs=d.map(()=>[]);
      for(let a=-136;a<=136;a++){
        const t=az+a*PI/312,shore=P.DEST.coastRadius(t,at);
        const angle=cos(t),direction=sin(t);let prev=null;
        for(let j=0;j<d.length;j++){
          const r=shore+d[j],x=24+r*angle-u,y=24+r*direction-v;
          const front=x*cy+y*sy,depth=cp*front+sp*h0;
          const i=Math.round(w*(.5+lens*(cy*y-sy*x)/(ratio*depth)));
          const k=Math.round(h*(.5-lens*(cp*h0-sp*front)/depth));
          if(depth<1||i<3||i>=w-3||k<h*.148||k>=h*.791||Math.abs(i-w*.5)<w*.144){prev=null;continue;}
          const c=[0,0,0];
          for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
            const index=((k+dy)*w+i+dx)*4;
            for(let ch=0;ch<3;ch++)c[ch]+=pix[index+ch]/9;
          }
          values[j].push(c);
          if(prev)pairs[j].push(hypot(c[0]-prev[0],c[1]-prev[1],c[2]-prev[2]));
          prev=c;
        }
      }
      const mid=a=>a.length?+a.sort((x,y)=>x-y)[a.length>>1].toFixed(2):null;
      return d.map((offset,j)=>({offset,n:values[j].length,paired:pairs[j].length,step:mid(pairs[j]),
        rgb:[0,1,2].map(k=>mid(values[j].map(v=>v[k])))}));
    }
    function sample(src,name,where,extra={}){
      if(!last)throw Error('镜头未实际绘制 '+name);
      const e=gl.getError();
      if(e||gl.isContextLost())throw Error('设备异常 '+name+' '+e);
      gc.clearRect(0,0,w,h);
      if(src===app){
        const rect=I.rect();
        gc.drawImage(src,rect.vx0,rect.vy0,rect.vw,rect.vh,0,0,w,h);
      }else gc.drawImage(src,0,0,w,h);
      const pix=gc.getImageData(0,0,w,h).data;
      let black=0,empty=0,sum=0,n=0;
      for(let i=0;i<pix.length;i+=32){
        const lum=.213*pix[i]+.715*pix[i+1]+.072*pix[i+2];
        if(lum<8)black++;
        if(pix[i+3]<92)empty++;
        n++;sum+=lum;
      }
      // 从同一个停车位看，左侧珊瑚礁外缘远处曾是一整块没有倒影的亮蓝平面。
      // 只比较相同视口、天气和眼位下这两片水域，不把任意截图的平均明度当作美术标准。
      if(where==='入港静悬'||where==='固定交接'){
        const strip=(v0,v1)=>{
          const rgb=[0,0,0];let count=0,bright=0;
          for(let y=Math.floor(h*v0);y<h*v1;y++)for(let x=Math.floor(w*.041);x<w*.114;x++){
            const i=(y*w+x)*4;
            count++;
            for(let k=0;k<3;k++)rgb[k]+=pix[i+k];
            if(pix[i+2]-pix[i]>116)bright++;
          }
          return {rgb:rgb.map(c=>c/count),high:bright/count};
        };
        const bay=strip(.491,.537),outer=strip(.584,.637);
        extra.edge={bay,outer,gap:hypot(...bay.rgb.map((x,j)=>x-outer.rgb[j]))};
      }
      if(where==='风隼艇'&&(at==='sea'||at==='beach'))extra.profile=transect(pix);
      const jpg=cv.toDataURL('image/jpeg',.957).split(',')[1];
      return {name:at+'-'+name,jpg,where,L:sum/n,empty:empty/n,black:black/n,...last,...extra};
    }
    // 复现靠站时从风隼艇斜看海岸的那一个视野。先走一遍读档后的真实入口；
    // 再固定同一镜头，逐档检查远景与实景交接的每一个覆盖率。后者独立记录为诊断。
    function approach(id,options){
      const [kind,step,aa]=options,s=A.get(id),st=T.stop(id),fp=I.fpState();
      if(!st?.flat)return null;
      const vessel=T.point(st,14.5,-23.7,st.height+14),aim=T.point(st,0,11.7,0);
      const yaw=atan2(aim.y-vessel.y,aim.x-vessel.x);
      const init=Object.assign(N.start(s,null,'manual'),{phase:'fly',x:vessel.x,y:vessel.y,
        z:vessel.z,yaw,wing:1,power:.49,rise:1,view:'chase',t:12,airtime:7,rotor:31.3});
      const real=kind==='spire';
      const f=real&&step&&fp.voyage?fp.voyage:N.restore(N.snapshot(init));
      if(!f||hypot(f.x-vessel.x,f.y-vessel.y,f.z-vessel.z)>.01)throw Error('复现点不安全 '+id);
      fp.voyage=f;fp.rail=null;fp._cam=null;fp.last=performance.now()-31;
      if(!real){f.layerKey=s.key;f.solid=1;override={aa,shell:1-step/8};}
      ui.clearRect(0,0,app.width,app.height);
      last=null;
      try{I.renderBack(ui);I.renderFront(ui);}
      finally{override=null;}
      if(!last||last.station!==id||fp._err||fp._herr)throw Error(id+' 未录到靠岸交接 '+(fp._err||fp._herr||last?.station));
      if(!real){
        fp.voyage=null;
        if(Math.abs(last.shell-(1-step/8))>.0001)throw Error(id+' 未使用指定的覆盖率');
        if(last.blend.layered&&(!aa||last.blend.samples<2)||last.blend.active)throw Error('交接后采样状态错误');
      }
      return sample(app,kind+'-'+step,real?'入港静悬':'固定交接',{vessel,solid:f.solid,msaa:aa});
    }
    async function pilot(id,setup){
      const s=A.get(id),fp=I.fpState();
      const [name,d,deg,raise,pitch,view='chase',control]=setup;
      const a=deg*PI/180,x=s.x+d*cos(a),y=s.y+d*sin(a),yaw=a+PI;
      const z=max(s.h+raise,T.WATER+1.72);
      const air=N.airspace(x,y,z);
      if(air.s!==s)return null;
      const altitude=max(air.floor,min(air.roof,z));
      if(altitude<T.WATER+.8)return null;
      const f=N.start(s,null,'manual');
      Object.assign(f,{phase:'fly',x,y,z:altitude,yaw,speed:0,vz:0,turn:0,t:9.4,tm:8,airtime:8,power:.413,
        rise:1,wing:1,layerKey:s.key,solid:1,orbit:{yaw,pitch},view,rotor:1});
      if(control){
        f.roll=control.roll||0;f.pitch=control.tilt||0;f.wing=control.wing??1;
        f.orbit={yaw:yaw+(control.orbit||0),pitch};
        maskVessel=!!control.blind;
      }
      fp.voyage=f;fp.rail=null;fp._cam=null;fp.last=performance.now()-31;last=null;
      ui.clearRect(0,0,app.width,app.height);
      I.renderBack(ui);I.renderFront(ui);
      fp.voyage=null;maskVessel=false;
      if(fp._err||fp._herr)throw Error(name+' '+(fp._err||fp._herr));
      if(!last)throw Error('飞行器未进入画面 '+name);
      return sample(app,name,'风隼艇',{view,control,altitude:f.z-T.WATER,location:[f.x,f.y,f.z],requested:[x,y,z],allowed:[air.floor,air.roof],fullMesh:f.full,detail:f.detail});
    }
    // 岸上只选可以落脚、与原场景高程相符的近岸点。独立停驻机位不声称从大门走到了这里。
    function foot(id,args){
      const [name,x,y,u,v,expect]=args;
      const f=I.fpState(),floor=expect??P.DEST.surfZ(id,x,y),q=D.surf(x,y,floor+.717);
      if(!q||!Number.isFinite(q.z)||Math.abs(q.z-floor)>.731||D.bodyHits(x,y,q.z+.151,6.947)||D.blocked(x,y,q.z,7.37))return null;
      // 空心岩块内部一样可能有地面。还要能从本岛的门规划到这个位置，不能接受导航自动换的替代点。
      const prev=f.q,walk=f.auto;
      let path;
      try{
        f.q={...P.DEST.spawn(id),lv:1};
        f.auto=null;
        if(D.navFree(1,x,y)&&D.go(x,y,1))path=f.auto.pts;
      }finally{f.q=prev;f.auto=walk;}
      const lastStep=path?.at(-1);
      if(!lastStep||hypot(lastStep.u-x,lastStep.v-y)>.057)throw Error(id+' 岸边脚点不可达 '+[x,y]);
      Object.assign(f,{air:false,swim:false,under:false,voyage:null,rail:null,orbit:null,camZ:q.z,vz:0,
        yaw:atan2(v-y,u-x),pitch:-.239,eyeH:6.35,last:performance.now()-31,_cam:null});
      Object.assign(f.q,{u:x,v:y,z:q.z,lv:1});
      f.keys.clear();
      last=null;walking=true;
      try{
        ui.clearRect(0,0,app.width,app.height);
        I.renderBack(ui);I.renderFront(ui);
      }finally{walking=false;}
      if(f._err||f._herr)throw Error(name+' '+(f._err||f._herr));
      if(!last)return null;
      return sample(app,name,'岸上',{player:[f.q.u,f.q.v,f.q.z],approach:path.map(p=>[p.u,p.v])});
    }
    function ride(id,options){
      const st=T.stops.find(q=>q.key===id);
      if(!st)return null;
      const [name,stage,turn,pitch,stationView]=options;
      const r=R.start(st);
      r.view='eyes';
      const pass=stage==='upper'?()=>true:stage==='bridge'?()=>r.y<T.BRINK+st.length*.47:
        stage==='lift'?(st.flat?()=>r.y<=T.LIFT:()=>r.hoist.to<0&&r.hoist.z<(st.height+T.FLOOR)*.5):
        stage==='platform'?()=>R.station(r)==='platform':()=>r.sit>.997;
      for(let i=0;i<30*96&&!pass();i++)R.step(r,1/30);
      if(!pass())throw Error('未到 '+stage);
      r.lookYaw=turn;r.lookPitch=pitch;r.orbitSet=true;
      let view;
      if(stationView){
        const [eye,focus]=stationView,s=A.get(id);
        const p=A.toWorld(s,...eye);
        view={eye:p,third:19,fov:1.131,yaw:atan2(focus[1]-eye[1],focus[0]-eye[0]),
          pitch:atan2((focus[2]-eye[2])/A.K,hypot(focus[1]-eye[1],focus[0]-eye[0]))};
      }
      last=null;
      const image=D.tideTrip.render(r,L,1/30,{scale:1,view});
      if(st.flat&&stage==='lift'&&(r.hoist.to||Math.abs(r.y-T.LIFT)>.23))throw Error('尚未经过连桥亭');
      return sample(image,name,view?'剖面':stage==='lift'&&st.flat?'平桥亭':stage,{stationPhase:R.station(r),phase:r.phase,passenger:r.pupil,coverage:r.coverage});
    }
    window.geoShot=async({id,task,setup})=>{
      await enter(id);
      if(task==='approach')return approach(id,setup);
      if(task==='pilot')return pilot(id,setup);
      if(task==='foot')return foot(id,setup);
      return ride(id,setup);
    };
    return {gpu,stage:G.worldStage?.(),shells:A.shells.size,
      hasMouth:!!P.METRO3D.tideLip,seaDrop:P.METRO3D.seaDrop??null,prelink:!!P.TIDEWATER.prelink};
  },{w,h,phase,chosen,blind:modes.includes('blind'),yard:modes.includes('yard'),lens:modes.includes('lens'),plainSky:modes.includes('plainSky')});
  if(process.env.DESKTOPIA_TIDE_BASE)assert(!report.gpu.hasMouth,'历史代码未生效，不能当作旧图');
  else assert(report.gpu.hasMouth&&report.gpu.seaDrop===52,'当前建筑未加载');
  for(const id of chosen.split(',')){
    const map={
      sea:[-77,8,142,89],beach:[-84,-133,-31,126],metro:[18,-19,45,-39],
      lake:[-94,4,-134,26],brook:[-22,75,117,13],home:[54,103,138,18],
      antarctic:[-82,-134,-44,-117],jungle:[-173,1,-149,-15],desert:[-145,-25,117,80]
    };
    const [a,b,c,d]=map[id]||[-85,-28,25,117];
    const shots=[];
    const pilot=(...setup)=>shots.push({task:'pilot',setup});
    const ride=(...setup)=>shots.push({task:'ride',setup});
    if(modes.includes('fade')&&(id==='sea'||id==='beach')){
      for(let j=0;j<22;j++)shots.push({task:'approach',setup:['spire',j]});
      for(const aa of [true,false])for(let j=0;j<=8;j++){
        shots.push({task:'approach',setup:[aa?'multi':'single',j,aa]});
      }
    }
    if(modes.includes('berth')&&(id==='sea'||id==='beach')){
      const sea=id==='sea';
      const eye=sea?[8.6,45.8,4.1]:[24.7,53.4,6.78];
      const low=sea?[13.8,54.1,3.6]:[35.9,56.1,4.974];
      const aim=sea?[16.975,50.79,2.57]:[31.475,51.03,3.5];
      ride('pier-side','bridge',0,0,[eye,aim]);
      ride('pier-bow','bridge',0,0,[low,aim]);
    }
    if(modes.includes('foot')){
      const homes={
        sea:[[20,47.5,14,52,.75],[20.5,23.5,2.5,11],[28.5,18.5,24.6,1.5]],
        beach:[[31.5,17.5,31.5,-4],[17.5,21.5,13,0],[29.5,21.5,31.5,1.5],[30.5,47.5,32,53,4.75]],
        metro:[[41.773,30.191,56,23,1.25],[36.853,22.37,56,15,1.25],[54.688,5.012,63,11,13.95]],
        desert:[[10,17,15,18],[9.1,18.5,15,18]],jungle:[[0,27,-2.9,20.8],[2,28,-2.92,21.5]],
        antarctic:[[24.5,15.7,24.5,1],[22,17,19,14],[15,17,19,16]]
      };
      for(const [i,pts] of (homes[id]||[]).entries())shots.push({task:'foot',setup:['walk-'+i,...pts]});
    }
    if(modes.includes('flight')){
      pilot('high',id==='metro'?57:39,a,57,-.641,'high');
      pilot('eye',id==='metro'?64:47,b,19,-.29,'cabin');
      pilot('side',id==='metro'?57:39,c,15,-.401);
      pilot('low',id==='metro'?60:44,a,-7,-.076);
    }
    if(modes.includes('skiff')&&(id==='sea'||id==='beach')){
      for(const [j,control] of [{},{roll:.353,tilt:.084,orbit:1.33},{roll:-.318,tilt:-.113,orbit:-.616},
        {orbit:.221,wing:.47},{orbit:-1.164,wing:0},{orbit:.917},{orbit:.319}].entries()){
        for(const blind of [false,true]){
          const title='wake-'+j+(blind?'-plain':'');
          pilot(title,44,a,-7,j===5?-.768:j===6?-.617:-.29,j===6?'cabin':'chase',{...control,blind});
        }
      }
    }
    if(modes.includes('along')){
      pilot('island',id==='metro'?55:38,d,21,-.512);
      pilot('approach',Math.min(98,id==='metro'?68:82),a,35,-.214);
      pilot('far',111,a,43,-.207);
    }
    if(modes.includes('bridge')){
      ride('upper','upper',0,-.292);
      ride('span','bridge',-1.053,-.526);
      ride('other','bridge',1.12,-.481);
      ride('lift','lift',1.217,-.156);
      ride('platform','platform',0,-.141);
      ride('seat','seat',1.378,-.096);
    }
    if(modes.includes('rim')){
      const cuts={
        metro:[[[68,44,11],[51,32,-5]],[[81,11,-23],[53,23,-7]],[[73,-1,9],[63,12,-3]],[[61,47,-45],[53,33,-27]],[[42,28,7],[55,22,-2]],[[74,15,-44],[68.1,10.17,-51]],[[61,42,-45],[54.44,34.71,-50.8]]],
        sea:[[[24,-19,9],[26,3,0]],[[61,32,2],[45,33,0]],[[33,57,16],[34,40,0]],[[1,-8,2.12],[13,2,1.7]]],
        beach:[[[26,-16,9],[26,4,0]],[[54,-4,4],[43,7,0]],[[0,5,13],[9,11,0]]],
        lake:[[[25,-15,12],[26,12,-2]]]
      };
      for(const [i,v] of (cuts[id]||[]).entries())ride('rim-'+i,'bridge',0,0,v);
    }
    const prior=report.frames.length;
    for(const task of shots){
      const row=await page.evaluate(o=>geoShot(o),{id,...task});
      if(!row)continue;
      const {jpg,...data}=row;
      fs.writeFileSync(path.join(dir,row.name+'.jpg'),Buffer.from(jpg,'base64'));
      report.frames.push(data);
      if(data.empty>.025||data.black>.951||!Number.isFinite(data.L))report.errors.push(data.name);
      persist();
    }
    console.log(id,report.frames.length-prior,'异常',report.errors.length);
  }
  if(modes.includes('lens')||modes.includes('plainSky')){
    const rows=report.frames.filter(f=>f.shared);
    assert(rows.length>0,'没有经过透明水层');
    if(modes.includes('plainSky'))assert(!rows.some(f=>f.shared.used));
    else for(const key of chosen.split(',').filter(k=>['sea','beach'].includes(k))){
      assert(rows.some(f=>f.station===key&&f.shared.used),'未实测浅岛镜面 '+key);
    }
    for(const f of rows.filter(f=>f.shared.used)){
      assert(['sea','beach'].includes(f.station)&&f.shell<.999,'镜像借给了高岛或完全未加载的岛 '+f.name);
    }
  }
  if(modes.includes('caps'))assert(await page.evaluate(()=>window.unfilteredShore),'远景负对照未加载');
  assert(report.frames.length>0);
  assert.deepEqual(report.errors,[]);
  return {device:report.gpu,frames:report.frames.length};
}
runPlaytest(inspect,{viewport:{width:w,height:h},async setup(page){
  page.setDefaultTimeout(110000);
  await page.addInitScript(()=>window.requestAnimationFrame=()=>0);
  // 可选同机位历史源码，只供同一台机器复查升级前后。旧版脚本不带入正式包。
  const prior=process.env.DESKTOPIA_TIDE_BASE;
  if(modes.includes('caps')){
    assert(!prior,'不能将历史源码与单项反例混合');
    const source=fs.readFileSync(path.join(__dirname,'../renderer/js/skylands.js'),'utf8');
    const body=source.replace('const faces=islandFaces(s,data);','window.unfilteredShore=true;const faces=data.faces;');
    assert.notEqual(body,source,'远岛剔除位置已经改变');
    await page.route('**/renderer/js/skylands.js',r=>r.fulfill({body,contentType:'text/javascript'}));
  }
  if(prior)for(const name of ['isle3d','isleRoots','dest3d','metro3d','metroTerrain','wildlands3d','skylands','tidewater']){
    const file=path.join(prior,name+'.js');
    if(fs.existsSync(file))await page.route('**/renderer/js/'+name+'.js',r=>r.fulfill({path:file,contentType:'text/javascript'}));
  }
}}).catch(e=>{console.error(e);persist();process.exitCode=1;});
