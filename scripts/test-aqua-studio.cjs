// 使用游戏的 WebGL2 做模型对照。第一人称下潜后游 30 步，再按实际栖点设置拍摄机位。
// node scripts/test-aqua-studio.cjs 输出目录 [历史 aqua3d.js 本地对照文件]
// 只在 Playwright 启动的临时页面里运行，所有保存读写都留在隔离上下文。
const fs=require('node:fs'),path=require('node:path');
const {runPlaytest}=require('./playtest-browser.cjs');
const {fish,creatures}=require('./test-aqua-cards.cjs');
const out=path.resolve(process.argv[2]||'dist/aqua-studio');
const baseline=process.argv[3];
async function studio(page){
  fs.mkdirSync(out,{recursive:true});
  const driver=await page.evaluate(()=>{
    const g=PP.g3;
    if(!g.init())throw Error('未启动 WebGL2');
    const gl=g.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    window.aquaCurrent=PP.AQUA;
    return gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
  });
  const save=(id,data)=>fs.writeFileSync(path.join(out,id+'.png'),Buffer.from(data,'base64'));
  const plates=[],cards=[],poseComparison=[];
  for(const before of baseline?[true,false]:[false]){
    if(before)await page.evaluate(fs.readFileSync(path.resolve(baseline),'utf8'));
    else await page.evaluate(()=>{PP.AQUA=window.aquaCurrent;});
    const dex=await page.evaluate(()=>{
      const panel=document.createElement('div');
      panel.innerHTML=PP.FISHDEX.html();
      const tiles=[...panel.querySelectorAll('canvas[data-fish]')];
      if(tiles.length!==PP.FISHDEX.FISH.length)throw Error('图鉴条目未对齐');
      const draw=()=>{const t=performance.now();PP.FISHDEX.bind(panel);return performance.now()-t;};
      const first=draw(),repeat=draw();
      const preview=document.createElement('canvas');preview.width=1000;preview.height=550;
      const ctx=preview.getContext('2d');ctx.fillStyle='#e5decb';ctx.fillRect(0,0,1000,550);
      for(const [i,cv] of tiles.entries()){
        const src=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;
        if(!src.some((n,j)=>j%4===3&&n))throw Error('缺少未解锁图鉴 '+cv.dataset.fish);
        const x=i%5*200,y=Math.floor(i/5)*110;
        ctx.drawImage(PP.AQUA.paint(cv.dataset.fish,200,110),x,y);
      }
      return {png:preview.toDataURL().split(',')[1],first,repeat,tiles:tiles.length};
    });
    save((before?'base-':'now-')+'dex',dex.png);delete dex.png;
    cards.push({before,...dex});
    for(const group of ['fish','pond','top','gray','far','swim','pets','blink']){
      if(before&&['far','top','blink'].includes(group))continue;
      const ids=group==='pets'||group==='blink'?['frog','crab','turtle','gardeneel','shark'].flatMap(k=>[k,k,k,k]):group==='swim'?['koi','goldfish','mooneel','turtle','jelly'].flatMap(k=>[k,k,k,k]):
        group==='pond'||group==='top'?creatures:fish;
      const result=await page.evaluate(({ids,group})=>{
        const g=PP.g3,A=PP.AQUA,gl=g.canvas().getContext('webgl2');
        const atlas=document.createElement('canvas'),w=342,h=216,gray=group==='gray',top=group==='top';
        atlas.width=w*4;atlas.height=h*5;
        const ctx=atlas.getContext('2d');
        const bg=ctx.createLinearGradient(0,0,0,atlas.height);bg.addColorStop(0,'#dce9e2');bg.addColorStop(1,'#aec9ce');
        ctx.fillStyle=bg;ctx.fillRect(0,0,atlas.width,atlas.height);
        const stats=[],pair=[];
        const capture=()=>{
          const rgba=new Uint8Array(w*h*4);
          gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
          if(!rgba.some(v=>v))throw Error('泳姿画面为空');
          return rgba;
        };
        for(const [i,key] of ids.entries()){
          const [id,coat='']=key.split('.'),lod=group==='far'?0:1;
          const time=(i%4)*.18+3,model=A.tpl(id,lod,coat);
          const pose={phase:0,wag:0,pitch:0,squash:0,lod,coat};
          if(group==='swim'){
            const eel=id==='mooneel';
            pose.wag=id==='turtle'?0:eel?.24:.16;
            pose.phase=time*(eel?6:7);pose.squash=id==='jelly'?.1*Math.sin(2*time):0;
            if(A.swim)A.swim(id,pose,1,time,0);
          }
          if(group==='pets'){
            const frame=i%4;
            Object.assign(pose,{grounded:true,rest:frame===3,walking:frame===1||frame===2,phase:[0,1.53,4.41,.23][frame]});
            if(id==='shark')pose.wag=pose.rest?.023:.085;
          }
          if(group==='blink'){
            const shift=(id.charCodeAt(0)*.19+coat.length*.38)%1.18;
            const phase=3*(1.67-shift+[.27,.08,.05,0][i%4]);
            Object.assign(pose,{grounded:true,phase});
          }
          const yaw=gray||top||group==='swim'?-Math.PI/4:group==='fish'?-.281:-.055;
          const tilt=top||group==='swim'?1.225:gray?.004:.24;
          const pitch=[Math.SQRT2*Math.sin(tilt),1.155*Math.cos(tilt)];
          const m=new g.Mesh(),gpu=new g.Mesh();
          A.put(m,id,0,0,0,yaw,1,pose);
          let xL=100,xR=-100,yT=100,yB=-100;
          for(let j=0;j<m.p.length;j+=3){
            const X=2*(m.p[j]-m.p[j+1]),Y=(m.p[j]+m.p[j+1])*pitch[0]-m.p[j+2]*pitch[1];
            xL=Math.min(xL,X);xR=Math.max(xR,X);yT=Math.min(yT,Y);yB=Math.max(yB,Y);
          }
          const k=Math.min(w*.86/(xR-xL),h*.8/(yB-yT));
          if(gray){m.c.fill(.64);m.m.fill(g.MAT.flat);}
          gpu.school=[{id,template:model,u:0,v:0,z:0,yaw,len:1,pose,pick:0}];
          const mesh=g.upload(gray||pose.grounded?m:gpu);
          const camera={w,h,k,ox:w*.5/k-(xL+xR)/2,oy:h*.5/k-(yT+yB)/2,
            center:[0,0,0],radius:4,yaw:0,pitch,
            sun:[.51,-.32,.8],sunCol:[.81,.76,.67],sky:[.69,.74,.79],gnd:[.49,.45,.42],
            shadow:false,msaa:true,vox:false};
          const view=g.draw([mesh],camera);
          ctx.drawImage(view,i%4*w,Math.floor(i/4)*h);
          if(group==='swim'&&A.swim){
            const a=capture(),cpu=g.upload(m);
            g.draw([cpu],camera);
            const b=capture();
            let n=0,max=0;
            for(let j=0;j<a.length;j+=4){
              let delta=0;
              for(let k=0;k<4;k++)delta=Math.max(delta,Math.abs(a[j+k]-b[j+k]));
              if(delta>2)n++;
              max=Math.max(max,delta);
            }
            g.release(cpu);
            pair.push({key,time,n,max});
          }
          if(gl.isContextLost()||gl.getError())throw Error('模型绘制异常 '+id);
          stats.push({key,tri:m.p.length/9});g.release(mesh);
        }
        return {png:atlas.toDataURL().split(',')[1],pair,triangles:stats.reduce((s,q)=>s+q.tri,0)};
      },{ids,group});
      const key=(before?'base-':'now-')+group;
      save(key,result.png);plates.push([key,result.triangles]);poseComparison.push(...result.pair);
      console.log('PLAYTEST '+key,result.triangles);
    }
  }
  const state=await page.evaluate(()=>{
    const I=PP.isle,F=PP.FORT,D=I.fpDebug,env=PP.env.get();
    PP.env.get=()=>({...env,time:{...env.time,phase:'day'},fx:{}});
    const atSite=PP.env.at;
    PP.env.at=(id,...args)=>{
      const local=atSite(id,...args);
      return id==='home'?{...local,season:'summer',time:{...local.time,phase:'day'}}:local;
    };
    PP.season=()=>'summer';
    Object.assign(PP.G.save.settings,{fpFull:true,fpMap:false,fpMouse:false,fpHands:true,fpKeysHide:true,fpQ:'fine',fpDist:0,islePix:false});
    PP.setView('isle');I.sync();I.fpStart();D.rebuild();D.dive();
    const V=I.aquaCollision(),f=I.fpState();
    if(!V||!f.swim)throw Error('未能下潜');
    const canvas=document.createElement('canvas');canvas.width=PP.G.W;canvas.height=PP.G.H;
    const ctx=canvas.getContext('2d'),gl=PP.g3.canvas().getContext('webgl2');
    const dyn=F.dyn;
    let time=3.18;
    // 固定游戏时间，保证不同视角中每个栖点的鱼仍在同一处。位置、模板和照明仍由游戏生成。
    F.dyn=o=>dyn({...o,t:time,season:'summer',snow:false});
    const render=()=>{
      f.last=performance.now();f._cam=null;f.camZ=null;f.eyeH=null;f.aimT=-Infinity;
      ctx.clearRect(0,0,canvas.width,canvas.height);I.renderBack(ctx);I.renderFront(ctx);
      if(gl.isContextLost()||gl.getError()||f._herr)throw Error('水下绘制异常 '+f._herr);
    };
    const free=(u,v,z)=>{
      if(!PP.CITY.inSpring(u,v,.52)||z<PP.CITY.groundZ(u,v)+.3||z>PP.CITY.CEIL-1.64)return false;
      for(let j=0;j<10;j++)for(let k=0;k<7;k++){
        const a=j*Math.PI/5;if(V.solid(u+.32*Math.cos(a),v+.32*Math.sin(a),z+.21*k))return false;
      }
      return !D.bodyHits(u,v,z);
    };
    const scene=(eye,t)=>{
      time=t;F.dyn({under:true,eye,schoolGPU:true});
      return F.aquaState().poses;
    };
    const at=(id)=>{
      for(const t of [3.18,12.09,23.7])for(const eye of [[25,4,-10],[20,6,-8],[29,5,-7],[24,10,-9]]){
        const poses=scene(eye,t);
        const selected=poses.filter(q=>id==='school'?q.category==='school':q.id===id);
        for(const p of selected){
          const dist=id==='school'?1.32:Math.max(.655,p.len*1.39);
          const dz=p.category==='bottom'?1.03:Math.min(.24,PP.CITY.CEIL-.935-p.z);
          for(const bias of [-1.205,1.09,-.689,1.431,-1.77,1.886,.47,2.26,-.23]){
            const a=p.yaw+bias,u=p.u+Math.cos(a)*dist,v=p.v+Math.sin(a)*dist,z=p.z-.75+dz;
            if(!free(u,v,z))continue;
            let ok=true;
            for(let j=0;j<24;j++){
              const s=j/24;
              if(V.solid(u+(p.u-u)*s,v+(p.v-v)*s,z+.75-dz*s)){ok=false;break;}
            }
            if(!ok)continue;
            return {u,v,z,yaw:a+Math.PI,pitch:-Math.atan2(dz*.408,dist),t,id:p.id,target:[p.u,p.v,p.z],len:p.len};
          }
        }
      }
      return null;
    };
    window.aquaFrame=(id)=>{
      const shot=id==='dive'?{u:25,v:5,z:-10,yaw:1.16,pitch:-.41,t:3.18}:at(id);
      if(!shot)return null;
      const {u,v,z,yaw,pitch,t}=shot;time=t;
      Object.assign(f.q,{u,v,z,lv:1});
      Object.assign(f,{yaw,pitch,swim:true,under:true,atPond:true,fade:0,air:false,camD:0,vz:0,auto:null});
      render();render();
      const l=I.rect(),thumb=document.createElement('canvas');
      thumb.width=l.vw;thumb.height=l.vh;
      thumb.getContext('2d').drawImage(canvas,-l.vx0,-l.vy0);
      const poses=F.aquaState().poses;
      const count=poses.length,near=poses.filter(p=>p.pose.lod===1).length;
      const n=poses.reduce((s,p)=>s+PP.AQUA.tpl(p.id,p.pose.lod).n,0);
      const selected=poses.find(p=>p.id===shot.id&&Math.hypot(p.u-shot.target[0],p.v-shot.target[1],p.z-shot.target[2])<.001);
      const found=!shot.id||!!selected;
      let contact;
      if(selected&&selected.category==='bottom'){
        const p=selected,m=new PP.g3.Mesh(),t=PP.AQUA.tpl(p.id,p.pose.lod);
        PP.AQUA.put(m,p.id,p.u,p.v,p.z,p.yaw,p.len,p.pose);
        let lowest=Infinity,base=null,feet=null,inside=0;
        for(const j of t.src){
          const x=m.p[j],y=m.p[j+1],z=m.p[j+2],leg=Math.abs(t.joints?.[j/3])===1;
          lowest=Math.min(lowest,z);
          if(V.solid(x,y,z)||z<PP.CITY.groundZ(x,y)-.0001)inside++;
          for(let step=0;step<=80;step++){
            const gap=step*.005;
            if(gap>=(base??1)&&(!leg||gap>=(feet??1)))break;
            if(!V.solid(x,y,z-gap)&&z-gap>PP.CITY.groundZ(x,y))continue;
            base=Math.min(base??1,gap);
            if(leg)feet=Math.min(feet??1,gap);
            break;
          }
        }
        contact={lowest,base,feet,inside};
      }
      return {shot,count,near,n,found,contact,bodyHit:D.bodyHits(u,v,z),png:thumb.toDataURL().split(',')[1]};
    };
    const positions=[];
    for(let i=0;i<30;i++){
      f.keys.add('f');D.tick(1/60);f.keys.clear();
      if(i%5===0)positions.push([f.q.u,f.q.v,f.q.z]);
      if(D.bodyHits(f.q.u,f.q.v,f.q.z))throw Error('池口游动穿模');
    }
    return positions;
  });
  const shots={};
  for(const id of ['dive','koi','goldfish','crucian','school','medaka','minnow','bitterling','crab','mussel','turtle','shrimp','loach','snail']){
    const item=await page.evaluate(id=>window.aquaFrame(id),id);
    if(item){save('live-'+id,item.png);delete item.png;}
    shots[id]=item;console.log('PLAYTEST '+id,!!item,item?.found,item?.bodyHit);
  }
  const report={driver,plates,cards,state,shots,poseComparison};
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
  for(const [id,shot] of Object.entries(shots)){
    // 鱼类受食物和水体容量影响，固定栖点和入口必须有图。
    if(!shot){
      if(['dive','crab','mussel','school','snail','turtle'].includes(id))throw Error('未找到水下机位 '+id);
      continue;
    }
    if(!shot.found||shot.bodyHit||shot.contact?.inside)throw Error('水下机位或目标异常 '+id);
  }
  if(poseComparison.some(p=>p.n>45))throw Error('实例化与实际泳姿偏移');
  return report;
}
if(require.main===module)runPlaytest(studio,{
  viewport:{width:1000,height:650},nativeGPU:process.env.DESKTOPIA_GPU==='1',
  async setup(page){
    page.setDefaultTimeout(120000);
    await page.addInitScript(()=>{
      window.requestAnimationFrame=()=>0;
      let seed=29417;
      Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    });
  }
}).catch(e=>{console.error(e);process.exitCode=1;});
