// 水晶球。实际场景和动态角色先用独立的环绕相机成像，再解析玻璃的内外界面。
// 玻璃、远景和人物仍在同一 WebGL 上下文，不读取桌面，不需要场景截图。
(function(){
  'use strict';
  const P=window.PP,G=P.G;
  const {cos,sin,atan2,sqrt,min,max,PI,abs}=Math;
  const data=new WeakMap(),sizes=new WeakMap();
  const VS=`#version 300 es
  out vec2 p;
  void main(){
    p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
    gl_Position=vec4(p,0.,1.);
  }`;
  const FS=`#version 300 es
  precision highp float;
  in vec2 p;
  uniform sampler2D image0;
  uniform vec4 view0;
  vec4 glassColor(vec2 uv){
    // 纹理共用整程的容量。折射和色散也只能读取这一帧左下角的有效像素。
    return texture(image0,clamp(uv*view0.xy,view0.zw,view0.xy-view0.zw));
  }
  uniform vec4 light;
  uniform vec3 sky,cloud,look;
  uniform vec4 lens;
  uniform float diver;
  ${P.g3.waterSource}
  out vec4 o;
  float square(float s){return s*s;}
  float hat(float d,float w,float g){return 1.-smoothstep(w-g,w+g,abs(d));}
  float g20(vec2 v){return exp(-dot(v,v));}
  float hash(vec2 a){vec3 b=fract(a.xyx*vec3(.1031,.1030,.0973));b+=dot(b,b.yzx+33.33);return fract((b.x+b.y)*b.z);}
  // 把光束和水面的碎亮片分开画。水纹靠上才清晰，接近海床只有浮游尘和微光。
  float ripples(vec2 uv){
    vec2 a=floor(uv),b=fract(uv);b=b*b*(3.-2.*b);
    return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),
      mix(hash(a+vec2(0,1)),hash(a+vec2(1)),b.x),b.y);
  }
  float driftLight(vec2 p,float t,float aa){
    vec2 d=p*vec2(8.,17.);
    float a=ripples(d+t*.16),b=ripples(d*1.46+a+vec2(-.17*t,.14*t));
    float f=hat(b-.471,.053,aa*13.);
    return .77*a+.32*b+.26*f;
  }
  float spark(vec2 a,float extent,float size){
    vec2 c=abs(a)/extent;
    return exp(-dot(c,c))*(.45+1.5*exp(-size*c.x*c.y))+.376*exp(-dot(c,c)*.086);
  }
  // 窗格投在球面上。从观察方向构造倒影，宽反射与聚光分开着色。
  float windowLight(vec3 ray,vec3 aim,float span,float tall,float aa){
    vec3 side=normalize(cross(vec3(0,1,0),aim));
    vec2 st=vec2(dot(ray,side),dot(ray,cross(aim,side)));
    vec2 q=abs(st)-vec2(span,tall);
    float dist=length(max(q,vec2(0.)))+min(max(q.x,q.y),0.)+.027;
    float panel=1.-smoothstep(-aa,aa,dist);
    float bar=max(hat(st.x+.024,.024,aa),hat(st.y-.057,.023,aa));
    return panel*(1.-bar*.8)*smoothstep(.42,.95,dot(ray,aim));
  }
  // 玻璃里面浮游的星屑、雨丝和雪花。深度不同，方向变化造成相对位移。
  float stars(vec2 uv,float rain,float snow,float t,float k,float pixel){
    vec2 h=uv*vec2(k,k);
    h+=vec2(look.z*.39*k+t*.025*k,-look.y*.24*k+t*(rain>0.?1.4:snow>0.?.19:-.033)*k);
    vec2 cell=floor(h);
    float r=hash(cell);
    vec2 st=fract(h)-.5+.58*(vec2(r,hash(cell.yx+21.))-.5);
    st.x+=st.y*rain*.18;
    float width=max(pixel*k,.018+snow*.019);
    float point=g20(st/vec2(width,width+.135*rain));
    return point*(.42+.48*pow(sin(r*62.94+t*.87)*.5+.5,3.))*
      step(.86-.324*rain-.39*snow,r);
  }
  uniform vec4 open0; // 展开量、画幅宽高比、内缩边距、圆角
  void main(){
    float opened=open0.x;
    float r=length(p),aa=max(.00074,lens.x);
    float a=1.-smoothstep(.982-aa,.982+aa,r);
    vec2 uv=p/.982,sampleP=uv;
    if(opened>0.){
      // 桌面拾取也使用同一个圆角边界。转向全屏时只有画框变宽，树和屋顶比例不动。
      float curve=open0.w;
      vec2 span=vec2(open0.y,1.);
      vec2 delta=abs(p)*span-span+curve+open0.z;
      float border=length(max(delta,0.))+min(max(delta.x,delta.y),0.)-curve;
      float shell=clamp(1.+border/(1.-open0.z),0.,1.);
      sampleP=p/(1.-open0.z);
      uv=p*(shell/max(.0001,r));
      a=1.;
    }
    if(a<.001){o=vec4(0);return;}
    float d=min(1.,dot(uv,uv)),z=sqrt(max(.000001,1.-d));
    vec3 n=vec3(uv,z),i=vec3(0,0,-1),ray=reflect(i,n);
    vec3 through=refract(i,n,1./1.49);
    float day=light.x,t=light.y;
    float fres=.045+.955*pow(1.-z,3.7);
    // 穿过球壳再进入内部。少量色散只在玻璃边缘显著。
    float depth=.038/max(.42,-dot(n,through));
    vec2 q=sampleP+through.xy*depth;
    q*=.911+.071*d+.038*d*d;
    if(opened>0.)q=mix(q,p,smoothstep(.012,.512,opened));
    vec2 coord=q*.5+.5;
    vec4 raw=glassColor(coord);
    vec4 scene=raw;
    vec3 behind=mix(cloud,sky,smoothstep(.06,.99,coord.y));
    if(diver>.5){
      // 水面之下用波光、悬浮颗粒和深浅水层替换地上的山脉。光带缓慢摇动。
      float v=clamp(.521+.499*uv.y,.0,1.);
      float clock=t*lens.w;
      float offset=.67*cos(look.x)+.47*look.z;
      float drift=(uv.x+.105)*(.783+.315*v)-.092*uv.y+.12*offset;
      float streak=ripples(vec2(drift*12.,clock*.123));
      float trace=ripples(vec2(drift*36.+streak*.49,clock*.207));
      float beam=smoothstep(.265,1.,streak)*(.46+.54*trace);
      float thread=smoothstep(.71,.996,trace);
      vec3 deep=mix(vec3(.037,.114,.189),vec3(.046,.207,.285),step(1.5,diver));
      vec3 shallows=mix(vec3(.226,.584,.663),vec3(.349,.698,.643),step(1.5,diver));
      behind=waterDye(mix(deep,shallows,v*v),.284+.647*uWaterTone.a,.36+.951*v*v);
      beam*=1.-.647*uWaterTone.a;
      float surf=driftLight(vec2(uv.x+.24*offset,(1.-v)/(v+.03)*1.89),clock,aa);
      behind+=vec3(.317,.527,.514)*(.317*beam+.089*thread)*v;
      behind+=vec3(.566,.717,.713)*((surf*.94-.271)*pow(v,5.7)+.237*beam*pow(v,2.4));
      // 借自水面的冷光沿着上缘收拢，西侧留下可以读清鱼群轮廓的背光区。
      behind+=vec3(.31,.356,.301)*g20((uv-vec2(-.22,.814))/vec2(.48,.337))*.38;
      behind*=.386+.642*day;
      scene.rgb=mix(scene.rgb,scene.rgb*vec3(.77,.963,1.043)+behind*.191*scene.a,.548);
      scene.rgb+=vec3(.47,.723,.661)*(beam+.283*thread)*(.022+.13*day)*v*scene.a;
    }
    vec3 color=scene.rgb+behind*(1.-scene.a);
    vec2 offset=uv*(.00022+.0028*pow(d,3.));
    if(d>.262){
      vec4 red=glassColor(coord-offset),blue=glassColor(coord+offset);
      color.rb=mix(color.rb,vec2(red.r,blue.b)+behind.rb*(1.-vec2(red.a,blue.a)),.53*d);
    }
    // 厚玻璃靠近球缘吸收偏红的光，靠下的一半有来自远处水天的蓝绿色反照。
    float r2=sqrt(d),rim=smoothstep(.702,1.,r2);
    float inward=clamp(dot(-normalize(vec2(-.47,.87)),uv),0.,1.);
    vec3 amber=vec3(1.,.831,.595),pearl=vec3(.926,.981,1.);
    vec3 air=mix(vec3(.12,.25,.34),vec3(.391,.687,.756),day);
    vec3 edge=mix(air,pearl,.28+.327*day);
    float cloudiness=light.z,flakes=light.w;
    color=mix(color*vec3(1.026,1.016,1.013),color*vec3(.43,.535,.661)+air*.15,.413*rim);
    color=mix(color,edge,(.15+.185*day)*rim*rim);
    float t2=t*lens.w;
    // 玻璃让大色面稍偏柔和，保留天空与水边的亮度层次。
    float cyan=smoothstep(.088,.349,min(color.g,color.b)-color.r);
    color=mix(color,vec3(.067,.117,.163)+color*vec3(.89,.71,.666),cyan*.81);
    float flecks=stars(uv,cloudiness,flakes,t2,8.,aa)+stars(uv,cloudiness,flakes,t2*.63,15.,aa)*.83;
    color+=flecks*mix(amber,pearl,min(1.,cloudiness+flakes+.1))*(.19+.37*(1.-day)+.29*flakes);
    vec3 reflected=mix(air*.46,edge,smoothstep(-.25,.62,ray.y));
    reflected=mix(reflected,vec3(.094,.179,.26),.64*smoothstep(.6,.97,-ray.y));
    color=mix(color,reflected,.56*fres+.018*rim);
    float turn=look.z*.034;
    vec2 axis=normalize(vec2(-.644+turn,.765));
    float along=dot(uv,vec2(-axis.y,axis.x)),v=dot(uv,axis);
    float hi=smoothstep(.56,.955,v)*(.615+.38*day);
    // 左上侧的宽天光、细亮边、磨圆的弧形窗影和下面的第二次反射。
    float streak=exp(-square((r2-.849+.053*along)/.086))*exp(-along*along*3.4);
    float bloom=exp(-square((r2-.938)/.021));
    float side=exp(-square((v-.751+along*along*.692)/.069))*exp(-along*along*3.36);
    float split=1.-.65*hat(along+.092,.018,aa*2.5);
    color=mix(color,pearl,min(.86,(.51*streak+.514*bloom)*hi*split+.134*side));
    vec3 north=normalize(vec3(-.637+turn,.754,.45));
    float pane=windowLight(ray,north,.322,.395,aa*3.8);
    float spark2=windowLight(ray,normalize(vec3(.88,.363,-.246)),.17,.393,aa*4.2);
    color=mix(color,pearl,(pane*.131+spark2*.077)*(.71+.29*day));
    float shade=(.25+.75*smoothstep(.51,.94,-v));
    float lower=exp(-square((r2-.896-.013*cos(along*7.1))/.039))*shade;
    color+=lower*(.044+.239*inward)*vec3(.59,.91,1.);
    vec3 glimmer=vec3(1.,.967,.826);
    color=mix(color,glimmer,.744*smoothstep(.734,.954,-v)*hat(r2-.958,.0038,aa*1.5));
    float border=hat(r2-.989,.0048,aa*1.4);
    color=mix(color,mix(edge,pearl,.61+.377*v),.81*border);
    float spec=g20(vec2((along+.247)/.176,(v-.832+.52*along*along)/.028));
    color=mix(color,pearl,.85*spec);
    float jewel=spark(vec2(along+.259,v-.811),.017,327.);
    jewel+=.544*spark(vec2(uv.x-.744,uv.y+.496),.011,310.);
    color+=glimmer*jewel*(.48+.28*day);
    color+=vec3(.07,.052,.015)*g20(vec2((along-.093)/.45,(v+.785)/.25));
    if(opened>0.){
      float gloss=1.-smoothstep(.074,.536,opened);
      color=mix(raw.rgb+behind*(1.-raw.a),color,gloss);
    }
    // 把光留在球壳里面，边界外是真实的透明像素。
    o=vec4(clamp(color,0.,1.)*a,a);
  }`;
  // 桌面的方窗与球壳共用一个旋转包络。把两遍扫描切成小段，
  // 建好场景就开始测。若立刻切换，只补完剩下的段，结果与一次算完相同。
  function boundsOf(scene,id){
    let b=sizes.get(scene);
    if(!b||b.id!==id){
      b={id,r2:(id==='metro'?53:id?34:50)**2,index:0,range:true,
        minU:1e3,minV:1e3,low:1e3,maxU:-1e3,maxV:-1e3,top:-1e3,far:0};
      sizes.set(scene,b);
    }
    return b;
  }
  function measurePart(p,b,limit){
    const stop=min(p.length,b.index+limit),r2=b.r2;
    if(b.range){
      let {minU,minV,low,maxU,maxV,top}=b;
      for(let i=b.index;i<stop;i+=3){
        const u=p[i],v=p[i+1],z=p[i+2];
        if(!(z>=-120&&z<=144&&(u-24)**2+(v-24)**2<=r2))continue;
        minU=min(minU,u);maxU=max(maxU,u);minV=min(minV,v);maxV=max(maxV,v);
        low=min(low,z);top=max(top,z);
      }
      Object.assign(b,{minU,minV,low,maxU,maxV,top,index:stop});
      if(stop===p.length){
        b.cu=(minU+maxU)*.5;b.cv=(minV+maxV)*.5;b.cz=(top+low)*.5;
        b.index=0;b.range=false;
      }
    }else{
      const {cu,cv,cz}=b;
      let far=b.far;
      for(let i=b.index;i<stop;i+=3){
        const u=p[i],v=p[i+1],z=p[i+2];
        if(!(z>=-120&&z<=144&&(u-24)**2+(v-24)**2<=r2))continue;
        far=max(far,8*((u-cu)**2+(v-cv)**2)+1.155**2*(z-cz)**2);
      }
      b.far=far;b.index=stop;
      if(stop===p.length)b.rad=max(sqrt(far),21);
    }
  }
  function warm(scene,id){
    if(typeof WeakRef!=='function'||typeof setTimeout!=='function')return;
    const b=boundsOf(scene,id);
    if(b.rad||b.queued)return;
    b.queued=true;
    // 放弃一扇尚未打开的门时，不用延长整张网格的寿命。
    const ref=new WeakRef(scene);
    function step(){
      const item=ref.deref();
      if(!item||b.rad||sizes.get(item)!==b)return;
      const exit=performance.now()+1.3;
      do{measurePart(item.p,b,3*24576);}while(!b.rad&&performance.now()<exit);
      if(!b.rad)setTimeout(step,6);
    }
    setTimeout(step,8);
  }
  function envelope(scene,id){
    const b=boundsOf(scene,id);
    while(!b.rad)measurePart(scene.p,b,scene.p.length);
    return b;
  }
  // 海平面、草坡、港口各有自己的盛托高度，单位为球半径。保持地平线以下
  // 的空间能盛下根系或浅海。极高的树冠和偏远的物件不再把整座城缩小。
  function repose(id,top){
    const sea=['beach','sea','metro','brook'].includes(id);
    const ice=['antarctic','snow'].includes(id);
    const dry=['desert','savanna'].includes(id);
    const ground=!id?-.234:id==='metro'?-.27:id==='sea'?-.078:id==='antarctic'?-.098:sea?-.166:-.164;
    const unit=!id?86:id==='metro'?94:id==='brook'?63:id==='sea'?54:id==='beach'?58:
      max(61,min(72,top*1.3+3));
    const level=sea?ground+(P.DEST.B[id].wl||0)*1.155/unit+(id==='brook'?.034:-.004):
      ground+(!id?-.042:ice?.042:dry?.039:.061);
    const material=sea?1:ice?2:dry?3:!id?6:0;
    return {level,ground,unit,material};
  }
  // 未转过转盘时，每个地点选一条能同时看到主建筑、道路和活动场地的方向。
  // 手动角度在 worldWindow 中优先，切换地点或重启时不重置。
  const openings={
    farm:[-.826,.595],garden:[-1.891,.674],orchard:[-1.62,.716],forest:[-1.331,.613],
    coffee:[-1.97,.651],pasture:[-.491,.604],metro:[.562,.395],brook:[-.588,.592],
    mountain:[-.53,.544],academy:[-.295,.473]
  };
  function initial(id,under){
    const [yaw,pitch]=under?(!id?[2.12,.728]:[1.18,.427]):openings[id]||[-.295,.455];
    return {yaw,pitch};
  }
  // 用与实际海床顶点一致的高程，区别海床高度与生物在海床以上的高度。
  // 前两通道保存同一标高，用实景三角面的重心权重读取。第三通道是到真实岛缘的距离。
  const sounding=new WeakMap();
  function depths(gl,id){
    let slot=sounding.get(gl);
    if(!slot){
      slot={chart:gl.createTexture(),data:new Uint8Array(64*64*4)};
      sounding.set(gl,slot);
      gl.canvas.addEventListener('webglcontextlost',()=>sounding.delete(gl),{once:true});
    }
    if(slot.id===id)return slot.chart;
    const {data,chart}=slot;
    for(let i=0;i<4096;i++){
      const z=P.DEST.surfZ(id,(i%64)-8,Math.floor(i/64)-8);
      const q=Math.round(min(65535,max(0,((Number.isFinite(z)?z:0)+32)*1024)));
      const x=(i%64)-32,y=Math.floor(i/64)-32;
      const gap=P.DEST.coastRadius(Math.atan2(y,x),id)-Math.hypot(x,y);
      data[4*i]=q>>8;data[4*i+1]=q&255;
      data[4*i+2]=Math.round(min(255,max(0,84+gap*50)));
      data[4*i+3]=255;
    }
    gl.bindTexture(gl.TEXTURE_2D,chart);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,64,64,0,gl.RGBA,gl.UNSIGNED_BYTE,data);
    slot.id=id;
    return chart;
  }
  function slice(id,fp){
    const dry={floor:0,boost:0,lip:0,cut:id==='brook'?4:0,r:0};
    if(!fp?.swim||!fp.under)return dry;
    if(!id){
      // 林间泉的位置、深度和横纵半径来自实际泉床，不借主岛的包围圆。
      // 最深沙台坐在球底，稍送近远岸根须，近岸按相机方向压低，给鱼群留出视廊。
      const {SPRING:s,FLOOR:floor,WL:water}=P.CITY;
      const r=Math.max(s.ru,s.rv),unit=r*2.365;
      return {cu:s.u,cv:s.v,floor,boost:Math.min(1.34,.842*unit/(1.155*(water-floor))),
        lip:water+.004,r:r+1.08,ru:s.ru,rv:s.rv,unit,cut:1};
    }
    const water=P.DEST.B[id]?.wl;if(!Number.isFinite(water))return dry;
    const {u,v,z}=fp.q,bed=P.DEST.surfZ(id,u,v);
    // 自然水域只取当前潜水点一带的真实海床、鱼和水草，礁盘没有遗迹。
    const floor=Math.max(water-19,Math.min(water-2.4,Number.isFinite(bed)?bed:z-2,z-.346));
    const reach=Math.min(12.1,Math.max(8.2,6.52+(water-floor)*.59));
    const unit=reach*2.417;
    return {cu:u,cv:v,floor,boost:Math.min(2.65,.893*unit/(1.155*(water-floor))),
      lip:water-.117,r:reach,unit,cut:2};
  }
  const report={};
  function camera(scene,id,size,free,fp){
    const {yaw,pitch}=free;
    // 从纵谷折回球面时取正在行走的山径断面。主角和灯火都留在原地。
    const land=fp?.depth,q=fp?.q;
    const {rad,low,top}=land?{rad:17.685,low:q.z-26,top:q.z+31}:envelope(scene,id);
    const water=land?{floor:q.z,cu:q.u,cv:q.v,boost:0,cut:0,r:0,lip:q.z}:slice(id,fp);
    const submerged=water.cut===1||water.cut===2;
    const {ground,level,unit,material}=land?
      {ground:-.219,level:-.268,unit:land.run?.k===0||land.run?.k===3?21.7:land.index<0?23.3:land.index===3?33.62:45.48,material:5}:submerged?
      {ground:water.cut===1?-.232:-.227,level:water.cut===1?-.262:-.227,unit:water.unit,material:water.cut===1?7:8}:repose(id,top);
    const cu=water.cu??(id==='metro'?23:24),cv=water.cv??(id==='metro'?20:24);
    const cz=water.floor-ground*unit/(1.155*(water.boost||1));
    const side=roundSide(size);
    const u=side/(2*unit);
    const a=2*sin(pitch),b=1.155*cos(pitch);
    const azimuth=atan2(sin(yaw)-cos(yaw),-cos(yaw)-sin(yaw));
    const eye=[cu-cos(azimuth)*cos(pitch)*.79*rad,cv-sin(azimuth)*cos(pitch)*.79*rad,cz+sin(pitch)*2.03*rad];
    const sky={yaw:azimuth,pitch:.134-.173*sin(pitch),eye,fov:1.9};
    Object.assign(report,{cu,cv,cz,rad,low,top,yaw,pitch,side,id,ground,level,unit,material,water,submerged});
    return {w:side,h:side,ox:unit-2*(cu-cv),oy:unit-(cu+cv)*a+cz*b,k:u,msaa:true,
      camC:[cu,cv],pitch:[a,b],yaw,center:[cu,cv,cz],radius:max(74,rad*1.095),
      crystal:{id,sky,water,submerged,unit:[ground,1/unit,cos(pitch),sin(pitch)],level,material,yaw,pitch,reduced:G.save.settings.reduceMotion},
      posterize:0,mirror:false,cel:false,clip:null,vox:false,motionShadows:false};
  }
  // 球内和近景共用一条以主角为终点的镜轨。用眼前实际的焦平面作为终点，
  // 从正面、背面和任意俯仰角出发都能准确接到玩家上次选定的视线。
  const ramp=(a,b,x)=>{
    const t=min(1,max(0,(x-a)/(b-a)));
    return t*t*(3-2*t);
  };
  const blend=(a,b,t)=>a+(b-a)*t;
  const logmix=(a,b,t)=>Math.exp(blend(Math.log(a),Math.log(b),t));
  const wrap=a=>atan2(sin(a),cos(a));
  const MU=2.83,MZ=1.155;
  const vec=(yaw,pitch)=>[cos(yaw)*cos(pitch),sin(yaw)*cos(pitch),sin(pitch)];
  function rail(plan,route,opened,profile){
    const {yaw0,delta,angle,cam,end,aim,cu,cv,base,inv,floor,back}=plan;
    const {low}=route;
    // 先把视距收稳，再落下相机。否则下降最后一小段会越过门扇前沿。
    // 林间泉离北岸很近。先把相机送进岩洞，再把视线放平，
    // 避免从背面越过水下石坎，或在高处过早显示水面以上的天空。
    const t=ramp(.146*low,plan.basin?.815:.943,opened);
    // 从剖面潜入时提前收起俯角。遇水面之前仍在球内，镜头下潜后才看见头顶的波纹。
    const lean=ramp(.02,plan.basin?.803:route.under?.703:.856,opened);
    const swing=route.under?ramp(.146,.497,opened)*(1-ramp(.488,.824,opened)):
      ramp(.146,.634,opened)*(1-ramp(.638,.993,opened));
    const yaw=yaw0+delta*ramp(.018,.819,opened)+profile[1]*swing;
    const bend=blend(-angle.pitch,cam.pitch,lean)-(.263+.434*low)*4*lean*(1-lean);
    const pitch=min(1.539,max(-1.539,blend(bend,-1.31,swing*profile[0])));
    const arm=vec(yaw,pitch);
    const focal=logmix(4.67,1/Math.tan(cam.fov*.5),ramp(.124,.877,opened));
    // 高时走远，低时靠近。缩放在对数域保持速度连续。
    const choose=ramp(.047+.13*low,.673,opened);
    const target=[(aim[0]-cu)*MU*inv,(aim[1]-cv)*MU*inv,base+(aim[2]-floor)*MZ*inv].map(x=>x*choose);
    const dist=focal*logmix(1,back*inv*Math.tan(cam.fov*.5),t);
    const at=target.map((p,i)=>p-arm[i]*dist);
    const eye=[cu+at[0]/(MU*inv),cv+at[1]/(MU*inv),floor+(at[2]-base)/(MZ*inv)];
    return {eye,arm,dist,pitch,yaw,target,focal};
  }
  // 简单的水平直推最安静。在同一批碰撞体里沿候选路径试走，能从旁边过便不爬升，
  // 若有门楼则走上方。只在开始或换场时选路，手动反向不会临时改道。
  const routes=[[0,0],[.37,0],[.681,0],[1,0],[.36,-.57],[.36,.57],[.78,-.63],[.78,.63]];
  function survey(plan,route,probe){
    if(!probe){route.profile=routes[0];return;}
    let best=Infinity;
    for(const profile of routes){
      let missed=0,bumped=0;
      for(let k=0;k<=29;k++){
        const t=.373+k*.02;
        const {eye,arm,dist}=rail(plan,route,t,profile);
        const range=dist/plan.inv;
        const direct=probe(...eye);
        let impact=0;
        const reach=min(range-2.18,18*MU);
        for(let d=.312;d<reach;d+=max(.38,.033*d)){
          const p=probe(eye[0]+d*arm[0]/MU,eye[1]+d*arm[1]/MU,eye[2]+d*arm[2]/MZ);
          impact=max(impact,p*(d<2.82?1:.256));
          if(impact>=1)break;
        }
        bumped+=direct;
        missed+=impact;
      }
      const cost=missed+5*bumped+.274*profile[0]+.37*abs(profile[1]);
      if(cost<best){
        best=cost;route.profile=profile;route.blocked=missed>.9||bumped>0;
      }
      if(cost<.2)break;
    }
  }
  function optics(f,angle,cam,scene,id,player,probe){
    const {world,ball,box}=f;
    const opened=1-f.u,ratio=box.w/box.h,aspect=world.w/world.h;
    if(!f.optics||aspect!==f.optics.aspect||world.h!==f.optics.side){
      // 保持多重采样附件大小固定。屏幕实际的宽高比由镜头和取样区分别处理。
      const desired=max(roundSide(ball.size),world.h*min(2,window.devicePixelRatio||1));
      const h=max(256,min(desired,874/sqrt(max(1,aspect))))|0;
      f.optics={w:Math.round(h*aspect),h,aspect,side:world.h};
    }
    // 球直径可能只有展开宽度的三分之一。保持物理像素与采样倍率，
    // 仅缩放绘制视区，不随手势逐帧重分配画布、多采样附件和折射纹理。
    const h=min(f.optics.h,roundSide(box.h)),w=min(f.optics.w,Math.round(h*aspect));
    const yaw0=-.75*PI-angle.yaw;
    if(!f.route||f.route.id!==id||f.route.under!==!!player.under){
      const turn=wrap(cam.yaw-yaw0);
      // 极端背面和朝下的起点先还原地平线，避免穿过玻璃底部和岛根。
      const low=ramp(.06,1.539,-angle.pitch);
      f.route={id,turn,low,under:!!player.under};
      f.timeBase??=f.duration;
      f.duration=f.timeBase+345+low*454+ramp(.84,PI,abs(turn))*365;
    }
    const {low}=f.route;
    // 跨过 ±π 时仍沿之前的短弧走。只改变镜头，主角转向和自己的视角偏好不动。
    const delta=f.route.turn+=wrap(cam.yaw-yaw0-f.route.turn);
    const options=camera(scene,id,ball.size,angle,player);
    const {crystal,camC:[cu,cv]}=options;
    const {unit:[base,inv],water,sky}=crystal;
    const end=vec(cam.yaw,cam.pitch);
    const back=max(3.56,(cam.third||0)*MU);
    const aim=cam.eye.map((q,i)=>q+end[i]*back/(i===2?MZ:MU));
    const basin=water.cut===1;
    const plan={angle,yaw0,delta,cam,end,aim,back,cu,cv,base,inv,floor:water.floor,basin};
    if(!f.route.profile)survey(plan,f.route,probe);
    const {eye:origin,dist,pitch,yaw,target,focal}=rail(plan,f.route,opened,f.route.profile);
    const free={yaw:-.75*PI-yaw,pitch:-pitch};
    options.w=w;options.h=h;options.lensBuffer=f.optics;options.yaw=free.yaw;
    options.pitch=[-2*sin(pitch),1.155*cos(pitch)];
    crystal.yaw=free.yaw;crystal.pitch=-pitch;
    crystal.unit=[base,inv,cos(pitch),-sin(pitch)];
    sky.yaw=yaw;
    const fov=2*atan2(1,focal);
    const position={...cam,eye:origin,yaw,pitch,fov};
    const unfold=ramp(.074+.144*low,.563,opened);
    const A=(cos(free.yaw)+sin(free.yaw))*Math.SQRT1_2,B=(cos(free.yaw)-sin(free.yaw))*Math.SQRT1_2;
    // 室内没有能绕过屋顶的路线时，让最近的剖面贴着室内摆设展开。
    // 连续抬起前裁面，不让瓦片、礁块或一整面墙充满屏幕。
    const peel=ramp(.344,.609,opened)*(1-ramp(.755,.947,opened));
    // 有前裁面的水网会露出岸上景物。接近水面前还原正常近裁距，
    // 水越浅越不能用房间的剖切距离。湖底的沙丘必须延伸到取景框底边。
    const release=basin?ramp(.597,.782,opened):ramp(.458,.649,opened);
    const clear=player.under?peel*(1-release):f.route.blocked?peel:0;
    const close=blend(back,min(4.68,back),ramp(.4,.648,opened)*(1-ramp(.735,.903,opened)));
    const near=.25+max(0,dist/inv-close-.38)*clear;
    crystal.travel={
      lens:[opened,ratio,2*f.inset/box.h,2*f.radius/box.h],
      aim:[target[0]*B-target[1]*A,target[0]*A+target[1]*B,target[2],unfold],
      focus:[...target,unfold],
      rail:[focal,dist,ratio,max(near*inv,.186*dist*(1-unfold))]
    };
    const skyMix=ramp(.056,.577,opened);
    sky.pitch=blend(sky.pitch,pitch,skyMix);sky.fov=blend(sky.fov,fov,skyMix);sky.eye=origin;
    options.projectionRatio=ratio;
    // 展平以后两条着色通道使用完全相同的透视和时刻。只在光源交接的几帧
    // 叠印室内阴影、玻璃折射及水雾。水面以上严禁混入岸上的天空与树影。
    let light=ramp(.577,.73,opened);
    if(player.under){
      const line=basin?P.CITY.WL:water.lip+.117;
      const depth=line-origin[2];
      const inWater=ramp(.045,Math.max(.46,(line-cam.eye[2])*.932),depth);
      // 真实水面和近裁面的交线不能投进画框，否则上沿会出现一条漏光带。
      const flooded=ramp(basin?.783:.655,basin?.942:.918,opened)*inWater;
      light=max(ramp(.923,.991,opened),flooded);
    }
    return {far:light<1,light,near,lens:options,w,h,share:ratio/aspect,camera:position};
  }
  function roundSide(size){
    const scale=max(1.25,min(window.devicePixelRatio||1,2.1));
    return max(216,min(1088,Math.ceil(size*scale/16)*16));
  }
  // 单独一道有深度的实体剖面。射线与球内壁、地层顶面精确求交，和真实场景
  // 使用同一透视与深度。港湾的水贴着玻璃，岩根下沉到球底。转动时纹理跟地形走。
  const BED=()=>`#version 300 es
  precision highp float;
  in vec2 p;
  uniform vec3 right0,up0,axis0,sun0;
  uniform vec4 level0;
  uniform vec3 field;
  out vec4 o;
  uniform vec4 rail,focus;
  const float R=.943;
  float h21(vec2 a){vec3 b=fract(a.xyx*vec3(.1031,.1030,.0973));b+=dot(b,b.yzx+33.33);return fract((b.x+b.y)*b.z);}
  // 地层和水面的细纹复用世界的格点表。用纹理线性采样代替逐层计算随机数，
  // 跨经线时只接合纹理本身，无需在第二条子午线上重算一整套岩根、鱼群与灯光。
  uniform highp sampler2D terrainGrain;
  float n2(vec2 a){
    vec2 f=fract(a);
    return textureLod(terrainGrain,(floor(a)+f*f*(3.-2.*f)+.5)/1024.,0.).r;
  }
  float ns(vec2 p){return n2(p);}
  ${P.g3.waterSource}
  ${P.g3.lagoonSource}
  float ringGrain(vec2 p,float theta,float scale){
    float n=n2(p);
    if(abs(theta)<2.91)return n;
    float width=sign(theta)*6.283185307*scale;
    return mix(n,n2(p-vec2(width,0)),.5*smoothstep(2.91,3.14159265,abs(theta)));
  }
  float sqr(float s){return s*s;}
  float line(float x,float w,float aa){return 1.-smoothstep(w-aa,w+aa,abs(x));}
  // 从极低的位置才会看见镶嵌在岩根里的小小印记。海港用风向星，林地用叶，
  // 田野用麦穗，冰原用六角冰晶，林间泉用十二瓣睡莲。
  float shaft(vec2 v,vec2 a,vec2 b,float w,float aa){
    vec2 d=b-a;float u=clamp(dot(v-a,d)/max(.00001,dot(d,d)),0.,1.);
    return line(length(v-a-d*u),w,aa);
  }
  float oval(vec2 v,vec2 dir,vec2 extent,float aa){
    vec2 q=vec2(dot(v,dir),dot(v,vec2(-dir.y,dir.x)))/extent;
    float d=dot(q,q);
    return 1.-smoothstep(1.-aa,1.+aa,d);
  }
  vec3 seal(vec3 c,vec2 xy,float glint,float aa){
    float r=length(xy);
    if(r>.376)return c;
    float a=atan(xy.y,xy.x+1.e-6),type=field.z;
    vec3 base=vec3(.104,.19,.22);
    vec3 gold=mix(vec3(.596,.344,.172),vec3(.987,.83,.514),glint);
    vec3 nacre=mix(vec3(.261,.588,.612),vec3(.842,.922,.829),glint);
    float boundary=.242+.003*sin(7.*a);
    float cut=r-boundary;
    c=mix(c,base,.737*(1.-smoothstep(.0,.006,cut))+.147*(1.-smoothstep(.01,.072,cut)));
    float ring=max(line(cut,.0042,aa),line(cut-.021,.0025,aa));
    float marks=line(cut-.012,.009,aa)*smoothstep(.828,.981,cos(36.*a));
    float root=pow(.5+.5*cos(9.*a),5.);
    float vines=.5*line(cut-.038-.048*root,.0026,aa);
    float dots=smoothstep(.939,.99,cos(9.*a))*line(cut-.092,.0051,aa);
    c=mix(c,gold,max(max(ring,marks),max(vines,dots)));
    float metal=0.,fill=0.;
    if(type==1.||type==6.){
      // 麦穗和庄园里的一小枝嫩叶。
      float n=type==1.?4.:3.;
      metal=shaft(xy,vec2(0,-.193),vec2(0,.151),.0063,aa);
      vec2 q=vec2(abs(xy.x),xy.y);
      for(float i=0.;i<4.;i++){
        if(i>=n)break;
        float b=i/(n-1.);
        vec2 dir=normalize(vec2(.71,.67+.47*b));
        vec2 center=vec2(.058-.017*b,-.104+.204*b);
        vec2 size=type==1.?vec2(.055,.017):vec2(.071,.025);
        float blade=oval(q-center,dir,size,38.*aa);
        fill=max(fill,blade);
        float stroke=shaft(q,center-dir*(size.x+.023),center+dir*(size.x*.8),.0024,aa);
        metal=max(metal,type==1.?blade:stroke);
      }
      metal=max(metal,oval(xy-vec2(0,.164),vec2(0,1),vec2(.038,.017),aa*25.));
    }else if(type==2.){
      vec2 q=r*vec2(cos(mod(a+.523599,1.047198)-.523599),abs(sin(mod(a+.523599,1.047198)-.523599)));
      metal=max(shaft(q,vec2(0),vec2(.196,0),.006,aa),shaft(q,vec2(.107,0),vec2(.154,.046),.005,aa));
      fill=max(shaft(q,vec2(.068,0),vec2(.119,.048),.004,aa),line(length(q-vec2(.188,0)),.014,aa));
    }else{
      float n=type==3.?4.:type==4.?12.:type==5.?5.:8.;
      float w=cos(a*n);
      float tip=.057+(type==3.?.158:.131)*pow(.5+.5*w,type==3.?4.:1.72);
      if(type==3.)tip=max(tip,.051+.091*pow(.5-.5*w,5.));
      fill=(1.-smoothstep(tip-aa,tip+aa,r))*(.33+.61*smoothstep(-.16,.16,sin(n*a)));
      metal=max(line(r-tip,.0028,aa*1.4),line(r-.038,.005,aa));
      fill=max(fill,1.-smoothstep(.028,.033,r));
    }
    c=mix(c,nacre,fill*.89);
    return mix(c,gold,metal);
  }
  // 透亮水色、浮游光斑、近岸碎浪和深处的鱼群，纹理按球面经纬展开。
  vec3 ocean(vec3 q,float h,float theta,float aa,float t,float gloss,bool lid){
    float z=clamp(h/(R+level0.x),0.,1.);
    float seam=lid?0.:theta;
    vec2 d=lid?q.xy:vec2(theta,h);
    vec2 uv=d*vec2(8.,15.);
    float f=ringGrain(uv*.92+vec2(.24*t,-t*.14),seam,8.*.92);
    float slope=ringGrain(uv*vec2(1.12,.16)+f*.46-t*.048,seam,8.*1.12);
    float drift=ringGrain(uv*vec2(1.07,1.33)-f*.8+vec2(.09*t,.13*t),seam,8.*1.07);
    float ripples=sin(11.*uv.y+3.4*f+drift*8.+.84*t);
    float edgeWaves=smoothstep(.65,.98,ripples)*smoothstep(.39,.92,f);
    vec3 aqua=mix(vec3(.247,.513,.544),vec3(.059,.313,.399),smoothstep(.0,.51,z));
    aqua=mix(aqua,vec3(.038,.147,.246),smoothstep(.22,.95,z));
    aqua=waterDye(aqua,.211+.592*uWaterTone.a,.361+.582*(1.-z));
    aqua+=vec3(.085,.115,.128)*(slope*.76+drift*.41-.33);
    aqua+=vec3(.114,.207,.231)*exp(-sqr((f-drift*.28-.526)/.041))*(1.-z)*.31;
    aqua+=vec3(.17,.404,.487)*edgeWaves*exp(-z*12.);
    if(lid){
      return mix(aqua,vec3(.845,.883,.793),.123*gloss+edgeWaves*.185+drift*.056);
    }
    // 经纬线往下收时，鱼群的横宽仍按它所在纬度的弧长换算。
    float altitude=asin(clamp(-q.z/R,-1.,1.))+asin(level0.x/R);
    float u=8.*theta/6.2831853;
    float ceilLight=smoothstep(.21,.84,ringGrain(vec2(theta*9.+z*1.63,t*.249),theta,9.));
    aqua+=vec3(.145,.247,.225)*(.61*ceilLight+.32*f)*exp(-3.*z);
    float crest=.69*ringGrain(vec2(theta*26.+t*.311,h*49.),theta,26.)+.31*ringGrain(vec2(theta*53.,h*79.+t*.196),theta,53.);
    float line0=.007+.015*crest;
    float surge=line(h-line0,.0033+.0019*crest,aa*1.33)+.68*line(h-line0*1.74,.002,aa);
    aqua+=vec3(.72,.902,.931)*(.231*surge+.12*edgeWaves)*smoothstep(.122,.667,crest);
    if(z<.81){
      // 小洋流的每一股都带着一群鱼，腹线浅，背鳍深，窄尾稍摆。
      for(int j=0;j<2;j++){
        float dir=j==0?1.:-1.;
        float cx=u*dir+t*(j==0?.059:.038)+.45*dir;
        float id=floor(cx+.5);
        float phase=h21(vec2(mod(id,8.),dir));
        float ay=.153+.169*phase+(j==0?.0:.158)+.039*sin(theta*9.+dir*t*.387);
        vec2 p0=vec2((cx-id)*.765,altitude-ay);
        float fog=1.-.26*float(j);
        float scale=.8+.34*phase;
        for(int i=0;i<5;i++){
          float f0=float(i);
          vec2 place=vec2(.077*(f0-2.),sin(f0*2.25+mod(id,8.)*1.5)*.053+(.032+.047*phase)*abs(f0-2.)*.43);
          vec2 r=(p0-place)/(.734+.34*cos(f0*2.4+phase));
          r.y-=.005*sin(9.*p0.x+t*1.42+2.*f0);
          float tail=line(r.x-.043,.013,aa)*line(r.y+.003*sin(t*5.+f0),max(0.,r.x-.031)*.62,aa);
          float body=1.-smoothstep(.89-aa*39.,1.01+aa*39.,length((r+vec2(.002,.0))/vec2(.038,.012)*scale));
          float alpha=max(body,tail)*smoothstep(.014,.142,phase);
          vec3 tone=mix(vec3(.026,.107,.18),vec3(.251,.632,.622),.51*smoothstep(-.003,.009,r.y));
          aqua=mix(aqua,tone,alpha*.772*fog);
          float spine=line(r.y+.005,.0017,aa)*line(r.x+.006,.017,aa);
          aqua+=vec3(.64,.991,.947)*(.276*spine*body*alpha);
        }
      }
    }
    vec2 spray=vec2(theta*13.52817+h*.68+t*.042,altitude*11.+t*.39);
    float air=line(length(fract(spray)-.5)-.077,.014,aa*7.)*smoothstep(.75,.989,h21(vec2(mod(floor(spray.x),85.),floor(spray.y))));
    aqua+=vec3(.62,.907,1.)*air*.234*(1.-z);
    return aqua;
  }
  // 纵剖面上一束有主根、须根和回折的根系。按球弧取长度，底部不会被抻成放射条。
  vec3 tracery(vec3 col,float theta,float depth,float grain,float aa,float weight,vec3 tint){
    float axis=theta*3.5014087+.19*sin(theta*9.)+.159*cos(theta*12.);
    float id=floor(axis+.5),seed=h21(vec2(mod(id,22.),4.57));
    float reach=.142+.395*seed;
    float u=clamp((depth+.016)/reach,0.,1.);
    float w=mix(.007,.024,seed)*(1.-u*u)*(.82+.2*grain);
    float d=(axis-id)/3.5014087;
    float turn=seed<.5?1.:-1.;
    d-=turn*(.035*cos(u*5.+seed*21.)+.011*sin(u*16.+seed*29.)+.019*u);
    d-=(grain-.5)*.021;
    float dark=line(d-.004,w*1.18,aa*1.8);
    float root=line(d,w,aa*1.53),edge=line(d+w*.54,w*.218,aa*1.19);
    for(int i=0;i<3;i++){
      float k=float(i),sign0=(i==1?-1.:1.)*turn;
      float f=(u-(.16+.176*k))*(1.61+.45*k);
      float g=clamp(f,0.,1.);
      float b=sign0*(.082+.024*cos(seed*17.+4.*k));
      float dist=d-g*b*(1.628-.63*g)+.006*sin(9.*g+k)*g;
      float width=.43*w*(1.-g),gate=smoothstep(-.05,.031,f)*(1.-smoothstep(.648,1.,f));
      root=max(root,line(dist,width,aa)*gate);
      edge=max(edge,line(dist+width*.47,.46*width,aa)*gate*.761);
      dark=max(dark,line(dist-.003,width+.001,aa)*gate);
    }
    float opacity=(1.-smoothstep(.76,1.,u))*smoothstep(.005,.042,depth)*smoothstep(.082,.52,seed);
    opacity*=weight*(.65+.35*smoothstep(.079,.74,seed))*(1.-smoothstep(.092,.139,abs((axis-id)/3.5014087)));
    col*=1.-.293*dark*opacity;
    col=mix(col,tint,.57*root*opacity);
    return mix(col,vec3(.971,.759,.427),.417*edge*opacity);
  }
  // 砂岩的断层、苔藓和石英。大轮廓用平缓色面，局部才给一条亮边。
  vec3 cliff(vec3 q,float h,float theta,float aa,float gloss,bool lid){
    float biome=level0.y;
    float mu=clamp(h/(R+level0.x),0.,1.);
    vec2 uv=lid?q.xy:vec2(theta,asin(clamp(q.z/R,-1.,1.))*.928);
    float seam=lid?0.:theta;
    float ridge=ringGrain(uv*vec2(6.,2.7),seam,6.);
    float grain=ringGrain(uv*vec2(24.,21.)+3.*ridge,seam,24.);
    float dabs=ringGrain(uv*vec2(71.,67.),seam,71.);
    float ledge=h+.082*ridge+.034*grain+.016*dabs;
    vec3 sand=vec3(.801,.592,.366),sun=vec3(.597,.406,.277),moss=vec3(.346,.483,.252);
    vec3 deep=vec3(.169,.176,.226),clay=vec3(.38,.267,.224);
    if(biome>6.5){
      moss=biome>7.5?vec3(.286,.62,.47):vec3(.19,.498,.462);
      sun=vec3(.439,.567,.611);clay=vec3(.123,.327,.361);
      sand=biome>7.5?vec3(.923,.525,.356):vec3(.314,.745,.67);deep=vec3(.057,.14,.203);
    }else if(biome==2.){
      moss=vec3(.829,.885,.944);sun=vec3(.538,.705,.79);
      clay=vec3(.224,.438,.588);sand=vec3(.855,.957,.993);
    }else if(biome==3.){
      moss=vec3(.747,.554,.387);sun=vec3(.899,.642,.363);
      clay=vec3(.588,.308,.251);deep=vec3(.269,.196,.254);
    }else if(biome==4.||biome==5.){
      moss=vec3(.252,.362,.318);sun=vec3(.352,.316,.356);
      clay=vec3(.188,.24,.268);sand=vec3(.486,.724,.672);deep=vec3(.093,.145,.217);
    }else if(biome==6.){
      moss=vec3(.403,.512,.288);sun=vec3(.68,.492,.345);clay=vec3(.41,.316,.285);
    }
    moss=mix(moss,vec3(.84,.904,.927),field.y);
    vec3 col=mix(sun,clay,smoothstep(.015,.54,mu));
    col=mix(col,deep,smoothstep(.12,.87,mu));
    float shale=cos(42.*ledge-2.5*grain+1.93*ridge);
    col+=vec3(.085,.067,.056)*(ridge+grain+.42*shale+.45*dabs-1.);
    col*=.96+.09*smoothstep(-.17,.22,shale);
    col=mix(col,sand,(.26+.13*gloss)*line(ledge-.242,.006,aa*1.8)*smoothstep(.17,.63,grain));
    col=mix(col,sand,.53*line(ledge-.377,.003,aa*1.8)*smoothstep(.21,.63,dabs));
    float weep=.097*pow(ringGrain(uv*vec2(37.,4.),seam,37.),3.);
    float rim=.014+.046*ridge+.046*grain+.019*dabs+weep;
    float turf=lid?1.:(1.-smoothstep(rim-.008,rim,h));
    float tint=.56+.56*grain+.15*dabs;
    col=mix(col,moss*tint,turf*.94);
    // 沿坡零落分布的小石英、野花和垂下的细根。
    vec2 knot=vec2(theta*11.459156,h*14.4);
    // 每种土层有不同的岩石走向，改变大小、裸露与倾角。
    float band=0.;
    for(int i=0;i<2;i++){
      vec2 grid=knot*vec2(float(i)*.75+1.,1.)+vec2(13.5*biome,.0);
      float id=floor(grid.x+.5);
      float stoneNo=mod(id,72.+54.*float(i));
      float size=h21(vec2(stoneNo,float(i)+67.));
      float small=h21(vec2(stoneNo,float(i)*6.+51.));
      vec2 st=vec2(grid.x-id,grid.y);
      st.y-=.19+.68*float(i)+1.22*size+(ridge-.5)*1.1;
      st.y+=st.x*(.81*small-.432)+.071*(grain+dabs-1.);
      vec2 uv0=st/vec2(.136+.328*size,.126+.352*small);
      float d=max(abs(uv0.x+.23*uv0.y),max(abs(uv0.y-.147*uv0.x),.728*abs(uv0.x)+.756*abs(uv0.y)));
      float stone=(1.-smoothstep(.81,1.04,d))*smoothstep(.22,.64,size);
      float ridge0=1.-smoothstep(.17,.34,uv0.y+.24*uv0.x+.35*grain);
      float glint=1.-smoothstep(-.61,-.45,uv0.y+.29*uv0.x+.22*dabs);
      vec3 chip=mix(deep,clay,.39+.68*small);
      chip=mix(chip,sand,(.123+.282*small)*ridge0+.145*glint);
      col=mix(col,chip,stone*(.58+.27*small));
      band=max(band,stone);
    }
    float sprig=smoothstep(.71,.9,dabs)*turf*(1.-band);
    col=mix(col,mix(vec3(.86,.891,.703),sand,grain),sprig*.541);
    // 有的石英沿裂隙成片，有的只露出受光的一棱。靠近底印渐隐。
    float span=asin(level0.x/R)-asin(clamp(q.z/R,-1.,1.));
    float bedrock=smoothstep(.237,.417,mu)*(1.-smoothstep(.669,.859,mu));
    float quartz=smoothstep(.727,.855,dabs)*smoothstep(.389,.69,ridge)*bedrock;
    col=mix(col,sand,.424*quartz);
    if(lid)return col;
    if((biome==0.||biome==4.||biome==6.)&&span<.671){
      col=tracery(col,theta,span,grain,aa,biome==6.?1.:.69,mix(clay,deep,.71));
    }
    vec2 polar=q.xy;
    float slate=n2(polar*14.);
    float facets=n2(polar*35.+.82*slate);
    float vein=n2(polar*6.+.31*facets);
    float amber=line(length(q.xy)-.457-.1*(vein-.51),.0042,aa);
    vec3 base=mix(deep,clay,.26*slate+.34*facets-.089);
    base*=.892+.133*slate+.072*smoothstep(.53,.578,vein);
    base=mix(base,sand,.395*amber*smoothstep(.25,.69,facets));
    base+=vec3(.168,.126,.078)*smoothstep(.776,.871,facets)*smoothstep(.361,.731,vein);
    return mix(col,base,smoothstep(.487,.879,mu));
  }
  void main(){
    float D=rail.x>0.?rail.y:4.67;
    vec3 off=right0*p.x+up0*p.y;
    if(rail.x>0.)off=(right0*p.x*rail.z+up0*p.y)*D/rail.x;
    vec3 a=off+focus.xyz;
    vec3 b=axis0-off/D;
    float k=dot(b,b),m=dot(b,a);
    float disc=m*m-k*(dot(a,a)-R*R);
    if(disc<0.)discard;
    float root=sqrt(max(0.,disc));
    float near0=(root-m)/k;
    bool lid=a.z+b.z*near0>level0.x;
    if(lid){
      if(b.z<=0.)discard;
      near0=(level0.x-a.z)/b.z;
      if(near0<(-root-m)/k)discard;
    }
    if(level0.y!=1.&&level0.y!=8.){
      // 地层上表面中间往下收，外沿生长在内壁上。射线可从碗口看进田野和树根。
      float zc=level0.x;
      float slope=.408;
      float p0=zc+slope*(dot(a.xy,a.xy)-R*R+zc*zc)-a.z;
      float p1=slope*2.*dot(a.xy,b.xy)-b.z;
      float p2=max(.000001,slope*dot(b.xy,b.xy));
      float value=p0+near0*(p1+near0*p2);
      float low=(-root-m)/k;
      float floor0=zc-.145;
      if(value<0.&&a.z+near0*b.z>floor0){
        // 靠近相机的交点在空腔里，沿射线直到碰到后沿或底面。
        float root2=sqrt(max(0.,p1*p1-4.*p2*p0));
        float back=p1>0.?(-p1-root2)/(2.*p2):2.*p0/(-p1+root2);
        float lidT=b.z>.00001?(floor0-a.z)/b.z:-10.;
        near0=max(back,lidT);
        if(near0<low||a.z+near0*b.z>zc+.0001)discard;
        lid=true;
      }
    }
    vec3 q=a+b*near0;
    if(rail.x>0.){
      if(D-near0<=rail.w)discard;
      gl_FragDepth=(1.-rail.w/(D-near0))*2400./2399.;
    }else gl_FragDepth=.5-.88*near0/(D-near0);
    float h=max(0.,level0.x-q.z);
    float light=level0.z,t=level0.w,aa=field.x;
    float facing=clamp(dot(axis0,q/R),0.,1.);
    float theta=atan(q.y,q.x+1.e-6);
    float lambert=dot(sun0,lid?vec3(0.,0.,1.):q/R);
    float gloss=clamp(.41+.67*lambert+.107*facing,.0,1.);
    if(lid&&level0.y==8.){
      o=vec4(lagoonSand(q.xy,sun0.z,light),1.);
      return;
    }
    vec3 color=level0.y==1.?ocean(q,h,theta,aa,t,gloss,lid):cliff(q,h,theta,aa,gloss,lid);
    if(lid&&level0.y>6.5){
      float sand=.51*n2(q.xy*13.)+.31*n2(q.xy*49.)+.18*n2(q.xy*132.);
      float stripe=.5+.5*cos(dot(q.xy,vec2(23.,89.))+9.*sand);
      vec3 lagoon=mix(vec3(.178,.432,.459),vec3(.612,.745,.652),sand+.04*stripe);
      color=mix(color,lagoon,.834);
    }
    if(q.z<-.796)color=seal(color,q.xy,gloss,aa);
    vec3 day=color*(.82+.43*gloss)+vec3(.046,.061,.086);
    vec3 night=color*vec3(.293,.362,.515)+vec3(.029,.052,.101);
    o=vec4(mix(night,day,light),1.);
  }`;
  // 从极简点进水晶球、在世界里展开有水晶球入口的菜单时，与角色、地形一起准备。
  // 只在明确进入世界后使用同一 WebGL 上下文。桌面宠物待机不创建第二个渲染器。
  const jobs=new WeakMap();
  function prelink(gl,enqueue,collect,parallel){
    if(!parallel||data.has(gl)||jobs.has(gl)||gl.isContextLost())return;
    const start=performance.now();
    const terrain=enqueue(VS,BED()),glass=enqueue(VS,FS);
    jobs.set(gl,{start,collect,terrain,glass,parallel});
    gl.canvas.addEventListener('webglcontextlost',()=>jobs.delete(gl),{once:true});
  }
  function resources(gl,make){
    let gem=data.get(gl);
    if(gem)return gem;
    const pending=jobs.get(gl),start=performance.now();
    jobs.delete(gl);
    const ready=pass=>!!pending&&gl.getProgramParameter(pass.program,pending.parallel.COMPLETION_STATUS_KHR);
    report.prepared=pending?start-pending.start:0;
    report.primed=!!pending&&ready(pending.terrain)&&ready(pending.glass);
    const ground=pending?pending.collect(pending.terrain):make(VS,BED());
    const mark=performance.now();
    const p=pending?pending.collect(pending.glass):make(VS,FS);
    report.rockMs=mark-start;
    report.lensMs=performance.now()-mark;
    gem={p,ground,tex:gl.createTexture()};
    data.set(gl,gem);
    gl.canvas.addEventListener('webglcontextlost',()=>data.delete(gl),{once:true});
    return gem;
  }
  function bed(gl,make,o){
    const {ground}=resources(gl,make),u=ground.u,frame=o.crystal;
    const id=frame.id;
    const {yaw,level,material,unit}=frame;
    const [,,c,s]=unit;
    const x=(cos(yaw)+sin(yaw))*Math.SQRT1_2,y=(cos(yaw)-sin(yaw))*Math.SQRT1_2;
    gl.useProgram(ground);
    gl.uniform1i(u.terrainGrain,12);
    gl.uniform3f(u.axis0,x*c,y*c,s);
    gl.uniform3f(u.right0,y,-x,0);
    gl.uniform3f(u.up0,-x*s,-y*s,c);
    gl.uniform3fv(u.sun0,o.sun);
    const travel=frame.travel;
    gl.uniform4fv(u.rail,travel?.rail||[0,0,0,0]);
    gl.uniform4fv(u.focus,travel?.focus||[0,0,0,0]);
    const lower=travel?1.14*Math.pow(ramp(.148,.536,travel.lens[0]),2):0;
    P.WATER_LIGHT?.apply(gl,u,o);
    gl.uniform4f(u.level0,level-lower,material,o.day,frame.reduced?0:o.time);
    const type=frame.submerged?4:['farm','coffee','garden','orchard','pasture','savanna'].includes(id)?1:
      material===2?2:material===1?3:id==='academy'?5:id?6:0;
    gl.uniform3f(u.field,1.58/o.w,o.snow&&!frame.submerged?1:0,type);
    gl.bindVertexArray(null);gl.depthMask(true);gl.enable(gl.DEPTH_TEST);gl.disable(gl.BLEND);
    gl.drawArrays(gl.TRIANGLES,0,3);
  }
  function sample(gl,store,w,h,bw,bh){
    const tex=store.tex||=gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
    if(store.w!==bw||store.h!==bh){
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,bw,bh,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      store.w=bw;store.h=bh;
    }
    gl.copyTexSubImage2D(gl.TEXTURE_2D,0,0,0,0,0,w,h);
  }
  function polish(gl,make,o,w,h){
    const gem=resources(gl,make);
    const {p,tex}=gem,u=p.u,frame=o.crystal,pass=frame.travel;
    const bw=o.lensBuffer?.w||w,bh=o.lensBuffer?.h||h;
    sample(gl,gem,w,h,bw,bh);
    gl.bindVertexArray(null);gl.disable(gl.DEPTH_TEST);gl.depthMask(false);gl.disable(gl.BLEND);
    try{
      gl.useProgram(p);
      gl.uniform1i(u.image0,0);
      gl.uniform4f(u.view0,w/bw,h/bh,.5/bw,.5/bh);
      gl.uniform4fv(u.open0,pass?.lens||[0,1,.018,.982]);
      P.WATER_LIGHT?.apply(gl,u,o);
      gl.uniform1f(u.diver,frame.submerged?frame.water.cut:0);
      gl.uniform4f(u.light,o.day,o.time,min(1,o.rain||0),min(1,o.flakes||0));
      gl.uniform3fv(u.sky,o.skyTop);gl.uniform3fv(u.cloud,o.skyBot);
      gl.uniform4f(u.lens,1.47/w,1.47/h,w,frame.reduced?0:1);
      gl.uniform3f(u.look,frame.yaw,frame.pitch,sin(frame.yaw));
      gl.drawArrays(gl.TRIANGLES,0,3);
    }finally{
      gl.bindTexture(gl.TEXTURE_2D,null);
      gl.enable(gl.DEPTH_TEST);gl.depthMask(true);
    }
  }
  let page=null,when=0,signature='',motion=null;
  // 手指转动的是整件玻璃里的世界。每帧改变三维观察角度即可，转动途中复用不超过
  // 49 毫秒的动态顶点。游戏时钟和人物交互正常更新。切换地点、下潜或换角时立即丢弃。
  function actors(now,key,scene,make,live){
    if(!live&&motion&&motion.key===key&&motion.scene===scene&&now>=motion.at&&now-motion.at<49){
      report.hits=(report.hits||0)+1;
      return motion.meshes;
    }
    const meshes=make();
    motion={key,scene,at:now,meshes};
    report.samples=(report.samples||0)+1;
    return meshes;
  }

  function paint(ctx,L,now,id,key,render,live=false){
    const {yaw,pitch}=P.WORLD_WINDOW.angles(),size=L.vw;
    const side=roundSide(size),k=[id,key,yaw,pitch,side].join('/');
    // 观察时逐帧响应。放在桌面时，风吹云影按较慢的节拍更新，生活时钟仍继续。
    const gap=document.hidden?1250:G.save.settings.reduceMotion?290:live?0:117;
    const redraw=!page||signature!==k||now-when>=gap||now<when;
    if(redraw){
      const image=render({yaw,pitch},size,side);
      if(!image)return;
      if(!page)page=document.createElement('canvas');
      if(page.width!==side||page.height!==side){
        page.width=page.height=side;
      }
      const out=page.getContext('2d');out.globalCompositeOperation='copy';
      out.drawImage(image,0,image.height-side,side,side,0,0,side,side);
      signature=k;when=now;
      report.frames=(report.frames||0)+1;
    }
    ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
    ctx.drawImage(page,L.vx0,L.vy0,L.vw,L.vh);ctx.restore();
  }
  function close(){page=null;when=0;signature='';motion=null;}
  P.CRYSTAL={initial,warm,optics,prelink,depths,actors,paint,camera,bed,polish,close,report,canvas:()=>page};
})();
