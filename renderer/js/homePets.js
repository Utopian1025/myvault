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
  const stays=p=>!p.held&&!p.inDen&&!p.outing&&!p.d.trip;
  function local(p){
    const spot=p.isleSpot;
    if(spot&&p.ip)return {u:spot.u,v:spot.v,z:spot.z??p.ip.z,lv:p.ip.lv};
    return p.ip;
  }
  function spawn(p,{free,door,all,hero,start,prefer,omit,camera}){
    const at=prefer||start;
    const r=radius(p);
    const busy=[];
    for(const o of all){
      if(o===p||o===omit||!stays(o))continue;
      const q=local(o);
      if(q)busy.push([q.u,q.v,q.lv,r+radius(o)+(o===hero?.p?1.55:.64)]);
    }
    if(hero)busy.push([hero.u,hero.v,hero.lv,r+2.2]);
    if(camera)busy.push([camera.u,camera.v,camera.lv,r+1.63]);
    // 不挤开原有同伴，远处还有空地时先找能转身的一块。
    const candidate=(u,v,lv,room)=>{
      if(!free(u,v,lv)||door(u,v,lv))return false;
      if(lv===1&&Math.abs(u-24)<1.68&&(v>43||v<10))return false;
      for(const [x,y,l,d]of busy)if(l===lv&&(x-u)**2+(y-v)**2<d*d)return false;
      for(let i=0;i<16;i+=2){
        if(!free(u+circle[i][0]*room,v+circle[i][1]*room,lv))return false;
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
  function lens(p,q,eye){
    const dx=q.u-eye[0],dy=q.v-eye[1],z=eye[2]-(q.z||0);
    return z>=-.32&&z<height(p)+.5&&dx*dx+dy*dy<(radius(p)+.34)**2;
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
  P.HOME_PETS={permits,profile,restSize,restAt,height,radius,stride,spawn,local,lens,pass,sizes};
})();
