// 进站口和车内的同一组操作。沿桥步行可以随时接管，也可一直坐到终点折返。
// 除当前旅程外不改写角色日常世界坐标。靠岸实际走完桥后再换本地场景。
(function(){
  'use strict';
  const P=window.PP,A=P.AIRWAYS,T=P.TIDEWAY,R=P.TIDE_RIDE,C=P.TIDE_CAR;
  const {atan2,min,max,cos,sin,abs,hypot,PI}=Math;
  const turn=a=>atan2(sin(a),cos(a)),clamp=(a,b,c)=>min(c,max(a,b));
  function create(h){
    const keys=new Set(),S=()=>P.G.save.settings;
    const riding=()=>h.fp()?.rail,active=()=>!!riding();
    let saving=0,drag=null,checking='',stage='';
    // 正式过门前可能经过换季或布置变更。这里只记上次核对的站和时机，
    // 不保管模型、碰撞或线程。模型仍仅由共用的门后槽持有。
    function coast(s,next){
      const verify=checking!==s.key||stage!==next;
      checking=s.key;stage=next;
      return h.local(s,verify);
    }
    function clear(){
      keys.clear();h.fp()?.keys.clear();
      if(drag){drag();drag=null;}
    }
    function persist(flush=true){
      const fp=h.fp(),f=riding();
      if(!f||f.returned)return;
      S().tideJourney={rev:1,from:h.id()||'home',actor:fp.p.d.id,ride:R.save(f)};
      saving=f.time;
      if(flush)P.save.soon();
    }
    function attach(f){
      h.leaveTools();clear();
      const fp=h.fp();
      fp._shore=fp._shoreOrb=null;
      checking='';stage='';
      fp.rail=f;f.view||='eyes';
      f.lookYaw=C.glance(f.lookYaw);f.lookPitch??=0;f.areas=[];f.selecting=false;
      A.warm(f.st.key);
      P.TIDE_TRACK.prepare(f.st);
      h.tools();saving=f.time;
    }
    function restore(){
      const fp=h.fp(),data=S().tideJourney;
      if(!data)return;
      const f=data.rev===1&&data.from===(h.id()||'home')&&data.actor===fp?.p.d.id&&
        !fp.voyage&&R.restore(data.ride);
      if(f)attach(f);else delete S().tideJourney;
    }
    function facing(){
      const fp=h.fp();
      if(!fp||active()||h.busy()||fp.voyage||fp.crouch)return false;
      const st=T.stop(h.id()),p=R.near(st,fp.q);
      return p&&p.along>=-2.31&&p.along<.9&&abs(p.across)<1.445&&cos(fp.yaw-st.berth.out)>.392;
    }
    function board(auto=true,goal){
      const fp=h.fp(),st=T.stop(h.id());
      if(!st||!fp||h.busy()||fp.voyage||active()||fp.crouch)return false;
      const a=R.near(st,fp.q);
      if(!a||a.along<-.113||a.along>.69||abs(a.across)>.869){
        if(auto)h.approach(st,goal);
        return false;
      }
      const yaw=turn(fp.yaw-st.berth.out-PI*.5);
      const f=R.start(st,{auto,x:a.across,d:a.along,pitch:clamp(fp.pitch,-.38,.29),yaw});
      const prior=h.coast?.();
      if(prior){
        f.entry={eye:A.toWorld(st.island,...prior.eye),yaw:prior.yaw,pitch:prior.pitch,
          third:Math.max(0,prior.third||0),fov:prior.fov||h.fov()};
        f.edge=clamp(a.along,0,.69);
      }
      f.view='eyes';
      if(auto&&T.stop(goal)&&goal)R.use(f,'travel',goal);
      const moving=fp.keys.has('f');
      attach(f);persist();
      if(moving&&!auto)keys.add('KeyW');
      return true;
    }
    function finish(f){
      if(f.st.id!==h.id()&&!h.local(f.st.island,true)?.ready){
        // 最后一步恰好换季时，仍把桥和按键留给玩家，不能卡在只轮询版本的状态。
        f.returned=false;return false;
      }
      const fp=h.fp(),st=f.st;
      delete S().tideJourney;fp.rail=null;
      P.TIDE_TICKET?.release?.();
      clear();
      const b=st.berth;
      // 先保留本次可见的站口机位。挂起许久的旧画面不能把人拉回车辆或前一座岛。
      const current=f.viewpoint&&f.time-f.globalTime<.241&&f.time>=f.globalTime;
      const manual=current&&f.view!=='eyes'&&f.chase!=null;
      const yaw=turn(manual?f.viewpoint.yaw:f.yaw+C.glance(f.lookYaw)+b.out+PI*.5);
      const pitch=clamp(manual?f.viewpoint.pitch:f.pitch+(f.lookPitch||0),-1.38,1.23);
      const local=a=>a&&{...a,eye:A.toLocal(st.island,...a.eye)};
      h.arrive(st.island,null,{...b,yaw,pitch,tide:true,side:f.x,
        arrival:current?local(f.viewpoint):null,orb:current&&f.global!==f.viewpoint?local(f.global):null});
      h.tools();return true;
    }
    function dispose(){
      if(active())persist(false);
      P.TIDE_TICKET?.release?.();
      clear();
    }
    function step(dt){
      const f=riding(),fp=h.fp();
      if(!f){
        if(fp&&fp.keys.has('f')&&facing()&&!fp.auto&&!fp.mapGoal&&!h.hold()){
          const a=R.near(T.stop(h.id()),fp.q);
          if(a.along>=-.104&&abs(a.across)<.861&&board(false))return true;
        }
        return false;
      }
      if(h.hold(true)||document.hidden)return true;
      if(f.returned){finish(f);return true;}
      const st=f.st;
      if(A.shells.size<A.all.length)A.warm(st.key);
      // 只保留本岛与一座靠港岛。驶离上一站实景边界的这一拍就把空槽交给下一站。
      // 站台候车时不抢建邻岛，选站、读档与折返都取实际的下一段。
      const here=h.id(),s=st.island;
      const visiting=st.id!==here&&(!f.moving||hypot(f.train.x-s.x,f.train.y-s.y)<R.shoreRadius(s));
      let shore;
      if(visiting)shore=coast(s,f.leaving?'leave':'stop');
      else if(f.next.id!==here&&(f.moving||f.phase==='close'||f.phase==='dwell'||f.intention==='aboard')){
        const a=f.next.island;
        // 转过近岸弯道前再核对一次。距近景淡入还有 16 格，留给换季后的异步重建。
        const near=f.moving&&hypot(f.train.x-a.x,f.train.y-a.y)<R.shoreRadius(a)+16;
        coast(a,near?'near':'ahead');
      }
      const prev=f.phase,from=f.train.s;
      const held=(...codes)=>codes.some(v=>keys.has(v))?1:0;
      const forward=held('KeyW')-held('KeyS'),right=held('KeyD')-held('KeyA');
      // 接手走路时沿视线迈步。站起来的过程中让颈部回正，不在按键第一帧甩头。
      if((forward||right)&&!R.seated(f)){
        if(f.lookYaw)f.yaw=turn(f.yaw+f.lookYaw);
        if(f.lookPitch)f.pitch=clamp(f.pitch+f.lookPitch,-1.38,1.23);
        f.lookYaw=f.lookPitch=0;delete f.restGaze;
      }
      const dx=held('ArrowRight')-held('ArrowLeft'),dy=held('ArrowUp')-held('ArrowDown');
      if(dx||dy)look(dx*dt*1.533,dy*dt*1.177);
      // 近岛还没有交到 GPU 时，简化树冠可能罩住桥尽头。只约束自动上岸，
      // 玩家仍能接管走动、回头或改签。准备状态不落盘，读档后以实机为准。
      const oldY=f.y;
      R.step(f,dt,{forward,right,run:held('ShiftLeft','ShiftRight'),waitShore:visiting&&!shore?.ready});
      // 只在已选回家时分片预备。手动走桥取真实向岸位移，轻点、松键、折返、换站均不做。
      // 这一小段不延后落地，也不占用定时器。保留序号，不把岛、灯光或陈设写入存档。
      const homeward=(forward||right)&&R.station(f)==='bridge'&&f.y>oldY+.00001;
      if(!f.returned&&st===f.st&&shore?.hallKey!=null&&(homeward||f.leaving&&f.intention==='leave')){
        if(f._hall?.key!==shore.hallKey)f._hall={key:shore.hallKey,i:0,at:f.time+(homeward?.14:0)};
        const job=f._hall;
        if(f.time>=job.at)job.at=h.warmHall(job.i++)?Infinity:f.time+.092;
      }else if(f._hall)f._hall=null;
    // 海边接桥只借走向实岛且场景已就位的步数。走回或中止后即收起清单，
    // 并不等待预备完成。季节、昼夜和降雪变化会在下一次核查重新取样。
    if(!f.returned&&shore?.ready&&st.id&&st===f.st&&R.station(f)==='bridge'&&
        (homeward||f.leaving&&f.intention==='leave')&&P.DEST?.warmShoal){
      const job=f._waters??={at:f.time+.126};
      if(f.time>=job.at)job.at=f.time+(P.DEST.warmShoal(job,st.id)?.639:.112);
    }else if(f._waters)f._waters=null;
      if(prev!==f.phase||from!==f.train.s)P.ambient?.rail?.(f,from,prev);
      if(st!==f.st){f.entry=null;f.edge=0;}
      if(f.y<T.BRINK)f.entry=null;
      if(f.returned){finish(f);return true;}
      if(f.time-saving>1.24||f.phase!==prev)persist();
      return true;
    }
    function act(key){
      const f=riding();
      if(!f)return;
      f.touched=f.time;f.hot=null;
      if(key==='map'){
        // 取消与新一帧之间不能沿用上张票的按钮，否则在车窗拖动会变更目的地。
        f.areas=[];f.selecting=!f.selecting;f.ticketKeys=false;
        f.option=T.stop(f.goal||f.next.key);f.ticketAt=f.time;
        clear();h.tools();
        return;
      }
      if(key==='exit'||key==='planet'){
        clear();f.areas=[];f.selecting=false;h.tools();persist();
        P.TIDE_TICKET?.release?.();
        if(key==='planet')P.JOURNEY.planet();else P.JOURNEY.fold();
        return;
      }
      if(key==='view'){
        f.orbitSet=true;
        const outside=f.view==='eyes';
        if(R.inside(f)){
          f.arm=S().reduceMotion?Number(outside):f.arm??Number(!outside);
          if(outside&&!f.arm)f.chase=f.elevation=undefined;
        }else f.chase=f.elevation=undefined;
        f.view=outside?'chase':'eyes';
        persist();
        return;
      }
      if(key.startsWith('to:')){
        f.areas=[];f.selecting=false;h.tools();R.use(f,'travel',key.slice(3));
      }else if(key.startsWith('sit:'))R.use(f,'window',Number(key.slice(4)));
      else R.use(f,key);
      if((f.lookYaw||f.lookPitch)&&(key==='bench'||key==='window'||key==='swap'||key==='stand'||key.startsWith('sit:')))f.restGaze=true;
      persist();
    }
    function press(code,repeat=false){
      const f=riding();
      if(!f){
        if(!repeat&&code==='KeyE'&&facing()&&!h.hold()){board();return true;}
        return false;
      }
      if(code==='F11')return false;
      if(f.selecting){
        if(!repeat){
          if(['KeyM','Escape','Tab'].includes(code))act('map');
          else if(code==='KeyQ')act('exit');
          else if(code==='KeyV')act('planet');
          else if(['KeyE','Enter','Space'].includes(code))act('to:'+f.option.key);
          else if(code.startsWith('Arrow')){
            const i=['ArrowLeft','ArrowUp'].includes(code)?-1:1;
            f.hot=null;f.ticketKeys=true;
            const to=T.stops[clamp(f.option.index+i,0,T.stops.length-1)];
            if(f.option!==to){f.option=to;f.ticketAt=f.time;}
          }else if(code.startsWith('Digit')&&T.stops[Number(code[5])-1])act('to:'+T.stops[Number(code[5])-1].key);
        }
        return true;
      }
      if(['KeyW','KeyS','KeyA','KeyD','ShiftLeft','ShiftRight'].includes(code)||code.startsWith('Arrow'))keys.add(code);
      if(!repeat){
        const op={KeyE:f.intention?'cancel':'use',KeyV:'view',Space:R.seated(f)?'stand':R.station(f)==='platform'?'bench':'window',KeyR:'return',
          Tab:'swap',KeyM:'map',KeyQ:'exit',KeyB:'reverse',Escape:'map'}[code];
        if(op)act(op);
      }
      return true;
    }
    const up=code=>keys.delete(code);
    function look(dx,dy){
      const f=riding();if(!f||f.selecting)return;
      if(f.view==='eyes'){
        delete f.restGaze;
        if(R.seated(f)||f.intention)f.lookYaw=C.glance((f.lookYaw||0)+dx);
        else f.yaw=turn(f.yaw+dx);
        f.lookPitch=clamp(f.lookPitch+dy,-1.25,1.13);
      }else{
        f.chase=turn((f.chase??(f.global?f.global.yaw-R.frame(f).base.yaw:f.yaw))+dx);
        f.elevation=clamp((f.elevation??f.global?.pitch??-.183)+dy,-1.37,.46);
      }
      f.touched=f.time;
    }
    function orbit(a){
      const f=riding();
      if(!f)return;
      if(a===undefined)return {yaw:f.global?.yaw??f.yaw,pitch:f.global?.pitch??f.pitch};
      if(!a){f.chase=f.elevation=undefined;f.lookYaw=f.lookPitch=0;return;}
      const from=f.global||{yaw:f.yaw,pitch:f.pitch};
      look(turn(a.yaw-from.yaw),a.pitch-from.pitch);
    }
    // 票纸、图钉与键盘只选中同一站。光标掠过站名时可以预览，不改变车程和下一站。
    const hit=(f,x,y)=>f.areas?.find(([a,b,w,h])=>x>=a&&y>=b&&x<a+w&&y<b+h)?.[4];
    function hover(x,y,w,h){
      const f=riding();if(!f)return;
      f.hot=hit(f,x,y);
      if(f.selecting&&f.hot?.startsWith('to:')){
        f.ticketKeys=false;
        const st=T.stop(f.hot.slice(3));
        if(st&&f.option!==st){f.option=st;f.ticketAt=f.time;}
      }
      if(!f.selecting&&(f.hot||y<73||y>h-71))f.touched=f.time;
    }
    function pointer(x,y){
      const f=riding();if(!f?.areas?.length)return;
      const action=hit(f,x,y);
      if(action){act(action);return;}
      if(f.selecting){act('map');return;}
      f.touched=f.time;
      if(drag)drag();
      let d=0;
      const move=e=>{
        const a=clamp(e.movementX||0,-140,140),b=clamp(e.movementY||0,-140,140);
        d+=abs(a)+abs(b);
        if(d>2)look(.0062*a,-.0062*b);
      };
      const end=()=>{
        window.removeEventListener('mousemove',move);
        window.removeEventListener('mouseup',end);
        drag=null;
      };
      window.addEventListener('mousemove',move);
      window.addEventListener('mouseup',end);
      drag=end;
    }
    function paint(ctx,L,dt,opts={}){
      const f=riding();if(!f)return;
      const flight=opts.flight;
      const {vx0:x,vy0:y,vw:w,vh:v}=L;
      const draw=(glass,width,height)=>P.TIDE_VIEW.image(f,h,L,dt,{...opts,glass,width,height});
      if(flight||opts.ball)f.areas=[];
      if(!flight&&opts.ball){
        // 列车行驶、开门和乘客移动时持续更新，停稳后再按桌面待机的节拍刷新。
        const live=f.moving||!!f.seating||!!f.hoist.to||f.speed>.02||f.phase==='close'||f.phase==='open';
        const key='tide/'+f.st.key+'/'+f.phase+'/'+R.station(f);
        return P.CRYSTAL.paint(ctx,L,performance.now(),f.st.id,key,(a,size,side)=>draw({...a,orb:1},side,side),live);
      }
      ctx.save();
      try{
        const b=flight?.box||{x,y,w,h:v},e=flight?.inset||0;
        const angle=flight&&P.WORLD_WINDOW.crystalAngles();
        const glass=flight&&{...angle,orb:flight.orb,travel:{
          lens:[1-flight.orb,b.w/b.h,2*e/b.h,2*flight.radius/b.h]}};
        const cv=draw(glass);
        ctx.beginPath();ctx.roundRect(b.x+e,b.y+e,b.w-2*e,b.h-2*e,flight?.radius||0);
        ctx.clip();ctx.imageSmoothingEnabled=true;
        ctx.drawImage(cv,0,cv.height-f.renderHeight,f.renderWidth,f.renderHeight,b.x,b.y,b.w,b.h);
        if(!flight&&!opts.hide){ctx.translate(x,y);P.TIDE_TICKET?.paint(ctx,f,w,v);}
      }finally{ctx.restore();}
    }
    return {active,riding,board,facing,dispose,clear,restore,persist,step,press,up,look,pointer,hover,
      orbit,act,paint,render:(state,L,dt,opts)=>P.TIDE_VIEW.image(state,h,L,dt,opts)};
  }
  P.TIDE_TRIP={create};
})();