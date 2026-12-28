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
    // 看案板靠店员一侧的后沿，让手边的秤台与店员的帽檐留在同一张画面里。
    if(s.pt&&s.pk>=7400&&s.pk<7406)return s.pt(-.167,s.pk===7401?s.boardBack+.076:-1.068,4.284);
    if(s.home&&s.desk)return s.desk.target;
    if(s.pk===7420)return [41.15,19.699,5.998];
    if(s.pk===7421)return [s.u-.073,s.v+.036,s.z+3.787];
    if(s.pk===7470)return [s.u,s.v,s.z+7.321];
    if(s.town&&s.targetHeight){
      if(s.pk===7575)return [...s.uv(0,.038),s.z+3.592];
      if(s.pk===7577)return [...s.uv(0,.121),s.z+3.253];
      return [s.u,s.v,s.z+(s.pk===7578?2.036:s.pk===7579?1.914:s.targetHeight)];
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
      return {u:x,v:y,z:walkZ(x,y),yaw,bodyYaw,step:smooth((tm-r.t1)/q)*smooth((r.t2-tm)/q),pace:speed,stop};
    };
  }
  // 街坊直接复用测绘底稿里的路径。驿使走面包与鱼货的送货环线，阿达去西坡花房，
  // 薇奥拉在栈桥看船，布鲁诺收拾退潮后溪口的浮木。收工后店员去树荫和桥边。
  const [high,stairs,rise,millway,ridgeway,hearth,northQuay,waterside]=lanes;
  const stop=(p,hold,yaw)=>[...p,hold,yaw];
  const visit=(n,duration)=>stop(lots[n].foot.slice(0,2),duration,sites[n].yaw);
  const stroll=(points,speed)=>route([...points,...points.slice(1,-1).reverse().map(p=>p.slice(0,2))],speed);
  const express=route([
    visit(0,3.87),...stairs.slice(3,-1).reverse(),stop([21.642,35.84],2.08,1.172),
    [19.354,35.56],high[5],visit(1,4.341),rise[1],[17.69,32.61],[19.711,33.117],...rise.slice(3),[29.46,33.334]
  ],1.347);
  const grocery=stroll([visit(3,3.38),[8.986,18.728],[9.948,16.703],...ridgeway.slice(2,5),stop(sites[2].uv(-2.532,5.372),5.775,sites[2].yaw),
    ...ridgeway.slice(6,-1),visit(5,4.286)],.84);
  // 南岸的水边与第一只系缆桩分别能望见塔与帆。窄长的北栈道留给造船匠和来修船的人。
  // 原先的观景点在船台背后，无论从哪边过去，都要踏过工位、挤在匠人与客人中间。
  const seaside=stroll([stop([32.476,28.993],3.5,-1.983),[34.208,29.308],
    [36.384,28.995],[38.24,28.966],stop([39.288,29.028],4.5,-1.137)],0.74);
  // 沿磨坊下游的高岸收拾退潮后的浮叶。把低于通行台阶的一带留给湿草和浅水。
  const square=stroll([stop([8.1026,29.4399],3.72,-.923),[7.3574,29.3141],
    stop([5.9321,28.942],2.144,-1.216),stop([5.1559,28.6833],2.615,-1.835)],.926);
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


  // 斑驳的石灰墙、烟熏栗木、海边的老黄铜和植物染布。大面按同一组日照调色。
  const PEARL='#dbc9a8',IVORY='#f2dfbd',SLATE='#504a48',BRASS='#b58955',SAND='#c4a780',
    STEEL='#635954',TEAL='#527871',DARK='#403735',WALNUT='#80563d',GLASS='#92a997',GOLD='#e5b972';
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
  function loft(m,rings,col,mat=M.flat,cap=false){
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
          if(!polar||k!==1)m.triN(prev[i],prev[j],row[j],normals[i],normals[j],N[j],a,a,b,mat);
          if(!polar||k!==last)m.triN(prev[i],row[j],row[i],normals[i],N[j],N[i],a,b,b,mat);
        }
      }
      if(cap&&!polar&&(k===0||k===last)){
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
  function leaflet(m,p,a,len,w,rise,c,up=.36,bend=.05,mat=M.leaf,canopy=false){
    const dx=cos(a),dy=sin(a);
    const q=(k,h,z)=>[p[0]+dx*len*k-dy*w*h,p[1]+dy*len*k+dx*w*h,p[2]+rise*k+z*len];
    const tip=q(1,0,0),l=q(.48,-1,bend),r=q(.51,1,bend),ctr=q(.45,0,bend+.246);
    const n=norm(dx,dy,up),left=norm(dx+dy*.34,dy-dx*.34,up+.19),right=norm(dx-dy*.34,dy+dx*.34,up+.21);
    const stem=mix(c,DARK,.205),sun=mix(c,IVORY,.084);
    if(canopy){
      // 树冠离视点远，保留转折法线和手绘明暗，叶片折痕不单列面。
      m.triN(p,l,r,n,left,right,stem,c,c,mat);m.triN(l,tip,r,left,n,right,c,sun,c,mat);return;
    }
    m.triN(p,l,ctr,n,left,n,stem,c,c,mat);m.triN(l,tip,ctr,left,n,n,c,sun,c,mat);
    m.triN(p,ctr,r,n,n,right,stem,c,sun,mat);m.triN(ctr,tip,r,n,n,right,c,sun,sun,mat);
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
    const z=walkZ(u,v),yaw=i*.361,lead='#405556',edge='#946843',ash='#55483b';
    const p=(n,r,h)=>[u+cos(n*TAU/6+yaw)*r,v+sin(n*TAU/6+yaw)*r,z+h];
    const bands=[
      [.357,-.091],[.367,.19],[.351,.282],[.295,.377],[.285,.486],[.219,.58],
      [.186,.916],[.151,.959],[.152,1.346],[.186,1.401],[.177,1.511],
      [.115,2.7],[.136,2.782],[.142,2.827],[.125,2.89],[.176,3.073],[.301,3.211],
      [.304,3.276],[.262,3.321],[.334,4.102],[.393,4.136],[.388,4.211]
    ];
    const colors=[SLATE,ash,edge,lead,SLATE,lead,BRASS,DARK,BRASS,edge,lead,edge,BRASS,ash,lead,edge,BRASS,ash,'#718588',edge,lead];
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
      m.tri(panel(.138,4.661),next(.138,4.661),p(0,0,4.888),BRASS,M.metal);
      m.stem(panel(.262,3.216),panel(.346,4.153),.019,.024,ash,M.metal,4);
      m.stem(L,l,.012,.012,edge,M.metal,3);
      const a=p(j,.157,2.976),c=p(j,.283,3.111),d=p(j,.286,3.186);
      for(const k of [-1,1])m.tri(a,p(j+.061*k,.224,2.997),c,edge,M.metal);
      m.tri(a,c,d,BRASS,M.metal);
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
      m.cyl(x,27.152,z+1.752,z+1.96,.237,.23,BRASS,M.metal,7);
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
      m.cyl(38.44,v,z+2.457,z+2.614,.084,.084,BRASS,M.metal,6);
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
      m.cyl(x,y,top+.02,top+.16,.166,.092,BRASS,M.metal,7);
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
  function lattice(m,f,x,y,z,r,h,wood,stone,lead=false){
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
    arch(m,f,x,y+.112,z,r,1.049,.113,.21,stone,M.stone);
    for(const g of [-1,1])tube(m,f,[x,y+.008,z],[x+g*r*.715,y+.008,z+.739],.015,.012,wood,M.plank,4);
    for(let j=0;j<10;j++){
      const a=j*PI/10,b=(j+1)*PI/10;
      m.tri(f(x,y+.013,z),f(x+r*cos(a),y+.013,z+1.034*sin(a)),f(x+r*cos(b),y+.013,z+1.034*sin(b)),mix(stone,'#688674',.29+.44*random(j,x)),M.glass);
      const x0=x+(r+.109)*cos(a),x1=x+(r+.109)*cos(b);
      m.quad(f(x0,y-.071,z+1.234*sin(a)),f(x0,y-.071,z+1.48),f(x1,y-.071,z+1.48),f(x1,y-.071,z+1.234*sin(b)),wood,M.plank);
    }
  }
  // 叶柄在枝干上，中脉向光面隆起，左右叶缘向背光处微卷，梢尖向上。
  function vineLeaf(m,f,x,y,z,side,size,angle,c,rounded=false){
    const L=cos(angle)*side*size,H=sin(angle)*size,W=.39*size;
    const pt=(u,t,v)=>f(x+L*u-W*sin(angle)*t*side,y+v*size,z+HZ*(H*u+W*cos(angle)*t));
    const a=pt(0,0,0),b=pt(.346,-.86,.364),d=pt(.419,.94,.431),e=pt(1,0,.467);
    const mid=pt(.446,.024,.772),shadow=mix(c,DARK,.258),tip=mix(c,IVORY,.171);
    const stem=norm((mid[0]-a[0])*.45,(mid[1]-a[1])*.45,.365),light=[0,0,1];
    const rim=norm(e[0]-mid[0],e[1]-mid[1],.186),edge=mix(tip,PEARL,.152);
    if(rounded){
      const r0=pt(.136,-.671,.149),r1=pt(.141,.68,.222),l=pt(.699,-.539,.542),w=pt(.723,.642,.607);
      const dark=mix(c,DARK,.091),tint=mix(c,IVORY,.186);
      m.triN(a,r0,mid,stem,rim,light,shadow,dark,tint,M.leaf);
      m.triN(r0,b,mid,rim,rim,light,dark,c,tint,M.leaf);
      m.triN(b,l,mid,rim,light,light,c,c,tint,M.leaf);
      m.triN(l,e,mid,light,light,light,c,edge,tint,M.leaf);
      m.triN(a,mid,r1,stem,light,rim,shadow,c,c,M.leaf);
      m.triN(r1,mid,d,rim,light,rim,c,c,tip,M.leaf);
      m.triN(mid,w,d,light,light,rim,c,tip,tip,M.leaf);
      m.triN(mid,e,w,light,light,light,c,edge,tip,M.leaf);return;
    }
    m.triN(a,b,mid,stem,rim,light,shadow,c,c,M.leaf);m.triN(b,e,mid,rim,light,light,c,edge,c,M.leaf);
    m.triN(a,mid,d,stem,light,rim,shadow,c,c,M.leaf);m.triN(mid,e,d,light,light,rim,c,edge,tip,M.leaf);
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
    const {pt:g,d,pk,sign:{x,y,z,q}}=s,i=pk-7400,[c,a,dark,gold]=palettes[i];
    const f=(u,v,t)=>g(x+u*q,v,z+(t-11.19)*q);
    for(const t of [-1,1]){
      const u=1.736*t;
      box(m,f,u-.058,d-.067,12.424,u+.058,y+.187,12.711,wood[i],M.plank);
      tube(m,f,[u,y+.028,12.028],[u,y+.028,12.563],.034,.034,BRASS,M.metal,6);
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
    board(0,1,1,wood[i]);board(.012,.962,.939,gold);board(.024,.942,.873,mix(c,dark,.51));
    disc(m,f,-1.667,y+.031,11.19,.383,.932,BRASS,M.metal,12);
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
    box(m,f,x-w,y-w,o,x+w,y+w,h,c,M.plank);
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
  const rearBays=[[],[[0,9.734,1.014,.648]],[],[[-1.937,4.249,.877,4.676]],[],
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
    lattice(m,f,x,y+.029,z+h,w,h,wood0,stone,lead);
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
        m.quad(P(a,j-.036,.108,1.037),P(a,j+.036,.108,1.037),P(b,j+.036,.108,1.037),P(b,j-.036,.108,1.037),mix(tone,BRASS,.41),M.metal);
      }
    }
    spire(m,f,x,y,z+h-.186,z+h+.886,r*.079,.039,BRASS,M.metal,7);
    turn(m,f,x,y,z+h+.726,[[0,.067],[.286,.126],[.68,.039],[1.276,.009]],BRASS,M.metal,7);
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
    const board=i===0?'#ae936f':i===3?'#b29476':'#9e8870';
    patch(m,f,-w-.12,-d-.068,w+.12,d+.167,.034,deck?board:mix(tile,oak,.358),deck?M.plaster:M.stone);
    if(deck){
      const n=i===4?15:17;
      for(let j=0;j<n;j++){
        const x=(j/n-.5)*w*2,u=x+2*w/n,join=(random(j,i+701)-.5)*d*1.175;
        for(const side of [-1,1]){
          const a=side<0?-d:join+.009,b=side<0?join:d+.131;
          const hue=mix(board,oak,.106*random(j+i,side));
          patch(m,f,x+.009,a,u-.008,b,.042,hue,M.plaster);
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
          quad(m,f,l,y+.009,z,r,y+.009,z+.016,shade);
          quad(m,f,l+.04,y+.009,z+.017,r-.093,y+.009,z+.028,mix(rear,PEARL,.248));
          quad(m,f,d,y+.009,z-(7.72/n)+.031,d+.006,y+.009,z,shade);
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
    const bronze=i===4||i===0?'#49615c':'#846148';
    // 吊钩咬进横梁。乳白灯腹与屋内光源同心，抬头能看见托底和折边。
    tube(m,f,[x,y,eaves-.384],[x,y,z+.483*q],.026,.026,SLATE,M.metal,5);
    spire(m,f,x,y,eaves-.709,eaves-.534,.099,.126,bronze,M.metal,6);
    if(i===0||i===3||i===4){
      pendant(m,f,x,y,z+.561,q,.166);
      return;
    }
    spire(m,f,x,y,z-.322*q,z+.328*q,.174*q,.211*q,'#f4cb8a',M.glow,8);
    turn(m,f,x,y,z,[[.281*q,base],[.387*q,base+.017],[.594*q,.169*q],[.736*q,.078*q]],j=>j===1?BRASS:bronze,M.metal,8);
    spire(m,f,x,y,z-.475*q,z-.314*q,.164*q,.238*q,bronze,M.metal,8);
    if(i!==5)return;
    // 六瓣铁托共同拢住灯，不在厅心横着挂两道发光环。
    for(let j=0;j<6;j++){
      const a=TAU*j/6,c=cos(a),v=sin(a);
      strip(m,f,[[x,y,z-.617],[x+.416*c,y+.416*v,z-.494],[x+.512*c,y+.512*v,z+.319],[x,y,z+1.208]],.029,bronze,M.metal,4);
      spire(m,f,x+.512*c,y+.512*v,z+.231,z+.438,.064,.092,BRASS,M.metal,5);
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
        const shoe=(v,t,h)=>f(x-k*v,y+t*.209,h);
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
  function hall(m,s,eaves,options={}){
    const {pt:f,w,d,pk}=s,i=pk-7400,oak=wood[i],stone=lime[i],base=mix(stone,DARK,.53);
    const B=(...t)=>box(m,f,...t),{open=false,rear=stone,glass=false,deck=false}=options;
    plinth(m,f,w+.123,d+.158,.018,base);
    paint(m,()=>shopFloor(m,s,deck));
    rearWall(m,s,eaves,open,rear);
    for(const side of [-1,1]){
      const g=frame(f,side*w,0,0,-side*PI/2),h=glass?10.65:eaves;
      const half=d/2;
      for(const y of [-d,0,d])jamb(m,f,side*w,y,h,oak,i===0?.126:.169);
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
    if(i!==0&&i!==2&&i!==5){
      const lid=mix(stone,oak,.179);
      B(-w,-d,eaves-.379,w,d,eaves+.018,lid,i===1?M.plaster:M.plank);
      // 染坊的纵檩与机架同向，留出晾布走线。
      if(i===3)for(const k of [-1,1]){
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
  function counter(m,s){
    const {pt:f,w,pk}=s,i=pk-7400,[c,a,shade]=palettes[i];
    const oak=wood[i],B=(...args)=>box(m,f,...args);
    m.pk(pk);
    // 临水菜市接双架，花房是独立水案，议事厅左行，其余各铺都在右手留出通道。
    const l=[-w+1.24,-w+1.24,-2.826,-w+1.24,-w+1.24,-2.769][i],
      r=[2.146,2.114,2.036,1.979,1.804,w-1.24][i],cut=[.124,.112,.386,.07,.179,.087][i];
    const masonry=i===1||i===2||i===5,edge=masonry?mix(oak,lime[i],.447):oak;
    const top=i===1?'#ceaa80':i===2?'#c4c2a6':i===4?'#9c8a70':i===5?'#b3956d':i===3?'#b0855e':'#b89268';
    const mat=i===2?M.stone:M.plaster;
    // 两翼是原高的秤台、票案和工作面。中央让出完整的视线与送货槽，矮小的来客也能看见掌柜。
    const left=-.524,right=.156,rear=-.846;
    // 面包坊靠炉的一侧留出放面包铲的接板，准星也落在这块台板上，给厨帽多留些空间。
    B(left,s.boardBack,3.966,right,rear,4.3,edge,mat,top);
    B(left,-1.204,.042,right,rear-.016,3.976,mix(edge,oak,.414),M.plank);
    quad(m,f,left+.028,rear-.009,.428,right-.024,rear-.009,3.841,shade);
    // 矮处也要能认店。铜牌与绳纹贴在内衬上，升降板上行时从牌前经过。
    const stamp=(u,v,h)=>f(u,-.849+v*.269,h),x=-.184;
    for(const k of [-1,1]){
      const a=x+k*.087;
      quad(m,f,a-.012,-.852,1.139,a+.011,-.852,2.744,BRASS,M.metal);
      m.tri(f(a-.063,-.851,1.241),f(a+.064,-.851,1.241),f(a,-.851,.918),SAND,M.flat);
    }
    disc(m,f,x,-.851,2.881,.261,.641,BRASS,M.metal,16);
    disc(m,f,x,-.85,2.881,.235,.576,c,M.flat,16);
    insignia(m,stamp,i,x,0,2.881,.226,IVORY);
    // 拉绳绕过两侧铜销。停用时，托板落进底座的凹口，柜前不留突出的脚踏。
    for(const side of [-1,1]){
      const u=side<0?left-.031:right+.031;
      B(u-.024,-.813,.047,u+.024,-.062,4.034,oak,M.plank);
      quad(m,f,u-.012,-.056,.192,u+.012,-.056,3.964,BRASS,M.metal);
      disc(m,f,u,-.049,3.868,.045,.111,STEEL,M.metal,8);
      disc(m,f,u,-.044,3.868,.022,.055,BRASS,M.metal,6);
    }
    B(left-.019,-.891,.036,right+.023,.072,.127,oak,M.plank,mix(top,oak,.147));
    quad(m,f,left+.029,.078,.066,right-.031,.078,.109,BRASS,M.metal);
    for(const side of [-1,1]){
      const L=side<0?l:right,R=side<0?left:r,edgeCut=side<0?[cut,.041]:[.041,cut];
      deskSlab(m,f,L,R,-1.269,-.034,3.966,.334,edgeCut,edge,top,mat);
      if(i!==2){
        const light=mix(top,IVORY,.132),line=mix(top,oak,.315);
        for(const y of [-1.032,-.619,-.261]){
          patch(m,f,L+.017,y,R-.023,y+.011,4.303,line);
          patch(m,f,L+.022,y+.012,R-.051,y+.021,4.304,light);
        }
        quad(m,f,L+edgeCut[0],-.031,4.026,R-edgeCut[1],-.031,4.201,mix(top,oak,.441));
      }
      const ll=L+(side<0?max(.139,cut*.77):.076),rr=R-(side>0?max(.127,cut*.77):.076);
      if(masonry){
        const face=i===2?'#788d7e':i===1?'#ceae86':'#b9ab90',trim=mix(face,oak,.464);
        deskSlab(m,f,ll,rr,-1.201,-.148,.12,3.854,edgeCut.map(x=>x*.776),face,mix(face,DARK,.233),M.plaster);
        deskSlab(m,f,ll-.044,rr+.044,-1.215,-.097,.028,.522,edgeCut.map(x=>x*.803),trim,edge,M.stone);
        const n=rr-ll>2.189?2:1,u=(rr-ll-.319)/n;
        for(let j=0;j<n;j++){
          const x=ll+.159+(j+.5)*u,h=i===1?2.133:2.861,t=u*.409;
          const color=i===1?'#90533b':i===2?'#556e5e':shade;
          quad(m,f,x-t,-.138,.773,x+t,-.138,h,mix(trim,color,.43),M.plaster);
          if(i===1||i===5){
            const rise=i===1?1.235:.686;
            for(let j0=0;j0<7;j0++){
              const p=k=>f(x+t*cos(PI*k/7),-.137,h+rise*sin(PI*k/7));
              m.tri(f(x,-.137,h),p(j0),p(j0+1),mix(trim,color,.43),M.plaster);
            }
            arch(m,f,x,-.115,h,t,rise,.075,.003,color,M.stone,7);
            for(const k of [-1,1])quad(m,f,x+k*t,-.115,.776,x+k*(t+.074),-.115,h,color,M.stone);
          }else{
            for(const k of [-1,1]){
              const p=(u,z)=>f(x+u*k*t,-.125,z);
              m.quad(p(0,1.093),p(.042,1.546),p(.672,2.424),p(.46,1.656),k<0?a:mix(a,IVORY,.283),M.flat);
            }
          }
        }
      }else{
        for(const x of [ll+.09,rr-.09])for(const y of [-1.036,-.269]){
          B(x-.086,y-.083,.039,x+.086,y+.083,4.011,oak,M.plank);
        }
        B(ll,-.281,3.193,rr,-.136,3.994,mix(oak,WALNUT,.616),M.plank);
        B(ll,-1.061,.588,rr,-.32,.821,oak,M.plank);
        if(i===3&&side<0){
          // 量布样，布幅和木梁留出透空。
          const span=(rr-ll-.247)/3;
          for(let j=0;j<3;j++){
            const x=ll+.124+j*span,h=1.279+j*.471;
            const cloth=['#6b7e80','#985e4c','#b49863'][j];
            quad(m,f,x,-.121,h,x+span-.027,-.121,3.966,cloth,M.cloth);
            quad(m,f,x,-.116,h+.164,x+span-.027,-.116,h+.237,PEARL,M.cloth);
          }
        }else if(i===3){
          const u=(rr-ll)*.5;
          for(const x of [ll, ll+u])B(x+.037,-.137,3.271,x+u-.037,-.102,3.814,c,M.plank);
        }else{
          for(let j=0;j<5;j++){
            const z=.887+.451*j;
            quad(m,f,ll+.124,-.296,z,rr-.128,-.296,z+.418,mix(c,oak,(i===4?.21:.367)+.093*(j%2)),M.plank);
          }
          const x=(ll+rr)*.5;
          quad(m,f,x-.291,-.125,3.418,x+.291,-.125,3.582,mix(BRASS,oak,.31),M.metal);
        }
      }
      B(ll-.046,-.133,3.841,rr+.046,-.101,3.992,mix(shade,oak,.54),M.plank);
      quad(m,f,ll,-.094,3.856,rr,-.094,3.931,mix(BRASS,a,.309),M.metal);
    }
    daybook(m,f,i);
    if(i!==2&&i!==5)wallStand(m,s,-1);
    if(i===0||i===5)wallStand(m,s,1);
    m.pk(0);
  }
  function waterfront(m){
    const A=PP.ATELIER;
    if(A?.has('metroShell')){
      m.pk(7421);
      const s=extras[1];A.draw(m,'metroShell',s.u,s.v,s.z,.737,.39);
    }
    m.pk(0);lettering(m);
    if(A?.has('metroFerry')){
      m.pk(0);
      A.draw(m,'metroFerry',41.15,21.8,0);
      m.pk(7420);
      if(A.has('metroBridge'))A.draw(m,'metroBridge',41.15,19.47,5.272,2.83/(4*1.155));
    }
    m.pk(0);
  }

  // 一枝藤从墙脚向上，小枝绕过门楣和玻璃窗去找光。取几何圆弧的切线分出花与叶。
  function espalier(m,f,x,k,seed,bloom){
    const P=t=>{
      const reach=smooth((t-.523)/.477);
      return [x+k*(.103*sin(13.7*t+seed)+.069*cos(24*t+seed)-1.393*reach),
        .305+.087*sin(8.4*t+seed),.186+8.757*(1-(1-t)**1.448)-.21*reach];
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
      const [a,b,h]=P(t),size=(.187+.172*r)*(1.24-.539*t);
      for(const d of [-1,1])if((d===k||t>.387)&&!(d===-k&&r<.275)){
        const angle=.213+.794*random(seed+d,j);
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
        m.tri(q(a-.041,.058,h+.019),q(a+.053,.058,h+.011),[p[0],p[1],p[2]+.08],BRASS,M.metal);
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
    m.sway=.036;
    for(let j=0;j<count;j++){
      const c=random(j,seed),u=x+w*((j+.39)*2/count-1),v=y+.177+.063*sin(j*3.522);
      const h=z+.345,p=f(u,v,h),angle=seed+2.139*j;
      for(let k=0;k<5;k++){
        const light=snow?'#cccfba':'#a1ab65',L=.156+.044*k;
        leaflet(m,p,angle+1.34*k,L,.068+.014*c,.313+.29*c-.112*k,mix('#496247',light,.191+.52*random(k,j)),.46,.127);
      }
      if(!snow&&j%3!==1){
        const r=.125+.058*c,top=h+.417+.588*c;
        const q=f(u+.043,v+.047,top),col=seed%2?(j%2?'#ce7863':'#e9b69a'):(j%2?'#c09bb3':'#f3dcac');
        m.stem(p,q,.013,.008,'#657341',M.flat,4);
        florets(m,q,angle,r,col,5,1.32);
      }
    }
    m.sway=prev;
  }
  // 面向街道的野蔷薇。一圈弧瓣托住偏心的浅色蕊，花面既朝光也朝窗外。
  function briar(m,f,x,y,z,r,hue,seed,rich){
    const theta=seed*1.734,tilt=.181+.351*random(x,seed);
    const p=(a,d,h)=>{
      const dy=sin(a)*d,v=cos(a)*d;
      return f(x+r*v,y+r*(h-tilt*dy),z+r*HZ*(dy+tilt*h));
    };
    const L=norm(.23,.19,1),N=[0,0,1],R=norm(-.15,-.29,1);
    const light=mix(hue,'#fff3d6',.379),back=mix(hue,'#844034',.219);
    const q=p(0,0,.163),o=p(0,0,.498);
    for(let j=0;j<5;j++){
      const a=j*TAU/5+theta,t=1+.043*cos(6.37*a);
      const l=p(a-.496,t*.807,.309),k=p(a,t,.478),b=p(a+.53,t*.857,.293);
      const lo=p(a-.639,.249,.401),hi=p(a+.639,.249,.401);
      if(rich){
        // 将外沿收成圆弧，瓣心向外卷。花蕊与花瓣分别受光。
        const left=p(a-.301,t*.963,.487),right=p(a+.261,t*.954,.458);
        m.triN(q,l,left,R,L,N,back,hue,light,M.flat);
        m.triN(q,left,k,R,N,N,back,light,hue,M.flat);
        m.triN(q,k,right,R,N,N,back,hue,light,M.flat);
        m.triN(q,right,b,R,N,R,back,light,hue,M.flat);
        const crown=p(a-.26,.562,.624);
        m.triN(lo,crown,hi,L,N,R,hue,light,hue,M.flat);
        m.triN(lo,p(a-.739,.563,.419),crown,L,N,N,back,hue,light,M.flat);
      }else{
        m.triN(q,l,k,R,L,N,back,hue,light,M.flat);
        m.triN(q,k,b,R,N,R,back,light,hue,M.flat);
      }
      m.triN(o,lo,hi,N,N,N,'#efb952','#b85f3a','#f4c265',M.flat);
    }
  }
  // 花箱和长枝始终构成固定轮廓。靠近才分辨小花、花心、各片叶的折光和卷须。
  function garland(m,f,x,y,z,w,seed,winter,rich,trail=1){
    const old=m.sway;m.sway=.00001;
    const R=i=>random(seed,i),gold=seed===1||seed===4,pink=seed===2||seed===5;
    const leaf=gold?'#688043':pink?'#597753':'#456e60';
    const stem=winter?'#597065':'#546538';
    const count=rich?7:3;
    for(let j=0;j<count;j++){
      const v=(j+.4)/count,r=R(j+36),a=R(61+j);
      const u=x+2*w*(v-.5),b=y+.161+.253*r,t=z+.387;
      const tone=winter?'#a6b7a8':mix(leaf,'#b0b771',.13+.443*a);
      const L=rich?.241+.176*r:.382+.14*r;
      if(rich||winter){
        for(let k=0;k<(rich?4:2);k++){
          const side=k%2?1:-1;
          vineLeaf(m,f,u,b,t,side,L*(k<2?1:.737),k<2?.163+.521*a:.72+.671*r,tone,rich);
        }
      }
      if(winter)continue;
      const color=gold?(j%3?'#f39f67':'#fff0b9'):pink?(j%4?'#e27271':'#f5bc96'):(j%2?'#bca2d2':'#f4cad3');
      const X=u+.137*cos(24.7*v),Y=b+.167+.1*a,Z=t+.498+.941*a;
      m.tri(f(u-.024,b,t),f(u+.027,b+.028,t),f(X,Y,Z),stem,M.bark);
      briar(m,f,X,Y,Z,rich?.122+.124*r:.174+.036*r,color,seed*7+j,rich);
    }
    m.sway=old;
    if(!rich)return;
    for(let j=0;j<5;j++){
      const U=x+w*((j+.492)*.4-1),d=z+.461,N=ir((3+5*R(131+j))*trail)+1;
      let X=U,Y=y+.296,Z=d;
      for(let k=1;k<=N;k++){
        const c=k/N,side=(j+k)%2?-1:1;
        const u=U+.063*sin(.884*k+seed+j),b=y+.528+.068*sin(k*.671+j),H=d-.268*k;
        const hue=winter?'#91a999':mix(leaf,'#b3b66b',.112+.425*R(j+31*k));
        m.quad(f(X-.013,Y,Z),f(X+.012,Y,Z),f(u+.011,b,H),f(u-.011,b,H),stem,M.bark);
        vineLeaf(m,f,u,b,H,side,(.327+.092*R(j+k))*(1-.49*c),.219+.73*R(k-j),hue,true);
        if(j%2===0&&k===N-1&&!winter)briar(m,f,u,b+.046,H,.157,gold?'#f9cfaa':pink?'#eeaea1':'#ecdad6',j+seed,true);
        X=u;Y=b;Z=H;
      }
    }
  }
  function climber(m,s,side,winter,rich){
    const {pt:f,d,w}=s,red=side>0;
    const p=t=>{
      const y=smooth((t-.49)/.51),x=w-.136+.114*sin(24*t)-y*1.526;
      return [x*side,d+.404+.107*sin(8*t+side)+y*.161,.072+11.246*(1-(1-t)**1.639)];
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
      const sign=n%2?side:-side,X=min(red?w-.053:w,x+sign*(.087+.311*r)),Y=y+(red?.118:.248)+.139*r,H=z+.387+.349*r;
      m.stem(f(x,y,z),f(X,Y,H),.021,.013,'#776345',M.bark,4);
      for(const k of [-1,1]){
        vineLeaf(m,f,X,Y,H,k,.227+.138*r,.249+.63*random(k,n),tone,true);
        if(k===sign)vineLeaf(m,f,X,Y,H,k,.246,1.391,mix(tone,PEARL,.191),true);
      }
      if(!winter&&n>2&&(n%6===1||r<.346)){
        const hue=red?n%2?'#f7ba85':'#da7862':n%2?'#ab94b4':'#f4cdc2';
        briar(m,f,X,Y+.127,H+.147,.193+.074*r,hue,side*4+n,true);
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
      spire(m,f,0,y,z+h-.274,z+h+.698,.102,.057,BRASS,M.metal,6);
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
      for(let k=0;k<5;k++)m.quad(p(j,k/5),p(j+1,k/5),p(j+1,(k+1)/5),p(j,(k+1)/5),mix(c,DARK,.011*k),snow?M.snow:M.cloth);
      m.quad(p(j,1),p(j+1,1),p(j+1,1,-.384),p(j,1,-.384),c,M.cloth);
      const t=p(j+.5,1,-.694);m.tri(p(j,1,-.384),t,p(j+1,1,-.384),c,M.cloth);
      m.quad(p(j,1.012,-.332),p(j,1.012,-.369),p(j+1,1.012,-.369),p(j+1,1.012,-.332),SAND,M.cloth);
    }
    for(const k of [0,n])m.stem(p(k,0,-.51*rise),p(k,1),.043,.049,wood0,M.plank,5);
  }
  // 内港鱼市：三面开敞。两座错峰油布篷与挑杆共用中排柱，网篮和晒鱼横梁挂在海风吹过的一面。
  function market(m,s,o){
    const {pt:f,w,d}=s,i=0,oak=wood[i];
    hall(m,s,12.382,{open:true,deck:true});
    signFrame(m,s,11.826);
    jamb(m,f,0,-d,12.611,oak,.134);
    for(const k of [-1,1]){
      const peak=k<0?18.28:19.73;
      for(const y of [-d,d]){
        const x=k*w*.5,top=y>0?12.704:12.463;
        box(m,f,x-.064,y-.081,10.885,x+.064,y+.082,12.31,oak,M.plank);
        timber(m,f,k*(w-.12),y,10.123,x,y,top,.139,.149,oak);
        timber(m,f,k*.12,y,10.123,x,y,top,.139,.149,oak);
      }
      spire(m,f,k*w*.5,-.841,11.766,peak+1.116,.166,.082,oak,M.plank,7);
      spire(m,f,k*w*.5,-.841,peak+.988,peak+1.655,.114,.023,BRASS,M.metal,7);
      const mast=frame(f,k*w*.5,-.841,peak);
      const sail=(u,t,h=0)=>mast(1.733*u,.062*sin(u*5.83)+.084*t,.945-t*(1.311-.451*u)+h);
      for(let j=0;j<5;j++){
        const a=j*.2,b=a+.2;
        m.quad(sail(a,0),sail(b,0),sail(b,1),sail(a,1),k>0?'#a7543d':'#42685f',M.cloth);
      }
      const point=(side,t,v,dz=0)=>{
        const x=k*(w*.5+side*(w*.5+(side>0?.557:0))*t),y=-.841+(v<0?d-.218:d+1.831)*v;
        const u=max(t,abs(v));
        return f(x,y,peak-(peak-12.484)*(u**.706)-.656*sin(t*PI)-.296*sin(abs(v)*PI)+dz);
      };
      for(const side of [-1,1]){
        const p=(q,v,h=0)=>point(side,q,v,h);
        const base=k>0?'#8d4e41':'#516e66';
        for(let j=0;j<12;j++){
          const a=j/6-1,b=a+1/6,c=o.snow?'#d7ded9':j%3===1?mix(base,IVORY,.733):mix(base,IVORY,.06+.13*random(k,j));
          for(let r=0;r<6;r++){
            const x=r/6,y=(r+1)/6;
            m.quad(p(x,a),p(x,b),p(y,b),p(y,a),mix(c,DARK,.022*r),o.snow?M.snow:M.cloth);
          }
          if(side<0)continue;
          m.quad(p(1,a),p(1,b),p(1,b,-.454),p(1,a,-.454),mix(c,DARK,.12),M.cloth);
          m.tri(p(1,a,-.454),p(1,b,-.454),p(1,(a+b)/2,-.737),mix(c,DARK,.12),M.cloth);
        }
        for(const t of [-1,1])for(let j=0;j<6;j++){
          const a=j/6,b=(j+1)/6,c=j%3===2?PEARL:base;
          m.quad(p(a,t),p(b,t),p(b,t,-.621),p(a,t,-.621),c,M.cloth);
          m.tri(p(a,t,-.621),p(b,t,-.621),p((a+b)*.5,t,-.893),c,M.cloth);
          m.stem(p(a,t,-.033),p(b,t,-.033),.033,.033,oak,M.bark,4);
          if(side>0)m.stem(p(a,t*a,.052),p(b,t*b,.052),.036,.036,PEARL,M.plank,4);
        }
      }
      const x=k*.5*w,side=frame(f,k*w,.026,0,-k*PI/2);
      for(const r of [-1,1]){
        timber(m,side,d*r,0,8.761,(d-1.32)*r,0,11.994,.167,.166,oak);
        arch(m,side,r*d*.5,.08,9.406,d*.5-.131,2.41,.121,.157,oak,M.plank,9);
      }
      // 风干鱼横杆两头扣住梁下吊环，靠海一边的木栏与货架相接，筐底不再悬出木台。
      if(k<0){
        box(m,side,-d+.139,-.047,.433,d-.137,.057,.763,oak,M.plank);
        box(m,side,-d+.158,-.063,2.37,d-.137,.078,2.667,mix(oak,TEAL,.257),M.plank);
      }
      tube(m,f,[x-1.469,d+.078,9.664],[x+1.457,d+.078,9.664],.054,.051,WALNUT,M.plank,5);
      for(const t of [-1.197,1.236])tube(m,f,[x+t,d+.078,9.633],[x+t,d+.078,11.617],.022,.024,SAND,M.bark,4);
      for(let j=0;j<(k<0?5:3);j++){
        const u=x+k*(.121+.319*j),y=d+.083,z=9.204-.486*random(j,k),skin=j%2?'#738782':'#a0876d';
        tube(m,f,[u,y,9.683],[u,y,z-.507],.015,.018,SAND,M.plank,4);
        turn(m,f,u,y,z,[[0,.026,.022],[.149,.082,.056],[.784,.134,.061],[1.123,.061,.029]].map(([t,a,b])=>[-1.121+t,a,b]),skin,M.flat,6);
        disc(m,f,u,y+.055,z-.938,.018,.046,DARK,M.flat,5);
        m.tri(f(u,y,z-.108),f(u+.086,y,z+.193),f(u-.11,y,z+.173),skin,M.flat);
      }
      if(k<0)bunting(m,f,[-w,d,11.637],[-w,-d,11.637],.923,11,2);
    }
  }
  // 烤房与磨面塔相接。石塔绕开烟道和门前动线，风车转面顺着峡谷风向朝向入镇道。
  const mill=s=>frame(s.pt,-2.218,-2.104,0,.86);
  // 用麻绳束起晾晒的麦子，穗轴、两侧小穗和短芒共用一条茎。
  function wheat(m,f,x,y,z,factor,drop=false){
    const g=(u,v,h)=>f(x+u*factor,y+v*factor,z+h*factor*(drop?-1:1));
    for(let j=0;j<7;j++){
      const a=j*2.399,L=.917+.564*random(j,y),u=cos(a)*(.176+.018*j),v=sin(a)*.162;
      const P=(t,r=0,d=0)=>g(u*t+r,v*t+d,t*L);
      m.quad(P(-.196,-.012),P(-.18,.013),P(1.317,.01),P(1.351,-.007),'#ad7644',M.flat);
      const c=mix('#c49255','#eacd8c',random(x,j)),n=norm(u,v,.513),sun=[0,0,1],tip=mix(c,PEARL,.526);
      for(let k=0;k<5;k++){
        const t=.641+k*.102,sign=k%2?1:-1;
        const mid=P(t+.039,.059*sign,.022),top=P(t+.183,.081*sign,.016);
        m.triN(P(t),mid,top,n,n,sun,c,c,tip,M.leaf);m.triN(P(t),top,P(t+.135,-.007),n,sun,sun,c,tip,c,M.leaf);
        m.triN(mid,top,P(t+.341,.116*sign),n,sun,sun,c,tip,tip,M.leaf);
      }
    }
    spire(m,g,0,0,drop?.158:.039,drop?.287:.194,.086*factor,.073*factor,'#845636',M.cloth,7);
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
      espalier(m,frame(f,0,d+.17),k*(w-.148),k,2+k,!o.snow);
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
        for(const z of [8.076,10.368])disc(m,f,k*(w-.196),Y+.132*dir,z,.059,.144,BRASS,M.metal,6);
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
      spire(m,f,0,y,cap+.684,cap+1.297,.14,.015,BRASS,M.metal,6);
      if(k===1)for(let i=0;i<4;i++){
        const a=i*PI*.5,x=cos(a),v=sin(a);
        m.tri(f(0,y,cap+.618),f(.209*x,.209*v+y,cap+1.211),f(0,y,cap+.913),BRASS,M.metal);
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
    disc(m,g,0,.056,h,.628,1.541,'#c3985d',M.metal,20);
    disc(m,g,0,.077,h,r,r*HZ,'#374851',M.flat,20);
    for(let j=0;j<8;j++){
      const a=j*PI/4,ray=(t,k=0)=>g(t*cos(a)+k*sin(a),.106,h+HZ*(t*sin(a)-k*cos(a)));
      m.quad(ray(.077,-.019),ray(.077,.019),ray(.539,.009),ray(.539,-.009),'#d6b479',M.metal);
      disc(m,g,.574*cos(a),.081,h+.574*HZ*sin(a),.028,.069,'#745238',M.metal,5);
    }
    disc(m,g,0,.118,h,.147,.359,'#c29159',M.metal,9);
    disc(m,g,0,.127,h,.086,.211,'#754734',M.metal,8);
  }
  // 灯塔驿站的石仓朝海敞开，收绳绞盘、外挑吊杆与屋顶分离，夜里亮灯照见回港船。
  function beacon(m,s,o){
    const {pt:f,w,d}=s,i=4,oak=wood[i];
    hall(m,s,12.312,{deck:true,open:true,rear:'#745543'});
    signFrame(m,s,11.898);
    for(const k of [-1,1]){
      const g=frame(f,w*k,0,0,-PI*k/2);
      for(const j of [-1,1]){
        const x=d*.5*j;
        box(m,g,x-d*.5,-.042,0,x+d*.5,.107,2.601,oak,M.plank);
        arch(m,g,x,.113,8.521,d*.5-.17,2.858,.219,.179,'#957854',M.stone,11);
        tube(m,g,[x-d*.5,.131,9.357],[x+d*.5,.131,9.357],.074,.066,oak,M.plank,6);
        if(j===-1){
          quad(m,g,x-d*.5,0,2.516,x+d*.5,0,11.768,'#604937',M.plank);
          for(let n=0;n<7;n++)quad(m,g,x-1.806+n*.513,.014,2.571,x-1.776+n*.513,.014,11.693,WALNUT,M.plank);
        }
      }
      cornice(m,f,k*1.567,k*(w+.168),d+.047,10.758,1.098,1.584,'#506575','#ac9978',oak,o.snow,7);
      box(m,f,k*1.462,d-.118,0,k*w,d+.069,2.584,oak,M.plank);
      box(m,f,k*2.771-.14,d-.131,9.273,k*2.771+.14,d+.617,9.728,oak,M.plank);
      tube(m,f,[k*2.778,d+.432,9.671],[k*2.778,d+.455,13.138],.046,.031,BRASS,M.metal,6);
      arch(m,f,k*2.618,d+.129,8.394,1.051,2.872,.164,.175,oak,M.plank);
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
      disc(m,b,dx,.483,z,.117,.287,BRASS,M.metal,8);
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
      m.quad(face(j,.743),face(j+1,.743),face(j+1,.833,.042),face(j,.833,.042),j%6===0?GOLD:BRASS,M.metal);
      m.quad(face(j,.833,.042),face(j+1,.833,.042),face(j+1,.832,-.362),face(j,.832,-.362),wood[5],M.plank);
      const t=j%6===0?.451:j%2?.66:.597;
      m.tri(face(j-.137,.715,.017),face(j+.137,.715,.017),face(j,t,.017),j%6===0?IVORY:SAND,M.flat);
      if(j%3===0){
        m.tri(face(j,.482,.018),face(j-1.066,.235,.023),f(0,y+.023,z),SAND,M.flat);
        m.tri(face(j,.482,.018),face(j+1.066,.235,.023),f(0,y+.023,z),BRASS,M.flat);
      }
    }
  }
  // 议事柜上的三列刻槽共用同一根轴，木盘留出真正的拨珠行程。
  function publicBoard(m,s){
    const f=s.pt;
    m.pk(s.pk);
    box(m,f,-2.641,-.491,4.291,-.669,-.116,6.193,WALNUT,M.plank);
    quad(m,f,-2.583,-.109,4.434,-.727,-.109,6.084,mix(DARK,WALNUT,.32),M.plank);
    for(const x of [-2.558,-2.174,-.751]){
      box(m,f,x-.036,-.117,4.384,x+.036,-.027,6.102,wood[5],M.plank);
      for(const h of [4.439,6.051])disc(m,f,x,-.023,h,.028,.071,BRASS,M.metal,6);
    }
    for(const z of [4.548,5.043,5.484,5.933]){
      quad(m,f,-2.516,-.064,z-.024,-.722,-.064,z+.028,BRASS,M.metal);
    }
    for(const z of [4.975,5.406,5.837])tube(m,f,[-2.158,-.058,z],[-.726,-.058,z],.014,.016,SAND,M.metal,4);
    m.pk(0);
  }
  // 悬廊议事所。长厅和钟楼只在一侧共墙，另一侧用窄尖顶的档案阁平衡轮廓。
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
        box(m,b,h-.198,-.178,0,h+.198,.467,13.881,main,M.stone);
        box(m,b,h-.251,-.172,.61,h+.251,.513,1.322,stone,M.stone);
      }
      arch(m,b,0,.164,9.188,.77,2.176,.156,.181,main,M.stone,10);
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
        // 窑门内的余烬贴着炉床。两口窑的上升气流错开相位，焰尖始终收在压条以下。
        quad(m,f,x-.386,y+.264,5.542,x+.383,y+.264,6.772,'#5c2e29',M.glow);
        quad(m,f,x-.381,y+.269,5.562,x+.379,y+.269,5.936,'#b4502c',M.glow);
        for(let j=0;j<4;j++){
          const t=.0051*ms+x*3+j*2.32,w=.088+.012*cos(t),u=x+(j-1.5)*.181;
          const h=.533+.134*sin(t)+.082*cos(t*1.931)+.263*sin((j+.5)*PI/4);
          const a=.033*cos(t*.763),b=.046*sin(t*1.271);
          const p=(d,k,q=0)=>f(u+d,y+.274+j*.004+q,5.686+h*k);
          const bright=j%2?'#f0a641':'#eb9139',red=j%2?'#dc662c':'#e87532';
          m.quad(p(-w*.721,0),p(w*.697,0),p(w-a*.44,.263),p(-w-a*.44,.263),bright,M.glow);
          m.quad(p(-w-a*.44,.263),p(w-a*.44,.263),p(.523*w+a,.579),p(-.476*w+a,.579),bright,M.glow);
          m.tri(p(-.476*w+a,.579),p(.523*w+a,.579),p(a*.72+b,1),red,M.glow);
          m.quad(p(-.036,.034,.002),p(.051,.025,.002),p(.046-a*.399,.226,.002),p(-.052-a*.416,.226,.002),'#ffe5a1',M.glow);
          m.tri(p(-.052-a*.416,.226,.002),p(.046-a*.399,.226,.002),p(.956*a,.617,.002),'#ffd384',M.glow);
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
      const y=-.054,z=5.699-.431*j,nOn=Math.round(clamp(value||0)*8);
      for(let n=0;n<8;n++){
        const on=n<nOn,x=-2.049+n*.139+(on?0:.222);
        // 从左到右拨满一列。亮色仅用在珠顶的两小块磨面，底部和边缘保留木纹。
        const p=(a,b,t=0)=>f(x+a*.066,y+t,z+.138+b*.164);
        const bead=on?c:'#8a694b';
        const ring=[[-1,.39],[-.543,.933],[.553,.933],[1,.39],[1,-.326],[.558,-.893],[-.511,-.917],[-1,-.321]];
        for(let i=0;i<8;i++){
          const [u,v]=ring[i],[U,V]=ring[(i+1)%8];
          const shade=i<3?mix(bead,PEARL,.112):mix(bead,DARK,.272);
          m.tri(p(u,v,.011),p(U,V,.011),p(.108,-.137,.052),shade,M.plank);
        }
        m.quad(p(-.454,.621,.036),p(.412,.614,.036),p(.498,.208,.042),p(-.442,.222,.042),
          on?mix(c,IVORY,.427):mix(WALNUT,DARK,.126),on?M.glow:M.plank);
      }
      for(let n=0;n<2;n++)if(projects[id]>n){
        disc(m,f,-2.464+n*.179,y,z+.136,.063,.151,c,M.glow,6);
      }
    }
    m.pk(0);
  }

  // 人物用逐圈手绘的剖面造型。头发、袖子和步行关节分开缓存，换班与眨眼不用重建街道。
  const citizens=[
    // 肤、发、上衣、围裙/外套、裤、瞳、身高倍率
    ['#efb58f','#633d37','#f5e5c8','#486d55','#564635','#67402f',.993],
    ['#e2a67f','#b8ada0','#fff3de','#ddd0b6','#655343','#60422f',1.038],
    ['#f8c19c','#332b38','#e3c693','#728c5c','#674835','#496b53',.976],
    ['#e8ae85','#523732','#bfad92','#4d5763','#5b453b','#4d596c',1.043],
    ['#d99b79','#282938','#c2ae95','#4c6668','#4b3930','#533b32',.998],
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
    herder:   ['#d8a17c','#352c2d','#c1ab90','#826b52','#5c493c','#535739',1.06,.041,.013,0,'vest',.746],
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
      [5.066,.482+w,.346],[5.452,.253,.194],[5.876,.144,.154]],j=>j===4?skin:j===3?shirt:coat,M.flat,6);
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
      segment('hand',[[-.196,.072],[.027,.122],[.175,.074]],skin);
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
  function plait(parts,which,side,wide,near,mid,hair,ink,tie){
    const g=parts.plaits||(parts.plaits=new Mesh()),florist=which===2,milk=which===14;
    const x=.414+wide,h=milk?1.694:florist?1.473:1.727,tip=-.204-h;
    const spine=t=>[side*(x+.042*sin(PI*t)-.162*t*t),-.084+.493*t*(1.629-.629*t),-.204-h*t];
    const steps=near?14:mid?11:6,n=near?5:4,rows=near?3:2;
    for(let j=0;j<rows;j++){
      const chain=[];
      for(let s=steps;s>=0;s--){
        const t=s/steps,[X,Y,Z]=spine(t);
        const a=j*TAU/rows+t*(near?13.147:mid?10.649:5.418),d=.056*(1-.39*t);
        const u=X+d*sin(a),v=Y+d*.811*cos(a),r=(florist?.079:.084)*(1-.467*t);
        chain.push(Array.from({length:n},(_,b)=>{
          const q=TAU*b/n;
          return [u+r*cos(q),v+r*.916*sin(q),Z+.027*sin(q+a)];
        }));
      }
      const tone=j===0?hair:j===1?mix(hair,ink,.626):mix(hair,IVORY,.063);
      loft(g,chain,k=>k===0?ink:tone,M.flat,true);
    }
    const [u,v]=spine(1);
    turn(g,world,u,v,tip,[[-.319,.024,.031,.044,side*.041],[-.192,.087,.074,.024,side*.013],
      [-.066,.074,.053,-.016],[.055,.047,.044]],k=>k===2?hair:mix(hair,ink,.327),M.flat,near?7:5);
    turn(g,world,u,v,tip,[[-.114,.077,.061],[-.073,.096,.079],[.067,.088,.068],[.093,.081,.064]],
      k=>k===1?tie:mix(tie,IVORY,.174),M.cloth,near?8:5);
    if(near&&florist){
      for(const s of [-1,1]){
        g.quad([u,v+.081,tip],[u+s*.121,v+.076,tip+.111],[u+s*.108,v+.069,tip-.111],
          [u,v+.086,tip-.064],tie,M.cloth);
      }
      disc(g,world,u,v+.087,tip-.028,.032,.077,'#ffda91',M.metal,7);
    }
  }
  function dressResident(parts,a,near,mid,cold){
    const {id,i,w,female,wide}=a,[skin,hair,shirt,coat,trousers]=a.colors,[shape,color]=hats[id];
    const {torso,head}=parts,n=near?16:mid?11:7,fall=near?7:5,stitch=mix(color,IVORY,.46);
    const ink=mix(hair,DARK,.373),light=mix(hair,IVORY,.16);
    const fold=(rings,c)=>turn(head,world,0,-.051,0,rings,c,M.cloth,n);
    const line=(points,r,c)=>strip(head,world,points,r,c,M.cloth,4);
    const loop=(x,y,z,r,d,h,c=hair)=>oval(head,world,x,y,z,r,d,h,c,M.flat,fall,mid?4:3);
    if(shape==='straw'){
      // 内外两圈草编方向不同。养蜂人的纱罩掀到帽檐后方，失焦时仍留宽檐。
      const bee=id==='keeper',r=bee?.812:.916;
      fold([[.576,.513,.47],[.54,r,.895*r],[.694,r+.017,.913*r],[.874,.57,.526],[1.334,.468,.438],[1.437,.302,.295]],k=>
        k===2?stitch:k===3?mix(color,DARK,.284):color);
      fold([[.839,.583,.519],[1.029,.54,.493]],bee?'#614b39':'#744a32');
      if(bee){
        for(let j=0;j<n;j++){
          const p=(j,h)=>{const b=.187-(PI+.374)*j/n;return [(.731-.131*h)*cos(b),(.676-.187*h)*sin(b)-.044,.678-2.136*h];};
          head.quad(p(j,0),p(j+1,0),p(j+1,1),p(j,1),'#b8b9a1',M.glass);
          if(mid&&j%2===0)head.stem(p(j,0),p(j,1),.009,.011,stitch,M.cloth,4);
        }
        for(const k of [-1,1])line([[k*.542,.301,.641],[k*.447,.26,-.411],[k*.181,.267,-.932]],.014,'#96613d');
      }else if(mid){
        for(const k of [-1,1])loop(.442*k,.024,-.328,.082,.116,.281,ink);
        if(near)for(let j=0;j<3;j++)loop(-.451-.046*j,.228,1+.125*j,.047,.028,.157,'#c49a57');
      }
    }else if(shape==='veil'){
      const linen=id==='dairy',wideCap=id==='cook';
      fold([[.404,.522+wide,.468],[.536,.557+wide,.501],[.921,.569,.481,-.09],
        [1.258,.512,.454,-.201],[1.452,.301,.298,-.256],[1.519,.119,.124,-.291]],
        k=>k===0?stitch:k===5?mix(color,ink,.154):color);
      // 后脑收成软褶，用浅色布带在结处束紧。侧带沿发髻的弧度向下落。
      const foldBack=(j,h)=>{
        const a=(j/n-.5)*2.413,c=cos(a),s=sin(a);
        const k=[.553,.659,.727,.622,.513][h],wr=.023*cos(8*a)*sin(PI*h/4);
        const z=[.138-.491*c,.207-.202*c,.429,.868,1.179][h];
        return [s*(k*.793+wr),-.141-(k+wr)*c,z-.067*c];
      };
      tailored(head,n,5,foldBack,(j,k)=>k===0||k===3?stitch:mix(color,stitch,.157*(1+sin(j*37/n))),false);
      if(mid)oval(head,world,0,-.707,-.052,.137,.126,.227,stitch,M.cloth,near?8:6,3);
      const capEdge=(a,j)=>{
        const u=sin(a),k=sin(a*7)*.028+.011*cos(a*13);
        const r=(.554+wide)+j*.017;
        return [r*u,cos(a)*(.499+j*.009)-.039,.484-.261*u*u+.157*j+k];
      };
      for(let j=0;j<n;j++){
        const a=(2*j/n-1)*1.61,b=(2*(j+1)/n-1)*1.61;
        head.quad(capEdge(a,0),capEdge(a,.784),capEdge(b,.784),capEdge(b,0),wideCap?PEARL:stitch,M.cloth);
        head.quad(capEdge(a,.785),capEdge(a,1),capEdge(b,1),capEdge(b,.785),mix(color,ink,.283),M.cloth);
      }
      if(mid)for(const k of [-1,1]){
        const ribbon=[[-.014,-.759,.013,.076],[.176,-.726,-.244,.085],[.213,-.638,-.522,.079],
          [.186,-.576,-.873,.059],[.146,-.507,-1.063,.052]];
        tailored(head,2,5,(j,h)=>{
          const [x,y,z,r]=ribbon[4-h];
          return [k*x+r*(j-1),y-.017*(j===1),z+.044*(j-1)*k];
        },(j,h)=>h===0?stitch:j===1?mix(color,stitch,.323):color,false);
        // 掖在布边下方的双鬓，下端收尖，避免穿出头巾。
        turn(head,world,k*(.434+wide),.143,0,[[-.46,.01,.012,.037,k*.018],[-.156,.063,.046,.053],
          [.161,.097,.084,.052],[.428,.063,.058,-.038,-.015*k]],hair,M.flat,6);
      }
      if(!wideCap)for(const k of (linen?[1]:[-1,1]))plait(parts,i,k,wide,near,mid,hair,ink,linen?'#467678':'#ba9957');
    }else if(shape==='roll'){
      const artisan=id==='boatwright';
      fold([[.431,.538+wide,.506],[.481,.571+wide,.542],[artisan?.689:.881,.537+wide,.508],[.962,.482,.453],[1.294,.274,.241,-.08]],
        j=>j===1?stitch:color);
      const k=artisan?-1:1;
      loop(k*.481,-.14,.713,.153,.163,.234,stitch);
      if(id==='tiller')for(const c of [-1,1])loop(.459*c,-.154,.185,.196,.196,.454,ink);
      if(!artisan){
        const r=id==='charcoal'?.316:.293;
        loop(-.127,-.539,.946,r,r,.523,hair);
      }
      line([[k*.527,-.161,.68],[k*.567,-.297,.293],[k*.53,-.304,-.28]],.053,color);
    }else if(shape==='felt'||shape==='cap'){
      const wideBrim=shape==='felt',slant=id==='grower'||id==='builder'?-1:1;
      const e=wideBrim?.672:.519,r=id==='miller'?.711:.596;
      if(id!=='miller')fold([[.463,.521+wide,.479],[.573,e,e*.946],[.691,e+.027,e*.92],
        [.796,.541+wide,.497],[1.096,r,r*.827,0,.085*slant],[1.471,.31,.325,-.037,.166*slant],[1.548,.104,.143,-.072,.181*slant]],
        j=>j===1?stitch:j===3?mix(color,STEEL,.336):color);
      if(id==='miller'){
        bakerBonnet(head,near,mid,true,color);
      }else if(id==='netter'){
        loop(.147,-.052,1.557,.144,.126,.203,stitch);
        if(mid)for(let j=0;j<9;j++)line([[-.448+.113*j,.474-.015*(j-4)**2,.54],[-.42+.111*j,.47-.013*(j-4)**2,.67]],.012,stitch);
      }else if(mid&&id==='builder')line([[-.474,.268,.706],[-.607,.173,1.342],[-.651,.145,1.48]],.027,'#b28257');
    }else if(shape==='hood'){
      // 向耳前翻出的软兜帽。布纹在两侧收下，帽檐至肩膀连续，不留下直角洞口。
      const deep=id==='coppice',base=[
        [-1.494,.497,-.089,.21],[-.919,.567,-.031,.257],[-.346,.603,.03,.413],
        [.42,.608,.047,.568],[.817,.591,.029,.484],[1.122,.487,-.014,.346],
        [1.324,.351,-.092,.272],[deep?1.719:1.53,.111,-.189,.219]];
      const hood=near?base:base.filter((r,j)=>[0,2,3,4,6,7].includes(j));
      const cloth=mix(color,IVORY,.087),shade=mix(color,ink,.344),hem=mix(color,IVORY,.409);
      const P=(j,k)=>{
        const [h,r,y,fold]=hood[k],a=fold-(PI+fold*2)*j/n;
        const c=cos(a),s=sin(a),t=k/(hood.length-1);
        const d=r+(.024*cos(3.17*a+i)+.022*cos(8*a))*(1-t*t);
        return [c*d,d*s+y,h+.058*c+.061*cos(a*3+.29*i)*(1-t)];
      };
      for(let j=0;j<n;j++){
        const row=idx=>hood.map((r,k)=>P(idx,k)),a=row(j),b=row(j+1);
        const ns=(p,k)=>norm(p[0],p[1],.57*(k/(hood.length-1)-.447));
        for(let k=1;k<hood.length;k++){
          const edge=j===0||j===n-1;
          const dye=(idx,t)=>edge?hem:t===0?shade:mix(color,t>hood.length-3?cloth:shade,clamp(.281+.252*sin(3*PI*idx/n+1.726*i+.338*t)));
          const A=dye(j,k-1),B=dye(j+1,k-1),C=dye(j+1,k),D=dye(j,k);
          const r=a[k-1],u=b[k-1],v=b[k],h=a[k];
          head.triN(r,u,v,ns(r,k-1),ns(u,k-1),ns(v,k),A,B,C,M.cloth);
          head.triN(r,v,h,ns(r,k-1),ns(v,k),ns(h,k),A,C,D,M.cloth);
        }
      }
      // 用两侧边线作帽檐的起、终点。帽冠最后一圈闭合，面板和包边共用所有接缝。
      const first=near?3:2,last=hood.length-1;
      const roof=(k,j)=>{
        const left=P(n,k),right=P(0,k),t=(k-first)/(last-first),u=j/n,a=PI*(1-u),p=sin(a);
        return [left[0]+(right[0]-left[0])*.5*(1+cos(a)),
          left[1]*(1-u)+right[1]*u+p*(.128+.224*sin(t*PI)-.031*t),
          left[2]*(1-u)+right[2]*u+p*(.197+.053*cos(4*a))*(1-t)];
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
        const core=[0,hood[last][2],hood[last][0]+.051];
        head.tri(core,P(j+1,last),P(j,last),color,M.cloth);
        head.tri(core,roof(last,j+1),roof(last,j),color,M.cloth);
      }
      if(mid){
        for(const q of [0,n])line(hood.slice(0,first+1).map((r,k)=>P(q,k)),.026,hem);
        for(let j=0;j<n;j++)head.stem(roof(first,j),roof(first,j+1),.024,.019,stitch,M.cloth,4);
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
      // 顺着耳前到下巴逐渐放长。让鬓角与下颌咬成一道曲线，保留唇形。
      const length=id==='netter'?.752:id==='herder'?.682:id==='boatwright'?.314:.449;
      const loops=near?18:mid?14:8;
      const pt=(j,r)=>{
        const a=(j/loops-.5)*PI*.961,flank=abs(sin(a)),front=cos(a);
        const top=-.654+flank**2.18*.416+.023*sin(11.247*a);
        const bottom=-.873-length+(length+.376)*flank**(id==='boatwright'?3.66:2.284)+.048*sin(j*4.198+i);
        const x=(.441+wide-.048*r-.089*r**2*front)*sin(a);
        const v=.065+(.329+.036*sin(r*PI)-.154*r*r+.011*sin(j*4.153))*front;
        return [x,v,top*(1-r)+bottom*r];
      };
      const rows=mid?4:3;
      tailored(head,loops,rows,(j,k)=>pt(j,k/(rows-1)),
        (j,k)=>k===rows-2?mix(hair,ink,.715):mix(hair,light,.257+.232*cos(j*2.169)),false,M.flat);
      for(let j=0;j<loops;j++){
        const p=pt(j,1),q1=pt(j+1,1);
        head.tri(p,[0,.039,-.934-length*.49],q1,ink,M.flat);
        if(near&&j%3===1){
          const a=pt(j+.24,.139),b=pt(j+.495,.158),c=pt(j+.288,.791);
          for(const p of [a,b,c])p[1]+=.021;
          head.tri(a,b,c,light,M.flat);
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
      const width=1+w;
      strip(torso,world,[[-.362*width,.21,5.255],[-.229,.327,4.948],[0,.462,4.872],[.28,.293,5.028],[.349*width,.165,5.28]],.031,BRASS,M.metal,5);
      disc(torso,world,0,.456,4.757,.077,.189,BRASS,M.metal,8);
      disc(torso,world,0,.473,4.757,.043,.116,id==='glazier'?'#84494d':TEAL,M.flat,6);
    }else{
      // 缩口皮袋。腰带从袋盖后穿过，缀一枚圆钉；背袋扣露在身侧，给手腕让出前方。
      const u=.384+w,v=.138;
      const bag=(x,y,z)=>[u+.788*x+.616*y,v+.788*y-.616*x,2.885+z];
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
      strip(torso,world,[[.431+w,.096,3.54],[.31,.275,3.889],[.088,.411,4.163],[-.266,.341,4.555],[-.328,.287,4.944]],.036,leather,M.cloth,5);
      disc(torso,bag,0,.151,.491,.037,.091,BRASS,M.metal,8);
    }
    // 羊皮翻领在冬装厚呢下收起，避免两层独立围领互相穿透。
    if(id==='herder'&&!cold){
      for(let j=0;j<11;j++){
        const a=j*TAU/11;
        oval(torso,world,.416*cos(a),.287*sin(a),5.192+.172*sin(a),.166,.127,.218,j%2?PEARL:IVORY,M.cloth,6,3);
      }
    }
    if(!near)return;
    if(female){
      const stone=id==='glazier'?'#80a4a3':id==='reaper'?'#b58a45':'#c59476';
      for(const k of [-1,1]){
        loop(k*(.483+wide),.114,-.382,.026,.028,.06,BRASS);
        loop(k*(.483+wide),.114,-.489,.042,.044,.092,stone);
      }
    }
  }
  // 工种的手持件按实际腕点安放。只给正在露面的居民建立相应工具和精度的缓存。
  const handcraft=new Map();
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
      wheat(m,f,0,.01,.457,.773);
      turn(m,f,0,0,0,[[-.427,.167,.123],[.074,.098,.086],[.509,.143,.096]],wheatColor,M.leaf,8);
      tie(0,0,.052,.112,'#855735');tie(0,0,.16,.116,WALNUT);
    }else if(id==='reaper'){
      // 新磨过的短镰贴着身体收起，镰口朝上，避开旁人的行走范围。
      rod([0,0,-.34],[.018,.032,.716],.053,'#8e5a36',.041);
      const arc=(j,k)=>{
        const b=j*.271,r=.253+.047*k*(1-j*.083);
        return [.267-r*cos(b),.031,.688+r*2.37*sin(b)];
      };
      for(let j=0;j<10;j++)for(const k of [0,.36])m.quad(arc(j,k),arc(j+1,k),arc(j+1,k?1:.36),arc(j,k?1:.36),k?'#838680':'#d1c6aa',M.metal);
      rod([0,0,.419],[.015,.034,.634],.059,BRASS);
    }else if(id==='tiller'){
      for(let j=0;j<3;j++){
        const x=(j-1)*.149,y=j===1?.049:0;
        turn(m,f,x,y,0,[[-.397,.019],[-.147,.109],[.151,.12],[.213,.047]],j=>j<1?PEARL:'#c77765',M.flat,n);
        for(let k=0;k<4;k++)leaflet(m,[x,y,.152],j+.287+k*1.66,.128,.071,.342+.312*(k%2),k%2?'#67904c':'#769754',.56,.419);
      }
      rod([-.229,.084,.251],[.238,.088,.251],.028,BRASS);
    }else if(id==='herder'){
      rod([0,0,-3.776],[0,0,2.72],.046,WALNUT,.058);
      for(const z of [-.36,.19,2.168])tie(0,0,z,.057);
      const hook=b=>[.193-.193*cos(b),0,2.677+.481*sin(b)];
      for(let j=0;j<10;j++)rod(hook(.394*j),hook(.394*(j+1)),.057,BRASS,.054);
    }else if(id==='dairy'){
      turn(m,f,0,0,0,[[0,.293],[.096,.343],[.516,.346],[.601,.311]],k=>k===2?wheatColor:gold,M.flat,n);
      tie(0,0,.409,.351,'#a5793c');
      for(let k=0;k<4;k++)spire(m,f,.197*cos(k*1.72),.169*sin(k*1.72),.587,.609,.029,.029,'#bc8a4a',M.flat,5);
      if(mid)for(let j=0;j<5;j++)disc(m,f,.11*(j-2),.348-.015*(j-2)**2,.219,.019,.055,'#ac8242',M.flat,5);
    }else if(id==='keeper'){
      const oak='#996636';
      for(const k of [-1,1]){
        box(m,f,k*.346-.024,-.053,0,k*.346+.024,.05,.987,oak,M.plank);
        box(m,f,-.361,-.052,.446*k+.42,.366,.053,.446*k+.538,oak,M.plank);
      }
      quad(m,f,-.329,0,.071,.324,0,.884,gold,M.flat);
      for(let j=0;j<4;j++)for(let h=0;h<3-(j%2);h++){
        const x=(h-1+.5*(j%2))*.184,z=.247+j*.171;
        disc(m,f,x,.062,z,.069,.154,j%3?'#dca85b':'#b17b39',M.flat,6);
        if(near)disc(m,f,x,.071,z,.051,.118,mix('#af6c34',wheatColor,.214*random(j,h)),M.flat,6);
      }
    }else if(id==='grower'){
      turn(m,f,0,0,0,[[0,.263,.18],[.137,.308,.234],[.649,.397,.266],[.681,.314,.203]],WALNUT,M.plank,n);
      for(let j=0;j<4;j++){
        const px=(j%2-.5)*.281,y=(ir(j/2)-.5)*.212,h=.626+.021*j;
        oval(m,f,px,y,h,.139,.114,.291,j%3?'#af543b':'#adb15c',M.flat,mid?7:5,4);
        if(mid)leaflet(m,[px,y,h+.245],j,.116,.061,.131,'#74833d');
      }
      for(const z of [.184,.499])turn(m,f,0,0,z,[[0,.324+.165*z,.256+.034*z],[.066,.334+.165*z,.261+.031*z]],SAND,M.cloth,n);
    }else if(id==='coppice'){
      rod([0,0,-.3],[.067,.041,1.237],.034,'#614732',.016);
      for(let j=0;j<10;j++)leaflet(m,[.045,.031,.427+j*.071],j*2.181,.224-.007*j,.069,.314,j%2?'#597746':'#8c9e63',.38,.187);
      oval(accent,f,0,.034,.147,.113,.118,.17,'#8d5b35',M.flat,n,4);
      spire(accent,f,0,.034,.217,.339,.127,.074,'#635138',M.plank,n);
    }else if(id==='charcoal'){
      turn(m,f,0,0,.019,[[0,.181],[.083,.236],[.16,.197],[.689,.19],[.828,.221],[.993,.066]],j=>j===2||j===3?'#efa769':STEEL,M.metal,n);
      if(mid)for(let j=0;j<5;j++)rod([.191*cos(j*1.257),.191*sin(j*1.257),.111],[.19*cos(j*1.257),.19*sin(j*1.257),.763],.016,STEEL);
      strip(m,f,[[-.186,0,.847],[-.114,0,1.302],[.144,0,1.302],[.191,0,.824]],.019,STEEL,M.metal,5);
    }else if(id==='netter'){
      // 收起的鱼网从两侧的握绳自然下垂，下缘挂着坠子。两组绳索交错结网。
      const p=(i,j)=>[(i/6-.5)*(.825-.451*j/6),.091*sin(.921*i)+.054*j/6,-.321*j-.472*sin(i*.524)];
      for(let j=0;j<6;j++)for(let i=0;i<7;i++){
        if(i&&i<6&&j%2)continue;
        rod(p(i,j),p(i,j+1),.009,SAND);
        if(i<6)rod(p(i,j),p(i+1,j),.009,j%2?WALNUT:SAND);
      }
      for(const j of [0,2,4,6])oval(m,f,...p(j,6),.047,.052,.116,STEEL,M.flat,5,3);
    }else if(id==='boatwright'||id==='builder'||id==='ringer'){
      const bell=id==='ringer',tool=id==='boatwright';
      if(bell){
        turn(m,f,0,0,0,[[0,.218],[.047,.244],[.176,.172],[.521,.134],[.652,.059],[.804,.049]],j=>j===1?GOLD:BRASS,M.metal,n);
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
        rod([0,0,-.312],[0,0,.796],.043,'#8b5938',.033,accent);
        rod([0,-.106,.724],[0,.128,.724],.072,'#825537',.081,accent);
        rod([0,.103,.724],[0,.13,.724],.083,'#6c5742',.083,accent);
        rod([0,0,-.177],[0,0,.134],.047,'#9b7146',.049,accent);
      }else if(bell){
        rod([0,0,-.21],[0,0,.643],.03,WALNUT,.024,accent);
        oval(accent,f,0,0,.643,.056,.053,.122,'#91653f',M.plank,n,3);
      }else{
        rod([0,0,-.227],[0,0,.333],.037,WALNUT,.042,accent);
        rod([0,0,.281],[0,.077,.404],.025,BRASS,.024,accent);
        accent.tri([-.112,.094,.363],[.111,.094,.363],[.008,.101,.794],'#b6b1a5',M.metal);
        if(near)accent.tri([-.108,.099,.376],[.009,.111,.783],[-.041,.099,.395],PEARL,M.metal);
      }
    }else if(id==='spring'||id==='potter'){
      const size=id==='potter'?.741:.831;
      if(mid)jug(m,f,0,0,0,size,id==='potter'?clay:'#578484');
      else turn(m,f,0,0,0,[[0,.153],[.57,.246],[.976,.127],[1.166,.133]],id==='potter'?clay:'#578484',M.plaster,7);
      if(id==='potter')rod([0,0,-.146],[.031,0,.51],.021,BRASS,.026,accent);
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
    }else if(id==='cook'){
      turn(m,f,0,0,0,[[0,.216],[.211,.283],[.541,.351],[.633,.358],[.648,.294],[.457,.246]],j=>j===3?SAND:'#966449',M.plank,n);
      spire(m,f,0,0,.489,.53,.277,.279,'#b87443',M.flat,n);
      rod([0,0,-.532],[.073,0,.548],.023,WALNUT,.028,accent);
      oval(accent,f,0,0,-.538,.077,.056,.133,WALNUT,M.plank,7,3);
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
      const show=id==='builder'||id==='boatwright'||id==='ringer'||id==='coppice'||id==='grower';
      const pace=sin((4.711+.227*(a.i%4))*t+2.17*a.i);
      const middle=4*talking*(1-talking),s=fold?.797:show?.923:1;
      const target=fold?[-.364-a.w,.474,4.142+.097*wave+bob]:show?
        [-.801-a.w,.653+.053*pace,4.386+.127*wave+bob]:
        [-.693-a.w+.077*pace,.394,5.651+.162*wave+bob];
      for(let k=0;k<3;k++)hand.at[k]+=(target[k]-hand.at[k])*talking;
      hand.at[1]+=.134*middle;hand.at[0]-=.086*middle;
      hand.pitch+=(PI+(fold?1.275:show?1.581:2.994+.068*pace)-hand.pitch)*talking;
      hand.turn=1.202+(fold?-.485:show?-1.584:-1.213+.204*pace)*talking;
      hand.grip=.32*(1-s*talking);
    };
    if(!bag&&!workpiece){
      if(!p.walking&&Math.abs(p.step||0)<.024&&a.cut==='apron'){
        const tuck=.341+.077*sin(t*.819+a.i);
        const h=hands[1];h.at[0]+=(.456-h.at[0])*tuck;h.at[2]+=(3.774+.084*wave-h.at[2])*tuck;
        h.at[1]+=.311*tuck;h.pitch+=(PI+.859-h.pitch)*tuck;
      }
      greet();return;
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
    const support=(r,h)=>{for(const k of [-1,1])gesture(k===1?1:0,[x+r*k,v-.016,z+h],-1.112);};
    if(bag||dist&&id!=='farmer'&&id!=='herder'&&id!=='spring'){
      z+=.053*wave;
      place('item',x,v,z,.014*wave,angle);
      support(.371,.303);
    }else if(id==='herder'){
      // 牧杖轻触行走地面。落杖时杖尖向前，行进时随脚错开。
      const x0=.641,v0=.408-.214*swing,foot=toWorld(x0,v0+.069,0);
      const base=typeof p.ground==='function'?max(-.392,min(.497,(p.ground(foot[0],foot[1])-p.z)/scale)):0;
      const h=base+.047+.204*Math.abs(swing)+.097*lift;
      place('item',x0,v0,h+3.776,-.061+.031*wave);
      gesture(1,[x0,v0,h+3.87],-.652);greet();
    }else if(id==='farmer'||id==='reaper'||id==='coppice'||id==='charcoal'){
      const lamp=id==='charcoal',crop=id==='farmer';
      x=(crop?.143:.533)+.053*roll;v=(crop?.599:.39)+.112*lift-.143*swing;z=3.594+bob+(crop?.605:.698)*lift;
      const pitch=lamp?.062*wave:crop?.061-.276*lift:-.223+.119*roll;
      place('item',x,v,lamp?z-1.296:z,pitch,angle);
      gesture(1,[x+(crop?.071:.021),v-(crop?.069:.031),z],lamp?-1.112:-.59);
      hands[1].grip=lamp?.791:.936;
      if(id==='coppice'){
        const seed=[-.31,.55,4.108+.45*lift+bob];
        gesture(0,seed,-1.38);
        hands[0].support=true;hands[0].grip=.388;
        place('accent',seed[0],seed[1],seed[2]+.178);
      }else if(crop){
        gesture(0,[x-.108-.039*roll,v+.043*lift,z+.331+.103*lift],-1.213,.624+.376*energy);
      }else greet();
    }else if(id==='netter'){
      z=4.421+bob+.338*lift;
      // 收网时两手一提一送，宽松的网衣保持悬垂。
      const alpha=.138*roll;
      place('item',x,v,z,.094*wave,alpha);
      for(const k of [-1,1])gesture(k>0?1:0,[.409*k,v+.409*k*alpha,z+.063],-.918);
    }else if(id==='cook'||id==='potter'||id==='ringer'||id==='builder'||id==='boatwright'){
      const kitchen=id==='cook',bell=id==='ringer',pot=id==='potter',plane=id==='builder';
      x=pot?-.147:bell?-.203:plane?-.106:-.142;
      v=.623;z+=.079*wave+(bell?.27:0);
      place('item',x,v,z,0,kitchen||pot?angle:0);
      const hold=bell?.037:pot?.227:kitchen?.304:.283;
      gesture(0,[x-hold,v-.063,z+(bell?.754:pot?.471:kitchen?.314:.279)],bell?-.421:-1.129);
      hands[0].grip=bell?.879:.699;
      if(kitchen){
        // 木勺碗沿内旋。把勺底放到汤面以下，柄端划过掌心。
        const dip=energy*sin(action),stir=.149*roll,swirl=.137*dip;
        const H=z+1.046+.071*wave;
        place('accent',x+stir+.042,v+swirl,H,.036*roll);
        gesture(1,[x+stir+.106,v+swirl-.018,H+.092],-.181);
        hands[1].grip=.951;
      }else if(pot){
        // 刻花针的尖端贴着湿陶腹部，第二手把针尖沿釉边引过半圈。
        const h=.315+.286*lift;
        const rr=h<.46?.161+.074*(h-.086)/.374:.235-.016*(h-.46)/.22;
        const a=.434+.317*roll,tip=[x+(rr+.012)*cos(a),v+(rr+.012)*sin(a),z+h];
        const face=PI*.5-.012+.371*roll,tilt=-1.926+.152*lift;
        const len=.507*sin(-tilt)/HZ;
        const grip=[tip[0]+sin(face)*len,tip[1]-cos(face)*len,tip[2]-.507*cos(tilt)];
        place('accent',...grip,tilt,face);
        gesture(1,[grip[0]+.018,grip[1]-.057,grip[2]+.019],-.683);
      }else if(bell){
        // 握上方的铃环，槌端敲下沿。槌头与铃口一触即分。
        const sweep=energy*(1-Math.pow((1+cos(action*1.663))*.5,7));
        const theta=1.243-.472*sweep,hit=z+.133;
        const grip=[x+.268+.643*sin(theta)/HZ+.019*sweep,v-.067,hit+.145+.223*sweep];
        place('accent',...grip,-1.786+.792*sweep,theta);
        gesture(1,[grip[0],grip[1]-.053,grip[2]],-.673);
      }else{
        // 木槌下落的落点固定在木楔表面。抹刀以同一左掌承托，把湿灰沿砖背抹开。
        const raising=smooth((.5+.5*sin(action*1.992)-.129)/.856);
        const press=1-energy*raising;
        const theta=plane?1.374+.191*roll:1.224;
        const x0=x+(plane?.047+.139*roll:.126),v0=v+(plane?.027*energy:.024);
        const reach=(plane?.652:.724)/HZ;
        const grip=[x0+sin(theta)*reach,v0-cos(theta)*reach,
          z+.539+(plane?.237:.377)+(plane?.141:.591)*(1-press)];
        const tilt=-PI/2+(plane?.068:.932)*(1-press);
        place('accent',...grip,tilt,theta);
        gesture(1,[grip[0]+.018,grip[1]-.067,grip[2]-.051],-.881+.179*press);
        hands[1].grip=.894;
      }
    }else{
      // 把蜂巢、彩窗迎到光下检查。其余双手物件按底部宽度托住。
      const glass=id==='glazier',bee=id==='keeper',root=id==='tiller',urn=id==='spring';
      const h=glass?.436:root?.031:urn?.527:.249,w=glass?.293:root?.214:urn?.238:bee?.364:.299;
      z+=(glass?-.24:.036)+(glass||bee?.527:root?.24:.165)*lift;
      const spin=angle+(glass||bee?.329*roll:.156*roll);
      place('item',x,v,z,.071*wave,spin);
      for(let j=0;j<2;j++){
        const k=j?1:-1;
        gesture(j,[k*w*cos(spin),v+k*w*sin(spin)-.024,z+h],-1.247);
        hands[j].support=true;hands[j].grip=.443;
      }
    }
    submitModel(m,prop,p.pk);
  }
  const outfits=new Map();
  // 面部剪影由下颌宽、颏长、眼宽高、眼尾、眉峰、唇角、眼距和分发线共同决定。
  // 前十行沿用商铺和路人的 style，余下顺序与港务簿一致。数值单位是模型的格与高度。
  const headScales=[.984,.94,.981,.94,.945,.936,.976,.988,.976,.943,.957,.985,.994,.943,.976,.974,.953,.924,.968,.959,.933,.937,.996,.941,.975,.973,.928,.988];
  const portraits=[
    [.96,.024,.106,.177,.052,.033,.097,-.003,-.23], // 市集
    [1.21,.079,.095,.115,-.038,.026,.107,.008,.17],
    [.86,-.035,.108,.184,.081,.038,.089,-.012,.07],
    [1.02,.053,.093,.149,.028,-.046,.048,.004,.18],
    [1.07,.084,.113,.143,.066,-.052,.029,.009,-.08],
    [.96,.132,.096,.132,.047,-.069,.033,-.008,.11],
    [.94,-.008,.099,.163,.065,-.046,.078,-.004,.17],
    [1.19,.004,.099,.116,-.079,.039,.116,.012,0],
    [.92,-.023,.112,.178,.045,.071,.096,.005,-.19],
    [1.13,.108,.103,.104,-.045,.079,.064,.014,.05],
    [1.16,.046,.105,.137,-.038,.019,.086,.013,.09], // 保罗
    [.88,.009,.097,.177,.059,.056,.106,-.007,-.08],
    [1.22,-.017,.102,.142,-.077,.037,.12,.014,-.22],
    [1.06,.136,.106,.125,-.06,.052,.072,.002,-.05],
    [1.12,.021,.108,.163,.018,.013,.119,-.002,.21],
    [.92,-.019,.113,.185,.014,.044,.059,-.011,-.09],
    [1.08,.076,.114,.139,.018,-.048,.097,.012,.17],
    [.97,.134,.096,.129,.062,-.084,.048,-.004,-.18],
    [1.04,.068,.101,.142,.079,-.039,.083,-.009,.04],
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
    [.95,.27,.104,-.021,1.09,.79],  // 比安卡
    [.78,.38,.126,.026,.83,1.25],
    [.98,.09,.079,.033,.79,.81],
    [.83,-.12,.088,-.017,.92,.99],
    [.86,.05,.098,-.054,1.02,1.04],
    [.81,-.07,.079,.008,.72,1.17],
    [.99,.32,.102,.049,1.16,.87],  // 驿使
    [.72,.57,.113,.009,.77,1.03],
    [1.03,.24,.086,-.032,.94,.76],
    [.73,-.24,.097,.028,.68,1.16],
    [.91,.11,.106,.038,.78,1.07],  // 港外麦田
    [.99,.43,.089,.026,1.16,.72],
    [.84,.33,.116,-.038,.92,1.14],
    [.71,.02,.113,-.027,.71,1.18],
    [.86,.42,.108,.021,1.08,.91],
    [1.01,-.08,.077,.031,.94,.78],
    [.81,.04,.108,-.023,.87,1.16],
    [.77,-.29,.107,-.036,.98,1.11],
    [.86,-.07,.084,.012,1.04,.86],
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
  function portrait(parts,i,near,mid,wide,female,skin,hair,iris){
    const {head,open,blink}=parts,[jaw,chin,eyeW,eyeH,tip,brow,smile,gap]=portraits[i];
    const [lid,kind,mw,asym,tempo,snout]=expressions[i];
    const older=[1,7,9,19,25].includes(i),wrinkled=older||i===13;
    const ink=mix(hair,'#201827',older?.677:.595),shadow=mix(skin,'#843e32',.247);
    const blush=mix(skin,'#cf5841',.271),lip=mix(shadow,'#703031',.792);
    const jawWidth=(jaw-.99),full=older?.021:0;
    const cheeks=[[-.948-chin,.086*jaw,.114,.119],[-.891-chin*.93,.16*jaw,.198,.096],
      [-.795-chin*.85,.212+.257*jawWidth,.24,.077],[-.584-chin*.472,.309+jawWidth*.241+full,.299,.052],
      [-.348,.403+jawWidth*.088+full*.52,.371,.025],[-.163,.433+full*.22,.394,.006],
      [.092,.444,.401,0],[.395,.432,.381,-.017],[.708,.304,.264,-.034],[.948,.095,.091,-.043]];
    for(const p of cheeks)p[1]+=wide;
    const bands=near?cheeks:cheeks.filter((p,j)=>(mid?[0,2,3,4,5,6,8,9]:[0,3,4,6,8,9]).includes(j));
    const n=near?22:mid?14:7,crust=mix(skin,'#e68666',.132),light=mix(skin,'#ffcfb0',.133);
    // 两颊用肤色渐变代替悬在脸上的小圆片。脸部的光照仍取自所在场景。
    let prev,ns,cols;
    const rings=bands.map(([z,w,d,y])=>Array.from({length:n},(_,j)=>{
      const u=TAU*j/n;return [w*cos(u),y+d*sin(u),z];
    }));
    for(let k=0;k<bands.length;k++){
      const row=rings[k],lower=rings[max(0,k-1)],upper=rings[min(k+1,rings.length-1)];
      const normals=row.map((p,j)=>{
        const [u,v,w]=unitCross(row[(j+n-1)%n],row[(j+1)%n],lower[j],upper[j]);
        return norm(u,v,w*.892);
      });
      const colors=row.map(([x,y,z])=>{
        const apple=clamp(1-abs(z+.377)*4.291)*clamp(1-abs(abs(x)-.282)*5.62)*clamp(y*5);
        const tone=clamp((-z-.681)*1.99)+clamp((z-.064)*1.464)*.503;
        return mix(mix(mix(light,crust,clamp(1-y*2.6)),shadow,tone),blush,apple);
      });
      for(let j=0;j<n;j++){
        const h=(j+1)%n;
        if(k>0){
          head.triN(prev[j],prev[h],row[h],ns[j],ns[h],normals[h],cols[j],cols[h],colors[h],M.flat);
          head.triN(prev[j],row[h],row[j],ns[j],normals[h],normals[j],cols[j],colors[h],colors[j],M.flat);
        }
        if(j>0&&h&&(k===0||k===rings.length-1))head.tri(row[0],row[k?j:h],row[k?h:j],shadow,M.flat);
      }
      prev=row;ns=normals;cols=colors;
    }
    const face=(x,z,h=0)=>{
      let k=1;while(k<bands.length-1&&bands[k][0]<z)k++;
      const a=bands[k-1],b=bands[k],t=clamp((z-a[0])/(b[0]-a[0]));
      const f=i=>a[i]+(b[i]-a[i])*t;
      return [x,f(3)+f(2)*Math.sqrt(max(.027,1-(x/f(1))**2))+h,z];
    };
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
    const nose=-.316-chin*.197;
    const mouth=-.564-chin*.528;
    const h=-.083-.282*chin;
    const eyePos=.172+.271*wide+gap,eye=eyeH*lid+(older?.016:.0);
    const eyes=mid?parts.gaze=new Mesh():open;
    const brows=mid?parts.brows=new Mesh():head;
    const eyeLight=mix('#ffefd6','#fffdf0',.625);
    for(const s of [-1,1]){
      const x=s*eyePos;
      if(mid&&i!==6){
        oval(head,world,s*(.443+wide),.058,-.166,.081,.084,.231,skin,M.flat,7,3);
        if(near)oval(head,world,s*(.454+wide),.131,-.175,.047,.048,.144,blush,M.flat,5,3);
        if(i===0||i===2)oval(head,world,s*(.458+wide),.094,-.389,.038,.038,.093,IVORY,M.metal,6,3);
        if(near&&[0,2,4,7,11,12,16,23,27].includes(i))
          for(let j=0;j<3;j++)dot(head,s*(.213+j*.035),-.327-.078*random(i,j),.006,.014,mix(shadow,lip,.316),.009,5);
        if(near&&wrinkled){
          const q=x+s*(eyeW+.006),c=mix(skin,shadow,.844);
          brush(head,[[q,h-.068,.1],[q+s*.033,h-.084,.98],[q+s*.055,h-.119,.1]],.005,c);
          brush(head,[[x-s*.047,h-eye-.09,.1],[x+.017*s,h-eye-.115,.71],[x+s*.079,h-eye-.054,.14]],.0047,c);
        }
      }
      if(!mid){
        dot(open,x,h,eyeW,eye+.04,ink,.013,8);
        dot(open,x,h-.021,eyeW-.007,eye+.017,'#f9e9ce',.024,8);
        dot(open,x-.005*s,h,eyeW*.654,eye,mix(iris,ink,.36),.037,7);
        dot(open,x-.019,h+.072,.023,.056,'#faf0dc',.048,6);
      }else{
        const top=[],bottom=[],n=near?11:7;
        const core=face(x,h,.011);
        const tau=tip*(older?.467:.713)+.024*s*asym;
        const bw=eyeW*(female?.926:.91);
        const k=older?.713:female?.487:.595;
        for(let j=0;j<=n;j++){
          const u=-cos(PI*j/n),d=sin(PI*j/n),a=x+u*s*bw;
          const v=h+tau*u-.015*u*u;
          const L=[a,v+(eye+.02)*d**(k+.189)*(1+.074*u),.096+1.11*d];
          const B=[a,v-(eye+.015)*d**(1.086-.131*lid),.1+.749*d];
          if(j){
            const q=top[j-1],r=bottom[j-1];
            tri(open,core,face(q[0],q[1],.008),face(a,L[1],.008),eyeLight,'#d3bbb2','#d9c8c0');
            tri(open,core,face(a,B[1],.008),face(r[0],r[1],.008),eyeLight,eyeLight,'#fbefdf');
          }
          top.push(L);bottom.push(B);
        }
        const lash=female?.029:.017;
        top.push([x+s*(bw+.011),h+tau+.015,.581],[x+s*(bw+lash),h+tau+.067,.035]);
        brush(open,top,female?.0121:.01,ink,.018);
        brush(open,bottom.slice(-6),.0062,mix(ink,skin,.382),.016);
        if(female&&near){
          const p=top[n-2];brush(open,[p,[p[0]+s*.025,p[1]+.049,.058]],.0067,ink,.019);
        }
        const u=x-.003*s,r=bw*(older?.515:.582),R=eye*.981;
        const rim=mix(iris,'#271625',.633),lit=mix(iris,'#ecb769',.436);
        dot(eyes,u,h+.003,r,R,rim,.014,near?16:10,0,mix(iris,ink,.336));
        dot(eyes,u,h-.008,r*.86,R*.832,mix(iris,ink,.632),.018,near?12:8,0,lit);
        dot(eyes,u,h+.014,r*.611,R*.723,'#251c2a',.021,near?10:7);
        if(near){
          const gleam=mix(lit,'#ffdda7',.338);
          brush(eyes,[[u-.596*r,h-.459*R,.136],[u-.343*r,h-.648*R,.796],[u+.05*r,h-.704*R,1],
            [u+.411*r,h-.622*R,.773],[u+.619*r,h-.479*R,.085]],.005,gleam,.024);
        }
        dot(eyes,u-.016,h+R*.424,older?.012:.015,R*.246,'#fffefa',.028,near?8:6);
        dot(eyes,u+.021,h-R*.318,.006,.015,'#f9e1ad',.028,5);
        const high=h+eye+.153+s*asym*.611;
        const tint=older?mix(hair,ink,.473):mix(hair,ink,.563);
        brush(brows,[[x-s*.09,high+brow,.637],[x-s*.043,high+.034+brow*.593,1],
          [x+s*.025,high+.054-brow*.257,.9],[x+s*.068,high+.029-brow*.68,.637],[x+s*.106,high-.009-brow,.233],[x+s*.121,high-.047-brow,.047]],
          female?.01:older?.018:.015,tint,.013);
        if(near)brush(head,[[x-s*.079,h+eye-.005,.057],[x-s*.047,h+eye+.063,.217],
          [x+s*.033,h+eye+.082,.677],[x+s*.071,h+eye+.049+tau,.118]],.0047,mix(skin,shadow,.901),.007);
      }
      brush(blink,[[x-s*.091,h-.037,.197],[x-s*.034,h-.056,.928],[x+s*.027,h-.053,1],
        [x+s*.084,h+.68*tip-.026,.637],[x+s*.108,h+.68*tip+.017,.151]],.011,ink,.013);
      if(i===7||i===3){
        const bridge=Array.from({length:mid?19:11},(_,j)=>{
          const a=TAU*j/(mid?18:10);
          return [x+.14*cos(a),h+.298*sin(a)];
        });
        brush(head,bridge,.01,i===3?SLATE:BRASS,.065);
        if(mid)strip(head,world,[[x+s*.137,.341,h],[s*.409,.224,h+.067],[s*(.438+wide),.066,h+.106]],.0096,BRASS,M.metal,4);
      }
    }
    if(i===7||i===3)brush(head,[[-.041,-.086],[0,-.035],[.041,-.081]],.011,BRASS,.066);
    const lips=mid?parts.lips=new Mesh():head;
    const line=[];
    for(let j=-4;j<=4;j++){
      const u=j/4;
      line.push([u*mw,mouth+(.011+smile*kind)*u*u+asym*u*.325+.004*cos(2.6*u),1-.824*u**4]);
    }
    brush(lips,line,mid?.0079:.0104,lip,.013);
    if(near){
      // 鼻根贴住双眼之间的曲面，鼻翼向两边收细。鼻尖只画向光的一小笔。
      const x=.037*snout,proj=.049*snout;
      turn(head,world,0,.378,nose,[[-.045,x*.526,.019],[-.012,x,.032,.007],[.038,x*.72,proj,.006],
        [.093,x*.59,proj*.72],[.211,x*.697,.02]],j=>j===0?shadow:j===1?mix(crust,shadow,.324):light,M.flat,8);
      brush(head,[[-.042,mouth-.053,.053],[0,mouth-.061],[.041,mouth-.049,.094]],.0064,blush,.008);
      // 唇形与说话节律共用轮廓，人物停止交谈便合口。
      const voice=parts.voice=new Mesh();
      dot(voice,0,mouth-.006,mw*.757,.077,'#6d3437',.017,14,0,'#8c3d35');
      dot(voice,.005,mouth-.036,mw*.523,.03,'#d67a68',.023,8);
      brush(voice,[[-mw*.551,mouth+.021,.091],[0,mouth+.043],[mw*.523,mouth+.026,.132]],.006,'#ffeace',.022);
    }
    if(mid)return {eyePos,h,mouth,smile,mw,tempo,tip,asym};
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
  function clothBuild(i,lod,staff,profile,cold){
    const [skin,hair,shirt,coat,trousers,iris,scale]=profile?.colors||citizens[i],female=profile?profile.female:[0,2,4,7,8].includes(i);
    const senior=i===7,baker=i===1,runner=i===6,apron=profile?profile.cut==='apron':staff&&i<4,vest=profile?profile.cut==='vest':i===4||runner||i===9;
    const w=profile?.w??(baker?.103:senior?.062:female?-.013:.049),n=lod===2?16:lod===1?10:6;
    const torso=new Mesh(),head=new Mesh(),eyes=[new Mesh(),new Mesh()],parts={torso,head,open:eyes[0],blink:eyes[1]};
    const near=lod===2,mid=lod>0;
    const shadow=mix(skin,'#844133',.253),hairShadow=mix(hair,'#201724',.4);
    const suit=i===5,cut=apron||!staff&&i<4?shirt:coat;
    turn(torso,world,0,0,0,[[2.832,.34+w,.24],[3.145,.393+w,.28],[3.682,.333+w,.247],
      [4.441,.412+w,.299,.037],[5.084,.463+w,.265],[5.287,.355+w,.212],[5.412,.199,.168]],
      j=>j===0?trousers:j===1?mix(cut,DARK,.28):cut,M.flat,n);
    turn(torso,world,0,0,0,[[5.281,.191,.16],[5.503,.151,.132],[5.921,.168,.149]],shadow,M.flat,n);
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
        strip(torso,world,[[x,.301,4.845],[x,.276,5.126],[x*1.1,.131,5.407],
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
        const a=TAU*j/l,k=.018*cos(5*a+.22*i);
        return [(dx+k)*cos(a),(dy+k*2)*sin(a),z+.062*cos(a*3)];
      };
      const layers=[[hem,.487+w,.482],[hem+.121,.481+w,.477],
        [hem+.224,.48+w,.469],[3.683,.375+w,.302]];
      tailored(torso,l,4,(j,k)=>pleat(j,...layers[k]),
        (j,k)=>k===1?edge:mix(cut,DARK,k===0?.26:.082+.077*cos(j*TAU*5/l+.22*i)),true,M.flat);
      turn(torso,world,0,.011,3.474,[[0,.402+w,.344],[.14,.398+w,.34],[.32,.395+w,.335]],
        '#623d28',M.plank,n);
      if(mid){
        disc(torso,world,0,.363,3.632,.083,.191,BRASS,M.metal,8);
        disc(torso,world,0,.374,3.632,.057,.123,'#65402b',M.plank,6);
      }
    }
    const caped=vest||suit||senior||i===8;
    const wool=cold?['#804443','#415b59','#a57045','#57566b','#675146'][i%5]:null;
    if(caped){
      const c=profile?mix(coat,shirt,.127):runner?'#4d6059':i===4?'#7e4b32':suit?'#583d45':senior?'#975f46':i===8?'#794c36':'#684333';
      const edge=mix(c,PEARL,.559),lineColor=mix(c,DARK,.329);
      const length=runner?.851:suit?.762:senior?.803:i===8?.713:profile?.449:.516;
      // 从锁骨落到背后的披肩有两个臂缝。袖山躲在披肩内，抬手时从臂缝向前探出。
      // 后背坠长，侧面收短，来回行走时前臂不会拽着整张披肩转动。
      const panels=near?26:mid?16:9;
      const point=(k,q)=>{
        const b=TAU*k/panels,a=b+PI/2,X=cos(a),Y=sin(a),side=abs(X);
        const back=smooth(-Y),seam=smooth(1-abs(Y-.387)/.461);
        const elbow=smooth(1-abs(Y+.452)/.49);
        const front=Y>0?(1-side**3)*.27:0;
        // 束麦、清扫和抹灰都要交叉双臂。肩头开两道短衩，举手时袖山从衩口伸出。
        const slit=(i===10||i===9||i===26)&&Y>0?.436*smooth(1-abs(Y-.764)/.342):0;
        const hem=4.918-length*back-front+.292*seam+.045*cos(a*5+.417*i)+slit+.436*elbow;
        const fold=(.019*cos(b*6+i*.224)+.013*sin(b*11))*(1-.193*q);
        const pad=.733+w+fold+.064*elbow;
        // 有披肩时把围巾与锁骨上方一圈缝在一起。领子从同一圈布面卷起，
        // 保持肩背与前襟的折线连续，粗呢不会从披肩下面零星穿出来。
        if(cold&&q>=3){
          const l=q-3,u=max(0,Y);
          const level=max(hem+.198,5.435-.111*u**3+.027*cos(a*3+i));
          // 折边顺着裹围巾的方向起伏，边上织一圈浅色的斜纹。
          const dx=[.371,.421,.415,.391,.322,.192][l]+w*(5-l)*.063;
          const dy=[.316,.366,.36,.348,.287,.17][l];
          const z=level+[0,.054,.12,.153,.199,.243][l]+(l===2||l===3?.038*X:0);
          return [(dx+fold)*X,(dy+fold)*Y-.018*back,z];
        }
        const z=[hem,hem+.108,5.226+.009*side,5.489,5.566][q];
        const r=[pad,pad-.006,.643+w+fold+.061*elbow,.34,.244][q];
        const d=[.449+.077*back,.446+.075*back,.389,.271,.219][q];
        const height=q===2?max(z,hem+.151):z;
        return [r*X,(d+1.35*fold)*Y-.022*back,height];
      };
      tailored(torso,panels,cold?9:5,point,(j,q)=>{
        if(cold&&q>=3)return q===3||q===7?mix(wool,DARK,.213):
          q===5?mix(wool,IVORY,j%2?.341:.216):mix(wool,IVORY,.066*(1+sin(j*TAU*5/panels+i)));
        return q===0?edge:q===3?mix(c,lineColor,.366):mix(c,IVORY,.037*(1+cos(j*TAU*6/panels+i*.224)));
      });
      if(near)for(let j=0;j<panels;j++){
        const k=point(j,0),u=point(j+1,0);
        torso.quad(k,[k[0]*.968,k[1]*.96,k[2]+.012],[u[0]*.968,u[1]*.96,u[2]+.012],u,lineColor,M.cloth);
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
        const bright=mix(BRASS,IVORY,.488),count=near?12:8;
        const rim=(j,d,size=1)=>mount(.086*size*cos(TAU*j/count),d,.206*size*sin(TAU*j/count));
        for(let j=0;j<count;j++){
          torso.quad(rim(j,-.042),rim(j+1,-.042),rim(j+1,.021,.91),rim(j,.021,.91),mix(BRASS,DARK,.261),M.metal);
        }
        disc(torso,mount,0,.021,0,.078,.189,BRASS,M.metal,count);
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
      }else disc(torso,world,-.003,.478,5.043,.081,.198,BRASS,M.metal,6);
      if(senior){
        turn(torso,world,0,0,0,[[1.938,.532,.537,.053],[2.071,.53,.524,.041],[2.694,.484,.42,.04],
          [3.261,.451,.318]],q=>q?trousers:mix(trousers,PEARL,.23),M.cloth,n);
      }
    }
    if(mid){
      turn(torso,world,0,0,0,[[5.194,.32,.225],[5.393,.264,.236],[5.514,.202,.18]],
        baker?'#b94f3c':shirt,M.cloth,10);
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
    limbModels(parts,i,staff,near,mid,shirt,cut,trousers,skin,vest,cold);
    if(!profile)props(parts,i,staff,near,mid);
    // 依据头部各圈实际宽度求面部曲线，眼睑、唇线和眉毛都贴在曲面上。
    const wide=profile?.wide??(baker||senior?.036:0);
    const face=portrait(parts,i,near,mid,wide,female,skin,hair,iris);
    hairstyle(parts,i,near,mid,hair,hairShadow,wide,staff,profile?hats[profile.id][0]:null);
    if(profile)dressResident(parts,profile,near,mid,cold);
    return {...bindParts(parts),w,scale,cold,face};
  }

  // 膝、肘、腕和鞋底都有独立支点。所有长度用同一套身材，屈膝不会拉长小腿。
  function limbModels(parts,i,staff,near,mid,shirt,cut,trousers,skin,vest,cold){
    const k=near?10:mid?8:6,runner=i===6,short=i===2,sleeve=vest?shirt:cut;
    const shoe=i===8?'#72412e':runner?'#623822':i===4?'#503326':
      ['#603929','#574337','#634239','#513937','#653f29','#433537','#493835'][i%7];
    const cuff=mix(sleeve,IVORY,.37);
    for(let j=0;j<2;j++){
      const s=j?1:-1;
      const thigh=parts['thigh'+j]=new Mesh(),shin=parts['shin'+j]=new Mesh(),boot=parts['boot'+j]=new Mesh();
      const upper=parts['upper'+j]=new Mesh(),lower=parts['lower'+j]=new Mesh(),hand=parts['hand'+j]=new Mesh();
      turn(thigh,world,0,0,0,[[-1.502,.099,.105],[-1.359,.139,.143,.013],[-.588,.153,.167],[.181,.178,.197]],
        trousers,M.cloth,k);
      // 软靴自小腿中部翻口，脚面接到脚踝。外底贴合原步态支点。
      turn(shin,world,0,0,0,[[-1.432,.121,.127],[-1.274,.129,.132],[-.744,.146,.153,-.014],
        [-.517,.145,.158,-.008],[-.461,.154,.163],[-.314,.162,.159],[-.29,.126,.141],
        [.057,.139,.144],[.162,.106,.122]],t=>t>=6?trousers:t===4?mix(shoe,SAND,.331):shoe,M.flat,k);
      if(mid)turn(shin,world,0,0,-1.237,[[0,.137,.148],[.108,.146,.148]],mix(shoe,DARK,.284),M.plank,k);
      turn(boot,world,0,.083,0,[[-.36,.137,.246],[-.297,.145,.255],[-.224,.145,.259],
        [-.111,.14,.248],[.042,.138,.193,-.054],[.217,.126,.143,-.076]],
        q=>q===0?DARK:q===1?mix(shoe,SAND,.231):shoe,M.flat,k);
      if(near)for(let h=0;h<2;h++){
        const v=.148-h*.034;
        tube(boot,world,[-.076,v,.018+h*.056],[.073,v,.104-h*.071],.009,.011,'#997649',M.plank,4);
      }
      const cape=vest||[5,7,8].includes(i),bare=!cold&&(short||[10,12,14,16,18,20,22,23,26,27].includes(i));
      const arm=bare?mix(skin,'#ae6747',.071):sleeve;
      // 手工劳动时将袖子卷到前臂上方。肩峰处压低一层布，给披肩留出厚度。
      turn(upper,world,0,0,0,[[-1.198,.109,.116],[-1.067,.127,.13],[-.455,.153,.164],
        [-.133,cape?.134:.174,cape?.128:.173],[cape?.083:.174,cape?.087:.131,cape?.103:.133],[.232,.049,.048]],
        q=>short&&q<2?cuff:sleeve,M.cloth,k);
      turn(lower,world,0,0,0,[[-1.151,.067,.071],[-1.079,.077,.074],[-.874,.081,.083],[-.636,.104,.104],
        [-.322,.118,.113],[.014,.121,.117],[.146,.083,.094]],q=>q<2?skin:bare?arm:q<4?cuff:sleeve,bare?M.flat:M.cloth,k);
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
      if(!short&&mid){
        if(bare){
          turn(lower,world,0,0,-.456,[[0,.12,.119],[.044,.137,.134],[.176,.136,.136],[.24,.124,.121],
            [.293,.138,.139],[.385,.125,.126],[.514,.118,.119]],j=>j===0||j===3?mix(cuff,DARK,.18):cuff,M.cloth,k);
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
      const c=i===9?'#cda36e':skin,shade=mix(c,'#8e4637',.168),light=mix(c,PEARL,.132);
      turn(hand,world,0,0,0,[[-.237,.071,.071],[-.143,.088,.072],[.023,.111,.072,.008],
        [.124,.106,.062,.011],[mid?.155:.273,.081,.047,.018]],j=>j===0?shade:c,M.flat,mid?k:5);
      if(mid){
        const finger=(points,col)=>{
          const loops=near?6:4;
          loft(hand,points.map(([x,y,z,r,d])=>Array.from({length:loops},(_,j)=>{
            const t=TAU*j/loops;
            // 对侧手只镜像指心。若截面也翻面，会有一只手的指尖整片背光。
            return [s*x+r*cos(t),y+d*sin(t),z];
          })),col,M.flat,true);
        };
        finger([[-.067,.011,-.143,.023,.028],[-.095,.014,-.037,.043,.038],[-.131,.041,.074,.032,.033],
          [-.153,.061,.146,.027,.031],[-.157,.068,.18,.012,.019]],j=>j===0?shade:c);
        for(let j=0;j<4;j++){
          const u=j-1.5,x=u*.051,h=[.374,.406,.368,.307][j],r=j===3?.023:.027;
          const X=.066*u;
          const row=[[x,.016,.089,r,.044],[x,.017,.154,r,.041],[X,.026,h*.753,r*.915,.035],
            [X,.035,h-.039,r*.829,.031],[X,.041,h,r*.466,.013]];
          finger(near?row:[row[0],row[2],row[4]],q=>q===0?shade:q===3?light:c);
          if(near){
            const a=X*s,b=r*.493;
            hand.quad([a-b,.004,h-.079],[a+b,.004,h-.079],
              [a+b*.611,.015,h-.026],[a-b*.611,.015,h-.026],mix(c,PEARL,.311),M.flat);
          }
        }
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

  function hairstyle(parts,i,near,mid,hair,deep,wide,staff,cap){
    const {head}=parts;
    const tucked=cap&&cap!=='curl'&&cap!=='knot';
    const n=near?22:mid?14:8;
    const streak=mix(hair,IVORY,.156),bob=i===0;
    const covered=tucked||i===1&&staff||[2,6,7,8,9].includes(i);
    const tuckedFringe=covered&&i!==2;
    const fringeHeight=cap==='veil'||cap==='felt'||cap==='roll'||cap==='cap'?.387:cap==='hood'?.576:i===6||i===9?.362:.562;
    const scalp=[],count=near?20:mid?14:8,rows=covered?4:5;
    const part=portraits[i][8];
    for(let j=0;j<=rows;j++){
      const k=j/rows,ring=[];
      for(let h=0;h<count;h++){
        const a=TAU*h/count,front=smooth((sin(a)-.337)/.556);
        const ear=!bob&&i!==2&&i!==4?smooth((cos(a)**2-.704)/.256)*.527:0;
        const hem=-.817+front*(cap==='veil'?1.274:1.188)-(bob?.393:0)*(1-front)+.049*sin(a*4.249+i)+ear*(1-front);
        const tip=covered?.861:1.103+.074*max(0,cos(a-.36))*(i===3||i===5?1:.21);
        const z=hem+(tip-hem)*k;
        const taper=covered?smooth((z-.36)/.632)*.114:0;
        const nape=smooth((-z-.051)/.924)*(.371+.071*cos(7*a+1.37*i))*(bob?.538:1);
        const tuck=(covered?.04:.105)*smooth((.23-sin(a))/.391)*smooth((-z-.221)/.612);
        const crown=covered?1.016:1.057;
        const r=Math.sqrt(max(.009,1-Math.pow(max(0,z-.096)/crown,2)))+.022*sin(a*9+i)*(1-k)-taper-nape;
        ring.push([(wide+.491)*r*cos(a),(.464+.537*wide)*r*sin(a)-.051+.042*front+tuck,z]);
      }
      scalp.push(ring);
    }
    loft(head,scalp,k=>k<2?deep:hair,M.flat,true);
    // 侧鬓贴着耳前走弧线，发梢分细，靠内侧染深。反光沿最外一道弧转向。
    const lock=(x,z,y,w,h,drift,col,front=.019)=>{
      const ring=[[0,.063,.094,.012,1],[.154,.457,.394,front,.83],[.376,.849,.687,front+.011,.396],
        [.642,1,.713,.021,0],[.884,.767,.514,-.053,-.036],[1,.253,.202,-.089,.037]];
      const bands=near?ring:ring.filter((_,j)=>j!==1);
      const curve=(a,v)=>{
        const [t,u,d,f,k]=a,c=cos(v),s=sin(v);
        return [x+w*c*u+drift*k,y+w*s*d+f,z+h*t+w*c*.189];
      };
      const l=near?6:5;
      const rows=bands.map(a=>Array.from({length:l},(_,j)=>curve(a,j*TAU/l)));
      loft(head,rows,j=>j===0?deep:j===2?mix(col,streak,.147):j===bands.length-1?deep:col,M.flat);
      if(near){
        const s=x<0?1:-1;
        const ribbon=(j,a)=>{const p=curve(ring[j],PI*.5+a*s);p[1]+=.0016;return p;};
        const sheen=mix(col,streak,.627);
        head.tri(ribbon(1,.151),ribbon(2,.324),ribbon(3,.142),sheen,M.flat);
        head.tri(ribbon(2,.078),ribbon(2,.263),ribbon(3,.142),sheen,M.flat);
      }
    };
    // 从分发线向外分束，靠眉心的发梢更短。帽带下藏入发根，额角留出呼吸的碎发。
    if(mid&&!(i===1&&staff)&&i!==7&&cap!=='veil'&&cap!=='curl'){
      const locks=tuckedFringe?4:6,partX=part*(tuckedFringe?.71:1);
      const radius=.476+wide,edge=cap==='roll'?.382:.418;
      for(let j=0;j<locks;j++){
        const u=(j+.47)/locks;
        const tipX=(u-.5)*edge*2;
        const side=tipX<partX?-1:1;
        const start=.524*tipX+partX*.388;
        const z=tuckedFringe?fringeHeight+.145:i===8||i===2?.741:i===0?.892+.084*cos(j):1.086+.046*cos(1.523*j+i);
        const end=(tuckedFringe?.269:.243)+.151*random(i,j)-.184*(abs(tipX)/.412)**3;
        const width=.996*edge/locks;
        const strand=(a,v,gloss=0)=>{
          const b=1-a,d=sin(PI*a),drift=(.072+.024*random(i,3))*d*side;
          const w=width*(.049+1.11*d**.741);
          const pos=start*b+tipX*a+drift*.618+w*v;
          const Z=z*b+end*a+.071*side*v*d;
          const Y=(.422+.044*d+.006*cos(j*1.38))*Math.sqrt(max(.067,1-(pos/radius)**2-.571*max(0,Z-.246)**2));
          const r=.029*(1-v*v)-.15*b**4+.005*gloss;
          return [pos,Y+r,Z];
        };
        const split=near?3:2,steps=near?6:5;
        const row=t=>Array.from({length:split+1},(_,k)=>strand(t,2*k/split-1));
        const light=mix(hair,streak,.547),shadow=mix(hair,deep,.548);
        let prev=row(0);
        for(let k=1;k<=steps;k++){
          const next=row(k/steps);
          for(let v=1;v<=split;v++){
            const p=prev[v-1],q=prev[v],s=next[v],r=next[v-1];
            const normal=p=>norm(2*p[0],.797,(p[2]-.643)*1.913);
            const a=normal(p),b=normal(q),c=normal(s),d=normal(r);
            const base=(j+v)%3?hair:mix(hair,streak,.159);
            const bright=near&&k===3?light:base;
            head.triN(p,q,s,a,b,c,v===1?shadow:base,base,bright,M.flat);
            head.triN(p,s,r,a,c,d,base,v===split?shadow:bright,v===1?shadow:bright,M.flat);
          }
          prev=next;
        }
        if(near){
          head.tri(strand(.428,-.166,1),strand(.465,.112,1),strand(.547,.05,1),streak,M.flat);
          if(!(j%2)){
            const p=strand(.615,-.613,1),q=strand(.786,-.838,1),s=strand(1,0),m=[s[0]+.033*side,s[1]-.004,s[2]-.043];
            head.tri(p,q,m,mix(hair,streak,.27),M.flat);
          }
        }
        const [x,y,h]=prev[1];
        head.tri(prev.at(-1),prev[0],[x*.994,y-.056,h+.111],deep,M.flat);
      }
    }
    if(mid&&i>=10&&!['hood','veil','curl','knot'].includes(cap)){
      for(const s of [-1,1]){
        const w=.082+.019*random(i,9),side=portraits[i][8];
        lock(s*(.422+wide),-.323-.231*random(s*3,i),.175,w,.86,s*.039-side*.06,
          s<0?hair:mix(hair,deep,.311),.037);
      }
    }
    if(i===0||i===4||i===2){
      for(const s of [-1,1]){
        if(bob)for(let k=0;k<(near?5:3);k++){
          const t=k/(near?4:2),end=-1.08-.364*t+.147*sin(k*1.971);
          lock(s*(.405+.102*sin(PI*t)),end,.119-.511*t,.136-.016*t,
            .424+.31*t-end,s*(.098*cos(k+.861)-.035),k%2?mix(hair,deep,.278):hair);
        }
        lock(.41*s,-.484,.186,.074,1.033,.072*s,hair);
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
      const from=P.length,first=I.length,{p,n,c,m}=g;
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
             n[b+1]===n[j+1]&&n[b+2]===n[j+2]&&c[b]===c[j]&&c[b+1]===c[j+1]&&c[b+2]===c[j+2]){
            k=I[first+prev];break;
          }
        }
        I.push(k);
        if(i%3===0)M.push(m[i]%32);
      }
      ranges[key]={from,to:P.length};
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
  function stamp(rig,key,p,yaw,pitch,scale,bank=0,grip,expression){
    const sy=sin(yaw),cy=cos(yaw),sp=sin(pitch),cp=cos(pitch);
    const ox=p[0],oy=p[1],oz=p[2],sb=bank?sin(bank):0,cb=bank?cos(bank):1;
    const {P:q,N:n}=rig.template,{P,N}=rig,{from,to}=rig.ranges[key];
    // 主轴预乘。披肩的倾斜、摇头和斜坡着靴共用此变换，逐顶点只处理掌指弯曲。
    const a=sy*cb-cy*sp*sb,b=cy*cp,c=-sy*sb-cy*sp*cb;
    const d=-cy*cb-sy*sp*sb,e=sy*cp,f=cy*sb-sy*sp*cb;
    const g=cp*sb,h=sp,k=cp*cb;
    const A=scale*a,B=scale*b,C=scale*c/HZ,D=scale*d,E=scale*e,F=scale*f/HZ;
    const G=scale*g*HZ,H=scale*h*HZ,K=scale*k;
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
          dx=look;dz+=lower*sz;
        }
      }else if(key==='brows'){
        tilt=frown;side=.019*warm;dz=raise-eyePos*tilt;
      }else if(key==='voice'){
        sx=1-(1-sound)*.367;sz=1-(1-sound)*.814;
        dz=mouth*(1-sz)-.008*sound;
      }else{
        bend=.078*warm/(mw*mw);dz=-.009*warm;
      }
      for(let j=from;j<to;j+=3){
        const x=q[j],y=q[j+1],z=q[j+2],u=n[j],v=n[j+1],w=n[j+2];
        const U=sx*x+dx,W=sz*z+dz+abs(x)*tilt+x*x*bend+(x<0?-side:side);
        const V=y+1.18*(x*x-U*U)+.193*(z*z-W*W);
        P[j]=ox+A*U+B*V+C*W;P[j+1]=oy+D*U+E*V+F*W;P[j+2]=oz+G*U+H*V+K*W;
        N[j]=a*u+b*v+c*w;N[j+1]=d*u+e*v+f*w;N[j+2]=g*u+h*v+k*w;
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
    for(let j=from;j<to;j+=3){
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
      const swing=-.193*sin(TAU*w)*stride,sole=.36*cos(swing)+HZ*(swing<0?.329:.161)*abs(sin(swing));
      const base=(j?1:-1)*(.172+(profile?.w||0)*.21);
      let x=base,turn=0,v=walk*.576*(p.pace||0)*stride/(rate*scale)+.031;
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
          const weight=pin.down?1:1-smooth(w*1.236);
          const side=j?1:-1,heading=pin.yaw-p.yaw;
          turn=max(-.387,min(.387,Math.atan2(sin(heading),cos(heading))))*weight;
          x+=max(-.143,min(.143,s*a-c*b-x))*weight;
          const inward=sin(turn)*side;
          x=side*max(.127+max(.218*inward,-.106*inward),x*side);
          const limit=pin.down?.209:.369;
          v+=max(-limit,min(limit,c*a+s*b-v))*weight;
          v=max(-.617,min(.617,v));
          if(pin.down){
            // 转弯时若踩点必须让位，提脚从脚踝实际停下的地方接续，避免一抬脚又退回原点。
            pin.a=p.u+scale*(s*x+c*v);pin.b=p.v+scale*(s*v-c*x);pin.angle=p.yaw+turn;
          }
        }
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
        if((working||p.sidestep)&&!interior&&floorAt&&(lip||abs(slope)+abs(bank)>.003)){
          const C=cos(swing+slope),S=sin(swing+slope),B=cos(bank),D=sin(bank);
          let need=sole+dz;
          for(const [a,b] of heelLine){
            const h=a*D-.36*B/HZ,dy=b*C-h*S,dx=a*B+.36*D/HZ;
            const minZ=at(dy,dx)-HZ*(b*S+h*C);
            need=max(need,minZ-.008);
          }
          dz+=max(0,min(lip?.286:.157,need-sole-dz));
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
  function reachArm(j,shoulder,hand,place){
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
    const ex=s*(.559-.232*rest+.807*cross),ey=-.836+1.911*cross,ez=-.712-.151*cross,k=ex*dx+ey*dy+ez*dz;
    const [px,py,pz]=norm(ex-k*dx,ey-k*dy,ez-k*dz);
    const length=1.105,slide=min(.228,max(0,d-2.177));
    const dist=d-slide,r=Math.sqrt(max(0,length*length-.25*dist*dist));
    const u=dx*dist*.5+px*r,v=dy*dist*.5+py*r,w=dz*dist*.5+pz*r;
    const X=x+dx*slide/HZ,Y=y+dy*slide/HZ,Z=z+dz*slide;
    const pitch=(x,y,z)=>Math.atan2(hypot(x,y),-z);
    place('upper'+j,X,Y,Z,pitch(u,v,w),Math.atan2(-u,v));
    place('lower'+j,X+u/HZ,Y+v/HZ,Z+w,pitch(a-u-dx*slide,b-v-dy*slide,c-w-dz*slide),Math.atan2(u-a+dx*slide,b-v-dy*slide));
    // 负角度的指尖向前。端盘、托果时要把掌面翻向上，虎口留在物件外沿。
    const up=hand.support;
    place('hand'+j,...target,up?-palm:palm,up?twist-s*PI:twist,1,0,grip);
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
  function settlePlaits(rig,base,scale,yaw,swing,wave){
    const {P,N,template:q,ranges:{plaits:r}}=rig;
    const a=yaw+.037*swing+.016*wave,c=cos(a),s=sin(a);
    for(let j=r.from;j<r.to;j+=3){
      const z=q.P[j+2],w=smooth((-z-.238)*.928);
      if(!w)continue;
      const x=q.P[j]+(.021*swing+.011*wave)*w,y=q.P[j+1]+abs(swing)*.018*w;
      P[j]+=(base[0]+scale*(s*x+c*y)-P[j])*w;
      P[j+1]+=(base[1]+scale*(s*y-c*x)-P[j+1])*w;
      P[j+2]+=(base[2]+scale*z-P[j+2])*w;
      const u=q.N[j],v=q.N[j+1];
      N[j]+=(s*u+c*v-N[j])*w;
      N[j+1]+=(s*v-c*u-N[j+1])*w;
      N[j+2]+=(q.N[j+2]-N[j+2])*w;
    }
  }
  function inhabitant(m,i,p,o,profile){
    // 门对面也能看清衣物。旁观不触发打招呼和让路。
    const t=o.t??0,viewer=o.player||o.viewer,dist=viewer?hypot(p.u-viewer.u,p.v-viewer.v):33;
    const staff=!profile&&p.pk<7410,quality=dist<6.84?2:dist<12.1?1:dist>(profile?16.69:17.22)?-1:0;
    const key=profile?120+4*i+quality:quality<0?80+i+(staff?10:0):i+quality*10+(staff?30:0);
    if(staff&&viewer&&dist>8.73){
      const s=sites[i];
      if((viewer.u-s.cx)*s.dx+(viewer.v-s.cy)*s.dy<-.312)return;
    }
    // 冬装仍沿用原缓存槽。近处人物按当地天气换装，店内和火炉边的手作工维持轻装。
    const cold=quality>=0&&!staff&&!!(o.snowy||o.snow||(o.season??PP.season?.())==='winter')&&!(i>=23&&i<=25||i===27);
    let rig=outfits.get(key);
    if(!rig||quality>=0&&rig.cold!==cold){
      rig=quality===-1?(profile?distantDress(profile):distantStreet(i,staff)):clothBuild(i,quality,staff,profile,cold);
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
    const meet=eyes?near*smooth((4.62-dist)/.973)*(1-.954*(p.order?.reach||0)):p.meet?.gaze||0;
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
    const lean=.008*wave-.052*focused-.025*attention-.078*nodding;
    const chest=-2.932*sin(lean)/HZ;
    stamp(rig,'torso',toWorld(roll,-chest,bob),yaw,lean,scale);
    const headScale=quality<0?1:headScales[i];
    const hs=scale*headScale;
    const headAt=toWorld(1.23*roll,.027+1.234*chest,6.626+bob-(1-headScale)*1.126);
    let pitch=(-.046+.038*sin(t*1.33+i*.893)+tilt+nod-.128*nodding)*(1-shot);
    if(meet){
      // 小动物蹲下时视线跟到低处。脸部绕头心转动，竖直瞄点要扣掉眉眼自身的高度。
      const [u,v,z]=eyes||p.meet.eye,dx=u-headAt[0],dy=v-headAt[1];
      const az=Math.atan2(dy,dx)-y;
      const goal=max(-.758,min(.758,Math.atan2(sin(az),cos(az))));
      const slope=Math.atan2(z-headAt[2]-hs*(rig.face?.h??-.078),max(.21,hypot(dx,dy))*HZ);
      look+=(goal-look)*meet*.962;
      pitch+=(max(-.672,min(.419,slope))+.033*nod-.062*nodding-pitch)*meet*.951;
    }
    const angle=y+look*(1-shot);
    const smile=attention;
    const incline=(.016*wave+.037*smile)*cos(.841*i)-.024*swing;
    stamp(rig,'head',headAt,angle,pitch,hs,incline);
    if(rig.ranges.plaits){
      // 发根随头转动，过肩的一段由躯干承托。抬头和侧望都不会把整条辫子甩进袖子。
      stamp(rig,'plaits',headAt,angle,pitch,hs,incline);
      settlePlaits(rig,headAt,hs,y,swing,wave);
    }
    // 同一个人做活时看向器具，停下来先用眼睛迎客，抬眉、微笑和回应各有节律。
    const tempo=rig.face?.tempo||1;
    const cycle=(t*(.914+.113*tempo)+i*.713)%7.329;
    const delay=.114*tempo,first=cycle-.151,second=cycle-(3.617+.631*sin(i*4.17));
    const blink=abs(first)<abs(second)?first:second;
    const eyelid=smooth(1-abs(blink)/(blink<0?.101:delay+.057)),closed=eyelid>.824;
    const visible=hs*(closed?.481:1);
    if(rig.face){
      const warm=clamp(.812*attention+.296*glance+.178*hello)*(1-focused);
      const aim=max(-1,min(1,bearing-look))*max(glance,attention*front)*(1-.93*meet);
      const shift=sin(tempo*t*2.691+i)+.47*sin(phase*1.276);
      const gazeX=(-.013*aim+.005*shift*(1-attention))*(1-shot);
      const lower=(.009*attention+.004*sin(phase*1.589)-.016*focused-.009*(p.order?.reach||0))*(1-shot);
      const raise=.052*attention+.027*hello-.037*focused+.006*wave;
      const frown=.266*focused-.213*attention;
      const speak=clamp(1.196*(+p.talk||0)+.676*hello+.528*(p.order?.nod||0));
      const beat=t*tempo*12.131+i*.84;
      const sound=speak*clamp(.382+.423*sin(beat)+.304*cos(beat*1.754));
      const shut=closed?0:clamp(eyelid+.116*warm+.132*focused);
      const motion={shut,warm,raise,frown,look:gazeX,lower,sound};
      const move=(key,k=hs)=>stamp(rig,key,headAt,angle,pitch,k,incline,undefined,k===hs?motion:null);
      move('open',visible);move('gaze',visible);move('brows');
      const saying=rig.ranges.voice&&sound>.106;
      move('lips',saying?hs*.54:hs);
      if(rig.ranges.voice)move('voice',saying?hs:hs*.54);
    }else stamp(rig,'open',headAt,angle,pitch,visible,incline);
    stamp(rig,'blink',headAt,angle,pitch,hs*(closed?1:.534),incline);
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
      // 赶路时握在身侧，落地后换成双手。扫帚从肩前掠过，杆尾始终在披肩之外。
      const rest=p.stop||0,sweep=rest*sin(t*3.173);
      const x=.524-.351*rest+.069*sweep,v=.488+.151*rest+.047*cos(t*3.173)*rest;
      const tilt=.137+.093*rest+.037*sweep,h=.049+.298*(1-rest)+.043*abs(swing);
      const z=3.792+bob+.118*rest;
      const theta=-1.037*sweep+.214*rest,inv=Math.tan(tilt)/HZ;
      const a=sin(theta)*inv,b=cos(theta)*inv;
      const x0=x-a*(z-h),v0=v+b*(z-h);
      const floor=toWorld(x0,v0,0),height=p.ground||walkZ;
      const dh=rest*max(-.132,min(.29,(height(floor[0],floor[1])-p.z)/scale));
      hands[1]={at:[x+.044,v-.057,z+dh],pitch:-.418,turn:1.09,grip:.906};
      if(rest){
        const target=[x+a*.836-.042,v-b*.836-.043,z+dh+.836],u=smooth(rest);
        const dst=target.map((w,k)=>hands[0].at[k]+(w-hands[0].at[k])*u);
        hands[0]={at:dst,pitch:PI+u*(PI-.521),turn:1.17-2.31*u,grip:.331+.552*u};
      }
      place('detail',x0,v0,h+dh,tilt,theta);
    }
    for(let j=0;j<2;j++){
      const s=j?1:-1;
      reachArm(j,[s*(.427+w)+roll,.015-s*.019*swing+.741*chest,5.086+bob],hands[j],place);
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
      B(x-.024,-.739+.5*slide,z-.118,x+.023,.017+.5*slide,z-.073,BRASS,M.metal);
      const u=x<0?-.534:.166;
      B(min(u,x)-.009,-.696,z-.177,max(u,x)+.008,-.548,z-.116,BRASS,M.metal);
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
      const [u,v,z]=s.pt(0,i===2?-1.999:i===4?-2.052:-2.158,0);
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
    // 一条奶香排包分三团醒发。两道浅色绽口沿端面一直收到托盘边，隔着玻璃也能看清。
    const profile=[[-.247,.069,.272],[-.216,.142,.504],[-.163,.173,.615],[-.112,.169,.58],
      [-.081,.141,.474],[-.053,.17,.604],[0,.184,.681],[.058,.17,.619],
      [.083,.143,.486],[.116,.171,.581],[.169,.174,.629],[.218,.139,.498],[.248,.066,.267]];
    const rings=profile.map(([dx,w,h])=>Array.from({length:10},(_,i)=>{
      const a=TAU*i/10,t=sin(a);
      return f(x+dx+.014*t,y+w*cos(a),z+h*max(0,.412+.588*t));
    }));
    const j=m.p.length;
    loft(m,rings,i=>i===4||i===8?'#ffe2aa':i===0||i===12?'#dfa253':mix('#d98430',crust,.461),M.flat,true);
    const light=rgb('#ffdb91'),burnt=rgb('#ac5523'),base=m.oz+f(0,0,z)[2];
    for(let i=j;i<m.p.length;i+=3){
      const h=m.p[i+2]-base,k=.78*smooth((.407-h)/.23),top=.29*smooth((h-.43)/.17);
      for(let a=0;a<3;a++)m.c[i+a]=m.c[i+a]*(1-k-top)+k*light[a]+top*burnt[a];
    }
  }
  function pastry(m,f,x,y,z,j){
    const crust=['#c27838','#d29144','#d9a460','#ac632e'][j%4],cream='#f9d893';
    if(j%3===0){
      for(let h=0;h<3;h++)spire(m,f,x,y,z+h*.106,z+(h+1)*.106,.199,.193,h%2?crust:'#df9b53',M.flat,7);
      for(let k=0;k<6;k++){
        const a=k*TAU/6;
        spire(m,f,x+.104*cos(a),y+.104*sin(a),z+.316,z+.334,.021,.021,'#905034',M.flat,4);
      }
    }else if(j%3===1){
      milkLoaf(m,f,x,y,z,crust);
    }else{
      turn(m,f,x,y,z,[[0,.184],[.189,.189],[.277,.188],[.437,.191],[.484,.174]],
        j=>j===2?'#a44b36':j===4?'#fff1d6':cream,M.flat,8);
      spire(m,f,x,y,z+.473,z+.558,.188,.18,IVORY,M.flat,7);
      for(let k=0;k<3;k++){
        const a=k*TAU/3;
        oval(m,f,x+.09*cos(a),y+.09*sin(a),z+.59,.069,.063,.129,k===1?'#ce5648':'#ffe7c1',M.flat,6,3);
      }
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
    spire(m,f,x,y,4.492,6.983,.106,.063,BRASS,M.metal,10);
    spire(m,f,x,y,6.908,7.391,.143,.0,BRASS,M.metal,8);
    disc(m,f,x,y+.136,6.893,.108,.263,BRASS,M.metal,10);
    for(const k of [-1,1]){
      const u=x+k*.651,h=4.862+.079*k;
      tube(m,f,[x,y+.026,6.887],[u,y,h+2.027],.061,.032,WALNUT,M.plank,7);
      for(let j=0;j<3;j++){
        const a=TAU*(j+.1)/3;
        tube(m,f,[u,y,h+2.027],[u+.41*cos(a),y+.402*sin(a),h+.017],.01,.011,BRASS,M.metal,4);
      }
      turn(m,f,u,y,h,[[-.167,.071],[-.049,.371],[.043,.436],[.074,.407],[.028,.359],[.002,.043]],
        j=>j===2?PEARL:BRASS,M.metal,12);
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
    box(m,f,u-.461,start,5.784,u+.446,end,5.861,'#a4b8b5',M.glass);
    box(m,f,u+.443,start,5.789,u+.479,end,6.052,wood[0],M.plank);
    for(const y of [start,(start+end)/2,end]){
      box(m,f,u-.465,y-.022,5.864,u+.461,y+.023,6.185,BRASS,M.metal);
      box(m,f,u+.463,y-.039,5.607,u+.489,y+.04,6.104,BRASS,M.metal);
    }
    for(let j=0;j<12;j++){
      const y=start+.169+j*(end-start-.268)/12;
      const z=6.079+.218*random(j,29),a=f(u+.234,y-.129,5.863),b=f(u+.377,y+.148,5.903),h=f(u+.269,y,z);
      m.tri(a,b,h,'#a4beb9',M.glass);
      m.tri(b,f(u+.387,y-.107,5.946),h,'#d9e5cf',M.glass);
    }
  }
  function breadCounter(m,s){
    const {pt:f,w,d}=s;
    const x=-1.535;
    roundBox(m,f,x,-.644,4.305,.973,.519,.166,.092,BRASS,M.metal);
    for(const u of [x-.943,x+.943])for(const y of [-1.113,-.156])
      spire(m,f,u,y,4.457,6.869,.037,.036,BRASS,M.metal,5);
    // 下面一层为实心托盘。顶部铜框中嵌一整张玻璃，从近处俯看也能辨认面包和麦纹。
    box(m,f,x-.976,-1.138,5.413,x+.973,-.148,5.481,SAND,M.metal);
    for(const y of [-1.108,-.174])box(m,f,x-.976,y-.033,6.706,x+.973,y+.033,6.799,BRASS,M.metal);
    for(const u of [x-.943,x+.94])box(m,f,u-.033,-1.079,6.706,u+.033,-.206,6.799,BRASS,M.metal);
    patch(m,f,x-.912,-1.077,x+.908,-.204,6.771,GLASS,M.glass);
    quad(m,f,x-.943,-.142,4.428,x+.943,-.142,6.723,GLASS,M.glass);
    for(const u of [x-.945,x+.945])quad(m,f,u,-1.115,4.47,u,-.151,6.72,'#94bec6',M.glass);
    for(const h of [4.473,5.482]){
      patch(m,f,x-.897,-1.097,x+.895,-.185,h,'#ebca96',M.plank);
      box(m,f,x-.897,-.198,h,x+.895,-.174,h+.075,BRASS,M.metal);
    }
    // 左侧风干木架上是三只烤盘，临窗的另一面用于整形和醒面。两只玻璃托盘只摆在售品。
    for(let j=0;j<3;j++){
      const v=rackY(s,j,3,.556),u=-w+.706;
      box(m,f,u-.379,v-.402,5.784,u+.378,v+.42,5.892,SLATE,M.metal);
      if(j===1)continue;
      for(const k of [-1,1])pastry(m,f,u+k*.116,v+k*.237,5.892,j===2?2:0);
    }
    const c=(w+1.066)*.5,cy=d-1.071;
    for(let j=0;j<4;j++){
      pastry(m,f,-c+(j%2-.5)*.867,d-.754-ir(j/2)*.899,2.941+ir(j/2)*.65,j%2?2:0);
    }
    // 右手窗台是留有一块粗面饼的和面槽与擀面杖，外侧留给盛粉的小碗。
    const h=3.628,g=frame(f,c,cy,h,-.091);
    box(m,g,-.886,-.572,0,.865,.474,.11,mix(PEARL,WALNUT,.286),M.plank);
    turn(m,g,-.198,.103,.116,[[0,.304,.193],[.053,.345,.214],[.132,.251,.164],[.145,.074,.067]],'#e2bd89',M.flat,10);
    tube(m,g,[-.796,-.381,.336],[.428,-.304,.336],.034,.034,wood[1],M.plank,7);
    tube(m,g,[-.618,-.374,.336],[.236,-.316,.336],.092,.092,'#ba8860',M.plank,8);
    turn(m,g,.567,.128,.113,[[0,.119],[.241,.205],[.365,.223],[.384,.193],[.309,.169],[.328,.05]],
      j=>j>3?IVORY:j<2?'#6d837b':'#a4b49f',M.plaster,9);
    for(let j=0;j<17;j++){
      const u=-.418+.678*random(j,203),v=-.184+.309*random(j,78),r=.007+.018*random(j,126);
      patch(m,g,u-r,v-r,u+r,v+r,.115,IVORY,M.flat);
    }
  }
  function flowerCounter(m,s){
    const {pt:f,w,d}=s;
    // 切花插在盛水的束口釉瓶中，空货时也能看到瓶口和水面。
    turn(m,f,-2.052,-.686,4.30,[[0,.216],[.086,.246],[.776,.311],[1.019,.219],[1.126,.222],
      [1.148,.251],[1.226,.252],[1.252,.208],[1.019,.194]],
      k=>k<3?'#487d79':k===4?BRASS:'#84b4a6',M.plaster,14);
    spire(m,f,-2.052,-.686,5.296,5.326,.184,.194,'#76b1b0',M.glass,7);
    const q=-.997;
    turn(m,f,q,-.58,4.30,[[0,.229],[.059,.279],[.791,.266],[.894,.218],[.921,.196],[.816,.183]],TEAL,M.metal,12);
    spire(m,f,q,-.58,5.105,5.121,.178,.183,'#36787d',M.flat,7);
    tube(m,f,[q+.196,-.616,4.597],[q+.532,-.611,5.275],.107,.044,TEAL);
    tube(m,f,[q+.5,-.615,5.218],[q+.566,-.615,5.383],.046,.102,BRASS);
    strip(m,f,[[q-.239,-.593,5.005],[q-.429,-.614,4.989],[q-.46,-.601,4.667],[q-.228,-.585,4.513]],.035,BRASS);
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
    for(const u of [x-.678,x+.679])spire(m,f,u,-.217,4.457,5.917,.033,.027,BRASS,M.metal,6);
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
        m.quad(arc(j,t-.047,.018),arc(j,t+.047,.018),arc(j+1,t+.047,.018),arc(j+1,t-.047,.018),BRASS,M.metal);
      }
    }
    for(const side of [-1,1]){
      const t=.479*side;
      box(m,g,t-.049,-.503,.089,t+.049,.503,2.419,BRASS,M.metal);
    }
    box(m,g,-.117,-.531,1.841,.119,-.479,2.549,BRASS,M.metal);
    const ux=-w+1.497;
    for(const h of [2.211,7.191])box(m,f,ux-.576,-d+.169,h,ux+.572,-d+.604,h+.158,oak,M.plank);
    for(let i0=0;i0<3;i0++){
      const x0=ux+(i0-1)*.238;
      tube(m,f,[x0,-d+.553,2.356],[x0-.161,-d+.502,9.575],.034,.012,DARK,M.metal,5);
      tube(m,f,[x0,-d+.553,2.357],[x0-.038,-d+.541,3.956],.059,.048,BRASS,M.metal,5);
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
    m.pk(0);
  }
  function counterObjects(m,o){
    const q=o.player||o.viewer;
    for(const s of sites){
      if(q&&(q.u-s.cx)**2+(q.v-s.cy)**2>19.5**2)continue;
      if(!q)continue;
      PP.g3.detail(m,'metro-counter-'+s.pk,g=>counterDetails(g,s),s.pk);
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
      [2.006,.189],[1.953,.135],[1.839,.133]],j=>j===5||j===6?BRASS:'#547572',M.plaster,12);
    for(const z of [.497,1.414])spire(m,f,x,y,z,z+.088,.339,.341,BRASS,M.metal,12);
    spire(m,f,x,y,1.977,1.987,.132,.138,'#749d96',M.glass,12);
    tube(m,f,[x,y+.04,2.34],[x,y+.078,9.948],.041,.048,'#8a663d',M.metal,7);
    for(let i=0;i<4;i++)spire(m,f,x,y+.053,2.558+i*2.291,2.791+i*2.291,.056,.089,BRASS,M.metal,8);
    tube(m,f,[x,y+.078,9.936],[k*(w+.389),d+.221,10.573],.068,.123,BRASS,M.metal,7);
    tube(m,f,[x,y+.304,1.039],[x,y+.392,1.019],.046,.039,BRASS,M.metal,6);
  }
  function harbourFlag(m,{pt:f,d},k){
    const x=k*2.753,y=d+.484,z=12.741,col=k<0?'#9c513d':'#516475';
    const p=(t,v,q=0)=>f(x+.713*t,y+.041*sin(t*PI*4)+.091*v+q,z+t*.243*k-v*(2.015+.244*abs(t)));
    for(let i=0;i<10;i++){
      const a=i*.1-.5,b=a+.1;
      for(const [v,h,c] of [[0,.126,BRASS],[.126,.828,col],[.828,.866,SAND],[.866,1,col]]){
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
    [17.18,41.39,1.22],[26.23,44.13,1.17],[19.52,36.81,.99],[17.919,47.957,1.244],
    [3.56,32.27,.827],[16.91,13.42,1.11],[10.79,11.55,.931],[-10.01,12.01,.928],
    // 泉台后留出盛水和抬桶的空地，老橡树的根不再从石井底下钻出。
    [-3.68,16.32,1.118],[-12.46,28.54,1.178],[-4.8,2.64,1.093],[7.736,-10.375,.916],
    [12.22,8.23,1.162],[15.16,10.14,.892],[21.61,6.34,1.084],[21.1,-11.76,.963],
    [21.8,3.73,1.116],[16.907,-12.62,.866],[28.04,46.11,1.289],[12.7,42.42,.862]
  ];
  // 迎风的一侧被吹成扁阔的层枝，背风侧的嫩梢分叉下垂。每个落雪面坐在叶束上，
  // 遮住的下膛仍是深叶色。不同层的枝叶共享外沿，避免堆一串同样的圆球。
  function crown(m,center,a,rx,ry,h,palette,key,spring,snow,exposed,close=false){
    const [u,v,z]=center,[dim,mid,sun]=palette,R=i=>random(key+371,i);
    const ca=cos(a),sa=sin(a),n=exposed?11:9;
    const point=(r,b,t)=>{
      const x=rx*(r*cos(b)+.237*t+.104*bias),y=ry*(r*sin(b)-.163*t);
      return [u+ca*x-sa*y,v+sa*x+ca*y,z+h*t];
    };
    const bias=R(5)-.5,wind=R(13)*TAU;
    const face=(a,b,c,material=M.leaf)=>m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.c,b.c,c.c,material);
    const node=(r,b,t,col,lift,lean=.608)=>({
      p:point(r,b,t),n:norm(lean*cos(a+b)+.146*ca,lean*sin(a+b)+.096*sa,lift),c:col,b,r,t
    });
    const bottom=node(.17,a,-.693,dim,-.146),peak=node(.111,wind,.718+.137*R(20),snow?'#e4e7df':sun,1.104,.286);
    const band=[];
    for(let j=0;j<n;j++){
      const b=TAU*(j+.216*R(j+70))/n,tuft=.574+.351*R(j+97)+.133*cos(b*3+wind);
      const r=.67+.348*tuft+.148*(R(j+12)-.5),h=.124*sin(b*2+wind)+.19*R(j+9);
      const dark=mix(dim,mid,.156+.19*R(j)),top=snow?mix('#98a9ab','#dce1dc',.289+.466*R(j+87)):mix(mid,sun,.393+.391*R(j+67));
      const midTone=snow?mix(dim,mid,.339+.51*R(j+79)):mix(dark,mid,.469+.418*R(j+71));
      const notch=j%3===1?.183:0;
      const lower=node(r*(.576+.292*tuft),b-.05,h-.511-.163*R(52+j),dark,.083);
      const edge=node(r+.083,b+.113,h-.096,midTone,.735);
      const upper=node(r*(.657+notch),b+.069,h+.356+.136*tuft,top,1.219,.389);
      band.push([lower,edge,upper]);
    }
    for(let j=0;j<n;j++){
      const [lo,e,hi]=band[j],[next,f,q]=band[(j+1)%n];
      const base=snow?M.snow:M.leaf;
      if(!close){
        face(bottom,next,lo);face(lo,next,f);face(lo,f,e);
        face(e,f,q);face(e,q,hi);face(peak,hi,q,base);
      }
      const near=(j+key)%7!==1;
      if(close!==near)continue;
      const fall=R(j+23),drop=.081+.261*fall;
      // 一层小枝的阴面露出较长的整片叶梢。上层用分开的齿边收住积雪，不拉成连续的亮线。
      for(const t of [lo,e]){
        const low=t===lo,y=low?next:f;
        const bright=low?mix(t.c,mid,.267):mix(t.c,snow?'#92a99e':sun,.201+.347*R(j+39));
        const distance=.167+.187*R(j+64);
        const i=node(t.r+distance,t.b+.014,t.t-drop,bright,.822);
        const k=node(t.r+.62*distance,t.b+.201,t.t+.049,mix(bright,t.c,.421),1.017);
        const l=node(t.r+distance*.714,t.b+.287,t.t-.687*drop,t.c,.697);
        face(t,i,k);face(t,k,l);face(t,l,y);
        if(low||!exposed&&j%3!==1)continue;
        const d=node(t.r+distance*.646,t.b+.391,t.t-.297*drop,bright,.973);
        face(k,d,l);face(k,y,d);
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
  function treeWell(m,x,y,z,s,i,winter){
    const R=k=>random(i*31,k),sw=m.sway;
    const at=(a,k,h)=>{
      const u=x+s*k*cos(a),v=y+s*k*sin(a);
      return [u,v,floor(u,v)+h];
    };
    m.sway=.00001;
    for(let k=0;k<12;k++){
      const g=j=>at(j*TAU/12,.629+.23*R(j%12+47),.029);
      const c=winter?'#bcd0d5':'#8c9264';
      m.triN([x,y,z+.073],g(k),g(k+1),[0,0,1],[0,0,1],[0,0,1],
        winter?'#c8c9bf':'#705443',c,c,winter?M.snow:M.moss);
    }
    for(let j=0;j<6;j++){
      const a=j*2.399+R(33),t=at(a,.296,.219),w=at(a+.329,.619+.12*R(j),-.037);
      m.tri(at(a+.278,.228,.092),t,w,'#745236',M.bark);
      m.tri(t,at(a-.372,.233,.023),w,'#665039',M.bark);
    }
    for(let j=0;j<24;j++){
      const a=j*2.399+R(331),r=.281+R(j+131)*.431;
      if(cos(a-(i*.67))>.738)continue;
      const p=at(a,r,.041),len=.264+R(j+307)*.339;
      m.sway=.074;
      leaflet(m,p,a+.31,len,.118,.506+R(j+48)*.916,winter?'#97b0a6':j%2?'#547550':'#849348',.81,.283);
      if(j%7===1&&!winter){
        const top=[p[0],p[1],p[2]+.899];
        m.stem(p,top,.009,.008,'#658953',M.leaf,3);
        florets(m,top,a,.121,j%2?'#ebd3a5':'#d9af9c',5);
      }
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
    const bark=birch?'#ac9374':i%2?'#805a42':'#72513c';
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
  function burl(m,profile,root,s,winter,i){
    const R=n=>random(i*41,n),[x,y,z]=root;
    const surface=(a,h,k=0)=>{
      const n=profile.findIndex(q=>q[0]>h),p=profile[n-1],q=profile[n],t=(h-p[0])/(q[0]-p[0]);
      const L=j=>p[j]+(q[j]-p[j])*t;
      return [x+L(4)+(L(1)+k)*cos(a),y+L(3)+(L(2)+k)*sin(a),z+h];
    };
    const H=profile.at(-1)[0];
    for(let j=0;j<21;j++){
      const a=R(j+129)*TAU,h=.461+R(j)*(H-1.647),L=.222+.854*R(j*33),k=.07+.138*R(j+432);
      const high=surface(a+.176,h+L,.017),low=surface(a,h,.012),q=surface(a+k,h+L*.44,.016);
      m.tri(low,q,high,'#785940',M.bark);
      m.tri(low,high,surface(a-.031,h+L*.716,.019),'#4e4038',M.bark);
    }
    for(let j=0;j<21;j++){
      const a=.713+.11*j+.197*sin(.641*j),h=H*(.091+j*.043),root=surface(a,h,.023);
      if(j%4===1)continue;
      const green=winter?'#789486':mix('#557051','#a5b163',.174+.549*R(j+16));
      const g=frame(world,...root,a-PI*.5);
      vineLeaf(m,g,0,0,0,j%2?1:-1,s*(.202+.094*R(j)),.551+.398*R(j+48),green,true);
    }
  }
  // 视点靠近树下时，从主枝末端长出小枝和对生叶。由背阴处过渡到明亮的卷边。
  function filigreeTree(m,i,winter,spring,autumn){
    const {end,R,z,leaves,bark,fork,flower,key,profile}=treePlan(i,winter,spring,autumn);
    const [dark,base,light]=leaves;
    const fog=winter?'#dfe9df':spring&&flower?'#f2d2b8':autumn?'#e9bf78':'#c7cf72';
    // 末梢根部和远处树冠是同一分枝。风和视线让位一起处理，树身、皮孔仍留在原处。
    const old=m.sway;
    m.sway=.159;
    for(let j=0;j<6;j++){
      const {a,tip,mid,rad,wide,high,branch}=end(j),C=cos(a),S=sin(a);
      const pt=(b,r,s)=>{
        const x=rad*r*cos(b),y=wide*r*sin(b);
        return [tip[0]+C*x-S*y,tip[1]+C*y+S*x,tip[2]+high*s];
      };
      const roll=R(j+921)*TAU,n=i===2?11:8;
      for(let k=0;k<n;k++){
        const u=R(k+j*127),v=R(k*33-j-17),b=roll+TAU*(k+.28*v)/n;
        const w=k%3===1?.211-.237*u:-.18-.289*u;
        const start=pt(b,.522,w+.097),elbow=pt(b+.056,.88,w-.03),angle=a+b;
        const outside=pt(b+.177-.303*u,1.153+.138*v,w-.41+.293*v);
        const a0=pt(b-.048,.562,w+.06),a1=pt(b+.018,.868,w-.069);
        m.tri(start,a0,elbow,bark,M.bark);m.tri(elbow,a1,outside,'#887354',M.bark);
        const shade=mix(base,light,winter?.259:.166+.251*v);
        const leafColor=mix(shade,fog,.15+.284*u),twig=mix(base,dark,.35);
        for(let h=0;h<4;h++){
          const t=.241*h,base=outside.map((x,j)=>elbow[j]+t*(x-elbow[j]));
          for(const side of [-1,1]){
            const col=h===0?twig:h===1?shade:side>0?mix(leafColor,light,.117):leafColor;
            const theta=angle+side*(1.238-.249*h)+.23*u;
            const length=(.223+.157*R(key+j*91+h*17+k))*(.706+.417*rad);
            const rise=.279*(u-.42)+.191*v-.111*h+.112*side;
            leaflet(m,base,theta,length,.363*length,rise,col,1.07+.63*v,.356,M.leaf,i!==2||h===0);
          }
        }
        leaflet(m,outside,angle,.173+.102*u,.071+.064*u,-.177-.196*u,mix(leafColor,fog,.327),1.417,.439);
        if(i===2&&k%3===0&&outside[2]-walkZ(outside[0],outside[1])>11.638)acacia(m,outside,i,k,j,winter,spring,autumn);
        if(spring&&flower&&k%4===0)florets(m,outside,angle,.138,'#e6aa9a',5,1.198);
      }
      // 内膛反光只落在零星侧芽和枝梢，保留枝下的透光缝。
      if(j!==5){
        const shoot=mid.map((x,k)=>.43*x+.57*branch[k]);
        const end=pt(.851,.924,-.793);
        m.stem(shoot,end,.036,.012,bark,M.bark,4);
        for(let k=0;k<8;k++){
          const root=end.map((x,t)=>x+(shoot[t]-x)*(.088*k));
          const hue=mix(dark,base,.366+.476*R(k+79*j));
          leaflet(m,root,a+.746+1.24*(k%2?1:-1),.259+.147*R(k*37+j),.125,.171*cos(k*5.199)-.272,hue,1.571,.218);
        }
      }
    }
    m.sway=old;
    const [x,y,s]=grove[i];
    if(i===2||i===0)burl(m,profile,[x,y,z],s,winter,i);
    for(let i=0;i<10;i++){
      const a=R(i+58)*6.28,q=[fork[0]+.128*s*cos(a),fork[1]+.126*s*sin(a),fork[2]-.211+.39*R(i+97)];
      leaflet(m,q,a,.289+.276*R(i+72),.139,.187+.618*R(i+573),mix(base,light,.398),1.63,.217);
    }
  }
  // 远处仍是有阴面和积雪的封闭冠层，悬垂的小枝、叶齿、花瓣只在近处提交。
  // 用同一颗种子和分叉位置重画，草影拾取沿用树的编号。
  function rimLeaves(m,i,winter,spring,autumn){
    const {end,key,leaves,flower}=treePlan(i,winter,spring,autumn);
    m.sway=.159;
    for(let j=0;j<6;j++){
      const {tip,a,rad,wide,high}=end(j);
      crown(m,tip,a,rad,wide,high,leaves,key+11*j,spring&&flower,winter,i===3,true);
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
      if(x*x+y*y>529||x*s.dx+y*s.dy<-.32)continue;
      PP.g3.detail(m,'sill-'+(winter?'snow-':'green-')+i,q=>windowGardens(q,i,winter,true));
    }
    for(const [i,[x,y]] of grove.entries()){
      if((x-u)**2+(y-v)**2>19.7**2)continue;
      PP.g3.detail(m,'canopy-'+season+'-'+i,g=>rimLeaves(g,i,winter,spring,autumn),PP.DEST.PK.tree+i);
    }
    for(const i of [2,0,3,5,6,12]){
      const [x,y]=grove[i];
      if((x-u)**2+(y-v)**2>(i===2||i===3?18:13)**2)continue;
      PP.g3.detail(m,'grove-'+season+i,q=>filigreeTree(q,i,winter,spring,autumn),PP.DEST.PK.tree+i);
    }
  }
  function arboretum(m,o){
    const trees=[],winter=o.snow||o.season==='winter',spring=o.season==='spring',autumn=o.season==='autumn';
    const sw=m.sway;
    for(const [i,[x,y,s]] of grove.entries()){
      const {key,R,z,birch,flower,leaves,bark,pattern,lean,profile,forkH,fork,end}=treePlan(i,winter,spring,autumn);
      m.pk(PP.DEST.PK.tree+i);
      trees.push([x,y,birch?'birch':'oak',z]);
      treeWell(m,x,y,z,s,i,winter);
      turn(m,world,x,y,z,profile,k=>mix(bark,pattern,k<2?.236:.056),M.bark,9);
      // 横向的皮孔沿树干半径贴合，近看不同的树皮，不挡玩家捡枝。
      for(let k=0;k<(birch?19:7);k++){
        const t=.76+R(k+77)*(forkH-1.3),a=lean+k*2.4;
        const j=profile.findIndex(row=>row[0]>t),l=profile[j-1],b=profile[j];
        const v=q=>l[q]+(b[q]-l[q])*(t-l[0])/(b[0]-l[0]);
        const r=v(1)*1.024,ctr=[x+v(4),y+v(3)*1.001,z+t];
        const f=(da,h)=>[ctr[0]+r*cos(a+da),ctr[1]+r*.94*sin(a+da),z+t+h];
        m.tri(f(-.521,-.041),f(.05,-.115),f(0,.063),pattern,M.bark);
        m.tri(f(0,.062),f(.05,-.115),f(.731,-.011),pattern,M.bark);
      }
      const count=6;
      for(let j=0;j<count;j++){
        const {a,tip,mid,rad,branch,wide,high}=end(j);
        m.stem(fork,mid,.127*s,.072*s,bark,M.bark,6);
        m.stem(mid,tip,.078*s,.037*s,bark,M.bark,5);
        m.stem(mid,branch,.051,.021,bark,M.bark,4);
        m.sway=.159;
        crown(m,tip,a,rad,wide,high,leaves,key+11*j,spring&&flower,winter,i===3);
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
    const v=-d/3,t=11.842,l=-2.601;
    B(l,v-.087,t-.163,l+2.147,v+.066,t+.113,oak,M.plank);
    for(let j=0;j<9;j++){
      const u=l+.022+j*.234,h=t-1.406+.091*abs(j-4),c=j%2?'#779b8f':'#ead9b5';
      quad(m,f,u,v+.084,h,u+.218,v+.084,t-.018,c,M.cloth);
      m.tri(f(u,v+.084,h),f(u+.218,v+.084,h),f(u+.108,v+.097,h-.191),c,M.cloth);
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
    for(const k of [-1,1])timber(m,f,k*(w-.179),-d+.311,4.134,k*1.261,-d+.304,10.311,.163,.136,oak);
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
  PP.METRO3D={appearance,tideLip,seaDrop,breakers,water,habitat,dens,residentTrees:grove,roads,lanes,lettering,lamps,lampNames,landmark,spots,height,floor,walkZ,onPier,build,dyn,sites,find,room,insideBoom,doorView,atCounter,afterSale,footPlace,shopFocus,people,traffic,resident,extras,fishPose,parcelGrip,parcelView,wrapOrder};
  (PP.geometryModules ||= {}).metro3d=loadMetro3d;
})();
