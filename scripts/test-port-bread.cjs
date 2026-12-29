// 核对橱窗物件的真实支撑，不拿碰撞体中存在、画面没有提交的面做支撑。
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const out=path.resolve(process.argv[2]),before=process.argv.find(s=>s.startsWith('--before='))?.slice(9);
const ctx=vm.createContext({window:{},console,performance,Date}),P=require('./load-landscapes.cjs')(ctx),G=P.g3,M=G.MAT;
const src=fs.readFileSync(before||path.resolve(__dirname,'../renderer/js/metro3d.js'),'utf8');
const hook=`
  const bakeTest=[];
  const bakePart=(fn,key)=>(m,...args)=>{
    const a=m.p.length;
    fn(m,...args);
    bakeTest.push({m,key,args,from:a,to:m.p.length});
  };
  pastry=bakePart(pastry,'cake');
  if(typeof kneadBoard!=='undefined')kneadBoard=bakePart(kneadBoard,'board');
  if(typeof pantryLinen!=='undefined')pantryLinen=bakePart(pantryLinen,'linen');
  if(typeof shelfJoinery!=='undefined')shelfJoinery=bakePart(shelfJoinery,'brace');
  if(typeof proofStand!=='undefined')proofStand=bakePart(proofStand,'proof');
  PP.pantry={bakeTest,counterDetails,wallStand,wharfFittings,stocked,goods,bakeHall,bakeOvens,rackY};
  PP.METRO3D={`;
vm.runInContext(src.replace('  PP.METRO3D={',hook),ctx);
const A=P.pantry,s=P.METRO3D.sites.find(v=>v.id==='bakery'),{abs,min,max,hypot}=Math;
const report={pastries:[],shelf:{},tray:{},oven:{},issues:[]};
const check=(x,name)=>{if(!x)report.issues.push(name);};
function getMesh(draw){
  const m=new G.Mesh();draw(m);
  for(const v of [m.p,m.m,m.c,m.n,m.w])assert(v.every(Number.isFinite));
  return m;
}
function faces(m,lo=0,hi=m.p.length,filter=()=>true){
  const a=[];
  for(let j=lo;j<hi;j+=9){
    if(!filter(j))continue;
    a.push([0,3,6].map(i=>[...s.local(m.p[j+i],m.p[j+i+1]),m.p[j+i+2]-s.z]));
  }
  return a;
}
function top(block,u,v,limit=1e4){
  let z=-1e3;
  for(const [a,b,d] of block){
    const bx=b[0]-a[0],by=b[1]-a[1],dx=d[0]-a[0],dy=d[1]-a[1],x=u-a[0],y=v-a[1];
    const det=bx*dy-by*dx;
    if(abs(det)<1e-10)continue;
    const t=(x*dy-y*dx)/det,h=(y*bx-x*by)/det;
    if(t<-.00001||h<-.00001||t+h>1.00001)continue;
    const k=a[2]*(1-t-h)+b[2]*t+d[2]*h;
    if(k<limit&&k>z)z=k;
  }
  return z;
}
const anvil=getMesh(m=>A.wallStand(m,s,-1)),desk=getMesh(m=>A.goods(m,s));
const narrow=getMesh(m=>A.counterDetails(m,s));
const props=A.bakeTest.filter(p=>p.m===narrow),cakes=props.filter(p=>p.key==='cake');
const shelf=faces(anvil);
const solid=faces(narrow,0,narrow.p.length,k=>!cakes.some(p=>k>=p.from&&k<p.to));
const bed=[...shelf,...faces(desk),...solid];
for(const {from,to,args} of cakes){
  const [,x,y,z,j]=args;
  const skin=faces(narrow,from,to),verts=skin.flat();
  let lo=Infinity,hi=-Infinity;
  for(const p of verts){
    lo=min(lo,p[2]);hi=max(hi,p[2]);
  }
  const h=top(bed,x,y,z+.016);
  report.pastries.push({x,y,z,j,base:lo,h,gap:z-h,height:hi-lo});
  check(abs(z-h)<.003&&abs(z-lo)<.006,'甜点跌离托盘 '+j+' '+y);
}
const u=-s.w+.706,y=(A.rackY(s,2,6,.301)+A.rackY(s,3,6,.301))/2;
const brace=props.find(v=>v.key==='brace'),linen=props.find(v=>v.key==='linen');
const rows=[-s.d+.861,y,min(1.753,s.d-2.12)-.063];
report.shelf.stools=rows.map(v=>[v,top(bed,u+.482,v,5.684)]);
check(report.shelf.stools.every(([v,z])=>z>5.6),'中段缺少支撑');
const rack=brace&&faces(narrow,brace.from,brace.to);
report.shelf.braces=rack?.filter(t=>{
  const zs=t.map(p=>p[2]);
  return min(...zs)<4.93&&max(...zs)>5.42&&t.every(p=>p[0]>u+.376);
}).length||0;
check(report.shelf.braces>=6,'叉撑未与上下两段联接');
if(brace){
  const front=max(...rack.flat().map(p=>p[0]));
  report.shelf.overhang=front-u-.553;
  check(report.shelf.overhang<=.09,'越过临街侧站位');
}
if(linen){
  const table=faces(narrow,linen.from,linen.to),h=[];
  for(const p of report.pastries.filter(p=>p.y>s.d-2.06)){
    const cloth=top(table,p.x,p.y,p.z);
    h.push(p.z-.056-cloth);
  }
  report.tray.linen=h;
  check(h.length===4&&h.every(d=>abs(d)<.003),'碟足脱离织物');
}else check(false,'没有铺布');
const di=A.stocked.find(v=>v.id==='d_milkbread');
let count=0;
for(let j=0;j<di.cap;j++){
  const a=getMesh(m=>di.put(m,s,j));
  const p=faces(a).flat(),z=min(...p.map(q=>q[2]));
  const b=p.reduce((t,q)=>q[2]<t[2]?q:t,p[0]);
  const height=top(bed,b[0],b[1],z+.008);
  check(abs(z-height)<.004,'在售面包未落到承重托盘 '+j);
  count+=a.p.length/9;
}
report.sale={count:di.cap,faces:count};
const wharf=getMesh(m=>A.wharfFittings(m,s,false));
const cold=getMesh(m=>A.bakeHall(m,s));
for(const k of [-1,1]){
  const p=k*2.344,y=-s.d+.591;
  // 对实际炉条前的开口裁剪所有三角形。在店铺另一侧的托盘、梁柱不可能盖在炉门上。
  const window=[[0,p-.391,1],[0,p+.388,-1],[2,5.556,1],[2,6.779,-1],[1,y+.258,1],[1,y+.434,-1]];
  const cells=m=>faces(m).filter(t=>{
    for(const [k,c,s] of window){
      const next=[];
      for(let i=0;i<t.length;i++){
        const v=t[i],a=t[(i+1)%t.length],u=(v[k]-c)*s,b=(a[k]-c)*s;
        if(u>=0)next.push(v);
        if((u>=0)!==(b>=0))next.push(v.map((v,i)=>v+(a[i]-v)*u/(u-b)));
      }
      if(!next.length)return false;
      t=next;
    }
    return true;
  });
  const hits=cells(wharf).length;
  report.oven[k]={hot:hits,grille:cells(cold).length};
  check(!hits&&report.oven[k].grille>0,'炉条或窑火被附加物遮蔽 '+k);
}
const proof=props.find(v=>v.key==='proof');
if(proof){
  const [,x,y]=proof.args,table=faces(narrow,proof.from,proof.to);
  const low=top(faces(desk),x,y,.79),under=top(table,x,y,.83);
  const rims=[[-.36,.098],[.377,-.136]].map(([a,b])=>top(table,x+a,y+b,2.069));
  report.tray.under={low,under,rims};
  check(low>=.749&&under<=.822&&under>.818&&rims.every(h=>h>1.5&&h<1.74),'醒面篮未落托架');
}else check(false,'空托架');
report.fire={run:0,off:0,cold:0,leaks:0,peaks:[[],[]]};
for(const hour of [0,5,7,9,12,16,18,21])for(let i=0;i<8;i++){
  const ms=Date.UTC(2026,6,1,hour,i*7,3),mesh=getMesh(m=>A.bakeOvens(m,hour,ms));
  const live=P.METRO?.staffed?.('bakery',hour)??(hour>=6&&hour<19);
  if(!live){report.fire.off++;check(!mesh.p.length,'关门后火焰还在 '+hour);continue;}
  report.fire.run++;
  for(const k of [-1,1]){
    const p=faces(mesh,0,mesh.p.length,j=>mesh.m[j/3]%32===M.glow).flat()
      .filter(([u,v,z])=>u*k>0&&v+s.d-.591>.271&&v+s.d-.591<.293);
    if(!p.length)report.fire.cold++;
    const above=max(...p.map(p=>p[2]));
    report.fire.peaks[k<0?0:1].push(above);
    for(const [u,v,z]of p)if(z>6.784||z<5.55||abs(u-k*2.344)>.432)report.fire.leaks++;
  }
}
check(!report.fire.cold&&!report.fire.leaks&&report.fire.off>0&&report.fire.run>0,'窑火伸出门栏或营业开关错误');
check(report.fire.peaks.every(a=>max(...a)-min(...a)>.41),'两炉无明显火候变化');
report.counter=narrow.p.length/9;report.details=wharf.p.length/9;
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'baker.json'),JSON.stringify(report,(k,v)=>typeof v==='number'?+v.toFixed(5):v,2));
console.log(report);
if(!before)assert(!report.issues.length,report.issues.join(' / '));
