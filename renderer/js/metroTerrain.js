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
    // 石榴院和陶工坊背后是同一道高位岩台。西肩宽缓，近陶窑处沿灰岩走脉收窄。
    // 两屋最靠山的墙角也有可站立厚度，边缘与实际露头共用一条等高轮廓。
    const shelf=v<-.491?3.184*slope(u,-.839,-.766)*slope(u,-.572,-.646)+
      2.758*slope(u,-.661,-.571)*slope(u,-.349,-.487):0;
    return shelf+(sqrt(B*B+A*(1-dx*dx-dy*dy))-B)/A+tail+cape+4.254*slope(u,-.27,-.628)*slope(v,.37,.802)+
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
  // 面包房和花房前踩出来的近路，不铺整条砖道。驿使、邻居和花坛共同读取实际转弯点。
  const florist=lots[2],basket=[florist.cx-2.532*florist.dy+5.372*florist.dx,florist.cy+2.532*florist.dx+5.372*florist.dy];
  const errands=[[[21.642,35.84],[19.354,35.56],lanes[0][5]],
    [lanes[2][1],[17.69,32.61],[19.711,33.117],lanes[2][3]],[lanes[4][4],basket,lanes[4][6]]];
  function onErrand(u,v,r){
    for(const path of errands)for(let j=1;j<path.length;j++){
      const [x,y]=path[j-1],dx=path[j][0]-x,dy=path[j][1]-y;
      const t=clip(((u-x)*dx+(v-y)*dy)/(dx*dx+dy*dy));
      if((u-x-t*dx)**2+(v-y-t*dy)**2<r*r)return true;
    }
    return false;
  }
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
    for(const [y,x,z] of [[28,12,7.41],[28,13,7.43],[29,11,7.923],[29,12,8.218],[29,13,8.288],[32,16,9.295],[33,16,10.28],[33,17,9.234],[7,25,9.924],
      [30,12,9.873],[30,13,9.594],[17,9,7.876],[18,9,7.492],[2,35,18.412],[1,36,19.221],[2,36,18.597],[1,37,18.538],[2,37,17.649]])
      cache[x+22+(y+22)*S]=z;
    // 水仓檐沟东头顺着山坡接到转弯处。旧崖线比铜槽末端低了一步半，沿槽能走却到不了街上。
    for(const [x,y,z] of [[38,4,12.853],[39,4,13.956],[38,5,11.815],[39,5,12.594],[40,5,12.892],[39,6,11.488],[40,6,11.935]])
      cache[x+22+(y+22)*S]=z;
    // 台基西翼有一道尖薄的地形裂缝。从坡肩逐级接到圬工外侧，后壁不再悬在斜沟上。
    for(const [x,y,z] of [[31,2,10.872],[32,2,13.796],[33,2,14.151],[33,1,18.873],[32,1,16.529]])
      cache[x+22+(y+22)*S]=z;
    // 海崖北侧由旧地层兜底。进站的脚步是斜向的，顺其来向把松石冲积成低缓坡肩，
    // 使第一道踏步落在相近的标高上，不让一角裸露成一人高的斜楔，另一角插进坡面。
    for(const [x,y,z]of [[30,47,17.366],[30,48,17.117],[31,47,18.261],[31,48,18.284],
        [31,49,17.696],[32,47,18.443],[32,48,18.543],[32,49,18.103]])
      cache[x+22+(y+22)*S]=z;
    // 三桥第一块踏板下的整格地皮削到石座以下。原先的磨坊拐角有一块砖
    // 高出桥面 1.4，另一个桥口的草皮横向切入了前两块木板。
    for(const [x,y,z] of [[16,31,8.541],[17,32,8.696],[18,32,8.721],[23,14,6.462],[23,15,5.995],[24,15,5.52],[25,15,5.85],[25,16,5.85],
      [26,16,5.864],[10,25,5.913],[-6,23,15.222],[-6,24,15.105],[-5,24,15.202],[-6,29,12.285],[-5,30,12.169],
      // 木桥两侧旧坡落差大，沿坡脚回填到首座外缘，避免楔坡在桥栏下突然下跌。
      [12,23,6.124],[13,23,5.975],[12,24,5.912],[13,24,5.331],[-4,22,14.646],[-3,23,15.083],[-3,22,12.975],[-4,21,13.872]])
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
  const quayS=Math.sqrt(.75);
  const stopPoint=(t,r,z)=>[33+.5*t-quayS*r,48.5+quayS*t+.5*r,z];
  function stopLocal(x,y){
    const u=x-33,v=y-48.5;
    return [.5*u+quayS*v,.5*v-quayS*u];
  }
  // 站口顺着来路转三块矮台。右侧顺坡，临空一侧的压顶下有连续砌岸。
  const stopSteps=[[-1.543,-.986,18.728,3],[-.986,-.477,18.974,4],[-.477,.016,19.25,5]];
  const shoreEdge=(t,q)=>max(0,-t)*.572+(1.728+.632*min(0,t))*q;
  function inletStep(u,v){
    if(u<29.82||u>35.04||v<46.178||v>49.526)return;
    const [t,w]=stopLocal(u,v);
    if(t<stopSteps[0][0]||t>.016||w<shoreEdge(t,-1)||w>shoreEdge(t,1))return;
    for(const [,end,h]of stopSteps)if(t<=end)return h;
  }
  function stopWall(m,winter){
    const joint='#806f5f',old='#66584b',lime=winter?'#d7cab0':'#d1b88e';
    const keep=m.sway;
    m.sway=-.246;
    const point=(t,q,h)=>stopPoint(t,shoreEdge(t,q),h);
    const knee=(p,d)=>lift(p,-d);
    // 砌底穿入岛岸。靠海的第一道横梁压着石台，压顶不伸进第一块木板。
    for(const [i,[s0,s1,z,n]]of stopSteps.entries()){
      const H=z-.046;
      for(const [a,b]of [[s0,s1],...(i===2?[[s1,.339]]:[])]){
        const top=a===s1?z-.283:H;
        const pins=[point(a,-1,top),point(a,1,top),point(b,1,top),point(b,-1,top)];
        m.quad(pins[0],pins[3],pins[2],pins[1],joint,M.plaster);
        for(let k=0;k<4;k++){
          const A=pins[k],B=pins[(k+1)%4];
          const heel=p=>[p[0],p[1],min(top-.853,floor(p[0],p[1])-1.263)];
          m.quad(A,B,heel(B),heel(A),k%2?joint:old,M.rock);
        }
      }
      const split=(j,t=0)=>-1+2*j/n+(j>0&&j<n?.153*(rand(i,j)-.5)+.036*t:0);
      for(let j=0;j<n;j++){
        const front=split(j),back=split(j,1),z0=z-.005-.005*rand(i+71,j);
        const nodes=[point(s0+.006,front+.006,z0),point(s0+.006,split(j+1)-.006,z0),
          point(s1-.005,split(j+1,1)-.006,z0),point(s1-.005,back+.006,z0)];
        const shade=mix('#887364',lime,.233+.692*rand(i+238,7*j));
        const center=[0,1].map(q=>(nodes[0][q]+nodes[1][q]+nodes[2][q]+nodes[3][q])*.25);
        // 踏面用磨细的砂岩。顺着步行方向把磨白的棱压薄，缺角露出底下的灰泥。
        const bevel=(k,next,d)=>nodes[k].map((v,j)=>blend(v,nodes[(k+next+4)%4][j],d));
        const block=[];
        for(let k=0;k<4;k++){
          if(k===((j+2*i)%4)||k===((j*i+2)%4)){
            block.push(bevel(k,-1,.067+.151*rand(233+j,k)),bevel(k,1,.048+.071*rand(i,k+11)));
          }else block.push(nodes[k]);
        }
        const top=block.map((p,k)=>[blend(p[0],center[0],.064+.048*rand(i,k)),blend(p[1],center[1],.063+.054*rand(k,i)),z0]);
        const rim=block.map((p,k)=>knee(p,.027+.022*rand(k+3,j)));
        // 台阶已经按块砌出，不能再叠地图坐标的港道砖缝。脚下是浅色石灰质砂岩，中心受磨更多。
        const up=[0,0,1],axis=[center[0],center[1],z0-.002],track=1-smooth(abs((front+back)*.5));
        const grey=mix(shade,'#716452',.129),wearColor=mix(shade,lime,.253+.335*track);
        const hue=top.map((v,k)=>mix(grey,shade,.714*rand(i+13*k,j+82)));
        for(let k=0;k<top.length;k++){
          const next=(k+1)%top.length,A=rim[k],B=rim[next];
          const wear=.204+.314*rand(11*j+i,k+69);
          m.triN(axis,top[next],top[k],up,up,up,wearColor,hue[next],hue[k],M.plaster);
          m.quad(top[k],top[next],B,A,mix(shade,lime,wear),M.plaster);
          m.quad(A,B,knee(B,.133),knee(A,.133),mix(shade,old,k===0?.338:.187),M.rock);
        }
      }
    }
    m.sway=keep;
  }
  // 石台沿桥端的真实街面找齐。靠磨房的一角悬在深沟上，不填平整条溪沟。
  // 沿岸的折线要和已有地形的 x、y、x−y 三组格线逐点吻合，不能用中心标高盖过两侧。
  const seats=new WeakMap();
  function landings(b){
    if(seats.has(b))return seats.get(b);
    const rows=[1,-1].map(sign=>{
      const len=b.stone?.433:.626,end=sign>0?0:b.len,d=end-sign*len;
      const z=b.z(end/b.len)-(b.stone?.004:.002),w=b.width;
      const A=b.pt(d,-w*sign),B=b.pt(d,w*sign),marks=[-w,w];
      for(let k=0;k<3;k++){
        const a=k<2?A[k]:A[0]-A[1],c=k<2?B[k]:B[0]-B[1];
        for(let j=fl(min(a,c))+1;j<max(a,c);j++)marks.push(w*(2*(j-a)/(c-a)-1));
      }
      marks.sort((a,c)=>a-c);
      const ribs=marks.filter((v,i)=>!i||v>marks[i-1]+.00001).map(v=>{
        const p=b.pt(d,v*sign);
        return {v,drop:min(.338,floor(p[0],p[1])-z-.016)};
      });
      return {sign,len,end,d,z,ribs};
    });
    seats.set(b,rows);return rows;
  }
  function approach(b,d,v){
    const p=b.pt(d,v),ground=floor(p[0],p[1]);
    if(abs(v)>b.width)return ground;
    const seat=landings(b)[d<0?0:1],r=abs(d-seat.end)/seat.len;
    if(r>1)return ground;
    const {ribs,z,sign}=seat,y=v*sign;
    let i=1;
    while(i<ribs.length-1&&y>ribs[i].v)i++;
    const a=ribs[i-1],c=ribs[i],s=clip((y-a.v)/(c.v-a.v));
    // 与上表面两块三角形同向插值，横着迈过桥头也能踩到实际石板。
    return max(ground,z+min(r,s)*c.drop+max(0,r-s)*a.drop);
  }
  function footings(m,b,street){
    const w=b.width;
    for(const {sign,len,end,d,z,ribs} of landings(b)){
      const inner=end+sign*.042;
      const at=(x,v,h=0)=>[...b.pt(x,v*sign).slice(0,2),z+h];
      let low=z-.534;
      for(let x=0;x<=2;x++)for(let i=0;i<=10;i++){
        const p=at(blend(inner,d,x/2),w*(i/5-1));
        low=min(low,floor(p[0],p[1])-.468);
      }
      const left=at(inner,-w,-.047),right=at(inner,w,-.047),a0=at(end,-w),b0=at(end,w);
      const color=mix('#89705a',slate,b.stone?.713:.482),base=p=>[p[0],p[1],low];
      const wall=(a,c)=>m.quad(c,base(c),base(a),a,color,M.rock);
      wall(right,left);
      m.quad(left,right,b0,a0,'#594c3d',M.stone);
      const reach=a=>at(d,a.v,a.drop);
      wall(left,a0);wall(a0,reach(ribs[0]));
      wall(reach(ribs[ribs.length-1]),b0);wall(b0,right);
      for(let i=1;i<ribs.length;i++){
        const a=ribs[i-1],c=ribs[i];
        const A=at(end,a.v),B=at(end,c.v),D=reach(a),E=reach(c);
        if(street){
          const q=street(A,1),r=street(B,1),s=street(E,0),t=street(D,0);
          tri(m,q,r,s,null,M.stone);tri(m,q,s,t,null,M.stone);
        }else m.quad(A,B,E,D,'#9c8b71',M.stone);
      }
    }
  }
  // 碰撞仍取一圈体素，站姿、靴底与双眼回到实际铺石和木板上。仅在三座桥
  // 的可行走面生效，下面游水、乘船、进入店铺、站在栏顶时不向桥面吸附。
  function support(f,move,size=1){
    const q=f?.q;
    if(!q||!move?.origin||f.air||f.swim||f.stair||f.rail||f.voyage||f.lift||f.glide||f.work||
      f.pose||f.hearth||f.bankAim||f.wheel||move.haul||move.seated||move.vault||move.lie)return;
    for(const b of bridges){
      const X=q.u-b.a[0],Y=q.v-b.a[1],d=X*b.ux+Y*b.uy,L=b.len;
      if(d<-.823||d>L+.823)continue;
      const side=Y*b.ux-X*b.uy;
      if(abs(side)>b.width-.11)continue;
      const n=b.stone?32:12,w=b.stone?0:.008,thickness=b.stone?0:.013;
      const surface=(x,y=side)=>{
        if(x<0||x>L)return approach(b,x,y);
        const i=max(0,min(n-1,fl(x*n/L))),l=L*i/n+w,r=L*(i+1)/n-w;
        return blend(b.z(l/L),b.z(r/L),(x-l)/(r-l))+thickness;
      };
      const h=surface(d),diff=q.z-h;
      if(!Number.isFinite(diff)||abs(diff)>=.992)continue;
      const part=slope(min(d,L-d),-.829,-.047)*slope(b.width-abs(side),.11,.376)*slope(abs(diff),.992,.71);
      const a=cos(move.yaw)/C,c=sin(move.yaw)/C,U=b.ux*a+b.uy*c,V=b.uy*a-b.ux*c;
      const prior=move.tread;
      move.origin[2]-=part*diff;
      move.treadDrop=(move.treadDrop||0)*(1-part);
      const H=(u,v)=>surface(d+u*U+v*V,side-u*V+v*U);
      const lean=.611*size;
      PP.GROUND_STEP?.fitSlope?.(move,(H(lean,0)-H(-lean,0))/(2*lean),(H(0,lean)-H(0,-lean))/(2*lean),part);
      move.tread=(u,v)=>{
        const toe=.626*size,heel=.327*size,width=.335*size;
        const z=H(u,v),a=H(u+toe,v),b=H(u-heel,v),l=H(u,v-width),r=H(u,v+width);
        const dx=(a-b)/(toe+heel),dy=(r-l)/(width*2);
        // 靴底跨在石条和第一块木板之间，鞋跟或前掌较高的一侧先承重。
        const sole=max(0,a-z-dx*toe-.022,b-z+dx*heel-.014,l-z+dy*width-.018,r-z-dy*width-.018);
        const height=z-h+sole;
        if(part>=1)return {h:height,dx,dy};
        const saved=prior?.(u,v);
        return {h:blend(saved?.h||0,height,part),dx:part*dx,dy:part*dy};
      };
      return;
    }
  }
  // 听风廊到街角的路面比档案室地面高近七个高度单位。保留房间和沟底，补齐被陡坡削去的路肩。
  // 这里的两排点同时供支承和绘制使用，路心一排复用原来的整数网格。
  let crest;
  function bellBank(){
    if(crest)return crest;
    const section=[
      [8,0,9.001,-.04],[8,-1,9.153,-1],[8,-2,9.28,-2],[8,-3,9.313,-3],
      // 裙摆、袖肘和右手甩到弯外时也要过得去。沿正对截弯处的墙脚让开，
      // 连同墙冠、木柱和脚下几片三角面一起挪，保留内侧路心与下方窗洞。
      [8,-4,9.179,-4],[8,-5,9.134,-4.883],[8,-6,9.372,-5.682],
      [9,-7,9.866,-6.121],[10,-7,10.403,-6.244],[11,-7,11.187,-6.421],[12,-7,12,-7]
    ].map(([x,y,u,v],i)=>{
      const z=floor(x,y),h=i===0?floor(u,v)+.041:i===10?z:z-.052+.023*sin(2*i);
      const k=max(0,min(PI*.5,(i-4.579)*.571)),w=.269+.032*rand(i+47);
      const inside=[u,v,h],outside=[u+w*cos(k),v+w*sin(k),h-.023];
      return {lane:[x,y,z],inside,outside};
    });
    const flats=[];
    for(let i=1;i<section.length;i++){
      const a=section[i-1],b=section[i];
      flats.push([a.lane,b.lane,a.inside]);
      if(i<section.length-1)flats.push([a.inside,b.lane,b.inside]);
    }
    const spine=i=>point(section[i].inside,section[i].outside,.5);
    const posts=[0,3,5,7,10].map(i=>{
      const p=i===0?point(spine(0),spine(1),.133):i===10?point(spine(10),spine(9),.183):spine(i);
      return [i,p,2.138+.091*rand(i+4)];
    });
    return crest={section,flats,posts};
  }
  const railClearance=.915;
  function railDistance(x,y,z=0,height=Infinity,normal){
    let least=Infinity;
    const {posts}=bellBank();
    for(let i=1;i<posts.length;i++){
      const [,a,h]=posts[i-1],[,b,k]=posts[i];
      const u=x-a[0],v=y-a[1],du=b[0]-a[0],dv=b[1]-a[1];
      const s=clip((u*du+v*dv)/(du*du+dv*dv));
      const d=(u-s*du)**2+(v-s*dv)**2;
      if(height!==Infinity){
        const base=blend(a[2],b[2],s),mid=base+blend(h,k,s);
        const timber=z<mid+.143&&z+height>mid-.143;
        if(!timber){
          // 横木上面的斜削柱头比手握处略高，跃到栏上时只挡真正的立柱。
          if(z<a[2]+h+.408&&z+height>a[2]+.291&&u*u+v*v<least){
            least=u*u+v*v;
            if(normal){normal[0]=u;normal[1]=v;}
          }
          if(z<b[2]+k+.408&&z+height>b[2]+.291&&(x-b[0])**2+(y-b[1])**2<least){
            least=(x-b[0])**2+(y-b[1])**2;
            if(normal){normal[0]=x-b[0];normal[1]=y-b[1];}
          }
          continue;
        }
      }
      if(d<least){
        least=d;
        if(normal){normal[0]=u-s*du;normal[1]=v-s*dv;}
      }
    }
    return sqrt(least);
  }
  // 横木本身宽 .148，柱顶不到 .162。体素扩张再叠上半格容差，会让地图误认这里是能站的台面。
  // 将落脚点往下探两层体素，只在这个高度确有横木或柱头时排除自动跳。
  function railCap(u,v,z){
    return u>8&&u<13&&v> -8&&v<1&&z>21.48&&z<23.67&&railDistance(u,v,z-.584,.738)<.491;
  }
  // 躯干半径没有包含向外摆动的袖口和手提包。只在有横木或立柱的这一截街上取外廓，
  // 已靠在栏上的旧站位允许沿外法线走出来，栏下的门窗和栏上留空。
  function railCrowd(u,v,z,height,previous){
    if(u<8||u>13||v< -8||v>1||z>23.3||z+height<19.5)return false;
    const d=railDistance(u,v,z,height);
    return d<railClearance&&(!previous||d<railDistance(previous.u,previous.v,z,height)-1e-8);
  }
  // 沿栏走时，前进与横移分拆后可能都朝向木栏。保留手动输入的切向分量，
  // 依次投影到接触的实物外缘。转角同时挨着相邻两段时也不能贴进另一段。
  function railSlide(q,du,dv,height){
    const {u,v,z}=q;
    let x=u+du,y=v+dv;
    if(!railCrowd(x,y,z,height,q))return null;
    const limit=min(railClearance,railDistance(u,v,z,height)),len=hypot(du,dv);
    if(limit<.001||len<1e-6)return null;
    const normal=[];
    for(let i=0;i<4;i++){
      normal.length=0;
      const d=railDistance(x,y,z,height,normal);
      if(d>=limit)break;
      if(!normal.length||d<.001)return null;
      const push=(limit-d+.00001)/d;
      x+=normal[0]*push;y+=normal[1]*push;
    }
    const a=x-u,b=y-v,span=hypot(a,b);
    // 正对立柱推到底时不自动偏移。斜向滑步一定不能快过原步速。
    if(span<.17*len||a*du+b*dv<.16*span*len)return false;
    const k=min(1,len/span);
    return [u+a*k,v+b*k];
  }
  // 长距离指引按横木和立柱的真实位置给摆臂留宽。只是路线代价与拉直时的参考，
  // 这段较宽的余量不参与碰撞。靠近小窗、移到栏前以及折返时，仍能直接走到原点。
  function streetMargins(map,si,ti,n,gi,gu){
    if(hypot(si%n-ti%n,fl(si/n)-fl(ti/n))<5)return null;
    if(!map.railWay){
      const mark=new Uint8Array(n*n);
      for(let y=max(0,gi(-8.6));y<=min(n-1,gi(1.6));y++)
        for(let x=max(0,gi(7.4));x<=min(n-1,gi(13.6));x++){
          const d=railDistance(gu(x),gu(y));
          if(d<1.092)mark[n*y+x]=d<.936?1:2;
        }
      map.railWay={mark,avoid:3,soft:true};
    }
    return map.railWay;
  }
  function bellWalk(u,v){
    let top=floor(u,v);
    for(const [p,a,b]of bellBank().flats){
      const x=a[0]-p[0],y=a[1]-p[1],X=b[0]-p[0],Y=b[1]-p[1],d=x*Y-y*X;
      const l=(u-p[0])*Y-(v-p[1])*X,r=x*(v-p[1])-y*(u-p[0]);
      if(l>=-1e-8&&r>=-1e-8&&l+r<=d+1e-8)
        return max(top,p[2]+((a[2]-p[2])*l+(b[2]-p[2])*r)/d);
    }
    return top;
  }
  function bellCurb(m,street,winter){
    const {section,flats}=bellBank();
    // 主街内沿用同一顶点颜色和法线，只有外侧修补过的路肩才压暖。
    const shared=new Set(section.map(a=>a.lane));
    for(const q of flats){
      const points=q.map(p=>street(p,shared.has(p)?0:.657));
      streetFace(m,points[0],points[1],points[2],M.stone);
    }
    const old=m.sway;
    // 挡土墙靠街面仅露出矮石坎，外侧深埋在陡坡中。石块在弯道交错，不加等宽暗缝。
    m.sway=-64;
    const knee=(t,i)=>lift(t,.476+.047*cos(i*2.166));
    // 朝议事所的外坡下宽上窄，墙脚铺到屋基，不能在两墙中间留出掉得下、走不出的窄缝。
    const civic=lots.find(h=>h.id==='civic');
    const deep=(t,i)=>{
      const u=civic.cx+((t[1]-civic.cy)*civic.dx-civic.w)/civic.dy-.156;
      return [i<=5?max(t[0],u):t[0],t[1],min(12.95,t[2]-1.627)];
    };
    for(let i=1;i<section.length;i++){
      const a=section[i-1],b=section[i],p=knee(a.inside,i-1),q=knee(b.inside,i);
      const u=knee(a.outside,i-1),v=knee(b.outside,i);
      const stone=mix('#756154','#ab9374',.187+.566*rand(i,52));
      m.quad(a.inside,b.inside,q,p,stone,M.stone);
      // 路肩跨过陡坡，内侧相同位置必须有下承墙。否则低处会出现站不起来的空腔。
      m.quad(a.inside,b.inside,deep(b.inside),deep(a.inside),stone,M.rock);
      m.quad(p,q,v,u,winter?'#d5d8cb':mix(stone,'#cfbd9e',.469),M.stone);
      m.quad(u,v,deep(b.outside,i),deep(a.outside,i-1),stone,M.rock);
    }
    for(const i of [0,section.length-1]){
      const {lane,inside:a,outside:b}=section[i],l=knee(a,i),r=knee(b,i);
      const wall=(p,q,t,u)=>i?m.quad(q,p,u,t,slate,M.rock):m.quad(p,q,t,u,slate,M.rock);
      wall(l,r,deep(b,i),deep(a));
      if(!i)wall(a,deep(a),deep(lane),lane);
    }
    m.sway=old;
    // 卷边保留手握的余量，横木嵌到柱心，下方通透，不挡公所侧面采光。
    let last;
    for(const [i,p,h] of bellBank().posts){
      const t=lift(p,h),r=.081;
      const pts=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>[p[0]+r*x,p[1]+r*y,p[2]+.291]);
      const lid=pts.map((q,k)=>lift(q,h-.034+.052*(k>1?1:0)));
      const timber=mix(cedar,ink,.333+.431*rand(i+21));
      for(let j=0;j<4;j++)m.quad(pts[j],pts[(j+1)%4],lid[(j+1)%4],lid[j],timber,M.plank);
      // 立柱顶顺纹向外削水，端面略浅。常借力的一侧磨圆后露出木本色。
      const cut=lid.map((q,k)=>[q[0]*.741+p[0]*.259,q[1]*.741+p[1]*.259,q[2]+.073+.026*(k===0||k===3?1:0)]);
      for(let j=0;j<4;j++)
        m.quad(lid[j],lid[(j+1)%4],cut[(j+1)%4],cut[j],mix(timber,'#c69468',.45),M.plank);
      m.quad(...cut,winter?'#c7c6bf':'#a4815e',M.plank);
      if(last){
        const dx=t[0]-last[0],dy=t[1]-last[1],k=.074/hypot(dx,dy);
        const rim=(p,j)=>{
          const a=TAU*(j+.5)/6;
          return [p[0]+k*dy*sin(a),p[1]-k*dx*sin(a),p[2]+.164*cos(a)];
        };
        for(let j=0;j<6;j++){
          const c=j===5?(winter?'#b2b4ad':'#ad8258'):j===2?ink:timber;
          m.quad(rim(last,j),rim(last,j+1),rim(t,j+1),rim(t,j),c,M.plank);
        }
      }
      last=t;
    }
  }
  function walkZ(u,v){
    if(u>=8&&u<=12&&v>=-7&&v<=0)return bellWalk(u,v);
    const step=inletStep(u,v);if(step!==undefined)return max(step,floor(u,v));
    const top=berm(u,v);
    if(top!==undefined)return max(floor(u,v),top);
    for(const b of bridges){
      const [a,q]=b.local(u,v);
      if(a>=-.626&&a<=b.len+.626&&abs(q)<=b.width)
        return a<0||a>b.len?approach(b,a,q):b.z(a/b.len);
    }
    return onPier(u,v)?1.25:floor(u,v);
  }
  const ink='#584334',cedar='#76523c',cramp='#536660',rope='#c3a476',canvas='#e2cc9d',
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
  // 用每个顶点原有的路心权重来分配缝隙的土和砂。相邻三角形共用同一数值，不移动或加高路面。
  function streetFace(m,a,b,c,mat){
    tri(m,a,b,c,null,mat);
    if((mat!==M.stone&&mat!==M.grass&&mat!==M.snow)||!m.w||
       Math.max(a.way,b.way,c.way)<.35||Math.min(a.way,b.way,c.way)>.934)return;
    const offset=m.w.length-3;
    for(const [i,t] of [a,b,c].entries())m.w[offset+i]=-973-.5*t.way;
  }
  const clampH=(h,lo,hi)=>max(lo,min(h,hi));
  // 南门到车站是常踩的短径。上坡后沿栈桥转向。实测的脚步轨迹是从 24,43.5 到 33,48.5。
  // 它不参加主街铺平或拓宽，只改变既有三角面上的颜色与路肩生境。
  function tidePath(x,y){
    if(x<22.19||x>34.63||y<41.56||y>50.37)return 99;
    const line=43.5+.6*(x-24)-.267*max(0,x-31.5)+.091*sin(1.613*(x-24));
    const d=(y-line)*(x>31.5?.949:.858);
    return hypot(max(0,24-x,x-33),d);
  }
  function pathTint(c,x,y,winter){
    const d=tidePath(x,y);
    if(d>1.702)return c;
    const band=.483+.132*cos(2.377*x-.733*y)+.164*max(0,sin(1.147*y-.673*x));
    const traffic=slope(d,band+.653,band-.353);
    const tread=mix(winter?'#9b9288':'#897460',winter?'#c7bca8':'#b39776',.471+.177*sin(1.147*x+.91*y)+.147*cos(1.561*x-.313*y));
    return mix(c,tread,traffic*(winter?.72:.926));
  }
  // 两户共用一个晾晒的崖台。依山折向的窄栏把身子挡在岩唇里侧，
  // 横档入柱，靠进院子的一段略低些，晾草和小窗外仍能看出去。
  function terraceRail(m,winter){
    const old=m.sway,arc=[-141.4,-139.19,-137.1,-134.72,-132.34,-130.09,-127.76,-125.39,-122.92,-120.77,-118.412];
    m.sway=-64;
    let previous;
    for(const [i,b]of arc.entries()){
      const a=b*PI/180,c=cos(a),s=sin(a),k=rand(i,126),r=radius(a)-.406;
      const u=24+r*c,v=24+r*s,z=floor(u,v);
      const p=(x,y,h)=>[u+x*c-y*s,v+x*s+y*c,z+h];
      const h=2.56+k*.148,w=.083+.017*k,grain=mix('#6d4938','#795741',k);
      const base=[],cap=[];
      for(const [x,y]of [[1,1],[-1,1],[-1,-1],[1,-1]]){
        base.push(p(x*w,y*w,-.419));cap.push(p(x*w*.846,y*w*.902,h+.219-.047*x));
      }
      for(let j=0;j<4;j++)m.quad(base[j],base[(j+1)%4],cap[(j+1)%4],cap[j],grain,M.plank);
      m.quad(...cap,winter?'#cdd0c8':'#ae8667',M.plank);
      const end=[p(-.062,0,h+.093),p(.061,0,h+.057),p(.062,0,h-.12),p(-.062,0,h-.121)];
      if(previous)for(let j=0;j<4;j++){
        const k=(j+1)%4;
        m.quad(previous[j],previous[k],end[k],end[j],j===0?(winter?'#ccccbd':'#9f805b'):j===2?ink:grain,M.plank);
      }
      previous=end;
    }
    m.sway=old;
  }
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
      // 凹地与林下偏凉，墙脚和路肩是被踩薄的枯草与表土。高差大的坡面先取岩色。
      const bowl=(vertex(x+1,y)+vertex(x-1,y)+vertex(x,y+1)+vertex(x,y-1))*.25-z;
      const wet=slope(bowl,-.254,.803)*.71+.29*slope(z,6.117,1.662);
      const field=mix(autumn?'#887650':'#697741',autumn?'#ad9062':'#a5a865',w);
      const verge=slope(r.d+grain,r.w+2.181,r.w-.236);
      const turf=mix(mix(field,autumn?'#826e52':'#405f49',wet*.711),'#a08969',verge*.675);
      const meadow=mix(turf,'#d6dad5',winter?slope(n[2],.656,.989)*.953:0);
      const route=mix(r.k===7||r.k===8?'#96806a':'#9d8a73','#c4ad89',w);
      const cliff=mix('#685d5c','#ab967d',clip(.131+w*.612+grain));
      const beach=mix('#c7ad89','#6d8782',depth);
      let c=mix(cliff,meadow,slope(n[2],.671,.919));
      c=mix(c,beach,slope(z,1.367,.15));
      c=mix(c,route,way*slope(z,.158,.846));
      c=mix(c,'#454449',clip(.397*(1-n[2])+.157*(.51-w)));
      if(z>1.6&&n[2]>.761){
        // 林下凹陷承枯叶。直接染入路旁土层，不给每棵树套一块正多边形的绿石。
        if(way<.826&&PP.METRO3D?.residentTrees){
          for(const tree of PP.METRO3D.residentTrees){
            const dx=x-tree[0],dy=y-tree[1],rr=tree[2]+.531;
            if(abs(dx)>rr||abs(dy)>rr)continue;
            const shade=clip(1-(dx*dx+dy*dy)/(rr*rr))**2;
            c=mix(c,winter?'#aa9d88':autumn?'#81644a':'#69543f',shade*(1-way)*.841);
          }
        }
        c=pathTint(c,x,y,winter);
      }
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
    // 山巷后背一片雪坡常有两三种坡度。让碎石按插值后的坡度显露，
    // 取消单个三角形独占雪或岩壁的界线。只标高处地皮，堤栏、屋面和水下保持原值。
    function groundFace(a,b,c,mat){
      const old=m.sway;
      if(mat===M.snow)m.sway=-977;
      streetFace(m,a,b,c,mat);
      m.sway=old;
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
      // 网格分成两个直角面，坡度都按两条直角边取。共边的对角线不应重复计入。
      const diagonal=a.p[0]!==b.p[0]&&a.p[1]!==b.p[1];
      const pitch=hypot(a.p[2]-(diagonal?c.p[2]:b.p[2]),b.p[2]-c.p[2]);
      const wall=a.n[2]+b.n[2]+c.n[2]<2.167||pitch>2.731;
      const mat=deep?M.soil:way?M.stone:winter?M.snow:wall?M.rock:M.grass;
      const x=(a.p[0]+b.p[0]+c.p[0])/3,y=(a.p[1]+b.p[1]+c.p[1])/3;
      // 水渠两旁的草土盖到石铺边，分界交于同一条网格边上的同一插值点。
      // 只切换颜色与材质，任意位置的高度与行走时读取的三角坡面严格重合。
      // 过陶屋前的老街拐弯抬升，草土与铺石也沿真实路缘收口，避免一整片斜角草色截断砖缝。
      // 进城一分为二的老树脚下，转坡处只剩半段青石埋在雪地。
      const footway=x>18&&x<22&&y>37&&y<40;
      const bank=(x>3&&x<9&&y>-9&&y<7&&(x<8||y<-7)||footway)&&pitch<2.241;
      if(!deep&&(!wall||bank)&&a.valid&&b.valid&&c.valid&&(bank||x>-11.5&&x<14.765&&abs(y-creekY(x))<5.841)&&
        min(a.way,b.way,c.way)<.642&&max(a.way,b.way,c.way)>=.642){
        const stone=[],earth=[];
        for(let j=0;j<3;j++){
          const t=path[j],q=path[(j+1)%3],road=t.way>=.642;
          (road?stone:earth).push(t);
          if(road===(q.way>=.642))continue;
          const x=road?t:q,y=road?q:t,f=(.642-x.way)/(y.way-x.way);
          const rim={p:point(x.p,y.p,f),c:point(x.c,y.c,f),n:unit(...point(x.n,y.n,f)),way:.642};
          stone.push(rim);earth.push(rim);
        }
        for(const q of [stone,earth])for(let j=1;j<q.length-1;j++)
          groundFace(q[0],q[j],q[j+1],q===stone?M.stone:winter?M.snow:M.grass);
        return;
      }
      if(!deep&&a.valid&&b.valid&&c.valid&&!wall&&tidePath(x,y)<1.676){
        // 分割只在单面内部。与山坡保持共边，重心仍是同一块实走地面。
        const avg=k=>a[k].map((p,i)=>(p+b[k][i]+c[k][i])/3);
        const mid={p:avg('p'),n:unit(...avg('n')),c:pathTint(avg('c'),x,y,winter),way:(a.way+b.way+c.way)/3};
        for(const [p,q]of [[a,b],[b,c],[c,a]])groundFace(p,q,mid,mat);
      }else for(let i=1;i<path.length-1;i++)groundFace(path[0],path[i],path[i+1],mat);
      if(deep)surface(path);
    }
    // 十户岩基内的地皮本就完全等高。把真正藏在砌台里的整格按行并面，
    // 仍有连续的底土，保留原来的高度与可走面。紧邻门槛、墙角和岸唇的面不合并。
    const covered=new Map(),index=(x,y)=>x+100*y;
    if(PP.QUARTER?.build)for(const s of houses){
      const r=hypot(s.w,s.d),end=fl(s.cx+r);
      const buried=(x,y)=>{
        const a=x-s.cx,b=y-s.cy;
        return abs(a*s.dy-b*s.dx)<s.w-.198&&abs(a*s.dx+b*s.dy)<s.d-.198&&
          abs(vertex(x,y)-s.z)<1e-6&&inside(x,y,.43);
      };
      for(let y=fl(s.cy-r);y<s.cy+r;y++){
        let start;
        for(let x=fl(s.cx-r);x<=end+1;x++){
          if(buried(x,y)&&buried(x,y+1)){start??=x;continue;}
          if(start!=null&&x>start+2){
            covered.set(index(start,y),x-1);
            for(let j=start+1;j<x-1;j++)covered.set(index(j,y),null);
          }
          start=undefined;
        }
      }
    }
    for(let x=-21;x<=66;x++)for(let y=-20;y<=57;y++){
      const end=covered.get(index(x,y));
      if(end===null)continue;
      const X=end??x+1;
      const a=sample(x,y),b=sample(X,y),c=sample(X,y+1),d=sample(x,y+1);
      face(a,b,c);face(a,c,d);
    }
    bay.seal();
    PP.ISLE_ROOTS.build(m,'metro',rimEdges,{snow:winter,season:o.season,wl:water,bay:true});
    // 主街的铺砖在桥座上继续。取真实的三角插值色与岸面法线，靠第一块踏板
    // 的遮阴处略暖，坡脚与原来行走的土地同色，避免一大片不同色的斜三角。
    return (p,w)=>{
      const x=fl(p[0]),y=fl(p[1]),u=p[0]-x,v=p[1]-y;
      const A=sample(x,y),B=sample(x+1,y+1),C=u>v?sample(x+1,y):sample(x,y+1);
      const lerp=k=>A[k].map((a,j)=>(1-max(u,v))*a+min(u,v)*B[k][j]+abs(u-v)*C[k][j]);
      const n=lerp('n'),t=w*.674;
      const way=(1-max(u,v))*A.way+min(u,v)*B.way+abs(u-v)*C.way;
      return {p,n:unit(n[0]*(1-t),n[1]*(1-t),blend(n[2],1,t)),c:mix(lerp('c'),'#94785b',w*.276),way:blend(way,1,w)};
    };
  }
  // 随弧线与坡度变化的路牙。路心保留磨得浅亮的本色，边线断续，草能长进缝里。
  function edges(m,snowStreet=null,street=snowStreet){
    // 石肩跟在铺装外侧，在转角、岔路、门槛和靠岸木板处留出一整块收口。
    const laid=[],working=Object.values(PP.CRAFTYARDS?.cityWork||{});
    for(const [k,g] of segments.entries()){
      // 两座水磨桥之间的窄岸已有齐缝的渠唇，不另铺一排从草里翘起的方石。
      if(g.k===19)continue;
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
        // 陶屋前最后一弯经常横向卸货，路石齐铺到檐下，不留一列抬头牙石。
        if(g.k===12&&s<0&&g.b<1)continue;
        // 桥与上街共用的树池旁两股人流横穿，石边收在台阶外，不露三块半截高台。
        if(g.k===0&&u>19.36&&u<20.93&&v>37.8&&v<39.41)continue;
        if(z<1||rnd<.065||junction(u,v)||onPier(u,v,.318)||homes.some(l=>lotGap(l,u,v)<.381)||bridges.some(b=>{
          const [a,c]=b.local(u,v),outside=max(-a,a-b.len,0);
          // 露在桥头中线的孤立牙石像从地上翻出的薄片。让卸货转身、搁担的外沿
          // 整片让出，留下连续路面的砖缝，真正的护肩从弯路的侧边开始。
          return outside<3.152&&abs(c)<b.width+(outside<1.674?1.617:1.281);
        }))continue;
        const w=.175+.034*rnd,radius=hypot(w,.461*L/n),a=t-L/n*.455,b=t+L/n*.461;
        // 长时间站着取水或搬木材的地方，路缘收回去留出一块平整石台。
        const clearance=min(...working.map(([x,y])=>hypot(x-u,y-v)-radius));
        if(clearance<.626||PP.CRAFTYARDS?.quays?.some(q=>hypot(q.u-u,q.v-v)<radius+.834))continue;
        // 在工位外沿经常横穿的两步内，路肩随脚下坡度压平，护住提水或搬运时让路的脚尖。
        const crossing=onErrand(u,v,radius+.637),worn=crossing||clearance<2.247;
        const lip=crossing?.009:.016;
        const chip=rand(i+s*29,k+4);
        const top=[edge(a+.029+.084*chip,s*r-s*w*(.78+.152*rnd),.012),
          edge(a+.073*(1-chip),s*r+s*w*(.77+.196*chip),.029),
          edge(b-.046-.125*rnd,s*r+s*w*(.66+.237*(1-chip)),.039),
          edge(b-.061*chip,s*r-s*w*(.83+.17*chip),.013)];
        if(worn)for(const p of top)p[2]=floor(p[0],p[1])+lip;
        if(max(...top.map(q=>q[2]))-min(...top.map(q=>q[2]))>1.012||laid.some(q=>q.g!==g&&(u-q.u)**2+(v-q.v)**2<(radius+q.radius)**2))continue;
        // 地形沿整数网格和对角线分三角。每条长短边在这些折点验高差，剔除跨沟或埋进坡里的石条。
        let raise=0,exposed=worn?lip:.039;
        const uneven=(a,b)=>{
          for(let j=0;j<3;j++){
            const x=j<2?a[j]:a[0]-a[1],y=j<2?b[j]:b[0]-b[1];
            for(let e=fl(min(x,y))+1;e<max(x,y);e++){
              const f=(e-x)/(y-x),z=blend(a[2],b[2],f)-floor(blend(a[0],b[0],f),blend(a[1],b[1],f));
              raise=max(raise,.005-z);exposed=max(exposed,z);
              if(raise>.026||exposed+raise>(crossing?.017:worn?.069:.15))return true;
            }
          }
        };
        if(top.some((p,j)=>uneven(p,top[(j+1)%4]))||uneven(top[s>0?3:0],top[s>0?1:2]))continue;
        for(const p of top)p[2]+=raise;
        laid.push({u,v,g,radius,top,dx,dy,s,crossing});
        if(s>0)top.reverse();
        const slab=mix('#746954','#947e67',rnd);
        // 露出的一面和主街同料，沿街磨浅，压在泥中的短端仍显深。
        const hue=!snowStreet&&street?mix(slab,street([u,v],0).c,.482+chip*.218):slab;
        if(snowStreet&&!worn){
          // 雪先积在路边凸起的外唇，内侧由过路人带走。取脚下真实坡面色，石缝和磨亮的路心仍留原色。
          const cap=top.map((p,j)=>{
            const {c,n}=snowStreet(p,0);
            const outer=j===1||j===2;
            // 路缘压在泥边时，脚下的色样混有大量路土。朝外取半步的积雪，
            // 只在外沿确实有雪时叠上去。靠沟、崖和阴湿地的石缝不强刷白色。
            const verge=snowStreet([p[0]-dy*s*.559,p[1]+dx*s*.559],0);
            const drift=slope(verge.n[2],.676,.942)*slope(verge.c[2]-verge.c[0],-.141,-.043);
            const bank=slope(n[2],.643,.967)*max(slope(c[2]-c[0],-.203,-.025),drift*.898);
            const depth=(outer?.902:.483)+.083*sin(6*p[0]+2.41*p[1]+chip);
            return mix(hue,mix(c,verge.c,(outer?.894:.576)*drift),depth*bank);
          });
          const start=m.c.length;
          m.quad(...top,hue,M.plaster);
          let at=start;
          for(const i of [0,1,2,0,2,3])for(const component of cap[i])m.c[at++]=component;
        }else m.quad(...top,hue,M.plaster);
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
      if(k<.673||b.crossing)continue;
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
        for(let j=0;j<3;j++){
          const t=(.422+.173*seed)*cos(2.392*j+u),a=.231+.086*rand(j,v);
          const l=rand(j+1,u),w=.038+.033*rand(j+3,v);
          const b=t*.827+.173*sin(j+u),H=h*(.394+.67*l);
          // 从石缝抽出的窄草叶顶有回卷，在行走视角下也看得出叶端的宽度。
          const L=p(b-w*.297,a+.041,H),R=p(b+w*.363,a+.086,H*.891);
          m.quad(p(t-w,a,-.029),p(t+w,a,-.025),R,L,mix(base,tip,l),M.leaf);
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
  function span(m,b,street){
    const {pt:p,width:w,len:L}=b,n=b.stone?32:12;
    footings(m,b,street);
    const piece=(x0,x1,y0,y1,z0,z1,c,mat=M.plank,join=0)=>{
      const A=p(x0,y0,z1),B=p(x0,y1,z1),D=p(x1,y0,z1),E=p(x1,y1,z1);
      const a=lift(A,z0-z1),d=lift(D,z0-z1),e=lift(E,z0-z1),g=lift(B,z0-z1);
      m.quad(A,D,E,B,c,mat);
      if(!join)m.quad(a,g,e,d,slate,mat);
      m.quad(A,a,d,D,c,mat);m.quad(B,E,e,g,c,mat);
      if(!(join&1))m.quad(A,B,g,a,c,mat);
      if(!(join&2))m.quad(D,d,e,E,c,mat);
    };
    for(let i=0;i<n;i++){
      const l=L*i/n,r=L*(i+1)/n;
      if(b.stone){
        m.quad(p(l,-w),p(r,-w),p(r,w),p(l,w),mix('#b8a085','#a18978',rand(i)),M.stone);
        for(const s of [-1,1]){
          const y=s*(w-.106);
          const inset=.136;
          m.quad(p(l,s*w),p(l,s*w,-.843),p(r,s*w,-.843),p(r,s*w),'#796353',M.rock);
          // 压石出水口只留在桥头，栏身下去掉被实心条石压住的反面。
          if(i<2||i>=n-2)m.quad(p(l,y-inset,.055),p(l,y+inset,.055),p(r,y+inset,.055),p(r,y-inset,.055),'#aa9278',M.rock);
          if(i%2===0&&i>=2&&i<n-2){
            const end=L*(i+2)/n;
            piece(l,end,y-.163-min(0,s)*.061,y+.163-max(0,s)*.061,-.085,1.575,mix('#786558','#8e7768',rand(i,s)),M.stone,(i===2?0:1)|(i===n-4?0:2));
            piece(l+.015,end-.019,y-.221,y+.221,1.536,1.824,mix('#b49b80','#aa896d',rand(i)),M.rock);
          }
        }
      }else{
        const first=m.w.length;
        piece(l+.008,r-.008,-w,w,-.29,.013,mix('#784b34','#be8959',rand(i)),M.plank);
        // 木纹沿每块实板自己的长边走。两种桥都按实际桥向投影，不将斜板拼成纵纹。
        const board=(abs(b.ux)>abs(b.uy)?32:0)+(b===bridges[1]?1:15)+i;
        for(let j=first;j<first+6;j++){
          const d=(m.p[j*3]-b.a[0])*b.ux+(m.p[j*3+1]-b.a[1])*b.uy;
          m.w[j]=-64-2*board-.2-clip((d-l-.008)/(r-l-.016));
        }
        // 木板的舌榫搭过板缝。压低一点，不会从桥面看穿到溪底或让鞋尖落进透空处。
        m.quad(p(l,-w,-.047),p(r,-w,-.047),p(r,w,-.047),p(l,w,-.047),ink,M.plank);
      }
    }
    if(!b.stone){
      for(const s of [-1,1]){
        const y=s*(w-.108);
        for(let j=0;j<=4;j++){
          const x=L*j/4,A=p(x,y,-.5),B=p(x,y,2.44+(j%2?0:.32));
          // 两端有一边落在溪沟斜坡的深处。找到真实岸石再埋脚，中间的短柱咬进承梁。
          if(j===0||j===4)A[2]=min(A[2],floor(A[0],A[1])-.172);
          m.stem(A,B,.081,.068,cedar,M.bark,7);
          // 劈去节疤后向外排水的木柱帽。沿原柱七边截面逐点闭合，不能看到整根暗管。
          const top=lift(B,.084),rim=i=>[B[0]-.068*sin(i*6.2832/7),B[1]+.068*cos(i*6.2832/7),B[2]];
          top[0]+=.014;
          for(let i=0;i<7;i++)m.tri(top,rim(i),rim((i+1)%7),i===1||i===4?'#a57c55':'#c09365',M.flat);
          // 两端的卡绳从柱内绕上绷索，再收回柱身。收口阴面细一分。
          for(const h of [1.2,2.146]){
            m.stem(p(x,y,h-.104),p(x,y,h),.059,.094,'#92623d',M.cloth,6);
            m.stem(p(x,y,h),p(x,y,h+.131),.094,.058,'#a77d52',M.cloth,6);
          }
          if(j===4)continue;
          chain(m,[p(x,y,-.352),p(x+L/4,y,-.352)],.121,ink,M.plank,5);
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
        const A=p(x,y,2.327),B=p(x,y,3.18);
        m.stem(A,B,.203,.054,slate,M.rock,7);
        // 镇水桥只在石缝收一个避雨的小帽。颈部压进石锥，斜顶把水引到侧面。
        m.cyl(B[0],B[1],B[2]-.117,B[2]+.036,.119,.124,cramp,M.metal,7,false);
        m.cyl(B[0],B[1],B[2]+.036,B[2]+.169,.124,.034,'#71817a',M.metal,7);
      }
    }
    // 桥外的藤条顺受力和重力垂落，近人行面的叶片不能伸到脸上。
    for(let j=0;j<16;j++){
      const s=j%2?1:-1,length=1.528+rand(j,8)*2.668;
      const base=(.092+.813*rand(j))*16,offset=.192+.617*(base-fl(base)),x=(fl(base)+offset)*L/16;
      // 第一段从压顶石的内部接入轻潮的湿缝，再绕过出挑的边沿。
      // 余下的叶柄插在实际折线节点之间，绝不按另一条连续曲线凭空估算。
      const stem=seq(5,t=>p(x+.128*(sin(5*t+j)-sin(j)),s*(w+.152+.123*sin(t*PI)),1.653-length*t));
      stem[0]=p(x,s*(w+.041),1.683);
      chain(m,stem,.014,fern,M.moss,4);
      for(let i=1;i<9;i++){
        const t=i*5/9,k=fl(t),q=stem[k].map((v,n)=>blend(v,stem[k+1][n],t-k));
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
      // 苔衣沿石肩慢慢向背水面铺开。把每圈边缘收回同一片石面，颜色
      // 朝向砾岩退去；湿斑内保留浅色孢子毡，不让山石顶沿出现排三角。
      const seam=(u,v,h=.009)=>lift(point(point(a[3],b[3],u),tip.p,v),h);
      const color=winter?'#829286':mix('#546450','#85864e',R(i+43));
      const A=a[3],B=b[3],mossNormal=unit(.339*(A[0]+B[0]-2*x),.339*(A[1]+B[1]-2*y),r*1.21);
      const side=mix(color,top,.554);
      // 背水面一二处苔晕，靠水缝才会成群。合成宽斑后减少重复平行斑点。
      const patches=1+fl(2.414*R(i+162));
      for(let k=0;k<patches;k++){
        const u=(.51+k+(R(37+k+i)-.5)*.21)/patches,v=.117+.164*R(46+i+k);
        const w=(.326+.158*R(k+17))/patches,h=.71*v;
        const mid=seam(u,v,.021),center=mix(color,winter?'#aed3ba':'#b5ac66',.258*R(77+k));
        const rim=j=>{
          const t=TAU*(j%7)/7,shrink=.776+.207*R((j%7)+i+k+87);
          return seam(u+w*cos(t)*shrink,v+h*sin(t)*shrink,.006);
        };
        for(let j=0;j<7;j++)m.triN(mid,rim(j),rim(j+1),mossNormal,mossNormal,mossNormal,center,side,side,M.moss);
      }
      if(i%3===1){
        const p=seam(.363,.09),l=R(67+i)*.092+.096;
        for(let t=0;t<4;t++){
          const a=.596*i+2.391*t,b=l*(.708+R(18+t));
          const leaf=(x,y,z)=>[p[0]+x*cos(a)-y*sin(a),p[1]+x*sin(a)+y*cos(a),p[2]+z];
          const q=leaf(b*.963,0,C*b*(winter?.314:.614));
          canalLeaf(m,p,q,a+PI*.5,b*.257,winter?'#819889':t%2?color:fern,.049);
        }
      }
    }
  }
  // 水渠与白沫共享同一张格网。各顶点只从上下游取一次坡度和深浅，
  // 相邻面分割处不会多一块浅蓝。短边斜交时也按实三角面定位水丝。
  const raceStart=-9.49,raceLength=25.213,raceRows=94,raceCols=5;
  let raceGrid;
  function raceSurface(){
    if(raceGrid)return raceGrid;
    const grid=seq(raceRows,(t,i)=>{
      const a=raceStart+raceLength*t;
      const jump=slope(creekZ(a-.11)-creekZ(a+.11),.094,.488);
      // 陡坎开始变平的地方，曲面河床被整格三角地面抬平，曾横截水心。按
      // 已烘的实际床面计算局部壅水高度，过坎后回落。岸边仍须自然交进土坡。
      const bed=x=>creekZ(x)-floor(x,creekY(x));
      const gap=min(bed(a),bed(a-.131)+.056,bed(a+.131)+.056);
      const head=slope(a,-9.11,-8.33)*slope(a,14.13,12.34)*clip((.184-gap)/.244)*.208;
      return seq(raceCols,(v,j)=>{
        const u=2*v-1;
        const rise=.024*sin(a*3.8-1.497*u)+.019*cos(u*8+a*1.217)+jump*.041*sin(7.383*a+u);
        const p=stream(a,u,rise+head);
        // 最后的回水伸入湾底。横向先后沉入潮面，岸边与末端都收进
        // 真实地层下，消掉透过海水仍看得见的一条平直深蓝色带。
        if(a>14.3){
          const corner=slope(a,14.33,14.951)*slope(u,-.473,-1);
          const fan=.041*cos(5.7*u+.741)+.037*sin(u*12);
          const end=slope(a,14.598+fan,15.141+.97*fan);
          const tail=floor(p[0],p[1])-.327;
          p[2]-=.489*corner;
          p[2]=blend(p[2],min(tail,p[2]-.134),end);
        }
        const curl=sin(4.57*a+1.924*u+.781*sin(a*5.433+3.911*u));
        const side=abs(u),shelter=.27+.19*sin(a*1.382+u*1.74)+.149*curl;
        const shadow=.661*side**3+.147*max(0,cos(a*.931-2.16*u));
        const base=mix('#276262','#539084',shelter);
        // 浅处露出砂砾暖色。用这张已烘的实际三角床面区分窄潭和冲刷带，
        // 图面远看和走近水边共用一套深浅关系，不给材质另占顶点槽。
        const depth=p[2]-floor(p[0],p[1]);
        const shallow=slope(depth,.852,.077)*slope(a,15.24,13.32);
        const c=mix(mix(mix(base,'#345951',shadow),solarMint,clip(jump*(.297+.274*curl))),
          '#688578',shallow*(.329+.277*side));
        return {p,c,n:null};
      });
    });
    for(let i=0;i<=raceRows;i++)for(let j=0;j<=raceCols;j++){
      const p=grid[max(0,i-1)][j].p,q=grid[min(i+1,raceRows)][j].p;
      const u=grid[i][max(0,j-1)].p,v=grid[i][min(j+1,raceCols)].p;
      const bank=(v[2]-u[2])/(v[1]-u[1]),along=(q[2]-p[2]-bank*(q[1]-p[1]))/(q[0]-p[0]);
      grid[i][j].n=unit(-along/C,-bank/C,1);
    }
    return raceGrid=grid;
  }
  const solarMint='#98b9a0';
  function racePoint(x,v,rise=.014){
    const u=clip((x-raceStart)/raceLength)*raceRows,w=clip((v+1)*.5)*raceCols;
    const a=min(raceRows-1,fl(u)),b=min(raceCols-1,fl(w)),h=u-a,k=w-b;
    const row=raceGrid[a],next=raceGrid[a+1];
    const A=row[b].p,D=next[b+1].p,R=h>=k?next[b].p:row[b+1].p;
    const z=i=>(1-max(h,k))*A[i]+min(h,k)*D[i]+abs(h-k)*R[i];
    return [z(0),z(1),z(2)+rise];
  }
  // 朝水的碎叶是一整片有叶柄的折弧，根从岸石和土缝伸出来，背面与正面用同一条叶脉。
  function canalLeaf(m,root,tip,az,width,tone,wind=.05){
    const mid=point(root,tip,.592),bend=.033+width*.566,c=cos(az),s=sin(az);
    mid[2]+=bend;
    const q=(x,w,h)=>[x[0]+c*w,x[1]+s*w,x[2]+h];
    const sides=[q(mid,-width,-bend*.416),q(mid,width,-bend*.581)];
    const head=q(tip,0,.003),A=[0,0,0],B=[0,1,wind],D=[0,.592,wind*.669];
    for(let i=0;i<2;i++){
      const k=i?-1:1,r=sides[i],u=[-k,.592,wind*.668],color=mix(tone,i?'#47613b':'#bbbd65',.196);
      m.tri(root,r,mid,color,M.leaf).crownUV(11,A,u,D);
      m.tri(mid,r,head,mix(color,'#b8bf6f',.127),M.leaf).crownUV(11,D,u,B);
    }
  }
  const capRock=(x,s,r)=>{
    const p=stream(x,s*(1+.33*r),.292+.035*r);
    // 旧渠唇跨过垒坡的交界处，坡面的三角网曾从石台上刺出。略抬背水侧
    // 的压顶，露出完整跨缝。在入海口仍由岸坡自然掩住后半个渠身。
    if(r>0&&x<6.18)p[2]+=max(0,min(.234,floor(...p)-p[2]+.047));
    return p;
  };
  function millrace(m){
    const N=raceRows,grid=raceSurface();
    // 石砌上游收窄，水轮下面保持缓流，过木桥分成两道白沫流入海湾。
    for(let j=0;j<N;j++){
      const a=raceStart+raceLength*j/N,b=raceStart+raceLength*(j+1)/N;
      for(let q=0;q<raceCols;q++){
        const A=grid[j][q],B=grid[j+1][q],D=grid[j][q+1],E=grid[j+1][q+1];
        tri(m,A,B,E,null,M.water);tri(m,A,E,D,null,M.water);
      }
      for(const s of [-1,1]){
        const A=capRock(a,s,0),B=capRock(b,s,0);
        const aa=capRock(a,s,1),bb=capRock(b,s,1);
        if(a<13.35){
          // 两侧迎水面互望。倒序时保留原对角线，使湿痕、裂缝仍贴原面。
          const wall=(p,q,r,t,color,clockwise)=>clockwise?m.quad(p,t,r,q,color,M.rock):m.quad(p,q,r,t,color,M.rock);
          const side=q=>[q[0],q[1],min(q[2]-.434,floor(q[0],q[1])-.306)];
          const inside=q=>[q[0],q[1],min(q[2]-2,floor(q[0],q[1])-.296)];
          wall(A,B,inside(B),inside(A),'#6d6754',s>0);
          wall(A,B,bb,aa,mix('#8f806a','#b5a07d',rand(j,s)),s<0);
          wall(aa,bb,side(bb),side(aa),'#827665',s<0);
        }
        if((a< -2.2||a>7.15)&&j%2===1){
          const [u,v]=stream(a,s*1.43);
          const r=rand(j,s);
          m.blob(u,v,floor(u,v)-.081,.175+r*.28,.173+.452*r,j%3?'#767869':'#9a846f',M.rock,j*42,3,6);
          if(r<.46&&a<13.31){
            const t=s*.711+j,base=[u,v,floor(u,v)-.024];
            for(const side of [-1,1]){
              const d=t+.594*side,k=.14+.091*rand(j,d),w=.064+.035*rand(d,j+2);
              const end=[u+k*cos(d),v+k*sin(d),base[2]+.294+.186*rand(s*j,d)];
              canalLeaf(m,base,end,d+PI*.5,w,side<0?fern:'#687c43');
            }
          }
        }
      }
    }
    for(let j=0;j<11;j++)springRock(m,j,false,false);
    // 咸淡水交汇的两侧留几块被磨平的河石。下沿随湾底收口，上游压入
    // 石坎，下面的小卵石半露潮面。中间仍留出连续水舌，能看见浅沙底。
    const bars=[
      [14.62,24.88,.371,.287,.426],[14.935,25.132,.247,.182,.384],
      [15.303,25.123,.153,.125,.173],[14.941,24.742,.163,.249,.437],
      [15.19,24.646,.248,.174,.294],[15.312,24.887,.124,.095,.218],
      [14.553,26.682,.317,.183,.348],[14.805,26.411,.223,.316,.497],
      [15.018,26.595,.184,.182,.247],[15.171,26.257,.267,.178,.346],
      [15.462,26.12,.183,.176,.294],[15.331,26.528,.118,.179,.186]
    ];
    for(const [i,[x,y,r,w,h]] of bars.entries()){
      const n=i%3===2?6:8,z=floor(x,y),a=rand(i,2)*2.741;
      const c=mix('#5d655b','#a09279',rand(i,1)),t=mix(c,'#acb075',.169+.287*rand(i,47));
      const cap={p:[x-.097*r,y+.055*w,z+h],n:unit(.134,.082,1),c:t};
      const shoulder=[],foot=[];
      for(let j=0;j<n;j++){
        const b=a+j*TAU/n+.17*rand(i,j+31),u=cos(b),v=sin(b);
        const d=.861+.215*rand(i+7,j),U=x+r*d*u,V=y+w*d*v;
        const depth=floor(U,V)-.164;
        foot.push({p:[U,V,min(z-.031,depth)],n:unit(u,v,.076),c:mix(c,'#413f37',.451)});
        const q=.527+.347*rand(j,i+2),moss=.211+.148*u;
        shoulder.push({p:[x+.757*r*u,y+.799*w*v,z+h*q],
          n:unit(.619*u,.733*v,.746),c:mix(c,t,moss)});
      }
      for(let j=0;j<n;j++){
        const k=(j+1)%n;
        tri(m,foot[j],foot[k],shoulder[k],null,M.rock);
        tri(m,foot[j],shoulder[k],shoulder[j],null,M.rock);
        tri(m,shoulder[j],shoulder[k],cap,null,M.rock);
      }
    }
  }
  // 泉眼旁的石渠有清水冲出的湿边。裂缝跟同一段压顶石对齐，两岸的草从实际泥面抽出。
  function headwater(m,winter){
    const sw=m.sway;
    for(let j=0;j<11;j++)springRock(m,j,true,winter);
    for(let j=3;j<=11;j++){
      const a=-9.49+25.213*j/94,b=-9.49+25.213*(j+1)/94;
      for(const s of [-1,1]){
        const A=capRock(a,s,0),B=capRock(b,s,0),D=capRock(a,s,1),E=capRock(b,s,1);
        const bank=(t,r,h=0)=>{
          const q=t>=r?B:D;
          return A.map((v,i)=>v*(1-max(t,r))+E[i]*min(t,r)+q[i]*abs(t-r)+(i===2?h:0));
        };
        const wet=mix('#5c6046','#778362',rand(j,4+s));
        const inner=(t,d,h)=>point(stream(a,s*(1-d),h),stream(b,s*(1-d),h),t);
        const grout='#625840';
        m.quad(bank(.014,0,.009),bank(.049,0,.009),bank(.095,1,.009),bank(.018,1,.009),grout,M.rock);
        m.quad(inner(0,.007,.208),inner(1,.007,.214),inner(1,.007,-.117),inner(0,.007,-.123),wet,M.rock);
        // 水边的灰苔沿石缝逐簇变小，不给每块石头叠同一块尖角明斑。
        if(![4,6,7,10].includes(j))continue;
        const face=unit(-(B[2]-A[2])/(C*(b-a)),0,1);
        const sand=mix('#8f806a','#b5a07d',rand(j,s));
        const tufts=2+fl(2.991*rand(j,2*s));
        for(let i=0;i<tufts;i++){
          const f=rand(i+j,s*9),k=rand(s*3+i,j+2);
          const t=.158+.678*i/(tufts-1),r=.371+.429*k;
          const mid=bank(t,r,.017),tone=mix(wet,sand,i===4?.59:.172);
          const spread=.068+.067*f,shift=.125+.043*k;
          const c=mix(tone,sand,.589);
          const edge=l=>{
            l%=6;const angle=l*TAU/6;
            return bank(t+spread*cos(angle)*(.774+.284*sin(l*4+j)),r+shift*sin(angle)*(.876+.132*cos(l+j)),.008);
          };
          for(let l=0;l<6;l++){
            const a=edge(l),b=edge(l+1);
            m.triN(mid,s>0?a:b,s>0?b:a,face,face,face,tone,c,c,M.moss);
          }
        }
        const [x,y]=stream(a,s*(1.44+.078*rand(j,3+s))),z=floor(x,y)-.075;
        const size=(winter?.49:1)*(.367+.541*rand(j,s*21));
        m.sway=.05;
        // 大小茎簇错开。密茎下的一片由小叶承接，给垒石和水面留空。
        const stems=2+Number(rand(j,s*13)>.612);
        for(let r=0;r<stems;r++){
          const A=r*2.398+.253*j,h=size*(.716+.29*rand(j+r,11)),L=.169+.267*rand(j,r+3);
          const p=t=>[x+L*t*cos(A),y+L*t*sin(A),z+h*(t+.347*sin(PI*t))];
          const tone=winter?'#87978a':r%2?'#6c8a53':'#547344';
          const axis=[p(0),p(.5),p(1)];
          chain(m,axis,.007,tone,M.leaf,3);
          for(let k=0;k<2;k++)for(const side of [-1,1]){
            if(k&&side===(j+r&1?-1:1))continue;
            const t=.598-.199*k+.069*side;
            const D=.166-.053*k,b=A+.794*side,i=t<.5?0:1;
            const root=point(axis[i],axis[i+1],t*2-i);
            const head=[root[0]+D*cos(b),root[1]+D*sin(b),root[2]+.114];
            canalLeaf(m,root,head,b+PI*.5,D*.316,mix(tone,'#b2b768',.093+.214*k),.074);
          }
        }
        m.sway=sw;
      }
    }
  }
  function runningWater(m,t){
    if(!raceGrid)raceSurface();
    // 下游的小泡随水脉向前舒展。每道压低的尾迹和抬起的亮尖都从渠面取高，
    // 经过坡折处不会像一整块亮斑在空中飘，落差小的平水段稀一些。
    const ribbon=(x,y,length,w,bend,c)=>{
      const radius=s=>sin(s*PI)*w;
      const tip=s=>y+bend*sin(s*PI)+.024*sin(x*3.46+s*3.273+t);
      const p=(s,h)=>racePoint(x+s*length,tip(s)+h*radius(s));
      const A=p(0,0),B=p(.281,-.89),D=p(.281,.813),E=p(.709,-.872),F=p(.709,.661),Q=p(1,0);
      const n=[0,0,1],tone=mix(c,'#6c9e95',.265),tail=mix(c,'#396863',.736);
      const low=mix(tone,tail,.367);
      m.triN(A,B,D,n,n,n,tail,tone,low,M.flat);
      m.triN(B,E,F,n,n,n,tone,c,low,M.flat);m.triN(B,F,D,n,n,n,tone,low,low,M.flat);
      m.triN(E,Q,F,n,n,n,c,tail,low,M.flat);
    };
    for(let i=0;i<38;i++){
      const p=(t*.082+i*.6180339)%1,x=-9.285+p*23.586;
      const y=(i%2?-.716:.716)*rand(i,15)*(1-.463*slope(x,13.31,14.358)),drop=creekZ(x)-creekZ(x+.33);
      const w=drop>.22?.022:.011;
      const c=i%3===0?'#96bcae':drop>.271?'#accab6':'#648f89';
      ribbon(x,y,.082+.322*rand(i,16),w,.02*sin(t*2+i),c);
    }
    for(const [x,width] of [[-5.147,.776],[-.332,.716],[3.6,.658],[9.11,.847],[14.311,.423]]){
      for(let i=0;i<8;i++){
        const phase=(t*.719+rand(i,x))%1,n=i*2.4+x;
        const u=x-.168+phase*.548,v=width*sin(n),r=.019+.014*sin(n);
        if(phase<.027||phase>.971)continue;
        ribbon(u,v,(.114+.113*sin(n))*sin(PI*phase)+.042,r*(1-.564*phase),.027,i%3?'#a1bca5':'#c3d6c2');
      }
    }
  }
  // 跨溪板钉在两根托木上。两圈细绳缚在原有粗绳头，打结处向栏外收紧。
  // 靠近才添缠绳和铆钉，粗绳、桥柱、顶盖、桥板和实承梁始终保留。
  function lashings(m,b){
    const {pt:p,width:w,len:L}=b;
    m.at(0,0,0);m.pk(0);
    for(const s of [-1,1]){
      const y=s*(w-.108);
      for(let j=0;j<=4;j++){
        const x=L*j/4,seed=rand(j,8+s);
        for(const h of [1.20,2.146]){
          const q=p(x,y,h),side=Math.sign(s);
          const N=17,loop=t=>{
            const a=TAU*t*2+side*(1.21+.53*seed),u=cos(a),v=sin(a);
            const H=h+(t-.5)*.149+.015*sin(a+seed),r=t===0||t===1?.058:.096;
            const here=(r0,z)=>[q[0]+r0*(u*b.ux-v*b.uy),q[1]+r0*(v*b.ux+u*b.uy),q[2]+H-h+z];
            return [here(r-.039,-.037),here(r+.009,-.004),here(r-.039,.044)];
          };
          let A=loop(0);
          for(let i=1;i<=N;i++){
            const B=loop(i/N),tone=i<=8?'#af8052':'#cfa776';
            m.quad(A[0],B[0],B[1],A[1],'#986742',M.cloth);
            m.quad(A[1],B[1],B[2],A[2],tone,M.cloth);
            A=B;
          }
          const K=(dx,dy,z)=>[q[0]+dx*b.ux-side*dy*b.uy,q[1]+dx*b.uy+side*dy*b.ux,q[2]+z];
          const tie=K(.009,.113,.011);
          for(const e of [-1,1]){
            const D=K(.023*e,.099,-.055);
            m.stem(K(-e*.059,.061,.09),tie,.018,.025,'#d2af7a',M.cloth,4);
            m.stem(tie,D,.024,.016,'#ac8054',M.cloth,4);
            m.stem(D,K(.048*e,.057,-.129-seed*.057),.016,.009,'#9f724b',M.cloth,3);
          }
        }
      }
      for(let i=0;i<12;i++){
        const t=rand(i+39,s),l=i*L/12+.008,r=(i+1)*L/12-.008;
        const x=blend(l,r,.43+.14*t),d=s*(w-.174-.046*rand(i,s)),a=b.z(l/L),c=b.z(r/L);
        const f=(u,v,z=0)=>{
          const p0=p(x+u,d+v);
          p0[2]=blend(a,c,(x+u-l)/(r-l))+.013+z;
          return p0;
        };
        const P=f(0,0,.012),at=(k,size)=>f(size*cos(k*PI*.4+t),size*sin(k*PI*.4+t),size>.03?-.004:.006);
        for(let k=0;k<5;k++){
          const a=at(k,.029),c=at(k+1,.029);
          m.tri(P,a,c,k===1?'#ae8d60':'#775640',M.metal);
          m.quad(c,a,at(k,.049),at(k+1,.049),'#623d2e',M.flat);
        }
        if(t<.36)continue;
        // 沿板端木理劈出短裂，一条磨掉的浅边带出明暗。
        const A=f(-.007,-s*.04,.005),B=f(.007,-s*.039,.005),C=f((t-.5)*.043,-s*(.246+t*.337),.005);
        m.tri(A,B,C,'#5e3e2f',M.flat);
        m.tri(C,B,f(.015,-s*.077,.005),'#c89668',M.flat);
      }
    }
  }
  function build(m,o={}){
    m.at(0,0,0);m.pk(0);
    const street=ground(m,o);
    const bed=m.w.length;
    const roadbed=edges(m,o.snow||o.season==='winter'?street:null,street);streetWear(m,roadbed,o);landingLane(m,o);millrace(m);
    bellCurb(m,street,!!o.snow||o.season==='winter');
    stopWall(m,!!o.snow||o.season==='winter');
    terraceRail(m,!!o.snow||o.season==='winter');
    for(const b of bridges)span(m,b,street);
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
    if(viewer)for(let i=1;i<bridges.length;i++){
      const b=bridges[i],dx=viewer.u-b.a[0]-b.ux*b.len*.5,dy=viewer.v-b.a[1]-b.uy*b.len*.5;
      if(!b.stone&&dx*dx+dy*dy<152)PP.g3.detail?.(m,'harbour-railing-'+i,d=>lashings(d,b));
    }
    PP.WINDOWSILLS?.show(m,o);PP.SEAWALL?.close(m,o);
  }
  PP.COVE={streetMargins,railCrowd,railSlide,railCap,landing,tidePath,stopLocal,stopPoint,box:[-23,-28,69,64],lots,houses,homes,windArch,roads,lanes,lamps,lampNames,landmark,dens,spots,habitat,water,shore,inside,radius,height:floor,floor,walkZ,onPier,build,dyn,
    lookout,roadDistance,bridges,support,lotGap,creekY,creekZ,backwater,errands,onErrand};
  (PP.geometryModules||={}).metroTerrain=metroTerrain;
})();
