// 有厚度的石灰涂层。输入为墙板的真实弦、离本层地面的高度、垂直墙面的进深。
// 同一处破口先留空，再回折粉层、灰底、砂浆与碎砖。边缘裂纹从同一条多边形出发。
(function loadLimewash(){
  'use strict';
  const P=window.PP,g=P.g3,M=g.MAT,K=2.83/1.155;
  const {sin,cos,abs,max,min,hypot,atan2,floor,PI}=Math,tau=2*PI;
  const hash=(s,k=0)=>{const n=sin(s*.42561+k*83.271)*73529.981;return n-floor(n);};
  const sat=t=>min(1,max(0,t)),mix=(a,b,t)=>a+(b-a)*t;
  const rgb=c=>typeof c==='string'?g.hex(c):c;
  const tint=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
  function clip(poly,i,t,d){
    const next=[];
    if(!poly.length)return next;
    let a=poly[poly.length-1],h=(a[i]-t)*d;
    for(const b of poly){
      const k=(b[i]-t)*d;
      if((k>=0)!==(h>=0)){
        const u=h/(h-k);
        next.push([mix(a[0],b[0],u),mix(a[1],b[1],u)]);
      }
      if(k>=0)next.push(b);
      a=b;h=k;
    }
    return next;
  }
  function paint(m,p,l,r,lo,hi,opt){
    const {seed:s,color,shade=.36}=opt;
    const R=k=>hash(s,k),P0=p(0,0,0),P1=p(1,0,0);
    const width=hypot(P1[0]-P0[0],P1[1]-P0[1])*K;
    if(width<.05||hi-lo<.15||r-l<.01)return false;
    const original=rgb(color),warm=rgb('#9d7662'),feet=rgb('#74674e'),leaf=rgb('#737854');
    const x=mix(l,r,opt.at??(.25+.5*R(6))),y=mix(lo,hi,opt.up??(.208+.514*R(21)));
    const rx=min((x-l)*.876,(r-x)*.876,(opt.w??(.558+R(3)*.701))/width);
    const ry=min((hi-y)*.906,(y-lo)*.906,(opt.h??(.378+R(-8)*.592)));
    const H=(x,y,t)=>[x,y,t];
    const weight=min(1,ry+.24);
    const trowel=tint(original,warm,.288+.17*shade),light=tint(original,[1,.962,.82],.392);
    const prior=tint(original,feet,.544);
    const joint=tint(warm,rgb('#715e50'),.54),oxide=opt.ash?rgb('#9d8463'):rgb('#af6b4c');
    const clink=tint(oxide,rgb('#875646'),.4);
    const N=p(.5,.5,1).map((z,i)=>z-p(.5,.5,0)[i]);
    N[2]/=K;const len=hypot(...N);for(let i=0;i<3;i++)N[i]/=len||1;
    // 墙脚返潮只发生在靠地的这一层。高处的旧白灰以偏暖的矿物色为主。
    const wash=(X,Y)=>{
      const damp=opt.raised?0:sat((lo+1.44-Y)/1.42);
      return tint(original,tint(feet,leaf,shade),damp*(.11+.225*shade)*(.61+.39*sin(2.314*s+X*6.96)));
    };
    const angles=Array.from({length:opt.small?13:22},(_,i)=>tau*(i+.218*(R(i+33)-.5))/(opt.small?13:22));
    for(const a of [l,r])for(const b of [lo,hi])angles.push(atan2((b-y)/ry,(a-x)/rx));
    const loop=angles.map(t=>t<0?t+tau:t).sort((a,b)=>a-b).map((t,i)=>{
      const c=cos(t),d=sin(t),dx=c*rx,dy=d*ry;
      const end=min((d>0?hi-y:lo-y)/dy,(c>0?r-x:l-x)/dx);
      const rad=min(end*.963,.789+.124*sin(t*3+s*.4)+.104*sin(t*5+2*s)+.104*sin(t*8+s)+.31*(R(8+i)-.472));
      const pnt=(scale,depth)=>H(x+dx*scale,y+dy*scale,depth);
      const a=pnt(end,0),b=pnt(min(end,rad+.113+.13*R(-38-i)),0),e=pnt(rad,0);
      const j=pnt(rad-(.024+.073*R(-61-i))*weight,-.014-.003*R(17+i));
      const u=pnt(rad-(.079+.134*R(51+i))*weight,-.047);
      const bottom=H(u[0],u[1],-.076);
      return {a,b,e,j,u,bottom,t,tan:pnt,d};
    });
    const core=[x,y,-.076],at=v=>p(...v);
    const face=(a,b,c,d,A,B,C,D)=>{
      m.triN(at(a),at(b),at(c),N,N,N,A,B,C,M.plaster);
      m.triN(at(a),at(c),at(d),N,N,N,A,C,D,M.plaster);
    };
    // 底层碎砖按砌筑顺序排好后裁到真实破口内。退后 5～8 毫米的缝线保留泥灰。
    const rows=[];
    const course=opt.ash?.474:.308+.084*R(39);
    for(let j=-4;j<=4;j++){
      const z=y+(j-.29)*course;
      if(z+course<y-ry*1.2||z>y+ry*1.2)continue;
      const w=course*(2.06+.84*R(j+907))/width;
      for(let k=-3;k<=3;k++){
        const t=x+(k-.328+.46*(j&1))*w;
        if(t>x+rx*1.18||t+w<x-rx*1.18)continue;
        const v=R(137+j*19+k),brick=tint(clink,tint(oxide,original,.365),v);
        rows.push([t+.016/width,t+w-.016/width,z+.017,z+course-.022,-.063+.008*v,brick]);
      }
    }
    for(let i=0;i<loop.length;i++){
      const a=loop[i],b=loop[(i+1)%loop.length];
      face(a.a,b.a,b.b,a.b,wash(...a.a),wash(...b.a),tint(wash(...b.b),trowel,.29),tint(wash(...a.b),trowel,.29));
      face(a.b,b.b,b.e,a.e,tint(wash(...a.b),trowel,.29),tint(wash(...b.b),trowel,.29),trowel,trowel);
      face(a.e,b.e,b.j,a.j,light,light,a.d<.19?prior:trowel,a.d<.19?prior:trowel);
      m.quad(at(a.j),at(b.j),at(b.u),at(a.u),a.d<.1?warm:prior,0);
      m.quad(at(a.u),at(b.u),at(b.bottom),at(a.bottom),joint,0);
      m.tri(at(core),at(a.bottom),at(b.bottom),joint,0);
      const tri=[core,a.u,b.u],ox=min(x,a.u[0],b.u[0]),ex=max(x,a.u[0],b.u[0]);
      const oy=min(y,a.u[1],b.u[1]),ey=max(y,a.u[1],b.u[1]);
      for(const [x1,x2,y1,y2,d,c]of rows){
        if(ox>x2||ex<x1||oy>y2||ey<y1)continue;
        const rect=clip(clip(clip(clip(tri,0,x1,1),0,x2,-1),1,y1,1),1,y2,-1);
        if(rect.length<3)continue;
        const verts=rect.map(([u,v])=>p(u,v,d));
        // 贴着砖角裁切时有时只擦过一枚端点。按变换后的实际面积判断，
        // 不合并相邻的边，也不把同一点反复送入法线、接触阴影和选取通道。
        for(let k=1;k<verts.length-1;k++){
          const a=verts[0],b=verts[k],v=verts[k+1];
          const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2];
          const u=v[0]-a[0],w=v[1]-a[1],h=v[2]-a[2];
          if(hypot(y*h-z*w,z*u-x*h,x*w-y*u)>1e-6)m.triN(a,b,v,N,N,N,c,c,c,0);
        }
        for(let k=0;k<verts.length;k++){
          const a=rect[k],b=rect[(k+1)%verts.length];
          if(abs(a[0]-b[0])*width>1e-4&&abs(a[1]-y1)<1e-6&&abs(b[1]-y1)<1e-6)m.quad(p(...a,d),p(...b,d),p(...b,-.076),p(...a,-.076),clink,0);
        }
      }
    }
    const branch=(from,angle,len,n,thick)=>{
      let X=from[0],Y=from[1],start=angle;
      for(let i=0;i<n;i++){
        const radii=thick*(1-.81*i/n),d=len*(.518+.74*R(718+i+Y))/n;
        start=angle+1.43*(R(94+X*17+i)-.5);
        const u=X+cos(start)*d/width,v=Y+d*sin(start);
        if(u<l+.018||u>r-.018||v<lo+.016||v>hi-.016)break;
        const e=sin(start)*radii/width,f=-cos(start)*radii;
        const C=tint(prior,trowel,.051+.71*i/n);
        m.quad(p(X-e,Y-f,.004),p(X+e,Y+f,.004),p(u+e*.75,v+f*.75,.004),p(u-e*.75,v-f*.75,.004),C,0);
        if(i===1&&n>3)branch([u,v],start+1.11,len*.437,3,thick*.68);
        X=u;Y=v;
      }
    };
    const start=floor(R(-19)*loop.length);
    for(const j of [0,7,15]){
      const a=loop[(start+j)%loop.length];
      branch(a.e,a.t,.295+1.17*R(538+j),j===15?3:6,.009+.012*R(215+j));
    }
    return true;
  }
  // 湿痕从真实的窗台、檐下、石缝往下渗。长短与墙面朝向一起变，不在家具或白瓷上做旧。
  function stain(m,p,opt){
    const {seed,color,l=0,r=1,lo=0,hi=3.47,wet=.47}=opt;
    const R=k=>hash(seed+130.239,k),base=rgb(color);
    const foot=tint(base,rgb('#766c51'),.297+.39*wet),lichen=tint(base,rgb('#73734c'),.58+.29*wet);
    const exposed=opt.underSill;
    const lip=exposed?.77+.18*R(2):.197+.61*R(2);
    function ribbon(a,b,top,diff,shade,k){
      const dx=b-a,n=7,points=[];
      for(let j=0;j<=n;j++){
        const u=j/n,v=top+diff*(1-u)*(.19+.58*sin(PI*u)+R(k-j)*.49);
        const x=mix(a,b,u)+dx*.056*(R(k+j*21)-.5);
        points.push([x,v]);
      }
      const h=diff<0?-.023:.021;
      for(let j=0;j<n;j++){
        const [x,y]=points[j],[X,Y]=points[j+1];
        const d=.005+.001*R(k);
        m.quad(p(x,top-h,d),p(X,top-h,d),p(X,Y,d),p(x,y,d),shade,M.plaster);
      }
    }
    const low=lo+.017;
    if(!opt.raised&&wet>.31){
      for(let i=0;i<4;i++){
        const t=mix(l+.043,r-.037,R(22+i));
        const w=.044+.104*R(19+i);
        ribbon(max(l,t-w),min(r,t+w),low,(.092+.245*R(-19+i))*wet,i===2?lichen:foot,i+.1);
      }
    }
    if(!exposed&&R(133)<.53)return;
    const runoff=tint(base,rgb('#827860'),.142+.123*wet);
    const t=mix(l+.118,r-.074,lip),width=(r-l)*.098;
    for(let i=0;i<4;i++){
      const a=t-.064+R(i+9)*width*1.45,b=min(r,a+width*(.075+.144*R(i+9)));
      const h=(.39+1.224*R(i+23))*(exposed?1:.55)*(.51+.49*wet);
      const tone=tint(base,runoff,.65+.33*R(-18+i));
      const T=hi-.007;
      // 两段错开的细流水。下缘平滑收窄，外面留一圈淡色水位。
      const q=p(a,T,.004),Q=p(b,T-.01,.004),v=(a+b)*.5+.0025;
      m.quad(q,Q,p(v+.29*(b-a),T-.57*h,.004),p(v-.191*(b-a),T-.52*h,.004),tone,M.plaster);
      m.tri(p(v-.191*(b-a),T-.52*h,.004),p(v+.29*(b-a),T-.57*h,.004),p(v+.002,T-h,.004),tone,M.plaster);
    }
  }
  function sprout(m,origin,t,h,size,index,style='shade'){
    const R=k=>hash(index,k);
    const {sin,cos}=Math;
    const [u,v,z]=origin;
    const point=(r,a,high)=>[u+cos(a)*r*size/K,v+sin(a)*r*size/K,z+high*h];
    const base=rgb(style==='dry'?'#675237':'#39432e');
    const lime=rgb(style==='dry'?'#c9a466':style==='shade'?'#8aa058':'#a1b060');
    const sage=rgb(style==='dry'?'#9b814e':style==='shade'?'#4c6f47':'#647c49');
    const stalk=point(0,t,-.077);
    const old=m.sway;m.sway=.029;
    for(let k=0;k<7;k++){
      const a=t+(k-3)*.413+.23*R(16+k),l=.42+R(19+k)*.68,w=.077+R(77+k)*.079;
      const b=l*(.28+.61*R(-23+k));
      const top=(1.37-.867*l)*(.641+.39*R(14+k));
      const A=point(.52*b,a-w,.737*top),B=point(.51*b,a+.05,.899*top);
      const C=point(.48*b,a+w+.084,.759*top),D=point(b,a+.23*R(-6+k),top*(.758+.34*R(134+k)));
      const tintA=tint(sage,lime,R(k)*.59+.25),highlight=tint(tintA,lime,.73);
      const up=[.203,.12,.972],back=[-.429,-.475,.77];
      m.triN(stalk,A,B,up,up,up,base,tintA,highlight,M.leaf);
      m.triN(stalk,B,C,up,back,back,base,tintA,sage,M.leaf);
      m.triN(A,D,B,up,up,up,tintA,highlight,highlight,M.leaf);
      m.triN(B,D,C,up,up,back,tintA,tintA,sage,M.leaf);
    }
    m.sway=old;
  }
  P.LIME={paint,stain,sprout};
  (P.geometryModules ||= {}).limewash=loadLimewash;
})();
