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
  P.HOME_PETS={permits,profile,height,radius,stride,spawn,local,lens,pass,sizes};
})();
