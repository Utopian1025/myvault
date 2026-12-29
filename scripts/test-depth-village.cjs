// node scripts/test-depth-village.cjs OUT [--dense]
// 测量真实棚架外沿和拣料场，不依赖存档。只记录造型前后索引，绕行取实际碰撞。
'use strict';
const fs=require('node:fs'),path=require('node:path'),{strict:assert}=require('node:assert');
const {P,load}=require('./inspect-traveler.cjs')();
for(const mod of ['fort_city','botany','depthEco','watershed','depthLand','depthRelief','depthLinks',
  'depthMap','depthCache','depthHearth','depthWind','depthWalk','depthAir'])load(mod);
const {abs,min,max,hypot,sin,cos,tan,PI}=Math;
const folder=process.argv[2],dense=process.argv.includes('--dense');
const G=P.g3,E=P.DEPTH_ECO,D=P.DEPTH_LAND,W=P.DEPTH_WALK,A=P.DEPTH_LINKS,H=P.DEPTH_HEARTH;
const test={dense,issues:[],failed:0},began=performance.now();
function check(ok,...detail){if(!ok){test.failed++;if(test.issues.length<13)test.issues.push(detail);}}
load('depthLight');
const patches=[],beds=[];
const code=P.geometryModules.depthHearth.toString()
  .replace('m.quad(a[k],a[n],seam[n],seam[k],c,M.stone);','beds.push(m.p.length);$&')
  .replace('}else m.quad(a[k],a[n],b[n],b[k],c,M.stone);','}else {beds.push(m.p.length);m.quad(a[k],a[n],b[n],b[k],c,M.stone);}')
  .replace('const rack={slot,x,y,rx,ry,job,q,a:yard.a,h};','const begin=m.p.length/9,first=L.solids.length;$&')
  .replace('work.push(rack);','$& taps.push({begin,end:m.p.length/9,first,rack,limit:L.solids.length});')
  .replace('P.DEPTH_HEARTH={build,dyn','P.DEPTH_HEARTH={yardFuel,build,dyn');
new Function('window','taps','beds','('+code+')()')({PP:P},patches,beds);
const L=D.level('hearth'),H2=P.DEPTH_HEARTH;
const m=new G.Mesh();
P.DEPTH_ART.surface(new G.Mesh(),L);
const data=H2.build(m,L),sites=data.bays,N=dense?32:11;
check(sites.length===6&&patches.length===6&&beds.length===144,'受力台及支承数量错误',sites,beds.length);
check(data.yards.length===7&&!sites.find(x=>x.slot===0),'入口前不应堆料');
const shot=P.DEPTH_LIGHT.apply({},L,L.start,{}).vale.sheds;
check(shot.length===124&&Array.from(shot.slice(80,84)).every(v=>v===1e4),'入口出现旧投影');
const stats=test.stages={materials:[],anchors:0,contacts:0,clear:1e5,pin:1e5,room:1e5,margin:1e5,missing:0,bound:0,triangles:0};
const fuel=test.fuel={states:0,cords:0,};
const sweep=test.steps={routes:0,samples:0,blocked:0};
const loadAt=(rack,x,y)=>[rack.q[0]-sin(rack.a)*x+cos(rack.a)*y,rack.q[1]+cos(rack.a)*x+sin(rack.a)*y];
const pair=(p,q)=>hypot(p[0]-q[0],p[1]-q[1]);
for(const {begin,end,first,limit,rack} of patches){
  const parts=L.solids.slice(first,limit);
  stats.triangles+=end-begin;
  const {slot,rx,ry,q,job}=rack,{p,a}=data.yards[slot];
  const [bx,by,sx,sy]=shot.slice(80+4*slot,84+4*slot);
  check(abs(bx-rack.x)+abs(by-rack.y)+abs(sx-rx)+abs(sy-ry)<.000002,'台面投影与实际位置不同',slot);
  const source=job==='firing'?'bisque':job==='skid'?'pack':'vat';
  check(data.yards[slot].job===source,'工序归属错误',slot,job);
  check(parts.length===4,'遗漏承台占地',slot);
  stats.materials.push({slot,job,triangles:end-begin});
  const support=pt=>{
    const gap=max(...parts.map(s=>s.r-hypot(pt[0]-s.u,pt[1]-s.v)));
    stats.margin=min(stats.margin,gap);stats.contacts++;
    if(gap<-.001)stats.missing++;
    if(!parts.some(s=>s.z-.001<pt[2]&&s.z+s.h+.001>pt[2]))stats.bound++;
    const [x,y,z]=pt;
    stats.clear=min(stats.clear,L.clear(x,y));
    stats.pin=min(stats.pin,...L.pins.map(p=>pair([p.u,p.v],pt)));
    stats.room=min(stats.room,L.roof(x,y)-z);
    const local=hypot(x-p[0],y-p[1]);
    check(local<8&&data.yards.findIndex(yard=>hypot(x-yard.p[0],y-yard.p[1])<8)===slot,'台座的木纹轴切入邻房',slot,pt,local);
    check(L.ground(x,y)!=null&&L.water(x,y)==null,'旧料台悬空或跨水',slot,pt);
  };
  for(let i=begin*9;i<end*9;i+=3)support(m.p.slice(i,i+3));
  for(let pad=0;pad<6;pad++)for(let j=0;j<4;j++){
    const s=beds[patches.findIndex(o=>o.rack===rack)*24+pad*4+j];
    for(let n=0;n<=N;n++){
      const p0=m.p.slice(s,s+3).map((q,k)=>q+(m.p[s+3+k]-q)*n/N);
      check(L.ground(...p0)-p0[2]>.177,'垫石露底',slot,pad,p0,L.ground(...p0));
      stats.anchors++;
    }
  }
  for(let n=0;n<4;n++){
    const frame=loadAt(rack,n%2?rx*.614:-rx*.614,n>1?ry*.674:-ry*.674);
    check(W.hits(L,...frame,L.ground(...frame)),'脚下穿入料台',slot,frame);
  }
  // 从工作台外沿跨回有路灯的旧路。须确实可站、可掉头，验证所有实物组合。
  const side=Math.sign(bx);
  const pos=(x,y)=>({u:p[0]-sin(a)*x+cos(a)*y,v:p[1]+cos(a)*x+sin(a)*y});
  const path=[pos(bx,by+3.324),pos(side*4.38,3.553),pos(side*2.42,3.052),pos(.0,3.196),pos(.0,.871)];
  let prev;
  for(let i=1;i<path.length;i++)for(let k=0;k<=N;k++){
    const c=path[i-1],d=path[i],r={u:c.u+(d.u-c.u)*k/N,v:c.v+(d.v-c.v)*k/N};
    if(prev&&(!W.canStep(L,r,prev)||!W.canStep(L,prev,r))){
      sweep.blocked++;check(false,'料台至工棚双向不通',slot,i,k,r);
    }
    prev=r;sweep.samples++;
  }
  sweep.routes++;
  if(job!=='firing')continue;
  const cold=structuredClone(rack);
  for(let step=0;step<=10;step++){
    const b=new G.Mesh();
    H2.yardFuel(b,{bays:[cold]},cold.q,{fuel:step*.1},()=>300);
    check(b.m.length===step*20*3,'柴架与余柴不同步',slot,step,b.m.length);
    let lower=9e4;
    const points=[];
    for(let i=0;i<b.p.length;i+=3){
      const p0=b.p.slice(i,i+3);
      lower=min(lower,p0[2]);support(p0);
      (points[Math.floor(i/180)]??=[]).push(p0);
    }
    if(step)check(abs(lower-(q[2]+rack.h-.004))<.000001,'底柴脱离木架',step);
    for(let i=4;i<points.length;i++){
      let tap=0;
      for(let j=0;j<i;j++){
        // 横截面吻合，柴头长短交错。
        const same=points[i].some(p=>points[j].some(v=>
          abs((p[0]-v[0])*sin(a)-(p[1]-v[1])*cos(a))<.000001&&abs(p[2]-v[2])<.000001));
        if(same)tap++;
      }
      check(tap>=2,'上层柴未搭满两个支点',slot,step,i,tap);
    }
    fuel.states++;fuel.cords+=step;
  }
}
check(stats.missing===0&&stats.bound===0&&stats.margin>=-.001,'料台外形越过实体',stats);
check(stats.clear>3.25&&stats.pin>4.815&&stats.room>12.8&&stats.anchors===24*(N+1)*6,'外侧余量过小',stats);
check(fuel.states===22&&fuel.cords===110,'柴垛空满状态遗漏');
const b=new G.Mesh();H2.build(b,L);
check(m.p.length===b.p.length&&m.p.every((v,k)=>v===b.p[k])&&m.w.every((v,k)=>v===b.w[k]),'热重载改变了实面');
test.ms=performance.now()-began;test.ok=test.failed===0;
fs.mkdirSync(folder,{recursive:true});
fs.writeFileSync(path.join(folder,'village.json'),JSON.stringify(test,null,2));
console.log(JSON.stringify({ms:test.ms,memory:process.resourceUsage().maxRSS/1024,sweep,fuel,stats,failed:test.failed,issue:test.issues[0]}));
assert(test.ok,'请核对 village.json');
