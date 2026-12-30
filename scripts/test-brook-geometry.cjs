// node scripts/test-brook-geometry.cjs [spring,summer,autumn,winter]
// 从正式入口装载场景，用游戏自己的体素生成、站立和抛竿检测，另从实绘水面复核颜色与水深。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({window:{},performance,console,Math});
const PP=require('./load-landscapes.cjs')(ctx),D=PP.DEST,B=PP.BROOK,M=PP.g3.MAT,id='brook';
assert(B&&D.local(id)===B&&D.LIST.includes(id),'正式页面没有接入溪湾钓场');
for(const name of ['fishdex','aqua3d']){
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../renderer/js/'+name+'.js'),'utf8'),ctx);
}
const js=fs.readFileSync(path.join(__dirname,'../renderer/js/island.js'),'utf8').replace(/\r\n/g,'\n');
const fn=name=>{
  const start=js.indexOf('  function '+name+'('),end=js.indexOf('\n  }',start);
  assert(start>0&&end>start,'找不到 '+name);
  return js.slice(start,end+4);
};
const declaration=name=>js.match(new RegExp('  const '+name+' = [^\\n]+'))[0];
const rig=require('./shared-pose-fixture.cjs')();
ctx.eyeHeight=rig.A.eyeLevel(rig.pet('cat'));
const play=vm.runInContext(`(()=>{
  const PP=window.PP,g3=PP.g3,area=()=>({}),lvAt=()=>1,stepAt=()=>STEP,bodyNow=7.8;
  const EYE=eyeHeight,eyeAbove=()=>EYE,fp={q:{}},voxels=()=>V,routeVox=null;let V;
  ${['VX','BODYC','PH','SWH','FOOT'].map(declaration).join('\n')}
  ${['voxStart','fillVox','surf','blocked','columnSolid','clearCast','openWater','hitsVolume','bodyHits','shoreAt'].map(fn).join('\n')}
  return {build(m){const s=voxStart(m,'brook');fillVox(s,null);V=s.V;return V.g.length;},
    surf,blocked,columnSolid,clearCast,openWater,bodyHits,shoreAt,fp,EYE};
})()`,ctx);
function mesh(m,where){
  const n=m.p.length/9;
  assert(Number.isInteger(n)&&n>0,'空网格 '+where);
  for(const key of ['p','c','n','m','w']){
    assert.equal(m[key].length,n*('mw'.includes(key)?3:9),where+' '+key);
    assert(m[key].every(Number.isFinite),where+' '+key+' 存在无效值');
  }
  assert(!m.pick&&!m.ox&&!m.oy&&!m.oz&&!m.sway,'绘制状态残留 '+where);
  const picks=new Set();
  let area=0,count=0,invalid=0,submergedLeaves=0;
  for(let i=0;i<m.p.length;i+=9){
    const j=i/3,p=m.p;
    picks.add(m.m[j]>>5);
    for(let k=i;k<i+9;k+=3){
      const q=Math.hypot(m.n[k],m.n[k+1],m.n[k+2]);
      if(Math.abs(q-1)>.01)invalid++;
    }
    if((m.m[j]&31)===M.leaf&&p[i+2]<-3.14&&m.w[j]>0)submergedLeaves++;
    if((m.m[j]&31)!==M.lake)continue;
    count++;
    for(let k=i;k<i+9;k+=3){
      const x=p[k],y=p[k+1];
      assert.equal(p[k+2],B.water);
      assert(B.floor(x,y)<B.water+.00001,'水面盖上了岸 '+[x,y]);
    }
    const u=p[i+3]-p[i],v=p[i+4]-p[i+1],w=p[i+6]-p[i],h=p[i+7]-p[i+1];
    area+=Math.abs(u*h-v*w)*.5;
  }
  assert.equal(invalid,0,where+' 无效法线');
  return {n,picks,area,count,submergedLeaves};
}
// 取叶冠三角面的各顶点和面心，按当地可走坡面校准第一人称眼高。
function crownClearance(m,r){
  let seen=0,needles=0,min=1000,windMin=1000,trees=0,below=0,low=0;
  const worst=r.map(()=>[Number.MAX_VALUE,0,0,0]),materials=m.m,p=m.p;
  // 按正式着色器的两段笔触编号解码。数值本身不是风量。
  const sway=w=>w>=1048576?.001+Math.floor((w-1048576)/65536)/24:
    w>=524288?.001+Math.floor((w-524288)/32768)/24:w;
  for(let i=0;i<p.length;i+=9){
    const kind=(materials[i/3]>>5)-D.PK.tree,mat=materials[i/3]&31;
    if(kind<0||kind>=r.length||mat!==M.leaf&&mat!==M.snow)continue;
    const x=p[i],y=p[i+1],z=p[i+2],u=p[i+3],v=p[i+4],w=p[i+5],a=p[i+6],b=p[i+7],c=p[i+8];
    // 着色器最大风力为 1。分别取同一三角面最大风摆的四个坡向角和向下的峰值。
    const j=i/3,amp=.23*Math.max(0,sway(m.w[j]),sway(m.w[j+1]),sway(m.w[j+2])),dy=amp*.8;
    const check=(x,y,z)=>{
      const land=B.walkZ(x,y);
      if(land<0||!D.inside(x,y,.25,id))return;
      const gap=z-land;
      if(gap<min)min=gap;
      if(gap<13){
        const ground=Math.max(land,B.walkZ(x+amp,y+dy),B.walkZ(x+amp,y-dy),B.walkZ(x-amp,y+dy),B.walkZ(x-amp,y-dy));
        windMin=Math.min(windMin,z-ground-amp*1.2);
      }
      if(gap<worst[kind][0])worst[kind]=[gap,x,y,z];
      if(gap<play.EYE+.4)below++;
      if(gap<8.4)low++;
      seen++;
    };
    check(x,y,z);check(u,v,w);check(a,b,c);
    check((x+u+a)/3,(y+v+b)/3,(z+w+c)/3);
    needles++;
  }
  trees=worst.filter(([g])=>g<1000).length;
  return{trees,needles,seen,min:+min.toFixed(3),windMin:+windMin.toFixed(3),below,low};
}
function walk(name,line){
  let step=0,maxRise=0,maxError=0;
  for(const path of [line,[...line].reverse()]){
    let last;
    for(let i=1;i<path.length;i++){
      const [x,y]=path[i-1],[u,v]=path[i],segments=Math.ceil(Math.hypot(u-x,v-y)/.104);
      for(let j=0;j<=segments;j++){
        const a=x+(u-x)*j/segments,b=y+(v-y)*j/segments,l=B.walkZ(a,b);
        const z=play.surf(a,b,(last??l)+1).z,delta=Math.abs((last??z)-z);
        const msg=()=>name+' '+JSON.stringify({a,b,z,last,l,delta});
        if(!Number.isFinite(z)||z<0||delta>1||play.blocked(a,b,z)||play.blocked(a,b,last??z))assert.fail('通行受阻 '+msg());
        maxRise=Math.max(delta,maxRise);maxError=Math.max(maxError,Math.abs(z-l));
        if(Math.abs(z-l)>1.01)assert.fail('地图高度偏差 '+msg());
        last=z;step++;
      }
    }
  }
  return {name,step,maxRise,maxError:+maxError.toFixed(4)};
}
function route(){
  const pier=Array.from({length:29},(_,i)=>{const y=35.85-6.6*i/28;return [B.pierX(y),y];});
  return [walk('听瀑栈桥',[[24,46],[24,41.4],...pier]),
    walk('柳荫石',[[24,43.5],...B.west]),walk('枫叶滩',[...B.roads,...B.east.slice(1)]),
    walk('饵箱',[...B.roads.slice(0,-1),B.box.stand])];
}
function casts(){
  const results=[];
  for(const {name,u,v,yaw,pitch} of B.spots){
    const z=play.surf(u,v,B.walkZ(u,v)+1).z;
    assert(!play.blocked(u,v,z)&&z>0,name+' 站位受阻');
    const floor=B.floor(u,v);
    assert(floor<0,name+' 站位应在水上');
    play.fp.q={u,v,z};
    let minDepth=Infinity,shots=0;
    for(const dx of [-.28,0,.28])for(const dp of [-.085,0,.085]){
      const d=(play.EYE+z)*1.155/2.83/Math.tan(-pitch-dp);
      const x=u+d*Math.cos(yaw+dx),y=v+d*Math.sin(yaw+dx);
      const depth=-B.floor(x,y);
      assert(depth>2.14&&play.openWater(id,x,y,0,false,.28)&&play.clearCast(x,y,0,false),
        name+' 落水处太浅或被挡 '+JSON.stringify({x,y,depth,z}));
      minDepth=Math.min(minDepth,depth);shots++;
    }
    results.push({name,z,minDepth:+minDepth.toFixed(3),shots});
  }
  return results;
}
function banks(){
  const good=new Set();
  let count=0;
  for(let i=0;i<180;i++){
    const a=i*Math.PI/90;
    for(let d=6;d<15;d+=.14){
      const x=23+Math.cos(a)*d,y=23+Math.sin(a)*d,z=B.floor(x,y);
      if(z>-.54&&z<.46&&play.shoreAt(x,y,{z:0})){
        good.add(Math.floor(i/45));count++;break;
      }
    }
  }
  assert(good.size===4&&count>82,'四岸须有足够可涉水的上岸宽度 '+count);
  return count;
}
function wildlife(){
  // 取水獭和鸭的驻点向外一圈。浅草可经过，台阶、灯座和树干不可经过。
  return B.dens.map(([u,v])=>{
    let ok=0;
    // 1.46 × .94 为受惊让开的最远半轴，另取 1.4 整圆与内圈验证留白。
    for(const [a,b]of [[1.46,.94],[1.4,1.4],[.68,.68]])for(let i=0;i<72;i++){
      const angle=i*Math.PI/36;
      const x=u+a*Math.cos(angle),y=v+b*Math.sin(angle),z=play.surf(x,y,1.9).z;
      if(z>0&&!play.blocked(x,y,z))ok++;
    }
    assert.equal(ok,216,'岸边动物驻点受阻 '+[u,v,ok]);
    return ok;
  });
}
const cases=[];
for(const season of (process.argv[2]||'summer,spring,autumn,winter').split(',')){
  const options={season,snow:season==='winter'},t0=performance.now(),m=D.build(id,options),t1=performance.now();
  const {n,picks,area,count,submergedLeaves}=mesh(m,season);
  assert(n<210000&&area>350&&area<590,'面积或预算异常 '+[n,area]);
  assert(submergedLeaves>1200,'深水草缺失 '+submergedLeaves);
  const roots=D.trees(id),crown=crownClearance(m,roots);
  assert(crown.trees===roots.length&&crown.min>8.4&&crown.windMin>8.4,season+' 树冠侵入坡顶 '+JSON.stringify(crown));
  for(const key of [D.PK.gate,...roots.map((_,i)=>D.PK.tree+i),...B.lamps.map((_,i)=>D.PK.lamp+i),B.box.pk]){
    assert(picks.has(key),season+' 缺少拾取编号 '+key);
  }
  for(const [u,v,sp,z]of roots){
    assert(D.inside(u,v,1.27,id)&&z>0&&Math.abs(z-B.floor(u,v))<.0001,'树木悬空或出界 '+[u,v,sp]);
  }
  const t2=performance.now(),cells=play.build(m),t3=performance.now();
  // 冬天低枝上的一点薄雪曾被算成一整级台阶，夏天一枝灌木也挡住溪口。
  // 保持旧取景坐标，直接把肩膀到靴底的体积放回去，并在反向行走时检查地面。
  for(const [u,v] of [[35.68,21.62],[11.74,19.24],[41.43,20.13],[15.3,3.93]]){
    const ground=B.walkZ(u,v),foot=play.surf(u,v,ground+.99).z;
    assert(Number.isFinite(foot)&&!play.bodyHits(u,v,foot+.105,7.68),
      '溪岸、瀑边站位有遮挡 '+[season,u,v,foot]);
  }
  const result={season,n,crown,waterArea:+area.toFixed(3),waterFaces:count,buildMs:Math.round(t1-t0),
    voxelMs:Math.round(t3-t2),cells,submergedLeaves,paths:route(),casts:casts(),banks:banks(),wildlife:wildlife()};
  console.log(JSON.stringify(result));cases.push(result);
}
const species=new Set();
let nearest=99,over=99,samples=0,fastest=0,last;
const frustum=B.spots.map(()=>Infinity);
for(let j=0;j<7200;j++){
  const phase=['day','dusk','night','dawn'][Math.floor(j/1800)];
  const p=B.fishPose(j/30,phase);
  assert(p.length===16,'洄游途中丢鱼');
  const smaller=phase==='day'?'minnow':phase==='night'?'yellowcat':'medaka';
  for(const [id,expected]of [['darter',5],[smaller,5],['crucian',4],['carp',2]])
    assert(p.filter(q=>q.species===id).length===expected,'洄游种类或数量异常 '+[id,phase]);
  p.forEach(({species:s,u,v,z,size,yaw},i)=>{
    species.add(s);samples++;
    const fish=PP.FISHDEX.BY[s];
    assert(fish&&PP.FISHDEX.lives(fish,'river')&&(!fish.when||fish.when===phase),'鱼群与时段或水域不匹配 '+[s,phase]);
    over=Math.min(over,z-B.floor(u,v));
    assert(D.inside(u,v,1,id)&&!B.onPier(u,v,.37)&&z<-.68&&over>1.21,'碰到桩脚、水底或水面');
    if(last){
      const dx=u-last[i].u,dy=v-last[i].v,dz=z-last[i].z;
      fastest=Math.max(fastest,Math.hypot(dx,dy,dz*.408));
      assert(dx*Math.cos(yaw)+dy*Math.sin(yaw)>0,'鱼头没有朝前');
    }
    for(let k=0;k<i;k++){
      const q=p[k],d=Math.hypot(q.u-u,q.v-v,(z-q.z)*.408);
      nearest=Math.min(nearest,d/((q.size+size)*.5));
    }
  });
  if(j%30===0)B.spots.forEach(({u,v,yaw,pitch},i)=>{
    // 投影到 78° 镜头中间的 60% 高度，只查视锥和远距剔除。是否被树枝遮挡仍需逐帧看实机。
    const f=Math.tan(39*Math.PI/180),cp=Math.cos(pitch),sp=Math.sin(pitch);
    const z=B.walkZ(u,v)+play.EYE;
    const swimming=p.filter(fish=>{
      const dx=fish.u-u,dy=fish.v-v,dz=(fish.z-z)*1.155/2.83;
      const a=Math.cos(yaw)*dx+Math.sin(yaw)*dy,b=Math.cos(yaw)*dy-Math.sin(yaw)*dx;
      const advance=a*cp+dz*sp,h=-a*sp+dz*cp;
      return Math.hypot(dx,dy,dz)<14.1&&advance>0&&Math.abs(b)<f*advance&&Math.abs(h)<.6*f*advance;
    });
    frustum[i]=Math.min(frustum[i],swimming.length);
  });
  last=p;
}
assert(nearest>1,'鱼群相遇时重叠 '+nearest);
assert(fastest<.09,'游动跳帧 '+fastest);
assert(species.has('yellowcat')&&species.has('minnow')&&species.has('darter'));
assert(frustum.every(n=>n>=3),'站位正面看不到足够多的鱼 '+frustum);
const dyn=[];
for(const [phase,u,v,z]of [['day',22.25,29.25,1.25],['night',34,26,1.25],['dawn',12,24,1.25],['day',23,23,-5.41]]){
  const o={phase,player:{u,v,z},insects:phase==='day',t:12.794};
  const n=mesh(B.dyn(new PP.g3.Mesh(),o),phase).n;
  const wet=mesh(B.dyn(new PP.g3.Mesh(),{...o,rain:.88}),phase+' rain').n;
  assert(n>2400&&(z<0?wet===n:wet>n),'雨纹或动态网格异常 '+[u,v,n,wet]);
  dyn.push({phase,u,v,z,n,wet});
}
console.log(JSON.stringify({passed:true,seasons:cases.length,species:[...species],samples,nearest,over,fastest,frustum,dyn}));
