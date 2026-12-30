// 同一岸线向下延伸的岩体。顶圈直接取地表切割点，底面可由风隼艇绕行。
// 高度单位和水平格不同。每座岛的岩层厚度、倾向、基岩、风化与含水各自定义。
(function loadIsleRoots(){
  'use strict';
  const P=window.PP;
  const {abs,atan2,cos,sin,hypot,PI,sqrt,min,max,floor}=Math,TAU=PI*2;
  const sat=v=>max(0,min(v,1)),lerp=(a,b,r)=>a+(b-a)*r;
  const rgb=a=>typeof a==='string'?P.g3.hex(a):a;
  const mix=(a,b,k)=>{
    a=rgb(a);b=rgb(b);k=sat(k);
    return [lerp(a[0],b[0],k),lerp(a[1],b[1],k),lerp(a[2],b[2],k)];
  };
  const tone=(a,k)=>a.map(v=>sat(k*v));
  const angle=p=>atan2(p[1]-24,p[0]-24);
  const hash=(a,b=0)=>{const h=sin(a*473.293+b*33.723)*19015.49;return h-floor(h);};
  const dot=(p,q)=>p[0]*q[0]+p[1]*q[1]+p[2]*q[2];
  const tilt=(x,y,z)=>{const l=hypot(x,y,z)||1;return [x/l,y/l,z/l];};
  // 列依次为断层形、深度、偏心、倾向、地表/裂隙/基岩/风化面/深层、垂生植物密度。
  // 相对本地原点的常年外海水位。后台只装地形模块；和主世界海面逐岛校验。
  const tide={metro:-52,sea:.23,beach:.23,lake:-38};
  const waterline=id=>tide[id];
  const beds={
    farm:       ['bench',43,.21, 2.91,'#909051','#655445','#a38468','#cab086','#4f5360',.37],
    garden:     ['ledge',37,.09,-1.31,'#91a45f','#635744','#aa9276','#bbaf90','#525562',.46],
    orchard:    ['bench',48,.27,-2.33,'#859253','#735849','#a17866','#c4a286','#534958',.57],
    pasture:    ['spur', 40,.24, 1.17,'#969551','#7b6552','#91806b','#d1bb91','#525365',.38],
    coffee:     ['rift', 52,.15, 2.05,'#738947','#5e503f','#8d735f','#b89972','#414754',.77],
    forest:     ['spur', 59,.17,-1.03,'#678049','#524a3b','#787565','#ad9f7d','#384655',.83],
    savanna:    ['mesa', 44,.24, 2.21,'#bca05a','#7b533e','#b47950','#dbab73','#694555',.07],
    desert:     ['mesa', 52,.30,-1.87,'#d3a465','#936248','#c18456','#e7b97d','#774b4b',0],
    jungle:     ['rift', 66,.18,  .64,'#5c8844','#45423d','#747357','#989066','#344857',1],
    lake:       ['ledge',45,.16,-.55,'#779156','#61554c','#7f806f','#bcc1a0','#40566a',.64],
    brook:      ['spur', 53,.21, 1.85,'#69874d','#4f5141','#748179','#b19e7c','#344e5c',.69],
    beach:      ['chalk',39,.22,-.84,'#d0ba8f','#887557','#b4a281','#e0cba0','#475e68',.13],
    sea:        ['chalk',46,.11, 2.49,'#819981','#505e56','#879989','#bfbf96','#345467',0],
    mountain:   ['rift', 69,.24,-.53,'#81935b','#5d574f','#868079','#b4a88e','#3c4253',.21],
    antarctic:  ['ice',  46,.31,  .55,'#e9f5f5','#6794a5','#93bcc6','#d9edef','#284c6c',0],
    snow:       ['ice',  37,.17,-1.49,'#dfe8e8','#617886','#849da7','#c1dde3','#3a4d63',0],
    academy:    ['karst',63,.08, 2.09,'#759077','#414958','#696d7a','#abb3a6','#343455',.34],
    metro:      ['ledge',59,.13,-.91,'#85855b','#584d41','#95826e','#c3ac84','#474454',.27]
  };
  // 断崖、退蚀凹槽、持水肩台、破口与崩落坡。剖面沿山脊转折，不做平行纬线。
  const shapes={
    bench: [1,.991,.964,.931,.903,.932,.9,.753,.717,.639,.556,.444,.224,.09],
    ledge: [1,.995,.971,.925,.894,.861,.857,.809,.822,.853,.744,.553,.212,.08],
    spur:  [1,.994,.981,.961,.883,.856,.72,.665,.581,.477,.471,.403,.244,.086],
    mesa:  [1,.999,.97,.951,.923,.853,.839,.848,.767,.728,.786,.624,.344,.21],
    chalk: [1,.999,.982,.946,.856,.867,.841,.872,.82,.659,.607,.565,.364,.123],
    rift:  [1,.997,.98,.957,.879,.774,.705,.573,.517,.438,.381,.288,.137,.059],
    karst: [1,.998,.988,.968,.954,.854,.807,.744,.599,.53,.42,.298,.217,.09],
    ice:   [1,.994,.983,.979,.969,.946,.928,.934,.911,.841,.751,.681,.431,.267]
  };
  // 每座浮岛先定剥蚀面下还连成一体的硬岩。岛心为原点，横纵各一为一个半径。
  // 每条是中心、长短两轴、走向、保存厚度。长条形的背斜、断开的双脊和台地残丘
  // 会在不同方向交错遮挡。共用岛顶切点，内圈不再沿直母线走向人为指定的尖端。
  const remnants={
    farm:   [[-.24,.04,.67,.34,-.63,.81],[.36,.26,.34,.28,.29,.41],[.28,-.44,.42,.17,-.24,.63],[-.42,-.43,.22,.19,-.6,.33]],
    garden: [[-.45,-.23,.37,.37,.22,.38],[.33,.23,.61,.32,-.41,.84],[.26,-.38,.46,.18,.4,.62],[-.34,.37,.32,.16,-.36,.5]],
    orchard:[[.34,-.07,.81,.33,1.32,.87],[-.38,-.28,.46,.25,1.05,.58],[-.38,.43,.33,.24,-.74,.39]],
    pasture:[[-.36,.24,.6,.4,.98,.71],[.35,-.23,.61,.34,1.2,.51],[.1,.36,.32,.19,.7,.98],[-.23,-.53,.38,.22,.86,.38]],
    coffee: [[-.33,-.04,.81,.24,1.08,1],[.32,.19,.55,.22,1.09,.62],[.32,-.43,.34,.3,.93,.81],[-.55,.41,.44,.22,1,.69]],
    forest: [[-.28,.25,.67,.37,-.49,.75],[.37,.24,.49,.22,1.07,.47],[-.11,-.42,.55,.26,-.2,1],[-.53,-.16,.27,.21,-.44,.43]],
    savanna:[[-.12,.21,.61,.51,-.24,.67],[.4,-.33,.48,.37,-.23,.96],[-.41,-.37,.43,.18,-.5,.35]],
    desert: [[-.33,-.17,.59,.46,.35,.82],[.17,.42,.64,.35,.24,.48],[.53,-.32,.48,.22,1.18,.66]],
    jungle: [[-.45,-.19,.67,.22,.72,.87],[.26,-.43,.55,.27,.57,1],[.37,.27,.45,.38,1.05,.47],[-.42,.5,.33,.25,.73,.57]],
    brook:  [[-.48,.01,.56,.28,1.22,.9],[.26,.32,.6,.39,.43,.63],[.31,-.39,.52,.23,.57,1.04],[-.17,-.54,.29,.2,.27,.51]],
    mountain:[[-.24,-.27,.74,.29,-.44,1.02],[.1,.27,.81,.22,-.38,.58],[.39,.32,.36,.27,-.4,.92],[-.52,.26,.41,.23,-.36,.41]],
    academy:[[-.28,-.36,.68,.25,.69,.56],[.34,.1,.66,.32,.69,.94],[-.31,.37,.52,.23,.67,.89],[.42,-.34,.33,.16,.64,.73]],
    antarctic:[[-.13,-.23,.85,.41,-.25,.59],[-.33,.36,.51,.39,.79,.79],[.46,.25,.47,.31,.71,.45]],
    snow:   [[.27,-.05,.72,.38,.62,.78],[-.48,-.12,.61,.33,1.03,.51],[-.14,.53,.64,.23,.28,.34]],
    home:   [[-.37,-.24,.41,.36,.33,.72],[.18,.29,.83,.39,-.42,.84],[.4,-.37,.52,.21,-.3,.51],[-.46,.41,.4,.25,-.39,.41]]
  };
  const normStone=(a,b,c)=>{
    const u=b[0]-a[0],v=b[1]-a[1],z=(b[2]-a[2])*.408127;
    const s=c[0]-a[0],t=c[1]-a[1],h=(c[2]-a[2])*.408127;
    return tilt(v*h-z*t,z*s-u*h,u*t-v*s);
  };
  function mantle(m,id,lip,profile,seed,sparse=false){
    const [type,depth,,wind,,,core,lime,foot]=profile;
    const home=id==='home',ice=type==='ice',slab=type==='mesa'||ice,cut=type==='rift'||type==='karst';
    const M=P.g3.MAT,noise=(x,y)=>hash(seed+x,y),size=home?30:25;
    const count=lip.length,dir=remnants[id][0][4],W=cos(dir),V=sin(dir);
    const plans=remnants[id].map(([x,y,l,w,a,g])=>({x,y,l,w,c:cos(a),s:sin(a),g}));
    const lips=lip.map(t=>t.p);
    const xy=(x,y)=>{
      // 沿两组错断的节理切出台阶。侧影与仰看时的暗缝源自同一处侵蚀。
      let u=(x-24)/size,v=(y-24)/size;
      const a=u*W+v*V,b=v*W-u*V;
      const q=a+.112*cos(b*5.34-wind)+.03*sin(b*31.3);
      const f=b+.096*sin(q*3.4+wind)+.025*sin(q*18.51+wind);
      let amp=0,base=0;
      for(const p of plans){
        const X=u-p.x,Y=v-p.y,i=abs((X*p.c+Y*p.s)/p.l),j=abs((Y*p.c-X*p.s)/p.w);
        const d=max(i,j)*.814+.186*hypot(i,j);
        const lip=d+.096*sin(q*11+wind)+.046*sin(f*22-q*8);
        const face=sat((1.08-lip)*(slab?5.2:2.94)),side=sat(1.15-d);
        const c=(.49*face+.51*side)*p.g;
        base=max(base,min(c,amp));
        amp=max(c,amp);
      }
      const split=sin(f*(cut?19.73:15.7)+.74*sin(q*3.39)+wind);
      const notch=sin(q*11.55+.93*f+wind*5.3);
      const joint=sat(1.-abs(split)*3.6)+.56*sat(1.-abs(notch)*4.8);
      let shelf=.68*amp+.23*sat(amp*2.71)+.09*base;
      shelf+=.061*sin(f*13.6+2.21*q)+.034*sin(q*11.91+wind)+.028*sin(17.51*q-14.43*f);
      const loss=joint*(cut?.193:ice?.115:.128);
      const raw=sat(shelf-loss);
      const stage=raw*(slab?3.68:cut?5:4.27),fract=stage-floor(stage);
      const bevel=fract-sat((fract-.36)*3.2);
      const thick=sat(raw-(slab?.155:.086)*bevel);
      return {thick,groove:sat(joint*.82+.212*base),q,f};
    };
    const stone=(x,y,r,edge,chip)=>{
      const {thick,groove,q,f}=xy(x,y);
      const bevel=sat((1-r)*2.87),ridge=thick*(cut?1.:.936);
      const low=home?35.4:depth*(cut?.357:slab?.437:.382);
      const span=home?30.25:depth*(cut?.726:.635);
      let z=lerp(edge, -low-span*ridge,bevel)+span*(.048*chip+.023*sin(27.92*f+q*14));
      // 西岬的板岩向深处延伸，包住西隘和牵引篮所在的井室。只推低较薄的
      // 断面，不改变已有深沟；从岛底看仍有完整的冷暖层、暗脊和风蚀棱线。
      if(home&&x<18&&y>11&&y<49){
        const cut=sat((18-x)/7.5)*sat((17.9-abs(y-29.2))/10);
        const base=-45.43-.86*chip-6.087*ridge-1.37*sin(f*13.44-q*3.66)+.87*groove;
        z=lerp(z,min(z,base),cut*cut*(3.-2.*cut));
      }
      const oxide=.5+.36*sin(4.9*f+2.66*q+wind)+.14*sin(13.*q+wind*3);
      const light=sat(.244+.305*oxide+.19*chip);
      const body=mix(mix(core,lime,light),foot,.31+.467*bevel-.29*oxide);
      // 裂缝内部会吃掉天光，独立棱面保留从云海反射来的较冷的亮面。
      const c=tone(body,.77+.357*ridge+.082*chip-.33*groove+.155*abs(sin(f*14-4*q)));
      return {p:[x,y,z],c};
    };
    // 内圈依投影面积递减，所有三角面按角度拼到上一圈的实点。最后只在
    // 最内侧不足一格处闭口，最低点、沟谷和光影都与这个拓扑闭口无关。
    const gauges=sparse?[.863,.69,.516,.334,.16,.074]:[.922,.822,.723,.628,.527,.43,.335,.244,.165,.086];
    const whole=[];
    const end=stone(24,24,0,0,.23);
    const add=(a,b,c)=>{
      const n=normStone(a.p,b.p,c.p);
      for(const q of [a,b,c])if(!q.n){
        const v=q.axis||(q.axis=[0,0,0]);
        v[0]+=n[0];v[1]+=n[1];v[2]+=n[2];
      }
      whole.push([a,b,c,n]);
    };
    let row=lip;
    for(let pass=0;pass<gauges.length;pass++){
      const r=gauges[pass],length=max(7,Math.round((sparse?58:home?113:91)*r));
      const band=[];
      for(let j=0;j<length;j++){
        const ix=j*count/length,k=floor(ix),t=ix-k;
        const a=lips[k],b=lips[(k+1)%count],key=pass*347+j;
        const tau=r+min(.023,(1.-r)*.22)*(noise(key,1)*2.-1.);
        // 小半径处消掉岸线上过窄的断口，否则岛底中心会呈放射状。
        const X=lerp(a[0],b[0],t)-24,Y=lerp(a[1],b[1],t)-24;
        const scale=tau*lerp(.713*size/max(hypot(X,Y),.67),1.,sat(1.-(1.-tau)*1.46));
        const z=lerp(a[2],b[2],t);
        band.push(stone(24+X*scale,24+Y*scale,tau,z,noise(key,93)*2.-1.));
      }
      let a=0,b=0;
      while(a<row.length||b<length){
        const u=row[a%row.length],v=band[b%length];
        // 等分参数相同处选择短对角线，避免细长面从谷底跨上相邻山脊。
        const ra=(a+1)*length,rb=(b+1)*row.length;
        const before=ra<rb||ra===rb&&noise(a+15,pass)<.5;
        const w=before?row[++a%row.length]:band[++b%length];
        add(u,v,w);
      }
      row=band;
    }
    for(let i=0;i<row.length;i++)add(row[i],end,row[(i+1)%row.length]);
    for(const [a,b,c,n]of whole){
      const soften=v=>{
        const axis=v.n||(v.n=tilt(...v.axis));
        if(dot(axis,n)<.139)return n;
        const v0=slab?1.59:1.16;
        return tilt(axis[0]+n[0]*v0,axis[1]+n[1]*v0,axis[2]+n[2]*v0);
      };
      m.triN(a.p,b.p,c.p,soften(a),soften(b),soften(c),a.c,b.c,c.c,M.rock);
    }
  }
  // 风化面保留下来的肩台。这里仅决定断面，长向错落、坡面厚度由不同方位
  // 上的断层和抗蚀岩决定。低岛用被海浪掏出的岸脚，不能沿悬岛的崩塌面取样。
  const shoulder={
    bench:[1,.992,.951,.927,.836,.879,.868,.811,.671],
    ledge:[1,.996,.971,.89,.878,.735,.816,.848,.711],
    spur: [1,.997,.956,.912,.862,.711,.696,.761,.699],
    rift: [1,.994,.957,.945,.843,.852,.728,.706,.637],
    karst:[1,.99,.98,.945,.888,.879,.861,.689,.631],
    ice:  [1,.992,.976,.956,.942,.856,.892,.861,.805],
    mesa: [1,.994,.961,.883,.914,.928,.802,.78,.744]
  };
  // 围岩与西侧挑出的井室共用一条底边。只接到最低一圈围岩以下，给晶脉和根系
  // 返回真实的下表面交点。不能用一个假想的锥面估算根系，否则会悬空或整簇被埋。
  function castleBed(m,lip){
    const profile=['ledge',61,.13,.614,'#7b9952','#594f4c','#888377','#c7af92','#424d67',.57];
    const start=m.w.length;
    mantle(m,'home',lip.map(p=>({p,c:rgb('#7c7a7b')})),profile,254.217);
    const finish=m.w.length;
    oceanSide(m,start);
    return (x,y)=>{
      let z=Infinity;
      for(let i=3*start;i<3*finish;i+=9){
        const u=m.p[i]-m.ox,v=m.p[i+1]-m.oy;
        const U=m.p[i+3]-m.ox,V=m.p[i+4]-m.oy,X=m.p[i+6]-m.ox,Y=m.p[i+7]-m.oy;
        if(x<min(u,U,X)||x>max(u,U,X)||y<min(v,V,Y)||y>max(v,V,Y))continue;
        const area=(U-u)*(Y-v)-(V-v)*(X-u);
        if(abs(area)<.00001)continue;
        const a=((x-u)*(Y-v)-(y-v)*(X-u))/area,b=((U-u)*(y-v)-(V-v)*(x-u))/area;
        if(a>=-1e-6&&b>=-1e-6&&a+b<=1.000001)
          z=min(z,(1-a-b)*m.p[i+2]+a*m.p[i+5]+b*m.p[i+8]-m.oz);
      }
      if(!Number.isFinite(z))throw Error('古树晶脉越出崖面');
      return z;
    };
  }
  const levels=[0,.026,.062,.09,.173,.222,.282,.369,.435,.485,.54,.675,.812,.927];
  function build(m,id,edges,cfg={}){
    const profile=beds[id];
    if(!profile||!edges.length)throw Error('浮岛缺少断面 '+id);
    const [type,depth,shift,wind,skin,fault,core,lime,foot,vines]=profile;
    const M=P.g3.MAT,ice=type==='ice',hard=type==='rift'||type==='karst',mesa=type==='mesa';
    const shore=type==='chalk'||id==='metro',shadow=cfg.snow?'#a4bbc8':'#465549';
    const strata=shapes[type],seed=depth*33.724+wind*21.45;
    const tidal=Number.isFinite(waterline(id));
    const rnd=(i,s=0)=>hash(seed+i,s);
    const scarce=id==='forest'||id==='jungle';
    const count=id==='metro'?148:scarce?107:ice||hard?122:101,phase=rnd(39)*PI;
    const W=cos(wind),V=sin(wind),start=m.w.length,was=m.sway;
    const samples=[...new Map(edges.map(p=>[p[0]+','+p[1],p])).values()].sort((a,b)=>angle(a)-angle(b));
    // 主脊有一致的倾向和断裂。地表边界仅按真实点排序，其余层共享同一组山脊和节理。
    const radius=p=>hypot(p[0]-24,p[1]-24);
    const interp=(u,v,t)=>[lerp(u[0],v[0],t),lerp(u[1],v[1],t),lerp(u[2],v[2],t)];
    let edge=0;
    const columns=[];
    for(let j=0;j<count;j++){
      const a=(j+.5+.59*(rnd(j)-.5))/count*TAU-PI;
      while(edge<samples.length&&angle(samples[edge])<a)edge++;
      const A=samples[(edge+samples.length-1)%samples.length],B=samples[edge%samples.length];
      const left=angle(A)-(edge===0?TAU:0),right=angle(B)+(edge===samples.length?TAU:0);
      const p=interp(A,B,sat((a-left)/(right-left||1))),r=radius(p);
      const tilt=cos(a-wind),side=sin(a-wind);
      const lead=.49*sin(a*3+phase)+.257*cos(a*5-wind)+.24*sin(a*9+phase*.5);
      const flake=abs(sin(a*7+wind+.9*sin(2*a+wind)))*2-1;
      const crack=rnd(j,25)>.835?-1.12:rnd(j,6)*.91-.365;
      const strata=sin(a*4+phase)+cos(7*a-wind)+.47*sin(a*18);
      const wet=sat(.42+.32*lead-.34*tilt+.195*strata);
      const gap=crack<-.795,bleach=rnd(j,4);
      columns.push({j,a,p,r,tilt,side,lead,flake,crack,strata,wet,gap,bleach});
    }
    // 外缘岩层向内退到深槽下方时，岸缘高度不再是它的上界。检查实际床面
    // 及相邻斜切面经过的范围。整排节点共用一次降高，接缝仍由同一组点焊合。
    const basinRoof=([x,y,z],r=1.37)=>{
      if(!cfg.floor||z<cfg.wl-depth)return z;
      let upper=cfg.floor(x,y)-.52;
      for(let i=0;i<8;i++){
        const a=i*PI/4;
        const h=cfg.floor(x+cos(a)*r,y+sin(a)*r);
        upper=min(upper,h-.161);
      }
      return min(z,upper);
    };
    // 整片岩壁沿几道斜向节理一同凸出、回缩。上缘只在水平方向挪动，
    // 留下可行走的地面、内湖剖面、落水口和水下基岩。向海的断崖与凹湾有不同的坡度。
    const seaCliffs=id==='lake';
    function seaBluff(col,t,z){
      const {a,lead,tilt,flake,crack,wet}=col;
      const notch=sin(3*a+phase*2.083)+.671*cos(7*a+wind)+.335*sin(13*a-wind);
      const fissure=.613*cos(17*a+phase)+.263*sin(29*a-wind)+.38*crack;
      const face=sat(.42+.551*notch-.18*lead-.249*tilt);
      // 海蚀台上是崩积坡，缓坡在凹湾向上延伸，近水时接回原有礁床。
      const h=z-waterline(id),skirt=sat((h-.95)/5.53);
      const rise=sat((h-1.1)/(21.6-4.771*face+4.518*wet));
      const ledge=sat((t-.032)*6.4)*skirt;
      const beach=(1.-rise)*(1.-rise)*skirt;
      const pillar=sat((h-1.2)/9.4)*sat((t-.007)*4.16);
      const course=sat(.72+.849*sin(25.2*t+.63*lead-.87*tilt+.424*fissure));
      const rib=.33*col.strata+.229*lead+.136*flake+.231*fissure;
      const slip=pillar*(.053*notch+.024*crack+.016*flake)+ledge*(.024*course+.042*sat(rib+.214));
      const saddle=beach*(.197+.039*notch+.032*fissure);
      const oxide=sat(.628+.341*col.strata+.335*crack+.22*fissure-.28*course);
      return {offset:slip+saddle,oxide,rain:sat(.425-.598*fissure+.29*wet),face,pillar,course,ledge,beach};
    }
    function stone(col,i){
      const {j,a,p,r,tilt,side,lead,flake,crack,strata:seam,wet,gap,bleach}=col,t=levels[i];
      const force=min(1,7.3*t),base=t*t,arc=sin(t*PI),rough=rnd(j,i+17)-.5;
      const drop=depth*(t+arc*(.038*lead+.029*tilt+.025*flake+.015*side+.015*seam)+min(.5,arc)*.025*crack);
      let z=lerp(p[2],0,t)-max(.425,drop*(1+.126*tilt+.115*lead)+rough*min(drop*.171,1.42));
      const spur=lead*.117+flake*.067+crack*(hard?.11:ice?.063:.051)+rough*.051;
      const heave=force*(arc*(.89*spur+.032*seam)+(1-t)*(.028*crack+.012*rough));
      const carrier=shoulder[type]?.[i];
      const slab=tidal?strata[i]+heave:carrier+heave*(.58+.417*force);
      // 礁石岛的地表与海齐平，港城和湖岸却是露出海面的山脊。深层沿整块
      // 母岩的走向展开，临海处松动，不能沿用悬空岛收尖的剖面去托起一座城。
      const headland=id==='metro'||id==='lake',city=id==='metro';
      const surf=tidal?sat((waterline(id)+(headland?(city?39:30):13.5)-z)/(headland?(city?26:21):11.5)):0;
      const plinth=city?.869:id==='lake'?.802:id==='beach'?.66:.757;
      const nose=sin(3*a+phase*2.083)*.089+cos(7*a+wind)*.063+.024*sin(13*a-wind);
      const support=headland?
        plinth+nose+.059*lead+.041*flake+.023*crack+.026*rough-.012*side:
        plinth+.136*lead+.084*flake+.039*crack+.052*rough-.069*side;
      // 湖的外壁在海面以上形成台地。贴着岸边看，若整体向里缩，
      // 岸会变成薄片。崖头沿海岸线的实测外缘下落，在节理之上分出小岩肩；
      // 深部逐渐回到基岩走向，不动土面、内湖、潮线和水下礁盘。
      const lakeRim=id==='lake'?sat((z-waterline(id)-7.4)/16.1):0;
      const wall=lerp(slab,max(slab,support),surf);
      const apron=1+min(1,10*t)*(.026+.019*seam+.016*lead+.017*crack+.013*rough)-.029*t;
      const ledges=seaCliffs?seaBluff(col,t,z):null;
      const width=r*max(.036,lerp(min(t<.115?.998:1.047,wall),max(apron,wall),lakeRim)+(ledges?.offset||0));
      if(!tidal){
        // 层面在山背较薄，向主脊逐步加厚。平滑变化留给土层，深部沿裂隙整块错开。
        const step=sin(phase+5*a+.6*sin(3*a-wind));
        const ledge=sat(.5+4*step);
        const escarpment=.32+.15*tilt+.29*lead+.08*side;
        const shear=sat((i-2)*.21);
        const mass=depth*t*max(.46,.63+escarpment+.184*ledge);
        const slip=wet*.72+crack*.17+rough*.2+.39*flake;
        z=lerp(z,lerp(p[2],-mass,sat(t*2.64))-(1.-sat(t*2.64))*depth*t-.093*depth*slip*shear,sat(.39+i*.12));
      }
      const turn=a+(.018*sin(a*5+wind)+.032*side-(tidal?.103:.049))*arc*(1.-.937*lakeRim);
      const skew=shift*base*24*(headland?1.-.838*surf:1.);
      const pos=[24+width*cos(turn)+W*skew,24+width*sin(turn)+V*skew,z];
      pos[2]=basinRoof(pos);
      const glaze=ice?0:sat((.22-t)*4.3)*wet;
      const light=sat(.215+bleach*.197+rough*.15+tilt*.1);
      const line=mesa?i===2||i===5||i===9||i===11:ice?i===2||i===8:i===3||i===8;
      const cool=sat((t-.27)*1.596);
      let colr=mix(core,lime,light+(line?.263+.165*sin(2*a+phase):0));
      colr=mix(colr,foot,.906*cool);
      if(i<3)colr=mix(i===1?skin:fault,colr,.198+.097*bleach);
      if(i<4&&cfg.snow)colr=mix(colr,'#b8cbd3',sat(.85-i*.21));
      if(glaze>.01&&!mesa)colr=mix(colr,shadow,glaze*.704);
      colr=tone(colr,(gap?.719:.936)+.126*bleach+rough*.094+(i===5&&!mesa?-.105:0));
      if(ledges){
        // 暖红的氧化夹层只在断开的窄带中露头。沟底背湿，海侧的崩积坡由暗到浅。
        const {oxide,rain,face,pillar,course,ledge,beach}=ledges;
        const seamDark=sat(.806-.817*course+.131*tilt);
        const under=sat(.37+.247*crack+.218*lead+.281*side);
        const stained=mix('#654941','#a17e65',.4+.267*bleach+.281*face);
        colr=mix(colr,stained,.547*oxide*seamDark*pillar);
        colr=mix(colr,'#504f51',.327*pillar*sat(rain+.179*under));
        colr=mix(colr,'#918c70',sat(beach*1.432));
        colr=tone(colr,1.+pillar*(.14*course-.174*rain-.236*seamDark+.082*bleach)+ledge*.064*crack);
      }
      if(!tidal){
        const lip=i>2&&i<8&&shoulder[type][i]>=shoulder[type][i-1],tail=i===8;
        const stain=sat(.54*wet+.27*sin(3*a+wind)+.172*crack+.16*rough);
        const roughness=lip?.167:tail?-.086:i<3?-.123:0;
        colr=mix(colr,foot,.068+.29*stain);
        colr=tone(colr,.968+roughness+.138*lead+.068*cos(3*a-wind));
      }
      return {p:pos,c:colr,a,mat:ice&&i<4?M.pice:M.rock};
    }
    function normal(a,b,c){
      const u=b[0]-a[0],v=b[1]-a[1],z=(b[2]-a[2])*.408127;
      const s=c[0]-a[0],t=c[1]-a[1],h=(c[2]-a[2])*.408127;
      return tilt(v*h-z*t,z*s-u*h,u*t-v*s);
    }
    function face(a,b,c,material){
      const n=normal(a.p,b.p,c.p),soft=v=>{
        const p=v.n;
        return !p||dot(p,n)<.26?n:tilt(p[0]+n[0]*.94,p[1]+n[1]*.94,p[2]+n[2]*.94);
      };
      m.triN(a.p,b.p,c.p,soft(a),soft(b),soft(c),a.c,b.c,c.c,material);
    }
    const rows=[samples.map(p=>({p,c:mix(skin,cfg.snow?'#dae4df':lime,cfg.snow?.85:.14),a:angle(p)}))];
    // 南面的断层从艇上能近看。窄耸的孤齿很容易在这里形成一片刃口，
    // 只让露头贴向相邻岩体，不移动岸线、海床、行走面和下部的悬空岩根。
    const exposed=ice||mesa||type==='karst'||id==='coffee'||id==='jungle';
    const frontage=a=>exposed&&a>.79&&a<2.57;
    for(let i=1;i<(tidal?levels.length:9);i++){
      const ring=columns.map(c=>stone(c,i));
      if(exposed&&i>=3){
        const points=ring.map(v=>v.p);
        for(let j=0;j<count;j++){
          if(!frontage(columns[j].a))continue;
          const p=points[j],q=interp(points[(j+count-1)%count],points[(j+1)%count],.5);
          const tooth=radius(p)-radius(q);
          if(tooth<.395)continue;
          const f=.71*sat((tooth-.395)/1.06);
          ring[j].p=[lerp(p[0],q[0],f),lerp(p[1],q[1],f),lerp(p[2],q[2],f*.39)];
        }
      }
      if(i>1)for(let j=0;j<count;j++)ring[j].p[2]=min(ring[j].p[2],rows[i-1][j].p[2]-.45);
      rows.push(ring);
    }
    const tip=[24+24*W*shift,24+24*V*shift,-depth*(1.11+rnd(3)*.065)];
    const end={p:tip,c:rgb(foot)};
    for(let i=1;i<rows.length;i++){
      const row=rows[i];
      for(let j=0;j<count;j++){
        const next=row[(j+1)%count],prev=row[(j+count-1)%count],below=rows[i+1]?.[j]||end;
        row[j].n=normal(prev.p,below.p,next.p);
      }
    }
    // 首层按转角缝合，避免目测一个半径后重新画圈产生破口。
    let u=0,v=0;
    const step=(r,n)=>n>=r.length?Infinity:n+1<r.length?r[n+1].a:r[0].a+TAU;
    while(u<samples.length||v<count){
      const upper=rows[0],lower=rows[1],a=upper[u%upper.length],b=lower[v%count];
      const c=step(upper,u)<step(lower,v)?upper[++u%upper.length]:lower[++v%count];
      face(a,b,c,ice?M.pice:mesa||shore||hard?M.rock:M.moss);
    }
    for(let i=1;i<rows.length-1;i++){
      const r=rows[i],s=rows[i+1];
      for(let j=0;j<count;j++){
        const k=(j+1)%count,a=r[j],b=s[j],c=s[k],d=r[k];
        const mat=b.mat;
        // 选较短对角线，陡壁上的斜切纹不会长到隔壁山脊。
        if(hypot(a.p[0]-c.p[0],a.p[1]-c.p[1],(a.p[2]-c.p[2])*.41)<
           hypot(b.p[0]-d.p[0],b.p[1]-d.p[1],(b.p[2]-d.p[2])*.41)){
          face(a,b,c,mat);face(a,c,d,mat);
        }else{face(a,b,d,mat);face(b,c,d,mat);}
      }
    }
    const base=rows.at(-1);
    if(tidal){for(let j=0;j<count;j++)face(base[j],end,base[(j+1)%count],M.rock);}
    else mantle(m,id,base,profile,seed,scarce);
    const sealed=m.w.length;
    const rel=(p,a,r,z,t=0)=>[p[0]+cos(a)*r-sin(a)*t,p[1]+sin(a)*r+cos(a)*t,p[2]+z];
    // 侵蚀较深处露出整簇更硬的岩柱。簇的重心长进崖体，脊、断口和尾尖随母岩倾斜。
    const plugs=hard?10:ice?7:mesa?6:7;
    function crag(col,id,i0,width,length,cluster){
      const {j,a}=col,axis=rows[i0][j].p;
      const p=rel(axis,a,-.32*width,.42*length);
      const dir=wind+(.5-rnd(id,41))*1.78,dip=.21+rnd(cluster,66)*.32;
      const count=ice?4:5+floor(rnd(id,184)*3),theta=rnd(id,981)*PI;
      const rough=.65+.58*rnd(id,144),x=ice?.71:.89;
      const lean=(ice?.185:hard?.481:.367)*width;
      const bottom=max(-87,p[2]-length);
      const points=[],colors=[];
      for(let v=0;v<count;v++){
        const t=(v+rnd(id+v,65)*.323)*TAU/count+theta;
        points.push([cos(t)*(.81+.246*rnd(v,id)),sin(t)*(.763+.394*rnd(id,v)),rnd(id+v,408)]);
        let tint=mix(core,lime,.24+.354*rnd(id+v,196)+.186*cos(a));
        if(type==='karst'&&cluster%3===0)tint=mix(tint,id%3?'#8d9eae':'#8098a4',.464);
        colors.push(tint);
      }
      // 岩楔沿自己那一道弯折的岩层生长。只按拾取点向上抬，会让礁岸、外凸港湾的上端悬空。
      const shoulder=(h,t)=>{
        let r=i0;
        while(r>0&&rows[r][j].p[2]<h)r--;
        const q=r?rows[r][j].p:col.p,b=rows[r+1][j].p;
        const site=interp(q,b,sat((h-q[2])/(b[2]-q[2]||1)));
        return [site[0]+cos(a)*width*t,site[1]+sin(a)*width*t];
      };
      const top=min(.345,-p[2]/max(length,.5));
      if(top<.02)return;
      const crown=shoulder(lerp(p[2],bottom,.01),-.354);
      const ridge=shoulder(lerp(p[2],bottom,.146),-.102);
      const ring=(f,r,light,root=null)=>{
        const X=root?root[0]:p[0]+cos(dir)*f*lean,Y=root?root[1]:p[1]+sin(dir)*f*lean;
        return points.map(([q,t,o],i)=>{
          const y=t*r*width,z=q*r*width*x,t1=cos(a)*z-sin(a)*y,t2=sin(a)*z+cos(a)*y;
          const h=lerp(p[2],bottom,f)+(o-.5)*min(2.41,length*.115)+dip*q;
          const seam=mix(colors[i],foot,sat((f-.35)*1.28));
          const c=root?mix(seam,f===.01?fault:lime,f===.01?.268:.137*o):seam;
          return {p:[X+t1,Y+t2,h],c:tone(c,light)};
        });
      };
      const from=ring(.01,.575,.858,crown),high=ring(.146,.974,1.03,ridge),low=ring(.64,rough*.97,.907);
      const to=ring(.915,ice?.63:mesa?.49:.215,.893);
      for(let k=0;k<count;k++){
        const n=(k+1)%count;
        for(const [r,s]of [[from,high],[high,low],[low,to]]){
          face(r[k],s[k],s[n],M.rock);face(r[k],s[n],r[n],M.rock);
        }
        if(k&&n){face(from[0],from[k],from[n],M.rock);face(to[0],to[n],to[k],M.rock);}
      }
    }
    if(tidal)for(let k=0;k<plugs;k++){
      const j=floor((k+.11+rnd(k,261)*.744)*count/plugs),site=columns[j];
      const tier=6+floor(rnd(k,605)*6),size=(ice?3.35:hard?2.24:2.71)*(.56+rnd(k,11)*.675);
      const span=depth*(.175+.33*rnd(k,9))*(hard?1.34:1);
      if(site.crack<-.76||type==='bench'&&site.tilt<-.36)continue;
      for(let n=-1;n<=1;n++){
        const col=columns[(j+n+count)%count],id=k*5+n+3;
        const width=size*(n===0?1:.463+.32*rnd(k,n));
        const len=span*(n===0?1:.427+.477*rnd(id,909));
        crag(col,id,tier,width,len,k);
      }
    }
    // 裸岩和草地不共一条水平线。较硬的露头保留陡直断面，软夹层从侧面向内退，
    // 局部缺口分成两三个披着植被的小肩台。上口和沉入围岩的后缘都取实测断面。
    const shelves=[];
    // 从真实地表的齿状切边取这一方位的岩肩；直的长弦在圆岸两头往往伸得太远。
    function lipAt(p,ring=rows[0]){
      const a=angle(p);
      let lo=0,hi=ring.length-1;
      while(hi>lo+1){
        const mid=(hi+lo)>>1;
        if(ring[mid].a<a)lo=mid;else hi=mid;
      }
      return interp(ring[lo].p,ring[hi].p,sat((a-ring[lo].a)/(ring[hi].a-ring[lo].a||1)));
    }
    // 砂岩软层会向里退数格。只量最高的岸线，会在深处漏出一块直伸到空中的平面。
    // 沿露头当前海拔找回背后的坡线，冰舌和风蚀残迹顺着母岩的厚薄进退。
    const fracture=mesa||id==='snow';
    const banks=fracture?rows.slice(1).map(r=>r.map(({p})=>({p,a:angle(p)})).sort((x,y)=>x.a-y.a)):null;
    function rockBehind(p,lip){
      let above=lip;
      for(const ring of banks){
        const next=lipAt(p,ring);
        if(p[2]>=next[2])
          return radius(interp(above,next,sat((above[2]-p[2])/(above[2]-next[2]||1))));
        above=next;
      }
      return radius(above);
    }
    // 冰缘受压后沿冻融缝剥落，旱地石层沿软夹层退蚀。上下一同凿刻，
    // 避免在原来的大方板上再贴一张稍小的雪片或苔皮。
    function erode(courses,k){
      const rows=courses.map(()=>[]),rim=courses[0],last=rows.length-1;
      for(let i=0;i<rim.length;i++){
        const j=(i+1)%rim.length,p=rim[i].p,q=rim[j].p;
        const cuts=min(4,Math.ceil(hypot(p[0]-q[0],p[1]-q[1])/(scarce?1.69:1.356)));
        for(let s=0;s<cuts;s++){
          const key=17*i+s,frac=s?(s+.48*rnd(k,key+501)-.24)/cuts:0;
          const flake=rnd(k,key+541),wear=(s?.83:.49)*flake;
          for(let h=0;h<=last;h++){
            const A=courses[h][i],B=courses[h][j],v=h/last;
            const t=s?frac+.247*(rnd(k+key,h+67)-.5)/cuts:0;
            const hit=interp(A.p,B.p,t),lip=lipAt(hit),r=radius(hit),a=angle(hit);
            const out=r-radius(lip),near=sat((out+2.6)/3.1),force=(1-v*.82)*near;
            const drop=(.23+wear*.633+max(0,out)*.215)*force;
            const fold=(wear*.521+.89*max(0,out-(ice?.864:1.068)))*force;
            const at=rel(hit,a,-fold,-drop,.136*force*(.5-rnd(key,k)));
            if(fracture){
              const shoulder=rockBehind(at,lip),face=radius(at)-shoulder;
              const vein=.5+.5*sin(21.31*a+wind+1.13*sin(46.7*a)+at[2]*.053);
              const split=abs(cos(34.4*a+seed+at[2]*.029));
              const reach=(ice?.163:.37)+(.536+.425*split)*vein-.218*wear;
              const shave=max(0,face-reach)*.946;
              at[0]-=cos(a)*shave;at[1]-=sin(a)*shave;
              at[2]-=sat(face)*(.37*wear+.464*(1-split));
            }
            // 保留背脊嵌入岩体的深度。苔边与积雪也不能越过贴近入口的土坡。
            at[2]=min(at[2],lip[2]-.61-.331*wear,basinRoof(at,1.54));
            const stain=.978+.104*rnd(key+h,k)-wear*.107;
            rows[h].push({p:at,c:tone(mix(A.c,B.c,t),stain)});
          }
        }
      }
      for(let i=0;i<rows.length;i++)courses[i]=rows[i];
    }
    function ledge(c,k,w,tier,scale,side){
      const {a,j,wet}=c,root=rows[tier][j].p;
      const high=tier<4,sand=mesa||type==='bench';
      const tall=type==='karst'||type==='rift',sz=ice?1.39:mesa?1.24:tall?.911:1.08;
      const windward=.5+.5*cos(a-wind);
      const dia=w*(.423+.321*rnd(k,711))*(tall?1.074:1.);
      const height=(sand?.379:ice?.69:tall?.733:.567)*depth*scale;
      const live=vines>.08&&wet*.613+rnd(k,197)*.51+.21*vines>.49;
      const slope=(.47-rnd(k,36))*.46+.291*cos(a-wind);
      const baseTilt=.18*sin(plane(a)+wind)+.114*(rnd(k,49)-.5);
      const rise=high?min(.16,.27+rnd(k,36)-.445)*w:.125*w;
      const startZ=min(c.p[2]-.32,root[2]+rise);
      const gap=side?min(.096*w,.28):0,thrust=rnd(k,53)*.224-.31-.058*w+gap;
      const H=min(height,max(3.6,depth*(high?.696:.934)+startZ));
      const axis=rel(root,a,thrust,startZ-root[2],0);
      const warm=.195+.181*windward+.31*rnd(k,462);
      const body=mix(core,lime,warm);
      const bottom=mix(core,foot,(high?.342:.513)+.26*rnd(k,24));
      const cold=mix(bottom,'#303b51',ice?.063:.38);
      const pale=cfg.snow||ice;
      const cap=pale?'#d9e0e3':cfg.season==='autumn'?'#ad8c4a':skin;
      const oxide=mix(body,cap,live?.785:pale?.53:.12);
      const crown=live?tone(oxide,1.04):mix(oxide,lime,.428);
      const toe=(tall?.521:ice?.743:sand?.884:.749)*(.89+.107*rnd(k,31));
      const shift=.37+.69*rnd(k,84),drift=.57*(rnd(k,467)-.5);
      // 沿露头后缘找出下一层的崖面。断口向内延伸并压在实岩上，不能让低处悬空。
      function support(z){
        let i=tier;
        while(i+1<rows.length&&rows[i+1][j].p[2]>z)i++;
        const h=rows[i][j].p;
        if(i+1===rows.length){
          const inward=sat((h[2]-z)/(h[2]+depth*1.05))*7.3;
          return rel(h,a,-inward,z-h[2]);
        }
        const v=rows[i+1][j].p;
        return interp(h,v,sat((h[2]-z)/(h[2]-v[2])));
      }
      const groove=!scarce&&(k%3===0||sand&&!side);
      // 依该段岩层实际厚度决定露头长度。片状砂岩有断续层理，冰壁形成侧向裂口。
      // 向海的台地上缘先从岩筋里露头，越往下越厚。碎块下半截贴着斜坡回到礁台。
      const talus=seaCliffs?sat(.285+wet*.478+.315*sin(4.1*a+.137*k)):0;
      const levels=seaCliffs?[
        [0,.419,.64,-.104,crown,1.028],[.128,.741,.88,-.006,body,1.04],
        [.311,.817,.911,.012,body,.953],[.429,.764,.886,.019,bottom,.807],
        [.534,.884,.918,.043,body,.99],[.753,.995,1.,.096,bottom,.918],
        [.959,.878,.89,-.029,cold,.913]
      ]:groove?[
        [0,.749,.82,.11,crown,1.03],[.061,.984,1.02,.068,body,1.087],
        [.277,.946,.97,.074,body,.938],[.319,.742,.86,.043,bottom,.663],
        [.382,.913,.954,.081,body,1.014],[.783,1.,.94,-.086,bottom,.946],
        [.948,toe,.65,-.23,cold,.883]
      ]:[
        [0,.736,.78,.172,crown,1.021],[.072,1.,.962,.124,body,1.061],
        [.343,.967,1.031,.019,body,.967],[.841,.83,.95,-.038,bottom,.839],
        [.951,toe,.61,-.114,cold,.918]
      ];
      const n=scarce?6:ice?6:tall&&!side?8:7,poly=[];
      const driftY=.41*rnd(k,33)-.176;
      for(let i=0;i<n;i++){
        const arg=TAU*(i+.23+.36*(rnd(k,i)-.5))/n;
        const slip=cos(arg),y=sin(arg);
        const corner=seaCliffs?.648:.29;
        const bevel=1/(corner+(1.-corner)*max(.44,abs(slip),abs(y)));
        const r=(.738+.263*rnd(k,i+3))*bevel;
        poly.push([slip*r,y*r,rnd(i,k),rnd(k,i+72)]);
      }
      const courses=levels.map(([t,rad,wide,x,dye,value],level)=>{
        return poly.map(([u,v,q,s],i)=>{
          const tip=t*t,angle=a+baseTilt;
          const shore=seaCliffs?(.36+.309*talus)*t:0;
          const run=dia*(x+rad*u*(1.03-.233*t+shore)-.628*tip+.198*(rnd(k+i,level+50)-.44)-.63*abs(v)*t+shore);
          const across=w*sz*(wide*v*(1.05+.104*t)+driftY*t+.14*(rnd(k+i,level+67)-.53));
          const h=H*(t+.09*tip*(q-.4));
          const dip=seaCliffs?(.042+sat(u)*.119)*H*(1.-t)+max(0,run)*.404:0;
          const z=-h+across*slope+t*.26*(s-.5)+.184*run+(q-.5)*min(H*.057,1.22)-dip;
          const anchor=interp(axis,support(startZ+z),seaCliffs?sat(.377+.593*t-.12*u):sat(.19+.683*t-.29*u));
          const hit=rel(anchor,angle,run,startZ+z-anchor[2],across+drift*w*shift*t);
          // 不能越过岛顶步道。靠近生活区的一侧只露出岩皮与草。
          hit[2]=min(c.p[2]-.168-H*t*.64,basinRoof(hit,1.54));
          const color=mix(dye,s>.75?lime:cold,.051+.225*s+.14*q);
          return {p:hit,c:tone(color,value*(.904+.139*q+.05*s+.056*u))};
        });
      });
      const chipped=frontage(a)&&w>1.782;
      if(chipped)erode(courses,k);
      // 顶面扇心略偏向山内，锚点沿岩脉内移。底口留倾斜破损面，防止变成长椎。
      const buried=interp(root,rows[tier-1]?.[j]?.p||c.p,.26);
      const anchor=interp(root,tier>1?buried:c.p,.61);
      const top={p:rel(anchor,a,-min(1.21,.31*dia),0,0),c:rgb(crown)};
      top.p[2]=basinRoof(top.p,1.54);
      if(chipped)top.p[2]=min(top.p[2],lipAt(top.p)[2]-.804);
      const footPt={p:rel(support(startZ-.967*H),a,-.914*dia,-.061*H,driftY*w),c:tone(bottom,.763)};
      const width=courses[0].length;
      for(let i=0;i<width;i++){
        const j=(i+1)%width;
        for(let t=1;t<courses.length;t++){
          const top=courses[t-1],low=courses[t];
          face(top[i],low[i],top[j],M.rock);
          face(top[j],low[i],low[j],M.rock);
        }
        const bottom=courses.at(-1);
        face(top,courses[0][i],courses[0][j],M.rock);
        face(footPt,bottom[j],bottom[i],M.rock);
      }
      if(live||high&&!side&&vines>.059||ice&&!side){
        const nose=courses[0].reduce((p,t)=>radius(p.p)>radius(t.p)?p:t).p;
        shelves.push({c,nose,top:top.p,edge:courses[0].map(e=>e.p),size:w,k,chipped});
      }
    }
    function plane(a){return 2*a+.52*sin(5*a-wind);}
    if(seaCliffs){
      // 主节理之间的崩落柱不绕岛均摊。靠水的断块比顶上的宽，留出栈桥和升降机一侧。
      for(const [theta,rank,width,drop] of [
        [-3.05,5,4.78,.65],[-2.924,6,2.274,.41],[-2.53,7,4.225,.571],
        [-2.084,3,3.572,.622],[-1.645,8,4.854,.374],[-1.371,3,3.346,.713],
        [-.738,3,6.08,.787],[-.602,5,4.02,.564],[-.447,6,3.297,.41],
        [.062,5,5.482,.714],[.177,7,3.31,.416],[.651,3,3.14,.419],
        [.759,6,4.965,.5],[1.057,5,3.971,.596],[2.554,4,4.919,.584],[2.863,6,3.714,.596]
      ]){
        const col=columns.reduce((p,q)=>abs(theta-p.a)<abs(theta-q.a)?p:q);
        ledge(col,3371+col.j,width,rank,drop,0);
      }
    }
    if(!tidal){
      // 以几块宽的肩台打破草缘，其间偶尔露出一片断崖。风口一侧留白。
      const countA=scarce?8:ice?12:hard?13:mesa?12:13;
      for(let cluster=0;cluster<countA;cluster++){
        const k=cluster*61+1142,j=floor((cluster+.16+rnd(k,374)*.67)*count/countA);
        const a=columns[j].a,crest=sin(plane(a)+wind);
        const high=crest>-.48||cluster%5===0;
        const tier=high?1+floor(rnd(k,773)*2.78):4+floor(rnd(k,446)*3.76);
        const width=(hard?3.45:ice?4.34:mesa?5.52:4.23)*(.668+.693*rnd(k,24));
        const span=(.261+.706*rnd(k,66))*(tier===1?.83:1.);
        const first=scarce||rnd(k,644)<.416?0:-1,last=rnd(k,60)<.231?0:1;
        for(let v=first;v<=last;v++){
          const b=(j+v*Math.max(1,Math.round(width*.724))+count)%count,col=columns[b];
          if(cfg.wl!=null&&col.p[2]<cfg.wl+.52||abs(col.a-PI*.5)<.242&&tier<4)continue;
          const scale=v?.443+.32*rnd(k,83+v):1.;
          ledge(col,k+v,width*scale,min(tier+abs(v)*(v<0?1:0),7),span*(v?.57+.42*rnd(k,12+v):1.),v);
        }
      }
    }
    // 冲蚀沟顺着主岩脉落到外海。迎浪面的厚石板托起上层浅滩，背风面只剩零碎的齿。
    // 各扇区都从母岩对应高度取锚点。轮廓靠缺口、露头与退台变化，不能给全岛套一圈腰带。
    function washLine(){
      // 礁环与海滩的水面已经和外海相接，不再建高岸的基岩坡。
      if(!tidal||type==='chalk')return;
      const ocean=waterline(id);
      function position(j,h){
        let r=1;
        while(r<rows.length-1&&rows[r+1][j].p[2]>h)r++;
        const a=rows[r][j].p,b=rows[r+1]?.[j].p||end.p;
        return interp(a,b,sat((a[2]-h)/max(.05,a[2]-b[2])));
      }
      const band=columns.map(c=>{
        const {a,j,lead,crack,wet}=c;
        const head=sin(2.32*phase+5*a)*.321+cos(8*a-1.61)*.297+sin(14*a-1.574)*.191+lead*.244;
        const windward=sat(.584+head+.214*crack);
        const thick=1.67+5.63*windward+1.33*rnd(j,73);
        const breath=.316+1.133*windward+.214*crack;
        const seam=mix(core,fault,.256+.343*wet);
        const dark=mix(foot,shore?'#455b5a':'#3d5352',.512);
        const lip=ocean+.612+1.385*head+.647*rnd(j,911);
        const p=(h,k,color,t=0)=>{
          const b=position(j,h),r=breath*k;
          return {p:rel([b[0],b[1],h],a,r,0,t),c:color};
        };
        const side=(rnd(j,73)-.5)*.518;
        const d=mix(seam,foot,.424);
        return [
          p(lip+thick,-.373,d),
          p(lip+thick*.68,.32+head*.451,mix(seam,lime,.154),side),
          p(lip+.413,.73+.952*head,mix(d,lime,.364*windward),side*.75),
          p(lip-.082,.67+head*.983,dark,side*.91),
          p(ocean-1.782-1.246*windward,1.357+head,mix(core,dark,.824),side),
          p(ocean-3.395-2.729*windward,-.75,foot,side*.51)];
      });
      for(let j=0;j<count;j++){
        const a=band[j],b=band[(j+1)%count];
        if(max(a[1].p[2],b[1].p[2])<ocean+2.715)continue;
        for(let i=0;i<a.length-1;i++){
          face(a[i],a[i+1],b[i],M.rock);
          face(b[i],a[i+1],b[i+1],M.rock);
        }
      }
      // 斜伸到水里的两道砾岩台阶。靠山的一侧没入坡背，外侧随山脊
      // 渐次跌落。海风只把土留在背风面的石缝，最末一级让潮水淹没。
      const city=id==='metro';
      const shelf=columns.map(c=>{
        const {a,j,crack,wet,lead,flake}=c;
        const swell=sat(.407+.277*cos(6*a+phase*1.27)+.237*sin(4*a+wind)+.176*lead+.126*flake+.067*crack);
        const lee=sat(.49+.43*sin(5*a+phase)-.32*cos(8*a-wind)+.136*crack);
        const soil=sat(.43+.43*lee+.36*wet-.22*flake);
        const stratum=mix(core,foot,.327+.143*wet);
        const rift=mix(fault,foot,.61);
        const sun=mix(core,lime,.516+.28*rnd(j,2378));
        const kelp=mix(foot,'#497167',.54);
        const pale=mix(sun,kelp,.337);
        const green=cfg.snow?'#bdc6c2':cfg.season==='autumn'?'#9b783f':city?'#88915b':'#83a268';
        const cap=mix(pale,green,sat((soil-.315)*1.711));
        const turf=mix('#3a4b43',skin,.213+.457*soil);
        const surge=city?1:1.126;
        const shoreBase=position(j,ocean+.859),norm=radius(shoreBase);
        const mouth=city?sat((min(abs(a+.305),abs(a-.337))-.041)*18):1;
        const toe=surge*(1.32+5.541*swell+1.67*lee)*(.561+.439*mouth)*(seaCliffs?.695+.385*swell+.085*crack:1.);
        const ridge=city?3.7+14.7*swell+2.54*lead+1.28*crack:2.23+9.74*swell+2.21*lee+1.04*crack;
        const low=1.824+2.69*lee+1.96*swell+.531*crack;
        const high=max(ridge,low+2.184);
        const pitch=.51+rnd(j,80)*.493,shift=.647*lead+.458*crack;
        const level=(z,off,color,shade,skew=0)=>{
          // 只使用外海岸，给两道瀑布留槽。下层不得伸至升降机、泊位和车道。
          const base=position(j,z+ocean);
          const r=min(city?32.5:29.87,lerp(radius(base),norm,sat(off*.79))*1.001+toe*off);
          const d=atan2(base[1]-24,base[0]-24);
          const p=rel([24,24,z+ocean],d,r,0,skew);
          return {p,c:tone(rgb(color),shade*(c.gap?.791:.966)+.077*rnd(j,26))};
        };
        return [
          level(high+3,-.481,rift,.843),
          level(high,.072,turf,.953,shift),
          level(high-.25-.138*crack,.217+.176*pitch,cap,1.14,shift*.78),
          level(high-.723,.269+.213*pitch,sun,1.071,shift*.737),
          level(lerp(high,low,.67),.323+.162*pitch,stratum,.914,shift*.915),
          level(low+.023,.587,rift,.923,shift),
          level(low-.165,.76+.092*crack,pale,1.19,shift*.52),
          level(low-.631,.814+.061*lead,stratum,1.019,shift*.47),
          level(.189+.71*lee,.887+.031*crack,kelp,.837,shift*.67),
          level(.047-.768*swell,1.09+.093*crack,kelp,.859,shift*.789),
          level(-3.81-.738*wet,.711,foot,.762),
          level(-4.66,-.228,foot,.721)
        ];
      });
      for(let j=0;j<count;j++){
        const a=shelf[j],b=shelf[(j+1)%count];
        for(let k=0;k<a.length-1;k++){
          face(a[k],a[k+1],b[k],M.rock);
          face(b[k],a[k+1],b[k+1],M.rock);
        }
      }
      return shelf;
    }
    const marine=washLine();
    // 珊瑚礁和海滩的高水湾在外坡转成一层石灰岩堤。每一点都取自实际岸边三角面。
    // 背面回接低潮岸线，顶口高低错开，留出旧水道的缺口。
    if((id==='sea'||id==='beach')&&Number.isFinite(cfg.wl)){
      const shoal=samples.map((p,j)=>{
        const a=angle(p),water=cfg.wl;
        const wet=sat((water-p[2])*1.45);
        if(wet<.001)return null;
        const reef=id==='sea';
        const chip=.152+.321*sin(7*a+.765*wind)+.331*cos(4*a+.5)+.159*sin(17*a+phase)+.27*rnd(j,934);
        const tall=sat(chip),exposed=tall>.371,rim=mix(core,lime,.32+.42*rnd(j,834));
        const spread=(reef?.32:.514)+tall*(reef?.925:1.552);
        const crust=mix(rim,reef?'#638676':'#b3a17d',.495);
        const dark=mix(fault,foot,.658);
        // 潮沟从水湾一直贯穿到外礁，退潮缺口不能只落在外沿或变成等高围堰。
        const cut=sat(.23-1.47*cos(6*a+phase*1.38)+.32*sin(17*a+wind));
        const dock=reef?sat((p[1]-36)/4)*sat((p[0]-10)/3):sat((p[1]-38)/4)*sat((37-p[0])/4);
        const high=water+wet*(-.205+(1-.93*cut)*tall*tall*(reef?.911:1.67)-.15*rnd(j,347)-.53*cut-dock*1.53);
        const q=(u,z,c)=>({p:rel(p,a,u,z-p[2]),c});
        const thick=wet*(1.07+chip*.884+1.26*rnd(j,24));
        return [
          q(.024,p[2]-.048,dark),
          q(.083+.189*spread*wet,high-.102,mix(rim,foot,.237)),
          q(spread*wet+.101,high-.177+.21*tall,exposed?rim:crust),
          q(spread*.863*wet+.184,high-thick-.194,mix(dark,crust,.76)),
          q(-.833,min(high-thick-.491,p[2]-.62),dark)
        ];
      });
      for(let j=0;j<shoal.length;j++){
        const a=shoal[j],b=shoal[(j+1)%shoal.length];
        if(a&&b)for(let i=0;i<a.length-1;i++){
          face(a[i],a[i+1],b[i],M.rock);
          face(b[i],a[i+1],b[i+1],M.rock);
        }
        if(!!a!==!!b){
          const t=a||b;
          for(let k=1;k<t.length-1;k++)face(t[0],t[k],t[k+1],M.rock);
        }
      }
    }
    function gardenShelf({c,nose,top,edge,size,k,chipped}){
      const {a}=c;
      const winter=cfg.snow||ice,fall=cfg.season==='autumn';
      const herbs=ice?'#a7c0d5':fall?'#a68c4d':id==='savanna'?'#b7a45f':'#739150';
      const crown=winter?'#e3eded':fall?'#e7b66f':'#b5bd69';
      const low=ice?'#7799b4':winter?'#758787':'#394c37';
      const tip=mix(herbs,crown,winter?.87:.41),wood='#60493d';
      const lift=ice?.178:.097;
      const mat=winter?M.snow:M.moss;
      const N=edge.length;
      const contour=edge.map((p,i)=>chipped?
        rel(interp(p,top,.023+.129*rnd(k,i+502)),a,.026,lift*(.56+.62*rnd(k,i))):
        rel(p,a,.062,lift+(.02+.17*rnd(k,i))));
      const pt=rel(top,a,0,.11);
      for(let i=0;i<N;i++){
        const j=(i+1)%N;
        if(radius(contour[i])<radius(top)-(chipped?.232:.965)||rnd(k,i*313)<.114)continue;
        const p=contour[i],q=contour[j],b=rel(p,a,.102,-lift-.697*rnd(k,i+68));
        const d=rel(q,a,.074,-lift-.684*rnd(k,j+68));
        m.tri(p,q,pt,mix(tip,herbs,rnd(k,i+344)*.6),mat);
        m.tri(p,b,q,mix(herbs,low,.47*rnd(k,i+21)),mat);
        m.tri(q,b,d,mix(herbs,low,.39+.441*rnd(k,i+61)),mat);
      }
      // 冬天的积雪只停在露头朝上的台阶。高山、林地与路旁的石缝有不同的植被量。
      if(ice)return;
      const leaf=(p,w,h,key)=>{
        const b=rel(p,a,-.148*w,h*.61),t=rel(p,a,.313*w,h);
        const n=scarce?5:7;
        const front=[];
        for(let i=0;i<n;i++){
          const t=(i+.31*rnd(key,i))*TAU/n;
          const r=w*(.631+.415*rnd(key,i+5));
          front.push(rel(b,a,.706*r*cos(t),h*(.37*rnd(key,i+433)-.318),1.264*r*sin(t)));
        }
        for(let i=0;i<n;i++){
          const q=front[i],s=front[(i+1)%n];
          m.tri(t,q,s,tone(mix(herbs,tip,.56+.37*rnd(key,i+12)),.786+.284*rnd(key,i+7)),M.leaf);
          m.tri(p,s,q,mix(low,herbs,.19+.444*rnd(key,i+63)),M.leaf);
          if(scarce)continue;
          const mid=interp(q,s,.443),br=rel(mid,a,.321*w,-.047*h,.326*w);
          m.tri(interp(t,q,.427),s,br,mix(herbs,tip,rnd(key,i+312)),M.leaf);
          const f=rel(br,a,.054*w,-.25*h,.176*w);
          m.tri(q,br,f,mix(low,herbs,.696),M.leaf);
        }
      };
      const seed=interp(nose,top,.17);
      if(radius(seed)<radius(c.p)-.92&&seed[2]>-.687)return;
      const scale=min(size*1.14,1.)*(.689+.324*rnd(k,839));
      if(!scarce&&seed[2]<-3.5&&size>2.32&&rnd(k,713)<.373+vines*.53){
        // 迎风的矮松从石缝侧向探出。主干先逃出崖壁，再转向有光的一面。
        const loc=(x,z,t)=>rel(seed,a,x*scale,z*scale,t*scale);
        const root=loc(-.151,-.27,0),base=loc(.553,.366,.143),arm=loc(1.075,1.278,-.143);
        const head=loc(1.244,2.84,.583);
        m.stem(root,base,.224*scale,.168*scale,wood,M.bark,5);
        m.stem(base,arm,.173*scale,.142*scale,wood,M.bark,5);
        m.stem(arm,head,.138*scale,.083*scale,wood,M.bark,4);
        for(let t=0;t<3;t++){
          const joint=[loc(1.392,.976,-1.14),loc(1.798,1.751,.973),head][t],at=t<2?arm:head;
          if(t<2)m.stem(at,joint,.112*scale,.063*scale,wood,M.bark,4);
          const r=scale*(.69+.13*t);
          leaf(joint,r,1.072*r,k+t);
          leaf(rel(joint,a,.224*r,.27*r,-.77*r),r*.681,r*.776,k+t+62);
        }
      }else{
        const r=scale*min(.999,.392*size);
        leaf(seed,r,r*1.14,k);
        if(!scarce)leaf(interp(nose,top,.41),r*.8,r*.857,k+431);
      }
      if(size>.72&&seed[2]<-.1&&rnd(k,825)<.46+vines*.55){
        // 藤萝沿着断面分叉，离开岩缘才下垂。两侧不按等距挂须。
        const prev=rel(seed,a,.494,-.18);
        m.stem(seed,prev,.12,.087,wood,M.bark,4);
        const h=(2.19+4.68*rnd(k,161))*(.719+vines*.9);
        for(let n=0;n<(scarce?1:3);n++){
          let p=prev;
          const len=h*(n===0?1:.38+.31*rnd(n,k+91)),tangent=(n-1)*.662;
          for(let i=1;i<=6;i++){
            const f=i/6,q=rel(prev,a,.581*sin(f*PI)+.324*f,-len*f,tangent*f+.228*sin(5*f+n));
            const w=(.067+.217*rnd(k+i,n))*(1.17-f*.54),tint=mix(low,herbs,rnd(i+n,k)*.646);
            const l=rel(p,a,.023,0,w),r=rel(p,a,.023,0,-w);
            const u=rel(q,a,.027,-.07,.62*w),v=rel(q,a,.027,-.07,-.62*w);
            m.tri(p,l,q,tint,M.leaf);m.tri(l,u,q,tint,M.leaf);m.tri(p,q,r,low,M.leaf);m.tri(q,v,r,tint,M.leaf);
            const bud=rel(p,a,.211,.085,.059);
            m.tri(p,bud,rel(q,a,.187,-.112,w),mix(tint,tip,.61),M.leaf);
            p=q;
          }
        }
      }
    }
    for(const shelf of shelves)gardenShelf(shelf);
    // 一束藤从同一处土袋分开，先搭在岩肩再受重力下垂。在背风积水处更密。
    function hanging(c){
      const {a,j,wet,p}=c;
      const fall=cfg.season==='autumn',frost=cfg.snow;
      const clay=mix(fault,foot,.516),herb=fall?'#bb874d':skin;
      const leaf=frost?'#adbeb2':fall?'#cead6e':'#a3ad66';
      const count=1+floor(wet*2.6);
      const y=rel(p,a,-.33,-.186);
      const heavy=vines*wet;
      const root=rel(p,a,.119,-1.073);
      m.sway=0;
      m.stem(y,root,.164,.127,clay,M.bark,5);
      for(let i=0;i<count;i++){
        const key=3261+j*13+i;
        const head=rel(root,a,.184,-.205,(i-(count-1)*.5)*.48);
        const rope=.027+rnd(key,2)*.059;
        m.stem(root,head,.093,rope,clay,M.bark,4);
        const L=(6.6+12.598*heavy)*(.42+.71*rnd(key,8));
        const n=4+floor(4*heavy+L*.12);
        let prev=head;
        for(let k=1;k<=n;k++){
          const t=k/n,r=rope*(1.07-.915*t);
          const slip=.39*sin(2.03*t+i)+.153*sin(j+9.78*t);
          const q=rel(head,a,.331*sin(t*PI)-.216*t,-L*t,slip);
          m.sway=.06+.224*t;
          m.stem(prev,q,r+rope/n,r,mix(clay,herb,t*.36),M.leaf,3);
          if(!frost||rnd(key+k,4)>.49){
            for(const side of [-1,1]){
              const angle=a+side*(.71+.959*rnd(key+k,side))+.36*t;
              const u=.16+.43*(1.-t*.673)*rnd(key+k,1);
              const tint=mix(herb,leaf,rnd(key+k,5)*.563+.194);
              const at=interp(prev,q,.189+.485*rnd(key-k,2+side));
              const far=rel(at,angle,u,-u*(.897+1.15*t));
              const mid=rel(at,angle,u*.48,-u*.12);
              for(const d of [-1,1])m.tri(at,rel(mid,angle,0,-.063,d*.34*u),far,d>0?tint:tone(tint,.863),M.leaf);
            }
          }
          prev=q;
        }
      }
      m.sway=0;
    }
    if(vines)for(const col of columns){
      const {j,p,a,wet}=col;
      if((cfg.wl!=null&&p[2]<cfg.wl+.348)||abs(a-PI*.5)<.352)continue;
      if(rnd(j,863)<(.098+.311*wet)*vines)hanging(col);
      else if(id!=='brook'&&id!=='metro'&&!cfg.snow&&rnd(j,188)<.226)
        P.WILDLANDS.fallingIvy(m,id,rel(p,a,-.115,-.227),a,j);
    }
    // 站在列车一侧能看清海岬。碎屑沿母岩的节理堆积，矮松和灌木扎在背风面，
    // 港口是斜生的枝冠，湿地的水边低而平。取台阶或露头上的点做根，不能悬空摆树。
    function plantsOnCliff(){
      const city=id==='metro',estuary=id==='lake';
      if(!marine&&!['brook','forest','coffee','garden','pasture'].includes(id))return;
      const winter=cfg.snow,fall=cfg.season==='autumn';
      const wood=mix('#5f4331',fault,.44);
      const shade=mix('#304840',skin,.263);
      const leaf=fall?city?'#997343':'#b87b3f':city?'#59785a':estuary?'#648855':'#6e894b';
      const tip=winter?'#d5ddd9':fall?'#d69a50':city?'#a2af71':'#b2b967';
      const crown=(at,yaw,r,k,wide)=>{
        const n=city?(wide?7:5):wide?9:7;
        const lo=rel(at,yaw,-r*.19,-.651*r);
        const hi=rel(at,yaw,r*.159,r*(wide?.869:.892));
        const back={p:lo,c:shade},top={p:hi,c:mix(leaf,tip,.403+.57*rnd(k,73))};
        const belt=[];
        for(let i=0;i<n;i++){
          const d=rnd(i,k),a=(i+d*.41)*TAU/n;
          const p=rel(at,yaw,cos(a)*r*(.653+.462*d),r*(d-.17)*.538,sin(a)*r*(wide?.818:.915));
          belt.push({p,c:mix(shade,leaf,.581+.411*rnd(k,i))});
        }
        for(let i=0;i<n;i++){
          const a=belt[i],b=belt[(i+1)%n];
          face(top,a,b,M.leaf);face(back,b,a,M.leaf);
          if(city){
            // 城下的耐盐灌丛贴住崖背。直接让叶梢接续起伏的冠缘，
            // 省去互相遮挡的双层裙边。在岩体轮廓外仍有迎光面、背面和小缺口。
            const side=atan2(a.p[1]-lo[1],a.p[0]-lo[0]),odd=(k+i)%2;
            const spine=rel(a.p,side,r*(odd?.282:.371),r*(odd?-.31:.413),r*.155);
            const glint=mix(leaf,tip,rnd(k+i,36)*.725);
            const seam=interp(a.p,b.p,.76);
            m.tri(a.p,spine,seam,odd?mix(shade,leaf,.597):glint,M.leaf);
            continue;
          }
          if(i%2||!wide&&i%3)continue;
          // 从站台仰看见得到下缘的小枝叶，用明暗不同的叶梢打散冠底。
          const base=interp(lo,a.p,.721),next=interp(lo,b.p,.727);
          const out=atan2(base[1]-lo[1],base[0]-lo[0]);
          const spire=rel(base,out,r*.337,r*(.148+.341*rnd(k,734+i)),r*.097);
          const droop=rel(next,out,r*.241,-r*.273,-r*.085);
          m.tri(base,spire,droop,mix(leaf,tip,.126+.337*rnd(k,63+i)),M.leaf);
          m.tri(base,next,droop,mix(shade,leaf,.74),M.leaf);
          m.tri(a.p,spire,base,leaf,M.leaf);
          const mid=interp(a.p,b.p,.539);
          const side=atan2(mid[1]-at[1],mid[0]-at[0]);
          const nose=rel(mid,side,.267*r,r*(.117+.317*rnd(i,k+3)));
          const end=rel(mid,side,-.117*r,r*(.344+.411*rnd(i,k+7)));
          const light=mix(leaf,tip,rnd(k+i,36)*.731);
          m.tri(a.p,b.p,nose,leaf,M.leaf);
          m.tri(a.p,nose,end,light,M.leaf);
          m.tri(nose,b.p,end,tone(light,.938),M.leaf);
        }
      };
      // 海崖松在岩隙里先斜向外长，再回弯见光。每个枝梢只托一束长短各异的针叶，
      // 风口有透空的断枝，背风处的簇冠会相叠。即使冬天也能看见老针的冷绿色。
      const cliffPine=(root,a,k,scale)=>{
        const side=(rnd(k,142)>.5?-1:1)*(.49+.62*rnd(k,172));
        const lean=.32+.467*rnd(k,118);
        const bark=mix(wood,'#874d35',.32+.23*rnd(k,817));
        const under=mix('#243f3a',shade,.61);
        const light=mix('#739059','#91a666',.327+.41*rnd(k,85));
        const mid=mix(under,light,.523);
        const place=(p,h,d,x)=>rel(p,a,d*scale,h*scale,x*scale*side);
        function plume(end,yaw,w,key){
          const count=6;
          const axis=rel(end,yaw,.08*w,.287*w);
          const warm=mix(light,winter?'#c6d2d4':'#c9bf72',winter?.68:.126);
          const peak={p:rel(axis,yaw,.135*w,(.597+.408*rnd(key,23))*w),c:mix(mid,warm,.742),n:[0,0,1]};
          const base={p:rel(end,yaw,-.122*w,-.241*w),c:under};
          const rim=[];
          for(let i=0;i<count;i++){
            const u=TAU*(i+.39*rnd(i,key))/count;
            const l=w*(.546+.398*rnd(key,i));
            const h=.527*rnd(key,i+17)-.21+.164*cos(u);
            rim.push({p:rel(axis,yaw,l*cos(u),w*h,l*.762*sin(u)),n:tilt(cos(yaw+u),sin(yaw+u),.614),c:mix(under,light,.253+.561*rnd(key+21,i))});
          }
          for(let i=0;i<count;i++){
            const p=rim[i],q=rim[(i+1)%count];
            face(peak,p,q,M.leaf);face(base,q,p,M.leaf);
            // 一根梢条分三五小簇。向外沿枝抬头，针束间露出岩面，底缘不切成整块。
            const s=rnd(key+11,i),t=rnd(key+731,i),f=interp(p.p,q.p,.286+.424*s);
            const u=atan2(f[1]-end[1],f[0]-end[0]);
            const amp=w*(.253+.163*t),lift=w*(.074+.527*rnd(key+9,i));
            const j=rel(f,u,amp*.65,lift-.18*w,amp*(s-.43));
            const hue=mix(mid,warm,.244+.391*rnd(i,key+71));
            const pa={p:rel(j,u,.812*amp,.343*amp,-.414*amp),n:tilt(cos(u),sin(u),.36),c:mix(mid,hue,.514)};
            const pb={p:rel(j,u,.652*amp,.312*amp,.685*amp),n:tilt(cos(u),sin(u),.68),c:mix(under,hue,.707)};
            const paTop={p:rel(j,u,.125*amp,(1.223+.742*s)*amp,.072*amp),c:hue,n:[0,0,1]};
            const root={p:interp(f,base.p,.37),c:under};
            face(p,pa,paTop,M.leaf);face(pa,pb,paTop,M.leaf);face(paTop,pb,q,M.leaf);
            face(p,paTop,q,M.leaf);face(pb,pa,root,M.leaf);
            if((i+key)%2===0){
              const back={p:interp(paTop.p,peak.p,.621),c:hue};
              const fur={p:rel(paTop.p,u,-.223*amp,.521*amp,-.7*amp),c:mix(hue,warm,.486)};
              face(paTop,fur,back,M.leaf);face(fur,p,back,M.leaf);
            }
          }
        }
        const foot=place(root,-.39,-.28,-.041);
        const knee=place(root,1.24,lean,.304),notch=place(root,2.715,lean*1.159,.56);
        const apex=place(root,4.58+1.638*rnd(k,912),lean*.768,1.247);
        m.stem(foot,knee,.167*scale,.131*scale,bark,M.bark,5);
        m.stem(knee,notch,.137*scale,.098*scale,bark,M.bark,4);
        m.stem(notch,apex,.104*scale,.046*scale,wood,M.bark,4);
        const limb=(at,p,r,u)=>{
          const elbow=interp(at,p,.437);
          elbow[2]-=(.14+.336*rnd(k,u))*scale;
          m.stem(at,elbow,.078*scale,.058*scale,bark,M.bark,3);
          m.stem(elbow,p,.059*scale,.032*scale,wood,M.bark,3);
          plume(p,a+side*.7+u*.613,r*scale,k+u);
          const bud=place(elbow,.958+1.291*rnd(k,u+87),.32,-.78+.53*(u%3));
          m.stem(elbow,bud,.044*scale,.022*scale,wood,M.bark,3);
          plume(bud,a+side-.19*u,.664*r*scale,k+u+47);
        };
        limb(knee,place(knee,1.77+1.527*rnd(k,36),.74,-1.88),.72+.37*rnd(k,71),1);
        limb(notch,place(notch,.884+1.586*rnd(k,87),.446,1.261),.737+.315*rnd(k,17),2);
        if(rnd(k,122)>.374)limb(notch,place(notch,.47,-1.077,-.567),.804,3);
        const fork=place(apex,-.124,.583,-.679);
        m.stem(apex,fork,.041*scale,.026*scale,wood,M.bark,3);
        plume(fork,a-side,.662*scale,k+81);
        plume(apex,a+.361*side,scale*(.747+.326*rnd(k,487)),k+82);
      };
      const tree=(root,a,k,scale)=>{
        if(estuary)return cliffPine(root,a,k,scale);
        const lean=(rnd(k,19)>.5?1:-1)*(.46+rnd(k,18)*.396);
        const place=(p,h,d,x)=>rel(p,a,d*scale,h*scale,x*scale*lean);
        const base=place(root,-.34,-.097,0),fork=place(root,1.42,.563,.336);
        const head=place(root,3.56,.527,1.33);
        m.stem(base,fork,.173*scale,.145*scale,wood,M.bark,4);
        m.stem(fork,head,.152*scale,.091*scale,wood,M.bark,4);
        const verts=[place(fork,.892,.461,-.931),place(fork,.73,.05,1.624),place(head,.832,.064,.32)];
        for(let v=0;v<verts.length;v++){
          const p=verts[v];
          m.stem(v===2?head:fork,p,.084*scale,.049*scale,mix(wood,core,.197),M.bark,3);
          crown(p,a+lean*1.22,(v===2?1.14:.88)*scale,k+v,true);
          crown(place(p,.207,-.083,.893),a+lean,.59*scale,k+47+v,false);
        }
      };
      const shingle=(point,a,width,rise,k)=>{
        const head=[],foot=[],rim=[];
        const sand=mix(core,lime,.36+.369*rnd(k,519));
        const back=mix(core,fault,.71);
        const mid=mix(back,skin,.137+.451*rnd(k,634));
        const cap={p:rel(point,a,width*.41,rise*1.04),c:sand};
        const dip={p:rel(point,a,-width*.44,-rise*1.251),c:rgb(fault)};
        const cuts=city&&width<1.42?width<.894?4:5:6;
        for(let i=0;i<cuts;i++){
          const side=(i+.39*rnd(k,i))*TAU/cuts,r=.862+.247*rnd(k,i+67);
          const z=.66+.33*rnd(k,i+51);
          const edge=(x,y,w,c)=>({p:rel(point,a,width*(x+r*w*cos(side)),y*rise,w*width*1.43*sin(side)),c});
          head.push(edge(.364,z,.54,mix(mid,sand,rnd(k,i+97)*.674)));
          rim.push(edge(.483,z-.243,.686,mix(back,sand,.486)));
          foot.push(edge(.426,-.767,r,mix(back,'#44484b',.431)));
        }
        for(let i=0;i<cuts;i++){
          const j=(i+1)%cuts;
          face(cap,head[i],head[j],M.rock);
          face(head[i],rim[i],head[j],M.rock);face(head[j],rim[i],rim[j],M.rock);
          face(rim[i],foot[i],rim[j],M.rock);face(rim[j],foot[i],foot[j],M.rock);
          face(foot[j],foot[i],dip,M.rock);
        }
      };
      let gap=0;
      for(const col of columns){
        const {j,a,wet}=col,k=6017+j;
        gap--;
        if(city&&min(abs(a+.305),abs(a-.337))<.109)continue;
        if(marine){
          const ridge=marine[j];
          const summit=interp(ridge[1].p,ridge[2].p,.796);
          const support=interp(ridge[5].p,ridge[6].p,.868);
          const size=.413+.829*rnd(k,23);
          if(rnd(k,17)<.338+wet*.226){
            const w=.38+1.16*rnd(k,287);
            shingle(ridge[8].p,a,w,.911+2.97*rnd(j,89),k);
            if(w>.87)shingle(support,a,w*.62,.48+1.24*rnd(k,121),k+321);
          }
          const woodwind=sat(.517+wet*.29+.205*sin(6*a+phase)+.217*cos(9*a+wind));
          if(gap<0&&rnd(k,66)<woodwind*.39){
            tree(summit,a,k,(1.169+.936*rnd(k,971))*(city?.979:1.136));
            gap=3;
          }
          if(rnd(k,49)<woodwind){
            const root=rnd(k,11)<.27?support:summit;
            crown(root,a+.72,size,k,false);
            if(size>.797)crown(rel(root,a,.221,.183,-size*.67),a+.47,size*.657,k+731,false);
          }
        }
        if(wet*.59+.113<rnd(k,15))continue;
        const tier=2+floor(rnd(k,27)*(marine?6:4));
        const base=rows[tier][j].p,bud=rel(base,a,.19,-.234);
        if(marine&&base[2]<waterline(id)+8)continue;
        const r=.682+.665*rnd(k,43);
        if(cfg.floor&&basinRoof([bud[0],bud[1],bud[2]+1.31*r],1.54)<bud[2]+1.31*r)continue;
        crown(bud,a+.74,r,k+7,true);
        // 从同一蓬叶的底部落下，根部宽、末梢随风碎开。岩缝向内的部分自然遮住。
        const length=min(marine?max(.614,base[2]-waterline(id)-.981):23,r*(4.627+9.986*wet));
        let row=[rel(bud,a,.147,0,-r*.39),rel(bud,a,.231,0,r*.535)];
        for(let v=1;v<=6;v++){
          const t=v/6,w=(.919-.884*t)*r*(.269+.384*rnd(k,v));
          const sway=.291*sin(v+1.28*a);
          const p=rel(bud,a,.218+.243*sin(t*PI)-.061*t,-length*t,sway);
          const next=[rel(p,a,.021,-.217,-w),rel(p,a,.017,.126,w)];
          const color=mix(leaf,tip,.047+.344*rnd(k+v,266));
          m.tri(row[0],next[0],row[1],mix(shade,color,.684),M.leaf);
          m.tri(row[1],next[0],next[1],color,M.leaf);
          const dir=v%2?1:-1;
          m.tri(interp(row[0],row[1],.5),next[v%2],rel(p,a,.245,-.43,dir*1.53*w),mix(color,tip,.283),M.leaf);
          if(v%2&&w>.063){
            const mid=interp(row[0],next[1],.54);
            const side=rel(mid,a,.28,.116,-dir*w*1.708);
            m.tri(row[0],mid,side,color,M.leaf);
            m.tri(side,mid,rel(side,a,.14,-.52,dir*w*.419),mix(leaf,tip,.459),M.leaf);
          }
          row=next;
        }
      }
    }
    plantsOnCliff();
    // 顺着地表实际水线收口。只在贯穿雨林的出水口做落瀑，泉流在风中散成细股。
    let falls=0;
    const level=cfg.wl;
    if(level!=null&&!cfg.bay){
      const stream=id==='jungle';
      const crest=([x,y])=>[x,y,level];
      function cataract(A,B){
        const at=interp(A,B,.5),angleOut=angle(at);
        const h=hypot(A[0]-B[0],A[1]-B[1]);
        if(h<.03)return;
        const arms=max(1,Math.ceil(h/.283)),u=falls++*13.061;
        for(let i=0;i<arms;i++){
          const l=interp(A,B,i/arms),r=interp(A,B,(i+1)/arms),j=u+i;
          const length=14+24*rnd(j,231);
          const side=1.58+rnd(j,726)*.85;
          const mid=interp(l,r,.5);
          const wet=mix('#709eab','#accdd1',rnd(j,34));
          const bank=(a,t)=>{
            const cut=sat((t-.16)*.91),p=interp(a,mid,cut);
            const bend=side*sqrt(t)+.739*t*t;
            return rel(p,angleOut,bend,-length*t,t*t*(.32+.347*rnd(j,654)));
          };
          let x=l,y=r;
          for(const t of [.012,.056,.184,.454,.697,.923,1]){
            const a=bank(l,t),b=bank(r,t);
            m.quad(x,a,b,y,mix(wet,'#d7eeee',.56*t*t),M.water);
            x=a;y=b;
          }
          const drop=bank(mid,1.051);
          m.tri(x,drop,y,'#c9dee8',M.water);
          for(let v=0;v<3;v++){
            const at=bank(mid,1.15+v*.07+rnd(j,v)*.065);
            const l=rel(at,angleOut,0,-.417,.024),r=rel(at,angleOut,.038,-1.1,-.011);
            m.tri(at,l,r,'#c7dee5',M.water);
          }
        }
      }
      for(let j=0;j<samples.length;j++){
        let a=samples[j],b=samples[(j+1)%samples.length];
        if(min(a[2],b[2])>=level)continue;
        if(cfg.wet&&!cfg.wet((a[0]+b[0])*.5,(a[1]+b[1])*.5))continue;
        if(a[2]>level)a=interp(b,a,(level-b[2])/(a[2]-b[2]));
        if(b[2]>level)b=interp(a,b,(level-a[2])/(b[2]-a[2]));
        const s=crest(a),t=crest(b);
        if(a[2]<level)m.tri(a,b,s,cfg.ice?'#96bdcd':'#6e97a2',cfg.ice?M.pice:M.water);
        if(b[2]<level)m.tri(b,t,s,cfg.ice?'#9ac5d5':'#779faa',cfg.ice?M.pice:M.water);
        if(stream&&a[0]>24)cataract(s,t);
      }
    }
    m.sway=was;
    oceanSide(m,start);
    return {start,sealed,finish:m.w.length,edge:samples.length,falls};
  }
  // 从同一水湾向外才算海。圆形水域粗判会误涂山体侧壁、伏流和岩角，
  // 只为确定处于外侧的三角面保留独立标记，池底、鱼群、近岸浅滩仍用原有水色。
  function oceanSide(m,start){
    for(let i=start;i<m.w.length;i++)m.w[i]=-2048-m.w[i];
  }
  P.ISLE_ROOTS={build,waterline,oceanSide,castleBed};
  (P.geometryModules ||= {}).isleRoots=loadIsleRoots;
})();
