// 码头取水。沿甲板两轴用格子，Z 用游戏高度。轮轴和连杆在等比空间计算。
(function loadPierPump(){
  'use strict';
  const P=window.PP=window.PP||{};
  const K=2.83/1.155, arm=Math.hypot(.297,.4/K), high=Math.atan2(.4,.297*K);
  function ease(start,end,t){
    const a=Math.max(0,Math.min(1,(t-start)/(end-start)));
    return a*a*(3-2*a);
  }
  function pose(h){
    const {u,v}=P.FORT.TAP;
    let stroke=0,flow=0;
    if(h?.dock){
      const t=h.time||0;
      if(h.state==='pump'){
        // 压水进水箱，不从杯口上方的短嘴放水。
        stroke=ease(0,.43,t)*(1-ease(.5,.82,t));
      }else if(h.state==='pour'){
        const end=h.stopAt??1.45,stop=Math.min(end,1.36);
        stroke=ease(.16,.51,t)*(1-ease(end,end+.245,t));
        if(!h.dry)flow=ease(.48,.544,t)*(1-ease(stop-.066,stop,t));
      }
    }
    const a=high*(1-2*stroke);
    return {right:[u-arm*Math.cos(a),v-.126,3.96+arm*K*Math.sin(a)],axis:[0,1,0],
      lip:[u-.117,v-.959,4.265],cup:[u-.117,v-.959,3.508],stroke,flow};
  }
  // 每一件都在实际工作轴上放样。把手、销钉沿 V，立柱和导套沿 Z。
  const M=P.g3.MAT,metal=M.metal,wood=M.plank,water=M.water;
  const dark='#314e50',cast='#4a7972',jade='#609186',bronze='#b67c47',edge='#daa667',old='#805034';
  const circles=[];
  const circle=n=>circles[n]||=Array.from({length:n},(_,i)=>[Math.cos(i*2*Math.PI/n),Math.sin(i*2*Math.PI/n)]);
  function face(m,a,b,c,d,color,mat=metal){
    m.tri(a,b,c,color,mat);
    m.tri(a,c,d,color,mat);
  }
  function skin(m,a,b,c,d,A,B,color,mat){
    m.triN(a,b,c,A,B,B,color,color,color,mat);
    m.triN(a,c,d,A,B,A,color,color,color,mat);
  }
  function lathe(m,[x,y,z],path,n=10,axle=false){
    const ring=circle(n);
    let U,R,prev;
    for(const [u,r,c,mat=metal] of path){
      const next=ring.map(([a,b])=>axle?[x-r*a,y+u,z+b*r*K]:[x+r*a,y+r*b,z+u]);
      if(prev){
        const h=(u-U)/(axle?1:K),d=R-r,L=Math.hypot(h,d);
        const norm=ring.map(([a,b])=>axle?[-a*h/L,d/L,b*h/L]:[a*h/L,b*h/L,d/L]);
        for(let i=0;i<n;i++){
          const j=(i+1)%n;
          if(R&&r)skin(m,prev[i],prev[j],next[j],next[i],norm[i],norm[j],c,mat);
          else if(R)m.tri(prev[i],prev[j],next[i],c,mat);
          else m.tri(prev[i],next[j],next[i],c,mat);
        }
      }
      U=u;R=r;prev=next;
    }
  }
  // 连杆、支耳与压柄用同一种两面削窄的铸条。端部落到对应的轴座里。
  function strut(m,[x,y,z],[X,,Z],w,W,half,c){
    const dx=X-x,dz=(Z-z)/K,L=Math.hypot(dx,dz);
    const end=(a,b,r)=>[[a-dz*r/L,y-half,b+dx*r*K/L],[a+dz*r/L,y-half,b-dx*r*K/L],
      [a+dz*r/L,y+half,b-dx*r*K/L],[a-dz*r/L,y+half,b+dx*r*K/L]];
    const A=end(x,z,w),B=end(X,Z,W);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      face(m,A[i],A[j],B[j],B[i],c);
    }
    face(m,...A.reverse(),c);face(m,...B,c);
  }
  // 登乘板比码头高。下垫铁收至板边，上面的法兰同时压住两边。
  function column(m,x,y){
    const lip=P.FORT.BALLOON.v-1.6-y,ring=circle(12);
    const shoe=(i,h)=>[x+.328*ring[i][0],y+Math.min(lip,.328*ring[i][1]),h];
    for(let i=0;i<12;i++){
      const j=(i+1)%12;
      if(.328*ring[i][1]>=lip&&.328*ring[j][1]>=lip)continue;
      face(m,shoe(i,.068),shoe(j,.068),shoe(j,.287),shoe(i,.287),dark);
    }
    lathe(m,[x,y,0],[
      [.287,0],[.287,.328,dark],[.324,.355,dark],[.418,.355,cast],[.465,.337,jade],
      [.465,.254,cast],[.681,.224,cast],[.718,.247,bronze],
      [.827,.247,bronze],[.857,.225,edge],[2.618,.198,cast],[2.698,.213,dark],
      [2.823,.213,bronze],[2.859,.194,edge],[2.998,.14,jade],
      [4.537,.137,cast],[4.633,.176,jade],[4.716,.184,bronze],[4.764,.166,edge],
      [5.244,.166,cast],[5.288,.191,dark],[5.405,.191,bronze],[5.447,.168,edge],
      [5.584,.126,jade],[5.636,.087,cast],[5.654,.049,dark],[5.704,.046,bronze],[5.724,0,edge]
    ],12);
    for(let i=0;i<4;i++){
      const a=Math.PI*(i+.5)/2;
      lathe(m,[x+.29*Math.cos(a),y+.29*Math.sin(a),.462],[[0,.033],[.056,.033,bronze],[.071,.028,edge],[.071,0,bronze]],5);
    }
    // 水滴印章与两笔叶脉，背面也留一枚小徽记。
    for(const a of [-2.84,.58]){
      const c=Math.cos(a),s=Math.sin(a);
      const q=(d,h,r=.215)=>[x+r*c-d*s,y+r*s+d*c,h];
      const outline=[[0,2.352],[-.094,1.904],[-.111,1.709],[-.074,1.498],[0,1.427],[.074,1.498],[.111,1.709],[.094,1.904]];
      const V=outline.map(([d,h])=>q(d,h,.216-1.09*d*d));
      for(let i=0;i<V.length;i++){
        const A=V[i],B=V[(i+1)%V.length];
        m.tri(A,B,q(0,1.721,.252),i<4?bronze:edge,metal);
        m.tri(B,A,q(0,1.783,.14),dark,metal);
      }
      for(const sign of [-1,1]){
        // 叶片贴着弧形柱面绕到两侧。背部嵌进柱身，折面从叶根连到叶尖。
        const leaf=(t,h,k)=>{
          const r=.225-(h-.857)*.027/(2.618-.857)+k;
          return [x+r*Math.cos(a+sign*t),y+r*Math.sin(a+sign*t),h];
        };
        const V=[[.312,1.331],[.888,1.498],[1.08,2.036],[.603,1.708]].map(([u,h])=>leaf(u,h,.009));
        if(sign<0)V.reverse();
        for(let k=0;k<4;k++){
          const A=V[k],B=V[(k+1)%4];
          m.tri(A,B,leaf(.771,1.671,.028),k%3===0?bronze:'#87aa91',metal);
          m.tri(B,A,leaf(.771,1.671,-.049),dark,metal);
        }
      }
    }
    // 立柱上的横轴带前端止推帽。动臂的空心轴套在中间一段转动。
    lathe(m,[x,y,3.96],[
      [-.391,0],[-.391,.033,edge],[-.38,.052,bronze],[-.368,.052,bronze],[-.368,.031,dark],
      [-.29,.031,dark],[-.29,.067,bronze],[-.266,.074,bronze],[-.097,.088,cast]
    ],8,true);
    // 泵筒在立柱北侧，导套内壁让出活塞杆及下限行程。
    const X=x+.211,Y=y-.247;
    for(const h of [2.024,2.406]){
      const start=[x+.10,y-.10],end=[X-.031,Y+.038];
      const block=(p,v,z)=>[p[0]+.032*v,p[1]+.029*v,h+z*.117];
      const top=[block(start,-1,1),block(end,-1,1),block(end,1,1),block(start,1,1)];
      const bottom=top.map(([u,v])=>[u,v,h-.117]);
      face(m,...top,cast);
      for(let i=0;i<4;i++){
        const j=(i+1)%4;
        face(m,bottom[i],bottom[j],top[j],top[i],dark);
      }
      face(m,...bottom.reverse(),dark);
    }
    lathe(m,[X,Y,0],[[1.735,0],[1.735,.047,dark],[1.829,.072,cast],[2.556,.072,cast],
      [2.597,.082,bronze],[2.684,.082,bronze],[2.714,.069,edge],[2.714,.033,dark],[1.96,.033,dark]],8);
  }
  // 一根弯管接入立柱。沿弯头的切面逐圈放样，出口折回内壁，管口留真孔。
  function outlet(m,x,y){
    const [u,v,z]=pose(null).lip;
    const D=Math.hypot(u-x,v-y),a=(u-x)/D,b=(v-y)/D,r=.2,H=4.503;
    let prev,normal;
    function rim(d,h,radius,angle,c,smooth=false){
      const ca=Math.cos(angle),sa=Math.sin(angle);
      const N=circle(10).map(([i,j])=>[-b*i-a*sa*j,a*i-b*sa*j,ca*j]);
      const V=N.map(([A,B,C])=>[x+a*d+radius*A,y+b*d+radius*B,h+K*radius*C]);
      if(prev)for(let i=0;i<10;i++){
        const j=(i+1)%10;
        if(smooth){
          m.triN(prev[i],prev[j],V[j],normal[i],normal[j],N[j],c,c,c,metal);
          m.triN(prev[i],V[j],V[i],normal[i],N[j],N[i],c,c,c,metal);
        }else face(m,prev[i],prev[j],V[j],V[i],c);
      }
      normal=N;prev=V;
    }
    rim(.089,H+K*r,.106,0,dark);
    rim(.196,H+K*r,.106,0,dark,true);
    rim(.211,H+K*r,.116,0,bronze);
    rim(.245,H+K*r,.112,0,bronze,true);
    rim(.262,H+K*r,.073,0,edge);
    rim(D-r,H+K*r,.068,0,cast,true);
    for(let i=1;i<=5;i++){
      const t=i*Math.PI/10;
      rim(D-r+r*Math.sin(t),H+K*r*Math.cos(t),.068,-t,cast,true);
    }
    const down=(h,R,c,g)=>rim(D,h,R,-Math.PI/2,c,g);
    down(4.441,.068,dark,true);
    down(4.394,.093,jade);
    down(4.312,.093,bronze,true);
    down(z,.085,edge);
    down(z,.053,bronze);
    down(4.411,.053,'#2c4144');
    for(let i=0;i<10;i++)m.tri(prev[i],prev[(i+1)%10],[u,v,4.416],'#1f3739',metal);
  }
  function bowl(m,{u:x,v:y,r}){
    const n=14,ring=circle(n),base=r/.537;
    const oak=['#af7549','#a56844','#bc8656','#ab7249','#a36c48'];
    const path=[
      [.071,.414],[.154,.445,old],[.306,.46,null],
      [.321,.471,dark],[.413,.479,'#61706a'],[.433,.47,'#a38760'],
      [.981,.508,null],[.994,.519,dark],[1.092,.526,'#627772'],[1.117,.517,'#aa8a60'],
      [1.255,.528,null],[1.306,.519,'#c38c58'],[1.306,.476,'#ca9561'],[1.267,.463,old],[1.076,.451,'#68432f']
    ];
    const level=path.map(([z,R])=>ring.map(([c,s])=>[x+base*R*c,y+base*R*s,z]));
    const seam=(p,q)=>[p[0]+.033*(q[0]-p[0]),p[1]+.033*(q[1]-p[1]),p[2]];
    const up=[0,0,1],wet='#538181';
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      for(let k=1;k<level.length;k++){
        const a=level[k-1][i],b=level[k-1][j],c=level[k][j],d=level[k][i];
        if(k===1){face(m,a,b,c,d,old,wood);}
        else if(k>=3&&k<=5||k>=7&&k<=9){
          face(m,a,b,c,d,path[k][2]);
        }else{
          const p=seam(a,b),q=seam(d,c);
          face(m,a,p,q,d,'#69462f',wood);
          face(m,p,b,c,q,path[k][2]||oak[(i*3)%5],wood);
        }
      }
      const V=level.at(-1);
      m.triN([x,y,1.076],V[i],V[j],up,up,up,'#86b6b9',wet,wet,water);
      if(i%4)continue;
      // 两圈铁箍上的铆钉压在木板中线，钉帽与箍带共用同一侧斜面。
      const a=(i+.5)*Math.PI*2/n,A=Math.cos(a),B=Math.sin(a);
      for(const k of [3,7]){
        const p=level[k][i],q=level[k+1][j],h=(p[2]+q[2])/2;
        const stud=(v,z,d)=>[(p[0]+q[0])*.5-v*B+d*A,(p[1]+q[1])*.5+v*A+d*B,h+z*K];
        const hub=stud(0,0,.011);
        const V=circle(6).map(([c,s])=>stud(.014*c,.014*s,s*.002));
        for(let k=0;k<6;k++)m.tri(V[k],V[(k+1)%6],hub,bronze,metal);
      }
    }
  }
  function shell(m){
    const {TAP:t,trough}=P.FORT;
    column(m,t.u,t.v);
    outlet(m,t.u,t.v);
    bowl(m,trough);
  }
  // 磨光的木面略低于两端铜箍。指腹内侧每对环线之间还有一小段向内收的三角面。
  const handleRadius=.0422;
  function crank(m,{right}){
    const {u:x,v:y}=P.FORT.TAP,Y=y-.33;
    const ca=(x-right[0])/arm,sa=(right[2]-3.96)/(K*arm);
    const lever=t=>[x+t*ca,Y,3.96-t*K*sa];
    // 分开铸造两臂与轴套，销钉可贯穿轴孔。木柄前后都有收边，掌心留一段等径的旧木。
    strut(m,lever(-arm+.012),lever(-.061),.032,.046,.023,cast);
    strut(m,lever(.061),lever(.205),.045,.032,.023,cast);
    lathe(m,lever(0),[[-.033,.036],[-.033,.067,bronze],[-.025,.078,edge],
      [.029,.078,dark],[.033,.036,bronze],[-.033,.036,dark]],9,true);
    lathe(m,right,[[-.246,0],[-.246,.026,edge],[-.239,.042,bronze],[-.168,.042,dark],
      [-.162,.053,bronze],[-.144,.053,bronze],[-.132,handleRadius,old,wood],[.132,handleRadius,'#aa6a3e',wood],
      [.14,.051,old,wood],[.157,.051,bronze],[.165,.041,edge],[.165,0,old,wood]],9,true);

    // 短臂端沿圆弧走。活塞始终沿导套轴向移动，连杆两节销芯间距保持不变。
    const [u,,z]=lever(.218),X=x+.211,B=y-.247;
    const H=z-K*Math.sqrt(.288**2-(u-X)**2);
    lathe(m,[u,Y,z],[[-.044,0],[-.044,.032,edge],[-.031,.045,bronze],
      [.116,.045,dark],[.125,.036,bronze],[.125,0,edge]],8,true);
    lathe(m,[X,B,H],[[-.906,.024],[-.116,.024,'#b5aba0'],[-.093,.032,bronze],[0,.032,bronze]],8);
    strut(m,[u,B,z],[X,B,H],.022,.024,.019,bronze);
    lathe(m,[X,B,H],[[-.047,0],[-.047,.038,edge],[-.038,.048,bronze],
      [.039,.048,dark],[.046,.038,bronze],[.046,0,edge]],8,true);
  }
  function stream(m,h,{flow,lip:[x,y,z],cup}){
    if(flow<.004)return;
    const t=h.time,stop=Math.min(h.stopAt??1.45,1.36);
    const wet=h.liquid>.001;
    const waterline=cup[2]+.66*(wet?-.287+.206*Math.min(h.liquid,3):-.36);
    // 初来的水先越过杯缘再落到水面。提前松手时，最后一小段随重力离开管口。
    const bottom=z-(z-waterline+(wet?.015:.001))*ease(.48,.558,t);
    const top=z+.047-(z-waterline)*ease(stop-.041,stop,t);
    // 出水越往下越细，微小波峰从嘴沿传向杯心。反光只留在水柱的窄边。
    const r=.0256*Math.sqrt(flow),ring=circle(8);
    let last;
    for(let k=0;k<=6;k++){
      const f=k/6,d=f*(top-bottom),h=top-d,wave=d*12.7-t*29;
      const e=.0026*Math.sin(Math.PI*f),u=x+e*Math.cos(wave*.72),v=y+e*Math.sin(wave*.72);
      const R=r*(1+.064*Math.sin(wave))/(1+4*d)**.25;
      const strip=ring.map(([a,b],i)=>{
        const c=((i===4||i===7) ? .47 : .12)+.087*Math.sin(wave+i*1.55);
        return {p:[u+a*R,v+b*R,h],n:[a,b,0],c:[.226+c,.507+c*.73,.574+c*.68]};
      });
      if(last)for(let i=0;i<8;i++){
        const j=(i+1)%8,A=last[i],B=strip[i],C=strip[j],D=last[j];
        m.triN(A.p,B.p,C.p,A.n,B.n,C.n,A.c,B.c,C.c,water);
        m.triN(A.p,C.p,D.p,A.n,C.n,D.n,A.c,C.c,D.c,water);
        if(k===6)m.tri(C.p,B.p,[x,y,bottom],B.c,water);
      }
      last=strip;
    }
    if(t<.558||!wet)return;
    const f=((t-.558)*4.71)%1,R=.038+.05*f,w=.006*Math.sin(f*Math.PI)*flow;
    if(w<.0004)return;
    const V=circle(12).map(([a,b])=>[-1,0,1].map(k=>[x+a*(R+k*w),y+b*(R+k*w),waterline+(k?-.001:2*w)]));
    for(let i=0;i<12;i++){
      const j=(i+1)%12;
      for(let k=0;k<2;k++)face(m,V[i][k],V[i][k+1],V[j][k+1],V[j][k],k?'#76b4c3':'#acd3ce',water);
    }
  }
  function motion(m,h){
    const q=pose(h);
    crank(m,q);
    if(q.flow)stream(m,h,q);
  }
  P.PIER_PUMP=Object.freeze({pose,shell,motion,handleRadius});
  (P.geometryModules||={}).pierPump=loadPierPump;
})();
