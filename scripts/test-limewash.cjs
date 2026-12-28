// 用实际几何投影检查墙皮与砂浆层有没有漏面，量出边缘厚度与露底比例。
'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {P}=require('./isolated-castle.cjs')(),G=P.g3;
const evidence=process.argv[2],rows=[];
const run=(seed,w,h)=>{
 const m=new G.Mesh(),lo=1.29,hi=lo+h;
 assert(P.LIME.paint(m,(t,y,d)=>[w*t,d,y],0,1,lo,hi,{seed,color:'#e9d7b7',ash:seed%2,raised:seed%3,small:seed%3}));
 const {p,n,c}=m;
 assert.equal(p.length,n.length);assert.equal(c.length,p.length);
 assert([p,c,n].every(a=>a.every(Number.isFinite)));
 const W=118,H=85;
 const grid=new Float32Array(W*H);grid.fill(-9);
 const map=i=>[p[i]*W/w,(p[i+2]-lo)*H/h,p[i+1]];
 let tris=0;
 for(let k=0;k<p.length;k+=9){
   const [x,y,z]=map(k),[u,v,d]=map(k+3),[a,b,c]=map(k+6);
   const D=(x-a)*(v-b)-(y-b)*(u-a);
   if(Math.abs(D)<1e-6)continue;
   tris++;
   for(let i=Math.max(0,Math.floor(Math.min(x,u,a)));i<Math.min(W,Math.ceil(Math.max(x,u,a)));i++){
     for(let j=Math.max(0,Math.floor(Math.min(y,v,b)));j<Math.min(H,Math.ceil(Math.max(y,v,b)));j++){
       const X=i+.5123-a,Y=j+.4892-b;
       const A=(X*(v-b)-Y*(u-a))/D,B=((x-a)*Y-(y-b)*X)/D,t=1-A-B;
       if(Math.min(A,B,t)>=-1e-6)grid[j*W+i]=Math.max(grid[j*W+i],A*z+B*d+t*c);
     }
   }
 }
 const nOpen=grid.filter(z=>z<-.044).length,holes=grid.filter(z=>z<-.1).length,maxDepth=-Math.min(...grid);
 assert.equal(holes,0,'漏面 '+seed);
 assert(nOpen>22&&nOpen<grid.length*.464,'破损比例 '+seed);
 assert(maxDepth>.05&&maxDepth<.086);
 rows.push({seed,w,h,tris,nOpen,maxDepth,gaps:holes});
};
for(let k=0;k<88;k++)run(k*437.179,.938+(k%17)*.054,1.81+(k%13)*.09);
if(evidence){fs.mkdirSync(evidence,{recursive:true});fs.writeFileSync(path.join(evidence,'plaster.json'),JSON.stringify(rows,null,2));}
console.log({panels:rows.length,probes:rows.length*118*85,maxGap:Math.max(...rows.map(r=>r.gaps)),minPixels:Math.min(...rows.map(r=>r.nOpen)),maxPixels:Math.max(...rows.map(r=>r.nOpen))});
