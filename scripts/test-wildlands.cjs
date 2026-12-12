// 在独立存档中沿实景道路走进工坊，查看工作台、回身、出门。按键和碰撞使用第一人称接口。
// node scripts/test-wildlands.cjs [截图目录] [岛名列表或 all] [宽度] [机位列表] [季节] [时段]
// --shoals [岛名列表] 检查鱼群在水下实绘硬质表面之间的净空。
// --sites [岛名列表] 逐三角面裁切树干岩面，验证工坊室内与入口干燥、无侵入。
// --seasons [岛名列表] 独立检查四季建模。省略目录只做通行与学习检查。
// 机位有 spawn、approach、door、table、room、return、bark、canopy、bench、side、loft。
// swim 从浅岸往返完整水道，附加 pan 可左右环视，still 仅跑通行不截图。
// dive 使用鱼群水道附近单独的下潜起点。lamps 依次在地图选灯，走近后实测开关。
// 截图时在机位列表加 learn 会同时试学技艺，弹窗可能留到下一张图。不截图时默认检查学习。
const {runPlaytest}=require('./playtest-browser.cjs');
const fs=require('node:fs');
const path=require('node:path');
const [outArg,which='all',size,frames='spawn,door,table',season='summer',phase='day']=process.argv.slice(2);
const out=outArg&&path.resolve(outArg),width=Number(size)||820,height=Math.round(width*.603)+44;
const opts={
  viewport:{width,height},nativeGPU:process.env.DESKTOPIA_GPU==='1',
  async setup(page){
    page.setDefaultTimeout(120000);
    await page.addInitScript(()=>{
      window.requestAnimationFrame=()=>0;
      let seed=97531;
      Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    });
  }
};
async function test(page){
  if(out)fs.mkdirSync(out,{recursive:true});
  const {driver,locations}=await page.evaluate(({which,phase,season})=>{
    if(!PP.g3.init())throw Error('WebGL 2 初始化失败');
    const D=PP.DEST,I=PP.isle,env=PP.env.get();
    const locations=which==='all'?D.LIST.filter(id=>!D.local(id)&&!D.B[id].country):which.split(',');
    if(!locations.length||locations.some(id=>!D.LIST.includes(id)))throw Error('岛名不存在');
    PP.env.get=()=>({...env,time:{...env.time,phase},fx:season==='winter'?{snow:1}:{}});
    PP.season=()=>season;
    Object.assign(PP.G.save.settings,{fpKeysHide:true,fpFull:true,fpHands:true,fpMouse:false,fpDist:0,isleBg:true,fpQ:'fine',islePix:false});
    PP.setView('isle');I.sync();I.fpStart();
    const gl=PP.g3.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const canvas=document.createElement('canvas');canvas.width=PP.G.W;canvas.height=PP.G.H;
    const ctx=canvas.getContext('2d');
    const render=()=>{
      ctx.clearRect(0,0,canvas.width,canvas.height);
      I.renderBack(ctx);I.renderFront(ctx);
      const f=I.fpState();
      if(f._herr)throw Error(f._herr);
      if(gl.isContextLost()||gl.getError())throw Error('WebGL 渲染失败');
    };
    window.shootWild=async (f,yaw,pitch)=>{
      Object.assign(f,{aimT:-Infinity,camZ:null,eyeH:null,_cam:null,_camT:null,last:performance.now(),fade:0,yaw,pitch});
      render();
      if(f.waitPick){
        gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
        await new Promise(r=>setTimeout(r,0));
      }
      const t=performance.now();
      render();
      const r=I.rect(),frame=document.createElement('canvas');
      frame.width=r.vw;frame.height=r.vh;
      frame.getContext('2d').drawImage(canvas,-r.vx0,-r.vy0);
      const png=frame.toDataURL().split(',')[1];
      return {png,readbackMs:Math.round(performance.now()-t),at:{...f.q},yaw,pitch};
    };
    return {driver:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),locations};
  },{which,phase,season});
  console.log(driver);
  if(/swiftshader|warp|software|llvmpipe|basic render/i.test(driver))throw Error('需要原生显卡进行实机场景核验');
  const rows=[];
  for(const id of locations){
    const row=await page.evaluate(async ({id,frames})=>{
      const I=PP.isle,D=I.fpDebug,W=PP.DEST;
      if(PP.HORIZON&&!(await PP.HORIZON.prepare(id).ready))throw Error('未加载远景 '+id);
      I.travel(id);
      const f=I.fpState();
      D.rebuild();f.keys.clear();f.auto=null;f.mx=null;f.my=null;
      for(let i=0;i<15;i++)D.tick(1/30);
      const spawn=W.spawn?.(id)||W.SPAWN,landmark=W.landmark(id);
      if(Math.hypot(f.q.u-spawn.u,f.q.v-spawn.v)>.07)throw Error(id+' 初始点错误');
      const steps=[],shots={};
      const shoot=async (key,yaw,pitch)=>{
        if(frames.includes(key))shots[key]=await window.shootWild(f,yaw,pitch);
      };
      await shoot('spawn',f.yaw,f.pitch);
      // 近处树干与高处枝叶各取一个方向。从玩家本来的位置转动镜头，保留地面遮挡。
      const lookAtTree=async key=>{
        if(!frames.includes(key))return;
        const high=key==='canopy';
        const ranked=W.trees(id).map(([u,v,form,z],i)=>{
          const dx=u-f.q.u,dy=v-f.q.v,d=Math.hypot(dx,dy);
          const near=d<1.31||dy>1||d>18;
          const score=Math.abs(d-(high?7.1:2.88))+(near?33:0)+Math.abs(dx)*.17;
          return {u,v,form,z,i,d,score,yaw:Math.atan2(dy,dx)};
        }).sort((a,b)=>a.score-b.score);
        if(!ranked.length)return;
        const tree=ranked[0],cpu=D.cpu(),height=[];
        for(let i=0;i<cpu.m.length;i+=3)if(Math.floor(cpu.m[i]/32)===W.PK.tree+tree.i)height.push(cpu.p[i*3+2]);
        const canopy=Math.max(...height);
        const rise=((high?canopy-2.389:tree.z+6.83)-f.q.z-7.2)*.408;
        const pitch=Math.min(1.13,Math.max(-1,Math.atan2(rise,tree.d)));
        await shoot(key,tree.yaw,pitch);
        shots[key].tree={i:tree.i,u:tree.u,v:tree.v,form:tree.form};
      };
      await lookAtTree('bark');await lookAtTree('canopy');
      let failure;
      function walk(x,y){
        for(let n=0;n<210;n++){
          const dx=x-f.q.u,dy=y-f.q.v;
          if(Math.hypot(dx,dy)<.176){
            f.keys.clear();steps.push(n);return;
          }
          f.yaw=Math.atan2(dy,dx);
          f.keys.add('f');D.tick(1/30);
          if(f.swim||f.crouch||D.blocked(f.q.u,f.q.v,f.q.z)||I.dest()!==id)break;
        }
        f.keys.clear();
        const {u,v,z}=f.q;
        failure={target:[x,y],at:{...f.q},swim:f.swim,crouch:f.crouch,contact:D.why(u,v,z)};
      }
      const path=W.roads(id).slice(1),last=path.at(-1);
      const [doorX,doorY]=last;
      for(const [x,y] of path){
        walk(x,y);
        if(failure)break;
        if(x===doorX&&y===doorY)await shoot('door',-Math.PI/2,.091);
        else if(x===path.at(-2)[0]&&y===path.at(-2)[1])await shoot('approach',Math.atan2(landmark.v-y,landmark.u-x),.124);
      }
      const {u,v}=landmark;
      if(!failure)walk(u,v+1.8);
      if(!failure){
        await shoot('table',-Math.PI/2,-.423);
        walk(u,v);
      }
      if(!failure){
        await shoot('room',-Math.PI/2-.54,-.34);
        await shoot('bench',-Math.PI/2,-.519);
        await shoot('side',-Math.PI/2+.72,-.309);
        await shoot('loft',-Math.PI/2,.718);
        await shoot('return',Math.PI/2,-.23);
        if(!frames.length||frames.includes('learn')){
          I.click({k:'lmk'});
          if(!PP.CIV.has(W.B[id].know))throw Error(id+' 未学到本地技艺');
        }
        walk(doorX,doorY);
      }
      // survey 另取钓场、瀑布与石岸机位。真实步行前面已单独核验，机位用来检视形体接缝。
      if(!failure&&frames.includes('survey')){
        const cameras={
          jungle:[['east',43.12,14.15,1.1781,-.64312],['upper',43.12,14.15,1.005,-.163],
            ['mid',22.12,25.15,4.31969,-.46],['west',1.97,28.6,-2.272,-.401]],
          sea:[['karst',22.12,14.15,3.92699,-.78238],['reef',22.12,14.15,4.139,-.217]],
          beach:[['shore',22.12,16.15,-.459,-.281],['west',16.12,14.15,3.28,-.168]],
          lake:[['east',30.24,18.68,2.994,-.271],['west',12.89,18.15,.171,-.326]]
        };
        for(const [name,x,y,yaw,pitch] of cameras[id]||[]){
          Object.assign(f.q,{u:x,v:y,z:W.surfZ(id,x,y)+.1,lv:1});
          Object.assign(f,{swim:false,under:false,vz:0,air:false,yaw,pitch});
          f.keys.clear();D.tick(1/60);
          shots[name]=await window.shootWild(f,yaw,pitch);
        }
      }
      // 水下检查单独重置到水面起点。真正下潜依靠按键，随后朝水道深处游近。
      const water={lake:[22,25.56,.7,-1.57,-.19],beach:[26,7.22,.64,-1.57,-.31],sea:[9.24,14.11,.59,-1.446,-.22]}[id];
      if(!failure&&water&&frames.includes('dive')){
        const [x,y,ratio,yaw,pitch]=water,level=W.B[id].wl;
        Object.assign(f.q,{u:x,v:y,z:level-.56,lv:1});
        Object.assign(f,{swim:true,under:false,vz:0,air:false,yaw,pitch});
        f.keys.add('sink');
        const target=level-(level-W.surfZ(id,x,y))*ratio;
        for(let j=0;j<19&&f.q.z>target;j++)D.tick(1/60);
        f.keys.add('f');
        for(let j=0;j<4;j++)D.tick(1/60);
        f.keys.clear();
        if(!f.swim||!f.under||Math.hypot(f.q.u-x,f.q.v-y)<.12)throw Error(id+' 未能下潜游向水道');
        await shoot('dive',yaw,pitch);
      }
      const passage=[];
      // 从可站立的浅岸开始。沿水道下潜、穿过主景、转身、上浮，最后从陆地回望水面。
      // 途中只用实际的前进、上浮和下潜键。每一段都记录末端状态与穿过实心体素的次数。
      if(!failure&&water&&frames.includes('swim')){
        const routes={
          lake:[
            [22,30.47,0],[22,26.775,.45],[22,24.94,2.7],[22.11,22.368,4.21],
            [21.88,19.94,5.49],[21.59,18.117,4.471],[21.66,20.21,3.949],
            [22.11,24.461,3.077],[22.19,26.86,.41],[22.19,30.63,0]
          ],
          beach:[
            [26,17.9,0],[26,10.62,.42],[26,8.051,1.321],[26.14,6.873,1.86],
            [25.83,5.07,2.22],[25.48,3.28,2.839],[25.69,4.99,2.579],
            [26.27,7.48,1.41],[26.07,9.11,.409],[26,17.9,0]
          ],
          sea:[
            [17.85,17.86,0],[14.681,14.659,.42],[12.712,12.76,1.342],[10.37,11.19,2.764],
            [9.665,9.657,4.13],[9.473,7.17,5.781],[9.273,5.014,5.489],
            [9.54,8.12,5.519],[10.113,10.717,3.233],[12.925,12.877,1.386],
            [14.061,14.069,.41],[17.686,17.784,0]
          ]
        };
        const route=routes[id],[u,v]=route[0],level=W.B[id].wl;
        const ground=D.surf(u,v,W.surfZ(id,u,v)+.25);
        if(!Number.isFinite(ground.z))throw Error(id+' 起始岸面不存在');
        Object.assign(f.q,{u,v,z:ground.z,lv:1});
        Object.assign(f,{swim:false,under:false,air:false,vz:0,auto:null,crouch:false,glide:false});
        f.keys.clear();D.tick(1/60);
        let submerged=0,landed=0,swam=0;
        for(let j=0;j<route.length;j++){
          const [x,y,depth]=route[j],name='swim'+String(j).padStart(2,'0');
          let n=0,contacts=0,motion=0;
          const last=j===route.length-1;
          for(;j&&n<300;n++){
            const dx=x-f.q.u,dy=y-f.q.v,d=Math.hypot(dx,dy);
            const dz=level-depth-f.q.z;
            if(d<.118&&(depth<1||f.swim&&Math.abs(dz)<.221))break;
            f.keys.clear();
            if(d>=.118){
              f.yaw=Math.atan2(dy,dx);f.keys.add('f');
            }
            if(f.swim){
              if(depth<.71)f.keys.add('up');
              else f.keys.add(f.vz<Math.min(9,Math.max(-9,dz*8))?'up':'sink');
            }
            const before={...f.q};
            D.tick(1/60);
            motion+=Math.hypot(f.q.u-before.u,f.q.v-before.v,(f.q.z-before.z)*.408);
            if(f.swim){
              swam++;
              if(f.under)submerged++;
              if(D.bodyHits(f.q.u,f.q.v,f.q.z))contacts++;
            }else if(submerged&&!f.air)landed++;
          }
          f.keys.clear();
          const next=route[last?0:j+1],yaw=last?Math.atan2(route[2][1]-y,route[2][0]-x):Math.atan2(next[1]-y,next[0]-x);
          const pitch=f.swim?depth<1?-.22:j>=4?-.083:-.191:-.439;
          const tap=async (label,a,b)=>{
            if(!frames.includes('still'))shots[label]=await window.shootWild(f,a,b);
          };
          await tap(name,yaw,pitch);
          if(frames.includes('pan')&&(j===3||j===4||j===5)){
            await tap(name+'-L',yaw-1.121,pitch-.185);await tap(name+'-R',yaw+1.121,pitch-.185);
          }
          passage.push({j,n,contacts,motion,swam,submerged,landed,at:{...f.q},swim:f.swim,under:f.under});
          if(n===300||contacts||I.dest()!==id||last&&(!swam||!submerged||!landed||f.swim||f.air)){
            failure={id,target:route[j],passage:passage.at(-1),contact:D.why(f.q.u,f.q.v,f.q.z)};
            break;
          }
        }
      }
      const lamps=[];
      if(!failure&&frames.includes('lamps')){
        const map=document.createElement('canvas');
        map.width=PP.G.W;map.height=PP.G.H;
        const ctx=map.getContext('2d');
        D.nav();
        for(const [i,[u,v]] of W.lamps(id).entries()){
          const pk=W.PK.lamp+i;
          D.mapToggle();D.mapRender(ctx,map.width,map.height);
          const state=D.mapState(),link=state.links.find(l=>l.p.u===u&&l.p.v===v);
          if(link)D.mapClick(link.x+26,link.y+11);
          else D.mapClick(state.r.X(u),state.r.Y(v));
          let blocked=0,t=0;
          for(;t<1200&&(f.mapGoal||f.auto);t++){
            D.tick(1/30);
            if(D.blocked(f.q.u,f.q.v,f.q.z))blocked++;
          }
          const dist=Math.hypot(u-f.q.u,v-f.q.v),yaw=Math.atan2(v-f.q.v,u-f.q.u);
          const pitch=Math.atan2((W.surfZ(id,u,v)+3.711-f.q.z-7.21)*.408,dist);
          const target=D.hotFromId(pk),mask=()=>PP.econ.E().trailLights?.[id]||0;
          const number=mask();
          let gpu=false,hot;
          for(let j=0;j<3&&!gpu;j++){
            f.aim=null;f.waitPick=null;PP.g3.cancelHover();
            await window.shootWild(f,yaw,pitch);
            hot=D.hot();gpu=!!(hot?.k==='trail'&&hot.lamp&&hot.i===i&&hot.id===id);
          }
          if(gpu)I.click(hot);
          const toggled=mask()===(number^(1<<i));
          if(toggled)I.click(D.hotFromId(pk));
          const ok=!D.mapState()&&!blocked&&!f.swim&&!f.auto&&!f.mapGoal&&target?.lamp&&gpu&&toggled&&mask()===number;
          lamps.push({i,steps:t,blocked,at:[f.q.u,f.q.v],dist,gpu,toggled,ok});
          if(!ok){
            failure={id,lamp:i,got:hot?.k,details:lamps.at(-1)};
            break;
          }
        }
      }
      return {id,steps,shots,lamps,passage,failure,triangles:D.cpu().p.length/9};
    },{id,frames:out?frames.split(','):[]});
    for(const [name,shot] of Object.entries(row.shots)){
      fs.writeFileSync(path.join(out,id+'-'+name+'.png'),Buffer.from(shot.png,'base64'));
      delete shot.png;
    }
    console.log(id,row.triangles,row.steps.join('/'),row.failure||'通过');
    rows.push(row);
  }
  const failures=rows.filter(r=>r.failure);
  if(out)fs.writeFileSync(path.join(out,'walk.json'),JSON.stringify({driver,width,height,season,phase,rows},null,2));
  if(failures.length)throw Error('工坊通行检查未通过 '+failures.map(r=>r.id).join('、'));
  return {driver,islands:rows.length,steps:rows.flatMap(r=>r.steps).reduce((a,b)=>a+b,0),lamps:rows.flatMap(r=>r.lamps).filter(l=>l.ok).length,submerged:rows.reduce((n,r)=>n+(r.passage.at(-1)?.submerged||0),0),shots:rows.reduce((n,r)=>n+Object.keys(r.shots).length,0)};
}
// 从三角面建水下空间索引。逐帧取实际 D.dyn 的位置与朝向，同时检查头、腹、尾三处净空。
// 鱼体大小采用角色的近似截面，软珊瑚和摇曳的带草允许穿过。
function diveIndex(m){
  const buckets=new Map(),get=(x,y,z)=>(x*97+y)*97+z;
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const p=m.p,point=i=>[p[i],p[i+1],p[i+2]*.408];
  for(let i=0;i<p.length;i+=9){
    if(m.w[i/3]>0)continue;
    const vertices=[point(i),point(i+3),point(i+6)];
    const edges=vertices.map((v,k)=>sub(vertices[(k+1)%3],v));
    const normal=cross(edges[0],edges[1]),n2=dot(normal,normal);
    if(n2<1e-13)continue;
    const tri={vertices,edges,normal,n2,offset:i};
    const lo=[0,1,2].map(k=>Math.floor(Math.min(...vertices.map(v=>v[k]))-.19));
    const hi=[0,1,2].map(k=>Math.floor(Math.max(...vertices.map(v=>v[k]))+.19));
    for(let x=lo[0];x<=hi[0];x++)for(let y=lo[1];y<=hi[1];y++)for(let z=lo[2];z<=hi[2];z++){
      const key=get(x,y,z);
      if(!buckets.has(key))buckets.set(key,[]);
      buckets.get(key).push(tri);
    }
  }
  return (x,y,z,r)=>{
    const point=[x,y,z],list=buckets.get(get(Math.floor(x),Math.floor(y),Math.floor(z)));
    let best=r*r,hit;
    if(list)for(const tri of list){
      const {vertices,edges,normal,n2}=tri;
      const signed=dot(sub(point,vertices[0]),normal),d=signed*signed/n2;
      if(d>=best)continue;
      let inside=true;
      for(let k=0;k<3;k++){
        const delta=sub(point,vertices[k]),edge=edges[k];
        if(dot(cross(edge,delta),normal)>=0)continue;
        inside=false;
        const t=Math.min(1,Math.max(0,dot(delta,edge)/dot(edge,edge)));
        const w=sub(delta,edge.map(n=>n*t)),candidate=dot(w,w);
        if(candidate<best){best=candidate;hit=tri;}
      }
      if(inside&&d<best){best=d;hit=tri;}
    }
    if(hit)return {at:hit.offset,d:Math.sqrt(best),p:hit.vertices[0]};
  };
}
function checkDives(env){
  const PP=env.window.PP,D=PP.DEST;
  const list=which==='all'?D.LIST.filter(id=>!D.local(id)&&D.habitat(id)):which.split(',');
  const totals=[];
  for(const id of list){
    const center=D.habitat(id),wl=D.B[id].wl,m=new PP.g3.Mesh();
    if(!center)throw Error(id+' 缺少水下起点');
    const h=(x,y)=>D.surfZ(id,x,y),floor=(x,y)=>{
      const u=Math.floor(x),v=Math.floor(y),a=x-u,b=y-v;
      return (1-Math.max(a,b))*h(u,v)+Math.min(a,b)*h(u+1,v+1)+Math.abs(a-b)*(a>b?h(u+1,v):h(u,v+1));
    };
    PP.WILDLANDS.dive(m,id,{center,wl,floor,inside:(x,y,pad)=>D.inside(x,y,pad,id),radius:a=>D.coastRadius(a,id)});
    const probe=diveIndex(m);
    let count=0,missing=0,hits=0,pair=10,above=10,under=10,sample,t;
    const fish=[];
    PP.AQUA={put(m,species,x,y,z,a,size,pose){
      if(!['reef','puffer','carp','crucian','minnow'].includes(species))return;
      under=Math.min(under,wl-z);above=Math.min(above,z-floor(x,y),z-h(x,y));
      for(const p of fish)pair=Math.min(pair,Math.hypot(p.x-x,p.y-y,(p.z-z)*.408)-.5*(size+p.size));
      fish.push({x,y,z,size});
      for(const [offset,r] of [[-.327,.096],[.012,.194],[.327,.147]]){
        const d=offset*size,u=x+d*Math.cos(a)*Math.cos(pose.pitch),v=y+d*Math.sin(a)*Math.cos(pose.pitch);
        const q=z*.408+d*Math.sin(pose.pitch),hit=probe(u,v,q,size*r);
        if(hit){
          hits++;
          if(!sample)sample={id,t,x,y,z,species,offset,hit};
        }
      }
      count++;
    }};
    for(t=0;t<63;t+=.147){
      fish.length=0;
      D.dyn(id,{t,phase:'night'});
      if(fish.length!==18)missing++;
    }
    if(sample)console.log('首处穿插',sample);
    totals.push({id,count,missing,hits,pair,above,under,triangles:m.p.length/9});
  }
  console.table(totals);
  if(totals.some(r=>r.hits||r.missing||r.pair<0||r.under<.3||r.above<.45))throw Error('鱼群水深或避让不足');
  console.log('水下地标与鱼群净空通过，'+totals.reduce((n,r)=>n+r.count,0)+' 尾样本。');
}

// 检查的是实绘岩壁与工坊室内、门前落脚点，不把斜坡高差误当成一根圆柱。
// 房间采用与室内灯相同的半宽和半深。冰屋、天文台以多条横条逼近圆形平面。
function checkSites(env){
  const {window:{PP}}=env,D=PP.DEST,W=PP.WILDLANDS,M=PP.g3.MAT;
  const list=which==='all'?D.LIST.filter(id=>!D.local(id)&&!D.B[id].country):which.split(',');
  const solids=[M.bark,M.rock,M.snow,M.pice],rows=[],faults=[];
  let range,site;
  const capture=(name)=>(m,...args)=>{
    const begin=m.p.length;
    W[name](m,...args);
    range.push([begin,m.p.length]);
    if(name==='ground')site=args[2];
  };
  PP.WILDLANDS={...W,ground:capture('ground'),tree:capture('tree'),dive:capture('dive')};
  // 先用包围盒剔除绝大多数候选。最后将实际三角面按六个半空间一一裁切。
  function intersects(tri,box){
    let list=tri;
    for(let k=0;k<6&&list.length;k++){
      const axis=k>>1,dir=k%2?1:-1,next=[];
      let a=list.at(-1),x=dir*(a[axis]-box[k]);
      for(const b of list){
        const y=dir*(b[axis]-box[k]);
        if((x<0)!==(y<0)){
          const f=x/(x-y);
          next.push(a.map((v,i)=>v+(b[i]-v)*f));
        }
        if(y<0)next.push(b);
        a=b;x=y;
      }
      list=next;
    }
    return list.length>0;
  }
  try{
    for(const id of list){
      if(!D.B[id]||D.local(id)||D.B[id].country)throw Error('须指定自然或奇境岛 '+id);
      range=[];site=null;
      const mesh=D.build(id,{season:'summer'}),room=D.workroom(id),at=D.landmark(id);
      const [x,y]=room.a,[signed,half,z,roof]=room.b,w=Math.abs(signed),wl=D.B[id].wl;
      if(!site||site.landmark.u!==at.u||site.landmark.v!==at.v||x!==at.u||y!==at.v)
        throw Error(id+' 工坊、灯位与地表定位不一致');
      const volumes=[],n=signed<0?16:1;
      for(let j=0;j<n;j++){
        const a=2*j/n-1,b=2*(j+1)/n-1;
        const span=n===1?w:w*Math.sqrt(1-((a+b)*.5)**2);
        volumes.push([x-span,x+span,y+a*half,y+b*half,z+.371,roof-.601]);
      }
      volumes.push([x-.88,x+.88,y+half-.23,y+half+1.359,z+.492,z+6.81]);
      let near=0,shore=Infinity,edge=Infinity,wet=0,rock=0,example;
      // 落脚线按 0.26 格取样，体柱从能迈过的小石块上方量到头顶。
      const footprints=new Map(),city=(u,v)=>u*137+v;
      let route=0,den=0,lamp=0;
      function reserve(k,u,v,r,low,high){
        const floor=site.floor(u,v),box=[u-r,u+r,v-r,v+r,floor+low,floor+high];
        for(let x=Math.floor(u-r);x<=Math.floor(u+r);x++)for(let y=Math.floor(v-r);y<=Math.floor(v+r);y++){
          const cell=city(x,y);
          if(!footprints.has(cell))footprints.set(cell,[]);
          footprints.get(cell).push({k,u,v,box});
        }
      }
      const path=[...site.way,[x,y+1.8]];
      for(let j=1;j<path.length;j++){
        const [a,b]=path[j-1],[c,d]=path[j],l=Math.ceil(Math.hypot(c-a,d-b)/.26);
        for(let i=0;i<l;i++)reserve('route',a+(c-a)*i/l,b+(d-b)*i/l,.312,.631,7.42);
      }
      for(const [u,v] of site.dens||[])reserve('den',u,v,1.047,.426,4.12);
      for(const [u,v] of site.lamps)reserve('lamp',u,v,.387,.342,6.615);
      const p=mesh.p;
      for(const [first,last] of range){
        for(let i=first;i<last;i+=9){
          const mat=mesh.m[i/3]%32;
          if(!solids.includes(mat))continue;
          const X=[p[i],p[i+3],p[i+6]],Y=[p[i+1],p[i+4],p[i+7]],Z=[p[i+2],p[i+5],p[i+8]];
          const x0=Math.min(...X),x1=Math.max(...X),y0=Math.min(...Y),y1=Math.max(...Y),z0=Math.min(...Z),z1=Math.max(...Z);
          let tri;
          outer:for(let a=Math.floor(x0);a<=Math.floor(x1);a++)for(let b=Math.floor(y0);b<=Math.floor(y1);b++){
            const cell=footprints.get(city(a,b));
            if(!cell)continue;
            for(const {k,u,v,box} of cell){
              if(x0>=box[1]||x1<=box[0]||y0>=box[3]||y1<=box[2]||z0>=box[5]||z1<=box[4])continue;
              tri ||= X.map((v,j)=>[v,Y[j],Z[j]]);
              if(!intersects(tri,box))continue;
              if(k==='route')route++;else if(k==='den')den++;else lamp++;
              if(!example)example={mat,k,u,v,tri:tri.map(pt=>pt.map(v=>Math.round(v*100)/100))};
              break outer;
            }
          }
          if(x0>=x+w||x1<=x-w||y0>=y+half+1.385||y1<=y-half||z0>=roof||z1<=z+.37)continue;
          tri ||= X.map((v,k)=>[v,Y[k],Z[k]]);
          near++;
          if(volumes.some(box=>intersects(tri,box))){
            rock++;
            if(!example)example={mat,tri:tri.map(pt=>pt.map(v=>Math.round(v*100)/100))};
          }
        }
      }
      for(const [left,right,back,front] of volumes){
        for(let i=0;i<=16;i++)for(let j=0;j<=12;j++){
          const u=left+(right-left)*i/16,v=back+(front-back)*j/12;
          const limit=D.coastRadius(Math.atan2(v-24,u-24),id)-Math.hypot(u-24,v-24);
          edge=Math.min(edge,limit);
          if(wl!=null&&(!D.B[id].wet||D.B[id].wet(u,v))){
            const clearance=site.floor(u,v)-wl;
            shore=Math.min(shore,clearance);
            if(clearance<.091)wet++;
          }
        }
      }
      const row={id,x,y,near,rock,route,den,lamp,edge:+edge.toFixed(3),freeboard:shore===Infinity?null:+shore.toFixed(3),wet};
      rows.push(row);
      if(rock||route||den||lamp||wet||edge<.387)faults.push({row,example});
    }
  }finally{PP.WILDLANDS=W;}
  console.table(rows);
  if(faults.length){
    console.log(JSON.stringify(faults));
    throw Error('工坊与实心岩壁、树干或水域存在冲突');
  }
  console.log('工坊净空与岸线通过，'+rows.length+' 个地点。');
}
// 和建模线程一样不提供 DOM，直接验材质、网格、树根表复制及季节特例。
function checkModels(){
  const vm=require('node:vm'),assert=require('node:assert/strict');
  const env=vm.createContext({window:{},console,performance});
  require('./load-landscapes.cjs')(env);
  if(outArg==='--shoals')return checkDives(env);
  if(outArg==='--sites')return checkSites(env);
  const {DEST:D,g3}=env.window.PP;
  const list=which==='all'?D.LIST.filter(id=>!D.local(id)):which.split(',');
  const rows=[];
  for(const id of list){
    if(!D.B[id])throw Error('岛名不存在 '+id);
    const names=D.lampNames(id);
    assert.equal(new Set(names).size,D.lamps(id).length,id+' 灯名唯一');
    for(const season of ['spring','summer','autumn','winter']){
      const tag=id+' '+season;
      const m=D.build(id,{season,snow:season==='winter'});
      const pickCounts=new Map(),triangles=m.p.length/9,room=D.workroom(id);
      let snow=0,glow=0,tiny=0;
      assert(Number.isInteger(triangles)&&triangles>0&&triangles<250000,tag+' 三角面预算');
      for(const key of ['p','n','c','m','w']){
        assert.equal(m[key].length,triangles*(['m','w'].includes(key)?3:9),tag+' 顶点长度 '+key);
        assert(m[key].every(Number.isFinite),tag+' 非有限值 '+key);
      }
      const p=m.p;
      for(let i=0;i<p.length;i+=9){
        const v=i/3,pk=Math.floor(m.m[v]/32),material=m.m[v]%32;
        assert(Number.isInteger(material)&&material>=0,tag+' 材质');
        pickCounts.set(pk,(pickCounts.get(pk)||0)+1);
        if(material===g3.MAT.snow)snow++;
        if(pk===D.PK.lmk||pk===D.PK.tea||pk===D.PK.station){
          const x=p[i+3]-p[i],y=p[i+4]-p[i+1],z=p[i+5]-p[i+2];
          const u=p[i+6]-p[i],v=p[i+7]-p[i+1],w=p[i+8]-p[i+2];
          if(Math.hypot(y*w-z*v,z*u-x*w,x*v-y*u)<1e-6)tiny++;
          if(material===g3.MAT.glow&&pk===D.PK.lmk){
            for(let k=i;k<i+9;k+=3){
              const [a,b,h]=room.bulb;
              if(Math.hypot(p[k]-a,p[k+1]-b,(p[k+2]-h)*.408)<.614)glow++;
            }
          }
        }
      }
      const roots=D.trees(id),saved=JSON.stringify(roots);
      D.restoreTrees(id,JSON.parse(saved));assert.equal(JSON.stringify(D.trees(id)),saved,tag+' 树根表恢复');
      for(const pk of [D.PK.gate,D.PK.lmk,...D.lamps(id).map((_,k)=>D.PK.lamp+k),...roots.map((_,k)=>D.PK.tree+k)]){
        assert((pickCounts.get(pk)||0)>1,tag+' 交互编号 '+pk);
      }
      if(id==='coffee')assert.equal(snow,0,tag+' 咖啡园常绿');
      if(id==='snow')assert((pickCounts.get(D.PK.tea)||0)>1,tag+' 茶壶');
      if(id==='antarctic')assert((pickCounts.get(D.PK.station)||0)>1,tag+' 记录仪');
      assert.equal(tiny,0,tag+' 工坊针尖面');
      assert(glow>0,tag+' 灯泡光源和模型不匹配');
      assert.equal(m.sway,0,tag+' 摆动状态');
      assert.equal(m.pick,0,tag+' 交互状态');
      rows.push({id,season,triangles,workshop:pickCounts.get(D.PK.lmk),trees:roots.length,snow});
    }
  }
  console.table(rows);
  console.log('四季建模通过，'+list.length+' 个地点，'+rows.length+' 套网格。最大三角面数 '+Math.max(...rows.map(r=>r.triangles)));
}
if(['--seasons','--shoals','--sites'].includes(outArg))checkModels();
else runPlaytest(test,opts).catch(e=>{console.error(e);process.exitCode=1;});
