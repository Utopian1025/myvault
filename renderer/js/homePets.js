// 城堡伙伴在同一套比例下落脚、走动和被选中。长度单位为地板格，高度沿用场景的 Z 轴。
// 三个量分别是从脚到头耳的高度、身体中心让行半径、散步时每秒经过的格数。
(function(){
  'use strict';
  const P=window.PP;
  const sizes={
    cat:[2.94,.73,1.75],dog:[3.88,.88,2.17],fox:[3.57,.84,1.98],
    rabbit:[2.77,.59,1.49],arctichare:[2.98,.62,1.74],hamster:[1.66,.44,1.15],
    marmot:[2.41,.61,1.48],pig:[3.54,.86,1.52],capybara:[3.63,.95,1.57],
    hedgehog:[5.54,.82,1.64],porcupine:[2.48,.68,1.29],dragon:[4.15,1.01,1.83],
    lion:[5.24,1.29,2.05],tiger:[5.11,1.26,2.1],snowleopard:[4.36,1.07,1.8],
    polarbear:[5.52,1.3,1.78],brownbear:[5.34,1.24,1.67],
    arcticfox:[3.37,.76,1.83],fennec:[2.97,.58,1.68],
    zebra:[6.23,1.14,2.28],antelope:[5.95,1.04,2.41],hippo:[4.46,1.3,1.33],
    cow:[5.73,1.21,1.56],yak:[5.61,1.34,1.44],alpaca:[5.62,.92,1.88],
    deer:[6.26,1.08,1.93],sheep:[4.12,.89,1.65],camel:[6.34,1.29,1.83],
    otter:[2.48,.72,1.86],meerkat:[2.61,.52,1.56],monkey:[3.21,.74,1.67],
    bat:[1.98,.63,2.04],seal:[2.56,.78,1.15],octopus:[2.22,.65,.98],
    chick:[1.92,.44,1.43],duck:[2.45,.56,1.49],penguin:[3.62,.66,1.35],
    parrot:[2.52,.49,1.45],seagull:[2.49,.55,1.94],albatross:[3.72,.74,1.75],
    frog:[1.88,.45,1.24],turtle:[2.33,.62,.66],crab:[1.79,.56,1.26],
    shark:[2.78,.76,1.27],gardeneel:[2.26,.46,.79]
  };
  const human=[7.6,.64,2.6],other=[3.1,.72,1.63];
  function profile(p){
    const id=p?.d?.species;
    return sizes[id]||(P.SPR.HUMAN?.has(id)?human:other);
  }
  const height=p=>profile(p)[0]*(p.scale3d||1);
  const radius=p=>profile(p)[1]*(p.scale3d||1);
  const stride=p=>profile(p)[2];
  // 伙伴坐卧时的尾端、鼻尖及半身宽。取自然坐姿与卧姿中较大的数值，预留少量呼吸和毛发余量。
  // 避让半径描述移动中的身体中心，不能直接当作长尾、翅膀或头颈所需的空间。
  const resting={
    cat:[.7,.93,.48], dog:[.86,1.27,.49], fox:[.94,1.28,.55],
    rabbit:[.5,.72,.39], arctichare:[.61,.89,.37], hamster:[.31,.4,.33],
    marmot:[.63,.55,.37], pig:[.91,1.41,.63], capybara:[.88,1.68,.55],
    hedgehog:[1.12,1.53,.83], porcupine:[1.21,.71,.58], dragon:[1.35,1.3,1.1,.74],
    lion:[1.25,2.02,.9], tiger:[1.49,2.18,.83], snowleopard:[1.44,1.86,.8],
    polarbear:[1.64,2.81,.86], brownbear:[1.31,2.17,.86], arcticfox:[.98,1.19,.71],
    fennec:[.69,.85,.51], zebra:[1.41,1.99,.48], antelope:[.94,1.37,.41],
    hippo:[1.35,2.08,.81], cow:[1.72,1.95,.96], yak:[1.8,2.31,1.04],
    alpaca:[.9,1.19,.44], deer:[.97,1.33,.7], sheep:[1.09,1.48,.64],
    camel:[1.53,2.06,.51], otter:[1.14,1.37,.64], meerkat:[.75,.61,.32],
    monkey:[.71,.82,.55],
    // 收翅的翼尖向身后探出 .671 格。留出呼吸余量，否则阁楼里翻身会穿入墙板。
    bat:[.722,.35,.77,.337], seal:[1.5,1.29,1],
    octopus:[.78,.84,.77], chick:[.36,.46,.33], duck:[.76,.79,.4],
    penguin:[.47,.6,.65], parrot:[.76,.59,.31], seagull:[.86,.82,.34],
    albatross:[1.58,1.55,.61], frog:[.33,.28,.26], turtle:[.39,.5,.32],
    crab:[.21,.31,.31], shark:[.67,.49,.43], gardeneel:[.21,.27,.14]
  };
  // 伙伴坐卧时可用的净空。翅膀或长尾收起后，卧姿用不同的半宽。
  function restSize(p,sleep=false){
    const dims=resting[p.d.species]||[.76,.92,.56], scale=p.scale3d||1;
    return {tail:dims[0]*scale,nose:dims[1]*scale,side:(sleep&&dims[3]!=null?dims[3]:dims[2])*scale};
  }
  // 窄椅允许前爪探出一点，不能把尾巴送进靠背。大床和长凳沿长边放得下更长的身体。
  function fitsSeat(pr,{tail,nose,side}){
    if(pr.do==='sleep')return tail<=1.46&&nose<=1.53&&side<=.722;
    if(pr.f==='bench')return tail<=1.63&&nose<=1.76&&side<=.56;
    if(pr.f==='armchair'||pr.f==='sofa'||pr.f==='beanbag'||pr.f==='stool')
      return tail<=.908&&nose<=1.28&&side<=.69;
    return tail<=.71&&nose<=.965&&side<=.514;
  }

  // 大伙伴靠着家具休息。先找原来站点旁的空地，再沿半格同心方圈向外找。
  // 每个候选都要让头、两侧和尾端留在同一个房间，并避让通道和其他伙伴。
  function restAt(p,pr,{all,free,door}){
    const H=P.FORT;
    let room=H.RM[pr.room],spot=pr.spot;
    if(!spot||!room)return pr;
    const lv=pr.at[2],body=restSize(p,pr.do==='sleep'),r=radius(p),busy=[];
    for(const o of all){
      if(o===p||!stays(o))continue;
      const other=radius(o);
      for(const q of [local(o),o._restTarget||o._sleepAt]){
        if(q&&q.lv===lv)busy.push([q.u,q.v,r+other+.074]);
      }
    }
    const clear=(u,v)=>busy.every(([a,b,d])=>(a-u)**2+(b-v)**2>=d*d);
    if(!pr.floorOnly&&fitsSeat(pr,body)&&clear(spot.u,spot.v))return pr;
    const layout=P.FURN.layout(P.econ.E());
    const rugAt=(room,u,v)=>{
      const frame=H.frameOf(room);
      if(frame)[u,v]=H.toL(frame,u,v);
      return layout.some(it=>{
        if((it.room||'living')!==room||!P.FURN.D[it.f]?.flat)return false;
        const [a,b,c,d]=P.FURN.rect(it);
        if(it.f==='rug'||it.f==='rug0')return Math.hypot(u-it.u,v-it.v)<=(c-a)/2;
        return u>=a&&u<=c&&v>=b&&v<=d;
      }) ? .181 : 0;
    };
    const marks=H.FIX.find(f=>f.id===pr.id)?.beside;
    for(const mark of marks || []){
      // 留给伙伴的地面位置与固定家具一起设计。重新装修时，摆件也不能伸到尾端和肩侧。
      const [u,v]=mark.at,[tail,nose,side]=mark.space;
      const frame=H.frameOf(pr.room),[a,b]=H.toL(frame,u,v),angle=mark.yaw-(frame?.rot||0);
      const ca=Math.round(Math.cos(angle)),sa=Math.round(Math.sin(angle));
      const left=a-Math.abs(sa)*body.side-Math.max(ca*body.tail,-ca*body.nose);
      const right=a+Math.abs(sa)*body.side+Math.max(ca*body.nose,-ca*body.tail);
      const top=b-Math.abs(ca)*body.side-Math.max(sa*body.tail,-sa*body.nose);
      const bottom=b+Math.abs(ca)*body.side+Math.max(sa*body.nose,-sa*body.tail);
      if(body.tail<=tail&&body.nose<=nose&&body.side<=side&&free(u,v,lv)&&clear(u,v)&&!door(u,v,lv)&&
        !layout.some(it=>{
          if((it.room||'living')!==pr.room||P.FURN.D[it.f]?.flat)return false;
          const [x,y,z,w]=P.FURN.rect(it);
          return left<z&&right>x&&top<w&&bottom>y;
        }))return {...pr,at:[u,v,lv],spot:null,restYaw:mark.yaw,restLift:rugAt(pr.room,u,v)};
    }
    if(room.hut&&marks){
      // 小屋放不下整只动物时，沿走道去主屋的同类休息点或窗边。
      const main=H.RM[room.parent];
      if(!main||main.lv!==lv)return null;
      const [a,b,,d]=room.r,[U,V]=H.toW(room,a,(b+d)/2);
      const place=H.FIX.find(f=>f.room===main.id&&f.spot);
      if(place){
        const alternative={...pr,id:place.id,room:main.id,at:[...place.at,lv],spot:place.spot,floorOnly:true};
        const ground=restAt(p,alternative,{all,free,door});
        if(ground)return {...ground,id:pr.id,annex:room.id};
      }
      const [x,y]=H.toW(room,a-2.16,(b+d)/2);
      pr={...pr,at:[x,y,lv],room:main.id,annex:room.id};
      spot={u:U,v:V};
      room=main;
    }
    const [x,y]=pr.at;
    const floor=layout.filter(it=>(it.room||'living')===pr.room&&P.FURN.D[it.f]?.walk);
    const soft=floor.filter(it=>!P.FURN.D[it.f].flat).map(it=>P.FURN.rect(it));
    const frame=H.frameOf(pr.room);
    const onTop=(u,v,[a,b,c,d])=>{
      if(frame)[u,v]=H.toL(frame,u,v);
      return u>=a&&u<=c&&v>=b&&v<=d;
    };
    // 衣柜、床头柜和落地灯在格子的边缘。这里量整个身体，额外保留它们的实际轮廓。
    const turn=(room.deg||0)*Math.PI/180, ca=Math.cos(turn), sa=Math.sin(turn);
    const onFloor=(u,v)=>{
      if(!H.inRoom(room,u,v,room.pod?.649:.378))return false;
      if(!room.c)return true;
      const x=u-room.c[0],y=v-room.c[1],f=x*ca+y*sa,t=y*ca-x*sa;
      if(pr.room==='bedroom'){
        if(f>-.374&&f<2.911&&t<-3.56)return false;
        if(f>3.195&&t< -2.235)return false;
      }
      if(pr.room==='library'&&Math.hypot(f+.6,t-3.6)<.759)return false;
      if(pr.room==='cockpit'&&f>-2.81&&f<-.24&&t>2.09&&t<3.767)return false;
      return true;
    };
    const supports=(u,v,yaw)=>{
      const c=Math.cos(yaw),s=Math.sin(yaw);
      const check=(a,b)=>{
        if(!onFloor(u+c*a-s*b,v+s*a+c*b))return false;
        if(soft.some(rect=>onTop(u+c*a-s*b,v+s*a+c*b,rect)))return false;
        // 通行图已经收进墙面和柜身。取轮廓内侧的点再查一次家具。
        const k=Math.max(0,1-.227/(Math.hypot(a,b)||1));
        return free(u+k*(c*a-s*b),v+k*(s*a+c*b),lv);
      };
      for(const a of [-body.tail,body.nose]){
        if(!check(a,0)||!check(a*.63,body.side*.734)||!check(a*.63,-body.side*.734))return false;
      }
      return check(0,body.side)&&check(0,-body.side);
    };
    // 空格也可能封在两个柜子与墙之间。只从操作点沿连续的半格走道寻找落脚处。
    const seen=new Set(),queue=[];
    const enter=(i,j)=>{
      const key=128*i+j,u=x+i*.5,v=y+j*.5;
      if(seen.has(key)||!H.inRoom(room,u,v)||!free(u,v,lv))return;
      seen.add(key);queue.push([i,j]);
    };
    enter(0,0);
    if(!queue.length)for(const [i,j] of [[-1,0],[1,0],[0,1],[0,-1]])enter(i,j);
    for(let n=0;n<queue.length;n++){
      const [i,j]=queue[n];
      enter(i-1,j);enter(i+1,j);enter(i,j-1);enter(i,j+1);
    }
    let best=null,cost=Infinity;
    for(let ring=0;ring<=(room.pod?9:5);ring++){
      if(ring*.5>cost)break;
      for(let i=-ring;i<=ring;i++)for(let j=-ring;j<=ring;j++){
        if(Math.max(Math.abs(i),Math.abs(j))!==ring||!seen.has(128*i+j))continue;
        const u=x+i*.5,v=y+j*.5,d=Math.hypot(u-spot.u,v-spot.v);
        if(d>(pr.annex?6.82:4.5)||!H.inRoom(room,u,v,.66)||!free(u,v,lv)||door(u,v,lv)||!clear(u,v))continue;
        const face=Math.atan2(spot.v-v,spot.u-u);
        for(const turn of [0,1,-1,2,-2,3,-3,4]){
          const score=Math.hypot(i,j)*.5+Math.abs(turn)*.102+d*.181;
          if(score>=cost)continue;
          const yaw=face+turn*Math.PI/4;
          if(supports(u,v,yaw)){
            best={...pr,at:[u,v,lv],spot:null,restYaw:yaw,restLift:rugAt(pr.room,u,v)};
            cost=score;
            break;
          }
        }
      }
    }
    return best;
  }
  const unit=(u,v)=>Math.hypot(u,v);
  // 入口、过门和吊篮的一步以内不站人。候选点覆盖码头、草地、沿树回廊和多个房间。
  const lawns=[[19,49],[29.5,49],[15.5,44],[34,44],[11.5,39],[37.5,39],[30,33],[18,33],[34,24],[14,24],
    [32,16],[16,15],[10,31],[40,33],[39,14],[11,13],[20,12],[27,9],[34,10],[14,34],[39,24],[7,24],
    [16,31,2],[32,31,2],[34,24,2],[19,34,2],[14,24,2],[24,14,2],[34,24,3],[24,34,3],[24,14,3],[14,24,3]];
  const circle=Array.from({length:16},(_,i)=>[Math.cos(i*Math.PI/8),Math.sin(i*Math.PI/8)]);
  const stays=p=>!p.held&&!p.inDen&&!p.inDoor&&!p.outing&&!p.d.trip;
  function local(p){
    const spot=p.isleSpot;
    if(spot&&p.ip)return {u:spot.u,v:spot.v,z:spot.z??p.ip.z,lv:p.ip.lv};
    return p.ip;
  }
  function spawn(p,{free,door,all,hero,start,prefer,omit,camera,blocked,returning,landing}){
    const at=prefer||start;
    const r=radius(p);
    const busy=[];
    for(const o of all){
      if(o===p||o===omit||!stays(o))continue;
      const q=local(o);
      if(q)busy.push([q.u,q.v,q.lv,r+radius(o)+(o===hero?.p?1.55:.64)]);
      if(returning&&o.iw&&['isleOut','emerge'].includes(o.action)){
        const at=o.iw.pts.at(-1);
        if(at)busy.push([at.u,at.v,at.lv,r+radius(o)+.51]);
      }
    }
    if(hero)busy.push([hero.u,hero.v,hero.lv,r+2.2]);
    if(camera)busy.push([camera.u,camera.v,camera.lv,r+1.63]);
    // 不挤开原有同伴，远处还有空地时先找能转身的一块。
    // 首选让前足、短腿与低腹都避开高花穗，原来已指定的过门点和主角位置不重排。
    // 只在第一轮找宽松位置时考虑可穿的草丛，住得拥挤时仍沿用原先的室内外退让规则。
    const body=restSize(p),parts={...walkingSize(p),h:height(p)};
    const roomForFeet=Math.max(r,body.side+.149,body.nose*.71,body.tail*.547)+
      (height(p)<2.86?.197:.112);
    const candidate=(u,v,lv,room)=>{
      if(!free(u,v,lv)||door(u,v,lv))return false;
      if(lv===1&&Math.abs(u-24)<1.68&&(v>43||v<10))return false;
      if(lv===1&&room>r&&!prefer&&p!==hero?.p&&P.CITY?.vergeClear&&!P.CITY.vergeClear(u,v,roomForFeet))return false;
      for(const [x,y,l,d]of busy)if(l===lv&&(x-u)**2+(y-v)**2<d*d)return false;
      if(landing&&!landing(u,v,lv))return false;
      for(let i=0;i<16;i+=2){
        if(!free(u+circle[i][0]*room,v+circle[i][1]*room,lv))return false;
      }
      // 拥挤时按真实的头、肩、臀、尾去试站。格子中央能过人，不能说明长吻或长尾能放下。
      // 体素未好时先用房间平面。最末轮才保留小房间内的单格落点容错。
      if(room>.181){
        const q={u,v,z:P.FORT?.Z?.[lv]??0,lv};
        for(let j=0;j<16;j+=2){
          const c=circle[j][0],s=circle[j][1];
          if(!free(u+c*parts.nose,v+s*parts.nose,lv)||!free(u-c*parts.tail,v-s*parts.tail,lv))continue;
          if(blocked&&facingRoom(parts,q,j*Math.PI/8,blocked)!==60)continue;
          return true;
        }
        return false;
      }
      return true;
    };
    if((p===hero?.p&&!prefer)||(!hero&&!prefer&&!busy.length))return [start.u,start.v,start.lv];
    for(const room of [r+.47,r*.62,.18]){
      if(prefer){
        if(candidate(at.u,at.v,at.lv,room))return [at.u,at.v,at.lv];
        for(let j=1;j<=6;j++)for(const [a,b] of circle){
          const x=at.u+a*j*.85,y=at.v+b*j*.85;
          if(candidate(x,y,at.lv,room))return [x,y,at.lv];
        }
      }
      if(landing)continue;
      for(const [x,y,lv=1] of lawns){
        if(candidate(x,y,lv,room))return [x,y,lv];
        for(let i=0;i<16;i+=2){
          const u=x+circle[i][0]*1.86,v=y+circle[i][1]*1.86;
          if(candidate(u,v,lv,room))return [u,v,lv];
        }
      }
      // 没有把伙伴数量限制在几个固定坐标。
      for(const lv of [1,2,3])for(let y=48;y>=1;y-=1.5)for(let x=3;x<47;x+=1.5){
        if(candidate(x,y,lv,room))return [x,y,lv];
      }
    }
    return null;
  }
  // 登岛第一次站定时，按身材和身边空地挑一个能放下鼻尖和尾巴的方向。
  // 只计算一次。散步、被抱起、坐椅和主动转向都由原有动作控制，不随相机追转。
  // 散步时的平面图没有窗楣和屋檐，不能只按鼻尖的草坪归属决定朝向。
  // 这里与抚摸伸头共用头部净宽。额外检查肩胛、臀部，以及闲立甩尾的左右余量。
  function facingRoom(parts,q,yaw,blocked){
    const {tail,nose,side,h}=parts,c=Math.cos(yaw),s=Math.sin(yaw);
    const clear=(x,y,low,high)=>!blocked(q.u+x*c-y*s,q.v+x*s+y*c,(q.z||0)+h*low,h*(high-low));
    const face=clear(nose*.901,0,.286,1.059)&&clear(nose*.71,side*.681,.286,1.059)&&
      clear(nose*.71,-side*.681,.286,1.059);
    const sweep=Math.min(.438,.139*tail+.085*side);
    const back=clear(-tail*.957,sweep,.121,.931)&&clear(-tail*.957,-sweep,.121,.931)&&
      clear(-tail*.718,side*.504,.134,.873)&&clear(-tail*.718,-side*.504,.134,.873);
    const body=clear(-tail*.412,side*.613,.163,.871)&&clear(-tail*.412,-side*.613,.163,.871)&&
      clear(nose*.482,side*.752,.177,.974)&&clear(nose*.482,-side*.752,.177,.974);
    return (face?24:0)+(back?17:0)+(body?19:0);
  }
  function initialFacing(p,q,base,others,actor,free,blocked){
    if(p.held||p.isleSpot||p.iw||p.sleeping||p.airborne||!q.lv)return base;
    const {nose,tail,side}=restSize(p),r=radius(p);
    const seed=q.u*1.823+q.v*3.149+side*18.745;
    const spread=.362+.254*(.5+.5*Math.sin(seed));
    const toward=actor?.q&&q.lv===actor.q.lv?Math.atan2(actor.q.v-q.v,actor.q.u-q.u):null;
    const buds=[];
    for(const o of others){
      if(p===o||!stays(o))continue;
      const b=o===actor?.p?actor.q:local(o);
      if(!b||b.lv!==q.lv||Math.abs(q.z-b.z)>2.51)continue;
      const d=radius(o);
      if((b.u-q.u)**2+(b.v-q.v)**2<(d+nose+tail+.691)**2)buds.push({u:b.u,v:b.v,r:d+.046});
    }
    const room=(x,y,s)=>{
      if(!free(x,y,q.lv))return false;
      if(q.lv===1&&P.CITY?.vergeClear&&!P.CITY.vergeClear(x,y,s))return false;
      return buds.every(b=>(x-b.u)**2+(y-b.v)**2>(b.r+s)**2);
    };
    const sign=Math.sin(seed*3.73)>0?1:-1;
    const parts=blocked?{...walkingSize(p),h:height(p)}:null;
    let angle=base,best=-Infinity;
    const options=[spread,-spread,spread+.357,-spread-.357,2.497,-2.497,1.094,-1.094,Math.PI,0];
    if(blocked)options.push(1.56,-1.56,2.013,-2.013,2.81,-2.81);
    if(blocked&&Math.max(parts.nose,parts.tail)>1.29){
      for(let j=0;j<8;j++)options.push(Math.atan2(Math.sin(j*Math.PI/4-base),Math.cos(j*Math.PI/4-base))*sign);
    }
    for(const k of options){
      const yaw=base+k*sign,c=Math.cos(yaw),s=Math.sin(yaw);
      const clear=(x,y,t)=>room(q.u+c*x-s*y,q.v+s*x+c*y,t);
      const head=clear(nose*.931,0,Math.min(r*.426,side*.443));
      const back=clear(-tail*.964,0,.179);
      const body=clear(nose*.521,side*.622,.145)&&clear(nose*.521,-side*.622,.145);
      const facing=toward==null?0:.609*Math.cos(toward-yaw);
      const score=(head?6:0)+(back?2:0)+(body?3:0)+facing-.184*Math.abs(k)-.252*Math.abs(Math.abs(k)-spread)
        +(Math.abs(k)===spread?.491:0)+.118*Math.sin(yaw*3.19+seed);
      // 满分候选已经出现时，朝向偏好更差的角度不用再做体素查询。
      if(score+(parts?60:0)<=best)continue;
      const value=score+(parts?facingRoom(parts,q,yaw,blocked):0);
      if(value>best){best=value;angle=yaw;}
    }
    return angle;
  }
  // 走动时尾端会从坐姿向身后展开。只给回身测量较大的轮廓，不影响睡位和室内座椅的尺寸。
  const spreadTail={cat:1.19,fox:1.657,pig:1.06,capybara:1,hedgehog:1.505,dragon:1.679,lion:2.067,
    tiger:2.408,snowleopard:2.08,arcticfox:1.27,fennec:1.085,cow:1.813,yak:1.974,otter:1.712,
    bat:.829,seal:1.611,octopus:.937,penguin:.783,albatross:1.675};
  function walkingSize(p){
    const {nose,tail,side}=restSize(p),id=p.d.species,k=p.scale3d||1;
    const tip=id==='pig'?.147:id==='octopus'?.109:id==='brownbear'?.095:.061;
    return {nose:nose+k*tip,side:side+k*.045,tail:Math.max(tail+.066*k,(spreadTail[id]||0)*k)};
  }
  // 看见前方空路再迈步。大回头先试尾端扫过的弧线，短弧擦墙而另一侧有余量时沿宽的一侧转。
  // 每段路只采一次。草花是选边依据，不能让走廊、台阶和家具附近的伙伴被锁住。
  const turnSweep=(p,q,face,diff,free)=>{
    const {nose,tail,side}=walkingSize(p),r=radius(p),lv=q.lv;
    const measure=a=>{
      const n=Math.max(4,Math.ceil(Math.abs(a)*Math.max(nose,tail)*2.4));
      let cost=0;
      for(let i=1;i<n;i++){
        const yaw=face+i*a/n,x=Math.cos(yaw),y=Math.sin(yaw);
        const score=(d,w,collision)=>{
          const u=q.u+d*x,v=q.v+d*y;
          if(!free(u,v,lv))cost+=collision;
          else if(lv===1&&P.CITY?.vergeClear&&!P.CITY.vergeClear(u,v,w))cost+=.65;
        };
        score(-tail,.116,21);
        score(-tail*.604,Math.min(side*.527,r*.391),16);
        score(nose,Math.min(side*.386,r*.412),19);
      }
      return cost;
    };
    const prefer=measure(diff);
    if(prefer===0)return diff;
    const around=diff-Math.sign(diff)*2*Math.PI;
    return measure(around)+2.1*(Math.abs(around)-Math.abs(diff))<prefer?around:diff;
  };
  // 大猫通过柱间时，肩线小于门宽，甩平的尾巴却可能比门还宽。
  // 先在门廊外找一个能容下整段弧线的转身点。只对实际收尾姿势用这一组较高、较短的尾端探针。
  function highTail(parts,at,yaw,wall){
    const {nose,side,h}=parts,c=Math.cos(yaw),s=Math.sin(yaw);
    const clear=(x,y,z,l)=>!wall(at.u+x*c-y*s,at.v+x*s+y*c,at.z+z*h,l*h);
    return clear(nose*1.042,0,.417,.637)&&
      clear(nose*.984,side*.543,.434,.623)&&clear(nose*.984,-side*.543,.434,.623)&&
      clear(nose*.862,side*.851,.461,.624)&&clear(nose*.862,-side*.851,.461,.624)&&
      clear(nose*.68,side*.647,.342,.656)&&
      clear(nose*.68,-side*.647,.342,.656)&&clear(0,0,.113,.759)&&
      // 高弯时靠尾梢一段偏到左胯之外，不能把它当成位置更低的臀部。
      clear(-nose*.529,0,.262,.987)&&clear(-nose*.641,side*.383,.725,.585)&&
      clear(-nose*.384,side*.548,.126,.687)&&
      clear(-nose*.384,-side*.548,.126,.687);
  }
  function curlAround(p,w,q,t,parts,wall,canWalk,all,actor){
    const face=p._3dYaw,target=[t.u,t.v],start=[q.u,q.v],lv=q.lv;
    // 胸膛落在空格中，并不保证鼻梁能从主人身前转过去。量过头颈轮廓再决定进退。
    const hero=actor?.q?.lv===lv&&Math.abs(actor.q.z-q.z)<2.46?actor.q:null;
    const avoid=(at,yaw)=>{
      if(!hero)return false;
      const x=hero.u-at.u,y=hero.v-at.v,c=Math.cos(yaw),s=Math.sin(yaw);
      const side=x*s-y*c,along=x*c+y*s;
      const head=Math.max(0,along-parts.nose*.726),tail=Math.min(0,along+parts.nose*.419);
      const space=parts.side*.815+.635;
      return head*head+tail*tail+side*side<space*space;
    };
    const attempt=(at,yaw,delta)=>{
      const steps=Math.max(1,Math.ceil(Math.abs(delta)*6.133));
      for(let i=0;i<=steps;i++){
        const a=yaw+i*delta/steps;
        if(avoid(at,a)||!highTail(parts,at,a,wall))return false;
      }
      return true;
    };
    // 有人挡在门前时先退回廊里收尾再转身。不倒上台阶，不穿过玩家或其他伙伴。
    for(const back of [false,true]){
      for(const side of [0,.315,-.315,.628,-.628,.756,-.756,.88,-.88]){
        const yaw=face+side,c=Math.cos(yaw),s=Math.sin(yaw);
        if(!attempt(q,face,side))continue;
        for(const dist of [.602,.821,1.083,1.29,1.433,1.583,1.716,1.824,1.914,2.061,2.214,2.386,2.58,3.016]){
          if(back&&dist>parts.nose+.43)break;
          const d=back?-dist:dist;
          const u=q.u+d*c,v=q.v+d*s,a={u,v,lv,z:q.z,elbow:true,back};
          if(avoid(a,yaw)||!canWalk(lv,start,[u,v])||!permits(p,q,u,v,all,actor)||!highTail(parts,a,yaw,wall))break;
          const dir=Math.atan2(t.v-v,t.u-u)-yaw;
          const turn=Math.atan2(Math.sin(dir),Math.cos(dir));
          if(!attempt(a,yaw,turn)||!canWalk(lv,[u,v],target))continue;
          const len=Math.hypot(t.u-u,t.v-v);
          w.pts.splice(w.i,0,a);w.len+=dist+len-Math.hypot(t.u-q.u,t.v-q.v);
          w.detours=(w.detours||0)+1;
          w.fold={at:a,to:t,exit:yaw+turn,until:w.d+dist+.521};
          p._3dFold={since:p.t,active:p.t};
          return side;
        }
      }
    }
    return null;
  }
  // 两柱之间允许顺着身子走，未必有位置原地掉头。按鼻尖、肩、臀和甩尾弧逐段试转。
  // 仅在领取新路段且已有主岛体素时尝试；原路可行时不为打开镜头或转身重寻整条路。
  function elbowRoom(p,w,q,t,angle,blocked,canWalk,all,actor,tip){
    const parts={...walkingSize(p),h:height(p)},run=Math.max(parts.nose,parts.tail);
    if(run<.78||Math.abs(angle)<.238||t.ramp)return angle;
    const face=p._3dYaw,sign=Math.sign(angle);
    const clear=(at,yaw)=>facingRoom(parts,at,yaw,blocked)===60;
    const turn=(at,yaw,d)=>{
      const n=Math.max(1,Math.ceil(Math.abs(d)*Math.min(run*1.862,4.87)));
      for(let i=1;i<=n;i++)if(!clear(at,yaw+d*i/n))return false;
      return true;
    };
    const spin=(at,yaw,d)=>{
      if(turn(at,yaw,d))return d;
      const around=d-Math.sign(d)*Math.PI*2;
      if(Math.abs(d)>1.164&&turn(at,yaw,around))return around;
      return null;
    };
    const direct=spin(q,face,angle);
    if(direct!=null)return direct;
    if(t.elbow||(w.detours||0)>1||!clear(q,face))return angle;
    if(['tiger','lion','snowleopard'].includes(p.d.species)){
      const start=curlAround(p,w,q,t,parts,tip||blocked,canWalk,all,actor);
      if(start!=null)return start;
    }
    // 进出窄处时先朝有余地的一面走一两步，给大幅掉头让出空地。
    // 两段都要沿本层的真实可行线，不允许踏过门、台阶或身边的其他伙伴。
    const lx=t.u-q.u,ly=t.v-q.v,distance=Math.hypot(lx,ly);
    for(const k of [0,-.323,.323,-.615,.615,-.946,.946]){
      const yaw=face+k*sign,c=Math.cos(yaw),s=Math.sin(yaw);
      if(k&&!turn(q,face,k*sign))continue;
      for(const len of [.756,1.312,1.827,2.406,2.891,3.46]){
        const dest={u:q.u+c*len,v:q.v+s*len,z:q.z,lv:q.lv,elbow:true};
        if(!canWalk(q.lv,[q.u,q.v],[dest.u,dest.v])||!clear(dest,yaw)||
           !permits(p,q,dest.u,dest.v,all,actor))break;
        const end=Math.atan2(t.v-dest.v,t.u-dest.u)-yaw,d=Math.atan2(Math.sin(end),Math.cos(end));
        if(spin(dest,yaw,d)==null||!canWalk(q.lv,[dest.u,dest.v],[t.u,t.v]))continue;
        w.pts.splice(w.i,0,dest);w.len+=len+Math.hypot(t.u-dest.u,t.v-dest.v)-distance;
        w.detours=(w.detours||0)+1;
        return k*sign;
      }
    }
    return angle;
  }
  function steer(p,w,q,dt,free,blocked,canWalk,all,actor,tip){
    const t=w.pts[w.i];
    w.turn=0;
    if(!t||t.ramp||t.lv!==q.lv||t.z!=null&&Math.abs(t.z-q.z)>.35)return 1;
    const dx=t.u-q.u,dy=t.v-q.v;
    if(dx*dx+dy*dy<1e-9)return 1;
    if(w.aim!==t){
      const direct=Math.atan2(dy,dx)-p._3dYaw;
      const diff=Math.atan2(Math.sin(direct),Math.cos(direct));
      const curve=Math.abs(diff)>1.27?turnSweep(p,q,p._3dYaw,diff,free):diff;
      w.bearing=w.fold?.to===t?w.fold.exit:p._3dYaw+(blocked?elbowRoom(p,w,q,t,curve,blocked,canWalk,all,actor,tip):curve);
      w.aim=w.pts[w.i];
    }
    if(w.fold&&w.d<w.fold.until&&p._3dFold){
      p._3dFold.active=p.t;
      if(p.t-p._3dFold.since<.154)return 0;
    }
    const delta=w.bearing-p._3dYaw,a=Math.abs(delta),speed=w.aim?.back?(w.run?.306:.533):1;
    if(a<1e-8){w.angular=0;return speed;}
    const limit=Math.min(7.16,5.44/Math.sqrt(radius(p)));
    w.angular=Math.min(limit,(w.angular||1.45)+dt*29.4,Math.max(.93,Math.sqrt(52*a)));
    w.turn=Math.sign(delta)*Math.min(a,dt*w.angular);
    w.turned=(w.turned||0)+Math.abs(w.turn);
    p._3dYaw+=w.turn;
    // 脚下里程和原地换脚分开。肩线没转过来时不得背着目的地迈步。
    const k=Math.min(1,Math.max(0,(.808-a+Math.abs(w.turn))/.705));
    return speed*k*k*(3-2*k);
  }
  // 玩家的步行体素只需知道一格能否站；小动物的爪尖要贴到 .08 高的木板和 .24 高的花房石面。
  // 主岛原网格与可搬家具层分开索引。几何换代时只重做变化的一层，不在角色上缓存旧的地形。
  // 无同行者时不额外扫描主岛。极简模式当前可能只显示主角，预备展开时需要计入家里的伙伴。
  function hasCompanion(){
    const G=P.G;
    if(!G||G.save?.settings?.pet3d===false||G.save?.settings?.allAway)return false;
    const main=P.mainPet?.();
    return G.pets?.length>1||!!main&&!!G.all?.some(q=>q!==main&&!q.d.hidden&&!q.d.wild&&!q.d.trip&&q.d.ownHome==='castle');
  }
  // gateBuilder 在城堡原网格上调用同一份函数。Worker 内按一遍完成，不依赖窗口与存档。
  // 无 Worker 和家具替换时才由主线程分帧补建。每条索引只存三角起点和同格下一项。
  function floorIndex(m,until,mat,levels,d,first,last){
    const src=m.p,tag=m.m;
    if(!d)d={src,tags:tag,wind:m.w,length:src.length,checked:0,bins:new Uint32Array(72*72*3),hot:[],refs:[],n:0};
    if(d.checked>=src.length)return d;
    const push=(id,t)=>{
      const n=d.n++,slot=n>>12,i=(n&4095)*2;
      const p=d.refs[slot]||(d.refs[slot]=new Uint32Array(8192));
      p[i]=t;p[i+1]=d.bins[id];d.bins[id]=n+1;
    };
    // 归一的 .32 高窗容纳石板、泥、布垫和细木边。太陡的面不能成为落脚面。
    const local=first!=null,end=local?last:src.length;
    if(!local&&!d.hint){
      const h=m.courtHint;
      if(h?.scope&&h.size>0&&h.src===src&&h.tags===tag&&h.wind===m.w&&h.scope.length===6*Math.ceil(src.length/h.size)){
        d.hint=h;d.used=new Uint8Array(h.scope.length/6);
      }
    }
    const size=d.hint?.size||src.length;
    let i=local?first:d.checked;
    outer:while(i<end){
      const n=Math.floor(i/size),stop=Math.min(end,(n+1)*size);
      if(d.used?.[n]){i=stop;continue;}
      for(;i<stop;i+=9){
        if(until!==Infinity&&i!==d.checked&&(i/9&511)===0&&(i-d.checked>=589824||performance.now()>=until))break outer;
        const h=src[i+2],lv=h>22?3:h>7?2:1,base=levels[lv];
        if(h<base-.287||h>base+.342)continue;
        const k=tag[i/3]%32;
        if(k===mat.leaf||k===mat.glass||k===mat.water||k===mat.glow||k===mat.lake||m.w?.[i/3]>0)continue;
        const x=src[i],y=src[i+1],a=src[i+3],b=src[i+4],c=src[i+6],e=src[i+7];
        const l=src[i+5]-h,r=src[i+8]-h,du=a-x,dv=b-y,s=c-x,t=e-y;
        const det=du*t-dv*s;
        if(Math.abs(det)<.004||Math.abs(l)>.387||Math.abs(r)>.387)continue;
        const sx=t*l-dv*r,sy=du*r-s*l;
        if(sx*sx+sy*sy>1.71*det*det)continue;
        const left=Math.max(0,Math.floor(Math.min(x,a,c))+8),right=Math.min(71,Math.floor(Math.max(x,a,c))+8);
        const low=Math.max(0,Math.floor(Math.min(y,b,e))+8),high=Math.min(71,Math.floor(Math.max(y,b,e))+8);
        for(let v=low;v<=high;v++)for(let u=left;u<=right;u++)push(u+72*(v+72*(lv-1)),i);
      }
    }
    if(!local){
      d.checked=i;
      if(i>=d.length&&d.hint){
        if(m.courtHint===d.hint)m.courtHint=null;
        d.hint=d.used=d.task=d.rooms=null;
      }
    }
    return d;
  }
  // 单人入岛时只留网格原有的分片范围。开领养手册先算身边，伙伴从别的入口
  // 加入或立刻出现在远处，也按实际落点补齐一圈。整块标记并跳过已算条目，不重复入表。
  function footprint(d,q,until){
    if(!d||d.checked>=d.length)return true;
    const h=d.hint;
    if(!h||!q||q.lv<1||q.lv>3)return false;
    const x=Math.round(q.u),y=Math.round(q.v),z=P.FORT.Z[q.lv];
    if(!Number.isFinite(x+y+z))return false;
    if(d.rooms?.some(a=>a.x===x&&a.y===y&&a.z===z))return true;
    const radius=3.094,size=h.size,scope=h.scope;
    const left=(x-radius)*16,right=(x+radius)*16,lo=(y-radius)*16,hi=(y+radius)*16;
    const low=(z-.29)*16,high=(z+.35)*16;
    const m={p:d.src,m:d.tags,w:d.wind};
    const task=d.task&&d.task.x===x&&d.task.y===y&&d.task.z===z?d.task:(d.task={x,y,z,i:0});
    for(let k=task.i;k<scope.length;k+=6){
      const n=k/6;
      if(d.used[n]||scope[k]>right||scope[k+3]<left||scope[k+1]>hi||scope[k+4]<lo||
        scope[k+2]>high||scope[k+5]<low)continue;
      const first=Math.max(n*size,d.checked),last=Math.min(d.length,(n+1)*size);
      if(first>=last)continue;
      if(until!==Infinity&&performance.now()>=until){task.i=k;return false;}
      floorIndex(m,Infinity,P.g3.MAT,P.FORT.Z,d,first,last);
      d.used[n]=1;
    }
    (d.rooms||=[]).push({x,y,z});
    d.task=null;
    return true;
  }
  // 面板在场时才使用空闲时间。窗口关闭、换岛和改建后不继续为旧网格计算。
  function prepareFeet(m,here,stillOpen){
    if(!m?.p?.length||!m.m||m.courtDeck||!P.FORT||!P.g3)return;
    const idle=window.requestIdleCallback;
    const next=()=>idle?window.requestIdleCallback(step,{timeout:175}):window.requestAnimationFrame?.(()=>step(null));
    function step(deadline){
      if(!stillOpen())return;
      const left=deadline&&!deadline.didTimeout?deadline.timeRemaining():1.3;
      if(left<.74){next();return;}
      const until=performance.now()+Math.min(1.06,left*.548);
      const d=deckFor(m,performance.now());
      if(!d)return;
      if(footprint(d,here(),until))deckFor(m,until);
      const furn=performance.now()<until?deckFor(m.fitting?.mesh,until):null;
      if(d.checked<d.length||furn&&furn.checked<furn.length)next();
    }
    next();
  }
  const floors=new WeakMap();
  function deckFor(m,until){
    if(!m?.p?.length||!m.m)return null;
    let index=floors.get(m);
    if(!index&&m.courtDeck){
      index=m.courtDeck;
      m.courtDeck=null;
      floors.set(m,index);
    }
    const reuse=index&&index.src===m.p&&index.tags===m.m&&index.wind===m.w&&index.length===m.p.length;
    if(reuse&&index.checked>=index.length)return index;
    const d=floorIndex(m,until,P.g3.MAT,P.FORT.Z,reuse?index:null);
    if(d!==index)floors.set(m,d);
    return d;
  }
  function sample(table,lv,u,v,base){
    if(!table)return -Infinity;
    // 上界开区间，防止横跨边界的四分之一格在另一区域补齐前确立不完整的缓存。
    if(table.checked<table.length&&!table.rooms?.some(a=>Math.abs(u-a.x)<3&&Math.abs(v-a.y)<3&&P.FORT.Z[lv]===a.z))return -Infinity;
    const x=Math.floor(u)+8,y=Math.floor(v)+8,src=table.src;
    if(x<0||x>71||y<0||y>71)return -Infinity;
    const list=table.bins[x+72*(y+72*(lv-1))];
    if(!list)return -Infinity;
    // 露台木缝和海豹后蹼的径向样点很多。只在脚下细分四分之一格，格外的三角形跳过。
    // 限量保留最近的格子，跨层或家具替换时绝不复用旧表。每条射线仍按实际三角形逐一求交。
    const X=Math.floor(4*u),Y=Math.floor(4*v),id=X+32+288*(Y+32+288*lv),slot=(id^(id>>10))&1023;
    let cache=table.hot[slot];
    if(!cache||cache.key!==id){
      const left=X*.25-.001,right=left+.252,low=Y*.25-.001,high=low+.252;
      if(!cache)table.hot[slot]=cache={faces:[]};
      cache.key=id;const faces=cache.faces;let n=0;
      for(let k=list;k;){
        const p=table.refs[(k-1)>>12],j=((k-1)&4095)*2,i=p[j];k=p[j+1];
        if(src[i]<left&&src[i+3]<left&&src[i+6]<left||src[i]>right&&src[i+3]>right&&src[i+6]>right||
           src[i+1]<low&&src[i+4]<low&&src[i+7]<low||src[i+1]>high&&src[i+4]>high&&src[i+7]>high)continue;
        faces[n++]=i;
      }
      cache.n=n;
    }
    let z=-Infinity;
    for(let j=0;j<cache.n;j++){
      const i=cache.faces[j];
      const h=src[i+2],l=src[i+5],r=src[i+8];
      if(h<=z&&l<=z&&r<=z)continue;
      const a=src[i],b=src[i+1],c=src[i+3]-a,d=src[i+4]-b,e=src[i+6]-a,f=src[i+7]-b;
      const inv=1/(c*f-d*e),du=u-a,dv=v-b;
      const s=(du*f-dv*e)*inv,t=(c*dv-d*du)*inv;
      if(s<-.00001||t<-.00001||s+t>1.00001)continue;
      const top=h+(l-h)*s+(r-h)*t;
      if(top>z&&top<base+.347)z=top;
    }
    return z;
  }
  function deck(m,budget=.72){
    if(!m||!P.FORT||!P.g3)return null;
    const end=performance.now()+budget,main=deckFor(m,end),furn=deckFor(m.fitting?.mesh,end);
    if(!main)return null;
    return {main,furn,ready:main.checked>=main.length&&(!furn||furn.checked>=furn.length)};
  }
  // 主室、花廊、花房到门厅的短桥、外缘平台和泥地的初始支撑。无需等待主岛索引。
  function basePlane(q){
    const F=P.FORT,C=P.CITY,{u,v,lv,z}=q;
    if(!F||!C||lv!==1)return z;
    const [x,y,r]=F.RM.green.c,dx=u-x,dy=v-y;
    if(dx*dx+dy*dy<(r+.116)**2)return F.roomGround('green')-.012;
    const ax=24-x,ay=40.4-y,D=Math.hypot(ax,ay),at=(dx*ax+dy*ay)/D;
    if(at>r-.356&&at<D-r+.263&&Math.abs(ax*dy-ay*dx)<D*1.624)
      return .181-.042*Math.max(0,Math.min(1,(at-r)/(D-r*2)));
    for(const m of F.MODS)if(F.inMod(m,u,v))return m.kind==='patio'?.084:.081;
    if((u-24)**2+(v-24)**2<11.649**2||F.roomAt(u,v,lv))return z;
    const bank=C.verge(u,v);
    return bank<-.14?.062:bank<.271?-.08-.25*bank:C.GT;
  }
  function footing(q,d){
    const {u,v,z,lv}=q;
    if(!lv||lv<1||lv>3||Math.abs(z-P.FORT.Z[lv])>.002)return z;
    if(!d?.ready)return basePlane(q);
    const top=Math.max(sample(d.main,lv,u,v,z),sample(d.furn,lv,u,v,z));
    return Number.isFinite(top)?top:basePlane(q);
  }
  // 建表前按露台本身的斜边两端取样。看海露台和沿岸栈道交界各用一根高出板面的压条。
  function threshold(q,root){
    const F=P.FORT;
    if(q.lv!==1||!F.MD)return null;
    const rows=[];
    for(const m of [F.MD.seaview,F.MD.bower]){
      if(!m||!F.inMod(m,q.u,q.v,-2.8))continue;
      const A=m.poly[1],B=m.poly[2];
      const U=B[0]-A[0],V=B[1]-A[1],w=m.read?.114:.093;
      rows.push({A,U,V,D:U*U+V*V,w:w*w});
    }
    if(!rows.length)return null;
    return (x,y)=>{
      for(const {A,U,V,D,w} of rows){
        const a=x-A[0],b=y-A[1],t=U*a+V*b,c=V*a-U*b;
        if(t>=0&&t<=D&&c*c<=D*w)return .122;
      }
      return root;
    };
  }
  function support(d,p,q){
    if(!q.lv||q.lv<1||q.lv>3||!P.FORT||Math.abs(q.z-P.FORT.Z[q.lv])>.002||
      p.airborne||p.held||p.isleSpot||p.inBed||p.iw?.pts?.[p.iw.i]?.ramp)return;
    const {z,lv}=q;
    if(d&&!d.ready&&footprint(d.main,q,Infinity)){
      const b=d.furn;
      if(b&&b.checked<b.length)floorIndex({p:b.src,m:b.tags,w:b.wind},Infinity,P.g3.MAT,P.FORT.Z,b);
      d={...d,ready:true};
    }
    const root=footing(q,d);
    const at=d?.ready?(u,v)=>{
      const ground=Math.max(sample(d.main,lv,u,v,z),sample(d.furn,lv,u,v,z));
      return Number.isFinite(ground)?ground:root;
    }:threshold(q,root);
    return {root,at};
  }
  function lens(p,q,eye){
    const dx=q.u-eye[0],dy=q.v-eye[1],z=eye[2]-(q.z||0);
    return z>=-.32&&z<height(p)+.5&&dx*dx+dy*dy<(radius(p)+.34)**2;
  }
  // 同伴也在走，先前预留的临时拐点可能被别人占去。等一小会儿再按当前空隙试让一步。
  // 只替换避让点，不能删掉楼梯或导航里原有的转角。走出半个身位就交回原步长和让行动作。
  function slipPast(p,w,q,all,free,canWalk,actor,avoid){
    if(Math.max(w.pause||0,w.bump||0)<.366||w.t<(w.slipAt||0)||(w.slips||0)>=2)return false;
    w.slipAt=w.t+.532;
    let i=w.i;
    while(w.pts[i]?.veer)i++;
    const target=w.pts[i],lv=q.lv;
    if(!target||target.ramp||target.lv!==lv||target.z!=null&&Math.abs(target.z-q.z)>.35)return false;
    const {dx,dy,space,b,side}=avoid,d=unit(dx,dy),r=radius(p);
    if(d<.001||unit(target.u-b.u,target.v-b.v)<space-.102)return false;
    const x=dx/d,y=dy/d,away=side>=0?-1:1;
    for(const turn of [away,-away]){
      // 先沿切线挪开，等有了肩宽再绕过相遇点。窄处无法让路就仍在原地等。
      const along=Math.min(unit(target.u-q.u,target.v-q.v),d+.82*space);
      for(const scale of [1.122,1.448,.862]){
        const dist=turn*(space*scale+.149);
        const a={u:q.u-y*dist,v:q.v+x*dist,lv,veer:true};
        const c={u:a.u+x*along,v:a.v+y*along,lv,veer:true};
        if(!free(a.u,a.v,lv)||!free(c.u,c.v,lv)||!permits(p,q,a.u,a.v,all,actor)||
           !permits(p,q,c.u,c.v,all,actor))continue;
        const safe=(from,to)=>{
          if(!canWalk(lv,[from.u,from.v],[to.u,to.v]))return false;
          const X=to.u-from.u,Y=to.v-from.v,L=X*X+Y*Y||1;
          for(const o of all){
            if(o===p||!stays(o))continue;
            const at=o===actor?.p?actor.q:local(o);
            if(!at||at.lv!==lv||Math.abs(at.z-q.z)>2.42)continue;
            const u=at.u-from.u,v=at.v-from.v,r0=radius(o)+r+.058;
            const f=Math.max(0,Math.min(1,(u*X+v*Y)/L));
            if(f>.006&&(u-f*X)**2+(v-f*Y)**2<r0*r0)return false;
          }
          return true;
        };
        if(!safe(q,a)||!safe(a,c)||!canWalk(lv,[c.u,c.v],[target.u,target.v]))continue;
        let prev=q;
        for(let j=w.i;j<=i;j++){const t=w.pts[j];w.len-=unit(t.u-prev.u,t.v-prev.v);prev=t;}
        w.len+=Math.abs(dist)+along+unit(c.u-target.u,c.v-target.v);
        w.pts.splice(w.i,i-w.i,a,c);w.slips=(w.slips||0)+1;
        w.bump=w.pause=0;return true;
      }
    }
    return false;
  }
  // 走廊让行。预测同层下一段是否会有交叉，绕到空地后再回到原线路。
  function pass(p,w,q,all,free,canWalk,actor){
    const t=w.pts[w.i];
    if(!t||all.length<2||t.lv!==q.lv||t.ramp||t.z!=null&&Math.abs(t.z-q.z)>.35)return true;
    const len=unit(t.u-q.u,t.v-q.v);
    if(len<.08)return true;
    const x=(t.u-q.u)/len,y=(t.v-q.v)/len,r=radius(p),lv=q.lv;
    let nearest=Infinity,avoid;
    for(const o of all){
      if(o===p||!stays(o))continue;
      const b=o===actor?.p?actor.q:local(o);
      if(!b||lv!==b.lv||Math.abs(q.z-b.z)>2.4)continue;
      const dx=b.u-q.u,dy=b.v-q.v,along=dx*x+dy*y,space=r+radius(o)+.158;
      if(along<=.002||along>Math.min(len+space,space+1.02)||along>=nearest)continue;
      const side=dy*x-dx*y;
      if(Math.abs(side)>space-.04||unit(dx-x*Math.min(along,len),dy-y*Math.min(along,len))>=space-.02)continue;
      nearest=along;avoid={side,space,along,dx,dy,b,o};
    }
    if(!avoid){w.pause=0;return true;}
    if(slipPast(p,w,q,all,free,canWalk,actor,avoid))return true;
    const {side,space,along,dx,dy,b,o}=avoid;
    // 大幅绕路优先在身前空地完成，不能靠侧移穿墙。
    if(!t.veer && (w.replans||0)<5 && (w.tryAt==null||w.t>=w.tryAt)){
      w.tryAt=w.t+.27;
      const away=side>=0?-1:1;
      for(const s of [away,-away]){
        const offset=space+.35,forward=Math.max(0,along-space*.77);
        const u=q.u+x*forward-y*s*offset,v=q.v+y*forward+x*s*offset;
        const tail=Math.max(0,Math.min(along+space*.6,len)-forward);
        const end=[u+tail*x,v+tail*y];
        if(!free(u,v,lv)||!free(...end,lv)||!canWalk(lv,[q.u,q.v],[u,v])||
          !canWalk(lv,[u,v],end)||!canWalk(lv,end,[t.u,t.v]))continue;
        if(all.some(c=>c!==p&&c!==o&&c.ip?.lv===lv&&stays(c)&&
          unit(c.ip.u-u,c.ip.v-v)<r+radius(c)))continue;
        const add=[{u,v,lv,veer:true}];
        if(tail>.24)add.push({u:end[0],v:end[1],lv,veer:true});
        w.replans=(w.replans||0)+1;
        w.pts.splice(w.i,0,...add);w.len+=unit(u-q.u,v-q.v)+tail+unit(t.u-end[0],t.v-end[1])-len;
        w.pause=0;return true;
      }
    }
    // 目标被占用就停在身边，下一次决策再试。两者不会昂首相撞或无限奔跑。
    if(unit(dx,dy)>space+.14)return true;
    return false;
  }
  // 让行也必须通过最终的小步测试。两只伙伴同时转向，或折线拐弯时同时出现第三只，也不会挤进对方。
  function permits(p,q,u,v,all,actor){
    const r=radius(p);
    for(const o of all){
      if(o===p||!stays(o))continue;
      const b=o===actor?.p?actor.q:local(o);
      if(!b||q.lv!==b.lv||Math.abs(q.z-b.z)>2.45)continue;
      const gap=r+radius(o)+.04,after=(u-b.u)**2+(v-b.v)**2;
      if(after>=gap*gap)continue;
      if(after+1e-8<(q.u-b.u)**2+(q.v-b.v)**2)return false;
    }
    return true;
  }
  P.HOME_PETS={permits,steer,walkingSize,deck,footing,support,hasCompanion,floorIndex,prepareFeet,profile,restSize,restAt,height,radius,stride,spawn,initialFacing,local,lens,pass,sizes};
})();
