// 在真实的提交网格上核对侧面和后脑。后脑去掉埋面后应始终由发束、帽檐或头巾封住。
// node scripts/test-port-hair.cjs 输出目录 [--before=同版修改前metro3d.js] [--full] [--ids=dairy,reaper] [--d=3,9,14]
'use strict';
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const {load}=require('./test-vellora-portrait-detail.cjs');
const {box,tree,query}=require('./nearby-triangles.cjs');
const args=process.argv.slice(2),out=args[0],full=args.includes('--full'),before=args.find(q=>q.startsWith('--before='))?.slice(9);
const select=args.find(q=>q.startsWith('--ids='))?.slice(6).split(',');
const dists=args.find(q=>q.startsWith('--d='))?.slice(4).split(',').map(Number)||(full?[2.911,8.337,12.62]:[2.911,8.337]);
const {draw,ids,PP}=load(before),{sin,cos,min,max,hypot,abs,PI}=Math;
const parts=new WeakMap();
function scan(rig){
 const {template,ranges}=rig;
 if(parts.has(template))return parts.get(template);
 const names=Object.entries(ranges).map(([key,r])=>({key,...r,faces:[]}));
 let k=0;
 const I=template.I;
 for(let i=0;i<I.length;i+=3){
   const a=3*I[i],b=3*I[i+1],c=3*I[i+2];
   while(a>=names[k].to)k++;
   assert(b>=names[k].from&&b<names[k].to&&c>=names[k].from&&c<names[k].to);
   names[k].faces.push([a,b,c]);
 }
 const f=Object.fromEntries(names.map(a=>[a.key,a.faces]));
 parts.set(template,f);return f;
}
function outer(faceList,P,x,y,z){
 // 沿设计颅骨指向后发的水平射线求最外落点，单位为设计脸皮半径。
 let best=0;
 for(const [a,b,c]of faceList){
   const Z=P[a+2],U=P[b+2],V=P[c+2];if(z<min(Z,U,V)||z>max(Z,U,V))continue;
   const A=P[a]*y-P[a+1]*x,B=P[b]*y-P[b+1]*x,C=P[c]*y-P[c+1]*x;
   const D=(B-A)*(V-Z)-(C-A)*(U-Z);if(abs(D)<1e-10)continue;
   const s=(-A*(V-Z)-(C-A)*(z-Z))/D,t=((B-A)*(z-Z)+A*(U-Z))/D;
   if(s<-.00001||t<-.00001||s+t>1.00001)continue;
   const dx=P[a]*(1-s-t)+P[b]*s+P[c]*t,dy=P[a+1]*(1-s-t)+P[b+1]*s+P[c+1]*t;
   best=max(best,(x*dx+y*dy)/(x*x+y*y));
 }
 return best;
}
// 额上封口只有在头巾或头发从上方完整盖住时才能省。水平线以外再查冠顶投影。
function cap(F,T,x,y,z){
 for(const [a,b,c] of F){
   const A=T[a+2],B=T[b+2],C=T[c+2];
   if(max(A,B,C)<z)continue;
   const u=T[b]-T[a],v=T[b+1]-T[a+1],w=T[c]-T[a],d=T[c+1]-T[a+1];
   const det=u*d-w*v;if(abs(det)<1e-11)continue;
   const X=x-T[a],Y=y-T[a+1],p=(X*d-Y*w)/det,q=(Y*u-X*v)/det;
   if(min(p,q,1-p-q)>=-.00001&&A+p*(B-A)+q*(C-A)>z-.00003)return true;
 }
 return false;
}

// 静止时肩前的辫梢应受衬衣托住。从胸前向背后发射平行射线，测到同一高度衣身前表面，单位为岛格。
// 只检查耳坠以下的辫子。不能用喉部或手里正在拿的器物替衣身代接。
function hang(F,Q,V,u,v,yaw){
 const c=cos(yaw),s=sin(yaw);
 const project=i=>{const x=V[i]-u,y=V[i+1]-v;return [s*x-c*y,s*y+c*x,V[i+2]];};
 const tips=Array.from(new Set(F.plaits.flat().filter(i=>Q[i+2]<-1.368)));
 const zMin=min(...tips.map(a=>V[a+2])),zMax=max(...tips.map(a=>V[a+2]));
 const front=[];
 for(const tri of F.torso){
   const [a,b,c]=tri.map(project);
   const low=min(a[2],b[2],c[2]),high=max(a[2],b[2],c[2]);
   if(low>zMax||high<zMin)continue;
   const dx=b[0]-a[0],dz=b[2]-a[2],ex=c[0]-a[0],ez=c[2]-a[2],det=dx*ez-dz*ex;
   if(abs(det)<1e-10)continue;
   front.push({a,dx,dz,ex,ez,det,low,high,left:min(a[0],b[0],c[0]),right:max(a[0],b[0],c[0]),b:b[1]-a[1],c:c[1]-a[1]});
 }
 const gap={};
 for(const i of tips){
   const [x,y,z]=project(i),side=Q[i]<0?-1:1;
   for(const f of front){
     if(x<f.left||x>f.right||z<f.low||z>f.high)continue;
     const X=x-f.a[0],Z=z-f.a[2],d=(X*f.ez-Z*f.ex)/f.det,e=(Z*f.dx-X*f.dz)/f.det;
     if(d<-.000001||e<-.000001||d+e>1.000001)continue;
     gap[side]=min(gap[side]??Infinity,y-f.a[1]-d*f.b-e*f.c);
   }
 }
 return Object.values(gap);
}
// 单独看戴帽住民最容易被发块切黑的耳窝。沿左右耳外侧反查肤色。花商、卷发和罩帽允许被完整遮住。
const lobeIds=['farmer','reaper','herder','dairy','keeper','charcoal'];
function auricle(F,Q,C){
 const report={};
 for(const s of [-1,1]){
   const row={hidden:0,n:0,top:0,centers:[]};
   for(const z of [-.117,-.153,-.189,-.225,-.261])for(const y of [.038,.053,.068]){
     let high=0,color=[0,0,0];
     for(const [a,b,c] of F){
       if(max(s*Q[a],s*Q[b],s*Q[c])<high||max(Q[a+2],Q[b+2],Q[c+2])<z||min(Q[a+2],Q[b+2],Q[c+2])>z)continue;
       const x=y-Q[a+1],h=z-Q[a+2],A=Q[b+1]-Q[a+1],B=Q[b+2]-Q[a+2],D=Q[c+1]-Q[a+1],E=Q[c+2]-Q[a+2];
       const den=A*E-D*B;if(abs(den)<1e-10)continue;
       const d=(x*E-h*D)/den,e=(h*A-x*B)/den,r=1-d-e;
       if(min(d,e,r)<-.00001)continue;
       const k=s*(Q[a]*r+Q[b]*d+Q[c]*e);
       if(k>high){high=k;color=[0,1,2].map(j=>Math.round(255*(C[a+j]*r+C[b+j]*d+C[c+j]*e)));}
     }
     if(color[0]<156||color[1]<87)row.hidden++;
     row.top=max(row.top,high);row.n++;
     if(y===.053)row.centers.push(color);
   }
   report[s]=row;
 }
 return report;
}
const veilIds=['farmer','reaper','herder','dairy','cook','tiller','grower','builder','charcoal','miller','netter','boatwright'];
// 正面投影白帽、头巾的边缘。帽内允许收进发根，外沿不能被深色尖片穿出。
function veil(rig){
 const {P,N:normal,I,M}=rig.template,{from,to}=rig.ranges.head;
 const flat=PP.g3.MAT.flat,cloth=PP.g3.MAT.cloth;
 const N=85,w=29,step=.0081,dz=.014;
 const hair=new Float32Array(N*w),bonnet=new Float32Array(N*w);
 for(let k=0;k<M.length;k++){
    const a=I[3*k]*3;
    if(a<from||a>=to||M[k]!==flat&&M[k]!==cloth)continue;
    const b=I[3*k+1]*3,c=I[3*k+2]*3;
    const x=P[a]/step+42,y=P[a+1],z=(P[a+2]-.336)/dz,u=P[b]/step+42,v=(P[b+2]-.336)/dz,r=P[c]/step+42,s=(P[c+2]-.336)/dz;
    if(min(x,u,r)>=N||max(x,u,r)<0||min(z,v,s)>=w||max(z,v,s)<0||max(y,P[b+1],P[c+1])<.19)continue;
    const ux=u-x,vz=v-z,rx=r-x,sz=s-z,det=ux*sz-vz*rx;
    if(abs(det)<1e-10)continue;
    const mask=M[k]===flat?hair:bonnet;
    for(let i=max(0,Math.ceil(min(x,u,r)));i<=min(N-1,max(x,u,r));i++)for(let j=max(0,Math.ceil(min(z,v,s)));j<=min(w-1,max(z,v,s));j++){
      const f=((i-x)*sz-(j-z)*rx)/det,g=((j-z)*ux-(i-x)*vz)/det,h=1-f-g;
      if(min(f,g,h)<-.000001)continue;
      if(mask===bonnet&&normal[a+2]*h+normal[b+2]*f+normal[c+2]*g<-.361)continue;
      const n=i+j*N;
      mask[n]=max(mask[n],y*h+P[b+1]*f+P[c+1]*g);
    }
 }
 const q={n:0,cross:0,furthest:-1};
 for(let j=0;j<hair.length;j++){
    if(bonnet[j]<.198)continue;
    q.n++;
    const diff=hair[j]-bonnet[j];
    if(diff>.0001)q.cross++;
    if(diff>q.furthest){q.furthest=diff;q.xy=[(j%N-42)*step,.336+Math.floor(j/N)*dz];}
 }
 return q;
}
// 滚边和兜帽应是一块连续的布。以头部实际送绘的布料面恢复接缝，过滤首尾三角共享的浮点误差。
function cowl(rig,near){
 const {P,I,M}=rig.template,{from,to}=rig.ranges.plaits||rig.ranges.head;
 const pos=i=>[P[i],P[i+1],P[i+2]],key=p=>p.map(v=>Math.round(v*1e6)).join(',');
 const faces=[],edges=new Map(),links=new Map(),rim=new Map(),touch=(m,s,t)=>{
   if(!m.has(s))m.set(s,new Set());
   m.get(s).add(t);
 };
 for(let k=0;k<M.length;k++){
   const a=I[k*3]*3;if(M[k]!==PP.g3.MAT.cloth||a<from||a>=to)continue;
   const pts=[pos(a),pos(3*I[k*3+1]),pos(3*I[k*3+2])],ids=pts.map(key),j=faces.length;
   faces.push({...box(...pts),j,ids});
   for(let i=0;i<3;i++){
     const a=ids[i],b=ids[(i+1)%3],h=a<b?a+'/'+b:b+'/'+a;
     const e=edges.get(h)||{a,b,adj:[]};e.adj.push(j);edges.set(h,e);
   }
 }
 let bad=0;
 for(const {a,b,adj:r}of edges.values()){
   if(a===b||r.length>2)bad++;
   if(r.length===1){touch(rim,a,b);touch(rim,b,a);}
   if(r.length===2){touch(links,r[0],r[1]);touch(links,r[1],r[0]);}
 }
 const reach=(m,v)=>{
   const nodes=new Set([v]);
   for(const p of nodes)for(const q of m.get(p)||[])nodes.add(q);
   return nodes.size;
 };
 const uncovered=faces.length-reach(links,0);
 const seams=[...rim.values()].filter(s=>s.size!==2).length;
 const stray=rim.size-reach(rim,rim.keys().next().value);
 let cuts=0,first,covered=0;
 const root=tree(faces.slice());
 for(const f of faces)query(root,f,g=>{
   if(g.j<=f.j||f.ids.some(x=>g.ids.includes(x)))return;
   cuts++;first??=[f.a,g.a];
 });
 for(const s of [-1,1])for(const r of [-.042,0,.042])for(const a of [-.19,0,.19]){
   const {eyePos,h}=rig.face||near.face;
   const x=s*eyePos+r,z=h;
   const probe=box([x,.314,z],[x+a,1.08,z+.186],[x+a,1.08,z-.134]);
   query(root,probe,()=>covered++);
 }
 return {faces:faces.length,rim:rim.size,bad,seams,uncovered,stray,cuts,first,covered};
}
const report={hidden:[],ears:[],veils:[],hoods:[],plaits:[],failed:[]};
for(const [i,id] of ids.entries()){
 if(select&&!select.includes(id))continue;
 const {rig}=draw(i,3.111,{},{remote:false});
 const F=scan(rig),R=rig.face.rings,T=rig.template.P;
 if(lobeIds.includes(id)){
   const rays=auricle(F.head,T,rig.template.C);
   report.ears.push({id,rays});
   for(const [s,hit] of Object.entries(rays))if(hit.hidden)report.failed.push([id,'耳窝被切',s,hit.hidden]);
 }
 if(id==='spring'||id==='coppice'){
   for(const d of dists){
     const m=draw(i,.132,{}, {player:{u:0,v:d,z:0},remote:false}).rig;
     const v=cowl(m,rig);report.hoods.push({id,d,...v});
     if(!v.faces||!v.rim||v.bad||v.seams||v.uncovered||v.stray||v.cuts||v.covered)report.failed.push([id,d,'兜帽有开缝、交叉或遮眼',v]);
   }
 }
 if(veilIds.includes(id)){
   for(const d of full?[2.64,8.921,13.77]:[2.64]){
     const {rig}=draw(i,.132,{}, {player:{u:0,v:d,z:0},remote:false});
     const cap=veil(rig);
     report.veils.push({id,d,...cap});
     if(cap.n<580||cap.cross)report.failed.push([id,d,'毛发穿过帽檐',cap]);
   }
 }
 const row={id,n:0,holes:0,min:10};
 for(let k=1;k<R.length;k++){
   if(R[k-1][0][2]<=-.35||R[k][0][2]>=.731)continue;
   for(let j=R[k].length/2+1;j<R[k].length-1;j++){
     const a=R[k-1][j],b=R[k-1][j+1],c=R[k][j+1],d=R[k][j];
     const points=full?[[a,b,c],[a,c,d],[b,c],[a,d]]:[[a,b,c],[a,c,d]];
     for(const q of points){
       const center=a.map((_,k)=>q.reduce((s,p)=>s+p[k],0)/q.length);
       const depth=outer(F.head,T,...center);
       if(depth<row.min){row.min=depth;row.thinnest={k,j,center};}
       row.n++;if(depth<.999)row.holes++;
     }
   }
 }
 const crown=R[R.length-1],root=R[R.length-2],top=crown[0][2],cy=(crown[crown.length/4][1]+crown[crown.length*3/4][1])/2;
 const lid=row.crown={n:0,holes:0,min:10},cover=(id==='coppice'||id==='spring')&&F.plaits?F.plaits.concat(F.head):F.head;
 for(let j=0;j<crown.length;j++){
   const p=(j+1)%crown.length;
   const a=root[j],b=root[p],c=crown[p],d=crown[j];
   for(const q of full?[[a,b,c],[a,c,d],[a,c],[c,d],[d]]:[[a,b,c],[a,c,d]]){
     const center=a.map((_,k)=>q.reduce((s,p)=>s+p[k],0)/q.length);
     const depth=outer(cover,T,...center);
     lid.min=min(lid.min,depth);lid.n++;if(depth<.999)lid.holes++;
   }
   for(const r of full?[0,.25,.5,.75,1]:[0,.57,1]){
     if(r===0&&j)continue;
     lid.n++;if(!cap(cover,T,d[0]*r,cy+(d[1]-cy)*r,top))lid.holes++;
   }
 }
 if(lid.holes)report.failed.push([id,'帽冠缺口',lid.holes,+lid.min.toFixed(5)]);
 report.hidden.push(row);
 if(!row.n||row.holes)report.failed.push([id,'发际缺口',row.holes,+row.min.toFixed(5)]);
}
for(const role of ['garden','reaper','dairy']){
 if(select&&!select.includes(role))continue;
 const i=ids.indexOf(role),site=role==='garden'?PP.METRO3D.sites[i]:null;
 const yaw=site?Math.atan2(site.dy,site.dx):PI*.5,u=site?.cx||0,v=site?.cy||0;
 for(const season of ['summer','winter'])for(const d of dists){
   const row={role,season,d,poses:0,armCuts:0,cuts:0,frames:0,minRoot:Infinity,worst:-10};
   const turns=full?16:5,seen=[];
   for(let k=0;k<turns;k++)for(const key of full?['idle','greet','work','walk']:['greet','work']){
     const t=.03+k/turns*6.621,az=(-1+2*k/(turns-1))*1.214;
     const pose=key==='idle'?{}:key==='greet'?{talk:.863}:key==='work'?{working:true,busy:true}:{step:1,stop:0,pace:t*.817};
     const player={u:u+d*cos(yaw-az),v:v+d*sin(yaw-az),z:0};
     const {rig}=draw(i,t,{...pose,u,v,yaw},{season,player,remote:false});
     const F=scan(rig);if(!F.plaits)continue;
     const Q=rig.template.P,V=rig.P;
     if(role!=='garden'&&d<6.84){
       const gaps=hang(F,Q,V,u,v,yaw);
       assert.equal(gaps.length,role==='dairy'?1:2);
       const v0=row[key]??={lo:10,hi:-10,n:0};
       const lo=min(...gaps),hi=max(...gaps);
       if(lo<v0.lo){v0.lo=lo;v0.az=az;v0.t=t;}
       if(hi>v0.hi){v0.hi=hi;v0.maxAz=az;v0.maxT=t;}
       v0.n+=gaps.length;
     }
     const point=a=>[V[a],V[a+1],V[a+2]];
     const face=([a,b,c])=>box(point(a),point(b),point(c));
     const root=F.plaits.filter(t=>t.some(i=>Q[i+2]>-.299)).map(face);
     const near=(key,tris)=>{
       // 用整片发辫的包围盒作粗选，再按真实三角面相交，不从骨架半径猜穿过的量。
       const x=min(...tris.map(o=>o.x)),y=min(...tris.map(o=>o.y)),z=min(...tris.map(o=>o.z));
       const X=max(...tris.map(o=>o.X)),Y=max(...tris.map(o=>o.Y)),Z=max(...tris.map(o=>o.Z));
       return tree(key.flatMap(n=>F[n].filter(([a,b,c])=>max(V[a+2],V[b+2],V[c+2])>=z&&min(V[a+2],V[b+2],V[c+2])<=Z
         &&max(V[a],V[b],V[c])>=x&&min(V[a],V[b],V[c])<=X&&max(V[a+1],V[b+1],V[c+1])>=y&&min(V[a+1],V[b+1],V[c+1])<=Y).map(face)));
     };
     const head=near(['head'],root);
     let roots=0;
     for(const tri of root)query(head,tri,()=>roots++);
     row.minRoot=min(row.minRoot,roots);
     const braid=F.plaits.filter(t=>t.some(i=>Q[i+2]<-.744)).map(face);
     const arms=near(['upper0','upper1','lower0','lower1','hand0','hand1'],braid);
     const dress=near(['torso'],braid);
     let hit=0,worn=0,at;
     const local=({a,b,c})=>{
       const x=(a[0]+b[0]+c[0])/3-u,y=(a[1]+b[1]+c[1])/3-v;
       return [x*sin(yaw)-y*cos(yaw),y*sin(yaw)+x*cos(yaw),(a[2]+b[2]+c[2])/3].map(x=>+x.toFixed(4));
     };
     for(const f of braid){query(arms,f,g=>{hit++;at??=local(g);});query(dress,f,g=>{worn++;at??=local(g);});}
     row.poses++;row.armCuts+=hit;row.cuts+=worn;
     if(hit+worn){row.frames++;if(seen.length<3)seen.push([key,t,az,hit]);}
     if(hit+worn>row.worst){row.worst=hit+worn;row.pose={key,t,az,hit,worn,at};}
   }
   if(!row.poses){
     if(d<6.84)report.failed.push([role,season,d,'近景未出现发辫']);
     continue;
   }
   for(const key of ['idle','greet','work','walk']){
     const span=row[key];if(!span)continue;
     if(span.lo<-.001||span.hi>(key==='walk'?.072:.044))report.failed.push([role,season,d,key,'发辫离衣襟',span]);
   }
   if(!row.minRoot||row.armCuts||row.cuts)report.failed.push([role,season,d,row.frames,row.minRoot,seen[0]]);
   report.plaits.push(row);
 }
}
fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'hair.json'),JSON.stringify(report,null,2));
console.log('rays',report.hidden.reduce((n,g)=>n+g.n+g.crown.n,0),'cap rays',report.veils.reduce((n,g)=>n+g.n,0),'plait poses',report.plaits.reduce((n,g)=>n+g.poses,0),'issues',report.failed.slice(0,16));
assert(report.hidden.length>0);if(!before)assert.equal(report.failed.length,0);
