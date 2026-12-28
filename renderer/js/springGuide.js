// 林间泉的引路与手动潜泳共用实际的水界、碰撞和脚下高度。
(function(){
  'use strict';
  const P=window.PP;
  const ring=Array.from({length:12},(_,i)=>[.302*Math.cos(i*Math.PI/6),.302*Math.sin(i*Math.PI/6)]);
  ring.push([0,0]);
  const xyz=p=>[p.u,p.v,p.z];
  const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],(a[2]-b[2])*1.155/2.83);
  const empty=(V,x,y,z)=>{
    if(!P.CITY.inSpring(x,y,.31)||z<P.CITY.FLOOR-.05||z>P.CITY.WL+.06)return false;
    if(z<P.CITY.groundZ(x,y)-.06||!P.CITY.inPond(x,y,-.4)&&z>P.CITY.CEIL-1.45)return false;
    if(!V)return true;
    if(V.sweep)return !V.sweep(x,y,z,ring);
    for(const [dx,dy] of ring){
      for(let k=.069;k<=1.36;k+=.204)if(V.solid(x+dx,y+dy,z+k))return false;
      if(V.solid(x+dx,y+dy,z+1.312))return false;
    }
    return true;
  };
  // 从键盘移动中间态连接到返程水路时，沿真实体积再探一遍。允许从擦碰墙角处退出来。
  function freeRay(V,a,b){
    const du=b[0]-a[0],dv=b[1]-a[1],dz=b[2]-a[2];
    if(V?.corridor){
      if(!empty(V,...b))return false;
      const n=Math.ceil(Math.max(Math.abs(du),Math.abs(dv))/.21);
      for(let i=1;i<n;i++)if(!P.CITY.inSpring(a[0]+du*i/n,a[1]+dv*i/n,.31))return false;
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
  function routeFrom(points,site,endAt,V){
    const first=points[0];
    let length=0;
    for(let k=1;k<points.length;k++)length+=dist(points[k-1],points[k]);
    const at=length<.566&&Math.abs(first[2]-endAt[2])<.69&&freeRay(V,first,endAt);
    return {points,at,endAt,length,site};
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
        // 沿挡路的垂根，先退回安全水路。
        const span=dist(y,b);
        for(let step=Math.min(1.6,span*.77);step>.22;step*=.51){
          const w=step/span,mid=y.map((p,k)=>p+(b[k]-p)*w);
          if(freeRay(V,a,mid)&&freeRay(V,mid,b))
            return routeFrom([a,mid,...points.slice(2)],r.site,r.endAt,V);
        }
        if(!freeRay(V,a,y))return null;
      }
    }else if(!freeRay(V,a,y))return null;
    return routeFrom([a,...points.slice(j)],r.site,r.endAt,V);
  }
  // 池口就在上方，不预烘全岛寻路。先沿可见的水体游；若有垂根遮挡，只在实际受阻处找绕行点。
  function plan(q,site,V){
    if(!q||!site||!V||![q.u,q.v,q.z].every(Number.isFinite))return null;
    const first=xyz(q),endAt=xyz(site);
    const route=points=>routeFrom(points,site,endAt,V);
    if(freeRay(V,first,endAt))return route([first,endAt]);
    const near=dist(first,endAt);
    const seen=new Set(),queue=[{p:first,prior:null,cost:0,score:near}],indices=[
      [1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1],
      [1,1,0],[-1,1,0],[-1,-1,0],[1,-1,0]];
    for(let tries=0;queue.length&&tries<1368;tries++){
      let k=0;
      for(let i=1;i<queue.length;i++)if(queue[i].score<queue[k].score)k=i;
      const node=queue[k],p=node.p;
      queue[k]=queue[queue.length-1];queue.pop();
      if(node.prior&&freeRay(V,p,endAt)){
        const points=[endAt];
        for(let via=node;via;via=via.prior){
          if(points.length>1&&freeRay(V,via.p,points[1]))points.shift();
          points.unshift(via.p);
        }
        return route(points);
      }
      const u=Math.round(p[0]*2),v=Math.round(p[1]*2),z=Math.round(p[2]);
      for(const [a,b,c] of indices){
        const x=u+a,y=v+b,h=z+c,i=(x*100+y)*40+h;
        if(seen.has(i)||h>P.CITY.WL-1.05||h<P.CITY.FLOOR)continue;
        const next=[x*.5,y*.5,h];
        if(!empty(V,...next)){seen.add(i);continue;}
        if(!freeRay(V,p,next))continue;
        seen.add(i);
        const cost=node.cost+dist(p,next);
        queue.push({p:next,prior:node,cost,score:cost+1.54*dist(next,endAt)});
      }
    }
    return null;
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
    if(f.atPond)return {stop:true};
    const aim=nav.at?[p.u,p.v,P.CITY.WL-1.19]:nav.points[1];
    const x=aim[0]-p.u,y=aim[1]-p.v,z=aim[2]-p.z;
    const xy=Math.hypot(x,y),l=Math.hypot(xy,z*1.155/2.83);
    if(l<.003){f._channel=null;return {du:0,dv:0,dz:0};}
    const heading=xy>.029?Math.atan2(y,x):f.yaw;
    const turn=Math.atan2(Math.sin(heading-f.yaw),Math.cos(heading-f.yaw));
    const clamp=(v,r)=>Math.max(-r,Math.min(v,r));
    const tilt=clamp(Math.atan2(z*1.155,xy*2.83),.89);
    const alpha=1-Math.exp(-8*dt);
    f.yaw+=clamp(turn*alpha,dt*2.82);
    f.pitch+=clamp((tilt-f.pitch)*alpha,dt*1.85);
    // 先看清新的方向再游，急弯和靠近时逐步减速。支持从背对目标的位置启动。
    const orient=xy<.25?1:Math.max(0,Math.cos(Math.min(Math.PI/2,Math.abs(turn))));
    const target=speed*(.32+.68*Math.min(1,l*.62))*orient;
    f._pace=(f._pace||0)+(target-(f._pace||0))*(1-Math.exp(-10*dt));
    const q=Math.min(1,Math.min(f._pace,target+.65)*dt/Math.max(.0001,l));
    return {du:x*q,dv:y*q,dz:z*q};
  }
  P.SPRING_GUIDE={empty,freeRay,clearLook,plan,current,strokes,dist};
})();
// 从水面敞口返回，地图只在需要时画出这条路。
(function(){
  'use strict';
  const P=window.PP,A=P.SPRING_GUIDE,TAU=2*Math.PI;
  const pine='#103640',teal='#8be5d5',gold='#ffda89',ivory='#fff8e0';
  const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));
  const disk=(g,x,y,r,c,stroke,w=1)=>{
    g.beginPath();g.arc(x,y,r,0,TAU);
    if(c){g.fillStyle=c;g.fill();}
    if(stroke){g.strokeStyle=stroke;g.lineWidth=w;g.stroke();}
  };
  function compass(g,x,y,spin,dim=1){
    g.save();g.translate(x,y);g.scale(dim,dim);
    disk(g,0,0,13,pine,'#f4cc7c',1.12);
    for(let i=0;i<8;i++){
      g.rotate(TAU/8);
      g.fillStyle=i%2?gold:'#a4c6b3';
      g.fillRect(-.51,-11.5,1.02,i%2?2.1:1.3);
    }
    g.rotate(spin);
    g.fillStyle=gold;
    g.beginPath();g.moveTo(0,-10);g.lineTo(4.6,3);g.lineTo(0,1);g.lineTo(-4.6,3);g.closePath();g.fill();
    g.fillStyle=teal;
    g.beginPath();g.moveTo(0,8);g.lineTo(3,3.8);g.lineTo(0,2.6);g.lineTo(-3,3.8);g.closePath();g.fill();
    g.restore();
  }
  function direction(f,r){
    if(f.atPond&&r?.site.key==='exit')return {verb:'按 E 上岸',spin:0,there:true};
    if(!r)return {verb:'稍离开岩面再试',spin:0,stuck:true};
    if(r.at)return {verb:'按住空格上浮',spin:0,there:true};
    const point=r.points[1],there=false;
    const x=point[0]-f.q.u,y=point[1]-f.q.v,d=Math.hypot(x,y),z=point[2]-f.q.z;
    const yaw=d>.084?Math.atan2(y,x)-f.yaw:0;
    const spin=Math.atan2(Math.sin(yaw),Math.cos(yaw));
    const trim=Math.abs(z)>.104&&d<.32&&!there;
    const climb=trim||Math.abs(z)>.7&&d<.97;
    const turn=Math.abs(spin)>.27&&d>.38;
    let verb=turn?(Math.abs(spin)>2.47?'向后转':spin<0?'向左转':'向右转'):'向前游';
    if(trim&&Math.abs(z)<.7)verb=z>0?'轻按空格':'轻按 C';
    else if(climb&&!there)verb=z>0?'空格上浮':'按 C 下潜';
    else if(!turn&&Math.abs(z)>1.1)verb=z>0?'往上游':'向下游';
    return {spin:climb?0:spin,verb,there,point,climb};
  }
  function line(g,r,X,Y,big){
    if(!r||r.at||r.points.length<2)return;
    const h=big?2.1:1.47;
    g.save();g.lineJoin='round';g.lineCap='round';
    const arrow=[];
    let len=0;
    g.beginPath();
    for(let i=0;i<r.points.length;i++){
      const p=r.points[i],x=X(p[0]),y=Y(p[1]);
      if(!i){g.moveTo(x,y);continue;}
      const a=r.points[i-1],dist=Math.hypot(x-X(a[0]),y-Y(a[1]));
      if(big&&dist<2&&Math.abs(p[2]-a[2])>=1.45)arrow.push([x,y,p[2]>a[2]?1:-1]);
      len+=dist;g.lineTo(x,y);
    }
    if(len>8){
      g.lineWidth=h+2;g.strokeStyle='#103f47d6';g.stroke();
      g.lineWidth=h;g.strokeStyle=gold;g.setLineDash(big?[4,3]:[2.1,2.4]);g.stroke();g.setLineDash([]);
    }
    const out=[];
    for(const [x,y,dir] of arrow){
      if(out.some(p=>Math.hypot(p[0]-x,p[1]-y)<16))continue;
      out.push([x,y]);
      disk(g,x,y,6.7,pine,teal);
      g.beginPath();g.moveTo(x-3.3,y+dir*1.6);g.lineTo(x,y-dir*2.1);g.lineTo(x+3.3,y+dir*1.6);
      g.lineWidth=1.65;g.strokeStyle=ivory;g.stroke();
    }
    g.restore();
  }
  // 透视指针沿真实高程定位。背后的拐角由罗盘指示，避免把点画在视线背面的墙上。
  function marker(g,a,cam,V,x,y,w,h,t){
    if(!a.point||a.stuck||!cam||!V)return;
    const {point:p,there}=a;
    const px=p[0],py=p[1],pz=p[2]+(there?0:.75);
    const u=px-cam.eye[0],v=py-cam.eye[1],z=(pz-cam.eye[2])*1.155/2.83;
    const cy=Math.cos(cam.yaw),sy=Math.sin(cam.yaw),cp=Math.cos(cam.pitch),sp=Math.sin(cam.pitch);
    const along=u*cy+v*sy,front=along*cp+z*sp;
    if(front<.29)return;
    const scale=.5*h/Math.tan(cam.fov/2)/front;
    const a1=(v*cy-u*sy)*scale,b1=(along*sp-z*cp)*scale;
    if(Math.abs(a1)>w*.437||b1<h*-.331||b1>h*.343||!A.clearLook(V,cam.eye,[px,py,pz]))return;
    const xx=x+w*.5+a1,yy=y+h*.5+b1;
    if(xx<x+199&&yy<y+212)return;
    const pulse=.5+.5*Math.sin(t*.004),dim=clamp(h/650,.79,1.17);
    g.save();g.translate(xx,yy);g.scale(dim,dim);
    g.globalAlpha=.85;
    disk(g,0,0,9.5+pulse*2,null,'#14333fb0',3);
    disk(g,0,0,9.5+pulse*2,null,there?teal:gold,1.5);
    g.rotate(.785398);
    g.fillStyle=there?'#bdeeeabf':'#ffe8adc2';
    g.strokeStyle='#184246d9';g.lineWidth=1;
    for(let i=0;i<4;i++){
      g.rotate(1.570796);g.beginPath();
      g.moveTo(6,-6);g.lineTo(12,-10);g.lineTo(10,-12);g.closePath();g.fill();g.stroke();
    }
    g.restore();
  }
  // 普通方向只留一条靠岸提示。寻路后把同一块位置交给罗盘，放开准星下的景物。
  function dock(g,x,y,w,h,parts,spin){
    if(w<150||h<134||!parts.length)return;
    const R=P.ROAM_SETTINGS,tight=w<435||h<300,edge=tight?7:13;
    const left=x+edge,fh=tight?12:14,height=fh+16,top=y+h-height-edge;
    let room=w-edge*2;
    const notice=document.querySelector('#ui>.toast[data-layer="3d"]:not(.out)')?.getBoundingClientRect();
    if(notice&&notice.bottom+5>top&&notice.top<top+height+5){
      room=Math.min(room,notice.left-left-8);
    }
    if(room<64)return;
    g.save();g.textBaseline='middle';g.font=R.font(fh);
    const chips=[],mid=top+height*.5;
    let width=spin!=null?34:8;
    for(const [key,label,slim] of parts){
      const gap=chips.length?11:0,pad=gap+(key?fh+10:0);
      let t=label,n=pad+Math.ceil(g.measureText(t).width);
      if(width+n+11>room&&slim){t=slim;n=pad+Math.ceil(g.measureText(t).width);}
      if(width+n+11>room)continue;
      chips.push([key,t,width+gap]);width+=n;
    }
    if(!chips.length){g.restore();return;}
    R.band(g,left,top,width+10,height);
    if(spin!=null)compass(g,left+17,mid,spin,fh/16);
    for(const [key,t,l] of chips){
      if(key)R.cap(g,key,left+l+fh*.5+2,mid,fh+4,fh+4,fh-1);
      g.fillStyle=!key&&spin!=null?'#f7dda5':ivory;g.textAlign='left';g.font=R.font(fh);
      g.fillText(t,left+l+(key?fh+10:0),mid+.5);
    }
    g.restore();
  }
  function shore(g,x,y,w,h){
    dock(g,x,y,w,h,[['U','找岸'],['I','按住跟游']]);
  }
  function draw(g,f,r,cam,V,x,y,w,h,now,keys,busy=false){
    const compact=w<555||h<378,beacon=f.beacon;
    const style=beacon?direction(f,r):null;
    if(style&&!f.aim&&!f.atPond)marker(g,style,cam,V,x,y,w,h,now);
    if(keys||busy||f.atPond)return;
    if(style){
      const title=compact?'':beacon.t+' · ';
      const parts=[['',title+style.verb,style.verb]];
      if(!style.there&&!style.stuck)parts.push(['I',f.keys.has('pilot')?'松开停下':'按住跟游']);
      if(!compact&&!style.there&&!style.stuck&&Number.isFinite(r?.length))parts.push(['',Math.max(1,Math.round(r.length))+' 格']);
      dock(g,x,y,w,h,parts,style.spin);
      return;
    }
    dock(g,x,y,w,h,[['U','找池口','回程'],['I','按住跟游']]);
  }
  A.hud={line,draw,direction,shore};
})();