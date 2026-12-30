// 主角装备。这里的数值是模型空间里的真实距离，和窗口、视角、镜头远近无关。
// 角色 +X 向前，+Y 向右，+Z 向上。手工制作的器具原稿依次是右、上、前。
(function(){
  'use strict';
  const P=window.PP,K=2.83/1.155;
  const {PI,sin,cos,min,max,sqrt,hypot,abs}=Math,TAU=2*PI;
  const plus=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
  const minus=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const times=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];
  const mix=(a,b,k)=>[a[0]+k*(b[0]-a[0]),a[1]+k*(b[1]-a[1]),a[2]+k*(b[2]-a[2])];
  const size=a=>sqrt(a[0]*a[0]+a[1]*a[1]+a[2]*a[2]);
  const unit=a=>times(a,1/max(.000001,size(a)));
  function world(f,a){
    const c=cos(f.yaw),s=sin(f.yaw),q=f.origin;
    return [q[0]+(c*a[0]-s*a[1])/K,q[1]+(s*a[0]+c*a[1])/K,q[2]+a[2]];
  }
  function local(f,a){
    const c=cos(f.yaw),s=sin(f.yaw),q=f.origin,x=(a[0]-q[0])*K,y=(a[1]-q[1])*K;
    return [x*c+y*s,y*c-x*s,a[2]-q[2]];
  }
  function layout(f,p,scale){
    function apply(a){return [p[0]+a[2]*scale,p[1]+a[0]*scale,p[2]+a[1]*scale];}
    function inverse(w){
      const a=local(f,w);
      return [(a[1]-p[1])/scale,(a[2]-p[2])/scale,(a[0]-p[0])/scale];
    }
    return {apply,inverse,scale,p};
  }
  const cache=new WeakMap();
  let pos=new Float32Array(512),normal=new Float32Array(512);
  function template(g){
    let t=cache.get(g);
    if(!t){
      const {P,N,I,C,M}=g;
      const mats=new Uint8Array(I.length/3);
      for(let i=0;i<I.length;i+=3)mats[i/3]=M[I[i]];
      t={P,N,I,C,M:mats};
      cache.set(g,t);
    }
    return t;
  }
  // 顶点颜色及边索引随器具缓存。每帧只更新姿态。大型器具和角色共用带索引的提交。
  function put(m,f,shape,transform,offset,scale){
    const {P:points,I,N,C,M}=shape,n=points.length;
    if(!I.length||!n||scale<=.00001)return;
    if(pos.length<n){
      const count=Math.ceil(n/2048)*2048;
      pos=new Float32Array(count);normal=new Float32Array(count);
    }
    const {r,k}=transform,sx=transform.sx??1,sz=transform.sz??1;
    const c=cos(f.yaw),s=sin(f.yaw),o=world(f,offset);
    const S=scale*k,T=S/K;
    for(let i=0;i<n;i+=3){
      const a=points[i]*sx,b=points[i+1],d=points[i+2]*sz;
      const y=r[0]*a+r[3]*b+r[6]*d,z=r[1]*a+r[4]*b+r[7]*d,x=r[2]*a+r[5]*b+r[8]*d;
      pos[i]=o[0]+T*(c*x-s*y);
      pos[i+1]=o[1]+T*(s*x+c*y);
      pos[i+2]=o[2]+S*z;
      const A=N[i]/max(.001,sx),B=N[i+1],D=N[i+2]/max(.001,sz);
      const q=sx===1&&sz===1?1:1/sqrt(A*A+B*B+D*D+1e-16);
      const nx=q*(r[2]*A+r[5]*B+r[8]*D),ny=q*(r[0]*A+r[3]*B+r[6]*D);
      normal[i]=c*nx-s*ny;
      normal[i+1]=s*nx+c*ny;
      normal[i+2]=q*(r[1]*A+r[4]*B+r[7]*D);
    }
    // 蒸汽的透明浓度由原顶点插值。不可被不含 W 的角色不透明合批吞掉。
    const weights=shape.W;
    if(!weights&&I.length>1131&&m.capturePet?.(template(shape),pos,normal,0))return;
    const a=m.m.length,b=a+I.length;
    m.p.length=m.n.length=m.c.length=b*3;m.m.length=m.w.length=b;
    for(let i=0;i<I.length;i++){
      const index=I[i],h=index*3,j=(i+a)*3;
      m.p[j]=pos[h];m.p[j+1]=pos[h+1];m.p[j+2]=pos[h+2];
      m.n[j]=normal[h];m.n[j+1]=normal[h+1];m.n[j+2]=normal[h+2];
      m.c[j]=C[h];m.c[j+1]=C[h+1];m.c[j+2]=C[h+2];
      m.m[i+a]=M[index];m.w[i+a]=weights?weights[index]:-1;
    }
  }
  function stitch(m,f,a,b,r,col,mat=P.g3.MAT.cloth,n=6,R=r){
    if(size(minus(a,b))<.002)return;
    m.stem(world(f,a),world(f,b),r/K,R/K,col,mat,n);
  }
  function stud(m,f,p,r,c,mat=P.g3.MAT.metal){
    m.ball(...world(f,p),r/K,r,c,mat,4,8);
  }
  function arc(m,f,fn,n,w,c,mat){
    let a=fn(0);
    for(let i=1;i<=n;i++){const b=fn(i/n);stitch(m,f,a,b,w,c,mat);a=b;}
  }
  function glider(m,f,flight){
    const T=P.TRAVEL_KIT,t=f.t,r=max(.791,min(1.82,f.height/3)),cover=T.prop('leaf');
    const sway=.062*sin(1.721*t)+.02*sin(2.87*t);
    const leaf=T.orient([0,0,0],sway,-.076,.012);
    const top=[.124*r,0,f.height*1.085+r*(1.173+.141*sin(1.699*t))];
    const M=P.g3.MAT,bark='#634330',sand='#ad844f',straw='#ddba7e',ink='#51352f';
    leaf.sx=.092+.908*flight;leaf.sz=.293+.71*flight;
    const weight=1.265*r,center=[.278*r,0,.662*f.height],saddle=mix(f.shoulders[0],f.shoulders[1],.5);
    const rope=(u,v)=>{
      const p=T.leafPoint(u,v);
      p[0]*=leaf.sx;p[2]*=leaf.sz;
      const q=T.pt(leaf,p);
      return plus(top,times([q[2],q[0],q[1]],weight));
    };
    put(m,f,cover,leaf,top,weight);
    for(const sign of [-1,1]){
      const a=plus(saddle,[0,sign*(abs(f.shoulders[0][1])+.105*r),.085*r]);
      const knot=mix(center,rope(.705*sign,.006),.374);
      const joint=plus(knot,[0,.023*r*sign,-.141*r]);
      for(const v of [-.707,.764]){
        stitch(m,f,knot,rope(sign*.768,v),.027*r,straw,M.cloth);
        stitch(m,f,knot,rope(sign*.433,v*.987),.019*r,sand,M.cloth);
        const end=plus(a,[.292*r*v,0,-.131*r]);
        stitch(m,f,joint,end,.044*r,bark,M.cloth);
        stitch(m,f,plus(end,[.027*r,0,.011*r]),plus(joint,[0,0,.037*r]),.014*r,sand,M.cloth);
      }
      stitch(m,f,knot,joint,.061*r,ink,M.plank);
      stud(m,f,knot,.07*r,sand);stud(m,f,a,.077*r,straw);
      arc(m,f,t=>plus(a,[-.991*t*r,.083*r*sign*sin(PI*t),r*(.241*t-.067*sin(PI*t))]),8,.073*r,bark);
    }
    stitch(m,f,rope(-.758,0),rope(.758,0),.037*r,bark,M.plank);
  }
  function cape(m,f,key,hood=false){
    const tone=key==='madder'?['#8b4842','#a2574b','#c27759']:['#8d613f','#ad7546','#ca9356'];
    const M=P.g3.MAT,r=f.height,spine=mix(f.shoulders[0],f.shoulders[1],.5);
    const rump=mix(f.hips[0],f.hips[1],.5);
    const L=size(minus(spine,rump));
    if(!Number.isFinite(L)||L<r*.09)return;
    const fore=unit(minus(spine,rump));
    const up=[-fore[2],0,fore[0]];
    const width=max(r*.188,.639*size(minus(f.shoulders[0],f.shoulders[1])));
    const hem=(u,t)=>{
      const a=u*1.636,frill=.037*sin(5*PI*u+.647*t);
      const thick=(1+frill)*width*(1.017+.176*t);
      const center=mix(spine,rump,-.038+1.165*t+.069*cos(u*PI)*t*t);
      const billow=.052*sin(f.t*3.033+t*5.3+3.9*u)*t*t;
      return plus(plus(center,[0,sin(a)*thick,(billow-.032*abs(u))*r]),
        times(up,thick*(cos(a)+.112*sin(t*PI)+.082*t)));
    };
    const hemPt=(u,t)=>world(f,hem(u,t));
    for(let j=0;j<22;j++)for(let k=0;k<8;k++){
      const u=j/11-1,U=(j+1)/11-1;
      const l=[0,.051,.136,.339,.596,.841,.927,.965,1],t=l[k],T=l[k+1];
      m.quad(hemPt(u,t),hemPt(U,t),hemPt(U,T),hemPt(u,T),
        k===6?'#d1ac78':k===0||k===7?tone[0]:tone[1+(j%6===1?1:0)],M.cloth);
    }
    for(const side of [-1,1]){
      arc(m,f,t=>hem(side,t),10,.009*r,'#754836',M.cloth);
      const at=hem(side*.689,.115);stud(m,f,at,.026*r,'#bf925c');
    }
    if(hood){
      // 领口只沿真实后颈兜起，耳朵和眼睛保持自由。
      arc(m,f,t=>plus(hem(t*1.78-.89,.012),times(fore,.011*r)),23,.026*r,tone[0],M.cloth);
    }
  }
  function umbrella(m,f,key){
    const T=P.TRAVEL_KIT,scale=max(.156,f.height*.078);
    const origin=plus(f.shoulders[1],[0,.128*f.height,.01*f.height]);
    const pole=T.orient([0,0,0],-.066,-.074,.02*sin(f.t));
    put(m,f,T.parasol(key),pole,origin,scale);
    const saddle=plus(f.shoulders[1],[0,.036*f.height,.013*f.height]);
    stitch(m,f,saddle,origin,.018*f.height,'#784736',P.g3.MAT.plank);
    stud(m,f,origin,.029*f.height,'#d5a364');
  }
  function bench(m,seat){
    if(!seat||seat.height<.08)return;
    const {height:h,left,right,front,back}=seat,mid=(front+back)*.5;
    const M=P.g3.MAT,band='#59423a',oak='#805238',brass='#bd9058';
    const w=(x,y,z)=>world(seat,[x,y,z]);
    const rail=(a,b,r,c=band,mat=M.plank)=>stitch(m,seat,a,b,r,c,mat,7);
    const plank=(x,y,z,X,Y,Z,c)=>{
      const a=w(x,y,z),b=w(X,y,z),d=w(x,Y,z),e=w(X,Y,z),A=w(x,y,Z),B=w(X,y,Z),D=w(x,Y,Z),E=w(X,Y,Z);
      m.quad(A,B,E,D,c,M.plank);
      m.quad(d,e,b,a,band,M.plank);
      m.quad(a,b,B,A,c,M.plank);
      m.quad(e,d,D,E,c,M.plank);
      m.quad(b,e,E,B,c,M.plank);
      m.quad(d,a,A,D,c,M.plank);
    };
    // 两列折叠剪撑和铜铆钉连接垫脚板。整座脚踏有固定的落地点，离开时原地合拢。
    const base=max(.024,h-.132),n=max(1,Math.floor((front-back)/.469));
    for(let j=0;j<n;j++){
      const x=back+j*(front-back)/n,X=back+(j+1)*(front-back)/n;
      plank(x+.008,left,base,X-.008,right,h,j%2?'#a37555':'#956641');
    }
    for(const side of [-1,1]){
      const y=side<0?left+.082:right-.082;
      rail([front-.11,y,base],[back+.11,y,base],.079,oak);
      if(base<.197)continue;
      const z=.067,F=front-.107,B=back+.107;
      plank(B-.076,y-.09,0,F+.076,y+.096,z+.059,band);
      const cells=seat.steps||1;
      for(let i=0;i<cells;i++){
        const low=z+(base-z)*i/cells,high=z+(base-z)*(i+1)/cells,r=(high-low)*.5;
        const x=min((F-B)*.5,sqrt(max(.02,seat.radius*seat.radius-r*r)));
        const a=mid-x,b=mid+x;
        rail([a,y-.051,low],[b,y-.051,high],.071,oak);
        rail([b,y+.051,low],[a,y+.051,high],.066,'#966747');
        rail([mid,y-.142,low+r],[mid,y+.142,low+r],.048,brass,M.metal);
        stud(m,seat,[mid,y+.143*side,low+r],.057,brass);
        if(side===-1)for(const k of [a,b])rail([k,left+.089,low],[k,right-.089,low],.041,band,M.metal);
      }
      for(const x of [F,B])stud(m,seat,[x,y,h-.022],.035,brass);
    }
  }
  // 竿尖的最后一道线环和浮漂肩部为两个实际端点。当地高度比例和水平比例不同，
  // 在渲染比例内逐段扫出连续的圆截面，接近水平时也不会被压成一条窄缝。
  function fishingLine(m,f,actor){
    const a=world(f,actor.tip),b=actor.bob,x=(b[0]-a[0])*K,y=(b[1]-a[1])*K,z=b[2]-a[2];
    const h=hypot(x,y),length=hypot(h,z);
    if(length<.003)return;
    const upX=h?x/h:1,upY=h?y/h:0,slack=min(1.72,.047*length);
    // 冰孔用偏柿色的道线，水边用浅麻线。颜色随线固定，不随视距增粗或自发光。
    const line=P.g3.hex(actor.iceLine?'#bf633c':'#efcd88'),lit=P.g3.hex(actor.iceLine?'#df8650':'#ffdfaa');
    const silk=P.g3.hex('#fff3d9');
    const count=19;
    let prev;
    for(let i=0;i<=count;i++){
      const t=i/count,slope=z-4*slack*(1-2*t),mag=hypot(h,slope);
      const rise=h/mag,tilt=slope/mag,mid=mix(a,b,t);
      mid[2]-=4*slack*t*(1-t);
      // 先接导环内的原色丝，过了小段接头才进染线。近处轮廓较细，不盖住夜标。
      const dye=min(1,5*t),ring=[],r=.00461+.00457*dye;
      const dark=mix(silk,line,dye),light=mix(silk,lit,dye);
      for(let j=0;j<6;j++){
        const angle=TAU*j/6,c=cos(angle),s=sin(angle);
        const n=[-upY*c-upX*tilt*s,upX*c-upY*tilt*s,rise*s];
        ring.push({v:[mid[0]+r*n[0]/K,mid[1]+r*n[1]/K,mid[2]+r*n[2]],n,c:j===1||j===2?light:dark});
      }
      if(prev)for(let j=0;j<6;j++){
        const k=(j+1)%6,l=prev[j],r=prev[k],p=ring[j],q=ring[k];
        m.triN(l.v,r.v,p.v,l.n,r.n,p.n,l.c,r.c,p.c,P.g3.MAT.flat);
        m.triN(r.v,q.v,p.v,r.n,q.n,p.n,r.c,q.c,p.c,P.g3.MAT.flat);
      }
      prev=ring;
    }
  }
  function draw(m,actor){
    const {frame:f,objects,seat,flight,canopy,cloak}=actor,pk=m.pick,sw=m.sway;
    m.pk(0);m.sway=0;
    if(seat)bench(m,seat);
    if(cloak)cape(m,f,cloak,true);
    if(flight>.001)glider(m,f,flight);
    if(canopy)umbrella(m,f,canopy);
    for(const p of objects)put(m,f,p.shape,p.transform,p.at,p.scale);
    for(const a of actor.lines)stitch(m,f,a.from,a.to,a.r,a.c,a.mat,a.n||5);
    if(actor.tip&&actor.bob)fishingLine(m,f,actor);
    m.pk(pk);m.sway=sw;
  }
  P.EQUIPMENT={world,local,layout,draw,plus,minus,times,mix,size,unit};
})();
