// 双轨贴水放样。每条轨头有顶面和锈色的腰，枕木在浪谷间露出。弯道上的一对轨头同心。
(function tideRails(){
  'use strict';
  const P=window.PP,G=P.g3,M=G.MAT,T=P.TIDEWAY;
  const {ceil,sin,cos,abs,min,max,PI,hypot}=Math,rails=[-1,1],HALF=1.48;
  const pitch=1.11,joint=17*pitch;
  const start=-T.STRAIGHT,end=T.total+T.STRAIGHT,N=ceil((end-start)/36),S=(end-start)/N;
  const sections=Array.from({length:N},(_,i)=>({
    id:i,a:start+i*S,b:start+(i+1)*S,mid:T.at(start+(i+.5)*S)
  }));
  const marks=[];
  for(const [i,st] of T.stops.entries()){
    if(i===0||i===T.stops.length-1){
      const dir=i===0?-1:1,q=T.at(st.s+13.49*dir);
      marks.push({kind:'end',side:1,frame:{...q,yaw:q.yaw+(dir<0?PI:0)}});
    }
    for(const dir of rails){
      const next=T.stops[i-dir];
      if(!next)continue;
      const p=T.at(st.s-dir*min(38,abs(st.s-next.s)*.288));
      const frame=T.point(p,0,-5.796);
      marks.push({kind:'entry',side:-dir,frame:{...frame,yaw:p.yaw+(dir<0?PI:0)}});
    }
  }
  // 回头湾外沙洲、航道汇合处各留一盏钟标，不以固定间距排满海面。
  for(const [key,d,w] of [['brook',99,-17.2],['metro',96,18.2],['beach',117,-14.3],
    ['sea',65,-18.9],['sea',112,-21.2],['sea',171,-18.1],['sea',273,24.72]]){
    const q=T.at(T.stop(key).s+d);
    marks.push({kind:'sound',s:T.stop(key).s+d,side:Math.sign(w),frame:T.point(q,0,w)});
  }
  const oak=['#615043','#695645','#675345','#705749','#5a5146'];
  function mesh(part,lod=0){
    const m=new G.Mesh(),f=part.mid;
    function xyz(s,y,z){
      const p=T.point(T.at(s),0,y);
      return [p.x-f.x,p.y-f.y,z];
    }
    const n=ceil(S/(lod?3.2:.93));
    for(let j=0;j<n;j++){
      const a=part.a+S*j/n,b=part.a+S*(j+1)/n;
      for(const side of rails){
        const strip=(u,h,v,g,c,k=M.metal)=>{
          const x=side*HALF+u,y=side*HALF+v;
          m.quad(xyz(a,x,h),xyz(b,x,h),xyz(b,y,g),xyz(a,y,g),c,k);
        };
        if(lod){
          strip(-.115,-.042,.115,-.042,'#808882');
          for(const t of rails)strip(.115*t,-.042,.115*t,-.263,'#574b44');
        }else{
          strip(-.069,0,.069,0,'#b3afa1');
          for(const t of rails){
            strip(.069*t,0,.096*t,-.048,'#888983');
            strip(.096*t,-.048,.096*t,-.165,'#585352');
            strip(.096*t,-.165,.143*t,-.22,'#68463a');
            strip(.143*t,-.22,.143*t,-.448,'#453d39');
          }
        }
      }
    }
    const m0=ceil(part.a/pitch),m1=ceil(part.b/pitch);
    for(let j=m0;j<m1;j++){
      const s=j*pitch,p=T.at(s);
      const u=sin(j*47.17),v=cos(j*36.53);
      const L=-2.106+u*.071,R=2.106+v*.044;
      const pos=(x,y,z)=>[p.x-f.x+cos(p.yaw)*x-sin(p.yaw)*y,p.y-f.y+sin(p.yaw)*x+cos(p.yaw)*y,z];
      const c=oak[abs(j)%5];
      // 水下留连续的横枕。海水起伏时，边端和垫板露在同一条潮线上。
      const a=-.17,b=.17,g=-.217-.022*v;
      m.quad(pos(a,L,g),pos(b,L,g),pos(b,R,g),pos(a,R,g),c,M.plank);
      if(lod)continue;
      for(const side of rails){
        // 枕上接头的鱼尾板。外轨接缝与四根车轴过缝声读取同一个里程。
        if(j%17===0){
          const face=side*(HALF+.141);
          const q=(i,h)=>pos(i,face,h);
          m.quad(q(-.323,-.201),q(.323,-.201),q(.323,-.078),q(-.323,-.078),'#927356',M.metal);
          m.quad(pos(-.025,side*HALF-.067,.003),pos(.025,side*HALF-.067,.003),
            pos(.025,side*HALF+.067,.003),pos(-.025,side*HALF+.067,.003),'#584f40',M.metal);
        }
        const x=side*.17,y=side<0?L:R;
        m.quad(pos(x,L,g),pos(x,L,-.597),pos(x,R,-.597),pos(x,R,g),'#443832',M.plank);
        m.quad(pos(a,y,g),pos(b,y,g),pos(b,y,-.601),pos(a,y,-.601),'#624d3f',M.plank);
        for(const t of rails){
          const s=HALF*side+.224*t,l=s-.08,r=s+.08;
          m.quad(pos(-.12,l,-.189),pos(.12,l,-.189),pos(.12,r,-.189),pos(-.12,r,-.189),'#4a443e',M.metal);
          const [X,Y]=pos(0,s,0);
          m.cyl(X,Y,-.205,-.127,.066,.061,'#907050',M.metal,5);
        }
      }
    }
    return m;
  }
  // 飞行器使用同一批边界。只取与当前高度相交的邻近短段。
  function proximity(x,y,r){
    let d=Infinity;
    for(const item of sections){
      if(abs(x-item.mid.x)>S*.5+r||abs(y-item.mid.y)>S*.5+r)continue;
      const p=T.local(item.mid,x,y);
      const s=min(item.b,max(item.a,item.mid.s+p[0])),q=T.at(s);
      d=min(d,hypot(x-q.x,y-q.y));
    }
    return d;
  }
  P.TIDE_RAILS={sections,mesh,marks,proximity,HALF,joint};
  (P.geometryModules||={}).tideRails=tideRails;
})();
