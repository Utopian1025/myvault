// node scripts/test-home-shoals.cjs [证据目录] [--fine]
// 仅读正式模型和脚本，CPU 重建碰撞体素。在独立时钟和内存存档中检查泉潭、鱼谱与实际游姿。
// --fine 增加每条泳道的采样密度和形变模型数量；水下实拍另用 test-aqua-studio.cjs。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {boot,day}=require('./isolated-habitats.cjs');
const out=process.argv.slice(2).find(s=>!s.startsWith('--')),fine=process.argv.includes('--fine');
const K=2.83/1.155,round=x=>Number(x.toFixed(5)),total={frames:0,poses:0,models:0,vertices:0,samples:0,pairs:0};
const report={fine,total,scenarios:[],geometries:[],cameras:[],minima:{},pressure:[]};
function write(name){
  if(!out)return;
  fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify(report,null,2));
}
function min(key,n,where){
  if(!(report.minima[key]?.value<=n))report.minima[key]={value:n,...where};
}
const {P,econ,context,load}=require('./isolated-castle.cjs')();
for(const mod of ['js/atelier','art/meshes/castleSouvenirs','art/meshes/castleThermoscope','art/meshes/trailLights',
  'js/coffee3d','js/globe','js/aqua3d','js/gateBuilder'])load(mod);
// 同一函数取出做密集帧检验，避免为每次摆尾重建所有室内动态件。每组首帧另对照完整 dyn。
load('js/fort',s=>s.replace(/PP\.FORT\s*=\s*\{/,'PP.FORT={aquaLife,'));
assert.equal(typeof P.FORT.aquaLife,'function','水族函数没有注入测试环境');
const F=P.FORT,C=P.CITY,A=P.AQUA;
const island=fs.readFileSync(path.resolve(__dirname,'../renderer/js/island.js'),'utf8');
const from=island.indexOf('  function voxStart('),to=island.indexOf('  function voxStep(',from);
const model=vm.runInContext('(()=>{const g3=window.PP.g3;'+island.match(/  const VX = [^\n]+/)[0]+'\n'
  +island.slice(from,to)+';return {voxStart,fillVox,VX,VZ,MAT_SKIP}})()',context);
function geometry(season){
  const options={furn:econ.layout,pots:[],season,snow:season==='winter',focus:null,cut:null,eco:null,tripping:false,pinkBed:false};
  const mesh=F.build(options),V=model.voxStart(mesh,null);
  model.fillVox(V,null);
  // 只保留当前这片水的体素。整岛、切片与后台线程的逐字节对照见 test-castle-builder。
  const version=P.GATE_BUILDER.pondSlice(V.V,model.VX,model.VZ);
  const {u0,v0,z0,nx,ny,nz,g}=version,cell=model.VX,height=model.VZ;
  report.geometries.push({season,triangles:mesh.p.length/9,grid:[u0,v0,z0,nx,ny,nz],bytes:g.byteLength});
  return {version,cell,height,solid(u,v,z){
    const i=Math.floor((u-u0)/cell),j=Math.floor((v-v0)/cell),k=Math.floor((z-z0)/height);
    return i<0||j<0||k<0||i>=nx||j>=ny||k>=nz||g[(k*ny+j)*nx+i]===1;
  }};
}
let collision,sim,H,D,season='summer',phase='day',label='initial';
P.isle={aquaCollision:()=>collision};
const options=(t,eye,extra={})=>({t,eye,season,under:!!eye,snow:season==='winter',schoolGPU:true,...extra});
function lens(t,eye,extra){
  const m=new P.g3.Mesh();
  F.aquaLife(m,options(t,eye,extra),t);
  const q=F.aquaState().poses;
  assert.equal(m.school?.length||0,q.length);
  return {q,m};
}
function bind(world){
  sim=world;
  sim.P.CITY=C;sim.P.FORT=F;
  for(const k of ['BIOME','WATERSHED','BASINS','FISHERY','FISHDEX','ECO','env'])P[k]=sim.P[k];
  P.env.at=()=>({season,time:{phase},fx:{rain:phase==='dusk'?.674:0}});
  H=P.FISHERY;D=P.FISHDEX;
}
function stock(){
  const s=F.waterStock({season,snow:season==='winter'});
  const pool=Array.from(D.pool('pond','home'),([f])=>f).filter(H.animal).map(f=>f.id);
  assert.deepEqual(Array.from(s.live).sort(),pool.sort(),label+' 代表群与渔业名录不同');
  for(const id of s.live){
    const f=D.BY[id],q=s.stock[id],h=H.place('home'),a=P.BIOME.fishing('home',f,h);
    assert(['medaka','minnow','goldfish','bitterling','crucian','loach','koi'].includes(id));
    assert(q.hi<=f.size[1]&&q.lo>=f.size[0]&&q.hi<=H.room(h,f));
    assert(a&&!a.closed&&q.n<=Math.ceil(a.remaining));
  }
  return s;
}
function vertices(p,lod){
  const m=new P.g3.Mesh(),t=A.tpl(p.id,lod);
  A.put(m,p.id,p.u,p.v,p.z,p.yaw,p.len,{...p.pose,lod});
  return {src:t.src,xyz:m.p};
}
function modelCheck(p,lod){
  const {src,xyz}=vertices(p,lod),touch=p.category==='bottom';
  let support=Infinity,clear=Infinity,above=Infinity;
  total.models++;
  // src 是实例绘制实际索引引用的所有位置。这里不把三角面共享的同一顶点反复计数。
  for(const i of src){
    const u=xyz[i],v=xyz[i+1],z=xyz[i+2];
    total.vertices++;
    const bed=C.groundZ(u,v),gap=z-bed;
    // 龟只有头顶和鼻孔能在开口处短暂见水面。用基础模板的头部范围与实际顶点双重核验。
    const surface=p.id==='turtle'&&C.inPond(u,v)&&A.tpl(p.id,lod).P[i]>.456;
    if(!Number.isFinite(u+v+z+bed)||!C.inSpring(u,v)||gap<-.00005||p.id!=='frog'&&z>C.WL+(surface?.102:0)||collision.solid(u,v,z))
      throw Error(JSON.stringify({label,p,lod,u,v,z,bed,solid:collision.solid(u,v,z)}));
    clear=Math.min(clear,gap);
    if(p.id!=='frog'&&!surface)above=Math.min(above,C.WL-z);
    if(touch){
      support=Math.min(support,gap);
      const h=collision.height;
      for(let w=Math.floor(z/h)*h;w>z-support;w-=h)if(collision.solid(u,v,w-.002)){support=z-w;break;}
    }
  }
  const note={label,id:p.id,lane:p.lane,lod};
  min('bed',clear,note);if(Number.isFinite(above))min('surface',above,note);
  if(touch){
    if(support>.099)throw Error('底栖动物没有着落 '+JSON.stringify({...note,support,p}));
    report.maxSupportGap=Math.max(report.maxSupportGap||0,support);
    if(clear>.068)throw Error('虽靠在体素上却悬在床面外 '+JSON.stringify({...note,clear}));
    report.maxSandGap=Math.max(report.maxSandGap||0,clear);
  }
}
// 分离轴取自两条真实鱼体的位置、前向和侧向。中心距离很近时还必须能用形变顶点把两尾分开。
function separate(a,b){
  const A=vertices(a,1),B=vertices(b,1);
  let best=-Infinity;
  const project=(obj,x,y,z,sign)=>{
    let max=-Infinity;
    for(const i of obj.src)max=Math.max(max,sign*(x*obj.xyz[i]+y*obj.xyz[i+1]+z*obj.xyz[i+2]/K));
    return max;
  };
  const dx=b.u-a.u,dy=b.v-a.v,dz=(b.z-a.z)/K;
  for(const [x,y,z] of [[dx,dy,dz],[0,0,1],...[a.yaw,b.yaw].flatMap(c=>[[Math.cos(c),Math.sin(c),0],[-Math.sin(c),Math.cos(c),0]])]){
    const dir=x*dx+y*dy+z*dz<0?-1:1;
    best=Math.max(best,(-project(B,x,y,z,-dir)-project(A,x,y,z,dir))/Math.hypot(x,y,z));
    if(best>.002)break;
  }
  if(!(best>0))throw Error('近遇的两尾在分离轴上相交 '+JSON.stringify({label,a,b,best}));
  min('axis',best,{label,a:a.id,b:b.id});total.pairs++;
}
function inspect(q,s,ix,steps,note){
  const seen={},resident=new Set(),r=H.reserve('home');
  const stride=fine?37:81;
  assert(q.length<=80&&q.filter(p=>p.category==='school').length<=24);
  total.frames++;total.poses+=q.length;
  for(let i=0;i<q.length;i++){
    const p=q[i],f=D.BY[p.id];
    assert(C.inSpring(p.u,p.v)&&p.z>C.groundZ(p.u,p.v));
    if(p.id!=='frog')assert(p.z<C.WL);
    if(p.id==='medaka')assert(C.inPond(p.u,p.v),'青鳉不在浅光区');
    if(p.cm){
      seen[p.id]=(seen[p.id]||0)+1;
      const h=H.place('home',p),slot=s.stock[p.id];
      if(!(slot&&p.cm>=slot.lo&&p.cm<=slot.hi&&p.cm<=H.room(h,f,r)&&Math.abs(45*p.len-p.cm)<1e-6&&seen[p.id]<=slot.n))
        throw Error('体长、存量或地形不符 '+JSON.stringify({label,p,h,slot,seen}));
    }else resident.add(p.id);
    if(ix===0&&p.category==='bottom'||(total.poses+i*3+ix)%stride===0){
      modelCheck(p,0);modelCheck(p,1);
    }
    for(let j=0;j<i;j++){
      total.samples++;
      const b=q[j],d2=(p.u-b.u)**2+(p.v-b.v)**2+((p.z-b.z)/K)**2,radius=(p.len+b.len)*.5;
      if(d2>(radius+.32)**2)continue;
      const gap=Math.sqrt(d2)-radius;
      const key=p.lane===b.lane?'school':'other';
      if(!(report.minima[key]?.value<=gap))min(key,gap,{label,ix,a:p.id,b:b.id,lanes:[p.lane,b.lane]});
      if(!(gap>0))throw Error('标称体长重叠 '+JSON.stringify({label,ix,p,b,gap}));
      if(gap<.106&&ix%Math.max(1,Math.floor(steps/13))===0)separate(p,b);
    }
  }
  assert.deepEqual(Object.keys(seen).sort(),Array.from(s.live).sort(),label+' 缺少在游物种');
  if(note){
    note.seen=seen;note.resident=[...resident];note.total=q.length;
    if(note.water==='正常'){
      assert.equal(resident.has('frog'),season!=='winter');
      assert.equal(resident.has('tadpole'),season==='spring'||season==='summer');
      for(const id of ['crab','mussel','snail','shrimp','turtle'])assert(resident.has(id),label+' 缺少 '+id);
      assert.equal('minnow' in seen,phase==='day');
      assert.equal('bitterling' in seen,season==='spring'||season==='summer');
    }
  }
}
function scenario(water){
  label=season+'/'+phase+'/'+water;
  const s=stock(),steps=water==='缺氧'||water==='浅涸'?2:fine?368:97;
  const begin=performance.now(),paths=F.solveHabitats(collision,s);
  const note={label,water,key:s.key,steps,paths:paths.paths.length,solveMs:round(performance.now()-begin)};
  F.aquaReset();F.retainHabitats(collision.version,paths);
  const point=[25,4,-7.9];
  const actual=F.dyn(options(0,point));
  const state=F.aquaState();
  assert.equal(actual.school?.length,state.poses.length);
  const first=lens(0,point);
  assert.equal(JSON.stringify(first.q),JSON.stringify(state.poses),'密采第一帧与完整世界不同');
  const anchors=paths.paths.filter(p=>p.sizes&&p.orbit).slice(0,4);
  for(let i=0;i<steps;i++){
    const t=i*52.41/steps,c=anchors[Math.floor(i*4/steps)];
    const angle=t*.819,eye=!i||!c?point:[c.u+Math.cos(angle)*1.29,c.v+Math.sin(angle)*1.19,c.z+.77*Math.sin(t*.631)];
    const q=i?lens(t,eye).q:first.q;
    inspect(q,s,i,steps,i?null:note);
    if(i%24===0)for(const p of q){
      const t=A.tpl(p.id,p.pose.lod);
      assert.equal(t.P.length%9,0);
    }
  }
  if(water==='正常'){
    for(const id of s.live)assert.equal(note.seen[id],s.stock[id].n,label+' '+id+' 正常水况却未达到代表名额');
  }
  report.scenarios.push(note);
}
function cameras(){
  // 用真实泳道、姿态和周边体素选机位，留给实机检查。此处不把 CPU 的视线采样算作截图。
  const t=3.18,point=[25,5,-10],q=lens(t,point).q;
  const free=(u,v,z)=>{
    if(!C.inSpring(u,v,.55)||z<C.groundZ(u,v)+.3||z>C.CEIL-1.64)return false;
    for(let j=0;j<12;j++)for(let k=0;k<=7;k++){
      const a=j*Math.PI/6;
      if(collision.solid(u+.37*Math.cos(a),v+.37*Math.sin(a),z+.21*k))return false;
    }
    return true;
  };
  for(const id of ['medaka','minnow','bitterling','crucian','goldfish','loach','koi','turtle','crab','mussel','shrimp','snail']){
    next:for(const p of q.filter(p=>p.id===id)){
      // 青鳉贴水，角色从鱼身下方仰看，不能把头放出水面。
      const d=Math.max(.78,1.47*p.len),dz=p.category==='bottom'?1.02:Math.min(.22,C.CEIL-.935-p.z);
      for(const bias of [-1.205,1.09,-.689,1.431,-1.77,1.886,.47,2.26,-.23]){
        const a=p.yaw+bias,u=p.u+Math.cos(a)*d,v=p.v+Math.sin(a)*d,z=p.z-.75+dz;
        if(!free(u,v,z))continue;
        let clear=true;
        for(let j=0;j<=24;j++){
          const f=j/24,x=u+(p.u-u)*f,y=v+(p.v-v)*f,h=z+.75-dz*f;
          if(collision.solid(x,y,h)||h<C.groundZ(x,y)){clear=false;break;}
        }
        if(!clear)continue;
        report.cameras.push({id,t,q:[u,v,z].map(round),yaw:round(a+Math.PI),pitch:round(-Math.atan2(dz/K,d)),target:[p.u,p.v,p.z].map(round)});
        break next;
      }
    }
  }
}
// 用真正的时刻、方向和浮动高度，按脚趾所属的模板分出左右前掌和左右后蹼。
// 每一处接点都投影到最近的睡莲三角面，包括凸起的浅色叶脉。
function leaves(){
  const pads=report.leaves={frames:0,models:0,samples:0,min:1,max:-1,low:1,high:-9,clear:[-9,-9,-9,-9],support:0,blocked:0};
  const n=fine?32:13;
  for(let i=0;i<n;i++){
    const t=i*11.86/n,view=[25,3.8,-3.16],frogs=lens(t,view).q.filter(q=>q.id==='frog');
    assert.equal(frogs.length,C.FROG_PADS.length,'荷叶上缺少青蛙');
    pads.frames++;
    for(const p of frogs){
      const m=new P.g3.Mesh(),z=C.drawFrogPad(m,p.u,p.v,C.WL,t,p.yaw);
      assert.equal(z,p.z);
      pads.low=Math.min(pads.low,z);pads.high=Math.max(pads.high,z);
      const tris=[];
      for(let k=0;k<m.p.length;k+=9){
        const [x,y,h,a,b,c,d,e,f]=m.p.slice(k,k+9),u=a-x,v=b-y,w=d-x,r=e-y;
        const det=u*r-v*w;
        if(Math.abs(det)<1e-10)continue;
        tris.push([x,y,h,u,v,w,r,c-h,f-h,1/det]);
      }
      const support=(x,y)=>{
        let h=-Infinity;
        for(const t of tris){
          const u=x-t[0],v=y-t[1],a=(u*t[6]-v*t[5])*t[9],b=(v*t[3]-u*t[4])*t[9];
          if(a>=-1e-7&&b>=-1e-7&&a+b<=1+1e-7)h=Math.max(h,t[2]+t[7]*a+t[8]*b);
        }
        return h;
      };
      for(const lod of [0,1]){
        const {src,xyz}=vertices(p,lod),base=A.tpl('frog',lod).P,gap=[9,9,9,9];
        pads.models++;
        for(const j of src){
          if(base[j+2]>.032||Math.abs(base[j+1])<.139||base[j]<.182&&base[j]>-.298)continue;
          const h=support(xyz[j],xyz[j+1]);
          if(!(h>C.WL)){pads.blocked++;continue;}
          const idx=(base[j]>0?2:0)+(base[j+1]>0?1:0);
          gap[idx]=Math.min(gap[idx],xyz[j+2]-h);
          pads.samples++;
        }
        for(let n=0;n<4;n++){
          if(gap[n]<.013)pads.support++;
          pads.clear[n]=Math.max(pads.clear[n],gap[n]);
          pads.max=Math.max(pads.max,gap[n]);pads.min=Math.min(pads.min,gap[n]);
        }
      }
    }
  }
  assert.equal(pads.blocked,0,'蛙趾悬在叶片缺口');
  assert.equal(pads.support,pads.models*4);
  assert(pads.high-pads.low>.042&&pads.min>-.009&&pads.max<.004,'浮叶没有托稳四脚 '+JSON.stringify(pads));
}
function breathing(){
  // 覆盖一整个换气周期。每一档都应有多个连续时间点让两侧鼻孔露出，躯干不得露出水面。
  const series=[];
  for(let i=0;i<=175;i++){
    const t=i*.5,p=lens(t,[25,4,0]).q.find(p=>p.id==='turtle');
    assert(p&&C.inPond(p.u,p.v),'龟没有在泉口下方缓游');
    const nose=p.z+(.693*Math.sin(p.pose.pitch)+.208*Math.cos(p.pose.pitch))*p.len*K-C.WL;
    series.push(nose);
    if(nose>-.08){modelCheck(p,0);modelCheck(p,1);}
  }
  const peak=Math.max(...series),low=Math.min(...series),exposed=series.filter(z=>z>=0).length;
  assert(peak>0&&peak<.025&&low<-2.71&&exposed>1&&exposed<19,JSON.stringify({peak,low,exposed}));
  report.breath={peak,low,exposed};
}
function barrier(){
  // 负对照。把一侧的水与泉口完全隔开，尽管床面和水位未变，也不能在里面安排栖点。
  const edge=C.POND.u0-.25,full=collision;
  const cut={...full,version:{},solid:(x,y,z)=>Math.abs(x-edge)<.21||full.solid(x,y,z)};
  const s=stock(),normal=F.solveHabitats(full,s),blocks=F.solveHabitats(cut,s);
  assert(normal.paths.some(p=>p.u<edge));
  for(const p of blocks.paths)assert(p.u-p.shape.r-p.spread-p.orbit>edge,'隔离积水仍有泳道 '+p.id);
  assert(blocks.paths.length>26);
  report.barrier={normal:normal.paths.length,isolated:blocks.paths.length,before:normal.paths.filter(p=>p.u<edge).length,after:blocks.paths.filter(p=>p.u<edge).length};
}
// 仅摘取游戏的开水面、钓鱼限深、寻路和追饵逻辑，不重写一套追饵数学。
// 在实际钓位和几处开敞水面复核鱼口动画。投竿前角色到浮漂的视线由实机脚本另验。
function lineModel(){
  const code=(name,next)=>{
    const a=island.indexOf('  function '+name+'('),b=island.indexOf('  function '+next+'(',a);
    assert(a>0&&b>a,name+' 函数缺失');
    return island.slice(a,b);
  };
  const src=code('waterAt','bodyHits')+code('columnSolid','validCast')+code('castingRoom','catchLeaf')+code('fishBite','nativeBite');
  const rnd=Object.create(Math);
  let index=1;
  rnd.random=()=>((index=Math.imul(index,1664525)+1013904223>>>0)/4294967296);
  const api=vm.runInContext('((PP,F,U,Math,voxels,VX,VZ)=>{const fp={},destId=()=>null;'+src+
    ';return {openWater,fishLimit,shoal,fishBite,fp}})',context);
  return api(P,F,P.U,rnd,()=>collision.version,collision.cell,collision.height);
}
function lines(){
  const rod=lineModel(),eye=[22,11,5],bank=sim.P.ANGLING.bankList('home')[0],t=7;
  const baseline=lens(t,eye),rest=baseline.m.p.length;
  const anchored=baseline.q.filter(p=>p.category==='bottom'||p.category==='shore').length;
  // 旧测试点原样保留。天然岸形已将部分旧落漂水面收到滩上，增加两岸和潭心的实测开口。
  const points=[bank.aim,[25.17,2.075],[27.38,6.124],[22.65,6.38],[27.71,1.21],[22.49,1.22],[25.45,5.913],
    [23.67,3.62],[26.67,4.62],[21.17,5.12],[27.67,2.62]];
  const seen=new Set(),sheet={attempts:0,points:0,lanes:0,frames:0,gone:0,ordinary:0,giants:0,limit:0,empty:[],examples:[],worst:Infinity};
  for(const [u,v] of points){
    const site={scene:'home',kind:'pond',u,v,z:C.WL};
    sheet.attempts++;
    if(!rod.openWater(site.scene,u,v,C.WL)){assert.notEqual(u,bank.aim[0]);sheet.empty.push([u,v]);continue;}
    sheet.points++;
    rod.fishLimit(site);
    for(const [sp] of D.pool('pond','home',site)){
      if(!H.animal(sp))continue;
      const max=H.room(H.place('home',site),sp);
      const ordinary=Math.min(max,sp.size[1]),giant=Math.min(sp.size[1],Math.floor(max/1.7));
      // 保留最小、一般最大和水体上限三档，再覆盖现实可生成的离散巨型变体。
      const measures=new Set([sp.size[0],ordinary,max]);
      if(giant>=sp.size[0])measures.add(Math.round(1.7*giant));
      for(const cm of measures){
        if(cm<=ordinary)sheet.ordinary++;
        else if(cm===Math.round(giant*1.7))sheet.giants++;
        else sheet.limit++;
        const f=rod.fp.fish={...site,sp,len:cm/45,body:{id:sp.id,cm},come:0,arrive:1000,nibT:0,fleeT:0};
        rod.shoal(f);
        seen.add(sp.id);sheet.lanes++;
        assert(f.lane&&f.lane.length>0,'追饵水道不足 '+JSON.stringify({u,v,cm,id:sp.id,max}));
        sheet.worst=Math.min(sheet.worst,f.lane.length);
        for(const ph of ['come','nibble','bite','flee']){
          f.ph=ph;
          const steps=ph==='come'||ph==='flee'?(fine?18:6):2;
          for(let i=0;i<=steps;i++){
            const now=i*(ph==='flee'?2200:1000)/steps,b=rod.fishBite(now);
            assert(b);
            const q=lens(t,eye,{bite:b});
            sheet.frames++;
            assert.equal(q.q.filter(p=>p.category==='bottom'||p.category==='shore').length,anchored,'咬钩使荷叶或底栖居民消失');
            if(fine||!i||i===steps)modelCheck({...b,pose:A.bitePose(b,t)},1);
            if(q.m.p.length<=rest){
              sheet.gone++;
              if(sheet.examples.length<4)sheet.examples.push({b,i,u,v,cm,ph,depth:H.place('home',b).depth,cap:H.room(H.place('home',b),sp)});
            }
          }
        }
      }
    }
  }
  sheet.species=Array.from(seen);
  report.rod=sheet;
  assert(sheet.points>=5&&sheet.lanes>=90&&sheet.species.length===7);
  assert.equal(sheet.gone,0,'追饵体型跳失 '+JSON.stringify(sheet));
}
function bite(){
  const t=7,eye=[25,4,-3.71];
  const [u,v]=sim.P.ANGLING.bankList('home')[0].aim;
  const path={id:'crucian',len:12/45,u,v,z:-4,yaw:.21,wag:.139};
  const before=lens(t,eye);
  const delta=b=>{
    const {m,q}=lens(t,eye,{bite:b});
    const count=x=>x.filter(p=>p.id===b.id).length;
    return [m.p.length-before.m.p.length,count(before.q)-count(q)];
  };
  const yes=delta(path),no=[{z:1},{z:C.groundZ(u,v)-.4},{u:C.SPRING.u+12},{len:2.21},{id:'trout',len:21/45}].map(p=>delta({...path,...p}));
  assert(yes[0]>0&&yes[1]>=1&&no.every(([n])=>!n),JSON.stringify({yes,no}));
  report.bite={yes,no};
}
async function pressure(){
  let first;
  for(let attempt=0;attempt<57;attempt++){
    const s=stock(),f=D.BY.medaka,a=P.BIOME.fishing('home',f),q=lens(attempt,[25,4,-5]).q;
    const n=q.filter(p=>p.id==='medaka').length;
    assert(n<=(s.stock.medaka?.n||0)&&n<=Math.ceil(a.remaining));
    report.pressure.push({attempt,n,remaining:round(a.remaining),refuge:a.refuge,closed:a.closed});
    if(!n){assert(!s.stock.medaka&&a.closed);break;}
    first??=n;
    sim.catch('home','medaka');
  }
  assert(first>1&&report.pressure.at(-1).closed);
  const at=sim.at(),raw=sim.copy();
  bind(await boot({at,raw}));
  assert(!stock().live.includes('medaka'),'重开存档凭空补鱼');
  const prior=P.BIOME.fishing('home',D.BY.medaka);
  sim.advance(day*4);
  const after=P.BIOME.fishing('home',D.BY.medaka);
  assert(!after.closed&&after.presence>prior.presence,'休养后没有恢复');
  const s=stock(),q=lens(109,[25,4,-6]).q;
  report.rest={before:prior,after,visible:q.filter(p=>p.id==='medaka').length};
  assert(report.rest.visible>0&&report.rest.visible<=s.stock.medaka.n);
}
async function main(){
  for(const group of [['summer','autumn','spring'],['winter']]){
    F.aquaReset();collision=null;
    collision=geometry(group[0]);
    bind(await boot());
    for(season of group){
      const state=sim.S.home,baseline={...state};
      for(phase of ['day','dawn','dusk','night']){
        scenario('正常');
        if(phase==='day'&&season==='summer'){cameras();leaves();breathing();barrier();bite();lines();}
        const k=H.reserve('home').k;
        Object.assign(state,{pool:7.8*k,air:.336,siltFood:.13*k,weeds:.27*k,algae:.011*k,shelter:.17,care:0});
        scenario('少食低氧');
        state.air=.055;scenario('缺氧');
        Object.assign(state,baseline,{pool:.71*k});scenario('浅涸');
        Object.assign(state,baseline);
      }
      write('partial');
    }
    if(group[0]==='summer'){
      season='summer';phase='day';label='收竿、重开和休养';
      await pressure();
    }
  }
  assert(total.pairs>0&&total.models>1000);
  report.passed=true;
  write('report');
  console.log(JSON.stringify({passed:true,scenarios:report.scenarios.length,total,minima:report.minima,
    cameras:report.cameras.length,barrier:report.barrier,pressure:report.pressure.length,rest:report.rest.visible},null,2));
}
main().catch(error=>{
  report.failed={label,error:error.stack||String(error)};
  write('failed');console.error(report.failed);process.exitCode=1;
});
