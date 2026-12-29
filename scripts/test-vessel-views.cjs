// node scripts/test-vessel-views.cjs 输出目录 cat-water-54,hamster-pour-55,rabbit-art-71,monkey-bloom-55
// 用正式角色、器具、皮肤和全材质检查同一帧。这里固定演出相位，完整按键过程见 test-hearth-play。
// 饮水动作的时间按百分之一秒，其余咖啡动作按总长百分比。侧面和背面为检查穿模的独立机位。
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const [out,spec='cat-water-54,rabbit-pour-58,monkey-art-71,chick-bloom-75,albatross-sip-68',cams='eyes,front,left,right,back']=process.argv.slice(2);
assert(out,'需要输出目录');fs.mkdirSync(out,{recursive:true});
// walk-25、walk-75 和 walkCup-25 走一轮四分之一、四分之三步以及端杯。sleeveL、sleeveR 看左右肘弯。
// --coat 使用正式主角合批并输出同帧的无纹理对照。--paw-bench=12 同时测离屏同步绘制，不代表整岛帧率。
const w=864,h=608;
const benchPaw=Number(process.argv.find(x=>x.startsWith('--paw-bench='))?.slice(12)||0);
assert(benchPaw>=0&&benchPaw<=96);
const coat=process.argv.includes('--coat')||benchPaw>0;
// 可选实机对照仅加载仓库里固定内容的旧皮肤，不读外部脚本或覆盖工作区。
// 同一帧的骨骼、食物、光照和镜头供两种皮肤使用。无本地旧对象时请先省略此项。
const priorPaws=process.argv.includes('--prior-paws');
const older='7ee405145d034ec666bcbbe0c069bda7c2d9e617';
async function review(page){
  if(priorPaws){
    assert(benchPaw>0,'--prior-paws 需要 --paw-bench=次数');
    const old=require('node:child_process').execFileSync('git',['cat-file','blob',older],{cwd:__dirname,encoding:'utf8'});
    const key='P.FOLK_BODY={heroPose:R.heroPose,';
    assert.equal(old.split(key).length,2);
    await page.evaluate(old.replace(key,'window.priorPawBody={heroPose:R.heroPose,'));
  }
  const device=await page.evaluate(async({w,h,coat,benchPaw})=>{
    const P=window.PP,G=P.g3,A=P.PROTAGONIST,K=2.83/1.155;
    if(!G.init()||!await G.fullWorld())throw Error('未启用完整材质');
    const gl=G.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    let a,p,t,bench,teaHand,walkingView;
    window.caseCup=spec=>{
      const [id,verb,clock,recipe]=spec.split('-'),u=Number(clock)/100;
      const coat=P.SPECIES[id].coats[0];
      p={d:{species:id,coat,id:'birch'},pal:P.SPR.PAL[id][coat],anim:'idle',t:.2323};
      t=4+u;
      const fp={p,q:{u:19,v:18,z:0,lv:1},yaw:0,pitch:-.353,keys:new Set()};
      const ps={t,dt:1/48,ph:0,dur:0,el:0,kind:'hand',action:'hand',tap:1,walking:false,moving:false,walk:0};
      const machine=['espresso','steam','tamp'].includes(verb),bar=['raise','lower','loose'].includes(verb);
      const C=P.COFFEE3D,F=P.FORT;
      bench=machine||bar?C.station({do:'coffee',it:F.CAFE}):null;teaHand=false;
      const strolling=verb==='walk'||verb==='walkCup';
      if(strolling){
        // 经真实位移推进步幅。观察脚下时手进入眼角，向前平视时不把身侧双手强拽到镜头里。
        fp.pitch=recipe==='level'?-.158:-1.218;
        Object.assign(ps,{walking:true,moving:true,walk:1});
        if(verb==='walkCup')fp.cup={drink:'latte',sips:3,art:'leaf',roast:'medium',grind:'fine'};
        const stride=P.FOLK_RIG.measure(p).scale*3.632/K*u;
        for(let i=0;i<4;i++){
          fp.q.u=19-(1-i/4)*stride;
          A.make(fp,{...ps,t:t-(1-i/4)*.516},null,{swimEye:.75});
        }
        fp.q.u=19;
      }else if(['watering','flowerCan','dewCan'].includes(verb)){
        const dew=verb==='dewCan',pot=verb==='flowerCan',dur=dew?1.661:pot?1.864:1.44;
        if(dew){
          const s=P.TRAVEL_KIT.dewStand(p,'bedside');
          fp.q={u:s.u,v:s.v,z:-18,lv:0};fp.yaw=s.yaw;fp.pitch=s.pitch;
          fp.work={k:'dew',key:'bedside',verb:'water',tool:'water',target:P.DEW_HOUSE.targets.bedside};
        }else if(pot){
          const [x,y]=F.GPOTS[0],z=F.Z[1];
          fp.q={u:x-1.832,v:y,z,lv:1};
          fp.work={k:'flower',i:0,seed:'carrot',verb:'water',site:{u:x,v:y},origin:[x-1.832,y,z],target:[x,y,z+1.873],id:null};
        }
        Object.assign(ps,{action:'water',kind:'water',dur,el:u*dur});
      }else if(bar){
        const pr=F.FIX.find(q=>q.id===114),[u0,v0]=pr.at,st=bench,rest=C.teaRest;
        const [x,y]=C.point(st,rest.x,rest.y,rest.floor);
        fp.q={u:u0,v:v0,z:st.z,lv:st.lv};fp.yaw=Math.atan2(y-v0,x-u0);
        const state=verb==='raise'?'scatter':verb==='lower'?'drink':'cup';
        const time=u,t=state==='scatter'?1+time:state==='cup'?time:4+time;
        fp.hearth={kind:'drink',state,time,t,owner:p.d.id,yaw:fp.yaw,pitch:fp.pitch,pr,key:'114',leaf:true,tea:true,hot:true,
          age:3,contact:state==='scatter',pouredAt:state==='drink'?4:undefined,
          liquid:state==='drink'?3:0,amount:state==='drink'?3:0};
        teaHand=P.HEARTH.teaLift(fp.hearth)>0;
      }else if(['plate','bite','seal'].includes(verb)){
        const pickled=verb==='seal';
        fp.hearth={kind:pickled?'taste':'dine',dish:pickled?'pickle':'d_'+recipe.replace(/Half$/,''),meal:true,half:!!recipe?.endsWith('Half'),pickled,
          state:verb,t:u+2,time:u,yaw:fp.yaw,pitch:fp.pitch,contact:u>=.891,jar:pickled?'pack':null};
        ps.t=u+2;
      }else if(['water','pour','tea','teaPour'].includes(verb)){
        const tea=verb==='tea'||verb==='teaPour',pour=verb==='pour'||verb==='teaPour',last=u>=.68;
        const amount=Number(recipe||3)-Number(!pour&&last);
        fp.hearth={kind:'drink',state:pour?'pour':'sip',time:u,t:pour?.75+u:2.75+u,
          owner:p.d.id,yaw:fp.yaw,pitch:fp.pitch,seat:false,page:0,opened:false,bed:false,
          liquid:pour?Math.min(3,u*1.75):amount,amount,oldEnergy:4,oldWater:18,key:tea?'114':'142',
          pr:{id:tea?114:142,do:'drink',at:[19,18,3]},leaf:tea,tea,hot:tea,age:4,
          contact:!pour&&last,need:.08,dry:false,pouredAt:pour?undefined:2.708};
      }else{
        const drink=recipe||(verb==='bloom'||verb==='filter'?'filter':'latte');
        const coffee={drink,sips:3,ice:drink==='icedLatte',art:'leaf',roast:'medium',grind:'fine'};
        if(verb==='carry')fp.cup=coffee;
        else{
          const v=verb==='filter'?'pour':verb;
          fp.work={tool:'use',k:'coffee',cafeJob:{verb:v},verb:v,coffee};
          const dur=({espresso:3.1,tamp:1.7,steam:2.3})[v]??2;
          if(machine){
            const [a,b,z]=C.standing(bench),[x,y]=C.point(bench,-.54);
            fp.q={u:a,v:b,z,lv:bench.lv};fp.yaw=Math.atan2(y-b,x-a);
            fp.pitch=Math.atan2(-2.35,K*Math.hypot(x-a,y-b));coffee.station=bench;fp.work.st=bench;
          }
          Object.assign(ps,{action:v,kind:'use',dur,el:u*dur});
        }
      }
      a=A.make(fp,ps,null,{swimEye:.75});
      walkingView=strolling?{yaw:fp.yaw,pitch:fp.pitch}:null;
      if(strolling&&a?.frame?.anim!=='walk')throw Error('没有按步幅摆臂 '+spec);
      if(!a?.humanoid||a.who!==id||(!a.objects.length&&verb!=='walk'))throw Error('未生成手持物 '+spec);
      const mist=a.objects.filter(o=>o.key?.startsWith('mist/'));
      if(mist.length&&recipe?.startsWith('iced'))throw Error('冷杯产热汽 '+spec);
      for(const {shape:g} of mist){
        if(g.W?.length!==g.M.length||!g.M.every(x=>x===5)||!g.W.every(x=>x<=-997&&x>=-998)||
          !g.W.some(x=>x< -997.48)||!g.W.some(x=>x===-997))throw Error('蒸汽的顶点浓度丢失 '+spec);
      }
      return {eye:a.eyeWorld,mouth:a.mouthWorld,contact:a.contact,items:a.objects.length,action:a.intent.action,clouds:mist.length};
    };
    window.showCup=label=>{
      // 追加 Moon 以相同动作、机位和铜挂灯检验夜间色分离，旧日景命令保持不变。
      const moon=label.endsWith('Moon'),cam=moon?label.slice(0,-4):label;
      const night=moon&&P.HORIZON.siteLight({date:new Date(2026,6,6,21),time:{phase:'night',hour:21},season:'summer'},null,'summer',{});
      // 只调试投影与自阴影。三种同位眼睛机位复用同一帧的模型、日照强度和操作进度。
      const first=['eyes','eyesShadowOff','eyesStatic','eyesCrossSun','eyesNear'].includes(cam),m=new G.Mesh();
      const shadow=cam!=='eyesShadowOff',sun=cam==='eyesCrossSun'?[.315,.45,.834]:[.45,-.315,.834],radius=cam==='eyesNear'?7:34;
      if(bench){
        const fixture=new P.FURN.TM(m,0,0,0,0,bench.scale);
        P.COFFEE3D.build(fixture,{teaPK:114});
        if(!teaHand)P.COFFEE3D.build(fixture,{teaPK:114,kettleOnly:true});
        const c=Math.cos(bench.angle),s=Math.sin(bench.angle);
        for(let j=0;j<m.p.length;j+=3){
          const [x,y]=[m.p[j],m.p[j+1]],[a,b]=[m.n[j],m.n[j+1]];
          m.p[j]=bench.u+c*x-s*y;m.p[j+1]=bench.v+s*x+c*y;m.p[j+2]+=bench.z;
          m.n[j]=a*c-b*s;m.n[j+1]=a*s+b*c;
        }
      }
      if(coat)m.capturePet=G.actorBatch().begin();
      if(!A.draw(m,p,a,first))throw Error('角色提交失败');
      // 不透明角色、器具可以合批。薄雾必须留到有透明材质的绘制阶段，浓度和顺序不可改变。
      let vapor=0;
      for(const item of a.objects)if(item.key?.startsWith('mist/'))vapor+=item.shape.I.length;
      let sent=0;
      for(let i=0;i<m.w.length;i++)if(m.m[i]===5&&m.w[i]<=-997&&m.w[i]>=-998)sent++;
      if(sent!==vapor)throw Error('透明雾片未实际投递 '+sent+' / '+vapor);
      const aim=cam==='jug'||cam==='lip'?a.objects.find(o=>o.key==='pitcher'):a.objects[0];
      const forearm=cam==='sleeveL'?0:cam==='sleeveR'?1:null;
      const point=j=>a.frame.elbows[j].map((x,i)=>.644*x+.356*a.frame.wrists[j][i]);
      const focus=P.EQUIPMENT.world(a.frame,forearm===null?(aim?.at||point(0)):point(forearm)),s=a.frame.rig.style.scale;
      let xyz=({front:[3.55,.31,.17],left:[.67,-3.38,.61],right:[.83,3.38,.61],back:[-1.96,1.91,1.49],
        low:[1.65,-1.53,-1.58],under:[1.68,1.86,-1.56],top:[1.02,.59,2.6]})[cam];
      if(forearm!==null)xyz=[1.817,forearm?3.943:-3.943,.092];
      if(cam==='jug'||cam==='lip'){
        // 沿奶缸敞口和世界上方检查奶面与 V 槽的连续性，不能仅从侧面推断内部水量。
        const r=aim.transform.r,K=aim.transform.k*aim.scale/s,top=cam==='lip';
        const u=(top?1.11:2.106)*r[5],v=(top?1.11:2.106)*r[3],c=Math.cos(a.frame.yaw),sn=Math.sin(a.frame.yaw);
        xyz=[K*(u*c-v*sn),K*(u*sn+v*c),K*((top?1.11:2.106)*r[4]+(top?1.66:.254))];
      }
      if(cam==='barLeft'||cam==='barRight'||cam==='barBack'){
        const by=cam==='barLeft'?-1:1;
        const v=cam==='barBack'?[-4.832,4.516,4.82]:[-.367,6.473*by,2.625];
        const c=Math.cos(a.frame.yaw),s=Math.sin(a.frame.yaw);
        const at=1/a.frame.rig.style.scale;
        xyz=[at*(c*v[0]-s*v[1]),at*(s*v[0]+c*v[1]),at*v[2]];
      }
      if(xyz&&a.intent.action==='water'){
        const c=Math.cos(a.frame.yaw),v=Math.sin(a.frame.yaw),[r,s,t]=xyz;
        xyz=[1.29*(c*r-v*s),1.29*(c*s+v*r),1.29*t];
      }
      const eye=first?a.eyeWorld:focus.map((v,i)=>v+xyz[i]*s/(i===2?1:K));
      const yaw=Math.atan2(focus[1]-eye[1],focus[0]-eye[0]);
      const pitch=Math.atan2(focus[2]-eye[2],K*Math.hypot(focus[0]-eye[0],focus[1]-eye[1]));
      const fp={eye,third:0,fov:first?78*Math.PI/180:1.04,yaw:first?a.gaze?.yaw??walkingView?.yaw??yaw:yaw,pitch:first?a.gaze?.pitch??walkingView?.pitch??pitch:pitch};
      if(![...eye,...focus,fp.yaw,fp.pitch].every(Number.isFinite))throw Error('杯盏抽片缺失真实眼位或角度 '+JSON.stringify(fp));
      const buffer=G.upload(m);
      const render=(model=buffer)=>G.draw([model],{fp,w,h,k:1,ox:0,oy:0,time:t,msaa:true,immersed:false,vox:false,
        fullMesh:false,day:.82,preDepth:false,bulbs:[],center:focus,radius,shadow,motionShadows:cam!=='eyesStatic',contactShadows:false,lake:[0,0,0,-1600],
        lit:.64,sun,sunCol:[.744,.711,.637],sky:[.316,.374,.396],gnd:[.22,.191,.159],
        ...(night&&{day:night.solar.day,lit:night.lit,sun:night.dir,sunCol:night.sun,sky:night.sky,gnd:night.gnd,
          bulbs:[[focus[0]-.64,focus[1]+1.42,focus[2]+4.13,.87]]})});
      const snap=()=>render().toDataURL('image/jpeg',.975).split(',')[1];
      let pigment=null,plain=null;
      const image=snap();
      if(coat){
        // 与 stageHero 同样走角色批次。对照时只把主角手部的专用属性换成默认值，光向、骨架和材质不变。
        const slots=buffer.actors.filter(s=>s.shape?.linen?.some((x,i)=>i%3===2&&x>35));
        if(slots.length!==1)throw Error('手部材质没有按唯一的角色模板上传 '+slots.length);
        const S=slots[0],original=S.shape.linen,bare=original.slice(),model=a.frame.mesh.t;
        let count=0;
        for(let i=2;i<bare.length;i+=3){
          const k=(i-2)/3,part=model.slots[model.muscle[k]];
          const hand=/^(paw|finger|thumb)[LR]/.test(part);
          const tag=bare[i]>35.1&&bare[i]<54.9;
          if(hand!==tag||tag&&S.shape.mat[k]!==0)throw Error('专属纹理误标 '+part+': '+bare[i]);
          if(tag){count++;bare[i]=1;}
        }
        const use=x=>{gl.bindBuffer(gl.ARRAY_BUFFER,S.bufs[6]);gl.bufferSubData(gl.ARRAY_BUFFER,0,x);gl.bindBuffer(gl.ARRAY_BUFFER,null);};
        use(bare);plain=snap();use(original);
        pigment={count,same:image===plain};
        if(benchPaw){
          // 与原画逐对交错，强制读回 1 像素等待上一帧；不含截图编码、读图、模型生成和 GPU 属性改写时间。
          const prior=window.priorPawBody;
          const groups=[prior,P.FOLK_BODY];
          let control;
          if(prior){
            if(bench)throw Error('对照需两边复用同套独立角色，请勿附带工作台');
            const ref={...a,frame:{...a.frame,mesh:null}};
            const form=new G.Mesh();form.capturePet=G.actorBatch().begin();
            try{
              P.FOLK_BODY=prior;
              if(!A.draw(form,p,ref,first))throw Error('旧主角提交失败');
              control=G.upload(form);
            }finally{P.FOLK_BODY=groups[1];}
            const cmp=ref.frame.mesh,now=a.frame.mesh;
            const nonHand=m=>{
              const map={};
              for(let i=0;i<m.t.muscle.length;i++){
                const slot=m.t.slots[m.t.muscle[i]];
                if(/^(paw|finger|thumb)[LR]/.test(slot))continue;
                (map[slot]||=[]).push(m.P[i*3],m.P[i*3+1],m.P[i*3+2]);
              }
              return map;
            };
            const before=nonHand(cmp),after=nonHand(now);
            const outside=[...new Set([...Object.keys(before),...Object.keys(after)])].filter(k=>{
              const x=before[k],y=after[k];
              return !x||!y||x.length!==y.length||x.some((n,i)=>Math.abs(n-y[i])>1e-6);
            });
            pigment.older={outside,vertices:[cmp.t.P.length/3,now.t.P.length/3],faces:[cmp.t.M.length,now.t.M.length]};
            plain=render(control).toDataURL('image/jpeg',.975).split(',')[1];
            pigment.same=image===plain;
          }
          const read=new Uint8Array(4),ms=[[],[]],cpu=[[],[]];
          const percentile=a=>{const sorted=a.slice().sort((x,y)=>x-y);return {p50:sorted[Math.floor(sorted.length*.5)],p95:sorted[Math.floor((sorted.length-1)*.95)],samples:a};};
          if(prior){
            // 用一模一样的骨骼，交错重算皮肤。重算后不上传，避免把驱动等候计入 CPU。
            for(let j=-32;j<benchPaw*2;j++)for(const i of j%2?[1,0]:[0,1]){
              const f={...a.frame,mesh:null};
              const start=performance.now(),pose=groups[i].clothPose(f),elapsed=performance.now()-start;
              if(j>=0)cpu[i].push(elapsed);
              if(!Number.isFinite(pose.P[134]))throw Error('旧皮肤无法复算');
            }
            pigment.skin={off:percentile(cpu[0]),on:percentile(cpu[1])};
          }
          const flush=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,read);
          for(let i=prior?-7:-3;i<benchPaw;i++)for(const x of i%2?[1,0]:[0,1]){
            if(!prior)use(x?original:bare);
            flush();
            const start=performance.now();render(x||!prior?buffer:control);flush();const elapsed=performance.now()-start;
            if(i>=0)ms[x].push(elapsed);
          }
          pigment.time={off:percentile(ms[0]),on:percentile(ms[1])};
          if(control)G.release(control);
          use(original);
        }
      }
      G.release(buffer);
      return {cam:label,fp,focus,image,plain,pigment,sun:night?.dir||sun,radius,shadow,footCount:m.feet?.length||0,vapor,error:gl.getError(),lost:gl.isContextLost()};
    };
    return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
  },{w,h,coat,benchPaw});
  const shots=[];
  for(const name of spec.split(',')){
    assert(/^[a-zA-Z0-9-]+$/.test(name));
    const row=await page.evaluate(k=>caseCup(k),name);
    for(const cam of cams.split(',')){
      const {image,plain,...details}=await page.evaluate(c=>showCup(c),cam);
      assert.equal(details.error,0);assert(!details.lost);
      fs.writeFileSync(path.join(out,name+'-'+cam+'.jpg'),Buffer.from(image,'base64'));
      if(plain)fs.writeFileSync(path.join(out,name+'-'+cam+(priorPaws?'-prior.jpg':'-plain.jpg')),Buffer.from(plain,'base64'));
      shots.push({name,...row,...details});
    }
    fs.writeFileSync(path.join(out,'views.json'),JSON.stringify({device,w,h,prior:priorPaws?older:undefined,shots},null,2)+'\n');
  }
  return {device,count:shots.length};
}
runPlaytest(review,{nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width:w,height:h},setup:page=>{
  page.setDefaultTimeout(120000);
  return page.addInitScript(()=>window.requestAnimationFrame=()=>0);
}}).catch(e=>{console.error(e);process.exitCode=1;});
