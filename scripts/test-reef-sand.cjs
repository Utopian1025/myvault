// node scripts/test-reef-sand.cjs
// CPU 检查真实海床、逐件落脚、鱼与底栖动物以及硬体素。无窗口、画布或存档。
'use strict';
require('node:os').setPriority(16);
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {diveIndex}=require('./test-wildlands.cjs');
const frame=vm.createContext({window:{},console,performance}),K=2.83/1.155;
const P=require('./load-landscapes.cjs')(frame),D=P.DEST,M=P.g3.MAT;
const source=name=>fs.readFileSync(path.join(__dirname,'../renderer/js/'+name+'.js'),'utf8').replace(/\r\n/g,'\n');

// 仅在测试上下文记录每次落地前后的顶点号，不改变正式导出与三角提交。
const tags=P.qaTags=[];
const code=source('wildlands3d').replace('function settle(begin){','function settle(begin){PP.qaTags.push([begin,m.w.length]);');
assert.ok(code.includes('PP.qaTags'));
vm.runInContext(code,frame,{filename:'wildlands3d'});
let floor,tinted=0;
const W=P.WILDLANDS={...P.WILDLANDS},dive=W.dive;
W.dive=(m,id,o)=>{
  floor=o.floor;
  const end=m.globeLayers.wet[0][1],old=m.c.slice(0,end*3),bed=m.p.slice(0,end*3);
  dive(m,id,o);
  for(let i=0;i<end;i++){
    const j=i*3;
    if(old[j]===m.c[j]&&old[j+1]===m.c[j+1]&&old[j+2]===m.c[j+2])continue;
    assert.equal(m.m[i],M.soil,'仅改变沙面顶色');
    assert.ok(m.p[j+2]<=-.78&&m.p[j]>=3&&m.p[j]<=18&&(m.p[j+1]<=16||m.p[j+1]>=35));
    for(let k=j;k<j+3;k++)assert.ok(m.c[k]>=old[k]*.87&&m.c[k]<=Math.min(1,old[k]*1.13),'过强的脊线');
    tinted++;
  }
  assert.deepEqual(m.p.slice(0,end*3),bed,'原地面高度不变');
  assert.ok(tinted>0&&tinted<640,'仅局部晕染');
};
const mesh=D.build('sea',{season:'summer',snow:false,deco:[],finishes:{},furn:[]});
const {p,n,w,c}=mesh;
assert.equal(tags.length,20,'南、北两片海床的 10 组贝砂和 10 簇藻');
const first=tags[0][0],last=tags.at(-1)[1];
assert.equal(last,w.length,'新增段应在海床层尾部');
assert.ok(last-first<=3*1600&&p.length/9<250000,'海床局部与全图面数');
assert.equal(mesh.globeLayers.wet.at(-1)[1],-1);
assert.ok(first>=mesh.globeLayers.wet.at(-1)[0]);

// 球内的深度图在整格写入，按 1/1024 量化及双线性采样。这里检查投影前相对标高。
function globe(u,v){
  const x=Math.floor(u),y=Math.floor(v),a=u-x,b=v-y,at=(x,y)=>Math.round(D.surfZ('sea',x,y)*1024)/1024;
  return (1-b)*((1-a)*at(x,y)+a*at(x+1,y))+b*((1-a)*at(x,y+1)+a*at(x+1,y+1));
}
// 两个方向各取三条线段，对三角形内点求交，端点贴合和共面不计作穿插。
function segment(p,q,v,b,c){
 const dx=q[0]-p[0],dy=q[1]-p[1],dz=q[2]-p[2];
 const x=b[0]-v[0],y=b[1]-v[1],z1=b[2]-v[2];
 const X=c[0]-v[0],Y=c[1]-v[1],Z=c[2]-v[2];
 const hx=dy*Z-dz*Y,hy=dz*X-dx*Z,hz=dx*Y-dy*X;
 const det=x*hx+y*hy+z1*hz;if(Math.abs(det)<1e-14)return false;
 const sx=p[0]-v[0],sy=p[1]-v[1],sz=p[2]-v[2];
 const u=(sx*hx+sy*hy+sz*hz)/det;
 if(u<0||u>1)return false;
 const a=sy*z1-sz*y,b1=sz*x-sx*z1,c1=sx*y-sy*x;
 const w=(dx*a+dy*b1+dz*c1)/det;
 if(w<0||w+u>1)return false;
 const t=(X*a+Y*b1+Z*c1)/det;return t>1e-7&&t<.9999999;
}
function hit(a,b,c,p,q,r){return segment(a,b,p,q,r)||segment(b,c,p,q,r)||segment(c,a,p,q,r)||segment(p,q,a,b,c)||segment(q,r,a,b,c)||segment(r,p,a,b,c);}
function box(a,b,c){
 return {a,b,c,x:Math.min(a[0],b[0],c[0]),y:Math.min(a[1],b[1],c[1]),z:Math.min(a[2],b[2],c[2]),
 X:Math.max(a[0],b[0],c[0]),Y:Math.max(a[1],b[1],c[1]),Z:Math.max(a[2],b[2],c[2])};
}
function tree(items){
 const n={x:Infinity,y:Infinity,z:Infinity,X:-Infinity,Y:-Infinity,Z:-Infinity};
 for(const q of items){
  n.x=Math.min(n.x,q.x);n.y=Math.min(n.y,q.y);n.z=Math.min(n.z,q.z);n.X=Math.max(n.X,q.X);n.Y=Math.max(n.Y,q.Y);n.Z=Math.max(n.Z,q.Z);
 }
 if(items.length<7)n.items=items;
 else{
  const sizes=[n.X-n.x,n.Y-n.y,(n.Z-n.z)/K],i=sizes.indexOf(Math.max(...sizes));
  const lo='xyz'[i],hi='XYZ'[i];items.sort((a,b)=>a[lo]+a[hi]-b[lo]-b[hi]);
  n.left=tree(items.slice(0,items.length>>1));n.right=tree(items.slice(items.length>>1));
 }
 return n;
}
const out=(a,b)=>a.x>b.X||a.y>b.Y||a.z>b.Z||a.X<b.x||a.Y<b.y||a.Z<b.z;
function query(node,v,visit){
 if(out(node,v))return;
 if(node.items){for(const q of node.items)if(!out(q,v)&&hit(v.a,v.b,v.c,q.a,q.b,q.c))visit(q);}
 else{query(node.left,v,visit);query(node.right,v,visit);}
}
function triAt(p,i){
  const j=i*3;
  return box(p.slice(j,j+3),p.slice(j+3,j+6),p.slice(j+6,j+9));
}
const pieces=[],geometry=[],rooted=new Set(),stats={};
function check(a,b,tag){
  let low=Infinity,high=-Infinity,base=Infinity,tip=-Infinity;
  for(let i=a;i<b;i++){
    const j=i*3,u=p[j],v=p[j+1],z=p[j+2],h=z-floor(u,v),g=z-globe(u,v);
    low=Math.min(low,h);high=Math.max(high,h);base=Math.min(base,g);tip=Math.max(tip,g);
    assert.ok(Number.isFinite(h)&&Number.isFinite(g)&&z<D.B.sea.wl-.7,tag+' 标高或水位');
    assert.ok(Math.abs(Math.hypot(n[j],n[j+1],n[j+2])-1)<1e-6,tag+' 法线');
    assert.ok(c[j]>=0&&c[j]<=1&&c[j+1]>=0&&c[j+1]<=1&&c[j+2]>=0&&c[j+2]<=1,tag+' 颜色');
    assert.ok(w[i]>0&&w[i]<=.065,tag+' 软体素或风摆');
    assert.equal(mesh.m[i],tag[0]==='叶'?M.leaf:M.flat,tag+' 材质或拾取');
    if(i%3)continue;
    const t=triAt(p,i);
    const [x,y,h0]=t.b.map((u,j)=>u-t.a[j]),[X,Y,H]=t.c.map((u,j)=>u-t.a[j]);
    assert.ok(Math.hypot(y*H-h0*Y,h0*X-x*H,x*Y-y*X)>1e-11,tag+' 退化面');
    geometry.push({...t,tag});
  }
  assert.ok(low<0&&high>0&&base<0&&tip>0&&high<.73,tag+' 应露出且埋根 '+[low,high,base,tip]);
  pieces.push(tag);
  const s=stats[tag[0]]||={n:0,faces:0,maxZ:0,minRoot:1,minTop:1};
  s.n++;s.faces+=(b-a)/3;s.maxZ=Math.max(s.maxZ,high);
  s.minRoot=Math.min(s.minRoot,-low,-base);s.minTop=Math.min(s.minTop,high,tip);
}
for(const [i,[a,b]]of tags.entries()){
  if(i<10){
    check(a,b-96,'贝'+i);
    for(let j=0;j<4;j++)check(b-96+j*24,b-72+j*24,'屑'+i+'/'+j);
  }else{
    check(a,b,'叶'+(i-10));
    // 根盘的五块顶面和六片叶的两侧皆用同一芽心。叶柄与根盘的风摆权重也要相同。
    assert.equal(b-a,45+6*12);
    const tip=a+2,point=k=>p.slice(k*3,k*3+3),[x,y,z]=point(tip);
    assert.ok(z>floor(x,y)&&z>globe(x,y),'芽心应露出砂面');
    const joins=k=>{assert.deepEqual(point(k),point(tip));assert.equal(w[k],w[tip]);};
    for(let j=0;j<5;j++)joins(a+9*j+2);
    for(let j=a+45;j<b;j+=6)joins(j);
  }
}
assert.equal(geometry.length,(last-first)/3);
const index=tree(geometry.slice()),bedEnd=mesh.globeLayers.wet[0][1];
const conflicts={};
for(let i=0;i<last;i+=3){
  const t=i<first?triAt(p,i):geometry[(i-first)/3];
  query(index,t,k=>{
    if(i<bedEnd){rooted.add(k.tag);return;}
    if(i>=first&&k.tag<=t.tag)return;
    const key=(t.tag||'旧物 '+i/3)+' × '+k.tag;
    conflicts[key]=(conflicts[key]||0)+1;
  });
}
assert.deepEqual(conflicts,{},'既有装配或新件互穿');
assert.deepEqual(pieces.filter(k=>!rooted.has(k)),[],'未咬合实际地面三角形');

// 用正式体素器分别栅格化添加前后的同一张海图。软叶也会影响镜头，因此单列额外软格数。
const js=source('island'),defs=js.match(/^  const VX = [^\n]+/m);
function section(name){
  const i=js.indexOf('  function '+name+'('),end=js.indexOf('\n  }',i);
  assert(i>0&&end>i,'未找到 '+name);return js.slice(i,end+4);
}
const vox=vm.runInContext('(()=>{const g3=window.PP.g3;'+defs[0]+'\n'+section('voxStart')+'\n'+section('fillVox')+'\n'+
  'return m=>{const b=voxStart(m,"sea");fillVox(b,null);return b.V;};})()',frame);
const before=vox({p:p.slice(0,3*first),w:w.slice(0,first),m:mesh.m.slice(0,first)}),after=vox(mesh);
for(const k of ['nx','ny','nz','u0','v0','z0'])assert.equal(after[k],before[k],k);
let hard=0,soft=0;
for(let i=0;i<before.g.length;i++)if(before.g[i]!==after.g[i]){
  if(!before.g[i]&&after.g[i]===2)soft++;else hard++;
}
assert.equal(hard,0,'硬体素变化');
assert.ok(soft<480,'软性装饰不应覆盖大片通路');

// 把新段连同软草全部当作实面，另查鱼体近似截面以及虾、青口实际网格。
vm.runInContext(source('aqua3d'),frame);
const probe=diveIndex({p:p.slice(first*3),w:new Float32Array(last-first),m:mesh.m.slice(first)},undefined,D.B.sea.wl);
let fish=0,benthic=0;
for(let i=0;i<401;i++){
  const batch=D.shoals('sea',i*.431,['day','dusk','night','dawn'][i%4],'summer');
  for(const {u,v,z,yaw,pitch,size}of batch){
    fish++;
    for(const [d,r]of [[-.327,.096],[.012,.194],[.327,.147]]){
      const q=d*size*Math.cos(pitch);
      assert.ok(!probe(u+q*Math.cos(yaw),v+q*Math.sin(yaw),z*.408+d*size*Math.sin(pitch),size*r),'鱼体碰到附着物');
    }
  }
}
const A=P.AQUA;
P.AQUA={...A,ambient(m,_,id,...args){
  if(!['shrimp','mussel'].includes(id))return;
  benthic++;
  const q=new P.g3.Mesh();
  A.put(q,id,...args);
  assert.ok(q.p.length>0);
  for(let i=0;i<q.w.length;i+=3)query(index,triAt(q.p,i),k=>assert.fail(id+' 碰到 '+k.tag));
}};
for(const t of [0,.41,.92,1.56])D.dyn('sea',{t,phase:'day',season:'summer'});
assert.ok(fish>11000);
assert.equal(benthic,20,'5 只底栖动物 × 4 帧');
console.log(JSON.stringify({faces:p.length/9,added:(last-first)/3,rooted:rooted.size,stats,tinted,hard,soft,fish,benthic},
  (_,v)=>typeof v==='number'?+v.toFixed(5):v));
