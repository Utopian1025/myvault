// 雪、冰上新雪与沙地上留下实际步行轨迹。坐标使用岛屿格数，生命周期只在本次旅行内。
(function(){
  'use strict';
  const P=window.PP=window.PP||{},MAX=24;
  const style={
    cat:[0,.235],dog:[0,.273],fox:[0,.227],arcticfox:[0,.225],fennec:[0,.174],
    tiger:[0,.344],lion:[0,.35],snowleopard:[0,.314],marmot:[0,.176],hamster:[0,.14],
    hedgehog:[0,.175],porcupine:[0,.182],capybara:[5,.232],meerkat:[5,.161],otter:[5,.204],
    monkey:[5,.22],brownbear:[5,.365],polarbear:[5,.38],
    cow:[1,.31],deer:[1,.219],yak:[1,.332],alpaca:[1,.23],sheep:[1,.23],camel:[1,.32],
    pig:[1,.209],antelope:[1,.204],hippo:[5,.32],zebra:[2,.277],
    parrot:[3,.165],chick:[3,.17],bat:[3,.137],frog:[4,.184],duck:[4,.222],
    penguin:[4,.241],seagull:[4,.194],albatross:[4,.242],dragon:[3,.308],
    rabbit:[6,.226],arctichare:[6,.25],
    seal:[7,.309],turtle:[7,.232],shark:[7,.31],gardeneel:[8,.159],
    octopus:[9,.23],crab:[10,.227]
  };
  const sole=[11,.304],paw=style.cat;
  const pattern=id=>style[id]||(P.SPR?.HUMAN?.has(id)?sole:paw);
  const sand=id=>id==='desert'||id==='beach'||id==='sea';
  function make(id){
    return {id,marks:[],left:0,count:0,side:1,order:0,bounds:new Float32Array(4),data:new Float32Array(MAX*8)};
  }
  // 用走过的距离采样，同一条路在高刷和低帧下都按步幅落点。起跳、过门、跨楼层不连线。
  function walk(f,id,u0,v0,z0,dt,now,cold,wet){
    if(!f)return;
    const q=f.q,sp=f.p?.d?.species;
    const dry=sand(id);
    if(!cold&&!dry){f.tracks=null;return;}
    const state=f.tracks?.id===id?f.tracks:(f.tracks=make(id));
    const du=q.u-u0,dv=q.v-v0,d=Math.hypot(du,dv);
    if(!sp||f.swim||f.air||f.glide||f.pose||f.p.action!=='fp'||!Number.isFinite(d)||
      Math.abs(q.z-z0)>1.08||d>Math.min(3.51,dt*50+.12)){
      state.left=0;return;
    }
    if(d<.002)return;
    const g=f.stride;
    if(g&&g.owner===f.p){
      // 拟人主角穿着靴子。以行走控制器实际交替着地的时刻留印，
      // 不能跑一次在沙上多印三对爪印，也不能倒退时鞋尖跟着掉头。
      if(g.lock||!g.visible||!g.contact.length)return;
      const fade=dry?(wet?6200:18200):(wet?11800:27600);
      const scale=g.scale*(1.155/2.83),forward=.5*g.length*g.weight*scale;
      const a=Math.cos(f.yaw),b=Math.sin(f.yaw);
      for(const {side,t} of g.contact){
        if(state.marks.length===MAX)state.marks.shift();
        const reach=side*.473*scale;
        const mark={x:u0+du*t+du/d*forward-b*reach,y:v0+dv*t+dv/d*forward+a*reach,
          z:z0+(q.z-z0)*t,a,b,kind:sole[0],r:.249*g.scale,t:now-(1-t)*dt*1000,fade,sign:side};
        state.marks.push(mark);
        // 低帧时可能先有几步物理、后有一次关节解。保留段内真实落点作保底。
        state.contact={mark,stamp:g.stamp};
      }
      return;
    }
    const [kind,r]=f.p?.d?.rainBoots?sole:pattern(sp);
    const speed=d/Math.max(dt,.001),stride=kind===8?.255:Math.max(.58,r*3.06)*(f.crouch?.84:1+.32*Math.min(1,speed/13));
    const a=du/d,b=dv/d;
    let step=state.left;
    while(step<d){
      const sign=state.side;
      const reach=kind===8?Math.sin(state.order*.64)*.052:r*(kind===7?1.02:kind===4?.74:.69)*sign;
      const k=step/d;
      // 左右掌稍微外撇，脚底中心仍按路径方向排列。
      const turn=kind===8?0:sign*(kind===4?.187:.067)+.033*Math.sin(state.order*2.14);
      const ca=Math.cos(turn),sa=Math.sin(turn);
      const fade=dry?(wet?6200:18200):(wet?11800:27600);
      if(state.marks.length===MAX)state.marks.shift();
      state.marks.push({x:u0+du*k-b*reach,y:v0+dv*k+a*reach,z:z0+(q.z-z0)*k,a:a*ca-b*sa,b:a*sa+b*ca,kind,r,t:now,fade,sign});
      state.side=-sign;state.order++;step+=stride;
    }
    state.left=step-d;
  }
  function settle(f){
    const state=f.tracks,h=state?.contact;
    if(!h)return;
    state.contact=null;
    const g=f.stride,m=h.mark,foot=g?.plant[m.sign>0?1:0];
    if(!foot?.load||g.stamp!==foot.stamp||g.owner!==f.p||g.stamp<h.stamp||
        g.stamp-h.stamp>4||Math.hypot(foot.x-m.x,foot.y-m.y)>.48*g.scale)return;
    m.a=Math.cos(foot.yaw);m.b=Math.sin(foot.yaw);
    m.x=foot.x;m.y=foot.y;
  }
  function collect(state,now){
    if(!state||!state.marks.length)return null;
    let x0=1e3,y0=1e3,x1=-1e3,y1=-1e3,count=0,k=0;
    const data=state.data;
    for(const m of state.marks){
      const life=(now-m.t)/m.fade;
      if(life>=1)continue;
      const a=Math.min(1,(1-life)*2.9),fade=a*a*(3-2*a);
      const r=m.r*1.32;
      x0=Math.min(m.x-r,x0);x1=Math.max(m.x+r,x1);y0=Math.min(m.y-r,y0);y1=Math.max(m.y+r,y1);
      data[k++]=m.x;data[k++]=m.y;data[k++]=m.z;data[k++]=fade;
      data[k++]=m.a;data[k++]=m.b;data[k++]=m.sign*(m.kind+1);data[k++]=m.r;
      state.marks[count++]=m;
    }
    state.marks.length=state.count=count;
    state.bounds[0]=x0;state.bounds[1]=y0;state.bounds[2]=x1;state.bounds[3]=y1;
    return count?state:null;
  }
  // 2 × 24 个 RGBA32F 像素。用近邻采样的参数表，避免在小显卡上占用几十个片元 uniform。
  let texture,owner;
  function bind(gl,u,state){
    if(!u.uTrackData)return;
    // 9 号位留给门后的场景，10 号给远景。足迹不能在绘制前被另一幅图覆盖。
    gl.activeTexture(gl.TEXTURE11);
    if(owner!==gl){
      owner=gl;texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
      gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA32F,2,MAX);
    }else gl.bindTexture(gl.TEXTURE_2D,texture);
    if(state){
      gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,2,state.count,gl.RGBA,gl.FLOAT,state.data);
      gl.uniform4fv(u.uTrackBounds,state.bounds);
    }
    gl.activeTexture(gl.TEXTURE13);gl.bindTexture(gl.TEXTURE_2D,stamp);gl.uniform1i(u.uTrackMark,13);
    gl.uniform1i(u.uTrackData,11);gl.uniform1i(u.uTrackCount,state?.count||0);
    gl.activeTexture(gl.TEXTURE0);
  }
  const outline=`
  float trackEllipse(vec2 p,vec2 r){return (length(p/r)-1.)*min(r.x,r.y);}
  float trackLine(vec2 p,vec2 start,vec2 end,float width){
    vec2 v=end-start,d=p-start;
    return length(d-v*clamp(dot(d,v)/dot(v,v),0.,1.))-width;
  }
  // x 为脚掌横向，y 向前。圆趾、分蹄、单蹄、爪痕、蹼痕等都在真实表面上压色。
  float impression(vec2 p,int kind){
    vec2 q=vec2(abs(p.x),p.y);
    if(kind==0||kind==5){
      bool bear=kind==5;
      float heel=trackEllipse(q-vec2(.154,-.215),vec2(.363,bear?.48:.347));
      float nearToe=trackEllipse(q-vec2(bear?.309:.228,.545),vec2(.176,.213));
      float outside=trackEllipse(q-vec2(bear?.616:.601,.281),vec2(.148,.19));
      if(bear)nearToe=min(nearToe,trackEllipse(q-vec2(0.,.615),vec2(.127,.205)));
      return min(heel,min(nearToe,outside));
    }
    if(kind==1){
      float x=q.x+.13*p.y-.302;
      float petal=trackEllipse(vec2(x,p.y-.098),vec2(.239,.697));
      return min(petal,length(q-vec2(.446,-.76))-.108);
    }
    if(kind==2){
      float shell=trackEllipse(q,vec2(.681,.829));
      float mid=trackEllipse(q+vec2(0.,.297),vec2(.349,.64));
      return max(max(shell,-mid),-p.y-.634);
    }
    if(kind==3||kind==4){
      float toe=trackLine(q,vec2(0.,-.36),vec2(.682,.588),.097);
      float shaft=trackLine(q,vec2(0.,-.35),vec2(0.,.916),.09);
      float back=trackLine(p,vec2(0.,-.324),vec2(-.209,-.744),.083);
      float web=max(q.x-.746*(q.y+.38),q.y-.566-.146*cos(q.x*9.2));
      return min(min(toe,shaft),kind==3?back:min(web,length(p+vec2(0.,.38))-.206));
    }
    if(kind==6){
      float pad=trackEllipse(q+vec2(.0,.189),vec2(.369,.72));
      return min(pad,trackEllipse(q-vec2(.147,.578),vec2(.133,.27)));
    }
    if(kind==7)return trackEllipse(vec2(p.x+p.y*.363,p.y),vec2(.436,.926));
    if(kind==8)return trackEllipse(p,vec2(.517,1.17));
    if(kind==9)return min(abs(length(p)-.37)-.112,abs(length(q-vec2(.524,.531))-.147)-.082);
    if(kind==10)return min(trackLine(q,vec2(.46,-.596),vec2(.67,-.29),.094),
      min(trackLine(q,vec2(.52,-.086),vec2(.74,.174),.093),length(q-vec2(.45,.54))-.133));
    // 有鞋腰、包边和浅刻纹的皮靴。左右脚共用镜像，前脚掌压实，内侧弓起留白。
    float x=p.x-.056*p.y+.026;
    float ball=trackEllipse(vec2(x,p.y-.358),vec2(.414,.601));
    float waist=trackLine(p,vec2(.063,.159),vec2(.101,-.366),.229);
    float arch=trackEllipse(p+vec2(.38,.259),vec2(.462,.503));
    float front=max(min(ball,waist),-arch);
    vec2 h=abs(vec2(p.x+.009,p.y+.619))-vec2(.205,.156);
    float heel=length(max(h,0.))+min(0.,max(h.x,h.y))-.129;
    float shape=min(front,heel);
    float groove=abs(fract((p.y+.32*abs(x))/.284+.5)-.5)*.284;
    float tread=min(groove,abs(p.y+.633));
    // 鞋沿压过纹路，沙粒不会排成整齐的锯齿。
    float cut=min(-.035-tread,-.112-shape);
    return max(shape,cut);
  }
  `;
  // 脚印的轮廓与时间无关。让 GPU 画一次十二组有符号距离，共用一张 384 KiB 图。
  // 每格的留边比足迹最大半径和斜光偏移都宽。两通道分别保存高低位，两者独立线性插值。
  const glyphVertex=`#version 300 es
  void main(){
    vec2 p=vec2(ivec2(gl_VertexID<<1,gl_VertexID)&2);
    gl_Position=vec4(p*2.-1.,0.,1.);
  }`;
  const glyphFragment=`#version 300 es
  precision highp float;
  ${outline}
  out vec4 mark;
  void main(){
    vec2 cell=gl_FragCoord.xy/128.;
    int kind=int(cell.x)+4*int(cell.y);
    float distanceToEdge=impression((fract(cell)-.5)*2.75,kind);
    float q=clamp(distanceToEdge*.5+.5,0.,1.)*255.;
    mark=vec4(floor(q)/255.,fract(q),0.,1.);
  }`;
  let stamp,context;
  const pending=new WeakMap();
  function prelink(gl,enqueue,collect){
    if(context===gl&&stamp||pending.has(gl)||gl.isContextLost())return;
    const job=enqueue(glyphVertex,glyphFragment);
    pending.set(gl,()=>collect(job));
  }
  function prepare(gl,compile,dispose=program=>gl.deleteProgram(program)){
    if(context===gl&&stamp)return;
    const ready=pending.get(gl);
    pending.delete(gl);
    const program=ready?ready():compile(glyphVertex,glyphFragment);
    // 足印仅创建一次。导图和传送门常已绑定各自的帧缓冲，保存并还原现场。
    const read=k=>gl.getParameter(k),viewport=read(gl.VIEWPORT),mask=read(gl.COLOR_WRITEMASK);
    const draw=read(gl.DRAW_FRAMEBUFFER_BINDING),old=read(gl.CURRENT_PROGRAM);
    const active=read(gl.ACTIVE_TEXTURE),vao=read(gl.VERTEX_ARRAY_BINDING);
    const disabled=[gl.DITHER,gl.CULL_FACE,gl.SCISSOR_TEST,gl.BLEND,gl.DEPTH_TEST];
    const enabled=disabled.filter(k=>gl.isEnabled(k));
    gl.activeTexture(gl.TEXTURE13);
    const slot=read(gl.TEXTURE_BINDING_2D);
    const fb=gl.createFramebuffer(),tex=gl.createTexture();
    try{
      gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.texStorage2D(gl.TEXTURE_2D,1,gl.RG8,512,384);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,fb);
      gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
      if(gl.checkFramebufferStatus(gl.DRAW_FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('足迹材质无法绘制');
      gl.viewport(0,0,512,384);gl.colorMask(true,true,true,true);
      for(const k of disabled)gl.disable(k);
      gl.useProgram(program);gl.bindVertexArray(null);
      gl.drawArrays(gl.TRIANGLES,0,3);
      stamp=tex;context=gl;
    }finally{
      gl.useProgram(old);gl.bindVertexArray(vao);dispose(program);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,draw);gl.deleteFramebuffer(fb);
      gl.bindTexture(gl.TEXTURE_2D,slot);gl.activeTexture(active);
      gl.viewport(...viewport);gl.colorMask(...mask);
      for(const k of enabled)gl.enable(k);
      if(stamp!==tex)gl.deleteTexture(tex);
    }
  }
  const shader=`
  uniform highp sampler2D uTrackData;
  uniform highp int uTrackCount;
  uniform vec4 uTrackBounds;
  uniform highp sampler2D uTrackMark;
  float impression(vec2 uv,int kind){
    vec2 tile=vec2(kind&3,kind>>2);
    vec2 coord=(tile+.5+uv/2.75)/vec2(4.,3.);
    vec2 bits=textureLod(uTrackMark,coord,0.).rg;
    return 2.*(bits.r+bits.g/255.)-1.;
  }
  vec3 tracked(vec3 c,vec3 p,vec3 n,bool snow){
    if(uTrackCount==0||n.z<.6||any(lessThan(p.xy,uTrackBounds.xy))||any(greaterThan(p.xy,uTrackBounds.zw)))return c;
    vec2 footprint=vec2(0.);
    vec2 lightDir=normalize(uSun.xy+vec2(.07,-.128));
    float area=max(length(fwidth(p.xy)),.002);
    for(int j=0;j<24;j++){
      if(j>=uTrackCount)break;
      vec4 pos=texelFetch(uTrackData,ivec2(0,j),0);
      vec3 d=p-pos.xyz;
      if(abs(d.z)>.88||dot(d.xy,d.xy)>.232)continue;
      vec4 axis=texelFetch(uTrackData,ivec2(1,j),0);
      vec2 uv=vec2(dot(d.xy,vec2(-axis.y,axis.x))*sign(axis.z),dot(d.xy,axis.xy))/axis.w;
      if(dot(uv,uv)>1.51)continue;
      int kind=int(abs(axis.z)+.1)-1;
      float aa=clamp(area*.54/axis.w,.031,.24);
      vec2 sun=vec2(dot(lightDir,vec2(-axis.y,axis.x))*sign(axis.z),dot(lightDir,axis.xy));
      // 负距离形成收进地表的凹槽。沿向光方向再取一次高度，内壁和挤起的雪边方向相反。
      float grain=ns(p.xy*26.3+axis.xy);
      float grit=ns(p.xy*65.1);
      float sd=impression(uv,kind)+(.064*(grain-.5)+.052*(grit-.5))*(1.-smoothstep(.045,.18,aa));
      float slope=clamp((impression(uv+.052*sun,kind)-sd)*15.5,-1.,1.);
      float mark=1.-smoothstep(-aa-.046,aa+.029,sd);
      float hollow=1.-smoothstep(-.27-aa,aa-.014,sd);
      float rim=1.-smoothstep(.0,.113+aa*.63,abs(sd-.071));
      float edge=1.-smoothstep(.007,.112+aa,abs(sd+.042));
      float deep=max(.0,mark*(.65+.28*hollow+.21*(grain-.5))+.31*edge*slope-.12*rim*slope);
      float light=max(0.,rim*(.25+grain*.43+max(.0,-slope)*.38)-edge*slope*.63);
      float alpha=pos.w*smoothstep(.6,.9,n.z)*(1.-smoothstep(.39,.88,abs(d.z)))*(1.-smoothstep(.21,.61,area/axis.w));
      footprint=max(footprint,vec2(deep,light)*alpha);
    }
    vec3 shade=snow?vec3(.636,.738,.88):vec3(.713,.629,.503);
    vec3 lip=snow?vec3(.106,.11,.124):vec3(.14,.114,.08);
    return c*mix(vec3(1.),shade,footprint.x)+lip*footprint.y*(1.-.63*uLit);
  }
  `;
  function forget(gl){
    pending.delete(gl);
    if(owner===gl)owner=texture=null;
    if(context===gl)context=stamp=null;
  }
  P.TRACKS={make,walk,settle,collect,pattern,bind,prepare,prelink,forget,shader,MAX};
})();
