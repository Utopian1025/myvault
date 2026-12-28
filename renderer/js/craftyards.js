// 五处腹地的共用工场。桌子、值勤人、玩家站位与地图都用同一张平面。
// 由线程载入的部分只依赖地形。收成、流通和劳作永远跟随存档的真实仓账。
(function craftyards(){
  'use strict';
  const P=window.PP,C=P.COVE,M=P.g3.MAT;
  const {step,beam,board,post,mix,screen,coin}=P.QUARTER.kit;
  const {cos,sin,PI,min,max,hypot,atan2,abs,round,floor}=Math,T=2*PI,K=2.83/1.155;
  const ink='#51372d',alder='#976441',oak='#774e36',bark='#644537',elm='#be8754',walnut='#856142',
    iron='#504c49',brass='#ca9351',slate='#697577',grain='#d79f51',flax='#e3c282',cream='#ecdebe',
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
  function forecourt(world,a,i){
    const [,,,nm,sign,ids]=a,[u,v,angle]=P.COUNTRY3D?.stalls?.[world]||a,dx=cos(angle),dy=sin(angle);
    const uv=(x,y)=>[u+dy*x+dx*y,v-dx*x+dy*y];
    return {id:'post-'+world,world,pk:bench+i,worker:true,regional:true,nm,sign,ids,u,v,uv,
      get z(){return P.DEST.walkZ(world,u,v);},stand:uv(0,3.041),yaw:atan2(-dy,-dx),pitch:world==='forest'?-.491:-.506};
  }
  const posts=Object.entries(districts).map(([k,v],i)=>forecourt(k,v,i));
  const district=k=>posts.find(p=>p.world===k);
  const cityWork={
    netter:[41.818,27.767,-.214,42.043,30.911,-1.309],
    boatwright:[36.821,19.85,.119,36.631,23.231,-1.178],
    // 取水人站在泉眼东侧对着水嘴，西侧留出从巷口望向门槛的视线。
    // 井台内缘给水壶留空，客人顺着石道可同时看到泉眼与正门。
    spring:[-7.608,22.599,2.023,-5.163,22.286,3.732],
    miller:[9.168,22.919,1.19,12.214,24.259,3.142],
    builder:[52.237,4.209,-1.181,54.824,5.469,-2.225]
  };
  // 锯制木桌的穿榫、束腰与托板。留出腿脚，侧面能看见斜撑。
  function trestle(m,f,y,pigment,low=false){
    for(const d of [-1,1]){
      const x=.473*d;
      beam(m,f,[1.024*x,y,-.127],[.857*x,y,2.51],.078,oak,M.plank,6);
      beam(m,f,[x*.976,y,.846],[.156*d,y,2.28],.047,alder);
      beam(m,f,[1.015*x,y,.186],[1.005*x,y,.41],.092,iron,M.metal,6);
      board(m,f,.86*x-.074,y-.096,2.124,.86*x+.074,y+.096,2.38,pigment);
      if(!low){
        post(m,f,.878*x,y+.086,2.19,.156,.031,.032,elm,M.plank,4);
        board(m,f,x-.053,y-.05,1.081,x+.053,y+.05,1.417,elm);
      }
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
  function table(m,f,id,o){
    const orchard=id==='orchard',farm=id==='farm',dairy=id==='pasture';
    const color=orchard?rust:farm?pine:dairy?pond:'#426e62';
    trestle(m,f,-.342,color,dairy);
    trestle(m,f,.342,color,dairy);
    for(const q of [-1,1]){
      board(m,f,q*.48-.038,-.389,2.181,q*.48+.038,.398,2.573,alder);
      if(orchard||dairy){
        beam(m,f,[q*.464,-.337,.864],[q*.452,.336,.863],.047,oak);
      }else beam(m,f,[q*.455,-.328,1.346],[q*.455,.346,1.345],.031,alder);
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
    board(m,f,-.569,.35,2.16,.572,.406,2.519,color);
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
    if(id==='garden'){
      tub(m,f,.142,.016,2.79,.429,.707,14);
      pump(m,f);
    }
  }
  function pump(m,f){
    // 带配重的水槽摆臂。没有电动马达，压柄的转轴与把手共轴。
    const x=-.41,y=-.126;
    post(m,f,x,y,2.741,.306,.173,.132,iron,M.metal,10);
    post(m,f,x,y,2.974,1.864,.112,.096,pine,M.metal,12);
    for(const a of [3.107,4.286,4.571]){
      post(m,f,x,y,a,.086,.131,.143,brass,M.metal,11);
    }
    post(m,f,x,y,4.731,.209,.146,.037,pine,M.metal,12);
    post(m,f,x,y,4.913,.087,.043,.038,brass,M.metal,10);
    beam(m,f,[-.375,y,4.118],[-.022,y,4.118],.056,pine,M.metal,9);
    const curve=t=>[-.022+.116*sin(PI*.5*t),y,3.88+.238*cos(.5*PI*t)];
    for(let i=0;i<6;i++)beam(m,f,curve(i/6),curve((i+1)/6),.057,pine,M.metal,7);
    post(m,f,.094,y,3.735,.149,.073,.061,brass,M.metal,9);
    post(m,f,.094,y,3.704,.045,.045,.049,ink,M.metal,10);
    beam(m,f,[x-.135,y,4.55],[x+.135,y,4.55],.047,iron,M.metal,8);
  }
  function skep(m,f){
    // 麦秸蜂箱，风吹不到的背面加两根柳条肋。
    const x=.202,y=-.022;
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
  function kiln(m,f,o){
    // 夯泥闷窑。窑脚砌石微有错缝，弓形口砌的是陶砖，烟从顶上的小气眼逸出。
    const ell=(a,r,z)=>f(sin(a)*r*1.244,cos(a)*r,z);
    const belly=[[.458,-.23],[.47,.533],[.443,1.791],[.421,2.096],[.365,2.661],[.261,3.12],[.141,3.297]];
    const n=19;
    for(let k=1;k<belly.length;k++){
      const [a,h]=belly[k-1],[b,H]=belly[k];
      for(let j=0;j<n;j++){
        const l=j*T/n,r=l+T/n,clay=mix(brick,k>3?'#705042':dust,coin(k,j)*.318+k*.041);
        m.quad(ell(l,a,h),ell(r,a,h),ell(r,b,H),ell(l,b,H),clay,M.plaster);
      }
    }
    for(let i=0;i<2;i++)for(let j=0;j<15;j++){
      const l=T*(j+i*.45)/15,r=l+.394,h=.356*i-.108,Z=h+.342;
      const face=.485-.009*coin(i,j),c=mix('#787068',dust,coin(j,i+2));
      m.quad(ell(l,face,h),ell(r,face,h),ell(r,face,Z),ell(l,face,Z),c,M.stone);
      m.quad(ell(l,face,Z),ell(r,face,Z),ell(r,.448,Z),ell(l,.448,Z),dust,M.stone);
    }
    const door=(t,r,y)=>f(r*cos(t),y,1.048+K*r*sin(t));
    for(let d of [-1,1])for(let j=0;j<4;j++){
      const u=d*.235;
      board(m,f,u-.041,.367,.056+j*.244,u+.041,.495,.29+j*.244,j&1?brick:rust,M.stone);
    }
    screen(m,f,-.197,.483,.109,.197,1.061,'#332c2b',M.flat);
    for(let i=0;i<9;i++){
      const a=i*PI/9,b=a+.337,r=i===4?.297:.277,c=i===4?dust:mix(brick,rust,coin(i));
      m.quad(door(a,r,.498),door(b,r,.498),door(b,.191,.498),door(a,.191,.498),c,M.stone);
      m.quad(door(a,r,.498),door(b,r,.498),door(b,r,.346),door(a,r,.346),brick,M.stone);
      m.tri(f(0,.483,1.051),door(a,.197,.483),door((i+1)*PI/9,.197,.483),'#332c2b');
    }
    post(m,f,0,0,3.22,.453,.189,.129,bark,M.stone,13);
    post(m,f,0,0,3.563,.162,.17,.184,brick,M.stone,13);
    post(m,f,0,0,3.716,.02,.118,.121,soot,M.flat,13);
    // 护林人一侧放进窑前截好的薪材。沿木架两根横担平堆，年轮和劈开的断面朝操作侧。
    for(const x of [.807,1.366]){
      beam(m,f,[x,-.657,-.106],[x,-.657,1.689],.052,bark,M.plank,7);
      beam(m,f,[x,-.059,-.112],[x,-.059,1.172],.051,bark,M.plank,7);
      beam(m,f,[x,-.682,.175],[x,-.016,.175],.072,oak,M.plank,7);
      beam(m,f,[x,-.612,.121],[x,-.112,.861],.044,walnut);
    }
    for(let k=0;k<6;k++){
      const row=k<3?0:k<5?1:2,j=k<3?k:k<5?k-3:0;
      const y=-.539+.181*j+row*.077,z=.459+.317*row,r=.079+.009*coin(7,k);
      const end=.699-.041*coin(k,21),start=1.454+.123*coin(k,88),Z=z+.047*sin(2*k);
      beam(m,f,[start,y,z],[end,y,Z],r,k%2?oak:bark,M.bark,9);
      for(const [u,d,h] of [[start,1,z],[end,-1,Z]]){
        beam(m,f,[u,y,h],[u+d*.016,y,h],.077,d===1?elm:alder,M.plank,9);
        beam(m,f,[u+d*.014,y,h],[u+d*.021,y,h],.041,walnut,M.plank,8);
        beam(m,f,[u+d*.018,y,h],[u+d*.024,y,h],.029,elm,M.plank,8);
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
      beam(m,f,[x,-.793,2.799],[x,-.793,2.916],.046,brass,M.metal,6);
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
    if(id==='forest')kiln(m,f,o);else table(m,f,id,o);
    m.pk(0);
  }
  function grainStalk(m,f,x,y,z,k,s=1,fresh=false){
    const a=k*2.384,lean=.076*s,dx=lean*cos(a),dy=lean*sin(a);
    const local=(u,v,h)=>f(x+dx*h+u*s,y+dy*h+v*s,z+s*h);
    const c=fresh?'#92a45d':'#e5ba63';
    beam(m,local,[0,0,-.082],[0,0,1.292],.009*s,c,M.leaf);
    for(let i=0;i<3;i++){
      const a=i*2.37+k*1.693,du=.083*cos(a),dv=.083*sin(a);
      const h=.21+i*.173;
      m.tri(local(0,0,h),local(du-.14*dv,dv+.14*du,h+.352),local(du*1.58,dv*1.58,h+.396),c,M.leaf);
      m.tri(local(0,0,h),local(du+.195*dv,dv-.195*du,h+.31),local(du*1.58,dv*1.58,h+.396),fresh?fern:grain,M.leaf);
    }
    for(let i=0;i<9;i++){
      const b=k*1.72+i*2.43,j=.96+i*.047,sz=.026*(1.175-i*.02);
      const u=cos(b)*sz,v=sin(b)*sz;
      m.quad(local(0,0,j-.044),local(u+v,v-u,j+.073),local(u*1.046,v*1.046,j+.167),local(u-v,v+u,j+.073),i%2?c:flax,M.cloth);
      m.tri(local(u,v,j+.124),local(u*1.42,v*1.42,j+.142),local(u*1.838,v*1.838,j+.321),flax,M.cloth);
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
      case 'forest':return [a.kiln?(a.kiln.ready>b.slot?1:2):0,levels(l.wood,5,24)];
    }
  }
  function bits(m,f,p,n,k){
    const art=P.WINDOWSILLS;
    if(!art)return;
    if(p.world==='farm'){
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
      art.glaze(m,f,.326,-.145,2.81,.761,aqua,0,true);
      art.glaze(m,f,.221,.275,2.81,.408,cream,2);
      art.willow(m,f,.169,.059,.999,.767);
      for(let j=0;j<n;j++){
        const r=j===3?0:.129,a=j*2.163;
        m.ball(...f(.169+r*cos(a),.059+r*sin(a),1.55+(j===3?.172:0)),.092,.271,j%2?cream:flax,M.plaster,6,8);
      }
      if(k)for(let j=0;j<k*4;j++){
        const x=-.341+coin(21,j)*.194,y=-.206+coin(41,j)*.367,l=.467+.678*coin(j,11);
        m.tri(f(x,y,1.012),f(x+.028,y+.033,1.002),f(x-.132,y+.03,1.083+l),j%3?flax:fern,M.leaf);
      }
    }
    if(p.world==='garden'){
      // 刚洗的萝卜。根尖、肩部和叶冠各有方向，未收菜时只留沥水板。
      board(m,f,-.591,.143,2.793,-.282,.413,2.861,elm);
      for(let j=0;j<n;j++){
        const x=-.543+.105*j,y=.326,z=3.046+.026*j;
        const top=f(x+.04,.133,z),base=f(x,y,z);
        m.stem(top,base,.058,.037,'#c5713d',M.plaster,7);
        m.stem(base,f(x-.021,.464,2.934),.037,.008,grain,M.plaster,7);
        art.herb(m,f,x+.046,y-.181,z,.245+k*.018,j);
      }
    }
    if(p.world==='orchard'){
      const x=-.298,y=-.132;
      art.willow(m,f,x,y,2.818,.729);
      for(let j=0;j<n;j++){
        const a=T*j/6+.581,r=j===6?0:.145,z=3.223+(n>2?.096:0)+(j===6?.171:0);
        const X=x+r*cos(a),Y=y+r*sin(a);
        m.ball(...f(X,Y,z),.1,.228,j%3===1?red:j%3?grain:rust,M.plaster,6,9);
        beam(m,f,[X,Y,z+.194],[X+.019,Y+.008,z+.319],.014,oak);
        m.quad(f(X+.013,Y,z+.278),f(X+.06,Y+.037,z+.328),f(X+.114,Y,z+.354),f(X+.048,Y-.027,z+.301),leaf,M.leaf);
      }
      art.glaze(m,f,-.382,.296,2.812,.346,honey,2);
      for(let j=0;j<k;j++)art.glaze(m,f,-.287+.193*j,.084,.998,.478,honey,3);
    }
    if(p.world==='forest'){
      if(n){
        for(let j=0;j<5;j++){
          const x=.151*cos(j*2.38),z=.329+.163*j;
          beam(m,f,[x,-.062,z],[x*.471,.492,z+.032],.069,n===2?soot:oak,M.plank,6);
        }
      }
      for(let j=0;j<k;j++){
        const x=-.391-.033*j,z=.095+(.082+j*.042);
        beam(m,f,[x,.215,z],[x,-.216,z+.182+j*.119],.062,j%2?alder:oak,M.plank,7);
      }
    }
  }
  function field(m,p,o,account){
    const eye=o.player||o.viewer;
    if(!p||!account?.port||!eye)return;
    const d=hypot(eye.u-p.u,eye.v-p.v);
    if(d>19.155)return;
    const f=fix(p,p.z),id=p.world,t=o.t||0,data=account.port;
    const [n,k]=rich(p,account);
    P.g3.detail(m,'harvest-'+id+'-'+n+'-'+k,g=>bits(g,f,p,n,k),p.pk);
    const shift=who=>P.METRO?.ecology?.worker(account,who);
    const wind=sin(t*1.166)*.5+.5;
    const moving=who=>{
      const at=P.VILLAGE_BOOK?.gesture?.(who);
      if(!at)return 0;
      const u=min(1,max(0,(performance.now()-at)/1712));return sin(u*PI);
    };
    m.pk(p.pk);
    if(id==='forest'&&n===1){
      for(let i=0;i<4;i++){
        const a=(t*.294+.25*i)%1;
        m.ball(...f(.102*a*sin(t*1.648+i)+a*.312,.213*a,3.849+2.034*a),.058+.09*sin(a*PI),.246,a>.65?dust:'#7c7973',M.cloth,4,6);
      }
    }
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
    const angle=atan2(s[4]-v,s[3]-u),dx=cos(angle),dy=sin(angle);
    return {id:'post-'+key,ids:[key],world:'metro',pk:7575+i,nm,sign,u,v,worker:true,regional:true,town:true,stand,
      yaw:atan2(v-s[4],u-s[3]),targetHeight:height,get pitch(){
        const z=this.z+height-C.walkZ(...stand)-7.2;
        return atan2(z,K*hypot(u-s[3],v-s[4]));
      },
      get z(){return key==='netter'?1.25:C.walkZ(u,v);},uv:(x,y)=>[u+dy*x+dx*y,v-dx*x+dy*y]};
  });
  // 轴架和台座进入碰撞网格，散放的渔网、刨花和容器按距离绘制。
  // 横管的轴线指向当地街面，断面的纵半径按场景高度比例还原。
  function pipe(m,f,y,Y,r,col,k){
    const at=(i,v)=>f(r*cos(T*i/k),v,3.323+r*K*sin(T*i/k));
    for(let i=0;i<k;i++)m.quad(at(i,y),at(i,Y),at(i+1,Y),at(i+1,y),col,M.metal);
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
      beam(m,f,[-.541,.038,3.592],[.545,.038,3.592],.051,oak,M.plank,7);
      for(let i=0;i<4;i++)board(m,f,-.529,-.254+.165*i,-.283,.53,-.093+.165*i,.01,i%2?alder:oak);
    }else if(id==='spring'){
      // 泉眼引水。多边形石围上稍带缺口，后壁出水。
      post(m,f,0,0,-.836,2.143,.482,.412,slate,M.stone,10);
      post(m,f,0,0,1.015,.213,.421,.433,dust,M.stone,10);
      post(m,f,0,0,1.274,.167,.47,.474,'#b8a489',M.stone,10);
      post(m,f,0,0,1.438,.022,.398,.399,ink,M.stone,10);
      post(m,f,0,-.316,.974,3.287,.132,.144,'#9b9181',M.stone,8);
      post(m,f,0,-.316,3.954,.137,.175,.174,dust,M.stone,8);
      post(m,f,0,-.316,4.089,.355,.196,.017,slate,M.stone,8);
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
      }else board(m,f,-.481,-.185,.743,.486,.177,.921,oak);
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
      const lo=row?.538:-.619,hi=row?1.018:.52;
      const p=(a,z,dist=0)=>v(a,.482-.07*(z+.836)/2.143+.003+dist,z);
      for(let i=0;i<7;i++){
        const d=T/7,a=d*(i+.407*row),b=a+d*.977;
        const z=lo+.014*sin(i*2.391);
        const c=tone[(i+row*3)%5],dark=mix(c,slate,row?.14:.408);
        for(let j=0;j<3;j++){
          const t=a+(b-a)*j/3,e=t+(b-a)/3;
          const r=j===2?-.002:.003;
          m.quad(p(t,z,.004),p(e,z,r),p(e,hi,r),p(t,hi,.004),j===2?dark:c,M.rock);
          if(!row)m.quad(p(t,hi,.007),p(e,hi,.007),p(e,hi+.017,.002),p(t,hi+.017,.002),'#5e5d4f',M.rock);
        }
        if(!row||i%3===1){
          const a1=a+.066,a2=b-.054;
          m.tri(p(a1,hi-.009,.009),p(a2,hi-.014,.01),p(a+.364,hi-.168-.235*coin(i,6),.009),row?'#726953':'#6b7446',M.moss);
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
        const l=p(-.24,.12,-.136),r=p(.24,.12,-.136),base=p(0,.069,-.129);
        const tip=p(.046,j%2?.191:.166,-.157),ridge=p(0,.123,-.107);
        m.tri(l,ridge,base,'#ab7448',M.metal);
        m.tri(base,ridge,r,'#d5af6a',M.metal);
        m.tri(l,tip,ridge,j%2?'#789080':'#c4924b',M.metal);
        m.tri(ridge,tip,r,j%2?'#4f6d5e':'#94663f',M.metal);
      }
      for(const y of [-.138,.034])pipe(m,f,y,y+.031,.082,brass,9);
      post(m,f,0,.125,3.163,.068,.083,.081,brass,M.metal,9);
      art.herb(m,f,.176,-.329,1.745,.368,4);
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
        for(let j=0;j<9;j++){
          const ripple=a=>[(.058+.15*b)*cos(a),.125+(.058+.15*b)*sin(a),H+.023];
          if(j!==3&&j!==7)beam(m,f,ripple(T*j/9),ripple(T*(j+1)/9),.006,cream,M.metal,3);
        }
      }
      m.pk(0);
    }
  }

  P.CRAFTYARDS={build,field,port,posts,district,cityWork,quays,buildPort};
  (P.geometryModules||={}).craftyards=craftyards;
})();
