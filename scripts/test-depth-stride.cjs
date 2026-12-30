// node --expose-gc scripts/test-depth-stride.cjs OUT wind|grotto|vortex [--release] [--compare] [--door] [--clock]
// 用真实地形、实体、路线和移动模块。仅替换 GPU 资源加载，全部设置均为内存中的虚构样本。
// --release 读取 v0.45.0 的运动模块、时钟上限和鸣风峡布景。其余模块为当前工作树。
// --compare 要求同目录已有 --release 结果，逐处核查新石脚是否仍在旧占地内。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {min,max,abs,cos,sin,hypot,PI,atan2}=Math;
const [out,id,...args]=process.argv.slice(2),tag=args.includes('--release')?'v0.45.0':null;
assert(out&&['wind','grotto','vortex'].includes(id),'选择鸣风峡 wind、星潮窟 grotto 或静旋渊 vortex');
require('node:os').setPriority(10);
const {P,ctx,load,pet}=require('./shared-pose-fixture.cjs')();
const prior=n=>execFileSync('git',['show',tag+':renderer/js/'+n+'.js'],{cwd:__dirname,encoding:'utf8'});
for(const n of ['fort_city','botany','depthEco','depthLand','depthRelief','depthHands','depthCraft',
  'depthGrotto','depthVortex','depthAir','depthLinks','depthCache','depthMap'])load(n);
for(const n of ['depthWind','groundStep','depthWalk'])if(tag)vm.runInContext(prior(n),ctx,{filename:n+'.js'});else load(n);
const G=P.GROUND_STEP,W=P.DEPTH_WALK,L=P.DEPTH_LAND.level(id);
let advance=G.advance;
if(tag){
  assert(prior('island').replace(/\s+/g,'').includes('Math.min(0.05,(now-fp.last)/1000)'));
  advance=(seconds,now,step)=>step(min(.05,seconds),now);
}
const data={id,version:tag||'working',walk:G.walk,run:G.run,rows:[],issues:[]};
{
  const {m}=P.DEPTH_CACHE.assemble(P,L.index);
  data.triangles=m.m.length/3;data.solids=L.solids.length;
  assert(data.triangles>200000&&data.solids>220);
}
global.gc?.();
const fmt=x=>Math.round(x*1e6)/1e6;
const failures=(ok,why,more)=>{if(!ok)data.issues.push({why,more});};
const uv=(q,yaw,d)=>({u:q.u+cos(yaw)*d,v:q.v+sin(yaw)*d});
const distance=(a,b)=>hypot(a.u-b.u,a.v-b.v);
const wet=q=>{const w=L.water(q.u,q.v);return w==null?0:max(0,w-q.z);};
const wind={u:42.87565,v:79.3553,z:-504.67582,yaw:.064};
const deep=id==='vortex'?{u:-25,v:-85,yaw:PI/2}:{u:99.755,v:37.039,yaw:5*PI/6};
function actor(at,speed=1,species='hedgehog'){
  const z=at.z??W.base(L,at.u,at.v);
  assert(z!=null&&!W.hits(L,at.u,at.v,z),'初始点应可落脚 '+JSON.stringify(at));
  const settings={worldPoint:{rev:1,dest:null,depth:{rev:2,id,...at,z,pitch:-.21}},fpSpeed:speed,fpFov:110};
  const f={p:Object.assign(pet(species),{action:'fp'}),q:{u:0,v:0,z:0,lv:0},keys:new Set(),last:1000};
  const w=W.create({get:()=>f,home:()=>true,settings:()=>settings,sync(){},speed:()=>speed,refresh(){},remember(){}});
  w.cache.cells.set(L.index,{L,gpu:true});w.cache.prepare=()=>{};w.restore();
  assert.equal(f.depth.index,L.index);assert(!f.depth.pending&&distance(f.q,at)<1e-6);
  return {f,w,settings};
}
// 检查每个通过碰撞的子步，不用帧末位移冒充求解器的步长。
const contact={substeps:0,maxSpan:0,rise:0,drop:0,blocked:0,contact:0};
function watch(f){
  let a={...f.q};
  f.q=new Proxy(f.q,{set(q,k,b){
    q[k]=b;if(k!=='v')return true;
    const z=W.base(L,q.u,q.v),step=distance(a,q),dz=z-a.z,h=f.crouch?4.27:7.8;
    contact.substeps++;contact.maxSpan=max(contact.maxSpan,step);
    contact.rise=max(contact.rise,dz);contact.drop=max(contact.drop,-dz);
    const wetStep=L.onBank(a.u,a.v)||L.onBank(q.u,q.v);
    const up=tag?max(.293,2.864*step):wetStep?min(.293,step*7):step*2.864;
    const down=tag?max(.672,3.132*step):wetStep?min(.672,step*7):step*3.132;
    if(z==null||W.hits(L,q.u,q.v,z,h)||step>.109||dz>up+1e-6||-dz>down+1e-6){
      ++contact.contact;failures(false,'跨越地表或实体',{a,u:q.u,v:q.v,z,step,dz});
    }
    a={u:q.u,v:q.v,z};return true;
  }});
}
function frame(r,seconds,after,paused=false){
  const {f,w}=r;
  advance(seconds,f.last+seconds*1000,(dt,now)=>{
    const before={...f.q},was=!!f.swim;
    const g=G.start(f,null,dt,paused,false);
    f.last=now;w.step(dt,paused,false);
    const d=distance(f.q,before);
    after?.({g,d,dt,was,visible:!!G.frame(f)});
  });
}
function straight(at,keys,hz,speed,duration=1,mode='manual'){
  const r=actor(at,speed),{f,w}=r,a={...f.q},row={keys:keys.join('+'),hz,speed,mode,m:0,visible:0,run:0,wet:0,stopped:0,skipped:0};
  f.keys=new Set(keys);
  if(mode==='path')f.depth.go={i:0,pts:[uv(at,deep.yaw,5.96)]};
  if(mode==='probe')watch(f);
  for(let i=0;i<Math.round(hz*duration);i++)frame(r,1/hz,({g,d,dt,visible})=>{
    row.m+=dt;row.visible+=+visible;row.wet+=+f.swim;row.run+=+(f.p.anim==='run');row.stopped+=+(d<1e-6);
    if(d>.001&&!visible&&!f.swim)row.skipped++;
    if(f.swim&&(visible||f.p.anim==='run'||g.contact.length))failures(false,'水中误触发陆地步态',row);
    if(W.hits(L,f.q.u,f.q.v,f.q.z))failures(false,'帧末被卡入实体',f.q);
  });
  row.d=fmt(distance(f.q,a));row.m=fmt(row.m);row.stride=fmt(f.stride.distance);
  row.end=[f.q.u,f.q.v,f.q.z].map(fmt);row.yaw=fmt(at.yaw);
  data.rows.push(row);
  return row;
}
const rates=[5,10,12,20,30,60,120];
if(id==='wind'){
  const {u,v}=wind,z=W.base(L,u,v);
  data.start={u,v,z,water:L.water(u,v)??null,edge:L.edge(u,v),headroom:L.roof(u,v)-z,clear:L.clear(u,v)};
  assert(abs(z-wind.z)<1e-4&&!data.start.water);
  for(const speed of [1,2.5])for(const keys of [['f'],['f','run']]){
    const steady=rates.map(hz=>straight(wind,keys,hz,speed));
    const d=steady.map(a=>a.d);
    failures(max(...d)-min(...d)<.015,'直行速度受刷新率影响',d);
    failures(steady.every(a=>a.skipped===0&&a.stopped===0&&a.visible>0&&!a.wet&&
      (keys.length===1?a.run===0:a.run>0)),'走跑与落脚不同步',steady.map(a=>[a.hz,a.d,a.run,a.skipped]));
  }
  // 在同处抬头转向。含真实陡坎、细灯柱、树根和上下坡；反向按键可离开。
  for(const hz of [5,30,120])for(let i=0;i<24;i++){
    const at={...wind,yaw:wind.yaw+i*PI/12};
    const a=straight(at,['f','run'],hz,2.5,1,'probe');
    failures(a.d>3&&!a.skipped,'近处突然停步',a);
    if(a.stopped)contact.blocked++;
  }
  // 按照真实灯柱中心取射线，防止方向格恰好漏过这一条擦边路径。
  const pole=L.solids.find(a=>hypot(a.u-48.8934,a.v-80.9319)<.02);
  assert(pole);data.pole=[];
  for(const hz of [5,20,60,120]){
    const r=actor({...wind,yaw:atan2(pole.v-v,pole.u-u)},2.5),{f}=r;
    watch(f);f.keys=new Set(['f','run']);let closest=Infinity;
    for(let i=0;i<hz;i++)frame(r,1/hz,()=>{closest=min(closest,distance(f.q,pole)-pole.r-.363);});
    const end=distance(f.q,wind);
    failures(closest>=-1e-8&&closest<.16,'未按灯柱实径接触',{hz,closest,end});
    f.keys=new Set(['b']);
    for(let i=0;i<Math.ceil(.5*hz);i++)frame(r,1/hz);
    const back=distance(f.q,wind);
    data.pole.push({hz,closest,end,back});failures(back<end-.5,'不能回退',{hz,closest,end,back});
  }
  if(args.includes('--door')){
    // 同一条山道在两层数据之间交接。第一趟故意不提供对岸，再使之可用。
    const door=L.doors.find(a=>!a.cable),other=P.DEPTH_LAND.level(door.link);
    assert.equal(other.id,'spill');
    global.gc?.();
    P.DEPTH_CACHE.assemble(P,other.index);
    global.gc?.();
    const yaw=atan2(-door.side*door.Y,-door.side*door.X);
    data.gates=[];
    for(const hz of [5,30,120])for(const angle of [-.18,0,.18]){
      const p=uv({u:door.x,v:door.y},yaw,-1.75),r=actor({...p,yaw:yaw+angle},2.5),{f,w}=r;
      f.keys=new Set(['f','run']);
      for(let i=0;i<hz/2;i++)frame(r,1/hz);
      const wait=P.DEPTH_LAND.away(door,f.q.u,f.q.v);
      failures(f.depth.index===L.index&&wait>=0&&wait<.117,'对岸未就绪时越过断面',wait);
      w.cache.cells.set(other.index,{L:other,gpu:true});
      let crossings=0,previous=L.index,oneway=0,wrong=0;
      const check=()=>{
        const a=w.land(),q=f.q;
        if(W.hits(a,q.u,q.v,q.z)||abs(W.base(a,q.u,q.v)-q.z)>1e-5)wrong++;
        if(a.index!==previous){crossings++;previous=a.index;}
      };
      for(let i=0;i<Math.ceil(hz*.18);i++)frame(r,1/hz,check);
      oneway=-P.DEPTH_LAND.away(door,f.q.u,f.q.v);
      failures(f.depth.index===other.index&&oneway>.3,'对岸已可用仍卡在石门前',oneway);
      f.keys=new Set(['b','run']);
      for(let i=0;i<hz&&P.DEPTH_LAND.away(door,f.q.u,f.q.v)<.35;i++)frame(r,1/hz,check);
      const g={hz,angle,wait,oneway,crossings,wrong,back:f.depth.index===L.index};
      data.gates.push(g);
      failures(g.back&&!wrong&&crossings===2&&f.yaw===yaw+angle,'往返换层',g);
    }
    // 从已就绪的另一侧直接走。相邻层公用世界坐标，门限处不能丢失腿速和实际步长。
    // 记录碰撞子步所在的一次完整运动结算，防止 120 Hz 只恰好跨过最后一小段。
    data.passage=[];
    if(!tag)for(const hz of [5,15,30,60,90,120])for(const angle of [0,.18])for(const fast of [false,true])for(const speed of [1,2.5]){
      const at=uv({u:door.x,v:door.y},yaw,-2.1),r=actor({...at,yaw:yaw+angle},speed),{f,w}=r;
      w.cache.cells.set(other.index,{L:other,gpu:true});
      for(const back of [false,true]){
        const key=back?'b':'f',target=back?L.index:other.index;
        f.keys=new Set(fast?[key,'run']:[key]);
        let last,gate,next;
        for(let i=0;i<hz*3&&(!next||abs(P.DEPTH_LAND.away(door,f.q.u,f.q.v))<1.55);i++)frame(r,1/hz,e=>{
          const curr={index:f.depth.index,s:hypot(e.g.vx,e.g.vy),d:e.d,total:e.g.distance,visible:e.visible,anim:f.p.anim};
          if(gate&&!next)next=curr;
          if(!gate&&curr.index===target&&last)gate={before:last,at:curr};
          last=curr;
        });
        if(!gate||!next){failures(false,'石门未连续通过',{hz,angle,fast,speed,back});continue;}
        const {before:b,at:c}=gate,loss=abs(c.total-b.total-c.d);
        const row={hz,angle,fast,speed,back,loss:fmt(loss),keep:fmt(c.s/b.s),next:fmt(next.d/b.d),anim:c.anim};
        data.passage.push(row);
        failures(c.visible&&c.anim!=='idle'&&loss<1e-6&&c.s>b.s*.97&&next.d>b.d*.90,
          '层间同坐标石门未保留完整步幅',row);
      }
    }
    if(!tag){
      load('roamInput');
      const I=P.ROAM_INPUT;
      data.takeover=[];
      for(const mode of ['route','approach','work','door','ride','tend']){
        for(const code of ['ArrowLeft','ArrowRight','KeyW','ShiftLeft']){
          const at=mode==='door'?{...uv({u:door.x,v:door.y},yaw,-.31),yaw}:wind;
          const r=actor(at),{f,w}=r,d=f.depth;
          let started=0;
          if(mode==='ride'){
            const k=P.DEPTH_LAND.runs.findIndex(a=>a.b===L.index);
            const neighbor=P.DEPTH_LAND.runs[k].a;
            w.cache.cells.set(neighbor,{L:P.DEPTH_LAND.level(neighbor),gpu:true});
            d.run={k,f:.6,sign:-1,fromTop:false};
            Object.assign(f.q,P.DEPTH_LAND.cab(k,d.run.f));
          }else if(mode==='tend'){
            const pin=L.pins.find(a=>a.kind==='work');
            d.work={...pin,pin,t:0,time:2.368,verb:'vent',yaw:at.yaw,start:at.yaw,pitch:f.pitch};
          }else d.go={i:0,pts:[uv(at,at.yaw,6)],gate:mode==='door'?door:null,closer:mode==='approach',
            run:mode==='work'?()=>started++:null};
          const old={...f.q};
          f.keys=I.create();
          const turn=code.startsWith('Arrow');
          I.down(f.keys,{code});
          const snapshot=()=>[f.q.u,f.q.v,f.q.z,f.yaw,d.run?.f,d.work?.t,!!d.go];
          const initial=snapshot();
          frame(r,1/30,null,true);
          assert.deepEqual(snapshot(),initial,'菜单未暂停移动');
          for(let i=0;i<15;i++)frame(r,1/30);
          I.up(f.keys,{code});
          assert(!f.keys.size);
          const angle=f.yaw-at.yaw,moved=distance(f.q,old);
          const row={mode,code,angle:fmt(angle),moved:fmt(moved),route:!!d.go,ride:d.run?.f,tend:d.work?.t};
          data.takeover.push(row);
          if(mode==='ride')failures(d.run?.f<.6&&!angle&&moved>.5&&moved<4.5,'打断索道控制',row);
          else if(mode==='tend')failures(d.work?.t>0&&!angle&&!moved,'打断作业',row);
          else if(code==='ShiftLeft')failures(d.go&&!started,'单按跑键取消引路',row);
          else if(turn){
            const target=code==='ArrowLeft'?-1.2:1.2;
            frame(r,1/30);
            failures(!started&&!d.go&&!moved&&abs(angle-target)<1e-7&&abs(f.yaw-at.yaw-angle)<1e-7,'转向未接管引路或松手继续转动',row);
          }else failures(moved>.2&&!d.go&&!started,'前行未接管引路',row);
        }
      }
    }
  }
  if(!tag&&args.includes('--clock')){
    // 在连续慢帧上保留真实碰撞和起伏。检查的是实际过墙和转身，不把空中无脚印判作滑行。
    // 两处楼层均已就绪时的交接另由 --door 验证。
    const {u,v}=wind,tree=L.solids.find(a=>hypot(a.u-85.769,a.v-84.364)<.01);
    const trunk={u:84.75,v:84.16,yaw:atan2(tree.v-84.16,tree.u-84.75)},wall={u:90.55,v:83.334,yaw:0};
    const records=data.clock=[];
    for(const hz of [120,5,4,1000/251,3,2])for(const speed of [1,2.5]){
      for(const mode of ['run','jump','turnJump','tree','treeJump','wallJump']){
        const at=mode.startsWith('tree')?trunk:mode==='wallJump'?wall:wind;
        const r=actor(at,speed),{f,w}=r,jump=/jump/i.test(mode),turn=mode==='turnJump';
        f.keys=new Set(turn?['f','r','run','tr']:['f','run']);
        if(jump)w.jump();
        let span=0,steps=0,bad=0,high=0,low=1,air=0,peak=0,total=0,sim=0,slip=0,rise=0;
        let prev={...f.q};
        f.q=new Proxy(f.q,{set(q,k,b){
          q[k]=b;
          if(k==='v'){
            const m=distance(prev,q),z=W.base(L,q.u,q.v);
            if(z==null||W.hits(L,q.u,q.v,max(z,f.air?q.z:z)))bad++;
            span=max(span,m);steps++;prev={...q};
          }
          return true;
        }});
        const frames=Math.ceil(2*hz-1e-8);
        for(let n=0;n<frames;n++)frame(r,1/hz,({dt,g,d,visible})=>{
          const z=W.base(L,f.q.u,f.q.v);
          total+=d;sim+=dt;
          rise=max(rise,z-wind.z);
          if(f.air){air++;peak=max(peak,f.q.z-z);}
          else{
            if(abs(f.q.z-z)>1e-5||W.hits(L,f.q.u,f.q.v,f.q.z))bad++;
            if(!g.hop&&d>.0001&&(!visible||f.p.anim==='idle'))slip+=d;
          }
          high=max(high,dt);low=min(low,dt);
        });
        const end={...f.q},yaw=f.yaw-at.yaw,landed=!f.air;
        f.keys.clear();
        for(let i=0;i<12;i++)frame(r,1/30);
        const brake=distance(f.q,end),still={...f.q};
        f.keys=new Set(['b','run']);
        for(let i=0;i<15;i++)frame(r,1/30);
        const back=distance(still,f.q);
        const row={mode,hz:fmt(hz),speed,frames,sim:fmt(sim),total:fmt(total),steps,span:fmt(span),bad,
          high:fmt(high),peak:fmt(peak),landed,brake:fmt(brake),back:fmt(back),yaw:fmt(yaw),slip:fmt(slip)};
        records.push(row);
        failures(abs(sim-frames*min(1/hz,1/3))<1e-6&&high<=.050001&&low>=0,'连续慢帧时钟',row);
        failures(!bad&&span<.109&&back>.62&&brake<.16&&slip<.01,'跨越实面、平移、松开或后退异常',row);
        failures(landed&&(jump?air&&peak>1:!air)&&abs(yaw-(turn?sim*2.4:0))<1e-6,'起跳和转向',row);
        if(at===trunk||at===wall)failures(total<(at===trunk?.01:.49),'冲刺或跳跃穿墙',row);
        if(mode==='run'){
          const expected=G.run*f.stride.pace*speed*(sim-.079*(1-Math.exp(-sim/.079)));
          row.rise=fmt(rise);
          failures(rise>1&&abs(total-expected)<1e-5&&distance(end,{u,v})>=total-.00001,'上坡受慢帧拖累',row);
        }
      }
    }
  }
  // 检查所有风帆石的真实占地，不靠缩小碰撞蒙混。旧版石脚仍有记录时，具体比较圆心和半径。
  const bluffs=L.windData.bluffs.map(([x,y])=>L.solids.find(a=>abs(a.u-x)+abs(a.v-y)<1e-6));
  assert(bluffs.length>0&&bluffs.every(Boolean));
  data.bluffs=bluffs.map(a=>({u:a.u,v:a.v,r:a.r,
    space:min(...L.solids.filter(b=>a!==b).map(b=>distance(a,b)-a.r-b.r))}));
  for(const a of data.bluffs)failures(a.space>.726,'石边障碍夹成死角',a);
  if(!tag&&args.includes('--compare')){
    const old=JSON.parse(fs.readFileSync(path.join(out,'wind-v0.45.0.json'),'utf8')).bluffs;
    assert.equal(old.length,data.bluffs.length);
    for(const a of data.bluffs)failures(old.some(b=>distance(a,b)+a.r<=b.r+1e-6),'石脚占用旧路',a);
  }
  // 同一条来路，查上坡一侧的树石夹角、大石原位和从原相机朝向直走的路线。
  data.lane=[];
  for(const hz of [5,30,120])for(const [u,v,yaw] of [[84.75,84.16,0],[81.3,82.13,0],[wind.u,wind.v,wind.yaw]]){
    const long=u===wind.u;
    for(const delta of long?[0]:[-5,0,5]){
      const heading=yaw+delta*PI/180,r=actor({u,v,yaw:heading},2.5),{f}=r;
      watch(f);f.keys=new Set(['f','run']);
      let maxSide=0,pause=0,stuck=0,d=0,t=0;
      for(let i=0;i<hz*(long?4:.65)&&(!long||f.q.u<85);i++)frame(r,1/hz,e=>{
        // 路向东到约 x91 就是实体崖壁。另测迎面碰壁，不能把自然停止误判为前方夹角。
        if(long?u+d*cos(heading)>=85:d>=5.05)return;
        t+=e.dt;
        pause=e.d<.001?pause+e.dt:0;stuck=max(stuck,pause);
        d=(f.q.u-u)*cos(heading)+(f.q.v-v)*sin(heading);
        maxSide=max(maxSide,abs((f.q.v-v)*cos(heading)-(f.q.u-u)*sin(heading)));
      });
      const a={u,v,hz,delta,d:fmt(d),t:fmt(t),maxSide:fmt(maxSide),stuck:fmt(stuck)};
      data.lane.push(a);
      failures(f.yaw===heading&&stuck<.22&&(long?f.q.u>=85&&maxSide<.22:
        d>4.4&&maxSide<1.4),'碰树、贴石后不能按原方向走出',a);
    }
  }
  // 真正迎面顶住树干时必须能停下。玩家扳回方向后立即可以退，不帮玩家改航向。
  {
    const u=84.75,v=84.16,tree=L.solids.find(a=>hypot(a.u-85.769,a.v-84.364)<.01);
    assert(tree);
    const yaw=atan2(tree.v-v,tree.u-u),r=actor({u,v,yaw},2.5),{f}=r;
    f.keys=new Set(['f','run']);
    for(let i=0;i<25;i++)frame(r,1/30);
    const nose=distance(f.q,{u,v});
    f.keys=new Set(['b']);for(let i=0;i<15;i++)frame(r,1/30);
    const away=distance(f.q,{u,v});
    data.tree={nose,away};failures(nose<.03&&away>.5&&f.yaw===yaw,'迎面停与后退',data.tree);
  }
  {
    const u=90.55,v=83.334,r=actor({u,v,yaw:0},2.5),{f}=r;
    f.keys.add('f');watch(f);
    for(let i=0;i<30;i++)frame(r,1/30);
    const edge=f.q.u;f.keys=new Set(['b']);
    for(let i=0;i<12;i++)frame(r,1/30);
    data.wall={edge,back:f.q.u};
    failures(edge>90.8&&edge<91.14&&f.q.u<u-.4&&f.yaw===0,'峭壁前停与回退',data.wall);
  }
  // 同一条 1.427 格、两侧落差 15.529 的真实岩脊。可沿等高线行走，不能依靠高帧小步翻墙。
  data.cliff=[];
  const x=13.463,y=109.16,end=y+1.427;
  for(const hz of rates)for(const up of [false,true])for(const speed of [.5,1,2.5]){
    const r=actor({u:x,v:up?end:y,yaw:up?-PI/2:PI/2},speed),{f}=r,old={...f.q};
    watch(f);f.keys=new Set(['f','run']);
    const mapBlocked=!W.canStep(L,old,uv(old,f.yaw,.032));
    let peak=0;
    for(let i=0;i<hz&&distance(f.q,old)<2;i++)frame(r,1/hz,()=>{peak=max(peak,abs(f.q.z-old.z));});
    const b={hz,up,speed,peak:fmt(peak),mapBlocked};data.cliff.push(b);
    failures(mapBlocked&&peak<1.41,'陡脊可横穿或从地图穿越',b);
  }
  // 旧记录本身已在陡面上，不能把玩家冻结在那里。
  data.recovery=[];
  for(const [u,v] of [[13.463,109.87],[6.803191,105.830809],[7.279809,105.354191],[9.657191,107.257809]]){
    const exits=[];
    for(let k=0;k<4;k++){
      const r=actor({u,v,yaw:k*PI/2}),{f}=r;
      watch(f);f.keys.add('f');
      for(let i=0;i<10;i++)frame(r,1/30);
      exits.push(fmt(distance(f.q,{u,v})));
    }
    data.recovery.push({u,v,exits});
    failures(max(...exits)>.31,'峭壁旧记录无法沿坡横出',{u,v,exits});
  }
  for(const keys of [['f','r'],['f','l'],['l'],['r'],['b']]){
    const a=straight(wind,keys,30,1),b=straight(wind,[...keys,'run'],30,1);
    failures(b.d>a.d&&b.run>0&&b.run>b.skipped&&a.run===0,'侧向走跑未区别',{a,b});
  }
}else{
  // 同一水道，转动面对方向后分别用正向、对角、侧向与引路通过。快慢不改变方向。
  // 部分调用以 xyz 展开，第三项不能意外扩大水缘或改变游泳判定。
  for(const [u,v] of [[deep.u,deep.v],...L.pins.map(p=>[p.u,p.v])]){
    const water=L.water(u,v);
    for(const z of [-2000,0,2000])assert.equal(L.water(...[u,v,z]),water);
  }
  const scale=[.5,1,2.5];
  for(const hz of rates)for(const speed of scale)for(const fast of [false,true]){
    for(const [keys,offset,mode] of [[['f'],0,'manual'],[['f','r'],PI/4,'manual'],[['l'],-PI/2,'manual'],[[],0,'path']]){
      const at={...deep,yaw:deep.yaw-offset},a=straight(at,fast?[...keys,'run']:keys,hz,speed,1,mode);
      const target=2.16*min(1.2,max(.8,Math.sqrt(speed)))*(fast?1.56:1);
      const end=uv(deep,deep.yaw,target);
      failures(hypot(a.end[0]-end.u,a.end[1]-end.v)<.001&&a.wet&&!a.visible&&!a.stride&&!a.stopped,
        '深水位移受按键方向、帧率或步态重启影响',{hz,speed,keys:a.keys,mode,d:a.d,target});
    }
  }
  if(id==='vortex'){
    // 每个冷槽各取一条连通岸线。第三处雾笼样段最深约 4.11，只涉水，全程应有脚步。
    const sites=[
      [12.200528,-59.763095,23,8.47],[-25,-85,12,7.986],[-51.66,-148.1745,29*2/3,11.52],
      [-55.161687,-208.516,4,11.979],[15.720293,-175.311828,10,7.139],
      [59.379048,-166.879156,37,6.776],[99,-115,11,9.317],[105.64754,-169.081442,11,10.527]
    ];
    assert.equal(sites.length,L.sheets.length);
    data.tarns=[];
    for(const [i,[u,v,k,len]] of sites.entries())for(const hz of [5,30,120])for(const inward of [false,true]){
      const yaw=k*PI/24,edge=uv({u,v},yaw,len),at=inward?{...edge,yaw:yaw-PI}:{u,v,yaw};
      const r=actor(at),{f}=r;watch(f);f.keys=new Set(['f','run']);
      assert.equal(L.water(u,v),L.sheets[i].z);
      let swam=false,waded=false,dry=false,drift=0,still=0,d=0,t=0;
      for(let j=0;j<hz*9&&d<len-.11;j++)frame(r,1/hz,({dt,visible,d:moved})=>{
        if(d>=len-.11)return;
        t+=dt;d=distance(at,f.q);
        if(f.swim)swam=true;else if(wet(f.q)>.116)waded=true;else dry=true;
        if(moved<.0001||f.swim===visible)still++;
        drift=max(drift,abs((f.q.v-v)*cos(yaw)-(f.q.u-u)*sin(yaw)));
      });
      const line={i,hz,inward,swam,waded,dry,still,drift:fmt(drift),d:fmt(d),t:fmt(t)};
      data.tarns.push(line);
      failures(d>=len-.11&&drift<.04&&waded&&dry&&!still&&swam===(i!==2),'逐泉进出',line);
    }
  }
}
if(id==='grotto'){
  // 同一条有起伏的实坡往返，步行、快走与路线引导都应完成，不允许在水位交界停一拍。
  data.banks=[];
  // 原射线起点离对岸 4.298 的分界仅约 .02 格。内端再留 .8 格，避免低帧时一次
  // 走出另一侧浅滩。另在连续穿越中验证两侧都能接回落脚。
  const yaw=3*PI/4,top=uv(deep,yaw,12),inner=uv(deep,yaw,.8),length=distance(top,inner);
  for(const hz of rates)for(const enter of [true,false])for(const mode of ['walk','run','path']){
    const at=enter?{...top,yaw:yaw-PI}:{...inner,yaw},end=enter?inner:top;
    const r=actor(at),{f}=r;
    if(mode==='path')f.depth.go={i:0,pts:[end]};
    else f.keys=new Set(mode==='run'?['f','run']:['f']);
    watch(f);
    const m={hz,mode,enter,transitions:0,swam:false,waded:false,dry:false,step:true,d:0,t:0};
    let prev=0;
    for(let i=0;i<10*hz&&m.d<length-.09;i++)frame(r,1/hz,({d,dt,was,visible})=>{
      if(m.d>=length-.09)return;
      m.d+=d;m.t+=dt;
      if(f.swim)m.swam=true;
      else if(wet(f.q)>.1)m.waded=true;
      else m.dry=true;
      if(m.d>.05&&(f.swim===visible||d<.001))m.step=false;
      if(f.swim!==was&&prev){
        m.transitions++;m.v0=fmt(prev);m.v1=fmt(d/dt);
      }
      prev=d/dt;
    });
    m.t=fmt(m.t);m.d=fmt(m.d);data.banks.push(m);
    failures(m.d>=length-.09&&m.transitions===1&&m.swam&&m.waded&&m.dry&&m.step&&abs(m.v1-m.v0)<.55,'水岸衔接',m);
  }
  // 浅滩能加快但不冒用游泳或陆地跑姿，起、止点都在脚踝以上。
  data.wade=[];
  for(const hz of rates){
    const start={...uv(deep,yaw,8.54),yaw},samples=[];
    for(const run of [false,true]){
      const r=actor(start),{f}=r;
      f.keys=new Set(run?['f','run']:['f']);
      let dry=0,swim=0,steps=0;
      for(let i=0;i<Math.round(.4*hz);i++)frame(r,1/hz,({visible})=>{
        if(f.swim)swim++;
        if(wet(f.q)<.078)dry++;
        if(visible)steps++;
      });
      const s={hz,run,d:fmt(distance(start,f.q)),dry,swim,steps};
      data.wade.push(s);samples.push(s);
      failures(!dry&&!swim&&steps>0,'浅滩误判水深或丢失步态',s);
    }
    failures(samples[1].d>samples[0].d*1.23,'浅滩按 Shift 不加快',samples);
  }
  // 水中存回最后一次可站稳的浅岸。旧位置若本来在深水，读档及撤回后第一帧已经浮起。
  {
    const r=actor({...top,yaw:yaw-PI}),{f,w,settings}=r;
    f.keys.add('f');
    for(let i=0;i<300&&!f.swim;i++)frame(r,1/30);
    assert(f.swim);
    w.persist(false);
    const resume=settings.worldPoint.depth,loaded=actor(resume),at=actor(deep);
    const saved={dry:!loaded.f.swim,wet:wet(resume),old:!!at.f.swim};
    at.w.restoreStep();saved.back=!!at.f.swim;at.w.jump();saved.air=!!at.f.air;
    data.resume=saved;
    failures(saved.dry&&saved.wet<4.298&&saved.old&&saved.back&&!saved.air,'读档或恢复步态',saved);
  }
  data.cross=[];
  for(const hz of rates){
    const r=actor({...top,yaw:yaw-PI}),{f}=r,a={...f.q},swim=[];
    f.keys=new Set(['f','run']);watch(f);
    for(let i=0;i<7*hz&&distance(a,f.q)<12.32;i++)frame(r,1/hz,({was,visible,d})=>{
      if(was!==f.swim)swim.push([fmt(distance(a,f.q)),f.swim,visible]);
      if(!f.swim&&d>.001&&!visible)failures(false,'穿过深槽出水时没有落脚',f.q);
    });
    failures(swim.length===2&&swim[0][1]&&!swim[1][1]&&swim[1][2],'穿过两岸',swim);
    data.cross.push({hz,swim});
  }
  // 真实地图的两个引路方向单独验证，不把上面的固定路线当成寻路通过。
  data.auto=[];
  for(const back of [false,true]){
    const r=actor(deep),{f,w}=r;frame(r,1/30);
    w.guide(back);
    const legs=f.depth.go?.pts?.length;assert(legs);
    let i=0;while(i++<30*14&&f.depth.go)frame(r,1/30);
    const a={back,legs,t:fmt(i/30),wet:wet(f.q),d:fmt(distance(f.q,deep)),message:f.depth.message};data.auto.push(a);
    failures(!f.swim&&!f.depth.go&&a.d>6&&!a.message?.includes('绕过'),'引路离开深水',a);
  }
}
const at=id==='wind'?wind:deep;
{
  const r=actor(at),{f,w}=r;
  f.keys=new Set(['f','run']);
  frame(r,.2);
  const saved={...f.q};frame(r,.2,null,true);
  assert.equal(distance(saved,f.q),0,'暂停时滑动');
  f.keys.clear();frame(r,.1);
  assert.equal(distance(saved,f.q),0,'恢复时自动前进');
  f.keys.add('f');frame(r,3.52);
  const resumed=distance(saved,f.q);
  assert(resumed>0&&resumed<.3,'切回时累积追赶');
  data.pause={resumed};
  if(id==='grotto'){
    w.jump();assert(!f.air,'深水不能起跳');
    f.keys.clear();f.depth.go={i:0,pts:[uv(at,at.yaw,5)]};frame(r,.2);
    f.keys.add('b');frame(r,.1);
    assert(!f.depth.go&&f.swim,'手动不能接管游泳');
  }
}
data.contact=contact;
data.rssMiB=Math.round(process.resourceUsage().maxRSS/1024);
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,id+'-'+(tag||'new')+'.json'),JSON.stringify(data,null,2));
console.log(JSON.stringify({id,version:data.version,triangles:data.triangles,rows:data.rows.length,contact,pause:data.pause,
  auto:data.auto,issues:data.issues.length,first:data.issues[0],rssMiB:data.rssMiB}));
if(!tag)assert(!data.issues.length,'物理检查失败，查看证据目录');
