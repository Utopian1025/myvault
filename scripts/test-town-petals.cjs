// node scripts/test-town-petals.cjs 输出目录。把真实花床三角面按茎、花冠、花药与托架拆开重组。
// 参考脚本 test-town-nursery.cjs。这里另测花瓣是否穿过硬物，以及水纹是否比陶盆更宽。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
require('node:os').setPriority(16);
const out=process.argv[2]; assert(out,'请指定输出目录');
const ctx=vm.createContext({window:{},console,performance});
const P=require('./load-landscapes.cjs')(ctx),G=P.g3;
const src=fs.readFileSync(path.join(__dirname,'../renderer/js/metro3d.js'),'utf8');
const tagged=src.replace('PP.METRO3D={appearance','PP.METRO3D={seedTray,seedStage,greenhouseAir,nursery,raisedBeds,pottingHall,sillWater,appearance')
  .replace('const bud=id===1||id===7,opening=',"m.mark('茎'+id);const bud=id===1||id===7,opening=")
  .replace('const [X,Y,H]=stem(1),part=',"m.mark((close?'蕊':'瓣')+id);const [X,Y,H]=stem(1),part=")
  .replace('      if(close&&!bud){',"      m.mark('芯'+id);if(close&&!bud){")
  .replace('      // 攀缘的蔓只绕着',"      m.mark('攀藤');\n      // 攀缘的蔓只绕着")
  .replace('    // 贯众沿湿床排水口',"    m.mark('蕨叶');\n    // 贯众沿湿床排水口");
vm.runInContext(tagged,ctx);
const T=P.METRO3D,s=T.sites[2],K=2.83/1.155;
const report={plants:[],crossings:[],water:[],seeds:[],issues:[]};
const check=(ok,label,data)=>{if(!ok&&report.issues.length<50)report.issues.push({label,data});};
const {min,max,abs,hypot}=Math;
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const axes=[0,1,2];
function geom(name,make,deep=true){
  const map={},m=new G.Mesh();let key=name,prev=0;
  m.mark=next=>{
    const t=map[key]??={tri:[],min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]};
    for(let j=prev;j<m.p.length;j+=9){
      const tri=axes.map(i=>{
        const x=j+i*3,z=m.p[x+2]-s.z;
        const q=[...s.local(m.p[x],m.p[x+1]),z/K];
        for(const k of axes){
          t.min[k]=min(t.min[k],q[k]);t.max[k]=max(t.max[k],q[k]);
        }
        if(deep)check(Number.isFinite(q[0]+q[1]+z)&&hypot(...m.n.slice(x,x+3))>.99,'无效的顶点或法线',{key,x});
        return q;
      });
      if(deep){
        const a=cross(sub(tri[1],tri[0]),sub(tri[2],tri[0]));
        check(hypot(...a)>1e-10,'几何面退化',{key,j});
      }
      tri.min=axes.map(k=>min(tri[0][k],tri[1][k],tri[2][k]));
      tri.max=axes.map(k=>max(tri[0][k],tri[1][k],tri[2][k]));
      t.tri.push(tri);
    }
    prev=m.p.length;key=next;
  };
  make(m);m.mark(null);return map;
}
const overlap=(a,b)=>!axes.some(k=>a.min[k]>b.max[k]||a.max[k]<b.min[k]);
function edgeHit(a,b,t){
  const d=sub(b,a),e=sub(t[1],t[0]),f=sub(t[2],t[0]),h=cross(d,f),det=dot(e,h);
  if(abs(det)<1e-10)return false;
  const r=sub(a,t[0]),u=dot(r,h)/det;
  if(u<1e-5||u>.99999)return false;
  const q=cross(r,e),v=dot(d,q)/det;
  if(v<1e-5||u+v>.99999)return false;
  const p=dot(f,q)/det;return p>1e-5&&p<.99999;
}
function count(a,b,key){
  if(!overlap(a,b))return 0;
  let n=0,at;
  for(const A of a.tri)for(const B of b.tri){
    if(!overlap(A,B))continue;
    if(!axes.some(k=>edgeHit(A[k],A[(k+1)%3],B)||edgeHit(B[k],B[(k+1)%3],A)))continue;
    if(!at)at=A[0];
    n++;
  }
  if(n)report.crossings.push({key,n,at});
  return n;
}
const staticParts=geom('花床',m=>T.nursery(m,s,'summer',false));
const details=geom('近景',m=>T.nursery(m,s,'summer',true));
const frame=geom('陶盆',m=>T.pottingHall(m,s)).陶盆;
const trellis=geom('花架',m=>T.raisedBeds(m,s)).花架;
for(let id=0;id<9;id++){
  const petals=staticParts['瓣'+id],stalk=staticParts['茎'+id],heart=details['芯'+id],dust=details['蕊'+id];
  const open=heart.tri.length>0;
  const init={id,open,range:[petals.min,petals.max],petals:petals.tri.length,stalk:stalk.tri.length,dust:dust.tri.length,heart:heart.tri.length};
  report.plants.push(init);
  check(open===!(id===1||id===7)&&petals.tri.length>=96&&stalk.tri.length>50&&(open?dust.tri.length>100:!dust.tri.length),'生长期或花被片缺失',init);
  const tip=petals.tri[0][2],root=stalk.min[2]*K;
  check(abs(tip[2]-stalk.max[2])<.13&&abs(root-(id<6?1.731:2.394))<.049,'根茎或花冠错位',{id,root,tip});
  for(const [a,label] of [[petals,'瓣'],[heart,'芯'],[dust,'蕊']]){
    if(!a.tri.length)continue;
    check(a.min[0]>-s.w+.048&&a.max[1]<s.d-.032,'花冠穿出外窗',{id,label,range:[a.min,a.max]});
    for(const [b,other] of [[frame,'陶盆'],[trellis,'花架']])check(!count(a,b,id+label+other),'花冠穿过硬物',{id,label,other});
    for(let j=0;j<id;j++){
      const nc=count(a,staticParts['瓣'+j],id+label+'瓣'+j);
      check(!nc,'相邻的花冠相交',{id,label,j,nc});
    }
  }
}
for(let i=0;i<4;i++){
  const sizes=[];
  for(const age of [-1,0,1,39,40,89,90,99,100]){
    const stage=T.seedStage(age),q=geom('育苗',m=>T.seedTray(m,s,i,stage)).育苗;
    const obs={i,age,stage,count:q.tri.length,top:q.max[2]*K};sizes.push(obs);
    check(q.min[2]*K>=1.489&&q.max[2]*K<2.71,'种子或牌子超出苗箱',obs);
  }
  report.seeds.push(sizes);
  check(sizes[0].count<sizes[1].count&&sizes[1].count<sizes[2].count&&sizes[2].count<sizes[4].count&&sizes[4].count<sizes[6].count,'苗龄没有变化',sizes);
}
// 走近一次后，育成、采下、补播都只重做对应的一排，其他物件复用同一批次。
report.rebuilds=[];
P.G={save:{econ:{metro:{port:{spring:{roof:37},nursery:{beds:[]},temp:23}}}}};
const saved=G.detail;
let keys;
G.detail=(m,k,make,...other)=>saved(m,k,p=>{keys.push(k);p.mark=()=>{};make(p);},...other);
for(const [ages,expected] of [
  [[0,9,95,35],5],[[0,10,96,39],0],[[0,11,97,42],1],[[0,12,100,42],1],
  [[0,13,-1,42],1],[[0,14,0,42],1],[[0,15,1,42],1],[[0,16,3,42],0],
]){
  P.G.save.econ.metro.port.nursery.beds=ages;
  keys=[];
  const m=new G.Mesh();let count=0,bytes=0;
  m.capturePet=t=>{count++;bytes+=t.bytes;return true;};
  T.greenhouseAir(m,{player:{u:s.cx,v:s.cy},season:'summer',t:17.12},1);
  const q={ages,count,keys,bytes};report.rebuilds.push(q);
  check(keys.length===expected&&count===5&&bytes<700000,'育苗更新负荷异常',q);
}
G.detail=saved;
const test=[0,.02,.15,.35,.54,.7,.99,1];
for(const water of test)for(const rain of [0,1]){
  let maxR=0,peak=0,lo=Infinity,hi=-Infinity,n=0;
  for(let i=0;i<(rain?70:1);i++){
    const mesh=geom('水',m=>T.sillWater(m,s,i/60,water,rain)).水;
    const z=3.065+.202*water;
    const r=.281+.289*min(1,(z-2.903)/.272)+.021*max(0,(z-3.175)/.154);
    const b=.208+.064*min(1,(z-2.903)/.272)+.012*max(0,(z-3.175)/.154);
    n=max(n,mesh.tri.length);
    for(const q of mesh.tri)for(const p of q){
      const x=p[0]-s.w+1.264,y=p[1]+s.d-.686,h=p[2]*K;
      if(h<z+.018){
        maxR=max(maxR,hypot(x/r,y/b));lo=min(lo,h);hi=max(hi,h);
      }else peak=max(peak,h);
    }
  }
  const row={water,rain,maxR,peak,lo,hi,n};report.water.push(row);
  check(water||rain?maxR<1.004&&maxR>.992&&hi>lo&&lo>3&&hi<3.327:n===0,'盆沿与水面错位',row);
  if(rain)check(peak>4.384&&peak<4.481,'落水口错位',row);
}
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
console.log({crossings:report.crossings,issues:report.issues.slice(0,6),n:report.issues.length});
assert.equal(report.issues.length,0);
