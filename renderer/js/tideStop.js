/* 潮汐线。轨顶为 z=0，栈台和升降踏板 z=2.85。先按正 y 一侧放样，另一岸连法线和面序一起镜像。 */
(function tideStops(){
  'use strict';
  const P=window.PP,G=P.g3,M=G.MAT;
  const {PI,abs,cos,sin,sqrt,hypot,min,max,floor}=Math,K=2.83/1.155,T=PI*2,D=2.85;
  const dock=8131,hoist=8132,edges=[-1,1];
  const ink='#32363a',shadow='#483837',nut='#714b3c',cedar='#936247',grain='#ba865e',wax='#d4a573';
  const iron='#405256',tin='#6a7e7c',salt='#9da49a',rope='#c09c69',brass='#956e52',rim='#ad8968';
  const linen='#e8d2a8',light='#ffda8f',coal='#504544',stone='#808477',algae='#5a6956';
  // 海雾中的浅漆会比同一颜色的室内木板更灰。砖红只沾少数绑带和旧漆缺口。
  const styles={
    home: {kind:'ridge',tie:'#544941',paint:'#687369',roof:'#425e60',trim:'#9c9474',skin:'#e2cda1',bloom:'#e4c28d'},
    brook:{kind:'rain',tie:'#414846',paint:'#687c77',roof:'#495953',trim:'#a7af95',skin:'#d7c593',bloom:'#bcbad3'},
    metro:{kind:'arch',tie:'#394b55',paint:'#48636a',roof:'#668886',trim:'#ae9265',skin:'#e5d9b9',bloom:'#c68b75'},
    beach:{kind:'sail',tie:'#795945',paint:'#9e7954',roof:'#eee3c7',trim:'#b68c69',skin:'#f1e0bb',bloom:'#d39776'},
    sea:  {kind:'shell',tie:'#435367',paint:'#617783',roof:'#98b8bf',trim:'#b49777',skin:'#e8daca',bloom:'#cfa2a1'},
    lake: {kind:'reed',tie:'#514c3f',paint:'#75785a',roof:'#988153',trim:'#a39576',skin:'#dfca9f',bloom:'#e1dec4'}
  };
  const boards=['#887968','#918275','#968775','#998876','#918172','#857567','#85796b','#9b896d'];
  const rnd=(seed,k=1)=>{const n=sin(seed*12.771+k*76.757)*17235.982;return n-floor(n);};
  const hue=(c,s)=> (typeof c==='string'?G.hex(c):c).map(v=>min(1,v*s));
  const interp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  const clamp=t=>max(0,min(1,t));
  function kit(id,o,pk){
    const m=new G.Mesh().pk(pk),s=styles[id]||styles.home;
    const H=+o.height||52,cold=!!o.snow,fall=o.season==='autumn';
    const tri=(a,b,c,t,k=M.flat)=>m.tri(a,b,c,t,k);
    const quad=(a,b,c,d,t,k=M.flat)=>m.quad(a,b,c,d,t,k);
    const box=(x,y,z,X,Y,Z,c,k=M.plank,top,mat)=>m.box(x,y,z,X,Y,Z,c,k,top,mat);
    // 用等比例断面做带封头的梁、钢索和销钉。垂直、斜置、横放时木料的宽度一致。
    function rod(a,b,r,c=iron,k=M.metal,n=5,w=r,cap=false){
      const x=b[0]-a[0],y=b[1]-a[1],z=(b[2]-a[2])/K,h=hypot(x,y),l=hypot(h,z);
      if(l<.0001)return;
      const u=h>1e-7?x/h:1,v=h>1e-7?y/h:0;
      let p,q,first,last;
      for(let j=0;j<=n;j++){
        const t=T*j/n+(n===4?PI/4:0),ss=sin(t),cc=cos(t);
        const X=-v*cc-z/l*u*ss,Y=u*cc-z/l*v*ss,Z=h/l*ss*K;
        const A=[a[0]+r*X,a[1]+r*Y,a[2]+r*Z],B=[b[0]+w*X,b[1]+w*Y,b[2]+w*Z];
        if(j){
          quad(p,A,B,q,c,k);
          if(cap&&j>1&&j<n){if(cap!=='tip')tri(first,A,p,c,k);tri(last,q,B,c,k);}
        }else {first=A;last=B;}
        p=A;q=B;
      }
    }
    const beam=(a,b,r,c=s.tie,k=M.plank,end=r)=>rod(a,b,1.414*r,c,k,4,1.414*end,true);
    // 车站的油灯、粗陶、柱础和绞轮端盖都由真实剖面旋成。每行从下方继承接缝。
    function lathe(x,y,z,rows,n=9){
      const at=(a,t)=>[x+t[1]*cos(a),y+t[1]*sin(a),z+t[0]];
      for(let i=1;i<rows.length;i++){
        const lo=rows[i-1],hi=rows[i],c=lo[2],k=lo[3]??M.metal;
        for(let j=0;j<n;j++){
          const a=T*j/n,b=T*(j+1)/n,A=at(a,lo),B=at(b,lo),C=at(b,hi),F=at(a,hi);
          if(!hi[1])tri(A,B,C,c,k);else if(!lo[1])tri(A,C,F,c,k);else quad(A,B,C,F,c,k);
        }
      }
    }
    // 植入柱箍的钉根藏在实心铁件内，仅保留外露端面。吊杆套环两端可见，端帽另算。
    const dot=(x,y,z,r,c=brass,cap=true)=>rod([x,y+.024,z],[x,y-.035,z],r,c,M.metal,r<.045?5:7,r*.82,cap);
    return {m,s,H,cold,fall,tri,quad,box,rod,beam,lathe,dot,id};
  }
  // y 镜像后保持局部 x 轴随线路正向，外法线和三角面朝向保持一致。
  function finish(m,side){
    m.pk(0);
    if(side!==-1)return m;
    const {p,n,c,w,m:mat}=m;
    for(let j=1;j<p.length;j+=3){p[j]=-p[j];n[j]=-n[j];}
    for(const [list,step] of [[p,3],[n,3],[c,3],[w,1],[mat,1]]){
      for(let j=step;j<list.length;j+=step*3)for(let k=j;k<j+step;k++){
        const a=list[k];list[k]=list[k+step];list[k+step]=a;
      }
    }
    return m;
  }
  // 只有实际在甲板上的腰栏、椅背、柱和物象占脚步。栈台中间始终能横穿去车门。
  const bays={home:[5.24,9.6],brook:[4.16,10.76],metro:[5.85,9.61],beach:[4.07,10.648],sea:[5.67,10.1],lake:[3.7,10.84]};
  const gardenFront=(id,x)=>{
    const [a,b]=bays[id];
    return max(7.043,-min(x-a,b-x)*1.4+7.043);
  };
  function clear(id,side,x,y){
    const d=side*y,u=abs(x);
    if(!(u<=11.35&&d>=3.89))return false;
    if(u<=1.26)return d<=9.94||level(id)&&d<=13.54&&u<=(d>12.93?.89:1.18);
    if(d>8.897||u>11.02&&d>3.956)return false;
    if(x<=-2.14&&d>7.047||x<=-1.99&&d>8.76||x>0&&d>gardenFront(id,x))return false;
    return true;
  }
  function cameraRoom(id,x,y,z){
    const u=abs(x),seat=min(x+9.109,-4.221-x,8.43-y,(z-2.131)/K);
    const roof=max((10.47-z)/K,5.162-y,x+1.57);
    return min(11-u,9.14-y,roof,x<0?max(7.166-y,1.919-u,seat):gardenFront(id,x)+.113-y);
  }

  // 栈桥的水线低于轨顶 0.18。石墩湿痕、贝壳和箱梁分别接在真实水平面与枕木上。
  // 扫帚届不到的椅子脚和种植槽下。风会带走轻物，只在靠边处留下几片，
  // 海港是锈痕，沙滩有小撮细砂，芦湾碎苇，树下有长柳叶。
  function driftwood(k){
    const {id,quad,tri,s,cold,fall}=k;
    const [a,b]=bays[id],willow=id==='brook',shore=id==='beach'||id==='sea',reed=id==='lake';
    const salt=cold?'#dde2df':shore?'#d3be9a':id==='metro'?'#967961':'#948565';
    // 风带来的沉积沿缝堆在阶边。叶柄侵入木面少许，尖端翻起，不能像纸片漂在脚面上。
    for(let i=0;i<49;i++){
      if(i%4===2&&!willow&&!shore)continue;
      const front=i%3,turn=rnd(17+i,id.length),A=rnd(7,i+71),B=rnd(42,i+9);
      const x=front?a+.088+turn*(b-a-.176):-9.118+4.934*turn;
      const y=(front?7.799:8.518)-(.116+A*A*(front?1.622:.932)),j=floor((y-3.752)/.338);
      const c=3.752+.338*j+.169,R=.039+.183*B;
      if(cold||shore||id==='metro'||i%5===0){
        // 拖洗过的中间只剩一道水晕，霜和碎砂留在木板凹边。
        // 避免整齐的白三角像断裂的板面；各段共享边缘，末端收细。
        if(cold&&A>.723)continue;
        const radius=R*(.634+.921*A),w=.018+.041*A;
        const frost=cold?hue('#c3c6bf',.836+.151*B):hue(salt,.834+.127*B);
        const mark=(s,t)=>[x+radius*s,c-.142+w*(.625+.247*sin(4.29*s+turn)+t),D+.004+w*.038*(1-s*s)];
        const a=mark(-1,0),b=mark(-.73,-.251),d=mark(.315,-.336);
        const p=mark(-.458,.483),q=mark(.412,.376),r=mark(.746+.247*B,0);
        tri(a,b,p,hue(frost,.923),M.flat);quad(b,d,q,p,frost,M.flat);
        tri(q,d,r,hue(frost,1.057),M.flat);
        if(cold&&A>.429)tri(p,q,mark(.023,.798),hue(frost,1.067),M.flat);
        continue;
      }
      const color=fall?'#b97646':reed?'#b09b6e':turn>.426?'#93865a':'#6d7553';
      const t=23.448*turn,l=willow?.268:.176,w=reed?.019:willow?.031:.046;
      const p=[x,c,D+.007],q=[x+cos(t)*l,c+.812*l*sin(t),D+.011+B*.013];
      const petal=j=>[x+cos(t)*l*.453-j*w*sin(t),c+sin(t)*.332*l+j*w*cos(t),D+.009+B*.008];
      tri(p,petal(1),q,hue(color,1.26),M.flat);
      tri(p,petal(-1),q,color,M.flat);
    }
    // 右端缺的一角补过一小块硬木，铜钉新旧不一。
    for(const x of [-9.104,3.198]){
      const y=x>0?4.291:8.282,h=D+.011;
      const p=(a,b)=>[x+(x>0?a:-a),y+b,h+(b>-.12&&b<.05?.005:0)];
      quad(p(-.324,-.126),p(.221,-.126),p(.49,.094),p(-.361,.094),'#ae8f74',M.plank);
      for(const a of [-.246,.177])quad(p(a,-.056),p(a+.043,-.033),p(a+.024,.028),p(a-.015,-.005),coal,M.metal);
    }
  }
  function platform(k){
    driftwood(k);
    const {s,box,rod,beam,quad,tri,lathe,cold}=k;
    for(const y of [4.314,8.819]){
      box(-11.69,y-.177,1.37,11.69,y+.177,2.04,shadow);
      for(let i=0;i<=6;i++){
        const x=(i-3)*3.663;
        lathe(x,y,0,[[-3.44,.457,'#454d4c',M.rock],[-.337,.379,'#556058',M.stone],
          [.197,.368,'#7c8173',M.stone],[.58,.357,'#9d997c',M.stone],[.68,.402,stone,M.stone],
          [1.31,.414,iron],[1.423,.369]],8);
        box(x-.42,y-.415,1.33,x+.42,y+.418,1.556,coal,M.plank);
        for(const t of edges)if(abs(x+t*1.12)<11.69)
          beam([x+t*.268,y,.731],[x+t*1.169,y,1.623],.108,nut);
        for(let j=0;j<12;j++){
          const a=T*j/12+.61*i,w=rnd(i+71,j),r=.357;
          const p=(a,t,h)=>[x+cos(a)*t,y+sin(a)*t,h];
          // 苔片和贝壳扣在八角墩的实面上，避免圆半径使它们悬在切角外。
          const skin=(a,h)=>(.379-.022*clamp((h+.337)/.534))*cos(PI/8)/cos((a+T)%(PI/4)-PI/8);
          const A=p(a-.137,skin(a-.137,.149)-.002,.149),B=p(a+.162,skin(a+.162,.107)-.002,.107),F=p(a,r+.034,.276+.164*w);
          tri(A,B,F,hue(algae,.93+w*.126),M.moss);
          if(j%3===i%3){
            const C=p(a,skin(a,.132)-.002,.132),b=p(a,r+.082,.265);
            tri(C,b,p(a-.185,r+.011,.256),'#b7a788',M.rock);
            tri(C,p(a+.183,r+.014,.231),b,'#e3c8a1',M.stone);
          }
        }
      }
    }
    for(let j=0;j<=12;j++){
      const x=(j-6)*1.881;
      box(x-.108,3.493,1.972,x+.108,9.843,2.568,nut);
    }
    // 靠车一边是两层有端头销钉的防撞木。干燥端、盐霜、旧钉都在木纹内。
    box(-11.75,3.499,1.895,11.75,3.711,2.715,s.tie);
    box(-11.75,9.671,1.88,11.75,9.86,2.717,s.tie);
    box(-11.736,3.618,2.51,11.736,9.762,2.716,coal);
    for(let i=0;i<13;i++){
      const x=(i-6)*1.881;
      box(x-.096,3.488,1.941,x+.096,3.501,2.641,iron,M.metal);
      for(const z of [2.109,2.408])rod([x,3.505,z],[x,3.481,z],.052,tin,M.metal,6,.045,true);
    }
    // 贴脚处留古木的拼缝和抛光痕。跨入升降门的一段由与地板齐平的铜边压住。
    const palette=boards;
    let tile=0;
    for(let j=0;j<18;j++){
      const a=3.752+j*.338,b=a+.332;
      let x=-11.747;
      while(x<11.7){
        let X=x+4.72+rnd(j,++tile)*2.959-(x< -11?.76*(j%4):0);
        if(X>9.562)X=11.747;
        const base=palette[floor(rnd(j,tile+9)*palette.length)];
        const y=(a+b)*.5;
        // 拼缝底是同一层防潮板。只在露出的四个外边收口，内部不堆看不到的六面木盒。
        const p=[x,a,D-.027],q=[X,a,D-.027],r=[X,b,D-.027],s0=[x,b,D-.027];
        const side=(l,o)=>quad([l[0],l[1],2.711],[o[0],o[1],2.711],o,l,s.tie,M.plank);
        quad(p,q,r,s0,nut,M.plank);
        if(x< -11.74)side(s0,p);
        if(X>11.74)side(q,r);
        if(!j)side(p,q);
        if(j===17)side(r,s0);
        // 门口一块常拆的踏板留着新材的浅蜜色，椅后是背阴的暗漆。
        const patch=(j===3||j===11&&k.id==='metro')&&x<.36&&X>.36;
        const col=hue(patch?'#b39c7e':base,.958+.068*abs(y-6.2)/3+.081*rnd(tile,j));
        quad([x,b,D-.026],[X,b,D-.026],[X-.017,b-.014,D],[x+.021,b-.014,D],hue(col,.883),M.flat);
        quad([x+.011,a+.014,D],[X-.014,a+.014,D],[X-.017,b-.014,D],[x+.021,b-.014,D],col,M.plank);
        const idx=k.m.w.length-6,plank=64.2+2*j;
        for(let h=0;h<6;h++)k.m.w[idx+h]=-plank-(h===2||h>=4?.993:.007);
        quad([x,a,D-.026],[X,a,D-.026],[X-.014,a+.014,D],[x+.011,a+.014,D],hue(col,1.087),M.flat);
        // 只在客人常踩到的门边留几道水洗的浅色旧痕。木端塌进拼缝，不能漏出彩漆底衬。
        for(const edge of edges){
          const u=edge*(.294+rnd(tile,j+21)*.704);
          if(u>x+.129&&u<X-.161){
            const h=hue(col,.964+.146*rnd(j,tile+116)),t=.046+rnd(tile,j+219)*.064;
            const p=[u-t,y-.142,D+.001],q=[u+.97*t,y-.129,D+.002];
            tri(p,q,[u-.042,y+.132,D+.002],h,M.flat);
            tri([u-.042,y+.132,D+.002],q,[u+.055,y+.091,D+.002],hue(h,1.022),M.flat);
          }
        }
        if(j%3!==1){
          const q=x+.113;
          quad([q-.021,y-.024,D+.001],[q+.024,y-.022,D+.001],[q+.019,y+.022,D+.001],[q-.021,y+.024,D+.001],coal,M.metal);
        }
        for(let v=0;v<2;v++){
          const t=x+.09+(X-x-.357)*rnd(tile,v),m=y+(rnd(j+352,tile+v)-.5)*.209;
          tri([t,m,D+.003],[t+.176,m-.01,D+.006],[min(t+.708,X),m-.014,D+.002],hue(col,v?.758:1.192),M.flat);
        }
        x=X+.009;
      }
    }
    for(let i=-7;i<=7;i++){
      const x=i*1.566;
      box(x-.78,3.49,2.68,x+.78,3.745,D,i===0?brass:'#806143',M.plank,
        abs(i)<=1?'#e0b875':'#c8a66d');
      if(abs(i)>1){
        for(const a of [-.46,-.178,.104,.386]){
          quad([x+a,3.566,D+.006],[x+a+.137,3.566,D+.006],[x+a+.214,3.666,D+.006],[x+a+.074,3.666,D+.006],
            '#846445',M.flat);
        }
      }else if(!i){
        // 双向脚印只标门边。金属镶条与踏板同向，不给整个平台刷荧光带。
        for(const t of edges)for(let v=0;v<2;v++){
          const y=3.571+.138*v;
          quad([0,y,D+.008],[.31*t,y+.079,D+.008],[.31*t,y+.14,D+.008],[0,y+.06,D+.008],nut,M.flat);
        }
      }
    }
    for(const a of edges){
      const x=a*11.553;
      for(const y of [4.474,6.861,9.674]){
        box(x-.081,y-.081,D,x+.081,y+.081,5.552,hue(s.paint,.889+.163*rnd(x,y)));
        box(x-.105,y-.102,5.523,x+.105,y+.103,5.724,brass,M.metal,cold?'#e6e3d7':rim,cold?M.snow:M.metal);
      }
      for(const h of [4.068,5.387])beam([x,4.449,h],[x,9.678,h],.061,s.tie);
      // 第六根正是转角立柱，复用它，不能在相同位置再埋一根桩。
      for(let i=0;i<5;i++){
        const u=a*(1.949+i*1.925);
        box(u-.078,9.593,D,u+.078,9.741,5.742,nut);
      }
      for(const z of [3.816,5.317])beam([a*1.952,9.668,z],[a*11.572,9.668,z],.085,s.paint);
    }
    box(-1.832,9.69,2.522,1.832,9.941,D+.011,iron,M.metal,tin);
    for(let i=-6;i<=6;i++){
      const x=i*.258;
      quad([x-.029,9.713,D+.017],[x+.025,9.713,D+.017],[x+.065,9.902,D+.017],[x+.001,9.902,D+.017],rim,M.metal);
    }
  }

  // 檐口和升降楼共用剖面。古树重檐、风雨坡、铜拱、张帆、扇贝、草束各有不同的受力方式。
  function roofProfile(kind,t){
    const r=abs(t),q=1-r;
    if(kind==='arch')return sqrt(max(0,1-.97*t*t))-.173;
    if(kind==='shell')return sqrt(max(0,1-r**1.58))*(.85-.087*cos(PI*t*2))+.13*q;
    if(kind==='sail')return .137*q+.862*q*q;
    if(kind==='rain')return .57*q+.428*q*q+(t>0?-.207*r:0);
    if(kind==='reed')return 1-r**1.49;
    return .637*q+.355*q*q;
  }
  // 海岸帆布和溪畔长雨坡的最低处低于檐口。留出垂度和斜椽的厚度，
  // 不让水平木枋穿出屋面。近景、海上剪影与绞轮房使用同一安装高度。
  const liftRoof=(s,tower=false)=>s.kind==='sail'?(tower?1.084:1.228):s.kind==='rain'?(tower?.76:.91):
    s.kind==='reed'?.394:s.kind==='ridge'?.268:.192;
  function roof(k,x,X,y,Y,z,h,bay,small=false,low=false){
    const {s,cold,quad,tri,beam,rod}=k;
    const {kind,trim}=s,reed=kind==='reed',sail=kind==='sail',glass=kind==='arch',shell=kind==='shell';
    const mid=.5*(y+Y),radius=.5*(Y-y),w=X-x;
    const f=(u,t,d=0)=>{
      const e=abs(2*u-1),v=abs(t);
      const sag=sail?-.24*h*sin(PI*u)**2*(.62+.371*v):0;
      const end=(kind==='ridge'?.177:kind==='rain'?.067:reed?.052:shell?.092:.036)*e**5*v**2;
      const hip=reed||kind==='rain'?.195:.044;
      const loft=glass?.158*cos(2*PI*u):shell?.529*(.5+.5*cos(2*PI*u)):0;
      const lip=shell?.447*(.5-.5*cos(T*u*(small?2:3)))*v**3:0;
      const Z=z+h*(roofProfile(kind,t)*(1-hip*e**5)+end)+sag+loft*(1-v)+lip;
      return [x+u*w,mid+t*radius,Z+d];
    };
    const n=low?2:small?6:12,p=low?6:small?10:12;
    const roofCol=cold?'#d5dcda':s.roof,top=cold?M.snow:sail?M.cloth:glass||shell?M.metal:reed?M.flat:M.tile;
    const under=sail?s.skin:glass?'#9cbcbc':reed?'#93734d':s.tie;
    for(let j=0;j<n;j++)for(let i=0;i<p;i++){
      const a=j/n,b=(j+1)/n,v=-1+2*i/p,t=v+2/p;
      const panel=glass&&!low&&i>1&&i<p-2&&j%6!==0&&!cold;
      const col=panel?'#a1c2bb':hue(roofCol,low?1:.938+.106*rnd(j+bay,i));
      quad(f(a,v),f(b,v),f(b,t),f(a,t),col,panel?M.glass:top);
      const border=sail?.059:reed?.426:.191;
      if(!low&&!panel)quad(f(a,t,-border),f(b,t,-border),f(b,v,-border),f(a,v,-border),under,sail?M.cloth:reed?M.flat:M.plank);
      if(i===0||i===p-1){
        const l=i===0?-1:1;
        quad(f(a,l),f(a,l,-border),f(b,l,-border),f(b,l),sail?trim:reed?'#9e7749':s.tie,M.flat);
      }
      if(low)continue;
      if(reed&&!cold){
        if(i===0||i===p-1||i===2||i===p-3){
          const l=i<p/2?-1:1,r=abs(l<0?v:t);
          for(let z=0;z<7;z++){
            const u=a+(z+.286)*(b-a)/7,R=rnd(17*z+j,i+143);
            const base=f(u,l*(r-.121),.079),tip=f(u+.007,l*(r+.024+.043*R),-.056-.151*R);
            tri(base,f(u+.019,l*(r-.117),.079),tip,hue(trim,.794+.39*R),M.flat);
          }
        }
      }else if(!sail&&!glass&&!shell&&!cold&&i!==p/2-1&&i!==p/2){
        const l=i<p/2?v:t,Q=i<p/2?.019:-.019;
        quad(f(a,l,.023),f(b,l,.023),f(b,l+Q,.043),f(a,l+Q,.043),hue(roofCol,.771),M.flat);
      }
    }
    if(low)return mounted;
    for(let j=0;j<=n;j++){
      const u=j/n,face=!j||j===n,mast=face||j%n===n/2;
      if(!(mast||glass||shell||j%3===0))continue;
      for(let i=0;i<p;i++){
        const a=-1+2*i/p,b=a+2/p;
        const r=face?.072:glass||shell?.032:.044;
        const col=face?trim:sail?rope:glass||shell?tin:s.tie;
        const t=face?-.082:glass||shell?.044:sail?.031:-.21;
        rod(f(u,a,t),f(u,b,t),r,col,sail?M.cloth:glass||shell?M.metal:M.plank,4);
      }
      if(!face)continue;
      // 端面浅色包边，干燥的榫木版挡住两层立板之间的空隙。
      for(let i=0;i<p;i++){
        const a=-1+2*i/p,b=a+2/p;
        quad(f(u,a),f(u,b),f(u,b,reed?-.423:-.189),f(u,a,reed?-.423:-.189),sail?trim:s.paint,M.flat);
      }
    }
    for(const t of sail?[-1,0,1]:[-1,-.51,0,.51,1]){
      let A;
      for(let i=0;i<=n;i++){
        const z=t===0?.035:abs(t)===1?-.096:-.337,B=f(i/n,t,z);
        const r=t===0?.094:abs(t)===1?.074:.061;
        if(A)rod(A,B,sail?.043:r,sail?rope:t===0?trim:s.tie,sail?M.cloth:glass||shell?M.metal:M.plank,5);
        A=B;
      }
    }
    if(sail){
      for(const u of [0,1]){
        const tip=f(u,0,.417),joint=f(u,0,-1.562);
        rod(joint,tip,.068,s.tie,M.plank,6,.062,true);
        for(const t of edges)rod(tip,f(u,t,.035),.022,rope,M.cloth,4);
      }
    }
    // 支点落在实际的两块三角瓦面上。帆布和玻璃拱面曲率大，直接问连续曲线
    // 会让贴近檐角的木料顶点高出离散网面，特别是绞车棚的两道斜撑。
    return mounted;
    function mounted(u,t,d=0){
      const a=clamp(u)*n,b=clamp((t+1)*.5)*p;
      const i=min(n-1,floor(a)),j=min(p-1,floor(b)),r=a-i,s=b-j;
      const corner=(l,q)=>f(l/n,2*q/p-1)[2];
      const top=corner(i,j)*(1-max(r,s))+corner(i+1,j+1)*min(r,s)+
        (r>s?corner(i+1,j)*(r-s):corner(i,j+1)*(s-r));
      return [x+u*w,mid+t*radius,top+d];
    }
  }

  // 玻璃灯芯挂在锻铁弯钩下面，灯罩下口、夹片和排烟孔都有着落。
  function lantern(k,x,y,z,r=.235){
    const {rod,lathe}=k;
    const h=K*r;
    lathe(x,y,z,[
      [-1.29*h,0,iron],[-1.147*h,.587*r,iron],[-1.103*h,.91*r,brass],[-.969*h,.84*r,light,M.glow],
      [.449*h,1.02*r,rim],[.526*h,1.133*r,iron],[.811*h,.507*r,tin],
      [.917*h,.318*r,brass],[1.114*h,.318*r,iron],[1.241*h,0]
    ],7);
    for(let j=0;j<7;j++){
      const u=cos(j*T/7)*r,v=sin(j*T/7)*r;
      rod([x+.86*u,y+.86*v,z-h],[x+1.043*u,y+1.043*v,z+.487*h],.014,iron,M.metal,4);
    }
  }
  // 候车廊移到一边。海在椅子前，薄顶落在座后两副悬臂上，另一头的甲板敞开。
  // u 沿线路，v 沿进深。材质、缝口和支架共用同一张曲面。
  function awning(id){
    const cloth=id==='beach',reed=id==='lake',shell=id==='sea',ironwork=id==='metro';
    const lo=cloth?-11.387:reed?-10.766:-11.123,hi=ironwork?-1.98:reed?-3.54:-2.373;
    const height=ironwork?15.32:reed?14.86:15.4;
    const lip=cloth?.061:ironwork?.142:reed?.369:shell?.087:.204;
    const shape=(u,v,dz=0)=>{
      let x=lo+(hi-lo)*u,y=5.763+v*4.137,z=height;
      const front=1-v,a=u*2-1;
      if(id==='home'){
        // 石板挑檐。一面朝海、一面朝岛，檐头随老梁略微回挑。
        z+=2.44*(1-abs(v-.61)*1.52)+.85*(u-.38)+1.23*a**4+.037*cos(u*T*3);
        y+=.14*a*a-.18+v*.04;
      }else if(id==='brook'){
        // 整面斜坡向水边排雨。迎风端压低，靠柳荫的一侧抬高。
        z+=2.61*v-1.19*a+.273*a*a+.31*sin(T*u+.713)*front;
        y+=.47*u-.11;x+=v*.374;
      }else if(ironwork){
        // 拱肋延伸过站台，沿路能看见远处的铸钟。
        const c=(v-.502)*1.911;
        z+=3.5*sqrt(max(0,1-c*c))+.28*a;
        y-=.739*front;
      }else if(cloth){
        // 张拉角和索腹间留出下垂的弧形，边绳也从同一条折线取点。
        const billow=sin(PI*u);
        x+=front*(.664-.38*a);
        y+=.76*billow*front-.73*u*front-.319*sin(PI*v)*a;
        z+=1.154+3.36*front*(1-u)+1.93*u*v-1.986*billow-.677*sin(v*PI);
      }else if(shell){
        // 贝翅从长脊生出。薄边半透明，错落的齿口投在两把坐垫上。
        const flute=.5-.5*cos(4*T*u),ray=sin(PI*u);
        x-=.385*front*a;
        y+=front*(.74-1.17*ray-.839*flute);
        z+=.451+2.176*sin(PI*(.1+.862*v))+.934*ray+.36*a+front*front*(1.43*flute-.991);
      }else{
        x+=.336*(v-.37);
        y+=.518*u+.16*a*a;
        z+=3.77*v+1.17*(1-u)+.28*(.5+.5*sin(3*T*u));
      }
      return [x,y,z+dz];
    };
    return {lo,hi,height,lip,shape};
  }
  function shade(k,low=false){
    const {s,rod,quad,box,tri,beam,id,cold}=k;
    const {shape,lip}=awning(id),port=id==='metro',reed=id==='lake',cloth=id==='beach',shell=id==='sea';
    const n=low?8:24,vn=low?4:10;
    const color=cold?'#d2dadd':s.roof,mat=cold?M.snow:cloth?M.cloth:port||shell?M.metal:reed?M.flat:M.tile;
    for(let i=0;i<n;i++){
      const a=i/n,b=(i+1)/n;
      for(let j=0;j<vn;j++){
        const v=j/vn,w=(j+1)/vn;
        const pane=!cold&&(port&&i%4!==0&&j>0&&j<vn-1||shell&&j>1&&j<vn-2&&i%6>0);
        const tone=hue(pane?port?'#a5c3be':'#b0c7cf':color,.947+.103*rnd(i+17,reed?0:j));
        quad(shape(a,v),shape(b,v),shape(b,w),shape(a,w),tone,pane?M.glass:mat);
        if(low)continue;
        if(!pane)quad(shape(a,w,-lip),shape(b,w,-lip),shape(b,v,-lip),shape(a,v,-lip),
          hue(cloth?s.skin:reed?'#ab9365':shell?'#92a5b4':port?s.paint:'#887461',.912+.104*rnd(i,j)),cloth?M.cloth:M.flat);
        if(j===0||j===vn-1){
          const t=j?1:0;
          quad(shape(a,t),shape(a,t,-lip),shape(b,t,-lip),shape(b,t),s.trim,cloth?M.cloth:M.metal);
          if(!j)rod(shape(a,t,-lip),shape(b,t,-lip),cloth?.029:reed?.058:.047,cloth?rope:s.tie,cloth?M.cloth:M.plank,5);
        }
        if(i===0||i===n-1){
          const t=i?1:0;
          quad(shape(t,v),shape(t,w),shape(t,w,-lip),shape(t,v,-lip),cloth?rope:s.trim,M.flat);
        }
        if(i%3===0||i===n-1){
          const t=i===n-1?1:a;
          rod(shape(t,v,-lip),shape(t,w,-lip),port?.051:cloth?.013:.043,
            cloth?rope:shell?s.skin:s.tie,cloth?M.cloth:port||shell?M.metal:M.plank,5);
        }
      }
      if(!low){
        for(const v of [.2,.9])beam(shape(a,v,-lip-.067),shape(b,v,-lip-.067),cloth?.036:.062,s.paint,port?M.metal:M.plank);
        if(!cloth&&!shell&&!port){
          // 向海一侧换过几根椽条，露头各错半寸。草束不切成齐平的一排。
          const A=shape(a,.11,-lip*.52),B=shape(a,0,-lip*.52),l=rnd(7,i);
          beam(A,[B[0]-.016*l,B[1]-.151-.152*l,B[2]-.06-.085*l],.038,reed?grain:s.tie);
          if(reed)for(let j=0;j<6;j++){
            const t=a+(b-a)*(j+.1)/6,r=rnd(j+1,i+132),p=shape(t,0,-r*.19);
            tri(p,shape(t+.006,0,-.2),[p[0]-.06+r*.207,p[1]-.21-r*.369,p[2]-.21-r*.67],hue('#c1aa6f',.79+.26*r),M.flat);
          }
        }
      }
    }
    // 柱后置，视野内仅留下两道折弯的弓形撑。晾棚和铁棚虽然尺度不同，连接点都实接檐底。
    for(const u of [.125,.875]){
      const p=shape(u,.9),x=p[0],y=p[1],z=p[2]-max(port?.335:.23,lip+.07);
      const steel=shell||port,skin=steel?M.metal:M.plank;
      if(low){
        // 远处的斜檐用 4 行，支柱顶四角同样从这些三角形取点，不能按曲面公式穿过折线。
        const rise=interp(shape(u,.75),shape(u,1),.598);
        const cap=(a,b)=>{
          const j=a===1?.101:0,h=b===1?.682:.514;
          const A=shape(u,.75),B=shape(u+.125*a,.75),C=shape(u+.125*a,1),F=shape(u,1);
          const g=interp(A,B,.101/(1-h));
          return a===1?interp(A,interp(F,C,j/h),h):interp(g,F,h);
        };
        const center=t=>interp(shape(u,.75),shape(u,1),t);
        const top=[cap(-1,-1),center(.514),cap(1,-1),cap(1,1),center(.682),cap(-1,1)];
        const foot=top.map(a=>[a[0],a[1],D]);
        for(let j=0;j<6;j++)quad(foot[j],foot[(j+1)%6],top[(j+1)%6],top[j],s.paint,skin);
        const q=shape(u,.25),A=raised(rise,10.81-rise[2]),B=raised(A,.48),E=raised(q,-.293);
        for(const i of edges){
          const shift=p=>[p[0]+.059*i,p[1],p[2]];
          quad(shift(A),shift(B),q,shift(E),s.tie,skin);
        }
        continue;
      }
      const thick=port?.119:cloth?.078:.094;
      box(x-.161,y-.149,D,x+.161,y+.149,D+.55,stone,M.stone,salt);
      rod([x,y,D+.499],[x,y,z+.006],thick*1.19,s.paint,skin,8,thick*.93);
      for(const t of [D+.54,D+.787,10.032,z-.611,z-.307]){
        rod([x,y,t],[x,y,t+.122],thick*1.41,t>D+1?s.trim:iron,M.metal,8,thick*1.43,true);
      }
      const under=cloth?.384:shell?.282:.196;
      for(let j=0;j<9;j++)beam(shape(u,j/10,-under-lip),shape(u,(j+1)/10,-under-lip),.063,s.tie,skin);
      for(const a of edges){
        const v=u+a*.125;
        rod([x,y,11.27],shape(v,.9,-lip-.173),.054,s.paint,skin,6,.046,true);
      }
      const begin=[x,y,9.747],end=shape(u,.2,-lip-under);
      const crv=t=>[x+(end[0]-x)*t,y+(end[1]-y)*(.07*t+.93*t*t),begin[2]+(end[2]-begin[2])*(1-(1-t)**1.55)];
      for(let j=0;j<9;j++)rod(crv(j/9),crv((j+1)/9),.087-.037*j/9,s.paint,skin,7,.087-.037*(j+1)/9);
      if(!cloth){
        const p=shape(u,.5,-lip-under);
        rod(crv(.6),p,.037,s.trim,M.metal,6);
      }
    }
    return shape;
  }

  // 站台坐席和经过的车窗在同一高度。外侧位置朝车头以外的水面，
  // 内侧位置正对列车。乘客先走到两柱之间，再后退一步落座。
  const benches=Object.freeze([1,-1].map(side=>Object.freeze([-7.61,-5.59].map((x,id)=>{
    const yaw=side*(-PI*.5-(id===0?.612:0));
    const approach=Object.freeze({x,y:6.73*side,z:D,yaw});
    return Object.freeze({id,x,y:8.068*side,z:D+1.13,yaw,approach,side});
  }))));
  const seatList=(id,side=1)=>benches[side<0?1:0];
  const benchColor=id=>({home:'#80705a',brook:'#688783',metro:'#476e7c',beach:'#b37251',sea:'#658694',lake:'#79805d'})[id]||nut;
  function padRim(seat,a,h,r){
    const c=cos(seat.yaw),v=sin(seat.yaw);
    const power=x=>Math.sign(x)*abs(x)**.628;
    const u=-.142+power(cos(a))*r*(cos(a)>0?.306:.416),w=power(sin(a))*r*.671;
    return [seat.x+u*c-w*v,seat.y+u*v+w*c,seat.z+h];
  }
  function bench(k){
    const {s,id,box,beam,dot,quad,rod,tri}=k;
    const cloth=benchColor(id);
    // 双人长椅。两块独立的软面沿各自视线平转，板脚和坐面按同一条曲线收窄，
    // 外侧让出斜坐时的小腿和尾巴，乘客不必跨过扶手。
    for(const seat of seatList(id)){
      const c=cos(seat.yaw),v=sin(seat.yaw);
      const at=(u,w,h)=>[seat.x+u*c-w*v,seat.y+u*v+w*c,seat.z+h];
      const shape=[
        [-.528,.813,nut],[-.402,.987,grain],[-.326,.996,s.tie],[-.309,.928,hue(cloth,.819)],
        [-.116,1,hue(cloth,1.096)],[-.058,.978,hue(cloth,1.167)],[.009,.823,cloth],[.017,.532,cloth]
      ];
      const N=22;
      const edge=(i,j)=>{
        const [h,r]=shape[j];
        return padRim(seat,i*T/N,h,r);
      };
      for(let i=0;i<N;i++){
        for(let j=0;j<shape.length-1;j++){
          quad(edge(i,j),edge(i+1,j),edge(i+1,j+1),edge(i,j+1),shape[j][2],j<3?M.plank:M.cloth);
        }
        // 软纱收边只占侧圈的一线。落座在原来的托面，补线不垫高臀部。
        const seam=(j,h)=>padRim(seat,T*j/N,h,1.004);
        quad(seam(i,-.129),seam(i+1,-.129),seam(i+1,-.101),seam(i,-.101),i%7===0?s.tie:s.skin,M.cloth);
        const tint=1+.086*(1+sin((i+seat.x*.87)*T/N))*.46;
        tri(edge(i,7),edge(i+1,7),at(-.132,0,0),hue(cloth,tint),M.cloth);
        tri(edge(i+1,0),edge(i,0),at(-.159,0,-.528),s.tie,M.plank);
      }
      for(const d of edges){
        const a=at(-.39,d*.401,-.469),b=at(.016,d*.401,-.469);
        beam(a,b,.073,s.tie);
        for(const u of [-.377,.009]){
          const toe=at(u,d*.418,-1.13);
          beam(toe,at(u,d*.411,-.459),.068,s.paint);
          rod(toe,at(u,d*.418,-.945),.094,iron,M.metal,6,.094,true);
          // 斜坐的椅架与背条共用后部的横榫。横榫低于座面，为尾羽留下缝隙。
          if(u<0){
            const p=at(u,d*.411,-.579);
            beam(p,[p[0],8.653,3.414],.052,s.tie);
          }
        }
      }
    }
    box(-8.668,8.373,3.331,-4.528,8.763,3.492,s.tie);
    for(const x of [-8.578,-6.581,-4.643]){
      beam([x,8.672,D],[x,8.671,3.514],.076,s.tie);
      box(x-.109,8.552,D,x+.109,8.778,D+.154,iron,M.metal);
      // 最低的背条向外弯一指，左右两种朝向都给长尾羽留出下垂空间。
      beam([x,8.676,3.419],[x,8.993,4.526],.077,s.tie);
      beam([x,8.993,4.526],[x,9.168,6.737],.077,s.tie);
    }
    for(let i=0;i<4;i++){
      const y=8.997+.041*i,h=4.527+.523*i;
      box(-8.742,y-.029,h,-4.489,y+.063,h+.443,i===3?s.paint:nut,M.plank,grain);
      for(const x of [-8.578,-6.581,-4.643]){
        // 螺钉在竖背条前表面露头，镀层只余小半圈。
        const t=(h+.212-4.526)/2.211,r=8.993+.175*t-.077;
        dot(x,r,h+.212,.031,tin);
      }
      // 反复倚靠留下的浅磨边，连续但不等长，沿板条贴附而不另悬一层亮板。
      for(let j=0;j<5;j++){
        const p=-8.459+.714*j+.207*rnd(i,j+36),g=p+.238+.341*rnd(j,i+93),z=h+.406;
        quad([p,y-.033,z],[g,y-.033,z+.021],[g+.123,y-.033,z+.036],[p+.091,y-.033,z+.026],
          i===3?hue(s.paint,1.19):'#996d4e',M.plank);
      }
    }
  }
  function emblem(k,x,y,z,flat=false){
    const {id,s,tri,rod,quad,beam}=k;
    // 高模为浮雕。远看或等候后台交付时，同一幅图案贴近木牌，铜条用窄面取代圆截面。
    const p=(u,v,w=0)=>[x+u,y-(flat?.003+.041*(w-.18):w),z+K*v],wood=s.skin;
    const ring=(r,t,h)=>p(r*cos(t),r*sin(t),h);
    let stroke=0;
    const line=(a,b,r=.052,c=s.tie,h=.194)=>{
      if(!flat)return rod(p(...a,h),p(...b,h),r,c,M.flat,5,r,true);
      // 平牌也逐层嵌线。交接处的笔画若完全共面，换角度会在两种釉色间跳动。
      h+=.008*stroke++;
      const dx=b[0]-a[0],dy=b[1]-a[1],sz=hypot(dx,dy);
      const point=(v,u)=>p(v[0]+r*(dx*u.x-dy*u.y)/sz,v[1]+r*(dy*u.x+dx*u.y)/sz,h);
      quad(point(a,{x:-.41,y:-1}),point(b,{x:.41,y:-1}),point(b,{x:.41,y:1}),point(a,{x:-.41,y:1}),c,M.flat);
    };
    const leaf=(u,v,a,r,t,c)=>{
      const q=(d,w)=>p(u+r*d*cos(a)-w*sin(a),v+r*d*sin(a)+w*cos(a),.186+.027*sin(PI*d));
      tri(q(0,0),q(.468,-t),q(1,0),c,M.flat);
      tri(q(0,0),q(1,0),q(.61,t),hue(c,.853),M.flat);
    };
    if(!flat)for(let j=0;j<22;j++){
      const a=T*j/22,b=T*(j+1)/22;
      tri(p(0,0,.183),ring(1.098,a,.179),ring(1.098,b,.179),wood,M.plank);
      tri(p(0,0),ring(1.098,b,0),ring(1.098,a,0),s.tie,M.plank);
      quad(ring(1.098,a,0),ring(1.098,b,0),ring(1.098,b,.179),ring(1.098,a,.179),s.paint,M.plank);
      quad(ring(.954,a,.189),ring(1.133,a,.221),ring(1.133,b,.221),ring(.954,b,.189),j%3?brass:rim,M.metal);
      quad(ring(1.133,a,.221),ring(1.098,a,.143),ring(1.098,b,.143),ring(1.133,b,.221),s.trim,M.metal);
      if(j%3===1)rod(ring(1.049,a,.135),ring(1.049,a,.233),.043,rim,M.metal,6,.035,true);
    }
    if(!flat)for(const u of edges){
      rod(p(.751*u,.695,.038),p(1.392*u,1.297,-.211),.049,iron,M.metal,6);
      for(let j=0;j<5;j++){
        const wave=t=>[u*(.129+.417*t),-.715+.057*sin(PI*t*1.417)];
        line(wave(j/5),wave((j+1)/5),.019,brass,.188);
      }
    }
    if(id==='beach'){
      line([-.037,-.321],[-.037,.717],.031);
      tri(p(-.111,.547,.187),p(-.696,-.188,.189),p(-.111,-.188,.186),s.paint,M.cloth);
      quad(p(.048,.675,.186),p(.419,.363,.188),p(.642,-.117,.188),p(.047,-.206,.189),iron,M.cloth);
      quad(p(-.747,-.281,.192),p(.649,-.281,.192),p(.325,-.502,.192),p(-.441,-.502,.192),s.tie,M.flat);
      line([-.527,-.337],[.457,-.337],.026,rim,.202);
    }else if(id==='brook'){
      const flank=(t,d)=>p(-.746+1.184*t,.043+.081*t+d*(.064+.206*sin(t*PI)**1.371),.191+.004*d);
      const segments=flat?6:11;
      for(let j=0;j<segments;j++)for(const d of edges){
        const a=j/segments,b=(j+1)/segments;
        quad(flank(a,0),flank(b,0),flank(b,d),flank(a,d),d>0?s.paint:s.trim,M.flat);
      }
      for(const u of edges)tri(p(.263,.111,.192),p(.658,.129+.364*u,.193),p(.581,.121,.196),s.paint,M.flat);
      tri(p(-.294,.298,.193),p(-.019,.511,.192),p(.076,.284,.191),iron,M.flat);
      tri(p(-.242,.049,.207),p(-.171,-.264,.193),p(.014,-.043,.192),iron,M.flat);
      line([-.489,.116],[-.471,.125],.063,linen,.205);
      line([-.495,.118],[-.481,.126],.041,shadow,.243);
      for(let j=0;j<2;j++)line([-.357+j*.242,-.421],[-.128+j*.242,-.361],.021,iron,.189);
    }else if(id==='metro'){
      for(let i=0;i<8;i++){
        const a=i*PI/8,b=(i+1)*PI/8;
        line([.563*cos(a),-.413+.596*sin(a)],[.563*cos(b),-.413+.596*sin(b)],.099);
      }
      line([-.662,.25],[.662,.25],.075);
      for(const v of edges)line([.55*v,-.477],[.55*v,.53],.067,s.paint);
    }else if(id==='sea'){
      line([-.109,-.572],[.06,.168],.093,s.paint);
      for(const q of [[-.013,-.18,-.489,.027],[-.489,.027,-.626,.351],[-.341,-.046,-.335,.291],
        [.012,.127,-.153,.513],[-.153,.513,-.035,.679],[.026,-.035,.425,.217],[.425,.217,.489,.521],[.456,.252,.654,.183]])
        line(q.slice(0,2),q.slice(2),.057,'#b45642');
    }else if(id==='lake'){
      for(const u of [-.299,.037,.289]){
        line([u*.247,-.61],[u,.411],.024);
        leaf(u,.206,PI/2-u,.442,.092,brass);
        leaf(u*.3,-.243,u<0?2.473:.616,.651,.113,s.paint);
      }
    }else{
      line([-.042,-.518],[.023,.009],.103);
      for(let i=0;i<7;i++){
        const a=PI*i/6;
        leaf(.017,-.026,a,.718+.047*cos(3*a),.157,i%2?'#5d7654':'#72854e');
      }
      for(const u of edges)line([-.042,-.457],[u*.303,-.59],.043);
    }
  }

  // 茶色旧瓷嵌在木柱上，低于视线。全名只出现在读车票、报站和看地图时。
  function seal(k,x,y,z){
    const {s,quad,tri,rod}=k,r=.274;
    rod([x,y+.031,z],[x,y-.057,z],r,iron,M.metal,14,r,true);
    rod([x,y-.052,z],[x,y-.071,z],r*.94,rim,M.metal,14,r*.87,'tip');
    rod([x,y-.069,z],[x,y-.077,z],r*.83,s.skin,M.flat,14,r*.804,'tip');
    const f=([u,v,w])=>[x+.224*u,y-.079+v,z+.224*w];
    emblem({id:k.id,s,tri:(a,b,c,t,m)=>tri(f(a),f(b),f(c),t,m),
      quad:(a,b,c,d,t,m)=>quad(f(a),f(b),f(c),f(d),t,m)},0,0,0,true);
  }
  // 长椅头尾挂两盏小灯。格架靠柱，玻璃的暖边和照到衣摆上的灯光取自同一处。
  function lightPoints(id){
    const {shape,lip}=awning(id),out=[];
    for(const u of [.125,.875]){
      const p=shape(u,.2,-lip);
      out.push(p[0],p[1],min(13.89,p[2]-1.254),u<.5?1.13:1.34);
    }
    return out;
  }
  function shades(k,shape,low){
    const {s,rod,box}=k,points=lightPoints(k.id);
    for(const i of [0,4]){
      const u=i?.875:.125,[x,y,z]=points.slice(i,i+3);
      rod(shape(u,.2,low?.051:-.114),[x,y,z+.37],low?.034:.023,iron,M.metal,5,.023,true);
      if(low)box(x-.148,y-.163,z-.431,x+.148,y+.163,z+.431,light,M.glow);
      else{
        lantern(k,x,y,z+K*.208*.26,.208);
        rod([x,y,z+.45],[x,y,z+.79],.043,s.trim,M.metal,6,.046,true);
      }
    }
    if(!low){
      const [x,y]=shape(.875,.9);
      seal(k,x,y-.101,6.273);
    }
  }
  const raised=(p,h)=>[p[0],p[1],p[2]+h];
  // 旧码头嵌在护栏里的种植槽。石板、盐渍和花草合成一条低剪影，长度服从留下的物件。
  function border(k,low,span=1){
    const {id,s,box,rod,quad,tri,cold,fall}=k;
    const [a,b]=bays[id],left=a+.56,right=b-.56,y=8.642,L=right-left,z=D+.68*span;
    const m=(left+right)*.5,depth=.714;
    const rock=id==='home'||id==='brook',wall=rock?'#858072':'#756454';
    if(low){
      box(left,y-depth,D,right,y+depth,z,s.tie);
      return {m,L,y,z};
    }
    box(left,y-depth,D,right,y+depth,z-.142,'#655948',rock?M.stone:M.plank,'#55573b',M.soil);
    const n=Math.ceil(L/.698);
    for(let i=0;i<n;i++){
      const x=left+L*i/n,X=x+L/n,h=z+.018+.122*rnd(i,47);
      box(x+.005,y-depth-.059,D,X-.005,y-depth+.091,h,hue(wall,.87+.27*rnd(i+17)),
        rock?M.stone:M.plank,cold?'#e0e4d9':rock?'#aaa690':s.trim,cold?M.snow:M.flat);
      // 盐雾由拼缝和板端向下渗，长短错开。干燥板面不整排挂同样的青苔。
      for(let j=0;j<3;j++){
        const c=rnd(i+3,j+81);
        if(c<.273)continue;
        const near=(i+j)%3,spot=near===0?.076:near===1?.893:.373;
        const x0=x+(X-x)*(spot+.089*rnd(i+46,j+117)),y0=y-depth-.062;
        const top=h-.025,w=.016+.052*rnd(j,i+55),len=.032+.189*c*c;
        const tone=hue(wall,.817+.151*rnd(i,j+41));
        const A=[x0-w,y0,top-.017],B=[x0+w*.719,y0,top],C=[x0+w*.524,y0,top-len*.56];
        const E=[x0-.83*w,y0,top-len*.584],F=[x0-.427*w,y0,top-len];
        quad(A,B,C,E,tone,M.flat);tri(E,C,F,hue(tone,1.068),M.flat);
        if(j===0&&c>.54)tri(A,[x0,y0,top-.026],E,algae,M.flat);
      }
    }
    for(const x of [left,right])box(x-.085,y-depth-.08,D,x+.092,y+depth+.018,z+.051,s.tie);
    const tufts=Math.ceil(L*(id==='brook'?6.29:7.63));
    for(let j=0;j<tufts;j++){
      // 承重块以下不长草。开花株多朝外散开，给树根、钟座、石拱和木雕留出间距。
      const bloom=j%4===1,slot=floor(j/4),count=Math.ceil((tufts-1)/4);
      let p;
      for(let trial=0;trial<13;trial++){
        const seed=rnd(j+trial,31),u=bloom&&!trial?(slot+.226+.548*seed)/count:seed;
        const dx=(L-.382)*(u-.5),dy=(bloom?-.426:-.409)+(bloom?.657:.821)*rnd(j+3*trial,18);
        if(id==='home'&&abs(dx)>.846||id==='metro'&&Math.hypot(dx,dy)<.648||
          id==='sea'&&Math.hypot(dx-1.55,dy)<.421||id==='lake'&&Math.hypot(dx+.197,dy+.249)<.563||
          id==='brook'&&Math.hypot(dx+.649,dy-.084)<.634)continue;
        p=[m+dx,y+dy,z-.171];break;
      }
      if(!p)continue;
      const r=(.59+.69*rnd(j,132))*(cold?.78:1);
      const lit=cold?'#85836c':fall?'#ad8b4e':id==='beach'?'#969763':id==='sea'?'#779789':j%2?'#80935b':'#5b7a50';
      // 海风吹弯的是叶尖，叶根沿花槽有高低。尽头不再一排等大的三角片。
      for(let i=0;i<4;i++){
        const t=(i+j*13)*2.39,w=.052+.041*rnd(i,j),d=.245+.155*rnd(j,i+42);
        const leaf=(a,b)=>[p[0]+a*d*cos(t)-w*b*sin(t),p[1]+a*d*.858*sin(t)+w*b*cos(t),
          p[2]+r*((1.039+.148*sin(i+j))*a-.533*a*a)+.094*abs(b)];
        const A=leaf(.37,-.767),B=leaf(.47,.829),F=leaf(1.084,0),V=leaf(.693,0);
        const C=leaf(.761,-.716),E=leaf(.781,.553);
        tri(p,A,V,hue(lit,.654),M.leaf);tri(p,V,B,hue(lit,.827),M.leaf);
        tri(V,A,C,hue(lit,.839),M.leaf);tri(V,E,B,hue(lit,1.041),M.leaf);
        tri(V,C,F,hue(lit,.951),M.leaf);tri(V,F,E,hue(lit,1.114),M.leaf);
      }
      if(!cold&&bloom){
        const h=raised(p,r+.213);
        h[0]+=.163*(rnd(j,18)-.5);h[1]-=.061+.027*sin(j);
        rod(p,h,.012,'#7c804f',M.leaf,4,.006);
        const f=(a,d,l)=>[h[0]+d*cos(a),h[1]+d*sin(a),h[2]+l+d*(.842*sin(a)+.316)];
        for(let i=0;i<5;i++){
          const t=T*i/5+j*.867,L=i%3?s.bloom:'#eee7cf',d=.129+.039*rnd(j,i+144);
          const A=f(t-.457,d*.764,.058),B=f(t,d,.076),C=f(t+.401,d*.803,.064);
          const V=f(t,d*.682,.043);
          tri(h,A,V,hue(L,.839),M.flat);tri(h,V,C,hue(L,.886),M.flat);
          tri(A,B,V,L,M.flat);tri(V,B,C,hue(L,1.093),M.flat);
        }
        const core=f(0,0,.044);
        for(let i=0;i<5;i++){
          const A=f(T*i/5,.036,.014),B=f(T*(i+1)/5,.036,.014);
          tri(core,A,B,'#c0975e',M.flat);tri(h,B,A,'#9c7343',M.flat);
        }
      }
    }
    return {m,L,y,z};
  }
  function strand(k,A,B,size,color,steps,sag,sway=0){
    const point=t=>{
      const p=interp(A,B,t),l=4*t*(1-t);
      p[2]-=l*sag;p[1]-=l*sway;return p;
    };
    const at=t=>interp(point(floor(t*steps)/steps),point((floor(t*steps)+1)/steps),t*steps%1);
    for(let i=0;i<steps;i++)k.rod(point(i/steps),point((i+1)/steps),size,color,M.cloth,5);
    return at;
  }
  // 短枝有硬的主脉，叶尖朝光。根点取自同一节枝条或砌体的可见侧面。
  function leaf(k,p,t,l,h,w,col,mat=M.leaf){
    const {tri}=k,a=cos(t),b=sin(t),q=[p[0]+l*a,p[1]+l*b,p[2]+h];
    const point=d=>[p[0]+l*.43*a-d*b*w,p[1]+l*.43*b+d*a*w,p[2]+.41*h+w*1.17];
    tri(p,point(-1),q,col,mat);
    tri(p,q,point(1),hue(col,.792),mat);
  }
  function garland(k,p,j,len,col){
    let a=p;
    for(let i=0;i<len;i++){
      const c=rnd(i+18,j);
      const b=[a[0]+.075*cos(i*.95+j)+.018,a[1]+.067*sin(j*.81+i*.9),a[2]-.297-.173*c];
      k.rod(a,b,.014,'#54583b',M.bark,4,.013);
      for(const side of edges)leaf(k,b,side*1.34+j*.281+i*.571,.127+.114*c,-.23-.244*c,.057+.05*c,hue(col,.91+.16*c));
      a=b;
    }
  }

  // 布和叶片按各顶点离固定边的距离吃风。共边一定取同一风量，固定边不脱杆。
  function veil(k,a,b,c,d,col,wind,mat=M.cloth){
    const w=k.m.w;
    k.quad(a,b,c,d,col,mat);
    const [A,B,C,F]=wind;
    w.splice(w.length-6,6,A,B,C,A,C,F);
  }
  function streamer(k,a,size,drop,color,light,sg=1){
    const point=(t,v)=>[a[0]+size*sg*t,a[1]+.157*sin(t*7.018)*t+.049*t*t,
      a[2]-.4*t*t-.297*sin(t*4.126)-drop*(1-.27*t)*v];
    for(let j=0;j<12;j++){
      const u=j/12,t=(j+1)/12;
      for(const side of [0,1]){
        const v=side*.5,F=v+.5,p=point(t,v),q=point(t,F);
        if(j===11){if(side)p[0]-=.363*sg;else q[0]-=.363*sg;}
        veil(k,point(u,v),p,q,point(u,F),j===10?light:color,[u,t,t,u]);
      }
    }
  }
  // 海边还留下钟楼的一跨。砌块逐块收分，券顶斜楔压住吊钟的橡梁。
  function belfry(k,low){
    const {m:cx,y,z}=border(k,low,1.18);
    const {s,box,rod,lathe,quad,tri,cold,fall,beam}=k;
    const spring=z+5.686,R=1.397,d=.479,h=.374;
    if(low){
      for(const i of edges)box(cx+i*R-.203,y-.224,z-.058,cx+i*R+.203,y+.224,spring+.218,'#a69e8a',M.stone);
    }else{
      for(const i of edges){
        const x=cx+R*i;
        box(x-.321,y-.334,z-.222,x+.321,y+.334,z+.411,stone,M.stone);
        for(let j=0;j<7;j++){
          const W=.307-.013*j+.017*rnd(41+i,j),a=z+.36+(5.324/7)*j;
          const color=hue(i===-1?'#b7a689':'#b2ac93',.868+.168*rnd(j,55+i));
          // 七重石材各有错位的磨角。避开材质的通用墙砖缝，由实际石块围出灰浆缝。
          const old=k.m.sway;k.m.sway=-64;
          const base=z-.17+(j?j*5.31/7+.514:.515);
          const shape=[[-1,-.778],[-.822,-1],[.777,-1],[1,-.848],[1,.803],[.811,1],[-.852,1],[-1,.783]];
          const pt=(n,t)=>{
            const b=n%8,q=shape[b],r=rnd(j*7+i*34,b),w=W-(t===0||t===3?.016+r*.015:.004*r);
            return [x+w*q[0],y+w*q[1],t===0?base:t===1?base+.026+.069*r:t===2?a+.69+.041*r:a+.77];
          };
          for(let q=0;q<8;q++){
            for(let t=0;t<3;t++)quad(pt(q,t),pt(q+1,t),pt(q+1,t+1),pt(q,t+1),
              hue(color,(t===0?.771:t===2?1.064:1)*(.949+.068*rnd(q,j))),M.stone);
            tri([x,y,a+.77],pt(q,3),pt(q+1,3),hue(color,.951),M.stone);
            tri([x,y,base],pt(q+1,0),pt(q,0),hue(color,.739),M.stone);
          }
          if(j!==6)box(x-W+.036,y-W+.032,a+.742,x+W-.036,y+W-.032,a+.796,'#827964',M.stone);
          k.m.sway=old;
        }
        box(x-.345,y-.376,spring-.471,x+.345,y+.376,spring-.199,'#796753',M.stone);
        box(x-.318,y-.331,spring-.219,x+.318,y+.331,spring+.026,'#998975',M.stone);
      }
    }
    const p=(a,t,q=0)=>[cx+cos(a)*t,y+q,spring+K*t*sin(a)];
    const n=low?8:19;
    for(let i=0;i<n;i++){
      const t=PI*i/n,v=PI*(i+1)/n,cap=i===9?R+.37:R+.211+.068*rnd(i,414);
      const a=R-d*.5,coldTop=cold&&i>=3&&i<=16;
      const color=hue('#bfb49c',.86+.17*rnd(34,i));
      quad(p(t,a,-h),p(t,cap,-h),p(v,cap,-h),p(v,a,-h),color,M.stone);
      quad(p(t,cap,-h),p(t,cap,h),p(v,cap,h),p(v,cap,-h),coldTop?'#e1e5dc':'#85846a',coldTop?M.snow:M.stone);
      quad(p(t,a,h),p(v,a,h),p(v,cap,h),p(t,cap,h),color,M.stone);
      quad(p(t,a,h),p(t,a,-h),p(v,a,-h),p(v,a,h),'#887961',M.stone);
      if(low){
        if(i===0||i===n-1){
          const u=i===0?t:v;
          quad(p(u,a,-h),p(u,a,h),p(u,cap,h),p(u,cap,-h),shadow,M.stone);
        }
        continue;
      }
      quad(p(t,a,-h),p(t,a,h),p(t,cap,h),p(t,cap,-h),shadow,M.stone);
      quad(p(v,a,-h),p(v,cap,-h),p(v,cap,h),p(v,a,h),shadow,M.stone);
      const x=p((t+v)*.5,cap-.072,-h-.011);
      if(i===4||i===11||i===16){
        garland(k,p(t,cap,-h),i,3+i%5,fall?'#a57047':'#5b7351');
      }
      const r=(u,g)=>p(t+(v-t)*u,g,-h-.007);
      tri(p(t,cap,-h),r(.973,cap-.043),r(.304,cap-.179),i%4>0?algae:'#847960',M.moss);
      if((i<7||i>9)&&!cold)for(let j=0;j<3;j++)leaf(k,p(t,cap,-h*.78),i+2.2*j,.107+.073*j,.229+.207*rnd(i,j),.062,i%2?'#738252':'#94a769');
    }
    const mount=spring+2.175,B=mount-2.55;
    box(cx-1.03,y-.138,mount-.284,cx+1.03,y+.138,mount+.218,s.tie);
    if(low){
      rod([cx,y,B],[cx,y,mount],.554,'#827551',M.metal,7,.167,true);
      return;
    }
    for(const i of edges){
      const x=cx+i*.614;
      box(x-.061,y-.165,mount-.317,x+.061,y+.161,mount+.259,iron,M.metal);
      rod([x,y-.183,mount],[x,y-.126,mount],.046,rim,M.metal,6,.046,true);
    }
    const bronze='#846742',patina='#657966';
    lathe(cx,y,B,[[-.524,0,shadow],[-.359,.12,brass],[-.05,.124,shadow],[.104,.084,ink],
      [.683,.059,ink],[.212,.529,bronze],[0,.573,rim],[.071,.594,brass],[.17,.583,bronze],[.237,.494,patina],
      [.393,.455,bronze],[.461,.449,brass],[.51,.446,patina],[1.293,.364,bronze],[1.633,.354,brass],
      [1.711,.361,patina],[1.9,.311,bronze],[2.014,.165,brass],[2.061,0]],24);
    for(const i of edges)rod([cx+i*.095,y,B+1.949],[cx+i*.119,y,mount-.231],.052,brass,M.metal,7);
    for(let j=0;j<13;j++){
      const t=T*j/13,v=.42;
      rod([cx+v*cos(t),y+v*sin(t),B+.787],[cx+(v+.006)*cos(t),y+(v+.006)*sin(t),B+.948],.031,rim,M.metal,5,.026,true);
    }
    const a=[cx,y,B-.417],end=[cx+.145,y-.061,z+1.47];
    strand(k,a,end,.026,rope,12,.036,.113);
    for(const i of edges)rod(end,[end[0]+.037*i,end[1],end[2]-.339],.064,'#a05944',M.cloth,5,.019,true);
    for(const i of [1,6,12,22,23])garland(k,[...awning('home').shape(i/24,0,-.179)],i,3+i%5,fall?'#c07e49':'#789450');
  }

  // 随河水带来的一棵柳。树冠让出升降门，长枝顺着海风越过栏杆，细条有各自的弧度和落差。
  function willow(k,low){
    const {m:x,y,z}=border(k,low,1.31);
    const {m,rod,tri,quad,cold,fall}=k;
    const base='#645943',lighter='#85795a',dark='#514b3d';
    const fresh=cold?'#b0b3a9':fall?'#c4a04f':'#95ac6e',old=cold?'#767868':fall?'#91703b':'#526d57';
    const root=[x-.689,y+.097,z-.237],points=[root,[x-.478,y+.018,z+2.36],
      [x-.349,y-.107,z+3.713],[x-.621,y+.047,z+5.318],[x-.362,y+.117,z+7.144],[x+.491,y+.019,z+9.081]];
    const thick=[.396,.27,.217,.191,.134,.052];
    for(let j=0;j+1<points.length;j++){
      const a=points[j],b=points[j+1];
      rod(a,b,thick[j],base,M.bark,low?4:9,thick[j+1]);
      if(low)continue;
      for(let i=0;i<7;i++){
        const t=i*T/7+j*.116,start=interp(a,b,.032),end=interp(a,b,.91);
        for(const [p,r] of [[start,thick[j]*1.22],[end,thick[j+1]*.723]]){
          p[0]+=cos(t)*r*.92;p[1]+=sin(t)*r*.92;
        }
        rod(start,end,thick[j]*.09,i%2?lighter:dark,M.bark,4,.008,true);
      }
    }
    if(!low)for(let i=0;i<9;i++){
      const a=T*i/9,t=points[1],p=[root[0]+.54*cos(a),y+.305*sin(a),z+.177];
      rod(interp(root,t,.52),p,.147,base,M.bark,7,.098);
      rod(p,[p[0]+.443*cos(a),p[1]+.128*sin(a),z-.181],.101,dark,M.bark,6,.047);
    }
    const weep=(p,key,length)=>{
      const falls=4+key%3,phase=key*1.781;
      const tip=t=>[p[0]+(.473+.132*sin(phase))*t+.138*sin(3.83*t)*sin(phase),
        p[1]+(.06+.126*cos(phase))*t,p[2]-length*t];
      for(let j=0;j<falls;j++){
        const a=tip(j/falls),b=tip((j+1)/falls),r=rnd(key,j);
        rod(a,b,.012,old,M.bark,3,.008);
        if(cold&&r>.162)continue;
        const col=hue(r>.53?fresh:old,.93+.16*r);
        for(const i of edges){
          const d=i*.923+phase+.318*j;
          m.sway=.024;
          leaf(k,b,d,.114+.192*r,-.578-.426*r,.07+.025*r,col);
          m.sway=0;
        }
      }
    };
    // 枝梢不是球形体块。出枝先向上，随后向下分成疏密不齐的叶流。
    const tips=[[-2.094,-.426,7.818,2],[-1.267,.845,9.35,3],[.493,-.72,8.777,3],
      [2.49,-.083,8.647,5],[1.392,.883,9.733,4],[-.744,-.644,10.323,4],[1.116,.173,11.404,5]];
    for(let j=0;j<tips.length;j++){
      const [x0,y0,h,b]=tips[j],src=points[b],end=[x+x0,y+.44+y0,z+h];
      const mid=raised(interp(src,end,.512),1.481+.64*rnd(j));
      rod(src,mid,b>3?.109:.121,base,M.bark,low?4:7,low?.058:.062,true);
      rod(mid,end,.072,lighter,M.bark,low?4:6,.027,true);
      if(low){
        for(let i=0;i<4;i++){
          const t=T*(i+j*.173)/4,p=[end[0]+.85*cos(t),end[1]+.532*sin(t),end[2]-.914];
          tri(mid,end,p,cold?lighter:i%3?old:fresh,M.leaf);
          tri(end,p,[p[0]+.341,p[1],p[2]-(cold?.59:2.955)],i%2?old:fresh,M.leaf);
        }
        continue;
      }
      for(let i=0;i<8;i++){
        const key=j*8+i,g=rnd(i,j),t=key*2.39996,r=.239+.486*g;
        const a=i%2?end:interp(mid,end,.101+.8*rnd(i+17,j));
        const p=[a[0]+r*cos(t)+.131,a[1]+.366*sin(t),a[2]+1.111*g-.232];
        rod(a,p,.038,dark,M.bark,5,.013,true);
        const sy=.952+sin(1.3*i)*.111;
        for(let n=0;n<8&&!cold;n++){
          const c=interp(a,p,n/8),d=n*2.318+key;
          const col=hue(j===3||j===5?fresh:old,.838+.425*rnd(key,n));
          leaf(k,c,d,(.252+.275*g)*sy,.177+.456*sin(d),.142,col);
          leaf(k,c,d+PI,.403*sy,-.55-.158*g,.104,fresh);
        }
        weep(p,key,1.806+4.513*rnd(i+9,j));
      }
    }
  }

  // 海港旧天文台卸下的钟。表盘用瓷釉和压花铜，海上只先看见一枚淡圆。
  const clock={x:7.73,y:8.629,z:11.241};
  function observatory(k,low){
    const {y,z}=border(k,low,1.28),{x,z:H}=clock;
    const {s,rod,box,lathe,beam,quad,tri,dot,cold}=k,r=1.243;
    const patina='#6c897f',blue='#384b53',deep='#344147',enamel='#f0deb5';
    // 奶白珐琅表盘以刻度为先，磨砂罩不会和铜壳一起泛黄。
    const disk=(v,V,w,W,c,n=42,cap='tip')=>rod([x,y+v,H],[x,y+V,H],w,c,c===enamel?M.flat:M.metal,low?11:n,W,cap);
    if(low){
      rod([x,y,z-.135],[x,y,H],.262,s.paint,M.metal,5,.136);
      disk(.14,-.194,r,r,enamel,10,true);
      return;
    }
    lathe(x,y,z,[[-.253,.471,stone,M.stone],[.367,.39,tin],[.475,.391,deep],[.61,.312,patina],
      [1.03,.281,brass],[1.108,.253,s.paint],[3.52,.157,deep],[3.64,.168,patina],[3.834,.222,brass],
      [3.937,.239,blue],[4.625,.204,brass],[4.67,.114]],12);
    for(const i of edges){
      const p=t=>[x+i*.974*t*t,y,H-4.921+2.738*t];
      for(let j=0;j<9;j++)rod(p(j/9),p((j+1)/9),.064,patina,M.metal,6,.053);
      const a=[x+i*.475,y,H-3.032];
      rod(p(.29),a,.028,brass,M.metal,5);
      rod(a,[x+i*.312,y,H-2.747],.036,brass,M.metal,5);
    }
    disk(.267,.079,r*.934,r,blue,44,true);
    disk(.076,-.166,r,r,patina,44,true);
    disk(-.149,-.217,r*.992,r*.921,brass);
    disk(-.216,-.236,r*.939,r*.919,blue);
    disk(-.233,-.256,r*.89,r*.885,enamel);
    const point=(u,R,d=.261)=>[x+R*sin(u),y-d,H+K*R*cos(u)];
    for(let i=0;i<60;i++){
      const a=T*i/60,large=i%5===0,axis=i%15===0,w=axis?.032:large?.021:.008;
      const b=axis?.718:large?.811:.959;
      quad(point(a-w,1.039),point(a+w,1.039),point(a+w*.73,b),point(a-w*.73,b),large?deep:s.trim,M.flat);
      if(large)tri(point(a-.031,b-.037),point(a+.031,b-.037),point(a,b-.137),axis?blue:brass,M.flat);
      if(i%3===0){
        const [u,v,g]=point(a,1.193,.192);
        rod([u,v+.097,g],[u,v-.023,g],.032,tin,M.metal,6,.023,true);
      }
    }
    for(let i=0;i<48;i++){
      const a=T*i/48,b=T*(i+1)/48;
      quad(point(a,.589),point(b,.589),point(b,.604),point(a,.604),s.trim,M.flat);
      if(i%6===0)tri(point(a-.272,.259),point(a,.503),point(a+.139,.292),i%12===0?'#d9c193':'#e6cc9e',M.flat);
    }
    for(const i of edges){
      // 挡雨沿只压住上半面，边口有氧化的卷边。
      for(let j=0;j<11;j++){
        const u=i*j*.127,v=i*(j+1)*.127;
        const l=point(u,r+.047,.352),q=point(v,r+.047,.352);
        quad(l,q,point(v,r+.001,-.203),point(u,r+.001,-.203),cold?'#e2e1da':patina,cold?M.snow:M.metal);
        rod(l,q,.033,s.trim,M.metal,6);
      }
    }
    const top=H+K*r;
    lathe(x,y,top,[[-.146,.121,blue],[.269,.127,brass],[.37,.166,patina],[.58,.119,brass],[.951,0]],9);
    for(let i=0;i<3;i++)garland(k,[x-.173+.086*i,y-.11,z+3.749],i+3,3+i,'#5e7a5d');
  }
  // 镜头向 +y 望时，投影式 rx=-x，镜像车站连同观看方向翻转。三点整时短针一定在乘客的右手边。
  function hands(side,minute){
    const k=kit('metro',{},dock),{x,y,z}=clock;
    for(const hour of [true,false]){
      const t=T*minute/(hour?720:60),H=hour?.657:.965,w=hour?.065:.047,d=hour?.311:.357;
      const p=(a,b=0)=>[x-side*(a*sin(t)+b*cos(t)),y-d,z+K*(a*cos(t)-b*sin(t))];
      k.quad(p(-.184,-w*.493),p(.36,-w*.61),p(.36,w*.61),p(-.184,w*.493),ink,M.flat);
      k.tri(p(.342,-w),p(H),p(.342,w),ink,M.flat);
    }
    k.rod([x,y-.218,z],[x,y-.399,z],.081,brass,M.metal,10,.067,true);
    return finish(k.m,side);
  }

  // 退潮后架在枕木上的小艇。船壳由龙骨向两舷外翻，两片旧斜帆还会兜风。
  function beached(k,low){
    const {box,rod,beam,tri,quad,s,cold}=k,x=7.261,y=8.729,z=D+.353;
    const mast=x+.485,H=16.767,cove='#657c80',rust='#ac6850';
    const hull=(a,t,v=0)=>{
      const b=1-.953*a*a,R=.783*sqrt(b)*(.269+.716*sin(1.53*abs(t)));
      return [x+a*(2.416+.37*abs(t)),y+(t>0?1:-1)*(R+v),z+1.921*abs(t)+a*a*(.339+.641*abs(t))];
    };
    for(const i of edges){
      box(x+1.47*i-.118,y-.696,D,x+1.47*i+.118,y+.696,z+.391,s.tie);
      if(!low)for(const j of edges){
        beam([x+1.47*i,y+.64*j,z+.114],hull(i*.546,j*.584),.079,s.paint);
        const v=j*.734;
        rod([x+1.47*i,y+v,z-.082],[x+1.47*i,y+v*.8,z-.082],.057,tin,M.metal,7,.055,true);
      }
    }
    // 狭窄平龙骨在立面内侧，避免正负号在中缝翻面。
    const n=low?8:20,jobs=low?2:5;
    const skin=(u,v,side,t=0)=>hull(u,side*(v||.0001),t);
    for(let j=0;j<n;j++){
      const a=j*2/n-1,b=(j+1)*2/n-1;
      quad(skin(a,0,1),skin(b,0,1),skin(b,0,-1),skin(a,0,-1),nut,M.plank);
      for(const i of edges){
        for(let l=0;l<jobs;l++){
          const v=l/jobs,w=(l+1)/jobs;
          const A=skin(a,v,i),B=skin(b,v,i),C=skin(b,w,i),E=skin(a,w,i);
          const col=hue(l===jobs-1?'#e1c89a':l===jobs-2?rust:l?cove:s.tie,.914+.139*rnd(j,l));
          quad(A,B,C,E,col,M.plank);
          if(low)continue;
          rod(E,C,l===4?.045:.013,l===4?cold?'#d4d9d4':wax:l===2?tin:iron,M.plank,5);
          if(j%2===0){
            const p=interp(A,C,.471);
            rod(p,[p[0],p[1]+.031*i,p[2]],.027,tin,M.metal,5,.026,true);
          }
          if(rnd(j,l)<.61){
            const q=interp(E,A,.521),P=interp(C,B,.324);
            for(const a of [q,P])a[1]+=i*.012;
            tri(A,q,P,l<3?'#475d5b':'#ad956f',M.flat);
          }
        }
      }
    }
    for(const i of edges){
      const A=skin(i,0,1),B=skin(i,0,-1),a=skin(i,1,1),b=skin(i,1,-1);
      quad(A,B,b,a,s.tie,M.plank);
      if(!low)beam(interp(A,B,.5),raised(interp(a,b,.5),.233),.117,s.paint);
    }
    const foot=[mast,y,z+.006],tip=[mast,y,H];
    rod(foot,tip,.112,s.paint,M.plank,low?5:9,.058,true);
    const hem=6.669;
    for(const i of edges){
      const A=[mast+i*.021,y,H-(i>0?2.234:1.072)],B=[mast,y,hem+.337],
        C=[mast+i*(i>0?1.927:2.733),y,hem-.191];
      const cut=(u,v)=>{
        const p=interp(interp(A,B,v),C,u);
        p[1]-=.442*sin(PI*u)*(.81+.157*sin(PI*v));
        p[2]+=.172*sin(PI*u)*v;
        return p;
      };
      const r=low?4:12;
      for(let j=0;j<r;j++){
        const a=j/(r+.378),b=(j+1)/(r+.378);
        const n=low?1:9;
        for(let h=0;h<n;h++){
          const t=h/n,f=(h+1)/n,shade=cold?'#e2e3db':i>0?'#dfb89a':'#f2e6cd';
          const alpha=u=>.414*sin(PI*u);
          veil(k,cut(a,t),cut(b,t),cut(b,f),cut(a,f),h===7?(i>0?rust:cove):hue(shade,.965+.042*rnd(j)),
            [alpha(a),alpha(b),alpha(b),alpha(a)]);
        }
      }
      rod(B,C,.047,s.tie,M.plank,low?4:7,.032,true);
      if(!low){
        const pier=hull(i*.938,.982);
        strand(k,C,pier,.021,rope,5,.093,.047);
        strand(k,tip,pier,.018,rope,10,.211,-.112);
        for(const h of [A[2],i<0?hem+.316:hem+.462,...i>0?[H-.081]:[]]){
          rod([mast,y,h-.053],[mast,y,h+.053],h>11?.091:.112,rope,M.cloth,7,h>11?.09:.113,true);
        }
      }
    }
    streamer(k,raised(tip,-.033),2.432,.836,'#bc6652',linen,-1);
    if(low)return;
    for(let j=0;j<13;j++){
      const a=j/10-.65,b=a+.1;
      quad(hull(a,-.38),hull(b,-.38),hull(b,.38),hull(a,.38),'#66503d',M.soil);
    }
    // 两支没有带走的旧桨，横放在板凳与舷口。
    for(const i of edges){
      const p=hull(i*.491,.916),q=hull(i*.491,-.916);
      beam(p,q,.139,nut,M.plank);
      const A=hull(-.737,i*.779),B=hull(.717,-i*.671),C=hull(.811,-i*.857);
      rod(A,B,.042,grain,M.plank,7,.062,true);
      beam(B,C,.087,cove,M.plank,.141);
      for(let j=0;j<14;j++){
        const t=.12+.76*rnd(i+7,j),u=interp(A,B,t),r=.314+rnd(77+i,j)*.306;
        u[1]=y+(u[1]-y)*.73;u[2]=z+.701;
        for(let l=0;l<4;l++)leaf(k,u,T*(l+.272*j)/4,r,r*(1.9+.8*sin(l+j)),.062,l%2?'#8d965d':'#b6ad78');
      }
    }
  }

  // 从礁盘水里打捞的玻璃。朝同一边流去的细丝、珠母贝片和三棱海玻璃，
  // 挂在旧船坞卷曲的肋骨下。尖端留一截晴空，没人候车时也有微小的晃动。
  function tideshell(k,low){
    const {m:x,y,z}=border(k,low,.947),{s,lathe,rod,tri,quad,m}=k;
    const dark='#415361',bone='#d0bd98',pearl='#e9d5b1',green='#80b3ad';
    const p=t=>[x+1.55-3.504*t*t,y+.172*sin(PI*t),z+12.219*(1-(1-t)**2.553)-1.663*t**8];
    const n=low?10:32;
    const f=t=>interp(p(floor(t*n)/n),p(min(1,(floor(t*n)+1)/n)),t*n%1);
    const r=t=>.218-.156*t;
    const spur=(u,v)=>[p(u)[0]+.622*v*sin(PI*u)**2,p(u)[1]+v*.574*sin(PI*u),p(u)[2]+.193*sin(PI*u)];
    const shade=[
      ['#82aaaf','#b8dce1'],['#91b6ae','#cbdfd1'],['#bfb0c2','#e0d0d9'],
      ['#92a7c1','#c9d2d6'],['#c5a399','#f6d7b3']
    ];
    for(let j=0;j<n;j++){
      const a=j/n,b=(j+1)/n;
      rod(p(a),p(b),r(a),j%4?'#9faeaa':tin,M.metal,low?5:10,r(b),j===n-1);
      if(low)continue;
      for(const h of edges){
        if(j<3||j===n-1)continue;
        rod(spur(a,h),spur(b,h),.038,dark,M.metal,5);
        if(j%3===0){
          rod(p(a),spur(a,h),.027,brass,M.metal,6);
          rod(spur(a,h),p(b),.027,s.trim,M.metal,5);
        }
        if(j%3===1)rod(spur(a,h),p(a),.061,s.paint,M.metal,6);
      }
    }
    if(!low){
      const [X,Y]=p(0);
      lathe(X,Y,z,[[-.136,.302,iron],[.446,.294,dark],[.527,.357,brass],[.661,.313,s.paint],[1.667,.243,brass],
        [1.756,.257,tin],[1.842,.19]],12);
      for(const a of [.156,.413,.657,.841,.977]){
        rod(f(a-.009),f(a+.011),r(a)+.042,tin,M.metal,8,r(a)+.043,true);
      }
    }
    function shell(A,v,key){
      const fan=(u,t)=>{
        const a=(u-.5)*1.805,l=1+.14*sin(u*PI*11)**2;
        return [A[0]+.373*t*sin(a)*v,A[1]+.104*v*cos(a)*t+.045*v*sin(PI*t),A[2]-.774*cos(a)*t*l*v];
      };
      for(let i=0;i<16;i++){
        const a=i/16,b=(i+1)/16,col=i%3?pearl:'#c5a9a6';
        tri(A,fan(a,.81),fan(b,.81),i%2?col:shade[key%5][1],M.flat);
        quad(fan(a,.81),fan(a,1),fan(b,1),fan(b,.81),i%2?bone:col,M.flat);
      }
    }
    const cords=low?5:11;
    for(let i=0;i<cords;i++){
      const g=rnd(41,i),t=.375+.592*(i+.35)/cords,l=2.566+5.239*(.5+.5*cos(t*T*2.468+1.62))+.792*g;
      // 每串的下坠长度包括玻璃和风带。给随风转动的贝壳留出整丛花的高度。
      const a=f(t),drop=low?.69:1.028+.518*g+(i%3===0?.883*(.854+g*.234):1.476);
      const b=raised(a,-min(l,a[2]-z-1.82-drop));
      b[0]-=.066+.094*g;
      rod(a,b,low?.028:.012,low?green:tin,M.cloth,low?3:4);
      if(low){tri(b,raised(b,-.69),[b[0]+.19,b[1],b[2]-.36],pearl,M.flat);continue;}
      const [c,d]=shade[i%5];
      const v=.106+.063*g;
      for(let j=0;j<4;j++){
        const q=interp(a,b,(j+1)/5);
        rod(raised(q,.094),raised(q,-.055),.036,j%2?c:s.trim,M.metal,6,.056,true);
        if((j+i)%3===1)shell(q,.673,j+i);
      }
      // 玻璃的短边留磨砂反光，空隙透出后面的海。根线同一高度同一风量。
      const glint=(j,h,r)=>[b[0]+r*cos(j*T/5),b[1]+r*sin(j*T/5),b[2]+h];
      const e=raised(b,-1.028-.518*g);
      for(let j=0;j<5;j++){
        tri(b,glint(j,-.256,v),glint(j+1,-.256,v),j%2?d:c,M.flat);
        tri(e,glint(j+1,-.256,v),glint(j,-.256,v),j%2?d:c,j===2?M.flat:M.glass);
      }
      if(i%3===0){
        shell(e,.854+g*.234,i);
        continue;
      }
      const flap=(t,u)=>[e[0]+.45*t*t+(.09-.032*t)*u,e[1]+.125*sin(PI*t),e[2]-1.476*t];
      for(let j=0;j<6;j++){
        const a=j/6,b=(j+1)/6;
        veil(k,flap(a,-1),flap(b,-1),flap(b,1),flap(a,1),j===4?pearl:c,[a,b,b,a]);
      }
    }
  }

  // 芦湾的苇花被湖风吹向一边。旧测水桩上有木刻的白鹭，漆翼逐片覆压，
  // 腿收成两支细铜杆，近看能分出销钉、黄铜喙、叶脉和收拢的尾羽。
  function reedbed(k,low){
    const {m:x,y,z,L}=border(k,low,.936),{m,s,rod,lathe,tri,quad,fall,cold}=k;
    const cx=x-.197,H=z+3.293,cy=y-.249,leg='#3c4d50',white='#e7dfca';
    // 湖站两岸养的是香蒲和细芒苇。矮株绕开白鹭的脚，长芒有向海、背风两种弧势。
    // 叶子分出中脊后逐渐扭转，根部留在湿土；只有穗尖的绒毛随风弯动。
    const stalk=low?14:54;
    for(let i=0;i<stalk;i++){
      const t=rnd(i,47),col=rnd(i,114),r=rnd(i,192),u=rnd(i,71),reed=i%4;
      const a=[x+(t-.5)*(L-.206),y+u*.887-.446,z-.209];
      const near=abs(a[0]-cx);
      if(near<.748&&t<.5||near<.611)continue;
      const tall=min(1.13,near*(t<.5?.29:.416)),l=(3.127+3.877*r)*tall*(.926+.187*cos(t*13))*((cold&&r<.41)?.472:1);
      const c=hue(cold?'#9d916f':fall?'#a88459':col>.62?'#93a86f':'#637954',.807+.206*r);
      const lean=(.494+.418*sin(t*66)+.169*sin(i*6.671))*tall;
      const curve=v=>[a[0]+lean*v*v,a[1]+(col-.5)*.473*v,a[2]+v*l];
      if(low){
        rod(a,curve(1),.048,c,M.leaf,3,.021);
        tri(a,curve(1),[a[0]-.39,a[1]+.117,z+l*.513],c,M.leaf);
        continue;
      }
      for(let j=0;j<3;j++){
        const A=curve(j/3),B=curve((j+1)/3);
        rod(A,B,.019-.004*j,c,M.leaf,4,.015-.004*j);
        const angle=i*2.39+j*3.033,R=.296+.337*rnd(j,i),w=.048+.028*u;
        const h=min(.748*l,1.084+1.121*rnd(i+2,j))*(1-.117*j);
        const leaf=(v,b)=>{
          const width=b*w*(1.11-.639*v),twist=angle+.523*v;
          return [A[0]+R*cos(angle)*v+.191*v*v-width*sin(twist),
            A[1]+.424*sin(angle)*v+width*cos(twist),A[2]+h*v*(1.874-1.085*v)-.065*abs(b)];
        };
        let root=A;
        for(const b of [-1,1]){
          let prev=A;
          for(let k=1;k<=3;k++){
            const p=leaf(k*.278,0),q=leaf(k*.278,b);
            const base=hue(c,(b<0?.817:1.139)*(.753+k*.106));
            if(k>1)tri(root,prev,q,base,M.leaf);
            tri(root,q,p,base,M.leaf);
            root=p;prev=q;
          }
          tri(root,prev,leaf(1,0),hue(c,b<0?.97:1.21),M.leaf);
          root=A;
        }
      }
      const base=curve(1);
      if(!reed){
        // 圆绒穗用细颈、厚腹和渐收的端帽。近看时留几片被风吹白的种毛。
        const l=.748+.347*r,w=.047+.019*col;
        const top=v=>[base[0]+lean*(.126*v+.117*v*v),base[1]+(u-.5)*.177*v,base[2]+v*l];
        const rust=cold?'#988064':fall?'#925d3e':'#76533f';
        const ring=(t,r,i)=>{const p=top(t);return [p[0]+r*w*cos(T*i/6),p[1]+r*w*sin(T*i/6),p[2]];};
        for(let k=0;k<6;k++){
          const tone=hue(rust,.865+.232*rnd(i,k));
          const r=(t,w,d=0)=>ring(t,w,k+d);
          tri(base,r(.073,.856),r(.073,.856,1),tone,M.bark);
          quad(r(.073,.856),r(.073,.856,1),r(.791,.978,1),r(.791,.978),tone,M.bark);
          quad(r(.791,.978),r(.791,.978,1),r(.94,.702,1),r(.94,.702),hue(tone,1.076),M.bark);
          tri(top(1),r(.94,.702,1),r(.94,.702),hue(tone,1.181),M.bark);
          if(rnd(i+4,k)>.684)tri(r(.75,.854),r(.846,.914,.684),r(.862,1.416,.546),'#b9a077',M.flat);
        }
        rod(top(.937),top(1.267),.014,c,M.leaf,4,.003);
      }else if(reed!==3){
        const long=.762+.615*col,spread=.49+.203*r;
        const core=q=>[base[0]+spread*q,base[1]+.198*(u-.5)*q,base[2]+long*q];
        rod(base,core(1),.015,c,M.leaf,4,.006);
        for(let j=0;j<13;j++){
          const v=j/13,p=core(v),a=T*j*.384+i,reach=.251*(1-v*.683);
          const tint=hue(cold?'#e7decd':j%2?'#bca57e':'#e6d6b5',.85+.163*rnd(i,j));
          // 羽枝随主穗先扬后垂，一长一短两列籽绒。两片共用顶点给相同风权。
          const tip=(t,s)=>{
            const w=(.01+.024*rnd(i+71,j))*s;
            return [p[0]+reach*t*(.485+.743*cos(a)+.501*t)-w*sin(a),
              p[1]+reach*t*sin(a)+w*cos(a),p[2]+(.686+.211*sin(a*1.32))*t-.263*t*t+.037*s];
          };
          const A=tip(.33,-.573),B=tip(.398,.804),C=tip(.782,-.764),D=tip(.649,.629);
          const F=tip(1.193,-.227),E=tip(1.041,1.062);
          const n=m.w.length;
          tri(p,A,B,hue(tint,.893),M.flat);tri(A,C,B,tint,M.flat);tri(C,D,B,tint,M.flat);
          tri(C,F,D,hue(tint,1.085),M.flat);tri(D,E,B,hue(tint,1.119),M.flat);
          const wind=[0,.021,.029,.021,.043,.029,.043,.038,.029,.043,.068,.038,.038,.058,.029];
          for(let l=0;l<wind.length;l++)m.w[n+l]=wind[l];
        }
      }
    }
    rod([cx,cy,z-.213],[cx,cy,H],.361,s.tie,M.plank,low?6:12,.284,true);
    if(!low){
      lathe(cx,cy,H,[[-1.221,.32,brass],[-1.088,.314,s.paint],[-.391,.301,brass],[-.242,.322,iron],
        [-.113,.353,tin],[.082,.35,cold?'#e4e6de':wax],[.119,0]],14);
      for(let j=-1;j<=1;j++)rod([cx+.092*j,cy-.327,H-.429],[cx+.092*j,cy-.291,H-.984+.118*j],.015,rim,M.metal,5);
    }
    const t=(u,v,h)=>[cx+u,cy+v,H+h];
    for(const i of edges){
      const a=t(.11*i,.066*i,low?-.09:.063),b=t(.061+.117*i,.078*i,1.269),c=t(-.035+.092*i,.071*i,low?2.761:2.482);
      rod(a,b,.028,leg,M.metal,5);
      rod(b,c,.029,leg,M.metal,5,.05);
      if(low)continue;
      for(let j=-1;j<=1;j++)rod(raised(a,.085),t(.102*i-.148,.066*i+.056*j,.126),.024,brass,M.metal,5,.015,true);
    }
    // 截面沿曲线输运，S 弯内侧随弯曲减薄，颈肩不拆成几颗球和圆柱。
    const neck=[[.91,2.12,.015,.015],[.64,2.55,.152,.201],[.297,2.742,.281,.309],[-.072,2.818,.352,.326],
      [-.374,2.959,.279,.258],[-.565,3.486,.177,.153],[-.544,3.917,.118,.118],
      [-.391,4.408,.094,.093],[-.408,4.896,.089,.089],[-.573,5.156,.105,.098],
      [-.732,5.156,.144,.129],[-.877,5.094,.115,.108],[-.981,5.019,.062,.065]];
    if(low){
      for(let i=1;i<neck.length;i++)rod(t(neck[i-1][0],0,neck[i-1][1]),t(neck[i][0],0,neck[i][1]),neck[i-1][2],white,M.flat,4,neck[i][2]);
      rod(t(-.901,0,5.031),t(-1.42,0,4.852),.062,brass,M.metal,4,.013);
      return;
    }
    const sample=u=>{
      const i=floor(u),d=u-i;
      const seq=n=>neck[min(neck.length-1,max(0,n))];
      const a=seq(i-1),b=seq(i),c=seq(i+1),e=seq(i+2);
      return b.map((v,j)=>v+.5*d*(c[j]-a[j]+d*(2*a[j]-5*v+4*c[j]-e[j]+d*(3*(v-c[j])+e[j]-a[j]))));
    };
    const ring=(u,a)=>{
      const [x,h,r,w]=sample(u),A=sample(u-.008),B=sample(u+.008);
      const l=B[0]-A[0],z=(B[1]-A[1])/K,D=hypot(l,z);
      const normal=[-z*cos(a)/D,sin(a),l*cos(a)/D];
      const p=t(x+normal[0]*r,normal[1]*w,h+normal[2]*r*K);p.norm=normal;return p;
    };
    m.nFn=p=>p.norm;
    for(let j=0;j<(neck.length-1)*4;j++){
      const a=j/4,b=(j+1)/4;
      for(let i=0;i<14;i++){
        const u=T*i/14,v=T*(i+1)/14;
        quad(ring(a,u),ring(b,u),ring(b,v),ring(a,v),cos(u)>.56?'#d0cec1':white,M.flat);
      }
    }
    m.nFn=null;
    rod(t(-.887,0,5.059),t(-1.418,0,4.851),.068,brass,M.metal,9,.011,true);
    for(const i of edges){
      const a=t(-.792,i*.091,5.198);
      rod(a,t(-.792,i*.127,5.198),.042,brass,M.metal,9,.041,true);
      rod(t(-.792,i*.129,5.198),t(-.796,i*.139,5.198),.027,ink,M.flat,9,.027,'tip');
      const wing=(u,v)=>{
        const bow=sin(PI*(u*.921+.029)),c=(v-.5)*2,n=v*7;
        const seam=1-cos(n*T),h=2.957+.097*bow-.752*u*u+.322*c*bow;
        const x=-.391+1.342*u+.047*sin(4*PI*u)*c-.019*seam*u*u*u;
        const y=.111+(.311-.096*c*c)*bow+.031*cos(u*PI)-.004*seam;
        return t(x,i*y,h+u*(.039*seam+.117*c));
      };
      const layer=(u,v)=>{
        const p=wing(u*.852,v);p[1]+=i*.031*sin(u*PI);p[2]+=.095*u*(1-u);
        return p;
      };
      for(const f of [wing,layer])for(let j=0;j<14;j++)for(let n=0;n<6;n++){
        const a=n/6,b=(n+1)/6,v=j/14,w=(j+1)/14;
        const c=j%2?(f===wing?'#d5d6ca':white):(f===wing?'#e2decf':'#f1e7d5');
        quad(f(a,v),f(b,v),f(b,w),f(a,w),c,M.flat);
      }
      tri(t(-.711,i*.063,5.331),t(-.526,i*.089,5.282),t(-.081,i*.148,5.429+.189*i),white,M.flat);
    }
  }

  function landmark(k,shape,low=false){
    shades(k,shape,low);
    if(k.id==='home')return belfry(k,low,shape);
    if(k.id==='brook')return willow(k,low,shape);
    if(k.id==='metro')return observatory(k,low,shape);
    if(k.id==='beach')return beached(k,low,shape);
    if(k.id==='sea')return tideshell(k,low,shape);
    if(k.id==='lake')return reedbed(k,low,shape);
    border(k,low);
  }

  // 缆塔的绞轮与下方挂点共用同一对切线 x=±1.36、±2.56。
  const drive=H=>H+13.509;
  // 海岸和珊瑚礁就在潮位。沿有缓坡的木桥进一座通透的避雨亭，不铺空井，也没有停层门。
  const level=id=>P.TIDEWAY?.stop?.(id)?.flat??(id==='sea'||id==='beach');
  function pavilion(k,low=false){
    const {id,s,box,beam,rod,quad,tri,lathe,dot}=k;
    const sail=id==='beach',x=1.889,a=10.362,b=13.167,F=D;
    const paint=s.paint,z=sail?14.943:14.261,h=sail?3.461:3.882;
    const cap=roof(k,-2.336,2.336,10.097,13.887,z,h,4,true,low);
    box(-2.078,low?9.861:9.837,1.977,2.078,13.54,low?F:F-.198,nut,M.plank,grain);
    if(!low){
      // 入口海风直接吹到脚前。踏板靠楔钉固定，两端包青铜，外桩湿线和长桥对齐。
      for(let j=0;j<11;j++){
        const y=9.942+j*.327;
        const c=hue(sail?'#ac7d56':'#956b50',.916+.134*rnd(j,17));
        box(-2.05,y,F-.219,2.05,y+.318,F,c,M.plank);
        for(const u of edges){
          const x=1.451*u;
          quad([x-.023,y+.124,F+.004],[x+.023,y+.125,F+.004],[x+.023,y+.172,F+.004],[x-.023,y+.173,F+.005],iron,M.metal);
        }
      }
      box(-1.659,13.442,F-.049,1.659,13.539,F+.016,brass,M.metal);
    }
    for(const side of edges){
      const X=x*side,post=low?.141:.119;
      for(const y of [a,b]){
        // 顶住的四角取自离散后的檐下三角，拱顶上看不见穿出来的立柱。
        const foot=[[-post,-post],[post,-post],[post,post],[-post,post]].map(([u,v])=>[X+u,y+v,F-.124]);
        const crown=foot.map(([u,v])=>cap(.5+u/4.672,(v-11.992)/1.895,low?0:sail?-.043:-.018));
        for(let i=0;i<4;i++){
          const j=(i+1)%4;
          quad(foot[i],foot[j],crown[j],crown[i],paint,M.plank);
        }
        if(low){
          box(X-.17,y-.171,-1.741,X+.176,y+.178,2.061,s.tie);
        }else{
          lathe(X,y,0,[[-2.087,.26,iron],[-.462,.236,'#576c5b'],[.14,.234,s.tie,M.plank],
            [1.463,.218,tin],[1.67,.257,iron],[1.954,.237,nut,M.plank],[2.051,.183]],7);
          box(X-.196,y-.198,F-.026,X+.196,y+.203,3.293,iron,M.metal);
          for(const H of [3.218,5.373,12.347,13.121]){
            box(X-.147,y-.146,H,X+.147,y+.154,H+.143,H===3.218?s.trim:brass,M.metal);
            if(y===a)dot(X,y-.148,H+.063,.034,rim);
          }
          const outer=y===a?1:-1;
          beam([X,y,11.972],[X,y+outer*1.008,13.442],.071,s.tie);
          beam([X,y,12.702],[X-.967*side,y,13.491],.069,s.tie);
        }
      }
      beam([X,a,13.384],[X,b,13.384],.116,paint);
      for(const H of low?[5.05]:[3.916,5.131]){
        beam([X,9.71,H],[X,13.521,H],H>5?.08:.051,H>5?paint:nut);
      }
      if(low)continue;
      // 从海面方向辨认，海滩是绑缆的帆架，礁站是藏在蓝漆骨架下的贝壳花片。
      for(const y of [a,b]){
        if(sail){
          for(let j=0;j<4;j++){
            const H=5.668+j*.127;
            for(let i=0;i<6;i++){
              const p=i=>[X+.176*cos(i*T/6),y+.176*sin(i*T/6),H+.129*i/6];
              rod(p(i),p(i+1),.028,rope,M.flat,4);
            }
          }
        }else{
          const cl=(u,t)=>[X+side*(.114+.097*t),y+u*(y===a?.81:-.81),13.408-t*1.847];
          for(let j=0;j<6;j++)tri(cl(.132,1),cl(j/6,0),cl((j+1)/6,0),j%2?s.trim:'#667982',M.metal);
          rod(cl(.132,1),cl(1,0),.034,rim,M.metal,5);
        }
      }
      // 通廊开口朝向码头，不给门中垂挂绳索、浮子或能撞到头的灯。
      const p=(i,t)=>cap(.5+side*(i===0?.403:.232),t,-.349);
      for(let i=0;i<2;i++)for(let j=0;j<10;j++)rod(p(i,j/5-1),p(i,(j+1)/5-1),.069,s.tie,M.plank,4);
      for(const u of [-1,1])rod([X,11.746,13.347],p(0,u*.406),.046,tin,M.metal,5);
    }
    for(const y of [a,b])beam([-1.933,y,13.395],[1.933,y,13.395],.126,s.tie);
    if(!low){
      const middle=cap(.5,0,-.434);
      beam([-1.911,middle[1],13.443],[1.911,middle[1],13.443],.095,s.tie);
      for(const side of edges)beam([1.667*side,middle[1],13.44],middle,.065,s.tie);
    }
  }
  // 海堤曾比站房早到。柱脚包潮石、柱头承拱，收口处只留转动的滑车和两道铜箍。
  // 外壁在索道以外，轿厢和乘客能沿正中间看到另一侧水线。
  function arcade(k,low){
    const {s,box,quad,tri,rod,beam,H,cold,fall,id}=k;
    const marsh=id==='brook',hollow=id==='lake',port=id==='metro';
    const wall=marsh?'#939888':hollow?'#a79a7e':port?'#788886':'#b0a894';
    const shoulder=port?'#47616b':marsh?'#59726e':hollow?'#706c55':'#727566';
    const high=H+15.772,U=H+10.171,first=k.m.w.length;
    // 井柱是完整石块叠砌，纹理不可再从中切出圆角砖缝。保留实际分层和柱心，
    // 面向轿厢的棱更磨，滴水从压肩向下变浅，出入口和滑轮的限界不变。
    const block=(x,y,r,h,z,c,ma=M.stone,chisel=0,inset=0)=>{
      const inward=x>0?-1:1;
      const width=min(.173,r*.856)-inset;
      const u=x+inward*width,v=x-inward*r;
      const a=min(u,v),b=max(u,v),p=y-r*.92,q=y+r*.92;
      if(!chisel)box(a,p,h,b,q,z,c,ma);
      else{
        const seed=x*19.73+y*55.203+h;
        const worn=j=>chisel*(.671+.373*rnd(seed,j));
        const ring=[[a+worn(0),p],[b-worn(1),p],[b,p+worn(2)],[b,q-worn(3)],
                    [b-worn(4),q],[a+worn(5),q],[a,q-worn(6)],[a,p+worn(7)]];
        const lo=ring.map(pt=>[...pt,h]),hi=ring.map(pt=>[...pt,z]);
        for(let j=0;j<8;j++){
          const n=(j+1)%8;
          // 灰岩宽面仍是毛凿面，窄棱磨平见亮。让海风面的下缘略吃潮，弯角不铺横向亮斜纹。
          const cut=ma===M.stone,wide=cut&&j%2===0;
          const start=k.m.c.length;
          quad(lo[j],lo[n],hi[n],hi[j],hue(c,(j%2?1.023:.981)+.042*rnd(seed,j+11)),wide?M.rock:ma);
          if(cut){
            const heel=.813+.091*rnd(seed,j);
            for(let a=start;a<k.m.c.length;a++)if(k.m.p[a-a%3+2]===h)k.m.c[a]*=heel;
          }
          if(j>0&&j<7){
            tri(lo[0],lo[n],lo[j],hue(c,.791),ma);
            tri(hi[0],hi[j],hi[n],hue(c,1.025),ma);
          }
        }
      }
    };
    for(const i of edges){
      const x=i*2.056;
      for(const v of edges){
        const y=v<0?9.996:13.484;
        if(low){
          block(x,y,.39,1.021,12.94,wall);
          block(x,y,.265,12.94,high,shoulder);
          continue;
        }
        const layers=[2.623,3.767,4.199,5.539,7.027,8.816,10.516,11.831,12.472,12.739];
        for(let j=0;j<layers.length-1;j++){
          const a=layers[j],b=layers[j+1],coil=j===1||j===7,w=coil?.456:.395-j*.0158;
          const c=hue(wall,.826+.168*rnd(i*j,v));
          block(x,y,w,a,b-.031,coil?shoulder:c,M.stone,coil||j===8?0:.052+.024*rnd(a+v,i));
          block(x,y,w*.754,b-.034,b+.003,j===7?brass:stone,M.stone,0,.0206);
        }
        const half=13.855+(H-14.733)*(i===1?.55:.56);
        block(x,y,.261,12.628,half,shoulder,M.plaster,.061,.014);
        block(x,y,.253,half,high,wall,M.plaster,.071,.014);
        for(const t of [12.625,half-.331,half,H-.513,H+9.686,high-.413]){
          block(x,y,t<13?.405:.344,t,t+.42,shoulder,M.stone);
          block(x,y,.335,t+.417,t+.533,t===half?s.trim:stone,M.stone,0,.006);
          if(t>13&&t!==half){
            const a=t<half?shoulder:wall,seed=i*9+v*2+t;
            const q=y-v*.016,p=x-i*.1602;
            const drip=(l,d,w,b)=>tri([p,q+l,t],[p,q+l+w,t],[p,q+l+d,t-b],hue(a,.832+.056*rnd(seed,w)),M.plaster);
            drip(-.126,.026,.049,.548+rnd(seed)*.7);
            drip(-.061,.002,.037,.224+rnd(seed,2)*.3);
            drip(.063,.018,.066,.233+rnd(seed,3)*1.04);
          }
        }
        if(v<0){
          const ht=12.881;
          for(let j=0;j<3;j++){
            const q=y-.381,u=x+(j-1)*.126;
            rod([u,q,ht-.129],[u,q+.164,ht-.13],.047,s.trim,M.metal,6,.043,true);
          }
        }
      }
      // 两侧的承肩用弧撑把竖向荷载传回柱脚，旧的整面交叉支撑不再从窗外反复划过。
      const count=max(2,Math.ceil((U-12.92)/17));
      for(let j=0;j<=count;j++){
        const z=12.907+(U-12.907)*j/count;
        box(x-.179,9.803,z-.103,x+.179,13.644,z+.293,shoulder,M.stone);
        if(!low)for(const v of edges){
          const point=t=>[x,11.74+v*(.086+1.582*cos(t)),z-3.08*(1-sin(t))];
          for(let l=0;l<5;l++){
            const a=PI*l/10,b=PI*(l+1)/10;
            rod(point(a),point(b),.167,shoulder,M.stone,4);
          }
          beam([x,11.74+.71*v,z-.15],[x,11.74+.71*v,z+.191],.082,tin,M.metal);
        }
      }
    }
    for(const v of edges){
      const y=v<0?(low?9.792:9.68):(low?13.571:13.783),z=v<0?12.889:H+9.979;
      const n=low?8:19;
      const p=(j,r,d)=>[r*cos(PI*j/n),y+v*d,z+sin(PI*j/n)*K*r*.771];
      for(let j=0;j<n;j++){
        const r=1.834,R=low?2.153:j===9?2.346:2.134;
        const a=p(j,r,.113),b=p(j+1,r,.113),c=p(j+1,R,.113),d=p(j,R,.113);
        quad(a,b,c,d,low?wall:hue(wall,.911+.124*rnd(j+11,v)),M.stone);
        quad(a,p(j,r,-.093),p(j+1,r,-.093),b,stone,M.stone);
        if(low)continue;
        quad(p(j,r,-.093),p(j,R,-.093),p(j+1,R,-.093),p(j+1,r,-.093),wall,M.stone);
        quad(c,d,p(j,R,-.093),p(j+1,R,-.093),cold?'#cacfc7':shoulder,M.stone);
        if(j===9){
          for(const j of [9,10])quad(p(j,r,.113),p(j,R,.113),p(j,R,-.093),p(j,r,-.093),stone,M.stone);
        }
        rod(a,b,.034,s.trim,M.metal,5);
      }
      if(low)continue;
      for(const i of edges){
        box(i*1.964-.232,y-.147,z-.325,i*1.964+.232,y+.136,z+.242,shoulder,M.stone);
        if(!port){
          const j=i>0?1:n-1;
          garland(k,p(j,2.135,.103),84+j,3,fall?'#b17e53':marsh?'#698752':'#7c8659');
        }
      }
      if(!port&&!cold)for(const j of [1,12,17]){
        const c=p(j,2.134,.074);
        for(let m=0;m<6;m++)leaf(k,c,m*2.404+j,.116+.164*rnd(j,m),.176+.449*rnd(m,j),.067,fall?'#ac7347':'#718453');
      }
    }
    // 拱券和牛腿也各自是一整件，不能在雕好的接缝中再造第二次砖缝。
    for(let j=first;j<k.m.w.length;j++)if(k.m.m[j]%32===M.stone)k.m.w[j]=-64;
  }
  function tower(k){
    const {m,s,H,box,beam,rod,lathe,quad,tri,dot,cold}=k;
    const axle=drive(H),z=H+10.171,crest=H+16.48;
    m.pk(hoist);arcade(k,false);
    for(const u of edges){
      const x=2.056*u;
      for(const y of [9.996,13.484]){
        lathe(x,y,0,[[-3.38,.348,'#414e4a',M.rock],[-.447,.344,'#515c55',M.stone],
          [.273,.326,stone,M.stone],[1.822,.319,iron],[2.164,.348,tin],[2.413,.294,s.tie,M.plank],[2.954,.282]],8);
        box(x-.148,y-.147,2.716,x+.148,y+.147,crest,s.paint);
      }
      // 舱身的导轨留在塔内；铸铁对重走外侧两根导索，不穿过木剪刀撑。
      box(u*1.895-.06,11.64,1.357,u*1.895+.06,11.824,z-.266,tin,M.metal);
      for(const y of [11.294,12.186])rod([u*2.56,y,.781],[u*2.56,y,axle-.164],.024,iron,M.metal,5);
      beam([x,9.877,2.368],[x,13.61,2.368],.108,s.tie);
      // 过轮横梁顶住两块铸铜夹板，张紧端在屋脊之下。
      for(const v of edges){
        beam([x,11.74+v*1.664,z-.029],[x,11.74+.295*v,axle],.144,s.tie);
        const y=11.74+.297*v;
        box(x-.22,y-.066,axle-.672,x+.22,y+.067,axle+.412,iron,M.metal);
        rod([x,11.74+v*.29,axle],[x,11.74+v*.48,axle],.124,rim,M.metal,9,.102,true);
      }
      // 绞轮剖面厚于牵引索。两圈压边和六根辐条共用一个圆心。
      const p=(a,r,v=0)=>[u*(1.96+cos(a)*r),11.74+v,axle+K*sin(a)*r];
      for(let i=0;i<18;i++){
        const a=T*i/18,b=T*(i+1)/18;
        quad(p(a,.64,-.089),p(b,.64,-.089),p(b,.64,.089),p(a,.64,.089),iron,M.metal);
        quad(p(a,.48,.089),p(b,.48,.089),p(b,.48,-.089),p(a,.48,-.089),tin,M.metal);
        for(const d of edges)quad(p(a,.64,.089*d),p(a,.48,.089*d),p(b,.48,.089*d),p(b,.64,.089*d),d>0?tin:brass,M.metal);
        if(i%3===0)beam(p(a,.062),p(a,.551),.047,iron,M.metal);
      }
      rod([u*1.96,11.324,axle],[u*1.96,12.154,axle],.161,tin,M.metal,8,.161,true);
      for(const h of [1.241,H+11.807]){
        beam([x,11.74-.647,h],[u*2.56,11.74-.647,h],.109,iron,M.metal);
        beam([x,11.74+.647,h],[u*2.56,11.74+.647,h],.109,iron,M.metal);
        beam([u*2.56,10.986,h],[u*2.56,12.495,h],.108,iron,M.metal);
      }
    }
    // 井壁的剪力架和导轨沿两侧布置。面海和向岛两边是整扇观察窗，
    // 靠近立柱的短斜撑从下方托住横梁，收在两端，升降时不从眼前掠过。
    for(const y of [9.731,13.741]){
      const low=y<12?17.041:2.441,high=y<12?z:H-.46;
      const count=max(1,Math.ceil((high-low)/22.1));
      for(let i=0;i<=count;i++){
        const z0=low+(high-low)*i/count,inside=y<12?1:-1;
        beam([-2.154,y+.071*inside,z0],[2.154,y+.071*inside,z0],.092,s.tie);
        if(!i)continue;
        for(const u of edges){
          beam([u*2.045,y+.244*inside,z0-2.772],[u*1.312,y+.078*inside,z0-.058],.083,s.paint,M.plank,.058);
          box(u*1.919-.087,y-.03,z0-.291,u*1.919+.087,y+.179,z0+.226,iron,M.metal);
        }
      }
      beam([-2.336,y,crest-.227],[2.336,y,crest-.227],.166,s.tie);
    }
    // 正上方的两座檐柱避开舱门。背桥的人也能从外面的橙色套环认出入口。
    for(const j of [0,1]){
      const base=j?H:D,y=j?13.726:9.754;
      for(const u of edges){
        const x=u*1.846;
        box(x-.121,y-.105,base-.394,x+.121,y+.105,base+9.971,s.paint);
        for(const h of [.231,4.936,9.371]){
          box(x-.127,y-.114,base+h,x+.127,y+.114,base+h+.145,brass,M.metal);
        }
        box(x-.057,y-.124,base+4.176,x+.059,y+.124,base+4.617,light,M.glow);
      }
      box(-2.016,y-.15,base+9.633,2.016,y+.147,base+10.101,s.tie);
      const at=(u,w,h)=>[u,y+(j?1:-1)*w,base+h];
      for(const v of [-1,1]){
        quad(at(0,.153,9.744),at(.34*v,.153,9.914),at(.34*v,.153,10.083),at(0,.153,9.912),rim,M.metal);
      }
    }
    // 舱顶之外仍是通透的轮房。小机房随各站屋面变化，缆绳不穿过屋梁。
    const profile=roof(k,-2.756,2.756,9.291,14.186,crest+liftRoof(s,true),s.kind==='ridge'?4.147:3.488,4,true);
    for(const u of edges){
      beam([u*2.056,9.563,crest-.276],[u*2.056,13.86,crest-.276],.148,s.paint);
      const peak=profile(.5+u*2.056/5.512,0,-.447);
      beam([u*2.056,11.74,crest-.283],peak,.111,s.tie);
      for(const v of edges){
        const r=profile(.5+u*2.056/5.512,v*.551,-.438);
        beam([u*2.056,11.74+1.855*v,crest-.247],r,.092,s.paint);
        // 横桅的短铜销穿过木肩，顶在篷布下层。
        if(s.kind==='sail')rod(r,profile(.5+u*2.056/5.512,v*.551,-.059),.024,brass,M.metal,6,.024,true);
        const joist=profile(.5+u*2.056/5.512,v*.26,-.412);
        beam(r,joist,.073,s.paint);
        beam(joist,peak,.073,s.paint);
      }
    }
  }

  // 门叶和层门分别铰接于舱与井道。腰栏两头反向收折，交叉连杆保留实长，
  // 中心铰钉和握边随之滑动。锁舌低于最矮伙伴的视线，空井一侧始终由层门封住。
  function grille(k,y,z,open,level=false){
    const {rod,beam,box,s}=k;
    const half=level?1.821:1.773,n=level?5:4;
    const start=.063+open*1.667,run=(half-start)/n;
    const h=K*sqrt(.96*.96-run*run),base=z+(level?1.136:.598),rail=base+h;
    for(const u of edges){
      const x=u*start;
      box(x-.047,y-.041,base-.381,x+.047,y+.041,rail+.192,level?iron:s.paint,M.metal,brass);
      box(x-.064,y-.055,rail-.336,x+.064,y+.055,rail+.056,level?tin:brass,M.metal);
      if(!level)rod([x,y,rail-.147],[x,y+(y<11.74?.074:-.074),rail-.147],.032,iron,M.metal,5,.035,'tip');
      // 折叠后的连杆收入门柱的铜罩，滑动扶手仍有外侧的支承点。
      const stop=u*(level?1.789:1.775);
      box(stop-.087,y-.075,base-.309,stop+.087,y+.075,base+2.621,level?iron:s.tie,M.metal,rim);
      beam([x,y,rail],[u*half,y,rail],.037,level?tin:rim,M.metal);
      for(let j=0;j<n;j++){
        const a=u*(start+run*j),b=u*(start+run*(j+1));
        for(const v of edges){
          const q=y+v*.027,r=level?.038:.035;
          rod([v>0?a:b,q,base],[v>0?b:a,q,base+h],r,level?tin:iron,M.metal,4);
        }
        const pin=(a+b)*.5,middle=base+.5*h;
        // 两片剪力臂夹住真实转销。面向旅客的一面是磨圆的铆头，不再用方铜粒。
        const face=y<11.74?1:-1;
        rod([pin,y-.061*face,middle],[pin,y+.062*face,middle],.033,level?tin:'#876954',M.metal,5,.04,true);
      }
    }
  }
  function cage(id,o={}){
    if(level(id))return new G.Mesh();
    const k=kit(id,o,hoist),{m,H,s,box,rod,beam,quad}=k;
    const z=max(D,min(H,+o.z||D)),counter=D+(H-z),axle=drive(H);
    // 开门阈值受实际行程约束。舱体不在层面时，层门继续拦住对应的空井。
    const bottom=z-D<.093?clamp(+o.bottomOpen||0):0;
    const top=H-z<.093?clamp(+o.topOpen||0):0;
    box(-1.801,9.943,z-.342,1.801,13.537,z-.107,iron,M.metal);
    box(-1.79,9.943,z-.107,1.79,13.537,z,s.tie,M.plank,grain);
    box(-1.809,9.955,z+9.676,1.809,13.525,z+9.986,s.tie,M.plank,iron,M.metal);
    // 一块实板只有一副纵纹。脚下留狭缝排水，外侧的销孔随厢体一起升降。
    const plank=(start,board,x,width)=>{
      for(let j=start;j<m.w.length;j++){
        const cross=max(.034,min(.966,(m.p[j*3]-x)/width+.5));
        m.w[j]=-64.2-2*board-cross;
      }
    };
    for(let i=-4;i<=4;i++){
      const x=.374*i,a=x-.182,b=x+.182;
      quad([a,10.006,z+.007],[b,10.006,z+.007],[b,13.474,z+.007],[a,13.474,z+.007],
        boards[(i+9)%boards.length],M.plank);
      plank(m.w.length-6,42+i,x,b-a);
      if(abs(i)===3)for(const y of [10.378,13.099]){
        const A=j=>[x+.021*cos(T*j/6),y+.021*sin(T*j/6),z+.006];
        for(let j=0;j<6;j++)k.tri([x,y,z+.014],A(j),A(j+1),iron,M.metal);
      }
    }
    for(const u of edges){
      const x=1.738*u;
      for(const y of [10.062,13.418]){
        box(x-.066,y-.073,z,x+.066,y+.073,z+9.723,s.paint,M.plank);
        for(const a of [.368,3.163,9.272])box(x-.075,y-.084,z+a,x+.075,y+.084,z+a+.177,brass,M.metal);
      }
      // 腰板压得低，小体型主角也能从栏边看见海面和上升中的站台。
      box(x-.039,10.079,z+.167,x+.039,13.404,z+1.552,s.paint,M.plank);
      for(const h of [1.57,9.194])beam([x,10.113,z+h],[x,13.366,z+h],.046,h>3?tin:s.tie,M.metal);
      // 常握处换圆角油木，端头嵌入两侧立柱内，不改变视线上下的留空。
      const start=m.w.length;
      rod([x,10.081,z+3.372],[x,13.401,z+3.372],.063,'#a67858',M.plank,7);
      plank(start,54+u,x,.126);
      for(let i=-3;i<=3;i++){
        const y=11.74+.441*i;
        rod([x,y,z+1.521],[x,y,z+3.382],.025,tin,M.metal,4);
        // 托角落在立柱上，灯架落在灯座上。不能让斜杆伸到窗洞中间就停住。
        if(abs(i)===3)rod([x,11.74+.559*i,z+7.815],[x,11.74+.312*i,z+9.211],.043,s.tie,M.metal,5);
        if(abs(i)===1)rod([x,11.74+.058*i,z+8.527],[x,11.74+.358*i,z+9.212],.023,iron,M.metal,5);
      }
      // 上轮下移至灯座下沿之外。轮心仍抓实原导轨，灯芯与动态光点共址。
      for(const h of [.47,7.718]){
        box(u*1.801-.044,11.483,z+h,u*1.801+.044,11.994,z+h+.328,iron,M.metal);
        rod([x,11.74,z+h+.15],[u*1.806,11.74,z+h+.15],.145,tin,M.metal,6,.113,true);
      }
      // 两套定滑轮互为平衡。舱上行时配重在塔外的导索内等距下落。
      for(const v of edges)beam([u*1.49,11.74+v*1.339,z+10.039],[u*1.36,11.74,z+10.833],.068,iron,M.metal);
      rod([u*1.36,11.74,z+10.681],[u*1.36,11.74,axle],.041,ink,M.metal,5);
      rod([u*2.56,11.74,counter+6.179],[u*2.56,11.74,axle],.041,ink,M.metal,5);
      const f=u*2.56;
      box(f-.128,11.417,counter+2.419,f+.128,12.065,counter+6.238,iron,M.metal,brass);
      for(const v of [2.29,3.587,4.892,6.041])box(f-.177,11.214,counter+v,f+.177,12.27,counter+v+.239,tin,M.metal);
      // 同一盏舱灯从底层跟到岛口。两侧用短支架托住，不在视野中央吊一枚假灯泡。
      k.lathe(x,11.74,z,[[8.418,0,tin],[8.51,.064,iron],[8.552,.071,'#ffdfad',M.glow],
        [8.925,.069,'#725b49'],[9.202,.061]],7);
    }
    grille(k,9.776,D,bottom,true);grille(k,13.702,H,top,true);
    grille(k,10.066,z,bottom);grille(k,13.414,z,top);
    return finish(m,o.side);
  }
  // 慢设备或隔离测试快进时，后台的站屋可能尚在准备。候车位使用相同的脚点、座高和转角，
  // 保留主要栏杆和遮棚。远看缩去铆钉、编织和扣带，不用整块木箱占住可坐的位置。
  function waiting(k){
    const {box,rod,tri,quad,s,id}=k;
    for(const seat of seatList(id)){
      const c=cos(seat.yaw),v=sin(seat.yaw),tone=benchColor(id);
      const shape=[[-.528,.813],[-.058,.978],[.009,.823],[.017,.532]];
      const n=14,rim=(i,j)=>padRim(seat,i*T/n,...shape[j]);
      for(let i=0;i<n;i++){
        const p=(u,h)=>[seat.x+u*c,seat.y+u*v,seat.z+h];
        tri(rim(i,3),rim(i+1,3),p(-.132,0),tone,M.cloth);
        for(let j=0;j<3;j++)quad(rim(i,j),rim(i+1,j),rim(i+1,j+1),rim(i,j+1),tone,M.cloth);
        tri(rim(i+1,0),rim(i,0),p(-.159,-.528),s.tie,M.plank);
      }
      for(const d of edges){
        const x=seat.x-.162*c-d*.396*v,y=seat.y-.162*v+d*.396*c;
        box(x-.062,y-.064,D,x+.062,y+.064,3.49,nut);
      }
    }
    box(-8.673,8.393,3.361,-4.483,8.747,3.474,s.tie);
    for(const x of [-8.561,-6.604,-4.649]){
      rod([x,8.65,D],[x,9.16,6.737],.115,s.tie,M.plank,4);
    }
    for(const [h,y] of [[4.521,9.002],[5.638,9.106]])box(-8.742,y-.046,h,-4.488,y+.06,h+.86,s.paint);
    for(const u of edges){
      const x=11.563*u;
      for(const y of [4.513,9.623])box(x-.083,y-.079,D,x+.082,y+.079,5.734,s.paint);
      rod([x,4.443,5.352],[x,9.658,5.352],.094,nut,M.plank,4);
      for(const a of [1.949,5.781,9.624])box(a*u-.082,9.598,D,a*u+.082,9.731,5.672,nut);
      rod([1.944*u,9.672,5.324],[x,9.672,5.324],.115,s.paint,M.plank,4);
    }
    box(-1.832,9.683,2.533,1.832,9.941,D+.011,iron,M.metal);
  }

  // 远景保留栈桥、檐口、楼顶和井道透空。近景才需要看清井栏、舱门和箱带。
  function distant(k){
    const {m,H,s,box,rod}=k;
    box(-11.75,3.49,1.833,11.75,9.86,D,nut,M.plank,grain);
    for(const y of [4.314,8.819])for(let i=-3;i<=3;i++){
      const x=i*3.663;
      box(x-.335,y-.335,-1.638,x+.335,y+.335,1.933,stone,M.stone);
    }
    // 代理屋面分片更少。每根木柱的四个角分别顶住实际的折面，避免高檐在远看时悬空。
    function prop(x,y,w,d,z,roofAt){
      const feet=[[x-w,y-d,z],[x+w,y-d,z],[x+w,y+d,z],[x-w,y+d,z]];
      const tops=feet.map(([u,v])=>roofAt(u,v));
      for(let i=0;i<4;i++){
        const j=(i+1)%4;
        k.quad(feet[i],feet[j],tops[j],tops[i],s.paint,M.plank);
      }
    }
    waiting(k);landmark(k,shade(k,true),true);
    if(level(k.id)){pavilion(k,true);return;}
    m.pk(hoist);arcade(k,true);
    const top=roof(k,-2.756,2.756,9.291,14.186,H+16.48+liftRoof(s,true),s.kind==='ridge'?4.147:3.488,4,true,true);
    for(const x of [-2.056,2.056]){
      for(const y of [9.996,13.484])prop(x,y,.173,.173,-1.772,(u,v)=>top(.5+u/5.512,(v-11.7385)/2.4475));
      box(x-.181,11.671,2.594,x+.181,11.808,H+13.441,tin,M.metal);
    }
    for(const y of [9.731,13.741]){
      const low=y<12?17.041:2.441,high=y<12?H+10.171:H-.46;
      const steps=max(1,Math.ceil((high-low)/22.1));
      box(-2.284,y-.14,H+15.883,2.284,y+.14,H+16.498,s.tie);
      for(let i=0;i<=steps;i++){
        const h=low+(high-low)*i/steps;
        box(-2.173,y-.123,h-.244,2.173,y+.123,h+.244,s.tie);
        if(i)for(const u of edges)rod([u*2.04,y,h-2.773],[u*1.321,y,h],.122,s.paint,M.plank,4);
      }
    }
    // 舱位在远处也应和当前运行状态相容；只画屋脊下的固定传动箱。
    box(-2.236,10.803,H+12.216,2.229,12.697,H+14.863,s.paint,M.plank);
  }
  const lights=(id,side)=>{
    const list=lightPoints(id);list[1]*=side;list[5]*=side;return list;
  };
  function mesh(id,o={}){
    const k=kit(id,o,dock);
    if(o.lod)distant(k);
    else{
      platform(k);bench(k);landmark(k,shade(k));
      if(level(id))pavilion(k);else tower(k);
    }
    return finish(k.m,o.side);
  }
  P.TIDESTOP={mesh,hands,lights,cage,clear,cameraRoom,bench:seatList};
  (P.geometryModules||={}).tideStop=tideStops;
})();
