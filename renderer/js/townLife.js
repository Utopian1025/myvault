// 维洛拉港与腹地共用一张户籍、一份仓账。只读它们决定居民在哪里、做什么。
// 财货变化只能经 METRO 的事务入口；摄影、门窗预览、看地图均不能凭空养活居民。
(function(){
  'use strict';
  const P=window.PP,V=P.VELLORA,Q=P.QUARTER,C=P.COVE;
  const {sin,cos,atan2,PI,hypot,max,min,abs,floor,sqrt}=Math;
  const mNow=()=>P.G?.save?.econ?.metro;
  const nativeHours=t=>{const d=new Date(t);return d.getHours()*3600+d.getMinutes()*60+d.getSeconds()+d.getMilliseconds()*.001;};
  const first=7550;
  const list=V.roster.slice(9).map((person,i)=>({...person,pk:first+i,nm:person.person,worker:true,base:Q.find(person.home)}));
  const byId=Object.fromEntries(list.map(a=>[a.id,a]));
  const clamp=v=>min(1,max(0,v)),smoother=v=>{const x=clamp(v);return x*x*(3-2*x);};
  const {posts,district,cityWork,quays}=P.CRAFTYARDS;
  const gate=[24,43.5];
  // 靠近门的护林人守在劈柴一侧，窑后的工人看着风道。交班也沿用同一条进出线。
  // 烧炭人看火，护林人在入口一侧整理待劈的木头。两位都给来取炭的人留出窑口。
  const kilnOffset=p=>p.world==='forest'?(p.id==='coppice'?1.244:-1.133):0;
  const stationWidth=p=>p.world==='forest'?(p.id==='coppice'?1.635:1.521):1.206;
  function jobPoint(p,x=0){
    const local=cityWork[p.id];
    if(local)return [local[0]+cos(local[5])*x,local[1]+sin(local[5])*x,local[2]];
    if(p.world!=='metro'){
      const post=district(p.world);
      const [u,v]=post.uv((post.ids.indexOf(p.id)===0?1:-1)*stationWidth(p),x-.044+kilnOffset(p));
      if(p.world==='forest')return [u,v,p.id==='coppice'?-.662:2.132];
      return [u,v,post.yaw+PI+(post.ids.indexOf(p.id)===1?-1:1)*1.28];
    }
    const s=p.base,[u,v]=s.interior(1.99,(p.id==='glazier'?.191:.061)+x,0),[a,b]=s.interior(.18,-1.226,0);
    return [u,v,atan2(b-v,a-u)];
  }
  const stop=p=>p.world!=='metro'?gate:jobPoint(p).slice(0,2);
  function point(p) {
    const [u,v,yaw]=jobPoint(p);
    let stand;
    if(p.world!=='metro')stand=district(p.world).stand;
    else if(cityWork[p.id])stand=cityWork[p.id].slice(3,5);
    else stand=p.base.stand;
    return {...p,z:P.DEST.walkZ(p.world,u,v),u,v,yaw:atan2(v-stand[1],u-stand[0]),stand,face:yaw};
  }
  function heated(s){
    const m=mNow(),data=m?.port?.homes?.[s.id];
    if(!data)return true;
    return data.fuel>0||m.pool.power>0&&s.id==='stone';
  }

  const dist=(a,b)=>hypot(b[0]-a[0],b[1]-a[1]);
  const junctions=new Map();
  function node(pair){
    const key=pair.map(v=>v.toFixed(3)).join(',');
    if(!junctions.has(key))junctions.set(key,{xy:pair,e:[]});
    return junctions.get(key);
  }
  function ensureGraph(){
    if(junctions.size)return;
  for(const lane of C.lanes)for(let i=1;i<lane.length;i++){
    const a=node(lane[i-1]),b=node(lane[i]);
    const w=hypot(dist(a.xy,b.xy),.409*(C.walkZ(...a.xy)-C.walkZ(...b.xy)));
    a.e.push([b,w]);b.e.push([a,w]);
  }
  }
  const nearest=p=>{
    ensureGraph();
    let d=Infinity,n=null;
    for(const q of junctions.values()){
      const g=dist(q.xy,p);if(g<d){d=g;n=q;}
    }
    return n;
  };
  // 只在路网的交点换路，按真实坡长算步时。不会从海湾、窗户或磨坊水槽截弯。
  function along(a,b){
    const start=nearest(a),target=nearest(b),prev=new Map(),seen=new Set(),cost=new Map([[start,0]]);
    while(true){
      let d=Infinity,n=null;
      for(const [p,g] of cost)if(g<d&&!seen.has(p)){n=p;d=g;}
      if(!n)return [];
      if(n===target)break;
      seen.add(n);
      for(const [p,w] of n.e)if(d+w<(cost.get(p)??Infinity)){
        prev.set(p,n);cost.set(p,d+w);
      }
    }
    const path=[];
    for(let p=target;p;p=prev.get(p))path.unshift(p.xy);
    return path;
  }
  const trailCache=new Map();
  function trail(p){
    if(trailCache.has(p.id))return trailCache.get(p.id);
    const start=p.base.door,dest=stop(p),pace=.982+(p.pk*333%41)*.004;
    const via=p.world!=='metro'||cityWork[p.id]?along(p.base.outside,dest):[];
    const steps=[],coords=[start,...via,dest];
    let total=0;
    for(let j=1;j<coords.length;j++){
      const [x,y]=coords[j-1],[X,Y]=coords[j],a=X-x,b=Y-y;
      const d=hypot(a,b);
      if(d<.011)continue;
      const z=C.walkZ(x,y),Z=C.walkZ(X,Y),dt=hypot(d,.404*(Z-z))/pace;
      steps.push({x,y,a,b,yaw:atan2(b,a),from:total,dt});
      total+=dt;
    }
    const route={coords,steps,total,pace};
    trailCache.set(p.id,route);
    return route;
  }
  function atStep(p,r,t,back){
    const age=back?r.total-t:t;
    const k=max(0,r.steps.findLastIndex(a=>a.from<=age));
    const {x,y,a,b,from,dt,yaw}=r.steps[k],u=clamp((age-from)/dt);
    let heading=yaw;
    const turn=i=>atan2(sin(i.yaw-yaw),cos(i.yaw-yaw));
    if(k>0)heading+=turn(r.steps[k-1])*.5*(1-smoother((age-from)/.234));
    if(k+1<r.steps.length)heading+=turn(r.steps[k+1])*.5*(1-smoother((from+dt-age)/.234));
    const step=smoother(min(t,r.total-t)/.35);
    return {u:x+a*u,v:y+b*u,yaw:heading+(back?PI:0),step,pace:r.pace,carry:back,busy:false,walking:true};
  }
  // 带餐具、空筐回镇；不同时段不会在两地画出同一个人。
  function commute(p,world,clock){
    const r=trail(p),begin=p.start*3600,end=p.end*3600;
    const gap=p.world==='metro'?0:17+(p.pk%5)*2.55;
    const leaving=clock-begin+gap+r.total,arriving=clock-end-gap;
    if(world==='metro'&&leaving>=0&&leaving<r.total)return atStep(p,r,leaving,false);
    if(world==='metro'&&arriving>=0&&arriving<r.total)return atStep(p,r,arriving,true);
    if(p.world!=='metro'&&p.world===world){
      if(clock>=begin-gap&&clock<begin||clock>=end&&clock<=end+gap){
        // 绕工作台外侧，从田埂短行到交班位置。远途越过城门的时间单独保留。
        const back=clock>=end,post=district(world);
        const sign=post.ids[1]===p.id?-1:1,len=1.91,elapsed=back?clock-end:begin-clock;
        if(elapsed>len)return null;
        const [x,y]=post.uv(sign*stationWidth(p),elapsed-.044+kilnOffset(p));
        return {u:x,v:y,yaw:post.yaw+(back?PI:0),step:smoother(elapsed*2.27),pace:.98,carry:back,busy:false,walking:true};
      }
    }
    return null;
  }

  const cache=new Map(),visits=new Map(),greetings=new Map();
  const inTown=()=>P.isle?.dest?.()||'';
  function awake(p,world,sec,t,m){
    const scheduled=sec>=p.start*3600&&sec<p.end*3600;
    const w=m?.port?P.METRO?.ecology?.worker(m,p.id):null;
    if(w?.paused)return null;
    if(!scheduled){
      if(sec<(p.start-1)*3600||sec>(p.end+1)*3600)return null;
      return commute(p,world,sec);
    }
    if(world!==p.world)return null;
    // 一次交班内的动作节律，货源不足时会停手，玩家靠近时抬头。
    const beat=t*.639+p.pk*2.438,r=sin(beat*.259)*sin(beat*.613);
    let stride=.257,amp=.148;
    if(!cityWork[p.id]&&p.world==='metro'){stride=.118;amp=.058;}
    if(p.id==='boatwright'||p.id==='miller'||p.id==='netter')stride=.103;
    const [u,v,yaw]=jobPoint(p,r*stride);
    const doing=w?.active===true&&w.duty;
    return {u,v,yaw:yaw+amp*sin(beat*.417),step:.022*abs(cos(beat)),pace:0,working:doing&&sin(beat*.478)>-.792,
      busy:doing,status:w,quiet:!doing};
  }
  // 让行位按实际器具、直墙和堤边的净空逐站量取。方位每格为半圈的 1/16，
  // 小镇居民从自己的工位迈出去，前后不能踩进水、炉膛或相邻的桌子。
  const aisles={
    netter:[7,9,12,16,18,20],boatwright:[7,10,12,21,23,26],spring:[0,4,7,15,28],
    miller:[2,24,28,31],builder:[2,7,11,15,20],potter:[2,6,9,12,19,21,24],
    glazier:[3,6,9,11,23,26],ringer:[9,12,16,26],cook:[5,7,10,12,23,27]
  };
  const spaces=new Map(),passing=new Map();
  function shelter(p){
    if(spaces.has(p.id))return spaces.get(p.id);
    const [x,y]=jobPoint(p),pairs=[];
    for(const k of aisles[p.id]){
      const a=PI*k/16;
      // 灶房朝炉台的一侧留出一只鞋长，不让后脚踩上炭床。
      const reach=p.id==='glazier'&&k>16?1.391:p.id==='potter'&&k>16?1.45:!cityWork[p.id]&&k>16?1.324:1.588;
      for(const r of [.321,.723,1.141,reach])pairs.push([x+r*cos(a),y+r*sin(a)]);
    }
    const space={x,y,pairs};
    spaces.set(p.id,space);
    return space;
  }
  // 先判断来路。客人迎面走来时，沿过道横移比等到脚下才往后退更自然。
  // 过门、传送和近景重建只看当前落点，不沿旧坐标推算下一步。
  function giveRoom(p,s,t,guest,eyes,d){
    if(s.walking||!guest||d>6.68||!aisles[p.id]){
      passing.delete(p.id);return;
    }
    let a=passing.get(p.id);
    if(a){
      const dt=t-a.t;
      if(dt<0||dt>.529||hypot(guest.u-a.x,guest.v-a.y)>.357+dt*17)a=null;
    }
    const {x,y,pairs}=shelter(p),dt=a?min(.163,t-a.t):0;
    const move=a?hypot(guest.u-a.x,guest.v-a.y):0;
    const pace=dt>.0001?move/dt:0;
    let lead=pace>.55?min(5.381,pace*.451):0;
    const dx=lead?(guest.u-a.x)/move:0,dy=lead?(guest.v-a.y)/move:0;
    // 首次预判就看过完街后的落点，避免在玩家离得最近时才发现刚让出的地方也在他的去路上。
    if(lead){
      const f=(x-guest.u)*dx+(y-guest.v)*dy;
      if(f>=0&&f<=lead+.625)lead=max(lead,f+1.82);
    }
    const path=(u,v)=>{
      const w=u-guest.u,h=v-guest.v,k=max(0,min(lead,w*dx+h*dy));
      return hypot(w-k*dx,h-k*dy);
    };
    const near=path(x,y);
    const same=near<1.975&&(cityWork[p.id]?!Q.within(guest.u,guest.v)&&!P.METRO3D.room(guest.u,guest.v):Q.within(guest.u,guest.v)===p.base);
    const u=a?.u??s.u,v=a?.v??s.v;
    let goalX=s.u,goalY=s.v;
    if(same){
      const use=eyes&&hypot(eyes[0]-guest.u,eyes[1]-guest.v)<1.327;
      const penalty=(a,b)=>{
        const lane=path(a,b);
        const side=lead&&near<1.193&&hypot(x-guest.u,y-guest.v)>.015?
          28.7*max(0,(x-a)*dx+(y-b)*dy-.064)**2:0;
        // 不只判断终点。若该步要先横穿客人的前路，选另一侧。
        const duration=hypot(a-u,b-v)/5.217;
        const du=a-u-duration*pace*dx,dv=b-v-duration*pace*dy;
        const rx=u-guest.u,ry=v-guest.v;
        const phase=clamp(-(rx*du+ry*dv)/(du*du+dv*dv||1));
        const separation=hypot(rx+phase*du,ry+phase*dv);
        const sight=use?hypot(eyes[0]-a,eyes[1]-b):1.51;
        // 来到眼前时按主角与实际眼点的连线让出视野。保持可交谈的一步距离，
        // 避免在泉下抬头或贴近柜台时被一顶帽子盖住半个画面。
        let screen=0;
        if(use&&!lead&&cityWork[p.id]&&near<1.478&&sight<1.856){
          const ex=eyes[0]-guest.u,ey=eyes[1]-guest.v,dl=hypot(ex,ey);
          if(dl>.178){
            const forward=(ex*(a-eyes[0])+ey*(b-eyes[1]))/(dl*(sight||1));
            screen=15.7*max(0,forward-.367)**2;
          }
        }
        return screen+side+107*max(0,1.297-separation)**2+31*max(0,1.591-lane)**2+25*max(0,1.318-sight)**2+
          .663*((a-x)**2+(b-y)**2)+.536*((a-u)**2+(b-v)**2);
      };
      let best=penalty(s.u,s.v);
      for(const [a,b] of pairs){
        const cost=penalty(a,b);
        if(cost>=best)continue;
        best=cost;goalX=a;goalY=b;
      }
    }
    // 已经让开时守住这块石板，身后有工作台，不追着经过的人左右来回跑。
    if(a?.moving&&same&&hypot(a.u-guest.u,a.v-guest.v)>1.487&&hypot(a.u-x,a.v-y)>1.137){
      if(path(a.u,a.v)>.814||near<.936&&hypot(x-guest.u,y-guest.v)<1.254){goalX=a.u;goalY=a.v;}
    }
    // 来客回身离开时，身旁已有安全距离就稍待。别追着对方在炉前折返，再横穿客人的退路。
    if(a?.moving&&same&&lead&&(guest.u-x)*dx+(guest.v-y)*dy>0&&path(a.u,a.v)>1.148){
      goalX=a.u;goalY=a.v;
    }
    const len=hypot(goalX-u,goalY-v),urgent=same&&near<1.476;
    const step=a?min(len,dt*(urgent?5.217:2.036)):len;
    const k=step/(len||1);
    const n=passing.get(p.id)||{};
    const x1=u+(goalX-u)*k,y1=v+(goalY-v)*k;
    if(same&&(goalX!==s.u||goalY!==s.v)||a?.moving){
      const motion=hypot(x1-s.u,y1-s.v)>.008;
      if(motion||a?.moving){
        s.u=x1;s.v=y1;
        const up=dt>.001?min(1,step/(dt*2.177)):0;
        const weight=a?max(up,(a.weight||0)-dt*5.537):0;
        const angle=step>.001?atan2(y1-v,x1-u):a?.angle||0;
        const phase=(a?.phase||0)+(a?step:0)*PI/.451;
        s.sidestep={angle,phase,weight};
        s.working=false;
        n.angle=angle;n.phase=phase;n.weight=weight;
        n.moving=motion||weight>.002;
      }else n.moving=false;
    }else n.moving=false;
    n.t=t;n.x=guest.u;n.y=guest.v;n.u=s.u;n.v=s.v;
    passing.set(p.id,n);
  }
  // 许多人面对水嘴或柜台，原本只转头，会让走到身旁的来客一直对着后脑。
  // 短暂经过时居民仍做手里的事。只有在同侧站定，才按目标方位逐只小步换脚。
  // 状态限于当前镜头内的动作，不写入世界时钟、库存和存档。
  const meetings=new Map(),arc=a=>atan2(sin(a),cos(a));
  function receive(p,s,t,guest,eyes,d){
    if(!guest)return;
    let g=meetings.get(p.id);
    const gone=s.walking||d>18&&hypot(guest.u-s.u,guest.v-s.v)>18;
    if(gone||g&&(t<g.t||t-g.t>3.15)){
      if(g)meetings.delete(p.id);
      if(gone)return;
      g=null;
    }
    // 隔墙遇到住户，不让屋里的人对着墙外点头。工场的客人留在街边。
    const same=d<3.821&&(cityWork[p.id]?!Q.within(guest.u,guest.v)&&!P.METRO3D.room(guest.u,guest.v):Q.within(guest.u,guest.v)===p.base);
    if(!same&&!g)return;
    if(!g){
      g={t,x:guest.u,y:guest.v,u:s.u,v:s.v,yaw:s.yaw,feet:[0,0],lead:null,
        still:0,clock:0,weight:0,gaze:0,input:0,eye:null};
      meetings.set(p.id,g);
    }
    if(s.sidestep){g.u=s.u;g.v=s.v;}
    if(!g.weight&&!g.step){g.u=s.u;g.v=s.v;g.yaw=s.yaw;}
    const dt=min(.138,t-g.t);
    const moved=hypot(guest.u-g.x,guest.v-g.y)>.0016+.273*dt;
    g.x=guest.u;g.y=guest.v;g.t=t;g.clock+=dt;
    g.still=same&&!moved?g.still+dt:0;
    const wait=smoother((g.still-.099)/.193),follow=same?smoother((3.816-d)*1.073):0;
    const gaze=follow*wait;
    g.gaze+=min(5.212*dt,max(-3.774*dt,gaze-g.gaze));
    // 跨街快走或换景后，第一帧的主角骨架仍可能在上个地点。此时先看站位，下一帧过渡。
    const eyesValid=eyes&&Number.isFinite(eyes[0]+eyes[1]+eyes[2])&&hypot(eyes[0]-guest.u,eyes[1]-guest.v)<1.492;
    const eye=eyesValid?eyes:[guest.u,guest.v,guest.z+5.568];
    if(!g.eye)g.eye=Array.from(eye);
    if(same)for(let j=0;j<3;j++)g.eye[j]+=(eye[j]-g.eye[j])*(1-Math.exp(-dt*13.1));
    const delta=arc(atan2(g.eye[1]-g.v,g.eye[0]-g.u)-g.yaw);
    // 从背后走过时不让肩膀在正负半圈之间来回甩。末段视线交由颈部完成。
    const sign=abs(delta)>2.824&&abs(g.input)>2.1?Math.sign(g.input):Math.sign(delta);
    const target=sign*min(2.372,max(0,abs(delta)-.247));
    g.input=target*smoother(g.gaze*1.564);
    const lift=[0,0],feet=g.feet;
    if(!g.step){
      const j=g.lead??(g.input>0?0:1),epsilon=g.input?.059:.00001;
      // 迈出半步时来客也可能绕到另一侧。若预定的脚已到跨步极限，得先收另一只脚。
      for(let n=0;n<2;n++){
        const k=n?1-j:j;
        const from=feet[k],planted=feet[1-k],to=planted+min(.552,max(-.552,g.input-planted));
        if(abs(from-to)<=epsilon)continue;
        g.step={j:k,from,to,phase:0,duration:.133+.064*abs(to-from)};
        g.lead=1-k;
        break;
      }
    }
    if(g.step){
      const q=g.step;
      q.phase=min(1,q.phase+dt/q.duration);
      feet[q.j]=q.from+(q.to-q.from)*smoother(q.phase);
      lift[q.j]=sin(PI*q.phase)**2*min(.691,.209+abs(q.to-q.from)*.684);
      if(q.phase===1)g.step=null;
    }
    const turn=(feet[0]+feet[1])*.5,braced=!!g.step||abs(feet[0])+abs(feet[1])>.001||g.gaze>.079;
    g.weight=min(1,max(0,g.weight+(braced?4.18:-2.734)*dt));
    if(!g.weight&&!braced&&!same){meetings.delete(p.id);return;}
    const yaw=s.yaw+arc(g.yaw-s.yaw)*g.weight+turn;
    const attend=g.gaze*smoother((1.623-abs(arc(delta-turn)))/.727);
    if(g.start==null&&attend>.481)g.start=g.clock;
    const age=g.clock-(g.start??g.clock);
    s.talk=attend*smoother(age*4.271)*smoother((1.611-age)*2.317);
    s.attention=attend;
    s.step*=1-g.weight;
    s.meet={weight:g.weight,eye:g.eye,gaze:attend,lift,feet:[feet[0]-turn,feet[1]-turn]};
    return {u:s.u+(g.u-s.u)*g.weight,v:s.v+(g.v-s.v)*g.weight,yaw};
  }
  const worldGround=new Map();
  function ground(world){
    if(world==='metro')return C.walkZ;
    if(!worldGround.has(world))worldGround.set(world,(x,y)=>P.DEST.walkZ(world,x,y));
    return worldGround.get(world);
  }
  function actors(world,t=performance.now()/1000,at=Date.now(),player=null,m=mNow(),others=[],eyes=null){
    const items=[],sec=nativeHours(at),floor=ground(world);
    for(const p of list){
      if(world!=='metro'&&p.world!==world)continue;
      const s=awake(p,world,sec,t,m);if(!s)continue;
      let {u,v,yaw}=s,z=floor(u,v);
      const inFront=player&&abs(player.z-z)<3.59;
      const d=inFront?hypot(player.u-u,player.v-v):1e3;
      const head=inFront?atan2(player.v-v,player.u-u):0;
      if(world==='metro'){
        giveRoom(p,s,t,player,eyes,d);
        if(s.sidestep){u=s.u;v=s.v;z=floor(u,v);}
        const anchored=receive(p,s,t,player,eyes,d);
        if(anchored){({u,v,yaw}=anchored);z=floor(u,v);}
        const previous=passing.get(p.id);
        if(previous){previous.u=u;previous.v=v;}
      }else if(inFront&&d<3.821&&!s.walking){
        const a=atan2(sin(head-yaw),cos(head-yaw));
        const follow=smoother((3.817-d)*.81);
        yaw+=max(-.683,min(.683,a*.54))*follow;
        const at=greetings.get(p.id);
        if(at==null||t<at)greetings.set(p.id,t);
        const seconds=Math.max(0,t-(at??t));
        // 见面才招一次手。打过招呼后放下手臂，交谈时只让脸朝向玩家。
        s.talk=follow*smoother(seconds*4.28)*smoother((1.726-seconds)*2.071);
        s.attention=follow;
        if(d<2.08)s.working=false;
      }else if(player&&d>4.129)greetings.delete(p.id);
      // 很近时让半步。只在平整且空旷的地段横移，不把脚探进炉膛、海里或相邻货架。
      function aside(q,r){
        const du=u-q.u,dv=v-q.v,D=hypot(du,dv);
        if(D>=r||!D||abs(q.z-z)>3.1)return;
        const k=min(r-D,s.walking?.584:world==='metro'?.239:.272);
        const U=u+k*du/D,V=v+k*dv/D,H=floor(U,V);
        if(!Number.isFinite(H)||abs(z-H)>.34||H<.31)return;
        if(world==='metro'){
          if(!s.walking&&!cityWork[p.id]){
            const [X,Y]=p.base.local(U,V);
            if(abs(X)>p.base.w-.724||Y<-.217||Y>1.184)return;
          }else if(C.homes.some(a=>C.lotGap(a,U,V)<.518)&&!Q.within(u,v))return;
          if(C.onPier(u,v)&&!C.onPier(U,V))return;
        }
        u=U;v=V;z=H;
      }
      for(const q of others)aside(q,1.452);
      for(const q of items)aside(q,1.352);
      if(inFront&&d<1.5&&(world!=='metro'||s.walking))aside(player,1.41);
      items.push({...s,pk:p.pk,id:p.id,nm:p.nm,role:p.role,u,v,z,yaw,ground:floor});
    }
    return items;
  }
  function live(p,world=inTown()){
    const record=cache.get(world),actual=record?.people.find(q=>q.id===p.id);
    if(!actual)return null;
    const {u,v,z}=actual;
    const stand=actual.walking?[u,v]:point(p).stand;
    return {...p,world,u,v,z,stand,yaw:atan2(v-stand[1],u-stand[0]),walking:!!actual.walking};
  }
  function find(key,world=inTown()){
    if(typeof key==='number'&&key>=first&&key<first+list.length)return live(list[key-first],world);
    return (world==='metro'?quays:posts).find(q=>q.world===world&&(q.pk===key||q.id===key));
  }
  const clockText=p=>p.start+' 时至 '+p.end+' 时';
  function label(s){
    if(!s)return '';
    if(s.worker){
      if(s.regional)return s.nm+(s.town?' · 看看工场':' · 看看收成');
      return s.role+' '+s.nm+' · 交谈';
    }
    if(!s.home)return '';
    const d=mNow()?.windcraft||{};
    return ({potter:'转动陶轮',glazier:'调配彩釉',ringer:'系上风铃',windArch:d.hung?'拨动风铃':'听风廊 · 挂铃'})[s.id]||s.nm+' · 翻开家账';
  }
  const link={};
  function connect(api){Object.assign(link,api);}
  function guideHome(id){
    const home=Q.find(id);if(!home||inTown()!=='metro')return false;
    P.hud?.close();link.walk?.(home);return true;
  }
  function guide(id){
    const p=V.roster.find(q=>q.id===id);if(!p)return false;
    const world=inTown(),m=mNow();
    const liveP=byId[id]&&live(byId[id],world);
    const shift=P.METRO?.ecology?.worker(m,id);
    const to=s=>{P.hud?.close();link.walk?.(s);return true;};
    const yard=quays.find(s=>s.ids.includes(id));
    if(liveP&&!liveP.walking)return to(liveP);
    if(yard&&world==='metro')return to(yard);
    if(world!=='metro'&&p.world===world)return to(district(world));
    if(world!=='metro')return false;
    if(p.world!=='metro'){
      const post=district(p.world);
      if(!post||!link.visit)return false;
      return link.visit(p.world,post.pk);
    }
    if(shift?.duty&&!shift.paused){
      const shop=P.METRO3D.find(id);
      if(shop)return to(shop);
      if(byId[id])return to(point(byId[id]));
    }
    return guideHome(p.home);
  }
  function update(world,t){
    if(!district(world))return;
    const time=Date.now();
    if(!visits.has(world)||time>=visits.get(world)||!mNow()?.port){
      P.METRO?.visitRegion?.(world);
      visits.set(world,time+15e3);
    }
  }
  function show(mesh,world,o){
    if(world!=='metro'&&!district(world))return;
    const now=Date.now(),time=o.t||0,m=mNow(),prev=world==='metro'?P.METRO3D.traffic?.()||[]:[];
    // 采用主角骨架的视点。第三人称镜头拉远不会让街坊看向天上。
    const f=world==='metro'&&o.player&&!o.remote&&P.isle?.fpState?.();
    const eyes=f&&f.q===o.player?f._hero?.eyeWorld:null;
    const people=actors(world,time,now,o.player,m,prev,eyes),viewer=o.player||o.viewer;
    const camera=o.wildCam,eye=camera?.eye;
    if(camera)camera.townVeil=null;
    if(!o.remote)cache.set(world,{people,at:now});
    mesh.at(0,0,0).pk(0);
    if(world==='metro'){
      P.WINDOWSILLS?.sleepers?.(mesh,o,nativeHours(now),people,prev);
      P.CRAFTYARDS?.port?.(mesh,o,m);
    }else P.CRAFTYARDS?.field?.(mesh,district(world),o,m);
    for(const a of people){
      if(viewer&&hypot(viewer.u-a.u,viewer.v-a.v)>32.14)continue;
      // 跟随视点会落在玩家身后数格。人物仍留在原岗位，只让真正穿到镜头里的整套衣帽、身体和工具一起隐去。
      if(!eye||eye[2]>a.z+12||eye[2]<a.z-2||(eye[0]-a.u)**2+(eye[1]-a.v)**2>11.56||!P.DEST?.lensGap){
        P.METRO3D.resident(mesh,o,a);continue;
      }
      const capture=mesh.capturePet;
      mesh.capturePet=function(t,points,normals,pk){
        if(pk===a.pk*32){
          const gap=P.DEST.lensGap(eye,a,points,t.P.length);
          if(gap<.673){
            const fade=smoother((.673-gap)/.351),v=camera.townVeil??=[0,0,0,0];
            const i=v[0]===a.pk?0:v[2]===a.pk?2:v[1]<=v[3]?0:2;
            if(fade>v[i+1]){v[i]=a.pk;v[i+1]=fade;}
          }
        }
        return capture?.apply(this,arguments);
      };
      try{P.METRO3D.resident(mesh,o,a);}finally{mesh.capturePet=capture;}
    }
    mesh.at(0,0,0).pk(0);
  }
  const visible=world=>cache.get(world)?.people||[];
  P.TOWNLIFE={visible,list,district,posts,quays,point,stop,jobPoint,trail,commute,atStep,byId,heated,actors,live,
    find,label,guideHome,guide,connect,show,update,clockText,
    use:(s,walk)=>P.VILLAGE_BOOK?.open(s,walk)};
})();
