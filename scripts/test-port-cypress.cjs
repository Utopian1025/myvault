// node scripts/test-port-cypress.cjs OUT 真实的test-port-yard-walk输出/walk.json [旧版tideGardens.js]
// 从工作台双眼到肩镜的每个中间点，分别检查树身与近景枝梢。仅把贴近相机可能扫过屏幕的叶面列为风险。
// 保留真实顶点、采样地点和三角形，便于与同机位整幅图对应。未计入近眼着色器收拢。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const [out,filename,before]=process.argv.slice(2),data=JSON.parse(fs.readFileSync(filename,'utf8'));
const ctx=vm.createContext({window:{},performance,console}),P=require('./load-landscapes.cjs')(ctx);
const raw=fs.readFileSync(before||path.resolve(__dirname,'../renderer/js/tideGardens.js'),'utf8');
vm.runInContext(raw.replace('  P.SEAWALL={','  P.qaCypress=cypress;P.SEAWALL={'),ctx);
const stand=data.sites.builder.legs.find(l=>l.name==='stall'),{third,a}=stand.eyes;
const {hypot,max,min,abs}=Math,M=P.g3.MAT,K=2.83/1.155;
const rel=(p,x)=>[p[0]-x[0],p[1]-x[1],(p[2]-x[2])/K];
const diff=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const clamp=x=>min(1,max(0,x));
function edge(p,q){
  const d=diff(q,p),t=clamp(-dot(p,d)/(dot(d,d)||1));
  return hypot(...p.map((x,i)=>x+t*d[i]));
}
function gap(p,q,r){
  const a=diff(q,p),b=diff(r,p),aa=dot(a,a),ab=dot(a,b),bb=dot(b,b),ap=dot(a,p),bp=dot(b,p),D=aa*bb-ab*ab;
  if(D>1e-14){
    const u=(ab*bp-bb*ap)/D,v=(ab*ap-aa*bp)/D;
    if(u>=0&&v>=0&&u+v<=1)return hypot(...p.map((x,i)=>x+u*a[i]+v*b[i]));
  }
  return min(edge(p,q),edge(p,r),edge(q,r));
}
// 向常驻冠层外侧投影，在主罩每个三角形内取三处，沿该顶点的真实法线检查近梢。
// 这里统计外侧确有针片的面积样本。贴图会裁去空隙，不能从它推断屏幕最终覆盖率。
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function shoot(core,detail){
  const bands=[0,1,2,3].map(i=>({i,total:0,leaf:0,area:0,backed:0})),leaves=[],point=(a,i)=>[a[i],a[i+1],a[i+2]/K];
  let low=Infinity,high=-Infinity;
  for(let i=0;i<core.p.length;i+=3){
    if(![M.leaf,M.snow].includes(core.m[i/3]&31))continue;
    low=min(low,core.p[i+2]);high=max(high,core.p[i+2]);
  }
  for(let i=0;i<detail.p.length;i+=9){
    if(detail.w[i/3]<1048576||detail.w[i/3]>=2097152)continue;
    const a=point(detail.p,i),b=point(detail.p,i+3),c=point(detail.p,i+6);
    const lo=a.map((v,j)=>min(v,b[j],c[j])-.484),hi=a.map((v,j)=>max(v,b[j],c[j])+.484);
    leaves.push({a,lo,hi,d:diff(b,a),e:diff(c,a)});
  }
  const over=(p,n)=>{
    for(const {a,lo,hi,d,e} of leaves){
      if(p[2]<lo[2]||p[2]>hi[2]||p[0]<lo[0]||p[0]>hi[0]||p[1]<lo[1]||p[1]>hi[1])continue;
      const crossD=cross(n,e),det=dot(d,crossD);
      if(abs(det)<1e-9)continue;
      const to=diff(p,a),u=dot(to,crossD)/det;if(u<0||u>1)continue;
      const q=cross(to,d),v=dot(q,n)/det;if(v<0||u+v>1)continue;
      const t=dot(q,e)/det;
      if(t>.008&&t<.484)return true;
    }
    return false;
  };
  for(let i=0;i<core.p.length;i+=9){
    if(![M.leaf,M.snow].includes(core.m[i/3]&31))continue;
    const a=point(core.p,i),b=point(core.p,i+3),c=point(core.p,i+6);
    // 用等比真面积加权，三个取样点各代表三分之一。叶尖狭三角不应压过开阔的冠腰。
    const third=hypot(...cross(diff(b,a),diff(c,a)))/6;
    for(const r of [0,1,2]){
      const p=[0,0,0],n=[0,0,0];
      for(let k=0;k<3;k++)for(let j=0;j<3;j++){
        const f=k===r?.58:.21;
        p[j]+=f*core.p[i+k*3+j]/(j===2?K:1);
        n[j]+=f*core.n[i+k*3+j];
      }
      const band=bands[min(3,max(0,Math.floor(4*(K*p[2]-low)/(high-low))))];
      const len=hypot(...n)||1;
      band.total++;band.area+=third;
      if(over(p,n.map(v=>v/len))){band.leaf++;band.backed+=third;}
    }
  }
  return bands;
}
// 不能只看外缘的剪影。内层在眼前退开后，透过树心能直接看到远侧和枝杈的根部。
function stem(m,row){
  const {box,tree,query}=require('./nearby-triangles.cjs');
  const links=new Map(),parent=[],faces=[];
  const find=i=>parent[i]===i?i:parent[i]=find(parent[i]);
  row.sprays=0;row.unmarked=0;
  for(let j=0;j<m.m.length;j+=3){
    const mat=m.m[j]&31;
    if(mat===M.leaf||mat===M.snow){
      const w=m.w.slice(j,j+3),x=w.map(t=>t&63),v=w.map(t=>(t>>>6)&63);
      const uv=(x[1]-x[0])*(v[2]-v[0])-(x[2]-x[0])*(v[1]-v[0]);
      if(w.some(t=>t<1048576||t>=2097152||((t>>>12)&15)>3)||!uv)row.unmarked++;
      row.sprays++;
    }
    if(mat!==M.bark)continue;
    const a=[0,1,2].map(k=>m.p.slice(3*(j+k),3*(j+k+1)));
    const index=parent.length;
    parent.push(index);faces.push(box(...a));
    for(const p of a){
      const key=p.join(',');
      if(links.has(key))parent[find(index)]=find(links.get(key));
      links.set(key,index);
    }
  }
  const islands=new Map();
  for(let j=0;j<faces.length;j++){
    const k=find(j);
    if(!islands.has(k))islands.set(k,[]);
    islands.get(k).push(faces[j]);
  }
  const [trunk,...limbs]=[...islands.values()].sort((a,b)=>b.length-a.length);
  assert(trunk?.length,'柏树主干缺少树皮实面');
  const trunkTree=tree(trunk);
  row.joints=limbs.map(limb=>{
    let contacts=0;
    for(const f of limb)query(trunkTree,f,()=>contacts++);
    return contacts;
  });
  if(row.unmarked||!row.sprays)report.issues.push({id:row.id,winter:row.winter,reason:'树心缺少透空鳞叶',count:row.unmarked});
  if(!row.joints.length||row.joints.some(n=>!n))report.issues.push({id:row.id,winter:row.winter,reason:'枝杈与主干脱离',contacts:row.joints});
}
const shells=new Map();
const report={world:'metro',station:'builder',width:data.width,height:data.height,a,third,rows:[],issues:[]};
assert(hypot(...rel(third.cam,a.cam))>2);
const sample=Array.from({length:25},(_,j)=>a.cam.map((x,i)=>x+(third.cam[i]-x)*j/24));
for(const winter of [false,true])for(const [id,tree] of P.SEAWALL.pines.entries())for(const detail of [false,true]){
  const m=new P.g3.Mesh();
  const incoming=m.sway=winter?.04:0;
  P.qaCypress(m,tree,id,winter,detail);
  assert.equal(m.sway,incoming,'栽树后未还原相邻树草的风量');
  const row={winter,detail,id,faces:m.p.length/9,nearest:100,last:100,within:0,tag:null};
  if(!detail){
    row.softTrunk=m.w.reduce((n,w,j)=>n+Number(w>0&&(m.m[j]&31)===M.bark),0);
    if(row.softTrunk)report.issues.push({id,winter,reason:'起风时硬枝被收成树叶',count:row.softTrunk});
    stem(m,row);
    shells.set(id,m);
  }
  else{
    row.bands=shoot(shells.get(id),m);
    for(const band of row.bands)if(!band.total||band.leaf<band.total*.75||!band.area||band.backed<band.area*.75)
      report.issues.push({id,winter,reason:'枝束间露出大块没有侧梢的内层',band});
  }
  report.rows.push(row);
  for(let i=0;i<m.p.length;i+=9){
    const tri=[0,3,6].map(j=>m.p.slice(i+j,i+j+3));
    const mat=m.m[i/3]&31;
    if(detail&&![M.snow,M.leaf].includes(mat))continue;
    if(!tri.some(p=>Math.abs(p[0]-third.cam[0])<5&&Math.abs(p[1]-third.cam[1])<5))continue;
    for(const [j,pos] of sample.entries()){
      const d=gap(...tri.map(p=>rel(p,pos)));
      if(j===24){row.last=min(row.last,d);if(d<.91)row.within++;}
      if(d<row.nearest){row.nearest=d;row.tag={mat,i:i/9,j,tri};}
    }
  }
  if(row.nearest<.825||row.within>0)report.issues.push([id,winter,detail,row.nearest,row.within]);
}
fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'cypress.json'),JSON.stringify(report,(_,x)=>typeof x==='number'?+x.toFixed(5):x,2));
console.log('柏树',report.rows.length,'组',report.rows.filter(r=>r.nearest<98).map(r=>[r.id,r.detail,+r.nearest.toFixed(3),r.within]));
assert(P.SEAWALL.pines.length>=3&&report.rows.some(r=>r.detail&&r.nearest<6),'工场柏树没有入镜');
if(!before)assert.deepEqual(report.issues,[]);
