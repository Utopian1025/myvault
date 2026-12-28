// 伊芙。所有关节先以一个水平格为单位求解，在最终写入网格时才换算世界高度。
// 住处和器具共用 DEW_HOUSE 的支点，台历的每次切换先收手，沿门廊走到，再俯身。
(function loadDewKeeperArt(){
  'use strict';
  const P=window.PP,{MAT:M,hex}=P.g3;
  const {sin,cos,atan2,abs,PI,hypot,floor,min,max,sqrt}=Math,K=2.83/1.155,TAU=2*PI;
  const clamp=t=>min(1,max(0,t)),ease=t=>{const f=clamp(t);return f*f*(3-2*f);};
  const mix=(a,b,f)=>a+f*(b-a),angle=(a,b)=>atan2(sin(b-a),cos(b-a));
  const plus=(p,q,s=1)=>[p[0]+q[0]*s,p[1]+q[1]*s,p[2]+q[2]*s],
    lerp=(p,q,f)=>[mix(p[0],q[0],f),mix(p[1],q[1],f),mix(p[2],q[2],f)],
    cross=(p,q)=>[p[1]*q[2]-p[2]*q[1],p[2]*q[0]-p[0]*q[2],p[0]*q[1]-p[1]*q[0]],
    dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],length=v=>hypot(v[0],v[1],v[2]),
    times=(p,k)=>[p[0]*k,p[1]*k,p[2]*k],
    unit=p=>times(p,1/(length(p)||1)),offset=(p,x,y,z)=>[p[0]+x,p[1]+y,p[2]+z],
    tangent=(q,n)=>unit(plus(q,n,-dot(q,n))),d2=(a,b)=>hypot(a[0]-b[0],a[1]-b[1]);
  const dirs=[-1,1];
  const H=()=>P.DEW_HOUSE;
  const cache=new Map();
  // 喝水时让到缸东面的长毯旁。下次走访要从歇脚处出发，不能回跳到井口。
  const tea=[41.693,25.133,2.681];
  const stop=k=>k==='tea'?tea:H().spots[k];
  function route(from,to){
    const key=from+'>'+to;
    if(cache.has(key))return cache.get(key);
    const q=H().spots,door=[38.922,23.265],porch=[35.616,23.276],corner=[40.662,23.153];
    const paths={
      bed:[porch,door,corner,[42.173,22.761],q.bed],
      jar:[porch,door,corner,[40.142,24.181],q.jar],
      tea:[porch,door,corner,[41.16,23.928],tea],
      path:[porch,[34.714,24.548],q.path],
      net:[porch,[35.549,21.194],q.net],
      bedside:[porch,[35.031,26.711],[35.873,28.467],[37.42,28.538],q.bedside]
    };
    const a=paths[from],b=paths[to];
    let t=0;
    while(a[t]===b[t]&&t<min(a.length,b.length))t++;
    const p=from==='jar'&&to==='tea'?[q.jar,[40.742,24.911],tea]:a.slice(t).reverse().concat(b.slice(t-1)),list=[];
    const add=([x,y])=>{
      const prev=list.at(-1),s=prev?prev.s+hypot(x-prev.x,y-prev.y):0;
      if(!prev||s>prev.s+1e-5)list.push({x,y,s});
    };
    add(p[0]);
    for(let j=1;j<p.length-1;j++){
      const x=p[j-1],y=p[j],z=p[j+1],r=min(.484,d2(x,y)*.39,d2(y,z)*.39);
      const A=r/d2(x,y),B=r/d2(y,z);
      for(let k=0;k<=10;k++){
        const t=k/10,a=(1-t)**2*A,b=t*t*B;
        add([y[0]+(x[0]-y[0])*a+(z[0]-y[0])*b,y[1]+(x[1]-y[1])*a+(z[1]-y[1])*b]);
      }
    }
    if(p.length>1)add(p.at(-1));
    const len=list.at(-1).s;
    const xy=s=>{
      let a=list[0],b;
      for(let j=1;j<list.length;j++){
        b=list[j];
        if(s<=b.s){
          const f=clamp((s-a.s)/(b.s-a.s));
          return [mix(a.x,b.x,f),mix(a.y,b.y,f)];
        }
        a=b;
      }
      return [a.x,a.y];
    };
    const result={xy,len};cache.set(key,result);return result;
  }
  const age=s=>{
    const slot=s.slot;
    if(!Number.isFinite(slot))return 7200;
    const at=floor(slot/4)*3600000,base=Number.isFinite(s.since)?s.since:at;
    return max(0,(at-base)/1000+3600*(s.slotProgress??1));
  };
  function footfall(s,stepAside){
    const to=stepAside==null?s.spot||'bed':'tea',
      from=stepAside!=null?'jar':s.previous==='jar'&&to!=='jar'?'tea':s.previous||to,
      dest=stop(to),r=route(from,to),
      h=Number.isFinite(s.slot)?new Date(s.slot*900000).getHours():14,
      prevH=Number.isFinite(s.since)?new Date(s.since-1).getHours():14,
      t=stepAside??age(s),asleep=to==='bed'&&(h<5||h>=21),waking=from==='bed'&&(prevH<5||prevH>=21),
      unclasp=waking?2.64:.721,delay=unclasp+.713,speed=1.136,lead=.462,total=r.len/speed+lead,
      elapsed=t-delay,w=clamp(elapsed/total)*total,drinkTime=t-(r.len?delay+total+1.373:0);
    if(to==='jar'&&s.action==='draw'&&drinkTime>=6.773){
      const at=footfall(s,drinkTime-6.773);
      return {...at,k:1,drinkTime,clearJar:at.x>41.36};
    }
    const covered=s=>s*s*speed/(2*lead);
    const u=w<lead?covered(w):total-w<lead?r.len-covered(total-w):(w-lead*.5)*speed;
    let x=dest[0],y=dest[1],yaw=dest[2],walk=0,travel=0,k=1,path=null;
    if(r.len&&t<delay+total+1.373){
      const d=max(0,min(r.len,u)),[a,b]=r.xy(d-.307),[c,e]=r.xy(d+.307);
      const t0=stop(from)[2],a0=atan2(e-b,c-a),
        turn=ease((t-unclasp)/.713),arrived=ease((elapsed-total)/.752);
      yaw=t0+angle(t0,a0)*turn+angle(a0,dest[2])*arrived;
      [x,y]=r.xy(d);
      const blend=clamp(min(w,total-w)/lead);
      walk=blend;
      // 步幅与实际走过的路程相连，停下时最后一脚归到另一脚旁。
      travel=d*PI/step;path={r,d};
      k=ease((elapsed-total-.74)/.577);
    }
    // 21 点入睡和 5 点醒来不一定伴随 action 字符串变化，同样留时间坐起。
    const edgeHour=h===21||h===5?3600*(s.slotProgress??1):7200;
    let nap=asleep?ease((min(t-(r.len?delay+total+.747:0),edgeHour))/2.504):0;
    if(!asleep&&(waking&&t<unclasp||h===5&&to==='bed'&&edgeHour<2.6))nap=1-ease(min(edgeHour,t)/2.504);
    if(nap>0){
      const mat=H().fixtures.mattress,turn=ease(nap/.287),seat=ease((nap-.251)/.265),bed=ease((nap-.691)/.239);
      // 先转身贴床边坐下，双脚仍在地上。抬过床沿再转向枕头，起床严格反走。
      x=mix(x,mat[0],turn);y=mix(mix(y,mat[1]+.411,seat),mat[1],bed);
      yaw+=angle(yaw,PI/2)*turn+PI*.5*bed;
      if(nap<.287){walk=.61*sin(PI*turn);travel=turn*PI*3;}
    }
    return {x,y,z:P.RAVINE.floor(x,y)??P.RAVINE.home.z,yaw,walk,travel,k,nap,path,drinkTime};
  }
  const pos=state=>{const q=footfall(state);return [q.x,q.y,q.z];};
  const using=state=>footfall(state).k;

  // 角色局部正 X 是正面，正 Y 为右。四肢以同一个三维尺度求两骨交点。
  function frame(o,a=0,b=0){
    const c=cos(a),s=sin(a),i=cos(b),j=sin(b);
    return {o,f:[c*i,s*i,-j],r:[-s,c,0],u:[c*j,s*j,i]};
  }
  const map=(g,x,y,z)=>plus(plus(plus(g.o,g.f,x),g.r,y),g.u,z);
  function link(a,b,hint,L){
    const u=unit(plus(a,b,-1)),f=tangent(hint,u),r=cross(u,f);
    return {o:a,f,r,u:times(u,length(plus(a,b,-1))/L)};
  }
  function hinge(a,b,l,L,hint){
    const delta=plus(b,a,-1),d=length(delta),n=unit(delta),e=tangent(hint,n),
      f=min(d,l+L-.0001),u=(f*f+l*l-L*L)/(2*f),
      r=sqrt(max(0,l*l-u*u));
    return {joint:plus(plus(a,n,u),e,r),end:plus(a,n,f),gap:max(0,d-f)};
  }
  const upper=.431,lower=.423,thigh=.472,shin=.454;
  // 脚跟沿路程落在固定位置。支撑时保持足底不动，摆动时才把脚抬到下一处。
  // 前后脚错开半个周期，遇转弯时按落脚点的方向分开脚尖和内外侧步幅。
  const step=.438;
  function stride({r,d},side){
    const phase=side>0?step:0,c=2*step*floor((d+.5*step-phase)/(2*step))+phase;
    const t=clamp((d-c-.5*step)/step),s=ease(t);
    const boot=u=>{
      const a=max(0,min(r.len,u)),[x,y]=r.xy(a),[v,w]=r.xy(a-.27),[q,j]=r.xy(a+.27);
      const ang=atan2(j-w,q-v),b=.155*side;
      return [x-b*sin(ang),y+b*cos(ang),ang];
    };
    const a=boot(c),b=t?boot(c+2*step):a;
    return {x:mix(a[0],b[0],s),y:mix(a[1],b[1],s),angle:a[2]+angle(a[2],b[2])*s,
      lift:sin(PI*t)**2,plant:t===0?c:null};
  }
  // 一次用水对应一次落杯。后面分几口慢慢喝，时钟暂停、进出镜头或重载都不会重舀。
  const breaks=[12.5,327.69,939.27,1811.38,2356.05,2971.07];
  function cupTime(secs){
    const ramp=(a,b)=>ease((secs-a)/(b-a));
    const forward=ramp(.23,1.51)-ramp(5.028,6.547),dip=ramp(1.641,3.073)-ramp(3.386,4.923),
      scoop=ramp(2.207,2.986)-ramp(3.345,4.026);
    let taste=0,fill=ramp(3.041,3.775);
    for(const t of breaks){
      taste+=ramp(t-1.32,t)-ramp(t+1.024,t+2.63);
      fill-=ramp(t+.19,t+.826)/breaks.length;
    }
    return {forward,dip,scoop,taste,fill:clamp(fill)};
  }
  function pose(state,t,player){
    const pos=footfall(state),{x,y,z,yaw,walk,travel,k,nap}=pos,dir=cos(yaw),perp=sin(yaw);
    const local=p=>[(p[0]-x)*dir+(p[1]-y)*perp,(p[1]-y)*dir-(p[0]-x)*perp,(p[2]-z)/K];
    const world=([u,v,h])=>[x+dir*u-perp*v,y+perp*u+dir*v,z+h*K];
    const f=H().fixtures,wring=state.action==='wring'?k:0,draw=state.action==='draw'?k:0,
      tend=state.action==='tend'?k:0,rest=state.action==='rest'?k*(1-ease(nap*3)):0;
    const breathe=.009*sin(t*2.093+.75),sweep=sin(t*1.709),gust=sin(t*2.982+1.713),
      drink=draw?cupTime(pos.drinkTime):null,raising=drink?.taste||0,forward=drink?.forward||0,
      crouch=tend*(.315+.067*cos(t*1.7)),waist=.995+breathe+walk*(.015*cos(2*travel)-.027)-crouch,
      sit=ease((nap-.251)/.257),raise=ease((nap-.502)/.187),turnLeg=ease((nap-.691)/.258),recline=ease((nap-.617)/.383),
      hip=[-.088*crouch,-.031*walk*sin(travel),mix(waist,.904,sit)+.0245*recline],
      bend=mix(.057+.042*walk+.409*wring+(.046+.514*forward-.077*raising)*draw+.802*tend+.073*rest+.168*sit,-1.389,recline),
      body=frame(hip,.063*walk*sin(travel)+.043*sweep*(rest+tend),bend);
    const neck=map(body,.031,0,.651),rig={body},errors=[],joints={},points={};
    let eye=.115+.214*rest+.259*wring+.451*tend+.292*draw*(1-raising)-.213*raising,
      pan=.061*sin(t*.807)-.028*walk*sin(travel);
    if(player&&!state.away&&nap<.01){
      const gaze=local(player),gap=hypot(gaze[0]-neck[0],gaze[1]-neck[1]),
        a=atan2(gaze[1]-neck[1],gaze[0]-neck[0]),
        w=ease((3.73-gap)/1.421)*ease((1.956-abs(a))/.822)*(.819-.638*(wring+draw+tend));
      pan=mix(pan,a*.68,w);
      eye=mix(eye,max(-.441,min(.481,atan2(neck[2]+.28-gaze[2],gap))),w);
    }
    const head=rig.head=frame(neck,pan*(1-recline),mix(eye+.391*bend,-1.348,recline));
    const eyeOrigin=map(head,.223,0,.247);
    const blink=max(recline,ease((cos(1.63*t+.164*sin(t*2.11))-.981)/.0188));
    const origin=map(head,0,0,.252);
    rig.eyes={...head,o:origin,u:times(head.u,1-.949*blink)};
    rig.lock=frame(map(head,-.237,-.037,.194),mix(pan+.049*sweep+.147*walk*sin(travel),2.145,recline),mix(-.147+.109*gust,1.468,recline));
    points.eyes=world(eyeOrigin);
    const hold=map(body,.357,0,.246);
    rig.patch=frame(hold,.088*sweep,-.294);
    let tote;
    if(draw){
      // 短提绳从杯身两侧穿过，缸满只放一点，快见底时再放长。竹盖、浮标都留在原处。
      const opening=H().opening(visual(state)),r=local(opening);
      const tilt=1.16*drink.scoop-.826*raising,bearing=pan*raising;
      const lip=map(head,.238,0,.095),rim=map(frame([0,0,0],bearing,tilt),-.09,0,.097);
      const chest=[.461+.018*sweep,.007*gust,1.23+.024*gust];
      const carry=lerp(chest,[r[0],r[1],1.663],forward);
      carry[2]+=.184*sin(PI*forward);
      const palm=lerp(carry,plus(lip,rim,-1),raising);
      palm[0]+=.071*sin(PI*raising);
      const low=max(.652/K,r[2]+.042/K),bottom=mix(palm[2],low,drink.dip);
      rig.mug=frame([palm[0],palm[1],bottom],bearing,tilt);
      // 小杯内的水面保持水平。真正倾斜喝水时缩回深处，不能顶穿杯壁。
      const water=frame(map(rig.mug,0,0,mix(-.052,.049,drink.fill)));
      const wet=clamp(drink.fill*43)*(1-ease((abs(tilt)-.252)/.51));
      water.f=times(water.f,wet);water.r=times(water.r,wet);rig.wet=water;
      points.mug=world(rig.mug.o);points.lip=world(lip);
      points.rim=world(map(rig.mug,-.09,0,.097));points.source=opening;
      tote=palm;
    }
    for(const d of dirs){
      const s=d===1?1:0;
      const stepTo=pos.path?stride(pos.path,d):null;
      const a=offset(hip,0,.131*d,.009),l=(stepTo?stepTo.lift:max(0,d*cos(travel)))*walk,
        fwd=d*sin(travel)*.253*walk;
      const ankle=lerp([mix(fwd+.013-.121*crouch,.464,sit),d*(.154+.057*tend),mix(.139+l*.116,.853+.028*s,raise)],
        [.847-.07*s,.119*d,.845+.005*s],turnLeg);
      let yawFoot=d*.062;
      if(stepTo){
        const p=local([stepTo.x,stepTo.y,z]);
        ankle[0]=mix(ankle[0],p[0],walk);ankle[1]=mix(ankle[1],p[1],walk);
        yawFoot+=angle(yaw,stepTo.angle)*walk;
        if(walk===1&&stepTo.plant!=null)points['plant'+s]=stepTo.plant;
      }
      const leg=hinge(a,ankle,thigh,shin,[1,.061*d+walk*.054,.816*turnLeg]);
      rig['thigh'+s]=link(a,leg.joint,[1,0,.31],thigh);
      rig['shin'+s]=link(leg.joint,leg.end,[1,0,.17],shin);
      rig['shoe'+s]=frame(leg.end,yawFoot,-.221*l-.896*turnLeg);
      points['foot'+s]=world(map(rig['shoe'+s],0,0,-.139));
      const shoulder=map(body,.007,.229*d,.521),reach=sin(travel)*walk*d;
      let palm=[.092-.206*reach,.334*d,.762+.081*abs(reach)+.011*sweep],target,hand='free';
      if(rest){
        target=map(rig.patch,.011,d*.147,.086*(s?.42+.729*sin(3.913*t):.034));
        palm=lerp(palm,target,rest);
      }
      if(wring){
        if(!s){
          hand='crank';target=local(H().keeperCrank(t,state));
        }else target=local(H().targets.net);
        palm=lerp(palm,target,wring);
      }
      if(draw){
        const a=map(frame(tote,pan*raising,-.826*raising),-.021,d*(.133-.024*drink.dip),.031+.046*drink.dip);
        palm=lerp(palm,a,draw);
      }
      if(tend){
        const leaf=local(f.plot);
        target=offset(leaf,-.121+.041*sweep,d*(.139+.046*gust),.418+.068*gust);
        palm=lerp(palm,target,tend);
      }
      if(nap){
        palm=lerp(palm,[.323,d*.361,1.048],sit);
        palm=lerp(palm,[.138*d-.044,d*.128,1.171+.067*d],recline);
      }
      const gripping=wring>.81,grip=gripping?offset(palm,.104*perp,.104*dir,s?.068:.094):palm;
      const arm=hinge(shoulder,grip,upper,lower,[-.499+.688*recline,.935*d,-.614-.456*recline]);
      rig['upper'+s]=link(shoulder,arm.joint,[1,0,.281],upper);
      rig['lower'+s]=link(arm.joint,arm.end,[1,0,-.431],lower);
      rig['hand'+s]=gripping?{o:palm,f:[dir,-perp,0],r:[perp,dir,0],u:[0,0,1]}:
        {...rig['lower'+s],u:unit(rig['lower'+s].u),o:arm.end};
      if(draw){
        const eyelet=map(rig.mug,0,.092*d,.057),grasp=rig['hand'+s].o;
        rig['tie'+s]=link(grasp,eyelet,[1,.08*d,.12],1);
      }
      points['palm'+s]=world(rig['hand'+s].o);
      joints[s]={knee:world(leg.joint),elbow:world(arm.joint),hand};
      errors.push({arm:arm.gap,leg:leg.gap});
    }
    return {pos,rig,world,local,errors,joints,points,patch:rest>.45,mug:draw>.42,gripping:wring>.81};
  }

  const skin='#efba8e',cheek='#d98568',milk='#ebce9e',ink='#51332f',iris='#467c70',white='#fff3d4',hair='#663e33',
    auburn='#93513a',nut='#824a37',apron='#835039',blue='#405867',marine='#344553',moss='#4c7865',
    teal='#69917b',brass='#d4a35c',wine='#99473d',crimson='#b05845',shoe='#5c3d36',thread='#d5b788';
  const tint=(c,k)=>(typeof c==='string'?hex(c):c).map(v=>v*k);
  // 局部曲面只造一次。三角索引不跨不同材质，整个人在动态批次共用一次提交。
  function model(detail,prop,gripping){
    const near=detail===2,mid=detail>=1,sides=near?22:mid?14:9;
    const P=[],N=[],C=[],I=[],MT=[],ranges=[];
    let part;
    function group(id){
      if(part)part.end=P.length;
      ranges.push(part={id,first:P.length});
    }
    function surface(n,h,at,tone,mat=M.flat,loop=true,flip=1){
      const start=P.length/3,step=n+(loop?0:1),points=[];
      for(let j=0;j<=h;j++)for(let i=0;i<step;i++)points.push(at(i/n,j/h,i,j));
      for(let j=0;j<=h;j++)for(let i=0;i<step;i++){
        const q=j*step+i,next=q+(i===step-1?1-step:1),last=i?q-1:q+step-1;
        const u=plus(points[!loop&&i===n?q:next],points[!loop&&!i?q:last],-1);
        const v=plus(points[j===h?q:q+step],points[j?q-step:q],-1);
        const c=typeof tone==='function'?tone(i/n,j/h,i,j):tone;
        P.push(...points[q]);N.push(...times(unit(cross(u,v)),flip));C.push(...(typeof c==='string'?hex(c):c));
        if(i<n&&j<h){
          I.push(start+q,start+next,start+step+next,start+q,start+step+next,start+step+q);
          MT.push(mat,mat);
        }
      }
    }
    const roll=(rows,c,mat,n=sides,pleat=0)=>{
      surface(n,rows.length-1,(s,v,i,j)=>{
        const [z,u,w=u,x=0,y=0]=rows[j],a=TAU*s,r=1+pleat*cos(a*6-.27)*(1-v);
        return [x+u*r*cos(a),y+w*r*sin(a),z];
      },c,mat);
    };
    function bead(p,r,c,mat=M.flat,n=near?10:7,h=near?6:4){
      surface(n,h,(s,g)=>{
        const a=TAU*s,t=(g-.5)*(PI-.0026),q=cos(t);
        return offset(p,q*r[0]*cos(a),q*r[1]*sin(a),r[2]*sin(t));
      },c,mat);
    }
    function cord(points,rs,c,mat=M.flat,n=near?7:5,flatten=1){
      // 近处的发束、袖折和下垂布带在控制环之间补一圈圆顺的切向过渡。
      if(near&&Array.isArray(rs)&&points.length>=3){
        const q=[],r=[];
        for(let i=0;i<points.length-1;i++){
          const a=points[max(0,i-1)],b=points[i],z=points[i+1],c=points[min(points.length-1,i+2)];
          q.push(b,b.map((e,j)=>(9*(e+z[j])-a[j]-c[j])/16));r.push(rs[i],(rs[i]+rs[i+1])*.5);
        }
        q.push(points.at(-1));r.push(rs.at(-1));points=q;rs=r;
      }
      const frames=[];let hint;
      for(let j=0;j<points.length;j++){
        const p=points[j],f=unit(plus(points[min(points.length-1,j+1)],points[max(0,j-1)],-1));
        if(!hint)hint=abs(f[1])<.8?[0,1,0]:[1,0,0];
        const a=tangent(hint,f),b=cross(f,a),r=Array.isArray(rs)?rs[j]:rs;
        frames.push({p,a:times(a,r),b:times(b,r*flatten)});hint=a;
      }
      surface(n,frames.length-1,(s,g,i,j)=>{
        const {p,a,b}=frames[j];return plus(plus(p,a,cos(TAU*s)),b,sin(TAU*s));
      },c,mat);
    }
    function front(){
      const profile=[[-.026,.026,.034,.081],[.008,.119,.108,.061],[.056,.169,.156,.046],
        [.137,.221,.21,.018],[.151,.225,.214,.0155],[.166,.23,.218,.013],[.181,.233,.222,.0095],[.202,.237,.229,.006],[.224,.24,.235,.003],[.309,.241,.246,-.007],[.386,.212,.222,-.017],
        [.465,.176,.165,-.024],[.507,.079,.096,-.028],[.513,.013,.012,-.028]];
      const skinAt=(y,z,d=0)=>{
        let r=1;while(z>profile[r][0]&&r<profile.length-1)r++;
        const a=profile[r-1],b=profile[r],u=clamp((z-a[0])/(b[0]-a[0])),v=y/mix(a[2],b[2],u);
        return mix(a[3],b[3],u)+mix(a[1],b[1],u)*sqrt(max(0,1-v*v))+d;
      };
      // 鼻梁从脸部同一圈顶点生出，正面没有额外贴片或球形零件。
      surface(near?46:mid?26:16,profile.length-1,(a,f,i,j)=>{
        const [z,x,y,u]=profile[j],s=a>.5?2*a-2:2*a,t=PI*s*(.339+.661*abs(s)),v=y*sin(t);
        const tip=cos(t)>0?.017*Math.exp(-v*v*1703-(z-.168)**2*2686):0;
        return [u+x*cos(t)+tip,v,z];
      },(a,f,i,j)=>j<2?'#d49a77':j>10?tint(skin,.934):skin);
      if(mid){
        const pts=[];
        for(let i=0;i<7;i++){
          const y=(i-3)*.0132,z=.095+.0081*((i-3)/3)**2;
          pts.push([skinAt(y,z,.005),y,z]);
        }
        cord(pts,.0043,'#944f42',M.flat,5);
      }
      for(const d of dirs){
        bead([-.02,.226*d,.168],[.044,.037,.069],'#df9c78');
        if(mid){
          bead([-.006,.254*d,.106],[.014,.013,.023],brass,M.metal,7,4);
          bead([-.003,.256*d,.077],[.016,.016,.024],teal,M.flat,7,4);
          const brow=[];
          for(let i=-2;i<=2;i++){
            const y=d*(.103+i*.024),z=.326-.0043*i*i-.003*i;
            brow.push([skinAt(y,z,.008),y,z]);
          }
          cord(brow,[.003,.008,.008,.006,.001],hair,M.flat,5);
          for(let i=0;i<3;i++){
            const y=d*(.12+i*.023),z=.168+.009*cos(i*4.39);
            bead([skinAt(y,z,.003),y,z],[.003,.006,.004],cheek,M.flat,5,3);
          }
        }
      }
      group('eyes');
      for(const d of dirs){
        // 眼白、虹膜、下半圈反光与睑线按面颊曲率描在同一个眼窝上。
        const eye=(y,z,w,h,tone,dz)=>{
          surface(near?12:mid?7:5,near?4:2,(s,q)=>{
            const u=s*2-1,a=y+u*w,b=z+(q-.5)*h*sqrt(max(.0001,1-u*u));
            return [skinAt(a,b+.252,dz),a,b];
          },tone,M.flat,false);
        };
        const y=d*.101;
        eye(y,0,.058,.097,'#55332c',.005);
        eye(y,-.002,.055,.084,white,.0068);
        eye(y,-.001,.034,.084,(u,v)=>v<.43?iris:'#283538',.0085);
        eye(y,.001,.018,.061,'#262729',.01);
        if(mid){
          eye(y-.012,.018,.011,.022,white,.0115);
          eye(y+.009,-.023,.007,.008,'#a7d5ac',.012);
          const lid=[];
          for(let j=0;j<7;j++){
            const u=(j-3)/3,v=y+.057*u,z=.036*(1-u*u)+.011+.012*u*d;
            lid.push([skinAt(v,z+.252,.011),v,z]);
          }
          cord(lid,[.001,.004,.006,.009,.006,.004,.001],ink,M.flat,4);
        }
      }
      group('head');
    }

    function hairdo(){
      // 后脑整片连续包住耳根，鬓角分成几股，发尾收在低髻和染蓝的手帕下面。
      surface(near?26:14,near?9:5,(f,g)=>{
        const t=f*TAU,b=mix(1.621*cos(t)-.229,1.568,g);
        const r=cos(b);
        return [-.038+.273*r*cos(t),.264*r*sin(t),.251+.294*sin(b)];
      },(u,v)=>v>.75?nut:hair);
      bead([-.241,.005,.219],[.115,.209,.183],hair,M.flat,near?15:9,8);
      for(const d of dirs){
        cord([[.066,.168*d,.456],[.136,.202*d,.362],[.106,.235*d,.231],[.098,.239*d,.124],
          [.124,.221*d,.054]],[.073,.081,.066,.034,.006],nut,M.flat,near?9:6);
        if(mid){
          cord([[.157,.203*d,.391],[.132,.25*d,.273],[.147,.238*d,.121],[.132,.206*d,.086]],
            [.014,.056,.034,.003],auburn,M.flat,7,.628);
          cord([[.017,.235*d,.324],[.015,.261*d,.191],[.069,.232*d,.051],[.083,.191*d,.018]],
            [.04,.038,.017,.003],hair,M.flat,6);
        }
      }
      // 两股碎刘海顺着额头滑向耳侧，不盖住瞳孔。
      const fringe=[
        [[.019,-.061,.507],[.132,-.096,.474],[.19,-.157,.402],[.199,-.178,.336],[.164,-.201,.277]],
        [[.049,-.071,.513],[.163,-.008,.486],[.218,.089,.427],[.223,.136,.349],[.174,.194,.285]],
        [[.103,-.076,.489],[.189,-.042,.452],[.236,.016,.407],[.236,.097,.357],[.203,.122,.326]]
      ];
      for(let i=0;i<fringe.length;i++)cord(fringe[i],[.057,.095,.081,.047,.003],i===2?nut:hair,M.flat,near?10:6,.634);
      if(near)cord([[.169,.044,.494],[.221,.072,.465],[.246,.109,.414],[.242,.146,.377]],
        [.003,.012,.01,.001],auburn,M.flat,5);
      // 头巾褶叠在脑后。别针的形状来自集雾网端头的半月铜箍。
      const kerchief=(f,g)=>{
        const a=f*TAU,w=mix(.204+.624*cos(a)+.021*sin(a*3),1.565,g);
        return [-.045+.304*cos(a)*cos(w),.292*sin(a)*cos(w),.241+.358*sin(w)];
      };
      surface(near?28:16,near?10:6,kerchief,(u,v)=>v<.037?thread:v<.138?blue:teal,M.cloth);
      for(const d of dirs){
        const b=[-.204,.217*d,.193];
        bead(b,[.063,.064,.058],blue,M.cloth,8,4);
        cord([b,offset(b,-.047,.015*d,-.048),offset(b,-.088,.025*d,-.196),offset(b,-.11,.021*d,-.244)],
          [.036,.051,.039,.023],teal,M.cloth,6,.471);
      }
      bead([.061,-.273,.347],[.048,.028,.039],brass,M.metal,10,5);
      bead([.077,-.294,.333],[.02,.015,.041],jadeStone,M.flat,8,5);
      group('lock');
      for(let j=0;j<(near?8:4);j++){
        const t=j/(near?8:4),r=.102*(1-.512*t);
        bead([-.047-.038*sin(3.3*t),.026*cos(j*PI),-.337*t],[r,.833*r,1.11*r],j%2?hair:nut,M.flat,near?9:6,5);
      }
      bead([-.042,-.013,-.312],[.073,.055,.043],wine,M.cloth,8,4);
      cord([[-.047,-.013,-.329],[-.065,.012,-.377],[-.088,-.019,-.451]],[.044,.057,.006],hair);
    }
    const jadeStone='#6eabb0';
    function coat(){
      group('body');
      roll([[-.136,.137,.236],[-.082,.185,.252],[.066,.183,.246],[.184,.149,.217],[.391,.189,.246],
        [.518,.162,.239],[.581,.133,.169],[.617,.093,.104]],'#e2bb86',M.cloth);
      roll([[.513,.088,.088],[.696,.071,.081,.032]],skin);
      // 双层软皮腰兜，褪色围裙下缘借两腿间的活动量做开衩。
      roll([[-.249,.238,.293,.021],[-.224,.244,.296,.018],[.016,.21,.264],[.19,.164,.229]],
        (f,t)=>t<.18?blue:t>.78?apron:marine,M.cloth,sides,.042);
      roll([[.119,.187,.239],[.148,.192,.237],[.189,.182,.226],[.202,.174,.226]],shoe,M.plank);
      surface(near?13:8,5,(t,g)=>{
        const a=(t-.5)*1.849,z=mix(-.223+.048*abs(sin(a*3)),.158,g);
        return [.219+.031*sin(t*PI)-.078*g,.267*sin(a),z];
      },(u,v)=>v<.054?thread:apron,M.cloth,false);
      bead([.213,0,.144],[.016,.059,.047],brass,M.metal);
      bead([.022,.247,.034],[.093,.077,.118],nut,M.plank);
      bead([.076,.298,.069],[.054,.025,.046],cedarTone,M.plank);
      bead([.082,.312,.061],[.016,.012,.014],brass,M.metal,7,4);
      // 油布短披肩收于一个叶形扣环，前襟开口，后襟遮住腰间小袋。
      const cape=(t,g)=>{
        const a=.27+t*(TAU-.54),h=g*.62+.38;
        const r=.388-.316*g*g;
        return [r*.754*cos(a)-.036*(1-cos(a)),r*sin(a)*.932,
          .246+.129*cos(a)+g*(.36-.129*cos(a))+.017*cos(8*a)*(1-g)];
      };
      surface(near?23:13,near?9:6,cape,(u,v)=>v<.08?'#bca567':v>.72?teal:moss,M.cloth,false);
      if(mid)for(const d of [0,1])cord([0,.22,.47,.69,1].map(v=>cape(d,v)),.009,thread,M.cloth,4);
      roll([[.498,.19,.231,.002],[.544,.19,.221,.011],[.629,.141,.146],[.638,.097,.098]],wine,M.cloth);
      cord([[.193,.017,.534],[.217,.054,.422],[.249,.083,.337]],[.031,.048,.015],crimson,M.cloth,7,.44);
      bead([.212,0,.514],[.021,.034,.033],brass,M.metal,8,4);
      bead([.229,-.006,.507],[.012,.017,.022],jadeStone,M.flat,6,4);
      group('head');front();hairdo();
    }
    const cedarTone='#b98054';

    function limbs(d){
      const j=d===1?1:0,n=near?12:mid?8:6;
      group('thigh'+j);
      roll([[-thigh-.067,.076,.071],[-thigh+.019,.131,.114],[-.217,.149,.139],[-.108,.147,.134],[.071,.122,.122]],marine,M.cloth,n);
      group('shin'+j);
      roll([[-shin-.014,.079,.08],[-.321,.1,.091],[-.227,.111,.097],[-.194,.119,.103],
        [-.182,.127,.113],[-.171,.126,.11],[-.123,.099,.096],[.044,.114,.112],[.081,.063,.064]],
        (a,f)=>f<.41?shoe:f<.69?apron:blue,M.cloth,n);
      group('shoe'+j);
      roll([[-.139,.017,.013,.049],[-.139,.158,.098,.057],[-.093,.164,.105,.059],
        [-.046,.159,.101,.061],[.017,.119,.095,.029],[.068,.098,.089],[.141,.096,.087]],
        (a,f)=>f<.301?ink:shoe,M.plank,n);
      if(mid){
        const p=(x,h)=>[x,d*.097,h];
        cord([p(-.018,.054),p(.051,.01),p(.116,-.026)],.009,brass,M.cloth,4);
      }
      group('upper'+j);
      roll([[-upper-.054,.046],[-upper,.087],[-.252,.096],[-.218,.124],[-.118,.14],
        [.006,.125],[.073,.097],[.121,.016]],(a,g)=>g<.384?milk:teal,M.cloth,n,.036);
      group('lower'+j);
      roll([[-lower+.039,.054],[-lower+.112,.063],[-.261,.069],[-.218,.076],[-.166,.091],
        [-.122,.106],[-.033,.101],[.059,.076],[.087,.041],[.096,.003]],
        (a,g)=>g<.2?skin:g<.334?nut:g<.501?thread:milk,M.cloth,n,.04);
      group('hand'+j);
      if(gripping){
        // 左手四指循柄截面的外缘包住木芯，拇指从外侧闭合。右掌托在轴端，不能塞入轴心。
        bead([0,.089,j?.075:.095],[.052,.076,.053],skin,M.flat,n,6);
        if(!j){
          bead([-.015,.013,.084],[.06,.069,.039],skin,M.flat,n,6);
          for(let i=0;i<4;i++){
            const y=(i-1.5)*.028;
            const points=Array.from({length:8},(_,a)=>{
              const t=.98+a*.421,r=.0539+.022*max(0,1-a*.493);
              return [r*cos(t),y,r*sin(t)];
            });
            cord(points,.0138,skin,M.flat,near?7:5);
          }
          cord([[.024,.062,.068],[.062,.047,.049],[.067,.02,.008],[.057,.007,-.025],[.036,-.001,-.036]],
            [.029,.024,.019,.017,.008],skin,M.flat,7);
        }else{
          bead([0,.053,.027],[.069,.055,.059],skin,M.flat,n,6);
          for(let i=0;i<4;i++){
            const x=(i-1.5)*.029;
            cord([[x,.053,.021],[x,.035,-.012],[x,.013,-.06],[x,-.002,-.096],[x,-.026,-.11]],
              [.016,.017,.017,.013,.008],skin,M.flat,near?7:4);
          }
          bead([-.061,.048,.013],[.021,.03,.043],skin);
        }
        return;
      }
      // 指腹靠拢握住木柄，拇指从桡侧反扣。袖口往后留出一截手腕。
      bead([0,0,.027],[.064,.056,.099],skin,M.flat,n,5);
      if(mid)for(let i=0;i<4;i++){
        const y=(i-1.5)*.024;
        cord([[-.027,y,.021],[-.037,y,-.025],[-.011,y,-.059],[.021,y,-.047]],
          [.017,.018,.016,.01],skin,M.flat,near?6:4);
      }
      bead([.041,-.029*d,.008],[.027,.032,.054],'#f3c49a',M.flat,7,4);
    }
    if(prop==='patch'){
      group(prop);
      surface(11,5,(t,f)=>[.026*cos(7*t)-.033*f,(t-.5)*.316,-.186+.178*f+.029*cos(15*t)*f],
        (u,v)=>v<.16?milk:teal,M.cloth,false);
      for(let j=0;j<7;j++)cord([[0,(j-3)*.044,-.01],[0,(j-3)*.04,.046]],.005,linenTone,M.cloth,4);
    }else if(prop==='mug'){
      group(prop);
      roll([[-.066,.004],[-.062,.069],[-.041,.073],[.036,.085],[.044,.087],[.082,.093],
        [.097,.09],[.093,.08],[-.039,.057],[-.039,.001]],
        (u,f)=>f<.31?blue:f<.39?brass:f<.61?marine:f<.78?thread:nut,M.flat,16);
      for(const d of dirs)bead([0,.092*d,.057],[.018,.009,.016],thread,M.metal,6,3);
      group('wet');
      bead([0,0,0],[.063,.063,.003],'#65908a',M.flat,11,3);
      for(let i=0;i<2;i++){
        group('tie'+i);
        roll([[-1,.0046],[-.966,.005],[-.093,.0046],[0,.005]],(u,f)=>f<.34?brass:apron,M.flat,5);
      }
    }else{
      coat();for(const d of dirs)limbs(d);
    }
    part.end=P.length;
    const template={P:new Float32Array(P),N:new Float32Array(N),C:new Float32Array(C),
      M:new Uint8Array(MT),I:P.length<196605?new Uint16Array(I):new Uint32Array(I)};
    return {ranges,template,p:template.P.slice(),n:template.N.slice()};
  }
  const linenTone='#dfc797';
  const suits=new Map();
  function dress(m,v,detail,prop=''){
    const key=prop||(v.gripping?detail+4:detail);
    let suit=suits.get(key);
    if(!suit){suit=model(detail,prop,v.gripping);suits.set(key,suit);}
    const {template,ranges,p,n}=suit,{P,N,C,M,I}=template;
    const {x,y,z,yaw}=v.pos,A=cos(yaw),B=sin(yaw);
    for(const {id,first,end} of ranges){
      const {o,f,r,u}=v.rig[id];
      const x0=x+A*o[0]-B*o[1],y0=y+B*o[0]+A*o[1],z0=z+K*o[2];
      const fx=A*f[0]-B*f[1],fy=B*f[0]+A*f[1],rx=A*r[0]-B*r[1],ry=B*r[0]+A*r[1],
        ux=A*u[0]-B*u[1],uy=B*u[0]+A*u[1],fz=f[2],rz=r[2],uz=u[2];
      for(let i=first;i<end;i+=3){
        // 背部披肩坐卧时压平在床面，避免外翻的下摆穿过褥子。
        const press=id==='body'&&P[i]<-.198?ease((v.pos.nap-.553)/.447):0;
        const a=press?mix(P[i],-.198+.217*(P[i]+.198),press):P[i],b=P[i+1],c=P[i+2];
        p[i]=x0+a*fx+b*rx+c*ux;p[i+1]=y0+a*fy+b*ry+c*uy;p[i+2]=z0+K*(a*fz+b*rz+c*uz);
        const j=N[i],k=N[i+1],h=N[i+2];
        n[i]=j*fx+k*rx+h*ux;n[i+1]=j*fy+k*ry+h*uy;n[i+2]=j*fz+k*rz+h*uz;
      }
    }
    // 静态颜色和索引由和城镇居民相同的批次上传。离线取证使用完全相同的实际顶点。
    if(m.capturePet?.(template,p,n,455*32))return suit;
    const pk=455*32;
    for(let i=0;i<I.length;i++){
      const j=I[i]*3;
      m.p.push(p[j],p[j+1],p[j+2]);m.n.push(n[j],n[j+1],n[j+2]);
      m.c.push(C[j],C[j+1],C[j+2]);m.m.push(M[(i/3)|0]+pk);m.w.push(-1);
    }
    return suit;
  }
  // 主岛的镜头在算完这一帧的主角姿态后才确定。保留本帧的实际轮廓，不能拿上帧镜头预测。
  const seen=new WeakMap();
  function aim(mesh,cam){
    const q=seen.get(mesh);
    if(!cam?.eye||!q||!P.DEST?.lensGap)return;
    const {body,prop,pos}=q,[u,v,z]=cam.eye;
    if((u-pos.x)**2+(v-pos.y)**2>8.71||z<pos.z-2||z>pos.z+9.63)return;
    const gap=s=>P.DEST.lensGap(cam.eye,pos,s.p,s.p.length);
    const d=prop?min(gap(body),gap(prop)):gap(body);
    // 贴近嘴边观察饮水时保留完整的面颊和杯沿，只在将要穿入模型时开始淡去。
    if(d<.52)cam.townVeil=[455,ease((.52-d)/.22),0,0];
  }
  function dyn(m,o,state){
    if(!state||!o?.eye)return;
    const eye=o.eye,where=footfall(state),r=hypot(eye[0]-where.x,eye[1]-where.y,(eye[2]-where.z-3)/K);
    if(r>31)return;
    const v=pose(state,o.t||0,o.playerEye||eye),detail=r<6.9?2:r<15?1:0;
    m.pk(455);
    try{
      const body=dress(m,v,detail),prop=v.patch?dress(m,v,detail,'patch'):v.mug?dress(m,v,detail,'mug'):null;
      seen.set(m,{body,prop,pos:v.pos});
    }finally{m.pk(0);}
  }
  // 结算早于第一帧舀水。她把杯子提出水面后，才在缸里显示少掉的这一杯。
  function visual(state){
    if(state?.action!=='draw')return state;
    const elapsed=footfall(state).drinkTime??1e5;
    return elapsed<3.81?{...state,fill:clamp((state.fill||0)+(1-ease((elapsed-3.22)/.59))/16)}:state;
  }
  function occupies(state,key){
    if(!state)return false;
    if(key==='jar'&&state.action==='draw')return !footfall(state).clearJar;
    return state.spot===key;
  }
  P.DEW_KEEPER_ART={pos,dyn,using,aim,visual,occupies};
})();
