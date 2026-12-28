// 正式野生动物、岛屿地表和模型。仅在隔离环境中导出运动状态，不读写玩家存档。
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
module.exports=function createField(prior){
  const ctx=vm.createContext({window:{},Math,performance,console,Date});
  const P=require('./load-landscapes.cjs')(ctx);
  const src=fs.readFileSync(prior||path.join(__dirname,'../renderer/js/dest3d.js'),'utf8');
  vm.runInContext(src.replace('  PP.DEST = {','  PP.fieldQA={residents,wildlife,herds,den,hAt,meshFloor,moveResident,newResident,bankAbove:typeof bankAbove==="function"?bankAbove:null,swimmingNeighbors:typeof swimmingNeighbors==="function"?swimmingNeighbors:null}; PP.DEST = {'),ctx);
  const {SPR,PET3DM,AQUA}=require('./test-fauna-turns.cjs').models();
  P.AQUA=AQUA;
  const {wildlife,herds,meshFloor}=P.fieldQA;
  const D=P.DEST,Mesh=P.g3.Mesh;
  P.SPR=SPR;
  const actors=[];
  const store={pk(i){this.pick=i;}};
  P.PET3DM={put(m,p,u,v,z,yaw,height){
    const a={p,u,v,z,yaw,height,pk:m.pick,id:p.d.species};
    actors.push(a);
    if(m.capturePet)shape(a,(P,len,I)=>m.capturePet({P:{length:len},I},P,null,32*m.pick));
  }};
  function stand(id,t,player,o){
    actors.length=0;
    const cam=o?.wildCam??{eye:o?.eye};
    wildlife(store,id,t,player,{...o,wildCam:cam});
    for(const a of actors)a.fade=cam.wildVeil?.[a.pk-7200]||0;
    return actors;
  }
  function shape(a,fn){
    const m=new Mesh();let result;
    m.pk(a.pk);m.capturePet=(template,vertices,normals,tag)=>{
      assert.equal(tag,32*a.pk);
      result=fn(vertices,template.P.length,template.I);
      return true;
    };
    PET3DM.put(m,a.p,a.u,a.v,a.z,a.yaw,a.height);
    return result;
  }
  const terrain=new Map();
  function ground(id){
    if(!terrain.has(id)){
      const h=(u,v)=>D.surfZ(id,u,v);
      terrain.set(id,(u,v)=>meshFloor(u,v,h));
    }
    return terrain.get(id);
  }
  function envelope(raw){
    // 实测警觉、呼吸、迈步、奔跑的最大外廓，区分长尾、肩宽和头部。
    const a={...raw,u:0,v:0,z:0,yaw:0,p:{...raw.p,groundAt:()=>0}};
    let minX=0,maxX=0,side=0,height=0,front=0,rear=0,body=0,radius=0,n=0;
    for(const motion of ['idle','watch','walk','run']){
      for(let i=0;i<12;i++){
        const t=i*.157;
        Object.assign(a.p,{t,anim:motion==='watch'?'idle':motion,watch:motion==='watch',iw:{d:t*a.height*.241}});
        shape(a,(p,len)=>{
          n++;
          for(let j=0;j<len;j+=3){
            const x=p[j],y=Math.abs(p[j+1]),z=p[j+2];
            minX=Math.min(minX,x);maxX=Math.max(maxX,x);
            height=Math.max(height,z);side=Math.max(side,y);radius=Math.max(radius,Math.hypot(x,y));
            if(z>a.height*.114&&z<a.height*.788){
              if(y>.109){front=Math.max(front,x);rear=Math.min(rear,x);}
              body=Math.max(body,y);
            }
          }
        });
      }
    }
    return {id:raw.id,n,stage:raw.height,minX,maxX,side,height,front,rear,body,radius};
  }
  const {min,max}=Math,K=1.155/2.83;
  // 点至三角形的平方距离。投影落到三角形之外时取最近的一条边。
  // 身体指标为主角竖直中心段在该面高度区间的横向净距，另测实际眼睛到面的三维距离。
  function edge(x,y,z,u,v,w){
    const dx=u-x,dy=v-y,dz=w-z;
    const t=max(0,min(1,-(x*dx+y*dy+z*dz)/(dx*dx+dy*dy+dz*dz||1)));
    return (x+t*dx)**2+(y+t*dy)**2+(z+t*dz)**2;
  }
  function tri(x,y,z,u,v,w,r,s,h){
    const dx=u-x,dy=v-y,dz=w-z,ex=r-x,ey=s-y,ez=h-z;
    const nx=dy*ez-dz*ey,ny=dz*ex-dx*ez,nz=dx*ey-dy*ex,n2=nx*nx+ny*ny+nz*nz;
    const a=(ey*z-ez*y)*nx+(ez*x-ex*z)*ny+(ex*y-ey*x)*nz;
    const b=(y*dz-z*dy)*nx+(z*dx-x*dz)*ny+(x*dy-y*dx)*nz;
    if(n2>1e-18&&a>=0&&b>=0&&a+b<=n2)return (x*nx+y*ny+z*nz)**2/n2;
    return min(edge(x,y,z,u,v,w),edge(x,y,z,r,s,h),edge(u,v,w,r,s,h));
  }
  function surface({a,q,eye},report={samples:0,faces:0}){
    return shape(a,(p,len,I)=>{
      let head=Infinity,body=Infinity;
      report.samples++;report.faces+=I.length/3;
      for(let i=0;i<I.length;i+=3){
        const j=3*I[i],k=3*I[i+1],l=3*I[i+2];
        const x=p[j],y=p[j+1],z=p[j+2],u=p[k],v=p[k+1],w=p[k+2],r=p[l],s=p[l+1],h=p[l+2];
        const x0=min(x,u,r),x1=max(x,u,r),y0=min(y,v,s),y1=max(y,v,s),z0=min(z,w,h),z1=max(z,w,h);
        if(max(0,x0-q.u,q.u-x1)**2+max(0,y0-q.v,q.v-y1)**2<body&&z1>=q.z+.155&&z0<=eye[2]+.261)
          body=min(body,tri(x-q.u,y-q.v,0,u-q.u,v-q.v,0,r-q.u,s-q.v,0));
        const [X,Y,Z]=eye;
        if(max(0,x0-X,X-x1)**2+max(0,y0-Y,Y-y1)**2+(K*max(0,z0-Z,Z-z1))**2<head)
          head=min(head,tri(x-X,y-Y,(z-Z)*K,u-X,v-Y,(w-Z)*K,r-X,s-Y,(h-Z)*K));
      }
      return {body:Math.sqrt(body),head:Math.sqrt(head)};
    });
  }
  function waterGap(p,eye){
    // 水上和水下动物的 Mesh 按三角形铺开，索引已展开。量到鳍缘和伞面，不只量顶点。
    assert(p.length&&p.length%9===0);
    let nearest=Infinity;
    const [x,y,z]=eye;
    for(let i=0;i<p.length;i+=9){
      const gap=tri(p[i]-x,p[i+1]-y,(p[i+2]-z)*K,p[i+3]-x,p[i+4]-y,(p[i+5]-z)*K,p[i+6]-x,p[i+7]-y,(p[i+8]-z)*K);
      if(gap<nearest)nearest=gap;
    }
    return Math.sqrt(nearest);
  }
  return {P,D,ctx,stand,shape,herds,envelope,ground,surface,waterGap};
};
