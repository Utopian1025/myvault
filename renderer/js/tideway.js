// 潮汐线。水和岛、窗外和车内、地图和角色足下都用 AIRWAYS 的同一套坐标。
// 水平长度为格，高度沿用岛内的层高单位。弧长 s 从古树城堡站中心量起，回程不翻转车体。
(function build_tideway(){
  'use strict';
  const P=window.PP=window.PP||{},A=P.AIRWAYS;
  const {sin,cos,abs,min,max,hypot,ceil,atan2,PI}=Math,rad=PI/180,K=2.83/1.155;
  const clamp=(v,a,b)=>max(a,min(v,b)),ease=v=>{v=clamp(v,0,1);return v*v*(3-2*v);};
  const turn=a=>atan2(sin(a),cos(a));
  const WATER=-56,TOP=WATER+.18,FLOOR=2.85,STRAIGHT=14.5,LIFT=11.74,BRINK=13.54;
  // 岸口 u,v,z / 进桥朝向 / 站口朝向 / 桥长 / 桥面抬高。每个落脚点须从当地入口实走。
  const layout=[
    ['home', 33.5, 50,    .25,  90,  27, 13.8,  0],
    ['brook',45.5, 33,    7.5,  21,  22,   10,  0],
    ['metro',  33, 48.5,19.25,  60,  64,  9.6, .1],
    ['beach',15.5, 46.5,    5, 108, 119,  9.7,  0],
    ['sea',    26, 42,      1,  20, 112,   23,  0],
    ['lake', 22.5, -1,   1.75, -94, -88,    9,  0]
  ];
  function point(p,a,b=0,h=0){
    const c=cos(p.yaw),s=sin(p.yaw);
    return {x:p.x+a*c-b*s,y:p.y+a*s+b*c,z:p.z+h,yaw:p.yaw};
  }
  function local(p,x,y){
    const a=x-p.x,b=y-p.y,c=cos(p.yaw),s=sin(p.yaw);
    return [a*c+b*s,b*c-a*s];
  }
  function sample(path,s){
    let i=0,j=path.length-1;
    if(s<=path[i].s)return path[i];
    if(s>=path[j].s)return path[j];
    while(j-i>1){
      const k=(i+j)>>1;
      if(path[k].s>s)j=k;else i=k;
    }
    const a=path[i],b=path[j],t=(s-a.s)/(b.s-a.s);
    return {s,x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t,
      yaw:a.yaw+turn(b.yaw-a.yaw)*t};
  }
  function buildStop([key,u,v,z,out,tower,length,rise],index){
    const island=A.get(key),side=1;
    const berth={u,v,z,lv:1,out:out*rad,yaw:turn(out*rad+PI)};
    // 栈桥两端都留直段。南礁从门侧向东探出，再顺着潮线拐向南。
    const path=[],n=ceil(length*5),step=length/n;
    let [x,y,h]=A.toWorld(island,u,v,z);
    // 海滩和礁环在潮位上，用有缓坡的栈桥直接走进海亭。高岛才有绞盘和升降笼。
    const flat=key==='sea'||key==='beach';
    const angle=t=>rad*(out+(tower-out)*ease((t-.18)/.66));
    for(let i=0;i<=n;i++){
      const s=i*step,a=angle((i+.5)/n);
      const deck=flat?h+(TOP+FLOOR-h)*ease((s-1)/(length-2)):h+rise*ease(s/1.7);
      path.push({x,y,z:deck,yaw:angle(i/n),s});
      if(i<n){x+=cos(a)*step;y+=sin(a)*step;}
    }
    const lip=point(path[n],BRINK);
    return {index,key,id:island.id,island,side,berth,path,length,
      flat,height:flat?FLOOR:lip.z-TOP,x:lip.x,y:lip.y,z:TOP,yaw:tower*rad+PI/2,s:0};
  }
  const stops=layout.map(buildStop),byKey=new Map(stops.map(q=>[q.key,q]));
  const stop=key=>byKey.get(key||'home');
  const bridge=(st,t)=>sample(st.path,t);
  const line=[];
  function push(p){
    const q=line.at(-1),d=q?hypot(p.x-q.x,p.y-q.y):0;
    if(q&&d<1e-7)return;
    line.push({x:p.x,y:p.y,z:TOP,s:q?q.s+d:-STRAIGHT,yaw:p.yaw});
  }
  function straight(a,b){
    const n=ceil(hypot(a.x-b.x,a.y-b.y)/.48);
    push(a);
    for(let i=1;i<=n;i++){
      const t=i/n;
      push({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,yaw:a.yaw});
    }
  }
  // 五次曲线两端各三个控制点共线，进站前曲率已归零，不在站台旁甩尾。
  function reach(a,b){
    const d=hypot(a.x-b.x,a.y-b.y),n=ceil(d/.415);
    const pts=[a,point(a,.2*d),point(a,.4*d),point(b,-.4*d),point(b,-.2*d),b];
    for(let i=1;i<=n;i++){
      const t=i/n,r=1-t,f=pts.map(p=>[p.x,p.y]);
      for(let j=5;j>1;j--)for(let k=0;k<j;k++){
        f[k][0]=r*f[k][0]+t*f[k+1][0];f[k][1]=r*f[k][1]+t*f[k+1][1];
      }
      const [[x,y],[u,v]]=f;
      push({x:r*x+t*u,y:r*y+t*v,yaw:atan2(v-y,u-x)});
    }
  }
  // 珊瑚礁外的回头湾。曲率从零平滑升到常量再复原，半径由两站的地理坐标解出。
  // 沿湿地进站方向留一段平水直路，船灯和林岸会逐渐从远处转到侧窗。
  function sound(a,b){
    const ramp=.13,n=640,angle=b.yaw+2*PI-a.yaw;
    const head=t=>a.yaw+angle*(t<ramp?t*t/(2*ramp):t>1-ramp?
      1-ramp-(1-t)*(1-t)/(2*ramp):t-ramp*.5)/(1-ramp);
    let dx=0,dy=0;
    const arc=[];
    for(let i=1;i<=n;i++){
      const h=head((i-.5)/n);dx+=cos(h)/n;dy+=sin(h)/n;
      arc.push([dx,dy,head(i/n)]);
    }
    const x=cos(b.yaw),y=sin(b.yaw);
    const length=((b.x-a.x)*y-(b.y-a.y)*x)/(dx*y-dy*x);
    for(const [u,v,yaw] of arc)push({x:a.x+length*u,y:a.y+length*v,yaw});
    straight(line.at(-1),b);
  }
  for(const [i,st] of stops.entries()){
    const begin=point(st,-STRAIGHT);
    if(i>0)(st.key==='lake'?sound:reach)(line.at(-1),begin);
    straight(begin,st);st.s=line.at(-1).s;
    straight(st,point(st,STRAIGHT));
  }
  const total=stops.at(-1).s;
  const at=s=>sample(line,s);
  // 车身走转向架之间的弦。只取轨道中点会让弯外轮对越出钢轨三十多厘米。
  function car(s,speed=0,direction=1){
    const u=6.8,p=at(s-u),q=at(s+u),yaw=atan2(q.y-p.y,q.x-p.x);
    const trucks=[{x:-u,y:0,yaw:turn(p.yaw-yaw)},{x:u,y:0,yaw:turn(q.yaw-yaw)}];
    return {x:(p.x+q.x)/2,y:(p.y+q.y)/2,z:TOP,yaw,s,speed,direction,trucks};
  }
  // 一段行程由里程和时间唯一确定。慢启动、匀速、缓制动，任意帧率都对准站门。
  const runs=[];
  for(let i=1;i<stops.length;i++){
    const from=stops[i-1],to=stops[i],length=to.s-from.s;
    const cruise=[0,7.7,9.65,9.25,8.2,9.75][i],accel=cruise*.88;
    runs.push({from,to,length,cruise,accel,duration:length/cruise+accel});
  }
  function service(st,direction){
    const dir=st.index===0?1:st.index===stops.length-1?-1:direction<0?-1:1;
    const next=stops[st.index+dir],run=runs[min(st.index,next.index)];
    return {st,next,dir,run};
  }
  function ride(leg,time){
    const {st,next,run,dir}=leg,{cruise,accel,duration}=run;
    const t=clamp(time,0,duration),k=min(t,duration-t),v=min(1,k/accel);
    const d=cruise*(k>=accel?k-accel*.5:accel*v*v*v*(1-v*.5));
    return car(t<duration*.5?st.s+dir*d:next.s-dir*d,dir*cruise*ease(v),dir);
  }
  P.TIDEWAY={WATER,TOP,FLOOR,STRAIGHT,LIFT,BRINK,K,stops,stop,bridge,line,total,at,point,local,car,
    runs,service,ride};
  (P.geometryModules||={}).tideway=build_tideway;
})();
