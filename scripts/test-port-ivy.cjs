// node scripts/test-port-ivy.cjs OUT [--before=旧版metro3d.js]
// 保留街景里的真实窗框、藤叶、篷架、树干和枝条。只在独立上下文中加取样口。
'use strict';
const path=require('node:path'),fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {box,tree,query}=require('./nearby-triangles.cjs');
require('node:os').setPriority(12);
const ctx=vm.createContext({window:{},console,performance,Date});
const P=require('./load-landscapes.cjs')(ctx),G=P.g3,M=G.MAT,K=2.83/1.155;
const old=process.argv.find(v=>v.startsWith('--before='))?.slice(9);
const file=old||path.resolve(__dirname,'../renderer/js/metro3d.js');
const source=fs.readFileSync(file,'utf8')
  .replace(/function vineLeaf\([^)]*\)\{/,'$&try{PP.qa.push({m,start:m.p.length});')
  .replace(/\n  \}\r?\n  function raceme\(/,'\n    }finally{PP.qa.at(-1).end=m.p.length;}\n  }\n  function raceme(')
  .replace('loft(m,rings,k=>mix(knot,tone,','PP.qaTrunk=[rings];loft(m,rings,k=>mix(knot,tone,')
  .replace('loft(m,skin,j=>','PP.qaTrunk.push(skin);loft(m,skin,j=>')
  .replace('  PP.METRO3D={','  PP.junction={frame,treePlan,burl,streetBark,quayBirch,grove,sites,windowGardens,streetPlanting,espalier,cornice,bakePorch}; PP.METRO3D={');
P.qa=[];vm.runInContext(source,ctx,{filename:file});
const A=P.junction,ok=()=>({before:!!old,issues:[],rows:[]}),report=ok();
const faces=m=>{
  const out=[];
  for(let j=0;j<m.p.length;j+=9){
    const a=[0,3,6].map(h=>m.p.slice(j+h,j+h+3));
    const f=box(...a);f.mat=m.m[j/3]&31;f.index=j/9;out.push(f);
  }
  return out;
};
function countCuts(m,solid){
  const bag={n:0,first:[]};
  for(const a of faces(m))query(solid,a,b=>{
    bag.n++;
    if(bag.first.length<3)bag.first.push([a.mat,a.index,b.mat,b.index,a.a]);
  });
  return bag;
}
function wind(){
  const q={leaves:0,faces:0,missed:0,bad:0,minDot:1,tip:0,root:0,wind:0,hinges:0};
  for(const {m,start,end}of P.qa){
    q.leaves++;
    const vertices=new Map();
    for(let k=start;k<end;k+=9){
      if((m.m[k/3]&31)!==M.leaf)continue;
      q.faces++;
      const edge=t=>[m.p[k+t]-m.p[k],m.p[k+t+1]-m.p[k+1],(m.p[k+t+2]-m.p[k+2])/K];
      const [a,b,c]=edge(3),[x,y,z]=edge(6),A=b*z-c*y,B=c*x-a*z,C=a*y-b*x;
      const length=Math.hypot(A,B,C);
      for(let i=k;i<k+9;i+=3){
        const key=m.p.slice(i,i+3).join(','),d=m.n.slice(i,i+3),v=m.w[i/3]-1048576;
        const dot=(A*d[0]+B*d[1]+C*d[2])/length;
        q.minDot=Math.min(q.minDot,dot);
        if(!Number.isFinite(dot)||dot<=0||length<1e-9)q.bad++;
        if(v<0||v>=1048576){q.missed++;continue;}
        const t=(v>>6)&63,weight=v>>16;
        if(![11,15].includes((v>>12)&15))q.bad++;
        if(t===0){q.root++;if(weight)q.bad++;}
        if(t===63){q.tip++;if(!weight)q.bad++;}
        q.wind=Math.max(weight,q.wind);
        if(vertices.has(key)&&vertices.get(key)!==[...d,v].join(','))q.hinges++;
        vertices.set(key,[...d,v].join(','));
      }
    }
  }
  P.qa=[];return q;
}
// 从斜生枝的第一圈顶点沿 x 轴过实际母干三角截面。中心线在里面不能替代整圈都在里面。
function bark(){
  if(!P.qaTrunk)return {notAvailable:true};
  const [trunk,...fork]=P.qaTrunk;
  const tri=[];
  for(let k=1;k<trunk.length;k++){
    const a=trunk[k-1],b=trunk[k];
    for(let j=0;j<a.length;j++){
      const h=(j+1)%a.length;tri.push([a[j],a[h],b[h]],[a[j],b[h],b[j]]);
    }
  }
  let outside=0,closest=Infinity,n=0;
  for(let i=0;i<fork.length;i+=2)for(const [x,y,z]of fork[i][0]){
    const rx=[];
    for(const [a,b,c]of tri){
      const u=b[1]-a[1],v=b[2]-a[2],s=c[1]-a[1],t=c[2]-a[2],det=u*t-v*s;
      if(Math.abs(det)<1e-12)continue;
      const j=((y-a[1])*t-(z-a[2])*s)/det,h=(u*(z-a[2])-v*(y-a[1]))/det;
      if(j<0||h<0||j+h>1)continue;
      const hit=a[0]+(b[0]-a[0])*j+(c[0]-a[0])*h;
      if(!rx.some(r=>Math.abs(r-hit)<1e-9))rx.push(hit);
    }
    closest=Math.min(closest,...rx.map(a=>Math.abs(a-x)));
    if(rx.filter(a=>a>x).length%2!==1)outside++;
    n++;
  }
  return {n,outside,closest};
}
for(const season of ['spring','summer','autumn','winter']){
  const winter=season==='winter',spring=season==='spring',autumn=season==='autumn',s=A.sites[1];
  P.qa=[];const row={season};report.rows.push(row);
  const fresh=fn=>{const m=new G.Mesh();fn(m);return m;};
  const canopy=tree(faces(fresh(m=>{for(const d of [-1,1])A.cornice(m,s.pt,d*1.557,d*(s.w-.025),s.d+.145,9.249,.978,1.042,'#a05638','#ceb286','#7b614f',winter,7);})));
  row.trellis=countCuts(fresh(m=>{
    for(const d of [-1,1])A.espalier(m,A.frame(s.pt,0,s.d+.17),d*(s.w-.148),d,2+d,!winter,true);
  }),canopy);
  for(const rich of [false,true])row[rich?'close':'base']=countCuts(fresh(m=>A.windowGardens(m,1,winter,rich)),canopy);
  for(const i of [2,3])for(const rich of [false,true])fresh(m=>A.windowGardens(m,i,winter,rich));
  for(const i of [0,2]){
    const p=A.treePlan(i,winter,spring,autumn),[x,y,r]=A.grove[i];
    fresh(m=>A.burl(m,p.profile,[x,y,p.z],r,winter,i));
  }
  const plan=A.treePlan(1,winter,spring,autumn);
  for(const rich of [false,true])fresh(m=>A.quayBirch(m,1,plan,rich,winter));
  row.bark=bark();row.wind=wind();
  const requests=[];
  G.detail=(m,k)=>requests.push(k);
  const key='sill-'+(winter?'snow-':'green-')+'1';
  for(const t of [-s.d+.75,-.1,s.d-.47,s.d+1.75,s.d+8]){
    requests.length=0;
    fresh(m=>A.streetPlanting(m,{season,player:{u:s.cx+s.dx*t,v:s.cy+s.dy*t}}));
    if(!requests.includes(key))(row.absent||=[]).push(t);
  }
  const q=row.wind;
  if(row.trellis.n||row.base.n||row.close.n||row.absent||!row.bark.n||row.bark.outside||!q.root||!q.tip||q.missed||q.bad||q.hinges||q.wind>2)report.issues.push(season);
  console.log(season,row.trellis.n,row.base.n,row.close.n,row.bark,q,row.absent||[]);
}
const out=path.resolve(process.argv[2]);fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'ivy.json'),JSON.stringify(report,null,2));
if(!old)assert(!report.issues.length,'藤叶贴合、风量、篷架或枝根检查未过，详见 ivy.json');
