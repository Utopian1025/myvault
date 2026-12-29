// node scripts/test-gate-instrument.cjs
// 装置从实模型展开。沿自身旋转轴测外廓，归位从石桥上看旗。绝不读取用户的目的地或存档。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {P,context,load}=require('./isolated-castle.cjs')();
load('js/fort',s=>s.replace('PP.FORT = {','PP.FORT = {gateDyn,starPortico,'));
for(const n of ['globe','doorway','wildlands3d','vellora','metroTerrain','metro3d','brook3d','gateCrown3d','dest3d'])load('js/'+n);
const {g3:{Mesh,MAT:M},FORT:F,GLOBE:W}=P,G=F.GATEI;
const script=fs.readFileSync(path.resolve(__dirname,'../renderer/js/island.js'),'utf8');
const state=vm.runInContext('(function(PP,S,U,performance,Math,setTimeout,clearTimeout){'+
  script.slice(script.indexOf('const gs = { open:'),script.indexOf('function doorPush(home)'))+
  ';return {gs,gateState,leverPull,gateCue,settleSpin,cancelSpin};})',context);
P.ui={toast(){}};P.save={soon(){}};
const S=P.G.save.settings;
const newState=()=>{
  let timer;
  const c=state(P,()=>S,P.U,{now:()=>5000},Object.assign(Object.create(Math),{random:()=>.263}),
    (f,ms)=>{timer=f;return 10;},()=>timer=null);
  return {...c,commit:()=>timer(),old:()=>timer};
};
const gl=F.PK.globe,L=F.PK.lever,base=G.z,cz=base+5.35,K=2.45;
const GA=Math.atan2(G.front[1]-G.globe[1],G.front[0]-G.globe[0]);
const w=[Math.cos(GA),Math.sin(GA)];

const report={};let far=0,points=0,active=0,same=0,worst=1,intersect=0,ring=0,samples=0;
const instrument=new Mesh();F.starPortico(instrument,G,false);
const decor=instrument.m.filter(a=>a>>5===gl).length/3,lever=instrument.m.filter(a=>a>>5===L).length/3;
const pt=(m,i)=>[m.p[i]-G.globe[0],m.p[i+1]-G.globe[1],(m.p[i+2]-cz)/K];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
function closest(a,b,c){
  const l=sub(b,a),r=sub(c,a),u=dot(l,l),v=dot(l,r),w=dot(r,r);
  const x=dot(l,a),y=dot(r,a),det=u*w-v*v;
  const edge=(q,t)=>{
    const e=sub(t,q);
    const s=Math.min(1,Math.max(0,-dot(q,e)/(dot(e,e)||1)));
    return Math.hypot(...q.map((p,i)=>p+e[i]*s));
  };
  if(det>1e-16){
    const s=(v*y-w*x)/det,t=(v*x-u*y)/det;
    if(s>=0&&t>=0&&s+t<=1)return Math.hypot(...a.map((p,i)=>p+s*l[i]+t*r[i]));
  }
  return Math.min(edge(a,b),edge(b,c),edge(c,a));
}
let minCase=2,axle=0,hubGap=1,handGap=1,leverTags=0,standing=0,invalid=0;
for(let i=0;i<instrument.m.length;i+=3){
  if(instrument.m[i]>>5!==gl)continue;
  const coords=[0,3,6].map(j=>pt(instrument,3*i+j));
  const d=closest(...coords);
  if(coords.every(a=>Math.hypot(a[0],a[1])<.112&&Math.abs(a[2])>.955)){axle++;continue;}
  standing++;minCase=Math.min(minCase,d);
  if(d<1.115)ring++;
}
const putOrb=W.putOrb;
// 比对真实绘制的两条路径。球面两侧同一接缝拥有不同的印版坐标，但转动后的空间点和光照方向必须一致。
const chartCheck={faces:0,runs:0,lit:0,edge:0,offset:0};
const globe=new Mesh();
const turns=[0,.143,GA,GA,-GA,Math.PI*2];
let template;
for(const angle of turns){
  const u=G.globe[0],v=G.globe[1];
  const plain=new Mesh();plain.pk(gl);putOrb(plain,u,v,cz,angle);
  globe.pk(gl);let captured=false;
  globe.capturePet=(t,p,n,pk)=>{
    const {I,M,windingDepth:uv}=t;
    if(template)assert.equal(t,template);
    template=t;
    assert.equal(I.length/3,6888);assert.equal(I.length,plain.w.length);
    const spans=[0,0];
    for(let k=0;k<I.length;k++){
      const id=I[k],j=id*3;
      const code=-uv[id]-458752,face=code>>16,a=code&255,b=(code>>8)&255;
      assert.equal(plain.m[k],pk+M[Math.floor(k/3)]);
      assert.equal(plain.w[k],uv[id]);assert.equal(pk,32*gl);assert.equal(plain.m[k]%32,11);
      assert.ok((face===1||face===2)&&a>=2&&a<=254&&b>=2&&b<=254);spans[face-1]++;
      // 极点不共用经线，但必须贴球。顶点的纹理经纬度直接映回旋转后的球坐标。
      const lon=(face-2)*Math.PI+(a-2)*Math.PI/252+angle,lat=(128-b)*Math.PI/252;
      const dir=[Math.cos(lat)*Math.cos(lon),Math.cos(lat)*Math.sin(lon),Math.sin(lat)];
      const q=pt(plain,k*3);
      for(let ax=0;ax<3;ax++){
        assert.equal(p[j+ax],plain.p[k*3+ax]);assert.equal(n[j+ax],plain.n[k*3+ax]);
        chartCheck.offset=Math.max(chartCheck.offset,Math.abs(q[ax]-dir[ax]),Math.abs(n[j+ax]-dir[ax]));
      }
      if(k%3){
        const prev=-uv[I[k-k%3]]-458752;
        assert.equal(face,prev>>16);assert.ok(Math.abs(a-(prev&255))<=6&&Math.abs(b-((prev>>8)&255))<=6);
      }
      if(a===2||a===254)chartCheck.edge++;
      chartCheck.lit++;
    }
    assert.equal(spans[0],spans[1]);chartCheck.faces=I.length/3;chartCheck.runs++;
    captured=true;return true;
  };
  putOrb(globe,u,v,cz,angle);assert.ok(captured);
}
assert.ok(chartCheck.offset<4e-6&&chartCheck.edge>0);report.chart=chartCheck;
W.putOrb=()=>{};
for(const id of W.gatePins()){
  S.gateSel=id;
  const {rot}=newState().gateState(10000),lon=W.GEO[id][1]*Math.PI/180+rot;
  worst=Math.min(worst,Math.cos(lon-GA));
  for(let step=0;step<72;step++){
    const m=new Mesh();
    F.gateDyn(m,{gate:{sel:id,remote:true,rot:rot+step*Math.PI/36,lever:step/71}});
    let visible=0;
    for(let i=0;i<m.m.length;i++){
      const j=i*3;
      if(m.m[i]>>5===L){
        const X=m.p[j]-G.lever[0],Y=m.p[j+1]-G.lever[1],z=m.p[j+2]-base;
        const inside=Math.abs(X*Math.cos(G.outward)+Y*Math.sin(G.outward));
        const off=Math.abs(Y*Math.cos(G.outward)-X*Math.sin(G.outward));
        handGap=Math.min(handGap,z-3.335);
        if(z<3.951&&inside<.249)hubGap=Math.min(hubGap,.218-off);
        leverTags++;
        continue;
      }
      if(m.m[i]>>5!==gl){invalid++;continue;}
      const x=m.p[j]-G.globe[0],y=m.p[j+1]-G.globe[1],z=(m.p[j+2]-cz)/K;
      const d=Math.hypot(x,y,z);
      far=Math.max(far,d);points++;
      if(d>=minCase||Math.hypot(x,y)<.112)intersect++;
      if(m.m[i]%32===M.cloth){
        active++;
        if(x*w[0]+y*w[1]>0)visible++;
      }
    }
    if(!step&&visible)same++;
    samples++;
  }
}
W.putOrb=putOrb;
Object.assign(report,{decor,lever,angle:GA*180/Math.PI,standing,ring,minCase,axle,far,points,active,worst,same,intersect,samples,
  leverTags,handGap,hubGap,invalid});
console.log(report);
assert.ok(axle>0&&standing>400&&minCase-far>.017&&far<1.105);
assert.equal(ring+intersect+invalid,0);
assert.equal(same,18);assert.ok(worst>.9999&&active>=samples*12);
assert.ok(hubGap>.073&&handGap>.063&&leverTags>=samples*130);
// 同一帧重复调用不许多走。主动按、随机、减弱动作、重抽与停靠，入口方位完全一致。
const standard=[];
let checks=0;
for(const hz of [60,10,24,30,144]){
  S.gateSel='forest';
  const g=newState();
  g.gateState(3000);g.leverPull();
  let frame=0,j=0;
  for(const t of [0,69,150,315,350,397,524,698,700,916,1703,2000,2017,2245,2399,2400,2409,3273]){
    while((frame+1)*1000/hz<t)g.gateState(5000+(++frame)*1000/hz);
    if(t===2000)g.commit();
    const a=g.gateState(5000+t);
    assert.deepEqual(g.gateState(5000+t),a,'同帧多次取景 '+t);
    if(hz===60)standard.push(a);
    else assert.deepEqual(a,standard[j],'帧率改变了旅行进度 '+hz+'/'+t);
    assert.equal(a.moving,t<2400);
    assert.equal(a.sel==='forest',t<2000);
    j++;checks++;
  }
}
S.gateSel=null;
const k=newState();
k.leverPull();const first=k.gs.spin.id;
assert.ok(first&&first!=='forest'&&k.gateCue(false).includes('揭晓'));
k.settleSpin(false);assert.equal(S.gateSel,first);
const stale=newState();stale.leverPull();
const old=stale.old();
stale.cancelSpin();S.gateSel='garden';
old();assert.equal(stale.gateState(7900).sel,'garden');
assert.equal(stale.gs.spinUntil,0);
S.reduceMotion=true;S.gateSel='garden';
const quiet=newState();quiet.leverPull();const scene=quiet.gateState(5001);
assert.equal(quiet.gs.spin,null);
assert.ok(!scene.moving&&!scene.lever&&scene.sel!=='garden');
S.reduceMotion=false;
console.log('固定时钟',checks,'重复取景、即时揭晓、取消及减动切换通过');
