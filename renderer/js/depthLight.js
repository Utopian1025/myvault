// 光井、湿空气和层理。深层的光来自沿途的天窗和当地荧光，潮气从模拟状态读取。
// 沿高度连续调色，越过石门不换滤镜。输入网格、眼位、阴影和球面投影与家园共用。
(function depthLight(){
  'use strict';
  const P=window.PP;
  // 西隘首次现身只需要地形、灯、水、雾、角色和枝叶。其余层位的岩缝、木纹
  // 和窑街的受热痕通过同一份着色代码逐级接回，不额外绘制或重采样画布。
  const shader=(clip,sprig,band=2)=>`#version 300 es
  #define VALE_PASS ${band}
  precision highp float;
  precision highp int;
  #define SPRIG
  in vec3 vW,vN,vC,vLinen,vS;in float vM,vD,vLeaf;
  uniform vec4 uLeafEye,uTownVeil;uniform vec3 uWildVeil;
  uniform vec4 uFP,uPortPlane,uClip,uClipS;
  uniform float uClipLo,uCut,uCoast,uPick;
  uniform vec4 uSpringFog,uPlayer,uBathy,uCrystal,uBallHero,uOrigin;
  uniform vec4 uWell[6],uWick[5],uShed[31];
  uniform float uDay,uTime,uGP,uShadow;
  uniform vec3 uGroveSeason;
  uniform float uCloudCleft;
  uniform vec2 uValeInk;
  uniform vec3 uVd,uSun;
  uniform highp sampler2DShadow uSh;
  uniform highp sampler2D uGrain,uSprig,uEcho;
  uniform vec4 uMirror;
  out vec4 o;
  ${sprig}
  float noiseAt(vec2 p){
    return textureLod(uGrain,(p+.125)/512.,0.).r;
  }
  float narrow(float t,float r,float blur){
    return 1.-smoothstep(r*.317,r+blur,abs(t));
  }
  // 雨冠林的板根从直立到贴地连续转过九十度，单向投影会沿斜根退化为一条线。
  // 用圆滑法线混合三张固定世界切片的标量，切片坐标不跟着法线转。
  vec3 splintWeight(vec3 n){
    vec3 w=n*n;
    return w*w/max(.038,dot(w,w));
  }
  float barkAt(vec3 p,vec3 w){
    return w.x*noiseAt(p.yz+vec2(.43,.57))+w.y*noiseAt(p.xz+vec2(.817,.083))+w.z*noiseAt(p.xy);
  }
  // 土上的旧叶有叶脉、折起的一侧和落在地上的薄影。叶边全留在本格内，走到边界不会断裂。
  vec3 fallenLeaf(vec3 soil,vec2 p,float damp,float cover,float span){
    vec2 cell=floor(p);
    vec3 key=fract(vec3(cell.xyx)*vec3(.11369,.1031,.13787));
    key+=dot(key,key.yzx+19.19);
    key=fract((key.xxy+key.yzz)*key.zyx);
    vec2 q=fract(p)-.5+.211*(key.xy-.5);
    vec2 axis=normalize(key.yz-vec2(.51,.532));
    q=vec2(dot(q,axis),dot(q,vec2(axis.y,-axis.x)));
    float size=.039+.113*key.x;
    float root=q.x/size;
    float mid=q.y+size*(.162*root*root-.018);
    float width=size*max(.0,1.-root*root)*(.331+.193*key.z+.088*root);
    float edge=abs(mid)-width;
    float blur=.0035+span*.48;
    float alive=smoothstep(.457,.678,key.z+.109*cover);
    float leaf=alive*(1.-smoothstep(-blur,blur,max(abs(q.x)-size,edge)));
    float contact=alive*(1.-smoothstep(-.027,.047+span,max(abs(q.x)-size,edge-.007)));
    float vein=1.-smoothstep(0.,.006+.669*span,abs(mid));
    vec3 amber=mix(vec3(.284,.206,.116),vec3(.69,.483,.223),key.y);
    amber*=.803+.267*smoothstep(-blur,blur,mid)+.199*vein-.211*damp;
    return mix(soil*(1.-.239*contact),amber,leaf*.783);
  }
  // 倒伏的草簇和压在湿土上的细蕨不是贴在相机前的面片。直接在地表取同一张枝叶图，
  // 每丛参考坡向和受光转动，叠放的尺度不同，根侧衰减，不会出现底边接缝。
  vec2 pressedHerb(vec2 p,float forest,float damp,float kernel){
    vec2 cell=floor(p);
    vec3 seed=fract(cell.xyx*vec3(.18373,.11717,.12487));
    seed+=dot(seed,seed.yzx+33.33);
    seed=fract((seed.zxy+seed.yxz)*seed.xyz);
    vec2 q=fract(p)-.5;
    float inside=1.-smoothstep(.162,.245,dot(q,q));
    vec2 stem=normalize(vec2(.886*seed.x-.431,.813*seed.z-.523)+vec2(.153,.073)*forest);
    vec2 mark=vec2(dot(q,stem),dot(q,vec2(stem.y,-stem.x)));
    vec2 uv=mark*vec2(1.036,.922)+vec2(.5,.557);
    float col=floor(seed.y*4.),row=4.+2.*step(.844,forest*damp+.24*seed.x);
    vec2 at=(vec2(col,row)+clamp(uv,vec2(.026),vec2(.974)))*vec2(.25,.125);
    vec4 stroke=textureLod(uSprig,at,clamp(log2(max(.002,kernel)*101.),.0,3.87));
    return stroke.ra*inside;
  }
  float gapLight(vec2 p){
    float power=0.;
    for(int i=0;i<6;i++){
      vec4 a=uWell[i];
      vec2 q=(p-a.xy)*a.zw;
      power+=1.-smoothstep(.077,1.617,dot(q,q));
    }
    return min(1.,power);
  }
  // 井口下才有明显季相。只接收两组叶片图集的绿组织，枝皮、花与常绿针叶不入此函数。
  vec3 deciduous(vec3 rgb,float mask,float phase,float roof,float dist){
    float sunward=.343+.657*roof;
    float cold=1.-smoothstep(140.,201.,-vW.z)*.788-smoothstep(230.,329.,-vW.z)*.212;
    float a=mask*sunward*cold*(1.-smoothstep(55.,121.,dist));
    float l=dot(rgb,vec3(.27,.60,.13));
    vec3 fresh=rgb*vec3(1.106,1.082,.97)+vec3(.017,.011,.001);
    vec3 amber=l*mix(vec3(1.31,1.041,.588),vec3(1.589,.826,.514),phase);
    vec3 straw=l*vec3(1.126,1.018,.857)*mix(.891,1.037,phase);
    return rgb+a*(uGroveSeason.x*(fresh-rgb)+uGroveSeason.y*mix(.61,.94,phase)*(amber-rgb)+uGroveSeason.z*.857*(straw-rgb));
  }
  void main(){
    ${clip}
    int mat=int(mod(vM+.5,32.));
    // 不可选气羽的编号 65536 与材质号叠加后超过 2²¹。某些显卡在三角形内部插值
    // 会使低位跳到发光材质。以真蒸汽的顶点通道确认透明类别，保留拾取时的穿透。
    if(abs(vLinen.z+199.)<.01)mat=5;
    bool cloud=mat==29||mat==5;
    if((uGP>.5)!=cloud)discard;
    if(uMirror.w<0.&&vW.z<uMirror.z-.008)discard;
    bool glass=uCrystal.y>0.;
    bool cap=abs(vLinen.z+198.)<.01&&mat==28;
    float height=vW.z-uPlayer.z;
    float fade=length(vW.xy-uPlayer.xy);
    vec3 eye=uFP.xyz/vec3(2.83,2.83,1.155);
    if(glass&&uBallHero.w==0.){
      float reach=uPlayer.w;
      float edge=fade/reach;
      float cut=1.-smoothstep(.22,.85,uOrigin.w);
      if(cut>0.){
        float t=(vW.x-uPlayer.x)*uVd.x+(vW.y-uPlayer.y)*uVd.y;
        float profile=17.6-13.*smoothstep(-7.,8.,t);
        if(edge>1.+(1.-cut)*3.||height< -31.-(1.-cut)*70.||height>profile+(1.-cut)*97.||(cap&&cut>.54))discard;
      }
    }
    vec3 delta=(eye-vW)*vec3(1.,1.,.4081272);
    float dist=glass&&uOrigin.w<.02?fade:length(delta);
    vec3 view=glass&&uOrigin.w<.02?normalize(uVd):normalize(delta);
    if(mat==13&&abs(vLinen.z+198.)<.01){
      if(glass&&uOrigin.w<.96)discard;
      vec3 ray=-view;
      float h=max(.0,ray.z),skyLight=smoothstep(.07,.91,uDay);
      float sun=pow(max(0.,dot(ray,normalize(uSun+vec3(0.,0.,.009)))),3.);
      float daylight=smoothstep(.015,.63,uDay);
      float honey=daylight*(1.-smoothstep(.36,.872,uDay));
      float air=clamp(uSpringFog.y*.79+.13,0.,1.);
      vec2 q=ray.xy*(1.842/(.2+h))+.00371*eye.xy+vec2(.0039,-.0017)*uTime;
      vec2 r=vec2(.817*q.x+.574*q.y,.574*q.x-.817*q.y);
      float layer=noiseAt(r*.889)*.47+noiseAt(r*2.17)*.283+noiseAt(r*5.28)*.155+noiseAt(r*13.634)*.092;
      float cloud=smoothstep(.509,.716,layer)*.817+smoothstep(.646,.819,layer)*.183;
      // 山口的云底在雾中淡出，水平线以下不把同一条云纹拉成幕帘。
      cloud*=smoothstep(-.08,.11,ray.z);
      vec3 high=mix(vec3(.242,.517,.678),vec3(.637,.73,.799),air*.323);
      vec3 low=mix(vec3(.829,.872,.825),vec3(.947,.72,.539),honey*.676);
      vec3 tone=mix(low,high,pow(h,.667));
      vec3 billow=mix(vec3(.744,.803,.841),vec3(.996,.963,.854),smoothstep(.583,.786,layer));
      tone=mix(tone,billow,cloud);
      tone+=vec3(.147,.109,.059)*sun;
      tone=mix(tone,vec3(.633,.723,.782),.151*air);
      vec3 dusk=mix(vec3(.169,.253,.361),vec3(.049,.082,.198),h)+cloud*.046;
      tone=mix(dusk,tone,.247*daylight+.753*skyLight);
      vec3 farAir=mix(vec3(.143,.212,.287),mix(vec3(.581,.702,.738),vec3(.802,.685,.593),.551*honey),.247*daylight+.753*skyLight);
      tone=mix(farAir,tone,smoothstep(-.417,.03,ray.z));
      // 云沼台长谷的一端能透过三道天然石门。从低角度看，远处空气与雾面同色。
      // 保留上方的透光口和落日颜色，也给下层回望时的水中倒影留出渐变。
      float veil=smoothstep(685.,741.,-eye.z)*(1.-smoothstep(872.,929.,-eye.z));
      vec3 mistEdge=mix(vec3(.159,.263,.347),vec3(.529,.671,.688),daylight);
      tone=mix(tone,mistEdge,veil*(1.-smoothstep(-.039,.143,ray.z))*.923);
      o=vec4(tone,1.);return;
    }
    vec3 n=normalize(vN);
    // 草叶和羽状枝梢两面都透光。根部的受光方向不能在玩家转身时整片翻转。
    bool blade=mat==8&&((vLinen.z< -255.5&&vLinen.z> -259.5)||
      (vLinen.z< -187.5&&vLinen.z> -191.5)||(vLinen.z< -199.5&&vLinen.z> -203.5));
    if(blade)n=normalize(vec3(n.xy,.263+.72*abs(n.z)));
    else if(dot(n,view)<0.)n=-n;
    float steep=1.-abs(n.z);
    vec3 p=vW*vec3(1.,1.,.4081272);
    float copper=smoothstep(331.,445.,-vW.z);
    float fen=smoothstep(635.,746.,-vW.z)*(1.-smoothstep(831.,940.,-vW.z));
    float ember=smoothstep(1103.,1171.,-vW.z)*(1.-smoothstep(1301.,1366.,-vW.z));
    float abyss=smoothstep(1301.,1402.,-vW.z);
    float pool=smoothstep(848.,943.,-vW.z)*(1.-.72*ember);
    float daylight=smoothstep(.01,.97,uDay);
    float mist=clamp(.32+.72*uSpringFog.y,0.,1.);
    float lichen=clamp(uSpringFog.w,.114,1.);
    float facing=clamp(dot(n,view),0.,1.);
    float roof=gapLight(vW.xy);
    float ripples=noiseAt(vW.xy*vec2(.221,.292)+vec2(.31,.16)+uTime*.052);
    float crown=noiseAt(vW.xy*.634+ripples*.781+uTime*vec2(.039,.021));
    float leafShadow=.671+.329*smoothstep(.236,.792,crown*.5+ripples*.5);
    float shaft=roof*mix(leafShadow,.987,copper);
    float lamplight=0.,plinth=0.;
    for(int i=0;i<5;i++){
      vec4 a=uWick[i];vec3 d=(vW-a.xyz)*vec3(1.,1.,.4081272);
      lamplight+=a.w/(1.+dot(d,d)*1.271);
      if(abs(a.w-2.6)<.006&&d.z<-.421&&d.z> -1.438)
        plinth=max(plinth,1.-smoothstep(.027,.192,dot(d.xy,d.xy)));
    }
    float handLight=1.-smoothstep(.32,8.61,dist);
    if(glass)handLight=1.-smoothstep(.16,5.1,fade);
    float depthLight=pool*(.29+.711*lichen);
    vec3 fog=mix(vec3(.584,.682,.742),vec3(.577,.609,.661),copper);
    fog=mix(fog,vec3(.163,.277,.353),pool);
    fog=mix(fog,vec3(.533,.68,.694),fen);
    // 烟气向较冷的岩顶散开。暖橙只在真正的火眼、灯芯和近处上升的烟羽里出现。
    float fire=smoothstep(.063,.957,lamplight);
    fog=mix(fog,mix(vec3(.433,.454,.513),vec3(.684,.511,.376),.243+.361*fire+.243*ripples),ember);
    fog=mix(fog,vec3(.218,.272,.411),abyss);
    fog*=mix(vec3(.287,.386,.525),vec3(1.),daylight+pool*(1.-daylight));
    vec3 base=vC;
    float tide=0.,grain=0.,aura=0.,sheen=0.;
    // 先绘制可见的砂层、浅沟、磨开的石纹和梁木。上层与完整层仍共用这些公式。
    float furnace=ember;
    // 火窑专有的作坊、砖缝和柱影只在下半程编译，远处热气与水面始终用实景气候。
    #if VALE_PASS != 2
    ember=.0;
    #endif
    vec3 oldBase=vC;
    float oldSheen=.0;
    if(mat==4&&VALE_PASS>0){
      // 路心到岸边的坡积土。地表留出暗与亮的相连草垫，近处再分辨湿土、苔芯和贴土叶。
      // 低层色按坡位和天井变，草尖的细线交给实际草茎。避免沿整张山坡刷同一方向的亮纹。
      vec2 q=p.xy;
      float span=length(fwidth(q));
      float reach=1.-smoothstep(.018,.109,span);
      float copse=smoothstep(75.,193.,-vW.z);
      float bed=noiseAt(q*.309);
      float slip=noiseAt(q*1.157+bed*.573);
      float sx=noiseAt(q*3.371+vec2(slip,bed)*.969);
      float seed=noiseAt(q*10.387+bed+sx*.563);
      float dry=noiseAt(q*29.411+vec2(.799*sx,.617*slip)+seed*.837);
      float cover=smoothstep(-.039,.042,base.g-base.r);
      float damp=clamp(.429*copse+.36*uSpringFog.x+.28*(1.-roof)-.262*steep,0.,1.);
      float c=.38*bed+.267*slip+.261*sx+.092*seed;
      float leafbed=smoothstep(.323,.687,c+.173*damp)*cover;
      float earth=(1.-smoothstep(.254,.507,c-.097*steep))*cover;
      float gleam=smoothstep(.546,.764,c+.073*seed);
      vec3 umber=mix(vec3(.396,.34,.222),vec3(.249,.214,.168),damp);
      vec3 velvet=mix(vec3(.441,.492,.218),vec3(.181,.295,.204),damp);
      base=mix(base,umber,earth*.417);
      base=mix(base,velvet,leafbed*.311);
      base*=.859+.202*bed+.079*slip-.051*earth;
      base*=1.+reach*(.093*(sx-.5)+.143*(seed-.5)+.047*gleam*cover);
      base+=vec3(.028,.026,.011)*gleam*leafbed*(1.-damp*.5);
      // 首层明坡的枯叶边留暖色，地被与脚边泥影随坡位连接。
      float headland=daylight*(1.-smoothstep(182.,294.,-vW.z));
      float lowCover=smoothstep(.267,.721,.617*slip+.383*seed);
      base*=mix(vec3(1.),mix(vec3(.734,.806,.854),vec3(.968,.991,1.01),lowCover),headland*(.679+.321*cover));
      base+=vec3(.012,.02,.025)*(1.-lowCover)*headland*leafbed;
      if(reach>.001){
        vec2 leaf=mat2(1.397,.619,-.619,1.397)*q;
        float density=smoothstep(.361,.67,.693*slip+.307*sx+.021*bed+.071*copse);
        density*=.106+.237*cover+.371*copse;
        vec2 a=pressedHerb(q*1.136+bed*.12,copse,damp,span*1.136);
        vec2 b=pressedHerb(leaf+.259*c,copse,damp,span*1.531);
        vec2 turf=a+.81*b;
        float chaff=smoothstep(.448,.778,.679*dry+.321*seed);
        vec3 sheenLeaf=mix(vec3(.234,.217,.097),vec3(.146,.193,.113),damp);
        vec3 brushed=base+sheenLeaf*(turf.x-.454*turf.y)*(.271+.759*cover);
        brushed*=1.+.159*(dry-.5)+.034*chaff+.101*(seed-.54)*cover;
        brushed+=vec3(.056,.043,.019)*chaff*gleam;
        base=mix(base,mix(brushed,fallenLeaf(brushed,leaf,damp,cover,span*1.531),density),reach);
      }
      sheen=reach*.089*damp*(1.-leafbed)*smoothstep(.54,.763,c+.082*seed);
    }else if(mat==28||mat==3||mat==7||mat==31||mat==16){
      // 两组固定的世界坐标投影。用法线插值纹理的权重，不能插值坐标，
      // 否则离坐标原点越远，缓坡上很小的法线变化也会把泥沙拉成长丝。
      vec2 uv=p.xy+vec2(.157,.423)*p.z;
      vec2 vv=vec2(.784*p.x+.615*p.y,p.z-.137*p.x+.182*p.y);
      float side=smoothstep(.127,.786,steep);
      float nearFade=1.-smoothstep(.029,.174,length(fwidth(p)));
      float fleck=mix(noiseAt(uv*18.32),noiseAt(vv*11.374),side);
      float field=noiseAt(uv*.327)*.469+noiseAt(vv*.431)*.531;
      float grain1=mix(noiseAt(uv*2.271+field*.981),noiseAt(vv*vec2(.673,1.92)+field*.939),side);
      float grain2=mix(noiseAt(uv*9.334+field*2.71),noiseAt(vv*vec2(9.933,4.288)+grain1*.471),side);
      float wear=(field-.5)*.49+(grain1-.5)*.271+((grain2-.5)*.156+(fleck-.5)*.111)*nearFade;
      float broad=p.z*.421-dot(p.xy,vec2(.107,.041))+.391*field+.087*grain1;
      // 同一段坡可能从泥滩爬到岩墙。沿世界坐标穿过材质缝，层理受褶皱和冲蚀打断。
      float scarp=max(uCloudCleft,ember)*smoothstep(.128,.597,steep);
      bool faceBank=mat==28&&abs(vLinen.z+195.)<.01;
      bool bank=faceBank||(mat==7&&abs(vLinen.z+216.)<.01);
      float bankSlope=faceBank?smoothstep(.139,.677,steep):.0;
      float weather=.5,tiltLift=.5,breccia=.5;
      if(bankSlope>.0&&VALE_PASS>0){
        // 顺岩壁而下的一面裂隙。用世界空间的低频断面把层理分成数块，只有贴面薄脉读高频。
        // 不跟着相机转，也不按每根立壁的归一高度重复。
        vec2 strike=vec2(.631*p.x-.776*p.y,.776*p.x+.631*p.y);
        float fold=noiseAt(strike*vec2(.111,.153)+p.z*vec2(.012,-.023));
        float cut=noiseAt(strike*vec2(.364,.251)+p.z*vec2(.052,-.031)+.197*fold);
        float split=noiseAt(vec2(.253*strike.x+.14*strike.y,.241*p.z-.123*strike.y)+.477*fold);
        weather=.66*fold+.231*cut+.109*grain1;
        breccia=.403*fold+.278*cut+.152*split+.167*field;
        tiltLift=smoothstep(.171,.844,.596*split+.437*fold);
        broad+=bankSlope*(1.241*(weather-.5)+.684*(tiltLift-.5)+.247*(split-.5));
      }
      if(!bank)scarp=.0;
      float runnel=.0,spall=.5,flute=.0,seepage=.0,lip=.0;
      if(scarp>.001&&bank&&VALE_PASS>0){
        vec2 rock=vec2(.728*p.x-.686*p.y,.686*p.x+.728*p.y);
        vec2 wall=vec2(.851*p.x+.528*p.y,p.z+.116*p.x-.064*p.y);
        float cleft=noiseAt(.159*rock+.036*p.z+.123*field);
        float lift=noiseAt(wall*vec2(.125,.087)+.315*cleft);
        float rain=noiseAt(rock*.476+vec2(.049,-.032)*p.z+.356*cleft+.163*field);
        float rib=noiseAt(rock*1.314+vec2(.043,.086)*p.z+.327*rain+.161*cleft);
        float breakage=smoothstep(.182,.872,.561*cleft+.237*rain+.213*lift);
        float stratum=wall.y*.643-.335*rock.x-.144*rock.y+.989*lift+.364*cleft;
        stratum+=bankSlope*(1.831*(weather-.5)+.756*(tiltLift-.5)+.569*(breccia-.5));
        vec2 cleavage=vec2(.921*wall.x+.557*rock.x,stratum*1.451)+.237*(grain1-.5)+.174*(grain2-.5);
        vec2 slant=vec2(.83*rock.y-.432*rock.x,stratum*1.97+.23*rain);
        spall=.668*noiseAt(cleavage)+.332*noiseAt(slant);
        float depth=spall+.113*field+.181*grain1+.148*lift+.177*grain2;
        flute=narrow(rib-.345+.126*(rain-.5),.061,.16)*smoothstep(.378,.751,rain);
        runnel=smoothstep(.392,.732,.531*rain+.181*rib+.302*cleft+.088*grain1)*smoothstep(.176,.703,lift);
        seepage=smoothstep(.287,.781,.619*lift+.15*spall+.277*rain+.074*grain1);
        lip=(.409-.386*breakage)*smoothstep(.28,.687,depth)*narrow(depth-.811,.061,.054);
        broad+=scarp*(.319*(spall-.5)+.462*(lift-.5)+.171*(cleft-.5));
      }
      float vein=narrow(fract(broad)-.5,.073,.02)*smoothstep(.388,.722,grain1);
      float fault=abs(fract(dot(p.xy,vec2(.367,.145))+p.z*.09+.13*grain1+.6*field)-.5);
      float seam=narrow(fault,.018,.027)*nearFade*smoothstep(.367,.762,grain1);
      if(mat==28||mat==16||mat==3){
        float erosion=.447*field+.37*grain1+.19*grain2;
        float mica=smoothstep(.56,.772,erosion);
        float lens=1.-bankSlope*smoothstep(.118,.763,.613*breccia+.414*field);
        float layer=.53+.36*sin(6.283*broad)+.111*sin(6.283*broad*2.413);
        grain=wear*.58+(.183*(layer-.47)-.267*vein)*(1.-.68*scarp)*lens-.321*seam*(1.-.578*bankSlope);
        base=mix(base,base*vec3(1.27,1.196,1.124),mica*.714);
        base+=vec3(.078,.059,.042)*narrow(fract(3.*broad+.06*grain2)-.5,.043,.03)*mica*lens;
        base=mix(base,base*vec3(.834,.923,1.114),1.-smoothstep(.283,.774,field));
        tide=(1.-smoothstep(.226,.587,erosion))*(.217+.672*uSpringFog.x);
        sheen=tide*.156;
        oldBase=base*(1.+grain-.226*tide);oldSheen=sheen;
        #if VALE_PASS > 0
        if(mat==28&&abs(vLinen.z+197.)<.01&&copper>.999&&pool<.001){
          // 泉口的暗色渗流沿石唇侵蚀。浅色钙花在干湿交接的小台阶上结成，不绕整块岩石涂色。
          float seep=noiseAt(p.xy*3.047+.167*p.z+.361*field);
          float wet=smoothstep(.273,.771,.716*seep+.263*grain1);
          float shelf=smoothstep(-.246,.651,n.z);
          float frost=smoothstep(.442,.876,.581*grain2+.393*seep+.134*shelf);
          float lime=smoothstep(.402,.856,.526*seep+.442*grain1+.273*shelf);
          base=mix(base,vec3(.162,.237,.217),.421*wet);
          base=mix(base,vec3(.376,.451,.223),shelf*(.177+.329*wet));
          base+=vec3(.264,.243,.166)*frost*lime*(.471+.529*nearFade);
          sheen=.037+.133*wet;
          grain=grain*.733-.157*wet+.241*(seep-.5);
        }
        if(abyss>.001&&mat==28&&abs(vLinen.z+197.)<.01){
          // 冷泉下方岩脚上的淡釉顺水线积起。色斑取自固定岩面投影，
          // 扭转时不会留着同一条亮边沿着屏幕走。
          float bead=noiseAt(p.xy*vec2(1.869,1.613)+.089*p.z+.33*grain1);
          float crust=smoothstep(.173,.842,.543*bead+.242*field+.216*grain1);
          float finger=noiseAt(uv*5.143+.516*bead+.131*p.z);
          float waterMark=fract(.746*p.z-.058*p.x+.082*p.y+.713*bead+.216*field+.071*grain1);
          float edge=narrow(waterMark-.59,.021,.047);
          float glaze=smoothstep(.498,.88,.536*finger+.254*grain2+.217*bead);
          float opal=glaze*nearFade*(.357+.463*edge);
          vec3 ore=mix(vec3(.188,.278,.318),vec3(.476,.441,.431),crust);
          float low=1.-smoothstep(.231,.672,erosion);
          base=mix(base,ore,.303+.133*low);
          float burrow=smoothstep(.399,.778,.448*grain2+.316*bead+.288*finger+.09*field);
          float notch=narrow(waterMark-.521,.024,.083)*smoothstep(.32,.76,grain1);
          base*=.885+.116*crust+.156*bead+.157*(burrow-.411)-.146*notch;
          base+=vec3(.234,.213,.167)*(opal+.492*edge*burrow*crust*nearFade);
          grain=.544*grain+.136*(crust-.396)-.125*low+.146*(finger-.473);
          sheen=.073+.176*crust+.109*opal;
        }
        if(abyss>.001&&faceBank){
          // 冷泉的老水痕随层理偏转。背光大块面保留母岩，只在少数湿的石肩积起浅色钙霜。
          float belt=fract(.519*broad+.143*p.z+.132*p.x-.076*p.y+.863*weather+.552*tiltLift);
          float brine=smoothstep(.303,.717,.431*field+.337*weather+.243*grain1);
          float grot=narrow(belt-.428,.021,.18);
          float pale=narrow(belt-.612,.048,.082)*smoothstep(.303,.72,.483*breccia+.547*grain1);
          float fringe=abyss*bankSlope;
          vec3 mineral=mix(vec3(.239,.259,.327),vec3(.32,.447,.446),brine);
          base=mix(base,mineral,fringe*(.239+.43*breccia));
          base+=vec3(.243,.221,.169)*fringe*pale*(.389+.687*brine);
          grain+=fringe*(.31*(weather-.42)-.192*grot-.096*seam);
          sheen+=fringe*brine*.105;
        }
        if(uCloudCleft>.001&&mat==28&&abs(vLinen.z+195.)<.01){
          float stain=.418*field+.296*grain1+.117*grain2+.169*spall;
          float ledge=smoothstep(-.047,.329,n.z);
          float green=smoothstep(.326,.702,.541*stain+.282*ledge+.28*seepage+.162*grain1-.148*lip);
          vec3 wetMoss=mix(vec3(.081,.156,.142),vec3(.57,.643,.286),clamp(.431*ledge+.178*grain2+.286*stain+.235*shaft,0.,1.));
          float humid=.311+.46*mist+.229*uSpringFog.x;
          base=mix(base,wetMoss,green*uCloudCleft*(.363+.32*humid));
          sheen+=.119*humid*(1.-green)*seepage*uCloudCleft;
          grain*=1.-.24*uCloudCleft;
        }
        if(ember>.001&&mat==28&&abs(vLinen.z+195.)<.01){
          // 泉华从石肩同一侧的微裂口反复沁出。浅色旧钙结成半透明薄皮，背阴石板仍是本地母岩。
          vec3 face=splintWeight(n);
          float seep=barkAt(p*vec3(.441,.473,.156)+vec3(.19*grain1,.318*field,.416*field),face);
          float run=barkAt(p*vec3(1.472,1.547,.381)+vec3(.446*seep,.318*grain1,.611*seep),face);
          float trace=smoothstep(.384,.739,.431*seep+.247*run+.168*field+.141*grain1);
          float band=narrow(fract(.632*broad+seep+.221*spall+.116*grain2)-.59,.073,.096);
          float salt=trace*(.43+.619*band);
          base*=1.+.11*trace-.214*(1.-trace)*seep;
          base=mix(base,vec3(.471,.358,.249)*(.812+.518*grain1),.521*salt);
          base+=vec3(.097,.084,.044)*trace*band*nearFade;
          // 旧炉洞的母岩有松硬之分。硬层攒亮边，凹处只留褐色铁渍和一线水。
          float etch=.473*broad+.373*p.x-.213*p.y+.643*tiltLift+.766*seep+.281*run+.171*grain1;
          float split=abs(fract(etch)-.5);
          float join=1.-smoothstep(.015,.179,split);
          float shoulder=narrow(split-.164,.034,.097);
          float ochre=smoothstep(.187,.811,.519*seep+.422*field+.225*run);
          float grot=steep*smoothstep(.139,.689,trace+.28*seep)*(.347+.653*smoothstep(.361,.711,breccia));
          vec3 chalk=mix(vec3(.449,.376,.294),vec3(.713,.546,.338),ochre);
          vec3 crust=mix(vec3(.272,.251,.264),chalk,.243*shoulder+.416*seep);
          base=mix(base,crust,grot*(.128+.383*ochre));
          base+=vec3(.164,.144,.119)*grot*shoulder*(.48+.617*grain1);
          base*=1.-.217*grot*join;
          sheen+=.161*trace+.091*grot*run;
        }
        if(ember>.001&&mat==28&&abs(vLinen.z+197.)<.01){
          // 旧泉口沿旧水位保留浅黄细带，水量变化只动当下的出水口。
          float run=broad*1.917+.289*grain1;
          float ledge=sin(6.283*run)+.312*cos(18.849*run);
          float milk=smoothstep(.327,.826,.23*ledge+.294*field+.559*grain1+.157*grain2);
          base=mix(base*vec3(1.104,.947,.873),vec3(.54,.429,.327)*(.84+.369*field),.458*milk);
          base+=vec3(.057,.052,.041)*narrow(fract(run+.43*erosion)-.513,.121,.052)*nearFade;
          // 流向决定浓淡。已断水的粗糙晒面吸光，少量朝上的旧泉唇反射偏暖色。
          float lace=noiseAt(p.xy*2.813+vec2(.066,.113)*p.z+.262*grain1);
          float thin=noiseAt(p.xy*7.611+p.z*.142+.313*lace);
          float oldFlow=smoothstep(.31,.733,.514*lace+.231*thin+.188*field+.138*ledge);
          float edge=smoothstep(.096,.787,n.z)*smoothstep(.287,.743,.481*layer+.373*grain2+.147*lace);
          float drape=1.-smoothstep(.034,.539,n.z);
          float tint=smoothstep(.341,.771,lace+.116*thin)*drape;
          base*=.781+.216*lace+.119*thin+.081*layer-.153*oldFlow;
          base+=vec3(.161,.071,.019)*tint*(.536+.447*milk);
          base+=vec3(.212,.163,.077)*edge;
          base+=vec3(.049,.037,.024)*drape*narrow(.413-thin,.031,.156);
          sheen+=.069*milk+.118*edge;
        }
        if(ember>.001&&mat==28&&abs(vLinen.z+196.)<.01){
          // 热泉退下后，水边的钙质粉壳还留在石皮上。最薄处才透出深褐母岩。
          float porous=.572*field+.171*grain2+.257*layer;
          float lime=smoothstep(.413,.738,porous);
          float iron=smoothstep(.357,.694,.683*grain1+.317*field);
          float varnish=narrow(.48-porous,.029,.068)*nearFade;
          base=mix(base,base*vec3(1.24,1.079,.926)+vec3(.071,.042,.028),iron*.456);
          base+=vec3(.087,.081,.064)*lime+vec3(.066,.062,.051)*varnish;
          grain*=.706;
          sheen+=.087*(1.-lime);
        }
        if(cap){
          // 仰视时岩顶的弧线易连成一整片。以真实岩面坐标铺两组交错节理，
          // 让水渍顺层面留下深色凹边，朝采光缝一侧才有暖色矿纹和苔。
          vec2 rake=vec2(.782*p.x+.623*p.y,-.623*p.x+.782*p.y);
          float slab=noiseAt(rake*vec2(.119,.414)+p.z*vec2(.08,-.069)+.268*grain1);
          float cleat=noiseAt(rake*vec2(.639,.174)-p.z*.063+.521*slab);
          float joint=.487*slab+.374*field+.139*cleat;
          float fissure=narrow(joint-.455,.022,.014)*smoothstep(.137,.656,cleat);
          float rimlet=narrow(joint-.521,.027,.033)*smoothstep(.281,.782,grain1);
          float rockDry=smoothstep(.214,.773,joint);
          float daylightEdge=smoothstep(.137,.928,roof+.139*(cleat-.381))*daylight;
          base*=.621+.289*rockDry+.076*cleat-.296*fissure+.153*rimlet;
          base+=vec3(.039,.035,.028)*smoothstep(.582,.816,cleat)*(.379+daylightEdge);
          float moss=daylightEdge*smoothstep(.473,.721,.347*grain2+.428*cleat+.225*grain1);
          base=mix(base,vec3(.312,.358,.214)*(.687+.522*slab),moss*.577);
          sheen+=.087*(1.-rockDry)*(1.-moss);
          if(ember>.001){
            // 不以日照把洞顶打亮。冷凝水挂在岩层低面，泉面漫反射仅照到侧缘。
            float fluting=.621*slab+.219*cleat+.16*field;
            float trace=narrow(fluting-.493,.036,.051)*smoothstep(.236,.721,grain1);
            float humid=ember*smoothstep(.295,.667,.727*slab+.299*grain2);
            float echo=smoothstep(.119,.928,.658*abs(n.y)+.388*abs(n.x));
            float run=sin(14.71*fluting-1.84*p.z+1.22*grain1);
            float pearl=smoothstep(.433,.727,fluting+.094*run+.084*(grain2-.5));
            float stain=smoothstep(.376,.763,.783*cleat+.217*grain2);
            base*=1.-.154*humid-.193*trace+.233*pearl;
            base+=vec3(.124,.164,.142)*ember*(.373+.683*echo)*(.263+.721*slab);
            base+=vec3(.161,.137,.081)*ember*(trace*(.317+.961*echo)+pearl*.547*stain);
            sheen+=.219*humid+.146*pearl;
          }
        }
        #endif
      }else if(mat==31){
        grain=wear+.136*grain2-.331*smoothstep(.71,.943,fleck);
        base*=vec3(.991,1.026,.924);
        oldBase=base*(1.+grain);
        #if VALE_PASS > 0
        if(ember>.001&&abs(vLinen.z+196.)<.01){
          float veinlet=.604*field+.254*grain2+.142*grain1;
          float tuft=smoothstep(.454,.624,veinlet+.279*(fleck-.46));
          float wet=smoothstep(.271,.745,.637*grain1+.363*grain2);
          vec3 peat=mix(vec3(.254,.203,.149),vec3(.167,.199,.155),wet);
          vec3 bud=mix(base*.873,vec3(.361,.396,.209),tuft*.611);
          float cover=smoothstep(.072,.386,vC.g-.716*vC.r+.336*tuft);
          base=mix(peat,bud,cover);
          grain=wear*.867+.171*(grain2-.483);
          sheen+=.056*wet;
        }
        if(uCloudCleft>.001&&abs(vLinen.z+259.)<.01){
          // 云沼台岸边有排水的纤维泥、带砂的土和逐渐暗下来的湿苔。苔面厚薄与坡向交错。
          float wet=smoothstep(.154,.917,.61*field+.243*grain1+.273*grain2);
          float fringe=1.-smoothstep(.397,.871,vLinen.y+.371*(grain1-.5)+.327*(grain2-.5));
          vec3 clay=mix(vec3(.261,.184,.116),vec3(.152,.171,.141),wet);
          vec3 heads=mix(vec3(.343,.379,.179),vec3(.136,.233,.154),wet*.926);
          float crown=smoothstep(.418,.732,.384*grain1+.423*grain2+.331*fleck)*nearFade;
          heads*=.767+.671*crown+.147*grain2;
          float mossMat=fringe*smoothstep(.228,.561,.213*field+.281*grain1+.282*grain2+.103*fleck);
          base=mix(clay,mix(base,heads,.807),mossMat);
          sheen+=.125*(1.-mossMat)*wet;
          grain=wear*.577+.136*grain2-.087;
        }
        #endif
      }else{
        // 弯流沉积的泥粉与较浅的细砂。近处有极小暗窝和贝屑，远处只剩下流向。
        vec2 run=vec2(.841*uv.x+.541*uv.y,.841*uv.y-.541*uv.x);
        float drift=noiseAt(run*vec2(.664,2.47)+.692*field+.226*grain1);
        float eddy=noiseAt(run*vec2(.956,6.75)+drift*.796+.749*field+grain2*.122);
        float trap=smoothstep(.567,.877,.591*drift+.264*grain1+.145*eddy);
        float sand=noiseAt(uv*vec2(18.8,27.3)+grain2*1.319);
        grain=.76*wear+.251*(sand-.5)*nearFade+.168*(eddy-.5)-.212*trap;
        float scale=smoothstep(.663,.847,grain1*.473+.527*grain2);
        float shell=smoothstep(.759,.931,fleck*.718+sand*.282)*nearFade;
        float pore=1.-smoothstep(.084,.252,.712*sand+.288*grain2);
        base*=mix(vec3(.966,1.,1.045),vec3(1.125,1.076,.934),.621*drift+.37*trap);
        base+=vec3(.079,.067,.05)*(scale+shell*1.496);
        base*=1.-nearFade*(.176*narrow(grain1-.35,.014,.039)*smoothstep(.41,.82,sand)+.292*pore);
        tide=smoothstep(.47,.734,field*.681+.319*grain1)*uSpringFog.x;
        sheen=trap*.133;
        oldBase=base*(1.+grain-.226*tide);oldSheen=sheen;
        #if VALE_PASS > 0
        if(abyss>.001&&abs(vLinen.z+195.)<.01){
          // 静旋渊的斜岸失去细泥，水从旧水线拖出成片砂舌。远处只读到两三条随坡势转折的暗流。
          float bend=.497*field+.381*drift+.122*eddy;
          float sweep=noiseAt(run*vec2(.113,.226)+vec2(.081,-.317)*p.z+.294*field);
          float current=run.y*.147+run.x*.074+sweep*.977+.312*field+.084*drift+.269*p.z;
          float bar=fract(current);
          float foam=narrow(bar-.517,.089,.098);
          float lip=narrow(bar-.647,.011,.027)*smoothstep(.362,.742,bend);
          float ripple=narrow(fract(3.143*current+.083*grain1)-.59,.063,.116);
          float tail=smoothstep(.287,.729,.454*field+.256*drift+.289*sweep);
          float silk=(.736*foam+.267*ripple)*tail;
          float gully=1.-smoothstep(.198,.632,sweep+.117*field+.083*drift);
          vec3 wet=mix(vec3(.187,.259,.286),vec3(.423,.39,.323),smoothstep(.281,.739,bend));
          vec3 deposit=mix(vec3(.178,.226,.269),vec3(.467,.504,.472),smoothstep(.193,.88,grain1));
          base=mix(base,wet,.164+.226*tail+.183*gully);
          base=mix(base,deposit,silk*.288);
          float silt=smoothstep(.163,.688,.52*drift+.261*sweep+.242*field+.094*grain1);
          float hollow=(1.-smoothstep(.082,.178,abs(bar-.369)))*tail*(.144+.193*grain1);
          base*=.844-.373*gully+.156*tail+.142*silt-.268*smoothstep(.057,.317,steep)-hollow;
          base+=vec3(.129,.216,.221)*(.473*lip+.332*silk+.25*shell*nearFade);
          grain=.743*grain+.124*silk+.198*(sweep-.5);
          sheen=.029+.091*silk+.072*gully;
        }
        if(ember>.001){
          // 散灰和发白的釉沙不与炉场土坡同色。沿坡留窄而断续的黄铁沉积，压掉地毯般发亮的细砂。
          float clinker=.453*drift+.274*grain1+.273*field;
          float driftmark=narrow(.271*grain1+.467*field+.262*eddy-.534,.011,.024);
          float cooled=smoothstep(.48,.756,clinker)*(1.-smoothstep(.072,.163,steep));
          float sift=driftmark*smoothstep(.328,.729,grain2*.581+field*.419);
          base=mix(base,base*vec3(.809,.929,1.017),cooled*.761*ember);
          base+=vec3(.081,.062,.039)*sift*ember*nearFade;
          grain*=1.-.374*ember;
          sheen*=1.-.467*ember;
          if(abs(vLinen.z+216.)<.01){
            float h=vLinen.y*2.6-1.6;
            float rough=field*.423+.248*grain1+.224*drift+.105*eddy;
            float moisture=vLinen.x+.492*(rough-.5)+.381*(sand-.5);
            float dry=1.-smoothstep(-.213,.114,h);
            float shelf=smoothstep(-1.48,-.19,h)*dry;
            float biota=smoothstep(.513,.931,moisture)*dry;
            float fringe=narrow(moisture-.543,.019,.038)*dry;
            float wisp=smoothstep(.117,.853,.378*drift+.406*grain2+.216*eddy);
            vec3 dark=mix(vec3(.143,.176,.158),vec3(.384,.364,.271),wisp);
            vec3 ochre=mix(vec3(.396,.208,.114),vec3(.727,.524,.271),rough);
            float film=smoothstep(.339,.728,.184*grain1+.277*drift+.381*rough+.294*sand);
            vec3 shale=mix(vec3(.218,.168,.135),vec3(.513,.461,.328),rough);
            float ledge=smoothstep(.39,.857,.52*field+.315*drift+.21*eddy);
            base=mix(base,shale,clamp(.167+.337*ledge+.417*biota,0.,.817));
            base=mix(base,mix(dark,ochre,.291*fire),biota*(.41+.399*film));
            base+=vec3(.087,.108,.051)*fringe*biota*nearFade;
            float seam=run.y*.411+rough*.719+drift*.121+grain1*.249;
            float margin=narrow(h+.118+.090*(rough-.518),.054,.136);
            float rib=narrow(fract(seam)-.29,.019,.117);
            base=mix(base,ochre,shelf*(.19+.237*rib)*(.78-.39*biota));
            base+=vec3(.131,.122,.099)*margin*smoothstep(.417,.687,wisp);
            grain*=1.-.64*biota;
            grain+=.117*shelf*nearFade*(wisp-.612);
            sheen+=.199*shelf+.147*margin;
          }
        }
        if(ember<.001&&abs(vLinen.z+216.)<.01){
          // 同一段浅滩里有压实的路、涨水前的旧线与水下沙脊。草根向路心收束，低水线以下停长。
          float h=vLinen.y*2.6-1.6;
          float wet=smoothstep(-.672,.031,h+(field-.5)*.293+(grain1-.5)*.125);
          float depth=smoothstep(.032,.591,h);
          float footprint=vLinen.x;
          float waterline=narrow(h+.119-.108*(drift-.5)-.061*(grain2-.5),.046,.089);
          float edge=.481*grain1+.336*field+.183*grain2;
          float sod=smoothstep(.412,.738,.679*footprint+.161*edge+.342*(drift-.28));
          sod*=1.-smoothstep(-.491,.197,h+.357*(edge-.5));
          float ledge=run.y*1.094+.116*run.x+.431*field+.167*drift+.068*grain1+.031*eddy;
          float trough=fract(ledge)-.5;
          float bar=narrow(trough-.111,.081,.136)-.886*narrow(trough+.071,.042,.116);
          float strip=(.149+.611*depth)*smoothstep(.138,.678,.347*grain1+.653*drift);
          float poolLight=noiseAt(p.xy*vec2(1.677,2.239)+vec2(.137,-.224)*uTime+.367*drift);
          float gleam=noiseAt(run*vec2(2.372,3.148)+vec2(-.194,.242)*uTime+poolLight*.813+.351*field);
          float shimmer=narrow(.504-.596*poolLight-.404*gleam,.012,.036)*depth*daylight*shaft;
          shimmer*=smoothstep(.347,.826,.423*grain1+.577*gleam)*(1.-smoothstep(.069,.178,length(fwidth(p))));
          float walk=(1.-smoothstep(.071,.679,footprint))*(1.-wet);
          vec3 straw=mix(vec3(.214,.262,.166),vec3(.51,.527,.261),smoothstep(.273,.749,edge));
          vec3 clay=mix(vec3(.188,.229,.196),vec3(.619,.506,.341),smoothstep(.281,.671,edge));
          base=mix(base,straw,.587*sod);
          base=mix(base,clay,wet*(.228+.234*depth));
          if(uCloudCleft>.001){
            // 浅滩根颈与土面共一条湿线。雨水淋去细泥后，近脚处留下发白的砾砂，路心露出硬土。
            float fibre=.426*grain1+.354*grain2+.27*fleck;
            float wetFoot=smoothstep(-1.37,.126,h+.251*(edge-.5));
            float cushion=sod*smoothstep(.345,.783,.551*fibre+.283*field+.28*drift);
            float clayBar=(1.-smoothstep(.073,.384,abs(edge-.316)-.106*(eddy-.5)))*sod;
            vec3 mossLo=mix(vec3(.293,.317,.193),vec3(.166,.254,.197),wetFoot);
            vec3 mossHi=mix(vec3(.481,.537,.348),vec3(.427,.491,.317),wetFoot);
            vec3 cushions=mix(mossLo,mossHi,smoothstep(.187,.891,fibre+.113*fleck-.124*clayBar));
            base=mix(base,cushions,uCloudCleft*(.167*sod+.153*cushion));
            float chip=smoothstep(.627,.852,.393*grain2+.607*sand)*(.351+.649*grain1);
            base+=uCloudCleft*nearFade*vec3(.107,.117,.098)*chip*(.437*walk+.883*sod+.148*wet);
            grain+=uCloudCleft*nearFade*(sod*(.089*(fibre-.522)-.037*clayBar)-.081*pore);
          }
          base*=1.-.129*wet-.117*waterline+.093*walk+.072*bar*strip;
          grain*=.537+.321*sod;
          grain+=.197*(edge-.5)+.114*smoothstep(.673,.893,eddy)*sod+.152*bar*strip;
          base+=vec3(.118,.113,.067)*waterline*smoothstep(.614,.819,sand)*nearFade;
          base+=vec3(.191,.212,.156)*shimmer;
          sheen+=.186*wet*(1.-depth)+.066*walk*(.211+uSpringFog.x);
          // 挂不住腐殖土的陡坡露出灰页岩，水渍只沿较低的节理留一线苔衣。
          float wall=smoothstep(.062,.271,steep+.064*(grain1-.5));
          float fracture=.542*field+.374*grain1+.084*grain2;
          float outcrop=wall*(1.-.46*smoothstep(.489,.708,fracture)*(1.-smoothstep(.147,.312,steep)));
          vec3 slate=mix(vec3(.182,.206,.241),vec3(.384,.373,.342),smoothstep(.139,.823,fracture));
          slate*=.931+(.107*cos(6.283*broad)-.173*vein)*(1.-.746*scarp)-.19*seam;
          base=mix(base,slate,outcrop);
          grain*=1.-.747*outcrop;
        }
        #endif
      }
      #if VALE_PASS > 0
      if(scarp>.001&&bank){
        // 水从缺口下渗，暗线一路散开。潮壁留苔，热泉的干挂壁留浅色矿皮。
        float dark=smoothstep(.174,.856,.763*runnel+.321*seepage+.129*flute);
        float joint=narrow(spall-.379+.178*(field-.5),.054,.038)*smoothstep(.137,.719,seepage);
        float wick=smoothstep(.417,.762,.56*spall+.299*seepage+.172*field+.152*grain1);
        float cover=smoothstep(.173,.687,runnel+.217*flute+.261*grain1);
        vec3 shadow=mix(vec3(.062,.134,.131),vec3(.124,.084,.072),ember);
        vec3 veinCoat=mix(vec3(.396,.494,.239),vec3(.751,.592,.403),ember);
        vec3 shale=mix(base,shadow,.491*dark+.146*flute);
        shale*=.884+.244*spall+.101*seepage-.109*joint-.142*flute+.115*lip;
        shale=mix(shale,veinCoat,.438*wick*cover*(1.-.47*dark));
        shale+=vec3(.139,.126,.073)*lip+.053*wick*grain1;
        // 苔留在页岩含水的台肩，背阴处留有水槽。土壁和顶面用同一条节理方向。
        if(uCloudCleft>.001){
          float shelf=smoothstep(.197,.712,n.z)*smoothstep(.263,.731,spall*.447+grain1*.362+seepage*.267);
          float channel=smoothstep(.417,.781,.56*runnel+.414*seepage+.21*flute);
          float moss=smoothstep(.237,.92,1.136*shelf+.617*channel-.133*joint+.163*wick);
          vec3 dry=mix(vec3(.254,.291,.152),vec3(.552,.554,.247),shelf);
          vec3 wet=mix(vec3(.147,.262,.188),vec3(.364,.417,.152),lip*.417+grain1*.583);
          shale=mix(shale,mix(dry,wet,channel),moss*uCloudCleft*(.69-.26*dark));
          shale*=1.+uCloudCleft*(.126*lip+.114*wick-.151*flute-.154*dark);
        }
        if(ember>.001){
          // 炉旁旧壁的铁痕顺着湿缝向下。宽暗带固定在实际斜面，干壳断在低处的台肩。
          float dampBand=smoothstep(.263,.681,.771*runnel+.314*seepage+.121*spall);
          float rimDust=smoothstep(.327,.743,.528*wick+.371*flute+.263*grain1);
          float ochre=clamp(.461*lip+.147*rimDust+.387*cover,.0,1.);
          shale*=.817+.369*seepage+.211*lip-.247*dampBand-.221*joint;
          shale+=vec3(.153,.082,.053)*ochre*(1.-.597*dampBand);
          shale=mix(shale,vec3(.133,.179,.183)*(.463+.89*spall),.396*dampBand);
        }
        base=mix(base,shale,scarp);
        sheen+=scarp*(.107*dark+.057*wick);
      }
      if(bankSlope>.0){
        // 沉积有松有硬，顺斜面夹出不连续的浅唇。岩块中间留整块颜色，裂隙处才露出湿冷阴面。
        float arc=breccia+.213*(grain1-.5)+.087*(grain2-.5);
        float join=narrow(arc-.316,.024,.053);
        float flaw=narrow(weather-.467+.037*(field-.5),.018,.056);
        float plane=smoothstep(.288,.783,.731*tiltLift+.286*field+.136*(grain1-.5));
        float dark=smoothstep(.631,.848,weather+.183*(breccia-.5));
        float glint=smoothstep(.369,.771,arc)*(.311+.687*plane);
        float rain=(.367+.633*mist)*smoothstep(.197,.723,.58*plane+.435*weather);
        float relief=.728+.387*plane+.193*breccia-.183*flaw*(1.-plane)-.146*join-.177*dark;
        float shallows=1.-smoothstep(.021,.713,abs(.473-arc));
        vec3 dirt=mix(vec3(.412,.351,.283),vec3(.341,.41,.429),pool);
        dirt=mix(dirt,vec3(.561,.369,.256),ember);
        vec3 wetRock=base*mix(vec3(1.),vec3(.698,.853,.937),rain);
        vec3 rind=mix(wetRock,dirt,glint*(.173+.242*ember));
        rind+=mix(vec3(.095,.083,.069),vec3(.069,.113,.129),pool)*flaw*plane*(.491+.37*grain1);
        base=mix(base,rind*relief,bankSlope*(1.-.311*uCloudCleft));
        sheen+=.053*bankSlope*rain*shallows;
      }
      base*=1.+grain-.226*tide;
      // 台座是宽面废窑砖。墙脚沿真实砌缝分层，迎光面带氧化铁，背阴面有青灰窑皮。
      if(ember>.001&&mat==3&&abs(vLinen.z+195.)<.01){
        vec4 post=vec4(.0,.0,1.,.0);
        for(int i=0;i<7;i++){vec4 q=uShed[i];if(distance(q.xy,vW.xy)<8.){post=q;break;}}
        vec4 sieve=uShed[4];
        vec2 curb=sieve.xy+vec2(-sieve.w,sieve.z)*-6.016+sieve.zw*14.596;
        if(distance(curb,vW.xy)<4.33)post=sieve;
        vec2 d=vW.xy-post.xy;
        vec2 place=vec2(dot(d,vec2(-post.w,post.z)),dot(d,post.zw));
        vec2 slant=vec2(.939*place.x+.962*place.y,p.z);
        vec2 course=slant*vec2(1.01,3.529)+vec2(.119*grain1+.073*grain2,.183*field+.13*grain1);
        course.x+=.454*mod(floor(course.y),2.);
        vec2 edge=abs(fract(course)-.5);
        float joint=smoothstep(.409,.487,max(edge.x,edge.y));
        float age=noiseAt(floor(course)*.68+post.xy);
        vec3 warm=mix(vec3(.428,.312,.228),vec3(.722,.531,.384),age);
        vec3 grey=mix(vec3(.226,.242,.264),vec3(.557,.524,.426),.763*age+.287*grain2);
        base=mix(base,mix(grey,warm,smoothstep(.43,.63,field+.094*grain1)),.689);
        base*=.84+.31*grain1+.137*grain2-.381*joint;
        base+=vec3(.088,.076,.04)*narrow(edge.y-.405,.051,.043);
      }
      if(ember>.001&&mat==3&&abs(vLinen.z+196.)<.01){
        // 浅沟的老陶片。水只在相邻泥床里留湿印，瓦脊不作高光。
        float clay=smoothstep(.218,.761,.386*grain1+.327*grain2+.287*fleck);
        base=mix(base,vec3(.288,.216,.169),.137+.284*clay);
        base*=.832+.19*clay;
        sheen=.039;
      }
    }else if(mat==0&&ember>.001&&abs(vLinen.z+198.)<.01){
      // 只在伞盖上长出不连贯的鳞片。翻卷的背面保留菌褶原色，不把石质斑点带到柄上。
      vec2 skin=p.xy+vec2(.364,-.257)*p.z;
      vec3 slopeWeight=splintWeight(n);
      float coat=noiseAt(skin*2.719);
      float shear=barkAt(p*vec3(7.831,7.114,8.271)+coat*.683,slopeWeight);
      float patina=barkAt(p*vec3(25.663,30.591,28.366)+shear*.538,slopeWeight);
      float detail=1.-smoothstep(.026,.136,length(fwidth(p)));
      float spot=.583*shear+.277*coat+.14*patina;
      float flake=smoothstep(.604,.761,spot)*detail*smoothstep(.07,.795,vN.z);
      float edge=narrow(spot-.601,.029,.048)*detail;
      base=mix(base,vec3(.289,.149,.118)*(.713+.75*patina),.61*flake);
      base*=.848+.249*coat+.063*shear+detail*(.207*(patina-.54)+.116*(shear-.5));
      base+=vec3(.104,.068,.037)*edge*smoothstep(.34,.748,patina);
      // 伞檐微波浪处的细孔和浅露痕只在贴近时出现，背面低光，避开规则放射亮线。
      float lip=1.-smoothstep(.31,.897,vN.z);
      float textureScale=1.-smoothstep(.015,.082,length(fwidth(p)));
      float pore=smoothstep(.719,.882,patina+.217*(shear-.51));
      float rimlet=narrow(.441-spot,.037,.018)*smoothstep(.287,.817,coat);
      base*=1.-textureScale*lip*(.439*pore+.141*(1.-coat)+.091*(1.-shear));
      base+=vec3(.087,.066,.037)*rimlet*detail*(.287+.712*lip);
      sheen=.031+.076*(1.-flake)*shear;
    }else if(mat==9&&ember>.001&&abs(vLinen.z+198.)<.01){
      // 沿晒槽的真实长轴。最上槽的湿泥仍保留搅动，下面两槽的泥砖才露出线切的层理。
      vec4 bed=uShed[4];
      vec2 dir=vec2(-bed.w,bed.z),grainDir=vW.xy-bed.xy;
      vec2 mud=vec2(dot(grainDir,dir),dot(grainDir,bed.zw));
      float slurry=1.-smoothstep(-7.218,-6.885,mud.x);
      float dry=smoothstep(-6.873,-4.213,mud.x);
      float fine=1.-smoothstep(.017,.066,length(fwidth(p)));
      float lump=noiseAt(mud*vec2(7.473,6.244)+p.z*8.763);
      vec2 skewMud=mat2(.873,.483,-.483,.873)*mud;
      float sand=noiseAt(skewMud*vec2(47.693,43.341)+p.z*49.773+1.244*lump);
      float track=noiseAt(mud*vec2(9.397,35.549)+vec2(.831*lump+sand*.274,5.833*mud.x+p.z*16.291));
      float fold=slurry*.584+(1.-slurry)*(1.-smoothstep(.325,.743,n.z));
      float cut=narrow(sand-.417-.194*(lump-.5),.014,.053)*smoothstep(.412,.831,track)*dry;
      base*=mix(vec3(.873,.789,.746),vec3(.946,.976,.972),slurry);
      base*=.923+.112*lump+fine*(.122*(sand-.5)+.127*(track-.53)*(1.-.66*fold)-.138*cut);
      base+=vec3(.073,.045,.026)*fine*smoothstep(.744,.919,sand+.126*track)*(.312+.688*dry);
      sheen=.032+(.117+.073*lump)*slurry+.063*(1.-dry)*smoothstep(.621,.842,sand);
    }else if(mat==9&&ember>.001&&abs(vLinen.z+197.)<.01){
      // 低温粗釉只沿釜肩和壶腹的弧线留窄釉光，炉灰积在把手下方。
      float bloom=noiseAt(p.xy*5.556+p.z*.484);
      float pore=noiseAt(p.xy*21.648+p.z*8.927);
      float kiln=smoothstep(.284,.779,.778*bloom+.279*pore);
      float rim=pow(1.-facing,2.)*(1.-smoothstep(.21,.783,abs(n.z)));
      base*=.879+.287*kiln+.114*pore;
      base+=vec3(.211,.182,.119)*rim;
      sheen=.374+.19*kiln;
    }else if(mat==9&&ember>.001&&abs(vLinen.z+196.)<.01){
      // 墙的手抹土层沿实梁柱走向。白灰从撑木下和补泥边退开，露出高温烧旧的砖。
      vec4 post=vec4(.0,.0,1.,.0);
      for(int i=0;i<7;i++){vec4 q=uShed[i];if(distance(q.xy,vW.xy)<4.96){post=q;break;}}
      float along=dot(vW.xy-post.xy,vec2(-post.w,post.z));
      vec2 wall=vec2(along,p.z);
      float stain=noiseAt(wall*vec2(1.034,.429)+post.xy);
      float lime=noiseAt(wall*vec2(1.428,1.631)+.413*stain);
      float freckle=noiseAt(wall*vec2(7.83,9.217)+.592*lime);
      float rake=noiseAt(wall*vec2(.817,5.91)+1.18*stain+.407*lime);
      float pores=noiseAt(38.179*wall+.427*rake);
      float wet=narrow(stain+.196*lime-.34,.046,.093);
      vec2 unit=wall*vec2(1.488,4.731)+vec2(.122*lime,.145*stain)+.088*rake+.058*freckle;
      unit.x+=.51*mod(floor(unit.y),2.);
      vec2 row=floor(unit);
      vec2 mortar=abs(fract(unit)-.5);
      float course=smoothstep(.397,.476,max(mortar.x,.998*mortar.y));
      float firing=noiseAt(.831*row+post.xy*2.71);
      vec3 brick=mix(vec3(.292,.218,.193),vec3(.701,.373,.221),.68*firing+.32*stain);
      brick*=.843+.341*freckle+.122*pores;
      brick=mix(brick,vec3(.233,.206,.189),course*.83);
      float rag=.473*stain+.243*rake+.233*lime+.136*freckle+.081*pores;
      float gap=distance(fract(along/1.728),.5);
      float blister=rag-.132*smoothstep(.14,.481,gap);
      float lacuna=smoothstep(.653,.765,blister+.056*course);
      vec3 chalk=mix(base,vec3(.819,.703,.511),.253+.573*smoothstep(.29,.738,rag));
      chalk*=.739+.177*lime+.136*freckle+.184*rake+.128*pores-.15*wet;
      float chipped=narrow(blister-.703,.037,.039);
      base=mix(chalk,brick,lacuna)+vec3(.077,.039,.012)*chipped;
      sheen=.029*lacuna;
      #endif
    }else if(mat==30||mat==2||mat==17){
      #if VALE_PASS > 0
      if(abs(vLinen.z+196.)<.01&&ember>.001){
        // 案面是顺着长边刨平的木板，盛坯箱竖拼。先还原实际朝向，再以板面交界收窄纹理。
        vec4 post=vec4(.0,.0,1.,.0);
        for(int i=0;i<7;i++){
          vec4 q=uShed[i];
          vec2 d=vW.xy-q.xy;
          if(dot(d,d)<64.){post=q;break;}
        }
        vec2 d=vW.xy-post.xy;
        vec2 site=vec2(dot(d,vec2(-post.w,post.z)),dot(d,post.zw));
        float horizontal=step(.71,abs(n.z));
        float edge=step(.673,abs(dot(n.xy,vec2(-post.w,post.z))));
        vec2 grainUV=mix(vec2(mix(site.x,site.y,edge),p.z),site.yx,horizontal);
        float band=grainUV.x*3.71;
        float annual=noiseAt(grainUV*vec2(5.24,1.28));
        float pitch=noiseAt(grainUV*vec2(28.7,1.43)+.538*annual);
        float pore=noiseAt(grainUV*vec2(53.12,5.13)+annual*vec2(.641,.219));
        float fade=1.-smoothstep(.021,.176,length(fwidth(grainUV)));
        float bevel=narrow(fract(band+.013*pitch)-.5,.019,.022)*fade;
        base*=.79+.193*annual+.217*pitch+.146*(pore-.5)*fade-.311*bevel;
        base+=vec3(.047,.034,.027)*narrow(fract(band+.013*pitch)-.564,.011,.027)*fade;
        sheen=.065*horizontal;
      }else if(abs(vLinen.z+217.)<.01){
        // 纵向脊线从一根支根平滑收进柄部。用顺圆周的周期相位形成细槽，接缝两侧相同。
        float a=vLinen.x*6.2831853;
        float rank=vLinen.y;
        vec2 xy=vec2(cos(a),sin(a));
        float wild=noiseAt(p.xy*.747+vec2(.173,.261)*p.z);
        float groove=noiseAt(xy*vec2(5.42,5.19)+vec2(.883,.431)*p.z+.936*wild);
        float thin=noiseAt(xy*vec2(11.46,12.67)+vec2(.697,1.173)*p.z+groove*.476);
        float damp=1.-smoothstep(.106,.639,rank+.223*(wild-.447));
        float fiber=.514*groove+.292*wild+.194*thin;
        float deep=narrow(fiber-.359,.016,.039)*smoothstep(.163,.69,thin);
        float fissure=sin(23.*a+4.37*groove+.317*p.z+.313*sin(6.*a));
        float strand=smoothstep(.541,.958,fissure)*smoothstep(.276,.789,groove);
        float fine=1.-smoothstep(.039,.168,length(fwidth(p)));
        float crack=narrow(fract(6.41*groove+.772*fiber)-.38,.057,.049);
        float fleck=smoothstep(.338,.752,thin)*crack*(1.-smoothstep(.09,.361,fwidth(6.41*groove+.772*fiber)));
        base*=.719+.425*fiber+.133*strand-.176*deep+.261*fine*(thin-.3)-.231*fleck*fine;
        // 根颈的浅色菌衣在粗糙部位成团，潮湿面有暗边。
        vec3 section=splintWeight(n);
        float clover=barkAt(p*3.237+groove*.486,section);
        float tip=barkAt(p*15.193+clover*.854,section);
        float ridge=smoothstep(-.156,.846,vN.z);
        float plush=.447*clover+.249*thin+.174*tip+.099*wild+.121*ridge;
        float velvet=damp*smoothstep(.427,.703,plush+.149*(clover-.583))*(.629+.311*ridge);
        vec3 fur=mix(vec3(.129,.182,.137),vec3(.464,.493,.217),smoothstep(.271,.784,plush));
        base=mix(base,fur*(.634+.258*ridge+.224*clover+.315*fine*(tip-.497)),velvet);
        base+=vec3(.107,.099,.064)*smoothstep(.718,.857,.447*clover+.553*tip)*(.429+.57*ridge);
        sheen+=damp*(1.-velvet)*.136;
      }else if(abs(vLinen.z+215.)<.01&&mat==30){
        // 板根开裂的主方向仍竖直，越接近坡脚，潮气和保留的横纹越多。
        vec3 section=splintWeight(n);
        float ridges=barkAt(p*vec3(1.793,1.673,.816),section);
        float fibre=barkAt(p*vec3(8.917,8.177,1.794)+.976*ridges,section);
        float seam=barkAt(p*vec3(17.782,18.416,4.739)+1.314*fibre,section);
        float hair=.683*ridges+.351*fibre-.033;
        float fine=1.-smoothstep(.029,.138,length(fwidth(p)));
        float divide=narrow(fibre-.291-.151*(ridges-.413),.03,.063)*smoothstep(.241,.583,seam);
        float lift=smoothstep(.382,.714,.57*hair+.207*seam+.227*fibre);
        vec3 coat=mix(vec3(.198,.158,.136),vec3(.479,.398,.309),lift);
        float chips=barkAt(p*vec3(51.418,49.793,27.631)+1.173*seam,section);
        float chip=clamp(.613*chips+.387*seam,.0,1.);
        float scale=smoothstep(.559,.862,chip)*fine;
        float elbow=narrow(fract(fibre*3.228+.283*seam)-.621,.047,.084)*smoothstep(.341,.843,chips);
        base=mix(base,coat,.591+.198*lift)*(.871+.362*hair);
        base+=vec3(.084,.076,.059)*scale+.027*fine*elbow;
        base*=1.+fine*(.218*(seam-.43)+.154*(chips-.5)-.173*divide);
      }else
      #endif
      {
        vec2 uv=mat==30?vec2(.91*p.x+.617*p.y,.366*p.z):p.xy+.312*p.z;
        float age=noiseAt(uv*2.26),grainV=noiseAt(uv*vec2(11.2,2.88)+age*2.284);
        float fold=noiseAt(uv*vec2(36.12,4.48)+vec2(2.454*grainV,age));
        base*=.648+.363*age+.207*grainV+.11*fold;
        base*=1.-.381*narrow(grainV-.338,.031,.026)*(1.-smoothstep(.013,.116,length(fwidth(uv))));
        oldBase=base;
      }
    }else if(mat==11&&VALE_PASS>0&&ember>.001&&abs(vLinen.z+196.)<.01){
      float knot=noiseAt(p.xy*11.321+p.z*.719);
      float hemp=noiseAt(p.xy*24.7+p.z*11.4+.411*knot);
      // 棚口有经纬交错的短线，越过可辨距离便整片隐去，避免细白丝在运动时闪动。
      vec2 weave=vec2(.743*p.x+.669*p.y+.277*p.z,.743*p.y-.669*p.x+.464*p.z);
      float span=length(fwidth(weave));
      float close=1.-smoothstep(.0031,.013,span);
      float thread=sin(weave.x*189.+3.94*knot)+cos(weave.y*161.-4.21*hemp);
      base*=.789+.136*knot+.211*hemp+.033*thread*close;
      base+=vec3(.061,.041,.03)*pow(1.-facing,2.);
    }
    ember=furnace;
    base=mix(oldBase,base,uValeInk.x);
    sheen=mix(oldSheen,sheen,uValeInk.x);
    if(mat==8||mat==20){
      if(vLinen.z< -255.5&&vLinen.z> -259.5){
        vec4 leaf=cutSprig(dist);
        vec3 pigment=leaf.rgb/max(leaf.a,.04);
        float edge=pigment.r;
        float shoot=1.-vLinen.y;
        float tip=smoothstep(.196,.839,shoot);
        // 风场只抬弯叶尖。贴土的叶鞘和地面的受光接近，金色集中在结籽部位。
        base*=mix(vec3(.762,.791,.823),vec3(1.147,1.106,1.043),edge);
        base*=.972+.161*tip;
        base+=vec3(.034,.028,.013)*tip*edge;
        base+=vec3(.056,.057,.031)*(1.-tip)*smoothstep(.12,.43,edge);
        base=mix(base,vec3(.839,.679,.394)*(.658+.489*edge),.623*pigment.b);
        float pollen=smoothstep(.347,.609,pigment.g);
        vec3 petal=mix(vec3(.949,.957,.915),vec3(.942,.693,.264),smoothstep(.343,.877,pigment.b));
        base=mix(base,petal*(.766+.289*edge),pollen);
        float alpine=daylight*(1.-smoothstep(177.,294.,-vW.z));
        float opening=alpine*(1.-pollen)*(1.-.614*pigment.b);
        vec3 meadow=mix(vec3(.644,.768,.819),vec3(.872,.933,.956),tip*(.762+.238*edge));
        base*=mix(vec3(1.),meadow,opening);
        if(mat==8)base=deciduous(base,(1.-pollen)*.76,clamp(edge*.58+pigment.b*.42,0.,1.),roof,dist);
        sheen=.023+.026*edge;
      }else if(vLinen.z< -187.5&&vLinen.z> -191.5){
        vec4 leaf=cutSprig(dist);
        vec3 pigment=leaf.rgb/max(leaf.a,.04);
        float warm=pigment.b*.65;
        float bark=smoothstep(.24,.82,pigment.g);
        float mid=pigment.r;
        base*=vec3(.51,.574,.612)+vec3(.862,.792,.647)*mid;
        base+=vec3(.061,.077,.039)*smoothstep(.624,.934,mid);
        base=mix(base,vec3(.312,.245,.212),bark*.91);
        base*=mix(vec3(1.),vec3(1.26,1.041,.933),warm);
        if(mat==8&&vLinen.z> -190.5)base=deciduous(base,1.-smoothstep(.06,.22,pigment.g),clamp(.37*mid+.63*pigment.b,0.,1.),roof,dist);
        sheen=.017+.057*(1.-bark);
      }else if(vLinen.z< -199.5&&vLinen.z> -203.5){
        vec2 uv=vLinen.xy;
        float x=abs(uv.x),v=uv.y,side=sign(uv.x);
        float fine=1.-smoothstep(.011,.094,length(fwidth(uv)));
        float b=(v-x*(.172+.056*v))*4.94+.196*side;
        if(vLinen.z> -200.5)b=(v*.972-.061-x*(.056+.094*v)+.004*cos(32.*v+side))*13.1+.144*side;
        float relief=.081*sin(b*6.283)+.066*side;
        float vein=narrow(x,.027,.019)+.64*narrow(fract(b)-.5,.032,.013);
        if(vLinen.z< -201.5&&vLinen.z> -202.5){
          float g=uv.x/max(.187,.209+.863*v)*3.61;
          relief=.088*sin(g*6.28)+.162*cos(floor(g+.5)*4.47);
          vein=narrow(fract(g+.5)-.5,.038,.067)*.73;
        }
        if(vLinen.z< -202.5&&uCloudCleft>.001){
          // 宽副叶和岸边小叶共享脉序。横脉沿主筋的两侧弯向叶尖，水锈滞留在卷边的小褐斑里。
          float speck=noiseAt(uv*vec2(8.7,11.19)+vW.xy*.187);
          float spot=noiseAt(uv*vec2(33.17,52.)+.172*vW.z+.625*speck);
          float haze=noiseAt(uv*vec2(93.,99.)+spot+vW.xy);
          float bud=pow(max(.0,sin(pow(v,.836)*3.14159)),.713);
          float rim=smoothstep(.67,.913,x/(.127+bud));
          float rib=(v-.092*x-.167*x*x)*7.197+.101*side+.327*speck+.041*haze;
          float d=fract(rib)-.5,mid=1.-smoothstep(.009,.023,x);
          float spread=smoothstep(.067,.31,x)*(1.-smoothstep(.531,.881,x));
          float arc=1.-smoothstep(.017,.051,abs(d));
          float s=fract(rib*2.871+x*7.943+.193*spot+.766*speck)-.5;
          float minor=(1.-smoothstep(.008,.123,abs(s)))*spread*smoothstep(.232,.633,speck);
          float weight=uCloudCleft*fine;
          relief=mix(relief,.281*(speck-.52)+.176*(spot-.5)+.113*(haze-.5)+.063*cos(d*6.283),weight);
          vein=mix(vein,.67*mid+.503*arc*(1.-x)+.24*minor,weight);
          base=mix(base,mix(vec3(.318,.234,.114),vec3(.617,.481,.228),haze),
            (.119+.637*rim)*smoothstep(.713,.876,.237*speck+.49*spot+.273*haze)*weight);
          base*=1.-.157*weight+.196*rim*weight;
          sheen+=.067*weight*spot;
        }
        base*=.753+.357*v+relief;
        base+=vec3(.206,.169,.047)*vein*fine*(1.-v*.741);
      }
      base+=vec3(.043,.046,.011)*smoothstep(.3,.922,abs(n.z));
      aura=.103+.14*roof;
    }else if(mat==6){
      aura=1.;
    }else if(mat==12){
      sheen=.361;
    }
    if((mat==0||mat==31)&&abs(vLinen.z+258.)<.01){
      // 潮湿的巨叶。隔着叶片的天光最透亮，支脉和水锈把透光分成不均匀的小块。
      vec2 uv=vLinen.xy;
      float side=clamp(uv.x/max(.036,uv.y),0.,1.);
      float wet=noiseAt(vW.xy*1.537+.133*vW.z),pore=noiseAt(vW.xy*13.492+wet);
      float detail=1.-smoothstep(.011,.067,length(fwidth(uv)));
      float rib=1.-smoothstep(.005,.036+.053*(1.-uv.y),side);
      float arch=(uv.y-.144*uv.x-.105*side*uv.y*(1.-side))*8.33+.147*wet+.037*pore;
      float fork=(1.-smoothstep(.017,.081,abs(fract(arch)-.5)))*(1.-side*.81);
      float tiny=1.-smoothstep(.016,.076,abs(fract(arch*3.11+side*3.52-.212*pore+.69*wet)-.5));
      float fold=sin(3.14159*side-.46*wet);
      float relief=.874+.136*fold-.046*pow(side,4.);
      float ruby=smoothstep(.917+.042*wet,1.,uv.y)*(.224+.392*pore);
      float rot=smoothstep(.726,.922,.337*wet+.663*pore)*smoothstep(.5,1.,uv.y);
      base*=.943+.125*uv.y+.273*(wet-.484)+detail*(.171*(pore-.4)-.119*tiny);
      base=mix(base*relief,vec3(.412,.268,.117),min(.937,ruby+rot*detail));
      base+=vec3(.159,.166,.076)*(.79*rib+.961*fork*detail);
      float thin=(1.-rib)*(.871-.275*fork*detail)*(.441+.536*shaft)*daylight;
      base+=vec3(.194,.241,.081)*thin*(.617+.377*max(0.,-n.z));
      sheen=.09*(1.-side)*smoothstep(.41,.9,wet);
    }
    // 雨冠林的树皮和苔石共用林冠透光；用真实附着面与枝叶的色相区分苔、地衣和沉积。
    float grove=smoothstep(137.,181.,-vW.z)*(1.-smoothstep(331.,377.,-vW.z));
    float fernLight=0.;
    if(grove>0.&&mat!=6&&mat!=29){
      vec2 canopy=p.xy-vec2(.361,-.227)*p.z;
      float gaps=noiseAt(canopy*.224+uTime*.004);
      float sprout=noiseAt(canopy*.717+.897*gaps+uTime*vec2(.011,.006));
      float frond=noiseAt(canopy*vec2(1.831,2.317)+.713*sprout+uTime*.026);
      float well=smoothstep(.45,.651,.377*gaps+.316*sprout+.211*frond+.096*crown);
      fernLight=well*grove*daylight*(.71+.29*shaft);
      float spot=daylight*grove*(.32+.68*well);
      // 水沿降水暴露的岩缝往下，顺层次长短不同。灰蓝的干面仍露出原来的矿脉。
      if(mat==28&&abs(vLinen.z+195.)<.01&&steep>.514){
        vec2 strike=vec2(p.x*.824+p.y*.571,p.z+.168*p.y-.039*p.x);
        vec2 dip=vec2(p.x*.571-p.y*.824,p.z-.163*p.x);
        float axes=abs(dot(normalize(n.xy),vec2(.571,-.824)));
        float tilt=smoothstep(.31,.816,axes);
        float shelf=mix(noiseAt(dip*vec2(.563,1.413)),noiseAt(strike*vec2(.621,1.256)),tilt);
        float gully=mix(noiseAt(dip*vec2(1.131,.167)+.159*shelf),noiseAt(strike*vec2(1.036,.142)+.161*shelf),tilt);
        float pore=mix(noiseAt(dip*vec2(6.236,4.157)+gully*.291),noiseAt(strike*vec2(6.326,4.93)+gully*.372),tilt);
        float lobe=.344*shelf+.521*gully+.135*pore;
        float wetting=grove*mix(.712,1.,uSpringFog.x);
        float seam=smoothstep(.435,.713,gully)*wetting;
        float shelfEdge=smoothstep(-.193,.23,vN.z);
        float splash=smoothstep(.573,.794,lobe+.157*shelfEdge)*seam;
        float white=smoothstep(.642,.872,shelf*.531+pore*.469);
        base*=1.+.58*grove*(lobe-.481)-.256*seam;
        vec3 silk=mix(vec3(.166,.218,.162),vec3(.446,.481,.224),shelfEdge*(.29+.641*shelf+.123*pore));
        base=mix(base,silk,splash);
        base+=grove*white*(1.-splash)*vec3(.096,.09,.071);
        sheen+=.212*seam*(1.-splash);
      }
      if(abs(vLinen.z+215.)<.01){
        vec3 section=splintWeight(n);
        float wood=barkAt(p*.947,section);
        float clump=barkAt(p*2.719+.731*wood,section);
        float tufts=barkAt(p*7.537+.438*clump,section);
        float spore=barkAt(p*26.521+.343*tufts,section);
        float close=1.-smoothstep(.019,.105,length(fwidth(p)));
        float growth=.496*clump+.309*tufts+.195*wood;
        float top=smoothstep(-.178,.77,vN.z);
        float verdant=mat==31?.077:mat==28?-.34:.084*smoothstep(-.023,.078,vC.g-vC.r);
        float moss=smoothstep(.497,.801,growth+.122*top+verdant);
        if(mat==28)moss*=smoothstep(.089,.51,vN.z)*.893;
        if(mat==30)moss*=smoothstep(.107,.638,top+.337*wood)*.853;
        if(mat==31){
          // 夹在裸树皮和新绒之间的旧苔。留出龟裂的灰褐色木底，不让整条棱发亮。
          float old=smoothstep(.159,.784,.573*wood+.427*clump);
          base=mix(base,mix(vec3(.169,.154,.123),vec3(.319,.297,.151),old),1.-.453*top*top);
          base*=.743+.417*growth+.187*close*(spore-.47);
        }
        vec3 velvet=mix(vec3(.132,.203,.162),vec3(.36,.421,.24),
                         smoothstep(.429,.914,growth+.119*top));
        velvet*=.769+.11*top+.236*tufts+close*.319*(spore-.451);
        velvet+=vec3(.087,.061,.039)*close*smoothstep(.712,.866,.419*tufts+.581*spore);
        velvet*=mix(vec3(.847,.959,.983),vec3(.988,1.003,.959),spot);
        float fleck=smoothstep(.669,.817,.611*tufts+.241*spore+.148*clump);
        float crust=fleck*(1.-moss)*smoothstep(.391,.696,growth);
        base=mix(base,velvet,moss*grove);
        base+=vec3(.114,.127,.096)*grove*crust*mix(.45,1.,close);
        sheen+=.049*grove*smoothstep(.582,.747,growth)*(1.-moss);
      }
    }
    vec3 sun=normalize(vec3(uSun.xy*.68,.796));
    float key=clamp(.358+.721*dot(n,sun),0.,1.);
    if(blade)key=.152+key*.668;
    float baked=1.;
    if(uShadow>.5&&all(lessThan(abs(vS-.5),vec3(.499)))){
      baked=.58+.42*texture(uSh,vS-vec3(0.,0.,.00063));
    }
    vec3 ambient=mix(vec3(.389,.462,.553),vec3(.396,.439,.523),pool);
    ambient*=mix(.612,1.,daylight+pool*(1.-daylight));
    ambient*=.92+(blade?.06:.204)*n.z;
    vec3 direct=mix(vec3(.931,.904,.831),vec3(.412,.584,.652),pool);
    vec3 beam=mix(vec3(.973,.943,.856),vec3(.412,.631,.712),pool);
    beam=mix(beam,vec3(.942,.954,.763),fen);
    direct=mix(direct,mix(vec3(.842,.757,.641),vec3(1.,.622,.301),fire),ember);
    ambient+=vec3(.049,.043,.047)*ember+vec3(.04,.032,.066)*abyss;
    vec3 light=ambient+direct*(.238+.166*daylight+depthLight*.261)*key;
    light+=beam*shaft*(.17+.83*daylight)*(.112+.417*key)*baked;
    light+=mix(mix(vec3(.391,.294,.156),vec3(.132,.469,.526),pool),
               vec3(.472,.279,.104),ember)*min(1.,lamplight);
    light+=vec3(.114,.119,.107)*handLight*(.78+.43*key);
    float gloss=pow(max(0.,dot(reflect(-view,n),sun)),18.);
    float rim=pow(1.-facing,3.4);
    if(mat==4||mat==8||mat==20||mat==28||mat==30){
      float canopy=1.-smoothstep(319.,376.,-vW.z);
      float pattern=noiseAt(p.xy*.119+p.z*.045+uTime*.007);
      float mottled=smoothstep(.394,.696,pattern*.487+ripples*.368+crown*.145);
      float poolOfLight=clamp(.263*roof+.926*mottled,0.,1.);
      float sunlit=canopy*daylight;
      if(uCloudCleft>.001){
        // 湿壁下的亮斑来自头顶那口井。暗色沿枝条与侧坡连成片，碎光只在受光的一段断开。
        // 延伸方向取石缝受光的坡度，复用同一组世界坐标噪声，倒影和回身时不随屏幕漂。
        float sunWell=roof*(1.-smoothstep(48.,86.,dist));
        float cluster=smoothstep(.338,.669,.503*pattern+.328*ripples+.169*crown);
        float rimLit=smoothstep(.098,.863,.7*key+.18*steep+.21*n.z);
        float curtain=sunWell*smoothstep(.269,.728,.651*cluster+.349*sunWell)*baked;
        float shade=daylight*uCloudCleft;
        light*=mix(vec3(1.),mix(vec3(.691,.836,.947),vec3(1.132,1.053,.926),curtain),shade);
        light+=vec3(.408,.317,.154)*(.16+.84*rimLit)*curtain*shade;
        float overhang=smoothstep(.241,.693,.714*pattern+.528*mottled)*shade;
        // 崖上肩带的明度随开口和法线，不随玩家走过漂动。
        // 莎草/碎叶另走 -256 段，不能与朝光的巨叶背脉再叠一层透光。
        if(blade&&abs(vLinen.z+203.)<.5)light+=vec3(.318,.294,.148)*(.267+.733*key)*overhang;
        else if(blade&&vLinen.z< -255.5){
          float down=smoothstep(-.268,.912,n.z);
          float flare=.094+.113*rimLit+.057*down;
          light*=1.-shade*(.029+flare*curtain+.051*overhang);
        }
        else if(mat==8){
          // 背阴面只接到叶缘的天空散射色。让茎叶从湿苔里舒展开，叶脚保持暗部。
          float tip=blade?smoothstep(.37,.927,vLinen.y):.0;
          light*=1.-.116*curtain*shade;
          light+=vec3(.118,.131,.077)*shade*tip*(.417+.47*rimLit);
        }
        else if(mat==28){
          float dewline=smoothstep(.037,.814,.394*curtain+.427*roof+.347*daylight*key+.197*pattern);
          float mantle=smoothstep(.041,.597,n.z+.013)*shade*overhang;
          light+=vec3(.247,.224,.145)*overhang*(.116+.615*rimLit);
          light+=vec3(.244,.221,.103)*mantle*(.286+.714*dewline);
        }
      }
      light*=mix(vec3(1.),mix(vec3(.646,.759,.825),vec3(1.132,1.076,.978),poolOfLight),sunlit);
      if(mat==28){
        float crown=smoothstep(7.,31.,height);
        float broken=noiseAt(p.xy*.299+vec2(.173,-.408)*p.z);
        light+=vec3(.165,.14,.128)*sunlit*smoothstep(.124,.687,n.z)*poolOfLight;
        light+=(.492*key+.062)*crown*sunlit*(.364+.636*poolOfLight)*vec3(1.,.941,.774);
        light*=1.+.214*(broken-.513)*smoothstep(.1,.86,steep);
      }
      if(mat==4)light*=mix(vec3(1.),vec3(.928,.947,.984),sunlit);
    }
    if(grove>0.&&(mat==28||mat==30||mat==31||mat==8||mat==4||mat==7)){
      // 让灰紫石背和暖绿光斑只沿枝叶开口交替，阴影中仍看得见湿面的体积。
      light*=mix(vec3(1.),vec3(.81,.878,.904),grove*daylight);
      light+=vec3(.567,.491,.315)*fernLight*(.389+.611*key);
    }
    if(blade){
      // 叶背是散射的天光，既不能像顶面一样饱和发亮，也不能背光时突然全黑。
      float below=smoothstep(-.174,.624,-view.z);
      float tree=1.-step(191.5,-vLinen.z);
      light*=1.-tree*(.056+.419*below);
      float grass=step(255.5,-vLinen.z);
      float bush=1.-tree-grass;
      float reverse=smoothstep(-.083,.839,-view.z);
      float damp=smoothstep(79.,186.,-vW.z);
      light*=1.-grass*.116*damp-bush*(.143+.366*reverse)*damp;
      base=mix(base,vec3(dot(base,vec3(.26,.61,.13))),.103+.079*tree+.077*bush);
    }
    if(ember>.001&&mat==0&&abs(vLinen.z+196.)<.01){
      // 菌褶在阴面，帽面有细密的湿斑。自体颜色来自伞面和倾斜的法线，不附加淡黄的灯光。
      vec2 uv=p.xy+vec2(.482,.127)*p.z;
      float patchy=noiseAt(uv*2.33);
      float grainy=noiseAt(uv*11.841+.447*patchy);
      float scale=1.-smoothstep(.016,.124,length(fwidth(uv)));
      float frost=smoothstep(.626,.842,.497*patchy+.503*grainy)*scale;
      base*=.777+.266*patchy+.121*grainy;
      base=mix(base,vec3(.896,.776,.588),frost*.368);
      sheen+=.136*scale*patchy;
    }
    if(mat==30&&abs(vLinen.z+217.)<.01){
      float sky=1.-smoothstep(276.,341.,-vW.z);
      light+=vec3(.203,.174,.143)*sky*(1.-.416*key);
    }
    if(cap&&ember>.001){
      // 悬帘没有直射天光。远处零碎高光只留窄淡矿线，避免转身出现白锯齿。
      float clear=1.-smoothstep(12.,54.,dist);
      sheen*=.46+.31*clear;
      rim*=.59+.234*clear;
      gloss*=.61+.243*clear;
    }
    vec3 lit=base*light+beam*(.071+.11*shaft)*rim+sheen*beam*(gloss+rim*.323);
    if(mat==6)lit=base*1.114+.054*beam;
    else if(mat==8||mat==20)lit+=base*aura*(blade?.527:1.)*(.83+.35*rim);
    else if(mat==0&&abs(vLinen.z+197.)<.01){
      aura=.796;
      lit+=base*(.316+.144*lichen+.28*rim+.134*abs(n.z));
    }
    float body=dot((vW-uPlayer.xyz)*vec3(1.,1.,.32),(vW-uPlayer.xyz)*vec3(1.,1.,.32));
    if(mat==4||mat==7||mat==28)lit*=.719+.281*smoothstep(.05,1.49,body);
    if(mat==4||mat==7)lit*=1.-.351*plinth;
    #if VALE_PASS == 2
    if(ember>.001&&mat==7&&abs(vLinen.z+216.)<.01){
      vec3 prior=lit;
      // 与实柱及石脚同源的檐下漫反射。落影贴真实坡面，屋前留通亮的走道。
      float wear=0.,ash=0.,damp=0.,chips=0.,washout=0.,gravel=0.;
      float shelter=.0,corner=.0,warmth=.0,apron=.0;
      float dust=.0,runner=.0,clinker=.0,stoneEdge=.0,terrace=.0;
      for(int i=0;i<10;i++){
        vec4 post=uShed[i],lamp=uShed[i+10];
        vec2 d=vW.xy-post.xy;
        if(dot(d,d)>86.)continue;
        vec2 site=vec2(dot(d,vec2(-post.w,post.z)),dot(d,post.zw));
        vec2 wall=abs(site);
        if(i<7){
          float lintel=1.-smoothstep(-.473,1.113,max(wall.x-4.068,wall.y-1.94));
          vec2 r=abs(wall-vec2(3.563,1.253));
          float shaft=1.-smoothstep(.114,1.038,dot(r,r));
          vec2 rack=abs(site-vec2(0.,-.916));
          float slab=1.-smoothstep(.316,1.226,max(rack.y,rack.x-2.919));
          float skirt=1.-smoothstep(.18,.715,max(abs(site.y+1.35),wall.x-3.395));
          vec2 foot=vec2(abs(abs(wall.x-1.753)-1.394),abs(rack.y-.419));
          float pad=1.-smoothstep(.0,.082,dot(foot,foot));
          corner=max(corner,max(shaft,max(skirt,pad)));
          shelter=max(shelter,.264*lintel+.234*slab);
          // 晾台作坊、窑火和风棚的灯位各不相同。使用实际挑檐侧向。
          vec2 spill=vW.xy-lamp.xy;
          warmth=max(warmth,exp(-.191*dot(spill,spill)));
          // 出货口和灶前有人经常侧身避柱，脚下压实的亮带沿灯一侧绕开。
          float ruffle=noiseAt(.914*vW.xy);
          float edge=noiseAt(3.49*vW.xy+ruffle*.629);
          float slag=noiseAt(8.421*vW.xy+.831*edge);
          float scuff=.71*(ruffle-.5)+.481*(edge-.5)+.164*(slag-.5);
          vec2 door=lamp.xy-post.xy;
          float side=sign(dot(door,vec2(-post.w,post.z)));
          float path=abs(site.y-.711-.725*smoothstep(.751,3.273,side*site.x)+scuff*.596);
          float track=(1.-smoothstep(.614,1.611,path))*(1.-smoothstep(1.418,5.113,wall.x-.581*side));
          float traffic=track*(1.-slab)*(1.-shaft);
          wear=max(wear,traffic*(.684+.54*edge));
          // 零碎陶砂堆在收料的低边，集中在人少去的柱脚及压台后边。码箱处只留足迹。
          float wash=lamp.z*site.x;
          float lowSide=smoothstep(-1.713,4.173,wash+.774*scuff);
          float skirtBand=(1.-smoothstep(.453,1.894,abs(site.y+1.78)+scuff))*
                          (1.-smoothstep(3.47,5.63,wall.x+scuff));
          float residue=smoothstep(.538,.731,.471*edge+.452*slag+.18*ruffle);
          float press=max(pad,max(.53*skirt,1.-smoothstep(.571,1.129,abs(rack.x-2.82)+rack.y)));
          float pottery=abs(lamp.w-1.);
          float scatter=max(.7*press,skirtBand*(.39+lowSide*.619));
          ash=max(ash,scatter*residue*(.313+.687*pottery));
          // 从棚里端一块坯板到侧面的索具旁，要先绕过门柱。路面向靠近工位一侧磨开。
          vec4 bed=uShed[20+i];
          if(bed.z<4.){
            vec2 off=abs(site-bed.xy)-bed.zw;
            float boundary=max(off.x,off.y);
            float worn=boundary+.463*scuff;
            float scatter=1.-smoothstep(.174,1.343,worn);
            float pressure=1.-smoothstep(.047,.704,boundary);
            float buried=1.-smoothstep(-.127,.391,worn);
            corner=max(corner,buried);shelter=max(shelter,.174*pressure);
            float left=sign(bed.x);
            float crosshill=dot(site,vec2(left,.0));
            float move=abs(2.591+.158*crosshill-site.y+.19*scuff+.35*ruffle);
            float along=smoothstep(-2.637,-.694,crosshill)*(1.-smoothstep(3.65,7.16,crosshill));
            float approach=(1.-smoothstep(.136,1.761,move+.332*scuff))*along;
            float cart=abs(crosshill-abs(bed.x)-.041*site.y+.319*scuff);
            float shortway=1.-smoothstep(.349,1.17,cart);
            float turn=shortway*(1.-smoothstep(.224,2.411,abs(site.y-2.129)+.347*scuff));
            float sweep=max(approach,turn)*(1.-.77*buried)*(1.-.8*shaft);
            float crust=smoothstep(.319,.862,slag+.382*scuff);
            float printMark=1.-smoothstep(.277,.67,abs(cart-.576+.087*scuff));
            traffic=max(traffic,sweep*(.677+.48*crust));
            float plume=1.-smoothstep(.872,3.623,length(site-bed.xy-vec2(.33*lamp.z,.946))+.839*scuff);
            float slip=plume*(.31+.69*residue)+sweep*(.119+.367*crust);
            if(lamp.w>1.5){
              dust=max(dust,.584*slip+.289*scatter*(1.-buried)*crust);
              chips=max(chips,plume*smoothstep(.691,.873,slag+.38*scuff));
            }else if(lamp.w<.5){
              clinker=max(clinker,(.561*slip+.762*scatter*crust)*(1.-.66*buried));
            }else{
              runner=max(runner,printMark*turn*(.33+.737*crust));
            }
            stoneEdge=max(stoneEdge,pressure);
            float footing=(1.-smoothstep(.0,1.976,boundary+.57*scuff))*(1.-buried);
            float cobble=edge*.341+slag*.473+ruffle*.146;
            terrace=max(terrace,footing*(.297+.701*smoothstep(.492,.766,cobble)));
            wear=max(wear,traffic);
          }
          chips=max(chips,scatter*residue*smoothstep(.633,.874,slag)*pottery);
          if(lamp.w>1.5){
            float t=clamp((wash+3.381)/7.524,.0,1.);
            float bend=2.882+2.616*post.z+post.w;
            float gutter=site.y+2.011+.066*sin(t*12.+bend)+.476*pow(t,7.);
            float crossfall=abs(gutter+.073*scuff);
            float fan=(1.-smoothstep(.178,.429+1.162*smoothstep(.639,1.,t),crossfall))*
                      (1.-smoothstep(3.837,5.454,abs(wash-.344)+.317*scuff));
            float groove=.127+.042*sin(12.*t)+.141*t;
            float weight=(1.-smoothstep(.011,.143,crossfall-groove))*
                         (1.-smoothstep(3.263,4.171,abs(wash-.368)));
            float shards=smoothstep(.653,.831,slag*.748+.313*edge);
            washout=max(washout,weight*(.621+.314*edge+.164*slag));
            gravel=max(gravel,fan*shards*(1.-.57*weight));
            damp=max(damp,fan*(.384+.447*lowSide));
          }
          apron=max(apron,lintel*(1.-slab));
        }else{
          float inner=abs(max(abs(site.x)-4.466,abs(site.y)-3.193));
          float hall=1.-smoothstep(-.713,.513,max(abs(site.x)-4.466,abs(site.y)-3.193));
          float portal=site.y<-1.?1.-smoothstep(lamp.w-.486,lamp.w+.423,abs(site.x-lamp.z)):.0;
          corner=max(corner,(1.-portal)*(1.-smoothstep(.07,.723,inner)));
          shelter=max(shelter,.269*hall);
          vec2 stepOut=vW.xy-lamp.xy;
          warmth=max(warmth,exp(-.129*dot(stepOut,stepOut)));
        }
      }
      // 同一条坡有卧石、旧水管和人踩开的侧道。按四座实际桥脚投影，在水管一侧保留小片背阴湿土。
      for(int i=27;i<31;i++){
        vec4 col=uShed[i];vec2 d=vW.xy-col.xy;
        if(dot(d,d)>26.)continue;
        vec2 uv=vec2(dot(d,vec2(-col.w,col.z)),dot(d,col.zw)),post=abs(uv);
        float lane=noiseAt(vW.xy*1.373),rough=noiseAt(vW.xy*5.681+lane);
        float width=max(max(post.x,post.y)-.983,(post.x+post.y-1.571)*.707);
        float seat=width+.114*(rough-.5);
        float toe=1.-smoothstep(-.094,.311,seat);
        float arc=1.-smoothstep(.071,1.311,seat+.447*(lane-.5));
        float heel=1.-smoothstep(.22,1.691,length(uv-vec2(.021,-1.221))+.237*rough);
        shelter=max(shelter,.198*arc+.247*toe+.086*heel);
        corner=max(corner,.845*toe);
        damp=max(damp,.516*heel);
        float salt=(1.-smoothstep(.042,.333,abs(seat-.224+.164*(lane-.5))))*smoothstep(.433,.742,rough);
        gravel=max(gravel,.795*salt);
      }
      // 筛泥台、压泥槽和晒泥埂共用同一段坡。棚下晒场偏青，往返窑口的灰泥被踩开，
      // 车轮在转弯处留下不连续的深痕。遮蔽范围止在该条窑街，背坡不出现平行仪仗道。
      vec4 gate=uShed[4];
      vec2 world=vW.xy-gate.xy;
      if(dot(world,world)<454.){
        vec2 side=vec2(dot(world,vec2(-gate.w,gate.z)),dot(world,gate.zw));
        float clay=noiseAt(vW.xy*.418),aggregate=noiseAt(vW.xy*1.73+clay*.653);
        float sweep=noiseAt(vW.xy*6.813+.65*clay+.311*aggregate);
        float pitting=(aggregate-.46)*.41+(sweep-.51)*.19+(clay-.5)*.53;
        // 推泥车跨在破匣钵两旁。曲线上沿法线保持轮距，过细砂时两条浅沟被脚步磨成一片。
        // 低处泥泞，起步与卸料前留下实痕，跨越人行路的中段则只留钝印。旧路埂随窑灰成赭色。
        float bend=.382*side.y;
        float tangent=.18+.261*cos(bend);
        float slope=(side.x+6.603-.18*side.y-.682*sin(bend))*inversesqrt(1.+tangent*tangent);
        float slip=slope+.132*pitting+.089*(clay-.5);
        float wheel=abs(slip)-.763;
        float axle=sign(slip);
        float fine=1.-smoothstep(8.,26.,dist);
        float fogged=clamp(.152+.846*uSpringFog.x,.0,1.);
        float fan=smoothstep(.63,2.139,side.y)*(1.-smoothstep(11.954,13.391,side.y));
        float route=fan*(1.-smoothstep(1.017,2.474,abs(slope)+.627*pitting));
        float sand=route*(.414+.746*clay);
        float stoop=smoothstep(2.84,4.738,abs(side.y-7.139+.826*pitting));
        float duty=clamp(.541+.363*stoop+.851*pitting+.086*axle,.0,1.);
        float sink=narrow(wheel,.122,.121)*duty*fan;
        float rub=narrow(wheel+.237*axle,.047,.131)*duty*fan;
        float verge=narrow(wheel-.228*axle,.037,.179)*duty*fan;
        float track=narrow(wheel,.263,.186)*duty*fan;
        float tram=clamp(.648*sink+.21*track+.287*verge,.0,.941);
        float clod=smoothstep(.287,.762,sweep*.529+.581*aggregate);
        float dustLip=route*(.461+.539*stoop)*clod;
        float trough=sink*fogged*(.331+.621*smoothstep(.158,.736,aggregate+.241*axle));
        vec2 bed=abs(side-vec2(-6.016,14.596));
        float sill=max(bed.x-3.262,bed.y-1.265)+.327*pitting;
        float wall=1.-smoothstep(-.117,.471,sill);
        float shade=1.-smoothstep(-.161,1.668,sill+.314*pitting);
        float sweepEdge=narrow(sill-.514+.31*pitting,.103,.387)*smoothstep(.53,.711,sweep);
        float grit=smoothstep(.487,.881,.471*clay+.315*aggregate+.336*sweep);
        lit=mix(lit,vec3(.579,.417,.257)*(.833+.368*aggregate),ember*(.162*route+.258*grit*sand));
        lit*=1.-.347*tram-.177*shade-.427*wall-.181*track;
        lit=mix(lit,lit*vec3(.603,.743,.962)+vec3(.019,.021,.024),trough);
        float reflection=(1.-facing)*(.37+.49*fine)*(.31+.68*clod);
        lit+=ember*vec3(.153,.174,.22)*trough*reflection;
        lit+=ember*vec3(.226,.141,.073)*rub*(.637+.639*clod);
        lit+=ember*vec3(.123,.106,.076)*(dustLip*.273+sweepEdge);
        lit*=1.-.198*shade*grit;
        // 低角的筛渣先随水滑向东南，再从晒场坡口分成两个浅扇。最湿的地方只映出少量灯色。
        float fallX=side.x+3.725,runout=side.y-12.896+.258*fallX+.228*clay+.198*pitting;
        float basin=smoothstep(-1.177,.973,fallX)*(1.-smoothstep(2.4,6.38,fallX+.971*pitting));
        float fork=smoothstep(-.283,4.229,fallX);
        float rill=narrow(min(abs(runout-.638*fork),abs(runout+.692*fork+.121*aggregate)),.19,.331);
        float plane=narrow(runout,.778,.537+1.132*fork);
        float water=basin*clamp(.336*plane+.78*rill,.0,1.)*(.426+.57*fogged)*(.864+.219*sweep);
        float fibre=smoothstep(.32,.629,aggregate+.114*sweep-.123*clay);
        float rimSand=narrow(abs(runout)-.513-.621*fork+.22*pitting,.027,.194)*basin*fibre;
        lit=mix(lit,vec3(.159,.142,.128)*(.721+.633*aggregate),water*.868);
        lit+=water*vec3(.129,.174,.169)*reflection+rimSand*vec3(.15,.083,.047);
        float scatter=noiseAt(vW.xy*14.791+aggregate+.821*clay);
        float flake=fine*smoothstep(.66,.861,scatter)*(.416+.581*smoothstep(.228,.719,aggregate));
        lit+=ember*vec3(.206,.152,.117)*flake*(sweepEdge+water+route*(1.-track));
        // 晒槽上方的檐灯有一束光穿过木架，下部墙根和脚下的湿泥遮去一部分反光。
        vec2 spill=side-vec2(-5.495,13.609);
        float fall=exp(-.186*dot(spill,spill));
        float shadePost=1.-.567*narrow(spill.x-.082-.155*spill.y,.093,.143)*smoothstep(-.12,.647,-spill.y);
        lit+=ember*vec3(.339,.17,.064)*fall*(1.-wall)*shadePost;
        float dragline=abs(side.y-12.89+.117*side.x-.28*clay+.31*aggregate);
        float lower=1.-smoothstep(.11,1.657,dragline+.229*sweep);
        float foot=lower*smoothstep(.18,.764,.391*aggregate+.861*grit)*exp(-.034*(side.x+4.163)*(side.x+4.163));
        lit=mix(lit,vec3(.225,.183,.163)*(.531+1.148*sweep),.497*foot);
        lit+=vec3(.143,.114,.087)*foot*smoothstep(.204,.727,sweep);
      }
      lit*=1.-ember*clamp(shelter+.312*corner,.0,.689);
      lit*=1.-.253*damp-.084*ash+.139*wear;
      lit*=1.-.343*washout;
      lit+=ember*(vec3(.031,.039,.041)*washout+vec3(.12,.083,.053)*gravel);
      lit+=ember*wear*vec3(.039,.027,.013)*(1.-corner);
      lit+=ember*(ash*vec3(.083,.039,.018)+chips*vec3(.123,.118,.087))*(1.-.58*damp);
      // 湿冷地、晒场粉土与灯下的土灰按工序分色。湿渍只留低边，不能把地面全烤成橘色。
      lit=mix(lit,vec3(.58,.449,.287)*(.687+.376*n.z),ember*min(.79,.76*dust)*(1.-.742*corner));
      lit=mix(lit,vec3(.213,.23,.242),min(.663,clinker)*ember);
      lit*=1.-.192*runner-.088*stoneEdge;
      lit=mix(lit,vec3(.37,.332,.291),.74*ember*terrace);
      lit+=ember*vec3(.297,.157,.063)*warmth*(1.-.692*corner);
      lit+=ember*vec3(.029,.014,.006)*apron*(1.-corner);
      // 踩实的边缘在灯侧留下小片流釉。冷灰脚窝与门口亮土断续交叠。
      float busy=clamp(.538*wear+.344*warmth+.211*stoneEdge,.0,1.);
      if(busy>.033&&dist<24.){
        float grain=noiseAt(vW.xy*6.18),seed=noiseAt(vW.xy*17.437+.381*grain);
        float spill=noiseAt(vW.xy*2.487+.122*grain);
        float close=1.-smoothstep(11.,24.,dist);
        float skim=smoothstep(.183,.811,spill+.143*grain);
        float shard=smoothstep(.614,.846,seed+.24*grain-.11)*skim*busy;
        float stain=busy*close*(1.-skim)*(.457+.578*grain);
        float dampness=.43+.573*uSpringFog.x;
        lit*=1.-.442*stain*dampness;
        lit+=ember*vec3(.091,.106,.129)*stain*(1.-facing)*dampness;
        lit+=ember*mix(vec3(.119,.106,.091),vec3(.367,.198,.076),warmth)*shard*close;
      }
      lit=mix(prior,lit,uValeInk.y);
    }
    #endif
    // 路灯的局部坐标和灯具一起移动。顶盖边缘的旧铜在靠手处留亮，背面留斑驳。
    if(abs(vLinen.z+259.)<.01&&(mat==6||mat==12||mat==2||mat==28||mat==30)){
      vec2 uv=vLinen.xy;
      float x=uv.x,y=uv.y;
      float span=length(fwidth(uv));
      float keep=1.-smoothstep(.237,.729,span);
      if(mat==6){
        float heart=smoothstep(.0,.713,1.-length(vec2(x*.771,(y-.369)*1.523)));
        float lead=smoothstep(.842,.972,abs(x));
        float foot=1.-smoothstep(.067,.12,y);
        float lintel=smoothstep(.878,.974,y);
        float bud=narrow(y-.78-.133*x*x,.039,.027)*keep;
        float coal=1.009+.017*sin(2.3*uTime+vW.x+.8*vW.y);
        float glassWork=.564+.369*heart+.144*noiseAt(uv*vec2(3.423,8.818)+vW.xy*.192);
        vec3 paneColor=base*coal*(glassWork+.146);
        paneColor+=vec3(.179,.134,.069)*pow(heart,4.);
        paneColor=mix(paneColor,vec3(.174,.103,.064),clamp(lead+.864*foot+.937*lintel+.562*bud,0.,1.)*keep);
        lit=mix(lit,paneColor,.915);
      }else if(mat==12){
        float ridge=narrow(abs(x)+y-.972,.069,.042);
        // 铜皮的折缝和雨水走向。积在压缝以下的旧斑冷下来，暴露的卷边仅在高点变亮。
        float old=noiseAt(vW.xy*14.093+vW.z*.823);
        float runoff=(1.-smoothstep(.09,.68,y))*(.78+.22*x);
        float lower=smoothstep(.576,.851,old+.207*runoff);
        float foldLight=min(1.,.871*ridge+.496*narrow(y-.071,.026,.019));
        lit*=.774+.366*old+.093*y-.171*runoff;
        vec3 patinaTint=lit*vec3(.642,1.069,1.094)+vec3(.043,.069,.070);
        lit=mix(lit,patinaTint,.411*lower);
        lit=mix(lit,lit*1.226+vec3(.069,.047,.033),foldLight*keep*(.682-.514*lower));
      }else if(mat==2){
        // 刻在木头里的单枚狭长叶片，向下行的一侧收尖。没有悬在签上的发光按钮。
        float t=clamp((x+.216)*.932,0.,1.);
        float curve=y-.503+.126*sin(3.671*t);
        float shape=abs(curve)-.302*sin(3.141*t);
        float tip=smoothstep(-.25,-.166,x)*(1.-smoothstep(.797,.831,x));
        float leaf=narrow(max(shape,.0),.073,.074)*tip;
        float mid=narrow(curve,.046,.036)*tip;
        float rim=1.-smoothstep(.0,.096,min(y,1.-y));
        lit*=.639+.427*y+.079*sin(25.*y+x*3.617)-.252*rim*keep;
        // 把表皮浅削一层，叶脉留旧木色。向灯的一条刻痕接光，阴面跟随木签本身的明暗。
        float grain=sin(29.84*y+2.71*x+.867*sin(4.49*x));
        float cuts=narrow(fract(3.413*t-.834*abs(curve))-.5,.051,.043);
        vec3 incised=mix(lit,vec3(.808,.734,.603)*(.864+.166*y+.044*grain),.763);
        float edge=narrow(shape+.011,.018,.023);
        float veins=.81*mid+.317*leaf*cuts+.351*tip*edge*(1.-step(.0,curve));
        lit=mix(lit,incised,leaf*(.86+.081*keep));
        lit=mix(lit,base*.617,keep*min(1.,veins));
      }else if(mat==28){
        // 暗脚不是涂黑一圈。石脚靠近潮面才发青，斜口经踩磨从上沿露出亮点。
        float beading=noiseAt(vec2(p.x+p.y,p.z)*13.347+.151*uv);
        float face=.613+.477*smoothstep(.078,.889,y);
        float patina=(1.-smoothstep(.21,.741,y+.169*beading))*smoothstep(.156,.664,beading);
        lit*=face*(.747+.337*beading+.127*sin(3.141*(.633+.421*x)));
        lit=mix(lit,vec3(.133,.157,.09),.544*patina);
        lit+=vec3(.066,.061,.051)*narrow(y-.862+.07*beading,.077,.036)*keep;
      }else{
        float solid=narrow(y-.187,.097,.031);
        lit*=.591+.536*sin(2.372*y)+.13*keep*cos(4.27*x+1.268*y);
        lit=mix(lit,lit*1.129+vec3(.073,.061,.049),.437*solid*keep);
      }
    }
    float alpha=1.;
    if(mat==29){
      float t=uTime*.216;
      vec2 uv=p.xy;
      float drift=noiseAt(uv*.497+vec2(1.088,.621)*t);
      float waves=noiseAt(uv*vec2(1.289,3.511)+t*vec2(.782,-1.217)+drift*.73);
      float r=noiseAt(uv*vec2(3.138,5.734)+t+waves*.943);
      float pen=1.-smoothstep(.069,.31,length(fwidth(p)));
      float arc=narrow(.633-r*.537-waves*.463,.019,.041)*pen;
      if(abs(vLinen.z+194.)<.01){
        float depth=max(0.,vC.r*16.);
        // 水深以地形切出的真实深度为准。短风波彼此交叉，只在反射变化较强的窄边留少量亮笔。
        vec2 uv1=vec2(.829*p.x-.559*p.y,.559*p.x+.829*p.y);
        vec2 uv2=vec2(.411*p.x+.912*p.y,.912*p.x-.411*p.y);
        float wind=clamp(uSpringFog.z,0.,1.);
        float thread=noiseAt(uv1*vec2(2.371,6.921)+vec2(1.169*drift,.831*waves)+vec2(.272,-2.138)*t);
        float rift=noiseAt(uv2*vec2(3.128,6.174)+vec2(.871*r,1.629*waves)+vec2(-1.263,1.372)*t);
        float shore=1.-smoothstep(.021,.391,depth);
        float deep=1.-exp(-depth*.639);
        float cold=vC.b;
        vec2 toFoot=p.xy-uPlayer.xy;
        float q=length(toFoot);
        float touch=(1.-smoothstep(.321,2.46,q))*(1.-smoothstep(1.2,4.92,abs(height)));
        float ripple=sin(q*16.25-t*11.61+drift*.72);
        float grainAtten=mix(.33,1.,pen);
        vec2 normalXY=vec2(r-.5,thread-.5)*.054+vec2(waves-.5,-rift+.5)*.042;
        normalXY=normalXY*grainAtten+(.5-drift)*vec2(-.036,.051);
        normalXY*=.575+.86*wind;
        normalXY+=toFoot/max(.061,q)*ripple*touch*.041;
        vec3 waterN=normalize(vec3(normalXY,1.));
        vec3 reflected=reflect(-view,waterN);
        float fr=.052+.916*pow(max(0.,1.-abs(dot(view,waterN))),2.573);
        float window0=gapLight(vW.xy+reflected.xy*min(39.,11./max(.18,reflected.z)));
        vec3 coast=mix(vec3(.263,.379,.334),vec3(.114,.307,.342),cold);
        vec3 trench=mix(vec3(.062,.191,.188),vec3(.032,.126,.207),cold);
        trench=mix(trench,vec3(.042,.07,.146),abyss*.75);
        coast=mix(coast,mix(vec3(.218,.408,.371),vec3(.379,.356,.263),fire),ember);
        trench=mix(trench,vec3(.067,.167,.218),ember);
        float sunReach=.38+.62*daylight;
        vec3 bodyColor=mix(coast,trench,deep)*mix(vec3(.49,.622,.812),vec3(1.),daylight+pool*(1.-daylight));
        vec3 echo=mix(vec3(.374,.512,.551),vec3(.141,.298,.367),pool);
        echo+=mix(vec3(.388,.421,.359),vec3(.071,.174,.211),pool)*max(window0,.166*shaft);
        echo=mix(echo,mix(vec3(.314,.409,.442),vec3(.674,.418,.231),fire),ember)*mix(sunReach,.862,pool);
        float lakeWeight=0.;
        float edge=.006;
        if(uMirror.w>.0&&abs(vW.z-uMirror.z)<.013){
          vec2 at=gl_FragCoord.xy*uMirror.xy;
          vec2 slope=normalXY*vec2(.255,.427)*smoothstep(.014,.415,depth);
          vec2 mirror=vec2(at.x,1.-at.y)+slope;
          vec3 em=texture(uEcho,mirror).rgb;
          vec3 fade=mix(vec3(.712,.871,.912),vec3(.81,.912,.937),pool);
          float interior=smoothstep(.0,.042,min(min(at.x,1.-at.x),min(at.y,1.-at.y)));
          lakeWeight=uMirror.w*interior;
          echo=mix(echo,em*fade,lakeWeight);
          vec3 top=texture(uEcho,mirror+vec2(.00084,.0087)).rgb;
          edge=clamp(length(top-em)*2.37,.0,1.);
        }
        float sheenAmount=mix(.211,.388,lakeWeight)+(1.-deep)*.063;
        lit=mix(bodyColor,echo,min(.962,sheenAmount+fr*.738));
        float blueLight=clamp(.68*lichen+.064,0.,1.);
        float crest=smoothstep(.638,.862,rift*.311+thread*.392+r*.297);
        float clear=smoothstep(.251,.72,waves*.58+drift*.42);
        arc=crest*clear*pen;
        float glint=pow(max(0.,dot(reflected,normalize(vec3(uSun.xy,.478)))),111.)*(.076+.924*shaft);
        vec3 sparkle=mix(vec3(.966,.911,.771),vec3(.565,.814,.914),pool);
        sparkle=mix(sparkle,mix(vec3(.777,.884,.759),vec3(1.,.748,.432),fire),ember);
        lit+=vec3(.111,.265,.279)*pool*(1.-.923*ember)*min(lamplight,1.37)*(.36+.68*clear)*(.476+.616*blueLight);
        lit+=sparkle*(.216*arc*(.327+.942*edge)+.192*glint+.169*edge*arc);
        lit+=sparkle*touch*(.042+.119*thread)*smoothstep(.924,.998,ripple);
        float border=narrow(depth-.052-.067*waves,.021,.048)*pen;
        lit+=vec3(.137,.142,.129)*border*clear;
        alpha=clamp(.242+.51*deep+.604*fr+.173*arc+.11*border,.166,.937)*mix(1.,.546,shore);
      }else if(abs(vLinen.z+198.)<.01){
        // 回流岩阶。这里的颜色通道分别沿宽度、沟槽和自由落体取值。
        // 让水从一整层摊开的薄膜渐渐破成几条飞沫，顺重力加速，不能只让亮斑在水平方向滑。
        float lane=2.*vC.r-1.,fall=vC.b;
        float pace=min(vC.g-.287,.0)*8.77+1.176*fall-uTime*.866;
        float air=smoothstep(.057,.923,fall);
        float rapid=smoothstep(.162,.354,vC.g);
        float wet=clamp(uSpringFog.x,0.,1.);
        float width=.819+.157*wet;
        float ripple=noiseAt(vec2(1.93*lane+.917*fall+.371*drift,pace*5.74+.309*waves));
        float thread=lane+.314*(ripple-.49)+.163*(waves-.5)+.064*fall*sin(2.43*uTime+6.39*lane+15.1*fall);
        float split=noiseAt(vec2(thread*4.38+uv.y*.173,7.614*pace+.446*ripple));
        float spray=noiseAt(vec2(9.717*thread+.437*r,11.43*pace+1.457*split));
        float veil=.379*spray+.621*split;
        float mist=smoothstep(.617,.928,fall);
        float film=(1.-smoothstep(width-.321-.113*air,width,abs(thread)))*(1.-smoothstep(.921,.997,fall));
        float shred=smoothstep(.322,.539,veil+.107*wet);
        float foam=smoothstep(.391,.781,veil+.076*ripple+.079*mist);
        float lace=.621*spray+.379*ripple;
        float highlight=narrow(veil-.616,.039,.053)*smoothstep(.316,.692,lace)*pen;
        float edge=1.-abs(dot(view,n));
        float fresnel=.176+edge*edge*.734;
        float bubbles=foam*(.184+.213*rapid+.213*air)+.333*highlight+.167*mist+.157*lace;
        vec3 glint=vec3(.722,.864,.834)*(.636+.213*daylight+.121*shaft);
        vec3 skin=mix(vec3(.119,.226,.228),glint,clamp(bubbles+.217*fresnel+.068*r,.0,.97));
        lit=skin+.039*light;
        alpha=film*(.231+.211*fresnel+.359*foam+.114*lace)*mix(1.,shred,air*.95);
      }else if(abs(vLinen.z+197.)<.01){
        vec2 q=2.*vC.rg-1.;
        float wave=length(q)+.091*(waves-.5)+.071*(r-.5);
        float puff=noiseAt(q*7.834+.718*r+uTime*vec2(.719,1.621));
        float froth=noiseAt(q*24.47+.83*puff+uTime*vec2(.692,-.916));
        float splash=.37*froth+.487*puff+.143*waves;
        float blast=smoothstep(.153,.41,wave)*smoothstep(.367,.664,splash);
        float ring=fract(2.78*wave+.119*(splash-.54)-.718*uTime);
        float wake=narrow(ring-.47,.046,.073)*blast*pen;
        float spray=length(q*vec2(1.716,1.126))+.191*(r-.513)+.279*(splash-.5);
        float milk=(1.-smoothstep(.115,.689,spray))*(.289+.711*smoothstep(.193,.663,splash));
        float wash=milk+.611*wake;
        lit=mix(vec3(.156,.343,.324),vec3(.846,.918,.882),clamp(.673*wash+.577*splash,0.,1.));
        alpha=(.069+.673*milk+.472*wake+.149*puff)*(1.-smoothstep(.541,.916,wave));
      }else if(ember>.001&&abs(vLinen.z+195.)<.01){
        // 真实坡上的旧渍。呼应石壳下端的位置，退水后仅留下暗土与一小撮盐花。
        float width=clamp(vC.r+.087*(r-.5),0.,1.);
        float nearBed=clamp(vC.g,0.,1.)*(1.-smoothstep(.237,.95,width));
        float calc=narrow(width-.461,.19,.081)*smoothstep(.433,.718,.526*vC.b+.474*waves)*pen;
        lit=mix(vec3(.069,.098,.084),vec3(.522,.449,.284),calc);
        alpha=nearBed*(.137+.148*waves+.134*calc);
      }else if(ember>.001&&abs(vLinen.z+196.)<.01){
        // 水越过挡边后由薄膜收成一股。沿程光点随重力方向往下，平静处透出槽底。
        float across=vC.r*2.-1.;
        float pace=8.761*vC.g-uTime*1.632;
        float bead=noiseAt(vec2(2.677*across+.379*r,pace*1.531+.144*waves));
        float drop=noiseAt(vec2(.754*across+uv.x*.323,pace*.662+.321*r));
        float foam=smoothstep(.512,.879,.529*bead+.319*drop+.217*waves);
        float fr=.112+.711*pow(max(0.,1.-abs(dot(view,n))),2.76);
        float edge=abs(across+.133*(r-.5)+.351*(drop-.5));
        float film=(1.-smoothstep(.523,.863+.117*bead,edge));
        vec3 pearl=mix(vec3(.721,.817,.786),vec3(.976,.739,.367),fire);
        if(vC.b<.01){
          // 水帘只在表面皱起时反射壁光，边缘可透视出水下的暗石。
          float glint=across+.174-.589*drop+.177*(r-.5);
          float spark=narrow(glint,.193,.255)*smoothstep(.307,.729,bead)*(.511+.489*r);
          float crest=.257+.166*fr+.317*foam+.241*spark;
          lit=mix(vec3(.106,.147,.147),pearl,crest)+(.039+.147*spark)*light;
          alpha=film*(.359+.187*fr+.261*foam+.181*spark);
        }else{
          lit=vC*(.324+light*.299)+pearl*.273;
          alpha=.399+.225*fr+.217*foam;
        }
      }else{
        float fr=.068+.832*pow(max(0.,1.-abs(view.z)),3.);
        vec3 sky=mix(vec3(.412,.549,.527),vec3(.311,.533,.641),pool)+shaft*.357;
        lit=vC*(.42+light*.196)+.054*sky+fr*sky*.332+beam*arc*(.088+fr*.188);
        alpha=clamp(.286+.422*fr+.141*arc,.173,.856);
      }
    }else if(mat==5){
      if(abs(vLinen.z+199.)<.01){
        alpha=.16*clamp(vLinen.x,0.,1.);
        // 雨冠林的落水反射周围天光，入夜保留一道冷光。琥珀庭的热汽仍随炉火。
        lit=vC*mix(vec3(1.),vec3(.416,.545,.717),grove*(1.-daylight));
      }else alpha=.21+.422*rim;
    }
    float amount=1.-exp(-.00042*pow(max(0.,dist-.821),1.919)*(.682+mist*.813));
    if(glass)amount*=mix(.221,1.,uOrigin.w);
    float ridgeDay=daylight*(1.-copper);
    float blueHour=smoothstep(.043,.71,view.z);
    vec2 drift=vec2(p.x-p.z*.371,p.y+p.z*.18+uTime*.117);
    float vapor=smoothstep(.391,.764,noiseAt(drift*.046)*.667+noiseAt(drift*.219)*.333);
    float fogbank=smoothstep(10.,45.,dist)*(1.-smoothstep(-.091,.437,-view.z));
    fog=mix(fog,vec3(.873,.902,.809),ridgeDay*fogbank*(.261+.306*vapor));
    fog=mix(fog,vec3(.681,.607,.54),ember*.327*vapor*fogbank);
    float coal=smoothstep(7.,47.,dist)*(1.-smoothstep(68.,117.,dist))*(.284+.716*vapor);
    fog=mix(fog,vec3(.277,.28,.357),ember*coal*.611);
    fog=mix(fog,vec3(.868,.642,.394),ember*fire*(.58+.237*vapor));
    amount*=1.-ember*(.317-.146*vapor);
    if(ember>.0){
      // 近处窑火照在迎坡和有人的檐下，长石廊和湿岩壁成为更冷的一重剪影。
      float cold=1.-smoothstep(.051,.721,lamplight);
      float vapourline=smoothstep(.27,.871,.696*vapor+.304*ripples);
      float aisle=smoothstep(12.,49.,dist)*(.723+.281*vapourline);
      float mistBand=aisle*(.264+.66*vapourline);
      float peak=1.-smoothstep(.0,.82,n.z);
      float roofShadow=smoothstep(.12,.81,peak)*.231+.213*(1.-shaft);
      float wall=mat==28?1.:mat==7?smoothstep(.134,.643,steep):.0;
      float vein=mat==28&&abs(vLinen.z+195.)<.01?1.:.0;
      // 压暗的是背光面，灯侧的层壳与低处的光要连起来。复用实际灯光距离，
      // 不另画一个随视线走的亮圈，不让排水槽和器具也泛黄。
      float iron=smoothstep(.021,.193,lamplight)*vein;
      float dark=wall*cold*(.752+roofShadow);
      lit*=mix(vec3(1.),vec3(.742,.843,.91),ember*dark*(1.-.247*vein));
      lit+=ember*(vein+.218*float(cap))*mix(vec3(.051,.048,.059),vec3(.167,.092,.042),iron)*
           (.391+.321*clamp(.38+.439*n.z+.343*n.x,.0,1.)+.256*iron);
      lit*=mix(vec3(1.),vec3(.902,.957,1.013),ember*cold*(1.-.57*wall));
      lit+=ember*vec3(.081,.048,.019)*fire*(1.-wall)*(.638+.362*n.z);
      float cool=ember*(1.-.67*fire)*(.438+.461*aisle);
      fog=mix(fog,vec3(.279,.369,.433),cool*(.439+.471*vapourline));
      // 低处凝水的白汽掠过木屋，窑火的上方有一道更干暖的清层。保持前景亮度，
      // 不把同一屏不同进深的墙都抹成灰色；只读现有光源和风，不加屏幕贴片。
      vec2 driftUV=vec2(.036*p.x-.044*p.y,p.z*.159+.019*p.y);
      float roll=noiseAt(driftUV+.239*ripples+uTime*vec2(.011,-.018));
      float fogEdge=smoothstep(.319,.791,.436*vapor+.618*roll+.047*ripples);
      float lift=mistBand*mix(.261,1.,fogEdge)*cold*(1.-.473*smoothstep(.094,.69,-view.z));
      float halo=ember*aisle*(1.-cold)*(.611+.389*roll);
      fog=mix(fog,vec3(.236,.313,.421),ember*cold*aisle*.351);
      fog=mix(fog,vec3(.654,.675,.686),lift*ember*.308);
      fog=mix(fog,vec3(.704,.467,.319),halo*.467);
      amount*=1.-ember*(.118+.199*wall-.114*lift);
      amount+=ember*(.151*lift+.039*halo);
    }
    fog+=.14*beam*(.39+daylight*.61)*shaft;
    amount=mix(amount,amount*(.843+.119*blueHour),ridgeDay*(1.-.45*mist));
    lit+=beam*(.021+.06*vapor)*smoothstep(8.,33.,dist)*ridgeDay*shaft;
    if(uCloudCleft>.001){
      // 中景的水汽脱开背坡。雾在水线和远岫间横移，投在岩壁的云影要比云本身慢。
      vec2 shelf=vec2(.912*p.x+.412*p.y,p.z-.089*p.x+.211*p.y);
      float haze=noiseAt(shelf*vec2(.055,.133)+.339*vapor+uTime*vec2(.014,.001));
      float banks=smoothstep(.258,.767,.694*haze+.41*vapor)*(.643+.457*mist);
      float low=smoothstep(6.,24.,dist)*(1.-smoothstep(44.,115.,dist));
      float back=smoothstep(42.,92.,dist);
      // 崖脚水汽积在谷底，伸向天窗的石肩与远处背阴壁要分出前后。
      // 近处雾带沿沟底散开，远处的高位湿壁从雾上露出。随时间缓慢移动。
      float heel=noiseAt(vec2(.036*p.x-.047*p.y,.073*p.z+.038*p.x)+.31*haze+uTime*.0014);
      float cool=smoothstep(.217,.627,.576*heel+.424*haze);
      float shelfFade=smoothstep(21.,68.,dist)*(1.-smoothstep(84.,151.,dist));
      float air=uCloudCleft*shelfFade*daylight;
      float veil=smoothstep(.316,.812,banks*.816+.393*cool)*(.646+.354*shaft);
      float contour=smoothstep(.061,.918,.374+.276*haze-.347*cool+.233*shaft);
      amount*=1.-uCloudCleft*(.298-.181*back)-air*(.116+.181*contour+.146*(1.-veil));
      amount+=.096*uCloudCleft*low*banks+.092*air*veil;
      lit*=1.+air*(.113*shaft-.081*cool);
      fog=mix(fog,vec3(.318,.478,.51),air*(1.-.74*veil)*.471);
      vec3 dampLight=mix(vec3(.316,.455,.471),vec3(.819,.861,.739),.112+.684*banks+.108*shaft);
      fog=mix(fog,dampLight,daylight*uCloudCleft*(.423*low+.122*back));
      lit*=1.-.132*uCloudCleft*low*daylight*smoothstep(.273,.742,haze);
      // 雾脚绕过亮口，向上显出较轻的一层。远口衰减与上方井口一致，抑制预取交换时跳亮。
      float lift=smoothstep(.097,.794,shaft)*smoothstep(.419,.721,.389*banks+.611*haze);
      float silver=lift*(1.-smoothstep(31.,72.,dist))*low*uCloudCleft*daylight;
      fog=mix(fog,vec3(.857,.892,.748),silver*.427);
      amount+=.112*silver;
    }
    vec3 outC=mix(lit,fog,min(.953,amount)*(1.-.229*aura));
    float largest=max(outC.x,max(outC.y,outC.z));
    if(largest>.823)outC*=(.823+.164*(1.-exp(-5.24*(largest-.823))))/largest;
    o=vec4(outC,alpha);
  }`;
  const {min,max,hypot}=Math,blank=[4e3,4e3,1,1],off=[0,0,0,0];
  // 窄水池只需一个小色面。用和主视角同一批模型绕水位翻转相机，保留树、舟、石檐和人物的实际位置。
  const pools=new WeakMap();
  function nearestWater(o,L,seam){
    const fp=o.fp;
    if(!fp||o.crystal||o.pickAt||o.mode||o.cutPass||o.scissor||o.portTarget||o.occ||!L?.sheets?.length&&!seam?.land?.sheets?.length)return;
    const [x,y,z]=fp.eye,fx=Math.cos(fp.yaw),fy=Math.sin(fp.yaw);
    const half=(fp.fov||1.15)*.5,angle=Math.atan(Math.tan(half)*o.w/o.h);
    let pick=null,high=.018;
    for(const bank of seam?[L,seam.land]:[L])for(const w of bank.sheets||[]){
      if(z<w.z+.041||z-w.z>49)continue;
      const dx=w.x-x,dy=w.y-y,R=max(w.rx,w.ry)*1.137;
      const ahead=fx*dx+fy*dy,across=fy*dx-fx*dy,dist=hypot(dx,dy);
      const reach=dist-R;
      if(reach>30||ahead< -R||Math.abs(across)*Math.cos(angle)>ahead*Math.sin(angle)+R)continue;
      const above=(z-w.z)*.4081272;
      if(fp.pitch-half> -Math.atan2(above,dist+R)+.08)continue;
      const strength=(1-P.DEPTH_LAND.ease(14,30,reach))*(bank===L?1:seam.light);
      const weight=strength*(1+max(0,ahead)/(dist+1))/(1+max(0,reach)*.13);
      if(weight>high||weight===high&&pick&&w.z>pick.z){pick={z:w.z,strength};high=weight;}
    }
    return pick;
  }
  function rippled(gl,o,W,H,main,render){
    const w=o.vale?.mirror;
    if(!w)return;
    const gen=P.g3.generation();
    let t=pools.get(gl);
    if(!t||t.gen!==gen){
      t={gen,ok:true,w:0,h:0,tex:gl.createTexture(),fb:gl.createFramebuffer(),depth:gl.createRenderbuffer()};
      pools.set(gl,t);
    }
    if(!t.ok)return;
    // 轻量档也让水映出真景，缩小缓冲。窗口拖动时以 32 像素为单位复用。
    const scale=min(o.msaa?.324:.23,(o.msaa?352:224)/max(W,H));
    const a=Math.ceil(W*scale/32)*32,b=Math.ceil(H*scale/32)*32;
    gl.bindFramebuffer(gl.FRAMEBUFFER,t.fb);
    try{
      if(a!==t.w||b!==t.h){
        t.w=a;t.h=b;
        gl.activeTexture(gl.TEXTURE13);
        gl.bindTexture(gl.TEXTURE_2D,t.tex);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,a,b,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t.tex,0);
        gl.bindRenderbuffer(gl.RENDERBUFFER,t.depth);
        gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,a,b);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,t.depth);
        gl.activeTexture(gl.TEXTURE0);
        if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){
          t.ok=false;return;
        }
      }
      gl.viewport(0,0,a,b);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      const eye=o.fp.eye;
      render({...o.fp,pitch:-o.fp.pitch,eye:[eye[0],eye[1],2*w.z-eye[2]]},w.z);
    }finally{
      gl.bindFramebuffer(gl.FRAMEBUFFER,main);
      gl.viewport(0,0,W,H);
    }
    return t.tex;
  }
  function reflect(gl,u,tex,w,W,H){
    gl.activeTexture(gl.TEXTURE13);
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.uniform1i(u.uEcho,13);
    gl.uniform4f(u.uMirror,1/W,1/H,w.z,w.strength);
    gl.activeTexture(gl.TEXTURE0);
  }
  // 以脚下到共用门槛的距离混合环境。相机跟随到身后、停步或倒退时，光源仍留在同一处石壁上。
  // 门口两侧各取一半湿度和雾，不用时间追帧。天窗缩小投影，路灯减弱强度，均不把位置插向另一盏灯。
  const climate=v=>[v.wet??.45,v.mist??.671,v.wind??.6,v.glow??.8];
  const reach=L=>L?.index===3?14:19;
  // 展开的层和门缝预览共用同一组实测屋基。未进入第六层时保留哨兵，避免在原点误投影。
  const shelterFootprints=new WeakMap(),uninhabited=new Float32Array(124).fill(1e4);
  function shelters(state){
    if(!state||state.yards?.length!==7||state.homes?.length!==3)return uninhabited;
    let sites=shelterFootprints.get(state);
    if(!sites){
      sites=new Float32Array(124);sites.fill(1e4,80);let j=0;
      for(const {p,a,bulb,gate,half,job,down} of [...state.yards,...state.homes]){
        const q=bulb||gate;
        sites[j+40]=q?.[0]??1e4;sites[j+41]=q?.[1]??1e4;
        sites[j+42]=gate?(gate[1]-p[1])*Math.cos(a)-(gate[0]-p[0])*Math.sin(a):down||1;
        sites[j+43]=gate?half||0:job==='vat'?2:job==='pack'?1:0;
        sites[j++]=p[0];sites[j++]=p[1];sites[j++]=Math.cos(a);sites[j++]=Math.sin(a);
      }
      for(const {slot,x,y,rx,ry} of state.bays||[])sites.set([x,y,rx,ry],80+4*slot);
      for(const [j,p] of (state.piers||[]).entries())sites.set(p,108+4*j);
      shelterFootprints.set(state,sites);
    }
    return sites;
  }
  function apply(o,L,q,eco={},seam){
    const empty=[q.u,q.v,q.z],D=P.DEPTH_LAND;
    const fog=climate(eco),wells=[],wicks=[];
    let radius=reach(L);
    function append(bank,gain){
      if(!bank||!(gain>0))return;
      if(bank.index===4||bank.index===6)wells.push([bank.start.u,bank.start.v,.14/gain,.14/gain]);
      for(const [x,y,r,b] of bank.eyes||[])wells.push([x,y,1/(r*gain),1/(b*gain)]);
      // 窄缝贴着原林窗延伸。将透光范围放在实洞内，预览和完整地层用同一个位置。
      const slit=D.defs[bank.index]?.cleft;
      if(slit)wells.push([slit[0],slit[1],1/(slit[2]*.657*gain),1/(slit[3]*.793*gain)]);
      for(const wick of bank.marks||[])wicks.push(gain===1?wick:[wick[0],wick[1],wick[2],wick[3]*gain]);
    }
    append(L,1);
    if(seam){
      append(seam.land,seam.light);
      const next=climate(seam.env||{});
      for(let k=0;k<4;k++)fog[k]+=seam.air*((fog[k]+next[k])*.5-fog[k]);
      radius=D.mix(radius,reach(seam.land),seam.air*.5);
    }
    if(!L&&q.z>-61&&P.DEPTH_LINKS?.routeLights){
      // 转过第二道石脊，逐渐接管入口照明。篮子下行后不再从上方照穿井室。
      const k=P.DEPTH_LINKS.neckPoint(q.u,q.v).run;
      const light=D.ease(5.451,6.986,k)*D.ease(-61,-44,q.z);
      for(const [x,y,z,p] of P.DEPTH_LINKS.routeLights)wicks.push([x,y,z,p*light]);
    }
    const point=o.fp?.eye||empty;
    const plan=x=>(point[0]-x[0])**2+(point[1]-x[1])**2;
    const distance=x=>plan(x)+((point[2]-x[2])/D.K)**2;
    const stable=(a,b)=>a[0]-b[0]||a[1]-b[1]||a[2]-b[2]||a[3]-b[3];
    wells.sort((a,b)=>plan(a)-plan(b)||stable(a,b));
    wicks.sort((a,b)=>distance(a)-distance(b)||stable(a,b));
    const lights=(n,b,list)=>Array.from({length:n},(_,i)=>list[i]||b).flat();
    const day=o.day??.91,when=P.season?.()||'summer';
    const season=[+(when==='spring'),+(when==='autumn'),+(when==='winter')];
    const cloudCleft=L?.index===5?1-(seam?.air||0)*.5:seam?.land?.index===5?seam.air*.5:0;
    o.vale={mirror:nearestWater(o,L,seam),player:[...empty,radius],fog,season,cloudCleft,
      sheds:shelters(L?.hearthData||seam?.land?.hearthData),wells:lights(6,blank,wells),wicks:lights(5,off,wicks)};
    const sky=[.677,.819,.824];
    o.skyBot=sky.map((t,i)=>t*(day*.814+.186+i*.047));
    o.lake=[0,0,0,-1e4];o.pond=null;o.vox=false;o.rain=0;o.flakes=false;o.horizon=null;
    o.arch=null;o.beyond=null;o.coast=0;o.shadow=false;o.cave=true;o.cut=null;o.clip=null;
    o.center=empty;o.radius=155;o.trackView=null;o.snow=false;o.immersed=false;
    // 水晶球还会按视线裁切地层。上部林冠保留单遍绘制，稠密的小枝不额外采样。
    if(o.crystal||q.z>-367)o.preDepth=false;
    return o;
  }
  function bind(gl,u,a){
    P.DEPTH_LEAVES.bind(gl,u);
    gl.uniform3fv(u.uGroveSeason,a.season||[0,0,0]);
    gl.uniform1f(u.uCloudCleft,a.cloudCleft||0);
    gl.uniform1i(u.uEcho,11);
    gl.uniform4f(u.uMirror,0,0,0,0);
    if(u.uValeInk)gl.uniform2f(u.uValeInk,a.veins??1,a.burn??1);
    gl.uniform4fv(u.uSpringFog,a.fog);gl.uniform4fv(u.uPlayer,a.player);
    gl.uniform4fv(u['uShed[0]'],a.sheds||uninhabited);
    gl.uniform4fv(u['uWell[0]'],a.wells);gl.uniform4fv(u['uWick[0]'],a.wicks);
  }
  P.DEPTH_LIGHT={shader,apply,bind,rippled,reflect};
})();
