// 遗城的水道。跟游和手动游泳都使用同一套身体与真实地形，松手即可接管。
(function(){
  'use strict';
  const P=window.PP;
  const D=P.CITY_CHANNELS;
  if(!D)return;
  const {n,depth,step,origin,lower}=D,area=n*n,len=area*depth;
  const offsets=[1,-1,n,-n,area,-area];
  const ring=Array.from({length:12},(_,i)=>[.302*Math.cos(i*Math.PI/6),.302*Math.sin(i*Math.PI/6)]);
  ring.push([0,0]);
  const pos=i=>[origin+step*(i%n),origin+step*(Math.floor(i/n)%n),lower+step*Math.floor(i/area)];
  const xyz=p=>[p.u,p.v,p.z];
  const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],(a[2]-b[2])*1.155/2.83);
  let edges,work,field;
  function read(){
    if(edges)return;
    const raw=atob(D.encoded),data=new Uint8Array(len);
    let j=0;
    for(let i=0;i<raw.length;i+=2){
      const end=j+raw.charCodeAt(i);
      data.fill(raw.charCodeAt(i+1),j,end);
      j=end;
    }
    if(j!==len||!data[D.exit])throw Error('水道测绘表不完整');
    edges=data;work=new Int32Array(len);
  }
  const empty=(V,x,y,z)=>{
    if(!P.CITY.inBasin(x,y,.31)||z<P.CITY.FLOOR-.05||z>P.CITY.WL+.06)return false;
    if(!V)return true;
    if(V.sweep)return !V.sweep(x,y,z,ring);
    for(const [dx,dy] of ring){
      for(let k=.069;k<=1.36;k+=.204)if(V.solid(x+dx,y+dy,z+k))return false;
      if(V.solid(x+dx,y+dy,z+1.312))return false;
    }
    return true;
  };
  // 从键盘移动中间态连接到预计算网格时，沿真实体积再探一遍。允许从擦碰墙角处退出来。
  function freeRay(V,a,b){
    const du=b[0]-a[0],dv=b[1]-a[1],dz=b[2]-a[2];
    if(V?.corridor){
      if(!empty(V,...b))return false;
      const n=Math.ceil(Math.max(Math.abs(du),Math.abs(dv))/.21);
      for(let i=1;i<n;i++)if(!P.CITY.inBasin(a[0]+du*i/n,a[1]+dv*i/n,.31))return false;
      // 自己游到贴墙处时真实半径仍是安全的，不能让更大的余量把人锁在原地。
      return V.corridor(a,b,empty(V,...a)?ring:[]);
    }
    const steps=Math.ceil(Math.max(Math.abs(du),Math.abs(dv),Math.abs(dz))/.12);
    for(let i=1;i<=steps;i++){
      const f=i/steps;
      if(!empty(V,a[0]+du*f,a[1]+dv*f,a[2]+dz*f))return false;
    }
    return true;
  }
  function clearLook(V,a,b){
    if(!V)return true;
    const du=b[0]-a[0],dv=b[1]-a[1],dz=b[2]-a[2];
    const steps=Math.max(1,Math.ceil(Math.hypot(du,dv,dz)/.145));
    for(let i=0;i<steps;i++){
      const t=i/steps;
      if(V.solid(a[0]+du*t,a[1]+dv*t,a[2]+dz*t))return false;
    }
    return true;
  }
  function near(p,r,cb){
    const x=Math.round((p[0]-origin)/step),y=Math.round((p[1]-origin)/step);
    const z=Math.round((p[2]-lower)/step);
    for(let k=Math.max(0,z-r);k<=Math.min(depth-1,z+r);k++){
      for(let j=Math.max(0,y-r);j<=Math.min(n-1,y+r);j++){
        for(let i=Math.max(0,x-r);i<=Math.min(n-1,x+r);i++){
          const at=k*area+j*n+i;
          if(edges[at])cb(at,pos(at));
        }
      }
    }
  }
  // 同一座城的静态采样点只算一次；楼板或家具重建后 V 也会更新。
  const anchors=new WeakMap();
  function goal(site,V){
    read();
    if(site.key==='exit')return D.exit;
    const {u,v}=site;
    const h=site.z??(P.CITY.groundZ(u,v)+3.5);
    const relic=!!site.relic,view=site.look;
    const old=anchors.get(V||D)?.get(site);
    if(old&&old.u===u&&old.v===v&&old.h===h&&view===old.view)return old.best;
    let best=-1,cost=Infinity;
    near([u,v,h],relic||view?6:4,(i,p)=>{
      const d=Math.hypot(u-p[0],v-p[1]),dz=p[2]-h;
      if(relic&&(d<1.6||d>3.38||Math.abs(dz-2.08)>1.87))return;
      if(!relic&&(d>2.24||Math.abs(dz)>2.43))return;
      const score=relic?Math.abs(d-2.34)+.45*Math.abs(dz-2.09):d+.5*Math.abs(dz);
      if(score>=cost)return;
      if((relic||view)&&!clearLook(V,[p[0],p[1],p[2]+.75],view||[u,v,h+1.75]))return;
      cost=score;best=i;
    });
    if(!anchors.has(V||D))anchors.set(V||D,new WeakMap());
    anchors.get(V||D).set(site,{u,v,h,view,best});
    return best;
  }
  function lengths(end){
    if(field?.end===end)return field.steps;
    const steps=field?.steps||new Int16Array(len);
    steps.fill(-1);
    let i=0,tail=1;
    work[0]=end;steps[end]=0;
    while(i<tail){
      const a=work[i++],edge=edges[a];
      for(let j=0;j<6;j++)if(edge&(1<<j)){
        const b=a+offsets[j];
        if(steps[b]>=0)continue;
        work[tail++]=b;
        steps[b]=steps[a]+1;
      }
    }
    field={end,steps};
    return steps;
  }
  function joint(p,V,steps){
    // 重心取近点，等距时优先走向目的地。远离通道的封闭空间不伪造直线。
    let best=-1,cost=Infinity;
    function probe(k,x){
      const d=Math.hypot(p[0]-x[0],p[1]-x[1],(p[2]-x[2])*.87);
      const score=d+.131*steps[k];
      if(score>=cost||steps[k]<0||d>2.8||!freeRay(V,p,x))return;
      cost=score;best=k;
    }
    near(p,1,probe);
    if(best<0)near(p,3,probe);
    return best;
  }
  function turns(start,end,steps){
    const to=pos(end),path=[pos(start)];
    let a=start,last=-1;
    while(a!==end){
      let take=-1,best=Infinity;
      const edge=edges[a];
      for(let j=0;j<6;j++)if(edge&(1<<j)){
        const b=a+offsets[j];
        if(steps[b]!==steps[a]-1)continue;
        const q=pos(b),cost=dist(q,to)+(j===last?0:.65);
        if(cost<best){best=cost;take=j;}
      }
      if(take<0)return [];
      if(last>=0&&last!==take)path.push(pos(a));
      last=take;a+=offsets[take];
    }
    if(end!==start)path.push(to);
    return path;
  }
  // 用完整的游泳体积逐段试探。直街和广场可斜过，门拱及楼梯仍留出换深度的折点。
  function smooth(points,V){
    if(points.length<3)return points;
    const route=[points[0]];
    let i=0;
    while(i<points.length-1){
      const a=points[i];
      let next=i+1;
      for(let k=Math.min(points.length-1,i+7);k>i+1;k--){
        const b=points[k],rise=Math.abs(b[2]-a[2]);
        if(rise>1.65&&Math.hypot(b[0]-a[0],b[1]-a[1])>.69)continue;
        if(freeRay(V,a,b)){next=k;break;}
      }
      i=next;route.push(points[i]);
    }
    return route;
  }
  function routeFrom(points,site,start,end,endAt,V){
    const first=points[0];
    let length=0;
    for(let k=1;k<points.length;k++)length+=dist(points[k-1],points[k]);
    const at=length<(site.look?.39:.79)&&Math.abs(first[2]-endAt[2])<(site.look?.46:1.07)&&freeRay(V,first,endAt)&&
      (!site.look||clearLook(V,[first[0],first[1],first[2]+.75],site.look));
    return {points,at,start,end,endAt,length,site};
  }
  // 当游动仍在这一段的范围内，保持同一个下一站。避免每越过一格都切换罗盘方向。
  function followSegment(p,V,r){
    const a=xyz(p),points=r.points;
    let j=1;
    const x=points[0],y=points[1];
    const moved=dist(a,x),d=dist(a,y),before=dist(x,y);
    if(d>before+.43||moved>2.1||moved+d>before+.79)return null;
    if(j+1<points.length&&d<.48&&Math.abs(a[2]-y[2])<.69){
      const b=points[j+1];
      if(freeRay(V,a,b))j++;
      else{
        // 手动松键通常停在转角前后几厘米。从这里到整条街的终点可能会擦到
        // 远处的窗沿。先接回街内较近的一段，避免罗盘要求玩家退回同一个点。
        const span=dist(y,b);
        for(let step=Math.min(1.6,span*.77);step>.22;step*=.51){
          const w=step/span,mid=y.map((p,k)=>p+(b[k]-p)*w);
          if(freeRay(V,a,mid)&&freeRay(V,mid,b))
            return routeFrom([a,mid,...points.slice(2)],r.site,r.start,r.end,r.endAt,V);
        }
        if(!freeRay(V,a,y))return null;
      }
    }else if(!freeRay(V,a,y))return null;
    return routeFrom([a,...points.slice(j)],r.site,r.start,r.end,r.endAt,V);
  }
  function plan(q,site,V,tidy=false){
    if(!q||!site||![q.u,q.v,q.z].every(Number.isFinite))return null;
    const first=xyz(q),end=goal(site,V);
    if(end<0)return null;
    const steps=lengths(end),start=joint(first,V,steps);
    if(start<0)return null;
    const corners=turns(start,end,steps);
    if(!corners.length)return null;
    // 去掉刚刚游过的折点。不要用穿墙的斜线合并上下楼层，也不能隔楼板判定抵达。
    const endAt=pos(end);
    let j=0;
    while(j+1<corners.length&&dist(first,corners[j])<.92&&freeRay(V,first,corners[j+1]))j++;
    const points=[first,...corners.slice(j)];
    return routeFrom(tidy?smooth(points,V):points,site,start,end,endAt,V);
  }
  function current(f,V,now){
    if(!f||!f.under||!f.beacon||!V)return null;
    const p=f.q,c=f._channel;
    let route;
    if(c?.site===f.beacon&&c.version===V.version){
      const diff=Math.abs(c.u-p.u)+Math.abs(c.v-p.v)+Math.abs(c.z-p.z);
      if(diff<.008||c.route&&now-c.time<91&&diff<.93&&dist(xyz(p),c.route.points[1])>.38)return c.route;
      if(c.route)route=followSegment(p,V,c.route);
    }
    if(!route)route=plan(p,f.beacon,V,true);
    f._channel={route,u:p.u,v:p.v,z:p.z,site:f.beacon,version:V.version,time:now};
    return route;
  }
  // 按住才跟游。这里仅建议本帧的游动向量，移动仍需接受实际身体、地板与水界逐小步检查。
  function strokes(f,V,dt,speed,now){
    const nav=current(f,V,now),p=f.q;
    if(!nav||!f.under)return null;
    const key=nav.site.key;
    let aim=nav.points[1],look=false,finish=false;
    if(nav.at){
      if(key==='exit'){
        if(f.atPond)return {stop:true};
        aim=[p.u,p.v,P.CITY.WL-1.19];
      }else{
        aim=nav.site.look||(nav.site.relic&&[nav.site.u,nav.site.v,nav.site.z+1.75]);
        if(!aim)return {stop:true};
        look=true;
      }
    }
    const x=aim[0]-p.u,y=aim[1]-p.v,z=aim[2]-p.z-(look?.75:0);
    const xy=Math.hypot(x,y),l=Math.hypot(xy,z*1.155/2.83);
    if(l<.003&&!look){f._channel=null;return {du:0,dv:0,dz:0};}
    const heading=xy>.029?Math.atan2(y,x):f.yaw;
    const turn=Math.atan2(Math.sin(heading-f.yaw),Math.cos(heading-f.yaw));
    const clamp=(v,r)=>Math.max(-r,Math.min(v,r));
    const tilt=clamp(Math.atan2(z*1.155,xy*2.83),look?1.29:.89);
    const alpha=1-Math.exp(-8*dt);
    f.yaw+=clamp(turn*alpha,dt*2.82);
    f.pitch+=clamp((tilt-f.pitch)*alpha,dt*1.85);
    if(look){
      finish=Math.abs(turn)<.008&&Math.abs(f.pitch-tilt)<.008;
      if(finish){f.yaw=heading;f.pitch=tilt;}
      return {du:0,dv:0,dz:0,stop:finish};
    }
    // 先看清新的方向再游，急弯和靠近时逐步减速。支持从背对目标的位置启动。
    const orient=xy<.25?1:Math.max(0,Math.cos(Math.min(Math.PI/2,Math.abs(turn))));
    const target=speed*(.32+.68*Math.min(1,l*.62))*orient;
    f._pace=(f._pace||0)+(target-(f._pace||0))*(1-Math.exp(-10*dt));
    const q=Math.min(1,Math.min(f._pace,target+.65)*dt/Math.max(.0001,l));
    return {du:x*q,dv:y*q,dz:z*q};
  }
  P.CHANNELS={read,pos,empty,freeRay,clearLook,goal,plan,current,strokes,dist};
})();
