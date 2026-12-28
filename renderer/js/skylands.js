// 将各岛实景的简化网格放入同一片深度空间。先绘云海，岛会被本地墙、树和桥挡住。
// 所有坐标来自 AIRWAYS，空中的镜头与甲板上的眼睛采用相同的视场、方向和量尺。
(function(){
  'use strict';
  const P=window.PP,A=P.AIRWAYS,states=new WeakMap();
  const vert=`#version 300 es
  precision highp float;
  layout(location=0) in vec3 local;
  layout(location=1) in vec3 dye;
  layout(location=2) in vec3 face;
  layout(location=3) in vec4 pane;
  uniform float uPane[31];
  uniform vec3 uShift,uSun,uAmbient,uDirect,uGround,uHaze;
  uniform vec4 uView,uMist,uWaterTone;
  ${P.AIR_COLUMN||''}
  uniform vec2 uLens,uMirror;
  out vec3 color;
  out float fog;
  out vec3 vPlace,vPigment,vLight,vSash;
  out vec4 vCliff;
  void main(){
    float paneRoom=pane.x;
    vSash=vec3(pane.yz/255.,pane.x>.5&&pane.x<31.5?pane.w:0.);
    vPlace=local/128.;
    vec3 p=vPlace+uShift;
    float side=-p.x*uView.y+p.y*uView.x,front=p.x*uView.x+p.y*uView.y;
    float y=p.z*uView.z-front*uView.w,z=front*uView.z+p.z*uView.w;
    float depth=2.83*z;
    float near=.25,far=600.;
    float clip=(depth*(far+near)-2.*far*near)/(far-near);
    // 超出本地网格的深度区间后接一段更平缓的远景透视。不得盖住本岛透明玻璃和水。
    if(depth>268.)clip=depth*(.999992-1.6/(depth+1295.));
    // 倒影的虚像相机在海面下，沿水面斜切近裁剪面。海底岩根不会遮住水上房屋。
    // 每条射线上，水面以后的 clip/w 仍随距离单调增加。正片保持原有深度。
    if(uMirror.x>0.)clip=uMirror.x*(p.z-uMirror.y)-depth;
    gl_Position=vec4(2.83*side*uLens.x,2.83*y*uLens.y,clip,depth);
    vec2 xy=face.xy/127.5-1.;
    vec3 n=normalize(vec3(xy,sqrt(max(0.,1.-dot(xy,xy)))*(face.z>=32.?-1.:1.)));
    if(dot(n,p)>0.)n=-n;
    float mat=mod(face.z,32.);
    vCliff=vec4(mat==28.?1.:0.,n.z,mat==8.?1.:0.,mat==10.&&abs(n.z)<.61?1.:0.);
    float L=clamp(dot(n,uSun),0.,1.),sun=smoothstep(.075,.53,L),upper=smoothstep(-.89,.79,n.z);
    vec3 terrain=dye;
    vec3 pigment=terrain;
    // 只让当地的草、浅色落叶和向阳岸台换季；常绿针叶、岩缝、热带与洞顶各守本色。
    if(mat==8.||mat==20.||mat==4.||mat==15.||mat==31.){
      float green=smoothstep(.018,.175,terrain.g-terrain.b)*smoothstep(-.05,.11,terrain.g-terrain.r);
      float sheet=mat==4.||mat==15.?1.:smoothstep(.236,.59,terrain.g);
      float fall=smoothstep(.23,.65,uMist.z)*(1.-smoothstep(.7,1.,uMist.z));
      vec3 heather=mix(vec3(.647,.416,.256),vec3(.778,.659,.411),smoothstep(.315,.69,terrain.g));
      pigment=mix(pigment,heather,.676*fall*green*sheet);
      float rime=smoothstep(.68,1.,uMist.z)*(.324+.48*upper)*sheet;
      pigment=mix(pigment,vec3(.835,.889,.903),rime);
    }
    if(mat==29.)pigment=mix(pigment,uWaterTone.rgb,.414+.475*uWaterTone.a);
    if(mat==10.||mat==22.)pigment=mix(pigment,uWaterTone.rgb,.127+(.36-.239*vCliff.w)*uWaterTone.a);
    // 同近景的天光、地面返色和暖阳。上方有树冠时压低阴影，背光的岩根带一点幽蓝。
    vec3 amb=mix(uGround,uAmbient,n.z*.5+.5);
    float crown=smoothstep(-12.,5.,local.z/128.);
    vec3 shadow=amb*vec3(.962,.997,1.047)*1.134;
    vec3 light=(amb*.78+uDirect*(.32+.38*L))*vec3(1.008,1.,.993);
    float edgeLight=mat==8.||mat==31.?.119:mat==28.?.022:0.;
    float diffuse=(.969+.036*upper+.021*crown+edgeLight);
    color=pigment*mix(shadow,light,.886*sun)*diffuse;
    color+=vec3(.026,.029,.036)+vec3(.012,.016,.021)*(1.-sun)*(.48+.52*upper);
    // 窗户先映天，背后有亮灯的房间才透暖光。棚顶、露天连廊和温室
    // 不能在天一黑就整片变成灯。城堡读取同一个房间的开关和渐亮值。
    float source=1.;
    if(mat==24.){
      // 透光晶面承接天色，棱线本身才有细小的亮点。
      float edge=1.-abs(dot(n,p*inversesqrt(max(1.e-6,dot(p,p)))));
      float trans=.286+.241*edge+.068*uMist.w;
      color=mix(color,terrain*(.827+.17*upper)+uHaze*.082,trans);
      source=1.-trans;
    }
    if(mat==5.||mat==6.){
      float room=0.;
      if(paneRoom>31.5)room=.32+.68*uMist.w;
      else if(paneRoom>.5)room=uPane[int(paneRoom)-1];
      vec3 eye=-p*inversesqrt(max(1.e-6,dot(p,p)));
      float facing=abs(dot(n,eye));
      if(mat==5.){
        float rim=pow(clamp(1.-facing,0.,1.),3.);
        vec3 sky=uHaze*vec3(.88,.972,1.048);
        color=mix(color,sky,.27+.39*rim);
        float energy=room*(.076+.61*uMist.w)*(1.-.8*abs(n.z))*(1.-.65*rim);
        color=mix(color,vec3(1.,.758,.449)*(.868+.15*terrain.g),energy);
        source=.77-.51*energy;
      }else{
        // 灯罩、菌光、岛根晶体都有自己的原色。深处的矿脉只让棱角泛光。
        float mineral=1.-smoothstep(-11.,-2.,vPlace.z);
        float strength=mix(.69+.17*uMist.w,.397,mineral);
        if(paneRoom>.5)strength*=room;
        color=mix(color,terrain*(.811+.162*facing),strength);
        source=1.-strength;
      }
    }
    float peak=max(color.r,max(color.g,color.b));
    if(peak>.72)color*=(.72+.28*(1.-exp(-(peak-.72)/.28)))/peak;
    float r=length(p);
    fog=${P.AIR_COLUMN?'islandMist(r,uMist.x)':'0.'};
    fog=mix(fog,.98,smoothstep(423.,584.,r));
    color=mix(color,uHaze,clamp(fog,.04,.972));
    vPigment=terrain;
    float plain=1.-smoothstep(.025,.32,length(pigment-terrain));
    vLight=mix(shadow,light,.886*sun)*diffuse*
      (1.-clamp(fog,.04,.972))*mix(.12,.96,plain)*source;
  }`;
  const frag=`#version 300 es
  precision highp float;
  in vec3 color;
  in float fog;
  in vec3 vPlace,vPigment,vLight,vSash;
  in vec4 vCliff;
  uniform float uFlow;
  uniform float uShore;
  uniform highp sampler2D uGrain;
  float ns(vec2 p){
    vec2 f=fract(p);
    return textureLod(uGrain,(p-f+f*f*(3.-2.*f)+.5)/1024.,0.).r;
  }
  ${P.COAST_STONE||''}
  uniform vec3 uShift,uInkBase,uInkSpan;
  uniform highp sampler2DArray uInk;
  // 依三角面真实朝向组合三次投影。深度差太大的窗、树、山壁绝不借给前景。
  vec4 ink(vec2 q,float z,float layer,float span,vec2 dx,vec2 dy){
    vec4 mark=textureGrad(uInk,vec3(q,layer),dx,dy);
    float diff=abs((mark.a*255.-1.)/254.-z)*span;
    float k=(1.-smoothstep(.23,1.12,diff))*step(.003,mark.a);
    return vec4(mark.rgb*k,k);
  }
  vec3 wash(){
    vec3 q=(vPlace-uInkBase)/uInkSpan;
    vec3 a=dFdx(vPlace),b=dFdy(vPlace),n=cross(a,b);
    if(dot(n,vPlace+uShift)>0.)n=-n;
    vec3 w=n*n/max(dot(n,n),1.e-14);
    vec3 layer=vec3(0.,1.,2.)+step(vec3(0.),n)*3.;
    vec3 u=a/uInkSpan,v=b/uInkSpan;
    vec4 projected=ink(q.yz,q.x,layer.x,uInkSpan.x,u.yz,v.yz)*w.x+
                   ink(q.zx,q.y,layer.y,uInkSpan.y,u.zx,v.zx)*w.y+
                   ink(q.xy,q.z,layer.z,uInkSpan.z,u.xy,v.xy)*w.z;
    // 矢量 vLight 包括本地日照、积雪与远雾；不烘入固定时辰。
    return (projected.rgb-projected.a*vPigment)*vLight;
  }
  out vec4 result;
  uniform vec4 uMist;
  void main(){
    vec3 correction=uInkSpan.x>.0 ? wash():vec3(0.);
    if(uMist.y<.999){
      float d=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
      if(d>=uMist.y)discard;
    }
    vec3 tinted=color+correction;
    ${P.COAST_STONE?`
    float reach=1.-smoothstep(65.,212.,length(vPlace+uShift));
    if(vCliff.x>.001&&reach>.001){
      vec3 g=vec3(vPlace.xy+24.,vPlace.z*(2.83/1.155));
      // 在日照与雾化之前给岩石上色。把藓色直接画在受光结果上，暮色中就会浮出荧光黄带。
      vec3 stone=clamp(vPigment+correction/max(vec3(.09),vLight),.021,1.);
      vec3 rock=rockDye(stone,g,vCliff.y,1.,28,false,false,uShore,step(.86,uMist.z),g.z<-.4||length(g.xy-24.)>22.);
      tinted+=(rock-stone)*vLight*reach*smoothstep(.184,.91,vCliff.x);

    }`:''}
    // 抵港前的低机位会看见整片崖壁。保留叶簇的受光面和尖梢，随距离合成大色块。
    float rim=1.-smoothstep(58.,158.,length(vPlace+uShift));
    if(vCliff.z>.019&&rim>.001){
      vec2 plane=vec2(dot(vPlace,vec3(.719,-.74,.212)),dot(vPlace,vec3(.628,.319,-.93)));
      float small=1.-smoothstep(.031,.138,length(fwidth(plane)));
      float lobe=ns(plane*2.463),fleck=ns(plane*8.817+lobe*.81);
      float scatter=ns(plane*22.+vec2(fleck,lobe));
      float bud=smoothstep(.378,.751,.55*lobe+.313*fleck+.137*scatter);
      vec3 wash=vec3(1.18,1.146,.935)*(1.+.401*lobe+.239*bud+.168*fleck-.434);
      vec3 lime=vec3(.103,.078,.018)*smoothstep(.583,.844,fleck*.627+.373*scatter);
      vec3 patchColor=tinted*wash+lime*small*(1.-.8*uMist.w);
      tinted=mix(tinted,patchColor,rim*smoothstep(.13,.91,vCliff.z)*(.261+.739*small)*(1.-fog));
    }
    // 与近景同一时钟下的水幕，竖向流速大于横向偏折，近看有细小的泡沫。
    if(vCliff.w>.1&&rim>.001){
      vec2 plane=vec2(dot(vPlace.xy+24.,vec2(.493,1.143)),vPlace.z*(2.83/1.155));
      float t=uFlow;
      float stream=ns(plane*vec2(4.05,.16)+vec2(.19*plane.y,t*1.273));
      float splash=ns(plane*vec2(11.08,.741)+vec2(.174*stream,t*6.32));
      float bright=smoothstep(.386,.822,.52*stream+.48*splash);
      vec3 veil=mix(vec3(.453,.643,.65),vec3(.866,.913,.886),bright);
      vec3 band=mix(tinted,veil*(1.-.68*uMist.w),.766)+vec3(.047,.069,.072)*splash;
      tinted=mix(tinted,band,vCliff.w*rim*(1.-fog));
    }
    // 一根中梃、一道横档，拱肩上方用两片小叶托起尖顶。远至不足四像素时
    // 主动收掉细笔触，避免随车经过时在高光里闪动。
    vec2 aa=fwidth(vSash.xy);
    if(vSash.z>.99){
      vec2 q=vSash.xy;
      float h=abs(q.x-.5),top=1.-q.y;
      bool pointed=vSash.z<1.5;
      float shoulder=pointed?.561:.585;
      float span=max(aa.x,aa.y);
      float soft=max(.006,.566*span);
      float frame=min(h-.031,abs(q.y-shoulder)-.026);
      float border=min(.5-h,q.y);
      if(pointed){
        float leaf=abs(h-(q.y-shoulder)*.76);
        frame=min(frame,max(leaf-.019,shoulder-q.y));
        vec2 head=vec2(2.*h,max(0.,q.y-shoulder)/.439);
        border=min(border,(1.-length(head))*.45);
      }else border=min(border,top);
      float ink=1.-smoothstep(-soft,soft,min(frame,border-.049));
      float fade=(1.-smoothstep(.077,.29,span))*(1.-clamp(fog,0.,1.));
      vec3 wood=tinted*vec3(.35,.316,.336)+vec3(.038,.031,.025);
      tinted=mix(tinted,wood,ink*.915*fade);
    }
    result=vec4(clamp(tinted,.012,1.),1.);
  }`;
  // 与外海齐平的两座浅岛在远处也使用真实波面。只剔除三个点全属于水的面，
  // 不挪动共享顶点，不能扯裂相邻堤岸、礁石或植被。原测绘图仍保留完整材质。
  function islandFaces(s,data){
    const {nodes,faces}=data;
    if(!P.TIDEWATER?.draw||!P.TIDEWAY?.stop?.(s.id)?.flat)return faces;
    const deck=new Uint16Array(faces.length),lake=P.g3.MAT.lake;
    const wet=i=>(nodes[12*i+11]&31)===lake;
    let j=0;
    for(let i=0;i<faces.length;i+=3){
      const a=faces[i],b=faces[i+1],c=faces[i+2];
      if(wet(a)&&wet(b)&&wet(c))continue;
      deck[j++]=a;deck[j++]=b;deck[j++]=c;
    }
    return deck.subarray(0,j);
  }
  // 对应真实建筑的房间范围，只在第一次显示该岛时归属窗和灯具。
  // 0 为露天，1～31 是城堡的房间号，32 是沿用当地日照时刻的异地房间。
  function glazing(s,data){
    const rooms=s.id?P.DEST?.rooms?.(s.id):P.FORT?.lightBoxes?.();
    if(!rooms?.length)return null;
    const bytes=data.nodes,view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    let ids=null;
    for(let j=0;j<bytes.length;j+=12){
      const mat=bytes[j+11]&31;
      if(mat!==5&&mat!==6)continue;
      const x=view.getInt16(j,true)/128+24,y=view.getInt16(j+2,true)/128+24;
      const z=view.getInt16(j+4,true)/128*A.K;
      let best=.632,index=-1;
      for(let i=0;i<rooms.length;i++){
        const {a,b}=rooms[i];
        if(z<b[2]-.092||z>b[3]+.294)continue;
        const u=x-a[0],v=y-a[1];
        const d=b[0]<0?Math.hypot(u,v)+b[0]:
          Math.max(Math.abs(a[2]*u+a[3]*v)-b[0],Math.abs(a[2]*v-a[3]*u)-b[1]);
        if(d<best){best=d;index=i;}
      }
      if(index===-1)continue;
      ids||=new Uint8Array(bytes.length/12);
      ids[j/12]=s.id?32:index+1;
    }
    return ids;
  }
  // 保留烘焙网格里真实的尖拱/方窗轮廓。每扇窗按相连的玻璃三角形单独投影，
  // 方向取窗台弦线。这样圆塔的内弧和两边转角不会把同一条窗棂拉成两截。
  function leadwork(data,ids){
    const {nodes,faces}=data,pane=new Uint8Array(ids.length*4),parent=new Map();
    const view=new DataView(nodes.buffer,nodes.byteOffset,nodes.byteLength);
    for(let i=0;i<ids.length;i++){
      const id=ids[i];
      if(!id)continue;
      pane[i*4]=id;
      if((nodes[i*12+11]&31)===5&&P.FORT.ROOMS[id-1]?.id!=='green')parent.set(i,i);
    }
    function root(i){
      while(parent.get(i)!==i)i=parent.get(i);
      return i;
    }
    for(let i=0;i<faces.length;i+=3){
      const a=faces[i],b=faces[i+1],c=faces[i+2];
      if(!parent.has(a)||!parent.has(b)||!parent.has(c)||ids[a]!==ids[b]||ids[a]!==ids[c])continue;
      const p=root(a);
      parent.set(root(b),p);parent.set(root(c),p);
    }
    const groups=new Map();
    for(const i of parent.keys()){
      const p=root(i),j=i*12;
      if(!groups.has(p))groups.set(p,[]);
      groups.get(p).push({i,x:view.getInt16(j,true),y:view.getInt16(j+2,true),z:view.getInt16(j+4,true)});
    }
    for(const group of groups.values()){
      // 半圆拱两侧各五段曲面，木屋是有厚度的玻璃。按实测起拱点投影到同一窗格上。
      if(group.length!==15&&group.length!==8)continue;
      const levels=Array.from(new Set(group.map(p=>p.z))).sort((a,b)=>a-b);
      const arch=group.length===15;
      if(levels.length!==(arch?7:2))continue;
      const sill=group.filter(p=>p.z===levels[0]);
      let origin,dx,dy,span=0;
      for(const a of sill)for(const b of sill){
        const u=b.x-a.x,v=b.y-a.y,d=u*u+v*v;
        if(d>span){span=d;dx=u;dy=v;origin=a}
      }
      if(span<64)continue;
      for(const {i,x,y,z} of group){
        const u=((x-origin.x)*dx+(y-origin.y)*dy)/span;
        pane[4*i+1]=Math.round(Math.max(0,Math.min(1,u))*255);
        pane[4*i+2]=z===levels[0]?0:arch?143+Math.round(112*(z-levels[1])/(levels[6]-levels[1])):255;
        pane[4*i+3]=arch?1:2;
      }
    }
    return pane;
  }
  const lampPower=new Float32Array(31);
  function model(gl,cache,s){
    const data=A.shells.get(s);
    if(!data)return;
    let m=cache.models.get(s);
    if(m)return m;
    const vao=gl.createVertexArray(),v=gl.createBuffer(),e=gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,v);gl.bufferData(gl.ARRAY_BUFFER,data.nodes,gl.STATIC_DRAW);
    const faces=islandFaces(s,data);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,e);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,faces,gl.STATIC_DRAW);
    for(let i=0;i<3;i++){
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i,3,i?gl.UNSIGNED_BYTE:gl.SHORT,i===1,12,i?3+3*i:0);
    }
    const room=glazing(s,data);
    if(room){
      const panes=s.id?room:leadwork(data,room),size=s.id?1:4;
      gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,panes,gl.STATIC_DRAW);
      gl.enableVertexAttribArray(3);gl.vertexAttribPointer(3,size,gl.UNSIGNED_BYTE,false,size,0);
    }
    // 颜色按八位色表储存，第一次看到岛才展开为显存中的深度与颜色层。
    const ink=data.ink,side=ink?.side||1;
    const map=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D_ARRAY,map);
    if(ink){
      const count=ink.index.length,texels=new Uint8Array(count*4);
      for(let j=0;j<count;j++){
        const i=j*4,k=ink.index[j]*3;
        texels[i]=ink.colors[k];texels[i+1]=ink.colors[k+1];texels[i+2]=ink.colors[k+2];texels[i+3]=ink.depth[j];
      }
      gl.texImage3D(gl.TEXTURE_2D_ARRAY,0,gl.RGBA8,side,side,6,0,gl.RGBA,gl.UNSIGNED_BYTE,texels);
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    }else gl.texImage3D(gl.TEXTURE_2D_ARRAY,0,gl.RGBA8,1,1,6,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,ink?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    m={vao,count:faces.length,map,ink};
    cache.models.set(s,m);return m;
  }
  function globalEye(o){
    const s=o.arch?.station||A.get(o.horizon?.id);
    return s&&o.fp?.eye?A.toWorld(s,...o.fp.eye):null;
  }
  // 只在玩家展开世界时参加同一批着色器链接。远岛网格、颜色层和窗格仍按需上传。
  const pending=new WeakMap();
  function prelink(gl,enqueue,collect){
    if(states.has(gl)||pending.has(gl)||gl.isContextLost())return;
    const pass=enqueue(vert,frag);
    pending.set(gl,()=>collect(pass));
    gl.canvas.addEventListener('webglcontextlost',()=>pending.delete(gl),{once:true});
  }
  function draw(gl,o,make,layered=false){
    if(o.mode||o.pickAt||o.cutPass||o.immersed||o.cave||!o.fp||o.crystal&&!o.crystal.travel)return;
    const eye=globalEye(o),base=o.arch?.station||A.get(o.horizon?.id);
    if(!eye||!base)return;
    if(!A.shells.size){A.warm(base.key);return;}
    let cache=states.get(gl);
    if(!cache){
      const ready=pending.get(gl);pending.delete(gl);
      cache={program:ready?ready():make(vert,frag),models:new Map()};
      states.set(gl,cache);
      gl.canvas.addEventListener('webglcontextlost',()=>states.delete(gl),{once:true});
    }
    const p=cache.program,u=p.u,f=o.fp,h=o.horizon;
    const cy=Math.cos(f.yaw),sy=Math.sin(f.yaw),cp=Math.cos(f.pitch),sp=Math.sin(f.pitch);
    const lens=1/Math.tan((f.fov||1.15)/2),ratio=o.projectionRatio||o.w/o.h;
    const mist=.0037*(o.rain||0)+.68*((h?.mist||0)+(h?.solar?.fog||0)*.042+(o.flakes||0)*.008);
    gl.useProgram(p);gl.depthMask(true);
    gl.uniform1f(u.uFlow,o.time||0);
    if(u.uGrain)P.g3.grainLookup(u);
    gl.activeTexture(gl.TEXTURE11);gl.uniform1i(u.uInk,11);
    gl.uniform4f(u.uView,cy,sy,cp,sp);gl.uniform2f(u.uLens,lens/ratio,lens);
    gl.uniform2f(u.uMirror,o.tideMirror?.clip||0,o.tideMirror?.plane||0);
    gl.uniform3fv(u.uSun,o.sun);
    gl.uniform3fv(u.uHaze,o.skyBot.map((v,i)=>v*.76+o.skyTop[i]*.24));
    for(const s of A.all){
      const opacity=s===base?o.arch?.shell??0:1;
      if(opacity<=.001)continue;
      const x=s.x-eye[0],y=s.y-eye[1],z=(s.h-eye[2])/A.K;
      const fw=x*cy+y*sy,d=fw*cp+z*sp;
      const pad=s.radius+9;
      if(x*x+y*y+z*z>620*620||d< -pad||Math.abs(-x*sy+y*cy)*lens>d*ratio+pad*(ratio+lens)||
         Math.abs(z*cp-fw*sp)*lens>d+pad*(1+lens))continue;
      const m=model(gl,cache,s);
      if(!m)continue;
      gl.uniform3f(u.uShift,x,y,z);
      if(u.uShore)gl.uniform1f(u.uShore,(P.TIDEWAY?.WATER??-500)-s.h);
      if(u.uStratum)gl.uniform3fv(u.uStratum,P.rockWeather(s.key));
      if(!s.id&&u['uPane[0]']){
        const power=P.isle?.windowLights?.();
        lampPower.fill(0);
        // 温室的玻璃从矮墙连到穹顶。小盏照明灯只够映亮几片玻璃，不能照满整座暖房。
        if(power)for(let i=0;i<power.length&&i<lampPower.length;i++)
          lampPower[i]=power[i]*(P.FORT?.ROOMS?.[i]?.id==='green'?.236:1);
        gl.uniform1fv(u['uPane[0]'],lampPower);
      }
      const light=P.HORIZON.outerLight(s.id);
      gl.uniform3fv(u.uDirect,light.sun);
      gl.uniform3fv(u.uAmbient,light.sky);
      gl.uniform3fv(u.uGround,light.gnd);
      const masked=layered&&s===base&&opacity<.999;
      gl.uniform4fv(u.uWaterTone,P.WATER_LIGHT?.get(s.key,o.waterSeason)?.ink||[.24,.516,.585,.0]);
      gl.uniform4f(u.uMist,mist,masked?1:opacity,light.solar.season,light.lit);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY,m.map);
      if(m.ink){
        gl.uniform3fv(u.uInkBase,m.ink.low);gl.uniform3fv(u.uInkSpan,m.ink.extent);
      }else gl.uniform3f(u.uInkSpan,0,0,0);
      gl.bindVertexArray(m.vao);
      if(masked){gl.enable(gl.SAMPLE_COVERAGE);gl.sampleCoverage(opacity,false);}
      gl.drawElements(gl.TRIANGLES,m.count,gl.UNSIGNED_SHORT,0);
      if(masked){gl.sampleCoverage(1,false);gl.disable(gl.SAMPLE_COVERAGE);}
    }
    gl.bindVertexArray(null);gl.bindTexture(gl.TEXTURE_2D_ARRAY,null);gl.activeTexture(gl.TEXTURE0);
  }
  P.SKYLANDS={draw,globalEye,glazing,leadwork,prelink};
})();
