// 维洛拉港的半月潮湾。用 COVE 测绘的山坡地块生成在地的店铺、港口与住户。
(function loadMetro3d(){
  'use strict';
  const PP=window.PP,{Mesh,MAT:M}=PP.g3;
  const {cos,sin,PI,abs,max,min,hypot,floor:ir}=Math,TAU=2*PI;
  const C=PP.COVE,{lots,water,habitat,dens,roads,lanes,lamps,lampNames,landmark,spots,height,floor,walkZ,onPier}=C;
  const clamp=t=>max(0,min(1,t)),smooth=t=>(t=clamp(t),t*t*(3-2*t));
  function random(x,y){const h=sin(127.1*x+311.7*y)*43758.5453;return h-ir(h);}
  const datum=1.25; // 码头与客船的木甲板
  const locals=PP.VELLORA,places=locals.shops;
  // x 沿门面向右，y 朝门外。光照体、脚下碰撞、站位和变换共用这个局部标架。
  function shop(lot,i){
    const {id,cx,cy,w,d,z}=lot,{name:nm,person:staff,sign:inscription,lane}=places[i],k=hypot(lot.dx,lot.dy);
    const dx=lot.dx/k,dy=lot.dy/k,pt=(x,y,h=0)=>[cx+x*dy+y*dx,cy-x*dx+y*dy,z+h];
    const uv=(x,y)=>pt(x,y).slice(0,2),[u,v]=uv(0,-.68);
    const local=(u,v)=>[(u-cx)*dy-(v-cy)*dx,(u-cx)*dx+(v-cy)*dy];
    const yaw=Math.atan2(-dy,-dx),ceiling=[13.2,11.918,15,11.911,11.965,14.89][i];
    // 灯心、挂钩与房间真光源同一放样。第二、第四、六间把灯落在工作面上。
    const lantern=[[1.389,d/3,10.065],[-1.573,-d/3,9.741],[1.265,-d/3,9.281],
      [1.477,-d/3,9.836],[-1.867,d/3,10.162],[.094,d/2,11.531]][i];
    const oil=[.918,1.031,.881,.974,.947,1.12][i],banked=[.174,.313,.129,.268,.147,.213][i];
    return {pk:7400+i,id,nm,cx,cy,dx,dy,w,d,u,v,z,staff,inscription,lane,yaw,pt,local,uv,lantern,oil,banked,
      door:uv(0,d),stand:uv(-.167,1.419),outside:uv(0,d+1.14),front:uv(0,-.1),
      boardBack:i===1?-1.587:-1.269,
      room:{a:[cx,cy,dy,-dx],b:[w,d,z,z+ceiling],height:z+ceiling-.54,
        cover:[.52,.91,.374,.817,.619,.889][i],bulb:pt(...lantern),
        light:[[.31,.467,.294,.429,.382,.539][i],oil],
        indirect:[1.054,1.027,1.034,1.063,1.037,1.076][i]}};
  }
  const sites=lots.map(shop);

  // 看货留在工场正面。交谈则沿空侧走近半步，别站在栈桥尽端对着工人的后脑勺说话。
  const visits={
    netter:[41.773,30.191],boatwright:[36.853,22.37],spring:[-5.246,21.833],
    miller:[11.554,23.664],builder:[54.688,5.012]
  };
  // 只在手记带人到柜前时留出说话的地方。量的是工人的眉眼与走动范围，
  // 镜头仍从角色双眼看向可操作的秤、窑肩或案板。没有人的夜班不必调整画角。
  function facesAt(s,now){
    const L=PP.TOWNLIFE,faces=[];
    const add=(u,v,z,i,scale)=>{
      const top=(i>=10?7.069:6.989)*scale;
      faces.push([u,v,z+top,scale]);
    };
    const i=s.pk-7400;
    if(i>=0&&i<sites.length){
      if(PP.METRO?.staffed&&!PP.METRO.staffed(sites[i].id))return null;
      const [u,v,z]=siteFeet(sites[i],i);
      add(u,v,z,i,citizens[i][6]);
    }else if(L&&(s.regional||s.worker)){
      const names=s.ids||[s.id],staff=L.onDuty({ids:names},now);
      for(let j=0;j<names.length;j++){
        const profile=citizensById.get(names[j]),p=L.byId[names[j]];
        if(!profile||!p||!(staff&(12<<j*2)))continue;
        for(const step of [-.221,.221]){
          const [u,v]=L.jobPoint(p,step);
          add(u,v,PP.DEST.walkZ(p.world,u,v),profile.i,profile.colors[6]);
        }
      }
    }
    return faces.length?faces:null;
  }
  const siteFeet=(s,i)=>s.pt(0,i===2?-1.999:i===4?-2.052:-2.158,0);
  // 小地图仍可点击，缩成行走时的小号圆图，右上只在实在放不下时使用图标。
  function portraitPad(w,h){
    if(w>=637&&h>=351&&w>=h*1.28)return null;
    return {map:max(56,min(84,Math.floor(min(w*.151,h*.294)))),step:w<515||h<346?28:0};
  }
  function portraitAngle(faces,cam,w,h,mini,right,top){
    const sy=sin(cam.yaw),cy=cos(cam.yaw),sp=sin(cam.pitch),cp=cos(cam.pitch);
    let span=0;
    for(const [x,y,z,scale] of faces){
      const u=x-cam.eye[0],v=y-cam.eye[1],height=(z-cam.eye[2])/HZ;
      const near=1-.411*scale/max(1,hypot(u,v)),fw=near*(u*cy+v*sy);
      if(fw<=.52)continue;
      const side=near*(v*cy-u*sy),rim=side>0?right:mini;
      const rise=side>0?top:mini,depth=max(.37,cp*fw+sp*height);
      const across=(abs(side)+.311*scale)/depth,up=(cp*height-sp*fw)/depth;
      // 避让角落只需满足横向或纵向之一，不强迫两人都挤在中央。小窗同时验左右边界。
      const X=across*h/max(1,w-2*(rim+5)),Y=up*h/max(1,h-2*rise);
      span=max(span,min(X,Y),across*h/max(1,w-32),up*h/max(1,h-18));
    }
    return min(107*PI/180,2*Math.atan(span));
  }
  function footPlace(s){
    const visit=s.worker&&!s.walking&&s.world==='metro'&&visits[s.id];
    return visit||s.stand||[s.u,s.v];
  }
  // 结账页关闭会解除对焦，但主角仍在同一落脚点。用柜台和面向判断肩镜退距，不靠手臂姿势判断房间。
  function atCounter(q,yaw){
    for(const s of sites){
      if(abs(q.u-s.stand[0])>.452||abs(q.v-s.stand[1])>.452||abs(q.z-s.z)>.546||cos(yaw-s.yaw)<.882)continue;
      const [x,y]=s.local(q.u,q.v);
      if(abs(x+.167)<.291&&y>1.023&&y<1.593)return true;
    }
    return false;
  }
  // 自动走到案前时对准真实工作面。第一人称和肩镜都用同一点，镜头退后时不改变主角站位。
  function shopFocus(s){
    if(s.regional&&s.world!=='metro')return s.counterFace||null;
    // 看案板靠店员一侧的后沿，让手边的秤台与店员的帽檐留在同一张画面里。
    if(s.pt&&s.pk>=7400&&s.pk<7406)return s.pt(-.167,s.pk===7401?s.boardBack+.076:-1.068,4.284);
    if(s.home&&s.desk)return s.desk.target;
    if(s.pk===7420)return [41.15,19.699,5.998];
    if(s.pk===7421)return [s.u-.073,s.v+.036,s.z+3.787];
    if(s.pk===7470)return [s.u,s.v,s.z+(s.hook??PP.QUARTER.arch.hook)-1.142];
    if(s.town&&s.targetHeight){
      if(s.pk===7575||s.pk===7576)return s.counterFace;
      // 站在东侧时，抬手回礼会短暂扫过柱头。把准星交给实物铜水滴。
      if(s.pk===7577)return [...s.uv(0,-.173),s.z+4.885];
      // 看靠近工匠手边的臼缘和案板，不把矮个访客的视线压在木架正中。
      if(s.pk===7578)return [...s.uv(.326,-.193),s.z+2.041];
      // 放线尺朝向客人的轴肩。手指掠过内轴时，最矮的来客蹲下也能对上实物。
      if(s.pk===7579)return [...s.uv(.041,-.009),s.z+5.154];
      return [s.u,s.v,s.z+s.targetHeight];
    }
    if(s.worker&&s.world==='metro'&&!s.walking)return [s.u,s.v,s.z+5.153];
    return null;
  }
  function room(u,v){
    return sites.find(s=>abs((u-s.cx)*s.dy-(v-s.cy)*s.dx)<s.w&&abs((u-s.cx)*s.dx+(v-s.cy)*s.dy)<s.d)?.room||null;
  }
  function landing(u,v){
    const close=s=>s&&abs(s.stand[0]-u)<.637&&abs(s.stand[1]-v)<.637;
    if(close(PP.QUARTER?.arch))return PP.QUARTER.arch;
    if(close(extras[1]))return extras[1];
    if(abs(extras[0].u-u)<.663&&v>20.998&&v<23.856)return extras[0];
    for(const place of PP.TOWNLIFE?.quays||[]){
      if(close(place))return place;
      const p=visits[place.ids[0]];
      if(p&&abs(p[0]-u)<.593&&abs(p[1]-v)<.593)return place;
    }
  }
  // 案前的肩镜靠近门槛时容易退进送货员的背影。按实际站位保留两级扫掠余量，把镜头收在门楣下。
  function doorView(q,aiming,high,ht){
    if(!aiming&&!high)return null;
    // 船舷、渔网和水磨背后没有一整条退路。高过肩头看过去，避开排队和做工的居民。
    const pier=aiming&&landing(q.u,q.v);
    if(pier){
      // 舵盘与修船台后面的狭道只能从肩头探看，给蓬鬃和宽边帽多留一些俯角。
      const arch=pier.pk===7470,rail=pier.pk===7420||pier.pk===7579;
      return {pitch:arch?-.673:pier.pk===7578?-1.431:rail?-1.211:-1.119,cap:arch?2.631:3.66,
        side:.258+1.078*smooth((ht-2.624)/1.527)};
    }
    for(const lot of C.homes){
      const a=q.u-lot.cx,b=q.v-lot.cy;
      if(abs(a)>7||abs(b)>7||q.z<lot.z-.43||q.z>lot.z+7.77)continue;
      const gap=lot.d-(a*lot.dx+b*lot.dy),cross=abs(a*lot.dy-b*lot.dx);
      if(gap<=0||gap>=lot.d*2||cross>=lot.w)continue;
      // 大个子站近门槛时，沿肩向外探到门洞内侧。退距越短，越要把镜头留在头顶上方。
      const tall=smooth((ht-2.782)/1.154),shallow=min(.964,(gap+.444)/2.198);
      const offset=lot.id==='courtyard'||lot.id==='glazier'?1.356:1.134;
      const steep=max(.031,min(.731,(gap-offset)/2.294));
      const horizontal=shallow+(steep-shallow)*tall,tilt=max(Math.acos(horizontal),.292);
      const buffer=gap-2.16*horizontal;
      const extra=2.266*smooth((buffer-.319)/1.342)-.234*smooth((offset-1.134)/.222);
      const cap=min(3.706,(high?6.371:5.944)+extra-5.294*sin(tilt));
      const side=(high?.117:.134)+1.288*tall;
      return {pitch:-tilt,cap,side};
    }
    return null;
  }
  // 在案前看向屋里时，肩镜只退到门廊下。否则整块店招会挡住人脸和操作面。
  // 同一眼点会逐小步检查主射线与两侧，地块只查一次。门内最后一段随人平顺退到街上。
  let lastEyeX,lastEyeY,lastEyeZ,insideLot,pavilion,stopAt=0,frontDepth=0;
  function insideBoom(origin,u,v,height,high,aiming){
    const x=origin[0],y=origin[1],z=origin[2];
    if(x!==lastEyeX||y!==lastEyeY||z!==lastEyeZ){
      lastEyeX=x;lastEyeY=y;lastEyeZ=z;insideLot=null;
      const arch=PP.QUARTER?.arch;
      pavilion=arch&&abs(x-arch.stand[0])<.657&&abs(y-arch.stand[1])<.657?arch:
        abs(extras[0].u-x)<.663&&y>20.998&&y<23.856?extras[0]:null;
      for(let i=0;i<C.homes.length;i++){
        const lot=C.homes[i],a=x-lot.cx,b=y-lot.cy;
        if(abs(a)>7||abs(b)>7||z<lot.z||z>lot.z+16.57)continue;
        const depth=lot.d-(a*lot.dx+b*lot.dy);
        if(depth<=0||depth>=lot.d*2||abs(a*lot.dy-b*lot.dx)>=lot.w)continue;
        const live=i<sites.length?sites[i]:PP.QUARTER?.find(lot.id);
        if(!live||z>=live.room.height)continue;
        insideLot=lot;frontDepth=depth;
        // 步行进入屋子时，肩镜从街上随人前进，过门的最后一段再把镜头收进廊下。
        stopAt=lot.d+max(.127,2.337-depth)+5.31*smooth(1-depth/1.448);
        break;
      }
    }
    const lot=insideLot;
    if(!lot)return !(aiming&&pavilion&&height>pavilion.z+9.735);
    const a=u-lot.cx,b=v-lot.cy,y0=a*lot.dx+b*lot.dy,gap=lot.d-y0;
    // 俯瞰要检查顶棚、店招和屋檐。门口有高大的旅伴时，仍从真实门洞观察。
    if(gap<1.511&&height>lot.z+7.173+2.407*smooth((gap-.234)/1.277))return false;
    if(high&&height>lot.z+9.58)return false;
    // 庭院、釉坊的斜桌把视轴引向门框；先给侧移留出一道腕长，避免俯拍时正好被角或发顶挡住。
    if(aiming&&!high&&(lot.id==='courtyard'||lot.id==='glazier')&&height>lot.z+8.804)return false;
    if(aiming||high){
      const reach=high?1.549:2.169+.166*smooth((frontDepth-1.769)/.455);
      return gap>=-min(.579,max(.118,reach-frontDepth));
    }
    return y0<=stopAt;
  }
  // 道路来回顺畅，人物在转角减速，在收件口停步。运动时钟与游戏的逐帧动画一致。
  function route(points,speed){
    let clock=0;const runs=[];
    for(let i=0;i<points.length;i++){
      const [x,y,pause=0,face]=points[i], [x1,y1]=points[(i+1)%points.length];
      const dx=x1-x,dy=y1-y,d=hypot(dx,dy),yaw=Math.atan2(dy,dx),dur=d/speed;
      runs.push({x,y,dx,dy,t0:clock,t1:clock+pause,t2:clock+pause+dur,d,yaw,dur,face});
      clock+=pause+dur;
    }
    // 人在转角前就会侧身。把进弯、停驻看摊以及离开时的转向分别放在拐点两侧，
    // 各占相邻一段不到一半，短街上两次转身也不会重叠。通行和让路仍按原航向计算。
    const arc=a=>Math.atan2(sin(a),cos(a));
    for(let i=0;i<runs.length;i++){
      const r=runs[i],prev=runs[(i+runs.length-1)%runs.length],aim=r.face??r.yaw,pause=r.t1-r.t0;
      const enter=arc(aim-prev.yaw),exit=arc(r.yaw-aim);
      // 长披肩转过直角要扣住半步，不能在支撑靴还没抬起时直接翻身。
      const inTime=.233+.352*abs(enter),outTime=.233+.352*abs(exit);
      const approach=min(.421*prev.dur,inTime),arrive=min(.421*(pause||r.dur),inTime);
      const depart=min(.421*pause,outTime),leave=min(.421*r.dur,outTime);
      r.curve={enter,exit,approach,depart,first:1/(approach+arrive),last:1/(depart+leave)};
    }
    return function(t){
      const tm=(t%clock+clock)%clock,idx=runs.findIndex(r=>tm<r.t2),k=max(0,idx);
      const r=runs[k],prev=runs[(k+runs.length-1)%runs.length],u=clamp((tm-r.t1)/r.dur);
      const q=min(.364,r.dur*.16),a=q/r.dur;
      const p=(u<a?u*u/(2*a):u>1-a?1-a-(1-u)**2/(2*a):u-a*.5)/(1-a);
      const q0=r.curve,next=runs[(k+1)%runs.length].curve;
      const yaw=prev.yaw+q0.enter*smooth((tm-r.t0)/q)+q0.exit*smooth((tm-r.t1)/q);
      const bodyYaw=prev.yaw+q0.enter*smooth((tm-r.t0+q0.approach)*q0.first)+
        q0.exit*smooth((tm-r.t1+q0.depart)*q0.last)+next.enter*smooth((tm-r.t2+next.approach)*next.first);
      const stop=smooth((tm-r.t0-.16)/.843)*smooth((r.t1-tm)/.756);
      const x=r.x+p*r.dx,y=r.y+p*r.dy;
      // 驿使的躯干先于脚步转向。进弯前半步给落脚留宽，走直道后恢复原步幅。
      const across=sin(bodyYaw-r.yaw),corner=max(abs(across),
        smooth((tm-r.t2+next.approach+.489)*2.571)*min(1,abs(next.enter)));
      return {u:x,v:y,z:walkZ(x,y),yaw,bodyYaw,across,corner,step:smooth((tm-r.t1)/q)*smooth((r.t2-tm)/q),pace:speed,stop};
    };
  }
  // 街坊直接复用测绘底稿里的路径。驿使走面包与鱼货的送货环线，阿达去西坡花房，
  // 薇奥拉在栈桥看船，布鲁诺收拾退潮后溪口的浮木。收工后店员去树荫和桥边。
  const [,stairs,rise,,ridgeway,hearth,northQuay,waterside]=lanes;
  const stop=(p,hold,yaw)=>[...p,hold,yaw];
  const visit=(n,duration)=>stop(lots[n].foot.slice(0,2),duration,sites[n].yaw);
  const stroll=(points,speed)=>route([...points,...points.slice(1,-1).reverse().map(p=>p.slice(0,2))],speed);
  const [delivery,returnPath]=C.errands;
  const express=route([
    visit(0,3.87),...stairs.slice(3,-1).reverse(),stop(delivery[0],2.08,1.172),
    ...delivery.slice(1),visit(1,4.341),...returnPath,...rise.slice(4),[29.46,33.334]
  ],1.347);
  const grocery=stroll([visit(3,3.38),[8.986,18.728],[9.948,16.703],...ridgeway.slice(2,5),stop(C.errands[2][1],5.775,sites[2].yaw),
    ...ridgeway.slice(6,-1),visit(5,4.286)],.84);
  // 南岸的水边与第一只系缆桩分别能望见塔与帆。窄长的北栈道留给造船匠和来修船的人。
  // 原先的观景点在船台背后，无论从哪边过去，都要踏过工位、挤在匠人与客人中间。
  const seaside=stroll([stop([32.476,28.993],3.5,-1.983),[34.208,29.308],
    [36.384,28.995],[38.24,28.966],stop([39.288,29.028],4.5,-1.137)],0.74);
  // 清扫石岸的平肩。站在铺路石上向同高的一侧扫，不能把帚尖探向低两层的水沟。
  const square=stroll([stop([8.1026,30.137],3.72,PI+.123),[7.3574,30.257],
    stop([5.9321,30.299],2.144,.138),stop([5.1559,30.133],2.615,.219)],.926);
  const lane=stroll([stop([11.731,17.818],5.31,.867),...waterside.slice(2,-1),
    stop(waterside.at(-1),3.96,1.236),stop(northQuay[1],4.41,.713)],1.02);
  const eveningWalk=stroll([stop([20.909,10.881],4.819,.92),hearth[3],
    stop([16.822,5.966],4.545,-1.962)],1.014);
  function streetFree(x,y,pad){
    if(room(x,y)||walkZ(x,y)<.96)return false;
    if(sites.some(s=>abs((x-s.cx)*s.dy-(y-s.cy)*s.dx)<s.w+pad&&abs((x-s.cx)*s.dx+(y-s.cy)*s.dy)<s.d+pad))return false;
    if(lamps.some(([u,v])=>hypot(x-u,y-v)<pad+.265))return false;
    if(grove.some(([u,v])=>hypot(x-u,y-v)<pad+.26))return false;
    if(x>35){
      // 系缆桩只到膝盖，按落脚的净宽留出登船口。两侧的栏杆直抵栈桥。
      const post=min(.772,pad+.178);
      if(hypot(x-37.704,y-28.05)<post||hypot(x-37.704,y-29.95)<post||
        x>37.48&&y<27.544||y<18.384||x>38.19&&(y<28.137||y>(x>=39.254&&x<=40.126?30.747:30.21))||x>42.074)return false;
    }
    for(const b of C.bridges){
      const [u,v]=b.local(x,y);
      // 斜着越过桥头时披风也要避开压顶石。木桥的绳柱一直立到桥边。
      const inset=b.stone?b.len/16:0;
      const end=Math.max(inset-u,u-b.len+inset,0),rail=abs(abs(v)-(b.width-.106));
      if(end<pad+.231&&hypot(end,Math.max(0,rail-(b.stone?.221:.086)))<pad+.04)return false;
    }
    return hypot(x-extras[1].u,y-extras[1].v)>1.31+pad;
  }
  // 让出近侧半步。只向平地侧移，不挤进橱窗或落海；拾取和画面按同一位置。
  const passing=new Map();
  function giveWay(p,target,t,h){
    if(!target||abs((target.z??datum)-p.z)>3)return;
    const a=p.u-target.u,b=p.v-target.v,d=hypot(a,b),key=p.pk*10000+(target.pk||0);
    const range=target.pk?3.796:2.727;
    if(d>range){passing.delete(key);return;}
    let prev=passing.get(key);
    if(!prev||t<prev.t||t-prev.t>.792||prev.h!==h){
      // 一次交会固定同一个避让方向，不在交错一帧内从路左跳到路右。
      const v=p.pace*p.step,w=(target.pace||0)*(target.step||0);
      const vx=cos(p.yaw)*v-cos(target.yaw||0)*w,vy=sin(p.yaw)*v-sin(target.yaw||0)*w;
      const r=hypot(vx,vy),c=r>.17?vx/r:cos(p.yaw),s=r>.17?vy/r:sin(p.yaw);
      const side=b*c-a*s>=0?1:-1;
      let dx=-side*s,dy=side*c;
      if(!streetFree(p.u+1.31*dx,p.v+1.31*dy,.83)&&streetFree(p.u-1.31*dx,p.v-1.31*dy,.83)){dx=-dx;dy=-dy;}
      prev={dx,dy,t,h};
      passing.set(key,prev);
    }
    prev.t=t;
    const {dx,dy}=prev,side=a*dx+b*dy;
    const extent=clamp((range-d)/(range-.516));
    const reach=target.pk?1.873:1.523;
    let offset=(reach-side)*smooth(extent);
    if(offset<=0)return;
    if(!streetFree(p.u+offset*dx,p.v+offset*dy,.834)){
      let low=0,high=offset;
      for(let i=0;i<7;i++){
        const mid=(low+high)*.5;
        if(streetFree(p.u+mid*dx,p.v+mid*dy,.834))low=mid;
        else high=mid;
      }
      offset=low;
    }
    p.u+=offset*dx;p.v+=offset*dy;
  }
  // 居民在宽敞处侧让，在花架、人行道和船桩夹出的窄处先停步。
  // 只保留当前相遇的动画时间。读档、传送或跳切时间均从当天的日程重新定位。
  const visitorPauses=new Map();
  function stepBy(p,player,others,previous,dt,visitor,walk){
    if(previous&&dt===0){p.u=previous.u;p.v=previous.v;return;}
    // 脚掌会在身位外多迈一截。南岸软滩、栈桥尽头的缝和鱼摊柜前留给水与顾客。
    const clear=(u,v)=>(p.id!=='tourist'||u<=40.126&&(u>=35.992||v>28.137)&&
      (u>=31.826||v>29.814)&&!(u>35.627&&u<39.09&&v>29.453))&&streetFree(u,v,.859)&&!others.some(q=>hypot(u-q.u,v-q.v)<1.673);
    const dx=p.u-player.u,dy=p.v-player.v,d=hypot(dx,dy);
    const radius=1.579;
    const travel=previous?hypot(player.u-previous.x,player.v-previous.y):0;
    // 没有指定路线时，以刚走出的方向预留小半巷。停步或转身立即停止外推。
    if(!walk&&previous&&travel>.024&&dt>0&&d<8.65){
      const predict=min(9.112,travel*.804/dt);
      const k=predict/travel;
      walk={i:0,pts:[{u:player.u+(player.u-previous.x)*k,v:player.v+(player.v-previous.y)*k}]};
    }
    // 两只系缆桩把过道收成单人宽。旅人提前让到迎客台的一边，不抢先钻进渔摊与顾客之间。
    if(p.id==='tourist'&&previous&&previous.u>37.186&&d<8.626&&travel>.018&&
      player.u<40.685&&player.u>30.764&&player.v>21.2&&player.v<32&&player.u>=previous.x-.001){
      const side=previous.bay||(player.v<28.31?1:-1);
      const a=39.711,b=side<0?28.158:30.632;
      if(clear(a,b)){p.u=a;p.v=b;p.bay=side;walk=null;}
    }
    // 顺着玩家已选的折线路径先让出半步。下坡时若等两人同高才避让，转过石阶就会撞个正着。
    if(walk){
      const look=min(12.25,max(8.123,5.142*(PP.G?.save?.settings?.fpSpeed||1)));
      if(d<look&&abs((player.z??datum)-p.z)<look+1.28){
        let x=player.u,y=player.v,remain=look+.25,closest=1.95,point;
        for(let i=walk.i;i<walk.pts.length&&remain>0;i++){
          const u=walk.pts[i].u-x,v=walk.pts[i].v-y,len=hypot(u,v);
          if(len<.001)continue;
          const cx=u/len,cy=v/len,t=max(0,min(remain,len,(p.u-x)*cx+(p.v-y)*cy));
          const a=x+cx*t,b=y+cy*t,r=hypot(p.u-a,p.v-b);
          if(r<closest){closest=r;point={a,b,cx,cy};}
          x+=u;y+=v;remain-=len;
        }
        if(point&&abs(walkZ(point.a,point.b)-p.z)<3){
          const {a,b,cx,cy}=point;
          const basis=previous||p,side=(basis.v-b)*cx-(basis.u-a)*cy>=0?1:-1;
          let found=false;
          for(const sign of [side,-side]){
            for(const advance of [0,.396,-.538,.926,-1.233,1.462,-1.832,2.115,-2.347]){
              const u=a-sign*cy*1.821+advance*cx,v=b+sign*cx*1.821+advance*cy;
              if(!clear(u,v)||abs(walkZ(u,v)-p.z)>2.08)continue;
              p.u=u;p.v=v;found=true;break;
            }
            if(found)break;
          }
        }
      }
    }
    if(visitor&&hypot(p.u-player.u,p.v-player.v)<radius){
      const axis=d>.001?Math.atan2(dy,dx):p.yaw+PI;
      let best=Infinity,pos;
      for(const r of [radius,radius+.41,radius+.849]){
        for(let j=0;j<30;j++){
          const b=axis+(j%2?1:-1)*ir((j+1)*.5)*TAU/30;
          const u=player.u+r*cos(b),v=player.v+r*sin(b);
          const cost=(u-p.u)**2+(v-p.v)**2+(previous?1.61*((u-previous.u)**2+(v-previous.v)**2):0);
          if(cost<best&&clear(u,v)){pos={u,v};best=cost;}
        }
        if(pos)break;
      }
      if(pos)Object.assign(p,pos);
    }
    if(!previous)return;
    const x=p.u-previous.u,y=p.v-previous.v,separation=hypot(x,y);
    // 只有系缆桩之间的窄路需要旅客临时加快两步。街道宽，送货人仍用平常的侧让步幅。
    const brisk=p.id==='tourist'?smooth((travel/max(dt,.002)-6)/5):0;
    const limit=max(2.68*dt,min(.289,(4.5+.98*brisk)*dt,travel+dt*1.33))+.00001;
    if(separation>limit){
      const ux=previous.u+limit*x/separation,vy=previous.v+limit*y/separation;
      if((!visitor||hypot(ux-player.u,vy-player.v)>1.374)&&clear(ux,vy)){p.u=ux;p.v=vy;return;}
      // 两个人在狭巷迎面走时，宁可顺巷退两步，也不跨过玩家换到另一边。
      let best=Infinity,dx0=previous.u,dy0=previous.v;
      const angle=Math.atan2(y,x),lead=travel>.003?min(.436/max(.001,dt),2.044/travel):0;
      const soonX=player.u+(player.u-previous.x)*lead,soonY=player.v+(player.v-previous.y)*lead;
      for(let j=-1;j<48;j++){
        const a=angle+j*TAU/48;
        const u=previous.u+(j<0?0:limit*cos(a)),v=previous.v+(j<0?0:limit*sin(a));
        const cost=(p.u-u)**2+(p.v-v)**2+489*max(0,1.447-hypot(u-player.u,v-player.v))**2+
          18*max(0,1.591-hypot(u-soonX,v-soonY))**2;
        if(cost<best&&clear(u,v)){best=cost;dx0=u;dy0=v;}
      }
      p.u=dx0;p.v=dy0;
    }
  }

  // 旅客在提着望远镜驻足时也得走两步才能让开。脚步按实际移动距离推进，
  // 一次绘制里重复取角色位置不会使脚再迈一次。回到巡路时用原来的行走节拍接上。
  function deckSteps(p,previous,dt,u,v){
    const old=previous.sidestep;
    if(!dt){
      p.bay=previous.bay;
      p.sidestep=old;p.step=previous.step;p.stop=previous.stop;
      return;
    }
    const offset=hypot(p.u-u,p.v-v);
    if(offset<.006&&!old)return;
    const dx=p.u-previous.u,dy=p.v-previous.v,len=hypot(dx,dy);
    const angle=len>.0004?Math.atan2(dy,dx):(old?.angle??p.yaw);
    const up=offset>.005||p.step<.284?clamp(len/(dt*1.461)):0;
    const weight=max(up,(old?.weight||0)-dt*5.628);
    if(offset<.006&&weight<.002)return;
    const phase=(old?.phase||0)+len*PI/.499;
    p.sidestep={angle,phase,weight};
    p.stop*=1-smooth(weight*2.2);
    p.step=offset>.005?0:p.step*(1-smooth(weight*4.7));
  }

  // 巡岸与邻里有正式班次，观景旅人是访客。停工不把工作线换成另一套巡逻动画。
  const paused=id=>PP.METRO?.ecology?.worker?.(PP.G?.save?.econ?.metro,id)?.paused;
  function people(t=performance.now()/1000,h=new Date(Date.now()).getHours(),player=PP.isle?.dest?.()==='metro'?PP.isle.fpState?.()?.q:null){
    const fp=player&&PP.isle?.fpState?.(),walk=fp?.q===player&&fp?.auto;
    const list=[],add=(pk,id,nm,style,track,time)=>{
      if(id!=='tourist'&&paused(style<6?sites[style].id:id)){
        visitorPauses.delete(pk);
        return;
      }
      const recent=player&&visitorPauses.get(pk);
      const prev=recent&&t>=recent.t&&t-recent.t<.79&&h===recent.h&&hypot(recent.x-player.u,recent.y-player.v)<min(3.49,.416+18*(t-recent.t))?recent:null;
      const dt=prev?t-prev.t:0;
      let clock=prev?prev.clock+dt:time;
      const p={id,pk,nm,style,...track(clock)};
      const visitor=player&&abs((player.z??datum)-p.z)<5.86;
      if(visitor&&prev){
        const old=track(prev.clock),dx=old.u-player.u,dy=old.v-player.v,d=hypot(dx,dy);
        if(d<2.623&&dx*cos(old.yaw)+dy*sin(old.yaw)<.239){
          // 看见人先减速。客人停在面前时，维持可交谈的距离，不会消失或穿过对方。
          const k=smooth((d-1.626)/.948);
          clock=prev.clock+dt*k;
          Object.assign(p,track(clock));
          p.step*=k;
          p.stop*=k;
        }
      }
      const routeX=p.u,routeY=p.v;
      for(const other of list)giveWay(p,other,t,h);
      // 在转角或第三人加入时向空地补一步，保持衣袖和皮囊之间的距离。
      for(let j=0;j<3;j++){
        let moved=false;
        for(const q of list){
          const x=p.u-q.u,y=p.v-q.v,s=x*x+y*y;
          if(s>=2.9241||s<1e-9)continue;
          const f=1.71/Math.sqrt(s)-1,u=p.u+x*f,v=p.v+y*f;
          if(streetFree(u,v,.831)){p.u=u;p.v=v;moved=true;}
        }
        if(!moved)break;
      }
      // 高差跨过阈值后照常沿露出的街面回正，不能一帧弹回巡路。
      if(visitor||prev)stepBy(p,player,list,prev,dt,visitor,walk);
      if(p.id==='tourist'&&prev)deckSteps(p,prev,dt,routeX,routeY);
      if(player)visitorPauses.set(pk,{t,h,clock,u:p.u,v:p.v,x:player.u,y:player.v,
        bay:p.bay,sidestep:p.sidestep,step:p.step,stop:p.stop});
      p.z=walkZ(p.u,p.v);list.push(p);
    };
    if(h>=7&&h<20)add(7410,'courier','驿使'+locals.get('courier').person,6,express,t);
    if(h>=7&&h<19)add(7411,'neighbour',locals.get('neighbour').person,7,grocery,t+9.52);
    if(h>=8&&h<21)add(7418,'tourist','旅人'+locals.get('tourist').person,8,seaside,t+3.06);
    if((h>=5&&h<11)||(h>=15&&h<20))add(7419,'cleaner','巡岸人'+locals.get('cleaner').person,9,square,t+4.626);
    const leisure={5:[0,1],6:[2],7:[5],18:[5],19:[1,2],20:[0,3],21:[4]}[h]||[];
    for(const [j,i] of leisure.entries()){
      const s=sites[i];
      if(PP.METRO?.staffed?.(s.id,h))continue;
      add(7412+i,'after_'+s.id,s.staff,i,j?lane:eveningWalk,t+i*13.722);
    }
    for(const p of list)p.yaw=p.bodyYaw;
    return list;
  }
  const extras=[
    {pk:7420,id:'ferry',nm:'暮星号驾驶台',u:41.15,v:19.47,z:datum,stand:[41.15,21.62],yaw:-PI/2},
    {pk:7421,id:'shell',nm:'塞壬之螺',u:13.9,v:21.3,z:floor(13.9,21.3),stand:[11.62,22.13],yaw:-.35}
  ];
  const find=(pk,t)=>sites.find(s=>s.pk===pk||s.id===pk)||extras.find(s=>s.pk===pk||s.id===pk)||
    people(t).find(s=>s.pk===pk||s.id===pk);

  function build(o={}){
    const m=new Mesh();
    C.build(m,o);pierDeck(m);
    const tidal=m.w.length;
    tidalBeds(m);
    m.globeLayers.wet.push([tidal,m.w.length]);
    m.joints=new Map();
    const counters=new Mesh();
    for(const [i,s] of sites.entries()){
      buildings[i](m,s,o);counter(m,s);goods(m,s);counterDetails(counters,s);ateliers(m,s);
      wharfFittings(counters,s,!!o.snow||o.season==='winter');
      if(i>0&&i<4)windowGardens(m,i,o.snow||o.season==='winter',false);
    }
    m.counterHits={p:counters.p,w:counters.w,m:counters.m};
    for(const pane of litPanes)casement(m,pane);
    innerFaces(m);
    if(PP.QUARTER){
      const q=PP.QUARTER,season=o.snow?'winter':o.season??'summer';
      q.archFeet(m,season);
      for(const s of q.homes)q.weather(m,s,season,false);
      for(const s of sites)q.weather(m,s,season,false);
    }
    waterfront(m);
    lamps.forEach(([x,y],i)=>lamp(m,x,y,i));
    arboretum(m,o);
    PP.CRAFTYARDS?.buildPort(m);
    return m;
  }
  function dyn(m,o={}){
    if(o.globeDive){shoal(m,o);fry(m,o);return m;}
    const time=PP.env?.get?.()?.time;
    const light=time?.light??(o.phase==='night'?0:o.phase==='dusk'||o.phase==='dawn'?.34:1);
    const dusk=smooth((.973-light)/.792);
    // 透过门看进来的观察者也能看到窗内陈设和岸草，不触发交易或让路。
    instruments(m,dusk);C.dyn(m,o);PP.QUARTER?.verge(m,o,sites);wheel(m,o.t||0);vanes(m,o.t||0);
    if(dusk>.21)lampInsets(m,dusk,o.lampsOff||0);
    PP.HARBOR3D?.draw(m,o,dusk);
    community(m,o);
    counterObjects(m,o);
    displayStock(m,o);
    neighbourhood(m,o);
    shoppingNotes(m,o);
    shoal(m,o);
    fry(m,o);
    brushwood(m,o);
    streetPlanting(m,o);greenhouseAir(m,o,light);chartRoom(m,o);
    return m;
  }


  // 久晒的镶边与湿铜泛灰绿，钢铁和黄铜各自留一层褐锈。常摩擦的枢轴、钟盘整点局部露亮。
  const PEARL='#dbc9a8',IVORY='#f2dfbd',SLATE='#504a48',BRASS='#876b54',SAND='#c4a780',
    STEEL='#635954',TEAL='#527871',DARK='#403735',WALNUT='#80563d',GLASS='#92a997',GOLD='#b99d72',
    OXIDE='#516e69',OLD_TIN='#72817c',PIVOT='#a48c6a',FORGE='#514f48';
  // 海风把临街的油漆磨成灰青。砂岩偏杏，梁木在暗处保留一点紫灰，暖色留给窑口、灯芯和摊上的果实。
  const palettes=[
    ['#506e66','#a4ae8c','#42534f','#cea876'],['#905b4d','#c69369','#61453d','#d8ad7a'],
    ['#697d63','#adba90','#47594d','#d9af84'],['#60677c','#a4a9b0','#494b5a','#bd956e'],
    ['#546d7a','#91aaa4','#3c535d','#c68f67'],['#516b68','#95a69b','#404f50','#c99f68']
  ];
  const lime=['#cbbc9f','#e0c7a6','#d7cbb0','#d6c8ae','#c6bcaa','#d7cbb6'];
  const wood=['#564038','#654333','#5b503f','#54403a','#5b4439','#58453e'];
  const tiles=['#5c7167','#945a46','#658988','#716872','#686660','#4b6062'];
  const rgb=c=>{
    if(typeof c!=='string')return c;
    const n=parseInt(c.slice(1),16);
    return [(n>>16)/255,((n>>8)&255)/255,(n&255)/255];
  };
  function mix(a,b,k){
    const c=rgb(a),d=rgb(b);
    return [c[0]+(d[0]-c[0])*k,c[1]+(d[1]-c[1])*k,c[2]+(d[2]-c[2])*k];
  }
  const norm=(x,y,z)=>{const f=hypot(x,y,z)||1;return [x/f,y/f,z/f];};
  function unitCross(a,b,c,d){
    const p=b[0]-a[0],q=b[1]-a[1],r=(b[2]-a[2])*.4081;
    const u=d[0]-c[0],v=d[1]-c[1],w=(d[2]-c[2])*.4081;
    return norm(q*w-r*v,r*u-p*w,p*v-q*u);
  }
  // 局部轴，按地标朝向旋转。圆角面与椭圆按真实长宽计算法线。
  function at(u,v,z,yaw=PI*.5){
    const dx=cos(yaw),dy=sin(yaw);
    return (x,y,h=0)=>[u+dy*x+dx*y,v-dx*x+dy*y,z+h];
  }
  // 同一局部坐标系中的实心木方相接时，只去掉四角均被另一整块实物覆盖的内面。
  // 每个面的两个三角形连续，按源顺序压紧；不改外廓、法线、拾取号和透明物件。
  function innerFaces(m){
    const hidden=[],eps=1e-7;
    for(const group of m.joints.values()){
      for(const a of group){
        let mask=0;
        for(const b of group){
          if(a===b||a[1]<b[0]-eps||a[0]>b[1]+eps||a[3]<b[2]-eps||a[2]>b[3]+eps||
             a[5]<b[4]-eps||a[4]>b[5]+eps)continue;
          const X=a[0]>=b[0]-eps&&a[1]<=b[1]+eps,Y=a[2]>=b[2]-eps&&a[3]<=b[3]+eps;
          if(X&&Y){
            if(a[5]<b[5]-eps)mask|=1;
            if(a[4]>b[4]+eps)mask|=2;
          }
          if(a[4]<b[4]-eps||a[5]>b[5]+eps)continue;
          if(X){
            if(a[2]>b[2]+eps)mask|=4;
            if(a[3]<b[3]-eps)mask|=8;
          }
          if(Y){
            if(a[1]<b[1]-eps)mask|=16;
            if(a[0]>b[0]+eps)mask|=32;
          }
        }
        for(let j=0;j<6;j++)if(mask&(1<<j))hidden.push(a[6]+j*6);
      }
    }
    delete m.joints;
    if(!hidden.length)return;
    hidden.sort((a,b)=>a-b);hidden.push(m.m.length);
    for(const channel of [m.m,m.w,m.p,m.n,m.c]){
      const size=channel===m.w||channel===m.m?1:3;
      let cur=hidden[0]*size;
      for(let j=1;j<hidden.length;j++){
        const from=(hidden[j-1]+6)*size,to=hidden[j]*size;
        if(to>from)channel.copyWithin(cur,from,to);
        cur+=to-from;
      }
      channel.length=cur;
    }
  }
  function box(m,f,x0,y0,z0,x1,y1,z1,col,mat=M.plaster,top,tm){
    // 不同朝向的房屋要按实际四边建模，不能拿对角顶点的世界轴包围盒代替。
    if(x1<x0)[x1,x0]=[x0,x1];if(y1<y0)[y1,y0]=[y0,y1];if(z1<z0)[z1,z0]=[z0,z1];
    if(m.joints&&m.sway<=0&&mat!==M.glass&&tm!==M.glass){
      let boxes=m.joints.get(f);if(!boxes){boxes=[];m.joints.set(f,boxes);}
      boxes.push([x0,x1,y0,y1,z0,z1,m.m.length]);
    }
    const a=f(x0,y0,z0),b=f(x1,y0,z0),c=f(x1,y1,z0),d=f(x0,y1,z0);
    const e=f(x0,y0,z1),g=f(x1,y0,z1),h=f(x1,y1,z1),j=f(x0,y1,z1);
    m.quad(e,g,h,j,top||col,tm??mat);m.quad(d,c,b,a,col,mat);
    m.quad(a,b,g,e,col,mat);m.quad(c,d,j,h,col,mat);
    m.quad(b,c,h,g,col,mat);m.quad(d,a,e,j,col,mat);
  }
  function quad(m,f,x0,y0,z0,x1,y1,z1,col,mat=M.flat){
    m.quad(f(x0,y0,z0),f(x1,y1,z0),f(x1,y1,z1),f(x0,y0,z1),col,mat);
  }
  function patch(m,f,x0,y0,x1,y1,z,col,mat=M.flat){
    m.quad(f(x0,y0,z),f(x1,y0,z),f(x1,y1,z),f(x0,y1,z),col,mat);
  }
  function tube(m,f,a,b,r,s,c,mat=M.metal,n=6){m.stem(f(...a),f(...b),r,s,c,mat,n);}
  function spire(m,f,x,y,z0,z1,r,s,c,mat=M.metal,n=7){
    const p=f(x,y,z0);
    m.cyl(...p,p[2]+z1-z0,r,s,c,mat,n);
  }
  function disc(m,f,x,y,z,rx,rz,c,mat=M.flat,count=16){
    const o=f(x,y,z);
    for(let i=0;i<count;i++){
      const a=i*TAU/count,b=(i+1)*TAU/count;
      m.tri(o,f(x+rx*cos(b),y,z+rz*sin(b)),f(x+rx*cos(a),y,z+rz*sin(a)),c,mat);
    }
  }
  function strip(m,f,pts,r,c,mat=M.metal,n=5){
    let last=f(...pts[0]);
    for(let i=1;i<pts.length;i++){
      const p=f(...pts[i]);
      m.stem(last,p,r,r,c,mat,n);last=p;
    }
  }
  function loft(m,rings,col,mat=M.flat,cap=false,facet=null){
    const last=rings.length-1,n=rings[0].length,polar=cap==='polar';
    let normals;
    for(let k=0;k<=last;k++){
      const prev=rings[max(0,k-1)],row=rings[k],next=rings[min(last,k+1)];
      const N=polar&&(k===0||k===last)?Array(n).fill([0,0,k===0?-1:1]):
        row.map((p,i)=>unitCross(row[(i+n-1)%n],row[(i+1)%n],prev[i],next[i]));
      if(k){
        const a=typeof col==='function'?col(k-1):col,b=typeof col==='function'?col(k):col;
        for(let i=0;i<n;i++){
          const j=(i+1)%n;
          const tint=facet?.(k,i);
          if(!polar||k!==1)m.triN(prev[i],prev[j],row[j],normals[i],normals[j],N[j],tint||a,tint||a,tint||b,mat);
          if(!polar||k!==last)m.triN(prev[i],row[j],row[i],normals[i],N[j],N[i],tint||a,tint||b,tint||b,mat);
        }
      }
      if(cap&&!polar&&(k===0&&cap!=='top'||k===last&&cap!=='base')){
        const c=typeof col==='function'?col(k):col;
        for(let i=1;i<n-1;i++)m.tri(row[0],row[k?i:i+1],row[k?i+1:i],c,mat);
      }
      normals=N;
    }
  }
  // 每圈为 高、左右半径、前后半径、向前偏移、侧移。用于容器、衣料和脸部。
  function turn(m,f,x,y,z,rings,c,mat=M.flat,n=10,seal=true){
    loft(m,rings.map(([h,w,d=w,off=0,side=0])=>Array.from({length:n},(_,i)=>{
      const a=i*TAU/n;
      return f(x+side+w*cos(a),y+off+d*sin(a),z+h);
    })),c,mat,seal);
  }
  function oval(m,f,x,y,z,w,d,h,c,mat=M.flat,n=9,k=5){
    // 球极共享一点和光滑法线，避免原本藏在指尖、果肉与眼眶的两圈针尖小面。
    const rows=[];
    for(let j=0;j<=k;j++){
      const a=(j/k-.5)*PI,r=j===0||j===k?0:cos(a);
      rows.push(Array.from({length:n},(_,i)=>f(x+w*r*cos(i*TAU/n),y+d*r*sin(i*TAU/n),z+h*sin(a))));
    }
    loft(m,rows,c,mat,'polar');
  }
  function cornerLoop(f,x,y,z,w,d,r,n=3){
    const row=[];
    for(let i=0;i<4;i++){
      const a=i*PI*.5,cx=x+(i===0||i===3?w-r:r-w),cy=y+(i<2?d-r:r-d);
      for(let j=0;j<=n;j++){
        const angle=a+.5*PI*j/n;
        row.push(f(cx+r*cos(angle),cy+r*sin(angle),z));
      }
    }
    return row;
  }
  function roundBox(m,f,x,y,z,w,d,h,r,c,mat=M.plaster,n=3){
    const a=cornerLoop(f,x,y,z,w,d,r,n),b=cornerLoop(f,x,y,z+h,w,d,r,n);
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length;m.quad(a[i],a[j],b[j],b[i],c,mat);
      if(i>0&&i<a.length-1){
        m.tri(b[0],b[i],b[j],c,mat);
        m.tri(a[0],a[j],a[i],c,mat);
      }
    }
  }
  function paint(m,fn){
    // 石缝、编织地毯和薄饰面不垫高脚底体素。
    const s=m.sway;m.sway=.00001;fn();m.sway=s;
  }
  const world=(x,y,z)=>[x,y,z];

  // 起点扎在土里或长在枝头。分成两半的叶肉沿中脉上拱，叶缘在侧光下仍能分辨。
  // 香草和低矮植株。相同的四片三角保留升起的叶肩和前缘的卷曲，收尖只在末端一小段。
  function leaflet(m,p,a,len,w,rise,c,up=.36,bend=.05,mat=M.leaf){
    const dx=cos(a),dy=sin(a);
    const q=(k,h,z)=>[p[0]+dx*len*k-dy*w*h,p[1]+dy*len*k+dx*w*h,p[2]+rise*k+z*len];
    const l=q(.276,-.86,bend*.86),r=q(.336,.964,bend+.147);
    const L=q(.804,-.732,bend*.914+.162),R=q(.775,.723,bend*.637),tip=q(.979,.03,-.054);
    const n=norm(dx,dy,up),left=norm(dx+dy*.43,dy-dx*.43,up+.23),right=norm(dx-dy*.34,dy+dx*.34,up+.19);
    const stem=mix(c,DARK,.205),sun=mix(c,IVORY,.084);
    m.triN(p,l,r,n,left,right,stem,c,c,mat);m.triN(l,L,r,left,n,right,c,sun,c,mat);
    m.triN(r,L,R,right,n,n,c,sun,c,mat);m.triN(L,tip,R,n,n,right,sun,sun,c,mat);
  }
  // 随身嫩枝随手骨移动，不能用风场中的固定植被坐标。叶柄扎入实枝，两侧叶片分开卷曲。
  function shootLeaf(m,p,a,len,w,h,c,oak=false){
    const dx=cos(a),dy=sin(a),lean=.389*sin(3.028*a+h),front=mix(c,'#ede7a4',.21),stem=mix(c,'#50522b',.27);
    const row=(t,r)=>{
      const sway=.117*sin(3*t+a)*w,base=len*t;
      const p0=p[0]+dx*base-dy*sway,p1=p[1]+dy*base+dx*sway;
      const p2=p[2]+h*t+len*(.541*sin(2.613*t)-.366*t*t);
      const q=s=>{
        const off=s*w*r;
        return [p0-dy*off-dx*.073*r*s*w,p1+dx*off-dy*.073*r*s*w,p2+HZ*(lean*off-.293*abs(off))];
      };
      return [q(-1),q(0),q(1)];
    };
    const sizes=oak?[.054,.078,.643,.79,.572,.939,.993,.738,1,.853,.584,.653,.527,.264,.051]:
      [.058,.105,.751,.996,.889,.628,.347,.049];
    let prev;
    for(let i=0;i<sizes.length;i++){
      const t=i/(sizes.length-1),b=row(t,sizes[i]);
      if(i){
        const bright=mix(stem,front,t*.729+.238),shade=mix(c,front,.077+.223*t);
        const left=norm(-dx*h*.426+dy*len*.319,-dy*h*.426-dx*len*.319,len);
        const right=norm(-dx*h*.426-dy*len*.319,-dy*h*.426+dx*len*.319,len);
        const n=norm(-dx*h*.433,-dy*h*.433,len);
        m.triN(prev[0],b[0],b[1],left,left,n,shade,shade,bright,M.leaf);
        m.triN(prev[0],b[1],prev[1],left,n,n,shade,bright,bright,M.leaf);
        m.triN(prev[1],b[1],b[2],n,n,right,bright,bright,c,M.leaf);
        m.triN(prev[1],b[2],prev[2],n,right,right,bright,c,c,M.leaf);
      }
      prev=b;
    }
  }
  function florets(m,p,a,r,col,n=5,tilt=.5){
    const c0=mix(col,'#fff9e6',.23),c1=mix(col,'#ffe8af',.11),q=[p[0],p[1],p[2]+r*.41];
    const pt=(b,k,z)=>[p[0]+cos(b)*r*k,p[1]+sin(b)*r*k,p[2]+r*(z+sin(b-a)*k*tilt)];
    for(let j=0;j<n;j++){
      const b=a+j*TAU/n;
      const v0=pt(b-.45,.73,.65),v1=pt(b,1,.81),v2=pt(b+.45,.73,.65);
      m.tri(q,v0,v1,j%2?c1:col,M.leaf);m.tri(q,v1,v2,j%2?c0:c1,M.leaf);
      m.tri(pt(b-PI/n,.32,.584),pt(b+PI/n,.32,.584),pt(0,0,1.06),j%2?'#f7ce67':'#eeac48',M.flat);
    }
  }
  // 铸铜系缆墩上的小提灯。玻璃腹中心与真实点光源同高，灯座与灯帽都咬住棱肋。
  function lamp(m,u,v,i){
    m.pk(PP.DEST.PK.lamp+i);
    const z=walkZ(u,v),yaw=i*.361,lead='#405556',edge='#70665c',ash='#514943';
    const p=(n,r,h)=>[u+cos(n*TAU/6+yaw)*r,v+sin(n*TAU/6+yaw)*r,z+h];
    const bands=[
      [.357,-.091],[.367,.19],[.351,.282],[.295,.377],[.285,.486],[.219,.58],
      [.186,.916],[.151,.959],[.152,1.346],[.186,1.401],[.177,1.511],
      [.115,2.7],[.136,2.782],[.142,2.827],[.125,2.89],[.176,3.073],[.301,3.211],
      [.304,3.276],[.262,3.321],[.334,4.102],[.393,4.136],[.388,4.211]
    ];
    const colors=[SLATE,ash,edge,lead,SLATE,lead,OXIDE,DARK,OLD_TIN,edge,lead,edge,OXIDE,ash,lead,edge,OLD_TIN,ash,'#718588',edge,lead];
    for(let j=0;j<6;j++){
      const panel=(r,h)=>p(j,r,h),next=(r,h)=>p(j+1,r,h);
      for(let k=0;k<bands.length-1;k++){
        const a=bands[k],b=bands[k+1];
        m.quad(panel(...a),next(...a),next(...b),panel(...b),colors[k],k===18?M.glass:M.metal);
      }
      // 风帽上的鱼尾折片汇到小铜尖，接缝略高，背光面留出出气铜圈。
      const tip=p(j+.5,.186,4.434),L=panel(.389,4.207),R=next(.389,4.207);
      const l=panel(.135,4.529),r=next(.135,4.529);
      m.tri(L,R,tip,lead,M.metal);m.tri(R,r,tip,'#61736a',M.metal);
      m.tri(panel(.262,3.321),next(.262,3.321),p(0,0,3.347),edge,M.metal);
      m.tri(next(.334,4.102),panel(.334,4.102),p(0,0,4.109),ash,M.metal);
      m.tri(r,l,tip,lead,M.metal);m.tri(l,L,tip,'#586859',M.metal);
      m.quad(l,r,next(.138,4.661),panel(.138,4.661),ash,M.metal);
      m.tri(panel(.138,4.661),next(.138,4.661),p(0,0,4.888),OXIDE,M.metal);
      m.stem(panel(.262,3.216),panel(.346,4.153),.019,.024,ash,M.metal,4);
      m.stem(L,l,.012,.012,edge,M.metal,3);
      const a=p(j,.157,2.976),c=p(j,.283,3.111),d=p(j,.286,3.186);
      for(const k of [-1,1])m.tri(a,p(j+.061*k,.224,2.997),c,edge,M.metal);
      m.tri(a,c,d,OLD_TIN,M.metal);
      if(!(j%2))m.stem(p(j+.5,.241,.269),p(j+.5,.248,.386),.041,.032,edge,M.metal,5);
    }
    m.pk(0);
  }
  // 座内的透光刻花与主灯共用开关。留在铸件凹槽里。
  function lampInsets(m,dusk,off){
    const tint=mix('#76513b','#f1c389',dusk);
    for(const [i,[x,y]] of lamps.entries())if(!(off&(1<<i))){
      const z=walkZ(x,y),p=(a,h)=>[x+.153*cos(a),y+.153*sin(a),z+h];
      m.pk(PP.DEST.PK.lamp+i);
      for(let j=0;j<6;j++){
        const a=(j+.5)*TAU/6+i*.361;
        m.quad(p(a,.977),p(a-.257,1.148),p(a,1.325),p(a+.257,1.148),tint,M.glow);
      }
    }
    m.pk(0);
  }
  function pierDeck(m){
    const z=datum;
    for(const [x,y,len] of [[34.6,27.89,3.87],[38.47,26.58,4.25]]){
      const w=x<37?2.22:4.84,count=Math.ceil(len/.258);
      m.box(x,y,z-.39,x+len,y+w,z-.099,'#6d5643',M.plank);
      for(let i=0;i<count;i++){
        const u=x+i*len/count;
        m.box(u+.008,y-.01,z-.106,u+len/count-.006,y+w+.01,z,mix('#986c47','#e4b879',.28+.44*random(x,i)),M.plank);
        for(let j=0;j<2;j++){
          // 铁钉身在木板里，外露的五边形钉帽与原来等高。
          const px=u+.069,py=j?y+w-.09:y+.09;
          const nail=k=>[px+.027*cos(k*TAU/5),py+.027*sin(k*TAU/5),z+.0007];
          for(let k=1;k<4;k++)m.tri(nail(0),nail(k),nail(k+1),SLATE,M.metal);
        }
      }
    }
    // 船舷两侧的系缆桩标出登船口，慢行道北侧沿驳岸留出完整的无障碍道。
    for(const x of [39.42,42.35]){
      m.cyl(x,27.152,z,z+.286,.255,.24,SLATE,M.metal,7);
      m.cyl(x,27.152,z+.28,z+1.77,.161,.16,STEEL,M.metal,7);
      m.cyl(x,27.152,z+1.752,z+1.96,.237,.23,PIVOT,M.metal,7);
    }
    m.box(35.51,17.41,z-.44,38.62,27.89,z-.09,SLATE,M.plank);
    for(let j=0;j<38;j++){
      const v=17.41+j*10.48/38;
      m.box(35.51,v+.007,z-.123,38.62,v+10.48/38-.007,z,mix('#946544','#ddb579',.29+random(j,742)*.47),M.plank);
    }
    for(let j=0;j<=5;j++){
      const v=17.54+j*1.74;
      m.cyl(38.44,v,floor(38.44,v)-.48,z-.22,.114,.114,WALNUT,M.bark,7);
      m.cyl(38.44,v,z-.25,z+2.47,.065,.073,STEEL,M.metal,6);
      m.cyl(38.44,v,z+2.457,z+2.614,.084,.084,OLD_TIN,M.metal,6);
    }
    for(const h of [.878,2.427]){
      m.stem([38.44,17.54,z+h],[38.44,26.24,z+h],.043,.043,STEEL,M.metal,6);

    }
    // 头部与中段分别立柱，下水游至平台下可看到缠麻防碰桩和潮痕。
    for(const [x,y] of [[37.704,28.05],[37.704,29.95],[38.63,26.75],[38.63,31.25],[42.56,26.75],[42.56,31.25]]){
      const top=datum+1.29,low=min(floor(x,y)-1,-.48);
      m.cyl(x,y,low,-.22,.164,.167,'#304d52',M.bark,7);
      m.cyl(x,y,-.22,top,.167,.149,'#825634',M.bark,7);
      m.cyl(x,y,top-.35,top+.02,.17,.166,STEEL,M.metal,7);
      m.cyl(x,y,top+.02,top+.16,.166,.092,OXIDE,M.metal,7);
    }
    for(const x of [38.73,42.49])for(const y of [26.47,31.53]){
      const f=at(x,y,.36),r=.28;
      const row=Array.from({length:13},(_,i)=>[cos(TAU*i/12)*r,0,sin(TAU*i/12)*r*2.45]);
      strip(m,f,row,.094,'#8f673e',M.flat,6);
      m.stem([x,y,.94],[x,y>29?31.25:26.75,1.24],.024,.024,SAND,M.cloth,5);
    }
  }

  // 主街的六块招牌，编号图案在柜台和橱窗复现，走在同一街上也能辨认每家铺面。
  function insignia(m,f,index,x,y,z,r,ink){
    const p=(u,v,e=0)=>f(x+r*u,y+e,z+2.45*r*v);
    const slice=(pts,c=ink,depth=0)=>{
      for(let i=1;i+1<pts.length;i++)
        m.tri(p(...pts[0],depth),p(...pts[i],depth),p(...pts[i+1],depth),c,M.flat);
    };
    const bar=(a,b,w=.041,c=ink,e=0)=>{
      const dx=b[0]-a[0],dy=b[1]-a[1],s=w/(hypot(dx,dy)||1);
      slice([[a[0]-dy*s,a[1]+dx*s],[a[0]+dy*s,a[1]-dx*s],[b[0]+dy*s,b[1]-dx*s],[b[0]-dy*s,b[1]+dx*s]],c,e);
    };
    if(index===0){
      // 船首的羊鱼有两条辨识度很高的颏须，渔市以此为印。
      const red='#d48b6b';
      slice([[-.84,0],[-.53,.359],[-.08,.432],[.45,.18],[.56,-.065],[.27,-.35],[-.21,-.414],[-.61,-.27]],red);
      slice([[.32,.02],[.85,.46],[.756,-.02],[.76,-.42]],red);
      disc(m,f,x-.44*r,y+.014,z+.26*r,.102*r,.25*r,DARK,M.flat,8);
      slice([[-.25,.42],[.08,.74],[.45,.24]],red);
      bar([-.673,-.187],[-.847,-.481],.033,ink,.019);bar([-.53,-.244],[-.632,-.619],.029,ink,.019);
      bar([-.142,.071],[.487,.038],.043,ink,.019);
    }else if(index===1){
      // 三束麦分开雕。中间一穗较高，两侧沿麦秆向外倾。
      for(const s of [-1,0,1]){
        const A=s*.391,ca=cos(A),sa=sin(A);
        const pos=(u,h)=>[s*.108+ca*u+sa*h,-.28+ca*h-sa*u];
        bar([0,-.834],pos(0,.768),.036);
        for(const j of [0,1,2])for(const k of [-1,1]){
          const h=j*.235+.037;
          slice([pos(0,h),pos(.163*k,h+.107),pos(.194*k,h+.335),pos(.061*k,h+.264)]);
        }
        slice([pos(0,.612),pos(-.085,.826),pos(0,1.133),pos(.085,.826)]);
      }
      bar([-.19,-.425],[.21,-.395],.069,'#c78256',.019);
    }else if(index===2){
      for(const k of [-1,1]){
        slice([[0,-.273],[.211*k,.232],[.389*k,.432],[.636*k,.45],[.826*k,.276],[.685*k,.018],[.447*k,.133],[.296*k,.009]]);
        slice([[.021*k,-.321],[.426*k,-.374],[.618*k,-.27],[.486*k,-.589],[.216*k,-.547]]);
      }
      slice([[0,-.903],[-.147,-.215],[-.174,.512],[0,.934],[.174,.512],[.147,-.215]]);
      bar([-.352,-.235],[.352,-.235],.081,'#d5ac73',.016);
    }else if(index===3){
      // 梭身围出浅色的梭芯，两头各出一线。
      slice([[-.813,-.458],[-.421,.071],[.259,.509],[.825,.538],[.517,.039],[-.23,-.426]]);
      bar([-.37,-.192],[.413,.306],.114,palettes[3][0],.014);
      bar([-.284,-.15],[.338,.244],.05,ink,.032);
      bar([-.759,-.547],[.137,-.692],.044);bar([.137,-.692],[.705,-.332],.044);
    }else if(index===4){
      const ring=t=>[.192*cos(t),.645+.192*sin(t)];
      for(let n=0;n<12;n++)bar(ring(n*TAU/12),ring((n+1)*TAU/12),.042);
      bar([0,.442],[0,-.797],.089);bar([-.466,.294],[.466,.294],.075);
      for(const k of [-1,1]){
        bar([0,-.805],[.359*k,-.639],.079);bar([.359*k,-.639],[.586*k,-.394],.077);
        slice([[.689*k,-.114],[.312*k,-.443],[.723*k,-.541]]);
      }
    }else{
      slice([[-.664,-.36],[-.42,.058],[-.335,.516],[0,.69],[.335,.516],[.42,.058],[.664,-.36]]);
      bar([-.683,-.405],[.683,-.405],.064);
      disc(m,f,x,y+.029,z-.646*2.45*r,.149*r,.331*r,ink,M.flat,9);
      bar([0,.707],[0,.864],.091);
    }
  }
  // 柱头、拱券和短斜撑采用同一墙面局部坐标，进深朝街道。短梁的侧面比切面暗。
  function timber(m,f,x,y,z,X,Y,Z,width,deep,col=WALNUT,mat=M.plank){
    const h=2.45*(X-x),v=Z-z,l=hypot(h,v)||1,k=width*.5/l;
    const p=(turn,r,u)=>f((u?X:x)+turn*k*v,(u?Y:y)+r*deep,(u?Z:z)-turn*k*h*2.45);
    const a=p(-1,0,0),b=p(1,0,0),c=p(1,0,1),d=p(-1,0,1);
    const e=p(-1,1,0),g=p(1,1,0),i=p(1,1,1),j=p(-1,1,1);
    m.quad(a,b,c,d,col,mat);m.quad(j,i,g,e,col,mat);
    m.quad(d,j,e,a,mix(col,IVORY,.08),mat);m.quad(b,g,i,c,mix(col,DARK,.22),mat);
    m.quad(b,a,e,g,col,mat);m.quad(c,i,j,d,col,mat);
  }
  // 墙面留在立柱后面，窗洞用窄边回折和深色窗台表现厚度，屋顶专用窗的灯在动态层绘出。
  function arch(m,f,x,y,z,r,h,t,depth,c,mat=M.stone,n=10){
    const p=(j,k,b=0)=>f(x+(r+k*t)*cos(PI*j/n),y+b,z+(h+2.44*k*t)*sin(PI*j/n));
    for(let j=0;j<n;j++){
      const color=mix(c,IVORY,random(j,z)*.114);
      m.quad(p(j,0),p(j+1,0),p(j+1,1),p(j,1),color,mat);
      if(depth>.01){
        m.quad(p(j,0),p(j,0,-depth),p(j+1,0,-depth),p(j+1,0),mix(c,DARK,.21),mat);
        m.quad(p(j,1),p(j+1,1),p(j+1,1,-depth),p(j,1,-depth),color,mat);
      }
    }
  }
  function lattice(m,f,x,y,z,r,h,wood,stone,lead,index,inset){
    const low=z-h,mid=z-.244;
    for(const side of [-1,1]){
      const w=x+side*r;
      box(m,f,w-.046,y-.184,low-.051,w+.046,y+.097,z+.105,wood,M.plank);
      for(let j=0;j<3;j++){
        const c=side>0?stone:mix(stone,DARK,.067),b=low+(z-low)*j/3;
        quad(m,f,w,y+.103,b,w+.061*side,y+.103,b+(z-low)/3-.041,c,M.stone);
      }
    }
    box(m,f,x-r-.123,y-.186,low-.194,x+r+.123,y+.213,low+.148,stone,M.plaster);
    box(m,f,x-r,y-.026,mid,x+r,y+.056,mid+.167,wood,M.plank);
    box(m,f,x-.047,y-.025,low,x+.047,y+.063,z+1.013,wood,M.plank);
    if(lead)for(let a=0;a<=5;a++){
      const j=(a/5-.5)*1.8;
      for(const p of [-1,1]){
        const t=j+p*.65,b=j-p*.65;
        const x1=x+r*min(1,max(-1,t)),x2=x+r*min(1,max(-1,b));
        const h1=mid-(mid-low)*max(0,abs(t)-1)/1.3,h2=low+(mid-low)*max(0,abs(b)-1)/1.3;
        m.quad(f(x1-.011,y+.021,h1),f(x2-.011,y+.021,h2),f(x2+.013,y+.021,h2),f(x1+.013,y+.021,h1),DARK,M.metal);
      }
    }
    // 上亮下沿收进木档，外弧肩与灰墙相接。分砌的楔石只占原来一圈拱线的面数。
    const old=m.sway,ash=mix(lime[index],stone,.682),tone=mix(lime[index],stone,.187);
    const at=(j,outside,back)=>{
      const t=j*PI/10,peak=max(0,1-abs(j-5)*.667);
      const width=outside?r+.112+.027*peak:r-.012;
      const height=outside?1.327+.107*peak:1.034;
      const relief=.122+.037*peak+.012*cos(t*6)+.009*sin(t*3);
      return f(x+width*cos(t),back?y-.111:y+relief,z+height*sin(t));
    };
    m.sway=-64;
    for(let j=0;j<10;j++){
      const a=at(j,false,false),b=at(j+1,false,false),A=at(j,true,false),B=at(j+1,true,false);
      const c=mix(ash,tone,.126+.209*random(j,z)+.211*(j===4||j===5));
      m.quad(a,b,B,A,c,M.stone);
      m.quad(a,at(j,false,true),at(j+1,false,true),b,mix(c,DARK,.214),M.stone);
      m.quad(A,B,at(j+1,true,true),at(j,true,true),mix(c,IVORY,.094),M.stone);
    }
    m.sway=old;
    for(const g of [-1,1])tube(m,f,[x,y+.008,z],[x+g*r*.715,y+.008,z+.739],.015,.012,wood,M.plank,4);
    for(let j=0;j<10;j++){
      const a=j*PI/10,b=(j+1)*PI/10;
      m.tri(f(x,y+.013,z),f(x+r*cos(a),y+.013,z+1.068*sin(a)),f(x+r*cos(b),y+.013,z+1.068*sin(b)),mix(stone,'#688674',.29+.44*random(j,x)),M.glass);
      const x0=x+(r+.109)*cos(a),x1=x+(r+.109)*cos(b);
      // 窗拱与墙皮同向，开口外缘只内让薄薄一线。侧面仰头不会看到一块凹陷的窗肩。
      const depth=y+inset,lip=inset>.04?1.287:1.218;
      // 侧窗和后窗上方墙体在 1.205 和 1.215 起砌，最高两块灰皮整片埋在墙中。
      if(lip>1.25&&(j===4||j===5))continue;
      m.quad(f(x0,depth,z+lip*sin(a)),f(x1,depth,z+lip*sin(b)),
        f(x1,depth,z+1.458),f(x0,depth,z+1.458),lime[index],M.plaster);
    }
  }
  // 叶柄在枝干上，中脉向光面隆起，左右叶缘向背光处微卷，梢尖向上。
  // 同一芽眼长出一片常春藤。固定轮廓仍只占四面，近处补卷曲的裂片、叶柄与真实叶脉；
  // 风只吹叶尖。沿人物肩高看窗边时，背面和正面使用同一弧度，不能靠面朝镜头补缝。
  function vineLeaf(m,f,x,y,z,side,size,angle,c,rounded=false,vein=false){
    // 叶柄贴着茎，左右肩沿主脉轻微折起。老叶有两层裂片，嫩梢更窄，
    // 不同着生点向各自一面卷曲，免得同一株叶片总是正面平铺。
    const seed=x*13.721+z*2.157+angle+y*4.467;
    const phase=.5+.5*sin(seed),bend=.157*sin(seed*1.133),twist=.129*sin(seed*1.937);
    const lean=angle+.186*sin(seed*2.004),ca=cos(lean),sa=sin(lean);
    const width=vein?.538+.12*phase:.311+.137*phase;
    const roll=(.271*side+.198*cos(seed*1.543))*width;
    const origin=f(x,y,z),a=f(x+1,y,z),b=f(x,y+1,z);
    const X=[a[0]-origin[0],a[1]-origin[1]],Y=[b[0]-origin[0],b[1]-origin[1]];
    const root=mix(c,'#234b38',.364),tip=mix(c,'#d3df85',.194+.154*phase),hue=vein?11:15;
    const at=(t,w)=>{
      const tilt=.348+.147*ca+.124*phase,k=.213*sin(t*PI*.931)+tilt*t;
      const depth=k-(.054+.022*phase)*w*w+(roll+twist*t)*w;
      const dv=(roll+twist*t-(.108+.044*phase)*w)/width;
      const du=tilt+.623*cos(t*PI*.931)+twist*w-2*bend*t*dv;
      const broad=w*width+bend*t*t,s=side*size*(ca*t-sa*broad),h=sa*t+ca*broad;
      const dx=side*(sa*dv-ca*du),dz=-sa*du-ca*dv;
      const n=norm(X[0]*dx+Y[0],X[1]*dx+Y[1],dz);
      const dye=mix(root,tip,.136+.594*t+.223*(1-abs(w))+.136*w*side);
      return {p:f(x+s,y+size*depth,z+h*size*HZ),n,dye,uv:[w*(vein?.583:.76),t,t*t*(.043+.036*size)]};
    };
    const tri=(a,b,d)=>{
      // f 的正面朝外，夹角、正反两面的 UV 方向一致。
      if(side>0)[b,d]=[d,b];
      m.triN(a.p,b.p,d.p,a.n,b.n,d.n,a.dye,b.dye,d.dye,M.leaf);
      m.crownUV(hue,a.uv,b.uv,d.uv);
    };
    const A=at(0,0),B=at(.312,-1),C=at(.338,1),D=at(1,0);
    const E=at(.732,-.882),F=at(.769,.829);
    if(!rounded){
      tri(A,B,C);tri(B,E,C);tri(C,E,F);tri(E,D,F);return;
    }
    const O=at(.46,0);
    if(vein){
      const K=at(.119,0),L=at(.181,0);
      // 在几近侧视的角度，叶柄窄于一个像素，给它真实的横截面。
      m.stem(A.p,K.p,.0053,.0042,mix(c,WALNUT,.429),M.bark,3);
      m.stem(K.p,L.p,.0042,.0035,mix(c,SAND,.185),M.bark,3);
      for(const s of [-1,1]){
        const a=at(.158,s*.437),b=at(.246+.032*s,s),d=at(.368,s*.618),e=at(.511+.031*s,s*.887),
          h=at(.604,s*.423),i=at(.781,s*.366);
        const half=(x,y,z)=>s>0?tri(x,z,y):tri(x,y,z);
        half(A,a,O);half(a,b,O);half(b,d,O);half(d,e,O);half(e,h,O);half(h,i,O);half(i,D,O);
      }
    }else{
      const L=at(.123,-.647),R=at(.137,.709);
      tri(A,L,O);tri(L,B,O);tri(B,E,O);tri(E,D,O);tri(O,D,F);tri(O,F,C);tri(O,C,R);tri(O,R,A);
    }
  }
  function raceme(m,f,x,y,z,violet,seed,n=6){
    const tone=violet?'#88718b':'#c89070',light=violet?'#dfc5d8':'#ecd8ab';
    const px=t=>x+.032*sin(seed+t*4.417),L=.573+.733*random(seed,x);
    const P=t=>f(px(t),y+.13*t,z-L*t);
    m.tri(P(0),P(1),f(px(.519)+.021,y+.074,z-L*.519),'#797849',M.leaf);
    for(let j=0;j<n;j++){
      const t=(j+.173)/n,a=2.407*j+seed,r=(1-.713*t)*.146;
      const g=frame(f,px(t),y+.121*t,z-L*t,a);
      const h=1.347*r,c=mix(tone,light,.197+.64*random(x,j+seed));
      const p=g(0,0,0),tip=g(.019,.763*r,-1.734*h),left=g(-.611*r,r,-h),right=g(.592*r,r,-.841*h);
      const hood=g(0,1.31*r,-.549*h);
      m.tri(p,left,hood,c,M.leaf);m.tri(hood,right,p,mix(c,IVORY,.27),M.leaf);
      m.tri(left,tip,hood,tone,M.leaf);m.tri(right,hood,tip,c,M.leaf);
    }
  }
  function ivy(m,f,x,y,z,L,seed,wisteria=false){
    const prev=m.sway;m.sway=.00001;
    let ax=x,ay=y,h=z;
    for(let j=0;j<L;j++){
      const r=random(seed,j),t=j/L,a=x+.101*sin(j*.678+seed),v=y+.096+.049*sin(j*.533-seed),b=z-j*.239;
      const tone=mix('#40563e','#9b9e5e',.14+.42*r+.129*(1-t));
      m.quad(f(ax-.013,ay,h),f(ax+.012,ay,h),f(a+.011,v,b),f(a-.009,v,b),'#645737',M.bark);
      if(r>.34||j%2===1){
        const size=(.176+.151*r)*(1-.41*t),d=j%2?1:-1;
        vineLeaf(m,f,a,v,b,d,size,.197+.628*random(j,seed-1),tone);
        if(r>.519)vineLeaf(m,f,a,v,b,-d,size*.871,.361+.731*r,mix(tone,IVORY,.132));
      }
      ax=a;ay=v;h=b;
    }
    if(wisteria){
      raceme(m,f,ax,ay,h,true,seed,9);
      raceme(m,f,ax+.071,ay+.022,h+.521,true,seed+.651,7);
    }
    m.sway=prev;
  }
  function pendant(m,f,x,y,z,q,drop){
    tube(m,f,[x,y,z+drop],[x,y,z],.021,.021,SLATE,M.metal,5);
    spire(m,f,x,y,z-.202,z+.076,.301*q,.066*q,SLATE,M.metal,6);
    spire(m,f,x,y,z-.926,z-.211,.175*q,.238*q,'#f5ca84',M.glow,6);
    spire(m,f,x,y,z-.997,z-.873,.223*q,.222*q,BRASS,M.metal,6);
    for(const d of [-1,1])tube(m,f,[x+.177*d*q,y,z-.92],[x+.224*d*q,y,z-.197],.016,.021,DARK,M.metal,4);
  }
  // 六种门楣的尺寸、悬挂位置和离墙距离各自跟随梁架。字模以字行排在同一份离线图集中。
  const signs=[
    [0,1.096,10.706,.889],[-.256,.569,10.798,.812],[0,.891,10.516,.774],
    [0,.463,10.653,.866],[0,.656,10.617,.824],[0,1.373,12.238,.922]
  ];
  for(const [i,s] of sites.entries()){
    const [x,y,z,q]=signs[i];
    s.sign={x,y:s.d+y,z,q};
  }
  function lettering(m){
    const A=PP.ATELIER;
    if(!A?.has('metroLettering'))return;
    const {v,f}=A.model('metroLettering'),points=[];
    // Blender 里 x 与 z 是实际笔迹，y 是行号。只在静态场景建设时转换一次。
    for(let i=0;i<v.length;i+=6){
      const s=sites[Math.round(v[i+1])],{x,y,z,q}=s.sign;
      points.push(s.pt(x+q*(.401+v[i]*4/HZ),y+.057,z+q*v[i+2]*4));
    }
    const color='#e4cda2';
    for(let j=0;j<f.length;j+=4)m.tri(points[f[j]],points[f[j+2]],points[f[j+1]],color,M.glow);
  }
  function notice(m,s){
    const {pt:g,d,pk,sign:{x,y,z,q}}=s,i=pk-7400,[c,a,dark]=palettes[i];
    const f=(u,v,t)=>g(x+u*q,v,z+(t-11.19)*q);
    for(const t of [-1,1]){
      const u=1.736*t;
      box(m,f,u-.058,d-.067,12.424,u+.058,y+.187,12.711,wood[i],M.plank);
      tube(m,f,[u,y+.028,12.028],[u,y+.028,12.563],.034,.034,FORGE,M.metal,6);
    }
    const board=(v,a,b,ink)=>{
      const path=i===2||i===0?[[-2.027,1.141],[2.027,1.141],[2.36,.373],[2.36,-.373],[2.027,-1.141],
        [-2.027,-1.141],[-2.36,-.373],[-2.36,.373]]:
        [[-2.12,1.087],[2.12,1.087],[2.283,.713],[2.339,0],[2.283,-.716],[2.12,-1.087],
        [-2.12,-1.087],[-2.283,-.716],[-2.339,0],[-2.283,.713]];
      const P=(j,H)=>f(path[j][0]*a,y+H,11.19+path[j][1]*b);
      for(let j=0;j<path.length;j++){
        const k=(j+1)%path.length;
        m.tri(f(0,y+v,11.19),P(j,v),P(k,v),ink,M.plank);
        if(!v){
          m.quad(P(j,0),P(j,-.15),P(k,-.15),P(k,0),ink,M.plank);
          m.tri(f(0,y-.15,11.19),P(k,-.15),P(j,-.15),wood[i],M.plank);
        }
      }
    };
    // 牌匾实际为上漆木板。深切口露出浅底漆，辨认主要靠店徽与字面。
    board(0,1,1,wood[i]);board(.012,.962,.939,mix(a,wood[i],.33));board(.024,.946,.886,mix(c,dark,.51));
    disc(m,f,-1.667,y+.031,11.19,.383,.932,i===4?OXIDE:mix(a,wood[i],.24),M.plank,12);
    disc(m,f,-1.667,y+.042,11.19,.338,.82,dark,M.flat,12);
    insignia(m,f,i,-1.667,y+.058,11.19,.293,IVORY);
  }
  function frame(f,x,y,z=0,yaw=0){
    const a=cos(yaw),b=sin(yaw);
    return (u,v,h=0)=>f(x+a*u-b*v,y+b*u+a*v,z+h);
  }
  function plinth(m,f,w,d,h,c,mat=M.stone){
    // 山坡上护住四角和梁底的石墙。低的一面延伸至当地土层，台面保持平整。
    for(let j=0;j<4;j++){
      const side=j%2?d:w,half=j%2?w:d;
      const g=frame(f,0,0,0,j*PI/2);
      const row=[-side,0,side].map(x=>{const [u,v,z]=g(x,half,0);return floor(u,v)-z;});
      const lo=min(-.68,...row)-.74;
      quad(m,g,-side,half,lo,side,half,h,c,mat);
      if(lo< -2.24)for(let k=0;k<7;k++){
        const x=(k/7-.5)*side*2;
        quad(m,g,x,half+.021,h-.683,x+side*.282,half+.021,h-.072,mix(c,DARK,.13+.23*random(k,j)),mat);
      }
    }
  }
  function jamb(m,f,x,y,h,c,w=.119,o=0){
    // 木柱下榫入础石压边，用肩口遮住端面。避免同一底面既画木纹又画石纹。
    box(m,f,x-w,y-w,o+1.183,x+w,y+w,h-.126,c,M.plank);
    for(const [z,d,b,k] of [[o,1.149,1.123,SLATE],[o+1.142,.189,1.29,SAND],[h-.733,.321,1.232,c],[h-.378,.425,1.55,c]])
      box(m,f,x-w*b,y-w*b,z,x+w*b,y+w*b,z+d,k,k===c?M.plank:M.stone);
  }
  function rail(m,f,x,X,y,z,h,c,n=8){
    box(m,f,x,y-.071,z+h-.112,X,y+.071,z+h+.09,c,M.plank);
    box(m,f,x,y-.041,z+.188,X,y+.041,z+.356,c,M.plank);
    for(let j=0;j<=n;j++){
      const t=x+(X-x)*j/n;
      box(m,f,t-.048,y-.045,z,t+.048,y+.045,z+h,c,M.plank);
      if(j<n)timber(m,f,t,y-.033,z+(j%2?h-.24:.261),t+(X-x)/n,y-.033,z+(j%2?.261:h-.24),.057,.066,c);
    }
  }
  // 图形工作线程负责砌墙、主线程负责夜灯。两边在装载时读取同一张窗洞放样表。
  const frontage=[1.677,1.413,1.562,1.447,1.463,1.808];
  const windowBay=i=>({span:i===5?.686:i===3?1.06:.805,sill:i===5?6.157:4.391,threshold:i===5?3.56:3.47});
  const upperHall=s=>frame(s.pt,1.412,-.141,12.162);
  const upperWidth=2.737,upperDepth=4.228;
  // 后墙的窗按掌柜头顶、案高和梁底放样，内外只用一张尺寸表。x、窗底、半宽、直段高度。
  const rearBays=[[],[[0,9.734,1.014,.648]],[],[[-1.937,4.249,.877,4.676]],[[-.973,6.134,.548,2.456]],
    [[-2.114,8.867,.876,3.46],[2.114,8.867,.876,3.46]]];
  function panePlan({w,d,pt:f,pk}){
    const i=pk-7400,open=frontage[i],plan=[],add=(g,x,y,z,w,h,lead=false)=>plan.push({f:g,x,y,z,w,h,i,lead});
    if(i===0||i===2||i===4)return plan;
    const {span,sill,threshold}=windowBay(i);
    for(const k of [-1,1]){
      const side=frame(f,k*w,0,0,-k*PI/2);
      for(const x of [-d/2,d/2])add(side,x,0,threshold,span,sill,i!==3);
      if(i===1||i===5){
        const half=(w-.24-open)*.5;
        add(f,k*(open+half),d+.061,2.613,half-.097,4.771,i===5);
      }
      if(i===3){
        const upstairs=frame(upperHall(sites[3]),0,0,0,k>0?0:PI);
        for(const x of [-1.308,1.308])add(upstairs,x,upperDepth+.044,1.501,.612,3.41,true);
      }
    }
    for(const [x,z,r,h] of rearBays[i])add(frame(f,x,-d,0,PI),0,-.084,z,r,h,i===5);
    return plan;
  }
  const litPanes=sites.flatMap(panePlan);
  function casement(m,{f,x,y,z,w,h,i,lead}){
    const wood0=wood[i],stone=mix(lime[i],WALNUT,.49);
    quad(m,f,x-w,y,z,x+w,y,z+h,mix('#59696a','#8c9986',random(i,x)*.589),M.glass);
    lattice(m,f,x,y+.029,z+h,w,h,wood0,stone,lead,i,y===0?.063:y<0?.049:.023);
  }
  function windows(m,hour,dusk){
    // 非营业时仍能在柜前留下货款。窗边留低灯，深夜不把整张玻璃涂成一片橙黄。
    for(const s of sites){
      const kept=PP.METRO?.staffed?.(s.id,ir(hour))??(hour>=6&&hour<19);
      s.room.light[1]=s.oil*(1-(kept?0:dusk*s.banked));
    }
    if(dusk<=.016)return;
    const late=hour>12?smooth((hour-20.161)/3.217):1-smooth((hour-4.702)/2.133);
    for(const [j,{f,x,y,z,w,h,i}] of litPanes.entries()){
      const n=random(i+1,j+9),night=i===1&&hour<7&&hour>=5?.83:1-.713*late;
      const k=smooth((.894*night-n)*4.37)*smooth((dusk-.21*n)/.69);
      if(k<.015)continue;
      for(const side of [-1,1]){
        const c=mix('#443c37',i===1?'#dfa562':'#d7b683',k*(.775+.087*side));
        const a=x+side*.05,b=x+side*(w-.057),l=z+.151;
        const r=max(.043,h-.462),p=(u,t)=>f(a+(b-a)*u,y+.038,l+t*r);
        m.quad(p(0,0),p(1,0),p(1,.037+.084*k),p(0,.069+.107*k),c,M.glow);
        m.quad(p(.959,.037+.084*k),p(1,.037+.084*k),p(1,1),p(.959,.673),mix(c,SLATE,.194),M.glow);
      }
    }
    const lamp=mix('#875c43','#f5c877',dusk);
    spire(m,sites[4].pt,-2.61,-1.138,30.37,33.67,.971,.964,lamp,M.glow,10);
    for(let j=0;j<3;j++)for(const x of [39.86,42.44]){
      const y=28.87-j*1.163;
      patch(m,world,x-.048,y-.047,x+.048,y+.047,datum+.013,mix('#8b7c64',j<2?'#fcdd96':'#c5c9a0',dusk),M.glow);
    }
  }
  function crowning(m,f,x,y,z,r,h,tone,snow,n=12,roll=.08){
    // 陡锥下部翘起，环形片瓦叠压前一圈；脊上铺铅条，下口可见木椽。
    const P=(t,j,dz=0,k=1)=>{
      const a=TAU*(j+.5)/n,b=r*k*(.039+.961*(1-t)**1.29);
      return f(x+cos(a)*b,y+sin(a)*b,z+h*(t-roll*sin(t*PI*1.4)*(.83-t))+dz);
    };
    const rows=max(5,ir(h*.828));
    for(let j=0;j<n;j++){
      const base=mix(tone,PEARL,.055*random(x,j));
      for(let k=0;k<rows;k++){
        const d=k/rows,e=(k+1)/rows,col=snow?mix('#e6e5da','#a2b4b2',.111*random(k,j)):mix(base,'#b5b4a1',.14*random(k,j));
        m.quad(P(d,j,.052,1.038),P(d,j+1,.052,1.038),P(e,j+1),P(e,j),col,snow?M.snow:M.plaster);
        m.quad(P(d,j,.052,1.038),P(d,j+1,.052,1.038),P(d,j+1,-.048),P(d,j,-.048),mix(col,DARK,.43),M.flat);
      }
      const end=P(0,j,-.31,1.015);
      m.quad(end,P(0,j+1,-.31,1.015),P(0,j+1),P(0,j),WALNUT,M.plank);
      m.tri(end,P(0,j+1,-.31,1.015),f(x,y,z+.24),DARK,M.plank);
      if(j%2===0)for(let k=0;k<5;k++){
        const a=k/5,b=(k+1)/5;
        m.quad(P(a,j-.036,.108,1.037),P(a,j+.036,.108,1.037),P(b,j+.036,.108,1.037),P(b,j-.036,.108,1.037),mix(tone,OXIDE,.64-.174*a),M.metal);
      }
    }
    spire(m,f,x,y,z+h-.186,z+h+.886,r*.079,.039,OXIDE,M.metal,7);
    turn(m,f,x,y,z+h+.726,[[0,.067],[.286,.126],[.68,.039],[1.276,.009]],OLD_TIN,M.metal,7);
  }
  function balcony(m,f,x,y,z,r,i,n=12){
    const p=(j,w,h)=>f(x+w*cos(j*TAU/n),y+w*sin(j*TAU/n),z+h);
    for(let k=0;k<n;k++){
      m.quad(p(k,r,-.44),p(k+1,r,-.44),p(k+1,r,0),p(k,r,0),wood[i],M.plank);
      m.quad(p(k,r,-.44),p(k+1,r,-.44),p(k+1,r*.728,-.58),p(k,r*.728,-.58),DARK,M.plank);
      m.quad(p(k,r,0),p(k+1,r,0),p(k+1,r*.728,0),p(k,r*.728,0),WALNUT,M.plank);
      m.stem(p(k,r,-.502),p(k,r*.677,-2.826),.092,.136,wood[i],M.plank,5);
      for(const h of [.368,2.224])m.stem(p(k,r-.04,h),p(k+1,r-.04,h),.04,.04,wood[i],M.plank,4);
      m.stem(p(k,r-.04,0),p(k,r-.04,2.423),.046,.042,wood[i],M.plank,4);
      m.quad(p(k,r-.062,.378),p(k+.03,r-.062,.378),p(k+1,r-.062,2.281),p(k+.97,r-.062,2.281),SAND,M.plank);
    }
  }
  function shopFloor(m,s,deck){
    const {pt:f,pk,w,d}=s,i=pk-7400,oak=wood[i],[cloth,,shade,trim]=palettes[i];
    const tile=i===1?'#c5a387':i===2?'#abb1a1':'#ccc2ae';
    const board=i===0?'#ad8f61':i===3?'#b29476':'#9d8059';
    patch(m,f,-w-.12,-d-.068,w+.12,d+.167,.034,deck?board:mix(tile,oak,.358),deck?M.plaster:M.stone);
    if(deck){
      const n=i===4?15:17;
      for(let j=0;j<n;j++){
        const x=(j/n-.5)*w*2,u=x+2*w/n,join=(random(j,i+701)-.5)*d*1.175;
        for(const side of [-1,1]){
          const a=side<0?-d:join+.009,b=side<0?join:d+.131;
          const hue=mix(board,oak,.208*random(j+i,side));
          if(i===0||i===4){
            // 脚步从屋外中间绕向柜子右端。柜脚、湿篮底较深，踏面边缘先退漆。
            const tint=(v,y)=>{
              const lane=max(0,min(1,(d-.373-y)/d)),r=abs(v-.7*lane*lane);
              const stain=max(0,1-(v+w)*.389)*(.63+sin(y*1.465+j*.633)*.31);
              return mix(mix(hue,'#596150',.452*stain),i===0?'#e6cd9a':'#ccbc94',.312*max(0,1-r*.55));
            };
            const L=x+.009,R=u-.008,A=f(L,a,.042),B=f(R,a,.042),C=f(R,b,.042),D=f(L,b,.042);
            const n=[0,0,1],shade=tint(L,a),end=tint(R,b);
            m.triN(A,B,C,n,n,n,shade,tint(R,a),end,M.plaster);
            m.triN(A,C,D,n,n,n,shade,end,tint(L,b),M.plaster);
          }else patch(m,f,x+.009,a,u-.008,b,.042,hue,M.plaster);
          const y=side<0?join-.237:join+.243;
          const p=x+.044+(u-x)*.223*random(side,j+1.2),length=.334+random(i,j*side)*.763;
          patch(m,f,p,y,p+.008,y+length*side,.048,mix(hue,oak,.163));
        }
        patch(m,f,x,-d,x+.014,d+.131,.043,mix(oak,board,.527));
        patch(m,f,x,join,u,join+.014,.043,mix(oak,board,.451));
      }
    }else{
      // 一行半砖错缝。窑边留耐火砖，浇花的石地靠窗稍冷。
      for(let j=0;j<9;j++)for(let a=0;a<6+(j%2);a++){
        const x=max(-w,w*((a-(j%2)*.5)/3-1)),u=min(w,w*((a+1-(j%2)*.5)/3-1));
        const y=(j/9-.5)*d*2,c=i===1&&j<2?'#9d7a62':tile;
        patch(m,f,x+.007,y+.014,u-.007,y+2*d/9-.012,.042,mix(c,oak,random(j+pk,a)*.104),M.plaster);
      }
    }
    if(i===0||i===2||i===4)return;
    const x=i===5?1.25:.972,y=i===5?.293:i===3?1.214:d-1.358;
    const edge=i===1?mix(oak,SAND,.614):mix(cloth,shade,.47);
    patch(m,f,-x,y,x,d-.123,.063,edge,M.cloth);
    for(const side of [-1,1]){
      for(const v of [.068,.125])patch(m,f,side*(x-v),y+.038,side*(x-v-.023),d-.168,.073,mix(trim,edge,v+.194));
      const a=side>0?d-.254:y+.107;
      patch(m,f,-x+.143,a,x-.143,a+.037,.074,mix(trim,edge,.218));
    }
    if(i===5||i===3)for(let j=0;j<5;j++){
      const u=(j-2)*.293,v=y+.316;
      m.quad(f(u-.087,v,.078),f(u,v+.103,.078),f(u+.087,v,.078),f(u,v-.103,.078),j%2?trim:mix(cloth,IVORY,.473),M.cloth);
    }
  }
  // 功能建筑的基墙更厚。只给有灰泥的迎风墙开口，后窗、花房落地玻璃、半敞木棚各留原构造。
  // f 的外向是正 y，背墙整块用原构件的相反方向放样。内表面与侧边不动。
  function flakedBay(m,s,i,f,u,v,w,d,z,h,color){
    const {flake,aspect}=PP.QUARTER.kit;
    const a=f(u,v,z),b=f(w,v,z),c=f(w,d,z),e=f(u,d,z);
    const A=f(u,v,h),B=f(w,v,h),C=f(w,d,h),E=f(u,d,h);
    m.quad(A,B,C,E,color,M.plaster);m.quad(e,c,b,a,color,M.plaster);
    m.quad(a,b,B,A,color,M.plaster);m.quad(b,c,C,B,color,M.plaster);m.quad(e,a,A,E,color,M.plaster);
    flake(m,f,u,w,d,z,h,color,aspect(s,i));
  }
  function rearWall(m,s,eaves,open,rear){
    const {pt:f,w,d}=s,i=s.pk-7400,oak=wood[i],y=-d+.214;
    const wall=(l,r,b,t,c=rear,mat=M.plaster)=>{
      if(!open&&PP.QUARTER&&mat===M.plaster&&t-b>4.1&&r-l>1.439&&b<3.2&&(i!==5||l<-.8&&l> -w+.01))
        flakedBay(m,s,2,frame(f,0,0,0,PI),-r,-y,-l,d,b,t,c);
      else box(m,f,l,-d,b,r,y,t,c,mat);
    };
    if(i===2){
      // 迎风面下砌石挡水，窗上引入天光。中央砌体接住拱肋，也给剪花的人留一块清静的底色。
      wall(-w,w,.017,2.662,mix(rear,SLATE,.42),M.stone);
      wall(-1.281,1.281,2.657,8.737,mix(rear,'#8ca188',.311));
      quad(m,f,-1.288,-d+.099,8.693,1.288,-d+.099,eaves,'#8ca8a0',M.glass);
      for(const k of [-1,1]){
        quad(m,f,1.279*k,-d+.102,2.58,w*k,-d+.102,eaves,'#8ca8a0',M.glass);
        for(const u of [1.283,2.449,3.561])box(m,f,k*u-.046,-d-.014,2.537,k*u+.046,y+.036,eaves,oak,M.plank);
        for(const h of [4.297,7.721])box(m,f,1.278*k,-d+.046,h,w*k,y+.031,h+.147,mix(oak,TEAL,.51),M.metal);
      }
      box(m,f,-1.311,-d+.042,8.621,1.31,y+.053,8.868,oak,M.plank);
    }else{
      // 半敞的遮风板上留长气口，另几间用上亮或靠窗的作业台换气。
      const high=open?10.418:eaves;
      let edge=-w;
      for(const [x,z,r,h] of rearBays[i]){
        wall(edge,x-r,.017,high);
        wall(x-r,x+r,.017,z);
        wall(x-r,x+r,z+h+1.215,high);
        edge=x+r;
      }
      wall(edge,w,.017,high);
      if(open){
        box(m,f,-w,-d-.047,10.292,w,y+.054,10.629,oak,M.plank);
        // 挡风板上是失色的灰漆。横板细缝有深浅，只在近处看见，没有整面墙竖向的木纹条带。
        const n=i===0?7:9;
        for(let j=1;j<n;j++){
          const z=2.569+(10.31-2.569)*j/n;
          const l=-w+.142,r=w-.147,d=j%2?w*.338:-w*.413;
          const shade=mix(rear,oak,i===0?.255:.434);
          const [u,b,R]=rearBays[i][0]||[];
          for(const [a,e] of z>b?[[l,u-R],[u+R,r]]:[[l,r]]){
            quad(m,f,a,y+.009,z,e,y+.009,z+.016,shade);
            quad(m,f,a+.04,y+.009,z+.017,e-.093,y+.009,z+.028,mix(rear,PEARL,.248));
          }
          if(!(z>b&&abs(u-d)<=R))quad(m,f,d,y+.009,z-(7.72/n)+.031,d+.006,y+.009,z,shade);
        }
      }
    }
    if(i===2)return;
    const h=i===1?3.218:i===5?4.623:2.57;
    box(m,f,-w+.107,y-.017,.028,w-.107,y+.039,h,mix(oak,SLATE,.297),M.plank);
    box(m,f,-w+.118,y-.011,h-.205,w-.118,y+.114,h+.095,mix(oak,WALNUT,.457),M.plank);
  }
  function shopLamp(m,s,eaves){
    const i=s.pk-7400,[x,y,z]=s.lantern,f=s.pt;
    const q=i===2?.812:i===5?1.38:1.034,base=i===5?.451:.314;
    const bronze=i===4||i===0?OXIDE:'#705f52';
    // 吊钩咬进横梁。乳白灯腹与屋内光源同心，抬头能看见托底和折边。
    tube(m,f,[x,y,eaves-.384],[x,y,z+.483*q],.026,.026,SLATE,M.metal,5);
    spire(m,f,x,y,eaves-.709,eaves-.534,.099,.126,bronze,M.metal,6);
    if(i===0||i===3||i===4){
      pendant(m,f,x,y,z+.561,q,.166);
      return;
    }
    spire(m,f,x,y,z-.322*q,z+.328*q,.174*q,.211*q,'#f4cb8a',M.glow,8);
    turn(m,f,x,y,z,[[.281*q,base],[.387*q,base+.017],[.594*q,.169*q],[.736*q,.078*q]],j=>j===1?OLD_TIN:bronze,M.metal,8);
    spire(m,f,x,y,z-.475*q,z-.314*q,.164*q,.238*q,bronze,M.metal,8);
    if(i!==5)return;
    // 六瓣铁托共同拢住灯，不在厅心横着挂两道发光环。
    for(let j=0;j<6;j++){
      const a=TAU*j/6,c=cos(a),v=sin(a);
      strip(m,f,[[x,y,z-.617],[x+.416*c,y+.416*v,z-.494],[x+.512*c,y+.512*v,z+.319],[x,y,z+1.208]],.029,bronze,M.metal,4);
      spire(m,f,x+.512*c,y+.512*v,z+.231,z+.438,.064,.092,OXIDE,M.metal,5);
    }
    spire(m,f,x,y,z-.924,z-.584,.018,.117,BRASS,M.metal,6);
  }
  // 议事厅由卸下来的肋木撑起船底形拱顶。两端立在侧墙木梁上，
  // 后两跨包住钟楼底部，前跨正中的短吊梁咬住原来的灯钩。
  function vault(m,s,eaves){
    const {pt:f,d,w,lantern}=s,oak=wood[5],n=12;
    const width=w-.079;
    const point=(j,y,off=0)=>{
      const t=j*2/n-1,z=eaves+.792-3.163*t*t-.186*t*t*t*t;
      return f(width*t,y,z+off);
    };
    for(let j=0;j<n;j++){
      const c=mix('#b68a61','#74574b',.417+.261*random(j,15));
      m.quad(point(j,-d),point(j,d),point(j+1,d),point(j+1,-d),c,M.plank);
      for(const k of [-1,1]){
        const y=k*(d-.122);
        const x=(j*2/n-1)*width,X=((j+1)*2/n-1)*width;
        m.quad(point(j,y),point(j+1,y),f(X,y,12.192),f(x,y,12.192),mix(lime[5],oak,.17),M.plaster);
      }
    }
    for(let band=-2;band<=2;band++){
      const a=abs(band)===2?d-.207:d*.5,y=abs(band)===2?Math.sign(band)*a:band*a;
      const spread=band?.108:.154,trim=band?oak:WALNUT;
      for(let j=0;j<n;j++){
        const rib=(k,v,h=0)=>point(k,y+v*spread,h);
        for(const v of [-1,1]){
          m.quad(rib(j,v,.03),rib(j+1,v,.03),rib(j+1,v,-.393),rib(j,v,-.393),trim,M.plank);
        }
        m.quad(rib(j,-1,-.393),rib(j+1,-1,-.393),rib(j+1,1,-.393),rib(j,1,-.393),DARK,M.plank);
      }
      for(const k of [-1,1]){
        const x=width*k;
        // 内部拱脚与末道墙面原来只差 .002 格，巷外能看到一整枚实心三角。
        // 外侧退到墙体内保持榫接，朝厅心的一侧保留完整托臂。
        const shoe=(v,t,h)=>f(x-k*v,y+t*(abs(band)===2&&t*band>0?.129:.209),h);
        for(const t of [-1,1]){
          m.tri(shoe(0,t,10.993),shoe(.653,t,13.259),shoe(0,t,12.681),trim,M.plank);
        }
        m.quad(shoe(0,-1,10.993),shoe(0,1,10.993),shoe(.653,1,13.259),shoe(.653,-1,13.259),trim,M.plank);
      }
    }
    // 纵檩把受力传到高侧窗外的墙柱。灯绳底端仍按同一盏灯的悬挂点量。
    const [x,y]=lantern;
    box(m,f,x-.133,y-.137,eaves-.411,x+.131,y+.143,eaves+.714,oak,M.plank);
    box(m,f,-.171,-d+.142,eaves+.221,.172,d-.139,eaves+.544,oak,M.plank);
    for(const k of [-1,1]){
      const a=k*width*.6667;
      box(m,f,a-.083,-d+.213,eaves-1.281,a+.083,d-.223,eaves-1.033,oak,M.plank);
    }
  }
  // 磨塔与双炉之间保留厚实楼板。面客的一侧用束砖券兜住暖色灰面，
  // 两道券脚都落在横枋上。拱顶绕过磨塔锥座与窑背的两支烟囱。
  function bakeVault(m,s,near){
    const {pt:f,w,d}=s,L=-.134,R=3.332,Y=-d+1.147,D=d-.631,z=11.883,n=12;
    const edge=wood[1],clay='#9c6350',plaster=mix(lime[1],edge,.149);
    const arch=(u,v,h=0)=>f(L+(R-L)*u,v,z+2.119*sin(u*PI)**.927+h);
    const sill=(u,v)=>f(L+(R-L)*u,v,z);
    if(!near){
      for(const [x,y,a,b] of [[-w,-d,L,d],[R,-d,w,d],[L,-d,R,Y],[L,D,R,d]])
        box(m,f,x,y,z,a,b,z+.391,plaster,M.plaster);
      for(let j=0;j<n;j++){
        const u=j/n,t=(j+1)/n;
        m.quad(arch(u,Y),arch(u,D),arch(t,D),arch(t,Y),mix(plaster,clay,.077+.041*cos(j*1.412)),M.plaster);
        for(const y of [Y,D]){
          if(!j)m.tri(sill(u,y),arch(t,y),sill(t,y),plaster,M.plaster);
          else if(j===n-1)m.tri(sill(u,y),arch(u,y),sill(t,y),plaster,M.plaster);
          else m.quad(sill(u,y),arch(u,y),arch(t,y),sill(t,y),plaster,M.plaster);
        }
      }
      for(const x of [L,R])box(m,f,x-.093,Y-.1,z-.322,x+.103,D+.086,z+.102,edge,M.plank);
      for(const y of [-d/3,d/3]){
        // 券石径向错开，下面一圈深色为灰缝。
        for(let j=0;j<n;j++){
          const a=j/n,b=(j+1)/n,c=mix(clay,'#d6ab86',.224+.476*random(j,y));
          for(const v of [y-.128,y+.128])
            m.quad(arch(a,v,-.181),arch(b,v,-.181),arch(b,v,.012),arch(a,v,.012),c,M.stone);
          m.quad(arch(a,y-.128,-.183),arch(a,y+.128,-.183),arch(b,y+.128,-.183),arch(b,y-.128,-.183),c,M.stone);
        }
      }
      // 磨机的荷载有专门的枋，不靠吊灯和薄薄一层灰泥承重。
      for(const x of [-3.331,-1.803]){
        box(m,f,x-.122,-d+.032,z-.547,x+.126,-d/3+.11,z+.038,edge,M.plank);
        timber(m,f,x-.051,-d+.086,z-1.606,x-.051,-d+.936,z-.361,.137,.165,edge);
      }
      return;
    }
    for(const y of [-d/3,d/3]){
      for(let j=1;j<n;j++){
        const u=j/n;
        m.quad(arch(u-.002,y-.13,-.193),arch(u-.002,y+.13,-.193),arch(u+.002,y+.13,-.193),arch(u+.002,y-.13,-.193),edge,M.stone);
      }
      // 两个承枋的接头用铁带束紧，避免横梁显得悬在拱下。
      for(const x of [L,R]){
        box(m,f,x-.096,y-.148,z-.397,x+.109,y+.151,z-.308,STEEL,M.metal);
        for(const k of [-1,1])quad(m,f,x-.048,y+.155*k,z-.37,x+.05,y+.155*k,z-.084,STEEL,M.metal);
      }
    }
  }
  // 水车边的织间借用了两道屋脊。左边挑高给机架，右边铺楼板托住晾晒间。
  function weavingLoft(m,s,near){
    const {pt:f,w,d}=s,L=-w+.221,R=-1.446,B=-d+.943,F=d-1.421,ridge=-.291;
    const z=11.878,c=wood[3],plank='#97745b',seal='#4a4542',roof='#70543d';
    const at=(x,y,h=0)=>f(x,y,z+h+2.654*(y<ridge?(y-B)/(ridge-B):(F-y)/(F-ridge)));
    if(!near){
      for(const [x,y,a,b] of [[-w,-d,L,d],[R,-d,w,d],[L,-d,R,B],[L,F,R,d]])
        box(m,f,x,y,z,a,b,z+.399,plank,M.plank);
      for(const x of [L,R])m.tri(at(x,B),at(x,F),at(x,ridge),c,M.plank);
      for(const y of [B,F]){
        for(let j=0;j<6;j++){
          const a=y+(ridge-y)*j/6,b=y+(ridge-y)*(j+1)/6;
          m.quad(at(L,a),at(L,b),at(R,b),at(R,a),mix(roof,plank,.173+.38*random(j,y)),M.plank);
        }
        for(const x of [L+.073,-2.754,R-.101]){
          const p=(v,u,h)=>at(x+u,v,h);
          for(const t of [-.056,.056])
            m.quad(p(y,t,-.276),p(ridge,t,-.276),p(ridge,t,0),p(y,t,0),c,M.plank);
          m.quad(p(y,-.056,-.276),p(ridge,-.056,-.276),p(ridge,.056,-.276),p(y,.056,-.276),c,M.plank);
        }
      }
      box(m,f,L-.091,ridge-.079,z+2.295,R+.098,ridge+.082,z+2.68,c,M.plank);
      for(const x of [L,R])box(m,f,x-.074,B-.064,z-.164,x+.076,F+.066,z+.046,c,M.plank);
      for(const x of [-.935,.223,1.566,2.781,3.956])
        box(m,f,x-.067,-d+.041,z-.159,x+.075,d-.042,z+.026,c,M.plank);
      return;
    }
    // 透过梁间暗缝能看到楼板补过两次。靠织机的旧辅绳和三条色样围着晾布木杆。
    for(let j=0;j<23;j++){
      const x=R+.164+j*.243;
      patch(m,f,x,-d+.027,x+.009,d-.028,z-.004,seal,M.plank);
    }
    for(const y of [-d/3,d/3]){
      for(const x of [-1.891,1.891]){
        box(m,f,x-.113,y-.051,z-.451,x+.115,y+.052,z-.337,seal,M.metal);
        for(const k of [-.114,.116])quad(m,f,x+k-.019,y+.058,z-.431,x+k+.018,y+.058,z-.121,BRASS,M.metal);
      }
    }
    const u=-2.801;
    for(const y of [-1.377,1.373])
      tube(m,f,[u,y,11.768],[u,y,10.74],.026,.028,SAND,M.bark,5);
    tube(m,f,[u,-1.481,10.741],[u,1.477,10.741],.054,.054,plank,M.plank,6);
    for(let j=0;j<3;j++){
      const y=-1.039+j*.396,g=frame(f,u,y,10.741,-PI/2);
      const ink=['#506876','#9a5e4a','#bc9764'][j];
      for(let k=0;k<4;k++){
        const a=(k*.25-.5)*.302,b=a+.0755,h=-.767-j*.219;
        const p=(x,t,d=0)=>g(x,.054+.024*cos(x*32)+.024*t+d,t);
        m.quad(p(a,h),p(b,h),p(b,.059),p(a,.059),mix(ink,PEARL,k%2?.026:.126),M.cloth);
        m.quad(p(a,h+.119,.003),p(b,h+.119,.003),p(b,h+.159,.003),p(a,h+.159,.003),SAND,M.cloth);
      }
    }
  }
  function hall(m,s,eaves,options={}){
    const {pt:f,w,d,pk}=s,i=pk-7400,oak=wood[i],stone=lime[i],base=mix(stone,DARK,.53);
    const B=(...t)=>box(m,f,...t),{open=false,rear=stone,glass=false,deck=false}=options;
    plinth(m,f,w+.123,d+.158,.018,base);
    paint(m,()=>shopFloor(m,s,deck));
    rearWall(m,s,eaves,open,rear);
    for(const side of [-1,1]){
      const g=frame(f,side*w,0,0,-side*PI/2),h=glass?10.65:eaves;
      const half=d/2;
      // 市集柱帽顶入边梁，避开湿帆下垂的低谷。
      for(const y of [-d,0,d])jamb(m,f,side*w,y,i===0?h-.109:h,oak,i===0?.126:.169);
      box(m,g,-d-.137,-.145,h-.488,d+.127,.145,h,oak,M.plank);
      if(open)continue;
      box(m,g,-d,-.134,0,d,.096,2.334,base,M.stone);
      box(m,g,-d,-.111,2.336,d,.159,2.612,stone,M.plaster);
      for(const j of [-1,1]){
        const x=half*j;
        if(glass){
          quad(m,g,x-half,0,2.513,x+half,0,h,options.glass,M.glass);
          for(const k of [-1,0,1])box(m,g,x+.794*k-.037,-.027,2.412,x+.794*k+.037,.027,h,oak,M.plank);
          for(const z of [5.929,8.768])box(m,g,x-half,-.044,z,x+half,.053,z+.164,oak,M.plank);
        }else{
          const {span,threshold,sill}=windowBay(i);
          for(const c of [-1,1]){
            const lo=min(x+c*half,x+c*span),hi=max(x+c*half,x+c*span);
            if(j===c&&hi-lo>.562&&PP.QUARTER)
              flakedBay(m,s,side<0?1:3,g,lo,-.094,hi,.098,2.421,h,stone);
            else box(m,g,lo,-.094,2.421,hi,.098,h,mix(stone,SAND,.115));
            timber(m,g,x+c*(half-.16),.096,3.278,x+c*(span+.042),.099,7.093,.143,.067,oak);
          }
          box(m,g,x-span,-.094,2.449,x+span,.098,threshold,stone);
          box(m,g,x-span,-.094,threshold+sill+1.205,x+span,.098,h,stone);
          rainmarks(m,g,x,.123,threshold-.217,span,.942,stone,i+j);
          if(i!==5||j<0)for(const k of [-1,1]){
            const tint=i===1?'#9c6649':i===3?'#667369':'#765846';
            shutter(m,g,x+(span+.064)*k,.184,threshold+.238,min(.562,half-span-.371),sill-.573,tint,k,i+side+j,.093);
          }
          box(m,g,x-half,-.117,h-1.74,x+half,.148,h-1.452,oak,M.plank);
        }
      }
    }
    const Bn=3;
    if(i===5)vault(m,s,eaves);
    else for(let j=0;j<=Bn;j++){
      const y=(j/Bn-.5)*2*d;
      B(-w-.076,y-.136,eaves-.59,w+.073,y+.132,eaves-.158,oak,M.plank);
      if(i===2||i===0)continue;
      for(const k of [-1,1])timber(m,f,k*(w-.159),y-.093,eaves-3.53,k*(w-1.461),y-.093,eaves-.46,.189,.198,oak);
    }
    B(-w-.123,d-.112,eaves-.886,w+.123,d+.164,eaves-.041,oak,M.plank);
    if(i===4)pilotCeiling(m,s);
    if(i===1)bakeVault(m,s,false);
    if(i===3){
      weavingLoft(m,s,false);
      for(const k of [-1,1]){
        const x=k*1.891;
        B(x-.105,-d+.147,eaves-.762,x+.105,d-.096,eaves-.519,oak,M.plank);
      }
    }
    shopLamp(m,s,eaves);
    notice(m,s);
  }
  // 明面切角，内侧留出给掌柜伸手递货的直边。收角处仍以台板本身做碰撞。
  function deskSlab(m,f,l,r,b,a,z,h,cut,c,top,mat){
    const [cl,cr]=Array.isArray(cut)?cut:[cut,cut];
    const rim=[[l,b],[r,b],[r,a-cr],[r-cr,a],[l+cl,a],[l,a-cl]];
    const up=rim.map(([x,y])=>f(x,y,z+h)),down=rim.map(([x,y])=>f(x,y,z));
    for(let j=0;j<rim.length;j++){
      const k=(j+1)%rim.length;
      m.quad(down[j],down[k],up[k],up[j],j===2||j===4?mix(c,IVORY,.15):c,mat);
      if(j>0&&j<rim.length-1){
        m.tri(down[0],down[k],down[j],c,mat);
        m.tri(up[0],up[j],up[k],top,mat);
      }
    }
  }
  // 跨页向书脊收拢，墨迹随纸面走。窄台的墨盂移到上方，厨房用防水蜡布包封皮。
  function daybook(m,f,i){
    const [color,,shade]=palettes[i],x=i===4?1.158:i===5?1.531:i===3?1.191:1.242;
    const z=4.302,y=i===5?-.732:-.624,r=i===4?.404:i===5?.567:.471,d=i===5?.427:.322;
    const c=i===1?'#89583f':i===3?'#565e73':shade;
    const g=frame(f,x,y,z,[.052,-.108,.027,-.031,.103,-.156][i]);
    const paper=i===1?'#ebcda5':i===5?'#ece0bd':'#e4d6b6';
    const ink=i===3?'#54485c':i===0||i===5?'#445756':'#654e3b';
    box(m,g,-r-.024,-d-.023,0,r+.024,d+.023,.067,c,M.plank);
    for(const side of [-1,1]){
      // 两页绕脱胶的书脊略弯。细线沿真实纸面分段，靠书口留出收支小栏。
      const page=(u,v,h=0)=>g(side*(.012+(r-.021)*u),v*d,.141+(u<=.26?.066*u/.26:.066-.125*(u-.26))+h);
      for(const [l,b] of [[0,.26],[.26,1]]){
        m.quad(page(l,-1),page(b,-1),page(b,1),page(l,1),paper,M.flat);
        for(const k of [-1,1])m.quad(page(l,k),page(b,k),g(side*(.012+(r-.021)*b),k*d,.059),g(side*(.012+(r-.021)*l),k*d,.059),SAND,M.flat);
      }
      quad(m,g,side*(r-.009),-d,.061,side*(r-.009),d,.1145,'#baa17e',M.flat);
      const n=i===5?8:i===2?4:i===4&&side<0?3:i%3+4;
      for(let j=0;j<n;j++){
        const q=random(i*9+j,side),v=.714-j*(i===5?.199:i===2?.34:.254)+.022*q;
        const color=j===0?'#984d3b':mix(ink,paper,.163*q);
        const stroke=(a,b,t=.027)=>m.quad(page(a,v,.006),page(b,v+.018*q,.006),page(b,v+.018*q-t,.006),page(a,v-t,.006),color,M.flat);
        if(j||i!==5)stroke(.103,.239,j?.023:.041);
        stroke(.265,.488+.127*q,j?.028:.042);
        if(q>.38)stroke(.624,.693+.067*q);
        if(j>0&&(i!==2||j<3))stroke(.811,.861+.084*q,.033);
      }
    }
    if(i===5||i===1){
      const band=i===5?'#89443c':'#637854';
      patch(m,g,-.019,-d+.011,.019,d,.153,band,M.cloth);
      m.quad(g(-.019,d,.153),g(.019,d,.153),g(.053,d+.107,.012),g(.015,d+.107,.012),band,M.cloth);
    }
    const u=i===4?1.088:x+r+.149,v=i===4?-1.105:-.952;
    turn(m,f,u,v,z,[[0,.103],[.168,.116],[.248,.064],[.293,.077],[.324,.054],[.227,.042]],k=>k>2?BRASS:'#3b4546',M.metal,7);
    PP.QUARTER.kit.quill(m,f,u,v,z+.263,-.272,.186,1.172,7400+i,i===4?'#c0cfcb':'#e1c399');
  }
  // 冷柜与果筐同列，面粉、陶土只在一边。其余窗下空出来供人走动或坐下工作。
  function wallStand(m,s,side){
    const {pt:f,w,d}=s,i=s.pk-7400,x=side*(w-.706),last=rackEnd(s),back=-d+.823;
    const oak=wood[i],base=mix(oak,lime[i],.143),B=(...args)=>box(m,f,...args);
    B(x-.496,back,.045,x+.496,last-.06,2.845,base,M.plank);
    B(x-.553,back-.064,2.82,x+.553,last,3.01,oak,M.plank,mix(lime[i],WALNUT,.345));
    // 立柱在槽的外侧，顶上整条空板让给侧窗日光。
    for(const y of [back+.038,last-.063])for(const k of [-1,1]){
      const u=x+.482*k;
      B(u-.039,y-.037,3,u+.039,y+.039,5.682,oak,M.plank);
    }
    B(x-.547,back-.057,5.614,x+.547,last,5.784,mix(oak,WALNUT,.491),M.plank);
    for(const y of [back+.233,(back+last)/2,last-.257]){
      const u=x-.51*side;
      quad(m,f,u,y-.029,.17,u,y+.029,2.805,oak,M.plank);
    }
  }
  // 引航柜收纳薄海图。抽屉长边随台面进深，左边分层，右边关着周转袋。
  // 市集的拆卸秤台另以旧果箱板围合。两边都给中间的升降盘留出原有净空。
  function chartDrawers(m,f,l,r,side,close){
    const L=l+.093,R=r-.093,n=side<0?5:2,D=side<0?.654:1.632;
    for(let j=0;j<n;j++){
      const z=.569+j*D,c=side<0?mix('#566d6b','#756855',random(20,j)*.54):'#875039',x=(L+R)/2;
      const h=z+.5*D;
      if(close){
        // 旧海图浅屉把手磨亮，深屉垂着半环。铜座背面实际压在屉板上。
        box(m,f,x-.174,-.161,h-.131,x+.174,-.136,h+.119,'#97653d',M.metal);
        for(const a of [-1,1])disc(m,f,x+.141*a,-.127,h+.013,.016,.039,PEARL,M.metal,6);
        const loop=(j,k=1)=>{
          const angle=j*PI/7;
          return f(x+.118*cos(angle)*k,-.138-.084*sin(angle)*k,h+.031-(side<0?.124:.34)*sin(angle)*k);
        };
        for(let k=0;k<7;k++){
          m.quad(loop(k),loop(k+1),loop(k+1,.713),loop(k,.713),k<3?'#d9a867':'#af824d',M.metal);
          if(side<0)m.tri(f(x,-.132,h+.068),loop(k,.727),loop(k+1,.727),'#85532f',M.metal);
        }
        if(side>0)for(const edge of [L+.047,R-.151]){
          quad(m,f,edge,-.146,z+.044,edge+.116,-.146,z+D-.128,'#7b5f44',M.metal);
          for(const y of [z+.182,z+D-.229])disc(m,f,edge+.06,-.137,y,.021,.048,SAND,M.metal,6);
        }
        continue;
      }
      box(m,f,L+.021,-.325,z,R-.021,-.17,z+D-.051,c,M.plank);
      const a=L+.138,b=R-.138;
      quad(m,f,a,-.167,z+.121,b,-.167,z+D-.142,mix(c,DARK,.26),M.plaster);
      quad(m,f,a,-.163,z+.109,b,-.163,z+.147,mix(c,SAND,.338));
      quad(m,f,x-.178,-.155,h-.146,x+.177,-.155,h+.131,BRASS,M.metal);
    }
  }
  function stallBase(m,f,i,l,r,side){
    const oak=wood[i],L=l+.093,R=r-.093,w=R-L;
    if(i===4){
      box(m,f,L,-1.105,.295,R,-.303,3.849,'#483833',M.plank);
      box(m,f,L-.021,-1.116,.233,R+.024,-.148,.563,'#645040',M.plank);
      chartDrawers(m,f,l,r,side,false);
    }else{
      const reed='#c2965c',linen='#b5b082',shade='#726042';
      box(m,f,L,-1.069,.497,R,-.207,.718,oak,M.plank);
      box(m,f,L,-1.116,3.534,R,-.255,3.965,'#563d32',M.plank);
      // 布帘底下能看见松木箱档。左帘卷起，右帘自然垂下。
      for(let j=0;j<4;j++){
        const z=.758+j*.697;
        box(m,f,L+.012,-.464,z,R-.015,-.311,z+.483,mix(shade,reed,.22+.101*j),M.plank);
      }
      for(let j=0;j<2;j++){
        const x=L+w*(j*.5+.25);
        box(m,f,x-.045,-.307,.677,x+.049,-.241,3.605,shade,M.plank);
      }
      for(let j=0;j<9;j++){
        const point=(k,t)=>{
          const v=k/9,hem=side<0?2.942-.354*sin(v*PI):1.655-.571*sin(v*PI);
          return f(L+.059+v*(w-.118),-.156+.069*sin(2.98*k)+t*.037,3.949+(hem-3.949)*t);
        };
        const c=j===1||j===7?'#457060':mix(linen,PEARL,random(j,15)*.283);
        m.quad(point(j,0),point(j+1,0),point(j+1,.935),point(j,.935),c,M.cloth);
        m.quad(point(j,.935),point(j+1,.935),point(j+1,1),point(j,1),mix(c,shade,.319),M.cloth);
      }
      if(side<0)timber(m,f,L+.041,-.197,.593,R-.08,-.197,2.569,.139,.096,'#9e6a43');
    }
  }
  // 各铺用同宽的中央交付槽，台下的储藏方式随工种改变。
  function wing(s,side){
    const {pk,w}=s,i=pk-7400;
    const l=i===2?-2.826:i===5?-2.769:-w+1.24,r=[2.146,2.114,2.036,1.979,1.804,w-1.24][i];
    const cut=[.124,.112,.386,.07,.179,.087][i];
    const L=side<0?l:.156,R=side<0?-.524:r,edgeCut=side<0?[cut,.041]:[.041,cut];
    const ll=L+(side<0?max(.139,cut*.77):.076),rr=R-(side>0?max(.127,cut*.77):.076);
    return {L,R,ll,rr,edgeCut};
  }
  function storeWing(m,s,side,close){
    const {pt:f,pk}=s,i=pk-7400,{ll,rr}=wing(s,side);
    const oak=wood[i],L=ll+.087,R=rr-.087,x=(L+R)/2;
    const trim='#876944',paper='#dec99f',mail=i===5,seed=i===2,flour=i===1;
    const dye=mail?'#77503a':seed?'#527471':'#996340';
    const slab=(a,b,z,A,B,h,c)=>box(m,f,a,b,z,A,B,h,c,M.plank);
    if(!close){
      for(const q of [L,R])slab(q-.036,-.442,.514,q+.036,-.121,3.89,oak);
      slab(L,-.434,.56,R,-.415,3.851,mix(oak,DARK,.361));
      slab(L,-.41,3.619,R,-.127,3.869,dye);
    }
    if(flour){
      // 敞口面柜的斗板前斜。底板后退，留出放脚的位置。
      for(let k=0;k<2;k++){
        const a=(k?x:L)+.029,b=(k?R:x)-.025;
        const p=(u,t,v=0)=>f(u,-.336+.215*t+v,.618+2.836*t);
        if(!close){
          m.quad(p(a,0),p(b,0),p(b,1),p(a,1),k?'#a87947':'#ae7446',M.plank);
          for(const u of [a,b])m.quad(p(u,0),p(u,1),f(u,-.417,3.454),f(u,-.417,.618),oak,M.plank);
          slab(a,-.412,3.342,b,-.111,3.534,oak);
          continue;
        }
        for(let j=1;j<4;j++){
          const u=a+(b-a)*j/4;
          m.quad(p(u,.014,.004),p(u+.013,.014,.004),p(u+.013,.962,.004),p(u,.962,.004),trim,M.plank);
        }
        const v=(a+b)/2;
        for(const u of [v-.124,v+.124])tube(m,f,[u,-.177,3.071],[u,-.079,3.071],.024,.024,PIVOT,M.metal,5);
        tube(m,f,[v-.137,-.079,3.071],[v+.137,-.079,3.071],.022,.022,PIVOT,M.metal,6);
        for(let j=0;j<5;j++){
          const u=(j%2?.057:-.057),h=.346+.057*j;
          m.quad(p(v,h-.019,.006),p(v+u,h+.011,.006),p(v+u*1.446,h+.055,.006),p(v,h+.008,.006),paper,M.flat);
        }
      }
      return;
    }
    if(seed&&side<0){
      // 花水案呈鼓面，铅箍顺湿木环抱，板与板之间留排水缝。
      const N=14,u=(j,t,z)=>f(L+(R-L)*j/N,-.297+.159*sin(PI*j/N)+t,z);
      for(let j=0;j<N;j++){
        if(!close){
          const c=mix('#41615c','#88a394',.313+.334*random(j,81));
          m.quad(u(j,0,.52),u(j+1,0,.52),u(j+1,0,3.673),u(j,0,3.673),c,M.plank);
        }else{
          for(const h of [.887,3.09])
            m.quad(u(j,.011,h),u(j+1,.011,h),u(j+1,.011,h+.119),u(j,.011,h+.119),SLATE,M.metal);
          m.quad(u(j,.004,.594),u(j+.078,.004,.594),u(j+.078,.004,3.582),u(j,.004,3.582),mix(dye,DARK,.481),M.plank);
        }
      }
      return;
    }
    // 市政格按街坊分，苗圃抽屉按种袋分。留出两处已取空的信槽。
    const cols=mail?4:2,rows=mail?3:4,dx=(R-L)/cols,dz=3.067/rows;
    for(let j=0;j<rows;j++){
      const b=.594+j*dz;
      if(!close)slab(L,-.431,b,R,-.124,b+.081,oak);
      for(let k=0;k<cols;k++){
        const a=L+k*dx+.011,A=a+dx-.026,u=(a+A)*.5;
        if(!close){
          if(mail&&k)slab(a-.028,-.434,b,a+.014,-.121,b+dz+.04,dye);
          const c=mail?dye:mix(dye,'#bf9a64',.156+.281*random(j,k));
          const h=b+dz*(mail?.372:.986);
          quad(m,f,a,-.142,b+.037,A,-.142,h,c,M.plank);
          patch(m,f,a,-.43,A,-.142,h,mix(c,oak,.172),M.plank);
        }else if(mail){
          if(!j&&k===1||j===2&&k===3)continue;
          const z=b+.739+.116*random(j,k),v=-.224-.067*random(k,j);
          m.quad(f(a+.042,v,b+.065),f(A-.031,v,b+.065),f(A-.074,v-.041,z),f(a+.021,v-.041,z-.139),
            mix(paper,'#a3937d',random(j,21*k)*.851),M.flat);
          if((j+k)%2)disc(m,f,u,v-.021,b+.583,.032,.078,'#96412f',M.flat,7);
        }else{
          const h=b+.388;
          quad(m,f,u-.125,-.136,h-.131,u+.125,-.136,h+.142,BRASS,M.metal);
          quad(m,f,u-.093,-.133,h-.092,u+.093,-.133,h+.103,paper,M.flat);
          tube(m,f,[u,-.148,h],[u,-.083,h],.029,.045,trim,M.metal,6);
          disc(m,f,u,-.082,h,.042,.094,BRASS,M.metal,7);
        }
      }
    }
  }
  function counter(m,s){
    const {pt:f,w,pk}=s,i=pk-7400,[c,a,shade]=palettes[i];
    const oak=wood[i],B=(...args)=>box(m,f,...args);
    m.pk(pk);
    const masonry=i===1||i===2||i===5,edge=masonry?mix(oak,lime[i],.447):oak;
    const top=i===1?'#ceaa80':i===2?'#c4c2a6':i===4?'#9c8a70':i===5?'#b3956d':i===3?'#b0855e':'#b89268';
    const mat=i===2?M.stone:M.plaster;
    // 两翼是原高的秤台、票案和工作面。中央让出完整的视线与送货槽，矮小的来客也能看见掌柜。
    const left=-.524,right=.156,rear=-.846;
    // 面包坊靠炉的一侧留出放面包铲的接板，准星也落在这块台板上，给厨帽多留些空间。
    B(left,s.boardBack,3.966,right,rear,4.3,edge,mat,top);
    B(left,-1.204,.042,right,rear-.016,3.976,mix(edge,oak,.414),M.plank);
    quad(m,f,left+.028,rear-.009,.428,right-.024,rear-.009,3.841,shade);
    // 送货槽后壁按本店手艺做。槽面与装饰只占原有的 0.012 格，活动板从 -.829 往前伸。
    const x=-.184,stamp=(u,v,h)=>f(u,-.849+v*.269,h),teak=wood[i];
    const markColor=i===0?'#e1d4b9':i===1?'#f0d4a2':i===4?'#e0d6c1':IVORY;
    const mark=(a,h,w,H,ink,mat=M.plank,y=-.852)=>quad(m,f,x+a-w,y,h-H,x+a+w,y,h+H,ink,mat);
    const stroke=(left,z,mid,h,right,Z,col,y=-.851)=>m.tri(f(x+left,y,z),f(x+mid,y,h),f(x+right,y,Z),col,M.flat);
    let center=2.717;
    if(i===0){
      // 盐洗过的旧鱼箱，松木缝沿箱板横排，木印留在水纹上方。
      for(let j=0;j<6;j++)mark(0,.729+j*.548,.289,.263,mix('#47665e','#8e9278',random(j,i)*.364));
      for(let k=0;k<2;k++)for(let j=0;j<3;j++){
        const u=-.282+j*.184,z=1.476+k*.248;
        stroke(u,z,u+.096,z+.148,u+.196,z-.018,k?'#93a493':'#859487');
      }
    }else if(i===1){
      // 窑里的赤陶嵌进半圆灰泥龛，麦穗标志延伸到平底。
      center=2.365;
      mark(0,2.12,.267,1.134,'#984f39',M.plaster);
      for(let j=0;j<9;j++){
        const t=j*PI/9,u=(j+1)*PI/9;
        stroke(0,3.247,.267*cos(t),3.247+.481*sin(t),.267*cos(u),3.247+.481*sin(u),'#984f39',-.852);
      }
      for(let j=0;j<2;j++)mark(0,1.22+.124*j,.159+j*.056,.023,'#c18960',M.plaster,-.851);
    }else if(i===2){
      // 育苗盘背面的绿釉花砖，沿剪角配半片砖和中央的芽纹。
      center=2.546;
      for(const k of [-1,1])for(const j of [-1,1])
        stroke(0,center-.001,.29*k,center,0,center+1.09*j,k===j?'#6c9982':'#597e71',-.852);
      for(let k=0;k<3;k++){
        const h=.763+.263*k;
        stroke(-.032,h,.146,h+.096,.174,h+.289,'#92b19b');
        stroke(.025,h+.063,-.136,h+.119,-.184,h+.302,'#698b7b');
      }
    }else if(i===3){
      // 色布裁余的一条挂耳，露出纬线和错落的短流苏。
      mark(0,2.385,.243,1.286,'#475b74',M.cloth);
      for(const h of [1.2,1.39,1.781,3.39,3.552])
        mark(0,h,.241,h===1.39?.061:.031,h===1.39?'#b57660':'#98a9a2',M.cloth,-.851);
      for(let j=0;j<9;j++){
        const u=(j-4)*.053;
        stroke(u-.022,1.098,u+.026,1.098,u+.007,.917-.206*random(i,j),j%3?'#a2a89c':'#bf836c');
      }
    }else if(i===4){
      // 旧浮标肌理，海蓝与褪色朱漆分开。锚落在深色漆上，追认引航所。
      center=2.651;
      mark(0,2.439,.28,1.238,'#35555d');
      for(let j=0;j<2;j++)mark(0,1.323-.266*j,.281,.105,j?'#904a39':'#d2bf9f',M.plank,-.851);
      for(const k of [-1,1])stroke(k*.28,3.678,0,3.678,0,3.814,'#427077');
    }else{
      // 议事厅铃记。铃下三道是悬钟走时的刻度，与后墙整刻钟呼应。
      center=2.704;
      disc(m,f,x,-.852,center,.26,.653,OXIDE,M.metal,12);
      for(let j=0;j<3;j++)mark(0,1.277+.185*j,.096+.041*j,.031,j===2?PIVOT:'#9ba59c',M.metal,-.851);
    }
    insignia(m,stamp,i,x,0,center,.222,markColor);
    // 拉绳绕过两侧铜销。停用时，托板落进底座的凹口，柜前不留突出的脚踏。
    for(const side of [-1,1]){
      const u=side<0?left-.031:right+.031;
      B(u-.024,-.813,.047,u+.024,-.062,4.034,oak,M.plank);
      quad(m,f,u-.012,-.056,.192,u+.012,-.056,3.964,OLD_TIN,M.metal);
      disc(m,f,u,-.049,3.868,.045,.111,STEEL,M.metal,8);
      disc(m,f,u,-.044,3.868,.022,.055,PIVOT,M.metal,6);
    }
    B(left-.019,-.891,.036,right+.023,.072,.127,oak,M.plank,mix(top,oak,.147));
    quad(m,f,left+.029,.078,.066,right-.031,.078,.109,FORGE,M.metal);
    for(const side of [-1,1]){
      const {L,R,ll,rr,edgeCut}=wing(s,side);
      deskSlab(m,f,L,R,-1.269,-.034,3.966,.334,edgeCut,edge,top,mat);
      if(i!==2){
        const light=mix(top,IVORY,.132),line=mix(top,oak,.315);
        for(const y of [-1.032,-.619,-.261]){
          patch(m,f,L+.017,y,R-.023,y+.011,4.303,line);
          patch(m,f,L+.022,y+.012,R-.051,y+.021,4.304,light);
        }
        quad(m,f,L+edgeCut[0],-.031,4.026,R-edgeCut[1],-.031,4.201,mix(top,oak,.441));
      }

      if(masonry){
        const face=i===2?'#788d7e':i===1?'#ceae86':'#b9ab90',trim=mix(face,oak,.464);
        const fitted=i===2||side>0;
        deskSlab(m,f,ll,rr,-1.201,fitted?-.422:-.148,.12,3.854,edgeCut.map(x=>x*.776),face,mix(face,DARK,.233),M.plaster);
        deskSlab(m,f,ll-.044,rr+.044,-1.215,-.097,.028,.522,edgeCut.map(x=>x*.803),trim,edge,M.stone);
        if(fitted)storeWing(m,s,side,false);
        const n=rr-ll>2.189?2:1,u=(rr-ll-.319)/n;
        if(!fitted)for(let j=0;j<n;j++){
          const x=ll+.159+(j+.5)*u,h=i===1?2.133:2.861,t=u*.409;
          const color=i===1?'#90533b':shade;
          quad(m,f,x-t,-.138,.773,x+t,-.138,h,mix(trim,color,.43),M.plaster);
          const rise=i===1?1.235:.686;
          for(let j0=0;j0<7;j0++){
            const p=k=>f(x+t*cos(PI*k/7),-.137,h+rise*sin(PI*k/7));
            m.tri(f(x,-.137,h),p(j0),p(j0+1),mix(trim,color,.43),M.plaster);
          }
          arch(m,f,x,-.115,h,t,rise,.075,.003,color,M.stone,7);
          for(const k of [-1,1])quad(m,f,x+k*t,-.115,.776,x+k*(t+.074),-.115,h,color,M.stone);
        }
      }else{
        for(const x of [ll+.09,rr-.09])for(const y of [-1.036,-.269]){
          B(x-.086,y-.083,.039,x+.086,y+.083,4.011,oak,M.plank);
        }
        if(i===3){
          B(ll,-.281,3.193,rr,-.136,3.994,mix(oak,WALNUT,.616),M.plank);
          B(ll,-1.061,.588,rr,-.32,.821,oak,M.plank);
        }else stallBase(m,f,i,ll,rr,side);
        if(i===3&&side<0){
          // 量布样，布幅和木梁留出透空。
          const span=(rr-ll-.247)/3;
          for(let j=0;j<3;j++){
            const x=ll+.124+j*span,h=1.279+j*.471;
            const cloth=['#6b7e80','#985e4c','#b49863'][j];
            const p=(k,t,v=0)=>f(x+(span-.027)*k,-.114+.054*(1-t)*cos(k*7.813+j)+v,
              h+(3.966-h)*t-.147*(1-t)*sin(PI*k));
            for(let k=0;k<6;k++){
              const u=k/6,v=(k+1)/6,c=mix(cloth,PEARL,.066+.064*cos(k+j));
              m.quad(p(u,0),p(v,0),p(v,1),p(u,1),c,M.cloth);
              m.quad(p(u,.068,.005),p(v,.068,.005),p(v,.094,.005),p(u,.094,.005),PEARL,M.cloth);
            }
          }
        }else if(i===3){
          const u=(rr-ll)*.5;
          for(const x of [ll, ll+u])B(x+.037,-.137,3.271,x+u-.037,-.102,3.814,c,M.plank);
        }
      }
      B(ll-.046,-.133,3.841,rr+.046,-.101,3.992,mix(shade,oak,.54),M.plank);
      quad(m,f,ll,-.094,3.856,rr,-.094,3.931,mix(edge,a,.23),M.plank);
    }
    daybook(m,f,i);
    if(i!==2&&i!==5)wallStand(m,s,-1);
    if(i===0||i===5)wallStand(m,s,1);
    m.pk(0);
  }
  // 同一条壳脊的色料跨越三角面的分界。只平均共用同一位置和法线的珐琅，
  // 唇缘、凹槽与底座的硬边保持 Blender 的分裂法线。离线烘焙和现场构建走同一条路径。
  const firedShell=new WeakMap();
  function shellGlaze(m,model,start){
    const {v,f,palette}=model;
    if(!m.c||m.c.length-start!==f.length/4*9)return;
    let tint=firedShell.get(model);
    if(!tint){
      tint=new Float32Array(v.length/2);
      const weights=new Float32Array(v.length/6);
      const paint=palette.map(({name})=>name==='积釉'||name==='陶衣'?1.45:name==='薄贝层'?1.17:1);
      for(let i=0;i<f.length;i+=4){
        const id=f[i+3],col=palette[id].col,w=paint[id];
        for(let k=i;k<i+3;k++){
          const n=f[k];if(v[n*6+2]<.36)continue;
          weights[n]+=w;
          for(let j=0;j<3;j++)tint[n*3+j]+=col[j]*w;
        }
      }
      for(let i=0;i<weights.length;i++)if(weights[i]){
        const x=v[i*6],y=v[i*6+1],z=v[i*6+2];
        // 釉流顺腹面转折，薄处露出暖胎。只用模型本身的顶点，不叠透明壳或另加绘制。
        const slip=.973+.031*cos(9*x+2.45*z)+.022*sin(11.7*z-6*y+5*x);
        const peak=.041*smooth((sin(6.91*x+11.73*y+7.75*z)-.26)/.74);
        // 腹面釉料向下积聚，生长纹在褶下收深，迎光面留细而不连续的灰白刷迹。
        const foot=smooth((z-.674)/.291),rib=sin(21.214*x+9.24*y+9.456*z+1.84*sin(5.03*z-2.16*x));
        const pull=.16*foot*smooth((rib-.797)*4.926),iron=.117*foot*smooth((-rib-.814)*5.376);
        for(let k=0;k<3;k++){
          const glaze=tint[i*3+k]/weights[i],blue=(glaze-.483)*.109*foot,edge=.036*(1-.49*k)*foot;
          tint[i*3+k]=clamp((glaze+blue)*(slip-iron)+peak*(1-.23*k)+pull*(1-glaze)+edge);
        }
      }
      firedShell.set(model,tint);
    }
    for(let i=0,j=start;i<f.length;i+=4){
      for(let k=i;k<i+3;k++,j+=3){
        const s=f[k]*3;if(!tint[s])continue;
        m.c[j]=tint[s];m.c[j+1]=tint[s+1];m.c[j+2]=tint[s+2];
      }
    }
  }
  function waterfront(m){
    const A=PP.ATELIER;
    if(A?.has('metroShell')){
      m.pk(7421);
      const s=extras[1],first=m.c?.length;A.draw(m,'metroShell',s.u,s.v,s.z,.737,.39);
      if(A.model&&first!=null)shellGlaze(m,A.model('metroShell'),first);
    }
    m.pk(0);lettering(m);
    if(A?.has('metroFerry')){
      m.pk(0);
      // 船舷和舵柄均装铜件。前者常溅湿，后者只保留握久的金属高光。
      A.draw(m,'metroFerry',41.15,21.8,0,1,0,{palette:{包铜腰线:'#627772',麻帆布:'#d7c8ae',素麻坐垫:'#998064'}});
      m.pk(7420);
      if(A.has('metroBridge'))A.draw(m,'metroBridge',41.15,19.47,5.272,2.83/(4*1.155),0,{
          palette:{青铜:'#76695b',铜丝嵌线:'#96a59c',旧铜:'#566c69',象牙刻度盘:'#ded8c4',珠母:'#e4e5d8'}
        });
    }
    m.pk(0);
  }

  // 一枝藤从墙脚向上，小枝绕过门楣和玻璃窗去找光。取几何圆弧的切线分出花与叶。
  function espalier(m,f,x,k,seed,bloom,underEave=false){
    const P=t=>{
      const reach=smooth((t-.523)/.477);
      const span=underEave?.502+.167*sin(seed):1.393;
      return [x+k*(.103*sin(13.7*t+seed)+.069*cos(24*t+seed)-span*reach),
        .305+.087*sin(8.4*t+seed),.186+(underEave?6.467:8.757)*(1-(1-t)**1.448)-.21*reach];
    };
    const p=(j,d,h,v)=>{
      const [a,y,z]=P(j);
      return f(a+d*k,y+v,z+h);
    };
    const before=m.sway;m.sway=.00001;
    for(let j=0;j<25;j++){
      const t=j/25,u=t+1/25,r=random(seed,j),c=mix('#44583c','#939b51',.483*t+.371*r);
      m.quad(p(t,-.023,0,0),p(t,.02,.043,0),p(u,.019,.037,0),p(u,-.018,0,0),'#655336',M.bark);
      if(t<.45&&r<.272)continue;
      const [a,b,h]=P(t),size=(.148+.204*r)*(1.17-.438*t);
      for(const d of [-1,1])if((d===k||t>.387)&&!(d===-k&&r<.275)){
        const angle=-.574+1.717*random(seed+d,j)+.223*sin(j*3.513+seed);
        vineLeaf(m,f,a,b,h,d,size,angle,c);
        if(r>.681&&t>.199){
          const dx=d*size*.579,H=.173+.886*size;
          m.tri(p(t,0,0,0),p(t,dx*k,H,.055),p(t,.048,.03,0),WALNUT,M.bark);
          vineLeaf(m,f,a+dx,b+.055,h+H,d,.633*size,1.132,mix(c,IVORY,.113));
        }
      }
      if(bloom&&t>.46&&r>.633)raceme(m,f,a,b+.075,h,seed%3===2,j+seed,6);
    }
    m.sway=before;
  }

  // 叶窗开向海，褪色底灰从窗台往下流，铰链和木销跟着窗扇本身。
  function shutter(m,f,x,y,z,span,height,c,k,seed,ajar=.079){
    const width=span*k;
    const q=(u,v,h)=>f(x+width*u,y+u*ajar+v,z+h*height);
    const ink=mix(c,DARK,.7),edge=mix(c,PEARL,.213);
    m.quad(q(0,0,0),q(1,0,.01),q(1,0,.982),q(0,0,1),ink,M.plank);
    m.quad(q(0,0,1),q(0,.041,1),q(1,.041,.982),q(1,0,.982),edge,M.plank);
    m.quad(q(1,0,.01),q(1,.041,.01),q(1,.041,.982),q(1,0,.982),ink,M.plank);
    for(let j=0;j<4;j++){
      const a=j*.25,b=a+.231,n=random(seed,j),cc=mix(c,PEARL,.097+.167*n);
      m.quad(q(a,.028,.012),q(b,.028,.012),q(b,.028,.976),q(a,.028,.979),cc,M.plank);
      m.tri(q(a,.034,.017),q(b,.034,.017),q(a,.034,.119+.321*n),mix(cc,ink,.166),M.plank);
    }
    m.quad(q(.034,.041,.861),q(.158,.041,.868),q(.947,.041,.147),q(.817,.041,.142),edge,M.plank);
    for(const h of [.136,.841]){
      m.quad(q(-.052,.053,h),q(.771,.053,h+.013),q(.771,.053,h+.047),q(-.052,.053,h+.054),ink,M.metal);
      m.tri(q(.771,.053,h-.003),q(.891,.053,h+.03),q(.771,.053,h+.061),ink,M.metal);
      for(const a of [.147,.643]){
        const p=q(a,.065,h+.026);
        m.tri(q(a-.041,.058,h+.019),q(a+.053,.058,h+.011),[p[0],p[1],p[2]+.08],FORGE,M.metal);
      }
    }
  }
  function rainmarks(m,f,x,y,z,w,height,col,seed){
    const tap=PP.QUARTER?.kit.runoff;
    if(!tap)return;
    tap(m,f,x-w*.862,y-.02,z,height*.66,col,seed+3.01,.83);
    if(random(seed,2)>.342)tap(m,f,x+w*.579,y-.02,z,height*.574,col,seed,.919);
  }
  // 带内衬的木花槽与铁托。处在墙体投影外的部分保留碰撞，枝蔓可随风拂过。
  function trough(m,f,x,y,z,w,seed,snow,clay=false){
    const color=clay?'#a26752':'#79523b',edge=clay?'#bc7959':'#a87e53';
    box(m,f,x-w,y,z,x+w,y+.377,z+.346,color,M.plank,'#58402e');
    box(m,f,x-w-.036,y+.331,z+.251,x+w+.036,y+.409,z+.389,edge,M.plank);
    for(const k of [-1,1]){
      const u=x+w*k*.693;
      box(m,f,u-.044,y-.017,z-.152,u+.044,y+.381,z+.092,STEEL,M.metal);
      quad(m,f,u-.04,y+.415,z-.062,u+.04,y+.415,z+.389,STEEL,M.metal);
      tube(m,f,[u,y+.016,z-.598],[u,y+.29,z-.097],.038,.038,STEEL,M.metal,4);
    }
    const count=Math.ceil(w*7.5),prev=m.sway;
    m.sway=.00001;
    for(let j=0;j<count;j++){
      const c=random(j,seed),u=x+w*((j+.39)*2/count-1),v=y+.177+.063*sin(j*3.522);
      const h=z+.345,p=f(u,v,h),angle=seed+2.139*j;
      for(let k=0;k<5;k++){
        const light=snow?'#d2dbcd':'#93b873',L=.154+.039*k,H=.324+.231*c-.099*k;
        const g=frame(world,...p,angle+1.314*k);
        vineLeaf(m,g,0,0,0,1,hypot(L,H/HZ),Math.atan2(H,L*HZ),mix('#396448',light,.149+.471*random(k,j)));
      }
      if(!snow&&j%3!==1){
        const r=.125+.058*c,top=h+.417+.588*c;
        const q=f(u+.043,v+.047,top),col=seed%2?(j%2?'#ce7863':'#e9b69a'):(j%2?'#c09bb3':'#f3dcac');
        m.stem(p,q,.013,.008,'#657341',M.flat,4);
        briar(m,frame(world,...q,angle),0,0,0,r,col,seed*17+j,false);
      }
    }
    m.sway=prev;
  }
  // 花面随枝干偏转。朝向、法线和弧高共用一组基向量，不靠固定向上的亮扇形。
  function briar(m,f,x,y,z,r,hue,seed,rich){
    const theta=seed*1.734,yaw=.659*sin(seed*1.137+y*3.241),tilt=.527+.493*random(x,seed);
    const o=f(x,y,z),u=f(x+1,y,z),v=f(x,y+1,z),cw=cos(yaw),sw=sin(yaw),ct=cos(tilt),st=sin(tilt);
    const world=(a,b,h)=>[(u[0]-o[0])*a+(v[0]-o[0])*b,(u[1]-o[1])*a+(v[1]-o[1])*b,h];
    const N=world(sw*ct,cw*ct,st);
    const at=(a,d,h,c,slope=.1,lip=0)=>{
      const q=sin(a),t=cos(a);
      const X=world(cw*t-sw*st*q,-sw*t-cw*st*q,ct*q),Y=world(-cw*q-sw*st*t,sw*q-cw*st*t,ct*t);
      const p=o.map((x,j)=>x+r*(j===2?HZ:1)*(d*X[j]+h*N[j]));
      const n=norm(...N.map((x,j)=>x-slope*X[j]-lip*Y[j]));
      return {p,n,c};
    };
    const tri=(a,b,c)=>m.triN(a.p,c.p,b.p,a.n,c.n,b.n,a.c,c.c,b.c,M.flat);
    const light=mix(hue,'#ffefd4',.541),back=mix(hue,'#953830',.151);
    const q=at(0,0,0,back),o1=at(0,0,.451,'#ffe584');
    const eye=j=>at(theta+j*TAU/5,.246,.096,j%2?'#d36d36':'#eda656');
    for(let j=0;j<5;j++){
      const a=j*TAU/5+theta,t=.962+.112*cos(3*a)+.105*sin(a),h=.34+.117*cos(a*3.177);
      const l=at(a-.582,t*.681,h*.843,hue,.13,-.286),b=at(a+.59,t*.759,h*.974,hue,.093,.31);
      if(rich){
        const left=at(a-.323,t*.957,h+.074,light,-.219,-.11),right=at(a+.361,t*.889,h+.086,light,-.159,.126);
        const k=at(a-.061,t*.911,h-.074,mix(hue,light,.749),-.139);
        const mid=at(a,.561,h*.653,hue,.266);
        tri(q,l,mid);tri(l,left,mid);tri(mid,left,k);
        tri(mid,k,right);tri(mid,right,b);tri(q,mid,b);
      }else{
        const k=at(a,t,h,light,-.158);
        tri(q,l,k);tri(q,k,b);
      }
      // 圆瓣交接处往内卷，五个雄蕊共用一个亮心。
      tri(o1,eye(j),eye(j+1));
    }
  }
  // 花箱和长枝始终构成固定轮廓。靠近才分辨小花、花心、各片叶的折光和卷须。
  function garland(m,f,x,y,z,w,seed,winter,rich,trail=1){
    const old=m.sway;m.sway=.00001;
    const R=i=>random(seed,i),gold=seed===1||seed===4,pink=seed===2||seed===5;
    const leaf=gold?'#446c38':pink?'#365f4e':'#396657';
    const stem=winter?'#597065':'#546538';
    const count=rich?7:3;
    for(let j=0;j<count;j++){
      const v=(j+.4)/count,r=R(j+36),a=R(61+j);
      const u=x+2*w*(v-.5),b=y+.123+.201*r,t=z+.341;
      const tone=winter?'#97aa97':mix(leaf,'#b3c563',.1+.344*a);
      const L=rich?.197+.153*r:.318+.15*r;
      if(rich||winter){
        for(let k=0;k<(rich?4:2);k++){
          const side=k%2?1:-1;
          const phi=k<2?.113+.461*a+.261*sin(2*j+k):.697+.659*r;
          vineLeaf(m,f,u,b,t,side,L*(k<2?1:.737),phi,tone,rich,rich&&k===1&&j%2===0);
        }
      }
      if(winter)continue;
      const color=gold?(j%3?'#fb7d52':'#ffeda8'):pink?(j%4?'#fc7776':'#ffd8ae'):(j%2?'#c9a3e9':'#ffaec8');
      const X=u+.083*cos(24.7*v),Y=b+.183+.183*a,Z=t+.532+.821*a;
      const p=f(u,b,t),head=f(X,Y,Z);
      if(!rich)m.tri(f(u-.021,b,t),f(u+.024,b+.028,t),head,stem,M.bark);
      else m.stem(p,head,.012,.008,stem,M.bark,3);
      briar(m,f,X,Y,Z,rich?.114+.079*r:.156+.029*r,color,seed*7+j,rich);
      if(rich&&j%2===0){
        const dx=j%4?.145:-.139;
        const tip=f(X+dx,Y+.036,Z-.151);
        m.stem(f(X*.693+u*.307,Y*.693+b*.307,Z*.693+t*.307),tip,.009,.008,stem,M.bark,3);
        briar(m,f,X+dx,Y+.036,Z-.151,.079+.052*r,mix(color,'#ffdab7',.179),seed*2+j+.08,true);
      }
    }
    m.sway=old;
    if(!rich)return;
    for(let j=0;j<5;j++){
      const U=x+w*((j+.492)*.4-1),d=z+.476,N=ir((3+5*R(131+j))*trail)+1;
      let X=U,Y=y+.412,Z=d;
      m.stem(f(U,y+.27,z+.337),f(X,Y,Z),.014,.011,stem,M.bark,3);
      for(let k=1;k<=N;k++){
        const c=k/N,side=(j+k)%2?-1:1;
        const u=U+.137*sin(.777*k+seed+j)*(.687+.443*c),b=y+.558+.092*sin(k*.711+j),H=d-.248*k;
        const hue=winter?'#789185':mix(leaf,'#a7be6f',.092+.397*R(j+31*k));
        m.stem(f(X,Y,Z),f(u,b,H),.012,.011,stem,M.bark,3);
        const turn=-.642+1.235*R(k-j)-c*.368;
        vineLeaf(m,f,u,b,H,side,(.247+.131*R(j+k))*(1-.431*c),turn,hue,true,k%3===1);
        if(j%2===0&&k===N-1&&!winter)briar(m,f,u,b,H,.136,gold?'#f6ae8b':pink?'#e99b82':'#e6bec8',j+seed,true);
        X=u;Y=b;Z=H;
      }
    }
  }
  function climber(m,s,side,winter,rich){
    const {pt:f,d,w}=s,red=side>0;
    const p=t=>{
      const y=smooth((t-.49)/.51),h=.072+11.246*(1-(1-t)**1.639);
      let x=w-.136+.114*sin(24*t)-y*1.526;
      if(s===sites[1]){
        // 面包铺的花藤先绕到帆篷边柱外，越过靠墙的拉杆，才沿檐下水平攀爬。
        const bend=smooth((h-5.014)/1.097)*(1-smooth((h-9.641)/1.183));
        x+=bend*(w+.569+.059*sin(t*21)-x);
      }
      return [x*side,d+.404+.107*sin(8*t+side)+y*.161,h];
    };
    const prev=m.sway;
    m.sway=.00001;
    for(let n=0;n<24;n++){
      const t=n/24,[x,y,z]=p(t),[a,b,h]=p(t+1/24),r=random(n+3,side);
      const tone=winter?'#668378':mix('#527155','#a9af5f',.151+.589*r);
      if(!rich){
        m.quad(f(x-.043,y,z),f(x+.036,y,z),f(a+.031,b,h),f(a-.032,b,h),'#725034',M.bark);
        if(n%3!==1)vineLeaf(m,f,x,y,z,side,.336+.16*r,.55+.527*r,tone);
        if(n>8&&n%2===1)vineLeaf(m,f,x,y,z,-side,.316+.112*r,.461+r,tone);
        continue;
      }
      // 磨坊东南角经过水桥引路，枝条贴着墙面长，避免行人擦到花簇。
      const sign=n%2?side:-side,out=x+sign*(.087+.311*r);
      const X=s===sites[1]&&x>w?max(x-.12,out):min(red?w-.053:w,out),Y=y+(red?.118:.248)+.139*r,H=z+.387+.349*r;
      m.stem(f(x,y,z),f(X,Y,H),.021,.013,'#776345',M.bark,4);
      for(const k of [-1,1]){
        vineLeaf(m,f,X,Y,H,k,.194+.164*r,-.316+1.397*random(k,n),tone,true,k===sign);
        if(k===sign&&n%3!==1)vineLeaf(m,f,X,Y,H,k,.19,1.219+.294*cos(n+X),mix(tone,'#a6bc71',.184),true);
      }
      if(!winter&&n>2&&(n%6===1||r<.346)){
        const hue=red?n%2?'#f7ba85':'#da7862':n%2?'#ab94b4':'#f4cdc2';
        m.stem(f(X,Y,H),f(X,Y+.127,H+.147),.014,.011,'#60613f',M.bark,3);
        briar(m,f,X,Y+.127,H+.147,.167+.065*r,hue,side*4+n,true);
      }
    }
    m.sway=prev;
  }
  function windowGardens(m,i,winter,rich){
    const s=sites[i],{pt:f,d,w}=s;
    if(i===1){
      climber(m,s,1,winter,rich);
      garland(m,f,-(w+1.17)*.5,d+.25,1.879,.86,1,winter,rich,.954);
      garland(m,f,0,d+.504,12.337+8.316*.403-1.756,.665,2,winter,rich,.76);
    }else if(i===2){
      for(const k of [-1,1]){
        const x=k*(w+1.533)*.5,t=k<0?1.881:1.904;
        if(!rich)trough(m,f,x,d+.133,t,.818,6+(k+1),winter,true);
        garland(m,f,x,d+.133,t,.837,k<0?3:5,winter,rich,.74);
      }
    }else if(i===3){
      climber(m,s,-1,winter,rich);
      const G=upperHall(s);
      if(!rich)trough(m,G,1.588,upperDepth+.908,2.482,.946,5,winter);
      garland(m,G,1.588,upperDepth+.908,2.482,.946,3,winter,rich,1.387);
    }
  }
  function gableCraft(m,g,w,z,h,i,snow){
    const oak=wood[i],t=z+h*.403,c=mix(lime[i],oak,.176);
    if(i===5){
      // 港城的八瓣潮窗。玻璃下深上浅，用象牙色细石隔开各片。
      const R=min(w*.312,h*.107);
      disc(m,g,0,.242,t,R,R*HZ,oak,M.stone,24);
      disc(m,g,0,.266,t,R*.924,R*HZ*.924,'#3e535a',M.flat,24);
      const p=(a,r,v=0)=>g(R*r*cos(a),.304+v,t+R*HZ*r*sin(a));
      for(let j=0;j<16;j++){
        const a=TAU*j/16,b=a+TAU/16;
        m.quad(p(a,.908),p(b,.908),p(b,1.023),p(a,1.023),j%2?SAND:c,M.stone);
        if(j%2)continue;
        const base=p(a,.147),tip=p(a,.871),mid=p(a,.518,.071),left=p(a-.29,.533),right=p(a+.29,.533);
        const glass=j%4?'#8ea6a2':'#a88a7d';
        m.tri(base,mid,left,mix(glass,DARK,.38),M.flat);
        m.tri(base,right,mid,glass,M.flat);m.tri(mid,tip,left,glass,M.flat);
        m.tri(mid,right,tip,mix(glass,PEARL,.241),M.flat);
        for(const v of [left,right]){m.stem(base,v,.024,.026,c,M.stone,4);m.stem(v,tip,.027,.022,c,M.stone,4);}
        m.tri(p(b,.516),p(b-.121,.763),p(b+.121,.763),SAND,M.stone);
      }
      disc(m,g,0,.366,t,.217,.526,BRASS,M.metal,10);
      disc(m,g,0,.374,t,.149,.365,'#786057',M.stone,10);
      return;
    }
    if(i===1){
      // 面粉仓的阁窗。铰链前后的斜撑投下叠影，窗台下留出接住飞鸟的小木托。
      const r=.783,h0=t-1.472,H=2.741;
      box(m,g,-r,.219,h0,r,.309,h0+H,DARK,M.plank);
      arch(m,g,0,.339,h0+H,r,.932,.112,.138,c,M.stone,9);
      for(let j=0;j<8;j++){
        const a=PI*j/8,b=a+PI/8;
        m.tri(g(0,.267,h0+H),g(r*cos(a),.267,h0+H+.988*sin(a)),g(r*cos(b),.267,h0+H+.988*sin(b)),DARK,M.plank);
      }
      for(let k=0;k<7;k++){
        const x=(k-3)*.209,dz=.917*Math.sqrt(max(0,1-(x/r)**2));
        quad(m,g,x-.029,.327,h0,x+.029,.327,h0+H+dz,'#b38759',M.plank);
      }
      box(m,g,-r-.116,.211,h0-.174,r+.116,.483,h0+.073,oak,M.plank);
      for(const k of [-1,1])shutter(m,g,k*(r+.041),.297,h0,.487,H,'#865638',k,2+k,.123);
      trough(m,g,0,.336,h0-.284,r*.848,3,snow);
      return;
    }
    // 窄阁的百叶通风口与货栈的双色斜纹。
    const r=min(.633,h*.082),n=i===3?3:5;
    for(const k of [-1,1]){
      const p=(u,v,y=.302)=>g(k*r*u,y,t+v*r*HZ);
      m.tri(p(0,1),p(0,-1),p(1,0),DARK,M.plank);
      for(const side of [-1,1])m.quad(p(0,side),p(1,0),p(1.174,0),p(0,side*1.169),c,M.plank);
      for(let j=0;j<n;j++){
        const u=2*(j+.53)/n-1;
        m.quad(p(0,u,.309),p(1-abs(u),u,.309),p(1-abs(u-.167),u-.167,.381),p(0,u-.167,.381),mix(oak,BRASS,.43),M.plank);
      }
    }
  }
  function slateRoof(m,f,w,d,z,h,tone,oak,i,skirt=0,snow=false){
    const rows=max(6,Math.round(h*.913)),cols=max(8,Math.round((2*d+1.03)/.603));
    const front=d+.563,back=-d-.454,u=w+.594;
    // 木架、山墙和瓦口遵循同一条曲线，收坡处不再从瓦下刺出一个直三角。
    const ridge=(t,y)=>z+h*((1-t)**1.133-skirt*t*(1-t))-.101*abs(y)/(d+.56);
    for(const side of [-1,1]){
      const P=(t,y,dz=0)=>f(side*u*t,y,ridge(t,y)+dz);
      for(let j=0;j<rows;j++){
        const a=j/rows,b=(j+1)/rows;
        // 每行瓦前缘留一道完整的暗线。两段起伏的压边代替每片都重复的厚面。
        for(const [l,r] of [[back,0],[0,front]]){
          m.quad(P(a,l,-.143),P(a,r,-.143),P(b,r,-.143),P(b,l,-.143),oak,M.plank);
          m.quad(P(b,l,.064),P(b,r,.064),P(b,r,-.127),P(b,l,-.127),mix(tone,oak,.489),M.plank);
        }
        for(const k of [back,front]){
          m.quad(P(a,k),P(b,k,.061),P(b,k,-.36),P(a,k,-.36),mix(oak,BRASS,k===front?.154:.022),M.plank);
        }
        for(let k=0;k<cols+(j%2);k++){
          const q=random(i+j,k),step=(front-back)/cols,dy=back+(k-(j%2)*.5)*step;
          const y=max(dy,back),Y=min(dy+step,front);
          const tint=snow?mix('#d2d5d0','#eceadc',.408*q):mix(tone,lime[i],.037+.146*q);
          m.quad(P(a,y,-.016),P(a,Y,-.016),P(b,Y,.063),P(b,y,.063),tint,snow?M.snow:M.plaster);
        }
      }
      box(m,f,u*side-.077,back,z-.494,u*side+.077,front,z-.149,oak,M.plank);
      for(let k=0;k<6;k++){
        const y=(k/5-.5)*2*d;
        timber(m,f,(w-.212)*side,y,z-.763,(u-.072)*side,y,z-.364,.168,.143,oak);
      }
    }
    for(const side of [-1,1]){
      const y=side*(d+.153),g=(x,t,b)=>f(x,y+t*side,b);
      for(const sign of [-1,1]){
        const peak=t=>ridge(w*t/u,y)-.164;
        for(let j=0;j<4;j++){
          const a=j*.25,b=a+.25,x=sign*w*a,r=sign*w*b;
          m.quad(g(x,0,z-.213),g(r,0,z-.213),g(r,0,peak(b)),g(x,0,peak(a)),lime[i],M.plaster);
          const l=peak(a)-.201,t=peak(b)-.201;
          m.quad(g(x,.191,l-.261),g(r,.191,t-.261),g(r,.191,t+.21),g(x,.191,l+.21),oak,M.plank);
          m.quad(g(x,.191,l-.261),g(r,.191,t-.261),g(r,0,t-.261),g(x,0,l-.261),mix(oak,DARK,.273),M.plank);
        }
        // 左后屋坡与磨塔共用一面承托墙。圆塔已穿过屋脊处不要把斜梁端再伸进风口。
        if(i===1&&side<0&&sign<0)continue;
        timber(m,g,sign*w*.697,.048,z+.09,sign*w*.145,.048,peak(.145)-.373,.159,.112,oak);
        timber(m,g,sign*w*.572,.06,z+.095,sign*w*.572,.06,peak(.572)-.197,.165,.092,oak);
      }
      box(m,g,-w,.021,z-.397,w,.235,z+.176,oak,M.plank);
      box(m,g,-.112,.022,z+.122,.113,.185,z+h-.433,oak,M.plank);
      gableCraft(m,g,w,z,h,i,snow);
    }
    for(const y of [front,back]){
      tube(m,f,[0,0,z+h],[0,y,ridge(0,y)],.11,.107,mix(oak,tone,.496),M.plank,7);
      spire(m,f,0,y,z+h-.274,z+h+.698,.102,.057,OXIDE,M.metal,6);
      spire(m,f,0,y,z+h+.521,z+h+1.048,.102,.002,TEAL,M.metal,6);
    }
  }
  function chimney(m,f,x,y,z,z1,c){
    const B=(...args)=>box(m,f,...args);
    B(x-.438,y-.428,z,x+.438,y+.428,z1-.27,c,M.stone);
    for(let j=0;j<6;j++){
      const h=z1-1.659-j*.587;
      for(const [p,q] of j%2?[[-.422,-.18],[-.154,.416]]:[[-.426,.166],[.199,.426]]){
        quad(m,f,x+p,y+.435,h,x+q,y+.435,h+.542,mix(c,'#d29168',.27*random(z,j)+.071),M.stone);
      }
    }
    B(x-.49,y-.497,z1-1.45,x+.49,y+.495,z1-1.113,BRASS,M.stone);
    B(x-.572,y-.556,z1-.624,x+.572,y+.563,z1-.227,mix(c,DARK,.342),M.stone);
    B(x-.492,y-.499,z1-.239,x+.491,y+.526,z1+.024,c,M.stone);
    patch(m,f,x-.361,y-.373,x+.361,y+.37,z1+.036,DARK,M.flat);
  }
  function signFrame(m,s,h){
    const open=frontage[s.pk-7400];
    const {pt:f,w,d,pk}=s,i=pk-7400,oak=wood[i];
    for(const k of [-1,1]){
      jamb(m,f,open*k,d,h,oak,.111);
      timber(m,f,open*k,d+.097,h-2.072,(open+.766)*k,d+.097,h-.236,.144,.172,oak);
      box(m,f,open*k-.101,d+.066,h-.389,open*k+.101,d+.711,h+.013,oak,M.plank);
      tube(m,f,[open*k,d+.173,h-1.927],[open*k,d+.641,h-.371],.078,.055,oak,M.plank,5);
      if(i===1||i===5){
        box(m,f,open*k,d-.186,0,k*w,d+.146,2.669,i===5?lime[i]:oak,i===5?M.stone:M.plank);
        box(m,f,open*k,d-.146,8.654,k*w,d+.143,h,lime[i]);
        ivy(m,f,(w-.189)*k,d+.152,10.43,12,i*9+k,i===5);
      }
    }
    box(m,f,-w,d-.186,h-.426,w,d+.183,h+.161,oak,M.plank);
  }
  function bunting(m,f,a,b,drop,n,seed){
    // 绳索在两座实物之间垂下；燕尾细部低于绳线，旗面随风翻出各自弧度。
    const p=(t,down=0,h=0)=>f(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t+h,
      a[2]+(b[2]-a[2])*t-drop*4*t*(1-t)-down);
    const colors=['#b76649','#b78e54','#537575','#bdac73','#6f6168'];
    for(let j=0;j<n;j++){
      const q=j/n,t=(j+1)/n,r=random(j,seed),h=.784+.636*r,v=(r-.5)*.351;
      m.stem(p(q),p(t),.019,.017,WALNUT,M.bark,3);
      const u=(j+.229)/n,w=(j+.756)/n,z=(u+w)*.5,ink=colors[ir(r*4.99)];
      m.tri(p(u),p(w),p(z,.744*h,v),ink,M.cloth);
      m.tri(p(u),p(z,.744*h,v),p(u,h,v),ink,M.cloth);
      m.tri(p(w,h*.92,v),p(z,.744*h,v),p(w),mix(ink,DARK,.071),M.cloth);
    }
  }
  function cornice(m,f,x0,x1,y,z,reach,rise,tone,second,wood0,snow,n=11){
    const p=(j,k,t=0)=>f(x0+(x1-x0)*j/n,y+reach*k,z-rise*(k+.148*sin(k*PI))+t+.116*sin(j*3.002));
    for(let j=0;j<n;j++){
      const c=snow?'#d8dad1':j%2?tone:second;
      for(let k=0;k<4;k++)m.quad(p(j,k/4),p(j+1,k/4),p(j+1,(k+1)/4),p(j,(k+1)/4),mix(c,DARK,.014*k),snow?M.snow:M.cloth);
      // 柔软的弧边在接缝处略上提，折痕向布面收口，留出下方晾晒架的空隙。
      const l=p(j,1,-.384),r=p(j+1,1,-.384),mid=p(j+.51,1.012,-.583);
      m.quad(p(j,1),p(j+1,1),r,l,c,M.cloth);
      m.tri(l,p(j+.176,1.006,-.521),mid,c,M.cloth);
      m.tri(l,mid,r,c,M.cloth);
      m.tri(mid,p(j+.829,1.007,-.506),r,mix(c,DARK,.022),M.cloth);
      m.quad(p(j,1.012,-.332),p(j,1.012,-.369),p(j+1,1.012,-.369),p(j+1,1.012,-.332),SAND,M.cloth);
    }
    for(const k of [0,n])m.stem(p(k,0,-.51*rise),p(k,1),.043,.049,wood0,M.plank,5);
  }
  // 高出两翼的一跨挡住外海斜雨，檩下长窗给秤台透光。中柱接在通道两边，
  // 挑出的帆蓬有自己的拉杆和张紧边；前端遮住晾鱼的吊杆，后缘避开背风墙。
  function fishHall(m,s,snow){
    const {pt:f,w,d}=s,oak=wood[0],bay=frontage[0],rise=15.318,top=18.995,ridge=-.294;
    const back=-d-.451,front=d+1.256,tie=12.158;
    const dark='#51433a',honey='#96674c',tarp=M.cloth;
    const post=(x,y,z,Z,t=.071)=>box(m,f,x-t,y-t,z,x+t,y+t,Z,oak,M.plank);
    const mast=(side,u,h=0)=>[ridge+(side*(bay+.335)-ridge)*u,top-u*(top-rise)-.226*sin(PI*u)+h];
    for(const side of [-1,1]){
      const x=bay*side,sun=side<0,shade=sun?'#506e68':'#9b5843';
      // 两道水平方梁压住窄直棂。屋檐向两外侧落水，内侧的熟桐油帆布沿横木压边。
      for(const z of [14.093,15.47])box(m,f,x-.079,back,z,x+.079,front,z+.236,dark,M.plank);
      for(let j=0;j<4;j++){
        const y=(j/3-.5)*2*d;
        post(x,y,11.918,15.735,.091);
        timber(m,f,x,y-.051,13.976,side*(bay+1.625),y-.051,tie,.141,.109,honey);
        timber(m,f,x,y-.059,15.664,ridge,y-.059,top-.212,.161,.124,oak);
      }
      const roof=(a,y,z=0)=>{
        const [u,h]=mast(side,a,z);
        return f(u,y,h);
      };
      for(let i=0;i<5;i++){
        const a=i/5,b=(i+1)/5,ca=snow?'#e2e2cf':'#535b52';
        for(let j=0;j<8;j++){
          const p=back+(front-back)*j/8,q=p+(front-back)/8;
          m.quad(roof(a,p),roof(b,p,.084),roof(b,q,.084),roof(a,q),mix(ca,'#9c9076',random(i+81,j)*.142),snow?M.snow:M.plaster);
        }
        m.quad(roof(b,front,.084),roof(b,back,.084),roof(b,back,-.132),roof(b,front,-.132),dark,M.plank);
        m.quad(roof(a,front,-.116),roof(a,back,-.116),roof(b,back,-.116),roof(b,front,-.116),mix(honey,dark,.591),M.plank);
        for(const end of [back,front])
          m.quad(roof(a,end,.033),roof(b,end,.084),roof(b,end,-.337),roof(a,end,-.337),mix(oak,honey,.43),M.plank);
      }
      // 阴面保留靛灰，晒架一边补过两幅茜草染的旧帆。布的缝线顺排水的方向。
      const tip=w+.517;
      const point=(u,j,dz=0)=>f(side*(bay+(tip-bay)*u),back+(front-back)*j/10,
        14.225-1.745*u-.485*sin(u*PI)-.116*sin(j*PI*.3)**2+dz);
      const edge=(i,j,t)=>point(i,j,t-.309);
      for(let i=0;i<10;i++){
        const c=snow?'#dbe1d4':mix(shade,PEARL,i===(sun?7:4)?.534:.066+.067*random(i,side));
        for(let j=0;j<4;j++){
          const a=j/4,b=(j+1)/4;
          m.quad(point(a,i),point(b,i),point(b,i+1),point(a,i+1),c,snow?M.snow:tarp);
        }
        m.quad(point(1,i),point(1,i+1),edge(1,i+1,-.081),edge(1,i,-.081),mix(c,oak,.159),tarp);
        m.quad(edge(1,i,-.084),edge(1,i+1,-.084),edge(1,i+1,-.172),edge(1,i,-.172),SAND,tarp);
      }
      for(const y of [back,front]){
        const j=y===back?0:10;
        for(let k=0;k<4;k++){
          const a=k/4,b=(k+1)/4;
          const p=(t,o)=>point(t,j,-o);
          m.quad(p(a,0),p(b,0),p(b,.559),p(a,.559),mix(shade,oak,.142),tarp);
          m.quad(p(a,.559),p(b,.559),p(b,.648),p(a,.648),PEARL,tarp);
          m.stem(p(a,.125),p(b,.125),.043,.043,oak,M.plank,5);
        }
      }
      for(const X of [x,side*w]){
        const g=frame(f,X,d,0,-PI/2),h=abs(X)===w?12.182:14.082;
        box(m,g,-.15,-.065,h-.197,1.31,.065,h+.045,oak,M.plank);
        timber(m,g,0,-.058,h-1.962,1.176,-.058,h-.158,.116,.116,honey);
      }
    }
    box(m,f,ridge-.09,back-.073,top-.359,ridge+.09,front+.123,top+.038,oak,M.plank);
    for(const y of [-d,d]){
      box(m,f,-bay-.071,y-.11,15.378,bay+.071,y+.1,15.629,oak,M.plank);
      post(ridge,y,tie,top-.173,.082);
      for(const k of [-1,1]){
        timber(m,f,ridge,y-.05,12.212,bay*k,y-.05,15.441,.117,.106,honey);
        const x=k*(bay+.02);
        m.tri(f(x,y,15.51),f(ridge,y,15.51),f(ridge,y,top-.139),mix('#788d77',oak,.217),M.plaster);
      }
    }
    // 临背街的高窗留下三道窄亮。墙顶压水板的末沿朝外，檩条承接直棂。
    const y=-d+.075;
    for(const x of [-w*.705,-bay,bay,w*.705]){
      box(m,f,x-.062,y-.113,10.589,x+.062,y+.111,11.922,oak,M.plank);
    }
    for(let j=0;j<3;j++){
      const h=10.572+j*.436;
      m.quad(f(-w,y-.286,h),f(w,y-.286,h),f(w,y+.072,h+.374),f(-w,y+.072,h+.374),
        mix('#628174',oak,.273+j*.104),M.plank);
      quad(m,f,-w,y-.286,h-.089,w,y-.286,h,'#5f5043',M.plank);
    }
    // 铜鱼风向标，支点穿过屋脊，鱼尾在城门方向能读出分叉。
    const g=frame(f,ridge,d+.596,0,.384),h=20.391;
    spire(m,g,0,0,top-.143,h+.369,.048,.032,BRASS,M.metal,6);
    const fish=[[-.97,.021],[-.516,.514],[.093,.654],[.712,0],[.087,-.488],[-.586,-.331]];
    for(let j=0;j<fish.length;j++){
      const p=i=>g(fish[i][0],0,h+fish[i][1]);
      m.tri(g(-.126,.023,h+.061),p(j),p((j+1)%fish.length),j<3?'#be965e':'#866445',M.metal);
    }
    for(const k of [-1,1])m.tri(g(.468,0,h+.08*k),g(.998,0,h+.614*k),g(.81,0,h),'#9c7042',M.metal);
  }
  // 比安卡的外祖父用过的船徽。铜皮包在刻出的厚木上，鳃、鳍、鱼腹都有自己的走向。
  function redMullet(m,s){
    const {pt:f,d}=s,x=-2.888,y=d+.146,z=9.11;
    const p=(u,h,b=0)=>f(x+u,y+b,z+h),rim='#b28051';
    const outline=[[-.708,.04],[-.404,.619],[.027,.815],[.441,.737],[.758,.49],[.976,.077],
      [.763,-.204],[.412,-.592],[-.089,-.633],[-.465,-.428]];
    const ring=(j,b)=>p(...outline[j%outline.length],b);
    for(let i=0;i<outline.length;i++){
      const a=ring(i,.047),b=ring(i+1,.047),c=ring(i+1,-.057),d=ring(i,-.057);
      m.quad(a,b,c,d,rim,M.plank);
      const hue=i<4?'#ae4026':i<6?'#c85533':i<9?'#d77547':'#ac4937';
      m.tri(a,b,p(.106,.063,.126),hue,M.plank);
      m.tri(c,d,p(.013,.05,-.092),mix(hue,DARK,.14),M.plank);
    }
    for(const side of [-1,1]){
      const t=side>0?1:.75;
      m.tri(p(-.505,0),p(-1.155,t*side),p(-1.037,.013),'#ad4d39',M.plank);
      m.tri(p(-.545,.015),p(-1.065,.018),p(-1.112,.245*side),'#ecae62',M.plank);
    }
    m.tri(p(-.432,.408),p(-.165,1.359),p(.198,.738),'#a64831',M.plank);
    m.tri(p(.299,-.039,.123),p(-.151,-.679,.112),p(-.223,-.342,.117),'#e49754',M.plank);
    m.tri(p(.394,.711,.067),p(.252,-.188,.119),p(.554,-.518,.084),'#f2b76c',M.plank);
    disc(m,f,x+.642,y+.103,z+.218,.112,.281,PEARL,M.flat,11);
    disc(m,f,x+.663,y+.112,z+.263,.068,.162,DARK,M.flat,9);
    for(const u of [-.437,.505]){
      tube(m,f,[x+u,y,z+.413],[x+u,y,11.812],.025,.025,SAND,M.bark,5);
      disc(m,f,x+u,y+.085,z+.444,.049,.118,BRASS,M.metal,7);
    }
  }
  // 舷边旧花箱。托铁的斜腿压住外柱，木架与实墙一个批次，枝叶才在走近时展开。
  function wharfBox(m,s,detail,winter){
    const pier=s.id==='pier',w=pier?.681:.475,oak=wood[pier?4:0];
    const x=pier?2.977:s.w-.186,z=pier?2.76:4.771,y=s.d+(pier?.321:.098);
    const f=frame(s.pt,x,y,z),h=.706;
    if(!detail){
      box(m,f,-w,0,0,w,.396,h,oak,M.plank,'#634937');
      box(m,f,-w-.017,-.003,.511,w+.017,.432,h+.064,pier?'#845439':'#536d5a',M.plank,
        winter?'#dbe0d6':'#a47c51',winter?M.snow:M.plank);
      for(const k of [-1,1]){
        const a=k*w*.79,b=pier?a:.186+.042*k;
        tube(m,f,[b,pier?-.299:0,-.699],[a,.252,.007],.041,.037,STEEL,M.metal,5);
        quad(m,f,a-.041,.439,.022,a+.041,.439,.802,BRASS,M.metal);
      }
      return;
    }
    const old=m.sway;
    // 常绿海茴香与长春藤。土层和茎基相接，冬季便不再反复挂花。
    patch(m,f,-w+.05,.047,w-.041,.37,h+.071,winter?'#cdd2bd':'#645145',winter?M.snow:M.plaster);
    m.sway=.015;
    for(let j=0;j<7;j++){
      const a=(j/6-.5)*w*1.718,b=.114+.192*random(j,x),c=mix('#38604e',winter?'#a39669':'#99a04c',random(306,j));
      const h0=.772,L=(.568+.718*random(j,x+9))*(winter?.632:1);
      const end=f(a+.033,b,h0+L);
      m.stem(f(a,b,h0),end,.013,.01,c,M.bark,3);
      for(let q=0;q<(winter?4:6);q++){
        const f0=q/7,t=.29+.105*sin(j*4.137+q);
        leaflet(m,f(a+.033*f0,b,h0+L*f0),j*.273+q*2.394,t,t*.341,.321-.036*q,c,.32,.091);
      }
      if(!winter&&j%3===1)florets(m,end,j,.109,pier?'#dfbd6c':'#e9e2bb');
    }
    for(const side of [-1,1]){
      const start=w*side*(pier?.623:.591);
      const p=t=>[start+.116*sin(12.717*t+x)*t,.31+.236*min(1,7*t),h+.076+.236*sin(PI*min(1,6*t))-(side>0?1.704:1.227)*t*t];
      for(let n=0;n<11;n++){
        const q=p(n/11),b=p((n+1)/11);
        m.stem(f(...q),f(...b),.012,.011,'#5d6738',M.bark,3);
        if(n>1)vineLeaf(m,f,...q,n%2?-1:1,.213+random(n,49)*.09,n<6?.127:-.551,
          winter?'#697354':n%3?'#566e49':'#849f60',true);
      }
    }
    m.sway=old;
  }
  function market(m,s,o){
    const {pt:f,w,d}=s,i=0,oak=wood[i];
    hall(m,s,12.382,{open:true,deck:true});
    signFrame(m,s,11.826);
    jamb(m,f,0,-d,12.611,oak,.134);
    fishHall(m,s,o.snow);
    redMullet(m,s);
    wharfBox(m,s,false,o.snow||o.season==='winter');
    for(const k of [-1,1]){
      const side=frame(f,k*w,.026,0,-k*PI/2);
      for(const r of [-1,1]){
        timber(m,side,d*r,0,8.761,(d-1.32)*r,0,11.994,.167,.166,oak);
        arch(m,side,r*d*.5,.08,9.406,d*.5-.131,2.41,.121,.157,oak,M.plank,9);
      }
      // 靠海一边的木栏与货架相接，筐底不再悬出木台。
      if(k<0){
        box(m,side,-d+.139,-.047,.433,d-.137,.057,.763,oak,M.plank);
        box(m,side,-d+.158,-.063,2.37,d-.137,.078,2.667,mix(oak,TEAL,.257),M.plank);
      }
      if(k<0)bunting(m,f,[-w,d,11.637],[-w,-d,11.637],.923,11,2);
    }
  }
  // 烤房与磨面塔相接。石塔绕开烟道和门前动线，风车转面顺着峡谷风向朝向入镇道。
  const mill=s=>frame(s.pt,-2.218,-2.104,0,.86);
  // 用麻绳束起晾晒的麦子，穗轴、两侧小穗和短芒共用一条茎。
  function wheat(m,f,x,y,z,factor,drop=false,close=false){
    const g=(u,v,h)=>f(x+u*factor,y+v*factor,z+h*factor*(drop?-1:1));
    // 远看是实心的穗轴。近处靠在穗轴上的小穗分两列，短芒、浅色接缝跟着各自穗粒转。
    for(let j=0;j<5;j++){
      const a=j*2.399+.561*z,L=1.031+.463*random(j+x,y+z);
      const u=cos(a)*(.116+.026*j),v=sin(a)*.156;
      const tilt=.742*sin(2.174*j+y+z),dx=cos(tilt),dy=sin(tilt);
      const P=(t,r=0,d=0)=>g(u*t+r*dx-d*dy+.035*t*t,v*t+d*dx+r*dy,t*L);
      const c=mix('#bc8340','#ecbd75',random(x,j+z)),tip=mix(c,'#fff1bb',.623);
      if(!close){
        m.stem(P(-.16),P(.689),.011*factor,.009*factor,mix(c,WALNUT,.38),M.flat,3);
        const p=P(.515),top=P(1.197),b=P(.781);
        const amber=mix(c,'#9d6533',.221),rim=i=>[.031*cos(i*PI*.5),.0265*sin(i*PI*.5)*(drop?-1:1)];
        const near=i=>P(.718,...rim(i)),far=i=>P(.976,...rim(i));
        for(let i=0;i<4;i++){
          m.tri(p,near(i+1),near(i),amber,M.flat);
          m.quad(near(i),near(i+1),far(i+1),far(i),mix(c,tip,.254),M.flat);
          m.tri(far(i),far(i+1),top,tip,M.flat);
        }
        for(const side of [-1,1])m.tri(b,P(.942,.01*side),P(1.339+.116*sin(j*x),.038*side),tip,M.flat);
      }else{
        // 一粒麦子有靠穗轴的凹面、向外鼓的麸皮和略浅的尖嘴。肩部在光里连成弧，
        // 不让整束麦子看成一排暗色三角片。朝下的几束连同芒和覆瓦方向一起翻转。
        const basis=(u,v,h)=>{
          const o=P(.67),a=P(.67+h*.091,u*.042,v*.042);
          return norm(a[0]-o[0],a[1]-o[1],.4081*(a[2]-o[2]));
        };
        const N=[-1,1].map(r=>[
          basis(-r*.309,0,-1),basis(r,.135,-.13),basis(r*.621,0,.7),basis(-r*.773,.101,.382),
          basis(r*.041,1,.017),basis(r*.107,-1,.052)]);
        for(let i=0;i<6;i++){
          const k=.541+i*.085,s=i%2?-1:1,r=s*(.061+.007*sin(a+i))*(1-.31*(i/5)**3);
          const p=P(k),q=P(k+.229,r*.792,.006),tip0=P(k+.139,r*.98,.004),fold=P(k+.139,r*.192,.003);
          const e=P(k+.121,r*.578,.025),l=P(k+.121,r*.57,-.024);
          const spice=mix(c,tip,.211+.172*sin(i+j)),edge=mix(c,tip,.629);
          const pts=[p,tip0,q,fold,e,l],ns=N[i%2],cs=[c,spice,tip,edge,edge,spice];
          const side=(a,b,d)=>{
            const n=unitCross(pts[a],pts[b],pts[a],pts[d]),v=ns[d];
            if(n[0]*v[0]+n[1]*v[1]+n[2]*v[2]<0)[a,b]=[b,a];
            m.triN(pts[a],pts[b],pts[d],ns[a],ns[b],ns[d],cs[a],cs[b],cs[d],M.flat);
          };
          for(let g=0;g<4;g++){side(g,(g+1)%4,4);side(g,(g+1)%4,5);}
          if(i>2)m.tri(P(k+.164,r*.895,.003),q,P(k+.347,r*1.158,.013),tip,M.flat);
        }
      }
    }
    if(!close){
      const low=g(0,0,drop?.271:.039),high=g(0,0,drop?.153:.184);
      m.cyl(...low,high[2],.079*factor,.067*factor,'#956344',M.cloth,7);
    }
  }
  function jug(m,f,x,y,z,h,c){
    const g=(u,v,H)=>f(x+u*h,y+v*h,z+H*h);
    turn(m,g,0,0,0,[[0,.191],[.117,.22],[.621,.314],[.918,.29],[1.246,.154],[1.404,.143],[1.43,.18],[1.55,.177],[1.566,.114],[1.221,.103]],j=>
      j===5||j===7?mix(c,IVORY,.349):j>7?mix(c,DARK,.576):c,M.plaster,10);
    for(const k of [-1,1]){
      strip(m,g,[[k*.126,0,1.263],[k*.296,0,1.348],[k*.348,0,1.061],[k*.276,0,.793]],.031*h,c,M.plaster,5);
    }
    // 还没干透的釉面向瓶腹流下，收在深色的窑变处。
    for(let j=0;j<10;j++){
      const p=(k,H,r)=>g(r*cos(TAU*k/10),r*sin(TAU*k/10),H);
      m.quad(p(j,.841,.311),p(j+1,.841,.311),p(j+1,.947,.295),p(j,.947,.295),mix(PEARL,c,.341),M.plaster);
      m.tri(p(j,.857,.307),p(j+.571,.567+.213*random(j,x),.317),p(j+.822,.857,.307),mix(PEARL,c,.38),M.plaster);
    }
  }
  function bakePorch(m,{pt:f,d,w,z},snow){
    const center=(w+1.17)*.5;
    for(const side of [-1,1]){
      const x=side*center;
      box(m,f,x-1.247,d+.151,.197,x+1.247,d+.199,2.329,'#b58061',M.plaster);
      rainmarks(m,f,x,d+.237,2.346,1.142,2.604,'#bb8a6a',side);
      for(let j=0;j<8;j++){
        const a=x+(j/4-1)*1.238;
        const p=(t,h)=>f(a+t*.309,d+.244,h);
        m.quad(p(.023,.074),p(.985,.074),p(.932,.376+.23*random(side,j)),p(.037,.423),mix('#765640','#a8876b',random(j,side)),M.stone);
      }
      const g=frame(f,x,d+.426,0);
      tube(m,g,[-.947,0,8.446],[.9,0,8.446],.041,.041,WALNUT,M.plank,6);
      for(const k of [-1,1])tube(m,g,[k*.856,-.046,9.123],[k*.856,0,8.438],.016,.016,STEEL,M.metal,4);
      for(const j of [-1,0,1]){
        const h=7.836+.414*random(j,side);
        tube(m,g,[j*.478,0,8.477],[j*.478,.053,h],.017,.019,SAND,M.bark,4);
        wheat(m,g,j*.478,.053,h,.794+.279*random(j,side),true);
      }
      if(side===-1){
        trough(m,f,x,d+.25,1.879,.86,5,snow,true);
        continue;
      }
      // 门前石沿在台阶外，与地势之间用同一块砌石补齐。
      const edge=d+.691,low=min(.021,floor(...shelf(x-.874))-z-.124,floor(...shelf(x+.843))-z-.124);
      function shelf(x){return f(x,edge).slice(0,2);}
      box(m,f,x-.919,d+.154,min(-.431,low),x+.927,edge,.188,mix(lime[1],WALNUT,.34),M.stone);
      jug(m,f,x-.413,d+.42,.191,.783,'#64817a');
      jug(m,f,x+.321,d+.359,.191,1.139,'#b27049');
      wheat(m,f,x+.321,d+.359,1.856,.992);
    }
  }
  // 一幅靛蓝和一条茜草色的染样跨过挑廊栏杆。布面有反卷的边和短穗。
  function dryingCloth(m,f,x,y,z,width,length,tone,seed){
    const p=(t,v)=>{
      const u=t*2-1;
      const h=v<0?.038:Math.max(0,v)*length*(1-.047*u*u)+.039*cos(9.71*t);
      return f(x+width*u,y+(v<0?-.112:.127)+.054*sin(t*19.672+seed)+.071*v*v,z-h);
    };
    const hem=[[-.09,0],[0,.122],[.122,.756],[.756,.793],[.793,.891],[.891,.929],[.929,1]];
    for(let j=0;j<9;j++){
      const a=j/9,b=(j+1)/9;
      for(const [v,w] of hem){
        const c=v===.756||v===.891||v===.793&&j%2?SAND:tone;
        m.quad(p(a,v),p(b,v),p(b,w),p(a,w),mix(c,DARK,.086+.076*sin(j*2.21)),M.cloth);
      }
      m.tri(p(a,1),p(a+.032,1.061),p(a+.061,1),mix(tone,PEARL,.266),M.cloth);
    }
    for(const k of [-1,1])box(m,f,x+k*.68*width-.026,y-.128,z-.224,x+k*.68*width+.026,y+.188,z+.087,'#ba925d',M.plank);
  }
  function bakery(m,s,o){
    const {pt:f,w,d}=s,i=1,c=wood[i],g=mill(s);
    hall(m,s,12.262);
    signFrame(m,s,11.986);
    arch(m,f,0,d+.221,8.123,1.312,2.003,.216,.427,mix(lime[i],WALNUT,.32),M.stone,12);
    for(const k of [-1,1]){
      cornice(m,f,k*1.557,k*(w-.025),d+.145,9.249,.978,1.042,'#a05638','#ceb286',c,o.snow,7);
      pendant(m,f,k*1.922,d+.516,10.988,.781,.922);
      espalier(m,frame(f,0,d+.17),k*(w-.148),k,2+k,!o.snow,true);
    }
    bakePorch(m,s,o.snow);
    slateRoof(m,f,w,d,12.337,8.316,tiles[i],c,i,.326,o.snow);
    for(const k of [-1,1])chimney(m,f,2.317+.568*k,-d+.526,11.958,k<0?22.809:24.825,k<0?'#905d4c':'#a47158');
    // 磨坊上层承在两道横过高窗的枋木上。弧形托石由外墙以内逐层放大，
    // 第一圈落到墙的上沿，最远一圈始终压在窗外两只斜撑的头上。
    for(const side of [0,1]){
      const t=side?frame(f,-2.218,-d,0,PI):frame(f,-w,-2.104,0,PI*.5);
      // 左侧窗的局部横轴与墙面同向。构件在门楣以上，窗扇开合和从里侧望出去都不受影响。
      const left=side?-1.022:-1.848;
      box(m,t,left,.039,9.764,1.848,.232,10.181,c,M.plank);
      box(m,t,-1.701,-.138,11.579,1.701,.636,12.148,DARK,M.plank);
      box(m,t,-1.486,-.119,12.041,1.486,.337,12.661,'#8e735c',M.stone);
      // 由长方形墙头逐层转成圆塔。垫石跨过屋檐和塔脚之间的缺口，两侧外收，
      // 后墙的撑木让开采光气窗，窗内仰看也不会看见半根木头从玻璃上穿过。
      for(let j=0;j<5;j++){
        const a=(j-2)*.554,h=j===0||j===4?12.776:j===2?13.474:13.233;
        const b=.584-.073*abs(j-2),r=.273;
        const tint=['#ae9071','#907660','#a18367','#aa896e','#93785f'][j];
        box(m,t,a-r,.014,12.082,a+r,b,h,tint,M.stone);
        box(m,t,a-r-.011,b-.136,h-.247,a+r+.011,b+.045,h+.056,'#c1a17e',M.stone);
      }
      for(const k of [-1,1]){
        const x=side&&k<0?-.827:k*1.13;
        const a=frame(t,x,.081,0,PI*.5);
        timber(m,a,-.094,-.028,9.812,.531,-.028,11.692,.198,.131,c);
        box(m,t,x-.137,.107,11.243,x+.137,.713,11.831,c,M.plank);
        box(m,t,x-.184,.563,11.396,x+.184,.691,11.768,'#77614d',M.metal);
      }
    }
    const rings=[[0,1.936],[.774,2.138],[1.139,2.286],[1.795,2.596],[2.043,2.583],
      [2.227,2.497],[4.422,2.494],[7.237,2.341],[7.543,2.44],[8.134,2.389],
      [9.276,2.224],[13.837,1.847],[14.332,1.818],[14.461,1.963],[16.618,1.969],[16.865,2.016]];
    turn(m,g,0,0,11.969,rings,a=>a<4?['#76604b','#9c8061','#b8a17e','#867059'][a]:
      a===7||a===8||a>11?c:lime[i],M.plaster,20);
    // 低处的砖沿塔座分圈错缝。以磨塔的斜向为准固定在塔身上，不把贴近屋脊的阴面漂在空中。
    for(let k=6;k<15;k++){
      const at=(p,r,z)=>g(r*cos(p*TAU/20),r*sin(p*TAU/20),z);
      const block=(p,h)=>at(p,2.515-.003*(h-14),h);
      const a=at(k,2.134,12.76),b=at(k+1,2.134,12.76),u=at(k+1,2.616,13.781),v=at(k,2.616,13.781);
      m.quad(a,b,u,v,k%3?'#9e886c':'#ae9479',M.stone);
      for(let j=0;j<3;j++){
        if(random(k,12+j)<.276)continue;
        const z=14.245+.663*j,l=k+.018+.388*(j%2),r=l+.791;
        const color=mix(lime[i],j%2?'#845341':'#ae8b6b',.295+.197*random(k,j));
        m.quad(block(l,z),block(r,z+.068),block(r,z+.587),block(l,z+.577),color,M.plaster);
      }
    }
    for(let k=0;k<15;k++){
      const h=frame(g,0,0,0,TAU*k/15);
      box(m,h,-.078,1.974,19.185,.078,2.163,23.548,c,M.plank);
      box(m,h,-.103,1.799,23.215,.103,1.981,28.652,c,M.plank);
      if(k%3!==1)continue;
      for(const [r,t,z] of [[2.328,20.227,22.348],[1.987,24.59,27.113]]){
        quad(m,h,-.302,r,t,.302,r,z,'#453e37');
        box(m,h,-.392,r-.203,t-.136,.392,r+.074,t+.082,SAND,M.stone);
        arch(m,h,0,r+.083,z,.311,.621,.092,.17,SAND,M.stone,7);
        quad(m,h,-.022,r+.01,t,.022,r+.01,z,c,M.plank);
      }
    }
    balcony(m,g,0,0,23.183,2.526,1,15);
    crowning(m,g,0,0,28.653,2.57,7.047,'#924832',o.snow,16);
    tube(m,g,[0,.719,27.343],[0,3.213,27.343],.336,.195,c,M.plank,9);
    // 烤房后方的柴棚只占实墙。错开堆放的劈柴由棚脚与地基支撑。
    const b=frame(f,0,-d,0,PI);
    for(const side of [-1,1]){
      jamb(m,b,side*2.94,.457,7.319,c,.127);
      // 劈柴沿平整的劈面相互托住，逐层累加厚度，不让每一条圆木悬在一起。
      for(let k=0;k<5;k++){
        const x=side*(.301+.551*k);let z=.04;
        for(let n=0;n<4-(k===4?1:0);n++){
          const v=7*k+n+81*side,h=.811+.386*random(v,71),w=.241+.024*random(v,1);
          const end=.758+.147*random(v,4),y0=.177*random(v,3)+.05,shift=.071*random(v,15)-.036;
          const pt=(u,a,f=0)=>b(x+w*u+shift*(1-f),end+(y0-end)*f,z+h*a);
          const p=[[-.712,0],[.619,0],[1,.184],[.894,.689],[.422,1],[-.397,1],[-1,.557]];
          const tint=mix('#714631','#936447',random(v,2)),yellow=mix('#a87850','#d7a66c',random(v,36));
          const heart=pt(.197*side,.384);
          for(let j=0;j<p.length;j++){
            const l=p[j],r=p[(j+1)%p.length],A=pt(...l),B=pt(...r);
            const core=q=>pt(q[0]*.79,.406+(q[1]-.406)*.831,-.003);
            m.quad(A,B,pt(...r,1),pt(...l,1),j===0?yellow:tint,M.bark);
            m.quad(A,core(l),core(r),B,mix(tint,yellow,.21),M.bark);
            m.tri(core(l),heart,core(r),j===4?mix(yellow,tint,.13):yellow,M.plaster);
          }
          if(n!==0)m.tri(pt(.146,.374,-.018),pt(.472,.932,-.018),pt(.428,.91,-.018),WALNUT);
          z+=h;
        }
      }
    }
    plinth(m,frame(b,0,.481),3.055,.467,.039,SLATE);
    patch(m,b,-3.055,.021,3.055,.948,.04,SLATE,M.plaster);
    cornice(m,b,-3.219,3.219,.031,8.476,1.226,1.77,'#8f533d','#905940',c,o.snow,14);
  }
  function vanes(m,t){
    const f=mill(sites[1]),a=t*.156+.876;
    const p=(u,v,z=0)=>f(u,3.412+v,27.343+z*HZ);
    for(let j=0;j<4;j++){
      const b=a+PI*.5*j,x=cos(b),z=sin(b);
      const v=(d,w,g=0)=>p(d*x-w*z,.16*w+g,d*z+w*x);
      m.stem(v(.051,0),v(4.906,0),.106,.073,wood[1],M.plank,5);
      m.stem(v(1.158,-.713),v(4.83,-.889),.035,.042,WALNUT,M.plank,4);
      for(let k=0;k<9;k++){
        const d=1.185+k*.452,w=-.713-.022*k;
        m.stem(v(d,.103),v(d,w-.087),.041,.033,WALNUT,M.plank,4);
        if(k===8||k<1)continue;
        const q=d+.452,col=k===6?'#a7583a':k===7?'#d1ad79':k%2?'#e2cea3':'#ecd7b2';
        m.quad(v(d,-.038,-.042),v(d,w,-.047),v(q,w-.022,-.038),v(q,-.038,-.041),col,M.cloth);
        m.quad(v(d,-.029,.042),v(q,-.029,.042),v(q,w-.022,.049),v(d,w,.047),col,M.cloth);
      }
    }
    tube(m,f,[0,3.112,27.343],[0,3.683,27.343],.299,.276,wood[1],M.plank,9);
    disc(m,f,0,3.69,27.343,.193,.461,BRASS,M.metal,10);
  }
  // 百合种子行靠海的一坡用落水釉瓦给苗袋遮阴。向谷的一坡旧桅木撑高，
  // 顶上抬起一道真正开合的采风窗。屋面的每一道分缝都落到梁或压条上。
  const lilyRoof={half:1.447,eave:10.681,high:19.236,low:15.793,bow:.731,tint:'#4e706a'};
  function seedRoof(m,s,o){
    const {pt:f,w,d}=s,{half,eave,high,low,tint,bow}=lilyRoof;
    const rear=d+.296,rim=w+.382,oak=wood[2],salt='#759284',snow=!!o.snow||o.season==='winter';
    const level=(k,t)=>eave+(low-eave)*t-bow*4*t*(1-t);
    const start=k=>k*rim;
    const p=(k,t,y,h=0)=>f(start(k)+(k*half-start(k))*t,y,level(k,t)+h);
    const brace=(k,Y,a,b,size,dep,c=oak)=>timber(m,f,start(k)+(k*half-start(k))*a,Y,level(k,a),
      start(k)+(k*half-start(k))*b,Y,level(k,b),size,dep,c);
    for(const k of [-1,1]){
      // 分段斜梁和挑出的椽尾。脊脚向内折回，玻璃边缘收进防水条。
      const n=4,x=k*half;
      for(let i=0;i<=4;i++){
        const y=rear*(i*.5-1),skin=i===0||i===4;
        for(let j=0;j<n;j++){
          const a=j/n,b=(j+1)/n;
          brace(k,y-(skin?.111:.076),a,b,skin?.422:.259,skin?.222:.152);
          if(skin){
            const q=(t,h)=>f(start(k)+(k*half-start(k))*t,y-(i===4?1:-1)*.016,h);
            const base=10.509;
            m.quad(q(a,base),q(b,base),q(b,level(k,b)),q(a,level(k,a)),
              k<0?'#6d938a':j===0?'#b9ab87':'#9caf96',k>0&&j===0?M.plaster:M.glass);
          }
        }
        if(i!==0&&i!==4){
          // 桅木肋弓落在托梁上，底端重新开榫，不能把斜顶悬在横梁上方。
          box(m,f,-w,y-.074,10.399,w,y+.079,10.725,oak,M.plank);
          for(const a of [.263,.738]){
            const xx=start(k)+(k*half-start(k))*a;
            timber(m,f,xx,y-.064,10.538,xx,y-.064,level(k,a),.183,.128,tint);
          }
        }
      }
      for(let j=0;j<n;j++){
        const a=j/n,b=(j+1)/n;
        const material=k<0?M.glass:snow?M.snow:M.tile;
        for(let i=0;i<8;i++){
          const y=rear*(i*.25-1),t=y+rear*.25;
          let color=k<0?mix('#618784','#b4bda5',.49*random(j,i)):
            snow?mix('#b6c3c4','#e0e2d8',random(j,i)):mix('#45685e','#709187',random(j,i));
          const c=k<0&&snow&&j===0?M.snow:material;
          if(c===M.snow&&k<0)color='#c0cfcb';
          const h=0;
          if(k<0)m.quad(p(k,a,y,h),p(k,a,t,h),p(k,b,t,h),p(k,b,y,h),color,c);
          if(k<0){
            if(i%2===1)m.stem(p(k,a,y,.052),p(k,b,y,.052),.025,.028,tint,M.metal,4);
          }else{
            // 釉瓦顺坡搭接，咬合边在滴水处外翻。
            const a0=p(k,a,y,.124),b0=p(k,a,t,.124);
            m.quad(a0,p(k,b,y,.029),p(k,b,t,.029),b0,color,c);
            m.quad(a0,b0,p(k,a,t,-.044),p(k,a,y,-.044),mix(color,SLATE,.436),M.tile);
            m.quad(a0,p(k,b,y,.029),p(k,b,y-.027,.021),p(k,a,y-.027,.114),salt,M.metal);
          }
        }
        if(j>0)m.stem(p(k,a,-rear,.061),p(k,a,rear,.061),.035,.037,tint,M.metal,5);
      }
      const H=low;
      box(m,f,x-.134,-rear-.164,H-.236,x+.134,rear+.164,H+.143,oak,M.plank);
      box(m,f,x-.179,-rear-.248,H+.093,x+.176,rear+.246,H+.246,tint,M.metal);
      // 外侧弯板和内侧半管共用一条有坡度的檐槽，后端透过弯管落到台盆。
      const trough=(y,r,h)=>f(k*(rim+r),y,10.372+h+.201*y/rear);
      const curve=[[-.15,.175],[-.083,-.209],[.081,-.223],[.192,.245]];
      for(let j=0;j<3;j++)m.quad(trough(-rear,...curve[j]),trough(rear,...curve[j]),
        trough(rear,...curve[j+1]),trough(-rear,...curve[j+1]),j===1?tint:salt,M.metal);
      for(const dir of [-1,1]){
        const y=dir*rear;
        box(m,f,k*rim-.189,y-.043,10.1+.17*dir,k*rim+.194,y+.046,10.625+.19*dir,tint,M.metal);
        // 立柱端头凹进拱带，镶铜销防榫口开裂。
        const Y=y+.123*dir;
        timber(m,f,k*(w-.169),Y,8.224,k*(w-1.473),Y,10.793,.323,.124*dir,oak);
        for(const z of [8.076,10.368])disc(m,f,k*(w-.196),Y+.132*dir,z,.059,.144,OLD_TIN,M.metal,6);
        box(m,f,x-.124,y-.114,10.569,x+.134,y+.113,H+.159,oak,M.plank);
      }
    }
    // 通长的气楼仿船脊撑起两排掀窗，屋架落在两侧短跨的柱上。
    const cap=high+3.28;
    for(let j=0;j<5;j++){
      const y=(j/2-1)*rear;
      for(const k of [-1,1]){
        const x=k*half;
        box(m,f,x-.085,y-.079,low-.089,x+.082,y+.086,high+.048,oak,M.plank);
        if(j===0||j===4){
          timber(m,f,x,y-.083,high-.046,0,y-.083,cap,.291,.177,oak);
          m.tri(f(x,y,high-.046),f(0,y,cap),f(0,y,high-.046),'#d2ba96',M.plaster);
        }
      }
    }
    for(const k of [-1,1]){
      const x=k*half;
      box(m,f,x-.111,-rear-.226,high-.231,x+.113,rear+.226,high+.056,tint,M.metal);
      const r=(j,y,h=0)=>f(k*(half+.291)*(1-j),y,
        high-.441+(cap-high+.472)*j-.217*sin(PI*j)+h+.326*Math.pow(y/(rear+.387),6));
      for(let j=0;j<3;j++)for(let n=0;n<9;n++){
        const t=j/3,b=(j+1)/3,Y=rear+.387,y=Y*(2*n/9-1),v=y+2*Y/9;
        const color=snow?mix('#b4c2c9','#dce4df',random(n,j)):mix('#436765','#648380',random(n,j));
        m.quad(r(t,y,.053),r(t,v,.053),r(b,v),r(b,y),color,snow?M.snow:M.tile);
        if(n===0||n===8||j===0)m.quad(r(t,y,.053),r(t,v,.053),r(t,v,-.169),r(t,y,-.169),oak,M.plank);
        if(n===0||n===8||j===2)m.stem(r(t,n===8?v:y,.072),r(b,n===8?v:y,.062),.041,.038,tint,M.metal,4);
      }
      for(const e of [-1,1]){
        const y=e*rear;
        quad(m,f,x,y,10.619,0,y,high-.091,'#8fab9f',M.glass);
        timber(m,f,x,y-.079,15.734,k*.472,y-.079,18.777,.196,.155,oak);
        box(m,f,x,y-.168,18.851,0,y+.162,high+.217,oak,M.plank);
      }
    }
    const g=t=>f(0,t,cap+.06+.326*Math.pow(t/(rear+.387),6));
    for(const k of [-1,1]){
      const y=k*(rear+.24);
      m.stem(g(.728*y),g(y),.093,.111,tint,M.metal,6);
      tube(m,f,[0,y,cap+.111],[0,y,cap+1.292],.054,.025,tint,M.metal,6);
      spire(m,f,0,y,cap+.684,cap+1.297,.14,.015,OXIDE,M.metal,6);
      if(k===1)for(let i=0;i<4;i++){
        const a=i*PI*.5,x=cos(a),v=sin(a);
        m.tri(f(0,y,cap+.618),f(.209*x,.209*v+y,cap+1.211),f(0,y,cap+.913),FORGE,M.metal);
      }
    }
    m.stem(g(-.728*(rear+.24)),g(.728*(rear+.24)),.102,.102,tint,M.metal,6);
    // 门上的星花窗在前梁与采风柱之间。分色花瓣用铅边隔开。
    const cx=0,y=rear+.104,z=14.985,point=(a,r,q=0)=>f(cx+r*cos(a),y+q,z+r*HZ*sin(a));
    disc(m,f,cx,y,z,1.021,1.021*HZ,'#435653',M.metal,24);
    for(let j=0;j<8;j++){
      const angle=TAU*j/8;
      const c=j%2?'#bb9b63':'#709696';
      const A=point(angle,.102,.019),B=point(angle-.289,.62,.018),D=point(angle+.289,.62,.018),E=point(angle,.879,.023);
      m.tri(A,B,E,c,M.plaster);m.tri(A,E,D,mix(c,IVORY,.311),M.plaster);
      for(const k of [-1,1])m.tri(point(angle+.294*k,.621,.02),point(angle+.379*k,.872,.024),point(angle+.451*k,.593,.028),'#a8bd9e',M.glass);
      for(let k=0;k<2;k++)m.stem(point(angle+.393*k,.99,.003),point(angle+.393*(k+1),.99,.003),.041,.047,oak,M.plank,5);
    }
    disc(m,f,cx,y+.036,z,.149,.352,SAND,M.metal,10);
    timber(m,f,cx,y-.129,10.772,cx,y-.129,21.897,.215,.087,oak);
    const x0=w-.441,y0=-d+.447;
    strip(m,f,[[rim,-rear+.162,10.112],[rim,-rear+.146,9.731],[x0,y0,9.419]],.088,tint,M.metal,7);
    strip(m,f,[[-rim,-rear+.162,10.112],[-rim,-rear+.146,9.671],[-w-.134,-d-.077,8.449],[-w-.134,-d-.077,.443]],.075,tint,M.metal,6);
  }
  function conservatory(m,s,o){
    const {pt:f,w,d}=s,i=2,oak=wood[i],c='#4e6e65',bay='#7e9c8d';
    hall(m,s,10.823,{glass:bay});signFrame(m,s,11.669);
    seedRoof(m,s,o);
    for(const k of [-1,1]){
      const j=frame(f,0,d+.189);
      const x=k*(w+1.532)*.5;
      box(m,f,1.484*k,d-.076,0,k*w,d+.057,2.398,c,M.plank);
      for(let j=0;j<4;j++){
        const u=k*(1.543+(w-1.543)*j/4),U=u+k*(w-1.543)/4;
        quad(m,f,u,d,2.398,U,d,10.881,bay,M.glass);
        box(m,f,u-.031,d-.024,2.28,u+.031,d+.045,10.893,c,M.metal);
      }
      for(const z of [2.293,5.835,8.517])box(m,f,k*1.469,d-.058,z,k*w,d+.045,z+.121,oak,M.plank);
      box(m,f,k*w-.137,d-.053,.033,k*w+.137,d+.19,11.579,c,M.plank);
      for(let t=0;t<6;t++)ivy(m,j,x+(t-2.5)*.383,.011,10.897,9+(5*t+1)%13,3+t,t%2===0&&!o.snow);
      // 门外枝条弯到日照最足的檐边。雨水共建点在檐口的两头。
      espalier(m,j,k*1.614,-k,k+4,!o.snow);
      for(let h=0;h<7;h++){
        const u=w*.787*(h/6-.5)+x;
        tube(m,f,[u,d-.154,10.546],[u,d+.792,10.023],.051,.037,oak,M.plank,5);
      }
      tube(m,f,[x-w*.422,d+.742,10.05],[x+w*.412,d+.742,10.05],.061,.056,oak,M.plank,5);
      for(let n=0;n<4;n++)ivy(m,j,x+(.5-n/3)*2.72,.606,10.123,5+n*2,n+5,!o.snow&&n===2);
    }
    arch(m,f,0,d+.184,7.863,1.433,2.531,.179,.187,oak,M.plank,12);
    bunting(m,f,[-w,-d-.191,10.55],[w,-d-.191,10.55],1.196,10,3);
  }
  // 木作坊在溪畔扩建了上下错开的两栋木构，晒布棚搭在入水一侧。
  function workshop(m,s,o){
    const {pt:f,w,d}=s,i=3,oak=wood[i];
    hall(m,s,12.257,{deck:true});
    signFrame(m,s,12.176);
    for(const k of [-1,1]){
      const x=k*(w+1.446)*.5;
      box(m,f,1.48*k,d-.154,0,k*w,d+.063,2.424,'#88623e',M.plank);
      box(m,f,1.441*k,d-.121,8.467,k*w,d+.089,11.889,lime[3]);
      for(let j=0;j<6;j++){
        const u=x+k*(j-2.5)*.413;
        const c=['#794437','#475968','#aa8155','#566353','#a28474','#56434c'][j];
        const z=6.272+.919*random(j,k);
        for(let b=0;b<5;b++){
          const p=(t,h)=>f(u+.428*(t-.5),d+.263+.049*cos(t*PI*2),h);
          const q=b*.2,r=q+.2;
          m.quad(p(q,z),p(q,9.17),p(r,9.17),p(r,z),mix(c,PEARL,b===2?.124:.034),M.cloth);
          m.quad(p(q,z+.241),p(r,z+.241),p(r,z+.292),p(q,z+.292),SAND,M.cloth);
        }
      }
      tube(m,f,[x-1.48,d+.293,9.177],[x+1.48,d+.293,9.177],.053,.059,oak,M.plank,5);
      cornice(m,f,x-1.362,x+1.362,d+.118,10.988,1.001,1.328,'#665253','#95715e',oak,o.snow,8);
    }
    // 两道脊在屋谷相交。高的一幢挑出货窗，正下方挂量布尺和木样。
    const G=upperHall(s),width=upperWidth,depth=upperDepth;
    box(m,G,-width,-depth,-.226,width,depth,7.591,lime[i]);
    for(const k of [-1,1]){
      const g=k>0?G:frame(G,0,0,0,PI);
      for(const x of [-width,width,0])box(m,g,x-.118,depth-.084,-.069,x+.118,depth+.235,7.784,oak,M.plank);
      for(const x of [-1.308,1.308]){
        quad(m,g,x-.726,depth+.036,.833,x+.726,depth+.036,5.699,'#374548');
        for(const r of [-1,1])shutter(m,g,x+.674*r,depth+.184,1.731,.421,2.931,'#845849',r,k+x,.127);
      }
      box(m,g,-width-.168,depth-.171,.043,width+.168,depth+.278,.544,oak,M.plank);
      if(k>0){
        box(m,g,-2.694,depth-.211,.521,2.777,depth+1.013,.821,oak,M.plank);
        rail(m,g,-2.633,2.651,depth+.918,.845,2.139,oak,9);
        dryingCloth(m,g,-1.677,depth+.918,3.089,.611,2.241,'#775050',0);
        dryingCloth(m,g,-.437,depth+.918,3.089,.437,1.722,'#475e67',1);
        jug(m,g,1.847,depth+.563,.828,.766,'#9e6761');
        jug(m,g,1.224,depth+.481,.828,.932,'#78856e');
        for(const x of [-2.51,2.416])tube(m,g,[x,depth+.861,.508],[x,depth+.189,-1.602],.099,.103,oak,M.plank,5);
        for(let j=0;j<4;j++)ivy(m,g,2.479-j*.214,depth+1.049,.748,7+ir(6*random(i,j)),9+j);
      }
    }
    slateRoof(m,G,width,depth,7.572,8.664,'#63514a',oak,i,.154,o.snow);
    const W=frame(f,-2.781,-.291,0,-PI/2);
    slateRoof(m,W,3.941,1.608,12.284,6.249,'#7a5b4c',oak,i,.24,o.snow);
    chimney(m,G,.962,-2.399,11.376,19.539,'#755640');
    // 轮轴插入石座，轮叶旋转时不会扫过主路和玩家的头。
    const g=frame(f,-w,1.01,0,PI/2);
    disc(m,g,0,.138,4.87,.744,1.826,SLATE,M.stone,12);
    tube(m,g,[0,-.299,4.87],[0,1.403,4.87],.212,.209,DARK,M.plank,9);
    for(const k of [-1,1])tube(m,g,[k*1.119,.06,9.476],[0,1.228,4.87],.141,.12,oak,M.plank,6);
    tube(m,g,[-2.127,.168,9.409],[2.242,.168,9.409],.123,.116,oak,M.plank,5);
  }
  function wheel(m,t){
    const f=frame(sites[3].pt,-5.11,1.01,4.87,PI/2),n=18,alpha=.227*t;
    const p=(k,r,v)=>f(r*cos(k*TAU/n+alpha),v,r*HZ*sin(k*TAU/n+alpha));
    for(let j=0;j<n;j++){
      const color=j%2?'#754a31':'#855838';
      for(const v of [-.319,.319]){
        m.quad(p(j,1.703,v),p(j,2.023,v),p(j+1,2.023,v),p(j+1,1.703,v),color,M.plank);
        m.quad(p(j,2.018,v),p(j,2.018,v-.052),p(j+1,2.018,v-.052),p(j+1,2.018,v),DARK,M.plank);
        if(j%2===0)m.stem(p(j,0,v),p(j,1.93,v),.091,.094,WALNUT,M.plank,5);
        if(v>0){
          const u=p(j,1.914,v+.026);
          m.tri(u,p(j+.07,1.821,v+.057),p(j-.07,1.821,v+.057),BRASS,M.metal);
        }
      }
      m.quad(p(j,2.159,-.388),p(j,2.159,.388),p(j+.12,1.784,.388),p(j+.12,1.784,-.388),color,M.plank);
      m.quad(p(j,1.824,-.314),p(j,1.824,.314),p(j+1,1.824,.314),p(j+1,1.824,-.314),DARK,M.plank);
    }
    disc(m,f,0,.495,0,.342,.826,BRASS,M.metal,10);
    disc(m,f,0,.513,0,.171,.422,DARK,M.plank,8);
  }
  function turret(m,f,x,y,z,r,h,col,stone,oak,n=16){
    // 八角至圆形的砌石塔身，束腰线和出挑的托石按向阳面与背阴面分层。
    const point=(k,t,dr=0)=>f(x+(r*(1-.183*t)+dr)*cos(TAU*k/n),y+(r*(1-.183*t)+dr)*sin(TAU*k/n),z+t*h);
    for(let k=0;k<n;k++){
      const color=mix(col,stone,.09+.132*random(k,x));
      m.quad(point(k,0),point(k,1),point(k+1,1),point(k+1,0),color,M.plaster);
      for(let j=0;j<5;j++){
        if(random(k,j+.487)<.418)continue;
        const t=(j+.12+.181*random(k,j))/5,u=k+.02+.169*random(j,k),v=k+.713+.237*random(k+3,j);
        m.quad(point(u,t,.047),point(v,t,.047),point(v,t+.667/h,.047),point(u,t+.667/h,.047),mix(color,stone,.27),M.plaster);
      }
    }
    for(const t of [.091,.453,.785,.972]){
      const a=r*(1-.183*t);
      spire(m,f,x,y,z+h*t-.035,z+h*t+.316,a+.091,a+.132,t>.6?oak:stone,M.plaster,n);
    }
  }
  function flag(m,f,x,y,z,r,c){
    spire(m,f,x,y,z-.856,z+3.129,.054,.033,WALNUT,M.plank,6);
    const p=(k,t)=>f(x+r*k,y+.104*sin(k*PI*2)+.023*t,z+2.952+.195*sin(k*5.591)-t*(1.357-.171*k));
    for(let j=0;j<7;j++){
      const a=j/8,b=(j+1)/8;
      const tone=mix(c,PEARL,.125*sin(j*.817)+.121);
      m.quad(p(a,0),p(b,0),p(b,1),p(a,1),tone,M.cloth);
      m.quad(p(a,.113),p(b,.113),p(b,.183),p(a,.183),SAND,M.cloth);
    }
    m.tri(p(.869,0),p(1.31,.1),p(.869,.5),c,M.cloth);
    m.tri(p(.869,.491),p(1.173,1.071),p(.869,1),c,M.cloth);
  }
  // 临海仓的阁楼开一扇旧船舷窗。斗尖骑在斜屋面上，后沿埋入正脊下的接水瓦。
  function signalDormer(m,f,oak,snow){
    const g=frame(f,1.035,3.272,0),w=.891,sill=13.354,head=15.624,peak=17.392;
    const r=.521,h=15.057;
    quad(m,g,-w,0,sill,w,0,head+.018,'#ad8663',M.plank);
    m.tri(g(-w,0,head),g(0,0,peak),g(w,0,head),'#ae8968',M.plank);
    for(const side of [-1,1]){
      const x=w*side;
      quad(m,g,x,-2.83,sill,x,0,head+.082,mix(oak,'#9f8469',.4),M.plank);
      box(m,g,x-.08,-1.094,13.476,x+.08,.126,head+.051,oak,M.plank);
      for(let k=1;k<6;k++){
        const u=k*x/6;
        quad(m,g,u-.013,.015,sill+.061,u+.013,.015,peak-.307*k,'#845f47',M.plank);
      }
      const P=(a,d=0,H=0)=>g(1.074*side*a,d,peak+.186-2.116*a+.044*d+H);
      for(let j=0;j<4;j++){
        const a=j/4,b=(j+1)/4,len=2.876-.759*a;
        m.quad(P(a,-len),P(a,.235),P(b,.235,.062),P(b,-len,.062),snow?'#d6d5c5':mix('#455b60','#988a76',j*.054),snow?M.snow:M.plaster);
        m.quad(P(b,-len,.062),P(b,.235,.062),P(b,.235,-.081),P(b,-len,-.081),oak,M.plank);
      }
      m.quad(P(0,.256,.069),P(1,.256,.069),P(1,.256,-.236),P(0,.256,-.236),oak,M.plank);
      box(m,g,x-.18,.184,13.101,x+.18,.387,13.578,oak,M.plank);
    }
    box(m,g,-1.09,-.076,13.444,1.09,.321,13.737,oak,M.plank,snow?'#d1d0c3':'#b99465');
    disc(m,g,0,.036,h,.686,1.683,'#624a3d',M.plank,20);
    disc(m,g,0,.056,h,.628,1.541,'#657973',M.metal,20);
    disc(m,g,0,.077,h,r,r*HZ,'#374851',M.flat,20);
    for(let j=0;j<8;j++){
      const a=j*PI/4,ray=(t,k=0)=>g(t*cos(a)+k*sin(a),.106,h+HZ*(t*sin(a)-k*cos(a)));
      m.quad(ray(.077,-.019),ray(.077,.019),ray(.539,.009),ray(.539,-.009),'#d6b479',M.metal);
      disc(m,g,.574*cos(a),.081,h+.574*HZ*sin(a),.028,.069,'#745238',M.metal,5);
    }
    disc(m,g,0,.118,h,.147,.359,'#c29159',M.metal,9);
    disc(m,g,0,.127,h,.086,.211,'#754734',M.metal,8);
  }
  // 岸侧的塔脚压在实梁上。面海的跨间由倒扣的旧船肋撑起，迎风墙的长缝
  // 改成向外落水的通风百叶。舷窗开在竿架、台案和航图之间，能透到背坡。
  function pilotCeiling(m,s){
    const {pt:f,d,w}=s,oak=wood[4],west=-.372,east=w+.156;
    const rim='#503b30',old='#8e684c',limewash='#baa780';
    box(m,f,-w,-d,11.933,west,d,12.041,rim,M.plank);
    for(let i=0;i<10;i++){
      const x=-w+(west+w)*i/10;
      patch(m,f,x+.005,-d,x+(west+w)/10-.007,d,11.929,mix(old,rim,.354+.182*random(36,i)),M.plaster);
    }
    const crown=t=>12.162+2.758*(1-t*t),n=12;
    const p=(x,i,b=0)=>f(x,d*(2*i/n-1),crown(2*i/n-1)+b);
    for(let i=0;i<n;i++){
      const base=mix(limewash,old,.177+.106*sin(i*3.71));
      m.quad(p(west,i),p(east,i),p(east,i+1),p(west,i+1),base,M.plaster);
      m.quad(p(west,i,-.044),p(east,i,-.044),p(east,i),p(west,i),rim,M.plank);
      m.quad(p(west,i),p(west,i+1),p(west,i+1,11.99-crown(2*(i+1)/n-1)),p(west,i,11.99-crown(2*i/n-1)),mix(old,rim,.417),M.plank);
    }
    for(const x of [west+.085,1.642,w-.141]){
      for(let j=0;j<n;j++){
        const l=x-.077,r=x+.077;
        m.quad(p(l,j,-.227),p(r,j,-.227),p(r,j+1,-.227),p(l,j+1,-.227),rim,M.plank);
        for(const side of [l,r])m.quad(p(side,j,-.227),p(side,j,.034),p(side,j+1,.034),p(side,j+1,-.227),oak,M.plank);
      }
    }
    // 在端墙顶上挡住迎风雨水。扇叶前后搭叠，下面斜看能透进一道天光。
    for(const x of [-w/2,0,w/2])box(m,f,x-.064,-d-.11,10.571,x+.064,-d+.179,11.806,oak,M.plank);
    for(let i=0;i<4;i++){
      const h=10.498+i*.373;
      m.quad(f(-w,-d-.166,h),f(w,-d-.166,h),f(w,-d+.188,h+.477),f(-w,-d+.188,h+.477),i%2?'#667675':'#566561',M.plank);
      quad(m,f,-w,-d-.166,h-.064,w,-d-.166,h+.021,oak,M.plank);
    }
    const [x,z,R,S]=rearBays[4][0],y=-d+.127,H=z+S;
    quad(m,f,x-R,y,z,x+R,y,H+1.216,'#82958e',M.glass);
    box(m,f,x-R-.138,-d-.102,z-.194,x+R+.137,-d+.402,z+.102,mix(oak,old,.631),M.plank);
    for(const t of [-1,1]){
      const a=x+t*R;
      box(m,f,a-.044,-d-.051,z,a+.044,-d+.263,H+1.294,rim,M.plank);
    }
    for(const h of [z+.96,H,H+1.215])box(m,f,x-R,-d+.178,h-.059,x+R,-d+.241,h+.074,oak,M.plank);
    box(m,f,x-.026,-d+.201,z+.079,x+.023,-d+.258,H,rim,M.plank);
    arch(m,f,x,-d+.262,H,R-.049,1.153,.057,.113,old,M.plank,8);
    for(const i of [1,2,3]){
      const a=i*PI/4;
      timber(m,f,x,-d+.176,H,x+cos(a)*(R-.018),-d+.176,H+1.179*sin(a),.021,.036,OXIDE,M.metal);
    }
    // 圆窗下的压纸铜钉形榫。
    disc(m,f,x,-d+.279,H,.081,.189,OLD_TIN,M.metal,8);
  }

  // 临港两处起货窗，左边藏回收的涂桐油帆，右边采用船板短檐。
  // 旧摆渡旗挂钩整体移到滴水边前方。旗绳顺桅向下，从布面前穿过。
  function pilotBay(m,s,k,snow){
    const {pt:f,d,w}=s,oak=wood[4],a=1.958,b=w+.254,ext=1.222;
    const rig=frame(f,2.753*k,d,0,-PI/2),sail=k<0;
    const cloth=sail?'#48736c':'#775844',mat=snow?M.snow:sail?M.cloth:M.plaster;
    const shade=snow?'#dce1cd':cloth;
    const P=(u,v,bias=0)=>f(k*(a+(b-a)*u),d+.199+(ext-.199)*v,
      11.654-2.022*v-.356*sin(PI*v)+.11*(2*u-1)**2+bias);
    for(let i=0;i<5;i++){
      const u=i/5,t=u+.2;
      for(let j=0;j<4;j++){
        const v=j/4,r=v+.25;
        m.quad(P(u,v),P(t,v),P(t,r),P(u,r),mix(shade,IVORY,sail?(i===1?.284:.024*i):.043*j),mat);
        if(!sail)m.quad(P(u,r),P(t,r),P(t,r,-.11),P(u,r,-.11),oak,M.plank);
      }
      if(sail){
        const tail=(x,h)=>P(x,1,h);
        m.quad(tail(u,0),tail(t,0),tail(t,-.303),tail(u,-.303),cloth,M.cloth);
        m.quad(tail(u,-.303),tail(t,-.303),tail(t,-.384),tail(u,-.384),SAND,M.cloth);
        m.tri(tail(u,-.384),tail(t,-.384),tail((u+t)/2,-.647),cloth,M.cloth);
      }else{
        m.quad(P(u,1,-.11),P(t,1,-.11),P(t,1,-.387),P(u,1,-.387),i%2?'#975339':'#894332',M.plank);
        m.quad(P(u,1,-.387),P(t,1,-.387),P(t,1,-.451),P(u,1,-.451),OXIDE,M.metal);
      }
    }
    for(const x of [0,1]){
      for(let j=0;j<4;j++)m.stem(P(x,j/4,-.103),P(x,(j+1)/4,-.103),.054,.054,oak,M.plank,6);
    }
    m.stem(P(0,1,-.013),P(1,1,-.013),.044,.042,oak,M.plank,6);
    m.stem(P(0,0,-.104),P(1,0,-.104),.076,.076,oak,M.plank,6);
    for(const x of [frontage[4],w]){
      tube(m,f,[k*x,d+.071,8.627],[k*(x+.466*(x===w?-1:1)),d+ext,9.604],.055,.056,oak,M.plank,6);
    }
    // 旗架在滴水沿以外，支点通过小挑梁接回柱头。原来的直杆会穿透蓬顶。
    timber(m,rig,.037,-.062,11.979,1.376,-.062,12.549,.129,.124,oak);
    tube(m,rig,[1.383,0,12.279],[1.383,0,13.334],.041,.037,FORGE,M.metal,6);
    tube(m,rig,[1.379,-.427,12.741],[1.379,.427,12.741],.027,.027,FORGE,M.metal,5);
    // 防浪板挑出窗台，板下露出三角托木。避免把靠泊帆缆和待取包裹封在实墙背后。
    box(m,f,k*1.507,d-.135,2.563,k*w,d+.346,2.824,oak,M.plank,'#997b57');
    for(const x of [1.746,3.539]){
      const q=frame(f,x*k,d,0,-PI/2);
      timber(m,q,.043,-.063,1.801,.307,-.063,2.605,.112,.126,'#705440');
    }
    const face=frame(f,w*k,0,0,-PI*k/2);
    box(m,face,.124,.039,2.482,d-.136,.14,2.751,'#a78a60',M.plank);
    for(const x of [.443,d-.442]){
      box(m,face,x-.033,-.038,2.684,x+.033,.097,10.294,oak,M.plank);
    }
  }
  // 铜框舷窗是真开口。斜看时能从箱顶望见海面，盐蚀灰绿只留在铜壁下沿。
  function pilotPort(m,g,x,r,oak){
    const R=1.103,z=6.219,h=2.68;
    const point=(j,k=1,y=0)=>g(x+k*R*cos(PI*j/8),y,z+k*h*sin(PI*j/8));
    const corner=(j,y=0)=>{
      const a=j*PI/8,b=1/max(abs(cos(a)),abs(sin(a)));
      return g(x+b*R*cos(a),y,z+b*h*sin(a));
    };
    quad(m,g,x-r,0,2.516,x-R,0,11.768,oak,M.plank);
    quad(m,g,x+R,0,2.516,x+r,0,11.768,oak,M.plank);
    quad(m,g,x-R,0,2.516,x+R,0,z-h,oak,M.plank);
    quad(m,g,x-R,0,z+h,x+R,0,11.768,oak,M.plank);
    for(let j=0;j<16;j++){
      const seam=mix('#586c66','#859185',smooth(.42+.47*sin((j+.5)*TAU/16))+.044*sin(j*1.93));
      if(j%4===0)m.tri(point(j),point(j+1),corner(j+1),oak,M.plank);
      else if(j%4===3)m.tri(point(j),point(j+1),corner(j),oak,M.plank);
      else m.quad(point(j),point(j+1),corner(j+1),corner(j),oak,M.plank);
      m.quad(point(j,.889,-.088),point(j+1,.889,-.088),point(j+1,.889,.089),point(j,.889,.089),seam,M.metal);
      for(const y of [-.088,.089]){
        m.quad(point(j,.889,y),point(j+1,.889,y),point(j+1,1.061,y),point(j,1.061,y),seam,M.metal);
        m.quad(point(j,1.062,y),point(j+1,1.062,y),point(j+1,1.062),point(j,1.062),oak,M.metal);
      }
    }
    disc(m,g,x,0,z,R*.891,h*.891,'#8ca99e',M.glass,16);
    for(const a of [0,PI/2]){
      const u=cos(a)*.909*R,v=sin(a)*.909*h;
      timber(m,g,x-u,-.063,z-v,x+u,-.063,z+v,.061,.121,oak);
    }
  }
  // 灯塔驿站的石仓朝海敞开，收绳绞盘、外挑吊杆与屋顶分离，夜里亮灯照见回港船。
  function beacon(m,s,o){
    const {pt:f,w,d}=s,i=4,oak=wood[i];
    hall(m,s,12.312,{deck:true,open:true,rear:'#745543'});
    signFrame(m,s,11.898);
    wharfBox(m,s,false,o.snow||o.season==='winter');
    for(const k of [-1,1]){
      const g=frame(f,w*k,0,0,-PI*k/2);
      for(const j of [-1,1]){
        const x=d*.5*j;
        box(m,g,x-d*.5,-.042,0,x+d*.5,.107,2.601,oak,M.plank);
        arch(m,g,x,.113,8.521,d*.5-.17,2.858,.219,.179,'#957854',M.stone,11);
        tube(m,g,[x-d*.5,.131,9.357],[x+d*.5,.131,9.357],.074,.066,oak,M.plank,6);
        if(j===-1&&k>0)pilotPort(m,g,x,d*.5,oak);
        else if(j===-1){
          quad(m,g,x-d*.5,0,2.516,x+d*.5,0,11.768,'#604937',M.plank);
          for(let n=0;n<7;n++)quad(m,g,x-1.806+n*.513,.014,2.571,x-1.776+n*.513,.014,11.693,WALNUT,M.plank);
        }
      }
      box(m,f,k*1.462,d-.118,0,k*w,d+.069,2.584,oak,M.plank);
      arch(m,f,k*2.618,d+.129,8.394,1.051,2.794,.157,.175,oak,M.plank);
      pilotBay(m,s,k,o.snow);
    }
    slateRoof(m,frame(f,0,0,0,PI/2),d,w,12.279,6.513,'#465d63',oak,i,.176,o.snow);
    signalDormer(m,f,oak,o.snow);
    const x=-2.61,y=-1.138;
    // 海侧石塔从木排架外挑出。弧底坐在三道伸到立柱外的斜托上。
    spire(m,f,x,y,12.031,12.297,2.219,2.219,'#947962',M.stone,20);
    for(let j=-1;j<=1;j++){
      const v=y+j*.988;
      const r=w+(j?.717:.951);
      box(m,f,-r,v-.13,11.729,-w+.107,v+.128,12.126,oak,M.plank);
      timber(m,f,-w-.056,v-.087,8.926,-r+.109,v-.087,11.775,.193,.175,oak);
    }
    turret(m,f,x,y,12.191,2.211,18.099,'#dac9a3','#886956',oak,20);
    for(let j=0;j<8;j++){
      const g=frame(f,x,y,0,TAU*j/8);
      box(m,g,-.068,1.683,29.912,.068,1.846,33.753,oak,M.plank);
      for(const h of [18.739,24.593]){
        if(j%2===(h>22?0:1))continue;
        const d=h>22?1.962:2.094;
        quad(m,g,-.271,d,h,.271,d,h+2.457,'#374044');
        box(m,g,-.385,d-.201,h-.197,.385,d+.09,h+.077,SAND,M.stone);
        arch(m,g,0,d+.021,h+2.33,.276,.531,.097,.161,SAND,M.stone,6);
      }
    }
    balcony(m,f,x,y,30.365,2.377,i,12);
    spire(m,f,x,y,30.284,33.598,1.597,1.594,'#77949b',M.glass,16);
    crowning(m,f,x,y,33.69,2.408,6.179,'#7f4634',o.snow,12);
    flag(m,f,x,y,40.178,1.721,'#9c513c');
    // 杆上两只木滑轮共用一条绳。箱子停在栈台的外侧边缘，绳头收在卷盘。
    const b=frame(f,w,.437,0,-PI/2);
    jamb(m,b,.346,.206,16.294,oak,.151);
    timber(m,b,.367,.096,11.949,2.857,.106,14.509,.214,.204,oak);
    timber(m,b,.337,.24,15.927,2.821,.244,14.632,.085,.097,STEEL,M.metal);
    for(const [dx,z] of [[.37,15.751],[2.829,14.598]]){
      disc(m,b,dx,.474,z,.248,.603,WALNUT,M.plank,10);
      disc(m,b,dx,.483,z,.117,.287,OLD_TIN,M.metal,8);
    }
    strip(m,b,[[.227,.371,6.358],[.182,.371,15.946],[2.917,.361,15.078],[3.021,.339,14.51],[3.021,.334,10.599]],.027,'#a9895c',M.bark,5);
    for(let k=0;k<3;k++){
      const a=-PI*k/4.59;
      tube(m,b,[2.932+.175*cos(a),.329,10.601+.432*sin(a)],[2.932+.175*cos(a-.692),.329,10.601+.432*sin(a-.692)],.033,.031,STEEL,M.metal,5);
    }
    tube(m,b,[.265,.049,6.458],[.265,.492,6.458],.299,.303,BRASS,M.metal,10);
    for(let j=0;j<6;j++)disc(m,b,.264,.489+j*.037,6.458,.251,.612,j===5?WALNUT:SAND,M.plank,9);
  }
  const towerFace=s=>frame(s.pt,-1.914,-.456,0,0);
  // 后墙的时盘与塔上时针同步。两翼保留后窗，灯光透过纸卷上方的空档。
  function townArms(m,s){
    const {pt:f,d}=s,y=-d+.537,z=10.647;
    const face=(k,r,v=0)=>f(cos(TAU*k/24)*r,y+v,z+sin(TAU*k/24)*r*HZ);
    for(const sign of [-1,1]){
      const a=sign*.968;
      tube(m,f,[a,y-.132,13.539],[0,y,12.479],.057,.057,wood[5],M.plank,4);
      quad(m,f,a-.041,y-.088,8.128,a+.046,y-.088,13.612,'#80553e',M.plank);
    }
    for(let j=0;j<24;j++){
      const ink=j%2?'#45585c':'#476569';
      m.tri(f(0,y,z),face(j,.762),face(j+1,.762),ink,M.flat);
      m.quad(face(j,.743),face(j+1,.743),face(j+1,.833,.042),face(j,.833,.042),j%6===0?GOLD:OXIDE,M.metal);
      m.quad(face(j,.833,.042),face(j+1,.833,.042),face(j+1,.832,-.362),face(j,.832,-.362),wood[5],M.plank);
      const t=j%6===0?.451:j%2?.66:.597;
      m.tri(face(j-.137,.715,.017),face(j+.137,.715,.017),face(j,t,.017),j%6===0?IVORY:SAND,M.flat);
      if(j%3===0){
        m.tri(face(j,.482,.018),face(j-1.066,.235,.023),f(0,y+.023,z),SAND,M.flat);
        m.tri(face(j,.482,.018),face(j+1.066,.235,.023),f(0,y+.023,z),OLD_TIN,M.flat);
      }
    }
  }
  // 三行拨珠共用一座开榫木架。木架两脚缩到木槽里，承重由两根立木回到柜面，
  // 不再用整块深色背板遮挡从掌柜一侧看向门外的视线。
  const benchBead=[5.837,5.406,4.975];
  function publicBoard(m,s){
    const f=s.pt;
    m.pk(s.pk);
    box(m,f,-2.641,-.491,4.291,-.669,-.036,4.49,wood[5],M.plank,'#926949');
    box(m,f,-2.609,-.212,6.04,-.698,-.037,6.171,WALNUT,M.plank);
    box(m,f,-2.559,-.183,4.486,-2.158,-.068,6.056,'#4b5049',M.plank);
    for(const x of [-2.558,-2.174,-.751]){
      box(m,f,x-.036,-.217,4.384,x+.036,-.021,6.102,wood[5],M.plank);
      for(const h of [4.439,6.051])disc(m,f,x,-.018,h,.026,.071,OLD_TIN,M.metal,6);
    }
    for(const x of [-2.523,-.796])tube(m,f,[x,-.416,4.458],[x,-.15,4.946],.042,.028,WALNUT,M.plank,5);
    for(const z of benchBead)tube(m,f,[-2.166,-.105,z],[-.739,-.105,z],.014,.016,OLD_TIN,M.metal,5);
    m.pk(0);
  }
  // 悬廊议事所。长厅和钟楼只在一侧共墙，另一侧用窄尖顶的档案阁平衡轮廓。
  // 档案室下坡一侧能看见柱脚，山巷一侧却能摸到原本高过横梁的扶壁封顶。
  // 按各根扶壁真实露出地表的高度分石，转角斜切，檐水顺压顶流向外侧的滴水唇。
  function archivePier(m,b,x,seed,winter){
    const q=t=>b(x+t,.405,0),surface=t=>{
      const [u,v,z]=q(t);return C.floor(u,v)-z;
    };
    const grade=max(0,min(9.63,surface(-.19),surface(.19),surface(0)));
    const start=grade-.217;
    const random0=k=>random(seed+.421,k+38.267),c=mix('#8c7a69','#b69f86',.371+.417*random0(35));
    const near=mix(c,'#696d5d',.457),slab=mix(c,'#ddccae',.321),under=mix(c,'#63594c',.283);
    const old=m.sway;
    // 单块料石不再被方砖着色器从中切开。
    m.sway=-64;
    let previous=null;
    function section(w,y,z,chamfer,tilt,shade,top=0){
      const off=(random0(z+7)-.5)*.013,l=x-w+off,r=x+w+off;
      const lip=chamfer*1.137;
      const row=[b(l,.029,z+top),b(l,y-lip,z+tilt),b(l+chamfer,y,z+tilt),
        b(r-chamfer*.818,y+.003,z-tilt),b(r,y-lip*.858,z-tilt),b(r,.029,z+top)];
      if(previous){
        for(let i=0;i<5;i++){
          const a=previous[i],d=previous[i+1],A=row[i],D=row[i+1];
          const tone=i===2?shade:mix(shade,i===0||i===4?near:slab,i%2?.354:.427);
          m.quad(a,A,D,d,tone,M.stone);
        }
      }
      previous=row;
    }
    section(.237,.479,start,.029,0,c);
    section(.242,.485,grade+.519,.027,.015,near);
    section(.213,.442,grade+.768,.045,.009,slab);
    const head=13.116,foot=grade+.768,steps=4;
    for(let j=1;j<=steps;j++){
      // 柱头下最后一块是较短的横卧石。转过巷角仍能读到压顶的凹槽与下方的竖砌料。
      const level=j===1?.289:j===2?.622:j===3?.867:1;
      const y=.452-.034*j/steps,z=foot+(head-foot)*level+(j<steps?(random0(j+5)-.5)*.317:0);
      const u=.212-.027*j/steps,h=.043+.022*random0(j+43),r=.067*(random0(j)-.5);
      const tone=mix(c,j%2?'#948974':'#c0ab8d',.205+.325*random0(j+67));
      section(u,y,z-.078,h,r,tone);
      if(j<steps)section(u-.007,y-.033,z+.015,h-.012,r,under);
    }
    section(.206,.456,13.146,.031,.011,under);
    section(.221,.461,13.381,.036,-.006,slab);
    section(.196,.192,13.864,.024,0,winter?'#d7d9ce':mix(slab,c,.32),.017);
    for(let j=1;j<5;j++)m.tri(previous[0],previous[j+1],previous[j],winter?'#d7d9ce':slab,M.stone);
    m.sway=old;
  }

  function assembly(m,s,o){
    const {pt:f,w,d}=s,i=5,oak=wood[i],stone=lime[i],g=towerFace(s);
    // 见账簿「今日维洛拉」，从上至下对应薪炭、蓄水、周转箱。
    publicBoard(m,s);townArms(m,s);
    hall(m,s,15.237);
    signFrame(m,s,13.623);
    const main='#b19973';
    arch(m,f,0,d+.317,7.861,1.671,3.611,.253,.439,main,M.stone,14);
    for(const side of [-1,1]){
      const x=side*(w-.176),u=side*1.786;
      for(const a of [x,u]){
        const off=a===u?.418:1.017;
        jamb(m,f,a,d+off,14.563,oak,.191);
        for(const h of [1.304,4.822,8.073])box(m,f,a-.232,d+off-.232,h,a+.232,d+off+.236,h+.226,main,M.stone);
        box(m,f,a-.182,d-.119,13.862,a+.182,d+1.331,14.56,oak,M.plank);
        tube(m,f,[a,d+.072,10.821],[a,d+1.124,14.07],.138,.127,oak,M.plank,6);
      }
      const mid=(x+u)*.5,span=abs(x-u)*.5-.139;
      arch(m,f,mid,d+1.244,9.086,span,3.483,.185,.351,main,M.stone,10);
      box(m,f,u-.216,d+.315,8.79,u+.216,d+1.231,9.297,main,M.stone);
      tube(m,f,[u,d+.538,7.664],[u,d+1.135,8.984],.105,.15,oak,M.plank,6);
      pendant(m,f,mid,d+.83,13.916,.912,2.387);
      trough(m,f,mid,d+.189,2.004,.781,4+side,o.snow);
      rainmarks(m,f,mid,d+.179,2.089,.953,1.956,stone,side+9);
      const c=side>0?'#995545':'#4b6563';
      for(let j=0;j<9;j++){
        const r=j/9,a=(j+1)/9;
        const p=(t,h=0)=>f(x+(t-.5)*.646,d+1.314+.056*sin(t*5.77),12.966-h*(5.193-.719*abs(t-.5)));
        m.quad(p(r),p(a),p(a,1),p(r,1),mix(c,DARK,.126*abs(sin(j))),M.cloth);
        m.quad(p(r,.793),p(a,.793),p(a,.841),p(r,.841),SAND,M.cloth);
      }
      box(m,f,x-.47,d+1.188,12.914,x+.461,d+1.431,13.102,oak,M.plank);
      ivy(m,f,x-.107*side,d+1.39,7.885,16,13+side,!o.snow);
    }
    // 议事所前廊既挡雨也让人从柱间穿过。档案阁高窗的木格朝外，钟面不压在门中央。
    for(let j=0;j<16;j++){
      const x=(j/16-.5)*(2*w+.982),u=x+(2*w+.982)/16;
      const p=(k,t)=>f(k,d-.214+2.075*t,15.239-1.4*t);
      m.quad(p(x,0),p(u,0),p(u,1),p(x,1),o.snow?'#c1cbcb':mix('#50645e','#89816a',.051*(j%5)),M.plaster);
      m.stem(p(x,0),p(x,1),.046,.046,'#615739',M.metal,4);
    }
    box(m,f,-w-.477,d+1.713,13.522,w+.556,d+1.917,13.851,oak,M.plank);
    slateRoof(m,f,w,d,15.242,12.263,'#486661',oak,i,.354,o.snow);
    for(const k of [-1,1]){
      const b=frame(f,k*w,.191,0,-k*PI/2);
      for(const h of [-d+.441,d-.437]){
        archivePier(m,b,h,k*11+h,o.snow||o.season==='winter');
      }
      // 两扇侧窗之间承檐的是中柱。原先悬在两侧的石券没有拱脚，改成榫进中柱、托住过梁的一对斜撑。
      const a=frame(f,k*w,0,0,-k*PI/2);
      for(const side of [-1,1])timber(m,a,side*.068,.084,10.429,side*1.467,.087,13.615,.177,.058,oak);
    }
    // 方向与入城轴错开；钟盘位于西侧独立塔楼，机芯指针与实时时钟同步。
    const R=1.993;
    // 内拱上方仍有托住钟楼和档案塔的厚木承台。各自沿塔心放样，
    // 跨到最近两根肋梁，不能让钟楼仅靠一层斜瓦承重。
    box(m,g,-R-.063,-R-.056,16.106,R+.064,R+.062,16.485,oak,M.plank);
    box(m,f,1.891,-3.829,14.858,4.756,-.806,15.209,oak,M.plank);
    for(const k of [-1,1]){
      box(m,f,3.016,-2.36+1.041*k,14.362,3.211,-2.174+1.041*k,14.924,oak,M.plank);
      box(m,f,-1.762,-.712+1.412*k,15.531,-1.566,-.536+1.412*k,16.162,oak,M.plank);
    }
    box(m,g,-R,-R,16.413,R,R,34.12,stone);
    for(let j=0;j<4;j++){
      const a=frame(g,0,0,0,j*PI/2);
      for(const k of [-1,1]){
        const u=k*(R-.085);
        box(m,a,u-.123,R-.057,19.19,u+.123,R+.156,34.739,main,M.stone);
      }
      box(m,a,-R-.076,R-.119,25.563,R+.069,R+.234,26.272,oak,M.plank);
      box(m,a,-R-.066,R-.087,33.548,R+.087,R+.188,34.249,oak,M.plank);
      if(j!==0){
        for(const k of [-1,1]){
          quad(m,a,k*.649-.428,R+.063,27.39,k*.649+.428,R+.063,31.783,'#413932');
          arch(m,a,k*.649,R+.178,31.783,.416,.873,.129,.211,main,M.stone,8);
          for(let r=0;r<7;r++)quad(m,a,k*.649-.426,R+.079,27.76+.553*r,k*.649+.426,R+.079,27.846+.553*r,oak,M.plank);
        }
      }
    }
    const z=29.923;
    for(const [q,k,c] of [[2.017,1.662,oak],[2.037,1.559,BRASS],[2.053,1.511,SLATE],[2.067,1.382,'#dcc18b']])
      disc(m,g,0,q,z,k,k*HZ,c,M.flat,32);
    for(let j=0;j<48;j++){
      const a=j*TAU/48,k=j%4===0?1.078:1.207;
      const p=(u,r)=>g(r*cos(a)+u*sin(a),2.082,z+HZ*(r*sin(a)-u*cos(a)));
      m.quad(p(-.022,k),p(.022,k),p(.032,1.318),p(-.032,1.318),DARK,M.metal);
    }
    balcony(m,g,0,0,34.52,2.812,i,12);
    for(let j=0;j<8;j++){
      const a=frame(g,0,0,0,j*PI/4);
      box(m,a,-.13,1.721,34.268,.13,1.986,39.181,oak,M.plank);
      for(const k of [-1,1])timber(m,a,0,1.726,36.679,k*.814,1.597,38.942,.139,.147,oak);
    }
    turn(m,g,0,0,35.196,[[0,.911],[.185,.861],[.553,.612],[1.992,.517],[2.228,.354],[2.79,.03]],'#8c6e43',M.metal,12);
    spire(m,g,0,0,37.818,39.477,.071,.137,oak,M.plank,7);
    crowning(m,g,0,0,39.158,2.994,10.443,'#49635d',o.snow,12);
    flag(m,g,0,0,49.826,2.441,'#97422b');
    turret(m,f,3.324,-2.341,15.076,1.632,13.347,stone,main,oak,12);
    crowning(m,f,3.324,-2.341,28.563,1.877,8.149,'#934d39',o.snow,12);
  }
  const buildings=[market,bakery,conservatory,workshop,beacon,assembly];
  function bakeOvens(m,hour,ms){
    const s=sites[1],f=s.pt,y=-s.d+.591;
    const hot=PP.METRO?.staffed?.(s.id,hour)??(hour>=6&&hour<19);
    m.pk(s.pk);
    for(const x of [-2.344,2.344]){
      if(hot){
        // 两炉轮流加柴、焖火。炉床的余烬向两端消光，火舌沿同一股气流屈曲，
        // 翻下的亮芯和焰尖随火候缩放。用店铺时钟控制批次，不改商品和营业判定。
        const load=.5+.5*cos(ms*(PI/3600000)+(x>0?PI:0));
        const heat=smooth((load-.062)*1.176);
        quad(m,f,x-.386,y+.264,5.542,x+.383,y+.264,6.772,mix('#382523','#783629',heat),M.glow);
        quad(m,f,x-.381,y+.269,5.562,x+.379,y+.269,5.91,mix('#723325','#b74928',heat),M.glow);
        const draft=.024*sin(.00461*ms-.74*x);
        for(let j=0;j<5;j++){
          const t=.00647*ms+x*3+j*2.32,half=.067+.013*cos(t),u=x+(j-2)*.147;
          const h=(.633+.113*sin(t)+.071*cos(t*1.931)+.226*sin((j+.5)*PI/5))*(.23+.764*heat);
          const a=.041*cos(t*.763),b=.019*sin(t*1.271);
          const p=(k,v,q=0)=>{
            const d=half*(.696+.214*sin(PI*k*2)-k*.601);
            const lean=(draft+a*sin(k*3.92+t*.216)+b*cos(t*.281-5.39*k))*k;
            return f(u+lean+v*d,y+.273+j*.0036+q,5.713+h*k);
          };
          const red=mix('#943726','#e86b24',heat),gold=mix('#d26726','#ffbb55',heat),core=mix('#ef8133','#ffedaf',heat);
          const n=[s.dx,s.dy,0];
          const layer=(a,b,d,c,l,r)=>m.triN(a,b,d,n,n,n,c,l,r,M.glow);
          const tongue=(u,v0,v1,k,d,c0,c1,c2)=>{
            let A=p(.014,-u,d),B=p(.014,u,d),c=c0;
            for(const [t,g,h] of [[.292,v0,c1],[.641,v1,c2],[.861,v1*.368,red]]){
              const L=p(t*k,-g,d),R=p(t*k,g,d);
              layer(A,L,R,c,h,h);layer(A,R,B,c,h,c);A=L;B=R;c=h;
            }
            layer(A,p(k,0,d),B,c,red,c);
          };
          tongue(1.59,1.59,1.216,1,0,gold,gold,red);
          tongue(.922,.861,.734,.59,.002,core,core,gold);
        }
        for(const k of [-1,1]){
          const p=(u,h,v=0)=>f(x+k*u,y+.296+.004*k+v,5.624+h);
          m.quad(p(-.041,.037),p(.381,0),p(.381,.156),p(-.041,.213),k<0?'#633427':'#773e27',M.flat);
          m.quad(p(-.023,.182,.002),p(.336,.133,.002),p(.337,.164,.002),p(-.025,.211,.002),'#e3833b',M.glow);
          m.tri(p(.096,.181,.003),p(.092,.063,.003),p(.113,.183,.003),'#d86233',M.glow);
        }
      }
    }
    m.pk(0);
  }
  function instruments(m,dusk){
    const f=sites[5].pt,when=new Date(Date.now()),minute=when.getMinutes()+when.getSeconds()/60;
    const hour=(when.getHours()%12)+minute/60;
    windows(m,when.getHours()+minute/60,dusk);
    const g=towerFace(sites[5]);
    for(const [a,r,w,y,c] of [[hour/12,.83,.074,2.135,SLATE],[minute/60,1.117,.043,2.199,DARK],
      [when.getSeconds()/60,1.181,.019,2.268,'#8f3c2b']]){
      const x=sin(TAU*a),z=HZ*cos(TAU*a);
      tube(m,g,[-.118*x,y,29.923-.118*z],[x*r,y,29.923+r*z],w,w*.52,c,M.metal,6);
    }
    disc(m,g,0,2.33,29.923,.085,.208,BRASS,M.metal,10);
    // 室内的铜针向着真实小时刻，尖端在浅色的一面，短尾是暗铜。
    const dial=frame(f,0,-sites[5].d+.537,10.647),a=hour*TAU/12;
    const tip=(x,z)=>dial(x*cos(a)+z*sin(a),.068,HZ*(-x*sin(a)+z*cos(a)));
    m.tri(tip(0,.653),tip(-.056,0),tip(.056,0),IVORY,M.metal);
    m.tri(tip(0,-.193),tip(-.056,0),tip(.056,0),WALNUT,M.metal);
    disc(m,dial,0,.085,0,.073,.178,GOLD,M.metal,8);
    bakeOvens(m,when.getHours(),when.getTime());
    const data=PP.G?.save?.econ?.metro;
    if(!data)return;
    const {pool={},boxes=0,projects={}}=data;
    m.pk(7405);
    for(const [j,id,value,c] of [[0,'solar',pool.power/80,'#bb7545'],[1,'water',pool.water/70,'#789ea4'],[2,'ferry',boxes/32,'#989858']]){
      const y=-.054,z=benchBead[j],nOn=Math.round(clamp(value||0)*8);
      // 刻度随存量。珠芯沿真正的金属穿轴移动，在柜内侧也有完整的磨面。
      PP.g3.detail(m,'town-beads-'+j+'-'+nOn,g=>{
        const stations=[[-.063,.037,-.81],[-.039,.068,-.24],[.039,.068,.24],[.063,.037,.81]];
        const o=f(0,0,0);
        for(let n=0;n<8;n++){
          const x=-2.049+n*.139+(n<nOn?0:.222),bead=n<nOn?c:'#82634e';
          const rings=stations.map(([u,r,h],j)=>Array.from({length:8},(_,i)=>{
            const t=i*TAU/8,p=cos(t),s=sin(t),v=Math.sqrt(1-h*h),d=f(h,p*v,s*v);
            return {p:f(x+u,-.105+r*p,z+r*HZ*s),n:[d[0]-o[0],d[1]-o[1],d[2]-o[2]],
              c:mix(bead,j===0||j===3?DARK:s>0?IVORY:wood[5],.111+.037*cos(3*t+x))};
          }));
          const tri=(a,b,c)=>g.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.c,b.c,c.c,M.plank);
          for(let i=0;i<8;i++){
            const k=(i+1)%8;
            for(let d=0;d<3;d++){
              const a=rings[d],b=rings[d+1];
              tri(a[i],a[k],b[i]);tri(b[i],a[k],b[k]);
            }
            for(const d of [0,3])g.tri(rings[d][i].p,rings[d][k].p,f(x+stations[d][0],-.105,z),mix(bead,DARK,.31),M.plank);
          }
        }
      },7405);
      for(let n=0;n<2;n++)if(projects[id]>n){
        disc(m,f,-2.464+n*.179,y,z,.063,.151,c,M.glow,6);
      }
    }
    m.pk(0);
  }

  // 人物用逐圈手绘的剖面造型。头发、袖子和步行关节分开缓存，换班与眨眼不用重建街道。
  const citizens=[
    // 肤、发、上衣、围裙/外套、裤、瞳、身高倍率
    ['#f4b994','#734236','#f5dec1','#456850','#564635','#875335',.993],
    ['#e2a67f','#b8ada0','#fff3de','#ddd0b6','#655343','#60422f',1.038],
    ['#f8c19c','#332b38','#e3c693','#728c5c','#674835','#496b53',.976],
    ['#e8ae85','#523732','#bfad92','#4d5763','#5b453b','#4d596c',1.043],
    ['#e5a984','#30343f','#e1c8a1','#395958','#4b3930','#42655c',.998],
    ['#f0b994','#243442','#ebd7a8','#375150','#554333','#476671',1.036],
    ['#dfa17a','#45332e','#c4b599','#8d4938','#5b493b','#6d4631',1.012],
    ['#efc9a8','#d3d2cc','#f0dfb7','#915652','#6b5160','#64473c',.912],
    ['#e9b194','#754439','#cba96c','#638376','#675143','#624335',.973],
    ['#d09774','#99918a','#b89662','#73734b','#554434','#573c32',1.014]
  ];
  // 港务册余下十八位。衣着、头身和步频由工种与年龄决定，不占用 7400 系列的商户缓存。
  // 肤、发、内衬、外衣、裤袜、瞳、身高、肩宽偏移、面颊偏移、软肩、剪裁、步频。
  const costumes={
    farmer:   ['#cb926d','#694937','#ead1a3','#946244','#63543d','#6e472e',1.039,.073,.027,0,'vest',.769],
    reaper:   ['#edb992','#9d5b40','#d9c999','#62765e','#4c5356','#586740',.983,-.011,.006,1,'hood',.857],
    tiller:   ['#d39879','#423039','#d4a179','#647454','#685147','#593d32',.938,.061,.039,1,'apron',.737],
    herder:   ['#dca27c','#513830','#c1ab90','#826b52','#5c493c','#65513c',1.06,.041,.013,0,'vest',.746],
    dairy:    ['#edb48d','#77523c','#e7d5b0','#58737b','#61433d','#4c6463',.972,.048,.027,1,'apron',.794],
    keeper:   ['#e9b692','#54403b','#dfcca2','#b38542','#675544','#6d482f',1.013,-.016,.006,1,'hood',.864],
    grower:   ['#b37c5f','#382b29','#ded3a8','#7b463a','#526151','#513c34',.975,.073,.032,0,'short',.824],
    coppice:  ['#d89e74','#613528','#aeb094','#3e625c','#49382d','#4e6653',1.082,.088,.006,0,'vest',.768],
    charcoal: ['#ab7056','#262732','#a09379','#63514e','#40434a','#383631',.998,.01,.017,1,'apron',.732],
    netter:   ['#c98a69','#9e9381','#bc906b','#4d666b','#53423a','#465b5a',.954,.091,.026,0,'vest',.69],
    boatwright:['#bd815d','#533731','#b6ab88','#83513d','#4c4d4a','#70472e',1.085,.104,.031,0,'apron',.806],
    spring:   ['#e1a47e','#2c2d36','#e6daba','#486a77','#455058','#505367',1.042,.011,.013,0,'hood',.809],
    miller:   ['#efbf9b','#b2764e','#ecd7b5','#80604d','#5a4a3b','#796143',.931,.084,.041,1,'apron',.784],
    potter:   ['#d0946c','#4d3128','#dfb983','#9e5b40','#684934','#5e4d2c',1.012,.055,.015,0,'apron',.738],
    glazier:  ['#eab39b','#2c2836','#e4c8a6','#516171','#524051','#4d6766',1.048,-.019,-.004,1,'short',.824],
    ringer:   ['#d8a687','#d8c4a5','#debc80','#5a6658','#56483a','#625038',.967,.079,.038,0,'apron',.687],
    builder:  ['#b67d5e','#31251e','#c8bfab','#82634f','#4c4b45','#423831',1.091,.106,.028,0,'vest',.761],
    cook:     ['#e2a984','#5a3c32','#c9ab84','#965348','#604f44','#654132',.951,.077,.034,1,'apron',.807]
  };
  const citizensById=new Map((locals.roster||[]).slice(9).map(({id,world},k)=>{
    const colors=costumes[id];
    if(!Array.isArray(colors))return [id,null];
    return [id,{i:10+k,id,world,colors,w:colors[7],wide:colors[8],female:!!colors[9],cut:colors[10],rate:colors[11]}];
  }));
  function resident(m,o,p){
    const profile=citizensById.get(p.id);
    if(!profile)return false;
    inhabitant(m,profile.i,p,o,profile);
    return true;
  }
  // 沿海岸远望时一名路人往往只占几十个像素。保留职业轮廓、步态和道具，
  // 帽针、鞋扣和缝线回到近景才生成。柜员进入室内后仍沿用原有的遮挡判断。
  function distantStreet(i,staff){
    const colors=citizens[i],female=[0,2,4,7,8].includes(i);
    const hat=[
      ['hair',colors[1]],staff?['toque',IVORY]:['hair',colors[1]],['straw','#dca963'],
      ['hair',colors[1]],['hair',colors[1]],['hair',colors[1]],['hood','#7d3e30'],
      ['knot',colors[1]],['beret','#d9b468'],['felt','#9a6842']
    ][i];
    const cut=staff&&i<4?'apron':i===6||i===4||i===7?'vest':'short';
    const w=i===1?.103:i===7?.062:female?-.013:.049,wide=i===1||i===7?.036:0;
    return distantDress({i,staff,colors,female,cut,w,wide,hat});
  }
  // 在远处只保留衣摆、领巾、轮廓帽与行走骨架。眼白和瞳孔仍随头部朝向改变。
  function distantDress(a){
    const [skin,hair,shirt,coat,trousers,eye,scale]=a.colors,{w,female,wide,cut}=a;
    const torso=new Mesh(),head=new Mesh(),open=new Mesh(),blink=new Mesh(),parts={torso,head,open,blink};
    const sleeve=cut==='short'||cut==='hood'?coat:shirt,boot='#594030';
    turn(torso,world,0,0,0,[[female?2.173:2.472,.498+w,.453],[3.636,.412+w,.332],
      [5.066,.482+w,.346],[5.452,.253,.194],[6.046,.164,.155]],j=>j===4?skin:j===3?shirt:coat,M.flat,6);
    turn(head,world,0,0,0,[[-.947,.13,.14,.118],[-.469,.434+wide,.386],[.13,.498+wide,.466],[.847,.397,.419],[1.097,.162,.147]],j=>j>=3?hair:skin,M.flat,7);
    turn(head,world,0,-.167,0,[[-.734,.316,.244],[.228,.522+wide,.418],[.812,.473,.417],[1.121,.239,.263]],hair,M.flat,7);
    for(let j=0;j<2;j++){
      const sign=j?1:-1,u=.177*sign;
      const lid=(m,z,h,c)=>m.quad([u-.076,.421,z-h],[u+.072,.421,z-h],[u+.072,.443,z+h],[u-.076,.443,z+h],c,M.flat);
      lid(open,-.112,.127,eye);lid(blink,-.118,.023,eye);
      const segment=(name,rings,color)=>turn(parts[name+j]=new Mesh(),world,0,0,0,rings,color,M.flat,5);
      segment('thigh',[[-1.421,.154],[.048,.174]],trousers);
      segment('shin',[[-1.412,.131],[-.337,.166],[.097,.138]],j=>j===2?trousers:boot);
      segment('boot',[[-.36,.144,.249,.087],[-.139,.156,.246,.078],[.197,.124,.129]],boot);
      segment('upper',[[-1.168,.119],[.124,.168]],sleeve);
      segment('lower',[[-1.1,.097],[.138,.129]],sleeve);
      if(a.hat&&a.i===9)broomGlove(parts['hand'+j]=new Mesh(),sign,false,false);
      else segment('hand',[[-.196,.072],[.027,.122],[.175,.074]],skin);
    }
    const [shape,color]=a.hat||hats[a.id],broad=shape==='straw';
    const r=broad?.816:shape==='hair'?.496:shape==='felt'?.638:.554;
    if(shape!=='hair'){
      const h=shape==='hood'?1.072:shape==='toque'?1.316:shape==='knot'?1.054:.847;
      turn(head,world,0,-.046,.578,[[0,r,r*.95],[.232,broad?.549:.612],[h,shape==='toque'?.513:.295,.271,-.167]],color,M.cloth,7);
    }
    if(shape==='hood'||cut==='vest')turn(torso,world,0,-.114,4.56,[[0,.598+w,.448],[1,.276,.288]],coat,M.cloth,7);
    if(a.hat){
      const {i,staff}=a;
      if(staff&&i===3)parts.thread=new Mesh();
      if(staff||i>=6){
        const q=parts.detail=new Mesh();
        if(i===9){
          tube(q,world,[0,0,.209],[0,0,5.621],.031,.028,'#aa754c',M.plank,4);
          turn(q,world,0,0,0,[[.027,.222,.1],[.696,.051,.054]],SAND,M.flat,5);
        }else if(i===7){
          turn(q,world,0,0,0,[[-1.89,.265,.152],[-.832,.348,.203],[-.13,.072,.063]],SAND,M.plank,6);
        }else if(i===2){
          tube(q,world,[0,0,.038],[-.101,0,.659],.02,.014,'#5d764a',M.leaf,4);
          oval(q,world,-.112,0,.788,.164,.188,.262,'#e29d89',M.flat,6,3);
        }else if(i===8){
          for(const j of [-1,1])tube(q,world,[j*.156,-.149,0],[j*.156,.237,0],.116,.143,BRASS,M.metal,6);
        }else{
          const w=i===5?.224:i===1?.231:.164,h=i===5?.74:i===1?.397:.636;
          const c=['#c95844','#eda659',null,'#dd9851',SAND,'#4d7772',IVORY][i];
          turn(q,world,0,0,0,[[0,.8*w,.111],[h*.59,w,.148],[h,.76*w,.083]],c,M.flat,6);
        }
      }
    }
    return {...bindParts(parts),w,scale};
  }
  // 头巾、毡帽、羊毛兜帽与草帽的轮廓对应日晒、粉尘和工坊中的不同需要。
  const hats={
    farmer:['straw','#cda05c'],reaper:['veil','#954d42'],tiller:['roll','#844543'],
    herder:['felt','#805537'],dairy:['veil','#e7d5af'],keeper:['straw','#cfa761'],
    grower:['cap','#8f583c'],coppice:['hood','#395949'],charcoal:['roll','#4a4a4c'],
    netter:['cap','#344d5e'],boatwright:['roll','#875044'],spring:['hood','#687d86'],
    miller:['cap','#d6bf96'],potter:['curl','#492f24'],glazier:['knot','#332e3a'],
    ringer:['curl','#c6ad8c'],builder:['felt','#956942'],cook:['veil','#923e3a']
  };
  // 弹性头带托住有褶的布顶。烘焙坊的白高帽和磨坊主的软帽各有不同的余量。
  function bakerBonnet(head,near,mid,low,color){
    const n=near?32:mid?22:10,folds=near?8:mid?7:4;
    const rings=low?
      [[.458,.485,.021],[.524,.548,.008],[.643,.537,.003],[.811,.565,.012],[.991,.695,.035],
       [1.218,.658,.072],[1.397,.473,.065],[1.482,.221,.039],[1.494,.041,.008]]:
      [[.571,.51,.014],[.697,.533,0],[.765,.508,.007],[1.126,.518,.013],[1.24,.594,.042],
       [1.424,.655,.087],[1.618,.563,.088],[1.734,.356,.047],[1.782,.11,.006]];
    const puff=near?rings:rings.filter((p,j)=>[0,1,3,5,6,8].includes(j));
    puff.unshift([low?.384:.411,.377,.005]);
    const cloth=mix(color,IVORY,.317),shade=mix(color,'#a57c56',.234);
    const rows=puff.map(([z,r,f],idx)=>Array.from({length:n},(_,j)=>{
      const a=TAU*j/n,k=idx/(puff.length-1),edge=sin(a*folds+k*.918);
      const u=r+f*(edge+.332*sin(3*a+1.492));
      const x=(low?.158:-.059)*k*k;
      return [x+u*cos(a),u*.951*sin(a)-.042-.095*k*k,z+f*(.757*edge+.797*cos(3*a+.38))];
    }));
    loft(head,rows,i=>i===1?shade:i===rows.length-3?mix(cloth,IVORY,.521):cloth,M.cloth,true);
    if(!mid)return;
    const band=low?.642:.727,r=low?.554:.535;
    // 布带沿着额头而过，带尾的麦穗为本地磨坊和面包铺共用。
    const hem=(j,z)=>{
      const a=(j/16-.5)*3.238;
      return [r*sin(a),r*.96*cos(a)-.031,z+.016*cos(a*3.72+.052)];
    };
    for(let k=0;k<16;k++)head.quad(hem(k,band),hem(k+1,band),hem(k+1,band+.051),hem(k,band+.051),low?'#986747':'#d4b892',M.cloth);
    if(near){
      const c=low?'#976644':'#b2874a';
      const p=(w,h,d=.003)=>{
        const u=low?r+.153*h:r-.011;
        return [-u*sin(w),u*.967*cos(w)-.023+d,band+h];
      };
      for(let k=0;k<4;k++){
        const a=.367+k*.067,h=.084+k*.047;
        head.tri(p(a,h),p(a-.05,h+.044),p(a-.073,h+.139),c,M.cloth);
        head.tri(p(a,h),p(a+.096,h-.012),p(a+.139,h+.01),c,M.cloth);
        head.quad(p(a-.011,h-.036),p(a+.004,h-.048),p(a+.078,h+.03),p(a+.065,h+.044),c,M.cloth);
      }
    }
  }
  // 发辫先顺耳后垂下，再绕过围巾落到肩前。辫节沿同一条中心线交织，发根和丝带都有实接点。
  function plait(parts,which,side,wide,near,mid,hair,ink,tie,cold=false){
    const g=parts.plaits||(parts.plaits=new Mesh()),florist=which===2,milk=which===14;
    const x=.414+wide,h=milk?1.539:florist?1.159:1.796+.055*side,tip=-.204-h;
    // 花商常交叉双臂理枝，辫梢别向脑后。奶工的短辫避开下垂的提桶手臂。
    // 冬装围巾从下颌两侧隆起，辫身要绕过折边。
    const spine=t=>{
      if(florist)return [side*(x+.023*sin(PI*t)-.209*smooth(t)),-.11-.425*smooth(t*1.217),-.204-h*t];
      const lift=cold?.169*smooth((t-.303)*4.896)*(1-smooth((t-.756)*4.181)):0;
      const arc=(milk?.239:.212)*smooth((t-.138)*1.253),toward=milk?.573:.488;
      // 辫身跨过衣肩，低端随重力回落，束头沿胸前布面垂直收拢。
      const fall=(milk?.087:.041)*smooth((t-.604)*2.829);
      return [side*(x+.019*sin(PI*t)-arc),-.097+toward*smooth(t*1.073)+side*.008+lift-fall,-.204-h*t];
    };
    // 由较长的一束压过另一束，上一节的发梢逐渐藏进下一节。近看保留弯圆的外轮廓。
    const steps=near?12:mid?9:5,n=near?5:4,rows=near?3:2;
    for(let j=0;j<rows;j++){
      const chain=[];
      for(let s=steps;s>=0;s--){
        const t=s/steps,[X,Y,Z]=spine(t);
        const a=j*TAU/rows+t*(near?9.673:mid?7.365:5.041)+side*.255,d=.049*(1-.471*t);
        const u=X+d*sin(a),v=Y+d*(near?.578*sin(2*a):.697*cos(a)),r=(florist?.068:.076)*(1-.434*t);
        chain.push(Array.from({length:n},(_,b)=>{
          const q=TAU*b/n+.278+.114*sin(a);
          return [u+r*cos(q),v+r*.883*sin(q),Z+.026*sin(q+a)];
        }));
      }
      const tone=j===0?hair:j===1?mix(hair,ink,.332):mix(hair,IVORY,.084);
      loft(g,chain,k=>k===0?ink:tone,M.flat);
    }
    const [u,v]=spine(1);
    turn(g,world,u,v,tip,[[florist?-.217:-.31,.009,.018,.039,side*.046],[-.224,.048,.039,.033,side*.016],
      [-.138,.069,.053,.024,-side*.008],[.033,.047,.044]],k=>k===1?hair:mix(hair,ink,.227),M.flat,near?7:5);
    turn(g,world,u,v,tip,[[-.107,.065,.051],[-.066,.085,.069],[.043,.078,.063],[.077,.075,.056]],
      k=>k===1?tie:mix(tie,IVORY,.267),M.cloth,near?8:5);
    if(near&&florist){
      for(const s of [-1,1]){
        g.quad([u,v-.079,tip],[u+s*.121,v-.073,tip+.111],[u+s*.108,v-.069,tip-.111],
          [u,v-.083,tip-.064],tie,M.cloth);
      }
      disc(g,(x,y,z)=>[x,-y,z],u,-v+.086,tip-.028,.032,.077,'#ffda91',M.metal,7);
    }
  }
  // 上衣、披肩挂绳、前襟麻线共享各圈的实际宽度、厚度与中轴偏移。
  const bodice=w=>[[2.832,.34+w,.24,0],[3.145,.393+w,.28,0],[3.682,.333+w,.247,0],
    [4.441,.412+w,.299,.037],[5.086,.463+w,.261,0],[5.262,.386+w,.229,0],[5.382,.173,.144,0]];
  function dressResident(parts,a,near,mid,cold,face){
    const {id,i,w,female,wide}=a,[skin,hair,shirt,coat,trousers]=a.colors,[shape,color]=hats[id];
    const {torso,head}=parts,n=near?16:mid?11:7,fall=near?7:5,stitch=mix(color,IVORY,.46);
    const ink=mix(hair,DARK,.373),light=mix(hair,IVORY,.16);
    const fold=(rings,c)=>turn(head,world,0,-.051,0,rings,c,M.cloth,n);
    const line=(points,r,c)=>strip(head,world,points,r,c,M.cloth,4);
    const loop=(x,y,z,r,d,h,c=hair)=>oval(head,world,x,y,z,r,d,h,c,M.flat,fall,mid?4:3);
    if(shape==='straw'){
      // 草帽由檐底返到编边，沿着帽胎收口。帽带、起伏和缝线共用檐口的截线。
      const bee=id==='keeper',r=bee?.812:.916,sections=near?28:mid?18:10;
      const hemp=bee?'#7d5432':'#774632',shadow=mix(color,DARK,.182);
      // 稻田的宽檐向肩部顺下，蜂房的编笠则略向上翻，便于把面网揭到耳后。
      const section=bee?
        [[.488,.439,.591],[r*.851,.784*r,.588],[r,.898*r,.674],[r+.006,.903*r,.734],
          [r*.978,.892*r,.761],[.583,.535,.768],[.574,.525,.833],[.549,.491,.943],
          [.513,.449,1.191],[.396,.354,1.319],[.189,.18,1.512]]:
        [[.492,.445,.616],[r*.851,.779*r,.512],[r,.909*r,.475],[r+.006,.912*r,.546],
          [r*.978,.891*r,.581],[.588,.535,.793],[.576,.524,.849],[.536,.49,1.033],
          [.485,.447,1.286],[.413,.381,1.379],[.286,.261,1.426]];
      const brim=(a,k)=>{
        const [w,d,z]=section[k],f=max(0,(w-.576)*3);
        const roll=f*(.044*sin(3*a+.542)+.057*cos(2*a)+.097*sin(a)+.023*cos(5*a-1.647));
        return [w*cos(a),d*sin(a)-.051,z+roll+.013*cos(2*a+.438)*min(1,1.428-z)];
      };
      const colorAt=(j,k)=>k===2||k===3?stitch:k===6?hemp:k===0?shadow:mix(color,stitch,.113*(1+cos(j*3.28+k*.861)));
      tailored(head,sections,section.length,(j,k)=>brim(TAU*j/sections,k),colorAt);
      for(let j=0;j<sections;j++)head.tri(brim(j*TAU/sections,10),brim((j+1)*TAU/sections,10),[0,-.051,bee?1.656:1.418],color,M.cloth);
      if(near){
        // 编边本身即缝纫的支撑。针脚随帽檐弯曲，内外穿入第 2 与第 3 道编织之间。
        const tie=(j,t)=>brim(j*TAU/sections,2).map((x,k)=>x+t*(brim(j*TAU/sections,3)[k]-x));
        for(let j=1;j<sections/2;j+=2){
          const t=tie(j,.084),v=tie(j+1,.843);
          const r=[.004*cos((j+.5)*TAU/sections),.004*sin((j+.5)*TAU/sections),.018];
          head.tri(t,v,t.map((q,k)=>q+r[k]),hemp,M.cloth);
          head.tri(t.map((q,k)=>q+r[k]),v.map((q,k)=>q+r[k]),v,hemp,M.cloth);
        }
      }
      if(bee){
        // 离箱招待来客时把网翻到耳后。扎边与交织的纱线共用交点，透过空眼能见到头发。
        // 避免把需要特殊透明通道的整片玻璃挂在人物上；远看仍能看清帽檐与收起的下摆。
        const cols=near?24:mid?16:10,steps=near?5:mid?4:2;
        const veil=(j,t)=>{
          const u=j/cols,a=-.117-(PI-.234)*u;
          const ridge=sin(PI*u),wave=sin(PI*7*u),[x,y,z]=brim(a,1);
          const R=.546+.038*wave-.066*ridge;
          const offset=.053*sin(PI*t)*(.423+.577*wave);
          const Z=z-(.669+.564*ridge+.031*wave)*t+.026*sin(PI*t)*cos(PI*u*11);
          return [x*(1-t)+(t*R+offset)*cos(a),y*(1-t)+(t*R+offset)*sin(a)-(.089+.104*ridge)*t,Z];
        };
        const tint=mix(hemp,'#353440',.76);
        for(let j=0;j<cols;j++){
          const a=(k,r=0)=>veil(j+r,k);
          head.quad(a(0),a(0,1),a(.099,1),a(.099),shadow,M.cloth);
          head.quad(a(.839),a(.839,1),a(.947,1),a(.947),j%5===1?shadow:hemp,M.cloth);
          head.quad(a(.947),a(.947,1),a(1,1),a(1),stitch,M.cloth);
          for(let k=0;k<steps;k++){
            const u=.077+.779*k/steps,v=.077+.779*(k+1)/steps;
            const x=(j+k)%2,y=1-x,r=near?.088:.14;
            head.quad(a(u,x-r),a(u,x+r),a(v,y+r),a(v,y-r),tint,M.cloth);
          }
        }
        if(mid)for(const j of [0,cols]){
          const edge=Array.from({length:5},(_,k)=>veil(j,k*.25));
          line(edge,.012,hemp);
          loop(...edge[4],.035,.037,.081,stitch);
        }
      }else if(mid){
        // 束起的鬓发由 hairstyle 衔进耳前，耳后留出帽绳与下颌的负形。
        if(near)for(let j=0;j<3;j++)loop(-.451-.046*j,.228,1+.125*j,.047,.028,.157,'#c49a57');
      }
    }else if(shape==='veil'){
      // 头巾从前额折边收进耳后，后脑的束褶与头顶部共用一张连续布面。
      // 包边下留出露发带，冠顶仍有头骨撑起的弧度。布结下两条余量一长一短。
      const linen=id==='dairy',wideCap=id==='cook',count=near?24:mid?16:9;
      const section=[
        [.469,.428,-.05,.422],[.533,.49,-.047,.419],[.556,.508,-.047,.506],
        [.566,.506,-.056,.549],[.561,.497,-.067,.762],[.492,.447,-.103,1.023],
        [.363,.337,-.139,1.206],[.203,.199,-.153,1.294],[.056,.049,-.148,1.316]
      ];
      const rows=near?section:mid?section.filter((p,k)=>k!==7):section.filter((p,k)=>![2,5,7].includes(k));
      const bands=rows.map(([W,D,C,z],j)=>Array.from({length:count},(_,l)=>{
        const a=l*TAU/count,x=cos(a),y=sin(a),fold=smooth((-y+.116)/1.116);
        const side=x*x,weight=1-smooth((z-.509)/.731);
        const line=(linen?-.151:.115)*x-.031*side-.084*side*weight-(linen?.823:.633)*fold;
        const ridge=(.033*cos(9*a+.721*z)+.021*sin(a*5-.171))*(.411+fold)*weight;
        const crown=smooth((z-.422)/.898),wrap=.076*crown*fold;
        const r=W+(wide+ridge)*weight+.034*sin(PI*crown)*side;
        const tuck=linen?smooth((z-.731)/.481):0;
        return [x*(r-.026*tuck)+.068*crown-.198*tuck,C+y*(D+ridge+wrap+.014*weight*max(y,0))+.024*x*fold-.069*crown-.118*tuck,
          z+.09*max(y,0)*weight+(line-.051*cos(3*a+.344))*weight+(linen?.069:wideCap?.13:0)*smooth((z-.621)/.579)-.047*crown];
      }));
      const piping=mix(color,ink,.267),edging=wideCap?PEARL:mix(color,IVORY,linen?.711:.49);
      loft(head,bands,j=>j===0?piping:j===1?edging:j===2?mix(color,edging,.523):color,M.cloth,'top',
        (k,j)=>k===2&&near&&j%4===1?mix(edging,color,.242):null);
      if(mid){
        // 挤过结口的短带与帽后贴合。翻折时露出温暖的内面，长尾不悬在肩外。
        const knot=mix(color,stitch,.397);
        for(const k of [-1,1]){
          const l=k<0?.696:.561;
          const tape=[[.011,-.539,-.066,.051],[.087,-.614,-.163,.103],[.171,-.517,-.346,.106],
            [.143,-.407,-.455,.117],[.106,-.289,-l,.091]];
          tailored(head,3,5,(j,h)=>{
            const [x,y,z,r]=tape[4-h],s=(j-1.5)/1.5;
            return [k*x+r*s,y+.052*s*s+.035*k*s,z+.081*s*k-.035*cos(PI*s)];
          },(j,h)=>h===0?edging:j===1?knot:color,false);
        }
        oval(head,world,-.012,-.557,-.122,.134,.119,.218,knot,M.cloth,near?7:5,3);
      }
      if(!wideCap)for(const k of (linen?[1]:[-1,1]))plait(parts,i,k,wide,near,mid,hair,ink,linen?'#467678':'#5e8181',cold);
    }else if(shape==='roll'){
      // 帽布压在鬓发上的折痕更紧。陶土色头巾向额侧绕一周，细条在发髻下收拢。
      const artisan=id==='boatwright',soot=id==='charcoal';
      const linen=soot?'#b6aaa0':artisan?'#8a6550':'#dda879';
      const rim=[[.369,.473,.516],[.402,.535,.568],[.502,.569,.561],[.569,.555,.552],
        [.71,.564,.507],[.919,.488,.452],[1.18,.393,.321],[1.246,.208,.197],[1.281,.082,.072]];
      const cloth=near?rim:mid?rim.filter((p,j)=>![3,7].includes(j)):rim.filter((p,j)=>![1,3,4,7].includes(j));
      const rings=cloth.map(([z,w,d])=>Array.from({length:n},(_,j)=>{
        const a=j*TAU/n,c=cos(a),v=sin(a),g=smooth((z-.469)/.775);
        const pinch=sin(7*a-1.4*z)*(.017+.006*v)*g;
        const side=(soot?.142:artisan?-.101:-.072)*g;
        const roll=(soot?-.074:.129)*c+.054*cos(3*a-.411);
        return [c*(w+wide+pinch)+side,v*(d+pinch)-.048-g*(artisan?.126:.082),
          z+roll*(1-.636*g)+(soot?.105:artisan?.067:.016)*g];
      }));
      loft(head,rings,j=>j===0?mix(color,ink,.292):j===1?mix(color,linen,.612):j===2?mix(color,linen,.196):color,M.cloth,'top');
      const k=artisan?-1:1;
      // 布条由帽沿侧边收起，前一瓣压住后一瓣；带尾向耳后藏入鬓发，避免紧贴耳窝的硬线。
      const ends=[[.268,.405,-.283,.064,.048],[.426,.503,-.233,.092,.053],
        [.592,.534,-.174,.11,.07],[.698,.519,-.136,.123,.094],
        [.792,.492,-.173,.085,.108],[.869,.446,-.184,.052,.077]];
      const knot=near?ends:ends.filter((_,j)=>j!==1&&j!==4);
      const wrap=knot.map(([z,x,y,w,h],i)=>Array.from({length:near?8:5},(_,j)=>{
        const a=TAU*j/(near?8:5);
        return [k*x+w*cos(a),y+h*sin(a),z+.064*k*cos(a)-.091*sin(a)];
      }));
      loft(head,wrap,j=>j===2?stitch:j===1?mix(color,linen,.336):mix(color,ink,.166),M.cloth,true);
      if(id==='tiller'){
        // 镜头转到耳后能循发束读到发髻的方向。靠耳一侧收窄，向后上方沿发根束入布底。
        const roll=[[-.476,.373,-.134,.03,.023],[-.352,.42,-.163,.059,.077],
          [-.128,.464,-.194,.103,.115],[.084,.468,-.212,.108,.132],
          [.307,.425,-.271,.104,.123],[.512,.358,-.312,.089,.102],[.676,.251,-.286,.067,.09]];
        const locks=near?roll:roll.filter((_,j)=>j!==1&&j!==5);
        const seg=near?7:mid?5:4;
        for(const side of [-1,1]){
          const wisp=(i,j)=>{
            const [z,x,y,w,h]=locks[j],a=TAU*i/seg;
            return [x*side+cos(a)*w,y+sin(a)*h,z-.083*sin(a)+.043*cos(a)*side];
          };
          tailored(head,seg,locks.length,wisp,(i,j)=>mix(ink,hair,.642+.336*cos(i*TAU/seg*2-j*.894)),true,M.flat);
        }
      }
      if(!artisan){
        // 高髻的发流绕结芯向内回折。窑边把发髻束低，带结和散梢贴着围布，避开炉门。
        const rolls=[[.334,.086,.08,-.351],[.501,.19,.171,-.492],[.679,.248,.202,-.549],
          [.906,.309,.246,-.567],[1.113,.286,.239,-.552],[1.315,.193,.165,-.538],[1.399,.071,.069,-.542]];
        const spiral=near?rolls:mid?rolls.filter((_,j)=>j!==1):rolls.filter((_,j)=>j%2===0);
        const seg=near?16:mid?10:7;
        const plume=(i,j)=>{
          const [z,w,h,v]=spiral[j],a=TAU*i/seg,f=j/(spiral.length-1);
          const turn=a*4+3.91*f,part=1+.063*sin(turn)+.042*cos(3*a+2*f);
          return [(soot?.114:-.118)+.079*cos(4.5*f-1)+w*cos(a)*part,
            v+h*sin(a)*part+.067*f,z*(soot?.927:1.036)+.242*w*sin(a)+.132*w*cos(turn)];
        };
        const tint=(i,j)=>{
          const a=TAU*i/seg,f=j/(spiral.length-1);
          return mix(ink,light,.289+.17*sin(4*a+3.91*f)+.27*f);
        };
        tailored(head,seg,spiral.length,plume,tint,true,M.flat);
        const top=spiral.length-1;
        for(let j=2;j<seg;j++)head.tri(plume(0,top),plume(j-1,top),plume(j,top),mix(ink,hair,.816),M.flat);
      }
    }else if(shape==='felt'||shape==='cap'){
      const wideBrim=shape==='felt',slant=id==='grower'||id==='builder'?-1:1;
      const e=wideBrim?.672:.519,r=id==='miller'?.711:.596;
      if(id==='herder'){
        // 软毡帽前檐遮阳、两翼稍翻，沿帽胎压出浅坑。带子直接织进冠底。
        const cut=near?22:mid?14:9,shade=mix(color,DARK,.394),cord='#9b754b';
        const profile=[[.445,.423,.623],[.693,.639,.558],[.769,.707,.534],[.767,.708,.609],
          [.567,.493,.726],[.536,.467,.774],[.508,.441,.892],[.489,.42,1.203],
          [.426,.361,1.324],[.315,.279,1.36],[.207,.175,1.266],[.048,.05,1.244]];
        const rings=profile.filter((p,k)=>near||![1,5,9].includes(k)).map(([w,d,z])=>Array.from({length:cut},(_,j)=>{
          const a=TAU*j/cut,x=cos(a),y=sin(a),lip=smooth((w-.548)/.182),top=smooth((z-.867)*2.188);
          const crease=.051*top*smooth(1-abs(abs(x)-.451)*3.063)*max(0,y);
          return [(w-crease)*x+.04*top,(d-crease)*y-.043-.057*top,
            z+lip*(.164*x*x+.069*sin(a*3+.829)-.082*y)-.068*top*x];
        }));
        const stripe=near?5:3;
        loft(head,rings,k=>k===stripe?cord:k===stripe-1||k<2?shade:k===stripe+1?mix(color,shade,.478):color,M.cloth,'top');
        if(near){
          const stem=[[-.482,.136,.755],[-.497,.022,.909],[-.496,-.076,1.057],[-.463,-.139,1.159]];
          line(stem,.012,cord);
          for(let j=0;j<3;j++){
            const [x,y,z]=stem[j+1],s=j%2?-1:1,p=[x-.025,y+.063*s,z+.067];
            head.quad(stem[j],p,[x-.007,y+.079*s,z+.169],stem[j+1],j===1?'#9e9958':'#bdac6a',M.flat);
          }
        }
      }else if(id!=='miller')fold([[.463,.521+wide,.519],[.573,e,e*.996],[.691,e+.027,e*.964],
        [.796,.541+wide,.497],[1.096,r,r*.827,0,.085*slant],[1.471,.31,.325,-.037,.166*slant],[1.548,.104,.143,-.072,.181*slant]],
        j=>j===1?stitch:j===3?mix(color,STEEL,.336):color);
      if(id==='miller'){
        bakerBonnet(head,near,mid,true,color);
      }else if(id==='netter'){
        loop(.147,-.052,1.557,.144,.126,.203,stitch);
        if(mid)for(let j=0;j<9;j++)line([[-.448+.113*j,.474-.015*(j-4)**2,.54],[-.42+.111*j,.47-.013*(j-4)**2,.67]],.012,stitch);
      }else if(mid&&id==='builder')line([[-.474,.268,.706],[-.607,.173,1.342],[-.651,.145,1.48]],.027,'#b28257');
    }else if(shape==='hood'){
      // 帽尖跟头转，落在锁骨以下的兜布由肩承重，与长辫共用过肩绑定。手抬起来时
      // 袖山仍可沿帽襟前侧滑过。尾片内折回衣领，坡下近看也不会看到开底的布片。
      const head=parts.plaits||(parts.plaits=new Mesh());
      const deep=id==='coppice',base=[
        [-1.93,.447,-.071,.171],[-1.374,.548,-.082,.218],[-.816,.591,-.035,.291],[-.314,.602,.025,.411],
        [.417,.607,.047,.555],[.876,.586,.031,.469],[1.227,.488,-.021,.345],
        [1.41,.372,-.095,.269],[deep?1.578:1.487,.146,-.198,.224]];
      const hood=near?base:base.filter((r,j)=>[0,2,3,4,5,7,8].includes(j));
      const cloth=mix(color,IVORY,.168),shade=mix(color,ink,.422),hem=mix(color,IVORY,.334);
      const lineColor=mix(color,'#e8d5a2',deep?.491:.373);
      // 羊毛兜帽的分量落在后颈。加宽颈根，把两侧往下挤出的褶子收进肩头；
      // 头顶沿拼缝微偏，留出额前翻边的厚度。帽色不再逐块沿侧面刷成一道白条。
      const peak=deep?-.083:.068;
      const P=(j,k)=>{
        const [h,r,y,fold]=hood[k],a=fold-(PI+fold*2)*j/n;
        const c=cos(a),s=sin(a),t=k/(hood.length-1);
        const d=r+(.025*cos(3.17*a+i)+.023*cos(8*a+t))*(1-t*t)
          +(.021+.028*cos(6*a+h*3+.42*i)+.018*sin(5*a-4*h))*clamp(-h+.23)
          +.033*cos(3.113*a+h*.64)*sin(PI*t);
        const along=smooth((h-.774)*1.246);
        const low=k===0,back=low?max(0,-s):0;
        return [c*d+peak*along,d*s+y-(deep?.077:.054)*along+back*.063,
          h+.043*c+.079*cos(a*3+.29*i+1.851*t)*(1-t)+.047*c*sin(5.1*t)-back*.296];
      };
      for(let j=0;j<n;j++){
        const row=idx=>hood.map((r,k)=>P(idx,k)),a=row(j),b=row(j+1);
        const ns=(p,k)=>norm(p[0],p[1],.57*(k/(hood.length-1)-.447));
        const inner=([x,y,z])=>[x*.507,y*.469,z-.037];
        head.quad(b[0],a[0],inner(a[0]),inner(b[0]),shade,M.cloth);
        for(let k=1;k<hood.length;k++){
          const dye=(idx,t)=>{
            if(!t)return shade;
            const f=idx/n,q=hood[t][0],y=clamp(-q+.28);
            const dart=sin(4.747*PI*f+2.699*q+.34*i)*cos(4.318*q-1.7*f);
            const hue=clamp(.376+.215*sin(3*PI*f+1.726*i+.338*t)+.282*y*dart);
            return mix(mix(color,shade,hue),cloth,clamp(.138*q+.074+.247*y*dart));
          };
          const A=dye(j,k-1),B=dye(j+1,k-1),C=dye(j+1,k),D=dye(j,k);
          const r=a[k-1],u=b[k-1],v=b[k],h=a[k];
          head.triN(r,u,v,ns(r,k-1),ns(u,k-1),ns(v,k),A,B,C,M.cloth);
          head.triN(r,v,h,ns(r,k-1),ns(v,k),ns(h,k),A,C,D,M.cloth);
        }
      }
      // 用两侧边线作帽檐的起、终点。帽冠最后一圈闭合，面板和包边共用所有接缝。
      const first=near?4:3,last=hood.length-1;
      const roof=(k,j)=>{
        const left=P(n,k),right=P(0,k),t=(k-first)/(last-first),u=j/n,a=PI*(1-u),p=sin(a);
        return [left[0]+(right[0]-left[0])*.5*(1+cos(a)),
          left[1]*(1-u)+right[1]*u+p*(.132+.19*sin(t*PI)-.043*t+.026*sin(a*3+.44*i)*(1-t)),
          left[2]*(1-u)+right[2]*u+p*(.164+.029*cos(4*a))*(1-t)];
      };
      for(let j=0;j<n;j++){
        for(let k=first;k<last;k++){
          const a=roof(k,j),b=roof(k,j+1),c=roof(k+1,j+1),d=roof(k+1,j);
          const N=q=>norm(.971*q[0],.421+q[1],(q[2]-.697)*1.137);
          const dye=(idx,t)=>mix(color,cloth,clamp(.532*sin(5*PI*idx/n+.234*t)+.497+.173*(t-first)));
          const A=dye(j,k),B=dye(j+1,k),C=dye(j+1,k+1),D=dye(j,k+1);
          head.triN(a,b,c,N(a),N(b),N(c),A,B,C,M.cloth);
          head.triN(a,c,d,N(a),N(c),N(d),A,C,D,M.cloth);
        }
        const core=[peak,hood[last][2]-(deep?.077:.054),hood[last][0]+.051];
        head.tri(core,P(j+1,last),P(j,last),color,M.cloth);
        head.tri(core,roof(last,j+1),roof(last,j),color,M.cloth);
      }
      if(mid){
        // 沿整条原边卷两次。尺长在等比空间量取，帽侧转入眉弓时镶边保留宽度。
        // 布片、折口和里衬成一条连续曲面，不再把一串管节压在脸旁。
        const edge=[];
        for(let k=0;k<first;k++)edge.push(P(n,k));
        for(let j=0;j<=n;j++)edge.push(roof(first,j));
        for(let k=first-1;k>=0;k--)edge.push(P(0,k));
        let previous;
        for(let j=0;j<edge.length;j++){
          const a=edge[j],b=edge[max(0,j-1)],c=edge[min(edge.length-1,j+1)];
          const x=(c[2]-b[2])/HZ,z=b[0]-c[0],w=Math.hypot(x,z);
          const size=.83+.17*clamp(min(j,edge.length-1-j)*.85);
          const across=(u,v)=>[a[0]+x/w*u*size,a[1]+v*size,a[2]+z/w*u*size*HZ];
          const q=across(-.004,.024),r=across(.021,.032),d=across(.037,-.018);
          if(previous){
            const [A,Q,R,D]=previous;
            if(near){
              head.quad(A,a,q,Q,hem,M.cloth);
              head.quad(Q,q,r,R,lineColor,M.cloth);
            }else head.quad(A,a,r,R,lineColor,M.cloth);
            head.quad(R,r,d,D,mix(hem,shade,.617),M.cloth);
          }
          previous=[a,q,r,d];
        }
      }
    }else if(shape==='curl'){
      // 陶匠将卷发拢向前额，制铃师的头发从两鬓向外翻。每束各有窄根和尖梢。
      const count=near?12:mid?9:6,old=id==='ringer';
      for(let j=0;j<count;j++){
        const a=j*TAU/count;
        if(old&&sin(a)>.47)continue;
        const x=(.406+wide)*cos(a),y=.388*sin(a)-.04,z=.397+.091*sin(2.57*j)+(old?-.141:.103);
        if(!mid){loop(x,y,z,.162,.136,.285,j%3?hair:light);continue;}
        const rows=[],l=near?5:4;
        for(const [u,r,h] of [[0,.011,-1.093],[.21,.073,-.742],[.496,.142,-.041],[.781,.128,.817],[1,.04,1.472]]){
          const swing=(old?.241:.419)*sin(PI*u)*.127,tilt=.181*(u-.382);
          const q=x+swing*cos(a)+tilt*sin(a),p=y+swing*sin(a)-tilt*cos(a);
          rows.push(Array.from({length:l},(_,b)=>{
            const angle=b*TAU/l+u*.714;
            return [q+r*cos(angle),p+r*sin(angle),z+h*.289+r*.211*cos(a-angle)];
          }));
        }
        loft(head,rows,k=>k===0?ink:k===3?mix(hair,light,.572):hair,M.flat);
      }
    }else{
      loop(0,-.46,1.142,.327,.287,.496,ink);
      line([[-.306,-.489,.988],[.528,-.411,1.433]],.024,BRASS);
      loop(.52,-.419,1.44,.051,.064,.176,'#6e9693');
      for(const k of [-1,1])loop(k*.463,.123,-.48,.092,.078,.674,hair);
      if(mid)for(const k of [-1,1]){
        const points=[];
        for(let j=0;j<=10;j++){
          const a=TAU*j/10,u=.177*k+.144*cos(a);
          points.push([u,.507-u*u*.921,-.099+.294*sin(a)]);
        }
        line(points,.014,BRASS);
      }
      if(mid)line([[-.053,.493,-.12],[0,.524,-.051],[.053,.493,-.12]],.018,BRASS);
    }
    if(['netter','herder','boatwright','coppice'].includes(id)){
      // 胡须从真实颊线稍内侧开始。沿下颌逐渐蓬起，再收回喉侧，不架一整条平齐的假颏。
      const length=id==='netter'?.407:id==='herder'?.196:id==='boatwright'?.086:.151;
      const loops=near?20:mid?12:8;
      const cheek=z=>{
        if(!face)return [.276+.14*clamp((z+.75)*1.769),0];
        const A=face.bands;
        let k=1;while(k<A.length-1&&A[k][0]<z)k++;
        const a=A[k-1],b=A[k],t=clamp((z-a[0])/(b[0]-a[0]));
        return [a[1]+(b[1]-a[1])*t,a[3]+(b[3]-a[3])*t];
      };
      const pt=(j,k)=>{
        const a=(j/loops-.5)*PI*1.019,side=sin(a),flank=side*side,front=max(0,cos(a));
        const top=(face?.mouth??-.578)-.126+.471*flank+.023*sin(9.377*a+.472*i);
        const tuft=.042*cos(14*a+.323*i)+.019*cos(5*a-.728*i);
        const bottom=-1.035-length+.447*flank+tuft;
        const z=[top,top-.111,bottom*.61+top*.39,bottom+.061,bottom][k];
        const [w,y]=cheek(z);
        const x=w*side,skin=face?cheekSurface(face.bands,face.rings,x,z):y+.329*front;
        const dx=[-.014,.026,.057,.017,.0][k];
        const pad=dx+.021*cos(a*9+i*.34)*front;
        const r=[w,w,max(.266,w),max(.241,w),.148][k]+pad;
        const d=[skin-.011,skin+.027*front,max(skin+.058*front,.031+.326*front),.008+.277*front,-.066+.16*front][k];
        return [side*r,d,z];
      };
      const rows=near?[0,1,2,3,4]:[0,1,3,4];
      const root=mix(hair,'#7d5542',id==='herder'?.323:.083);
      const fiber=mix(root,IVORY,.146);
      // 络腮处从肤色收进柔短毛，转到下颌底时颜色变暖，细绺沿生长方向落下。
      tailored(head,loops,rows.length,(j,k)=>pt(j,rows[k]),
        (j,k)=>k===0?mix(root,skin,.271):k===rows.length-2?mix(root,ink,.473):
        mix(root,fiber,.447+.303*cos(j*2.169)),false,M.flat);
      if(near){
        const line=(j,k,r)=>{
          const p=pt(j,k),q=pt(j+1,k);
          return [p[0]+r*(q[0]-p[0]),p[1]+r*(q[1]-p[1])+.0016,p[2]+r*(q[2]-p[2])];
        };
        for(let j=2;j<loops-2;j++){
          const start=.12+.32*random(j,i),light=mix(root,fiber,.251+.407*random(i,j));
          head.tri(line(j,1,start),line(j,2,start*.639),line(j,2,start+.311),light,M.flat);
          if(j%3)head.tri(line(j,2,start*.639),line(j,3,start+.088),line(j,2,start+.311),mix(light,ink,.444),M.flat);
        }
      }
      for(let j=0;j<loops;j++){
        const p=pt(j,4),q=pt(j+1,4);
        head.tri(p,[0,-.118,-.798-length*.212],q,ink,M.flat);
      }
      for(const j of [0,loops]){
        for(let k=1;k<rows.length;k++){
          const p=pt(j,rows[k-1]),q=pt(j,rows[k]);
          head.tri(p,q,[p[0]*.688,-.059,-.688],ink,M.flat);
        }
      }
    }
    if(['grower','ringer','netter','builder'].includes(id)){
      for(const k of [-1,1]){
        // 靠近鼻翼的根部埋在皮肤里，末端顺着笑肌向外卷。保留上唇活动的空间。
        const roll=id==='builder'?.095:id==='netter'?.087:id==='grower'?.121:.048;
        const rows=[[.012,.017,.019,.006],[.051,.043,.079,-.021],[.129,.052,.096,-.044],
          [.202,.041,.071,-.054],[.272,.019,.035,.014],[.288,.003,.006,roll]];
        const hairs=near?rows:[rows[0],rows[2],rows[4],rows[5]],n=near?6:4;
        const whisker=hairs.map(([x,r,h,d])=>Array.from({length:n},(_,j)=>{
          const angle=j*TAU/n;
          return [k*x,.389+sin(PI*x/.301)*.017-.982*x*x+r*cos(angle),-.433+d+h*k*sin(angle)];
        }));
        loft(head,whisker,j=>j===0?ink:j===2?light:hair,M.flat,true);
        if(near)head.tri([k*.069,.453,-.463],[k*.106,.45,-.413],[k*.191,.419,-.446],mix(light,IVORY,.152),M.flat);
      }
      if(id==='ringer'&&mid){
        for(const k of [-1,1]){
          const lens=[];
          for(let j=0;j<=10;j++){
            const b=TAU*j/10,x=k*.188+.126*cos(b);
            lens.push([x,.516-.82*x*x,-.237+.226*sin(b)]);
          }
          line(lens,.017,'#6d5340');
        }
        line([[-.063,.516,-.259],[0,.509,-.198],[.064,.516,-.259]],.017,BRASS);
      }
    }

    // 靠近后能看到围裙的工具环、围兜上的磨损、扣眼和披风包边。
    if(!mid)return;
    const leather=id==='potter'?'#a2704b':id==='charcoal'?'#563f32':'#74432b';
    if(a.cut==='apron'){
      const x=id==='boatwright'?.137:-.139;
      apronPocket(torso,x*.62,.181,3.088,3.682,coat,stitch);
      if(id==='potter'||id==='ringer'||id==='boatwright'){
        for(let j=0;j<3;j++){
          const k=x*.62+(j-1)*.071;
          tube(torso,world,[k,.37,3.561],[k+.053,.421-.43*k*k,4.153+j*.119],.023,.03,j===1?BRASS:WALNUT,M.plank,5);
        }
      }
    }else if(a.cut==='hood'||id==='glazier'){
      // 细皮绳从领边贴着衣身下垂。坠子用包边与布相接，不给手里的花与发辫添一条硬横杆。
      const bod=bodice(w);
      const anchor=(x,z)=>{
        let k=4;while(k<bod.length-1&&z>bod[k][0])++k;
        const p=bod[k-1],q=bod[k],t=clamp((z-p[0])/(q[0]-p[0]));
        const width=p[1]+t*(q[1]-p[1]),deep=p[2]+t*(q[2]-p[2]);
        return [x,p[3]+t*(q[3]-p[3])+deep*Math.sqrt(max(.1,1-(x/width)**2))+.008,z];
      };
      const strap=(s,a,z)=>anchor(s*a,z);
      const crest=[strap(-1,.213,5.272),strap(-1,.171,5.086),strap(-1,.11,4.968),
        anchor(0,4.887),strap(1,.11,4.968),strap(1,.171,5.086),strap(1,.213,5.272)];
      for(let k=1;k<crest.length;k++){
        const p=crest[k-1],q=crest[k],c=mix(leather,FORGE,.264);
        torso.quad(p,q,[q[0],q[1]+.006,q[2]-.034],[p[0],p[1]+.006,p[2]-.034],c,M.cloth);
      }
      const mount=(x,y,z)=>[x,.315+y-.109*z,z+4.763];
      turn(torso,(x,z,y)=>mount(x,y,-z),0,0,0,[[-.036,.064,.149],[.014,.071,.164],[.037,.044,.108]],id==='spring'?OLD_TIN:BRASS,M.metal,near?10:7,'top');
      disc(torso,mount,0,.041,0,.039,.093,id==='glazier'?'#914d55':id==='spring'?'#779e9d':TEAL,M.flat,near?9:6);
      if(near&&id==='reaper'){
        // 合襟扣在胸针下方。逐行沿布面三角插值，交叠的麻线不向空中架桥。
        const section=([z,r,d,y])=>[z,r*sin(PI/8),d,y];
        const A=section(bod[2]),B=section(bod[3]),C=section(bod[4]);
        const depth=(x,z,h)=>{
          const p=z<B[0]?A:B,q=z<B[0]?B:C,t=(z-p[0])/(q[0]-p[0]);
          const X=x>0?p:q,Y=x>0?q:p,rise=min(abs(x),X[1]*(x>0?1-t:t));
          const taper=(rise*X[2]/X[1]+(abs(x)-rise)*Y[2]/Y[1])*(1-cos(PI/8));
          return [x,p[2]+p[3]+(q[2]+q[3]-p[2]-p[3])*t-taper+h,z];
        };
        const width=z=>.064+.02*smooth((z-3.77)/.653),hem=mix(coat,shirt,.467),braid=mix(shirt,leather,.344);
        for(const s of [-1,1]){
          const p=(z,w)=>depth(s*(width(z)+w),z,.006);
          let base=3.785;
          for(const z of [3.886,4.211,4.441,4.573]){
            torso.quad(p(base,-.024),p(base,.015),p(z,.015),p(z,-.024),hem,M.cloth);
            base=z;
          }
          for(let j=0;j<4;j++){
            const height=3.858+j*.158,thread=(k,o)=>{
              const z=height+.151*k+o;
              return depth(s*width(z)*(1-2*k),z,.008+(s+.68)*.0014+(k===.5?.003:0));
            };
            for(const t of [0,.5])torso.quad(thread(t,0),thread(t,.025),thread(t+.5,.025),thread(t+.5,0),braid,M.cloth);
          }
        }
      }
    }else{
      // 右手会向前捆麦、执刀。小袋移至后腰，用两只短袢正挂在皮带上。
      const u=.231+w,v=-.302;
      const bag=(x,y,z)=>[u-.659*x+.703*y,v-.632*y-.695*x,2.802+.914*z];
      turn(torso,bag,0,0,0,[[0,.082,.063],[.086,.183,.119],[.399,.229,.126],
        [.627,.195,.108],[.712,.155,.073]],j=>j===0?mix(leather,ink,.26):leather,M.flat,near?11:7);
      const flap=(j,k)=>{
        const t=j*.25-1;
        return bag(t*(.17+.024*k),.142-.062*t*t-.093*k*k,.391+.183*t*t+.342*k);
      };
      for(let j=0;j<8;j++){
        const a=flap(j,0),b=flap(j+1,0);
        torso.quad(a,b,flap(j+1,.22),flap(j,.22),mix(leather,ink,.268),M.cloth);
        torso.quad(flap(j,.22),flap(j+1,.22),flap(j+1,1),flap(j,1),mix(leather,shirt,.192),M.cloth);
      }
      for(const side of [-1,1]){
        const x=side*.087;
        const belt=[[.613,.013],[.737,.018],[.849,.009],[.973,-.027],[1.003,-.081],[.929,-.143]];
        const strap=(j,k)=>bag(x+(j-1)*.033,belt[k][1]-.006*abs(j-1),belt[k][0]);
        tailored(torso,2,belt.length,strap,j=>j?leather:mix(leather,ink,.21),false,M.cloth);
      }
      disc(torso,bag,0,.151,.491,.037,.091,BRASS,M.metal,8);
    }
    // 牧人的翻毛领由肩披下摆直接向内翻折，抬手时不会在袖山里露出独立球面。
    if(!near)return;
    if(female){
      const stone=id==='glazier'?'#80a4a3':id==='reaper'?'#b58a45':'#c59476';
      for(const k of [-1,1]){
        // 耳环的小钉穿耳垂最厚处。朝侧面看仍与耳轮相连，石珠由下托接入。
        turn(head,world,k*(.452+wide),.075,-.331,
          [[-.199,.013,.015,.024,k*.009],[-.152,.045,.046,.021,k*.008],
           [-.103,.041,.042,.019,k*.009],[-.066,.012,.013,.014,k*.006],[-.028,.031,.034,.008,k*.009],[.009,.022,.024]],
          j=>j<2?stone:BRASS,M.metal,6,'base');
      }
    }
  }
  // 工种的手持件按实际腕点安放。只给正在露面的居民建立相应工具和精度的缓存。
  const handcraft=new Map();
  // 旋坯和落针取同一组横截面。近处釉陶的肩比远处剪影圆，不能借用十边旧轮廓。
  const jarSides=16,jarTurns=[[0,.191],[.117,.22],[.231,.249],[.421,.288],[.672,.313],[.864,.305]];
  function jarAt(z){
    for(let j=1;j<jarTurns.length;j++){
      const [h,r]=jarTurns[j],a=jarTurns[j-1];
      if(z<=h)return a[1]+(r-a[1])*(z-a[0])/(h-a[0]);
    }
    return jarTurns[jarTurns.length-1][1];
  }
  // 近身托起时，侧耳从壶肩顺着外弧压在腹部，口卷内收。浅釉只留在水线和瓶颈。
  function shoulderJar(m,h,water){
    const deep=water?'#335563':'#875042',glaze=water?'#568084':'#b76b4e',
      shoulder=mix(glaze,PEARL,.171),milk=water?'#decfa9':'#e4c8a3',ink=water?'#2e5a62':'#7b4236';
    const f=(x,y,z)=>[x*h,y*h,z*h];
    const profile=[...jarTurns.map(([z,r],j)=>[z,r,j<2?deep:j<4?glaze:shoulder]),
      [1.034,.269,glaze],[1.142,.221,glaze],
      [1.176,.202,milk],[1.245,.168,milk],[1.259,.162,deep],[1.362,.147,deep],
      [1.407,.152,shoulder],[1.435,.177,glaze],[1.51,.183,milk],[1.552,.167,milk],
      [1.558,.136,glaze],[1.497,.12,deep],[1.267,.119,mix(deep,DARK,.571)]];
    const n=jarSides;
    const rings=profile.map(([z,r],j)=>Array.from({length:n},(_,i)=>{
      const a=TAU*i/n;
      const lift=j===8||j===9?.009*sin(a*3)+.018*cos(a*5+.24*j):0;
      return f(r*cos(a),r*sin(a),z+lift);
    }));
    loft(m,rings,k=>profile[k][2],M.plaster,true);
    for(const s of [-1,1]){
      const line=[[.159,1.231],[.232,1.279],[.283,1.292],[.321,1.264],[.341,1.196],
        [.345,1.027],[.329,.91],[.277,.796]];
      const ears=line.map(([x,z],j)=>{
        const a=line[max(0,j-1)],b=line[min(line.length-1,j+1)],d=(b[1]-a[1])/HZ,t=b[0]-a[0],l=hypot(d,t);
        const width=j===0||j===line.length-1?.043:.035;
        return Array.from({length:6},(_,i)=>{
          const A=TAU*i/6,R=.021*cos(A);
          return f(s*x+d*R/l,width*sin(A),z-s*HZ*t*R/l);
        });
      });
      loft(m,ears,i=>i===3||i===4?mix(shoulder,milk,.262):glaze,M.plaster);
    }
    // 釉下的两笔水草。按每道轮制横面的弦插值，避免纸片贴在陶面外。
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      if(i===0||j===0||i===8||j===8)continue;
      const stripe=(t,u)=>{
        const a=(i+.5)*TAU/n,k=t<.5?3:4;
        const y0=t<.5?t*2:2*t-1;
        const start=mix(rings[k][i],rings[k][j],u),end=mix(rings[k+1][i],rings[k+1][j],u);
        const p=mix(start,end,y0);
        return [p[0]+.0021*cos(a),p[1]+.0021*sin(a),p[2]];
      };
      const side=i%2?1:-1,delta=.115*side,base=stripe(.092,.5-delta);
      const L=stripe(.5,.245),R=stripe(.5,.755),tip=stripe(.833+.124*random(i,5),.5+delta);
      m.tri(base,R,L,ink,M.plaster);m.tri(tip,L,R,mix(ink,glaze,.16),M.plaster);
    }
  }
  function makeTool(a,quality,parcelled){
    const m=new Mesh(),accent=new Mesh(),f=world,mid=quality>0,near=quality>1;
    const n=near?11:mid?8:6,r=mid?5:4,{id}=a;
    const rod=(q,b,d,c=WALNUT,k=d,g=m)=>tube(g,f,q,b,d,k,c,M.plank,r);
    const tie=(x,y,z,d,c=PEARL)=>spire(m,f,x,y,z,z+.084,d,d,c,M.cloth,n);
    const gold='#b58a48',wheatColor='#e1ba76',clay='#b96b4b';
    if(quality<0){
      const tall=!parcelled&&(id==='herder'||id==='farmer');
      if(tall)rod([0,0,id==='herder'?-3.776:0],[0,0,id==='herder'?3.292:1.5],.06,id==='farmer'?wheatColor:WALNUT);
      else if(!parcelled&&['potter','spring'].includes(id))turn(m,f,0,0,0,[[0,.136],[.41,.24],[.91,.148],[1.163,.107]],id==='potter'?clay:TEAL,M.plaster,6);
      else turn(m,f,0,0,0,[[0,.224,.193],[.51,.351,.262],[.693,.281,.212]],
        id==='glazier'?TEAL:parcelled?SAND:'#ab7748',M.plank,5);
    }else if(parcelled){
      const fabric=a.female?'#866054':'#877057';
      roundBox(m,f,0,0,0,.357,.276,.752,.086,fabric,M.cloth,2);
      box(m,f,-.048,-.283,.021,.047,.283,.763,PEARL,M.cloth);
      box(m,f,-.362,-.041,.019,.362,.043,.771,SAND,M.cloth);
      for(const k of [-1,1])strip(m,f,[[0,.044,.78],[k*.137,.064,.852],[k*.136,.013,.928],[0,.02,.777]],.014,DARK,M.bark,4);
      disc(m,f,0,.289,.467,.074,.191,'#964f39',M.flat,9);
    }else if(id==='farmer'){
      // 束腰不再是一截倒锥。五根长穗穿过双道麻线，麦秆下端高低错开；收束处给掌心实际握持。
      wheat(m,f,0,.007,.453,.803);
      if(near)wheat(m,f,0,.007,.453,.803,false,true);
      if(mid){
        for(let j=0;j<5;j++){
          // 按 wheat 的真实穗秆斜率接回这五根。省去收进麻绳的背片，不用一束无来处的直棍。
          const t=j*2.399+.561*.453,c=cos(t),s=sin(t),r=.092+.029*sin(j*3.2);
          const shade=mix('#af7647','#edd28c',.28+.42*(1+sin(j*3.7))*.5);
          tube(m,f,[r*c,s*r,-.71+.129*cos(j*1.791)],[.021*c,.021*s,-.292],.017,.012,shade,M.flat,4);
          tube(m,f,[.021*c,.021*s,.278],[0,.007,.453],.011,.01,shade,M.flat,4);
        }
      }else{
        rod([0,0,-.64],[0,0,-.291],.078,'#c6965c',.031);
        rod([0,0,.289],[0,.007,.531],.031,'#c39657',.065);
      }
      spire(m,f,0,0,-.326,.336,.0385,.0385,'#b18b5e',M.cloth,mid?9:8);
      for(const z of [-.431,.339])tie(0,0,z,.053,'#835030');
      if(mid)strip(m,f,[[.019,.032,.406],[.111,.062,.431],[.129,.031,.539],[0,.026,.392]],.01,'#a16b45',M.cloth,4);
    }else if(id==='reaper'){
      // 新磨过的短镰贴着身体收起，镰口朝上，避开旁人的行走范围。
      tube(m,f,[0,0,-.427],[0,0,.716],.0401,.0401,'#8e5a36',M.plank,mid?10:8);
      if(mid)for(const z of [-.43,.367])tie(0,0,z,.045,STEEL);
      const arc=(j,k)=>{
        const b=j*.271,r=.253+.047*k*(1-j*.083);
        return [.267-r*cos(b),0,.688+r*2.37*sin(b)];
      };
      for(let j=0;j<10;j++)for(const k of [0,.36])m.quad(arc(j,k),arc(j+1,k),arc(j+1,k?1:.36),arc(j,k?1:.36),k?'#838680':'#d1c6aa',M.metal);
      rod([0,0,.442],[0,0,.696],.049,BRASS);
    }else if(id==='tiller'){
      // 根茎横放在浅筛上，露出根须和切叶茎，筛底正好托在两手上。
      turn(m,f,0,0,0,[[0,.267,.158],[.048,.308,.189],[.232,.359,.229],[.24,.333,.204],[.067,.283,.163]],
        k=>k===1?'#987148':k===2?'#b1946a':'#bf945d',M.plank,mid?9:6);
      if(mid)turn(m,f,0,0,.132,[[0,.34,.216],[.037,.348,.22]],'#855d40',M.cloth,9);
      for(let j=0;j<3;j++){
        const x=(j-1)*.167,y=j===1?.062:-.026,q=x*.429;
        turn(m,f,x,y,0,[[.084,.038,.04,.019,-q*.47],[.177,.111,.094,-.011],[.337,.114,.104],[.407,.048,.052,-.017,q*.43]],
          j=>j<1?'#deccba':j===1?'#ae6052':'#97513e',M.flat,mid?8:5);
        for(let k=0;k<(mid?4:3);k++)(mid?shootLeaf:leaflet)(m,[x+q*.43,y-.017,.384],j+.287+k*1.66,.119,.051,.183+.274*(k%2),k%2?'#557b40':'#799454');
      }
    }else if(id==='herder'){
      rod([0,0,-3.776],[0,0,-.383],.047,WALNUT,.05);
      tube(m,f,[0,0,-.411],[0,0,.526],.0401,.0401,'#a0693e',M.plank,mid?10:8);
      rod([0,0,.499],[0,0,2.72],.048,WALNUT,.054);
      for(const z of [-.44,.433,2.168])tie(0,0,z,.052);
      const hook=b=>[.193-.193*cos(b),0,2.677+.481*sin(b)];
      for(let j=0;j<10;j++)rod(hook(.394*j),hook(.394*(j+1)),.057,FORGE,.054);
    }else if(id==='dairy'){
      turn(m,f,0,0,0,[[0,.293],[.096,.343],[.516,.346],[.601,.311]],k=>k===2?wheatColor:gold,M.flat,n);
      tie(0,0,.409,.351,'#a5793c');
      for(let k=0;k<4;k++)spire(m,f,.197*cos(k*1.72),.169*sin(k*1.72),.587,.609,.029,.029,'#bc8a4a',M.flat,5);
      if(mid)for(let j=0;j<5;j++)disc(m,f,.11*(j-2),.348-.015*(j-2)**2,.219,.019,.055,'#ac8242',M.flat,5);
    }else if(id==='keeper'){
      // 内检时握木框的两端，避免用手指抠到还没封盖的巢房。蜡盖边界顺密集六边形过渡。
      const oak='#936541';
      for(const k of [-1,1])box(m,f,k*.284-.024,-.034,.007,k*.284+.024,.035,.957,oak,M.plank);
      for(const z of [0,.868])box(m,f,-.312,-.047,z,.312,.042,z+.087,oak,M.plank);
      tube(m,f,[-.614,0,.929],[.614,0,.929],.0401,.0401,'#ad8053',M.plank,mid?10:8);
      quad(m,f,-.281,0,.068,.284,0,.875,'#c79551',M.flat);
      const cols=mid?7:5,rows=near?7:mid?6:4,w=.256/(cols-.5),h=.392/(rows*.75+.25);
      for(let j=0;j<rows;j++)for(let k=0;k<cols-(j%2);k++){
        const x=(2*k+1-cols+j%2)*w,z=.476+(j-(rows-1)*.5)*1.5*h;
        const a=random(j+23,k+1),wax=sin(x*11-.71+z*7)*.19+a+j*.029;
        const c=wax<.262?'#724124':wax<.461?'#99602c':wax>.804?'#e1c790':'#c5a46c';
        for(let i=0;i<6;i++){
          const u=i*PI/3,q=u+PI/3,e=.003+(wax>.461?.006:0);
          m.tri([x,.002+.009*(wax>.461),z],[x+w*.891*sin(u),e,z+h*.89*cos(u)],[x+w*.891*sin(q),e,z+h*.89*cos(q)],c,M.flat);
        }
      }
    }else if(id==='grower'){
      turn(m,f,0,0,0,[[0,.263,.18],[.137,.308,.234],[.649,.397,.266],[.681,.314,.203]],WALNUT,M.plank,n);
      for(let j=0;j<4;j++){
        const px=(j%2-.5)*.281,y=(ir(j/2)-.5)*.212,h=.626+.021*j;
        oval(m,f,px,y,h,.139,.114,.291,j%3?'#af543b':'#adb15c',M.flat,mid?7:5,4);
        if(mid)shootLeaf(m,[px,y,h+.245],j,.116,.061,.131,'#74833d');
      }
      for(const z of [.184,.499])turn(m,f,0,0,z,[[0,.324+.165*z,.256+.034*z],[.066,.334+.165*z,.261+.031*z]],SAND,M.cloth,n);
    }else if(id==='coppice'){
      tube(m,f,[0,0,-.392],[0,0,.342],.0401,.0401,'#614732',M.bark,mid?10:8);
      rod([0,0,.336],[.067,.041,1.237],.037,'#74523a',.016);
      for(let j=0;j<9;j++){
        // 插枝从杆中心生长，橡叶上宽下窄。嫩梢小些，低处交错翻向背面。
        const h=.415+j*.092,k=(h-.336)/.901,a=j*2.483+.347*sin(j),w=.073-.0037*j;
        const at=[.067*k,.041*k,h],c=mix('#446836','#b2c56d',.071*j+.184*sin(a)**2);
        const l=.224-.007*j,z=.111+.193*sin(.872*j)+.017*j;
        if(mid)shootLeaf(m,at,a,l,w,z,c,true);else leaflet(m,at,a,l,w,z,c);
      }
      // 手掌托着下批育苗的小钵。底弧仍沿用实测掌面，口沿内折再收回土面。
      // 退让时苗、土与掌心一起走，嫩芽不借用插在地上的植被批次。
      const corner=Math.SQRT1_2;
      const rings=[[-.023,0,'#945130'],[.147-.17*corner,.113*corner,'#b67752'],[.147,.113,'#ba7553']];
      if(near)rings.push([.196,.117,'#985138']);
      if(near)rings.push([.228,.131,'#d09a70']);
      rings.push([.279,.127,'#d89c6a']);
      if(near)rings.push([.286,.104,'#e2b78e']);
      rings.push([.247,.095,'#61402c'],[.264,0,'#452c28']);
      const tune=rings.map(([z,R])=>Array.from({length:n},(_,i)=>{
        const t=i*TAU/n;
        return f(R*cos(t),.034+R*.118/.113*sin(t),z);
      }));
      loft(accent,tune,j=>rings[j][2],M.flat,'polar');
      tube(accent,f,[-.021,.022,.231],[.017,.034,.495],.014,.009,'#677334',M.flat,4);
      const blades=near?shootLeaf:leaflet;
      blades(accent,[.012,.032,.454],.41,.114,.037,.123,'#87a353');
      blades(accent,[.016,.034,.49],3.26,.091,.034,.102,'#afbd62');
    }else if(id==='charcoal'){
      // 轻金属提手做成两边上拱，松木握套横跨四指。避开虎口和桶盖的蒸气口。
      turn(m,f,0,0,0,[[0,.132],[.045,.203],[.119,.205],[.169,.176],[.69,.168],[.771,.211],[.833,.179],[.921,.09],[.962,.078]],
        j=>j===4?'#cb915d':j===1||j===7?WALNUT:STEEL,M.metal,n);
      if(mid)for(let j=0;j<6;j++){
        const t=j*TAU/6;
        tube(m,f,[.19*cos(t),.19*sin(t),.112],[.18*cos(t+.434),.18*sin(t+.434),.717],.012,.012,FORGE,M.metal,4);
      }
      for(const k of [-1,1]){
        strip(m,f,[[k*.19,0,.756],[k*.23,0,1.027],[k*.219,0,1.331],[k*.167,0,1.505],[k*.137,0,1.505]],.015,FORGE,M.metal,5);
        if(mid)oval(m,f,k*.184,0,.766,.038,.04,.081,BRASS,M.metal,7,3);
      }
      tube(m,f,[-.151,0,1.505],[.151,0,1.505],.0401,.0401,'#a06139',M.plank,mid?10:8);
    }else if(id==='netter'){
      // 收起的鱼网从两侧的握绳自然下垂，下缘挂着坠子。两组绳索交错结网。
      const p=(i,j)=>[(i/6-.5)*(.825-.451*j/6),.091*sin(.921*i)+.054*j/6,-.321*j-.472*sin(i*.524)];
      for(let j=0;j<6;j++)for(let i=0;i<7;i++){
        if(i&&i<6&&j%2)continue;
        tube(m,f,p(i,j),p(i,j+1),.009,.009,SAND,M.plank,near?5:4);
        if(i<6)tube(m,f,p(i,j),p(i+1,j),.009,.009,j%2?WALNUT:SAND,M.plank,near?5:4);
      }
      for(const j of [0,2,4,6])oval(m,f,...p(j,6),.043,.044,.103,STEEL,M.flat,5,3);
      for(const i of [0,6]){
        const [x,y]=p(i,0);
        tube(m,f,[x,y,-.025],[x,y,.732],.0401,.0401,'#a68054',M.plank,mid?10:8);
      }
    }else if(id==='boatwright'||id==='builder'||id==='ringer'){
      const bell=id==='ringer',tool=id==='boatwright';
      if(bell){
        turn(m,f,0,0,0,[[0,.218],[.047,.244],[.176,.172],[.521,.134],[.602,.058]],j=>j===1?PIVOT:OXIDE,M.metal,n);
        tube(m,f,[0,0,.572],[0,0,1.371],.0401,.0401,WALNUT,M.plank,mid?10:8);
        oval(m,f,0,0,-.015,.063,.063,.137,STEEL,M.metal,n,3);
      }else{
        const wood=tool?'#aa7549':'#b37455';
        roundBox(m,f,0,0,0,.322,.144,.539,.042,wood,tool?M.plank:M.stone,mid?2:1);
        if(tool){
          for(let j=0;j<4;j++)quad(m,f,-.261,.146,.088+j*.094,.25,.146,.099+j*.094,'#744d34');
          spire(m,f,.126,.024,.514,.583,.027,.038,STEEL,M.metal,n);
          spire(m,f,.126,.024,.572,.597,.042,.046,'#af8c56',M.metal,n);
        }
      }
      // 锤、铃槌和抹刀都以握点为原点，工具头沿 +Z。头长用在下方的接触解算中。
      if(tool){
        rod([0,0,.22],[0,0,.796],.0401,'#8b5938',.0401,accent);
        rod([0,-.106,.724],[0,.128,.724],.072,'#825537',.081,accent);
        rod([0,.103,.724],[0,.13,.724],.083,'#6c5742',.083,accent);
        tube(accent,f,[0,0,-.279],[0,0,.297],.0401,.0401,'#865132',M.plank,mid?10:8);
      }else if(bell){
        tube(accent,f,[0,0,-.279],[0,0,.518],.0401,.0401,WALNUT,M.plank,mid?10:8);
        oval(accent,f,0,0,.643,.056,.053,.122,'#91653f',M.plank,n,3);
      }else{
        tube(accent,f,[0,0,-.278],[0,0,.383],.0401,.0401,WALNUT,M.plank,mid?10:8);
        rod([0,0,.366],[0,.077,.433],.025,BRASS,.024,accent);
        accent.tri([-.112,.094,.363],[.111,.094,.363],[.008,.101,.794],'#b6b1a5',M.metal);
        if(near)accent.tri([-.108,.099,.376],[.009,.102,.783],[-.041,.099,.395],PEARL,M.metal);
      }
    }else if(id==='spring'||id==='potter'){
      const size=id==='potter'?.741:.831;
      if(near)shoulderJar(m,size,id==='spring');
      else if(mid)jug(m,f,0,0,0,size,id==='potter'?clay:'#578484');
      else turn(m,f,0,0,0,[[0,.191*size],[.117*size,.22*size],[.621*size,.314*size],[.918*size,.29*size],[1.47*size,.147*size]],id==='potter'?clay:'#578484',M.plaster,7);
      if(id==='potter'){
        tube(accent,f,[0,0,-.371],[0,0,.323],.0401,.0401,WALNUT,M.plank,mid?10:8);
        tube(accent,f,[0,0,.301],[0,0,.585],.024,.006,FORGE,M.metal,5);
      }
    }else if(id==='miller'){
      turn(m,f,0,0,0,[[0,.219,.153],[.314,.297,.216],[.796,.265,.186],[.922,.123,.108],[1.106,.163,.142]],
        j=>j===3?WALNUT:PEARL,M.cloth,n);
      tie(0,0,.884,.154,WALNUT);
      for(let k=0;k<3;k++)rod([-.021,.207,.221],[.093*(k-1),.203,.647],.026,'#a26b39',.009);
    }else if(id==='glazier'){
      const p=(j,r=.376,v=0)=>[r*cos(j*PI/4),v,.966+r*HZ*sin(j*PI/4)];
      for(let j=0;j<8;j++){
        m.tri([0,0,.966],p(j),p(j+1),['#955955','#679591','#7392a4','#c1985d'][j%4],M.flat);
        rod(p(j),p(j+1),.019,STEEL);rod([0,.01,.966],p(j,.34,.01),.011,PEARL);
      }
      disc(m,f,0,.027,.966,.091,.225,BRASS,M.metal,n);
      for(const k of [-1,1])box(m,f,.156*k-.069,-.037,.041,.156*k+.069,.037,.149,FORGE,M.metal);
    }else if(id==='cook'){
      turn(m,f,0,0,0,[[0,.216],[.211,.283],[.541,.351],[.633,.358],[.648,.294],[.315,.264]],j=>j===3?SAND:'#966449',M.plank,n);
      spire(m,f,0,0,.502,.548,.277,.279,'#b87443',M.flat,n);
      rod([0,0,-.647],[0,0,-.266],.024,WALNUT,.025,accent);
      tube(accent,f,[0,0,-.306],[0,0,.489],.0401,.0401,WALNUT,M.plank,mid?10:8);
      oval(accent,f,0,0,-.643,.077,.056,.133,WALNUT,M.plank,7,3);
    }
    return bindParts({item:m,accent});
  }
  function tradeGesture(m,a,p,t,quality,hands,toWorld,motion){
    const {wave,swing,bob,y,scale,ongoing}=motion;
    const talking=clamp(+p.talk||0),workpiece=p.busy||p.working,bag=!!p.carry&&!workpiece;
    const gesture=(j,point,pitch,s=1)=>{
      const h=hands[j];
      for(let k=0;k<3;k++)h.at[k]+=(point[k]-h.at[k])*s;
      h.pitch+=Math.atan2(sin(pitch-h.pitch),cos(pitch-h.pitch))*s;
    };
    const greet=()=>{
      // 在忙的工人仍把两只手留给工件。空手迎客时，沾泥与面粉的人收手点头，
      // 木匠侧身引向工场，靠水工作的招手。过渡中的掌背始终顺着前臂转，避免穿过 ±π 时反转。
      const hand=hands[0],id=a.id;
      const fold=id==='potter'||id==='miller'||id==='dairy'||id==='tiller'||id==='charcoal';
      const show=id==='builder'||id==='boatwright'||id==='ringer'||id==='coppice'||id==='grower'||id==='farmer';
      const pace=sin((4.711+.227*(a.i%4))*t+2.17*a.i);
      const middle=4*talking*(1-talking),s=fold?.797:show?.923:1;
      // 麦筛上堆着谷穗，抬起手掌从筛旁指向货物，手肘留在内侧。
      const target=id==='farmer'?[-.476-a.w,.576,4.272+.079*wave+bob]:fold?[-.364-a.w,.474,4.142+.097*wave+bob]:show?
        [-.801-a.w,.653+.053*pace,4.386+.127*wave+bob]:
        [-.693-a.w+.077*pace,.394,5.651+.162*wave+bob];
      for(let k=0;k<3;k++)hand.at[k]+=(target[k]-hand.at[k])*talking;
      hand.at[1]+=.134*middle;hand.at[0]-=.086*middle;
      hand.pitch+=(PI+(fold?1.275:show?1.581:2.994+.068*pace)-hand.pitch)*talking;
      hand.turn=1.314+(fold?-1.512:show?-1.696:-1.325+.204*pace)*talking;
      hand.grip=.521*(1-s*talking);
      if(!workpiece&&!bag){hands[1].turn=-1.314;hands[1].grip=.521;}
    };
    if(!bag&&!workpiece){
      if(a.cut==='vest'||(a.cut==='short'&&a.id!=='glazier'))hands[1].at[0]+=.054;
      if(!p.walking&&Math.abs(p.step||0)<.024&&(a.cut==='vest'||a.cut==='hood')){
        // 值守时一掌自然垂落，另一掌松靠腰封。呼吸的幅度由身份和节律决定。
        // 招手与拿起工具仍沿原动作通路，不在换物瞬间自行转腕。
        const side=a.i===10||a.i===11?0:1,s=side?1:-1,h=hands[side];
        const lift=(a.i===13?.609:a.i===11?.534:.431)+.086*sin(.841*t+a.i);
        h.at[0]=s*(.541+a.w-.122*lift+(a.id==='builder'?.097:0));
        h.at[1]+=.307*lift;
        h.at[2]+=(.829+.108*wave)*lift;
        h.pitch+=1.287*lift;
        h.restTurn=s*1.974*lift;
        const other=hands[1-side];
        other.at[1]+=.041*sin(1.387*t+.531*a.i);other.at[2]+=.053*wave;
      }
      if(!p.walking&&Math.abs(p.step||0)<.024&&a.cut==='apron'){
        const tuck=.341+.077*sin(t*.819+a.i);
        const h=hands[1];h.at[0]+=(.456-h.at[0])*tuck;h.at[2]+=(3.774+.084*wave-h.at[2])*tuck;
        h.at[1]+=.311*tuck;h.pitch+=(PI+.859-h.pitch)*tuck;
      }
      greet();
      if(hands[0].restTurn)hands[0].turn+=hands[0].restTurn*(1-talking);
      if(hands[1].restTurn)hands[1].turn+=hands[1].restTurn;
      return;
    }
    const key=a.i*8+(quality+1)*2+(bag?1:0);
    let prop=handcraft.get(key);
    if(!prop){prop=makeTool(a,quality,bag);handcraft.set(key,prop);}
    const place=(k,x,v,z,pitch=0,yaw=0)=>stamp(prop,k,toWorld(x,v,z),y+yaw,pitch,scale);
    const energy=ongoing*(1-.937*talking)*(1-.82*(p.step||0));
    const action=t*(2.138+.154*(a.i%5))+1.391*a.i;
    const lift=energy*(.5+.5*sin(action)),roll=energy*cos(action);
    const angle=.074*swing+.049*roll,id=a.id,dist=quality<0;
    let x=0,v=.652,z=3.782+bob+.043*swing+.126*lift;
    // 把工件局部的承力点转换到街坊坐标。跟着筛盘一道旋转，免得人转过来时手已转走。
    const pin=(side,u,d,h,pitch=0,spin=0,rod=false)=>{
      const ct=cos(pitch),st=sin(pitch),ca=cos(spin),sa=sin(spin),q=d*ct-h*st/HZ;
      const center=[x+u*ca-q*sa,v+u*sa+q*ca,z+d*st*HZ+h*ct];
      if(rod){
        hands[side]=broomHold(side?1:-1,center,rod===true?[st*sa,-st*ca,ct]:rod,id==='keeper'?.614:0);
        return;
      }
      // 掌背朝下。木器放在鱼际和四指根部，拇指自然停在底沿外侧。
      hands[side]={at:center,pitch:pitch-PI/2+.546,turn:spin,support:true,grip:.205,loaded:true};
    };
    const hPalm=quality>0?.316:.28;
    const support=(half,off,h,pitch=0,spin=0)=>{
      for(let j=0;j<2;j++)pin(j,half*(j?1:-1),off,h-hPalm,pitch,spin);
    };
    const clasp=(pt,pitch,turn=0)=>{
      place('accent',...pt,pitch,turn);
      hands[1]=broomHold(1,pt,[sin(turn)*sin(pitch),-cos(turn)*sin(pitch),cos(pitch)],id==='potter'||id==='cook'?0:1.777);
      if(id!=='potter'&&id!=='cook')hands[1].striking=true;
    };
    if(bag||dist&&id!=='farmer'&&id!=='herder'&&id!=='spring'){
      z+=.053*wave;
      if(!dist){v=.802;z+=.431;place('item',x,v,z,.014*wave,angle);support(.216,-.209,0,.014*wave,angle);}
      else{
        place('item',x,v,z,.014*wave,angle);
        for(const k of [-1,1])gesture(k===1?1:0,[x+.371*k,v-.016,z+.303],-1.112);
      }
    }else if(id==='herder'){
      // 牧杖轻触行走地面。落杖时杖尖向前，行进时随脚错开。
      const x0=.641,v0=.408-.214*swing,foot=toWorld(x0,v0+.069,0);
      const base=typeof p.ground==='function'?max(-.392,min(.497,(p.ground(foot[0],foot[1])-p.z)/scale)):0;
      const h=base+.047+.204*Math.abs(swing)+.097*lift;
      const pitch=-.061+.031*wave;
      place('item',x0,v0,h+3.776,pitch);
      if(dist)gesture(1,[x0,v0,h+3.87],-.996);
      else hands[1]=broomHold(1,[x0,v0-.061*sin(pitch)/HZ,h+3.776+.061*cos(pitch)],[0,-sin(pitch),cos(pitch)]);
      greet();
    }else if(id==='farmer'||id==='reaper'||id==='coppice'||id==='charcoal'){
      const lamp=id==='charcoal',crop=id==='farmer';
      x=(crop?.231:lamp?.667:.534)+.041*roll;
      v=(crop?.619:lamp?.543:.437)+.097*lift-(crop||lamp?.081:.143)*swing;
      z=3.594+bob+(crop?.605:.698)*lift;
      const pitch=lamp?.062*wave:crop?.061-.276*lift:-.223+.119*roll;
      // 旋转次序和 stamp 相同。提手沿自左向右的横轴；其余四种杆的握口均沿局部垂直轴。
      const axis=[sin(angle)*sin(pitch),-cos(angle)*sin(pitch),cos(pitch)];
      const h=lamp?1.505:0;
      place('item',x-axis[0]*h/HZ,v-axis[1]*h/HZ,z-axis[2]*h,pitch,angle);
      if(dist)gesture(1,[x+.071,v-.069,z],-1.034);
      else hands[1]=broomHold(1,[x,v,z],lamp?[-cos(angle),-sin(angle),0]:axis);
      if(id==='coppice'){
        // 人从树苗前经过，托着苗钵的手臂顺势靠回腰际，手心与器底一起回收。
        const close=p.carryClose||0;
        const seed=[-.31+.032*close,.55-.083*close,4.108+.45*lift+bob-.291*close];
        gesture(0,seed,-1.38);
        hands[0].support=true;hands[0].grip=.388;
        place('accent',seed[0],seed[1],seed[2]+(dist?.255:quality>0?.228:.218));
      }else if(crop){
        // 左手迎向来人或扶在麦束旁，掌根与右腕之间始终留出宽度。
        gesture(0,[x-.418-.034*roll-.09*talking,v+.061*lift,z+.313+.091*lift+.213*talking],-1.228,.691+.309*energy);
        hands[0].turn=-.598;hands[0].grip=.452-.241*talking;
      }else greet();
    }else if(id==='netter'){
      z=4.196+bob+.338*lift;
      // 沿两根绞绳在网首收紧，底缘的坠子在膝盖前方，不穿过靴尖。
      const alpha=.095*roll,tilt=.068*wave;
      v=.748;
      place('item',x,v,z,tilt,alpha);
      for(const j of [0,1])pin(j,j?.4125:-.4125,.091*sin(.921*j*6),.347,tilt,alpha,true);
    }else if(id==='cook'||id==='potter'||id==='ringer'||id==='builder'||id==='boatwright'){
      const kitchen=id==='cook',bell=id==='ringer',pot=id==='potter',plane=id==='builder';
      x=pot?-.183:bell?-.185:kitchen?-.212:-.081;
      v=kitchen?.883:pot?.85:bell?.789:.814;
      z+=(kitchen||pot?.372:bell?.215:.314)+.051*wave;
      const lean=kitchen||pot?angle:0;
      place('item',x,v,z,0,lean);
      if(bell)pin(0,0,0,.986,0,0,true);
      else pin(0,pot?-.039:kitchen?-.071:plane?-.186:-.132,pot?-.103:kitchen?-.137:plane?-.114:-.15,-hPalm,0,lean);
      if(kitchen){
        // 木勺碗沿内旋。把勺底放到汤面以下，柄端划过掌心。
        const dip=energy*sin(action),stir=.149*roll,swirl=.137*dip;
        const H=z+1.121+.016*wave;
        clasp([x+stir+.033,v+swirl,H],.036*roll);
      }else if(pot){
        // 左掌托底，右手针尖刻在陶腹下沿，最高处也避开已经流下的釉滴。
        const h=.274+.114*lift;
        const s=.741,w=quality>1?jarSides:quality>0?10:7,a=.262+.218*roll;
        const r=s*(quality>1?jarAt(h/s):h<.621*s?.22+.094*(h/s-.117)/.504:.314-.024*(h/s-.621)/.297);
        const rr=.009+r*cos(PI/w)/cos((TAU+a-lean)%(TAU/w)-PI/w);
        const tip=[x+rr*cos(a),v+rr*sin(a),z+h];
        const face=PI*.5+.117+.199*roll,tilt=-1.926+.152*lift;
        const len=.585*sin(-tilt)/HZ;
        clasp([tip[0]+sin(face)*len,tip[1]-cos(face)*len,tip[2]-.585*cos(tilt)],tilt,face);
      }else if(bell){
        // 握上方的铃环，槌端敲下沿。槌头与铃口一触即分。
        const sweep=energy*(1-Math.pow((1+cos(action*1.663))*.5,7));
        const theta=1.319-.248*sweep,hit=z+.133;
        const grip=[x+.268+.643*sin(theta)/HZ+.073*sweep,v-.049,hit+.136+.211*sweep];
        clasp(grip,-1.786+.792*sweep,theta);
      }else{
        // 木槌下落的落点固定在木楔表面。抹刀以同一左掌承托，把湿灰沿砖背抹开。
        const raising=smooth((.5+.5*sin(action*1.992)-.129)/.856);
        const press=1-energy*raising;
        const theta=plane?1.087+.104*roll:1.292;
        const x0=x+(plane?.156+.074*roll:.126),v0=v+(plane?-.034+.023*energy:.024);
        const reach=(plane?.652:.724)/HZ;
        const grip=[x0+sin(theta)*reach,v0-cos(theta)*reach,
          z+.539+(plane?.253:.377)+(plane?.111:.188)*(1-press)];
        const tilt=-PI/2+(plane?.068:.932)*(1-press);
        clasp(grip,tilt,theta);
      }
    }else{
      // 手指留在巢框横档上，靠近上角提起。其余托底，不要从两边握进食物里。
      const glass=id==='glazier',bee=id==='keeper',root=id==='tiller',urn=id==='spring';
      const tilt=.067*wave,spin=angle+(glass||bee?.232*roll:.126*roll);
      v=id==='dairy'?.837:id==='grower'?.789:.729;
      z+=(glass?.292:bee?.061:.481)+(glass||bee?.464:root?.26:.165)*lift;
      place('item',x,v,z,tilt,spin);
      if(bee)for(const j of [0,1]){
        const u=j?1:-1;
        pin(j,u*.481,0,.929,tilt,spin,[-u*cos(spin),-u*sin(spin),0]);
      }
      else if(dist){
        for(let j=0;j<2;j++){
          gesture(j,[(j?1:-1)*.238*cos(spin),v+(j?1:-1)*.238*sin(spin)-.024,z+.527],-1.247);
          hands[j].support=true;hands[j].grip=.443;
        }
      }else support(glass?.156:urn?.121:root?.174:id==='grower'?.18:id==='miller'?.123:.215,
        glass?-.073:id==='dairy'?-.135:urn?-.093:-.128,glass?.041:0,tilt,spin);
    }
    submitModel(m,prop,p.pk);
  }
  const outfits=new Map();
  // 面部剪影由下颌宽、颏长、眼宽高、眼尾、眉峰、唇角、眼距和分发线共同决定。
  // 前十行沿用商铺和路人的 style，余下顺序与港务簿一致。数值单位是模型的格与高度。
  const headScales=[.984,.94,.981,.94,.945,.936,.976,.988,.976,.943,.957,.985,.994,.943,.976,.974,.953,.924,.968,.959,.933,.937,.996,.941,.975,.973,.928,.988];
  const portraits=[
    [.981,.026,.102,.157,.024,.021,.093,-.005,-.229], // 市集
    [1.21,.079,.095,.115,-.038,.026,.107,.008,.17],
    [.86,-.035,.109,.169,.066,.031,.103,-.012,.07],
    [1.02,.053,.093,.149,.027,-.021,.078,.004,.18],
    [1.012,.107,.111,.144,.042,-.022,.058,.009,.187],
    [.973,.122,.102,.147,.029,-.032,.078,-.008,.11],
    [.94,-.008,.099,.163,.065,-.046,.078,-.004,.17],
    [1.19,.004,.099,.116,-.079,.039,.116,.012,0],
    [.92,-.023,.112,.178,.045,.071,.096,.005,-.19],
    [1.13,.108,.103,.104,-.045,.079,.064,.014,.05],
    [1.223,.029,.112,.138,-.067,.028,.099,.018,.09], // 保罗
    [.943,-.016,.101,.177,.055,.018,.116,-.012,-.08],
    [1.255,-.046,.097,.134,-.056,.042,.099,.017,-.22],
    [1.009,.124,.104,.127,-.014,-.024,.108,.009,-.05],
    [1.188,.001,.112,.166,-.028,.036,.128,-.003,.21],
    [.889,.017,.104,.151,.076,.031,.079,-.012,-.09],
    [1.163,.083,.101,.125,.024,-.065,.102,.014,.17],
    [.928,.123,.096,.124,.016,-.015,.042,-.008,-.18],
    [1.057,.03,.101,.151,.054,.018,.085,-.006,.04],
    [1.24,.066,.099,.099,-.092,.063,.083,.011,.04],
    [1.19,.112,.095,.132,.042,-.071,.059,-.002,-.04],
    [.87,.118,.103,.153,-.032,.033,.048,-.012,.23],
    [1.23,-.031,.109,.157,-.053,.083,.132,.017,-.13],
    [1.08,.034,.109,.133,.035,.049,.091,.009,-.18],
    [.86,.061,.095,.158,.071,-.004,.066,-.011,.19],
    [1.05,.116,.097,.107,-.063,.079,.096,.008,.26],
    [1.26,.072,.098,.144,.024,-.086,.046,.004,-.09],
    [1.16,-.016,.114,.149,-.022,.037,.137,.006,.04]
  ];
  // 除了骨相，每人有自己的眼睑开度、惯常嘴角、嘴宽、眉尖朝向、视线节拍和鼻梁。
  // 值沿用港务册顺序。动作改变这些量，赶路、做活和打招呼不用同一张笑脸。
  const expressions=[
    [.861,.442,.094,-.019,1.063,.79],  // 比安卡
    [.78,.38,.126,.026,.83,1.25],
    [.962,.316,.09,.033,.79,.81],
    [.831,.139,.089,-.017,.92,.99],
    [.856,.29,.089,.021,.936,.941],
    [.858,.238,.087,.008,.72,1.09],
    [.99,.32,.102,.049,1.16,.87],  // 驿使
    [.72,.57,.113,.009,.77,1.03],
    [1.03,.24,.086,-.032,.94,.76],
    [.73,-.24,.097,.028,.68,1.16],
    [.818,.372,.128,.016,.718,1.156], // 港外麦田
    [.982,.481,.098,-.016,1.124,.734],
    [.804,.194,.094,-.041,.842,.988],
    [.746,.088,.112,-.034,.789,1.264],
    [.897,.594,.123,.051,1.173,.938],
    [.946,.217,.084,.026,.962,.789],
    [.838,.373,.122,-.024,.879,1.198],
    [.808,.088,.119,-.019,.781,1.073],
    [.902,-.014,.084,.037,1.109,.814],
    [.74,.52,.114,.015,.72,1.19],  // 渔夫
    [.77,-.03,.105,-.024,.95,1.05],
    [.94,.05,.081,.018,.91,1.04],
    [.92,.49,.119,-.031,1.01,.93],
    [.94,.15,.092,.026,1.11,.88],
    [.87,.12,.093,.026,.69,.78],
    [.84,.48,.101,.018,.76,1.21],
    [.81,-.09,.112,-.043,.88,1.08],
    [.85,.47,.128,.008,.92,.95]
  ];
  // 头部绕水平轮廓建模。脸颊从耳根向嘴角内收，颧骨的温度和额前阴影跟随顶点。
  // 沿着面颊的真实三角面取深度。静态妆线和眨眼、眼球转动共用，防止斜看时眼底露黑缝。
  function cheekSurface(bands,rings,x,z){
    let k=1;while(k<bands.length-1&&bands[k][0]<z)k++;
    const a=bands[k-1],b=bands[k],t=clamp((z-a[0])/(b[0]-a[0]));
    // 面部妆线落在实际颊部的两个三角上。用理想椭圆抬嘴角会在侧脸分出一排悬点。
    for(let j=0,n=rings[0].length>>1;j<n;j++){
      const A=rings[k-1][j],B=rings[k-1][j+1],C=rings[k][j+1],D=rings[k][j];
      const ax=A[0]+(D[0]-A[0])*t,bx=B[0]+(C[0]-B[0])*t;
      if(x<bx||x>ax)continue;
      const cx=A[0]+(C[0]-A[0])*t,cy=A[1]+(C[1]-A[1])*t;
      const y=x>cx?cy+(x-cx)*(A[1]+(D[1]-A[1])*t-cy)/(ax-cx):
        x<cx?cy+(cx-x)*(B[1]+(C[1]-B[1])*t-cy)/(cx-bx):cy;
      return y;
    }
    const y=a[3]+(b[3]-a[3])*t,d=a[2]+(b[2]-a[2])*t,w=a[1]+(b[1]-a[1])*t;
    return y+d*Math.sqrt(max(.027,1-(x/w)**2));
  }
  function portrait(parts,i,near,mid,wide,female,skin,hair,iris){
    const {head,open,blink}=parts,[jaw,chin,eyeW,eyeH,tip,brow,smile,gap]=portraits[i];
    const [lid,kind,lineWidth,asym,tempo,snout]=expressions[i];
    const older=[1,7,9,19,25].includes(i),wrinkled=older||i===13;
    const mw=lineWidth*(i===11||i===14||i===10?.708:older?.839:female?.808:.797);
    const ink=mix(hair,'#4a302e',older?.639:.767),shadow=mix(skin,'#a4574b',.186);
    const blush=mix(skin,'#fc826b',.454),lip=mix(shadow,'#833d38',.663);
    // 颧弓、双颊和下颌各自定形。磨坊姑娘与菜圃的圆颊走宽弧，护林人和养蜂人的下颌更短促。
    const jawWidth=jaw-.99,full=older?.013:i===12||i===14||i===22?.009:i===15||i===17?-.009:0;
    const arch=i===10?.011:i===11?.006:i===14?.016:i===17||i===21?-.008:0;
    // 下颌从耳前收至颏，再向后包住颈窝。靠肩的角色用同一个环接续颈部。
    const joined=i>=10&&mid;
    const cheeks=[[-.964-.816*chin,.108*jaw,.179,.083],[-.897-chin*.846,.169*jaw,.218,.101],
      [-.784-chin*.846,.237+.149*jawWidth+.471*full,.259,.082],[-.584-chin*.472,.339+jawWidth*.173+full,.301,.069],
      [-.348,.398+jawWidth*.061+full*.446+arch,.371,.025],[-.163,.433+full*.22+arch*.61,.394,.006],
      [.092,.444,.401,0],[.395,.432,.381,-.017],[.708,.304,.264,-.034],[.948,.095,.091,-.043]];
    for(const p of cheeks)p[1]+=wide;
    if(joined)cheeks[0][1]=max(cheeks[0][1],.119);
    const bands=near?cheeks:cheeks.filter((p,j)=>(mid?[0,1,2,3,4,5,6,8,9]:[0,3,4,6,8,9]).includes(j));
    const quay=i<6;
    // 鼻梁接入面颊本身。旧的独立八棱锥在柜前会投下两道很硬的灰边，仰看还有空底。
    // 在鼻尖与鼻底分别插一圈，近看光线沿正中两条柔和的弧线滑过。
    if(near){
      const section=(a,b,t)=>a.map((v,j)=>v+(b[j]-v)*t);
      bands.splice(4,1,section(cheeks[3],cheeks[4],1-.036/(cheeks[4][0]-cheeks[3][0])),cheeks[4],section(cheeks[4],cheeks[5],.251));
      // 下颌到颊骨的切线不能在下巴尖处折断。按相邻两段斜率补两道软过渡。
      for(const k of [3,2]){
        const [a,b,c,d]=bands.slice(k-1,k+3),t=k===3?1-.038/(c[0]-b[0]):.5;
        const half=section(b,c,t),span=(c[0]-b[0])*.5*t*(1-t);
        for(let q=1;q<4;q++)half[q]+=span*((c[q]-a[q])/(c[0]-a[0])-(d[q]-b[q])/(d[0]-b[0]));
        bands.splice(k+1,0,half);
      }
    }
    if(near||joined)bands.unshift([-.995-.786*chin,joined?max(.122,.119*jaw):.119*jaw,.151,.019]);
    const n=near?24:mid?16:7,crust=mix(skin,'#f2a684',.216),light=mix(skin,'#ffddb9',.367);
    // 两颊用肤色渐变代替悬在脸上的小圆片。脸部的光照仍取自所在场景。
    let prev,ns,cols;
    const rings=bands.map(([z,w,d,y])=>Array.from({length:n},(_,j)=>{
      let u=TAU*j/n;
      const edge=abs(j-n/4),bridge=near&&edge===1;
      const dome=bridge?smooth((z+.416)*16)*smooth((-.224-z)*17):0;
      // 鼻翼各用一个点。过鼻尖后迅速把密排的经线还给面颊，侧脸下半部不留下长直棱。
      if(near&&edge>0&&edge<6){
        const angle=[0,.096-.009*dome,.266,.539,.881,1.224][edge];
        const noseBand=smooth((z+.654)*3.683)*smooth((.121-z)*3.949);
        u+=(PI/2+Math.sign(j-n/4)*angle-u)*noseBand;
      }
      // 鼻根从眼睛内侧渐起，接到鼻尖再迅速折回人中。正脸只留下柔和鼻底，侧面保留轮廓。
      const rise=z<-.348?smooth((z+.469)*8.264):smooth((-.11-z)*4.202);
      const nose=mid&&edge<=1?rise*(.0342+.0166*snout)*(edge===0?1:near?.268+.219*dome:0):0;
      const lip=mid?.011*max(0,1-abs(z+.567)*9.2)*max(0,1-abs(cos(u))*2.97):0;
      return [w*cos(u),y+d*sin(u)+nose+lip,z];
    }));
    for(let k=0;k<bands.length;k++){
      const row=rings[k],lower=rings[max(0,k-1)],upper=rings[min(k+1,rings.length-1)];
      const normals=row.map((p,j)=>{
        const [u,v,w]=unitCross(row[(j+n-1)%n],row[(j+1)%n],lower[j],upper[j]);
        if(near&&j<=n/2){
          // 轮廓的真实切线只取同一个方位。鼻翼两侧排点较密，不把相邻行的横向滑移算成颊纹。
          const a=bands[max(0,k-1)],b=bands[min(k+1,bands.length-1)];
          const [,X,Y]=bands[k],x=p[0]/X,y=Math.sqrt(max(0,1-x*x));
          const slope=(Y*x*x*(b[1]-a[1])+X*y*(b[3]-a[3]+y*(b[2]-a[2])))/((b[0]-a[0])*.4081);
          const side=clamp(abs(p[0])*5.747);
          const surface=norm(Y*x,X*y,-slope*(.486+.217*side));
          const nose=.346*smooth((.074-abs(p[0]))*24)*smooth((p[2]+.459)*23)*smooth((-.164-p[2])*15);
          return norm(surface[0]*(1-nose)+u*nose,surface[1]*(1-nose)+v*nose,surface[2]*(1-nose)+w*.892*nose);
        }
        return norm(u,v,w*.892);
      });
      const colors=row.map(([x,y,z])=>{
        const apple=clamp(1-((z+.371)*3.531)**2)*clamp(1-((abs(x)-.263)*5.913)**2)*clamp(y*5);
        const tone=clamp((-z-.634)*2.215)+clamp((z-.064)*1.464)*.446;
        const nose=mid&&abs(x)<.054&&y>.38?smooth((-.301-z)*12.74)*clamp((z+.449)*18):0;
        const turn=mid&&y>.34&&z<-.307&&z>-.53?smooth(1-abs(x)*23)*smooth(1-abs(z+.438)*10.74):0;
        const base=mix(mix(light,crust,clamp(1-y*2.6)),shadow,tone);
        const hue=near&&abs(x)<.026&&y>.34&&abs(z+.302)<.023?mix(base,'#ffebd1',.418):base;
        const warmth=i===11||i===12?1:i===15?.934:kind>.07?.864:.714;
        return mix(mix(mix(hue,shadow,nose*.86),shadow,turn*.759),blush,apple*warmth);
      });
      for(let j=0;j<n;j++){
        const h=(j+1)%n;
        // 保留下颌、耳根和发际口。枕骨和额上段由发丛与冠巾实面围合。
        if(near&&k===rings.length-1)continue;
        if(near&&k>0&&j>n*.5&&h&&prev[j][2]>-.35&&row[j][2]<.731)continue;
        if(k>0){
          head.triN(prev[j],prev[h],row[h],ns[j],ns[h],normals[h],cols[j],cols[h],colors[h],M.flat);
          head.triN(prev[j],row[h],row[j],ns[j],normals[h],normals[j],cols[j],colors[h],colors[j],M.flat);
        }
        if(j>0&&h&&(k===0&&!joined||k===rings.length-1))head.tri(row[0],row[k?j:h],row[k?h:j],shadow,M.flat);
      }
      prev=row;ns=normals;cols=colors;
    }
    const face=(x,z,h=0)=>[x,cheekSurface(bands,rings,x,z)+h,z];
    // 共享曲面法线。薄眼线、眼白、虹膜与嘴角之间的高度差仅几个千分格。
    const normal=([x,y,z])=>norm(1.97*x,.969,max(-1,min(1,(z+.066)*1.213)));
    const tri=(mesh,a,b,c,x,y=x,z=x)=>mesh.triN(a,b,c,normal(a),normal(b),normal(c),x,y,z,M.flat);
    const brush=(mesh,pts,width,col,depth=.011)=>{
      let a,b;
      for(let j=0;j<pts.length;j++){
        const [x,z,k=1]=pts[j],p=pts[max(0,j-1)],q=pts[min(pts.length-1,j+1)],dx=q[0]-p[0],dz=(q[1]-p[1])/HZ;
        const r=width*k/(hypot(dx,dz)||1);
        const l=face(x-dz*r,z+dx*r*HZ,depth),u=face(x+dz*r,z-dx*r*HZ,depth);
        if(a){tri(mesh,a,l,u,col);tri(mesh,a,u,b,col);}
        a=l;b=u;
      }
    };
    function dot(mesh,x,z,w,h,c,level=.013,n=9,xTop=0,bottom=c){
      const ctr=face(x,z,level+.0017),middle=mix(c,bottom,.428);
      let p,tone;
      for(let j=0;j<=n;j++){
        const a=j*TAU/n,s=sin(a);
        const q=face(x+w*cos(a)+s*xTop,z+h*s,level);
        const col=c===bottom?c:mix(c,bottom,.5-.5*s);
        if(j)tri(mesh,ctr,q,p,middle,col,tone);
        p=q;tone=col;
      }
    }
    const mouth=(quay?-.553:-.571)-chin*.528;
    const h=(i===1?-.099:quay?-.126:-.083)-.282*chin;
    const eyePos=.17+.247*wide+gap,eye=eyeH*lid*(older?.861:female?.837:.849)+(older?.016:.0);
    const eyes=mid?parts.gaze=new Mesh():open;
    const brows=mid?parts.brows=new Mesh():head;
    const lidArch=older?.906:quay?.896:i===13||i===17?1.029:i===11||i===15?.808:i===12?.893:female?.827:.893;
    const eyeLight=mix('#ffefd6','#fffdf0',.625);
    for(const s of [-1,1]){
      const x=s*eyePos;
      if(mid&&i!==6){
        // 耳甲与卷曲的耳轮由同一片面连接。后缘藏进鬓发，耳垂和耳饰留在外侧。
        // 鱼市店主的耳朵只有少许边缘从齐耳发下露出。保留耳轮轮廓和耳钉，不刻里面的耳褶。
        const carved=near&&i!==0,n=carved?11:6;
        const rim=(j,k)=>{
          const a=j*TAU/n,u=cos(a),v=sin(a);
          const r=[.839,1,.711,.389,.124][k];
          const x=[.35,.469,.495,.481,.482][k]+wide+.015*v;
          return [s*x,.053+s*r*u*(.079+.013*v)-.017*v,-.173+r*v*(.217-.013*s*u)];
        };
        const levels=carved?[0,1,2,3,4]:[0,1,3,4];
        tailored(head,n,levels.length,(j,k)=>rim(j,levels[k]),(j,k)=>k===0?shadow:k===1?skin:blush,true,M.flat);
        for(let j=0;j<n;j++)head.tri(rim(j,4),rim(j+1,4),[s*(.465+wide),.053,-.173],blush,M.flat);
        if(!parts.resting&&(i===0||i===2))oval(head,world,s*(.458+wide),.094,-.389,.038,.038,.093,IVORY,M.metal,6,3);
        if(near&&[0,2,4,7,11,12,16,23,27].includes(i))
          for(let j=0;j<3;j++)dot(head,s*(.213+j*.035),-.327-.078*random(i,j),.006,.014,mix(shadow,lip,.316),.009,5);
        if(near&&wrinkled){
          const q=x+s*(eyeW+.006),c=mix(skin,shadow,.844);
          brush(head,[[q,h-.068,.1],[q+s*.033,h-.084,.98],[q+s*.055,h-.119,.1]],.005,c);
          brush(head,[[x-s*.047,h-eye-.09,.1],[x+.017*s,h-eye-.115,.71],[x+s*.079,h-eye-.054,.14]],.0047,c);
        }
      }
      if(parts.resting){
        // 闭眼时眉尾放松，眉间不再拧起。不同眉形和眼距延续白天的轮廓。
        const tint=mix(mix(hair,ink,.61),skin,.151),r=h+.251+.21*brow+s*asym*.195;
        brush(brows,[[x-s*.092,r,.18],[x-s*.038,r+.041,1],[x+s*.028,r+.046,.94],
          [x+s*.092,r+.012,.552],[x+s*.119,r-.025,.081]],female?.0079:older?.013:.0096,tint,.012);
      }else if(!mid){
        dot(open,x,h,eyeW,eye+.04,ink,.013,8);
        dot(open,x,h-.021,eyeW-.007,eye+.017,'#f9e9ce',.024,8);
        dot(open,x-.005*s,h,eyeW*.654,eye,mix(iris,ink,.36),.037,7);
        dot(open,x-.019,h+.072,.023,.056,'#faf0dc',.048,6);
      }else{
        const top=[],bottom=[],n=near?14:8;
        let prev;
        const tau=tip*(older?.467:.713)+.024*s*asym;
        const bw=eyeW*(female?.926:.91);
        const k=lidArch;
        for(let j=0;j<=n;j++){
          const u=-cos(PI*j/n),d=sin(PI*j/n),a=x+u*s*bw;
          const v=h+tau*u-.015*u*u;
          const L=[a,v+(eye+.02)*d**(k+.189)*(1+.074*u),.096+1.11*d];
          const B=[a,v-(eye+.015)*d**(1.245-.134*lid),.1+.749*d];
          // 沿眼睑逐纵列铺眼白，内外眼角收成单点。长扇面虽然端点在脸外，片心仍会被颊部截断。
          const core=face(a,v+.005*d,.0104),upper=face(a,L[1],.008),lower=face(a,B[1],.008);
          if(j>1){
            tri(open,prev.core,prev.upper,core,eyeLight,'#dac7bc',eyeLight);
            tri(open,prev.core,core,prev.lower,eyeLight,eyeLight,'#fbefdf');
          }
          if(j&&j<n){
            tri(open,core,prev.upper,upper,eyeLight,'#dac7bc','#dac7bc');
            tri(open,core,lower,prev.lower,eyeLight,'#fbefdf','#fbefdf');
          }
          prev={core,upper,lower};
          top.push(L);bottom.push(B);
        }
        const lash=female?.021+.16*tip:.012+.049*tip;
        top.push([x+s*(bw+.011),h+tau+.015,.581],[x+s*(bw+lash),h+tau+.067,.035]);
        brush(open,top,female?.0071+.022*tip:older?.0073:.0067,mix(ink,hair,.19),.018);
        // 下眼缘只从外眼角浅浅带出，平视时不再有一截横线贴在眼球下方。
        const tail=bottom.slice(-Math.ceil(n*.316)).map(([x,z,p],j)=>[x,z,p*(.08+.92*clamp(j*.47))]);
        brush(open,tail,older?.0036:female?.0032:.0029,mix(ink,skin,older?.411:female?.39:.583),.014);
        if(female&&near){
          const p=top[n-2];brush(open,[p,[p[0]+s*.019,p[1]+.036,.058]],.0053,ink,.019);
        }
        const u=x-(quay?.007:.005)*s,r=bw*(older?.49:quay?.589:.584+.026*tip+.159*(lid-.856)),R=eye*(quay?.918:.906);
        const rim=mix(iris,'#5d382f',.329),lit=mix(iris,i%3===0?'#efc580':'#e9b476',quay?.696:.777);
        dot(eyes,u,h-.001,r,R,rim,.014,near?18:12,0,mix(iris,ink,.215));
        dot(eyes,u,h-.008,r*.889,R*.854,mix(iris,ink,.52),.018,near?16:10,0,lit);
        dot(eyes,u,h+.008,r*(quay?.471:.476),R*(quay?.568:kind<.127?.569:.59),'#372630',.021,near?12:8);
        if(near){
          const gleam=mix(lit,'#ffdda7',.338);
          brush(eyes,[[u-.596*r,h-.459*R,.136],[u-.343*r,h-.648*R,.796],[u+.05*r,h-.704*R,1],
            [u+.411*r,h-.622*R,.773],[u+.619*r,h-.479*R,.085]],.005,gleam,.024);
        }
        // 上睑下的一点窗光和下缘反光分开。远档放大主光，次要小点不画成灰线。
        dot(eyes,u-r*(.371-.48*tip),h+R*(.321+kind*.156),near?(older?.014:.0151+.005*kind):.019,R*(near?.281+.044*kind:.313),'#fff9e7',.028,near?8:6,.0035*s);
        if(near)dot(eyes,u+r*.461,h-R*.441,.0096,.021,'#fff0cd',.027,5);
        const high=h+eye+(quay?.138:.136)+s*asym*.714-.024*max(0,brow*13);
        const tint=older?mix(hair,ink,.347):mix(mix(hair,ink,.463),skin,.12);
        brush(brows,[[x-s*.09,high+brow,.395],[x-s*.043,high+.034+brow*.593,1],
          [x+s*.025,high+.054-brow*.257,.9],[x+s*.068,high+.029-brow*.68,.637],[x+s*.106,high-.009-brow,.233],[x+s*.121,high-.047-brow,.047]],
          female?.0078:older?.014:.011,tint,.013);
        if(near)brush(head,[[x-s*.079,h+eye-.005,.057],[x-s*.047,h+eye+.063,.217],
          [x+s*.033,h+eye+.082,.677],[x+s*.071,h+eye+.049+tau,.118]],.0047,mix(skin,shadow,.901),.007);
      }
      brush(blink,[[x-s*.091,h-.037,.197],[x-s*.034,h-.056,.928],[x+s*.027,h-.053,1],
        [x+s*.084,h+.68*tip-.026,.637],[x+s*.108,h+.68*tip+.017,.151]],.0081,ink,.013);
      if(!parts.resting&&(i===7||i===3)){
        const bridge=Array.from({length:mid?19:11},(_,j)=>{
          const a=TAU*j/(mid?18:10);
          return [x+.14*cos(a),h+.298*sin(a)];
        });
        brush(head,bridge,.01,i===3?SLATE:BRASS,.065);
        if(mid)strip(head,world,[[x+s*.137,.341,h],[s*.409,.224,h+.067],[s*(.438+wide),.066,h+.106]],.0096,FORGE,M.metal,4);
      }
    }
    if(!parts.resting&&(i===7||i===3))brush(head,[[-.041,h-.003],[0,h+.048],[.041,h+.002]],.011,BRASS,.066);
    const lips=mid?parts.lips=new Mesh():head;
    const line=[];
    for(let j=-4;j<=4;j++){
      const u=j/4;
      line.push([u*mw,mouth+(.009+.398*smile*kind)*u*u+asym*u*.503+.007*cos(3.44*u+.49*i)+.007*sin(1.55*u+.382*i),1-.909*u**4]);
    }
    brush(lips,line,mid?.0059:.0077,lip,mid?.005:.013);
    if(near){
      // 鼻尖下一笔短暖影，靠嘴的一端轻收，不把人中勾成一条直线。
      brush(head,[[-.021,-.399,.136],[-.009,-.405,.913],[.011,-.402,.146]],.0045,mix(shadow,lip,.176),.0048);
      brush(head,[[-.015,-.422,.04],[-.003,-.441,.891],[.014,-.434,.06]],.0062,mix(skin,shadow,.627),.0034);
      // 唇形与说话节律共用轮廓，人物停止交谈便合口。
      const voice=parts.voice=new Mesh();
      // 招呼时嘴角先提起，再沿下颌打开。说话的口型不另贴一个暗色圆孔。
      const v=(j,k)=>{
        const u=j/6-1,d=1-u*u;
        const lift=quay?kind*.078+.016:.011+.672*kind*smile;
        const open=i===5?.711:i===1?.761:i===3?.827:i===13?.735:i===14?1.096:i===17?.728:i===18?.86:1;
        return face(mw*u,mouth+lift*(1-d)+d*open*[.066,.048,.003,-.066][k]-.016*asym*u,.007+.004*d);
      };
      for(let j=0;j<12;j++)for(let k=0;k<3;k++){
        const c=k===0?'#f5d6ba':k===1?'#703b39':'#c1695d';
        if(j)tri(voice,v(j,k),v(j+1,k),v(j,k+1),c);
        if(j<11)tri(voice,v(j,k+1),v(j+1,k),v(j+1,k+1),c);
      }
    }
    if(mid)return {bands,rings,eyePos,h,mouth,smile,mw,tempo,tip,asym,eye,
      half:eyeW*(female?.926:.91),upper:lidArch+.189,
      bottom:1.245-.134*lid,slant:tip*(older?.467:.713)};
  }
  function apronPocket(torso,cx,w,base,top,coat,trim){
    const cloth=mix(coat,DARK,.134),ink=mix(cloth,PEARL,.532);
    const point=(j,k)=>{
      const v=j/4-1,x=cx+w*v;
      const y=.419-.79*x*x-.031*v*v-.018*abs(k-1);
      const z=[base+.13*v**4,top-.106,top][k]+.024*sin(v*PI);
      return [x,y,z];
    };
    for(let j=0;j<8;j++){
      for(let k=0;k<2;k++){
        const a=point(j,k),b=point(j+1,k),c=point(j+1,k+1),d=point(j,k+1);
        torso.quad(a,b,c,d,k?trim:cloth,M.cloth);
        if(!k){
          const seam=(p,q,u,r)=>[p[0]+(q[0]-p[0])*u,p[1]+(q[1]-p[1])*u+.008,p[2]+(q[2]-p[2])*u+r];
          torso.quad(seam(a,b,.08,.033),seam(a,b,.716,.033),seam(a,b,.716,.051),seam(a,b,.08,.051),ink,M.cloth);
        }
      }
    }
    for(const j of [0,8]){
      const a=point(j,0),b=point(j,2);
      torso.quad(a,b,[b[0],b[1]-.134,b[2]],[a[0],a[1]-.134,a[2]],cloth,M.cloth);
    }
  }
  // 绕肩、腰和裙摆的连续布面。光线从相邻裁片的起伏取样，褶根稍暗，包边保留单独颜色。
  // 环的最后一点直接取首点，避免在背面留出一道因法线不同造成的硬缝。
  function tailored(m,n,rows,point,dye,loop=true,mat=M.cloth){
    const count=loop?n:n+1;
    const grid=Array.from({length:count},(_,j)=>Array.from({length:rows},(_,k)=>point(j,k)));
    const surface=grid.map((r,j)=>r.map((p,k)=>{
      const a=grid[loop?(j+n-1)%n:max(0,j-1)],b=grid[loop?(j+1)%n:min(n,j+1)];
      return unitCross(a[k],b[k],r[max(0,k-1)],r[min(rows-1,k+1)]);
    }));
    for(let j=0;j<n;j++){
      const u=loop?(j+1)%n:j+1,A=grid[j],B=grid[u],a=surface[j],b=surface[u];
      for(let k=0;k<rows-1;k++){
        const p=dye(j,k),q=dye(u,k);
        m.triN(A[k],B[k],B[k+1],a[k],b[k],b[k+1],p,q,q,mat);
        m.triN(A[k],B[k+1],A[k+1],a[k],b[k+1],a[k+1],p,q,p,mat);
      }
    }
  }
  // 打秤和递货时双臂都要向前。铺内脱下海风斗篷，让翻领接住袖山。
  function quayCollar(m,pilot,w,shirt,near){
    const ink=pilot?'#31514f':'#775345',top=pilot?'#a5583d':'#a44730',edge=pilot?'#e3c08a':'#d68a61';
    const rows=near?22:14;
    // 肩缝从锁骨到前后腋下。左右交叠，有厚度的领片一直扣到胸骨。
    const neck=(j,r)=>{
      const t=j*TAU/rows;
      const x=-sin(t),y=cos(t),v=max(y,0),ripple=sin(t*4-.35);
      if(!pilot){
        const d=[.269,.254,.224,.16,.168,.157][r];
        const z=[5.267,5.304,5.369,5.445,5.492,5.519][r];
        return [x*.166,d*y+.012*v,z+.014*ripple-.063*v**4];
      }
      const fall=.676*v**3+.074*(1-v)+.051*ripple+.173*x;
      const width=[.479+w,.471+w,.404+w,.281,.212,.159][r],d=[.31,.312,.274,.224,.208,.164][r];
      const z=[5.236-fall,5.293-fall,5.298-.26*fall,5.389,5.469,5.514][r];
      return [width*x,d*y+.078*v*v*(1-r/5)+.017*ripple,z];
    };
    tailored(m,rows,6,neck,(j,r)=>r===0?edge:r===1?mix(top,ink,.28):r===4?ink:top);
    for(const s of [-1,1]){
      const x=.416+w;
      // 上臂收在衬衫内，臂缝连到肩胛。最外一圈有转折和绲边。
      const L=near?12:8;
      const cap=(i,r)=>{
        const a=TAU*i/L;
        const k=sin(a*5)*.012,l=[.166,.183,.199,.185,.145,.063][r]+k;
        return [(x-.027+r*.003)*s+(l-.007)*cos(a),l*sin(a)+.017,
          [4.859,4.925,5.017,5.207,5.313,5.339][r]-.064*cos(a)*s];
      };
      tailored(m,L,6,cap,(j,r)=>r===1?mix(shirt,ink,.203):mix(shirt,PEARL,.12*cos(TAU*j/L)));
    }
    if(!pilot){
      // 果农的小方巾从两条背带中间绕过。打结的一边松松压在围裙上缘。
      for(const k of [-1,1]){
        const rows=[[.005,.288,5.297,.023],[.067,.299,5.117,.042],[.081,.341,4.964,.041],[.14,.349,4.889,.029]];
        const p=(i,j)=>{
          const [x,y,z,w]=rows[3-j];
          return [k*x+(i-1)*w,y+(i===1?.022:0),z+.021*k*i];
        };
        tailored(m,2,4,p,(i,j)=>!j?edge:top,false);
      }
      oval(m,world,.018,.279,5.23,.071,.058,.118,'#ad4d34',M.cloth,8,4);
      return;
    }
    const clasp=4.996,g=(u,v,z)=>[u+.126,.345+v-.167*u-.117*z,clasp+z];
    const amber='#285358';
    disc(m,g,0,.003,0,.083,.188,BRASS,M.metal,11);
    disc(m,g,0,.009,0,.065,.153,amber,M.plaster,10);
    m.tri(g(0,.016,.111),g(-.032,.016,-.027),g(.019,.016,-.019),PEARL,M.flat);
    m.tri(g(-.048,.016,-.052),g(.045,.016,-.037),g(-.022,.016,-.09),edge,M.flat);
  }
  // 颈窝从实际衣领里长出，顶环直接取头部的最下圈。中间两圈按高度在锁骨与颌骨间分配转角。
  function napeSkin(i,parts,face,skin,shadow){
    const p=face.rings[0],k=headScales[i],base=face.napeBase=6.749-(1-k)*1.126;
    const edge=p.map(([x,y,z])=>[x*k,.027+y*k,base+z*k]);
    const ring=(w,d,c,z)=>p.map((_,j)=>{
      const a=TAU*j/p.length;
      return [w*cos(a),c+d*sin(a),z];
    });
    face.napeJoin=edge[0][2];
    const layers=[ring(.211,.167,-.016,5.298),ring(.164,.148,-.008,5.452),
      ring(.144,.131,.002,5.452+(face.napeJoin-5.452)*.437),edge];
    const nape=parts.nape=new Mesh();
    loft(nape,layers,k=>mix(shadow,skin,[.638,.624,.59,.483][k]),M.flat);
  }
  function clothBuild(i,lod,staff,profile,cold,grasp=false){
    const [skin,hair,shirt,coat,trousers,iris,scale]=profile?.colors||citizens[i],female=profile?profile.female:[0,2,4,7,8].includes(i);
    const senior=i===7,baker=i===1,runner=i===6,apron=profile?profile.cut==='apron':staff&&i<4,vest=profile?profile.cut==='vest':i===4||runner||i===9;
    const w=profile?.w??(baker?.103:senior?.062:female?-.013:.049),n=lod===2?16:lod===1?10:6;
    const torso=new Mesh(),head=new Mesh(),eyes=[new Mesh(),new Mesh()],parts={torso,head,open:eyes[0],blink:eyes[1]};
    const near=lod===2,mid=lod>0;
    const shadow=mix(skin,'#844133',.253),hairShadow=mix(hair,'#201724',.4);
    const suit=i===5,cut=apron||!staff&&i<4?shirt:coat;
    turn(torso,world,0,0,0,bodice(w),
      j=>j===0?trousers:j===1?mix(cut,DARK,.28):j===4?mix(cut,IVORY,.052):cut,M.cloth,n,false);
    const onQuay=staff&&(i===0||i===4);
    if(!profile&&(mid||staff&&i<6)){
      // 围巾/短领里不叠同半径的三圈颈面。颌下保留稍扁的前弧和耳后圆转。
      turn(torso,world,0,0,0,[[5.281,.168,.16],[5.548,.13,.117],
        [5.715,.153,.134,-.009],[5.837,.178,.15,-.015],[6.167,.183,.16]],
        k=>mix(shadow,skin,k===0?.516:k===1?.273:.098),M.flat,near?12:n,false);
    }else if(!mid)turn(torso,world,0,0,0,[[5.281,.191,.16],[5.503,.151,.132],[6.046,.168,.149]],shadow,M.flat,n);
    if(apron){
      // 帆布围裙沿前胸和腰部走线，不把腰带画在空中。
      // 每圈沿躯干半径额外留一层布厚。领口以下靠角度收窄，收胸时不再切进衬衣。
      const long=i===22||i===12||i===27||i===14,leather=i===20||i===23||i===25;
      const rows=[[long?1.983:leather?2.32:2.421,.467,long?.476:.394,.035,1.491],
        [long?2.105:leather?2.442:2.533,.461,long?.466:.392,.037,1.496],
        [3.145,.433,.318,.016,1.463],[3.682,.382,.303,.014,1.292],
        [3.9,.394,.316,.03,1.165],[4.441,.448,.346,.039,.783],[4.964,.485,.311,.018,.623]];
      const p=(row,a)=>{
        const fold=.0138*cos(a*13.164+i)*clamp((4.18-row[0])/1.61)*(leather?.218:1);
        return [(row[1]+w+fold)*sin(a*row[4]),(row[2]+fold)*cos(a*row[4])+row[3],row[0]+fold*3.25];
      };
      const trim=mix(coat,shirt,leather?.379:.512),hemColor=mix(coat,DARK,.167);
      tailored(torso,n,rows.length,(j,k)=>p(rows[k],2*j/n-1),(j,k)=>
        !k?trim:j===0||j===n?hemColor:mix(coat,leather?hemColor:trim,.12*(1+cos(j*TAU*4/n+i))),false);
      for(const side of [-1,1]){
        const x=side*(.201+w*.46);
        if(i===0){
          // 果篮压过的肩带为平织帆布，带根收进前襟。捆绳状的肩带会从斜领中穿出。
          const loop=[[.329,4.897],[.256,5.102],[.169,5.301],[.05,5.423],[-.069,5.425],[-.206,5.151],[-.232,4.707]];
          tailored(torso,3,loop.length,(u,j)=>{
            const [a,h]=loop[j];
            return [x*1.084-.025*(u-1.5),a-.009*(u===0||u===3?1:-1),h+.023*cos((u+1)*PI)];
          },u=>u===1?coat:mix(coat,shirt,.203),false);
        }else if(profile&&near){
          // 宽扁的麻布带顺肩线反折。支起的一点厚边沿肩窝收住，没有悬空的捆绳端。
          const loop=[[.318,4.893],[.264,5.109],[.17,5.309],[.049,5.407],[-.074,5.399],[-.175,5.219],[-.214,4.968]];
          tailored(torso,3,loop.length,(u,j)=>{
            const [a,h]=loop[j],t=cos((u+1)*PI),pad=(1.5-u)*.031;
            const shoulder=sin(PI*j/(loop.length-1));
            return [x*(1+.247*shoulder)+pad,a-.008*t,h+.016*t-.23*side*pad*shoulder];
          },u=>u===1?coat:mix(coat,shirt,.232),false);
        }else strip(torso,world,[[x,.301,4.845],[x,.276,5.126],[x*1.1,.131,5.407],
          [x*1.1,-.092,5.407],[x*1.17,-.216,5.144]],.045,coat,M.cloth,5);
        if(mid){
          disc(torso,world,x,.344,4.812,.035,.079,'#6c5146',M.plank,8);
          disc(torso,world,x,.351,4.812,.026,.063,'#ffd684',M.metal,8);
          if(i===3)disc(torso,world,side*.153,.34,4.229,.031,.079,PEARL,M.metal,7);
        }
      }
      if(mid&&!profile){
        // 袋底跟着腰线收紧。两侧缝线向下弯，袋口加翻边。
        apronPocket(torso,0,.219,3.136,3.75,coat,trim);
      }
      // 刺绣与磨痕用布面三角形的重心插值，保留褶皱，针脚只高出底布一层线厚。
      const id=profile?.id;
      const thread=(a,h)=>{
        const x=(1+a)*n*.5,j=ir(x),u=x-j,k=h>4.441?5:4,v=(h-rows[k][0])/(rows[k+1][0]-rows[k][0]);
        const corner=(j,k)=>p(rows[k],2*j/n-1);
        const A=corner(j,k),B=corner(j+1,k+1),C=u>v?corner(j+1,k):corner(j,k+1);
        return A.map((b,i)=>b*(1-max(u,v))+B[i]*min(u,v)+C[i]*abs(v-u)+(i===1?.006:0));
      };
      if(mid&&baker){
        // 一支麦穗和面包坊的门楣相呼应。
        const ear=(a,h)=>thread(a-.147+.05*(h-4),h);
        torso.quad(ear(-.013,3.942),ear(.013,3.942),ear(.009,4.405),ear(-.009,4.405),'#a27545',M.cloth);
        for(const side of [-1,1])for(let j=0;j<3;j++){
          const h=4.041+j*.108+(side>0?.022:0);
          torso.quad(ear(0,h),ear(.118*side,h+.051),ear(.181*side,h+.158),ear(.065*side,h+.117),
            side>0?'#ca9856':'#ac7747',M.cloth);
        }
        // 将穗尖的中缝落在胸前折角上，两半各自顺着一块裁片。
        torso.quad(ear(-.046,4.441),ear(0,4.354),ear(.049,4.441),ear(.008,4.584),'#b58046',M.cloth);
      }else if(near&&id==='cook'){
        // 沿围兜绣一口双耳陶锅。每段宽度约一片衣褶，侧看锅沿和两缕蒸汽仍贴合布面。
        const glint='#edcd8a',glaze='#d39a5a';
        const hem=(j,k)=>{
          const v=j*.5-1,u=[.217,.296,.314][k];
          return thread(v*u,[4.127+.041*v*v,4.384,4.439][k]);
        };
        for(let j=0;j<4;j++)for(let k=0;k<2;k++)
          torso.quad(hem(j,k),hem(j+1,k),hem(j+1,k+1),hem(j,k+1),k?glint:glaze,M.cloth);
        for(const s of [-1,1]){
          const stitch=(a,h)=>thread(s*a,h);
          torso.quad(stitch(.284,4.367),stitch(.291,4.311),stitch(.391,4.332),stitch(.398,4.381),glaze,M.cloth);
          const steam=s<0?[[.114,4.476],[.069,4.562],[.112,4.691],[.085,4.772]]:
            [[.106,4.48],[.148,4.544],[.101,4.642],[.123,4.709]];
          const w=[.009,.029,.021,.002];
          for(let j=0;j<3;j++){
            const [x,z]=steam[j],[a,b]=steam[j+1];
            torso.quad(stitch(x-w[j],z),stitch(x+w[j],z),stitch(a+w[j+1],b),stitch(a-w[j+1],b),glint,M.cloth);
          }
        }
      }else if(near&&(id==='potter'||id==='charcoal'||id==='miller'||id==='tiller')){
        // 泥痕和粉渍只在贴近时出现，沿胸前裁片落针，避免孤立的亮片悬在衣外。
        const dust=mix(coat,id==='charcoal'?'#57392a':id==='miller'?'#e7d1aa':id==='potter'?'#ba6236':'#8c8551',.596);
        for(let j=0;j<5;j++){
          const u=(random(j,i)-.5)*1.131,h=4.121+.468*random(i,j),k=.025+.031*random(i,j+1);
          torso.quad(thread(u-k,h-.017),thread(u+.023,h-.063),thread(u+k,h+.016),thread(u-.017,h+.051),dust,M.cloth);
        }
      }
      if(i===0||i===3)turn(torso,world,0,0,0,[[3.731,.439+w,.365],[3.965,.429+w,.363]],'#81513e',M.plank,n);
    }
    // 行走时衣摆在腰带下展开。折边留出迈步宽度，披肩沿锁骨落到后背。
    if(!senior&&!apron){
      const hem=runner?2.531:i===9?2.649:female?2.276:2.441;
      const l=mid?16:8,edge=runner?'#c39655':i===4?'#967353':'#a88964';
      const pleat=(j,z,dx,dy)=>{
        const a=TAU*j/l,r=clamp((3.683-z)/1.37),k=.014*cos(5*a+.22*i);
        const crease=profile?r*(.021*cos(7*a+.227*i+.11*z)+.017*sin(3*a+i)):0;
        const bias=profile?(.089*sin(2*a+i*.893)-.032*cos(a)+.044*cos(5*a+.169*i))*r:0;
        return [(dx+k+crease)*cos(a),(dy+k*1.283+crease)*sin(a),z+.052*cos(a*3)+bias];
      };
      const layers=[[hem,.487+w,.482],[hem+.121,.481+w,.477],
        [hem+.224,.48+w,.469],[3.683,.375+w,.302]];
      tailored(torso,l,4,(j,k)=>pleat(j,...layers[k]),
        (j,k)=>k===1?edge:mix(cut,DARK,k===0?.26:.017+.118*cos(j*TAU*5/l+.22*i)),true,M.cloth);
      turn(torso,world,0,.011,3.474,[[0,.402+w,.344],[.14,.398+w,.34],[.32,.395+w,.335]],
        '#623d28',M.plank,n);
      if(mid){
        disc(torso,world,0,.363,3.632,.083,.191,BRASS,M.metal,8);
        disc(torso,world,0,.374,3.632,.057,.123,'#65402b',M.plank,6);
      }
    }
    const caped=!onQuay&&(vest||suit||senior||i===8);
    if(onQuay)quayCollar(torso,i===4,w,shirt,near);
    const wool=cold?['#804443','#415b59','#a57045','#57566b','#675146'][i%5]:null;
    if(caped){
      const c=profile?mix(coat,shirt,.127):runner?'#4d6059':i===4?'#7e4b32':suit?'#583d45':senior?'#975f46':i===8?'#794c36':'#684333';
      const edge=mix(c,PEARL,.559),lineColor=mix(c,DARK,.329);
      const length=runner?.851:suit?.762:senior?.803:i===8?.713:profile?.449:.516;
      // 从锁骨落到背后的披肩有两个臂缝。袖山躲在披肩内，抬手时从臂缝向前探出。
      // 后背坠长，侧面收短，来回行走时前臂不会拽着整张披肩转动。
      const panels=near?(profile?22:26):mid?16:9;
      const point=(k,q)=>{
        const b=TAU*k/panels,a=b+PI/2,X=cos(a),Y=sin(a),side=abs(X);
        const back=smooth(-Y),seam=smooth(1-abs(Y-.387)/.461);
        const elbow=smooth(1-abs(Y+.452)/.49);
        const front=Y>0?(1-side**3)*.27:0;
        const fold=(.019*cos(b*6+i*.224)+.013*sin(b*11))*(1-.193*q);
        // 巡岸人的双臂要高举过肩，把两角绾在胸前，后摆仍可挡住海风。
        // 让袖山顺着坎肩露在外侧，木杆经过时两臂不会从大块披风里穿出来。
        if(i===9&&q<3){
          const v=max(0,Y),tip=v**4,lift=.013*X-.011*cos(3*b);
          const hem=5.279-.497*tip-.508*back+lift;
          const r=[.433,.422,.392][q]+fold*.471;
          const d=[.293,.287,.248][q]+.114*tip+.113*back+fold*.663;
          return [X*r,Y*d-.026*back,[hem,hem+.057,5.368-.131*tip+.5*lift][q]];
        }
        // 田间半肩披沿袖山后缘收进腋后。扣眼有厚度，侧面只见两指宽的短缘。
        if(profile&&q<3){
          const sheep=i===13,front=max(0,Y),curve=front**3;
          const hem=5.161-.451*curve-.478*back+.024*X+.053*cos(3*b+.49*i);
          const lift=.047*cos(8*b+.68)+.021*sin(11*b);
          const scallop=sheep&&!cold?lift:lift*.378;
          const r=[.476,.468,.423][q]+.852*w+fold*.887+scallop*.162;
          const d=[.315,.314,.273][q]+.063*curve+.028*back+fold*.589;
          const z=[hem+scallop,hem+(sheep&&!cold?.141:.064)+.527*scallop,
            5.328-.166*curve-.084*back+.016*X][q];
          return [X*r,Y*d-.005*back,z];
        }
        const slit=(i===10||i===26)&&Y>0?.381*smooth(1-abs(Y-.721)/.391):0;
        const slitLift=profile&&i===10?.224*smooth(1-abs(Y-.224)/.472):0;
        const hem=4.918-length*back-front+.292*seam+.045*cos(a*5+.417*i)+slit+.436*elbow+slitLift;
        const pad=.733+w+fold+.064*elbow;
        // 有披肩时把围巾与锁骨上方一圈缝在一起。领子从同一圈布面卷起，
        // 保持肩背与前襟的折线连续，粗呢不会从披肩下面零星穿出来。
        if(cold&&q>=3){
          if(q>8)return q===9?[.136*X,.122*Y,5.652+.019*X]:[.092*X,.081*Y,5.571];
          const l=q-3,u=max(0,Y);
          const level=max(profile?5.364:hem+.198,5.435-.111*u**3+.027*cos(a*3+i));
          // 折边顺着裹围巾的方向起伏，边上织一圈浅色的斜纹。
          const dx=[.371,.421,.415,.391,.322,.192][l]+w*(5-l)*.063;
          const dy=[.316,.366,.36,.348,.287,.17][l];
          // 护林人兜帽里另卷一层，挡住从脑后灌进来的风。帽子转动不带走围巾。
          const tuck=i===17&&l>=3?.061*smooth(.314-Y)*(l===3?.529:l===4?1:.41):0;
          const z=level+[0,.054,.12,.153,.199,.243][l]+(l===2||l===3?.038*X:0)+tuck;
          return [(dx+fold)*X,(dy+fold)*Y-.018*back,z];
        }
        if(q>4){
          const r=q===5?.203:q===6?.143:.09;
          // 斗篷口从后颈向胸前垂下。不让整圈领边像一道切平的底座顶住下巴。
          const throat=max(0,Y),dip=throat*(.071+.109*throat**2);
          return [r*X,r*.911*Y,(q===5?5.641:q===6?5.657:5.561)-.034*Y-dip+.013*X];
        }
        const v=max(Y,0);
        const z=[hem,hem+.108,5.226+.009*side,5.489-.083*v*v,5.566-.152*v*v][q];
        const r=[pad,pad-.006,.643+w+fold+.061*elbow,.34,.244][q];
        const d=[.449+.077*back,.446+.075*back,.389,.271,.219][q];
        const height=q===2?max(z,hem+.151):z;
        return [r*X,(d+1.35*fold)*Y-.022*back,height];
      };
      tailored(torso,panels,cold?(mid?11:9):mid?8:5,point,(j,q)=>{
        if(mid&&!cold&&q>4)return q===5?mix(edge,c,.057):mix(lineColor,c,q===6?.117:.381);
        if(cold&&q>=3)return q===3||q===7?mix(wool,DARK,.213):
          q===5?mix(wool,IVORY,j%2?.341:.216):mix(wool,IVORY,.066*(1+sin(j*TAU*5/panels+i)));
        if(i===13&&!cold&&q===0)return mix('#eadfbe','#b59e81',.464+.293*sin(17*j));
        return q===0?edge:q===3?mix(c,lineColor,.366):mix(c,IVORY,.037*(1+cos(j*TAU*6/panels+i*.224)));
      });
      if(near)for(let j=0;j<panels;j++){
        const k=point(j,0),u=point(j+1,0);
        torso.quad(k,[k[0]*.968,k[1]*.96,k[2]+.012],[u[0]*.968,u[1]*.96,u[2]+.012],u,lineColor,M.cloth);
        if(i===10||i===13||i===17){
          // 翻毛和针脚直接落在披肩裁片上。迎面和侧面均能看到实厚度。
          const P=point(j,1),Q=point(j+1,1);
          const onHem=(t,w)=>k.map((x,d)=>(x*(1-max(t,w))+Q[d]*min(t,w)+(t>w?u[d]:P[d])*abs(t-w))*[1.006,1.009,1][d]);
          if(i===13&&!cold){
            const lift=.327+.473*random(j,i),w=.123+.113*cos(4*j+i);
            torso.quad(onHem(.08,.043),onHem(.702,.063),onHem(.621,lift),onHem(.201,.636+w),
              mix('#eedfbc','#9f7954',.37+.364*cos(j*2.817)),M.cloth);
          }else{
            torso.quad(onHem(.183,.244),onHem(.658,.274),onHem(.66,.597),onHem(.187,.596),mix(edge,coat,.471),M.cloth);
          }
        }
      }
      // 披肩中开，斜襟沿布面折进领口。搭扣贴合披肩向内倾斜的坡度。
      if(mid){
        for(const side of [-1,1]){
          let prev;
          for(let j=0;j<4;j++){
            const k=[1.13,.984,.199,.078][j]*panels/26;
            const p=point(side*k,j),v=point(side*(k+.148*panels/26),j);
            p[1]+=.009;v[1]+=.01;
            if(prev)torso.quad(prev[0],prev[1],v,p,j===1?edge:mix(c,edge,.318),M.cloth);
            prev=[p,v];
          }
        }
        const height=5.024,p=point(0,2),r=point(0,1);
        const depth=r[1]+(p[1]-r[1])*(height-r[2])/(p[2]-r[2]);
        const mount=(x,y,z)=>[x,depth+y-.091*z,height+z];
        const bright=mix(OLD_TIN,IVORY,.488),count=near?12:8;
        const rim=(j,d,size=1)=>mount(.086*size*cos(TAU*j/count),d,.206*size*sin(TAU*j/count));
        for(let j=0;j<count;j++){
          torso.quad(rim(j,-.042),rim(j+1,-.042),rim(j+1,.021,.91),rim(j,.021,.91),mix(BRASS,DARK,.261),M.metal);
        }
        disc(torso,mount,0,.021,0,.078,.189,PIVOT,M.metal,count);
        disc(torso,mount,0,.025,0,.059,.143,runner?'#823e32':suit?'#557a78':'#69392b',M.flat,count);
        // 龙骨、禾穗、罗盘与叶脉。近看时佩针才显出刻线。
        if(near&&(i===4||i===19||i===21)){
          for(let j=0;j<2;j++){
            const h=.086*j-.052;
            torso.quad(mount(-.05,.031,h+.004),mount(-.019,.031,h-.029),mount(.008,.031,h+.048),
              mount(-.02,.031,h+.018),bright,M.metal);
            torso.quad(mount(-.019,.031,h-.029),mount(.046,.031,h+.002),mount(.009,.031,h+.071),
              mount(.006,.031,h+.022),bright,M.metal);
          }
        }else if(near&&(i===10||i===17||i===11||senior)){
          quad(torso,mount,-.005,.031,-.121,.005,.031,.086,bright,M.metal);
          for(const s of [-1,1])for(let j=0;j<2;j++){
            const h=-.084+.085*j;
            torso.quad(mount(0,.031,h),mount(.036*s,.031,h+.039),mount(.041*s,.031,h+.097),mount(.014*s,.031,h+.068),bright,M.metal);
          }
        }else{
          torso.quad(mount(0,.031,.124),mount(.015,.031,-.009),mount(0,.031,-.119),mount(-.014,.031,.003),bright,M.metal);
          torso.quad(mount(-.051,.031,.009),mount(.002,.031,-.029),mount(.052,.031,.009),mount(0,.031,.043),bright,M.metal);
        }
      }else{
        const p=point(0,2);
        disc(torso,world,-.003,p[1]+.026,p[2],.074,.174,BRASS,M.metal,6);
      }
      if(senior){
        turn(torso,world,0,0,0,[[1.938,.532,.537,.053],[2.071,.53,.524,.041],[2.694,.484,.42,.04],
          [3.261,.451,.318]],q=>q?trousers:mix(trousers,PEARL,.23),M.cloth,n);
      }
    }
    if(mid&&!onQuay){
      if(!caped&&(!cold||baker)){
        // 褶领在喉部最宽、侧面略提起，内缘沿颈窝回折，布褶有明暗但不戳出肩线。
        const n=near?20:12;
        const rings=[[5.194,.32,.225],[5.393,.264,.236],[5.529,.212,.19],
          [5.572,.178,.164],[5.584,.136,.124],[5.506,.098,.085]];
        tailored(torso,n,rings.length,(j,k)=>{
          const a=TAU*j/n,X=cos(a),Y=sin(a),front=max(0,Y);
          const [z,r,h]=rings[k],part=min(1,k*.482);
          const fold=.007*sin(6*a+i*.83)*part*(k<4?1:.31);
          return [(r+fold)*X,(h+fold)*Y,z+part*(.019*X-.103*front**2-.023*Y+fold*2)];
        },(j,k)=>k===3?mix(shirt,IVORY,.532):k>=4?mix(shirt,DARK,.168):baker?'#b94f3c':shirt);
      }
      if(baker){
        // 结心压着领边，两幅翻折的尾带贴着衬衣和围裙落下。
        const red='#a74935',trim='#cf7250';
        for(const s of [-1,1]){
          const rows=[[0,.235,5.242,.024],[.037,.282,5.167,.064],[.078,.309,5.022,.068],
            [.111,.371,4.908,.072],[.139,.374,4.828+(s<0?.096:0),.059]];
          tailored(torso,2,rows.length,(j,k)=>{
            const [x,y,z,w]=rows[rows.length-k-1];
            return [s*x+w*(1-j),y+(j===1?.029:0),z+(j-1)*s*(k?-.021:-.061)];
          },(j,k)=>!k?trim:j===1?'#b95844':red,false);
        }
        oval(torso,world,0,.266,5.22,.085,.072,.149,red,M.cloth,8,4);
      }
    }
    if(!staff&&i<4){
      // 收工后卸下围裙，仍保留各自的领巾、上衣和随身袋。
      turn(torso,world,0,.01,3.042,[[0,.411+w,.313],[.181,.428+w,.315]],coat,M.cloth,n);
      if(mid){
        strip(torso,world,[[-.255,.114,5.382],[-.246,.277,5.152],[.111,.392,4.232],
          [.349,.326,3.811],[.43,.079,3.239]],.04,'#8b5944',M.plank,5);
        roundBox(torso,world,.363,.166,2.918,.187,.192,.884,.076,coat,M.cloth,2);
        box(torso,world,.315,.356,3.29,.411,.377,3.527,BRASS,M.metal);
      }
    }
    if(runner){
      // 信差的皮囊偏在左腰，带扣跨过胸前。外侧卷了一份扎绳的信纸。
      const bag=(x,y,h)=>[x-.286,y-.376,h+2.702+x*.285];
      turn(torso,bag,0,0,0,[[0,.181,.089],[.166,.33,.162],[.704,.361,.159],[.954,.317,.126],[1.088,.239,.105]],'#83512c',M.plank,n);
      const fold=(x,h)=>bag(x,-.173+x*x*.52,h);
      for(let j=0;j<8;j++){
        const x=j*.08-.32,u=x+.08;
        torso.quad(fold(x,.418+x*x*1.64),fold(u,.418+u*u*1.64),fold(u,.994),fold(x,.994),'#603822',M.plank);
        torso.quad(fold(x,.994),fold(u,.994),bag(u,.023,1.118),bag(x,.023,1.118),'#835130',M.plank);
      }
      disc(torso,bag,0,-.191,.53,.081,.173,BRASS,M.metal,8);
      disc(torso,bag,0,-.202,.53,.048,.106,'#9c4534',M.metal,7);
      tube(torso,bag,[-.34,0,1.084],[.363,0,1.084],.078,.081,PEARL,M.cloth,8);
      for(const k of [-1,1])tube(torso,bag,[.116*k,0,1.084],[.173*k,0,1.084],.087,.092,'#984939',M.cloth,7);
      const tie=[[-.567,-.34,3.61,.035,-.03],[-.477,.121,3.795,.024,-.057],[-.274,.331,4.061,.034,-.071],
        [.027,.447,4.49,.034,-.071],[.156,.482,4.821,.038,-.046],[.249,.417,5.117,.043,-.039],
        [.318,.299,5.419,.049,-.022],[.339,.094,5.549,.052,-.014],[.331,-.121,5.519,.052,-.014],
        [.319,-.251,5.34,.051,-.029],[.263,-.419,4.982,.049,-.042],[.137,-.551,4.312,.039,-.061],[-.069,-.434,3.714,.027,-.074]];
      const strap=(j,h)=>{
        const [x,y,z,a,b]=tie[h],u=1-2*j/3;
        return [x+a*u,y+(h>8?-.007:.007)*sin(PI*j/3),z+b*u];
      };
      tailored(torso,3,tie.length,strap,j=>j===0||j===3?'#734637':'#4c3023',false);
      if(mid){
        for(const j of [0,3])strip(torso,world,tie.map((_,k)=>strap(j,k)),.007,'#864c34',M.plank,4);
        disc(torso,world,.191,.476,4.96,.037,.083,BRASS,M.metal,8);
      }
    }
    if(cold&&!caped){
      // 围裙和薄外衣在肩上另加粗呢。沿肩窝斜裁，收口避开辫子和下巴。
      const rows=[[5.252,.491+w,.378],[5.353,.489+w,.385],[5.422,.436+w*.7,.341],
        [5.465,.372,.316],[5.518,.358,.322],[5.621,.296,.274],[5.649,.186,.149]];
      const pleat=(k,j)=>{
        const a=k*TAU/n,s=sin(a),c=cos(a),r=rows[j];
        const fold=c*(.053-.013*j)-.021*cos(5*a+i)*(.4+j*.111);
        return [c*r[1],s*r[2]-.014,r[0]+fold-max(0,s)*(.171-.029*j)];
      };
      const shade=mix(wool,DARK,.279),edge=mix(wool,shirt,.451);
      tailored(torso,n,7,pleat,(k,j)=>j===0?edge:j===2||j===5?shade:mix(wool,shade,.178+.136*sin(k*TAU*5/n+i)));
    }
    limbModels(parts,i,staff,near,mid,shirt,cut,trousers,skin,vest,cold,grasp);
    if(!profile)props(parts,i,staff,near,mid);
    // 依据头部各圈实际宽度求面部曲线，眼睑、唇线和眉毛都贴在曲面上。
    const wide=profile?.wide??(baker||senior?.036:0);
    const face=portrait(parts,i,near,mid,wide,female,skin,hair,iris);
    if(profile&&mid)napeSkin(i,parts,face,skin,shadow);
    hairstyle(parts,i,near,mid,hair,hairShadow,wide,staff,profile?hats[profile.id][0]:null);
    if(profile)dressResident(parts,profile,near,mid,cold,face);
    return {...bindParts(parts),w,scale,cold,face};
  }

  // 巡岸人的短皮手套。局部 X 是指列方向，Y/Z 截面从虎口绕过圆柄。
  // 袖口与城里其他人共用掌根的六道弧，只有四指根以上才沿扫帚轴包合。
  const broomY=.071,broomZ=.062;
  // 腕带只围一圈，不必沿着四个指头的等分一直织回前臂。六次转腕仍保留原支点。
  // 在掌根以上从袖口的 8/12 条经线放到指根的 24/32 条。接缝两边共用顶点和法线。
  function knitPalm(m,full,color,near){
    const N=full[0].length,J=N/4,Mm=N/2;
    const pick=near?[0,1,Mm/4,J,3*Mm/4,Mm-1]:[0,2,J,Mm-2];
    const low=[...pick,...pick.map(k=>Mm+k)];
    const around=Array.from({length:N},(_,j)=>j);
    const row=k=>k<=6?low:around;
    const ns=full.map((R,k)=>R.map((p,j)=>unitCross(R[(j+N-1)%N],R[(j+1)%N],
      full[max(0,k-1)][j],full[min(full.length-1,k+1)][j])));
    for(let k=1;k<full.length;k++){
      const a=row(k-1),b=row(k),u=full[k-1],v=full[k],x=ns[k-1],y=ns[k],A=color(k-1),B=color(k);
      // 若上圈更密，将额外的针脚分给左右两端。向腕内弯时也不会形成扭转的长薄三角。
      for(let j=0;j<a.length;j++){
        const left=a[j],right=a[j+1]??N;
        let h=left;
        if(a!==b)while(h<((left+right)>>1)){
          m.triN(u[left],v[h+1],v[h],x[left],y[h+1],y[h],A,B,B,M.flat);h++;
        }
        const end=right%N;
        m.triN(u[left],u[end],v[h],x[left],x[end],y[h],A,A,B,M.flat);
        if(a===b)m.triN(u[end],v[end],v[h],x[end],y[end],y[h],A,B,B,M.flat);
        else while(h<right){
          const r=(h+1)%N;
          m.triN(u[end],v[r],v[h],x[end],y[r],y[h],A,B,B,M.flat);h++;
        }
      }
    }
  }
  function broomGlove(m,s,near,mid,work=false,rolled=false,relaxed=false){
    if(!mid){
      // 从十二格外看，指缝已小于一个像素。把包着木杆的手套接成弯曲的连指皮套，
      // 仍绕实际柄轴留出掌心，握柄的两侧与袖口均有厚度。
      const tan='#a35f35',trim='#77442b';
      const ring=[[.08,-.044,.062,-.271],[.099,-.022,.043,.003]].map(([r,y,d,z])=>
        [[-r,y-d,z],[r,y-d,z],[r,y+d,z],[-r,y+d,z]]);
      for(let k=0;k<=4;k++){
        const a=.758*k,r=.104-.004*k;
        const point=(u,d)=>relaxed?[u,.073-d+.003*k,.124+.06*k]:[u,broomY-d*cos(a),HZ*(broomZ+d*sin(a))];
        ring.push([point(-r,.089),point(r,.089),point(r,work?.046:.049),point(-r,work?.046:.049)]);
      }
      loft(m,ring,k=>k<1?trim:tan,M.cloth,true);
      return;
    }
    const n=work&&!near?4:6,half=n/2,edge=[];
    const leather=work?'#935f46':'#8c4c2f',palm=work?'#b77c56':'#ae6238',
      cuff=work?'#6e5042':'#764129',hem=work?'#c58558':'#d19352';
    const round=(i,j,a,r,w,d)=>{
      const t=j*TAU/n,x=(i-1.5)*.054+w*cos(t),h=r-d*sin(t);
      return [x,broomY-h*cos(a),HZ*(broomZ+h*sin(a))];
    };
    const base=(i,j)=>round(i,j,0,.072,.027,.021);
    for(let i=3;i>=0;i--)for(let j=0;j<half;j++)edge.push(base(i,j));
    for(let i=0;i<4;i++)for(let j=half;j<n;j++)edge.push(base(i,j));
    const section=(w,d,z,lift=0)=>edge.map(([x],k)=>{
      const a=x/.108;
      return [w*a,lift+(k<4*half?1:-1)*d*Math.sqrt(max(0,1-a*a)),z];
    });
    const wrist=[rolled?-.766:-.695,-.517,-.368,-.282,-.221,-.171].map(z=>section(.08,.08,z));
    // 握紧时手背弧度小，指根前少分一圈。袖内的细分和相邻皮肤等宽。
    const bridge=work?[section(.111,.064,-.027,.004),section(.117,.031,.087,-.003)]:
      [section(.101,.064,-.027,.004),section(.119,.037,.039,.003),section(.117,.028,.087,-.003)];
    knitPalm(m,[...wrist,...bridge,edge],j=>j<wrist.length-1?cuff:j===wrist.length-1?hem:j===wrist.length?palm:leather,near&&!work);
    for(let i=0;i<4;i++){
      const digit=s>0?i:3-i;
      const limit=[3.264,3.418,3.211,2.868][digit],knots=work?(near?5:4):near?7:mid?5:4;
      const path=[Array.from({length:n},(_,j)=>base(i,j))];
      for(let k=1;k<=knots;k++){
        const t=k/knots,a=limit*t,b=k===knots?.714:1;
        const r=work?(near?.065:.0665):near?.0648:.0625;
        path.push(Array.from({length:n},(_,j)=>{
          if(!relaxed)return round(i,j,a,r+.002*cos(t*PI),(.026-.003*t)*b,(.02-.002*t)*b);
          // 脱柄、提篮时伸指，指根和所有缝线保持同一拓扑。指尖微向掌心，不折成平板。
          const u=j*TAU/n,d=[.361,.403,.366,.316][digit];
          return [(i-1.5)*(.054+.003*t)+(.026-.003*t)*b*cos(u),.019*t*t+(.021-.004*t)*b*sin(u),
            broomZ*HZ+(d-broomZ*HZ)*t-.0021*t*t*t*cos(u)];
        }));
      }
      loft(m,path,k=>k>=knots?hem:k===1?leather:palm,M.flat,'top');
    }
    // 拇指从内侧掌丘抵向食指第二节。下段与掌衣重合，不穿过握杆。
    const loops=[[-.063,.022,-.123,.025,.024],[-.094,.059,-.057,.034,.031],
      [-.114,.111,-.021,.033,.028],[-.132,.144,.071,.026,.025],
      [-.135,.146,.168,.021,.023],[-.126,.141,.21,.014,.015]];
    loft(m,loops.map(([x,y,z,w,d])=>Array.from({length:n},(_,j)=>[
      s*x+w*cos(TAU*j/n),(relaxed?y*.532:y)+d*sin(TAU*j/n),z])),k=>k<2?leather:k===5?hem:palm,M.flat,true);
  }
  // 从腕口向上织出四道掌丘，同一圈边界再分成四指。挨着的指蹼只用一个点，
  // 不是把四根细管插进掌心的平截面。局部 X 始终从左向右，换手只换指长和拇指侧。
  function harbourPalm(m,s,near,c,shade,light,rolled){
    const n=6,h=[.367,.408,.364,.31],half=n/2;
    const base=(i,j)=>{
      const a=TAU*j/n,Q=cos(a),Y=sin(a),v=i+.5+.5*Q;
      const rise=[.094,.142,.138,.126,.088],J=s>0?i:3-i;
      const t=.5+s*.5*Q,H=(1-t)*rise[J]+t*rise[J+1];
      return [(v-2)*.052,.015+.039*Y,H+.005*Y*Y];
    };
    const edge=[];
    for(let i=3;i>=0;i--)for(let j=0;j<half;j++)edge.push(base(i,j));
    for(let i=0;i<4;i++)for(let j=half;j<n;j++)edge.push(base(i,j));
    const axis=(w,d,z,lift,full)=>edge.map(([x],index)=>{
      const f=x/.104,u=Math.sqrt(max(0,1-f*f)),k=index<4*half?1:-1;
      const root=max(0,-s*f),pad=full*root*u*(.067+.024*root);
      return [w*f,lift+d*u*k+pad,z-.018*root+.017*(1-u)];
    });
    // 接袖的圈沿用掌侧分段。它们在打完手势后围绕活的腕骨重新取位。
    const wrist=z=>axis(.08,.08,z,0,0).map(([x,y])=>[x,y,z]);
    const root=[rolled?-.766:-.695,-.517,-.368,-.282,-.221,-.171].map(wrist);
    knitPalm(m,[...root,axis(.106,.069,-.024,.011,.393),axis(.106,.051,.063,.014,.131),edge],
      j=>j===0?shade:j<3?mix(c,shade,.318):c,near);
    for(let i=0;i<4;i++){
      const q=i-1.5,J=s>0?i:3-i,H=h[J],X=q*.059,r=J===3?.023:.027;
      const row=(x,y,z,R,D)=>Array.from({length:n},(_,j)=>{
        const a=TAU*j/n;
        return [x+R*cos(a),y+D*sin(a),z];
      });
      const ring=Array.from({length:n},(_,j)=>base(i,j));
      const tip=row(X,.039,H-.011,.015,.018);
      const finger=[ring,row(q*.054,.017,.182,r*.953,.041),row(q*.057,.024,H*.73,.93*r,.033),
        row(X,.033,H-.054,.871*r,.03),tip];
      // 甲片直接落在末节手背的两格弧面上，弯手时不会露出翘边。
      const nail=near&&mix(c,PEARL,.338);
      loft(m,near?finger:[ring,finger[2],tip],k=>k===(near?3:1)?light:c,M.flat,false,
        near?(k,i)=>k===4&&i===4&&nail:null);
      for(let j=0;j<n;j++)m.tri(tip[j],tip[(j+1)%n],[X,.039,H],light,M.flat);
    }
  }
  // 膝、肘、腕和鞋底都有独立支点。所有长度用同一套身材，屈膝不会拉长小腿。
  function limbModels(parts,i,staff,near,mid,shirt,cut,trousers,skin,vest,cold,grasp){
    const k=near?10:mid?8:6,runner=i===6,short=i===2,sleeve=vest?shirt:cut;
    const shoe=i===8?'#72412e':runner?'#623822':i===4?'#503326':
      ['#603929','#574337','#634239','#513937','#653f29','#433537','#493835'][i%7];
    const cuff=mix(sleeve,IVORY,.37);
    for(let j=0;j<2;j++){
      const s=j?1:-1;
      const thigh=parts['thigh'+j]=new Mesh(),shin=parts['shin'+j]=new Mesh(),boot=parts['boot'+j]=new Mesh();
      const upper=parts['upper'+j]=new Mesh(),lower=parts['lower'+j]=new Mesh(),hand=parts['hand'+j]=new Mesh();
      const bootSides=near?8:mid?7:6;
      turn(thigh,world,0,0,0,[[-1.502,.099,.105],[-1.359,.139,.143,.013],[-.588,.153,.167],[.181,.178,.197]],
        trousers,M.cloth,bootSides);
      // 软靴自小腿中部翻口，脚面接到脚踝。外底贴合原步态支点。
      turn(shin,world,0,0,0,[[-1.432,.121,.127],[-1.274,.129,.132],[-.744,.146,.153,-.014],
        [-.517,.145,.158,-.008],[-.461,.154,.163],[-.314,.162,.159],[-.29,.126,.141],
        [.057,.139,.144],[.162,.106,.122]],t=>t>=6?trousers:t===4?mix(shoe,SAND,.331):shoe,M.flat,bootSides);
      if(mid)turn(shin,world,0,0,-1.237,[[0,.137,.148],[.108,.146,.148]],mix(shoe,DARK,.284),M.plank,bootSides);
      turn(boot,world,0,.083,0,[[-.36,.137,.246],[-.297,.145,.255],[-.224,.145,.259],
        [-.111,.14,.248],[.042,.138,.193,-.054],[.217,.126,.143,-.076]],
        q=>q===0?DARK:q===1?mix(shoe,SAND,.231):shoe,M.flat,k);
      if(near)for(let h=0;h<2;h++){
        const v=.148-h*.034;
        tube(boot,world,[-.076,v,.018+h*.056],[.073,v,.104-h*.071],.009,.011,'#997649',M.plank,4);
      }
      const cape=i!==9&&vest&&!(staff&&i===4)||[5,7,8].includes(i),bare=!cold&&(short||[10,12,14,16,18,20,22,23,26,27].includes(i));
      const arm=bare?mix(skin,'#ae6747',.071):sleeve;
      // 手工劳动时将袖子卷到前臂上方。肩峰处压低一层布，给披肩留出厚度。
      const folded=bare&&mid,joined=mid;
      // 近处的上臂和前臂沿同一圈布缝合。肘顶的接口不封圆盖，弯臂时不会露出两道相切的圆盘。
      const joint=folded?.128:.121;
      const armTop=joined?[[-1.105,joint,joint],[-.943,folded?.13:.125,folded?.131:.128],[-.769,.132,.139]]:
        [[-1.198,.109,.116],[-1.067,.127,.13]];
      // 袖窿的最高点靠近锁骨。粗布袖的绉褶从肘上发散，越贴肩头越浅。
      const topRows=[...armTop,[-.488,.144,.158],
        [-.111,cape?.127:.151,cape?.121:.159],[cape?.083:.143,cape?.093:.116,cape?.091:.131],[cape?.172:.268,.047,.049]];
      const folds=topRows.map(([z,x,y])=>Array.from({length:k},(_,t)=>{
        const a=TAU*t/k,flute=joined&&z>-.825&&z<.193?.0089*cos(4*a+.45*i+.22*j+z*1.461)*(1-.372*cos(a)):0;
        return [cos(a)*(x+flute),sin(a)*(y+flute),z];
      }));
      const linen=mix(sleeve,IVORY,.107),slate=mix(sleeve,DARK,.114);
      loft(upper,folds,q=>(folded||short&&!mid)&&q<2?cuff:q===4?linen:q===2?slate:sleeve,
        M.cloth,joined?'top':true);
      const wrist=[[-1.151,.067,.071],[-1.079,.077,.074],[-.874,.081,.083],[-.636,.104,.104]];
      if(joined&&!folded){
        turn(lower,world,0,0,0,[...wrist.slice(2),[-.411,.112,.111],[-.248,.118,.116],[-.12,.12,.119],[0,joint,joint]],
          q=>q<2?cuff:sleeve,M.cloth,k,'base');
      }else if(!joined)turn(lower,world,0,0,0,[...wrist,[-.322,.118,.113],[.014,.121,.117],[.146,.083,.094]],
        q=>q<2?skin:bare?arm:q<4?cuff:sleeve,bare?M.flat:M.cloth,k);
      if(near&&i>=10&&!short){
        // 袖口折边走弧线。布和皮革的明暗不同，针脚沿最外一层布，贴近腕骨。
        const h=bare?-.349:-.861,r=bare?.139:.114;
        const seam=(a,v)=>[r*cos(a),(r+.005)*sin(a),h+.018*sin(3*a)+v];
        const thread=mix(cuff,IVORY,.579);
        for(let j=0;j<12;j++){
          const a=TAU*j/12,b=a+.273;
          lower.quad(seam(a,-.008),seam(b,-.009),seam(b,.009),seam(a,.011),thread,M.cloth);
        }
      }
      if(mid){
        if(bare){
          turn(lower,world,0,0,-.456,[[0,.112,.109],[.044,.137,.134],[.176,.136,.136],[.24,.124,.121],
            [.293,.138,.139],[.365,.133,.134],[.456,joint,joint]],
            j=>j===0||j===3?mix(cuff,DARK,.18):cuff,M.cloth,k,'base');
          if(near&&[10,20,23,26].includes(i)){
            turn(lower,world,0,0,-.971,[[0,.091,.093],[.142,.101,.102]],'#794833',M.cloth,k);
            oval(lower,world,s*.092,0,-.904,.018,.026,.051,BRASS,M.metal,5,3);
          }
        }else{
          turn(lower,world,0,0,-.935,[[0,.104,.105],[.166,.115,.119]],cuff,M.cloth,k);
          if(near)oval(lower,world,s*.105,0,-.862,.015,.031,.064,BRASS,M.metal,5,3);
        }
      }
      // 掌面、鱼际、四指各有横截面，留独立的指缝。拇指在对指一侧落到虎口。
      // 绑定后只弯曲掌指以上的部分，握物、挥手与放松三种动作共用一份几何。
      if(i===9){broomGlove(hand,s,near,mid);continue;}
      if(grasp&(1<<j)){
        broomGlove(hand,s,near,mid,true,folded,true);
        broomGlove(hand.shaft=new Mesh(),s,near,mid,true,folded);
        continue;
      }
      const c=skin,shade=mix(c,'#8e4637',.168),light=mix(c,PEARL,.132);
      if(mid)harbourPalm(hand,s,near,c,shade,light,folded);
      else turn(hand,world,0,0,0,[[-.237,.071,.071],[-.143,.088,.072],[.023,.111,.072,.008],
        [.124,.106,.062,.011],[.273,.081,.047,.018]],j=>j===0?shade:c,M.flat,5);
      if(mid){
        const finger=(points,col)=>{
          const loops=near?6:4;
          loft(hand,points.map(([x,y,z,r,d])=>Array.from({length:loops},(_,j)=>{
            const t=TAU*j/loops;
            // 对侧手只镜像指心。若截面也翻面，会有一只手的指尖整片背光。
            return [s*x+r*cos(t),y+d*sin(t),z];
          })),col,M.flat,true);
        };
        finger([[-.042,.018,-.138,.023,.026],[-.079,.029,-.049,.041,.039],[-.116,.044,.059,.041,.032],
          [-.146,.064,.146,.024,.031],[-.15,.069,.18,.013,.018]],j=>j===0?shade:c);
      }
    }
  }

  // 柜台和驿使共用同一种包法。递出的纸包须让绳结落在台面上，上端保留扎绳与结扣。
  function sealedParcel(q,near,mid,counter=false){
    // 麻纸包裹先沿内衬收角，再扎两道绳。朝外封签和手掌各占一边。
    const f=counter?(x,y,z)=>[x,y*.934-.004,z*.876+.047]:world;
    const kraft=counter?'#d09a62':'#bf8655',shade='#9b573a',rope=counter?'#f3dfb8':'#ead2a6';
    const pkg=[[-.037,.179,.119],[.014,.218,.146],[.137,.229,.154],[.572,.231,.155],[.686,.211,.136],[.724,.175,.113]];
    loft(q,pkg.map(([z,w,d])=>cornerLoop(f,0,.008,z,w,d,.059,near?3:1)),j=>j===0?shade:j===4?'#d89c66':kraft,M.cloth,true);
    const seam=s=>{
      const x=.199*s;
      return [f(x,.143,.604),f(.031*s,.169,.279),f(x,.145,.111)];
    };
    for(const s of [-1,1]){
      const [A,B,C]=seam(s);
      q.tri(A,B,C,'#cb925f',M.cloth);
      q.tri(A,B,f(B[0]+.062*s,.168,.281),mix(kraft,shade,.338),M.cloth);
    }
    if(mid){
      const vertical=[[.011,.137,-.035],[.009,.17,.075],[.009,.183,.574],[.013,.167,.678],[.014,.122,.745],
        [.015,.084,.748],[.021,-.114,.745],[.022,-.152,.672],[.021,-.165,.555],[.016,-.159,.061],[.021,-.104,-.042],[.011,.137,-.035]];
      strip(q,f,vertical,.012,rope,M.cloth,5);
      const ring=cornerLoop(f,0,.008,.322,.235,.165,.059,2);
      ring.push(ring[0]);
      strip(q,world,ring,.013,rope,M.cloth,5);
      q.quad(f(-.179,.177,.526),f(-.031,.178,.591),f(-.016,.181,.368),f(-.16,.182,.294),IVORY,M.cloth);
      disc(q,f,-.108,.188,.437,.025,.067,BRASS,M.flat,7);
      disc(q,f,.016,.204,.335,.043,.105,'#973e2f',M.flat,9);
      disc(q,f,.016,.209,.335,.027,.073,'#c95c45',M.flat,8);
    }
  }
  // 手边按职业携带小物。动态网格只表现日常动作，不改变背包或订单。
  function props(parts,i,staff,near,mid){
    if(!staff&&i<6)return;
    const q=parts.detail=new Mesh(),k=near?12:mid?8:6;
    if(staff){
      if(i===0){
        // 果脐与果柄落在各自的凹处。左右两瓣不完全对称，果底压进掌心。
        turn(q,world,0,0,0,[[-.025,.019],[-.071,.084],[.012,.132],[.238,.161],[.411,.164,.169,.009],
          [.537,.143,.152,.01,.006],[.626,.097,.091,.006,.011],[.616,.055],[.555,.018]],
          j=>j<2?'#8f392c':j<4?'#bc4733':j<7?'#da5941':'#e98355',M.flat,k);
        tube(q,world,[.002,.004,.554],[.038,.019,.818],.016,.009,WALNUT,M.plank,5);
        leaflet(q,[.023,.012,.741],.23,.16,.065,.136,'#7da951');
        if(near)for(const [x,z,r] of [[-.067,.493,.014],[-.093,.449,.007],[-.093,.388,.004]]){
          disc(q,world,x,.172-.18*abs(z-.404)-2.622*x*x,z,r,r*3.548,'#faae78',M.flat,7);
        }
      }else if(i===1){
        // 薄边榉木托盘，一张麦色衬纸，三只烤得不一样的划口小圆面包。
        turn(q,world,0,.008,-.039,[[0,.204,.098],[.054,.256,.149],[.131,.276,.158],
          [.153,.257,.149],[.11,.233,.128]],j=>j<=1?'#8b4c30':j<4?'#cc884b':'#e3bb82',M.plank,k);
        const lining=[[.113,.191,-.061],[.117,.19,.009],[.12,.192,.026],[.141,.183,.069],[.157,.147,.146],[.16,-.106,.109]];
        tailored(q,4,lining.length,(j,k)=>{
          const u=1-j*.5,[w,d,z]=lining[k];
          return [w*u,d+(k===5?.021:-.017)*u*u,z+(k===0?.034:-.009)*u*u+.005*cos(u*7.773)];
        },(j,k)=>k===1?'#ae714b':j===2?mix(IVORY,PEARL,.493):PEARL,false);
        for(const [x,y,top] of [[-.144,-.007,.927],[.147,-.002,.912],[.001,.034,1.056]]){
          const bun=(a,b,c)=>[x+a,y+b,.063+top*c];
          turn(q,bun,0,0,0,[[0,.054,.069],[.063,.081,.099],[.157,.084,.101],[.259,.064,.077],
            [.307,.026,.034]],j=>['#a45e34','#bd6d37','#f0b863','#df9148','#eda554'][j],M.flat,mid?8:6);
          if(mid)for(const m of [-1,1]){
            const a=.033*m;
            q.quad(bun(a-.032,-.04,.288),bun(a-.018,-.041,.304),bun(a+.024,.047,.286),bun(a+.011,.042,.29),
              '#ffdb87',M.flat);
          }
        }
      }else if(i===2){
        tube(q,world,[0,0,-.029],[-.113,.028,.826],.017,.016,'#548544',M.leaf,4);
        leaflet(q,[-.04,0,.346],-.43,.248,.066,.287,'#82a463');
        florets(q,[-.113,.028,.81],.477,.178,'#f3ad93',6,-1.633);
      }else if(i===3){
        // 线轴两头是车过的木缘，中间的细纱沿一周盘绕，留出一个深色轴孔。
        turn(q,world,0,0,0,[[0,.149],[.027,.17],[.073,.17],[.106,.137],[.556,.14],
          [.604,.167],[.651,.171],[.684,.153],[.687,.062],[.641,.038]],
          j=>j===3||j===4?'#bf8554':j===9?'#704232':j===1||j===5?'#c59868':'#eed1a1',M.plank,k);
        if(mid)for(let u=0;u<6;u++){
          const thread=(j,h)=>{
            const a=TAU*j/k,r=.145-.003*abs(u-3)/3;
            return [r*cos(a),r*sin(a),.13+.068*(u+j/k)+h+.014*cos(a*2+u*.819)];
          };
          for(let j=0;j<k;j++)q.quad(thread(j,0),thread(j+1,0),thread(j+1,.041),thread(j,.041),
            u%3?'#d8ab70':'#e6bf88',M.cloth);
        }
        const thread=parts.thread=new Mesh();tube(thread,world,[0,0,0],[0,1,0],.012,.009,'#c8965d',M.cloth,4);
      }else if(i===4){
        sealedParcel(q,near,mid);
      }else{
        // 港务官带着同一卷纸账，双面背纸包进上下卷芯，能从侧面看到纸层。纸背朝来客。
        quad(q,world,-.212,.037,-.056,.215,.037,.751,'#b08458',M.cloth);
        quad(q,world,-.199,.046,-.034,.202,.046,.742,'#edd3a0',M.cloth);
        const ink='#705042',stamp='#aa4939';
        for(const s of [-1,1]){
          const roll=(x,y,z)=>[z/HZ,x+.036,y*HZ+(s>0?.738:-.061)];
          turn(q,roll,0,0,0,[[-.576,.043],[-.535,.039],[.536,.039],[.576,.043]],
            j=>j===0||j===3?'#c0925a':'#f2cf95',M.cloth,k);
          if(mid)for(const u of [-1,1]){
            turn(q,roll,0,0,0,[[.575*u,.028],[.593*u,.028],[.607*u,.017]],
              j=>j===2?'#a56c3a':WALNUT,M.plank,7);
          }
          if(mid)quad(q,world,s*.184,.049,.028,s*.177,.049,.681,'#b68258',M.flat);
        }
        quad(q,world,-.144,.052,.613,.117,.052,.652,stamp,M.flat);
        for(let j=0;j<4;j++){
          const h=.17+.111*j;
          quad(q,world,-.142,.053,h,-.03+.117*(1-j%3*.356),.053,h+.018,ink,M.flat);
          quad(q,world,.098,.053,h,.154,.053,h+.023,ink,M.flat);
        }
        if(mid){
          q.quad([.072,.054,.122],[.12,.054,.14],[.156,.087,-.183],[.096,.088,-.081],stamp,M.cloth);
          disc(q,world,.096,.064,.108,.045,.117,stamp,M.flat,9);
          disc(q,world,.096,.068,.108,.024,.068,BRASS,M.metal,7);
          q.quad([-.136,.056,.126],[-.079,.056,.076],[-.021,.056,.144],[-.063,.056,.101],ink,M.flat);
        }
      }
    }else if(i===6){
      // 送货人核对封缄。信封两角折向同一枚红蜡印。
      roundBox(q,world,0,.021,-.112,.176,.038,.546,.024,'#d5b387',M.cloth,1);
      q.tri([-.176,.063,.426],[.181,.063,.426],[0,.077,.101],IVORY,M.flat);
      q.tri([-.176,.063,-.107],[.181,.063,-.107],[0,.067,.146],PEARL,M.flat);
      disc(q,world,0,.082,.151,.063,.146,'#96513d',M.flat,8);
      if(mid){
        disc(q,world,0,.086,.151,.041,.099,'#bb5941',M.flat,8);
        q.quad([0,.091,.236],[.026,.091,.149],[0,.091,.063],[-.026,.091,.149],BRASS,M.metal);
      }
    }else if(i===7){
      // 菜篮的提梁在掌心闭合，瓜果底面都落在篮中。
      turn(q,world,0,0,0,[[-1.895,.241,.145],[-1.739,.296,.188],[-.904,.369,.221],[-.818,.357,.218]],
        '#bf844f',M.plank,k);
      for(let h=0;h<(mid?6:2);h++){
        const t=h/(mid?5:1),r=.297+.073*t,d=.194+.039*t;
        turn(q,world,0,0,-1.746+.849*t,[[0,r,d],[.058,r,d]],h%2?'#936744':'#f1c283',M.plank,k);
      }
      for(const s of [-1,1])strip(q,world,[[s*.322,.02,-.823],[s*.267,.015,-.428],[s*.128,0,-.116],[0,0,-.041]],.03,'#ad7546',M.plank,5);
      oval(q,world,-.092,.018,-.801,.154,.139,.309,'#df6b42',M.flat,7,3);
      oval(q,world,.135,.079,-.862,.143,.104,.261,'#f5b753',M.flat,7,3);
      for(let j=0;j<6;j++){
        const a=.253+j*.843;
        leaflet(q,[.118,-.069,-.987],a,.214,.087,.618+.173*sin(a*2),j%2?'#478e66':'#a6b756');
      }
    }else if(i===8){
      // 眺望远岬的铜制双筒镜。皮带跟着举手的姿势垂下。
      tube(q,world,[-.191,0,.039],[.191,0,.039],.071,.067,WALNUT,M.plank,6);
      for(const s of [-1,1]){
        const x=.156*s;
        tube(q,world,[x,-.149,0],[x,.237,0],.092,.122,BRASS,M.metal,k);
        tube(q,world,[x,-.102,0],[x,.17,0],.118,.14,'#744b32',M.plank,k);
        disc(q,world,x,.246,0,.116,.289,BRASS,M.metal,k);
        disc(q,world,x,.258,0,.098,.239,'#31516a',M.flat,k);
        if(mid){
          disc(q,world,x,.261,-.027,.082,.166,'#223c4b',M.flat,k);
          disc(q,world,x-.037,.266,.083,.019,.044,PEARL,M.flat,7);
        }
      }
    }else if(i===9){
      const colors=['#92643a','#c59a57','#e6ba6d'];
      tube(q,world,[0,0,.534],[0,0,5.542],.027,.023,'#ad8551',M.plank,6);
      turn(q,world,0,0,0,[[3.487,.031],[3.623,.042],[3.93,.038],[4.151,.04],[4.689,.037],[4.956,.038],[5.112,.029]],
        j=>j===0||j===6?BRASS:j===3?mix(TEAL,IVORY,.194):TEAL,M.cloth,6);
      spire(q,world,0,0,5.532,5.683,.031,.034,TEAL,M.metal,6);
      turn(q,world,0,0,0,[[.043,.241,.104],[.532,.126,.096],[.856,.074,.063]],'#ad7745',M.plank,k);
      for(let j=0;j<11;j++){
        const x=(j-5)*.042;
        tube(q,world,[.38*x,.03,.661],[x,.077+.013*cos(j),.071+.028*cos(j*3)],.027,.026,colors[j%3],M.plank,4);
      }
      turn(q,world,0,0,.567,[[0,.129,.106],[.17,.117,.089]],TEAL,M.cloth,k);
    }
  }

  function quayHeadwear(head,pilot,near,scalp){
    if(pilot){
      // 扁铜锚簪压在耳侧。两根细叉埋进发髻，挽出的鬓发留在脸颊之外。
      const g=(x,y,z)=>[x+.363,.333+y-1.113*x-.093*z,z+.391];
      for(const h of [.036,-.052]){
        tube(head,g,[-.074,-.02,h-.097],[.096,-.012,h+.213],.013,.014,BRASS,M.metal,5);
      }
      disc(head,g,.023,.003,.061,.071,.158,'#b98049',M.metal,11);
      disc(head,g,.023,.008,.061,.054,.129,'#365651',M.plaster,10);
      for(let j=0;j<4;j++){
        const k=j*PI*.5;
        const p=(a,r)=>g(.023+.05*cos(a)*r,.018,.064+.111*sin(a)*r);
        head.tri(p(k,1),p(k-1.221,.344),p(k+1.221,.344),PEARL,M.flat);
      }
      return;
    }
    // 避让额发的薄巾，压在头顶上方一圈头发里。小片橘红衬里从反折的边露出。
    // 用发网本身的截面，包头布从鬓角到头顶都能贴住。缓存成衣时算一次。
    const n=near?24:14,red='#a94d36';
    const sew=(j,k)=>{
      const a=(j/n-.5)*PI*.844,x=sin(a),z=cos(a),y=[.064,.107,.211,.264][k]+.01*sin(3*a);
      const lateral=p=>p[0]*z-(p[2]-.183)*x/HZ;
      let r=0;
      const cut=(A,B,C)=>{
        const h=lateral(A),u=lateral(B)-h,v=lateral(C)-h;
        const t=B[1]-A[1],s=C[1]-A[1],den=u*s-v*t;
        if(abs(den)<1e-9)return;
        const m=(-h*s-(y-A[1])*v)/den,b=(u*(y-A[1])+h*t)/den;
        if(m<-.00001||b<-.00001||m+b>1.00001)return;
        const d=p=>p[0]*x+(p[2]-.183)*z/HZ;
        r=max(r,(1-m-b)*d(A)+m*d(B)+b*d(C));
      };
      for(let h=1;h<scalp.length;h++){
        const a=scalp[h-1],b=scalp[h];
        for(let t=0;t<a.length;t++){
          const p=(t+1)%a.length;
          cut(a[t],a[p],b[p]);cut(a[t],b[p],b[t]);
        }
      }
      r=(r||.385)+(k===1||k===2?.019:.007);
      return [r*x,y,.183+r*z*HZ];
    };
    const rows=Array.from({length:n+1},(_,j)=>Array.from({length:4},(_,k)=>sew(j,k)));
    for(let j=0;j<n;j++){
      for(let k=0;k<3;k++){
        const c=k===0?'#d9b078':k===2?'#f2dfb4':j%3?'#e3c9a2':'#cf8863';
        const a=rows[j][k],b=rows[j+1][k],d=rows[j][k+1],e=rows[j+1][k+1];
        head.quad(a,b,e,d,c,M.cloth);
      }
    }
    const g=(x,y,z)=>[x-.403,.297+y+.833*x-.179*z,z+.437];
    for(const s of [-1,1]){
      const a=.118*s,b=.069*s;
      head.quad(g(.008,0,.034),g(-.013,.041,-.031),g(a,.023,b+.126),g(.711*a,0,b+.289),red,M.cloth);
      head.tri(g(.002,.03,.002),g(.041*s,.007,-.336),g(.106*s,0,-.238),'#a94738',M.cloth);
    }
    oval(head,g,0,.032,-.006,.044,.046,.109,'#e5b665',M.cloth,7,3);
    if(near)for(let j=0;j<6;j++){
      const a=j*PI/3;
      oval(head,g,.055*cos(a),.034,.128*sin(a),.025,.027,.065,'#fff3d1',M.flat,5,3);
    }
  }
  // 海风把刘海梳向一侧。用一整道有内折边的弧面画大束，只在转向处留薄梢。
  // 折边藏在额头后，旧版每束各自收尖，在眉上形成一整排规则锯齿。
  function sweptFringe(head,pilot,near,hair,deep,streak,wide){
    const cut=pilot?
      [[-.426,-.095],[-.398,.071],[-.344,.198],[-.272,.281],[-.176,.346],[-.116,.384],[-.148,.312],[-.069,.343],
        [.012,.388],[.063,.438],[.051,.364],[.121,.418],[.163,.491],[.197,.538],[.246,.413],[.29,.349],
        [.347,.277],[.387,.168],[.421,-.013]]:
      [[-.42,.013],[-.385,.147],[-.329,.284],[-.299,.331],[-.255,.426],[-.212,.493],[-.159,.417],[-.101,.348],
        [-.036,.301],[.043,.279],[.023,.344],[.092,.301],[.167,.267],[.22,.254],[.197,.307],[.286,.214],
        [.342,.153],[.39,.079],[.425,-.131]];
    const crown=pilot?.197:-.212,n=near?7:4,glint=mix(hair,streak,pilot?.514:.447);
    const row=(j,k)=>{
      const [x,z]=cut[j],q=k/n,a=sin(q*PI),side=x<crown?-1:1;
      // 中段逐级回到分发线，背面折回发网里面。高光顺发束错开。
      const u=x+(crown-x)*(.471*q+.04*a)+side*.028*a;
      const w=z*(1-q)+(.91+.035*cos(8*x))*q;
      const radius=.487+wide,ball=max(.041,1-(u/radius)**2-.705*max(0,w-.154)**2);
      const v=(.438+.044*a)*Math.sqrt(ball)-.113*q**4;
      return [u,v,w];
    };
    const normal=([x,y,z])=>norm(1.94*x,.979,1.163*(z-.171));
    const grain=(j,k)=>{
      const h=cos(2.316*j),q=k/n;
      const gloss=(.472+.311*h)*max(0,1-abs(q-.357-.045*h)*5.477);
      return mix(mix(k===0&&j%3?deep:hair,deep,.246-.147*h),glint,gloss);
    };
    const back=([x,y,z])=>[.946*x,y-.118,z+.106];
    for(let j=0;j<cut.length-1;j++){
      let a=row(j,0),b=row(j+1,0);
      head.quad(a,b,back(b),back(a),deep,M.flat);
      for(let k=1;k<=n;k++){
        const c=row(j+1,k),d=row(j,k),A=normal(a),B=normal(b),C=normal(c),D=normal(d);
        const u=grain(j,k-1),v=grain(j+1,k-1),w=grain(j+1,k),x=grain(j,k);
        head.triN(a,b,c,A,B,C,u,v,w,M.flat);head.triN(a,c,d,A,C,D,u,w,x,M.flat);
        if(!j)head.quad(a,d,back(d),back(a),deep,M.flat);
        if(j===cut.length-2)head.quad(b,c,back(c),back(b),deep,M.flat);
        a=d;b=c;
      }
    }
  }
  function hairstyle(parts,i,near,mid,hair,deep,wide,staff,cap){
    const {head}=parts;
    const tucked=cap&&cap!=='curl'&&cap!=='knot';
    const n=near?i===6?18:22:mid?14:8;
    const quay=i===0||i===4,streak=mix(hair,IVORY,quay?.273:.237),bob=i===0;
    const covered=!parts.resting&&(tucked||i===1&&staff||[2,6,7,8,9].includes(i));
    const tuckedFringe=covered&&i!==2;
    const fringeHeight=cap==='veil'||cap==='felt'||cap==='roll'||cap==='cap'?.387:cap==='hood'?.576:i===6||i===9?.362:.562;
    const scalp=[],count=near?covered?20:24:mid?14:8,rows=near?covered?5:6:covered?4:5;
    const part=portraits[i][8],closeCap=['veil','cap','roll'].includes(cap);
    for(let j=0;j<=rows;j++){
      const k=j/rows,ring=[];
      for(let h=0;h<count;h++){
        const a=TAU*h/count,front=smooth((sin(a)-.337)/.556);
        const ear=!bob&&i!==2&&i!==4?smooth((cos(a)**2-.641)/.356)*.474:0;
        const hem=-.817+front*(cap==='veil'?1.234:quay?1.459:1.162)-(bob?(parts.resting?.064:.393):0)*(1-front)+.042*sin(a*4+i)+ear*(1-front);
        const tip=covered?.861:1.103+.074*max(0,cos(a-.36))*(i===3||i===5?1:.21);
        const root=i>=10&&closeCap?.117*(.796+.204*sin(6*a+.412*i))*front*(1-k):0;
        const z=hem+(tip-hem)*k-root;
        const gathered=closeCap?smooth((z-.269)*7.476)*front*.046:0;
        const taper=covered?smooth((z-.36)/.632)*.114+gathered:0;
        const nape=smooth((-z-.111)/.863)*(.408+.042*cos(7*a+1.37*i))*(bob?.51:1);
        const tuck=(covered?.103:.127)*smooth((.23-sin(a))/.391)*smooth((-z-.221)/.643);
        const crown=covered?1.016:1.057;
        // 耳前发带接到发际，耳后向内梳，不让颞部发片横穿耳窝。
        const socket=i>=10?.129*smooth((cos(a)**2-.548)/.451)*smooth(1-abs(z+.169)/.579)*smooth((sin(a)+.159)/.379):0;
        const r=Math.sqrt(max(.009,1-Math.pow(max(0,z-.096)/crown,2)))+.022*sin(a*9+i)*(1-k)-taper-nape-socket;
        ring.push([(wide+.491)*r*cos(a),(.464+.537*wide)*r*sin(a)-.051+.042*front+tuck,z]);
      }
      scalp.push(ring);
    }
    loft(head,scalp,k=>k<2?deep:hair,M.flat,covered?false:'top');
    // 枕骨后沿不是一道齐剪的弧。从同一束的上缘向里收住发尾，再将较软的侧绒引到耳后。
    if(near&&i>=10&&cap!=='hood'){
      for(let j=count/2+1;j<count-1;j++){
        const s=sin(j*TAU/count),c=cos(j*TAU/count);
        const bend=.416+.222*sin(6.17*j+i);
        const strand=(v,t,d)=>{
          const a=scalp[t][j],b=scalp[t][j+1],w=.023*d;
          return [a[0]+(b[0]-a[0])*v+w*c,a[1]+(b[1]-a[1])*v+w*s,a[2]+(b[2]-a[2])*v];
        };
        const A=strand(.014,0,0),B=strand(.941,0,0),U=strand(bend,1,0),D=strand(bend,0,.64);
        const tip=strand(bend+.161*sin(i*3.7+j),0,-1.15);
        tip[2]-=.045+.068*random(3*j,i);
        const lower=strand(bend*.74,0,-.52),inner=strand(.413+bend*.526,0,-.463);
        lower[2]+=(tip[2]-lower[2])*.682;inner[2]+=(tip[2]-inner[2])*.83;
        const glow=mix(deep,hair,.146+.31*random(i,2*j));
        const raw=norm(c,s,-.37),shade=norm(c,s,-.69),tied=norm(c,s,-.13);
        head.triN(A,D,U,shade,raw,tied,deep,glow,hair,M.flat);
        head.triN(D,B,U,raw,shade,tied,glow,deep,hair,M.flat);
        head.triN(A,lower,D,shade,shade,raw,deep,deep,glow,M.flat);
        head.triN(lower,tip,D,shade,shade,raw,deep,deep,glow,M.flat);
        head.triN(tip,inner,D,shade,shade,raw,deep,deep,glow,M.flat);
        head.triN(inner,B,D,shade,shade,raw,deep,deep,glow,M.flat);
      }
    }
    // 侧鬓贴着耳前走弧线，发梢分细，靠内侧染深。反光沿最外一道弧转向。
    const lock=(x,z,y,w,h,drift,col,front=.019,under=false)=>{
      const ring=[[0,.081,.09,.012,1],[.154,.457,.394,front,.83],[.376,.849,.687,front+.011,.396],
        [.642,1,.713,.021,0],[.884,.767,.514,-.053,-.036],[1,.253,.202,-.089,.037]];
      const bands=near&&!under?ring:ring.filter((_,j)=>j!==1);
      const curve=(a,v)=>{
        const [t,u,d,f,k]=a,c=cos(v),s=sin(v);
        return [x+w*c*u+drift*k,y+w*s*d+f,z+h*t+w*c*.189];
      };
      const l=near&&!under?6:5;
      const rows=bands.map(a=>Array.from({length:l},(_,j)=>curve(a,j*TAU/l)));
      loft(head,rows,j=>j===0?deep:j===2?mix(col,streak,.147):j===bands.length-1?deep:col,M.flat);
      if(near&&!under){
        const s=x<0?1:-1;
        const ribbon=(j,a)=>{const p=curve(ring[j],PI*.5+a*s);p[1]+=.0016;return p;};
        const sheen=mix(col,streak,.627);
        head.tri(ribbon(1,.151),ribbon(2,.324),ribbon(3,.142),sheen,M.flat);
        head.tri(ribbon(2,.078),ribbon(2,.263),ribbon(3,.142),sheen,M.flat);
      }
    };
    // 从分发线向外分束，靠眉心的发梢更短。帽带下藏入发根，额角留出呼吸的碎发。
    if(mid&&quay)sweptFringe(head,i===4,near,hair,deep,streak,wide);
    else if(mid&&!(i===1&&staff)&&i!==7&&cap!=='curl'){
      const locks=cap==='veil'?3:tuckedFringe?4:6,partX=part*(tuckedFringe?.71:1);
      const radius=.476+wide,edge=cap==='roll'?.382:.418;
      for(let j=0;j<locks;j++){
        const u=(j+.47)/locks;
        const tipX=(u-.5)*edge*2;
        const side=tipX<partX?-1:1;
        const start=.524*tipX+partX*.388;
        const z=tuckedFringe?fringeHeight+.145:i===8||i===2?.741:1.086+.046*cos(1.523*j+i);
        // 前发成束的数量随头巾、帽胎固定，束尖随分缝方向落下，额头留一两处短贴发。
        const notch=i>=10?.048*sin(2.371*j+.819*i):0;
        const flow=cap==='veil'||cap==='cap'||cap==='roll'?.109:i>=10?.075:.024;
        const tilt=Math.min(1,abs(tipX)*2.61);
        const end=(tuckedFringe?.237:.218)+.115*random(i,j)-.149*tilt**3+notch-flow*(.135+.865*tilt)+.052*cos(2.381*j-.861*i);
        const width=(1.081+notch*.844)*edge/locks;
        const strand=(a,v,gloss=0)=>{
          const b=1-a,d=sin(PI*a),drift=(.073+.046*random(i,j+3))*d*side;
          const w=width*(.024+1.081*d**.791);
          const pos=start*b+tipX*a+drift*.681+w*v;
          const Z=z*b+end*a+.087*side*v*d+.046*sin(j*2.54+i)*v*d;
          const Y=((cap==='veil'?.406:.422)+.041*d+.006*cos(j*1.38))*Math.sqrt(max(.067,1-(pos/radius)**2-.571*max(0,Z-.246)**2));
          const t=cap==='veil'?.031*smooth((Z-.216)*6.572):cap==='roll'||cap==='cap'?.022*smooth((Z-.296)*5.782):0;
          const r=.023*(1-v*v)-.15*b**4+.005*gloss-t;
          return [pos,Y+r,Z];
        };
        const split=near?3:2,steps=near?6:5;
        const row=t=>Array.from({length:split+1},(_,k)=>strand(t,2*k/split-1));
        const light=mix(hair,streak,.629),shadow=mix(hair,deep,.466);
        let prev=row(0);
        for(let k=1;k<=steps;k++){
          const next=row(k/steps);
          for(let v=1;v<=split;v++){
            const p=prev[v-1],q=prev[v],s=next[v],r=next[v-1];
            const normal=p=>norm(2*p[0],.797,(p[2]-.643)*1.913);
            const a=normal(p),b=normal(q),c=normal(s),d=normal(r);
            const base=(j+v+k)%3?hair:mix(hair,streak,.093);
            // 反光在同一张发片内衰减。不要额外插入能从侧面看见的三角亮片。
            const bright=near&&k===3?light:base;
            const flare=near&&k===3&&v===2?mix(bright,streak,.376):bright;
            head.triN(p,q,s,a,b,c,v===1?shadow:base,base,flare,M.flat);
            head.triN(p,s,r,a,c,d,base,v===split?shadow:flare,v===1?shadow:bright,M.flat);
          }
          prev=next;
        }
        if(near){
          // 侧边碎发的末梢向内弯，落回前额，根部颜色和上层头发一致。
          if(!(j%2)){
            const p=strand(.615,-.613,1),q=strand(.786,-.838,1),s=strand(1,0),m=[s[0]+.033*side,s[1]-.004,s[2]-.043];
            head.tri(p,q,m,mix(hair,streak,.27),M.flat);
          }
        }
        const [x,y,h]=prev[1];
        head.tri(prev.at(-1),prev[0],[x*.994,y-.056,h+.111],deep,M.flat);
      }
    }
    if(mid&&cap==='veil'){
      for(const s of [-1,1]){
        lock(s*(.388+wide),s<0?-.352:-.406,.169,.068,.836,s*.031,mix(hair,deep,.227));
        if(near)lock(s*(.421+wide),-.431,.138,.031,.593,-.016*s,mix(hair,streak,.217));
      }
    }
    if(mid&&(i>=10||parts.resting)&&!['hood','veil','curl','knot'].includes(cap)){
      for(const s of [-1,1]){
        const w=.067+.012*random(i,9),side=portraits[i][8];
        lock(s*(.392+wide),-.301-.178*random(s*3,i),.186,w,.824,s*.026-side*.043,
          s<0?hair:mix(hair,deep,.311),.041);
        if(near){
          const shift=s*side,knot=(k,w)=>{
            const t=k*.25,slip=sin(PI*t);
            return [s*(.441+wide-.018*t+.026*slip-w*.036*(.16+.84*slip)),
              .116+.103*slip-.049*t+w*.027*(.16+.84*slip),.389-.797*t-shift*w*.083*slip];
          };
          for(let j=0;j<4;j++)head.quad(knot(j,-1),knot(j,1),knot(j+1,1),knot(j+1,-1),j===3?deep:mix(hair,streak,.19),M.flat);
          // 两缕由一侧鬓发的底层绕向额角。不另插亮色薄片在耳窝上。
          let a,b;
          for(let j=0;j<6;j++){
            const t=j*.2,r=sin(PI*t),w=(.002+.011*r)*s;
            const x=s*(.396+wide+.019*t+.046*r),y=.184+.087*r+.036*t,z=.244-.613*t-.039*shift*r;
            const A=[x-w,y+s*w,z],B=[x+w,y-s*w,z-.019*r];
            const u=norm(.745*s,.319,.027),v=norm(.519*s,.76,.18);
            if(j){
              head.triN(a,A,B,u,u,v,deep,deep,hair,M.flat);
              head.triN(a,B,b,u,v,v,deep,hair,hair,M.flat);
            }
            a=A;b=B;
          }
        }
      }
    }
    if(parts.resting)return;
    if(quay&&mid)quayHeadwear(head,i===4,near,scalp);
    if(i===0||i===4||i===2){
      for(const s of [-1,1]){
        if(bob)for(let k=0;k<(near?5:3);k++){
          const t=k/(near?4:2),end=-.977-.264*t+.137*sin(k*1.971);
          lock(s*(.434+.072*sin(PI*t)),end,.109-.511*t,.121-.012*t,
            .547+.32*t-end,s*(.089*cos(k+.861)-.039),k%2?mix(hair,deep,.278):hair,.019,k>0);
        }
        if(quay)lock(.419*s,-.735,.172,.068,1.224,-.061*s,hair);
        else lock(.41*s,-.484,.186,.074,1.033,.072*s,hair);
      }
    }
    if(i===2){
      for(const s of [-1,1]){
        plait(parts,i,s,wide,near,mid,hair,deep,'#cb6953');
      }
      turn(head,world,0,-.029,.666,[[0,.824,.783],[.087,.791,.76],[.171,.54,.518],[.631,.509,.489],[.809,.42,.39]],
        '#e5b469',M.cloth,n);
      turn(head,world,0,-.029,.87,[[0,.544,.52],[.227,.529,.505]],'#a75543',M.cloth,n);
      if(mid){
        for(let j=0;j<5;j++)oval(head,world,.378+.085*cos(TAU*j/5),.349,.978+.209*sin(TAU*j/5),.078,.048,.171,IVORY,M.flat,6,3);
        oval(head,world,.378,.407,.978,.065,.04,.156,BRASS,M.flat,7,3);
      }
    }
    if(i===1&&staff){
      bakerBonnet(head,near,mid,false,IVORY);
      if(near)for(const s of [-1,1]){
        turn(head,world,s*.08,.36,-.524,[[0,.021,.023,-.038,s*.047],[.081,.094,.051],[.162,.061,.029,.021,-s*.019]],deep,M.flat,7);
      }
    }
    if(i===4){
      turn(head,world,0,-.593,-.556,[[0,.078,.117,-.168],[.467,.156,.19,-.227],[.793,.186,.175,-.18],[1.06,.116,.161],[1.271,.088,.124]],deep,M.flat,8);
      oval(head,world,0,-.462,.603,.169,.121,.212,'#f29544',M.cloth,7,3);
    }
    function tack(f){
      // 在帽面内留一段钉脚，斜看陶釉别针时能看到金属侧壁。
      const spin=(u,v,z)=>f(u,z/HZ,-v*HZ);
      turn(head,spin,0,0,0,[[-.173,.047],[-.036,.073],[.033,.073]],'#90633d',M.metal,near?9:6);
    }
    if(i===6||i===9){
      // 驿使的衬帽垂向后颈，巡岸人的卷檐挡海风。搭扣都沿帽圈弧线固定。
      const felt=i===9,hat=felt?'#9a6842':'#7d3e30',edge=mix(hat,IVORY,.277);
      const profile=felt?
        [[.386,.482,.433],[.561,.548,.499],[.83,.509,.472],[1.036,.491,.431,-.029],
          [1.22,.421,.377,-.062,-.019],[1.35,.289,.249,-.114,-.039],[1.373,.078,.071,-.117,-.036]]:
        [[.398,.514,.481],[.544,.543,.513],[.694,.536,.494,-.016],[.829,.531,.471,-.022],
          [1.117,.489,.426,-.088,-.038],[1.29,.376,.356,-.151,-.076],[1.448,.273,.257,-.27,-.124],
          [1.493,.194,.166,-.372,-.189],[1.466,.105,.098,-.461,-.244],[1.389,.041,.051,-.549,-.309]];
      const crown=profile.map(([z,r,d,dy=0,dx=0],k)=>Array.from({length:n},(_,j)=>{
        const a=j*TAU/n,fold=(felt?.012:.021)*cos(7*a-k*.309)*sin(k*PI/profile.length);
        return [dx+(r+fold)*cos(a),dy+(d+fold)*sin(a)-.046,z+.034*cos(a*2.271+k*.371)];
      }));
      loft(head,crown,k=>k===1?mix(hat,edge,.411):k===profile.length-2?mix(hat,deep,.272):hat,M.cloth,true);
      if(felt){
        const brim=[[.483,.511,.483],[.451,.631,.553],[.534,.652,.572],[.644,.639,.559],[.603,.52,.486]];
        const rows=brim.map(([z,r,d])=>Array.from({length:n},(_,j)=>{
          const a=TAU*j/n;
          return [r*cos(a),d*sin(a)-.041,z+.049*cos(a*3+.17)-.064*sin(a)];
        }));
        loft(head,rows,j=>j===0?'#7a5238':j===2?edge:hat,M.cloth);
        turn(head,world,0,-.046,.631,[[0,.556,.517],[.091,.542,.506],[.204,.528,.492]],'#593e32',M.plank,n);
        if(mid)turn(head,world,0,-.051,.637,[[0,.561,.522],[.038,.556,.521]],'#b18a58',M.plank,n);
      }else{
        const cap=(j,t)=>{
          const a=(.262+1.476*j/n)*PI,fr=Math.pow(max(0,cos(a)*1.486),3);
          const fold=t*(.043*sin(8*a+t*1.341)+.014*sin(13*a));
          const l=.642-t*(1.61-.563*fr-.139*sin(2*a)+.132*cos(3*a));
          return [(.536+fold-.101*t*t)*sin(a),(.506+fold-.078*t*t)*cos(a)-.052+.059*t*t,l];
        };
        const rows=[1,.934,.887,.786,.542,.22,0];
        tailored(head,n,rows.length,(j,k)=>cap(n-j,rows[k]),(j,k)=>k===1?'#b47a48':
          mix(hat,deep,.114*(1+cos(8*j*PI/n))),false);
        for(const j of [0,n])strip(head,world,[cap(j,0),cap(j,.49),cap(j,.87),cap(j,1)],.013,'#c59064',M.cloth,4);
        if(mid)turn(head,world,0,-.036,.519,[[0,.55,.521],[.064,.551,.521],[.176,.544,.512]],
          j=>j===0?'#c58f54':'#6b352c',M.cloth,n);
      }
      if(mid){
        const x0=felt?-.367:-.356,y0=felt?.324:.365,z0=felt?.753:.607;
        const crest=(x,d,z)=>[x0+.731*x-.682*d,y0+.681*x+.731*d,z0+z];
        tack(crest);
        disc(head,crest,0,.018,0,.077,.181,BRASS,M.metal,9);
        disc(head,crest,0,.021,0,.05,.114,felt?'#60837b':'#9d4c36',M.flat,8);
        head.quad(crest(0,.026,.094),crest(.028,.026,0),crest(0,.026,-.089),crest(-.032,.026,0),IVORY,M.metal);
        if(!felt){
          // 外弧沿羽轴逐渐变细，毛羽只在近处破开少数缺口。
          const feather=(j,u)=>{
            const t=j/10,q=t*(2-t),r=.143*sin(PI*t)**.683+1e-5;
            return crest(-.326*q+r*u,.004-.046*t+.023*u,1.077*t+.112*t*u);
          };
          const plume='#f3deb0';
          for(let j=0;j<10;j++)for(const s of [-1,1]){
            const q=(j===4&&s<0||j===7&&s>0)?.527:1;
            head.quad(feather(j,0),feather(j,s*q),feather(j+1,s),feather(j+1,0),
              s===1?plume:'#c9af84',M.cloth);
          }
          if(near)for(let j=0;j<5;j++)head.stem(feather(2*j,0),feather(2*j+2,0),.008,.007,BRASS,M.metal,4);
        }
      }
    }
    if(i===8){
      // 旅人的斜软帽。深色内圈贴住额头，侧面能看见接缝和一枚小铜扣。
      turn(head,world,0,-.021,.487,[[0,.461,.443],[.113,.489,.451],[.167,.517,.471,.013],
        [.283,.588,.549,.014,.054],[.464,.574,.556,-.007,.086],
        [.693,.483,.442,-.017,.073],[.866,.251,.241,-.046,.054]],
        j=>j===0?'#7d4833':j===1?'#a57241':j===2?'#bf914f':'#d6b56f',M.cloth,n);
      oval(head,world,.068,-.061,1.393,.058,.055,.108,WALNUT,M.cloth,7,3);
      if(mid){
        const pin=(x,d,z)=>[-.243+.857*x-.543*d,.464+.521*x+.836*d,.841+z];
        tack(pin);
        disc(head,pin,0,.017,0,.079,.182,'#9c5434',M.cloth,11);
        disc(head,pin,0,.021,0,.061,.136,'#c78f54',M.metal,9);
        head.quad(pin(0,.028,.121),pin(.021,.028,.019),pin(.003,.028,-.108),pin(-.019,.028,.018),IVORY,M.flat);
        head.quad(pin(-.049,.03,.013),pin(.002,.03,.042),pin(.049,.03,.018),pin(.001,.03,-.029),PEARL,M.flat);
      }
      for(const s of [-1,1])lock(.421*s,-.904,.117,.135,1.314,-.051*s,hair);
    }
    if(i===7){
      // 银发从偏分梳成两道相向的波浪，后颈收紧，在脑后盘成发髻。
      const bands=[[.35,.436,.381],[.486,.506,.469],[.674,.535,.506],[.851,.487,.432],
        [1.049,.376,.337],[1.138,.219,.217],[1.171,.047,.063]];
      const count=near?24:mid?16:8;
      const shape=(j,h)=>{
        const a=j*TAU/count,u=cos(a),v=sin(a),s=h/6;
        const [z,x,y]=bands[h],front=smooth((u-.19)*1.71),sweep=sin(a*2.219+s*1.499);
        const k=.019*cos(a*7-2.321*s)+.007*cos(a*12-s);
        return [-(x+k)*v-.036*s*s,(y+k)*u-.024-.239*s*s,
          z-.529*(1-front)*(1-s)**2-.134*sweep*front*(1-s)+.064*cos(a*4.72+.812)*s*(1-s)];
      };
      tailored(head,count,7,shape,(j,h)=>h===0?deep:h===5?mix(hair,streak,.319):
        mix(hair,streak,.239+.238*sin(j*TAU*7/count-h*.389)),true,M.flat);
      oval(head,world,-.036,-.263,1.145,.101,.092,.049,hair,M.flat,7,3);
      const coils=[[.302,.051,.061],[.391,.211,.17],[.606,.313,.257],[.957,.321,.261],
        [1.236,.279,.213],[1.36,.171,.138],[1.418,.029,.031]];
      const bun=coils.map(([z,r,d],j)=>Array.from({length:near?14:8},(_,h)=>{
        const a=TAU*h/(near?14:8),k=sin(a*5-3.6*j/coils.length);
        return [(r+.021*k)*cos(a)-.036,(d+.016*k)*sin(a)-.442-.036*sin(j*.83),z+.029*k];
      }));
      loft(head,bun,j=>j===0?deep:j===3?mix(hair,streak,.474):hair,M.flat,true);
      if(mid){
        for(const s of [-1,1])lock(.444*s,-.394,.167,.073,.983,.049*s,hair);
        tube(head,world,[-.342,-.488,.827],[.398,-.544,1.213],.013,.022,WALNUT,M.plank,5);
        oval(head,world,.389,-.539,1.214,.046,.046,.112,'#b27a4a',M.flat,6,3);
      }
    }
    if(near&&i===3){
      tube(head,world,[.436,.102,-.133],[.523,-.173,.577],.029,.035,'#e2a14c',M.plank,6);
      tube(head,world,[.523,-.173,.577],[.546,-.208,.679],.035,.002,'#ffe5b1',M.plank,6);
    }
  }
  // 同一部件内按位置、法线、材质与颜色合并重复顶点，保留衣领、五官处的硬边。
  // 仍用场景自己的 actorBatch 上传索引。无批绘的离线巡检从同一张索引表展开。
  function bindParts(parts){
    const P=[],N=[],C=[],I=[],M=[],ranges={};
    for(const [key,g] of Object.entries(parts)){
      const from=P.length,first=I.length,{p,n,c,m,shaft}=g;
      let size=64;
      while(size<m.length*1.5)size*=2;
      const slots=new Int32Array(size);
      for(let i=0,j=0;i<m.length;i++,j+=3){
        let h=(ir(p[j]*8191)*73856093^ir(p[j+1]*8191)*19349663^ir(p[j+2]*8191)*83492791^
          ir(n[j]*3301)^ir(n[j+1]*9719)^ir(c[j+1]*653)^m[i]*71)&(size-1);
        let k;
        for(;;h=(h+1)&(size-1)){
          const prev=slots[h]-1;
          if(prev<0){
            slots[h]=i+1;k=P.length/3;
            P.push(p[j],p[j+1],p[j+2]);N.push(n[j],n[j+1],n[j+2]);C.push(c[j],c[j+1],c[j+2]);
            break;
          }
          const b=prev*3;
          if(m[i]===m[prev]&&p[b]===p[j]&&p[b+1]===p[j+1]&&p[b+2]===p[j+2]&&n[b]===n[j]&&
             n[b+1]===n[j+1]&&n[b+2]===n[j+2]&&c[b]===c[j]&&c[b+1]===c[j+1]&&c[b+2]===c[j+2]&&
             (!shaft||shaft.p[b]===shaft.p[j]&&shaft.p[b+1]===shaft.p[j+1]&&shaft.p[b+2]===shaft.p[j+2]&&
              shaft.n[b]===shaft.n[j]&&shaft.n[b+1]===shaft.n[j+1]&&shaft.n[b+2]===shaft.n[j+2])){
            k=I[first+prev];break;
          }
        }
        I.push(k);
        if(i%3===0)M.push(m[i]%32);
      }
      const range=ranges[key]={from,to:P.length};
      if(shaft){
        // 换握只要缓存手套两种曲度的顶点与法线。角色、其他衣物、颜色及索引仍用同一份。
        const local=range.shaft={P:new Float32Array(P.length-from),N:new Float32Array(P.length-from)};
        for(let a=first,b=0;a<I.length;a++,b+=3){
          const j=3*I[a]-from;
          for(let k=0;k<3;k++){local.P[j+k]=shaft.p[b+k];local.N[j+k]=shaft.n[b+k];}
        }
      }
      if((key==='hand0'||key==='hand1')&&P[from+2]<-.64){
        // 绑定时一次性按分段整理，隔帧只转六次截面。未展开的远景指掌保留低模。
        const ring=[];
        let j=from;
        for(;j<P.length&&P[j+2]<-.153;j+=3)ring.push(j);
        range.knuckle=j;
        range.ring=new Uint32Array(ring.sort((a,b)=>P[a+2]-P[b+2]));
      }
    }
    const indices=P.length/3>65535?Uint32Array:Uint16Array;
    const template={P:new Float32Array(P),N:new Float32Array(N),C:new Float32Array(C),M:new Uint8Array(M),I:new indices(I)};
    return {template,ranges,P:template.P.slice(),N:template.N.slice()};
  }
  function submitModel(m,model,id){
    const {template,P,N}=model,pk=id*32;
    if(m.capturePet?.(template,P,N,pk))return;
    const {C,I,M}=template;
    for(let i=0;i<I.length;i++){
      const j=I[i]*3;
      m.p.push(P[j],P[j+1],P[j+2]);m.n.push(N[j],N[j+1],N[j+2]);
      m.c.push(C[j],C[j+1],C[j+2]);m.m.push(M[(i/3)|0]+pk);m.w.push(-1);
    }
  }
  // 局部 +y 为朝前方向。各部件先在等比例坐标中转动，最后才换回游戏的高度单位。
  const HZ=2.83/1.155;
  function stamp(rig,key,p,yaw,pitch,scale,bank=0,grip,expression,span=1){
    const sy=sin(yaw),cy=cos(yaw),sp=sin(pitch),cp=cos(pitch);
    const ox=p[0],oy=p[1],oz=p[2],sb=bank?sin(bank):0,cb=bank?cos(bank):1;
    const {P:q,N:n}=rig.template,{P,N}=rig,{from,to}=rig.ranges[key];
    // 主轴预乘。披肩的倾斜、摇头和斜坡着靴共用此变换，逐顶点只处理掌指弯曲。
    const a=sy*cb-cy*sp*sb,b=cy*cp,c=-sy*sb-cy*sp*cb;
    const d=-cy*cb-sy*sp*sb,e=sy*cp,f=cy*sb-sy*sp*cb;
    const g=cp*sb,h=sp,k=cp*cb;
    const A=scale*a*span,B=scale*b,C=scale*c/HZ,D=scale*d*span,E=scale*e,F=scale*f/HZ;
    const G=scale*g*HZ*span,H=scale*h*HZ,K=scale*k;
    if(expression){
      // 只在眼口的局部小网格上弯曲。先按两侧眉尾、眼球和嘴角移位，再让落点贴住脸。
      // 屏幕外沿转头时仍沿角色自己的竖轴闭眼，不把整只眼睛压向世界高度。
      const {h:level,mouth,mw,tip,eyePos}=rig.face;
      const {shut,warm,raise,frown,look,lower,sound}=expression;
      // 同一小块共用一组弯曲系数。帧内仅求一次眉形、眼睑高度与口型，不在逐顶点循环里查部件名。
      let sx=1,dx=0,sz=1,dz=0,tilt=0,bend=0,side=0;
      if(key==='open'||key==='gaze'){
        sz=1-shut;
        tilt=tip*5.64*shut;
        dz=(level-.042)*shut-eyePos*tilt;
        if(key==='gaze'){
          dx=look;
        }
      }else if(key==='brows'){
        tilt=frown;side=.019*warm;dz=raise-eyePos*tilt;
      }else if(key==='voice'){
        sx=1-(1-sound)*.367;sz=1-(1-sound)*.814;
        dz=mouth*(1-sz)-.008*sound;
      }else{
        bend=.016*warm/(mw*mw);dz=-.004*warm;
      }
      const gaze=key==='gaze',shape=rig.face;
      const follow=gaze||key==='open'||key==='lips'||key==='voice';
      let depth;
      if(follow){
        const range=rig.ranges[key];
        if(!range.depth){
          range.depth=new Float32Array((to-from)/3);
          for(let j=from;j<to;j+=3)
            range.depth[(j-from)/3]=q[j+1]-cheekSurface(shape.bands,shape.rings,q[j],q[j+2]);
        }
        depth=range.depth;
      }
      for(let j=from;j<to;j+=3){
        const x=q[j],y=q[j+1],z=q[j+2],u=n[j],v=n[j+1],w=n[j+2];
        const U=sx*x+dx+(gaze?(x<0?-expression.focus:expression.focus):0);
        let W=sz*z+dz+abs(x)*tilt+x*x*bend+(x<0?-side:side);
        // 闭眼时让上睑遮住圆形虹膜。瞳孔、高光与虹膜一起跟随视线，不跟着眼白压扁。
        if(gaze){
          const t=(abs(U)-eyePos)/shape.half,d=Math.sqrt(max(0,1-t*t));
          const m=level+(shape.slant+.024*(U<0?-1:1)*shape.asym)*t-.015*t*t;
          const mid=sz*m+dz+abs(U)*tilt;
          const hi=mid+sz*(shape.eye+.02)*d**shape.upper*(1+.074*t);
          const lo=mid-sz*(shape.eye+.015)*d**shape.bottom;
          // 接近睑缘时逐步减小移动量，不把一排虹膜或高光顶点压到一条水平线上。
          const pad=min(.019,(hi-lo)*.264),top=hi-.004-pad,base=lo+.004+pad;
          // 眼睑微遮上虹膜。瞳孔仍照着来人的方向移动，给下缘透出一丝反光。
          const aim=z+lower+.026*smooth((z-level)/shape.eye);
          W=aim<base?base-pad*(base-aim)/(pad+base-aim):aim>top?top+pad*(aim-top)/(pad+aim-top):aim;
        }
        const V=follow?cheekSurface(shape.bands,shape.rings,U,W)+depth[(j-from)/3]:
          y+1.18*(x*x-U*U)+.193*(z*z-W*W);
        P[j]=ox+A*U+B*V+C*W;P[j+1]=oy+D*U+E*V+F*W;P[j+2]=oz+G*U+H*V+K*W;
        N[j]=a*u+b*v+c*w;N[j+1]=d*u+e*v+f*w;N[j+2]=g*u+h*v+k*w;
      }
      return;
    }
    if(grip?.napeJoin){
      const base=grip.napeBase,height=grip.napeJoin;
      for(let j=from;j<to;j+=3){
        const x=q[j],y=q[j+1]-.027,z=q[j+2]-base,u=n[j],v=n[j+1],w=n[j+2];
        const r=smooth((q[j+2]-5.392)/(height-5.392));
        P[j]+=(ox+A*x+B*y+C*z-P[j])*r;
        P[j+1]+=(oy+D*x+E*y+F*z-P[j+1])*r;
        P[j+2]+=(oz+G*x+H*y+K*z-P[j+2])*r;
        N[j]+=(a*u+b*v+c*w-N[j])*r;
        N[j+1]+=(d*u+e*v+f*w-N[j+1])*r;
        N[j+2]+=(g*u+h*v+k*w-N[j+2])*r;
      }
      return;
    }
    if(grip?.broom){
      // 手套将指列绕腕轴旋到扫帚方向。接袖的部分由 sleeveBend 用同一转角处理。
      const {rc,rs}=grip,held=rig.ranges[key].shaft,points=held?.P||q,normals=held?.N||n,base=held?from:0;
      const U=A*rc+B*rs,V=B*rc-A*rs,J=D*rc+E*rs,L=E*rc-D*rs,Q=G*rc+H*rs,T=H*rc-G*rs;
      for(let j=rig.ranges[key].knuckle??from;j<to;j+=3){
        const i=j-base,x=points[i],y=points[i+1],z=points[i+2],u=normals[i],v=normals[i+1],w=normals[i+2];
        P[j]=ox+U*x+V*y+C*z;P[j+1]=oy+J*x+L*y+F*z;P[j+2]=oz+Q*x+T*y+K*z;
        N[j]=(U*u+V*v)/scale+c*w;N[j+1]=(J*u+L*v)/scale+f*w;N[j+2]=(Q*u+T*v)/(HZ*scale)+k*w;
      }
      return;
    }
    if(grip===undefined){
      for(let j=from;j<to;j+=3){
        const x=q[j],y=q[j+1],z=q[j+2],u=n[j],v=n[j+1],w=n[j+2];
        P[j]=ox+A*x+B*y+C*z;P[j+1]=oy+D*x+E*y+F*z;P[j+2]=oz+G*x+H*y+K*z;
        N[j]=a*u+b*v+c*w;N[j+1]=d*u+e*v+f*w;N[j+2]=g*u+h*v+k*w;
      }
      return;
    }
    for(let j=rig.ranges[key].knuckle??from;j<to;j+=3){
      const u=n[j];
      let x=q[j],y=q[j+1],z=q[j+2],v=n[j+1],w=n[j+2];
      if(grip>0&&z>.122&&abs(x)<.124){
        // 靠掌近节幅度小，指尖跟着包住握柄。拇指在外侧，保留对指距离。
        const t=(z-.122)/.283,angle=t*grip*(1.15+1.298*t);
        const st=sin(angle),ct=cos(angle),dy=y-.022;
        x*=1-.222*grip*t;
        y=.022+dy*ct+.058*(1-ct)+t*.029*grip;
        z=.122+(.283*t)*(1-grip)+grip*.126*sin(1.994*t)-dy*HZ*st;
        const ny=v*ct+w*st;
        w=w*ct-v*st;v=ny;
      }
      P[j]=ox+A*x+B*y+C*z;P[j+1]=oy+D*x+E*y+F*z;P[j+2]=oz+G*x+H*y+K*z;
      N[j]=a*u+b*v+c*w;N[j+1]=d*u+e*v+f*w;N[j+2]=g*u+h*v+k*w;
    }
  }
  // 碰撞和让路按原路径走。这里只为脚掌保留落地时的世界坐标，防止加减速时鞋底跟着向前蹭。
  // 开地图、切换场景、长时间离开或重新读档时可以从当前两腿姿势无缝开始，不追赶旧落点。
  // 近景软靴的下缘。按与鞋模相同的十个点探测转身后脚跟、外侧和鞋头所跨的三角坡面。
  const heelLine=Array.from({length:10},(_,j)=>[.137*cos(j*TAU/10),.083+.246*sin(j*TAU/10)]);
  const footfalls=new Map();
  function gait(i,t,p,scale,profile,plant=false){
    const stride=p.step||0,rate=profile?.rate??(i===6?.932:i===7?.723:.804);
    let stance;
    if(plant&&p.pace>0){
      stance=footfalls.get(p.pk);
      if(!stance||t<stance.t||t-stance.t>.19||hypot(p.u-stance.u,p.v-stance.v)>.613){
        stance=[{},{}];
        footfalls.set(p.pk,stance);
      }
      stance.t=t;stance.u=p.u;stance.v=p.v;
    }
    const beat=t*rate+i*.147;
    const swing=sin(beat*TAU)*stride,sway=cos(beat*TAU)*stride;
    let hip=2.946+(.057*cos((beat-.214)*TAU*2)-.024)*stride;
    // 住家和商铺用实测的木地板上表面，行走时仍对整段道路随坡贴脚。
    const working=p.ground===walkZ&&!p.walking;
    const interior=p.pk>=7400&&p.pk<7406 ? .043 : working&&PP.QUARTER?.within(p.u,p.v,-.25) ? .064 : 0;
    const feet=[];
    for(let j=0;j<2;j++){
      const phase=(beat+.5*j)%1,w=clamp(phase/.424);
      let lift=p.meet?max(p.meet.lift[j],sin(PI*w)**2*stride):sin(PI*w)**2*stride;
      const walk=phase<.424?smooth(w)-.5:.5-(phase-.424)/.576;
      let swing=-.193*sin(TAU*w)*stride,sole=.36*cos(swing)+HZ*(swing<0?.329:.161)*abs(sin(swing));
      const base=(j?1:-1)*(.172+(profile?.w||0)*.21);
      // 只给转弯的街坊分开脚跟，并让转向内侧的那只靴子先让出鞋尖。
      const side=j?1:-1,width=(.074*(p.corner||0)+.058*max(0,side*(p.across||0)))*stride;
      let x=base+side*width,turn=0,v=walk*.576*(p.pace||0)*stride/(rate*scale)+.031;
      if(p.meet){
        // 用两脚各自的角度把落点逆转回躯干坐标。人转向时支撑靴仍留在原石板上。
        turn=p.meet.feet[j];
        x=base*cos(turn)-v*sin(turn);
        v=base*sin(turn)+v*cos(turn);
      }
      if(p.sidestep){
        // 手上仍端着碗或工件。躯干可以面对来客，鞋跟沿实际让路方向一前一后抬起。
        // 以走过的距离推进脚步，停住后不在原地踏动。
        const {angle,phase,weight}=p.sidestep,dx=sin(p.yaw-angle),dy=cos(p.yaw-angle);
        const side=j?1:-1,a=phase+PI*j,d=-cos(a)*weight/scale;
        const ease=max(0,sin(a));
        x=side*max(.107,x*side+.157*(dx*d*side+weight*ease*abs(dx)));
        v+=.201*dy*d;
        if(!p.meet||p.meet.lift[1-j]<.005)lift=max(lift,.791*weight*ease*ease);
      }
      if(stance){
        const pin=stance[j],s=sin(p.yaw),c=cos(p.yaw);
        if(phase>=.424){
          if(!pin.down){
            pin.u=p.u+scale*(s*x+c*v);pin.v=p.v+scale*(s*v-c*x);pin.yaw=p.yaw;pin.down=true;
          }
        }else if(pin.down){
          pin.u=pin.a;pin.v=pin.b;pin.yaw=pin.angle;pin.down=false;
        }
        if(pin.u!==undefined){
          const a=(pin.u-p.u)/scale,b=(pin.v-p.v)/scale;
          // 支撑脚不随躯干原地搓转。抬脚的一小段仍沿用前一落点和鞋尖朝向，再放开到摆腿。
          // 自然转弯时脚尖可跟身体错开约二十度；超过踝关节余量就用小幅侧步让开。
          const street=p.corner!=null,weight=pin.down?1:1-smooth(w*(street?1.072:1.236));
          const heading=pin.yaw-p.yaw,ankle=street?.436:.387,spread=street?.231:.143;
          turn=max(-ankle,min(ankle,Math.atan2(sin(heading),cos(heading))))*weight;
          x+=max(-spread,min(spread,s*a-c*b-x))*weight;
          const inward=sin(turn)*side;
          x=side*max(.127+max(.218*inward,-.106*inward),x*side);
          const limit=street?(pin.down?.301:.441):(pin.down?.209:.369);
          v+=max(-limit,min(limit,c*a+s*b-v))*weight;
          v=max(street?-.726:-.617,min(.617,v));
          if(pin.down){
            // 转弯时若踩点必须让位，提脚从脚踝实际停下的地方接续，避免一抬脚又退回原点。
            pin.a=p.u+scale*(s*x+c*v);pin.b=p.v+scale*(s*v-c*x);pin.angle=p.yaw+turn;
          }
        }
      }
      if(p.corner!=null&&v<-.456){
        // 转出拐角时滚过前掌。鞋跟随小腿抬起，踝位向前让出相同的弧长。
        const toeOff=phase>.424?smooth((phase-.701)*3.44):1-smooth(w*2.312);
        const roll=.236*smooth((-.456-v)*4.682)*toeOff;
        const slide=.329*(1-cos(roll))+.36*sin(roll)/HZ;
        x-=sin(turn)*slide;
        v+=cos(turn)*slide;
        swing-=roll;
        sole=.36*cos(swing)+HZ*(swing<0?.329:.161)*abs(sin(swing));
      }
      let dz=0,slope=0,bank=0;
      if(p.pk>=7410){
        // 两肢分别采样踏点。前脚伸到坡上时屈膝，脚跟与前掌按坡度翻转，避免鞋尖没入石板。
        const sy=sin(p.yaw),cy=cos(p.yaw);
        const floorAt=typeof p.ground==='function'?p.ground:!profile||profile.world==='metro'?walkZ:null;
        const u=p.u+scale*(sy*x+cy*v),w=p.v+scale*(sy*v-cy*x);
        const sf=turn?sin(p.yaw+turn):sy,cf=turn?cos(p.yaw+turn):cy;
        const at=(d,offset=0)=>floorAt?(floorAt(u+scale*(sf*offset+cf*d),w+scale*(sf*d-cf*offset))-p.z)/scale:0;
        const heel=at(-.143),toe=at(.289),step=1-lift*.625;
        slope=max(-.47,min(.47,Math.atan2(toe-heel,.432*HZ)))*step;
        // 横穿拱桥或斜街时，按内外掌的落差侧倾靴底，并将足踝沿鞋底法线抬至正确高度。
        const inner=at(0,-.134),outer=at(0,.134);
        bank=max(-.47,min(.47,Math.atan2((outer-inner)*cos(slope),.268*HZ)))*step;
        dz=max(-.61,min(.79,(inner+outer)*.5))+.36*(1/(cos(bank)*cos(slope))-1);
        // 木栈桥转到碎石岸时，鞋跟和脚尖中线还在平板上，外缘已先压到高一截的岸石。
        const lip=i===8&&p.sidestep;
        // 回廊与街道的折坡两端都要贴地。沿鞋底周边逐点回投，仍保留行进时抬脚的摆幅。
        const street=p.corner!=null;
        if(!interior&&floorAt&&(street||(working||p.sidestep)&&(lip||abs(slope)+abs(bank)>.003))){
          const C=cos(swing+slope),S=sin(swing+slope),B=cos(bank),D=sin(bank);
          let need=street?-Infinity:sole+dz;
          for(const [a,b] of heelLine){
            const h=a*D-.36*B/HZ,dy=b*C-h*S,dx=a*B+.36*D/HZ;
            const minZ=at(dy,dx)-HZ*(b*S+h*C);
            need=max(need,minZ-.008);
          }
          dz+=max(street?-.152:0,min(lip?.286:.157,need-sole-dz));
        }
      }
      const tread=interior?interior/scale+.006:.022;
      feet[j]={x,base,v,z:sole+.288*lift+dz+tread,pitch:swing+slope,bank,turn};
      hip=min(hip,feet[j].z+Math.sqrt(max(0,2.712**2-(feet[j].v*HZ)**2-((x-base)*HZ)**2)));
    }
    return {stride,swing,sway,hip,feet};
  }
  // 双骨解算。落脚段的鞋底沿地面反向平移，支撑脚不会跟随躯干一起上下浮动。
  function stepLeg(j,foot,hip,place){
    const x=foot.x,z=hip-foot.z,dy=foot.v*HZ,len=hypot(dy,z),angle=Math.atan2(dy,z);
    // 侧移落点时让股骨和小腿一起倾斜，髋关节固定在腰带下。
    const bank=x===foot.base?0:Math.asin((x-foot.base)*HZ/2.729),k=cos(bank);
    const a=1.369*k,b=1.36*k,clampAngle=x=>Math.acos(max(-1,min(1,x)));
    const knee=angle+clampAngle((a*a+len*len-b*b)/(2*a*len));
    const shin=angle-clampAngle((b*b+len*len-a*a)/(2*b*len));
    place('thigh'+j,foot.base,0,hip,knee,0,1,bank);
    place('shin'+j,foot.base+(x-foot.base)*a/(a+b),sin(knee)*a/HZ,hip-cos(knee)*a,shin,0,1,bank);
    place('boot'+j,x,foot.v,foot.z,foot.pitch,foot.turn,1,foot.bank);
  }
  // 以肘的折面为坐标系，x 为弯曲轴，y 朝肘窝，z 为前臂和上臂的角平分方向。
  // 两片袖子沿相切圆弧连到同一圈，手腕和肩点留在原位。极屈肘时只压短肘窝内侧。
  function sleeveBend(j,rig,origin,sy,cy,scale,dx,dy,dz,px,py,pz,dist,palmPitch,handTurn,handle){
    const sx=py*dz-pz*dy,sv=pz*dx-px*dz,sz=px*dy-py*dx;
    const ax=sy*sx+cy*sv,ay=sy*sv-cy*sx;
    const bx=-sy*px-cy*py,by=-sy*py+cy*px;
    const cx=-sy*dx-cy*dy,cyy=-sy*dy+cy*dx;
    const c=min(1,dist/2.21),s=Math.sqrt(1-c*c);
    const arc=min(.757,.355*s/max(.001,c)),rad=arc?arc*c/s:1;
    const spread=Math.atan2(s,c),stretch=max(1,dist/2.21);
    const {template:{P:q,N:n},P,N,ranges}=rig;
    for(let part=0;part<2;part++){
      const range=ranges[(part?'lower':'upper')+j];
      let last=Infinity,C,S,B,Z,inside;
      for(let v=range.from;v<range.to;v+=3){
        const a=q[v+2];
        if(a!==last){
          last=a;
          const z=abs(a+(part?0:1.105))<.00001?0:(a+(part?0:1.105))*stretch;
          if(abs(z)<arc){
            const h=z*spread/arc;
            C=cos(h);S=sin(h);Z=rad*S;B=s*arc-rad*(C-c);
          }else{
            C=c;S=z<0?-s:s;Z=z*c;B=s*abs(z);
          }
          inside=1-(1-min(1,rad/.423))*clamp(1-(abs(z)-arc)*3.3);
        }
        const x=q[v],y=q[v+1]*HZ*(q[v+1]>0?inside:1);
        const b=(B+C*y)/HZ,d=(Z-S*y)/HZ;
        // 抬肘时袖山仍缝在上衣，向里收住而非随手臂完全旋转。
        const seamPull=!part&&a>-.49?smooth((a+.49)*1.31):0;
        const across=seamPull*(j?1:-1)*.057;
        P[v]=origin[0]+scale*(ax*x+bx*b+cx*d-sy*across);
        P[v+1]=origin[1]+scale*(ay*x+by*b+cyy*d+cy*across);
        P[v+2]=origin[2]+scale*(HZ*(sz*x-pz*b-dz*d)+seamPull*.043);
        const seam=abs(a+(part?0:1.105))<.00001;
        const r=seam?1/hypot(x,q[v+1]):0;
        const u=seam?x*r:n[v],v1=seam?q[v+1]*r:n[v+1],w=seam?0:n[v+2];
        const f=v1*C+w*S,g=w*C-v1*S;
        N[v]=ax*u+bx*f+cx*g;N[v+1]=ay*u+by*f+cyy*g;N[v+2]=sz*u-pz*f-dz*g;
      }
    }
    // 手腕采用与掌心相同的一圈顶点。第一圈藏在卷边内，末端的角度随真实掌轴，
    // 负重时弯曲内侧的皮肤沿弧收拢，手指、茎、托盘仍按原有握点定位。
    const palm=ranges['hand'+j];
    const rolled=q[palm.from+2]<-.73;
    const half=sin(handTurn),fwd=cos(handTurn),sp=sin(palmPitch),cp=cos(palmPitch);
    const ux=half,uy=-fwd,vx=fwd*cp,vy=half*cp,vz=sp;
    const ex=-fwd*sp,ey=-half*sp,ez=cp;
    const tx=bx*s-cx*c,ty=by*s-cyy*c,tz=dz*c-pz*s;
    const dot=max(-.99999,min(1,tx*ex+ty*ey+tz*ez)),sine=Math.sqrt(max(0,1-dot*dot));
    const span=Math.acos(dot),cut=.061,distal=1.105*stretch;
    const rx=sine<1e-5?0:(ex-dot*tx)/sine,ry=sine<1e-5?0:(ey-dot*ty)/sine,rz=sine<1e-5?0:(ez-dot*tz)/sine;
    const R=sine<1e-5?1e4:cut*(1+dot)/sine;
    const unit=scale/HZ;
    let last=Infinity,X,Y,Z,Yx,Yy,Yz,ux0,uy0,uz0,vx0,vy0,vz0,side,rw,rh,ridge;
    for(let k=0;k<palm.ring.length;k++){
      const v=palm.ring[k],w=q[v+2];
      if(last!==w){
        last=w;
        let x,y,z,U,V,W;
        if(w<-.41){
          // 第一段复用袖口的弯曲量，贴近弯肘后的真开口。收窄处总在衣料之下。
          const first=w<-.64,at=(rolled?(first?.404:.692):(first?.868:.928))*stretch;
          rw=rolled?(first?.089:.094):(first?.069:.074);rh=rw+.001;
          const a=min(1,at/(arc||.00001))*spread,A=cos(a),B=sin(a);
          const along=at>=arc?at*c:rad*B,out=at>=arc?at*s:s*arc-rad*(A-c);
          x=bx*out-cx*along;y=by*out-cyy*along;z=dz*along-pz*out;
          U=bx*B-cx*A;V=by*B-cyy*A;W=dz*A-pz*B;
          Yx=bx*A+cx*B;Yy=by*A+cyy*B;Yz=-pz*A-dz*B;
          side=1-(1-min(1,rad/.423))*clamp(1-(at-arc)*3.3);
          ridge=0;
        }else{
          const i=w<-.324?0:w<-.247?1:w<-.19?2:3;
          const f=i===0?0:i===1?.331:i===2?.667:1;
          rw=i===0?.076:i===1?.079:i===2?.084:.094;
          rh=i===0?.074:i===1?.074:i===2?.072:.069;
          const a=f*span,A=cos(a),B=sin(a);
          const along=distal-cut+(sine<1e-5?2*f*cut:R*B),out=R*(1-A);
          x=tx*along+rx*out;y=ty*along+ry*out;z=tz*along+rz*out;
          U=tx*A+rx*B;V=ty*A+ry*B;W=tz*A+rz*B;
          Yx=rx*A-tx*B;Yy=ry*A-ty*B;Yz=rz*A-tz*B;
          side=min(1,max(.094,R/.263));ridge=i===3?.163:i===2?.078:0;
        }
        X=origin[0]+unit*x;Y=origin[1]+unit*y;Z=origin[2]+scale*z;
        // 将拇指一侧的标架平行移动到腕轴，避免用世界上方向造环而造成的翻转。
        const k=1/max(.01,1+U*ex+V*ey+W*ez),a=(ux*U+uy*V)*k,b=(vx*U+vy*V+vz*W)*k;
        ux0=ux-a*(U+ex);uy0=uy-a*(V+ey);uz0=-a*(W+ez);
        vx0=vx-b*(U+ex);vy0=vy-b*(V+ey);vz0=vz-b*(W+ez);
      }
      const x0=q[v]/.08,y0=q[v+1]/.08;
      const u=handle?handle.rc*x0-handle.rs*y0:x0,h=handle?handle.rs*x0+handle.rc*y0:y0;
      const x=rw*u,y=h*(rh+ridge*max(0,j?-u:u)*.081);
      const a=x*ux0+y*vx0,b=x*uy0+y*vy0,d=x*uz0+y*vz0;
      const squeeze=(1-side)*max(0,a*Yx+b*Yy+d*Yz);
      P[v]=X+scale*(a-squeeze*Yx);P[v+1]=Y+scale*(b-squeeze*Yy);
      P[v+2]=Z+scale*HZ*(d-squeeze*Yz);
      N[v]=ux0*u+vx0*h;N[v+1]=uy0*u+vy0*h;N[v+2]=uz0*u+vz0*h;
    }
  }
  function reachArm(j,shoulder,hand,place,bend){
    const s=j?1:-1,{at:target,pitch:palm}=hand;
    // 指尖指向 +Z。掌托在物件下方，捏住杆时转腕让虎口和握柄同向。
    const relaxed=cos(palm)<-.323;
    const grip=hand.grip??(relaxed?.32:.748),twist=hand.turn??(relaxed?-1.202*s:.397*s);
    const q=.127*sin(palm)/HZ;
    const wrist=[target[0]-sin(twist)*q,target[1]+cos(twist)*q,target[2]-.127*cos(palm)];
    const [x,y,z]=shoulder;
    const a=(wrist[0]-x)*HZ,b=(wrist[1]-y)*HZ,c=wrist[2]-z;
    const d=hypot(a,b,c)||.01,dx=a/d,dy=b/d,dz=c/d;
    // 手肘向外、略后。抬臂时锁骨自然前送一小截，手肘不会朝向自己的胸口。
    const cross=smooth((-s*dx-.217)*2.3)*smooth((dy-.136)*2.113);
    const rest=smooth((-.084-cos(palm))/.527);
    // 负重时肘略沉，腕到指节连续向上支撑器底。敲打时留出柄尾的空间。
    const loaded=hand.loaded,drive=hand.striking;
    const ex=s*(loaded?.401:drive?.374:.559-.232*rest+.807*cross);
    const ey=loaded?-.136:drive?-1.57:-.836+1.911*cross;
    const ez=loaded?-1.433:drive?-.583:-.712-.151*cross,k=ex*dx+ey*dy+ez*dz;
    const [px,py,pz]=norm(ex-k*dx,ey-k*dy,ez-k*dz);
    const length=1.105,slide=min(.228,max(0,d-2.177));
    const dist=d-slide,r=Math.sqrt(max(0,length*length-.25*dist*dist));
    const u=dx*dist*.5+px*r,v=dy*dist*.5+py*r,w=dz*dist*.5+pz*r;
    const X=x+dx*slide/HZ,Y=y+dy*slide/HZ,Z=z+dz*slide;
    const e=X+u/HZ,f=Y+v/HZ,g=Z+w;
    if(!bend){
      const pitch=(x,y,z)=>Math.atan2(hypot(x,y),-z);
      place('upper'+j,X,Y,Z,pitch(u,v,w),Math.atan2(-u,v));
      place('lower'+j,e,f,g,pitch(a-u-dx*slide,b-v-dy*slide,c-w-dz*slide),Math.atan2(u-a+dx*slide,b-v-dy*slide));
    }
    // 负角度的指尖向前。端盘、托果时要把掌面翻向上，虎口留在物件外沿。
    const up=hand.support;
    const pitch=up?-palm:palm,turn=up?twist-s*PI:twist;
    place('hand'+j,...target,pitch,turn,1,0,grip);
    if(bend)bend(j,e,f,g,dx,dy,dz,px,py,pz,dist,pitch,turn);
  }
  // 同一名柜员只在近前第一次招手。隔门预览和菜单取景不占用问候。
  const meetings=new Map();
  function welcome(p,t,near,dist,remote){
    if(remote)return 0;
    const seen=meetings.get(p.pk);
    if(dist>5.817||seen&&t<seen.start){meetings.delete(p.pk);return 0;}
    if(near<.227||dist>4.112)return 0;
    const meet=seen||{start:t};
    if(!seen)meetings.set(p.pk,meet);
    if(p.order){meet.ordered=true;return 0;}
    const sec=t-meet.start;
    return meet.ordered?0:near*smooth(sec*3.629)*smooth((1.487-sec)*2.095);
  }
  // 排班给出是否真有活。暂歇时把物件留在掌中，等玩家走开后从原动作继续。
  function workStroke(p,t,dist){
    if(!p.working)return 0;
    const beat=t*.639+p.pk*2.438;
    return smooth((sin(beat*.478)+.792)*4.801)*smooth((dist-2.079)*1.498);
  }
  function shopGesture(i,t,hands,place,wave,bob,phase,hello,order){
    const move=(j,x,y,z,pitch,turn,grip)=>{hands[j]={at:[x,y,z],pitch,turn,grip};};
    const set=(x,y,z,pitch=0,yaw=0)=>place('detail',x,y,z+bob,pitch,yaw);
    const offer=sin(.627*phase+i)*.5+.5,inspect=smooth(.5+.5*cos(phase*1.223));
    const free=max(hello,order?.reach||0);
    if(i===0){
      // 鱼市摊主掌心轻转一枚当日鲜果，另一手伸向左面的秤。
      const x=.316+.057*wave,y=.594+.081*offer,z=4.472+.361*offer;
      set(x,y,z,-.051+.097*wave,.441*sin(phase*.883));
      move(1,x,y-.052,z-.192+bob,-1.427,.107,.343);
      hands[1].support=true;
      move(0,-.568-.119*offer,.424+.15*offer,4.258+.472*offer+bob,-1.218,.67,.297);
    }else if(i===1||i===4){
      // 面包托板留在掌根，另一手理褶。驿站托一捆货包，在封线下换手。
      const bake=i===1;
      const x=.051+.019*wave+.211*free;
      const y=.639+.119*offer-.061*free;
      const z=(bake?4.461:4.361)+(bake?.317:.169)*offer;
      const yaw=(bake?.087:.216)*sin(phase*.867);
      set(x,y,z,.029*wave,yaw);
      const r=bake?.183:.219,reach=x+r*(1-free*.71);
      move(1,reach,y+r*sin(yaw)-.093,z+(bake?-.188:.129)+bob,-1.394,bake?.548:.831,bake?.338:.612);
      hands[1].support=bake;
      const u=bake?.245:.218;
      move(0,x-u*cos(yaw),y-u*sin(yaw)-.063,z+(bake?.193:.297)+bob,-.879,-.956,.629);
    }else if(i===2){
      // 花房。沿花茎理叶，右手捻着茎端，左手只在叶缘抚过。
      const x=.113+.115*free,y=.623+.047*wave,z=4.43+.217*inspect;
      const yaw=.116*wave,tilt=.186*wave;
      set(x,y,z,tilt,yaw);
      move(1,x+.037,y-.053,z+.044+bob,-.541,.347,.916);
      move(0,x-.157-.168*offer,y-.064-.019*wave,z+.324+.197*offer+bob,-.719,-.41,.656);
    }else if(i===3){
      // 工坊。线轴随腕转，另一手把线头向外量出一小段。
      const x=.294+.047*wave,y=.609+.058*inspect,z=4.356+.159*inspect;
      set(x,y,z,-.051+.031*wave,-offer*.66);
      move(1,x+.05,y-.057,z-.151+bob,-1.347,.282,.413);
      hands[1].support=true;
      const X=-.184-.359*offer,Y=y+.028*cos(phase),Z=z+.251+.116*wave;
      move(0,X,Y,Z+bob,-.713,-.247,.91);
      const radius=hypot(X-x,Y-y);
      if(!free)place('thread',x,y,z+.334+bob,Math.atan2(Z-z-.334,radius*HZ),
        Math.atan2(x-X,Y-y),radius);
      else place('thread',x,y,z+.112+bob,0,0,.017);
    }else{
      // 港务署。扶住右卷边，左手沿纸边逐项核对，看到来客把账头略抬高。
      const x=.096+.171*free,y=.618+.056*inspect,z=4.396+.179*inspect;
      const tilt=.172*inspect-.129*free,yaw=.161*wave-.096*free;
      set(x,y,z,tilt,yaw);
      const hold=(j,r,h,depth,twist,grip)=>{
        const dx=j?r:-r,d=depth*cos(tilt)-sin(tilt)*h/HZ;
        move(j,x+dx*cos(yaw)-d*sin(yaw),y+dx*sin(yaw)+d*cos(yaw),
          z+h*cos(tilt)+depth*HZ*sin(tilt)+bob,-.741,twist+yaw,grip);
      };
      hold(1,.223,.203,-.007,.791,.778);
      hold(0,.239,.132+.296*offer,.041,-.872,.437);
    }
    if(hello){
      const h=hands[0],a=[-.673-.083*sin(6.014*t),.383,5.934+.12*cos(5.04*t)+bob];
      for(let j=0;j<3;j++)h.at[j]+=(a[j]-h.at[j])*hello;
      h.pitch+=(-.129+.118*sin(t*4.74)-h.pitch)*hello;
      h.turn+=(-.049+.203*sin(t*4.124)-h.turn)*hello;
      h.grip*=1-hello;
    }
  }
  function settlePlaits(rig,base,scale,yaw,swing,wave,lean=0,neckRise=0){
    const {P,N,template:q,ranges:{plaits:r}}=rig;
    const a=yaw+.013*swing+.009*wave,c=cos(a),s=sin(a),L=sin(lean),C=cos(lean);
    for(let j=r.from;j<r.to;j+=3){
      const z=q.P[j+2],w=smooth((-z-.238)*1.277);
      if(!w)continue;
      const x=q.P[j]+(.014*swing+.008*wave)*w,forward=q.P[j+1]+abs(swing)*.022*w;
      const v=forward*C-L*(z+neckRise)/HZ;
      P[j]+=(base[0]+scale*(s*x+c*v)-P[j])*w;
      P[j+1]+=(base[1]+scale*(s*v-c*x)-P[j+1])*w;
      P[j+2]+=(base[2]+scale*(z*C+L*HZ*forward)-P[j+2])*w;
      const u=q.N[j],ny=q.N[j+1],nz=q.N[j+2],face=C*ny-L*nz;
      N[j]+=(s*u+c*face-N[j])*w;
      N[j+1]+=(s*face-c*u-N[j+1])*w;
      N[j+2]+=(L*ny+C*nz-N[j+2])*w;
    }
  }
  // 拇指始终靠杆尾，指列平行于实际帚柄。迎向把手的方向取肘到杆心
  // 的水平投影；不论杆身朝哪个方向扫动，都不把掌宽压向杆心。
  function broomHold(s,grip,axis,dip=0){
    const [x,y,z]=axis;
    const aim=norm(-.617*s,1,dip),dot=aim[0]*x+aim[1]*y+aim[2]*z;
    const [u,v,h]=norm(aim[0]-dot*x,aim[1]-dot*y,aim[2]-dot*z);
    // Z 为指向，X 沿杆，Y=Z×X，三轴一并旋转。掌心到握轴的实际距离
    // 由手套内壁确定，左右手的拇指都朝向杆尾。
    const X=-s*x,Y=-s*y,Z=-s*z;
    const a=v*Z-h*Y,b=h*X-u*Z,c=u*Y-v*X;
    const turn=Math.atan2(-u,v),pitch=-Math.acos(max(-1,min(1,h)));
    const rc=cos(turn)*X+sin(turn)*Y,rs=-sin(turn)*h*X+cos(turn)*h*Y+sin(pitch)*Z;
    const at=[grip[0]-a*broomY-u*broomZ,grip[1]-b*broomY-v*broomZ,grip[2]-HZ*(c*broomY+h*broomZ)];
    return {at,pitch,turn,grip:{broom:true,rc,rs}};
  }
  function inhabitant(m,i,p,o,profile){
    // 门对面也能看清衣物。旁观不触发打招呼和让路。
    const t=o.t??0,viewer=o.player||o.viewer,dist=viewer?hypot(p.u-viewer.u,p.v-viewer.v):33;
    const staff=!profile&&p.pk<7410,quality=dist<6.84?2:dist<12.1?1:dist>(profile?16.69:17.22)?-1:0;
    // 每人只存一副骨架。握木杆、提手、网把的手套和松开后的指列公用相同拓扑。
    const grasp=!profile||quality<0?0:p.id==='keeper'||p.id==='netter'||p.id==='ringer'?3:
      p.id==='farmer'||p.id==='reaper'||p.id==='coppice'||p.id==='herder'||p.id==='charcoal'||
      p.id==='cook'||p.id==='potter'||p.id==='builder'||p.id==='boatwright'?2:0;
    const key=profile?120+4*i+quality:quality<0?80+i+(staff?10:0):i+quality*10+(staff?30:0);
    if(staff&&viewer&&dist>8.73){
      const s=sites[i];
      if((viewer.u-s.cx)*s.dx+(viewer.v-s.cy)*s.dy<-.312)return;
    }
    // 冬装仍沿用原缓存槽。近处人物按当地天气换装，店内和火炉边的手作工维持轻装。
    const cold=quality>=0&&!staff&&!!(o.snowy||o.snow||(o.season??PP.season?.())==='winter')&&!(i>=23&&i<=25||i===27);
    let rig=outfits.get(key);
    if(!rig||quality>=0&&rig.cold!==cold){
      rig=quality===-1?(profile?distantDress(profile):distantStreet(i,staff)):clothBuild(i,quality,staff,profile,cold,grasp);
      outfits.set(key,rig);
    }
    const {scale,w}=rig;
    const wave=.57*sin(t*2.46+i*2.64)+.43*cos(t*1.532+i);
    const {swing,sway,hip,feet}=gait(i,t,p,scale,profile,!o.remote&&!!o.player);
    const roll=.019*sway,bob=hip-2.946+.034*wave;
    const y=p.yaw,sy=sin(y),cy=cos(y),yaw=y+.052*swing;
    const toWorld=(x,v,z)=>[p.u+scale*(sy*x+cy*v),p.v+scale*(sy*v-cy*x),p.z+scale*z];
    const place=(key,x,v,z,pitch=0,turn=0,k=1,bank=0,grip)=>stamp(rig,key,toWorld(x,v,z),y+turn,pitch,scale*k,bank,grip);
    const close=p.talk?1:!o.player?0:smooth((6.06-dist)/2.772);
    const phase=t*(.832+.017*i)+i*2.374;
    const gather=i===8?p.stop*smooth((sin(phase)+.81)/.877):0;
    const shot=gather?smooth((gather-.213)/.787):0;
    let look=.082*sin(t*.723+i*2.19)+.047*sin(phase*1.617);
    const delta=o.player?Math.atan2(o.player.v-p.v,o.player.u-p.u)-y:0;
    const bearing=Math.atan2(sin(delta),cos(delta));
    const front=smooth((2.017-abs(bearing))/.621),near=close*front;
    const hello=staff?welcome(p,t,near,dist,o.remote):0;
    // 侧方的玩家经过时瞥一眼，做事时把视线交还给手边。正交谈时抬头回应。
    // 柜员留在案后，确认眼前的人在本屋才低头相迎。托盘推出期间把视线还给双手。
    const counter=staff&&!o.remote&&o.player&&dist<4.62&&abs(o.player.z-p.z)<3.482&&
      room(o.player.u,o.player.v)===sites[i].room&&PP.isle?.fpState?.();
    const eyes=counter&&counter.q===o.player&&counter._hero?.eyeWorld;
    const notice=p.meet||(!o.remote&&p.notice),target=eyes||notice?.eye;
    const meet=eyes?near*smooth((4.62-dist)/.973)*(1-.954*(p.order?.reach||0)):notice?.gaze||0;
    const attention=clamp(+p.talk||hello||p.order?.nod||0);
    const ongoing=(p.busy?workStroke(p,t,dist):clamp(+p.working||0))*(1-.938*meet);
    const focused=ongoing*(1-attention)*(.646+.278*sin(phase*1.27));
    const glance=near*(1-focused)*(.721+.279*cos(phase*.829));
    look=look*(1-.553*attention)+max(-.764,min(.764,bearing))*max(glance,attention*front);
    if(profile&&p.busy)look+=.074*focused*sin(phase);
    const tilt=profile?-.306*focused+.049*near+.053*attention*sin(t*3.261):
      p.order?-.172*p.order.reach+.071*p.order.nod:staff?-.159*(1-glance):i===9?-.13*p.stop:i===6?-.169*p.stop:0;
    const nod=(staff?.071:-.034)*near*sin(t*2.41+i)*(.236+.734*attention);
    const nodding=profile&&['miller','potter','dairy','tiller','charcoal'].includes(p.id)?attention:0;
    const lean=.008*wave-.052*focused-.025*attention-.024*nodding;
    const chest=-2.932*sin(lean)/HZ;
    const chestAt=toWorld(roll,-chest,bob);
    stamp(rig,'torso',chestAt,yaw,lean,scale);
    if(rig.ranges.nape)stamp(rig,'nape',chestAt,yaw,lean,scale);
    const headScale=quality<0?1:headScales[i];
    // 帽、鬓发、耳根、双眼与颈部接缝共用同一横向比例。帽上的发辫仍垂回肩前的衣服上。
    const span=i===1||i===6||i===7||i===9?.961:i===11||i===14||i===10||i===18?.889:i===16||i===22?.924:.911;
    const hs=scale*headScale;
    const lift=profile&&quality>=0?.123:staff&&quality>=0?(i===0?.102:i===4?.135:0):0;
    const headAt=toWorld(1.23*roll,.027+1.234*chest,6.626+lift+bob-(1-headScale)*1.126);
    let pitch=(-.046+.038*sin(t*1.33+i*.893)+tilt+nod-.128*nodding)*(1-shot);
    if(meet){
      // 小动物蹲下时视线跟到低处。脸部绕头心转动，竖直瞄点要扣掉眉眼自身的高度。
      const [u,v,z]=target,dx=u-headAt[0],dy=v-headAt[1];
      const az=Math.atan2(dy,dx)-y;
      const goal=max(-.758,min(.758,Math.atan2(sin(az),cos(az))));
      const h=z-headAt[2]-hs*(rig.face?.h??-.078),d=max(.21,hypot(dx,dy))*HZ;
      let slope=Math.atan2(h,d);
      if(rig.ranges.nape)slope=Math.atan2(h-hs*.251*(1-cos(slope)),d+hs*.716*sin(slope));
      look+=(goal-look)*meet*.962;
      pitch+=(max(-.672,min(.419,slope))+.033*nod-.062*nodding-pitch)*meet*.951;
    }
    const angle=y+look*(1-shot);
    const smile=attention;
    const poise=profile&&!p.walking?(1-focused)*(.018*sin(.882*t+i)+.029*sin(4.211*i)):0;
    const incline=(.016*wave+.037*smile)*cos(.841*i)-.024*swing+poise;
    if(rig.ranges.nape){
      // 低头看矮个访客时，以颈上部而非额顶为转轴，避免下巴兀然缩进围巾。
      const hinge=.716*hs,d=-sin(pitch)*hinge/HZ;
      headAt[0]+=cos(angle)*d;headAt[1]+=sin(angle)*d;headAt[2]+=.251*hs*(1-cos(pitch));
      stamp(rig,'nape',headAt,angle,pitch,scale,incline,rig.face,null,span);
    }
    stamp(rig,'head',headAt,angle,pitch,hs,incline,undefined,null,span);
    if(rig.ranges.plaits){
      // 发根和风帽顶部随头转动，落在肩下的部分顺躯干起伏。
      stamp(rig,'plaits',headAt,angle,pitch,hs,incline,undefined,null,span);
      if(profile&&rig.ranges.nape){
        const origin=toWorld(roll,.027-chest,rig.face.napeBase+bob);
        settlePlaits(rig,origin,hs,yaw,swing,wave,lean,rig.face.napeBase/headScale);
      }else settlePlaits(rig,headAt,hs,y,swing,wave);
    }
    // 同一个人做活时看向器具，停下来先用眼睛迎客，抬眉、微笑和回应各有节律。
    const tempo=rig.face?.tempo||1;
    const cycle=(t*(.914+.113*tempo)+i*.713)%7.329;
    const delay=.114*tempo,first=cycle-.151,second=cycle-(3.617+.631*sin(i*4.17));
    const blink=abs(first)<abs(second)?first:second;
    const eyelid=smooth(1-abs(blink)/(blink<0?.101:delay+.057)),closed=eyelid>.714;
    const visible=hs*(closed?.481:1);
    if(rig.face){
      // 目光先碰到访客，眉梢与嘴角再参与回应。身旁的伙伴不在同一帧摆出同一个笑脸。
      const greeting=smooth(hello*1.05),ready=clamp(.736*attention+.326*glance+.244*meet);
      const warmth=i===13?.619:i===11?.903:i===17?.731:i===18?.818:i===12?.724:1;
      const warm=clamp(ready*warmth+.224*greeting)*(1-focused);
      const aim=max(-1,min(1,(bearing-look)*1.917))*max(glance,attention*front,meet);
      const shift=sin(tempo*t*2.691+i)+.47*sin(phase*1.276);
      // 凝视只在回应时稳定。停顿间先看向来人，再用眼睛回到手里的活。
      const glanceOff=smooth((sin(t*tempo*1.391+i*3.161)-.591)/.283)*(1-.841*attention);
      let gazeX=-.014*aim+.003*shift+.007*glanceOff*sin(phase*.626),focus=0;
      let lower=(staff?-.007-.006*attention:-.002*attention)-.008*near+.004*sin(phase*1.589)-.024*focused-.009*(p.order?.reach||0);
      if(meet){
        // 换到头部转完后的坐标。来客近在眼前时，两眼各朝内一点，偏头时再把眼神带回来。
        const dx=target[0]-headAt[0],dy=target[1]-headAt[1],dz=(target[2]-headAt[2])/HZ;
        const right=sin(angle)*dx-cos(angle)*dy,front=cos(angle)*dx+sin(angle)*dy;
        const vertical=cos(pitch)*dz-sin(pitch)*front;
        const across=right*cos(incline)+vertical*sin(incline);
        const height=vertical*cos(incline)-right*sin(incline)-rig.face.h*hs/HZ;
        const depth=max(.76*hs,cos(pitch)*front+sin(pitch)*dz-.391*hs);
        const x=max(-.016,min(.016,.073*across/depth));
        const z=max(-.037,min(.028,.181*height/depth));
        focus=meet*max(-.006,min(.004,(i<6?.007:.005)-.073*rig.face.eyePos*hs/depth));
        gazeX+=meet*(x+.0016*shift-gazeX);
        lower+=meet*(z-.0152+.0023*sin(phase*1.589)-lower);
      }
      gazeX=max(-.018,min(.018,gazeX))*(1-shot);
      lower*=1-shot;
      const raise=(.046*attention+.031*hello-.026*focused+.006*meet+.011*wave)*(i===11||i===18?1.075:i===10||i===17?.821:.889);
      const frown=.147*focused-(.186*attention+.063*meet)*(i===12||i===15?.491:i===10?.689:i===17?.843:1);
      const speak=clamp(1.196*(+p.talk||0)+.676*hello+.528*(p.order?.nod||0));
      const beat=t*tempo*12.131+i*.84;
      const sound=speak*clamp(.382+.423*sin(beat)+.304*cos(beat*1.754));
      const ease=warm*(i===10?.197:i===11?.061:i===12?.131:i===13?.116:i===14?.227:i===17?.104:i===18?.089:.113);
      const shut=closed?0:eyelid+(1-eyelid)*(ease+.128*focused+.036*(1-speak));
      const motion={shut,warm,raise,frown,look:gazeX,focus,lower,sound};
      const move=(key,k=hs)=>stamp(rig,key,headAt,angle,pitch,k,incline,undefined,k===hs?motion:null,span);
      move('open',visible);move('gaze',visible);move('brows');
      const saying=rig.ranges.voice&&sound>.106;
      move('lips',saying?hs*.54:hs);
      if(rig.ranges.voice)move('voice',saying?hs:hs*.54);
    }else stamp(rig,'open',headAt,angle,pitch,visible,incline,undefined,null,span);
    stamp(rig,'blink',headAt,angle,pitch,hs*(closed?1:.534),incline,undefined,null,span);
    const hands=[];
    for(let j=0;j<2;j++){
      stepLeg(j,feet[j],hip,place);
      const s=j?1:-1,x=s*(.526+w)+roll;
      // 后摆时自然伸肘，前摆时才略微收起小臂，肘尖不再撞穿披肩后幅。
      const forward=-s*swing;
      const v=.168+.229*forward,z=3.061+.14*max(0,forward)+.057*min(0,forward)+bob;
      hands[j]={at:[x,v,z],pitch:PI+.37*s*swing};
    }
    if(profile){
      tradeGesture(m,profile,p,t,quality,hands,toWorld,{wave,swing,bob,y,scale,ongoing});
    }else if(staff){
      shopGesture(i,t,hands,place,wave,bob,phase,hello,p.order);
      if(p.order){
        // 触到纸包背面再向前推。交到客人的一段由柜面承托，超出臂长后放开手指。
        const {reach:k,contact}=p.order,h=hands[0];
        const u=contact[0]-p.u,v=contact[1]-p.v;
        const aim=[(sy*u-cy*v)/scale,min(.966,(cy*u+sy*v)/scale),(contact[2]-p.z)/scale];
        h.at=h.at.map((w,j)=>w+(aim[j]-w)*k);
        h.pitch+=(-.411-h.pitch)*k;
        h.turn+=(.064-h.turn)*k;
        h.grip+=(.286-h.grip)*k;
      }
    }else if(i===6){
      const scan=p.stop;
      const x=.482-.226*scan,v=.304+.238*scan,z=3.23+bob+scan*1.499;
      hands[1]={at:[x+.071,v-.022,z],pitch:-.532,turn:.662,grip:.659};
      place('detail',x-.039,v+.094,z+.038,-.142+.379*scan);
    }else if(i===7){
      const z=4.332+bob+.024*swing;
      for(let k=0;k<2;k++)hands[k]={at:[k?.131:-.131,.738,z-.124],pitch:-.571};
      place('detail',0,.747,z,.024*swing);
    }else if(i===8){
      // 先把手落到铜镜，随后才举到眼前。松开时整件由肩带承托。
      const x=.007*shot,v=.467+.141*shot,h=4.173+2.331*shot+bob;
      place('detail',x,v,h,.028*swing);
      for(let j=0;j<2;j++){
        const s=j?1:-1;
        const arm=.187+.813*smooth(gather/.213);
        const target=hands[j].at,q=[x+.298*s,v-.024,h-.058];
        hands[j]={at:q.map((v,k)=>target[k]+arm*(v-target[k])),pitch:PI+(PI-1.17)*arm,turn:.487*s,grip:.772};
        m.pk(p.pk);
        const start=toWorld(s*.241,.44+chest,5.131+bob),end=toWorld(x+s*.256,v-.022,h+.096);
        const mid=toWorld(s*(.263+.085*shot),.51+.047*shot,4.692+.119*shot+bob);
        m.stem(start,mid,.014,.015,WALNUT,M.cloth,4);
        m.stem(mid,end,.014,.014,WALNUT,M.cloth,4);
        m.pk(0);
      }
    }else if(i===9){
      // 赶路时单手在胯外提帚。先把杆端向前送，另一只手越过
      // 杆尾再顺着轴滑到高握点，随后才扫动。收帚反向走同一段路。
      const rest=clamp(p.stop||0),level=smooth(rest/.681);
      const sweep=smooth((rest-.808)/.192)*sin(t*3.173),reach=sin(PI*rest);
      const x=.542-.453*level+.058*sweep,v=.563+.137*level+.203*reach+.036*cos(t*3.173)*rest;
      const tilt=.137+.093*rest+.037*sweep,z=3.792+bob+.118*rest;
      const h=.104*HZ*sin(tilt)-.043*cos(tilt)+.002+(.324+.036*abs(swing))*(1-rest);
      const theta=-.796*sweep+.214*rest,inv=Math.tan(tilt)/HZ;
      const a=sin(theta)*inv,b=cos(theta)*inv;
      const x0=x-a*(z-h),v0=v+b*(z-h);
      const floor=toWorld(x0,v0,0),height=p.ground||walkZ;
      const slope=(height(floor[0],floor[1])-p.z)/scale;
      const dh=max(-.548,min(.636,rest*slope+(1-rest)*max(0,slope-.04)));
      const axis=[sin(theta)*sin(tilt),-cos(theta)*sin(tilt),cos(tilt)];
      const mark=H=>[x+a*(H-z),v-b*(H-z),H+dh];
      hands[1]=broomHold(1,mark(z),axis);
      const slide=smooth((rest-.573)/.411),join=smooth(rest/.518);
      const high=h+6.208*cos(tilt);
      const tip=mark(high+(z+.779-high)*slide);
      const park=[-.578,.283,3.116+bob];
      const hand=tip.map((q,k)=>park[k]+(q-park[k])*join);
      hand[0]-=.184*sin(PI*join);
      hand[1]+=.136*sin(PI*join);
      hand[2]+=.893*sin(PI*join);
      hands[0]=broomHold(-1,hand,axis);
      place('detail',x0,v0,h+dh,tilt,theta);
      // 柄和箍是刚体，斜坡上真正弯的是箍下的帚苗。只压末端，左右梢按
      // 脚下三角网格各自弯曲，离地后恢复自然垂度。弯角超过可挠范围时提帚。
      const base=rig.ranges.detail;
      if(base){
        const {P,template}=rig,press=smooth((rest-.578)/.418);
        for(let j=base.from;j<base.to;j+=3){
          const end=template.P[j+2];
          if(end>.167)continue;
          const foot=height(P[j],P[j+1])+scale*(.008+.357*(end-.043));
          const dt=foot-P[j+2];
          P[j+2]+=min(.357,max(-.691,dt>0?dt:dt*press));
        }
      }
    }
    const bend=quality>0?(j,x,v,z,dx,dy,dz,px,py,pz,dist,pitch,turn)=>
      sleeveBend(j,rig,toWorld(x,v,z),sy,cy,scale,dx,dy,dz,px,py,pz,dist,pitch,y+turn,hands[j].grip?.broom?hands[j].grip:null):null;
    for(let j=0;j<2;j++){
      const s=j?1:-1;
      reachArm(j,[s*(.427+w)+roll,.015-s*.019*swing+.741*chest,5.086+bob],hands[j],place,bend);
    }
    if(!staff)(m.feet||=[]).push([p.u,p.v,p.z,3.29*scale,y,0]);
    submitModel(m,rig,p.pk);
  }
  // 交易已经落袋，店员把柜台上最后一件未用掉的商品递到顾客手边。
  // 本次漫游的所有视角共用一件实物。翻看账页不消耗动作时间，离柜、切换场景即撤掉。
  // 收起钱货时仍站在同一格、朝向完全没变，肩镜就回到付款前的柜面。
  // 只记光学目标，既不设置互动锁也不影响双眼。走动、转头或改成环看即刻释放。
  const paidAt=new WeakMap();
  function afterSale(state){
    const a=paidAt.get(state);
    if(!a)return null;
    const q=state.q;
    if(!q||state.orbit||state.auto||state.air||state.swim||state.pose||state.p!==a.p||
      abs(state.yaw-a.yaw)>.0001||abs(state.pitch-a.pitch)>.0001||
      abs(q.u-a.u)+abs(q.v-a.v)+abs(q.z-a.z)>.051){
      paidAt.delete(state);return null;
    }
    return a.target;
  }
  function wrapOrder(pk,id,n){
    const state=PP.isle?.fpState?.(),s=sites[pk-7400];
    if(!state?.q||!s||room(state.q.u,state.q.v)!==s.room)return;
    returning.delete(state);
    if(n<0){
      // 当场食用或送礼由同一只伙伴完成，不再同时取一次货。
      state.metroParcel=null;
      return;
    }
    // 翻账时绘制可能暂停。成交就让案前对焦交回身体，避免回到世界后镜头仍追着掌柜，双手落在画外。
    if(state.bankAim?.desk&&state.bankAim.id==='metro')state.bankAim=null;
    const {q,p,yaw,pitch}=state;
    if(!state.orbit&&atCounter(q,yaw)&&cos(yaw-s.yaw)>.993)paidAt.set(state,{p,yaw,pitch,u:q.u,v:q.v,z:q.z,target:shopFocus(s)});
    else paidAt.delete(state);
    state.metroParcel={pk,id,n,t:performance.now(),started:null};
  }
  function packageArt(id,n){
    const m=new Mesh(),f=(x,y,z)=>[x,y,z];
    const kind=produce.indexOf(id),flower=['sunflower','tulip','lavender','rose','dryflower'].indexOf(id);
    const bouquet=flower>=0,loaf=id==='d_milkbread',milk=id==='freshmilk'||id==='coffeeDairy';
    const tea=id==='biscuit',sample=kind>=0||bouquet||loaf||milk||tea;
    if(sample){
      // 高瓶与花束放在提耳后方，长喙的伙伴也能看着手中物。托盘向掌柜一侧加深，花枝稍向外倾。
      const tall=milk||bouquet,back=tall?.051:0,g=(x,y,z)=>[x,y-.119,z];
      roundBox(m,f,0,-back,0,.251,.206+back,.068,.059,WALNUT,M.plank,2);
      roundBox(m,f,0,-back,.063,.246,.2+back,.026,.052,PEARL,M.cloth,2);
      if(milk)dairy(m,g,0,0,.089);
      else if(bouquet){
        const c=['#daa649','#cd7156','#9778a2','#b64f4d','#bd9173'][flower];
        turn(m,g,0,0,.086,[[0,.103],[.421,.14],[.521,.196],[.582,.197],[.591,.154]],j=>j===3?WALNUT:PEARL,M.cloth,7);
        for(let j=0;j<3;j++){
          const a=j*TAU/3+.331,x=.119*cos(a),y=.093*sin(a)-.084,z=1.081+.314*sin(2.812*j);
          tube(m,g,[0,0,.45],[x,y,z],.011,.007,'#567250',M.flat,4);
          leaflet(m,g(.65*x,.65*y,.724),a,.136,.061,.253,'#819453');
          florets(m,g(x,y,z),a,.125,c,7,.93);
          spire(m,g,x,y,z,z+.074,.052,.03,flower===0?STEEL:'#dca76c',M.flat,7);
        }
      }else if(kind>=0){
        fruitAt(m,f,0,0,.089,kind,2);
        spire(m,f,0,0,.094,.184,.148,.169,WALNUT,M.plank,8);
      }else pastry(m,f,0,0,.089,loaf?1:0);
    }else{
      sealedParcel(m,true,true,true);
      // 纸包的交叉麻绳、卷曲结与蜡封。
      for(const j of [-1,1])strip(m,f,[[0,0,.705],[j*.126,-.046,.821],[j*.118,.081,.884],[0,0,.744]],.013,WALNUT,M.cloth,4);
      spire(m,f,0,0,.711,.772,.064,.067,'#9d4e3d',M.flat,9);
      spire(m,f,0,0,.773,.783,.037,.037,BRASS,M.metal,8);
    }
    // 果盘和奶盅的提耳，拇指搭在横木上，手掌不必探到盘底或伸进食物。
    if(sample)for(const sign of [-1,1]){
      const x=sign*.224;
      const a=[x,.041,.066],b=[x,.078,.353],c=[x,.171,.382],d=[x,.179,.061];
      tube(m,f,a,b,.016,.014,WALNUT,M.plank,5);
      tube(m,f,b,c,.025,.023,'#b68955',M.plank,6);
      tube(m,f,c,d,.015,.014,WALNUT,M.plank,5);
    }
    if(n>1){
      quad(m,f,.051,.197,.012,.193,.199,.274,IVORY,M.plaster);
      for(let k=0;k<min(3,n);k++)quad(m,f,.071+.039*k,.202,.069,.087+.039*k,.202,.212,WALNUT);
    }
    // 掌柜随商品宽度换落手处，高罐和花束向案内收了一截。
    return {...bindParts({parcel:m}),grasp:kind>=0?.218:milk?.363:bouquet?.382:.263,release:bouquet?.741:.826};
  }
  // 木槽中的升降托板。横向抽屉藏在底板之下，两级滑轨先后送出，最大行程仍有重叠。
  // 秤台由掌柜的工作面送到主角手边。削角避开袖口，托板始终承托货品。
  const returning=new WeakMap();
  function orderTray(m,s,z,slide){
    const f=s.pt,oak=wood[s.pk-7400],paint=palettes[s.pk-7400][0];
    const B=(...args)=>box(m,f,...args);
    m.pk(s.pk);
    const back=-.829+slide,front=-.046+slide;
    deskSlab(m,f,-.506,.133,back,front,z-.074,.074,[.206,.171],oak,'#b88c61',M.plank);
    quad(m,f,-.286,front+.002,z-.073,-.052,front+.002,z-.027,paint,M.plank);
    for(const x of [-.481,.107]){
      B(x-.023,-.808,z-.162,x+.022,-.082,z-.117,STEEL,M.metal);
      B(x-.024,-.739+.5*slide,z-.118,x+.023,.017+.5*slide,z-.073,FORGE,M.metal);
      const u=x<0?-.534:.166;
      B(min(u,x)-.009,-.696,z-.177,max(u,x)+.008,-.548,z-.116,PIVOT,M.metal);
    }
    m.pk(0);
  }
  function receiving(s,state){
    const q=state.q,[x,y]=s.local(q.u,q.v);
    // 秤台只朝客侧拉出。以实际脚高、袖长为准，双手贴住包裹的左右两侧。
    const style=state._hero?.frame?.rig?.style||(state.p&&PP.FOLK_RIG?.measure(state.p));
    const scale=style?.scale||1,sleeve=style?.sleeve||1;
    const hands=abs(x+.167)<.161&&y>=1.103&&y<=1.503;
    const z=q.z-s.z+max(3.308,min(3.948,3.814*scale));
    const reach=min(.811,.043+.704*scale*sleeve);
    return {hands,z,reach,headZ:state._hero?.frame?.head?.[2],yaw:state.yaw,pitch:state.pitch,slide:hands?y-reach+.112:.639*clamp((y-.977)/.183)};
  }
  // 推货、落秤、展轨和接货只有这一条时间线，左右手与货包读同一个世界坐标。
  function transfer(rest,dt){
    const push=smooth((dt-.211)/.443),lower=smooth((dt-.962)/.309),extend=smooth((dt-.981)/.317);
    const board=4.3-(4.3-rest.z)*lower,slide=rest.slide*extend;
    return {x:-.153-.014*push,y:-1.039+.776*push+slide,z:board+.007,board,slide,push};
  }
  // 在提耳上停一瞬，再双手把货提离木板。落袋前一帧与空手收回的第一帧使用同一时钟。
  const pickUp=dt=>smooth((dt-1.419)/.304);
  function parcelGrip(state,t){
    const packet=state?.metroParcel,tray=state&&returning.get(state);
    const rest=packet?.rest??tray?.rest;
    if(!rest?.hands||!state.q||packet&&packet.started==null||state.p?.action==='fed'||PP.hud?.isOpen?.())return null;
    const site=sites[(packet?.pk??tray.pk)-7400];
    if(!site||PP.isle?.dest?.()!=='metro')return null;
    const dt=t-(packet?.started??tray.t-1726)*.001;
    const k=smooth((dt-1.047)/.251)*smooth((2.02-dt)/.294);
    if(!k||!Number.isFinite(k))return null;
    const q=state.q,[x,y]=site.local(q.u,q.v),at=-.112+rest.slide;
    if(abs(x+.167)>.171||abs(y-at-rest.reach)>.098||abs(q.z-site.z)>.546||
      cos(state.yaw-site.yaw)<.938||room(q.u,q.v)!==site.room)return null;
    const lift=pickUp(dt),h=rest.z+.376+.187*lift,along=at+.012*lift;
    return {left:site.pt(-.167-.226,along,h),right:site.pt(-.167+.226,along,h),l:k,r:k};
  }
  // 镜头沿柜前空地滑向一侧。推板时开始转向，在提耳落入掌心前停稳，秤台缩回时原路退出。
  // 只改跟随镜头。转头、走开或自由环看后，交回玩家原先的朝向。
  function parcelView(state,from,rise,valid,bodyHits,yaw,pitch){
    const packet=state.metroParcel||returning.get(state),rest=packet?.rest;
    if(!rest?.hands||rest.manual)return null;
    const actor=state._hero,frame=actor?.frame,site=sites[packet.pk-7400];
    if(!site||!frame||state.orbit||state.p?.action==='fed'||PP.hud?.isOpen?.())return null;
    const q=state.q,dt=actor.time-(packet.started??packet.t-1726)*.001;
    const t=smooth((dt-.211)/1.064)*smooth((2.652-dt)/.926);
    if(!t||!Number.isFinite(t))return null;
    const [x0,y0]=site.local(q.u,q.v),edge=rest.slide-.112;
    if(abs(x0+.167)>.171||abs(y0-edge-rest.reach)>.098||abs(q.z-site.z)>.546||
      cos(state.yaw-rest.yaw)<.977||abs(state.pitch-rest.pitch)>.167||actor.parcel&&!actor.parcelFocus){
      rest.manual=true;return null;
    }
    const a=site.yaw,c=cos(a),s=sin(a),lift=pickUp(dt);
    // 以开始接货时的头高测净空。轻微呼吸不应让视点在货架两侧反复缩进一档。
    const high=q.z+min(9.28,max(6.75,(rest.headZ??frame.head[2])+1.822)+rise*1.422);
    // 侧机位略越过提耳，前伸的喙也不会从斜上方盖住另一只手。
    const forward=1.373*rest.reach,x=q.u+c*forward,y=q.v+s*forward;
    const hold=site.pt(-.167,edge+.006,rest.z+.47);
    const clear=(u,v,z)=>valid(u,v,z)&&!bodyHits(u,v,z-.113,.236);
    // 首选右肩。窄柜旁先试另一侧，不把镜头压进货架或门框。
    for(let span=2.726;span>1.82;span-=.183){
      for(const sign of [1,-1]){
        const u=x-s*span*sign,v=y+c*span*sign;
        if(!clear(u,v,high))continue;
        let good=true;
        for(let k=.13;k<1;k+=.065){
          if(!valid(hold[0]+(u-hold[0])*k,hold[1]+(v-hold[1])*k,hold[2]+(high-hold[2])*k)){good=false;break;}
        }
        if(!good)continue;
        const eye=[from[0]+(u-from[0])*t,from[1]+(v-from[1])*t,from[2]+(high-from[2])*t];
        if(!clear(...eye))continue;
        // 对焦点也要插值，不能在伸手的第一帧从店员面前瞬间跳到膝盖。
        const board=transfer(rest,dt),meter=max(.91,hypot(q.u-from[0],q.v-from[1]));
        const before=afterSale(state)||[from[0]+meter*cos(yaw),from[1]+meter*sin(yaw),from[2]+meter*Math.tan(pitch)*2.83/1.155];
        const to=actor.parcelFocus&&min(...actor.applied)>.999?actor.parcelFocus:
          site.pt(board.x,board.y+.012*lift,board.z+.369+.187*lift);
        return {eye,aim:before.map((n,j)=>n+(to[j]-n)*t)};
      }
    }
    return null;
  }
  function passOrder(m){
    const state=PP.isle?.fpState?.(),packet=state?.metroParcel;
    if(!state)return;
    const q=state.q,tray=returning.get(state);
    if(!packet&&!tray)return;
    const s=sites[(packet?.pk??tray.pk)-7400],wall=performance.now(),pose=state._hero?.time*1000;
    const now=abs(wall-pose)<100?pose:wall;
    if(!q||!s||PP.isle.dest()!=='metro'||room(q.u,q.v)!==s.room||packet&&now-packet.t>120000){
      state.metroParcel=null;returning.delete(state);return;
    }
    if(PP.hud?.isOpen?.())return;
    if(packet)packet.started??=now;
    const dt=packet?(now-packet.started)*.001:Infinity;
    if(dt>=1.726){
      state.metroParcel=null;
      if(tray){
        const t=(now-tray.t)*.001;
        // 木板已收回时仍让镜头慢半拍回到原处，握点和可用秤台照常释放。
        if(t>.929||t<-.002)returning.delete(state);
        else if(t<.514){
          orderTray(m,s,4.3+(tray.z-4.3)*smooth((.514-t)/.337),tray.slide*smooth(1-t/.348));
          return {pk:s.pk,returning:true};
        }
      }
      return;
    }
    if(state.p?.action==='fed')return;
    const rest=packet.rest||=receiving(s,state);
    const {x,y,z,board,slide,push}=transfer(rest,dt);
    orderTray(m,s,board,slide);
    returning.set(state,{pk:s.pk,z:board,slide,t:packet.started+1726,rest});
    const rig=packet.mesh||=packageArt(packet.id,packet.n);
    const held=dt>1.419&&state._hero?.parcel&&parcelGrip(state,now*.001);
    const lift=held?pickUp(dt):0;
    stamp(rig,'parcel',s.pt(x,y+.012*lift,z+.187*lift),Math.atan2(s.dy,s.dx),0,1);
    submitModel(m,rig,s.pk);
    // 花枝向外倾，花匠在推开花钵后提早收手，避免指尖扫过花瓣。
    const reach=smooth(dt/.181)*smooth((rig.release-dt)/.503);
    const contact=s.pt(x-.096,y-rig.grasp,z+.362+.035*push);
    return {pk:s.pk,reach,contact,nod:sin(TAU*clamp((dt-.374)/1.044))};
  }
  // 只保留刚刚排出的场内坐标。其他工种的避让不能再次推进 people 的让路时钟。
  let street=Object.freeze([]);
  const traffic=()=>street;
  function community(m,o){
    const moving=passOrder(m),order=moving?.returning?null:moving,present=[];
    for(const [i,s] of sites.entries()){
      // 秤盘收回后仍搭在轨上，不凭空出现或消失。
      if(moving?.pk!==s.pk)orderTray(m,s,4.3,0);
      const staff=PP.METRO?.staffed?PP.METRO.staffed(s.id):true;
      if(!staff)continue;
      const [u,v,z]=siteFeet(s,i);
      const yaw=Math.atan2(s.dy,s.dx);
      present.push(Object.freeze({id:s.id,pk:s.pk,u,v,z,yaw,step:0}));
      inhabitant(m,i,{u,v,z,pk:s.pk,yaw,order:order?.pk===s.pk?order:null},o);
    }
    const actors=people(o.t,undefined,o.player);
    for(const p of actors){
      const {id,pk,u,v,z,yaw,step}=p;
      present.push(Object.freeze({id,pk,u,v,z,yaw,step}));
      inhabitant(m,p.style,p,o);
    }
    street=Object.freeze(present);
  }

  // 商品的形状、器具和包装要让人隔着街也知道这里经营什么。
  const rackEnd=s=>min(1.753,s.d-2.12);
  function rackY(s,j,count,r){
    const a=rackEnd(s)-r-.058,b=-s.d+1.023+r;
    return a+(b-a)*j/(count-1);
  }
  // 橱窗四组鲜果和根菜，店内六组蛋蔬。每种货分两个六格筐，先从左右两筐的外侧卖起。
  const produce=['apple','peach','pear','carrot','henegg','potato','tomato','corn','berry','cabbage'];
  function tray(s,kind,slot){
    if(kind<4){
      const x=(kind<2?-1:1)*(s.w+1.086)*.5+(slot-.5)*.947;
      return [x,s.d-(kind%2?1.648:.768),kind%2?3.591:2.941];
    }
    const x=(kind<6?-1:1)*(s.w-.706),y=rackY(s,(kind%2)*2+slot,4,.385);
    return [x,y,kind>=8?5.784:3.01];
  }
  function fruitBox(m,f,x,y,z,kind){
    const crate='#ad754b',raw='#d7a66c';
    const paper=kind===4?'#cab990':'#f0d5a2';
    box(m,f,x-.422,y-.356,z,x+.422,y+.356,z+.11,crate,M.plank);
    box(m,f,x-.407,y-.34,z+.109,x+.407,y+.34,z+.164,paper,M.cloth);
    for(const s of [-1,1]){
      box(m,f,x-.428,y+s*.36-.018,z+.058,x+.428,y+s*.36+.018,z+.439,crate,M.plank);
      box(m,f,x+s*.421-.019,y-.353,z+.069,x+s*.421+.019,y+.353,z+.464,raw,M.plank);
      for(const t of [-1,1]){
        const a=x+s*.395,b=y+t*.339;
        box(m,f,a-.036,b-.021,z,a+.036,b+.021,z+.528,raw,M.plank);
      }
    }
  }
  function fruit(m,s,kind,j){
    const [x,y,z]=tray(s,kind,j%2),f=s.pt,n=ir(j/2);
    const u=x+(n%3-1)*.266+.004*random(kind,j),v=y+(ir(n/3)-.5)*.325,h=z+.164;
    fruitAt(m,f,u,v,h,kind,j);
  }
  function fruitAt(m,f,u,v,h,kind,j){
    const c0=['#df5944','#e88675','#91ae4c','#e57837','#ffe2b2','#b58a56','#dc4735','#ffbf48','#ce414a','#81ae52'][kind];
    const glaze=kind===1?'#ffd4a7':kind===2?'#d8d269':'#ffdc95';
    const c=mix(c0,glaze,.073+.146*random(j,kind)),a=kind+j*2.4;
    // 取自各盘的真实库存。肩部、果窝和不对称偏心随品种变化，避免大小一致的圆柱。
    const fruitSkin=(profile,shades,n=10)=>{
      const s=.916+.083*random(j+8,kind);
      const rows=profile.map(([z,w,d=w,lean=0],k)=>Array.from({length:n},(_,i)=>{
        const t=TAU*i/n,bulge=1+(.016+.023*sin(1.33*k))*cos(5*t+a);
        return f(u+s*w*cos(t)*bulge+lean*cos(a),v+s*d*sin(t)*bulge+lean*sin(a),h+z);
      }));
      loft(m,rows,shades,M.flat,true);
    };
    if(kind===3){
      fruitSkin([[0,.021],[.232,.071,.072,.009],[.43,.096],[.581,.116],[.647,.081],[.66,.037]],
        k=>mix(c,k<2?'#ad522b':'#f7c475',k<2?.26:.122),9);
      for(let k=0;k<3;k++)leaflet(m,f(u,v,h+.636),k*2.095+j,.118,.039,.287,'#6f994c');
    }else if(kind===4){
      turn(m,f,u,v,h,[[0,.054],[.123,.103],[.316,.111],[.499,.088],[.579,.032]],c,M.flat,7);
    }else if(kind===5){
      turn(m,f,u,v,h,[[0,.078,.067],[.093,.11,.122],[.277,.123,.142],[.433,.09,.091],[.464,.035,.042]],c,M.flat,7);
    }else if(kind===7){
      turn(m,f,u,v,h,[[0,.081],[.253,.107],[.633,.106],[.91,.081],[.992,.04]],k=>k<2?'#7eaa46':c,M.flat,7);
      for(let k=0;k<4;k++)leaflet(m,f(u,v,h+.18),a+k*PI*.5,.117,.047,.61-.056*k,'#88aa54',.44,1.11);
    }else if(kind===8){
      fruitSkin([[0,.024],[.102,.067],[.254,.112],[.328,.119],[.432,.099],[.469,.039]],
        k=>k<1?'#962137':mix(c,'#ffb595',k*.037));
      for(let k=0;k<4;k++)leaflet(m,f(u,v,h+.461),a+k*PI*.5,.115,.031,-.012,'#638745');
    }else if(kind===9){
      turn(m,f,u,v,h,[[0,.063],[.151,.111],[.452,.113],[.578,.072],[.604,.026]],c,M.flat,7);
      for(let k=0;k<6;k++)leaflet(m,f(u,v,h+.084),a+k*TAU/6,.119,.069,.514,k%2?'#729547':'#b1cb6d',.43,1.764);
    }else{
      const pear=kind===2;
      fruitSkin(pear?[[0,.037],[.051,.094],[.137,.126],[.289,.128],[.407,.094,.097,.012],
        [.592,.064,.065,.021],[.639,.046,.044,.014],[.626,.012]]:
        [[0,.042],[.031,.073],[.112,.101],[.253,.13],[.411,.126],[.519,.101],[.569,.063],[.521,.024]],
        k=>k<2?mix(c,WALNUT,.164):k>4?mix(c,glaze,.241):c,10);
      const pt=f(u,v,h+(pear?.618:.516));
      m.stem(pt,f(u+.026*cos(a),v+.026*sin(a),h+(pear?.726:.624)),.009,.007,WALNUT,M.plank,4);
      if(kind===6)for(let k=0;k<5;k++)leaflet(m,f(u,v,h+.554),a+k*TAU/5,.112,.031,-.023,'#578048');
      else if(j%3!==2)leaflet(m,f(u+.021*cos(a),v+.021*sin(a),h+(pear?.694:.592)),a,.123,.055,pear?.091:.126,'#609049');
    }
  }
  function dairy(m,f,x,y,z){
    turn(m,f,x,y,z,[[0,.137],[.076,.146],[.83,.146],[.948,.125],[1.056,.078],[1.203,.078]],
      k=>k<2?'#e5e7d8':'#fff5da',M.plaster,9);
    spire(m,f,x,y,z+1.176,z+1.304,.097,.1,TEAL,M.metal,7);
    spire(m,f,x,y,z+.241,z+.715,.151,.151,'#6295a7',M.flat,7);
    for(const sign of [-1,1]){
      const p=(u,h)=>f(x+.152*sign,y+u,z+h);
      m.tri(p(-.056,.399),p(.056,.399),p(0,.637),IVORY,M.flat);
      m.tri(p(.056,.399),p(-.056,.399),p(0,.326),IVORY,M.flat);
    }
  }
  // 烘焙柜。刻花饼干、奶油蛋糕和热面包都从同一层托盘的实际高度起算。
  function milkLoaf(m,f,x,y,z,crust){
    // 同一炉的三团面坯互相挤压，接缝在顶面张开，向底部合拢。浅侧肩与深色蛋液烤斑都在实面上。
    const seed=8.731*x+13.843*y+3.817*z,phase=cos(seed)*.168;
    const profile=[
      [-.253,.026,.224,.042],[-.243,.094,.414,.012],[-.216,.151,.518,0],
      [-.162,.176,.608,0],[-.117,.168,.586,0],[-.082,.152,.519,0],
      [-.051,.17,.644,0],[.004,.18,.681,0],[.057,.174,.627,0],
      [.082,.154,.487,0],[.117,.17,.583,0],[.168,.177,.631,0],
      [.217,.151,.526,0],[.244,.098,.401,.014],[.253,.028,.228,.039]
    ];
    const n=12,base=m.oz+f(0,0,z)[2],gaps=[5,9],first=m.p.length;
    const rings=profile.map(([u,w,h,z0],k)=>Array.from({length:n},(_,i)=>{
      const a=TAU*i/n,t=sin(a),c=cos(a),top=max(0,.493+.546*t),inside=1-(u/.26)**2;
      const shift=(.005*sin(seed+k*.421)+.007*c+.014*top)*inside;
      const round=Math.sign(c)*abs(c)**.822;
      const y1=round*(w+.012*phase*cos(4*a+seed))+.012*inside*top*sin(seed+u*11.45);
      const lift=.979+.046*sin(seed+k*.674)+.026*cos(3*a+u*7.911);
      return f(x+u+shift,y+y1,z+z0+top*(h-z0)*lift);
    }));
    loft(m,rings,k=>gaps.includes(k)?'#ffca81':k<2||k>12?'#f2bc68':mix('#ce7028',crust,.321+.114*phase),M.flat,true);
    const butter=rgb('#ffe2a5'),nut=rgb('#963c1e'),bake=.63+.031*cos(seed);
    for(let j=first;j<m.p.length;j+=3){
      const height=m.p[j+2]-base;
      const h=.81*smooth((.452-height)/.277),t=.529*smooth((height-bake+.122)/.139);
      for(let k=0;k<3;k++)m.c[j+k]=m.c[j+k]*(1-h-t)+h*butter[k]+t*nut[k];
    }
  }
  function pastry(m,f,x,y,z,j){
    const crust=['#c27838','#d29144','#d9a460','#ac632e'][j%4];
    if(j%3===1){milkLoaf(m,f,x,y,z,crust);return;}
    const phase=x*8.711-y*2.473,roll=.218*cos(phase),jam='#ac3840',jamLight='#dd624a';
    // 一炉成形而各有偏心的两片压花黄油饼，侧面看得见夹馅。顶盖的开口一直收回到果酱表面。
    if(j%3===0){
      const edge='#bc6f3d',biscuit='#e39c57',baked='#f4c581',sugar='#ffe6b2';
      const n=18;
      const cut=[
        [0,.164,edge],[.033,.191,biscuit],[.122,.187,crust],[.147,.173,baked],
        [.155,.161,jam],[.183,.167,jam],[.189,.179,baked],[.221,.191,edge],
        [.29,.189,biscuit],[.325,.168,baked],[.331,.103,sugar],[.29,.082,crust],
        [.263,.079,jam],[.276,.052,jamLight],[.284,.015,jam]
      ];
      const rows=cut.map(([h,r],k)=>Array.from({length:n},(_,i)=>{
        const a=TAU*i/n+phase*.316;
        const flute=1+(k<4||k>5&&k<10?.036:k>=10&&k<=12?.119:.009)*cos(9*a-9*phase*.316);
        const R=r*flute*(.991+.009*sin(a*3+phase));
        return f(x+R*cos(a),y+R*sin(a),z+h+.0021*cos(4*a+.33*k)*(k?1:0));
      }));
      loft(m,rows,k=>cut[k][2],M.flat,true);
      return;
    }
    // 展示那块先切开一角，切口朝门内。夹心、奶油和烤边共用切面的边，
    // 酱和切面一起成形，不以独立色片盖住外壁。
    const split=j===5;
    const crumb='#fcd490',cream='#ffeaca',red='#a62336';
    const rows=[
      [0,.151,'#9d4626'],[.034,.181,'#b95c29'],[.154,.197,'#f29c3e'],[.171,.187,'#bc652b'],
      [.19,.199,'#fff0d5'],[.25,.197,'#fff9eb'],[.266,.202,red],[.33,.209,'#d03035'],
      [.346,.191,red],[.367,.194,'#b75a28'],[.49,.204,'#ed9840'],[.51,.194,'#bb4d26'],
      [.543,.212,'#ffebc4'],[.621,.205,'#fff6de'],[.66,.176,'#fff5e1'],[.671,.061,'#fff4dc']
    ];
    const angle=-.67,half=split?.768:0,n=split?16:15;
    const first=angle+half,delta=(TAU-half*2)/n;
    const skin=rows.map(([h,r],k)=>Array.from({length:n+(split?1:0)},(_,i)=>{
      const a=first+delta*i,w=r*(.995+.027*cos(4*a+phase+k*.106));
      const lip=max(0,cos(5*a+phase))**3,flow=k===12?-.048*lip:k===6||k===7?-.021*lip:0;
      const sag=.011*sin(3*a+phase)+.005*cos(7*a)-.007*max(0,sin(a+2.1));
      return f(x+w*cos(a),y+w*sin(a),z+h+flow+(k>0?sag*(k>12?.53:1):0));
    }));
    if(!split)loft(m,skin,k=>rows[k][2],M.flat,true);
    else{
      const core=rows.map(([h],k)=>f(x-.014+.005*sin(k*.631),y+.014,z+h+(k===7?.026:k===4?.015:k===10?-.012:0)));
      const cut=['#c47943',crumb,'#d99352',cream,cream,'#fcdeb5',red,'#ea3a3b',red,'#f9c97f',crumb,'#d67d3a',cream,'#fff4d9','#fff4e0'];
      for(let k=0;k<skin.length;k++){
        const ring=skin[k],base=core[k],above=skin[k+1];
        for(let i=0;i<n;i++){
          if(!k)m.tri(base,ring[i+1],ring[i],rows[k][2],M.flat);
          if(!above){m.tri(base,ring[i],ring[i+1],cream,M.flat);continue;}
          m.quad(ring[i],ring[i+1],above[i+1],above[i],rows[k][2],M.flat);
        }
        if(!above)continue;
        m.quad(base,ring[0],above[0],core[k+1],cut[k],M.flat);
        m.quad(ring[n],base,core[k+1],above[n],cut[k],M.flat);
        if(k===1||k===9){
          // 边上一点烤出的浅孔，三角坐标贴着切口做，避开手工贴片悬空。
          for(const j of [0,n])for(let t=0;t<13;t++){
            const u=.03+.641*random(t,k+j),v=.027+(1-u-.201)*random(t+k,j);
            const off=(j===0?first:first+delta*n)+(j?1:-1)*PI*.5;
            const dot=(a,b)=>base.map((p,r)=>p+(ring[j][r]-p)*a+(above[j][r]-p)*b+(r===2?0:.0019*(r?sin(off):cos(off))));
            const s=.076+.078*random(t+j,k);
            m.tri(dot(u,v),dot(u+s,v),dot(u,v+s),t%2?'#b26537':'#ffe8a3',M.flat);
          }
        }
      }
      // 切下的一角落了几粒烤屑，贴在碟心，不挡住切面。
      for(let i=0;i<10;i++){
        const q=angle-.439+.867*random(i,562),d=.077+.097*random(i,844);
        const u=x+d*cos(q),v=y+d*sin(q),r=.006+.013*random(i,708),tone=i%3?'#cb7841':'#d72d31';
        const A=f(u-r,v-.733*r,z-.001),B=f(u+r,v-.422*r,z-.001),D=f(u+.214*r,v+r,z-.001),T=f(u,v,z+r*1.917);
        m.tri(A,B,T,tone,M.flat);m.tri(B,D,T,tone,M.flat);m.tri(D,A,T,mix(tone,IVORY,.336),M.flat);
      }
    }
    // 收口前抹下的覆盆子酱托住中央果片。
    const axis=split?angle+PI:phase,dr=split?.062:.018;
    const berry=frame(f,x+dr*cos(axis),y+dr*sin(axis),z,axis);
    turn(m,berry,0,0,.645,[[0,.112,.108],[.047,.115,.093],[.069,.079,.075],[.082,.061,.048]],
      i=>['#8d1b30','#c32430','#ed4c34','#f99560'][i],M.flat,12);
    // 真实裱花从根部鼓起，再沿同向回旋收尖。留出切角，勿跨过空隙。
    for(let i=0;i<3;i++){
      const a=split?axis+(i-1)*1.447:TAU*i/3+roll,u=x+.149*cos(a),v=y+.149*sin(a);
      const curls=[[.639,.043],[.693,.053],[.742,.046],[.801,.021],[.814,.004]].map(([h,r],k)=>
        Array.from({length:8},(_,t)=>{
          const b=t*TAU/8+.316*k+a,R=r*(t%2?.716:1.098);
          return f(u+R*cos(b)-.033*sin(a)*(k/4)**2,v+R*sin(b)+.033*cos(a)*(k/4)**2,z+h);
        }));
      loft(m,curls,k=>['#dfb485','#ffdfaf','#fff5e2','#fff9ee','#fff9e1'][k],M.flat,true);
    }
    const shell=[[0,.056,.053,0],[.069,.079,.068,0],[.146,.07,.058,-.009],[.236,.036,.035,-.02],[.268,.009,.009,-.029]]
      .map(([h,w,d,v])=>Array.from({length:9},(_,i)=>berry(-.008+w*cos(i*TAU/9),v+d*sin(i*TAU/9),.68+h)));
    loft(m,shell,i=>['#731e31','#b7202d','#ce312e','#ed5945','#ffa565'][i],M.flat,true);
    for(let i=0;i<9;i++){
      const k=i%2+1,p=shell[k][i],q=shell[k][(i+1)%9],r=shell[k+1][(i+1)%9],base=berry(-.008,-.009,.826);
      const dot=(u,v)=>p.map((x,j)=>x+(q[j]-x)*u+(r[j]-x)*v+.023*(x-base[j]));
      m.tri(dot(.22,.13),dot(.59,.13),dot(.17,.552),'#f1bb63',M.flat);
    }
    for(let i=0;i<5;i++){
      const a=i*TAU/5,u=berry(-.008+.096*cos(a),.078*sin(a),.773+.042*sin(3.71*i));
      m.tri(berry(-.013,-.007,.728),berry(-.008+.067*cos(a-.6),.061*sin(a-.6),.719),u,i%2?'#5c8035':'#83a440',M.flat);
    }
  }
  function bag(m,f,x,y,z,k){
    const col=['#edf1d5','#dba568','#638255'][k%3];
    turn(m,f,x,y,z,[[0,.19,.139],[.126,.246,.181],[.918,.229,.142],[1.207,.203,.049],[1.355,.228,.039]],col,M.cloth,6);
    box(m,f,x-.213,y-.008,z+1.247,x+.235,y+.066,z+1.368,mix(col,SLATE,.28));
    disc(m,f,x,y+.177,z+.657,.116,.271,IVORY,M.flat,8);
    m.leaf(f(x-.038,y+.181,z+.558),.14,1.113,.18,'#6fa26c',.55);
  }
  // 侧架的麦粉纸袋面向过道。底缝、腰封和封口各占一层，压印麦穗与店外招牌相呼应。
  function flourBag(m,s,j){
    const x=-s.w+.706+(j<6?-.208:.208),y=rackY(s,5-j%6,6,.301);
    const f=(u,v,h)=>s.pt(x+v,y-u,3.01+h);
    const seal=j%3===0?'#9f4d35':'#3c7580';
    turn(m,f,0,0,0,[[0,.207,.135],[.107,.252,.161],[.294,.267,.172],[.444,.264,.171],
      [1.265,.269,.164],[1.502,.242,.074],[1.623,.251,.042]],k=>k===0||k===2?seal:k>4?SAND:'#f0d9ac',M.cloth,8);
    box(m,f,-.248,-.048,1.59,.249,.06,1.711,seal,M.cloth);
    disc(m,f,0,.173,.889,.139,.318,seal,M.flat,12);
    quad(m,f,-.007,.177,.65,.007,.177,1.094,IVORY);
    for(let i=0;i<3;i++)for(const side of [-1,1]){
      const v=.738+i*.104;
      m.tri(f(0,.179,v),f(.081*side,.179,v+.145),f(.078*side,.179,v+.051),IVORY,M.flat);
    }
  }
  // 朝谷的光床养百合和攀缘豌豆，背风处育苗，湿墙下的贯众与铁线蕨不抢光。
  // 浅池的长边跟着廊柱，削掉转角让来客能绕过柜台，泥面向内收进压边砖。
  const growBeds=s=>[
    [-s.w+.792,-.48,.536,2.016,1.772,'#886347'],
    [-(s.w+1.068)*.5,s.d-1.291,.968,.759,2.433,'#986e50'],
    [(s.w+1.066)*.5+.325,s.d-1.009,.852,.548,1.515,'#637c73'],
    [s.w-.514,-.243,.269,1.923,1.336,'#708577']
  ];
  function raisedBeds(m,s){
    const {pt:f,w,d}=s;
    for(const [x,y,b,h,z,c] of growBeds(s)){
      const corners=[[1,-.81],[1,.743],[.686,1],[-.732,1],[-1,.684],[-1,-.758],[-.698,-1],[.741,-1]];
      const pt=(i,o,h0)=>{
        const [a,l]=corners[i%8];return f(x+(b+o)*a,y+(h+o)*l,h0);
      };
      const shelf=[[0,.041],[0,z-.376],[.045,z-.24],[.045,z+.036],[-.068,z+.038],[-.079,z-.044]];
      for(let j=0;j<8;j++){
        for(let k=1;k<shelf.length;k++){
          const a=shelf[k-1],b=shelf[k];
          const col=k<2?c:k===4?mix(c,IVORY,.329):k===5?mix(c,SLATE,.57):mix(c,IVORY,.162);
          m.quad(pt(j,...a),pt(j+1,...a),pt(j+1,...b),pt(j,...b),col,M.plaster);
        }
        m.tri(pt(j,-.079,z-.044),pt(j+1,-.079,z-.044),f(x,y,z-.006),'#655345',M.soil);
      }
    }
    // 低搭接虹吸槽从陶盆引到湿床。支座和水嘴都在柜台后，不跨过店员转身的过道。
    const y=-d+.686;
    strip(m,f,[[w-.794,y,3.164],[w-.452,y+.221,2.92],[w-.454,y+.222,1.994],
      [w-.411,y+.921,1.723],[w-.513,-1.872,1.483]],.041,'#5c7469',M.metal,6);
    // 从干燥床立起外倾的细木架，草绳交织，顶边钩住立柱。编绳逐段绕在横档外。
    const rail=(v,h)=>[-w+.566-.033*(h-1.72),v,h];
    for(const v of [-2.12,-.683,1.097])tube(m,f,rail(v,1.731),rail(v,8.183),.041,.035,'#835935',M.plank,5);
    for(const t of [3.473,5.922,7.933]){
      tube(m,f,rail(-2.231,t),rail(1.233,t),.031,.029,'#8a653f',M.plank,5);
      for(const v of [-2.12,1.097])tube(m,f,rail(v,t),[-w+.044,v,t+.225],.023,.022,WALNUT,M.plank,4);
    }
    for(let j=0;j<5;j++){
      const v=-2.046+.643*j;
      for(const d of [-1,1]){
        const t=v+.564;
        tube(m,f,rail(d<0?v:t,1.741),rail(d<0?t:v,5.929),.011,.011,SAND,M.cloth,3);
      }
    }
  }
  function planting(m,s){
    const f=s.pt;
    // 叶、花被片共用两条平滑的棱线和中脉，颜色沿长度、翻卷处连续变化。
    // 两端收成单点，避免在叶尖造重叠的零面积面。
    const blade=(n,shape,dye,mat,front,spans=2)=>{
      const rows=[];
      for(let j=0;j<=n;j++){
        const t=front?j/n:.5-.5*cos(PI*j/n),v=[],u=max(.02,min(.98,t));
        for(let k=0;k<=spans;k++){
          const side=2*k/spans-1,L=max(-1,side-.31),R=min(1,side+.31),at=shape(t,side);
          const dex=unitCross(shape(u-.01,side),shape(u+.01,side),shape(u,L),shape(u,R));
          const N=front?norm(dex[0]+front[0]*.317,dex[1]+front[1]*.317,.77*dex[2]+.613):
            norm(dex[0],dex[1],dex[2]+.213);
          v.push({at,N,c:dye(t,side)});
        }
        rows.push(v);
      }
      const tri=(A,B,C)=>m.triN(A.at,B.at,C.at,A.N,B.N,C.N,A.c,B.c,C.c,mat);
      for(let j=0;j<n;j++)for(let k=0;k<spans;k++){
        const r=rows[j],s=rows[j+1];
        if(j)tri(r[k],s[k],r[k+1]);
        if(j!==n-1)tri(s[k],s[k+1],r[k+1]);
      }
    };
    const leaf=(x,y,z,a,L,h,r,c,fold=.351)=>{
      const d=cos(a),b=sin(a);
      const shape=(t,side)=>{
        const u=L*t,flap=sin(PI*t),v=r*(side*flap*(1.182-.393*t)+.168*sin(2*t*PI));
        return f(x+u*d-v*b,y+u*b+v*d,z+h*t+fold*flap-r*flap*(.62*abs(side)+.31*side));
      };
      const tip=mix(c,'#bcc87b',.443),shade=mix(c,'#36533c',.493);
      const tint=(t,k)=>mix(k===1?shade:c,tip,.638*t*t+(k?0:.277));
      blade(L>.24?4:3,shape,tint,M.leaf,[s.dy*d+s.dx*b,-s.dx*d+s.dy*b]);
    };
    return {blade,leaf};
  }
  function nursery(m,s,season,close,growth){
    const {pt:f,w}=s;
    const [[x,y],[u,v],,[drain]]=growBeds(s);
    const winter=season==='winter',autumn=season==='autumn';
    const {blade,leaf}=planting(m,s);
    const green=winter?'#5e7860':autumn?'#827e45':'#618044',dark='#375d4b';
    // 百合在物理尺度的旋转轴上展开。花筒、花丝、柱头和一圈花被共用茎尖，
    // 倾斜时长度不被地面的横纵比例拉长。窗边一朵未开，另一朵刚松开外层花衣。
    const lily=(xx,yy,z,id,size,angle)=>{
      const bud=id===1||id===7,opening=bud?(id===1?.077:.237):.79+.21*random(id,13);
      const az=1.37*random(id,8)+angle*.467-.991,tilt=bud?.319+.318*random(id,3):.641+.496*random(7,id);
      const c=cos(az),d=sin(az),r=sin(tilt),h=cos(tilt);
      const stem=k=>[xx+.148*cos(id)*k*k+.087*c*k**4,yy+.149*sin(id)*k*k+.094*d*k**4,z+size*k];
      if(!close){
        for(let k=0;k<4;k++)tube(m,f,stem(k/4),stem((k+1)/4),.026-.003*k,.023-.003*k,green,M.flat,4);
        for(let j=0;j<7;j++){
          const t=.079+j*.114+.013*sin(j+id);
          leaf(...stem(t),angle+2.294*j,.167+.306*(1-t),.299+.49*t,.081-.042*t,j%2?green:dark,.331-.053*t);
        }
      }
      const [X,Y,H]=stem(1),part=(a,L,b,z)=>{
        const u=L*cos(a)-b*sin(a),v=L*sin(a)+b*cos(a),x=u*h+r*z;
        return f(X+c*x-d*v,Y+d*x+c*v,H+HZ*(h*z-r*u));
      };
      const tint=['#fac7a1','#ffe7c4','#fcdfae','#ef9982','#f4c097','#ffe8ba','#f3ab89','#ffe3cd','#f6dfaf'][id];
      const pink=id===3||id===6;
      for(let j=0;j<6;j++){
        const a=angle+j*PI/3+.049*sin(id+j),inward=j%2===0;
        const len=(inward?.886:.947)+.117*random(id,j),turn=.075+.134*random(j,id);
        const tone=mix(tint,'#ffe7d4',inward?.104:.306);
        const flower=(t,side,offset=0)=>{
          const w=max(0,sin(t*PI)),flare=w*(.387+.613*Math.sqrt(w)),curl=sin(TAU*t+j)*w;
          const s=.074*w+.017*Math.sqrt(w);
          const span=(inward?.161:.124)*(.401+.717*t)*Math.sqrt(w);
          const b=(s*.662*(1-opening)+opening*span)*(side+.091*curl);
          const radius=(s+.013*abs(side)*w)*(1-opening)+opening*(.128*t+.491*t*t-.219*t*t*t);
          const peak=.534*t-.162*t*t+.125*w;
          const crown=.41*t*(1-opening)+opening*(peak-turn*t**4);
          const edge=(.02*side*side*flare+.017*side*curl)*opening-.014*w*(inward?-1:1);
          return part(a,radius*len,b*len,len*(crown+edge+offset));
        };
        if(!close){
          const dye=(t,k)=>{
            const throat=mix('#9d873c',pink?'#d7805d':'#dea050',smooth(t*6));
            const base=mix(throat,tone,smooth(t*2.51));
            const lip=mix(base,inward?'#fff6dc':'#fcecd8',.11+.28*abs(k)+t*t*.237);
            return mix(lip,'#a2ac70',max(0,1-opening*2)*(.46-.413*t));
          };
          blade(bud?5:inward?7:8,flower,dye,M.flat,null,bud?2:3);
        }else if(!bud){
          // 花丝在花喉收窄处同源，向开口散开。两端细、当中厚的花药在花丝顶端横生。
          const ht=.394+.074*random(j,id+7),tip=part(a,.115,0,ht);
          const neck=part(a,.042,.009,.272);
          m.stem(part(a,0,0,.029),neck,.0056,.0046,'#f0d699',M.flat,3);
          m.stem(neck,tip,.0047,.0036,'#f7e9b8',M.flat,3);
          const pollen=pink?'#984723':'#a45c25';
          const ore=(q,w,h)=>part(a,.115+w,q,ht+.43*q+h);
          const lobe=q=>{
            const top=ore(q,0,0),A=ore(0,.012,.001),B=ore(0,.001,.013);
            const C=ore(0,-.011,.002),D=ore(0,.001,-.009);
            m.tri(top,A,B,'#d08631',M.flat);m.tri(top,B,C,pollen,M.flat);
            m.tri(top,C,D,pollen,M.flat);m.tri(top,D,A,'#7a391e',M.flat);
          };
          lobe(-.041);lobe(.038);
          // 顺着杯口曲面散落的小斑，保留米白的外缘。浅色花只在内瓣有少量斑点。
          if(inward||pink)for(let k=0;k<(pink?5:3);k++){
            const v=.287+.237*random(k+id+3,j+2),b=.556*sin(k*4.253+.663*j);
            const spot=(x,y)=>flower(v+x,b+y,.0067);
            m.quad(spot(-.016,-.018),spot(-.003,-.052),spot(.016,-.014),spot(.003,.055),pink?'#b75c3d':'#be884a',M.flat);
          }
        }
      }
      if(close&&!bud){
        m.stem(part(0,0,0,0),part(0,0,0,.506),.016,.007,'#b5bd72',M.flat,4);
        for(let k=0;k<3;k++){
          const a=TAU*k/3;
          m.stem(part(0,0,0,.482),part(a,.012,0,.511),.008,.012,'#acaa59',M.flat,4);
        }
      }
    };
    for(let i=0;i<6;i++){
      const xx=x+.083+.147*cos(i*2.613),yy=y-1.487+i*.592;
      lily(xx,yy,1.731,i,2.327+1.592*random(3,i),.8*i);
    }
    for(let j=0;j<3;j++)lily(u+(j-1)*.503,v+.188*cos(j*2.467),2.394,j+6,1.858+.801*random(j,14),j+.529);
    if(close){
      // 攀缘的蔓只绕着木架与实际绳结走。梢端留一两支没有开花的卷须。
      for(let i=0;i<3;i++){
        const y0=[-2.12,-.683,1.097][i];
        const pt=k=>[-w+.566-.033*(6.332*k)+.044*cos(38*k),y0+.058*sin(38*k),1.712+6.332*k];
        for(let j=0;j<16-i;j++){
          const t=j/16,r=pt(t),dir=1.19*(j%2?1:-1),tip=.18+.212*random(j,i);
          tube(m,f,r,pt(t+.0625),.017,.014,dark,M.leaf,4);
          leaf(...r,dir,tip,.191,.121,green,.145);
          if(!winter&&j>4&&(i+j)%3===0)florets(m,f(...r),dir,.151,i%2?'#bc8179':'#aa94b0',5,.954);
        }
      }
    }
    // 贯众沿湿床排水口长。幼株叶芽从冠心卷出，成熟叶片成对分列。
    for(let i=0;i<4;i++){
      const yy=-1.716+i*.933;
      for(let j=0;j<(close?4:6);j++){
        const a0=PI+.991*sin(j*2.5+i),L=(close?.927:.56)*(.443+.413*random(i,j)),h=.58+1.441*random(i*4,j+8);
        if(!close){leaf(drain,yy,1.293,a0,L,h,.113,dark,h*.443);continue;}
        const frond=t=>[drain+L*t*cos(a0),yy+L*t*sin(a0),1.293+t*h+h*.46*sin(PI*t)];
        for(let n=0;n<6;n++){
          const t=n/6,base=frond(t);
          tube(m,f,base,frond((n+1)/6),.011,.009,green,M.leaf,3);
          for(const k of [-1,1])leaf(...base,a0+k*.992,.158*(1.42-t),.247-t*.183,.045,k===1?'#739265':'#5a7b58',.061);
        }
      }
    }
    if(close&&growth)growth.forEach((stage,j)=>seedTray(m,s,j,stage,leaf));
  }
  // 四垄只按实际生长期更新。左边取走一株，不让右边三垄和整座花房重新建模。
  const seedStage=n=>n<0?-1:n===0?0:n<40?.18:n<90?.56:n<100?.87:1;
  function seedTray(m,s,j,stage,leaf=planting(m,s).leaf){
    const dark='#375d4b';
    const {pt:f}=s,[,,[a,b]]=growBeds(s),l=a-.488+.323*j;
    const rise=max(0,stage),green=['#599052','#61935b','#79923f','#588059'][j];
    const board=j%2?'#916546':'#81553b',dirt=mix('#67503d','#433632',.17+.382*rise);
    box(m,f,l-.138,b-.359,1.492,l+.14,b+.373,1.602,board,M.plank);
    patch(m,f,l-.127,b-.332,l+.125,b+.341,1.608,dirt,M.soil);
    if(stage>=0)for(let k=0;k<4;k++){
      const id=j*4+k,curl=TAU*random(id,21),len=.431+.233*random(id,26);
      const x=l+.05*(random(id,19)-.5),y=b-.219+.153*k+.017*sin(id*5.31);
      if(!stage){
        // 刚播下的种子仍有壳。没有把播下当天画成一株已经长叶的苗。
        oval(m,f,x,y,1.612,.023,.017,.024,'#956e4d',M.flat,5,2);
        continue;
      }
      const tall=stage*len;
      const stalk=p=>[x+.034*p*p*cos(curl),y+.038*p*p*sin(curl),1.606+tall*p];
      tube(m,f,stalk(0),stalk(.49),.009,.007,'#637c45',M.flat,3);
      tube(m,f,stalk(.49),stalk(1),.007,.004,'#86a05e',M.flat,3);
      for(let d=0;d<(stage<.3?2:stage<.8?4:5);d++){
        const left=d%2===1,t=.19+d*.15;
        const theta=curl+(left?PI:0)+1.543*(d>>1)+.234*sin(id+d);
        const extent=(1-.397*t)*(.051+.088*stage);
        leaf(...stalk(t),theta,extent,.083+(.154*stage+.04)*t,.023+.014*stage,
          left?mix(green,'#9aac55',.327):green,.052+.031*stage);
      }
      if(stage>=.8){
        const petal=stage===1,blush=j%2?'#d0836f':'#eda965';
        if(!petal)oval(m,f,...stalk(1),.022,.023,.081,mix(blush,green,.498),M.flat,5,3);
        else{
          const [u,v,z]=stalk(1);
          for(let n=0;n<5;n++){
            const k=curl+TAU*n/5;
            const p=(L,W,H)=>f(u+L*cos(k)-W*sin(k),v+L*sin(k)+W*cos(k),z+H);
            const base=p(0,0,0),A=p(.042,-.021,.077),B=p(.042,.021,.058);
            m.tri(base,A,B,blush,M.flat);
            m.tri(A,p(.067,.003,.055),B,mix(blush,'#fff6ca',.569),M.flat);
          }
          tube(m,f,stalk(.966),[u,v,z+.066],.011,.018,'#da994a',M.flat,5);
        }
      }
    }
    // 泥面有细石、潮痕和撒播凹点，木牌朝店内斜立，空垄刻圆、发芽刻叶、成熟刻花。
    for(let n=0;n<16;n++){
      const x=l+.225*(random(j,n+3)-.5),y=b+.633*(random(n,j+1)-.5),r=.008+.017*random(n+7,j);
      m.tri(f(x-r,y,1.613),f(x+r,y-.43*r,1.614),f(x+r*.168,y+r,1.625),
        n%3===0?'#a18366':'#715845',M.soil);
    }
    const X=l-.084,Y=b-.318+.064*random(j,8),phase=stage<=0?0:stage<1?1:2;
    tube(m,f,[X,Y,1.59],[X+.023,Y-.063,2.258],.013,.014,SAND,M.plank,4);
    const tag=(x,h,z=0)=>[X+.032+x,Y-.087+.181*h-z,2.275+h+.116*x];
    const col=j%2?'#bd8c60':'#dcbd89';
    const profile=[[-.077,-.124],[.061,-.131],[.083,-.062],[.078,.131],[-.056,.134],[-.082,.059]];
    for(let t=0;t<6;t++){
      const A=profile[t],B=profile[(t+1)%6];
      m.quad(f(...tag(...A)),f(...tag(...B)),f(...tag(...B,.025)),f(...tag(...A,.025)),WALNUT,M.plank);
      m.tri(f(...tag(...A,.025)),f(...tag(...B,.025)),f(...tag(0,0,.026)),col,M.plank);
      m.tri(f(...tag(...B)),f(...tag(...A)),f(...tag(0,0)),col,M.plank);
    }
    const p=(i,r=1)=>f(...tag(.029*r*cos(TAU*i/6),.059*r*sin(TAU*i/6)-.012,.029));
    if(!phase)for(let n=0;n<6;n++)m.quad(p(n),p(n+1),p(n+1,.56),p(n,.56),WALNUT,M.flat);
    else{
      const ink=(u,v)=>f(...tag(u,v,.029));
      m.quad(ink(-.005,-.089),ink(.004,-.091),ink(.008,.051),ink(-.002,.049),dark,M.flat);
      for(const k of [-1,1]){
        const x=.039*k,h=.017*k;
        m.quad(ink(.002,h-.036),ink(x,h-.018),ink(1.116*x,h+.046),ink(x*.511,h+.029),dark,M.flat);
      }
      if(phase===2)for(let n=0;n<6;n++){
        const a=TAU*n/6,A=k=>ink(.039*cos(k),.07+.047*sin(k));
        m.tri(ink(0,.071),A(a-.384),A(a+.392),'#904c31',M.flat);
      }
    }
  }
  function greenhouseAir(m,o,light){
    const s=sites[2],{pt:f,w,d}=s,q=o.player||o.viewer;
    const fx=PP.env?.get?.()?.fx,port=PP.G?.save?.econ?.metro?.port;
    const {half,high,low,tint}=lilyRoof,span=d+.296,t=o.t||0;
    const season=o.snow||o.snowy?'winter':o.season??PP.season?.()??'summer';
    const rain=fx?.rain||o.rain||0,wet=rain||fx?.snow||o.snow;
    const heat=port?.temp??({spring:16,summer:25,autumn:18,winter:4}[season]??16);
    const open=wet?0:.594*smooth((heat-8)/17)*smooth((light-.22)/.71);
    const near=q&&(q.u-s.cx)**2+(q.v-s.cy)**2<19**2;
    // 掀窗挂在气楼上梁。窗框连同启闭撑杆转动，挡雨时下沿坐回铅条。
    const len=high-low-.477,A=sin(open)/HZ,B=cos(open);
    for(const k of [-1,1]){
      for(let j=0;j<4;j++){
        const y=(j*.5-1)*span+.081,v=y+span*.5-.162;
        const pt=(h,Y)=>f(k*(half+h*A),Y,high-.23-h*B);
        const a=pt(0,y),b=pt(0,v),c=pt(len,v),D=pt(len,y);
        m.quad(a,b,c,D,j%2?'#74978a':'#87a59b',M.glass);
        m.stem(D,c,.045,.042,tint,M.metal,4);
        if(!near)continue;
        m.stem(a,D,.037,.031,tint,M.metal,4);
        m.stem(c,b,.034,.037,tint,M.metal,4);
        m.stem(pt(0,(y+v)*.5),pt(len,(y+v)*.5),.023,.022,BRASS,M.metal,4);
        m.stem(f(k*(half-.084),v,low+.394),pt(len*.66,v),.029,.021,BRASS,M.metal,5);
      }
    }
    if(!near)return;
    const beds=port?.nursery?.beds||[23,71,50,10];
    PP.g3.detail?.(m,'lily-garden-'+season,b=>nursery(b,s,season,true));
    for(let j=0;j<4;j++){
      const age=seedStage(beds[j]??0);
      PP.g3.detail?.(m,'lily-tray-'+j+'-'+age,b=>seedTray(b,s,j,age));
    }
    // 取水与汇雨共用港务记录的屋顶蓄水池。水面在盆内升降，空盆能看见釉底。
    sillWater(m,s,t,min(1,max(0,(port?.spring?.roof||0)/60)),rain);
  }
  // 盆内壁按釉盆的同一条剖面收口。水沿内缘略上翘，浅处透出陶底，反光只取窗影的两段。
  function sillWater(m,s,t,water,rain){
    if(!(water>0||rain))return;
    const {pt:f,w,d}=s,x=w-1.264,y=-d+.686,z=3.065+.202*water;
    const lip=min(1,(z-2.903)/.272),neck=max(0,(z-3.175)/.154);
    const a=.281+.289*lip+.021*neck,b=.208+.064*lip+.012*neck;
    const p=(i,r,h=0)=>f(x+a*r*cos(i),y+b*r*sin(i),z+h);
    const n=18,rim=mix('#6a8574','#75a9a0',water),deep=mix('#7c9384','#4f8782',water);
    const mid=f(x,y,z),up=[0,0,1];
    const shade=k=>mix(rim,'#bad0bb',.143+.117*sin(k+.513)+.083*cos(2*k));
    for(let j=0;j<n;j++){
      const q=j*TAU/n,r=(j+1)*TAU/n,l=p(q,.936),v=p(r,.936);
      m.triN(mid,l,v,up,up,up,deep,shade(q),shade(r),M.flat);
      const high=mix('#567c74','#c4cdb0',.43+.399*sin(q*2-.07));
      m.quad(l,p(q,1.003,.012),p(r,1.003,.012),v,high,M.flat);
    }
    const glint=(project,start,end,width,color,count)=>{
      for(let j=0;j<count;j++){
        const A=j/count,B=(j+1)/count,L=start+(end-start)*A,R=start+(end-start)*B;
        const at=(v,t)=>project(v,(.143+.857*sin(t*PI))*width);
        m.quad(project(L,0),project(R,0),at(R,B),at(L,A),color,M.flat);
      }
    };
    const caustic=(k,h)=>p(k,.873+.024*sin(k*11+t*1.23)+h,.007);
    glint(caustic,2.37,3.74,.037,'#b4c9af',7);
    glint(caustic,3.821,4.09,.032,'#d2d7bb',3);
    glint(caustic,.141,.876,.042,'#99b59f',5);
    if(!rain)return;
    // 两颗交替落下的水滴在同一位置各激起一圈水纹。小溅珠先扬起，水纹沿盆底消散。
    const X=x+.158,age=(t*3.46)%1;
    for(let i=0;i<2;i++){
      const v=(t*1.73+.5*i)%1,h=v*v*(4.386-z);
      tube(m,f,[X,y,4.386-h],[X,y,4.475-h],.018,.009,'#c2d6cd',M.flat,5);
    }
    const d0=.014+.179*Math.sqrt(age),w0=.012*(1-age)+.002;
    const ring=(k,o)=>f(X+(d0+o)*cos(k),y+(d0+o)*sin(k),z+.013);
    glint(ring,.226,2.591,w0,mix('#d7e4d7',rim,age),9);
    glint(ring,2.914,6.122,w0,mix('#aecabc',deep,.646*age),10);
    if(age<.45){
      const p=age/.45;
      for(let i=0;i<3;i++){
        const k=t*.9+TAU*i/3,R=.026+.073*p,H=.162*sin(PI*p);
        const drop=(r,h)=>f(X+r*cos(k),y+r*sin(k),z+.023+h);
        m.stem(drop(R,H),drop(R+.002,H+.041),.009,.004,'#bcd7cd',M.flat,3);
      }
    }
  }
  function spool(m,f,x,y,z,c,r=.187,h=.83){
    spire(m,f,x,y,z,z+.086,r+.028,r+.029,PEARL,M.plank,7);
    spire(m,f,x,y,z+.082,z+h-.082,r,r,c,M.cloth,7);
    for(let i=0;i<3;i++){
      const left=z+h*(.275+.134*i);
      spire(m,f,x,y,left,left+.026,r+.006,r+.006,mix(c,IVORY,.245),M.flat,7);
    }
    spire(m,f,x,y,z+h-.079,z+h,r+.018,r+.017,PEARL,M.plank,7);
    spire(m,f,x,y,z+h,z+h+.047,r*.41,r*.41,DARK,M.plank,6);
  }
  function parcel(m,f,x,y,z,w,d,e,j){
    const c=['#a76a42','#d0a26f','#c28554','#b79366'][j%4];
    box(m,f,x-w,y-d,z,x+w,y+d,z+e,c,M.plaster);
    box(m,f,x-.056,y-d-.003,z,x+.056,y+d+.005,z+e+.003,PEARL,M.cloth);
    box(m,f,x-w-.003,y-.039,z,x+w+.003,y+.043,z+e+.006,SAND,M.cloth);
    if(w>.198)quad(m,f,x-w+.028,y+d+.009,z+e*.33,x-.07,y+d+.009,z+e*.81,IVORY);
  }
  function kit(m,f,x,y,z,i,main){
    const c=[STEEL,'#548f92','#cf9058',PEARL][i%4];
    box(m,f,x-.36,y-.305,z,x+.36,y+.303,z+.713,c,M.plaster);
    box(m,f,x-.386,y-.32,z+.654,x+.383,y+.326,z+.791,mix(c,SLATE,.3),M.metal);
    box(m,f,x-.169,y+.301,z+.354,x+.184,y+.319,z+.548,IVORY);
    if(main)strip(m,f,[[x-.248,y,z+.787],[x-.248,y,z+1.06],[x+.245,y,z+1.06],[x+.245,y,z+.782]],.036,BRASS);
  }
  function book(m,f,x,y,z,i,office=false){
    const c=office?[STEEL,'#507e89','#dfb170','#649d9e',WALNUT]:['#4b8478','#ad5442','#d4ad5c','#345469',TEAL];
    const high=.874+.469*random(y,i);
    box(m,f,x-.217,y-.083,z,x+.217,y+.078,z+high,c[i%5],M.cloth,PEARL);
    for(const s of [-1,1]){
      const u=x+.218*s;
      quad(m,f,u,y-.071,z+.278,u,y+.067,z+high-.126,office?IVORY:BRASS,M.flat);
    }
  }
  function freshCounter(m,s){
    const {pt:f,d,w}=s;
    // 黄铜天平压秤的一端比另一端略低。横杆、挂链、梨与砝码都落在各自的受力点。
    const x=-1.56,y=-.599;
    roundBox(m,f,x,y,4.305,.388,.328,.191,.069,WALNUT,M.plank,2);
    spire(m,f,x,y,4.492,6.983,.106,.063,OXIDE,M.metal,10);
    spire(m,f,x,y,6.908,7.391,.143,.0,FORGE,M.metal,8);
    disc(m,f,x,y+.136,6.893,.108,.263,PIVOT,M.metal,10);
    for(const k of [-1,1]){
      const u=x+k*.651,h=4.862+.079*k;
      tube(m,f,[x,y+.026,6.887],[u,y,h+2.027],.061,.032,WALNUT,M.plank,7);
      for(let j=0;j<3;j++){
        const a=TAU*(j+.1)/3;
        tube(m,f,[u,y,h+2.027],[u+.41*cos(a),y+.402*sin(a),h+.017],.01,.011,OLD_TIN,M.metal,4);
      }
      turn(m,f,u,y,h,[[-.167,.071],[-.049,.371],[.043,.436],[.074,.407],[.028,.359],[.002,.043]],
        j=>j===2?PIVOT:j<2?FORGE:BRASS,M.metal,12);
      for(let j=0;j<3;j++){
        const a=j*TAU/3+.84,t=u+.201*cos(a),v=y+.22*sin(a);
        if(k===1){
          const lift=.28+.115*j;
          turn(m,f,t,v,h,[[.0,.115],[lift,.114],[lift+.079,.051],[lift+.099,.053],[lift+.144,.081]],
            g=>g===2?SLATE:mix(BRASS,DARK,.29),M.metal,7);
        }else{
          const color=['#afa751','#d39546','#b85941'][j];
          turn(m,f,t,v,h,[[.005,.047],[.108,.136],[.375,.157],[.532,.119],[.611,.042],[.587,.019]],
            g=>mix(color,g<3?'#943e37':'#e9cc89',.164),M.flat,9);
          tube(m,f,[t,v,h+.586],[t+.044,v+.018,h+.722],.013,.011,WALNUT,M.flat,4);
          leaflet(m,f(t+.028,v+.019,h+.683),a,.153,.072,.087,'#627741');
        }
      }
    }
    for(let k=0;k<produce.length;k++)for(let i=0;i<2;i++)fruitBox(m,f,...tray(s,k,i),k);
    // 瓶子坐在双层木槽里的冬冰上。透亮的棱边露出，箍带挡住槽口。
    const u=-w+.706,start=-d+.768,end=rackEnd(s)-.047;
    box(m,f,u-.503,start,5.784,u-.453,end,7.939,wood[0],M.plank);
    box(m,f,u-.461,start,5.784,u+.446,end,5.87,'#8da9a9',M.plaster,'#c9d6ca');
    box(m,f,u+.433,start,5.789,u+.479,end,6.193,'#5a6957',M.plank,'#ae8654');
    for(const y of [start,(start+end)/2,end]){
      box(m,f,u-.465,y-.022,5.864,u+.461,y+.023,6.292,OXIDE,M.metal);
      box(m,f,u+.463,y-.039,5.607,u+.489,y+.04,6.204,OXIDE,M.metal);
    }
    // 冰砖落在瓶间空位和槛内，不在瓶身穿出一排三角。温度较低的夹层露出浅青断面。
    const chip=(x,y,r,b,t,j)=>{
      const point=(i,a,h)=>f(u+x+(i?1:-1)*r,y+(a?1:-1)*b,5.87+h*t);
      const c=point(0,0,.97),d=point(1,0,.836),a=point(0,1,.451),v=point(1,1,.715);
      m.quad(c,d,v,a,j%2?'#ccdbcd':'#e7e1c8',M.plaster);
      m.quad(d,point(1,0,0),point(1,1,0),v,'#a6bfbb',M.plaster);
      m.quad(c,point(0,0,0),point(1,0,0),d,'#7fa19f',M.plaster);
      m.quad(v,point(1,1,0),point(0,1,0),a,'#7a928e',M.plaster);
      m.quad(a,point(0,1,0),point(0,0,0),c,'#849b97',M.plaster);
    };
    for(let j=0;j<6;j++){
      const y=rackY(s,j,6,.247);
      chip(.389,y,.04,.211,.368+.171*random(7,j),j);
      if(j===2||j===5)continue;
      const v=(y+rackY(s,j+1,6,.247))/2;
      chip(.216,v,.103,.119,.419+.289*random(8,j),j);
      chip(-.096,v,.178,.094,.262+.213*random(49,j),j+1);
    }
  }
  // 近处能看出一块旧染麻布。前后折边沿木挡条绕过去，碟底落在平幅上。
  function pantryLinen(m,s,c){
    const {pt:f,d}=s;
    const knots=[
      [.304,2.664],[.294,2.912],[.307,3.044],[.357,3.042],[.373,2.951],[1.208,2.951],
      [1.231,3.012],[1.231,3.625],[1.244,3.691],[1.294,3.69],[1.317,3.601],[2.033,3.601],
      [2.068,3.574],[2.078,2.992],[2.097,2.862],[2.108,2.524],[2.129,2.454],[2.135,2.37]
    ];
    const p=(i,t)=>{
      const [dist,h]=knots[i],wave=sin(12*t+.32)+.4*sin(24*t);
      const end=clamp((i-12)/4),u=t+.016*end*cos(8*t)+.003*sin(4*i)*clamp(3*(abs(t)-.645));
      return f(-c+u,d-dist-.018*end*wave,h+.038*end*wave);
    };
    const stripes=[-.847,-.813,-.789,-.743,-.717,-.685,-.424,-.117,.112,.369,.685,.717,.743,.789,.813,.847];
    for(let j=1;j<knots.length;j++)for(let k=1;k<stripes.length;k++){
      const u=stripes[k-1],v=stripes[k],l=min(k,stripes.length-k),red=l===1||l===3;
      const dye=j===16?(red?'#733029':'#aa4938'):red?'#c04f3d':l===5?'#b47d3d':l===4?'#f9d283':'#eed19d';
      m.quad(p(j-1,u),p(j,u),p(j,v),p(j-1,v),dye,M.cloth);
    }
    // 暖色布光下也能看清的两排锁边线，与门上麦穗用同一染料。
    for(let i=0;i<22;i++){
      const x=-c-.619+i*.057,h=i%2?3.154:3.132;
      m.tri(f(x,d-1.226,h),f(x+.035,d-1.226,h+.052),f(x+.008,d-1.226,h+.033),'#b44936',M.cloth);
    }
    for(const k of [-1,1]){
      // 托台是能从两端装配的木匣。板头、燕尾和小铜把手都落在实体台阶上。
      const side=(u,v,h)=>f(-c+k*(.947+v),d-1.649-u,h);
      box(m,side,-.388,-.047,2.978,.383,.016,3.558,'#875136',M.plank);
      box(m,side,-.357,.008,3.041,.35,.022,3.51,'#aa6841',M.plank);
      for(const s of [-1,1]){
        box(m,side,s*.363-.013,.009,2.987,s*.363+.014,.029,3.552,wood[1],M.plank);
        for(const z of [3.056,3.261,3.479]){
          box(m,side,s*.37-.026,.019,z-.031,s*.37+.028,.038,z+.034,'#dfa96b',M.plank);
        }
      }
      for(const s of [-1,1])disc(m,side,s*.124,.025,3.347,.031,.073,'#684439',M.metal,7);
      strip(m,side,[[-.124,.023,3.347],[-.124,.073,3.347],[-.086,.081,3.219],[.086,.082,3.219],[.124,.072,3.347],[.124,.023,3.347]],.012,BRASS,M.metal,5);
    }
  }
  function shelfJoinery(m,s){
    const {pt:f,w,d}=s,x=-w+.706,y=(rackY(s,2,6,.301)+rackY(s,3,6,.301))/2;
    const tone='#865332',shade='#593928',edge='#bd8755';
    const a=-d+.861,b=rackEnd(s)-.063,u=x+.482;
    // 在两提面粉的中缝架起通长边梁和叉撑，端榫钉在已有架脚上。
    const side=(t,fwd,z)=>f(u-fwd,t,z);
    box(m,f,u-.052,y-.04,2.986,u+.053,y+.04,5.658,tone,M.plank);
    box(m,f,u-.052,a-.045,5.437,u+.056,b+.041,5.629,tone,M.plank);
    box(m,f,u-.044,a-.034,5.441,u+.06,b+.036,5.479,edge,M.plank);
    for(const t of [a,y,b]){
      for(const e of [-1,1]){
        if(t===a&&e<0||t===b&&e>0)continue;
        timber(m,side,t,-.037,4.722,t+.474*e,-.037,5.479,.124,.074,tone);
      }
      box(m,f,u-.053,t-.06,5.292,u+.073,t+.059,5.625,shade,M.plank);
      for(const z of [5.386,5.534])disc(m,side,t,-.075,z,.019,.046,'#d19e58',M.metal,6);
      box(m,f,u-.048,t-.044,3.005,u+.049,t+.047,3.344,shade,M.plank);
    }
    // 给木柜底下真正可开的抽屉留一条阴缝。薄贴面比立柱外沿更浅，不改变过道。
    const ft=x+.511;
    for(let j=0;j<3;j++){
      const l=a+(b-a)*j/3+.071,r=a+(b-a)*(j+1)/3-.071,t=(l+r)*.5;
      box(m,f,ft-.027,l,.322,ft+.006,r,2.554,shade,M.plank);
      box(m,f,ft-.012,l+.041,.436,ft+.028,r-.041,2.451,tone,M.plank);
      box(m,f,ft+.013,t-.283,1.998,ft+.043,t+.283,2.142,edge,M.plank);
      strip(m,f,[[ft+.019,t-.161,2.049],[ft+.11,t-.161,2.049],[ft+.11,t+.161,2.049],[ft+.019,t+.161,2.049]],.021,BRASS,M.metal,6);
    }
  }
  // 案板刮净后几道顺弧带出的余粉。按三角锥拢成薄堆，不铺一遍方形亮点。
  // 揉面台下的醒发篮由三根横撑托住。布只从案板前沿露出一截，
  // 在缺口一侧往下折，留出柜前原本可走的宽度。
  function proofStand(m,f,x,y){
    const g=frame(f,x,y,0);
    for(const sign of [-1,1])box(m,g,.763*sign-.052,-.579,.676,.763*sign+.052,.576,.75,'#734835',M.plank);
    for(let j=0;j<3;j++){
      const v=-.528+j*.352;
      box(m,g,-.833,v,.749,.833,v+.349,.82,j===1?'#91603e':'#7b5439',M.plank);
    }
    for(let i=0;i<2;i++){
      const a=i?.377:-.36,b=i?-.136:.098;
      const w=i?.314:.332,d=i?.332:.294;
      const r=(k,end=.0)=>Array.from({length:12},(_,j)=>{
        const a0=TAU*j/12,q=(.76+.298*k)*(1+.046*sin(a0*3.514+i));
        return g(a+w*q*cos(a0),b+d*q*sin(a0),.82+.682*k+end);
      });
      loft(m,[r(0),r(.039),r(.137),r(.794),r(.887),r(.991),r(.991,.038)],
        j=>['#764931','#b88047','#946036','#c18c4c','#86582c','#cd9353','#9f6a3f'][j],M.flat,true);
      for(let j=0;j<3;j++){
        const v=.168+.182*j,k=.774+.302*v;
        turn(m,g,a,b,.82+v*.682,[[0,w*k,d*k],[.042,w*(k+.065),d*(k+.065)],[.076,w*(k+.067),d*(k+.067)]],
          j%2?'#cf9452':'#af793b',M.plank,10,false);
      }
      // 框口压住麻布，一边顺着蔓条自然滑出，中央略陷。
      const p=(z,k)=>Array.from({length:16},(_,j)=>{
        const A=PI*j*.125,t=.426+.33*sin(A*4.113+i)+.1*sin(A*6.6),wave=(t-.4)*.048;
        return g(a+w*k*(1+wave)*cos(A),b+d*k*(1+wave)*sin(A),1.544+z+.127*t);
      });
      loft(m,[p(-.171,1.147),p(.011,1.167),p(.073,1.042),p(.042,.844),p(.023,.34)],
        j=>j===1?(i?'#879f97':'#a96e52'):j===2?'#fae8c3':'#d4bc91',M.cloth,'top');
    }
    const path=[[-.59,3.635],[-.741,3.639],[-.782,3.598],[-.783,3.404],[-.798,2.692],[-.792,2.628],[-.782,2.554],[-.786,2.503],[-.789,2.393]];
    const p=(i,j)=>{
      const t=i/9,[v,z]=path[j],a=sin(t*4.5*PI)*.016;
      return g(.156+.459*t+.012*cos(.671*j),v+(j>1?a:0),z+(j<2?.277*a:j>2?.031*sin(t*5+.4):.005));
    };
    for(let j=1;j<path.length;j++)for(let i=0;i<9;i++){
      const c=j===5||j===7?'#a45641':i===0||i===8?'#c08854':j===4?'#e3caa0':'#f1ddb4';
      m.quad(p(i,j-1),p(i,j),p(i+1,j),p(i+1,j-1),c,M.cloth);
    }
  }
  function kneadBoard(m,g){
    box(m,g,-.886,-.572,0,.865,.474,.11,'#9c623c',M.plank,'#c99258');
    const flour='#ffedc7',flourShadow='#e4be8b',edge='#e3b477';
    for(const side of [-1,1]){
      const u=side===1?.841:-.874;
      box(m,g,u-.011,-.566,.074,u+.01,.458,.118,'#ac6b36',M.plank);
    }
    for(let i=0;i<5;i++){
      const u=-.198+.107*(i-2),a=(t,w)=>g(u+.107*sin(t*1.87),.196+.204*t+w,.114);
      m.tri(a(-1,.014),a(.52,.013),a(.21,.029),edge,M.flat);
    }
    for(let j=0;j<7;j++){
      const p=(t,w)=>{
        const a=(-2.321+.967*j+.48*t),r=.365+.048*cos(j*2.134)+w;
        return g(-.17+r*cos(a),.098+r*.64*sin(a),.116+.0008*j);
      };
      for(let i=0;i<5;i++){
        const a=i*.2,b=a+.2;
        m.quad(p(a,0),p(a,(.04+.029*sin(j))*sin(PI*a)+.001),p(b,(.04+.029*sin(j))*sin(PI*b)+.001),p(b,0),j%2?flourShadow:flour,M.flat);
      }
    }
    for(let j=0;j<54;j++){
      const a=j*2.399,w=.339+.178*random(j,213),u=-.13+w*cos(a),v=.117+w*.592*sin(a);
      const r=.005+.021*random(j,126),c=j%3===0?flourShadow:flour;
      const A=g(u-r,v-r*.627,.112),B=g(u+r,v-.417*r,.112),D=g(u+.316*r,v+r,.112),O=g(u,v,.116+.82*r);
      m.tri(A,B,O,c,M.flat);m.tri(B,D,O,c,M.flat);m.tri(D,A,O,c,M.flat);
    }
    const mass=[[0,.342,.185],[.058,.35,.213],[.169,.262,.177],[.245,.081,.074]];
    loft(m,mass.map(([h,r,d],j)=>Array.from({length:14},(_,i)=>{
      const a=TAU*i/14;
      return g(-.196+r*cos(a)+.016*sin(4*a),.117+d*sin(a)+.014*cos(3*a),.11+h*(.963+.069*sin(a*5+j)));
    })),k=>['#deb579','#edc78a','#ffdc9d','#ffe0ab'][k],M.flat,true);
    // 擀面杖的两端与滚筒由同一条木料车成，截面向下的顶点压在案板高度上。
    const center=.297,shape=[[-.814,.015],[-.804,.039],[-.753,.047],[-.689,.034],[-.651,.032],[-.631,.078],[-.616,.092],[.211,.092],[.226,.075],[.249,.034],[.285,.033],[.366,.051],[.412,.044],[.42,.017]];
    loft(m,shape.map(([u,r])=>Array.from({length:12},(_,i)=>{
      const a=TAU*i/12;
      return g(u,-.301+.072*u+r*cos(a),center+2.035*r*sin(a));
    })),k=>k===6?'#e3ae74':k===3||k===9?'#d69e55':'#956038',M.plank,true);
    turn(m,g,.567,.14,.11,[[0,.119],[.231,.212],[.378,.221],[.404,.196],[.309,.172],[.328,.052]],
      i=>i===2?'#ecc771':i>3?'#e6c393':i<2?'#306178':'#72abc1',M.plaster,12);
    turn(m,g,.567,.14,.431,[[0,.166],[.062,.187],[.081,.13],[.137,.041]],i=>i===0?'#edcd95':'#fff0cc',M.flat,11);
  }
  // 高窑的风门、挡柴栅和火候仍为原物。近景补实际磨过的窑口、退火砖与上方排烟槽。
  function bakeWear(m,s){
    const y=-s.d+.591,f=s.pt,soot='#553631',clay='#b66548',warm='#db9566';
    // 烟道上连续错缝的两层面砖。砖间有灰，靠近左右两炉的颜色更深。
    for(let j=0;j<2;j++)for(let i=0;i<=12;i++){
      const a=-3.087+i*.514-.239*j,b=min(3.109,a+.505),l=max(-3.089,a);
      if(b<=l)continue;
      const h=8.052+j*.613,flue=.386*cos((l+b)*1.282+PI),worn=random(j-6,i+3);
      const dye=mix('#733e33','#c57850',.331+.14*worn-.261*flue);
      const A=f(l,y+.187,h+.026*worn),B=f(b,y+.187,h+.011),D=f(l+.019,y+.194,h+.575),E=f(b-.021,y+.194,h+.589-.049*worn);
      m.quad(A,B,E,D,dye,M.flat);
      m.quad(D,E,f(b-.022,y+.167,h+.598),f(l+.02,y+.167,h+.587),mix(dye,warm,.366),M.flat);
    }
    // 窑拱按每块楔砖的实际内外半径包到里侧，灰烬落在刮灰槽下沿。
    for(const k of [-1,1]){
      const x=2.344*k;
      const arch=(i,h,depth)=>f(x+(.539+.146*h)*cos(PI*i/9),y+depth,6.682+(1.342+.356*h)*sin(PI*i/9));
      for(let j=0;j<9;j++){
        const a=j+.047,b=j+.953,z=j===4?1.174:.965+random(j,k)*.071;
        const dr=.346+.022*random(j+2,k),c=mix(clay,warm,.314+.341*random(j,k+3));
        const A=arch(a,.014,dr),B=arch(b,.008,dr),D=arch(a,z,dr),E=arch(b,z,dr);
        m.quad(arch(a,0,.21),A,B,arch(b,0,.21),mix(soot,c,.224),M.flat);
        m.quad(A,D,E,B,c,M.stone);
        m.quad(D,arch(a,z,.29),arch(b,z,.29),E,mix(c,warm,.53),M.flat);
        m.quad(arch(a,0,.328),arch(a,z,.328),D,A,mix(c,soot,.489),M.flat);
        m.quad(arch(b,z,.328),arch(b,0,.328),B,E,mix(c,soot,.534),M.flat);
        m.tri(arch(a+.09,.031,dr+.006),arch(b-.11,.041,dr+.006),arch(a+.196,.282,dr+.006),mix(c,soot,.509),M.flat);
      }
      for(const side of [-1,1]){
        const u=x+.611*side;
        for(let j=0;j<3;j++){
          const h=4.906+j*.586;
          box(m,f,u-.073,y+.279,h,u+.073,y+.353,h+.561,mix(warm,'#8b4935',random(j*2+side,k)*.722),M.stone);
        }
        box(m,f,u-.098,y+.299,6.544,u+.093,y+.384,6.706,'#804735',M.stone);
        for(const h of [5.501,6.86,7.018]){
          const X=x+side*(h>7?.315:.416),V=y+(h>7?.418:.337);
          disc(m,f,X,V,h,.023,.056,BRASS,M.metal,7);
        }
      }
      for(let i=0;i<12;i++){
        const u=x+(random(i,k)-.5)*1.024,v=y+.292+.066*random(i+4,k),R=.011+.019*random(i,k+11);
        const A=f(u-R,v,4.892),B=f(u,v+.832*R,4.892),C=f(u+R,v-R,4.892),D=f(u,v,4.898+.86*R);
        const ash=i%3?'#68473c':'#927766';
        m.tri(B,A,D,ash,M.flat);m.tri(C,B,D,ash,M.flat);m.tri(A,C,D,ash,M.flat);
      }
    }
    // 抹灰墙上留下旧孔和修补过的烟道压缝，保留窗光与挂铲的轮廓。
    for(let j=0;j<3;j++){
      const X=1.332+j*.708;
      for(let k=0;k<4;k++){
        const b=9.619+.554*k,a=X+.036*random(j,k),d=X+.669;
        quad(m,f,a,y+.307,b,d,y+.307,b+.503,mix('#9e5e46','#c98562',.14+.69*random(j+3,k+2)),M.flat);
      }
    }
  }
  function breadCounter(m,s){
    const {pt:f,w,d}=s;
    const x=-1.535;
    roundBox(m,f,x,-.644,4.305,.973,.519,.166,.092,mix(WALNUT,wood[1],.69),M.plank);
    for(const u of [x-.943,x+.943])for(const y of [-1.113,-.156])
      spire(m,f,u,y,4.457,6.869,.037,.036,FORGE,M.metal,5);
    // 下面一层为实心托盘。顶部铁框中嵌一整张玻璃，从近处俯看也能辨认面包和麦纹。
    box(m,f,x-.976,-1.138,5.413,x+.973,-.148,5.481,'#655146',M.plank);
    for(const y of [-1.108,-.174])box(m,f,x-.976,y-.033,6.706,x+.973,y+.033,6.799,FORGE,M.metal);
    for(const u of [x-.943,x+.94])box(m,f,u-.033,-1.079,6.706,u+.033,-.206,6.799,FORGE,M.metal);
    patch(m,f,x-.912,-1.077,x+.908,-.204,6.771,GLASS,M.glass);
    quad(m,f,x-.943,-.142,4.428,x+.943,-.142,6.723,GLASS,M.glass);
    for(const u of [x-.945,x+.945])quad(m,f,u,-1.115,4.47,u,-.151,6.72,'#94bec6',M.glass);
    for(const h of [4.473,5.482]){
      patch(m,f,x-.897,-1.097,x+.895,-.185,h,'#ebca96',M.plank);
      box(m,f,x-.897,-.198,h,x+.895,-.174,h+.075,OLD_TIN,M.metal);
    }
    // 左侧风干木架上是三只烤盘，临窗的另一面用于整形和醒面。两只玻璃托盘只摆在售品。
    for(let j=0;j<3;j++){
      const v=rackY(s,j,3,.556),u=-w+.706;
      box(m,f,u-.379,v-.402,5.784,u+.378,v+.42,5.892,SLATE,M.metal);
      if(j===1)continue;
      for(const k of [-1,1])pastry(m,f,u+k*.116,v+k*.237,5.892,j===2?2:0);
    }
    const c=(w+1.066)*.5,cy=d-1.071;
    shelfJoinery(m,s);pantryLinen(m,s,c);
    for(let j=0;j<4;j++){
      const a=-c+(j%2-.5)*.867,b=d-.754-ir(j/2)*.899,h=2.951+ir(j/2)*.65;
      // 瓷碟的足圈实落在橱窗两层台面上，细色釉止于卷边，食物接触碟心。
      turn(m,f,a,b,h,[[0,.154],[.02,.168],[.05,.247],[.111,.279],[.122,.273],[.09,.241],[.056,.204]],
        k=>k===3?'#74928d':k===4?'#eed6ad':k<3?'#cab698':'#f1dfbf',M.plaster,14);
      pastry(m,f,a,b,h+.056,j===3?5:j%2?2:0);
    }
    // 右手窗台是留有一块粗面饼的和面槽与擀面杖，外侧留给盛粉的小碗。
    const h=3.628,g=frame(f,c,cy,h,-.091);
    kneadBoard(m,g);proofStand(m,f,c,cy);
  }
  function flowerCounter(m,s){
    const {pt:f,w,d}=s;
    // 切花插在盛水的束口釉瓶中，空货时也能看到瓶口和水面。
    turn(m,f,-2.052,-.686,4.30,[[0,.216],[.086,.246],[.776,.311],[1.019,.219],[1.126,.222],
      [1.148,.251],[1.226,.252],[1.252,.208],[1.019,.194]],
      k=>k<3?'#487d79':k===4?OXIDE:'#84b4a6',M.plaster,14);
    spire(m,f,-2.052,-.686,5.296,5.326,.184,.194,'#76b1b0',M.glass,7);
    const q=-1.138;
    turn(m,f,q,-.58,4.30,[[0,.229],[.059,.279],[.791,.266],[.894,.218],[.921,.196],[.816,.183]],TEAL,M.metal,12);
    spire(m,f,q,-.58,5.105,5.121,.178,.183,'#36787d',M.flat,7);
    // 将壶嘴略转向窗外，正对来客时不和花匠示意的右手叠在一起。
    tube(m,f,[q+.174,-.453,4.597],[q+.338,-.197,5.275],.107,.044,TEAL);
    tube(m,f,[q+.32,-.219,5.218],[q+.365,-.168,5.383],.046,.102,OLD_TIN);
    strip(m,f,[[q-.239,-.593,5.005],[q-.429,-.614,4.989],[q-.46,-.601,4.667],[q-.228,-.585,4.513]],.035,OLD_TIN);
  }
  function craftCounter(m,s){
    const {pt:f,w,d}=s,cloth=['#51687a','#9c5644','#687655','#d6b779','#8c94a3'];
    const x=-1.526,y=-.664;
    // 梭织架。经线穿过木梳，靛蓝色布面随纬线回折，半支线梭停在横梁上。
    for(const k of [-1,1]){
      const u=x+.778*k;
      box(m,f,u-.079,y-.306,4.3,u+.078,y+.343,4.451,WALNUT,M.plank);
      tube(m,f,[u,y+.161,4.365],[u,y-.194,6.812],.061,.059,wood[3],M.plank,6);
      tube(m,f,[u,y-.311,4.356],[u,y+.062,5.196],.047,.047,WALNUT,M.plank,5);
    }
    for(const [v,z] of [[.139,4.584],[-.154,6.646],[.043,5.361]]){
      tube(m,f,[x-.887,y+v,z],[x+.887,y+v,z],.079,.082,WALNUT,M.plank,7);
      for(const k of [-1,1])disc(m,f,x+k*.779,y+v+.082,z,.043,.106,BRASS,M.metal,6);
    }
    const p=(j,h,v=0)=>f(x+(j-11)*.061,y+.224-.29*h+v,4.61+1.979*h);
    for(let j=0;j<22;j++){
      m.quad(p(j,.325),p(j+.253,.325),p(j+.253,1),p(j,1),j%3?SAND:IVORY,M.cloth);
      for(let k=0;k<6;k++){
        const c=k===4?cloth[1]:k===2&&j%4<2||k===1||k===3?cloth[3]:cloth[0];
        const a=k*.055,b=a+.054;
        m.quad(p(j,a,.021),p(j+1,a,.021),p(j+1,b,.021),p(j,b,.021),c,M.cloth);
      }
    }
    tube(m,f,[x-.364,y+.281,5.279],[x+.159,y+.319,5.427],.066,.026,BRASS,M.plank,6);
    spool(m,f,x+.896,y+.481,4.301,cloth[1],.084,.411);
    for(const side of [-1,1]){
      const u=side*(w-.706);
      if(side<0){
        for(let j=0;j<7;j++){
          const v=rackY(s,j,7,.269);
          if(j>=3&&j%2)spool(m,f,u,v,3.01,cloth[j%5],.212,1.204);
          if(j>3)continue;
          const c=mix(PEARL,WALNUT,.227+j/7);
          box(m,f,u-.35,v-.23,5.784,u+.353,v+.234,6.686,c,M.plank);
          box(m,f,u+.351,v-.068,6.241,u+.421,v+.062,6.421,BRASS,M.metal);
          quad(m,f,u+.355,v-.197,5.923,u+.355,v+.194,6.009,BRASS,M.metal);
        }
      }else{
        // 老木尺跟着折叠板走。一端压着样布，板下斜撑避开绕台人的膝盖。
        const x=w-.434;
        box(m,f,x-.383,-2.413,3.342,x+.37,1.383,3.581,WALNUT,M.plank,'#b99369');
        for(const v of [-2.157,.951])timber(m,f,x+.326,v,1.667,x-.267,v,3.346,.103,.147,wood[3]);
        for(let j=0;j<3;j++){
          const v=-1.981+j*.434;
          box(m,f,x-.311,v-.163,3.581,x+.285,v+.164,3.916,cloth[(j+2)%5],M.cloth);
          box(m,f,x-.314,v-.177,3.916,x+.284,v+.173,4.241,cloth[(j+1)%5],M.cloth);
          quad(m,f,x-.318,v-.041,3.588,x-.318,v+.039,4.248,PEARL,M.cloth);
        }
        tube(m,f,[x-.258,-.424,4.011],[x+.251,-.424,4.011],.177,.177,cloth[0],M.cloth,10);
        patch(m,f,x-.251,-.429,x+.247,.909,3.593,cloth[0],M.cloth);
        for(const k of [0,1])patch(m,f,x-.248,.728+k*.059,x+.242,.757+k*.059,3.604,SAND,M.cloth);
        for(let j=0;j<14;j++){
          const v=-.519+.128*j;
          patch(m,f,x-.378,v,x-(j%4?.326:.282),v+.011,3.591,SLATE);
        }
      }
      // 样布立在后排高台，木板和玻璃放到看得见货量的前排。束带随布面起伏。
      const u0=(w+1.051)*.5*side;
      for(let j=0;j<4;j++){
        const xx=u0+(j-1.5)*.435,z=3.591,yy=d-1.668;
        const c=cloth[(j+(side===1?0:2))%5];
        const h=1.518+.631*random(j,side);
        turn(m,f,xx,yy,z,[[0,.184],[.327,.186],[.482,.186],[h-.081,.182],[h,.176],
          [h,.087],[h-.204,.083]],k=>k===1?SAND:k===4?IVORY:k===5?WALNUT:c,M.cloth,9);
        quad(m,f,xx-.067,yy+.192,z+.635,xx+.067,yy+.192,z+.893,PEARL,M.flat);
        quad(m,f,xx-.046,yy+.196,z+.754,xx+.036,yy+.196,z+.813,mix(c,DARK,.34),M.flat);
      }
    }
  }
  function harbourCounter(m,s){
    const {pt:f,w,d}=s;
    chartDrawers(m,f,-w+1.24+.139,-.524-.076,-1,true);
    chartDrawers(m,f,.156+.076,1.804-.179*.77,1,true);
    // 周转箱与浮漂分两架，靠近柜台能辨认透明活饵缸。
    const x=-1.632;
    box(m,f,x-.701,-1.168,4.30,x+.7,-.184,4.517,WALNUT,M.plank);
    for(const u of [x-.679,x+.679])for(const t of [-1.129,-.207])
      box(m,f,u-.027,t-.031,4.491,u+.026,t+.031,5.923,WALNUT,M.plank);
    box(m,f,x-.671,-1.137,4.515,x+.676,-.213,5.892,'#668f92',M.glass);
    // 留出俯视活饵的开口。背部滴水槽接到左侧的铜管，气泡从石缝冒出。
    box(m,f,x-.712,-1.162,5.874,x+.714,-.969,6.064,TEAL,M.metal);
    box(m,f,x-.712,-.234,5.874,x+.714,-.184,5.956,TEAL,M.metal);
    for(const side of [-1,1]){
      const u=x+.686*side;
      box(m,f,u-.026,-.969,5.874,u+.026,-.233,5.956,TEAL,M.metal);
    }
    tube(m,f,[x-.548,-1.04,4.547],[x-.548,-1.04,5.935],.023,.021,STEEL,M.metal);
    tube(m,f,[x-.549,-1.04,4.582],[x-.461,-.99,4.582],.022,.021,STEEL,M.metal);
    oval(m,f,x-.475,-.987,4.598,.051,.046,.102,STEEL,M.metal,6,3);
    patch(m,f,x-.659,-1.119,x+.661,-.229,4.528,'#668481',M.stone);
    for(let j=0;j<19;j++){
      const row=ir(j/7),col=j%7;
      const u=x-.53+col*.171+random(j,27)*.047,v=-.336-.203*row+.073*(random(j,139)-.5);
      if(u<x-.431&&v<-.851)continue;
      const w=.048+random(j,32)*.049,d=.043+random(j,54)*.047,h=.049+random(j,71)*.033;
      const rock=['#769c99','#dac39e','#66828b','#9faca8','#a97454'][ir(random(j,46)*5)];
      oval(m,f,u,v,4.517+h,w,d,h,rock,M.stone,6,3);
    }
    for(let k=0;k<8;k++){
      const u=x-.593+1.181*random(k,28),v=-.473-.199*(k%3);
      oval(m,f,u,v,4.551,.029,.032,.036,k%2?'#dcd7b5':'#7c948e',M.stone,5,2);
    }
    for(const side of [-1,1]){
      const u=x+.562*side,y=-.735;
      for(let j=0;j<8;j++)leaflet(m,f(u,y,4.588),j*2.398,.099,.041,.447+.097*j,j%2?'#89ac61':'#589a69',.56,.462);
    }
    for(const u of [x-.678,x+.679])spire(m,f,u,-.217,4.457,5.917,.033,.027,OXIDE,M.metal,6);
    const u=-w+.706;
    for(let j=0;j<5;j++){
      const v=rackY(s,j,5,.367);
      kit(m,f,u,v,3.01,j,true);
      spire(m,f,u,v,5.784,6.034,.206,.247,'#d0a877',M.plank,6);
      spire(m,f,u,v,6.002,6.842,.037,.038,STEEL,M.metal,5);
      oval(m,f,u,v,6.844,.108,.107,.348,j%2?'#ad5e44':'#c59449',M.flat,7,3);
      spire(m,f,u,v,7.169,7.457,.036,.028,PEARL,M.metal,5);
    }
    // 一侧窗下是待提走的包裹，另一侧是包铜弧盖船箱。竿尾搁在后墙吊架里。
    const cx=(w+1.066)*.5;
    for(let j=0;j<3;j++){
      const r=j===2?.076:j*.834-.418;
      parcel(m,f,-cx+r,d-.859,2.772+(j===2?.956:0),.377,.354,j===2?.728:.956,j+2);
    }
    const g=frame(f,cx+.18,d-1.054,.046,-.136),oak=wood[4];
    box(m,g,-.744,-.482,0,.744,.482,2.406,'#84644c',M.plank);
    for(let j=0;j<8;j++){
      const arc=(k,x,h=0)=>g(x,(.479+h)*cos(PI*k/8),2.405+(1.01+2.45*h)*sin(PI*k/8));
      m.quad(arc(j,-.746),arc(j,.746),arc(j+1,.746),arc(j+1,-.746),j%2?'#986e4b':'#90684b',M.plank);
      for(const k of [-1,1]){
        m.tri(g(.746*k,0,2.401),arc(j,.746*k),arc(j+1,.746*k),oak,M.plank);
        const t=.478*k;
        m.quad(arc(j,t-.047,.018),arc(j,t+.047,.018),arc(j+1,t+.047,.018),arc(j+1,t-.047,.018),OXIDE,M.metal);
      }
    }
    for(const side of [-1,1]){
      const t=.479*side;
      box(m,g,t-.049,-.503,.089,t+.049,.503,2.419,OXIDE,M.metal);
    }
    box(m,g,-.117,-.531,1.841,.119,-.479,2.549,PIVOT,M.metal);
    const ux=-w+1.497;
    for(const h of [2.211,7.191])box(m,f,ux-.576,-d+.169,h,ux+.572,-d+.604,h+.158,oak,M.plank);
    for(let i0=0;i0<3;i0++){
      const x0=ux+(i0-1)*.238;
      tube(m,f,[x0,-d+.553,2.356],[x0-.161,-d+.502,9.575],.034,.012,DARK,M.metal,5);
      tube(m,f,[x0,-d+.553,2.357],[x0-.038,-d+.541,3.956],.059,.048,WALNUT,M.plank,5);
      disc(m,f,x0-.044,-d+.642,4.134,.126,.291,STEEL,M.metal,8);
    }
  }
  // 市民阅图时先认地址再认屋形。沙盘上的铜牌按地块取位，围墙、作坊折顶、
  // 瓦塔和玻璃气楼取自同一份真实门牌。上层小件离近后与文书一起提取。
  function reliefHouse(m,t,b,j,k,z){
    const h=PP.QUARTER?.find(b.id),w=b.w*.862*k,d=b.d*.854*k;
    const top=z+(h?h.top*.0128:b.id==='civic'?.306:.218),peak=top+(h?h.rise*.0177:.175);
    const B=h?.bias*k||0,c=tiles[j]||h?.tile||'#946748',stone=h?.lime||PEARL,roof=M.plank;
    const hip=['courtyard','glen','cistern','stone'].includes(b.id);
    const capX=b.id==='courtyard'?.061:b.id==='glen'?.037:.021,capY=b.id==='stone'?.048:b.id==='cistern'?.031:.008;
    // 四道墙的下缘埋入地形，瓦内的重复顶板和隐藏底板不绘制。
    for(const a of [-1,1]){
      quad(m,t,-w,a*d,.004,w,a*d,top,stone,M.plaster);
      quad(m,t,w*a,-d,.004,w*a,d,top,mix(stone,DARK,.124),M.plaster);
      const X=w+.012,Y=d+.009;
      if(hip){
        m.quad(t(a*X,-Y,top),t(a*X,Y,top),t(B+a*capX,capY,peak),t(B+a*capX,-capY,peak),c,roof);
        m.quad(t(-X,Y*a,top),t(X,Y*a,top),t(B+capX,a*capY,peak),t(B-capX,a*capY,peak),mix(c,BRASS,.126),roof);
      }else if(b.id==='sheaf'||b.id==='garden'||b.id==='bakery'){
        const h=top+(peak-top)*.728,bend=(a*X+B)*.5;
        m.quad(t(a*X,-Y,top),t(a*X,Y,top),t(bend,Y,h),t(bend,-Y,h),c,roof);
        m.quad(t(bend,-Y,h),t(bend,Y,h),t(B,Y,peak),t(B,-Y,peak),b.id==='garden'?'#95b7af':mix(c,BRASS,.09),roof);
        m.quad(t(-w,a*d,top),t(w,a*d,top),t((w+B)*.5,a*d,h),t((-w+B)*.5,a*d,h),stone,M.plaster);
        m.tri(t((-w+B)*.5,a*d,h),t((w+B)*.5,a*d,h),t(B,a*d,peak),stone,M.plaster);
      }else{
        const tile=b.id==='glazier'&&a>0?'#91ada6':c;
        m.quad(t(X*a,-Y,top),t(X*a,Y,top),t(B,Y,peak),t(B,-Y,peak),tile,roof);
        m.tri(t(-w,a*d,top),t(w,a*d,top),t(B,a*d,peak),stone,M.plaster);
      }
    }
    if(hip)patch(m,t,B-capX,-capY,B+capX,capY,peak,c,roof);
    if(['civic','bakery','pier','ringer','quay','cistern'].includes(b.id)){
      const big=b.id==='civic',p=b.id==='cistern',lamp=b.id==='quay';
      const r=big?.044:p?.022:.032,x=p?B:lamp?w*.58:-w*.421,y=p?0:-d*.444;
      const cap=peak+(big?.232:p?.048:lamp?.076:.153),end=cap+(big?.181:p?.064:.112);
      for(let n=0;n<6;n++){
        const v=(j,R,H)=>t(x+R*cos(TAU*j/6),y+R*sin(TAU*j/6),H);
        m.quad(v(n,r,top+.006),v(n+1,r,top+.006),v(n+1,r,cap),v(n,r,cap),p?'#98b4ab':PEARL,M.plaster);
        m.tri(v(n,r+.013,cap),v(n+1,r+.013,cap),t(x,y,end),lamp||p?'#567871':c,roof);
      }
    }
    if(b.id==='potter'||b.id==='stone')box(m,t,B-.018,-d*.672,peak-.018,B+.018,d*.681,peak+.063,c,M.plank);
  }
  // 沙盘摊在东窗下，地图、道路和溪流都沿着同一张 22×18 三角网落地。
  // 采用实际细分的对角线取高，避免路面穿过小山、桥头断在海里。
  function routePins(m,s){
    const {w,d,pt:f}=s,k=.031,x=(w+1.12)*.5,y=d-1.548,z=3.867;
    const plate=frame(f,x,y,z),sample=new Map();
    const height=(u,v)=>{
      const i=u*257+v;
      if(!sample.has(i))sample.set(i,max(0,min(25,C.floor(u,v)))*.015);
      return sample.get(i);
    };
    const elevation=(u,v)=>{
      const a=ir((u+21)*.25)*4-21,b=ir((v+17)*.25)*4-17;
      const h=height(a,b),r=(u-a)*.25,t=(v-b)*.25,H=height(a+4,b+4);
      return r>t?h*(1-r)+height(a+4,b)*(r-t)+H*t:h*(1-t)+height(a,b+4)*(t-r)+H*r;
    };
    function mark(pts,width,tone,off){
      for(let j=1;j<pts.length;j++){
        const [u,v]=pts[j-1],[U,V]=pts[j];
        if(min(u,U)<-20.16||max(u,U)>66||min(v,V)<-16||max(v,V)>54.12)continue;
        const len=hypot(U-u,V-v);
        if(len<.04)continue;
        const n=Math.ceil(len/2.46),dx=(V-v)/len*width,dy=(u-U)/len*width;
        const line=(i,side)=>{
          const a=u+(U-u)*i/n+dx*side,b=v+(V-v)*i/n+dy*side;
          return plate((a-23)*k,(b-19)*k,elevation(a,b)+off);
        };
        for(let a=0;a<n;a++)m.quad(line(a,-1),line(a,1),line(a+1,1),line(a+1,-1),tone,M.flat);
      }
    }
    for(const [j,pts] of C.lanes.entries())mark(pts,j<5?.438:.281,j<6?'#c9a969':'#d7bf89',.014);
    const stream=[];
    for(let u=-19.8;u<=27;u+=1.172)stream.push([u,C.creekY(u)]);
    mark(stream,.906,'#58898d',.023);
    for(const b of C.bridges)mark([b.a,b.b],.819,'#e5ca9f',.041);
    // 门孔、檐窗和少量橄榄树的小铜钉，贴在实际门牌上。
    for(const b of C.homes){
      const t=frame(plate,(b.cx-23)*k,(b.cy-19)*k,0,Math.atan2(-b.dx,b.dy));
      const R=b.w*.862*k,Y=b.d*.854*k+.001;
      const h=max(0,min(25,C.floor(b.cx,b.cy)))*.015;
      const hue=b.id==='civic'?'#754f39':'#6b5449';
      quad(m,t,-.021,Y,h,.021,Y,h+.105,hue,M.plank);
      for(const r of [-1,1]){
        quad(m,t,r*R*.517-.009,Y,h+.069,r*R*.517+.009,Y,h+.121,TEAL,M.flat);
        m.tri(t(.021*r,Y,h+.095),t(0,Y,h+.138),t(0,Y,h+.086),hue,M.plank);
      }
    }
    for(const [j,xy] of grove.entries()){
      const [u,v]=xy;
      if(u<-20||u>66||v<-16||v>54)continue;
      const h=elevation(u,v),r=.028+.011*random(u,j);
      const root=(u-23)*k,side=(v-19)*k;
      spire(m,plate,root,side,h-.012,h+.121,r,.016,j%3?'#577251':'#72885a',M.plank,5);
    }
    for(const j of [-1,1]){
      quad(m,plate,-1.363,1.173*j,-.173,1.363,1.173*j,-.121,BRASS,M.metal);
      for(const v of [-1,1]){
        const a=j*1.356,b=v*1.111;
        spire(m,plate,a,b,-.033,.058,.034,.032,BRASS,M.metal,6);
      }
    }
    // 案座是藏航图的两扇柜门。细包边、锁座和提环都在原有实体外表。
    for(const side of [-1,1]){
      const v=side*.482;
      quad(m,plate,-1.344,v-.431,-3.315,-1.344,v+.431,-.772,'#556f6a',M.plank);
      for(const k of [-1,1])quad(m,plate,-1.347,v+.409*k,-3.314,-1.347,v+.441*k,-.762,wood[5],M.plank);
      for(const a of [-3.31,-.905])quad(m,plate,-1.347,v-.441,a,-1.347,v+.438,a+.136,wood[5],M.plank);
      const g=frame(plate,-1.354,side*.187,-1.699,PI*.5);
      disc(m,g,0,.009,0,.069,.172,BRASS,M.metal,8);
      const handle=t=>g(.063*cos(t),.019+.028*abs(sin(t)),-.104+.157*sin(t));
      for(let j=0;j<8;j++)m.stem(handle(j*PI*.25),handle((j+1)*PI*.25),.012,.012,SAND,M.metal,4);
    }
  }
  // 海图的方位和门前的朝向互相校准。带长尾的一臂朝世界北。
  function compassRose(m,s){
    const {pt:f,d,dx,dy}=s,y=(d+.317)*.5;
    const north=Math.atan2(-dy,dx);
    const p=(i,r,h=.084)=>{
      const a=north+i*TAU/16;
      return f(cos(a)*r,y+sin(a)*r,h);
    };
    for(let j=0;j<16;j++){
      m.quad(p(j,.853),p(j+1,.853),p(j+1,.896),p(j,.896),j%2?SAND:'#a77748',M.cloth);
      m.quad(p(j,.609),p(j+1,.609),p(j+1,.631),p(j,.631),'#aa8963',M.cloth);
      if(j%2)continue;
      const h=j===0?1.022:j%4?.561:.812;
      m.tri(p(j,h,.089),p(j-1,.236,.089),p(j,0,.089),j===0?'#af6246':'#bb9365',M.cloth);
      m.tri(p(j,h,.089),p(j+1,.236,.089),p(j,0,.089),j===0?'#e3b27e':'#cfc1a4',M.cloth);
      m.tri(p(j+1,.716),p(j+.901,.789),p(j+1.099,.789),SAND,M.cloth);
    }
  }
  function chartRoom(m,o){
    const s=sites[5],p=o.player;
    if(!p||hypot(s.cx-p.u,s.cy-p.v)>16.5)return;
    PP.g3.detail(m,'loggia-engraving',g=>{
      routePins(g,s);compassRose(g,s);
      const {w,pt:f}=s,x=w-.706;
      // 书脊的压金道、书签与纸边，按每一本账簿的实际厚度和高度排。
      for(let j=0;j<17;j++){
        const y=rackY(s,j,17,.34);
        for(const z of j%5>1?[3.01,5.784]:[3.01]){
          const h=.874+.469*random(y,j),X=x-.221;
          for(const height of [.123,h-.104])quad(g,f,X,y-.074,z+height,X,y+.077,z+height+.042,BRASS,M.metal);
          if(j%3)quad(g,f,X-.003,y-.041,z+h*.491,X-.003,y+.038,z+h*.521,SLATE);
          if(j%4===1){
            const A=f(x-.112,y,z+h+.007),B=f(x-.226,y,z+h+.007);
            g.quad(A,B,f(x-.226,y+.031,z+h+.007),f(x-.112,y+.031,z+h+.007),'#863f34',M.cloth);
            g.quad(B,f(x-.227,y-.015,z+h-.315),f(x-.227,y+.019,z+h-.278),f(x-.226,y+.031,z+h+.007),'#863f34',M.cloth);
          }
        }
      }
    },s.pk);
  }
  // 同一座维洛拉。山坡、海口、桥和十六户房屋按地块的朝向与高度缩小，四周留一圈木边。
  function townRelief(m,s){
    const f=s.pt,x=(s.w+1.12)*.5,y=s.d-1.548,z=3.867,k=.031;
    const g=(u,v,h=0)=>f(x+(u-23)*k,y+(v-19)*k,z+h);
    const h=(u,v)=>max(0,min(25,C.floor(u,v)))*.015;
    deskSlab(m,f,x-1.435,x+1.435,y-1.183,y+1.183,z-.263,.258,.087,wood[5],'#7c9d9a',M.plank);
    // 坐标范围 -21..67、-17..55。临水地面退成低饱和青色，脊线描浅一点。
    const point=(u,v)=>g(u,v,h(u,v));
    for(let j=0;j<22;j++)for(let a=0;a<18;a++){
      const u=j*4-21,v=a*4-17,t=h(u+2,v+2);
      const color=t<.01?'#6c9896':t<.059?'#b3b58d':mix('#8b9e75','#c8c198',t*1.56);
      m.quad(point(u,v),point(u+4,v),point(u+4,v+4),point(u,v+4),color,M.flat);
      const edge=(u,v,x,y)=>m.quad(g(u,v,-.009),g(x,y,-.009),point(x,y),point(u,v),mix(color,wood[5],.172),M.flat);
      if(!j)edge(u,v+4,u,v);
      if(j===21)edge(u+4,v,u+4,v+4);
      if(!a)edge(u,v,u+4,v);
      if(a===17)edge(u+4,v+4,u,v+4);
    }
    for(const b of C.bridges){
      const p=a=>g(a[0],a[1],max(.039,a[2]*.015)+.018);
      m.stem(p(b.a),p(b.b),.031,.031,PEARL,M.stone,4);
    }
    for(const [j,b] of C.homes.entries()){
      const u=b.cx,v=b.cy,t=frame(f,x+(u-23)*k,y+(v-19)*k,z,Math.atan2(-b.dx,b.dy));
      reliefHouse(m,t,b,j,k,h(u,v));
    }
  }
  function civicCounter(m,s){
    const {pt:f,w,d}=s,x=w-.706;
    // 档案只占东窗一面，邻窗可展开卷宗。另一侧是能从柜台绕过去的阅览案。
    for(let j=0;j<17;j++){
      const v=rackY(s,j,17,.34);
      book(m,f,x,v,3.01,j,true);
      if(j%5===0)kit(m,f,x,v,5.784,j,false);
      else if(j%5>1)book(m,f,x,v,5.784,j);
    }
    const g=frame(f,-(w+1.309)*.5,d-.982,3.35,-.039);
    box(m,g,-1.026,-.681,0,1.027,.573,.048,mix(TEAL,DARK,.227),M.cloth);
    patch(m,g,-.411,-.462,.689,.357,.054,PEARL,M.flat);
    for(let j=0;j<8;j++)patch(m,g,-.299,-.419+.091*j,.273+.274*random(j,8),-.383+.091*j,.062,SLATE);
    spire(m,g,.486,.226,.065,.133,.086,.082,'#934e3e',M.flat,8);
    for(let j=0;j<3;j++){
      const u=-.848+(j===2?.083:j*.17),z=j===2?.623:.259;
      tube(m,g,[u,-.464,z],[u-.066,.229,z],.084,.087,IVORY,M.cloth,8);
      tube(m,g,[u-.024,-.169,z],[u-.03,-.103,z],.091,.091,'#854839',M.cloth,8);
    }
    townRelief(m,s);
  }
  // 五家商铺各有实物陈列会随真实账本增减。没有进入城市时用满架做场景预览，
  // 绘制过程中只读物资数量，不创建账本，不触发生产、进货或结算。
  const stocked=[
    ...produce.map((id,kind)=>({id,shop:0,cap:12,put:(m,s,j)=>fruit(m,s,kind,j)})),
    {id:'freshmilk',shop:0,cap:12,put(m,s,j){
      const x=-s.w+.706+(j<6?-.195:.194);
      dairy(m,s.pt,x,rackY(s,5-j%6,6,.247),5.87);
    }},
    {id:'breadflour',shop:1,cap:12,put:flourBag},
    {id:'d_milkbread',shop:1,cap:12,put(m,s,j){
      pastry(m,s.pt,-1.535+((j%3)-1)*.576,j%6<3?-.868:-.427,j<6?4.473:5.482,1+(j%3)*3);
    }},
    {id:'tulip',shop:2,cap:9,put(m,s,j){
      const f=s.pt,x=-2.052,y=-.686,r=j===0?0:j%2?.382:.273;
      const a=j*2.399,dx=cos(a)*r,dy=sin(a)*r,h=6.862-.099*j+.269*random(j,472);
      const base=f(x+dx*.231,y+dy*.231,5.219),top=f(x+dx,y+dy,h);
      m.stem(base,top,.016,.012,'#4c854e',M.flat,5);
      const k=.231+.769*(5.787-5.219)/(h-5.219);
      const p=f(x+dx*k,y+dy*k,5.787);
      leaflet(m,p,a,.281,.076,.849,j%2?'#7ba559':'#589166',.72,.661);
      const c=['#dd7264','#f7ad71','#fff0ba','#e99090'][j%4];
      // 花冠外轮廓与内侧共用六片错落的花缘，中央保留暗部，俯望时可见花心。
      const petal=(r,z,rise=0)=>Array.from({length:12},(_,k)=>{
        const b=a+TAU*k/12,open=k%2,tip=open?sin(b)*.011:0;
        return f(x+dx+(r+tip)*cos(b),y+dy+(r+tip)*sin(b),h+z+open*rise);
      });
      const tints=[mix(c,'#93524f',.267),c,c,mix(c,IVORY,.41),mix(c,IVORY,.28),mix(c,'#773e34',.42)];
      loft(m,[petal(.034,0),petal(.106,.133),petal(.131,.342,.047),petal(.112,.466,.125),
        petal(.091,.453,.122),petal(.048,.278)],k=>tints[k],M.flat,true);
      spire(m,f,x+dx,y+dy,h+.254,h+.403,.034,.023,'#efba52',M.flat,5);
    }},
    {id:'kit_oak',shop:3,cap:18,put(m,s,j){
      const f=s.pt,x=-(s.w+1.066)*.5+(j%3-1)*.609,y=s.d-.768,z=2.941+ir(j/3)*.209;
      box(m,f,x-.271,y-.288,z,x+.272,y+.289,z+.209,j%2?'#a86e41':'#c69056',M.plank);
      quad(m,f,x-.109,y+.291,z+.032,x+.116,y+.291,z+.173,PEARL,M.flat);
      quad(m,f,x-.067,y+.296,z+.085,x+.068,y+.296,z+.122,WALNUT,M.flat);
    }},
    {id:'kit_glass',shop:3,cap:18,put(m,s,j){
      const f=s.pt,x=(s.w+1.066)*.5+(j%6-2.5)*.299,y=s.d-.786+(ir(j/6)-1)*.231;
      const color=['#86c4c1','#ddae76','#8cabc4'][j%3],z=2.941;
      turn(m,f,x,y,z,[[0,.073],[.086,.096],[.391,.101],[.583,.054],[.864,.056]],color,M.glass,7);
      spire(m,f,x,y,z+.834,z+.882,.064,.067,color,M.metal,7);
      spire(m,f,x,y,z+.74,z+.816,.061,.061,j%2?BRASS:TEAL,M.metal,7);
      spire(m,f,x,y,z+.012,z+.099,.089,.097,color,M.metal,7);
    }},
    {id:'kit_clay',shop:3,cap:18,put(m,s,j){
      const f=s.pt,x=-s.w+.706,y=rackY(s,2-j%3,7,.269),z=3.01+ir(j/3)*.346;
      roundBox(m,f,x,y,z,.318,.234,.346,.061,j%2?'#c67750':'#be805c',M.flat,1);
      quad(m,f,x+.321,y-.061,z+.043,x+.321,y+.061,z+.307,IVORY,M.cloth);
    }}
  ];
  function quantity(id,maxN){
    const amount=PP.G?.save?.econ?.metro?.stock?.[id];
    return Number.isFinite(amount)?max(0,min(maxN,ir(amount))):maxN;
  }
  // 同一店铺的陈列合并为一张带拾取号的索引网格。只在真实库存变化后重新制作。
  const rackModels=sites.map((s,i)=>{
    const goods=stocked.filter(row=>row.shop===i);
    return {s,goods,counts:new Uint8Array(goods.length),model:null};
  });
  // 柜台、展架、种植槽在远处仍有实体轮廓。秤盘、瓶子、织机、书册与
  // 细部商品分店缓存，仅在能辨认它们的距离提交。碰撞独立，始终走原三角面。
  const tabletop=[freshCounter,breadCounter,flowerCounter,craftCounter,harbourCounter,civicCounter];
  function counterDetails(m,s){
    m.pk(s.pk);
    tabletop[s.pk-7400](m,s);
    if(s.id==='garden')storeWing(m,s,-1,true);
    if(s.id==='bakery'||s.id==='garden'||s.id==='civic')storeWing(m,s,1,true);
    m.pk(0);
  }
  // 墙上航线、草药与缆绳的近景和街上的货架共用加载半径。实墙及门架始终保留。
  // 这里的固定件不属于交易面。每次落地和行走仍和原先一样经过实体检查。
  function wharfFittings(m,s,winter){
    if(s.id==='bakery'){
      bakeVault(m,s,true);bakeWear(m,s);
      const {pt:f,d,w}=s;
      for(const side of [-1,1]){
        const x=side*(w+1.17)*.5,g=frame(f,x,d+.426,0);
        for(const j of [-1,0,1]){
          const h=7.836+.414*random(j,side);
          wheat(m,g,j*.478,.053,h,.794+.279*random(j,side),true,true);
        }
        if(side>0)wheat(m,f,x+.321,d+.359,1.856,.992,false,true);
      }
    }
    if(s.id==='works')weavingLoft(m,s,true);
    if(s.id==='pier'||s.id==='market')wharfBox(m,s,true,winter);
    if(s.id==='market')dryingHerbs(m,s);
    if(s.id==='pier')chartAndLines(m,s);
  }
  function counterObjects(m,o){
    const q=o.player||o.viewer;
    for(const s of sites){
      if(q&&(q.u-s.cx)**2+(q.v-s.cy)**2>19.5**2)continue;
      if(!q)continue;
      PP.g3.detail(m,'metro-counter-'+s.pk,g=>counterDetails(g,s),s.pk);
      if(s.id==='pier'||s.id==='market'||s.id==='bakery'||s.id==='works'){
        const winter=!!o.snow||o.season==='winter';
        PP.g3.detail(m,'wharf-lining-'+s.id+(winter?'-ice':''),g=>wharfFittings(g,s,winter));
      }
    }
  }
  function displayStock(m,o){
    for(const slot of rackModels){
      const {s,goods,counts}=slot;
      if(!goods.length||o.player&&hypot(o.player.u-s.cx,o.player.v-s.cy)>16.5)continue;
      let changed=false;
      for(let i=0;i<goods.length;i++){
        const n=quantity(goods[i].id,goods[i].cap);
        if(n!==counts[i]){counts[i]=n;changed=true;}
      }
      if(changed){
        const mesh=new Mesh();
        for(let i=0;i<goods.length;i++)for(let j=0;j<counts[i];j++)goods[i].put(mesh,s,j);
        slot.model=mesh.m.length?bindParts({rack:mesh}):null;
      }
      if(slot.model)submitModel(m,slot.model,s.pk);
    }
  }

  // 议事厅共建的结果落在实际铺面上。每期只做一次网格，沿用原柜台拾取 ID。
  // 三个项目都放在窗台、墙柱或引航索上，入口、檐下与送货路不增加碰撞。
  const districtWork=[
    {id:'solar',s:sites[3],make:dryingRack},
    {id:'water',s:sites[2],make:rainVessel},
    {id:'ferry',s:sites[4],make:harbourFlag}
  ];
  function neighbourhood(m,o){
    const projects=PP.G?.save?.econ?.metro?.projects;
    if(!projects)return;
    for(const job of districtWork){
      const s=job.s,level=max(0,min(2,ir(projects[job.id]||0)));
      if(!level||o.player&&hypot(o.player.u-s.cx,o.player.v-s.cy)>24)continue;
      if(!job.mesh||job.level!==level){
        const g=new Mesh();
        for(let n=0;n<level;n++)job.make(g,s,n?1:-1);
        job.mesh=bindParts({district:g}); job.level=level;
      }
      submitModel(m,job.mesh,s.pk);
    }
  }
  function dryingRack(m,{pt:f,d},k){
    const x=k*2.758,y=d+.246,h=.231;
    for(const j of [-1,1]){
      const b=x+j*.824;
      box(m,f,b-.048,y-.157,h,b+.048,y+.142,h+1.42,WALNUT,M.plank);
      quad(m,f,b-.056,y+.15,h+1.163,b+.059,y+.15,h+1.261,BRASS,M.metal);
    }
    for(const z of [h,h+1.346])box(m,f,x-.917,y-.167,z,x+.917,y+.151,z+.104,wood[3],M.plank);
    for(let i=0;i<3;i++)for(let j=0;j<6;j++){
      const t=.037*random(i+k,j),u=x+(j-2.5)*.247+t-.018,h0=h+.29+.404*i;
      tube(m,f,[u,y-.109,h0],[u,y+.126+t,h0+.025],.119,.119,mix(WALNUT,SAND,j*.092),M.bark,7);
      disc(m,f,u,y+.134+t,h0+.025,.09,.217,mix('#c49151',PEARL,.15+.39*random(k+i,j)),M.plank,7);
      disc(m,f,u-.011,y+.137+t,h0+.039,.035,.082,'#ac784c',M.plank,6);
    }
    for(let j=0;j<7;j++){
      const l=x+(j-3.5)*.257;
      m.quad(f(l,y-.136,2.016),f(l+.25,y-.136,2.016),f(l+.25,y+.196,1.715),f(l,y+.196,1.715),
        j%2?'#b16d4b':'#c28c5e',M.plank);
    }
  }
  function rainVessel(m,{pt:f,d,w},k){
    const x=k*(w-.196),y=d+.126;
    turn(m,f,x,y,.147,[[0,.206],[.251,.281],[.87,.348],[1.431,.311],[1.816,.202],[1.951,.161],
      [2.006,.189],[1.953,.135],[1.839,.133]],j=>j===5||j===6?OXIDE:'#547572',M.plaster,12);
    for(const z of [.497,1.414])spire(m,f,x,y,z,z+.088,.339,.341,OXIDE,M.metal,12);
    spire(m,f,x,y,1.977,1.987,.132,.138,'#749d96',M.glass,12);
    tube(m,f,[x,y+.04,2.34],[x,y+.078,9.948],.041,.048,'#8a663d',M.metal,7);
    for(let i=0;i<4;i++)spire(m,f,x,y+.053,2.558+i*2.291,2.791+i*2.291,.056,.089,OXIDE,M.metal,8);
    tube(m,f,[x,y+.078,9.936],[k*(w+.389),d+.221,10.573],.068,.123,OXIDE,M.metal,7);
    tube(m,f,[x,y+.304,1.039],[x,y+.392,1.019],.046,.039,OXIDE,M.metal,6);
  }
  function harbourFlag(m,{pt:f,d},k){
    const x=k*2.753,y=d+1.417,z=12.741,col=k<0?'#9c513d':'#516475';
    const p=(t,v,q=0)=>f(x+.713*t,y+.041*sin(t*PI*4)+.091*v+q,z+t*.243*k-v*(2.015+.244*abs(t)));
    for(let i=0;i<10;i++){
      const a=i*.1-.5,b=a+.1;
      for(const [v,h,c] of [[0,.126,OLD_TIN],[.126,.828,col],[.828,.866,SAND],[.866,1,col]]){
        m.quad(p(a,v),p(b,v),p(b,h),p(a,h),mix(c,IVORY,.05+.054*sin(i)),M.cloth);
      }
    }
    m.tri(p(.009,.213,.107),p(.007,.638,.107),p(-.277,.677,.107),IVORY,M.cloth);
    m.tri(p(.063,.356,.107),p(.277,.657,.107),p(.059,.639,.107),SAND,M.cloth);
    m.quad(p(-.301,.701,.101),p(.327,.683,.101),p(.206,.762,.101),p(-.195,.768,.101),IVORY,M.cloth);
  }

  // 手记的采购单是一张夹在柜台上的小纸条。篮子旁的数字是这家店还缺的总份数。
  // 夹板在账本左侧，不占准星、店员和货架的位置，沿用同一柜台的交易入口。
  function shoppingClip(s,count){
    const m=new Mesh(),f=(x,y,z)=>s.pt(.426+x,-.437+y,4.301+z);
    roundBox(m,f,0,0,0,.261,.159,.088,.042,BRASS,M.metal,2);
    box(m,f,-.239,-.051,.081,.239,.028,1.011,'#704333',M.plank);
    quad(m,f,-.218,.033,.134,.218,.033,.973,'#fff3ce');
    quad(m,f,-.218,.036,.829,.218,.036,.977,'#d8783b');
    box(m,f,-.087,-.054,.861,.087,.06,1.021,BRASS,M.metal);
    disc(m,f,0,.065,.943,.014,.035,SLATE,M.metal,6);
    // 菜篮与提梁。
    const p=(x,z)=>f(x,.042,z);
    m.quad(p(-.178,.336),p(-.064,.336),p(-.034,.589),p(-.207,.589),TEAL,M.flat);
    strip(m,f,[[-.183,.044,.573],[-.143,.044,.716],[-.096,.044,.716],[-.059,.044,.573]],.009,TEAL,M.flat,4);
    for(const x of [-.148,-.107])quad(m,f,x,.047,.396,x+.015,.047,.533,IVORY);
    const text=String(min(99,count)),width=text.length===1?.124:.083;
    const marks=['012345','12','01643','01623','5612','05623','056234','012','0123456','012356'];
    const line=[[-1,1,1,1],[1,0,1,1],[1,-1,1,0],[-1,-1,1,-1],[-1,-1,-1,0],[-1,0,-1,1],[-1,0,1,0]];
    for(let j=0;j<text.length;j++){
      const x=.093+(j-(text.length-1)/2)*(width+.027)-(count>99?.023:0);
      for(const k of marks[text[j]]){
        const [a,b,c,d]=line[k];
        quad(m,f,x+a*width*.5-.011,.046,.514+b*.2-.023,x+c*width*.5+.011,.046,.514+d*.2+.023,DARK);
      }
    }
    if(count>99){
      quad(m,f,.165,.046,.626,.21,.046,.659,DARK);
      quad(m,f,.182,.046,.588,.194,.046,.694,DARK);
    }
    return bindParts({note:m});
  }
  const counterNotes=new Map();
  function shoppingNotes(m,o){
    if(!o.player||!PP.journal?.listForShop)return;
    const account=PP.G?.save?.econ,projects=account?.journal?.projects;
    if(!projects?.length)return;
    const {u,v}=o.player,now=performance.now(),seq=account?.metro?.seq;
    for(const s of sites){
      if(hypot(s.u-u,s.v-v)>8.25||s.id==='civic')continue;
      let note=counterNotes.get(s.pk);
      if(!note){note={n:0,last:-Infinity};counterNotes.set(s.pk,note);}
      // 换单与成交后立即重读。其余背包编辑仅在靠近柜台时低频查询。份数不变就复用原网格。
      if(now-note.last>=221||now<note.last||seq!==note.seq||projects!==note.projects){
        const need=PP.journal.listForShop(s.pk);
        let n=0;
        for(const item of need)if(Number.isSafeInteger(item.n)&&item.n>0)n+=item.n;
        if(n!==note.n){note.model=n?shoppingClip(s,n):null;note.n=n;}
        note.seq=seq;note.projects=projects;note.last=now;
      }
      if(note.model)submitModel(m,note.model,s.pk);
    }
  }

  function goods(m,s){
    const {w,d,pt:f,pk}=s,i=pk-7400,oak=wood[i],face=mix(lime[i],WALNUT,.412);
    m.pk(pk);
    // 橱窗里的在售品沿用原有分格。只有确实有两层货的窗台才保留高低两级。
    for(const side of [-1,1]){
      if(i===2||i===4&&side>0)continue;
      const model=i===5&&side>0,papers=i===5&&side<0,knead=i===1&&side>0,step=i===0||i===3||i===1&&!knead;
      const x=(w+(model?1.12:papers?1.309:1.066))*.5*side;
      const y=d-(model?1.548:papers?.982:knead?1.071:i===4?.862:1.185);
      const h=model?3.614:papers?3.35:knead?3.628:i===4?2.772:2.941;
      const width=model?1.398:papers?1.143:.987,deep=model?1.145:step?.894:i===4?.584:.766;
      if(i===3||model){
        box(m,f,x-width+.057,y-deep+.073,.027,x+width-.057,y+deep-.075,h-.197,mix(oak,palettes[i][0],.52),M.plank);
      }else{
        for(const k of [-1,1]){
          const u=x+k*(width-.19);
          for(const t of [-1,1]){
            const v=y+t*(deep-.149);
            box(m,f,u-.069,v-.074,.042,u+.073,v+.073,h-.146,oak,M.plank);
          }
          box(m,f,u-.064,y-deep+.126,.446,u+.061,y+deep-.123,.703,oak,M.plank);
        }
        box(m,f,x-width+.154,y-.083,.471,x+width-.157,y+.081,.752,oak,M.plank);
      }
      box(m,f,x-width,y-deep,h-.219,x+width,y+deep,h,oak,M.plank,face);
      if(step){
        box(m,f,x-.946,d-2.056,2.941,x+.946,d-1.242,3.591,mix(oak,face,.264),M.plank,face);
        for(const v of [d-.331,d-1.265]){
          const z=v>d-1?2.941:3.591;
          box(m,f,x-.939,v-.016,z,x+.937,v+.016,z+.087,WALNUT,M.plank);
        }
      }
    }
    if(i===2){raisedBeds(m,s);nursery(m,s,null,false);}
    m.pk(0);
  }

  // 三片鱼群只在各自的深水槽洄游，保留浅水上下岸、船底和桥桩之间的净空。
  const schools=[
    // 让鲭群绕过潮墙外伸的五道扶壁。潮沟末端仍与船头留出水道。
    ['mackerel',43.52,14.038,2.252,1.913,.38,5,20],
    // 涨到水面时也要避开暮星船艉与系缆柱之间的窄缝。
    ['mackerel',45.705,21.928,1.15,4.18,-.235,4,23],
    ['snapper',44.19,31.96,.74,2.94,.29,4,26]
  ];
  function fishPose(t,phase='day',season='summer'){
    const fish=[];
    for(let k=0;k<schools.length;k++){
      const [resident,x,y,rx,ry,pace,count,limit]=schools[k];
      const species=k===1&&season==='summer'?'puffer':resident;
      for(let j=0;j<count;j++){
        const a=pace*t+j*PI*2/count+.099*sin(.72*t+j*1.43)+k*1.13;
        const r=rx+(j%2?-.27:.21)+.094*sin(t*.811+j*1.95);
        const u=x+cos(a)*r,v=y+sin(a)*(ry+.15*cos(j*1.83));
        const z=-1.93-.304*j+.39*sin(t*.871+j*1.72)+.48*cos(t*.364+k*2.31);
        const yaw=Math.atan2(pace*ry*cos(a),-pace*r*sin(a));
        fish.push({u,v,z,yaw,species,limit,pitch:.075*cos(t*.871+j*1.72),phase:t*6.91+j*1.68});
      }
    }
    return PP.RIVER_LIFE.select('metro',fish,phase,season);
  }
  function shoal(m,o){
    const q=o.player;
    if(!PP.AQUA||q&&q.u<31.3)return;
    for(const p of fishPose(o.t??0,o.phase,o.season)){
      const dist=q?hypot(p.u-q.u,p.v-q.v):8;
      if(dist>10.73)continue;
      PP.AQUA.put(m,p.species,p.u,p.v,p.z,p.yaw,p.size,
        {pitch:p.pitch,lod:dist<3.24?1:0,phase:p.phase,wag:.164});
    }
  }
  // 维港是半月形的高悬内海。岩堰紧贴实测潮边，使湾底、礁台和潮面组成连续的岸。
  // 两道古流槽切穿石灰岩，船、鱼和游泳者仍走原湾道。落差目标也由航图检查核对。
  const outfalls=[[-.305,.029],[.337,.042]],seaDrop=water-PP.ISLE_ROOTS.waterline('metro');
  // 雾沫落点与成束的水帘共用衰落距离。取槽口中线和中等初速，
  // 各束的横飘与初速差保留在水花的范围内。
  const reach=(t,seed)=>1.707+t*(3.237+.437*seed);
  const breakers=outfalls.map(([a])=>{
    const r=C.radius(a)+reach(1,.5);
    return [24+r*cos(a),24+r*sin(a)];
  });
  function tideLip(m,shore){
    const start=m.w.length;
    const angle=p=>Math.atan2(p[1]-24,p[0]-24);
    const runs=[];
    for(const [a,b] of shore){
      const prev=runs.at(-1)?.at(-1);
      if(!prev||prev[0]!==a[0]||prev[1]!==a[1])runs.push([a]);
      runs.at(-1).push(b);
    }
    const join=(a,b,c,mat=M.rock)=>{
      const n=unitCross(a.p,b.p,a.p,c.p);
      m.triN(a.p,b.p,c.p,n,n,n,a.c,b.c,c.c,mat);
    };
    // 只收并石堰外层的短边。内唇的每一条边仍与实际水线一一对应，退潮后不会漏光。
    function column(p,i){
      const a=angle(p),c=cos(a),s=sin(a),depth=-p[2],edge=smooth(depth/.92);
      const groove=max(...outfalls.map(([v,w])=>smooth((w+.029-abs(a-v))/.029)));
      const split=sin(21*a+.472)+.538*cos(59*a)+.274*sin(137*a);
      const out=(1.141+.222*split+.367*random(i,43))*edge;
      const head=(.338+1.654*smooth(.267+.383*split)+.347*random(i,87))*(1-groove)*edge;
      const height=head-groove*.418;
      const foot=(d,z,col)=>({p:[p[0]+d*c,p[1]+d*s,z],c:rgb(col)});
      const ochre=mix('#ab946c','#97846b',.5+.49*sin(12*a));
      const sea=mix('#486472','#86998c',.45+.3*cos(4*a));
      const pale=mix(ochre,'#d3c8a4',.453+.316*random(i,98));
      const sun=mix(pale,'#708167',smooth((head-.49)*.811)*(.47+.242*random(i,2)));
      const mid=mix(sea,ochre,.26+.136*sin(i));
      const crest=.242+.374*random(i,8);
      const line=[
        foot(-.047*edge,depth?-.023:0,mid),
        foot(crest*out,height,sun),
        foot(.83*out,height*.762-.14*edge,ochre),
        foot(out,-edge*(.346+.54*random(i,18)),mid),
        foot(.793*out,-depth*.358-edge*.727,mix(mid,'#384749',.314)),
        foot(1.026*out,-depth*.594-edge*.766,sea),
        foot(-.135*edge,p[2]-.271*edge,'#364e58')
      ];
      return {line,groove,foot,a};
    }
    function cascade(A,B,i){
      if(min(A.groove,B.groove)<.999)return;
      // 石槽以上是浅水，出挑处走抛物线。每幅水幕单独变细，光只出现在向阳的碎边。
      const seed=random(i,783),drift=.535*sin(i);
      const start=(r,z,t=0)=>{
        const f=t+.432*drift*clamp(-z/seaDrop)*clamp(1.-2*abs(t));
        const x=A.foot(r,z,'#699da8').p,y=B.foot(r,z,'#699da8').p;
        const pos=x.map((q,k)=>q+(y[k]-q)*(.5+f));
        // 出堰时宽而薄。石槽让两侧水束略向内收，落水前散成一层窄帘。
        // 水平位移按飞行时间变化，末端一定落在实测的涌圈内。
        if(z<-.115){
          const u=Math.sqrt(clamp((-z-.114)/(seaDrop+.062)));
          const arc=outfalls[pos[1]>24?1:0][0];
          const mid=C.radius(arc)+reach(u,.5);
          const X=24+mid*cos(arc),Y=24+mid*sin(arc);
          const offset=hypot(pos[0]-X,pos[1]-Y);
          const closing=u*(1.-.996/Math.sqrt(1.532+offset*offset));
          pos[0]+=(X-pos[0])*closing;
          pos[1]+=(Y-pos[1])*closing;
        }
        return pos;
      };
      // 相邻水幅的两条边共点。脊线再按初速分散，侧看不会只剩几条硬管。
      const pair=(r,z)=>[start(r,z,-.5),start(r,z,.5)];
      const shade=mix('#61959a','#8cb4b3',.481+.253*seed);
      let previous;
      const bind=(next,c)=>{
        if(previous)m.quad(previous[0],previous[1],next[1],next[0],c,M.water);
        previous=next;
      };
      for(const [r,z] of [[-.117,.014],[.614,.023],[1.189,-.027],[1.707,-.114]])bind(pair(r,z),shade);
      for(const t of [.146,.324,.481,.655,.843,1]){
        const d=reach(t,seed);
        const z=-.114-(seaDrop+.062)*t*t;
        // 一幅薄片从侧面看会断成虚线。槽肩下方的流水向外鼓起，
        // 每束的收口、弯曲与受光略有不同。中心和两边始终接到上一层。
        const [l,r]=pair(reach(t,.5),z),curve=sin(i+3.39*t);
        const belly=start(d+.21+.094*curve+.079*seed,z,.076*curve);
        const pale=mix(shade,'#c7ded8',t*.547);
        const blue=mix(pale,'#4f8194',.178+.142*seed);
        if(previous.length===2){
          m.tri(previous[0],previous[1],belly,pale,M.water);
          m.tri(previous[0],belly,l,blue,M.water);
          m.tri(previous[1],r,belly,pale,M.water);
        }else{
          m.quad(previous[0],previous[1],belly,l,blue,M.water);
          m.quad(previous[1],previous[2],r,belly,pale,M.water);
        }
        previous=[l,belly,r];
        if(t===.481||t===.843){
          const a=t>.71?-1:1,tip=start(d+.127,z+.646,a*t*.713);
          const slip=start(d+.195,z-1.813,a*t*.822);
          m.tri(tip,a>0?r:l,slip,'#b8d8d6',M.water);
        }
      }
      const [x,y]=previous[0];
      for(let j=0;j<4;j++){
        const a=2.399*j+seed*6.28,r=.17+.478*random(i,j);
        const q=(d,w,h)=>[x+d*cos(a)-w*sin(a),y+d*sin(a)+w*cos(a),h-seaDrop];
        m.tri(q(0,.192,-.225),q(.296,-.163,-.245),q(r,0,.297+.946*random(i,671+j)),'#aed2d5',M.water);
      }
    }
    for(const run of runs){
      const chain=run.map((p,i)=>column(p,i));
      let k=0;
      for(let i=1;i<run.length;i++){
        const a=run[i-1],p=run[i],A=chain[i-1],B=chain[i];
        const base=q=>({p:q,c:rgb('#354e56')});
        join(base(a),base(p),B.line[0]);join(base(a),B.line[0],A.line[0]);
        const r=run[k],C=chain[k];
        if(i<run.length-1&&hypot(r[0]-p[0],r[1]-p[1])<1.152&&
          abs(r[2]-p[2])<1.32&&max(C.groove,B.groove)===0)continue;
        // 用真水线的多边扇接较宽的石块，免去内外两套分段形成的 T 形接缝。
        const tip=B.line[1];
        for(let j=k;j<i;j++)join(chain[j].line[0],chain[j+1].line[0],tip);
        join(C.line[0],tip,C.line[1]);
        for(let j=1;j<C.line.length-1;j++){
          join(C.line[j],B.line[j],B.line[j+1]);join(C.line[j],B.line[j+1],C.line[j+1]);
        }
        cascade(C,B,i);
        k=i;
      }
    }
    PP.ISLE_ROOTS?.oceanSide?.(m,start);
  }
  function tidalBeds(m){
    // 透明浅海可辨卵石、海草和稚贝，给主航线留通道。
    const sw=m.sway;
    m.sway=.001;
    for(const [i,[x,y,e]] of [
      [48.861,10.778,.642],[53.647,10.88,.547],[39.78,12.45,.37],[41.6,16.5,.79],
      [45.89,14.83,.68],[47.47,19.27,.86],[39.27,20.11,.57],[39.79,25.24,.72],
      [46.7,26.87,.58],[45.89,29.56,.71],[43.57,34.63,.5],[42.72,37.39,.41],
      [41.94,32.75,.78],[40.96,29.92,.62],[44.09,23.92,.33],[42.317,11.732,.469]
    ].entries()){
      const col=mix('#465968','#909994',random(x,i));
      const base=floor(x,y);
      for(let j=0;j<4;j++){
        const r=e*(.97-j*.17),a=2.38*j+i*.43,u=x+cos(a)*e*j*.44,v=y+sin(a)*e*j*.44;
        m.blob(u,v,floor(u,v)-.085,r,r*(1.67+.81*random(j,i)),mix(col,'#646055',j*.089),M.rock,i+3*j,3,7);
      }
      for(let j=0;j<19;j++){
        const a=i*.6+j*2.4,b=.18+random(j,i+11)*.92;
        const w=e*cos(a)*1.63*b,d=e*sin(a)*1.53*b,root=floor(x+w,y+d);
        const h=min(-root-1.36,e*(1.39+random(j,i)*2.98));
        if(h<.45)continue;
        const a0=a+random(i,j)*1.18;
        const color=mix(j%5===0?'#a36042':'#1f6661',j%5===0?'#dba35b':'#adb853',random(i,j)*.8);
        m.sway=.178;
        let l,r;
        for(let k=0;k<5;k++){
          const t=k/4,f=sin(t*5.86+j);
          const u=x+w+t*(w*.79+.06)+.064*f,v=y+d+t*d*.53-.054*f;
          const z=root-.146+h*t,rr=(.051+.042*sin(PI*t))*(1-t**5*.84);
          const dx=rr*cos(a0+t*1.1),dy=rr*sin(a0+t*1.1);
          const ll=[u-dx,v-dy,z],rr0=[u+dx,v+dy,z];
          if(k)m.quad(l,r,rr0,ll,mix(color,'#c7ca76',.214*t),M.leaf);
          l=ll;r=rr0;
        }
      }
      m.sway=.001;
      if(i%2===0){
        const f=at(x,y,base+e*1.21,i);
        for(let j=0;j<4;j++){
          const b=(j-1.4)*.59;
          const v=at(...f(.176*sin(b),.181*cos(b),-.091*j),-b+i);
          turn(m,v,0,0,0,[[0,.041,.09],[.154,.093,.157],[.432,.081,.143],[.612,.024,.047]],
              mix('#4e4060','#9597a6',j*.16),M.flat,5);
        }
      }
    }
    // 黄黑浮标划分航道，沿靠海一侧的暗礁分布，均在游泳边界外。
    for(const [x,y] of [[47.09,10.84],[51.06,16.31],[51.14,27.52],[47.4,34.87]]){
      m.cyl(x,y,-1.15,.23,.198,.259,SLATE,M.metal,10);
      m.cyl(x,y,.23,.68,.252,.168,'#e88535',M.metal,10);
      m.cyl(x,y,.68,1.31,.099,.093,IVORY,M.flat,9);
      m.cyl(x,y,1.31,1.54,.126,.093,'#ffb45c',M.glow,9);
    }
    m.sway=sw;
  }

  // 门边迎风的榉木、工场后的老树与北坡成片的白桦。树底避开桥墩、货摊和送货道路。
  const grove=[
    // 南门到车站沿崖上坡。两株分栽在直视站牌的两侧，留出肩宽和转头范围。
    [17.18,41.39,1.22],[25.386,43.143,1.17],[19.52,36.81,.99],[17.919,47.957,1.244],
    [3.56,32.27,.827],[16.91,13.42,1.11],[10.79,11.55,.931],[-10.01,12.01,.928],
    // 泉台后留出盛水和抬桶的空地，老橡树的根不再从石井底下钻出。
    [-3.68,16.32,1.118],[-12.46,28.54,1.178],[-4.8,2.64,1.093],[7.736,-10.375,.916],
    [12.22,8.23,1.162],[15.16,10.14,.892],[21.61,6.34,1.084],[21.1,-11.76,.963],
    [21.8,3.73,1.116],[16.907,-12.62,.866],[27.814,47.387,1.289],[12.7,42.42,.862]
  ];
  // 迎风的一侧被吹成扁阔的层枝，背风侧的嫩梢分叉下垂。每个落雪面坐在叶束上，
  // 遮住的下膛仍是深叶色。不同层的枝叶共享外沿，避免堆一串同样的圆球。
  function crown(m,center,a,rx,ry,h,palette,key,spring,snow,exposed,close=false,birch=false){
    const [u,v,z]=center,[dim,mid,sun]=palette,R=i=>random(key+371,i);
    const ca=cos(a),sa=sin(a),n=exposed?11:9;
    // 外缘让真实的下垂叶序透出天光。每簇的柄仍从实体冠下缘长出，远近使用相同的风权。
    const stroke=birch?4:6;
    const point=(r,b,t)=>{
      const x=rx*(r*cos(b)+.237*t+.104*bias),y=ry*(r*sin(b)-.163*t);
      return [u+ca*x-sa*y,v+sa*x+ca*y,z+h*t];
    };
    const bias=R(5)-.5,wind=R(13)*TAU;
    const face=(a,b,c,material=M.leaf)=>m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.c,b.c,c.c,material);
    const node=(r,b,t,col,lift,lean=.608)=>({
      p:point(r,b,t),n:norm(lean*cos(a+b)+.146*ca,lean*sin(a+b)+.096*sa,lift),c:col,b,r,t
    });
    const bottom=node(.093,a,-.538,mix(dim,mid,.174),.19),peak=node(.111,wind,.718+.137*R(20),snow?'#e4e7df':sun,1.104,.286);
    const band=[];
    for(let j=0;j<n;j++){
      const b=TAU*(j+.137*R(j+70))/n,tuft=.578+.269*R(j+97)+.103*cos(b*3+wind);
      const r=.663+.322*tuft+.104*(R(j+12)-.5),h=.081*sin(b*2+wind)+.147*R(j+9);
      const dark=mix(dim,mid,.187+.267*R(j)),top=snow?mix('#98a9ab','#dce1dc',.289+.466*R(j+87)):mix(mid,sun,.393+.391*R(j+67));
      const midTone=snow?mix(dim,mid,.339+.51*R(j+79)):mix(dark,mid,.481+.331*R(j+71));
      const notch=.113*cos(2*b+wind),gap=R(173+j)**3;
      const lower=node(r*(.457+.284*tuft-.099*gap),b-.05,h-.348-.166*R(52+j)+.103*gap,dark,.166);
      const edge=node(r-.041-.171*gap,b+.113,h-.079+.092*gap,midTone,.703);
      const upper=node(r*(.671+notch-.052*gap),b+.069,h+.356+.14*tuft,top,1.219,.389);
      band.push([lower,edge,upper]);
    }
    for(let j=0;j<n;j++){
      const [lo,e,hi]=band[j],[next,f,q]=band[(j+1)%n];
      const base=snow?M.snow:M.leaf;
      if(!close){
        // 冠层上部向光舒展，下部向外探出，斜向分枝，不把一排枝梢拉成长条。
        const style=stroke===4?4+(j%2):6;
        const draw=(a,b,c,u,v,w)=>{face(a,b,c);m.crownUV(style,u,v,w);};
        const dx=.216*(R(j*21)-.5),flip=j%2===1?1:-1;
        const A=[dx,.031],B=[-.892*flip,.414],C=[.91*flip,.326],D=[-.827*flip,.812],E=[.612*flip,.964];
        const F=[.881*flip,.317],H=[-.926*flip,.447],L=[.551*flip,.972],V=[-.689*flip,.831];
        draw(bottom,next,lo,A,C,B);draw(lo,next,f,B,C,E);draw(lo,f,e,B,E,D);
        draw(e,f,q,L,V,H);draw(e,q,hi,L,H,F);
        if(snow)face(peak,hi,q,base);
        else draw(peak,hi,q,A,F,H);
      }
      // key 的树步长为 99、分枝步长为 11。这里和 3、11 都错开，让每株的远冠保留几束实叶，
      // 并让春花在整棵树而非刚刚靠近眼前时才可见。
      const near=(j+key)%13!==1;
      if(close!==near)continue;
      const fall=R(j+23),step=TAU/n;
      if(close){
        // 下缘各片都有自己的叶柄。二、三枚一簇，短枝根生在底瓣的真实棱线上，
        // 背阴面的小叶靠近中间，零星暖色落在卷起的梢尖。每支宽度随所在冠层缩放。
        const seed=R(j+964),phi=a+lo.b+step*.461;
        const start=lo.p.map((x,k)=>x+.461*(next.p[k]-x));
        const lum=mix(lo.c,e.c,.467),low=mix(lo.c,next.c,.28);
        const length=.142+.112*seed,turn=.389*fall-.203;
        const r=(rx+ry)*(.067+.029*seed),dx=cos(phi),dy=sin(phi);
        const twig=(t,w)=>[start[0]+dx*r*t-dy*w,start[1]+dy*r*t+dx*w,start[2]-h*t*(.064+.086*fall)];
        m.quad(twig(0,-.009),twig(0,.009),twig(1,.004),twig(1,-.004),mix(dim,'#79583c',.52),M.bark);
        blade(m,twig(.428,0),phi+.871+turn,length,-.069-.147*seed,low,3,fall);
        blade(m,twig(1,0),phi-.591+turn,length*.926,-.078-.123*fall,lum,3,seed);
        if(seed>.647)blade(m,twig(.82,0),phi+.216,length*.874,-.237,mix(lum,mid,.351),1,fall);
        // 仰看时先读到一束向光伸出的复叶，再透过叶间天隙看见内部的主枝。
        // 萌生点取在下瓣面里，不能把一片脱开的阴影卡悬在树底。
        const angle=phi+.143*(seed-.5),spread=.213+.12*R(77*j),lengthen=.73+.483*R(j+217);
        const foot=.213+.344*R(j+241);
        const anchor=bottom.p.map((v,k)=>v+(start[k]-v)*foot);
        const lead=point(lengthen,angle-a+.204*(fall-.5),-.678-.161*seed);
        const bough=(t,v,uvh,bow,col)=>{
          const sway=spread*v+.046*sin(3.47*t),bend=t*(1-t)*h*.344;
          const p=anchor.map((x,k)=>x+(lead[k]-x)*t);
          if(t>0){
            p[0]-=sin(angle)*rx*sway;p[1]+=cos(angle)*ry*sway;
            p[2]+=h*(bow+(.133*fall-.069)*v)-bend;
          }
          return {p,n:norm(dx-.33*v*dy,dy+.33*v*dx,.392+.574*t),c:col,uv:[v,uvh]};
        };
        const E=mix(lum,sun,.176+.207*fall);
        const stem=bough(0,0,0,0,lo.c),l=bough(.31,-1,.293,.015,low),r0=bough(.33,1,.306,-.056,lum);
        const L=bough(.694,-.941,.732,.036,lum),R0=bough(.738,.935,.761,-.029,E);
        const end=bough(1,.048,.999,.018,mix(E,mid,.163));
        const show=(a,b,c)=>{face(a,b,c);m.crownUV(birch?4+j%2:6,a.uv,b.uv,c.uv);};
        if([stem,l,r0,L,R0,end].every(({p})=>p[2]-walkZ(p[0],p[1])>9.117)){
          show(stem,l,r0);show(l,L,r0);show(L,R0,r0);show(L,end,R0);
        }
      }
      // 实体边缘的同一点向外翻出一小簇。叶肩隆起，最外端稍下垂，重叠处留透光缝。
      // 远冠和近梢各画自己的簇，两者均连在上面的实面上。避免从树下仰看时成一圈三角锯齿。
      for(const t of [lo,e]){
        const low=t===lo,r0=R(j+(low?262:39));
        const bright=low?mix(t.c,mid,.193+.147*fall):mix(t.c,snow?'#92a99e':sun,.176+.194*r0);
        const distance=(.167+.167*R(j+64))*(low?.872:1),drop=(.117+.172*fall)*(low?.81:1);
        const scale=step*(.284+.126*r0),slope=low?-.027:.041;
        const u=node(t.r+.427*distance,t.b-scale*.417,t.t+slope, mix(t.c,bright,.53),.462);
        const v=node(t.r+.498*distance,t.b+scale*.876,t.t+.049+.037*r0,t.c,.489);
        const l=node(t.r+.954*distance,t.b-.207*scale,t.t-drop*.391+slope,bright,.748);
        const r=node(t.r+.919*distance,t.b+.739*scale,t.t-drop*.587, mix(t.c,bright,.641),.713);
        const outer=node(t.r+distance,t.b+.209*scale,t.t-drop,bright,.762);
        if(close&&low&&r0<.621){
          // 背阴面的短柄叶从下缘真实棱上伸出，打散仰望时的一整块硬面。
          const point=lo.p.map((q,k)=>q+.413*(next.p[k]-q));
          const length=.143+.153*fall;
          blade(m,point,a+t.b+.248,length,-.117-.213*r0,bright,3,.23+.524*r0);
          if(exposed||j%2===1)blade(m,lo.p,a+t.b-.493,.193+.043*r0,-.268+.137*fall,t.c,1,r0);
          continue;
        }
        const nextRoot=low?next:f,base={p:t.p.map((x,k)=>x+(nextRoot.p[k]-x)*.093),c:t.c,n:t.n};
        const style=stroke===4?4+(j%2):stroke;
        const p=[0,0],A=[-.981,.256],B=[.972,.297],L=[-.927,.827],V=[.932,.825],T=[0,1];
        const draw=(a,b,c,u,v,w)=>{face(a,b,c);m.crownUV(style,u,v,w);};
        if(close){draw(t,u,base,[-.128,0],A,[.126,.021]);draw(base,u,v,[.126,.021],A,B);}
        else draw(t,u,v,p,A,B);
        draw(u,l,v,A,L,B);draw(v,l,r,B,L,V);draw(l,outer,r,L,T,V);
        if(low||!close||!exposed&&j%3!==1)continue;
        const k=node(t.r+.229*distance,t.b+scale*.937,t.t-.035,bright,.569);
        const d=node(t.r+.666*distance,t.b+scale*1.291,t.t-.14,bright,.949);
        const edge=node(t.r+.751*distance,t.b+scale*1.102,t.t-.171,t.c,.622);
        draw(t,v,k,p,A,B);draw(k,v,d,B,A,L);draw(v,edge,d,A,V,L);
      }
      if(spring&&(j+key)%3===0){
        const p=e.p,d=.094+.068*fall;
        for(let i=0;i<5;i++){
          const t=TAU*i/5;
          const petal=(k,h)=>[p[0]+d*cos(k),p[1]+d*sin(k),p[2]+d*(h+.621*sin(k))];
          m.tri(p,petal(t+.413,.488),petal(t-.418,.627),i%2?'#f3dec5':'#efbea2',M.leaf);
        }
      }
    }
  }
  function treeWell(m,x,y,z,s,i,winter,spring,autumn){
    const R=k=>random(i*31,k),sw=m.sway;
    const at=(a,k,h)=>{
      const u=x+s*k*cos(a),v=y+s*k*sin(a);
      return [u,v,floor(u,v)+h];
    };
    m.sway=0;
    const kb=(a,d,r,h)=>[x+s*(d*cos(a)-r*sin(a)),y+s*(d*sin(a)+r*cos(a)),h];
    for(let j=0;j<4;j++){
      const a=j*1.557+R(37),t=at(a,.472,.036);
      if(abs(t[2]-z)>.692)continue;
      const crest=(d,w,h)=>{
        const q=kb(a,d,w+.125*d*d*sin(i+j+1),h);
        return [q[0],q[1],floor(q[0],q[1])+h];
      };
      const base=(d,w,h)=>[crest(d,w,-.053),crest(d,.01,h),crest(d,-w,-.053)];
      const rows=[base(.184,.135,.532),base(.317,.098,.179),base(.461,.063,.069)];
      for(let k=1;k<3;k++)for(let side=0;side<2;side++){
        const a=rows[k-1],b=rows[k];
        m.quad(a[side],b[side],b[side+1],a[side+1],side?'#684a37':'#79604a',M.bark);
      }
      const end=crest(.564+.146*R(j),-.034,-.079);
      m.tri(rows[2][0],end,rows[2][1],'#78614b',M.bark);
      m.tri(rows[2][1],end,rows[2][2],'#68503e',M.bark);
    }
    // 树坑里的老鹳草自较暗的根盘向亮处铺开。留出石铺和台座，把花集中到有光的一两簇。
    const buds=[];
    for(let j=0;j<24;j++){
      const a=j*2.399+R(331),r=.281+R(j+131)*.431;
      if(cos(a-(i*.67))>.738)continue;
      const p=at(a,r,-.068),len=.216+R(j+307)*.299;
      if(C.tidePath(p[0],p[1])<.931||!C.inside(p[0],p[1],.217))continue;
      const angle=a+.31,reach=len*(winter?.74:1),h=.506+R(j+48)*.916;
      const dz=floor(p[0]+reach*cos(angle),p[1]+reach*sin(angle))-p[2];
      const high=max(dz+.118,h*(winter?.447:autumn?.767:.836));
      const tone=mix(winter?'#76857a':autumn?'#6c7047':'#456040',winter?'#a8b0a4':autumn?'#b19557':spring?'#a3b959':'#92a756',.116+.735*R(j+61));
      m.sway=.042;
      if(PP.SEAWALL?.sprig)PP.SEAWALL.sprig(m,p,angle,reach,high,tone,.348*sin(i+j*3.584),false,false,.178);
      else leaflet(m,p,angle,reach,.118,high,tone,.81,.283);
      if(j%7===1&&!winter&&!autumn)buds.push({p,a,j,shade:C.roadDistance(p[0],p[1])});
    }
    buds.sort((a,b)=>a.shade-b.shade);
    for(const {p,a,j}of buds.slice(0,2)){
      const r=.089+.041*R(j+33),top=[p[0]+.039*cos(a),p[1]+.027*sin(a),p[2]+.723+.396*R(j+361)];
      const c=spring?j%2?'#eee1c7':'#c4b3c4':'#e4dbca';
      m.sway=.017;
      m.stem(p,top,.009,.008,'#68804d',M.leaf,3);
      if(PP.SEAWALL?.blossom)PP.SEAWALL.blossom(m,top,r,a,c);
      else florets(m,top,a,r,c,5);
    }
    m.sway=sw;
  }
  const canopyDrift={0:[-.673,.189],1:[.679,.462],2:[-1.268,.419],3:[1.096,-.271],
    4:[-1.094,-.312],5:[-.932,.217],6:[.241,.112],7:[1.452,-.812],8:[.094,-.141],
    10:[-.36,-.461],11:[.777,-.732],12:[.139,.38],13:[-1.092,.413],14:[.828,-.352],15:[-1.157,-.594],16:[.373,.477],18:[1.069,-.073]};

  // 航标树和海崖树落脚点都在低处，上坡行人的头顶比树根高出一整级。
  // 同时抬高分叉与细枝，避免只抬主树冠后近景叶片仍旧穿过视线。
  const uphillCrown={6:1.319,8:.91,9:1.974,11:1.632,14:1.852,15:3.345,17:1.867,18:4.527};
  // 冠层、根系与近景小枝从同一套骨架取点，不依赖静态场景是否由后台线程装配。
  function treePlan(i,winter,spring,autumn){
    const [x,y,s]=grove[i];
    const key=i*99+3,R=n=>random(key,n),z=floor(x,y),birch=i%3===1;
    const flower=!birch&&(i%4===1||i%4===2||i===0),lane=i===2||i===3;
    const leaves=winter?['#425852','#607f74','#cad8d3']:
      autumn?(flower?['#7a4736','#b66f42','#da9b63']:['#756038','#ae7537','#d6ae62']):
      spring&&flower?['#975d64','#d99b92','#ecc3aa']:
      birch?['#425e4e','#768d51','#adba65']:['#374f47','#56764e','#98aa60'];
    const bark=birch?'#c3b39c':i%2?'#805a42':'#72513c';
    const pattern=birch?'#5a4c43':'#624232',lean=i*1.416,delta=lane?(i===2?.624:-.716):0;
    // 南门坡与花房水道下方均有上坡动线，下枝抬到走道视线上方。
    const h=(lane?12.53:7.73+s*1.24)+R(3)*2.63+(birch?3.291:0)+([0,5,6,8,10,12].includes(i)?2.514:0)+(uphillCrown[i]||0);
    // 朝向开阔一侧修剪枝条。只让主枝以上的冠层偏向空地，树根、站位与拾取不变。
    const [windX,windY]=canopyDrift[i]||[0,0];
    const driftZ=t=>smooth((t-1.13)/10.24);
    const point=(r,a,t)=>{
      const bias=smooth((t-forkH)/(h-forkH));
      return [x+s*r*cos(a)+.097*driftZ(t)+windX*bias,y+s*r*sin(a)+delta*driftZ(t)+windY*bias,z+t];
    };
    const forkH=lane?h*.684:h*(birch?.612:.497),fork=point(.127,lean,forkH);
    const end=j=>{
      const top=j===5;
      const a=j*2.399+lean,r=top?.192:(lane?1.112:birch?.941:1.449)*(.614+.558*R(j));
      const t=h+(top?3.004:(j%3-1)*1.356+1.52*R(j+22));
      const mid=point(r*.632,a-.286,forkH+(t-forkH)*(.357+.27*R(4+j))),tip=point(r,a,t);
      const rad=(lane?.976:birch?.967:1.222)*s*(.813+.335*R(j+51))*(top?1.286:1);
      const branch=[tip[0]+.53*rad*cos(a+.943),tip[1]+.5*rad*sin(a+.943),tip[2]-.531*rad];
      return {a,tip,mid,rad,branch,wide:rad*(.728+.264*R(j+8)),high:rad*(birch?2.421:1.519)};
    };
    const p0=(t,r,a,k)=>[t,r*s,r*s*.931,delta*driftZ(t)+k*sin(a),.097*driftZ(t)+k*cos(a)];
    const profile=[p0(-.437,.332,0,0),p0(.376,.261,lean,.015),p0(1.415,.218,lean,.061),
      p0(forkH*.54,.184,lean,.173),p0(forkH*.773,.171,lean+.679,.171),p0(forkH+.108,.141,lean,.127*s)];
    return {key,R,z,birch,flower,leaves,bark,pattern,lean,profile,forkH,fork,end};
  }
  // 西街的老槐。春末与初夏有短花串，秋天只剩暖色叶脉与干荚。
  function acacia(m,tip,i,k,j,winter,spring,autumn){
    const f=frame(world,...tip,-.633+.174*sin(j+k)),R=n=>random(n+j*113,k*9+i);
    const N=4+ir(4*R(6)),green=autumn?'#b77936':winter?'#536b62':'#7f9e54';
    const light=autumn?'#eabd7c':winter?'#b2cbc7':'#b7c872';
    let x=0,y=0,z=0;
    for(let l=1;l<=N;l++){
      const t=l/N,side=l%2?-1:1;
      const X=.106*sin(.697*l+j)-.104*sin(j),Y=.062*sin(.519*l)+.053*t,Z=-.221*l;
      m.quad(f(x-.011,y,z),f(x+.009,y,z),f(X+.01,Y,Z),f(X-.009,Y,Z),'#837646',M.bark);
      const c=mix(green,light,.28+.562*R(l));
      vineLeaf(m,f,X,Y,Z,side,(.414-.242*t)*(.811+.234*R(l*6)),-.751+.421*R(l+81),c,true);
      if(l===2)vineLeaf(m,f,X,Y,Z,-side,.313,.143,green,true);
      x=X;y=Y;z=Z;
    }
    if(winter||k%2)return;
    const pale=spring?'#f1d7bf':autumn?'#c39256':'#ecd594',sun=spring?'#fff0e0':autumn?'#dab070':'#f5e4c2';
    const L=norm(-.21,.16,1),N0=[0,0,1],D=norm(.62,.39,.946),length=6+ir(3*R(101));
    m.tri(f(x-.012,y,z),f(x+.014,y,z),f(x,y,z-.131*length),'#819057',M.bark);
    for(let q=0;q<length;q++){
      const a=q*2.399,r=.136*(1-.612*q/length);
      const pt=(u,t,h)=>f(x+r*(u*cos(a)-t*sin(a)),y+r*(u*sin(a)+t*cos(a)),z-.131*q+h*r*HZ);
      const top=pt(.073,0,.383),left=pt(.987,-.498,-.293),edge=pt(1.33,0,.122),right=pt(.974,.596,-.189),tip=pt(.8,0,-.777);
      m.triN(top,left,edge,L,D,N0,pale,pale,sun,M.leaf);
      m.triN(top,edge,right,L,N0,D,pale,sun,pale,M.leaf);
      m.triN(left,tip,right,D,L,D,pale,sun,pale,M.leaf);
      m.triN(left,right,edge,D,D,N0,pale,pale,sun,M.leaf);
    }
  }
  // 树皮、刻痕和攀藤沿同一条对角线插值。椭圆外推在九棱树皮的棱面中部会悬空。
  const trunkFacets=i=>i===18?11:9;
  function barkPoint(profile,root,n,a,h,standoff=0){
    const [x,y,z]=root,last=profile.length-1;
    const j=max(1,profile.findIndex(row=>row[0]>=min(h,profile[last][0])));
    const p=profile[j-1],q=profile[j],t=max(0,min(1,(h-p[0])/(q[0]-p[0])));
    const phase=a*n/TAU,k=Math.floor(phase),s=phase-k,low=TAU*k/n,high=TAU*(k+1)/n;
    const X=(b,d)=>b[4]+b[1]*cos(d),Y=(b,d)=>b[3]+b[2]*sin(d);
    const coord=g=>s>=t?(1-s)*g(p,low)+(s-t)*g(p,high)+t*g(q,high):
      (1-t)*g(p,low)+s*g(q,high)+(t-s)*g(q,low);
    return [x+coord(X)+standoff*cos(a),y+coord(Y)+standoff*sin(a),z+h];
  }
  function burl(m,profile,root,s,winter,i){
    const R=n=>random(i*41,n),H=profile.at(-1)[0],n=trunkFacets(i);
    const skin=(a,h,k=0)=>barkPoint(profile,root,n,a,h,k);
    // 老皮随纵向纤维剥开。窄的浅边和内侧深线共点，末梢逐渐并回原树干。
    for(let j=0;j<17;j++){
      const a=R(j+129)*TAU,h=.461+R(j)*(H-1.647),L=.296+.773*R(j*33),w=.037+.091*R(j+432);
      const edge=mix('#9d775a','#78513c',.197+.513*R(j+79)),inside=mix('#574338',edge,.168);
      let A,B,D;
      for(let v=0;v<=5;v++){
        const t=v*.2,p=h+L*t,b=a+.142*t+.061*sin(5*t+j),width=w*sin(t*PI);
        const l=skin(b-width,p,.002),c=skin(b,p,.002+.007*sin(t*PI)),r=skin(b+.573*width,p,.002);
        if(v){
          if(v<5){m.tri(A,c,l,inside,M.bark);m.tri(B,r,c,edge,M.bark);}
          if(v>1){m.tri(A,B,c,inside,M.bark);m.tri(B,D,r,edge,M.bark);}
        }
        A=l;B=c;D=r;
      }
    }
    // 常春藤的木质茎始于根颈，沿树干弯曲。每节叶柄落到同一个接点，叶背朝外，嫩叶在末梢。
    const axis=t=>.57+.109*t+.203*sin(.646*t)-.063*cos(1.411*t);
    const point=t=>skin(axis(t),H*t/22.64,.0063);
    const bark=winter?'#6d6851':'#697044';
    let prev=skin(axis(0),-.039,-.004);
    for(let j=0;j<=22;j++){
      for(const t of j?[j-.5,j]:[0]){
        const node=point(t),r=.0141-.00032*t;
        m.stem(prev,node,r+.00016,r,bark,M.bark,3);
        prev=node;
      }
      if(!j||j%4===1)continue;
      const a=axis(j),green=winter?mix('#406563','#8ea18a',.163+.4*R(j)):
        mix('#425f49','#9aa858',.209+.408*R(j+16)+.158*j/22);
      const g=frame(world,...prev,a-PI*.5);
      const size=s*(.161+.097*R(j))*(1-.237*smooth((j-16)/6));
      vineLeaf(m,g,0,0,0,j%2?1:-1,size,.413+.694*R(j+48),green,true,true);
    }
  }
  // 叶片从真实末枝的叶柄发出。小叶成对，大叶错生。桦叶基部宽、尖端短，槐叶为小椭圆，
  // 橡树短叶柄和几枚圆裂片。卷边和中脉用具方向的明暗，不画悬空的菱形面。
  function blade(m,p,a,len,rise,col,kind,roll){
    const birch=kind===1,acacia=kind===2,angle=roll-.48;
    const dx=cos(a),dy=sin(a),w=len*(birch?.537:acacia?.417:.478);
    const root=mix(col,DARK,.273),sun=mix(col,IVORY,.106),rim=mix(col,DARK,.079);
    const q=(t,l,k,ink=col)=>{
      const d=w*(l+.203*angle*t*t),g=.079+(.437*t*(1-t)+k)*len;
      const z=rise*t+g+.736*angle*l*len;
      return {p:[p[0]+dx*len*t-dy*d,p[1]+dy*len*t+dx*d,p[2]+z],
        n:norm(dx*(.691+t*.321)-dy*(angle+l*.69),dy*(.691+t*.321)+dx*(angle+l*.69),1.46-.342*t),c:ink,uv:[l,t]};
    };
    const stem={p,n:norm(dx,dy,.729),c:root,uv:[0,0]},vein=q(.568,.017,.107,sun);
    const style=birch?10:kind===0?11:15;
    const face=(a,b,c)=>m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.c,b.c,c.c,M.leaf).crownUV(style,a.uv,b.uv,c.uv);
    const tip=q(1,.037,-.294,mix(col,sun,.763));
    for(const s of [-1,1]){
      const a=q(birch?.179:acacia?.262:.223,s*(birch?.867:.627),-.24,rim);
      const b=q(birch?.413:acacia?.538:.398,s*(s>0?.93:1.054),-.239,s>0?col:rim);
      const d=q(birch?.756:acacia?.861:.848,s*(birch?.626:acacia?.831:.737),-.251,s>0?sun:col);
      face(stem,s>0?vein:a,s>0?a:vein);face(vein,s>0?b:a,s>0?a:b);
      if(kind!==0)face(vein,s>0?d:b,s>0?b:d);
      else{
        const inner=q(.476,s*.612,-.195,rim),lobed=q(.656,s*.953,-.186,col);
        face(vein,s>0?inner:b,s>0?b:inner);face(vein,s>0?lobed:inner,s>0?inner:lobed);
        face(vein,s>0?d:lobed,s>0?lobed:d);
      }
      face(vein,s>0?tip:d,s>0?d:tip);
    }
  }
  // 寒风里先看见透光的冬芽与背雪枝杈。主枝和小枝共用同一组关节与风量；
  // 白桦的次梢向下垂，短果枝挺立，少量干叶只挂在梢头，海柏仍由 SEAWALL 单独生成。
  function winterSpray(m,i,j,end,level){
    const {tip,branch,a,rad,wide,high}=end,key=i*596+j*49+14;
    const r=q=>random(key,q),birch=i%3===1,bloom=!birch&&(i%4===1||i%4===2||i===0);
    const bark=birch?'#8b8277':bloom?'#705546':'#635344',bud=birch?'#82715b':'#ab7441';
    const twig=(p,q,d,w,c,k=3)=>m.stem(p,q,d,w,c,M.bark,k);
    const spot=(t,phi,k,l)=>{
      const x=rad*t*cos(phi),y=wide*t*sin(phi);
      return [tip[0]+cos(a)*x-sin(a)*y,tip[1]+sin(a)*x+cos(a)*y,tip[2]+high*k+l];
    };
    const along=(p,q,t)=>p.map((x,k)=>x+(q[k]-x)*t);
    const slip=(p,t,theta,h)=>[p[0]+t*cos(theta),p[1]+t*sin(theta),p[2]+h];
    const snow=(p,q,t,s,h)=>{
      const b=Math.atan2(q[1]-p[1],q[0]-p[0])+PI/2;
      const x=along(p,q,t),y=along(p,q,s),left=slip(x,h,b,.022),right=slip(x,-h,b,.026);
      const tip=slip(y,h*.664,b,.018),end=slip(y,-h*.664,b,.041);
      const u=slip(x,0,b,h*2.831),v=slip(y,0,b,h*1.713);
      m.quad(left,tip,v,u,'#dee3e4',M.snow);
      m.quad(u,v,end,right,'#c2d3db',M.snow);
      m.tri(left,u,right,'#a8b8c1',M.snow);
      m.tri(tip,end,v,'#d7dfe2',M.snow);
    };
    for(let d=0;d<3;d++){
      const b=[.902,2.11,-.836][d]+.511*(r(d+3)-.5);
      const h=birch?.323:bloom?.443:.363;
      const start=d===0?branch:tip;
      const phi=a+b+(r(31+d)-.433)*.417;
      const knuckle=spot((d?.673:.842)+.223*r(71+d),b,(d===1?.3:.14)+.121*r(4+d),birch?.31:.243);
      const elbow=slip(along(start,knuckle,.489),.029+.044*r(43+d),phi+1.293,.054+.108*r(d));
      const outer=slip(knuckle,.181+.166*r(59+d),phi,birch?-.193-.547*r(17+d):h+.346*r(33+d));
      if(!level){
        twig(start,elbow,.042,.026,bark,4);
        twig(elbow,knuckle,.027,.016,bark);
        twig(knuckle,outer,.017,.008,bark);
        if(d!==1)snow(start,elbow,d===0?.142:.363,.91,.045);
        if(r(d+3)>.37)snow(elbow,knuckle,.067,.777,.032);
        // 一树只留少数枯叶或干花序，随近枝同时摆动，检验冬季拾取和行走净空。
        if(!d&&(j===2||j===5)){
          if(birch){
            for(const sign of [-1,1])m.stem(knuckle,slip(knuckle,.046*sign,phi,sign<0?-.213:-.311),.018,.031,bud,M.leaf,4);
          }else blade(m,knuckle,phi+.734,.168,bloom?-.141:-.265,bud,bloom?3:0,r(56));
        }
        continue;
      }
      for(const side of [-1,1]){
        const joint=side<0?along(start,elbow,.639):along(elbow,knuckle,.554);
        const psi=phi+side*(.667+.472*r(74+d));
        const twig1=slip(joint,.159+rad*.115,psi,.231+.266*r(14+side+d));
        const twig2=slip(twig1,.111+.126*r(16+side+d),psi+.317*side,birch?-.393:.262);
        const end0=slip(knuckle,.171+.137*r(8+d),psi,birch?-.371:.223);
        if(level===1){
          twig(joint,twig1,.019,.012,bark);
          twig(twig1,twig2,.012,.005,bark);
          twig(knuckle,end0,.011,.004,bark);
          if(d===0&&side>0)snow(joint,twig1,.186,.772,.019);
        }else{
          // 贴近时才显出末梢分叉与冬芽。枝杈固定在第一层的真实弯点。
          const t=slip(twig1,.142+.116*r(33+d),psi-.354*side,birch?-.42:.051);
          twig(twig1,t,.01,.003,bark);
          twig(twig2,slip(twig2,.039,psi,birch?-.096:.093),.019,.022,bud);
          if(d===1&&side===1&&!birch&&!bloom)blade(m,end0,psi,.227,-.331,'#9b6837',0,r(16));
        }
      }
    }
  }
  // 靠近树下时，叶端细梢从同一截主枝向外伸。由背阴处过渡到明亮的卷边。
  function filigreeTree(m,i,winter,spring,autumn){
    const {end,R,z,leaves,bark,fork,flower,key,profile}=treePlan(i,winter,spring,autumn);
    const [dark,base,light]=leaves;
    const fog=winter?'#dfe9df':spring&&flower?'#f2d2b8':autumn?'#e9bf78':'#c7cf72';
    // 末梢根部和远处树冠是同一分枝。风和视线让位一起处理，树身、皮孔仍留在原处。
    const old=m.sway;
    const [x,y,s]=grove[i];
    m.sway=.001+4/24;
    if(winter){
      for(let j=0;j<6;j++)winterSpray(m,i,j,end(j),2);
      m.sway=old;
      return;
    }
    for(let j=0;j<6;j++){
      const {a,tip,mid,rad,wide,high,branch}=end(j),C=cos(a),S=sin(a);
      const pt=(b,r,s)=>{
        const x=rad*r*cos(b),y=wide*r*sin(b);
        return [tip[0]+C*x-S*y,tip[1]+C*y+S*x,tip[2]+high*s];
      };
      const kind=i%3===1?1:i===2?2:i===5||i===6?3:0;
      const roll=R(j+921)*TAU,n=kind===2?8:kind===1?8:6;
      for(let k=0;k<n;k++){
        const u=R(k+j*127),v=R(k*33-j-17),b=roll+TAU*(k+.28*v)/n;
        const w=k%3===1?.194-.191*u:-.14-.271*u;
        const start=pt(b,.562,w+.097),elbow=pt(b+.059,.838,w+.054),angle=a+b;
        const outside=pt(b+.149-.217*u,1.04+.151*v,w-(kind===1?.476:.289)+.168*v);
        const d=k%2?-1:1;
        const branch=(p,q,w)=>{
          const X=sin(angle)*w,Y=-cos(angle)*w;
          m.quad([p[0]-X,p[1]-Y,p[2]], [p[0]+X,p[1]+Y,p[2]], [q[0]+X*.63,q[1]+Y*.63,q[2]], [q[0]-X*.63,q[1]-Y*.63,q[2]],bark,M.bark);
        };
        branch(start,elbow,.0121);branch(elbow,outside,.0076);
        const shade=mix(base,light,winter?.173:.137+.231*v);
        const leafColor=mix(shade,fog,.088+.167*u),twig=mix(base,dark,.263);
        const count=kind===2?6:kind===1?4:3;
        for(let h=0;h<count;h++){
          const side=d*(h%2?1:-1),t=kind===2?.163+Math.floor(h/2)*.288+.074*(h%2):.244+.651*h/count;
          const p=outside.map((x,j)=>elbow[j]+t*(x-elbow[j]));
          const col=h===0?twig:h===1?shade:side>0?mix(leafColor,light,.141):leafColor;
          const theta=angle+side*(1.265-.438*h/count)+.34*(u-.51);
          const length=(.168+.103*R(key+j*91+h*17+k))*(kind===2?.673:kind===1?.827:.848+.172*rad);
          const rise=.237*(u-.62)+.142*v-.219*h/count+.087*side-(kind===1?.194:0);
          blade(m,p,theta,length,rise,col,kind,R(j*213+h*37-k));
        }
        blade(m,outside,angle+.167-.331*v,.178+.075*u,-.134-.146*u-(kind===1?.176:0),mix(leafColor,fog,.191),kind,u);
        if(kind===2&&k%3===0&&outside[2]-walkZ(outside[0],outside[1])>11.638)acacia(m,outside,i,k,j,winter,spring,autumn);
        if(spring&&flower&&k%4===0)florets(m,outside,angle,.138,'#e6aa9a',5,1.198);
      }
      // 内膛反光只落在零星侧芽和枝梢，保留枝下的透光缝。
      if(j!==5){
        const shoot=mid.map((x,k)=>.43*x+.57*branch[k]);
        const end=pt(.851,.924,-.793);
        m.stem(shoot,end,.036,.012,bark,M.bark,4);
        for(let k=0;k<5;k++){
          const root=end.map((x,t)=>x+(shoot[t]-x)*(.131*k));
          const hue=mix(dark,base,.346+.331*R(k+79*j));
          blade(m,root,a+.746+1.24*(k%2?1:-1),.189+.115*R(k*37+j),.126*cos(k*5.199)-.237,hue,kind,R(419*j+k));
        }
      }
    }
    m.sway=old;
    for(let j=0;j<5;j++){
      const a=R(j+58)*6.28,q=[fork[0]+.098*s*cos(a),fork[1]+.098*s*sin(a),fork[2]-.211+.39*R(j+97)];
      blade(m,q,a,.166+.124*R(j+72),.111+.204*R(j+573),mix(base,dark,.28),i%3===1?1:i===2?2:0,R(257*j));
    }
  }
  // 夏季密冠和冬季落叶枝用同一分叉，不让近处折返出现第二套主枝。
  function rimLeaves(m,i,winter,spring,autumn){
    const {end,key,leaves,flower}=treePlan(i,winter,spring,autumn);
    m.sway=.001+4/24;
    for(let j=0;j<6;j++){
      const joint=end(j);
      if(winter){winterSpray(m,i,j,joint,1);continue;}
      const {tip,a,rad,wide,high}=joint;
      crown(m,tip,a,rad,wide,high,leaves,key+11*j,spring&&flower,winter,i===3,true,i%3===1);
    }
    m.sway=0;
  }
  function streetPlanting(m,o){
    const q=o.player||o.viewer;
    if(!q||!PP.g3.detail)return;
    const {u,v}=q;
    const season=o.snow||o.snowy?'winter':o.season??PP.season?.()??'summer';
    const winter=season==='winter',spring=season==='spring',autumn=season==='autumn';
    for(const i of [1,2,3]){
      const s=sites[i],x=u-s.cx,y=v-s.cy;
      // 窗前、柜台和背后靠墙的位置都能望见枝条，不应刚走进一半就消失。
      const along=x*s.dx+y*s.dy,across=x*s.dy-y*s.dx;
      if(x*x+y*y>529||along<-.32&&(along< -s.d-1.093||abs(across)>s.w+1.462))continue;
      PP.g3.detail(m,'sill-'+(winter?'snow-':'green-')+i,q=>windowGardens(q,i,winter,true));
    }
    for(const [i,[x,y]] of grove.entries()){
      if((x-u)**2+(y-v)**2>19.7**2)continue;
      PP.g3.detail(m,'canopy-'+season+'-'+i,g=>rimLeaves(g,i,winter,spring,autumn),PP.DEST.PK.tree+i);
    }
    for(const i of [2,0,1,3,5,6,12]){
      const [x,y]=grove[i];
      if((x-u)**2+(y-v)**2>(i===2||i===3?18:13)**2)continue;
      PP.g3.detail(m,'grove-'+season+i,q=>filigreeTree(q,i,winter,spring,autumn),PP.DEST.PK.tree+i);
      // 树瘤和卷起的树皮随躯干留在原处，不能跟着枝芽一起摇摆。
      if(i===2||i===0)PP.g3.detail(m,'burl-'+(winter?'snow':'dry')+i,q=>{
        const {profile,z}=treePlan(i,winter,spring,autumn);
        burl(q,profile,[x,y,z],grove[i][2],winter,i);
      },PP.DEST.PK.tree+i);
      if(i===1&&(x-u)**2+(y-v)**2<9.67**2)
        PP.g3.detail(m,'birch-bark-'+(winter?'snow':'dry'),q=>quayBirch(q,i,treePlan(i,winter,spring,autumn),true,winter),PP.DEST.PK.tree+i);
    }
  }
  // 从城门沿坡走到桥边时，右手边的白桦正好在人眼前。主杈错层分开，
  // 皮孔和卷起的老皮按同一组曲面贴回树身，正面不留成排黑色三角片。
  function quayBirch(m,i,plan,rich,winter){
    const [x,y,s]=grove[i],{profile,z,bark,forkH,R,lean,end}=plan,n=14;
    const tone=mix(bark,'#e2d6bf',winter?.417:.362),knot=mix('#604e46',bark,.283);
    const shape=profile.slice();
    for(const [a,t,c,r] of [[4,.52,.067,1.146],[3,.396,-.016,1.021],[2,.52,-.054,1.076],[1,.574,.011,1.12]]){
      const A=profile[a],B=profile[a+1],v=A.map((q,k)=>q+(B[k]-q)*t);
      v[1]*=r;v[2]*=r;v[3]-=.023*c;v[4]+=c;
      shape.splice(a+1,0,v);
    }
    const rings=shape.map(([h,w,d,b,a],k)=>Array.from({length:n},(_,j)=>{
      const u=j*TAU/n,v=1+.038*cos(3*u+.611*k)+.031*cos(5*u+.206*k);
      return [x+a+w*v*cos(u),y+b+d*v*sin(u),z+h];
    }));
    const at=(a,h,out=.004)=>{
      const u=((a/TAU)%1+1)%1*n,j=Math.floor(u),k=(j+1)%n;
      const t=clamp(h/shape.at(-1)[0])*shape.at(-1)[0];
      const r=shape.findIndex(q=>q[0]>=t),low=shape[r-1][0],v=(t-low)/(shape[r][0]-low);
      const b=u-j,l=rings[r-1],p=rings[r];
      // 主干每个四边形沿左下至右上断开，不能按圆柱或折中半径估算树皮。
      const q=l[j].map((x,d)=>v<=b?x*(1-b)+l[k][d]*(b-v)+p[k][d]*v:x*(1-v)+p[k][d]*b+p[j][d]*(v-b));
      q[0]+=out*cos(a);q[1]+=out*sin(a);return q;
    };
    if(!rich){
      loft(m,rings,k=>mix(knot,tone,[.23,.417,.436,.783,.86,.638,.936,.879,.754,.593][k]),M.bark,true);
      // 弯腰的双侧杈先离开树干，朝光的一枝留作主梢。两个相邻冠端共用实枝，
      // 短枝从外弯的枝领发出，各叉的位置有高低，不能六根直杆扎在同一层。
      const fork=(p,q,d,h)=>{
        const dx=q[0]-p[0],dy=q[1]-p[1],l=max(.01,hypot(dx,dy));
        return [p[0]+dx*h-d*dy/l,p[1]+dy*h+d*dx/l,p[2]+(q[2]-p[2])*h];
      };
      const branch=(axis,rad,n,seed)=>{
        const skin=axis.map((p,j)=>{
          const a=axis[max(j-1,0)],b=axis[min(j+1,axis.length-1)],dir=norm(b[0]-a[0],b[1]-a[1],(b[2]-a[2])/HZ);
          const rise=lean+seed*1.87,proj=dir[0]*cos(rise)+dir[1]*sin(rise);
          const t=norm(cos(rise)-proj*dir[0],sin(rise)-proj*dir[1],-proj*dir[2]);
          const q=[dir[1]*t[2]-dir[2]*t[1],dir[2]*t[0]-dir[0]*t[2],dir[0]*t[1]-dir[1]*t[0]];
          return Array.from({length:n},(_,k)=>{
            const u=TAU*k/n+.08*j,r=rad[j]*s*(1+.059*cos(3*u+seed));
            return p.map((x,h)=>x+r*(t[h]*cos(u)+q[h]*sin(u))*(h===2?HZ:1));
          });
        });
        loft(m,skin,j=>mix(tone,bark,[.579,.421,.233,.125,.093][j]),M.bark);
      };
      for(const [j,k,h,arc]of [[0,3,.549,-.113],[1,4,.734,.118],[5,2,.903,.104]]){
        // 第一圈完全埋入当前截面。按枝条朝向把起点挪进皮下会在斜生叉口留下黑色切环。
        const {mid}=end(j),off=end(k).mid,H=forkH*h;
        const row=shape.findIndex(v=>v[0]>=H),a=shape[row-1],b=shape[row],t=(H-a[0])/(b[0]-a[0]);
        const root=[x+a[4]+(b[4]-a[4])*t,y+a[3]+(b[3]-a[3])*t,z+H];
        const collar=j===5?[x+profile.at(-1)[4],y+profile.at(-1)[3],z+forkH+.093]:
          fork(root,mid,arc,.216);
        const joint=fork(collar,mid,arc*.91,j===0?.382:j===1?.294:.518);
        const elbow=fork(joint,mid,-arc*.338,.578);
        branch([root,collar,joint,elbow,mid],[.085,.145,.124,.087,.066],8,j);
        const stem=fork(joint,off,-arc*.889,.412);
        branch([joint,stem,off],[.063,.076,.058],6,k);
      }
    }
    for(let j=0;j<(rich?60:13);j++){
      const seed=rich?j+57:j,h=.761+R(seed+372)*(forkH-1.407);
      const a=seed*2.4+lean,arc=(rich?.051:.163)+R(seed+181)*(rich?.189:.275);
      const len=(rich?.013:.027)+R(seed+93)*(rich?.041:.052);
      let p,q;
      const steps=rich?3:5;
      for(let l=0;l<=steps;l++){
        const t=l/steps,u=a+arc*(2*t-1),v=h+.045*(t-.5)+.025*sin(t*4+j);
        const c=at(u,v,.0046),d=at(u,v+len*(.217+.761*sin(PI*t)),.006);
        if(l)m.quad(p,c,d,q,rich?mix(tone,knot,.341+.252*R(seed)):knot,M.bark);
        p=c;q=d;
      }
    }
    if(!rich)return;
    // 修枝后的愈伤沿横纹闭合。每一圈按实际树干表面求位置，贴近看也没有横穿断口的扁片。
    for(const [a,h] of [[2.091,forkH*.713],[2.733,forkH*.43]]){
      const span=.281+.077*sin(a*4.7),rings=13;
      const spot=(j,r,d,fall)=>{
        const b=TAU*j/rings,grain=1+.083*cos(b*5+a)+.091*sin(3*b+a);
        const x=cos(b)*r*grain,t=sin(b)*r*grain;
        return at(a+span*x+.042*r*t,h+.129+.193*t-.051*x+.012*fall,d+.0031*r*sin(3*b));
      };
      const layers=[[1.206,-.006,0],[1,.013,0],[.773,.026,.2],[.603,.018,.4],[.388,.014,.3],[.063,.012,.3]];
      const rows=layers.map(row=>Array.from({length:rings},(_,j)=>spot(j,...row)));
      loft(m,rows,j=>[tone,mix(tone,knot,.535),knot,'#735b47','#ac8c69','#74584a'][j],M.bark);
      const center=spot(0,0,.012,.3);
      for(let j=0;j<rings;j++)m.tri(rows.at(-1)[j],rows.at(-1)[(j+1)%rings],center,knot,M.bark);
    }
    // 雨后翘起的浅皮下能看到一层偏暖的韧皮部。纹路比人眼高度的旧枝领更细。
    for(let j=0;j<13;j++){
      const a=R(j+231)*TAU,h=.775+R(j+276)*(forkH-1.719),arc=.217+.361*R(j+346);
      const ivory=mix(tone,'#fae7ca',.292+.197*R(j+75));
      let A,B,C;
      for(let k=0;k<6;k++){
        const t=k/5,b=a+arc*t,y=h+.079*sin(3*t+j)+.053*t,lip=sin(PI*t);
        const inner=at(b,y,.0017),l=at(b,y+.032+.056*lip,.003+.016*lip),r=at(b,y+.032+.029*lip,.005+.027*lip);
        if(k){
          m.quad(A,inner,l,B,mix(knot,'#c79e7a',.346),M.bark);
          m.quad(B,l,r,C,ivory,M.bark);
        }
        A=inner;B=l;C=r;
      }
    }
    let p=at(2.342,.012,-.015);
    for(let j=0;j<29;j++){
      const h=.121+j*(forkH-.477)/28,a=2.33+.517*sin(.453*j+.746)+.436*sin(.193*j);
      const root=at(a,h,.006),leaf=frame(world,...root,a-PI*.5);
      m.stem(p,root,.011,.009,'#6d6943',M.bark,3);p=root;
      if(j%6===1||j%8===4)continue;
      const g=winter?mix('#354c4a','#718778',.578*R(j+17)):
        mix('#304c44','#819253',.123+.423*R(17+j)+.149*j/28);
      const side=j%2?-1:1,r=.141+.074*R(j+456),angle=.324+.846*R(j+621);
      vineLeaf(m,leaf,0,0,0,side,r,angle,g,true,true);
      if(R(67+j)>.512)vineLeaf(m,leaf,0,0,0,-side,r*.843,angle+.213,mix(g,'#86925d',.144),true,true);
    }
  }
  function streetBark(m,i,x,y,z,profile,bark,pattern,lean,birch,R){
    // 站口老橡树离相机最近。保留根与大分叉位置，圆顺纵向截面，树皮沿实际三角形攀附。
    if(i===18){
      const original=profile,rows=[];
      for(let k=0;k<original.length-1;k++){
        const q=original[k],r=original[k+1],a=k?original[k-1]:q,b=original[k+2]||r;
        for(const t of [0,.5]){
          rows.push(q.map((v,j)=>{
            if(!j)return v*(1-t)+r[0]*t;
            const m=(r[j]-a[j])/(r[0]-a[0]),n=(b[j]-q[j])/(b[0]-q[0]);
            return v+(r[j]-v)*t*t*(3-2*t)+t*(1-t)*((1-t)*m-t*n)*(r[0]-q[0]);
          }));
        }
      }
      rows.push(original.at(-1));
      profile=rows;
    }
    const n=trunkFacets(i),ring=profile.map(([h,w,d,b,a])=>Array.from({length:n},(_,k)=>{
      const u=TAU*k/n;
      return [x+a+w*cos(u),y+b+d*sin(u),z+h];
    }));
    loft(m,ring,k=>mix(bark,pattern,k<2?.237:.064),M.bark,true);
    const cap=profile.at(-1)[0];
    for(let k=0;k<(birch?13:i===18?14:5);k++){
      const a=lean+k*2.4,u=((a/TAU)%1+1)%1*n,j=Math.floor(u),side=(j+1)%n;
      const b=.134+.712*R(98+k),h=.583+R(k+77)*(cap-1.296);
      const mark=(l,d,delta)=>{
        const target=h+d,r=profile.findIndex(row=>row[0]>target);
        const t=(target-profile[r-1][0])/(profile[r][0]-profile[r-1][0]);
        const p=ring[r-1],q=ring[r],s=b+l;
        const v=p[j].map((w,o)=>t<=s?w*(1-s)+p[side][o]*(s-t)+q[side][o]*t:
          w*(1-t)+q[side][o]*s+q[j][o]*(t-s));
        v[0]+=delta*cos(a);v[1]+=delta*sin(a);return v;
      };
      const w=birch?min(.303,b-.03,.97-b):.041;
      const len=birch?.033+.036*R(k+69):.147+.176*R(k+113);
      const low=mark(0,-.26*len,.0041),high=mark(-.011,.76*len,.004);
      const edge=mix(pattern,bark,.191+.341*R(k+191));
      const d=birch?.024:len;
      m.quad(mark(-w,-d,.004),low,high,mark(-w*.898,-d+.38*len,.0041),edge,M.bark);
      m.quad(low,mark(w,d*.587,.004),mark(w*.79,d*.587+.319*len,.0041),high,edge,M.bark);
    }
  }
  // 积雪压弯的侧梢从真实主杈生出，过弯几道截面共法线，保留夏天分叉及末端高度。
  function ladenArm(m,fork,e,s,bark){
    const {mid,tip,a}=e;
    const via=(p,q)=>p.map((x,k)=>.5*x+.5*q[k]+.118*(mid[k]-.5*(fork[k]+tip[k])));
    const path=[fork,via(fork,mid),mid,via(mid,tip),tip],rings=[];
    const radius=[.128,.107,.081,.057,.037];
    for(let i=0;i<path.length;i++){
      const p=path[i],b=path[max(0,i-1)],c=path[min(4,i+1)];
      const x=c[0]-b[0],y=c[1]-b[1],z=(c[2]-b[2])/HZ;
      const h=hypot(x,y,z)||1,dx=x/h,dy=y/h,dz=z/h;
      const tx=-sin(a),ty=cos(a),bias=dx*tx+dy*ty,n=hypot(tx-bias*dx,ty-bias*dy,bias*dz)||1;
      const u=(tx-bias*dx)/n,v=(ty-bias*dy)/n,w=-bias*dz/n;
      const row=[];
      for(let k=0;k<4;k++){
        const phi=k*PI*.5+.436,r=radius[i]*s;
        const P=r*cos(phi),Q=r*sin(phi);
        row.push([p[0]+u*P+(dy*w-dz*v)*Q,p[1]+v*P+(dz*u-dx*w)*Q,p[2]+(w*P+(dx*v-dy*u)*Q)*HZ]);
      }
      rings.push(row);
    }
    loft(m,rings,bark,M.bark);
  }
  function arboretum(m,o){
    const trees=[],winter=o.snow||o.season==='winter',spring=o.season==='spring',autumn=o.season==='autumn';
    const sw=m.sway;
    for(const [i,[x,y,s]] of grove.entries()){
      const {key,R,z,birch,flower,leaves,bark,pattern,lean,profile,forkH,fork,end}=treePlan(i,winter,spring,autumn);
      m.pk(PP.DEST.PK.tree+i);
      trees.push([x,y,birch?'birch':'oak',z]);
      treeWell(m,x,y,z,s,i,winter,spring,autumn);
      if(i===1)quayBirch(m,i,{profile,z,bark,forkH,R,lean,end},false,winter);
      else streetBark(m,i,x,y,z,profile,bark,pattern,lean,birch,R);
      const count=6;
      for(let j=0;j<count;j++){
        const joint=end(j),{a,tip,mid,rad,branch,wide,high}=joint;
        if(winter&&i!==1)ladenArm(m,fork,joint,s,bark);
        else{
          if(i!==1)m.stem(fork,mid,.127*s,.072*s,bark,M.bark,6);
          m.stem(mid,tip,.078*s,.037*s,bark,M.bark,5);
        }
        m.stem(mid,branch,.051,.021,bark,M.bark,4);
        m.sway=.001+4/24;
        if(winter)winterSpray(m,i,j,joint,0);
        else crown(m,tip,a,rad,wide,high,leaves,key+11*j,spring&&flower,winter,i===3,false,birch);
        m.sway=sw;
      }
      m.pk(0);
    }
    PP.SEAWALL?.landmark(m,o,trees);
    PP.DEST.restoreTrees('metro',trees);
  }
  // 拾取后立刻收起树下的两根干枝，与原有的半小时拾取间隔同步。
  function brushwood(m,o){
    PP.SEAWALL?.branches(m,o,grove.length);
    const picked=PP.G?.save?.econ?.branchTimes,now=Date.now();
    for(const [i,[u,v,s]] of grove.entries()){
      if(o.player&&hypot(u-o.player.u,v-o.player.v)>7.11||now-(picked?.['metro.'+i]||0)<1800000)continue;
      const p=at(u,v,floor(u,v)+(i>=6?.094:.197),i*.67);
      m.pk(PP.DEST.PK.tree+i);
      for(let j=0;j<2;j++){
        const y=.33*s+j*.081;
        tube(m,p,[-.224*s,y,.002],[.274*s,y-.044,.017],.019,.027,WALNUT,M.plank,4);
        tube(m,p,[-.016*s,y-.02,.008],[.165*s,y+.061,.037],.022,.011,'#a37b59',M.plank,4);
      }
      m.pk(0);
    }
  }

  // 驿站售卖活河虾。三排四列错开身长，每只虾跟随自己的水流摆尾，
  // 水草和增氧管留在两端。售罄只剩水草、气泡，补货后重新游回视野。
  function fry(m,o){
    const s=sites[4],q=o.player,t=o.t||0;
    if(q&&hypot(q.u-s.cx,q.v-s.cy)>10.36)return;
    const f=s.pt,count=quantity('bait_shrimp',12);
    m.pk(7404);
    for(let i=0;i<count;i++){
      const row=ir(i/4),a=t*(.777+.013*i)+i*1.763;
      const x=-1.632+.238*(i%4-1.5)+.041*sin(a),y=-.675+.206*(row-1)+.073*cos(a);
      const z=4.969+row*.28+.07*sin(a*1.179+i);
      // 缸内速度先从货架局部坐标转回街道坐标，再令头部沿轨迹切线转向。
      const vx=.041*cos(a),vy=-.073*sin(a);
      const fwd=Math.atan2(-s.dx*vx+s.dy*vy,s.dy*vx+s.dx*vy);
      const g=at(...f(x,y,z),fwd),ink=['#ebc588','#d79a69','#cfb082','#c3825b'][i%4];
      const shell=mix(ink,IVORY,.32),tail=sin(t*6.93+i)*.088;
      turn(m,g,0,.021,0,[[0,.029,.049],[.056,.043,.064],[.109,.028,.044],[.131,.013,.02]],shell,M.flat,6);
      for(let j=0;j<3;j++){
        const k=-j*.033;
        tube(m,g,[0,k,.062-j*.024],[tail*.12,k-.033,.046-j*.029],.032-.006*j,.027-.006*j,j%2?shell:ink,M.flat,4);
      }
      for(const sign of [-1,1]){
        const a=g(sign*.018,.068,.088);
        m.tri(a,g(sign*.04,.074,.119),g(sign*.029,.089,.067),DARK,M.flat);
        m.tri(g(0,-.089,-.031),g(sign*.039,-.135,-.093+tail),g(0,-.147,-.117+tail),ink,M.flat);
        m.tri(a,g(sign*.032,.072,.11),g(sign*.052,.138,.167+.37*tail),shell,M.flat);
        m.tri(g(sign*.028,.012,.034),g(sign*.034,-.002,.034),g(sign*.058,-.034,-.078+.26*tail),ink,M.flat);
      }
    }
    for(let j=0;j<6;j++){
      const a=(t*.535+j*.174)%1;
      oval(m,f,-2.107+.041*sin(a*12),-.987,4.678+a*1.126,.014,.013,.033,'#e1f4e7',M.flat,5,2);
    }
    m.pk(0);
  }

  // 屋后连着实际生产面。秤的左边看价，右边送菜，过道里让出推筐和取货的宽度。
  function produceHall(m,s){
    const {pt:f,d,w}=s,oak=wood[0],y=-d+.329,x=-2.496;
    const B=(...args)=>box(m,f,...args);
    B(-w+.191,y-.142,9.268,w-.194,y+.076,9.544,oak,M.plank);
    for(const u of [-w+.23,-1.374,1.294,w-.213]){
      B(u-.07,y-.124,2.321,u+.071,y+.02,10.312,oak,M.plank);
    }
    B(x-.755,y+.034,4.262,x+.758,y+.136,8.112,WALNUT,M.plank);
    quad(m,f,x-.668,y+.146,4.471,x+.662,y+.146,7.921,'#405957');
    for(const k of [-1,1])tube(m,f,[x+k*.622,y+.096,8.104],[x+k*.27,y+.049,9.462],.023,.023,SAND,M.bark,4);
    for(let j=0;j<4;j++){
      const z=4.851+j*.791;
      disc(m,f,x-.434,y+.154,z,.086,.203,j%2?'#e2b269':'#b2bd82',M.flat,6);
      for(let k=0;k<=j;k++)quad(m,f,x+.489-k*.124,y+.154,z-.142,x+.44-k*.124,y+.154,z+.143,IVORY);
      quad(m,f,x-.298,y+.154,z-.033,x-.086,y+.154,z+.031,'#b7c5ab');
    }
    const v=-d/3,t=11.842,l=-2.601;
    B(l,v-.087,t-.163,l+2.147,v+.066,t+.113,oak,M.plank);
    for(let j=0;j<9;j++){
      const u=l+.022+j*.234,h=t-1.406+.091*abs(j-4),c=j%2?'#779b8f':'#ead9b5';
      quad(m,f,u,v+.084,h,u+.218,v+.084,t-.018,c,M.cloth);
      m.tri(f(u,v+.084,h),f(u+.218,v+.084,h),f(u+.108,v+.097,h-.191),c,M.cloth);
    }
  }
  function dryingHerbs(m,s){
    const {pt:f,d}=s,y=-d+.329;
    // 麦穗、百里香、月桂由同一根檩条垂下。穗轴和叶脉用墙面的局部坐标，穗须垂在叶尖下。
    for(let j=0;j<3;j++){
      const u=1.742+j*.672,z=8.613-.528*(j%2),r=y+.091;
      const ribbon=['#9f6947','#746081','#7a694a'][j];
      tube(m,f,[u,y+.058,9.503],[u,r,z-.05],.019,.016,SAND,M.bark,4);
      for(let k=0;k<5;k++){
        const a=k-2,reach=.082+.023*random(k,j),swing=.052*sin(k*2.418+j);
        const len=1.044+.568*random(j+.44,k),stalk=q=>[u+a*reach*q*(.639+.361*q),r+swing*q,z+.131-len*q];
        const p=(q,d=0,h=0,v=0)=>{
          const [x,y,z]=stalk(q);
          return f(x+d,y+v,z+h);
        };
        const stem=j?'#667053':'#a68b57';
        tube(m,f,stalk(0),stalk(.516),.011,.012,stem,M.bark,3);
        tube(m,f,stalk(.516),stalk(1),.012,.007,stem,M.bark,3);
        // 叶柄贴回主茎。正面叶脉受天光，折向墙面的一侧更深。
        const leaf=(q,side,w,l,c)=>{
          const h=.66*l,d=side*w,b=swing*.63+.013*side;
          const root=p(q),tip=p(q,d,-l,b),ridge=p(q,d*.576,-.462*h,b+.023);
          const left=p(q,d*.368,-.72*h,b),right=p(q,d*.721,-.258*h,b);
          const lit=mix(c,IVORY,.16);
          m.tri(root,left,ridge,c,M.leaf);
          m.tri(left,tip,ridge,c,M.leaf);
          m.tri(root,ridge,right,lit,M.leaf);
          m.tri(right,ridge,tip,lit,M.leaf);
        };
        if(j===0){
          leaf(.51,a>0?1:-1,.116,.556,'#8e874f');
          for(let h=0;h<5;h++){
            const sign=h%2?-1:1,dy=-.068*h,skew=a*.016*h/4;
            const A=p(1,skew,dy+.067),B=p(1,skew+.042*sign,dy-.024),C=p(1,skew+.025*sign,dy-.169),D=p(1,skew-.007*sign,dy-.071,.027);
            m.tri(A,B,D,h%3?'#bb8844':'#d1a15e',M.flat);
            m.tri(D,B,C,'#d6b06c',M.flat);
            m.tri(B,C,p(1,skew+sign*.071,dy-.303),'#ba944d',M.flat);
          }
        }else if(j===1){
          for(let g=0;g<3;g++){
            const q=.327+.225*g;
            for(const sign of [-1,1])leaf(q,sign,.092+.026*random(a,g),.274,'#647454');
          }
          for(let h=0;h<5;h++){
            const sign=h%2?-1:1,dy=-.042*h;
            m.quad(p(1,0,dy+.069),p(1,sign*.041,dy-.017,.008),p(1,sign*.021,dy-.093,.019),
              p(1,-sign*.022,dy-.04,.016),h%2?'#ac8194':'#916676',M.flat);
          }
        }else{
          for(let h=0;h<4;h++){
            const q=.293+.228*h;
            leaf(q,h%2===0?1:-1,.171+.031*random(k,h),.384+.104*random(h,k),k%2?'#456650':'#5c714d');
          }
        }
      }
      spire(m,f,u,r,z-.072,z+.061,.059,.057,ribbon,M.cloth,6);
      spire(m,f,u,r,z-.103,z-.058,.056,.051,SAND,M.bark,6);
      for(const k of [-1,1])m.tri(f(u,r+.058,z),f(u+.125*k,r+.073,z-.222),f(u+.031*k,r+.064,z+.047),ribbon,M.cloth);
    }
  }
  function bakeHall(m,s){
    const {pt:f,d}=s,y=-d+.591,B=(...args)=>box(m,f,...args);
    // 两窑并入同一条烟道，再从磨塔背风的一侧分成高低两个烟囱。窑火仍从营业排班读取。
    const brick='#9c5d42',clay='#c08a65',grout='#754737';
    B(-3.109,y-.351,7.996,3.138,y+.171,9.529,brick,M.stone);
    B(-3.173,y-.357,9.281,3.189,y+.283,9.593,mix(clay,SAND,.631),M.stone);
    B(1.285,y-.384,9.474,3.37,y+.299,12.121,mix(clay,grout,.278),M.stone);
    for(const k of [-1,1]){
      const x=k*2.344;
      B(x-.766,y-.398,.053,x+.765,y+.184,8.848,grout,M.stone);
      B(x-.829,y-.412,.061,x+.821,y+.263,.764,clay,M.stone);
      for(let j=0;j<12;j++){
        const z=.799+j*.669;
        const split=(j%2?-.29:.289)*k,mid=x+split;
        quad(m,f,x-.757,y+.195,z,mid-.022,y+.195,z+.619,mix(brick,clay,.18+.373*random(j,k)),M.stone);
        quad(m,f,mid+.02,y+.194,z,x+.757,y+.194,z+.619,mix(brick,clay,.14+.392*random(j,k*2)),M.stone);
      }
      B(x-.845,y-.067,4.588,x+.846,y+.418,4.891,'#b08d6e',M.stone);
      B(x-.549,y+.203,4.886,x+.549,y+.218,6.761,SLATE,M.metal);
      disc(m,f,x,y+.221,6.686,.538,1.327,SLATE,M.metal,14);
      arch(m,f,x,y+.329,6.682,.539,1.342,.146,.131,clay,M.stone,9);
      for(const side of [-1,1])B(x+.54*side,y+.211,4.881,x+.684*side,y+.331,6.683,clay,M.stone);
      // 拉手在窑窗上沿。下沿的挡柴栅压在余烬前，冷炉仍有炉条和风门。
      B(x-.394,y+.222,5.512,x+.389,y+.256,6.807,DARK,M.metal);
      for(const a of [-.439,.392])B(x+a,y+.218,5.416,x+a+.045,y+.326,6.922,STEEL,M.metal);
      B(x-.435,y+.216,5.431,x+.436,y+.321,5.555,STEEL,M.metal);
      B(x-.435,y+.216,6.784,x+.434,y+.319,6.893,STEEL,M.metal);
      for(const k of [-1,1])B(x+k*.313-.034,y+.211,6.867,x+k*.313+.034,y+.395,7.121,DARK,M.metal);
      tube(m,f,[x-.369,y+.381,7.031],[x+.366,y+.381,7.031],.043,.043,BRASS);
      for(let j=0;j<4;j++){
        const u=x-.292+.194*j;
        B(u-.014,y+.294,5.531,u+.014,y+.332,5.886,DARK,M.metal);
      }
      B(x-.402,y+.313,5.592,x+.406,y+.349,5.658,STEEL,M.metal);
      for(let j=0;j<3;j++)disc(m,f,x-.173+j*.173,y+.229,5.172,.049,.143,DARK,M.flat,7);
      B(x-.281,y+.221,5.021,x+.274,y+.268,5.154,STEEL,M.metal);
      disc(m,f,x,y+.271,5.123,.034,.083,BRASS,M.metal,7);
      // 下层铺石板，第二层木料搁在下层两根之间的凹口里。
      quad(m,f,x-.511,y+.217,1.136,x+.511,y+.217,3.874,mix(DARK,SLATE,.234),M.flat);
      B(x-.577,y+.199,1.121,x+.582,y+.392,1.371,clay,M.stone);
      for(let j=0;j<5;j++){
        const u=x-.326+j%3*.326+(j>=3?.163:0),z=1.729+(j>=3?.551:0),v=y+.361-.069*random(k,j);
        const point=(i,d)=>f(u+.1461*cos(i*PI/4),d,z+.358*sin(i*PI/4));
        const bark=j%2?'#85604b':'#684536';
        for(let n=0;n<8;n++){
          m.quad(point(n,y+.212),point(n+1,y+.212),point(n+1,v),point(n,v),bark,M.bark);
          m.tri(point(n,v),point(n+1,v),f(u,v,z),bark,M.bark);
        }
        disc(m,f,u,v+.003,z,.135,.331,j%2?'#af8053':'#b88c5e',M.flat,8);
        disc(m,f,u+.014,v+.006,z-.036,.066,.152,'#976a42',M.flat,7);
        m.tri(f(u+.127,v+.008,z+.064),f(u+.028,v+.008,z+.024),f(u+.124,v+.008,z+.098),'#6c493a',M.flat);
      }
    }
    // 长柄面包铲从柄颈过渡到薄圆铲口。挂钩从灰墙伸到握把两侧，留出上提的行程。
    const x=3.519,v=y+.034;
    tube(m,f,[x+.092,v,.052],[x,v,6.271],.048,.039,wood[1],M.plank,6);
    for(const a of [-.067,.067])B(x+a-.009,y-.411,5.276,x+a+.023,v+.063,5.351,STEEL,M.metal);
    B(x-.076,v+.035,5.279,x+.091,v+.078,5.428,STEEL,M.metal);
    const rings=[[5.951,.052],[6.175,.107],[6.296,.196],[6.493,.243],[7.026,.225],[7.187,.179],[7.274,.087]];
    const edge=(i,k,b=0)=>f(x+k*rings[i][1],v+b,rings[i][0]);
    for(let i=1;i<rings.length;i++){
      const p=i-1;
      for(const k of [-1,1]){
        m.quad(edge(p,k,.035),edge(p,k,-.025),edge(i,k,-.025),edge(i,k,.035),'#805640',M.plank);
        m.quad(edge(p,0,.041),edge(p,k,.035),edge(i,k,.035),edge(i,0,.041),k<0?'#bb8958':'#c89561',M.plank);
      }
      m.quad(edge(p,-1,-.025),edge(p,1,-.025),edge(i,1,-.025),edge(i,-1,-.025),'#946740',M.plank);
    }
    for(const i of [0,rings.length-1])m.quad(edge(i,-1,-.025),edge(i,1,-.025),edge(i,1,.035),edge(i,-1,.035),SAND,M.plank);
    for(const h of [6.066,6.233])disc(m,f,x,v+.046,h,.021,.052,STEEL,M.metal,7);
  }
  function pottingHall(m,s){
    const {pt:f,d,w}=s,x=w-1.373,y=-d+.686,oak=wood[2];
    const B=(...args)=>box(m,f,...args);
    // 屋脊斜向雨槽引到窗边，水面和龙头在同一座陶盆上，储水处不伸进店员的通道。
    B(x-1.131,y-.455,.052,x+1.068,y+.398,2.581,'#898d78',M.stone);
    B(x-1.221,y-.464,2.537,x+1.117,y+.439,2.798,'#a5a48c',M.stone);
    // 不盖住空盆。内胆一路收到盆底，空盆也能看到凹下去的釉面。
    turn(m,f,x+.109,y,2.791,[[0,.242,.212],[.437,.692,.335],[.528,.691,.33],[.592,.624,.297],
      [.538,.591,.284],[.384,.57,.272],[.112,.281,.208],[.102,.038,.019]],
      j=>j<2?'#60837d':j>=5?'#557060':'#a7c0ab',M.plaster,18,false);
    patch(m,f,x+.067,y-.024,x+.151,y+.024,2.893,'#557060',M.plaster);
    const u=x+.932,v=y-.239;
    // 支管弯头的每个截面都垂直于流向。纵向用真实高度单位，转角不出现扁片或折缝。
    spire(m,f,u,v,4.632,9.419,.069,.066,'#62766c',M.metal,10);
    const R=.137,dx=u-x-.267,dy=v-y,L=hypot(dx,dy),ex=dx/L,ey=dy/L;
    const ring=(t,a,h)=>Array.from({length:9},(_,j)=>{
      const q=TAU*j/9,r=.062*sin(q),along=a+r*sin(t),b=.062*cos(q);
      return f(x+.267+ex*along-ey*b,y+ey*along+ex*b,h-HZ*r*cos(t));
    });
    const bends=[ring(0,L,4.988)];
    for(let i=0;i<=4;i++){
      const t=PI*i/8;
      bends.push(ring(t,R*(1-sin(t)),4.988-HZ*R*(1-cos(t))));
    }
    bends.push(ring(PI*.5,0,4.481));
    loft(m,bends,'#62766c',M.metal);
    spire(m,f,x+.267,y,4.397,4.562,.088,.079,BRASS,M.metal,8);
    for(const h of [4.631,7.816])B(u-.087,-d+.152,h,u+.081,v+.085,h+.198,BRASS,M.metal);
    for(const h of [5.462,6.428])spire(m,f,u,v,h,h+.124,.104,.103,BRASS,M.metal,7);
    tube(m,f,[u,v,5.523],[u,v+.214,5.523],.048,.056,BRASS,M.metal,7);
    // 活水嘴保留一圈暗孔，下沿有滴水的亮边。铸铜手轮的辐条留着穿手的空档。
    spire(m,f,x+.267,y,4.389,4.42,.061,.065,'#344648',M.flat,9);
    spire(m,f,x+.267,y,4.436,4.477,.093,.091,'#ba874d',M.metal,10);
    const wheel=(k,R,h=0)=>f(u+R*cos(k),v+.206+h,5.523+HZ*R*sin(k));
    for(let i=0;i<16;i++){
      const A=i*TAU/16,D=(i+1)*TAU/16;
      m.quad(wheel(A,.113),wheel(A,.146),wheel(D,.146),wheel(D,.113),'#81452f',M.flat);
      m.quad(wheel(A,.146,-.031),wheel(D,.146,-.031),wheel(D,.146),wheel(A,.146),'#b06640',M.metal);
      if(i%4===0)m.stem(wheel(A,.029),wheel(A,.119),.017,.012,BRASS,M.metal,5);
    }
    disc(m,f,u,v+.219,5.523,.056,.134,BRASS,M.metal,7);
    // 后窗下留一排分种用的小纸袋，与门旁的鲜切花错开。
    B(-3.694,-d+.224,3.498,-1.335,-d+.791,3.716,oak,M.plank);
    for(const a of [-3.469,-1.519])tube(m,f,[a,-d+.152,2.621],[a,-d+.683,3.517],.056,.053,oak,M.plank,4);
    for(let j=0;j<4;j++)bag(m,f,-3.343+j*.544,-d+.506,3.716,j+1);
    for(const [u,v,h] of [[-w+.816,-d/3,8.413],[-w+1.366,d/3,8.971],[w-.781,d/3,9.061]]){
      for(let k=0;k<3;k++){
        const a=TAU*k/3;
        tube(m,f,[u,v,10.387],[u+.311*cos(a),v+.311*sin(a),h+.44],.013,.012,STEEL,M.metal,4);
      }
      turn(m,f,u,v,h,[[0,.166],[.151,.249],[.438,.32],[.509,.319],[.516,.277],[.459,.244]],
        j=>j<2?'#a96b4d':j>3?'#584535':'#d4aa75',M.stone,8);
      for(let k=0;k<6;k++){
        const a=k*2.399+h;
        m.leaf(f(u+.163*cos(a),v+.163*sin(a),h+.488),a,.538,.284,k%2?'#547453':'#91a566',.638);
      }
      for(let k=0;k<3;k++){
        const a=k*2.397+h;
        let p=f(u+.207*cos(a),v+.207*sin(a),h+.478);
        for(let j=0;j<3+(k%2);j++){
          const q=f(u+cos(a)*(.314+.068*sin(j)),v+.369*sin(a),h+.444-.386*j);
          m.stem(p,q,.011,.01,'#577052',M.leaf,3);
          m.leaf(q,a+j*1.683,-.757,.273,j%2?'#51714d':'#98a867',.336);p=q;
        }
      }
    }
  }
  function dyerHall(m,s){
    const {pt:f,d}=s,oak=wood[3],y=-d+.438;
    const B=(...args)=>box(m,f,...args);
    // 色样由后墙一侧木枋出挑，另一边的拱窗给桌上的梭子采光。
    const dyes=['#466778','#935b4f','#b38954','#67785b','#69637b'];
    for(const x of [1.331,3.622])B(x-.073,-d+.151,9.441,x+.071,y+.282,9.723,oak,M.plank);
    tube(m,f,[1.224,y+.173,9.524],[3.731,y+.173,9.524],.061,.059,BRASS,M.metal,7);
    for(let j=0;j<5;j++){
      const x=1.575+j*.443,h=3.691+1.722*random(j,124);
      const p=(t,z,v=0)=>f(x+(t-.5)*.418,y+.229+.058*cos(t*7.89)+v,z);
      for(let k=0;k<7;k++){
        const a=k/7,b=(k+1)/7;
        const c=mix(dyes[j],DARK,.084+.12*sin((a+b)*4.17));
        m.quad(p(a,h),p(b,h),p(b,9.572),p(a,9.572),c,M.cloth);
        for(const t of [.159,.349]){
          m.quad(p(a,h+t,.007),p(b,h+t,.007),p(b,h+t+.083,.007),p(a,h+t+.083,.007),PEARL,M.cloth);
        }
      }
    }
    for(let k=0;k<39;k++){
      const x=.258+.036*k;
      patch(m,f,x,-.204,x+.012,k%5===0?-.079:-.131,4.312,SLATE,M.metal);
    }
  }
  function harbourHall(m,s){
    const {pt:f,d,w}=s,x=2.393,y=-d+.483,oak=wood[4];
    // 航图钉在两道托木上，整张纸都压在斜撑的外侧。取实际山港的北岸、南岸与栈桥。
    for(const h of [4.476,8.828])box(m,f,x-1.046,-d+.188,h,x+1.042,y-.012,h+.173,oak,M.plank);
    box(m,f,x-1.031,y-.026,4.17,x+1.029,y+.031,9.258,oak,M.plank);
    quad(m,f,x-.954,y+.046,4.378,x+.951,y+.046,9.064,'#cdb890',M.flat);
    for(const k of [-1,1])timber(m,f,k*(w-.179),-d+.311,4.134,k*1.261,-d+.304,10.311,.163,.136,oak);
  }
  function chartAndLines(m,s){
    const {pt:f,d,w}=s,x=2.393,y=-d+.483,oak=wood[4];
    const ink='#695443',sea='#699696',W=.89,H=2.17;
    const chart=(u,v,b=.058)=>f(x+W*(u-24)/42,y+b,6.73-H*(v-20)/42);
    // 用平地坐标在逐段找出水际，沿等高线铺色。水面够浅时保留浅滩暖色。
    for(let i=0;i<32;i++)for(let j=0;j<32;j++){
      const u=i*2.625-18,v=j*2.625-22;
      const cell=[[u,v],[u+2.625,v],[u+2.625,v+2.625],[u,v+2.625]].map(([a,b])=>[a,b,C.floor(a,b)]);
      if(cell.every(p=>p[2]>.01733))continue;
      const ring=[];
      for(let k=0;k<4;k++){
        const a=cell[k],b=cell[(k+1)%4];
        if(a[2]<=.01733)ring.push(chart(a[0],a[1]));
        if((a[2]>.01733)!==(b[2]>.01733)){
          const q=(.01733-a[2])/(b[2]-a[2]);
          ring.push(chart(a[0]+(b[0]-a[0])*q,a[1]+(b[1]-a[1])*q));
        }
      }
      const tint=mix(sea,SAND,max(0,min(.393,.26+.039*C.floor(u+1.3125,v+1.3125))));
      for(let k=2;k<ring.length;k++)m.tri(ring[0],ring[k-1],ring[k],tint,M.flat);
    }
    for(let j=1;j<8;j++){
      const x0=x+W*(j/4-1),h=6.73+H*(j/4-1);
      quad(m,f,x0,y+.066,4.561,x0+.003,y+.066,8.896,'#92896e');
      quad(m,f,x-W,y+.066,h,x+W,y+.066,h+.009,'#92896e');
    }
    // 过主桥到海边，航线从码头外向东延伸。风向玫瑰放在图边，不遮住海口。
    const band=(a,b,t,c,h)=>{
      const x=b[0]-a[0],v=b[1]-a[1],len=hypot(x,v);
      if(len<.002)return;
      const p=(q,k)=>chart(q[0]-k*t*v/len,q[1]+k*t*x/len,h);
      m.quad(p(a,1),p(b,1),p(b,-1),p(a,-1),c,M.flat);
    };
    // 所有街巷、三座桥与十六户同时入纸，西岸小桥不再落在框外。
    const drawn=new Set();
    for(const lane of C.lanes)for(let j=1;j<lane.length;j++){
      const a=lane[j-1],b=lane[j],key=a[0]<b[0]||a[0]===b[0]&&a[1]<b[1]?[a[0],a[1],b[0],b[1]]:[b[0],b[1],a[0],a[1]];
      const id=key.join(',');
      if(!drawn.has(id)){drawn.add(id);band(a,b,.177,'#996d4b',.069);}
    }
    for(const b of C.bridges)band(b.a,b.b,.375,ink,.073);
    for(const b of C.homes){
      const house=!C.lots.includes(b);
      const p=chart(b.cx,b.cy,.082),g=(a,v)=>[p[0]+s.dy*a,p[1]-s.dx*a,p[2]+v];
      if(house){
        m.quad(g(-.018,.043),g(.018,.043),g(.018,-.044),g(-.018,-.044),'#516f58',M.flat);
      }else{
        m.quad(g(0,.092),g(.034,0),g(0,-.088),g(-.034,0),'#914836',M.flat);
      }
    }
    for(let j=0;j<8;j++){
      const a=40.139+2.351*j,b=23.351+4.037*sin(.573*j+1.962);
      band([a,b],[a+1.361,23.351+4.037*sin(.573*(j+.581)+1.962)],.239,IVORY,.077);
    }
    const u=x+.516,h=8.42;
    disc(m,f,u,y+.098,h,.186,.456,'#435c61',M.flat,16);
    disc(m,f,u,y+.102,h,.162,.396,'#607376',M.flat,16);
    for(let k=0;k<8;k++){
      const a=TAU*k/8;
      const p=(q,r)=>f(u+.667*cos(q)*r,y+.115,h+1.634*sin(q)*r);
      m.tri(p(a,k%2?.17:.267),p(a-.38,.084),p(a,.001),k%2?BRASS:SAND,M.flat);
      m.tri(p(a,k%2?.17:.267),p(a,.001),p(a+.38,.084),IVORY,M.flat);
    }
    for(const k of [-1,1])for(const z of [4.529,8.934])disc(m,f,x+k*.904,y+.101,z,.027,.069,BRASS,M.metal,7);
    // 船缆盘在一边的木榫上。束带系住吊点，余绳垂到箱盖上方。
    const a=-w+.681,v=d-.226;
    box(m,f,a-.067,v-.136,8.558,a+.067,d+.135,9.182,oak,M.plank);
    for(let j=0;j<2;j++){
      const p=k=>[a+(.421-j*.089)*cos(TAU*k/16),v+.029*j,7.626+(1.174-.193*j)*sin(TAU*k/16)];
      for(let k=0;k<16;k++)tube(m,f,p(k),p(k+1),.059,.059,j?'#b5915e':'#c09e6d',M.bark,5);
    }
    strip(m,f,[[a+.012,v-.046,8.935],[a+.036,v-.092,8.108],[a+.253,v-.132,7.333],[a+.153,v-.216,5.638]],.047,SAND,M.bark,4);
  }
  function recordHall(m,s){
    const {pt:f,d}=s,y=-d+.386,oak=wood[5],B=(...args)=>box(m,f,...args);
    // 市政厅侧席背靠档案墙，左窗下张贴告示，右侧是取卷的抽屉。
    for(const x of [-3.389,-.991,.995,3.378]){
      B(x-.094,-d+.211,4.511,x+.094,y+.094,14.863,oak,M.plank);
      B(x-.142,y-.047,9.006,x+.143,y+.178,9.354,WALNUT,M.plank);
    }
    for(const k of [-1,1]){
      const x=2.111*k;
      B(x-1.153,y-.064,1.582,x+1.154,y+.611,1.869,'#855f47',M.plank);
      for(const u of [x-.887,x+.886])B(u-.099,y-.037,.043,u+.094,y+.553,1.599,oak,M.plank);
      if(k<0){
        B(x-.786,-d+.17,4.666,x+.794,y+.107,8.623,oak,M.plank);
        // 告示是挂在木背板上的卷轴，格线用墨断开，门口先见到镇徽与蜡封。
        const p=(u,h,v=.134)=>f(x+u,y+v,h+.035*u),paper='#decca2';
        m.quad(p(-.646,5.177),p(.657,5.177),p(.647,8.387),p(-.655,8.387),paper,M.flat);
        for(const h of [5.177,8.387]){
          const t=h>6?1:-1;
          m.quad(p(-.646,h),p(.647,h),p(.647,h+.115*t,.206),p(-.646,h+.115*t,.206),mix(paper,BRASS,.173),M.flat);
          m.stem(p(-.692,h+.116*t,.211),p(.689,h+.116*t,.211),.034,.037,BRASS,M.metal,6);
        }
        // 短横是城门，两道青绿细线是水道。正中的望楼留一个白色拱洞。
        const mark=(a,b,h,z,c,d=.142)=>m.quad(p(a,h,d),p(b,h,d),p(b,z,d),p(a,z,d),c,M.flat);
        mark(-.451,.462,7.571,7.609,TEAL);mark(-.374,.386,7.468,7.491,TEAL);
        mark(-.173,.181,7.623,7.849,TEAL);mark(-.082,.092,7.832,8.079,TEAL);
        m.tri(p(-.127,8.073,.145),p(.137,8.073,.145),p(0,8.285,.145),'#994f41',M.flat);
        mark(-.032,.041,7.62,7.813,paper,.152);
        for(let j=0;j<7;j++){
          const h=7.177-j*.242,q=random(j,13);
          const hue=mix(SLATE,paper,.093+.264*q);
          mark(-.476,-.318,h,h+.028,hue);
          mark(-.281,-.099+.148*q,h,h+.032,hue);
          if(j===6)continue;
          mark(.074,.194+.054*q,h,h+.027,hue);
          mark(.284,.363+.151*q,h,h+.03,hue);
        }
        const u=x+.371,z=5.566;
        for(const k of [-1,1]){
          const a=u+k*.057;
          m.tri(f(a-.048,y+.168,z),f(a+.049,y+.168,z),f(a+k*.082,y+.195,z-.54),'#854d39',M.cloth);
        }
        disc(m,f,u,y+.172,z,.122,.297,'#914337',M.flat,12);
        disc(m,f,u,y+.176,z,.088,.212,'#ac5340',M.flat,10);
        m.quad(f(u,y+.185,z+.16),f(u-.053,y+.185,z),f(u,y+.185,z-.139),f(u+.054,y+.185,z),BRASS,M.metal);
      }else{
        B(x-1.022,y-.21,4.84,x+1.014,y+.357,8.087,oak,M.plank);
        for(let j=0;j<6;j++){
          const u=x+(j%2?-.496:.496),z=4.943+ir(j/2)*1.017;
          quad(m,f,u-.461,y+.369,z,u+.465,y+.369,z+.957,j%2?'#896047':'#79523e',M.plank);
          quad(m,f,u-.166,y+.376,z+.419,u+.162,y+.376,z+.761,'#a6845c',M.metal);
          quad(m,f,u-.142,y+.38,z+.487,u+.139,y+.38,z+.697,PEARL);
          disc(m,f,u,y+.383,z+.284,.059,.141,BRASS,M.metal,8);
        }
      }
    }
  }
  const shopTasks=[produceHall,bakeHall,pottingHall,dyerHall,harbourHall,recordHall];
  function ateliers(m,s){
    shopTasks[s.pk-7400](m,s);
  }

  // 地图、导航、交互与后台建模使用同一份测绘点。
  const appearance=id=>costumes[id]||citizens[id==='cleaner'?9:id==='tourist'?8:locals.roster.findIndex(q=>q.id===id)];
  // 同一个人的脸型、皮肤、耳廓、睫毛和分发线跟着他回家。卧室只取中距离闭眼档，
  // 眼镜、耳饰、帽巾和工作发网在门内摘下。输出仍是白天的头部坐标，由枕头决定转角。
  function restPortrait(id){
    const worker=citizensById.get(id),i=worker?.i??(id==='cleaner'?9:locals.roster.findIndex(q=>q.id===id));
    const [skin,hair,,,,iris]=worker?.colors||citizens[i];
    const wide=worker?.wide??(i===1||i===7?.036:0),female=worker?.female??[0,2,4,7].includes(i);
    const parts={head:new Mesh(),open:new Mesh(),blink:new Mesh(),resting:true};
    portrait(parts,i,false,true,wide,female,skin,hair,iris);
    hairstyle(parts,i,false,true,hair,mix(hair,'#201724',.4),wide,false,null);
    return [parts.head,parts.brows,parts.blink,parts.lips];
  }
  PP.METRO3D={appearance,restPortrait,workingHat:id=>hats[id],tideLip,seaDrop,breakers,water,habitat,dens,residentTrees:grove,roads,lanes,lettering,lamps,lampNames,landmark,spots,height,floor,walkZ,onPier,build,dyn,sites,find,room,insideBoom,doorView,atCounter,afterSale,footPlace,shopFocus,facesAt,portraitPad,portraitAngle,people,traffic,resident,extras,fishPose,parcelGrip,parcelView,wrapOrder};
  (PP.geometryModules ||= {}).metro3d=loadMetro3d;
})();
