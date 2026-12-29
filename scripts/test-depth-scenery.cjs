// 逐层取景。使用项目的 Worker 载入、日照、植被、动态物与角色眼高，生成可复拍的机位。
// node scripts/test-depth-scenery.cjs 目录 meadow,canopy [road|pins|all|m0,p1.r] [W×H] [亮度] [秒] [--stand]
// 默认保留所有原机位。--stand 搜索同层可达点。--stride 走动实拍，追加 --turn 在最后一步急转回望。--microclimate 以浓雾、干爽和夜色检查地被。
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const path=require('node:path'),fs=require('node:fs');
const [out,layers='meadow,canopy',filter='road',size='960x576',day='.91',second='21.613']=process.argv.slice(2);
const stand=process.argv.includes('--stand');
const [w,h]=size.split('x').map(Number),report={layers:{},w,h,day,filter,stand};
fs.mkdirSync(out,{recursive:true});
async function run({w,h,day,t,layers,filter,skipDepth,samples,benchmark,splitWater,checkCover,stand,cycle,stride,turnAround,climate,sinter}){
  const P=PP,G=P.g3,D=P.DEPTH_LAND;
  Object.assign(P.G.save.settings,{fpQ:'fine',fpAdaptive:false,islePix:false,sound:false,reduceMotion:false,quiet:true,weather:'clear',seasonFix:'spring'});
  if(!G.init())throw Error('WebGL');
  G.warmDepth();
  const gl=G.canvas().getContext('webgl2'),cache=P.DEPTH_CACHE.create();
  const {sin,cos,atan2,hypot,min,max,PI}=Math;
  const dir=(a,b)=>atan2(b[1]-a[1],b[0]-a[0]);
  for(const name of layers){
    const k=D.defs.findIndex(j=>j.id===name);
    if(k<0)throw Error('层号 '+name);
    const began=performance.now();
    while(!cache.ready(k)){
      cache.prepare([k]);
      await new Promise(r=>setTimeout(r,4));
      if(performance.now()-began>54000)throw Error('载入超时 '+JSON.stringify(cache.debug));
    }
    if(cache.debug.issues.length)throw Error(cache.debug.issues[0]);
    const {L}=cache.cells.get(k);
    const eco=P.DEPTH_ECO.read(k),tasks={};
    const add=(id,x,y,yaw,pitch=-.153,rise=5.181,fov=1.327)=>{
      const z=L.ground(x,y);if(z==null&&!stand)return;
      tasks[id]={eye:[x,y,z==null?null:z+rise],fov,yaw,pitch,third:0,rise};
    };
    for(let i=0;i<L.main.length;i++){
      const a=L.main[i],b=L.main[i+1]||L.main[i-1],yaw=dir(a,b);
      add('m'+i,...a.slice(0,2),yaw);
      add('m'+i+'.r',...a.slice(0,2),i?dir(a,L.main[i-1]):yaw+PI);
      add('m'+i+'.up',...a.slice(0,2),yaw,.371);
      add('m'+i+'.ground',...a.slice(0,2),yaw,-.725);
      add('m'+i+'.bank',...a.slice(0,2),yaw+.872,-.617);
    }
    // lamp.i 从第 i 段的主路中心看向实际点亮的路牌。背面沿同一段回看，避免用悬空眼位。
    if(filter.includes('lamp.')){
      for(const id of filter.split(',')){
        const found=/^lamp\.(\d+)(?:\.(back|near))?$/.exec(id);if(!found)continue;
        const j=Number(found[1]),b=L.main[j],a=L.main[j-1];if(!a||!b)continue;
        const heading=dir(a,b),dx=cos(heading),dy=sin(heading);
        const u=a[0]*.34+b[0]*.66,v=a[1]*.34+b[1]*.66;
        const closest=q=>hypot(q[0]-u,q[1]-v);
        const lamp=L.marks.filter(q=>q[3]===2.6).sort((a,b)=>closest(a)-closest(b))[0];
        if(!lamp||closest(lamp)>2.396)continue;
        const t=found[2]==='back'?1.63:found[2]==='near'?-.297:-2.41;
        const x=u+dx*t,y=v+dy*t,z=L.ground(x,y);
        const yaw=atan2(lamp[1]-y,lamp[0]-x),pitch=atan2(lamp[2]-z-5.181,D.K*hypot(x-lamp[0],y-lamp[1]));
        add(id,x,y,yaw,pitch,5.181,found[2]==='near'?1.141:1.327);
        if(tasks[id])tasks[id].sight=lamp.slice(0,2);
      }
    }
    if(L.canopyData?.springs?.run){
      for(const j of [0,3]){
        const s=L.sheets[j],seeps=L.canopyData.springs.run.filter(a=>a.j===j);
        if(!seeps.length)throw Error('雨冠林失去落泉 '+j);
        const x=seeps.reduce((v,a)=>v+a.x,0)/seeps.length,y=seeps.reduce((v,a)=>v+a.y,0)/seeps.length;
        const away=atan2(s.y-y,s.x-x);
        for(const [suffix,r,shift,angle] of [['',9.67,.22,.154],['.up',12.492,.73,.911],['.toe',2.97,1.336,-.55],['.side',5.426,-1.268,-.082]]){
          const a=away+shift;
          const u=x+r*cos(a),v=y+r*sin(a);
          add('rain'+j+suffix,u,v,a+PI,angle);
          if(suffix==='.side'){
            let reached=false;
            for(let k=0;k<=18;k++){
              const b=a+(k%2?-1:1)*.119*Math.ceil(k/2),u=x+r*cos(b),v=y+r*sin(b),h=L.ground(u,v);
              if(h==null||L.edge(u,v)<.514||P.DEPTH_WALK.hits(L,u,v,h,5.65,.461))continue;
              add('rain'+j+'.bank',u,v,b+PI,angle);reached=true;break;
            }
            if(!reached)throw Error('没有可站立的侧岸 '+j);
          }
        }
      }
    }
    if(L.meadowData?.mill){
      const s=L.meadowData.mill;
      for(const [id,ang,r,pitch,off=0]of [['wheel',.673,14.41,.373],['sail',.226,8.54,.733],['well',.169,6.314,-.276],['flume',1.473,4.97,-.321,1.631],['elm',1.402,17.667,.29]]){
        const v=s.x+s.dx*off,u=s.y+s.dy*off;
        add(id,v+r*cos(ang),u+r*sin(ang),ang+PI,pitch);
      }
    }
    for(const p of L.pins){
      if(p.kind==='work')add('work'+p.i,p.u-2.13,p.v,0,-.481);
      const id='p'+p.i,s=L.seg.reduce((a,b)=>hypot(a.a[0]-p.u,a.a[1]-p.v)<hypot(b.a[0]-p.u,b.a[1]-p.v)?a:b),angle=p.kind==='work'?0:atan2(s.dy,s.dx);
      for(const [suffix,d,off,pitch,rise]of [['',5.37,0,-.21,5.18],['.r',5.57,PI,-.21,5.18],['.side',6.44,PI*.527,-.122,5.18],['.low',2.13,0,-.368,3.31]]){
        const a=angle+off;
        add(id+suffix,p.u-d*cos(a),p.v-d*sin(a),a,pitch,rise);
      }
    }
    // 地势让雨冠林的板根露出地表多少，应在能够走近的下坡和坡肩检查。以同一株为焦点。
    if(L.canopyData?.trees&&filter.includes('bole')){
      for(const [i,[x,y,z,r]] of L.canopyData.trees.entries()){
        let best=Infinity,eye;
        for(let j=0;j<48;j++){
          const a=j*PI/24,d=5.213+1.771*r;
          const u=x+cos(a)*d,v=y+sin(a)*d,h=L.ground(u,v);
          if(h==null||L.edge(u,v)<1.347||P.DEPTH_WALK.hits(L,u,v,h,7.817,.469))continue;
          const score=L.clear(u,v)*.739+Math.abs(z-h)*.447;
          if(score<best){best=score;eye=[u,v,a+PI];}
        }
        if(!eye)throw Error('雨冠林近景无落脚处 '+i);
        const [u,v,a]=eye;
        const pitch=atan2(z+1.782-L.ground(u,v)-5.157,D.K*hypot(u-x,v-y));
        add('bole'+i,u,v,a,pitch,5.157,1.188);
        add('bole'+i+'.up',u,v,a,pitch+.912,5.157,1.373);
      }
    }
    // 两处自然落泉的贴岸、回望、逆流高看。机位沿有效水线选，--stand 再按观景点核实往返。
    if(L.spillData&&filter.includes('rill')){
      for(const [i,s] of L.spillData.falls.entries()){
        const pin=L.pins[i+2],x=pin.u,y=pin.v,a=atan2(s.hit[1]-y,s.hit[0]-x);
        for(const [tag,d,offset,height] of [['',0,0,.21],['.toe',2.126,.13,-.719],
          ['.side',3.69,1.461,.018],['.reverse',4.29,-1.511,.228],['.mist',1.248,-.763,.873]]){
          const u=x+d*cos(a+offset),v=y+d*sin(a+offset),name='p'+pin.i+'.rill'+tag;
          const target=tag==='.toe'?s.hit:s.source;
          add(name,u,v,atan2(target[1]-v,target[0]-u),height);
          if(tasks[name])tasks[name].sight=target;
        }
      }
      const [u,v]=L.eyes[0];
      for(const [i,key,dz] of [[3,'rise',.18],[4,'bank',.236],[4,'cleft',1.153],[5,'look',.093]]){
        const [x,y]=L.main[i];add('rill.'+key,x,y,atan2(v-y,u-x),dz);
      }
    }
    if(L.hearthData&&filter.includes('porch.')){
      for(const id of filter.split(',')){
        const q=/^porch\.(\d+)(?:\.(toe|back|inside|left|drain|outlet|yard|worktop|path|beds|wet|tarp|opposite|slag|slope|stalag|seep|ochre|bluff))?$/.exec(id);if(!q)continue;
        const b=L.hearthData.yards[Number(q[1])];if(!b)continue;
        const a=b.a,p=b.p;
        const at=(x,y)=>[p[0]-sin(a)*x+cos(a)*y,p[1]+cos(a)*x+sin(a)*y];
        const tray={
          beds:[-10.379,11.341,-5.754,14.262,3.896],
          wet:[-3.139,11.941,-4.856,14.416,2.991],
          tarp:[-6.531,17.221,-6.875,14.188,4.437],
          opposite:[-2.056,16.663,-5.919,1.134,5.119],
          slag:[1.945,8.44,-7.085,14.706,3.716],
          stalag:[14.414,.967,22.732,.57,6.473],
          seep:[5.041,-19.581,14.412,-25.88,8.184],
          ochre:[6.818,11.724,3.521,16.768,3.831],
          bluff:[-12.813,13.877,-11.23,19.609,2.398],
          slope:[-11.857,7.472,-.143,11.479,2.441]
        }[q[2]];
        if(tray){
          const [u,v]=at(tray[0],tray[1]),[x,y]=at(tray[2],tray[3]),z=L.ground(x,y);
          add(id,u,v,atan2(y-v,x-u));
          if(tasks[id])tasks[id].sight=[x,y,z+tray[4]];
          continue;
        }
        const toe=q[2]==='toe'||q[2]==='left',side=q[2]==='left'?-1:1;
        const drain=q[2]==='drain',outlet=q[2]==='outlet',yard=q[2]==='yard',top=q[2]==='worktop',route=q[2]==='path';
        const bay=L.hearthData.bays?.find(d=>d.slot===+q[1]);
        const focus=bay||[{x:-5.12,y:-1.021},{x:5.324,y:-1.236},{x:5.325,y:-1.327},
          {x:5.437,y:-1.232},{x:-5.447,y:-.741},{x:5.294,y:-1.481},{x:-5.445,y:-.757}][q[1]];
        const face=focus.x>0?1:-1;
        const [x,y]=yard?at(face*6.74,4.146):top?at(focus.x+.417*face,focus.y+3.324):route?at(face*4.47,8.137):drain?at(-.942,-4.476):outlet?at(b.down*5.421,-4.673):toe?at(side*1.691,3.997):q[2]==='back'?at(-3,-8):q[2]==='inside'?at(0,.871):at(1.343,9.14);
        const [tx,ty]=yard?at(1.813*face,.066):top?at(focus.x,focus.y):route?at(.73*face,.119):drain?at(1.172,-2.088):outlet?at(b.down*2.186,-2.391):toe?at(side*3.563,1.284):q[2]==='inside'?at(0,-1.343):at(0,.31);
        const z=L.ground(tx,ty);
        if(z==null)throw Error('作坊地面缺失 '+id);
        add(id,x,y,atan2(ty-y,tx-x));
        if(tasks[id])tasks[id].sight=[tx,ty,z+(top?2.287:yard?3.419:(drain||outlet)?.089:toe?.401:q[2]==='inside'?3.617:4.901)];
      }
    }
    if(L.hearthData&&filter.includes('glaze')){
      // 釉沙、析晶泉与萤市口。让同一视线同时包含天花下背阴、热水与陶窑侧火。
      for(const [id,x,y,tx,ty,pitch] of [
        ['p7.glaze',76.6,-24.1,44,-24,-.049],['p7.glaze.r',78.71,-32.61,51,-26,-.051],
        ['p7.glaze.kiln',72.53,-23.37,46.32,-27.41,-.039],['p1.glaze',-51,93,-52,65,-.061],
        ['p3.glaze',1.8,44.33,-17,32,-.068],['p3.glaze.r',-1.61,47.5,-11,33,-.048],
        ['p3.glaze.house',2.6,41.72,-10.21,45,-.025],['p3.glaze.cup',-4,45,-9.66,35,-.164],
        ['p5.glaze',43,39,36,-5,.038],['p9.glaze',-39,-31,-45,-27,.1],
        ['p4.glaze.approach',-29.4947,16.5894,-20.5,30.324,-.047],
        ['p4.glaze.crust',-24.32,23.81,-20.99,28.445,-.205],
        ['p4.glaze.cap',-27.1,28.51,-20.501,30.324,.189],
        ['p4.glaze.slope',-18.22,24.16,-20.514,29.741,.043],
        ['p1.glaze.stack',-45.23,65.15,-53.17,66.73,.032],
        ['p6.glaze',40.51,-24.76,61.51,-26.3,.049],['p6.glaze.r',31.86,-24.29,43.89,-26.228,.154]
      ]){
        add(id,x,y,atan2(ty-y,tx-x),pitch);
        if(tasks[id])tasks[id].sight=[tx,ty];
      }
    // 拨动晶壳发生变化的是五条真实矿物引流槽。全部机位保留可站立和回走试验。
      if(filter.includes('.glaze.run'))for(const c of L.hearthData.crusts){
        if(!c.landing)continue;
        const [a,b]=c.anchors[0],e=c.landing,angle=atan2(e[1]-a[1],e[0]-a[0]);
        for(const side of [0,1]){
          const id='p'+(1+2*c.k)+'.glaze.run'+(side?'.side':'');
          const x=(a[0]+b[0])*.346+e[0]*.308,y=(a[1]+b[1])*.346+e[1]*.308;
          const dx=(side?3.78:2.85)*cos(angle+(side?1.11:-.573));
          const dy=(side?3.78:2.85)*sin(angle+(side?1.11:-.573));
          add(id,x+dx,y+dy,atan2(-dy,-dx),-.267);
          if(tasks[id])tasks[id].sight=[x,y,(e[2]+a[2])*.5];
        }
      }
    }
    // 叶片审看。从路中心向树根短步试行；不可走处留在前一步。视线取该株真实枝梢，不省略边缘。
    if(filter.includes('leaf.')){
      const W=P.DEPTH_WALK;
      const plants=k===1?L.windData?.flag:k===5?L.fenData?.leaves.filter(a=>a.tall).map(a=>a.p):
        (L.meadowData||L.canopyData)?.trees;
      if(!plants?.length)throw Error('未找到实树 '+name);
      const spot=(u,v)=>{
        const z=L.ground(u,v);
        return z==null||W.hits(L,u,v,z,7.8,.461)?null:{u,v,z};
      };
      for(const entry of filter.split(',')){
        const parts=entry.match(/^leaf\.(\d+)(?:\.(far|back|low|root|crown|wide))?$/);if(!parts)continue;
        const i=Number(parts[1]),tag=parts[2],p=plants[i];
        if(!p)continue;
        const [x,y]=p,z=L.ground(x,y);
        const h=k===5?p[2]:z+(k===1?(tag==='crown'||tag==='wide'?14.63:6.55):k===0?20.62:13.54);
        let best=1e4,start;
        for(const {a,b} of L.seg){
          const dx=b[0]-a[0],dy=b[1]-a[1],r2=dx*dx+dy*dy;
          if(!r2)continue;
          const u=min(1,max(0,((x-a[0])*dx+(y-a[1])*dy)/r2));
          const q=spot(a[0]+u*dx,a[1]+u*dy);if(!q)continue;
          const d=hypot(q.u-x,q.v-y);
          if(d<best){best=d;start=q;}
        }
        if(!start)continue;
        let q=start;
        const d=k===1?(tag==='wide'?4.713:2.182):k===4?3.161:4.073;
        const a=atan2(q.v-y,q.u-x)+(tag==='back'?1.013:tag==='root'?.583:0);
        const l=tag==='root'?d*.614:d;
        const tx=x+l*cos(a),ty=y+l*sin(a);
        const N=Math.ceil(hypot(q.u-tx,q.v-ty)/.147);
        if(tag!=='far')for(let j=1;j<=N;j++){
          const v=spot(start.u+(tx-start.u)*j/N,start.v+(ty-start.v)*j/N);
          if(!v||Math.abs(v.z-q.z)>2.712*hypot(v.u-q.u,v.v-q.v)+.002||!W.canStep(L,q,v)||!W.canStep(L,v,q))break;
          q=v;
        }
        const zTarget=tag==='low'?z+1.62:tag==='root'?z+3.44:h;
        const yaw=atan2(y-q.v,x-q.u);
        const a0=atan2(zTarget-q.z-5.181,hypot(x-q.u,y-q.v)*D.K);
        add(entry,q.u,q.v,yaw,min(1.15,max(-1.04,a0)));
      }
    }
    const keys=Object.keys(tasks).filter(id=>filter==='all'||(filter==='pins'?/^p\d+$/.test(id):filter==='road'?/^m\d+$/.test(id):filter.split(',').includes(id)));
    if(!keys.length)throw Error(name+' 没有机位');
    // Worker 必须和同层的主线程回退一起安装岩架遮挡。旧的独立碰撞测试只会加载主线程。
    const ribs=L.wallRibs,anchors=L.airData?.supports?.length||0;
    const ridge={anchors,volumes:ribs?.caps?.length/5,refs:ribs?.plants?.refs?.length||0};
    if([0,4,5,6].includes(k)&&(!anchors||!ridge.refs||ribs.plants.size!==ribs.caps.length||
       !(ribs.caps.length>ribs.cavern)))throw Error('Worker 缺少岩架 '+name+' '+JSON.stringify(ridge));
    const stats={ridge,load:cache.debug.loads.at(-1),solids:L.solids.length,pins:L.pins.map(p=>p.name),frames:[]};
    const W=P.DEPTH_WALK;
    const clear=(u,v)=>{
      const z=W.base(L,u,v);
      if(z==null||W.hits(L,u,v,z,7.8,.397))return;
      return {u,v,z};
    };
    const joins=(a,b)=>b&&Math.abs(a.z-b.z)<=2.714*hypot(a.u-b.u,a.v-b.v)+.002&&W.canStep(L,b,a)&&W.canStep(L,a,b);
    function free(u,v){
      const a=clear(u,v);if(!a)return;
      for(let i=0;i<8;i++){
        const angle=PI*i/4,b=clear(u+.279*cos(angle),v+.279*sin(angle));
        if(joins(a,b))return a;
      }
    }
    // 岩阶入口和出口水平只隔 13 格，高度却相差 149。只找最近的两块可站地面，
    // 可能误选上层，或两坡间无法走到的极陡三角面。地标镜头从同层的操作位置向外走，
    // 每一段保留双向可走、脚下坡度适宜的连通点。此处只影响 --stand，默认机位保留。
    const walks=new Map();
    function footing(pin){
      if(walks.has(pin))return walks.get(pin);
      const x=pin.u-(pin.kind==='work'?2.13:0),y=pin.v;
      let start=free(x,y);
      for(let i=1;!start&&i<=14;i++)for(let j=0;j<24&&!start;j++){
        const d=i*.217,a=j*PI/12,b=free(x+d*cos(a),y+d*sin(a));
        if(b&&Math.abs(b.z-pin.z)<1.27+2.71*d)start=b;
      }
      if(!start)throw Error(name+'/'+pin.id+' 地标附近无实地起点');
      const step=.301,queue=[{...start,i:0,j:0,steps:0}],seen=new Set([0]),probes=new Map();
      for(let t=0;t<queue.length;t++){
        const a=queue[t];
        for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){
          const i=a.i+di,j=a.j+dj,key=j*128+i;
          if(seen.has(key))continue;
          if(!probes.has(key)){
            const u=start.u+i*step,v=start.v+j*step;
            probes.set(key,hypot(u-pin.u,v-pin.v)<8.626?clear(u,v):null);
          }
          const b=probes.get(key);
          if(!joins(a,b))continue;
          const mid=clear((a.u+b.u)/2,(a.v+b.v)/2);
          if(!joins(a,mid)||!joins(b,mid))continue;
          queue.push({...b,i,j,steps:a.steps+2});seen.add(key);
        }
      }
      walks.set(pin,queue);return queue;
    }
    function nearbyFoot(id,fp){
      const [x,y]=fp.eye,from=fp.eye.slice(),raw=L.ground(x,y);
      const origin=clear(x,y),match=/^p(\d+)/.exec(id);
      let q=origin,reason=q?'surface':raw==null?'outside':'blocked';
      if(match){
        const pin=L.pins.find(p=>p.i===+match[1]),path=footing(pin);
        let nearest,link,dist=Infinity;
        for(const a of path){
          const d=hypot(a.u-x,a.v-y);
          if(origin&&d<.316&&joins(a,origin)){link=a;break;}
          if(d>=dist||!a.steps||hypot(a.u-pin.u,a.v-pin.v)<1.247)continue;
          nearest=a;dist=d;
        }
        if(!link){
          if(!nearest)throw Error(name+'/'+id+' 无法从地标走到观察位');
          if(q)reason='disconnected';
          q=nearest;
          const fromYaw=fp.yaw;
          fp.yaw=fp.sight?atan2(fp.sight[1]-q.v,fp.sight[0]-q.u):atan2(pin.v-q.v,pin.u-q.u);
          fp.eye=[q.u,q.v,q.z+fp.rise];
          return {from,fromYaw,reason,distance:dist,z:q.z,pin:pin.id,steps:q.steps};
        }
      }
      if(origin&&raw===origin.z)return;
      // 主路节点与物件共坐标时使用真实交互站位。无法站立的旁观位按固定顺序就近找入口。
      const pin=L.pins.find(p=>p.kind==='work'&&hypot(p.u-x,p.v-y)<.184);
      if(!q&&pin){q=free(pin.u-2.13,pin.v);if(q)reason='work';}
      for(let i=1;i<=64&&!q;i++){
        const d=i*.125,n=Math.max(12,Math.ceil(d*34));
        for(let j=0;j<n&&!q;j++)q=free(x+d*cos(j*PI*2/n),y+d*sin(j*PI*2/n));
      }
      if(!q)throw Error(name+'/'+id+' 附近没有可接近的站位 '+JSON.stringify(from));
      fp.eye=[q.u,q.v,q.z+fp.rise];
      return {from,reason,distance:hypot(q.u-x,q.v-y),z:q.z};
    }
    let live,turnBase;
    if(stride){
      if(!stand)throw Error('--stride 要配合 --stand');
      // 和普通行走使用同一组双向短步。沿玩家视向前进，撞到现场障碍时试着稍微偏转。
      for(const id of [...keys]){
        const fp=tasks[id];fp.walk=nearbyFoot(id,fp);
        const [u,v]=fp.eye,origin=clear(u,v);
        let travel=[];
        for(const turn of [0,.376,-.376,.769,-.769,1.33,-1.33,PI]){
          const path=[];let at=origin;
          if(!at)break;
          for(let j=1;j<=16;j++){
            const a=fp.yaw+turn,d=.154*j,b=clear(u+d*cos(a),v+d*sin(a));
            if(!joins(at,b))break;
            path.push(b);at=b;
          }
          if(path.length>travel.length)travel=path;
          if(path.length===16)break;
        }
        if(travel.length<8)throw Error('实际移动范围不足 '+id+' '+travel.length);
        for(let j=0;j<travel.length;j++){
          const target=id+'.step'+String(j+1).padStart(2,'0'),p=travel[j];
          keys.push(target);
          tasks[target]={...fp,yaw:fp.yaw+.026*sin(j*.437),eye:[p.u,p.v,p.z+fp.rise],walk:p,step:j+1};
        }
        if(turnAround){
          // 保留落脚点与俯仰，先用一帧转向背后，再掠过 ±π 接缝，最后回看原位。
          const last=tasks[keys.at(-1)];last.turn=0;
          const angles=[PI,PI-.033,-PI+.027,1.191,-.029,.026,0];
          for(const [i,r] of angles.entries()){
            const target=id+'.turn'+(i+1);
            keys.push(target);
            tasks[target]={...last,yaw:last.yaw+r,step:last.step+i+1,turn:i+1};
          }
        }
      }
    }
    for(const id of keys){
      const fp=tasks[id],adjust=fp.walk??(stand?nearbyFoot(id,fp):undefined),eye=fp.eye,atTime=t+(fp.step||0)/45;
      if(fp.sight?.length===3){
        const [x,y,z]=fp.sight;
        fp.pitch=min(1.11,max(-1.03,atan2(z-eye[2],hypot(x-eye[0],y-eye[1])*D.K)));
      }
      const player={u:eye[0],v:eye[1],z:adjust?.z??L.ground(eye[0],eye[1])};
      const nearby=[k,...L.doors.filter(j=>P.DEPTH_WALK.seamVisible(j,player)).map(j=>j.link)];
      const wait=performance.now();
      while(!nearby.every(cache.ready)){
        cache.prepare(nearby);
        await new Promise(r=>setTimeout(r,3));
        if(performance.now()-wait>45000||cache.debug.issues.length)throw Error('相邻地层 '+nearby+JSON.stringify(cache.debug));
      }
      const begin=performance.now();
      const {batch,dm:d,used,seam}=P.DEPTH_WALK.landscape(cache,{index:k,work:null},L,player,fp,atTime,eco);
      if(used.size!==nearby.length)throw Error('门后场景丢失 '+id);
      const dynMs=performance.now()-begin;
      if(d.m.length){live=G.upload(d,live,true);live.noShadow=true;batch.push(live);}
      const opts={fp,day,w,h,k:1,ox:0,oy:0,time:atTime,msaa:samples,immersed:false,vox:false,fullMesh:false,preDepth:true,
        bulbs:[],center:eye.slice(),radius:50,contactShadows:true,lake:[0,0,0,-2200],
        lit:0,sun:[-.45,.315,.835],sunCol:[.932,.852,.719],sky:[.484,.529,.577],gnd:[.319,.306,.287]};
      P.DEPTH_LIGHT.apply(opts,L,player,eco,seam);
      if(skipDepth)opts.preDepth=false;
      const start=performance.now(),frame=G.draw(batch,opts);
      const drawMs=performance.now()-start;
      const jpg=frame.toDataURL('image/jpeg',.972).split(',')[1];
      if(gl.getError()||gl.isContextLost()||jpg.length<5000)throw Error('无效取景 '+id);
      let cover,turnLight;
      if(fp.turn!=null){
        // 只看一个急转段的原始帧。留出时间流逝，回正时比较同一眼位和朝向。
        const px=new Uint8Array(w*h*4);
        gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,px);
        if(gl.getError())throw Error('读取转身画面失败 '+id);
        let peak=0,sum=0,white=0,change=0;
        const back=fp.turn===7;
        for(let j=0;j<px.length;j+=4){
          const y=.2126*px[j]+.7152*px[j+1]+.0722*px[j+2];
          peak=max(peak,y);sum+=y;if(y>=248)white++;
          if(back)change+=Math.abs(px[j]-turnBase[j])+Math.abs(px[j+1]-turnBase[j+1])+Math.abs(px[j+2]-turnBase[j+2]);
        }
        turnLight={peak,mean:sum/(w*h),white};
        if(!fp.turn)turnBase=px;
        if(back){turnLight.change=change/(w*h*3);turnBase=null;}
      }
      if(checkCover){
        // 同一批模型、同一子像素布局。把逐片元深度结果当作基线，查出前置遮挡错误与整片漏色。
        const old=opts.preDepth;
        const pixels=early=>{
          opts.preDepth=early;G.draw(batch,opts);
          const px=new Uint8Array(w*h*4);
          gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,px);
          if(gl.getError())throw Error('读取遮挡 '+id);
          return px;
        };
        const a=pixels(false),b=pixels(true),sky=opts.skyBot.map(q=>Math.round(q*255));
        let changed=0,holes=0,delta=0;
        for(let i=0;i<b.length;i+=4){
          const d=max(Math.abs(b[i]-a[i]),Math.abs(b[i+1]-a[i+1]),Math.abs(b[i+2]-a[i+2]));
          delta+=d;
          if(d<18)continue;
          changed++;
          if(Math.abs(b[i]-sky[0])<2&&Math.abs(b[i+1]-sky[1])<2&&Math.abs(b[i+2]-sky[2])<2)holes++;
        }
        cover={old,changed,holes,delta:delta/(w*h),samples};
        opts.preDepth=old;
        if(changed>max(30,w*h*.00031)||holes>max(6,w*h*.00003))
          throw Error('前置遮挡与叶面不符 '+name+' '+id+' '+JSON.stringify(cover));
      }
      await savePhoto(name+'-'+id,jpg);
      const mirror=opts.vale?.mirror,bench={off:[],on:[]};
      if(splitWater){
        opts.vale.mirror=null;
        const save=(suffix,items=batch)=>savePhoto(name+'-'+id+'.'+suffix,
          G.draw(items,opts).toDataURL('image/jpeg',.972).split(',')[1]);
        await save('plain');
        await save('dry',batch.map(s=>s&&({...s,transparent:0})));
        opts.vale.mirror=mirror;
        if(gl.getError())throw Error('分层水景检查失败 '+id);
      }
      if(benchmark&&mirror){
        // 着色器已编译。两组用相同镜头，交错运行，同步读取最后一个像素等 GPU 真正做完。
        const pixel=new Uint8Array(4);
        const pass=(kind,count)=>{
          opts.vale.mirror=kind==='on'?mirror:null;
          const then=performance.now();
          for(let j=0;j<count;j++){opts.time=t+j/60;G.draw(batch,opts);}
          gl.readPixels(w>>1,h>>1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
          if(gl.getError())throw Error('显卡提交失败 '+kind);
          return (performance.now()-then)/count;
        };
        pass('off',2);pass('on',2);
        for(const kind of ['off','on','on','off','off','on'])bench[kind].push(pass(kind,6));
        opts.vale.mirror=mirror;
        await savePhoto(name+'-'+id+'-motion',frame.toDataURL('image/jpeg',.972).split(',')[1]);
        console.log('倒影',name,id,...['off','on'].map(kind=>bench[kind].slice().sort((a,b)=>a-b)[1].toFixed(2)));
      }
      const inside=W.hits(L,eye[0],eye[1],player.z,stand?7.8:5.65,.397);
      if(stand&&inside)throw Error(name+'/'+id+' 站位与障碍物重叠');
      let leaves;
      let moods;
      if(climate&&!fp.step){
        // 地下不直接下雨。固定相机、物件及季相，只变湿度、雾和风，最后再验低光。
        moods={};
        for(const [tag,wet,mist,wind,light] of [['mist',.996,.973,.614,day],['dry',.123,.078,.127,day],['night',.592,.684,.244,.035]]){
          const shot=P.DEPTH_LIGHT.apply({...opts,day:light},L,player,{...eco,wet,mist,wind},seam);
          const image=G.draw(batch,shot),data=image.toDataURL('image/jpeg',.972).split(',')[1];
          if(gl.getError()||gl.isContextLost()||data.length<4500)throw Error('气候取景失效 '+tag);
          await savePhoto(name+'-'+id+'-'+tag,data);
          moods[tag]={wet,mist,wind,day:light};
        }
      }
      if(cycle&&!fp.step){
        // 固定已上传的地形、动植物、风、水、实时时刻与存档，仅拨动季节，再回到原季节复验。
        const settings=P.G.save.settings,saved=settings.seasonFix;
        leaves={};let before;
        try{
          for(const nameSeason of ['summer','autumn','winter','spring','repeat']){
            const tag=nameSeason==='repeat'?'summer':nameSeason;
            settings.seasonFix=tag;
            const shot=P.DEPTH_LIGHT.apply({...opts,time:t},L,player,eco,seam);
            const photo=G.draw(batch,shot),px=new Uint8Array(w*h*4);
            gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,px);
            if(gl.getError()||P.season()!==tag)throw Error('复拍 '+id+'/'+tag);
            if(!before)before=px;
            let n=0,delta=0,peak=0;
            for(let i=0;i<px.length;i+=4){
              const d=max(...[0,1,2].map(j=>Math.abs(px[i+j]-before[i+j])));
              if(d>2)n++;
              peak=max(peak,d);delta+=d;
            }
            if((nameSeason==='repeat'||eye[2]<-501)&&peak!==0)throw Error('异季着色越界 '+name+'/'+id+': '+tag+' '+peak);
            leaves[nameSeason]={n,peak,mean:delta/(w*h)};
            if(nameSeason!=='repeat')await savePhoto(name+'-'+id+'-'+nameSeason,photo.toDataURL('image/jpeg',.972).split(',')[1]);
          }
        }finally{settings.seasonFix=saved;}
      }
      // 同一眼位复演撬开前、中、结束与次帧。这里只读水文快照，不给独立存档执行任务。
      let scales;
      const nearSpring=id==='p3.glaze.cup';
      if(sinter&&k===6&&(nearSpring||/^p\d+\.glaze\.run(?:\.side)?$/.test(id))){
        const start={...eco,wet:.864,mineral:.82,channel:.18},after={...start,mineral:.82*.14,channel:1.-.82*.14};
        // 岸边远景只对照相同相位下的堵塞、通水和干涸。开槽动作仅在实际手位取样。
        const workPhase=nearSpring?[['closed',0,start],['press',.478,start],['slip',.57,start],['end',1,start]]:[['closed',null,start]];
        const entries=[...workPhase,
          ['next',null,after],['dry',null,{...after,wet:0,flow:0}]];
        scales={};
        for(const [key,f,values] of entries){
          const work=f==null?null:{at:0,t:f},clock=atTime+2.368*(f??1);
          const sample=P.DEPTH_WALK.landscape(cache,{index:k,work},L,player,fp,clock,values);
          live=G.upload(sample.dm,live,true);live.noShadow=true;sample.batch.push(live);
          const lit=P.DEPTH_LIGHT.apply({...opts,time:clock},L,player,values,sample.seam);
          const frame=G.draw(sample.batch,lit),data=frame.toDataURL('image/jpeg',.972).split(',')[1];
          if(gl.getError()||gl.isContextLost()||data.length<4500)throw Error('泉花取景失效 '+key);
          await savePhoto(name+'-'+id+'-'+key,data);
          scales[key]={at:f,clock,wet:values.wet,faces:sample.dm.m.length/3};
        }
      }
      stats.frames.push({id,inside,adjust,nearby,eye,pitch:fp.pitch,yaw:fp.yaw,dyn:d.p.length/9,dynMs,drawMs,mirror,bench,cover,turnLight,leaves,moods,scales,atTime});
    }
    if(live)G.release(live);
    await saveReport(name,stats);
  }
  cache.dispose();
}
runPlaytest(async page=>{
  await page.exposeFunction('savePhoto',(id,jpg)=>fs.writeFileSync(path.join(out,id+'.jpg'),Buffer.from(jpg,'base64')));
  await page.exposeFunction('saveReport',(name,d)=>{
    report.layers[name]=d;
    const list=d.frames.map(f=>f.dynMs).sort((a,b)=>a-b),peak=Math.max(...d.frames.map(f=>f.dyn));
    console.log(name,d.frames.length,d.load?.triangles,d.solids,peak,list[list.length>>1]);
    fs.writeFileSync(path.join(out,'scenery.json'),JSON.stringify(report,null,2));
  });
  await page.evaluate(run,{w,h,day:+day,t:+second,layers:layers.split(','),filter,stand,sinter:process.argv.includes('--sinter'),stride:process.argv.includes('--stride')||process.argv.includes('--turn'),turnAround:process.argv.includes('--turn'),climate:process.argv.includes('--microclimate'),cycle:process.argv.includes('--leaf-cycle'),checkCover:process.argv.includes('--coverage'),splitWater:process.argv.includes('--decompose'),benchmark:process.argv.includes('--bench'),skipDepth:process.argv.includes('--no-depth'),samples:!process.argv.includes('--no-msaa')});
  return Object.keys(report.layers);
},{viewport:{width:w,height:h},setup:p=>p.addInitScript(()=>{window.requestAnimationFrame=()=>0;})}).catch(e=>{console.error(e);process.exitCode=1});
