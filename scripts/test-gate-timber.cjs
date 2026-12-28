// 门廊实模。正背与斜向检查屋架和时间窗，另用真实三角面验收相接和门洞净空。
// node scripts/test-gate-timber.cjs [目录] [全组 all 或 ID 列表] [summer,winter] [--plates] [--side]
'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const {detached}=require('./surface-contact.cjs');
const context=vm.createContext({window:{},console,performance});
const P=require('./load-landscapes.cjs')(context);
const D=P.DEST,G=P.g3,K=2.83/1.155;
const [dir='',places='all',times='summer,winter']=process.argv.slice(2),plates=process.argv.includes('--plates');
if(dir)fs.mkdirSync(dir,{recursive:true});
const scene=places==='all'?['home',...Object.keys(D.B)]:places.split(',');
const report=[];
// 用整个三角面检查通行口和面向玩家的钟盘。只查顶点会漏掉横穿门洞的一根梁。
// 逐半平面裁剪的好处是：即使投影只有一条线（垂直刀片），仍能验出穿入。
function obstruction(p,i){
  const face=[];
  for(let k=i;k<i+9;k+=3)face.push([p[k],p[k+1],p[k+2]]);
  function trim(poly,signed){
    const kept=[];
    for(let j=0;j<poly.length;j++){
      const a=poly[j],b=poly[(j+1)%poly.length],x=signed(a),y=signed(b);
      if(x>=0)kept.push(a);
      if((x>=0)!==(y>=0))kept.push(a.map((k,f)=>k+(b[f]-k)*x/(x-y)));
    }
    return kept;
  }
  if(face.every(v=>v[0]>1.103)||face.every(v=>v[0]<-1.103))return;
  const throat=[v=>v[0]+1.103,v=>1.103-v[0],v=>v[2]-.23,v=>8.42-v[2]];
  if(throat.reduce(trim,face).length)return 'opening';
  if(face.every(x=>x[1]>-.445)||face.every(x=>x[2]<9.509))return;
  let q=trim(face,v=>-.445-v[1]);
  for(let j=0;j<16&&q.length;j++){
    const t=j*Math.PI/8;
    q=trim(q,v=>.54-v[0]*Math.cos(t)-(v[2]-10.934)*Math.sin(t)/2.39);
  }
  if(q.length)return 'dial';
}

function raster(mesh,out,theta=0,high=.057){
  // 灰底正投影用来比较轮廓，运行时光照和实际行走另测。
  const {createCanvas}=require('@napi-rs/canvas'),N=782,W=720,mid=3.682;
  const cv=createCanvas(W,N),g=cv.getContext('2d'),p=mesh.p,c=mesh.c,n=mesh.n;
  const light=g.createLinearGradient(0,0,0,N);light.addColorStop(0,'#d0dcdb');light.addColorStop(.84,'#f5efe3');light.addColorStop(1,'#c1bcaa');
  g.fillStyle=light;g.fillRect(0,0,W,N);const img=g.getImageData(0,0,W,N),a=img.data;
  const depth=new Float32Array(W*N).fill(-1e9),k=N/8.364,cs=Math.cos(theta),sn=Math.sin(theta),sh=Math.sin(high),ch=Math.cos(high);
  const project=i=>{
    const x=p[i],y=p[i+1],z=p[i+2]/K-mid,r=cs*y+sn*x,t=cs*x-sn*y;
    return [W*.5-t*k,N*.5-k*(z*ch+r*sh),-r*ch+z*sh];
  };
  const tone=(i,x)=>Math.min(255,255*(c[i]*x+.03));
  for(let i=0;i<p.length;i+=9){
    const [x,y,z]=project(i),[u,v,h]=project(i+3),[b,d,j]=project(i+6),D=(u-x)*(d-y)-(v-y)*(b-x);
    if(Math.abs(D)<1e-7)continue;
    const l=Math.max(0,Math.floor(Math.min(x,u,b))),r=Math.min(W,Math.ceil(Math.max(x,u,b)));
    const f=Math.max(0,Math.floor(Math.min(y,v,d))),t=Math.min(N,Math.ceil(Math.max(y,v,d)));
    const s=D<0?1:-1;
    const bright=mesh.m[i/3]%32===G.MAT.glow?1.554:.712+.431*Math.max(0,s*(n[i]*.33-n[i+1]*.552+n[i+2]*.78));
    const R=tone(i,bright),V=tone(i+1,bright),B=tone(i+2,bright);
    for(let g=f;g<t;g++)for(let o=l;o<r;o++){
      const X=(o+.5-x),Y=(g+.5-y),L=(X*(d-y)-Y*(b-x))/D,H=((u-x)*Y-(v-y)*X)/D;
      if(L<0||H<0||L+H>1)continue;
      const q=g*W+o,A=z+(h-z)*L+(j-z)*H;
      if(A<depth[q])continue;
      depth[q]=A;a[4*q]=R;a[4*q+1]=V;a[4*q+2]=B;
    }
  }
  for(let g=1;g<N-1;g++)for(let o=1;o<W-1;o++){
    const q=g*W+o,z=depth[q];if(z< -1e7)continue;
    const shadow=[q-2,q+2,q-W*2,q+W*2].reduce((k,i)=>k-(depth[i]>z+.062?.125:0),1);
    for(let c=0;c<3;c++)a[4*q+c]*=shadow;
  }
  g.putImageData(img,0,0);fs.writeFileSync(out,cv.toBuffer('image/png'));
}
for(const season of times.split(','))for(const place of scene){
  const m=new G.Mesh(),id=place==='home'?'':place,code=place+'-'+season;
  assert(!id||D.B[id],place);
  D.doorFrame(m,0,0,0,D.PK.gate,id,{season,snow:season==='winter'});
  const tri=m.p.length/9;
  for(const k of ['p','c','n','w','m'])assert(m[k].every(Number.isFinite),code+' '+k);
  assert(!m.pick&&Number.isInteger(tri)&&tri>1000,code);
  const gaps=detached(m.p),lo=[Infinity,Infinity,Infinity],hi=lo.map(t=>-t);
  let blocked=0,dial=0;
  for(let i=0;i<m.p.length;i+=3){
    for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],m.p[i+j]);hi[j]=Math.max(hi[j],m.p[i+j]);}
    if(i%9===0){
      const where=obstruction(m.p,i);
      if(where==='opening')blocked++;
      if(where==='dial')dial++;
    }
  }
  const item={id:place,season,tri,lo,hi,blocked,dial,gaps};report.push(item);
  console.log(code,tri,blocked,dial,gaps.length);
  if(plates){
    D.doorLeaves(m,0,0,0,0,D.PK.gate,undefined,id);
    raster(m,path.join(dir,code+'.png'),.004);
    if(process.argv.includes('--side')){
      raster(m,path.join(dir,code+'-side.png'),.996,.44);
      raster(m,path.join(dir,code+'-back.png'),3.18,.081);
    }
  }
}
if(dir)fs.writeFileSync(path.join(dir,'gates.json'),JSON.stringify(report,null,2));
const issues=report.filter(r=>r.gaps.length||r.blocked||r.dial);
console.log({cases:report.length,bad:issues.length});
if(issues.length)process.exitCode=1;
