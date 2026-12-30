// 本地岩壁、旅途中的群岛及水面倒影共用岩层。坐标用岛内格和真海面高度，
// 不用镜头位置。甲板、飞行器和手持物的岩石跳过潮痕。
(function(){
  'use strict';
  // 地理本色、夹层厚薄和存水不同。远岛、靠近后的实景和它们的倒影都取这里的值。
  const cover={home:.53,academy:.58,forest:.91,garden:.89,brook:.98,jungle:1,coffee:.84,
    mountain:.396,farm:.474,pasture:.566,orchard:.711,metro:.46,lake:.863,sea:.47,beach:.26,
    savanna:.095,desert:.011,snow:.085,antarctic:0};
  window.PP.rockWeather=id=>{
    id=id||'home';
    const shrub=cover[id]??.39,weather=window.PP.BIOME?.exposure?.(id);
    const growth=weather?Math.min(1.29,.43+.83*weather.cover+.32*weather.wet):1.;
    const vein=id==='desert'||id==='savanna'?1.067:id==='mountain'||id==='antarctic'?.483:.753;
    return [Math.min(1.07,shrub*growth),weather?.wet??.363,vein];
  };
  window.PP.AIR_COLUMN=`
  float islandMist(float d,float extinction){
    // 前十四格的镜头保有近景反差，远处再让多重散射逐渐收住饱和度。
    return 1.-exp(-max(0.,d-14.)*(.00296+extinction)-.00246*max(0.,d-239.));
  }`;
  window.PP.COAST_STONE=`
    uniform vec3 uStratum;
    // 随高度连续插值的三维碎面。俯视、平视、仰视不共用一张会被拉长的投影。
    float seam3(vec3 p){
      float z=floor(p.z),f=fract(p.z);
      vec2 at=p.xy+z*vec2(37.,89.);
      return mix(ns(at),ns(at+vec2(37.,89.)),f*f*(3.-2.*f));
    }
    // 叠在大断面上的两组节理。先顺岩床取斜向的硬夹层，再垂直错开。
    // 裂纹有起止、磨损和亮暗两侧。屏幕容不下时只留阶面，防止移动时细线闪动。
    vec3 strataWash(vec3 c,vec3 g,float up,float bank,float ice){
      vec3 p=vec3(g.xy-24.,g.z*.408127);
      // 岛内坐标与海平面的落差稳定，不随视点或远近景切换而改变。
      float turn=bank*.134+1.31;
      vec2 w=vec2(cos(turn),sin(turn));
      float x=dot(p.xy,w),y=dot(p.xy,w.yx*vec2(-1.,1.)),z=p.z;
      float width=length(fwidth(p));
      float fine=1.-smoothstep(.041,.163,width);
      float near=1.-smoothstep(.007,.053,width);
      float wide=1.-smoothstep(.138,.452,width);

      vec3 face=vec3(x+.17*z,y-.16*x,z+.113*y);
      float wash=seam3(face*.286),clay=seam3(face.yzx*.385+vec3(17.,36.1,1.7));
      vec2 fault=p.xy*vec2(.104,.13)+vec2(.018,-.012)*z;
      float slump=ns(fault+vec2(.24,7.52));
      float d=seam3(face*.86+.77*clay);
      float scree=seam3(face*2.684+vec3(.58*wash,.572*d,.221*clay));
      float grain=seam3(face.zxy*6.412+vec3(1.185*d,wash,.44*scree));
      float grit=seam3(face.yzx*18.316+vec3(scree,grain,wash));
      float chip=(scree-.5)*.121+fine*(grain-.5)*.059+near*(grit-.5)*.023;
      float grit2=(grit-.5)*.116+(grain-.5)*.19;
      // 两层冷暖的水洗色包住断口。大面最亮，顺缝有一线阴影。
      float stains=.452*wash+.231*clay+.189*d+.128*scree;
      float mixVal=smoothstep(.331,.628,stains+chip*.29);
      float facetA=.324*clay+.273*wash+.244*scree+grain*.159;
      float strike=smoothstep(.437,.59,facetA+chip*.422);
      float line=z*.503+x*.101-.037*y+.189*slump+.207*wash+.113*d+chip*.331;
      float lineWidth=clamp(fwidth(line)*.68,.001,.123);
      float bed=fract(line);
      float crease=1.-smoothstep(.019,.039+lineWidth,abs(bed-.394));
      float chamfer=smoothstep(.417-lineWidth,.466,bed)*(1.-smoothstep(.481,.556+lineWidth,bed));
      float stratum=(smoothstep(.307,.42,bed)-smoothstep(.485,.847,bed))*smoothstep(.319,.637,stains);
      float outline=1.-smoothstep(.032,.077+lineWidth,abs(bed-.423));
      // 纵向节理随深度产生很小的滑移。参差的破口在下一段闭合，避免满墙网格。
      vec2 axis=vec2(.24*x+.296*y-.077*z,-.426*x+.125*y-.045*z);
      vec2 j=axis+vec2(.471*slump+.129*clay,.276*wash+.158*d);
      float unit=ns(j*.933+.17)+.412*ns(j*2.431+.784);
      float wedge=unit+chip*1.131+.021*z*.31;
      float ab=wedge-.691;
      float weight=smoothstep(.31,.592,.57*clay+.23*wash+.2*scree);
      float open=smoothstep(.26,.56,slump+.384*d-.179*wash);
      float joint=1.-smoothstep(.007,.042+width*.062,abs(ab));
      float bevel=smoothstep(.015,.044,ab)-smoothstep(.057,.131+width*.065,ab);
      float ridge=1.-smoothstep(.063,.316,abs(ab));
      float notch=smoothstep(.482,.539,unit+chip-.136*clay);
      float horizon=1.-smoothstep(.103,.299,width);
      float fissure=wide*open*(.379*joint-.149*bevel+.168*ridge);
      float relief=wide*weight*(.267*crease-.127*chamfer+.117*outline-.129*stratum);
      float bounce=clamp(up*.74+.5,0.,1.);
      vec3 bedrock=mix(vec3(.768,.876,1.038),vec3(1.17,1.068,.919),mixVal);
      float panel=.884+.111*strike+.197*mixVal+.128*notch-.059*ridge;
      float glow=.049*wide+.109*bounce;
      float tone=panel*(1.-.924*fissure-relief*uStratum.z)+glow-.081;
      tone*=1.-.147*uStratum.y*open*ridge;
      float chipped=smoothstep(.488,.572,grain*.54+scree*.33+grit*.13);
      tone+=fine*(grit2+.118*chipped-.063);
      c*=mix(vec3(1.),bedrock,.784)*max(.363,tone);
      // 台阶积土，向下的深槽有水的锈色。阴面藓群始终比迎光的碎叶沉一些。
      float living=(1.-smoothstep(.062,.272,c.r-c.g+clay*.153))*(1.-smoothstep(.18,.29,c.b-c.r));
      float growth=smoothstep(.565,.691,.453*slump+.255*d+.127*wash+.117*scree+.048*grain+
        .093*bounce+.094*ridge*open+.211*smoothstep(.183,.83,up));
      float moss=(1.-ice)*living*growth*uStratum.x;
      vec3 plant=mix(vec3(.208,.308,.213),vec3(.591,.632,.306),clamp(.19*chipped+.553*scree+.317*bounce,0.,1.));
      c=mix(c,plant*(.71+.37*mixVal)*(.876+.207*grain),moss*mix(.69,.93,bounce));
      // 石英和碎屑只在侧光露出小块，避免整崖闪亮。
      float chalk=1.-smoothstep(.013,.037+width*.061,abs(stains+.24*chip-.591));
      float bloom=smoothstep(.58,.79,scree*.57+grain*.28+.15*grit);
      c+=vec3(.149,.138,.095)*(chalk*weight*.56+horizon*bloom*.747)*wide*(.13+.87*strike);
      if(near>.001){
        float dash=seam3(face*38.36+vec3(grit*.94,scree*.635,wash));
        float pin=ns(vec2(x+.7*y,z-.4*y)*79.623+dash);
        c*=1.+near*(.217*(dash-.5)+.164*(pin-.5)+.20*smoothstep(.748,.946,pin*.51+.49*dash));
      }
      return c;
    }
    vec3 rockDye(vec3 c,vec3 grainPos,float faceUp,float rock,int m,bool inWater,bool mounted,float lineZ,float frostCover,bool cliffs){
        // 岛屿植被与季节首先决定岩面能不能长出附着物，再在有渗水的地方留痕。
        // 近岸的冷矿脉、湿痕与盐线继续存在，不必依靠刷绿来表明它们的区别。
        float growth=smoothstep(.0,.438,uStratum.x)*(1.-.949*clamp(frostCover,0.,1.));
        vec2 q=vec2(grainPos.x*.771+grainPos.y*.53+.159*grainPos.z,grainPos.y*.54-grainPos.z*.508-grainPos.x*.264);
        float body=ns(q*.453),wash=ns(q*1.503+body*1.314);
        vec2 skew=q+vec2(wash*.139+body*.614,body*.28-wash*.087);
        float sand=ns(skew*6.121),salt=ns(skew*19.771);
        float strata=grainPos.z*2.26+dot(grainPos.xy,vec2(.82,-.64))+body*5.65+wash*1.527+sand*.271;
        float layer=fract(strata*.161);
        float slice=1.-smoothstep(.08,.183,abs(layer-.41));
        float crack=1.-smoothstep(.006,.044,abs(layer-.353));
        float fine=1.-smoothstep(.27,1.,length(fwidth(q))*8.);
        float wide=1.-smoothstep(.63,2.34,fwidth(strata));
        vec3 mineral=mix(vec3(.61,.679,.74),vec3(1.245,1.104,.909),body*.76+wash*.24);
        float fracture=smoothstep(.31,.66,body*.58+.42*wash);
        float ridges=1.+(slice*.071-crack*.179)*wide*fracture*(inWater?.61:1.)+(.144*sand+.063*salt-.105)*fine;
        if(m==28&&cliffs){
          c=strataWash(c,grainPos,faceUp,lineZ,frostCover);
          // 落海的四座岛沿同一条真实海平面长藻，临水石缝先变暗，再积一带不连贯的盐痕。
          float foam=grainPos.z-lineZ;
          if(!mounted&&abs(foam)<5.9){
            float bank=foam+.71*(wash-.5)+.43*(sand-.5)+.18*(salt-.5);
            float wet=(1.-smoothstep(.58,3.66,bank))*smoothstep(-2.91,-.92,bank);
            float mark=smoothstep(.55,.92,bank)*(1.-smoothstep(1.1,1.84,bank));
            c*=mix(vec3(1.),vec3(.637,.764,.775),wet);
            c=mix(c,vec3(.308,.396,.299),growth*.56*wet*smoothstep(.38,.736,sand*.64+.36*body));
            c=mix(c,vec3(.794,.779,.672),mark*.328*smoothstep(.23,.734,wash+salt*.254));
          }
        }else if(m==28){
          c*=mix(vec3(1.),mineral,.66)*ridges;
          // 主脉朝海倾斜，白色方解石沿破裂面露出。暗缝大致顺重力，渗水处留苔。
          // 破裂线和岩层不能平行，块面间还要留出平静的坡背。
          vec2 wallUV=vec2(dot(grainPos.xy,vec2(.433,.312))+.048*grainPos.z,
                           dot(grainPos.xy,vec2(-.344,.361))-.063*grainPos.z);
          float split=ns(wallUV*1.068+.411*body+.207*wash+.045*sand);
          float slow=ns(wallUV*.334+vec2(.0151,-.0228)*grainPos.z);
          float ridge=smoothstep(.238,.71,slow*.617+.383*split);
          float unit=smoothstep(.22,.83,wash*.634+body*.275+.091*sand);
          float hair=wide*(1.-smoothstep(.012,.053,abs(split-.43)))*smoothstep(.39,.718,slow);
          float frost=(1.-smoothstep(.009,.049,abs(layer-.253-.032*wash)))*wide*unit;
          float lode=clamp(.38*body+.253*wash+.235*split+.132*sand,0.,1.);
          float vein=(smoothstep(.37,.431,lode)-smoothstep(.444,.499,lode))*ridge*wide;
          float baseChisel=(unit-.5)*.183+(ridge-.5)*.177+.072*slice*wide;
          c*=1.+baseChisel-.142*hair-.063*vein+.12*frost;
          float slope=1.-smoothstep(.29,.96,-faceUp);
          float track=smoothstep(.591,.806,split*.53+lode*.32+slow*.15+.059*slope);
          vec3 herb=mix(vec3(.68,.851,.786),vec3(.887,1.018,.754),unit);
          c*=mix(vec3(1.),herb,growth*track*(.336+.294*slope)*wide);
          // 落海的四座岛沿同一条真实海平面长藻，临水石缝先变暗，再积一带不连贯的盐痕。
          float foam=grainPos.z-lineZ;
          if(!mounted&&abs(foam)<5.9){
            float bank=foam+.71*(wash-.5)+.43*(sand-.5)+.18*(salt-.5);
            float wet=(1.-smoothstep(.58,3.66,bank))*smoothstep(-2.91,-.92,bank);
            float mark=smoothstep(.55,.92,bank)*(1.-smoothstep(1.1,1.84,bank));
            c*=mix(vec3(1.),vec3(.637,.764,.775),wet);
            c=mix(c,vec3(.308,.396,.299),growth*.56*wet*smoothstep(.38,.736,sand*.64+.36*body));
            c=mix(c,vec3(.794,.779,.672),mark*.328*smoothstep(.23,.734,wash+salt*.254));
          }
          // 沿岩芯向外蚀刻。最后半格才看见石英的断口与细小蚀坑，远处保留大的明暗面。
          // 两组非平行斜投影叠合，层面与立壁都不会被拉成一整块纯色。
          vec3 mass=vec3(grainPos.xy,grainPos.z*.408127);
          vec2 slip=vec2(dot(mass,vec3(.612,-.724,-.32)),
                         dot(mass,vec3(.39,.621,-.853)));
          vec2 grainUV=vec2(dot(mass,vec3(.74,.415,.601)),
                            dot(mass,vec3(-.45,.95,.093)));
          float footprint=length(fwidth(mass));
          float nearStone=1.-smoothstep(.014,.081,footprint);
          if(nearStone>.001){
            float warp=ns(grainUV*5.72+sand*.373);
            vec2 uv=slip*18.44+vec2(warp*.959+sand*.556,salt*.409-body*.92);
            float pocket=ns(uv);
            float seam=ns(grainUV*34.57+vec2(pocket*1.92,salt+wash));
            float facet=.57*pocket+.43*seam;
            float rift=1.-smoothstep(.011,.047,abs(facet-.391));
            float gleam=smoothstep(.638,.878,facet+.05*sand);
            float closeUp=1.-smoothstep(.003,.027,footprint);
            vec3 dust=mix(vec3(.97,.92,.85),vec3(1.081,1.122,1.095),warp);
            float shadow=.205*(pocket-.5)+.164*(seam-.5)+.173*gleam;
            float outcrop=smoothstep(.355,.627,warp*.416+salt*.263+ns(slip*8.74+grainUV*.952)*.321);
            float notch=rift*(.024+.185*outcrop)*smoothstep(.25,.49,seam);
            shadow+=closeUp*(.14*(ns(slip*112.92+seam)-.5)+.147*(ns(grainUV*173.4+pocket)-.5)-notch);
            c*=mix(vec3(1.),dust*(1.+shadow),nearStone);
          }
        }else{
          vec3 stone=mix(c,vec3(.436,.418,.41),inWater?.28:.49);
          c=mix(c,stone*mineral*ridges,rock*.871);
        }
        float lichen=smoothstep(.61,.77,body*.24+wash*.46+sand*.18+.12*max(0.,faceUp));
        if(frostCover<.5||inWater)c=mix(c,c*vec3(.86,.971,.865),growth*lichen*rock);
      return c;
    }`;
})();
