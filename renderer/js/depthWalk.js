// 纵谷的移动、观测和回程。进入西隘只交接地面查询，相机、主角、背包和钟表继续工作。
(function depthWalk(){
  'use strict';
  const P=window.PP,D=P.DEPTH_LAND,A=P.DEPTH_LINKS,G=P.g3;
  const {ease,clamp,mix,drop,defs,order,runs,K}=D;
  const {abs,min,max,floor,sin,cos,hypot,atan2,PI}=Math;
  const xy=(a,b)=>hypot(b.u-a.u,b.v-a.v);
  const tip=a=>({u:a[0],v:a[1],z:a[2]});
  const uvt=p=>({u:p.u,v:p.v,z:p.z});
  const start={u:13.07,v:24,z:-33.5,lv:0};
  const dir=(a,b)=>atan2(b.v-a.v,b.u-a.u);
  const wrap=a=>atan2(sin(a),cos(a));
  const near=(q,p,r)=>abs(p.z-q.z)<8.4&&xy(p,q)<=r;
  const levels=['','一','二','三','四','五','六','七'];
  function savedLevel(w){
    if(w?.rev!==1||w.dest||w.depth?.rev!==2)return null;
    if(w.depth.id==='neck')return -1;
    const i=defs.findIndex(a=>a.id===w.depth.id);
    return i<0?null:i;
  }
  const floatDepth=4.298,upSlope=2.864,downSlope=3.132,bankSlope=7;
  const coldPool=L=>L?.index===2||L?.index===7;
  function waterDepth(L,u,v,z){
    const w=L?.water(u,v);
    return w==null?0:max(0,w-z);
  }
  const mod=L=>L&&P['DEPTH_'+L.id.toUpperCase()];
  function joint(L,x,y,z){
    const g=D.closest(L.index,x,y,z);
    if(!g||abs(D.along(g,x,y))>g.radius+1.188)return;
    return g;
  }
  function base(L,u,v){
    if(!L){const a=A.neckPoint(u,v);return a.edge<0?null:a.z;}
    const ground=L.ground(u,v);
    if(ground==null)return null;
    if(L.index===2){
      const r=hypot(u-L.end.u,v-L.end.v);
      if(r<4.879)return L.end.z+D.wellPad(r,ground-L.end.z);
    }
    const w=L.water(u,v);
    return w==null?ground:max(ground,w-4.36);
  }
  // 以靴掌实际中心为准。工作时上身可能随工具侧转，脚下的上下坡也随足尖的朝向变化。
  // 只把承重面交给原来的髋膝求解，不改人物的定位、肩、眼或持握点。两次重绘共享同一读数。
  function support(L,q,yaw,size){
    const x=cos(yaw)/K,y=sin(yaw)/K,Z=q.z;
    const a=.657*size,b=.317*size,c=.317*size;
    const tread=(u,v)=>{
      const X=q.u+x*u-y*v,Y=q.v+y*u+x*v,h=base(L,X,Y);
      if(h==null)return {h:0,dx:0,dy:0};
      const sample=(s,t)=>(base(L,X+x*s-y*t,Y+y*s+x*t)??h)-h;
      const fore=sample(a,0),back=sample(-b,0),left=sample(0,-c),right=sample(0,c);
      const dx=clamp((fore-back)/(a+b),-.461,.461),dy=clamp((right-left)/(2*c),-.461,.461);
      const far=a*.873,edge=c*.81;
      const crest=max(0,fore-a*dx,back+b*dx,left+c*dy,right-c*dy,
        sample(far,edge)-far*dx-edge*dy,sample(far,-edge)-far*dx+edge*dy,
        sample(-.84*b,edge)+.84*b*dx-edge*dy,sample(-.84*b,-edge)+.84*b*dx+edge*dy);
      return {h:clamp(h+crest-Z,-.68,.68),dx,dy};
    };
    // 收步才沿坡把下方那只脚稍稍错开，靠脚距消化落差。幅度由所在岩面决定，
    // 不追逐呼吸、膝高和镜头，防止人物停下以后双脚还在原地来回蹭。
    function footing(foot,swing){
      if(swing>=.578)return;
      const side=foot[1]<0?-1:1,r=(1-ease(.012,.578,swing));
      const H=(u,v)=>base(L,q.u+x*u-y*v,q.v+y*u+x*v)??Z;
      const t=.035*size,y0=foot[1]*size,fall=(Z-H(t,y0))/size;
      if(fall<.029)return;
      const load=r*ease(.029,.074,fall);
      const dx=(H(t+.397*size,y0)-H(t-.397*size,y0))/(.794*size);
      foot[0]+=load*clamp((fall-.037)*dx/(dx*dx+.00128),-.487,.487);
      foot[1]-=side*load*min(.102,max(0,abs(foot[1])-.411));
    }
    // 靠壁时巾尾和长尾先收拢。按实际墙距连续折转，转头不会令布料翻向或尾巴抽动。
    const wall=rimContact(L,q.u,q.v,Z,7.8,true,1.896);
    const rimFold=wall?ease(0,.893,wall.depth??.893):0;
    return {tread,footing,roomFold:rimFold,rimFold};
  }
  // 两侧篮栏与导轨随井位常驻，前后是出入口。导向时也要从开口进，不能穿过网绳。
  function mast(L,u,v,z,h,r){
    const c=L==null?neck:L.index===2?L.end:L.index===4||L.index===6?L.start:null;
    if(!c||abs(u-c.u)>3.4||abs(v-c.v)>3.4||z>c.z+12.67||z+h<c.z-.01)return;
    const x=u-c.u,y=v-c.v,dx=abs(x),dy=abs(y),side=y<0?-1:1;
    if(dx<r+.094&&hypot(x,dy-D.hoop.guide)<r+.094)return {u:c.u,v:c.v+side*D.hoop.guide,r:.094,c};
    const reach=hypot(dx,dy);
    if(reach<1.187||reach>2.832||z>c.z+9.175)return;
    const low=z<c.z+3.437,panel=low?max(D.hoop.open,atan2(dy,dx)):D.hoop.open;
    const d=low?1.827:1.875,X=cos(panel)*d*(x<0?-1:1),Y=sin(panel)*d*side;
    const width=low&&h>2?.176:.065;
    if(hypot(x-X,y-Y)<r+width)return {u:c.u+X,v:c.v+Y,r:width,c};
  }
  const neck=tip(runs[0].from);
  // 岩脚的距离场只管鞋底。斜面在胸、手和真眼高度有不同的轮廓，尤其门旁和急拐弯。
  // 只取人物高度内的壁片，量每片投影与身体轴的最短距离。摄影臂仍由 wallLimit 另外探测。
  // 全体型、四种步态和七档仰俯中的最大平面距离为河马俯身 .959 格，给转身插值再留 .012。
  const bodySpan=.971;
  function rimContact(L,u,v,z,h,normal=false,r=bodySpan){
    const ribs=L?.wallRibs;
    if(!ribs||h<4)return false;
    const {points:p,refs,offsets,row,nx,ny,ox,oy,tile}=ribs;
    const low=z+.452,high=z+max(6.817,min(7.816,h));
    const x0=max(0,floor((u-r-ox)/tile)),x1=min(nx-1,floor((u+r-ox)/tile));
    const y0=max(0,floor((v-r-oy)/tile)),y1=min(ny-1,floor((v+r-oy)/tile));
    let best=r*r,sx=0,sy=0;
    function line(x,y,a,b,lo=0,hi=1){
      const dx=a-x,dy=b-y;
      const t=clamp(((u-x)*dx+(v-y)*dy)/(dx*dx+dy*dy||1),lo,hi);
      const X=u-x-t*dx,Y=v-y-t*dy,d=X*X+Y*Y;
      if(d<best){sx=X;sy=Y;best=d;}
    }
    function side(a,b){
      const za=p[a+2],zb=p[b+2];
      if(za>high||zb<low)return;
      line(p[a],p[a+1],p[b],p[b+1],za<low?(low-za)/(zb-za):0,zb>high?(high-za)/(zb-za):1);
    }
    function plane(a,b,c,e){
      // 横切上下边，不把人头以上的挑檐当作地面障碍。
      const t=(e-p[a+2])/(p[c+2]-p[a+2]);
      const l=e<p[b+2]?a:b,n=l===a?b:c,w=(e-p[l+2])/(p[n+2]-p[l+2]);
      line(mix(p[a],p[c],t),mix(p[a+1],p[c+1],t),mix(p[l],p[n],w),mix(p[l+1],p[n+1],w));
    }
    function face(a,b,c){
      if(max(p[a+2],p[b+2],p[c+2])<low||min(p[a+2],p[b+2],p[c+2])>high)return;
      if(min(p[a],p[b],p[c])>u+r||max(p[a],p[b],p[c])<u-r||
         min(p[a+1],p[b+1],p[c+1])>v+r||max(p[a+1],p[b+1],p[c+1])<v-r)return;
      let i;
      if(p[a+2]>p[b+2]){i=b;b=a;a=i;}
      if(p[b+2]>p[c+2]){i=c;c=b;b=i;}
      if(p[a+2]>p[b+2]){i=b;b=a;a=i;}
      side(a,b);side(b,c);side(a,c);
      if(low>p[a+2]&&low<p[c+2])plane(a,b,c,low);
      if(high>p[a+2]&&high<p[c+2])plane(a,b,c,high);
    }
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
      const cell=y*nx+x;
      for(let k=offsets[cell];k<offsets[cell+1];k++){
        const a=refs[k]*row;
        for(let j=a;j<a+row-6;j+=6){
          face(j,j+3,j+9);face(j,j+9,j+6);
          if(!normal&&best<r*r)return true;
        }
      }
    }
    if(best===r*r)return false;
    const d=Math.sqrt(best);
    return d>1e-6?{nx:sx/d,ny:sy/d,depth:r-d}:true;
  }
  function roomBesideRim(L,u,v,z){
    const rim=rimContact(L,u,v,z,7.8,true);
    // 老记录可能在新增石脚内。只在实际接触实体时沿原层地表寻找可双向走出的邻近位置。
    const overlap=!rim&&L?P.DEPTH_MAP.blockers(L,u,v).filter(a=>
      z+.14<a.z+a.h&&z+7.8>=a.z-.12&&(a.u-u)**2+(a.v-v)**2<(a.r+.363)**2):[];
    const solid=overlap.length>0;
    if(!rim&&!solid)return null;
    const room=(x,y)=>{
      const h=base(L,x,y);
      if(h==null||abs(h-z)>max(.52,2.831*hypot(x-u,y-v))||hits(L,x,y,h))return null;
      const q={u:x,v:y,z:h};
      if(solid){
        let free=0;
        for(let j=0;j<8;j++){
          const a=j*PI/4,b={u:x+.249*cos(a),v:y+.249*sin(a)};
          if(canStep(L,q,b)&&canStep(L,b,q)&&++free>1)return q;
        }
        return null;
      }
      return q;
    };
    if(rim&&rim.depth){
      const d=rim.depth+.019,p=room(u+rim.nx*d,v+rim.ny*d);
      if(p)return p;
    }
    // 旧档若刚好贴在两面岩墙夹角，沿同一侧原地找空位，不能隔山挪到另一条路。
    let best=null,rank=1e3;
    // 旧存档也可能卡在陡崖薄棱上，优先找同高的安全立足点，沿等高线而非直退下山。
    for(let n=1;n<=(solid?26:13)&&.168*n<rank;n++)for(let j=0;j<48;j++){
      const t=j*PI/24,x=.168*n*cos(t),y=.168*n*sin(t);
      if(rim&&rim.depth&&x*rim.nx+y*rim.ny<-.047)continue;
      const p=room(u+x,v+y);
      if(!p)continue;
      const cost=.168*n+.419*abs(p.z-z);
      if(cost>=rank)continue;
      let reachable=true;
      for(let i=1;i<n;i++){
        const a=u+x*i/n,b=v+y*i/n,h=base(L,a,b);
        if(h==null||L.edge(a,b)<.169){reachable=false;break;}
        // 原记录本就在这块斜石的坡脚里。石面下的地形可以陡，越出原石脚和路壁仍按坡度限制。
        if(abs(h-z)>.512*i+.137&&(!solid||!overlap.some(o=>
          (a-o.u)**2+(b-o.v)**2<=(o.r+.374)**2&&h>o.z-2&&h<o.z+o.h+2))){reachable=false;break;}
      }
      if(reachable){best=p;rank=cost;}
    }
    return best;
  }
  function hits(L,u,v,z,height=7.8,r=.363){
    if(mast(L,u,v,z,height,r))return true;
    if(!L){
      const a=A.neckPoint(u,v);
      return a.edge<r||z+height>a.roof-.112;
    }
    if(L.edge(u,v)<r||L.roof(u,v)<z+height+.084||rimContact(L,u,v,z,height))return true;
    const b=joint(L,u,v,z);
    if(b&&D.away(b,u,v)<(b.cable?r+.062:-.001))return true;
    for(const a of r<=.475?P.DEPTH_MAP.blockers(L,u,v):L.solids){
      if(abs(a.u-u)>r+a.r||abs(a.v-v)>r+a.r||z+.14>=a.z+a.h||z+height<a.z-.12)continue;
      if((a.u-u)**2+(a.v-v)**2<(a.r+r)**2)return true;
    }
    return false;
  }
  // 层内是连续的三角坡面。固定的每帧台阶余量会让小步爬上绝壁，低帧却卡在半坡。
  // 只有洞口毛石和跨层搭缝沿用实体台阶余量。地图和脚下必须按同一坡度判定。
  function slopeAllows(L,a,x,y,span,up,down,steps){
    if(up<=max(steps?.293:1e-7,span*upSlope)&&down<=max(steps?.672:1e-7,span*downSlope))return true;
    // 冷水槽的床面比陆坡陡，深水一侧实际由浮力承托。只给贴水的坡面留空间，
    // 不允许从池底翻上井台或借离岸的一步登上干崖。
    if(steps||!coldPool(L)||max(up,down)>bankSlope*span)return false;
    if(L.index===2&&min(xy(a,L.end),hypot(x-L.end.u,y-L.end.v))<4.879)return false;
    return L.onBank(a.u,a.v)||L.onBank(x,y);
  }
  function canStep(L,a,b){
    const z=base(L,b.u,b.v),from=base(L,a.u,a.v);
    if(z==null||from==null||!slopeAllows(L,a,b.u,b.v,xy(a,b),z-from,from-z,!L))return false;
    return !hits(L,b.u,b.v,z);
  }
  function canGo(q,b,L){
    const n=Math.ceil(xy(q,b)/.17);let from=q;
    for(let j=1;j<=n;j++){
      const v={u:mix(q.u,b.u,j/n),v:mix(q.v,b.v,j/n)};
      if(!canStep(L,from,v))return false;from=v;
    }
    return true;
  }
  // 工位旁的灯有时在器具后方。隔一小段只邀请走近，抵达、松手后才由玩家再按 E 动手。
  // 用本帧或上一帧同一角色的眼位，不将肩后镜头越过的石头当成看得见。
  function workApproach(L,p,pin){
    const q=p.q;
    if(!L||!pin||pin.kind!=='work'||p.air||p.swim||p.orbit||!near(q,pin,4.42)||
      xy(q,pin)<=3.222||!Number.isFinite(p.yaw+p.pitch)||abs(wrap(dir(q,pin)-p.yaw))>.254)return;
    const eye=p._hero?.eyeWorld||(p._cam?.third===0&&p._cam.eye);
    if(!eye||!Number.isFinite(eye[0]+eye[1]+eye[2])||hypot(eye[0]-q.u,eye[1]-q.v)>1.25||
      eye[2]<q.z+.753||eye[2]>q.z+9.183)return;
    const origin={u:eye[0],v:eye[1]},span=xy(pin,origin);
    const x=(pin.u-origin.u)/span,y=(pin.v-origin.v)/span,z=(pin.z+2.076-eye[2])/span;
    if(abs(wrap(atan2(z,K)-p.pitch))>.438||wallLimit(L,origin,eye[2],x,y,z,span-.542)<span-.542)return;
    for(let t=.077;t<span-.15;t+=.116){
      const u=eye[0]+x*t,v=eye[1]+y*t,h=eye[2]+z*t,floor=L.ground(u,v);
      if(floor==null||h<=floor+.049||h>=L.roof(u,v)-.071)return;
      for(const s of P.DEPTH_MAP.blockers(L,u,v)){
        if(h<s.z-.061||h>s.z+s.h+.061||abs(s.u-u)>s.r+.068||abs(s.v-v)>s.r+.068)continue;
        if((s.u-u)**2+(s.v-v)**2<(s.r+.068)**2&&xy(s,pin)>.178)return;
      }
    }
    return workPath(L,q,pin);
  }
  function workPath(L,q,a){
    let pts;
    const end={u:a.u-2.13,v:a.v};
    if(canGo(q,end,L))pts=[end];
    else{
      // 从工位背面过来时沿器物外侧绕行，既不穿过器具也不瞬移到另一边。
      const t0=dir(a,q);
      for(const sign of [1,-1]){
        const route=[],span=((PI-t0)*sign+2*PI)%(2*PI),steps=Math.ceil(span/.254);
        for(let i=0;i<=steps;i++){
          const phi=t0+sign*span*i/max(1,steps);
          const b={u:a.u+2.13*cos(phi),v:a.v+2.13*sin(phi)};
          if(!canGo(route.at(-1)||q,b,L))break;
          route.push(b);
        }
        if(route.length===steps+1&&(!pts||route.length<pts.length))pts=route;
      }
    }
    return pts;
  }
  const distances=new WeakMap();
  // 沿现有山径在岔路口选方向。只把下一小段交给脚底寻路，未到过的地貌不会出现在图上。
  function lane(L,q,goal){
    let map=distances.get(L);
    if(!map)distances.set(L,map=new Map());
    let route=map.get(goal);
    if(!route){
      let dest=null,best=Infinity;
      for(const a of L.points){
        const dist=xy(goal,tip(a));
        if(dist<best){best=dist;dest=a;}
      }
      route=new Map([[dest,0]]);
      let any=true;
      while(any){
        any=false;
        for(const {a,b,d} of L.seg){
          const x=route.get(a)??Infinity,y=route.get(b)??Infinity;
          if(x+d+.0001<y){route.set(b,x+d);any=true;}
          if(y+d+.0001<x){route.set(a,y+d);any=true;}
        }
      }
      map.set(goal,route);
    }
    // 位于路边时先投到最近山径。第二项只打破岔道和拐角附近的平局。
    let score=Infinity,pick;
    for(const {a,b,dx,dy,n,d} of L.seg){
      const t=clamp(((q.u-a[0])*dx+(q.v-a[1])*dy)/n);
      const x=mix(a[0],b[0],t),y=mix(a[1],b[1],t),z=mix(a[2],b[2],t);
      const gap=hypot(x-q.u,y-q.v,(z-q.z)/K);
      const da=route.get(a),db=route.get(b);
      const target=da<db?a:b;
      const remain=(da<db?t:1-t)*d;
      const value=gap+.033*(min(da,db)+remain)+(remain<1.19&&min(da,db)>.01?1.87:0);
      if(value>=score)continue;
      pick=target;score=value;
    }
    if(!pick)return;
    let p=tip(pick);
    // 灯挂在工位边，不应让人走进磨盘、树根或泥垄中央。
    const pin=L.pins.find(p1=>p1.kind==='work'&&xy(p,p1)<.184);
    if(pin){p.u-=2.13;p.z=base(L,p.u,p.v);}
    if(xy(q,p)<.417&&route.get(pick)>.01){
      const next=L.seg.filter(s=>s.a===pick||s.b===pick).map(s=>s.a===pick?s.b:s.a)
        .sort((a,b)=>route.get(a)-route.get(b))[0];
      if(next&&route.get(next)<route.get(pick)){
        p=tip(next);
        if(L.pins.some(s=>s.kind==='work'&&xy(p,s)<.184))p.u-=2.13;
      }
    }
    return p;
  }
  function lamp(L,q,goal){
    const p=lane(L,q,goal);
    if(!p)return;
    const span=xy(q,p);
    if(span<.328)return;
    for(const length of [16.77,10.17,5.033]){
      const u=mix(q.u,p.u,min(1,length/span)),v=mix(q.v,p.v,min(1,length/span));
      const pts=P.DEPTH_MAP.hop(L,q,{u,v},canStep);
      if(pts)return pts;
      if(span<=length)break;
    }
  }
  // 只读当前岩壁的真实断面。先用格网筛去远处岩脸，逐片核对投影在三角面内的交点。
  // 只收跟随臂，角色本人、碰撞与准星完全不变。相邻地层按各自的切面分别探测。
  function wallLimit(L,q,z,dx,dy,dz,span){
    const ribs=L?.wallRibs;
    if(!ribs||span<1.37)return span;
    const {points:p,refs,offsets,row,nx,ny,ox,oy,tile}=ribs;
    const u=q.u,v=q.v,x=u+dx*span,y=v+dy*span,w=z+dz*span;
    const xa=max(0,floor((min(u,x)-ox-.23)/tile)),xb=min(nx-1,floor((max(u,x)-ox+.23)/tile));
    const ya=max(0,floor((min(v,y)-oy-.23)/tile)),yb=min(ny-1,floor((max(v,y)-oy+.23)/tile));
    const low=min(z,w)-.19,high=max(z,w)+.19;
    let end=span;
    // 岸石的下缘和路灯的灯柱是离散的。用实际上下界截断，不会误伤空洞和桥面上的视线。
    const caps=ribs.caps;
    const len=dx*dx+dy*dy;
    function cut(i){
      const lx=caps[i]-u,ly=caps[i+1]-v,r=caps[i+4];
      if(caps[i+2]>high||caps[i+3]<low||abs(lx)>abs(dx)*end+r||abs(ly)>abs(dy)*end+r)return;
      const side=lx*dy-ly*dx,disc=r*r*len-side*side;
      if(disc<0||len<1e-8)return;
      const root=Math.sqrt(disc),along=lx*dx+ly*dy;
      let enter=(along-root)/len,leave=(along+root)/len;
      if(abs(dz)>1e-6){
        const a=(caps[i+2]-z)/dz,b=(caps[i+3]-z)/dz;
        enter=max(enter,min(a,b));leave=min(leave,max(a,b));
      }
      if(leave>0&&enter<leave&&enter<end+.167)end=max(0,enter-.167);
    }
    const grove=ribs.plants?.size===caps.length&&ribs.plants;
    if(!grove)for(let i=0;i<caps.length;i+=5)cut(i);
    function face(a,b,c){
      const ax=p[a],ay=p[a+1],az=p[a+2],za=p[b+2],zb=p[c+2];
      if(az<low&&za<low&&zb<low||az>high&&za>high&&zb>high)return;
      const ex=p[b]-ax,ey=p[b+1]-ay,ez=za-az;
      const gx=p[c]-ax,gy=p[c+1]-ay,gz=zb-az;
      const hx=dy*gz-dz*gy,hy=dz*gx-dx*gz,hz=dx*gy-dy*gx;
      const den=ex*hx+ey*hy+ez*hz;
      if(abs(den)<1e-7)return;
      const tx=u-ax,ty=v-ay,tz=z-az;
      const r=(tx*hx+ty*hy+tz*hz)/den;
      if(r<-.012||r>1.012)return;
      const rx=ty*ez-tz*ey,ry=tz*ex-tx*ez,rz=tx*ey-ty*ex;
      const s=(rx*dx+ry*dy+rz*dz)/den;
      if(s<-.012||r+s>1.012)return;
      const at=(gx*rx+gy*ry+gz*rz)/den;
      if(at>0&&at<end+.177)end=max(0,at-.177);
    }
    for(let j=ya;j<=yb;j++)for(let i=xa;i<=xb;i++){
      const cell=j*nx+i;
      if(grove)for(let k=grove.offsets[cell];k<grove.offsets[cell+1];k++)cut(grove.refs[k]);
      for(let k=offsets[cell];k<offsets[cell+1];k++){
        const start=refs[k]*row;
        for(let n=start;n<start+row-6;n+=6){
          face(n,n+3,n+9);face(n,n+9,n+6);
        }
      }
    }
    return end;
  }
  // 一次上传只借一组数字通道。相机位置、光照、互动和物件依然逐次现算。
  const attrs=['p','n','c','m','w'];
  const rgb=value=>typeof value==='string'?G.hex(value):value;
  class Channel extends Float32Array {
    static get [Symbol.species](){return Float32Array;}
    get length(){return this.used;}
    set length(n){this.used=n;}
  }
  class FrameMesh extends G.Mesh {
    constructor(pool){
      super();
      this.limit=0;
      if(pool.limit){
        this.limit=pool.limit;
        for(const key of attrs){this[key]=pool[key];this[key].length=0;}
      }
    }
    grow(){
      this.limit=this.limit?2*this.limit:6144;
      for(const key of attrs){
        const a=this[key],s=new Channel((key==='m'||key==='w'?1:3)*this.limit);
        if(a.length)s.set(a);
        s.length=a.length;this[key]=s;
      }
    }
    finish(pool){
      if(!this.limit)return this;
      // 过大的临时场景不常驻。只送出实际写入的部分，尾段不能参与混合分选或拾取。
      const keep=this.limit<=49152;
      pool.limit=keep?this.limit:0;
      for(const key of attrs){
        const a=this[key];pool[key]=keep?a:null;
        this[key]=a.subarray(0,a.length);
      }
      return this;
    }
    // 对齐 g3.Mesh 的三角形法线、颜色、偏移和拾取位。球面、灯笼、树叶都走原构形器。
    tri(a,b,c,col,mat=0){
      const ax=(b[0]-a[0])*2.83,ay=(b[1]-a[1])*2.83,az=(b[2]-a[2])*1.155;
      const bx=(c[0]-a[0])*2.83,by=(c[1]-a[1])*2.83,bz=(c[2]-a[2])*1.155;
      const x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx,l=hypot(x,y,z)||1;
      const n=[x/l,y/l,z/l],shade=rgb(col);
      return this.triN(a,b,c,this.nFn?.(a)||n,this.nFn?.(b)||n,this.nFn?.(c)||n,shade,shade,shade,mat);
    }
    triN(a,b,c,na,nb,nc,ca,cb,cc,mat=0){
      const i=this.m.length;
      if(i+3>this.limit)this.grow();
      const data=mat+32*this.pick;
      this.vertex(i,a,na,rgb(ca),data);
      this.vertex(i+1,b,nb,rgb(cb),data);
      this.vertex(i+2,c,nc,rgb(cc),data);
      this.p.length=this.n.length=this.c.length=3*(i+3);
      this.m.length=this.w.length=i+3;
      return this;
    }
    vertex(i,q,n,c,mat){
      const j=i*3;
      this.p[j]=q[0]+this.ox;this.p[j+1]=q[1]+this.oy;this.p[j+2]=q[2]+this.oz;
      this.n[j]=n[0];this.n[j+1]=n[1];this.n[j+2]=n[2];
      this.c[j]=c[0];this.c[j+1]=c[1];this.c[j+2]=c[2];
      this.m[i]=mat;this.w[i]=this.sway;
    }
  }
  // 实机与定点取景共用地形、跨层窗口、载具和随时间变化的物体。隘口不能单独看一个空壳。
  // 先预取，再显示整层。其间及更远的转角看门后的真实地面片段，镜头不会越过未就绪的碰撞。
  // 回折的山路可能绕到门背后三十多格，头顶就是另一条路。此时门内外隔着整座山，
  // 只保留提前准备，不把另一面的岩顶叠在脚前。界限取最外一圈光雾渐变和相机退让距离以外。
  const towardDoor=(j,q)=>!j.cable&&D.away(j,q.u,q.v)>-24.76;
  const seamVisible=(j,q)=>towardDoor(j,q)&&abs(j.z-q.z)<44.32&&hypot(q.u-j.x,q.v-j.y)<53.24;
  function landscape(cache,d,L,q,cm,t,eco,pool){
    const batch=[],dm=pool?new FrameMesh(pool):new G.Mesh(),used=new Set(),aprons=new Set();
    const index=d.index;let seam;
    function push(i){
      if(used.has(i)||i<0)return;
      const chunk=cache.cells.get(i);if(!chunk?.gpu)return;
      used.add(i);batch.push(chunk.gpu);
      const land=chunk.L;
      const env=i===index?eco:P.DEPTH_ECO.read(i);
      const opts={eye:cm.eye,t,player:q,eco:env,primary:i===index,work:i===index?d.work:null};
      mod(land)?.dyn?.(dm,land,opts);
      P.DEPTH_AIR?.dyn?.(dm,land,opts);
      P.DEPTH_CRAFT?.dyn(dm,land,opts);
      return env;
    }
    if(!d.run)push(index);
    if(L&&!d.run)for(const j of L.doors){
      if(!towardDoor(j,q))continue;
      // 门洞的下沿与窗侧都要连续。回流岩阶的两处门俯视仅隔 13 格，实际深度相差 149。
      const run=max(abs(D.away(j,q.u,q.v)),abs(D.along(j,q.u,q.v))-j.radius,abs(q.z-j.z)-7.9);
      const env=seamVisible(j,q)&&push(j.link);
      if(run<24.76){
        const land=env?cache.cells.get(j.link).L:cache.cells.get(index)?.aprons?.[j.link]?.light;
        if(land)seam={land,env:env||P.DEPTH_ECO.read(j.link),light:1-ease(6.22,24.76,run),air:1-ease(.82,16.73,run)};
      }
      if(used.has(j.link)||abs(q.z-j.z)>77||hypot(q.u-j.x,q.v-j.y)>93)continue;
      const shell=cache.apron?.(index,j.link);
      if(shell){batch.push(shell);aprons.add(j.link);}
    }
    for(const [k,r] of runs.entries()){
      const trip=d.run?.k===k;
      if(d.run&&!trip||!(r.a===index||r.b===index))continue;
      const a=tip(r.from),b=tip(r.to);
      if(!trip&&index>=0&&min(xy(a,q),xy(b,q))>55.42)continue;
      batch.push(cache.link(k));
      if(trip){
        if(!r.deep||q.z>a.z-39.4)push(r.a);
        if(!r.deep||q.z<b.z+52)push(r.b);
        // 入口下井时主场景编号暂为 -1。返筏以暗窟为主场景也能看到云沼台的天光。
        if(k===0&&!(index===4&&used.has(4))||k===2&&index===2)
          P.DEPTH_AIR?.aperture?.(dm,cm.eye,k===0?4:5);
      }
      A.carriage(dm,k,trip?d.run.f:index===r.a?0:1,trip,t);
    }
    if(pool)dm.finish(pool);
    return {batch,dm,used,aprons,seam};
  }
  function create(H){
    const cache=P.DEPTH_CACHE.create(),f=H.get,S=H.settings;
    let chart=null,activeUntil=0,pierUntil=0,stream=null,pool=null;
    const state=()=>f()?.depth,stamp=()=>f()?.last||performance.now();
    const pos=()=>f().q;
    const land=()=>cache.cells.get(state()?.index)?.L||null;
    const remember=()=>{
      const s=S();
      return (s.depthRecord&&s.depthRecord.rev===2)?s.depthRecord:(s.depthRecord={rev:2,book:{},seen:{},work:{},trips:[]});
    };
    function note(line,ms=3150){
      const d=state();if(!d||!line)return;
      d.message=String(line);d.until=stamp()+ms;
    }
    function mark(){
      if(state())state().dirty=true;
    }
    function clearMotion(p,walking=false){
      p._hero=p._cam=p._camT=p.aim=p.waitPick=p._shore=p._shoreOrb=p.bankAim=p.auto=p.mapGoal=p.stair=null;
      p.mx=p.my=null;p.aimT=-1e6;
      // 同一段地面在西隘交给另一套检测时，速度、落脚相位、蹲姿和跳跃不重置。
      // 放弃路线、读档、载具换乘仍由原有的安全落点接管。
      if(walking){G.cancelHover?.();return;}
      p.spd=p.vz=0;
      p.air=p.swim=p.under=p.atPond=p.glide=p.crouch=p.crouchT=false;
      p.waterPose=null;p.fade=0;p.bob=0;p._canopy=0;
      if(p.stride)P.GROUND_STEP.skip(p.stride,p);
      G.cancelHover?.();
    }
    function setLevel(index,returning=false,restoring=false,walking=false){
      const p=f(),d=p.depth;
      d.index=index;d.eco=null;d.tEco=-Infinity;d.pending=!cache.ready(index);
      if(d.request&&!restoring)d.dirty=true;
      d.near=null;d.go=null;d.quiet=0;d.checkpoint=null;
      d.actions=null;d.mapOpen=null;
      d.arrival=restoring||index<0&&!returning?null:{returning,yaw:p.yaw,...uvt(p.q)};
      if(!restoring){
        d.safe=uvt(p.q);
        d.safe.z=base(land(),p.q.u,p.q.v)??p.q.z;
        if(index<0)note(returning?'沿石缝的日光走，回到雾岬泉床':'沿西壁前行，灯下有一只牵引篮',3200);
        else{
          const a=defs[index],title=a.tier===3.5?'回流岩阶':'第'+levels[a.tier]+'层 · '+a.name;
          note(title+'   '+(returning?'循来路返回':' '+a.word),4260);
        }
      }
      if(p.stride&&!walking)P.GROUND_STEP.portal(p,null,p.q,p.yaw);
      p._hero=p._cam=p._camT=null;mark();H.refresh?.();
    }
    function enter(saved){
      const p=f();
      if(!p||p.depth)return;
      const walking=!saved&&!!p.stride;
      clearMotion(p,walking);
      const index=saved?defs.findIndex(v=>v.id===saved.id):-1;
      const d=p.depth={index,run:null,work:null,go:null,stuck:0,dirty:false,savedAt:0,clock:0};
      d.request=saved?destination(saved.target):destination(p.passGuide);
      p.passGuide=null;
      const memory=remember();
      chart=P.DEPTH_MAP.create({book:memory.book||={},canStep,onChange:mark});
      if(saved){
        p.yaw=Number.isFinite(saved.yaw)?saved.yaw:PI;p.pitch=clamp(+saved.pitch||0,-1.42,1.42);
        if(Number.isFinite(saved.u+saved.v+saved.z)){
          Object.assign(p.q,{...uvt(saved),lv:0});d.restore=saved;
        }
      }
      p.q.lv=0;d.safe=uvt(p.q);
      setLevel(index,false,!!saved,walking);prepare();
      H.sync();
    }
    function restore(){
      const w=S().worldPoint;
      if(!H.home()||savedLevel(w)==null)return;
      enter(w.depth);
    }
    // 桌宠展开时，先在原缓存中准备实际存档地层。绳篮中途要等两端就绪。
    // 这里只做网格和材质，不让尚未交回的主角移动、发现地标或改写存档。
    function resumeLand(){
      const w=S().worldPoint,level=savedLevel(w);
      if(level==null||level<0||!G.depthReady||f())return;
      const route=w.depth.ride,leg=route&&runs[route.k];
      const list=leg&&(leg.a===level||leg.b===level)?[level,level===leg.a?leg.b:leg.a]:[level];
      let fallback=false;
      return {
        step(){
          if(fallback||f()||S().worldPoint!==w||savedLevel(w)!==level||G.lost?.())return null;
          try{
            cache.prepare(list);
            if(list.some(i=>cache.failed(i))){fallback=true;return null;}
            return G.depthReady(level)&&list.every(i=>cache.ready(i));
          }catch(e){
            fallback=true;console.warn('落地后再准备山路',e);return null;
          }
        },
        stop(){if(!state())dispose();}
      };
    }
    function persist(schedule=true){
      const p=f(),d=state();if(!d)return false;
      const at=d.run?tip(d.run.fromTop?runs[d.run.k].from:runs[d.run.k].to):d.safe||p.q;
      const entry=d.index<0?'neck':defs[d.index].id;
      const depth={rev:2,id:entry,...uvt(at),yaw:p.yaw,pitch:p.pitch};
      if(d.request)depth.target={id:d.request.id,pin:d.request.pin,craft:d.request.craft};
      if(d.arrival&&!d.run&&!d.request)depth.arrival={...d.arrival};
      if(d.run)depth.ride={k:d.run.k,f:d.run.f,sign:d.run.sign,fromTop:d.run.fromTop,pause:d.run.pause};
      if(d.restore)Object.assign(depth,d.restore);
      const old=S().worldPoint;
      if(old?.depth&&!d.dirty&&old.actor===p.p.d.id&&JSON.stringify(old.depth)===JSON.stringify(depth))return true;
      S().worldPoint={rev:1,dest:null,actor:p.p.d.id,...start,swim:false,crouch:false,yaw:PI,pitch:-.129,safe:{...start},t:Date.now(),depth};
      d.dirty=false;d.savedAt=stamp();
      if(schedule)P.save?.soon?.();
      return true;
    }
    function releaseFrame(){
      pool=null;
      if(stream){G.release(stream);stream=null;}
    }
    function dispose(keepWell=false){
      releaseFrame();cache.dispose(keepWell);chart=null;activeUntil=0;
      if(!keepWell)pierUntil=0;
    }
    function leave(foot){
      const p=f();if(!p?.depth)return;
      releaseFrame();
      const safe=foot||start;
      const lift=foot&&p.air?max(p.q.z,foot.z):safe.z;
      Object.assign(p.q,safe);p.q.z=lift;p.depth=null;
      p.safe={...safe};p.okUV=[safe.u,safe.v,safe.z];
      if(!foot)p.camZ=safe.z;
      clearMotion(p,!!foot);
      if(foot&&p.stride)P.GROUND_STEP.finish(p,p.stride,null);
      H.sync();H.remember();H.refresh();chart=null;
      activeUntil=stamp()+4300;
    }
    function prepare(){
      const d=state(),q=pos();
      if(!d){
        if(H.home()&&q.z< -6.918&&q.u<34.861&&abs(q.v-24)<12.74){
          pierUntil=stamp()+2102;
          cache.approach(q.z> -11.6);
          // 手记选中西隘时，沿螺旋坡的后半圈已能确定目的地。此时只排着色器，
          // 不提前建整层。自行散步仍到西岸才开始，免得去东面采露也装载纵谷。
          const hero=f(),goal=hero.auto?.pts?.at(-1);
          if(q.z< -11.6&&(hero.passGuide||goal&&goal.u<14.21&&abs(goal.v-24)<1.72))G.warmDepth?.(-1);
          if(q.z< -21&&q.u<21.77&&abs(q.v-24)<10.35){
            activeUntil=stamp()+2102;cache.prepare([4]);
          }else if(activeUntil&&stamp()>activeUntil)dispose(true);
        }else if((activeUntil||pierUntil)&&stamp()>max(activeUntil,pierUntil))dispose();
        return;
      }
      const i=order.indexOf(d.index),L=land();
      const list=[d.index];
      if(d.index<0)list.push(4);
      if(i>=0){
        const close=(a,index)=>{
          if(!a||index==null)return false;
          const j=L.doors.find(j=>!j.cable&&j.link===index);
          if(!j)return abs(a.z-q.z)<36&&xy(q,a)<45;
          // 原地转身保留邻层，避免走在预取半径边缘时反复终止并重建同一地形。
          const keep=cache.cells.has(index);
          return abs(a.z-q.z)<(keep?72.71:59.09)&&xy(q,a)<(keep?85.89:67.87);
        };
        if(close(L?.start,order[i-1]))list.push(order[i-1]);
        if(close(L?.end,order[i+1]))list.push(order[i+1]);
      }
      if(d.run||d.restore?.ride){
        const r=runs[(d.run||d.restore.ride).k];
        if(r)list.push(r.a,r.b);
      }
      cache.prepare([...new Set(list)]);
      const ride=d.run||d.restore?.ride,leg=ride&&runs[ride.k];
      if(cache.failed(d.index)||(leg&&(cache.failed(leg.a)||cache.failed(leg.b)))){
        // 只有当前地形或绳篮所需的一端不可用时才回退，远端预读失败不打断游玩。
        leave();cache.dispose();f().keys.clear();
        P.ui?.toast?.('这段山路暂时无法载入，已退回泉边。稍后可从西隘再试。');
        return;
      }
      d.pending=!cache.ready(d.index);
      if(!d.pending&&d.restore){
        const other=d.restore.ride,leg=other&&runs[other.k];
        if(leg&&(d.index===leg.a||d.index===leg.b)&&(!cache.ready(leg.a)||!cache.ready(leg.b))){
          d.pending=true;return;
        }
        const a=d.restore;d.restore=null;
        if(leg&&d.index===(other.fromTop?leg.a:leg.b)&&Number.isFinite(other.f)){
          d.run={k:other.k,fromTop:!!other.fromTop,sign:other.sign<0?-1:1,f:clamp(other.f),pause:!!other.pause};
          Object.assign(q,D.cab(other.k,d.run.f));
        }else{
          const area=land(),z=base(area,a.u,a.v);
          if(z!=null&&!hits(area,a.u,a.v,z)&&abs(z-a.z)<4.981)Object.assign(q,{...uvt(a),z});
          else {
            const anchor=z!=null&&mast(area,a.u,a.v,z,7.8,.363)?.c;
            if(anchor){
              // 旧位置压在新增护栏上，只沿原方位移回本井同一侧，不退到上一整层。
              const t=dir(anchor,a),r=xy(anchor,a)>2.114?3.151:1.007;
              const u=anchor.u+r*cos(t),v=anchor.v+r*sin(t),h=base(area,u,v);
              Object.assign(q,h!=null&&!hits(area,u,v,h)?{u,v,z:h}:anchor);
            }else Object.assign(q,z!=null&&abs(z-a.z)<4.981&&roomBesideRim(area,a.u,a.v,z)||area?.start||start);
          }
          d.safe=uvt(q);d.checkpoint=uvt(q);
          f().swim=waterDepth(area,q.u,q.v,q.z)>=floatDepth;
          const w=a.arrival;
          if(w&&Number.isFinite(w.yaw+w.u+w.v+w.z)&&near(q,w,4.2))
            d.arrival={...uvt(w),returning:!!w.returning,yaw:w.yaw};
        }
        H.sync();
      }
    }
    function consider(){
      if(state()||!f()||!H.home())return;
      const p=f(),q=p.q;
      if(q.z< -6.918||activeUntil||pierUntil)prepare();
      if(p.air||p.swim||p.auto||p.stair||p.rail||p.voyage||p.lift||p.work||p.hearth||p.fish||p.cup||p.wood||p.pose)return;
      if(abs(q.z+33.5)>1.23||abs(q.v-24)>1.275||q.u>(p.passGuide?13.405:13.021)||q.u<9.55)return;
      const guided=!!p.passGuide;
      if(hits(null,q.u,q.v,-33.5,p.crouch?4.27:7.8))return;
      q.z=-33.5;
      // 调用方在切换成功后不再执行本帧的 finish。
      if(p.stride)P.GROUND_STEP.finish(p,p.stride,null);
      enter();persist();
      if(guided&&state())guide(false);
    }
    function move(dx,dy,dt){
      const p=f(),d=p.depth,q=p.q;
      let L=land();
      function go(x,y){
        let next=L,at=null;
        const j=L&&joint(L,x,y,q.z);
        if(j&&D.away(j,x,y)<0){
          if(j.cable||abs(D.along(j,x,y))>j.radius-.474)return false;
          if(!cache.ready(j.link))return false;
          at=j;next=cache.cells.get(j.link).L;
        }
        const z=base(next,x,y);
        if(z==null)return false;
        const foot=base(L,q.u,q.v)??q.z,span=hypot(x-q.u,y-q.v);
        const up=z-max(foot,q.z),down=foot-z;
        if(up>max(.293,span*upSlope)||down>max(.672,span*downSlope))return false;
        if(!slopeAllows(L,q,x,y,span,up,down,!L||next!==L))return false;
        const height=p.crouch?4.27:7.8;
        if(hits(next,x,y,max(z,p.air?q.z:z),height))return false;
        // 双脚离地时仍要有能站回去的位置，松开方向不能坠进低岩芯。越过有可落脚地面的台阶不受影响。
        if(p.air&&q.z>z+.001&&hits(next,x,y,z,height+q.z-z))return false;
        if(!L&&x>13.061&&x>q.u){
          // 两边都能站才过界。以当前子步落点接上泉床，不能借出洞穿石或横移到道中。
          const foot=H.sill?H.sill(x,y,z,height):{u:x,v:y,z,lv:0};
          if(!foot)return false;
          leave(foot);return true;
        }
        q.u=x;q.v=y;
        if(!p.air||z>q.z)q.z=z;
        // 两层共享石门的同一套世界坐标。先把整步走完，再计算步幅。
        // 在这里重设出发点，最后一个子步恰好过门时会把速度误记为零。
        if(at){L=next;setLevel(at.link,at.side>0,false,true);}
        return true;
      }
      // 撞到斜着的树根时，剩下的步长沿树根切线走。候选点仍检查屋顶、坡度、其他根及门洞。
      // 不把水平移动拆成固定的东西和南北两半，否则斜根的一侧会像直角墙一样把人夹住。
      function deflect(x,y){
        const vx=x-q.u,vy=y-q.v,h=p.crouch?4.27:7.8;
        const ground=base(L,x,y);
        if(ground==null)return false;
        const foot=p.air?max(q.z,ground):ground;
        // 面向绝壁横移时，用离肩最近的实面求滑动方向。沿墙的步长不能大于本次输入。
        const rim=rimContact(L,x,y,foot,h,true);
        if(rim?.depth){
          const {nx,ny,depth}=rim,d=depth+.0009;
          const dx=vx+nx*d,dy=vy+ny*d,step=vx*vx+vy*vy;
          if(dx*vx+dy*vy>step*.017&&dx*dx+dy*dy<=step*1.027&&go(q.u+dx,q.v+dy))return true;
        }
        // 旧记录可能停在两条近路之间的峭面。只保留按键沿等高线的分量，
        // 让人能顺坡横出或回退，不替正撞山壁的玩家选择方向。
        if(L&&!p.air){
          const span=hypot(vx,vy);
          if(span>1e-7&&!slopeAllows(L,q,x,y,span,ground-q.z,q.z-ground,false)){
            const e=.138*span,u=q.u+vx*.5,v=q.v+vy*.5;
            const gx=(base(L,u+e,v)??ground)-(base(L,u-e,v)??ground);
            const gy=(base(L,u,v+e)??ground)-(base(L,u,v-e)??ground);
            const n=hypot(gx,gy);
            if(n>2*upSlope*e){
              const side=(vy*gx-vx*gy)/n;
              if(abs(side)>span*.168&&go(q.u-gy*side/n,q.v+gx*side/n))return true;
            }
          }
        }
        const post=mast(L,x,y,foot,h,.363);
        const blocks=post?[post]:L?P.DEPTH_MAP.blockers(L,x,y):[];
        for(const a of blocks){
          if(!post&&(ground+.14>=a.z+a.h||foot+h<a.z-.12))continue;
          const r=.363+a.r;
          if((a.u-x)**2+(a.v-y)**2>=r*r)continue;
          const gap=xy(a,q);
          if(gap<.001)continue;
          const nx=(q.u-a.u)/gap,ny=(q.v-a.v)/gap;
          const side=vy*nx-vx*ny,into=vx*nx+vy*ny;
          if(into>=0)continue;
          if(abs(side)<.041*hypot(vx,vy)){
            // 正对圆柱不要再依次试 X、Y，否则会无故挑一侧把人推走。
            const t=min(1,max(0,gap-r-.0004)/(-into));
            if(t>1e-5)go(q.u+vx*t,q.v+vy*t);
            return true;
          }
          const nib=max(into,min(0,r+.0004-gap));
          if(go(q.u+nx*nib-ny*side,q.v+ny*nib+nx*side))return true;
        }
        return false;
      }
      // 即使贴水行进，单次爬升也不超过原有台阶高度。岸线两侧、直走和引路用同一细分。
      const byWater=coldPool(L)&&(L.onBank(q.u,q.v)||L.onBank(q.u+dx,q.v+dy));
      const n=max(1,Math.ceil(hypot(dx,dy)/(byWater?.041:.107)));
      for(let i=0;i<n;i++){
        const x=q.u+dx/n,y=q.v+dy/n;
        if(!go(x,y)&&!deflect(x,y)){
          if(abs(dx)>abs(dy)){if(!go(x,q.v)&&state())go(q.u,y);}
          else if(!go(q.u,y)&&state())go(x,q.v);
        }
        if(!state())break;
      }
    }
    function read(){
      const d=state();
      if(!d||d.index<0)return null;
      if(!d.eco||d.clock-d.tEco>.344){d.eco=P.DEPTH_ECO.read(d.index);d.tEco=d.clock;}
      return d.eco;
    }
    // 刚踏出石门或下车时，E 延续刚才的路。折返仍可直接走回去、转身按 E 或按 U 上行。
    // 不按时长解锁，否则停下看风景后同一个按钮就会把人送回上一层。
    function threshold(pick,up,force){
      const d=state(),a=d.arrival;
      if(force||!a||d.request||up===a.returning)return pick;
      if(abs(wrap(f().yaw-a.yaw))>2.116)return pick;
      return {type:'onward',ascending:a.returning,
        label:a.returning?(d.index<0?'沿路出谷  ·  回身可折返':'沿来路上行  ·  回身可折返'):'去下一盏灯  ·  U 返回'};
    }
    function nearby(force=false){
      const d=state(),q=pos(),L=land();
      if(!d||d.pending)return null;
      if(d.run)return {label:d.run.pause?'继续行进':'调转方向',type:'run'};
      const toward=aimFor(d);
      for(const [k,r] of runs.entries()){
        if(r.a!==d.index&&r.b!==d.index)continue;
        const up=d.index===r.b,at=tip(up?r.to:r.from);
        if(d.request&&(up?-1:1)!==toward)continue;
        if(near(q,at,r.deep?3.921:3.457)){
          const target=up?r.a:r.b;
          return threshold({label:cache.failed(target)?'重试对岸':(up?'乘'+r.name+'返回':'乘'+r.name+'下行'),type:'ride',k,up,at,target},up,force);
        }
      }
      if(!L)return null;
      for(const j of L.doors){
        if(j.cable||abs(j.z-q.z)>4.241||d.request&&j.side!==-toward)continue;
        if(D.away(j,q.u,q.v)<3.197&&abs(D.along(j,q.u,q.v))<j.radius-.536){
          return threshold({label:cache.failed(j.link)?'重试山道':j.side===1?'穿过石门往上走':'沿石门往下走',type:'door',j},j.side===1,force);
        }
      }
      let choice=null,dist=1e6;
      for(const pin of L.pins){
        if(d.request&&(d.request.index!==d.index||d.request.pin!==pin.i))continue;
        if(!near(q,pin,d.request?1.62:pin.kind==='view'?2.86:3.222))continue;
        const r=xy(q,pin);
        if(r>=dist)continue;
        if(pin.kind==='work'){
          const action=read()?.actions?.[pin.at];
          if(action){choice={label:action.label,type:'work',action,pin};dist=r;}
        }else if(pin.kind==='end'){
          choice={label:'俯听泉底的回声',type:'end',pin};dist=r;
        }else{
          const pick=P.DEPTH_CRAFT?.get(L,pin,q,f().yaw);
          if(pick){
            const label=pick.label;
            choice={label,type:'craft',pin,pick,action:{label,can:true,verb:pick.verb}};dist=r;
          }
        }
      }
      // 路标、门和手艺优先。按 E 寻灯时绝不把玩家带到动物旁。
      if(choice||d.request||d.go||d.work||f().air)return choice;
      const wild=P.DEPTH_WILDLIFE?.nearby?.(L,f());
      if(wild)return wild;
      // 载入的第一帧还没有头部坐标，等真身完成再补一次拾取，避免先画“去下一盏灯”。
      d.needSight=!f()._hero?.eyeWorld&&!(f()._cam?.third===0);
      if(d.needSight)return null;
      for(const pin of L.pins){
        const pts=workApproach(L,f(),pin);
        if(pts?.length)return {type:'approach',pin,pts,label:'走近'+pin.name};
      }
      return null;
    }
    function outward(L,returning=false){
      const pts=L.main;
      const [a,b]=returning?[pts.at(-1),pts.at(-2)]:[pts[0],pts[1]];
      return atan2(b[1]-a[1],b[0]-a[0]);
    }
    function berth(d,choice){
      const r=runs[choice.k],p=f();
      const s=choice.up?-1:1;
      d.run={k:choice.k,f:choice.up?1:0,fromTop:!choice.up,sign:s,pause:false};
      p.keys.clear();p.orbit=null;
      clearMotion(p);p.stride&&(p.stride.lock=true);
      Object.assign(p.q,D.cab(d.run.k,d.run.f));d.go=null;
      note(r.name+'   E 折返  ·  空格 停靠或继续',2960);persist();
    }
    function ride(dt){
      const p=f(),d=p.depth,a=d.run,r=runs[a.k];
      if(!a||a.pause||!cache.ready(r.a)||!cache.ready(r.b))return;
      const f0=a.f;
      const slow=.276+.724*ease(0,.134,min(a.f,1-a.f));
      a.f=clamp(a.f+dt*a.sign*slow/r.duration);
      const c=D.cab(a.k,a.f);
      Object.assign(p.q,c);
      p.p.anim='idle';
      if(a.f>0&&a.f<1){
        if(f0===a.f)a.pause=true;
        return;
      }
      const up=a.f===0,index=up?r.a:r.b;
      d.run=null;d.rideEnd=d.clock;
      clearMotion(p);setLevel(index,up);
      const z=base(land(),p.q.u,p.q.v);
      if(z!=null)p.q.z=z;
      d.safe=uvt(p.q);
      const book=remember();book.trips||=[];
      if(!book.trips.includes(r.name))book.trips.push(r.name);
      p.keys.clear();
      if(!S().reduceMotion){
        const facing=index<0?.436:outward(land(),up);
        if(abs(wrap(facing-p.yaw))>1.572)note((up?'上行抵达':'抵达')+' · '+(defs[index]?.name||'西壁隘口')+'，身后有路',2930);
      }
      persist();
    }
    function abandon(show=true){
      const d=state();
      if(!d||!d.go&&!d.work&&!(show&&d.request))return false;
      if(show)d.request=null;
      d.go=null;d.work=null;f()._hero=null;f()._cam=null;
      if(f().stride)P.GROUND_STEP.skip(f().stride,f());
      if(show)d.until=0;
      return true;
    }
    function restoreStep(){
      const p=f(),q=p.q,d=p.depth,L=land();
      if(!d||d.pending)return;
      if(d.run){
        const r=d.run;
        r.sign=r.f<.5?-1:1;r.pause=false;note('已沿原路向较近的停靠点行进');return;
      }
      abandon(false);
      const points=[d.checkpoint,d.safe];
      if(L)points.push(...L.main.map(tip).sort((a,b)=>xy(a,q)-xy(b,q)));
      else points.push(...D.throat.map(tip));
      const a=points.find(a=>a&&base(L,a.u,a.v)!=null&&!hits(L,a.u,a.v,base(L,a.u,a.v)));
      if(!a)return;
      Object.assign(q,uvt(a));q.z=base(L,a.u,a.v);d.safe=uvt(q);
      clearMotion(p);p.swim=waterDepth(L,q.u,q.v,q.z)>=floatDepth;
      p.keys.clear();p.camZ=q.z;
      note('已退到最近可站稳的地方');H.sync();persist();
    }
    function launchWork(choice){
      const d=state(),L=land(),p=f(),pin=choice.pin;
      if(d.run||!L||d.work)return;
      if(!choice.action?.can){note(choice.action?.why||'等水流平稳再来');return;}
      d.work={u:pin.u,v:pin.v,z:pin.z,at:pin.at,pin,t:0,action:choice.action,
        verb:choice.action.verb,time:choice.pick?1.85:2.368,choice:choice.pick,
        yaw:choice.pick?.site.yaw??dir(p.q,pin),start:p.yaw,pitch:p.pitch};
      if(p.stride)P.GROUND_STEP.skip(p.stride,p);
      p.keys.clear();p.orbit=null;p._hero=null;
      d.until=0;
      tend(0);
    }
    function tend(dt){
      const d=state(),w=d.work,L=land(),p=f();
      w.t=min(1,w.t+dt/w.time);
      const a=ease(.026,.231,w.t)*ease(.991,.814,w.t);
      const z=L.water(w.u,w.v)??w.z;
      w.tip=w.choice?P.DEPTH_CRAFT.aim(L,w.pin,w.t,w.choice):w.verb==='listen'?[p.q.u+.683*cos(w.yaw),p.q.v+.683*sin(w.yaw),z+.142]:
        mod(L)?.aim?.(L,w.pin,w.t,read(),stamp()*.001)||[w.u-.921,w.v-.174,z+1.636+.358*sin(w.t*PI*4)];
      w.hand=null;
      p.yaw=w.start+wrap(w.yaw-w.start)*ease(0,.241,w.t);
      p.pitch=mix(w.pitch,-.617,a);p.p.anim='idle';
      if(w.t<1)return;
      d.work=null;
      if(w.verb==='listen'){
        remember().spring=true;
        d.ring=d.clock;note('回声之眼 · 冷泉在掌心一下一下地跳',3920);mark();persist();return;
      }
      if(w.choice){
        const craft=P.DEPTH_CRAFT.use(L,w.pin,note,p.q,p.yaw,w.choice);
        if(craft?.ok&&craft.changed){
          const book=remember();book.work||={};book.work[w.pin.id]=(book.work[w.pin.id]||0)+1;
          d.eco=null;mark();persist();
        }
        return;
      }
      const result=P.DEPTH_ECO.act(L.id,w.verb);
      if(result.ok){
        const book=remember();book.work||={};book.work[w.pin.id]=(book.work[w.pin.id]||0)+1;
        const clue=P.DEPTH_CRAFT?.harvest(L,w.pin);
        if(clue)result.line+='  ·  '+clue;
      }
      d.eco=null;note(result.line,4100);mark();persist();
    }
    // 侧面按 E 时，沿同一座井的外圈绕行，择可通过的近侧。每一段仍由正常行走判据验证。
    function enterWell(q,c,L){
      let best,score=Infinity;
      const angle=dir(c,q);
      for(const t of [0,PI])for(const radius of [2.698,3.191,3.528]){
        const turn=wrap(t-angle),steps=Math.ceil(abs(turn)/.251),arc=[];
        for(let i=0;i<=steps;i++){
          const a=angle+turn*i/max(steps,1);
          arc.push({u:c.u+radius*cos(a),v:c.v+radius*sin(a)});
        }
        arc.push(c);
        // 先试斜入。第一段若正对导轨，沿同侧绕到下一个可见的落脚点。
        let prev=q,span=0;
        const pts=[];
        for(let i=0;i<arc.length;){
          let j=arc.length-1;
          while(j>=i&&!canGo(prev,arc[j],L))j--;
          if(j<i)break;
          const p=arc[j];span+=xy(prev,p);
          pts.push(p);prev=p;i=j+1;
        }
        if(prev===c&&span<score){score=span;best=pts;}
      }
      return best;
    }
    function approach(choice){
      const d=state(),p=f(),L=land(),q=p.q;
      if(choice.type==='approach'){
        const pts=choice.pts;
        p.keys.clear();p.orbit=null;d.stuck=0;
        d.go={pts,i:0,align:true,yaw:dir(pts.at(-1),choice.pin),pin:choice.pin,closer:true};
        return;
      }
      const run=()=>choice.action?launchWork(choice):berth(d,choice);
      let pts;
      if(choice.type==='craft'){
        const site=choice.pick.site,end={u:site.x,v:site.y};
        if(canGo(q,end,L))pts=[end];
        else{
          const base=choice.pin;
          if(canGo(q,base,L)&&canGo(base,end,L))pts=[base,end];
          else for(const side of [1,-1]){
            const bent={u:site.u-2.85*side*site.b,v:site.v+2.85*side*site.a};
            const foot={u:site.x-2.85*side*site.b,v:site.y+2.85*side*site.a};
            if(!canGo(q,bent,L)||!canGo(bent,foot,L)||!canGo(foot,end,L))continue;
            pts=[bent,foot,end];break;
          }
        }
      }else if(choice.type==='work'){
        if(!choice.action.can){note(choice.action.why);return;}
        pts=workPath(L,q,choice.pin);
      }else{
        if(cache.failed(choice.target)){note('暂时过不去，按 E 重试或原路折返');return;}
        if(!cache.ready(choice.target)){note('绳轮还在回转，稍等片刻',1500);return;}
        if(canGo(q,choice.at,L))pts=[choice.at];
        else if(runs[choice.k]?.deep)pts=enterWell(q,choice.at,L);
      }
      if(!pts){note('这边隔着石头，绕到开口试试');return;}
      p.keys.clear();p.orbit=null;
      const align=choice.type==='work'||choice.type==='craft';
      const yaw=align?choice.pick?.site.yaw??dir(pts.at(-1),choice.pin):null;
      if(xy(q,pts.at(-1))<(align?.00001:.096)&&(!align||abs(wrap(p.yaw-yaw))<.002))run();
      else d.go={pts,i:0,run,align,yaw};
    }
    function destination(info){
      const c=P.FIELDWORK?.chambers?.[info?.craft];
      if(!c||info.pin!==c.i||info.id!==c.id)return;
      return {id:c.id,pin:c.i,craft:info.craft,label:c.label,index:defs.findIndex(a=>a.id===c.id)};
    }
    function direct(info){
      const p=f(),d=state(),target=destination(info);
      if(!p||!target||d?.work||d?.run)return false;
      if(!d){p.passGuide=target;return true;}
      if(d.go)abandon(false);
      d.request=target;
      note(target.label,3100);guide(false);
      return true;
    }
    function aimFor(d){
      const other=d?.request;
      if(!other||d.index===other.index)return 0;
      return order.indexOf(other.index)<order.indexOf(d.index)?-1:1;
    }
    function guide(ascending=false){
      const p=f(),d=p.depth,L=land(),q=p.q;
      if(!d||d.pending||d.work||d.run)return;
      p.keys.clear();p.orbit=null;d.stuck=0;
      if(ascending)d.request=null;
      else ascending=aimFor(d)<0;
      if(!L){
        const at=A.neckPoint(q.u,q.v).run;
        const pts=ascending?[...D.throat.slice(0,Math.ceil(at))].reverse().map(tip):D.throat.slice(floor(at)+1).map(tip);
        if(ascending)pts.push({u:start.u+.021,v:start.v});
        if(pts.length)d.go={pts,i:0};return;
      }
      const stop=ascending?L.start:L.end;
      const local=d.request&&d.index===d.request.index?L.pins[d.request.pin]:null;
      const goal=local||L.pins.find(s=>xy(s,stop)<.244);
      const end=local||stop;
      let path=goal&&chart.seen(L,goal)&&chart.path(L,q,goal);
      if(!path?.length)path=lamp(L,q,end);
      if(!path?.length){
        if(xy(q,end)<=3.18){note(local?'转向手艺台，按 E 动手':ascending?'到达来路':'已到下一处路口');return;}
        note(ascending?'循着已走过的脚印找到主路':L.word);return;
      }
      d.go={pts:path,i:0,pin:goal};
      if(local&&xy(path.at(-1),local)<.88){
        const pick=P.DEPTH_CRAFT?.get(L,local);
        if(pick)d.go.run=()=>{
          const a=pick.site;
          p.yaw=atan2(a.v-q.v,a.u-q.u);
          p._hero=p._cam=null;d.request=null;note(pick.label,2400);
        };
      }
    }
    function use(force=false){
      const d=state();
      if(!d||d.pending||d.work||f().air)return;
      if(d.run){
        if(d.run.pause)d.run.pause=false;
        else {d.run.sign*=-1;note(d.run.sign<0?'正沿原路上行':'继续向深处行进',1620);}
        persist();return;
      }
      if(d.go){abandon();return;}
      const pick=nearby(force);
      if(!pick||pick.type==='onward'){guide(!!pick?.ascending);return;}
      if(pick.type==='craft'&&d.request?.craft===pick.pick.id)d.request=null;
      if(pick.type==='glimpse')return P.DEPTH_WILDLIFE.observe(land(),f(),pick,note);
      if(pick.type==='door'||pick.type==='ride'){
        const target=pick.type==='door'?pick.j.link:pick.target;
        if(cache.failed(target)){
          cache.retry(target);
          if(cache.failed(target)){note('暂时过不去，按 E 重试或原路折返');return;}
        }
      }
      if(pick.type==='approach'||pick.type==='ride'||pick.type==='work'||pick.type==='craft')return approach(pick);
      if(pick.type==='door'){
        const {x,y,X,Y,side}=pick.j;
        d.go={pts:[{u:x-side*X*.962,v:y-side*Y*.962}],i:0,gate:pick.j};f().keys.clear();
        return;
      }
      if(pick.type==='end'){
        launchWork({pin:pick.pin,action:{verb:'listen',can:true,label:'俯听泉底的回声'}});
      }
    }
    function pauseRide(){
      const d=state();if(!d?.run)return false;
      d.run.pause=!d.run.pause;d.until=0;persist();return true;
    }
    function jump(){
      const p=f(),d=p.depth;if(!d||d.pending||d.work||p.air||pauseRide())return;
      if(p.swim){note('朝看得见的浅岸游，脚下踩到石面就能上岸');return;}
      abandon();p.vz=17.51;p.air=true;
    }
    // 鞋底离地前，阻力随水深增长。接近漂浮时按水深接到同一套划水速度。
    // 地面步态在水里每帧清空，切勿再用 direct / guided 从零起步。
    function waterStride(v,height,mult,fast){
      if(height<=.156)return v;
      const swim=P.GROUND_STEP.swimPace(mult,fast);
      if(height>=floatDepth)return swim;
      const drag=1-.527*ease(.156,3.219,height);
      return mix(v*drag,swim,ease(2.034,floatDepth,height));
    }
    function follow(dt,d,q,p,height){
      const a=d.go,pts=a.pts;
      // 从门边的旧落点读档后立刻按 E，也只走到真正能踩的那一面。离开、转向操作照常取消。
      if(a.gate&&!cache.ready(a.gate.link)&&D.away(a.gate,q.u,q.v)<.427){
        d.stuck=0;
        P.GROUND_STEP.skip(p.stride,p);
        if(cache.failed(a.gate.link)){abandon(false);note('山道暂时过不去，按 E 重试或原路折返');}
        return;
      }
      while(a.i<pts.length&&xy(q,pts[a.i])<(a.align&&a.i===pts.length-1?.00001:.047))a.i++;
      if(a.i===pts.length){
        // 最后半步先收住脚，转过肩再拿工具。背向操作点时不能把一根长柄横扫过身体。
        if(a.align&&Number.isFinite(a.yaw)){
          const angle=wrap(a.yaw-p.yaw);
          if(abs(angle)>.0001){
            a.face||={at:p.yaw,angle,t:0,dur:min(.532,.084+abs(angle)*.14)};
            const face=a.face;
            face.t=min(face.t+dt,face.dur);
            p.yaw=face.at+face.angle*ease(0,face.dur,face.t);
            if(face.t<face.dur)return;
          }
          p.yaw=a.yaw;
        }
        d.go=null;
        // 普通引路到站后依旧要把最后半步踩完。只在交给器具、站台或过门动作时换姿。
        if(a.run){P.GROUND_STEP.skip(p.stride,p);a.run();}
        else p.stride.vx=p.stride.vy=p.stride.ramp=0;
        return;
      }
      const next=pts[a.i],angle=dir(q,next),left=xy(q,next),g=p.stride;
      const mult=H.speed(),fast=p.keys.has('run');
      const landSpeed=p.swim?0:P.GROUND_STEP.guided(g,dt,left,mult,false,a.i===pts.length-1);
      const v=waterStride(landSpeed,height,mult,fast);
      if(p.swim)g.routed=true;
      if(height>.078)g.intent=0;
      const settling=a.align&&a.i===pts.length-1&&left<.143;
      const diff=wrap(angle-p.yaw),dist=min((settling?max(.63,v):v)*dt,left);
      if(!settling)p.yaw+=clamp(diff,-dt*5.13,dt*5.13);
      move(cos(angle)*dist,sin(angle)*dist,dt);
      if(!state()||d.go!==a)return;
      const progress=left-xy(q,next);
      d.stuck=progress<.119*dist||dist<.000001?d.stuck+dt:0;
      if(d.stuck>.718){
        d.stuck=0;abandon(false);note('路面有些窄，绕过前面的石头再走');
      }
    }
    function ground(dt,d,p,q){
      const L=land(),g=p.stride,keys=p.keys;
      const mv=+keys.has('f')-+keys.has('b'),st=+keys.has('r')-+keys.has('l'),turn=+keys.has('tr')-+keys.has('tl');
      if((mv||st||turn)&&p.orbit)H.dropOrbit();
      // 转向也明确接管行走。否则引路会在同一帧将玩家扳回路向。
      if(d.go&&(mv||st||turn))abandon();
      if(turn)p.yaw+=2.4*dt*turn;
      if(!turn&&!d.go)H.edges?.(dt);
      const height=waterDepth(L,q.u,q.v,q.z);
      const low=!!p.crouchT||keys.has('crouch');
      p.crouch=!p.swim&&(low||p.crouch&&hits(L,q.u,q.v,q.z)&&!hits(L,q.u,q.v,q.z,4.27));
      if(d.go)follow(dt,d,q,p,height);
      else{
        const mult=H.speed(),fast=keys.has('run');
        let landSpeed=0;
        if(!p.swim){
          landSpeed=P.GROUND_STEP.pace(g,mv,st,fast,p.crouch,height>.078,1,mult);
          if(height>.078&&height<1.12){
            const walk=P.GROUND_STEP.pace(g,mv,st,fast,p.crouch,false,1,mult);
            landSpeed=mix(walk,landSpeed,ease(.078,1.12,height));
            if(height>=.368)g.intent=0;
          }
        }
        const cruise=waterStride(landSpeed,height,mult,fast);
        const x=cos(p.yaw),y=sin(p.yaw),n=hypot(mv,st)||1;
        const du=(x*mv-y*st)/n,dv=(y*mv+x*st)/n;
        g.manual=!!(mv||st);
        if(p.swim){
          if(g.manual)move(du*cruise*dt,dv*cruise*dt,dt);
        }else{
          const v=P.GROUND_STEP.direct(g,dt,du,dv,g.manual?cruise:0,p.air,true);
          if(v)move(v[0],v[1],dt);
        }
      }
      if(!state()||d.pending||d.work||d.run)return;
      const area=land(),z=base(area,q.u,q.v);
      if(z==null){restoreStep();return;}
      const roof=area?area.roof(q.u,q.v):A.neckPoint(q.u,q.v).roof;
      if(p.air){
        const cap=roof-(p.crouch?4.46:8.006);
        const rise=p.vz*dt-22.4*dt*dt,clear=p.crouch?4.27:7.8;
        // 岩洞和石桥上方的局部顶面未必就是山体最高的顶。向上才查增高后的整段，碰到低檐时允许保留原有跳幅。
        if(rise>0&&hits(area,q.u,q.v,q.z,clear+rise)){
          let lo=0,hi=rise;
          for(let i=0;i<8;i++){
            const h=.5*(lo+hi);
            if(hits(area,q.u,q.v,q.z,clear+h))hi=h;else lo=h;
          }
          q.z+=lo;p.vz=0;
        }else{q.z+=rise;p.vz-=44.8*dt;}
        if(q.z>cap){q.z=cap;p.vz=min(0,p.vz);}
        if(q.z<=z){p.vz=0;p.air=false;g.impact=.576;}
      }
      const swim=waterDepth(area,q.u,q.v,z)>=floatDepth;
      if(!p.air){
        if(p.swim&&!swim&&!g.lock){
          // 只把碰撞后真正走出的分量交还双脚。遇到浅岸不会突然停下再起步，贴墙也不攒冲量。
          g.wet=false;g.intent=0;
          g.vx=g.ax=(q.u-g.x)/dt;g.vy=g.ay=(q.v-g.y)/dt;
          if(g.routed)g.ramp=hypot(g.vx,g.vy);
        }
        p.swim=swim;p.under=false;q.z=z;
        if(!p.swim&&!hits(area,q.u,q.v,z)){
          d.safe=uvt(q);
          if(!d.checkpoint||xy(q,d.checkpoint)>5.266&&!hits(area,q.u,q.v,z,8.23,1.035))d.checkpoint=uvt(q);
        }
      }
      const speed=hypot(q.u-g.x,q.v-g.y)/max(.001,dt);
      p.p.anim=p.air?(p.vz>0?'jump':'fall'):p.swim?'walk':speed<.174?'idle':keys.has('run')?'run':'walk';
      p.planted=!p.air&&!p.swim&&speed<.166;
      p.spd=mix(p.spd||0,speed,min(1,dt*10));
      if(area){
        const memory=remember();
        if(chart.observe(area,q)){
          for(const pin of area.pins)if(!memory.seen[pin.id]&&chart.seen(area,pin)){
            memory.seen[pin.id]=true;mark();
            if(stamp()>d.until&&pin.kind==='view')note('记入行迹   '+pin.name,1850);
          }
        }
      }
    }
    function step(dt,blocked,freezing){
      const p=f(),d=p.depth,q=p.q,g=p.stride;
      prepare();
      if(!state()||dt<=0||d.pending||blocked){P.GROUND_STEP.skip(g,p);return;}
      d.clock+=dt;
      const boarded=d.run,from=boarded?.f;
      if(d.run)ride(dt);
      else if(d.work)tend(dt);
      else if(!freezing)ground(dt,d,p,q);
      if(!state())return;
      if(d.run&&d.run===boarded&&!runs[d.run.k].deep&&!d.pending){
        // 踩上跳板时累计相对船面的路程。平台开始平移后只收步，不把沿索位移当成奔跑。
        const {k,f}=d.run,r=runs[k];
        const step=r.len*((f-from)-(A.vessel(k,f)-A.vessel(k,from)));
        g.routed=true;g.x=q.u-r.tx*step;g.y=q.v-r.ty*step;g.z=g.base=q.z;
        p.p.anim='idle';p.planted=abs(step)<.001;
        P.GROUND_STEP.finish(p,g,null);
      }else if(d.run||d.work||freezing||d.pending)P.GROUND_STEP.skip(g,p);
      else P.GROUND_STEP.finish(p,g,null);
      p.camZ=g.base??q.z;
      if(d.arrival&&!near(q,d.arrival,4.2))d.arrival=null;
      d.near=nearby();
      H.sync();
      if(stamp()-d.savedAt>1789)persist();
    }
    function onHome(){
      const d=state();
      return !d||d.index<0&&!d.run&&A.neckPoint(pos().u,pos().v).run<5.478;
    }
    // 只记上次取景的数字，不拉住卸载的地形或角色。运动时为横穿树干提前收臂，
    // 放开按键后逐渐缩小预留区，静止环顾时不因远在侧面的树抢走视线。
    let lateral=null;
    function camera(head,yaw,look,distance,rise,fov){
      const p=f(),q=p.q,d=p.depth;
      const first={eye:head,yaw,pitch:look,fov,third:0};
      if(distance<.306||d.pending){lateral=null;return first;}
      const L=land(),ride=d.run&&runs[d.run.k];
      const pitch=mix(clamp(look*.836-.219,-1.35,1.008),-1.046,rise);
      const aim=q.z+clamp((head[2]-q.z)*.814,2.533,5.513);
      const limit=ride?min(ride.deep?2.593:6.35,distance):distance;
      const focus=L&&!ride&&rise<.682&&P.DEPTH_WILDLIFE?.sight?.(L,p,yaw,look);
      // 肩后向旁边留一扇小窗。镜头的位移沿人物到眼位的同一条线探碰，
      // 正面准星仍取双眼原始方向，不把宠物拧向游走的小动物。
      const shoulder=focus&&focus.weight*ease(.682,.126,rise)*ease(1.72,3.367,limit)*
        clamp(.248+1.062/focus.gap,.262,.523);
      const hub=ride?null:d.index<0?neck:L?.index===2?L.end:L?.index===4||L?.index===6?L.start:null;
      const dock=hub&&abs(q.u-hub.u)<limit+4&&abs(q.v-hub.v)<limit+4&&abs(q.z-hub.z)<9?hub:null;
      let adjoining;
      function obstructed(u,v,z){
        let region=L;
        const b=L&&joint(L,u,v,z);
        if(b&&D.away(b,u,v)<0){
          if(b.cable||!cache.ready(b.link))return true;
          adjoining=region=cache.cells.get(b.link).L;
        }
        if((region?.index===4||region?.index===0)&&P.DEPTH_BOUGHS?.inCrown(region,u,v,z))return true;
        if(dock&&z>dock.z+7.726&&hypot(u-dock.u,v-dock.v)<2.223)return true;
        const baseZ=base(region,u,v);
        return baseZ==null||baseZ>z-.724||hits(region,u,v,z-.397,1.023,.281);
      }
      // 树干和窄立柱从侧面进入跟随臂时，等射线正中才抬头会在一帧跳到树冠。
      // 以树干在视线前后的实距预留一小段圆弧。视线方向不横摆，退距和仰角一起收放。
      function post(alpha,side){
        if(!L||ride||dock||limit<2.307||rise>.75||!L.solids?.length){lateral=null;return;}
        const a=cos(yaw-side),b=sin(yaw-side);
        const now=p.last||0,old=lateral,dt=old?(now-old.t)*.001:0;
        const moved=old&&old.i===d.index&&dt>=0&&dt<.25&&xy(q,old)<3.82;
        let ahead=moved?old.ahead:0;
        if(moved&&dt>.0001){
          const swept=abs(a*(q.v-old.v)-b*(q.u-old.u));
          ahead=max(min(4.073,swept*.642/dt),ahead*Math.exp(-dt*2.07));
        }
        lateral={t:now,u:q.u,v:q.v,i:d.index,ahead};
        const pad=.759+ahead;
        let arm=limit,tilt=alpha;
        for(let ix=-7;ix<=7;ix+=7)for(let iy=-7;iy<=7;iy+=7){
          for(const stem of P.DEPTH_MAP.blockers(L,q.u+ix,q.v+iy)){
            if(stem.r>1.628||stem.z>aim+2.19||stem.z+stem.h<aim-.33)continue;
            const u=q.u-stem.u,v=q.v-stem.v,along=u*a+v*b;
            const edge=along-stem.r-.361,sideGap=abs(v*a-u*b)-stem.r-.298;
            if(along<-.281||edge>min(6.346,limit)||sideGap>pad)continue;
            const near=max(.329,edge),small=min(limit,hypot(near,1.776*ease(4.17,1.316,near)));
            const fromAbove=-Math.acos(min(1,near/small));
            const fade=ease(-.269,.412,along)*ease(6.346,4.758,edge)*ease(.75,.217,rise);
            const k=ease(pad,0,sideGap)*fade;
            arm=min(arm,limit*Math.pow(small/limit,k));
            tilt=min(tilt,mix(alpha,max(-1.356,fromAbove),k));
          }
        }
        if(arm<limit)return {arm,tilt};
      }
      function orbit(alpha,side=0,arm=limit){
        // 离站后载具仍停在身后。吊钟的穹顶和篾篮上圈高于人物正常碰撞面，
        // 俯瞰时先让镜头从圈下探出，再随井口远去恢复原俯角。
        if(dock&&alpha<0){
          const u=q.u-dock.u,v=q.v-dock.v,a=cos(yaw-side),b=sin(yaw-side);
          const along=u*a+v*b,across=abs(u*b-v*a);
          const blocked=ease(3.937,2.246,across)*ease(-4.087,-2.228,along);
          const near=blocked*ease(6.734,3.461,along);
          const headroom=dock.z+7.627-aim;
          const floor=-Math.asin(clamp(headroom/(2.627*K),.015,.998));
          alpha=mix(alpha,max(alpha,floor),near);
          const inside=headroom/(-sin(alpha)*K),outside=(along-2.283)/cos(alpha);
          arm=mix(limit,min(limit,max(1.963,inside,outside)),blocked);
        }
        const x=-cos(yaw-side)*cos(alpha),y=-sin(yaw-side)*cos(alpha),h=-sin(alpha)*K;
        let dist=0;
        for(let k=.123;k<arm+.123;k+=.123){
          const a=min(k,arm),u=q.u+x*a,v=q.v+y*a,z=aim+h*a;
          if(ride){
            if(z<q.z+1.37||z>q.z+10.158)break;
            if(ride.deep){
              const span=hypot(u-q.u,v-q.v),tip=z-ride.from[2];
              // 穿过井圈时镜头提前随眼位收回，离开下缘再展开。环看不钻入导轨与承重立绳。
              if(span>2.766||abs(v-q.v)>2.119||z-q.z>8.927-.453*span)break;
              if(span>1.764+.951*ease(2.775,6.49,abs(tip+1.73)))break;
              const post=hypot(abs(u-q.u)-cos(D.hoop.open)*1.861,abs(v-q.v)-sin(D.hoop.open)*1.861);
              if(post<.335||z-q.z<3.217&&span>1.454)break;
            }
            if(!ride.deep&&!A.viewSafe(d.run.k,d.run.f,q.z,u-q.u,v-q.v,z-q.z))break;
          }else if(obstructed(u,v,z))break;
          dist=a;
        }
        if(!ride){
          dist=wallLimit(L,q,aim,x,y,h,dist);
          if(adjoining)dist=wallLimit(adjoining,q,aim,x,y,h,dist);
        }
        const lean=side?.716*atan2(sin(side)*cos(alpha)*dist,focus.gap+cos(side)*cos(alpha)*dist):0;
        return {eye:[q.u+x*dist,q.v+y*dist,aim+h*dist],yaw:yaw-lean,pitch:alpha,fov,third:dist};
      }
      const branch=post(pitch,shoulder||0);
      let shot=orbit(branch?.tilt??pitch,shoulder||0,branch?.arm??limit);
      if(shoulder&&shot.third<min(4.15,limit*.82)){
        // 一侧靠墙先收肩，回到原位。经过拐角不在两侧之间反复跳动。
        const plain=orbit(pitch);
        if(plain.third>shot.third+.137){
          const slide=ease(1.664,min(4.15,limit*.82),shot.third);
          const inset=slide>0&&orbit(pitch,shoulder*slide);
          shot=inset&&inset.third>shot.third?inset:plain;
        }
      }
      // 靠墙先把机位向上让，再收跟随臂；过转角不能从墙背偷看到别的石室。
      // 已为树干转好一段近弧时，不因退距恰好跨过默认探查长度就再弹到远处。
      // 低于角色最小让距依旧必须逐角实测，不能直接放行。
      if(shot.third<(branch?1.438:1.892)&&distance>=2.307){
        for(let a=shot.pitch-.191;a>-1.53;a-=.191){
          const test=orbit(a,0,branch?.arm??limit);
          if(test.third>shot.third)shot=test;
          if(shot.third>2.134)break;
        }
      }
      return shot.third<1.438?first:shot;
    }
    function homeLink(){
      const p=f();
      if(!p||!H.home()||p.q.z> -11.6||p.q.u>29.7||abs(p.q.v-24)>22.32)return;
      return cache.link(0);
    }
    function scenes(now,lo,cm){
      const p=f(),q=p.q,d=p.depth,L=land(),t=now*.001;
      const eco=read()||{};
      const {batch,dm,seam}=landscape(cache,d,L,q,cm,t,eco,pool||={});
      if(dm.p.length){stream=G.upload(dm,stream,true);stream.noShadow=true;batch.push(stream);}
      P.DEPTH_LIGHT.apply(lo,L,q,eco,seam);
      return batch;
    }
    function where(){
      const d=state();
      if(!d)return '';
      if(d.run)return runs[d.run.k].name;
      const def=defs[d.index];
      return def?(def.tier===3.5?'':levels[def.tier]+'层 · ')+def.name:'雾岬 · 西壁隘口';
    }
    // 停下和开始同用 E，松键、切站、到达终点可能恰好夹在绘制与点击之间。
    function command(d){
      if(d.go)return 'stop';
      if(d.run)return 'ride:'+d.run.k+':'+Number(d.run.pause);
      const near=d.near;
      return near?near.type+':'+(near.pin?.i??near.id??'')+':'+near.label:d.request?'route:'+d.request.label:'road';
    }
    function paint(ctx,x,y,w,h,open,menu){
      const d=state(),q=pos(),p=f(),L=land();
      if(!d)return;
      d.actions=null;d.mapOpen=null;
      if(menu)return;
      const ride=d.run,show=L&&!ride&&!d.pending;
      const panel=show&&chart.paint(ctx,x,y,w,h,{L,q,yaw:p.yaw,open,hideMini:S().fpMap===false,route:d.go,mouse:p.mx!=null?{x:p.mx,y:p.my}:null});
      if(show)d.mapOpen=!!open;
      if(open||d.work||w<117||h<69)return;
      // 只在落地后首次拿到双眼时补算，当帧已有的门、器具和动物保持优先。
      if(show&&d.needSight&&!d.near&&!d.request&&!d.go&&!p.air&&(p._hero?.eyeWorld||p._cam?.third===0)){
        d.needSight=false;d.near=nearby();
      }
      // 每个动词单独落墨和命中，翻地图、折返时不能顺手碰了前一件工具。
      const cur=d.near,msg=stamp()<d.until&&d.message,short=h<222||w<341;
      const note=msg&&!ride?msg:null;
      let line=note||'',list=d.actions=[];
      d.intent=command(d);
      const key=(kind,key,label,brief=label)=>list.push({kind,key,label,brief});
      if(d.pending)line=note||'循灯火，辨水声…';
      else if(d.go){
        key('use','E','停下');
        const pin=d.go.pin;
        if(!line)line=d.go.gate?'穿过石门':d.go.closer?'走近'+pin.name:d.go.run?'走近些':pin&&L&&chart.seen(L,pin)?'前往'+pin.name:'循灯而行';
      }else if(ride){
        if(!ride.pause)key('use','E','折返');
        key('pause','空格',ride.pause?'继续行进':'悬停');
      }else if(!p.air){
        if(cur){
          if(cur.type==='onward'){
            if(cur.ascending){
              key('use','E',d.index<0?'沿路出谷':'沿来路上行');
              if(!line)line='回身可折返';
            }else{
              key('use','E','去下一盏灯');key('up','U','返回');
            }
          }else key('use','E',cur.label);
        }else if(!p.swim){
          if(d.request){
            key('use','E','往'+d.request.label.split(' · ').at(-1)+'走','继续带路');key('cancel','Esc','结束指路','结束');
          }else if(stamp()<d.until||S().fpKeysHide===false||!L){
            key('use','E',L?'找下一盏灯':'沿隘口前行');
            if(show&&!panel?.box)key('map','M','行迹图','地图');
          }
        }
      }
      // 操作和场景共用一行视野，只有主要动作有朱色键面。提示分开测量，不把中文字形压窄。
      if(!line&&!panel?.box&&(!short||!list.length||ride)){
        line=where()+'  ·  崖下 '+Math.round(-q.z*drop*10)/10+' 米';
      }
      if(!line&&!list.length)return;
      const H=short?31:w<550?37:42;
      // 操作点前始终让出双手和工具。停步/走近用一处，不在运动中途换边。
      const beside=w>=441&&h>=295&&(d.go?d.go.closer:cur?.type==='approach'||cur?.type==='work');
      const middle=Math.round(x+w*(beside?.257:.5)),base=Math.round(y+h-clamp(h*.044,6,31)),top=base-(list.length?H:0);
      const edge=clamp(w*.047,5,35),limit=beside?2*(middle-x-edge):w-2*edge,body=short?13:w<560?15:17;
      const ink='#23394a',cloud='#fbf8ef',slate='#375a70',coral='#aa4837',honey='#edbd76';
      const type=(n,bold=false)=>P.DEPTH_MAP.type(ctx,n,false,bold);
      ctx.save();ctx.lineJoin=ctx.lineCap='round';
      ctx.textAlign='center';ctx.textBaseline='middle';
      const wash=(x,y,width,h,fill)=>{
        ctx.fillStyle=fill;ctx.beginPath();ctx.roundRect(x,y,width,h,h*.5);ctx.fill();
      };
      const cut=(t,room)=>{
        if(ctx.measureText(t).width<=room)return t;
        let s=t;while(s&&ctx.measureText(s+'…').width>room)s=s.slice(0,-1);
        return s+'…';
      };
      if(line){
        const sz=short?12:h<433?14:16,step=sz+5,lines=[];
        type(sz);
        let width=min(limit-16,474);
        if(panel?.box){
          const [u,v,a,b]=panel.box;
          if(v+b>top-(step*2+16)&&middle>u+a+68)width=min(width,2*(middle-u-a-12));
        }
        let s=line;
        const n=max(1,min(3,floor((top-y-14)/step)));
        for(let j=0;j<n&&s;j++){
          if(j===n-1||ctx.measureText(s).width<=width){lines.push(cut(s,width));break;}
          let i=1;
          while(i<s.length&&ctx.measureText(s.slice(0,i+1)).width<=width)i++;
          while(i>2&&/[，。；、！：？）]/.test(s[i]))i--;
          lines.push(s.slice(0,i));s=s.slice(i).trimStart();
        }
        const b=top-(list.length?5:0),h0=lines.length*step+6;
        // 左右晕入原画，轮廓跟随行宽。明亮背景的笔画下保留足够的明暗差。
        let cy=b-h0+3+step*.5;
        for(let j=0;j<lines.length;j++){
          const len=ctx.measureText(lines[j]).width;
          const l=min(limit*.5,len*.5+52),g=ctx.createLinearGradient(middle-l,0,middle+l,0);
          const edge=clamp((l-len*.5)/l*.471,.037,.375);
          g.addColorStop(0,ink+'00');g.addColorStop(edge,ink+'c7');
          g.addColorStop(.5,ink+'e2');g.addColorStop(1-edge,ink+'c7');g.addColorStop(1,ink+'00');
          wash(middle-l,cy-step*.62,l*2,step*1.24,g);
          cy+=step;
        }
        ctx.fillStyle=cloud;ctx.shadowColor=ink;ctx.shadowBlur=1.79;
        lines.forEach((s,j)=>ctx.fillText(s,middle,b-h0+3+(j+.5)*step));
        ctx.shadowBlur=0;
      }
      if(list.length){
        const gap=short?6:10,border=short?3:5,tab=H-2*border;
        const width=limit-gap*(list.length-1);
        type(body);
        let sum=0;
        for(const a of list){
          a.tab=tab+(a.key.length===1?0:short?11:14);
          a.extra=a.tab+border*2+(short?10:21);
          a.w=a.extra+Math.ceil(ctx.measureText(a.label).width);sum+=a.w;
        }
        for(let i=list.length-1;i>=0&&sum>width;i--){
          const a=list[i];sum-=a.w;a.label=a.brief;
          let space=width-sum;
          if(!i&&space<a.extra+body*3&&list.length>1){
            const last=list.at(-1);
            sum-=last.w;last.w=last.tab+border*2;last.label='';sum+=last.w;space=width-sum;
          }
          a.label=space<a.extra+body?'':cut(a.label,space-a.extra);
          a.w=a.label?a.extra+Math.ceil(ctx.measureText(a.label).width):a.tab+border*2;
          sum+=a.w;
        }
        let left=Math.round(middle-(sum+(list.length-1)*gap)*.5);
        for(const a of list){
          a.x=left;a.y=top;a.h=H;
          const hot=p.mx!=null&&p.my!=null&&p.mx>=left&&p.mx<left+a.w&&p.my>=top&&p.my<base;
          const cy=top+H*.5,primary=a===list[0],tx=left+border;
          ctx.shadowColor=ink+'83';ctx.shadowOffsetY=1.7;ctx.shadowBlur=5;
          wash(left,top,a.w,H,primary?hot?'#fffdf8':cloud:hot?slate:ink+'d6');
          ctx.shadowColor='transparent';ctx.shadowBlur=ctx.shadowOffsetY=0;
          wash(tx,top+border,a.tab,tab,primary?hot?'#933b30':coral:hot?honey:cloud);
          type(a.key.length===1?body+1:body-1,true);
          ctx.fillStyle=primary?cloud:ink;ctx.fillText(a.key,tx+a.tab*.5,cy);
          if(a.label){
            type(body);
            ctx.fillStyle=primary?ink:cloud;
            ctx.fillText(a.label,(tx+a.tab+left+a.w-border)*.5-(short?.67:1.39),cy);
          }
          if(hot){
            ctx.beginPath();ctx.arc(left+H*.5,cy,H*.5-3.5,-2.36,-.79);
            ctx.strokeStyle=primary?honey:cloud;ctx.lineWidth=1.89;ctx.stroke();
          }
          left+=a.w+gap;
        }
      }
      ctx.restore();
    }
    function click(x,y,open){
      const d=state();if(!d)return false;
      if(!open&&!d.pending&&!d.work){
        const action=d.actions?.find(b=>x>=b.x&&x<b.x+b.w&&y>=b.y&&y<b.y+b.h);
        if(action){
          d.actions=null;
          if(command(d)!==d.intent)return true;
          if(action.kind==='map'){if(mapReady())H.toggle();}
          else if(action.kind==='pause')pauseRide();
          else if(action.kind==='up'){
            const pick=nearby(true);
            if(pick?.up||pick?.j?.side===1)use(true);else guide(true);
          }else if(action.kind==='cancel')abandon();
          else use();
          return true;
        }
      }
      if(d.mapOpen!==!!open)return !!open;
      const a=!d.run&&!d.pending&&land()?chart.click(x,y):null;
      return mapAction(d,open,a);
    }
    function mapInput(fn){
      const d=state();
      if(!d?.mapOpen||d.work||d.run||d.pending||!land())return false;
      const a=fn();
      return !!a&&mapAction(d,true,a);
    }
    const mapKey=(key,repeat)=>mapInput(()=>chart.key(key,repeat));
    const mapWheel=delta=>mapInput(()=>chart.wheel(delta));
    function mapAction(d,open,a){
      if(!a)return !!open;
      if(a.kind==='open'||a.kind==='close'){chart.blur();H.toggle();return true;}
      if(a.kind==='go'&&!d.work&&!d.run&&!f().air){
        d.go={pts:a.pts,i:0,pin:a.pin};d.stuck=0;f().keys.clear();f().orbit=null;
        if(open){chart.blur();H.toggle();}
      }
      return true;
    }
    function mapReady(){
      const d=state();
      if(!d)return true;
      if(d.run||d.index<0||d.pending){
        note(d.run?'先在站台落脚，再展开行迹图':'穿过隘口，到谷口后就能绘图',2250);return false;
      }
      return true;
    }
    return {consider,restore,resumeLand,persist,dispose,prepare,step,use,guide,destination,direct,leave,jump,abandon,restoreStep,nearby,where,paint,click,mapReady,mapKey,mapWheel,
      camera,homeLink,onHome,scenes,land,read,cache,chart:()=>chart};
  }
  P.DEPTH_WALK={create,savedLevel,base,support,hits,canStep,workPath,workApproach,lamp,landscape,seamVisible};
})();
