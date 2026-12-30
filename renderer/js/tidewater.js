// 潮汐线的外海。与池塘、礁盘、城堡湖底各自的局部水面分开，
// 海浪、倒影和车轮都在同一张航图上。高度先按角色在岛上的量尺换算，再做透视。
(function tidewater(){
  'use strict';
  const P=window.PP,A=P.AIRWAYS,K=A.K;
  const {PI,sin,cos,tan,hypot,max,min,abs,ceil,floor}=Math,TAU=2*PI;
  const clamp=(x,a=0,b=1)=>max(a,min(x,b));
  const states=new WeakMap();
  // 波长从约二十格过渡到一格半。风向不齐，短波的相速更慢。四层振幅相加为 .094 层高。
  // 用同一组谐波算轮缘入水相位。先在双精度下取余，避免常驻桌面数日后时间变成阶跃。
  const waves=[
    [.261,.192,.931,.034],
    [.873,-.326,1.618,.028],
    [.482,1.976,2.333,.019],
    [3.796,1.496,3.128,.013]
  ];
  const component=i=>waves.map(t=>t[i]),kx=component(0),ky=component(1),omega=component(2),amps=component(3);
  const GLSL=i=>'vec4('+component(i).join(',')+')';
  function height(x,y,t,wind){
    let sum=0;
    for(let i=0;i<4;i++)sum+=amps[i]*sin(x*kx[i]+y*ky[i]-(omega[i]*t)%TAU);
    return sum*wind;
  }
  // 在世界坐标中铺开。中心每格约五段，外缘逐渐放宽至云海，
  // 镜头转向不会令水面网格也跟着旋转。足下有起伏，远处的细波交给过滤后的法线。
  function net(n){
    const side=n*2+1,tile=new Float32Array(2*side*side),faces=new Uint16Array(n*n*24);
    const axis=i=>i*.213*Math.exp(max(0,abs(i)-13)*.118);
    let j=0;
    for(let y=-n;y<=n;y++)for(let x=-n;x<=n;x++){
      const k=(y+n)*side+x+n;
      tile[k*2]=axis(x);tile[k*2+1]=axis(y);
      if(x<n&&y<n){
        const b=k+1,c=k+side,d=c+1;
        faces[j++]=k;faces[j++]=b;faces[j++]=d;
        faces[j++]=k;faces[j++]=d;faces[j++]=c;
      }
    }
    return {tile,faces};
  }
  // 低频涌浪上面是两列相交的细纹。只生成一次无缝坡度图，远处用小级别过滤消除摩尔纹。
  function ripples(n){
    const width=n*n,field=new Float32Array(width),pixels=new Uint8Array(width*4);
    let seed=15793;
    const noise=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296-.5;
    const soft=t=>t*t*(3-2*t);
    for(let m=8;m<=n/2;m*=2){
      const values=Float32Array.from({length:m*m},noise),amp=.948*Math.pow(8/m,.614);
      for(let y=0;y<n;y++){
        const v=y*m/n,a=floor(v),b=(a+1)%m,t=soft(v-a);
        for(let x=0;x<n;x++){
          const u=x*m/n,c=floor(u),d=(c+1)%m,k=soft(u-c);
          const l=values[a*m+c]*(1-k)+values[a*m+d]*k;
          const r=values[b*m+c]*(1-k)+values[b*m+d]*k;
          field[y*n+x]+=amp*(l*(1-t)+r*t);
        }
      }
    }
    for(let i=0;i<width;i++){
      const x=i%n,y=floor(i/n);
      const tx=field[y*n+(x+1)%n]-field[y*n+(x+n-1)%n];
      const ty=field[(y+1)%n*n+x]-field[(y+n-1)%n*n+x];
      pixels[i*4]=clamp(.5+tx*1.071)*255;
      pixels[i*4+1]=clamp(.5+ty*1.071)*255;
      pixels[i*4+2]=clamp(.5+field[i]*.821)*255;
      pixels[i*4+3]=clamp(.5+noise())*255;
    }
    return pixels;
  }
  // 轨边白沫只在真实轨道上生成。按弧长重采样，在四格的邻近表里存最近样点编号。
  // 着色时先投到切线，按投得的弧长再查精确位置。不把整条弯道当作车身延长线。
  const CELL=4,STEP=.5;
  function chart(line){
    let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
    for(const p of line){
      x0=min(x0,p.x);x1=max(x1,p.x);y0=min(y0,p.y);y1=max(y1,p.y);
    }
    x0=floor(x0/CELL)*CELL-12;y0=floor(y0/CELL)*CELL-12;
    const w=2*ceil((x1-x0+12)/(2*CELL)),h=ceil((y1-y0+12)/CELL);
    const index=new Uint16Array(w*h),weight=new Float32Array(w*h).fill(100);
    const head=line[0].s,n=ceil((line.at(-1).s-head)/STEP)+1;
    const data=new Float32Array(ceil(n/256)*256*4);
    let j=1;
    for(let i=0;i<n;i++){
      const span=min(line.at(-1).s,head+i*STEP);
      while(j<line.length-1&&line[j].s<span)j++;
      const a=line[j-1],b=line[j],t=clamp((span-a.s)/max(1e-9,b.s-a.s));
      const x=a.x+t*(b.x-a.x),y=a.y+t*(b.y-a.y);
      const angle=a.yaw+t*Math.atan2(sin(b.yaw-a.yaw),cos(b.yaw-a.yaw));
      data[4*i]=x;data[4*i+1]=y;data[4*i+2]=cos(angle);data[4*i+3]=sin(angle);
      const u=floor((x-x0)/CELL),v=floor((y-y0)/CELL);
      for(let row=v-2;row<=v+2;row++)for(let col=u-2;col<=u+2;col++){
        const k=col+row*w;
        const d=(x0+(col+.5)*CELL-x)**2+(y0+(row+.5)*CELL-y)**2;
        if(d<weight[k]){index[k]=i+1;weight[k]=d;}
      }
    }
    return {w,h,index,data,x0,y0,head,n};
  }

  // 全景海面只能画到近岸浅海的外沿。半径在地形自身的极坐标系里查表，
  // 避免把不规则礁缘近似成等半径的圆而露出海底或淹掉近岸的鱼。
  const points=1024;
  function shoreline(){
    const rows=new Float32Array(points*2);
    for(let j=0;j<2;j++)for(let i=0;i<points;i++){
      rows[i+j*points]=P.DEST?.coastRadius?.(((i+.5)/points-.5)*TAU,j?'beach':'sea')||0;
    }
    return rows;
  }
  const overlap=`
  uniform vec4 uCove;
  uniform highp sampler2D uShoal;
  float nearShore(vec2 world){
    if(uCove.z==0.)return 9.;
    vec2 delta=world-uCove.xy;
    float d=dot(delta,delta);
    if(d>1190.)return 9.;
    if(d<144.)return -8.;
    float phi=atan(delta.y,delta.x)*.15915494309+.5;
    return sqrt(d)-textureLod(uShoal,vec2(phi,uCove.z),0.).r;
  }`;
  const project=`
    uniform vec4 uView;
    uniform vec2 uLens;
    vec4 project(vec3 p){
      float side=-p.x*uView.y+p.y*uView.x,front=dot(p.xy,uView.xy);
      float h=p.z*uView.z-front*uView.w,z=front*uView.z+p.z*uView.w;
      float d=z*2.83,clip=d>268. ? d*(.999992-1.6/(d+1295.)):(d*600.25-300.)/599.75;
      return vec4(vec2(side,h)*uLens*2.83,clip,d);
    }`;
  const vert=`#version 300 es
  precision highp float;
  layout(location=0) in vec2 shift;
  uniform vec3 uEye;
  uniform vec4 uPhase,uWeather;
  ${project}
  ${overlap}
  out vec3 ray;
  out vec2 tilt;
  out float lift;
  void main(){
    vec2 p=uEye.xy+shift;
    const vec4 kx=${GLSL(0)},ky=${GLSL(1)};
    vec4 w=p.x*kx+p.y*ky-uPhase;
    vec4 a=${GLSL(3)}*uWeather.x;
    // 远处保留低频长涌的颜色，几何起伏收回地平面，避免轮廓闪跳。
    float scale=1.-smoothstep(6.,34.,length(shift));
    if(scale>0.&&uCove.z>0.)scale*=smoothstep(.072,4.157,nearShore(p));
    a*=scale;
    lift=dot(a,sin(w));
    vec4 derivative=a*cos(w)/${K};
    tilt=vec2(dot(derivative,kx),dot(derivative,ky));
    ray=vec3(shift,lift/${K}-uEye.z);
    gl_Position=project(ray);
  }`;
  // 同一条海线跨过浅礁和外海。近水单独保留底下的鱼、贝砂、泡沫和真实透射，
  // 到坡脚以后，随深度和天空换色的底光与外海共用这段着色程序。
  const depthInk=`
  #define OFFSHORE_INK
  uniform vec4 uShallows0,uShallows1,uShallows2;
  uniform vec3 uDye0,uDye1,uDye2;
  uniform vec4 uOutfalls;
  uniform vec2 uSeaOrigin;
  // 外礁水带和港外的两股来水留在世界水平面上。进入本地和从海面看读到同一处。
  float shelfTone(vec2 p,vec4 shelf){
    vec2 d=(p-shelf.xy)*shelf.z;
    float cone=dot(d,d);
    if(cone>2.37)return 0.;
    float edge=.084*sin(.153*p.x+.092*p.y)+.04*sin(.32*p.y-.069*p.x);
    return 1.-smoothstep(.097,1.483+edge+.445*shelf.w,cone);
  }
  float washFront(vec2 p,vec2 mouth,float turb,float lean){
    vec2 d=p-mouth;
    float t=d.y+.418*d.x;
    if(t< -7.||t>61.)return 0.;
    float turn=sin(.221*t+lean)+.47*sin(t*.41-lean);
    float across=d.x-.373*t-lean*(turn+t*.121);
    float fall=smoothstep(-7.,1.,t)*(1.-smoothstep(11.,21.+40.*turb,t));
    float spread=3.75+.183*max(0.,t)+.67*turn;
    float s=across/spread;
    return fall*(1.-smoothstep(.104,1.84,s*s));
  }
  vec3 openCurrent(vec3 water,vec2 p,float day){
    if(uShallows0.z<=0.)return water;
    vec3 q=water;
    float a=shelfTone(p,uShallows0),b=shelfTone(p,uShallows1);
    if(a+b>.001){
      vec3 dye=mix(uDye0,uDye1,step(a,b));
      float mask=mix(uShallows0.w,uShallows1.w,step(a,b));
      vec3 shelf=dye*mix(vec3(.159,.281,.472),vec3(.837,1.,1.021),day);
      q=mix(q,shelf,max(a,b)*(.146+.428*mask));
    }
    vec2 d=(p-uShallows2.xy)*uShallows2.z;
    if(dot(d,d)<9.75){
      float m=uShallows2.w;
      float contact=max(washFront(p,uOutfalls.xy,m,-1.),washFront(p,uOutfalls.zw,m,1.));
      q=mix(q,uDye2*(.231+.769*day),contact*(.068+.577*m));
    }
    return q;
  }
  vec3 waterColumn(vec3 horizon,vec3 zenith,float day,float twilight,float storm,float strip){
    float warmth=clamp((horizon.r-horizon.b)*2.386,0.,1.);
    vec3 deep=mix(vec3(.037,.117,.196),vec3(.077,.406,.477),day);
    vec3 shelf=mix(vec3(.062,.207,.269),vec3(.237,.639,.648),day);
    vec3 depth=mix(deep,shelf,strip)*(.528+.472*day);
    depth=mix(depth,(horizon*.837+zenith*.416)*vec3(.579,.727,.842),.249+.36*storm);
    return mix(depth,mix(horizon*.627,zenith,.43),warmth*(.389+.247*twilight));
  }
  float seaFresnel(float gaze){return .264+.59*pow(1.-gaze,3.52);}
  `;
  // 外海与两片浅滩同帧复用镜像。这里的射线在同一世界坐标系中，量尺与水平格距一致。
  const reflectionInk=`
  #define OFFSHORE_REFLECTION
  uniform highp sampler2D uOceanScene,uOceanZ;
  uniform vec4 uOceanView,uOceanLens;
  uniform vec3 uOceanShift;
  vec3 oceanUV(vec3 r){
    float z=dot(r.xy,uOceanView.xy);
    float d=z*uOceanView.z+r.z*uOceanView.w;
    vec2 xy=vec2(-r.x*uOceanView.y+r.y*uOceanView.x,r.z*uOceanView.z-z*uOceanView.w);
    return vec3(.5+.5*xy*uOceanLens.xy/max(.01,d),d);
  }
  vec3 tideReflection(vec3 incident,vec3 bounce,float range,vec3 sky){
    if(uOceanLens.z<.001||incident.z>=.0)return sky;
    vec3 flatRay=vec3(incident.xy,-incident.z);
    vec3 baseUV=oceanUV(flatRay);
    float z=texture(uOceanZ,baseUV.xy).r;
    float invD=.0;
    if(z<.99995){
      // 从斜投影的深度重建上一次的物距，重投影沿途的柱脚和落水岩。
      invD=clamp((flatRay.z-uOceanLens.w*z*baseUV.z)/uOceanLens.z,0.,1.);
    }
    // 踩在水线上的柱脚保持连贯。离柱脚越远，倒影越受波面的偏折影响。
    float span=clamp(1.-range*invD,0.,1.);
    vec3 r=vec3(bounce.xy,max(.001,bounce.z));
    vec3 uv=oceanUV(mix(flatRay,r,span)+uOceanShift*invD);
    float inside=.5-max(abs(uv.x-.5),abs(uv.y-.5));
    float k=smoothstep(0.,.039,inside)*smoothstep(.0,.152,uv.z);
    return mix(sky,texture(uOceanScene,uv.xy).rgb,k);
  }
  `;
  const frag=`#version 300 es
  precision highp float;
  precision highp int;
  ${overlap}
  in vec3 ray;
  in vec2 tilt;
  in float lift;
  uniform highp sampler2D uFine,uLine;
  uniform highp usampler2D uCells;
  uniform vec3 uEye,uSky,uHigh,uSun,uGlow,uMoon;
  uniform vec4 uColor,uWeather,uWetL,uWetR,uAxle;
  uniform float uFlange;
  uniform vec4 uRail,uJourney,uHarbor,uPier,uSprings,uHull,uSpan;
  uniform vec2 uScroll;
  out vec4 result;
  ${depthInk}
  float unit(float x){return clamp(x,0.,1.);}
  ${reflectionInk}
  vec4 track(int j){
    return texelFetch(uLine,ivec2(j&255,j>>8),0);
  }
  // 输出水纹的明度和方向、车台的遮光。速度有符号，倒开时浪尾留在另一侧。
  vec3 rails(vec2 p,float range,vec3 noise){
    if(range>87.||uRail.w<1.)return vec3(0.);
    ivec2 cell=ivec2(floor((p-uRail.xy)/${CELL}.));
    if(any(lessThan(cell,ivec2(0)))||any(greaterThanEqual(cell,textureSize(uCells,0))))return vec3(0.);
    int j=int(texelFetch(uCells,cell,0).r)-1;
    if(j<0)return vec3(0.);
    vec4 a=track(j);
    j=clamp(j+int(round(dot(p-a.xy,a.zw)/${STEP})),0,int(uRail.w)-1);
    vec4 b=track(j);
    float along=dot(p-b.xy,b.zw);
    float outside=smoothstep(.39,1.127,abs(along));
    if(outside>.999)return vec3(0.);
    float t=dot(p-b.xy,vec2(-b.w,b.z));
    float s=uRail.z+float(j)*${STEP}+along;
    float g=abs(t)-uJourney.y;
    float d=abs(g+.024*noise.z);
    float bead=sin(s*4.082-3.2*uScroll.x+noise.z*2.4);
    float shade=(1.-smoothstep(.077,.208,d))*.347;
    float lace=(1.-smoothstep(.061,.193,abs(d-.119)))*(.142+.205*bead+.241*noise.z);
    float wash=.0;
    float mark=lace*smoothstep(.0,.064,lift+.034);
    if(uJourney.w>.5){
      float dx=s-uJourney.x;
      shade+=.516*(1.-smoothstep(8.03,11.1,abs(dx)))*(1.-smoothstep(2.4,4.14,abs(t)));
      float speed=abs(uJourney.z);
      if(speed>.19&&abs(dx)<31.){
        vec4 wake=(uAxle-dx)*sign(uJourney.z);
        vec4 age=max(vec4(0.),wake)/max(.61,speed);
        vec4 size=(.168+.23*age)*(1.+.29*noise.z);
        float rim=g+uFlange+.088*noise.x;
        vec4 outsideWake=abs(rim-age*(.693+.129*speed));
        vec4 insideWake=abs(rim+age*(.261+.083*speed));
        vec4 k=smoothstep(vec4(-.17),vec4(.23),wake)*(1.-smoothstep(vec4(.014),vec4(1.49),age));
        vec4 bloom=k*(1.-smoothstep(vec4(.026),size+.091,outsideWake));
        bloom+=k*(1.-smoothstep(vec4(.04),size+.031,insideWake))*.653;
        vec4 strike=t>0. ? uWetR:uWetL;
        wash=unit(dot(bloom,strike*1.21))*smoothstep(.23,7.7,speed);
        mark+=wash*(.56+.493*noise.z);
      }
    }
    return vec3(max(mark,0.),wash,shade)*(1.-smoothstep(37.,87.,range))*(1.-outside);
  }
  // 维港两道泄洪口，取真实水幕落在外海的中心。浪花先翻白，散开的薄沫
  // 随涌浪破开，倒影也要沿受力方向折过去，不能留下一片发光的白圆。
  vec3 sprayRings(vec2 p,vec3 noise,float range){
    if(uSprings.x==uSprings.z||range>82.)return vec3(0.);
    vec2 a=p-uSprings.xy,b=p-uSprings.zw;
    bool broad=dot(a,a)<dot(b,b);
    vec2 d=broad?a:b;
    if(dot(d,d)>20.)return vec3(0.);
    float r=length(d),width=broad?1.:.814;
    float wash=1.-smoothstep(.41,1.45,r/width+.36*noise.y);
    float gap=fract((r+.14*noise.z)*1.18-uScroll.x*3.56);
    float ring=(1.-smoothstep(.018,.186,abs(gap-.5)))*(1.-smoothstep(.8,3.86,r))*(.67+.47*noise.y);
    float strength=1.-smoothstep(41.,82.,range);
    float foam=unit((.92+.226*noise.x)*wash+.54*ring);
    return vec3(foam,d/(r+.15)*(.127*ring+.057*wash))*strength;
  }
  // 左舷停靠，艇身的局部 y 指向右舷。把木板两端各自的高度沿太阳投到
  // 水面，斜坡上的影子跟着天光移动。日落后的浅暗来自船底遮住的天空。
  float deckShade(vec2 p,vec2 a,vec2 b,float blur){
    vec2 v=b-a;
    vec2 d=p-a-unit(dot(p-a,v)/max(.001,dot(v,v)))*v;
    return 1.-smoothstep(.324,.583+blur,length(d));
  }
  vec2 shadows(vec2 p,float viewRange){
    if(abs(uPier.w)<.001||viewRange>94.)return vec2(0.);
    vec2 origin=p-uHarbor.xy;
    if(dot(origin,origin)>256.)return vec2(0.);
    mat2 body=mat2(uHarbor.z,-uHarbor.w,uHarbor.w,uHarbor.z);
    vec2 q=body*origin;
    vec2 sun=body*uSun.xy/max(.228,uSun.z);
    vec2 start=vec2(0.,-uPier.x),finish=vec2(0.,-2.30/${K});
    float direct=deckShade(q,start-sun*uPier.y,finish-sun*uPier.z,.133);
    float ambient=deckShade(q,start,finish,.24);
    if(uPier.w>0.){
      vec2 size=vec2(.387,1.137);
      float hull=length((q+sun*(uPier.z+.13)-vec2(.084,0.))*size);
      direct=max(direct,1.-smoothstep(.798,1.256,hull));
      ambient=max(ambient,1.-smoothstep(.61,1.37,length(q*size)));
    }
    float weight=abs(uPier.w)*(1.-smoothstep(46.,94.,viewRange));
    direct*=smoothstep(.021,.241,uSun.z)*(1.-.82*uWeather.y);
    return vec2(.123*ambient+.246*direct,direct)*weight;
  }
  // 低空艇底和翼帆投影由实际太阳方向与高度决定。倾转后翼尖两侧有高差。
  vec2 wingShade(vec2 p){
    if(uSpan.x<=.0)return vec2(0.);
    mat2 yaw=mat2(uHull.z,-uHull.w,uHull.w,uHull.z);
    vec2 sun=yaw*uSun.xy/max(.18,uSun.z);
    vec2 q=yaw*(p-uHull.xy),at=q+sun*uSpan.x;
    if(dot(at,at)>349.)return vec2(0.);
    float blur=.177+.029*uSpan.x;
    at+=sun*(uSpan.z*at.x-uSpan.w*at.y);
    float hull=length((at-vec2(.131,0.))*vec2(.374,1.133));
    float direct=1.-smoothstep(.77,1.+blur,hull);
    vec2 cloth=at+.795*sun;
    float v=abs(cloth.y)/(1.04+3.474*uSpan.y);
    float width=.855-.217*v;
    float wing=(1.-smoothstep(.846,1.+blur*.35,v))*(1.-smoothstep(width*.723,width+blur,abs(cloth.x+.418*v-.127)));
    direct=max(direct,wing*uSpan.y)*smoothstep(.067,.356,uSun.z)*(1.-.796*uWeather.y);
    float ambient=(1.-smoothstep(.221,3.17,length(q*vec2(.57,1.37))))*(1.-smoothstep(.28,3.66,uSpan.x));
    return vec2(.089*ambient+.272*direct,direct)*(1.-smoothstep(6.78,23.9,uSpan.x));
  }
  // 雨环的入水位置、寿命和半径都随下一滴重取。最大半径受落点到边界的距离约束，
  // 两组相互斜交的疏密水圈不在格边裁断，迎风的一小段更亮。
  float shower(vec2 area,float rain,float phase,float angle){
    vec2 cell=floor(area),local=fract(area)-.5;
    float key=texelFetch(uFine,ivec2(cell)&127,0).a;
    float stamp=uScroll.x*(3.04+key*2.95)+key*6.63+phase;
    float life=fract(stamp);
    vec3 seed=fract((key+.617*floor(stamp))*vec3(31.327,19.267,7.23));
    vec2 center=(seed.xy-.5)*.419;
    vec2 v=(local-center)*vec2(1.,1.012+seed.x*.105);
    float radius=.428-max(abs(center.x),abs(center.y)),dist=length(v);
    float d=dist-radius*life;
    float outer=1.-smoothstep(.007,.059,abs(d));
    float inner=1.-smoothstep(.012,.063,abs(d+.113));
    float arc=unit(.691+(v.x*angle+v.y*.59)*1.491);
    float fade=(1.-life)*smoothstep(.014,.129,life)*step(seed.z,rain);
    return (outer+inner*.332*smoothstep(.4,.777,life))*arc*fade;
  }
  void main(){
    vec3 view=normalize(ray);
    vec2 p=ray.xy+uEye.xy;
    float gap=nearShore(p);
    // 单采样与主景、远岛用同一抖动。多重采样过渡时先画外缘，
    // 负值表示只补远景占据的子样本，不能往本地透明水体下写入覆盖鱼群的深度。
    if(uCove.w<0.){
      if(gap>=.167)discard;
    }else if(gap<.167){
      if(uCove.w<.001)discard;
      float mark=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
      if(mark>=uCove.w)discard;
    }
    float swell=smoothstep(.14,4.21,gap);
    float r=length(ray);
    float close=1.-smoothstep(8.,136.,r);
    float wind=uWeather.x,storm=uWeather.y,rain=uWeather.z;
    float day=uColor.x,night=uColor.y,twilight=uColor.z,moon=uColor.w;
    // 两组平行线以不同方向缓慢流过。长波切开倒影，逆流的小波只擦亮浪峰的一线。
    vec2 t=p*mat2(.819,-.574,.574,.819);
    vec4 A=texture(uFine,t*vec2(.047,.132)-uScroll*.074);
    vec4 B=texture(uFine,p*vec2(.093,.292)+uScroll.yx*.106);
    vec4 C=texture(uFine,t*vec2(.016,.042)+uScroll*.031);
    vec3 noise=(A.xyz-.5)*1.139+(B.yxz-.5)*.721+(C.xyz-.5)*.53;
    vec3 rail=rails(p,r,noise),splash=sprayRings(p,noise,r);
    // 连续的宽涌负责倒影形状。逆风细波打散局部光线，不把整扇窗扭成碎片。
    float rough=(.183+wind*.706+.229*storm+rain*.378)*(.36+.64*close);
    vec2 broad=tilt*(.71+.218*storm)+.041*(C.yx-.5);
    vec2 slope=broad+vec2(.036,.069)*noise.xy*rough;
    slope+=rail.y*(B.xy-.5)*.121+splash.yz;
    broad*=.23+.77*swell;
    slope*=.26+.74*swell;
    vec3 N=normalize(vec3(-slope,1.)),glance=reflect(view,N);
    vec2 tiltGlass=mix(broad,slope,.632+.184*rain+.107*rail.y);
    vec3 direction=reflect(view,normalize(vec3(-tiltGlass,1.)));
    direction.z=max(.001,direction.z);
    // 低角度看水时以云、岛与日月反光为主，俯视时让蓝灰色的底光透上来。
    float down=unit(-view.z),gaze=unit(-dot(N,view));
    float fresnel=seaFresnel(gaze);
    vec3 sky=tideReflection(normalize(vec3(ray.xy,-uEye.z)),direction,r,
                            mix(uSky,uHigh,smoothstep(-.11,.79,direction.z)));
    float strip=unit((C.z-.49)*.653+.246*noise.z+.653*down+.207);
    vec3 depth=waterColumn(uSky,uHigh,day,twilight,storm,strip);
    depth=openCurrent(depth,p,day);
    vec3 col=mix(depth,sky,fresnel+.059*rough);
    vec2 shade=max(shadows(p,r),wingShade(p));
    col*=(1.-.733*rail.z)*(1.-shade.x*(.32+.68*down));
    // 日月落在与天球相同的方向，窄长的闪光只出现在迎光的小片上。
    vec3 source=uSun.z>-.017?uSun:uMoon;
    float power=uSun.z>-.017?unit((uSun.z+.018)*4.08):moon*.843;
    power*=(1.-.828*storm)*(.181+.819*smoothstep(.11,.591,dot(sky,vec3(.251,.626,.123))));
    float near=unit(dot(source,glance));
    float glimmer=pow(near,71.)*.212+pow(near,682.)*.716;
    float edge=pow(near,6100.)*.746;
    vec3 bright=uSun.z>-.017?mix(vec3(1.,.717,.433),vec3(1.,.974,.874),unit(uSun.z*1.827)):vec3(.671,.809,1.);
    col+=bright*power*(glimmer+edge)*(1.-.747*rail.z)*(1.-.948*shade.y);
    vec3 crest=mix(vec3(.769,.919,.886),uGlow,.283);
    crest*=.196+.724*day+.162*twilight+.143*moon;
    // 没有直射光时，气泡仍会散射天光，不能在水幕下压成一圈深色。
    crest=max(crest,(vec3(.121,.168,.192)+.382*uSky)*(1.-.23*storm));
    float ribbon=smoothstep(.381,.612,noise.y+.317*noise.x+.134*noise.z)*(.181+.169*wind)*rough;
    float flecks=smoothstep(.431,.518,noise.y)*smoothstep(.257,.438,A.z)*.43*close;
    col=mix(col,crest,unit(rail.x+ribbon+flecks+splash.x)*(.53+.43*close));
    // 雨点的环随命中时刻长开。只在近水、真正有雨时付出代价。
    if(rain>.02&&r<27.){
      float strikes=shower(t*2.874,.094+.541*rain,0.,1.);
      strikes+=shower(p*4.391,.483*rain,.37,-1.)*.757;
      col=mix(col,crest,unit(strikes+.024*noise.z)*(1.-smoothstep(9.,27.,r))*.629);
    }
    float mist=1.-exp(-r*(.0017+.00311*storm+uWeather.w*.00428));
    col=mix(col,mix(uSky,uHigh,.172),mist*(.591+.293*storm));
    // 最后几圈水纹柔和接回背景的云层，保留原有远岛与云带的深度先后。
    float edgeFade=1.-smoothstep(266.-storm*104.,593.-storm*157.,r);
    result=vec4(clamp(col,.009,1.),edgeFade);
  }`;
  // 水珠的出发点取自经过这一点的轮缘和当时的波峰。离开轮缘以后按抛物线落回海面。
  const sprayVert=`#version 300 es
  precision highp float;
  layout(location=0) in vec4 drop;
  out float haze;
  uniform float uHeight;
  ${project}
  void main(){
    gl_Position=project(drop.xyz);
    haze=drop.w<0.?1.:0.;
    gl_PointSize=clamp(abs(drop.w)*uHeight*uLens.y*2.83/max(.02,gl_Position.w),.93,haze>.5?19.8:6.72);
  }`;
  const sprayFrag=`#version 300 es
  precision highp float;
  uniform vec3 uSpray;
  in float haze;
  out vec4 result;
  void main(){
    if(haze>.5){
      float v=1.-smoothstep(.0,.52,length(gl_PointCoord-.5));
      result=vec4(mix(uSpray,vec3(.728,.873,.877),.216),v*.278);
      return;
    }
    float d=length((gl_PointCoord-.5)*vec2(1.8,1.22));
    result=vec4(uSpray,(1.-smoothstep(.26,.75,d))*.813);
  }`;
  const chop=v=>{const f=sin(17.774*v+7.53)*15124.7649;return f-floor(f);};
  const gauge=()=>P.TIDE_CAR?.halfGauge??1.48;
  const wheels=()=>P.TIDE_CAR?.axles||[-7.96,-5.64,5.64,7.96];
  function spray(eye,t,wind,train,drops,left,right){
    const T=P.TIDEWAY;
    left.fill(0);right.fill(0);
    if(!train||abs(train.speed)<.19||!T||hypot(eye[0]-train.x,eye[1]-train.y,eye[2])>51)return 0;
    const axles=wheels(),inset=P.TIDE_CAR?.flangeOffset??.161,width=gauge()-inset,run=abs(train.speed);
    const cy=cos(train.yaw),sy=sin(train.yaw);
    const radius=P.TIDE_CAR?.radius??.458,flange=P.TIDE_CAR?.flange??.516;
    const gap=train.z-T.WATER-(flange-radius)*K;
    let n=0;
    for(let i=0;i<4;i++){
      const period=.0268,edge=floor(t/period+i*.231);
      // 取转向架的弦差、偏角及实际轮缘。车轮的最低点在轨头内侧，不能在轨顶正中冒水。
      const bogie=train.trucks?.[i>>1],pivot=bogie?.x??(i<2?-6.8:6.8);
      const axle=axles[i]-pivot,base=T.at(train.s+pivot);
      const correction=bogie?train.yaw+bogie.yaw-base.yaw:0;
      const shiftX=bogie?train.x+cy*pivot-sy*bogie.y-base.x:0;
      const shiftY=bogie?train.y+sy*pivot+cy*bogie.y-base.y:0;
      // 同一轮在同一时刻经过的轨道位置可重复求得，跨帧无需往存档里塞粒子状态。
      for(let j=0;j<16;j++){
        const event=edge-j,age=t-(event-i*.231)*period;
        const at=T.at(train.s+pivot-train.speed*age);
        const a=cos(at.yaw+correction),b=sin(at.yaw+correction);
        for(let side=-1;side<=1;side+=2){
          const x=at.x+shiftX+a*axle-b*side*width,y=at.y+shiftY+b*axle+a*side*width;
          const h=height(x,y,t-age,wind);
          if(h<=gap)continue;
          const wet=clamp((h-gap)/.026),v=side<0?left:right;
          v[i]=max(v[i],wet*(1-j/16));
          if(eye[2]>19)continue;
          const key=event*17+i*3+side,blob=chop(key),spread=chop(key+2.51);
          const w=clamp(run*.116)*(.483+.517*wet);
          const up=w*(.473+1.385*blob),dz=(up-4.905*age)*age;
          // 接水点在近地的轮缘，抛水时相对岸边的倒退量远小于车速。
          const along=-train.speed*age*(.014+.128*spread);
          // 抬升速度与横向速度用独立采样。两者同时增大时水珠会始终打在轨头内缘。
          const lateral=(.536+1.613*spread)*w;
          // 低水花落回轨内。向外飞的水珠要先越过轨头，落到铁上就收住。
          const cross=(inset-.096)/lateral,top=train.z-T.WATER;
          const outside=spread>.39&&h+(up-4.905*cross)*cross*K>top;
          const across=side*age*lateral*(outside?1:-1);
          // 即使已经飞过外棱，也要检查飞越轨头时的落点。撞过铁面的水珠不会在另一侧重新出现。
          if(outside&&age>=cross){
            const end=min(age,(inset+.096)/lateral);
            if(h+(up-4.905*end)*end*K<top)continue;
          }
          const px=x+along*a-across*b,py=y+along*b+across*a;
          if(dz<-.024||h+dz*K<height(px,py,t,wind))continue;
          drops[n++]=px-eye[0];drops[n++]=py-eye[1];drops[n++]=h/K+dz-eye[2];
          drops[n++]=(.009+.027*spread)*clamp(w*1.216);
        }
      }
    }
    return n/4;
  }
  // 两道水幕下端的气泡和自由抛落的水滴，沿用真实泄洪口与入海点，不在高空附加白色粒子。
  // 在原有水珠流末尾写入，负半径代表半透明的喷雾，和车轮水花只提交一次。
  const mistCount=88,dropLimit=4*16*2+2*mistCount;
  function outlets(eye,port,base,o){
    return port&&hypot(port.x-eye[0],port.y-eye[1])<128&&
      (A.shells?.has(port)||base===port&&(o.arch?.shell||0)<.999)&&P.METRO3D?.breakers;
  }
  function plume(eye,t,base,mouths,out,after){
    if(!mouths)return after;
    const lift=P.METRO3D.seaDrop/K;
    for(let j=0;j<mouths.length;j++){
      const [u,v]=mouths[j],x=base.x-24+u-eye[0],y=base.y-24+v-eye[1];
      const dist=hypot(x,y,max(0,eye[2]-lift));
      if(dist>49)continue;
      const near=clamp((49-dist)/27),scale=j?.794:1;
      const span=hypot(u-24,v-24),nx=(u-24)/span,ny=(v-24)/span;
      for(let i=0;i<mistCount;i++){
        const key=i+j*137+7,stream=i>=48;
        const a=chop(key*11+1),b=chop(key*11+2),c=chop(key*11+3);
        const raw=t*(stream?.426+.11*b:1.192+.624*c)+a;
        const f=raw-floor(raw);
        const size=near*sin(f*PI)*(stream?.022+.065*c:.079+.236*b);
        if(size<.009)continue;
        let dx,dy,z;
        if(stream){
          const width=(.142+.657*a)*scale*f;
          const side=(i%2?1:-1)*width;
          const gap=(1.-f)*3.455+.228*(c-.328);
          dx=-nx*gap-ny*side;dy=-ny*gap+nx*side;
          z=lift*(1-f*f);
        }else{
          const angle=TAU*a+.481*floor(raw);
          const r=(.103+.516*c+f*(.227+.706*b))*scale;
          dx=r*cos(angle);dy=r*sin(angle);
          z=.031+f*(1-f)*(1.291+.889*a);
        }
        if(hypot(x+dx,y+dy,z-eye[2])<.736)continue;
        const n=after++*4;
        out[n]=x+dx;out[n+1]=y+dy;out[n+2]=z-eye[2];out[n+3]=-size;
      }
    }
    return after;
  }
  // 小幅镜像用站房与车辆各自的远景模型。只存一份局部顶点，灯位和屋架与岸上画面相同。
  const shoreVert=`#version 300 es
  precision highp float;
  layout(location=0) in vec3 local;
  layout(location=1) in vec4 dye;
  layout(location=2) in vec3 normal;
  layout(location=3) in vec2 slide;
  uniform vec2 uDoor;
  uniform vec4 uCraft,uSpar,uAttitude;
  vec3 lean(vec3 p){
    float y=p.y*uAttitude.z+p.z*uAttitude.w,z=p.z*uAttitude.z-p.y*uAttitude.w;
    return vec3(p.x*uAttitude.x-z*uAttitude.y,y,z*uAttitude.x+p.x*uAttitude.y);
  }
  uniform vec3 uMove,uAmbient,uLight,uSun,uHaze;
  uniform vec2 uTurn,uClip,uCoach;
  out vec3 tone;
  ${project}
  void main(){
    mat2 axis=mat2(uTurn.x,uTurn.y,-uTurn.y,uTurn.x);
    float travel=slide.y==uDoor.x?slide.x*uDoor.y:0.;
    vec3 q=local/128.+vec3(travel,.0,.0),n=normal;
    if(uCraft.w>.5){
      if(slide.x==2.){
        float t=clamp((abs(q.y)-uSpar.x)/uSpar.y,.0,1.);
        float curl=(.327-.173*cos(62.831853*t))*(1.-uCraft.x);
        q.z+=curl*clamp((2.3-q.x*${K})/4.1,.0,1.)/${K};
        float extent=.054+.946*uCraft.x;
        q.y=sign(q.y)*(uSpar.x+extent*t*uSpar.y);
        if(q.y<0.)q.x=q.x*(1.-.374*uCraft.y)-3.569*uCraft.y/${K};
        n=normalize(vec3(n.x,n.y/extent,n.z));
      }else if(slide.x==3.){
        float c=cos(uCraft.z),s=sin(uCraft.z);
        mat2 prop=mat2(c,-s,s,c);
        q.yz=prop*(q.yz-vec2(0.,uSpar.w))+vec2(0.,uSpar.w);
        n.yz=prop*n.yz;
      }
      q=lean(q);n=lean(n);
    }
    vec3 p=uMove+vec3(axis*q.xy,q.z);
    gl_Position=project(p);
    gl_Position.z=(p.z-uClip.y)*uClip.x-gl_Position.w;
    vec3 N=vec3(axis*n.xy,n.z);
    float sun=clamp(dot(N,uSun),.0,1.);
    vec3 lit=dye.rgb*(uAmbient*(.81+.17*N.z)+uLight*(.16+.474*sun));
    lit=mix(lit,dye.rgb,dye.a);
    if(dye.a>.99&&abs(uCoach.x)>.5){
      // 车身不掉头。换向时按真实的行车方向交换前照与尾灯，顶灯随天色变暖。
      if(abs(local.x)>1152.){
        lit=local.x*uCoach.x>0. ? mix(vec3(.918,.831,.722),vec3(1.,.807,.51),uCoach.y)
          :mix(vec3(.60,.22,.20),vec3(.87,.326,.235),uCoach.y);
      }else lit=mix(vec3(.90,.74,.52),vec3(1.,.78,.47),uCoach.y);
    }
    tone=mix(lit,uHaze,smoothstep(8.,253.,length(p))*.71);
  }`;
  const shoreFrag=`#version 300 es
  precision highp float;
  in vec3 tone;
  out vec4 color;
  uniform float uDockFade;
  void main(){
    // 镜像使用无多重采样的离屏目标。按样本遮挡整列深度，不能把多层船板的透明度相叠。
    if(uDockFade>0.&&fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))<uDockFade)discard;
    color=vec4(tone,1.);
  }`;
  function pack(gl,m,openWindow){
    const count=m.w.length,buf=new ArrayBuffer(count*16);
    let n=0;
    const p=new Int16Array(buf),c=new Uint8Array(buf),b=new Int8Array(buf);
    const panes=openWindow?m.panes:null;
    let k=0;
    for(let i=0;i<count;i++){
      const mat=m.m[i]&31;
      // 侧窗开敞。倒影里也能看见背面的立柱、椅背和海天，不能堵一片不透光的玻璃。
      if(openWindow&&mat===P.g3.MAT.glass)continue;
      for(let j=0;j<3;j++){
        p[n*8+j]=Math.round(m.p[i*3+j]*128/(j===2?K:1));
        c[n*16+6+j]=Math.round(clamp(m.c[i*3+j])*255);
        b[n*16+10+j]=Math.round(clamp(m.n[3*i+j],-1,1)*127);
      }
      // 门扇的两个方向字节填在既有顶点尾部，静态模型全为零，镜像入口不需要逐帧重传。
      if(m.air)b[n*16+13]=m.m[i]>>5;
      if(panes){
        while(k<panes.length&&i>=panes[k].to)k++;
        const pane=panes[k];
        if(pane&&i>=pane.from){b[n*16+13]=pane.dir;b[n*16+14]=pane.side;}
      }
      c[16*n+9]=mat===P.g3.MAT.glow?255:mat===P.g3.MAT.glass?81:0;
      n++;
    }
    const vao=gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,c.subarray(0,n*16),gl.STATIC_DRAW);
    for(let i=0;i<4;i++)gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(0,3,gl.SHORT,false,16,0);
    gl.vertexAttribPointer(1,4,gl.UNSIGNED_BYTE,true,16,6);
    gl.vertexAttribPointer(2,3,gl.BYTE,true,16,10);
    gl.vertexAttribPointer(3,2,gl.BYTE,false,16,13);
    gl.bindVertexArray(null);
    return {vao,n};
  }
  // 实景才有登艇板。飞行镜头本身带着风隼艇，泊点只剩下岸灯与木桥。
  function landing(o,base=o.arch?.station||A.get(o.horizon?.id)){
    if(!o.tide||!base||!P.TIDEWAY.stop?.(base.id)?.flat||o.arch?.shell>=.999)return 0;
    return o.arch?.ship?1:2;
  }
  function setPier(gl,u,o,s){
    const kind=landing(o,s);
    if(!kind){gl.uniform4f(u.uPier,0,0,0,0);return;}
    const [x,y,z]=s.port,b=s.berth,w=P.TIDEWAY.WATER,deck=P.SKIFF3D?.floor??1.05;
    gl.uniform4f(u.uHarbor,x,y,cos(s.launch.yaw),sin(s.launch.yaw));
    const coverage=1-(o.arch?.shell||0);
    gl.uniform4f(u.uPier,b.offset,(b.z+s.h-w)/K,(z+deck-w)/K,kind===2?coverage:-coverage);
  }
  function wharves(gl,cache,o,eye,view,lens,flip){
    const T=P.TIDEWAY;
    if(!T||!o.tide)return;
    const p=cache.shore,u=p.u;
    gl.useProgram(p);
    gl.uniform4fv(u.uView,view);gl.uniform2fv(u.uLens,lens);
    gl.uniform2f(u.uClip,flip.clip,flip.plane);
    gl.uniform2f(u.uCoach,0,0);
    gl.uniform2f(u.uDoor,o.tide.doorSide||1,1.623*clamp(o.tide.open||0));
    gl.uniform3fv(u.uSun,o.sun);gl.uniform3fv(u.uAmbient,o.sky);
    gl.uniform3fv(u.uLight,o.sunCol);gl.uniform3fv(u.uHaze,o.skyBot);
    const draw=(at,id,make)=>{
      const x=at.x-eye[0],y=at.y-eye[1];
      if(x*x+y*y>212*212||x*view[0]+y*view[1]<-68)return;
      let item=cache.models.get(id);
      if(!item){
        const model=make();
        if(!model?.p?.length)return;
        item=pack(gl,model,id==='car');cache.models.set(id,item);
      }
      gl.uniform3f(u.uMove,x,y,(at.z-eye[2])/K);
      gl.uniform2f(u.uTurn,cos(at.yaw),sin(at.yaw));
      gl.bindVertexArray(item.vao);gl.drawArrays(gl.TRIANGLES,0,item.n);
    };
    const moor=landing(o);
    if(moor){
      const s=o.arch?.station||A.get(o.horizon.id);
      const [x,y,z]=s.port;
      const shell=o.arch?.shell||0;
      if(shell)gl.uniform1f(u.uDockFade,shell);
      try{
        draw({x:s.x-24,y:s.y-24,z:s.h,yaw:0},'pier/'+s.key,()=>P.MOORING?.walkway(s,true));
        if(moor===2)draw({x,y,z,yaw:s.launch.yaw},'skiff',()=>P.SKIFF3D?.reflection());
      }finally{if(shell)gl.uniform1f(u.uDockFade,0);}
    }
    if(flip.craft){
      const f=flip.craft,pitch=f.pitch||0,roll=f.roll||0;
      gl.uniform4f(u.uAttitude,cos(pitch),sin(pitch),cos(roll),sin(roll));
      gl.uniform4fv(u.uSpar,P.SKIFF3D.spars);
      gl.uniform4f(u.uCraft,clamp(f.wing||0),P.SKIFF3D.opening(f),f.rotor||0,1);
      try{draw(f,'glider',()=>P.SKIFF3D.reflection(true));}
      finally{gl.uniform4f(u.uCraft,0,0,0,0);}
    }
    if(P.TIDESTOP)for(const st of T.stops){
      draw(st,st.key,()=>P.TIDESTOP.mesh(st.key,{lod:true,height:st.height,side:st.side,flat:st.flat}));
      if(P.TIDE_BRIDGE)draw(st,'bridge/'+st.key,()=>P.TIDE_BRIDGE.make(st,{lod:true}));
    }
    if(P.TIDEMARKS&&P.TIDE_RAILS){
      for(const {kind,side,frame} of P.TIDE_RAILS.marks){
        if((eye[0]-frame.x)**2+(eye[1]-frame.y)**2>148*148)continue;
        draw(frame,'signal/'+kind+side,()=>P.TIDEMARKS.mesh(kind,side,1));
      }
    }
    if(o.tide.gulls)for(const bird of o.tide.gulls){
      if(bird.range>88||bird.fade>.27)continue;
      const echo=P.TIDE_GULLS.reflected(bird);
      draw(bird,echo.key,echo.make);
    }
    // 空中和岸上能同时看到两座相邻站。只上传一份车体与轮对，分别使用每列车的姿态。
    for(const train of o.tide.trains||[o.tide.train]){
      if(!train||(eye[0]-train.x)**2+(eye[1]-train.y)**2>=162*162)continue;
      gl.uniform2f(u.uCoach,train.direction||1,clamp(o.lit||0));
      draw(train,'car',()=>P.TIDE_CAR?.body?.({lod:2}));
      // 弯道上的两副转向架各自转动，不能在水下留两块朝向固定的方影。
      for(const frame of train.trucks||[]){
        const axle=T.point(train,frame.x,frame.y);
        axle.yaw+=frame.yaw;
        draw(axle,'truck',()=>P.TIDE_CAR?.trucks?.({lod:1}));
      }
    }
    gl.bindVertexArray(null);
  }
  const MW=512,MH=320;
  // 方窗和竖窗需要把像素还给水中的竖向线条。三档面积几乎相同。
  // 跨过 1.36 才转横幅，拖回 1.17 以下才还原，避免在临界处反复申请显存。
  const MSide=Math.round(Math.sqrt(MW*MH)/8)*8;
  function frameShape(ratio,previous=0){
    if(ratio>(previous===1?1.17:1.36))return 1;
    if(ratio<1/(previous===-1?1.17:1.36))return -1;
    return 0;
  }
  function image(gl,w,h,internal,format,type,filter,pixels=null,tile=false,existing=null){
    const t=existing||gl.createTexture(),target=gl.TEXTURE_2D;
    gl.activeTexture(gl.TEXTURE14);gl.bindTexture(target,t);
    gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,filter);
    gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,filter===gl.NEAREST?gl.NEAREST:gl.LINEAR);
    for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(target,k,tile?gl.REPEAT:gl.CLAMP_TO_EDGE);
    gl.texImage2D(target,0,internal,w,h,0,format,type,pixels);
    if(tile)gl.generateMipmap(target);
    return t;
  }
  // 世界已有的并行链接队列就绪后再提交。桌面极简模式不抢编译，也不预分配帧缓冲或航线贴图。
  const waiting=new WeakMap();
  function prelink(gl,enqueue,collect){
    if(states.has(gl)||waiting.has(gl)||gl.isContextLost())return;
    const water=enqueue(vert,frag),shore=enqueue(shoreVert,shoreFrag),mist=enqueue(sprayVert,sprayFrag);
    waiting.set(gl,()=>({water:collect(water),shore:collect(shore),mist:collect(mist)}));
    gl.canvas.addEventListener('webglcontextlost',()=>waiting.delete(gl),{once:true});
  }
  function build(gl,make){
    const {tile,faces}=net(51),vao=gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,tile,gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,faces,gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,8,0);
    const sprayVao=gl.createVertexArray(),stream=gl.createBuffer(),drops=new Float32Array(4*dropLimit);
    gl.bindVertexArray(sprayVao);gl.bindBuffer(gl.ARRAY_BUFFER,stream);gl.bufferData(gl.ARRAY_BUFFER,drops.byteLength,gl.STREAM_DRAW);
    gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,4,gl.FLOAT,false,16,0);
    gl.bindVertexArray(null);
    const fine=image(gl,128,128,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,gl.LINEAR_MIPMAP_LINEAR,ripples(128),true);
    // 两条环形剖面共 4 KiB。半精度半径插值与岛屿网格同量尺，首尾循环。
    const shoal=image(gl,points,2,gl.R16F,gl.RED,gl.FLOAT,gl.LINEAR,shoreline());
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);
    const ready=waiting.get(gl);
    waiting.delete(gl);
    const programs=ready?ready():{water:make(vert,frag),shore:make(shoreVert,shoreFrag),mist:make(sprayVert,sprayFrag)};
    const state={...programs,vao,count:faces.length,
      fine,shoal,models:new Map(),drops,sprayVao,stream,left:new Float32Array(4),right:new Float32Array(4),line:null};
    states.set(gl,state);
    gl.canvas.addEventListener('webglcontextlost',()=>states.delete(gl),{once:true});
    return state;
  }
  function trace(gl,c,line){
    if(c.map&&c.line===line)return;
    if(c.map){gl.deleteTexture(c.map);gl.deleteTexture(c.marks);}
    const route=line?.length>1?chart(line):{index:new Uint16Array(2),data:new Float32Array(1024),w:2,h:1,head:0,n:0,x0:0,y0:0};
    c.map=image(gl,route.w,route.h,gl.R16UI,gl.RED_INTEGER,gl.UNSIGNED_SHORT,gl.NEAREST,route.index);
    c.marks=image(gl,256,route.data.length/1024,gl.RGBA32F,gl.RGBA,gl.FLOAT,gl.NEAREST,route.data);
    c.rail=[route.x0,route.y0,route.head,route.n];
    c.line=line;
  }
  function binder(gl,t,unit,loc){
    gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t);gl.uniform1i(loc,unit);
  }
  function target(gl,c,shape){
    const w=shape>0?MW:shape<0?MH:MSide,h=shape>0?MH:shape<0?MW:MSide;
    c.shape=shape;c.width=w;c.height=h;
    c.color=image(gl,w,h,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,gl.LINEAR,null,false,c.color);
    c.depth=image(gl,w,h,gl.DEPTH_COMPONENT16,gl.DEPTH_COMPONENT,gl.UNSIGNED_SHORT,gl.NEAREST,null,false,c.depth);
    c.frame??=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,c.frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,c.color,0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,c.depth,0);
    c.bypass=gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE;
  }
  // 在岛上，海面经常被地面和墙面完全挡住。沿用上次倒影直到有水纹露出来。
  // 只检查上一帧已完成的查询，绝不等 GPU 回传。水面本身一直参与颜色和深度，
  // 门户、近水面和列车上不会因为上一帧看不见水而跳过当前帧的风景。
  function visible(gl,c,o,base,eye,fov,ratio,t){
    if(eye[2]<8.71||o.portTarget||o.scissor||o.crystal||abs(o.tide?.train?.speed||0)>.04)return null;
    const q=c.sight??={bit:gl.createQuery(),pending:false,when:-Infinity};
    if(!q.bit)return null;
    const f=o.fp,same=q.key===base.key&&t>=q.when&&t-q.when<.635&&abs(f.pitch-q.pitch)<.032&&
      cos(f.yaw-q.yaw)>.99929&&abs(fov-q.fov)<.026&&abs(ratio-q.ratio)<.026&&
      abs(q.eye[2]-eye[2])<.163&&hypot(eye[0]-q.eye[0],eye[1]-q.eye[1])<.187;
    if(q.pending&&gl.getQueryParameter(q.bit,gl.QUERY_RESULT_AVAILABLE)){
      q.hidden=!gl.getQueryParameter(q.bit,gl.QUERY_RESULT);
      q.pending=false;
    }
    q.block=same&&q.hidden;
    q.measure=!q.pending&&(!same||t-q.when>(q.block?.106:.326));
    if(q.measure){
      q.eye=eye;q.yaw=f.yaw;q.pitch=f.pitch;
      q.fov=fov;q.ratio=ratio;q.key=base.key;q.when=t;
    }
    return q;
  }
  // 外侧相机同时看见轮缘和它下方的倒影。旧镜面根据静止岸线重投影，
  // 车体本身还在走，间隔过长时车影会一顿一顿赶上它。车内主要看远景，可继续复用。
  function railMotion(eye,train){
    if(!train||abs(train.speed)<.04)return 1.17;
    const x=eye[0]-train.x,y=eye[1]-train.y,c=cos(train.yaw),s=sin(train.yaw);
    if(abs(x*s-y*c)<3.098&&abs(x*c+y*s)<9.66)return .718;
    return clamp(.046+.0116*hypot(x,y,eye[2]),.092,1.17);
  }
  // 只在反射方向能碰到飞行艇时刷新近处的帆和叶轮。反射眼位位于海面以下，
  // 镜面里的艇不进入主场景深度、相机、拾取和碰撞层。
  function airFrame(o,eye,fov,water){
    const f=o.arch?.craft;
    if(!f||!P.SKIFF3D||f.z<water-.3)return null;
    const h=(f.z-water)/K+eye[2];
    if(h>64)return null;
    const a=min(PI/2,fov*.668-o.fp.pitch);
    return h*cos(a)-hypot(f.x-eye[0],f.y-eye[1])*sin(a)<5.08?f:null;
  }
  // 不从主场景取色，因此舷窗、车轮和轨道前端不会在海面上留下同向重影。
  // 温和摇镜直接使用之前的斜裁剪图。位移大了或方向将走出图边时才刷新。
  function capture(gl,c,o,make,frame,W,H,base,eye,fov,ratio,t,water,blocked){
    if(o.portTarget||o.scissor||c.bypass||!P.HORIZON||!P.SKYLANDS)return null;
    const f=o.fp,q=c.memo,travel=!!o.tide?.train;
    const fleet=o.tide?.trains,moor=landing(o,base),fraction=moor?(o.arch?.shell||0):0;
    const craft=airFrame(o,eye,fov,water);
    const door=(o.tide?.doorSide||1)*clamp(o.tide?.open||0),shape=frameShape(ratio,c.shape);
    const rolling=travel&&abs(o.tide.train.speed)>.04||fleet?.some(v=>v&&abs(v.speed)>.04&&
      (eye[0]-v.x)**2+(eye[1]-v.y)**2<162*162);
    const skim=o.tide?.gulls?.some(b=>b.range<46);
    if(q&&(!skim||t-q.time<.079)&&c.shape===shape&&q.air===!!craft&&(!craft||t-q.time<.029)&&t>=q.time&&t-q.time<(blocked?4.75:rolling?.197:.534)&&q.key===base.key&&abs(door-q.door)<.039&&q.moor===moor&&abs(q.fraction-fraction)<.121&&q.train===travel&&q.rail===!!o.tide&&q.count===(fleet?.length||0)&&
      abs(fov-q.fov)<.095&&abs(q.ratio-ratio)<.14*min(1,ratio)&&abs(f.pitch-q.pitch)<.14&&
      cos(f.yaw-q.yaw)>.989&&abs(eye[2]-q.eye[2])<.611&&
      hypot(eye[0]-q.eye[0],eye[1]-q.eye[1])<min(3.21,.563+.137*eye[2])&&
      q.dir===(o.tide?.train?.direction||0)&&abs(q.s-(o.tide?.train?.s||0))<railMotion(eye,o.tide?.train)&&abs(q.day-o.day)<.063&&
      abs(q.rain-(o.rain||0))<.13&&q.islands===A.shells.size)return q;
    const x=eye[0],y=eye[1],z=water-K*eye[2];
    const pitch=-f.pitch,lens=1/(tan(fov*.5)*1.28),angles=[lens/ratio,lens];
    const view=[cos(f.yaw),sin(f.yaw),cos(pitch),sin(pitch)];
    const flip={plane:eye[2],clip:5.63/hypot(1,1/lens,ratio/lens),craft};
    const cam={...f,eye:A.toLocal(base,x,y,z),pitch,fov:2*Math.atan(1/lens)};
    const mirrored={...o,fp:cam,projectionRatio:ratio,arch:{station:base,shell:1},tideMirror:flip};
    try{
      if(!c.frame||c.shape!==shape)target(gl,c,shape);
      if(c.bypass)return null;
      gl.bindFramebuffer(gl.FRAMEBUFFER,c.frame);gl.viewport(0,0,c.width,c.height);
      gl.depthMask(true);gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT);
      P.HORIZON.draw(gl,mirrored,make);
      P.SKYLANDS.draw(gl,mirrored,make);
      wharves(gl,c,o,[x,y,z],view,angles,flip);
    }finally{
      gl.bindFramebuffer(gl.FRAMEBUFFER,frame);gl.viewport(0,0,W,H);
      gl.depthMask(true);gl.activeTexture(gl.TEXTURE0);
    }
    const memo={eye,view,angles,moor,fraction,door,air:!!craft,clip:flip.clip,time:t,pitch:f.pitch,yaw:f.yaw,fov,ratio,key:base.key,
      train:travel,count:fleet?.length||0,dir:o.tide?.train?.direction||0,rail:!!o.tide,s:o.tide?.train?.s||0,day:o.day,rain:o.rain||0,islands:A.shells.size};
    c.memo=memo;return memo;
  }
  function projectMirror(gl,u,q,eye){
    if(!q){gl.uniform4f(u.uOceanLens,0,0,0,0);return;}
    gl.uniform4fv(u.uOceanView,q.view);
    gl.uniform4f(u.uOceanLens,q.angles[0],q.angles[1],q.eye[2],5.66/q.clip);
    gl.uniform3f(u.uOceanShift,eye[0]-q.eye[0],eye[1]-q.eye[1],q.eye[2]-eye[2]);
  }
  // 只让本次视锥中两座低岛的透明水层借用同一张镜像。前一帧、其他相机或门户内景
  // 都应保留自身天光。弱引用只保留本帧眼位，不将场景、存档或网格挂到显卡缓存。
  const shown=new WeakMap();
  function reflect(gl,u,o){
    if(u?.uOceanLens==null)return false;
    const c=states.get(gl),eye=c?.lastEye;
    if(!eye||shown.get(o)!==eye||c.lastTime!==o.time||!o.fp||o.immersed||o.portTarget||o.scissor||
       o.pickAt||o.occ||o.cutPass||o.mode||!c.memo||!c.depth||!c.color){
      projectMirror(gl,u,null);return false;
    }
    projectMirror(gl,u,c.memo,eye);
    // 6/7 给本地水底透射，11/13 给足迹。外海的 14 号细波纹理在透明遍已用完。
    binder(gl,c.depth,14,u.uOceanZ);binder(gl,c.color,15,u.uOceanScene);
    gl.activeTexture(gl.TEXTURE0);
    return true;
  }
  function draw(gl,o,make,frame=null,W=o.w,H=o.h,layered=false,preparing=false){
    const prev=states.get(gl);
    if(prev)prev.lastEye=null;
    if(o.mode||o.cutPass||o.occ||o.pickAt||o.cave||o.immersed||!o.fp||!o.horizon?.info?.loaded||
        o.crystal&&!o.crystal.travel||!P.TIDEWAY)return;
    const f=o.fp,base=o.arch?.station||A.get(o.horizon.id);
    const fov=f.fov||1.15,ratio=o.projectionRatio||o.w/o.h;
    if(!base||!f.eye||f.pitch>=fov*.5)return;
    const eye=A.toWorld(base,...f.eye),water=P.TIDEWAY.WATER;
    eye[2]=(eye[2]-water)/K;
    // 看向天空时，下边缘能碰到的海面也已融入远雾。
    if(eye[2]<.058||eye[2]>596||eye[2]-.039>593*sin(min(PI/2,fov*.5-f.pitch)))return;
    const t=o.tide?.time??o.time??0,h=o.horizon,s=h.solar||{};
    const c=states.get(gl)||build(gl,make),train=o.tide?.train,p=c.water,u=p.u;
    if(preparing){
      // 沿用实际眼位、可见水面判断和反射分辨率。此时只取资源，不采样远景、航线或记忆上一帧。
      try{
        if(!c.frame&&!c.bypass&&!o.portTarget&&!o.scissor&&P.HORIZON&&P.SKYLANDS)target(gl,c,frameShape(ratio,c.shape));
      }finally{gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.activeTexture(gl.TEXTURE0);}
      return;
    }
    const line=o.tide&&(o.tide.line||P.TIDEWAY.line);
    if(line||!c.map)trace(gl,c,line);
    const mask=visible(gl,c,o,base,eye,fov,ratio,t);
    const q=capture(gl,c,o,make,frame,W,H,base,eye,fov,ratio,t,water,mask?.block);
    const view=[cos(f.yaw),sin(f.yaw),cos(f.pitch),sin(f.pitch)];
    const lens=1/tan(fov*.5),ang=[lens/ratio,lens],wind=.794+.206*clamp(o.wind||0);
    // 低空从邻岛抵港时两条水幕已经在远景里了。落水的水雾和涌圈要看真实
    // 出水口与眼位，不依赖掌舵时的目的地或船已经换到哪座岛的近景。
    const port=A.get('metro');
    const mouths=outlets(eye,port,base,o);
    const drops=plume(eye,t,port,mouths,c.drops,spray(eye,t,wind,train,c.drops,c.left,c.right));
    gl.useProgram(p);gl.depthMask(true);
    P.WATER_LIGHT?.apply(gl,u,o);
    gl.uniform3fv(u.uEye,eye);gl.uniform4fv(u.uView,view);gl.uniform2fv(u.uLens,ang);
    gl.uniform4fv(u.uPhase,omega.map(w=>(w*t)%TAU));
    gl.uniform4f(u.uWeather,wind,h.overcast||0,o.rain||0,s.fog||0);
    gl.uniform4f(u.uColor,s.day??o.day??1,s.night||0,s.twi||0,s.moonlight||0);
    gl.uniform2f(u.uScroll,t*.317,t*.147);
    gl.uniform3fv(u.uSky,o.skyBot);gl.uniform3fv(u.uHigh,o.skyTop);
    gl.uniform3fv(u.uSun,s.sun||o.sun);gl.uniform3fv(u.uGlow,o.sunCol);
    gl.uniform3fv(u.uMoon,s.moon||[0,0,-1]);
    if(line)gl.uniform4fv(u.uRail,c.rail);else gl.uniform4f(u.uRail,0,0,0,0);
    setPier(gl,u,o,base);
    const flying=o.arch?.craft;
    if(flying&&flying.z>=water-.28&&flying.z<water+K*24){
      gl.uniform4f(u.uHull,flying.x,flying.y,cos(flying.yaw),sin(flying.yaw));
      gl.uniform4f(u.uSpan,(flying.z-water)/K+.678,clamp(flying.wing||0),sin(flying.pitch||0),sin(flying.roll||0));
    }else gl.uniform4f(u.uSpan,0,0,0,0);
    gl.uniform4f(u.uJourney,train?.s||0,gauge(),train?.speed||0,train?1:0);
    gl.uniform1f(u.uFlange,P.TIDE_CAR?.flangeOffset??.161);
    gl.uniform4fv(u.uAxle,wheels());gl.uniform4fv(u.uWetR,c.right);gl.uniform4fv(u.uWetL,c.left);
    projectMirror(gl,u,q,eye);
    // 天空每次重新绑定 4、5，两者和 11 的二维采样在此处可暂借。保留主景阴影与室内纹理。
    binder(gl,c.map,4,u.uCells);binder(gl,c.marks,5,u.uLine);
    binder(gl,q?c.depth:c.fine,11,u.uOceanZ);binder(gl,q?c.color:c.fine,15,u.uOceanScene);
    const shell=o.arch?.shell||0;
    if(mouths){
      const x=port.x-24,y=port.y-24;
      gl.uniform4f(u.uSprings,x+mouths[0][0],y+mouths[0][1],x+mouths[1][0],y+mouths[1][1]);
    }else gl.uniform4f(u.uSprings,0,0,0,0);
    const site=shell<.999&&P.DEST?.coastRadius&&P.TIDEWAY.stop?.(base.id)?.flat?base.id:null;
    const row=site==='sea'?.25:site==='beach'?.75:0;
    const split=!!(layered&&row&&shell>.001);
    if(row&&q){shown.set(o,eye);c.lastEye=eye;c.lastTime=o.time;}
    gl.uniform4f(u.uCove,base.x,base.y,row,split?0:shell);
    binder(gl,c.shoal,13,u.uShoal);
    binder(gl,c.fine,14,u.uFine);
    gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    try{
      gl.bindVertexArray(c.vao);
      if(mask?.measure)gl.beginQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE,mask.bit);
      try{
        gl.drawElements(gl.TRIANGLES,c.count,gl.UNSIGNED_SHORT,0);
        // 只在两座低岛的真景与远岛重叠时补这一遍。沿用 skylands 对应的样本，
        // 外缘以外的海已经画完，免去整幅海面重复着色。
        if(split){
          gl.uniform4f(u.uCove,base.x,base.y,row,-1);
          gl.enable(gl.SAMPLE_COVERAGE);gl.sampleCoverage(shell,false);
          try{gl.drawElements(gl.TRIANGLES,c.count,gl.UNSIGNED_SHORT,0);}
          finally{gl.sampleCoverage(1,false);gl.disable(gl.SAMPLE_COVERAGE);}
        }
      }finally{
        if(mask?.measure){gl.endQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE);mask.pending=true;mask.measure=false;}
      }
      if(drops){
        const v=c.mist.u;
        gl.useProgram(c.mist);gl.depthMask(false);
        gl.uniform4fv(v.uView,view);gl.uniform2fv(v.uLens,ang);gl.uniform1f(v.uHeight,H);
        gl.uniform3fv(v.uSpray,o.skyBot.map(x=>.072+min(.901,x*1.08)));
        gl.bindVertexArray(c.sprayVao);gl.bindBuffer(gl.ARRAY_BUFFER,c.stream);
        gl.bufferSubData(gl.ARRAY_BUFFER,0,c.drops,0,drops*4);
        gl.drawArrays(gl.POINTS,0,drops);
      }
    }finally{
      gl.bindVertexArray(null);gl.disable(gl.BLEND);gl.depthMask(true);
      gl.activeTexture(gl.TEXTURE0);
    }
  }
  P.TIDEWATER={draw,prelink,depthInk,reflectionInk,reflect,prepareFrame:(gl,o,make)=>draw(gl,o,make,null,0,0,false,true)};
})();
