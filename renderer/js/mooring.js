// 风隼艇以左舷靠泊，踏板前端与舷门的宽度和高度共用实测值。人物控制、点取和缩放不用额外的碰撞替身。
(function(){
  'use strict';
  const P=window.PP,A=P.AIRWAYS,G=P.g3,K=A.K,M=G.MAT,PK=8128;
  const {cos,sin,hypot,PI,sqrt,max,min}=Math,cache=new Map();
  const lampArm=3.511,shorePost=2.178,headPost=1.923,headAlong=2.92;
  const colors=['#965443','#668889','#336075','#7c854e','#80506a','#b3763e'];
  const dye=(n,k)=>{const x=sin(n*13.74+k*93.17)*45715;return x-Math.floor(x);};
  function walkway(s,reflection=false){
    const m=new G.Mesh(),b=s.berth,dx=cos(b.out),dy=sin(b.out),port=b.offset*K-2.30;
    // 珊瑚岛的岸石接近海平面，龙骨同样留出漂浮余量。踏板、栏绳、扶柱沿同一条坡。
    const rise=(P.SKIFF3D?.floor??1.05)+s.launch.z-b.z,slope=t=>rise*t/port;
    const p=(a,t,h=0)=>[b.u+(dx*t+dy*a)/K,b.v+(dy*t-dx*a)/K,b.z+h];
    const q=(a,b,c,d,col,mat=M.plank)=>m.quad(p(...a),p(...b),p(...c),p(...d),col,mat);
    const post=(a,t,h,H,r,R,c,mat,n=8,cap=true)=>{
      const [u,v,z]=p(a,t,h);m.cyl(u,v,z,b.z+H,r/K,R/K,c,mat,reflection?4:n,cap);
    };
    const twine=(a,end,b,t,z,r,col,count,height=.21)=>{
      const path=(u,f)=>p(a+(end-a)*u+r*cos(f),t+u*(z-t),b+slope(t+u*(z-t))-height*4*u*(1-u)+r*sin(f));
      for(let j=0;j<count;j++){
        for(let k=0;k<4;k++){
          const v=k*PI*.5,w=v+PI*.5,x=j/count,y=(j+1)/count;
          m.quad(path(x,v),path(y,v),path(y,w),path(x,w),col,0);
        }
      }
    };
    // 木梁接入石座，露在云海一端逐渐上挑。铆钉与支撑位置一致。
    const strip=(x,w,t,u,z,h,d,top,side,mat)=>{
      const l=x-w,r=x+w;
      q([l,t,z],[r,t,z],[r,u,h],[l,u,h],top,mat);
      q([l,u,h-d],[r,u,h-d],[r,t,z-d],[l,t,z-d],side,mat);
      q([l,t,z-d],[r,t,z-d],[r,t,z],[l,t,z],side,mat);
      q([r,u,h-d],[l,u,h-d],[l,u,h],[r,u,h],side,mat);
      for(const a of [l,r])q([a,t,z],[a,u,h],[a,u,h-d],[a,t,z-d],side,mat);
    };
    m.pk(reflection?0:PK);
    const j=s.ensign,trim=colors[j%colors.length],gold='#ca995d',iron='#49595a',dark='#59402e',fir='#896047';
    const thick=max(1,port/4);
    for(const k of [-1,1]){
      const x=k*1.113;
      strip(x,.153,-.41,port-.025,-.216,rise-.193,.342,fir,dark);
      strip(x,.143,.31,port*.81,-1.05,slope(port*.81)-.464,.264,'#65483a','#59392f');
    }
    // 倒影保留真实坡度、梁、柱、护绳、信号旗和灯心，宽度小于一个采样点的铆钉与绳结不重复建模。
    const n=reflection?1:Math.ceil(port/.671);
    for(let r=0;r<n;r++){
      const t=r*port/n,u=(r+1)*port/n-.016,z=slope(t),h=slope(u);
      // 舌榫沉在板面下四分，缝隙露出旧木而非天空。沿坡度接到相邻两板内。
      if(r>0){
        const start=t-.049,end=t+.032,a=slope(start)-.048,d=slope(end)-.048;
        q([-1.329,start,a],[1.329,start,a],[1.329,end,d],[-1.329,end,d],'#543828');
      }
      strip(.01*sin(r*7.3),1.334+dye(r+1,j)*.065,t,u,z,h,.213,
        ['#a16b4d','#946349','#b4845d','#a67450','#bb8856'][Math.floor(4.99*dye(r,j))],'#694639');
      if(reflection)continue;
      for(const sign of [-1,1]){
        const a=sign*1.106,T=(t+u)/2,H=(z+h)/2;
        post(a,T,H-.035,H+.057,.065,.049,iron,M.metal,5);
        if(dye(r+.3,j+sign)>.65){
          const x=sign*(.38+dye(r,sign)*.36);
          q([a,t+.05,z+.029],[a-sign*.13,t+.053,z+.03],[x,t+.053,z+.031],[x-sign*.21,t+.018,z+.016],'#674432',M.flat);
        }
      }
    }
    // 两端横担托住外移的扶柱底座。靠艇一端稍微退后，给收翼和舷门留下空隙。
    const front=.18,last=b.offset*K-headAlong;
    for(const base of [front,last]){
      const a=base-.202,t=base+.217;
      strip(0,(base===front?shorePost:headPost)+.262,a,t,slope(a)-.164,slope(t)-.164,.358,fir,dark);
      if(!reflection)for(const k of [-1,1]){
        const edge=(base===front?shorePost:headPost)*k;
        post(edge,base,slope(base)-.277,slope(base)+.057,.29,.275,iron,M.metal,6);
      }
    }
    for(const k of [-1,1]){
      let a=k*shorePost;
      const end=k*headPost;
      const high=j%2?k===1:k===-1;
      const hi=2.58;
      post(a,front,-2.23,-.075,.566,.448,'#7b7063',M.stone,6);
      post(a,front,-.442,hi,.222,.147,dark,M.plank);
      // 倒影合并四角铜裙和护绳绕线，保留真实柱心和挑灯外形。
      if(!reflection)for(const [h,r,d,c]of [[-.12,.31,.572,iron],[.375,.313,.078,gold],[2.177,.21,.116,iron],[2.421,.211,.094,gold]])
        post(a,front,h,h+d,r,r,c,M.metal);
      const dz=slope(last)-1.53;
      // 扶柱向岸侧张开留出起步和回身的肩宽。
      post(end,last,1.297+dz,3.804+dz,.21,.149,fir,M.plank);
      if(!reflection)post(end,last,1.221+dz,1.61+dz,.22,.201,iron,M.metal,8);
      post(end,last,3.636+dz,3.841+dz,.195,.216,gold,M.metal,8,!reflection);
      if(!reflection)for(let b of [front,last]){
        const h=b===front?1.904:3.366+dz;
        for(let i=0;i<3;i++)post(b===front?a:end,b,h+i*.086,h+i*.086+.093,.218,.227,'#b69360',M.cloth,8,false);
      }
      twine(a,end,1.98,front,last,.066,'#9f754c',reflection?3:max(4,Math.ceil(port*1.25)),min(.57,.142*thick+.089));
      if(!high)continue;
      // 扶柱只支撑人手与护绳，灯杆托在向外挑出的叉架上。让航灯照向崖外，
      // 也让登岸的小个伙伴与绕肩视线都能从两根矮桩中间穿过。
      const base=a;
      a=lampArm*k;
      const brace=(l,r,z,h,d,w,c,top)=>{
        if(l>r){const temp=l;l=r;r=temp;const old=z;z=h;h=old;}
        const A=[l,front-w,z],B=[r,front-w,h],C=[r,front+w,h],D=[l,front+w,z];
        const bottom=([i,j,k])=>[i,j,k-d];
        const [E,F,H,I]=[A,B,C,D].map(bottom);
        q(A,B,C,D,top);q(F,E,I,H,dark);
        q(B,A,E,F,c);q(D,C,H,I,c);q(A,D,I,E,dark);q(C,B,F,H,c);
      };
      brace(base-k*.082,a+k*.218,2.419,2.561,.251,.151,fir,'#ad8152');
      brace(base+k*.036,a,1.123,2.362,.249,.113,dark,fir);
      post(a,front,2.273,7.86,.209,.147,dark,M.plank,reflection?4:8);
      if(!reflection){
        post(a,front,2.227,2.751,.241,.231,iron,M.metal,8);
        post(a,front,2.66,2.752,.243,.24,gold,M.metal);
        post(a,front,2.946,3.107,.213,.193,'#a6865c',M.cloth);
      }
      // 遮雨帽、檐下的航灯和分地配色的燕尾信旗。
      if(reflection){
        post(a,front,4.237,5.268,.361,.424,'#f6cd86',M.glow);
        post(a,front,5.268,5.724,.566,.2,iron,M.metal);
      }else for(const [h,H,r,R,c,mat] of [[3.915,4.029,.246,.234,gold,12],[4.017,4.26,.246,.448,iron,12],
        [4.237,4.345,.463,.461,gold,12],[4.324,5.268,.361,.424,'#f6cd86',6],
        [5.26,5.384,.566,.601,iron,12],[5.38,5.724,.603,.2,'#486466',12],[5.697,5.784,.23,.23,gold,12],
        [7.71,7.856,.205,.221,gold,12],[7.83,8.228,.206,.034,gold,12]])
        post(a,front,h,H,r,R,c,mat);
      if(!reflection)for(let r=0;r<4;r++)post(a+.342*cos(r*PI/2),front+.342*sin(r*PI/2),4.24,5.311,.042,.042,iron,M.metal,5,false);
      const F=(u,h)=>p(a+k*(.167+2.46*u-.615*(1-abs(h*2-1))*u*u),front+.264*sin(6.23*u+.17*j)*u,7.481-1.414*h-.23*u+.122*sin(u*6.89));
      if(reflection){
        for(const [t,w] of [[0,.5],[.5,1]])for(let i=0;i<3;i++){
          m.quad(F(i/3,t),F((i+1)/3,t),F((i+1)/3,w),F(i/3,w),trim,M.cloth);
        }
        continue;
      }
      for(let i=0;i<7;i++)for(let v=0;v<4;v++){
        const [t,u]=[0,.081,.5,.92,1].slice(v,v+2),x=i/7,y=(i+1)/7;
        m.quad(F(x,t),F(y,t),F(y,u),F(x,u),v===0||v===3||i===1?'#efdba5':trim,M.cloth);
      }
    }
    return m;
  }
  const abs=Math.abs;
  function get(s,ship=false){
    if(!s||!P.SKIFF3D||G.lost?.())return null;
    let item=cache.get(s);
    if(!item||item.gen!==G.generation()){
      item={gen:G.generation()};
      cache.set(s,item);
    }
    const slot=ship?'craft':'dock';
    if(!item[slot]){
      const m=ship?P.SKIFF3D.moored({...s.launch,docked:true}):walkway(s);
      if(ship)for(let i=0;i<m.m.length;i++)m.m[i]=(m.m[i]&31)+32*PK;
      item[slot]=G.upload(m);
    }
    cache.delete(s);cache.set(s,item);
    if(cache.size>2)drop(cache.keys().next().value);
    return item[slot];
  }
  function drop(s){
    const entry=cache.get(s);
    if(entry){G.release(entry.craft);G.release(entry.dock);cache.delete(s);}
  }
  // 空艇按收折的翼面、艉旗、舷缘、舵台和船首分段取上轮廓。横纵坐标是船体局部格，
  // 高度从龙骨算起。相机沿原机臂上移，绕到船侧露出岸线后按距离放回，不改用户输入。
  const stowed=[
    [-2.28,-.04,4.52,.439],[-1.65,.624,6.58,.334],[-1.12,-.793,4.901,.523],
    [-.458,-.782,3.714,.241],[-.463,.827,4.924,.612],[.568,.839,4.354,.489],
    [.895,-.207,4.417,.442],[1.37,-.613,4.213,.375],[1.283,.53,4.221,.399],
    [1.989,0,4.46,.504],[2.561,0,5.303,.272]
  ];
  function fade(t){
    if(t<=0)return 1;if(t>=1)return 0;
    return 1-t*t*(3-2*t);
  }
  function shoreLens(s,q,yaw,pitch,arm,anchor,boarding=false){
    if(!s||arm<1.71||pitch< -1.31)return;
    const h=s.launch,b=s.berth,dx=h.u-q.u,dy=h.v-q.v;
    if(abs(b.z-q.z)>8.4||dx*dx+dy*dy>(arm+9.5)**2)return;
    const x=cos(yaw),y=sin(yaw),behind=-dx*x-dy*y,lateral=dy*x-dx*y;
    const c=cos(h.yaw-yaw),a=sin(h.yaw-yaw);
    const blend=fade((abs(q.z-b.z)-5)/3.4)*fade((2.31-arm)/.6);
    let lower=pitch,shoulder=1;
    // 视线从靴底掠过遮挡物的顶部。用三角关系消去随俯角变化的水平退距，
    // 以实际肩高、船与岸的落差和镜臂长度计算，远端与左右留出平滑过渡。
    const test=(u,v,z,r,prop=0)=>{
      // 坡上两脚位于不同高度，环看时靠灯一侧的鞋尖还会伸出。
      if(boarding&&prop){r+=.078;z+=.051;}
      const run=behind-u*c+v*a,edge=abs(lateral+u*a+v*c)-r;
      const lead=prop===1?fade((edge-.132)/(.672+min(.31,.162*max(0,run-.56)))):
        prop===2?fade((edge-.249)/((u*(lateral+u*a+v*c)<0?1.52:1.095)+.123*max(0,run))):
        fade((edge-.259)/(.915+.113*max(0,run)));
      const w=blend*lead*
        fade((.29-run)/1.154)*fade((run-arm-r-.081)/1.83);
      if(!w)return;
      const up=z-q.z+.236;
      if(up<=0)return;
      // 靠近翼尖投影时取实物弧肩，不能把整片收翼的包围盒当成高墙。
      const f=max(.239,run-r*(prop?1:.132+.868*fade((edge+r-.154)/max(.25,r))))*K;
      const angle=Math.atan2(up,f)-Math.asin(min(.998,max(0,(anchor-q.z)*f/(K*arm*hypot(up,f)))));
      const gap=pitch+min(prop?1.352:1.229,angle);
      if(gap>-.066)lower=min(lower,pitch-w*(gap>.066?gap:(gap+.066)**2/.264));
      shoulder=min(shoulder,1-w);
    };
    for(const p of stowed)test(p[0],p[1],h.z+p[2],p[3]);
    const last=-headAlong/K,rise=(h.z-b.z+1.05)*(b.offset*K-headAlong)/(b.offset*K-2.30);
    for(const k of [-1,1])test(k*headPost/K,last,b.z+rise+2.311,.104,1);
    // 灯的挑臂离中线较远。单独让开矮柱，避免站在通道中央却一直俯视头顶。
    const shore=.18/K-b.offset,sign=s.ensign%2?1:-1;
    for(const k of [-1,1]){
      const side=k*shorePost/K;
      test(side,shore,b.z+2.58,.105,1);
      const span=last-shore;
      // 连着两根桩的护绳，斜视从栏内往外走时须把绳首也让过去。
      for(let i=1;i<=4;i++){
        const t=i/5;
        test(side+(k*headPost/K-side)*t,shore+span*t,b.z+2.05+rise*t,.075,1);
      }
    }
    test(sign*lampArm/K,shore,b.z+8.228,.119,2);
    test(sign*(lampArm+1.344)/K,shore,b.z+7.413,.471,2);
    shoulder=min(shoulder,1-blend*fade((abs(lateral+shore*c)-.819)/1.282)*
      fade((behind+shore*a-arm-.32)/1.79)*fade((-behind-shore*a)/1.857));
    return {pitch:lower,shoulder};
  }
  // 岸桩独立于地形上传。按真实横担、外挑灯柱和斜拉绳的局部位置检测，
  // 左右留出身体宽度，中央通往舷门。外伸的旗尖不在普通身高的行路范围。
  const limits=new Map();
  function overlap(s,p,u,v,z,height){
    const b=s.berth,du=u-b.u,dv=v-b.v;
    const x=du*p.dy-dv*p.dx,y=du*p.dx+dv*p.dy,h=z-b.z;
    const front=.18/K,end=b.offset-headAlong/K,side=shorePost/K;
    if(y<front-.57||y>end+.53||h+height<-.39||h>8.25)return 0;
    // 两根岸柱中的一根向外支起路灯。整段铜箍与木臂不能从中穿过。
    const a=x*p.sign,near=lampArm/K;
    let d=0;
    if(h<2.62){
      const q=a<0?a+side:a<side?a-side:max(0,a-near);
      d=.478**2-q*q-(y-front)**2;
    }
    if(h<8.25)d=max(d,.533**2-(a-near)**2-(y-front)**2);
    const t=max(0,min(1,(y-front)/(end-front)));
    const gap=Math.abs(x)-(side+(headPost/K-side)*t);
    if(h<p.rise*t+2.36)d=max(d,.407**2-gap*gap-(y-front-(end-front)*t)**2);
    return d;
  }
  function contact(id,u,v,z,height,previous){
    const s=A.get(id);
    if(!s||v<s.berth.v-3||Math.abs(u-s.berth.u)>s.berth.offset+2)return false;
    let p=limits.get(s);
    if(!p){
      p={dx:cos(s.berth.out),dy:sin(s.berth.out),sign:s.ensign%2?1:-1,rise:s.launch.z-s.berth.z+1.05};
      limits.set(s,p);
    }
    const d=overlap(s,p,u,v,z,height);
    // 旧位置若恰好在柱内，每一步都能朝净空增加的方向走出，不能从相反方向继续挤入。
    return d>0&&(!previous||d>=overlap(s,p,previous.u,previous.v,z,height)-1e-9);
  }
  // 接近岸边时在手能触到的距离提示登船。视线回到陆地后其他动作优先。
  function facing(s,f){
    if(!s||!f||f.swim||f.air||f.fish||f.auto||f.work||f.pose||f.voyage)return false;
    const {u,v,z,out}=s.berth,dx=f.q.u-u,dy=f.q.v-v;
    const along=dx*cos(out)+dy*sin(out),across=dy*cos(out)-dx*sin(out);
    return abs(f.q.z-z)<2.9&&abs(across)<1.56&&along>-2.4&&along<s.berth.offset&&cos(f.yaw-out)>.418;
  }
  P.MOORING={PK,get,walkway,facing,contact,shoreLens,reset:()=>{for(const s of cache.keys())drop(s);}};
})();
