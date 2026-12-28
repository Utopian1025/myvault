// 运行 node scripts/test-ravine-grove.cjs 证据目录。另配合 test-tree-route --dense 和 test-ravine-approach --lamps。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {P}=require('./isolated-castle.cjs')();
const {K,detached}=require('./surface-contact.cjs');
const {RAVINE:R,RAVINE_ART:A,RAVINE_GROVE:G}=P,{Mesh,MAT:M}=P.g3;
const {max,min,abs,cos,sin,hypot,PI}=Math,dir=process.argv[2];
assert(dir);fs.mkdirSync(dir,{recursive:true});
const earth=new Mesh(),rows=A.earth(earth),at=G.terrain(rows);
const out={columns:rows.length,angles:0,bases:[],tracks:0,cliffs:0,maxError:0,
  shadows:[],rays:[],budgets:[],issues:[]};
const check=(good,what,p)=>{if(!good)out.issues.push({what,p})};
function checkInk(){
  for(let i=0;i<earth.w.length;i+=3){
    const code=earth.w[i],ink=Math.floor(-code);
    if(ink!==980&&ink!==981)continue;
    if(ink===980)out.tracks++;else out.cliffs++;
    for(let j=i;j<i+3;j++){
      const w=earth.w[j],mat=earth.m[j]%32;
      check((mat===M.moss||mat===M.rock)&&Math.floor(-w)===ink&&w===Math.fround(w),
        '岩面所在三角形的通道错位',[i,j,w,mat]);
    }
  }
  check(out.tracks>2200&&out.cliffs>2600,'墙与地面材质缺失',null);
  for(const row of rows)for(let j=15;j<=25;j++){
    const p=row[j],u=p[0]-24,v=p[1]-24;
    const [a,b]=G.soil(Math.atan2(v,u),hypot(u,v)),code=Math.round((-p.track-980)*16384);
    const err=max(abs(a-(code%128)/127),abs(b-(code>>7)/127));
    out.maxError=max(err,out.maxError);
    check(err<.004,'小路顶点湿度或磨损溢出',[p,a,b,err]);
  }
}
checkInk();
for(const p of R.cedars){
  const h=at(p.x,p.y);
  out.bases.push({x:p.x,y:p.y,z:h});
  check(Number.isFinite(h)&&abs(h-R.bank(p.a))<.41,'根座无石床',p);
  for(let k=0;k<32;k++){
    const a=k*PI/16;
    const s=R.floor(p.x+.327*cos(a),p.y+.327*sin(a));
    check(s===null,'树心允许站立',[p,a,s]);out.angles++;
  }
}
const delta=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function cast(f,a,t){
  const dir=delta(t,a),h=cross(dir,f.c),det=dot(f.b,h);
  if(abs(det)<1e-10)return false;
  const p=delta(a,f.a),u=dot(p,h)/det;if(u<0||u>1)return false;
  const n=cross(p,f.b),v=dot(dir,n)/det;if(v<0||u+v>1)return false;
  const d=dot(f.c,n)/det;return d>.0001&&d<.9999;
}
function geometry(m){
  const batch=[];
  for(let j=0;j<m.p.length;j+=9){
    const point=i=>[m.p[i],m.p[i+1],m.p[i+2]/K],p=point(j),b=delta(point(j+3),p),c=delta(point(j+6),p);
    const v=cross(b,c),mat=m.m[j/3]%32;
    check(hypot(...v)>1e-8,'零面积面',j/9);
    // 双面叶使用另外的透光法线。其余硬面必须与轴向和绕序一致。
    if(mat!==M.leaf){
      const n=m.n.slice(j,j+3).map((x,k)=>x+m.n[j+3+k]+m.n[j+6+k]);
      check(dot(n,v)>0,'硬表面反面',[j/9,mat]);
    }
    batch.push({a:p,b,c,mat});
  }
  return batch;
}
function clear(batch){
  for(const w of R.wick){
    const a=w.t,x=w.u-2.32*cos(a),y=w.v-2.32*sin(a),t=[w.u,w.v,w.z/K];
    for(const offset of [-.34,0,.34])for(const eye of [4.36,5.33,6.08]){
      const q=[x-offset*sin(a),y+offset*cos(a),(R.bank(a)+eye)/K];
      const hit=batch.findIndex(f=>cast(f,q,t));
      out.rays.push({id:w.id,offset,eye,hit});
      check(hit<0,'灯芯遭遮挡',{id:w.id,q,hit});
    }
  }
  for(let i=0;i<=140;i++){
    const a=(31+i*.951)*PI/180,r=R.yonder(a)+2.617+.194*sin(8*a);
    const x=24+r*cos(a),y=24+r*sin(a),h=at(x,y);
    check(Number.isFinite(h),'林道脚下无实面',a);
    if(h==null)continue;
    const hit=batch.findIndex(f=>f.mat!==M.leaf&&cast(f,[x,y,(h+.812)/K],[x,y,(h+8.231)/K]));
    if(hit>=0)out.shadows.push([x,y,h,hit,batch[hit].mat]);
  }
  // 连续地面与上面盘旋的梯子投影重叠，两个高度都需要验。每级取四个角度，
  // 并覆盖主角从左到右贴近两侧扶手的落脚点与头顶，低枝不能在肩上形成墙。
  const F=P.FORT,r=F.RAMPS[0];
  const center=batch.filter(f=>{
    const dist=hypot(f.a[0]-24,f.a[1]-24);
    return dist<r.r1+3.1&&max(f.a[2],f.a[2]+f.b[2],f.a[2]+f.c[2])*K>F.Z[0]-.7;
  });
  out.steps={hits:[],leaves:0,lines:0};
  for(let i=0;i<=r.steps*4;i++)for(let j=-3;j<=3;j++){
    const t=i/(r.steps*4),a=r.ang0+(r.ang1-r.ang0)*t,d=r.mid+.268*j;
    const x=r.cu+cos(a)*d,y=r.cv+sin(a)*d;
    const h=F.Z[0]+(F.Z[1]-F.Z[0])*t;
    out.steps.lines++;
    for(const f of center)if(cast(f,[x,y,(h-.437)/K],[x,y,(h+8.257)/K])){
      if(f.mat===M.leaf){out.steps.leaves++;continue;}
      out.steps.hits.push([i,j,h,f.mat]);break;
    }
  }
  check(!out.steps.hits.length,'背崖侧岩檐侵入旋梯',out.steps.hits.length);
  check(!out.shadows.length,'古道路中硬面侵入',out.shadows.length);
}
let first;
for(const season of ['summer','autumn','winter','spring']){
  const m=new Mesh();G.build(m,{season},rows);
  const count=m.p.length/9;
  out.budgets.push({season,count,points:m.w.length});
  check(count>0&&count<48000,'林下与崖壁几何膨胀',count);
  for(const k of ['p','n','m','c','w'])check(m[k].every(Number.isFinite),'非有限值',k);
  if(!first){
    first=m;
    clear(geometry(m));
    // 原点平移至最深的那片泉床，所有上部构件均须沿三角面接入实土。
    const all=Array.from(m.p).concat(Array.from(earth.p)).map((v,i)=>i%3===2?v+35.386:v);
    out.floating=detached(all,.013);
    check(!out.floating.length,'有叶簇或碎石脱离支点',out.floating.length);
  }else{
    for(const k of ['p','m','n','w'])check(first[k].length===m[k].length&&m[k].every((v,i)=>v===first[k][i]),'同一棵树在换季后出现位移',[k,season]);
    check(m.c.some((v,i)=>v!==first.c[i])||season==='summer','没有季节差异',season);
  }
}
fs.writeFileSync(path.join(dir,'grove.json'),JSON.stringify(out,null,2));
console.log({roots:out.bases.length,angles:out.angles,tracks:out.tracks,cliffs:out.cliffs,
  triangles:out.budgets[0].count,floating:out.floating.length,rays:out.rays.length,
  walk:out.shadows.length,issues:out.issues.length,first:out.issues.slice(0,2)});
if(out.issues.length)process.exitCode=1;
