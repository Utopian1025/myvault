// 从原有岸口接到塔顶的弯栈桥。和行走共用沿桥距离及切线，不能用一块直的碰撞板抄近路。
(function build_tideBridge(){
  'use strict';
  const P=window.PP,T=P.TIDEWAY,G=P.g3,M=G.MAT,K=T.K;
  const {sin,cos,hypot,min,max,PI,ceil,floor}=Math;
  const sides=[-1,1],tau=PI*2;
  const colors={
    home:['#794838','#3a5866','#c26943'],brook:['#635041','#4f6763','#aea0bc'],
    metro:['#4a4942','#3f5e61','#b17853'],beach:['#8a5041','#976043','#ca7150'],
    sea:['#65494a','#4a5b77','#d08875'],lake:['#635340','#607055','#cf945f']
  };
  // 栏帽与灯钩经盐雾呈灰绿，暖铜只留给手掌经常擦过的小牌和灯座。
  const iron='#384649',bronze='#82614e',rim='#849187',wood='#806048',rope='#ac8a62';
  const old='#604637',wax='#d1ab75',bone='#f0dfb3',shadow='#493935',hot='#ffd891';
  const hue=(color,t)=>G.hex(color).map(x=>min(1,x*t));
  // 已切好的单件木构从自己的横截面取纹理，不在横杆或立柱中间再切一层假板缝。
  // 纹理坐标沿着工件铺，首尾红松纹要对上。实际漆膜只占板纹的一部分。
  const grainAxis=(x,y,z)=>Math.abs(z)>hypot(x,y)?64:Math.abs(x)<Math.abs(y)?32:0;
  function grain(m,start,board,a,b){
    const code=64.2+2*board;
    for(let i=0;i<6;i++)m.w[start+i]=-code-(i===1||i===2||i===4?b:a);
  }
  function span(m,a,b,r,col,mat,n=4,end=r,cap=false,series){
    const x=b[0]-a[0],y=b[1]-a[1],z=(b[2]-a[2])/K;
    const d=hypot(x,y),l=hypot(d,z);
    if(l<1e-5)return;
    const h=d>1e-6?x/d:1,j=d>1e-6?y/d:0;
    const board=mat===M.plank?grainAxis(x,y,z)+(series??floor(Math.abs(a[0]+a[1]*17))%32):null;
    let p,q;
    for(let i=0;i<=n;i++){
      const v=i*tau/n+(n===4?PI*.25:0),A=cos(v),B=sin(v);
      const u=-j*A-z/l*h*B,t=h*A-z/l*j*B,w=d/l*B*K;
      const f=[a[0]+r*u,a[1]+r*t,a[2]+r*w],g=[b[0]+end*u,b[1]+end*t,b[2]+end*w];
      if(i){
        m.quad(p,f,g,q,col,mat);
        if(board!=null){
          const lo=.053+(i%3)*.107,hi=min(.977,lo+min(.62,r*3.2));
          grain(m,m.w.length-6,board,lo,hi);
        }
        if(cap){m.tri(a,f,p,col,mat);m.tri(b,q,g,col,mat);}
      }
      p=f;q=g;
    }
  }
  function geometry(st){
    const start=st.key==='home'?.48:0,count=max(3,ceil((st.length-start)/2.315)),space=(st.length-start)/count;
    return {start,count,space,a:start+space,b:start+space*2};
  }
  // 门柱、屋徽与提灯固定在同一个断面上。弯桥外侧不能因为半径大而把灯钩和灯芯错开。
  function section(st,d){
    const f=T.bridge(st,d),[x,y]=T.local(st,f.x,f.y),z=f.z-st.z;
    const c=cos(f.yaw-st.yaw),s=sin(f.yaw-st.yaw);
    return (u,v,h=0)=>[x+c*u-s*v,y+s*u+c*v,z+h];
  }
  const lightZ=6.739,lightSide=2.054,cache=new WeakMap();
  function lamps(st){
    if(!cache.has(st)){
      const p=section(st,geometry(st).a);
      cache.set(st,Object.freeze([...p(0,lightSide,lightZ),.945,...p(0,-lightSide,lightZ),.945]));
    }
    return cache.get(st);
  }
  // 大牌让远处的行人认路。走到入口时，第二根栏柱上与肩齐高的副牌仍在视线中。
  function crest(m,at,y,z,r,paint,lod){
    const n=lod?10:r>.5?36:28,W=r*1.991,d=r*.254;
    const p=(side,x,h,k=0)=>at(side*(d+k),y+x*r,z+h*W);
    for(const side of sides){
      const face=(x,h,k=0)=>p(side,x,h,k);
      const ring=(i,t,k=0)=>face(cos(i*tau/n)*t,sin(i*tau/n)*t,k);
      for(let i=0;i<n;i++){
        const a=ring(i,1),b=ring(i+1,1),c=ring(i+1,.881,.021),e=ring(i,.881,.021);
        if(!lod)m.quad(a,b,c,e,i<n*.48?rim:bronze,M.metal);
        m.tri(face(0,0,lod?0:.021),lod?a:e,lod?b:c,paint,M.flat);
        if(side===1)m.quad(a,b,p(-1,cos((i+1)*tau/n),sin((i+1)*tau/n)),p(-1,cos(i*tau/n),sin(i*tau/n)),old,M.plank);
      }
      const strip=(x,h,X,H,c,t=.024)=>m.quad(face(x,h,t),face(X,h,t),face(X,H,t),face(x,H,t),c,M.flat);
      if(lod){
        // 低模保留列车的窗和轮。两座路标每面用十二个三角形就能从桥的两头认出，
        // 在线路细模送达前不再先给一块空圆牌。
        strip(-.486,-.213,.486,.431,bone,.002);
        strip(-.564,.349,.564,.487,bone,.004);
        for(const u of sides){
          strip(.047*u,.026,.37*u,.292,paint,.005);
          const x=.279*u;
          m.quad(face(x-.154,-.286,.004),face(x,-.434,.004),
            face(x+.154,-.286,.004),face(x,-.131,.004),'#c89c6c',M.flat);
        }
        continue;
      }
      // 搪釉小牌沿用远处能认出的双窗小车。两个安装销在漆面外缘，
      // 轮毂与脚下的海浪之间留出一线底色，避免隔远变成一团。
      const disk=(x,h,rw,rh,t,c,n)=>{
        const edge=i=>face(x+rw*cos(i*tau/n),h+rh*sin(i*tau/n),t);
        for(let i=0;i<n;i++)m.tri(face(x,h,t),edge(i),edge(i+1),c,M.flat);
      };
      strip(-.476,-.175,.476,.358,bone);
      strip(-.515,-.222,.515,-.138,'#cfac7a',.026);
      for(let j=0;j<10;j++){
        const roof=(i,t)=>face(.551*(i/5-1),.346+t+.125*sin(PI*i/10),.026);
        m.quad(roof(j,0),roof(j+1,0),roof(j+1,.079),roof(j,.079),bone,M.flat);
      }
      disk(0,-.057,.054,.063,.026,paint,9);
      for(const u of sides){
        const x=.267*u;
        strip(.042*u,.048,.373*u,.247,paint,.027);
        const arch=j=>face((.207+.166*cos(PI*j/7))*u,.246+.096*sin(PI*j/7),.027);
        for(let j=0;j<7;j++)m.tri(face(.207*u,.245,.027),arch(j),arch(j+1),paint,M.flat);
        disk(x,-.292,.121,.139,.029,'#ceaa76',14);
        disk(x,-.292,.056,.065,.031,paint,10);
        disk(.724*u,.007,.042,.047,.025,'#93a497',7);
        const wave=(j,l)=>face((j-7)*.079,-.575+.053*u+.029*sin(j*.842+.24*u)+l,.025);
        for(let i=0;i<14;i++)m.quad(wave(i,0),wave(i+1,0),wave(i+1,.033),wave(i,.033),bone,M.flat);
      }
    }
  }
  // 迎风边用包铜夹片压住灯笼。釉陶罩下是八扇淡琥珀玻璃，底部接油盘，滤烟帽有一圈排气孔。
  function lamp(m,at,side,paint,lod){
    const y=side*lightSide,z=lightZ;
    const p=(i,r,h)=>at(cos(i*tau/8)*r,y+sin(i*tau/8)*r,z+h);
    const profile=lod?[
      [-.746,0,bronze],[-.4815,.216,hot,M.glow],[.4815,.247,paint],[.966,0]
    ]:[
      [-.864,0,rim],[-.78,.062,bronze],[-.648,.106,iron],[-.633,.197,bronze],[-.496,.227,'#be925f'],
      [-.459,.169,hot,M.glow],[.459,.204,iron],[.499,.264,rim],[.567,.274,paint],
      [.819,.105,bronze],[.851,.112,iron],[.957,.083,rim],[1.018,.032,iron],[1.019,0]
    ];
    const n=lod?6:8;
    for(let i=0;i<n;i++){
      const a=i*8/n,b=(i+1)*8/n;
      for(let j=1;j<profile.length;j++){
        const [h,r,c,k=M.metal]=profile[j-1],[H,R]=profile[j];
        const A=p(a,r,h),B=p(b,r,h),C=p(b,R,H),D=p(a,R,H);
        if(!r)m.tri(A,C,D,c,k);
        else if(!R)m.tri(A,B,C,c,k);
        else m.quad(A,B,C,D,c,k);
      }
      if(!lod){
        if(i%2===0)span(m,p(i,.166,-.49),p(i,.214,.52),.018,iron,M.metal,4);
        m.quad(p(a+.23,.113,.856),p(a+.77,.113,.856),p(a+.73,.095,.921),p(a+.24,.095,.921),shadow,M.flat);
      }
    }
  }
  // 旗杆与铜卡扣都在廊外。根部固定，旗缝共享顶点风权重，分叉的两角随同一阵风偏向海面。
  function pennant(m,at,st,d,side,silk,lod){
    const y=side*1.588;
    const stick=(v,h,H,r,c,k=M.metal,n=5,t=r,cap=false)=>span(m,at(0,v,h),at(0,v,H),r,c,k,n,t,cap);
    stick(y,2.772,8.257,lod?.068:.059,wood,M.plank,6,.044,true);
    if(!lod){
      stick(y,2.977,3.452,.091,iron,M.metal,7,.074,true);
      for(const h of [3.301,6.196,7.62,8.021])stick(y,h,h+.113,.072,rim,M.metal,7,.074,true);
      stick(y,8.087,8.31,.099,bronze,M.metal,7,.014,true);
    }
    const angle=.762-T.bridge(st,d).yaw;
    const wx=cos(angle),wy=sin(angle),run=min(1.481,.575/Math.max(.05,Math.abs(wy)));
    const depth=st.key==='beach'?1.631:1.513,phase=st.index*.57+.082;
    const pt=(t,v)=>{
      const u=t-max(0,t-.69)*(1-Math.abs(2*v-1))*.882;
      const s=.036+run*u;
      const fold=u*(.083*sin(8.23*u+phase)+.04*sin(6.573*u-2.63*v))+.026*sin(u*6.3);
      const h=7.761-.233*u-v*depth*(1-u*.37)-.185*sin(PI*u)+u*.085*sin(7.793*u+v);
      const p=at(wx*s-wy*fold,y+wy*s+wx*fold,h);
      const sway=.256*u*(.921+.176*v);
      return [p,sway];
    };
    const tx=lod?[0,.42,.69,1]:[0,.024,.111,.145,.311,.435,.587,.69,.845,.966,1];
    const ty=lod?[0,.5,1]:[0,.055,.5,.945,1];
    for(let i=1;i<tx.length;i++)for(let j=1;j<ty.length;j++){
      const a=tx[i-1],b=tx[i],u=ty[j-1],v=ty[j];
      const A=pt(a,u),B=pt(b,u),C=pt(b,v),D=pt(a,v);
      const trim=!lod&&(j===1||j===ty.length-1||i===tx.length-1);
      const col=trim?hue(silk,.743):i===3&&!lod?bone:hue(silk,1.07-.171*v+.059*sin(a*6.671));
      m.quad(A[0],B[0],C[0],D[0],col,M.flat);
      let k=m.w.length-6;
      for(const w of [A,B,C,A,C,D])m.w[k++]=w[1];
    }
  }
  function entrance(m,st,lod,walnut,paint,silk){
    const {a,b}=geometry(st),at=section(st,a),next=section(st,b);
    const arm=(u,v,r,c,k=M.metal,n=5,t=r,cap=false)=>span(m,at(...u),at(...v),r,c,k,n,t,cap);
    const top=11.071;
    for(const side of sides){
      const w=side*1.58;
      arm([0,w,2.077],[0,w,top+.39],.181,walnut,M.plank,lod?4:7,.154,true);
      arm([0,w,8.289],[0,side*2.071,7.921],.064,bronze,M.metal,4);
      arm([0,side*lightSide,7.552],[0,side*lightSide,7.936],.041,iron,M.metal,4);
      lamp(m,at,side,paint,lod);
      if(lod){
        // 海上长桥留给桥身更多的预算，近岸的低模保留屋脊和斜撑。
        if(st.key!=='sea'){
          arm([0,w,top-1.123],[0,.926*side,top],.081,walnut,M.plank,4);
          arm([0,w,top+.304],[0,0,top+1.108],.123,paint,M.plank,4);
          arm([0,w,7.21],[0,side*1.802,7.84],.036,bronze,M.metal,4);
          arm([0,side*1.8,7.829],[0,side*1.959,7.984],.039,bronze,M.metal,4);
        }
        continue;
      }
      const bind=(z,h,r,t,c)=>arm([0,w,z],[0,w,h],r,c,M.metal,8,t,true);
      bind(3.46,3.697,.197,.187,paint);
      bind(3.683,3.772,.203,.195,bronze);
      bind(7.994,8.428,.178,.194,paint);
      bind(8.411,8.515,.196,.194,rim);
      bind(top-.836,top+.209,.19,.177,paint);
      bind(top+.318,top+.638,.218,.056,rim);
      // 内侧短撑收在 9.5 净空线上方。外侧挑臂落在灯钩上，不跨过行人的肩膀。
      arm([0,w,top-1.123],[0,.926*side,top],.081,walnut,M.plank,4);
      arm([-.093,w,top+.304],[-.093,0,top+1.108],.119,paint,M.plank,4);
      arm([.093,w,top+.304],[.093,0,top+1.108],.118,paint,M.plank,4);
      arm([0,w,7.211],[0,side*1.747,7.789],.036,bronze,M.metal);
      arm([0,side*1.747,7.789],[0,side*1.961,7.983],.035,bronze,M.metal);
      arm([0,side*1.754,8.261],[0,side*1.777,9.793],.036,iron,M.metal);
      arm([0,side*1.778,9.792],[0,side*1.641,10.485],.04,bronze,M.metal);
    }
    arm([0,-1.777,top],[0,1.777,top],.218,paint,M.plank,4,.214,true);
    if(!lod)arm([0,-1.769,top+.263],[0,1.769,top+.263],.081,bronze,M.metal,4);
    crest(m,at,0,top,.652,paint,lod);
    const side=sin(.762-T.bridge(st,b).yaw)<0?-1:1;
    pennant(m,next,st,b,side,silk,lod);
    // 小牌与风旗分居两边。下支承从第二根栏柱抬出，保留整片望海的天空。
    const u=-side*1.816;
    span(m,next(0,-side*1.58,2.684),next(0,u,4.866),.074,walnut,M.plank,lod?4:6);
    if(!lod){
      span(m,next(0,-side*1.58,2.812),next(0,u,3.19),.047,iron,M.metal,4);
      span(m,next(0,u,3.144),next(0,u,4.851),.041,bronze,M.metal,5);
      span(m,next(0,u,4.018),next(0,u,4.255),.093,iron,M.metal,6,.122,true);
    }
    crest(m,next,u,4.91,.357,paint,lod);
  }
  function make(st,{lod=false,snow=false}={}){
    const m=new G.Mesh().pk(8131),L=st.length;
    const [walnut,paint,silk]=colors[st.key],{start,count,space}=geometry(st);
    const coord=(s,w=0,z=0)=>{
      const f=T.bridge(st,s),p=T.point(f,s-f.s,w,z);
      const [x,y]=T.local(st,p.x,p.y);
      return [x,y,p.z-st.z];
    };
    const B=(a,b,r,c=walnut,k=M.plank,t=r,n=4,end=false,run)=>span(m,coord(...a),coord(...b),r,c,k,n,t,end,run);
    const head=(s,w,a,b,r,t,c,k=M.metal,n=7)=>{
      const [x,y,z]=coord(s,w);
      m.cyl(x,y,z+a,z+b,r,t,c,k,n);
    };
    function slat(a,b,l,r,height,depth,col,k,full=true,board){
      const p=coord(a,l,height),q=coord(b,l,height),t=coord(b,r,height),u=coord(a,r,height);
      if(board==null)m.quad(p,q,t,u,col,k);
      else{
        // 路中被磨亮，暗部渐熄在两侧护木与钉头下。把色差落在木板上，
        // 倾斜时不会看见与地板不齐的浮片，也不会和相邻木板争深度。
        const A=G.hex(col);
        const fg=(v1,v2,z1,z2)=>{
          const j=m.w.length;
          m.quad(coord(a,v1,height),coord(b,v1,height),coord(b,v2,height),coord(a,v2,height),col,k);
          grain(m,j,board,.063,.937);
          for(let i=0;i<6;i++){
            const h=i===2||i>=4?z2:z1;
            for(let k=0;k<3;k++)m.c[3*(j+i)+k]=A[k]*h;
          }
        };
        fg(l,-1.177,.687,.954);
        fg(-1.177,-.335,.954,1.083);
        fg(-.335,.754,1.083,1.045);
        fg(.754,r,1.045,.701);
      }
      if(!full)return;
      const A=coord(a,l,height-depth),D=coord(b,l,height-depth),E=coord(b,r,height-depth),F=coord(a,r,height-depth);
      m.quad(F,E,D,A,old,k);m.quad(A,D,q,p,shadow,k);
      m.quad(F,u,t,E,shadow,k);m.quad(F,A,p,u,old,k);m.quad(D,E,t,q,old,k);
    }
    const n=ceil((L-start)/(lod?1.86:.484)),step=(L-start)/n;
    const planks=['#967056','#a97e5c','#9a7356','#966f51','#a37e5d','#97765b','#a77f5e','#a97e5e','#946f55'];
    // 预留头尾两道精确的门槛。中段宽窄稍异，锯口与下一块共用同一条边。
    const seam=i=>start+step*i+(lod||!i||i===n?0:.029*sin(i*4.379+st.index)+.014*cos(i*2.173));
    for(let i=0;i<n;i++){
      const s=seam(i),b=seam(i+1),p=(s+b)*.5;
      const cold=snow&&p<L-1.47&&p>1.6;
      const col=cold?'#e2e4e3':planks[(i*7+st.index*5)%planks.length],mat=cold?M.snow:M.plank;
      if(lod){slat(s,b,-1.67,1.67,0,.43,col,mat);continue;}
      const h=.026+.019*sin(i*7.74),w=1.67;
      const l=coord(p,-w),r=coord(p,w);
      const board=cold?null:grainAxis(r[0]-l[0],r[1]-l[1],0)+(i+7*st.index)%32;
      const bevel=.021+.003*sin(i*5.018);
      slat(s+bevel,b-bevel,-w,w,h,.241,i===n-3&&!cold?'#b78d66':col,mat,true,board);
      for(const [a,d,f,g] of [[s+.004,s+bevel,h-.042,h],[b-bevel,b-.004,h,h-.042]]){
        const j=m.w.length;
        m.quad(coord(a,-w,f),coord(d,-w,g),coord(d,w,g),coord(a,w,f),hue(col,.86),mat);
        if(!cold)grain(m,j,board,f===h?.937:.004,f===h?.996:.063);
      }
      slat(s,b,-w,w,h-.058,.071,shadow,M.flat,false);
      if(cold)continue;
      for(const side of sides){
        const t=(1.267+.025*cos(i*3.619-side))*side,x=p+.036*sin(i*1.667+side*.912);
        head(x,t,h-.056,h+.015,.061,.038,'#594f43',M.metal,6);
        // 木纤维沿旧钉眼向足下分岔。木工的止裂楔只压在个别较早换过的板上。
        if((i+side+st.index)%4===0){
          const g=(dx,dv)=>coord(x+dx,t-side*dv,h+.004);
          const a=g(.004,.022),d=g(.004,.477+.123*sin(2.34*i)),shade=hue(col,.637);
          if(i%3===0){
            // 楔面嵌平，不在原裂缝上方再叠一块踏脚。两端的木纹只画到楔边。
            m.tri(a,g(-.017,.25),g(.002,.248),shade,M.flat);
            m.tri(g(-.013,.325),g(.003,.32),d,shade,M.flat);
            m.quad(g(-.062,.266),g(-.052,.335),g(.041,.303),g(.045,.239),'#735344',M.flat);
            m.tri(g(-.062,.266),g(.045,.239),g(.064,.212),'#b98e63',M.flat);
          }else{
            const e=g(-.018,.263),f=g(.002,.197);
            m.tri(a,e,f,shade,M.flat);m.tri(e,f,d,shade,M.flat);
          }
        }
      }
    }
    // 贴着两条板边起弦。受力斜杆逐跨交错，侧面能看出板、楔、梁、横担和斜撑之间的关系。
    for(const side of sides){
      const w=1.58*side,edge=side*1.245;
      for(let i=0;i<=count;i++){
        const s=start+space*i;
        if(st.flat&&i<count){
          // 海边缓坡下用吃水的实桩。潮痕沿同一条水准线，不跟着桥板爬坡。
          const floor=T.bridge(st,s).z-st.z;
          if(lod){
            if(i%2===0)B([s,edge,-1.677-floor],[s,edge,-.224],.294,old);
          }else{
            if(side===1)B([s,-1.707,-.585],[s,1.707,-.585],.155,walnut,M.plank,.153,4,true);
            B([s,edge,-1.919-floor],[s,edge,-.471-floor],.235,old,M.plank,.222,7);
            B([s,edge,-.471-floor],[s,edge,.104-floor],.222,'#52655b',M.metal,.219,7);
            B([s,edge,.104-floor],[s,edge,-.474],.219,old,M.plank,.178,7);
            if(floor>1.075)B([s,edge,-1.092],[s,edge,-.782],.23,iron,M.metal,.227,7);
            if(i&&floor>1.62){
              B([s,edge,max(-2.233,-floor)],[s-space*.779,edge,-.322],.11,wood);
              B([s,edge,max(-2.233,-floor)],[s+space*.742,edge,-.322],.113,wood);
            }
          }
        }else if(!lod&&i!==count){
          if(side===1)B([s,-1.707,-.6],[s,1.707,-.6],.156,walnut,M.plank,.156,4,true);
          if(i>0){
            const low=-1.79-2.17*(1-sin(PI*s/L));
            B([s,edge,-.42],[s,edge,low],.11,old,M.plank,.139);
            B([s-space,edge,-.485],[s,edge,low],.132,walnut);
            B([s,edge,low],[s+space-.155,edge,-.45],.13,wood);
            head(s,edge,low-.096,low+.25,.145,.15,iron,M.metal,6);
          }
        }
        if(i>0){
          // 远模顺着内弯补一段，避免一条直栏杆抄近路，吃进行人净宽。
          const a=s-space,d=lod?(Math.cos(T.bridge(st,s).yaw-T.bridge(st,a).yaw)<.987?2:1):4;
          for(let j=0;j<d;j++){
              const u=a+j*space/d,v=min(L-.135,a+(j+1)*space/d);
              const rail=(y,z,r,c,row)=>B([u,y,z],[v,y,z],r,c,M.plank,r,4,false,row+(side>0?6:0));
            rail(w,2.43,.124,paint,4);
            if(lod)continue;
            rail(edge,-.415,.184,walnut,9);
            rail(w,.198,.118,walnut,11);
            rail(w,2.587,.059,wood,15);
            const ropeHeight=k=>1.827-.46*sin(k*PI/d);
            B([u,w,ropeHeight(j)],[v,w,ropeHeight(j+1)],.04,rope,M.flat,.04,5);
          }
        }
        if(!i&&st.key==='home')continue;
        if(i===count)continue;
        const height=i===0?3.42:2.85;
        B([s,w,-.72],[s,w,height],.173,walnut,M.plank,.14,4,true);
        if(lod)continue;
        head(s,w,-.67,.32,.176,.187,iron);
        head(s,w,.321,.413,.19,.183,bronze);
        head(s,w,2.676,height,.147,.183,bronze);
        head(s,w,height,height+.116,.181,.106,rim);
      }
    }
    entrance(m,st,lod,walnut,paint,silk);
    return m;
  }
  P.TIDE_BRIDGE={make,lamps};
  (P.geometryModules||={}).tideBridge=build_tideBridge;
})();
