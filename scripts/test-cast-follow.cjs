// node scripts/test-cast-follow.cjs OUT [antarctic|home|lake] [--all] [--motion] [--handoff] [--survey] [--species=cat,camel] [--report]
// 从实面、实水位和正式第三人称相机核查钓鱼。只在独立 VM 暂存试竿，不读档、不发奖励。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [dir,place='antarctic']=process.argv.slice(2).filter(a=>!a.startsWith('--'));
const arg=k=>process.argv.find(a=>a.startsWith('--'+k+'='))?.split('=')[1];
const all=process.argv.includes('--all'),handoff=process.argv.includes('--handoff'),motion=handoff||process.argv.includes('--motion');
assert(dir&&['antarctic','home','lake'].includes(place));
fs.mkdirSync(dir,{recursive:true});
const id=place==='home'?null:place,K=2.83/1.155,body=require('./shared-pose-fixture.cjs')();
const {P,context,load}=require('./isolated-castle.cjs')();let now=0;context.performance={now:()=>now};
require('./load-landscapes.cjs')(context);
for(const n of ['coffee3d','basinSurvey','fisheries','fishdex','aqua3d','angling','airways','mooring','homeGrid','homePets'])load('js/'+n);
load('art/walkableRooms');
Object.assign(P,{PROTAGONIST:body.A,SPECIES:body.P.SPECIES,EQUIPMENT:body.P.EQUIPMENT});
load('js/island',src=>src.replace('  function voxels() {','  function voxels() { if(vox)return vox;')
  .replace('  PP.isle = {',`  PP.castQA={
    start(id,m){S().dest=id;L={vw:880,vh:540};const b=voxStart(m,id);fillVox(b,null);vox=b.V;navC=null;navB=null;
      fp={q:{lv:1},keys:new Set(),p:null};return nav();},
    bind(body){fp=body;},cam(t){fp.last=t;fp._cam=null;return fpCam();},navH,navFree,blocked,clearCast,openWater,
    bodyHits,columnSolid,eyeAbove,withdrawRod,settings:S()
  }; PP.isle = {`));
const T=P.castQA,S=T.settings,D=P.DEST,F=P.FORT,season=arg('season')||'summer';
const out={place,season,poses:0,before:0,after:0,bodyRays:0,travel:0,wobble:0,rotation:0,maxTilt:0,nearest:1,
  tackle:{poses:0,tipHidden:0,poleHidden:0,threadHidden:0,poleShort:0,blocked:[],least:1},errorCount:0,peeks:[],sites:[],bad:[],arcs:{},band:0,signal:0};
const opts={season,snow:season==='winter',furn:[],finishes:{},deco:[]};
T.start(id,id?D.build(id,opts):F.build(opts));
const b=id?D.B[id]:{wl:F.LAKE.z},ice=!!b.ice,z=b.wl;
const species=all?Object.keys(body.P.SPECIES):(arg('species')||'cat,chick,hippo,camel').split(',');
const angles=(arg('arms')||'4,7,14').split(',').map(Number);
const sites=P.ANGLING.bankList(id).filter(s=>s.aim).map(s=>({name:s.name,stand:s.stand||[s.u,s.v],aim:s.aim,guide:true}));
if(arg('stand')){
  const site=sites.find(s=>s.name===arg('spot'));assert(site,'--stand 需给出 --spot');
  site.stand=arg('stand').split(',').map(Number);
}
if(place==='antarctic'){
  sites.push({name:'临海近投',stand:[22.12,3.15],aim:[24.23155118,3.15010973],pitch:-.9412352},
    {name:'脚边',stand:[22.12,3.15],aim:[23.307,3.15]},{name:'横过冰面',stand:[22.12,3.15],aim:[22.12,11.9]});
}
if(place==='home')sites.push({name:'泉口',stand:[22.6,9.6],aim:[22.6,4.38]});
const {cos,sin,hypot,abs,max,min,atan2}=Math;
const distance=(a,b)=>hypot(a[0]-b[0],a[1]-b[1],(a[2]-b[2])/K);
const miss=(kind,detail)=>{out.errorCount++;if(out.bad.length<24)out.bad.push({kind,...detail});};
function obscured(eye,target,batches){
  out.bodyRays++;
  const x=target[0]-eye[0],y=target[1]-eye[1],z=target[2]-eye[2];
  for(const {p,I} of batches){
    for(let j=0;j<I.length;j+=3){
      const i=3*I[j],a=3*I[j+1],b=3*I[j+2],u=p[i],v=p[i+1],w=p[i+2];
      const ax=p[a]-u,ay=p[a+1]-v,az=p[a+2]-w,bx=p[b]-u,by=p[b+1]-v,bz=p[b+2]-w;
      const hx=y*bz-z*by,hy=z*bx-x*bz,hz=x*by-y*bx,det=ax*hx+ay*hy+az*hz;
      if(abs(det)<1e-12)continue;
      const dx=eye[0]-u,dy=eye[1]-v,dz=eye[2]-w;
      const s=(dx*hx+dy*hy+dz*hz)/det;
      if(s<0||s>1)continue;
      const tx=dy*az-dz*ay,ty=dz*ax-dx*az,tz=dx*ay-dy*ax,r=(x*tx+y*ty+z*tz)/det;
      if(r<0||r+s>1)continue;
      const t=(bx*tx+by*ty+bz*tz)/det;
      if(t>0&&t<1)return true;
    }
  }
  return false;
}
function world(eye,tip){
  const n=Math.ceil(distance(eye,tip)/.075);
  for(let i=1;i<n;i++){
    const f=i/n,x=eye[0]+(tip[0]-eye[0])*f,y=eye[1]+(tip[1]-eye[1])*f,z=eye[2]+(tip[2]-eye[2])*f;
    if(T.columnSolid(x,y,z-.01,z+.01))return [x,y,z];
  }
}
// 读正式竿体的十边截面，含尾部封口的 11 个点。用实际导环终点校验段号，不拿手心和竿尖连直线替代弯竿。
function poleOf(a,r){
  const pieces=[],m=new body.M.Mesh();
  m.capturePet=(s,p)=>{pieces.push(p.slice(0,s.P.length));return true;};
  body.P.EQUIPMENT.draw(m,{frame:a.frame,objects:a.objects,lines:[]});
  const p=pieces[0];assert(p&&r.tip&&a.bob);
  const pole=[];
  for(let i=4;i<=9;i++){
    const point=[0,0,0];
    for(let j=0;j<10;j++)for(let k=0;k<3;k++)point[k]+=p[3*(i*10+11+j)+k]/10;
    pole.push(point);
  }
  const gap=distance(pole.at(-1),r.tip);
  assert(gap<.049&&gap>.005,'竿尖和顶导环不一致 '+gap);
  const thread=[],slack=min(1.72,.047*K*distance(r.tip,a.bob));
  for(let i=0;i<6;i++){
    const t=(i+1)/7;
    const point=r.tip.map((v,k)=>v+(a.bob[k]-v)*t);
    point[2]-=4*slack*t*(1-t);
    thread.push(point);
  }
  return {pole,thread};
}
function tackle(cam,key,shape,batches){
  const visible=t=>max(...project(cam,t).map(abs))<.99&&!obscured(cam.eye,t,batches)&&!world(cam.eye,t);
  const pole=shape.pole.map(visible),thread=shape.thread.map(visible),n=pole.filter(Boolean).length;
  const tip=pole.at(-1),line=thread.filter(Boolean).length,w=out.tackle;
  w.poses++;if(!tip)w.tipHidden++;if(!n)w.poleHidden++;if(!line)w.threadHidden++;
  if(n<3)w.poleShort++;
  w.least=min(w.least,n/6);
  const mask=a=>a.map(Number).join('');
  if((!tip||n<3||line<3)&&w.blocked.length<16)w.blocked.push({key,pole:mask(pole),line:mask(thread)});
  return [mask(pole),mask(thread)];
}
function project(cam,pt){
  const {eye,yaw,pitch,fov}=cam,dx=pt[0]-eye[0],dy=pt[1]-eye[1],dz=(pt[2]-eye[2])/K;
  const u=dx*cos(yaw)+dy*sin(yaw),x=dy*cos(yaw)-dx*sin(yaw),z=dz*cos(pitch)-u*sin(pitch);
  const d=(u*cos(pitch)+dz*sin(pitch))*Math.tan(fov*.5);
  return d>0?[x*540/(d*880),-z/d]:[99,99];
}
// 只用来找旧钓石的一小片可用肩位。量普通行走，禁用抛投的取景臂，避免装饰挡住转身。
if(process.argv.includes('--survey')){
  const spot=sites.find(s=>arg('spot')?s.name===arg('spot'):s.name==='西湾钓石');assert(spot);
  const [sx,sy]=arg('origin')?arg('origin').split(',').map(Number):spot.stand,[x,y]=spot.aim;
  const rows=[];
  for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
    if(i*i+j*j>10)continue;
    const u=sx+.5*i,v=sy+.5*j,q={u,v,z:T.navH(1,u,v),lv:1};
    if(!Number.isFinite(q.z)||!T.navFree(1,u,v)||T.blocked(u,v,q.z,7.8))continue;
    const yaw=atan2(y-v,x-u),d=hypot(x-u,y-v);
    const row={u,v,z:q.z,d,span:hypot(u-sx,v-sy),noCast:0,clips:0,short:16,n:0,worst:0,rate:0};
    for(const sp of species){
      const p=body.pet(sp);T.bind({p,q});
      const pitch=-atan2(q.z+T.eyeAbove()-z,d*K);
      if(!T.openWater(place,x,y,z,ice,ice?.49:.32)||!T.clearCast(x,y,z,ice)){
        row.noCast++;continue;
      }
      const {fp,a}=body.step(sp,'idle',1,.6,{p,q,yaw,pitch},{id});
      T.bind(fp);a.lookInput=pitch;fp._hero=a;
      for(const arm of angles){
        Object.assign(S,{fpDist:arm,reduceMotion:false,worldHigh:false,fpFov:78});
        Object.assign(fp,{camD:arm,boom:0,wallView:null,_floatView:null,shoulder:undefined,orbit:null});
        let last=null;
        for(let h=-5;h<=5;h++){
          fp.yaw=a.lookYaw=yaw+h*.023;
          const c=T.cam(now+=1000/60);row.n++;
          if(!c.third||T.bodyHits(c.eye[0],c.eye[1],c.eye[2]-.113,.236))row.clips++;
          if(last)row.worst=max(row.worst,distance(last,c.eye));
          row.short=min(row.short,c.third);last=c.eye;
        }
      }
    }
    row.rate=row.noCast*100+row.clips*10+row.worst+.19*row.span-.227*row.short;
    rows.push(row);
  }
  rows.sort((a,b)=>a.rate-b.rate);
  fs.writeFileSync(path.join(dir,'survey.json'),JSON.stringify(rows,null,2)+'\n');
  console.log('候选',rows.length,rows.find(w=>w.span===0),rows.slice(0,3));
  process.exit(0);
}
for(const site of sites){
  if(arg('spot')&&!arg('spot').includes(site.name))continue;
  const [u,v]=site.stand,[x,y]=site.aim,q={u,v,z:T.navH(1,u,v),lv:1};
  if(!Number.isFinite(q.z)||!T.navFree(1,u,v)){
    miss('落脚点无效',{site,q});continue;
  }
  const d=hypot(x-u,y-v),yaw=atan2(y-v,x-u),tip=[x,y,z+.226];
  const data={name:site.name,stand:q,aim:tip,d,count:0,before:0,after:0,walls:0,near:1};out.sites.push(data);
  for(const sp of species){
    const p=body.pet(sp);T.bind({p,q});const eye=T.eyeAbove();
    if(!T.openWater(place,x,y,z,ice,ice?.49:.32)||!T.clearCast(x,y,z,ice)){
      miss('落漂不合法',{sp,site,q});continue;
    }
    const pitch=site.pitch??-atan2(q.z+eye-z,d*K),fish={u:x,v:y,z,scene:place,ph:'nibble',t0:0,ice};
    const {fp,a,r}=body.step(sp,'rod',1,.6,{p,q,yaw,pitch},{id,bob:{...fish,dip:.08},override:{fish}});
    a.lookYaw=yaw;a.lookInput=pitch;fp._hero=a;fp.p.tool={k:'rod',t0:0};T.bind(fp);
    const bank=site.guide?{id,shore:true,u,v,x,y,z,yaw,pitch}:null;
    const batches=[],mesh=new body.M.Mesh();
    mesh.capturePet=(t,p)=>{batches.push({p:p.slice(0,t.P.length),I:t.I});return true;};
    assert(body.P.FOLK_BODY.putHero(mesh,p,a.frame,false)&&batches.length>1);
    const shape=poleOf(a,r);
    for(const d0 of angles){
      const key=[site.name,sp,d0].join('/');
      Object.assign(S,{fpDist:d0,reduceMotion:false,worldHigh:false,fpFov:78});
      a.lookYaw=yaw;a.lookInput=pitch;delete fish.closed;
      Object.assign(fp,{camD:d0,boom:0,wallView:null,_floatView:null,shoulder:undefined,orbit:null,
        fish,keys:new Set(),yaw,pitch,bankAim:bank,watchOrigin:null});
      now+=2000;fish.t0=now;
      // 站稳后再抛竿。步行中的肩位会逐帧调节，拔竿后应回到稳定状态。
      let rest=null,stable=0;
      for(let i=0;i<42&&stable<3;i++){
        const view=T.cam(now+=1000/60);
        if(rest&&distance(rest.eye,view.eye)<1e-7&&abs(view.yaw-rest.yaw)+abs(view.pitch-rest.pitch)<1e-7)stable++;
        else stable=0;
        rest=view;
      }
      fish.t0=now;
      const old=T.cam(now),base=obscured(old.eye,tip,batches);if(base){out.before++;data.before++;}
      fp._floatView={line:fish,u,v,yaw,pitch};
      let cam=old,mode='抛投';
      function frame(delta){
        now+=delta;
        const next=T.cam(now),shift=distance(next.eye,cam.eye);
        const turn=abs(atan2(sin(next.yaw-cam.yaw),cos(next.yaw-cam.yaw)));
        const tilt=abs(next.pitch-cam.pitch);
        out.travel++;out.wobble=max(out.wobble,shift);out.rotation=max(out.rotation,turn);out.maxTilt=max(out.maxTilt,tilt);
        const stats=out.arcs[mode]||={n:0,shift:0,turn:0,tilt:0};
        stats.n++;stats.shift=max(stats.shift,shift);stats.turn=max(stats.turn,turn);stats.tilt=max(stats.tilt,tilt);
        if(!next.third||T.bodyHits(next.eye[0],next.eye[1],next.eye[2]-.113,.236))miss('镜头碰实面',{key,mode,eye:next.eye});
        if(shift>.95||turn>.232||tilt>.25)miss('镜头跳变',{key,mode,shift,turn,tilt,t:now-fish.t0});
        return next;
      }
      if(motion)for(let i=0;i<42;i++)cam=frame(1000/60);
      else cam=T.cam(now+=881);
      // 生成的公开姿态报告为了可读性将坐标取到五位。用未舍入的同一导环实点测对齐。
      const q0=cam.rodCover,guide=body.P.EQUIPMENT.world(a.frame,a.tip);
      if(!q0||q0.line!==fish||q0.strength!==1||distance(q0.tip,guide)>1e-6)miss('叶片与实竿不同步',{key,eye:cam.eye,tip:guide,actual:q0?.tip});
      assert.deepEqual(Array.from(guide,x=>+x.toFixed(5)),Array.from(r.tip),'实际导环与输出姿态不同步');
      const marker=project(cam,tip),margin=1-max(...marker.map(abs)),hidden=obscured(cam.eye,tip,batches),wall=world(cam.eye,tip);
      const look=fp._floatView?.look;
      const arc=look&&[look.turn,look.dip,look.reach];
      const status={key,base,hidden,margin,marker,wall,arc,eye:cam.eye,third:cam.third,tackle:tackle(cam,key,shape,batches)};
      if(hidden){out.after++;data.after++;}
      if(wall)data.walls++;
      if(hidden||margin<.04||wall||!cam.third)miss('不能清楚看漂',status);
      // 等待时的漂尖、最深咬钩后仍然在水上的顶部，另查视线和站姿，不让绕线圈恰巧露出就通过。
      for(const height of [.63,.279]){
        const top=[x,y,z+height];out.signal++;
        const covered=obscured(cam.eye,top,batches),mask=world(cam.eye,top);
        if(covered||mask||max(...project(cam,top).map(abs))>.96){
          out.band++;miss('示标被遮挡',{key,covered,mask,height,arc});
        }
      }
      data.count++;out.poses++;data.near=min(data.near,margin);out.nearest=min(out.nearest,margin);
      if(sp===species[0])out.peeks.push(status);
      if(motion){
        mode='起竿';T.withdrawRod();
        for(let i=0;i<34;i++)cam=frame(1000/60);
        if(fp._floatView||fp._rodCover||cam.rodCover||distance(cam.eye,old.eye)>.09)miss('起竿未归位',{key,orig:old.eye,rest:cam.eye});
      }
      if(handoff){
        const reset=()=>{
          fp.fish=fish;fish.t0=now;delete fish.closed;
          fp._floatView={line:fish,u,v,yaw,pitch};
          Object.assign(fp,{yaw,pitch,bankAim:bank,watchOrigin:null,orbit:null});
          a.lookYaw=yaw;a.lookInput=pitch;
        };
        mode='抛出立收';reset();
        for(let i=0;i<11;i++)cam=frame(1000/60);
        T.withdrawRod();
        for(let i=0;i<34;i++)cam=frame(1000/60);
        if(fp._floatView||fp._rodCover||cam.rodCover||distance(cam.eye,old.eye)>.09)miss('立收未归位',{key});
        // 减少动态时不播肩弧，仍应看见钓漂，第一帧就可收竿。
        S.reduceMotion=true;reset();cam=T.cam(now+=1000/60);
        if(!cam.third||obscured(cam.eye,tip,batches)||world(cam.eye,tip))miss('低动态遮挡',{key});
        T.withdrawRod();cam=T.cam(now+=1000/60);
        if(fp._floatView||fp._rodCover||cam.rodCover||distance(cam.eye,old.eye)>.09)miss('低动态未归位',{key});
        S.reduceMotion=false;
        mode='自己转身';reset();cam=T.cam(now+=731);
        for(let i=0;i<36;i++){
          fp.yaw=a.lookYaw=yaw+.003*(i+1);
          fp.pitch=a.lookInput=pitch+.001*(i+1);
          cam=frame(1000/60);
          if(cam.floatAim||fp.bankAim)miss('转头仍有自动对焦',{key});
        }
        if(fp._floatView)miss('转头未归位',{key});
        mode='拖动环看';reset();
        for(let i=0;i<50;i++)cam=T.cam(now+=1000/60);
        const spin=cam.yaw,angle=cam.pitch;
        for(let i=0;i<36;i++){
          fp.orbit={yaw:spin+.003*(i+1),pitch:angle+.001*(i+1)};
          cam=frame(1000/60);
          if(fp._floatView||cam.floatAim||fp.bankAim)miss('环看仍有自动对焦',{key});
        }
      }
    }
  }
}
out.peak=Math.ceil(process.resourceUsage().maxRSS/1024);
console.log(JSON.stringify({...out,peeks:[],bad:out.bad.slice(0,2)}));
fs.writeFileSync(path.join(dir,'lenses.json'),JSON.stringify(out,null,2)+'\n');
assert(out.poses>0);
if(!process.argv.includes('--report')){
  assert.equal(out.errorCount,0);
  assert.equal(out.tackle.poses,out.poses);
  assert.equal(out.tackle.tipHidden+out.tackle.poleHidden+out.tackle.threadHidden,0,JSON.stringify(out.tackle));
  assert.equal(out.tackle.poleShort,0,'至少应能看到外半支竿 '+JSON.stringify(out.tackle));
}
