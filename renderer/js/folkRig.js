// 旅人的直立骨架。原始动物有自己的步态和形体，这里没有来自四足姿势的顶点。
// X 朝前，Y 朝右，Z 朝上。身体在等比空间求解，只有落到世界时才换算水平地板格。
(function(){
  'use strict';
  const P=window.PP;
  const {min,max,abs,hypot,atan2,sqrt,sin,cos,PI}=Math,T=2*PI;
  const sat=(x,a=0,b=1)=>max(a,min(b,x));
  const smooth=t=>(t=sat(t),t*t*(3-2*t));
  const add=(p,q,k=1)=>[p[0]+k*q[0],p[1]+k*q[1],p[2]+k*q[2]];
  const mul=(p,k)=>[p[0]*k,p[1]*k,p[2]*k],sub=(p,q)=>add(p,q,-1);
  const mix=(p,q,u)=>[p[0]+(q[0]-p[0])*u,p[1]+(q[1]-p[1])*u,p[2]+(q[2]-p[2])*u];
  const dot=(p,q)=>p[0]*q[0]+p[1]*q[1]+p[2]*q[2],length=p=>sqrt(dot(p,p));
  const unit=(v,b=[1,0,0])=>{const d=length(v);return d<.00001?b:mul(v,1/d);};
  const cross=(p,q)=>[p[1]*q[2]-p[2]*q[1],p[2]*q[0]-p[0]*q[2],p[0]*q[1]-p[1]*q[0]];
  const right=[0,1,0],zero=[0,0,0];
  function axes(o,pitch=0,yaw=0,roll=0){
    const a=cos(yaw),b=sin(yaw),c=cos(pitch),s=sin(pitch),u=cos(roll),v=sin(roll);
    return [o,[a*c,b*c,s],[-a*s*v-b*u,-b*s*v+a*u,c*v],[-a*s*u+b*v,-b*s*u-a*v,c*u]];
  }
  function span(o,end,y=right){
    const z=unit(sub(o,end),[0,0,1]);
    const x=unit(cross(y,z),[1,0,0]);
    return [o,x,cross(z,x),z];
  }
  const at=(B,x,y,z)=>[B[0][0]+x*B[1][0]+y*B[2][0]+z*B[3][0],
    B[0][1]+x*B[1][1]+y*B[2][1]+z*B[3][1],B[0][2]+x*B[1][2]+y*B[2][2]+z*B[3][2]];
  const local=(B,p)=>{const v=sub(p,B[0]);return [dot(v,B[1]),dot(v,B[2]),dot(v,B[3])];};
  function rotate(B,v){return [v[0]*B[1][0]+v[1]*B[2][0]+v[2]*B[3][0],
    v[0]*B[1][1]+v[1]*B[2][1]+v[2]*B[3][1],v[0]*B[1][2]+v[1]*B[2][2]+v[2]*B[3][2]];}
  function compose(B,o,pitch=0,yaw=0,roll=0){
    const q=axes(o,pitch,yaw,roll);
    return [at(B,...o),rotate(B,q[1]),rotate(B,q[2]),rotate(B,q[3])];
  }
  const pivot=(B,o)=>[o,B[1],B[2],B[3]];
  // 躯干缩放、脸宽、肩腰围度、袖摆、制服剪裁和围巾面料。
  const wear={
    cat:[1,2.29,1,1,'rover','clay'],dog:[1.043,2.38,1.037,1.02,'coach','rye'],
    rabbit:[.917,2.17,.887,.952,'herbs','briar'],arctichare:[.969,2.13,.91,.98,'snow','berry'],
    fox:[1.05,2.16,.943,1.033,'warden','sun'],arcticfox:[.977,2.25,.965,1,'snow','brume'],
    fennec:[.913,2.17,.922,.965,'dune','slate'],hamster:[.844,2.421,1.071,.931,'baker','clay'],
    penguin:[.938,2.116,1.165,.89,'sail','sun'],dragon:[1.056,2.34,1.095,1.018,'warden','berry'],
    frog:[.884,2.346,1.039,.967,'pond','reed'],chick:[.837,2.462,1.051,.911,'baker','mint'],
    duck:[.942,2.264,1.046,.972,'sail','brume'],pig:[.99,2.328,1.15,.966,'baker','wine'],
    capybara:[1.037,2.367,1.111,.995,'coach','reed'],hedgehog:[.909,2.219,1.036,.966,'herbs','sun'],
    turtle:[.925,2.291,1.111,.934,'pond','clay'],crab:[.878,2.364,1.079,1.056,'sail','rye'],
    octopus:[.912,2.208,1.058,1.093,'pond','mint'],lion:[1.094,2.425,1.133,1.047,'warden','wine'],
    tiger:[1.115,2.298,1.139,1.038,'coach','slate'],snowleopard:[1.051,2.297,1.014,1.058,'snow','briar'],
    polarbear:[1.117,2.31,1.182,1.019,'snow','clay'],brownbear:[1.105,2.328,1.212,1.016,'coach','sun'],
    zebra:[1.083,2.061,.991,1.082,'dune','mint'],antelope:[1.013,2.031,.933,1.048,'dune','rye'],
    hippo:[1.062,2.411,1.23,.979,'pond','slate'],cow:[1.048,2.352,1.12,.978,'baker','brume'],
    yak:[1.08,2.327,1.149,1.05,'snow','rye'],alpaca:[.982,2.082,.92,1.039,'herbs','clay'],
    deer:[.995,2.073,.932,1.053,'warden','reed'],sheep:[.928,2.389,1.087,.955,'herbs','berry'],
    camel:[1.087,2.104,.99,1.073,'dune','wine'],monkey:[.933,2.247,.973,1.133,'rover','reed'],
    parrot:[.946,2.218,.953,.97,'sail','wine'],meerkat:[.922,2.028,.872,1.034,'dune','clay'],
    seal:[.973,2.283,1.14,.917,'snow','mint'],seagull:[.932,2.096,.96,1.056,'sail','clay'],
    gardeneel:[.9,1.957,.839,1.081,'pond','brume'],albatross:[1.054,2.128,1.022,1.116,'sail','reed'],
    marmot:[.903,2.28,1.043,.925,'baker','sun'],bat:[.878,2.264,.909,1.117,'warden','brume'],
    porcupine:[.982,2.287,1.042,.965,'rover','sun'],otter:[.961,2.125,.947,1.058,'pond','rye'],
    shark:[1.069,2.206,1.083,1.074,'sail','berry']
  };
  const profiles=new WeakMap();
  function measure(p){
    const sp=p.d.species,style=wear[sp]||wear.cat,coat=p.d.coat;
    const seen=profiles.get(p),key=[p.pal?.base,p.pal?.light,p.pal?.dark,!!p.d.lop].join('|');
    if(seen&&seen.sp===sp&&seen.coat===coat&&seen.pal===p.pal&&seen.override===p.d.coatOverride&&seen.key===key&&seen.shiny===!!p.d.shiny)return seen;
    const [k,w0,breadth,sleeve,cut,tint]=style;
    const w=w0*(w0<2.42?1.061:1.029);
    const head=P.FOLK_FACES.fit(p,w);
    // 原始的大角或长耳缩在门框净空内，不能以缩短手臂或埋进地面解决。
    const s=min(k,7.86/(bind.neck+head.top));
    const q={sp,coat,cut,tint,key,beaked:head.kind==='bird',breadth,sleeve,scale:s,width:w*s,height:s*(bind.neck+head.top),
      eyes:s*(bind.neck+head.eye[2]),radius:s*(.425+.025*breadth),pal:p.pal,shiny:!!p.d.shiny,override:p.d.coatOverride};
    profiles.set(p,q);
    return q;
  }
  // 肢段只改变角度，长度恒定。足底采用反向约束，越过有效步幅后才开始下一步。
  function pair(start,target,dir,a,b){
    const v=sub(target,start),d=length(v),n=unit(v);
    const s=sat(d,abs(a-b)+.008,a+b-.002),t=(s*s+a*a-b*b)*.5/s;
    let side=add(dir,n,-dot(dir,n));
    if(length(side)<.0002)side=cross(n,abs(n[0])>.93?right:[1,0,0]);
    const joint=add(add(start,n,t),side,sqrt(max(0,a*a-t*t))/length(side));
    return {joint,end:add(start,n,s)};
  }
  const K=2.83/1.155;
  const bind={hip:2.394,neck:4.465,boot:.422,thigh:1.041,leg:1.034,upper:.801,lower:1.049,paw:.286};
  function headFrame(f,move){
    const g=f.rig,s=g.style.scale;
    const r=g.faceFit,B=axes(move.neck,move.pitch,move.turn,move.roll);
    const one=q=>at(B,...q);
    for(const name of ['eye','mouth','nose','chin','head','front'])f[name]=one(r[name]);
    f.eyes=r.eyes.map(one);
    f.neck=move.neck;
    f.headMove=move;
    f.top=r.top+move.neck[2];
    // 颈背从衣领里面接到颅底。低头时胸椎的终点不随脸颊翻到围巾外面。
    const lower=at(g.bones.chest,-.021,0,1.643);
    const upper=mul(one([.063*s,0,.328*s]),1/s);
    const collar=span(upper,lower,g.bones.chest[2]);
    g.bones.collar=[mix(lower,upper,.553),collar[1],collar[2],mul(collar[3],length(sub(upper,lower)))];
  }
  function stride(u){
    // 半个周期内靴底不滑，另一半抬脚、蹬离、落跟。
    const v=u-Math.floor(u);
    if(v<.5)return [1-4*v,0];
    const q=v*2-1;
    return [-1+2*smooth(q),sin(PI*q)**2];
  }
  // 相机朝向仍是头部的基准。脚先选最近的前进或倒退方向，髋跟走向，
  // 肩只跟其中一小部分。横移接倒退时沿旧的支撑脚转身，避免翻转整个身子。
  function turnLegs(g,swing){
    const old=g.plant[0]?.plan;
    if(old?.stamp===g.stamp)return old;
    let rest;
    const dt=min(.139,g.dt*max(1,g.stamp-(old?.stamp??g.stamp)));
    if(old&&swing<old.weight-.00001&&(!g.push||g.rate<.31)&&g.plant[1]){
      if(old.rest)rest={...old.rest,age:old.rest.age+dt};
      else{
        const [l,r]=g.plant;
        rest={face:old.face,first:l.load!==r.load?+l.load:+(l.fz<r.fz),age:dt,from:[l,r].map(a=>({x:a.x,y:a.y,yaw:a.yaw,z:a.fz,tilt:a.tilt}))};
      }
    }
    const last=old?.face||0,projection=g.dx*cos(last)+g.dy*sin(last);
    const sign=abs(g.dx)>.209?(g.dx<0?-1:1):projection<-.274?-1:projection>.274?1:old?.sign||1;
    const target=sat(atan2(sign*g.dy,sign*g.dx),-1.546,1.546);
    const speed=1-Math.exp(-dt*14.8),face=rest?rest.face*(1-smooth((rest.age-.118)/.158)):
      last+sat((target-last)*speed,-dt*7.5,dt*7.5)*smooth(swing/.569);
    // 落靴前看这一小步余下的动量。斜跑松开一边时，正在落下的脚要摆到新方向，
    // 否则下一个支撑点仍在身侧，惯性会把膝盖拉直，或把脚尖从地上拖过。
    const dtLead=g.push?min(4,.052/max(dt,.004)):0;
    const vx=g.vx+(g.vx-g.ax)*dtLead,vy=g.vy+(g.vy-g.ay)*dtLead;
    const angle=atan2(vy,vx)-g.yaw-atan2(g.dy,g.dx);
    const anticipate=g.push&&cos(angle)>.65?sat(atan2(sin(angle),cos(angle)),-.36,.36):0;
    const drive=g.dx*cos(face)+g.dy*sin(face);
    const start=(old?.drive??drive)*(old&&g.flipAt>old.stamp?-1:1);
    const push=start+(drive-start)*(1-Math.exp(-dt*14.4));
    return {face,aim:rest?face:sat(target+anticipate,-1.546,1.546),anticipate,sign,drive:push,weight:swing,rest,stamp:g.stamp,down:(old?.down||0)*Math.exp(-dt*9.64),
      reserveLimit:old?old.down+dt*(.549+1.088*g.run):Infinity,trend:dt,
      riseLimit:old?.height==null?Infinity:old.height+dt*(1.359+2.443*g.run)};
  }
  // 侧跑反打或松键时，先归位那只脚的直线路径可能被仍在承重的靴跟挡住。
  // 依据当下膝盖朝向让开靴尖，保留支撑脚在世界中的脚印。低帧可越过摆动中点，
  // 每次都用两只实际落点解，不能依赖前一帧刚好画到抬脚。
  function passBoots(plan,targets,move,s,size){
    const l=targets[0],r=targets[1],a=l.foot,b=r.foot;
    const x=b[0]-a[0],y=b[1]-a[1],u=cos(plan.face),v=sin(plan.face);
    const gap=y*u-x*v,along=abs(x*u+y*v);
    if(gap>1.57||along>1.675&&gap>.14)return;
    const width=.768*(1+(size-1)*.59);
    const slant=max(0,sin(l.yaw-plan.face))+max(0,sin(plan.face-r.yaw));
    const need=.147+(width+.441*slant-.147)*(1-smooth((along-.574)/1.101));
    if(gap>=need)return;
    const state=move.travel.plant;
    if(!state[0]||!state[1])return;
    const p=state[0].load===state[1].load?(l.lift+.022)/(l.lift+r.lift+.044):+state[1].load;
    const w=s/K,c=cos(move.yaw)*w,d=sin(move.yaw)*w;
    for(let i=0;i<2;i++){
      const h=(need-gap)*(i-p),f=targets[i].foot,shoe=state[i];
      f[0]-=v*h;f[1]+=u*h;
      shoe.x=move.origin[0]+c*f[0]-d*f[1];shoe.y=move.origin[1]+d*f[0]+c*f[1];
    }
  }
  function feet(f){
    const {rig:g,move,swing}=f;
    const {bones:B,style,theta,dir,seat,lie,air,step,effort}=g;
    const {scale:s,breadth:size}=style;
    const clock=f.t,targets=[],plan=move.stepPlan;
    // 卧床上大体型头角会占去更多空间。屈膝时两膝自然分开，给脚踝留出足长。
    const compact=lie&&move.rest?.quilt==='loom'?smooth((1.678-(1.982+lie*move.rest.slide)/s)/.411):0;
    for(let i=0;i<2;i++){
      const a=i?1:-1,phase=theta/T+i*.5;
      const [toe,up]=stride(phase),v=toe*step;
      const hip=at(B.pelvis,0,a*.36*size,0);
      const pend=sin(clock*2.89+a*.39),pace=f.move.swim?sin(clock*5.33+a*PI/2):0;
      let foot=[.035+v*dir[0],a*(.41*size+.063+(move.crouch?.046:0))+v*dir[1]*.53,
        up*(.386+.161*effort)*swing];
      let yaw=a*.101+swing*dir[1]*.121,angle=-.263*up*swing*toe,roll=0;
      if(move.travel&&!air){
        foot=[.035,a*(.41*size+.063+(move.crouch?.046:0)),0];
        if(plan?.rest)move.footing?.(foot,0);
        angle=P.GROUND_STEP.plant(move.travel,move,i,phase,s,foot,swing);
        yaw=move.bootYaw??a*.101;
      }
      if(air){
        foot=mix(foot,[a*.36-.31-.51*(i?1:0),a*.529,.214+.296*i+.108*pend],air);
        angle-=air*(.403+i*.319+.084*pend);
      }
      if(seat){
        const drop=min(move.rest?.front?.846:1.55,max(0,+move.seatZ||0)/s);
        const h=sat(drop/(move.rest?.front?.846:1.34)),sway=(i?.064:-.064)*pend*h;
        const rock=move.rest?.front&&move.rest.front>2?.081*pend:0;
        const target=[2.012-h*.706+sway+rock,a*.466*size,.034+.017*a-.83*drop];
        if(move.rest?.quilt==='loom')target[0]=min(1.618,1.817/s-.318);
        // 靠窗时稍收双腿，脚掌搭在凸窗内的坐垫上。
        if(move.rest?.toeRoom)target[0]=min(1.548,move.rest.toeRoom/s-.323);
        foot=mix(foot,target,seat);
        angle+=seat*(1.144-h*1.206+sway+rock);
      }
      if(move.vault){
        // 一前一后收脚越过缸沿，落回水中时两膝缓缓张开。
        foot[0]+=move.vault*(i?-.528:.158);
        foot[2]+=move.vault*(i?.627:.349);
        angle-=move.vault*(i?.627:.161);
      }
      if(move.swim){
        const k=move.stroke??1,brace=move.haul||0,kick=(1-brace)*pace;
        const plant=brace*4*k*(1-k);
        angle+=k*(-1.443+.116*kick-angle)+.523*plant;
        roll+=(a*.177-roll)*k;
        const reach=hip[0]-2.12+.128*kick+plant*(i?1.686:.746);
        const lift=hip[2]-.091+.321*kick-.657*brace;
        foot=mix(foot,[reach,a*.438*size,lift],k);
      }
      if(lie){
        const bed=move.rest?.quilt,loom=bed==='loom',nest=bed==='nest';
        // 固定床尾短，收脚屈膝。草窝的篓沿是弧形，脚尖要留出一圈余地。
        const toEdge=loom?1.982:nest?2.895:9;
        const room=bed?(toEdge+lie*move.rest.slide)/s:9;
        const at=min(2.261,room-.395+.128*compact);
        foot=mix(foot,[at,a*(nest?.438:.538)*size,.146],lie);
        if(bed)foot[0]=min(foot[0],at);
        angle+=(1.28-angle)*lie;
      }
      // 船板或山坡。先让脚尖适应当前这一步的坡度，再量实靴最低点，
      // 下坡的一只鞋不能借用另一只鞋或骨盆正下方的高度。
      const lift=foot[2];
      if(!plan?.rest)move.footing?.(foot,swing);
      targets.push({foot,hip,angle,yaw,roll,lift});
    }
    if(plan)passBoots(plan,targets,move,s,size);
    for(let i=0;i<2;i++){
      const {foot,hip,yaw,lift}=targets[i],a=i?1:-1,z0=bind.boot;
      let {angle,roll}=targets[i];
      const tread=move.tread?.(foot[0]*s,foot[1]*s);
      if(tread){
        angle+=Math.atan(tread.dx*cos(yaw)+tread.dy*sin(yaw));
        roll+=Math.atan(tread.dy*cos(yaw)-tread.dx*sin(yaw));
      }
      const axes0=axes(foot,angle,yaw,roll);
      const under=P.FOLK_BODY.sole(axes0,a*(1+(size-1)*.59),f);
      if(tread){
        const B=axes0.map(q=>[q[0],q[1],q[2]-q[0]*tread.dx-q[1]*tread.dy]);
        const bottom=P.FOLK_BODY.sole(B,a*(1+(size-1)*.59));
        const dock=tread.dock==null?-Infinity:tread.dock/s-under;
        foot[2]+=max(dock,tread.h/s-bottom);
      }else if(!air&&(!move.swim||move.haul)){
        const low=-seat*(1-lie)*(move.seatZ||0)/s;
        foot[2]=max(foot[2],low-under);
        if(lie>.001)foot[2]+=lie*(max(0,-under)-foot[2]);
      }
      const ankle=at(axes0,0,0,z0);
      if(plan){
        // 先比较两只实靴再放低骨盆。坡下那只脚不能因腿长不足被反解拉离地面。
        const length=bind.thigh+bind.leg-.016;
        const d2=(hip[0]-ankle[0])**2+(hip[1]-ankle[1])**2;
        const press=1-smooth(lift/.058);
        const need=hip[2]-ankle[2]-sqrt(max(.01,length*length-d2));
        const slope=tread?abs(tread.dx*move.travel.dx+tread.dy*move.travel.dy):0;
        const reserve=swing*(min(.511,slope)*1.343+.049+.036*move.travel.run)-(move.treadDrop||0);
        // 蹬离后的靴底可能掠过碎石。坡度只预留缓慢的压膝量，实际承重的腿仍即时够到地面。
        const falling=max(0,-(move.treadDrop||0));
        const limit=plan.reserveLimit+plan.trend*min(slope,falling)*29.3;
        plan.down=max(plan.down,min(.647+falling,max(need*press,min(limit,reserve))));
      }
      const target=targets[i];target.ankle=ankle;target.axes0=axes0;target.under=under;
    }
    if(plan){
      // 到站时屈膝量、步幅和坡脚余量会同时收起。以平滑承重面量回弹速度，
      // 限制向上蹿身，不妨碍真实抬阶，更不额外抬相机或挪动眼睛。
      const height=B.pelvis[0][2]*s+(move.travel.drop||0);
      plan.down=max(plan.down,min(.683,(height-plan.riseLimit)/s));
      plan.height=height-plan.down*s;
    }
    const down=plan?.down||0;
    if(down){
      // 胸、髋和背带共用一个原点。单独编组的布料也要跟着身体，不补镜头偏移。
      B.pelvis[0][2]-=down;
      for(const part of [B.bag,B.scarf,B.streamer])part[0][2]-=down;
    }
    const turn=plan?.face||0,ct=cos(turn),st=sin(turn);
    for(let i=0;i<2;i++){
      const {hip,ankle,axes0,under}=targets[i],a=i?1:-1,tag=i?'R':'L',z0=bind.boot;
      hip[2]-=down;
      const out=a*(.128+2.776*lie*compact);
      const bend=pair(hip,ankle,move.swim?[.218,a*.095,-1]:[ct-st*out,st+ct*out,.012+seat*1.218+lie*1.692],
        bind.thigh,bind.leg);
      const knee=bend.joint,heel=bend.end;
      B['thigh'+tag]=span(hip,knee,axes0[2]);
      B['leg'+tag]=span(knee,heel,axes0[2]);
      const target=pivot(axes0,add(heel,axes0[3],-z0));
      B['boot'+tag]=target;
      f.hips.push(mul(hip,s));f.knees.push(mul(knee,s));f.ankles.push(mul(heel,s));
      f.hind.push(mul(add(target[0],[0,0,under]),s));
    }
    f.bottom=min(f.hind[0][2],f.hind[1][2]);
  }
  // 掌宽方向始终从小指指向食指。虎口方向和受力方向来自实际器物，
  // 直柄顺轴环握，碗底、书页等接触面沿切平面展开。与镜头朝向无关。
  function gripFrame(h,side,forward,amount){
    if(!h?.normal||!(amount>0))return null;
    const wrap=h.type==='wrap'||h.type==='pinch';
    const normal=unit(h.normal),close=sat(h.close??.6);
    const project=(v,n)=>add(v,n,-dot(v,n));
    // 物体落台、换握时先松指，腕部可继续留在接力处。
    const ease=smooth((amount-.035)/.79)*sat(h.contact??1);
    if(wrap&&h.axis){
      const radial=unit(h.axis);
      const up=mul(cross(normal,radial),-side);
      return {normal,radial,up,type:h.type,close,ease,radius:h.radius,field:h.field,
        aim:unit(add(normal,forward,h.field?.43:.64))};
    }
    const guide=add([1,0,0],forward,.47);
    const along=unit(project(guide,normal),unit(project([0,-side,0],normal)));
    const radial=mul(cross(normal,along),side);
    return {normal,radial,along,type:h.type,field:h.field,tangent:h.tangent,curve:h.curve,close,ease,
      aim:unit(add(along,normal,.87))};
  }
  // 在腕掌长度不变的前提下调整腕向。肩至腕最远只能达到上臂和前臂的长度之和，
  // 快伸直时将转动限制在可达的角度内，不能为了碰到道具把袖口拉长。
  function wristAim(v,axis,dir,l,reach){
    const d=length(v),u=dot(dir,axis);
    const limit=sat((d*d+l*l-reach*reach)/(2*d*l),-1,1);
    if(u>=limit)return dir;
    const bend=unit(add(dir,axis,-u),unit(cross(axis,abs(axis[1])>.91?[0,0,1]:right)));
    return add(mul(axis,limit),bend,sqrt(max(0,1-limit*limit)));
  }
  function hand(f,i,target,amount){
    const g=f.rig,{bones:B,style}=g,{scale:s,sleeve:r,breadth:width}=style;
    const tag=i?'R':'L',sign=i?1:-1;
    const base=mul(f.shoulders[i],1/s);
    const a=bind.upper*r,b=bind.lower*r;
    const intent=target?mul(target,1/s):g.rest[i];
    // 肘窝朝向掌根。手扶近处物体时肘部先向外、再向下收住前臂。
    const carry=target?sat(amount):0;
    const high=smooth((intent[2]-base[2]+1.27)/1.26);
    const lap=g.seat*(1-g.lie)*(1-carry);
    // 旅途中肘部在腰带前稍微张开，让前臂从袖口斜落到膝头。
    const rail=!target&&f.move.rest?.windowSeat||0;
    // 手指抓实固定吊把后，肘窝可以向外抬，臂长仍由原骨架求解。
    const pole=f.holds?.[i]?.pole||rotate(B.chest,f.move.swim&&!target?[.987,sign*1.209,-.781]:
      [-.88+high*.497+.512*rail,sign*(.292+.247*carry+lap*.741+.431*rail),-.73-high*.734+lap*.538+.269*rail]);
    const k=pair(base,intent,pole,a,b),grip=k.end,l=bind.paw*r;
    let elbow=k.joint,forward=unit(sub(grip,elbow));
    const hold=gripFrame(f.holds?.[i],sign,forward,carry);
    if(hold?.ease){
      const v=sub(grip,base),d=unit(v);
      const axis=wristAim(v,d,unit(mix(forward,hold.aim,hold.ease)),l,a+b-l-.002);
      const neutral=forward,plane=sub(k.joint,base);
      // 以原来的肘平面为极向。不让翻掌时的腕关节向后折成锐角，剩余转角交给掌指。
      let good=0,high=1;
      for(let j=0;j<7;j++){
        const w=j?(good+high)*.5:1;
        const dir=j?unit(mix(neutral,axis,w)):axis;
        const wrist=add(grip,dir,-l),solution=pair(base,wrist,plane,a,b-l);
        if(dot(dir,sub(wrist,solution.joint))>=(b-l)*.447&&length(sub(wrist,solution.end))<.000001){
          forward=dir;
          elbow=solution.joint;
          if(!j)break;
          good=w;
        }else high=w;
      }
      (g.holds||=[null,null])[i]=hold;
    }
    const hand=add(grip,forward,-l),back=mul(forward,-1);
    const inner=[-.179*sign*carry,1,-sign*.079];
    const axisY=unit(rotate(B.chest,inner));
    const ox=unit(cross(axisY,back)),oy=cross(back,ox);
    let x=ox;
    if(hold?.ease){
            // 工具顺着掌侧滑入时腕心向内收，沿真实掌法线把拇指方向平行搬到腕面上。
      // 靠近入手的一帧，手臂和杆可能几乎平行。直接投影到腕面会退化为零，
      // 再到另一侧时反号，手在相邻两帧里瞬间翻面。
      let index=hold.radial;
      if(hold.field){
        const dir=hold.up?hold.normal:hold.along;
        const d=1+dot(dir,forward);
        if(d>.018)index=add(index,add(dir,forward),-dot(forward,index)/d);
      }
      let roll=atan2(dot(index,oy),dot(index,ox));
      if(hold.field){
        // 立掌小指贴内，抓杆时拇指从上方压入，不经过手背。
        if(roll< -2.51&&sign>0)roll+=T;
        if(roll> 2.51&&sign<0)roll-=T;
      }
      const twist=roll*hold.ease;
      x=add(mul(ox,cos(twist)),oy,sin(twist));
    }
    if(!target&&f.move.rest?.windowSeat){
      // 从垂手慢慢旋到掌心朝下。拇指朝膝内侧，转轴始终是前臂和掌根的连线。
      const index=mul(cross([0,0,1],forward),-sign);
      const angle=atan2(dot(index,oy),dot(index,ox))*.901*f.move.rest.windowSeat;
      x=add(mul(ox,cos(angle)),oy,sin(angle));
    }
    B['arm'+tag]=span(base,elbow,B.chest[2]);
    B['sleeve'+tag]=span(elbow,hand,axisY);
    B['paw'+tag]=[hand,x,cross(back,x),back];
    f.elbows[i]=mul(elbow,s);f.wrists[i]=mul(hand,s);f.fore[i]=mul(grip,s);
    g.focus[i]=carry*(f.holds?.[i]?.close??1);
  }
  // 手轮的枣木柄轴线朝向室内，虎口轻压轴头。把真实掌垫和手腕的长度留出来，
  // 再解肩肘腕两段。站位不足时让手停在能到达的位置，由控制层拒绝空握。
  function turnWheel(f,goal,axis,reach,grip,setting){
    const g=f.rig,B=g.bones,{scale:s,sleeve:r}=g.style;
    const a=bind.upper*r*s,b=(bind.lower-bind.paw)*r*s,l=bind.paw*r*s;
    const start=f.shoulders[0],face=.154+.176*s,drop=.164*s;
    const pad=add(goal,axis,-face);
    pad[2]-=drop;
    const pole=add([0,-.815,-.552],axis,-.816);
    let end,dir=axis;
    // 掌根跟随前臂弯曲，指腹仍围绕同一根轴，避免把腕子硬折到与手轮平行。
    for(let j=0;j<3;j++){
      end=add(pad,dir,-l);
      if(j<2){
        const joint=pair(start,end,pole,a,b).joint;
        dir=unit(mix(axis,unit(sub(end,joint)),.301));
      }
    }
    const guide=4*reach*(1-reach)*s;
    // 先在柄外张开爪尖，再顺轴推入。直接从垂手处连直线会让拇指横切木柄。
    const sweep=add(mix(f.wrists[0],end,reach),[.131*(1-reach),-.131,.028],guide);
    const lane=add(end,axis,dot(sub(sweep,end),axis)-.044*guide);
    const target=mix(sweep,lane,smooth((reach-.371)/.507));
    const bend=mix(unit(sub(f.elbows[0],start)),pole,reach);
    const solved=pair(start,target,bend,a,b);
    const forward=unit(sub(solved.end,solved.joint));
    const palm=unit(mix(forward,dir,smooth((reach-.246)/.754)));
    const side=rotate(B.chest,[0,1,.079*(1-reach)]);
    const back=mul(palm,-1),x=unit(cross(side,back)),y=cross(back,x);
    const base=mul(start,1/s),elbow=mul(solved.joint,1/s),wrist=mul(solved.end,1/s);
    B.armL=span(base,elbow,B.chest[2]);
    B.sleeveL=span(elbow,wrist,y);
    B.pawL=[wrist,x,y,back];
    f.elbows[0]=solved.joint;
    f.wrists[0]=solved.end;
    f.fore[0]=add(solved.end,palm,l);
    const hub=add(f.fore[0],axis,face);
    hub[2]+=drop;
    const gap=length(sub(hub,goal));
    g.crank={axis,reach,grip,spin:-1.02*setting,hub:mul(hub,1/s)};
    g.focus[0]=0;
    f.mesh=null;
    return {pad,hub,gap};
  }
  // 瞳孔先跟上握柄，俯首时颈椎稍往后收。用实际头位检查轮缘净空，再解手臂。
  function lookWheel(f,goal,reach){
    const s=f.rig.style.scale;
    const ray=sub(goal,f.eye);
    const yaw=Math.atan2(ray[1],max(.151,ray[0]));
    const pitch=Math.atan2(ray[2],max(.254,Math.hypot(ray[0],ray[1])));
    const old=f.headMove;
    const turn=old.turn+reach*(sat(yaw*.407,-.289,.233)-old.turn);
    // 热汤和干料入锅前微抬下巴，给高举的碟子留出视野。双眼仍落在锅内。
    const steam=f.move.cookSteam||0,pour=f.move.cookPour||0;
    const nod=old.pitch+reach*(sat(pitch*.339,-.298,.092)-old.pitch)+.134*steam+.089*pour;
    const tuck=.301*reach*smooth((.897-s)/.06)+.196*s*(f.move.wheelShift||0);
    const neck=add(old.neck,[.6*s*(sin(nod)-sin(old.pitch))-tuck-.121*s*steam-.05*s*pour,0,
      .6*s*(cos(old.pitch)-cos(nod))+.032*s*steam+.04*s*pour]);
    headFrame(f,{...old,neck,turn,pitch:nod,gaze:[
      old.gaze[0]+reach*(sat((yaw-turn)*1.7,-1,1)-old.gaze[0]),
      old.gaze[1]+reach*(sat((pitch-nod)*1.38,-1,1)-old.gaze[1])
    ]});
    f.face=null;
  }
  // 世界中的碟柄、木匙和锅耳是真实抓取目标。掌根与手腕保留原长度。
  function cookHands(f,targets,axes,t){
    const g=f.rig,B=g.bones,{scale:s,sleeve:r}=g.style;
    const a=bind.upper*r*s,b=(bind.lower-bind.paw)*r*s,l=bind.paw*r*s;
    // 滑轨快到头时才收拢趾尖。手腕先慢下，掌心落定后趾头才扣紧。
    const u=sat(t.load/.692),reach=u+u*u*(1-u);
    const result=[];
    for(let i=0;i<2;i++){
      const tag=i?'R':'L',side=i?1:-1,grip=i?t.r:t.l;
      const w=i&&t.releaseR?reach*(1-t.releaseR):reach;
      const kind=i?t.rightKind:t.leftKind,goal=targets[i],S=f.shoulders[i];
      // 先离柄，再随空手摆向锅耳。指尖松开的最后一瞬不应承担整个腕部的旋转。
      const pass=i?t.transferR:t.transferL,turn=smooth((pass-.026)/.948);
      const raw=axes[i],held=kind==='ear'?(i?t.local.utensil:t.local.dishAxis):raw;
      const ear=kind==='ear'?mul(raw,side):[0,side,0];
      const axis=unit(mix(held,ear,turn));
      // 轴记录器具的正向，radial 则始终朝食指侧。桨式横压杆从上方抓，拇指朝内。
      const radial=kind==='pump'?mul(axis,-side):axis;
      const guide=kind==='mug'?[1,-.42+.66*t.pass,-.168]:
        [1,side*.651,-.168+(i?t.local.pivot*(1-turn)*1.083:0)];
      const normal=unit(add(guide,axis,-dot(guide,axis)));
      // up 是主指指根所在的一侧。右手握竖杆时指根在杆右、拇指在杆左。
      const up=mul(cross(normal,radial),-side);
      // 码头 T 柄粗于厨具，搪瓷杯耳则更细。指垫和腕骨按同一根实测圆柱解算。
      const dr=t.radii?t.radii[i]-.062:0;
      const radius=.062+dr+.174*s;
      const bow=1-smooth((grip-.194)/.579);
      const pad=add(goal,normal,-radius-.295*s*bow);
      // 左手经过侧碟铜帽，右手经过匙架和锅耳，空手时的避让弧线各不相同。
      if(i){
        const clear=t.local.pivot*bow*(1-smooth((pass-.613)/.387));
        pad[0]-=.253*s*clear;
      }else{
        pad[0]-=.148*s*turn*(1-turn);
        pad[2]+=.058*s*t.local.park*bow;
      }
      // 立式摇柄的曲臂从袖下经过，右肘略向外抬，让开轮毂。
      const pole=i&&kind==='peg'?[-.749,1.09,-.165]:[-.749,.826*side,-.867];
      let end,dir=normal;
      for(let j=0;j<3;j++){
        end=add(pad,dir,-l);
        if(j<2){
          const joint=pair(S,end,pole,a,b).joint;
          dir=unit(mix(normal,unit(sub(end,joint)),0.497));
        }
      }
      const sweep=add(mix(f.wrists[i],end,w),i?[-.11,.028,.319]:[.013,-.116,.331],s*4*w*(1-w));
      const solve=pair(S,sweep,mix(unit(sub(f.elbows[i],S)),pole,w),a,b);
      const fore=unit(sub(solve.end,solve.joint)),finger=unit(mix(fore,dir,w));
      const back=mul(finger,-1),ox=unit(cross(rotate(B.chest,[0,1,-side*.079]),back));
      const oy=cross(back,ox);
      const twist=Math.atan2(dot(radial,oy),dot(radial,ox))*w;
      const x=add(mul(ox,cos(twist)),oy,sin(twist)),y=cross(back,x);
      const base=mul(S,1/s),elbow=mul(solve.joint,1/s),wrist=mul(solve.end,1/s);
      B['arm'+tag]=span(base,elbow,B.chest[2]);
      B['sleeve'+tag]=span(elbow,wrist,rotate(B.chest,[0,1,-side*.079]));B['paw'+tag]=[wrist,x,y,back];
      f.elbows[i]=solve.joint;f.wrists[i]=solve.end;f.fore[i]=add(solve.end,finger,l);
      const hub=add(f.fore[i],normal,radius);
      result.push({hub,axis,radial,normal,up,reach:w,grip,kind,dr,curl:smooth((grip-.702)/.298),gap:length(sub(goal,hub))});
      g.focus[i]=0;
    }
    g.cook=result;f.mesh=null;
    return result;
  }
  function reachHero(f,desired,raise){
    const move=f.move,p=move.mouthTarget;
    for(let i=0;i<2;i++){
      if(!desired?.[i])continue;
      hand(f,i,desired[i],f.contact?.[i]??max(.78,raise||0));
    }
    if(p&&move.mouthWeight){
      const g=f.rig,s=g.style.scale,w=move.mouthWeight;
      const v=sub(p,f.mouth);
      const peek=sat(-v[2]*.354*w/s,-.156,.183);
      headFrame(f,{...f.headMove,pitch:f.headMove.pitch-peek,talk:w*.343});
      const d=sub(p,f.mouth);
      headFrame(f,{...f.headMove,neck:add(f.neck,d,min(w,s*.148/max(length(d),1e-5)))});
    }
    f.mesh=null;f.face=null;
    return f;
  }
  // 按后脑、角或鬃毛自然枕下的截面求脊背倾角。角色实际第一次躺下时才计算。
  function repose(p,style,lie,lift=0){
    if(!lie)return 0;
    if(style.rest==null){
      const head=P.FOLK_FACES.pose(p,style.width,{sleep:true,pitch:1.381,roll:0,turn:0,t:0});
      // 角与长耳各自量一次至眼睛的后伸距离。只看床头板高度以内的截面。
      const points=head.headMesh.P;
      let rear=0;
      for(let j=0;j<points.length;j+=3){
        if(points[j+2]-head.bottom<1.406)rear=max(rear,head.eye[0]-points[j]);
      }
      style.rear=rear;
      style.eyeBack=head.eye[0];
      const support=-head.bottom/style.scale;
      const radius=bind.neck-bind.hip;
      style.restSupport=support+.037-.775-.057;
      const elevation=max(.022,style.restSupport);
      style.rest=Math.acos(sat(elevation/radius,.011,.581));
    }
    return lift?Math.acos(sat((style.restSupport+lift/style.scale)/(bind.neck-bind.hip),.011,.844)):style.rest;
  }
  function heroPose(p,h,move){
    const style=measure(p);
    const {scale:s,breadth:w,sleeve:r}=style;
    const t=move.t||0,anim=move.anim||'idle',air=move.airborne?1:0;
    const effort=sat((move.walk||0)-.749);
    const swing=sat(move.strength??(anim==='walk'||anim==='run'?1:0));
    const dir=move.dir||[1,0],step=swing*(.817+.202*effort);
    const theta=move.cycle??(move.d||0)*K*T/(s*3.632);
    const sway=sin(theta),breath=sin(t*2.867+.479),drift=cos(t*1.433+.671);
    const {swim,glide,airborne}=move;
    const stroke=move.stroke??(swim?1:0),haul=move.haul||0;
    // 上岸先把双手压在岸坡，收腿，重心跟着移到两脚上。游动时胸椎与髋部接近水平。
    const brace=haul*stroke,kneel=4*stroke*(1-stroke);
    const crouch=move.duck??(move.crouch?1:0),seat=move.seated??(+/sit|lie/.test(anim));
    const lie=move.reclined??(anim==='lie'?1:0),raise=move.raise||0;
    const gait=(1-stroke)*swing;
    const tr=move.travel,calm=tr?.calm;
    const side=tr?abs(tr.dy):0,eff=tr?.run||0;
    const rise=tr?.rise||0;
    const plan=move.stepPlan=tr&&!air?turnLegs(tr,swing):null,turnHips=plan?.face||0;
    // 离地时身体较高，两脚交替承重时髋部落下。膝、肩和眼位都从同一副骨架求解。
    const sink=tr?gait*(.155+.026*side+.047*eff+(calm?.012:.044+.043*eff)*cos(2*theta-.219-.504*eff)):
      .064*gait*cos(2*theta)+.059*swing;
    const drop=.689*crouch+.089*raise;
    const roll=(calm?.006:.017)*drift+(calm?.01:.037)*gait*sway+(move.cookRoll||0)
      -(tr&&!air?(tr.brake*.044+tr.spin*.031+tr.side*.025)*(calm?.18:1):0);
    let lean=-(.036+.128*effort)*gait-.273*crouch-(move.lean||0)-.013*breath
      +.06*seat-.19*Number(!!glide);
    if(tr){
      const drive=(tr.forward*(.047+.097*eff)+.077*tr.surge)*(calm?.42:1);
      lean+=(.036+.128*effort)*gait-drive-.112*rise;
    }
    lean+=(-1.285+.035*sin(t*3.642)-lean)*stroke-.147*brace;
    if(lie){
      const final=repose(p,style,lie,move.rest?.lift);
      if(move.rest?.quilt){
        const q=move.rest,room=q.quilt==='loom'?3.967:q.quilt==='nest'?3.205:8.892;
        // 肩膀绕髋向后靠。整个人只沿床垫滑向最终的枕位，头部走弧线。
        const pupil=style.eyeBack+s*(.057*cos(final)-(bind.neck-bind.hip)*sin(final));
        q.pillow=min(q.pillow,(room-style.rear)/K);
        q.slide=q.pillow*K+pupil;
      }
      lean+=(final-lean)*lie;
    }
    const bob=(1-stroke)*(-.004+.014*breath-sink-drop-(move.treadDrop||0)-rise*(calm?.091:.261))
      +stroke*.058*sin(t*3.642)-.686*brace-.712*kneel;
    const hip=[-.079*gait-.203*crouch+(tr?.041*tr.surge:0),(-.098*gait*sway+.021*drift)*(1-seat)*(calm?.23:1),
      bind.hip+bob+seat*(.643-bind.hip-bob)+lie*.132];
    if(move.loadSlide)hip[0]+=move.loadSlide;
    if(move.wheelShift){
      hip[0]+=move.wheelShift*cos(move.wheelYaw);
      hip[1]+=move.wheelShift*sin(move.wheelYaw);
    }
    hip[0]+=(-1.681-hip[0])*stroke-.189*brace;
    const hipTwist=.093*gait*cos(theta)*(plan?.drive??dir[0])+(tr?.067*tr.side-.042*tr.spin:0);
    const B={};
    B.pelvis=axes(hip,lean*.673+lie*.311,hipTwist+.792*turnHips,roll);
    B.chest=axes(hip,lean,-hipTwist*.812+.227*turnHips,roll*.734);
    B.harness=axes(hip,lean*.91,-.037*gait*cos(theta)+.219*turnHips,roll*.717);
    B.bag=compose(B.harness,[.272,.775*w,2.855-bind.hip],-.064-.073*gait*sin(theta),.897,
      .032*sin(t*3.251)+.126*gait*cos(theta)+seat*.278);
    // 靠背前，围巾从肩侧落下，翻折的下半段垂在手肘外面。
    const collar=move.rest?.collar?seat*(1-lie):0,rim=move.rimFold||0;
    // 对近壁的风巾先卸去迎风抬角，再顺背垂下。外侧保留飘动，不向肩外横甩。
    B.scarf=compose(B.chest,[-.448,-.391*w,4.453-bind.hip],-.096-.104*drift-.52*gait-.198*Number(!!airborne)+(.206+.463*gait)*rim,
      .266+.37*gait+.111*breath+.621*collar,.14*sin(4.128*t));
    B.streamer=compose(B.scarf,[-.81,-.081,-.401],-.091-.193*sin(t*3.797-gait)-.518*collar+.151*rim,.227*breath+.324*collar,.209*drift);
    const faceFit=P.FOLK_FACES.fit(p,style.width);
    const rig={style,bones:B,theta,dir,seat,lie,air,step,effort,faceFit,rest:[],focus:[0,0]};
    const reach=(bind.upper+bind.lower)*r*s,inner=(bind.lower-bind.upper+.008)*r*s;
    const f={p,rig,move,t,anim,swing,yaw:move.yaw||0,origin:move.origin.slice(),height:style.height,raise,
      shoulders:[],hips:[],elbows:[],wrists:[],fore:[],hind:[],ankles:[],knees:[],
      reach:[reach,reach],minReach:[inner,inner],gripKind:'paw',humanoid:true};
    if(plan)feet(f);
    const taste=move.taste||0;
    const bench=move.bench||0;
    const reachForward=taste*(style.beaked?.167:.119)+.194*bench;
    const tuck=taste*(style.beaked?.134:.079);
    const neck=mul(at(B.chest,.057-tuck-.178*bench,0,bind.neck-bind.hip-.072*taste),s);
    const tail=mul(at(B.pelvis,-.461,0,.137),s);
    const turn=(.023*drift-.041*cos(theta)*gait+(move.lookAside||0))*(1-lie);
    const blink=(t+(p.d.seed||0)*.013)%4.79;
    let pitch=(move.pitch||0)*.672+.013*breath-.278*stroke-taste*(style.beaked?.315:.063);
    pitch+=(1.381-pitch)*lie;
    // 围绕枕骨下方转动。低头时颈根在原位，口鼻不会随着整颗头向前平移一截。
    const hinge=(.303+.424*bench)*s*(1-lie);
    neck[0]+=hinge*sin(pitch);
    neck[2]+=hinge*(1-cos(pitch));
    // 抱根蹲身，流苏外侧的长尾稍向后伸，给巾尾留出自然摆幅。硬尾翎保留原本的支撑角。
    const balance=style.cut==='rover'&&style.sp!=='porcupine'?move.reedBalance||0:0;
    headFrame(f,{neck,turn,pitch,roll:(.019*drift-.012*gait*sway)*(1-lie),t,
      blink:max(move.wipe||0,p.blinking>0?1:blink<.184?sin(PI*blink/.184)**2:0),gaze:[sat(turn*4,-1,1),sat((move.pitch||0)*.812,-1,1)],
      // 双脚可以垂到凳前，盘在臀侧的尾巴仍由坐垫托住。
      tail,seat,lie,duvet:move.rest?.quilt==='loom',roomFold:move.roomFold,rimFold:move.rimFold,rocker:move.rest?.rocker,backed:move.rest?.collar,chairArms:move.rest?.chairArms,floor:move.rest?.tailOnPad?0:-(move.seatZ||0)*seat,tailSwing:.83+.449*gait,tailYaw:-.387+.098*breath,
      crouch,tailPitch:stroke*.417+.375*crouch-.337*balance,sleep:lie>.731,swim});
    if(lie&&move.rest?.quilt){
      const q=move.rest;
      q.slide+=smooth((lie-.785)/.215)*(q.pillow*K+f.eye[0]-q.slide)-.092*sin(PI*lie);
    }
    if(!plan)feet(f);
    for(let i=0;i<2;i++){
      const a=i?1:-1;
      const roundShoulder=(move.rest?.windowSeat||0)*sat((.418-f.knees[i][2]/s)/.219+(.981-r)*5);
      const base=at(B.chest,.021+reachForward+.168*roundShoulder,a*(.676*w+.043*roundShoulder),4.019-bind.hip+.032*taste-.046*roundShoulder);
      f.shoulders.push(mul(base,s));
      // 侧身经过台沿时收袖，步幅仍然跟随双脚的实际里程。
      const tuck=move.tuck||0;
      const stride=a*cos(theta-(tr?.155:0))*gait*(1-.765*raise)*(1-.767*tuck)*
        (plan?(1+.211*eff)*plan.drive:1);
      let x=(i?.409:.187)+.656*stride+.036*a*drift+.417*raise-.075*tuck;
      let z=-1.572+.191*stride*stride+.271*raise+.011*a*breath;
      let y=.384+(i?.135:0)+.043*w+.013*drift+.066*gait;
      if(tr&&!raise&&!air){
        x-=.111*tr.surge-.089*rise;
        z+=(.263+.168*stride)*eff*gait+.216*rise;
        y+=.069*abs(tr.brake)+.12*rise+.117*side*gait;
      }
      if(seat){
        // 短背心没有铺在腿上的厚衣摆，空手休息时腕背要顺着膝盖向下落。
        const idle=move.rest?.lap?(1-smooth(lie/.354)):0;
        const long=sat((r-.969)/.135);
        const thin=idle*(move.indoorWear==='night'?1.579+.174*sat((1.037-r)/.13)+.106*sat((.992-w)/.121):
          style.cut==='pond'?(move.rest?.front?1+.407*long:1.404):
          style.cut==='sail'?.147+.439*long:0);
        x=x*(1-seat)+(1.231-.126*thin)*seat;
        // 膝盖随椅高升降。空手放在膝头上方，前臂搭在衣摆外侧。
        const knee=local(B.chest,mul(f.knees[i],1/s));
        const zHand=sat((knee[2]+.777-(4.019-bind.hip))/r,-1.058,-.176)-.151*thin;
        z=z*(1-seat)+zHand*seat;
        y= y*(1-seat)-.132*seat;
        if(move.rest?.windowSeat){
          // 旅行衣摆随膝盖折起，厚围裙、短外套和贴身的涉水裤不能用同一高度。
          // 前臂的伸展余量留给肘窝。两侧袖口略微错开，不压穿交叠的前襟。
          const u=move.rest.windowSeat,cut=style.cut,k=f.knees[i][2]/s,h=max(-.18,k-.425);
          const rise=cut==='dune'?.522:cut==='pond'||cut==='coach'?.272:
            cut==='baker'?.246:cut==='herbs'?.572:.422;
          const hem=cut==='pond'?.556:cut==='baker'?.797:cut==='coach'?.611:cut==='sail'?.744:
            cut==='dune'?(a===1?.758:.829):cut==='herbs'?.699:cut==='snow'?.685:cut==='warden'?.689:.647;
          const cuff=cut==='baker'?.029*sat((.235-k)/.17)*(.492-a)-.025*sat((k-.08)/.16)*sat((.423-k)/.18):
            cut==='pond'?.019*sat((r-1.04)/.05)*sat((w-.94)/.11)-(.042+.008*a)*sat((.291-k)/.083):0;
          // 浅凳让膝盖抬得更高，穿涉水裤的短袖从宽裤腰外缘落下。
          const loose=cut==='pond'&&move.rest.toeRoom==null ? .08*sat((.986-r)/.061) : 0;
          const palm=.644*knee[2]+hem+rise*h+.211*(w-1)+cuff+.657*loose-.023-.014*a-(4.019-bind.hip)+
            (cut==='pond'?.096:.057)*roundShoulder;
          const radial=a*knee[1]-.617*w-.023*roundShoulder+loose;
          const reach=sqrt(max(1.014,(1.802*r)**2-palm*palm-radial*radial));
          x+=((min(reach,max(1.182,knee[0]+.119)-.161*roundShoulder-.39*loose)+.011*a)/r-x)*u;
          y+=(radial-y)*u;
          z+=(palm/r-z)*u;
        }
        const tucked=!!move.rest?.quilt;
        const relax=tucked?smooth((lie-.36)/.6):0;
        x+=((tucked?1.044-.444*relax:.719)+.033*a-x)*lie;
        z+=((tucked?-.977:-1.026)-.11*a-z)*lie;
        // 揭被的一瞬手指先从下方勾住布边，落肩后再让肘部回到床面。
        if(move.rest?.quilt==='loom')z+=.214*smooth(lie/.052)*(1-smooth((lie-.086)/.172));
        y+=((tucked?-.108-.245*relax:-.421)-y)*lie;
      }
      if(swim){
        // 胸骨随身体一起转入水面。局部 X 朝腹侧，Z 朝头顶。
        // 从胸前伸掌，向外划开，贴着身侧压水，肘收回后在胸前合掌。
        const q=t*3.853+a*.114,reach=cos(q),sweep=sin(q);
        const swimX=.813-.211*reach+.147*max(0,sweep)**2;
        const swimZ=.298+1.141*reach-.169*sweep,swimY=.316+.871*max(0,sweep)**2-.449*max(0,-sweep)**2;
        x+=(swimX-x)*stroke+(1.486-swimX)*brace;
        z+=(swimZ-z)*stroke+(.314-swimZ)*brace;
        y+=(swimY-y)*stroke+(.287-swimY)*brace;
      }else if(glide){
        x=.62+.083*breath;z=.471+.168*drift;y=1.452;
      }else if(airborne){
        x=.417+.389*a;z=-.653+.491*a;y=1.07;
      }
      rig.rest[i]=add(base,rotate(B.chest,[r*x,a*y,z*r]));
      hand(f,i,null,0);
    }
    f.swimDepth=f.eye[2]-f.bottom;
    return f;
  }
  const math={add,mul,sub,mix,dot,length,unit,cross,at,axes,compose,rotate,pivot,span,local,sat,smooth};
  P.FOLK_RIG={heroPose,measure,reachHero,lookWheel,turnWheel,cookHands,math,bind,wear};
})();
