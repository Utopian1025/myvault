// 光井、湿空气和层理。深层的光来自沿途的天窗和当地荧光，潮气从模拟状态读取。
// 沿高度连续调色，越过石门不换滤镜。输入网格、眼位、阴影和球面投影与家园共用。
(function depthLight(){
  'use strict';
  const P=window.PP;
  const shader=(clip,sprig)=>`#version 300 es
  precision highp float;
  precision highp int;
  #define SPRIG
  in vec3 vW,vN,vC,vLinen,vS;in float vM,vD,vLeaf;
  uniform vec4 uLeafEye,uTownVeil;uniform vec3 uWildVeil;
  uniform vec4 uFP,uPortPlane,uClip,uClipS;
  uniform float uClipLo,uCut,uCoast,uPick;
  uniform vec4 uSpringFog,uPlayer,uBathy,uCrystal,uBallHero,uOrigin;
  uniform vec4 uWell[6],uWick[5];
  uniform float uDay,uTime,uGP,uShadow;
  uniform vec3 uVd,uSun;
  uniform highp sampler2DShadow uSh;
  uniform highp sampler2D uGrain,uSprig,uEcho;
  uniform vec4 uMirror;
  out vec4 o;
  ${sprig}
  float noiseAt(vec2 p){
    vec2 f=fract(p);
    return textureLod(uGrain,(p-f+f*f*(3.-2.*f)+.5)/1024.,0.).r;
  }
  float narrow(float t,float r,float blur){
    return 1.-smoothstep(r*.317,r+blur,abs(t));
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
  void main(){
    ${clip}
    int mat=int(mod(vM+.5,32.));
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
    if(dot(n,view)<0.)n=-n;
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
    float lamplight=0.;
    for(int i=0;i<5;i++){
      vec4 a=uWick[i];vec3 d=(vW-a.xyz)*vec3(1.,1.,.4081272);
      lamplight+=a.w/(1.+dot(d,d)*1.271);
    }
    float handLight=1.-smoothstep(.32,8.61,dist);
    if(glass)handLight=1.-smoothstep(.16,5.1,fade);
    float depthLight=pool*(.29+.711*lichen);
    vec3 fog=mix(vec3(.584,.682,.742),vec3(.577,.609,.661),copper);
    fog=mix(fog,vec3(.163,.277,.353),pool);
    fog=mix(fog,vec3(.533,.68,.694),fen);
    fog=mix(fog,vec3(.739,.432,.281),ember);
    fog=mix(fog,vec3(.218,.272,.411),abyss);
    fog*=mix(vec3(.287,.386,.525),vec3(1.),daylight+pool*(1.-daylight));
    vec3 base=vC;
    float tide=0.,grain=0.,aura=0.,sheen=0.;
    if(mat==4){
      // 叶团、倒伏草、雨痕各有方向。刷细节只出现在眼前，不让远坡爬满砂砾噪点。
      vec2 q=p.xy+vec2(.09,.21)*p.z;
      float bed=noiseAt(q*.292)*.68+.32*noiseAt(q*.913);
      float shadow=1.-smoothstep(.31,.58,bed);
      float sx=noiseAt(q*3.91+bed*1.1);
      vec2 blade=vec2(.933*q.x-.36*q.y,.36*q.x+.933*q.y);
      float sprig=noiseAt((blade+bed*.197)*vec2(34.,9.33)+sx*.713);
      float seed=noiseAt(q*24.17+bed);
      float tuft=smoothstep(.47,.887,sx*.467+sprig*.533);
      float bright=noiseAt(q*1.243+bed*.612);
      float cover=smoothstep(-.015,.036,base.g-base.r);
      float reach=1.-smoothstep(.016,.109,length(fwidth(q)));
      vec3 cool=mix(vec3(.879,.953,1.075),vec3(1.13,1.057,.886),bright);
      base*=mix(vec3(.91,.98,1.),cool,.34+.66*cover);
      base*=.801+.384*bed-.097*shadow+.19*(sx-.5);
      base*=1.+reach*(.229*(sprig-.5)+.118*(seed-.5)+cover*.106*tuft);
      base+=vec3(.081,.061,.035)*reach*smoothstep(.786,.844,seed)*smoothstep(.27,.63,bright);
      sheen=reach*(1.-cover)*smoothstep(.67,.83,bed*.7+sx*.3)*.147;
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
      float vein=narrow(fract(broad)-.5,.073,.02)*smoothstep(.388,.722,grain1);
      float fault=abs(fract(dot(p.xy,vec2(.367,.145))+p.z*.09+.13*grain1+.6*field)-.5);
      float seam=narrow(fault,.018,.027)*nearFade*smoothstep(.367,.762,grain1);
      if(mat==28||mat==16||mat==3){
        float erosion=.447*field+.37*grain1+.19*grain2;
        float mica=smoothstep(.56,.772,erosion);
        float layer=.53+.36*sin(6.283*broad)+.111*sin(6.283*broad*2.413);
        grain=wear*.58+.183*(layer-.47)-.267*vein-.321*seam;
        base=mix(base,base*vec3(1.27,1.196,1.124),mica*.714);
        base+=vec3(.078,.059,.042)*narrow(fract(3.*broad+.06*grain2)-.5,.043,.03)*mica;
        base=mix(base,base*vec3(.834,.923,1.114),1.-smoothstep(.283,.774,field));
        tide=(1.-smoothstep(.226,.587,erosion))*(.217+.672*uSpringFog.x);
        sheen=tide*.156;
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
        }
      }else if(mat==31){
        grain=wear+.136*grain2-.331*smoothstep(.71,.943,fleck);
        base*=vec3(.991,1.026,.924);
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
        if(abs(vLinen.z+216.)<.01){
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
          slate*=.894+.139*cos(6.283*broad)-.217*vein-.25*seam;
          base=mix(base,slate,outcrop);
          grain*=1.-.747*outcrop;
        }
      }
      base*=1.+grain-.226*tide;
    }else if(mat==30||mat==2||mat==17){
      if(abs(vLinen.z+217.)<.01){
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
        base*=.719+.425*fiber+.076*strand-.176*deep+.183*fine*(thin-.3);
        vec2 capUV=p.xy+vec2(.846,-.575)*p.z;
        float clover=noiseAt(capUV*3.237+groove*.486);
        float tip=noiseAt(capUV*16.091+clover*.768);
        float ridge=smoothstep(-.156,.846,vN.z);
        float plush=.447*clover+.249*thin+.174*tip+.099*wild+.121*ridge;
        float velvet=damp*smoothstep(.364,.612,plush+.136*(clover-.583));
        vec3 fur=mix(vec3(.129,.182,.137),vec3(.464,.493,.217),smoothstep(.271,.784,plush));
        base=mix(base,fur*(.634+.258*ridge+.224*clover+.315*fine*(tip-.497)),velvet);
        base+=vec3(.107,.099,.064)*smoothstep(.718,.857,.447*clover+.553*tip)*(.429+.57*ridge);
        sheen+=damp*(1.-velvet)*.136;
      }else{
        vec2 uv=mat==30?vec2(.91*p.x+.617*p.y,.366*p.z):p.xy+.312*p.z;
        float age=noiseAt(uv*2.26),grainV=noiseAt(uv*vec2(11.2,2.88)+age*2.284);
        float fold=noiseAt(uv*vec2(36.12,4.48)+vec2(2.454*grainV,age));
        base*=.648+.363*age+.207*grainV+.11*fold;
        base*=1.-.381*narrow(grainV-.338,.031,.026)*(1.-smoothstep(.013,.116,length(fwidth(uv))));
      }
    }else if(mat==8||mat==20){
      if(vLinen.z< -255.5&&vLinen.z> -259.5){
        vec4 leaf=cutSprig(dist);
        vec3 pigment=leaf.rgb/max(leaf.a,.04);
        float edge=pigment.r;
        base*=mix(vec3(.564,.592,.609),vec3(1.185,1.144,1.149),edge);
        base=mix(base,vec3(.839,.679,.394)*(.658+.489*edge),.623*pigment.b);
        float pollen=smoothstep(.347,.609,pigment.g);
        vec3 petal=mix(vec3(.949,.957,.915),vec3(.942,.693,.264),smoothstep(.343,.877,pigment.b));
        base=mix(base,petal*(.766+.289*edge),pollen);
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
      float side=uv.x/max(.036,uv.y);
      float wet=noiseAt(vW.xy*1.537+.133*vW.z),pore=noiseAt(vW.xy*13.492+wet);
      float detail=1.-smoothstep(.011,.067,length(fwidth(uv)));
      float rib=1.-smoothstep(.019,.05+.041*(1.-uv.y),side);
      float arch=(uv.y-.118*uv.x-.079*side*uv.y*(1.-side))*11.482+.133*wet;
      float fork=1.-smoothstep(.015,.064,abs(fract(arch)-.5));
      float tiny=1.-smoothstep(.016,.076,abs(fract(arch*3.11+side*2.46+.69*wet)-.5));
      float relief=mix(.54,1.033,smoothstep(0.,.22,side))-.147*pow(side,4.);
      float ruby=smoothstep(.957,1.,uv.y)*(.308+.692*wet);
      float rot=smoothstep(.726,.922,.337*wet+.663*pore)*smoothstep(.5,1.,uv.y);
      base*=.916+.167*uv.y+.161*(wet-.521)+detail*(.147*(pore-.4)-.114*tiny);
      base*=relief;
      base=mix(base,vec3(.447,.308,.163),min(1.,ruby+rot*detail));
      base+=vec3(.104,.102,.025)*(rib+.804*fork*(1.-side)*detail);
      base*=1.-.247*fork*detail-.178*rib;
      float thin=(1.-rib)*(.868-.239*fork*detail)*(.261+.726*shaft)*daylight;
      base+=vec3(.187,.222,.072)*thin*(.583+.417*max(0.,-n.z));
      sheen=.11*(1.-side)*smoothstep(.41,.9,wet);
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
        float clump=noiseAt(vec2(p.x+p.y*.557,p.z*.778-.341*p.y)*1.127+.477*sprout);
        vec2 capUV=p.xy+vec2(.517,.993)*p.z;
        float tufts=noiseAt(capUV*8.731+clump*.74);
        float spore=noiseAt(capUV*27.492+tufts*.72);
        float close=1.-smoothstep(.019,.105,length(fwidth(capUV)));
        float growth=.615*clump+.226*tufts+.159*sprout;
        float top=smoothstep(-.178,.77,vN.z);
        float verdant=mat==31?.156:mat==28?-.34:.434*max(.0,base.g-base.r);
        float moss=smoothstep(.464,.764,growth+.173*top+verdant);
        if(mat==28)moss*=smoothstep(.089,.51,vN.z)*.893;
        if(mat==30)moss*=smoothstep(.038,.344,top+.081*clump);
        vec3 velvet=mix(vec3(.141,.212,.171),vec3(.419,.494,.263),
                         smoothstep(.413,.886,growth+.126*top));
        velvet*=.769+.16*top+.216*tufts+close*.291*(spore-.451);
        velvet+=vec3(.101,.091,.041)*close*smoothstep(.712,.866,.419*tufts+.581*spore);
        velvet*=mix(vec3(.847,.959,.983),vec3(1.102,1.063,.956),spot);
        float fleck=smoothstep(.721,.866,.819*tufts+.181*clump);
        float crust=fleck*(1.-moss)*smoothstep(.266,.642,growth);
        base=mix(base,velvet,moss*grove);
        base+=vec3(.174,.189,.13)*grove*crust*mix(.45,1.,close);
        sheen+=.067*grove*smoothstep(.582,.747,growth)*(1.-moss);
      }
    }
    vec3 sun=normalize(vec3(uSun.xy*.68,.796));
    float key=clamp(.358+.721*dot(n,sun),0.,1.);
    float baked=1.;
    if(uShadow>.5&&all(lessThan(abs(vS-.5),vec3(.499)))){
      baked=.58+.42*texture(uSh,vS-vec3(0.,0.,.00063));
    }
    vec3 ambient=mix(vec3(.389,.462,.553),vec3(.396,.439,.523),pool);
    ambient*=mix(.612,1.,daylight+pool*(1.-daylight));
    ambient*=.92+.204*n.z;
    vec3 direct=mix(vec3(.931,.904,.831),vec3(.412,.584,.652),pool);
    vec3 beam=mix(vec3(.973,.943,.856),vec3(.412,.631,.712),pool);
    beam=mix(beam,vec3(.942,.954,.763),fen);
    direct=mix(direct,vec3(.973,.617,.374),ember);
    ambient+=vec3(.161,.069,.051)*ember+vec3(.04,.032,.066)*abyss;
    vec3 light=ambient+direct*(.238+.166*daylight+depthLight*.261)*key;
    light+=beam*shaft*(.17+.83*daylight)*(.112+.417*key)*baked;
    light+=mix(vec3(.391,.294,.156),vec3(.132,.469,.526),pool)*min(1.,lamplight);
    light+=vec3(.114,.119,.107)*handLight*(.78+.43*key);
    float gloss=pow(max(0.,dot(reflect(-view,n),sun)),18.);
    float rim=pow(1.-facing,3.4);
    if(mat==4||mat==8||mat==20||mat==28||mat==30){
      float canopy=1.-smoothstep(319.,376.,-vW.z);
      float pattern=noiseAt(p.xy*.119+p.z*.045+uTime*.007);
      float mottled=smoothstep(.394,.696,pattern*.487+ripples*.368+crown*.145);
      float poolOfLight=clamp(.263*roof+.926*mottled,0.,1.);
      float sunlit=canopy*daylight;
      light*=mix(vec3(1.),mix(vec3(.646,.759,.825),vec3(1.132,1.076,.978),poolOfLight),sunlit);
      if(mat==28){
        float crown=smoothstep(7.,31.,height);
        float broken=noiseAt(p.xy*.299+vec2(.173,-.408)*p.z);
        light+=vec3(.165,.14,.128)*sunlit*smoothstep(.124,.687,n.z)*poolOfLight;
        light+=(.492*key+.062)*crown*sunlit*(.364+.636*poolOfLight)*vec3(1.,.941,.774);
        light*=1.+.214*(broken-.513)*smoothstep(.1,.86,steep);
      }
      if(mat==4)light=mix(light,light*vec3(.857,.921,.982),.878*sunlit);
    }
    if(grove>0.&&(mat==28||mat==30||mat==31||mat==8||mat==4||mat==7)){
      // 让灰紫石背和暖绿光斑只沿枝叶开口交替，阴影中仍看得见湿面的体积。
      light*=mix(vec3(1.),vec3(.81,.878,.904),grove*daylight);
      light+=vec3(.629,.551,.327)*fernLight*(.389+.611*key);
    }
    vec3 lit=base*light+beam*(.071+.11*shaft)*rim+sheen*beam*(gloss+rim*.323);
    if(mat==6)lit=base*1.114+.054*beam;
    else if(mat==8||mat==20)lit+=base*aura*(.83+.35*rim);
    else if(mat==0&&abs(vLinen.z+197.)<.01){
      aura=.796;
      lit+=base*(.316+.144*lichen+.28*rim+.134*abs(n.z));
    }
    float body=dot((vW-uPlayer.xyz)*vec3(1.,1.,.32),(vW-uPlayer.xyz)*vec3(1.,1.,.32));
    if(mat==4||mat==7||mat==28)lit*=.719+.281*smoothstep(.05,1.49,body);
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
        coast=mix(coast,vec3(.356,.246,.163),ember*.817);
        trench=mix(trench,vec3(.146,.113,.13),ember*.823);
        float sunReach=.38+.62*daylight;
        vec3 bodyColor=mix(coast,trench,deep)*mix(vec3(.49,.622,.812),vec3(1.),daylight+pool*(1.-daylight));
        vec3 echo=mix(vec3(.374,.512,.551),vec3(.141,.298,.367),pool);
        echo+=mix(vec3(.388,.421,.359),vec3(.071,.174,.211),pool)*max(window0,.166*shaft);
        echo=mix(echo,vec3(.597,.351,.219),ember*.858)*mix(sunReach,.862,pool);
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
        sparkle=mix(sparkle,vec3(1.,.654,.301),ember);
        lit+=vec3(.111,.265,.279)*pool*(1.-.923*ember)*min(lamplight,1.37)*(.36+.68*clear)*(.476+.616*blueLight);
        lit+=sparkle*(.216*arc*(.327+.942*edge)+.192*glint+.169*edge*arc);
        lit+=sparkle*touch*(.042+.119*thread)*smoothstep(.924,.998,ripple);
        float border=narrow(depth-.052-.067*waves,.021,.048)*pen;
        lit+=vec3(.137,.142,.129)*border*clear;
        alpha=clamp(.242+.51*deep+.604*fr+.173*arc+.11*border,.166,.937)*mix(1.,.546,shore);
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
    fog+=.14*beam*(.39+daylight*.61)*shaft;
    amount=mix(amount,amount*(.843+.119*blueHour),ridgeDay*(1.-.45*mist));
    lit+=beam*(.021+.06*vapor)*smoothstep(8.,33.,dist)*ridgeDay*shaft;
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
    const day=o.day??.91;
    o.vale={mirror:nearestWater(o,L,seam),player:[...empty,radius],fog,
      wells:lights(6,blank,wells),wicks:lights(5,off,wicks)};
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
    gl.uniform1i(u.uEcho,11);
    gl.uniform4f(u.uMirror,0,0,0,0);
    gl.uniform4fv(u.uSpringFog,a.fog);gl.uniform4fv(u.uPlayer,a.player);
    gl.uniform4fv(u['uWell[0]'],a.wells);gl.uniform4fv(u['uWick[0]'],a.wicks);
  }
  P.DEPTH_LIGHT={shader,apply,bind,rippled,reflect};
})();
