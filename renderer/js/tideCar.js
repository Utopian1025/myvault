/* 双向潮汐车。x、y 为车内走动的格，z 从轨面起算。所有实体和乘客在车内同一坐标系，
 * 不做相机朝向假窗。木框留空，透过去看到的是实际的海面、天光和岛屿。 */
(function buildTideCar(){
  'use strict';
  const P=window.PP,K=2.83/1.155,{abs,min,max,sin,cos,hypot,PI,sqrt}=Math,TAU=2*PI;
  const signs=[-1,1],floor=2.85,pad=1.13,car=8133,firstChair=8140;
  const axles=Object.freeze([-7.96,-5.64,5.64,7.96]),halfGauge=1.48,radius=.458,flange=.516,flangeOffset=.161;
  const clamp=(t,a=0,b=1)=>max(a,min(b,t)),ease=t=>(t=clamp(t),t*t*(3-2*t));
  const lerp=(a,b,t)=>a+(b-a)*t,turn=(b,a)=>Math.atan2(sin(b-a),cos(b-a));

  // 就坐和自动步行时躯干固定，双眼和头颈分担左右回望。自由站立仍然可以转身。
  const shoulder=112*PI/180,glance=a=>clamp(a||0,-shoulder,shoulder);

  // 一扇窗配一席，左右两个半车厢对称。两席之间留出能靠近窗边的空间。
  // approach 为通道口的站位，坐下和起身来回走同一条弧线。
  const seats=[];
  for(const end of signs)for(const side of signs)for(const outer of [false,true]){
    const id=seats.length,x=end*(outer?7.198:3.611),y=side*2.017,sign=outer?-end:end;
    const yaw=Math.atan2(.922*side,.387*sign);
    const approach=Object.freeze({x:x+sign*1.483,y:side*1.346,z:floor,yaw});
    seats.push(Object.freeze({id,x,y,z:floor+pad,yaw,approach,side,end}));
  }
  Object.freeze(seats);
  // 靠背和坐面的向外偏移轮廓。只保留从过道这一侧看见的下缘，避免在椅角后
  // 留下能斜着挤进去，却不能向过道横移的缝；窗前两椅之间仍能直接站立。
  const ends=[],lines=[];
  for(const s of seats)if(s.x>0&&s.y>0){
    const c=cos(s.yaw),v=sin(s.yaw);
    const point=(x,y)=>[s.x+x*c-y*v,s.y+x*v+y*c];
    for(const [a,b,r,R] of [[-.862,-.716,.511,.854],[-.511,.216,.619,.845]]){
      const rect=[point(a,-r),point(b,-r),point(b,r),point(a,r)];
      for(let i=0;i<4;i++){
        const [x,y]=rect[i],[u,w]=rect[(i+1)%4],dx=u-x,dy=w-y;
        ends.push({x,y,r:R*R});
        if(dx<=0)continue;
        const k=R/hypot(dx,dy);
        lines.push({a:x+dy*k,b:u+dy*k,y:y-dx*k,slope:dy/dx});
      }
    }
  }
  function walkable(x,y,door=0){
    const a=abs(x),b=abs(y);
    if(b>1.853)return a<=.737&&(b<=2.028||b<=3.28&&y*door>0);
    if(!Number.isFinite(a+b)||a>8.471)return false;
    if(x*y>0&&hypot(max(0,8.83-a),max(0,.918-b))<.893)return false;
    if(a<1.718||b<.152)return true;
    for(const p of ends){
      const dx=a-p.x,dy=max(0,p.y-b);
      if(dx*dx+dy*dy<p.r)return false;
    }
    for(const l of lines)if(a>=l.a&&a<=l.b&&b>l.y+(a-l.a)*l.slope)return false;
    return true;
  }

  // 只帮沿通道向前的人顺着椅背弧线收一步。横穿、退出车门和取消寻路仍由玩家决定。
  // 修正的步长不超过原意，停在正中时没有额外侧移，也不会替人踏出另一侧车门。
  function guideStep(x,y,nextX,nextY,door=0){
    if(!Number.isFinite(x+y+nextX+nextY)||!walkable(x,y,door))return null;
    if(walkable(nextX,nextY,door))return [nextX,nextY];
    const dx=nextX-x,dy=nextY-y,len=hypot(dx,dy);
    if(abs(dx)<.0001||abs(dx)<abs(dy)||abs(y)>2.028||abs(nextX)>8.471||len>.185)return null;
    const sign=Math.sign(y);
    for(let j=1;j<=12;j++){
      const a=PI*j/24;
      const u=x+Math.sign(dx)*len*cos(a),v=sign*max(0,abs(y)-len*sin(a));
      if(walkable(u,v,door))return [u,v];
    }
    return null;
  }

  // sat 是真正坐下的程度。先从过道跨到座前，身体朝向窗外，再屈膝。
  // 在窗边转头时只转动视线，座位、靴子和手腕都留在原来的骨架上。
  const aisleTail={dog:.541,monkey:.502,parrot:-.594,dragon:.352,shark:.237};
  function pose(p,o={}){
    const t=o.t||0,s=o.bench||seats[o.seat],q=s?clamp(o.sit||0):0;
    const seatZ=o.bench?s.z-floor:pad;
    const approach=q>0?s.approach:null,step=ease(q/.582),sat=ease((q-.398)/.602);
    const settle=ease((q-.338)/.662);
    let x=o.x??approach?.x??0,y=o.y??approach?.y??0,z=o.z??floor;
    const facing=o.yaw??approach?.yaw??0;
    let yaw=facing,d=o.distance||0,swing=clamp(o.speed||0),dir;
    if(approach){
      const sx=cos(s.yaw),sy=sin(s.yaw);
      // 站台长凳前方是空地，沿面向车厢的法线退半步，不走车内双椅间的侧向弧线。
      const front=o.bench?[s.x+sx*.58,s.y+sy*.58]:[s.x+sx*1.412,s.y+sy*.294];
      x=lerp(lerp(approach.x,front[0],step),s.x,settle);
      y=lerp(lerp(approach.y,front[1],o.bench?step:ease(q/.401)),s.y,settle);
      z=floor+sat*seatZ;
      yaw=s.yaw;
      const dx=front[0]-approach.x,dy=front[1]-approach.y,length=hypot(dx,dy)||1;
      // 沿座前侧身移步，两脚朝窗边。按前后/左右分别分配这一步，抬靴不蹭座缘。
      dir=[(dx*sx+dy*sy)/length,(dy*sx-dx*sy)/length];
      d=step*length;
      swing=.682*sin(PI*step);
    }
    const windowSeat=ease((sat-.486)/.514);
    const origin=[x,y,z],look=s?turn(s.yaw,facing)*step+facing:yaw;
    const move={t,yaw,origin,anim:sat>0?'sit':swing>.005?'walk':'idle',seated:sat,seatZ,
      lookAside:.829*sin(.786*glance(o.lookYaw)),
      d,dir,strength:swing,tuck:1-sat,roomFold:1-sat,pitch:clamp(o.pitch||0,-.75,.63),
      rest:{lap:true,windowSeat,collar:true,tailOnPad:true,chairArms:true,toeRoom:o.bench?undefined:1.736},
      lean:.142*sin(PI*sat)+.037*sat-.048*windowSeat};
    const hero=p?P.FOLK_BODY.heroPose(p,0,move):null;
    if(hero){
      const h=hero.headMove;
      h.wallFold=1-sat;h.hall=true;
      // 车厢内通道窄。尾巴自然垂下，跨过座沿时先提起再盘到腿侧。
      h.tailPitch+=lerp(aisleTail[p.d.species]??-.398,.39,ease(q/.227))*(1-sat);
      // 室内没有顶风。巾角沿背部向下垂，转身经过门柱时不会向后飞出。
      const B=hero.rig.bones,{compose,local,rotate}=P.FOLK_RIG.math;
      if(B.scarf&&B.streamer&&(sat<1||o.bench)){
        // 站台的长椅共用直靠背，斜坐时让两截巾角从肩后向内拢，再垂入背后空隙。
        // 保留呼吸和风动的相对角度。起立沿相同路径展开，不依赖相机或帧率。
        const tuck=o.bench?sat:0,before=B.scarf;
        const after=compose(before,[0,0,0],(.657+.534*swing)*(1-sat)+.51*tuck,-1.236*tuck,.346*tuck);
        const axes=before.slice(1),dot=P.FOLK_RIG.math.dot;
        B.streamer=B.streamer.map((v,i)=>i?rotate(after,axes.map(d=>dot(d,v))):
          P.FOLK_RIG.math.at(after,...local(before,v)));
        B.scarf=after;
      }
    }
    const local=a=>[x+(a[0]*cos(yaw)-a[1]*sin(yaw))/K,y+(a[0]*sin(yaw)+a[1]*cos(yaw))/K,z+a[2]];
    const eyes=local(hero?.eye||[.411,0,6.039-1.787*sat]);
    return {hero,origin,eyes,yaw,look,focus:[x,y,eyes[2]-1.032],sit:sat};
  }
  function passenger(mesh,pose,first=false){
    if(!pose.hero)return false;
    const pick=mesh.pick,sway=mesh.sway;
    mesh.pk(0);mesh.sway=0;
    try{return P.FOLK_BODY.putHero(mesh,pose.hero.p,pose.hero,first);}
    finally{mesh.pk(pick);mesh.sway=sway;}
  }

  // 海风里先见搪青的车体，窗下是被掌心磨亮的油木。只有车门合日、
  // 调速指针和常碰的短段保留暖亮色，雨槽、弯边和铆钉各有自己的材质。
  const ink='#293940',iron='#46555a',steel='#757d77',wood='#694e42',heart='#895a42',grain='#9e7153',
        honey='#b88861',biscuit='#c9a882',edge='#dfbc86',amber='#966b4d',bronze='#6d5547',brass='#ad805a',
        enamel='#30566c',marine='#457181',azure='#638d92',mist='#95b4ad',foam='#cfceb1',
        dusk='#355060',wool='#5c8292',selvage='#91adaf',linen='#dfc9a2',rust='#964234',red='#af5440',
        zinc='#889790',patina='#52726e',pearl='#b3c5ba',sun='#dc9b62',wear='#c09269';
  const X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
  const unit=a=>{const n=hypot(...a)||1;return [a[0]/n,a[1]/n,a[2]/n];};
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const vector=(a,b)=>[b[0]-a[0],b[1]-a[1],(b[2]-a[2])/K];
  const add=(a,b,d)=>[a[0]+d*b[0],a[1]+d*b[1],a[2]+d*b[2]*K];
  const move=(a,b,d,c,f)=>add(add(a,b,d),c,f);
  const seq=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n,i));
  const rgb=(c,k=1)=>P.g3.hex(c).map(v=>v*k);
  const tint=(a,b,w)=>{const A=rgb(a),B=rgb(b);return A.map((v,i)=>lerp(v,B[i],w));};

  // 门扶手、铃架、窗框和轮箍统一在等比截面里加工，不能直接把格数当高度。
  function workshop(mesh,low){
    const m=mesh,M=P.g3.MAT;
    const box=(x,y,z,u,v,h,c,mat=M.plank,top)=>
      m.box(min(x,u),min(y,v),min(z,h),max(x,u),max(y,v),max(z,h),c,mat,top);
    const tri=(a,b,c,mat)=>m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.c,b.c,c.c,mat);
    function sheet(nx,ny,point,c,mat=M.plank,sign=1){
      let prev;
      for(let j=0;j<=ny;j++){
        const v=j/ny,row=seq(nx,(u,i)=>{
          const U=vector(point(max(0,u-.002),v),point(min(1,u+.002),v));
          const V=vector(point(u,max(0,v-.002)),point(u,min(1,v+.002)));
          const n=unit(sign<0?cross(V,U):cross(U,V));
          return {p:point(u,v),n,c:typeof c==='function'?c(u,v,i,j):c};
        });
        if(prev)for(let i=0;i<nx;i++){
          if(sign>0){tri(prev[i],prev[i+1],row[i+1],mat);tri(prev[i],row[i+1],row[i],mat);}
          else{tri(prev[i+1],prev[i],row[i+1],mat);tri(row[i+1],prev[i],row[i],mat);}
        }
        prev=row;
      }
    }
    function pipe(points,r,c,mat=M.metal,n=7,cap=true){
      if(low)n=min(5,n);
      let prev,normal;
      const last=points.length-1;
      for(let j=0;j<=last;j++){
        const q=points[j],axis=unit(vector(points[max(j-1,0)],points[min(last,j+1)]));
        if(!normal||abs(normal[0]*axis[0]+normal[1]*axis[1]+normal[2]*axis[2])>.97)
          normal=abs(axis[2])<.85?Z:Y;
        const across=unit(cross(normal,axis));normal=unit(cross(axis,across));
        const radius=Array.isArray(r)?r[j]:r;
        const row=Array.from({length:n},(_,i)=>{
          const a=TAU*i/n,N=across.map((v,k)=>v*cos(a)+normal[k]*sin(a));
          return {p:add(q,N,radius),n:N,c:typeof c==='function'?c(j,i):c};
        });
        for(let i=0;i<n;i++){
          const l=(i+1)%n;
          if(prev){tri(prev[i],prev[l],row[l],mat);tri(prev[i],row[l],row[i],mat);}
          if(cap&&j===0)m.tri(q,row[l].p,row[i].p,row[i].c,mat);
          if(cap&&j===last)m.tri(q,row[i].p,row[l].p,row[i].c,mat);
        }
        prev=row;
      }
    }
    const rod=(a,b,r,c,mat,n=7,cap=true)=>pipe([a,b],r,c,mat,n,cap);
    const ring=(q,a,b,r,w,c,mat=M.metal,n=16,k=5)=>pipe(
      seq(low?min(n,10):n,t=>move(q,a,r*cos(TAU*t),b,r*sin(TAU*t))),w,c,mat,k,false);
    const stud=(q,r,c=brass,mat=M.metal,n=7)=>m.ball(...q,r,K*r,c,mat,low?3:4,n);
    return {m,M,low,box,sheet,pipe,rod,ring,stud};
  }

  // 一节车两个转向架，不把固定木裙板画成轮子。轮缘骑在轨头内侧，踏面严格落在轨顶。
  function underframe(w){
    const {m,M,box,rod,low}=w;
    box(-9.784,-2.767,2.451,9.784,2.767,2.583,ink,M.metal);
    for(const s of signs){
      const y=2.866*s;
      // 车体由两只中心销挂在摇枕上，侧梁留足回转间隙。
      m.cyl(6.8*s,0,2.309,2.471,.482,.537,iron,M.metal,low?8:14,true);
      const socket=(a,r)=>[6.8*s+r*cos(a),r*sin(a),2.309];
      for(let i=0,n=low?14:24;i<n;i++){
        const a=TAU*i/n,b=TAU*(i+1)/n;
        m.quad(socket(a,.331),socket(b,.331),socket(b,.482),socket(a,.482),steel,M.metal);
      }
      box(-9.49,y-.17,1.981,9.49,y+.17,2.671,enamel,M.metal);
      box(-9.394,y-.194,2.028,9.394,y+.194,2.191,amber,M.metal);
      box(-8.728,1.851*s,2.193,8.728,1.943*s,2.583,steel,M.metal);
      // 肚底的蓄电槽和卸水口，避开两侧车门。
      box(-4.11,1.184*s,1.119,4.11,1.94*s,2.413,iron,M.metal);
      box(-3.927,1.933*s,1.241,3.927,2.012*s,2.241,ink,M.metal);
      if(!low)for(const x of [-3.847,-2.511,-1.04,1.039,2.517,3.842]){
        box(x-.063,1.917*s,1.089,x+.063,2.07*s,2.319,steel,M.metal);
        box(x-.067,1.931*s,1.953,x+.067,2.078*s,2.026,bronze,M.metal);
      }
    }
  }
  // 电机悬在车轴内侧，轮缘与轨面由上面的轮廓决定。闸瓦在轮对靠中心一面，
  // 板簧的两端各有一只吊耳接到摇枕侧梁，避免弹片悬在车底。
  function runningGear(w){
    const {m,M,rod,box}=w,H=radius*K;
    box(-.807,-.18,1.956,.807,.179,2.119,iron,M.metal);
    for(const e of signs){
      const x=1.16*e,q=.803*e;
      rod([q,-.707,1.391],[q,.765,1.391],.259,dusk,M.metal,10);
      for(const d of [-.678,.728])rod([q,d-.028,1.391],[q,d+.031,1.391],.272,steel,M.metal,8,false);
      // 减速箱包住轴线及相邻的电机轴，车外侧不露出悬空的传动杆。
      rod([x,.583,H],[x,.917,H],.235,iron,M.metal,9);
      box(q-.063*e,.587,H-.343,x+.06*e,.884,1.712,iron,M.metal);
      box(q-.122,-.439,1.921,q+.102,.396,2.154,ink,M.metal);
      for(const side of signs){
        const Q=(x,d,h)=>[x*e,d*side,h];
        rod(Q(.594,2.033,1.706),Q(.805,1.967,1.226),.051,steel,M.metal,6,false);
        rod(Q(.603,1.984,1.72),Q(.603,2.134,1.72),.076,bronze,M.metal,8);
        rod(Q(.602,2.127,1.72),Q(.602,2.156,1.72),.046,brass,M.metal,6,false);
        const shoe=(i,k)=>{
          const a=i*.229-.279,r=radius+(k<2?.028:.086);
          return Q(1.16-r*cos(a),halfGauge+(k===0||k===3?-.061:.069),H+r*K*sin(a));
        };
        for(let j=0;j<4;j++){
          const k=(j+1)%4;
          for(let i=0;i<3;i++)m.quad(shoe(i,j),shoe(i+1,j),shoe(i+1,k),shoe(i,k),j===0?steel:iron,M.metal);
        }
        for(const i of [0,3])m.quad(shoe(i,0),shoe(i,1),shoe(i,2),shoe(i,3),iron,M.metal);
        rod(Q(.655,1.503,H+.061),Q(.674,1.927,1.436),.039,iron,M.metal,6,false);
      }
    }
  }

  // 地板和底框之间的卷边钢梁。横向加强件避开偏转最大的两架轮缘。
  function girders(w){
    const {m,M,box,rod}=w;
    for(const s of signs){
      const at=(x,y,h)=>[x,s*y,h];
      box(...at(-9.207,2.699,1.927),...at(9.207,2.93,2.023),ink,M.metal,steel);
      for(const e of signs){
        const q=(x,y,z)=>at(x*e,y,z);
        for(const x of [4.416,9.122]){
          box(...q(x-.064,.086,2.278),...q(x+.068,2.731,2.546),iron,M.metal);
          m.quad(q(x-.089,2.701,1.973),q(x-.089,2.715,2.362),
            q(x-.089,2.231,2.39),q(x-.089,2.38,2.203),steel,M.metal);
        }
        // 不把导管接在转向的横轴上。电池槽向内引到固定轴座，转台下再接牵引机。
        w.pipe([q(4.078,1.436,2.127),q(4.453,1.226,2.074),q(4.902,.229,2.193),
          q(5.739,.129,2.357),q(6.338,.11,2.417)],.043,bronze,M.metal,6,false);
        box(...q(4.021,1.364,1.998),...q(4.164,1.522,2.267),dusk,M.metal);
        // 端横梁承托车钩，弧端穿过木饰下的内骨架。
        box(...q(8.852,.033,2.148),...q(9.372,1.592,2.476),iron,M.metal);
        rod(q(9.34,1.208,2.253),q(9.95,1.184,2.813),.083,steel,M.metal,7,false);
        box(...q(4.237,2.969,1.934),...q(4.543,3.048,2.57),marine,M.metal);
        for(const z of [2.281,2.448])rod(q(4.349,3.029,z),q(4.349,3.071,z),.029,amber,M.metal,6);
        for(let i=0;i<4;i++){
          const x=1.21+i*.286;
          box(...q(x,2.013,1.563),...q(x+.157,2.041,1.824),steel,M.metal);
        }
      }
    }
  }


  // 每架独立旋转，真实轴线相对于转向架中心为 ±1.16 格。
  function trucks({lod=0}={}){
    const m=new P.g3.Mesh().pk(car),w=workshop(m,lod>0);
    const {M,low,box,rod}=w,axleZ=K*radius;
    if(!low)runningGear(w);
    box(-.182,-1.929,1.723,.182,1.929,2.13,iron,M.metal);
    m.cyl(0,0,2.086,2.333,.347,.391,low?iron:bronze,M.metal,low?8:14,true);
    if(!low)m.cyl(0,0,2.171,2.282,.454,.464,steel,M.metal,14,true);
    for(const x of [-1.16,1.16]){
      rod([x,-1.999,axleZ],[x,1.999,axleZ],.097,ink,M.metal,8);
      for(const s of signs){
        const p=(a,r,d)=>[x+r*cos(a),s*(halfGauge+d),axleZ+r*K*sin(a)];
        // 轨头比顶面更宽，轮缘还要为转向架两端的弦差让出一线游隙。
        const profile=low?[[-.186,.037],[-.186,.501],[-.143,.513],[-.118,radius],[.091,radius],[.111,.044]]:
          [[-.186,.047],[-.186,.487],[-flangeOffset,flange],[-.143,.513],[-.118,radius],
          [.091,radius],[.119,.431],[.118,.364],[.077,.327],[.078,.141],[.133,.122],[.142,.067]];
        const color=low?[ink,iron,steel,steel,ink]:[ink,iron,iron,steel,steel,iron,steel,iron,ink,iron,bronze];
        const n=low?12:20;
        for(let j=0;j<n;j++){
          const a=TAU*j/n,b=TAU*(j+1)/n;
          for(let i=0;i<profile.length-1;i++){
            const [d,r]=profile[i],[e,q]=profile[i+1];
            m.quad(p(a,r,d),p(b,r,d),p(b,q,e),p(a,q,e),color[i],M.metal);
          }
        }
      }
    }
    for(const t of signs){
      const x=0,d=1.931*t;
      box(x-1.428,d-.073,.927,x+1.428,d+.073,1.319,iron,M.metal);
      box(x-.732,d-.046,1.304,x+.732,d+.046,2.159,ink,M.metal);
      for(const k of signs){
        const u=x+k*1.16;
        box(u-.19,1.813*t,.827,u+.19,2.085*t,1.533,iron,M.metal);
        rod([u,t*2.086,axleZ],[u,t*2.148,axleZ],.102,bronze,M.metal,10);
        if(!low){
          rod([u,t*2.149,axleZ],[u,t*2.187,axleZ],.064,brass,M.metal,6);
          rod([u,1.884*t,1.407],[u+.403*k,1.91*t,2.032],.064,steel,M.metal,6);
          rod([.668*k,1.913*t,2.035],[1.568*k,1.916*t,2.037],.044,iron,M.metal,6);
        }
      }
      if(!low)box(x-.062,1.934*t,1.474,x+.062,2.077*t,2.049,steel,M.metal);
      if(!low)for(let j=0;j<4;j++){
        const d=.618-j*.083,a=1.721+j*.122;
        w.pipe(seq(5,u=>[x+(2*u-1)*d,2.032*t,a-.143*sin(PI*u)]),.041,j===3?bronze:iron,M.metal,5,false);
      }
    }
    return m.pk(0);
  }

  // 由同一条舷线推入木衬、推出护沿。两端圆角的竖柱都在舷线上，不占观景窗。
  const endX=8.732,endY=2.248,bend=.86,outer=endY+bend,front=endX+bend;
  function rail(e,s,h,d=0,c=0,end=false){
    const r=bend+d;
    if(end)return [e*(endX+r),s*c,h];
    return [e*(endX+r*sin(c)),s*(endY+r*cos(c)),h];
  }
  function shell(w){
    const {m,M,low,box}=w,n=low?3:9;
    box(-endX,-outer,2.538,endX,outer,2.818,heart,M.plank);
    for(const e of signs)for(const s of signs){
      const curve=(h,d)=>seq(n,t=>rail(e,s,h,d,t*PI/2));
      const half=(h,d,x=1.603)=>[[e*x,s*(outer+d),h],...curve(h,d),[e*(front+d),0,h]];
      const band=(v,c,mat=M.plank)=>{
        for(let k=1;k<v.length;k++){
          const l=v[k-1],r=v[k];
          for(let j=1;j<r.length;j++){
            if(s*e>0)m.quad(l[j-1],r[j-1],r[j],l[j],c,mat);
            else m.quad(l[j],r[j],r[j-1],l[j-1],c,mat);
          }
        }
      };
      // 靴底踩到真实木板，端台的拼接沿线延伸到前窗。门口没有高坎。
      const bottom=half(2.381,-.067),lip=half(2.563,.038),L=half(2.854,.009);
      band([bottom,lip],ink,M.metal);band([lip,L],bronze,M.metal);
      const base=curve(floor,0),q=[e*endX,s*endY,floor];
      for(let i=1;i<base.length;i++){
        if(e*s>0)m.tri(q,base[i],base[i-1],grain,M.plank);else m.tri(q,base[i-1],base[i],grain,M.plank);
      }
      box(e*endX,0,2.421,e*front,s*endY,floor,wood,M.plank,grain);
      const rim=(h,d)=>half(h,d);
      const outside=low?[[floor,0],[5.246,0,enamel]]:[
        [floor,0],[3.13,0,ink],[3.154,.024,iron],[3.233,.024,zinc],[3.258,0,patina],[4.329,0,enamel],
        [4.386,.016,marine],[4.644,.016,azure],[4.677,0,enamel],[4.738,0,pearl],[4.809,.031,bronze],
        [4.95,.031,grain],[5.062,.019,honey],[5.247,.011,wood]];
      for(let i=1;i<outside.length;i++){
        const [h,d]=outside[i-1],[H,D,c]=outside[i];
        band([rim(h,d),rim(H,D)],c,i>9?M.plank:M.metal);
      }
      band([rim(5.247,.011),rim(5.276,-.154)],honey);
      if(!low){
        band([rim(5.276,-.154),rim(5.116,-.154)],biscuit);
        band([rim(5.116,-.154),rim(4.996,-.089)],wood);
        band([rim(4.996,-.089),rim(3.023,-.089)],grain);
        band([rim(3.023,-.089),rim(floor,-.127)],wood);
        band([rim(4.802,-.091),rim(4.752,-.092)],biscuit);
        for(let j=0;j<23;j++){
          const x=1.749+j*.302;
          box(e*x,s*3.007,3.056,e*(x+.012),s*3.021,4.737,j%3?honey:heart);
        }
      }
      // 包住边柱的弯木。留两扇正面大窗，转角的窄窗仍看得见浮岛。
      for(const a of [0,PI/2]){
        const c=rail(e,s,5.228,-.012,a);
        w.rod(c,[c[0],c[1],12.55],.093,wood,M.plank,low?5:10);
        if(!low)for(const z of [5.254,11.746])w.rod(
          rail(e,s,z,-.012,a),rail(e,s,z+.298,-.012,a),.122,amber,M.metal,10);
      }
      const lipTop=half(12.383,.011),lintel=half(12.734,.035);
      band([lipTop,lintel],wood);
      if(!low)band([half(12.674,-.118),half(12.39,-.092)],honey);
      const hood=curve(11.924,0);
      band([hood,curve(12.451,.015)],marine,M.metal);
      if(!low)band([curve(12.526,-.095),curve(11.918,-.091)],grain);
      // 上收的铜包角，压住真缝，靠近两侧站台时不会碰门板。
      if(!low)for(const a of [.122,.786,1.442]){
        w.rod(rail(e,s,3.192,.013,a),rail(e,s,4.75,.013,a),.017,a>.4&&a<1?zinc:marine,M.metal,6);
      }
    }
    if(low)box(-endX,-outer,2.82,endX,outer,floor,grain,M.plank);
    else{
      // 长短相接的拼板，间隙里仍有一整层底木。中央候车区镶一条窄桦木边。
      deckInlay(w);
      const count=14,W=2*outer/count,woods=[honey,'#ac7852','#b8835c','#ac7a59','#b58b65'];
      for(let j=0;j<count;j++){
        const y=j*W-outer,mark=(j%3-1)*1.377;
        const line=[-endX,mark-4.681,mark,mark+4.19,endX];
        for(let l=0;l<4;l++){
          const a=line[l],b=line[l+1];
          const idx=m.w.length,code=64.2+2*j;
          box(a+.009,y+.008,2.816,b-.009,y+W-.008,floor,heart,M.plank,woods[(j*3+l)%woods.length]);
          // 踩踏和进水只留在步带与门边。沿木板顶点晕开，镜头贴地不会浮出第二层木片。
          for(let h=0;h<6;h++){
            const i=3*(idx+h),u=abs(m.p[i]),v=abs(m.p[i+1]);
            const wear=.084*ease(1.12-v),salt=.151*ease((v-1.41)*.706)*ease((2.414-u)*.75);
            m.w[idx+h]=-code-(h===2||h>=4?.993:.007);
            for(let n=0;n<3;n++)m.c[i+n]*=.884+.086*ease(3-v)+wear*(.79+.21*n)-salt*(1.249-.302*n);
          }
        }
      }
      for(const s of signs){
        box(-1.599,3.087*s,2.476,1.599,3.278*s,floor,iron,M.metal,amber);
        for(let j=0;j<3;j++)box(-1.597,s*(3.11+j*.058),floor,1.597,s*(3.134+j*.058),floor+.017,ink,M.metal);
        box(-8.976,s*.783,floor,8.976,s*.821,floor+.013,biscuit);
        box(-8.976,s*.836,floor,8.976,s*.859,floor+.013,wood);
        box(1.34*s,-3.077,floor,1.394*s,3.077,floor+.012,biscuit);
      }
    }
  }

  // 门中线用实板拼一圈小罗盘，低于两侧桦木压条，靴子不需要跨坎。
  function deckInlay(w){
    const {m,M}=w;
    const at=(a,r,h=.008)=>[r*cos(a),r*sin(a),floor+h];
    const band=(a,b,l,r,c,mat=M.plank,h=.008)=>m.quad(at(a,l,h),at(a,r,h),at(b,r,h),at(b,l,h),c,mat);
    for(let i=0;i<32;i++){
      const a=i*PI/16,b=(i+1)*PI/16;
      m.tri(at(a,.137),at(a,.553),at(b,.553),i%8<4?grain:'#a9714a',M.plank);
      m.tri(at(a,.137),at(b,.553),at(b,.137),i%8<4?grain:'#a9714a',M.plank);
      band(a,b,.555,.623,wood);band(a,b,.621,.645,amber,M.metal,.011);
      if(!(i%4))band(a-.031,a+.031,.56,.634,biscuit,M.plank,.012);
    }
    for(let i=0;i<8;i++){
      const a=i*PI/4;
      const center=at(a,.091,.012),tip=at(a,i%2?.368:.532,.012);
      m.tri(center,at(a-.521,.207,.012),tip,i%2?wood:marine,M.plank);
      m.tri(center,tip,at(a+.521,.207,.012),i%2?honey:linen,M.plank);
      m.tri(at(a,0,.014),at(a,.131,.014),at(a+PI/4,.131,.014),i%2?amber:brass,M.metal);
    }
    // 门边的短黄铜起子座和两侧浅色磨痕，都嵌在原木上。
    for(const e of signs)for(const s of signs){
      const g=(x,y,d=.009)=>[e*x,s*y,floor+d];
      m.quad(g(1.289,.744),g(1.44,.744),g(1.44,.862),g(1.289,.862),bronze,M.metal);
      m.quad(g(1.312,.807,.014),g(1.366,.756,.014),g(1.417,.807,.014),g(1.366,.852,.014),brass,M.metal);
      for(const y of [2.934,2.998]){
        m.quad(g(.077,y),g(1.265,y),g(1.265,y+.017),g(.077,y+.017),amber,M.metal);
      }
    }
  }

  // 铅线止于边框，中央大窗没有覆在风景上的透明贴片。半圆顶与木质窗台相接。
  function windows(w){
    const {m,M,low,rod,pipe,box}=w;
    function arch(point,a,b,sg,high=12.192){
      const n=low?5:14;
      const curve=(t,d,h)=>point(lerp(a,b,t),d,high-.742*(1-sin(PI*t)**.661)+h);
      const strip=(D,H,d,h,c,mat)=>{
        for(let j=0;j<n;j++){
          const A=curve(j/n,D,H),B=curve((j+1)/n,D,H);
          const C=curve((j+1)/n,d,h),E=curve(j/n,d,h);
          if(sg>0)m.quad(A,B,C,E,c,mat);else m.quad(E,C,B,A,c,mat);
        }
      };
      const fill=(d,offset,H,c,mat,sign)=>{
        for(let j=0;j<n;j++){
          const A=curve(j/n,d,offset),B=curve((j+1)/n,d,offset);
          const C=point(lerp(a,b,(j+1)/n),d,H),E=point(lerp(a,b,j/n),d,H);
          if(sign>0)m.quad(A,E,C,B,c,mat);else m.quad(A,B,C,E,c,mat);
        }
      };
      fill(0,.066,12.419,marine,M.metal,sg);
      if(low)return;
      fill(-.084,0,12.462,grain,M.plank,-sg);
      strip(-.084,0,-.141,-.097,biscuit,M.plank,sg);
      strip(-.141,-.097,-.13,-.19,wood,M.plank,sg);
      strip(-.13,-.19,.004,-.146,heart,M.plank,sg);
      strip(.004,-.146,.025,-.061,azure,M.metal,sg);
      strip(.025,-.061,0,.071,patina,M.metal,sg);
      for(const l of [a+.017,b-.017]){
        rod(point(l,-.086,5.248),point(l,-.086,high-.551),.054,wood,M.plank,8,true);
        rod(point(l,-.13,5.421),point(l,-.13,high-.767),.012,biscuit,M.plank,5,false);
      }
      // 外沿的青灰榫头朝下导雨。只画窗框的上角，不把图案铺到窗心。
      for(const u of [a+.176,b-.176]){
        const x=point(u,.008,12.371),l=point(u-.057,.008,12.277);
        const r=point(u+.057,.008,12.277),z=point(u,.012,12.091);
        m.quad(x,l,z,r,mist,M.metal);
      }
    }
    for(const e of signs){
      const p=(v,d,h)=>[e*(front+d),e*v,h];
      arch(p,-endY,endY,-1,12.251);
      // 端面正中不立柱，前望轨道和暮色。
      if(!low)for(const s of signs){
        const Y=s*1.595;
        rod(p(Y,-.059,5.231),p(Y,-.059,11.996),.047,honey,M.plank,8);
        rod(p(Y,0,5.291),p(Y,0,12.138),.027,bronze,M.metal,6);
      }
      for(const s of signs){
        const at=(x,d,h)=>[e*x,s*(outer+d),h];
        const pier=5.42;
        arch(at,1.762,pier-.066,e*s);
        arch(at,pier+.066,endX,e*s);
        for(const j of [1.685,pier]){
          box(e*(j-.079),s*(outer-.133),floor,e*(j+.079),s*(outer+.017),12.571,wood);
          if(low)continue;
          box(e*(j-.042),s*(outer-.151),5.29,e*(j+.042),s*(outer-.133),11.533,honey);
          box(e*(j-.05),s*(outer+.018),5.224,e*(j+.05),s*(outer+.033),11.569,enamel,M.metal);
          for(const h of [5.246,11.376]){
            box(e*(j-.081),s*(outer-.163),h,e*(j+.081),s*(outer+.036),h+.176,h>10?patina:steel,M.metal);
            w.stud(at(j,-.167,h+.089),.021,bronze,M.metal,6);
          }
        }
        if(!low){
          // 门洞内扶手沿窗柱回弯。铜皮在手握处磨得更亮。
          const y=outer-.215;
          const h=(x,d,z)=>[e*x,s*(y+d),z];
          const handle=[patina,bronze,amber,bronze,brass,wear,brass,bronze,amber,bronze,patina];
          pipe([h(1.7,.116,4.023),h(1.7,0,4.023),...[4.184,4.918,5.24,6.268,7.25,7.774,8.236]
            .map(z=>h(1.7,-.052,z)),h(1.7,0,8.401),h(1.7,.116,8.401)],.037,j=>handle[j],M.metal,8);
          for(const z of [4.799,7.761])rod(h(1.7,-.052,z),h(1.7,-.052,z+.158),.047,bronze,M.metal,8);
          box(e*1.604,s*(outer-.117),4.097,e*1.679,s*(outer+.009),4.342,bronze,M.metal);
        }
      }
    }
    for(const s of signs){
      if(!low)nameplate(w,s);
      box(-1.78,s*(outer-.176),12.336,1.78,s*(outer+.036),12.731,wood);
      box(-3.418,s*(outer+.034),12.344,3.418,s*(outer+.164),12.601,enamel,M.metal);
      if(!low)box(-3.371,s*(outer+.154),12.304,3.371,s*(outer+.169),12.413,steel,M.metal);
    }
  }

  function vault(w){
    const {m,M,low,sheet,pipe,rod,box}=w;
    // 顶板的截面共用同一个余弦拱，雨槽在左右低处，舱内的横肋也贴着这片木拱。
    const arc=(u,v,inset=0)=>{
      const a=PI*(v-.5),s=sin(a),c=cos(a),x=2*u-1;
      return [x*(9.736-.782*abs(s)**14-inset*.391),
        s*(3.228-inset*.693),12.401+(.082+.079*(1-inset/.286))*x**6+
        c*(1.732+.121*x**4)-inset*c*K];
    };
    const n=low?12:36;
    sheet(low?3:8,n,arc,(x,v)=>rgb(enamel,.879+.162*sin(PI*v)),M.metal);
    if(!low){
      sheet(6,n,(u,v)=>arc(u,v,.263),(u,v)=>rgb(grain,.881+.217*sin(PI*v)),M.plank,-1);
      for(const x of [-8.644,-5.423,-1.683,1.683,5.423,8.644]){
        const at=(v,d=.277)=>{const p=arc(.5+.05*x,v,d);p[0]=x;return p;};
        const beam=seq(18,u=>at(u));
        pipe(beam,.079,wood,M.plank,6);
        pipe(seq(18,u=>at(u,.344)),.019,honey,M.plank,4);
      }
      for(const v of [.142,.317,.683,.858]){
        pipe(seq(8,u=>arc(u,v,.377)),.032,honey,M.plank,6);
      }
      for(let i=-6;i<=6;i++){
        const x=4.843+i*.756;
        const u=.5+(x-4.843)/10.027;
        pipe(seq(14,v=>arc(u,v,-.011)),.021,marine,M.metal,4,false);
      }
      for(const s of signs){
        const bottom=arc(.5,s>0?1:0);
        const d=s*(abs(bottom[1])-.019);
        pipe(seq(10,u=>[17.96*(u-.5),d,12.473+.102*(2*u-1)**6]),.047,bronze,M.metal,7);
        // 天顶两条雨水脊之间留着圆头气窗，黄铜罩上有暗色隔片。
        pipe(seq(14,u=>arc(u,.5+s*.095,-.013)),.031,bronze,M.metal,6);
        for(const cx of [2.689,6.839]){
          const x=s*cx,h=arc(.5+x/19.42,.5)[2];
          m.cyl(x,0,h-.072,h+.203,.369,.341,ink,M.metal,16,true);
          for(let j=0;j<12;j++){
            const c=cos(j*TAU/12),d=sin(j*TAU/12);
            rod([x+.351*c,.351*d,h+.004],[x+.349*c,.349*d,h+.219],.017,amber,M.metal,5,false);
          }
          m.cyl(x,0,h+.207,h+.285,.398,.391,amber,M.metal,18,true);
          m.ball(x,0,h+.237,.393,.218,marine,M.metal,5,17);
        }
      }
    }
    for(const e of signs){
      const end=e>0?1:0;
      const base=(v,d)=>{const q=arc(end,v,d);q[2]=12.386;return q;};
      for(let j=0;j<n;j++){
        const a=j/n,b=(j+1)/n,L=arc(end,a),R=arc(end,b),A=base(a,0),B=base(b,0);
        if(e>0)m.quad(A,B,R,L,enamel,M.metal);else m.quad(L,R,B,A,enamel,M.metal);
        if(low)continue;
        const l=arc(end,a,.263),r=arc(end,b,.263);
        if(e>0)m.quad(l,r,base(b,.263),base(a,.263),wood,M.plank);
        else m.quad(l,base(a,.263),base(b,.263),r,wood,M.plank);
      }
      if(!low){
        pipe(seq(24,v=>arc(end,v)),.048,azure,M.metal,6,true);
        pipe(seq(24,v=>arc(end,v,.261)),.051,grain,M.plank,6,true);
        // 低于天光的内灯，两端共用一对细吊链，玻璃与灯托都在梁底。
        const x=e*3.432;
        for(const d of signs)rod([x,.227*d,12.748],[x,.227*d,13.605],.023,bronze,M.metal,6);
        m.cyl(x,0,12.519,12.611,.298,.338,brass,M.metal,20,true);
        m.cyl(x,0,12.606,12.842,.337,.286,bronze,M.metal,20,true);
      }
    }
  }

  // 上盘有软塌陷，坐骨落在垫心；靠背抬高，留出围巾和尾巴落下的空间。
  function chair(w,s){
    const {m,low,M,rod,pipe}=w,c=cos(s.yaw),v=sin(s.yaw);
    m.pk(firstChair+s.id);
    const at=(x,y,h)=>[s.x+x*c-y*v,s.y+x*v+y*c,s.z+h];
    const power=t=>Math.sign(t)*abs(t)**.612;
    const n=low?8:24;
    const seatAt=(u,r,h)=>at(-.136+(cos(u)>0?.323:.408)*r*power(cos(u)),.635*r*power(sin(u)),h);
    const plank=(u,h)=>at(-.771+.086*u*u-.018*h,.493*u,h);
    const L=['#527e89','#557983','#4b7183','#577983'][s.id%4],H=tint(L,pearl,.304);
    // 不在狭窄过道边放伸出的扶手。两块弧木从垫底承重，靠背有独立的木带。
    for(const d of signs){
      const y=d*.446;
      // 榉木架沿坐垫下缘剜出浅拱，脚尖落在同一块地板上。靠背弯榫穿到后腿，
      // 侧面留出通风和擦洗的净空；脚根包两圈铁片，少量磨亮只留在外角。
      const cuts=low?[[-.445,-pad],[-.352,-pad],[-.284,-.72],[-.07,-.72],[.014,-pad],[.103,-pad]]:
        [[-.446,-pad],[-.358,-pad],[-.34,-.941],[-.315,-.803],[-.286,-.722],[-.216,-.665],
          [-.139,-.659],[-.087,-.686],[-.031,-.77],[.004,-.941],[.021,-pad],[.102,-pad]];
      const edge=(j,q,z=cuts[j][1])=>at(cuts[j][0],y-(d-q)*.042,z);
      for(let j=1;j<cuts.length;j++){
        const a=j-1,b=j,z=-.408;
        for(const q of signs){
          const l=q>0?a:b,r=q>0?b:a;
          m.quad(edge(l,q,z),edge(r,q,z),edge(r,q),edge(l,q),q===d?wood:heart,M.plank);
        }
        m.quad(edge(a,1),edge(b,1),edge(b,-1),edge(a,-1),bronze,M.plank);
        if(j===cuts.length-1)m.quad(edge(0,1,z),edge(0,-1,z),edge(j,-1,z),edge(j,1,z),wood,M.plank);
      }
      for(const j of [0,cuts.length-1]){
        const q=j?1:-1;
        m.quad(edge(j,q),edge(j,q,-.408),edge(j,-q,-.408),edge(j,-q),grain,M.plank);
        if(!low){
          const x=cuts[j][0],u=cuts[j-q][0];
          // 脚铁只在外露面收边，不在踩踏面加厚。
          const tag=(u,h)=>at(u,y+d*.005,h);
          m.quad(tag(x,-1.129),tag(u,-1.129),tag(u,-1.009),tag(x,-1.009),iron,M.metal);
          m.quad(tag(x,-1.009),tag(u,-1.009),tag(u,-.985),tag(x,-.985),steel,M.metal);
        }
      }
      const crook=low?[at(-.431,y,-.569),at(-.774,y,-.375),at(-.81,y,.263),plank(d*.91,1.735)]:
        [at(-.421,y,-.573),at(-.637,y,-.51),at(-.737,y,-.428),at(-.796,y,-.26),
          at(-.812,y,-.022),at(-.793,y,.321),plank(d*.91,.829),plank(d*.91,1.735)];
      pipe(crook,low?.051:[.067,.061,.058,.056,.054,.054,.05,.05],wood,M.plank,6,true);
      if(!low){
        // 下面用两枚齐平的穿榫，避免单边亮杆凸出椅腿。
        const inlay=(x,h,j,r=.018)=>at(x+r*cos(j*TAU/6),y+d*.002,h+K*r*sin(j*TAU/6));
        for(const h of [-.609,-.879]){
          for(let j=1;j<5;j++)m.tri(inlay(.058,h,0),inlay(.058,h,j),inlay(.058,h,j+1),grain,M.plank);
        }
        // 弯木外侧只露铆钉的圆头，内段已经沉入木中。
        const peg=j=>at(-.719+.033*cos(j*TAU/8),y+d*.031,.947+.08*sin(j*TAU/8));
        for(let j=0;j<8;j++)m.tri(peg(j),peg(j+1),at(-.719,y+d*.059,.947),amber,M.metal);
      }
    }
    const shape=low?[[-.481,.807,wood],[-.374,.975,grain],[-.097,.99,L],[.011,.664,L]]:
      [[-.51,.817,wood],[-.414,.951,wood],[-.391,.998,honey],[-.323,1,grain],
       [-.304,.924,dusk],[-.146,.993,L],[-.047,.949,L],[.006,.833,H],[.024,.542,L]];
    for(let j=0;j<n;j++){
      const u=j*TAU/n,V=(j+1)*TAU/n;
      for(let i=1;i<shape.length;i++){
        const [a,r]=shape[i-1],[b,R,tone]=shape[i];
        m.quad(seatAt(u,r,a),seatAt(V,r,a),seatAt(V,R,b),seatAt(u,R,b),
           tone,i<=(low?1:3)?M.plank:M.cloth);
      }
      const [top,r]=shape.at(-1);
      m.tri(seatAt(u,r,top),seatAt(V,r,top),at(-.113,0,.009),L,M.cloth);
      m.tri(seatAt(V,shape[0][1],shape[0][0]),seatAt(u,shape[0][1],shape[0][0]),
        at(-.113,0,-.521),wood,M.plank);
    }
    const N=low?4:10;
    const back=(u,t,d)=>{
      const h=.661+1.348*t+.286*(1-u*u)*t;
      const x=-.772+.086*u*u-.018*h+d;
      return at(x,.493*u,h);
    };
    for(let j=0;j<N;j++){
      const a=2*j/N-1,b=2*(j+1)/N-1;
      for(const f of [-.061,.021]){
        const A=back(a,0,f),B=back(b,0,f),C=back(b,1,f),D=back(a,1,f);
        if(f>0)m.quad(A,B,C,D,honey,M.plank);else m.quad(A,D,C,B,j%3?grain:heart,M.plank);
      }
      for(const t of [0,1])m.quad(back(a,t,-.061),back(b,t,-.061),back(b,t,.021),back(a,t,.021),biscuit,M.plank);
    }
    for(const d of signs)m.quad(back(d,0,-.061),back(d,1,-.061),back(d,1,.021),back(d,0,.021),heart,M.plank);
    if(!low){
      const pillow=(q,t)=>{
        const x=(q-.5)*1.862;
        return back(x,.069+.827*t,.025+.111*(sin(PI*q)*sin(PI*t))**.39);
      };
      w.sheet(9,4,pillow,(x,y)=>!x||x===1||!y||y===1?dusk:L,M.cloth);
      // 靠背的弧木是榫合的。外侧的两条梨木细边顺木纹收口，内侧只有软绒和缝线。
      const seam=(t,u)=>back(u,t,-.065);
      for(const [t,k,c] of [[.102,.026,heart],[.148,.018,honey],[.781,.018,amber],[.816,.045,heart]]){
        for(let j=0;j<10;j++){
          const a=j*.196-.98,b=a+.196;
          m.quad(seam(t,a),seam(t+k,a),seam(t+k,b),seam(t,b),c,M.plank);
        }
      }
      for(const sign of signs){
        const A=(u,t)=>back(u*sign,t,-.069);
        m.quad(A(.814,.116),A(.894,.126),A(.894,.889),A(.814,.831),wood,M.plank);
        for(const t of [.222,.73]){
          m.quad(A(.814,t),A(.855,t+.04),A(.894,t),A(.855,t-.04),brass,M.metal);
        }
      }
      // 海风纹用两片错切的浅榉木，顺着靠背弧度收边。
      for(const d of signs){
        for(let j=0;j<8;j++){
          const a=j/8,b=(j+1)/8;
          const arc=(u,h)=>seam(.415+.127*sin(3.78*u)+h*(1-u*u),d*(.163+.523*u));
          if(j===7)m.tri(arc(a,0),arc(b,0),arc(a,.063),honey,M.plank);
          else m.quad(arc(a,0),arc(b,0),arc(b,.063),arc(a,.063),honey,M.plank);
        }
        const p=(u,t)=>seam(t,d*u);
        m.tri(p(0,.303),p(.151,.463),p(0,.653),d<0?honey:biscuit,M.plank);
        m.tri(p(.213,.412),p(.458,.468),p(.211,.341),biscuit,M.plank);
      }
      for(const d of signs){
        for(let j=0;j<12;j++){
          const v=.081+.071*j,u=v+.042;
          const edge=(t,k)=>{
            const z=.5+d*(.412+.014*k);
            const x=(z-.5)*1.862,r=(sin(PI*z)*sin(PI*t))**.39;
            return back(x,.069+.827*t,.03+.111*r);
          };
          m.quad(edge(v,0),edge(u,0),edge(u,1),edge(v,1),selvage,M.cloth);
        }
      }
      // 缝线沿垫侧面的实轮廓走，不在坐骨和腿的支撑面叠厚。局部横向针脚
      // 留在靠走廊的补过的包边，每张椅子的位置略有不同。
      // 收口沿软垫的一圈真实折边贴合，底部埋在布下，不再绕整圈建实心管。
      for(let j=0;j<n;j++){
        const hem=(i,z)=>seatAt(i*TAU/n,.997-(z+.146)*.444,z);
        m.quad(hem(j,-.145),hem(j+1,-.145),hem(j+1,-.117),hem(j,-.117),selvage,M.cloth);
      }
      const hem=(i,t)=>interpHem(seatAt(i*TAU/n,.997,-.151),seatAt(i*TAU/n,.953,-.051),t);
      function interpHem(a,b,t){return a.map((v,i)=>v+(b[i]-v)*t);}
      const start=8+(s.id*3)%5;
      for(let i=start;i<start+5;i++){
        const patch=(u,t)=>interpHem(hem(i,t),hem(i+1,t),u);
        m.quad(patch(0,.466),patch(1,.466),patch(1,.892),patch(0,.892),
          s.id%4===1?'#9c8371':dusk,M.cloth);
        for(const q of [.17,.63]){
          const stitch=(v,t)=>add(patch(v,t),[c,Math.sin(s.yaw),0],-.002);
          m.quad(stitch(q,.34),stitch(q+.074,.34),stitch(q+.19,.981),stitch(q+.115,.981),selvage,M.cloth);
        }
      }
      pipe(seq(10,t=>back(2*t-1,1,.014)),.026,honey,M.plank,5);
    }
    m.pk(car);
  }

  // 桨翼＋回潮的船匠徽记，侧裙、门板和正面的尺寸各有区别。
  function crest(w,point,r=1){
    const {m,M,low}=w;
    const at=(x,h,d=0)=>point(r*x,r*h,d*r);
    const around=(j,R,d)=>at(R*cos(TAU*j/12),R*K*sin(TAU*j/12),d);
    for(let j=0;j<12;j++){
      if(!low)m.quad(around(j,.326,.008),around(j+1,.326,.008),around(j+1,.297,.008),around(j,.297,.008),brass,M.metal);
      m.tri(at(0,0,.067),around(j,.297,.008),around(j+1,.297,.008),j%3?azure:marine,M.metal);
    }
    for(const d of signs){
      if(!low){
        const wing=(q,y)=>at(d*(.246+q*.57),.137+.331*q*q+y,.013);
        for(let j=0;j<6;j++){
          const a=j/6,b=(j+1)/6;
          m.quad(wing(a,0),wing(b,0),wing(b,.097*(1-b)+.014),wing(a,.097*(1-a)+.014),mist,M.metal);
        }
        for(let j=0;j<3;j++){
          const u=.421-.073*j,h=.084-.173*j;
          m.tri(at(d*u,h,.012),at(d*(u+.338-.037*j),h+.079,.012),at(d*u,h-.103,.012),j===1?azure:pearl,M.metal);
        }
      }
      for(const s of signs)m.tri(at(.033*d,.039*s,.084),at(.211*d,0,.03),at(0,.594*s,.035),
        d*s>0?pearl:mist,M.metal);
    }
  }


  // 两个驾驶角共用一套木模，面向相反。圆角在过道这一边，台面下的棘轮轴
  // 一直接到地板下端横梁。挡风眉只包住仪表台，中央端窗仍然看得见水面。
  function cockpitWood(w,e){
    const {m,M,box,rod,ring}=w,P=(x,y,z)=>[x*e,y*e,z];
    const profile=(x,a,b,r,z)=>{
      const turn=(cx,cy,u)=>seq(4,v=>P(cx+r*cos(u+v*PI/2),cy+r*sin(u+v*PI/2),z));
      return [P(9.482,b,z),...turn(x+r,b-r,PI/2),...turn(x+r,a+r,PI),P(9.482,a,z)];
    };
    const deck=(lower,upper,c,mat=M.plank)=>{
      for(let i=0;i<lower.length;i++){
        const j=(i+1)%lower.length;
        m.quad(lower[i],lower[j],upper[j],upper[i],c,mat);
      }
    };
    const base=z=>profile(9.011,1.026,2.063,.105,z),lip=z=>profile(8.955,.974,2.113,.121,z);
    deck(base(floor),base(3.104),wood);
    deck(base(3.104),base(3.156),bronze,M.metal);
    deck(base(3.156),base(5.289),grain);
    deck(base(5.289),base(5.352),amber,M.metal);
    deck(base(5.352),lip(5.563),wood);
    deck(lip(5.563),lip(5.648),heart);
    const plate=profile(8.971,.99,2.097,.111,5.683);
    deck(lip(5.648),plate,honey);
    for(let i=1;i<plate.length-1;i++)m.tri(plate[0],plate[i],plate[i+1],honey,M.plank);
    box(...P(8.995,1.533,3.374),...P(9.024,1.911,5.092),wood,M.plank);
    box(...P(8.991,1.549,3.433),...P(9.001,1.898,5.041),dusk,M.metal);
    for(let j=0;j<5;j++){
      const h=3.64+j*.295;
      m.quad(P(8.993,1.561,h),P(8.954,1.561,h-.092),
        P(8.954,1.887,h-.092),P(8.993,1.887,h),j%2?amber:brass,M.metal);
      m.quad(P(8.954,1.561,h-.092),P(8.954,1.561,h-.132),
        P(8.954,1.887,h-.132),P(8.954,1.887,h-.092),bronze,M.metal);
    }
    rod(P(8.998,1.264,2.291),P(8.998,1.264,4.872),.035,bronze,M.metal,8,false);
    rod(P(8.998,1.264,2.847),P(8.998,1.264,3.064),.088,iron,M.metal,8);
    for(const z of [3.448,4.198])rod(P(9.014,1.264,z),P(8.933,1.264,z),.062,amber,M.metal,8);
    rod(P(9.022,1.264,4.872),P(8.893,1.264,4.872),.066,ink,M.metal,9);
    ring(P(8.932,1.264,4.872),Y,Z,.172,.024,brass,M.metal,18,5);
    // 手柄穿过中槽，在两道铜弧之间运动。小刻线标明空挡和满牵引。
    const point=(i,y,r)=>P(9.179+r*sin(.146*i),y,5.858+K*r*cos(.146*i));
    for(const d of signs){
      const a=1.224+.055*d,b=1.224+.088*d;
      for(let i=-4;i<4;i++){
        const A=point(i,a,.156),B=point(i+1,a,.156),C=point(i+1,b,.156),D=point(i,b,.156);
        m.quad(A,B,C,D,brass,M.metal);
        m.quad(D,C,point(i+1,b,.123),point(i,b,.123),bronze,M.metal);
        m.quad(A,point(i,a,.123),point(i+1,a,.123),B,ink,M.metal);
      }
      for(const i of [-3,-1,0,1,3])
        m.tri(point(i,a,.158),point(i+.133,b,.158),point(i-.133,b,.158),i?ink:linen,M.flat);
      for(const i of [-4,4])rod(point(i,(a+b)/2,.149),P(9.179+.083*Math.sign(i),(a+b)/2,5.795),.023,amber,M.metal,6,false);
    }
    rod(P(9.179,1.113,5.858),P(9.179,1.335,5.858),.033,bronze,M.metal,7);
  }

  // 两扇短檐在铜铃两侧收窄。近海横风挡沿端柱包住驾驶角，不给正前方加挡板。
  function awnings(w){
    const {m,M,box,rod}=w;
    for(const e of signs){
      const Q=(a,z,d)=>[e*(front+d),e*a,z];
      const hood=(i,z=0,d=0)=>{
        const t=i/9;
        return Q(.912+1.271*t,5.411+.396*sin(PI*t)**.498+.164*t+z,d);
      };
      for(let i=0;i<9;i++){
        const j=i+1,l=i/9,r=j/9;
        m.quad(Q(.912+1.271*l,5.197,-.017),Q(.912+1.271*r,5.197,-.017),
          hood(j,0,-.072),hood(i,0,-.072),wood,M.plank);
        m.quad(Q(.912+1.271*l,5.239,.016),Q(.912+1.271*r,5.239,.016),
          hood(j,0,.036),hood(i,0,.036),i===4?marine:enamel,M.metal);
        m.quad(hood(i,0,.036),hood(j,0,.036),hood(j,.076,.026),hood(i,.076,.026),zinc,M.metal);
        m.quad(hood(i,.076,.026),hood(j,.076,.026),hood(j,0,-.072),hood(i,0,-.072),patina,M.metal);
      }
      for(const i of [0,9])m.quad(hood(i,0,.036),hood(i,0,-.072),
        Q(i?2.183:.912,5.223,-.017),Q(i?2.183:.912,5.223,.016),bronze,M.metal);
      for(const s of signs){
        // 上檐的前端带滴水槽，后沿咬入拱肩。中间留出铃舌与摆幅。
        const rib=i=>{
          const t=i/8,reach=sin(PI*t)**.488,x=.178+.206*reach,h=12.021+.115*reach-.241*t*t;
          const p=(d,z)=>Q((.357+1.874*t)*s,h+z,d);
          return [p(-.019,.534),p(x*.678,.291),p(x,.087),p(x+.014,.002),
            p(x-.021,-.051),p(x-.119,.028),p(-.019,.263)];
        };
        for(let i=0;i<8;i++){
          const a=rib(i),b=rib(i+1),hues=[enamel,marine,zinc,patina,wood,heart];
          for(let j=0;j<6;j++)m.quad(a[j],a[j+1],b[j+1],b[j],hues[j],j<4?M.metal:M.plank);
        }
        for(const i of [0,8]){
          const a=rib(i);
          for(let j=1;j<6;j++)m.tri(a[0],a[j],a[j+1],bronze,M.metal);
        }
        rod(Q(s*1.596,11.489,-.031),Q(s*1.596,12.163,.235),.038,bronze,M.metal,6,false);
        // 窗角曲撑顺着木拱走，避开窗心和乘客的侧头范围。
        for(const [x,dir] of [[1.685,1],[5.42,-1],[5.42,1],[8.732,-1]]){
          const point=(i,z,d)=>{
            const v=i/5;
            return [e*(x+dir*(.021+.46*v*v+z)),s*(outer+d),10.762+.961*(2*v-v*v)+.108*v];
          };
          for(let i=0;i<5;i++){
            m.quad(point(i,-.009,-.137),point(i,.061,-.137),
              point(i+1,.061,-.137),point(i+1,-.009,-.137),wood,M.plank);
            m.quad(point(i,-.009,-.137),point(i,-.009,-.096),
              point(i+1,-.009,-.096),point(i+1,-.009,-.137),heart,M.plank);
            m.quad(point(i,.061,-.137),point(i,.063,-.096),
              point(i+1,.063,-.096),point(i+1,.061,-.137),honey,M.plank);
            m.quad(point(i,-.009,-.096),point(i,.063,-.096),
              point(i+1,.063,-.096),point(i+1,-.009,-.096),grain,M.plank);
          }
        }
        // 滑轨外端限位，收在原滑门极限以外，不侵占上下车宽度。
        const A=(x,y,z)=>[e*x,s*y,z];
        box(...A(3.281,3.116,11.973),...A(3.39,3.261,12.488),dusk,M.metal);
        box(...A(3.284,3.242,12.041),...A(3.404,3.27,12.178),bronze,M.metal);
        rod(A(3.337,3.238,12.106),A(3.337,3.278,12.106),.026,brass,M.metal,6);
      }
    }
  }

  function fittings(w){
    const {m,M,low,box,rod,ring,stud,pipe}=w;
    for(const e of signs){
      const at=(x,y,z)=>[(front+x)*e,y*e,z];
      // 端台正中留空。两端各有一套调速手柄、闸轮和带弧形搪瓷盘的速度表。
      crest(w,(a,h,d)=>at(.003+d,a,3.857+h),.836);
      for(const s of signs){
        const y=s*1.56;
        rod(at(.009,y,4.052),at(.239,y,4.052),.236,ink,M.metal,low?8:18);
        if(!low)ring(at(.227,y,4.052),Y,Z,.221,.027,brass,M.metal,18,5);
        rod(at(.008,s*1.181,2.827),at(.417,s*1.181,2.827),.139,iron,M.metal,low?6:12);
        rod(at(.347,s*1.181,2.827),at(.474,s*1.181,2.827),.238,ink,M.metal,low?8:14);
      }
      if(low){
        box(e*9.013,e*1.026,floor,e*9.497,e*2.063,5.547,wood,M.plank,honey);
        box(e*8.957,e*.974,5.533,e*9.493,e*2.113,5.683,grain,M.plank,biscuit);
      }else cockpitWood(w,e);
      if(!low){
        const A=at(-.336,1.785,5.934);
        rod(at(-.164,1.785,5.934),A,.207,iron,M.metal,21);
        ring(A,Y,Z,.207,.018,amber,M.metal,20,5);
        rod(A,at(-.344,1.785,5.934),.177,linen,M.flat,23);
        const dial=(a,r,d)=>at(-.345-d,1.785+r*cos(a),5.934+K*r*sin(a));
        for(let j=0;j<=12;j++){
          const a=PI*(1.137-j*.106);
          m.tri(dial(a,.149,.002),dial(a+.066,.149,.002),dial(a+.021,j%3?.117:.085,.002),
            j>9?rust:ink,M.flat);
        }
        // 表盘不是一块印花。釉面内外刻度错开，红区随最大速率留出短暂的制动余量。
        for(let j=0;j<24;j++){
          const a=PI*(1.137-j*.053),b=a-PI*.053,c=j>=19?rust:j%6===0?bronze:amber;
          m.quad(dial(a,.158,.001),dial(b,.158,.001),dial(b,.151,.001),dial(a,.151,.001),c,M.flat);
          if(j%2)m.tri(dial(a,.143,.002),dial(a+.023,.143,.002),dial(a+.01,.124,.002),bronze,M.flat);
        }
        for(const u of signs){
          m.quad(dial(.5*PI+u*.37,.042,.001),dial(.5*PI+u*.856,.074,.001),
            dial(.5*PI+u*1.038,.072,.001),dial(.5*PI+u*.612,.041,.001),amber,M.flat);
        }
        stud(at(-.367,1.785,5.934),.023,brass);
        const x=e*9.179;
        m.cyl(x,e*1.224,5.677,5.828,.158,.138,bronze,M.metal,16,true);
        m.cyl(x,e*1.224,5.718,5.746,.157,.154,brass,M.metal,16,false);
        m.cyl(x,e*1.224,5.808,5.847,.147,.118,edge,M.metal,16,true);
        m.cyl(x,e*1.224,5.842,5.887,.079,.067,ink,M.metal,12,true);
        // 车檐下的报站铜铃。中心轴穿过压帽，铃舌另画在活动层。
        const ax=e*9.858;
        rod(at(.008,0,13.543),[ax,0,13.543],.05,bronze,M.metal,8);
        const profile=[[12.011,.261],[12.081,.278],[12.116,.25],[12.329,.172],[12.793,.141],[12.921,.094],[12.979,.026]];
        for(let j=1;j<profile.length;j++){
          const [a,r]=profile[j-1],[b,R]=profile[j];
          m.cyl(ax,0,a,b,r,R,j===1||j===5?brass:amber,M.metal,22,j===profile.length-1);
        }
        m.cyl(ax,0,12.954,13.573,.032,.033,bronze,M.metal,9,true);
        ring([ax,0,12.07],X,Y,.269,.019,brass,M.metal,21,6);
      }
      for(const s of signs){
        crest(w,(a,h,d)=>[e*(5.426+a),s*(outer+.014+d*.312),3.84+h],.714);
      }
    }
  }

  // 门楣上的金属路签。面朝任一侧门阅读时，最左是古树城堡，最右是湖岸。
  const marks=[-1.16,-.696,-.232,.232,.696,1.16],faceHeight=12.542;
  const signAt=(s,x,d,z)=>[-s*x,s*(2.932-d),faceHeight+z];
  function nameplate(w,s){
    const {m,M,box}=w;
    const band=(a,b,d,c,mat)=>box(-1.337,s*2.946,faceHeight+a,1.337,s*(2.932-d),faceHeight+b,c,mat);
    band(-.268,.184,.036,bronze,M.metal);
    band(-.252,.149,.039,ink,M.metal);
    band(-.014,.014,.043,amber,M.metal);
    band(-.216,-.202,.046,wood,M.plank);
    for(const x of marks){
      const edge=(i,r,d)=>signAt(s,x+r*cos(i*PI/6),d,r*K*sin(i*PI/6));
      for(let j=0;j<12;j++){
        m.quad(edge(j,.073,.041),edge(j+1,.073,.041),edge(j+1,.063,.054),edge(j,.063,.054),bronze,M.metal);
        m.quad(edge(j,.063,.054),edge(j+1,.063,.054),edge(j+1,.049,.055),edge(j,.049,.055),brass,M.metal);
      }
    }
  }
  function indication(distance=0,dir=1){
    const line=P.TIDEWAY?.stops;
    let travel=0;
    if(line)for(let i=1;i<line.length;i++){
      const a=line[i-1].s,b=line[i].s;
      travel+=clamp((distance-a)/(b-a));
    }
    const nearest=Math.round(travel),lit=1-ease(abs(nearest-travel)/.036);
    return {x:lerp(marks[0],marks.at(-1),travel/(marks.length-1)),dir:dir<0?-1:1,nearest,lit};
  }
  function dialSet(m,d){
    const {s}=d,M=P.g3.MAT;
    d.pins=[];
    for(const x of marks){
      const start=m.p.length;
      const edge=i=>signAt(s,x+.051*cos(i*PI/6),.054,.051*K*sin(i*PI/6));
      for(let j=0;j<12;j++)m.tri(edge(j+1),edge(j),signAt(s,x,.059,0),amber,M.metal);
      d.pins.push([start,m.p.length]);
    }
    const A=(x,z)=>signAt(s,x,.058,z*.48-.209);
    d.arrow=m.p.length;
    m.quad(A(-.071,.081),A(.013,.033),A(.053,0),A(-.015,0),edge,M.glow);
    m.quad(A(-.015,0),A(.053,0),A(.013,-.033),A(-.071,-.081),brass,M.glow);
    d.stop=m.p.length;
    const pointer=(y,z)=>[(front-.35)*s,s*(1.785+y),5.934+z*K];
    m.tri(pointer(-.034,.014),pointer(-.034,-.014),pointer(.137,0),red,M.flat);
  }
  function dialMove(m,d,spot,speed){
    const M=P.g3.MAT;
    const [a,b]=d.pins[spot.nearest];
    const on=tint(amber,'#ffe2a0',spot.lit);
    for(let i=a;i<b;i++)m.c[i]=on[i%3];
    if(spot.lit>.64)m.m.fill(car*32+M.glow,a/3,b/3);
    // 在钉列下方走独立的槽，离站时针尖不会因熄灯倒退。
    const offset=spot.x;
    for(let i=d.arrow;i<d.stop;i+=3)m.p[i]=m.p[i]*spot.dir-d.s*offset;
    // 两端调速台读同一条速度曲线。倒行时速度读数仍为正，停车落到首刻度。
    const a0=PI*(1.147-1.272*clamp(abs(speed)/12)),c=cos(a0),v=sin(a0);
    for(let i=d.stop;i<d.stop+9;i+=3){
      const y=m.p[i+1]*d.s-1.785,z=(m.p[i+2]-5.934)/K;
      m.p[i+1]=d.s*(1.785+y*c-z*v);
      m.p[i+2]=5.934+(y*v+z*c)*K;
    }
  }

  // 门板在窗框外缘移动。扶手与窗扇收在同一厚度内，开尽后两门之间留 3.24 格。
  function sliding(w,side,gap){
    const {m,box,M,low}=w;
    for(const e of signs){
      const p=e*gap,h=(x,y,z)=>[p+e*x,side*(3.204+y),z];
      const plank=(x,y,z,b,d,H,c,mat=M.plank)=>box(...h(x,y,z),...h(b,d,H),c,mat);
      plank(0,-.047,2.902,1.627,.046,5.275,enamel,M.metal);
      plank(.011,-.053,4.95,1.627,.054,5.247,honey);
      // 防踢压条与木衬从车裙同一高度起收，合门时不再跳一级。
      plank(.014,-.053,3.154,1.623,.054,3.233,zinc,M.metal);
      // 吊门滑靴沿导轨下缘移动，外侧铜压边错开，不再嵌入门板。
      const shoe=(x,y,z)=>h(x,y,12.336+.008*z);
      for(const d of [-.046,.045])m.quad(shoe(.112,d,0),shoe(1.511,d,0),shoe(1.511,d,1),shoe(.112,d,1),ink,M.metal);
      m.quad(shoe(.112,-.046,1),shoe(1.511,-.046,1),shoe(1.511,.045,1),shoe(.112,.045,1),iron,M.metal);
      for(const x of [0,1.458])plank(x,-.045,5.255,x+.17,.043,11.753,wood);
      for(let i=0,n=low?3:7;i<n;i++){
        const u=i/n,v=(i+1)/n;
        const q=(f,y,a)=>h(1.627*f,y,a?12.336:11.376+.461*sin(PI*f)**.734);
        for(const d of [-.046,.045])m.quad(q(u,d,0),q(v,d,0),q(v,d,1),q(u,d,1),grain,M.plank);
        m.quad(q(u,-.046,0),q(v,-.046,0),q(v,.045,0),q(u,.045,0),biscuit,M.plank);
      }
      if(!low){
        for(const l of [-1,1]){
          const at=(x,z,d=0)=>h(x,l*(.047+d),z);
          m.quad(at(.028,5.649),at(.141,5.649),at(.141,6.872),at(.028,6.872),brass,M.metal);
          m.quad(at(.053,5.736,.003),at(.121,5.736,.003),at(.121,6.791,.003),at(.053,6.791,.003),ink,M.metal);
          // 出水的半轮朱日，只有两扇门合上才完整。潮线跨过中缝，一边高一边低。
          const sunrise=(angle,r,d)=>at(.006+r*cos(angle),3.989+K*r*sin(angle),d);
          for(let j=0;j<8;j++){
            const a=j*PI/16,b=(j+1)*PI/16;
            m.tri(at(.006,3.989,.003),sunrise(a,.242,.004),sunrise(b,.242,.004),j<4?'#b96d4a':sun,M.metal);
            m.quad(sunrise(a,.283,.003),sunrise(b,.283,.003),sunrise(b,.304,.003),sunrise(a,.304,.003),pearl,M.metal);
          }
          for(const d of [0,1]){
            const tide=(u,v)=>at(.008+1.59*u,3.924-.199*d+.117*sin(6.72*u*e+.311+d*.918)
              +.036*sin(13.4*u*e-.746)+.047*v,.006);
            for(let j=0;j<10;j++){
              const a=j/10,b=(j+1)/10;
              m.quad(tide(a,0),tide(b,0),tide(b,1),tide(a,1),d?azure:mist,M.metal);
            }
          }
          for(const a of [4.253,4.424]){
            const x=a>4.3?.672:.937;
            m.quad(at(x,a,.003),at(x+.21,a,.003),at(x+.149,a+.051,.003),at(x-.061,a+.051,.003),mist,M.metal);
          }
          for(const a of [5.924,6.584]){
            m.quad(at(.042,a,.005),at(.126,a,.005),at(.127,a+.053,.005),at(.041,a+.053,.005),amber,M.metal);
          }
        }
      }
    }
  }
  const defaultTrucks=Object.freeze([-6.8,6.8].map(x=>Object.freeze({x,y:0,yaw:0})));
  // 车门和车轮都只是刚体。每档各建一次半成品，运行时只求各自的位姿和灯色。
  // 返回的缓冲独立，后画的列车不能带着岸边或上一帧的门一起走。

  // 牵引和闸轮由这班车在实际线路的位置与车速驱动，不另开一个动画时钟。
  // 到站两端都归中并抱闸，只有行驶端跟车工作。重读途中存档也能恢复同一角度。
  function controls(distance,speed,dir){
    const lead=abs(speed)>.000001?(speed<0?-1:1):(dir<0?-1:1);
    const leg=P.TIDEWAY?.runs?.find(q=>distance>=q.from.s&&distance<=q.to.s);
    const v=clamp(abs(speed)/(leg?.cruise||10));
    const braking=leg&&lead*(distance-(leg.from.s+leg.to.s)*.5)>0;
    const lever=.398*v+(braking?-1.884:1.364)*v*(1-v);
    const brake=ease(v/.214)*(-1.624+(braking?4.214:0)*v*(1-v));
    return {lead,lever,brake};
  }
  function controlSet(w,d){
    const {m,M,rod,pipe}=w,P=(x,y,z)=>[x*d.s,y*d.s,z];
    d.lever=m.p.length;
    rod(P(9.179,1.224,5.858),P(9.179,1.224,6.58),.031,brass,M.metal,7,false);
    const grip=y=>P(9.179,y,6.58);
    pipe([1.089,1.11,1.219,1.338,1.359].map(grip),[.042,.058,.062,.057,.044],heart,M.plank,7);
    for(const y of [1.101,1.331])rod(grip(y),grip(y+.016),.059,amber,M.metal,6,false);
    d.brake=m.p.length;
    const rim=a=>P(8.932,1.264+.17*cos(a),4.872+.17*K*sin(a));
    for(const a of [0,PI/2])rod(rim(a),rim(a+PI),.017,amber,M.metal,5,false);
    rod(P(8.937,1.366,4.872),P(8.853,1.366,4.872),.031,wood,M.plank,6);
    d.controlEnd=m.p.length;
  }
  function controlMove(m,d,setting){
    const {p,n}=m,s=d.s;
    if(setting.lead!==s)return;
    // 先换到等比剖面，再绕实轴旋转。竖向单位比只用于位置，法线已归一。
    const cl=cos(setting.lever),sl=sin(setting.lever);
    for(let i=d.lever;i<d.brake;i+=3){
      const x=p[i]*s-9.179,z=(p[i+2]-5.858)/K,u=n[i]*s,v=n[i+2];
      p[i]=s*(9.179+x*cl+z*sl);p[i+2]=5.858+(z*cl-x*sl)*K;
      n[i]=s*(u*cl+v*sl);n[i+2]=v*cl-u*sl;
    }
    const cb=cos(setting.brake),sb=sin(setting.brake);
    for(let i=d.brake;i<d.controlEnd;i+=3){
      const y=p[i+1]*s-1.264,z=(p[i+2]-4.872)/K,u=n[i+1]*s,v=n[i+2];
      p[i+1]=s*(1.264+y*cb-z*sb);p[i+2]=4.872+(y*sb+z*cb)*K;
      n[i+1]=s*(u*cb-v*sb);n[i+2]=u*sb+v*cb;
    }
  }

  const motionSets=[];
  function motionSet(low){
    const m=new P.g3.Mesh().pk(car),M=P.g3.MAT,w=workshop(m,low),ends=[],wheels=[];
    for(const s of signs){
      const d={s,doors:m.p.length};
      sliding(w,s,0);
      d.bell=m.p.length;
      if(!low){
        const x=9.858*s;
        w.rod([x,0,12.984],[x,0,11.915],.016,bronze,M.metal,6,false);
        w.stud([x,0,11.916],.054,amber,M.metal,8);
        d.light=m.p.length;
        m.ball(s*3.432,0,12.492,.271,.234,linen,M.glow,4,12);
      }
      d.lamps=m.p.length;
      for(const y of signs){
        const cap=(j,u)=>[s*(9.835+.039*(1-u*u)),y*1.56+u*.204*cos(j),4.052+u*.204*K*sin(j)];
        const n=low?8:18,C=cap(0,0);
        for(let j=0;j<n;j++){
          const a=j*TAU/n,b=(j+1)*TAU/n;
          m.tri(C,cap(a,1),cap(b,1),linen,M.glow);
        }
      }
      d.last=m.p.length;
      if(!low){dialSet(m,d);controlSet(w,d);}
      ends.push(d);
    }
    if(!low)for(let i=0;i<2;i++)for(const offset of [-1.16,1.16]){
      const start=m.p.length;
      for(const side of signs){
        const at=(a,d,r,h)=>[cos(a+d)*r,side*(halfGauge+h),sin(a+d)*r*K];
        for(let j=0;j<9;j++){
          const a=TAU*j/9;
          m.quad(at(a,-.184,.132,.096),at(a,-.046,.342,.101),at(a,.056,.342,.101),at(a,.198,.132,.096),
            j===0?bronze:iron,M.metal);
        }
      }
      wheels.push({i,offset,start,end:m.p.length});
    }
    return {m,ends,wheels};
  }
  function motion({t=0,doorSide=0,open=0,distance=0,speed=0,dir=1,night=0,trucks=defaultTrucks,lod=0}={}){
    const {m:base,ends,wheels}=motionSets[lod?1:0]??=motionSet(lod>0);
    const m=new P.g3.Mesh(),M=P.g3.MAT;
    for(const k of ['p','n','c','m','w'])m[k]=base[k].slice();
    const p=m.p,n=m.n,q=clamp(open),a=.047*sin(t*2.319)+.189*sin(PI*q)*sin(9*t);
    const ca=cos(a),sa=sin(a),spot=lod?null:indication(distance,dir);
    const setting=lod?null:controls(distance,speed,dir);
    for(const d of ends){
      if(!lod){dialMove(m,d,spot,speed);controlMove(m,d,setting);}
      if(doorSide===d.s&&q>0){
        const mid=(d.doors+d.bell)*.5,gap=1.623*q;
        for(let i=d.doors;i<d.bell;i+=3)p[i]+=i<mid?-gap:gap;
      }
      if(!lod){
        // 铃舌绕顶端销钉摆动，放在等比空间旋转，杆长不变。
        for(let i=d.bell;i<d.light;i+=3){
          const y=p[i+1],z=(p[i+2]-12.984)/K,u=n[i+1],v=n[i+2];
          p[i+1]=y*ca-z*sa;p[i+2]=12.984+(y*sa+z*ca)*K;
          n[i+1]=u*ca-v*sa;n[i+2]=u*sa+v*ca;
        }
        const L=tint('#e6bd83','#ffc778',night);
        for(let i=d.light;i<d.lamps;i++)m.c[i]=L[i%3];
      }
      const face=d.s*(dir||1)>0,tone=face?tint('#ead4a8','#ffce82',night):tint('#993932','#de553c',night);
      if(!face&&night<=.046)m.m.fill(car*32+M.flat,d.lamps/3,d.last/3);
      // 灯芯是乳白的，透镜厚边偏琥珀。反向灯压暗，避免夜里一片橙红平圆。
      for(let i=d.lamps;i<d.last;i+=9){
        for(let j=0;j<9;j++){
          const l=j%3,core=j<3,upper=(p[i+j-l+2]-4.052)*.49;
          m.c[i+j]=tone[l]*(core?1.02:.858+upper*.176)+(core?(l===0?.036:face?.173:.093):0);
        }
      }
    }
    // 轮辐按有符号里程在局部纵剖面内滚动，再随所在转向架偏航。
    const r=-distance/radius,U=cos(r),V=sin(r);
    for(const w of wheels){
      const k=trucks[w.i]||defaultTrucks[w.i],c=cos(k.yaw||0),s=sin(k.yaw||0);
      for(let i=w.start;i<w.end;i+=3){
        const u=p[i],v=p[i+2]/K,x=w.offset+u*U-v*V,y=p[i+1];
        p[i]=k.x+x*c-y*s;p[i+1]=k.y+x*s+y*c;p[i+2]=(radius+u*V+v*U)*K;
        const nx=n[i],ny=n[i+1],nz=n[i+2],forward=nx*U-nz*V;
        n[i]=forward*c-ny*s;n[i+1]=ny*c+forward*s;n[i+2]=nx*V+nz*U;
      }
    }
    return m;
  }

  // 镜面车体仅保留能从水线看到的窄条、灯位和明暗分区，共用正车的圆角、拱顶与徽记。
  // 每扇门单独记录起止顶点，倒影跟着真实门扇侧移。开门后地板上方不能留整块车壳。
  function reflection(){
    const m=new P.g3.Mesh().pk(car),w=workshop(m,true),{box,M}=w;
    m.panes=[];
    box(-endX,-outer,2.381,endX,outer,floor,ink,M.metal,honey);
    for(const e of signs){
      box(e*endX,-endY,2.421,e*front,endY,floor,wood,M.plank,grain);
      box(e*endX,-endY,12.02,e*front,endY,13.113,marine,M.metal);
      // 从贴水位置能看见轮架之间的底梁、接缝、蓄电槽，保留轮对之间的透光。
      box(-9.49,e*2.696,1.981,9.49,e*3.036,2.671,enamel,M.metal);
      box(-4.11,e*1.184,1.119,4.11,e*1.94,2.413,iron,M.metal);
      const trim=(x,z)=>[-e*x,e*3.06,z];
      m.quad(trim(-9.394,2.028),trim(9.394,2.028),trim(9.394,2.191),trim(-9.394,2.191),amber,M.metal);
      crest(w,(a,h,d)=>[(front+.016+d)*e,a*e,3.857+h],.836);
      for(const s of signs){
        const edge=(x,z)=>[e*x,s*outer,z];
        const ring=z=>[edge(1.603,z),...seq(3,t=>rail(e,s,z,0,t*PI/2)),[e*front,0,z]];
        let lower=ring(floor);
        for(const [z,c] of [[3.154,ink],[3.233,zinc],[4.386,enamel],[4.677,azure],[5.253,honey]]){
          const upper=ring(z);
          for(let j=1;j<upper.length;j++){
            const a=e*s>0?j-1:j,b=e*s>0?j:j-1;
            m.quad(lower[a],upper[a],upper[b],lower[b],c,M.metal);
          }
          lower=upper;
        }
        crest(w,(a,h,d)=>[e*5.426-a*s,s*(outer+.017+d*.312),3.84+h],.714);
        for(const k of signs){
          const tip=(x,z)=>[e*5.426+x*k,s*(outer+.034),z];
          const toe=tip(.19,3.789),wing=tip(.61,4.15),head=tip(.196,3.968);
          if(k===s)m.tri(toe,head,wing,mist,M.metal);
          else m.tri(toe,wing,head,mist,M.metal);
        }
        const leaf={from:m.w.length,side:s,dir:e};
        const at=(x,z,d=0)=>[e*x,s*(3.245+d),z];
        const plane=(a,b,c,d,ink)=>e===s?m.quad(a,b,c,d,ink,M.metal):m.quad(d,c,b,a,ink,M.metal);
        const panel=(x,z,y,H,c)=>plane(at(x,z),at(x,H),at(y,H),at(y,z),c);
        panel(.012,2.902,1.627,3.154,enamel);
        panel(.012,3.154,1.627,3.233,zinc);
        panel(.012,3.233,1.627,4.95,enamel);
        panel(.012,4.95,1.627,5.275,honey);
        panel(0,5.275,.17,11.824,wood);
        panel(1.458,5.275,1.627,11.824,wood);
        const arc=x=>at(1.627*x,11.376+.461*sin(PI*x));
        for(let i=0;i<3;i++){
          const a=i/3,b=(i+1)/3;
          plane(arc(a),at(1.627*a,12.336),at(1.627*b,12.336),arc(b),grain);
          const dawn=t=>at(.006+.242*cos(PI*.5*t),3.989+K*.242*sin(PI*.5*t),.018);
          m.tri(at(.006,3.989,.018),dawn(e===s?b:a),dawn(e===s?a:b),i?sun:'#b96d4a',M.metal);
        }
        const wave=(v,h)=>at(.008+1.59*v,3.899+.117*sin(6.72*v*e+.311)+h,.018);
        for(let i=0;i<4;i++){
          const a=i*.25,b=(i+1)*.25;
          plane(wave(a,0),wave(a,.079),wave(b,.079),wave(b,0),mist);
        }
        leaf.to=m.w.length;m.panes.push(leaf);
        for(const x of [1.689,5.42,endX])
          box((x-.091)*e,s*outer,5.23,(x+.078)*e,s*(outer-.142),12.293,wood);
        box(e*(front-.036),s*endY,5.212,e*front,s*(endY-.127),12.47,wood);
        m.quad([e*front,0,5.312],[e*front,s*endY,5.312],[e*front,s*endY,12.03],[e*front,0,12.03],mist,M.glass);
        const a=[e*9.839,s*1.56,4.052];
        m.ball(...a,.204,.501,'#ffc783',M.glow,3,7);
        box(0,outer*s,11.733,endX*e,(outer+.026)*s,12.471,honey);
        for(const [a,b] of [[0,1.689],[1.689,5.42],[5.42,endX]]){
          const q=(x,z)=>[e*x,s*(outer-.054),z];
          m.quad(q(a,5.241),q(b,5.241),q(b,11.94),q(a,11.94),mist,M.glass);
        }
      }
      box(e*3.17,-.239,12.376,e*3.692,.239,12.568,'#e8bb7c',M.glow);
      box(e*3.135,-.289,12.568,e*3.73,.289,12.839,bronze,M.metal);
    }
    // 倒影避开玻璃时，透过窗下沿仍看得到坐垫和背板的朝向。
    for(const s of seats){
      const p=(x,y,h)=>[s.x+x*cos(s.yaw)-y*sin(s.yaw),s.y+x*sin(s.yaw)+y*cos(s.yaw),s.z+h];
      const a=p(-.788,-.491,.458),b=p(-.788,.491,.458);
      m.quad(a,b,p(-.788,.491,2.018),p(-.788,-.491,2.018),heart,M.plank);
      m.quad(p(-.699,-.482,.696),p(-.699,.482,.696),p(-.699,.482,2.019),p(-.699,-.482,2.019),wool,M.cloth);
      m.quad(p(-.782,-.491,2.018),p(-.782,.491,2.018),p(-.771,.316,2.238),p(-.771,-.316,2.238),honey,M.plank);
      m.quad(p(-.531,-.623,0),p(-.531,.623,0),p(.18,.623,0),p(.18,-.623,0),dusk,M.cloth);
    }
    vault(w);
    return m.pk(0);
  }
  function body({lod=0}={}){
    if(lod===2)return reflection();
    const m=new P.g3.Mesh().pk(car),w=workshop(m,lod>0);
    underframe(w);shell(w);windows(w);vault(w);fittings(w);
    if(!w.low){girders(w);awnings(w);}
    for(const s of seats)chair(w,s);
    return m.pk(0);
  }
  P.TIDE_CAR={body,trucks,motion,pose,passenger,glance,walkable,guideStep,seats,axles,halfGauge,radius,flange,flangeOffset,floor,indication};
  (P.geometryModules||={}).tideCar=buildTideCar;
})();
