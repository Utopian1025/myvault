// 雾林第一座住屋。位置相对东侧岩棚的屋心，局部地面为 0，面向西侧来路。
// 同一根有落差的竹槽从迎风网一直通到缸口。小屋本身不写存档或推进采露人的日程。
(function loadDewHouse(){
  'use strict';
  const P=window.PP,{MAT:M,hex}=P.g3;
  const {sin,cos,abs,max,min,hypot,PI,pow,floor}=Math,K=2.83/1.155,T=PI*2;
  const dark='#503e38',beam='#765341',cedar='#916449',fir='#ac8057',pine='#ba9367',
    brass='#c3955f',iron='#564946',patina='#54807a',clay='#a95e47',linen='#e0c79a',milk='#e0cba5',
    shadow='#575454',sap='#728459',leaf='#889755',blue='#56727b',rose='#a35549',jade='#7fa392';
  const sides=[-1,1];
  const clamp=f=>max(0,min(1,f)),mix=(a,b,t)=>a+(b-a)*t,frac=n=>n-floor(n);
  const noise=k=>frac(sin(k*71.191+17.35)*21651.77);
  const shade=(c,k)=>(typeof c==='string'?hex(c):c).map(v=>v*k);
  const unit=(x,y,z)=>{const t=hypot(x,y,z)||1;return [x/t,y/t,z/t];};
  const lerp=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
  const offset=(p,x=0,y=0,z=0)=>[p[0]+x,p[1]+y,p[2]+z];
  const world=p=>{const h=P.RAVINE.home;return offset(p,h.x,h.y,h.z);};
  const rod=(m,a,b,r,c=beam,mat=M.plank,n=6,R=r)=>m.stem(a,b,r,R,c,mat,n);
  function line(m,points,r,c,mat=M.plank,n=5){
    for(let i=1;i<points.length;i++)rod(m,points[i-1],points[i],r,c,mat,n);
  }
  function arc(m,at,N,r,c,mat,n){
    let p=at(0);
    for(let i=1;i<=N;i++){const q=at(i/N);rod(m,p,q,r,c,mat,n);p=q;}
  }
  // 同一截面绕轴延伸，木梁和绞盘的两个切口都封端。斜撑截面按世界比例计算。
  function shaft(m,a,b,w,h,c,mat=M.plank,n=8,end=1){
    const [x,y,z]=unit(b[0]-a[0],b[1]-a[1],(b[2]-a[2])/K);
    const [u,v]=abs(z)>.999?[1,0]:unit(-y,x,0),A=[],B=[];
    for(let i=0;i<n;i++){
      const t=T*(i+.5)/n,U=w*cos(t),V=h*sin(t),dx=U*u-z*v*V,dy=U*v+z*u*V,dz=K*(x*v-y*u)*V;
      A.push(offset(a,dx,dy,dz));B.push(offset(b,dx*end,dy*end,dz*end));
    }
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      m.quad(A[i],A[j],B[j],B[i],c,mat);
      if(i>0&&j)m.tri(A[0],A[j],A[i],c,mat).tri(B[0],B[i],B[j],c,mat);
    }
  }
  // 陶坯剖面由足往外拉到口沿，再折回内壁。转角处的折光保留，圆周连续。
  function turn(m,x,y,rows,c,mat=M.flat,n=16,stretch=1){
    let prev;
    for(let k=0;k<rows.length;k++){
      const [z,r,tone,kind]=rows[k],Q=[];
      for(let j=0;j<n;j++){const a=j*T/n;Q.push([x+r*cos(a),y+stretch*r*sin(a),z]);}
      if(k){
        const [z0,r0]=rows[k-1],N=[],h=z-z0,w=(r0-r)*K;
        for(let j=0;j<n;j++){const a=T*j/n;N.push(unit(h*cos(a),h*sin(a)/stretch,w));}
        for(let i=0;i<n;i++){
          const j=(i+1)%n,b=tone||c,g=kind??mat;
          if(r0)m.triN(prev[i],prev[j],Q[j],N[i],N[j],N[j],b,b,b,g);
          if(r)m.triN(prev[i],Q[j],Q[i],N[i],N[j],N[i],b,b,b,g);
        }
      }
      prev=Q;
    }
  }
  // 叶尖回翘，主脉是一条有棱的折线。用一丛叶片的位置和朝向表明哪里有水。
  function sprig(m,p,r,k,flat=false,count=8){
    for(let i=0;i<count;i++){
      const a=i*2.4+k,u=cos(a),v=sin(a),l=r*(.54+.49*noise(k+i)),w=l*(.135+noise(i-k)*.096),
        h=K*l*(flat?.39:.84+.35*noise(i*41+k)),q=offset(p,u*l*.44,v*l*.44,h*.82),
        b=offset(q,-v*w,u*w,-h*.173),c=offset(q,v*w,-u*w,-h*.173),
        d=offset(p,u*l,v*l,h*(.24+.86*noise(71*i+k))),
        col=[leaf,'#718152',sap,'#9aa466','#63815e'][i%5];
      m.tri(p,q,b,shade(col,.88),M.leaf).tri(p,c,q,shade(col,.71),M.leaf);
      m.tri(b,q,d,shade(col,1.14),M.leaf).tri(c,d,q,col,M.leaf);
    }
  }
  function pendant(m,x,y,h,s,to){
    // 竹篾笼罩住发光的琥珀色小胆，索子一端实扣在梁底。
    const z=a=>h+a*s;
    if(to>z(1))rod(m,[x,y,z(.95)],[x,y,to],.015*s,dark,M.cloth,4);
    const begin=m.p.length;
    turn(m,x,y,[[z(-.85),0],[z(-.78),.161],[z(-.57),.19,brass],[z(-.48),.176],
      [z(-.1),.236,x<0?'#ecab6d':'#a7784c',x<0?M.glow:M.flat],[z(.4),.216,x<0?'#ffda8d':'#c1935e',x<0?M.glow:M.flat],[z(.46),.26,brass],
      [z(.62),.247],[z(.88),.094,patina],[z(.99),0]].map(([h,r,c,mat])=>[h,r*s,c,mat]),iron,M.metal,10);
    for(let i=0;i<5;i++){
      const a=T*i/5,p=(r,k)=>[x+r*s*cos(a),y+r*s*sin(a),z(k)];
      line(m,[p(.17,-.7),p(.25,-.1),p(.235,.55),p(.084,.86)],.017*s,beam,M.metal,4);
    }
    hangingScale(m,begin,h,.966);
  }

  // 木瓦顺弧面铺开。背崖的东端低，朝西的额头微微探出，给门楣留一面采光窗。

  const warp=x=>clamp((x+4.63)/8.46);
  const ridgeAt=x=>-1.108+.371*warp(x)+.16*sin(1.13+x*.768);
  const outerAt=(x,d)=>d<0?-4.181+.051*sin(x*.814):4.79+.871*warp(x)+.331*sin(1.433+.783*x);
  const frontAt=t=>-4.684+(t<0?1.011*t*t:.413*sin(t*5.81)-.279*t);
  const nose=y=>frontAt((y+1.238)/(y< -1.238?2.934:6.013)),tail=3.746;
  const roof=(x,y)=>{
    const f=warp(x),a=ridgeAt(x),b=outerAt(x,y<a?-1:1),t=clamp((y-a)/(b-a));
    const crest=13.131-1.62*f+.258*sin(7.1*f+.122),
      eave=(y<a?8.031:7.317)+.173*cos(.921*x+1.237)+.192*sin(.672*x+.578*y);
    return mix(eave,crest,pow(1-t**1.452,1.765))+.228*t**8;
  };
  const tilePoint=(a,r,h=0)=>{
    const t=r/4.184,x=mix(frontAt(t),tail,a),y=mix(ridgeAt(x),outerAt(x,t<0?-1:1),abs(t));
    return [x,y,roof(x,y)+h];
  };
  // 不是贴在瓦上的玻璃。拿掉南坡两格望板，补进能掀起的圆角旧木框和破损后重嵌的小片。
  function hatch(m){
    const p=(a,b,h=0)=>tilePoint(.387+.226*a,4.184*(.187+.326*b),h);
    const upr=(a,b,z=0)=>offsetZ(p(a,b,.311+z),.58*b);
    const beamEdge=(A,B,r,h,c)=>shaft(m,A,B,r,h,c,M.plank,5);
    for(const q of [0,1]){
      for(let j=0;j<7;j++){
        const a=j/7,b=a+1/7;
        const left=(t,h=0)=>p(q,t,h),edge=(t,h=0)=>p(t,q,h);
        for(const f of [left,edge]){
          beamEdge(f(a,.157),f(b,.157),.092,.113,beam);
          m.quad(f(a,-.159),f(a,.192),f(b,.192),f(b,-.159),dark,M.plank);
        }
        beamEdge(upr(q,a),upr(q,b),.077,.084,cedar);
      }
      beamEdge(upr(0,q),upr(1,q),.079,.076,fir);
      rod(m,p(q,.769,.21),upr(q,.792),.025,brass,M.metal);
    }
    for(let i=0;i<4;i++)for(let j=0;j<3;j++){
      const a=i/4,b=(i+1)/4,u=j/3,v=(j+1)/3;
      const A=upr(a,u),B=upr(b,u),C=upr(b,v),D=upr(a,v);
      m.quad(A,B,C,D,i===2&&j===0?'#cead85':i%2?'#718e8f':'#698497',M.glass);
      rod(m,A,B,.033,patina,M.metal);
      rod(m,B,C,.031,patina,M.metal);
      if(i===2&&j===0)rod(m,A,C,.021,brass,M.metal);
    }
    for(const j of [0,1])rod(m,p(.201+j*.583,-.033,.202),upr(.201+j*.583,.059),.053,iron,M.metal);
    // 在开合边的下半区留一道通风缝，光能落到工作席。
    for(const [a,b] of [[.06,.297],[.71,.954]])line(m,[upr(a,1),p((a+b)/2,1,.216),upr(b,1)],.028,patina,M.metal,5);
  }
  function shingle(m,side,row,index,count){
    const k=row*471+index*16+side,offset=(row&1)?.48:0,
      a=max(0,(index-offset)/count),b=min(1,(index+1-offset)/count),
      y0=4.179*row/10,y1=4.179*(row+1)/10+.018*noise(k),w=b-a,
      tint=shade(['#536e70','#465f67','#6f8179','#5f7272','#50686a','#5b7177'][floor(6*noise(k+10))],
        1.018-.075*row/10+.028*sin(index/4+row)),
      p=(u,y,h=0)=>tilePoint(a+w*u,side*y,h),
      A=p(.006,y0-.04,.036),B=p(.994,y0-.04,.036),
      C=p(.994,y1-.061,.168),D=p(.828,y1+.019,.172),
      E=p(.44,y1+.031+.036*noise(k+1),.155),F=p(.11,y1+.004,.174),G=p(.006,y1-.075,.167),
      mid=p(.5,(y1+y0)*.5,.151),edges=[A,B,C,D,E,F,G],low=shade(tint,.65);
    // 四段弯曲的瓦当有厚度，檐下看不到悬空的单面弧。
    for(let j=0;j<7;j++){
      const q=edges[j],r=edges[(j+1)%7];
      if(side>0)m.tri(mid,q,r,tint,M.flat);else m.tri(mid,r,q,tint,M.flat);
      if(j>=2&&j<6)m.quad(q,r,offsetZ(r,-.148),offsetZ(q,-.148),j===4?shade(tint,.88):low,M.flat);
    }
  }
  const offsetZ=(p,h)=>[p[0],p[1],p[2]+h];
  function capRoof(m){
    for(const d of sides){
      for(let j=0;j<10;j++){
        const y=d*4.184*j/10,b=d*4.184*(j+1)/10;
        for(let i=0;i<10;i++){
          if(d>0&&j>=2&&j<5&&i>=4&&i<=5)continue;
          const at=(a,k)=>tilePoint((i+a)/10,k,-.028),
            p=at(0,y),q=at(1,y),r=at(1,b),s=at(0,b);
          m.quad(p,q,r,s,shade(beam,.76+.08*noise(i*82+j)),M.plank);
          if(j===9)m.quad(s,r,offsetZ(r,-.312),offsetZ(s,-.312),dark,M.plank);
        }
        const n=d===1&&j>=2&&j<5?20:18-(j>6?1:0);
        for(let i=0;i<n+(j&1);i++){
          if(d>0&&j>=2&&j<5&&i>=8&&i<=11+(j&1))continue;
          shingle(m,d,j,i,n);
        }
      }
      for(const f of [0,1]){
        const p=(t,z)=>tilePoint(f,4.184*t*d,z);
        for(let i=0;i<18;i++){
          m.quad(p(i/18,.171),p((i+1)/18,.171),p((i+1)/18,-.462),p(i/18,-.462),cedar,M.plank);
        }
        arc(m,t=>p(t,-.341),18,.097,dark,M.plank,6);
        arc(m,t=>p(t,.143),18,.069,patina,M.metal,5);
        if(!f)arc(m,t=>offset(p(t,-.112),-.021),18,.032,pine,M.plank,5);
      }
      // 端部回卷的檐口和露出瓦底的短椽。木料的粗端都在墙上。
      const edge=t=>tilePoint(t,4.173*d,-.301);
      arc(m,edge,7,.124,beam,M.plank,6);
      for(let i=0;i<10;i++){
        const x=-3.31+i*.746;
        shaft(m,[x,d*3.32,roof(x,d*3.32)-.381],[x,outerAt(x,d),roof(x,outerAt(x,d))-.368],
          .099,.108,cedar,M.plank,4,.82);
      }
    }
    for(const x of [-3.30,-1.15,1.1,3.25]){
      const u=t=>[x,mix(-3.57,3.57,t),roof(x,mix(-3.57,3.57,t))-.33];
      for(let i=0;i<18;i++)shaft(m,u(i/18),u((i+1)/18),.104,.184,beam,M.plank,4);
    }
    hatch(m);
    const ridge=t=>tilePoint(t,0,.132);
    for(let i=0;i<11;i++){
      const a=ridge(i/11),b=ridge((i+1)/11);
      shaft(m,a,b,.191,.143,i%4?patina:'#6b8a80',M.metal);
      shaft(m,lerp(a,b,.02),lerp(a,b,.054),.203,.155,brass,M.metal);
    }
  }

  // 四面墙的横向、挑出量、高度。明窗两侧都是真实墙厚，坐在床上能望见山壁。
  const face=(i,a,d,z)=>i<2?[(i?1:-1)*(3.3+d),a,z]:[a,(i===2?-1:1)*(3.61+d),z];
  function wall(m,i){
    const p=(a,d,z)=>face(i,a,d,z),
      panel=(a,b,z,h,d,w,c,mat=M.plank)=>{
        const A=p(a,d,z),B=p(b,w,h);
        m.box(min(A[0],B[0]),min(A[1],B[1]),z,max(A[0],B[0]),max(A[1],B[1]),h,c,mat);
      },
      timber=(a,z,b,h,d,w,c)=>shaft(m,p(a,d,z),p(b,d,h),w,w,c,M.plank,4),
      span=i<2?3.61:3.3,co=shade(milk,[1.03,.97,.94,1][i]);
    function shoe(a,b){
      panel(a,b,-.18,1.233,-.127,.084,shadow,M.rock);
      panel(a,b,1.212,1.495,-.135,.16,beam);
      // 两皮错缝的石脚。上层有细小倒角，下层吸水更深。
      const n=Math.round((b-a)/.67);
      for(let l=0;l<2;l++)for(let j=0;j<n+l;j++){
        const k=i*537+j*11+l*787,
          seam=t=>max(a,min(b,mix(a,b,(t-l*.46+.16*(noise(t+i)-.5))/n))),
          x=j===0?a:seam(j)+.006,y=j===n+l-1?b:seam(j+1)-.006,
          z=l?.628:-.14,h=l?1.244:.59+.027*noise(k+23),
          c=shade(l?'#9c9380':'#666961',.85+.24*noise(k)),s=.141+.061*noise(k+57),
          row=(d,u,w,r)=>[p(x+r,d,u),p(y-.63*r,d,u),p(y-.41*r,d,w),p(x+.47*r,d,w)],
          A=row(.078,z,h,0),B=row(s,z+.082,h-.048,.059);
        m.quad(...B,c,M.rock);
        for(let u=0;u<4;u++)m.quad(A[u],A[(u+1)%4],B[(u+1)%4],B[u],shade(c,u===2?1.14:.87),M.rock);
      }
    }
    const top=a=>roof(...p(a,0,0).slice(0,2))-.079;
    function plaster(a,b,z,h){
      if(h){panel(a,b,z,h,-.104,.086,co,M.plaster);return;}
      const n=max(2,Math.ceil((b-a)*4));
      for(let j=0;j<n;j++){
        const q=mix(a,b,j/n),r=mix(a,b,(j+1)/n);
        for(const d of [-.104,.086]){
          const low=u=>typeof z==='number'?z:z(u);
          const swap=(d>0)===(i===0||i===3);
          const x=swap?r:q,y=swap?q:r;
          m.quad(p(x,d,low(x)),p(y,d,low(y)),p(y,d,top(y)),p(x,d,top(x)),co,M.plaster);
        }
      }
    }
    if(i===0){
      // 门楣有宽阔净空。弧上透光扇用一片一片琥珀与灰蓝旧玻璃镶成。
      const lift=a=>8.23+2.835*Math.sqrt(max(0,1-(a/1.58)**2));
      for(const d of sides){
        const a=min(d*1.58,d*span),b=max(d*1.58,d*span);
        shoe(a,b);plaster(a,b,1.49);
        panel(a,b,7.15,7.41,-.15,.147,beam);
        panel(d*1.581-.13,d*1.581+.13,0,8.359,-.182,.189,dark);
        panel(d*1.581-.089,d*1.581+.089,.3,8.191,.184,.225,fir);
        timber(d*1.565,5.61,d*3.17,7.86,-.124,.13,beam);
      }
      plaster(-1.58,1.58,lift);
      panel(-1.614,1.614,7.932,8.312,-.182,.215,dark);
      const fan=(t,s=1,u=0)=>p(1.58*cos(PI*t)*s,u,8.23+2.835*sin(PI*t)*s);
      for(let j=0;j<20;j++){
        const a=j/20,b=(j+1)/20;
        m.tri(p(0,0,8.23),fan(a),fan(b),j%4<2?'#ceaa76':'#8bb2a8',M.glass);
        if(!(j%2))rod(m,p(0,.023,8.23),fan(a,1,.023),.023,iron,M.metal);
      }
      for(const d of [-.12,.14])arc(m,t=>fan(t,1,d),20,.134,cedar,M.plank,6);
      for(const r of [.483,.534,.843])arc(m,t=>fan(t,r,.024),18,.022,brass,M.metal,4);
      // 圆润的下沿随门框落在立柱上，左右两角的木托都在肩膀以上。
      for(const d of sides){
        const rib=t=>p(d*(.68+.79*sin(t*1.535)),.038,6.42+1.598*cos(t*1.535));
        for(let j=0;j<7;j++)shaft(m,rib(j/7),rib((j+1)/7),.128,.112,cedar,M.plank,5);
      }
    }else if(i===1){
      shoe(-span,span);plaster(-span,span,1.49);
      for(const d of sides){
        timber(3.28*d,5.06,1.733*d,7.61,-.131,.136,cedar);
        panel(1.618*d-.073,1.618*d+.073,.22,roof(3.286,1.618*d)-.43,-.166,.128,beam);
      }
      panel(-span,span,7.27,7.61,-.191,.177,dark);
    }else{
      const a=i===2?-2.477:-.437,b=i===2?.14:2.546;
      shoe(-span,span);plaster(-span,a,1.49);plaster(b,span,1.49);
      plaster(a,b,1.49,3.05);plaster(a,b,6.645);
      panel(a-.15,b+.15,2.874,3.149,-.231,.247,cedar);
      panel(a-.12,b+.12,6.437,6.751,-.157,.175,beam);
      for(let j=0;j<=4;j++){
        const t=mix(a,b,j/4),w=!(j%4)?.088:.039;
        panel(t-w,t+w,3,6.713,-.145,.145,beam);
        if(!j)continue;
        const q=mix(a,b,(j-1)/4);
        m.quad(p(q,.011,5.572),p(t,.011,5.572),p(t,.011,6.435),p(q,.011,6.435),j%2?blue:jade,M.glass);
        line(m,[p(q,.043,5.633),p((q+t)/2,.043,6.37),p(t,.043,5.633)],.021,cedar,M.plank,4);
      }
      panel(a,b,5.494,5.685,-.12,.127,cedar);
      panel(-span,span,7.041,7.6,-.14,.14,beam);
      for(const d of sides){
        const t=d===1?b:a,f=d*3.184;
        if(abs(t-f)>.966)for(const j of [-.097,.102])timber(t,6.8,f,3.096,j,.128,cedar);
      }
    }
    // 常滴水的踢脚朝墙底褪色。留下几小块从木柱阴面往上爬的地衣。
    for(let j=0;j<23;j++){
      const k=i*155+j*7,a=(noise(k)-.5)*(2*span-.244);
      if(!i&&abs(a)<1.767)continue;
      const h=1.494+.846*noise(k+1),b=.021+.086*noise(k+2);
      m.tri(p(a-b,.089,1.48),p(a+b,.089,1.48),p(a-b*.21,.089,h),'#b2a178',M.plaster);
    }
  }
  function foundation(m){
    // 踩实的木地板只做少量视觉抬高，真正脚高与岩台相同。
    for(let i=0;i<16;i++){
      const a=-3.561+i*.445,y=a+.439;
      for(let j=0;j<3;j++){
        const start=k=>k===0?-3.323:k===3?3.307:-3.323+2.21*k+.893*(noise(i*19+k*37)-.5);
        const x=start(j),u=start(j+1)-.005,h=.029+.005*noise(i),
          c=shade(i===6||i===9?'#a37956':'#946f54',.917+.143*noise(i*31+j));
        m.box(x,a,-.097,u,y,h,c,M.plank);
        if(i%5!==2){
          const t=.097+.184*noise(i*5+j),p=y-.082-.273*noise(i*3);
          m.tri([x+.031,p-.007,h+.003],[x+t,p-.019,h+.003],[x+.033,p+.011,h+.003],shade(c,.727),M.plank);
        }
        if(i>4&&i<10&&j===0){
          // 门边磨白的几根边丝只落在原木面上。
          for(let k=0;k<6;k++){
            const q=x+.071+.582*noise(31*k+i),r=a+.064+.285*noise(k-i*6);
            m.tri([q,r,h+.003],[q+.184+.374*noise(18*i+k),r-.012,h+.003],[q+.092,r+.023,h+.003],shade(c,1.147),M.plank);
          }
        }
      }
    }
    for(const x of sides)for(const y of sides){
      const q=[x*3.286,y*3.585,.037],top=roof(...q.slice(0,2))-.358;
      shaft(m,q,[q[0],q[1],top],.249,.248,beam,M.plank,8,.876);
      for(const [z,h,r,c] of [[-.101,1.024,.299,shadow],[1.01,1.29,.269,cedar],
        [1.29,1.437,.245,iron],[6.63,6.858,.243,iron],[6.858,7.22,.275,cedar]]){
        shaft(m,[q[0],q[1],z],[q[0],q[1],h],r,r,c,h<1.2?M.rock:M.plank);
      }
    }
    for(let i=0;i<4;i++)wall(m,i);
  }

  // 折到墙边的百叶门。厚门枢、门背的斜拉和内外两块包角都能从入口侧看到。
  function porch(m){
    const p=(a,d,z)=>face(0,a,d,z);
    for(const d of sides){
      const at=(t,h,u=0)=>p(d*(1.562+1.457*t),.313+.177*t+u,h);
      for(let i=0;i<6;i++){
        const x=i/6,y=(i+1)/6-.004,h=(d>0?6.764:7.51)-.28*(1-y)**4-.393*y*y-.046*noise(i),
          c=shade(d>0?(i===4?fir:'#80604b'):'#83584b',.866+.257*noise(i+71*d));
        const A=at(x,.192),B=at(y,.192),C=at(y,h),D=at(x,h);
        m.quad(A,B,C,D,c,M.plank).quad(B,at(y,.192,-.068),at(y,h,-.068),C,dark,M.plank);
        m.quad(C,at(y,h,-.068),at(x,h,-.068),D,beam,M.plank);
        if(i===0)m.quad(A,D,at(x,h,-.068),at(x,.192,-.068),dark,M.plank);
      }
      shaft(m,at(.052,1.048,.053),at(.956,5.944,.053),.104,.096,cedar,M.plank,4);
      for(const z of [.89,6.105]){
        shaft(m,at(.015,z,.054),at(.995,z,.054),.11,.124,dark,M.plank,4);
        shaft(m,at(.013,z,.131),at(.662,z,.131),.041,.063,iron,M.metal,6,.74);
        for(const t of [.133,.47,.864])m.ball(...at(t,z,.178),.043,.111,brass,M.metal,3,6);
        shaft(m,p(d*1.557,.247,z-.346),p(d*1.557,.247,z+.346),.092,.092,iron,M.metal);
      }
      arc(m,t=>at(.83+.067*cos(T*t),3.548+.329*sin(T*t),.173),10,.022,brass,M.metal,4);
      rod(m,at(.83,3.812,.025),at(.83,3.812,.203),.048,iron,M.metal);
      for(let j=0;j<4;j++){
        const y=d*(1.793+.38*j);
        // 夹在湿砖缝里的蕨丛和小苔块，门洞中央留出完整宽度。
        sprig(m,[-3.779-.125*noise(j+61*d),y,.022],.221+(j===3?.173:.339)*noise(j+137*d),d*34+j);
        m.blob(-3.714,y,.061,.224,.224,sap,M.moss,j+13*d,3,6);
      }
    }
    // 用来认门的旧染帘边，每一片垂度和褪色量略有区别。
    const t=(s,k)=>p(-1.416+s*2.832,.344+.035*cos(24*s)+k*.061,8.248-k);
    for(let j=0;j<5;j++){
      const at=(u,w)=>t((j+.021+u*.958)/5,w*(.564-.079*abs(j-2)+.087*sin(PI*u)));
      for(let i=0;i<4;i++){
        const a=i/4,b=(i+1)/4,c=j===2?rose:blue;
        m.quad(at(a,0),at(b,0),at(b,.822),at(a,.822),c,M.cloth);
        m.quad(at(a,.822),at(b,.822),at(b,.91),at(a,.91),linen,M.cloth);
        m.quad(at(a,.91),at(b,.91),at(b,1),at(a,1),shade(c,.86),M.cloth);
      }
    }
    shaft(m,p(-1.56,.347,8.235),p(1.56,.347,8.235),.058,.062,pine);
    for(const y of [-2.068]){
      const x=nose(y)-.076;
      shaft(m,[x,y,roof(x,y)-.47],[-3.225,y,roof(x,y)-.71],.082,.141,cedar,M.plank,5);
      pendant(m,x,y,7.149,.89,roof(x,y)-.455);
    }
  }

  // 伊芙用短绳带动压杆。迎风面向谷口，织物上缘略松，下缘正落在竹槽的两唇之间。
  const intake=[[-6.037,-5.304,8.54],[-3.683,-4.544,8.337]];
  const run=[intake[1],[-2.773,-4.51,8.211],[-2.773,-4.51,7.86],[-2.773,2.77,7.47],
    [-1.169,3.087,7.363],[-1.169,3.087,4.01]];
  const handle=[-4.982,-4.176,3.617];
  function thread(u,v){
    const p=lerp(intake[0],intake[1],u),s=sin(PI*u),t=sin(PI*v);
    return offset(p,.029*s*t,-.176*s*t,.084+v*(4.152+.171*u)-.277*s*v);
  }
  function bamboo(m,a,b,r,open=false){
    const count=max(1,Math.round(hypot(a[0]-b[0],a[1]-b[1],(a[2]-b[2])/K)/.682));
    if(open){
      const [u,v]=unit(b[1]-a[1],a[0]-b[0],0);
      const wall=(p,t,h)=>offset(p,u*t*r,v*t*r,h*r*K);
      for(const d of sides){
        const p=(z,f)=>wall(z,d*(f?.51:1),f?-.613:.916);
        m.quad(p(a,0),p(b,0),p(b,1),p(a,1),pine,M.plank);
        rod(m,p(a,0),p(b,0),.019,cedar,M.plank,5);
      }
      m.quad(wall(a,-.51,-.613),wall(a,.51,-.613),wall(b,.51,-.613),wall(b,-.51,-.613),beam,M.plank);
    }else shaft(m,a,b,r,r,'#a68452',M.plank,9);
    for(let i=0;i<count;i++){
      const f=i/count;
      if(!open)shaft(m,lerp(a,b,f),lerp(a,b,f+.049/count),r*1.173,r*1.173,cedar,M.plank,9);
      else {
        const p=lerp(a,b,f),[u,v]=unit(b[1]-a[1],a[0]-b[0],0);
        arc(m,t=>offset(p,u*r*sin(T*(t-.5)*.521),v*r*sin(T*(t-.5)*.521),-r*K*cos(T*(t-.5)*.521)),6,.016,dark,M.cloth,4);
      }
    }
  }
  function joint(m,p,r=.094){m.ball(...p,r,r*K,brass,M.metal,3,7);}
  function loom(m){
    m.pk(451);
    for(let i=0;i<2;i++){
      const p=intake[i],d=i?1:-1,q=[p[0]+d*.024,p[1]-.034,0],top=offset(q,0,.046,13.222+.119*i);
      shaft(m,offset(q,0,0,-.122),top,.113,.108,cedar,M.plank,9,.789);
      shaft(m,offset(q,0,0,-.163),offset(q,0,0,.742),.225,.207,shadow,M.rock,7,.64);
      shaft(m,offset(top,0,0,-.241),offset(top,0,0,.102),.117,.111,patina,M.metal,7,.765);
      for(const h of [.87,1.047,8.126,8.319,12.605,12.714]){
        shaft(m,offset(q,0,.025,h),offset(q,0,.025,h+.096),.124,.124,h<5?iron:pine,M.cloth,7);
      }
      shaft(m,offset(q,-.012,.564,-.061),offset(q,0,0,6.233),.064,.068,beam,M.plank,6);
      const rock=offset(q,-.037,.544,.147);
      m.blob(...rock,.188,.316,'#777468',M.rock,i+7,3,7);
      sprig(m,offset(rock,.083,.049,.053),.337,137*i+4);
    }
    bamboo(m,intake[0],intake[1],.106,true);
    for(let i=1;i<run.length;i++){
      bamboo(m,run[i-1],run[i],.067);
      joint(m,run[i-1],i===1?.116:.091);
    }
    // 门上的长槽用两只钩件托在楣背。入墙口和落缸口各有一段铜箍。
    for(const y of [-3.593,-1.625,1.625,2.634]){
      const p=lerp(run[2],run[3],(y-run[2][1])/(run[3][1]-run[2][1]));
      line(m,[offset(p,-.406,0,.404),offset(p,-.189,0,-.224),offset(p,.083,0,-.243),offset(p,.081,0,.087)],.034,iron,M.metal,5);
      rod(m,offset(p,-.102),offset(p,-.391),.06,brass,M.metal,6);
    }
    for(const h of [4.09,4.311,7.201])shaft(m,[-1.169,3.087,h-.047],[-1.169,3.087,h+.051],.092,.092,brass,M.metal);
    shaft(m,[-1.169,3.087,3.729],[-1.169,3.087,4.136],.049,.097,patina,M.metal,10,1.36);
    // 开放菱形穿线，保留真实网孔和叶影。雾珠从同一排交点取位置。
    for(const j of [0,.951,1])arc(m,t=>thread(t,j),14,j===.951?.015:.033,j===1?cedar:linen,M.cloth);
    for(const i of [0,1])rod(m,thread(i,0),thread(i,1),.041,pine,M.cloth);
    // 牵绳从两头穿过小滑轮，汇入腰高的收绳轴，不必踮脚去够湿网。
    const post=[handle[0],handle[1]-.437,0],top=offset(post,0,0,7.984),
      axle=offset(post,0,.031,3.611);
    shaft(m,offset(post,0,0,-.052),top,.105,.11,beam,M.plank,8,.818);
    shaft(m,offset(post,0,0,-.087),offset(post,0,0,.552),.234,.24,shadow,M.rock);
    for(const d of sides){
      const a=thread(d===1?.954:.046,.036),b=offset(top,.085*d,0,-.261);
      line(m,[a,b,offset(axle,.085*d,0,.127)],.015,linen,M.cloth,4);
    }
    shaft(m,offset(top,0,-.301,-.205),offset(top,0,.146,-.205),.101,.111,brass,M.metal);
    const hub=offset(axle,0,.242);
    rod(m,offset(axle,0,-.129),offset(hub,0,.074),.078,dark,M.metal,8);
    arc(m,t=>offset(hub,.326*cos(t*T),0,.326*K*sin(t*T)),16,.055,cedar,M.plank,6);
    shaft(m,hub,handle,.086,.086,brass,M.metal);
    m.pk(0);
  }

  const jar=[-1.35,3.004],spill=[[-1.35,3.329,3.339],[-1.35,3.993,3.096],[.529,3.993,2.918],
    [.529,6.486,2.583],[-.334,6.486,2.412]];
  const cup=[jar[0]-.541,jar[1]-.251,2.77];
  const waterDepth=state=>.396+2.941*clamp(state?.fill||0);
  const surface=state=>world([jar[0],jar[1],waterDepth(state)]);
  const opening=state=>offset(surface(state),-.04,-.169);
  function vessel(m){
    m.pk(452);
    const [x,y]=jar,
      pos=(a,r,h)=>[x+r*cos(a),y+r*sin(a),h],
      skirt='#875347',glaze='#537d79',mist='#dae1be';
    // 厚壁向内收成量筒，水位与实际存量等比；宽肩和两道釉变留在外侧。
    turn(m,x,y,[[.042,.337],[.145,.368,skirt],[.249,.353,clay],[.421,.373,skirt],
      [.987,.438,clay],[1.127,.451,skirt],[1.181,.454,linen],[1.31,.468,patina],
      [1.788,.485,glaze],[2.176,.482,glaze],[2.614,.461,patina],[2.79,.437,mist],
      [2.859,.439,glaze],[3.022,.399,jade],[3.127,.373,glaze],[3.261,.37,skirt],
      [3.282,.391,brass],[3.368,.401,glaze],[3.49,.398,patina],[3.532,.369,jade],
      [3.51,.337,mist],[3.313,.334,shadow],[.391,.334,'#66564c'],[.391,0,'#58463e']],clay,M.flat,26);
    // 釉下手绘潮线。白釉在两侧手耳附近收住。
    for(let i=0;i<24;i++){
      const a=PI+PI*i/24,b=a+PI/24;
      const u=t=>pos(t,.489,1.933+.15*cos(t*6)+.051*cos(t*12));
      m.quad(u(a),u(b),offsetZ(u(b),.066),offsetZ(u(a),.058),mist,M.flat);
    }
    for(const d of sides){
      arc(m,t=>[x+d*(.389+.163*sin(t*PI)),y,3.044-.651*t],9,.044,clay,M.flat,6);
      m.ball(x+d*.448,y,2.511,.062,.128,skirt,M.flat,3,6);
    }
    // 后半扇竹盖固定管口，前扇转到左边。靠近时能从前缘看到露水和软木浮子。
    const R=.372;
    for(let j=0;j<5;j++){
      const a=-R+j*R*.319,b=a+.313*R;
      const f=t=>Math.sqrt(max(0,R*R-t*t));
      const top=(t,q)=>[x+t,y+q,3.551+.016*j];
      if(j===0)m.tri(top(a,0),top(b,0),top(b,f(b)),pine,M.plank);
      else m.quad(top(a,0),top(b,0),top(b,f(b)),top(a,f(a)),j%2?fir:pine,M.plank);
      m.quad(top(a,0),top(b,0),offsetZ(top(b,0),-.064),offsetZ(top(a,0),-.064),beam,M.plank);
    }
    shaft(m,[x-R,y,3.624],[x+.201,y,3.624],.028,.023,beam,M.plank,6);
    arc(m,t=>[x-.174+.069*cos(t*PI),y+.117,3.579+.161*sin(t*PI)],7,.017,brass,M.metal);
    // 铁曲钩在原位，舀与两股系绳由动态层绘制，不在缸边留下另一只。
    const [u,v,h]=cup;
    const hook=offset(cup,0,.024,.292);
    line(m,[[x-.321,y-.19,3.452],[u+.076,v+.089,3.312],offset(hook,0,.027,-.057),hook,
      offset(hook,0,-.048,0),offset(hook,0,-.063,.049)],.014,iron,M.metal,6);
    shaft(m,[u+.052,v+.088,h+.481],[u+.122,v+.075,h+.544],.026,.024,brass,M.metal);
    // 水满后沿屋外排向苗床。压低管尾，出水点就在东侧的浅陶槽上方。
    for(let i=1;i<spill.length;i++){
      bamboo(m,spill[i-1],spill[i],.064);
      joint(m,spill[i],.089);
    }
    for(const p of spill.slice(1,4)){
      shaft(m,[p[0],p[1],-.069],offsetZ(p,-.103),.071,.077,beam,M.plank,6);
      shaft(m,offsetZ(p,-.344),offsetZ(p,-.164),.099,.102,pine,M.cloth,6);
    }
    const tip=spill[4];
    rod(m,tip,offsetZ(tip,-.317),.072,patina,M.metal,9,.059);
    m.pk(0);
  }

  const crop=[-2.366,6.486,1.413];
  function nursery(m){
    m.pk(453);
    const y=crop[1],left=-4.412,right=.003;
    m.box(left+.071,y-.351,.033,right-.086,y+.351,1.22,'#624a3d',M.soil);
    for(const d of sides){
      for(let j=0;j<3;j++){
        const a=.041+j*.425,b=a+.411,h=y+d*.386;
        m.box(left,h-.064,a,right,h+.064,b,j===2?cedar:shade(beam,.92+.08*j),M.plank);
      }
      const x=d===1?right:left;
      m.box(x-.068,y-.459,.027,x+.068,y+.449,1.33,cedar,M.plank);
      for(let j=0;j<4;j++){
        const v=y+d*.401,u=mix(left+.119,right-.124,j/3);
        shaft(m,[u,v,-.049],[u,v,1.387-.071*noise(j+d)],.082,.073,fir,M.plank,5);
        for(const h of [.462,1.044])m.ball(u,v+.065*d,h,.028,.071,iron,M.metal,3,5);
      }
    }
    // 切开的陶瓦朝迎水的一端。沟底斜向第二行种子，根旁几处小石子消能。
    turn(m,spill[4][0],y,[[1.126,.056],[1.209,.156],[1.396,.222],[1.429,.208,linen],
      [1.282,.141,'#965745'],[1.257,0,beam]],clay,M.flat,14);
    for(let i=0;i<39;i++){
      const x=mix(left+.144,right-.519,noise(191+i)),v=y+(noise(i+77)-.5)*.579,r=.029+.036*noise(i);
      m.blob(x,v,1.219,r,r*1.392,i%4?'#796350':'#b19577',M.soil,i+33,3,5);
    }
    for(let i=0;i<10;i++)for(const d of sides){
      const x=left+.241+.369*i+d*.041,v=y+d*.161+.027*sin(9*i),h=1.22,
        size=.192+.099*noise(i+d*37),seed=i+41*d;
      sprig(m,[x,v,h],size,seed,false,7);
      if(i%3!==1&&d===1){
        const q=[x+.044,v-.013,h+.733+.227*noise(i)];
        rod(m,[x,v,h],q,.012,sap,M.leaf,4);
        for(let j=0;j<4;j++){
          const a=j*T/4+seed;
          m.ball(...offset(q,.044*cos(a),.044*sin(a),0),.033,.086,j%2?linen:'#d1996c',M.leaf,3,5);
        }
        m.ball(...offsetZ(q,.075),.022,.058,clay,M.leaf,3,5);
      }
    }
    // 几条可放下遮雾麻布的拱篾，中间给手臂留一段敞口。
    const rib=(x,t)=>[x,y+.408*cos(t*PI),1.175+1.528*sin(t*PI)];
    for(const x of [-4.19,-3.356,-1.618,-.837]){
      arc(m,t=>rib(x,t),10,.023,pine,M.plank);
      for(const j of [.024,.962])rod(m,rib(x,j),rib(x,j+.016),.044,blue,M.cloth,5);
    }
    for(const [a,b] of [[-4.19,-3.356],[-1.618,-.837]]){
      shaft(m,rib(a,.068),rib(b,.068),.069,.072,shade(blue,.847),M.cloth,7);
      for(const t of [.131,.799])shaft(m,rib(mix(a,b,t),.068),rib(mix(a,b,t+.043),.068),.081,.081,linen,M.cloth,7);
    }
    for(const x of [-3.712,-1.39]){
      shaft(m,[x,y-.241,1.21],[x-.038,y-.293,1.983],.039,.022,cedar,M.plank,5);
      m.box(x-.148,y-.322,1.849,x+.083,y-.266,2.135,pine,M.plank);
      rod(m,[x-.113,y-.326,1.936],[x+.043,y-.326,1.937],.011,dark,M.flat,4);
    }
    m.pk(0);
    for(let i=0;i<5;i++){
      const x=left+1.003*i;
      sprig(m,[x,y+.442,.063],.197+.098*noise(i),71+i,true);
    }
  }

  const rest=[1.879,-2.643,1.782];
  function cot(m){
    m.pk(454);
    const y=-2.87,ends=[-.953,2.804];
    for(const d of sides){
      const v=y+.514*d;
      m.box(-.966,v-.044,.533,2.823,v+.044,.916,beam,M.plank);
      m.box(-.94,v-.061,.884,2.804,v+.061,.987,fir,M.plank);
      for(const x of ends){
        shaft(m,[x,v,.032],[x,v,x>0?2.614:1.761],.078,.088,beam,M.plank,7);
        m.ball(x,v,x>0?2.61:1.75,.096,.206,cedar,M.plank,4,7);
        m.ball(x,v+.078*d,.721,.03,.072,brass,M.metal,3,6);
      }
    }
    for(let i=0;i<=9;i++){
      const x=-.94+.386*i;
      m.box(x,y-.49,.738,x+.221,y+.49,.911,cedar,M.plank);
    }
    for(const x of ends){
      m.box(x-.044,y-.519,.666,x+.044,y+.519,1.188,cedar,M.plank);
      const h=x>0?2.512:1.562;
      for(let j=-2;j<=2;j++)m.box(x-.024,y+.164*j-.041,1.12,x+.024,y+.164*j+.041,h,fir,M.plank);
      arc(m,t=>[x,y+.518*cos(PI*t),h+.389*sin(PI*t)],10,.073,cedar,M.plank,6);
    }
    // 麻布床芯用收边曲线鼓起来，填枕两侧捏拢。褥面和挂下的一边连成一片。
    m.box(-.876,y-.474,.901,2.719,y+.476,1.387,'#b49571',M.cloth,linen);
    const roll=(x0,x1,base,r,h,c,N,pillow)=>{
      const at=(f,a)=>{
        const plump=pillow?.29+.72*sin(f*PI)**.53:.91+.12*sin(f*PI);
        return [mix(x0,x1,f),y+r*plump*sin(a),base+h*plump*cos(a)+.019*sin(f*7+a*3)];
      };
      for(let i=0;i<N;i++)for(let j=0;j<12;j++){
        const a=j*T/12,b=a+T/12,p=i/N,q=(i+1)/N;
        m.quad(at(p,a),at(q,a),at(q,b),at(p,b),i===1||i===N-2?'#c6af8a':c,M.cloth);
        if(i===0)m.tri(at(0,b),at(0,a),[x0,y,base],linen,M.cloth);
        if(i===N-1)m.tri(at(1,a),at(1,b),[x1,y,base],linen,M.cloth);
      }
      if(pillow)arc(m,t=>at(t,1.56),N,.012,beam,M.cloth,4);
    };
    roll(-.833,2.692,1.245,.515,.237,'#e8d4af',12,false);
    roll(1.692,2.673,1.542,.404,.458,'#f0dbb5',14,true);
    const at=(f,g)=>{
      const t=g*1.13-.564,
        z=1.618-.429*abs(t)**1.86+.043*sin(f*26+t*5)+.019*cos(t*17+f*10)+.062*sin(PI*f);
      return [-.821+2.376*f+.078*sin(4*g+1)*f,y+t,z-1.783*max(0,t-.373)**1.291];
    };
    const N=28;
    for(let i=0;i<N;i++)for(let j=0;j<9;j++){
      const p=i/N,q=(i+1)/N,a=j/9,b=(j+1)/9,
        c=[2,23,26].includes(i)?linen:i===25?rose:j===8?'#54616a':shade(blue,.86+.14*noise(i*.2));
      m.quad(at(p,a),at(q,a),at(q,b),at(p,b),c,M.cloth);
      if(j===8){
        const H=s=>offset(at(s,b),0,-.022,-.42-.093*sin(s*17));
        m.quad(at(p,b),at(q,b),H(q),H(p),c,M.cloth);
        if(i%2===1)rod(m,H(q),offsetZ(H(q),-.107),.014,linen,M.cloth,4);
      }
      for(const x of [0,1])if(i===x*(N-1))m.quad(at(x,a),at(x,b),offsetZ(at(x,b),-.168),offsetZ(at(x,a),-.168),c,M.cloth);
    }
    for(const i of [5,10,15,20]){
      const p=(x,g)=>offsetZ(at((i+x)/N,g),.029);
      line(m,[p(-1,.41),p(0,.337),p(1,.41),p(0,.483),p(-1,.41)],.009,linen,M.cloth,4);
    }
    m.pk(0);
  }

  // 壁上只挂衣主亲手织的溪谷。远山和近岸由几道连续的纬线围成，顺布的皱褶折光。
  function hanging(m){
    const start=m.p.length;
    const fold=s=>.039*sin(17*s)+.021*cos(42*s),p=(s,z)=>[2.964+fold(s),1.332*s,z],
      z=(s,i)=>[
        2.492+.057*sin(s*13)+.026*cos(s*32),
        2.701+.044*sin(s*13),
        2.778+.038*sin(s*13),
        2.901+.388*s*s+.173*cos(7*s),
        3.19+.667*s*s+.268*sin(4*s-.41),
        3.869+.731*s*s+.368*sin(3.1*s+.23),
        4.41+.708*s*s+.282*cos(7.2*s),
        4.967+.514*s*s+.474*sin(8*s+.575)+.074*cos(21*s),
        5.889+.419*s*s+.19*cos(7*s+.52),
        6.664,6.738,6.846
      ][i];
    const cols=[blue,linen,'#a65849','#4c645f','#92b3a6','#6c897b','#acb59b','#909f90','#cea574',linen,blue];
    const edge=(s,i)=>{
      let h=z(s,0);
      for(let j=1;j<=i;j++)h=max(z(s,j),h+.049);
      return p(s,h);
    };
    const n=31;
    for(let j=0;j<n;j++){
      const a=2*j/n-1,b=2*(j+1)/n-1;
      for(let i=0;i<cols.length;i++){
        const c=shade(j===0||j===n-1?'#9a5344':j===2||j===n-3?linen:cols[i],.952+.075*noise(j+41*i));
        m.quad(edge(a,i),edge(a,i+1),edge(b,i+1),edge(b,i),c,M.cloth);
      }
      const h=edge(a,0);
      rod(m,h,offset(h,0,.011,-.151-.112*noise(j)),.019,j%3?linen:rose,M.cloth,4,.011);
      if(!(j%3))rod(m,edge(a,11),offsetZ(edge(a,11),.193),.027,dark,M.cloth,4);
    }
    for(const d of sides){
      const x=d*1.443;
      shaft(m,[3.262,x,7.091],[2.872,x,7.091],.092,.064,beam,M.plank);
      shaft(m,[3.173,x,6.735],[2.908,x,7.081],.04,.042,cedar);
    }
    rod(m,[2.962,-1.554,7.006],[2.962,1.554,7.006],.063,fir,M.plank,8);
    for(const d of sides)joint(m,[2.962,d*1.556,7.006]);
    // 织成的斜雨。图案跟着原有折痕折叠，离开远处不另画一块发白的矩形。
    for(let j=0;j<10;j++){
      const h=5.795+.152*noise(j),s=j*.152-.655;
      const at=i=>offset(p(s-.042*i,h-.319*i),-.024);
      rod(m,at(0),at(.536),.014,linen,M.cloth,4);
    }
    // 雾谷、林缘、远处的低阳。图案随织纹起伏，针脚与缎面之间没有悬浮的厚边。
    const stitch=(u,z)=>offset(p(u,z),-.033);
    function piece(points,c){
      const tri=points.map(([s,z])=>stitch(s,z));
      for(let i=2;i<tri.length;i++)m.tri(tri[0],tri[i-1],tri[i],c,M.cloth);
    }
    const sun=(t,r=.174)=>stitch(.266+r*cos(t),5.512+3.243*r*sin(t));
    for(let i=0;i<16;i++){
      const a=i*T/16,b=(i+1)*T/16;
      m.tri(stitch(.266,5.512),sun(b),sun(a),'#f0ce8e',M.cloth);
      rod(m,sun(a,.206),sun(b,.206),.006,linen,M.cloth,4);
    }
    for(const [u,h,w] of [[.2,5.715,.24],[.511,5.178,.116],[-.3,5.375,.18]]){
      const curve=Array.from({length:7},(_,j)=>offset(stitch(u+w*(j-3)/3,h+.046*sin(j*1.57)),-.013));
      line(m,curve,.012,linen,M.cloth,4);
    }
    for(const [u,h,w] of [[-.685,4.678,.086],[-.531,4.413,.057],[-.357,4.71,.045]]){
      line(m,[stitch(u-w,h+.093),stitch(u-.5*w,h+.091),stitch(u,h),stitch(u+.5*w,h+.091),stitch(u+w,h+.083)],.012,blue,M.cloth,4);
    }
    for(const [u,h,H] of [[-.714,3.229,1.496],[-.587,3.057,1.13],[-.467,3.072,.823],[.775,3.387,1.396],[.634,3.358,.977]]){
      for(let j=0;j<4;j++){
        const w=H*(.067-.009*j),z=h+H*j*.174;
        piece([[u-w,z],[u,z+.381*H],[u+w,z]],j<2?'#345955':'#4b6959');
      }
      rod(m,stitch(u,h-.116),stitch(u,h+.831*H),.009,pine,M.cloth,4);
    }
    for(let j=0;j<24;j++){
      const water=t=>stitch(.112+.14*cos(t*8),3.934-t*1.028);
      rod(m,water(j/24),water((j+1)/24),.009+.0008*j,linen,M.cloth,4);
    }
    hangingScale(m,start,7.013,1.308);
  }
  function teaShelf(m){
    // 旧工具集中在南窗旁。补网的梭子、亚麻、麻绳和短杆都按手握的尺度留出空隙。
    m.box(2.648,1.887,2.696,3.212,3.303,2.818,cedar,M.plank);
    for(const y of [2.027,3.114])shaft(m,[2.716,y,2.722],[3.182,y,1.58],.054,.075,beam,M.plank,5);
    for(const [x,y,r,h,c] of [[2.928,2.191,.208,.853,clay],[2.931,2.717,.169,.719,blue]]){
      const z=2.818;
      turn(m,x,y,[[z,.83*r],[z+.077,.886*r],[z+.382,r],[z+h-.128,.74*r],[z+h-.06,.83*r,pine],
        [z+h,.81*r],[z+h,.722*r,linen],[z+h-.259,.657*r,dark],[z+h-.294,0,dark]],c,M.flat,13);
      for(let i=0;i<4;i++){
        const a=T*i/4,t=[x+.169*cos(a),y+.177*sin(a),z+h+.718+.609*noise(i+y)];
        rod(m,[x+.042*cos(a),y+.061*sin(a),z+h-.2],t,.018,i%2?fir:beam,M.plank,5);
        if(c===clay)sprig(m,offsetZ(t,-.128),.216,i*7,false,5);
      }
    }
    const v=3.111;
    for(let i=0;i<3;i++){
      const x=2.87+.046*sin(i*4),y=v+.044*cos(i*7),z=2.821+i*.231;
      turn(m,x,y,[[z,.04],[z,.134],[z+.038,.134],[z+.051,.108],[z+.191,.108,i===2?rose:linen,M.cloth],
        [z+.202,.131],[z+.23,.131],[z+.23,.029]],cedar,M.plank,9);
    }
    for(let i=0;i<3;i++){
      const y=2.56+.167*i;
      line(m,[[3.219,y,6.538],[2.978,y,6.538],[2.906,y,6.699]],.027,iron,M.metal,5);
      for(let j=0;j<3;j++){
        const a=T*j/3;
        arc(m,t=>[2.907-.034*i+.023*cos(a),y+(.054+j*.013)*sin(t*T),5.765+.079*i+(.739-.044*j)*cos(t*T)],13,.021,linen,M.cloth,4);
      }
    }
  }
  function interior(m){
    hanging(m);teaShelf(m);
    // 暖白顶光落在寝具与窄缝里，进屋和回头都能看清高处的联系梁。
    for(const x of [-1.156,1.096]){
      shaft(m,[x,-3.491,7.539],[x,3.493,7.539],.108,.12,cedar,M.plank,6);
      for(const d of sides){
        shaft(m,[x,d*3.312,7.33],[x,d*1.36,roof(x,d*1.36)-.625],.08,.106,cedar,M.plank,6);
        shaft(m,[x,d*1.365,7.615],[x,d*1.365,roof(x,d*1.365)-.658],.061,.064,dark,M.plank,5);
        shaft(m,[x,d*2.573,7.328],[x,d*2.573,7.729],.141,.132,dark,M.metal,6);
      }
    }
    pendant(m,1.092,1.906,6.924,.738,7.581);
    pendant(m,1.092,-2.771,6.886,.741,7.58);
    // 北窗下的布边被扎到床榻两侧，留空望向雾网。
    for(const u of [-2.493,.128]){
      const s=u<0?1:-1;
      for(let i=0;i<7;i++){
        const f=i/7,g=(i+1)/7,
          pt=(a,t)=>[u+s*a*(.594-.346*sin(1.134*PI*t)),-3.158-.052*cos(23*a)-.053*t,
            6.631-t*(3.218+.119*sin(17*a))];
        for(let j=0;j<6;j++){
          const a=j/6,b=(j+1)/6;
          m.quad(pt(f,a),pt(g,a),pt(g,b),pt(f,b),i===6?'#bf835f':shade(linen,.917+.064*noise(i)),M.cloth);
        }
      }
      shaft(m,[u-.046*s,-3.094,4.614],[u+.299*s,-3.095,4.598],.047,.05,blue,M.cloth,5);
    }
    rod(m,[-2.651,-3.158,6.642],[.321,-3.158,6.642],.041,beam,M.plank,6);
    // 伊芙把采雾网剩下的线头捻作经线。两端束穗略有长短，雾谷折线和门帘共用褪色蓝。
    // 湿靴走过的一端磨得更浅。边角不能翘成新的碰撞台阶。
    const mat=(u,v,dz=0)=>{
      const x=(u-.5)*3.958,y=(v-.5)*1.831;
      return [x-.122-.057*y+.027*sin(v*11+u),y-.133+.057*x+.026*sin(12*u+2*v),
        .059+.002*sin(20*u+v*2)+.002*cos(v*17)+dz];
    };
    const line=[0,.041,.064,.091,.135,.197,.278,.379,.5,.621,.722,.803,.865,.909,.936,.959,1];
    const thread=(i,j)=>{
      const edge=min(j,15-j),k=min(i,23-i),worn=k<4||i<9&&j<8;
      const c=k===0||edge===0?'#8b5344':k===1||edge===1?'#ccaa76':edge===2?'#6d7a71':
        edge===3?'#b37659':k===3||k===5?'#bb8c63':k===4?'#5c7070':worn?'#c6a376':'#bd986c';
      return shade(c,.922+.096*noise(43*i+j)+.057*sin(j*.824));
    };
    for(let i=0;i<24;i++){
      const x=i/24,y=(i+1)/24;
      for(let j=0;j<16;j++){
        const a=line[j],b=line[j+1];
        m.quad(mat(x,a),mat(y,a),mat(y,b),mat(x,b),thread(i,j),M.cloth);
      }
    }
    // 与外墙同一条蜿蜒山线。手工接线处露一截新纤维。
    for(const d of sides){
      for(let i=0;i<30;i++){
        const f=(i+.5)/30,a=(1+d)*.5,g=a+d*(.014+.037*noise(i*13+d)),
          q=f-.009+.017*noise(i*5),tip=mat(g,q,-.013);
        m.tri(mat(a,f-.012),tip,mat(a,f+.012),i%6?linen:rose,M.cloth);
        m.tri(mat(a,f-.009),offset(tip,.026*d,.012),mat(a,f+.004),shade(linen,.81),M.cloth);
      }
      for(let j=0;j<22;j++){
        const a=.12+.76*j/22,b=.12+.76*(j+1)/22,
          h=i=>.5+d*(.278+.049*(i%2));
        m.quad(mat(a,h(j),.005),mat(b,h(j+1),.005),mat(b,h(j+1)+d*.031,.005),mat(a,h(j)+d*.031,.005),
          j===7&&d<0?linen:'#9d674a',M.cloth);
      }
    }
    // 本地常见的双叶蕨，沿织线向暖窗卷去。针迹有相同的方向，避免垂直朝上的徽章。
    for(let j=0;j<11;j++){
      const point=(i,s=0)=>mat(.293+.039*i,.441+.014*i+.053*sin(i*.521)+s,.005);
      m.quad(point(j),point(j+1),point(j+1,.014),point(j,.014),'#926643',M.cloth);
      for(const d of sides){
        const i=j+(d===1?.41:.07),r=.064+.071*sin(j*.291);
        m.quad(point(i),point(i+.33,r*d*.77),point(i+1,r*d),point(i+.65,r*d*.29),
          j<2||j===7?'#9b7653':d>0?'#728176':'#7e8066',M.cloth);
      }
    }
  }

  function damp(m){
    // 滴水边的扁卵石嵌进原有台面。门前、右侧育苗的通道和北面绳轮之间都留空。
    for(let i=0;i<38;i++){
      const k=i*71+24,x=-3.406+6.593*noise(k),d=i&1?1:-1,y=d*(3.818+.314*noise(k+3));
      if((d===1&&x<1.15)||(d===-1&&x< -2.697))continue;
      m.blob(x,y,.039,.103+.154*noise(k+7),.136+.188*noise(k+2),shade('#827a68',.834+.219*noise(i)),M.rock,i,3,6);
      if(i%3!==2)sprig(m,[x,y,.162],.266+.244*noise(i-8),k);
    }
  }

  function wild(m,x,y,z,r,k){
    const h=.362+.106*sin(k),tip=[x+.088*cos(k),y+.096*sin(k),z+h*r];
    rod(m,[x,y,z],tip,.009,leaf,M.leaf,3);
    const p=s=>offset(tip,r*.053*cos(s),r*.053*sin(s),r*.068);
    for(let j=0;j<5;j++){
      const a=T*j/5;
      m.quad(tip,p(a-.618),offset(tip,r*.081*cos(a),r*.081*sin(a),r*.014),p(a+.618),j%2?linen:'#e4dda8',M.leaf);
    }
    m.tri(offset(tip,-.036,0,.059),offset(tip,.021,-.022,.061),offset(tip,.023,.028,.071),fir,M.leaf);
  }
  function climbing(m,p,n,seed){
    // 心形藤叶绕着杆身找光，有的正面偏黄，有的露出灰绿的背面。
    for(let j=0;j<n;j++){
      const a=p(j/n),b=p((j+1)/n);
      rod(m,a,b,.019,sap,M.leaf,4);
      const t=seed+.42*j,s=j%2?1:-1,r=.116+.081*noise(j*11+seed),
        h=offset(a,-r*.27,r*.34*s,-r*.718),x=.71*sin(t),y=.68*cos(t),
        f=(u,v,w)=>offset(h,r*(x*u+v*y-.24*w),r*(u*y-v*x+.776*s*w),-r*K*w),
        c=['#638056','#909955','#5a734e','#7c8e57'][(seed+j)%4],
        mid=f(-.099,-.245,.643),tip=f(0,0,1.451);
      rod(m,a,h,.012,sap,M.leaf,3);
      for(const d of sides){
        const a=f(d*.419,.026,-.17),b=f(d*.813,.117,.326),e=f(d*.638,.167,.785);
        m.tri(h,mid,a,c,M.leaf).tri(a,mid,b,shade(c,1.099),M.leaf);
        m.tri(b,mid,e,c,M.leaf).tri(e,mid,tip,shade(c,.922),M.leaf);
      }
    }
  }
  function weathering(m){
    // 往岩檐伸出的长坡。主负重落在南墙两根短梁上，外缘斜撑一直抵到檩木。
    for(const x of [-2.948,.828,2.925]){
      const y=outerAt(x,1),h=roof(x,y)-.328,
        head=[x,y-.184,h],heel=[x,3.728,5.219];
      shaft(m,[x,3.58,7.169],head,.112,.126,beam,M.plank,6);
      shaft(m,heel,head,.092,.096,cedar,M.plank,6);
      shaft(m,[x,3.754,4.792],[x,3.754,7.377],.096,.114,dark,M.plank,6);
      for(let n=0;n<2;n++)shaft(m,lerp(heel,head,.127+.064*n),lerp(heel,head,.164+.064*n),
        .107,.111,iron,M.metal,6);
    }
    // 让苔斑在脊后及有山石背光的一缘连片生长。向阳的几片瓦保留清晰弧形。
    for(const [a,b,r,g,count] of [[.58,.02,.26,.067,13],[.848,.579,.105,.133,16],
        [.31,-.724,.17,.168,11],[.851,.844,.111,.109,15],[.122,.919,.116,.049,19],
        [.258,.517,.061,.119,7]]){
      for(let j=0;j<count;j++){
        const k=j*137+a*145,f=clamp(a+r*(noise(k)-.5)*2),u=b+g*(noise(k+3)-.5)*2,
          [x,y,z]=tilePoint(f,4.184*u,.127);
        const h=.098+.147*noise(4+k),start=m.p.length;
        m.blob(x,y,z+.024,h,.126+h*.726,j%3?'#687d4e':'#8e954e',M.moss,k,3,6);
        if(j%3===0)sprig(m,[x,y,z+.116],.132+.155*noise(k+1),k,true,6);
        if(j%4===2)wild(m,x,y,z+.142,.727+.312*noise(j),j);
        // 苔垫按每个点正下方的木瓦坡面铺开，压低内侧厚度，不穿入屋内。
        for(let q=start;q<m.p.length;q+=3){
          const u=m.p[q]-m.ox,v=m.p[q+1]-m.oy,dz=m.p[q+2]-m.oz-z;
          m.p[q+2]=m.oz+roof(u,v)+.154+(dz<0?dz*.281:dz*.828);
        }
      }
    }
    for(const [a,b,h,s] of [[.019,.997,.782,3],[.099,.977,.67,5],[.168,.986,.691,8],[.846,1,.824,4],
      [.062,-1,3.162,9]]){
      const start=tilePoint(a,b*4.184,.18);
      climbing(m,t=>offset(start,.12*sin(t*6.76+s),Math.sign(b)*(.197*sin(t*2.05)+.147),-h*t),9,s);
    }
    // 外墙低处洇湿，砖脚下几片阴生蕨和小金盏从排水槽边绕出。
    for(let j=0;j<12;j++){
      const x=-3.417+j*.137,y=3.892+.287*noise(j);
      m.blob(x,y,.021,.147,.181,j%3?sap:'#656955',M.moss,5*j,3,6);
      if(j%2===0)wild(m,x,y,.105,1.13,j);
    }
  }

  function repairs(m){
    // 南门落下的半根雨链，末端引到卵石缝。门边是带旧皮补片的蓑衣与修过的木百叶。
    const y=3.094,x=nose(y)+.061,h=roof(x,y)-.179;
    const a=[x,y,h],b=[-3.911,3.605,.219];
    shaft(m,a,offset(a,-.131,0,-.194),.071,.103,patina,M.metal);
    const at=t=>offset(lerp(a,b,t),-.123*sin(PI*t),.083*sin(t*5),0);
    arc(m,at,13,.022,iron,M.metal,5);
    for(let i=0;i<8;i++){
      const [u,v,w]=at((i+.498)/8),begin=m.p.length;
      turn(m,u,v,[[w-.194,.038],[w-.099,.07],[w+.084,.122],[w+.126,.121,brass],[w+.128,.099],
        [w-.055,.059,iron]],i%3?patina:'#7c7955',M.metal,8);
      hangingScale(m,begin,w);
    }
    // 偏重一侧的挑檐由弯曲木膝撑起。悬梁短边一枚横销，另一边绑缆。
    const e=[-3.572,3.361,4.771],top=[x+.08,y,h-.195];
    for(let i=0;i<7;i++){
      const q=t=>offset(lerp(e,top,t),.146*sin(t*PI),.088*sin(t*PI),.481*sin(t*PI));
      shaft(m,q(i/7),q((i+1)/7),.099,.128,cedar,M.plank,6);
    }
    rod(m,offset(e,-.086,-.103),offset(e,-.091,.134),.054,iron,M.metal);
    climbing(m,t=>[-3.585-.205*sin(3.2*t),3.361-.261*sin(7*t+.03),t*5.265+.037],16,4);
    // 门背的修缮板比早年的门料浅。补钉不做成一圈相同的金色铆钉。
    const scratch=(s,h)=>face(0,s,.366+.127*(s-1.62),h);
    for(let j=0;j<7;j++){
      const l=1.66+j*.197;
      line(m,[scratch(l,1.234+j*.241),scratch(l+.097,1.307+j*.235)],.011,'#714739',M.plank,3);
    }
    shaft(m,scratch(1.739,1.793),scratch(2.909,1.434),.123,.163,fir,M.plank,4);
    for(const [s,h] of [[1.877,1.729],[2.759,1.486]]){
      m.ball(...offset(scratch(s,h),-.116),.036,.083,dark,M.metal,3,5);
    }
    // 北侧挂一件晒干的短蓑衣，领子上还夹着补网的线头。
    const dry=m.p.length,peg=[-3.956,-2.311,5.426];
    shaft(m,offset(peg,.322),offset(peg,-.048),.051,.053,dark,M.metal);
    arc(m,t=>offset(peg,0,.113*cos(PI*t),-.197+.225*sin(PI*t)),7,.018,linen,M.cloth,4);
    const flap=(s,t)=>offset(peg,-.138+.036*cos(24*s)-.048*t,s*(.229+.346*t),-.225-t*(2.77+.149*sin(s*17))-.244*abs(s));
    for(let j=0;j<15;j++)for(let i=0;i<4;i++){
      const q=j/7.5-1,r=q+.133,a=i*.25,b=(i+1)*.25;
      m.quad(flap(q,a),flap(r,a),flap(r,b),flap(q,b),i===0?blue:shade('#bb9561',.814+.271*noise(j)),M.cloth);
      if(i===3)rod(m,flap(q,b),offset(flap(q,b),-.018,.053,-.218*noise(j)),.014,linen,M.cloth,4);
    }
    hangingScale(m,dry,5.426,1.093);
    // 吊杆缠线、窗下短架。收集器和门楣用一束绳索拉结，一长一短分担横风。
    const knotA=[-3.643,-4.564,11.477],knotB=[-3.855,-2.931,9.537];
    for(const d of sides){
      const points=t=>offset(lerp(knotA,knotB,t),.026*d,0,-.116*sin(t*PI));
      arc(m,points,7,.019,pine,M.cloth,4);
    }
    shaft(m,knotB,[-3.218,-2.922,9.32],.052,.049,iron,M.metal,6);
  }

  function signs(m){
    // 釉缸旁剥开的一小片泥灰有旧补钉。缸下加支脚和长年接渗水的三瓣浅盘。
    const [x,y]=jar;
    m.pk(452);
    turn(m,x,y,[[.046,.373],[.109,.391],[.151,.412],[.172,.42,brass],[.217,.392,beam],
      [.194,.362,pine]],cedar,M.plank,19);
    for(let i=0;i<5;i++){
      const a=PI+.532+i*.507;
      const at=(u,z)=>[x+(.482+.009*sin((z-1.326)*2.531))*cos(a+u),y+(.482+.009*sin((z-1.326)*2.531))*sin(a+u),z];
      const spine=t=>at(.081*sin(t*1.666+i),1.388+.554*t);
      arc(m,spine,6,.011,linen,M.flat,4);
      for(let j=0;j<3;j++){
        const t=.32+.223*j,d=j%2===0?1:-1;
        const p=spine(t),q=spine(t+.181),w=(p[2]+q[2])/2;
        m.tri(p,at(.081*sin(t*1.66+i)+d*.113,w+.073),q,j===1?jade:linen,M.flat);
      }
    }
    // 猫腰取水时能看见铜箍上的磨痕和三小道量刻。上釉的宽肩下留两点沿釉而下的斑。
    for(let i=0;i<7;i++){
      const a=4.021+.244*i;
      rod(m,[x+.483*cos(a),y+.483*sin(a),2.432],[x+.462*cos(a),y+.462*sin(a),2.551],.009,jade,M.flat,4);
    }
    m.pk(0);
    // 看门一侧不铺柜子。北面挂当天带回的湿手套，南面把晒干的草药贴檐束好。
    for(const d of sides){
      const y=2.392*d;
      const p=(u,z,w=.184)=>face(0,y+u,-w,z);
      shaft(m,p(-.527,4.528),p(.568,4.616),.068,.074,cedar,M.plank,6);
      for(const j of [-.318,.041,.349]){
        const q=p(j,4.582,.221);
        shaft(m,q,offset(q,.202,0,.161),.022,.027,iron,M.metal,5);
        if(d>0){
          const base=offset(q,.135,0,-.197+.359*j);
          line(m,[q,offset(q,.172,0,.061),base],.01,linen,M.cloth,4);
          for(let k=0;k<5;k++){
            const a=k*T/5,t=offset(base,.105*cos(a),.126*sin(a),-.811+.137*noise(k*13+j));
            rod(m,base,t,.012,cedar,M.bark,4);
            sprig(m,offsetZ(t,.096),.106,k*8+j,true,4);
            rod(m,t,offsetZ(t,-.181),.023,k%3?'#8f7752':'#996154',M.leaf,4);
          }
        }else{
          const foot=offset(q,.137,0,-.245);
          line(m,[q,offset(q,.161,0,.071),foot],.015,pine,M.cloth,4);
          if(j<0){
            arc(m,t=>offset(foot,.051*cos(T*t),.067*sin(T*t),-.277+.358*cos(T*t)),14,.048,blue,M.cloth);
          }else{
            const a=offset(foot,.034,0,-.722);
            shaft(m,a,foot,.123,.063,j>0?beam:cedar,M.cloth,8);
            shaft(m,offset(a,0,.086,.197),offset(a,.031,.159,-.033),.041,.04,beam,M.cloth,6);
            shaft(m,offsetZ(foot,-.097),foot,.128,.067,linen,M.cloth,8);
          }
        }
      }
    }
  }

  const parts=[foundation,capRoof,porch,damp,weathering,repairs,loom,vessel,nursery,cot,interior,signs];
  // 入口按玩家统一的 7.8 高度再加台面取整和头顶余量放样。
  // 先固定所有手、脚、缸口和卧榻接点，再上提整套联系梁。脊顶仍低于自然岩檐。
  // 绞架、斜撑、窗瓦、开合绳与动态露珠共用此函数，接缝不能因相对高度变化而裂开。
  const overhead=h=>h+2.671*min(clamp((h-4.629)/1.41),clamp((13.54-h)/7.501));

  // 梁可以抬高，窗帘、灯罩、挂毯和雨斗仍按手工原尺寸放样。先定位钩点再算自然垂长。
  function hangingScale(m,first,anchor,k=1){
    const pivot=overhead(anchor),h0=overhead(6.039);
    for(let i=first+2;i<m.p.length;i+=3){
      const z=pivot+(m.p[i]-m.oz-anchor)*k;
      const h=z<4.629||z>13.54?z:z<h0?4.629+(z-4.629)*1.41/(h0-4.629):6.039+(z-h0)*7.501/(13.54-h0);
      m.p[i]=m.oz+h;
    }
  }
  function place(m,fn,raise=true){
    const {ox,oy,oz,sway}=m,h=P.RAVINE.home;
    m.at(h.x,h.y,h.z);m.pk(0);m.sway=0;
    const first=m.p.length;
    try{
      fn();
      if(raise)for(let j=first+2;j<m.p.length;j+=3)m.p[j]=h.z+overhead(m.p[j]-h.z);
    }finally{m.at(ox,oy,oz);m.sway=sway;m.pk(0);}
  }
  function build(m,o){
    place(m,()=>{for(const part of parts)part(m);});
  }
  function night(state){
    const hour=Number.isFinite(state?.slot)?new Date(state.slot*900000).getHours():12;
    return hour<5||hour>=21;
  }
  // 出门或歇下就熄室内灯。门外面向背雾一侧留一盏小灯引路。
  const hallLight=[1.092,1.906,6.924,.738],bedLight=[1.092,-2.771,6.886,.741],
    doorLight=[nose(-2.068)-.076,-2.068,7.149,.89];
  function bulbs(lit=0,state=P.DEW_KEEPER?.read()){
    const dark=state?.away||night(state);
    return [doorLight,hallLight,bedLight].map(([x,y,z],i)=>[...world([x,y,overhead(z)]),
      i===0?.428+.77*lit:dark?0:(i===1?.847:.69)+.39*lit]);
  }
  function wicks(m,state){
    if(state.away||night(state))return;
    for(const [x,y,z,s] of [hallLight,bedLight]){
      const begin=m.p.length;
      turn(m,x,y,[[z-.472*s,.193*s],[z-.1*s,.253*s],[z+.43*s,.231*s,'#ffd690']],
        '#f2b777',M.glow,8);
      hangingScale(m,begin,z,.966);
    }
  }
  const axleHub=[handle[0],handle[1]-.164,3.611];
  const smooth=n=>{const f=clamp(n);return f*f*(3-2*f);};
  function rotation(use){
    return use?.key==='net'?smooth((use.p-.14)/.65)*T:0;
  }
  function tension(t,state){
    if(state.use?.key==='net')return .147*sin(rotation(state.use)*.5);
    return .046*(phase(t,state)-PI+.396);
  }
  function rinse(m,use,t,state){
    if(!use||state.frozen||state.storm)return;
    const net=use.key==='net';
    if(!net&&use.key!=='bedside')return;
    const p=clamp(use.p),wet=net?smooth((p-.411)/.181)*smooth((.956-p)/.231):smooth((p-.544)/.092)*smooth((.932-p)/.211);
    if(wet<.022)return;
    m.pk(net?451:453);
    if(net){
      // 拧压同步于绞臂的半周，收集网到槽里，随后由缸盖下的落水管滴入。
      for(let j=0;j<5;j++){
        const a=.113+.178*j,f=smooth(frac(t*1.843+.348*j)),b=thread(a,tension(t,state));
        dew(m,offsetZ(b,-.116-f*.523),.022*wet,'#9fc5c2',1.173+wet);
      }
      if(p>.59)for(let j=0;j<2;j++)dew(m,[-1.169,3.087,3.682-.242*frac(3.234*t+j*.456)],.024*wet,jade,1.59);
    }else{
      // 一次取一杯，水滴只从主角手里的壶嘴出发，溢流管不再同时喷水。
      // 叶片背面和根脚的土在浇过后显出一小片湿痕。
      for(let i=0;i<3;i++){
        const x=crop[0]+.328*(i-1);
        turn(m,x,crop[1],[[1.231,.173*wet],[1.241,0]],'#463a33',M.soil,9);
      }
    }
    m.pk(0);
  }
  function phase(t,state){
    if(state.use?.key==='net')return PI-.396+rotation(state.use);
    const k=state.action==='wring'&&!state.storm&&!state.frozen?(P.DEW_KEEPER_ART?.using(state)??1):0;
    return PI-.396+k*.762*sin(t*1.984);
  }
  function keyPoint(t,state){
    const a=phase(t,state);
    return offset(axleHub,.326*cos(a),.405,.326*K*sin(a));
  }
  function web(m,t,state){
    m.pk(451);
    const theta=phase(t,state),lock=offset(keyPoint(t,state),0,-.405);
    for(let i=0;i<6;i++){
      const a=theta+i*T/6;
      rod(m,axleHub,offset(axleHub,.324*cos(a),0,.324*K*sin(a)),.034,pine,M.plank,4);
    }
    // 绞轴本身有一段耐磨套管。手位与短木柄始终同轴，袖口越过转轮才可握住。
    shaft(m,lock,offset(lock,0,.422),.023,.023,iron,M.metal,6);
    shaft(m,offset(lock,0,.014),offset(lock,0,.213),.047,.034,brass,M.metal,7);
    shaft(m,offset(lock,0,.214),offset(lock,0,.403),.038,.036,rose,M.plank,8);
    shaft(m,offset(lock,0,.402),offset(lock,0,.423),.039,.034,brass,M.metal,7);
    if(state.storm){
      arc(m,u=>thread(u,.956),12,.086,'#91aba1',M.cloth,5);
      for(const i of [.102,.364,.674,.899]){
        shaft(m,thread(i,.937),thread(i+.019,.937),.108,.108,linen,M.cloth,6);
      }
    }else{
      const load=tension(t,state),warp=u=>u+(1-u)*load;
      // 按斜向经纬线连续织。每隔两个网眼设一个控制点，两组斜线交错取奇偶列，
      // 所有挂露的交点都落在其中一根线上。整张仍为 14 × 9 格，近看没有稀疏掉的针脚。
      for(const d of [-1,1]){
        const strand=(x,y)=>{
          const shade=d>0?'#91aba1':'#d9c898',r=noise(19*x+y)>.797?.016:.011;
          const point=()=>thread(x/14,warp(y/9));
          let a=point();
          while(x<14&&y+d>=0&&y+d<=9){
            const n=min(14-x,d>0?9-y:y,((x+(d>0?0:1))&1)?1:2);
            x+=n;y+=n*d;
            const b=point();
            m.quad(offset(a,-r),offset(a,r),offset(b,r),offset(b,-r),shade,M.cloth);
            a=b;
          }
        };
        for(let j=1;j<=8;j++)strand(0,j);
        for(let i=0;i<14;i++)strand(i,d>0?0:9);
      }
      for(const i of [.213,.811]){
        const a=thread(i,warp(.76)),b=thread(i,warp(.89)),mid=lerp(a,b,.5);
        for(const d of sides){
          const c=offset(mid,d*.058);
          m.quad(a,c,offset(c,d*.024),offset(a,d*.019),rose,M.cloth);
          m.quad(c,b,offset(b,d*.019),offset(c,d*.024),rose,M.cloth);
        }
      }
    }
    m.pk(0);
  }
  function glass(m,p,r,c,stretch){
    // 小水滴只保留一圈偏心高光，避开透明混合与排序成本。
    const [x,y,z]=p;
    turn(m,x,y,[[z-r*K*stretch,0],[z,.869*r,c],[z+.406*r*K*stretch,.649*r,'#dcf4d5'],
      [z+1.16*r*K*stretch,0,c]],c,M.flat,5);
  }
  // 小水珠只跨几枚像素。保留朝天的冷光、背阴的青灰和向下的尖端，不重复切分灯影。
  function dew(m,p,r,c,stretch){
    const h=r*K*stretch,A=offsetZ(p,-h),B=offsetZ(p,h*1.16),q=offsetZ(p,h*.181);
    const x=offset(q,r*.861),y=offset(q,0,r*.861),u=offset(q,-r*.861),v=offset(q,0,-r*.861);
    m.tri(A,y,x,shade(c,.91),M.flat);m.tri(A,u,y,c,M.flat);
    m.tri(A,v,u,c,M.flat);m.tri(A,x,v,shade(c,.871),M.flat);
    m.tri(B,x,y,'#d7efdf',M.flat);m.tri(B,y,u,c,M.flat);
    m.tri(B,u,v,'#eff6e4',M.flat);m.tri(B,v,x,c,M.flat);
  }
  function drops(m,t,state){
    const k=clamp(state.net||0),n=Math.round(22*k);
    if(!n)return;
    m.pk(451);
    for(let j=0;j<n;j++){
      const u=(1+floor(13*noise(j*7+17)))/14,v=(1+floor(8*noise(j*7+29)))/9;
      const p=thread(u,v+(1-v)*tension(t,state)),c=state.frozen?'#b6c6c7':'#a2c7c4';
      dew(m,p,(.018+.024*noise(j))*(.82+.199*k),c,state.frozen?1.69:1.153+.17*sin(t*1.428+j));
    }
    if(!state.frozen&&!state.storm&&k>.47){
      for(let j=0;j<2;j++){
        const f=frac(t*.78+.514*j);
        if(f<.597){
          const p=thread((4+j*7)/14,1/9);
          dew(m,offsetZ(p,-1.162*f*f),.022,'#a2c7c4',1.428);
        }
      }
    }
    m.pk(0);
  }
  // 竹节舀挂在铁曲钩上。左右耳结成吊索，水浅时用手放绳，舀起后从侧把饮水。
  // 只画这一只，收放、饮用与两种镜头共用角色刚刚解出的点。
  const scoopSize={radius:.257,depth:.144,knot:.314,ear:[-.096,.312,.059]};
  function scoop(m,o){
    const c=o?.center||world(cup),h=P.RAVINE.home,aa=o?.tilt||0,yaw=o?.yaw??PI/2;
    const u=cos(yaw),v=sin(yaw),a=cos(aa),b=sin(aa);
    const rel=p=>[p[0]-h.x,p[1]-h.y,p[2]-h.z];
    const q=(forward,side,z)=>{
      const dx=forward*a-z*b;
      return [c[0]-h.x+(dx*u-side*v)/K,c[1]-h.y+(dx*v+side*u)/K,c[2]-h.z+z*a+forward*b];
    };
    const {radius:R,depth,knot}=scoopSize,n=18;
    const loop=(r,z)=>Array.from({length:n},(_,i)=>q(r*cos(i*T/n),r*sin(i*T/n),z));
    m.pk(452);
    let last;
    for(const [r,z,col,mat] of [[.096,-depth,fir],[.202,-.131,beam],[.222,-.119,cedar],[.225,-.096,brass,M.metal],
      [.245,-.042,fir],[R,-.029,cedar],[R,-.007,linen],[.241,0,pine],[.222,-.008,milk],
      [.206,-.109,beam],[.119,-.12,dark]]){
      const next=loop(r,z);
      if(last)for(let i=0;i<n;i++){
        const j=(i+1)%n;
        m.quad(last[i],last[j],next[j],next[i],shade(col,.94+.086*sin(i*6.26+.34)),mat??M.plank);
      }else for(let i=1;i<n-1;i++)m.tri(next[0],next[i+1],next[i],beam,M.plank);
      last=next;
    }
    for(let i=1;i<n-1;i++)m.tri(last[0],last[i],last[i+1],dark,M.plank);
    const hold=q(0,0,knot);
    // 舀满后拂开提梁，留出唇沿。两侧小指耳不探入浮尺的行程。
    const side=o?.side||0,grip=q(.073,.228,.037);
    const head=lerp(hold,grip,side);
    for(const d of sides){
      const ear=q(.018,d*.26,-.057);
      shaft(m,q(.015,d*.198,-.073),ear,.016,.019,brass,M.metal,7);
      const mid=lerp(ear,head,.407);
      mid[2]+=.052;
      // 饮水前把提索拨到远沿，口鼻与水面之间不留一根横绳。
      const folded=q(d<0?.208:.056,d<0?-.064:.246,.009);
      line(m,[ear,lerp(mid,folded,side),head],.0083,linen,M.cloth,5);
    }
    const beamTop=o?.lip?rel(o.lip):head;
    const hub=o?.knot?rel(o.knot):q(-.416,.103,knot);
    if(o?.line&&o.line[2]>head[2]+h.z+.01){
      const p=beamTop;
      rod(m,head,p,.008,linen,M.cloth,6);
      const left=o.reel&&rel(o.reel);
      if(left&&o.reeling>.001){
        const elbow=lerp(p,left,.46);
        elbow[2]-=.197*o.reeling;
        line(m,[p,elbow,left],.008,linen,M.cloth,6);
      }
    }
    rod(m,beamTop,hub,.014,brass,M.metal,6);
    shaft(m,offsetZ(hub,-.087),offsetZ(hub,.122),.0244,.0242,cedar,M.plank,11);
    for(const t of [-.038,.017])rod(m,offsetZ(hub,t),offsetZ(hub,t+.016),.0256,linen,M.cloth,7);
    // 杯内保持水平的水面，随举舀、倾倒、吞咽退出竹杯。水面只裁到实际内沿。
    if(o?.held>.006){
      const liquid=clamp(o.held),r=.211;
      const plane=min(-.12+.103*liquid,-r*b-.009);
      const ring=[];
      for(let j=0;j<32;j++){
        const t=j*T/32,x=r*cos(t),z=(plane-x*b)/a;
        if(z>=-.119)ring.push(q(x,r*sin(t),z));
      }
      for(let j=1;j<ring.length-1;j++)m.tri(ring[0],ring[j],ring[j+1],shade('#80b5af',.96+.052*j/ring.length),M.flat);
      if(ring.length>9){
        const k=floor(ring.length*.56),spot=lerp(ring[0],ring.at(-1),.5);
        for(let j=k-2;j<k+1;j++){
          const A=lerp(ring[j],spot,.09),B=lerp(ring[j+1],spot,.09);
          rod(m,offsetZ(A,.002),offsetZ(B,.002),.0016,milk,M.flat,4);
        }
      }
    }
    if(o?.drips)for(let j=0;j<3;j++){
      const f=o.drips*1.57-j*.228;
      if(f>.007&&f<.967)glass(m,offsetZ(q(.095,.056*(j-1),-.152),-f*f*.622),.014*(1-f*.61),'#aed1c6',1.42);
    }
    m.pk(0);
  }
  function level(m,t,state){
    const carried=state.use?.key==='jar'?state.use.ladle:undefined;
    const [x,y]=jar,k=clamp((state.fill||0)-(carried?.reserved||0)/16);
    if(k<=0)return;
    m.pk(452);
    const h=waterDepth({fill:k}),a=state.frozen?0:sin(t*2.027)*.009;
    const c=state.frozen?'#abcbcf':'#477b80',n=20;
    const q=(b,r)=>[x+r*cos(b),y+r*sin(b),h+a*r*sin(b+t)];
    for(let i=0;i<n;i++){
      const A=i*T/n,B=A+T/n;
      m.tri([x,y,h],q(A,.323),q(B,.323),c,M.flat);
      m.quad(q(A,.323),q(A,.335),q(B,.335),q(B,.323),jade,M.flat);
    }
    if(carried?.wave>.002&&!state.frozen){
      const {wave}=carried,reach=.085+.083*wave;
      for(const d of [-1,1])arc(m,f=>{
        const a=.62*PI*f+(.28+(d===1?.793:0))*PI;
        return [x-.04+reach*cos(a),y-.169+.747*reach*sin(a),h+.018];
      },6,.004*wave+.002,'#b7dcce',M.flat,4);
    }
    // 一片木浮子和渐细的带刻度的量杆连在一起。空缸时都落在内壁下方。
    const u=x+.174,v=y-.156;
    turn(m,u,v,[[h-.033,.052],[h+.033,.065],[h+.073,.072],[h+.096,0]],pine,M.plank,9);
    line(m,[[u,v,h+.082],[u,v,h+.608]],.011,pine,M.plank,5);
    for(let j=0;j<3;j++)rod(m,[u,v,h+.157+.174*j],[u,v,h+.199+.174*j],.016,rose,M.flat,5);
    if(!state.frozen)arc(m,f=>q(.435+.681*f+.123*sin(t),.226),6,.007,'#aed3c2',M.flat,3);
    m.pk(0);
  }
  function greens(m,t,state){
    const growth=clamp(state.seedlings??.5),press=state.use?.key==='bedside'?sin(PI*state.use.p)**2:0;
    if(growth<.045)return;
    m.pk(453);
    for(let j=0;j<9;j++){
      const x=-4.13+j*.399,v=crop[1]-.177,h=1.327+growth*(.398+.393*noise(j+53));
      const p=[x+(.031+.032*press)*sin(t*1.371+j),v,h-.113*press];
      rod(m,[x,v,1.22],p,.014,sap,M.leaf,4);
      sprig(m,p,.19*growth,j*17,false,6);
      if(growth>.698&&j%2)dew(m,offsetZ(p,.096),.046,linen,1.241);
    }
    m.pk(0);
  }
  function dyn(m,o,state){
    if(!state||!o.eye)return;
    const [u,v,z]=o.eye,h=P.RAVINE.home,d=hypot(u-h.x,v-h.y,(z-h.z-5)/K);
    if(d>24)return;
    state=P.DEW_KEEPER_ART?.visual?.(state)||state;
    if(o.dewUse)state={...state,use:o.dewUse};
    place(m,()=>{
      rinse(m,o.dewUse,o.t||0,state);level(m,o.t||0,state);wicks(m,state);web(m,o.t||0,state);
      if(d<17){if(!state.storm)drops(m,o.t||0,state);greens(m,o.t||0,state);}
    });
    // 吊舀随世界里的手。屋架为长耳抬高的上半段不能再次拉伸绳结和杯沿。
    place(m,()=>scoop(m,o.dewUse?.ladle),false);
  }
  P.DEW_HOUSE={build,dyn,night,bulbs,surface,opening,jarInnerRadius:.334,scoopSize,crank:(t,state,use)=>world(keyPoint(t,use?{...state,use}:state||{})),
    // 锁帽留给玩家掌心靠住。伊芙用四指握在里侧，指尖离开末端的黄铜圆片。
    keeperCrank:(t,state)=>world(offset(keyPoint(t,state),0,-.07)),
    get spots(){return P.RAVINE.spots;},
    get targets(){return {net:world(handle),jar:world(cup),bedside:world(crop),bed:world(rest)};},
    get fixtures(){return {crank:world(keyPoint(0,{})),cup:world(cup),
      pillow:world([2.11,-2.87,1.892]),mattress:world([.908,-2.87,1.693]),plot:world(crop)};}
  };
  (P.geometryModules||={}).dewHouse=loadDewHouse;
})();
