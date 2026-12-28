// node scripts/test-mooring-camera.cjs OUT.json [home,forest,…] [实机 test-sky-flight.cjs --landing 生成的 test.json]
// 真实交面。空艇为停靠时上传的完整船身，码头使用本岛实高；未取简化倒影或碰撞半径代替。
// 地面相机只测空艇层，其他岸景由实机覆盖。登离艇通过正常摄像与角色动画，只替换最终 GPU。
'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const {P,pet,load}=require('./inspect-traveler.cjs')();
const {tree,box,hit}=require('./nearby-triangles.cjs');
for(const name of ['airways','skiff3d','mooring','sailing','aeronaut'])load(name);
const band=process.argv.includes('--band');
const [out,places='all',...actual]=process.argv.slice(2).filter(v=>v!=='--band');
const A=P.AIRWAYS,K=A.K,N=P.SAILING,M=P.MOORING;
const {min,max,sin,cos,PI,hypot,abs}=Math;
const world=places==='all'?A.all:places.split(',').map(id=>A.get(id));
for(const s of world){
  const packed=fs.readFileSync(path.resolve(__dirname,'../renderer/art/flight/'+s.key+'.js'),'utf8');
  const bytes=require('node:zlib').gunzipSync(Buffer.from(packed.split('"')[1],'base64'));
  A.decode(s,bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
}
const frames=actual.flatMap(file=>JSON.parse(fs.readFileSync(file,'utf8')).frames);
const report={places:[],worst:{},failed:[],counts:{}};
const count=(key,n=1)=>report.counts[key]=(report.counts[key]||0)+n;
const note=(key,v,where)=>{
  if(!report.worst[key]||v>report.worst[key].v)report.worst[key]={v,where};
};
function meshTree(m){
  const arr=[];
  for(let i=0;i<m.p.length;i+=9)arr.push(box(m.p.slice(i,i+3),m.p.slice(i+3,i+6),m.p.slice(i+6,i+9)));
  return tree(arr);
}
// 包围盒逐轴求交，只在末层读取真实三角形。用退化的检查三角形调用共享的双向交面。
function crosses(T,a,b){
  const ix=1/(b[0]-a[0]),iy=1/(b[1]-a[1]),iz=1/(b[2]-a[2]);
  function visit(t){
    const x=(t.x-a[0])*ix,X=(t.X-a[0])*ix,y=(t.y-a[1])*iy,Y=(t.Y-a[1])*iy,z=(t.z-a[2])*iz,Z=(t.Z-a[2])*iz;
    if(max(0,min(x,X),min(y,Y),min(z,Z))>min(1,max(x,X),max(y,Y),max(z,Z)))return false;
    if(t.items){
      for(const v of t.items)if(hit(a,b,b,v.a,v.b,v.c))return true;
      return false;
    }
    return visit(t.left)||visit(t.right);
  }
  return visit(T);
}
const dist=(a,b)=>hypot(a[0]-b[0],a[1]-b[1],(a[2]-b[2])/K);
const blank=()=>{},ctx={translate:blank,save:blank,restore:blank,beginPath:blank,rect:blank,clip:blank,drawImage:blank};
Object.assign(P.g3,{upload:m=>m,draw:()=>true,release:blank});
P.AIR_CHART={helm:blank};P.G.save.settings.reduceMotion=false;
P.save={soon:blank};
const build=P.SKIFF3D.build;
let model;
P.SKIFF3D.build=(...args)=>model=build(...args);
for(const s of world){
  const {key,berth:b,launch:l}=s;
  const boat=meshTree(P.SKIFF3D.moored({...l,docked:true})),dock=meshTree(M.walkway(s));
  const dx=cos(b.yaw),dy=sin(b.yaw);
  const add=(slot,v)=>{
    count(slot);
    if(report.failed.length<136)report.failed.push({slot,...v});
  };
  function check(q,yaw,eye,tag,meta={},strict=true,pilot=null){
    assert(eye?.every(Number.isFinite));
    count(tag);
    let hull=0,post=0;
    for(const [ax,z] of [[-.188,.393],[.188,.393],[0,1.334],[0,2.441],[-.185,3.442],[.185,3.442],[0,4.71]]){
      const p=[q.u-sin(yaw)*ax,q.v+cos(yaw)*ax,q.z+z];
      if(crosses(boat,p,eye))hull++;
      if(crosses(dock,p,eye))post++;
    }
    if(pilot){
      // 人转身时肩线和脚尖不再与岛岸平行。除此七线，再复查该帧的双踝与双眼。
      // hind 是鞋底最低点与鞋中心的合成值，在斜坡上常低于中心脚下的板面，不能作可见点。
      for(const [x,y,z] of pilot.ankles){
        const p=[q.u+(cos(yaw)*x-sin(yaw)*y)/K,q.v+(sin(yaw)*x+cos(yaw)*y)/K,q.z+z];
        if(crosses(boat,p,eye))hull++;
        if(crosses(dock,p,eye))post++;
      }
      if(crosses(boat,model.eyes,eye))hull++;
      if(crosses(dock,model.eyes,eye))post++;
      count('posed');
    }
    if(hull){
      count(tag+'Hull',hull);
      if(strict)add(tag+'Obscured',{key,q,yaw,eye,hull,post,...meta});
    }
    if(post){
      count(tag+'Pier',post);note(tag+'Pier',post,{key,q,yaw,...meta});
      if(strict)add(tag+'Post',{key,q,yaw,eye,hull,post,...meta});
    }
    return hull;
  }
  // 真实默认距离、近肩、远肩。按岸上实际高差行进，朝前跨到离开船身，再回转整圈。
  for(const [arm,anchor] of [[4,2.95],[7,s.id?4.47:3.318],[12,5.16]]){
    let prev=null;
    const look=-.163;
    const at=(stride,turn,tag,strict)=>{
      const q={u:b.u+dx*stride,v:b.v+dy*stride,z:b.z};
      const yaw=b.yaw+turn;
      const line=M.shoreLens(s,q,yaw,look,arm,q.z+anchor);
      const pitch=line?.pitch??look,side=(line?.shoulder??1)*(s.id?.648:0);
      const eye=[q.u-arm*cos(yaw)*cos(pitch)-side*sin(yaw),q.v-arm*sin(yaw)*cos(pitch)+side*cos(yaw),q.z+anchor-K*arm*sin(pitch)];
      check(q,yaw,eye,tag,{arm,stride,turn,pitch},strict);
      if(prev)note(tag+'Change',abs(prev.pitch-pitch),{key,arm,stride,turn,pitch});
      prev={pitch,eye};
      if(stride>arm+6)assert.equal(pitch,look);
      if(tag==='stride'&&arm===7&&stride===0){
        const naive=[q.u-arm*dx*cos(look),q.v-arm*dy*cos(look),q.z+anchor-K*arm*sin(look)];
        check(q,yaw,naive,'before',{},false);
      }
    };
    for(let i=0;i<=(arm+7)*10;i++)at(i/10,0,'stride',true);
    for(const t of [0,.767,2.02]){
      prev=null;
      for(let j=-90;j<=90;j++)at(t,j*PI/90,'orbit',true);
    }
  }
  // 记录站脚、环看姿势和第一视角的接力，检查真正送显的摄像路径。
  const cases=['board','leave'];
  if(['home','metro','farm','sea','forest','pasture'].includes(key))cases.push('turn','reverse','eyes','peer','around','return','still','pivot','lean');
  // 正式起身与走动调用。停靠艇几何与遮挡测试共用展开的左舷门。
  for(const test of cases){
    const phase=['leave','peer','return'].includes(test)?'leave':'board',eyes=test==='eyes'||test==='peer';
    const sweep=['around','return'].includes(test);
    const arm=eyes?0:7,offset=test==='turn'?-2:test==='reverse'?PI:test==='lean'?2:0;
    P.G.save.settings.reduceMotion=test==='still';
    const yaw=b.yaw+offset,pitch=M.shoreLens(s,b,yaw,-.163,arm,b.z+3.39)?.pitch??-.163;
    const eye=[b.u-arm*cos(yaw)*cos(pitch),b.v-arm*sin(yaw)*cos(pitch),b.z+3.39-K*arm*sin(pitch)];
    const coast={eye,yaw,pitch,third:arm,fov:1.25};
    const fp={p:pet('hedgehog'),q:{...b},yaw,keys:new Set()};
    const deck=P.AERONAUT.create({id:()=>s.id,fp:()=>fp,local:()=>({gpu:true}),light:()=>({}),scale:()=>1,
      leaveTools:blank,tools:blank,dist:()=>arm,coast:()=>coast});
    if(test===phase||sweep)fp.voyage=N.start(s,s);
    else {assert(deck.nowBoard({source:s,target:s,mode:'course'}));assert(!Object.hasOwn(N.snapshot(fp.voyage),'stroll'));}
    const f=fp.voyage;
    if(test==='still')assert(!f.stroll,'低动态不应增加临时转身');
    assert.equal(f.view,eyes?'cabin':'chase');
    f.phase=phase;
    const dt=1/30;let prev,prevYaw;
    for(let i=0;i<168;i++){
      if(f.phase!==phase)break;
      if(i===0&&phase==='leave')f.rise=1;
      if(sweep)deck.orbit({yaw:b.yaw+(phase==='leave'?-1:1)*2*PI*i/60,pitch:-.242});
      deck.paint(ctx,{vx0:0,vy0:0,vw:1104,vh:698},f.t,dt);
      const moving=N.crossing(f),shot=f.camera,eye=shot.eye,position=model.landing;
      if(f.phase==='board'){
        const saved=N.snapshot(f),restored=N.restore(saved),walk=restored&&N.crossing(restored);
        assert(walk&&abs(walk.progress-moving.progress)<1e-7,'恢复后跳过原地步伐');
        assert(!('stroll'in saved)&&!('turnDelay'in saved),'临时视角污染航程存档');
        if(f.stroll){
          const delay=N.stepDelay(f.stroll.turn);
          assert(delay<=.5150001&&abs(f.tm-max(0,f.t-delay))<1e-6,'回身拖慢操作或影响脚下路程');
          note('delay',delay,{key,test});
        }else assert(abs(f.tm-f.t)<.00001,'无转身仍延迟');
        count('resume');
      }
      if(!i&&offset){
        assert(dist(eye,coast.eye)<.0001,'登艇镜位不连续 '+[key,test,eye,coast.eye]);
        assert(abs(Math.sin(shot.yaw-coast.yaw))<1e-5&&abs(shot.pitch-coast.pitch)<.0001,'登艇朝向不连续');
      }
      if(prev){
        note(test+'Step',dist(prev,eye),{key,t:f.t});
        if(sweep){
          const d=Math.atan2(sin(shot.yaw-prevYaw),cos(shot.yaw-prevYaw));
          if(Math.sign(d)!==(phase==='leave'?-1:1)) throw Error('遮挡改变了手动转向 '+[key,test,f.t]);
        }
        const a=shot.yaw-prevYaw;
        note(test+'Turn',abs(Math.atan2(sin(a),cos(a))),{key,t:f.t});
      }
      prev=eye;prevYaw=shot.yaw;
      if(eyes){
        if(test==='eyes'&&model.nod>.975){
          assert(shot.pitch<-.94&&shot.pitch>=-1.06,'没有自然回望舵台');
          count('glance');
        }
        const d=shot.yaw-(f.yaw+model.pilot.yaw);
        const exact=dist(eye,model.eyes);
        assert(f.fromEyes&&exact<.000001,'驾驶舱没有沿用同帧眼位');
        assert(abs(Math.atan2(sin(d),cos(d)))<1e-6,'走向与朝向不符');
        if(!i&&test==='eyes')assert(abs(Math.cos(shot.yaw-yaw)-1)<1e-6,'回身首帧偏转');
        count(test);
      }else if(moving.progress<.96){
        const [u,v,z]=position;check({u,v,z},f.yaw+model.pilot.yaw,eye,test,{at:moving.progress},true,model.pilot);
        if(band&&test===phase&&i%3===0){
          // 与行进帧分离的全角度扫查。先撤去地形二次抬升，专门考验绳桩和折翼。
          const here={u,v,z},arm=7.81;
          for(let j=0;j<120;j++){
            const yaw=s.berth.yaw+j*PI/60;
            const p=M.shoreLens(s,here,yaw,-.242,arm,z+3.57,true)?.pitch??-.242;
            const point=[u-arm*cos(yaw)*cos(p),v-arm*sin(yaw)*cos(p),z+3.57-K*arm*sin(p)];
            check(here,f.yaw+model.pilot.yaw,point,'rampOrbit',{at:moving.progress,turn:j*3},true,model.pilot);
          }
        }
      }
      N.step(f,dt,{}, {wind:.19,ready:true});
    }
    assert.notEqual(f.phase,phase);
  }
  // 主动拖动、按 V 连切三次、低动态，均不能反复触发第一次望向舵台。
  // 切换只影响相机。哪怕玩家已经转开视线，已开始的身体动作也与旁观者看到的一致。
  if(key==='home')for(const mode of ['manual','swap','quiet']){
    const reduced=mode==='quiet';
    P.G.save.settings.reduceMotion=reduced;
    const fp={p:pet('hedgehog'),q:{...b},yaw:b.out,keys:new Set()};
    const coast={yaw:b.out,pitch:-.163,third:0,eye:[b.u,b.v,b.z+4.82],fov:1.25};
    const deck=P.AERONAUT.create({id:()=>s.id,fp:()=>fp,local:()=>({gpu:true}),light:()=>({}),scale:()=>1,
      leaveTools:blank,tools:blank,dist:()=>0,coast:()=>coast});
    assert(deck.nowBoard({source:s,target:s,mode:'course'}));
    const f=fp.voyage,step=1/30;
    const paint=()=>deck.paint(ctx,{vx0:0,vy0:0,vw:688,vh:688},f.t,step);
    const tick=()=>N.step(f,step,{}, {wind:.19,ready:true});
    const toggle=()=>{deck.press('KeyV');deck.up('KeyV');};
    paint();
    for(let i=0;i<156&&N.helmLook(f)<.72;i++)tick();
    paint();
    assert.equal(f.view,'cabin');
    assert(N.helmLook(f)>=.72&&f.phase==='board');
    if(reduced)assert(!f.cam.glance&&!model.nod&&!f.stroll);
    else assert(f.cam.glance>=.72&&model.nod>=.72);
    let last=f.cam.glance;
    for(let i=0;i<=13;i++){
      if(mode==='manual'&&!i)deck.orbit({yaw:f.yaw+.39,pitch:-.44});
      if(mode==='manual'&&i===9)toggle();
      if(mode==='swap'&&i<3)toggle();
      tick();paint();
      if(!reduced){
        assert(f.stroll.free&&abs(model.nod-N.helmLook(f))<1e-6,'手动看向别处时改变了人物动作');
        assert(f.cam.glance<=last+1e-6,'重复触发回望');
      }else assert.equal(model.nod,0);
      if(i===8&&mode==='manual'){
        assert.equal(f.view,'chase');
        assert(abs(Math.sin(f.shotYaw-f.yaw-.39))<.074,'拖动未接管镜位');
      }
      if(i>=7)assert.equal(f.cam.glance,0);
      last=f.cam.glance;
      count(mode);
    }
    assert.equal(f.view,'cabin');
    if(mode!=='manual')assert(f.camera.pitch>-.36,'未能保持目视前方');
    if(!reduced)assert(model.nod>.94,'测试没有覆盖低头段');
    P.G.save.settings.reduceMotion=false;
  }
  for(const f of frames)if(f.current===key&&!f.phase&&f.cam&&/-ground$|-walk$/.test(f.tag)){
    const [u,v,z]=f.q;check({u,v,z},f.yaw,f.cam.eye,'live',{tag:f.tag});
  }
  report.places.push(key);M.reset();
}
if(out){fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(report,null,2));}
console.log(report.places.length,report.counts,report.worst,report.failed[0]||'通过');
assert(report.worst.strideChange.v<.072&&report.worst.orbitChange.v<.1,'步行或环看跳变');
assert(report.worst.boardStep.v<.57&&report.worst.leaveStep.v<.57,'登离艇移动过快');
for(const tag of ['around','return','turn','reverse','pivot','lean']){
  const r=report.worst[tag+'Step'];
  if(r)assert(r.v<1.51,'转身岛壳跳变 '+JSON.stringify(r));
}
assert.equal(report.failed.length,0);
