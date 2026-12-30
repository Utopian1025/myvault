// node scripts/test-palm-flight.cjs out [jungle|coffee|desert|beach|sea] [summer|winter]
// 默认轻量核查实际代码的多株形和 9 个飞蝶地点。给地点则单独构建整岛并核对全部棕榈实面。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const [out,id,season='summer']=process.argv.slice(2);
if(!out)throw Error('需要独立证据目录');
const ctx=vm.createContext({window:{},performance,console});
const P=require('./load-landscapes.cjs')(ctx),K=2.83/1.155;
const source=n=>fs.readFileSync(path.join(__dirname,'../renderer/js/'+n+'.js'),'utf8').replaceAll('\r','');
const palmIslands=['jungle','coffee','desert','beach','sea'];
const stats={id:id||'laboratory',season,trees:[],fronds:0,faces:0,anchored:0,breeze:0,surfaceRoots:0,rootEnd:-Infinity,maxWind:0,
  minClip:1,lowest:1,maxGreen:0,triangles:0,flights:[],passes:0,grade:{}};
function emplace(src,where,text){
  assert.equal(src.split(where).length,2,'没有找到模型的唯一取样位置 '+where);
  return src.replace(where,()=>text+where);
}
let start,fronds,dim;
P.beginPalm=(m,p,z,rad,plantain,coast,date,sd)=>{
  start=m.m.length;fronds=0;
  dim={x:p[0],y:p[1],z,h:0,r:rad,type:plantain?'banana':coast?'coconut':date?'date':'palm',sd};
};
P.finish=(m,p,h)=>{
  dim.h=h;
  dim.count=(m.m.length-start)/3;
  dim.leaves=fronds;
  assert(fronds>=11);
  stats.trees.push(dim);
  const M=P.g3.MAT;
  let base=Infinity;
  for(let j=start;j<m.m.length;j++){
    const mat=m.m[j]&31;
    assert.notEqual(mat,M.glow,'自身发光');
    if(mat===M.bark){
      assert(m.w[j]<=0,'树干或根被当作随风物');
      base=Math.min(base,m.p[j*3+2]-m.oz-p[2]);
    }
  }
  stats.lowest=Math.min(stats.lowest,base);
  assert(base<=-.46,'树干需触底，不能只靠根丝悬在地面上');
};
P.rootTip=(m,floor)=>{
  // 三角管的末圈在最后三对三角面中共享，每对的第一个三角形以末圈顶点收尾。
  for(let i=m.m.length-16;i<m.m.length;i+=6){
    const u=m.p[3*i]-m.ox,v=m.p[3*i+1]-m.oy,z=m.p[3*i+2]-m.oz;
    const gap=z-floor(u,v);
    stats.rootEnd=Math.max(stats.rootEnd,gap);
    assert(gap<=0,'根尖从地面翘起 '+JSON.stringify({u,v,z,gap}));
  }
  stats.surfaceRoots++;
};
// 切开拼成实际地表的三角网，比较时不只看叶尖。两平面高差是线性的，最小值
// 只会在叶顶点、叶边与地表网格边相交处、投影内的整格顶点出现。
function meshGap(m,j,mark){
  const p=(a,k)=>m.p[j*3+a*3+k]-(k===0?m.ox:k===1?m.oy:m.oz);
  const u=p(0,0),v=p(0,1),z=p(0,2),du=p(1,0)-u,dv=p(1,1)-v,dx=p(2,0)-u,dy=p(2,1)-v;
  const det=du*dy-dv*dx;
  if(Math.abs(det)>1e-9){
    const x0=Math.ceil(Math.min(u,u+du,u+dx)),x1=Math.max(u,u+du,u+dx);
    const y0=Math.ceil(Math.min(v,v+dv,v+dy)),y1=Math.max(v,v+dv,v+dy);
    for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++){
      const s=((x-u)*dy-(y-v)*dx)/det,t=((y-v)*du-(x-u)*dv)/det;
      if(s>0&&t>0&&s+t<1)mark(x,y,z+(p(1,2)-z)*s+(p(2,2)-z)*t);
    }
  }
  for(let a=0;a<3;a++){
    const b=(a+1)%3,x=p(a,0),y=p(a,1),z=p(a,2),i=p(b,0)-x,k=p(b,1)-y,l=p(b,2)-z;
    for(let axis=0;axis<3;axis++){
      const q=axis===0?x:axis===1?y:x-y,r=axis===0?i:axis===1?k:i-k;
      for(let n=Math.floor(Math.min(q,q+r))+1;n<Math.max(q,q+r);n++){
        const t=(n-q)/r;
        mark(x+t*i,y+t*k,z+t*l);
      }
    }
  }
}
P.frond=(m,i,top,q,r,floor,center,tier)=>{
  const N=m.m.length,points=new Map(),links=[],wind=new Map();
  const shape=stats.grade[dim.type]||={lower:Infinity,walking:Infinity,probes:0,old:[],young:[],spacing:[]};
  function mark(x,y,z){
    const gap=z-floor(x,y);
    shape.probes++;
    if(gap<shape.lower){
      shape.lower=gap;
      shape.at=[x,y,z];
    }
    if(id)shape.walking=Math.min(shape.walking,z-P.DEST.walkZ(id,x,y));
  }
  const step=[];
  for(let n=1;n<center.length;n++){
    const [x,y,z]=center[n-1],[u,v,w]=center[n];
    step.push(Math.hypot(x-u,y-v,(z-w)/K));
  }
  const length=step.reduce((s,q)=>s+q,0);
  if(tier<.115||tier>.81)(tier<.115?shape.old:shape.young).push((center.at(-1)[2]-q[2])/(K*length));
  shape.spacing.push(Math.min(...step)/Math.max(...step));
  let connected=false,held=0,released=0;
  // 所有网格小片都要和中心叶柄属于同一连通分量，强风和静止时也不能在拼接处撕开。
  function vertex(j){
    const k=j*3,name=m.p[k]+'/'+m.p[k+1]+'/'+m.p[k+2];
    const raw=m.w[j],t=raw-2097152;
    assert.equal(m.m[j]&31,P.g3.MAT.leaf);
    let w;
    if(dim.type==='banana'){
      assert(t>=0&&t<2097152&&Number.isInteger(t));
      assert.equal(t>>16&3,3);
      w=(t>>18)/64;
      assert(w<=7/64);
    }else{
      if(raw>=1048576){
        assert(raw<2097152&&Number.isInteger(raw));
        assert.equal(raw>>12&15,12);
        w=((raw-1048576)>>16)/24;
      }else w=raw-.001;
      assert(w>=0&&w<=.25);
    }
    if(points.has(name)){
      assert(Math.abs(w-wind.get(name))<1e-8,'共顶点风权不一致');
      return points.get(name);
    }
    const n=links.length;
    points.set(name,n);wind.set(name,w);links.push(n);
    const x=m.p[k]-m.ox-top[0],y=m.p[k+1]-m.oy-top[1],z=m.p[k+2]-m.oz-q[2];
    if(z<-.22&&Math.hypot(x,y)<.45*r){
      connected=true;
      assert.equal(w,0,'入鞘处滑动');
    }
    if(w===0)held++;
    if(w>.055)released++;
    stats.maxWind=Math.max(stats.maxWind,w);
    stats.maxGreen=Math.max(stats.maxGreen,m.c[k+1]);
    mark(m.p[k]-m.ox,m.p[k+1]-m.oy,m.p[k+2]-m.oz);
    const norm=Math.hypot(m.n[k],m.n[k+1],m.n[k+2]);
    assert(Math.abs(norm-1)<.0001);
    return n;
  }
  const find=k=>links[k]===k?k:links[k]=find(links[k]);
  const join=(a,b)=>{links[find(a)]=find(b);};
  for(let j=i;j<N;j+=3){
    const a=vertex(j),b=vertex(j+1),c=vertex(j+2);
    assert.notEqual(a,b);assert.notEqual(a,c);assert.notEqual(b,c);
    join(a,b);join(b,c);
    // 镂空着色没有写入普通外岛的提前深度。检查各个三角方向上的成片 UV，
    // 以真实片元边界扣除最大齿纹幅度，避免静止、远望、转身时出现悬空色片。
    meshGap(m,j,mark);
    stats.faces++;
    if(dim.type!=='banana')continue;
    const decode=n=>[((n&255)-128)/127,((n>>8)&255)/255];
    const [p,t]=decode(m.w[j]),[q,u]=decode(m.w[j+1]),[r,v]=decode(m.w[j+2]);
    for(let x=0;x<=6;x++)for(let y=0;y<=6-x;y++){
      const s=x/6,e=y/6,dx=Math.abs(p+(q-p)*s+(r-p)*e),dy=t+(u-t)*s+(v-t)*e;
      const d=Math.sin(Math.PI*dy**.836),limit=.864*d**.713-.018*d;
      stats.minClip=Math.min(stats.minClip,limit-dx);
    }
  }
  assert.equal(new Set(links.map((x,i)=>find(i))).size,1,'叶柄外有悬片');
  assert(connected&&held>=3&&released>3,'叶鞘要固定，梢端要能随风');
  stats.breeze+=released;stats.anchored+=held;stats.fronds++;fronds++;
};
let src=source('wildlands3d');
src=emplace(src,'    }\n    const top=at(1),w=m.sway,apex','      PP.rootTip(m,floor);\n');
src=emplace(src,'    const at=t=>xyz(p,a0,bend*t*t*(2.6-1.6*t),h*t,sin(t*3.14)*.2);',
  '    PP.beginPalm(m,p,p[2],rad,plantain,coast,date,sd);');
src=emplace(src,'    m.sway=w;\n  }\n  function blossom', '    PP.finish(m,p,h);\n');
src=emplace(src,'    }\n    PP.finish(m,p,h);', '      PP.frond(m,begin,top,q,rad,floor,center,tier);\n');
src=emplace(src,'        continue;\n      }\n      // 这里是一片可辨认的长叶','        PP.frond(m,begin,top,q,rad,floor,center,tier);\n');
src=emplace(src,'  (PP.geometryModules ||= {}).wildlands3d','  PP.drawPalm=palm;\n');
vm.runInContext(src,ctx,{filename:'wildlands3d.js'});
const dest=emplace(source('dest3d'),'  (PP.geometryModules ||= {}).dest3d',
  '  PP.checkFly={butterflyPath,butterfly,herds,flightWeather,residents,newResident,hAt};\n');
vm.runInContext(dest,ctx,{filename:'dest3d.js'});
if(id){
  assert(palmIslands.includes(id)||P.DEST.B[id].fauna?.includes('fly'));
  const m=P.DEST.build(id,{season,snow:season==='winter'});
  stats.triangles=m.p.length/9;
  assert(stats.triangles<=250000,id+' 超过总预算 '+stats.triangles);
  if(palmIslands.includes(id))assert(stats.trees.length>0);
  assert.equal(stats.trees.length,P.DEST.trees(id).filter(t=>t[2]==='palm').length);
  if(P.DEST.B[id].fauna?.includes('fly'))flight(id);
}else{
  for(const i of palmIslands)for(let j=0;j<9;j++){
    const floor=(u,v)=>.41*u-.35*v;
    P.drawPalm(new P.g3.Mesh(),[14,18,floor(14,18)],10+3*j,3+j*.375,j*721+23,floor,i);
  }
  flight();
}
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,stats.id+'-'+season+'.json'),JSON.stringify(stats,null,2));
console.log({trees:stats.trees.length,leaves:stats.fronds,minClip:stats.minClip,maxGreen:stats.maxGreen,maxWind:stats.maxWind,
  triangles:stats.triangles,passes:stats.passes,flights:stats.flights.length});
assert(stats.minClip>.005&&stats.maxGreen<.81&&stats.maxWind<=.25);
for(const [type,shape] of Object.entries(stats.grade)){
  if(id)assert(shape.lower>=6.9&&shape.walking>=6.6,
    JSON.stringify({id,type,at:shape.at,gap:shape.lower,walk:shape.walking}));
  if(type==='banana')continue;
  const mean=a=>a.reduce((p,q)=>p+q,0)/a.length;
  assert(shape.old.length&&shape.young.length&&mean(shape.old)<-.397&&mean(shape.young)>.31,
    type+' 老叶下垂，嫩叶直立');
  assert(mean(shape.spacing)<.78,type+' 羽片不应等距整排');
}

function flight(place){
  const {butterflyPath:plan,butterfly,herds,flightWeather,residents,newResident,hAt}=P.checkFly;
  const ids=Object.keys(P.DEST.B).filter(k=>P.DEST.B[k].fauna?.includes('fly'));
  assert.equal(ids.length,9);
  const sunny={phase:'day',season:'summer'};
  for(const id of place?[place]:ids){
    assert(flightWeather(id,sunny).insects,id);
    assert(!flightWeather(id,{...sunny,phase:'night'}).insects);
    P.env={get:()=>({fx:{storm:true}})};
    assert(!flightWeather(id,sunny).insects);
    delete P.env;
    const H=(x,y)=>hAt(id,x,y),r={id,total:0,obscured:0,pops:0,turn:0,travel:0,zStep:0,faces:0,active:0};
    for(let i=0;i<10;i++){
      let last,parked;
      for(let f=0;f<580;f++){
        const t=2+f/36;
        const a=plan(id,i,t,H,{});
        if(f&&!!a!==!!last)r.pops++;
        if(!a){r.obscured++;last=null;continue;}
        const l=P.DEST.landmark(id);
        assert(Math.abs(a.u-l.u)>5.3||Math.abs(a.v-l.v)>4.9,'建筑院墙');
        if(P.DEST.B[id].country)assert(!P.COUNTRY3D.solid(id,a.u,a.v,.32),'进入农具');
        for(const [x,y] of P.DEST.trees(id))assert((a.u-x)**2+(a.v-y)**2>.839**2,'树干');
        r.total++;
        if(last){
          const v=a.angle-last.angle;
          r.turn=Math.max(r.turn,Math.abs(Math.atan2(Math.sin(v),Math.cos(v))));
          r.travel=Math.max(r.travel,Math.hypot(a.u-last.u,a.v-last.v));
          r.zStep=Math.max(r.zStep,Math.abs(a.z-last.z));
        }
        if(f%13===0){
          const m=new P.g3.Mesh();
          m.pk(P.g3.PICK_THROUGH);butterfly(m,i,a);
          r.faces=Math.max(r.faces,m.m.length/3);
          assert(m.m.every(q=>q===P.g3.PICK_THROUGH*32+P.g3.MAT.flat));
          assert(m.n.every(Number.isFinite)&&m.p.every(Number.isFinite));
          const at=plan(id,i,t,H,{player:{u:a.u,v:a.v,z:H(a.u,a.v)}});
          const observer=new P.g3.Mesh();butterfly(observer,i,at);
          const eye=H(a.u,a.v)+4.31;
          for(let j=2;j<observer.p.length;j+=3)assert(observer.p[j]-eye>.38,id+' 近人飞蝶贴眼');
          stats.passes++;
        }
        last=a;
        if(!parked){parked=true;r.active++;}
      }
    }
    assert(r.total>0&&r.active>=8&&r.pops===0&&r.turn<.08&&r.travel<.032&&r.zStep<.127&&r.faces<=68,JSON.stringify(r));
    stats.flights.push(r);
  }
  if(place&&place!=='jungle')return;
  const id='jungle',floor=(x,y)=>hAt(id,x,y),[species,h]=residents[id][0];
  assert.equal(species,'tiger');
  const tiger=newResident(id,0,species,h);
  const row=stats.encounter={tested:0,near:0,gap:Infinity,maxStep:0};
  const {u:x,v:y}=plan(id,6,1,floor,{});
  herds.set(id,[tiger]);
  let last;
  for(let f=0;f<864;f++){
    const t=f/36;
    tiger.u=x-3.6+.388*t;tiger.v=y+.45*Math.sin(t*.573);tiger.yaw=t*.128;
    const a=plan(id,6,t,floor,{});
    assert(a);
    if(last)row.maxStep=Math.max(row.maxStep,Math.abs(a.z-last.z));
    last=a;
    const m=new P.g3.Mesh(),base=tiger.floor(tiger.u,tiger.v);
    butterfly(m,6,a);
    const c=Math.cos(tiger.yaw),s=Math.sin(tiger.yaw);
    for(let j=0;j<m.p.length;j+=3){
      const x=m.p[j]-tiger.u,y=m.p[j+1]-tiger.v;
      const front=x*c+y*s,side=Math.abs(y*c-x*s);
      row.tested++;
      if(front< -tiger.back||front>tiger.front||side>tiger.side)continue;
      row.gap=Math.min(row.gap,m.p[j+2]-base-h);
      row.near++;
    }
  }
  assert(row.near>0&&row.gap>.49&&row.maxStep<.18,JSON.stringify(row));
  herds.delete(id);
}
