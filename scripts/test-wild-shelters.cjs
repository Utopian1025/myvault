// 使用隔离存档、游戏自身的眼位与遮挡，机位只用于观察。真实进出和学习另跑 test-wildlands。
// node scripts/test-wild-shelters.cjs OUT desert|jungle|snow|forest|home|coffee [day|night|both] [walk,front,side,...] [summer|winter]
// 双站同窗示例 node scripts/test-wild-shelters.cjs OUT "jungle,coffee" both "front,bloom|all"
// node scripts/test-wild-shelters.cjs --measure
// node scripts/test-wild-shelters.cjs --timber
// node scripts/test-wild-shelters.cjs --palms
// node scripts/test-wild-shelters.cjs --hazards
// node scripts/test-wild-shelters.cjs --fruit
// node scripts/test-wild-shelters.cjs --ridge
// node scripts/test-wild-shelters.cjs --bracts jungle|coffee
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const [directory,id,phase='day',keys='all',season='summer']=process.argv.slice(2);
const places=['desert','jungle','snow','forest'];
// 两处是沿田野路线自然经过的脚位和朝向。其它是相对地标的实地站位 [x,y,看向x,y,z]。
const walk={
  desert:[27.571605110642782,29.80006022105365,1.25,-2.6330246020146624,-.06262565530011009],
  jungle:[15.770026514190146,32.28244632806489,2.75,-.364409490051974,-.322390942831049]
};
const views={
  // 咖啡园取日晒场边坡的野花。与咖啡树白花和采摘点各自独立。
  coffee:{approach:[-4.02,12.37,-1.984,10.701,1.14],seed:[-2.94,11.72,-1.984,10.701,1.03,true],
    path:[-.95,13.81,.151,11.93,.98],terrace:[3.928,12.28,4.715,12.962,1.233,true],
    gap:[4.115,-7.424,4.04,-8.95,1.23],edge:[6.045,2.928,6.864,1.904,1.1,true]},
  home:{front:[-1.573,.75,1.296,1.134,2.643],near:[-.167,1.184,1.222,1.172,2.45,true],
    side:[-.484,-.199,1.305,1.186,2.463,true],top:[.091,1.086,1.213,1.161,2.621],
    return:[-1.794,-.51,1.26,1.198,2.58],reverse:[-.167,1.615,1.358,1.195,2.365,true]},
  forest:{shelf:[.29,-.383,-2.278,-1.476,3.667],stack:[-.582,-.913,-2.24,-1.625,3.552],
    shelfEnd:[.19,1.722,-2.336,-1.422,3.662],hearth:[.571,.24,-1.748,-2.367,5.67],
    wood:[4.93,4.104,4.42,1.51,3.201],haul:[7.144,2.354,4.421,1.093,3.327],
    yard:[4.19,6.151,3.81,1.697,4.563]},
  desert:{front:[-2.7,13.1,.5,0,7.3],pole:[-2.56,6.57,-4.75,3.375,6.4],heel:[-2.97,4.63,-4.56,3.42,3.31],
    ridgeLeft:[-2.7,13.1,-17.23,-14.62,6.74],windward:[-6.98,12.45,-18.87,-12.43,7.83],
    jars:[.13,6.914,3.623,4.771,2.39],oasis:[-4.1,6.315,-10.3,4.52,11.24],
    peg:[-8.51,5.36,-5.14,3.51,6.42],lining:[.09,1.78,-4.79,2.6,9.24],ridge:[2.16,2.05,-.45,-.16,12.7],
    side:[-12.91,1.78,0,0,8.77],return:[-1.08,.29,0,6,6.61]},
  jungle:{front:[3.68,11.96,0,0,8.5],side:[-13.13,.31,-1,0,11.72],eaves:[-7,.17,-4.17,.42,10.51],
    lip:[3.68,11.96,2.69,9.74,3.746],bloom:[4.26,9.35,2.72,9.68,3.67,true],
    fruit:[-1.379,3.546,-2.541,2.772,7.052],ties:[-.448,.326,-2.524,2.599,10.641],
    heel:[-4.81,6.33,-3.1,2.72,5.38],peak:[-.24,7.35,-1.3,3.21,13],
    lining:[.5,1.91,-3.81,1.5,12.14],ridge:[.06,1.64,.48,-1.25,15.85],return:[-.4,.2,0,6,7.2]},
  snow:{front:[2.93,14.27,0,0,6.73],side:[-5.934,-.861,-2.5,0,7.49],back:[1.477,-5.176,0,-2,7.02],
    drift:[-7.263,-3.241,-.37,-.411,7.221],crown:[-6.098,.235,-2.202,0,12.824],
    windward:[5.418,.236,.089,-.456,7.356],
    heel:[-3.297,5.094,-3,3.59,3.91],rack:[5.07,3.872,2.85,3.12,4],arch:[-.11,7.75,0,3.74,9.45],
    cheek:[-.19,2.39,-1.77,3.64,9.67],lining:[.39,1.72,-3.38,-1.27,8.32],
    ridge:[-.6,1.43,-.08,-.68,15.45],return:[.21,.1,0,5.86,7.67]}
};

async function photos(page,id,keys,directory){
  const out=path.resolve(directory);
  fs.mkdirSync(out,{recursive:true});
  const report=await page.evaluate(async ({id,phase,season,walk,views})=>{
    const P=window.PP,I=P.isle,D=I.fpDebug,W=P.DEST;
    if(!P.g3.init())throw Error('缺少 WebGL 2');
    const env=P.env.get();
    let light=phase==='both'?'day':phase;
    P.env.get=()=>({...env,time:{...env.time,phase:light},fx:season==='winter'?{snow:1}:{}});
    P.season=()=>season;
    Object.assign(P.G.save.settings,{quiet:true,fpKeysHide:true,fpFull:true,fpHands:true,fpMouse:false,fpDist:0,isleBg:true,fpQ:'fine',islePix:false});
    P.G.save.flags.journalWelcome=1;
    P.setView('isle');I.sync();I.fpStart();
    if(id!=='home'){
      if(P.HORIZON&&!(await P.HORIZON.prepare(id).ready))throw Error('未载入远景 '+id);
      I.travel(id);
    }
    const gl=P.g3.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const gpu=gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL||gl.RENDERER);
    if(/swiftshader|warp|software|llvmpipe|basic render/i.test(gpu))throw Error('请使用原生显卡');
    const canvas=document.getElementById('stage'),ctx=canvas.getContext('2d'),f=I.fpState();
    canvas.width=P.G.W;canvas.height=P.G.H;
    D.rebuild();f.keys.clear();f.auto=f.mx=f.my=null;
    for(let i=0;i<18;i++)D.tick(1/30);
    function draw(){
      f.last=performance.now();
      ctx.clearRect(0,0,canvas.width,canvas.height);I.renderBack(ctx);I.renderFront(ctx);
      if(f._herr||f._err||gl.isContextLost()||gl.getError())throw Error(f._herr||f._err||'渲染错误');
    }
    draw();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
    if(P.g3.fullWorld&&(!(await P.g3.fullWorld())||P.g3.worldStage()!=='full'))throw Error('精细着色器不可用');
    const home=id==='home',{u:cx,v:cy}=home?P.FORT.WORKSHOP:W.landmark(id),floor=home?P.CITY.GT:W.surfZ(id,cx,cy);
    window.viewShelter=({key,phase})=>{
      light=phase;
      const here=key==='walk',q=here?walk:views[key];
      const [x,y,tx,ty,tz,low=false]=q;
      let u=here?x:cx+x,v=here?y:cy+y,z;
      // 各地实际可站的格面由场景返回。探查时遮住的站位列为失败，不能穿进墙内取景。
      z=here?tx:D.surf(u,v,(home?floor:W.surfZ(id,u,v))+.9)?.z;
      // 工坊右手是实心米袋。沿桌脚向左挪，给双脚留一小步空隙，保留原目标。
      if(home&&key==='reverse'){
        for(let i=1;i<=32&&(D.blocked(u,v,z)||D.blocked(u,v+.141,z));i++){
          v=cy+y-i*.021;
          z=D.surf(u,v,floor+.9)?.z;
        }
      }
      if(!Number.isFinite(z)||D.blocked(u,v,z))return {key,u,v,z,failed:'受阻'};
      Object.assign(f.q,{u,v,z,lv:1});
      Object.assign(f,{swim:false,under:false,air:false,vz:0,auto:null,crouch:false,crouchT:low,glide:false});
      const yaw=here?ty:Math.atan2(ty-y,tx-x);
      const pitch=here?tz:Math.atan2(.408*(floor+tz-z-7.2),Math.hypot(ty-y,tx-x));
      Object.assign(f,{aimT:-Infinity,camZ:null,eyeH:null,_cam:null,_camT:null,fade:0,yaw,pitch});
      for(let i=0;i<(home?32:12);i++)D.tick(1/60);
      if(home||id==='coffee'||key==='bloom'||key==='lip'||key==='ridgeLeft'||key==='windward'){
        const [a,b,c]=D.camera().eye;
        Object.assign(f,{yaw:Math.atan2(cy+ty-b,cx+tx-a),pitch:Math.atan2(.408*(floor+tz-c),Math.hypot(cx+tx-a,cy+ty-b)),_cam:null});
        for(let i=0;i<4;i++)D.tick(1/60);
      }
      if(f.swim||D.blocked(f.q.u,f.q.v,f.q.z)||Math.hypot(f.q.u-u,f.q.v-v)>.1||Math.abs(f.q.z-z)>.35)
        return {key,u,v,z,failed:'脚位不稳',q:{...f.q}};
      draw();draw();
      return {key,u:f.q.u,v:f.q.v,z:f.q.z,yaw:f.yaw,pitch:f.pitch,eye:D.cam()?.eye,
        image:canvas.toDataURL().split(',')[1]};
    };
    return {id,phase,season,cx,cy,floor,gpu,triangles:D.cpu().p.length/9,views:[]};
  },{id,phase,season,walk:walk[id],views:views[id]});
  const names=walk[id]?['walk']:[];names.push(...Object.keys(views[id]));
  for(const light of phase==='both'?['day','night']:[phase])for(const key of (keys==='all'?names:keys.split(','))){
    assert(names.includes(key),'未知机位 '+key);
    const {image,...info}=await page.evaluate(k=>window.viewShelter(k),{key,phase:light});
    info.phase=light;
    if(phase==='both'&&light==='night')info.key='night-'+key;
    report.views.push(info);
    if(image)fs.writeFileSync(path.join(out,info.key+'.png'),Buffer.from(image,'base64'));
    if(info.failed)console.warn(info);
  }
  fs.writeFileSync(path.join(out,'positions.json'),JSON.stringify(report,null,2));
  console.log(id,report.triangles,report.gpu,report.views.length,'个机位');
  assert(report.views.every(v=>!v.failed),'存在不能站立的机位');
}
if(directory==='--measure')measure();
else if(directory==='--hazards')hazards();
else if(directory==='--timber')timber();
else if(directory==='--palms')palms();
else if(directory==='--fruit')fruit();
else if(directory==='--ridge')ridge();
else if(directory==='--bracts')bracts(id);
else {
  const ids=id?.split(',')||[],sets=keys.split('|');
  assert(directory&&ids.length&&ids.length<=2&&ids.every(id=>Object.hasOwn(views,id))&&
    (ids.length===sets.length||sets.length===1)&&['day','night','both'].includes(phase)&&['summer','winter'].includes(season),'用法见文件开头');
  assert.equal(process.env.DESKTOPIA_GPU,'1','需要开启原生显卡');
  runPlaytest(async page=>{
    for(const [i,id] of ids.entries())
      await photos(page,id,sets[i]||sets[0],ids.length===1?directory:path.join(directory,id));
  },{viewport:{width:822,height:642},nativeGPU:true,async setup(page){
    page.setDefaultTimeout(120000);
    await page.addInitScript(()=>{
      window.requestAnimationFrame=()=>0;
      let seed=2072;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    });
  }}).catch(e=>{console.error(e);process.exitCode=1;});
}

// 用工坊自身的原始三角面检验屋皮、收边和净空。其余岛景的硬碰撞由 test-wildlands --sites 复核。
// 正交投影到所查截面上，以重心坐标还原深度，排除屋后的无关三角面。
function sections(m,at,z0){
  const xyz=[at.u,at.v,z0],axes=[];
  for(let d=0;d<3;d++){
    const i=(d+1)%3,j=(d+2)%3,table=new Map(),key=(u,v)=>u*8192+v;
    for(let t=0;t<m.p.length;t+=9){
      const a=m.p.slice(t,t+3).map((v,k)=>v-xyz[k]);
      const b=a.map((_,k)=>m.p[t+k+3]-m.p[t+k]),c=a.map((_,k)=>m.p[t+k+6]-m.p[t+k]);
      const det=b[i]*c[j]-b[j]*c[i];
      if(Math.abs(det)<1e-9)continue;
      const normal=m.n[t+d];
      const face={id:t/9,mat:m.m[t/3]%32,normal,db:m.n[t+3+d]-normal,dc:m.n[t+6+d]-normal,a,b,c,det};
      const range=k=>[Math.floor((a[k]+Math.min(0,b[k],c[k]))*2),Math.floor((a[k]+Math.max(0,b[k],c[k]))*2)];
      const [u,v]=range(i),[x,y]=range(j);
      for(let r=u;r<=v;r++)for(let l=x;l<=y;l++){
        const hash=key(r,l);let slot=table.get(hash);
        if(!slot)table.set(hash,slot=[]);
        slot.push(face);
      }
    }
    axes[d]=(x,y)=>{
      const hits=[];
      for(const f of (table.get(key(Math.floor(x*2),Math.floor(y*2)))||[])){
        const {a,b,c,det}=f;
        const u=((x-a[i])*c[j]-(y-a[j])*c[i])/det,v=((y-a[j])*b[i]-(x-a[i])*b[j])/det;
        if(u>=-1e-6&&v>=-1e-6&&u+v<=1.000001)
          hits.push({id:f.id,mat:f.mat,normal:f.normal+f.db*u+f.dc*v,t:a[d]+b[d]*u+c[d]*v});
      }
      return hits.sort((a,b)=>a.t-b.t);
    };
  }
  return axes;
}

// 沿两处真实支点切开木垛。只读树皮三角形，不借用建模时填写的轴心或半径。
// 同一根木材的闭合截线按共享端点分组，再对每根上层木材与下层两根做分离轴试验。
function stack(m,M,at,z0,Z,check,key,d,station,lo,hi,width,under){
  const nLogs=key==='bench'?3:width*3-3;
  endCaps(m,M,at,z0,check,key,d,station,lo,hi,nLogs);
  const K=2.83/1.155,off=[at.u,at.v,z0],parts=new Map(),p=m.p;
  for(let i=0;i<p.length;i+=9){
    if(m.m[i/3]%32!==M.bark&&!(key==='bench'&&m.m[i/3]%32===M.plank))continue;
    const pts=[];
    for(let j=0;j<3;j++){
      const a=i+3*j,b=i+3*((j+1)%3);
      const t=(station+off[d]-p[a+d])/(p[b+d]-p[a+d]);
      if(!(t>0&&t<1))continue;
      const atCut=k=>p[a+k]-off[k]+(p[b+k]-p[a+k])*t;
      const u=atCut(1-d),z=atCut(2);
      if(u>lo&&u<hi&&z>-.2&&z<(key==='bench'?3.571:3.132))pts.push([u,z/K]);
    }
    if(pts.length!==2)continue;
    // 同层圆木可能恰好相切，两个端面的纵向范围相同时才共享截线。
    const axis=[p[i+d],p[i+3+d],p[i+6+d]];
    const span=Math.min(...axis)+'/'+Math.max(...axis)+'/';
    const keys=pts.map(p=>span+p.map(x=>x.toFixed(7)).join(','));
    const group=parts.get(keys[0])||new Map(),other=parts.get(keys[1]);
    if(other&&other!==group)for(const [k,q] of other){group.set(k,q);parts.set(k,group);}
    keys.forEach((k,j)=>{group.set(k,pts[j]);parts.set(k,group);});
  }
  const rows=[],bounds=(p,d)=>[Math.min(...p.map(q=>q[d])),Math.max(...p.map(q=>q[d]))];
  const hulls=[];
  for(const group of new Set(parts.values())){
    if(group.size<12)continue;
    const p=Array.from(group.values()),[x0,x1]=bounds(p,0),[z0,z1]=bounds(p,1);
    if(x1-x0<.24)continue;
    const x=(x1+x0)*.5,z=(z1+z0)*.5;
    p.sort((a,b)=>Math.atan2(a[1]-z,a[0]-x)-Math.atan2(b[1]-z,b[0]-x));
    hulls.push({p,x,z,bottom:z0*K});
    check(key+'Circular',Math.abs((x1-x0)/(z1-z0)-1)<.03,station,x,x1-x0,z1-z0);
  }
  check(key+'Count',hulls.length===nLogs,station,hulls.length);
  if(hulls.length!==nLogs)return;
  hulls.sort((a,b)=>a.z-b.z);
  for(let k=0;k<3;k++)rows.push(hulls.splice(0,width-k).sort((a,b)=>a.x-b.x));
  const bearing=[],gaps=[];
  for(const {x,bottom} of rows[0]){
    const [u,v]=d?[x,station]:[station,x];
    // 积雪可略陷入雪地。林屋的垫木与搁板必须真有承托面。
    const deck=key==='drift'?under(at.u+u,at.v+v)-z0:Z(u,v).findLast(h=>h.mat===M.plank&&h.normal>.99&&h.t<=bottom+.10&&
      (key!=='bench'||h.t<=1.751))?.t;
    bearing.push(bottom-deck);
    check(key+'Foot',bottom>=deck-(key==='drift'?.07:.029)&&bottom-deck<.003,station,x,bottom,deck);
  }
  function clearance(a,b){
    let gap=-Infinity;
    for(const p of [a,b])p.forEach(([x,z],j)=>{
      const next=p[(j+1)%p.length],dx=next[0]-x,dz=next[1]-z,len=Math.hypot(dx,dz);
      if(len<1e-7)return;
      const proj=([u,h])=>(u*dz-h*dx)/len;
      const A=a.map(proj),B=b.map(proj);
      gap=Math.max(gap,Math.min(...A)-Math.max(...B),Math.min(...B)-Math.max(...A));
    });
    return gap;
  }
  for(let j=1;j<3;j++)rows[j].forEach(({p,x},i)=>{
    for(const k of [i,i+1]){
      const delta=clearance(p,rows[j-1][k].p);
      check(key+'Stack',delta<.0015&&delta>-.012,station,x,i,k,delta);
      gaps.push(delta);
    }
  });
  const range=a=>[Math.min(...a),Math.max(...a)].map(x=>+x.toFixed(5));
  console.log(key,station,'脚底 Δz',range(bearing),'叠放',gaps.length,'对 Δ平面',range(gaps));
}

// 仅在自己的测试网格上记录实际调用。先广筛可能堆叠的横料，再用 --measure 查实物。
// 篱笆和穿孔隔墙中的横档本就要透光。它们保留在报告中，但不能按相邻柴木的接触要求验收。
function timber(){
  const env=require('node:vm').createContext({window:{},console,performance});
  const {DEST:D,g3:G,WILDLANDS:W,COUNTRY3D:C}=require('./load-landscapes.cjs')(env);
  const M=G.MAT,errors=[];
  for(const id of D.LIST.filter(id=>!D.local(id))){
    const m=new G.Mesh(),stem=m.stem,logs=[];
    m.stem=function(a,b,r,t,col,mat){
      const R=(r+t)*.5,d=b[0]-a[0],h=b[1]-a[1],l=Math.hypot(d,h);
      if(R>.051&&[M.plank,M.bark,M.pplank,M.flat].includes(mat)&&Math.abs(a[2]-b[2])<.068&&l>2.51*R&&l>.36)
        logs.push({x:(a[0]+b[0])*.5+this.ox,y:(a[1]+b[1])*.5+this.oy,z:(a[2]+b[2])*.5+this.oz,
          f:d/l,g:h/l,l,r:R,mat});
      return stem.apply(this,arguments);
    };
    const floor=(x,y)=>D.surfZ(id,x,y);
    if(D.B[id].country)C.build(m,id,floor,{season:'summer'});
    else {
      const p=D.landmark(id),z0=floor(p.u,p.v);
      W.workshop(m,id,{z0,season:'summer'},p,D.PK,floor);
    }
    const groups={};
    for(const a of logs)for(const b of logs){
      if(b.z<=a.z||Math.abs(a.g*b.g+a.f*b.f)<.98)continue;
      const dx=a.x-b.x,dy=a.y-b.y,dz=b.z-a.z,off=Math.abs(dx*a.g-dy*a.f),space=a.r+b.r;
      if(Math.abs(dx*a.f+dy*a.g)>.39*Math.min(a.l,b.l))continue;
      const d=Math.hypot(dz/(2.83/1.155),off),gap=Math.hypot(dz,off)-space;
      if(d/space<.7||d/space>1.22||gap<.08)continue;
      const k=[a.mat,b.mat,a.l.toFixed(1)].join('/'),o=groups[k]||={n:0,at:[a.x,a.y,a.z],gap};
      o.n++;
      if(a.mat===M.bark&&b.mat===M.bark)errors.push(id);
    }
    console.log('timber',id,logs.length,JSON.stringify(groups,(_,v)=>typeof v==='number'?+v.toFixed(3):v));
  }
  assert.equal(errors.length,0,'核对新增的架空横向带皮木材 '+Array.from(new Set(errors)));
}

// 截线左右都看一遍。锯口外沿必须以树皮最后一个截面的实际顶点收边，中间至少两道年轮。
// 逐条核对前后切面与侧面的边。贴在端面前方的独立圆片不能算作相连。
function endCaps(m,M,at,z0,check,key,d,station,lo,hi,width){
  const p=m.p,off=[at.u,at.v,z0],sign=key==='bench'?-1:1;
  const map=new Map(),ends=[];
  const pos=i=>[p[i+d]-off[d],p[i+1-d]-off[1-d],p[i+2]-z0];
  const index=a=>a.map(x=>x.toFixed(6)).join(',');
  for(let i=0;i<p.length;i+=9){
    const mat=m.m[i/3]%32;
    if(mat!==M.bark&&mat!==M.flat&&mat!==M.plank)continue;
    const tri=[pos(i),pos(i+3),pos(i+6)];
    if(tri.some(a=>a[1]<lo||a[1]>hi||a[2]<-.2||a[2]>(key==='bench'?3.571:3.132)))continue;
    const min=Math.min(...tri.map(p=>p[0])),max=Math.max(...tri.map(p=>p[0]));
    for(let j=0;j<3;j++){
      const a=tri[j],b=tri[(j+1)%3],edge=[index(a),index(b)].sort().join(':');
      if(Math.abs(a[0]-b[0])<1e-7&&mat===M.bark&&min<station&&max>station)
        ends.push({edge,front:sign*(a[0]-station)>0,x:a[0]});
      if(max-min<.016){
        const entry=map.get(edge)||[];
        entry.push({face:i/9,mat,n:m.n[i+d],tri});
        map.set(edge,entry);
      }
    }
  }
  const outer=ends.filter(s=>s.front);
  check(key+'Edges',outer.length===width*12&&ends.length===width*24,ends.length,outer.length);
  for(const {edge,front} of ends){
    const hits=map.get(edge)||[];
    const normal=(front?sign:-sign);
    check(key+'Ends',hits.length===1&&hits[0].n*normal>.85&&(!front||hits[0].mat===M.flat),edge,hits[0]);
  }
  let clusters=0;
  const seen=new Set();
  for(const {edge} of outer){
    if(seen.has(edge))continue;
    clusters++;
    const queue=[edge],faces=new Set();
    for(const e of queue){
      if(seen.has(e))continue;
      seen.add(e);
      const adjacent=map.get(e)||[];
      for(const face of adjacent){
        if(faces.has(face.face))continue;
        faces.add(face.face);
        for(let j=0;j<3;j++){
          const side=[index(face.tri[j]),index(face.tri[(j+1)%3])].sort().join(':');
          if(!seen.has(side))queue.push(side);
        }
      }
    }
    check(key+'Rings',faces.size>=108,edge,faces.size);
  }
  check(key+'Cuts',clusters===width,clusters);
}

// 在相同的灯光、碰撞和量纲之外独立核工作台里三根端头，直接调用正式搁架。
// 这里不造主岛和整屋，保留原过程给出的底板、台面、工坊与格口尺寸。
function benchMesh(G,env){
  const source=fs.readFileSync(path.join(__dirname,'../renderer/js/fort.js'),'utf8').replace(/\r/g,'');
  const shelf=source.slice(source.indexOf('  function workshopShelf('),source.indexOf('\n  function workshop(m,'));
  const util=source.slice(source.indexOf('  const H = '),source.indexOf('\n',source.indexOf('  const shade = ')));
  const lines=source.split('\n'),setup=lines.find(s=>s.includes('const bx0=u+')&&s.includes('bx1=u+'));
  const board=lines[lines.indexOf('    workshopShelf(m,bx0,bx1,v,z0);')-1];
  assert.ok(setup&&board?.includes('m.box(bx0')&&shelf.includes('function workshopShelf'));
  const build=require('node:vm').runInContext('(function(m,M){const u=0,v=0,z0=0,W2="#633f30";\n'+
    util+'\n'+shelf+'\n'+setup+'\n'+board+'\nworkshopShelf(m,bx0,bx1,v,z0);return bx0;})',env);
  const m=new G.Mesh(),u=build(m,G.MAT);
  return {m,at:{u,v:0}};
}

// 盐、椒小颗粒按相连三角形分组。至少有一个底点要落在该碟的粗磨料或盘内壁里。
function condiments(m,M,at,z0,Z,check){
  for(const [name,cx,cy,z,r,h,n] of [['salt',-2.682,-1.834,3.282,.416,1.126,13],
    ['pepper',-2.682,-.791,3.282,.324,.311,16],['seasoning',.53,-1.98,3.53,.319,.512,15]]){
    const groups=new Map(),p=m.p;
    for(let t=0;t<p.length;t+=9){
      if(m.m[t/3]%32!==M.flat)continue;
      const ps=[0,3,6].map(i=>[p[t+i]-at.u,p[t+i+1]-at.v,p[t+i+2]-z0]);
      if(ps.some(q=>Math.hypot(q[0]-cx,q[1]-cy)>r+.01||q[2]<z-.001||q[2]>z+h+.177))continue;
      const keys=ps.map(q=>q.map(x=>x.toFixed(6)).join('/'));
      const first=groups.get(keys[0])||{points:new Map(),ids:new Set()};
      keys.forEach((k,j)=>{
        const g=groups.get(k);
        if(g&&g!==first){
          for(const [v,q] of g.points){first.points.set(v,q);groups.set(v,first);}
          for(const i of g.ids)first.ids.add(i);
        }
        groups.set(k,first);first.points.set(k,ps[j]);
      });
      first.ids.add(t/9);
    }
    const grains=[],bed=new Set();
    for(const {points,ids} of new Set(groups.values())){
      const ps=[...points.values()],xs=ps.map(q=>q[0]);
      if(Math.max(...xs)-Math.min(...xs)>.246)for(const i of ids)bed.add(i);
      else if(ids.size>=5)grains.push(ps);
    }
    check(name+'Count',grains.length===n,grains.length);
    for(const ps of grains){
      let gap=Infinity,top=-Infinity;
      for(const [x,y,h] of ps){
        const base=Z(x,y).findLast(k=>bed.has(k.id)&&k.normal>.1);
        if(base){
          gap=Math.min(gap,h-base.t);
          top=Math.max(top,h-base.t);
        }
      }
      check(name+'Rest',gap<=.002&&gap>-.074&&top>.012,gap,top,ps[0]);
    }
  }
}

// 树根、冠幅和苗位取自正式荒岛生成器。单测两棵椰枣在原镜头里相交的那一段树干。
// 冠叶自然搭接不算碰撞。把每个枝干环包含在球内，以相邻两球的扫掠体作保守上界。
function palms(){
  const vm=require('node:vm'),env=vm.createContext({window:{},console,performance});
  const P=require('./load-landscapes.cjs')(env),trunks=[];
  const src=fs.readFileSync(path.join(__dirname,'../renderer/js/wildlands3d.js'),'utf8');
  const mark='const collar=rows.at(-1);';
  assert.ok(src.includes(mark));
  P.recordPalm=rows=>trunks.push(rows.map(r=>{
    const c=[0,1,2].map(k=>r.reduce((s,t)=>s+t.p[k],0)/r.length);
    const radius=Math.max(...r.map(t=>Math.hypot(t.p[0]-c[0],t.p[1]-c[1],(t.p[2]-c[2])*1.155/2.83)));
    // 旧叶基的中脊在两圈插值点外凸至多 .040 格并上偏 .054 高度。
    return [c[0],c[1],c[2]*1.155/2.83,radius+Math.hypot(.040,.054*1.155/2.83)];
  }));
  vm.runInContext(src.replace(mark,'if(date)PP.recordPalm(rows);'+mark),env);
  P.DEST.build('desert',{season:'summer',snow:false});
  assert.ok(trunks.length>=2);
  const box=(a,b)=>[0,1,2].map(k=>[Math.min(a[k]-a[3],b[k]-b[3]),Math.max(a[k]+a[3],b[k]+b[3])]);
  const gaps=(A,B)=>A.map(([a,b],k)=>Math.max(0,a-B[k][1],B[k][0]-b));
  const covered=trunks.map(t=>t.slice(1).map((p,i)=>box(t[i],p)));
  let low=Infinity;
  const rows=[];
  for(let i=0;i<trunks.length;i++)for(let j=0;j<i;j++){
    let min=Infinity;
    for(const a of covered[i])for(const b of covered[j])min=Math.min(min,Math.hypot(...gaps(a,b)));
    const [x,y]=walk.desert;
    const bearing=a=>Math.atan2(a[1]-y,a[0]-x);
    const delta=k=>Math.sin(bearing(trunks[i].at(k))-bearing(trunks[j].at(k)));
    rows.push([i,j,+min.toFixed(4),delta(0)*delta(-1)<0?'cross':'']);
    low=Math.min(low,min);
  }
  console.log('椰枣根点',trunks.map(t=>t[0].slice(0,2)),'最小包围盒间距',low);
  console.table(rows);
  assert.ok(low>0,'两棵棕榈的树干包围盒交叠，需要复核实际倾角');
}

// 只在测试模块里记录花和叶的真实网格，接触点以画出来的花轴为准。
// 用每一杯的下缘和抱轴片测新旧苞片有无互穿。单独查花枝和展开叶是否相交。
function bracts(id){
  assert(['jungle','coffee'].includes(id));
  const {P,context,load}=require('./isolated-castle.cjs')();
  require('./load-landscapes.cjs')(context);
  if(id==='coffee')load('js/coffee3d');
  const {face,touches,detached}=require('./surface-contact.cjs');
  const plants=[],cups=[],leaves=[],shore=[];
  const section=(m,at,p,sd)=>({p,sd,g:m.p.slice(at)});
  P.budTester={
    spathe(m,at,p,sd){cups.push(section(m,at,p,sd));},
    plant(m,at,p,sd,from){plants.push({...section(m,at,p,sd),heads:cups.slice(from)});},
    shore(m,at,p,sd,from){shore.push({...section(m,at,p,sd),heads:cups.slice(from),byWater:true});},
    fans(m,at,p,sd){leaves.push(section(m,at,p,sd));},
    count:()=>cups.length
  };
  load('js/wildlands3d',s=>s.replace('function wildflower(m,p,s,sd,id){',`
    function wildflower(m,p,s,sd,id){
      const at=m.p.length,n=PP.budTester.count();
      drawBloom(m,p,s,sd,id);
      if(id==='jungle'||id==='coffee')PP.budTester.plant(m,at,p,sd,n);
    }
    function drawBloom(m,p,s,sd,id){`)
    .replace('function riverSpathe(m,p,a,s,sd,ink){',`
    function riverSpathe(m,p,a,s,sd,ink){
      const at=m.p.length;
      opening(m,p,a,s,sd,ink);
      PP.budTester.spathe(m,at,p,sd);
    }
    function opening(m,p,a,s,sd,ink){`)
    .replace('function riverFan(m,q,sd,s,cling=false,buds,bed){',`
    function riverFan(m,q,sd,s,cling=false,buds,bed){
      const at=m.p.length,from=PP.budTester.count();
      drawShore(m,q,sd,s,cling,buds,bed);
      PP.budTester.shore(m,at,q,sd,from);
    }
    function drawShore(m,q,sd,s,cling=false,buds,bed){`)
    .replace('function parakeetFans(m,p,s,sd,bed,high=false){',`
    function parakeetFans(m,p,s,sd,bed,high=false){
      const at=m.p.length;
      newLeaves(m,p,s,sd,bed,high);
      PP.budTester.fans(m,at,p,sd);
    }
    function newLeaves(m,p,s,sd,bed,high=false){`));
  const built=P.DEST.build(id,{season:'summer'}),faces=built.p.length/9,errors=[];
  const vertices=g=>Array.from({length:g.length/9},(_,i)=>face(g,9*i));
  function contact(A,B){
    for(const a of A)for(const b of B){
      if(a.x>b.X||a.y>b.Y||a.z>b.Z||b.x>a.X||b.y>a.Y||b.z>a.Z)continue;
      if(touches(a,b,0))return [a.i,b.i];
    }
    return null;
  }
  let tested=0,connected=0,free=0,plumes=0,stages=new Set();
  for(const {g,p,sd,heads,byWater} of [...plants,...shore]){
    const fan=!byWater&&leaves.find(o=>o.sd===sd&&Math.hypot(o.p[0]-p[0],o.p[1]-p[1])<1e-5);
    const body=fan?g.concat(fan.g):g;
    const parts=detached(body.map((v,i)=>i%3===2?v-p[2]:v),.0001);
    if(parts.length){errors.push([sd,'floating',parts]);free+=parts.length;}
    if(fan)connected++;
    if(!byWater)stages.add(heads.length);
    const blades=fan?vertices(fan.g):[];
    if(byWater?![0,2,3,4].includes(heads.length):heads.length<3||heads.length>5)errors.push([sd,'count',heads.length]);
    for(let j=0;j<heads.length;j++){
      const head=heads[j],A=vertices(head.g);
      if(A.length>14)plumes++;
      const snag=contact(A,blades);
      if(snag)errors.push([sd,'blade',j,snag]);
      for(let i=0;i<j;i++){
        const pair=contact(A,vertices(heads[i].g));
        tested++;
        if(pair)errors.push([sd,'pair',i,j,pair]);
      }
    }
  }
  console.log({id,faces,plants:plants.length,shore:shore.length,cups:cups.length,stages:[...stages].sort(),plumes,tested,
    fans:leaves.length,connected,free,errors:errors.length,first:errors.slice(0,4)});
  assert(faces<250000);
  assert(plants.length>=(id==='jungle'?40:8)&&connected===leaves.length&&connected>=(id==='jungle'?12:7));
  assert(stages.size>=2&&plumes>cups.length/3);
  assert.equal([...plants,...shore].reduce((n,o)=>n+o.heads.length,0),cups.length);
  assert.deepEqual(errors,[]);
}

function ridge(){
  const {context:env}=require('./isolated-castle.cjs')(),P=require('./load-landscapes.cjs')(env);
  const vm=require('node:vm'),code=fs.readFileSync(path.join(__dirname,'../renderer/js/wildlands3d.js'),'utf8'),split='PP.WILDLANDS=Object.freeze(';
  vm.runInContext(code.replace(split,'PP.capeBuilder=cape;'+split),env);
  const end=Symbol('stop'),post=new P.g3.Mesh();
  P.WILDLANDS={...P.WILDLANDS,ground(m,id,o,F){
    P.capeBuilder(post,id,o,F);
    throw end;
  }};
  try{P.DEST.build('desert',{season:'summer'});}catch(e){if(e!==end)throw e;}
  const p=post.p;
  const eye=[26.802829868453713,33.08301077619342,6.806233875959443],yaw=-1.3312132947599544,pitch=-.02419962902129699;
  const cp=Math.cos(pitch),sp=Math.sin(pitch),cy=Math.cos(yaw),sy=Math.sin(yaw),focal=299/Math.tan(39*Math.PI/180);
  // 固定在沙漠营地 front 原相机左部。所有角度沿 822 × 598 首帧透视，
  // 以每列第一个岩面投影量轮廓。另有整岛接缝测试，对所有岬角逐一核地表。
  const strip=Array.from({length:148},()=>600);
  for(let j=0;j<p.length;j+=9){
    const points=[0,3,6].map(k=>{
      const a=j+k,x=p[a]-eye[0],y=p[a+1]-eye[1],z=(p[a+2]-eye[2])*1.155/2.83;
      const along=x*cy+y*sy,rx=-x*sy+y*cy,d=cp*along+sp*z,ry=cp*z-sp*along;
      return [411+focal*rx/d,299-focal*ry/d,d];
    });
    for(let i=0;i<3;i++){
      let a=points[i],b=points[(i+1)%3];
      if(a[2]<1||b[2]<1||a[0]===b[0])continue;
      if(a[0]>b[0])[a,b]=[b,a];
      for(let x=Math.max(0,Math.ceil(a[0]));x<=Math.min(strip.length-1,b[0]);x++){
        const y=a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]);
        strip[x]=Math.min(y,strip[x]);
      }
    }
  }
  const measure=n=>strip.map((y,i)=>Math.abs((strip[i-n]+strip[i+n])/2-y)).filter(Number.isFinite);
  const lo=Math.min(...strip),hi=Math.max(...strip);
  const peak=Math.max(...measure(4)),shoulder=Math.max(...measure(11));
  console.log('陶帐左侧岩脊',{faces:p.length/9,lo,hi,peak,shoulder});
  assert.ok(lo>235&&hi<326&&hi-lo>27&&shoulder>2.35,'保留可辨认的风蚀岩肩和谷口');
  assert.ok(peak<2.96,'4 像素半宽的尖齿不应把沙漠天际线切成碎屑');
}

// 只在离线模块里标出每根果实的三角面区间。反转高度用挂绳端替代地面，
// 真实求交检查每一条苞片、叶鞘和小花有依托，另查相邻果肉之间的交叉。
function fruit(){
  const {face,touches,detached}=require('./surface-contact.cjs'),vm=require('node:vm');
  const env=vm.createContext({window:{},console,performance}),P=require('./load-landscapes.cjs')(env);
  const fn='  function plantain(m,p){',start="        tube(m,[at(",end='    // 绳上吊的是一整穗';
  const src=fs.readFileSync(path.join(__dirname,'../renderer/js/wildlands3d.js'),'utf8');
  const a=src.indexOf(fn),b=src.indexOf(end,a);
  assert.ok(a>=0&&b>a,'检查果梗标记');
  const code=src.slice(0,a)+'  PP.bunch=plantain;\n'+src.slice(a,b).replace(start,'        PP.tips.push(m.p.length);\n'+start)+
    '    PP.tips.push(m.p.length);\n'+src.slice(b).replace('      const rim=at(',
      '      PP.blooms.push(m.p.length);\n      const rim=at(');
  P.tips=[];P.blooms=[];
  vm.runInContext(code,env);
  const m=new P.g3.Mesh();
  P.bunch(m,[0,0,0]);
  const free=detached(m.p.map((v,k)=>k%3===2?.311-v:v),.001);
  function bodies(starts){
    return starts.slice(1).map((end,i)=>{
      const fs=[];
      for(let j=starts[i];j<end;j+=9)fs.push(face(m.p,j));
      return fs;
    });
  }
  function overlaps(parts){
    const bad=[];
    for(let i=0;i<parts.length;i++)for(let j=0;j<i;j++){
      let count=0;
      for(const a of parts[i])for(const b of parts[j]){
        if(a.x>b.X||a.y>b.Y||a.z>b.Z||b.x>a.X||b.y>a.Y||b.z>a.Z)continue;
        if(touches(a,b,0))count++;
      }
      if(count)bad.push([i,j,count]);
    }
    return bad;
  }
  const parts=bodies(P.tips),bad=overlaps(parts);
  const flowers=bodies([...P.blooms,m.p.length]),petals=overlaps(flowers);
  console.log('果实数',parts.length,'小花',flowers.length,'实面',m.p.length/9,
    '悬空',free,'果肉穿插',bad,'花管穿插',petals);
  assert.equal(parts.length,22);
  assert.equal(flowers.length,7);
  assert.deepEqual(petals,[]);
  assert.deepEqual(free,[]);
  assert.deepEqual(bad,[]);
}

// 同一台冬季冰原上植入已知故障。只加在自己的离线网格上，不碰碰撞表或游戏存档。
// 防止把所有雪材、同灯相邻的杂物或高于脚踝的铺石一起放过去。
function hazards(){
  const vm=require('node:vm'),assert=require('node:assert/strict');
  const env=vm.createContext({window:{},console,performance});
  const P=require('./load-landscapes.cjs')(env),W=P.WILDLANDS,M=P.g3.MAT;
  const src=fs.readFileSync(path.join(__dirname,'test-wildlands.cjs'),'utf8').replace(/\r/g,'');
  const start=src.indexOf('function terrainPoints('),end=src.indexOf('\n}',src.indexOf('function checkSites('))+2;
  assert.ok(start>=0&&end>start,'检查净空测试接口');
  let report;
  const sound={table(){},log(s){if(typeof s==='string'&&s.startsWith('[{'))report=JSON.parse(s);}};
  const check=vm.runInNewContext(src.slice(start,end)+'\ncheckSites;',{
    require,which:'snow',size:'winter',passages:{},console:sound
  });
  for(const what of ['clear','lamp','apron','den','route']){
    report=null;
    P.WILDLANDS={...W,ground(m,id,o,F){
      W.ground(m,id,o,{...F,lampFoot(k,a,b,mat){
        if(what==='apron'&&!k)for(let j=a+2;j<b;j+=3)m.p[j]+=.816;
        F.lampFoot(k,a,b,mat);
      }});
      if(['lamp','den','route'].includes(what)){
        const [x,y]=what==='lamp'?F.lamps[0]:what==='den'?F.dens[0]:F.way[1];
        const j=m.p.length,z=F.floor(x,y)+.92,held=m.pick;
        m.pk(0);
        m.tri([x-.12,y-.12,z],[x+.12,y-.12,z],[x,y+.12,z],'#edf2f8',M.snow);
        m.pk(held);
        if(what!=='lamp')F.pathLayer(what==='den'?'snow':'stone',j,m.p.length);
      }
    }};
    if(what==='clear')check(env);
    else if(what==='apron')assert.throws(()=>check(env),/积雪或砂脊/);
    else {
      assert.throws(()=>check(env),/存在冲突/);
      assert.ok(report?.[0]?.row?.[what]>0,what+' 未正确归因');
    }
    console.log('冰原对照',what,what==='clear'?'正常通过':'成功拦截');
  }
  P.WILDLANDS=W;
}

function measure(){
  const failures=[];
  const env=require('node:vm').createContext({window:{},console,performance});
  require('./load-landscapes.cjs')(env);
  const {DEST:D,g3:G,WILDLANDS:W}=env.window.PP,M=G.MAT;
  // 施工高度用中心采样，墙脚与陶台必须另按原始网格三角面。连续地形在格间能与它不一样。
  const source=fs.readFileSync(path.join(__dirname,'../renderer/js/dest3d.js'),'utf8');
  const from=source.indexOf('  function meshFloor('),to=source.indexOf('\n  }',from);
  assert.ok(from>=0&&to>from,'复核地表插值接口');
  const meshFloor=require('node:vm').runInContext('('+source.slice(from,to+4)+')',env);
  for(const place of places){
    const at=D.landmark(place),surface=(x,y)=>D.surfZ(place,x,y),z0=surface(at.u,at.v);
    const floor=(x,y)=>meshFloor(x,y,surface);
    const m=new G.Mesh();
    W.workshop(m,place,{z0,season:'summer',snow:false},at,D.PK,floor);
    const [X,Y,Z]=sections(m,at,z0);
    const counts={place,triangles:m.p.length/9},first={};
    const check=(name,good,...p)=>{
      counts[name]??=0;
      if(!good){counts[name]++;first[name]??=p;}
    };
    for(let k=0;k<=30;k++)for(let j=0;j<=60;j++){
      const x=(k-15)*.06,y=.93+j*.075;
      const cross=Z(x,y).find(h=>h.t>.45&&h.t<8.18);
      check('aisle',!cross,x,y,cross);
    }
    if(place==='desert'){
      // 从实物找晾陶用的找平面。沿每只罐的足圈测到底下的地面，不让罐子只凭中心一点站稳。
      const pads=new Map();
      for(let t=0;t<m.p.length;t+=9){
        if(m.m[t/3]%32!==M.soil||m.n[t+2]<.999)continue;
        const x=m.p[t+6]-at.u,y=m.p[t+7]-at.v,z=m.p[t+8]-z0;
        if(x<2.6||y<3.7)continue;
        const points=pads.get(x+','+y)||[];
        points.push([x,y,z,m.p[t]-at.u,m.p[t+1]-at.v]);
        pads.set(x+','+y,points);
      }
      check('padCount',pads.size===3,pads.size);
      for(const pad of pads.values()){
        check('padRim',pad.length===14,pad.length);
        const [x,y,z]=pad[0],sole=new Set();
        for(let t=0;t<m.p.length;t+=3){
          if(m.m[t/3]%32!==M.flat)continue;
          const u=m.p[t]-at.u,v=m.p[t+1]-at.v,h=m.p[t+2]-z0;
          if(h>z+.01||h<z-.03||Math.hypot(u-x,v-y)>.449)continue;
          if(sole.has(u+','+v))continue;
          sole.add(u+','+v);
          const rest=Z(u,v).some(l=>l.mat===M.soil&&l.t>=h&&l.t-h<.027);
          check('pot',rest&&floor(at.u+u,at.v+v)<h+z0,u,v,h);
        }
        check('potCircle',sole.size===20,sole.size);
      }
      // 按足量位数核合同一根经线的坐标。顶布的 64+36 对边必须与外墙或门帘逐段缝合。
      const seam=new Map(),edgeKey=p=>p.map(v=>v.toFixed(6)).join(',');
      for(let i=0;i<m.p.length;i+=9){
        if(m.m[i/3]%32!==M.cloth)continue;
        const tri=[0,3,6].map(k=>[m.p[i+k]-at.u,m.p[i+k+1]-at.v,m.p[i+k+2]-z0]);
        for(let j=0;j<3;j++){
          const s=tri[j],t=tri[(j+1)%3];
          // 墙角的第一行斜剖也在边界线上，但竖向落差逾 1 格。它不是水平的裁口。
          if(Math.min(s[2],t[2])<9||Math.abs(s[2]-t[2])>.3)continue;
          const x=Math.abs(s[0]),y=Math.abs(s[1]),dx=Math.abs(t[0]-s[0]),dy=Math.abs(t[1]-s[1]);
          if(!(Math.abs(x-4.81)<1e-7&&dx<1e-7&&Math.abs(dy-6.64/36)<1e-7||
               Math.abs(y-3.32)<1e-7&&dy<1e-7&&Math.abs(dx-9.62/64)<1e-7))continue;
          const id=[s,t].map(edgeKey).sort().join('/');
          seam.set(id,(seam.get(id)||0)+1);
        }
      }
      check('cut',seam.size===200,seam.size);
      for(const [edge,n] of seam)check('loose',n>=2,edge,n);
      // 柱底的下摆不能斜插入踏板。两侧同时验收，束带之间不给手工操作增加绊脚物。
      for(let i=0;i<m.p.length;i+=3){
        if(m.m[i/3]%32!==M.cloth)continue;
        const x=Math.abs(m.p[i]-at.u),y=m.p[i+1]-at.v,z=m.p[i+2]-z0;
        if(y>3.193&&x>2.33&&z>.53&&z<2.975)check('fringe',x>4.03,x,y,z);
      }
      // 帐角的系带附近有窄绳与木柱，只查布片。上沿与整条下缘都要接到束带，不能凭空分叉。
      for(const sg of [-1,1])for(let j=0;j<80;j++){
        const t=(j+.33)/80,z=4.7+t*4.19;
        const x=sg*(4.66-t*.91);
        check('cloth',Y(z,x).some(h=>h.t>2.8&&h.mat===M.cloth),x,z);
      }
    } else if(place==='jungle'){
      // 从正上方照到两侧棕叶铺层，排除合脊和专门露在外面的檐口。
      for(let k=0;k<175;k++)for(let j=0;j<181;j++){
        const x=(k-87)*.048+.001,y=(j-90)*.035+.002;
        if(Math.abs(x)<.29)continue;
        const top=Z(x,y).at(-1);
        check('splinters',top?.mat===M.pthatch,x,y,top);
        check('faceUp',top?.normal>0,x,y,top);
      }
    } else if(place==='snow'){
      // 两侧实面与高处刀口。各取固定在穹壳内的纵线，查从室内向外是否确有挡风面。
      for(let i=0;i<149;i++){
        const z=.357+i*.1;
        const r=z<11?2.31:z<12.42?1.989:z<13.57?1.781:z<14.52?1.191:.734;
        for(let j=-22;j<=22;j++){
          const t=(j+.241)*r/22.5,cross=X(t,z);
          for(const sign of [-1,1])
            check('shoulders',cross.some(h=>h.t*sign>.122&&h.mat===M.snow),sign,t,z);
          if(z>11.21){
            const front=Y(z,t);
            for(const sign of [-1,1])
              check('high',front.some(h=>h.t*sign>.109&&h.mat===M.snow),sign,t,z);
          }
        }
      }
      for(let i=-33;i<=33;i++)for(let j=-33;j<=33;j++){
        const x=i*.0531,y=j*.0531;
        if(x*x+y*y>3.013)continue;
        const apex=Z(x,y).findLast(h=>h.mat===M.snow);
        check('cap',apex&&apex.t>14&&apex.normal>.15,x,y,apex);
      }
      for(const y of [3.359,3.675])stack(m,M,at,z0,Z,check,'drift',1,y,-4.535,-2.263,5,
        (x,y)=>D.bed(place,x,y));
      // 椭圆雪壳的环缝与接伏，门道中央必须贯通，侧墙必须挡风。
      for(const z of [4.495,9.753]){
        const outside=X(-.349,z).find(h=>h.t<0);
        check('chimneyAnchor',outside?.mat===M.snow,z,outside);
      }
      for(let i=0;i<3;i++)for(let j=0;j<12;j++){
        const x=-3.835+.435*i+.093*Math.sin(j*1.817),y=3.25+j*.05;
        const section=Z(x,y),bark=section.findLast(h=>h.mat===M.bark),ice=section.findLast(h=>h.mat===M.snow);
        check('woodpile',ice&&bark&&ice.t-bark.t>0&&ice.t-bark.t<.35,x,y,bark,ice);
      }
      // 雪墙直接弯到地表。沿背墙与两侧共 289 条剖面从地下往上量，
      // 防止独立雪裙下悬、半腰穿出第二道墙脚或短距离内半径突然向外。
      for(let j=0;j<103;j++)for(const face of [-1,0,1]){
        const x=-2.539+j*.0497;
        if(face&&j>=93)continue;
        let prior=0;
        for(let k=0;k<=43;k++){
          const h=-.018+k*.038;
          const hit=(face?X(x,h):Y(h,x)).filter(p=>p.mat===M.snow&&p.t*(face||-1)>2.318);
          const foot=hit.length?Math.abs(hit[0].t):0;
          const split=hit.length?Math.abs(hit.at(-1).t-hit[0].t):Infinity;
          check('powder',foot>2.318&&split<.001&&(!prior||Math.abs(foot-prior)<.172),face,x,h,prior,hit);
          prior=foot;
        }
      }
      for(let j=0;j<164;j++)for(let k=0;k<90;k++){
        const x=(k-44.44)*.079,z=.49+j*.069;
        if(Math.abs(x)>3.12)continue;
        const hits=Y(z,x),inside=hits.filter(h=>Math.abs(h.t)>1.46&&h.mat===M.plaster);
        const outside=hits.filter(h=>h.mat===M.snow);
        check('back',outside.some(h=>h.t<0),x,z,hits.at(0));
        if(Math.abs(x)>1.42||z>10.71)
          check('joint',outside.some(h=>h.t>0)||hits.some(h=>h.t>2.58&&h.mat===M.plank),x,z,hits.at(-1));
        const wall=hits.find(h=>h.t<0&&h.mat===M.snow);
        check('outer',!wall||wall.normal<0,x,z,wall);
        const lining=inside.findLast(h=>h.t<0);
        check('inner',!lining||lining.normal>0,x,z,lining);
      }
    }
    if(place==='forest'){
      condiments(m,M,at,z0,Z,check);
      for(const y of [.553,1.514])stack(m,M,at,z0,Z,check,'yard',1,y,3.609,5.23,4);
      for(const x of [-2.843,-2.701])stack(m,M,at,z0,Z,check,'shelf',0,x,-2.308,-.864,4);
    }
    console.log(counts,first);
    if(Object.keys(first).length)failures.push(place+' '+Object.keys(first).join(','));
  }
  {
    const {m,at}=benchMesh(G,env),Z=sections(m,at,0)[2];
    const first={},counts={place:'home',triangles:m.p.length/9};
    const check=(name,good,...p)=>{
      counts[name]??=0;
      if(!good){counts[name]++;first[name]??=p;}
    };
    for(const x of [.43,.966])stack(m,M,at,0,Z,check,'bench',0,x,.787,1.571,2);
    console.log(counts,first);
    if(Object.keys(first).length)failures.push('home '+Object.keys(first).join(','));
  }
  assert.deepEqual(failures,[],'应在保留通道的同时封住上檐、挡风面并支稳实物');
}
