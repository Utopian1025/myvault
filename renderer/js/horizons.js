// 极远景只提供大气和地平线。碰撞、生物、树木、建筑和近景保持真实几何。
// m 表示图像中心线在北向视野的偏移，v 为视平线在画面中的相对高度。
(function () {
  'use strict';
  const PP = window.PP = window.PP || {};
  const biomes = {
    metro:      {name:'metro',    m:.555,v:.585,air:[.95,.98,1.02]},
    brook:      {name:'brook',    m:.33,v:.572,air:[.92,1.02,1.]},
    home:       {name:'aerie',    m:.60, v:.63},
    forest:     {name:'canopy',   m:.29, v:.53, air:[.926,.995,.995]},
    jungle:     {name:'monsoon',  m:.235,v:.506,air:[.93,1.01,.96]},
    lake:       {name:'lakeside', m:.801,v:.573,air:[.9,1.,1.02]},
    farm:       {name:'valley',   m:.62, v:.51, air:[1.07,1.01,.92]},
    garden:     {name:'garden',   m:.31, v:.515,air:[1.01,1.02,.98]},
    orchard:    {name:'orchard',  m:.635,v:.531,air:[1.02,1.,1.0]},
    coffee:     {name:'cloudforest',m:.345,v:.532,air:[1.01,1.015,.96]},
    pasture:    {name:'pasture',  m:.24, v:.552,air:[.98,1.01,1.03]},
    academy:    {name:'orrery',   m:.646,v:.523,air:[1.01,.98,1.035]},
    beach:      {name:'shoals',   m:.57, v:.56, air:[.83,1.03,1.08]},
    sea:        {name:'atoll',    m:.239,v:.486, air:[.91,1,1.04]},
    savanna:    {name:'grasssea', m:.43, v:.529,air:[1.027,1,.978]},
    desert:     {name:'mesa',     m:.70, v:.52, air:[.994,1.017,.994]},
    snow:       {name:'glacier',  m:.59, v:.58, air:[.977,.992,1.027],polar:true},
    mountain:   {name:'highlands',m:.329,v:.548,air:[.96,.99,1.035]},
    antarctic:  {name:'shelf',    m:.667,v:.625,air:[.989,1.003,1.007],polar:true}
  };
  const profile = id => biomes[id] || biomes.home;
  // 强度、林带距山脊的相对位置、针叶比例。无林区与洞窟不叠加树梢。
  const woods={
    home:[.41,.63,.41],metro:[.52,.48,.42],farm:[.77,.52,.32],garden:[.72,.65,.39],
    orchard:[.64,.56,.26],coffee:[.78,.54,.34],pasture:[.77,.62,.74],brook:[.62,.61,.73],
    forest:[.68,.59,.64],jungle:[.59,.47,.05],mountain:[.48,.75,.89],
    academy:[.39,.66,.4],lake:[.68,.62,.73],snow:[.61,.69,1.]
  };
  const images = new Map(), bundles = new WeakMap();
  // 接近传送门时就开始解码。保留当前和临近两个目的地，避免按地图数量累加显存。
  // 冬季积雪应沿整片耕地跨越花树、草与麦垄。下缘以原画中云海的位置来收，保留山脊、积云和天空。
  const farmland={
    farm:[.449,.983],garden:[.413,.718],orchard:[.395,.667],pasture:[.432,.704],coffee:[.459,.917]
  };
  const noVale=[0,0];
  function prepare(id) {
    if(typeof Image==='undefined')return null;
    warmClouds();
    const name = profile(id).name;
    let info = images.get(name);
    if(!info){
      const im = new Image();
      im.decoding = 'async';
      info = {name, im, loaded:false};
      // 源码双击、本机安装及网站都可离线装载，不请求本地文件访问权限。
      const script=document.createElement('script');
      script.src='art/vistas/'+name+'.js';
      info.ready=new Promise(resolve=>{
        script.onerror=()=>{script.remove();resolve(false);};
        script.onload=()=>{
          im.src=script.vista;
          script.vista=null;
          script.remove();
          im.decode().then(()=>resolve(true),()=>resolve(false));
        };
        document.head.appendChild(script);
      }).then(ok=>{
        info.loaded=ok;
        if(!ok)console.warn('远景加载失败，使用动态天空',name);
        return ok;
      });
    }else images.delete(name);
    images.set(name, info);
    if(images.size>3)images.delete(images.keys().next().value);
    return info;
  }


  // 山脊、树梢和高塔会截断日轮。按各自原画的像素记折点，换原画时在这里重新标线。
  // 海线不能跟着山脊起伏。只在开阔的水域挂倒影，悬空的山谷继续向下看到云海。
  const ridges = {
    metro: [0,378,63,374,172,358,230,366,314,358,412,335,505,350,575,364,644,354,692,357,742,343,783,351,794,331,805,352,862,344,962,369,1012,360,1073,350,1147,359,1255,329,1308,340,1402,322,1507,347,1588,357,1672,342,1743,330,1868,353,2021,362],
    brook: [0,145,111,152,205,186,318,164,485,202,565,199,670,217,805,202,990,165,1055,223,1180,234,1240,258,1350,269,1482,292,1620,264,1810,251,1900,229,2021,224],
    home: [0,369,204,360,412,369,473,305,512,344,570,369,669,370,692,330,751,306,778,367,1230,358,1320,365,1360,310,1428,290,1466,268,1544,309,1554,367,1756,353,1830,372,2172,372],
    forest: [0,243,64,240,221,276,307,257,430,195,534,156,585,181,619,235,640,243,681,267,732,261,764,245,842,272,1210,283,1290,277,1860,281,2023,265,2140,240,2172,246],
    jungle: [0,302,120,295,228,262,300,242,471,230,529,262,532,314,684,304,848,284,923,299,933,345,1110,329,1140,351,1340,352,1490,313,1650,317,1790,280,1901,236,1980,256,2053,302,2172,294],
    lake: [0,324,114,311,208,332,311,358,398,351,470,375,641,372,802,387,1064,381,1210,391,1423,381,1780,383,1904,359,2040,369,2172,346],
    farm: [0,326,80,312,138,325,237,299,295,292,462,325,603,335,725,313,923,280,1057,254,1194,296,1277,290,1386,316,1540,322,1696,290,1770,292,1847,276,2010,319,2172,329],
    garden: [0,288,99,265,170,276,182,245,261,217,293,236,309,272,445,301,512,264,565,289,806,288,1090,309,1240,303,1315,276,1364,295,1511,280,1750,281,1873,302,1970,277,2021,285],
    orchard: [0,294,300,288,365,278,742,286,925,270,1078,284,1253,236,1330,222,1408,165,1426,195,1455,158,1487,181,1530,215,1630,231,1850,249,2020,244],
    coffee: [0,335,111,315,210,331,315,300,430,273,510,255,626,299,734,286,798,258,937,309,1055,295,1167,285,1314,321,1398,327,1492,295,1567,325,1714,308,1790,301,1940,330,2172,332],
    pasture: [0,184,104,140,185,112,268,155,338,189,465,205,540,190,616,217,701,231,768,259,839,281,931,264,1084,302,1200,298,1290,305,1351,293,1440,313,1628,291,1744,309,2021,305],
    academy: [0,344,70,300,169,200,284,181,390,110,441,45,501,29,553,114,587,125,652,294,740,324,938,349,1057,170,1168,95,1255,81,1340,92,1432,136,1660,282,1777,214,1822,169,1954,194,2043,314,2172,340],
    beach: [0,352,112,345,230,355,333,342,570,335,860,342,1110,338,1394,350,1467,320,1510,304,1546,335,1591,267,1646,298,1689,258,1736,224,1854,202,1914,208,1957,258,2004,258,2105,321,2172,351],
    sea: [0,279,70,289,159,257,203,259,282,312,375,274,427,277,552,316,694,330,778,314,853,321,930,347,1042,342,1101,363,1215,362,1282,377,2021,377],
    savanna: [0,301,216,298,307,292,489,318,580,311,756,266,889,267,1002,313,1200,343,1460,361,1826,382,2172,372],
    desert: [0,323,147,312,221,319,332,341,371,358,450,368,605,370,637,355,819,349,905,330,1040,329,1060,341,1188,346,1216,336,1444,338,1500,355,1610,363,1663,331,1734,337,1758,285,1795,317,1818,257,1848,232,1862,197,1888,210,1920,295,1944,241,1976,302,2045,351,2101,315,2172,356],
    snow: [0,274,82,262,196,282,338,254,402,253,441,223,486,202,523,127,535,168,549,119,569,151,603,195,701,242,820,249,916,275,1100,261,1260,267,1457,217,1570,241,1651,233,1813,262,1958,226,2003,244,2068,220,2172,245],
    mountain: [0,348,162,341,243,322,315,297,372,300,452,266,516,231,548,227,612,166,653,194,712,231,733,229,790,285,818,283,905,330,949,351,1114,349,1372,355,1590,367,1757,367,1970,354,2050,338,2172,352],
    antarctic: [0,423,211,412,319,380,355,416,552,391,679,373,908,355,1089,352,1187,341,1312,316,1380,323,1463,301,1579,334,1722,350,1936,352,2022,370,2172,369]
  };
  const shore = {metro:.588,brook:.576,lake:.612,beach:.512,sea:.49,snow:.588,antarctic:.629};
  const ridgeCache = new Map();
  function ridgeLine(id) {
    id=id||'home';
    if(ridgeCache.has(id))return ridgeCache.get(id);
    const a=ridges[id]||ridges.home, width=a.at(-2),height=width===2172?724:778;
    const line=new Uint8Array(1024);
    for(let i=0,j=0;i<line.length;i++){
      const x=width*(i+.5)/line.length;
      while(x>a[j+2])j+=2;
      const y=a[j+1]+(a[j+3]-a[j+1])*(x-a[j])/(a[j+2]-a[j]);
      line[i]=Math.round(255*y/height);
    }
    ridgeCache.set(id,line);
    return line;
  }

  const TAU=Math.PI*2, unit=x=>x-Math.floor(x), clamp=x=>Math.min(1,Math.max(0,x));
  const lerp=(a,b,k)=>a+(b-a)*k;
  const mix=(a,b,k)=>a.map((x,i)=>lerp(x,b[i],k));
  const smooth=(a,b,x)=>{const f=clamp((x-a)/(b-a));return f*f*(3-2*f);};
  // 游戏天球沿当地日出日落运转，固定季节影响太阳高度。没有城市坐标时同样可以离线看天。
  // 这里的月相是游戏用的近似朔望周期，夜晚不强制把月亮钉在相机前。
  function moonPhase(e,hour=e?.time?.hour){
    const d=e?.date;
    if(!Number.isFinite(d?.getTime?.()))return .45;
    const today=Date.UTC(d.getFullYear(),d.getMonth(),d.getDate());
    const utc=today+((Number.isFinite(hour)?hour:d.getHours())+d.getTimezoneOffset()/60)*3600000;
    return unit((utc-Date.UTC(2000,0,6,18))/(86400000*29.53059));
  }
  function bodies(e,season){
    const time=e?.time||{},ph=time.phase||'day';
    const valid=Number.isFinite(time.rise)&&Number.isFinite(time.set)&&time.rise>0&&time.set<24&&time.set-time.rise>1;
    const rise=valid?time.rise:6,set=valid?time.set:18;
    let h=time.hour;
    // 图册和离线取景可以只指定时段。正常游玩不覆盖系统时刻。
    const expected=h<rise-.6||h>set+.7?'night':h<rise+.8?'dawn':h>set-.9?'dusk':'day';
    if(!Number.isFinite(h)||ph!==expected)h=ph==='night'?unit((set+(24-set+rise)*.39)/24)*24:
      ph==='dusk'?set-.53:ph==='dawn'?rise+.51:lerp(rise,set,.61);
    const d=e?.date,real=Number.isFinite(d?.getTime?.());
    const seconds=real&&h===d.getHours()+d.getMinutes()/60?d.getSeconds()/3600:0;
    const days=real?Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000+h/24:0;
    const sidereal=TAU*unit((days+seconds/24)/365.2422+(h+seconds)/24);
    // 相邻两天可能读到不同的日出表。两段夜弧都在本地午夜经过最低点，保持月亮连续。
    const orbit=u=>{
      if(u>=rise&&u<=set)return Math.PI*(u-rise)/(set-rise);
      const length=24-set+rise;
      const arc=u<rise?(u-rise)/length:1+(u-set)/length;
      const border=u<rise?u/rise:(24-u)/(24-set);
      return Math.PI*(arc+(rise/length-.5)*(1-smooth(0,1,border)));
    };
    const a=orbit(h),phase=moonPhase(e,h);
    // 自动季节随年内日期平顺变化。固定季节和手动预览始终使用指定的倾角。
    const calendar=real&&!e.fix&&e.season===season;
    const tilt=Math.cos(TAU*(days-Date.UTC(2000,5,21,12)/86400000)/365.2422);
    const slant=calendar ? .875+.185*tilt : season==='winter' ? .69 : season==='summer' ? 1.06 : .89;
    const bearing=calendar ? .0125-.2025*tilt : season==='winter' ? .215 : season==='summer' ? -.19 : 0;
    function along(angle,altitude,axis) {
      const x=Math.cos(angle),y=Math.sin(angle)*Math.cos(altitude),z=Math.sin(angle)*Math.sin(altitude);
      const k=axis*x;
      return [x*Math.cos(k)-y*Math.sin(k),y*Math.cos(k)+x*Math.sin(k),z];
    }
    const sun=along(a,slant,bearing),moon=along(a-phase*TAU,1.66-slant*.92,-bearing);
    // 贴图投影用整分方向复用静态阴影，天体位置、照度与星空则跟随环境时钟每秒更新。
    const orbitNow=seconds?orbit(h+seconds):a;
    const sunNow=seconds?along(orbitNow,slant,bearing):sun;
    const moonNow=seconds?along(orbitNow-phase*TAU,1.66-slant*.92,-bearing):moon;
    const lunar=.5-.5*Math.cos(phase*TAU);
    const day=smooth(-.165,.192,sunNow[2]);
    const night=1-smooth(-.195,.045,sunNow[2]);
    const twi=(1-smooth(.03,.30,sunNow[2]))*smooth(-.2,-.018,sunNow[2]);
    const moonlight=lunar*smooth(-.035,.16,moonNow[2]);
    // 黎明之前和落日之后让月光接替。低角度时保留漫射天光，避免无限长的投影。
    // 满月与太阳方向相反。先让暮光接过地面照明，再交给月光，避免交界一帧翻转阴影。
    const twilight=smooth(-.192,.032,sun[2]),wax=smooth(-.085,.18,moon[2])*smooth(.01,.29,lunar);
    const lunarDir=mix([.27,.41,.86],moon,wax*(1-smooth(-.276,-.072,sun[2])));
    const dir=mix(lunarDir,sun,twilight);
    dir[2]=Math.max(.14,dir[2]);
    const length=Math.hypot(...dir);
    for(let i=0;i<3;i++)dir[i]/=length;
    return {sun:sunNow,moon:moonNow,lunar,phase,day,night,twi,moonlight,dir,sidereal,morning:h<(rise+set)*.5,hour:h};
  }

  function lighting(e={},fx={},dim=0,season=e.season,id){
    const solar=bodies(e,season);
    const {sun:orb,day,night,twi,dir,morning,moonlight}=solar;
    const fog=id==='desert'?0:clamp(fx.fog||0);
    const cloud=clamp(fx.cloud||0), storm=fx.storm?1:0;
    const polar=profile(id).polar, stable=polar||['coffee','jungle','desert','beach','sea','savanna'].includes(id);
    const gust=clamp((fx.wind||0)/3+.27*storm);
    Object.assign(solar,{cloud,fog,gust,season:stable?0:season==='winter'?1:season==='autumn'?.65:season==='spring'?-.3:0});
    const warm=morning?[1.049,.821,.708]:[1.075,.674,.456];
    const glow=morning?[.977,.841,.769]:[.977,.731,.601];
    const blue=smooth(-.195,-.02,orb[2]);
    const skyNight=[.264+.035*moonlight,.335+.046*moonlight,.444+.056*moonlight];
    let sun=mix([.335,.396,.527].map(x=>x*(.93+.216*moonlight)),warm,blue);
    sun=mix(sun,[1.005,.975,.948],smooth(-.01,.33,orb[2]));
    const diffuse=smooth(-.21,-.092,orb[2])*(1-smooth(-.084,.027,orb[2]));
    if(diffuse>0)sun=sun.map(v=>v*(1-.651*diffuse));
    let sky=mix(skyNight,morning?[.50,.526,.708]:[.47,.411,.615],blue);
    sky=mix(sky,[.561,.642,.749],smooth(-.022,.31,orb[2]));
    const gnd=mix(mix([.185,.205,.275],[.375,.28,.325],blue),[.465,.472,.461],smooth(-.02,.325,orb[2]));
    let top=mix([.046,.077,.163],morning?[.387,.515,.77]:[.296,.336,.526],blue);
    top=mix(top,[.265,.533,.774],smooth(.04,.335,orb[2]));
    let bot=mix([.134,.209,.356],glow,blue);
    bot=mix(bot,[.802,.873,.926],smooth(.025,.316,orb[2]));
    const gray=clamp(dim+.205*fog), damp=1-.1*storm;
    if(gray>0){
      sun=mix(sun,[.644,.681,.729],.18*gray*day).map(v=>v*(1-.689*gray));
      sky=mix(sky,mix([.213,.287,.423],[.503,.583,.672],day),gray*.46);
      top=mix(top,mix([.055,.091,.163],[.498,.577,.657],day),gray*.89);
      bot=mix(bot,mix([.151,.196,.297],[.714,.77,.816],day),gray*.877);
      if(storm){top=top.map(v=>v*damp);bot=bot.map(v=>v*damp);}
    }
    const lit=Math.max(night,1-day,twi*(morning?.28:.61),gray*.56);
    return {sun,sky,gnd,lit,dir,top,bot,solar};
  }

  // 地方光。冷暖来自不同方向，分别控制天穹、低空、背光面和脚下返光。
  // 午间基色之外，保留原天文时钟、太阳/月亮的高度、风暴和能见度。
  const hue=n=>[(n>>16)/255,((n>>8)&255)/255,(n&255)/255];
  const lightBand=(top,bot,sky,ground,sun,lift,land,cloud,mist)=>({
    top:hue(top),bot:hue(bot),sky:hue(sky),ground:hue(ground),sun,lift,veil:[land,cloud],mist
  });
  const airRegions={
    // 高处的青天返在石灰、玻璃与木栏上。天光偏冷，屋内暖意由真实灯盏承担。
    home:      lightBand(0x497fa9,0xc7dcea,0x91a9c1,0x777b77,[.979,.995,1.007],.128,.163,.136,.00146),
    metro:     lightBand(0x5683aa,0xcbdde4,0x90a6be,0x807c71,[1.009,1.001,.99],.136,.174,.179,.00198),
    brook:     lightBand(0x508199,0xc0d8da,0x89a4b4,0x707765,[1.015,1.007,.994],.153,.231,.192,.00268),
    lake:      lightBand(0x518bb0,0xc7dfdf,0x8ca7ba,0x757d69,[1.012,1.008,.993],.144,.169,.18,.00229),
    beach:     lightBand(0x4b93b3,0xc6e1e2,0x90a8bd,0x958a74,[1.004,1.002,.98],.115,.169,.176,.00168),
    sea:       lightBand(0x4a8cb6,0xc5dfeb,0x8faabd,0x748387,[1.014,1.003,.98],.113,.141,.133,.00167),
    academy:   lightBand(0x527ca5,0xcbd6e7,0x98a6be,0x767b79,[1.012,1.004,.99],.135,.169,.181,.00193),
    // 磨坊的白墙接柔暖天光，麦穗吃日色。冷的侧光把胭脂屋瓦和田外丘陵分开。
    farm:      lightBand(0x568ab3,0xd2e1e1,0x93a7bb,0x827a6b,[1.001,.998,.997],.111,.241,.126,.0026),
    // 棚下要看得出浇湿的泥、叶背和玻璃，地面返色不能把菜都染黄。
    garden:    lightBand(0x6595a8,0xc8dedc,0x97acba,0x727963,[1.012,1.009,.995],.124,.218,.174,.0031),
    orchard:   lightBand(0x6d94ae,0xebe4d2,0x949fbc,0x967e69,[1.019,1.012,.998],.132,.182,.216,.0034),
    pasture:   lightBand(0x6095b3,0xd5e3dd,0x92acba,0x778475,[1.039,1.008,.998],.138,.201,.134,.0021),
    coffee:    lightBand(0x4e7f95,0xc9dcd2,0x8faab2,0x7b7064,[1.021,1.008,.994],.161,.28,.212,.0047),
    // 天顶，地平线，天光，反射，直射 RGB 比例，夜间补光，山雾，云隙透光，近景空气衰减。
    forest:    lightBand(0x5485a4,0xc3deda,0x93a8bb,0x887b66,[1.029,1.015,.997],.169,.132,.146,.0027),
    jungle:    lightBand(0x4f8299,0xcde1d8,0x87a3b0,0x7c7d62,[1.027,1.012,.973],.141,.215,.173,.0046),
    savanna:   lightBand(0x718fa6,0xede1c8,0x979eb2,0x907656,[.978,1.012,1.046],.146,.232,.148,.0029),
    desert:    lightBand(0x6c9ca9,0xe4dfcb,0x91a1b3,0x987e64,[.977,1.017,1.032],.118,.343,.326,.0035),
    mountain:  lightBand(0x4075a4,0xd3deea,0x909eba,0x887b69,[1.024,1.013,.988],.125,.156,.109,.0012),
    snow:      lightBand(0x6187ae,0xd4dce5,0x9ba4b4,0x8b9193,[1.019,1.006,.981],.064,.186,.112,.0022),
    antarctic: lightBand(0x608c9e,0xd2e2df,0x95a3aa,0x838c8b,[1.016,.999,.985],.051,.219,.146,.0021),
  // 桌面保留三处旧生境的色带。它们不绑定 3D 远景、航线或图集。
    meadow:    lightBand(0x508ac2,0xe2e8df,0x90a1b8,0x857f63,[1.018,1.014,1.012],.113,.151,.094,.0011),
    cave:      lightBand(0x111928,0x5c8491,0x465d70,0x312d42,[.54,.698,.797],0,0,0,.0021),
    undergrove:lightBand(0x222033,0x66768a,0x52516d,0x432f44,[.694,.709,.801],0,0,0,.0013)
  };
  function airLight(id,L,season,dim=0){
    const region=airRegions[id||'home'];
    if(!region)return L;
    const {top,bot,sky,ground,sun,lift,veil,mist}=region;
    const s=L.solar,day=s.day,twilight=s.twi||0,night=s.night||0;
    const height=smooth(.034,.462,s.sun?.[2]??day);
    const noon=height*day*(1-.788*dim);
    const water=clamp((s.cloud||0)*.4+dim*.6);
    // 地面的漫反射在季节交替时也随枯草、积雪和湿土改变。固定气候带沿用自己的地貌。
    const foot=s.season>.84?mix(ground,[.583,.621,.678],.71):
      s.season>.5?mix(ground,[.565,.406,.273],.397):season==='spring'&&s.season<0?
        mix(ground,[.422,.484,.327],.194):ground;
    const returnLight=(original,color,factor)=>original.map((v,i)=>{
      const daylight=lerp(v,color[i],factor*noon);
      const silver=v*(1+lift*(1-.38*water)*[1,.87,.596][i]);
      return lerp(daylight,silver,night*(1-twilight));
    });
    const cover=profile(id).polar;
    const dawn=cover?twilight*(1-.76*dim):0;
    return {...L,
      top:mix(L.top,top,.704*noon),bot:mix(L.bot,bot,.75*noon),
      sun:L.sun.map((v,i)=>v*lerp(1,sun[i],noon+.17*twilight)),
      sky:returnLight(L.sky,sky,.674).map((v,i)=>v+(.054-.046*i)*dawn),
      gnd:returnLight(L.gnd,foot,.773),veil,
      mist:mist*(.211+.789*day)*(1-.47*water)
    };
  }

  // 一次求出同一时间和地点的天空、日照、地面反射与空气。远处的岛按自身气候取色。
  const permanentSummer=new Set(['coffee','jungle','desert','beach','sea','savanna']);
  function surfaceSeason(id,season,snow=0){
    if(profile(id).polar)return 'winter';
    if(permanentSummer.has(id))return 'summer';
    return snow>.3?'winter':season;
  }
  function coverLevel(fx){
    return clamp((fx.cloud||0)*.46+(fx.rain||0)*.344+(fx.snow||0)*.243+
      (fx.dark||0)*.749+(fx.storm?.104:0));
  }
  function siteLight(e,id,season=e.season,fx=PP.env?.effectsAt?.(id,e.fx)||e.fx||{}){
    const region=profile(id);
    const dim=coverLevel(fx);
    const L=lighting(e,fx,dim,season,id);
    L.solar.season=({autumn:.65,winter:1,spring:-.3})[surfaceSeason(id,season,fx.snow)]||0;
    // 原画校色只用于天边薄雾，避免把同一处暖色先叠到日照、再叠一次地表。
    const air=region.air||[1,1,1],tint=air.map(v=>1+(v-1)*.253);
    const state=airLight(id,L,season,dim);
    return {...state,cave:0,dim,tint};
  }
  // 航行时镜头所在天空渐入本地大气，时间、太阳方向与风连续。
  function skyBetween(day,site,amount){
    const t=clamp(amount);
    if(t<=0)return day;
    if(t>=1)return site;
    const result={...site};
    for(const k of ['sky','gnd','sun','top','bot','tint','veil'])result[k]=mix(day[k],site[k],t);
    for(const k of ['dim','lit','mist'])result[k]=lerp(day[k],site[k],t);
    const u=day.solar,v=site.solar;
    result.solar={...v,season:lerp(u.season,v.season,t),cloud:lerp(u.cloud,v.cloud,t),
      fog:lerp(u.fog,v.fog,t),gust:lerp(u.gust,v.gust,t)};
    return result;
  }
  // 多座岛在同一帧出现；每个地点只在天气或天文时刻变化后再算一次。
  let lastEpoch,localSamples;
  function outerLight(key,e=PP.env.get(),season=PP.season?.()||e.season){
    const id=key;
    const fx=e.fx||{},t=e.time||{};
    const epoch=[+e.date,t.hour,t.phase,t.rise,t.set,season,e.fix,fx.wind,fx.rain,fx.snow,fx.dark,fx.cloud,fx.storm,fx.fog].join('/');
    if(epoch!==lastEpoch){lastEpoch=epoch;localSamples=new Map();}
    const name=id||'home';
    let sample=localSamples.get(name);
    if(!sample){
      sample=siteLight(e,id,season);
      localSamples.set(name,sample);
    }
    return sample;
  }

  // 2D 以相同的天体和云层为依据。只缓存当前环境对象，不在每个像素帧重算日月。
  const books=new WeakMap();
  function paperLight(e,id){
    const region=id==='skyisle'||id==='castle'?'home':id;
    const season=e.realSeason||e.season;
    const sig=[region,season,e.time?.hour,e.date?.getSeconds?.(),e.fx?.cloud,e.fx?.rain,e.fx?.snow,e.fx?.fog,e.fx?.dark];
    const old=books.get(e);
    if(old&&sig.every((x,i)=>x===old.sig[i]))return old.result;
    const cave=id==='cave'?1:id==='undergrove'?2:0;
    let t=siteLight(e,region,season,e.fx);
    const s=t.solar;
    if(cave){
      const {top,bot,sky,ground,sun,veil,mist}=airRegions[id];
      const v=[.28,-.48,.83],r=Math.hypot(...v);
      t={...t,top,bot,sky,gnd:ground,sun,veil,mist,cave,solar:{...s,season:0},dir:v.map(x=>x/r),dim:0,lit:.94};
    }
    const night=cave?1:clamp(s.night*(1-.323*s.twi));
    const twilight=cave?0:s.twi*(1-t.dim*.63);
    const accent=s.morning?[.92,.746,.691]:[.909,.61,.457];
    const val=a=>a.map(v=>Math.round(255*clamp(v)));
    const color=a=>'#'+val(a).map(v=>v.toString(16).padStart(2,'0')).join('');
    const mid=mix(t.top,t.bot,.514+.163*twilight);
    const result={night,twilight,cloud:t.dim,day:s.day,moon:s.phase,morning:s.morning,cave:t.cave,
      sky:color(t.top),mid:color(mid),haze:color(t.bot),evening:color(accent),
      fog:val(mix(t.bot,t.sky,.353)).join(','),shade:color(mix(t.sky,t.gnd,.489).map(x=>x*.53)),
      air:t,lantern:cave?1:clamp(t.lit*1.065-.047)};
    books.set(e,{sig,result});return result;
  }

  // 一次生成周期贴图。红通道放成簇的云泡，绿通道放破碎的薄边，蓝通道放缓慢移动的气团。
  // 天气、月面和水纹共用这 256 KiB，不在片元里逐层重算噪声。
  const N=256;
  let tile,work;
  function* cloudRows(){
    let state=0xd32e11;
    const random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
    const noise=new Float32Array(N*N),heads=new Float32Array(N*N);
    for(let i=0;i<noise.length;i++)noise[i]=random();
    function at(x,y,n){
      x*=n;y*=n;
      const ix=Math.floor(x),iy=Math.floor(y),x0=ix&(n-1),x1=(ix+1)&(n-1),y0=(iy&(n-1))*N,y1=((iy+1)&(n-1))*N;
      const u=x-ix,v=y-iy,w=u*u*(3-2*u);
      return lerp(lerp(noise[y0+x0],noise[y0+x1],w),lerp(noise[y1+x0],noise[y1+x1],w),v*v*(3-2*v));
    }
    for(let i=0;i<19;i++){
      if(i%3===0)yield;
      const x=random()*N,y=random()*N,w=11+random()*23;
      for(let j=0;j<13;j++){
        const cx=x+(random()-.5)*w*1.76,cy=y+(random()-.5)*w*1.21;
        const r=w*(.31+.46*random()),h=.73+.27*random();
        for(let b=Math.floor(cy-r);b<=cy+r;b++)for(let a=Math.floor(cx-r);a<=cx+r;a++){
          const index=(a&255)+(b&255)*N,dx=a-cx,dy=b-cy;
          const value=h*(1-(dx*dx+dy*dy)/(r*r));
          if(value>heads[index])heads[index]=value;
        }
      }
    }
    const field=new Uint8Array(N*N*4);
    for(let j=0;j<N;j++)for(let i=0;i<N;i++){
      if(!i&&j%16===0)yield;
      const x=i/N,y=j/N,k=j*N+i;
      const lump=at(x,y,8),ripple=at(x,y,16),grain=at(x,y,32),fray=at(x,y,64),fine=at(x,y,128);
      const soft=.31*at(x,y,4)+.31*lump+.22*ripple+.16*grain;
      const detail=.39*grain+.29*fray+.19*fine+.13*noise[k];
      field[4*k]=255*clamp(.19+.49*heads[k]+.41*soft+.18*(detail-.5));
      field[4*k+1]=255*clamp(.5+(detail-.5)*1.63);
      field[4*k+2]=255*clamp(.5+(soft-.5)*1.84);
      field[4*k+3]=255*noise[k];
    }
    tile=field;
  }
  // 首次解码画卷时分片准备云层，不为每次过门重新计算。
  function warmClouds(){
    if(tile||work||typeof setTimeout!=='function')return;
    work=cloudRows();
    function step(){
      if(tile)return;
      const start=performance.now();
      while(!work.next().done){
        if(performance.now()-start>1.5){setTimeout(step,0);return;}
      }
      work=null;
    }
    setTimeout(step,0);
  }
  function weatherMap(){
    if(!tile){
      work||=cloudRows();
      while(!work.next().done){}
      work=null;
    }
    return tile;
  }

  // 通过和世界相同的焦距、宽高比、俯仰角与朝向反投影，
  // 用方向采样远景，只写入世界实体没有覆盖的像素。方位过南时压叠两端 4%。
  const vertex = `#version 300 es
    uniform vec4 uView;
    out vec3 vRay;
    void main(){
      vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;
      vec2 d=p*vec2(uView.w,1.)*uView.z;
      float cy=cos(uView.x),sy=sin(uView.x),cp=cos(uView.y),sp=sin(uView.y);
      vRay=vec3(vec2(cy,sy)*(cp-sp*d.y)+vec2(-sy,cy)*d.x,sp+cp*d.y);
      gl_Position=vec4(p,1.,1.);
    }`;
  const fragment = `#version 300 es
    precision highp float;
    uniform sampler2D uImage,uFields,uRidge;
    uniform vec4 uLayout; // 中心、地平线、预留、极地（北 1 南 2）
    uniform vec4 uAtlasEye;
    uniform vec4 uLight;  // 天光、星光、暮色、月光
    uniform vec4 uWind;   // 风、雨虹、降水（雪为负）、像素
    uniform vec4 uAir;    // 云量、雾、阴天程度、季节
    uniform vec4 uBasin;  // 海线、港湾灯火、云海、场景间的云量差
    uniform vec3 uMotion; // 云层平移、时间
    uniform vec2 uPole,uVeil,uVale;
    uniform vec3 uTop,uHaze,uSolar,uLuna,uTint,uWoods;
    in vec3 vRay;
    out vec4 pixel;

    vec3 hash3(vec3 p) {
      p=fract(p*vec3(.1031,.1030,.0973));
      p+=dot(p,p.yxz+33.33);
      return fract((p.xxy+p.yxx)*p.zyx);
    }
    vec4 airAt(vec2 p) {return textureLod(uFields,p,0.);}
    vec4 vista(vec2 uv) {
      // 两端压叠，连续采样山脊，折返处不能跳入最小的纹理层。
      const float edge=.04;
      vec2 dx=dFdx(uv),dy=dFdy(uv);
      dx.x=(dx.x-round(dx.x))*(1.-edge);
      dy.x=(dy.x-round(dy.x))*(1.-edge);
      uv.x=fract(uv.x)*(1.-edge);
      vec4 a=vec4(textureGrad(uImage,uv,dx,dy).rgb,textureLod(uRidge,vec2(uv.x,.5),0.).r);
      if(uv.x<edge) {
        uv.x+=1.-edge;
        vec4 b=vec4(textureGrad(uImage,uv,dx,dy).rgb,textureLod(uRidge,vec2(uv.x,.5),0.).r);
        a=mix(b,a,smoothstep(0.,edge,uv.x-(1.-edge)));
      }
      return a;
    }

    // 天球转轴在北天。星点从三维格中采样，不在方位交界或抬头时聚成一条缝。
    vec3 firmament(vec3 r,float px) {
      vec3 q=vec3(r.x,.5*r.y+.866025*r.z,-.866025*r.y+.5*r.z);
      q.xy=mat2(uPole.x,uPole.y,-uPole.y,uPole.x)*q.xy;
      vec2 base=q.xy*.59+q.z*vec2(.23,.52);
      vec3 grain=airAt(base).rgb;
      float band=abs(dot(q,vec3(.48,-.32,.817))+.092*(grain.b-.5));
      float dust=exp(-9.*band);
      vec3 milky=mix(vec3(.034,.066,.122),vec3(.134,.077,.142),grain.g);
      milky*=dust*(.25+.94*grain.b)*(.16+.74*grain.g+.34*grain.r);
      vec3 p=q*79.;
      vec3 seed=hash3(floor(p));
      float d=length(fract(p)-(.255+.49*seed));
      float k=fract((seed.y+.73*seed.z)*9.21);
      float radius=.079+.062*k;
      float aa=clamp(px*43.,.018,.17);
      float dotLight=1.-smoothstep(.0,radius+aa,d);
      float pulse=.943+.057*sin(uMotion.z*(.68+.66*seed.z)+seed.x*81.);
      vec3 star=mix(vec3(.687,.816,1.),vec3(1.,.906,.731),seed.x);
      star*=dotLight*dotLight*pulse*(.64+.52*k+.35*dust)*min(1.,.099/aa);
      return (milky+star)*(1.-.45*uBasin.y);
    }

    vec3 aurora(vec3 r) {
      // 两片褶皱的光幕有各自的高度和透明度，向天顶收光。
      float time=uMotion.z;
      vec2 p=r.xy/(.26+max(.0,r.z));
      float south=step(1.5,uLayout.w);
      if(south>.5)p=mat2(-.866,.5,.5,.866)*p;
      float u=.62*p.x+.48*p.y;
      float fold=.048*sin(11.*u+.098*time)+.027*cos(16.*p.y-.11*time);
      float root=.462+.112*sin(4.6*p.x+.064*time)+.056*p.y+fold;
      float h=r.z-root;
      float drape=smoothstep(-.026,.025,h)*exp(-10.*max(h,0.));
      drape+=.41*smoothstep(.077,.113,h)*exp(-15.*max(h-.096,0.));
      vec3 strand=airAt(vec2(u*.66+.013*time,h*.082-.001*time)).rgb;
      float grain=.37+.32*strand.g+.42*strand.b+.19*strand.r;
      vec3 rootColor=mix(vec3(.067,.573,.349),vec3(.098,.462,.447),south);
      vec3 crown=mix(vec3(.302,.229,.589),vec3(.523,.145,.578),south);
      vec3 silk=mix(rootColor,crown,smoothstep(-.023,.179,h));
      return silk*drape*grain*(.72+.24*strand.b)*smoothstep(.11,.44,r.z)*(1.-smoothstep(.75,.96,r.z));
    }

    vec3 moonFace(vec3 col,vec3 r,float px,float visible) {
      float d=length(r-uLuna);
      float radius=.043;
      float k=uLight.y*visible*smoothstep(.004,.064,uLuna.z);
      float glow=.14*exp(-46.*d*d)+.34*exp(-225.*d*d);
      col+=vec3(.67,.801,.994)*(k*glow*uLight.w);
      if(d<radius+px) {
        vec3 right=normalize(vec3(-uLuna.y,uLuna.x,0.));
        vec3 up=cross(uLuna,right);
        vec2 uv=vec2(dot(r,right),dot(r,up))/radius;
        float z=sqrt(max(0.,1.-dot(uv,uv)));
        vec3 face=right*uv.x+up*uv.y-uLuna*z;
        float exposed=dot(face,uSolar);
        vec3 rock=airAt(uv*.21+vec2(.64,.48)+.074*z).rgb;
        float basin=smoothstep(.52,.79,rock.r)*smoothstep(.31,.68,rock.b);
        float crater=.14*basin+.08*smoothstep(.41,.72,rock.g);
        vec3 light=vec3(1.,.968,.847)*(.96+.045*z-crater);
        vec3 earth=mix(col*.58,vec3(.163,.21,.336),.49)*(.99-.5*crater);
        vec3 lunar=mix(earth,light,smoothstep(-.036,.052,exposed));
        col=mix(col,lunar,k*(1.-smoothstep(radius-px,radius+px,d)));
      }
      return col;
    }

    // 在不同高度取风推过来的云，向光源一侧再看一段，区分云顶、内影、透光的薄边。
    vec3 banks(vec3 col,vec3 r,float sky,float occ,float span) {
      float day=uLight.x,twi=uLight.z,thick=uAir.z;
      float wet=abs(uWind.z);
      float ceiling=smoothstep(.062-.081*thick,.568-.221*thick,r.z)*sky;
      if(ceiling<.001)return col;
      vec2 drift=uMotion.xy;
      vec2 p=r.xy*vec2(.240,.277)/(.224+max(.0,r.z))-drift;
      vec4 curl=airAt(p*2.33-drift*.41);
      p+=.019*(curl.gb-.5);
      vec3 f=airAt(p).rgb;
      vec3 source=mix(uLuna,uSolar,day);
      vec2 toward=.047*(source.xy-r.xy*source.z);
      float interior=airAt(p+toward).r;
      float density=f.r+.108*(curl.g-.5)+.057*(curl.b-.5);
      float cover=clamp(.54*uAir.x+.48*thick+.18*wet,0.,1.);
      float threshold=.741+uBasin.w-.453*cover;
      float edge=smoothstep(threshold-.086,threshold+.049,density);
      float glaze=smoothstep(threshold-.195,threshold+.07,density);
      float depth=smoothstep(.305,.861,.58*density+.42*interior);
      float facing=clamp(.54+2.4*(density-interior)+.27*(f.b-.5),0.,1.);
      float shine=clamp(.18+.644*facing+.34*glaze-.547*depth+.11*(f.b-.5),0.,1.);
      float lining=glaze*(1.-smoothstep(threshold+.007,threshold+.18,density));
      float beam=smoothstep(.25,.997,dot(r,source));
      vec3 bright=mix(vec3(.219,.304,.432),vec3(1.,.977,.923),day);
      vec3 shade=mix(vec3(.054,.094,.17),vec3(.553,.662,.787),day);
      shade=mix(shade,vec3(.623,.487,.581),twi*.61);
      bright=mix(bright,mix(vec3(1.,.643,.484),vec3(1.,.86,.55),beam),twi);
      vec3 lit=mix(shade,bright,shine);
      lit+=lining*bright*(.091+.3*beam)*(1.-cover);
      if(cover>.012) {
        float ice=step(uWind.z,-.001);
        vec3 rain=mix(vec3(.287,.359,.465),vec3(.717,.784,.849),.25+.33*shine+.3*f.b);
        rain+=ice*vec3(.08,.081,.072);
        rain*=1.-.239*wet*(1.-ice);
        float pockets=.48+.674*f.b+.54*shine+.197*curl.g;
        rain=mix(vec3(.043,.082,.154)*pockets,rain,day);
        lit=mix(lit,rain,cover*.91);
      }
      // 高处薄云顺风挽成几条横笔，低处积云的高度、投影距离与它不同。
      // 高空风向跟地面大势一致，风速按高度递减。朝着光源看时，厚云挡光，薄边透光。
      vec2 jet=vec2(.94*p.x+.24*p.y,-.24*p.x+.94*p.y);
      vec4 feather=airAt(jet*vec2(.724,3.31)+vec2(.36,.231)+.54*drift);
      float stratus=smoothstep(.438,.883,.68*feather.r+.24*feather.b+.08*curl.g);
      float fibers=smoothstep(.262,.842,feather.g+.17*(curl.g-.5));
      float veil=stratus*(.53+.47*fibers)*smoothstep(.12,.641,r.z);
      col=mix(col,mix(shade,bright,.874),veil*ceiling*.294*(1.-cover));
      float crown=smoothstep(.23,.88,facing+.43*lining);
      float base=1.-smoothstep(.09,.78,r.z+.174*(f.b-.5));
      float dark=glaze*base*depth*(1.-crown);
      float halfLight=smoothstep(.512,.688,shine)*.157;
      lit=mix(lit,bright,halfLight*crown*(.22+.78*day));
      lit=mix(lit,shade,dark*.33);
      float gold=lining*crown*(.054+.258*beam)*(.35+.65*twi)*(1.-cover);
      lit+=bright*gold;
      float alpha=mix(glaze*.382+edge*.459,edge*.64+.345,cover);
      return mix(col,lit,alpha*ceiling*(.84+.16*span)*(1.-occ*.247));
    }

    // 山脊来自各地手绘远景。在山的背光面添一列更近的林带，避开海面和开阔稜线。
    // 树列在环形方位上取整数周期，每簇都有疏密、高矮。太阳落下后仅保留一层剪影。
    vec3 foothills(vec3 col,vec4 plate,vec2 uv,float az,float sky,float span,float px) {
      float y=uv.y,shore=uBasin.x;
      float day=uLight.x,twilight=uLight.z;
      float location=1.-smoothstep(.126,.266,abs(y-uLayout.y));
      if(uWoods.x<=.0||location<.002||sky>.996||span<.01||(shore>.0&&y>=shore))return col;
      float end=shore>.0?min(shore-.011,uLayout.y):uLayout.y;
      float diff=end-plate.a;
      if(diff<.021)return col;
      float alpha=location*span*(1.-sky)*smoothstep(.021,.112,diff);
      vec3 fold=airAt(vec2(az*3.,uLayout.x+.131)).rgb;
      float mist=smoothstep(.386,.792,fold.b+.271*(fold.g-.5));
      float horizon=mix(plate.a,end,clamp(uWoods.y+.31*(fold.b-.5)+.126*(fold.r-.5),.184,.886));
      vec3 clump=airAt(vec2(az*14.,uLayout.y+.197)).rgb;
      float shade=smoothstep(.226,.721,clump.g+.34*(fold.g-.5));
      horizon+=.055*(clump.b-.5)+.031*(clump.g-.5);
      float low=y-horizon;
      float moss=smoothstep(.024,.131,plate.g-.5*(plate.b+plate.r));
      float treeSlope=clamp(.47+.52*moss+.26*(fold.r-.5),.22,1.);
      float grove=az*713.+uLayout.x*69.+clump.r*1.557;
      float tree=floor(grove);
      vec3 k=hash3(vec3(mod(tree,713.),uLayout.y,.341));
      float trunk=abs(fract(grove)-.5);
      float tall=(.0017+.0148*k.b)*(.24+.56*clump.r+.37*fold.r);
      float spruce=clamp(1.-2.*trunk,.0,1.);
      float crown=pow(spruce,mix(.46,1.53,uWoods.z));
      float height=crown*tall*treeSlope+(.0059*k.r-.0026)*clump.g;
      float feather=clamp(.47*px,.00058,.006);
      float wood=smoothstep(-feather,feather,low+height)*(1.-smoothstep(.014,.099,low));
      float deep=smoothstep(-.006,.016,low);
      float grain=airAt(vec2(az*19.,y*4.7+.1*fold.g)).g;
      float light=.671+.298*grain+.115*k.g*(1.-deep)+.126*fold.r;
      float cloud=airAt(vec2(az*2.,y*.827)-uMotion.xy*.63).b;
      float gap=1.-smoothstep(.022,.048,abs(low+.009+.006*(grain-.5)));
      vec3 blue=mix(uHaze,uTop,.336);
      vec3 tint=mix(vec3(.397,.516,.557),vec3(.315,.459,.368),moss);
      tint=mix(tint,vec3(.582,.683,.738),smoothstep(.67,.972,uAir.w)*.66);
      vec3 cool=mix(col,tint*light,.617*day*(1.-.64*twilight));
      vec3 basin=mix(cool,blue,.129+.137*mist);
      float canopy=wood*(.19+.47*treeSlope)*(.12+.84*shade);
      float haze=gap*(.124+.177*cloud)*(.34+.59*mist);
      float power=alpha*uWoods.x*(1.-.67*uAir.z);
      col=mix(col,basin,canopy*power);
      col=mix(col,blue,haze*power);
      return col;
    }

    // 平涂画卷在大屏容易露出等亮的青蓝色块。只压缩最艳的蓝绿和冰面亮部。
    vec3 varnish(vec3 col,float sky,float weather) {
      float lu=dot(col,vec3(.249,.645,.106));
      float high=max(col.r,max(col.g,col.b));
      float blue=max(col.g,col.b)-col.r;
      float cold=smoothstep(.136,.611,blue);
      float pastel=smoothstep(.185,.49,high-min(col.r,min(col.g,col.b)));
      float veil=(.023+.083*pastel+.282*cold)*uLight.x*(1.-.61*uLight.z)*(1.-.53*weather);
      vec3 milk=mix(vec3(lu),uHaze*vec3(1.016,1.,.976),.246+.206*sky);
      col=mix(col,milk,veil);
      float peak=max(col.r,max(col.g,col.b));
      if(peak>.84)col*=(.84+.153*(1.-exp(-6.536*(peak-.84))))/peak;
      return col;
    }

    // 维洛拉夜灯沿实际海湾与原画村落分布。石桥留暗，远堡只亮钟室。
    vec3 harbor(vec3 plate,vec2 uv,float wave) {
      float u=fract(uv.x)*.96;
      float y=.587-uv.y;
      vec2 p=vec2(u,uv.y)*vec2(2021.,778.);
      vec2 grid=vec2(457.*(u+min(y,0.)*.018*(wave-.5)),150.*max(.0,y));
      vec3 section=hash3(vec3(floor(grid.x),0.,.17));
      float homes=max(max(1.-smoothstep(46.,87.,abs(p.x-176.)),1.-smoothstep(28.,66.,abs(p.x-503.))),
        max(1.-smoothstep(45.,99.,abs(p.x-793.)),1.-smoothstep(49.,113.,abs(p.x-1328.))));
      homes=max(homes,max(1.-smoothstep(38.,86.,abs(p.x-1552.)),1.-smoothstep(41.,70.,abs(p.x-1647.))));
      float warm=smoothstep(.2,.32,plate.r-.64*plate.b);
      float houses=(1.-smoothstep(.072,.099,y))*smoothstep(.004,.024,y)*warm*homes;
      float occupied=smoothstep(.724,.795,hash3(vec3(floor(grid),.67)).x);
      float window=1.-smoothstep(.045,.375,length(fract(grid)-.5));
      float shoreLights=(1.-smoothstep(.0009,.0038,abs(y-.006)))*step(.751,section.x);
      float path=smoothstep(-.093,-.014,y)*(1.-smoothstep(-.007,.002,y));
      float streak=path*step(.751,section.x)*smoothstep(.48,.74,wave);
      vec3 tone=mix(vec3(.978,.636,.298),vec3(.949,.811,.601),section.y);
      float tower=1.-smoothstep(.3,2.3,length((p-vec2(793.,386.))*vec2(1.,.62)));
      return tone*(.73*window*occupied*houses+homes*(.412*shoreLights+.298*streak)+.719*tower);
    }

    float reflection(vec3 r,vec3 source,float below) {
      float visible=smoothstep(-.064,.052,source.z)*(1.-smoothstep(.87,.978,-r.z));
      if(visible<.001)return 0.;
      float dotXY=dot(r.xy,source.xy)/max(.001,length(r.xy)*length(source.xy));
      float gloss=clamp(1.-(1.-dotXY)*(99.-68.*below),0.,1.);
      float slope=exp(-3.*abs(max(.0,source.z)+r.z));
      return visible*gloss*(.194+.806*slope);
    }

    vec3 ocean(vec3 col,vec3 r,float az,float below,float wave) {
      float day=uLight.x,night=uLight.y,twi=uLight.z;
      float weather=uAir.z;
      float t=uMotion.z;
      // 日月各沿自己的方位投光，黄昏时两条光路分别隐现。
      // 越接近海平线，反光越细，俯视时逐渐改用水平面坐标。
      vec2 p=vec2(az*16.,17.*r.z+.044*t);
      float glint=airAt(p+.13*wave).g;
      float glitter=smoothstep(.447,.787,.62*glint+.38*wave);
      vec3 cool=mix(vec3(.105,.222,.252),vec3(.025,.061,.115),night);
      float deep=smoothstep(.263,.64,-r.z);
      col=mix(col,mix(cool*1.6,uTop,.42),.15*below+.85*deep);
      if(uBasin.y>.5){
        // 内湾背风，远海在山脚保留亮雾；越接近可游区域，水下深色泥沙越明显。
        float shallows=smoothstep(.003,.245,-r.z);
        vec3 channel=mix(vec3(.029,.083,.147),vec3(.19,.399,.485),day);
        channel+=vec3(.059,.071,.074)*(glint-.465);
        col=mix(col,channel,shallows*(.518+.169*below)*(1.-.64*twi));
      }
      col=mix(col,mix(uHaze,uTop,.612),weather*weather*(.346+.133*below));
      // 低角度只把朝向太阳的海面染成金色，背光水面仍能辨认出原画的浅滩与波峰。
      if(twi>.001){
        float towards=max(.0,dot(r.xy,uSolar.xy));
        towards*=towards;towards*=towards;
        vec3 reflectedColor=mix(vec3(.357,.391,.563),vec3(1.,.627,.327),towards);
        float lum=dot(col,vec3(.24,.61,.15));
        float warm=twi*(.765-.577*deep)*(.304+.696*towards)*(1.-.86*weather);
        col=mix(col,reflectedColor*(.44+.86*lum),warm);
      }
      if(deep>.01)wave=mix(wave,airAt(r.xy*vec2(3.315,4.224)+vec2(.014,-.023)*t).g,deep);
      col+=(wave-.5)*vec3(.039,.071,.089)*(.52+.48*day);
      vec3 tint=mix(vec3(1.,.971,.827),vec3(1.,.612,.182),twi)*reflection(r,uSolar,below);
      if(day<.99)tint+=vec3(.646,.812,1.)*reflection(r,uLuna,below)*uLight.w*(1.-day);
      col+=tint*(.044+.86*glitter)*(1.-.94*weather);
      return col;
    }

    // 云底是一片有世界坐标的海。层间的漂移和方向光刻出云沿，越过山脊时从下方穿过。
    vec3 cloudTide(vec3 col,vec3 r,float az){
      float down=max(0.,-r.z);
      if(r.z>.107)return col;
      float wet=uAir.z,day=uLight.x,twi=uLight.z;
      vec3 source=mix(uLuna,uSolar,day);
      float towards=clamp(dot(r,source),0.,1.);
      vec3 silver=mix(vec3(.132,.223,.361),vec3(1.,.99,.942),day);
      vec3 umber=mix(vec3(.025,.064,.133),vec3(.349,.537,.697),day);
      silver=mix(silver,mix(vec3(.947,.699,.651),vec3(1.,.847,.586),towards),twi);
      umber=mix(umber,vec3(.326,.308,.477),twi*.824);
      // 低角度的薄雾遮住消失线，近处的云间空隙逐层显出深蓝。
      float altitude=clamp((uAtlasEye.z+132.)/2.45,18.,176.);
      vec2 drift=.62*uMotion.xy;
      vec2 uv=(uAtlasEye.xy+r.xy*(34.+altitude)/(.069+down))*.00124-drift;
      vec4 broad=airAt(uv);
      vec2 detail=vec2(.783*uv.x-.62*uv.y,.62*uv.x+.783*uv.y);
      vec3 paint=airAt(detail*3.24+drift*.21+.098*broad.bg).rgb;
      float scale=.49+.452*smoothstep(.17,.69,down);
      float bed=clamp(.8*broad.r+.648*broad.b+.236*scale*(paint.g+paint.b-.98),0.,1.);
      float ridge=smoothstep(.26,.81,bed);
      vec3 base=mix(umber,silver,.066+.496*ridge);
      vec2 close=(uAtlasEye.xy+r.xy*altitude/(.081+down))*.00177-.92*uMotion.xy+.046*paint.br;
      vec4 field=airAt(close);
      vec3 grain=airAt(2.67*close+vec2(-.127,.469)+field.bg*.076).rgb;
      float v=field.r+.245*(field.b-.5)+.13*(grain.r-.5)+.108*scale*(grain.g-.5);
      float wall=airAt(close+source.xy*.048).r;
      float face=clamp(.53+.47*field.b+1.88*(v-wall)+.237*(grain.g-.57),0.,1.);
      float wisps=smoothstep(.366,.697,v);
      float rim=smoothstep(.445,.582,v)*(1.-smoothstep(.57,.784,v));
      float cloud=smoothstep(.462,.578,v);
      vec3 low=mix(base*.926,base,.29+.71*wisps);
      vec3 lit=mix(umber,silver,.28+.58*face+.13*grain.b);
      low+=silver*(.062+.13*towards)*rim;
      low=mix(low,lit,cloud*.984);
      float mist=smoothstep(.032,.31,down);
      vec3 haze=mix(uHaze,low,.265+.64*mist);
      haze=mix(haze,mix(uHaze*.782,low,.63),wet);
      float ends=airAt(vec2(az*2.,.116)-drift).b;
      return mix(col,haze,smoothstep(-.031-.096*ends,.213-.059*ends,down-r.z*.68));
    }

    void main(){
      vec3 r=normalize(vRay);
      float px=max(length(dFdx(r)),length(dFdy(r)));
      float az=atan(r.y,r.x+1e-8)*.159154943+.25;
      vec2 uv=vec2(az+uLayout.x,uLayout.y-asin(clamp(r.z,-1.,1.))*.68);
      bool atlas=uAtlasEye.w>.5;
      vec4 plate=atlas?vec4(0.):vista(uv);
      if(atlas){
        // 旧画卷含虚构建筑、岛屿和对岸。保留日色和云层的色阶，由三维群岛给出地平线。
        float blue=smoothstep(-.033,.72,r.z);
        float low=smoothstep(.02,.29,r.z);
        vec3 clear=mix(vec3(.826,.889,.927),vec3(.354,.641,.892),blue);
        vec2 band=vec2(az*2.,r.z*.97)-uMotion.xy;
        vec4 field=airAt(band);
        vec3 b=airAt(band*3.2+.14*field.br).rgb;
        float crest=field.r+.16*(b.b-.5)+.114*(b.g-.5);
        float cloud=smoothstep(.484,.711,crest)*(1.-low);
        vec3 pearl=mix(vec3(.604,.749,.856),vec3(1.,.982,.925),smoothstep(.54,.864,crest));
        plate=vec4(mix(clear,pearl,cloud*.95),uLayout.y+.057);
      }
      float t=uMotion.z;
      float day=uLight.x,night=uLight.y,twi=uLight.z,thick=uAir.z;
      vec3 col;
      {
        float luma=dot(plate.rgb,vec3(.25,.61,.14));
        float height=plate.a-uv.y;
        float sky=smoothstep(-.027,.044,height),clear=smoothstep(.002,.018,height);
        float span=smoothstep(.01,.177,uv.y)*smoothstep(-.998,-.796,-uv.y);
        if(uVale.y>0. && sky<.999){
          float slope=smoothstep(uVale.x-.021,uVale.x+.107,uv.y)*(1.-smoothstep(uVale.y-.091,uVale.y+.036,uv.y))*(1.-sky);
          // 近处坡尾更暖，远树和山麓的色相差距逐渐合拢，保留林带和田界的明度差。
          vec3 land=mix(plate.rgb,vec3(luma)*vec3(.943,1.01,1.042),.293);
          if(uAir.w>.84){
            float light=smoothstep(.243,.891,luma);
            vec3 snow=mix(vec3(.291,.4,.456),vec3(.964,.943,.877),light);
            land=mix(land,snow,vec3(.927,.86,.996));
          }else if(uAir.w>.5){
            vec3 autumn=mix(vec3(.281,.323,.296),vec3(.955,.738,.46),smoothstep(.243,.926,luma));
            land=mix(land,autumn,.394);
          }
          plate.rgb=mix(plate.rgb,land,slope);
          luma=dot(plate.rgb,vec3(.25,.61,.14));
        }
        float fall=abs(uWind.z),fog=uAir.y;
        float painted=span*sky*smoothstep(.597,.879,plate.r)*smoothstep(.055,.36,r.z);
        float along=max(.0,dot(r,uSolar));
        float broad=along*along;
        float nearSun=pow(along,12.);
        vec3 air=mix(uHaze,uTop,smoothstep(-.113,.73,r.z));
        vec3 daylight=mix(air,plate.rgb*mix(vec3(1.),uTint,.76),span);
        float thin=sky*smoothstep(.132,.551,r.z);
        // 小丘下缘先隐入低空，云上的高光仍留给日照。过渡遵循远景图已有的山脊遮罩。
        float localAir=mix(uVeil.x*(.4+.6*smoothstep(-.251,.024,r.z)),uVeil.y*(1.-.77*painted),sky);
        float zenith=(.18+.16*smoothstep(.08,.267,1.-plate.r))*thin;
        daylight=mix(daylight,air,zenith+localAir*span*(1.-zenith));
        // 山色随季节，热带、冰架、洞穴和海面不会盖上一层假雪。
        if(uVale.y==0. && abs(uAir.w)>.01 && height<.016 && (uBasin.x==0.||uv.y<uBasin.x)) {
          float green=smoothstep(.016,.141,plate.g-min(plate.r,plate.b)-.59*abs(plate.b-plate.r));
          if(uBasin.y>.5){
            // 港湾的树林带着蓝雾，不能像近草地那样按纯绿色挑选。
            // 限定在山腰以下、潮线以上，剔除浅色灰泥、暖屋面与山顶的薄云。
            float slope=smoothstep(.466,.511,uv.y)*(1.-smoothstep(.569,.587,uv.y));
            float haze=(plate.g-plate.r)-.52*(plate.b-plate.g);
            float canopy=smoothstep(.014,.079,haze)*(1.-smoothstep(.573,.691,luma));
            green=max(green,slope*canopy);
          }
          float land=green*(1.-sky)*span;
          vec3 tint=uAir.w<0.?vec3(1.116,1.087,.922):vec3(1.27,.927,.75);
          vec3 season=mix(daylight,daylight*tint,land*.74);
          if(uAir.w>.84)season=mix(daylight,vec3(.662,.759,.827)*(.544+.756*luma),land*.76);
          daylight=mix(daylight,season,clamp(abs(uAir.w)*1.62,0.,1.));
        }
        vec3 silver=vec3(.017,.035,.088)+plate.rgb*vec3(.137,.215,.351)*(.526+.514*luma);
        silver*=.945+.117*uLight.w;
        vec3 moonlit=mix(air,silver,span);
        col=mix(moonlit,daylight,day);
        if(twi>.001) {
          float heat=clamp(.21+.59*broad+.26*nearSun,0.,1.);
          float east=smoothstep(-.08,.08,uSolar.x);
          vec3 horizon=mix(vec3(1.,.529,.232),vec3(1.,.729,.483),east);
          vec3 dusk=mix(vec3(.621,.529,.667),mix(horizon,uHaze,.29),heat);
          vec3 skyline=mix(dusk,uTop,smoothstep(.024,.695,r.z));
          vec3 sunward=mix(vec3(.774,.583,.677),vec3(1.,.828,.558),heat);
          vec3 cloudlight=mix(skyline,sunward,painted*(.38+.39*nearSun));
          vec3 land=plate.rgb*mix(vec3(.543,.501,.632),vec3(.71,.529,.495),heat);
          land+=mix(vec3(.126,.081,.217),uHaze,.28*heat)*(.41+.57*luma);
          col=mix(col,mix(mix(air,land,span),cloudlight,sky),twi*(1.28-.28*twi));
        }
        if(!atlas)col=foothills(col,plate,uv,az,sky,span,px);
        // 雨夜沿用冷色的夜雾，不叠白日的灰。远处先失去反差，再看到近处的云底。
        vec3 gray=air*clamp(.63+.46*luma,.62,1.08);
        col=mix(col,gray,thick*(.53+.34*sky));
        float visible=clear*(1.-.76*painted)*(1.-.972*thick);
        float orb=clear*(1.-.422*painted)*(1.-.977*thick);
        if(night>.001 && r.z>.002) {
          float freedom=smoothstep(.038,.288,r.z);
          col+=firmament(r,px)*visible*night*freedom;
          if(uLayout.w>.5)col+=aurora(r)*visible*night;
          col=moonFace(col,r,px,orb);
        }
        if(uSolar.z>-.15 && r.z>-.13) {
          vec3 gold=mix(vec3(1.,.665,.317),vec3(1.,.979,.912),smoothstep(.047,.394,uSolar.z));
          float haze=smoothstep(-.15,.032,uSolar.z)*(1.-thick);
          float ray=length(r-uSolar);
          // 从外晕到日轮递增，不能先把云边过曝成白色、再把轮心涂成更暗的黄点。
          float corona=.23*nearSun+.56*exp(-33.*ray*ray);
          col=mix(col,gold,corona*haze*(.084+.916*sky));
          col=mix(col,vec3(1.,.957,.752),.693*exp(-212.*ray*ray)*sky*haze);
          float disc=1.-smoothstep(.033-px,.033+px,ray);
          col=mix(col,vec3(1.,1.,.954),disc*orb);
        }
        col=banks(col,r,sky,painted,span);
        if(uWind.y>.0 && uSolar.z>0. && r.z>0.) {
          float d=length(r+uSolar)-.703;
          vec3 spectrum=.65+.35*cos(d*96.+vec3(-1.86,.0,1.73));
          float bow=(1.-smoothstep(.014,.032,abs(d)))*uWind.y*visible;
          col=mix(col,spectrum,bow*.364)+bow*.044;
        }
        if(atlas)col=cloudTide(col,r,az);
        else if(uBasin.x>0. && uv.y>uBasin.x-.184) {
          float sea=smoothstep(.0,.014,uv.y-uBasin.x);
          float wave=airAt(vec2(az*9.+.011*t,r.z*9.-.025*t)).g;
          if(sea>.0)col=mix(col,ocean(col,r,az,smoothstep(.0,.52,-r.z),wave),sea);
          if(uBasin.y>.5 && night>.001)col+=harbor(plate.rgb,uv,wave)*night;
        } else if(r.z<-.184 && uBasin.z>.15) {
          vec2 p=r.xy*vec2(.213,.267)/(.09-r.z)-.5*uMotion.xy;
          vec3 sea=airAt(p).rgb;
          float d=smoothstep(.325,.869,.7*sea.r+.3*sea.b);
          vec3 mist=mix(uHaze*.763,mix(uHaze,vec3(1.),.768*day),d);
          col=mix(col,mist,smoothstep(.184,.814,-r.z)*uBasin.z);
        }
        if(fog>.01||fall>.01) {
          float bank=airAt(vec2(az*2.-uMotion.x,r.z*.841-uMotion.y)).b;
          float ground=exp(-3.45*abs(r.z-.036));
          float dust=(fog*.86+fall*.175)*(.58+.428*bank)*(.37+.66*ground);
          if(fall>.01 && r.z>-.091 && r.z<.465) {
            // 云底的降水随风斜向落在山前。相机附近另由世界坐标中的粒子处理。
            vec3 shaft=airAt(vec2(az*3.+.036*r.z*uWind.x,.102*r.z)-uMotion.xy*.68).rgb;
            float base=smoothstep(-.091,.026,r.z)*(1.-smoothstep(.152,.465,r.z));
            dust+=base*smoothstep(.398,.759,shaft.r)*(.139+.202*shaft.g)*fall;
          }
          dust=clamp(dust,0.,.887);
          col=mix(col,mix(uHaze,uTop,.184),dust);
        }
        col=varnish(col,sky,thick);
      }
      if(uWind.w>0.)col=floor(col*uWind.w+.5)/uWind.w;
      pixel=vec4(clamp(col,0.,1.),1.);
    }
`;

  // 站间、空中和地表有真实群岛。远景原画并不参与它们的天空着色，
  // 切换当地光色时更不能等下一张原画解码，否则车窗会有一帧全空。
  const outsideInfo=Object.freeze({name:'archipelago',loaded:true,procedural:true});
  function worldSky(h){
    return h&&h.info!==outsideInfo?{...h,info:outsideInfo}:h;
  }
  function bindImage(gl,data,b,h) {
    const list=data.textures;
    gl.activeTexture(gl.TEXTURE4);
    const exterior=h.info===outsideInfo;
    const key=exterior?outsideInfo.name:b.name;
    let pair=list.get(key);
    if(pair){
      list.delete(key);
      gl.bindTexture(gl.TEXTURE_2D,pair.land);
      gl.activeTexture(gl.TEXTURE10);
      gl.bindTexture(gl.TEXTURE_2D,pair.ridge);
    } else {
      const create=filter=>{
        const tex=gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D,tex);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
        for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE);
        return tex;
      };
      const land=create(gl.LINEAR_MIPMAP_LINEAR);
      if(exterior)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([218,229,237,255]));
      else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,h.info.im);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.activeTexture(gl.TEXTURE10);
      const ridge=create(gl.LINEAR),line=exterior?new Uint8Array([255]):ridgeLine(h.id);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,line.length,1,0,gl.RED,gl.UNSIGNED_BYTE,line);
      pair={land,ridge};
    }
    list.set(key,pair);
    if(list.size>3) {
      const first=list.keys().next().value,old=list.get(first);
      gl.deleteTexture(old.land);gl.deleteTexture(old.ridge);list.delete(first);
    }
    gl.activeTexture(gl.TEXTURE5);
    if(!data.fields) {
      data.fields=gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D,data.fields);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,N,N,0,gl.RGBA,gl.UNSIGNED_BYTE,weatherMap());
    } else gl.bindTexture(gl.TEXTURE_2D,data.fields);
  }

  // 天球首次可见有时在入场后数帧。把链接放进已有的并行预热队列，
  // 首次绘制仍走原有程序，未使用并行扩展的设备继续按需同步创建。
  const pending=new WeakMap();
  function prelink(gl,enqueue,collect){
    if(bundles.has(gl)||pending.has(gl)||gl.isContextLost())return;
    const pass=enqueue(vertex,fragment);
    pending.set(gl,()=>collect(pass));
    gl.canvas.addEventListener('webglcontextlost',()=>pending.delete(gl),{once:true});
  }
  function draw(gl,o,make) {
    const h=o.horizon;
    if(!h?.info?.loaded||!o.fp)return false;
    let data=bundles.get(gl);
    if(!data) {
      const ready=pending.get(gl);
      pending.delete(gl);
      data={program:ready?ready():make(vertex,fragment),textures:new Map(),drift:0,last:null};
      bundles.set(gl,data);
      gl.canvas.addEventListener('webglcontextlost',()=>bundles.delete(gl),{once:true});
    }
    const p=data.program,u=p.u,c=o.fp,b=profile(h.id),t=o.time||0;
    const s=h.solar||lighting({time:{phase:h.phase}}, {},h.overcast,'summer',h.id).solar;
    // 只积累风带来的增量。开着游戏改风力时，整片云不会按已游玩时长突然平移。
    if(data.last==null||t<data.last)data.drift=t*.00061;
    else data.drift+=(t-data.last)*(.00061+.00176*(s.gust??o.wind??0));
    data.last=t;
    const polar=s.sidereal;
    const deck=shore[h.id]?0:['home','academy','mountain','pasture','garden'].includes(h.id||'home')?.94:.56;
    const offset=h.id==='desert'?.087:h.id==='coffee'||h.id==='jungle'?-.033:0;
    gl.bindVertexArray(null);gl.useProgram(p);
    bindImage(gl,data,b,h);
    gl.uniform1i(u.uImage,4);gl.uniform1i(u.uFields,5);gl.uniform1i(u.uRidge,10);
    gl.uniform4f(u.uView,c.yaw,c.pitch,Math.tan((c.fov||1.15)/2),o.projectionRatio||o.w/o.h);
    const world=PP.SKYLANDS?.globalEye(o);
    gl.uniform4f(u.uAtlasEye,world?.[0]||0,world?.[1]||0,world?.[2]||0,world?1:0);
    gl.uniform4f(u.uLayout,b.m,b.v,0,h.id==='antarctic'?2:b.polar?1:0);
    gl.uniform4f(u.uLight,s.day,s.night,s.twi,s.moonlight);
    gl.uniform4f(u.uWind,o.wind||0,h.rainbow||0,o.rain||-(o.flakes||0),o.posterize||0);
    gl.uniform4f(u.uAir,s.cloud,s.fog,h.overcast||0,s.season);
    gl.uniform4f(u.uBasin,shore[h.id]||0,h.id==='metro'?1:0,deck,offset);
    const drifts=world;
    gl.uniform3f(u.uMotion,data.drift+(drifts?1.2:b.m*2),.17*data.drift+(drifts?4.41:b.v*7),t);
    gl.uniform2f(u.uPole,Math.cos(polar),Math.sin(polar));
    gl.uniform2f(u.uVeil,h.veil?.[0]||0,h.veil?.[1]||0);
    gl.uniform2f(u.uVale,...(farmland[h.id]||noVale));
    gl.uniform3fv(u.uTop,o.skyTop);
    gl.uniform3fv(u.uHaze,o.skyBot);
    gl.uniform3fv(u.uSolar,s.sun);
    gl.uniform3fv(u.uLuna,s.moon);
    gl.uniform3fv(u.uTint,h.tint);
    gl.uniform3fv(u.uWoods,woods[h.id||'home']||[0,0,0]);
    gl.depthMask(false);
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.depthMask(true);
    gl.activeTexture(gl.TEXTURE0);
    return true;
  }

  // 等距小窗的天体用平面投影。月面向光的一侧由日月夹角决定，星点只落到山脊以上。
  function paint(ctx,x,y,w,h,o,yaw) {
    const sky=o.horizon;
    if(!sky?.info?.loaded||!w||!h)return false;
    const b=profile(sky.id),im=sky.info.im;
    const sw=Math.min(im.naturalWidth,im.naturalHeight*w/h);
    const sh=Math.min(im.naturalHeight,im.naturalWidth*h/w);
    const left=(.50+.39*Math.sin(yaw-.55))*(im.naturalWidth-sw),top=(im.naturalHeight-sh)*.35;
    ctx.save();ctx.imageSmoothingEnabled=true;
    ctx.drawImage(im,left,top,sw,sh,x,y,w,h);
    // 等距视角与第一人称共用同一块低空色。雾沿实际的地平线位置铺开，头顶与山脚分开。
    if(sky.veil&&o.skyTop&&o.skyBot){
      const horizon=lerp(.041,.952,clamp((b.v*im.naturalHeight-top)/sh));
      const glow=sky.solar?.day??1;
      const light=sky.veil[1]*glow*.603;
      const low=sky.veil[0]*glow*.69;
      const at=(rgb,k)=>'rgba('+rgb.map(c=>Math.round(clamp(c)*255)).join(',')+','+k+')';
      const air=ctx.createLinearGradient(0,y,0,y+h);
      const roof=o.skyTop,below=o.skyBot;
      air.addColorStop(0,at(roof,light));
      air.addColorStop(horizon,at(below,low));
      air.addColorStop(1,at(below,low*.37));
      ctx.fillStyle=air;ctx.fillRect(x,y,w,h);
    }
    const s=sky.solar||lighting({time:{phase:sky.phase}}, {},sky.overcast,'summer',sky.id).solar;
    const gray=clamp((sky.overcast||0)+.24*s.fog);
    const style=(a,k)=>'rgb('+a.map(v=>Math.round(255*clamp(v*k))).join(',')+')';
    // 原画是晴天的颜色。让晚霞先压住青蓝，再把云底和远岸染暖。
    const shade=clamp(1-s.day+.85*s.twi+.47*gray);
    if(shade>0){
      const g=ctx.createLinearGradient(0,y,0,y+h);
      const warm=s.twi*(1-gray);
      g.addColorStop(0,style(o.skyTop,1.13));
      g.addColorStop(.27,style(mix(mix(o.skyTop,o.skyBot,.5),s.morning?[.87,.63,.68]:[.83,.46,.59],warm),1.12));
      g.addColorStop(.53,style(o.skyBot,1.16));
      g.addColorStop(1,style(mix(o.skyTop,[.32,.254,.508],warm),1.57));
      ctx.globalAlpha=shade;ctx.globalCompositeOperation='multiply';
      ctx.fillStyle=g;ctx.fillRect(x,y,w,h);
      ctx.globalCompositeOperation='source-over';
      ctx.globalAlpha=shade*(.153+.273*s.twi)+gray*.274;
      ctx.fillRect(x,y,w,h);
    }
    const ridge=ridgeLine(sky.id);
    const gap=u=>((ridge[Math.floor((left+u*sw)*ridge.length/im.naturalWidth)]/255)*im.naturalHeight-top)/sh;
    const K=Math.min(w,h)/500,t=o.time||0;
    const clear=(1-gray)*(1-smooth(.52,.93,s.cloud))*(1-s.fog);
    if(s.night>.001&&gray<.97) {
      if(b.polar&&clear>.002){
        // 同一条光带的高低、褶皱和明暗一起沿水平方向走，山口以下不落光。
        ctx.save();ctx.globalCompositeOperation='lighter';
        const line=ridges[sky.id];
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,y+gap(0)*h);
        for(let i=0;i<line.length;i+=2){
          if(line[i]<=left||line[i]>=left+sw)continue;
          ctx.lineTo(x+w*(line[i]-left)/sw,y+h*(line[i+1]-top)/sh);
        }
        ctx.lineTo(x+w,y+h*gap(.999999));ctx.lineTo(x+w,y);ctx.closePath();ctx.clip();
        const south=sky.id==='antarctic',n=176;
        const ribbon=ctx.createLinearGradient(0,0,0,1);
        ribbon.addColorStop(0,'rgba(104,87,202,0)');
        ribbon.addColorStop(.51,south?'rgba(128,100,214,.46)':'rgba(73,175,197,.37)');
        ribbon.addColorStop(.88,south?'rgba(64,193,213,.86)':'rgba(83,230,175,.85)');
        ribbon.addColorStop(1,'rgba(66,187,179,0)');
        ctx.fillStyle=ribbon;
        const power=s.night*clear*.47;
        const wave=u=>u*8.4+t*.074+(south?1.7:0);
        const edge=p=>.241+.064*Math.sin(p+.61*Math.cos(p*1.5))+.023*Math.sin(2.63*p-.149*t);
        let y0=edge(wave(0));
        for(let i=0;i<n;i++){
          const x0=Math.floor(w*i/n),x1=Math.floor(w*(i+1)/n);
          const p=wave((i+.5)/n),y1=edge(wave(x1/w));
          const len=.184+.058*Math.cos(p*1.13)+.018*Math.sin(13*p);
          ctx.globalAlpha=power*(.74+.18*Math.cos(2.9*p)+.08*Math.cos(19*p))*(.8+.2*Math.sin(1.4*p));
          ctx.save();
          ctx.transform(x1-x0,h*(y1-y0),0,h*len,x+x0,y+h*(y0-len));
          ctx.fillRect(0,0,1,1);
          ctx.restore();
          y0=y1;
        }
        ctx.restore();
      }
      if(sky.id==='metro'){
        // 灯的位置随原画一起裁切，水面只留断续的暖色倒影。
        const power=s.night*(1-gray*.88);
        const rows=[[100,258,20],[440,527,14],[732,860,31],[1264,1377,31],[1500,1580,57],[1600,1688,21]];
        for(let i=1;i<=155;i++){
          const [l,r,roof]=rows[i%rows.length];
          const px=l+unit(Math.sin(i*92.61)*16681)*(r-l);
          if(px<left||px>=left+sw)continue;
          const height=unit(Math.sin(i*31.89)*937);
          const ax=x+w*(px-left)/sw,ay=y+h*(456-top)/sh;
          const size=(.8+.96*unit(i*.146))*K;
          ctx.fillStyle=i%3?'#ebaf6c':'#eed8a1';
          ctx.globalAlpha=power*(.34+.45*unit(i*.723));
          ctx.fillRect(ax,ay-(3+height*height*roof)*h/sh,size,.96*K);
          if(i%3)continue;
          for(let j=1;j<=4;j++){
            const tilt=Math.sin(1.04*t+1.17*j+i);
            const glint=j*j*(.7+.81*unit(i*.379))+1.5+4*unit(i*.238+j*.37);
            ctx.globalAlpha=power*(.39+.08*tilt)*(1-j*.18);
            ctx.fillRect(ax+tilt*2*K,ay+glint*h/sh,size*(1.47+.44*tilt),K);
          }
        }
      }
      for(let i=1;clear>.002&&i<176;i++){
        const a=unit(Math.sin(i*17.76)*8807),v=unit(Math.cos(i*8.371)*1711)*.5;
        if(v>gap(a)-.04)continue;
        const pulse=.71+.17*Math.sin(t*.96+i);
        ctx.globalAlpha=clamp(s.night*pulse*clear*(.48+.46*unit(i*.781)));
        ctx.fillStyle=i%5?'#d6e6ff':'#fff0cc';
        const r=(i%9?1.1:1.97)*K;
        ctx.fillRect(x+w*a,y+h*v,r,r);
      }
    }
    function disc(body,lunar) {
      if(body[2]<.001)return;
      const u=.5+.341*(body[0]*Math.cos(yaw+.56)-body[1]*Math.sin(yaw+.56));
      const v=.443-.402*body[2];
      const ax=x+u*w,ay=y+v*h,r=(lunar?16:13)*K;
      const k=(lunar?s.night:s.day)*clear;
      if(k<.002||v>gap(u)+.058)return;
      const halo=ctx.createRadialGradient(ax,ay,.83*r,ax,ay,(lunar?5.7:8.9+5.9*s.twi)*r);
      halo.addColorStop(0,lunar?'rgba(198,217,255,.48)':'rgba(255,246,197,.75)');
      if(!lunar)halo.addColorStop(.41,'rgba(255,171,86,'+(.095+.33*s.twi)+')');
      halo.addColorStop(1,lunar?'rgba(178,194,255,0)':'rgba(255,224,188,0)');
      ctx.globalAlpha=clamp(k*(lunar?s.lunar:1));ctx.fillStyle=halo;ctx.fillRect(x,y,w,h);
      ctx.globalAlpha=k*smooth(-.029,.029,gap(u)-v);
      ctx.translate(ax,ay);
      ctx.fillStyle=lunar?'#344368':'#fffef0';
      ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.fill();
      if(lunar){
        ctx.rotate(-.23);
        if(s.phase>.5)ctx.scale(-1,1);
        ctx.fillStyle='#fff2d3';
        ctx.beginPath();ctx.arc(0,0,r,-Math.PI*.5,Math.PI*.5);
        const edge=1-2*s.lunar;
        if(Math.abs(edge)>.001)ctx.ellipse(0,0,Math.abs(edge)*r,r,0,Math.PI*.5,-Math.PI*.5,edge>0);
        ctx.closePath();ctx.fill();ctx.clip();
        ctx.fillStyle='rgba(154,138,142,.15)';
        for(const [cx,cy,rx,ry] of [[-.43,-.29,.29,.22],[-.171,-.34,.25,.27],[.32,-.16,.171,.245],[.611,.09,.178,.137],[-.17,.36,.18,.119]]){
          ctx.beginPath();ctx.ellipse(cx*r,cy*r,rx*r,ry*r,-.49,0,TAU);ctx.fill();
        }
      }
    }
    disc(s.night>.45?s.moon:s.sun,s.night>.45);
    ctx.restore();
    return true;
  }
  PP.HORIZON={profile,worldSky,prepare,lighting,airLight,siteLight,surfaceSeason,coverLevel,paperLight,outerLight,skyBetween,moonPhase,paint,draw,prelink};
})();
