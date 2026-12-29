// node scripts/test-stool.cjs  — 不开浏览器、不读取存档。量餐凳结构与独立靠背椅，另用 test-table-service 检查全身。
'use strict';
const assert=require('node:assert/strict');
const {P}=require('./isolated-castle.cjs')(),F=P.FURN,f=F.fixed,M=P.g3.MAT,FIX=P.FORT.FIX;
const spots=FIX.find(q=>q.id===143).chairs,ground=P.FORT.Z[1];
assert.equal(spots.length,6);assert.equal(new Set(spots.map(s=>s.u+' '+s.v)).size,6);
function sample(kind,rotation,i) {
  const g=new P.g3.Mesh(),t=new F.TM(g,37,24,rotation,ground);
  g.pk(143);f[kind](t,i);g.pk(0);
  const foot=new Set(),raw=g.p;
  let zmax=-Infinity,hard=-Infinity,zmin=Infinity,wide=0,center=-Infinity,linen=0,edge=0;
  assert.equal(raw.length%9,0);assert.equal(raw.length,3*g.m.length);
  for(let j=0;j<raw.length;j+=3) {
    const u=raw[j]-37,v=raw[j+1]-24,z=raw[j+2]-ground;
    assert(Number.isFinite(u+v+z));
    wide=Math.max(wide,Math.abs(u),Math.abs(v));
    zmax=Math.max(z,zmax);zmin=Math.min(z,zmin);
    if(z<.00001)foot.add((u<0?'-':'+')+(v<0?'-':'+'));
    const m=g.m[j/3];assert.equal(m>>5,143);
    if(m%32!==M.cloth){hard=Math.max(hard,z);continue;}
    linen++;
    if(Math.abs(u)+Math.abs(v)<1e-7)center=Math.max(center,z);
    if(Math.abs(u)>.385||Math.abs(v)>.385)edge++;
  }
  assert.equal(foot.size,4);
  assert(Math.abs(zmin)<1e-7);
  assert((kind!=='mealStool'||center>1.80)&&linen>360&&edge>24);
  return {kind,faces:raw.length/9,zmax,hard,wide,center,linen};
}
const results=[];
for(const [i,s] of spots.entries()){
  const old=sample('mealChair',s.yaw===0?3:1,i%3);
  assert(old.zmax>3.4&&old.hard>3.4,'独立靠背椅不得被换成餐凳');
  const q=sample('mealStool',s.yaw===0?3:1,i%3);
  assert.equal(q.zmax,q.center);
  assert(Math.abs(q.zmax+ground-s.z)<1e-7&&q.hard<=1.638);
  assert(q.wide<=.45&&q.wide>.43);
  assert(q.faces<old.faces,'低凳不得比完整靠背椅更重 '+q.faces+'/'+old.faces);
  for(const t of spots)if(s!==t)assert(Math.hypot(s.u-t.u,s.v-t.v)>.30+2*q.wide);
  results.push({stool:q.faces,chair:old.faces,top:q.zmax,frame:q.hard,spare:q.wide});
}
for(let r=0;r<4;r++){
  const q=sample('mealStool',r,0);
  assert.equal(q.faces,results[0].stool);assert.equal(q.center,results[0].top);
}
console.log({pass:true,seats:results.length,one:results[0],saved:results.reduce((a,v)=>a+v.chair-v.stool,0)});

// 从坐垫的实际三角面插值，避免用椅子名义高度掩盖臀、衣摆与坐垫之间的缝隙。
if(process.argv.includes('--sit')){
  const {P:Q,pet,make}=require('./inspect-traveler.cjs')();
  const all=Object.keys(Q.SPECIES),pr=FIX.find(m=>m.id===143),K=2.83/1.155;
  const cushion=spots.map((spot,i)=>{
    const m=new P.g3.Mesh();
    f.mealStool(new F.TM(m,0,0,i<3?3:1,ground),i%3);
    const list=[];
    for(let j=0;j<m.p.length;j+=9){
      if(m.m[j/3]%32!==M.cloth)continue;
      const [x,y,z,a,b,c,d,e,top]=m.p.slice(j,j+9);
      const det=(b-e)*(x-d)+(d-a)*(y-e);
      if(Math.abs(det)<1e-8)continue;
      list.push({x,y,z,a,b,c,d,e,f:top,det});
    }
    return (u,v)=>{
      let height=-Infinity;
      for(const {x,y,z,a,b,c,d,e,f,det} of list){
        const A=((b-e)*(u-d)+(d-a)*(v-e))/det,B=((e-y)*(u-d)+(x-d)*(v-e))/det;
        if(A<-.00001||B<-.00001||A+B>1.00001)continue;
        height=Math.max(height,A*z+B*c+(1-A-B)*f);
      }
      return height;
    };
  });
  const measured=[];
  for(const [j,id] of all.entries()){
    const i=j%6,spot=spots[i],p=pet(id),[u,v]=Q.HEARTH.diningSeat(pr,spot).at;
    const h={pr,kind:'dine',meal:true,seat:true,chair:[spot.u,spot.v,spot.z],
      at:[u,v,ground],face:spot.yaw,yaw:spot.yaw,pitch:-.29,t:2.2,state:'plate',time:1.1,dish:'d_grapejuice'};
    const {frame:g}=make({p,q:{u,v,z:ground,lv:1},yaw:h.yaw,pitch:h.pitch,hearth:h},{t:2.6});
    const skin=Q.FOLK_BODY.clothPose(g),a=skin.P,t=skin.t,c=Math.cos(g.yaw),s=Math.sin(g.yaw);
    let hip=Infinity,shoe=Infinity,kneecap=Infinity,below=0;
    for(let b=0;b<a.length;b+=3){
      const slot=t.slots[t.muscle[b/3]],isHip=slot==='pelvis',isLeg=/^(boot|leg|thigh)/.test(slot);
      if(!isHip&&!isLeg)continue;
      const x=g.origin[0]-spot.u+(c*a[b]-s*a[b+1])/K;
      const y=g.origin[1]-spot.v+(s*a[b]+c*a[b+1])/K;
      const z=g.origin[2]+a[b+2],gap=z-cushion[i](x,y);
      if(isHip)hip=Math.min(hip,gap);
      if(isLeg&&z<spot.z-.007){
        below++;
        kneecap=Math.min(kneecap,(c*x+s*y-.449)*K);
      }
      if(slot.startsWith('boot'))shoe=Math.min(shoe,z-ground);
    }
    measured.push({id,i,hip,shoe,kneecap,below});
  }
  const range=key=>measured.map(t=>[t[key],t.id]).sort((a,b)=>a[0]-b[0]).filter((_,i)=>!i||i===all.length-1);
  console.log({sit:measured.length,hip:range('hip'),clear:range('kneecap'),shoe:range('shoe'),low:range('below')});
  for(const q of measured){
    assert(q.hip>=-.051&&q.hip<.051,'臀部离垫或穿垫 '+JSON.stringify(q));
    assert(q.below>0&&q.kneecap>.015&&q.shoe>=-.005,'靴子或膝盖被挡 '+JSON.stringify(q));
  }
}
