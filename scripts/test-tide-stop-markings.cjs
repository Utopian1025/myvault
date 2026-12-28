// node scripts/test-tide-stop-markings.cjs
// 跟踪 collect 真正传给渲染器的灯位，检查灯芯、风旗、桥侧轮廓与接缝。段外列车与钢轨由其他脚本测试，本项将 WebGL 上传替为内存网格。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const P={TIDE_RAILS:{sections:[],marks:[]}},ctx=vm.createContext({window:{PP:P},performance});
for(const name of ['isle3d','airways','tideway','tideStop','tideBridge','tideMarks','tideTrack']){
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../renderer/js/'+name+'.js'),'utf8'),ctx);
}
const {g3:G,TIDEWAY:T,TIDE_TRACK:R}=P,{MAT:M}=G;
let serial=0,freed=0,bulbs=0,worst=0,cloth=0,corners=0,fixedSeams=0;
G.upload=(mesh,stream)=>{if(stream)stream.mesh=mesh;return stream||{mesh,count:mesh.p.length/3,serial:++serial};};
G.generation=()=>1;G.lost=()=>false;G.release=()=>freed++;
const fix=v=>+v.toFixed(6),turns=[];
function wick(batch,tag){
  const {mesh:{m,p},site:{bulbs:lamps}}=batch;
  assert.equal(lamps.length,8,tag+' 两盏灯');
  for(let i=0;i<8;i+=4){
    const [x,y,z,r]=lamps.slice(i,i+4),point=[0,0,0];
    assert(r>0&&r<3);
    let n=0;
    for(let k=0;k<m.length;k++){
      if((m[k]&31)!==M.glow)continue;
      const u=p[3*k],v=p[3*k+1],h=p[3*k+2];
      if(Math.hypot(u-x,v-y,(h-z)/T.K)>.42)continue;
      point[0]+=u;point[1]+=v;point[2]+=h;n++;
    }
    assert(n>=6,tag+' 漏灯芯 '+[x,y,z]);
    const error=Math.hypot(point[0]/n-x,point[1]/n-y,point[2]/n-z);
    assert(error<.002,tag+' 灯光偏位 '+[x,y,z,error]);
    worst=Math.max(worst,error);bulbs++;
  }
}
function seams(mesh,tag,type,ht=0){
  const {p,m,w}=mesh,found=new Map();
  for(let j=0;j<m.length;j+=3){
    if((m[j]&31)!==type||p[j*3+2]<ht||Math.max(w[j],w[j+1],w[j+2])<=0)continue;
    cloth++;
    for(let i=j;i<j+3;i++){
      const key=p.slice(3*i,3*i+3).map(fix).join('|');
      if(found.has(key))assert(Math.abs(found.get(key)-w[i])<1e-6,tag+' 顶点风权不同 '+key);
      else found.set(key,w[i]);
    }
  }
  const locked=[...found.values()].filter(v=>v===0).length;
  assert(locked>=2,tag+' 旗根没有固定');
  assert(Math.max(...found.values())>.094,tag+' 没有起伏');
  corners+=found.size;fixedSeams+=locked;
}
// 直线段投影最近点，整条弯桥按实际折线测。把满风时顶点水平位移的上界一并算入。
function width(st,mesh){
  const line=st.path.map(v=>T.local(st,v.x,v.y)),parts=[];
  for(let i=1;i<line.length;i++){
    const [u,v]=line[i-1],x=line[i][0]-u,y=line[i][1]-v;
    parts.push([u,v,x,y,1/(x*x+y*y)]);
  }
  const {p,w}=mesh;
  let edge=0;
  const seen=new Set();
  for(let i=0;i<w.length;i++){
    const x=p[3*i],y=p[3*i+1],wind=Math.max(0,w[i])*.23*Math.hypot(1,.8);
    const key=[fix(x),fix(y),fix(wind)].join('|');
    if(seen.has(key))continue;
    seen.add(key);
    let q=1e6;
    for(const [u,v,a,b,k] of parts){
      const t=Math.max(0,Math.min(1,((x-u)*a+(y-v)*b)*k));
      q=Math.min(q,(x-u-a*t)**2+(y-v-b*t)**2);
    }
    edge=Math.max(edge,Math.sqrt(q)+wind);
  }
  assert(edge<=2.4,st.key+' 桥宽越界 '+edge);
  return fix(edge);
}
for(const st of T.stops){
  const {x,y,z,key,flat,height}=st,row={key};
  for(const [distance,stage] of [[0,'deck'],[88,'distant'],...(flat?[]:[[0,'moving']])]){
    const host=stage==='moving'?{st,hoist:{z:(T.FLOOR+height)*.5,topOpen:0,bottomOpen:0}}:null;
    const eye=[x,y,z+height+distance*T.K];
    const scene=[];
    R.collect(scene,{x,y,h:z},{season:'spring',eye,host});
    const local=scene.filter(q=>Math.hypot(q.site.x-24,q.site.y-24)<.01);
    const clock=key==='metro'&&!distance,expected=flat||distance?2:3;
    assert.equal(local.length,expected+Number(clock),key+' 站房批次');
    const sources=local.filter(batch=>batch.site.bulbs);
    assert.equal(sources.length,expected,key+' 灯光批次');
    if(clock){
      const d=local[2];
      assert(!d.site.bulbs&&d.mesh.p.length===P.TIDESTOP.hands(st.side,0).p.length);
    }
    for(const batch of sources)wick(batch,key+' '+stage);
    if(host)continue;
    const [bridge,station]=local;
    row[stage]=width(st,bridge.mesh);
    seams(bridge.mesh,key+' 入口旗',M.flat);
    if(key==='beach')seams(station.mesh,key+' 挑桅',M.cloth,15);
  }
  turns.push(row);
  R.reset();
}
for(const side of [-1,1])for(const lod of [0,1]){
  const mesh=P.TIDEMARKS.mesh('sound',side,lod);
  seams(mesh,'浮钟',M.cloth);
  const {p,w}=mesh;
  for(let i=0;i<w.length;i++)assert(Math.hypot(p[3*i],p[3*i+1])+Math.max(0,w[i])*.23*Math.hypot(1,.8)<1.28);
}
assert.equal(serial,freed,'跨站清理未归还全部网格');
console.log(JSON.stringify({bulbs,worst:fix(worst),cloth,corners,fixedSeams,serial,freed,turns}));
