// 桌面小景只画固定视角的昼景、夜景和轮廓深度。材质编号、日影和镜头与 isle3d 共用。
// 新增桌面材质时同步 test-diorama-shader.cjs。水色取像素材质，水面动画再由小景绘制。
(function () {
  const PP = window.PP = window.PP || {};
  PP.DIORAMA_SHADER = `#version 300 es
  precision highp float;
  precision highp sampler2DShadow;
  in vec3 vW, vN, vC, vS;
  in float vM;
  uniform vec3 uVd, uSun, uSunCol, uSkyCol, uGndCol, uSkyTop, uSkyBot;
  uniform sampler2DShadow uSh;
  uniform float uLit, uMode, uShadow;
  out vec4 o;

  float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
  // 四个格角一并用整数散列。sin(dot(...)) 在部分显卡上因乘加合并顺序不同，
  // 左格的右角和右格的左角会得到不同的值，尤其在低频沙地纹理上出现矩形接缝。
  float ns(vec2 p){
    highp uvec2 i=uvec2(ivec2(floor(p)));
    highp uint seed=i.x*1597334677u+i.y*3812015801u+2654435769u;
    highp uvec4 k=uvec4(seed)+uvec4(0u,1597334677u,3812015801u,1114383182u);
    k^=k>>16u;k*=2246822519u;k^=k>>13u;k*=3266489917u;k^=k>>16u;
    vec4 v=vec4(k>>8u)*(1./16777216.);
    vec2 f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(v.x,v.y,f.x),mix(v.z,v.w,f.x),f.y);
  }

  void main() {
    vec3 n=normalize(vN), V=normalize(uVd);
    if(dot(n,V)<0.)n=-n;
    int m=int(mod(vM+.5,32.));
    if(m==1)m=21; else if(m==2)m=17; else if(m==3)m=16; else if(m==4)m=15;
    else if(m==7)m=18; else if(m==8)m=20; else if(m==14)m=23;
    // 轮廓与遮挡用的字节必须和全景一致。水色由 pwater (22) 负责。
    if(uMode>.5){
      float d=gl_FragCoord.z*255.;
      float face=n.z>.6?0.:(abs(n.x)>abs(n.y)?1.:2.);
      if(n.z<-.6)face=3.;
      o=vec4(floor(d)/255.,fract(d),(float(m)+32.*face)/255.,1.);
      return;
    }
    vec3 c=vC;
    float emis=0.;
    bool wall=abs(n.z)<0.5; float hc=(abs(n.x)>abs(n.y))?vW.y:vW.x; // 墙面上的水平坐标

    if(m==30){ // 树皮。两组倾斜的纵纹绕着树干连续展开，暗缝旁只在朝光的一侧起一线亮边。
      vec2 p=vec2(dot(vW.xy,vec2(.793,.609)),vW.z*.408);
      vec2 r=vec2(dot(vW.xy,vec2(-.609,.793)),p.y);
      float coarse=ns(p*vec2(2.26,.64)+ns(r*vec2(1.67,.43))*.42);
      float turn=ns(r*vec2(3.14,.55)+vec2(3.29,coarse));
      float fold=ns(vec2(p.x*6.8+coarse*1.73,r.x*5.1+vW.z*.211+turn*.9));
      float stroke=(p.x+.59*r.x)*27.+(turn+coarse-.8)*4.24+vW.z*.178;
      float fade=1.-smoothstep(.81,3.45,fwidth(stroke));
      float crease=sin(stroke+sin(stroke*.37+turn));
      float crack=smoothstep(.66,.92,crease)*smoothstep(.34,.74,fold+turn*.11);
      float lip=smoothstep(.33,.76,crease)*(1.-smoothstep(.76,.96,crease));
      c*=mix(vec3(.68,.72,.83),vec3(1.25,1.2,1.1),turn*.48+coarse*.52);
      c*=1.+fade*(.061*lip-.272*crack+.026*sin(stroke*2.47));
      c+=vec3(.043,.032,.021)*fade*lip*smoothstep(.26,.68,turn);
    } else if(m==5){ // 窗户映天，入夜透出屋里的灯光。
      float y=clamp(vW.z*0.02+0.3,0.0,1.0); vec3 sky=mix(uSkyBot,uSkyTop,y);
      float cl=smoothstep(0.55,0.75, ns(vec2(hc*0.35, vW.z*0.12))); sky=mix(sky, vec3(1.0), cl*0.7*(1.0-uLit*0.8));
      c=mix(c*.75+sky*.35,vec3(1.,.86,.5),uLit*.9);
      c+=.25*smoothstep(.75,1.,fract((hc+vW.z*.5)*.35));
      emis=uLit;
    } else if(m==6){
      emis=.74+.26*uLit;
      c*=.86+.14*max(dot(n,V),0.)+.024*sin(vW.x*3.);
    } else if(m==9){
      vec2 lime=vec2(hc,vW.z*.41);
      float tint=ns(lime*1.23)*.65+ns(lime*5.8)*.35;
      c*=mix(vec3(.85,.87,.93),vec3(1.09,1.04,.99),tint);
      c*=.89+.11*smoothstep(0.,5.,mod(vW.z,40.));
    } else if(m==11){ // 亚麻经纬线。近看有交错的织纹和散光，远看保留大色块。
      vec2 p=wall?vec2(hc,vW.z*.41):vW.xy;
      vec2 weave=p*116.;
      float fade=1.-smoothstep(.95,4.15,max(fwidth(weave.x),fwidth(weave.y)));
      vec2 stitch=sin(weave);
      c*=1.+fade*(.041*(stitch.x+stitch.y)+.022*sin(weave.x*.51+weave.y*.5));
      c*=.951+.077*ns(p*vec2(4.2,2.3))+.023*ns(p*vec2(21.,11.));
      c+=vec3(.087,.080,.068)*pow(1.-clamp(dot(n,V),0.,1.),2.4);
    } else if(m==12){ // 金属反射沿曲面连续，细微拉丝只在视点靠近时显示。
      float y=dot(vW.xy,vec2(.84,.42))+.144*vW.z;
      float line=vW.z*30.+.4*sin(y*20.);
      float streak=(1.-smoothstep(.8,3.7,fwidth(line)))*(.023*sin(line)+.012*sin(3.*line));
      c*=.935+.121*ns(vec2(y*.66,vW.z*.61))+streak;
    } else if(m==15){ // 深浅草地间零星散布亮草叶和暗点。
      vec2 q=vW.xy; float a=ns(q*0.21+3.0)*0.65+ns(q*0.55)*0.35; c*= a>0.6?1.13:(a>0.42?1.0:0.86);
      if(wall){ c=c*0.9; } else { vec2 g=floor(q*1.4); float f=h1(g); if(f>0.95) c*=1.25; else if(f<0.04) c*=0.78; }
    } else if(m==16||m==28){ // 像素风石墙 / 岩壁
      if(wall){ float rh=m==16?3.2:4.4, row=vW.z/rh; float r=floor(row);
        float t=hc/(m==16?1.7:2.6)+h1(vec2(r,9.0))*0.7; float id=h1(vec2(floor(t),r)); c*=0.8+0.3*id;
        float e=max(step(0.84,fract(t)), step(0.8,fract(row))); c=mix(c,c*0.58,e); if(fract(row)<0.18 && e<0.5) c*=1.1;
        if(id>0.88) c=mix(c,vec3(0.38,0.52,0.36),0.45); }
      else { vec2 q=vW.xy/(m==16?1.9:2.6); float o2=mod(floor(q.y),2.0)*0.5; vec2 qi=floor(vec2(q.x+o2,q.y));
        float id=h1(qi); c*=0.86+0.22*id; vec2 f=fract(vec2(q.x+o2,q.y)); if(f.x>0.86||f.y>0.86) c*=0.7; }
    } else if(m==17){ // 木板逐条取色，接缝较暗。
      float t=wall? hc/0.9 : vW.x/0.9; float r=floor(t);
      float id=h1(vec2(r,floor((wall?vW.z:vW.y)/7.0+h1(vec2(r,2.0))*3.0))); c*=0.86+0.22*id; if(fract(t)>0.8) c*=0.66;
      if(h1(vec2(r,floor((wall?vW.z:vW.y)*0.9)))>0.97) c*=0.75;
    } else if(m==18){
      vec2 q=vW.xy; float a=ns(q*0.3); c*= a>0.55?1.07:0.93; float f=h1(floor(q*1.6));
      if(f>0.95) c*=1.2; else if(f<0.05) c*=0.75; if(wall) c*=0.92;
    } else if(m==19){
      vec2 q=vW.xy; float w=sin(q.x*0.9+q.y*0.35+ns(q*0.2)*4.0);
      c*= w>0.75?1.08:(w<-0.8?0.9:1.0); if(h1(floor(q*1.6))>0.97) c*=0.85;
    } else if(m==20){ // 树叶上亮下暗。
      float a=ns(vW.xy*0.7+vW.z*0.2); c*= a>0.62?1.14:(a>0.38?1.0:0.84);
      float f=h1(floor(vec2(vW.x*1.3+vW.z*0.4, vW.y*1.3))); if(f>0.93 && n.z>0.0) c*=1.25;
    } else if(m==21){ // 每排屋瓦下沿压暗。
      float row=vW.z/1.9; float r=floor(row); float t=hc/1.1+mod(r,2.0)*0.5; float id=h1(vec2(floor(t),r));
      c*=0.88+0.2*id; if(fract(row)<0.22) c*=0.68; else if(fract(t)>0.86) c*=0.82;
      if(id>0.92) c=mix(c,vec3(0.4,0.55,0.35),0.35);
    } else if(m==22){ // 两层水色和亮纹。
      vec2 q=vW.xy; float w=sin(q.x*0.7+q.y*0.5+ns(q*0.25)*5.0); c*= w>0.82?1.25:(w>0.2?1.06:0.94); emis=0.2;
      if(wall){ float s1=fract(hc*0.6+h1(vec2(floor(hc*0.8),1.0))*3.0-vW.z*0.05);
        c=mix(c*0.95,vec3(0.9,0.97,1.0),step(0.86,s1)*0.7); emis=0.4; }
    } else if(m==23){
      float a=ns(vW.xy*0.3); c*= a>0.6?1.0:0.95; if(wall) c*=0.9;
      if(h1(floor(vW.xy*1.5))>0.97) c=vec3(1.0);
    } else if(m==24){
      emis=0.55; c*= n.z>0.5?1.2:(abs(n.x)>abs(n.y)?1.0:0.8);
    } else if(m==25){
      vec2 wind=mat2(.87,.492,-.492,.87)*vW.xy+vW.z*vec2(.329,-.23);
      float ice=ns(wind*.415+1.3);
      float gust=ns(wind*vec2(.73,1.47)+ice*1.45);
      float dd=length(fwidth(wind));
      float resolution=1.-smoothstep(.024,.116,dd);
      float vein=abs(sin(wind.x*1.97+wind.y*.782+gust*3.17));
      c*=.884+.135*ice+.057*gust;
      c=mix(c,vec3(.88,.95,.97),smoothstep(.97,.999,vein)*.129*resolution);
      emis=.043;
    } else if(m==26){ // 小块红砖。
      float row= wall? vW.z/1.6 : vW.y/0.8; float r=floor(row); float t=(wall?hc:vW.x)/1.4+mod(r,2.0)*0.5;
      float id=h1(vec2(floor(t),r)); c*=0.84+0.24*id;
      if(fract(t)>0.85||fract(row)>0.8) c=mix(c,vec3(0.78,0.74,0.66)*c.r*1.3,0.55);
    } else if(m==27){ // 茅草
      float t=wall? hc*1.6 : (vW.x+vW.y)*1.2; c*=0.88+0.22*h1(vec2(floor(t),floor(vW.z/2.5)));
      if(fract(vW.z/2.5)<0.25) c*=0.75;
    }
    // 一个屏幕像素覆盖多个纹样时压回底色，防止像素过密。
    if(m!=5 && m!=6){ float wpp=max(length(dFdx(vW)),length(dFdy(vW))); c=mix(c, vC*0.98, smoothstep(0.18,0.6,wpp)); }

    float nl=max(dot(n,uSun),0.0);
    // 与城堡使用同一张 2048 像素深度图和十二个泊松采样点。
    float sh=1.;
    if(uShadow>0.5 && vS.x>0.0&&vS.x<1.0&&vS.y>0.0&&vS.y<1.0){
      const vec2 PD[12]=vec2[12](vec2(-0.326,-0.406),vec2(-0.840,-0.074),vec2(-0.696,0.457),
        vec2(-0.203,0.621),vec2(0.962,-0.195),vec2(0.473,-0.480),
        vec2(0.519,0.767),vec2(0.185,-0.893),vec2(0.507,0.064),
        vec2(0.896,0.412),vec2(-0.322,-0.933),vec2(-0.792,-0.598));
      float s=0.0;
      for(int i=0;i<12;i++)s+=texture(uSh,vec3(vS.xy+PD[i]*(2.4/2048.0),vS.z-.0025));
      sh=s/12.;
    }
    vec3 amb=mix(uGndCol,uSkyCol,n.z*0.5+0.5);
    // 小景没有体素追光。向阳屋顶和低处墙脚分别取苔色。
    if(m==21 && n.z>.45){
      float mz=ns(vW.xy*.32+vec2(vW.z*.11,0.))*.65+ns(vW.xy*1.1)*.35;
      float mk=smoothstep(.63,.8,mz)*smoothstep(.45,.85,n.z)*.40;
      c=mix(c,mix(vec3(.36,.52,.25),vec3(.47,.60,.30),ns(vW.xy*2.3)),mk);
    }
    if(n.z>-.35 && (m==16||m==28||m==17||m==30||m==21||m==26||m==9)){
      float gz=vW.z+.15,damp=(1.-smoothstep(0.,4.5,gz))*(m==9?.45:1.);
      if(vW.z<-1.3)damp=.28;
      if(m==30) damp=max(damp, 0.22+smoothstep(0.1,0.75,-n.y)*0.6);
      if(n.z>0.6 && m==17 && vW.z>-1.3) damp*=0.5; // 走的木地板上少一点
      float mz=ns(vec2(vW.x+vW.y, vW.z*1.3)*0.45)*0.55+ns(vec2(vW.x-vW.y*0.7, vW.z*0.8+vW.x*0.3)*1.3)*0.45;
      float thr=mix(0.8,0.34,clamp(damp,0.0,1.0));
      float mk2=smoothstep(thr+0.11,thr+0.26,mz)*min(0.38,damp*0.5)*(0.75+0.25*max(n.z,0.0));
      c=mix(c, mix(vec3(0.3,0.45,0.22), vec3(0.44,0.57,0.28), ns(vec2(vW.x+vW.y,vW.z)*2.1)), mk2);
    }

    float L=nl*sh;
    float b=L>.5?1.:(L>.18?.58:.22);
    vec3 lit=c*(amb*1.05+uSunCol*b);
    lit*=mix(vec3(.93,.95,1.08),vec3(1.05,1.,.9),b);
    lit=mix(vec3(dot(lit,vec3(.3,.55,.15))),lit,.98);
    float ks=m==12?.42:m==21?.13:m==16?.05:0.;
    if(ks>0.){
      float shin=m==12?42.:m==21?26.:12.;
      vec3 halfway=normalize(normalize(uSun)+V);
      lit+=uSunCol*pow(max(dot(n,halfway),0.),shin)*ks*sh*(1.-uLit);
    }
    lit=mix(lit, c*(0.9+0.5*emis), clamp(emis,0.0,1.0));
    // 先压缩高光再调色。昼夜均在外层用同一套像素调色板量化。
    float peak=max(max(lit.r,lit.g),lit.b);
    if(peak>.72)lit*=(.72+.28*(1.-exp(-(peak-.72)/.28)))/peak;
    float lu=dot(lit,vec3(.3,.59,.11));
    lit=mix(vec3(lu),lit,.96);
    o=vec4(lit*.97+vec3(.022,.023,.027),1.);
  }`;
})();
