// 五处腹地的共用工场。桌子、值勤人、玩家站位与地图都用同一张平面。
// 由线程载入的部分只依赖地形。收成、流通和劳作永远跟随存档的真实仓账。
(function craftyards(){
  'use strict';
  const P=window.PP,C=P.COVE,M=P.g3.MAT;
  const {step,beam,board,post,mix,screen,coin}=P.QUARTER.kit;
  const {cos,sin,PI,min,max,hypot,atan2,abs,round,floor}=Math,T=2*PI,K=2.83/1.155;
  const ink='#51372d',alder='#976441',oak='#774e36',bark='#644537',elm='#be8754',walnut='#856142',
    iron='#504c49',brass='#886b55',seaIron='#5d706c',rubbed='#a28a69',slate='#697577',grain='#d79f51',flax='#e3c282',cream='#ecdebe',
    red='#934536',rust='#ac5941',pine='#416455',fern='#68774d',leaf='#99a956',pond='#517580',aqua='#6b978d',sky='#91b2ac',
    brick='#945840',dust='#a98d77',soot='#413f41',honey='#c38333';
  const bench=7570;
  const districts={
    farm:[20.7,40.88,0,'麦田谷仓','Paolo e Clara',['farmer','reaper']],
    garden:[27.13,39.94,PI,'菜圃水槽','Rosa',['tiller']],
    pasture:[19.46,41.87,0,'挤奶棚外','Pietro e Alma',['herder','dairy']],
    orchard:[22.553,36.887,PI/2,'蜂箱与果筐','Mira ed Emilio',['keeper','grower']],
    forest:[20.364,34.515,PI,'轮伐林窑','Silvio e Teresa',['coppice','charcoal']]
  };
  // 道旁的铺石和棚底石共用同一张磨痕。离线几何和实时绘制都保留两组七位干湿值。
  const tone7=v=>round(127*max(0,min(1,v)));
  const treadInk=(dry,damp)=>-982-(tone7(dry)+128*tone7(damp))/16384;
  function forecourt(world,a,i){
    const [,,,nm,sign,ids]=a,[u,v,angle]=P.COUNTRY3D?.stalls?.[world]||a,dx=cos(angle),dy=sin(angle);
    const uv=(x,y)=>[u+dy*x+dx*y,v-dx*x+dy*y];
    // 站在前角，能从桌前抬手。横距按实际草帽、袖口和随身器具定，移步与交班走同一条线。
    const duty={
      farm:[[1.693,.124,.951],[-1.676,.152,1.015]],
      garden:[[1.613,.136,1.128]],
      pasture:[[1.674,.117,.973],[-1.622,.189,.976]],
      orchard:[[1.641,.162,.929],[-1.532,.147,1.028]],
      // 取柴侧给倒木和菌群留边，面对薪架。东侧炉工仍沿背风沿退开，不占门前的取炭处。
      forest:[[.742,1.857,-.343],[-2.041,-1.177,2.077]]
    }[world];
    const work=Object.fromEntries(ids.map((id,j)=>{
      const [x,y,a]=duty[j];
      return [id,{x,y,yaw:world==='forest'?a:angle+Math.sign(x)*a}];
    }));
    // 与 TOWNLIFE.jobPoint 对齐。小步取放和交班走到外沿时，脚下都是这条磨短的草径。
    // 炉口的外角从直路上斜让出一只鞋。退到尽头时宽兜帽也要让过回身的人，
    // 所以把最后半步与草地避让线、员工实站位共用一组控制点。
    const turn=work.coppice?{from:1.17,to:1.887,across:-.073,along:.079}:null;
    const relief=(id,d)=>{
      const j=work[id];
      if(!turn||id!=='coppice'||d<=turn.from)return uv(j.x,j.y+d);
      const a=min(1,(d-turn.from)/(turn.to-turn.from)),t=a*a*(3-2*a);
      return uv(j.x+turn.across*t,j.y+d+turn.along*t);
    };
    const branches=turn?[0,turn.from].map(lo=>{
      const tx=turn.across,ty=turn.to+turn.along-lo;
      return [work.coppice.x,work.coppice.y+lo,tx,ty,1/(tx*tx+ty*ty)];
    }):null;
    const apron=world==='forest'?[-2.76,2.779]:[0,3.757];
    const paths=Object.values(work).map(({x,y})=>[x,y-.257,y+1.91]);
    if(turn){
      // 窑口另一侧同样有人来取炭。踏实的是站定处和从草坡转进来的一小步，
      // 不给整圈林地开沟。冬果的根与两侧草叶伸展都从实际落脚点量起。
      const tx=.396,ty=.228;
      branches.push([apron[0],apron[1],tx,ty,1/(tx*tx+ty*ty)]);
    }else{
      // 来取物的人也踏出一小段路，窄的磨损带从站定处延续到回身的半步。
      paths.push([apron[0],apron[1]-.178,apron[1]+.302]);
    }
    function workGap(a,b){
      const X=(a-u)*dy-(b-v)*dx,Y=(a-u)*dx+(b-v)*dy;
      let nearest=Infinity;
      for(const [x,lo,hi] of paths)nearest=Math.min(nearest,(X-x)**2+Math.max(0,lo-Y,Y-hi)**2);
      if(branches)for(const [x,y,tx,ty,q] of branches){
        const a=X-x,b=Y-y,k=min(1,max(0,(a*tx+b*ty)*q));
        nearest=min(nearest,(a-k*tx)**2+(b-k*ty)**2);
      }
      return Math.sqrt(nearest);
    }
    // 伏在土里的短秸和硬片石沿着同样的脚步磨低。取物件边缘到脚步的距离，
    // 让鞋底前后的实面都能平落；站位之间保留有起伏的碎石和草色。
    const tread=(a,b,r=0)=>{
      const d=(workGap(a,b)-r-.636)/.621,t=min(1,max(0,d));
      return 1-t*t*(3-2*t);
    };
    // 炭窑的劈柴架靠近右肩。从斜侧取炭，转向出口时给身旁人的兜帽留出距离。
    // 让直立的矮个旅客也能看清人脸。停在伸手可及范围内，瞄向水盆、小木桶、蜂箱和谷筛实面。
    const stand=uv(...apron);
    // 看秤盘、长柄杓、乳袋、蜂箱提梁和窑口。让肩后的方向也穿过器物中心。
    // 林窑沿坡纵向抬高，口缘相对地面是 1.174 倍的器身截面高。
    const [dx0,dy0,targetHeight]={
      farm:[.236,.168,5.642],garden:[.287,.128,4.534],pasture:[-.143,-.024,5.327],
      orchard:[.105,.024,4.021],forest:[.08,.025,3.579*1.174]
    }[world];
    return {id:'post-'+world,world,pk:bench+i,worker:true,regional:true,nm,sign,ids,u,v,uv,work,workGap,tread,relief,
      // 到站后根据主角真实眼高朝台板或窑肩看，保留旧手记对俯仰值的读取。
      targetHeight,get counterFace(){return [...uv(dx0,dy0),this.z+targetHeight];},
      get z(){return P.DEST.walkZ(world,u,v);},stand,yaw:atan2(v-stand[1],u-stand[0]),pitch:world==='forest'?-.491:-.506};
  }
  const posts=Object.entries(districts).map(([k,v],i)=>forecourt(k,v,i));
  const district=k=>posts.find(p=>p.world===k);
  const cityWork={
    netter:[41.818,27.767,-.214,42.043,30.911,-1.309],
    boatwright:[36.821,19.85,.119,36.631,23.231,-1.178],
    // 取水人站在泉眼东侧对着水嘴，西侧留出从巷口望向门槛的视线。
    // 来客站在石道朝向井口的一侧，让开倒壶的弧线。向内转一小步仍保留原来的操作距离。
    spring:[-7.608,22.599,2.023,-4.83,22.909,3.732],
    miller:[9.168,22.919,1.19,12.706,23.099,3.142],
    // 木匠放刨时，刀背从自己右侧划过。客人与放线尺外肩对齐，避开握柄。
    builder:[52.237,4.209,-1.181,54.282,6.147,-2.225]
  };
  // 锯制木桌的穿榫、束腰与托板。留出腿脚，侧面能看见斜撑。
  function trestle(m,f,y,pigment){
    for(const d of [-1,1]){
      const x=.473*d;
      beam(m,f,[1.024*x,y,-.127],[.857*x,y,2.51],.078,oak,M.plank,6);
      beam(m,f,[x*.976,y,.846],[.156*d,y,2.28],.047,alder);
      beam(m,f,[1.015*x,y,.186],[1.005*x,y,.41],.092,iron,M.metal,6);
      board(m,f,.86*x-.074,y-.096,2.124,.86*x+.074,y+.096,2.38,pigment);
      post(m,f,.878*x,y+.086,2.19,.156,.031,.032,elm,M.plank,4);
      board(m,f,x-.053,y-.05,1.081,x+.053,y+.05,1.417,elm);
    }
    board(m,f,-.527,y-.059,2.3,.527,y+.055,2.522,oak);
  }
  function apron(m,f,x,X,k,pigment){
    const fold=(t,y,z,a=0)=>f(x+t*(X-x),y+(.5+.5*sin(t*22))*.012,z+a*sin(6.75*t));
    for(let i=0;i<10;i++){
      const a=i*.1,b=a+.1;
      const front=t=>fold(t,.491,2.06,.054);
      m.quad(fold(a,-.284,2.803),fold(b,-.284,2.803),fold(b,.476,2.804),fold(a,.476,2.804),cream,M.cloth);
      m.quad(fold(a,.476,2.804),fold(b,.476,2.804),front(b),front(a),i%2?cream:'#e7d4af',M.cloth);
      m.quad(front(a),front(b),fold(b,.489,2.003,.054),fold(a,.489,2.003,.054),pigment,M.cloth);
      m.tri(fold(a,.498,2.007,.054),fold(b,.498,2.007,.054),fold((a+b)/2,.498,1.856,.054),cream,M.cloth);
      if((i+k)%2===0)
        beam(m,f,[x+a*(X-x),-.27,2.817],[x+a*(X-x),.437,2.817],.007,pigment,M.cloth);
    }
  }
  // 逐板合箍的橡木盆。内沿略低，是否有水或原乳由当前仓账决定。
  function tub(m,f,x,y,z,r,H,n=12,c=elm){
    post(m,f,x,y,z,H*.936,r*.806,r*.966,oak,M.plank,n,false);
    post(m,f,x,y,z+.084,.041,r*.84,r*.836,bark,M.plank,n);
    for(let j=0;j<n;j++){
      const a=j*T/n,b=(j+.956)*T/n;
      const edge=(t,u,h)=>f(x+cos(t)*r*u,y+sin(t)*r*u,z+h*H);
      const h=1+.018*(coin(j,1)-.489);
      m.quad(edge(a,.838,0),edge(b,.838,0),edge(b,1,h),edge(a,1,h),mix(c,alder,coin(9,j)*.713),M.plank);
      m.quad(edge(a,1,h),edge(b,1,h),edge(b,.903,h),edge(a,.903,h),flax,M.plank);
      m.quad(edge(a,.905,h),edge(b,.905,h),edge(b,.796,.088),edge(a,.796,.088),oak,M.plank);
    }
    for(const a of [.15,.79]){
      const R=r*(.855+a*.163);
      post(m,f,x,y,z+H*a,.079,R,R+.004,iron,M.metal,n,false);
    }
  }
  // 石料逐块找平。灯下能看见窄砂浆线和叠砌的折角，台面另做压顶与滴水边。
  function quarried(m,f,x,X,y,Y,z,Z,c,seed,arris=.036){
    const corner=(j,s,h,q)=>{
      const t=j%8,lo=t===0||t>4,back=t<3||t===7;
      const R=arris*(.82+.26*coin(seed,t)),edge=(t===0||t===1||t===4||t===5);
      const r=s+(edge?R:0),k=s+(!edge?R:0);
      return f(lo?x+r:X-r,back?y+k:Y-k,h+q*(coin(t,seed+12)-.5));
    };
    const mid=mix(c,slate,.091+.084*coin(11,seed)),wash=mix(c,flax,.143);
    const low=i=>corner(i,.012,z,.034),belt=i=>corner(i,.004,Z-.059,.041),top=i=>corner(i,.021,Z,.009);
    for(let i=0;i<8;i++){
      m.quad(low(i),low(i+1),belt(i+1),belt(i),i%2?mid:mix(mid,slate,.117),M.rock);
      m.quad(belt(i),belt(i+1),top(i+1),top(i),wash,M.rock);
      m.tri(top(i),top(i+1),f((x+X)/2,(y+Y)/2,Z+.002),c,M.rock);
      m.tri(low(i+1),low(i),f((x+X)/2,(y+Y)/2,z),mid,M.rock);
    }
  }
  function rinsingStand(m,f){
    // 水泵座头下的连通矮墙与两跺厚石。前脸留空过腿，泼下的水顺着槽首石流到脚边。
    const chalk='#b1a486',damp='#777963';
    for(const side of [-1,1]){
      const l=side<0?-.564:.224;
      quarried(m,f,l-.024,l+.365,-.462,.451,-.115,.267,damp,side+7);
      board(m,f,l+.031,-.411,.184,l+.309,.379,2.416,'#655d4f',M.rock);
      for(let k=0;k<4;k++){
        const z=.24+.535*k,x=l+.012*cos(4.213*k);
        const front=.419+.026*sin(k*3.15+side);
        quarried(m,f,x,x+.348,-.442,front,z,z+.524,mix(damp,chalk,.287+.193*k),k+5*side);
      }
    }
    quarried(m,f,-.613,.614,-.468,.475,2.321,2.797,chalk,73,.054);
    for(let i=0;i<6;i++){
      const x=.266-.115*i;
      board(m,f,x-.052,-.401,.328,x+.052,.361,.483,i%2?alder:oak);
    }
    for(const y of [-.299,.304])board(m,f,-.315,y-.038,.222,.342,y+.032,.362,bark);
    // 槽口有收进的磨圆内壁，老泵下方的青斑只沿最高水线和潮湿下缘分布。
    const rim=(a,r,h)=>f(.142+cos(a*T/18)*r,.016+sin(a*T/18)*r,h);
    for(let i=0;i<18;i++){
      const band=(r,z,R,Z,c)=>m.quad(rim(i,r,z),rim(i+1,r,z),rim(i+1,R,Z),rim(i,R,Z),c,M.rock);
      const age=coin(i,4),face=mix('#917f69',chalk,.427+.211*age);
      band(.342,2.755,.383,2.908,mix(damp,face,.443));
      band(.383,2.908,.431,3.373,face);
      band(.431,3.373,.429,3.459,mix(face,cream,.211));
      band(.429,3.459,.397,3.493,mix(chalk,cream,.341));
      band(.397,3.493,.384,3.421,chalk);
      band(.384,3.421,.358,2.947,mix(damp,slate,.297));
      m.tri(rim(i,.358,2.947),rim(i+1,.358,2.947),f(.142,.016,2.927),damp,M.rock);
    }
    pump(m,f);
  }
  function sieveRack(m,f){
    // 一只浇软后弯成圈的木筛悬在穿榫轨上，分拣出来的谷粒留在台面另一只盆中。
    for(const s of [-1,1]){
      beam(m,f,[s*.456,-.37,1.09],[s*.456,.384,1.115],.049,oak);
      beam(m,f,[s*.394,.297,1.38],[s*.518,.297,1.106],.028,alder);
      board(m,f,.396*s-.06,-.368,1.113,.396*s+.057,.379,1.257,walnut);
      board(m,f,.162*s-.185,-.313,.311,.162*s+.185,.344,.398,alder);
    }
    for(const d of [-1,1])board(m,f,-.51,.296*d-.038,.248,.51,.296*d+.038,.343,bark);
    const hoop=(i,r,h)=>f(r*cos(i*T/18),.031+r*sin(i*T/18),h);
    for(let i=0;i<18;i++){
      const side=(r,z,R,Z,c)=>m.quad(hoop(i,r,z),hoop(i+1,r,z),hoop(i+1,R,Z),hoop(i,R,Z),c,M.plank);
      side(.354,1.241,.389,1.611,i===5?alder:elm);
      side(.389,1.611,.367,1.636,flax);
      side(.367,1.636,.339,1.253,walnut);
      side(.358,1.304,.362,1.361,bark);
      side(.38,1.492,.388,1.532,alder);
    }
    for(const i of [-5,-4,-3,-2,-1,0,1,2,3,4,5]){
      const u=i*.058,v=Math.sqrt(.35*.35-u*u);
      for(let z=0;z<2;z++){
        const p=(a,b)=>z?f(a,b+.031,1.283):f(b,a+.031,1.276);
        m.quad(p(u-.011,-v),p(u+.011,-v),p(u+.011,v),p(u-.011,v),z?flax:oak,M.cloth);
      }
    }
    for(let i=0;i<4;i++)beam(m,f,[.025,.403,1.34+.078*i],[.111,.392,1.362+.078*i],.012,flax,M.cloth);
  }
  function milkCart(m,f){
    // 乳车停在遮荫棚下。轴在蛋篮板下，轮圈实测落地。撑脚与闸木收住车身。
    const y=-.029,H=.894;
    beam(m,f,[-.612,y,H],[.612,y,H],.083,bark,M.plank,9);
    for(const s of [-1,1]){
      const at=(i,r,x)=>f(x*s,y+r*cos(i*T/18),H+r*K*sin(i*T/18));
      const rail=(i,r,x,R,X,c,mat=M.plank)=>m.quad(at(i,r,x),at(i+1,r,x),at(i+1,R,X),at(i,R,X),c,mat);
      for(let i=0;i<18;i++){
        const c=coin(i,13)>.41?elm:alder;
        rail(i,.373,.496,.373,.577,iron,M.metal);
        rail(i,.373,.577,.359,.579,'#716554',M.metal);
        rail(i,.359,.579,.302,.574,c);
        rail(i,.302,.574,.302,.495,walnut);
        rail(i,.302,.495,.373,.496,oak);
      }
      for(let i=0;i<9;i++){
        const angle=T*i/9;
        beam(m,f,[s*.534,y,H],[s*.539,y+.318*cos(angle),H+.318*K*sin(angle)],.022,i%2?oak:elm);
      }
      beam(m,f,[s*.47,y,H],[s*.59,y,H],.117,alder,M.plank,9);
      beam(m,f,[s*.578,y,H],[s*.606,y,H],.091,iron,M.metal,9);
      beam(m,f,[s*.6,y,H],[s*.619,y,H],.043,iron,M.metal,8);
      const x=.424*s;
      board(m,f,x-.047,-.416,.824,x+.047,.418,1.102,oak);
      for(const d of [-1,1])board(m,f,x-.049,.33*d-.052,.987,x+.049,.33*d+.052,2.616,d<0?walnut:alder);
      beam(m,f,[x,-.313,1.122],[x,.324,2.47],.038,elm);
      board(m,f,x-.063,.321,-.067,x+.063,.407,.931,walnut);
      board(m,f,x-.067,.307,.017,x+.063,.426,.166,iron,M.metal);
      board(m,f,x-.041,-.346,1.841,x+.041,.346,1.997,oak);
      board(m,f,x-.084,-.391,2.305,x+.084,.374,2.589,oak);
      post(m,f,x,.329,2.017,.142,.081,.079,seaIron,M.metal,8);
      beam(m,f,[x,.298,1.977],[x,.32,2.251],.034,flax,M.cloth,6);
      // 折起的推柄用皮箍扣在后立柱上。前侧敞开，能从踏板上提取蛋篮。
      beam(m,f,[.429*s,-.371,2.161],[.547*s,-.428,4.767],.045,alder,M.plank,7);
      for(const a of [3.63,3.703])beam(m,f,[.367*s,-.411,a],[.522*s,-.413,a-.027],.038,rust,M.cloth,6);
    }
    for(const a of [.929,2.269]){
      board(m,f,-.501,-.408,a-.124,.494,-.308,a+.258,walnut);
      if(a<1)continue;
      board(m,f,-.501,.303,a-.124,.493,.391,a+.258,pond);
    }
    beam(m,f,[-.567,-.427,4.734],[.568,-.427,4.734],.048,oak,M.plank,8);
    for(let j=-3;j<4;j++)beam(m,f,[j*.07-.034,-.427,4.734],[j*.07+.032,-.427,4.734],.058,j%2?elm:alder,M.plank,8);
  }
  function skepWall(m,f){
    // 迎蜜蜂的一边敞开。蜂龛的背风面实砌承重，前方给蜜蜂与果筐留净空。
    const frost='#aa8660';
    for(let i=0;i<4;i++){
      const z=.514*i;
      for(let k=0;k<2;k++){
        const a=(i%2?.13:-.18);
        quarried(m,f,k?a:-.559,k?.569:a,-.484,-.233,z-.027,z+.483,mix('#82604a',frost,.186*coin(k,i)+.142*i),i*4+k);
      }
    }
    board(m,f,-.496,-.448,.016,.49,-.254,2.372,'#745341',M.rock);
    // 背板两道活动百叶。紧固销不从后侧板材悬出。
    const left=-.156,right=.569;
    for(const x of [left,right]){
      board(m,f,x-.044,-.464,2.768,x+.044,-.378,4.826,oak);
      board(m,f,x-.048,-.477,3.967,x+.048,-.372,4.075,walnut);
    }
    for(let j=0;j<7;j++){
      const z=2.918+j*.236;
      board(m,f,left,-.425,z,right,-.381,z+.176,mix(alder,elm,.19+.42*coin(j,59)));
      m.quad(f(left,-.431,z+.174),f(right,-.431,z+.174),f(right,-.381,z+.208),f(left,-.381,z+.208),elm,M.plank);
    }
    for(const s of [-1,1]){
      const a=.202+s*.392,b=.202+s*.018;
      beam(m,f,[a,-.458,4.581],[b,-.458,4.938],.041,bark);
      beam(m,f,[a,-.361,4.578],[b,-.361,4.938],.042,alder);
      board(m,f,a-.02,-.478,4.361,a+.022,-.348,4.59,oak);
      m.quad(f(a,-.478,4.632),f(a,-.291,4.619),f(.202,-.291,4.994),f(.202,-.478,5.018),s<0?walnut:oak,M.plank);
    }
    beam(m,f,[.196,-.476,4.995],[.196,-.299,4.994],.037,elm,M.plank,6);
    // 薄木箱靠里，台下只留浅格，不与架后当班人的腿相穿。
    for(let i=-2;i<=2;i++)board(m,f,i*.206-.007,-.188,.989,i*.206+.007,.193,1.573,i%2?alder:elm);
    for(const a of [1.002,1.364])board(m,f,-.426,.172,a,.426,.216,a+.065,alder);
  }
  // 摊前一眼可辨是称谷、晾滤乳、护蜂还是提水。按摊位背梁的位置挂，每件都在桌板正上方。
  function fittings(m,f,id){
    const bar=(a,b,r,c=oak,mat=M.plank,n=6)=>beam(m,f,a,b,r,c,mat,n);
    const stem=(x,y,z,h,r,s,c,mat=M.plank,n=8,cap=true)=>post(m,f,x,y,z,h,r,s,c,mat,n,cap);
    const metal=(a,b,r,c=iron,n=7)=>bar(a,b,r,c,M.metal,n);
    const chord=(a,b,r=.01)=>bar(a,b,r,ink,M.cloth,4);
    const eye=(x,y,z,r,c)=>{
      const q=i=>[x+r*cos(i*T/11),y,z+r*K*sin(i*T/11)];
      for(let i=0;i<11;i++)metal(q(i),q(i+1),.013,c,4);
    };
    if(id==='farm'){
      // 固定上梁和刀口，中间指针垂直。两只铜盘的三根绳子各自落在卷边眼上。
      bar([-.481,-.416,8.074],[.489,-.416,8.074],.07,alder);
      bar([0,-.416,8.059],[0,.225,8.059],.048,oak);
      bar([0,-.387,8.802],[0,.104,8.072],.039,elm);
      bar([0,-.424,8.791],[0,-.424,7.964],.046,oak);
      metal([0,.174,8.059],[0,.174,7.694],.023);
      eye(0,.174,7.611,.057,rubbed);
      const y=.168,H=7.171;
      for(const flip of [-1,1]){
        const x=.334*flip;
        metal([flip*.064,y-.026,H-.075],[0,y-.026,7.515],.016);
        metal([0,y,H+.011],[x*.762,y,H-.19],.032,seaIron);
        metal([x*.762,y,H-.19],[x,y,H-.097],.024);
        eye(x,y,H-.154,.036,rubbed);
        const at=(a,r,z)=>[x+r*cos(T*a),y+r*sin(T*a),z];
        for(let i=0;i<3;i++)chord([x,y,H-.213],at(i/3+.073,.199,5.756),.009);
        const rim=(i,r,z)=>f(...at(i/12,r,z));
        for(let i=0;i<12;i++){
          const strip=(r,h,R,H,tone)=>m.quad(rim(i,r,h),rim(i+1,r,h),rim(i+1,R,H),rim(i,R,H),tone,M.metal);
          strip(.096,5.576,.189,5.689,'#765544');
          strip(.189,5.689,.205,5.751,brass);
          strip(.205,5.751,.196,5.774,rubbed);
          m.tri(rim(i,.096,5.576),rim(i+1,.096,5.576),f(x,y,5.566),elm,M.metal);
        }
      }
      metal([0,.092,H],[0,.256,H],.058);
      metal([0,.239,H],[0,.239,H+.543],.011,'#ad5044',5);
      return;
    }
    if(id==='orchard'){
      // 背风蜂龛的短挑檐。横撑从背梁外侧发出，雨水沿条板落到蜂口之前。
      for(const s of [-1,1]){
        const x=.384*s;
        bar([x,-.416,6.746],[x,.502,6.211],.047,walnut);
        bar([x,-.416,5.355],[x,.307,6.329],.032,elm);
        metal([x,-.461,6.665],[x,-.326,6.665],.037,iron);
      }
      for(let j=0;j<9;j++){
        const x=-.542+.119*j,y=.544+.023*sin(j*2.1);
        const r=(s,h,b=0)=>f(x+s,h,6.608-.574*h+b);
        const color=mix(fern,bark,.09+.41*coin(j,13));
        m.quad(r(0,-.34),r(.121,-.34),r(.121,y),r(0,y),oak,M.plank);
        m.quad(r(0,y,.087),r(.121,y,.092),r(.121,-.347,.098),r(0,-.347,.089),color,M.plank);
        m.quad(r(0,y),r(.121,y),r(.121,y,.092),r(0,y,.087),alder,M.plank);
        for(const [k,tone]of [[0,j===0?oak:bark],[.121,j===8?oak:bark]]){
          m.quad(r(k,-.347),r(k,y),r(k,y,.092),r(k,-.347,.097),tone,M.plank);
        }
        bar([x,-.329,6.899],[x,y,6.692-.574*y],.016,mix(color,fern,.39),M.metal,5);
      }
      bar([-.553,.453,6.139],[.55,.453,6.139],.042,oak,M.plank,8);
      bar([-.576,-.389,6.794],[.57,-.389,6.794],.063,walnut);
      return;
    }
    if(id==='pasture'){
      // 一只双层滤乳布袋，扎口处压出窄褶，沥乳的开口正对着木桶中心。
      const x=-.213,y=-.024;
      bar([-.446,-.417,7.219],[.435,-.417,7.219],.078,alder);
      bar([x,-.433,7.274],[x,.161,7.274],.048,elm);
      bar([x,-.416,6.537],[x,.051,7.238],.035,oak);
      bar([x,-.41,6.508],[-.384,-.413,6.508],.035,oak);
      eye(x,y,7.029,.092,iron);
      const wall=[[.032,4.791],[.151,4.928],[.207,5.229],[.196,5.525],[.135,5.968],[.062,6.342],[.043,6.51],[.09,6.696]];
      const ring=(i,j)=>{
        const a=i*T/18,r=wall[j][0]*(1+(.033+.019*j)*sin(5*a+.71*j)+.03*cos(a*3));
        return f(x+r*cos(a),y+r*sin(a),wall[j][1]+.014*sin(a*7+j));
      };
      for(let i=0;i<18;i++){
        for(let j=0;j<wall.length-1;j++){
          const c=j===4||j===0?'#719395':i%6===4?'#cebea0':cream;
          m.quad(ring(i,j),ring(i+1,j),ring(i+1,j+1),ring(i,j+1),c,M.cloth);
        }
        m.tri(ring(i+1,0),ring(i,0),f(x,y,4.76),cream,M.cloth);
        m.tri(ring(i,7),ring(i+1,7),f(x,y,6.649),alder,M.cloth);
      }
      stem(x,y,6.343,.121,.069,.071,flax,M.cloth);
      for(const s of [-1,1])chord([x+.056*s,y,6.407],[x+.027*s,y,6.836],.014);
      return;
    }
    // 水槽边用木杓分水。长柄上系住穿销，杓身挂在压杆另一边。
    const x=.401,y=.036;
    bar([x,-.418,6.571],[.425,-.418,6.571],.041,oak);
    metal([x,-.43,6.57],[x,.092,6.57],.016);
    metal([x,.092,6.57],[x,.104,6.672],.019,seaIron);
    eye(x,y,6.444,.057,brass);
    bar([x,y,6.337],[x-.106,y,4.591],.035,elm,M.plank,9);
    for(let j=0;j<3;j++)bar([x-.016,y,6.16-.061*j],[x-.018,y,6.11-.061*j],.041,j===1?fern:flax,M.cloth);
    const at=(i,r,h)=>f(x-.114+r*cos(T*i/16),y+h,4.534+K*r*sin(T*i/16));
    for(let i=0;i<16;i++){
      const lathe=(r,h,R,H,c,mat=M.plank)=>m.quad(at(i,r,h),at(i+1,r,h),at(i+1,R,H),at(i,R,H),c,mat);
      lathe(.077,0,.153,.125,i%2?elm:alder);
      lathe(.153,.125,.181,.214,alder);
      lathe(.181,.214,.172,.244,brass,M.metal);
      lathe(.172,.244,.159,.228,flax);
      lathe(.159,.228,.138,.139,elm);
      lathe(.138,.139,.065,.026,oak);
      m.tri(at(i,.077,0),at(i+1,.077,0),f(x-.114,y,4.534),alder,M.plank);
      m.tri(at(i,.065,.026),at(i+1,.065,.026),f(x-.114,y+.02,4.534),oak,M.plank);
    }
  }
  function table(m,f,id){
    const orchard=id==='orchard',farm=id==='farm',dairy=id==='pasture';
    const color=orchard?rust:farm?pine:pond;
    if(id==='garden'){rinsingStand(m,f);return;}
    if(dairy)milkCart(m,f);
    else{
      trestle(m,f,-.342,color);trestle(m,f,.342,color);
      for(const q of [-1,1]){
        board(m,f,q*.48-.038,-.389,2.181,q*.48+.038,.398,2.573,alder);
        if(orchard)beam(m,f,[q*.464,-.337,.864],[q*.452,.336,.863],.047,oak);
      }
      if(farm)sieveRack(m,f);
      if(orchard)skepWall(m,f);
    }
    const n=dairy?3:farm?4:5;
    for(let i=0;i<n;i++){
      const back=-.481+i*.958/n;
      board(m,f,-.615-coin(i)*.01,back,2.527,.612+coin(1,i)*.012,back+.958/n-.011,2.79,
        mix(elm,alder,.184+.641*coin(3,i)));
      for(const q of [-1,1]){
        post(m,f,q*.492,back+.382/n,2.788,.018,.017,.014,iron,M.metal,6);
      }
    }
    if(!dairy)board(m,f,-.569,.35,2.16,.572,.406,2.519,color);
    if(orchard||dairy){
      for(let i=0;i<3;i++)board(m,f,-.481,i*.217-.319,.907,.481,i*.217-.118,.99,i===1?elm:alder);
    }
    if(orchard){apron(m,f,-.55,-.147,1,rust);skep(m,f);}
    if(dairy){apron(m,f,.103,.535,0,pond);tub(m,f,-.241,-.031,2.79,.308,.982);}
    if(farm){
      // 谷筛支架。手边横杆放收割时要用的细麻绳，另一头搭晾晒的秸秆。
      for(const x of [-.564,.564]){
        post(m,f,x,-.409,2.721,1.272,.045,.043,alder);
        post(m,f,x,-.409,3.942,.138,.057,.043,brass,M.metal);
      }
      beam(m,f,[-.615,-.409,3.814],[.615,-.409,3.814],.042,oak,M.plank,8);
      for(let j=0;j<5;j++)beam(m,f,[-.487+j*.037,-.409,3.821],[-.463+j*.037,-.409,3.821],.061,flax,M.cloth,6);
    }
  }
  function pump(m,f){
    // 带配重的水槽摆臂。没有电动马达，压柄的转轴与把手共轴。
    const x=-.41,y=-.126;
    post(m,f,x,y,2.741,.306,.173,.132,iron,M.metal,10);
    post(m,f,x,y,2.974,1.864,.112,.096,pine,M.metal,12);
    for(const a of [3.107,4.286,4.571]){
      post(m,f,x,y,a,.086,.131,.143,a<4?seaIron:brass,M.metal,11);
    }
    post(m,f,x,y,4.731,.209,.146,.037,pine,M.metal,12);
    post(m,f,x,y,4.913,.087,.043,.038,brass,M.metal,10);
    beam(m,f,[-.375,y,4.118],[-.022,y,4.118],.056,pine,M.metal,9);
    const curve=t=>[-.022+.116*sin(PI*.5*t),y,3.88+.238*cos(.5*PI*t)];
    for(let i=0;i<6;i++)beam(m,f,curve(i/6),curve((i+1)/6),.057,pine,M.metal,7);
    post(m,f,.094,y,3.735,.149,.073,.061,seaIron,M.metal,9);
    post(m,f,.094,y,3.704,.045,.045,.049,ink,M.metal,10);
    beam(m,f,[x-.135,y,4.55],[x+.135,y,4.55],.047,iron,M.metal,8);
  }
  function skep(m,f){
    // 麦秸蜂箱，风吹不到的背面加两根柳条肋。
    const x=.202,y=.024;
    post(m,f,x,y,2.785,.166,.377,.374,oak,M.plank,14);
    const rad=t=>.077+.242*Math.sqrt(max(0,1-t*t));
    for(let i=0;i<12;i++){
      const r=rad(i/12),R=rad((i+1)/12),a=2.937+i*.106;
      post(m,f,x,y,a,.047,r,r+.02,i%4===0?elm:grain,M.cloth,16,false);
      post(m,f,x,y,a+.047,.06,r+.02,R,i%4===0?elm:'#d5a866',M.cloth,16,i===11);
    }
    const rib=(t,a)=>[x+(rad(t)+.019)*cos(a),y+(rad(t)+.019)*sin(a),2.934+t*1.272];
    for(let k=0;k<5;k++){
      const a=T*k/5-.236;
      for(let i=0;i<7;i++)beam(m,f,rib(i/7,a),rib((i+1)/7,a),.016,oak);
    }
    post(m,f,x,y,4.149,.111,.154,.076,elm,M.cloth,11);
    const eye=t=>[x+.028,y-.077*cos(t),4.219+.164*sin(t)];
    for(let j=0;j<10;j++)beam(m,f,eye(j*PI/10),eye((j+1)*PI/10),.019,oak,M.plank,5);
    board(m,f,.099,.248,2.972,.298,.427,3.028,elm);
    m.ball(...f(x,.295,3.075),.074,.112,ink,M.plank,5,8);
  }
  // 林窑低温闷烧。下半部先砌足石、补耐火泥，再把烟口收进穹顶。肩上的灰釉只在迎烟一侧流下。
  // 所有坐标共用本地实测坡面基准。正面留真洞，内壁、堆料和遮火板在同一个膛口内衔接。
  function kilnBody(m,f){
    const ease=t=>{const u=min(1,max(0,t));return u*u*(3-2*u);};
    const n=32,ring=[
      [-.228,.437,'#63483a'],[.177,.455,'#6f5040'],[.495,.47,'#765441'],[.754,.483,'#8f5c44'],
      [1.117,.477,'#995f45'],[1.561,.464,'#ab6a48'],[1.947,.448,'#b5704e'],
      [2.302,.425,'#b16848'],[2.576,.392,'#b37549'],[2.812,.345,'#ad724d'],
      [3.019,.28,'#906249'],[3.157,.217,'#775345'],[3.229,.139,'#57433a']
    ];
    const ell=(a,r,h)=>f(sin(a)*r*1.244,cos(a)*r,h);
    const raw=ring.map(([h,r,c],j)=>Array.from({length:n},(_,i)=>{
      const a=T*i/n,lip=.5+.5*sin(a*4-.617),breeze=cos(a+1.363),t=ease((h-1.948)/1.045);
      const swell=(.013*sin(3*a+h*.627)+.011*cos(5*a-h*.357)+.003*sin(i*4+j))*(1-.64*t);
      const height=h+(.022*sin(3*a+h)+.017*cos(5*a+h*1.411))*(1-t);
      const pt=ell(a,r*(1+swell),height);
      const cold=sin(2*a+h*.617)*.068+.038*(coin(i,j)-.517);
      const fall=(breeze*.5+.5)*(.68+.257*lip+.132*sin(a*10+h*.235));
      const glaze=ease((h-(3.201-1.336*fall))/.529)*(.36+.57*fall);
      const ember=ease((1.728-h)/.356)*ease((cos(a)-.537)/.376);
      let pigment=mix(c,cold>0?'#f0c17d':'#74463b',abs(cold)*2.348);
      pigment=mix(pigment,'#453734',.559*ember);
      pigment=mix(pigment,mix('#86643c','#967b47',lip),glaze);
      return {pt,pigment};
    }));
    for(let j=0;j<raw.length;j++)for(let i=0;i<n;i++){
      const a=raw[j][(i+n-1)%n].pt,b=raw[j][(i+1)%n].pt;
      const c=raw[max(j-1,0)][i].pt,d=raw[min(j+1,raw.length-1)][i].pt;
      const X=d[0]-c[0],Y=d[1]-c[1],Z=(d[2]-c[2])/K,U=b[0]-a[0],V=b[1]-a[1],W=(b[2]-a[2])/K;
      const x=Y*W-Z*V,y=Z*U-X*W,z=X*V-Y*U,l=hypot(x,y,z);
      raw[j][i].norm=[x/l,y/l,z/l];
    }
    const tri=(a,b,c)=>m.triN(a.pt,b.pt,c.pt,a.norm,b.norm,c.norm,a.pigment,b.pigment,c.pigment,M.plaster);
    for(let j=1;j<raw.length;j++)for(let i=0;i<n;i++){
      if(j<=5&&(i<2||i>=n-2))continue;
      const k=(i+1)%n,a=raw[j-1][i],b=raw[j][i],c=raw[j][k],d=raw[j-1][k];
      tri(a,b,c);tri(a,c,d);
    }
    // 补泥、细裂和灰釉都沿上面同一条对角线取样。釉珠在低处收窄，不画整圈横纹。
    const skin=(u,t,w=.0035)=>{
      const h=floor(t),j=floor(u),i=(j+n)%n,k=(i+1)%n,a=raw[h][i],d=raw[h+1][k];
      const v=t-h,s=u-j,b=v>s?raw[h+1][i]:raw[h][k];
      const f=r=>r[0]*(1-max(v,s))+r[1]*abs(v-s)+r[2]*min(v,s);
      return a.pt.map((_,q)=>f([a.pt[q],b.pt[q],d.pt[q]])+(q===2?K:1)*w*f([a.norm[q],b.norm[q],d.norm[q]]));
    };
    const stroke=(u,h,run,fan,wide,c,lift=false)=>{
      let p,q;
      const steps=1+Math.ceil(abs(run)*4.591);
      for(let i=0;i<=steps;i++){
        const t=i/steps,v=h+t*run,s=u+t*fan+.058*sin(t*9.671+u),r=wide*(.136+.827*sin(PI*(lift?.325+.677*t:t)));
        const a=skin(s-r,v),b=skin(s+r,v),knot=(floor(s)+n)%n,nr=raw[floor(v)][knot].norm;
        if(i){
          const u=raw[h>10?10:6][knot].pigment;
          const wash=mix(u,c,lift?.459*(1-.48*t):.647);
          const face=(a,b,c)=>m.triN(a,b,c,nr,nr,nr,wash,wash,wash,M.plaster);
          face(p,q,b);face(p,b,a);
        }
        p=a;q=b;
      }
    };
    for(let i=0;i<13;i++){
      const j=23.236+i*.724,t=coin(i,232);
      stroke(j,11.764,-1.134-3.063*t,-.581+.847*coin(671,i),.051+t*.105,i%3?'#70583a':'#b29262',true);
    }
    for(const [u,v,l,w]of [[5.51,6.684,-2.044,.533],[5.863,5.851,-.783,.56],[18.358,4.608,1.365,-.447],[25.296,3.242,1.346,.379],[28.034,5.65,.819,-.492]]){
      stroke(u,v,l,w,.026,'#724537');
    }
    // 承重座用找平后的两列错缝岩块，内缘埋入泥身，最上沿不完全找直。
    for(let k=0;k<2;k++){
      const count=k?12:11,arc=(T-1.046)/count;
      const ray=j=>.523+arc*(j+(j>0&&j<count?.252*(coin(k+12,j)-.5):0));
      for(let j=0;j<count;j++){
        const l=ray(j)+.007,r=ray(j+1)-.007,R=(k?.498:.513)+.013*coin(3+k,j);
        const z=k?.341:-.168,H=k?.648+.136*coin(4,j):.331;
        const c=mix('#514944',k?'#a98567':'#967864',.22+.588*coin(j,k));
        for(let h=0;h<2;h++){
          const a=l+(r-l)*h*.5,b=a+(r-l)*.5,v=h===0?0:1;
          m.quad(ell(a,R,z),ell(a,R,H-.056),ell(b,R,H-.056),ell(b,R,z),c,M.stone);
          m.quad(ell(a,R,H-.056),ell(a,R-.022,H),ell(b,R-.022,H),ell(b,R,H-.056),mix(c,dust,.33),M.stone);
          m.quad(ell(a,R-.022,H),ell(a,.427,H),ell(b,.427,H),ell(b,R-.022,H),mix(c,dust,.157),M.stone);
          const u=v?r:l;
          m.quad(ell(u,.427,z),ell(u,.427,H),ell(u,R,H-.032),ell(u,R,z),mix(c,soot,.397),M.stone);
        }
      }
    }
    // 深口的内膛保留回烟暗面。迎火门的券石按各自中心方向切出扇面，灰口实有厚度。
    const door=(a,r,y)=>f(r*cos(a),y,1.024+K*r*sin(a));
    const arch=(r,y)=>[f(r,y,.089),...Array.from({length:12},(_,i)=>door(PI*i/11,r,y)),f(-r,y,.089)];
    const wall=[arch(.258,-.152),arch(.208,.246),arch(.178,.547)];
    for(let j=0;j<wall[0].length-1;j++){
      m.tri(f(0,-.151,.776),wall[0][j],wall[0][j+1],'#2b2222',M.flat);
      for(let l=0;l<2;l++)m.quad(wall[l][j],wall[l][j+1],wall[l+1][j+1],wall[l+1][j],
        l===0?'#392c2a':mix('#3e302d','#71504a',.617*coin(j,39)),M.stone);
    }
    m.tri(f(0,-.151,.776),wall[0].at(-1),wall[0][0],'#302627',M.flat);
    board(m,f,-.252,-.187,.014,.252,.59,.101,'#54443c',M.stone);
    for(const side of [-1,1]){
      const u=side*.237;
      board(m,f,u-.055,.311,.039,u+.055,.512,1.036,'#664638',M.stone);
      for(let j=0;j<4;j++){
        const c=mix('#904939','#b86f53',coin(j,side));
        board(m,f,u-.058,.414,.051+j*.244,u+.058,.552+.014*coin(side,j),.277+j*.244,c,M.stone);
      }
    }
    for(let j=0;j<11;j++){
      const a=j*PI/11,b=a+PI/11,l=a+.012,r=b-.012,R=j===5?.302:.284+.013*coin(j,12);
      const c=j===5?'#be8965':mix('#8d4936','#bc6b49',coin(j,5)),y=.547+(j===5?.018:.008*coin(j,7));
      m.quad(door(a,.175,.516),door(a,.293,.516),door(b,.293,.516),door(b,.175,.516),'#543b32',M.stone);
      m.quad(door(a,.293,.516),door(a,.293,.217),door(b,.293,.217),door(b,.293,.516),'#754c3b',M.stone);
      m.quad(door(l,.179,y),door(l,R,y),door(r,R,y),door(r,.179,y),c,M.stone);
      m.quad(door(l,R,y),door(l,R,.509),door(r,R,.509),door(r,R,y),mix(c,dust,.187),M.stone);
      for(const u of [l,r])m.quad(door(u,.176,.509),door(u,.176,y),door(u,R,y),door(u,R,.509),mix(c,ink,.282),M.stone);
    }
    // 口缘卷起一圈，后沿的灰斑较深。烟孔往下收，不用盖板模拟开口。
    const neck=[[.168,3.033,'#564031'],[.173,3.217,'#84613c'],[.123,3.437,'#875838'],
      [.128,3.477,'#b1824d'],[.159,3.513,'#967443'],[.167,3.585,'#998257'],
      [.162,3.635,'#977749'],[.149,3.668,'#ab905f'],[.115,3.663,'#584337'],[.104,3.614,'#40312a'],[.098,3.211,'#302928']];
    const flue=(i,k)=>{
      const a=i*T/22,[r,h]=neck[k];
      return f(sin(a)*r+.017*(h-3.1),cos(a)*r,h+.011*sin(a*3));
    };
    for(let j=0;j<n;j++){
      const rim=raw.at(-1),a=j*T/n,b=(j+1)*T/n;
      const lip=t=>f(.134*sin(t),.112*cos(t),3.209);
      m.quad(rim[j].pt,rim[(j+1)%n].pt,lip(b),lip(a),'#564031',M.stone);
    }
    for(let i=0;i<22;i++){
      for(let k=1;k<neck.length;k++){
        const c=mix(neck[k][2],i>12?soot:'#d6aa74',(.04+.185*coin(i,3))*(k>=8?.427:1));
        m.quad(flue(i,k-1),flue(i,k),flue(i+1,k),flue(i+1,k-1),c,M.flat);
      }
      m.tri(flue(i,10),flue(i+1,10),f(0,0,3.109),'#2b2425',M.flat);
    }
  }
  function kilnStock(m,f,n,k,char=6){
    // 存货从架底往上摞。两层都按横担的实际半径定标高，弯曲与削皮只放在露出架外的端面。
    for(let j=0;j<k;j++){
      const y=-.535+.172*(j<3?j:j-2.5),z=.449+.334*(j>=3?1:0);
      const left=.709-.031*coin(j,7),right=1.463+.093*coin(j,9),bark0=mix(bark,elm,coin(6,j)*.354);
      const q=(u,a,r)=>f(u,y+.078*r*cos(a),z+.198*r*sin(a));
      const face=(u,s,t,r)=>q(u+s*.009,t,r);
      for(let i=0;i<12;i++){
        const a=i*T/12,b=(i+1)*T/12,c=mix(bark0,walnut,.096+.231*coin(i,1+j));
        m.quad(q(left,a,1),q(left,b,1),q(right,b,1),q(right,a,1),c,M.bark);
        for(const [u,s]of [[left,-1],[right,1]]){
          m.quad(q(u,a,1),face(u,s,a,.858),face(u,s,b,.858),q(u,b,1),mix(c,elm,.448),M.bark);
          const R=.496+.042*cos(2*a+j),S=.496+.042*cos(2*b+j);
          m.quad(face(u,s,a,.858),face(u,s,a,R),face(u,s,b,S),face(u,s,b,.858),i===j+1?oak:'#d3a565',M.plank);
          m.tri(face(u,s,a,R),f(u+s*.009,y+.007,z-.013),face(u,s,b,S),i===j?ink:alder,M.plank);
        }
      }
    }
    // 正在闷烧时前门用湿泥封住，只留一道进气口。成炭开门后可以看见膛内的断面和灰缝。
    if(n===1){
      for(let j=0;j<4;j++){
        const a=.166+.214*j,b=a+.209;
        board(m,f,-.175,.411,j?a:.182,.175,.5,b,mix('#764d3b','#9b6b4f',coin(j,42)),M.stone);
      }
      for(let i=0;i<11;i++){
        const v=j=>f(.177*cos(j*PI/11),.493,1.02+.43*sin(j*PI/11));
        m.tri(f(0,.493,1.02),v(i),v(i+1),'#865a42',M.plaster);
      }
      for(const d of [-1,1])board(m,f,d<0?-.176:.058,.429,.11,d<0?-.058:.176,.486,.189,rust,M.stone);
      screen(m,f,-.055,.364,.113,.055,.181,'#ab5131',M.glow);
    }else if(n===2){
      for(let j=0;j<char;j++){
        const row=j<3?0:j<5?1:2,d=(j<3?j-1:j<5?j-3.5:0)*.109;
        const z=.23315+row*.132*Math.sqrt(3),y=.383+.087*coin(5,j);
        for(let i=0;i<12;i++){
          const pt=(v,r,a)=>f(d+r*.0545*cos(a),v,z+r*.132*sin(a));
          const a=T*i/12,b=T*(i+1)/12;
          m.quad(pt(-.106,1,a),pt(-.106,1,b),pt(y,1,b),pt(y,1,a),i===2?'#675449':soot,M.flat);
          m.quad(pt(y,1,a),pt(y-.009,.577,a),pt(y-.009,.577,b),pt(y,1,b),i===j%7?'#362a2b':'#554d49',M.flat);
          m.tri(pt(y-.009,.577,a),pt(y-.009,.577,b),f(d,y-.018,z),'#30282a',M.flat);
        }
      }
    }
  }
  function kilnSmoke(m,f,t){
    // 沿烟孔的中心线把热烟绕成两股。浓度从中心到每一条边缘都降到零。
    const sw=m.sway; m.pk(0);
    const puff=(a,b,c)=>{
      m.tri(a.p,b.p,c.p,'#d8d7c5',M.glass);
      const j=m.w.length-3;
      m.w[j]=-997-a.alpha;m.w[j+1]=-997-b.alpha;m.w[j+2]=-997-c.alpha;
    };
    for(let side=0;side<2;side++){
      let prev;
      for(let j=0;j<=15;j++){
        const p=j/15,a=1.877*t-10.666*p+side*PI,twist=side*1.286+.288*cos(2.174*p-t*.638);
        const bend=.026+.135*p,x=.012-.741*p*p+bend*sin(a),y=.277*p+bend*cos(.697*a);
        const z=3.616+3.071*p,r=(.053+.282*p)*(.919+.23*sin(a*1.21));
        const row=[-1,0,1].map(k=>({p:f(x+cos(twist)*r*k,y+sin(twist)*r*k,z),
          alpha:k||!j||j===15?0:(1-p*p)*(.862+.137*cos(a*1.367))}));
        if(prev)for(let i=0;i<2;i++){
          puff(prev[i],prev[i+1],row[i+1]);
          puff(prev[i],row[i+1],row[i]);
        }
        prev=row;
      }
    }
    m.sway=sw;
  }
  function kiln(m,f){
    kilnBody(m,f);
    // 薪材交给真实库存，空架仍可看见浅色的落木磨痕。
    for(const x of [.807,1.366]){
      beam(m,f,[x,-.657,-.106],[x,-.657,1.689],.052,bark,M.plank,7);
      beam(m,f,[x,-.059,-.112],[x,-.059,1.172],.051,bark,M.plank,7);
      beam(m,f,[x,-.682,.175],[x,-.016,.175],.072,oak,M.plank,7);
    }
    // 背撑落在架后。沿短边斜穿会从第一排薪材里伸出来。
    for(const x of [.807,1.366])beam(m,f,[x,-.691,.146],[2.173-x,-.692,1.027],.038,walnut);
    for(const x of [.807,1.366]){
      for(let j=0;j<3;j++){
        const y=-.535+.172*j;
        beam(m,f,[x,y-.025,.231],[x,y+.025,.231],.018,elm,M.plank,5);
      }
      for(const y of [-.657,-.059]){
        for(let j=0;j<3;j++)beam(m,f,[x,y,.212+.044*j],[x,y,.248+.044*j],.061,j===1?oak:flax,M.cloth,6);
      }
    }
    // 扒炭钩和清灰铲挂在背风侧。把手的木套比铁杆粗，靠一根横杆承托。
    for(const x of [-.631,-.238]){
      beam(m,f,[x,-.727,-.133],[x,-.727,2.993],.049,ink,M.plank,6);
      beam(m,f,[x,-.757,2.931],[x,-.757,3.043],.063,iron,M.metal,6);
    }
    beam(m,f,[-.671,-.728,2.834],[-.19,-.728,2.834],.059,alder);
    for(const x of [-.533,-.331]){
      beam(m,f,[x,-.793,.197],[x,-.793,3.311],.022,iron,M.metal,6);
      beam(m,f,[x,-.793,2.735],[x,-.793,3.574],.041,oak,M.plank,7);
      beam(m,f,[x,-.793,2.799],[x,-.793,2.916],.046,iron,M.metal,6);
      if(x<-.45)board(m,f,x-.084,-.842,.087,x+.084,-.793,.529,soot,M.metal);
      else beam(m,f,[x,-.793,.192],[x+.129,-.761,.319],.027,soot,M.metal,5);
    }
  }
  const fix=(p,h)=>p.world==='forest'?
    (x,y,z)=>[...p.uv(x*1.194,y*1.217),h+z*1.174]:
    (x,y,z)=>[...p.uv(x,y),h+z];
  function build(m,id,h,o){
    const p=district(id);
    if(!p)return;
    const f=fix(p,h(p.u,p.v));
    m.at(0,0,0).pk(p.pk);
    if(id==='forest')kiln(m,f);else table(m,f,id,o);
    m.pk(0);
  }
  // 摊前能直接看见叶鞘、折下的草尖和果柄，叶片两翼沿中脉收薄，根部压进茎或架面。
  function blade(m,f,x,y,z,a,length,lift,droop,width,dye){
    const dx=cos(a),dy=sin(a),tint=mix(dye,cream,.176);
    let stem=f(x,y,z),l,r;
    for(let k=1;k<=4;k++){
      const t=[0,.253,.589,.883,1][k],w=width*[0,.636,1,.56,.105][k];
      const d=length*t*(.242+.758*t),h=z+lift*t-droop*t*t*t;
      const edge=s=>f(x+d*dx-s*w*dy,y+d*dy+s*w*dx,h+w*(s*.314-.61*abs(s)));
      const A=edge(-1),B=edge(0),C=edge(1);
      if(k===1){
        m.tri(stem,A,B,dye,M.leaf);m.tri(stem,B,C,tint,M.leaf);
      }else{
        m.quad(l,A,B,stem,dye,M.leaf);m.quad(stem,B,C,r,tint,M.leaf);
      }
      l=A;stem=B;r=C;
    }
  }
  function grainStalk(m,f,x,y,z,k,s=1,fresh=false){
    const a=k*2.384,lean=.076*s,dx=lean*cos(a),dy=lean*sin(a);
    const local=(u,v,h)=>f(x+dx*h+u*s,y+dy*h+v*s,z+s*h);
    const c=fresh?'#92a45d':'#e5ba63';
    beam(m,local,[0,0,-.082],[0,0,1.292],.009*s,c,M.leaf);
    for(let i=0;i<3;i++){
      blade(m,local,0,0,.21+i*.173,i*2.37+k*1.693,.163-.016*i,.56,.351-.094*i,.014,fresh?fern:grain);
    }
    for(let i=0;i<9;i++){
      const b=k*1.72+i*2.43,j=.96+i*.047,sz=.026*(1.175-i*.02);
      const u=cos(b)*sz,v=sin(b)*sz;
      m.quad(local(0,0,j-.044),local(u+v,v-u,j+.073),local(u*1.046,v*1.046,j+.167),local(u-v,v+u,j+.073),i%2?c:flax,M.cloth);
      m.tri(local(u,v,j+.124),local(u*1.42,v*1.42,j+.142),local(u*1.838,v*1.838,j+.321),flax,M.cloth);
    }
  }
  function rinsedCarrot(m,f,j,k){
    // 萝卜朝板外探一点，肩根和中段有两个实接触点。小叶沿主脉成对分生。
    const x=-.544+j*.099,y=.178,r=.046-.0027*j,h=2.86+K*r;
    const tube=[[.68,0,h],[1,.024,h],[.889,.09,h-.011],[.625,.162,2.86+K*r*.623],[.166,.242,2.902],[.029,.28,2.893]];
    const at=(i,j)=>{
      const [span,b,z]=tube[i],a=j*T/8,R=span*r;
      return f(x+b*.09+cos(a)*R,y+b,z+K*R*sin(a));
    };
    for(let a=0;a<8;a++){
      const pigment=mix(rust,'#e88f48',.429+.469*coin(a,j));
      for(let n=1;n<tube.length;n++)m.quad(at(n-1,a),at(n-1,a+1),at(n,a+1),at(n,a),n===5?grain:pigment,M.plaster);
      m.tri(at(0,a+1),at(0,a),f(x,y,h),grain,M.plaster);
    }
    for(let s=0;s<3;s++){
      const a=s*2.216+j*1.33,L=.235+.042*k+.065*coin(j,s);
      const wp=t=>[x+t*.023*cos(a),y-.115*t+.035*t*sin(a),h+t*L];
      const base=wp(0),top=wp(1);
      m.stem(f(...base),f(...top),.008,.003,'#557341',M.plank,4);
      for(const [side,t]of [[1,.337],[-1,.492],[1,.686],[-1,.81]]){
        const root=wp(t),dx=side*.045,dy=.009*sin(a),col=(s+j)%2?'#849555':'#637a49';
        const pt=(q,w)=>f(root[0]+dx*q+w*dy,root[1]+dy*q+w*.014,root[2]+L*.231*q+.004*w);
        const v=pt(0,0),A=pt(.422,-1),B=pt(.57,1),C=pt(1,0);
        m.tri(v,A,B,col,M.leaf).crownUV(12,[0,0,0],[-1,.422,0],[1,.57,0]);
        m.tri(A,C,B,mix(col,flax,.223),M.leaf).crownUV(12,[-1,.422,0],[0,1,0],[1,.57,0]);
      }
    }
  }
  const levels=(v,n,cap)=>min(n,max(0,Math.ceil(n*v/cap)));
  function rich(p,b){
    const a=b.port,g=b.grove,l=b.pool;
    switch(p.world){
      case 'farm':return [levels(l.grain,86,17),levels(max(...a.grain.beds),4,100)];
      case 'orchard':return [levels(g.ripe,7,10),levels(l.honey,4,12)];
      case 'pasture':return [levels(l.egg,4,8),levels(a.pasture.grass,5,84)];
      case 'garden':return [levels(l.crop,3,16),levels(max(...a.crop.beds),5,100)];
      case 'forest':{
        const state=a.kiln?(a.kiln.ready>b.slot?1:2):0;
        return [state,levels(l.wood,5,24),state===2?levels(a.kiln.n,6,18):0];
      }
    }
  }
  function bits(m,f,p,n,k,char){
    if(p.world==='forest'){kilnStock(m,f,n,k,char);return;}
    const art=P.WINDOWSILLS;
    if(!art)return;
    if(p.world==='farm'){
      // 秤盘上留一掬样谷，售空后两边一起清空。
      if(n){
        const H=5.601+.131*min(1,n/32);
        post(m,f,-.334,.168,5.583,H-5.583,.086,.084+.043*min(1,n/32),grain,M.soil,9);
        for(let j=0;j<min(n,13);j++){
          const y=.168+.074*cos(j*2.315),x=-.334+.066*sin(j*2.315);
          beam(m,f,[x-.016,y,H],[x+.014,y-.009,H+.012],.009,j%3?flax:grain,M.cloth,4);
        }
        post(m,f,.334,.168,5.578,.162,.076,.051,iron,M.metal,7);
        post(m,f,.334,.168,5.729,.078,.034,.047,brass,M.metal,7);
      }
      tub(m,f,-.207,.015,2.79,.346,.422,16,alder);
      const z=2.934+min(1,n/54)*.189;
      if(n)post(m,f,-.207,.015,2.927,z-2.927,.263,.292,'#b58b4a',M.soil,13);
      for(let j=0;j<n;j++){
        const a=j*2.411,r=.243*Math.sqrt(j/n);
        const x=-.207+cos(a)*r,y=.014+sin(a)*r,h=z+.055*(1-r*3);
        const dx=.026*cos(j*3.45),dy=.023*sin(j*3.45);
        m.stem(f(x+dx,y+dy,h),f(x-dx,y-dy,h+.021),.011,.016,j%3?flax:grain,M.cloth,4);
      }
      art.willow(m,f,.361,-.061,2.79,.619);
      if(k)for(let j=0;j<3+k*2;j++){
        const a=j*2.417,r=.126*Math.sqrt(j/(3+2*k));
        grainStalk(m,f,.363+r*cos(a),-.066+r*sin(a),2.997,j+47,.678+.119*k+.335*coin(31,j),k<3);
      }
      for(let i=0;i<2;i++)post(m,f,.361,-.061,3.241+.078*i,.057,.145,.147,i?rust:oak,M.cloth,10,false);
    }
    if(p.world==='pasture'){
      art.glaze(m,f,.305,-.068,2.81,.705,aqua,0,true);
      art.glaze(m,f,.221,.302,2.81,.389,cream,2);
      art.willow(m,f,.094,.026,.994,.676);
      for(let j=0;j<n;j++){
        const r=j===3?0:.108,a=j*T/3-.149;
        m.ball(...f(.094+r*cos(a),.026+r*sin(a),1.398+(j===3?.314:0)),.076,.212,j%2?cream:flax,M.plaster,6,8);
      }
      if(k)for(let j=0;j<k*4;j++){
        const x=-.341+coin(21,j)*.194,y=-.206+coin(41,j)*.367,l=.467+.678*coin(j,11);
        blade(m,f,x,y,.971,1.977+1.617*coin(j,8),.192,l+.12,.316+.144*coin(j,14),.024,j%3?flax:fern);
      }
    }
    if(p.world==='garden'){
      // 刚洗的萝卜。根尖、肩部和叶冠各有方向，未收菜时只留沥水板。
      board(m,f,-.591,.143,2.793,-.282,.413,2.861,elm);
      for(let j=0;j<n;j++)rinsedCarrot(m,f,j,k);
    }
    if(p.world==='orchard'){
      const x=-.356,y=-.07;
      art.willow(m,f,x,y,2.812,.54);
      for(let j=0;j<n;j++){
        const a=T*j/6+.581,r=j===6?0:.121,z=3.109+(j===6?.139:0);
        const X=x+r*cos(a),Y=y+r*sin(a);
        m.ball(...f(X,Y,z),.059,.151,j%3===1?red:j%3?grain:rust,M.plaster,6,9);
        beam(m,f,[X,Y,z+.126],[X+.014,Y+.008,z+.219],.008,oak);
        const b=a-.412;
        blade(m,f,X+.011,Y+.006,z+.194,b,.069,.089,.083,.024,leaf);
      }
      art.glaze(m,f,-.382,.296,2.812,.346,honey,2);
      for(let j=0;j<k;j++)art.glaze(m,f,-.309+.206*j,.053,.993,.411,honey,3);
    }
  }
  function field(m,p,o,account){
    const eye=o.player||o.viewer;
    if(!p||!account?.port||!eye)return;
    const d=hypot(eye.u-p.u,eye.v-p.v);
    if(d>19.155)return;
    const f=fix(p,p.z),id=p.world,t=o.t||0,data=account.port;
    const [n,k,char]=rich(p,account);
    const key='harvest-'+id+'-'+n+'-'+k+(char==null?'':'-'+char);
    P.g3.detail(m,key,g=>bits(g,f,p,n,k,char),p.pk);
    const shift=who=>P.METRO?.ecology?.worker(account,who);
    const wind=sin(t*1.166)*.5+.5;
    const moving=who=>{
      const at=P.VILLAGE_BOOK?.gesture?.(who);
      if(!at)return 0;
      const u=min(1,max(0,(performance.now()-at)/1712));return sin(u*PI);
    };
    m.pk(p.pk);
    if(id==='forest'&&n===1){kilnSmoke(m,f,t);m.pk(p.pk);}
    if(id==='garden'){
      const amt=data.crop.wet,dose=moving('tiller');
      const power=shift('tiller')?.active?max(dose,.478*wind):dose;
      const y=-.126+.56*cos(.613-power*1.069),z=4.55+1.372*sin(.613-power*1.069);
      beam(m,f,[-.41,-.126,4.55],[-.41,y,z],.038,iron,M.metal,7);
      beam(m,f,[-.475,y,z],[-.345,y,z],.062,elm,M.plank,8);
      const lvl=2.996+min(1,amt/18)*.39;
      if(amt>0){
        const R=.343+amt*.002;
        post(m,f,.142,.016,lvl,.029,R,R,sky,M.metal,16);
        for(let i=0;i<3;i++)beam(m,f,[.021+i*.08,-.058+i*.092,lvl+.03],[.136+i*.09,.002+i*.092,lvl+.033],.006,cream,M.metal);
      }
      if(power>.184&&amt>0)post(m,f,.094,-.126,lvl,3.715-lvl,.028,.02,sky,M.metal,6);
    }
    if(id==='pasture'&&account.pool.herd>0){
      const H=3.12+.503*min(account.pool.herd/16,1)+.018*wind;
      post(m,f,-.241,-.031,H,.069,.251,.259,cream,M.plaster,12);
      if(d<6)for(let j=0;j<5;j++){
        const a=1.7*j+wind*.23;
        m.ball(...f(-.241+.215*cos(a),-.031+.216*sin(a),H+.067),.026,.027,'#fff7df',M.plaster,4,6);
      }
    }
    if(id==='orchard'&&d<9){
      const visitors=account.grove?.bees||0;
      for(let i=0;i<visitors*.618;i++){
        const a=t*(1.781+i*.076)+i*3.83;
        const x=-.026+.326*cos(a),y=.203+.227*sin(a*1.348)+.075*wind,z=4.728+.346*sin(a*1.736);
        m.ball(...f(x,y,z),.036,.081,honey,M.plaster,5,7);
        beam(m,f,[x-.016,y,z-.012],[x+.006,y,z-.012],.036,ink,M.plaster,5);
        for(const k of [-1,1])m.tri(f(x-.027,y,z+.025),f(x+.025,y,z+.056),f(x-.019,y+k*.071,z+.117+.07*cos(t*54)),cream,M.metal);
      }
    }
    // 扬谷、投料、筛洗时的近景短动作。库存只根据事务返回值显示。
    const assist=max(...p.ids.map(moving));
    if(assist>0&&d<8){
      for(let j=0;j<9;j++){
        const x=coin(1,j)-.52,y=coin(7,j)*.564-.232,z=3.544+.092*j+assist*1.246;
        const c=id==='garden'?sky:id==='forest'?soot:id==='pasture'?cream:grain;
        m.ball(...f(x,y,z),.026*assist,.081*assist,c,M.plaster,3,5);
      }
    }
    m.pk(0);
  }

  // 迎着劳作的人的一面给住户留出手臂位置，朝来客的一面是取用处。
  const quayJobs=[
    ['netter',42.951,27.521,'潮汐渔排','Reti di Aldo',3.527],
    ['boatwright',37.974,19.988,'修船架','Cantiere di Gino',2.148],
    // 泉台退到基岩的浅凹里。压顶石与河沟之间要留给盛水人和木桶转身的空间。
    ['spring',-8.345,24.116,'西坡泉眼','Fonte di Lorenzo',2.891],
    ['miller',9.137,24.259,'水磨桥','Molino di Tessa',2.216],
    ['builder',52.687,2.684,'木料场','Travi di Rocco',2.016]
  ];
  const quays=quayJobs.map(([key,u,v,nm,sign,height],i)=>{
    const s=cityWork[key],stand=s.slice(3,5);
    // 井台和木作台朝向原来的沟和巷。来客换到坡道上侧、木架下游，器具不跟着转。
    const angle=key==='spring'?atan2(22.286-v,-5.163-u):key==='builder'?atan2(5.773-v,54.948-u):key==='miller'?0:atan2(s[4]-v,s[3]-u);
    const dx=cos(angle),dy=sin(angle);
    return {id:'post-'+key,ids:[key],world:'metro',pk:7575+i,nm,sign,u,v,worker:true,regional:true,town:true,stand,
      yaw:atan2(v-s[4],u-s[3]),targetHeight:height,get pitch(){
        const z=this.z+height-C.walkZ(...stand)-7.2;
        return atan2(z,K*hypot(u-s[3],v-s[4]));
      },
      get counterFace(){
        // 目标要留在渔夫提网和船匠摇锤的扫掠带外。渔排取横杆轴心，肋样取第五道花板的面内点。
        if(key==='netter')return [...this.uv(.072,netBar.y),this.z+netBar.z];
        if(key==='boatwright'){
          const a=gauge(5/8,2),b=gauge(5/8,3),c=gauge(6/8,3);
          const [x,y,z]=a.map((v,k)=>(2*v+b[k]+c[k])*.25);
          return [...this.uv(x,y),this.z+z];
        }
      },
      get z(){return key==='netter'?1.25:C.walkZ(u,v);},uv:(x,y)=>[u+dy*x+dx*y,v-dx*x+dy*y]};
  });
  // 轴架和台座进入碰撞网格，散放的渔网、刨花和容器按距离绘制。
  // 横管的轴线指向当地街面，断面的纵半径按场景高度比例还原。
  function pipe(m,f,y,Y,r,col,k){
    const at=(i,v)=>f(r*cos(T*i/k),v,3.323+r*K*sin(T*i/k));
    for(let i=0;i<k;i++)m.quad(at(i,y),at(i,Y),at(i+1,Y),at(i+1,y),col,M.metal);
  }
  // 船匠手边是比对肋样的半船模，沿艉、舱腹到艏柱逐层收窄。台后双桩入卯，前面留下换板和划线处。
  const netBar={y:.038,z:3.592};
  function gauge(a,k,rear=false){
    const hull=sin(PI*a),keel=4.051+.549*(1-hull)+.276*a**6;
    const trim=5.087+.241*(1-hull)+.163*a**5,t=[0,.19,.525,.84,1][k];
    return [-.478+.937*a,rear?-.179:-.168+(.033+.196*sin(PI*t*.651)*hull)*(.571+.429*hull),
      keel+(trim-keel)*t];
  }
  function mouldRack(m,f){
    for(const x of [-.299,.307]){
      board(m,f,x-.031,-.228,2.121,x+.031,-.171,4.96,oak,M.plank,7);
      board(m,f,x-.063,-.236,2.154,x+.047,-.138,2.364,elm,M.plank,7);
      board(m,f,x-.038,-.232,2.35,x+.037,-.164,2.461,iron,M.metal,7);
    }
    const section=(a,k,rear=false)=>f(...gauge(a,k,rear));
    for(let i=0;i<8;i++){
      const a=i/8,b=(i+1)/8;
      for(let k=0;k<4;k++)m.quad(section(a,k),section(a,k+1),section(b,k+1),section(b,k),
        [pine,'#9d5441','#ce9864',cream][k],M.plank);
      const anchor=(t,k)=>section(t,k,true);
      m.quad(section(a,4),anchor(a,4),anchor(b,4),section(b,4),elm,M.plank);
      m.quad(anchor(a,0),anchor(b,0),anchor(b,4),anchor(a,4),walnut,M.plank);
      m.quad(anchor(a,0),section(a,0),section(b,0),anchor(b,0),walnut,M.plank);
    }
    for(const a of [0,1])m.quad(section(a,0),section(a,4),section(a,4,true),section(a,0,true),alder,M.plank);
    for(const x of [-.299,.307]){
      beam(m,f,[x,-.164,4.78],[x,.013,4.78],.026,seaIron,M.metal,6);
    }
  }
  // 靠在木料后沿的垂线规。两臂分开抵住台面，铅锤对准横枋上的刻线。提起可从边上拿取。
  function plumbLevel(m,f){
    for(const s of [-1,1]){
      beam(m,f,[s*.432-.044,-.135,2.298],[.019,-.138,5.208],.052,s===1?elm:alder,M.plank,6);
      board(m,f,s*.41-.103,-.192,2.309,s*.41+.013,-.049,2.506,oak,M.plank,7);
    }
    board(m,f,-.334,-.141,3.402,.297,-.072,3.62,elm);
    board(m,f,-.026,-.071,3.446,.048,-.048,3.597,iron,M.metal);
    beam(m,f,[.012,-.162,5.154],[.012,.001,5.154],.054,iron,M.metal,7);
    beam(m,f,[.012,-.022,5.154],[.012,-.022,3.119],.009,flax,M.cloth,4);
    post(m,f,.012,-.022,2.948,.287,.067,.027,rubbed,M.metal,7);
    post(m,f,.012,-.022,2.758,.194,.006,.067,iron,M.metal,7);
  }
  function yard(m,s){
    const f=fix(s,s.z),id=s.ids[0];
    m.pk(s.pk);
    if(id==='netter'){
      for(const x of [-.436,.436]){
        post(m,f,x,.038,-8.35,12.221,.095,.076,oak,M.plank,7);
        post(m,f,x,.038,3.518,.167,.091,.089,elm,M.plank,8);
        post(m,f,x,.038,3.142,.108,.094,.094,iron,M.metal,8);
      }
      beam(m,f,[-.541,netBar.y,netBar.z],[.545,netBar.y,netBar.z],.051,oak,M.plank,7);
      for(let i=0;i<4;i++)board(m,f,-.529,-.254+.165*i,-.283,.53,-.093+.165*i,.01,i%2?alder:oak);
    }else if(id==='spring'){
      // 泉眼引水。多边形石围上稍带缺口，后壁出水。
      post(m,f,0,0,-.836,2.143,.482,.412,slate,M.stone,10);
      post(m,f,0,0,1.015,.213,.421,.433,dust,M.stone,10);
      post(m,f,0,0,1.274,.167,.47,.474,'#b8a489',M.stone,10);
      post(m,f,0,0,1.438,.022,.398,.399,ink,M.stone,10);
      post(m,f,0,-.316,.974,4.76,.132,.144,'#9b9181',M.stone,8,false);
      // 取水点的界碑沿石柱抬头，与后面小巷的出水口分开。水滴浮雕嵌在石上，留出下方壶口。
      post(m,f,0,-.316,5.532,.236,.175,.174,dust,M.stone,8);
      post(m,f,0,-.316,5.763,.345,.196,.017,slate,M.stone,8);
      for(const side of [-1,1]){
        const a=f(0,-.152,5.312),b=f(side*.088,-.195,4.778),c=f(0,-.165,4.571),d=f(0,-.112,4.855);
        m.tri(a,b,d,side===1?'#63847b':'#89a398',M.metal);
        m.tri(b,c,d,side===1?'#47665f':'#63847b',M.metal);
        for(const [u,v] of [[a,b],[b,c]])m.stem(u,v,.011,.011,'#a78350',M.metal,4);
      }
      pipe(m,f,-.303,.142,.056,brass,8);
      post(m,f,0,.125,3.167,.223,.077,.062,iron,M.metal,9);
    }else if(id==='miller'){
      post(m,f,0,0,-.878,2.698,.436,.367,oak,M.plank,9);
      post(m,f,0,0,1.69,.416,.477,.482,'#8e8573',M.stone,14);
      post(m,f,0,0,1.968,.089,.481,.487,iron,M.metal,14,false);
    }else {
      const boat=id==='boatwright';
      for(const x of [-.342,.342])for(const side of [-1,1]){
        beam(m,f,[x,side*.274,boat?-.079:-1.016],[x,-side*.162,1.776],.083,oak);
        post(m,f,x,-side*.152,1.629,.187,.079,.081,iron,M.metal,5);
      }
      board(m,f,-.47,-.196,1.711,.47,.204,2.009,alder);
      if(boat){
        for(let j=0;j<3;j++)board(m,f,-.481,j*.163-.244,2.014,.484,j*.163-.091,2.167,j&1?elm:oak);
        mouldRack(m,f);
      }else{
        board(m,f,-.481,-.185,.743,.486,.177,.921,oak);
        plumbLevel(m,f);
      }
    }
    m.pk(0);
  }
  function buildPort(m){
    m.at(0,0,0);
    for(const s of quays)yard(m,s);
    m.pk(0);
  }
  // 泉井是山泉的引水池。块石基座埋进缓坡，压顶让水缓缓流进靠山侧的铜格栅。
  // 砌缝绕实际柱面走，不用正对街面的整块贴花。水越浅，露出的滤口越多。
  function basin(m,f,n){
    const v=(q,r,h)=>f(r*cos(q),r*sin(q),h);
    const tone=['#938375','#a79582','#8b8073','#9c9080','#948270'];
    for(let row=0;row<2;row++){
      const lo=row?.538:-.619,hi=row?1.019:.522;
      // 靠近时砌缝搭在仍在碰撞层的石筒外。每块两到三道弧面跟随底托的收分，
      // 压顶处微微收边。旧的三角苔痕会在相邻砌石中间嵌进、又从另一面刺出。
      const radius=z=>.482-.07*(z+.836)/2.143;
      for(let i=0;i<9;i++){
        const d=T/9,start=d*(i+.472*row),r=coin(i+row*14,6),fog=coin(i+38,row+3);
        const bottom=lo+.011*sin(i*2.391),top=hi-.012*r;
        const c=mix(tone[(i+row*3)%5],slate,row?.19:.353);
        const shadow=mix(c,ink,.281+.156*fog),edge=mix(c,cream,.176);
        const p=(u,h,bias=0)=>v(start+d*(.014+.966*u),radius(h)+.016+.007*r+bias,h);
        for(let j=0;j<3;j++){
          const a=j/3,b=(j+1)/3,last=top-.051;
          const u=p(a,bottom),w=p(b,bottom),A=p(a,last),B=p(b,last);
          m.quad(u,w,B,A,c,M.rock);
          m.quad(A,B,p(b,top,-.011),p(a,top,-.011),edge,M.rock);
          if(row===0)m.quad(p(a,top,-.011),p(b,top,-.011),p(b,.553,-.023),p(a,.553,-.023),shadow,M.rock);
          if(j===0)m.quad(p(a,bottom,-.036),u,A,p(a,last,-.036),shadow,M.rock);
          if(j===2)m.quad(w,p(b,bottom,-.036),p(b,last,-.036),B,shadow,M.rock);
          if((row&&j===1&&fog>.63)||(j===0&&r>.623)){
            // 从砌石面上取点。灰苔从阴角渗出，向外渐淡成湿石色。
            const mark=(t,y)=>u.map((x,k)=>{
              const a=x*(1-t)+w[k]*t,b=A[k]*(1-t)+B[k]*t;
              return a*(1-y)+b*y;
            });
            const O=f(0,0,0),at=(x,y,h)=>mark(x,y).map((v,k)=>k===2?v:v+(v-O[k])*h);
            const mid=at(.39,.839,.007),ir=.227+.106*r;
            const node=k=>at(.392+ir*cos(k*T/7),.861+.127*sin(k*T/7)*(sin(k*2.9)*.28+.72),.002);
            for(let k=0;k<7;k++)m.tri(mid,node(k),node((k+1)%7),mix(c,'#6a754c',.273+.283*coin(i,k)),M.rock);
          }
        }
      }
    }
    for(let i=0;i<10;i++){
      const a=T*i/10,b=a+T/10*.992,h=1.815+.008*sin(2.7*i);
      const col=i%3?dust:'#b4a08d';
      m.quad(v(a,.443,1.309),v(b,.443,1.309),v(b,.442,h-.064),v(a,.442,h-.064),col,M.stone);
      m.quad(v(a,.442,h-.064),v(b,.442,h-.064),v(b,.432,h),v(a,.432,h),'#b9a88c',M.stone);
      m.quad(v(a,.432,h),v(b,.432,h),v(b,.373,h-.011),v(a,.373,h-.011),'#ceb791',M.stone);
      m.quad(v(a,.373,h-.011),v(b,.373,h-.011),v(b,.36,1.448),v(a,.36,1.448),slate,M.stone);
      m.quad(v(a,.373,h-.011),v(a,.432,h),v(a,.44,1.412),v(a,.36,1.412),'#776b58',M.stone);
    }
    // 井筒潮痕。上游滤槽嵌进出水柱的底部，铜条被水磨出一点暖光。
    for(const h of [1.973,2.106,3.846])post(m,f,0,-.316,h,.043,.151,.15,h>3?dust:'#726454',M.stone,8,false);
    board(m,f,-.102,-.197,1.452,.102,-.173,1.902,'#3b4945',M.stone,3);
    for(let i=-2;i<=2;i++){
      const u=.038*i;
      board(m,f,u-.006,-.174,1.46,u+.006,-.154,1.872,i%2?'#806349':'#a9875b',M.metal,3);
    }
    board(m,f,-.106,-.194,1.84,.106,-.148,1.914,'#8b7652',M.metal,3);
    if(!n)return;
    // 水面和井壁相交，不能高出最矮一块压顶。铜绿与石壁的倒影只在周边。
    const H=1.525+.042*n,c=f(0,0,H);
    for(let i=0;i<20;i++){
      const a=T*i/20,b=T*(i+1)/20;
      const r=.324-.015*cos(i*2.078),R=.324-.015*cos((i+1)%20*2.078);
      const p=v(a,r,H),q=v(b,R,H);
      m.tri(p,q,c,mix('#70aaae','#84ada0',.573+.36*sin(a)),M.metal);
      m.quad(p,v(a,.374,H),v(b,.374,H),q,i<10?'#618783':'#587b72',M.metal);
    }
  }
  function rig(m,f,id,n,r){
    const art=P.WINDOWSILLS;
    if(id==='netter'){
      const mesh=(i,j)=>{
        const a=i/9,u=j/9;
        return [-.421+.842*a,.048+.083*sin(PI*a)*sin(PI*u),3.534-2.093*u-.312*sin(PI*a)*(1+.338*u)];
      };
      for(let i=0;i<=9;i++){
        const [x,y,z]=mesh(i,0);
        if(i%2)m.ball(...f(x,y,z),.049,.134,flax,M.plank,5,7);
        for(let j=0;j<9;j++){
          beam(m,f,mesh(i,j),mesh(i,j+1),.0058,oak,M.cloth,3);
          beam(m,f,mesh(j,i),mesh(j+1,i),.0067,flax,M.cloth,3);
        }
        const [u,v,w]=mesh(i,9);
        m.ball(...f(u,v,w),.038,.118,iron,M.metal,4,6);
      }
      for(let j=0;j<n;j++){
        const x=.215*sin(j*2.396),z=1.688+.444*j,y=.094+(j%3)*.016;
        const c=j&1?sky:'#b5bcaf';
        const body=step(f,x,y,z,.14);
        m.stem(body(-.123,0,.104),body(-.008,.029,.007),.015,.073,pond,M.metal,9);
        m.stem(body(-.014,.029,.006),body(.126,0,.059),.076,.026,c,M.metal,9);
        m.tri(body(-.12,0,.101),body(-.17,.006,.34),body(-.208,0,.009),rust,M.cloth);
        m.ball(...body(.082,.057,.109),.021,.051,ink,M.flat,4,6);
      }
    }
    if(id==='spring'){
      basin(m,f,n);
      // 旧花冠沿世界坐标平移，泉台转过角度后整圈花瓣脱离了水嘴。
      // 青铜底托咬进石柱，叶片沿水管的轴向放射，朝外翻边，铜绿留在凹槽里。
      pipe(m,f,-.256,-.135,.115,iron,10);
      for(let j=0;j<10;j++){
        const a=j*T/10,p=(k,r,q)=>f(r*cos(a+k),q,3.323+K*r*sin(a+k));
        // 铜片卷边埋回底托。出水口有片状铜绿，不留一圈脱离轴座的三角尖。
        const base=p(0,.069,-.13),ridge=p(0,.129,-.108),tip=p(.018,.163,-.138);
        const L=p(-.249,.106,-.135),R=p(.249,.106,-.135),D=p(-.174,.158,-.153),E=p(.181,.158,-.153);
        m.tri(L,ridge,base,'#ab7448',M.metal);
        m.tri(base,ridge,R,'#d5af6a',M.metal);
        m.tri(L,D,ridge,j%2?'#879382':'#ae8252',M.metal);
        m.tri(ridge,E,R,j%2?'#547464':'#91603c',M.metal);
        m.tri(D,tip,ridge,'#b58752',M.metal);m.tri(ridge,tip,E,'#a0754d',M.metal);
        m.quad(D,p(-.17,.151,-.181),p(.18,.151,-.181),E,iron,M.metal);
      }
      for(const y of [-.138,.034])pipe(m,f,y,y+.031,.082,seaIron,9);
      post(m,f,0,.125,3.163,.068,.083,.081,brass,M.metal,9);
      // 压顶石分十瓣。靠近水嘴的一丛从第八、九瓣的砂缝生出，把根留在最高水位以外。
      const joint=T*(9-.004)/10;
      art.herb(m,f,.394*cos(joint),.394*sin(joint),1.752,.368,4);
    }
    if(id==='boatwright'){
      // 按龙骨划线的一副肋样，船板损坏后会抽掉一边等待补料。
      const bands=1+(n>2);
      for(let j=0;j<bands;j++)for(let i=0;i<10;i++){
        const q=(a,h)=>f(-.388+.776*a,j*.171-.108,2.217+h+.481*((a-.5)*2)**2);
        const a=i*.1,b=a+.1;
        m.quad(q(a,0),q(b,0),q(b,.177),q(a,.177),j?oak:elm,M.plank);
      }
      for(let j=0;j<9;j++){
        const a=j*T/9;
        m.ball(...f(.115+.136*cos(a),-.168+.046*sin(a),2.969+.376*sin(a)),.044,.117,alder,M.plank,4,6);
      }
      beam(m,f,[.082,-.196,2.186],[.187,-.147,3.166],.031,iron,M.metal);
      beam(m,f,[-.418,.176,2.294],[-.088,.139,2.341],.036,oak);
      beam(m,f,[-.365,.069,2.308],[-.32,.204,2.293],.068,iron,M.metal,6);
    }
    if(id==='miller'){
      for(let j=0;j<14;j++){
        const a=T*j/14,b=a+T/28;
        beam(m,f,[.37*cos(a),.37*sin(a),.234],[.335*cos(b),.335*sin(b),1.698],.039,alder,M.plank,5);
      }
      if(n)for(let j=0;j<6+n;j++){
        const a=j*2.37;
        m.ball(...f(.397*cos(a),.397*sin(a),2.125),.021,.041,cream,M.soil,3,5);
      }
    }
    if(id==='builder'){
      for(let j=0;j<n;j++){
        const x=-.157+.15*(j%3),z=1.117+.32*floor(j/3);
        beam(m,f,[x,-.187,z],[x,.184,z],.09,oak,M.plank,7);
        beam(m,f,[x,.179,z],[x,.196,z],.081,flax,M.plank,7);
      }
      // 手刨和包铜曲尺。
      board(m,f,-.499,-.142,2.009,.514,.158,2.333,elm);
      for(const x of [-.418,-.331,-.244]){
        beam(m,f,[x,-.129,2.348],[x,.131,2.348],.006,ink);
      }
      board(m,f,-.156,-.105,2.333,.325,.099,2.687,alder);
      board(m,f,-.164,-.087,2.319,.332,.105,2.397,iron,M.metal);
      beam(m,f,[.041,-.005,2.396],[.11,.005,2.893],.052,slate,M.metal,6);
      for(let i=0;i<11;i++){
        const point=a=>[.396+.052*cos(a),.063+.084*sin(a),2.36+.131*a];
        beam(m,f,point(.593*i),point(.593*(i+1)),.012,flax,M.cloth,4);
      }
    }
  }
  function port(m,o,account){
    if(!account?.port||!o.player)return;
    const {port:a,pool:l}=account,t=o.t||0;
    for(const p of quays){
      const dist=hypot(p.u-o.player.u,p.v-o.player.v);
      if(dist>14.151)continue;
      const f=fix(p,p.z),id=p.ids[0];
      const n=id==='netter'?levels(l.river,4,18):id==='spring'?levels(a.spring.head,5,475):
        id==='boatwright'?levels(a.tools.hull,4,100):id==='builder'?levels(l.wood,6,22):levels(l.grain,5,19);
      P.g3.detail(m,'rig-'+id+'-'+n,g=>rig(g,f,id,n),p.pk);
      m.pk(p.pk);
      if(id==='miller'){
        const moving=P.METRO?.ecology?.worker(account,id)?.active;
        const spin=moving?t*1.466:0;
        const face=step(f,0,0,0,spin);
        post(m,face,0,0,2.158,.426,.438,.444,'#b5a78d',M.stone,16);
        post(m,face,0,0,2.562,.11,.118,.126,iron,M.metal,9);
        for(let k=0;k<9;k++){
          const v=step(face,0,0,0,T*k/9);
          beam(m,v,[.119,0,2.598],[.408,.082,2.598],.0092,slate,M.stone,4);
        }
        post(m,face,0,0,2.544,.607,.038,.046,iron,M.metal,7);
        beam(m,face,[0,0,3.076],[.328,.034,3.076],.047,oak);
        post(m,face,.312,.033,3.056,.564,.038,.046,alder,M.plank,7);
      }
      if(id==='spring'&&n){
        const H=1.525+.042*n;
        // 水流出嘴后略微收束，亮边随水向下移动。下端与当前蓄水高度相接。
        const jet=(i,j)=>{
          const q=i*.25,w=sin(PI*q),a=T*j/7+.073*q;
          const r=(.021+.0031*n)*(1-.293*q+.11*w*sin(t*14-q*11+j*.173));
          return f(.004*w*sin(19*q-t*10)+r*cos(a),.125+.014*w+r*sin(a),3.178-q*(3.178-H));
        };
        const rings=[];
        for(let i=0;i<=4;i++){
          const row=[];
          for(let j=0;j<7;j++)row.push(jet(i,j));
          row.push(row[0]);rings.push(row);
        }
        for(let i=0;i<4;i++)for(let j=0;j<7;j++){
          const shine=.228+.113*cos(i*2.615+j*.52-t*14);
          const c=j===2?mix(sky,cream,.34+shine):j===5?pond:mix(aqua,sky,shine);
          m.quad(rings[i][j],rings[i][j+1],rings[i+1][j+1],rings[i+1][j],c,M.flat);
        }
        const b=t*1.644%1;
        // 水滴从水嘴方向入池。窄的亮边在落水周围展开，先长出、再在池壁前消开。
        for(let j=0;j<21;j++){
          if(j===3||j===7||j===8||j===18)continue;
          const wave=(u,r)=>{
            const a=T*u/21,d=.045+.147*b+.009*sin(a*4-b*3)+r;
            return f(d*cos(a),.125+d*sin(a),H+.008);
          };
          const dr=.0034+.005*sin(PI*b),c=mix('#539295','#e1deb9',(.472+.287*sin(.471*j))*sin(b*PI));
          m.quad(wave(j,-dr),wave(j,dr),wave(j+1,dr),wave(j+1,-dr),c,M.flat);
        }
      }
      m.pk(0);
    }
  }

  P.CRAFTYARDS={build,fittings,field,port,posts,district,treadInk,cityWork,quays,buildPort};
  (P.geometryModules||={}).craftyards=craftyards;
})();
