// 舵手控制与各岛的接驳。泊位内有角色脚下的本地坐标，起飞后只保留一条世界航迹。
(function(){
  'use strict';
  const P=window.PP,A=P.AIRWAYS,N=P.SAILING;
  const {min,max,abs,hypot,sin,cos,atan2,PI}=Math;
  const clamp=(x,a,b)=>max(a,min(x,b)),angle=a=>atan2(sin(a),cos(a));
  const ease=v=>{const x=clamp(v,0,1);return x*x*(3-2*x);};
  const mix=(x,y,q)=>x+(y-x)*q;
  function create(h){
    const G=P.g3,keys=new Set(),S=()=>P.G.save.settings;
    let ship=null,route=null,chart=null,bookFrame=0,drift=null;
    const show=(message,time=2)=>P.ui.toast(message,time);
    function clearKeys(){keys.clear();h.fp()?.keys.clear();}
    const active=()=>!!(h.fp()?.voyage||chart);
    const open=()=>!!chart;
    const underway=()=>h.fp()?.voyage;
    function persist(flush=true){
      const f=underway();
      if(f){
        S().airPassage={rev:1,journey:N.snapshot(f)};
        if(flush)P.save.soon();
      }
    }
    function unmoor(){
      const fp=h.fp();
      if(!fp)return;
      const snap=S().airPassage;
      if(!snap||snap.rev!==1)return;
      const f=N.restore(snap.journey);
      if(!f||f.source!==A.get(h.id())?.key){delete S().airPassage;return;}
      route=null;ship=null;drift=null;chart=null;
      fp.voyage=f;fp.auto=null;fp.keys.clear();
      A.warm(f.source);
      h.leaveTools();
    }
    function dispose(){
      persist();clearKeys();
      if(ship)G.release(ship);
      ship=null;route=chart=drift=null;
    }
    function chartOpen(key,ground=false){
      const fp=h.fp(),f=underway();
      if(!fp)return;
      if(chart)return chartClose();
      if(!f&&h.busy())return show('先结束手边的动作，再打开航图。');
      const s=A.get(h.id());
      if(!s)return;
      h.leaveTools();
      clearKeys();
      const selected=A.get(key||f?.target||S().sailMark||(s.id?'home':'farm'))||A.get();
      chart={selected:selected===s&&!f?A.get(s.id?'home':'farm'):selected,ground,at:performance.now()};
      A.warm(s.key);h.tools();
    }
    function chartClose(){
      if(!chart)return;
      chart=null;clearKeys();h.tools();
    }
    function nowBoard(order){
      const fp=h.fp(),s=A.get(h.id());
      if(!fp||s!==order.source||fp.voyage||fp.swim||fp.air)return false;
      const q=fp.q,b=s.berth;
      if(hypot(q.u-b.u,q.v-b.v)>.54||abs(q.z-b.z)>.83){show('泊位被挡住了，走近空处再按 O。');return false;}
      const f=N.start(s,order.target,order.mode);
      const eyes=h.dist?.()<.5,coast=fp._cam||h.coast?.();
      f.view=eyes?'cabin':S().worldHigh?'high':'chase';
      if(!S().reduceMotion&&coast?.eye?.every(Number.isFinite)){
        // 只留在本次上艇过程里，不将临时机臂与地图坐标写入航程。
        const arc=angle(b.yaw-coast.yaw),back=coast.third||0,d=back*cos(coast.pitch);
        if(eyes||back>1.4)f.stroll={yaw:coast.yaw,pitch:coast.pitch,fov:coast.fov,back,eyes,
          turn:angle((fp.yaw??coast.yaw)-b.out),
          duration:eyes?.46+.212*abs(angle(b.out-coast.yaw)):min(1.588,.471+.383*abs(arc)),
          centre:[coast.eye[0]+cos(coast.yaw)*d,coast.eye[1]+sin(coast.yaw)*d,coast.eye[2]+A.K*back*sin(coast.pitch)]};
      }
      drift=null;route=null;chart=null;clearKeys();h.leaveTools();
      fp.pose=fp.crouch=fp.crouchT=fp.auto=fp.mapGoal=fp.bankAim=fp.orbit=null;
      fp.aim=fp.waitPick=fp._hero=fp._cam=null;fp.p.anim='idle';fp.voyage=f;
      h.tools();persist();
      return true;
    }
    function select(target,auto=true){
      const fp=h.fp(),f=underway();
      if(!fp)return;
      const near=A.get(h.id());
      if(target)S().sailMark=target.key;
      if(f){
        if(!N.command(f,target,auto))return show('正在收翼靠泊，稍后可以再次起航。');
        chartClose();clearKeys();persist();return true;
      }
      if(h.busy())return show('先把手里的东西放好，再去登艇。');
      if(target===near&&auto)return show('这里就是'+A.name(near)+'。换一处方向，或自己驾驶。');
      const order={target,source:near,mode:auto?'course':'manual'};
      const b=near.berth,q=fp.q;
      chartClose();h.leaveTools();clearKeys();
      if(q.lv===1&&hypot(q.u-b.u,q.v-b.v)<.31&&abs(q.z-b.z)<.65)return nowBoard(order);
      const pts=h.plan(q,b.u,b.v,1);
      if(!pts?.length||hypot(pts.at(-1).u-b.u,pts.at(-1).v-b.v)>.51){
        show('这里到泊位的路不通。先走出房间或游到岸边，再按 O。',3);return false;
      }
      fp.pose=fp.crouchT=fp.bankAim=fp.orbit=null;
      fp.auto={pts,i:0,sailing:order};h.tools();
      show('去泊位登艇 · 移动可停下');return true;
    }
    function step(dt){
      const fp=h.fp(),f=underway();
      if(chart)return true;
      if(!f)return false;
      if(h.hold()||document.hidden)return true;
      if(A.shells.size!==A.all.length){A.warm(f.source);return true;}
      const near=A.nearest(f.x,f.y),s=near.station;
      // 自动领航期间另一份完整模型只留给目的地。路过别的岛不会销毁
      // 仍在后台建造的泊位。改航、手动接管、读档后也从当前航令重选。
      const dock=N.focus(f);
      const target=f.auto?dock:near.distance<153?s:null;
      route=target?h.local(target):null;
      // 岛体的到达时间与飞行用同一只钟。按渲染帧累积会在低帧率下跳过整段渐入，
      // 船都降到屋顶了，身下仍是远处的简模。泊位升降前留完整的半秒让两者交接。
      if(!route?.gpu||s!==dock||route.key!==s.key||near.distance>51)f.shoreAt=null;
      else if(f.shoreAt?.key!==s.key)f.shoreAt={key:s.key,t:f.t};
      const ready=!!(route?.ready&&s===dock&&route.key===s.key&&
        (f.phase!=='fly'||f.shoreAt&&f.t-f.shoreAt.t>=.56));
      const pressed=(...codes)=>codes.some(code=>keys.has(code))?1:0;
      const input={throttle:pressed('KeyW','ArrowUp')-pressed('KeyS','ArrowDown'),
        steer:pressed('KeyD','ArrowRight')-pressed('KeyA','ArrowLeft'),climb:pressed('Space')-pressed('KeyC','KeyX','ControlLeft'),
        boost:pressed('ShiftLeft','ShiftRight'),brake:pressed('KeyB')};
      const wind=clamp(P.env.get().fx?.wind||0,0,1);
      N.step(f,dt,input,{wind,ready});
      if(f.phase==='arrived'){
        const to=N.focus(f);
        if(to!==s||!ready){f.phase='leave';return true;}
        delete S().airPassage;fp.voyage=null;clearKeys();
        if(ship)G.release(ship);ship=null;route=null;
        h.arrive(to,drift);drift=null;h.tools();
        show('抵达'+A.name(to)+' · O 再次起航',2.35);
        return true;
      }
      if(!f.saved||f.t-f.saved>.86){f.saved=f.t;persist();}
      return true;
    }
    function press(key,repeat=false){
      const f=underway();
      if(!chart&&!f&&key!=='KeyO')return false;
      if(key==='F11')return false;
      if(chart){
        if(!repeat){
          if(['Escape','KeyO','KeyM','Tab','KeyQ'].includes(key))chartClose();
          else if(key==='KeyE'||key==='Enter')select(chart.selected,true);
          else if(key==='Space')select(chart.selected,false);
          else if(key==='Home')chart.selected=A.get();
          else if(key.startsWith('Arrow'))chart.selected=P.AIR_CHART.bearing(chart.selected,key);
        }
        return true;
      }
      if(!f){if(!repeat)chartOpen();return true;}
      keys.add(key);
      if(repeat)return true;
      if(['KeyM','KeyO','Tab','KeyG'].includes(key))chartOpen();
      else if(key==='KeyV'){if(f.stroll)f.stroll.free=true;f.orbit=null;f.view=({chase:'cabin',cabin:'high',high:'chase'})[f.view];}
      else if(key==='KeyQ'){persist();clearKeys();P.JOURNEY.fold();}
      else if(key==='Escape'){
        if(f.auto&&N.takeOver(f))show('已接管 · O 选航向，E 继续领航');
        else chartOpen();
      }else if(key==='Home')select(A.get(),true);
      else if(key==='KeyE'){
        const nearest=A.nearest(f.x,f.y,true);
        if(f.auto)N.takeOver(f);
        else if(nearest.distance<37&&nearest.station.key!==f.source)select(nearest.station,true);
        else if(f.target)select(A.get(f.target),true);
        else select(nearest.station,true);
      }
      return true;
    }
    function up(key){keys.delete(key);}
    function click(x,y){
      const p=chart||underway();
      if(!p)return;
      const op=p.areas?.find(([a,b,w,h])=>x>=a&&y>=b&&x<a+w&&y<b+h)?.[4];
      if(!op)return;
      if(op==='exit')chartClose();
      else if(op==='manual')select(chart.selected,false);
      else if(op==='go')select(chart.selected,true);
      else if(op==='land')select(A.nearest(p.x,p.y,true).station,true);
      else if(op.startsWith('to:'))chart.selected=A.get(op.slice(3));
      else{press(op);up(op);}
    }
    function orbit(a){
      const f=underway();if(!f)return null;
      if(a===undefined)return f.orbit||{yaw:f.shotYaw??f.yaw,pitch:f.shotPitch??-.304};
      if(a&&f.stroll)f.stroll.free=true;
      if(a&&f.view==='cabin')f.view='chase';
      f.orbit=a;f.pointer=null;
    }
    // 海面上方的外景按同一条射线检查前方各段。岩根和桥底会限制仰角，
    // 塔身遮住船时才靠近；若只是靠近水面就维持完整的环绕半径。
    // 趋近竖直时用反正弦的切线逐渐放开角度，避免刚越过岩根边沿就跳到俯视。
    const sight=v=>v<.8?Math.asin(clamp(v,-1,1)):min(PI*.5,.927295+(v-.8)*5/3);
    function freeLens(pivot,x,y,back,pad,site,vz=0){
      const h=pivot[2],reach=back*A.K;
      let low=-1.571,high=1.571,far=back;
      const n=Math.ceil(back/.478),wide=pad>.5;
      for(let i=0;i<=n;i++){
        const d=back*i/n;
        if(d>far+.51)break;
        const q=N.viewBand(pivot[0]-d*x,pivot[1]-d*y,h,pad,site);
        const up=q.roof-h,down=h-q.floor;
        if(q.floor>N.WATER+1||up<Infinity){
          const margin=min(up,q.floor>N.WATER+1?down:Infinity);
          if(margin<2.23){
            if(wide){
              if(down<2.23)low=max(low,-.109);
              if(up<2.23)high=min(high,.116);
            }
            far=min(far,max(4.617,d-.452));
            break;
          }
          if(wide){
            // 竖屏长臂从岛底爬升时，岩根会先移向镜头、再掠过船尾。
            // 给收臂留出约 1/5 秒，接近切面时平顺过渡到实际允许的距离。
            const lead=.196*max(0,up<down?vz:-vz);
            const space=max(0,margin-2.23-lead);
            far=min(far,max(5.4,d-.452+space*min(.874,space*.253)));
          }
        }
        if(up<1.19*reach)high=min(high,sight(up/reach));
        if(down<1.19*reach)low=max(low,-sight(down/reach));
      }
      return {low,high,far};
    }
    function cameraStep(f){
      // 机位与角色批次在同一帧切换。先从肩后越过帽檐，再落到眼位，回程原路走。
      const c=f.cam||(f.cam={yaw:f.yaw,pitch:-.354,behind:1,cabin:0,clock:f.t,tilt:0});
      const tick=clamp(f.t-c.clock,0,.32);
      c.clock=f.t;
      const cabin=f.view==='cabin',motion=S().reduceMotion;
      c.cabin=!c.first||motion?Number(cabin):clamp(c.cabin+tick*1.92*(cabin?1:-1),0,1);
      f.fromEyes=c.cabin>=.655;
      return {c,tick,motion};
    }
    function camera(f,s,m,L,{c,tick,motion}){
      // 平滑的是相机与光心的夹角、距离，机身的位置取本次同帧变换。急转弯或丢帧时也不会把艇甩出画面。
      const chase=motion?1:1-Math.exp(-12.4*tick),slow=motion?1:1-Math.exp(-7.53*tick);
      const high=f.view==='high',port=s.launch;
      const ramp=f.phase==='board'||f.phase==='leave';
      const returnTrip=f.phase==='leave'||f.phase==='land';
      const height=f.z-s.port[2],alt=ease((height-3)/28);
      const near=ramp?1:f.phase==='fly'?0:1-alt;
      const move=N.crossing(f),site=move?move.progress:1,shore=1-ease(site);
      const width=L.vh/L.vw;
      const wing=clamp(14.05*width,10.45,21.7);
      // 登船时从岛外略偏舷艉看过去，经过桅杆后顺飞行方向转。帆转到安全高度才展开。
      const normal=-.287+clamp(f.vz/255,-.101,.108);
      const bias=returnTrip?-.31:.365;
      const start=port.yaw-PI*.5+bias;
      // 降落前已经能看见港湾。以靠泊方向为终点绕过船舷，记住转弯的
      // 方向，船头收翼转过正负半圈的接缝时不会突然换到另一侧。
      const dock=N.focus(f);
      const guided=f.auto&&f.phase==='fly'||returnTrip;
      const remaining=guided?hypot(f.x-dock.port[0],f.y-dock.port[1]):Infinity;
      const approaching=guided&&remaining<93;
      const berthYaw=dock.launch.yaw-PI*.5-.31;
      const sailYaw=f.yaw+angle(start-f.yaw)*near;
      let routeYaw=sailYaw;
      if(approaching){
        if(c.port!==dock.key){
          c.port=dock.key;c.entry=c.first?c.yaw:f.yaw;
          c.bearing=angle(berthYaw-c.entry);
          c.returned=c.first?0:1;
        }
        // 刚起飞便原地返航时没有航程供镜头转弯。给它和正常靠岸一样的转身时间。
        c.returned=motion?1:min(1,c.returned+tick/1.51);
        routeYaw=c.entry+c.bearing*ease((93-remaining)/83)*ease(c.returned);
      }else c.port=null;
      // 起身时先越过折翼，走完栈桥才回落到步行机位。避免经过舱门那一步遮住脚和膝盖。
      const walk=ramp&&m.landing?1-f.rise:0;
      const entry=ramp&&f.phase==='board'&&!motion?f.stroll:null;
      const hold=entry?1-ease(f.t/entry.duration):0;
      const take=entry&&!entry.eyes?hold:0;
      const facing=routeYaw+angle(s.berth.yaw-routeYaw)*walk;
      const orientation=f.orbit?.yaw??(take?facing+angle(entry.yaw-facing)*take:facing);
      const approach=approaching?ease(c.returned)*ease((93-remaining)/64)*ease((f.z-dock.port[2]-6)/24):0;
      const tilt=mix(mix(normal,-.389,near),-.693,approach);
      // 窄港的机臂不必跟到头顶。上桥眼位取两脚、膝和肩线越过舷沿的交面结果，
      // 桥上按实际行程缓缓抬升。由岸后绕向船外的中段先越过边柱。
      const foot=.343+clamp((4.7-s.berth.offset)*.083,0,.226)+clamp((s.launch.z-s.berth.z-.48)*.065,0,.126);
      // 靠近驾驶椅才越过折翼最高的最后一段褶边。回到板心后仍用原来较低的视野。
      const bridge=mix(-.89,-foot,shore)-.094*ease((site-.652)/.242);
      let onboard=high?-.914:mix(tilt,bridge,walk);
      if(take){
        const hook=4*take*(1-take)*ease(abs(angle(entry.yaw-facing))/1.81);
        onboard=mix(mix(onboard,entry.pitch,take),-1.139,hook);
      }
      const pitch=f.orbit?.pitch??onboard;
      if(!c.first){
        c.yaw=orientation;c.pitch=pitch;c.behind=high?1:0;c.first=true;
      }
      c.yaw+=angle(orientation-c.yaw)*chase;
      c.pitch=mix(c.pitch,pitch,slow);
      c.behind=mix(c.behind,high?1:0,slow);
      const yaw=c.yaw;
      f.shotYaw=yaw;f.shotPitch=c.pitch;
      const span=mix(mix(wing,clamp(9.76*width,7.81,14.31),near),clamp(22*width,16,27),c.behind);
      const back=take?mix(span,entry.back,take):span;
      const point=m.focus.slice(),y=sin(yaw),x=cos(yaw);
      if(walk){
        for(let i=0;i<3;i++)point[i]=mix(point[i],m.landing[i]+(i===2?3.57:0),walk);
      }
      if(take){
        const b=s.berth,base=[b.u,b.v,b.z];
        for(let i=0;i<3;i++)point[i]=mix(point[i],entry.centre[i]+m.landing[i]-base[i],take);
      }
      let dockPitch=c.pitch;
      // 主动环看保留手动的水平角。只在横穿人物与眼睛的方向抬高，转到开阔面便还回俯仰。
      const shoulder=walk*(f.orbit?1:ease((abs(angle(yaw-s.berth.yaw))-.104)/.429));
      if(shoulder&&P.MOORING?.shoreLens){
        const [u,v,z]=m.landing;
        const line=P.MOORING.shoreLens(s,{u,v,z},yaw,c.pitch,back,point[2],true);
        if(line)dockPitch=mix(c.pitch,line.pitch,shoulder*(f.orbit?1:ease((1-take)*4)));
      }
      // 先按海面和岩根限制外景仰俯，保持原有绕船半径，避免上拉时看到海水下方。
      // 用户的原始输入仍保存在 c.pitch，离开障碍后缓慢恢复原有视角。
      const pivot=A.toWorld(s,...point),depth=pivot[2]-N.WATER-.91;
      const dip=Math.asin(clamp(depth/(back*A.K),0,1));
      let tiltSky=dockPitch;
      if(dip<1.55&&tiltSky>dip-.051)tiltSky=min(dip,tiltSky)-.01275*max(0,1-abs(dip-tiltSky)/.051)**2;
      const open=f.phase==='fly'&&c.cabin<.655;
      let arm=back;
      if(open){
        const range=N.viewArm(pivot,x,y,back);
        const limit=c.arm==null||motion?range:min(range,c.arm+tick*9.4);
        const home=A.nearest(pivot[0],pivot[1]);
        const site=home.distance+back<home.station.change?home.station:null;
        const required=freeLens(pivot,x,y,limit,.368,site);
        const near=freeLens(pivot,x,y,back,2.37+min(1.52,abs(f.speed)*.094),site,f.vz);
        const soft=min(1,slow*.936);
        const follow=(value,target,down,up)=>value===undefined||value===null||motion?
          target:value+clamp(soft*(target-value),-tick*down,tick*up);
        c.roof=min(required.high,follow(c.roof,near.high,2.55,1.13));
        c.base=max(required.low,follow(c.base,near.low,1.13,2.55));
        const want=clamp(-tiltSky,c.base,c.roof);
        const speed=3.25*tick;
        c.visible=clamp(c.visible==null||motion?want:clamp(want,c.visible-speed,c.visible+speed),
          required.low,required.high);
        tiltSky=-c.visible;
        c.arm=min(required.far,follow(c.arm,min(range,near.far),17,9.4));
        arm=min(back,c.arm);c.safe=arm/back;
      }else {c.roof=c.base=c.arm=c.visible=null;c.safe=1;}
      let dist=arm*cos(tiltSky);
      let eye=[point[0]-dist*x,point[1]-dist*y,point[2]-arm*A.K*sin(tiltSky)];
      let lift=0;
      const global=A.toWorld(s,...eye);
      if(f.phase!=='fly'&&f.z>s.h-5){
        const bottom=A.height(s,global[0],global[1],.28);
        if(Number.isFinite(bottom))lift=clamp(bottom+2.55-global[2],0,back*A.K*1.49);
        // 镜头与船之间也可能隔着桅顶、树枝。按遮挡在视线上的比例抬高镜头。
        if(f.z<s.h+73)for(let j=3;j<8;j++){
          const u=j/8;
          const top=A.height(s,mix(mix(f.x,pivot[0],walk),global[0],u),mix(mix(f.y,pivot[1],walk),global[1],u),.13);
          if(!Number.isFinite(top))continue;
          const nz=mix(mix(f.z+3.55,pivot[2],walk),global[2],u);
          lift=max(lift,clamp((top+1.112-nz)/u,0,back*A.K*.893));
        }
      }
      if(take)lift*=ease((1-take)*3);
      const want=lift>c.tilt?mix(c.tilt,lift,min(1,chase*1.64)):mix(c.tilt,lift,slow);
      // 上艇会掠过树梢。飞行净空表按整格记树高，不能让一格的变化把人突然推远。
      // 遇到高处沿原半径向上滑，放回也沿同一条弧线，不给相机再加一段竖臂。
      const rail=ramp?1:f.phase!=='fly'&&f.orbit?near:0;
      c.tilt=rail&&!motion?clamp(want,c.tilt-11*tick,c.tilt+13.2*tick):want;
      if(f.phase!=='fly')eye[2]+=c.tilt;
      if(rail&&c.tilt>0){
        const k=mix(1,min(1,arm/hypot(dist,(eye[2]-point[2])/A.K)),rail);
        for(let i=0;i<3;i++)eye[i]=mix(point[i],eye[i],k);
        dist*=k;
      }

      const rim=atan2(point[2]-eye[2],max(.005,dist*A.K));
      const bank=mix(.093,.047,near)*(1-take);
      const across=ease(c.cabin/.655),lower=ease((c.cabin-.608)/.392);
      const arc=4.71*(across-lower)+2.482*across*(1-across);
      eye=eye.map((e,i)=>mix(e,m.eyes[i],across)+(i===2?arc:0));
      // 过渡到驾驶席先越过帽檐。若恰在岩根下，约束过渡的高度，不碰舵手自己的眼位。
      if(across>0&&across<1){
        const e=A.toWorld(s,...eye),q=N.viewBand(e[0],e[1],pivot[2]);
        eye[2]=min(eye[2],q.roof-s.h);
      }
      // 脚还在踏板上时，眼睛跟着脚前的方向。进舱回身之后才看船首。
      let look=mix(mix(rim+bank,-.323,across),clamp(f.pitch-.296,-.78,.43),lower);
      const pilotYaw=f.yaw+(ramp?m.pilot?.yaw||0:0);
      // 入艇回身已经由同一具角色完成，第一人称只接续抬头与低头。
      const direct=yaw+angle(pilotYaw-yaw)*across;
      if(hold&&entry.eyes&&f.view==='cabin')look=mix(look,entry.pitch,hold);
      // 只在沿用步行第一人称、没有手动环看的首次登艇时看一眼两手。
      // 一旦按 V 或拖动，视线跟随玩家，再回驾驶舱也不重播这一段。
      const watch=f.stroll?.eyes&&!f.stroll.free&&f.view==='cabin';
      c.glance=watch?m.nod:max(0,(c.glance||0)-tick*3.71);
      if(c.glance&&!motion)look=mix(look,-1.042,lower*c.glance);
      const wide=mix(mix(1.016,1.081,near),1.365,ease(c.cabin));
      const fov=hold?mix(wide,entry.fov,hold):wide;
      drift={eye:A.toWorld(s,...eye),yaw:direct,pitch:look,fov,third:back*c.safe*(1-across)+arc/A.K,
        ashore:f.phase==='leave'&&site<.275};
      return {...drift,eye};
    }
    function image(f,L,now,dt){
      const nearest=A.nearest(f.x,f.y);
      let {station:s,distance}=nearest;
      const source=A.get(f.source),target=N.focus(f);
      // 领航从起降两端各取一个不重合的范围。途经岛保留它们的真实远景。
      // 自由航行沿邻岛中线切换，两端都回到完整的外层模型后才换局部原点。
      const pair=f.auto&&source!==target;
      const radius=pair?min(109,hypot(target.x-source.x,target.y-source.y)*.496):s.change;
      if(pair){
        for(const site of [source,target]){
          const d=hypot(f.x-site.x,f.y-site.y);
          if(d>=radius)continue;
          s=site;distance=d;break;
        }
      }
      const allowed=!f.auto||s===source||s===target;
      const entry=!allowed||distance>=radius?null:s.id===h.id()?h.local(s):route?.key===s.key?route:h.local(s);
      // 模型若稍晚于相机抵达，也至少过一段渐入。进港前不裁掉已有远景。
      if(!entry?.gpu||f.layerKey!==s.key){
        f.layerKey=s.key;
        f.solid=s===source&&f.phase==='board'?1:0;
      }
      if(entry?.gpu){
        const elapsed=f.shoreAt?.key===s.key?f.t-f.shoreAt.t:0;
        const since=clamp(f.t-(f.lastLayer??f.t),0,.32);
        f.solid=min(1,max(elapsed*1.81,f.solid+since*1.81));
        // 载入时若已经在本地泊位垂直升降，不再从远岛外壳重新显现一次。
        if(s===target&&(f.phase==='land'||f.phase==='leave')||
           s===source&&(f.phase==='board'||f.phase==='rise'))f.solid=1;
      }
      f.lastLayer=f.t;
      const blend=entry?.gpu?min(ease(f.solid),ease((radius-distance)/min(25,radius-52))):0;
      const full=blend>.001;
      const [u,v,z]=A.toLocal(s,f.x,f.y,f.z),lo=h.light(s.id,ease((s.change-distance)/39));
      const timing=cameraStep(f),board=N.crossing(f);
      const model=P.SKIFF3D.build(h.fp().p,{u,v,z,yaw:f.yaw,pitch:f.pitch,roll:f.roll,t:f.t,
        power:f.power,steer:f.turn,speed:abs(f.speed),rotor:f.rotor,wing:f.wing,rise:f.rise,
        cockpit:f.fromEyes,board,nod:timing.motion?0:N.helmLook(f),light:lo.lit});
      ship=G.upload(model.mesh,ship,true);
      const fp=camera(f,s,model,L,timing);
      const list=full?[entry.gpu,entry.finish,P.MOORING?.get(s),ship].filter(Boolean):[ship];
      const k=h.scale(),tide=P.TIDE_TRACK?.flight(list,s,fp,lo);
      const opts=Object.assign({},lo,{
        fp,tide,arch:{station:s,shell:1-blend,ship,craft:f},fullMesh:false,preDepth:!full||blend>.999,
        w:Math.ceil(L.vw/k),h:Math.ceil(L.vh/k),k:1,ox:0,oy:0,msaa:true,
        immersed:false,vox:false,mode:0,cel:false,mirror:false,cut:null,
        bulbs:full?lo.bulbs:[],rlights:full?lo.rlights:[],contactShadows:true
      });
      const frame=G.draw(list,opts);
      if(!frame)throw Error('飞行器画布未准备好');
      f.camera=fp;f.island=s.key;f.full=!!full;f.detail=blend;
      return frame;
    }
    function paint(ctx,L,now,dt){
      const f=underway();
      ctx.save();
      try{
        ctx.beginPath();ctx.rect(L.vx0,L.vy0,L.vw,L.vh);ctx.clip();
        if(f){
          const cv=image(f,L,now,dt);
          ctx.imageSmoothingEnabled=true;
          ctx.drawImage(cv,L.vx0,L.vy0,L.vw,L.vh);
        }
        ctx.translate(L.vx0,L.vy0);
        if(chart)P.AIR_CHART.paint(ctx,L,chart,f,A.get(h.id()),now);
        else if(f)P.AIR_CHART.helm(ctx,L,f,now);
      }finally{ctx.restore();}
    }
    return {active,open,underway,unmoor,dispose,chartOpen,chartClose,nowBoard,select,step,paint,
      press,up,click,persist,clearKeys,orbit,chart:()=>chart};
  }
  P.AERONAUT={create};
})();
