// 看海。第一视角用坐姿双眼的实际位置，外侧镜头也使用同一节车、同一个角色和同一份地形。
(function(){
  'use strict';
  const P=window.PP,G=P.g3,A=P.AIRWAYS,T=P.TIDEWAY,R=P.TIDE_RIDE,C=P.TIDE_CAR;
  const {cos,sin,abs,PI,hypot,max,min,atan2}=Math,turn=a=>atan2(sin(a),cos(a));
  const clamp=(v,a,b)=>max(a,min(v,b)),ease=v=>{v=clamp(v,0,1);return v*v*(3-2*v);};
  function where(p,offset){
    const q=T.point(p,...offset);
    return [q.x,q.y,q.z];
  }
  // 岸上和车窗使用同一条连续的镜头轨迹。离开岸口才沿肩膀推入双眼，
  // 到了狭窄的升降笼不再突然换镜，只有玩家主动换到外景才拉开全车取景。
  const mix=(a,b,t)=>a+(b-a)*t;
  function towards(a,d){
    return [a.eye[0]+d*cos(a.yaw)*cos(a.pitch),a.eye[1]+d*sin(a.yaw)*cos(a.pitch),
      a.eye[2]+d*sin(a.pitch)*T.K];
  }
  function blend(a,b,t,arc){
    if(t<=0)return a;
    if(t>=1)return b;
    const start=a.third||0,end=b.third||0;
    const u=towards(a,start),v=towards(b,end),target=u.map((p,i)=>mix(p,v[i],t));
    const yaw=a.yaw+(arc??turn(b.yaw-a.yaw))*t,pitch=mix(a.pitch,b.pitch,t),third=mix(start,end,t);
    const eye=towards({eye:target,yaw,pitch},-third);
    return {eye,yaw,pitch,third,fov:mix(a.fov,b.fov,t)};
  }
  // 舱门、站台和栈桥使用同一条可见性曲线。真正回到眼位时恢复第一视角动作。
  function shoulder(shot,seated=0){
    const h=shot.third||0;
    if(h<=.012||h>=2.43)return shot;
    // 站着过窄门时，机位每帧可能退出 0.19 格。淡出要跨过数帧，
    // 落座后机位更近，缩短区间让长耳朵和尾巴仍能完整看见。
    const band=mix(1.121,.332,ease(seated));
    return {...shot,pierFade:1-ease((h-.82)/band),inShoulder:h<=.82};
  }
  function embark(f,base,eyes,opts){
    if(opts.view||f.y<T.BRINK||f.view!=='eyes'||opts.still)return eyes;
    const d=R.upper(f.st)-f.y;
    const weight=1-ease((d-(f.edge||0))/min(4.87,f.st.length*.52));
    if(weight<=0||f.orbitSet&&!f.leaving)return eyes;
    if(f.entry&&!f.leaving){
      const a=f.entry;
      const delta=T.bridge(f.st,d),q=T.bridge(f.st,f.edge||0);
      const shift=[delta.x-q.x,delta.y-q.y,delta.z-q.z];
      const move={...a,eye:a.eye.map((x,i)=>x+shift[i]),yaw:a.yaw+delta.yaw-q.yaw};
      return shoulder(blend(eyes,move,weight));
    }
    return eyes;
  }
  // 从水面看的车身、俯视和球里都绕同一节车转。车站的升降塔和岸石
  // 往往在镜头与车之间，光把机位挪出墙外仍会出现贴满屏幕的木板。
  // 用沿视线的包络求最低仰臂角。不缩短焦距，留足整节车的画幅。
  const shores=new WeakMap();
  function headlands(s,m){
    if(shores.has(m))return shores.get(m);
    const {dim,z}=m,cells=[];
    // 与飞行共用实际地貌网格。合并相邻 4×4 格，给树冠、突出的梁和岩角预留余量。
    for(let v=0;v<dim;v+=4)for(let u=0;u<dim;u+=4){
      let top=0;
      for(let y=v;y<v+4;y++)for(let i=y*dim+u,j=i+4;i<j;i++)top=max(top,z[i]);
      if(!top||top+s.h-64<T.TOP+2.84)continue;
      cells.push(s.x+u+2-dim/2,s.y+v+2-dim/2,s.h+top-64);
    }
    shores.set(m,cells);
    return cells;
  }
  function elevation(b,level,yaw,pitch,radius){
    const dx=-cos(yaw),dy=-sin(yaw),z=b.z+level;
    const feather=4.319;
    const rest=max(-pitch,-.046,(T.TOP+3.26-z)/T.K/radius);
    let lift=rest;
    // 对每个可能挡镜的体积只扫描落在镜头臂上的那一小段。臂长先到极限，
    // 或视线已经越过屋脊，二者任一满足就不用再抬高。横向留柔和的提前量。
    function screen(x,y,top,w,d,c=1,s=0){
      const a=b.x-x,h=b.y-y;
      const front=-(dx*a+dy*h),side=abs(dx*h-dy*a),edge=w+d+1.415*(feather+.875);
      if(front< -edge||front>radius+edge||side>edge)return;
      const rise=(top+1.73-z)/T.K;
      if(rise<=0&&lift>=0)return;
      const k=a*c+h*s,j=h*c-a*s,p=dx*c+dy*s,q=dy*c-dx*s;
      const from=max(0,Math.floor((front-edge)*2)),to=min(radius*2+1,(front+edge)*2);
      for(let n=from;n<=to;n++){
        const t=.5*n;
        const soft=min(feather,t*.79+.54);
        const gap=max(abs(k+p*t)-w,abs(j+q*t)-d);
        if(gap>.875+soft)continue;
        const dist=max(.51,t-.529);
        const theta=min(atan2(rise,dist),Math.acos(min(1,dist/radius)));
        if(theta<=lift)break;
        lift=max(lift,mix(rest,theta,ease((soft+.875-gap)/soft)));
      }
    }
    for(const st of T.stops){
      if(abs(b.x-st.x)>radius+34||abs(b.y-st.y)>radius+34)continue;
      const c=cos(st.yaw),s=sin(st.yaw);
      const station=(v,z,w,d)=>screen(st.x-s*v,st.y+c*v,T.TOP+z,w,d,c,s);
      station(7.98,22.42,11.94,3.03);
      station(11.83,st.flat?19.45:st.height+21.97,2.979,2.96);
      const path=st.path;
      for(let i=0;i<path.length;i+=7){
        const pt=path[i];
        screen(pt.x,pt.y,pt.z+12.58,2.71,2.71);
      }
    }
    for(const {kind,frame:p} of P.TIDE_RAILS?.marks||[]){
      const end=kind==='end',w=end?2.51:1.187;
      // 信号灯从面前掠过会显出车速。窄杆仅在会撞到眼睛的地方抬臂。
      const rise=(p.z+(end?5.72:kind==='entry'?9.59:8.63)+1.86-z)/T.K;
      const tilt=Math.asin(clamp(rise/radius,0,1));
      if(tilt<=lift)continue;
      const x=p.x-b.x-radius*dx,y=p.y-b.y-radius*dy;
      const limit=radius*(1-cos(tilt))+w+1.045;
      lift=max(lift,mix(rest,tilt,1-ease((hypot(x,y)-limit)/6.87)));
    }
    for(const s of A.all){
      if(abs(s.x-b.x)>radius+54||abs(s.y-b.y)>radius+54)continue;
      const m=A.shells?.get(s);
      if(!m)continue;
      const v=headlands(s,m);
      for(let i=0;i<v.length;i+=3)screen(v[i],v[i+1],v[i+2],2,2);
    }
    return -lift;
  }
  // 样点固定在轨道上。保持同一摇臂角度时，下一帧只需求视野前方新增的点。
  const probes=[],step=.727;
  function seaward(b,level,yaw,pitch,radius){
    let angle=elevation(b,level,yaw,pitch,radius);
    // 前后都沿弯轨探一段。用固定里程取样，进站与返程的抬臂时机一致，
    // 不把帧率、行驶方向、切换到外景的时刻带进取景。
    const first=max(0,Math.ceil((b.s-29.12)/step)),last=min(Math.ceil(T.total/step),Math.floor((b.s+29.12)/step));
    const bias=yaw-b.yaw,loaded=A.shells?.size||0;
    for(let i=first;i<=last;i++){
      const s=min(i*step,T.total),v=max(0,abs(s-b.s)-1.527);
      const slack=.054*(v>1.76?v-.88:v*v/3.52);
      if(angle<=slack-1.447)continue;
      const q=probes[i]||={at:T.car(s)};
      if(q.level!==level||q.radius!==radius||abs(q.bias-bias)>1e-9||q.pitch!==pitch||q.loaded!==loaded){
        q.angle=elevation(q.at,level,bias+q.at.yaw,pitch,radius);
        q.level=level;q.radius=radius;q.pitch=pitch;q.bias=bias;q.loaded=loaded;
      }
      angle=min(angle,q.angle+slack);
    }
    return angle;
  }
  function crystal(f,foot,a,orb,angle){
    if(!orb)return a;
    // 跨门前车厢仍是球心，脚踏上站台后才沿着同一段月台逐渐移向人。
    // 两端都用世界坐标。车内靠窗走动、列车减速和折返时不在两套支点间来回切换。
    const {base,x,y,z}=foot;
    const car=1-ease((f.y-2.88)/5.94);
    const person=where(base,[x,y,z+4.26]),b=f.train;
    const pt=car<=0?person:person.map((v,i)=>mix(v,[b.x,b.y,b.z+6.78][i],car));
    const third=mix(19.7,29.1,car);
    const yaw=base.yaw+turn(b.yaw-base.yaw)*car+PI*.5+angle.yaw;
    const tilt=-clamp(angle.pitch,.073,1.499);
    const pitch=car>0?mix(tilt,seaward(b,6.78,yaw,tilt,29.1),car):tilt;
    const eye=towards({yaw,pitch,eye:pt},-third);
    const result=blend(a,{eye,yaw,pitch,third,fov:1.017},orb);
    // 眼睛向窗外拉的头几帧，近裁面跟住窗框。到达车厢外侧前释放，不裁掉远处的弯轨。
    if(orb<1&&a.third<.52){
      const r=2.53*sin(min(1,orb*2.47)*PI);
      result.near=max(.25,r*2.83);
    }
    return result;
  }
  function lens(f,pose,foot,wide,opts={}){
    const shot=traveller(f,pose,foot,wide,opts);
    if(opts.view||opts.still||f.y<T.BRINK||!f.leaving)return shot;
    // 下了车仍在看外景，走完栈桥时也应沿用同一条登岸轨迹。
    // 跟随距离超过桥宽承受的部分，等上了岸由实际步行镜头继续展开。
    const t=1-ease((R.upper(f.st)-f.y)/min(4.87,f.st.length*.52));
    if(t<=0)return shot;
    const third=min(7,opts.land||0),{yaw,pitch}=shot;
    const aim=where(foot.base,third?pose.focus:pose.eyes);
    const eye=towards({yaw,pitch,eye:aim},-third);
    return shoulder(blend(shot,{eye,yaw,pitch,third,fov:wide},t));
  }
  function traveller(f,pose,foot,wide,opts={}){
    const {base,x,y}=foot;
    const pupil=where(base,pose.eyes),focus=where(base,pose.focus);
    const yaw=base.yaw+pose.look+C.glance(f.lookYaw),pitch=clamp(f.pitch+(f.lookPitch||0),-1.38,1.23);
    const inside=R.inside(f);
    const eyes=()=>({eye:pupil,yaw,pitch,third:0,fov:wide});
    if(opts.view)return opts.view;
    const outside=f.view==='chase'||f.view==='high';
    if(!outside&&!(inside&&f.arm>0))return embark(f,base,eyes(),opts);
    if(inside){
      // 展开外景时退往离岸的一侧，视角越过窗线。车停靠时也不会把镜头塞进候车棚。
      const high=f.view==='high',d=high?34:18.1;
      const a=base.yaw+R.carriageAngle(f);
      const p=seaward(base,6.66,a,clamp(f.elevation??(high?-.56:-.157),-1.31,.065),d);
      const h=-d*sin(p);
      const target=T.point(base,0,0,6.66);
      const eye=[target.x-cos(a)*d*cos(p),target.y-sin(a)*d*cos(p),target.z+h*T.K];
      const panorama={eye,yaw:a,pitch:p,third:d,fov:min(1.24,wide)};
      const amount=R.retreat(f);
      if(amount>=1)return panorama;
      if(amount<=0)return eyes();
      const shot=blend(eyes(),panorama,amount,f.arc);
      // 越过窗框时降低近处构件的遮挡，远山和海面保持在原来的世界坐标。
      const run=amount*d;
      shot.near=max(.25,2.83*min(run*.96,3.22)*(1-ease((run-3.74)/4.583)));
      return shot;
    }
    // 候车廊后面有靠背、玻璃和花器。沿外侧空走道取景，在客人走近长凳时逐渐从上方
    // 下降至斜前方。两位坐客的肩、腿和外侧手扶的软垫留在一起，不绕过后脑再穿回身体。
    const span=f.y>T.BRINK,manual=f.chase!=null;
    let a=base.yaw+(f.chase??pose.look),p=f.elevation??-.198;
    // 接手时沿用跟拍的实际臂长，轻拖一次不应把人从跟前猛拉到走道另一端。
    let limit=span?4.615:2.94;
    const aisle=span?0:ease((-f.x-1.473)/2.92)*ease((f.y-4.003)/.766)*ease((8.973-f.y)/.924);
    if(aisle>0){
      const [u,v]=T.local(f.st,focus[0],focus[1]),t=ease((v-5.207)/2.872);
      const dx=clamp((u+6.6)*1.676,-1.712,1.319)*t;
      const dy=4.031+1.839*t-v,dz=1.898-1.424*t;
      const h=hypot(dx,dy),yaw=f.st.yaw+atan2(-dy,-dx);
      if(!manual){
        a+=turn(yaw-a)*aisle;
        p=mix(p,-atan2(dz,h),aisle);
      }
      limit=mix(limit,hypot(h,dz),aisle);
    }
    const d=quayRoom(f,focus,a,p,limit);
    const gap=span?f.y-T.BRINK-1.4:min(f.y-3.81,9.21-f.y);
    const w=ease((d-.455)/1.131)*ease(gap/(span?2.914:2.207));
    if(w<.0001&&!manual)return eyes();
    // 机位缩回肩头时沿真实视线收束。手动旋转时即使身后是墙也能转头，
    // 不把接手时已经收过一次的角度再次压缩。只在跨过车门时回到车内眼位。
    const h=d*w,u=ease(w/.391),target=pupil.map((v,i)=>mix(v,focus[i],u));
    const orbit={yaw:manual?base.yaw+R.quayYaw(f,yaw-base.yaw):yaw+turn(a-yaw)*u,
      pitch:mix(pitch,p,manual?R.quayArm(f):u),eye:target};
    if(f.bench>=0)target[2]+=.814*ease((2.213-h)/.858)*ease(w/.42);
    // 进入肩内不再画半张脸；临界范围还要检验真实的帽檐、耳朵和尾巴。
    return shoulder({...orbit,eye:towards(orbit,-h),third:h,fov:wide},f.bench>=0?1:0);
  }
  // 镜头沿世界中的直线回退。弯桥每个采样点重新找最近桥段，不能沿弧长直接减去距离。
  // 射线擦过柱角时逐渐缩短摇臂，防止只挪一像素就从人物全身跳到眼睛。
  function quayRoom(f,focus,yaw,pitch,limit){
    if(!(f.y>T.BRINK+1.4||f.y>3.81&&f.y<9.21))return 0;
    const st=f.st,L=st.length,span=f.y>=T.BRINK;
    const q=cos(pitch),dx=-cos(yaw)*q,dy=-sin(yaw)*q,dz=-sin(pitch)*T.K;
    // 岸侧回望时焦点比脚尖先到桥端。镜头朝桥心退时给肩头留一段余量。
    const lip=span?max(0,.42*(dx*cos(st.berth.out)+dy*sin(st.berth.out))):0;
    let arc=L+T.BRINK-f.y,room=limit,beam=span?T.bridge(st,arc):null;
    for(let d=.093;d<=room+.093;d+=.093){
      const x=focus[0]+dx*d,y=focus[1]+dy*d,z=focus[2]+dz*d;
      let gap;
      if(beam){
        arc=beam.s+(x-beam.x)*cos(beam.yaw)+(y-beam.y)*sin(beam.yaw);
        beam=T.bridge(st,arc);
        const w=abs((y-beam.y)*cos(beam.yaw)-(x-beam.x)*sin(beam.yaw)),h=z-beam.z;
        const roof=max((9.096-h)/T.K,min(L-1.131-arc,max(1.241-arc,arc-3.811)));
        gap=min(arc-.036+lip,1.112-w,max(L-1.365-arc,.918-w),L+2.75-arc,(h-.509)/T.K,roof);
      }else{
        const [u,v]=T.local(st,x,y),h=z-st.z-T.FLOOR;
        const pier=P.TIDESTOP.cameraRoom(st.key,u,v,h);
        const gate=min(1.101-abs(u),(f.hoist.bottomOpen===1?12.56:9.048)-v,(9.06-h)/T.K);
        gap=min(v-3.821,(h-.509)/T.K,max(pier,gate));
      }
      // 离支点越近，棱角带来的角度变化越大。用净空按每段对应的夹角留出缓冲。
      const reach=d-.044+gap*(gap<=0?1:1+1.83*(limit-d)/max(.211,d));
      room=min(room,max(0,reach));
      if(gap<=0)break;
    }
    return room;
  }
  function nearest(f,foot){
    // 关注车轮和足底所在的岛。环绕镜头越过地理中线时，不能把玩家面前的岛换成远景。
    const eye=R.inside(f)?[f.train.x,f.train.y]:where(foot.base,[foot.x,foot.y,foot.z]);
    const here=f.st.island;
    if(!f.moving)return {s:here,d:hypot(eye[0]-here.x,eye[1]-here.y)};
    const {station,distance}=A.nearest(eye[0],eye[1]);
    return {s:station,d:distance};
  }
  // 车上乘客复用每个物种的索引网格，局部姿态与眼位共用同一车体变换。
  const rider=G.actorBatch?.();
  // 换到车外或收进球里时，镜头从眼睛向后穿出。高耳、帽子、围巾和尾巴的
  // 最前点不同，按这一帧真正画出的角色顶点留出裁剪距离，避免在半路剖开脑袋。
  function passenger(mesh,pose,base,a,capture,pass){
    if(a.inShoulder)return 1;
    if(!pass&&a.pierFade==null||a.third<.136||a.third>=14){
      mesh.capturePet=capture;
      C.passenger(mesh,pose,a.third<.5);
      return a.pierFade||0;
    }
    const [x,y]=T.local(base,a.eye[0],a.eye[1]),z=a.eye[2]-base.z;
    const cp=cos(a.pitch),dx=cp*cos(a.yaw-base.yaw),dy=cp*sin(a.yaw-base.yaw),dz=sin(a.pitch)/T.K;
    let nearest=Infinity;
    mesh.capturePet=function(t,v,n,pk,blink=0,grip){
      for(let i=0;i<t.P.length;i+=3)
        nearest=min(nearest,dx*(v[i]-x)+dy*(v[i+1]-y)+dz*(v[i+2]-z));
      return capture?capture.call(this,t,v,n,pk,blink,grip):false;
    };
    mesh.capturePet.eyelids=capture?.eyelids;
    C.passenger(mesh,pose,false);
    if(!pass){
      // 坐下后长尾常在画外贴近相机。保留同样的裁切余量，只在落座过程中
      // 逐步缩短淡出区，不让视野内的脸随尾巴摆动变透明。走路时仍用完整区间。
      const band=mix(.521,.139,ease(pose.sit||0));
      return max(a.pierFade||0,1-ease((nearest-.219)/band));
    }
    if(nearest<.382)return 1;
    a.near=max(.25,min(a.near||.25,2.83*(nearest-.123)));
    return 1-ease((nearest-.382)/1.456);
  }
  // 地面镜头要用当前墙体、真实身高、高位缩放和肩侧避障才能求出。保留过桥
  // 的最后一次实景眼位，待地面接管后只消解两者的差值，行走和手动转头仍即时响应。
  function disembark(fp,cam){
    const q=fp.q,r=fp._shore;
    if(!r)return cam;
    const {start,at,from}=r;
    const frame=fp.last||0;
    if(!r.duration){
      const d=hypot(start.eye[0]-cam.eye[0],start.eye[1]-cam.eye[1],(start.eye[2]-cam.eye[2])/T.K);
      const arc=abs(turn(cam.yaw-start.yaw))+abs(cam.pitch-start.pitch);
      r.duration=clamp(246+d*53.8+arc*149,256,2250);
      r.startYaw=fp.yaw;r.startPitch=fp.pitch;
    }
    const t=max(0,frame-at)/r.duration;
    if(t>=1||r.level!==fp.q.lv||hypot(q.u-from.u,q.v-from.v)>7.8){
      fp._shore=null;
      return cam;
    }
    const offset=[q.u-from.u,q.v-from.v,q.z-from.z],arm=start.third||0;
    const first={...start,yaw:start.yaw+turn(fp.yaw-r.startYaw),pitch:clamp(start.pitch+fp.pitch-r.startPitch,-1.465,1.465)};
    const pivot=towards(start,arm).map((a,i)=>a+offset[i]);
    first.eye=towards({...first,eye:pivot},-arm);
    const result=blend(first,cam,ease(t));
    return {...cam,...result,tight:result.third>.015&&result.third<1.36||cam.tight&&result.third<1.36};
  }
  // 取车窗外真正显示的站岛。物理预取、实机取景与逐帧复核共用此查询。
  function shore(f,h,foot,dt){
    const {s,d}=nearest(f,foot);
    const source=f.st.island,target=f.next.island;
    const allowed=s===source||s===target;
    const radius=R.shoreRadius(s);
    // local 会申请唯一的相邻岛建模槽。岸已经退到简模时再读它，会反复撤销下一站。
    const entry=allowed&&d<radius?h.local(s):null;
    if(!entry?.gpu||f.layer!==s.key){
      // 第一次上车时仍在本地，直接沿用已有近景。
      // 慢机器若在开门后才完成准备，仍须从上一帧的简模自然过渡。
      f.blend=!f.layer&&!f.moving&&entry?.gpu?1:0;
      f.layer=s.key;
    }
    if(entry?.gpu)f.blend=min(1,f.blend+clamp(dt||1/60,0,.135)*1.92);
    const weight=entry?.gpu?min(ease(f.blend),ease((radius-d)/min(24,radius-56))):0;
    return {s,d,entry,weight};
  }
  function image(f,h,L,dt,opts={}){
    const foot=R.frame(f),p=h.fp().p;
    const pose=C.pose(p,{t:f.time,x:foot.x,y:foot.y,z:foot.z,yaw:f.yaw,pitch:f.pitch+(f.lookPitch||0),
      lookYaw:f.lookYaw||0,speed:f.speed,distance:f.distance,seat:f.seat,bench:R.sitting(f),sit:f.sit});
    const orbit=opts.glass;
    const view=lens(f,pose,foot,h.fov?.()||1.32,{land:h.dist(),...opts});
    const a=orbit?crystal(f,foot,view,orbit.orb,orbit):view;
    const {s,d,entry,weight}=shore(f,h,foot,dt);
    const [u,v,z]=A.toLocal(s,...a.eye);
    const camera={eye:[u,v,z],yaw:turn(a.yaw),pitch:a.pitch,fov:a.fov,third:a.third};
    const lo=h.light(s.id,ease((s.change-d)/39)),full=weight>.001;
    const mesh=new G.Mesh();
    const clipping=R.inside(f)&&a.near!=null||!!(orbit&&orbit.orb>0&&orbit.orb<1);
    const fade=passenger(mesh,pose,foot.base,a,rider?.begin(),clipping);
    const list=full?[entry.gpu,entry.finish,P.MOORING?.get(s),P.MOORING?.get(s,true)].filter(Boolean):[];
    const tide=P.TIDE_TRACK.collect(list,s,{host:f,eye:a.eye,train:f.train,actor:fade>=1?null:{mesh,frame:foot.base,fade},
      time:lo.time,night:lo.lit,snow:!!lo.snow,storm:lo.rain>.75});
    // 小窗的岸景、车窗与走路共用同一张抗锯齿和接触阴影缓冲。
    // 保留大屏的行车开销上限，水晶球和自定取景仍使用各自的精度。
    const k0=!orbit&&!opts.scale&&h.landScale?.();
    const k=opts.scale||(k0&&L.vw*L.vh<=1450000*k0*k0?k0:h.scale());
    const w=opts.width||Math.ceil(L.vw/k),height=opts.height||Math.ceil(L.vh/k);
    const glass=orbit?{travel:orbit.travel,yaw:orbit.yaw,pitch:orbit.pitch,reduced:!!P.G.save.settings.reduceMotion}:null;
    const centre=R.inside(f)?A.toLocal(s,f.train.x,f.train.y,f.train.z+5):A.toLocal(s,f.st.x,f.st.y,T.TOP+f.st.height*.54);
    const bulbs=full?[...(lo.bulbs||[])]:[];
    const o={...lo,fp:camera,travelNear:a.near,travelGlass:glass,arch:{station:s,shell:1-weight},tide,
      w,h:height,k:1,ox:0,oy:0,msaa:opts.msaa!==false,immersed:false,vox:false,mode:0,
      cel:false,mirror:false,cut:null,fullMesh:false,preDepth:weight>.998,contactShadows:true,
      center:centre,radius:R.inside(f)?108:142,roofOrigin:[Math.round(u/13)*13,Math.round(v/13)*13],
      rlights:full?lo.rlights:[],bulbs};
    const image=G.draw(list,o);
    if(!image)throw Error('潮汐线视口未就绪');
    f.renderWidth=w;f.renderHeight=height;
    f.viewpoint=view;f.globalTime=f.time;
    f.camera=camera;f.global=a;f.focus=where(foot.base,pose.focus);
    f.pupil=where(foot.base,pose.eyes);f.coverage=weight;f.batches=list.length;
    return image;
  }
  P.TIDE_VIEW={lens,image,shore,where,crystal,blend,passenger,disembark};
})();
