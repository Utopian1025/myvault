// node scripts/test-cloak-contact.cjs <证据目录>
// 复现背后看上臂穿出披肩，检查上臂和前臂真实网格顶点与三角形中心。
// 从背面和四个后斜角作正交投影。用胸骨轴避免转向和前倾造成坐标误差。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {P,make,pet,pair,step}=require('./inspect-traveler.cjs')();
const out=process.argv[2];
if(!out)throw Error('需要证据目录');
fs.mkdirSync(out,{recursive:true});
const ids=Object.keys(P.FOLK_RIG.wear).filter(k=>['sail','herbs','dune','warden'].includes(P.FOLK_RIG.wear[k][4]));
const stats={actors:ids.length,paired:0,angles:0,swim:0,covered:0,maxDepth:0,closest:{},errors:[]};
const meta=new WeakMap();
const take=(name,x,where)=>{
 if(!stats.closest[name]||x<stats.closest[name][0])stats.closest[name]=[x,where];
};
function probes(t){
 if(meta.has(t))return meta.get(t);
 const arm=t.slots.map(name=>/^(arm|sleeve)[RL]$/.test(name));
 const lo=t.mantle.hem,hi=lo+40*9;
 const sleeve=[],surface=[],centers=[];
 for(let k=0;k<t.muscle.length;k++)if(arm[t.muscle[k]])sleeve.push(k*3);
 for(let j=0;j<t.I.length;j+=3){
   const a=t.I[j],b=t.I[j+1],c=t.I[j+2];
   if(a>=lo&&a<hi&&b>=lo&&b<hi&&c>=lo&&c<hi)surface.push(a*3,b*3,c*3);
   if(arm[t.muscle[a]]&&arm[t.muscle[b]]&&arm[t.muscle[c]])centers.push(a*3,b*3,c*3);
 }
 assert(surface.length===40*2*3*8&&sleeve.length>300&&centers.length>900,'采样衣片缺失');
 const flat=Float32Array.from(t.P),visible=[...new Set([...sleeve,...surface])];
 const base={flat,visible,centers,sleeve,surface};
 meta.set(t,base);
 return base;
}
function overlap(f,key,side){
 const {t,P:v}=f.mesh,{style,bones:B}=f.rig;
 const {flat:p,visible,sleeve,surface,centers}=probes(t);
 const [base,X,Y,Z]=B.chest,s=style.scale;
 for(const k of visible){
   const x=v[k]/s-base[0],y=v[k+1]/s-base[1],z=v[k+2]/s-base[2];
   p[k]=X[0]*x+X[1]*y+X[2]*z;
   p[k+1]=Y[0]*x+Y[1]*y+Y[2]*z+side*p[k];
   p[k+2]=Z[0]*x+Z[1]*y+Z[2]*z;
 }
 // 将披领的后片沿高度分段，只与同一高度的袖片检查交叠。
 const groups=Array.from({length:48},()=>[]);
 for(let j=0;j<surface.length;j+=3){
   const A=surface[j],B=surface[j+1],C=surface[j+2];
   const xa=p[A],xb=p[B],xc=p[C];
   if(Math.max(xa,xb,xc)>-.107)continue;
   const ya=p[A+1],yb=p[B+1],yc=p[C+1],za=p[A+2],zb=p[B+2],zc=p[C+2];
   const disc=(zb-zc)*(ya-yc)+(yc-yb)*(za-zc);
   if(Math.abs(disc)<1e-6)continue;
   const q={xa,xb,xc,ya,yb,yc,za,zb,zc,disc,min:Math.min(ya,yb,yc),max:Math.max(ya,yb,yc)};
   for(let row=Math.max(0,Math.floor(Math.min(za,zb,zc)*20));row<=Math.min(47,Math.floor(Math.max(za,zb,zc)*20));row++)groups[row].push(q);
 }
 let closest=Infinity,hit;
 function check(x,y,z,index){
   if(x>-.107||Math.abs(y-side*x)>1.16*style.breadth||z<.356||z>=2.4)return;
   let back=Infinity;
   for(const q of groups[Math.floor(z*20)]){
     if(y<q.min||y>q.max)continue;
     const {ya,yb,yc,za,zb,zc,xa,xb,xc,disc}=q;
     const u=((zb-zc)*(y-yc)+(yc-yb)*(z-zc))/disc;
     if(u<0||u>1)continue;
     const v=((zc-za)*(y-yc)+(ya-yc)*(z-zc))/disc;
     if(v<0||u+v>1)continue;
     back=Math.min(back,u*xa+v*xb+(1-u-v)*xc);
   }
   if(!Number.isFinite(back))return;
   stats.covered++;
   const gap=x-back;
   if(gap<closest){closest=gap;hit=[index,x,y,z];}
 }
 for(const j of sleeve)check(p[j],p[j+1],p[j+2],j/3);
 for(let k=0;k<centers.length;k+=3){
   const a=centers[k],b=centers[k+1],c=centers[k+2];
   check((p[a]+p[b]+p[c])/3,(p[a+1]+p[b+1]+p[c+1])/3,(p[a+2]+p[b+2]+p[c+2])/3,-k/3-1);
 }
 stats.angles++;
 if(!hit)return;
 if(closest<-.0001)stats.errors.push([key,side,closest,hit]);
 take(style.cut,closest,[key,side,hit]);
 stats.maxDepth=Math.max(stats.maxDepth,-closest);
}
function inspect(a,key){
 const both=pair(a);
 assert.equal(both.cloth.t,a.frame.mesh.t);
 if(a.frame.mesh.t.mantle)for(const side of [-.68,-.41,0,.41,.68])overlap(a.frame,key,side);
 stats.paired++;
}
for(const id of ids){
 const p=pet(id);
 for(const state of ['idle','crouch','carry','sip','wood','rod','eat','glide','sit'])inspect(step(id,state,.894,.51,{p},{snap:true}).a,id+'/'+state);
 for(const speed of [1,1.42]){
   const {fp,a:initial}=step(id,'walk',2,.01,{p},{snap:true});
   const cycle=initial.frame.rig.style.scale*3.632*1.155/2.83;
   for(let i=0;i<16;i++){
     fp.q.u=19+cycle*i*Math.cos(fp.yaw)/16;fp.q.v=18+cycle*i*Math.sin(fp.yaw)/16;
     const a=make(fp,{kind:'hand',walking:true,moving:true,walk:speed,t:2+i*.061+(speed===1?0:1.918)},{snap:true});
     assert(Math.abs(a.frame.move.d/cycle-i/16)<.0001);
     inspect(a,id+'/'+speed+'/'+i);
   }
 }
}
// 胸骨局部 X 朝腹面。掌背不能穿到披肩背面，抬起时给眼睛和口鼻留净空。
for(const id of Object.keys(P.SPECIES)){
 const p=pet(id);
 let prev;
 for(let j=0;j<32;j++){
   const t=j*Math.PI*2/3.853/32,who=id+'/swim/'+j;
   const {a}=step(id,'swim',t,.51,{p},{snap:true});
   inspect(a,who);stats.swim++;
   const f=a.frame,s=f.rig.style.scale,loc=P.FOLK_RIG.math.local;
   const arms=[];
   for(const side of [0,1]){
     const paw=loc(f.rig.bones.chest,f.fore[side].map(x=>x/s));
     const elbow=loc(f.rig.bones.chest,f.elbows[side].map(x=>x/s));
     take('palm',paw[0],who);
     if(paw[0]<.3)stats.errors.push([who,'手背越胸',paw]);
     if(prev){
       const delta=Math.hypot(...elbow.map((v,k)=>v-prev[side][k]));
       stats.maxSwing=Math.max(stats.maxSwing||0,delta);
       if(delta>.401)stats.errors.push([who,'手肘跳动',delta]);
     }
     arms.push(elbow);
   }
   prev=arms;
   const mesh=f.mesh,v=mesh.P;
   const digit=mesh.t.slots.map(name=>/^(thumb|paw|finger)/.test(name));
   let eye=Infinity,mouth=Infinity;
   for(let k=0;k<mesh.t.muscle.length;k++){
     if(!digit[mesh.t.muscle[k]])continue;
     const x=v[3*k],y=v[3*k+1],z=v[3*k+2];
     eye=Math.min(eye,(x-f.eye[0])**2+(y-f.eye[1])**2+(z-f.eye[2])**2);
     mouth=Math.min(mouth,(x-f.mouth[0])**2+(y-f.mouth[1])**2+(z-f.mouth[2])**2);
   }
   take('eye',Math.sqrt(eye)/s,who);take('mouth',Math.sqrt(mouth)/s,who);
   if(eye<(.215*s)**2||mouth<(.17*s)**2)stats.errors.push([who,'手指挡住口鼻']);
 }
}
fs.writeFileSync(path.join(out,'contact.json'),JSON.stringify(stats,null,2));
console.log({...stats,closest:stats.closest,errors:stats.errors.length,examples:stats.errors.slice(0,3)});
assert(stats.actors===21&&stats.paired===21*41+45*32&&stats.swim===45*32&&stats.angles===21*73*5&&stats.covered>10000);
assert.equal(stats.errors.length,0,'衣袖或划水姿势异常');
