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
    {id:'landing',name:'潮信码头',u:42.12,v:29.15,yaw:0,aim:[45.56,29.15]},
    {id:'rose',name:'滨海花堤',u:35.95,v:33.42,yaw:0,aim:[42.74,33.42]},
    {id:'sand',name:'白螺沙湾',u:34.39,v:15.83,yaw:0,aim:[41.18,15.83]}
  ];
  // 横向 x 面对店铺向右，纵向 y 指向门外。所有轮廓都逆时针，旋转后法线仍朝外。
  function shop(pk,id,nm,cx,cy,dx,dy,w,d,staff){
    const pt=(x,y,z=0)=>[cx+x*dy+y*dx,cy-x*dx+y*dy,datum+z];
    const uv=(x,y)=>pt(x,y).slice(0,2),[u,v]=uv(0,-.68);
    const yaw=Math.atan2(-dy,-dx);
    return {pk,id,nm,cx,cy,dx,dy,w,d,u,v,z:datum,staff,yaw,pt,signInset:id==='garden'?.542:0,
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
      const stop=smooth((tm-r.t0-.16)/.843)*smooth((r.t1-tm)/.756);
      return {u:r.x+p*r.dx,v:r.y+p*r.dy,z:datum,yaw,step:smooth((tm-r.t1)/q)*smooth((r.t2-tm)/q),pace:speed,stop};
    };
  }
  const express=route([[26.62,23.1,3.9,0],[24.213,23.1],[22.22,23.1],[18.18,21.27,3.4,PI],[22.3,22.1],
    [24.883,22.35],[24.883,34.95],[26.37,34.95,3.85,0],[24.16,34.95],[24.16,23.1]],1.57);
  const grocery=route([[19.68,32.25,4.2,PI],[21.59,32.25],[21.59,23.312],[21.441,17.368],
    [20.602,15.75],[15,15.717,5.95,-PI/2],[20.91,15.734],[21.593,17.446],[21.836,26.42],[21.669,32.25]],.84);
  const seaside=route([[36.74,19.96,6.87,.05],[36.43,24.41],[36.08,29.001],[37.96,29.002,5.86,0],
    [36.051,29.01],[36.27,22.84]],.96);
  // 老乔从入口扫到西堤，收工的店员去北岸。只在有足够净宽的人行横道交会。
  // 老乔在西堤入口的树池和望湾灯之间折返，整条巡扫路线让开南门通向猫、海鸥的观察视线。
  const sweepPath=[[19.725,41.313,4.15,-1.28],[18.704,41.319],[17.456,41.023],
    [14.503,38.83],[11.96,38.191,3.74,.83],[9.694,37.834],[7.613,37.143],[6.976,35.509],
    [7.911,32.742],[8.746,28.618,4.224,-2.36],[8.012,27.091],[6.51,24.221],[6.32,21.513],[6.97,18.367,4.87,1.576]];
  const square=route([...sweepPath,...sweepPath.slice(1,-1).reverse().map(([u,v])=>[u,v])],.932);
  const lane=route([[29.58,29.17,2.25,1.57],[32.13,29.33],[34.116,29.21,4.7,.07],
    [31.55,28.625],[28.08,28.453],[27.82,29.547,3.71,1.13]],1.031);
  const eveningWalk=route([[23.844,19.795,3.61,1.61],[23.814,17.081],[24.642,15.627,3.21,-PI/2],
    [26.578,16.06],[28.105,16.797,3.58,-.37],[26.07,18.42],[25.274,19.823]],1.087);
  function streetFree(x,y,pad){
    if(room(x,y)||walkZ(x,y)<.96)return false;
    if(sites.some(s=>abs((x-s.cx)*s.dy-(y-s.cy)*s.dx)<s.w+pad&&abs((x-s.cx)*s.dx+(y-s.cy)*s.dy)<s.d+pad))return false;
    if(lamps.some(([u,v])=>hypot(x-u,y-v)<pad+.265))return false;
    if(grove.some(([u,v])=>hypot(x-u,y-v)<pad+.26))return false;
    if(x>35){
      // 系缆桩只到膝盖，按落脚的净宽留出登船口。两侧的栏杆直抵栈桥。
      const post=min(.772,pad+.178);
      if(hypot(x-36.93,y-28.05)<post||hypot(x-36.93,y-29.95)<post||
        x>37.48&&y<27.544||y<18.384||x>38.19&&abs(y-29)>1.21||x>42.074)return false;
    }
    return hypot(x-30.7,y-15.75)>1.31+pad;
  }
  // 让出近侧半步。只向平地侧移，不挤进橱窗或落海；拾取和画面按同一位置。
  const passing=new Map();
  function giveWay(p,target,t,h){
    if(!target||abs((target.z??datum)-p.z)>3)return;
    const a=p.u-target.u,b=p.v-target.v,d=hypot(a,b),key=p.pk*10000+(target.pk||0);
    const range=target.pk?3.796:2.727;
    if(d>range){passing.delete(key);return;}
    let prev=passing.get(key);
    if(!prev||t<prev.t||t-prev.t>.792||prev.h!==h){
      // 一次交会固定同一个避让方向，不在交错一帧内从路左跳到路右。
      const v=p.pace*p.step,w=(target.pace||0)*(target.step||0);
      const vx=cos(p.yaw)*v-cos(target.yaw||0)*w,vy=sin(p.yaw)*v-sin(target.yaw||0)*w;
      const r=hypot(vx,vy),c=r>.17?vx/r:cos(p.yaw),s=r>.17?vy/r:sin(p.yaw);
      const side=b*c-a*s>=0?1:-1;
      let dx=-side*s,dy=side*c;
      if(!streetFree(p.u+1.31*dx,p.v+1.31*dy,.83)&&streetFree(p.u-1.31*dx,p.v-1.31*dy,.83)){dx=-dx;dy=-dy;}
      prev={dx,dy,t,h};
      passing.set(key,prev);
    }
    prev.t=t;
    const {dx,dy}=prev,side=a*dx+b*dy;
    const extent=clamp((range-d)/(range-.516));
    const reach=target.pk?1.873:1.523;
    let offset=(reach-side)*smooth(extent);
    if(offset<=0)return;
    if(!streetFree(p.u+offset*dx,p.v+offset*dy,.834)){
      let low=0,high=offset;
      for(let i=0;i<7;i++){
        const mid=(low+high)*.5;
        if(streetFree(p.u+mid*dx,p.v+mid*dy,.834))low=mid;
        else high=mid;
      }
      offset=low;
    }
    p.u+=offset*dx;p.v+=offset*dy;
  }
  // 居民在宽敞处侧让，在花架、人行道和船桩夹出的窄处先停步。
  // 只保留当前相遇的动画时间。读档、传送或跳切时间均从当天的日程重新定位。
  const visitorPauses=new Map();
  function stepBy(p,player,others,previous,dt){
    const clear=(u,v)=>streetFree(u,v,.859)&&!others.some(q=>hypot(u-q.u,v-q.v)<1.673);
    const dx=p.u-player.u,dy=p.v-player.v,d=hypot(dx,dy);
    const radius=1.493;
    if(d<radius){
      const axis=d>.001?Math.atan2(dy,dx):p.yaw+PI;
      let best=Infinity,pos;
      for(const r of [radius,radius+.41,radius+.849]){
        for(let j=0;j<30;j++){
          const b=axis+(j%2?1:-1)*ir((j+1)*.5)*TAU/30;
          const u=player.u+r*cos(b),v=player.v+r*sin(b);
          const cost=(u-p.u)**2+(v-p.v)**2+(previous?1.61*((u-previous.u)**2+(v-previous.v)**2):0);
          if(cost<best&&clear(u,v)){pos={u,v};best=cost;}
        }
        if(pos)break;
      }
      if(pos)Object.assign(p,pos);
    }
    if(!previous)return;
    const x=p.u-previous.u,y=p.v-previous.v,separation=hypot(x,y);
    const travel=hypot(player.u-previous.x,player.v-previous.y);
    const limit=max(2.68*dt,min(.289,travel+dt*1.33))+.00001;
    if(separation>limit){
      const ux=previous.u+limit*x/separation,vy=previous.v+limit*y/separation;
      if(hypot(ux-player.u,vy-player.v)>1.374&&clear(ux,vy)){p.u=ux;p.v=vy;return;}
      // 两个人在狭巷迎面走时，宁可顺巷退两步，也不跨过玩家换到另一边。
      let best=Infinity,dx0=previous.u,dy0=previous.v;
      const angle=Math.atan2(y,x),lead=travel>.003?min(.38/max(.001,dt),1.306/travel):0;
      const soonX=player.u+(player.u-previous.x)*lead,soonY=player.v+(player.v-previous.y)*lead;
      for(let j=-1;j<48;j++){
        const a=angle+j*TAU/48;
        const u=previous.u+(j<0?0:limit*cos(a)),v=previous.v+(j<0?0:limit*sin(a));
        const cost=(p.u-u)**2+(p.v-v)**2+489*max(0,1.447-hypot(u-player.u,v-player.v))**2+
          18*max(0,1.591-hypot(u-soonX,v-soonY))**2;
        if(cost<best&&clear(u,v)){best=cost;dx0=u;dy0=v;}
      }
      p.u=dx0;p.v=dy0;
    }
  }

  function people(t=performance.now()/1000,h=new Date(Date.now()).getHours(),player=PP.isle?.dest?.()==='metro'?PP.isle.fpState?.()?.q:null){
    const list=[],add=(pk,id,nm,style,track,time)=>{
      const recent=player&&visitorPauses.get(pk);
      const prev=recent&&t>=recent.t&&t-recent.t<.79&&h===recent.h&&hypot(recent.x-player.u,recent.y-player.v)<3.49?recent:null;
      const dt=prev?t-prev.t:0;
      let clock=prev?prev.clock+dt:time;
      const p={id,pk,nm,style,...track(clock)};
      const visitor=player&&abs((player.z??datum)-p.z)<3;
      if(visitor&&prev){
        const old=track(prev.clock),dx=old.u-player.u,dy=old.v-player.v,d=hypot(dx,dy);
        if(d<2.623&&dx*cos(old.yaw)+dy*sin(old.yaw)<.239){
          // 看见人先减速。客人停在面前时，维持可交谈的距离，不会消失或穿过对方。
          const k=smooth((d-1.626)/.948);
          clock=prev.clock+dt*k;
          Object.assign(p,track(clock));
          p.step*=k;
          p.stop*=k;
        }
      }
      for(const other of list)giveWay(p,other,t,h);
      // 在转角或第三人加入时向空地补一步，保持衣袖和背包之间的距离。
      for(let j=0;j<3;j++){
        let moved=false;
        for(const q of list){
          const x=p.u-q.u,y=p.v-q.v,s=x*x+y*y;
          if(s>=2.9241||s<1e-9)continue;
          const f=1.71/Math.sqrt(s)-1,u=p.u+x*f,v=p.v+y*f;
          if(streetFree(u,v,.831)){p.u=u;p.v=v;moved=true;}
        }
        if(!moved)break;
      }
      if(visitor)stepBy(p,player,list,prev,dt);
      if(player)visitorPauses.set(pk,{t,h,clock,u:p.u,v:p.v,x:player.u,y:player.v});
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
    {pk:7420,id:'ferry',nm:'潮光号驾驶台',u:41.15,v:19.47,z:datum,stand:[41.15,21.62],yaw:-PI/2},
    {pk:7421,id:'shell',nm:'潮音贝雕',u:30.7,v:15.75,z:datum,stand:[28.42,16.58],yaw:-.35}
  ];
  const find=(pk,t)=>sites.find(s=>s.pk===pk||s.id===pk)||extras.find(s=>s.pk===pk||s.id===pk)||
    people(t).find(s=>s.pk===pk||s.id===pk);

  function build(o={}){
    const m=new Mesh();
    ground(m,o);paving(m,o);westWalk(m,o);pierDeck(m);tidalBeds(m);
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
    const time=PP.env?.get?.()?.time;
    const light=time?.light??(o.phase==='night'?0:o.phase==='dusk'||o.phase==='dawn'?.34:1);
    const dusk=smooth((.973-light)/.792);
    instruments(m,dusk);
    PP.HARBOR3D?.draw(m,o,dusk);
    community(m,o);
    displayStock(m,o);
    shoppingNotes(m,o);
    shoal(m,o);
    fry(m,o);
    brushwood(m,o);
    if(dusk>.02){
      pathLamps(m,true,o.lampsOff,dusk);
      festival(m,true,o.lampsOff,dusk);
    }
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
      const verge=smooth((y-36.7)/2.3)*(smooth((18.12-x)/1.07)+smooth((x-28.62)/2));
      const greens=smooth((10.1-x)/3.5)+smooth((8.5-y)/3.25)*clamp(21-x)+smooth((8-y)/4.35)*clamp(x-29)+verge;
      const paving=mix('#a3acaf','#dfcfb6',wear);
      const patch=.31+.11*sin(x*.761+y*.242)+.18*random(x,y);
      const garden=snowy?'#e2eff0':o.season==='autumn'?mix('#999658','#c9af72',patch):mix('#5b8d69','#a2b86a',patch);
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
        const u=(p[0]+q[0]+r[0])/3,v=(p[1]+q[1]+r[1])/3;
        const grass=u<8.75||v>38.9&&(u<17.6||u>30.3);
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
        // 两端留出排水边沟。两侧导向砖与过街方向平行，日照下能看见釉面的凸纹。
        for(let j=0;j<10;j++){
          const x=20.884+.448*j;
          slab(x,y,x+.258,y+1.995,stripe,.046);
        }
        for(const x of [19.81,25.8])for(let j=0;j<6;j++){
          const v=y+.343*j;
          slab(x,v,x+.43,v+.295,'#c9893c',.056);
          slab(x+.009,v+.014,x+.42,v+.287,'#dea956',.064);
          for(let k=0;k<3;k++)slab(x+.043,v+.045+.084*k,x+.393,v+.08+.084*k,'#f4c975',.073);
        }
      }
      // 雨水篦贴路牙布置，两处检修盖压同一枚海浪纹。所有金属件与铺装共用地面。
      for(const x of [20.793,25.272])for(const y of [20.7,24.72,31.58,35.73,38.62]){
        slab(x-.081,y-.278,x+.081,y+.278,'#334652',.031,M.metal);
        slab(x-.072,y-.26,x+.072,y+.26,'#1a3743',.044);
        for(let j=0;j<7;j++){
          const v=y-.236+j*.073;
          slab(x-.076,v,x+.076,v+.034,STEEL,.056,M.metal);
        }
      }
      for(const [x,y] of [[22.117,27.219],[23.957,36.94]]){
        const p=(a,r)=>[x+r*cos(a),y+r*sin(a),datum+.039];
        for(let j=0;j<24;j++){
          const a=j*TAU/24,b=a+TAU/24;
          m.tri(p(0,0),p(a,.361),p(b,.361),'#435965',M.metal);
          m.quad(p(a,.361),p(a,.399),p(b,.399),p(b,.361),j%6?'#839899':'#303f48',M.metal);
        }
        for(const d of [-.106,0,.106]){
          const v=(t,k)=>[x+t*.257,y+d+.041*sin(t*PI)+k,datum+.054];
          for(let j=-4;j<4;j++){
            const a=j*.25,b=a+.25;
            m.quad(v(a,0),v(b,0),v(b,.034),v(a,.034),'#8aa09b',M.metal);
          }
        }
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
  // 后街的海堤步道在两片林木间绕开树池。每块路砖与灯窗共用曲线，紧贴地面，
  // 不给碰撞网格叠加一层方格。两头接入南门罗盘和花房前的散步广场。
  const walkPoints=[[18.05,41.53],[16.324,40.05],[14.25,38.72],[11.49,38.17],[9.89,37.78],
    [7.59,37.19],[6.941,35.46],[7.834,32.68],[8.71,28.841],[8.172,27.113],
    [6.645,24.52],[6.242,21.542],[6.982,18.31],[7.162,16.379],[8.227,15.72],
    [11.381,15.66],[14.493,15.73],[16.75,15.716]];
  const coastPath=(()=>{
    const rows=[];
    for(let j=1;j<walkPoints.length;j++){
      const a=walkPoints[max(j-2,0)],b=walkPoints[j-1],c=walkPoints[j],d=walkPoints[min(j+1,walkPoints.length-1)];
      const n=Math.ceil(hypot(b[0]-c[0],b[1]-c[1])/.688);
      for(let i=0;i<n+(j===walkPoints.length-1?1:0);i++){
        const t=i/n;
        const sample=(k,derivative)=>{
          const m=(c[k]-a[k])*.5,p=(d[k]-b[k])*.5,r=3*(c[k]-b[k])-2*m-p,q=2*(b[k]-c[k])+m+p;
          return derivative?m+t*(2*r+3*t*q):b[k]+t*(m+t*(r+t*q));
        };
        const u=sample(0),v=sample(1),dx=sample(0,true),dy=sample(1,true);
        const width=.806-.065*smooth((19.7-v)/1.86)+.194*smooth((33.23-v)/1.8)*smooth((v-26.74)/1.87);
        const k=width/hypot(dx,dy);
        rows.push({u,v,x:-dy*k,y:dx*k});
      }
    }
    return rows;
  })();
  function edgeBand(m,i,t0,t1,h0,h1,z,col,mat=M.flat){
    const a=coastPath[i],b=coastPath[i+1];
    const p=(t,s)=>[a.u+(b.u-a.u)*t+(a.x+(b.x-a.x)*t)*s,a.v+(b.v-a.v)*t+(a.y+(b.y-a.y)*t)*s,datum+z];
    m.quad(p(t0,h0),p(t1,h0),p(t1,h1),p(t0,h1),col,mat);
  }
  function pathLamps(m,lit,off,dusk=1){
    const lum=mix('#506465','#ffdd94',dusk);
    for(let i=2;i<coastPath.length-1;i+=4){
      const group=coastPath[i].v>33?0:coastPath[i].v<20?4:2;
      if(lit&&(off&(1<<group)))continue;
      for(const s of [-1,1]){
        if(lit)edgeBand(m,i,.305,.695,.766*s-.028,.766*s+.028,.069,lum,M.glow);
        else{
          edgeBand(m,i,.221,.779,.766*s-.055,.766*s+.055,.052,BRASS,M.metal);
          edgeBand(m,i,.278,.722,.766*s-.034,.766*s+.034,.061,DARK,M.metal);
        }
      }
    }
  }
  // 起点扎在土里或长在枝头。分成两半的叶肉沿中脉上拱，叶缘在侧光下仍能分辨。
  function leaflet(m,p,a,len,w,rise,c,up=.36,bend=.05,mat=M.leaf){
    const dx=cos(a),dy=sin(a);
    const q=(k,h,z)=>[p[0]+dx*len*k-dy*w*h,p[1]+dy*len*k+dx*w*h,p[2]+rise*k+z*len];
    const tip=q(1,0,0),l=q(.48,-1,bend),r=q(.51,1,bend),ctr=q(.45,0,bend+.246);
    const n=norm(dx,dy,up),left=norm(dx+dy*.34,dy-dx*.34,up+.19),right=norm(dx-dy*.34,dy+dx*.34,up+.21);
    const stem=mix(c,DARK,.205),sun=mix(c,IVORY,.084);
    m.triN(p,l,ctr,n,left,n,stem,c,c,mat);m.triN(l,tip,ctr,left,n,n,c,sun,c,mat);
    m.triN(p,ctr,r,n,n,right,stem,c,sun,mat);m.triN(ctr,tip,r,n,n,right,c,sun,sun,mat);
  }
  function florets(m,p,a,r,col,n=5,tilt=.5){
    const c0=mix(col,'#fff9e6',.23),c1=mix(col,'#ffe8af',.11),q=[p[0],p[1],p[2]+r*.41];
    const pt=(b,k,z)=>[p[0]+cos(b)*r*k,p[1]+sin(b)*r*k,p[2]+r*(z+sin(b-a)*k*tilt)];
    for(let j=0;j<n;j++){
      const b=a+j*TAU/n;
      const v0=pt(b-.45,.73,.65),v1=pt(b,1,.81),v2=pt(b+.45,.73,.65);
      m.tri(q,v0,v1,j%2?c1:col,M.leaf);m.tri(q,v1,v2,j%2?c0:c1,M.leaf);
      m.tri(pt(b-PI/n,.32,.584),pt(b+PI/n,.32,.584),pt(0,0,1.06),j%2?'#f7ce67':'#eeac48',M.flat);
    }
  }
  function westWalk(m,o){
    const winter=o.snow||o.season==='winter',autumn=o.season==='autumn',spring=o.season==='spring';
    paint(m,()=>{
      for(let i=0;i<coastPath.length-1;i++){
        const slab=(...args)=>edgeBand(m,i,...args);
        slab(0,1,-.854,.854,.016,winter?'#b8c9d3':'#6e8279');
        for(const s of [-1,1]){
          const x=s<0?-.682:.008,y=s<0?-.008:.682;
          const ink=mix(winter?'#b6c3c8':'#bea783',winter?'#f7fbfa':'#f6e7cd',.19+.54*random(i,s));
          slab(.014,.981,x,y,.031,ink,M.plaster);
          slab(.011,.986,.764*s-.064,.764*s+.064,.034,i%5?STEEL:TEAL,M.stone);
          slab(0,1,.68*s-.012,.68*s+.012,.041,i%5?SAND:BRASS,M.metal);
        }
      }
      pathLamps(m,false,0);
    });
    // 低处的海石竹与鸢尾成簇，树池到铺地之间保留净宽。空地只长稀疏草叶。
    const patches=[[5.44,10.62,2.13,1.64],[7.2,13,1.184,2.226],[3.27,16.46,2.221,1.48],
      [3.413,19.83,2.817,2.6],[1.62,23.386,1.819,4.39],[4.06,25.242,2.212,1.699],
      [2.981,29.049,2.41,2.613],[5.361,32.7,2.692,2.147],[7.512,35.198,2.441,1.74],
      [10.77,39.78,3.065,1.512],[15.131,42.362,3.382,1.536],[31.62,42.193,2.99,2.367],
      [15.094,5.691,3.417,1.482],[31.622,6.074,2.437,1.582],[30.658,11.55,1.014,2.11]];
    const base=winter?'#759e94':autumn?'#8e7844':'#407d62',sun=winter?'#e7eddf':autumn?'#dec679':'#a7c964';
    const palette=winter?['#f7ecd7','#d36a52']:spring?['#fae5c6','#ea927c','#cc92b1','#eed9ff']:
      autumn?['#ffe6a1','#e88a50','#f7b45c']:['#a8a7e2','#809ad7','#fff3c4'];
    const sw=m.sway;
    const dPath=(x,y)=>coastPath.some(p=>(p.u-x)**2+(p.v-y)**2<1.319);
    const free=(x,y)=>PP.DEST.inside(x,y,.419,'metro')&&floor(x,y)>1.239&&!dPath(x,y)&&
      !grove.some(([u,v,s])=>hypot(u-x,v-y)<.68*s)&&
      !sites.some(s=>abs((x-s.cx)*s.dy-(y-s.cy)*s.dx)<s.w+.302&&abs((x-s.cx)*s.dx+(y-s.cy)*s.dy)<s.d+.458)&&
      !(x>10.63&&x<19.25&&y>6.19&&y<7.99);
    for(const [j,[x,y,w,d]] of patches.entries()){
      const r=i=>random(553+j,i);
      const petals=palette[j%palette.length];
      for(let k=0;k<31;k++){
        const a=k*2.399+r(138)*TAU,rad=Math.sqrt(r(k+399)),u=x+w*cos(a)*rad,v=y+d*sin(a)*rad;
        if(!free(u,v))continue;
        const size=(1-rad*.58)*(.87+.72*r(k+191))*(winter?.73:1),grass=k%3===0;
        const p=[u,v,datum+.01];
        const c=mix(base,sun,r(k+238)*.766);
        for(let t=0;t<(grass?3:5);t++){
          m.sway=.084+.044*t;
          const b=a+t*2.294;
          leaflet(m,p,b,(grass?.218:.342)*size,.041*size+(grass?0:.046*size),size*(.41+.551*r(k+t+60)),
            t%2===0?c:mix(base,c,.621),.38,.45);
        }
        if(!(k%3)||winter&&k%5)continue;
        const q=[u+.097*cos(a),v+.097*sin(a),datum+size*(1.01+.47*r(k+43))];
        m.sway=.125;
        m.stem(p,q,.011,.008,base,M.leaf,3);
        florets(m,q,a,(.108+.07*r(11+k))*size,k%6===1?'#fff0d6':petals,5,.69);
      }
    }
    m.sway=sw;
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
      const lip=x+side*.173;
      B(x,-d+.177,8.672,lip,d-.294,8.834,shadow,M.metal);
      B(x,-d+.287,11.135,lip,d-.347,11.212,tip,M.metal);
      for(let j=0;j<11;j++){
        const y=-d+.425+j*(2*d-.9)/10;
        const top=9.319+(.944+.38*cos(i+j))*(1+sin(j*.861+i)*.274);
        B(lip-side*.059,y-.027,9.189,lip,y+.029,top,mix(c,a,.39),M.metal);
      }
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
    if(i===2){
      // 花房透过玻璃拱顶采光。屋脊立柱、灯槽与吊篮都接在两道横梁上。
      for(const x of [-w,w])B(x-.14,-d,11.417,x+.14,d,11.959,shadow,M.metal);
      for(const y of [-d+.087,.016,2.398,d-.144])B(-w,y-.067,11.383,w,y+.067,11.72,IVORY,M.metal);
    }else B(-w,-d,11.52,w,d,11.98,PEARL);
    B(-w-.16,d-.22,11.37,w+.16,d+.48,11.99,stone);
    // 花房与工房之间是窄巷，雨篷和横匾向温室收进半格，留出从广场望向店名的角度。
    const eave=d-s.signInset;
    B(-w-.13,d+.06,9.7,w+.13,eave+1.05,9.99,shadow,M.metal);
    B(-w+.01,d+.37,9.61,w-.01,d+.45,9.694,'#ffe7b4',M.glow);
    roundBox(m,f,0,eave+.785,9.97,3.42,.255,2.839,.216,c,M.metal);
    B(-3.09,eave+1.043,10.047,3.09,eave+1.056,10.123,tip,M.metal);
    B(-3.09,eave+1.043,12.686,3.09,eave+1.056,12.759,tip,M.metal);
    disc(m,f,-2.29,eave+1.068,11.4,.464,1.135,tip,M.flat,24);
    disc(m,f,-2.29,eave+1.082,11.4,.411,1.007,shadow,M.flat,24);
    insignia(m,f,i,-2.29,eave+1.094,11.4,.421,IVORY);
    for(const x of [-2.97,2.96])for(const z of [10.45,12.3])
      disc(m,f,x,eave+1.06,z,.034,.084,SAND,M.metal,6);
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
    // 展架内沿在 w−1.268，台身只与立板搭接。退还给展架的空间留作果筐、陶土和包裹。
    const width=w-1.251;
    B(-width,-1.25,.02,width,-.135,4.01,shadow,M.plank);
    B(-width+.05,-.155,.32,width-.05,-.071,3.93,c);
    B(-width-.047,-1.29,3.98,width+.047,-.035,4.30,i===3?STEEL:WALNUT,M.plank,stone,M.plaster);
    B(-width-.04,-.05,3.92,width+.04,-.017,4.007,tip,M.metal);
    joinery(m,f,i,width);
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
      const end=rackEnd(s);
      B(x-.529,-d+.418,.015,x+.529,end-.049,2.88,shadow,M.plank);
      B(x-.562,-d+.39,2.78,x+.562,end,3.01,stone);
      // 立柱收在两侧，货物不再和横穿整层的隔板重叠。
      for(const y of [-d+.584,-.812,end-.071])for(const k of [-1,1]){
        const x0=x+.495*k;
        B(x0-.028,y-.043,3,x0+.028,y+.043,8.37,STEEL,M.metal);
        for(const h of [3.028,5.855,8.153])B(x0-.033,y-.052,h,x0+.033,y+.052,h+.086,BRASS,M.metal);
      }
      for(const z of [5.624,8.31]){
        B(x-.543,-d+.468,z,x+.543,end,z+.16,WALNUT,M.plank);
        B(x-.533,-d+.444,z-.06,x+.533,end-.031,z+.02,BRASS,M.metal);
        B(x-.045,-d+.921,z-.067,x+.046,end-.132,z-.033,'#ffe2ad',M.glow);
      }
      if(i!==2)for(let j=0;j<4;j++){
        const u=side*(1.74+j*(w-2.21)/3);
        B(u-.061,-d+.37,2.68,u+.056,-d+.466,10.35,mix(c,stone,.36));
      }
    }
    m.pk(0);
  }
  // 柜台正面沿用门楣的图案和色带，中央留给店徽，台面及脚下不增加凸出的碰撞面。
  function joinery(m,f,i,width){
    const [base,light,shade,trim]=palettes[i],end=width-.098;
    const B=(...args)=>box(m,f,...args);
    B(-end,-.079,.303,end,-.053,.532,shade,M.plank);
    B(-end,-.071,.499,end,-.048,.549,trim,M.metal);
    for(const side of [-1,1]){
      const at=t=>side*(.875+(end-.875)*t);
      const rail=(a,b,z,h,c,mat=M.plank)=>B(at(a),-.075,z,at(b),-.047,z+h,c,mat);
      const inset=mix(base,light,.176);
      if(i===0){
        // 菜市的木嵌板与两侧提手。
        for(let j=0;j<5;j++)rail(j*.2+.009,j*.2+.194,.674,2.871,j%2?inset:mix(base,light,.082));
        rail(0,1,3.49,.214,shade);rail(.275,.725,2.94,.152,BRASS,M.metal);
      }else if(i===1){
        // 烤炉的拱顶与面包柜的赤陶砖拼花相呼应。
        const arc=(t,r)=>f(at(.5+.484*r*cos(t)),-.052,1.357+2.05*r*sin(t));
        for(let j=0;j<11;j++){
          const a=j*PI/11+.013,b=(j+1)*PI/11-.013;
          m.quad(arc(a,.774),arc(a,1),arc(b,1),arc(b,.774),j===5?trim:mix(base,light,j%2?.283:.44),M.plaster);
        }
        rail(.02,.12,.677,.684,inset);rail(.88,.98,.677,.684,inset);
        rail(.212,.788,1.189,.125,trim,M.metal);
      }else if(i===2){
        // 釉面嵌叶，依着枝条长出，避免同一条板复制到每家店。
        const stem=(t,z)=>f(at(t),-.049,z);
        for(let j=0;j<4;j++){
          const t=.107+.184*j,z=1.083+.472*j;
          m.quad(stem(t,z),stem(t+.034,z),stem(t+.22,z+.509),stem(t+.186,z+.509),inset,M.flat);
          for(const sign of [-1,1]){
            const a=t+.134,q=z+.338,tip=a+.146*sign,h=q+(sign<0?.96:.259);
            const left=stem(a+.031*sign,q+.417),right=stem(a+.131*sign,q+.024);
            m.tri(stem(a,q),left,stem(tip,h),inset,M.flat);
            m.tri(stem(a,q),right,stem(tip,h),mix(base,light,.361),M.flat);
          }
        }
      }else if(i===3){
        const dye=[light,'#b77554',trim,'#69967e'];
        for(let j=0;j<4;j++){
          const a=j*.232+.045;
          rail(a,a+.189,1.143+(j%2)*.521,2.547-(j%2)*.521,mix(base,dye[j],.65),M.cloth);
        }
        rail(0,1,3.559,.173,BRASS,M.metal);
      }else if(i===4){
        for(let j=0;j<3;j++)for(let k=0;k<13;k++){
          const wave=t=>1.14+j*.747+.343*sin(TAU*t+.341*j);
          const p=(t,h)=>f(at(t),-.045,wave(t)+h);
          const a=k/13,b=(k+1)/13;
          m.quad(p(a,0),p(b,0),p(b,.182),p(a,.182),mix(base,light,.21+.091*j),M.flat);
        }
      }else{
        for(let j=0;j<4;j++)rail(.074+j*.242,.184+j*.242,.93,2.432,inset,M.plaster);
        for(const h of [.759,3.351])rail(.019,.973,h,.176,mix(base,light,.367),M.metal);
      }
    }
  }
  function waterfront(m){
    const A=PP.ATELIER;
    if(A?.has('metroShell')){
      m.pk(7421);
      A.draw(m,'metroShell',30.7,15.75,datum,.737,.39);
    }
    if(A?.has('metroLettering')){
      m.pk(0);
      const start=m.p.length;
      A.draw(m,'metroLettering',0,0,datum);
      // 六个牌匾共用一份离线字形。只平移本次写入的花房字面，保留原法线和导出源。
      const s=sites[2],x=m.ox+s.cx,y=m.oy+s.cy+s.d+1.067;
      for(let j=start;j<m.p.length;j+=3){
        if(abs(m.p[j+1]-y)<.006&&abs(m.p[j]-x)<s.w)m.p[j+1]-=s.signInset;
      }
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
        box(m,f,dx-.044,y-b-.091,z+1.421,dx+.044,y-b-.042,z+5.773,PEARL,M.metal);
        box(m,f,dx-.492,y-b-.174,z+1.29,dx+.492,y-b,z+1.454,PEARL);
        box(m,f,dx-.469,y-b-.083,z+4.418,dx+.469,y-b-.043,z+4.543,STEEL,M.metal);
        for(let n=0;n<3;n++){
          const h=z+5.893-.166*n;
          box(m,f,dx-.535,y-b-.114-.076*n,h,dx+.535,y-b+.008,h+.073,STEEL,M.metal);
        }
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
    // 烘焙层的双排风扇和百叶。后窗与正门同轴，临海侧能看到铜质落水管。
    for(const x of [-2.344,2.344]){
      box(m,f,x-.729,-d-.124,14.322,x+.729,-d+.056,18.263,'#d8b99c',M.plaster);
      disc(m,f,x,-d-.143,16.315,.551,1.351,BRASS,M.metal,22);
      disc(m,f,x,-d-.17,16.315,.479,1.174,DARK,M.metal,22);
      disc(m,f,x,-d-.219,16.315,.114,.278,BRASS,M.metal,9);
      for(let j=-3;j<=3;j++){
        const y=-d-.229,r=.493*Math.sqrt(1-j*j/16);
        tube(m,f,[x-r,y,16.315+j*.307],[x+r,y,16.315+j*.307],.014,.014,'#a37a5a',M.metal,4);
      }
      const u=Math.sign(x)*(w-.356);
      spire(m,f,u,-d-.093,11.543,21.447,.064,.065,BRASS,M.metal,7);
      for(const h of [12.141,14.621,18.864,20.715])spire(m,f,u,-d-.093,h,h+.13,.091,.083,STEEL,M.metal,7);
    }
    box(m,f,-1.019,-d-.063,13.798,1.019,-d+.074,18.765,'#6d9da7',M.metal);
    box(m,f,-.042,-d-.114,13.805,.041,-d-.061,18.786,red,M.plank);
    for(const h of [13.72,15.869,18.731])
      box(m,f,-1.087,-d-.159,h,1.087,-d-.059,h+.118,PEARL);
    kitchenGarden(m,f,0,-d-.249,13.726,1.093,1);
    for(const k of [-1,1])tube(m,f,[.873*k,-d,13.108],[.873*k,-d-.389,13.798],.032,.032,BRASS);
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
  function towerPoint(a,t,margin=0,dz=0){
    const x=(3.856-1.281*t+margin)*cos(a)+.58*t+.23*sin(1.38*PI*t);
    const y=(3.67-.599*t+margin)*sin(a)-.29-.32*t;
    const z=12.18+t*30.55+t*t*(5.812*cos(a)-3.413*sin(a));
    return sites[5].pt(x,y,z+dz);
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
    const outline=towerPoint;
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
  function bakeOvens(m,hour,ms){
    const s=sites[1],f=s.pt,y=-s.d+.591;
    const hot=PP.METRO?.staffed?.(s.id,hour)??(hour>=6&&hour<19);
    m.pk(s.pk);
    for(const x of [-2.344,2.344]){
      if(hot){
        quad(m,f,x-.393,y+.263,5.52,x+.389,y+.263,6.802,'#c4632d',M.glow);
        for(let j=0;j<3;j++){
          const u=x+(j-1)*.24;
          oval(m,f,u,y+.264,5.938,.113,.071,.193,'#ffd878',M.glow,7,4);
        }
      }
      const a=hot?(ms%4700)*TAU/4700:0;
      for(let j=0;j<5;j++){
        const b=a+j*TAU/5;
        const p=(theta,r)=>f(x+cos(theta)*r,-s.d-.201,16.315+2.45*sin(theta)*r);
        m.quad(p(b,.093),p(b+.449,.071),p(b+.904,.371),p(b+.206,.402),STEEL,M.metal);
      }
    }
    m.pk(0);
  }

  function instruments(m,dusk){
    const f=sites[5].pt,when=new Date(Date.now()),minute=when.getMinutes()+when.getSeconds()/60;
    const hour=(when.getHours()%12)+minute/60;
    windows(m,when.getHours()+minute/60,dusk);
    for(const [a,r,w,y,c] of [[hour/12,.67,.073,3.782,SLATE],[minute/60,.997,.044,3.846,DARK],
      [when.getSeconds()/60,1.07,.019,3.921,'#bf573e']]){
      const x=sin(TAU*a),z=2.45*cos(TAU*a);
      tube(m,f,[-.118*x,y,23.12-.118*z],[x*r,y,23.12+r*z],w,w*.52,c,M.metal,6);
    }
    disc(m,f,0,3.97,23.12,.085,.208,BRASS,M.metal,10);
    bakeOvens(m,when.getHours(),when.getTime());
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
  function clothBuild(i,lod,staff){
    const [skin,hair,shirt,coat,trousers,iris,scale]=citizens[i],female=[0,2,4,7,8].includes(i);
    const senior=i===7,baker=i===1,runner=i===6,apron=staff&&i<4,vest=i===4||runner||i===9;
    const w=(baker?.103:senior?.062:female?-.013:.049),n=lod===2?16:lod===1?10:6;
    const torso=new Mesh(),head=new Mesh(),eyes=[new Mesh(),new Mesh()],parts={torso,head,open:eyes[0],blink:eyes[1]};
    const near=lod===2,mid=lod>0;
    const blush=mix(skin,'#cf6153',.159),shadow=mix(skin,'#844133',.253),hairShadow=mix(hair,'#201724',.4);
    const suit=i===5,cut=apron||!staff&&i<4?shirt:coat;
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
      if(senior){
        turn(torso,world,0,0,0,[[1.938,.532,.537,.053],[2.071,.53,.524,.041],[2.694,.484,.42,.04],
          [3.261,.451,.318]],q=>q?trousers:mix(trousers,PEARL,.23),M.cloth,n);
        if(mid){
          for(let k=0;k<5;k++)oval(torso,world,-.193+.053*cos(k*TAU/5),.336,4.943+.129*sin(k*TAU/5),.041,.038,.084,'#ffe2a1',M.metal,6,3);
          oval(torso,world,-.193,.376,4.943,.038,.04,.079,BRASS,M.metal,6,3);
        }
      }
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
    if(!staff&&i<4){
      // 收工后卸下围裙，仍保留各自的领巾、上衣和随身袋。
      turn(torso,world,0,.01,3.042,[[0,.411+w,.313],[.181,.428+w,.315]],coat,M.cloth,n);
      if(mid){
        strip(torso,world,[[-.255,.114,5.382],[-.246,.277,5.152],[.111,.392,4.232],
          [.349,.326,3.811],[.43,.079,3.239]],.04,'#8b5944',M.plank,5);
        roundBox(torso,world,.363,.166,2.918,.187,.192,.884,.076,coat,M.cloth,2);
        box(torso,world,.315,.356,3.29,.411,.377,3.527,BRASS,M.metal);
      }
    }
    if(runner){
      roundBox(torso,world,0,-.443,3.11,.447,.236,1.965,.084,'#315d87',M.cloth,1);
      patch(torso,world,-.353,-.598,.353,-.277,5.083,shirt,M.cloth);
      for(const s of [-1,1]){
        tube(torso,world,[s*.305,-.253,3.07],[s*.383,.175,5.033],.071,.05,DARK,M.cloth,4);
        tube(torso,world,[s*.383,.175,5.033],[s*.37,-.293,5.216],.061,.058,DARK,M.cloth,4);
      }
    }
    limbModels(parts,i,staff,near,mid,shirt,cut,trousers,skin,vest);
    props(parts,i,staff,near,mid);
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
    hairstyle(head,i,near,mid,hair,hairShadow,wide,staff);
    return {...bindParts(parts),w,scale};
  }

  // 膝、肘、腕和鞋底都有独立支点。所有长度用同一套身材，屈膝不会拉长小腿。
  function limbModels(parts,i,staff,near,mid,shirt,cut,trousers,skin,vest){
    const k=near?10:mid?8:6,runner=i===6,short=i===2||runner,sleeve=vest?shirt:cut;
    const shoe=i===8?'#91533a':runner?'#d08b39':i===4?'#41637c':'#775142';
    const cuff=mix(sleeve,IVORY,.37);
    for(let j=0;j<2;j++){
      const s=j?1:-1;
      const thigh=parts['thigh'+j]=new Mesh(),shin=parts['shin'+j]=new Mesh(),boot=parts['boot'+j]=new Mesh();
      const upper=parts['upper'+j]=new Mesh(),lower=parts['lower'+j]=new Mesh(),hand=parts['hand'+j]=new Mesh();
      turn(thigh,world,0,0,0,[[-1.502,.099,.105],[-1.359,.139,.143,.013],[-.588,.153,.167],[.181,.178,.197]],
        trousers,M.cloth,k);
      turn(shin,world,0,0,0,[[-1.432,.121,.127],[-1.274,.116,.132],[-.715,.122,.147,-.014],
        [-.186,.131,.132],[.057,.139,.144],[.162,.106,.122]],trousers,M.cloth,k);
      if(mid)turn(shin,world,0,0,-1.36,[[0,.126,.136],[.123,.127,.138]],mix(trousers,PEARL,.16),M.cloth,k);
      // 皮质鞋面、分色外底和鞋带。鞋底的最低点与抬脚计算共用。
      turn(boot,world,0,.084,0,[[-.36,.139,.245],[-.256,.145,.257],[-.198,.143,.253],
        [-.058,.137,.244],[.052,.124,.194,-.043],[.192,.115,.127,-.073]],
        q=>q<2?DARK:q===2?PEARL:shoe,M.flat,k);
      if(near)for(let h=0;h<2;h++){
        const q=.156-h*.06;
        tube(boot,world,[-.069,q,.057+h*.058],[.067,q,.06+h*.058],.012,.012,PEARL,M.cloth,4);
      }
      turn(upper,world,0,0,0,[[-1.205,.099,.106],[-1.067,.127,.13],[-.424,.143,.164],
        [-.125,.16,.167],[.146,.132,.119],[.246,.057,.068]],q=>short&&q<2?cuff:sleeve,M.cloth,k);
      turn(lower,world,0,0,0,[[-1.122,.079,.084],[-.838,.095,.094],[-.742,.108,.11],
        [-.316,.121,.114],[.014,.121,.117],[.152,.086,.095]],q=>short||q===0?skin:q<3?cuff:sleeve,short?M.flat:M.cloth,k);
      if(!short&&mid){
        turn(lower,world,0,0,-.947,[[0,.107,.109],[.179,.116,.119]],cuff,M.cloth,k);
        if(near)oval(lower,world,s*.105,0,-.868,.015,.031,.066,BRASS,M.metal,6,3);
      }
      const c=i===9?'#d8b17d':skin;
      turn(hand,world,0,0,0,[[-.222,.049,.053],[-.142,.088,.074],[.017,.116,.089],
        [.147,.106,.081],[.211,.067,.054]],c,M.flat,k);
      if(mid){
        oval(hand,world,-s*.105,.033,.037,.045,.052,.157,c,M.flat,7,3);
        for(let b=0;b<4;b++){
          const x=(b-1.5)*.049*s;
          const h=staff?.128+.043*sin(b):.095;
          oval(hand,world,x,.025,.144,.033,.056,h,c,M.flat,near?7:5,3);
        }
      }
    }
  }

  // 手边按职业携带小物。动态网格只表现日常动作，不改变背包或订单。
  function props(parts,i,staff,near,mid){
    if(!staff&&i<6)return;
    const q=parts.detail=new Mesh(),k=near?12:mid?8:6;
    if(staff){
      if(i===0){
        turn(q,world,0,0,0,[[0,.077],[.071,.142],[.329,.168],[.568,.144],[.682,.083],[.63,.021]],
          j=>j<2?'#a64735':j<4?'#d95646':'#ef8054',M.flat,k);
        tube(q,world,[0,0,.61],[.041,.012,.848],.017,.012,WALNUT,M.plank,4);
        leaflet(q,[.02,.007,.75],.23,.16,.065,.136,'#7da951');
      }else if(i===1){
        roundBox(q,world,0,.012,0,.24,.126,.181,.066,'#b27848',M.plank,2);
        for(const x of [-.116,.014,.131])oval(q,world,x,.014,.224,.099,.12,.24,'#efb25b',M.flat,7,3);
        box(q,world,-.048,-.116,.027,.054,.145,.392,PEARL,M.cloth);
      }else if(i===2){
        tube(q,world,[0,0,-.029],[-.113,.028,.826],.017,.016,'#548544',M.leaf,4);
        leaflet(q,[-.04,0,.346],-.43,.248,.066,.287,'#82a463');
        florets(q,[-.113,.028,.81],.477,.178,'#f3ad93',6,-1.633);
      }else if(i===3){
        spool(q,world,0,0,0,'#e6a057',.141,.672);
      }else if(i===4){
        parcel(q,world,0,.008,0,.216,.168,.703,2);
      }else{
        roundBox(q,world,0,0,-.093,.223,.067,.854,.036,TEAL,M.plank,1);
        quad(q,world,-.189,.071,.012,.189,.071,.704,IVORY);
        for(let j=0;j<4;j++)quad(q,world,-.142,.078,.109+.13*j,.108*(1-(j%2)*.48),.078,.151+.13*j,STEEL);
        box(q,world,-.083,.06,.653,.075,.081,.788,BRASS,M.metal);
      }
    }else if(i===6){
      roundBox(q,world,0,0,-.105,.143,.083,.581,.053,DARK,M.metal,1);
      quad(q,world,-.111,.086,.031,.11,.086,.414,'#9ed2ca',M.flat);
      for(let k=0;k<5;k++)quad(q,world,-.083+.034*k,.092,.135,-.064+.034*k,.092,.285,k%2?TEAL:STEEL);
      if(mid)disc(q,world,0,.088,-.034,.031,.068,BRASS,M.metal,6);
    }else if(i===7){
      // 菜篮的提梁在掌心闭合，瓜果底面都落在篮中。
      turn(q,world,0,0,0,[[-1.895,.241,.145],[-1.739,.296,.188],[-.904,.369,.221],[-.818,.357,.218]],
        '#bf844f',M.plank,k);
      for(let h=0;h<(mid?6:2);h++){
        const t=h/(mid?5:1),r=.297+.073*t,d=.194+.039*t;
        turn(q,world,0,0,-1.746+.849*t,[[0,r,d],[.058,r,d]],h%2?'#936744':'#f1c283',M.plank,k);
      }
      for(const s of [-1,1])strip(q,world,[[s*.322,.02,-.823],[s*.267,.015,-.428],[s*.128,0,-.116],[0,0,-.041]],.03,'#ad7546',M.plank,5);
      oval(q,world,-.092,.018,-.801,.154,.139,.309,'#df6b42',M.flat,7,3);
      oval(q,world,.135,.079,-.862,.143,.104,.261,'#f5b753',M.flat,7,3);
      for(let j=0;j<6;j++){
        const a=.253+j*.843;
        leaflet(q,[.118,-.069,-.987],a,.214,.087,.618+.173*sin(a*2),j%2?'#478e66':'#a6b756');
      }
    }else if(i===8){
      // 相机连同取景窗和伸出的镜筒一起抬到眼前，肩带两端另按姿态绘制。
      roundBox(q,world,0,0,-.372,.289,.125,.714,.06,'#293746',M.metal,2);
      box(q,world,-.266,-.125,.209,.267,.123,.379,'#b7ac91',M.metal);
      box(q,world,-.136,-.142,.338,.102,.119,.525,DARK,M.metal);
      spire(q,world,.181,.021,.358,.432,.049,.05,BRASS,M.metal,6);
      tube(q,world,[-.04,.107,-.05],[-.04,.215,-.05],.158,.148,STEEL,M.metal,k);
      for(const [h,r,c] of [[.219,.149,BRASS],[.227,.125,'#142e46'],[.236,.072,'#3c7188']])
        disc(q,world,-.04,h,-.05,r,r*2.45,c,M.metal,k);
      disc(q,world,-.071,.247,.008,.022,.051,IVORY,M.flat,7);
      if(mid)for(const s of [-1,1])box(q,world,s*.26-.034,-.026,.022,s*.26+.035,.071,.184,BRASS,M.metal);
    }else if(i===9){
      const colors=['#92643a','#c59a57','#e6ba6d'];
      tube(q,world,[0,0,.534],[0,0,5.542],.027,.023,'#ad8551',M.plank,6);
      spire(q,world,0,0,3.417,4.43,.036,.036,TEAL,M.cloth,6);
      spire(q,world,0,0,5.532,5.683,.031,.034,TEAL,M.metal,6);
      turn(q,world,0,0,0,[[.043,.241,.104],[.532,.126,.096],[.856,.074,.063]],'#ad7745',M.plank,k);
      for(let j=0;j<11;j++){
        const x=(j-5)*.042;
        tube(q,world,[.38*x,.03,.661],[x,.077+.013*cos(j),.071+.028*cos(j*3)],.027,.026,colors[j%3],M.plank,4);
      }
      turn(q,world,0,0,.567,[[0,.129,.106],[.17,.117,.089]],TEAL,M.cloth,k);
    }
  }

  function hairstyle(head,i,near,mid,hair,deep,wide,staff){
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
    if(mid&&!(i===1&&staff)&&i!==7){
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
    if(i===1&&staff){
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
  // 同一部件内按位置、法线、材质与颜色合并重复顶点，保留衣领、五官处的硬边。
  // 仍用场景自己的 actorBatch 上传索引。无批绘的离线巡检从同一张索引表展开。
  function bindParts(parts){
    const P=[],N=[],C=[],I=[],M=[],ranges={};
    for(const [key,g] of Object.entries(parts)){
      const from=P.length,first=I.length,{p,n,c,m}=g;
      let size=64;
      while(size<m.length*1.5)size*=2;
      const slots=new Int32Array(size);
      for(let i=0,j=0;i<m.length;i++,j+=3){
        let h=(ir(p[j]*8191)*73856093^ir(p[j+1]*8191)*19349663^ir(p[j+2]*8191)*83492791^
          ir(n[j]*3301)^ir(n[j+1]*9719)^ir(c[j+1]*653)^m[i]*71)&(size-1);
        let k;
        for(;;h=(h+1)&(size-1)){
          const prev=slots[h]-1;
          if(prev<0){
            slots[h]=i+1;k=P.length/3;
            P.push(p[j],p[j+1],p[j+2]);N.push(n[j],n[j+1],n[j+2]);C.push(c[j],c[j+1],c[j+2]);
            break;
          }
          const b=prev*3;
          if(m[i]===m[prev]&&p[b]===p[j]&&p[b+1]===p[j+1]&&p[b+2]===p[j+2]&&n[b]===n[j]&&
             n[b+1]===n[j+1]&&n[b+2]===n[j+2]&&c[b]===c[j]&&c[b+1]===c[j+1]&&c[b+2]===c[j+2]){
            k=I[first+prev];break;
          }
        }
        I.push(k);
        if(i%3===0)M.push(m[i]%32);
      }
      ranges[key]={from,to:P.length};
    }
    const indices=P.length/3>65535?Uint32Array:Uint16Array;
    const template={P:new Float32Array(P),N:new Float32Array(N),C:new Float32Array(C),M:new Uint8Array(M),I:new indices(I)};
    return {template,ranges,P:template.P.slice(),N:template.N.slice()};
  }
  function submitModel(m,model,id){
    const {template,P,N}=model,pk=id*32;
    if(m.capturePet?.(template,P,N,pk))return;
    const {C,I,M}=template;
    for(let i=0;i<I.length;i++){
      const j=I[i]*3;
      m.p.push(P[j],P[j+1],P[j+2]);m.n.push(N[j],N[j+1],N[j+2]);
      m.c.push(C[j],C[j+1],C[j+2]);m.m.push(M[(i/3)|0]+pk);m.w.push(-1);
    }
  }
  // 局部 +y 为朝前方向。各部件先在等比例坐标中转动，最后才换回游戏的高度单位。
  const HZ=2.83/1.155;
  function stamp(rig,key,p,yaw,pitch,scale){
    const sy=sin(yaw),cy=cos(yaw),sp=sin(pitch),cp=cos(pitch);
    const ox=p[0],oy=p[1],oz=p[2];
    const {P:q,N:n}=rig.template,{P,N}=rig,{from,to}=rig.ranges[key];
    for(let j=from;j<to;j+=3){
      const x=q[j],y=q[j+1]*cp-q[j+2]*sp/HZ,z=q[j+1]*HZ*sp+q[j+2]*cp;
      const u=n[j],v=n[j+1]*cp-n[j+2]*sp,h=n[j+1]*sp+n[j+2]*cp;
      P[j]=ox+scale*(sy*x+cy*y);P[j+1]=oy+scale*(sy*y-cy*x);P[j+2]=oz+scale*z;
      N[j]=sy*u+cy*v;N[j+1]=sy*v-cy*u;N[j+2]=h;
    }
  }
  function gait(i,t,p,scale){
    const stride=p.step||0,rate=i===6?.932:i===7?.723:.804;
    const beat=t*rate+i*.147;
    const swing=sin(beat*TAU)*stride,sway=cos(beat*TAU)*stride;
    let hip=2.946+(.057*cos((beat-.214)*TAU*2)-.024)*stride;
    const feet=[];
    for(let j=0;j<2;j++){
      const phase=(beat+.5*j)%1,w=clamp(phase/.424);
      const lift=sin(PI*w)**2*stride;
      const walk=phase<.424?smooth(w)-.5:.5-(phase-.424)/.576;
      const pitch=-.193*sin(TAU*w)*stride;
      const sole=.36*cos(pitch)+HZ*(pitch<0?.329:.161)*abs(sin(pitch));
      feet[j]={x:(j?1:-1)*.172,v:walk*.576*(p.pace||0)*stride/(rate*scale)+.031,z:sole+.288*lift,pitch};
      hip=min(hip,feet[j].z+Math.sqrt(max(0,2.712**2-(feet[j].v*HZ)**2)));
    }
    return {stride,swing,sway,hip,feet};
  }
  // 双骨解算。落脚段的鞋底沿地面反向平移，支撑脚不会跟随躯干一起上下浮动。
  function stepLeg(j,foot,hip,place){
    const x=foot.x,z=hip-foot.z,dy=foot.v*HZ,len=hypot(dy,z),angle=Math.atan2(dy,z);
    const a=1.369,b=1.36,clampAngle=x=>Math.acos(max(-1,min(1,x)));
    const knee=angle+clampAngle((a*a+len*len-b*b)/(2*a*len));
    const shin=angle-clampAngle((b*b+len*len-a*a)/(2*b*len));
    place('thigh'+j,x,0,hip,knee);
    place('shin'+j,x,sin(knee)*a/HZ,hip-cos(knee)*a,shin);
    place('boot'+j,x,foot.v,foot.z,foot.pitch);
  }
  function reachArm(j,shoulder,target,palm,place){
    const s=j?1:-1,[x,y,z]=shoulder;
    const a=(target[0]-x)*HZ,b=(target[1]-y)*HZ,c=target[2]-z;
    const d=hypot(a,b,c)||.01,dx=a/d,dy=b/d,dz=c/d;
    // 手肘偏向身体外侧与后方，手掌朝向独立，不随小臂翻转。
    const ex=s*.513,ey=-.907,ez=-.61,k=ex*dx+ey*dy+ez*dz;
    const [px,py,pz]=norm(ex-k*dx,ey-k*dy,ez-k*dz);
    const length=1.105,r=Math.sqrt(max(0,length*length-.25*d*d));
    const u=a*.5+px*r,v=b*.5+py*r,w=c*.5+pz*r;
    const pitch=(x,y,z)=>Math.atan2(hypot(x,y),-z);
    place('upper'+j,x,y,z,pitch(u,v,w),Math.atan2(-u,v));
    place('lower'+j,x+u/HZ,y+v/HZ,z+w,pitch(a-u,b-v,c-w),Math.atan2(u-a,b-v));
    place('hand'+j,...target,palm);
  }
  function inhabitant(m,i,p,o){
    const t=o.t??0,dist=o.player?hypot(p.u-o.player.u,p.v-o.player.v):33;
    const staff=p.pk<7410,quality=dist<6.84?2:dist<12.1?1:0,key=i+quality*10+(staff?30:0);
    if(staff&&o.player&&dist>8.73){
      const s=sites[i];
      if((o.player.u-s.cx)*s.dx+(o.player.v-s.cy)*s.dy<-.312)return;
    }
    let rig=outfits.get(key);
    if(!rig){rig=clothBuild(i,quality,staff);outfits.set(key,rig);}
    const {scale,w}=rig;
    const wave=.57*sin(t*2.46+i*2.64)+.43*cos(t*1.532+i);
    const {swing,sway,hip,feet}=gait(i,t,p,scale);
    const roll=.019*sway,bob=hip-2.946+.034*wave;
    const y=p.yaw,sy=sin(y),cy=cos(y),yaw=y+.052*swing;
    const toWorld=(x,v,z)=>[p.u+scale*(sy*x+cy*v),p.v+scale*(sy*v-cy*x),p.z+scale*z];
    const place=(key,x,v,z,pitch=0,turn=0,k=1)=>stamp(rig,key,toWorld(x,v,z),y+turn,pitch,scale*k);
    const close=smooth((6.06-dist)/2.772);
    const phase=t*(.832+.017*i)+i*2.374;
    const shot=i===8?p.stop*smooth((sin(phase)+.81)/.877):0;
    let look=.123*sin(t*.723+i*2.19)+.068*sin(phase*1.617);
    if(o.player&&close){
      const heading=Math.atan2(o.player.v-p.v,o.player.u-p.u)-y;
      look+=max(-.57,min(.57,Math.atan2(sin(heading),cos(heading))))*close;
    }
    const near=close*smooth((1.19-abs(look))/.566);
    const hello=staff?near*smooth((sin(phase)-.42)/.449):0;
    const tilt=staff?-.119*(1-near):i===9?-.13*p.stop:i===6?-.169*p.stop:0;
    const nod=(staff?.096:-.025)*close*sin(t*2.41+i)*(.32+.63*hello);
    stamp(rig,'torso',toWorld(roll,0,bob),yaw,.006*wave,scale);
    const headAt=toWorld(1.23*roll,.027,6.626+bob);
    const angle=y+look*(1-shot),pitch=(-.046+.038*sin(t*1.33+i*.893)+tilt+nod)*(1-shot);
    stamp(rig,'head',headAt,angle,pitch,scale);
    // 闭眼网格随头一起缓存。眨眼时把另一套眼睑收到脸内，不改变渲染批次的顶点布局。
    const closed=(t*(.909+i*.017)+i*.714)%3.761<.117;
    stamp(rig,'open',headAt,angle,pitch,scale*(closed?.56:1));
    stamp(rig,'blink',headAt,angle,pitch,scale*(closed?1:.56));
    const hands=[];
    for(let j=0;j<2;j++){
      stepLeg(j,feet[j],hip,place);
      const s=j?1:-1,x=s*(.526+w)+roll;
      const v=.163-.248*s*swing,z=3.037+.184*abs(swing)+bob;
      hands[j]={at:[x,v,z],pitch:PI+.37*s*swing};
    }
    if(staff){
      const x=.377+.037*sin(phase*.91),v=.568+.032*wave,z=4.661+bob+.107*cos(phase);
      hands[1]={at:[x,v,z],pitch:-1.32};
      place('detail',x,v,z+.181,-.069+.047*wave);
      const b=.142*sin(phase*1.816);
      hands[0]={at:[-.469+.088*wave-hello*(.293+.103*sin(t*6.01)),.529-.129*hello,4.756+b+bob+hello*1.431],
        pitch:-1.373+hello*(1.203+.138*sin(t*4.74))};
    }else if(i===6){
      const scan=p.stop;
      const x=.482-.226*scan,v=.304+.238*scan,z=3.23+bob+scan*1.499;
      hands[1]={at:[x,v,z],pitch:-.568};
      place('detail',x-.039,v+.076,z+.038,-.142+.476*scan);
    }else if(i===7){
      const z=4.324+bob+.024*swing;
      for(let k=0;k<2;k++)hands[k]={at:[k?.131:-.131,.738,z-.124],pitch:-.571};
      place('detail',0,.747,z,.024*swing);
    }else if(i===8){
      const x=.159*shot,v=.472+.149*shot,h=4.203+1.898*shot+bob;
      place('detail',x,v,h,.028*swing);
      for(let j=0;j<2;j++){
        const s=j?1:-1;
        const arm=.18+.82*shot;
        const target=hands[j].at,q=[x+.301*s,v-.071,h-.086];
        hands[j]={at:q.map((v,k)=>target[k]+arm*(v-target[k])),pitch:PI+(1.61-PI)*arm};
        m.pk(p.pk);
        const start=toWorld(s*.292,.121,5.201+bob),end=toWorld(x+s*.256,v-.022,h+.096);
        const mid=toWorld(s*(.232+.093*shot),.381+.028*shot,4.842+.132*shot+bob);
        m.stem(start,mid,.014,.015,WALNUT,M.cloth,4);
        m.stem(mid,end,.014,.014,WALNUT,M.cloth,4);
        m.pk(0);
      }
    }else if(i===9){
      const sweep=p.stop*sin(t*3.743);
      const x=.538-.062*p.stop,v=.353+.046*sweep;
      const tilt=.134+.037*sweep,h=.052+.273*(1-p.stop)+.053*abs(swing);
      const z=3.931+bob;
      const theta=-.741*sweep;
      const reach=(z-h)*Math.tan(tilt)/HZ;
      hands[1]={at:[x,v,z],pitch:-.217};
      place('detail',x-sin(theta)*reach,v+cos(theta)*reach,h,tilt,theta);
    }
    for(let j=0;j<2;j++){
      const s=j?1:-1;
      reachArm(j,[s*(.427+w)+roll,.015-s*.019*swing,5.086+bob],hands[j].at,hands[j].pitch,place);
    }
    if(!staff)(m.feet||=[]).push([p.u,p.v,p.z,3.29*scale,y,0]);
    submitModel(m,rig,p.pk);
  }
  function community(m,o){
    for(const [i,s] of sites.entries()){
      const staff=PP.METRO?.staffed?PP.METRO.staffed(s.id):true;
      if(!staff)continue;
      const [u,v,z]=s.pt(0,i===2?-1.999:i===4?-2.052:-2.158,0);
      inhabitant(m,i,{u,v,z,pk:s.pk,yaw:Math.atan2(s.dy,s.dx)},o);
    }
    const actors=people(o.t,undefined,o.player);
    for(const p of actors)inhabitant(m,p.style,p,o);
  }

  // 商品的形状、器具和包装要让人隔着街也知道这里经营什么。
  const rackEnd=s=>min(1.753,s.d-2.12);
  function rackY(s,j,count,r){
    const a=rackEnd(s)-r-.058,b=-s.d+1.023+r;
    return a+(b-a)*j/(count-1);
  }
  // 橱窗四组鲜果和根菜，店内六组蛋蔬。每种货分两个六格筐，先从左右两筐的外侧卖起。
  const produce=['apple','peach','pear','carrot','henegg','potato','tomato','corn','berry','cabbage'];
  function tray(s,kind,slot){
    if(kind<4){
      const x=(kind<2?-1:1)*(s.w+1.086)*.5+(slot-.5)*.947;
      return [x,s.d-(kind%2?1.648:.768),kind%2?3.591:2.941];
    }
    const x=(kind<6?-1:1)*(s.w-.706),y=rackY(s,(kind%2)*2+slot,4,.385);
    return [x,y,kind>=8?5.784:3.01];
  }
  function fruitBox(m,f,x,y,z,kind){
    const crate='#ad754b',raw='#d7a66c';
    const paper=kind===4?'#cab990':'#f0d5a2';
    box(m,f,x-.422,y-.356,z,x+.422,y+.356,z+.11,crate,M.plank);
    box(m,f,x-.407,y-.34,z+.109,x+.407,y+.34,z+.164,paper,M.cloth);
    for(const s of [-1,1]){
      box(m,f,x-.428,y+s*.36-.018,z+.058,x+.428,y+s*.36+.018,z+.439,crate,M.plank);
      box(m,f,x+s*.421-.019,y-.353,z+.069,x+s*.421+.019,y+.353,z+.464,raw,M.plank);
      for(const t of [-1,1]){
        const a=x+s*.395,b=y+t*.339;
        box(m,f,a-.036,b-.021,z,a+.036,b+.021,z+.528,raw,M.plank);
      }
    }
  }
  function fruit(m,s,kind,j){
    const [x,y,z]=tray(s,kind,j%2),f=s.pt,n=ir(j/2);
    const u=x+(n%3-1)*.266+.004*random(kind,j),v=y+(ir(n/3)-.5)*.325,h=z+.164;
    const c0=['#df5944','#e88675','#91ae4c','#e57837','#ffe2b2','#b58a56','#dc4735','#ffbf48','#ce414a','#81ae52'][kind];
    const glaze=kind===1?'#ffd4a7':kind===2?'#d8d269':'#ffdc95';
    const c=mix(c0,glaze,.21*random(j,kind)),a=kind+j*2.4;
    if(kind===3){
      turn(m,f,u,v,h,[[0,.038],[.382,.105],[.577,.113],[.67,.063]],c,M.flat,6);
      for(let k=0;k<3;k++)leaflet(m,f(u,v,h+.636),k*2.095+j,.118,.039,.287,'#6f994c');
    }else if(kind===4){
      turn(m,f,u,v,h,[[0,.054],[.123,.103],[.316,.111],[.499,.088],[.579,.032]],c,M.flat,7);
    }else if(kind===5){
      turn(m,f,u,v,h,[[0,.078,.067],[.093,.11,.122],[.277,.123,.142],[.433,.09,.091],[.464,.035,.042]],c,M.flat,7);
    }else if(kind===7){
      turn(m,f,u,v,h,[[0,.081],[.253,.107],[.633,.106],[.91,.081],[.992,.04]],k=>k<2?'#7eaa46':c,M.flat,7);
      for(let k=0;k<4;k++)leaflet(m,f(u,v,h+.18),a+k*PI*.5,.117,.047,.61-.056*k,'#88aa54',.44,1.11);
    }else if(kind===8){
      turn(m,f,u,v,h,[[0,.047],[.164,.089],[.368,.113],[.459,.074]],k=>k<1?'#962137':c,M.flat,7);
      for(let k=0;k<4;k++)leaflet(m,f(u,v,h+.461),a+k*PI*.5,.115,.031,-.012,'#638745');
    }else if(kind===9){
      turn(m,f,u,v,h,[[0,.063],[.151,.111],[.452,.113],[.578,.072],[.604,.026]],c,M.flat,7);
      for(let k=0;k<6;k++)leaflet(m,f(u,v,h+.084),a+k*TAU/6,.119,.069,.514,k%2?'#729547':'#b1cb6d',.43,1.764);
    }else{
      const pear=kind===2;
      turn(m,f,u,v,h,[[0,.061],[.089,.116],[.291,.128],[.454,pear?.09:.119],
        [pear?.619:.559,pear?.058:.072],[pear?.632:.531,.021]],k=>k<2?mix(c,WALNUT,.212):k>3?mix(c,glaze,.269):c,M.flat,7);
      const pt=f(u,v,h+(pear?.618:.516));
      m.stem(pt,f(u+.026*cos(a),v+.026*sin(a),h+(pear?.726:.624)),.009,.007,WALNUT,M.plank,4);
      if(kind===6)for(let k=0;k<5;k++)leaflet(m,f(u,v,h+.568),a+k*TAU/5,.112,.031,-.023,'#578048');
      else leaflet(m,pt,a,.123,.055,.126,'#609049');
    }
  }
  function dairy(m,f,x,y,z){
    turn(m,f,x,y,z,[[0,.137],[.076,.146],[.83,.146],[.948,.125],[1.056,.078],[1.203,.078]],
      k=>k<2?'#e5e7d8':'#fff5da',M.plaster,9);
    spire(m,f,x,y,z+1.176,z+1.304,.097,.1,TEAL,M.metal,7);
    spire(m,f,x,y,z+.241,z+.715,.151,.151,'#6295a7',M.flat,7);
    for(const sign of [-1,1]){
      const p=(u,h)=>f(x+.152*sign,y+u,z+h);
      m.tri(p(-.056,.399),p(.056,.399),p(0,.637),IVORY,M.flat);
      m.tri(p(.056,.399),p(-.056,.399),p(0,.326),IVORY,M.flat);
    }
  }
  // 烘焙柜。刻花饼干、奶油蛋糕和热面包都从同一层托盘的实际高度起算。
  function milkLoaf(m,f,x,y,z,crust){
    // 一条奶香排包分三团醒发。两道浅色绽口沿端面一直收到托盘边，隔着玻璃也能看清。
    const profile=[[-.247,.069,.272],[-.216,.142,.504],[-.163,.173,.615],[-.112,.169,.58],
      [-.081,.141,.474],[-.053,.17,.604],[0,.184,.681],[.058,.17,.619],
      [.083,.143,.486],[.116,.171,.581],[.169,.174,.629],[.218,.139,.498],[.248,.066,.267]];
    const rings=profile.map(([dx,w,h])=>Array.from({length:10},(_,i)=>{
      const a=TAU*i/10,t=sin(a);
      return f(x+dx+.014*t,y+w*cos(a),z+h*max(0,.412+.588*t));
    }));
    const j=m.p.length;
    loft(m,rings,i=>i===4||i===8?'#ffe2aa':i===0||i===12?'#dfa253':mix('#d98430',crust,.461),M.flat,true);
    const light=rgb('#ffdb91'),burnt=rgb('#ac5523'),base=m.oz+f(0,0,z)[2];
    for(let i=j;i<m.p.length;i+=3){
      const h=m.p[i+2]-base,k=.78*smooth((.407-h)/.23),top=.29*smooth((h-.43)/.17);
      for(let a=0;a<3;a++)m.c[i+a]=m.c[i+a]*(1-k-top)+k*light[a]+top*burnt[a];
    }
  }
  function pastry(m,f,x,y,z,j){
    const crust=['#c27838','#d29144','#d9a460','#ac632e'][j%4],cream='#f9d893';
    if(j%3===0){
      for(let h=0;h<3;h++)spire(m,f,x,y,z+h*.106,z+(h+1)*.106,.199,.193,h%2?crust:'#df9b53',M.flat,7);
      for(let k=0;k<6;k++){
        const a=k*TAU/6;
        spire(m,f,x+.104*cos(a),y+.104*sin(a),z+.316,z+.334,.021,.021,'#905034',M.flat,4);
      }
    }else if(j%3===1){
      milkLoaf(m,f,x,y,z,crust);
    }else{
      turn(m,f,x,y,z,[[0,.184],[.189,.189],[.277,.188],[.437,.191],[.484,.174]],
        j=>j===2?'#a44b36':j===4?'#fff1d6':cream,M.flat,8);
      spire(m,f,x,y,z+.473,z+.558,.188,.18,IVORY,M.flat,7);
      for(let k=0;k<3;k++){
        const a=k*TAU/3;
        oval(m,f,x+.09*cos(a),y+.09*sin(a),z+.59,.069,.063,.129,k===1?'#ce5648':'#ffe7c1',M.flat,6,3);
      }
    }
  }
  function bag(m,f,x,y,z,k){
    const col=['#edf1d5','#dba568','#638255'][k%3];
    turn(m,f,x,y,z,[[0,.19,.139],[.126,.246,.181],[.918,.229,.142],[1.207,.203,.049],[1.355,.228,.039]],col,M.cloth,6);
    box(m,f,x-.213,y-.008,z+1.247,x+.235,y+.066,z+1.368,mix(col,SLATE,.28));
    disc(m,f,x,y+.177,z+.657,.116,.271,IVORY,M.flat,8);
    m.leaf(f(x-.038,y+.181,z+.558),.14,1.113,.18,'#6fa26c',.55);
  }
  // 侧架的麦粉纸袋面向过道。底缝、腰封和封口各占一层，压印麦穗与店外招牌相呼应。
  function flourBag(m,s,j){
    const x=-s.w+.706+(j<6?-.208:.208),y=rackY(s,5-j%6,6,.301);
    const f=(u,v,h)=>s.pt(x+v,y-u,3.01+h);
    const seal=j%3===0?'#9f4d35':'#3c7580';
    turn(m,f,0,0,0,[[0,.207,.135],[.107,.252,.161],[.294,.267,.172],[.444,.264,.171],
      [1.265,.269,.164],[1.502,.242,.074],[1.623,.251,.042]],k=>k===0||k===2?seal:k>4?SAND:'#f0d9ac',M.cloth,8);
    box(m,f,-.248,-.048,1.59,.249,.06,1.711,seal,M.cloth);
    disc(m,f,0,.173,.889,.139,.318,seal,M.flat,12);
    quad(m,f,-.007,.177,.65,.007,.177,1.094,IVORY);
    for(let i=0;i<3;i++)for(const side of [-1,1]){
      const v=.738+i*.104;
      m.tri(f(0,.179,v),f(.081*side,.179,v+.145),f(.078*side,.179,v+.051),IVORY,M.flat);
    }
  }
  function bloom(m,f,x,y,z,i,e=1){
    const clay=i%4===1?'#68a6a0':i%4===2?'#cf9158':'#b4664d';
    const rim=mix(clay,IVORY,.34),r=.267*e,soil=z+.627*e;
    turn(m,f,x,y,z,[[0,.157*e],[.069*e,.166*e],[.506*e,.242*e],[.563*e,r],[.657*e,r],[.674*e,.231*e],[.598*e,.221*e]],
      j=>j===3||j===4?rim:clay,M.plaster,9);
    spire(m,f,x,y,z+.596*e,soil,.224*e,.225*e,'#5e4936',M.soil,7);
    const p=f(x,y,soil),sw=m.sway;
    m.sway=.037;
    for(let k=0;k<12;k++){
      const a=k*2.399+i;
      const color=k%2?'#488365':'#81ab59';
      const L=(k<6?.313:.204)*e;
      leaflet(m,p,a,L,(k<6?.112:.094)*e,(.226+.751*k/12)*e,color,.53,.643);
    }
    const color=['#efd081','#fff4d1','#f29b83','#bf80a5'][i%4];
    const count=i%4===0?0:i%3===2?3:2;
    for(let j=0;j<count;j++){
      const a=TAU*j/count+i*2.317,k=j===0?1:.761;
      const h=z+(1.528+.318*random(x,i))*e*k;
      const u=x+.145*e*cos(a),v=y+.144*e*sin(a),q=f(u,v,h);
      tube(m,f,[x,y,soil],[u,v,h],.013*e,.009*e,'#577b40',M.flat,4);
      leaflet(m,f((x+u)*.5,(y+v)*.5,(soil+h)*.5),a+.463,.173*e,.064*e,.205*e,'#62a15d');
      if(i%3===1){
        for(let b=0;b<5;b++){
          const t=a+b*TAU/5;
          leaflet(m,q,t,.113*e,.078*e,.356*e,b%2?color:mix(color,IVORY,.327),.247,1.187);
        }
      }else florets(m,q,a,.164*e,color,6,.91);
    }
    m.sway=sw;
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
      turn(m,f,u,v,5.566,[[0,.046],[.057,.123],[.237,.17],[.462,.182],[.67,.161],
        [.787,.111],[.832,.07],[.776,.024]],h=>mix(color,h<3?'#943e37':'#ffe391',h<3?.143:.13),M.flat,14);
      tube(m,f,[u,v,6.313],[u+.042,v+.026,6.544],.014,.011,WALNUT,M.flat,5);
      const q=f(u+.028,v+.018,6.458);
      leaflet(m,q,angle,.238,.084,.075,k?'#4e8551':'#567642');
      if(j===2)for(let n=0;n<4;n++)leaflet(m,f(u,v,6.389),n*PI*.5,.126,.05,-.036,'#557645');
    }
    for(let k=0;k<produce.length;k++)for(let i=0;i<2;i++)fruitBox(m,f,...tray(s,k,i),k);
    // 隔热背板、双扇玻璃推门、通风栅和冷白灯。瓶数由城市的真实库存决定。
    const u=-w+.706,start=-d+.768,end=rackEnd(s)-.047;
    box(m,f,u-.506,start,5.784,u-.457,end,8.301,'#547b86',M.metal);
    for(const h of [5.791,8.179])box(m,f,u-.463,start,h,u+.46,end,h+.079,'#adcccc',M.metal);
    for(const y of [start,end]){
      box(m,f,u-.466,y-.022,5.868,u+.446,y+.023,8.174,STEEL,M.metal);
    }
    box(m,f,u-.218,start+.09,8.109,u-.105,end-.071,8.183,'#d2f7ff',M.glow);
    const mid=(start+end)*.5;
    for(const k of [-1,1]){
      const x=u+.417+.019*k,v=k<0?start:end;
      quad(m,f,x,v,5.869,x,mid,8.183,'#81bbc7',M.glass);
      box(m,f,x-.013,mid-.028,5.852,x+.013,mid+.029,8.181,STEEL,M.metal);
      box(m,f,x+.014,mid+.141*k-.022,6.196,x+.034,mid+.141*k+.021,7.221,BRASS,M.metal);
    }
    for(let j=0;j<23;j++){
      const y=start+.176+.185*j;
      quad(m,f,u+.552,y,5.651,u+.552,y+.092,5.753,'#aec4bd',M.metal);
    }
  }
  function breadCounter(m,s){
    const {pt:f,w,d}=s;
    const x=-1.535;
    roundBox(m,f,x,-.644,4.305,.973,.519,.166,.092,BRASS,M.metal);
    for(const u of [x-.943,x+.943])for(const y of [-1.113,-.156])
      spire(m,f,u,y,4.457,6.869,.037,.036,BRASS,M.metal,5);
    // 下面一层为实心托盘。顶部铜框中嵌一整张玻璃，从近处俯看也能辨认面包和麦纹。
    box(m,f,x-.976,-1.138,5.413,x+.973,-.148,5.481,SAND,M.metal);
    for(const y of [-1.108,-.174])box(m,f,x-.976,y-.033,6.706,x+.973,y+.033,6.799,BRASS,M.metal);
    for(const u of [x-.943,x+.94])box(m,f,u-.033,-1.079,6.706,u+.033,-.206,6.799,BRASS,M.metal);
    patch(m,f,x-.912,-1.077,x+.908,-.204,6.771,GLASS,M.glass);
    quad(m,f,x-.943,-.142,4.428,x+.943,-.142,6.723,GLASS,M.glass);
    for(const u of [x-.945,x+.945])quad(m,f,u,-1.115,4.47,u,-.151,6.72,'#94bec6',M.glass);
    for(const h of [4.473,5.482]){
      patch(m,f,x-.897,-1.097,x+.895,-.185,h,'#ebca96',M.plank);
      box(m,f,x-.897,-.198,h,x+.895,-.174,h+.075,BRASS,M.metal);
    }
    for(const side of [-1,1]){
      const u=side*(w-.706);
      for(let j=0;j<8;j++){
        const v=rackY(s,j,8,.211);
        if(side<0){
          pastry(m,f,u,v,5.784,j%2?2:0);
        }else{
          pastry(m,f,u,v,3.01,j%2?0:2);
          const c=['#c2905e','#6c4b39','#417973'][j%3];
          turn(m,f,u,v,5.784,[[0,.194],[.086,.231],[.889,.231],[1.085,.178]],c,M.plaster,7);
          spire(m,f,u,v,6.869,7.056,.231,.232,BRASS,M.metal,7);
          quad(m,f,u-.235,v-.098,6.11,u-.235,v+.097,6.615,PEARL,M.cloth);
          for(let k=0;k<2;k++)quad(m,f,u-.24,v-.069,6.222+.159*k,u-.24,v+.056,6.29+.159*k,WALNUT);
        }
      }
      for(let k=0;k<4;k++){
        const u0=(w+1.096)*.5*side+(k%2-.5)*.795;
        pastry(m,f,u0,d-.745-ir(k/2)*.899,2.941+ir(k/2)*.65,k%2?2:0);
      }
    }
  }
  function flowerCounter(m,s){
    const {pt:f,w,d}=s;
    // 切花插在盛水的束口釉瓶中，空货时也能看到瓶口和水面。
    turn(m,f,-2.052,-.686,4.30,[[0,.216],[.086,.246],[.776,.311],[1.019,.219],[1.126,.222],
      [1.148,.251],[1.226,.252],[1.252,.208],[1.019,.194]],
      k=>k<3?'#487d79':k===4?BRASS:'#84b4a6',M.plaster,14);
    spire(m,f,-2.052,-.686,5.296,5.326,.184,.194,'#76b1b0',M.glass,7);
    const q=-.997;
    turn(m,f,q,-.58,4.30,[[0,.229],[.059,.279],[.791,.266],[.894,.218],[.921,.196],[.816,.183]],TEAL,M.metal,12);
    spire(m,f,q,-.58,5.105,5.121,.178,.183,'#36787d',M.flat,7);
    tube(m,f,[q+.196,-.616,4.597],[q+.532,-.611,5.275],.107,.044,TEAL);
    tube(m,f,[q+.5,-.615,5.218],[q+.566,-.615,5.383],.046,.102,BRASS);
    strip(m,f,[[q-.239,-.593,5.005],[q-.429,-.614,4.989],[q-.46,-.601,4.667],[q-.228,-.585,4.513]],.035,BRASS);
    for(const side of [-1,1]){
      const u=side*(w-.706);
      for(let j=0;j<5;j++){
        const v=rackY(s,j,5,.311);
        bloom(m,f,u,v,3.01,j+1,.972);
        if(side<0)bag(m,f,u,v,5.784,j);
        else bloom(m,f,u,v,5.784,j+3,.94);
      }
      for(let j=0;j<3;j++){
        const pos=side*(w+1.048)*.5+(j-1)*.596;
        bloom(m,f,pos,d-.754,2.941,j+(side<0?0:2),.883);
        bloom(m,f,pos,d-1.65,3.591,j+(side<0?1:3),.951);
      }
      const u1=side*2.724;
      for(const a of [0,2.094,4.189])
        tube(m,f,[u1,2.398,11.52],[u1+.351*cos(a),2.398+.351*sin(a),8.178],.011,.011,STEEL,M.metal,4);
      bloom(m,f,u1,2.398,7.468,0,1.441);
      for(let j=0;j<4;j++){
        const q=1.833+j*1.467;
        let a=f(u1+.334*cos(q),2.398+.334*sin(q),8.341);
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
    roundBox(m,f,x,y,4.3,.943,.411,.172,.092,STEEL,M.metal,2);
    roundBox(m,f,x-.606,y,4.47,.217,.21,1.646,.119,'#327675',M.metal,2);
    roundBox(m,f,x-.185,y,5.879,.609,.213,.637,.167,'#327675',M.metal,3);
    spire(m,f,x+.315,y,5.391,6.196,.102,.159,TEAL,M.metal,6);
    spire(m,f,x+.315,y,4.524,5.429,.018,.018,STEEL,M.metal,5);
    patch(m,f,x+.129,y-.214,x+.797,y+.318,4.475,cloth[1],M.cloth);
    box(m,f,x+.256,y-.027,4.478,x+.436,y+.026,4.537,PEARL,M.metal);
    for(let k=0;k<8;k++)patch(m,f,x+.322,y+.049+k*.031,x+.332,y+.072+k*.031,4.482,PEARL,M.flat);
    strip(m,f,[[x-.415,y,6.807],[x+.311,y,6.69],[x+.447,y,6.184],[x+.363,y,5.481],[x+.315,y,4.536]],.0062,cloth[4],M.cloth,3);
    spire(m,f,x+.311,y,6.495,6.715,.025,.026,BRASS,M.metal,5);
    disc(m,f,x-.571,y+.22,5.596,.164,.395,BRASS,M.metal,12);
    disc(m,f,x-.571,y+.235,5.596,.089,.204,SLATE,M.metal,9);
    spool(m,f,x-.421,y,6.513,cloth[4],.122,.473);
    for(const side of [-1,1]){
      const u=side*(w-.706);
      for(let j=0;j<7;j++){
        const v=rackY(s,j,7,.269);
        if(side===1){
          for(let k=0;k<3;k++){
            const h=3.01+k*.347;
            roundBox(m,f,u,v,h,.37,.244,.347,.072,cloth[(j+k*2)%5],M.cloth,1);
            box(m,f,u-.38,v-.042,h,u-.366,v+.043,h+.347,PEARL,M.cloth);
          }
          spool(m,f,u,v,5.784,cloth[(j+1)%5],.206,.964);
        }else{
          if(j>=3)spool(m,f,u,v,3.01,cloth[j%5],.212,1.204);
          const c=mix(PEARL,WALNUT,j/9);
          box(m,f,u-.35,v-.23,5.784,u+.353,v+.234,6.686,c,M.plank);
          box(m,f,u+.351,v-.068,6.241,u+.421,v+.062,6.421,BRASS,M.metal);
          quad(m,f,u+.355,v-.197,5.923,u+.355,v+.194,6.009,BRASS,M.metal);
        }
      }
      // 样布立在后排高台，木板和玻璃放到看得见货量的前排。束带随布面起伏。
      const u0=(w+1.051)*.5*side;
      for(let j=0;j<4;j++){
        const xx=u0+(j-1.5)*.435,z=3.591,yy=d-1.668;
        const c=cloth[(j+(side===1?0:2))%5];
        const h=1.518+.631*random(j,side);
        turn(m,f,xx,yy,z,[[0,.184],[.327,.186],[.482,.186],[h-.081,.182],[h,.176],
          [h,.087],[h-.204,.083]],k=>k===1?SAND:k===4?IVORY:k===5?WALNUT:c,M.cloth,9);
        quad(m,f,xx-.067,yy+.192,z+.635,xx+.067,yy+.192,z+.893,PEARL,M.flat);
        quad(m,f,xx-.046,yy+.196,z+.754,xx+.036,yy+.196,z+.813,mix(c,DARK,.34),M.flat);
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
    box(m,f,x-.701,-1.168,4.30,x+.7,-.184,4.517,DARK,M.metal);
    box(m,f,x-.671,-1.137,4.515,x+.676,-.213,5.892,'#71bdc3',M.glass);
    // 留出俯视活饵的开口。背部滤槽接到左侧的增氧管，气泡从石缝冒出。
    box(m,f,x-.712,-1.162,5.874,x+.714,-.969,6.064,TEAL,M.metal);
    box(m,f,x-.712,-.234,5.874,x+.714,-.184,5.956,TEAL,M.metal);
    for(const side of [-1,1]){
      const u=x+.686*side;
      box(m,f,u-.026,-.969,5.874,u+.026,-.233,5.956,TEAL,M.metal);
    }
    tube(m,f,[x-.548,-1.04,4.547],[x-.548,-1.04,5.935],.023,.021,STEEL,M.metal);
    tube(m,f,[x-.549,-1.04,4.582],[x-.461,-.99,4.582],.022,.021,STEEL,M.metal);
    oval(m,f,x-.475,-.987,4.598,.051,.046,.102,STEEL,M.metal,6,3);
    patch(m,f,x-.659,-1.119,x+.661,-.229,4.528,'#668481',M.stone);
    for(let j=0;j<28;j++){
      const row=ir(j/7),col=j%7;
      const u=x-.53+col*.171+random(j,27)*.047,v=-.336-.203*row+.073*(random(j,139)-.5);
      if(u<x-.431&&v<-.851)continue;
      const w=.048+random(j,32)*.049,d=.043+random(j,54)*.047,h=.049+random(j,71)*.033;
      const rock=['#769c99','#dac39e','#66828b','#9faca8','#a97454'][ir(random(j,46)*5)];
      oval(m,f,u,v,4.517+h,w,d,h,rock,M.stone,6,3);
    }
    for(let k=0;k<14;k++){
      const u=x-.593+1.181*random(k,28),v=-.473-.199*(k%3);
      oval(m,f,u,v,4.551,.029,.032,.036,k%2?'#dcd7b5':'#7c948e',M.stone,5,2);
    }
    for(const side of [-1,1]){
      const u=x+.562*side,y=-.735;
      for(let j=0;j<8;j++)leaflet(m,f(u,y,4.588),j*2.398,.099,.041,.447+.097*j,j%2?'#89ac61':'#589a69',.56,.462);
    }
    for(const u of [x-.678,x+.679])spire(m,f,u,-.217,4.457,5.917,.033,.027,BRASS,M.metal,6);
    for(const side of [-1,1]){
      const u=side*(w-.706);
      for(let j=0;j<5;j++){
        const v=rackY(s,j,5,.367);
        if(side<0)kit(m,f,u,v,3.01,j,true);
        else parcel(m,f,u,v,3.01,.317,.365,1.136+.25*random(j,50),j);
        if(side<0){
          spire(m,f,u,v,5.784,6.034,.206,.247,'#d9a872',M.plank,6);
          spire(m,f,u,v,6.002,6.842,.037,.038,STEEL,M.metal,5);
          oval(m,f,u,v,6.844,.108,.107,.348,j%2?'#d5634e':'#d59733',M.flat,7,3);
          spire(m,f,u,v,7.169,7.457,.036,.028,PEARL,M.metal,5);
        }else kit(m,f,u,v,5.784,j+1,false);
      }
      for(let j=0;j<2;j++){
        const u=(w+1.067)*.5*side+(j-.5)*.81;
        parcel(m,f,u,d-.787,2.941,.366,.359,.916,j+2);
        parcel(m,f,u,d-1.659,3.591,.361,.351,1.043,j+3);
      }
      const ux=(w-1.355)*side;
      for(const h of [2.211,7.191]){
        box(m,f,ux-.551,-d+.369,h,ux+.557,-d+.593,h+.113,WALNUT,M.plank);
      }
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
      const u=side*(w-.706);
      for(let j=0;j<17;j++){
        const v=rackY(s,j,17,.34);
        book(m,f,u,v,3.01,j,true);
        if(j%4===0)kit(m,f,u,v,5.784,j,false);
        else if(j%4===2)book(m,f,u,v,5.784,j);
      }
      const ux=(w+1.073)*.5*side;
      // 城区沙盘。每一户的屋面颜色和城市勘测点都来自同一数据。
      const model=(x,y)=>[ux+(x-22)*.064,d-1.452+(y-22)*.039];
      for(const k of [-1,1]){
        const t=ux+.719*k;
        box(m,f,t-.053,d-1.214,2.941,t+.049,d-.543,3.594,SLATE,M.metal);
      }
      box(m,f,ux-.946,d-2.034,3.591,ux+.949,d-.469,3.828,'#6f945e',M.grass);
      box(m,f,ux-.084,d-2.029,3.828,ux+.119,d-.468,3.857,SLATE,M.flat);
      patch(m,f,ux+.817,d-2.029,ux+.949,d-.468,3.837,'#55999e',M.metal);
      patch(m,f,ux-.652,d-1.285,ux+.917,d-1.214,3.86,PEARL,M.plaster);
      for(let k=0;k<6;k++){
        const x=ux-.073+k*.033;
        patch(m,f,x,d-1.332,x+.02,d-1.189,3.864,IVORY);
      }
      for(const b of sites){
        const [x,y]=model(b.cx,b.cy),top=4.14+(b.id==='civic'?1.23:b.id==='market'?.765:.267);
        box(m,f,x-.181,y-.124,3.828,x+.177,y+.122,top,PEARL,M.plaster,palettes[b.pk-7400][0]);
        if(b.id==='civic'){
          disc(m,f,x,y+.126,top-.338,.076,.181,IVORY,M.flat,11);
          tube(m,f,[x,y+.132,top-.336],[x+.041,y+.133,top-.303],.009,.008,DARK,M.flat,3);
        }
        if(b.id==='works'||b.id==='market')for(const k of [-1,0,1]){
          box(m,f,x+k*.112-.044,y-.104,top,x+k*.112+.044,y+.104,top+.048,b.id==='works'?STEEL:TEAL,M.metal);
        }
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
  // 五家商铺各有实物陈列会随真实账本增减。没有进入城市时用满架做场景预览，
  // 绘制过程中只读物资数量，不创建账本，不触发生产、进货或结算。
  const stocked=[
    ...produce.map((id,kind)=>({id,shop:0,cap:12,put:(m,s,j)=>fruit(m,s,kind,j)})),
    {id:'freshmilk',shop:0,cap:12,put(m,s,j){
      const x=-s.w+.706+(j<6?-.195:.194);
      dairy(m,s.pt,x,rackY(s,5-j%6,6,.247),5.87);
    }},
    {id:'breadflour',shop:1,cap:12,put:flourBag},
    {id:'d_milkbread',shop:1,cap:12,put(m,s,j){
      pastry(m,s.pt,-1.535+((j%3)-1)*.576,j%6<3?-.868:-.427,j<6?4.473:5.482,1+(j%3)*3);
    }},
    {id:'tulip',shop:2,cap:9,put(m,s,j){
      const f=s.pt,x=-2.052,y=-.686,r=j===0?0:j%2?.382:.273;
      const a=j*2.399,dx=cos(a)*r,dy=sin(a)*r,h=6.862-.099*j+.269*random(j,472);
      const base=f(x+dx*.231,y+dy*.231,5.219),top=f(x+dx,y+dy,h);
      m.stem(base,top,.016,.012,'#4c854e',M.flat,5);
      const k=.231+.769*(5.787-5.219)/(h-5.219);
      const p=f(x+dx*k,y+dy*k,5.787);
      leaflet(m,p,a,.281,.076,.849,j%2?'#7ba559':'#589166',.72,.661);
      const c=['#dd7264','#f7ad71','#fff0ba','#e99090'][j%4];
      // 花冠外轮廓与内侧共用六片错落的花缘，中央保留暗部，俯望时可见花心。
      const petal=(r,z,rise=0)=>Array.from({length:12},(_,k)=>{
        const b=a+TAU*k/12,open=k%2,tip=open?sin(b)*.011:0;
        return f(x+dx+(r+tip)*cos(b),y+dy+(r+tip)*sin(b),h+z+open*rise);
      });
      const tints=[mix(c,'#93524f',.267),c,c,mix(c,IVORY,.41),mix(c,IVORY,.28),mix(c,'#773e34',.42)];
      loft(m,[petal(.034,0),petal(.106,.133),petal(.131,.342,.047),petal(.112,.466,.125),
        petal(.091,.453,.122),petal(.048,.278)],k=>tints[k],M.flat,true);
      spire(m,f,x+dx,y+dy,h+.254,h+.403,.034,.023,'#efba52',M.flat,5);
    }},
    {id:'kit_oak',shop:3,cap:18,put(m,s,j){
      const f=s.pt,x=-(s.w+1.066)*.5+(j%3-1)*.609,y=s.d-.768,z=2.941+ir(j/3)*.209;
      box(m,f,x-.271,y-.288,z,x+.272,y+.289,z+.209,j%2?'#a86e41':'#c69056',M.plank);
      quad(m,f,x-.109,y+.291,z+.032,x+.116,y+.291,z+.173,PEARL,M.flat);
      quad(m,f,x-.067,y+.296,z+.085,x+.068,y+.296,z+.122,WALNUT,M.flat);
    }},
    {id:'kit_glass',shop:3,cap:18,put(m,s,j){
      const f=s.pt,x=(s.w+1.066)*.5+(j%6-2.5)*.299,y=s.d-.786+(ir(j/6)-1)*.231;
      const color=['#86c4c1','#ddae76','#8cabc4'][j%3],z=2.941;
      turn(m,f,x,y,z,[[0,.073],[.086,.096],[.391,.101],[.583,.054],[.864,.056]],color,M.glass,7);
      spire(m,f,x,y,z+.834,z+.882,.064,.067,color,M.metal,7);
      spire(m,f,x,y,z+.74,z+.816,.061,.061,j%2?BRASS:TEAL,M.metal,7);
      spire(m,f,x,y,z+.012,z+.099,.089,.097,color,M.metal,7);
    }},
    {id:'kit_clay',shop:3,cap:18,put(m,s,j){
      const f=s.pt,x=-s.w+.706,y=rackY(s,2-j%3,7,.269),z=3.01+ir(j/3)*.346;
      roundBox(m,f,x,y,z,.318,.234,.346,.061,j%2?'#c67750':'#be805c',M.flat,1);
      quad(m,f,x+.321,y-.061,z+.043,x+.321,y+.061,z+.307,IVORY,M.cloth);
    }}
  ];
  function quantity(id,maxN){
    const amount=PP.G?.save?.econ?.metro?.stock?.[id];
    return Number.isFinite(amount)?max(0,min(maxN,ir(amount))):maxN;
  }
  // 同一店铺的陈列合并为一张带拾取号的索引网格。只在真实库存变化后重新制作。
  const rackModels=sites.map((s,i)=>{
    const goods=stocked.filter(row=>row.shop===i);
    return {s,goods,counts:new Uint8Array(goods.length),model:null};
  });
  function displayStock(m,o){
    for(const slot of rackModels){
      const {s,goods,counts}=slot;
      if(!goods.length||o.player&&hypot(o.player.u-s.cx,o.player.v-s.cy)>16.5)continue;
      let changed=false;
      for(let i=0;i<goods.length;i++){
        const n=quantity(goods[i].id,goods[i].cap);
        if(n!==counts[i]){counts[i]=n;changed=true;}
      }
      if(changed){
        const mesh=new Mesh();
        for(let i=0;i<goods.length;i++)for(let j=0;j<counts[i];j++)goods[i].put(mesh,s,j);
        slot.model=mesh.m.length?bindParts({rack:mesh}):null;
      }
      if(slot.model)submitModel(m,slot.model,s.pk);
    }
  }

  // 手记的采购单是一张夹在收银台上的小纸条。篮子旁的数字是这家店还缺的总份数。
  // 夹板在键盘左侧，不占准星、店员和货架的位置，沿用同一柜台的交易入口。
  function shoppingClip(s,count){
    const m=new Mesh(),f=(x,y,z)=>s.pt(.426+x,-.437+y,4.301+z);
    roundBox(m,f,0,0,0,.261,.159,.088,.042,BRASS,M.metal,2);
    box(m,f,-.239,-.051,.081,.239,.028,1.011,'#704333',M.plank);
    quad(m,f,-.218,.033,.134,.218,.033,.973,'#fff3ce');
    quad(m,f,-.218,.036,.829,.218,.036,.977,'#d8783b');
    box(m,f,-.087,-.054,.861,.087,.06,1.021,BRASS,M.metal);
    disc(m,f,0,.065,.943,.014,.035,SLATE,M.metal,6);
    // 菜篮与提梁。
    const p=(x,z)=>f(x,.042,z);
    m.quad(p(-.178,.336),p(-.064,.336),p(-.034,.589),p(-.207,.589),TEAL,M.flat);
    strip(m,f,[[-.183,.044,.573],[-.143,.044,.716],[-.096,.044,.716],[-.059,.044,.573]],.009,TEAL,M.flat,4);
    for(const x of [-.148,-.107])quad(m,f,x,.047,.396,x+.015,.047,.533,IVORY);
    const text=String(min(99,count)),width=text.length===1?.124:.083;
    const marks=['012345','12','01643','01623','5612','05623','056234','012','0123456','012356'];
    const line=[[-1,1,1,1],[1,0,1,1],[1,-1,1,0],[-1,-1,1,-1],[-1,-1,-1,0],[-1,0,-1,1],[-1,0,1,0]];
    for(let j=0;j<text.length;j++){
      const x=.093+(j-(text.length-1)/2)*(width+.027)-(count>99?.023:0);
      for(const k of marks[text[j]]){
        const [a,b,c,d]=line[k];
        quad(m,f,x+a*width*.5-.011,.046,.514+b*.2-.023,x+c*width*.5+.011,.046,.514+d*.2+.023,DARK);
      }
    }
    if(count>99){
      quad(m,f,.165,.046,.626,.21,.046,.659,DARK);
      quad(m,f,.182,.046,.588,.194,.046,.694,DARK);
    }
    return bindParts({note:m});
  }
  const counterNotes=new Map();
  function shoppingNotes(m,o){
    if(!o.player||!PP.journal?.listForShop)return;
    const account=PP.G?.save?.econ,projects=account?.journal?.projects;
    if(!projects?.length)return;
    const {u,v}=o.player,now=performance.now(),seq=account?.metro?.seq;
    for(const s of sites){
      if(hypot(s.u-u,s.v-v)>8.25||s.id==='civic')continue;
      let note=counterNotes.get(s.pk);
      if(!note){note={n:0,last:-Infinity};counterNotes.set(s.pk,note);}
      // 换单与成交后立即重读。其余背包编辑仅在靠近柜台时低频查询。份数不变就复用原网格。
      if(now-note.last>=221||now<note.last||seq!==note.seq||projects!==note.projects){
        const need=PP.journal.listForShop(s.pk);
        let n=0;
        for(const item of need)if(Number.isSafeInteger(item.n)&&item.n>0)n+=item.n;
        if(n!==note.n){note.model=n?shoppingClip(s,n):null;note.n=n;}
        note.seq=seq;note.projects=projects;note.last=now;
      }
      if(note.model)submitModel(m,note.model,s.pk);
    }
  }

  function goods(m,s){
    const {w,d,pt:f,pk}=s,i=pk-7400;
    m.pk(pk);
    for(const side of [-1,1]){
      const x=(w+1.066)*.5*side;
      box(m,f,x-.983,d-2.084,.018,x+.986,d-.293,2.913,palettes[i][0],M.plank,SAND);
      box(m,f,x-.977,d-2.077,2.912,x+.983,d-.292,2.941,PEARL);
      box(m,f,x-.951,d-2.057,2.941,x+.954,d-1.242,3.591,palettes[i][2],M.plank,PEARL);
      for(const y of [d-.323,d-1.265]){
        const z=y>d-1?2.94:3.59;
        box(m,f,x-.93,y-.016,z,x+.93,y+.016,z+.085,BRASS,M.metal);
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
  // 每个枝头一簇不规则的树冠，轮廓的叶梢、花瓣和垂枝直接从各圈顶点生出。
  // 替换原先叠放的小球。下沿透进天光，朝上的叶片略浅，积雪只覆在迎天的上层。
  function crown(m,center,a,rx,ry,h,palette,key,spring,snow){
    const ca=cos(a),sa=sin(a),[u,v,z]=center,dim=palette[0],sun=palette[2];
    const R=i=>random(key+371,i);
    const N=11,levels=[[-.74,.53,.14],[-.343,.893,.38],[.127,1,.648],[.648,.718,.794]];
    const vertex=(s,k)=>{
      const b=s*TAU/N+(k%2)*.205,xc=cos(b),yc=sin(b);
      const [lift,w,tone]=levels[k],id=s+N*k;
      const r=w*(.88+.215*R(id)+.087*sin(b*3+a)),x=rx*(r*xc+.154*lift),y=ry*r*yc;
      const p=[u+ca*x-sa*y,v+sa*x+ca*y,z+h*(lift+.241*(R(id+59)-.5)+.065*cos(b*2+a))];
      const up=lift+.464;
      const n=norm(ca*xc-sa*yc,sa*xc+ca*yc,up*1.646);
      const k0=clamp(tone+.224*(R(id+115)-.521));
      const c=snow&&k===3?mix('#d8e7ea','#fffcf2',R(id+158)):k0<.62?
        mix(dim,palette[1],k0/.62):mix(palette[1],sun,(k0-.62)*2.16);
      return {p,n,c,ang:b+a};
    };
    const levels0=levels.map((_,k)=>Array.from({length:N},(_,j)=>vertex(j,k)));
    const low={p:[u,v,z-h*.907],n:[0,0,-1],c:dim};
    const high={p:[u+rx*.11*ca,v+rx*.11*sa,z+h],n:[0,0,1],c:snow?'#fff9ef':sun};
    const face=(l,b,c)=>m.triN(l.p,b.p,c.p,l.n,b.n,c.n,l.c,b.c,c.c,M.leaf);
    for(let j=0;j<N;j++){
      const j1=(j+1)%N;
      face(low,levels0[0][j1],levels0[0][j]);
      face(high,levels0[3][j],levels0[3][j1]);
      for(let k=0;k<3;k++){
        const r=levels0[k],s=levels0[k+1];
        face(r[j],r[j1],s[j1]);face(r[j],s[j1],s[j]);
      }
      // 簇间的叶尖错开，交接处不切成整齐的多边形。花树在春季才开花。
      for(const k of [0,1,2,3]){
        const id=j+k*N;
        if(k===3&&j%2||k===0&&j%3===0)continue;
        const {p,c,ang}=levels0[k][j];
        const l=rx*(.186+.336*R(id+102)),droop=k<2;
        const spin=ang+.688*(R(id+63)-.5);
        const leaf=mix(c,droop?palette[1]:sun,.19+.26*R(id+291));
        leaflet(m,p,spin,l,l*(.285+.24*R(id+201)),l*(droop?-.83:1.17),leaf,droop?.28:1.09,.32);
        if(k===1||k===2&&j%3===0){
          leaflet(m,p,spin+.996,l*.71,l*.34,l*(droop?-.42:.82),mix(leaf,sun,.14),.89,.66);
        }
        if(spring&&(j+3*k+key)%5===0){
          florets(m,p,ang,l*.48+.028,(j+k)%2?'#fff3e4':'#ffc8be',5,.84);
        }
      }
    }
  }
  function treeWell(m,x,y,z,s,i,winter){
    const R=k=>random(i*31,k);
    const wild=i>=6,sw=m.sway;
    const at=(a,k,h)=>[x+s*k*cos(a),y+s*k*sin(a),z+h];
    m.sway=.00001;
    if(!wild){
      m.cyl(x,y,z+.012,z+.123,.738*s,.738*s,SLATE,M.metal,11);
      m.cyl(x,y,z+.118,z+.142,.669*s,.669*s,winter?'#dfe9e7':'#695345',M.soil,11);
      for(let k=0;k<24;k++){
        const a=k*TAU/24,b=a+.228;
        m.quad(at(a,.567,.153),at(a,.711,.153),at(b,.711,.153),at(b,.567,.153),k%4?STEEL:BRASS,M.metal);
      }
    }else{
      const n=17;
      for(let k=0;k<n;k++){
        const ring=j=>at(j*TAU/n,.57+.192*R(j+47),.027);
        const c=winter?'#bcd0d5':'#8b915a';
        m.triN([x,y,z+.076],ring(k),ring((k+1)%n),[0,0,1],[0,0,1],[0,0,1],
          winter?'#c8c9bf':'#85624c',c,c,winter?M.snow:M.moss);
      }
    }
    const foot=wild?.052:.144;
    for(let j=0;j<(wild?26:15);j++){
      const a=j*2.399+R(331),r=.273+R(j+131)*(wild?.366:.223);
      if(cos(a-(i*.67))>.756)continue;
      const p=at(a,r,foot),len=(wild?.247:.163)+R(j+307)*.197;
      m.sway=.074;
      leaflet(m,p,a+.31,len,.093,.311+R(j+48)*.719,winter?'#97b0a6':j%2?'#4d805f':'#98b961',.81,.283);
      if(j%5===1&&!winter){
        const top=[p[0],p[1],p[2]+.737];
        m.stem(p,top,.009,.008,'#658953',M.leaf,3);
        florets(m,top,a,.112,j%2?'#ffe4ab':'#ffe4e3',5);
      }
    }
    m.sway=sw;
  }
  const canopyDrift={2:[.22,0],3:[.19,0],4:[1.079,0],7:[-.697,-.265],8:[-.753,0],
    11:[-.47,0],15:[-.738,0],18:[0,.459]};

  function arboretum(m,o){
    const trees=[],winter=o.snow||o.season==='winter',spring=o.season==='spring',autumn=o.season==='autumn';
    const sw=m.sway;
    for(const [i,[x,y,s]] of grove.entries()){
      const key=i*99+3,R=n=>random(key,n),z=floor(x,y),birch=i%3===1;
      const flower=!birch&&(i%4===1||i%4===2||i===0),lane=i===2||i===3;
      const leaves=winter?['#426565','#68918d','#c9dcd7']:
        autumn?(flower?['#aa4d39','#db723e','#ffbb6d']:['#99723a','#dca343','#f9d974']):
        spring&&flower?['#bf6b74','#efa4a1','#ffdac0']:
        birch?['#407b63','#78a95d','#c9d66d']:['#35675e','#5a9563','#a2bd65'];
      const bark=birch?'#bb9c75':i%2?'#865840':'#78533f';
      const pattern=birch?'#5a4c43':'#624232',lean=i*1.416,delta=lane?(i===2?.624:-.716):0;
      const h=(lane?14.68:9.78+s*1.612)+R(3)*1.74+(birch?.761:0);
      // 朝向开阔一侧修剪枝条。只让主枝以上的冠层偏向空地，树根、站位与拾取不变。
      const [windX,windY]=canopyDrift[i]||[0,0];
      const driftZ=t=>smooth((t-1.13)/10.24);
      const point=(r,a,t)=>{
        const bias=smooth((t-forkH)/(h-forkH));
        return [x+s*r*cos(a)+.097*driftZ(t)+windX*bias,y+s*r*sin(a)+delta*driftZ(t)+windY*bias,z+t];
      };
      m.pk(PP.DEST.PK.tree+i);
      trees.push([x,y,birch?'birch':'oak',z]);
      treeWell(m,x,y,z,s,i,winter);
      const forkH=lane?12.97:h*.738,fork=point(.107,lean,forkH);
      const p0=(t,r,a,k)=>[t,r*s,r*s*.931,delta*driftZ(t)+k*sin(a),.097*driftZ(t)+k*cos(a)];
      const profile=[p0(0,.315,0,0),p0(.436,.239,lean,.01),p0(1.676,.188,lean,.04),
        p0(4.358,.162,lean,.104),p0(forkH*.804,.139,lean+.327,.121),p0(forkH+.13,.121,lean,.107*s)];
      turn(m,world,x,y,z,profile,k=>mix(bark,pattern,k<2?.236:.056),M.bark,9);
      // 横向的皮孔沿树干半径贴合，近看不同的树皮，不挡玩家捡枝。
      for(let k=0;k<(birch?19:7);k++){
        const t=.76+R(k+77)*(forkH-1.3),a=lean+k*2.4;
        const j=profile.findIndex(row=>row[0]>t),l=profile[j-1],b=profile[j];
        const v=q=>l[q]+(b[q]-l[q])*(t-l[0])/(b[0]-l[0]);
        const r=v(1)*1.024,ctr=[x+v(4),y+v(3)*1.001,z+t];
        const f=(da,h)=>[ctr[0]+r*cos(a+da),ctr[1]+r*.94*sin(a+da),z+t+h];
        m.tri(f(-.521,-.041),f(.05,-.115),f(0,.063),pattern,M.bark);
        m.tri(f(0,.062),f(.05,-.115),f(.731,-.011),pattern,M.bark);
      }
      const count=lane?5:6;
      for(let j=0;j<count;j++){
        const top=j===count-1;
        const a=j*2.399+lean,r=top?.151:(lane?.757:1.029)*(.634+.451*R(j));
        const t=h+(top?2.88:(j%3)*.695+.825*R(j+22));
        const mid=point(r*.592,a-.176,forkH+(t-forkH)*.507),tip=point(r,a,t);
        m.stem(fork,mid,.107*s,.068*s,bark,M.bark,6);
        m.stem(mid,tip,.073*s,.038*s,bark,M.bark,5);
        const rad=(lane?.689:.89)*s*(.861+.213*R(j+51))*(top?1.217:1);
        const branch=[tip[0]+.49*rad*cos(a+.943),tip[1]+.49*rad*sin(a+.943),tip[2]-.42*rad];
        m.stem(mid,branch,.044,.021,bark,M.bark,4);
        m.sway=.231;
        crown(m,tip,a,rad,rad*(.792+.266*R(j+8)),rad*(birch?2.521:2.247),leaves,key+11*j,spring&&flower,winter);
        m.sway=sw;
      }
      m.pk(0);
    }
    PP.DEST.restoreTrees('metro',trees);
  }
  // 拾取后立刻收起树下的两根干枝，与原有的半小时拾取间隔同步。
  function brushwood(m,o){
    const picked=PP.G?.save?.econ?.branchTimes,now=Date.now();
    for(const [i,[u,v,s]] of grove.entries()){
      if(o.player&&hypot(u-o.player.u,v-o.player.v)>7.11||now-(picked?.['metro.'+i]||0)<1800000)continue;
      const p=at(u,v,floor(u,v)+(i>=6?.094:.197),i*.67);
      m.pk(PP.DEST.PK.tree+i);
      for(let j=0;j<2;j++){
        const y=.33*s+j*.081;
        tube(m,p,[-.224*s,y,.002],[.274*s,y-.044,.017],.019,.027,WALNUT,M.plank,4);
        tube(m,p,[-.016*s,y-.02,.008],[.165*s,y+.061,.037],.022,.011,'#a37b59',M.plank,4);
      }
      m.pk(0);
    }
  }

  // 驿站售卖活河虾。三排四列错开身长，每只虾跟随自己的水流摆尾，
  // 水草和增氧管留在两端。售罄只剩水草、气泡，补货后重新游回视野。
  function fry(m,o){
    const s=sites[4],q=o.player,t=o.t||0;
    if(q&&hypot(q.u-s.cx,q.v-s.cy)>10.36)return;
    const f=s.pt,count=quantity('bait_shrimp',12);
    m.pk(7404);
    for(let i=0;i<count;i++){
      const row=ir(i/4),a=t*(.777+.013*i)+i*1.763;
      const x=-1.632+.238*(i%4-1.5)+.041*sin(a),y=-.675+.206*(row-1)+.073*cos(a);
      const z=4.969+row*.28+.07*sin(a*1.179+i);
      // 缸内速度先从货架局部坐标转回街道坐标，再令头部沿轨迹切线转向。
      const vx=.041*cos(a),vy=-.073*sin(a);
      const fwd=Math.atan2(-s.dx*vx+s.dy*vy,s.dy*vx+s.dx*vy);
      const g=at(...f(x,y,z),fwd),ink=['#ebc588','#d79a69','#cfb082','#c3825b'][i%4];
      const shell=mix(ink,IVORY,.32),tail=sin(t*6.93+i)*.088;
      turn(m,g,0,.021,0,[[0,.029,.049],[.056,.043,.064],[.109,.028,.044],[.131,.013,.02]],shell,M.flat,6);
      for(let j=0;j<3;j++){
        const k=-j*.033;
        tube(m,g,[0,k,.062-j*.024],[tail*.12,k-.033,.046-j*.029],.032-.006*j,.027-.006*j,j%2?shell:ink,M.flat,4);
      }
      for(const sign of [-1,1]){
        const a=g(sign*.018,.068,.088);
        m.tri(a,g(sign*.04,.074,.119),g(sign*.029,.089,.067),DARK,M.flat);
        m.tri(g(0,-.089,-.031),g(sign*.039,-.135,-.093+tail),g(0,-.147,-.117+tail),ink,M.flat);
        m.tri(a,g(sign*.032,.072,.11),g(sign*.052,.138,.167+.37*tail),shell,M.flat);
        m.tri(g(sign*.028,.012,.034),g(sign*.034,-.002,.034),g(sign*.058,-.034,-.078+.26*tail),ink,M.flat);
      }
    }
    for(let j=0;j<6;j++){
      const a=(t*.535+j*.174)%1;
      oval(m,f,-2.107+.041*sin(a*12),-.987,4.678+a*1.126,.014,.013,.033,'#e1f4e7',M.flat,5,2);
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
        B(x-.394,y+.224,5.512,x+.389,y+.256,6.807,DARK,M.metal);
        B(x-.4,y+.265,6.341,x+.403,y+.291,6.476,DARK,M.metal);
        tube(m,f,[x-.367,y+.326,6.408],[x+.36,y+.326,6.408],.027,.027,BRASS);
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
  function festival(m,lit,off=0,dusk=1){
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
            const c=mix('#5b7176',j%4===1?'#ffbd63':'#ffe197',dusk);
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

  // 日落随当前季节的天空亮度变化，背街与沿街分户亮灯。深夜作息分散到各户，
  // 公所闭门后留下值班窗，烘焙所开炉前先亮工作灯。
  function windows(m,hour,dusk){
    if(dusk<=.016)return;
    const s=sites[0];
    const warm=['#e6b977','#ffda92','#d4c2a5','#e49354'];
    const late=hour>12?smooth((hour-21.157)/2.57):1-smooth((hour-4.487)/1.853);
    const pane=(n,c)=>{
      const lit=clamp((.814-.573*late-n)*6.58)*smooth((dusk-.23*n)/.679);
      return lit>.016?mix('#384d5c',c,lit):null;
    };
    for(let j=0;j<3;j++){
      const z=11.992+j*7.043,y=-.22-j*.497,x=.15-j*.212,a=s.w-.195-.179*j,b=s.d-.485-.196*j;
      for(let k=-2;k<=2;k++){
        const dx=x+k*1.27,dy=y+k*1.651,back=x+k*1.21;
        const level=random(j+8,k+12),base=warm[(j+k+4)%4];
        const ink=pane(level,base),rear=pane(random(j+17,k+291),base);
        for(const sign of [-1,1]){
          if(ink){
            const top=z+5.638,low=z+2.764+level;
            quad(m,s.pt,dx+sign*.056,y+b+.092,low,dx+sign*.414,y+b+.092,top,ink,M.glow);
            quad(m,s.pt,dx+sign*.056,y+b+.092,z+1.402,dx+sign*.419,y+b+.092,low-.133,mix(ink,SLATE,.32),M.glow);
          }
          if(rear){
            quad(m,s.pt,back+sign*.069,y-b-.059,z+1.506,back+sign*.435,y-b-.059,z+4.332,rear,M.glow);
            quad(m,s.pt,back+sign*.069,y-b-.059,z+4.581,back+sign*.435,y-b-.059,z+5.511,mix(rear,STEEL,.29),M.glow);
          }
          if(abs(k)>1)continue;
          const side=pane(random(k+11+sign,j+14),base);
          if(side)for(const wing of [-1,1])
            quad(m,s.pt,x+wing*(a+.103),dy+sign*.066,z+1.516,x+wing*(a+.103),dy+sign*.613,z+5.651,side,M.glow);
        }
      }
    }
    const bakery=hour<12?smooth((hour-4.824)/.858):1-smooth((hour-19.68)/1.372);
    if(bakery>.013){
      const {pt:f,d,w}=sites[1];
      const shade=c=>mix('#3c5161',c,bakery*dusk);
      for(const x of [-2.65,2.65])for(const side of [-1,1])for(const z of [13.687,15.423]){
        quad(m,f,x+.099*side,d+.089,z,x+.836*side,d+.089,z===13.687?15.131:17.201,
          shade(x<0?'#ffc16e':'#e6b47e'),M.glow);
      }
      for(const y of [-2.044,2.044])for(const sign of [-1,1])
        quad(m,f,w-.023,y+sign*.069,14.641,w-.023,y+sign*.661,18.661,shade('#f0bc7c'),M.glow);
      for(const k of [-1,1])for(const h of [13.922,16.043])
        quad(m,f,k*.072,-d-.084,h,k*.982,-d-.084,h===13.922?15.837:18.626,shade('#e4ac6d'),M.glow);
    }
    // 同一条母线围出玻璃与室内光，避开钟面。沿曲面内缩单窗，免得漂在玻璃前。
    for(let i=0;i<32;i++){
      const a=TAU*(i+.13)/32,b=TAU*(i+.87)/32;
      for(let j=1;j<5;j++){
        if(sin(a)>.548&&j<3||i%4===0)continue;
        const r=random(i,170+j);
        const active=hour<12?.071+.268*smooth((hour-6.312)/.844):.075+.447*(1-smooth((hour-18.25)/2.176));
        const k=smooth((active-r)*16.16)*dusk;
        if(k<.071)continue;
        const z1=(j+.267)/5,z2=(j+.738)/5;
        const c=mix('#41617b',r>.28?'#f1ba77':'#e9ddbb',k*.823);
        m.quad(towerPoint(a,z1,.067),towerPoint(b,z1,.067),towerPoint(b,z2,.067),towerPoint(a,z2,.067),c,M.glow);
      }
    }
    for(let j=0;j<3;j++)for(const x of [39.86,42.44]){
      const y=28.87-j*1.163;
      patch(m,world,x-.048,y-.047,x+.048,y+.047,datum+.013,mix('#8b7c64',j<2?'#fcdd96':'#a0e1db',dusk),M.glow);
    }
  }
  // 地图、导航、交互与后台建模使用同一份测绘点。
  PP.METRO3D={water,habitat,dens,roads,lamps,lampNames,landmark,spots,height,floor,walkZ,onPier,build,dyn,sites,find,room,people,extras,fishPose};
  (PP.geometryModules ||= {}).metro3d=loadMetro3d;
})();
