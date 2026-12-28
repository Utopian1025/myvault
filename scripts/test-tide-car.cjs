// node scripts/test-tide-car.cjs [--worker] [--strict]
// 车厢独立图纸检查。用正式车身、转向架、活动门与时刻表，单位和进游戏时相同。
'use strict';
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {detached}=require('./surface-contact.cjs');
const {tree,box,query}=require('./nearby-triangles.cjs');
require('node:os').setPriority(16);
const {P,M,load,pet}=require('./shared-pose-fixture.cjs')();
for(const mod of ['airways','tideway','tideCar','tideRide','tideStop','tideBridge','tideModels','tideRails','tideMarks'])load(mod);
const T=P.TIDE_CAR,A=P.TIDEWAY,K=2.83/1.155,D=[-1,1];
const {sin,cos,min,max,abs,hypot,PI}=Math;
const near=(a,b,e=1e-6)=>assert(abs(a-b)<=e,a+' 与 '+b+' 不符，差 '+abs(a-b));
const result={meshes:{},routes:{},door:{},windows:{},wheels:{},loose:{},worker:{},performance:{}};
const strict=process.argv.includes('--strict');
function inspect(k,m,limit){
  const n=m.p.length/9;assert(Number.isInteger(n)&&n>0&&n<=limit,k+' 面数 '+n);
  assert.equal(m.n.length,m.p.length);assert.equal(m.c.length,m.p.length);
  assert.equal(m.w.length,m.p.length/3);assert.equal(m.m.length,m.w.length);
  for(const a of [m.p,m.n,m.c,m.w,m.m])assert(a.every(Number.isFinite));
  let x=0,y=0,z=-1,h=18,l=2;
  for(let i=0;i<m.p.length;i+=3){
    x=max(x,abs(m.p[i]));y=max(y,abs(m.p[i+1]));z=max(z,m.p[i+2]);h=min(h,m.p[i+2]);
    l=min(l,hypot(m.n[i],m.n[i+1],m.n[i+2]));
  }
  assert(l>.6&&x<=10.2&&y<=3.28&&z<=15.2&&h>=-.153,k);
  const keys=[...new Set(m.m.map(q=>q>>5))].sort();
  assert.deepEqual(keys.join(','),k.startsWith('body')?'8133,8140,8141,8142,8143,8144,8145,8146,8147':'8133');
  result.meshes[k]={faces:n,halfX:x,halfY:y,top:z,bottom:h,normal:l};
  return m;
}
const body=inspect('body',T.body(),49500),far=inspect('bodyFar',T.body({lod:1}),4700);
const mirror=inspect('reflection',T.body({lod:2}),1250);
assert(mirror.m.some(k=>(k&31)===M.MAT.glass)&&mirror.m.some(k=>(k&31)===M.MAT.glow));
const truck=inspect('truck',T.trucks(),3620),simple=inspect('truckFar',T.trucks({lod:1}),864);
const closed=inspect('motion',T.motion(),2380),remote=inspect('motionFar',T.motion({lod:1}),526);
assert.equal(T.floor,A.FLOOR);
function width(m,sign){
  let half=10;
  // 底槛上 0.06 到头顶净高 9.40 之间，含门扶手和固定窗框。
  for(let j=0;j<m.p.length;j+=9){
    const a=m.p.slice(j,j+9);
    if(max(a[1]*sign,a[4]*sign,a[7]*sign)<2.772||max(a[2],a[5],a[8])<T.floor+.06||
      min(a[2],a[5],a[8])>T.floor+9.4)continue;
    const x=min(a[0],a[3],a[6]),X=max(a[0],a[3],a[6]);
    half=min(half,max(x,-X,0));
  }
  return half*2;
}
for(const lod of [0,1])for(const sign of D){
  const opening=width(lod?far:body,sign);
  assert(opening>=3.2,'固定柱净宽只有 '+opening);
  let last=0;
  for(let j=0;j<=24;j++){
    const m=T.motion({doorSide:sign,open:j/24,t:11+j/20,distance:13.1,dir:1,lod});
    const w=width(m,sign);
    near(w,j/24*3.246);near(width(m,-sign),0);
    assert(w>=last);last=w;
  }
  result.door[lod+'/'+sign]={leaf:last,clear:min(last,opening),samples:25};
}
function lens(m,sign){
  let n=0,sum=0;
  for(let i=0;i<m.p.length;i+=3){
    if(m.p[i]*sign>9.824&&abs(m.p[i+2]-4.052)<.54){
      sum+=m.c[i+1];n++;
      assert.equal(m.m[i/3]&31,M.MAT.glow);
    }
  }
  return sum/n;
}
for(const d of D){
  const lamps=T.motion({dir:d,night:1});
  assert(lens(lamps,d)>lens(lamps,-d)*1.53,'倒车未换灯');
}
for(const side of [-1,0,1]){
  const every=new Set(),width=400;
  for(let i=-180;i<=180;i++)for(let j=-67;j<=67;j++)if(T.walkable(i/20,j/20,side))every.add(i*width+j);
  const cells=every.size;
  const q=[0];every.delete(0);
  for(const k of q)for(const d of [-1,1,-width,width])if(every.delete(k+d))q.push(k+d);
  const set=new Set(q),reached=(x,y)=>set.has(Math.round(x*20)*width+Math.round(y*20));
  assert.equal(every.size,0,'出现无法走出的角落');
  for(const {approach:a} of T.seats)assert(reached(a.x,a.y));
  for(const d of D){
    assert(reached(8.36*d,0));assert(reached(5.44*d,1.83));assert(reached(5.44*d,-1.83));
    assert(reached(0,1.95*d));assert.equal(reached(0,3.24*d),side===d);
  }
  result.routes[side]=cells;
}
// 只按纵向键，从窗前两边和门口都能贴着靠背矫正步子走到端窗。
for(const side of D)for(const dx of [-.051,.051])for(const [x0,y0] of [[0,2.01],[1.28,1.84],[5.411,1.84],[-5.411,1.84],[1.364,.51]]){
  let x=x0,y=side*y0,steps=0;
  while(abs(x)<8.4&&steps<420){
    const next=T.guideStep(x,y,x+dx,y,0);
    assert(next&&T.walkable(...next),'贴椅背无法前行 '+[x,y,dx]);
    assert(hypot(next[0]-x,next[1]-y)<=abs(dx)+1e-6&&side*next[1]>=0);
    [x,y]=next;steps++;
  }
  assert(x*dx>0&&abs(x)>=8.4&&steps<420,'绕椅背时卡住 '+[x,y,dx]);
}
function wheel(){
  let maxDrift=0,top=-Infinity,low=Infinity,n=0,web=0;
  const f=T.trucks();
  let tread=0,lip=0,inside=Infinity,outside=0;
  for(let j=0;j<f.p.length;j+=3){
    const y=abs(f.p[j+1])-T.halfGauge,z=f.p[j+2];
    if(abs(z)<1e-6){
      tread++;
      inside=min(inside,y);outside=max(outside,y);
    }
    if(z<-.001){lip++;top=max(top,y);low=min(low,z);}
  }
  assert(tread&&lip&&inside<-.069&&outside>.069);
  for(let s=0;s<=A.total;s+=.263){
    const car=A.car(s);
    for(const t of car.trucks){
      const origin=A.point(car,t.x,t.y);
      origin.yaw+=t.yaw;
      for(const x of [-1.16,1.16])for(const side of D){
        const p=A.point(origin,x,side*T.halfGauge);
        const q=A.at(s+t.x+x),[,dy]=A.local(q,p.x,p.y);
        maxDrift=max(maxDrift,abs(dy-side*T.halfGauge));
        n++;
      }
    }
  }
  assert(maxDrift<.029,'接近脱轨 '+maxDrift);
  web=-(top+.096+maxDrift);
  assert(web>.004,'轮缘穿入轨头 '+web);
  assert(inside+maxDrift<-.069&&outside-maxDrift>.069,'轮面未完全压住轨头');
  result.wheels={samples:n,maxDrift,flangeClearance:web,flangeBottom:low,inside,outside};
  const rotate=distance=>T.motion({t:1,distance,trucks:A.car(112).trucks});
  const p=rotate(0).p,q=rotate(T.radius*2*PI).p,fwd=rotate(T.radius*.277).p,back=rotate(-T.radius*.277).p;
  let rolling=0;
  for(let i=0;i<p.length;i++){
    if(p[i-i%3+2]>2.41)continue;
    near(p[i],q[i]);
    if(abs(fwd[i]-back[i])>.016)rolling++;
  }
  assert(rolling>400);
}
wheel();
// 两块车速表在前进和后退时显示相同速率，停稳后只保留指针的零刻度。
const still=T.motion({speed:0}).p,adv=T.motion({speed:8.3}).p,backward=T.motion({speed:-8.3}).p;
let moving=0;
for(let j=0;j<adv.length;j+=3){
  // 只取双端表盘上的三角针。自动牵引杆和制动闸轮按各自的活动端单独验收。
  if(abs(abs(still[j])-9.242)>1e-6||abs(still[j+1])<1.581||abs(still[j+1])>1.996||
     still[j+2]<5.485||still[j+2]>6.414)continue;
  near(adv[j+1],backward[j+1]);near(adv[j+2],backward[j+2]);
  if(abs(adv[j+1]-still[j+1])>1e-5||abs(adv[j+2]-still[j+2])>1e-5){
    near(abs(adv[j]),9.242);
    moving++;
  }
}
assert.equal(moving,6);
assert(T.motion({speed:0,lod:1}).p.every((v,i)=>v===remote.p[i]));
assert(T.motion({speed:8.3,lod:1}).p.every((v,i)=>v===remote.p[i]));
result.signs=[];
for(const st of A.stops){
  const a=T.indication(st.s,1),b=T.indication(st.s,-1);
  near(a.lit,1);near(b.lit,1);near(a.x,b.x);
  assert.equal(a.nearest,st.index);assert.equal(b.dir,-1);
  if(st.index){
    const prev=A.stops[st.index-1],z=T.indication(.5*(st.s+prev.s),1);
    near(z.x,.5*(a.x+T.indication(prev.s,1).x));
    near(z.lit,0);
  }
  result.signs.push([st.key,a.x]);
}

function clearance(){
  const triangles=[];
  for(const mesh of [body,closed]){
    const a=mesh.p;
    for(let j=0;j<a.length;j+=9)if(max(a[j+2],a[j+5],a[j+8])>5){
      triangles.push(box(a.slice(j,j+3),a.slice(j+3,j+6),a.slice(j+6,j+9)));
    }
  }
  const all=tree(triangles);
  for(const sp of ['chick','cat','albatross','polarbear']){
    const p=pet(sp);
    const ratios=[];
    for(const s of T.seats){
      const pose=T.pose(p,{...s.approach,seat:s.id,sit:1,t:4.1,pitch:-.086});
      const eye=pose.eyes;
      let clear=0,samples=0;
      for(let j=-20;j<=20;j++)for(const pitch of [-.215,-.086,0,.21]){
        const a=s.yaw+j*.035;
        const end=[eye[0]+cos(a)*25,eye[1]+sin(a)*25,eye[2]+Math.tan(pitch)*K*25];
        let hit=false;
        query(all,box(eye,end,end),()=>{hit=true;});
        if(!hit)clear++;
        if(abs(j)<=14)assert(!hit,sp+' '+s.id+' 视线被挡 '+pitch+' 角度 '+j*.035);
        samples++;
      }
      ratios.push(clear/samples);
    }
    assert(min(...ratios)>.747,'窗外视野不足 '+sp+' '+ratios);
    result.windows[sp]=ratios;
  }
}
clearance();
for(const lod of [0,1])for(const open of [0,.53,1]){
  const change=T.motion({doorSide:1,open,lod,t:2.8,distance:37.43});
  const frame=lod?far:body,w=lod?simple:truck;
  const assembled=frame.p.concat(...[-6.8,6.8].map(x=>w.p.map((v,i)=>i%3?v:x+v)),change.p);
  const free=detached(assembled,.017);
  result.loose[lod+'/'+open]=free.slice(0,12);
  if(strict)assert.equal(free.length,0,JSON.stringify(free.slice(0,8)));
}
// 把整个车抬离地面，轮子不能借两条轨道假装与车架相连。按最急弯的左右方向偏转复测。
result.bolsters=[];
for(const lod of [0,1])for(const sign of [-1,1]){
  const frame=lod?far:body,w=lod?simple:truck;
  const trucks=D.map(d=>({x:d*6.8,y:0,yaw:d*sign*.097}));
  const place=t=>{
    const c=cos(t.yaw),s=sin(t.yaw),p=[];
    for(let j=0;j<w.p.length;j+=3){
      p.push(t.x+c*w.p[j]-s*w.p[j+1],t.y+s*w.p[j]+c*w.p[j+1],w.p[j+2]);
    }
    return p;
  };
  const move=T.motion({t:2.35,distance:216.179,dir:sign,trucks,speed:sign*7.668,lod});
  const all=frame.p.concat(...trucks.map(place),move.p).map((v,i)=>i%3===2?v+1.36:v);
  const groups=detached(all,.017);
  result.bolsters.push({lod,sign,parts:groups.length,extra:groups.slice(1,5)});
  if(strict)assert.equal(groups.length,1,JSON.stringify(groups.slice(1,7)));
}
if(process.argv.includes('--worker')){
  let mesh;
  const ctx={self:{postMessage(x){mesh=x;}},console,performance,Float32Array,Uint32Array,Uint16Array,Uint8Array};
  vm.createContext(ctx);vm.runInContext(P.TIDE_MODELS.source(),ctx);
  const items=[['body',body,{}],['truck',truck,{}]];
  for(const lod of [0,1]){
    for(const i of [0,6,16,25]){
      const section=P.TIDE_RAILS.sections[i];
      items.push(['rail',P.TIDE_RAILS.mesh(section,lod),{index:section.id,lod}]);
    }
    for(const {kind,side} of P.TIDE_RAILS.marks)items.push(['mark',P.TIDEMARKS.mesh(kind,side,lod),{kind,side,lod}]);
    items.push(['body',T.body({lod}),{lod}],['truck',T.trucks({lod}),{lod}]);
  }
  for(const [part,o,options] of items){
    ctx.self.onmessage({data:{key:'tide/'+part,part,id:'home',...options}});
    assert(!mesh.error,mesh.error);
    for(const k of ['p','n','c','m','w']){
      assert(Buffer.from(new Float32Array(o[k]).buffer).equals(Buffer.from(mesh.mesh[k].buffer)),part+'/'+k);
    }
    result.worker[part+JSON.stringify(options)]=mesh.mesh.p.length/9;
  }
}
for(const lod of [0,1]){
  const times=[];
  for(let i=0;i<181;i++){
    const a=performance.now();
    T.motion({t:i/60,distance:83+i/8,doorSide:1,night:.536,open:min(1,i*.013),lod,
      trucks:[{x:-6.8,y:0,yaw:-.097},{x:6.8,y:0,yaw:.097}]});
    if(i>25)times.push(performance.now()-a);
  }
  times.sort((a,b)=>a-b);
  result.performance[lod]={n:times.length,p50:times[77],p95:times[147],avg:times.reduce((a,b)=>a+b)/times.length};
}
console.log(JSON.stringify(result,(k,v)=>typeof v==='number'?+v.toFixed(6):v));
