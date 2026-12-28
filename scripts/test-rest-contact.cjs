// node scripts/test-rest-contact.cjs [输出目录]
// 独立只读账本。逐一打开正式家具，量取真实提交的衣服、头、被面和鞋底。
// 第一、三视角只允许多出自己的头。被面用共享索引检查闭合性和卷边厚度。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {P,A,pet,make,draw,pair}=require('./inspect-traveler.cjs')();
const castle=require('./isolated-castle.cjs')(),F=castle.P.FORT,U=castle.P.FURN,K=2.83/1.155;
P.econ.E=()=>castle.econ;
const bodies=new Map(),names=Object.keys(P.FOLK_RIG.wear);
assert.equal(names.length,45);
function placement(name){
 let f,prop;
 if(typeof name==='number'){
 const b=F.FIX.find(o=>o.id===name),{u,v,dz,yaw}=b.spot;
 return {...b,spot:{u,v,z:dz,yaw:yaw==null?Math.atan2(b.at[1]-v,b.at[0]-u):yaw+(b.F?.rot||0)}};}
 if(name==='loom'){const b=F.FIX.find(o=>o.id===166);prop={...b,sleeper:{...b.sleeper,z:b.sleeper.dz}};f='bed';}
 else{f=name;const it={f,u:12,v:9,r:0,room:'bedroom'},spot=U.seat(it);spot.yaw=f==='bed'||f==='bench'?0:Math.PI/2;
 prop={id:971,f,it,spot,do:U.D[f].use,at:[...U.front(it),1]};}
 return prop;
}
function pose(sp,name,tm=2,look=-.31,alt={}){
 const pr=placement(name),spot=pr.sleeper||pr.spot;
 if(!bodies.has(sp))bodies.set(sp,pet(sp));const p=bodies.get(sp);p.d.id='tester';p.action='fp';p.n={energy:3,thirst:2,fun:19};P.G.pets=[p];
 const fp={p,q:{u:spot.u,v:spot.v-.071,z:0,lv:1},yaw:spot.yaw||0,pitch:look,keys:new Set(),...alt};
 P.HEARTH.start(fp,{k:'prop',pr},{yaw:fp.yaw,pitch:fp.pitch,eye:[13,12,7]});
 const h=fp.hearth;if(!h)throw Error('not seated '+name);
 h.t=.97+tm;h.time=tm;h.state=tm>0&&h.quilt?'lie':'sit';
 const a=make(fp,{t:1.66+tm},{snap:true}),f=a.frame;
 const mesh=alt.checkPair?pair(a):draw(a,false,false);
 const center=P.EQUIPMENT.local(f,h.chair);
 return {a,p,f,h,fp,center,mesh};
}

const round=a=>+a.toFixed(5);
const stats={species:names.length,poses:0,paired:0,quilts:0,edges:0,vertices:0,frames:{},failures:{},worst:{}};

function check(test,type,tag,value){
 if(test)return;
 const q=stats.failures[type]||={count:0,shown:[]};
 if(q.count++<4)q.shown.push([tag,value]);
}
function lower(key,v,tag){
 if(!stats.worst[key]||stats.worst[key][0]>v)stats.worst[key]=[round(v),tag];
}
const cached=new WeakSet();
function textileIslands(mesh,accept){
  const ids=new Map(),groups=[],vtx=[];
  function point(a){
    const p=mesh.p.slice(a,a+3),s=p.map(v=>Math.round(v*100000)).join(',');
    if(!ids.has(s)){ids.set(s,vtx.length);vtx.push(p);}
    return ids.get(s);
  }
  const surfaces=[],links=[];
  for(let i=0;i<mesh.m.length;i+=3){
    if(mesh.m[i]%32!==castle.P.g3.MAT.cloth||!accept(mesh.m[i]>>5))continue;
    const pts=[0,1,2].map(k=>point(3*(i+k)));
    const face={pts,used:false};
    surfaces.push(face);
    for(const v of pts)(links[v]||=[]).push(face);
  }
  for(const start of surfaces){
    if(start.used)continue;
    const stack=[start],edges=new Map(),lo=[1e3,1e3,1e3],hi=[-1e3,-1e3,-1e3];
    let count=0;
    while(stack.length){
      const face=stack.pop();if(face.used)continue;
      face.used=true;count++;
      for(let i=0;i<3;i++){
        const x=face.pts[i],y=face.pts[(i+1)%3],key=Math.min(x,y)*1e6+Math.max(x,y);
        const edge=edges.get(key)||[0,0];
        edge[0]++;edge[1]+=x<y?1:-1;edges.set(key,edge);
        for(const next of links[x])if(!next.used)stack.push(next);
        for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],vtx[x][j]);hi[j]=Math.max(hi[j],vtx[x][j]);}
      }
    }
    groups.push({count,lo:lo.map(round),hi:hi.map(round),holes:[...edges.values()].filter(x=>x[0]!==2||x[1]).length});
  }
  return groups;
}
const bedroom=F.build({focus:'bedroom'}),diy=new castle.P.g3.Mesh();
U.build(diy,[placement('bed').it],{S:F.FS});
const fixedPads=textileIslands(bedroom,k=>k===166).filter(p=>p.count>=64);
const portable=textileIslands(diy,()=>true).filter(p=>p.count>=64);
assert(fixedPads.length>=6&&portable.length>=5,'缺少实物床垫、绗被或枕头');
for(const layer of [...fixedPads,...portable])assert(layer.holes===0&&layer.hi[2]>layer.lo[2]+.137,'床褥缺底、翻面或开缝 '+JSON.stringify(layer));
stats.furniture=[fixedPads,portable].map(layers=>layers.map(layer=>layer.count));
const pads=new Map();
function sample(q){
 const h=q.h,f=q.f,pr=h.pr;
 const diy=pr.it,prop=F.FIX.find(p=>p.id===pr.id);
 const room=prop?.room,base=diy?0:F.Z[prop.lv];
 let meshes=pads.get(pr.f||pr.id);
 if(!meshes){
    const m=diy?new castle.P.g3.Mesh():F.build({focus:room});
    if(diy)U.build(m,[pr.it],{S:F.FS});
    meshes=[];
    for(let j=0;j<m.m.length;j+=3){
      if(!diy&&(m.m[j]>>5)!==pr.id)continue;
      const triangle=m.p.slice(j*3,j*3+9);
      const [a,b,c,d,e,g,l,z,w]=triangle;
      const area=(d-a)*(z-b)-(l-a)*(e-b);
      if(Math.abs(area)>1e-8)meshes.push([a,b,c-base,d,e,g-base,l,z,w-base,area]);
    }
    pads.set(pr.f||pr.id,meshes);
 }
 const probe=point=>{
    const [X,Y,H]=point;
    let high=-1e4;
    for(const [a,b,c,d,e,g,l,z,w,area] of meshes){
      const u=((X-a)*(z-b)-(Y-b)*(l-a))/area,v=((Y-b)*(d-a)-(X-a)*(e-b))/area;
      if(u<-.00001||v<-.00001||1-u-v<-.00001)continue;
      const h=c+u*(g-c)+v*(w-c);
      if(h<H+.8&&h>high)high=h;
    }
    return H-high;
 };
 return [probe(f.origin),probe(P.EQUIPMENT.world(f,f.hind[0])),probe(P.EQUIPMENT.world(f,f.hind[1]))];
}
function closed(shape,tag){
 const {P,N,I}=shape;
 if(!cached.has(I)){
  const edges=new Map();
  for(let j=0;j<I.length;j++){
    const a=I[j],b=I[j%3===2?j-2:j+1];
    assert(a!==b,'退化边 '+tag);
    const key=Math.min(a,b)*P.length+Math.max(a,b);
    const edge=edges.get(key)||[0,0];
    edge[0]++;edge[1]+=a<b?1:-1;edges.set(key,edge);
  }
  for(const [k,[n,d]] of edges)assert(n===2&&d===0,'被套破洞或翻面 '+tag+' '+[k,n,d]);
  assert.equal(P.length/3-edges.size+I.length/3,2,'被面没有闭合');
  cached.add(I);stats.edges+=edges.size;
 }
 let smallest=1;
 for(let j=0;j<P.length;j+=3){
   const norm=N[j]**2+N[j+1]**2+N[j+2]**2;
   assert(Number.isFinite(P[j]+P[j+1]+P[j+2])&&Math.abs(norm-1)<.002,'无效被面 '+tag);
   if(j<P.length/2)smallest=Math.min(smallest,P[j+1]-P[j+P.length/2+1]);
 }
 lower('fabricThickness',smallest,tag);
 check(smallest>.018,'翻面或过薄',tag,smallest);
 stats.quilts++;
}
// 按绗线三角形逐个投影。弧角拉紧后，同一行缝线的前后位置不再全相等。
function quiltSurface(quilt){
 const {shape:{P},rows,cols}=quilt,n=cols+1,triangles=Array.from({length:rows},()=>[]);
 const left=P[(cols/2)*3+2],right=P[(rows*n+cols/2)*3+2],dx=(right-left)/rows;
 const add=(row,a,b,c)=>{
   const x=P[a+2],y=P[a],z=P[a+1];
   const u=P[b+2]-x,v=P[b]-y,h=P[b+1]-z;
   const r=P[c+2]-x,t=P[c]-y,d=P[c+1]-z;
   const factor=1/(u*t-r*v);
   assert(factor>0&&Number.isFinite(factor),'被面三角形翻转');
   const minY=Math.min(y,P[b],P[c]),maxY=Math.max(y,P[b],P[c]);
   triangles[row].push((px,py)=>{
     if(py<minY||py>maxY)return Infinity;
     const x0=px-x,y0=py-y;
     const l=(x0*t-y0*r)*factor,w=(y0*u-x0*v)*factor;
     return l>=-1e-7&&w>=-1e-7&&l+w<=1.0000001?z+l*h+w*d:Infinity;
   });
 };
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
   const a=3*(j*n+i),b=a+n*3;
   add(j,a,b,a+3);
   add(j,b+3,a+3,b);
 }
 const height=(x,y)=>{
   const j=Math.floor((x-left)/dx);
   for(let k=Math.max(0,j-2);k<=Math.min(rows-1,j+2);k++)for(const test of triangles[k]){
     const z=test(x,y);if(z!==Infinity)return z;
   }
   return Infinity;
 };
 return {left,right,height};
}
function survey(q,tag){
 const {f,h,mesh,center,fp,a}=q,{rest}=f.move;
 const [cx,cy,cz]=center,quilt=a.quilt,{p,t}=mesh.cloth;
 const labels=t.slots;
 const near=Math.min(...f.hind.map(v=>v[2]))-cz;
 let head=10,back=10,shoe=-99,pad=9,deep=9,edge=9,above=10,legs=0,upper=9;
 const arms=labels.map(x=>/^(arm|paw|finger|sleeve|thumb|collar|chest)/.test(x));
 const mask=labels.map(x=>/^boot|^(thigh|leg)/.test(x));
 const ids=labels.map(x=>/^boot/.test(x));
 const Q=quilt?.shape.P,width=quilt?.cols,rows=quilt?.rows;
 const {left,right,height}=quilt?quiltSurface(quilt):{};
 if(quilt){
   closed(quilt.shape,tag);
   check(mesh.batches.some(x=>x.t.I===quilt.shape.I),'没有提交被子',tag,mesh.batches.length);
   assert.equal(quilt.key,'bedspread-'+rest.quilt);
   // 收紧边角时绗线可能掉进布内。量每个刺绣三角面的中心到真实被面之间的距离。
   const stitches=quilt.detail.shape,{I:si,P:sp}=stitches;
   let near=1000,far=-1000;
   for(let j=0;j<si.length;j+=3){
     const a=3*si[j],b=3*si[j+1],c=3*si[j+2];
     const x=(sp[a+2]+sp[b+2]+sp[c+2])/3,y=(sp[a]+sp[b]+sp[c])/3;
     const lift=(sp[a+1]+sp[b+1]+sp[c+1])/3-height(x,y);
     near=Math.min(near,lift);far=Math.max(far,lift);
   }
   lower('thread',near,tag);lower('threadHigh',-far,tag);
   stats.stitches=(stats.stitches||0)+si.length/3;
   stats.threadPeak=Math.max(stats.threadPeak||0,si.length/3);
   check(near>.001&&far<.083,'绗线穿布或悬空',tag,[near,far]);
 }
 const body=f.mesh.P;
 for(let i=0,j=0;i<body.length;i+=3,j++){
   const k=t.muscle[j],x=body[i],y=body[i+1],z=body[i+2];
   if(ids[k])shoe=Math.max(shoe,x-cx);
   if(arms[k])upper=Math.min(upper,z-cz);
   if(mask[k]){
      legs++;
      if(!rest.front)deep=Math.min(deep,z-cz);
      else if(z-cz<-.007)edge=Math.min(edge,x-cx-rest.front);
   }
   if(labels[k]==='pelvis')pad=Math.min(pad,z-cz);
   if(rest.quilt==='loom'&&f.rig.lie===1&&x-cx<-2.16&&y-cy>-1.337&&y-cy<.676&&
      (labels[k]==='streamer'||labels[k]==='scarf')){
      lower('scarfOnPillow',z-cz-.304,tag);
      check(z-cz>.302,'巾尾埋在枕头里',tag,z-cz);
   }
   if(!quilt||x<left||x>right)continue;
   const top=height(x,y);
   above=Math.min(above,top-z);
 }
 assert(legs>0);
 const face=f.face.headMesh.P;
 for(let i=0;i<face.length;i+=3){
   const x=face[i]-cx,y=face[i+1]-cy,z=face[i+2]-cz;
   head=Math.min(head,z);
   if(z<1.63)back=Math.min(back,x);
 }
 lower('torsoAndArms',upper,tag);
 check(upper>.026,'臂膀或躯干穿入坐面',tag,upper);
 const len=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
 const bind=P.FOLK_RIG.bind,s=f.rig.style.scale;
 for(let i=0;i<2;i++){
   const upper=len(f.shoulders[i],f.elbows[i]),fore=len(f.elbows[i],f.wrists[i]),palm=len(f.wrists[i],f.fore[i]);
   const thigh=len(f.hips[i],f.knees[i]),shin=len(f.knees[i],f.ankles[i]);
   // 抓卷时腕部弯曲，量上臂、尺骨及掌根到握点的各段长度。
   const sleeve=s*f.rig.style.sleeve;
   check(Math.abs(upper-bind.upper*sleeve)<1e-6&&Math.abs(fore-(bind.lower-bind.paw)*sleeve)<1e-6&&
     Math.abs(palm-bind.paw*sleeve)<1e-6,'手臂拉伸',tag,[upper,fore,palm]);
   if(a.actualGrips?.[i])check(len(f.fore[i],a.actualGrips[i])<1e-6,'书页离手',tag,[f.fore[i],a.actualGrips[i]]);
   check(Math.abs(thigh-bind.thigh*s)<1e-6&&Math.abs(shin-bind.leg*s)<1e-6,'下肢拉伸',tag,[thigh,shin]);
   check(len(f.neck,f.shoulders[i])<1.2*s&&f.neck[2]>.51*s,'肩颈断开',tag,[...f.neck]);
 }
 check(Math.abs(pad)<.051,'臀部离座面',tag,pad);
 if(h.pr.it||h.bed||h.pr.id===140||h.pr.id===168||h.pr.id===169){
    const [hip,L,R]=sample(q);
    lower('seatSolid',hip,tag);lower('seatGap',-hip,tag);
    check(hip>=-.061&&hip<.085,'臀部与真实承托面断开',tag,hip);
    if(!rest.front){
      lower('heelSolid',Math.min(L,R),tag);
      check(Math.min(L,R)>-.052&&Math.max(L,R)<.197,'脚与真实承托面断开',tag,[L,R]);
    }
 }
 if(rest.front){
   lower('seatEdge',edge,tag);
   check(edge>.015,'小腿穿进座面',tag,edge);
   check(near>-.89&&near<-.36,'垂脚异常',tag,near);
 }else{
   lower('legClearance',deep,tag);
   check(deep>-.005,'鞋或小腿穿进坐垫',tag,deep);
   check(near>=-.005&&near<.056,'没有托住鞋底',tag,near);
 }
 if(rest.quilt){
   const nest=rest.quilt==='nest',loom=rest.quilt==='loom';
   if(f.rig.lie>.003)check(!!quilt,'被子不见了',tag,0);
   if(quilt){
     lower('coverContact',above,tag);
     check(above>.011,'衣服穿出被子',tag,above);
     if(f.rig.lie>.993){
       lower('toeToHem',right-cx-shoe,tag);
       check(right-cx-shoe>-.013,'鞋尖露在被子外',tag,right-cx-shoe);
     }
   }
   const depth=loom?2.043:nest?3.154:8.711;
   lower('shoeToEdge',depth-shoe,tag);
   check(shoe<depth+.007,'鞋尖悬空',tag,shoe-depth);
   if(f.rig.lie>.993){
      lower('pillow',head,tag);lower('pillowHigh',-head,tag);
      check(head>=.267&&head<.421,'后脑沉入或离开枕头',tag,head);
      const eye=P.EQUIPMENT.local(f,a.eyeWorld);
      const goal=f.rig.lie===1?-K*rest.pillow:f.eye[0]-rest.slide*f.rig.lie;
      check(Math.abs(eye[0]-cx-goal)<.0001,'枕位走偏',tag,eye[0]-cx);
   }
   if(loom){
      const clear=back+K*(4.925-3.242);
      lower('headboard',clear,tag);check(clear>.006,'头耳穿过床头',tag,clear);
   }
 }
 stats.poses++;
 stats.paired+=Number(!!fp.checkPair);
 stats.vertices+=p.length/3+face.length/3+(quilt?Q.length/3:0);
 stats.frames[h.kind]=(stats.frames[h.kind]||0)+1;
 return {above,edge,deep,shoe,pad,near};
}
for(const sp of names){
 const scenes=['loom','bed','petbed','armchair','chair','rocker','rocker0','stool','sofa','bench','beanbag',140,159,168,169];
 for(const name of scenes){
   const bed=['loom','bed','petbed'].includes(name);
   const times=bed?(name==='loom'?[0,.23,.42,.59,.78,.84,.88,.91,.94,.97,1,1.1]:[0,.58,1.1]):[0];
   for(const t of times){
      const paired=t>1||name==='chair'||name===140;
      const q=pose(sp,name,t,-.31,{checkPair:paired,crouch:true});
      survey(q,[sp,name,t].join('/'));
   }
 }
 const p=bodies.get(sp),fp={p,q:{u:15,v:14,z:3,lv:2},yaw:.747,pitch:-.534,keys:new Set()};
 const standing=make(fp,{t:7.951},{snap:true}),duck=make({...fp,crouch:true},{t:7.951},{snap:true});
 const folded=pair(duck),frame=duck.frame;
 const lowerHead=standing.frame.eye[2]-frame.eye[2];
 check(lowerHead>.432,'没有低头下蹲',sp,lowerHead);
 const minZ=Math.min(...[...folded.cloth.p].filter((_,j)=>j%3===2))-fp.q.z;
 lower('squatBottom',minZ,sp);
 check(Math.abs(minZ)<.041,'蹲伏时脚底错误',sp,minZ);
 for(const side of [0,1]){
   const mid=frame.knees[side];
   check(mid[0]>.209&&mid[2]>.523&&mid[2]<frame.hips[side][2],'膝盖反向或深蹲失真',sp,mid);
   const shoulder=frame.shoulders[side],hand=frame.fore[side];
   check(shoulder[2]>hand[2]&&hand[2]>.319,'蹲伏时手臂不自然',sp,hand);
 }
 stats.poses++;stats.paired++;
}
// 抽测弧面坐垫在不同充棉量、褶皱与精度下的尺寸、法线和封闭性。
stats.pillows=0;
for(const flat of [0,.32,.86,1])for(const segments of [12,16,20]){
 const m=new castle.P.g3.Mesh();m.pk(166);
 const lo=[4.113,-1.034,1.807],hi=[4.876,.596,2.551];
 F.softPillow(m,(x,y,z)=>[x,y,z],...lo.slice(0,2),...hi.slice(0,2),lo[2],hi[2],'#f0e2ce',
   {seam:'#9d7863',flat,segments,seed:flat*2.31});
 const edges=new Map();
 for(let k=0;k<m.p.length;k+=3){
   assert.equal(m.m[k/3]>>5,166);
   assert(Math.abs(Math.hypot(...m.n.slice(k,k+3))-1)<.00001);
   const a=m.p.slice(k,k+3),j=k%9===6?k-6:k+3,b=m.p.slice(j,j+3);
   assert(a.every((x,d)=>x>=lo[d]-1e-8&&x<=hi[d]+1e-8));
   const key=[a.join('/'),b.join('/')].sort().join(':');
   edges.set(key,(edges.get(key)||0)+1);
 }
 assert([...edges.values()].every(x=>x===2),'枕面封边破口');
 assert(m.p.length/9===16*segments);
 stats.pillows++;
}
for(const incline of [.56,1.21,Math.PI/2]){
 const m=new castle.P.g3.Mesh(),s=Math.sin(incline),c=Math.cos(incline);
 const P=(x,y,z)=>[x*c+z*s/2.45,y,z*c-x*s*2.45];
 F.softPillow(m,P,-1,-1,1,1,0,.43,'#d8caaa',{segments:16});
 for(const sign of [-1,1]){
   const center=P(0,0,sign<0?0:.43);
   let n=0;
   for(let i=0;i<m.p.length;i+=3)if(center.every((x,k)=>Math.abs(x-m.p[i+k])<1e-8)){
     const [X,Y,Z]=m.n.slice(i,i+3);
     assert(Math.hypot(X-sign*s,Y,Z-sign*c)<1e-7,'立式靠垫顶底法线异常');
     n++;
   }
   assert.equal(n,16);
 }
 stats.pillows++;
}
if(process.argv[2]){
 const dir=path.resolve(process.argv[2]);
 fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,'rest.json'),JSON.stringify(stats,null,2));
}
console.log(JSON.stringify(stats));assert.deepEqual(stats.failures,{});
