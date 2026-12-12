// 澄湾市。北望潮汐塔，东岸泊船。街区以实测首层、柜台站位和海底三角面为准。
(function loadMetro3d(){
  'use strict';
  const PP=window.PP,{Mesh,MAT:M}=PP.g3;
  const {cos,sin,PI,abs,max,min,hypot,floor:ir}=Math,TAU=2*PI;
  const water=0,datum=1.25,habitat=[41,21],dens=[[21.42,37.38],[25.6,37.64]];
  const clamp=t=>max(0,min(1,t)),smooth=t=>(t=clamp(t),t*t*(3-2*t));
  function random(x,y){const h=sin(127.1*x+311.7*y)*43758.5453;return h-ir(h);}
  const roads=[[24,46],[24,41.45],[22.85,38.52],[22.85,32.2],[22.85,23],[22.85,19.2],[24.6,16.9],[24.6,14],[24.6,11.6]];
  const lamps=[[21.13,42.26],[27.99,40.36],[19.98,28.83],[26.26,28.94],[19.55,17.4],[33.71,18.19]];
  const lampNames=['望湾灯','烘焙街灯','海市灯','驿路灯','叶舟灯','北岸灯'];
  const landmark={u:24.6,v:9.95};
  const spots=[
    {id:'landing',name:'潮信码头',u:42.12,v:29.15,yaw:0},
    {id:'rose',name:'滨海花堤',u:35.95,v:33.42,yaw:0},
    {id:'sand',name:'白螺沙湾',u:34.39,v:15.83,yaw:0}
  ];
  // 横向 x 面对店铺向右，纵向 y 指向门外。所有轮廓都逆时针，旋转后法线仍朝外。
  function shop(pk,id,nm,cx,cy,dx,dy,w,d,staff){
    const pt=(x,y,z=0)=>[cx+x*dy+y*dx,cy-x*dx+y*dy,datum+z];
    const uv=(x,y)=>pt(x,y).slice(0,2),[u,v]=uv(0,-.68);
    const yaw=Math.atan2(-dy,-dx);
    return {pk,id,nm,cx,cy,dx,dy,w,d,u,v,z:datum,staff,yaw,pt,
      door:uv(0,d),stand:uv(0,1.48),outside:uv(0,d+1.14),front:uv(0,-.1),
      room:{a:[cx,cy,dy,-dx],b:[w,d,datum,datum+11.81],height:datum+10.63,
        cover:id==='garden'?.56:.98,bulb:pt(0,.47,10.03)}};
  }
  const sites=[
    shop(7400,'market','潮汐生鲜',14.55,32.25,1,0,4.49,4.05,'阿芸'),
    shop(7401,'bakery','麦灯烘焙',31.55,34.95,-1,0,4.13,3.85,'成叔'),
    shop(7402,'garden','叶舟花房',14.95,11.3,0,1,4.18,3.4,'小棠'),
    shop(7403,'works','经纬工房',12.5,21,1,0,4.25,4.45,'织原'),
    shop(7404,'pier','蓝港驿站',31.4,23.1,-1,0,3.81,3.68,'海宁'),
    shop(7405,'civic','澄湾公所',24.6,9.95,0,1,4.42,4.05,'闻川')
  ];
  function room(u,v){
    return sites.find(s=>abs((u-s.cx)*s.dy-(v-s.cy)*s.dx)<s.w&&abs((u-s.cx)*s.dx+(v-s.cy)*s.dy)<s.d)?.room||null;
  }
  // 海堤的缓坡接到白沙与下潜带，在入海口和沙湾留出游回来的整段浅滩。
  function height(u,v){
    const coast=35.6+1.8*smooth((v-24)/7)-1.68*smooth((18-v)/5)+.31*sin(v*.61);
    const d=u-max(coast,36*smooth((v-17)/2));
    if(d<0)return datum;
    const sand=smooth(d/3.12),deep=smooth((d-2.35)/4.19);
    return datum-1.99*sand-deep*(6.91+1.51*sin(v*.47+u*.29)+.74*sin(u*.89-v*.36));
  }
  function floor(u,v){
    const x=ir(u),y=ir(v),a=u-x,b=v-y;
    return (1-max(a,b))*height(x,y)+min(a,b)*height(x+1,y+1)+abs(a-b)*(a>b?height(x+1,y):height(x,y+1));
  }
  function onPier(u,v,p=0){
    return u>=34.6-p&&u<=40.55+p&&abs(v-29)<=1.11+p||u>=38.47-p&&u<=42.72+p&&abs(v-29)<=2.42+p||
      u>=39.65-p&&u<=42.65+p&&v>=19.23-p&&v<=26.64+p||
      u>=35.51-p&&u<=38.62+p&&v>=17.41-p&&v<=27.89+p;
  }
  const walkZ=(u,v)=>onPier(u,v)?datum:floor(u,v);
  // 道路来回顺畅，人物在转角减速，在收件口停步。运动时钟与游戏的逐帧动画一致。
  function route(points,speed){
    let clock=0;const runs=[];
    for(let i=0;i<points.length;i++){
      const [x,y,pause=0,face]=points[i], [x1,y1]=points[(i+1)%points.length];
      const dx=x1-x,dy=y1-y,d=hypot(dx,dy),yaw=Math.atan2(dy,dx),dur=d/speed;
      runs.push({x,y,dx,dy,t0:clock,t1:clock+pause,t2:clock+pause+dur,d,yaw,dur,face});
      clock+=pause+dur;
    }
    return function(t){
      const tm=(t%clock+clock)%clock,idx=runs.findIndex(r=>tm<r.t2),k=max(0,idx);
      const r=runs[k],prev=runs[(k+runs.length-1)%runs.length],u=clamp((tm-r.t1)/r.dur);
      const q=min(.364,r.dur*.16),a=q/r.dur;
      const p=(u<a?u*u/(2*a):u>1-a?1-a-(1-u)**2/(2*a):u-a*.5)/(1-a);
      const aim=r.face??r.yaw,diff=aim-prev.yaw,turn=r.yaw-aim;
      const yaw=prev.yaw+Math.atan2(sin(diff),cos(diff))*smooth((tm-r.t0)/q)+
        Math.atan2(sin(turn),cos(turn))*smooth((tm-r.t1)/q);
      return {u:r.x+p*r.dx,v:r.y+p*r.dy,z:datum,yaw,step:smooth((tm-r.t1)/q)*smooth((r.t2-tm)/q),pace:speed};
    };
  }
  const express=route([[26.62,23.1,3.9,0],[26,23.1],[22.22,23.1],[18.18,21.27,3.4,PI],[22.3,22.1],
    [25.45,22.35],[25.45,34.95],[26.37,34.95,3.85,0],[24.74,34.95],[24.74,23.1]],1.57);
  const grocery=route([[19.68,32.25,4.2,PI],[21,32.25],[21.15,22.2],[21.12,17],[15,15.717,5.95,-PI/2],
    [20.7,16.56],[24.56,15.39,3.43,-PI/2],[23.1,19.4],[22.6,32.25]],.84);
  const seaside=route([[36.27,19.96,6.87,.05],[36.43,24.41],[36.046,28.961],[37.96,29.073,5.86,0],
    [36.024,29.02],[36.27,22.84]],.96);
  const square=route([[23.58,40.91,4.91,-1.57],[23.45,35.28],[23.19,30.56,3.45,.37],
    [23.26,25.08],[23.02,20.03],[22.11,16.71,4.14,-.65],[23.45,20.07],[23.52,33.73]],.92);
  const lane=route([[29.58,29.17,2.25,1.57],[32.13,29.33],[34.633,29.21,4.7,.07],
    [31.55,28.625],[28.08,28.453],[27.82,29.547,3.71,1.13]],1.031);
  const eveningWalk=route([[21.13,27.06,3.61,PI],[20.842,23.9],[20.34,20.281],
    [21.203,17.74],[25.57,16.61,2.73,-PI/2],[26.33,21.17],[25.653,26.513,2.16,.132]],1.087);
  function streetFree(x,y,pad){
    if(room(x,y)||walkZ(x,y)<.96)return false;
    if(sites.some(s=>abs((x-s.cx)*s.dy-(y-s.cy)*s.dx)<s.w+pad&&abs((x-s.cx)*s.dx+(y-s.cy)*s.dy)<s.d+pad))return false;
    if(lamps.some(([u,v])=>hypot(x-u,y-v)<pad+.265))return false;
    if(grove.some(([u,v])=>hypot(x-u,y-v)<pad+.26))return false;
    if(x>35&&(hypot(x-36.93,y-28.05)<pad+.248||hypot(x-36.93,y-29.95)<pad+.248||x>37.89&&y<26.78))return false;
    return hypot(x-30.7,y-15.75)>1.31+pad;
  }
  // 让出近侧半步。只向平地侧移，不挤进橱窗或落海；拾取和画面按同一位置。
  const passing=new Map();
  function giveWay(p,target,t,h){
    if(!target||abs((target.z??datum)-p.z)>3)return;
    const a=p.u-target.u,b=p.v-target.v,d=hypot(a,b),key=p.pk*10000+(target.pk||0);
    if(d>1.98){passing.delete(key);return;}
    let prev=passing.get(key);
    if(!prev||t<prev.t||t-prev.t>.792||prev.h!==h){
      // 一次交会固定同一个避让方向，不在交错一帧内从路左跳到路右。
      const v=p.pace*p.step,w=(target.pace||0)*(target.step||0);
      const vx=cos(p.yaw)*v-cos(target.yaw||0)*w,vy=sin(p.yaw)*v-sin(target.yaw||0)*w;
      const r=hypot(vx,vy),c=r>.17?vx/r:cos(p.yaw),s=r>.17?vy/r:sin(p.yaw);
      const side=b*c-a*s>=0?1:-1;
      let dx=-side*s,dy=side*c;
      if(!streetFree(p.u+dx,p.v+dy,.62)&&streetFree(p.u-dx,p.v-dy,.62)){dx=-dx;dy=-dy;}
      prev={dx,dy,t,h};
      passing.set(key,prev);
    }
    prev.t=t;
    const {dx,dy}=prev,side=a*dx+b*dy;
    const extent=clamp((1.72-d)/1.318);
    const reach=target.pk?.983:1.173;
    let offset=(reach-side)*smooth(extent);
    if(offset<=0)return;
    if(!streetFree(p.u+offset*dx,p.v+offset*dy,.624)){
      let low=0,high=offset;
      for(let i=0;i<7;i++){
        const mid=(low+high)*.5;
        if(streetFree(p.u+mid*dx,p.v+mid*dy,.624))low=mid;
        else high=mid;
      }
      offset=low;
    }
    p.u+=offset*dx;p.v+=offset*dy;
  }
  function people(t=performance.now()/1000,h=new Date(Date.now()).getHours(),player=PP.isle?.dest?.()==='metro'?PP.isle.fpState?.()?.q:null){
    const list=[],add=(pk,id,nm,style,track,time)=>{
      const p={id,pk,nm,style,...track(time)};
      for(const other of list)giveWay(p,other,t,h);
      // 在转角或第三人加入时向空地补一步，保持衣袖和背包之间的距离。
      for(let j=0;j<3;j++){
        let moved=false;
        for(const q of list){
          const x=p.u-q.u,y=p.v-q.v,s=x*x+y*y;
          if(s>=1.137||s<1e-9)continue;
          const f=1.067/Math.sqrt(s)-1,u=p.u+x*f,v=p.v+y*f;
          if(streetFree(u,v,.601)){p.u=u;p.v=v;moved=true;}
        }
        if(!moved)break;
      }
      giveWay(p,player,t,h);
      if(player&&hypot(p.u-player.u,p.v-player.v)<.57&&abs(player.z-p.z)<3)return;
      list.push(p);
    };
    if(h>=7&&h<20)add(7410,'courier','快递员阿行',6,express,t);
    if(h>=7&&h<19)add(7411,'neighbour','辛姨',7,grocery,t+9.52);
    if(h>=8&&h<21)add(7418,'tourist','游客小夏',8,seaside,t+3.06);
    if((h>=5&&h<11)||(h>=15&&h<20))add(7419,'cleaner','环卫员老乔',9,square,t+4.626);
    const leisure={5:[0,1],6:[2],7:[5],18:[5],19:[1,2],20:[0,3],21:[4]}[h]||[];
    for(const [j,i] of leisure.entries()){
      const s=sites[i];
      if(PP.METRO?.staffed?.(s.id,h))continue;
      add(7412+i,'after_'+s.id,s.staff,i,j?lane:eveningWalk,t+i*13.722);
    }
    return list;
  }
  const extras=[
    {pk:7420,id:'ferry',nm:'潮光号驾驶台',u:41.15,v:19.47,z:datum,stand:[41.15,21.62],yaw:-PI/2,alias:7404},
    {pk:7421,id:'shell',nm:'潮音贝雕',u:30.7,v:15.75,z:datum,stand:[28.42,16.58],yaw:-.35,alias:7405}
  ];
  const find=(pk,t)=>sites.find(s=>s.pk===pk||s.id===pk)||extras.find(s=>s.pk===pk||s.id===pk)||
    people(t).find(s=>s.pk===pk||s.id===pk);

  function build(o={}){
    const m=new Mesh();
    ground(m,o);paving(m,o);pierDeck(m);tidalBeds(m);
    for(const s of sites){
      storefront(m,s);backStreet(m,s);
      goods(m,s);ateliers(m,s);
      [marketRoof,bakeryRoof,gardenRoof,worksRoof,pierRoof,civicRoof][s.pk-7400](m,s);
    }
    waterfront(m);
    lamps.forEach(([x,y],i)=>lamp(m,x,y,i));
    arboretum(m,o);
    festival(m,false);
    return m;
  }
  function dyn(m,o={}){
    instruments(m);
    community(m,o);
    shoal(m,o);
    fry(m,o);
    festival(m,true,o.lampsOff);
    return m;
  }


  // 只在屏幕上方留小片高光。暖白面材、暗色合金、阳极氧化铜和海蓝玻璃为全城主色。
  const PEARL='#eadfc8',IVORY='#fff1d6',SLATE='#405964',BRASS='#c88d52',SAND='#c4b590',
    STEEL='#516f78',TEAL='#287c83',DARK='#293d4a',WALNUT='#80523f',GLASS='#72b5c2',GOLD='#ffc664';
  const palettes=[
    ['#2c7364','#9bba7e','#225c53','#f2bd5b'],['#ae513d','#edb27d','#753f35','#ffd68c'],
    ['#548361','#a8ce8e','#2e6256','#f3c4a5'],['#41648b','#91becc','#354c67','#e8a866'],
    ['#1c6c89','#84cfce','#28516a','#ed984f'],['#277b88','#98c9d4','#315665','#ecad59']
  ];
  const rgb=c=>{
    if(typeof c!=='string')return c;
    const n=parseInt(c.slice(1),16);
    return [(n>>16)/255,((n>>8)&255)/255,(n&255)/255];
  };
  function mix(a,b,k){
    const c=rgb(a),d=rgb(b);
    return [c[0]+(d[0]-c[0])*k,c[1]+(d[1]-c[1])*k,c[2]+(d[2]-c[2])*k];
  }
  const norm=(x,y,z)=>{const f=hypot(x,y,z)||1;return [x/f,y/f,z/f];};
  function unitCross(a,b,c,d){
    const p=b[0]-a[0],q=b[1]-a[1],r=(b[2]-a[2])*.4081;
    const u=d[0]-c[0],v=d[1]-c[1],w=(d[2]-c[2])*.4081;
    return norm(q*w-r*v,r*u-p*w,p*v-q*u);
  }
  // 局部轴，按地标朝向旋转。圆角面与椭圆按真实长宽计算法线。
  function at(u,v,z,yaw=PI*.5){
    const dx=cos(yaw),dy=sin(yaw);
    return (x,y,h=0)=>[u+dy*x+dx*y,v-dx*x+dy*y,z+h];
  }
  function box(m,f,x0,y0,z0,x1,y1,z1,col,mat=M.plaster,top,tm){
    const p=f(x0,y0,z0),q=f(x1,y1,z1);
    m.box(min(p[0],q[0]),min(p[1],q[1]),p[2],max(p[0],q[0]),max(p[1],q[1]),q[2],col,mat,top,tm);
  }
  function quad(m,f,x0,y0,z0,x1,y1,z1,col,mat=M.flat){
    m.quad(f(x0,y0,z0),f(x1,y1,z0),f(x1,y1,z1),f(x0,y0,z1),col,mat);
  }
  function patch(m,f,x0,y0,x1,y1,z,col,mat=M.flat){
    m.quad(f(x0,y0,z),f(x1,y0,z),f(x1,y1,z),f(x0,y1,z),col,mat);
  }
  function tube(m,f,a,b,r,s,c,mat=M.metal,n=6){m.stem(f(...a),f(...b),r,s,c,mat,n);}
  function spire(m,f,x,y,z0,z1,r,s,c,mat=M.metal,n=7){
    const p=f(x,y,z0);
    m.cyl(...p,p[2]+z1-z0,r,s,c,mat,n);
  }
  function disc(m,f,x,y,z,rx,rz,c,mat=M.flat,count=16){
    const o=f(x,y,z);
    for(let i=0;i<count;i++){
      const a=i*TAU/count,b=(i+1)*TAU/count;
      m.tri(o,f(x+rx*cos(b),y,z+rz*sin(b)),f(x+rx*cos(a),y,z+rz*sin(a)),c,mat);
    }
  }
  function strip(m,f,pts,r,c,mat=M.metal,n=5){
    let last=f(...pts[0]);
    for(let i=1;i<pts.length;i++){
      const p=f(...pts[i]);
      m.stem(last,p,r,r,c,mat,n);last=p;
    }
  }
  function loft(m,rings,col,mat=M.flat,cap=false){
    const last=rings.length-1,n=rings[0].length;
    let normals;
    for(let k=0;k<=last;k++){
      const prev=rings[max(0,k-1)],row=rings[k],next=rings[min(last,k+1)];
      const N=row.map((p,i)=>unitCross(row[(i+n-1)%n],row[(i+1)%n],prev[i],next[i]));
      if(k){
        const a=typeof col==='function'?col(k-1):col,b=typeof col==='function'?col(k):col;
        for(let i=0;i<n;i++){
          const j=(i+1)%n;
          m.triN(prev[i],prev[j],row[j],normals[i],normals[j],N[j],a,a,b,mat);
          m.triN(prev[i],row[j],row[i],normals[i],N[j],N[i],a,b,b,mat);
        }
      }
      if(cap&&(k===0||k===last)){
        const c=typeof col==='function'?col(k):col;
        for(let i=1;i<n-1;i++)m.tri(row[0],row[k?i:i+1],row[k?i+1:i],c,mat);
      }
      normals=N;
    }
  }
  // 每圈为 高、左右半径、前后半径、向前偏移、侧移。用于容器、衣料和脸部。
  function turn(m,f,x,y,z,rings,c,mat=M.flat,n=10){
    loft(m,rings.map(([h,w,d=w,off=0,side=0])=>Array.from({length:n},(_,i)=>{
      const a=i*TAU/n;
      return f(x+side+w*cos(a),y+off+d*sin(a),z+h);
    })),c,mat,true);
  }
  function oval(m,f,x,y,z,w,d,h,c,mat=M.flat,n=9,k=5){
    const rows=[];
    for(let j=0;j<=k;j++){
      const a=(j/k-.5)*PI,r=j===0||j===k?.042:cos(a);
      rows.push([h*sin(a),w*r,d*r]);
    }
    turn(m,f,x,y,z,rows,c,mat,n);
  }
  function cornerLoop(f,x,y,z,w,d,r,n=3){
    const row=[];
    for(let i=0;i<4;i++){
      const a=i*PI*.5,cx=x+(i===0||i===3?w-r:r-w),cy=y+(i<2?d-r:r-d);
      for(let j=0;j<=n;j++){
        const angle=a+.5*PI*j/n;
        row.push(f(cx+r*cos(angle),cy+r*sin(angle),z));
      }
    }
    return row;
  }
  function roundBox(m,f,x,y,z,w,d,h,r,c,mat=M.plaster,n=3){
    const a=cornerLoop(f,x,y,z,w,d,r,n),b=cornerLoop(f,x,y,z+h,w,d,r,n);
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length;m.quad(a[i],a[j],b[j],b[i],c,mat);
      if(i>0&&i<a.length-1){
        m.tri(b[0],b[i],b[j],c,mat);
        m.tri(a[0],a[j],a[i],c,mat);
      }
    }
  }
  function paint(m,fn){
    // 细缝、盲道和车道线不垫高脚底体素。
    const s=m.sway;m.sway=.00001;fn();m.sway=s;
  }
  const world=(x,y,z)=>[x,y,z];

  // 每个边界交点只算一次，岛侧岩层从同一组边接下去，俯视和水下都没有开缝。
  function ground(m,o){
    const D=PP.DEST, snowy=!!o.snow;
    const vertices=new Map(),cuts=new Map();
    const point=(x,y)=>{
      const key=x*128+y;
      if(vertices.has(key))return vertices.get(key);
      const z=height(x,y),q={p:[x,y,z],id:key,in:D.inside(x,y,0,'metro')};
      vertices.set(key,q);return q;
    };
    function trim(a,b){
      const k=a.id<b.id?a.id*10000+b.id:b.id*10000+a.id;
      if(cuts.has(k))return cuts.get(k);
      const [x,y]=a.p,dx=b.p[0]-x,dy=b.p[1]-y;
      let l=0,r=1;
      for(let i=0;i<11;i++){
        const u=(l+r)/2;
        if(D.inside(x+dx*u,y+dy*u,0,'metro')===a.in)l=u;else r=u;
      }
      const a0=x+(l+r)*.5*dx,b0=y+(l+r)*.5*dy;
      const q=[a0,b0,height(a0,b0)];
      cuts.set(k,q);return q;
    }
    function side(a,b){
      const root=([x,y,z],r,h)=>[24+(x-24)*r,24+(y-24)*r,z+h];
      const layers=[[1,0],[.994,-2.15],[.965,-6.3],[.892,-13.6],[.727,-21],[.45,-29],[.12,-38]];
      for(let j=1;j<layers.length;j++){
        const c=mix(j===1?'#baa484':'#536978',j===1?'#e1c59a':'#9a9993',.21+.44*random(a[0],j));
        m.quad(root(a,...layers[j-1]),root(a,...layers[j]),root(b,...layers[j]),root(b,...layers[j-1]),c,j===1?M.stone:M.rock);
      }
      if(a[2]<0||b[2]<0){
        // 岛缘接出消浪堤，内湾沙床向外缓升至水面。水只画平面，避免潜水时看见竖直的瀑布。
        const rim=([x,y,z])=>{
          const deep=clamp(-z/2.1),wave=.17*sin(x*4.89+y*1.91)+.21*sin(y*1.59-x);
          const crest=.38+wave+.46*smooth((abs(y-21.87)-2.7)/6.69)-.96*smooth((4-abs(y-21.87))/3.14);
          const p=(d,h)=>[24+(x-24)*(1+d*deep),24+(y-24)*(1+d*deep),z+(h-z)*deep];
          return [[x,y,z],p(.031,min(-.49,z*.75)),p(.076+wave*.014,min(z*.37,-.25)),
            p(.132+wave*.014,crest),p(.17,crest*.71),p(.182,-1.24),p(.173,-8.74),[x,y,z-4.3]];
        };
        const l=rim(a),r=rim(b),tone=random(a[0],a[1]);
        const bank=['#448482','#558781','#5b716a','#908879','#676f6f','#44505d','#435765'];
        for(let j=0;j<7;j++)m.quad(l[j],l[j+1],r[j+1],r[j],
            mix(bank[j],j<2?'#80b3a0':'#d6bf99',tone*.24),j===1?M.moss:M.rock);
        const surface=(v,i)=>[v[i][0],v[i][1],0];
        m.quad(surface(l,0),surface(l,4),surface(r,4),surface(r,0),'#378ca6',M.lake);
        if(l[3][2]>.19&&hypot(a[0]-b[0],a[1]-b[1])>.43){
          m.blob(...l[3],.36+.39*tone,.61+.75*tone,mix('#576c6e','#a3927a',tone),M.rock,ir(tone*300),3,7);
        }
      }
    }
    function skin([x,y,z]){
      const dx=(height(x+.3,y)-height(x-.3,y))/.6,dy=(height(x,y+.3)-height(x,y-.3))/.6;
      const wear=.28+.15*sin(x*.44-y*.33)+.19*random(x,y);
      const shore=smooth((x-33)/4),depth=smooth((.2-z)/5.2);
      const greens=smooth((10.1-x)/3.5)+smooth((8.5-y)/3.25)*clamp(21-x)+smooth((8-y)/4.35)*clamp(x-29);
      const paving=mix('#a3acaf','#dfcfb6',wear);
      const garden=snowy?'#e2eff0':o.season==='autumn'?'#9f995a':'#769068';
      const base=mix(paving,garden,clamp(greens));
      const c=mix(snowy?mix(base,'#edf4f3',.53):base,'#e4c295',shore);
      return {c:mix(c,mix('#408e95','#83b8af',wear),depth),n:norm(-.408*dx,-.408*dy,1)};
    }
    function face(a,b,c){
      if(!a.in&&!b.in&&!c.in)return;
      const src=[a,b,c],poly=[],rim=[];
      for(let i=0;i<3;i++){
        const v=src[i],next=src[(i+1)%3];
        if(v.in)poly.push(v.p);
        if(v.in!==next.in){const q=trim(v,next);poly.push(q);rim.push(q);}
      }
      const attrs=poly.map(skin);
      for(let j=1;j+1<poly.length;j++){
        const p=poly[0],q=poly[j],r=poly[j+1],va=attrs[0],vb=attrs[j],vc=attrs[j+1];
        const sand=min(p[2],q[2],r[2])<datum-.06;
        const grass=(p[0]+q[0]+r[0])/3<8.75;
        m.triN(p,q,r,va.n,vb.n,vc.n,va.c,vb.c,vc.c,sand?M.soil:grass?(snowy?M.snow:M.grass):M.plaster);
      }
      if(poly.some(p=>p[2]<0)){
        const surface=[];
        for(let i=0;i<poly.length;i++){
          const p=poly[i],q=poly[(i+1)%poly.length];
          if(p[2]<0)surface.push([p[0],p[1],water]);
          if((p[2]<0)!==(q[2]<0)){
            const u=p[2]/(p[2]-q[2]);
            surface.push([p[0]+(q[0]-p[0])*u,p[1]+(q[1]-p[1])*u,water]);
          }
        }
        const ink=mix('#67c8bb','#2e8ab0',clamp(-(a.p[2]+b.p[2]+c.p[2])/11));
        for(let i=1;i+1<surface.length;i++)m.tri(surface[0],surface[i],surface[i+1],ink,M.lake);
      }
      if(rim.length===2)side(...rim);
    }
    for(let x=-5;x<53;x++)for(let y=-5;y<53;y++){
      const a=point(x,y),b=point(x+1,y),c=point(x+1,y+1),d=point(x,y+1);
      face(a,b,c);face(a,c,d);
    }
  }
  function paving(m,o){
    const snow=!!o.snow;
    const slab=(x,y,x1,y1,col,z=.023,mat=M.flat)=>patch(m,world,x,y,x1,y1,datum+z,col,mat);
    paint(m,()=>{
      // 海街慢行道，斑马线连两侧店铺。行人优先，骑行道止于广场。
      const lane=snow?'#91a4b2':'#5e737f',stripe=snow?'#e4d6b2':'#f1debb';
      slab(20.56,18.91,25.53,39.15,lane,.02,M.plaster);
      for(const x of [20.48,25.53]){
        slab(x,18.91,x+.08,39.15,'#354d59',.027);
        slab(x-.17,18.91,x+.235,39.15,'#c7c1a9',.031);
        for(let j=19;j<39;j++){
          slab(x-.168,j+.03,x+.23,j+.974,mix('#c6b692','#fcf1d1',random(x,j)*.3+.47),.048);
        }
      }
      for(const [a,b] of [[19.22,21.28],[24.22,32.02],[35.12,38.87]]){
        slab(20.95,a,21,b,stripe,.047);slab(25.06,a,25.11,b,stripe,.047);
        for(let y=a;y<b-.3;y+=1.12)slab(22.97,y,23.04,min(y+.48,b),stripe,.054);
      }
      for(const y of [21.7,32.61]){
        for(let x=20.87;x<25.25;x+=.479)slab(x,y,x+.287,y+1.995,stripe,.046);
        for(const x of [19.81,25.8])for(let j=0;j<6;j++)
          slab(x,y+.343*j,x+.43,y+.343*j+.295,'#d9a44f',.056);
      }
      function promenade(a,b,c,d,base,k=.7){
        const dx=1.04,dy=.802;
        for(let j=0;b+j*dy<d;j++)for(let i=-j%2*.5;a+i*dx<c;i++){
          const x=a+i*dx,y=b+j*dy;
          const pepper=.43*random(i,j)+.15*sin(y*.57+x*.7);
          slab(max(x,a),y,min(x+dx-.017,c),min(y+dy-.016,d),mix(base,snow?'#f0f5f1':'#ffebd0',k*(.4+pepper)),.018,M.plaster);
        }
      }
      promenade(17.91,39.19,28.3,43.13,'#aa946f');
      promenade(19.13,18.92,20.24,39.16,'#ba9c79');
      promenade(25.83,18.92,27.32,39.16,'#b6ae9c');
      promenade(16.7,15.08,33.66,18.89,'#bdb39e');
      promenade(26.66,27.38,35.18,30.46,'#b4a994');
      // 登岸指北纹样，黄铜罗盘环嵌入石板。
      for(const [x,y,r] of [[24,41.31,1.49],[24.6,16.26,1.09]]){
        const c=(a,b,z=.052)=>[x+r*cos(a)*b,y+r*sin(a)*b,datum+z];
        for(let i=0;i<36;i++){
          const a=i*TAU/36,b=a+TAU/36;
          m.quad(c(a,.907),c(a,1),c(b,1),c(b,.907),i%3===0?BRASS:STEEL,M.metal);
          if(i%9===0){
            m.tri(c(a,.82),c(a-.55,.23),c(a,0),TEAL,M.metal);
            m.tri(c(a,.82),c(a,0),c(a+.55,.23),BRASS,M.metal);
          }
        }
      }
    });
  }
  function lamp(m,u,v,i){
    m.pk(PP.DEST.PK.lamp+i);
    const z=datum;
    m.cyl(u,v,z,z+.32,.34,.31,SLATE,M.metal,7);
    m.cyl(u,v,z+.32,z+.62,.28,.19,BRASS,M.metal,7);
    m.cyl(u,v,z+.62,z+3.3,.163,.119,DARK,M.metal,7);
    m.cyl(u,v,z+3.1,z+3.38,.147,.298,BRASS,M.metal,7);
    m.cyl(u,v,z+3.38,z+4.01,.222,.287,'#5d7582',M.glass,7);
    for(let j=0;j<4;j++){
      const a=(j+.5)*PI/2,x=cos(a),y=sin(a);
      m.stem([u+x*.251,v+y*.251,z+3.35],[u+x*.315,v+y*.315,z+4.08],.019,.026,STEEL,M.metal,5);
    }
    m.cyl(u,v,z+4.05,z+4.21,.371,.315,DARK,M.metal,7);
    m.cyl(u,v,z+4.21,z+4.37,.315,.07,BRASS,M.metal,7);
    m.pk(0);
  }
  function pierDeck(m){
    const z=datum;
    for(const [x,y,len] of [[34.6,27.89,3.87],[38.47,26.58,4.25]]){
      const w=x<37?2.22:4.84,count=Math.ceil(len/.258);
      m.box(x,y,z-.39,x+len,y+w,z-.099,'#6d5643',M.plank);
      for(let i=0;i<count;i++){
        const u=x+i*len/count;
        m.box(u+.008,y-.01,z-.106,u+len/count-.006,y+w+.01,z,mix('#986c47','#e4b879',.28+.44*random(x,i)),M.plank);
        for(let j=0;j<2;j++)m.cyl(u+.069,j?y+w-.09:y+.09,z-.024,z+.0007,.029,.027,SLATE,M.metal,5);
      }
    }
    // 船舷两侧的系缆桩标出登船口，慢行道北侧沿驳岸留出完整的无障碍道。
    for(const x of [39.42,42.35]){
      m.cyl(x,27.152,z,z+.286,.255,.24,SLATE,M.metal,7);
      m.cyl(x,27.152,z+.28,z+1.77,.161,.16,STEEL,M.metal,7);
      m.cyl(x,27.152,z+1.752,z+1.96,.237,.23,BRASS,M.metal,7);
    }
    m.box(35.51,17.41,z-.44,38.62,27.89,z-.09,SLATE,M.plank);
    for(let j=0;j<38;j++){
      const v=17.41+j*10.48/38;
      m.box(35.51,v+.007,z-.123,38.62,v+10.48/38-.007,z,mix('#946544','#ddb579',.29+random(j,742)*.47),M.plank);
    }
    for(let j=0;j<=5;j++){
      const v=17.54+j*1.74;
      m.cyl(38.44,v,floor(38.44,v)-.48,z-.22,.114,.114,WALNUT,M.bark,7);
      m.cyl(38.44,v,z-.25,z+2.47,.065,.073,STEEL,M.metal,6);
      m.cyl(38.44,v,z+2.457,z+2.614,.084,.084,BRASS,M.metal,6);
    }
    for(const h of [.878,2.427]){
      m.stem([38.44,17.54,z+h],[38.44,26.24,z+h],.043,.043,STEEL,M.metal,6);
      m.stem([35.75,17.54,z+h],[38.44,17.54,z+h],.043,.043,STEEL,M.metal,6);
    }
    m.cyl(35.75,17.54,z-.31,z+2.47,.067,.072,STEEL,M.metal,6);
    // 头部与中段分别立柱，下水游至平台下可看到防撞轮胎和潮痕。
    for(const [x,y] of [[36.93,28.05],[36.93,29.95],[38.63,26.75],[38.63,31.25],[42.56,26.75],[42.56,31.25]]){
      const top=datum+1.29,low=min(floor(x,y)-1,-.48);
      m.cyl(x,y,low,-.22,.164,.167,'#304d52',M.bark,7);
      m.cyl(x,y,-.22,top,.167,.149,'#825634',M.bark,7);
      m.cyl(x,y,top-.35,top+.02,.17,.166,STEEL,M.metal,7);
      m.cyl(x,y,top+.02,top+.16,.166,.092,BRASS,M.metal,7);
    }
    for(const x of [38.73,42.49])for(const y of [26.47,31.53]){
      const f=at(x,y,.36),r=.28;
      const row=Array.from({length:13},(_,i)=>[cos(TAU*i/12)*r,0,sin(TAU*i/12)*r*2.45]);
      strip(m,f,row,.094,'#283945',M.flat,6);
      m.stem([x,y,.94],[x,y>29?31.25:26.75,1.24],.024,.024,SAND,M.cloth,5);
    }
  }

  // 主街的六块招牌，编号图案在柜台和橱窗复现，走在同一街上也能辨认每家铺面。
  function insignia(m,f,index,x,y,z,r,ink){
    const p=(u,v,e=0)=>f(x+r*u,y+e,z+2.45*r*v);
    const slice=(pts,c=ink,depth=0)=>{
      for(let i=1;i+1<pts.length;i++)
        m.tri(p(...pts[0],depth),p(...pts[i],depth),p(...pts[i+1],depth),c,M.flat);
    };
    const bar=(a,b,w=.041,c=ink,e=0)=>{
      const dx=b[0]-a[0],dy=b[1]-a[1],s=w/(hypot(dx,dy)||1);
      slice([[a[0]-dy*s,a[1]+dx*s],[a[0]+dy*s,a[1]-dx*s],[b[0]+dy*s,b[1]-dx*s],[b[0]-dy*s,b[1]+dx*s]],c,e);
    };
    if(index===0){
      slice([[-.84,0],[-.53,.39],[-.08,.49],[.45,.18],[.56,-.065],[.27,-.35],[-.21,-.42],[-.61,-.27]]);
      slice([[.32,.02],[.85,.46],[.76,-.42]]);
      disc(m,f,x-.44*r,y+.014,z+.26*r,.102*r,.25*r,DARK,M.flat,8);
      slice([[-.25,.42],[.08,.74],[.45,.24]]);
    }else if(index===1){
      bar([-.45,-.77],[.26,.52],.057);
      for(let i=0;i<3;i++)for(const s of [-1,1]){
        const x=-.27+i*.197,z=-.475+i*.353;
        slice([[x,z],[x+.22*s,z+.05],[x+.43*s+.08,z+.33],[x+.126*s+.086,z+.235]]);
      }
      slice([[.195,.37],[.16,.704],[.42,.882],[.375,.567]]);
    }else if(index===2){
      slice([[-.2,-.59],[-.373,-.06],[-.211,.346],[.19,.61],[.72,.76],[.694,.29],[.57,-.165],[.219,-.46]]);
      slice([[-.456,-.46],[-.805,-.07],[-.835,.28],[-.557,.26],[-.44,.13]]);
      bar([-.56,-.79],[.466,.438],.041,palettes[2][0],.018);
    }else if(index===3){
      for(let i=-1;i<=1;i++){
        const z=i*.309;
        bar([-.735,z-.18],[0,z+.14],.069);bar([0,z+.14],[.735,z-.18],.069);
        bar([i*.427,-.708],[i*.427,.637],.054,palettes[3][1],.012);
      }
    }else if(index===4){
      slice([[-.76,-.12],[.77,-.12],[.43,-.43],[-.48,-.43]]);
      slice([[.035,.851],[.035,.038],[.615,.038]]);
      slice([[-.103,.65],[-.103,.038],[-.58,.038]]);
      bar([-.67,-.626],[.635,-.626],.035);
    }else{
      slice([[-.835,.264],[0,.724],[.835,.264]]);
      for(const dx of [-.51,0,.51])bar([dx,.162],[dx,-.464],.116);
      bar([-.75,-.63],[.75,-.63],.071);
    }
  }
  function storefront(m,s){
    const {pt:f,d,w,pk}=s,i=pk-7400,[c,a,shadow,tip]=palettes[i];
    const stone=i===1?'#e4bb8f':i===3?'#bcc7c5':PEARL;
    const B=(...args)=>box(m,f,...args);
    const open=i===5?1.74:1.44,glass=i===2?'#88c6ac':i===1?'#b6b7b1':GLASS;
    // 抬起门楣，开口按站立高度留净空。真实展柜与过道在玻璃的另一面。
    B(-w,-d,.02,w,-d+.22,11.48,stone);
    for(const side of [-1,1]){
      const x=side*w;
      B(x-.116,-d,0,x+.116,d,2.27,shadow);
      B(x-.117,-d,8.69,x+.117,d,11.48,c);
      for(const y of [-d+.12,-d*.44,.05,.53*d,d-.12]){
        B(x-.14,y-.07,2.18,x+.14,y+.07,8.74,STEEL,M.metal);
      }
      quad(m,f,x,-d+.18,2.26,x,d-.17,8.77,glass,M.glass);
      B(x-.157,-d,2.10,x+.157,d,2.46,stone);
      const wing=x-side*.21;
      B(wing-.212,d-.27,0,wing+.212,d+.19,11.46,stone);
      const jamb=open*side,edge=(w-.414)*side;
      B(edge,d-.19,0,jamb,d+.12,1.43,shadow);
      B(edge,d-.13,1.43,jamb,d+.19,1.67,SAND);
      quad(m,f,jamb,d-.03,1.66,edge,d-.03,9.43,glass,M.glass);
      B(jamb-.09,d-.18,0,jamb+.09,d+.196,9.73,shadow,M.metal);
      B(jamb-.034,d+.196,.39,jamb+.034,d+.233,9.46,BRASS,M.metal);
      const mid=(edge+jamb)/2;
      B(mid-.044,d-.119,1.66,mid+.044,d+.05,9.53,SLATE,M.metal);
      B(jamb,d-.097,7.75,edge,d+.038,7.887,SLATE,M.metal);
      B(edge,d+.032,8.71,jamb,d+.183,9.49,c);
      // 两排错动的贴砖把腰线带到门侧，招牌下有暖白线性照明。
      for(let j=0;j<8;j++)B(wing-.204,d+.186,j*1.21+.07,wing+.206,d+.235,j*1.21+1.19,mix(stone,IVORY,random(i,j)*.42),M.plaster);
      if(i!==2){
        B(jamb,d+.12,9.34,edge,d+.83,9.63,c,M.metal);
        B(jamb,d+.23,9.293,edge,d+.35,9.345,IVORY,M.glow);
      }
    }
    B(-w,d-.28,9.51,w,d+.24,11.62,c);
    B(-w,-d,11.52,w,d,11.98,PEARL);
    B(-w-.16,d-.22,11.37,w+.16,d+.48,11.99,stone);
    B(-w-.13,d+.06,9.7,w+.13,d+1.05,9.99,shadow,M.metal);
    B(-w+.01,d+.37,9.61,w-.01,d+.45,9.694,'#ffe7b4',M.glow);
    roundBox(m,f,0,d+.785,9.97,3.42,.255,2.839,.216,c,M.metal);
    B(-3.09,d+1.043,10.047,3.09,d+1.056,10.123,tip,M.metal);
    B(-3.09,d+1.043,12.686,3.09,d+1.056,12.759,tip,M.metal);
    disc(m,f,-2.29,d+1.068,11.4,.464,1.135,tip,M.flat,24);
    disc(m,f,-2.29,d+1.082,11.4,.411,1.007,shadow,M.flat,24);
    insignia(m,f,i,-2.29,d+1.094,11.4,.421,IVORY);
    for(const x of [-2.97,2.96])for(const z of [10.45,12.3])
      disc(m,f,x,d+1.06,z,.034,.084,SAND,M.metal,6);
    // 吊顶灯带。灯具最低点在站立高度之上。
    for(const x of [-1.94,1.94]){
      B(x-.16,-d+.18,11.16,x+.16,d-.18,11.57,shadow);
      B(x-.059,-d+.45,11.098,x+.059,d-.45,11.159,IVORY,M.glow);
    }
    for(const x of [-1.22,1.22]){
      tube(m,f,[x,.015,10.41],[x,.015,11.51],.012,.012,DARK);
      spire(m,f,x,.015,10.20,10.72,.32,.088,i===1?BRASS:shadow,M.metal,7);
      spire(m,f,x,.015,10.16,10.212,.278,.281,'#ffe7ac',M.glow,7);
    }
    paint(m,()=>{
      patch(m,f,-w+.04,-d+.09,w-.04,d+.007,.029,i===1||i===3?'#b88a64':'#cdb99b',i===1||i===3?M.plank:M.plaster);
      patch(m,f,-open+.045,d-1.07,open-.045,d-.028,.069,c,M.cloth);
      for(const x of [-open+.14,open-.14])patch(m,f,x-.023,d-1,x+.023,d-.114,.079,tip);
      for(let j=-1;j<=1;j++){
        const y=d-.68-.091*j;
        m.quad(f(-.26,y,.084),f(0,y-.16,.084),f(0,y-.097,.084),f(-.26,y+.063,.084),IVORY,M.flat);
        m.quad(f(.26,y,.084),f(0,y-.16,.084),f(0,y-.097,.084),f(.26,y+.063,.084),IVORY,M.flat);
      }
    });
    // 真实收银台与自助终端。关闭人工窗口时仍能在此购买。
    m.pk(pk);
    const width=w-.96;
    B(-width,-1.25,.02,width,-.135,4.01,shadow,M.plank);
    B(-width+.05,-.155,.32,width-.05,-.071,3.93,c);
    B(-width-.047,-1.29,3.98,width+.047,-.035,4.30,i===3?STEEL:WALNUT,M.plank,stone,M.plaster);
    B(-width-.04,-.05,3.92,width+.04,-.017,4.007,tip,M.metal);
    for(let j=0;j<12;j++){
      const x=(j/11*2-1)*(width-.245);
      if(abs(x)>.79)B(x-.087,-.086,.48,x+.087,-.044,3.72,mix(c,a,.12),M.metal);
    }
    disc(m,f,0,-.054,2.167,.754,1.75,shadow,M.metal,20);
    insignia(m,f,i,0,-.032,2.16,.67,IVORY);
    const rx=1.28;
    B(rx-.419,-1.029,4.305,rx+.377,-.444,4.434,DARK,M.metal);
    B(rx-.081,-.82,4.42,rx+.061,-.649,5.04,STEEL,M.metal);
    B(rx-.536,-.848,4.83,rx+.504,-.68,6.454,DARK,M.metal);
    B(rx-.496,-.674,4.95,rx+.467,-.667,6.284,mix(c,DARK,.621),M.flat);
    // 一体式玻璃终端。店徽、商品行、价签和确认键可在夜里辨认。
    const lcd=(x,h,w,d,col,mat=M.flat)=>quad(m,f,rx+x,-.649,h,rx+x+w,-.649,h+d,col,mat);
    lcd(-.489,6.021,.94,.25,c);
    lcd(-.424,6.119,.241,.047,IVORY,M.glow);
    for(let j=0;j<3;j++)lcd(.287+.037*j,6.082,.022,.042+.035*j,IVORY,M.glow);
    disc(m,f,rx-.261,-.654,5.552,.186,.442,mix(c,a,.23),M.metal,18);
    insignia(m,f,i,rx-.261,-.635,5.552,.164,IVORY);
    for(let j=0;j<3;j++){
      const h=5.469+.171*j;
      lcd(-.014,h,.171+j*.041,.037,mix(PEARL,a,.13),M.glow);
      lcd(.353,h,.057,.037,tip,M.glow);
    }
    lcd(.029,5.077,.386,.268,TEAL,M.glow);
    lcd(.158,5.189,.109,.052,IVORY,M.glow);
    disc(m,f,rx-.027,-.66,4.889,.016,.035,'#77ca7d',M.glow,6);
    B(rx-.459,-.524,4.305,rx+.383,-.197,4.472,SLATE,M.metal);
    for(let j=0;j<3;j++)for(let k=0;k<6;k++)
      patch(m,f,rx-.397+.124*k,-.49+.087*j,rx-.294+.124*k,-.418+.087*j,4.475,k===5?tip:'#c2d2c5');
    // 背景墙。两侧展示架卡住柜台背面，玩家不能挤进收银员身上。
    B(-w+.13,-d+.213,.02,w-.13,-d+.373,9.82,mix(stone,c,.057));
    B(-1.583,-d+.36,4.69,1.583,-d+.458,10.129,shadow,M.plank);
    B(-1.487,-d+.45,4.887,1.487,-d+.497,9.87,c,M.plaster);
    disc(m,f,0,-d+.519,8.256,.576,1.41,a,M.flat,22);
    insignia(m,f,i,0,-d+.538,8.261,.513,shadow);
    for(const side of [-1,1]){
      const x=side*(w-.706);
      B(x-.529,-d+.418,.04,x+.529,1.71,2.88,shadow,M.plank);
      B(x-.562,-d+.39,2.78,x+.562,1.78,3.01,stone);
      for(const y of [-d+.584,-.812,1.62])
        B(x-.45,y-.068,3,x+.45,y+.068,8.37,STEEL,M.metal);
      for(const z of [5.624,8.31]){
        B(x-.543,-d+.468,z,x+.543,1.753,z+.16,WALNUT,M.plank);
        B(x-.533,-d+.444,z-.06,x+.533,1.709,z+.02,BRASS,M.metal);
      }
      if(i!==2)for(let j=0;j<4;j++){
        const u=side*(1.74+j*(w-2.21)/3);
        B(u-.061,-d+.37,2.68,u+.056,-d+.466,10.35,mix(c,stone,.36));
      }
    }
    m.pk(0);
  }
  function waterfront(m){
    const A=PP.ATELIER;
    if(A?.has('metroShell')){
      m.pk(7421);
      A.draw(m,'metroShell',30.7,15.75,datum,.737,.39);
    }
    if(A?.has('metroLettering')){
      m.pk(0);
      A.draw(m,'metroLettering',0,0,datum);
    }
    if(A?.has('metroFerry')){
      m.pk(0);
      A.draw(m,'metroFerry',41.15,21.8,0);
      m.pk(7420);
      const f=at(41.15,19.47,0);
      box(m,f,-1.16,-.294,5.26,1.142,.322,6.017,SLATE,M.metal);
      box(m,f,-.82,.309,5.418,.781,.325,5.979,'#6ab1c7',M.glow);
      for(const x of [-.64,-.32,.19,.36,.58])box(m,f,x-.06,.325,5.485,x+.061,.336,5.63+random(x,4)*.287,IVORY,M.flat);
      const spokes=Array.from({length:17},(_,j)=>[cos(j*TAU/16)*.426,.504,5.73+sin(j*TAU/16)*1.044]);
      strip(m,f,spokes,.038,DARK,M.metal);
      for(const j of [0,5,10])tube(m,f,[0,.36,5.725],spokes[j],.047,.026,STEEL);
      disc(m,f,0,.548,5.73,.091,.226,BRASS,M.metal);
      for(const x of [-1.13,1.13]){
        tube(m,f,[x,0,5.68],[x,.124,6.37],.027,.027,STEEL);
        oval(m,f,x,.124,6.43,.068,.068,.17,x<0?'#cf573b':'#4cbf94',M.flat,7,3);
      }
    }
    m.pk(0);
  }

  // 不同用途决定不同的屋顶轮廓。公所的波峰、菜市的退台和面包房的红瓦是街道的识别点。
  function awning(m,s){
    const {pt:f,w,d,pk}=s,i=pk-7400;
    const ink=i===0?'#358e76':'#c76342',edge=IVORY;
    for(const side of [-1,1]){
      const wing=w-1.39;
      for(let j=0;j<8;j++){
        const a=1.31+wing*j/8,b=1.31+wing*(j+1)/8;
        const x0=side*a,x1=side*b,c=(j%2?ink:edge);
        const p=(x,t)=>f(x,d+.176+1.397*t,9.625-.72*t-.25*t*t);
        for(let k=0;k<3;k++){
          const u=k/3,v=(k+1)/3;
          m.quad(p(x0,u),p(x1,u),p(x1,v),p(x0,v),c,M.cloth);
        }
        for(let k=0;k<5;k++){
          const t=k/5,t1=(k+1)/5;
          const l=x0+(x1-x0)*t,r=x0+(x1-x0)*t1;
          m.quad(p(l,1),p(r,1),f(r,d+1.595,8.41-.302*sin(PI*t1)),
            f(l,d+1.595,8.41-.302*sin(PI*t)),c,M.cloth);
        }
      }
      for(const t of [1.41,w-.235]){
        const x=side*t;
        tube(m,f,[x,d+.09,8.282],[x,d+1.55,8.56],.025,.026,BRASS);
      }
    }
  }
  function kitchenGarden(m,f,x,y,z,len,i){
    box(m,f,x-len,y-.203,z,x+len,y+.202,z+.621,WALNUT,M.plank,SLATE);
    const green=i%2?'#587f67':'#779458';
    for(let j=0;j<5;j++){
      const dx=x+len*(j-2)/2.46;
      const z1=z+.77+.345*random(i,j);
      m.blob(...f(dx,y,z1),len*.23,.619,mix(green,'#c4bd72',.43*random(j,i)),M.leaf,i*11+j,3,6);
      if(j===1||j===3){
        for(let k=0;k<3;k++)m.leaf(f(dx,y+.08,z1),-PI*.3+(i+j)*2.9+k*.7,1.08,.32,'#71a669',.41);
      }
    }
  }
  function marketRoof(m,s){
    const {pt:f,w,d}=s;
    awning(m,s);
    const bands=['#457b79','#477c7a','#658885'];
    for(let j=0;j<3;j++){
      const z=11.992+j*7.043,y=-.22-j*.497,x=.15-j*.212,a=w-.195-.179*j,b=d-.485-.196*j;
      roundBox(m,f,x,y,z,a,b,6.978,.58,bands[j],M.plaster);
      // 低亮度的玻璃与通风木格并置，暖窗不会绕楼亮成一整圈。
      for(let k=-2;k<=2;k++){
        const dx=x+k*1.27;
        box(m,f,dx-.556,y+b+.022,z+1.12,dx+.557,y+b+.072,z+5.934,DARK,M.metal);
        quad(m,f,dx-.471,y+b+.085,z+1.327,dx+.471,y+b+.085,z+5.738,
          k%2?'#73a9b1':'#639499',(k+2*j)%3?M.glass:M.metal);
        box(m,f,dx-.025,y+b+.088,z+1.25,dx+.028,y+b+.114,z+5.963,PEARL);
      }
      for(const side of [-1,1]){
        const xv=x+side*a;
        for(let k=-1;k<=1;k++){
          const dy=y+k*1.651;
          box(m,f,xv+side*.033,dy-.69,z+1.35,xv+side*.094,dy+.67,z+5.82,GLASS,(k-j*side)%2?M.glass:M.metal);
          box(m,f,xv+side*.038,dy-.043,z+1.34,xv+side*.159,dy+.042,z+5.9,PEARL);
        }
        box(m,f,xv-.06,y-b+.62,z,xv+.084,y-b+1.225,z+6.852,IVORY);
        box(m,f,x+side*(a-.59),y+b+.11,z,x+side*(a-.437),y+b+.451,z+6.83,BRASS,M.metal);
      }
      for(let k=-2;k<=2;k++){
        const dx=x+k*1.21;
        box(m,f,dx-.467,y-b-.043,z+1.438,dx+.467,y-b,z+5.738,GLASS,k%2?M.glass:M.metal);
      }
      roundBox(m,f,x,y+.205,z,a+.179,b+.572,.538,.701,IVORY);
      const railY=y+b+.681;
      for(let k=-6;k<=6;k++)tube(m,f,[x+k*.58,railY,z+.565],[x+k*.58,railY,z+2.442],.019,.024,SLATE,M.metal,5);
      tube(m,f,[x-3.51,railY,z+2.45],[x+3.51,railY,z+2.45],.041,.043,BRASS);
      kitchenGarden(m,f,x+(j%2?-1.68:1.82),railY-.175,z+.58,1.146,j);
    }
    roundBox(m,f,-.28,-.716,33.029,3.987,3.448,.936,.86,IVORY);
    roundBox(m,f,-.28,-.716,33.96,3.88,3.31,.286,.822,'#6d9d84',M.metal);
    roundBox(m,f,-1,-1.46,34.21,1.273,1.071,3.615,.33,PEARL);
    for(let i=0;i<6;i++)box(m,f,-1.953,-.382,35+i*.335,-.068,-.215,35.145+i*.335,STEEL,M.metal);
    for(let j=0;j<3;j++)kitchenGarden(m,f,-2.157+2.02*j,1.86,34.248,.886,8+j);
  }
  function bakeryRoof(m,s){
    const {pt:f,w,d}=s;
    awning(m,s);
    const brick='#b96b50',red='#804332';
    box(m,f,-w+.12,-d+.05,11.955,w-.131,d-.021,21.71,brick,M.stone);
    box(m,f,-w-.15,-d-.19,12.269,w+.173,d+.132,12.828,'#ffdab0');
    // 暖色骑楼，拱窗、铸铁栏杆和烟囱。窗拱单独收边。
    for(const x of [-2.65,0,2.65]){
      box(m,f,x-.918,d-.034,13.404,x+.918,d+.074,17.356,GLASS,M.glass);
      const arc=Array.from({length:15},(_,i)=>[x+.911*cos(i*PI/14),d+.082,17.354+2.239*sin(i*PI/14)]);
      for(let i=0;i<14;i++)m.tri(f(x,d+.081,17.34),f(...arc[i]),f(...arc[i+1]),GLASS,M.glass);
      strip(m,f,[[x+.911,d+.082,13.3],...arc,[x-.911,d+.082,13.3]],.083,PEARL,M.plaster);
      box(m,f,x-.062,d+.09,13.418,x+.06,d+.165,19.553,red,M.plank);
      for(const z of [15.15,17.254])box(m,f,x-.923,d+.082,z,x+.919,d+.138,z+.19,red,M.plank);
      box(m,f,x-1.096,d+.084,13.194,x+1.096,d+.657,13.605,PEARL);
      for(let j=0;j<=6;j++)tube(m,f,[x-1+j/3,d+.626,13.556],[x-1+j/3,d+.626,15.932],.024,.018,DARK,M.metal,5);
      tube(m,f,[x-1.012,d+.636,15.937],[x+1.018,d+.636,15.937],.039,.041,BRASS);
    }
    for(const side of [-1,1]){
      const x=side*(w-.12);
      for(let k=-1;k<=1;k++){
        const y=k*2.044;
        box(m,f,x,y-.821,14.21,x+.065*side,y+.838,19.022,PEARL);
        quad(m,f,x+.079*side,y-.696,14.552,x+.079*side,y+.702,18.743,GLASS,k?M.glass:M.metal);
        box(m,f,x+.08*side,y-.025,14.5,x+.124*side,y+.033,18.842,red,M.plank);
      }
      const e=side*(w+.32),ridge=25.89;
      for(let j=0;j<6;j++){
        const a=j/6,b=(j+1)/6;
        const u=e*a,u1=e*b,z=(t)=>ridge-4.76*t;
        m.quad(f(u,-d-.32,z(a)),f(u1,-d-.32,z(b)),f(u1,d+.408,z(b)),f(u,d+.408,z(a)),j%2?'#a7503d':'#ad5942',M.tile);
      }
      tube(m,f,[0,d+.419,ridge],[e,d+.419,21.114],.098,.106,PEARL,M.plaster);
      tube(m,f,[e,-d-.338,21.117],[e,d+.447,21.117],.072,.078,BRASS);
      m.tri(f(0,d+.063,ridge),f(0,d+.063,21.138),f(e,d+.063,21.138),PEARL,M.plaster);
      m.tri(f(0,-d-.161,ridge),f(0,-d-.161,21.138),f(e,-d-.161,21.138),brick,M.stone);
    }
    disc(m,f,0,d+.122,22.72,.616,1.517,red,M.plank);
    disc(m,f,0,d+.144,22.72,.521,1.274,GLASS,M.glass);
    tube(m,f,[0,-d-.37,25.92],[0,d+.48,25.92],.109,.113,red,M.plaster);
    box(m,f,-2.76,-1.75,21.09,-1.769,-.82,27.781,red,M.stone);
    box(m,f,-2.885,-1.865,27.78,-1.621,-.688,28.5,PEARL);
    for(const x of [-2.571,-1.997])spire(m,f,x,-1.26,28.5,29.7,.232,.177,BRASS);
  }
  function gardenRoof(m,s){
    const {pt:f,w,d}=s;
    const arch=(a,y,r=1)=>f(r*w*cos(a),y,11.844+r*6.41*sin(a));
    for(let i=0;i<18;i++){
      const a=i*PI/18,b=(i+1)*PI/18,base=[-d,d];
      m.quad(arch(a,base[0]),arch(b,base[0]),arch(b,base[1]),arch(a,base[1]),i%3?'#8accba':'#69a5a3',M.glass);
      if(i%3===0)m.stem(arch(a,base[0]-.08,1.016),arch(a,base[1]+.08,1.016),.047,.047,STEEL,M.metal,5);
      for(const y of base)m.tri(f(0,y,11.84),arch(a,y),arch(b,y),'#6cafad',M.glass);
    }
    for(let j=0;j<=6;j++){
      const y=(j/3-1)*(d+.099);
      let last=arch(0,y,1.019);
      for(let i=1;i<=18;i++){
        const q=arch(i*PI/18,y,1.019);
        m.stem(last,q,.049,.049,j%3?STEEL:IVORY,M.metal,5);last=q;
      }
    }
    for(const side of [-1,1]){
      const x=(w+.181)*side;
      box(m,f,x-.165,-d-.17,11.643,x+.171,d+.225,12.087,TEAL,M.metal);
      const tx=(w-.744)*side,ty=-d-.876;
      strip(m,f,[[x,-d+.59,11.91],[x,-d+.59,10.92],[x,-d-.326,10.46],
        [tx,-d-.327,10.28],[tx,-d-.327,5.21],[tx,ty,4.88],[tx,ty,4.19]],.092,STEEL,M.metal,7);
      // 罐体落在温室后方，不侵入隔壁公所的侧窗。侧管经过背街画框时保留净距。
      turn(m,f,tx,ty,0,[[0,.474],[.15,.58],[3.63,.58],[4.08,.523],[4.29,.181]],'#478b86',M.metal,12);
      for(const z of [.54,2.97,3.71])spire(m,f,tx,ty,z,z+.098,.604,.604,BRASS,M.metal,8);
    }
    tube(m,f,[0,-d-.18,18.301],[0,d+.19,18.301],.088,.088,IVORY);
    for(const x of [-3.363,-1.718,0,1.718,3.363]){
      const h=12+6.53*Math.sqrt(1-(x/w)**2);
      tube(m,f,[x,d+.083,11.8],[x,d+.083,h],.055,.056,STEEL);
    }
  }
  function worksRoof(m,s){
    const {pt:f,w,d}=s,band='#6a8591',terra='#a27658';
    box(m,f,-w-.132,-d-.15,11.802,w+.13,d+.12,12.528,band,M.metal);
    // 锯齿天窗，采光面与集电面分别朝向街背与市心。
    for(let j=0;j<3;j++){
      const back=-d+j*2*d/3,front=back+2*d/3;
      const top=18.792-j*.745;
      quad(m,f,-w,back,12.51,w,back,top,'#6098a0',M.glass);
      m.quad(f(-w,back,top),f(w,back,top),f(w,front,12.528),f(-w,front,12.528),band,M.metal);
      const p=(x,t,h=0)=>f(x,back+t*(front-back),top+t*(12.528-top)+h);
      for(let k=0;k<6;k++){
        for(let l=0;l<2;l++){
          const x0=2*(k+.045)*w/6-w,x1=2*(k+.956)*w/6-w;
          const t=.042+.48*l,t1=t+.42;
          m.quad(p(x0,t,.074),p(x1,t,.074),p(x1,t1,.074),p(x0,t1,.074),'#34536d',M.metal);
          for(let r=1;r<3;r++)m.stem(p(x0+(x1-x0)*r/3,t,.083),p(x0+(x1-x0)*r/3,t1,.083),.008,.008,'#a1c1c5',M.metal,4);
        }
        tube(m,f,[-w+k*2*w/6,back,12.52],[-w+k*2*w/6,back,top],.054,.054,PEARL);
      }
      for(const side of [-1,1]){
        m.tri(f(w*side,back,12.5),f(w*side,back,top),f(w*side,front,12.5),PEARL,M.plaster);
        m.stem(p(w*side,0,.072),p(w*side,1,.072),.09,.09,band,M.metal,6);
      }
    }
    for(const x of [-w+.142,w-.142])box(m,f,x-.162,d+.167,8.927,x+.165,d+.429,13.71,terra,M.metal);
    // 圆形通风塔与铜箍，辨认工房的第二个轮廓。
    spire(m,f,w-1.113,-d+1.122,11.883,22.82,.594,.445,terra,M.stone,9);
    for(const z of [19.84,21.73,22.32,23.04])spire(m,f,w-1.113,-d+1.122,z,z+.173,.551,.563,STEEL);
    spire(m,f,w-1.113,-d+1.122,22.67,23.36,.419,.456,DARK,M.metal,9);
  }
  function pierRoof(m,s){
    const {pt:f,w,d}=s;
    const p=(t,y,h=0)=>f((2*t-1)*(w+.52),y,13.945+1.68*cos(t*TAU)+.08*y*y+h);
    for(let j=0;j<24;j++){
      const u=j/24,v=(j+1)/24;
      for(let k=0;k<8;k++){
        const y=-d-.54+k*(2*d+1.81)/8,b=-d-.54+(k+1)*(2*d+1.81)/8;
        m.quad(p(u,y),p(v,y),p(v,b),p(u,b),k%2?'#76abb5':'#85b6ba',M.metal);
        if(j%4===0)m.stem(p(u,y,.033),p(u,b,.033),.039,.039,STEEL,M.metal,5);
      }
      for(const y of [-d-.54,d+1.27]){
        m.quad(p(u,y),p(v,y),p(v,y,-.675),p(u,y,-.675),IVORY,M.plaster);
        m.stem(p(u,y,-.202),p(v,y,-.202),.034,.034,TEAL,M.metal,5);
      }
    }
    // 红白港标。昼夜能从海面定位驿站。
    const x=2.616,y=-1.137;
    spire(m,f,x,y,12.02,18.62,.639,.44,IVORY,M.plaster,9);
    for(const z of [15,16.878])spire(m,f,x,y,z,z+.622,.568-(z-15)*.032,.551-(z-15)*.032,'#db6950',M.metal,9);
    spire(m,f,x,y,18.55,18.926,.624,.689,STEEL,M.metal,9);
    spire(m,f,x,y,18.925,20.16,.484,.484,'#ffce81',M.glow,9);
    for(let j=0;j<6;j++){
      const a=j*TAU/6;
      spire(m,f,x+.49*cos(a),y+.49*sin(a),18.924,20.182,.028,.024,STEEL);
    }
    spire(m,f,x,y,20.16,21.139,.737,.074,'#b94c39',M.metal,9);
  }
  function civicRoof(m,s){
    const {pt:f,w,d}=s;
    m.pk(s.pk);
    box(m,f,-2.642,-.393,4.303,-.669,-.119,6.263,DARK,M.metal);
    box(m,f,-2.582,-.128,4.459,-.727,-.094,6.113,'#275767',M.flat);
    m.pk(0);
    const eaves=(x,y,z=0)=>f(x,y,12.498+z+.073*x*x+.084*y*y);
    for(let i=0;i<16;i++){
      const a=(i/8-1)*(w+1.038),b=((i+1)/8-1)*(w+1.038);
      for(let j=0;j<5;j++){
        const c=-d-.36+j*(2*d+2.1)/5,dd=c+(2*d+2.1)/5;
        m.quad(eaves(a,c),eaves(b,c),eaves(b,dd),eaves(a,dd),IVORY,M.metal);
      }
      const e=d+1.74;
      m.quad(eaves(a,e),eaves(b,e),eaves(b,e,-.69),eaves(a,e,-.69),PEARL,M.plaster);
      m.stem(eaves(a,e,-.625),eaves(b,e,-.625),.043,.043,BRASS,M.metal,5);
    }
    const h=(a,t)=>{
      const x=(3.856-1.281*t)*cos(a)+.58*t+.23*sin(1.38*PI*t);
      const y=(3.67-.599*t)*sin(a)-.29-.32*t;
      const z=12.18+t*30.55+t*t*(5.812*cos(a)-3.413*sin(a));
      return {x,y,z};
    };
    const outline=(a,t,margin=0,dz=0)=>{
      const p=h(a,t);
      return f(p.x+cos(a)*margin,p.y+sin(a)*margin,p.z+dz);
    };
    const n=32,tiers=5;
    const levels=[['#366175','#659db1'],['#3d728a','#86b1c7'],['#4a879d','#9dc4ce'],['#609ab0','#b1d4db'],['#80b6ca','#c6dbdf']];
    for(let i=0;i<n;i++){
      const a=i*TAU/n,b=(i+1)*TAU/n;
      for(let j=0;j<tiers;j++){
        const l=j/tiers,r=(j+1)/tiers,[c0,c1]=levels[j];
        m.quad(outline(a,l),outline(b,l),outline(b,r),outline(a,r),mix(c0,c1,.21+.5*random(i,j)),i%5===1?M.glass:M.metal);
        m.quad(outline(a,l,.056),outline(b,l,.056),outline(b,l,.056,.324),outline(a,l,.056,.324),STEEL,M.metal);
        m.quad(outline(a,l,.117,.32),outline(b,l,.117,.32),outline(b,l,.117,.482),outline(a,l,.117,.482),PEARL,M.plaster);
        if(i%4){
          m.stem(outline(a,l,.046),outline(a,r,.046),.024,.024,STEEL,M.metal,5);
        }else{
          m.quad(outline(a-.038,l,.134),outline(a+.038,l,.134),outline(a+.038,r,.134),outline(a-.038,r,.134),IVORY,M.metal);
          m.stem(outline(a,l,.149),outline(a,r,.149),.038,.041,BRASS,M.metal,6);
        }
      }
      m.tri(outline(a,1),outline(b,1),f(.48,-.569,42.74),STEEL,M.metal);
      m.quad(outline(a,1,.176,-.367),outline(b,1,.176,-.367),outline(b,1,.176,1.086),outline(a,1,.176,1.086),IVORY,M.metal);
      for(const j of [0,1]){
        const l=a+TAU*j,t=.056+.077*l,th=t+.0129;
        if(th>1)continue;
        const q=b+TAU*j,u=.056+.077*q;
        m.quad(outline(a,t,.262),outline(b,u,.262),outline(b,u+.0129,.262),outline(a,th,.262),BRASS,M.metal);
      }
    }
    // 城市时钟，指针在动态层依据本地时间计算。
    const rim=(a,r,y)=>f(r*cos(a),y,23.12+2.45*r*sin(a));
    for(let j=0;j<44;j++){
      const a=TAU*j/44,b=TAU*(j+1)/44;
      m.quad(rim(a,1.381,3.658),rim(b,1.381,3.658),rim(b,1.381,2.173),rim(a,1.381,2.173),STEEL,M.metal);
      m.quad(rim(a,1.386,3.582),rim(b,1.386,3.582),rim(b,1.386,3.539),rim(a,1.386,3.539),BRASS,M.metal);
    }
    disc(m,f,0,3.658,23.12,1.381,3.384,STEEL,M.metal,44);
    disc(m,f,0,3.68,23.12,1.283,3.143,BRASS,M.metal,44);
    disc(m,f,0,3.697,23.12,1.176,2.881,'#ffe7ae',M.glow,44);
    for(let j=0;j<12;j++){
      const a=j*TAU/12,q=(r)=>[sin(a)*r,3.713,23.12+2.45*r*cos(a)];
      tube(m,f,q(j%3?.982:.841),q(1.126),j%3?.023:.041,j%3?.023:.041,SLATE,M.metal,5);
    }
    spire(m,f,1.57,-.98,42.4,52.73,.094,.041,STEEL);
    spire(m,f,1.57,-.98,52.72,53.188,.099,.073,'#ffa458',M.glow);
  }

  // 与本机时钟同速。能源、水和周转箱的余量与城市账本共用，静态建模不会推进社会模拟。
  function instruments(m){
    const f=sites[5].pt,when=new Date(Date.now()),minute=when.getMinutes()+when.getSeconds()/60;
    const hour=(when.getHours()%12)+minute/60;
    windows(m,when.getHours());
    for(const [a,r,w,y,c] of [[hour/12,.67,.073,3.782,SLATE],[minute/60,.997,.044,3.846,DARK],
      [when.getSeconds()/60,1.07,.019,3.921,'#bf573e']]){
      const x=sin(TAU*a),z=2.45*cos(TAU*a);
      tube(m,f,[-.118*x,y,23.12-.118*z],[x*r,y,23.12+r*z],w,w*.52,c,M.metal,6);
    }
    disc(m,f,0,3.97,23.12,.085,.208,BRASS,M.metal,10);
    const data=PP.G?.save?.econ?.metro;
    if(!data)return;
    const {pool={},boxes=0,projects={}}=data;
    m.pk(7405);
    for(const [j,id,value,c] of [[0,'solar',pool.power/80,'#ffbe52'],[1,'water',pool.water/70,'#65d4e1'],[2,'ferry',boxes/32,'#8ad9a2']]){
      const y=-.08,z=5.701-.431*j;
      for(let n=0;n<8;n++){
        const x=-2.085+n*.163;
        const on=n<Math.round(clamp(value||0)*8);
        quad(m,f,x,y,z,x+.128,y,z+.281,on?c:'#426475',on?M.glow:M.metal);
      }
      for(let n=0;n<2;n++)if(projects[id]>n){
        disc(m,f,-2.464+n*.179,y,z+.136,.063,.151,c,M.glow,6);
      }
    }
    m.pk(0);
  }

  // 人物用逐圈手绘的剖面造型。头发、袖子和步行关节分开缓存，换班与眨眼不用重建街道。
  const citizens=[
    // 肤、发、上衣、围裙/外套、裤、瞳、身高倍率
    ['#efb58f','#633d37','#fff3d9','#318264','#435665','#67402f',.993],
    ['#e2a67f','#b8ada0','#fff3de','#ddd0b6','#465363','#60422f',1.038],
    ['#f8c19c','#332b38','#ffdfad','#83a65a','#617674','#496b53',.976],
    ['#e8ae85','#523732','#5e8cb2','#315883','#304765','#4d596c',1.043],
    ['#d99b79','#282938','#365578','#ed8943','#2b425b','#533b32',.998],
    ['#f0b994','#243442','#fff1d8','#337877','#335060','#476671',1.036],
    ['#dfa17a','#45332e','#ffc564','#316399','#33485d','#6d4631',1.012],
    ['#efc9a8','#d3d2cc','#fff0ce','#cd7a7b','#654f69','#64473c',.912],
    ['#e9b194','#754439','#e2ca76','#519da8','#747e89','#624335',.973],
    ['#d09774','#99918a','#365a7d','#96bd54','#334a61','#573c32',1.014]
  ];
  const outfits=new Map();
  function clothBuild(i,lod){
    const [skin,hair,shirt,coat,trousers,iris,scale]=citizens[i],female=[0,2,4,7,8].includes(i);
    const senior=i===7,baker=i===1,runner=i===6,apron=[0,1,2,3].includes(i),vest=i===4||runner||i===9;
    const w=(baker?.103:senior?.062:female?-.013:.049),n=lod===2?16:lod===1?10:6;
    const torso=new Mesh(),head=new Mesh(),eyes=[new Mesh(),new Mesh()],legs=[],arms=[];
    const near=lod===2,mid=lod>0,neck=5.633;
    const blush=mix(skin,'#cf6153',.159),shadow=mix(skin,'#844133',.253),hairShadow=mix(hair,'#201724',.4);
    const suit=i===5,cut=apron?shirt:coat;
    turn(torso,world,0,0,0,[[2.832,.34+w,.24],[3.145,.393+w,.28],[3.682,.333+w,.247],
      [4.441,.412+w,.299,.037],[5.084,.463+w,.265],[5.287,.355+w,.212],[5.412,.199,.168]],
      j=>j===0?trousers:j===1?mix(cut,DARK,.28):cut,M.cloth,n);
    turn(torso,world,0,0,0,[[5.281,.191,.16],[5.503,.151,.132],[5.921,.168,.149]],shadow,M.flat,n);
    if(apron){
      // 帆布围裙沿前胸和腰部走线，不把腰带画在空中。
      // 每圈沿躯干半径额外留一层布厚。领口以下靠角度收窄，收胸时不再切进衬衣。
      const rows=[[2.411,.452,.362,.031,1.518],[3.145,.43,.314,.014,1.461],[3.682,.382,.301,.014,1.292],
        [3.9,.394,.315,.03,1.165],[4.441,.448,.337,.039,.775],[4.964,.485,.309,.019,.61]];
      const p=(row,a)=>[(row[1]+w)*sin(a*row[4]),row[2]*cos(a*row[4])+row[3],row[0]];
      for(let k=1;k<rows.length;k++){
        const prev=rows[k-1],r=rows[k];
        for(let j=0;j<n;j++){
          const a=2*j/n-1,b=2*(j+1)/n-1;
          torso.quad(p(prev,a),p(r,a),p(r,b),p(prev,b),coat,M.cloth);
        }
      }
      for(const side of [-1,1]){
        const x=side*(.201+w*.46);
        strip(torso,world,[[x,.301,4.845],[x,.276,5.126],[x*1.1,.131,5.407],
          [x*1.1,-.092,5.407],[x*1.17,-.216,5.144]],.045,coat,M.cloth,5);
        if(mid){
          disc(torso,world,x,.344,4.812,.035,.079,'#6c5146',M.plank,8);
          disc(torso,world,x,.351,4.812,.026,.063,'#ffd684',M.metal,8);
          if(i===3)disc(torso,world,side*.153,.34,4.229,.031,.079,PEARL,M.metal,7);
        }
      }
      if(mid){
        quad(torso,world,-.214,.344,3.193,.214,.344,3.759,mix(coat,IVORY,.166),M.cloth);
        quad(torso,world,-.219,.355,3.675,.219,.355,3.744,mix(coat,IVORY,.329),M.cloth);
      }
      if(i===0||i===3)turn(torso,world,0,0,0,[[3.731,.439+w,.365],[3.965,.429+w,.363]],'#81513e',M.plank,n);
    }
    if(vest||suit||senior){
      if(vest){
        for(const z of [3.399,3.878])
          turn(torso,world,0,.016,z,[[0,.422+w,.328],[.132,.428+w,.331]],mix(PEARL,'#dbffd4',.48),M.cloth,n);
        const seam=[[0,.318,3.12],[0,.363,3.781],[0,.364,4.432],[0,.311,5.123],[0,.275,5.387]];
        strip(torso,world,seam,.021,DARK,M.cloth,4);
        if(mid){
          strip(torso,world,[[.012,.339,5.09],[.015,.349,4.901]],.026,STEEL,M.metal,5);
          for(const s of [-1,1])strip(torso,world,[[s*.332,.18,5.231],[s*.284,.302,4.712],
            [s*.274,.32,4.249]],.036,mix(PEARL,'#dbffd4',.48),M.cloth,5);
        }
      }else{
        torso.tri([-.214,.312,5.26],[.214,.312,5.26],[0,.402,3.923],shirt,M.cloth);
        if(mid)for(const s of [-1,1])torso.tri([0,.34,5.273],[s*.23,.358,5.299],[s*.132,.38,4.881],IVORY,M.cloth);
      }
      if(suit){
        torso.tri([0,.4,3.918],[.069,.38,5.296],[-.065,.38,5.296],BRASS,M.cloth);
        for(const s of [-1,1]){
          torso.tri([s*.362,.214,5.156],[s*.226,.368,4.65],[0,.411,3.963],mix(coat,DARK,.29),M.cloth);
        }
      }
      if(senior)turn(torso,world,0,0,0,[[1.131,.471,.361],[2.32,.433,.338],[3.261,.387,.31]],trousers,M.cloth,n);
    }
    if(mid){
      turn(torso,world,0,0,0,[[5.194,.32,.225],[5.393,.264,.236],[5.514,.202,.18]],
        baker?'#b94f3c':shirt,M.cloth,10);
      if(baker)for(const side of [-1,1])torso.tri([0,.35,5.26],[side*.296,.38,4.773],[side*.13,.273,5.18],'#aa513a',M.cloth);
      if(i===4||runner||i===5){
        quad(torso,world,-.352,.417,4.417,-.098,.417,4.784,IVORY,M.flat);
        quad(torso,world,-.352,.425,4.669,-.098,.425,4.784,TEAL,M.flat);
        quad(torso,world,-.308,.425,4.52,-.143,.425,4.574,SLATE,M.flat);
      }
    }
    if(i===8){
      for(const side of [-1,1])tube(torso,world,[side*.294,.141,5.214],[side*.11,.477,4.245],.012,.013,SLATE,M.cloth,4);
      roundBox(torso,world,0,.428,3.815,.286,.123,.782,.076,DARK,M.metal,1);
      disc(torso,world,0,.55,4.201,.129,.319,STEEL,M.metal,12);
      disc(torso,world,0,.572,4.201,.089,.225,'#16384d',M.metal,10);
    }
    if(runner){
      roundBox(torso,world,0,-.443,3.11,.447,.236,1.965,.084,'#315d87',M.cloth,1);
      patch(torso,world,-.353,-.598,.353,-.277,5.083,shirt,M.cloth);
      for(const s of [-1,1]){
        tube(torso,world,[s*.305,-.253,3.07],[s*.383,.175,5.033],.071,.05,DARK,M.cloth,4);
        tube(torso,world,[s*.383,.175,5.033],[s*.37,-.293,5.216],.061,.058,DARK,M.cloth,4);
      }
    }
    for(const s of [-1,1]){
      const leg=new Mesh(),arm=new Mesh();
      legs.push(leg);arms.push(arm);
      const k=near?8:6;
      turn(leg,world,0,0,0,[[-2.698,.115,.137],[-2.304,.12,.128],[-1.566,.126,.154,.033],
        [-.732,.16,.163],[.14,.189,.208]],trousers,M.cloth,k);
      turn(leg,world,0,.09,0,[[-3.053,.135,.248],[-2.953,.155,.263],[-2.806,.144,.238],
        [-2.626,.107,.119,-.089]],j=>j<2?DARK:runner?'#df9b42':'#785240',M.flat,k);
      const hand=[s*.134,.079,-2.373],sleeve=vest?shirt:cut,short=i===2||runner;
      const armZ=short?-1.04:-1.895;
      turn(arm,world,0,0,0,[[armZ,.114,.119,.036,s*.12],[armZ+.135,.139,.138,.016,s*.113],
        [-.517,.142,.155,0,s*.071],[-.198,.163,.169],[.189,.12,.11],[.25,.04,.066]],
        j=>j<1?mix(sleeve,IVORY,.46):sleeve,M.cloth,k);
      if(short)tube(arm,world,[s*.114,.038,-.921],[s*.136,.077,-2.149],.116,.079,skin,M.flat,6);
      turn(arm,world,hand[0],hand[1],0,[[-2.47,.035,.059],[-2.377,.096,.114],[-2.148,.102,.112],[-1.864,.084,.093]],skin,M.flat,k);
      if(mid)oval(arm,world,s*.096,.169,-2.195,.041,.064,.122,skin,M.flat,6,3);
      if(senior&&s===1){
        box(arm,world,.067,-.197,-3.731,.511,.474,-2.659,'#76a792',M.cloth);
        for(const x of [.117,.428])strip(arm,world,[[x,-.088,-2.651],[.18,.071,-2.233],[x,.357,-2.651]],.029,PEARL,M.cloth,4);
        oval(arm,world,.29,.019,-2.636,.155,.119,.237,'#ce6955',M.flat,7,3);
      }
    }
    // 依据头部各圈实际宽度求面部曲线，眼睑、唇线和眉毛都贴在曲面上。
    const wide=baker||senior?.036:0;
    const cheeks=[[-.933,.105,.122,.118],[-.817,.219,.244,.079],[-.585,.349,.321,.044],
      [-.296,.428,.382,.008],[.05,.443,.397,0],[.389,.436,.379,-.017],
      [.751,.363,.321,-.036],[.994,.192,.209,-.035],[1.042,.047,.062,-.038]];
    for(const p of cheeks)p[1]+=wide;
    const bands=near?cheeks:cheeks.filter((p,j)=>[0,2,3,4,6,8].includes(j));
    turn(head,world,0,0,0,bands,j=>j===0?shadow:j===2?mix(skin,blush,.551):skin,M.flat,near?22:n);
    const face=(x,z,h=0)=>{
      let idx=1;while(idx<cheeks.length-1&&cheeks[idx][0]<z)idx++;
      const a=cheeks[idx-1],b=cheeks[idx],t=clamp((z-a[0])/(b[0]-a[0]));
      const f=i=>a[i]+(b[i]-a[i])*t;
      return [x,f(3)+f(2)*Math.sqrt(max(.027,1-(x/f(1))**2))+h,z];
    };
    const mark=(mesh,path,width,col,depth=.016)=>{
      let prev;
      for(const [x,z] of path){
        const v=face(x,z,depth);
        if(prev)mesh.stem(prev,v,width,width,col,M.flat,4);
        prev=v;
      }
    };
    const dot=(mesh,x,z,w,h,c,level=.02,count=9)=>{
      const ctr=face(x,z,level);
      for(let j=0;j<count;j++){
        const a=j*TAU/count,b=(j+1)*TAU/count;
        mesh.tri(ctr,face(x+w*cos(b),z+h*sin(b),level),face(x+w*cos(a),z+h*sin(a),level),c,M.flat);
      }
    };
    for(const s of [-1,1]){
      const x=s*(.175+.23*wide);
      if(mid){
        oval(head,world,s*(.444+wide),.064,-.185,.087,.105,.239,skin,M.flat,7,3);
        if(near)oval(head,world,s*(.457+wide),.141,-.178,.047,.041,.133,blush,M.flat,6,3);
        if(i===0||i===2)oval(head,world,s*(.458+wide),.094,-.389,.038,.038,.093,IVORY,M.metal,7,3);
        dot(head,s*.282,-.382,.065,.065,blush,.021);
      }
      const open=eyes[0],closed=eyes[1],heye=senior?.124:.165;
      dot(open,x,-.087,.103,heye+.042,hairShadow,.014,12);
      dot(open,x,-.114,.096,heye+.018,'#fff5de',.023,12);
      dot(open,x-s*.008,-.101,.066,heye,iris,.035,12);
      dot(open,x-s*.008,-.064,.047,.119,'#292732',.043,9);
      dot(open,x-.024,-.014,.023,.056,'#fffbe7',.051,8);
      if(mid){
        dot(open,x+.029,-.165,.011,.029,'#ede5c5',.054,6);
        mark(open,[[x-s*.098,-.06],[x-s*.064,.049],[x,.091],[x+s*.064,.042],[x+s*.101,.001],
          [x+s*.121,.042]],.0096,hairShadow,.043);
        mark(head,[[x-s*.093,.283],[x-s*.008,.313],[x+s*.061,.284],[x+s*.123,.198]],female?.011:.016,
          mix(hairShadow,skin,.15),.023);
      }
      mark(closed,[[x-s*.094,-.107],[x,-.16],[x+s*.099,-.072]],.016,hairShadow,.026);
      if(senior||i===3){
        const bridge=Array.from({length:15},(_,j)=>[x+.149*cos(TAU*j/14),-.091+.318*sin(TAU*j/14)]);
        mark(head,bridge,.012,i===3?SLATE:BRASS,.072);
      }
    }
    if(senior||i===3)mark(head,[[-.04,-.07],[0,-.032],[.041,-.071]],.012,BRASS,.074);
    mark(head,[[-.104,-.512],[-.055,-.552],[0,-.574],[.064,-.55],[.105,-.489]],.011,'#973d39',.02);
    if(near){
      turn(head,world,0,.385,-.313,[[-.034,.028,.024],[.021,.036,.049],[.101,.019,.016]],mix(skin,blush,.498),M.flat,7);
      mark(head,[[-.048,-.626],[0,-.643],[.046,-.621]],.0065,blush,.012);
      if(i===2||i===4)for(let j=0;j<3;j++)for(const s of [-1,1])dot(head,s*(.208+j*.038),-.347-.051*(j%2),.006,.016,'#c27f61',.014,6);
    }
    hairstyle(head,i,near,mid,hair,hairShadow,wide);
    const pack=q=>({p:new Float32Array(q.p),n:new Float32Array(q.n),c:new Float32Array(q.c),m:new Uint8Array(q.m)});
    return {torso:pack(torso),head:pack(head),eyes:eyes.map(pack),legs:legs.map(pack),arms:arms.map(pack),w,scale,neck};
  }

  function hairstyle(head,i,near,mid,hair,deep,wide){
    const n=near?24:mid?16:9;
    const streak=mix(hair,IVORY,.156),bob=i===0||i===7;
    const scalp=[];
    for(let j=0;j<6;j++){
      const k=j/5,ring=[];
      for(let h=0;h<n;h++){
        const a=TAU*h/n,front=smooth((sin(a)-.343)/.513);
        const ear=!bob&&i!==2&&i!==4?smooth((cos(a)**2-.728)/.264)*.813:0;
        const hem=-.794+front*1.22-(bob?.39:0)*(1-front)+.083*sin(a*4.2+i)+ear;
        const tip=1.137+.136*max(0,cos(a-.36))*(i===3||i===5?1:.21);
        const z=hem+(tip-hem)*k;
        const r=Math.sqrt(max(.011,1-Math.pow(max(0,z-.121)/(tip-.113),2)))+.026*sin(a*9+i)*(1-k);
        ring.push([(wide+.493)*r*cos(a),(.46+wide)*r*sin(a)-.062,z]);
      }
      scalp.push(ring);
    }
    loft(head,scalp,k=>k<2?deep:hair,M.flat,true);
    // 独立发绺在侧脸收细，额头保留较完整的眉眼。
    const lock=(x,z,y,w,h,drift,col,front=.019)=>{
      turn(head,world,x,y,z,[[0,.014,.015,.016,drift],[h*.27,w*.766,w*.591,front,drift*.52],
        [h*.57,w,w*.638,.024],[h*.871,w*.64,w*.586,-.061],[h,w*.26,.029,-.085]],col,M.flat,near?7:5);
    };
    if(mid&&i!==1&&i!==6&&i!==7){
      const pattern=i===2?[-.405,-.298,-.188,.041,.213,.348]:[-.33,-.206,-.078,.104,.242,.337];
      for(const [j,x] of pattern.entries()){
        const z=.397+.077*cos(i*2.3+5.1*j)-.217*(abs(x)>.31?1:0);
        const y=.369*Math.sqrt(max(.025,1-(x/.504)**2));
        lock(x,z,y,.119,.55+(j%2)*.094,i===4?.143:i===2?.044:-.117,j%3?hair:mix(streak,hair,.724));
      }
    }
    if(i===0||i===4||i===2){
      for(const s of [-1,1]){
        if(bob)for(let k=0;k<(near?5:3);k++){
          const t=k/(near?4:2);
          lock(s*(.44+.073*sin(PI*t)),-1.456+.171*sin(k*1.45),.146-.506*t,.147,
            1.815+.25*t,s*.054*cos(k),k%2?hair:deep);
        }
        lock(.41*s,-.484,.186,.074,1.033,.072*s,hair);
      }
    }
    if(i===2){
      for(const s of [-1,1]){
        const origin=s*.409;
        for(let j=0;j<6;j++){
          const q=1-j*.09;
          oval(head,world,origin+s*.054*sin(j*2.6),-.146+.07*j,-.53-.258*j,
            .132*q,.157*q,.291*q,hair,M.flat,near?9:6,3);
        }
        turn(head,world,origin,.229,-2.29,[[0,.062,.062],[.221,.118,.088],[.452,.063,.062]],hair,M.flat,7);
        oval(head,world,origin,.206,-1.923,.105,.098,.127,'#cb6953',M.cloth,7,3);
      }
      turn(head,world,0,-.029,.666,[[0,.824,.783],[.087,.791,.76],[.171,.54,.518],[.631,.509,.489],[.809,.42,.39]],
        '#e5b469',M.cloth,n);
      turn(head,world,0,-.029,.87,[[0,.544,.52],[.227,.529,.505]],'#a75543',M.cloth,n);
      if(mid){
        for(let j=0;j<5;j++)oval(head,world,.378+.085*cos(TAU*j/5),.349,.978+.209*sin(TAU*j/5),.078,.048,.171,IVORY,M.flat,6,3);
        oval(head,world,.378,.407,.978,.065,.04,.156,BRASS,M.flat,7,3);
      }
    }
    if(i===1){
      turn(head,world,0,-.047,.589,[[0,.522,.478],[.141,.512,.47],[.66,.515,.464],[.701,.57,.528]],IVORY,M.cloth,n);
      const n0=near?8:5;
      for(let j=0;j<n0;j++){
        const a=TAU*j/n0;
        oval(head,world,.333*cos(a),-.058+.301*sin(a),1.462+.07*sin(3*a+.48),
          .302,.313,.541,mix(IVORY,'#ffffff',(j%3)*.239),M.cloth,mid?8:5,mid?4:3);
      }
      if(near)for(const s of [-1,1]){
        turn(head,world,s*.08,.36,-.524,[[0,.021,.023,-.038,s*.047],[.081,.094,.051],[.162,.061,.029,.021,-s*.019]],deep,M.flat,7);
      }
    }
    if(i===4){
      turn(head,world,0,-.593,-.556,[[0,.078,.117,-.168],[.467,.156,.19,-.227],[.793,.186,.175,-.18],[1.06,.116,.161],[1.271,.088,.124]],deep,M.flat,8);
      oval(head,world,0,-.462,.603,.169,.121,.212,'#f29544',M.cloth,7,3);
    }
    if(i===6||i===9){
      const hat=i===9?'#e87d37':'#366890';
      turn(head,world,0,-.041,.515,[[0,.527,.486],[.22,.527,.496],[.47,.464,.428],[.701,.349,.34],[.81,.124,.118]],hat,M.cloth,n);
      oval(head,world,0,.39,.557, .458,.366,.113,i===9?'#cf6634':'#315573',M.cloth,mid?11:6,3);
      disc(head,world,0,.461,.946,.088,.212,'#edb84f',M.flat,8);
    }
    if(i===8){
      turn(head,world,.047,-.016,.678,[[0,.5,.431],[.126,.566,.49,.036],[.29,.583,.572,0,.051],
        [.549,.51,.488,.009,.054],[.718,.272,.271]],'#e7bf6f',M.cloth,n);
      oval(head,world,.042,-.032,1.435,.061,.059,.115,WALNUT,M.cloth,7,3);
      for(const s of [-1,1])lock(.421*s,-.904,.117,.135,1.314,-.051*s,hair);
    }
    if(i===7){
      oval(head,world,0,-.445,1.042,.34,.287,.524,hair,M.flat,mid?10:6,mid?5:3);
      for(let j=0;j<(mid?11:6);j++){
        const a=TAU*j/(mid?11:6);
        oval(head,world,.404*cos(a),-.056+.381*sin(a),.718+.132*cos(3*a),
          .155,.149,.318,j%2?hair:streak,M.flat,mid?8:5,3);
      }
    }
    if(near&&i===3){
      tube(head,world,[.436,.102,-.133],[.523,-.173,.577],.029,.035,'#e2a14c',M.plank,6);
      tube(head,world,[.523,-.173,.577],[.546,-.208,.679],.035,.002,'#ffe5b1',M.plank,6);
    }
  }
  // 关节在真实米制下旋转，避免压扁的切面和左右摆动时的手脚拉长。
  function stamp(m,g,p,yaw,pitch,scale){
    const sy=sin(yaw),cy=cos(yaw),sp=sin(pitch),cp=cos(pitch);
    const ox=p[0],oy=p[1],oz=p[2],pk=32*m.pick;
    const {p:q,n,c,m:a}=g;
    for(let j=0,i=0;j<q.length;j+=3,i++){
      const x=q[j],y=q[j+1]*cp-q[j+2]*(.40813*sp),z=q[j+1]*(2.45*sp)+q[j+2]*cp;
      const u=n[j],v=n[j+1]*cp-n[j+2]*sp,h=n[j+1]*sp+n[j+2]*cp;
      m.p.push(ox+scale*(sy*x+cy*y),oy+scale*(sy*y-cy*x),oz+scale*z);
      m.n.push(sy*u+cy*v,sy*v-cy*u,h);
      m.c.push(c[j],c[j+1],c[j+2]);m.m.push(a[i]+pk);m.w.push(0);
    }
  }
  function inhabitant(m,i,p,o){
    const t=o.t??0,dist=o.player?hypot(p.u-o.player.u,p.v-o.player.v):33;
    const staff=p.pk<7410,quality=dist<5.76?2:dist<11.4?1:0,key=i+quality*10;
    if(staff&&o.player&&dist>8.73){
      const s=sites[i];
      if((o.player.u-s.cx)*s.dx+(o.player.v-s.cy)*s.dy<-.312)return;
    }
    const rig=outfits.get(key)||clothBuild(i,quality);
    outfits.set(key,rig);
    const {scale,w}=rig;
    const wave=.57*sin(t*2.46+i*2.64)+.43*cos(t*1.532+i);
    const stride=p.step||0,phase=(t*(i===6?5.657:4.488)+i*1.014);
    const advance=stride*sin(phase),sway=stride*cos(phase);
    const y=p.yaw+.021*advance;
    const stampAt=(x,v,z)=>[p.u+scale*(sin(y)*x+cos(y)*v),p.v+scale*(sin(y)*v-cos(y)*x),p.z+scale*z];
    let look=.103*sin(t*.723+i*2.19);
    if(o.player&&dist<5.92){
      const heading=Math.atan2(o.player.v-p.v,o.player.u-p.u)-y;
      look+=max(-.48,min(.48,Math.atan2(sin(heading),cos(heading))))*smooth((5.92-dist)/2.761);
    }
    const swing=i===6?.349:.257,legs=swing*advance;
    const lift=3.053*(cos(legs)-1),breath=.029*wave;
    m.pk(p.pk);
    stamp(m,rig.torso,stampAt(0,0,lift+breath),y,.005*wave,scale);
    const headAt=stampAt(.012*sway,.032,6.627+lift+breath);
    const angle=y+look,pitch=-.061+.031*sin(t*1.33+i*.893)-.009*sway;
    stamp(m,rig.head,headAt,angle,pitch,scale);
    const closed=(t*.937+i*.714)%3.761<.114;
    stamp(m,rig.eyes[closed?1:0],headAt,angle,pitch,scale);
    for(let j=0;j<2;j++){
      const s=j?1:-1,shoulder=.421+w;
      if(!staff)stamp(m,rig.legs[j],stampAt(s*.165,0,3.053+lift+max(0,s*sway)*.246),y,s*legs,scale);
      let reach=staff?.335+.146*sin(i*2.524+t*1.8+s*.67):-.377*s*advance+.11;
      if(staff&&s>0&&dist<5.84){
        const hello=smooth((5.84-dist)/2.1)*smooth((sin(t*1.08+i*1.893)-.65)/.31);
        reach+=hello*(1.206+.22*sin(t*12));
      }
      stamp(m,rig.arms[j],stampAt(s*shoulder,.015,5.095+lift+breath),y,reach,scale);
    }
    m.pk(0);
  }
  function community(m,o){
    for(const [i,s] of sites.entries()){
      const staff=PP.METRO?.staffed?PP.METRO.staffed(s.id):true;
      if(!staff)continue;
      const [u,v,z]=s.pt(0,-2.158,0);
      inhabitant(m,i,{u,v,z,pk:s.pk,yaw:Math.atan2(s.dy,s.dx)},o);
    }
    const actors=people(o.t,undefined,o.player);
    for(const p of actors)inhabitant(m,p.style,p,o);
  }

  // 商品的形状、器具和包装要让人隔着街也知道这里经营什么。
  function fruitBox(m,f,x,y,z,index,stocked=true){
    const crate='#aa744f',raw='#d7ac6d';
    box(m,f,x-.451,y-.482,z,x+.452,y+.475,z+.133,crate,M.plank);
    for(const s of [-1,1])for(const t of [-1,1])
      box(m,f,x+s*.443-.032,y+t*.456-.041,z,x+s*.443+.032,y+t*.456+.041,z+.663,raw,M.plank);
    for(const s of [-1,1])for(let k=0;k<2;k++){
      const a=z+.086+k*.277;
      box(m,f,x-.446,y+s*.461-.021,a,x+.446,y+s*.461+.021,a+.185,crate,M.plank);
      box(m,f,x+s*.446-.023,y-.438,a,x+s*.446+.023,y+.438,a+.19,raw,M.plank);
    }
    if(!stocked)return;
    const col=['#d7573a','#eca94b','#92af54','#fff2cc','#e9783a','#cc6947'][index%6];
    for(let j=0;j<8;j++){
      const u=x+(j%3-1)*.269+.034*random(index,j),v=y+(ir(j/3)-1)*.26;
      const h=z+.491+.237*random(j,index),c=mix(col,IVORY,.179*random(j,15));
      if(index%6===4){
        turn(m,f,u,v,h,[[-.37,.049,.047],[.317,.121,.11],[.367,.084,.083]],c,M.flat,5);
      }else{
        oval(m,f,u,v,h,.153,.144,index%6===3?.451:.324,c,M.flat,6,3);
      }
      if(j%2===1&&index%6!==3){
        const p=f(u,v,h+.274);m.leaf(p,index+j,.362,.205,'#619147',.53);
      }
    }
  }
  function dairy(m,f,x,y,z,j){
    turn(m,f,x,y,z,[[0,.159],[.065,.173],[.803,.173],[1.063,.102],[1.262,.091]],IVORY,M.plaster,7);
    spire(m,f,x,y,z+1.176,z+1.331,.119,.12,j%3?TEAL:BRASS,M.metal,6);
    spire(m,f,x,y,z+.271,z+.651,.181,.181,j%3?'#749eba':'#cb8254',M.flat,7);
  }
  function pastry(m,f,x,y,z,j){
    const crust=['#c27838','#d29144','#d9a460','#ac632e'][j%4],cream='#f9d893';
    if(j%3===0){
      const p=side=>[x+side*.18,y+.09,z+.099];
      for(const s of [-1,1]){
        tube(m,f,p(s),[x+s*.254,y-.079,z+.051],.095,.052,crust,M.flat,5);
        tube(m,f,p(s),[x+s*.081,y+.136,z+.194],.112,.135,'#d58c46',M.flat,6);
      }
      oval(m,f,x,y+.142,z+.176,.143,.152,.343,crust,M.flat,6,3);
    }else if(j%3===1){
      oval(m,f,x,y,z+.22,.243,.206,.383,crust,M.flat,8,4);
      for(let k=-1;k<=1;k++)
        tube(m,f,[x-.088+k*.085,y+.094,z+.502-abs(k)*.054],[x-.026+k*.085,y-.103,z+.495-.038*abs(k)],.016,.018,cream,M.flat,4);
    }else{
      turn(m,f,x,y,z,[[0,.18,.17],[.477,.195,.147],[.724,.204,.171],[.841,.158,.13]],cream,M.flat,7);
      for(let k=0;k<3;k++)oval(m,f,x-.145+.154*k,y,z+.742,.125,.167,.264,crust,M.flat,6,3);
    }
  }
  function bag(m,f,x,y,z,k,coffee=false){
    const col=coffee?['#8f442a','#e5c695','#33566a'][k%3]:['#edf1d5','#dba568','#638255'][k%3];
    turn(m,f,x,y,z,[[0,.19,.139],[.126,.246,.181],[.918,.229,.142],[1.207,.203,.049],[1.355,.228,.039]],col,M.cloth,6);
    box(m,f,x-.213,y-.008,z+1.247,x+.235,y+.066,z+1.368,mix(col,SLATE,.28));
    disc(m,f,x,y+.177,z+.657,.116,.271,IVORY,M.flat,8);
    if(coffee)disc(m,f,x,y+.186,z+.658,.059,.177,'#8a5732',M.flat,7);
    else m.leaf(f(x-.038,y+.181,z+.558),.14,1.113,.18,'#6fa26c',.55);
  }
  function bloom(m,f,x,y,z,i,e=1){
    const clay=i%4===1?'#68a6a0':i%4===2?'#cf9158':'#af674a';
    turn(m,f,x,y,z,[[0,.176*e],[.56*e,.278*e],[.62*e,.291*e]],clay,M.plaster,7);
    spire(m,f,x,y,z+.533*e,z+.679*e,.316*e,.31*e,clay,M.plaster,7);
    spire(m,f,x,y,z+.678*e,z+.69*e,.28*e,.28*e,'#5e4936',M.soil,7);
    const p=f(x,y,z+.688*e);
    for(let k=0;k<7;k++){
      const a=k*2.398+i;
      const col=k%2?'#538763':'#7f9f55';
      m.leaf(p,a,.658+(k%3)*.356,e*(.411+.268*random(i,k)),col,.428);
    }
    if(i%3===0)return;
    const h=z+(1.51+.38*random(x,i))*e;
    tube(m,f,[x,y,z+.686*e],[x+.091*e,y+.053*e,h],.014*e,.01*e,'#577b40',M.flat,4);
    const petals=['#cb6a66','#fff5d7','#f49e68','#d48ba6'][i%4];
    const q=f(x+.091*e,y+.053*e,h);
    for(let k=0;k<6;k++){
      const a=k*PI/3;
      m.leaf(q,a,.363,.207*e,petals,.72);
    }
    m.ball(...q,.069*e,.167*e,GOLD,M.flat,3,6);
  }
  function spool(m,f,x,y,z,c,r=.187,h=.83){
    spire(m,f,x,y,z,z+.086,r+.028,r+.029,PEARL,M.plank,7);
    spire(m,f,x,y,z+.082,z+h-.082,r,r,c,M.cloth,7);
    for(let i=0;i<3;i++){
      const left=z+h*(.275+.134*i);
      spire(m,f,x,y,left,left+.026,r+.006,r+.006,mix(c,IVORY,.245),M.flat,7);
    }
    spire(m,f,x,y,z+h-.079,z+h,r+.018,r+.017,PEARL,M.plank,7);
    spire(m,f,x,y,z+h,z+h+.047,r*.41,r*.41,DARK,M.plank,6);
  }
  function parcel(m,f,x,y,z,w,d,e,j){
    const c=['#a76a42','#d0a26f','#c28554','#b79366'][j%4];
    box(m,f,x-w,y-d,z,x+w,y+d,z+e,c,M.plaster);
    box(m,f,x-.056,y-d-.003,z,x+.056,y+d+.005,z+e+.003,PEARL,M.cloth);
    box(m,f,x-w-.003,y-.039,z,x+w+.003,y+.043,z+e+.006,SAND,M.cloth);
    if(w>.198)quad(m,f,x-w+.028,y+d+.009,z+e*.33,x-.07,y+d+.009,z+e*.81,IVORY);
  }
  function kit(m,f,x,y,z,i,main){
    const c=[STEEL,'#548f92','#cf9058',PEARL][i%4];
    box(m,f,x-.36,y-.305,z,x+.36,y+.303,z+.713,c,M.plaster);
    box(m,f,x-.386,y-.32,z+.654,x+.383,y+.326,z+.791,mix(c,SLATE,.3),M.metal);
    box(m,f,x-.169,y+.301,z+.354,x+.184,y+.319,z+.548,IVORY);
    if(main)strip(m,f,[[x-.248,y,z+.787],[x-.248,y,z+1.06],[x+.245,y,z+1.06],[x+.245,y,z+.782]],.036,BRASS);
  }
  function book(m,f,x,y,z,i,office=false){
    const c=office?[STEEL,'#507e89','#dfb170','#649d9e',WALNUT]:['#4b8478','#ad5442','#d4ad5c','#345469',TEAL];
    const high=.874+.469*random(y,i);
    box(m,f,x-.217,y-.083,z,x+.217,y+.078,z+high,c[i%5],M.cloth,PEARL);
    for(const s of [-1,1]){
      const u=x+.218*s;
      quad(m,f,u,y-.071,z+.278,u,y+.067,z+high-.126,office?IVORY:BRASS,M.flat);
    }
  }
  function freshCounter(m,s){
    const {pt:f,d,w}=s;
    // 金属秤盘和机械指针。右侧留给自助终端和取货。
    const x=-1.563,y=-.582;
    roundBox(m,f,x,y,4.305,.588,.433,.649,.135,'#48867d',M.metal,2);
    spire(m,f,x,y,4.947,5.371,.132,.118,DARK);
    spire(m,f,x,y,5.369,5.536,.424,.55,STEEL,M.metal,20);
    spire(m,f,x,y,5.523,5.566,.554,.544,PEARL,M.metal,20);
    disc(m,f,x,y+.438,4.837,.269,.635,BRASS,M.metal,32);
    disc(m,f,x,y+.447,4.837,.238,.569,'#fdf3d8',M.flat,32);
    for(let j=0;j<=24;j++){
      const a=(j/24-.5)*PI*1.363,t=sin(a),h=cos(a)*2.45;
      const r=j%3===0?.154:.191;
      tube(m,f,[x+.225*t,y+.459,4.837+.216*h],[x+r*t,y+.459,4.837+r*h],.0065,.0065,SLATE,M.metal,3);
    }
    tube(m,f,[x,y+.468,4.838],[x+.125,y+.469,5.241],.017,.009,'#bb4e37',M.metal,5);
    disc(m,f,x,y+.48,4.837,.031,.075,SLATE,M.metal,8);
    for(let j=0;j<3;j++){
      const angle=TAU*(j+.21)/3;
      const u=x+.241*cos(angle),v=y+.216*sin(angle),k=j===0;
      const color=k?'#b4c852':j===1?'#eaad4c':'#df5b44';
      turn(m,f,u,v,5.568,[[0,.046],[.057,.123],[.237,.186],[.462,.209],[.67,.178],
        [.787,.124],[.832,.07],[.776,.024]],h=>mix(color,h<3?'#943e37':'#ffe391',h<3?.143:.13),M.flat,14);
      tube(m,f,[u,v,6.313],[u+.042,v+.026,6.544],.014,.011,WALNUT,M.flat,5);
      const q=f(u+.028,v+.018,6.458);
      m.leaf(q,angle,.286,.221,k?'#4e8551':'#567642',.042);
      if(j===2)for(let n=0;n<4;n++)m.leaf(f(u,v,6.389),n*PI*.5,.1,.143,'#557645',.033);
    }
    for(const side of [-1,1]){
      const u=side*(w-.697);
      for(let j=0;j<4;j++){
        const v=j*-1.12+1.036;
        fruitBox(m,f,u,v,3.017,j+(side<0?2:0));
        if(side<0)for(const xo of [-.208,.207])for(const yo of [-.24,.236])dairy(m,f,u+xo,v+yo,5.785,j);
        else fruitBox(m,f,u,v,5.79,j+1);
      }
      const window=side*(w+1.086)*.5;
      for(let j=0;j<2;j++){
        const xx=window+(j-.5)*.947;
        fruitBox(m,f,xx,d-.762,2.946,2*j+(side<0?0:1));
        fruitBox(m,f,xx,d-1.648,3.598,2*j+(side<0?1:2));
      }
    }
  }
  function breadCounter(m,s){
    const {pt:f,w,d}=s;
    const x=-1.535;
    roundBox(m,f,x,-.644,4.305,.973,.519,.166,.092,BRASS,M.metal);
    for(const z of [4.498,5.485]){
      for(let j=0;j<3;j++)pastry(m,f,x-.591+.564*j,-.589,z,j+(z>5?3:1));
    }
    for(const u of [x-.943,x+.943])for(const y of [-1.113,-.156])
      spire(m,f,u,y,4.457,6.869,.037,.036,BRASS,M.metal,5);
    for(const z of [5.413,6.706]){
      box(m,f,x-.976,-1.138,z,x+.973,-.148,z+.066,SAND,M.metal);
      patch(m,f,x-.874,-1.119,x+.912,-.201,z+.067,GLASS,M.glass);
    }
    quad(m,f,x-.943,-.142,4.428,x+.943,-.142,6.723,GLASS,M.glass);
    for(const side of [-1,1]){
      const u=side*(w-.708);
      for(let j=0;j<8;j++){
        const v=1.267-j*.563;
        if(side<0){
          bag(m,f,u,v,3.01,j,true);
          pastry(m,f,u,v,5.794,j%3);
        }else{
          pastry(m,f,u,v,3.018,j+2);
          const c=['#c2905e','#6c4b39','#417973'][j%3];
          turn(m,f,u,v,5.79,[[0,.195],[.086,.241],[.889,.241],[1.085,.178]],c,M.plaster,7);
          spire(m,f,u,v,6.87,7.056,.241,.243,BRASS,M.metal,7);
        }
      }
      for(let k=0;k<4;k++){
        const u0=(w+1.096)*.5*side+(k%2-.5)*.795;
        pastry(m,f,u0,d-.619-ir(k/2)*.679,2.949+ir(k/2)*.652,k+1);
      }
      // 看得见炉内烤盘的壁炉。
      const q=side*(w-1.395);
      box(m,f,q-.713,-d+.39,3.906,q+.712,-d+.579,8.984,SLATE,M.metal);
      for(let j=0;j<3;j++){
        const a=4.359+j*1.467;
        box(m,f,q-.608,-d+.58,a,q+.598,-d+.625,a+.898,'#a76435',M.metal);
        quad(m,f,q-.53,-d+.626,a+.09,q+.514,-d+.626,a+.59,'#ffac63',M.glow);
        tube(m,f,[q-.397,-d+.652,a+.783],[q+.393,-d+.652,a+.783],.041,.041,BRASS);
      }
    }
  }
  function flowerCounter(m,s){
    const {pt:f,w,d}=s;
    bloom(m,f,-1.95,-.69,4.31,1,1.48);
    const q=-.997;
    turn(m,f,q,-.58,4.324,[[0,.229],[.059,.279],[.791,.266],[.894,.218]],TEAL,M.metal,8);
    tube(m,f,[q+.196,-.616,4.597],[q+.532,-.611,5.275],.107,.044,TEAL);
    tube(m,f,[q+.5,-.615,5.218],[q+.566,-.615,5.383],.046,.102,BRASS);
    strip(m,f,[[q-.239,-.593,5.005],[q-.429,-.614,4.989],[q-.46,-.601,4.667],[q-.228,-.585,4.513]],.035,BRASS);
    for(const side of [-1,1]){
      const u=side*(w-.679);
      for(let j=0;j<5;j++){
        const v=1.101-j*.75;
        bloom(m,f,u,v,3.011,j+1,1.023);
        if(side<0)bag(m,f,u,v,5.794,j);
        else bloom(m,f,u,v,5.796,j+3,.94);
      }
      for(let j=0;j<3;j++){
        const pos=side*(w+1.048)*.5+(j-1)*.596;
        bloom(m,f,pos,d-.596,2.942,j+(side<0?0:2),.883);
        bloom(m,f,pos,d-1.393,3.598,j+(side<0?1:3),1.018);
      }
      const u1=side*(w-1.01);
      for(const a of [0,2.094,4.189])
        tube(m,f,[u1,1.822,11.52],[u1+.425*cos(a),1.822+.425*sin(a),7.677],.011,.011,STEEL,M.metal,4);
      bloom(m,f,u1,1.822,7.468,0,1.441);
      for(let j=0;j<4;j++){
        const q=1.833+j*1.467;
        let a=f(u1+.404*cos(q),1.822+.398*sin(q),8.341);
        for(let k=0;k<4+(j%2);k++){
          const b=[a[0]+.045*cos(q+k),a[1]+.052*sin(q-k),a[2]-.373];
          m.stem(a,b,.012,.011,'#4c814d',M.leaf,4);
          m.leaf(b,q+k*.673,-.683,.266,k%2?'#60904a':'#7ca658',.512);
          a=b;
        }
      }
    }
  }
  function craftCounter(m,s){
    const {pt:f,w,d}=s,cloth=['#356898','#be6553','#5a926f','#e8c68c','#8aaac6'];
    const x=-1.526,y=-.664;
    // 珐琅缝纫机，针杆、压脚、飞轮和轴上的线卷。
    roundBox(m,f,x,y,4.308,.943,.411,.167,.092,STEEL,M.metal,2);
    roundBox(m,f,x-.606,y,4.47,.217,.21,1.646,.119,'#327675',M.metal,2);
    roundBox(m,f,x-.185,y,5.879,.609,.213,.637,.167,'#327675',M.metal,3);
    spire(m,f,x+.315,y,5.391,6.196,.102,.159,TEAL,M.metal,6);
    spire(m,f,x+.315,y,4.524,5.429,.018,.018,STEEL,M.metal,5);
    patch(m,f,x+.129,y-.214,x+.797,y+.318,4.492,cloth[1],M.cloth);
    disc(m,f,x-.571,y+.22,5.596,.164,.395,BRASS,M.metal,12);
    disc(m,f,x-.571,y+.235,5.596,.089,.204,SLATE,M.metal,9);
    spool(m,f,x-.421,y,6.513,cloth[4],.122,.473);
    for(const side of [-1,1]){
      const u=side*(w-.679);
      for(let j=0;j<7;j++){
        const v=1.212-j*.667;
        if(side===1){
          for(let k=0;k<3;k++)box(m,f,u-.379,v-.248,3.012+k*.412,u+.38,v+.241,3.392+k*.412,cloth[(j+k*2)%5],M.cloth);
          spool(m,f,u,v,5.796,cloth[(j+1)%5],.206,.964);
        }else{
          spool(m,f,u,v,3.021,cloth[j%5],.212,1.204);
          const c=mix(PEARL,WALNUT,j/9);
          box(m,f,u-.35,v-.23,5.8,u+.353,v+.234,6.686,c,M.plank);
          box(m,f,u-.448,v-.068,6.241,u-.352,v+.062,6.421,BRASS,M.metal);
        }
      }
      const u0=(w+1.051)*.5*side;
      for(let j=0;j<4;j++){
        const xx=u0+(j-1.5)*.399,z=2.947;
        const c=cloth[(j+(side===1?0:2))%5];
        turn(m,f,xx,d-.898,z,[[0,.184],[1.518+.631*random(j,side),.186]],c,M.cloth,8);
        spire(m,f,xx,d-.898,z+.415,z+.768,.193,.19,IVORY,M.flat,6);
      }
      const u1=side*(w-1.073);
      for(let j=0;j<3;j++){
        const dx=u1+(j-1)*.318;
        box(m,f,dx-.137,-d+.533,3.538+.582*random(j,side),dx+.14,-d+.588,9.783,cloth[j+1],M.cloth);
        box(m,f,dx-.15,-d+.54,8.524,dx+.14,-d+.601,8.724,PEARL,M.cloth);
      }
    }
  }
  function harbourCounter(m,s){
    const {pt:f,w,d}=s;
    // 周转箱与浮漂分两架，靠近柜台能辨认透明活饵缸。
    const x=-1.632;
    box(m,f,x-.701,-1.168,4.31,x+.7,-.184,4.517,DARK,M.metal);
    box(m,f,x-.671,-1.137,4.524,x+.676,-.213,5.892,'#71bdc3',M.glass);
    box(m,f,x-.712,-1.162,5.874,x+.714,-.184,6.064,TEAL,M.metal);
    for(let j=0;j<25;j++){
      const u=x-.557+(j%8)*.157,y=-.321-.274*ir(j/8);
      oval(m,f,u,y,4.563,.099,.112,.093,j%2?'#a87c56':'#ddc286',M.flat,6,3);
    }
    for(const side of [-1,1]){
      const u=x+.503*side,y=-.735;
      for(let j=0;j<6;j++)m.leaf(f(u,y,4.669+.108*j),j*2.398,1.042,.251,j%2?'#89ac61':'#589a69',.072);
    }
    for(const u of [x-.678,x+.679])spire(m,f,u,-.217,4.457,5.917,.033,.027,BRASS,M.metal,6);
    for(const side of [-1,1]){
      const u=side*(w-.688);
      for(let j=0;j<5;j++){
        const v=1.152-j*.904;
        if(side<0)kit(m,f,u,v,3.013,j,true);
        else parcel(m,f,u,v,3.013,.317,.365,1.136+.25*random(j,50),j);
        if(side<0){
          spire(m,f,u,v,5.791,6.034,.206,.247,'#d9a872',M.plank,6);
          spire(m,f,u,v,6.002,6.842,.037,.038,STEEL,M.metal,5);
          oval(m,f,u,v,6.844,.108,.107,.348,j%2?'#d5634e':'#d59733',M.flat,7,3);
          spire(m,f,u,v,7.169,7.457,.036,.028,PEARL,M.metal,5);
        }else kit(m,f,u,v,5.798,j+1,false);
      }
      for(let j=0;j<2;j++){
        const u=(w+1.067)*.5*side+(j-.5)*.81;
        parcel(m,f,u,d-.787,2.939,.366,.359,.916,j+2);
        parcel(m,f,u,d-1.583,3.61,.361,.351,1.043,j+3);
      }
      const ux=(w-1.355)*side;
      for(let i0=0;i0<3;i0++){
        const x0=ux+(i0-1)*.238;
        tube(m,f,[x0,-d+.577,2.26],[x0+.16*side,-d+.543,9.575],.034,.012,DARK,M.metal,5);
        tube(m,f,[x0,-d+.577,2.27],[x0+.038*side,-d+.575,3.956],.059,.048,BRASS,M.metal,5);
        disc(m,f,x0,-d+.669,4.169,.126,.319,STEEL,M.metal,8);
      }
    }
  }
  function civicCounter(m,s){
    const {pt:f,w,d}=s;
    for(const side of [-1,1]){
      const u=side*(w-.675);
      for(let j=0;j<17;j++){
        const v=1.423-j*.294;
        book(m,f,u,v,3.018,j,true);
        if(j%4===0)kit(m,f,u,v,5.793,j,false);
        else if(j%4===2)book(m,f,u,v,5.794,j);
      }
      const ux=(w+1.073)*.5*side;
      // 城区沙盘。每一户的屋面颜色和城市勘测点都来自同一数据。
      const model=(x,y)=>[ux+(x-22)*.064,d-1.452+(y-22)*.039];
      box(m,f,ux-.956,d-2.034,3.576,ux+.96,d-.469,3.828,'#6f945e',M.grass);
      box(m,f,ux-.084,d-2.029,3.829,ux+.119,d-.468,3.857,SLATE,M.flat);
      for(const b of sites){
        const [x,y]=model(b.cx,b.cy),top=4.14+(b.id==='civic'?1.23:b.id==='market'?.765:.267);
        box(m,f,x-.181,y-.134,3.823,x+.177,y+.134,top,PEARL,M.plaster,palettes[b.pk-7400][0]);
      }
      const ux1=side*(w-1.251);
      box(m,f,ux1-.733,-d+.42,3.862,ux1+.731,-d+.677,8.916,WALNUT,M.plank);
      quad(m,f,ux1-.652,-d+.68,4.148,ux1+.663,-d+.68,8.721,IVORY);
      for(let j=0;j<9;j++){
        const z=4.449+j*.428;
        quad(m,f,ux1-.452,-d+.696,z,ux1+.13+.365*random(j,side),-d+.696,z+.097,j%3===2?TEAL:SLATE);
      }
    }
  }
  function goods(m,s){
    const {w,d,pt:f,pk}=s,i=pk-7400;
    m.pk(pk);
    for(const side of [-1,1]){
      const x=(w+1.066)*.5*side;
      box(m,f,x-.983,d-2.084,.064,x+.986,d-.293,2.913,palettes[i][0],M.plank,SAND);
      box(m,f,x-.977,d-2.077,2.917,x+.983,d-.292,2.941,PEARL);
      box(m,f,x-.951,d-2.057,2.942,x+.954,d-1.242,3.591,palettes[i][2],M.plank,PEARL);
      const dx=side*(w-.613);
      for(const a of [-1.447,.677]){
        box(m,f,dx-.433,a-.309,8.472,dx+.382,a+.308,8.546,PEARL);
      }
      // 橱窗脚下黄铜铭牌。
      quad(m,f,x-.444,d-.267,1.806,x+.45,d-.267,2.58,palettes[i][2]);
      for(let j=0;j<2;j++)quad(m,f,x-.328,d-.252,2.006+j*.29,x+.231-.136*j,d-.252,2.118+j*.29,IVORY);
    }
    [freshCounter,breadCounter,flowerCounter,craftCounter,harbourCounter,civicCounter][i](m,s);
    m.pk(0);
  }

  // 三片鱼群只在各自的深水槽洄游，保留浅水上下岸、船底和桥桩之间的净空。
  const schools=[
    ['mackerel',42.17,13.12,2.13,2.36,.38,5,.54],
    ['silvercod',45.43,22.16,1.15,4.6,-.235,4,.72],
    ['snapper',44.19,31.96,.74,2.94,.29,4,.54]
  ];
  function fishPose(t){
    const fish=[];
    for(let k=0;k<schools.length;k++){
      const [species,x,y,rx,ry,pace,count,scale]=schools[k];
      for(let j=0;j<count;j++){
        const a=pace*t+j*.432+.13*sin(.72*t+j*1.43)+k*1.13;
        const r=rx+(j%2?-.27:.21)+.094*sin(t*.811+j*1.95);
        const u=x+cos(a)*r,v=y+sin(a)*(ry+.15*cos(j*1.83));
        const z=-1.93-.304*j+.39*sin(t*.871+j*1.72)+.48*cos(t*.364+k*2.31);
        const yaw=Math.atan2(pace*ry*cos(a),-pace*r*sin(a));
        const size=scale*(.87+.14*sin(j*1.4+k*2));
        fish.push({u,v,z,yaw,species,size,pitch:.075*cos(t*.871+j*1.72),phase:t*6.91+j*1.68});
      }
    }
    return fish;
  }
  function shoal(m,o){
    const q=o.player;
    if(!PP.AQUA||q&&q.u<31.3)return;
    for(const p of fishPose(o.t??0)){
      const dist=q?hypot(p.u-q.u,p.v-q.v):8;
      if(dist>10.73)continue;
      PP.AQUA.put(m,p.species,p.u,p.v,p.z,p.yaw,p.size,
        {pitch:p.pitch,lod:dist<3.24?1:0,phase:p.phase,wag:.164});
    }
  }
  function tidalBeds(m){
    // 透明浅海可辨卵石、海草和稚贝，给主航线留通道。
    const sw=m.sway;
    m.sway=.001;
    for(const [i,[x,y,e]] of [
      [39.34,8.91,.74],[42.96,8.35,.5],[39.78,12.45,.37],[41.6,16.5,.79],
      [45.89,14.83,.68],[47.47,19.27,.86],[39.27,20.11,.57],[39.79,25.24,.72],
      [46.7,26.87,.58],[45.89,29.56,.71],[43.57,34.63,.5],[42.72,37.39,.41],
      [41.94,32.75,.78],[40.96,29.92,.62],[44.09,23.92,.33],[42,10.2,.51]
    ].entries()){
      const col=mix('#465968','#909994',random(x,i));
      const base=floor(x,y);
      for(let j=0;j<4;j++){
        const r=e*(.97-j*.17),a=2.38*j+i*.43,u=x+cos(a)*e*j*.44,v=y+sin(a)*e*j*.44;
        m.blob(u,v,floor(u,v)-.085,r,r*(1.67+.81*random(j,i)),mix(col,'#646055',j*.089),M.rock,i+3*j,3,7);
      }
      for(let j=0;j<19;j++){
        const a=i*.6+j*2.4,b=.18+random(j,i+11)*.92;
        const w=e*cos(a)*1.63*b,d=e*sin(a)*1.53*b,root=floor(x+w,y+d);
        const h=min(-root-1.36,e*(1.39+random(j,i)*2.98));
        if(h<.45)continue;
        const a0=a+random(i,j)*1.18;
        const color=mix(j%5===0?'#a36042':'#1f6661',j%5===0?'#dba35b':'#adb853',random(i,j)*.8);
        m.sway=.178;
        let l,r;
        for(let k=0;k<5;k++){
          const t=k/4,f=sin(t*5.86+j);
          const u=x+w+t*(w*.79+.06)+.064*f,v=y+d+t*d*.53-.054*f;
          const z=root-.146+h*t,rr=(.051+.042*sin(PI*t))*(1-t**5*.84);
          const dx=rr*cos(a0+t*1.1),dy=rr*sin(a0+t*1.1);
          const ll=[u-dx,v-dy,z],rr0=[u+dx,v+dy,z];
          if(k)m.quad(l,r,rr0,ll,mix(color,'#c7ca76',.214*t),M.leaf);
          l=ll;r=rr0;
        }
      }
      m.sway=.001;
      if(i%2===0){
        const f=at(x,y,base+e*1.21,i);
        for(let j=0;j<4;j++){
          const b=(j-1.4)*.59;
          const v=at(...f(.176*sin(b),.181*cos(b),-.091*j),-b+i);
          turn(m,v,0,0,0,[[0,.041,.09],[.154,.093,.157],[.432,.081,.143],[.612,.024,.047]],
              mix('#4e4060','#9597a6',j*.16),M.flat,5);
        }
      }
    }
    // 黄黑浮标划分航道，沿靠海一侧的暗礁分布，均在游泳边界外。
    for(const [x,y] of [[47.09,10.84],[51.06,16.31],[51.14,27.52],[47.4,34.87]]){
      m.cyl(x,y,-1.15,.23,.198,.259,SLATE,M.metal,10);
      m.cyl(x,y,.23,.68,.252,.168,'#e88535',M.metal,10);
      m.cyl(x,y,.68,1.31,.099,.093,IVORY,M.flat,9);
      m.cyl(x,y,1.31,1.54,.126,.093,'#ffb45c',M.glow,9);
    }
    m.sway=sw;
  }

  // 迎宾街留视线，树冠在行人眼高以上。后街与风口林地保留较野的偏冠和落叶。
  const grove=[
    [18.56,39.81,1.09],[29.77,41.99,1.17],[18.36,24.65,.823],[18.16,18.84,.765],
    [30.63,12.13,.831],[32.14,7.13,1.12],[15.62,5.55,.742],[9.426,7.087,.86],
    [9.07,13.81,.93],[5.72,11.11,1.12],[2.51,16.31,.88],[5.39,18.17,1.21],
    [4.49,24.91,1.19],[6.87,28.01,.82],[5.88,32.71,1.29],[8.78,35.78,.97],
    [12.1,39.85,1.12],[15.16,41.57,.91],[32.62,41.01,.95],[31.71,43.83,.86]
  ];
  function arboretum(m,o){
    const trees=[],winter=o.snow||o.season==='winter',spring=o.season==='spring',autumn=o.season==='autumn';
    const sw=m.sway;
    for(const [i,[x,y,s]] of grove.entries()){
      const sparse=i>=5&&i<=15,key=i*99+3,R=n=>random(key,n),z=floor(x,y),bark=i%3===1?'#816252':'#745040';
      const bloom=i%4===1||i%4===2;
      const leaves=winter?(bloom?['#607475','#d6e6e7','#fffbf1']:['#38595a','#547879','#c6dcd4']):
        autumn?(bloom?['#a04635','#ea753c','#ffaf62']:['#8f612f','#db9a39','#f8d768']):
        spring&&bloom?['#c57479','#f7b4ae','#ffe1cd']:
        bloom?['#327561','#72ab63','#bfd46a']:['#356b5c','#5b9456','#99bf5d'];
      const h=8.7+s*1.85+R(3)*1.81;
      const p=(a,b,c)=>[x+s*a,y+s*b,z+c];
      const point=(r,a,t)=>p(r*cos(a),r*sin(a),t);
      m.pk(PP.DEST.PK.tree+i);
      trees.push([x,y,i%3===1?'birch':'oak',z]);
      m.sway=.001;
      m.cyl(x,y,z+.006,z+.101,.808*s,.808*s,SLATE,M.metal,12);
      m.cyl(x,y,z+.1,z+.136,.734*s,.734*s,winter?'#dfe9e7':'#665547',M.soil,12);
      m.sway=sw;
      const lean=i*1.416,base=p(0,0,0),joint=point(.093,lean,5.14),fork=point(.17,lean+.74,h*.73);
      m.stem(base,joint,.251*s,.159*s,bark,M.bark,7);
      m.stem(joint,fork,.163*s,.134*s,bark,M.bark,6);
      const H=i===2||i===3?1.01:1.372;
      for(let j=0;j<6;j++){
        const a=j*2.399+lean,r=(j===5?.22:H*(.59+.355*R(j))),b=j*.54;
        const limb=point(r*.57,a-.131,h*.86+b),tip=point(r,a,h+b+.69);
        m.stem(fork,limb,.113*s,.073*s,bark,M.bark,5);
        m.stem(limb,tip,.071*s,.042*s,bark,M.bark,4);
        const rad=s*(.821+.24*R(j+31))*(j===5?1.16:1);
        m.sway=.224;
        m.blob(tip[0],tip[1],tip[2]+.06,rad,rad*1.96,leaves[j===5?1:0],M.leaf,i+j,sparse?3:4,sparse?7:8);
        for(let n=0;n<(sparse?2:3);n++){
          const q=a+2.15*n,w=.346+.19*R(n+j+81);
          const xyz=[tip[0]+cos(q)*rad*.655,tip[1]+sin(q)*rad*.655,tip[2]+rad*(.67+R(n+j+42))];
          const c=mix(leaves[1],leaves[2],R(71+n*3+j)*.48);
          m.blob(...xyz,rad*w*1.47,rad*w*2.29,c,M.leaf,i+n+j,3,6);
          // 连片叶簇只有外沿追到单叶尺度，侧光能看清剪影，主干仍可拾取。
          for(let k=0;k<(sparse?1:2);k++){
            const theta=q-.42+k*.87;
            m.leaf([xyz[0]+rad*w*1.13*cos(theta),xyz[1]+rad*w*1.13*sin(theta),
              xyz[2]+rad*w*(k-.34)],theta,.35+R(n+k)*.93,.31+.12*R(n+j+k),leaves[k+1],.45);
          }
        }
        m.sway=sw;
      }
      for(let j=0;j<14;j++){
        const a=j*2.4+.121*i,r=.302+.338*R(j+187);
        m.leaf(point(r,a,.237+R(j)*.18),a,.4+R(j)*.61,.27+.15*R(j+362),
          winter?'#a2bcb2':j%3?'#58805c':'#96ad62',.13);
      }
      m.pk(0);
    }
    PP.DEST.restoreTrees('metro',trees);
  }

  function fry(m,o){
    const s=sites[4],q=o.player,t=o.t||0;
    if(q&&hypot(q.u-s.cx,q.v-s.cy)>8.36)return;
    const f=s.pt;
    m.pk(7404);
    for(let i=0;i<5;i++){
      const a=t*(1.18+.049*i)+i*1.763;
      const dx=.358*sin(a),dy=.203*cos(a),x=-1.632+dx,y=-.675+dy;
      const z=4.866+i*.173+.063*sin(a*1.179+i);
      const look=Math.atan2(-.203*sin(a),.358*cos(a));
      const g=at(...f(x,y,z),look+PI),color=['#ffc764','#f69355','#ffe4b1'][i%3];
      oval(m,g,0,0,0,.043,.114,.108,color,M.flat,7,3);
      const tail=sin(a*7.47)*.028;
      m.tri(g(0,-.071,0),g(tail,-.172,.109),g(tail,-.152,-.107),color,M.flat);
      for(const s of [-1,1]){
        m.tri(g(.027*s,.043,.026),g(.031*s,.081,.026),g(.029*s,.057,.073),DARK,M.flat);
      }
      const h=((t*.51+i*.243)%1);
      oval(m,f,-2.116+.043*sin(h*12),-.911,4.586+h*1.231,.013,.012,.033,'#e1f4e7',M.flat,5,2);
    }
    m.pk(0);
  }

  // 各街区以同一条潮线连接后巷。手拼釉砖上的灯塔、麦田、绳桥和航道随店铺变化。
  function backStreet(m,s){
    const {pt:f,w,d,pk}=s,i=pk-7400;
    const [c,a,shade,line]=palettes[i],rear=-d;
    const B=(...args)=>box(m,f,...args);
    const accent=[TEAL,'#b0503e','#618052','#426a8a','#2d6782','#2b8083'][i];
    B(-w,rear-.097,.02,w,rear,.869,shade,M.plaster);
    B(-w,rear-.061,.865,w,rear,1.067,line,M.metal);
    B(-w,rear-.084,9.728,w,rear,11.582,c,M.plaster);
    B(-w,rear-.213,9.768,w,rear+.045,9.927,shade,M.metal);
    B(-w+.54,rear-.098,9.702,w-.54,rear-.055,9.751,'#ffe4b6',M.glow);
    for(const k of [-1,1]){
      const x=(w-.245)*k;
      spire(m,f,x,rear-.074,.101,11.675,.074,.074,STEEL,M.metal,8);
      for(const z of [.781,2.512,5.433,8.598,10.572])
        spire(m,f,x,rear-.074,z,z+.139,.093,.093,BRASS,M.metal,7);
    }
    const r=w-.691;
    B(-r,rear-.068,1.837,r,rear-.018,9.063,shade,M.plank);
    B(-r+.031,rear-.072,1.91,r-.031,rear-.07,8.99,'#ffebbd',M.plank);
    const p=(x,y,h)=>f((r-.119)*x,rear-.08-y,2.093+6.7*h);
    const ink=i===1?'#db9f71':i===2?'#76a887':i===3?'#93b2bd':'#70aeb3';
    for(let j=0;j<12;j++){
      const a=j/6-1,b=(j+1)/6-1;
      const from=mix(ink,'#f8d89b',.321-.213*sin(i+a*1.538));
      const to=mix(ink,'#4b86a3',.28+.142*cos(i+b*.957));
      const n=[s.dx*-1,s.dy*-1,0];
      m.triN(p(a,0,0),p(b,0,0),p(a,0,1),n,n,n,from,from,to,M.flat);
      m.triN(p(a,0,1),p(b,0,0),p(b,0,1),n,n,n,to,from,to,M.flat);
    }
    disc(m,f,-.544*(r-.119),rear-.089,6.511,.529,1.298,i===1?'#ffe3a4':'#fdd396',M.flat,28);
    // 釉彩波浪的边线用双层渐变，岸线在不同墙面以不同高度收尾。
    for(let j=0;j<4;j++){
      const h=t=>.559-j*.116+sin(5.453*t+j*1.747+i*1.93)*.057+.025*cos(9.64*t+i+j);
      const y=.016+j*.008,boat=i===4||i===0||i===5;
      const band=mix(i===1?'#d79b4c':i===2?'#7db573':boat?'#85c9c6':'#7eb2ba',shade,.233*j);
      for(let k=0;k<22;k++){
        const a=k/11-1,b=(k+1)/11-1;
        m.quad(p(a,y,0),p(b,y,0),p(b,y,h(b)),p(a,y,h(a)),band,M.flat);
        m.quad(p(a,y+.002,h(a)),p(b,y+.002,h(b)),p(b,y+.002,h(b)+.009),p(a,y+.002,h(a)+.009),
          mix(band,'#fcdfa4',.66),M.flat);
      }
    }
    const p0=(x,h,y=.058)=>p(x,y,h);
    if(i===0||i===4){
      const u=i===0?-.167:.371;
      m.quad(p0(u-.279,.343),p0(u+.247,.343),p0(u+.183,.248),p0(u-.163,.248),shade,M.flat);
      m.tri(p0(u-.242,.393),p0(u-.019,.393),p0(u-.019,.846),IVORY,M.flat);
      m.tri(p0(u+.036,.786),p0(u+.037,.393),p0(u+.211,.393),i===0?line:'#ec9369',M.flat);
      for(let j=0;j<4;j++){
        const x=-.901+j*.123;
        m.tri(p0(x,.334),p0(x+.05,.363),p0(x+.05,.306),IVORY,M.flat);
      }
    }else if(i===3||i===5){
      for(let j=0;j<10;j++){
        const x=-.364+j*.121,r=.047+.036*random(j,i),h=.41+random(j,i+13)*.478;
        m.quad(p0(x,.31,.049+j*.002),p0(x+r,.31,.049+j*.002),
          p0(x+r,h,.049+j*.002),p0(x,h,.049+j*.002),mix(shade,IVORY,random(j,70)*.55),M.flat);
      }
      for(let j=0;j<18;j++){
        const x=j/11-.8;
        const h=a=>.356+.317*a*a;
        m.quad(p0(x,h(x),.077),p0(x+.091,h(x+.091),.077),p0(x+.091,h(x+.091)+.016,.077),p0(x,h(x)+.016,.077),line,M.flat);
      }
    }else for(let j=0;j<5;j++){
      const u=.154*j-.149,ht=.346+random(j,i)*.31;
      m.quad(p0(u-.006,.248),p0(u+.006,.248),p0(u+.056,.248+ht),p0(u+.047,.248+ht),shade,M.flat);
      for(let k=0;k<6;k++){
        const x=u+.046-k*.004,b=.248+ht-.043*k,d=k%2===0?1:-1;
        m.tri(p0(x,b,.062),p0(x+.077*d,b+.057,.062),p0(x+.03*d,b+.074,.062),k%2?IVORY:line,M.flat);
      }
    }
    // 错开的飞鸟与彩釉分格，改用画面坐标避免小拼块在实体墙前发生深度冲突。
    for(let j=0;j<3;j++)for(const k of [-1,1]){
      const x=-.062-j*.14,h=.826+.101*sin(j*1.974+.3);
      m.tri(p0(x,h,.072),p0(x+.071*k,h+.051,.072),p0(x+.022*k,h+.042,.072),shade,M.flat);
    }
    for(let k=0;k<24;k++){
      const x=k/12-1,l=k%2?.957:.966;
      m.quad(p0(x,l,.079),p0(x+.067,l,.079),p0(x+.067,.981,.079),p0(x,.981,.079),IVORY,M.flat);
      m.quad(p0(x,.031,.079),p0(x+.067,.031,.079),p0(x+.067,.047,.079),p0(x,.047,.079),line,M.flat);
    }
    for(const k of [-1,1]){
      const x=(r-.117)*k;
      B(x-.061,rear-.173,1.778,x+.061,rear-.126,9.173,shade,M.metal);
      B(x-.026,rear-.184,1.994,x+.026,rear-.174,9.023,BRASS,M.metal);
    }
  }

  // 针对店铺的尺度做不同照明与吊挂。垂落物都在货架或柜台上面，通道上空统一留净高。
  function ateliers(m,s){
    const {pt:f,pk,w,d}=s,i=pk-7400,[c,a,shade,line]=palettes[i];
    const B=(...args)=>box(m,f,...args);
    const arch=(x,y,z,r,h,col,mat=M.metal)=>{
      const p=Array.from({length:19},(_,j)=>[x+r*cos(j*PI/18),y,z+h*sin(j*PI/18)]);
      strip(m,f,p,.038,col,mat,5);
    };
    const y=-d+.591;
    if(i===0){
      // 菜市横梁用蓝白亚麻和抛光木挂杆，配短穗，不遮挡结账者。
      for(const x of [-1.24,1.24]){
        B(x-.735,.678,11.195,x+.745,.867,11.411,WALNUT,M.plank);
        for(let j=0;j<7;j++){
          const u=x-.719+j*.211;
          const col=j%2===1?'#4f9993':'#ffefd2',h=10.146+.178*abs(j-3);
          quad(m,f,u,.829,h,u+.196,.829,11.298,col,M.cloth);
          m.tri(f(u,.829,h),f(u+.196,.829,h),f(u+.097,.829,h-.169),col,M.cloth);
        }
      }
      for(const sign of [-1,1]){
        const x=sign*(w-1.39);
        B(x-.517,y,5.563,x+.519,y+.079,9.249,WALNUT,M.plank);
        B(x-.46,y+.083,5.664,x+.457,y+.092,9.112,'#2f514f',M.flat);
        for(let k=0;k<5;k++){
          const z=5.958+k*.516;
          quad(m,f,x-.381,y+.113,z,x-.02+.128*random(k,i),y+.113,z+.063,IVORY,M.flat);
          quad(m,f,x+.232,y+.113,z,x+.346,y+.113,z+.106,line,M.flat);
        }
        insignia(m,f,0,x,y+.127,8.616,.219,IVORY);
      }
    }
    if(i===1){
      // 铜烤炉拱券连接红砖挡墙，麦穗瓶与铜质奶罐分置两侧。
      for(const sign of [-1,1]){
        const x=sign*2.344;
        B(x-.62,y,1.27,x+.626,y+.161,7.391,'#925038',M.stone);
        for(let k=0;k<6;k++){
          const z=3.826+k*.549;
          B(x-.609,y+.164,z,x+.614,y+.205,z+.508,mix('#a45037','#d47f54',random(k,x)*.46),M.plaster);
        }
        B(x-.525,y+.209,4.716,x+.52,y+.219,6.877,SLATE,M.metal);
        disc(m,f,x,y+.22,6.853,.521,1.273,SLATE,M.metal,20);
        arch(x,y+.239,6.851,.556,1.314,BRASS);
        B(x-.394,y+.224,5.512,x+.389,y+.256,6.807,'#b46032',M.glow);
        for(let k=0;k<3;k++){
          const u=x+(k-1)*.24;
          oval(m,f,u,y+.253,5.938,.113,.071,.193,'#ffd878',M.glow,7,4);
        }
        B(x-.4,y+.256,6.341,x+.403,y+.271,6.476,DARK,M.metal);
        for(let k=0;k<3;k++)disc(m,f,x-.242+k*.243,y+.233,5.157,.059,.145,BRASS,M.metal,9);
        for(let z=8.663;z<11;z+=.341)B(x-.38,y,z,x+.38,y+.142,z+.273,'#82412e',M.plaster);
      }
      arch(0,y+.072,8.316,1.558,2.41,BRASS);
      for(const x of [-1.655,1.655])spire(m,f,x,y+.025,3.987,8.521,.069,.068,BRASS);
      for(const x of [-1.22,1.22]){
        tube(m,f,[x,.012,10.177],[x,.012,9.544],.029,.029,BRASS);
        turn(m,f,x,0,9.213,[[0,.416],[.125,.417],[.332,.214],[.431,.096]],BRASS,M.metal,14);
        spire(m,f,x,0,9.131,9.23,.312,.382,'#ffcc7b',M.glow,12);
      }
    }
    if(i===2){
      // 花架顺窗边上墙，六个吊篮由三向钢线承重。藤叶从土层自然垂到架侧。
      for(const sign of [-1,1]){
        const u=sign*(w-1.162);
        B(u-.09,-d+.731,10.614,u+.09,d-.228,10.829,'#87613f',M.plank);
        for(let j=0;j<3;j++){
          const v=-1.88+j*1.784,h=9.296+.426*random(sign,j);
          for(let k=0;k<3;k++){
            const a=TAU*k/3;
            tube(m,f,[u,v,10.65],[u+.282*cos(a),v+.282*sin(a),h+.29],.012,.011,STEEL,M.metal,4);
          }
          turn(m,f,u,v,h,[[0,.176],[.119,.237],[.372,.309],[.452,.307]],j===1?'#bf684a':'#cc945c',M.plank,8);
          for(let k=0;k<7;k++){
            const a=2.399*k+sign;
            m.leaf(f(u+.187*cos(a),v+.187*sin(a),h+.465),a,.458,.376,k%2?'#638348':'#8ea957',.387);
          }
          for(let k=0;k<3;k++){
            const a0=k*2.4+sign,cc=cos(a0),ss=sin(a0),len=3+ir(random(j+sign,k)*5);
            let prev=f(u+.237*cc,v+.237*ss,h+.446);
            for(let t=0;t<len;t++){
              const p=f(u+cc*(.308+.086*sin(t*.42)),v+ss*.353,h+.337-t*.318);
              m.stem(prev,p,.008,.008,'#496643',M.leaf,3);
              m.leaf(p,a0+t*1.68,-1.107,.237,t%2?'#638342':'#92b55f',.321);
              prev=p;
            }
          }
        }
      }
      for(let j=0;j<7;j++){
        const x=(j-3)*.95;
        B(x-.073,-d+.24,10.836,x+.078,d-.074,11.071,WALNUT,M.plank);
      }
    }
    if(i===3){
      // 锦缎样本、染布横杆、裁布刻度。布匹用柔弧代替平整硬板。
      for(const sign of [-1,1]){
        const u=sign*2.331;
        tube(m,f,[u-.78,y+.147,9.796],[u+.78,y+.147,9.796],.061,.06,BRASS,M.metal,8);
        for(let j=0;j<4;j++){
          const x=u+(j-1.5)*.366,col=['#44779a','#b05a45','#c5903d','#528975'][(j+sign+4)%4];
          const h=5.39+.707*random(j,sign);
          for(let k=0;k<9;k++){
            const a=k/9,b=(k+1)/9;
            const p=(t,z)=>f(x+(t-.5)*.347,y+.221+.044*cos(t*7.89),z);
            const ink=mix(col,DARK,.057+.083*sin((a+b)*4.15));
            m.quad(p(a,h),p(b,h),p(b,9.817),p(a,9.817),ink,M.cloth);
            for(const k0 of [0,1]){
              const t0=p(a,h+.139+.213*k0),t1=p(b,h+.139+.213*k0);
              const v0=p(a,h+.236+.21*k0),v1=p(b,h+.236+.21*k0);
              for(const p0 of [t0,t1,v0,v1]){p0[0]+=.007*s.dx;p0[1]+=.007*s.dy;}
              m.quad(t0,t1,v1,v0,PEARL,M.cloth);
            }
          }
        }
      }
      for(let k=0;k<39;k++){
        const x=-.696+.036*k;
        patch(m,f,x,-.216,x+.012,k%5===0?-.081:-.143,4.312,SLATE,M.metal);
      }
    }
    if(i===4){
      // 两侧救生圈位于遮雨檐下。条纹使用弧长分段，避免交叉圆柱穿模。
      for(const sign of [-1,1]){
        const x=sign*(w-.706),v=d-.14;
        const loop=Array.from({length:25},(_,j)=>[x+.347*cos(TAU*j/24),v,7.387+.846*sin(TAU*j/24)]);
        const strap='#ee7345';
        for(let k=0;k<24;k++)tube(m,f,loop[k],loop[k+1],.081,.081,k%6<2?IVORY:strap,M.flat,6);
        tube(m,f,[x,v,8.207],[x,v,9.426],.021,.021,'#997645',M.plank,4);
      }
      // 航海测绘灯箱，避开中央的店员与接单牌。
      for(const sign of [-1,1]){
        const x=sign*2.233;
        disc(m,f,x,y+.183,8.033,.501,1.227,BRASS,M.metal,20);
        disc(m,f,x,y+.195,8.033,.451,1.102,SLATE,M.metal,20);
        for(let k=0;k<8;k++){
          const a=TAU*k/8;
          const p=(x0,r)=>f(x+cos(x0)*r,y+.213,8.033+2.45*sin(x0)*r);
          m.tri(p(a,.421),p(a-.517,.065),p(a+.517,.065),k%2?SAND:IVORY,M.flat);
        }
      }
    }
    if(i===5){
      // 公所挑空处的圆形灯带与顶楼时钟呼应。
      for(let i=0;i<2;i++){
        const z=9.866+i*.585,r=1.31+i*.46;
        for(let j=0;j<24;j++){
          const a=TAU*j/24,b=a+TAU/24;
          const p=(a,h)=>f(r*cos(a),1.283+r*.606*sin(a),z+h);
          m.quad(p(a,0),p(b,0),p(b,.094),p(a,.094),'#ffe4a5',M.glow);
          m.quad(p(a,.095),p(b,.095),p(b,.247),p(a,.247),BRASS,M.metal);
          if(j%6===0)m.stem(p(a,.217),p(a,11.519-z),.013,.013,DARK,M.metal,4);
        }
      }
    }
  }

  // 两组节庆灯串都锚在挑檐上方的梁端，下垂曲线按绳长等距采样。
  const bunting=[[18.545,27.906,35.813,35.67,15.81,1],[16.93,27.761,23.97,24.93,16.65,3]];
  function festival(m,lit,off=0){
    for(const [x0,x1,y0,y1,h,lamp] of bunting){
      const n=20;
      const p=t=>[x0+(x1-x0)*t,y0+(y1-y0)*t,datum+h-2.41*(1-(t*2-1)**2)];
      if(!lit)for(const t of [0,1]){
        const [x,y,z]=p(t);
        const s=t?-1:1;
        m.cyl(x,y,datum+11.48,z+.18,.048,.046,SLATE,M.metal,6);
        m.stem([x,y,datum+12.03],[x+.171*s,y,z-.13],.028,.029,BRASS,M.metal,5);
      }
      if(lit&&(off&(1<<lamp)))continue;
      for(let j=1;j<=n;j++){
        const a=p((j-1)/n),b=p(j/n),[x,y,z]=b;
        if(!lit)m.stem(a,b,.014,.014,DARK,M.metal,4);
        if(j===n)continue;
        if(j%2===1){
          if(lit){
            const c=j%4===1?'#ffdb80':'#ffeaad';
            m.cyl(x,y,z-.387,z-.171,.043,.076,c,M.glow,6);
          }else{
            m.cyl(x,y,z-.18,z+.013,.039,.022,STEEL,M.metal,5);
            m.cyl(x,y,z-.407,z-.183,.055,.083,'#97a6a2',M.glass,6);
          }
        }else if(!lit&&j!==10){
          const c=['#d66247','#e49f51','#57a39c','#4d8999'][j/2%4];
          const [u,v,q]=p((j-.281)/n),[u1,v1,q1]=p((j+.28)/n);
          m.tri([u,v,q],[x-.086,y+.028,z-.626],[u1,v1,q1],c,M.cloth);
          m.tri([u1,v1+.004,q1],[x+.086,y+.031,z-.621],[u,v+.004,q],c,M.cloth);
        }
      }
    }
  }

  // 楼上起居窗按作息渐少，开炉时烘焙所先亮，深夜只留航道与零星窗光。
  function windows(m,hour){
    if(hour>=7&&hour<17)return;
    const s=sites[0],late=hour>=23||hour<5;
    const warm=['#e7b373','#ffd393','#d1bd98','#d68e59'];
    for(let j=0;j<3;j++){
      const z=11.992+j*7.043,y=-.22-j*.497,x=.15-j*.212,a=s.w-.195-.179*j,b=s.d-.485-.196*j;
      for(let k=-2;k<=2;k++){
        const dx=x+k*1.27,dy=y+k*1.651;
        const level=random(j+8,k+12),ink=warm[(j+k+4)%4];
        if(level<(late?.181:.426))for(const sign of [-1,1]){
          const top=z+5.638,low=z+2.764+level;
          quad(m,s.pt,dx+sign*.056,y+b+.092,low,dx+sign*.414,y+b+.092,top,ink,M.glow);
          quad(m,s.pt,dx+sign*.056,y+b+.092,z+1.402,dx+sign*.419,y+b+.092,low-.133,mix(ink,SLATE,.32),M.glow);
        }
        if(abs(k)<=1&&random(k+11,j+14)<(late?.193:.527))for(const sign of [-1,1])
          quad(m,s.pt,x-a-.103,dy+sign*.066,z+1.516,x-a-.103,dy+sign*.613,z+5.651,ink,M.glow);
      }
    }
    if(!late){
      const {pt:f,d,w}=sites[1];
      for(const x of [-2.65,2.65])for(const side of [-1,1])for(const z of [13.687,15.423]){
        quad(m,f,x+.099*side,d+.089,z,x+.836*side,d+.089,z===13.687?15.131:17.201,
          x<0?'#ffc16e':'#e6b47e',M.glow);
      }
      for(const y of [-2.044,2.044])for(const sign of [-1,1])
        quad(m,f,w-.023,y+sign*.069,14.641,w-.023,y+sign*.661,18.661,'#f0bc7c',M.glow);
    }
    for(let j=0;j<3;j++){
      for(const x of [39.86,42.44]){
        const y=28.87-j*1.163;
        patch(m,world,x-.048,y-.047,x+.048,y+.047,datum+.013,j<2?'#fcdd96':'#a0e1db',M.glow);
      }
    }
  }
  // 地图、导航、交互与后台建模使用同一份测绘点。
  PP.METRO3D={water,habitat,dens,roads,lamps,lampNames,landmark,spots,height,floor,walkZ,onPier,build,dyn,sites,find,room,people,extras,fishPose};
  (PP.geometryModules ||= {}).metro3d=loadMetro3d;
})();
