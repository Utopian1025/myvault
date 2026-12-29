// node scripts/test-barista-contact.cjs 输出文件 [all|cat,penguin] [24] [tea,espresso,tamp,steam,art] [--lanes] [--risks] [--all-contacts] [--rigids] [--heads] [--wrists] [--drinks=latte,cappuccino,icedLatte]
// 真正的吧台网格、手和器具都在同一坐标中，不以一行“握点相等”代替实体检验。
'use strict';
require('node:os').setPriority(16);
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {crossing,gearCrossing}=require('./vessel-crossings.cjs');
const {local,fingers,surface,regions}=require('./contact-surface.cjs');
const {P,make,load,pet,pair}=require('./inspect-traveler.cjs')();
const {P:H}=require('./isolated-castle.cjs')();
load('coffee');load('coffee3d');
P.FORT=H.FORT;
const F=P.FORT,C=P.COFFEE3D,E=P.EQUIPMENT,K=2.83/1.155;
const st=C.station({do:'coffee',it:F.CAFE}),station=st,stand=F.FIX.find(p=>p.id===114);
const [file,list='cat,penguin,chick',h='24',verbs='tea,tamp,espresso,steam']=process.argv.slice(2);
const ids=list==='all'?Object.keys(P.SPECIES):list.split(','),hz=+h;
const drinks=(process.argv.find(t=>t.startsWith('--drinks='))?.slice(9)||'latte').split(',');
const lanes=process.argv.includes('--lanes')?C.approaches:[C.approaches[0]];
const hazards=process.argv.includes('--risks'),rigids=process.argv.includes('--rigids'),full=process.argv.includes('--all-contacts');
assert(file&&hz>=6&&hz<=240);
const R={station:st,stand,hz,lanes,actors:ids.length,frames:0,paired:0,physical:0,tests:{},errors:{},hits:{}};
let l='';
function check(name,y,lo,hi,detail=''){
  assert(Number.isFinite(y),l+' '+name);
  const m=R.tests[name]||={n:0,min:Infinity,max:-Infinity,bad:0};
  m.n++;
  if(y<m.min){m.min=y;m.low=l+detail;}
  if(y>m.max){m.max=y;m.high=l+detail;}
  if(y<lo||y>hi){
    m.bad++;const fails=R.errors[name]||=[];
    if(fails.length<6)fails.push({where:l+detail,y,lo,hi});
  }
}
function staticShape(){
  const m=new H.g3.Mesh();
  C.build(new H.FURN.TM(m,0,0,0,0,st.scale),{teaPK:114});
  const P=Float64Array.from(m.p),I=[];
  for(let j=0;j<P.length;j+=3){
    const x=P[j]*K,y=P[j+1]*K;
    P[j]=x;P[j+1]=P[j+2];P[j+2]=-y;I.push(j/3);
  }
  return {P,I};
}
const fixture=staticShape();
function counter(f){
  const p=[st.u,st.v,st.z],at=E.local(f,p);
  const axis=(u,v)=>{
    const [a,b,c]=E.minus(E.local(f,C.point(st,u,v)),at);
    return E.unit([b,c,a]);
  };
  return {at,transform:{r:[...axis(1,0),0,1,0,...axis(0,-1)],k:1},scale:1,shape:fixture,key:'台体'};
}
function point(o,x=0,y=0,z=0){
  const {r,k,sx=1,sz=1}=o.transform,S=k*o.scale;
  x*=sx;z*=sz;
  const v=i=>(x*r[i]+y*r[i+3]+z*r[i+6])*S;
  return E.plus(o.at,[v(2),v(0),v(1)]);
}
const d=(a,b)=>E.size(E.minus(a,b));
const rest=C.point(st,C.teaRest.x,C.teaRest.y,C.teaRest.floor);
// 倾倒时只检实际壶身、奶面、折边和出口。不能只断言有一根奶线。
// 从已绘出的壶胆中找颈圈与内底。把每个浸湿三角面按奶面切开，
// 再以奶面内一点为原点累加四面体体积。这与运行时的投影面积解法相互独立。
let lastDose;
const jugWalls=new WeakMap();
function dose(jug,milk,u){
  const {P,I}=jug.shape;
  let area=jugWalls.get(jug.shape);
  if(!area){
    const pick=(x,y)=>{
      for(let i=0;i<P.length;i+=3){
        if(Math.abs(P[i]-x)+Math.abs(P[i+1]-y)+Math.abs(P[i+2])<1e-5)return i/3;
      }
      throw Error('无法识别奶缸颈圈或内底');
    };
    const A=pick(.317,.267),B=pick(0,-.419),indices=[];
    for(let j=0;j<I.length;j+=3)if(Math.min(I[j],I[j+1],I[j+2])>=A&&Math.max(I[j],I[j+1],I[j+2])<=B)indices.push([I[j],I[j+1],I[j+2]]);
    assert(indices.length>250);
    jugWalls.set(jug.shape,area={A,B,indices});
  }
  const up=[1,4,7].map(i=>jug.transform.r[i]),W=milk.shape.P;
  const o=[0,1,2].map(i=>W[i]-.002*up[i]),v=[],depth=[];
  for(let j=area.A;j<=area.B;j++){
    const a=v[j]=[P[3*j]-o[0],P[3*j+1]-o[1],P[3*j+2]-o[2]];
    depth[j]=up[0]*a[0]+up[1]*a[1]+up[2]*a[2];
  }
  const det=(a,b,c)=>a[0]*(b[1]*c[2]-b[2]*c[1])+a[1]*(b[2]*c[0]-b[0]*c[2])+a[2]*(b[0]*c[1]-b[1]*c[0]);
  let volume=0;
  for(const tri of area.indices){
    const clip=[];let a=tri[2];
    for(const b of tri){
      if((depth[a]<0)!==(depth[b]<0)){
        const k=depth[a]/(depth[a]-depth[b]);
        clip.push([0,1,2].map(j=>v[a][j]+k*(v[b][j]-v[a][j])));
      }
      if(depth[b]<0)clip.push(v[b]);
      a=b;
    }
    for(let j=2;j<clip.length;j++)volume+=det(clip[0],clip[j-1],clip[j]);
  }
  const amount=Math.abs(volume)/6;
  check('奶缸余量',amount,.001,.4);
  if(u>0&&lastDose){
    if(u<=.247||lastDose.u>=.71)check('无流量时存量差',Math.abs(amount-lastDose.amount),0,.00002);
    else check('倒奶时增量',amount-lastDose.amount,-.25,.00002);
  }
  lastDose={u,amount};
}
function froth(o,u){
  const jug=o.find(a=>a.key==='pitcher'),milk=o.find(a=>a.key==='liquid/milk');
  const jet=o.find(a=>a.key==='flow/milk'||a.key==='flow/milk/thick');
  const {P,N}=milk.shape;
  dose(jug,milk,u);
  check('奶面与缸中心',d(milk.at,jug.at),0,1e-6);
  const v=(item,i,p=item.shape.P)=>point(item,p[3*i],p[3*i+1],p[3*i+2]);
  const axis=[1,4,7].map(i=>jug.transform.r[i]);
  let lo=Infinity,hi=-Infinity,seen=0;
  for(let i=0;i<P.length;i+=3){
    if(Math.abs(N[i]-axis[0])+Math.abs(N[i+1]-axis[1])+Math.abs(N[i+2]-axis[2])>1e-5)continue;
    const h=v(milk,i/3)[2];lo=Math.min(lo,h);hi=Math.max(hi,h);seen++;
  }
  check('奶面覆盖',seen,16,2300);
  check('奶面高差',(hi-lo)/(milk.scale*milk.transform.k),0,.00401);
  if(u>.27&&u<.71){
    assert(jet,l+' 无连续奶线');
    // 从倾倒时使用的模型中按最近的 V 形尖端定位，奶线由这里向下落入陶胎。
    const shape=jug.shape;let tip=0;
    for(let i=0;i<shape.P.length;i+=3)if(shape.P[i]<-.515&&shape.P[i+1]>shape.P[3*tip+1])tip=i/3;
    const lip=v(jug,tip);
    check('奶线接唇',d(lip,point(jet)),0,2e-6);
    let smear=Infinity;
    for(let j=0;j<P.length/3;j++)smear=Math.min(smear,d(lip,v(milk,j)));
    check('壶嘴奶膜',smear/(jug.scale*jug.transform.k),0,.041);
    const cup=o[0],top=o.filter(p=>/^top\//.test(p.key)).at(-1);
    if(u>.33){
      const b=point(jet,1),x=local(top||cup)(b);
      check('奶线入杯',Math.hypot(x[0],x[2]),0,.611);
      check('奶线液面',x[1],-.017,.115);
      check('奶线落差',lip[2]-b[2],.002,1.15);
    }
  }
}
// 只剔除在实物包围盒以外的头部三角面。逐件物品求交之前先合并候选区域，
// 避免每帧重复构造包含所有毛发、角和后脑勺的空间树。
function probeHead(mesh,objects,clear){
  const {P,t:{I}}=mesh;
  let x=Infinity,X=-Infinity,y=x,Y=X,z=x,Z=X;
  for(let i=0;i<P.length;i+=3){
    x=Math.min(x,P[i]);X=Math.max(X,P[i]);y=Math.min(y,P[i+1]);
    Y=Math.max(Y,P[i+1]);z=Math.min(z,P[i+2]);Z=Math.max(Z,P[i+2]);
  }
  const near=[];
  for(const a of objects){
    const {r,k,sx=1,sz=1}=a.transform,m=a.shape.P,l=k*a.scale;
    let u=Infinity,U=-Infinity,v=u,V=U,w=u,W=U;
    for(let i=0;i<m.length;i+=3){
      const dx=m[i]*l*sx,dy=m[i+1]*l,dz=m[i+2]*l*sz;
      const h=a.at[0]+dx*r[2]+dy*r[5]+dz*r[8],p=a.at[1]+dx*r[0]+dy*r[3]+dz*r[6],q=a.at[2]+dx*r[1]+dy*r[4]+dz*r[7];
      u=Math.min(u,h);U=Math.max(U,h);v=Math.min(v,p);V=Math.max(V,p);w=Math.min(w,q);W=Math.max(W,q);
    }
    if(U>=x&&u<=X&&V>=y&&v<=Y&&W>=z&&w<=Z)near.push({u,U,v,V,w,W,a});
  }
  if(!near.length)return 0;
  const pos=[],idx=[];
  const add=i=>{idx.push(pos.length/3);pos.push(P[i+1],P[i+2],P[i]);};
  for(let j=0;j<I.length;j+=3){
    const a=I[j]*3,b=I[j+1]*3,c=I[j+2]*3;
    const u=Math.min(P[a],P[b],P[c]),U=Math.max(P[a],P[b],P[c]);
    const v=Math.min(P[a+1],P[b+1],P[c+1]),V=Math.max(P[a+1],P[b+1],P[c+1]);
    const w=Math.min(P[a+2],P[b+2],P[c+2]),W=Math.max(P[a+2],P[b+2],P[c+2]);
    for(const t of near)if(U>=t.u&&u<=t.U&&V>=t.v&&v<=t.V&&W>=t.w&&w<=t.W){
      add(a);add(b);add(c);break;
    }
  }
  if(!idx.length)return 0;
  const head={at:[0,0,0],transform:{k:1,r:[1,0,0,0,1,0,0,0,1]},key:'头部',shape:{P:pos,I:idx},scale:1};
  for(const {a} of near)clear(a,head);
  return idx.length/3;
}
// 每只手从肘到指尖。衣身与脖领本来就接触，握具的手背、袖子和喙不能交叉。
// 顶点编号沿用同一个体的真实缝线，连在手腕上的一圈三角面也计入。
const foreTemplates=new WeakMap();
function forearms(m){
  let records=foreTemplates.get(m.t);
  if(!records){
    records=regions(m.t).map(ms=>{
      const keys=new Set(),idx=new Map(),base=[],I=[];
      for(const group of ms)if(!group.name.startsWith('arm')){
        for(let a=group.begin;a<group.end;a+=3)keys.add(a/3);
      }
      const add=i=>{
        if(!idx.has(i)){idx.set(i,base.length);base.push(i*3);}
        I.push(idx.get(i));
      };
      for(let j=0;j<m.t.I.length;j+=3){
        const a=m.t.I[j],b=m.t.I[j+1],c=m.t.I[j+2];
        if(!keys.has(a)&&!keys.has(b)&&!keys.has(c))continue;
        add(a);add(b);add(c);
      }
      assert(base.length>120&&I.length>900);
      return {base,I};
    });
    foreTemplates.set(m.t,records);
  }
  return records.map(({base,I},side)=>{
    const P=new Float64Array(base.length*3);let k=0;
    for(const a of base){P[k++]=m.P[a];P[k++]=m.P[a+1];P[k++]=m.P[a+2];}
    return {at:[0,0,0],transform:{k:1,r:[0,0,1,1,0,0,0,1,0]},key:side?'右手腕指':'左手腕指',shape:{P,I},scale:1};
  });
}
// 以眼睛为原点，把右臂三角形投影到经过咖啡表面中心且面向眼睛的平面。
// 截去杯后的部分，再求圆心到投影多边形的最短距离。跨过杯心的细长三角形不能漏掉。
function sight(f,arms,face){
  const eye=E.local(f.frame,f.eyeWorld),toward=E.minus(face.at,eye),L=E.size(toward);
  const [x,y,z]=E.unit(toward),xy=Math.hypot(x,y),h=-y/xy,k=x/xy;
  const rad=face.scale*face.transform.k;
  const {P,I}=arms[1].shape;
  const pts=[];
  for(let j=0;j<P.length;j+=3){
    const a=P[j]-eye[0],b=P[j+1]-eye[1],c=P[j+2]-eye[2];
    pts.push([a*h+b*k,c*xy-(x*a+y*b)*z,a*x+b*y+c*z]);
  }
  const clip=(v,t,s)=>{
    const dst=[];
    for(let i=0,r=v.length-1;i<v.length;r=i++){
      const a=v[r],b=v[i],d=s*(a[2]-t),e=s*(b[2]-t);
      if((d<0)!==(e<0)){
        const f=d/(d-e);
        dst.push([a[0]+f*(b[0]-a[0]),a[1]+f*(b[1]-a[1]),t]);
      }
      if(e>=0)dst.push(b);
    }
    return dst;
  };
  let best=Infinity;
  for(let j=0;j<I.length;j+=3){
    const a=pts[I[j]],b=pts[I[j+1]],c=pts[I[j+2]],near=.0001;
    const lo=Math.min(a[2],b[2],c[2]),hi=Math.max(a[2],b[2],c[2]);
    if(lo>L||hi<near)continue;
    let v=[a,b,c];
    if(lo<near)v=clip(v,near,1);
    if(hi>L)v=clip(v,L,-1);
    if(v.length<3)continue;
    let pos=false,neg=false;
    for(let i=0,r=v.length-1;i<v.length;r=i++){
      const q=v[r],p=v[i],x=q[0]/q[2],y=q[1]/q[2];
      const dx=p[0]/p[2]-x,dy=p[1]/p[2]-y,side=x*dy-y*dx;
      if(side>0)pos=true;
      if(side<0)neg=true;
      const part=Math.max(0,Math.min(1,-(x*dx+y*dy)/(dx*dx+dy*dy||1)));
      const u=x+dx*part,w=y+dy*part;
      best=Math.min(best,u*u+w*w);
    }
    if(pos!==neg)best=0;
  }
  if(Number.isFinite(best)){
    const radius=Math.sqrt(best);
    check('眼到杯心留空角',Math.atan(radius)*180/Math.PI,7,180);
    check('拉花杯半径内净空',radius*L/rad,1,1e7);
  }
}
function attend(f,verb,u,i,n){
  const m=P.FOLK_BODY.clothPose(f.frame),o=f.objects,one=k=>o.find(p=>p.key===k);
  if(!i||i===n||i===Math.floor(n*.5)){pair(f);R.paired++;}
  R.frames++;
  const fixed=counter(f.frame);
  const clear=(a,b)=>{
    if(!a||!b)return;
    const cuts=gearCrossing(a,b);
    check(verb+'/'+a.key+'·'+b.key,cuts.count,0,0,' '+cuts.where);
    if(cuts.count&&process.argv.includes('--probe')){
      let low=0,high=1.4;
      for(let i=0;i<9;i++){
        const mid=(low+high)*.5;
        const shift={...a,at:b.key==='头部'?[a.at[0]+mid*a.scale,a.at[1],a.at[2]]:[a.at[0],a.at[1],a.at[2]+mid*a.scale]};
        if(gearCrossing(shift,b).count)low=mid;else high=mid;
      }
      (R.heights??=[]).push([l,a.key,b.key,+high.toFixed(4)]);
    }
  };
  if(process.argv.includes('--heads')){
    // 以第三视角提交的完整头部蒙皮为准。喙、角和耳片都包含在相同局部坐标中。
    const head=(f.frame.face||=P.FOLK_FACES.pose(f.frame.p,f.frame.rig.style.width,f.frame.headMove)).headMesh;
    const close=o.filter(a=>!/^(?:mist|bubble|ripple)/.test(a.key));
    if(process.argv.includes('--wrists')){
      const hands=forearms(m);
      close.push(...hands);
      if(verb==='art'&&u>.26&&u<.737){
        // 注奶前看浓缩，奶泡铺满后看最上层。两者共存时按幅面较大的一面验净空。
        const faces=o.filter(a=>/^top\/(black|cap|latte)\//.test(a.key));
        assert(faces.length,'拉花缺少杯面 '+l);
        sight(f,hands,faces.reduce((a,b)=>a.transform.k*a.scale>b.transform.k*b.scale?a:b));
      }
    }
    R.neckSamples=(R.neckSamples||0)+1;
    R.headTriangles=(R.headTriangles||0)+probeHead(head,close,clear);
  }
  if(rigids){
    // 不测同一器物内铆在一起的连接件。其余手持物不能进柜面或相邻杯壶内部。
    for(const a of o){
      if(/^(?:cup\/shot|cup\/latte|cup\/cap|coldMilk|coldBlack|pitcher|filter|tamper|copperPot|copperLoop|pressHead|wandNose)$/.test(a.key))clear(a,fixed);
      if(verb==='art'&&a.key==='pitcher')clear(a,o[0]);
      if(verb==='tea'&&/^(?:copperPot|copperLoop|teaSlide)$/.test(a.key))clear(a,o[0]);
      if(verb==='tea'&&a===o[0])clear(a,fixed);
      if(verb==='tea'&&/^(?:teaRail|teaSlide|teaPivot)$/.test(a.key)){
        if(verb==='tea'&&one('copperPot')&&P.HEARTH.teaLift)clear(a,one('copperPot'));
        clear(a,one('copperLoop'));
        if(a.key==='teaPivot')clear(a,fixed);
      }
      if(/^(?:steamPipe|wandNose)$/.test(a.key))clear(a,one('pitcher'));
      if(/^(?:brewPipe|pressHead|filter)$/.test(a.key))clear(a,one('cup/shot'));
      if(a.key==='brewPipe')clear(a,one('filter'));
      if(a.key==='tamper')clear(a,one('filter'));
    }
  }
  for(const a of [fixed,...o]){
    if(!a.shape.I.length)continue;
    if(/^(?:mist|bubble|ripple)/.test(a.key))continue;
    R.physical++;
    const cuts=crossing(m,a,false,false);
    for(const [k,v] of Object.entries(cuts)){
      const tag=verb+'/'+(a.key||a.shape.I.length/3)+'/'+k,q=R.hits[tag]||={n:0,max:0};
      if(v.count>q.max){q.max=v.count;q.where=l+' '+v.where;}
      q.n++;
    }
    check(verb+'袖',cuts.袖?.count||0,0,0,' '+a.key+' '+(cuts.袖?.where||''));
    check(verb+'手',cuts.器柄?.count||0,0,0,' '+a.key+' '+(cuts.器柄?.where||''));
  }
  if(verb==='tea'){
    const pot=one('copperPot'),handle=one('copperLoop'),tray=one('teaSlide');
    if(pot){
      if(process.argv.includes('--track')){
        const c=Math.cos(st.angle),s=Math.sin(st.angle),localQ=(actor,p)=>{
          const [u,v,z]=E.world(actor,p),x=(u-st.u)/st.scale,y=(v-st.v)/st.scale;
          return [+(x*c+y*s).toFixed(3),+(-x*s+y*c).toFixed(3),+(z-st.z).toFixed(3)];
        };
        const f0=f.frame;
        (R.footprint??=[]).push({l,foot:localQ(f0,point(pot,0,-.534)),tray:tray?localQ(f0,point(tray)):null,grip:localQ(f0,point(handle,0,1.689)),paw:localQ(f0,f0.fore[1])});
      }
      check('铜铆',d(point(pot,0,.061),point(handle)),0,1e-6);
      if(tray){
        const gap=point(pot,0,-.534)[2]-point(tray)[2];
        check('托盘',gap,-.01,2);
        // 壶绕提梁旋转时，中心没有穿入也可能有一端的足圈接触到木托。
        let bottom=Infinity;
        const P=pot.shape.P;
        for(let j=0;j<P.length;j+=3)bottom=Math.min(bottom,point(pot,P[j],P[j+1],P[j+2])[2]);
        const dz=bottom-point(tray)[2];
        check('壶足净空',dz,-2e-6,2);
        // 提壶时壶足要先受木托支撑，收到手上后才可离开。松手顺序相反。
        // 中心落在托板外时，不能把单纯的高度相等误判成接触。
        const foot=point(pot,0,-.534),base=point(tray);
        const off=Math.hypot(foot[0]-base[0],foot[1]-base[1]);
        const seat=Math.hypot(dz,Math.max(0,off-.08*tray.scale*tray.transform.k));
        const grip=fingers(m,1,surface(handle)).hand;
        check('铜壶有支撑',Math.min(seat,grip),0,.014,' 托'+seat.toFixed(5)+' 手'+grip.toFixed(5));
        if(process.argv.includes('--track'))Object.assign(R.footprint.at(-1),{dz,off,gripGap:grip,seat});
      }
    }
    return;
  }
  if(verb==='art'){froth(o,u);return;}
  const tools=verb==='tamp'?['filter','tamper']:verb==='espresso'?['filter','cup/shot']:['pitcher','pitcher'];
  if(full||i===Math.floor(n/2)){
    for(const [j,key] of tools.entries()){
      const shape=one(key),q=fingers(m,j,surface(shape));
      check(verb+'贴合'+j,q.hand,0,.019);
    }
  }
  if(verb==='espresso'){
    const head=one('pressHead'),basket=one('filter');
    const jets=o.filter(v=>v.key==='flow/espresso');
    if(u>.301&&u<.732){
      check('压盖',d(point(head),point(basket)),0,.006);
      check('双嘴',jets.length,2,2);
      const face=one('top/crema/1');
      for(const [j,jet] of jets.entries()){
        const start=point(jet),end=point(jet,1),tip=point(basket,(2*j-1)*.144,-.276);
        check('出液',d(tip,start),0,.007);
        check('落差',start[2]-end[2],.017,1.13);
        check('垂落',Math.hypot(start[0]-end[0],start[1]-end[1]),0,.005);
        const p=local(face)(end);
        check('入杯',Math.hypot(p[0],p[2]),0,.95);
        check('触面',p[1],-.04,.034);
      }
    }
  }
  if(verb==='steam'&&u>.222&&u<.78){
    const tip=point(one('wandNose')),milk=one('top/milk/1');
    const p=local(milk)(tip);
    const pos=milk.shape.P;
    let low=Infinity,high=-Infinity;
    for(let j=0;j<pos.length;j+=3){
      const z=point(milk,pos[j],pos[j+1],pos[j+2])[2];
      low=Math.min(low,z);high=Math.max(high,z);
    }
    const jug=one('pitcher');
    check('蒸奶水平',(high-low)/(jug.scale*jug.transform.k),0,.00401);
    check('奶针入缸',Math.hypot(p[0],p[2]),0,.901);
    check('没入乳面',-p[1],.048,.44);
  }
}
for(const id of ids)for(const verb of verbs.split(',')){
  const p=pet(id);p.d.id='birch';P.G.pets=[p];
  if(verb==='tea'){
    const a=stand.at??stand.w??stand.pos;
    const [x,y,z]=a??[];
    assert(Number.isFinite(x),JSON.stringify(stand));
    const yaw=Math.atan2(rest[1]-y,rest[0]-x),q={u:x,v:y,z:st.z,lv:st.lv};
    // 包括最后半拍回壶和立即小口饮用。切换时总时钟延续，不能重新播放接壶。
    for(const [state,start,dur] of [['scatter',.651,.565],['pour',1.805,.125],['drink',0,.409],['sip',0,.409],['cup',0,.792]]){
      const n=Math.ceil(dur*hz);
      for(let i=0;i<=n;i++){
        const time=start+i*dur/n,t=(state==='scatter'?1:state==='cup'?0:state==='pour'?4-1.93:4)+time;
        const sipped=state==='drink'||state==='sip',amount=sipped||state==='pour'?3:0;
        const h={kind:'drink',state,time,t,owner:p.d.id,yaw,pitch:-.476,pr:stand,key:'114',leaf:true,tea:true,hot:true,
          amount,contact:state==='scatter',pouredAt:sipped?4:undefined,age:3,liquid:amount};
        const f=make({p,hearth:h,q,yaw,pitch:h.pitch},{t:t+1,dt:1/hz});
        l=id+'/'+state+'/'+time.toFixed(4);
        attend(f,verb,time,i,n);
      }
    }
  }else{
    const dur=({espresso:3.1,tamp:1.7,steam:2.3,art:2.2})[verb];assert(dur);
    for(const lane of lanes)for(const drink of verb==='art'?drinks:['latte']){
      const [u,v,z]=C.standing(st,...lane),[x,y]=C.point(st,-.54),n=Math.ceil(hz*dur);
      const coffee={drink,ice:drink==='icedLatte',art:'leaf',sips:3,roast:'medium',grind:'fine',station};
      const fp={p,q:{u,v,z,lv:st.lv},yaw:Math.atan2(y-v,x-u),pitch:Math.atan2(-2.35,2.45*Math.hypot(x-u,y-v)),
        work:{k:'coffee',cafeJob:{verb,ms:dur*1e3},st,verb,coffee,tool:'use'}};
      for(let j=0;j<=n;j++){
        const phase=j/n;
        // 蒸汽针入缸和压粉起手、拉花收笔的头部最近点不同，不能只在动作中段看一眼。
        const risks=[.086,.143,.233,.471,.507,.679,.785,.839,.933];
        if(verb==='art')risks.push(.712,.738,.754);
        if(verb==='tamp')risks.push(.068,.098);
        if(hazards&&j&&j!==n&&!risks.some(x=>Math.round(n*x)===j))continue;
        l=id+'/'+verb+'/'+drink+'/'+lane.join(',')+'/'+phase.toFixed(4);
        const f=make(fp,{kind:'use',action:verb,t:4+phase*dur,dur,el:phase*dur,dt:1/hz});
        attend(f,verb,phase,j,n);
      }
    }
  }
}
fs.mkdirSync(path.dirname(file),{recursive:true});
fs.writeFileSync(file,JSON.stringify(R,null,2)+'\n');
console.log(R.actors,R.frames,R.paired,R.physical,Object.keys(R.errors),R.hits);
for(const [k,v] of Object.entries(R.tests))if(v.bad)console.error(k,v);
if(Object.keys(R.errors).length)process.exitCode=1;
