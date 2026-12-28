// 半月潮湾。地形、坡道、码头净空、石桥和入海溪的唯一坐标源。
// 旧镇的道路和建筑平面不参与生成。所有尺度均是实际可行走空间。
(function metroTerrain(){
  'use strict';
  const PP=window.PP,M=PP.g3.MAT,{PI,sin,cos,hypot,abs,min,max,floor:fl,sqrt,atan2}=Math;
  const TAU=2*PI,C=2.83/1.155,water=0;
  const clip=v=>min(1,max(0,v)),blend=(a,b,t)=>a+(b-a)*t;
  const smooth=v=>(v=clip(v),v*v*(3-2*v)),slope=(x,a,b)=>smooth((x-a)/(b-a));
  const ridge=(u,v,x,y,w,d)=>max(0,1-((u-x)/w)**2-((v-y)/d)**2)**2;
  const rand=(n,k=0)=>{const h=sin(n*33.533+k*91.413)*7636.32;return h-fl(h)};
  // 岛的中心偏向上游，保留南门的局部变换以便透过门框无缝看到真正的港湾。
  function radius(a){
    const x=cos(a)/33.4,y=sin(a)/35.53,dx=5/33.4,dy=7/35.53,A=x*x+y*y,B=dx*x+dy*y;
    const u=cos(a),v=sin(a);
    const tail=slope(u,-.16,-.825)*(4.898+2.21*slope(v,-.129,-.674))*slope(v,-.975,-.48);
    const cape=15.41*slope(u,.21,.673)*slope(v,.123,-.425)*slope(v,-.972,-.731);
    return (sqrt(B*B+A*(1-dx*dx-dy*dy))-B)/A+tail+cape+4.254*slope(u,-.27,-.628)*slope(v,.37,.802)+
      (.93*sin(a*4-.6)+.72*sin(a*7+.12)+.469*cos(a*11))*slope(v,.9,.38);
  }
  const inside=(u,v,pad=0)=>hypot(u-24,v-24)+pad<radius(atan2(v-24,u-24));
  const lot=(id,cx,cy,z,x,y,w,d)=>{
    const n=hypot(x,y),dx=x/n,dy=y/n;
    return {id,cx,cy,z,dx,dy,w,d,foot:[cx+dx*(d+1.24),cy+dy*(d+1.24),z]};
  };
  const lots=[
    lot('market',33.97,38.13,3.25,-.746,-.666,5.16,3.41),
    lot('bakery',9.2,36.4,11.25,.873,-.488,4.25,4.12),
    lot('garden',-.1,6.9,15.25,.66,.75,4.58,3.76),
    lot('works',3,21,7.25,.985,.174,4.36,4.12),
    lot('pier',32.2,8.33,4.25,-.584,.812,3.89,3.72),
    lot('civic',15.3,-1.6,13.25,.21,.977,4.75,4.06)
  ];
  const [market,oven,glass,loom,quay,hall]=lots.map(q=>q.foot);
  // 山坡的旧住家仍由手艺人使用。它们共享厨房巷和晾晒台，不排成第二条商业街。
  const houses=[
    lot('potter',1.675,-8.615,21.25,.551,.832,3.48,3.32),
    lot('glazier',26.237,-9.29,18.25,-.251,.971,3.125,3.106),
    lot('ringer',33.939,-4.668,20.25,-.265,.964,3.213,3.2),
    lot('courtyard',-8.507,-6.632,21.25,.444,.896,3.787,3.176),
    lot('woodside',-12.752,6.109,18.25,.964,.262,3.321,3.321),
    lot('cistern',-10.952,17.824,16.25,.345,.938,3.438,3.256),
    lot('glen',-6.334,35.87,12.25,.742,-.667,3.516,3.115),
    lot('sheaf',2.684,48.247,16.25,.874,-.487,3.36,3.331),
    lot('quay',46.609,.728,11.25,-.268,.963,3.931,3.269),
    lot('stone',58.834,-2.413,15.25,-.307,.952,3.49,3.186)
  ];
  const homes=[...lots,...houses],windArch=[13.032,-11.632,20.25];
  const [kiln,glassRoom,forge]=houses.map(q=>q.foot);
  const gate=[24,47.2,16.25],fork=[23.86,42.84,16.25],
    south=[17.6,31.95,8.75],north=[25.1,15.55,5.89],
    bank=[12.52,28.59,8.018],wheel=[11.16,24.19,6.36],shellTurn=[11.684,19.969,5.976],
    hill=[22.49,13.2,6.9],bend=[21.11,32.51,7.82],stair=[27.8,32.17,4.39];
  function bridge(a,b,width,rise,stone){
    const dx=b[0]-a[0],dy=b[1]-a[1],len=hypot(dx,dy),ux=dx/len,uy=dy/len;
    const z=t=>blend(a[2],b[2],t)+rise*4*t*(1-t);
    const pt=(x,y,h=0)=>[a[0]+x*ux-y*uy,a[1]+x*uy+y*ux,z(x/len)+h];
    function local(u,v){const x=u-a[0],y=v-a[1];return [ux*x+uy*y,ux*y-uy*x]}
    return {a,b,width,rise,stone,len,ux,uy,z,pt,local};
  }
  const weir=[-4.69,23.556,15.25],ford=[-4.232,29.335,12.25];
  const bridges=[bridge(south,north,1.795,2.665,true),bridge(bank,wheel,1.55,.4,false),bridge(weir,ford,1.474,.673,false)];
  const high=[gate,[24,44.3,16.25],fork,[20.91,41.53,15.49],[17.68,38.55,13.55],[16.32,35.69,11.75],oven];
  const stairs=[fork,[23.199,40.6,14.53],[22.754,37.65,12.055],[22.61,35.52,9.884],bend,stair,market];
  const foot=[market,[31.624,31.426,2.421],[33.407,29.719,1.37],[36.31,29,1.25],[40.27,29,1.25]];
  const rise=[oven,[15.68,32.831,10.06],south,bend,[24.54,31.95,5.98],stair];
  const millway=[oven,[14.97,31.8,10.056],[14.132,29.8,8.61],bank,wheel,loom];
  const ridgeway=[loom,[8.638,18.783,8.556],[9.988,15.39,10.02],[8.633,12.561,12.4],[5.915,10.888,14.45],glass,
    [7.133,8.62,14.83],[10.31,6.41,14.125],[13.59,5.005,13.646],hall];
  const hearth=[north,hill,[20.39,10.32,8.695],[18.08,7.79,10.913],hall];
  const northQuay=[hill,north,quay,[30.613,14.02,3.42],[32.39,15.99,2.364],[36.54,18.46,1.25],[36.12,22.75,1.25],[36.31,29,1.25]];
  const waterside=[[8.638,18.783,8.556],[11.18,17.998,8.465],[14.35,16.662,6.72],[18.24,15.71,6.475],hill];
  const bay=[loom,[11.62,22.13,5.25],shellTurn,[14.65,18.685,4.975],[14.35,16.662,6.72]];
  const pierWay=[[36.54,18.46,1.25],[35.96,24.88,1.25],[35.96,29,1.25],[40.9,29,1.25],[41.15,21.62,1.25]];
  const balcony=[ridgeway[6],[7.744,5.698,16.026],[8.373,3.325,17.919],[7.627,.439,19.91],kiln];
  const clover=[balcony[3],[7.256,-3.778,19.96],[8.451,-6.863,20.54],[10.385,-7.97,20.65],[12.924,-8.899,20.25],windArch,
    [14.169,-8.924,20.04],[17.893,-9.231,19.408],[19.445,-10.014,18.863],[21.226,-8.464,18.409],[21.432,-6.599,18.019],[22.773,-4.375,17.99],glassRoom];
  const drying=[glassRoom,[27.19,-3.318,18.51],[29.868,-.843,19.464],forge];
  const broad=[hill,[23.918,9.32,9.45],[24.953,6.28,11.77],[24.918,3.347,13.351],[23.19,1.007,14.293],[23.59,-2.018,15.73],clover.at(-2)];
  const [,,,court,woods,source,vale,sheaf,boats,kitchen]=houses.map(q=>q.foot);
  const westWalk=[kiln,[2.513,-3.347,21.113],[.534,-2.331,20.583],[-1.227,-1.952,20.367],[-3.677,-1.732,20.851],court,[-7.68,3.885,19.25],woods,[-7.38,11.733,17.86]];
  const flowerWay=[westWalk.at(-1),[-4.785,13.093,16.98],[-1.246,13.869,15.19],[2.633,13.649,14.127],[6.25,13.43,11.7],ridgeway[3]];
  const springWalk=[westWalk.at(-1),[-6.036,16.573,16.012],[-5.371,20.619,15.737],source,weir];
  const grainLane=[ford,[-3.571,30.51,12.25],vale,[.812,29.54,10.689],[3.814,29.847,9.68],[7.104,30.544,10.48],[9.604,29.978,10.447],[11.126,29.507,10.183],[12.406,29.672,9.383],bank];
  const yard=[vale,[.071,33.174,12.46],[.262,37.238,13.65],[.167,40.521,14.92],[3.673,40.022,15.093],[5.325,42.56,15.586],[6.029,43.627,16.01],sheaf,
    [10.966,45.123,15.11],[15.669,45.083,15.278],[18.979,44.733,15.901],[21.629,44.081,16.25],high[1]];
  const capeWalk=[forge,[35.253,1.132,18.743],[37.987,1.582,17.005],[40.04,3.842,14.135],[42.156,5.614,11.73],boats,[50.066,6.193,12.023],[54.015,4.721,13.954],kitchen];
  const alleys=[high,stairs,rise,millway,ridgeway,hearth,northQuay,waterside,bay,foot,pierWay,[south,north],balcony,clover,drying,broad,westWalk,flowerWay,springWalk,grainLane,yard,capeWalk,[weir,ford]];
  const xy=q=>q.slice(0,2),lanes=alleys.map(path=>path.map(xy));
  const roads=[...high,...rise.slice(1,3),...hearth].map(xy);
  const lamps=[[20.11,43.31],[24.91,35.44],[13.73,31.336],[8.26,24.594],[11.307,15.43],[18.96,4.68],[24.79,12.264],[34.466,27.746]];
  const lampNames=['南门花灯','石阶灯','麦田灯','水轮灯','绣球坡灯','议事厅灯','港湾灯','沿海灯'];
  const landmark={u:lots[5].cx,v:lots[5].cy},dens=[[21.135,38.68],[31.275,31.19]],habitat=[41,21];
  // 隔着月弧桥的石滩望向觅食的海鸥。驿使走桥南，旅人去栈桥，两条路都避开视线。
  const lookout=pk=>pk===7201?{u:26.625,v:30.75}:null;
  const spots=[
    {id:'landing',name:'暮星栈桥',u:42.12,v:29.15,yaw:0,aim:[45.56,29.15]},
    {id:'rose',name:'月弧桥畔',u:27.37,v:31.63,yaw:-1.47,aim:[28.11,25.43]},
    {id:'sand',name:'白螺滩',u:35.68,v:16.34,yaw:0,aim:[41.18,15.83]}
  ];
  const segments=[];
  alleys.forEach((path,k)=>path.slice(1).forEach((b,i)=>{
    const [x,y,z]=path[i],dx=b[0]-x,dy=b[1]-y,dz=b[2]-z;
    if(k===3&&i===3||k===11||k===22||k===10||k===6&&i>=5||k===9&&i===3)return;
    segments.push({a:x,b:y,z,dx,dy,dz,len2:dx*dx+dy*dy,k,w:k===7||k===8||k>=12?1.085:k===2?1.752:1.414});
  }));
  function nearest(u,v){
    let d=1e6,z=0,k=-1,w=1;
    for(const g of segments){
      const x=u-g.a,y=v-g.b,t=clip((x*g.dx+y*g.dy)/g.len2),ds=(x-t*g.dx)**2+(y-t*g.dy)**2;
      if(ds<d){d=ds;z=g.z+t*g.dz;k=g.k;w=g.w}
    }
    return {d:sqrt(d),z,k,w};
  }
  const roadDistance=(u,v)=>nearest(u,v).d;
  const creekY=u=>26.26+1.381*slope(u,4.1,7.612)*slope(u,12.21,8.1)+.561*sin((u-3)*.418)*slope(u,5,9.2)+.594*sin((u-2.96)*.519)*slope(u,.5,-5.7);
  const creekZ=u=>7.39+4.266*slope(u,-.47,-3.72)+3.486*slope(u,-5.19,-7.11)-3.335*slope(u,6.83,9.11)-4.163*slope(u,11.79,15.56);
  // 海面相对于岸的有符号距离。东西斜分的月湾开口与港外海沟相连。
  function shore(u,v){
    const mouth=35.516+24.621*slope(v,10.273,6.5)+1.15*cos(.183*v-.88)-.671*cos(.556*v)+.743*sin(.161*v)+1.81*slope(v,32,40);
    const axis=24.12+1.317*sin((u-14.64)*.221)-1.043*slope(u,24,34);
    const inlet=hypot((u-27.053)*.441,v-axis)-5.471-.365*sin(.71*u+.216*v);
    return min(inlet,mouth-u);
  }
  const onPier=(u,v,p=0)=>u>=34.6-p&&u<=40.55+p&&abs(v-29)<=1.11+p||u>=38.47-p&&u<=42.72+p&&abs(v-29)<=2.42+p||
    u>=39.65-p&&u<=42.65+p&&v>=19.23-p&&v<=26.64+p||u>=35.51-p&&u<=38.62+p&&v>=17.41-p&&v<=27.89+p;
  const lotGap=(s,u,v)=>{
    const a=u-s.cx,b=v-s.cy,x=abs(a*s.dy-b*s.dx),y=a*s.dx+b*s.dy;
    const gap=(a,b)=>a>0&&b>0?sqrt(a*a+b*b):max(a,b);
    return min(gap(x-s.w,abs(y)-s.d),gap(x-1.855,abs(y-s.d)-1.211));
  };
  // 坡地先刻出海湾，再沿标高展宽道路和房基。门口留出整只脚掌的过渡台阶。
  function terrain(u,v){
    const near=nearest(u,v),d=shore(u,v);
    let h=3.31+12.171*slope(v,30.9,43.2)+10.273*slope(v,18,0)+7.093*slope(u,13,-7)+
      10.826*ridge(u,v,-8.68,18.5,11.847,12.216)+12.274*ridge(u,v,1.709,-5.1,15.27,9.94)+
      8.412*ridge(u,v,29.51,-6.42,13.8,11.325)+4.152*ridge(u,v,35,46,10.7,8.8)+
      5.176*ridge(u,v,4,42,7.68,10.276)+.682*sin(.71*u)*cos(.472*v)+.748*sin(.317*u-.627*v);
    h=blend(h,h+3.82*ridge(u,v,52,1,15,10),slope(u,36,45));
    h=blend(h,1.52,slope(u,25.7,35.13)*slope(v,3.71,15.4)*slope(v,40,32.3));
    if(d<0)h=-(1.25*slope(-d,0,1.6)+(6.18+.93*sin(.68*u-v*.31)+.721*cos(.82*v))*slope(-d,.716,5.2));
    else h*=slope(d,-.4,5.43);
    const central=slope(d,-.082,1.75);
    if(near.d<6.335)h=blend(h,near.z,central*slope(near.d,6.335,near.w*.92));
    for(const b of bridges)for(const f of [b.a,b.b]){
      const dist=hypot(u-f[0],v-f[1]);
      h=blend(h,f[2],slope(dist,3.162,1.41));
    }
    if(u>=33.4&&v>14&&v<32.4){
      // 码头一侧留出游泳和登船的连续浅岸，铺板下方保留真水。
      const east=slope(u,34.4,37.775);
      const q=slope(v,14,17.796)*slope(v,32.4,30.282);
      h=blend(h,1.25-east*(2.197+5.668*slope(u,36.47,40.86)),q);
    }
    if(u<15.5&&u> -10.25){
      const lateral=abs(v-creekY(u)),q=slope(lateral,2.741,.852)*slope(u,-10.25,-8.84);
      h=blend(h,creekZ(u)-.527,q);
    }
    h=blend(h,16.25,slope(hypot((u-24)*.856,v-46.4),6.266,3.54));
    if(u>32&&u<46&&v<9)h=blend(h,21.1-1.13*(u-32.8)-.34*v,slope(hypot(u-36.48,(v-1.92)*.836),5.4,1.53));
    // 高巷穿过两屋之间的山鞍，留足高差再到观风廊。
    if(v<1&&u>4&&u<14)h=blend(h,20.527,slope(hypot((u-8.378)*.88,(v+5.981)*.719),4.91,1.957));
    let lotDist=3.05,nearLot;
    for(const l of homes){
      const d=lotGap(l,u,v);
      if(d<lotDist){lotDist=d;nearLot=l}
    }
    if(nearLot)h=blend(h,nearLot.z,slope(lotDist,near.d<1.15?2.29:3.05,1.371));
    // 码头与实地齐平。南北两段的进出口给人物、鱼竿与货物各留一条路。
    if(u>30.4){
      const deck=(x,y,w,d)=>slope(max(abs(u-x)-w,abs(v-y)-d),2.17,.278);
      h=blend(h,1.25,max(deck(35.98,18.385,1.875,1.515),deck(34.036,29,1.24,.882)));
    }
    if(u> -9.58&&u<15.8&&v>25.09){
      const wet=slope(abs(v-creekY(u)),1.521,.567)*slope(u,15.8,14.1);
      if(wet>0&&lots.every(q=>lotGap(q,u,v)>1.012))h=blend(h,creekZ(u)-.43,wet);
    }
    // 老桥通往麦坊的转弯处保留一条石肩，避免把脚步引到磨坊的陡水槽。
    if(u>=5.2&&u<=14&&v>=28&&v<31){
      const cut=slope(u,5.2,7.75)*slope(u,14,12.372)*slope(v,28.224,29.839);
      h=blend(h,max(h,9.462+1.318*sin((u-6.854)*.516)),cut);
    }
    // 鱼市卸货滩向外缓缓没入水中，人在堆栈东侧游返也有一条连续浅坡。
    const ramp=slope(v,31.1,32.67)*slope(v,37.32,34.38)*slope(u,35.21,37.59);
    if(ramp&&lotGap(lots[0],u,v)>1.132){
      const x=u-36.47-.953*(v-33.227);
      const strand=3.25-1.119*max(0,x)-1.867*slope(x,4.46,6.785);
      h=blend(h,min(3.25,strand),ramp);
    }
    // 让入海口穿过驳岸，水轮到渔船同属一片水。桥下留有可潜行的潮沟。
    const cut=slope(u,30.1,33.44)*slope(5.79-abs(v-23.1-.293*sin(u)),.985,4.47);
    if(cut>0)h=blend(h,min(h,-7.959+.712*cos(u*.826+v*.319)),cut);
    const shellDist=hypot(u-13,v-21.4);
    h=blend(h,5.25,slope(shellDist,3.05,1.58));
    if(u>=10.8&&u<=14.06&&v>=28.15&&v<29.77)h=blend(h,bank[2],slope(hypot(u-12.45,v-28.76),2.026,.676));
    return blend(h,windArch[2],slope(hypot(u-windArch[0],v-windArch[1]),4.86,2.93));
  }
  // 首次需要时才分配高度格。地面三角形、角色、寻路皆插值同一条对角线。
  const S=90,cache=new Float64Array(S*S).fill(NaN);
  let ready=false;
  function bake(){
    // 路沿在多块斜向台基间收窄时让坡底缓缓过渡，不把门槛和桥头抹平。
    const soft=[],raw=new Float64Array(cache.length);
    for(let y=-22;y<68;y++)for(let x=-22;x<68;x++){
      const i=x+22+(y+22)*S,z=terrain(x,y);cache[i]=raw[i]=z;
      if(z<1.162||x< -20||x>65||y< -19||y>56||x>33.46&&y>14&&y<32||x<15.2&&abs(y-creekY(x))<1.61||
          hypot(x-24,y-46)<3.76||hypot(x-13,y-21.43)<1.57||
          homes.some(l=>lotGap(l,x,y)<1.418)||bridges.some(b=>[b.a,b.b].some(p=>hypot(p[0]-x,p[1]-y)<1.63)))continue;
      if(roadDistance(x,y)<3.8)soft.push(i);
    }
    const work=new Float64Array(cache);
    for(let n=0;n<4;n++){
      for(const i of soft){
        let sum=0,w=0;
        for(const x of [-S,-1,1,S,1-S,S-1,-S-1,S+1]){
          if(cache[i+x]<.95)continue;
          const weight=abs(x)===S||abs(x)===1?2:1;
          sum+=weight*cache[i+x];w+=weight;
        }
        if(w)work[i]=raw[i]*.271+.729*sum/w;
      }
      for(const i of soft)cache[i]=work[i];
    }
    // 花圃背巷悬在低八尺的水轮作坊以上，整块砌石台基要一直托到路沿。
    for(let y=13;y<=14;y++)for(let x=-4;x<=6;x++){
      const i=x+22+(y+22)*S;
      cache[i]=max(cache[i],15.25-.147*(x+1)-.132*max(0,x-1)**2);
    }
    for(let y=-13;y<=2;y++)for(let x=5;x<22;x++){
      const i=x+22+(y+22)*S,lotD=min(...homes.map(l=>lotGap(l,x,y)));
      if(lotD<1.251)continue;
      const near=nearest(x,y);
      if(near.k===13||near.k===12){
        cache[i]=blend(cache[i],near.z,slope(near.d,3,1.1)*slope(lotD,1.251,1.829));
      }
    }
    // 跨过水磨的小路与岬角的之字坡，每一石阶只消化相邻两级的落差。
    for(const [a,b,c,d,K] of [[34,-2,41,7,21],[10,28,14,31,19],[2,40,7,44,20]]){
      for(let y=b;y<=d;y++)for(let x=a;x<=c;x++){
        const near=nearest(x,y);
        if(near.k!==K||near.d>1.666)continue;
        const lotD=min(...homes.map(l=>lotGap(l,x,y))),i=x+22+(y+22)*S;
        cache[i]=blend(cache[i],near.z,slope(near.d,1.666,.523)*slope(lotD,1.034,1.891));
      }
    }
    // 岛端台基与低桥桥头。最后半步和码头板的高差要容得下一只脚。
    for(const [y,x,z] of [[28,12,7.41],[28,13,7.43],[29,11,9.411],[29,12,8.313],[29,13,8.288],[32,16,9.32],[33,16,10.28],[33,17,9.234],[7,25,9.924],
      [30,12,9.873],[30,13,9.594],[17,9,7.876],[18,9,7.492],[2,35,18.412],[1,36,19.221],[2,36,18.597],[1,37,18.538],[2,37,17.649]])
      cache[x+22+(y+22)*S]=z;
    // 水仓檐沟东头顺着山坡接到转弯处。旧崖线比铜槽末端低了一步半，沿槽能走却到不了街上。
    for(const [x,y,z] of [[38,4,12.853],[39,4,13.956],[38,5,11.815],[39,5,12.594],[40,5,12.892],[39,6,11.488],[40,6,11.935]])
      cache[x+22+(y+22)*S]=z;
    // 台基西翼有一道尖薄的地形裂缝。从坡肩逐级接到圬工外侧，后壁不再悬在斜沟上。
    for(const [x,y,z] of [[31,2,10.872],[32,2,13.796],[33,2,14.151],[33,1,18.873],[32,1,16.529]])
      cache[x+22+(y+22)*S]=z;
    ready=true;
  }
  function vertex(x,y){
    if(!ready)bake();
    if(x< -22||y< -22||x>=68||y>=68)return terrain(x,y);
    return cache[x+22+(y+22)*S];
  }
  function floor(u,v){
    const x=fl(u),y=fl(v),a=u-x,b=v-y;
    if(!a&&!b)return vertex(x,y);
    return (1-max(a,b))*vertex(x,y)+min(a,b)*vertex(x+1,y+1)+abs(a-b)*(a>b?vertex(x+1,y):vertex(x,y+1));
  }
  // 灯塔后的挡土台与铜槽。按转向后的实面给出可站高度，沿崖侧降下时能接回上巷。
  // 原始地面仍保留给挡墙的埋深、台阶末端和石脚。
  const backwater={lip:2.137,last:3.527,edge:.067,
    z(x,v){return 7.965+.179*x+(v<this.lip?1.512*(this.lip-v):.579*(v-this.lip));}};
  function berm(u,v){
    const s=lots[4],a=u-s.cx,b=v-s.cy;
    if(abs(a)>7.52||abs(b)>7.52)return;
    const d=-a*s.dx-b*s.dy-s.d;
    if(d<backwater.edge||d>backwater.last)return;
    const x=b*s.dx-a*s.dy;
    if(abs(x)>s.w)return;
    return s.z+backwater.z(x,d);
  }
  function walkZ(u,v){
    const top=berm(u,v);
    if(top!==undefined)return max(floor(u,v),top);
    for(const b of bridges){
      const [a,q]=b.local(u,v);
      if(a>=-.11&&a<=b.len+.11&&abs(q)<=b.width)return b.z(a/b.len);
    }
    return onPier(u,v)?1.25:floor(u,v);
  }
  const ink='#584334',cedar='#76523c',gilt='#b98b50',rope='#c3a476',canvas='#e2cc9d',
    slate='#70645b',moss='#748444',fern='#516e47',amber='#c58356';
  const rgb=hex=>{
    if(Array.isArray(hex))return hex;
    const i=parseInt(hex.slice(1),16);return [(i>>16)/255,((i>>8)&255)/255,(i&255)/255];
  };
  const mix=(a,b,t)=>{a=rgb(a);b=rgb(b);return a.map((q,i)=>blend(q,b[i],t))};
  const unit=(x,y,z)=>{const v=hypot(x,y,z)||1;return [x/v,y/v,z/v]};
  const point=(p,q,t)=>p.map((a,i)=>a+t*(q[i]-a));
  const lift=(q,h)=>[q[0],q[1],q[2]+h];
  const chain=(m,points,r,c,mat=M.plank,n=5)=>{for(let i=1;i<points.length;i++)m.stem(points[i-1],points[i],r,r,c,mat,n)};
  const seq=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n,i));
  const tri=(m,a,b,c,col,mat)=>m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.c,b.c,c.c,mat);
  const clampH=(h,lo,hi)=>max(lo,min(h,hi));
  function ground(m,o){
    const winter=o.snow||o.season==='winter',autumn=o.season==='autumn',samples=new Map();
    const bay=PP.DEST.lagoon(m,'metro',water);
    function sample(x,y){
      const key=(y+20)*100+x+20;
      if(samples.has(key))return samples.get(key);
      const z=vertex(x,y),p=[x,y,z];
      const n=unit(vertex(x-1,y)-vertex(x+1,y),vertex(x,y-1)-vertex(x,y+1),2*C);
      const r=nearest(x,y),w=sin(x*.683+y*.427)*.236+.196*cos(y*.734-x*.166)+.47;
      const grain=(rand(x,y)-.5)*.41;
      const way=slope(r.d+grain,r.w+.99,r.w-.42);
      const depth=slope(-z,-.1,5.16);
      const field=mix(autumn?'#898146':'#648455',autumn?'#bca06b':'#9ea257',w);
      const meadow=mix(field,'#d6dad5',winter?slope(n[2],.656,.989)*.953:0);
      const route=mix(r.k===7||r.k===8?'#96806a':'#9d8a73','#c4ad89',w);
      const cliff=mix('#77645a','#ad9276',clip(.211+w*.471+grain));
      const beach=mix('#c7ad89','#6d8782',depth);
      let c=mix(cliff,meadow,slope(n[2],.583,.861));
      c=mix(c,beach,slope(z,1.367,.15));
      c=mix(c,route,way*slope(z,.158,.846));
      c=mix(c,'#454449',clip(.397*(1-n[2])+.157*(.51-w)));
      const q={n,p,c,way,valid:inside(x,y)};
      samples.set(key,q);return q;
    }
    // 切到确切海岸，岛壁与地面共享顶点，避免岸沿的折角孔洞。
    function cut(a,b){
      let t=0,h=1;
      for(let j=0;j<12;j++){
        const k=(t+h)*.5;
        if(inside(blend(a.p[0],b.p[0],k),blend(a.p[1],b.p[1],k))===a.valid)t=k;else h=k;
      }
      const f=(t+h)*.5;
      return {p:point(a.p,b.p,f),c:point(a.c,b.c,f),n:point(a.n,b.n,f),way:0};
    }
    const rimEdges=[];
    function under(p,q){
      rimEdges.push(p,q);bay.add([p,q]);
    }
    function surface(buf){
      const rim=[];
      for(let j=0;j<buf.length;j++){
        const a=buf[j].p,b=buf[(j+1)%buf.length].p;
        if(a[2]<0)rim.push({p:[a[0],a[1],0],h:a[2]});
        if((a[2]<0)!==(b[2]<0)){
          const v=point(a,b,a[2]/(a[2]-b[2]));v[2]=0;rim.push({p:v,h:0});
        }
      }
      const pts=rim.map(({p,h})=>bay.sample([p[0],p[1],h]));
      for(let i=1;i<pts.length-1;i++)bay.face(pts[0],pts[i],pts[i+1]);
    }
    function face(a,b,c){
      if(!(a.valid||b.valid||c.valid))return;
      let path=[a,b,c];
      if(!a.valid||!b.valid||!c.valid){
        const out=[],rim=[];
        for(let j=0;j<3;j++){
          const q=path[j],r=path[(j+1)%3];
          if(q.valid)out.push(q);
          if(q.valid!==r.valid){const q0=cut(q,r);out.push(q0);rim.push(q0.p)}
        }
        if(rim.length===2)under(...rim);
        path=out;
      }
      const deep=min(a.p[2],b.p[2],c.p[2])<=0,way=a.way+b.way+c.way>1.95;
      const wall=a.n[2]+b.n[2]+c.n[2]<2.167;
      const mat=deep?M.soil:way?M.stone:wall?M.rock:winter?M.snow:M.grass;
      for(let i=1;i<path.length-1;i++)tri(m,path[0],path[i],path[i+1],null,mat);
      if(deep)surface(path);
    }
    for(let x=-21;x<=66;x++)for(let y=-20;y<=57;y++){
      const a=sample(x,y),b=sample(x+1,y),c=sample(x+1,y+1),d=sample(x,y+1);
      face(a,b,c);face(a,c,d);
    }
    bay.seal();
    PP.ISLE_ROOTS.build(m,'metro',rimEdges,{snow:winter,season:o.season,wl:water,bay:true});
  }
  // 随弧线与坡度变化的路牙。路心保留磨得浅亮的本色，边线断续，草能长进缝里。
  function edges(m){
    // 石肩跟在铺装外侧，在转角、岔路、门槛和靠岸木板处留出一整块收口。
    const laid=[],working=Object.values(PP.CRAFTYARDS?.cityWork||{});
    for(const [k,g] of segments.entries()){
      const L=sqrt(g.len2),dx=g.dx/L,dy=g.dy/L,n=max(1,Math.round(L*1.26));
      const edge=(t,s,h=0)=>{
        const u=g.a+dx*t-dy*s,v=g.b+dy*t+dx*s;return [u,v,floor(u,v)+h];
      };
      const others=segments.filter(q=>q!==g&&abs(g.a-q.a)<L+abs(q.dx)+4.43&&abs(g.b-q.b)<L+abs(q.dy)+4.43);
      const junction=(u,v)=>others.some(q=>{
        const x=u-q.a,y=v-q.b,t=clip((x*q.dx+y*q.dy)/q.len2);
        const w=q.w+(abs(dx*q.dy-dy*q.dx)>.312*sqrt(q.len2)?.282:.058);
        return (x-t*q.dx)**2+(y-t*q.dy)**2<w*w;
      });
      for(let i=0;i<n;i++)for(const s of [-1,1]){
        const rnd=rand(i+k*3,s),t=(i+.502)*L/n,r=g.w+.209+(rnd-.5)*.104;
        const [u,v,z]=edge(t,s*r);
        if(z<1||rnd<.065||junction(u,v)||onPier(u,v,.318)||homes.some(l=>lotGap(l,u,v)<.381)||bridges.some(b=>{
          const [a,c]=b.local(u,v);return a>-.623&&a<b.len+.618&&abs(c)<b.width+.56;
        }))continue;
        const w=.175+.034*rnd,radius=hypot(w,.461*L/n),a=t-L/n*.455,b=t+L/n*.461;
        // 长时间站着取水或搬木材的地方，路缘收回去留出一块平整石台。
        const clearance=min(...working.map(([x,y])=>hypot(x-u,y-v)-radius));
        if(clearance<.626)continue;
        // 在工位外沿经常横穿的两步内，路肩随脚下坡度压平，护住提水或搬运时让路的脚尖。
        const worn=clearance<2.247;
        const top=[edge(a+.041,s*(r-w*.91),.022),edge(a,s*(r+w),.057),edge(b-.057,s*(r+w*.92),.061),edge(b,s*(r-w),.025)];
        if(worn)for(const p of top)p[2]=floor(p[0],p[1])+.016;
        if(max(...top.map(q=>q[2]))-min(...top.map(q=>q[2]))>1.012||laid.some(q=>q.g!==g&&(u-q.u)**2+(v-q.v)**2<(radius+q.radius)**2))continue;
        // 地形沿整数网格和对角线分三角。每条长短边在这些折点验高差，剔除跨沟或埋进坡里的石条。
        const uneven=(a,b)=>{
          for(let j=0;j<3;j++){
            const x=j<2?a[j]:a[0]-a[1],y=j<2?b[j]:b[0]-b[1];
            for(let e=fl(min(x,y))+1;e<max(x,y);e++){
              const f=(e-x)/(y-x),z=blend(a[2],b[2],f)-floor(blend(a[0],b[0],f),blend(a[1],b[1],f));
              if(z<-.083||z>(worn?.069:.15))return true;
            }
          }
        };
        if(top.some((p,j)=>uneven(p,top[(j+1)%4]))||worn&&uneven(top[s>0?3:0],top[s>0?1:2]))continue;
        laid.push({u,v,g,radius,top,dx,dy,s});
        if(s>0)top.reverse();
        m.quad(...top,mix('#93816c','#bcac92',rnd),M.plaster);
        // 四个侧面共用埋入坡地的四角，露出的短端不再是无厚度的纸片。
        const foot=top.map(([x,y])=>[x,y,floor(x,y)-.173]);
        for(let j=0;j<4;j++){
          const l=(j+1)%4;
          m.quad(top[l],top[j],foot[j],foot[l],j===1?slate:'#806f5a',M.rock);
        }
      }
    }
    return laid;
  }
  // 低洼的路肩接住落叶和冲下来的细土，裂隙抽草。直接取已经铺稳的路牙，
  // 过门、中线和桥头都不另起一层碰撞，退潮后的沙岸不长同样的旱地草。
  function streetWear(m,laid,o){
    const winter=o.snow||o.season==='winter',dry=o.season==='autumn';
    const prev=m.sway;
    for(const b of laid){
      const {u,v,g,dx,dy,s,top}=b,k=rand(u,v),seed=rand(v,-u);
      if(k<.673)continue;
      const wet=abs(v-creekY(u))<5.5||shore(u,v)<6.32;
      if(!wet&&k<.747)continue;
      const p=(t,a,z)=>{
        const x=u+dx*t-dy*a*s,y=v+dy*t+dx*a*s;
        return [x,y,floor(x,y)+z];
      };
      const q=p(.016,.246,0);
      if(abs(q[2]-floor(u,v))>.372||homes.some(t=>lotGap(t,q[0],q[1])<.33))continue;
      m.sway=.028;
      if(k>.84||wet&&seed<.46){
        const base=wet?'#526447':'#6e7047',tip=winter?'#adac98':dry?'#c39453':'#a3ac6a';
        const h=(winter?.44:1)*(.39+.39*seed);
        for(let j=0;j<7;j++){
          const t=(.422+.173*seed)*cos(2.392*j+u),a=.231+.086*rand(j,v);
          const l=rand(j+1,u),w=.024+.03*rand(j+3,v);
          const end=p(t*.827+.173*sin(j+u),a+.078,h*(.387+.65*l));
          m.tri(p(t-w,a,-.029),p(t+w,a,-.025),end,mix(base,tip,l),M.leaf);
        }
      }
      m.sway=.00001;
      if(!winter&&seed>.317){
        for(let j=0;j<(dry?4:2);j++){
          const t=.676*(rand(j+2,u)-.493),a=.245+.218*rand(j+7,v),w=.058+.059*seed;
          const A=p(t-w,a,.011),B=p(t+w,a+.063,.014),mid=p(t,a+.031,.047);
          const col=dry?mix('#9a5c38','#cc984d',rand(j,v)):mix('#85703d','#ada455',rand(u,j));
          m.tri(A,p(t+.024,a-w*.23,.016),B,col,M.leaf);
          m.tri(A,B,mid,mix(col,'#5d562d',.302),M.leaf);
          m.tri(A,mid,p(t-.024,a+.093,.016),col,M.leaf);
        }
      }
      if(seed>.586){
        const p0=lift(point(top[0],top[1],.341),.007),q0=lift(point(top[2],top[3],.815),.007);
        const k=lift(point(top[0],top[1],.397),.007);
        m.tri(p0,k,q0,'#83745e',M.rock);
      }
    }
    m.sway=prev;
  }
  // 从南门粮巷向西绕过老树，下坡接到风隼艇。脚点和中轴须与 airways.js 的 metro 一致。
  // 只在既有缓坡表面铺浅埋的石板，石缝与草仍按这里真实的三角坡面起伏。
  const landing=[16.5,51.5,14.75,1.503];
  // 西侧泊位沿实测岸线砌三层承重墙。压顶退到栈板下，外缘的橡木靠枕和链环挂在扶壁上。
  // 只托住街面至桥根这段土层。下方保留连续的岛岩和艇身收翼时的空隙。
  function quaySeat(m,winter){
    const [u,v,z,a]=landing,dx=cos(a),dy=sin(a);
    const f=(w,t,h)=>[u+dy*w+dx*t,v-dx*w+dy*t,h];
    const wall=w=>{
      let l=-1,r=4;
      for(let j=0;j<13;j++){
        const t=(l+r)/2,[x,y]=f(w,t);
        if(inside(x,y))l=t;else r=t;
      }
      const [x,y]=f(w,l),h=floor(x,y),middle=abs(w)<1.014;
      return (t,b)=>f(w,l+t,h+b+(middle?-.131:.076));
    };
    const chalk=winter?'#b9b9ab':'#a28f76',rock='#6a665c',iron='#596064';
    for(let k=0;k<3;k++){
      let w=-9.214+(1.038*k),count=0;
      const L=[0,-.596,-1.686][k],H=[-.645,-1.719,-3.216][k];
      while(w<4.936-.639*k){
        const j=count++ +k*41,delta=.719+.407*rand(j,9);
        const left=wall(w),right=wall(w+delta-.016);
        const tip=.213-.042*k+.093*rand(j,114);
        const base=mix('#685a48','#a89170',rand(j,33)),tone=k?mix(base,rock,k*.329):chalk;
        const b=left(tip,L-.098),c=right(tip,L-.098),p=left(tip-.054,H),q=right(tip-.054,H);
        m.quad(b,p,q,c,tone,M.stone);
        const cap=r=>{
          const p=r(-.413,L);
          if(!k&&abs(w)>1.662)p[2]=floor(p[0],p[1])-.041;
          return p;
        };
        m.quad(cap(left),left(tip-.062,L),right(tip-.062,L),cap(right),winter&&!k?'#d6ddda':base,winter&&!k?M.snow:M.stone);
        m.quad(left(tip-.062,L),b,c,right(tip-.062,L),mix(tone,chalk,.377),M.stone);
        m.quad(left(-.637,H),right(-.637,H),q,p,rock,M.rock);
        for(const g of [left,right]){
          m.quad(g(-.631,H),g(tip-.054,H),g(tip,L-.098),cap(g),rock,M.rock);
          m.tri(cap(g),g(tip,L-.098),g(tip-.062,L),rock,M.rock);
        }
        if(k===0&&(w<-4.622||w>3.047)&&rand(j,94)>.341){
          // 先在表面取好潮痕的两端，再向下垂。短须与长须交错，最上面收进石块的前倒角。
          const dir=rand(j,37)>.381?1:-1;
          const root=point(b,c,.247+.47*rand(j,11)),breach=.517+.734*rand(j,237);
          const v=(x,y,h)=>[root[0]+dy*x+dx*y,root[1]-dx*x+dy*y,root[2]+h];
          const color=winter?'#84939a':'#536348';
          const upper=v(-.061*dir,-.047,.01),lower=v(.071*dir,.036,-breach);
          const hinge=v(.012*dir,.037,-.31*breach),fork=v(.099*dir,.049,-.415*breach);
          m.tri(upper,v(.072*dir,-.041,.017),hinge,color,M.moss);
          m.tri(v(.072*dir,-.041,.017),fork,hinge,color,M.moss);
          m.tri(fork,lower,hinge,winter?'#98a5a9':'#6c7445',M.moss);
          for(let p=0;p<6;p++){
            const r=rand(j,p+137),q=(p+.34)/6,sign=p%2?1:-1;
            const base=point(hinge,lower,q),end=point(fork,lower,q);
            const bud=v(.027*dir+(.051+.114*r)*sign,.042,-breach*(.41+.589*q+.13*r));
            m.tri(base,bud,end,winter?'#a8b0b2':p%2?'#757a51':'#697946',M.moss);
          }
        }
        w+=delta;
      }
    }
    // 挡墙两端退回真正的崖体。上缘与下缘沿不同倾角起伏，粗糙层理在同一块岩上延伸。
    // 前后两端和根部都埋进岛岩，消除单独一粒粒突在崖外的石尖。
    const seam=(start,end,n)=>{
      const rows=[],sign=end>start?1:-1;
      const colors=winter?['#a6adb0','#b9bcaf','#999990','#887f72','#817b70','#786c61']:
        ['#7f764e','#8d8f68','#9d8762','#927b63','#796554','#766353'];
      for(let j=0;j<=n;j++){
        const t=j/n,noise=(p)=>rand(j+sign*103,p)-.5;
        const width=Math.pow(max(0,sin(PI*t)),.41);
        const w=blend(start,end,t)+noise(47)*.117*width;
        const h=-.594-.43*t+.171*sin(7.71*t)+.174*noise(17);
        const band=.218+.11*noise(58),face=1.038*width-.816;
        const tones=[
          [-.83,h+.193], [face-.279,h+.061], [face+.012,h-band],
          [face+.017+noise(33)*.116,h-1.019+.316*noise(39)],
          [face-.013+noise(77)*.18,h-2.188+.397*noise(53)],
          [-1.769,h-3.683+.513*noise(47)]
        ];
        rows.push(tones.map(([depth,z],k)=>{
          const lean=.137*width*(k-1)*(.347+.087*noise(43)),x=w+sign*lean;
          // 左角的主岩体在表面下急收。深层须退回岩腹，不能仅按地表半径判断接触。
          const back=sign<0?slope(-x,9.12,10.73)*slope(-z,1.29,3.11)*1.763:0;
          return {p:wall(x)(depth-back,z),c:mix(colors[k],rock,.203+.18*noise(66)+.093*sin(t*19.57))};
        }));
      }
      for(let j=0;j<=n;j++){
        const band=rows[j];
        for(let k=0;k<band.length;k++){
          const l=rows[max(j-1,0)][k].p,r=rows[min(j+1,n)][k].p;
          const t=band[max(0,k-1)].p,b=band[min(k+1,band.length-1)].p;
          const x=(r[0]-l[0])*sign,y=(r[1]-l[1])*sign,z=(r[2]-l[2])*sign/C;
          const e=b[0]-t[0],f=b[1]-t[1],g=(b[2]-t[2])/C;
          band[k].n=unit(y*g-z*f,z*e-x*g,x*f-y*e);
        }
      }
      for(let j=1;j<=n;j++){
        const l=rows[sign>0?j-1:j],r=rows[sign>0?j:j-1];
        for(let k=1;k<l.length;k++){
          const a=l[k-1],b=r[k-1],u=r[k],v=l[k];
          if(j%3){
            tri(m,a,b,v,null,M.rock);tri(m,b,u,v,null,M.rock);
          }else{
            tri(m,a,b,u,null,M.rock);tri(m,a,u,v,null,M.rock);
          }
        }
      }
    };
    seam(-6.84,-11.707,14);seam(3.741,7.822,11);
    for(const side of [-1,1]){
      const w=side<0?-3.783:2.947,at=wall(w);
      const p=(x,t,z)=>{const [u,v,h]=at(t,z);return [u+dy*x,v-dx*x,h];};
      // 侧压墩上大下小，最下层插回岩里。外侧留出结冰和系缆冲撞的磨耗面。
      const stack=[[.485,.034,-4.17],[.431,.252,-3.01],[.463,.301,-1.04],[.548,.396,-.889],[.507,.396,.082]];
      for(let j=1;j<stack.length;j++){
        const [b,t,h]=stack[j-1],[B,T,H]=stack[j],d=j===3?'#70614f':j===4?chalk:'#8a7962';
        m.quad(p(-b,t,h),p(b,t,h),p(B,T,H),p(-B,T,H),d,M.stone);
        for(const q of [-1,1])m.quad(p(q*b,t,h),p(q*b,-.311,h),p(q*B,-.311,H),p(q*B,T,H),d,M.stone);
      }
      m.quad(p(-.507,-.311,.082),p(.507,-.311,.082),p(.507,.396,.082),p(-.507,.396,.082),winter?'#dde4df':chalk,winter?M.snow:M.stone);
      m.stem(p(0,.094,-.419),p(0,.587,-.419),.086,.091,iron,M.metal,7);
      const ring=b=>p(.216*cos(b),.536,-.898+.216*C*sin(b));
      chain(m,seq(11,t=>ring(TAU*t)),.037,'#795b41',M.metal,5);
      for(const q of [-1,1]){
        const base=p(q*.276,.374,-.71),foot=p(q*.176,.236,-3.181);
        m.stem(base,foot,.094,.107,'#66513d',M.bark,6);
        for(const h of [.201,.89])m.stem(point(base,foot,h-.046),point(base,foot,h+.033),.121,.121,iron,M.metal,6);
      }
    }
  }
  function landingLane(m,o){
    const [u,v,z,a]=landing,dx=cos(a),dy=sin(a),winter=o.snow||o.season==='winter',old=m.sway;
    const local=(t,w,h)=>{
      const x=u-t*dx+w*dy-.421*sin(t*.828),y=v-t*dy-w*dx;
      return [x,y,floor(x,y)+h];
    };
    quaySeat(m,winter);
    const rim= winter?'#a4a199':'#85745f';
    for(let j=0;j<10;j++){
      const t=.171+j*.466,T=t+.437;
      const n=j%3===1?3:2,d=rand(j,114),k=j%2===1?.087:-.064;
      const cuts=n===3?[-.894+.132*d,-.424+.173*d,.173+.213*d,.808+.056*d]:
        [-.822-.064*d,-.224+.445*d,.777+.144*d];
      for(let i=0;i<n;i++){
        const r=rand(j,i+552),l=cuts[i]+.023,w=cuts[i+1]-.016;
        const b=i===0?k:0,c=i===n-1?k:0;
        // 正面六个角保留石工顺手凿出来的大小缺口，平坦处石缝也有深色回边。
        const pts=[[t,l+.061],[t,w-c],[T-.064,w],[T,w-.039-r*.045],[T,l],[t+.051+r*.014,l+b]];
        const skin=winter&&j%3===2&&i===n-1?'#b1afa4':mix('#887c6b','#c2ac8d',r);
        const h=.029+.021*d,core=local((t+T)*.5,(l+w)*.5,h+.012);
        const top=pts.map(q=>local(...q,h)),bottom=pts.map(q=>local(...q,-.094));
        for(let b=0;b<pts.length;b++){
          const e=(b+1)%pts.length;
          m.tri(core,top[e],top[b],b===2?mix(skin,rim,.24):skin,M.plaster);
          m.quad(top[b],top[e],bottom[e],bottom[b],rim,M.rock);
        }
        if(d>.612&&i===0)m.tri(local(t+.078,l+.057,h+.021),local(t+.152,l+.089,h+.024),
          local(T-.161,w-.094,h+.024),'#756a5c',M.rock);
      }
    }
    // 斜坡接岸的两块压脚石给桥柱收口。中缝接在两排螺帽之间。
    // 填缝砂浆退入石面下方，踏入栈板的第一步有地面支承。
    const seam=(t,w)=>[u-t*dx+w*dy,v-t*dy-w*dx,z-.04];
    m.quad(seam(-.321,-.024),seam(.104,-.024),seam(.104,.024),seam(-.321,.024),'#6e6355',M.stone);
    for(const side of [-1,1]){
      const p=(t,s,h)=>[u-t*dx+side*s*dy,v-t*dy-side*s*dx,z+h];
      const e=[[.112,.013],[.132,.779],[.025,.856],[-.25,.819],[-.391,.384],[-.337,.013]];
      const lip=e.map(([t,s])=>p(t,s,-.033)),base=e.map(([t,s])=>p(t,s,-.557));
      const centre=p(-.116,.365,-.024);
      for(let j=0;j<e.length;j++){
        const i=(j+1)%e.length;
        if(side===1)m.tri(centre,lip[j],lip[i],'#a9967f',M.plaster);
        else m.tri(centre,lip[i],lip[j],'#b09f89',M.plaster);
        m.quad(lip[j],lip[i],base[i],base[j],'#716353',M.rock);
      }
      m.sway=.073;
      for(let j=0;j<7;j++){
        const t=.27+rand(side,j)*4.17,w=side*(.978+.272*rand(j,side));
        for(let l=0;l<5;l++){
          const h=(winter?.351:1)*(.212+.51*rand(j+7,l+58));
          const A=local(t+.033*l,w,-.037),B=local(t+.064+.016*l,w+.053*side,-.008);
          const C=local(t+.118*cos(j+l*4.03),w+.243*side,h);
          m.tri(A,B,C,winter?'#97a7a0':mix('#687049','#a3a35f',rand(j,l)),M.leaf);
        }
      }
      m.sway=old;
    }
  }
  // 石桥拱腹全部留空。拱顶是桥身本身，分缝顺拱心辐射。木桥就在水轮的下游。
  function span(m,b){
    const {pt:p,width:w,len:L}=b,n=b.stone?32:12;
    const piece=(x0,x1,y0,y1,z0,z1,c,mat=M.plank)=>{
      const A=p(x0,y0,z1),B=p(x0,y1,z1),D=p(x1,y0,z1),E=p(x1,y1,z1);
      const a=lift(A,z0-z1),d=lift(D,z0-z1),e=lift(E,z0-z1),g=lift(B,z0-z1);
      m.quad(A,D,E,B,c,mat);m.quad(a,g,e,d,slate,mat);
      m.quad(A,a,d,D,c,mat);m.quad(B,E,e,g,c,mat);m.quad(A,B,g,a,c,mat);m.quad(D,d,e,E,c,mat);
    };
    for(let i=0;i<n;i++){
      const l=L*i/n,r=L*(i+1)/n;
      if(b.stone){
        m.quad(p(l,-w),p(r,-w),p(r,w),p(l,w),mix('#b8a085','#a18978',rand(i)),M.stone);
        for(const s of [-1,1]){
          const y=s*(w-.106);
          const inset=.136;
          m.quad(p(l,s*w),p(l,s*w,-.843),p(r,s*w,-.843),p(r,s*w),'#796353',M.rock);
          // 压顶和临水排水槽
          m.quad(p(l,y-inset,.055),p(l,y+inset,.055),p(r,y+inset,.055),p(r,y-inset,.055),'#aa9278',M.rock);
          if(i%2===0&&i>=2&&i<n-2){
            const end=L*(i+2)/n;
            piece(l,end,y-.163,y+.163,.019,1.575,mix('#786558','#8e7768',rand(i,s)),M.stone);
            piece(l+.015,end-.019,y-.221,y+.221,1.536,1.824,mix('#b49b80','#aa896d',rand(i)),M.rock);
          }
        }
      }else{
        piece(l+.008,r-.008,-w,w,-.29,.013,mix('#835e46','#b5885c',rand(i)),M.plank);
        // 木板的舌榫搭过板缝。压低一点，不会从桥面看穿到溪底或让鞋尖落进透空处。
        m.quad(p(l,-w,-.047),p(r,-w,-.047),p(r,w,-.047),p(l,w,-.047),ink,M.plank);
      }
    }
    if(!b.stone){
      for(const s of [-1,1]){
        const y=s*(w-.108);
        for(let j=0;j<=4;j++){
          const x=L*j/4,A=p(x,y,-.5),B=p(x,y,2.44+(j%2?0:.32));
          m.stem(A,B,.081,.068,cedar,M.bark,7);
          for(const h of [1.16,1.26,2.1,2.22])m.stem(p(x,y,h),p(x,y,h+.048),.093,.093,rope,M.cloth,6);
          if(j===4)continue;
          chain(m,[p(x,y,-.352),p(x+L/4,y,-.352)],.121,ink,M.plank,7);
          for(const h of [1.2,2.146])chain(m,seq(4,t=>p(x+L*t/4,y,h-.21*sin(t*PI))),.029,rope,M.cloth);
        }
      }
      return;
    }
    const openings=[[1.18,L*.318],[L*.366,L*.76],[L*.812,L-.74]];
    const material=['#907865','#8a735e','#a48e73','#8d7969'];
    for(const [k,[from,to]]of openings.entries()){
      const bottom=k===1?1.126:2.045,rin=(to-from)*.5,mid=from+rin;
      const pointAt=(a,y,h)=>[...p(mid+cos(a)*(rin+h/C),y).slice(0,2),bottom+sin(a)*(b.z(mid/L)-bottom-1.682+h)];
      const count=k===1?18:12;
      for(let j=0;j<count;j++){
        const x=j*PI/count,y=(j+1)*PI/count;
        const a=mid+rin*cos(x),c=mid+rin*cos(y);
        m.quad(pointAt(x,-w,0),pointAt(y,-w,0),pointAt(y,w,0),pointAt(x,w,0),mix('#5f5752','#817466',rand(j,k)),M.stone);
        for(const s of [-1,1]){
          const Y=w*s,f=Y+.072*s,l=pointAt(x,Y,0),r=pointAt(y,Y,0);
          m.quad(l,r,p(c,Y,-.688),p(a,Y,-.688),'#92806a',M.stone);
          const tint=material[(k+j)%4],cap=j===count/2||j===count/2-1,delta=cap?1.18:.864;
          const A=pointAt(x+.004,f,-.02),B=pointAt(y-.004,f,-.02),D=pointAt(x+.004,f,delta),E=pointAt(y-.004,f,delta);
          m.quad(A,B,E,D,tint,M.rock);m.quad(l,A,B,r,slate,M.rock);
          if(j%4===2)m.quad(D,E,pointAt(y-.004,Y,delta),pointAt(x+.004,Y,delta),'#6d7550',M.moss);
        }
      }
    }
    const cuts=[[0,openings[0][0]],[openings[0][1],openings[1][0]],[openings[1][1],openings[2][0]],[openings[2][1],L]];
    for(const [index,[a,b0]]of cuts.entries()){
      const x=clampH((a+b0)*.5,1.56,L-1.56);
      piece(a,b0,-w,w,-19.56,-.468,'#766354',M.stone);
      for(const s of [-1,1]){
        const y=s*(w-.05);
        if(index===1||index===2){
          const [u,v]=p(x,y);
          m.cyl(u,v,-8.161,.641,.85,.656,slate,M.rock,8);
          m.cyl(u,v,.617,1.101,.793,.681,'#948272',M.stone,9);
          m.cyl(u,v,1.074,b.z(x/L)-1.088,.62,.452,'#807064',M.stone,8);
          m.cyl(u,v,b.z(x/L)-1.13,b.z(x/L)-.712,.489,.612,slate,M.stone,9);
        }
        piece(x-.263,x+.263,y-.205,y+.205,-.974,2.21,'#937a68',M.stone);
        piece(x-.316,x+.316,y-.265,y+.265,2.166,2.452,'#bea687',M.rock);
        const A=p(x,y,2.452),B=p(x,y,3.18);
        m.stem(A,B,.203,.054,slate,M.rock,7);
        m.ball(...lift(B,.059),.083,.191,gilt,M.metal,4,7);
      }
    }
    // 桥外的藤条顺受力和重力垂落，近人行面的叶片不能伸到脸上。
    for(let j=0;j<16;j++){
      const s=j%2?1:-1,x=(.066+.86*rand(j))*L,y=s*(w+.139),length=1.528+rand(j,8)*2.668;
      const vine=t=>p(x+.116*sin(6*t+j),y+.104*sin(t*3.14)*s,1.593-length*t);
      chain(m,seq(5,vine),.014,fern,M.moss,4);
      for(let i=1;i<9;i++){
        const q=vine(i/9);
        m.leaf(q,atan2(b.uy,b.ux)+(i%2?0:PI),-.55,.137+.065*rand(j,i),i%3?fern:moss,.14);
      }
    }
  }
  const stream=(x,s,lift=0)=>{
    const r=.683+.138*slope(x,5.7,9.16)+.712*slope(x,11.94,15.1)+.19*slope(x,.37,-5.16);
    return [x,creekY(x)+r*s,creekZ(x)+lift];
  };
  // 泉脉从斜层石灰岩之间露出。下部沉入所在坡面，肩线顺同一层理倾斜，
  // 山侧留风化的浅面，水侧按溪面高程发暗。远、近景用同一组裂口与顶面。
  function springRock(m,j,close,winter){
    const axis=-9.96-.77*cos(j*2.4),y=creekY(axis)+1.74*sin(j*2.4);
    const x=axis-(j===7?.363:0),z=floor(x,y)-.16;
    const r=1.277-.558*rand(j),h=1.82+1.991*rand(j,4),n=7;
    const R=k=>rand(j+179,k),angle=R(1)*.327+.19,waterZ=creekZ(x);
    const base=mix('#665f58','#727770',R(2)),top=mix('#af9d7b','#89907b',.236+.641*R(4));
    const tip={p:[x-.173*r,y+.108*r,z+h],n:unit(.229,-.116,1),c:top};
    const stem=(i,a,b,v,q)=>{
      const u=x+a*r,t=y+b*r;
      const w=v===0?min(z-.335*h,floor(u,t)-.427):z+q*h+r*(.344*b-.403*a);
      if(close)return [u,t,w];
      const wet=slope(w,waterZ+2.97,waterZ-.027);
      const tint=mix(base,top,[.027,.197,.617,.956][v]+.203*(R(i+21)-.5));
      const c=mix(tint,'#434743',wet*.416);
      return {p:[u,t,w],c,n:unit(a,b,[-.137,.114,.342,.951][v])};
    };
    const sides=[];
    for(let i=0;i<n;i++){
      const a=angle+TAU*(i+.23*(R(i+7)-.5))/n;
      // 节理的几条直边在同一侧折转。靠近井背的一角削平，给粗石台座留出位置。
      const raw=.932+.124*R(i+41),u=cos(a)*raw,v=sin(a)*raw;
      const band=.478+.189*R(i+60);
      sides.push([stem(i,u*.908,v*.908,0,0),stem(i,u,v,1,.174),
        stem(i,u*.826-.049,v*.826+.04,2,band),
        stem(i,u*.638-.165,v*.572+.093,3,.781+.064*R(i+82))]);
    }
    for(let i=0;i<n;i++){
      const a=sides[i],b=sides[(i+1)%n];
      if(!close){
        for(let k=0;k<3;k++){
          tri(m,a[k],b[k],b[k+1],null,M.rock);tri(m,a[k],b[k+1],a[k+1],null,M.rock);
        }
        tri(m,a[3],b[3],tip,null,M.rock);
        continue;
      }
      // 风化的细线沿真实三角面走，过对角线时分段，避免在凹口之间架空。
      const grain=(u,v,k=1)=>{
        const p=v>=u?point(point(a[k],a[k+1],(v-u)/(1-u||1)),b[k+1],u):
          point(point(a[k],b[k],(u-v)/(1-v)),b[k+1],v);
        return [p[0]+(p[0]-x)*.006,p[1]+(p[1]-y)*.006,p[2]+.006];
      };
      if(R(i+11)>.386){
        const mid=.276+.418*R(i+34),c=mix('#564e45','#92806a',R(i+91));
        m.tri(grain(.01,mid+.113),grain(mid,mid),grain(mid,mid+.059),c,M.rock);
        m.tri(grain(mid,mid),grain(.971,mid-.091),grain(mid,mid+.059),c,M.rock);
      }
      if(R(i+76)>.533)continue;
      const seam=(u,v)=>lift(point(point(a[3],b[3],u),tip.p,v),.009);
      const color=winter?'#8a9989':mix('#687640','#8b944e',R(i+43));
      for(let k=0;k<5;k++){
        const u=.021+.168*k+.107*R(i+k+10),v=.081+.218*R(46+i+k);
        m.tri(seam(u,0),seam(min(.991,u+.221),.01),seam(u+.061,v),color,M.moss);
        if(k%2)m.tri(seam(u+.16,.015),seam(u+.24,v*.341),seam(u+.086,v*1.19),moss,M.moss);
      }
      if(i%3===1){
        const p=seam(.363,.09),l=R(67+i)*.092+.096;
        for(let t=0;t<6;t++){
          const a=.596*i+2.391*t,b=l*(.708+R(18+t));
          const leaf=(x,y,z)=>[p[0]+x*cos(a)-y*sin(a),p[1]+x*sin(a)+y*cos(a),p[2]+z];
          const tip=leaf(b,0,C*b*(winter?.324:.691));
          m.tri(p,leaf(b*.508,b*.203,b*1.381),tip,winter?'#829285':fern,M.leaf);
          m.tri(p,tip,leaf(b*.52,-b*.212,b*1.189),color,M.leaf);
        }
      }
    }
  }
  function millrace(m){
    const waterTint='#689b94',farTint='#a9c9b8',N=94;
    // 石砌上游收窄，水轮下面保持缓流，过木桥分成两道白沫流入海湾。
    for(let j=0;j<N;j++){
      const a=-9.49+25.213*j/N,b=-9.49+25.213*(j+1)/N;
      const tilt=slope(creekZ(a)-creekZ(b),.109,.539);
      for(let q=0;q<4;q++){
        const v=q*.5-1,z=v+.5;
        const h=(x,s)=>stream(x,s,.038*sin(x*3.8-1.497*s)+.033*cos(s*8+x*1.217));
        const A=h(a,v),B=h(b,v),D=h(a,z),E=h(b,z);
        const hue=mix(waterTint,farTint,clip(tilt*.631+.5*abs(v+.25)+.093*sin(3*b+q)));
        m.quad(A,B,E,D,hue,M.water);
      }
      for(const s of [-1,1]){
        const A=stream(a,s,.292),B=stream(b,s,.292);
        const aa=stream(a,s*1.33,.327),bb=stream(b,s*1.33,.327);
        if(a<13.35){
          m.quad(A,B,lift(B,-2),lift(A,-2),'#6d6754',M.rock);
          m.quad(A,B,bb,aa,mix('#8f806a','#b5a07d',rand(j,s)),M.rock);
          const side=q=>[q[0],q[1],min(q[2]-.434,floor(q[0],q[1])-.306)];
          m.quad(aa,bb,side(bb),side(aa),'#827665',M.rock);
        }
        if((a< -2.2||a>7.15)&&j%2===1){
          const [u,v]=stream(a,s*1.43);
          const r=rand(j,s);
          m.blob(u,v,floor(u,v)-.081,.175+r*.28,.173+.452*r,j%3?'#767869':'#9a846f',M.rock,j*42,3,6);
          if(r<.46&&a<13.31)m.leaf([u,v,floor(u,v)+.526],s*.711+j,.79,.298,fern,.28);
        }
      }
    }
    for(let j=0;j<11;j++)springRock(m,j,false,false);
  }
  // 泉眼旁的石渠有清水冲出的湿边。裂缝跟同一段压顶石对齐，两岸的草从实际泥面抽出。
  function headwater(m,winter){
    const sw=m.sway;
    for(let j=0;j<11;j++)springRock(m,j,true,winter);
    for(let j=3;j<=11;j++){
      const a=-9.49+25.213*j/94,b=-9.49+25.213*(j+1)/94;
      for(const s of [-1,1]){
        const bank=(t,r,h=0)=>point(stream(a,s*(1+.33*r),.292+.035*r+h),
          stream(b,s*(1+.33*r),.292+.035*r+h),t);
        const wet=mix('#5c6046','#778362',rand(j,4+s));
        const inner=(t,d,h)=>point(stream(a,s*(1-d),h),stream(b,s*(1-d),h),t);
        const grout='#625840';
        m.quad(bank(.014,0,.009),bank(.049,0,.009),bank(.095,1,.009),bank(.018,1,.009),grout,M.rock);
        m.quad(inner(0,.007,.208),inner(1,.007,.214),inner(1,.007,-.117),inner(0,.007,-.123),wet,M.rock);
        if((j+s)%3){
          const p=bank(.132,.227,.011),u=bank(.719,.087,.011),v=bank(.548,.397,.012);
          m.tri(p,u,v,mix('#baac88','#8b7359',rand(j,12+s)),M.stone);
        }
        if(![4,6,7,10].includes(j))continue;
        for(let i=0;i<7;i++){
          const t=.093+.111*i,w=.08+.256*rand(i,j+s),off=.719+.159*sin(t*TAU);
          const p=bank(t,off,.016),q=bank(t+.248*w,off-w,.014),v=bank(t+w,off+.175,.015);
          m.tri(p,q,v,i%3===0?'#82794a':wet,M.moss);
        }
        const [x,y]=stream(a,s*(1.44+.078*rand(j,3+s))),z=floor(x,y)-.075;
        const size=(winter?.49:1)*(.367+.541*rand(j,s*21));
        m.sway=.05;
        for(let r=0;r<4;r++){
          const A=r*2.398+.253*j,h=size*(.716+.29*rand(j+r,11)),L=.169+.267*rand(j,r+3);
          const p=t=>[x+L*t*cos(A),y+L*t*sin(A),z+h*(t+.347*sin(PI*t))];
          const tone=winter?'#87978a':r%2?'#6c8a53':'#547344';
          chain(m,[p(0),p(.5),p(1)],.007,tone,M.leaf,3);
          for(let k=0;k<4;k++)for(const side of [-1,1]){
            const t=.338+.149*k,u=p(t),v=p(t+.138);
            const D=.09*(1.36-t),b=A+.776*side;
            const tip=[u[0]+D*cos(b),u[1]+D*sin(b),u[2]+.078];
            m.tri(u,v,tip,mix(tone,'#b2b768',.178*(k+1)),M.leaf);
          }
        }
        m.sway=sw;
      }
    }
  }
  function runningWater(m,t){
    for(let i=0;i<46;i++){
      const x=-9.285+((t*.129+i*.6180339)%1)*24.569;
      const y=(i%2?-.783:.783)*rand(i,15);
      const length=.096+.563*rand(i,16);
      const line=(a,b)=>stream(a,b,.079);
      const z=creekZ(x)-creekZ(x+.33);
      const col=z>.219?'#daead6':'#a4cbb6',w=z>.22?.038:.017;
      const end=y+.042*sin(t*2+i);
      m.tri(line(x,y),line(x+length*.526,end-w),line(x+length,end),col,M.water);
      m.tri(line(x,y),line(x+length,end),line(x+length*.37,end+w),col,M.water);
    }
    for(const [x,width] of [[-4.87,.845],[-.32,.716],[3.6,.658],[9.11,.896],[15.139,1.15]]){
      for(let i=0;i<8;i++){
        const phase=(t*.946+rand(i,x))%1,n=i*2.4+x;
        const p=stream(x-.225+phase*.685,width*sin(n),.14+.36*(1-phase)*sin(PI*phase));
        const r=.022+.021*sin(n);
        m.tri([p[0]-r,p[1],p[2]],[p[0]+r,p[1],p[2]],[p[0],p[1]+r,p[2]+.129],'#d1e1d3',M.water);
      }
    }
  }
  function build(m,o={}){
    m.at(0,0,0);m.pk(0);
    ground(m,o);
    const bed=m.w.length;
    const roadbed=edges(m);streetWear(m,roadbed,o);landingLane(m,o);millrace(m);
    for(const b of bridges)span(m,b);
    PP.QUARTER?.build(m,o);
    m.globeLayers={wet:[[0,bed,5]]};
    return m;
  }
  function dyn(m,o={}){
    m.pk(0);m.at(0,0,0);runningWater(m,o.t??0);
    const viewer=o.player||o.viewer;
    if(viewer&&(viewer.u+7.57)**2+(viewer.v-26.15)**2<19**2){
      const winter=!!o.snow||o.season==='winter';
      PP.g3.detail?.(m,'headwater-'+winter,b=>headwater(b,winter));
    }
    PP.WINDOWSILLS?.show(m,o);PP.SEAWALL?.close(m,o);
  }
  PP.COVE={landing,box:[-23,-28,69,64],lots,houses,homes,windArch,roads,lanes,lamps,lampNames,landmark,dens,spots,habitat,water,shore,inside,radius,height:floor,floor,walkZ,onPier,build,dyn,
    lookout,roadDistance,bridges,lotGap,creekY,creekZ,backwater};
  (PP.geometryModules||={}).metroTerrain=metroTerrain;
})();
