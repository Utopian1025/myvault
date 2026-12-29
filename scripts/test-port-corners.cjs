// node scripts/test-port-corners.cjs OUT [旧版 coveRooms.js]
// 在十间真住宅里取装配出的窗台花盆、倒挂药草以及床头。以实际三角形丈量根和杆件，预算另跑 test-town-detail。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {box,query,tree}=require('./nearby-triangles.cjs');
const [out,source]=process.argv.slice(2);
const ctx=vm.createContext({window:{},console,performance});
const P=require('./load-landscapes.cjs')(ctx),G=P.g3,Q=P.QUARTER,M=G.MAT;
const filename=source||path.join(__dirname,'../renderer/js/coveRooms.js');
let code=fs.readFileSync(filename,'utf8');
function hook(name,f=''){
  const seek='  function '+name+'(';
  assert.equal(code.split(seek).length,2,seek);
  const value='  function '+name+'(...args){const [m,g,x,y,z,S,stamp,dry]=args,b=m.p.length/9;'+
    'const ans=draw_'+name+'(...args);P.probe.push({name:"'+name+'",b,e:m.p.length/9,'+f+'});return ans}\n  function draw_'+name+'(';
  code=code.replace(seek,value);
}
hook('glaze','at:g(x,y,z)');
hook('herb','dry,at:g(x,y,z)');
hook('quilt','bed:g.index');
code=code.replace('  function blanket(m,s,bed,breath=null){','  P.bedLinen=blanket;function blanket(m,s,bed,breath=null){');
let faceCount=0;
const rest=P.METRO3D.restPortrait;
if(rest)P.METRO3D.restPortrait=id=>{
  const parts=rest(id);faceCount=parts.reduce((n,m)=>n+m.p.length/9,0);return parts;
};
code=code.replace('  function bedScreens(m,s){','  P.roomCurtain=bedScreens;function bedScreens(m,s){');
code=code.replace('  function dreaming(m,s,obj){','  P.roomDreaming=dreaming;function dreaming(m,s,obj){');
// 实际杆件独立成面，与自家梁、烟管和灯杆逐面对照。测试不向产品注入任何新测点。
P.mountKit={...Q.kit};
for(const k of ['board','beam'])P.mountKit[k]=(m,g,...a)=>{
  const b=m.p.length/9;
  const answer=Q.kit[k](m,g,...a);
  if(P.parlor?.sideboard===g)P.parts.push({k,b,e:m.p.length/9,a});
  return answer;
};
code=code.replace('=Q.kit;','=P.mountKit;');
for(const name of ['smokeMantle','lampSeat','bread','banneton','curds','seedSheaf','peel','doorReturn'])if(code.includes('  function '+name+'('))hook(name);
if(code.includes('  function householdMark('))hook('householdMark');
code=code.replace('  function ledger(m,s){','  P.roomLedger=ledger;function ledger(m,s){');
vm.runInContext(code,ctx,{filename});
const {abs,min,max,hypot}=Math,K=2.83/1.155;
const data={rows:[],issues:[],total:{faces:0,beds:0,gold:0,dry:0,fresh:0,float:0,raw:0,planted:0}};
const toFaces=m=>{
  const out=[];
  for(let f=0,i=0;i<m.p.length;f++,i+=9){
    const p=m.p,tri=box(p.slice(i,i+3),p.slice(i+3,i+6),p.slice(i+6,i+9));
    tri.f=f;tri.mat=m.m[f*3]&31;tri.pick=m.m[f*3]>>5;
    out.push(tri);
  }
  return out;
};
// 开口的衣摆必须藏在被子下面。只验最上层覆盖面，窗帘、靠墙、床架不作代替。
function surfaceGap(faces,[u,v,z]){
  let best=-Infinity;
  for(const t of faces){
    if(u<t.x-.00001||u>t.X+.00001||v<t.y-.00001||v>t.Y+.00001)continue;
    const [x,y,h]=t.a,[x1,y1,h1]=t.b,[x2,y2,h2]=t.c;
    const det=(x1-x)*(y2-y)-(x2-x)*(y1-y);
    if(abs(det)<1e-10)continue;
    const a=((u-x)*(y2-y)-(v-y)*(x2-x))/det,b=((v-y)*(x1-x)-(u-x)*(y1-y))/det;
    if(a>=-.00001&&b>=-.00001&&a+b<1.00001)best=max(best,h+a*(h1-h)+b*(h2-h)-z);
  }
  return best;
}
const shell=new G.Mesh();Q.build(shell,{season:'summer'});
const shellFaces=toFaces(shell),town=tree(shellFaces);
const cuts=(arr,other,filter=()=>true)=>{
  let count=0;
  for(const t of arr)query(other,t,q=>{if(filter(q,t))count++;});
  return count;
};
for(const s of Q.homes){
  const m=new G.Mesh(),trim=new G.Mesh(),details=P.g3.detail;
  P.parts=[];P.parlor=s;P.probe=[];
  // 带天窗的五间房常驻承梁，另五间只在装饰层出现。按屋内实际玩家位置捕获同一轮送绘。
  const [u,v]=P.METRO3D.footPlace(s);
  assert.equal(Q.within(u,v)?.id,s.id,'家账定位不在室内');
  const opts={player:{u,v,z:P.COVE.walkZ(u,v)},season:'summer',t:.041,phase:'day'};
  let inside=false,casing=false;
  P.g3.detail=(_,key,emit)=>{
    if(key==='sward-'+s.id+'-summer'){emit(trim);casing=true;}
    if(key==='interior-'+s.id){emit(m);inside=true;}
  };
  try{
    Q.verge(new G.Mesh(),opts,[]);
    P.WINDOWSILLS.show(new G.Mesh(),opts);
  }finally{P.g3.detail=details;}
  assert(inside&&casing,'未同时送出该屋梁和陈列 '+s.id);
  const joins=tree(toFaces(trim));
  const curtains=new G.Mesh();P.roomCurtain?.(curtains,s);
  const cloth=curtains.p.length&&tree(toFaces(curtains));
  if(!source)assert(cloth,'床帘未提交 '+s.id);
  const d={id:s.id,at:opts.player,faces:m.p.length/9,herbs:[],gold:0,raw:0,clearance:{},beds:s.beds.length},T=data.total;data.rows.push(d);
  const fail=(ex,why,where)=>{if(!ex)data.issues.push({id:s.id,why,where});};
  const mesh=toFaces(m);
  const sq=(a,b)=>hypot(a[0]-b[0],a[1]-b[1]);
  for(const piece of P.probe){
    const {name,dry,at,b,e}=piece;
    if(name==='quilt'){
      // 枕套贴着承托床垫，不能只让中央一个点压进床板。空床和夜里住人复用同一枕。
      const bed=s.beds[piece.bed],bedtop=s.z+bed.z+.313;
      const tmp=new G.Mesh(),pad=mesh.slice(b,e).filter(t=>t.mat===M.cloth);
      const index=new Map(),perimeter=new Set();
      let joints=0,slits=0,foot=0,supported=0;
      for(const t of pad){
        if(t.z<bedtop&&t.Z>bedtop){
          const prev=joints;
          foot++;
          query(town,t,q=>{if(q.mat===M.cloth&&abs(q.Z-bedtop)<.00001&&abs(q.z-bedtop)<.00001)joints++;});
          if(joints>prev)supported++;
        }
        for(const [v,p]of [t.a,t.b,t.c].entries()){
          const i=t.f*9+3*v,normal=m.n.slice(i,i+3),key=p.join(',');
          if(p[2]<bedtop)perimeter.add(key);
          if(abs(hypot(...normal)-1)>.0001||(index.has(key)&&hypot(...index.get(key).map((x,j)=>x-normal[j]))>.0001))slits++;
          else index.set(key,normal);
        }
      }
      faceCount=0;
      P.roomDreaming(tmp,s,{p:s.household[piece.bed],i:piece.bed,bed});
      let gap=Infinity;
      for(let j=0;j<tmp.p.length;j+=3){
        const point=tmp.p.slice(j,j+3);
        if(point[2]<=bedtop+.779)gap=min(gap,-surfaceGap(pad,point));
      }
      const q={index:piece.bed,points:perimeter.size,joints,foot,supported,slits,gap,faces:pad.length};
      const body=toFaces(tmp);
      q.body=body.length;q.cuts=cuts(body,tree(pad));
      if(!source)assert(faceCount>0&&q.body>faceCount,'住户缺少正式面部或睡衣 '+s.id+'/'+piece.bed);
      if(faceCount){
        q.screen=cloth&&cuts(body,cloth);q.frame=cuts(body,town);q.trim=cuts(body,joins);
        fail(!q.screen&&!q.frame&&!q.trim,'床帘或硬质床架穿过睡衣头发',q);
        const contact=tree(body.slice(0,faceCount));q.head=faceCount;q.fold=[];
        for(const depth of [-.074,-.041,0,.027,.05,.074]){
          const sheets=new G.Mesh();P.bedLinen(sheets,s,bed,depth);
          // 第一圈衣边每条线段取四点。手动调过的住户歪头角度与枕面高度都由正式模型决定。
          const cover=toFaces(sheets);
          q.fold.push(cuts(cover,contact));
          const rim=Array.from({length:12},(_,i)=>body[faceCount+i*2].a);
          (q.tuck||=[]).push(min(...rim.flatMap((v,j)=>{
            const w=rim[(j+1)%rim.length];
            return [0,.25,.5,.75].map(k=>surfaceGap(cover,v.map((x,i)=>x+k*(w[i]-x))));
          })));
        }
        fail(!q.fold.some(n=>n),'翻起被角碰到头脸',q);
        fail(q.tuck.every(d=>d>.012&&Number.isFinite(d)),'侧睡呼气时睡衣下摆露出被面',q);
      }
      fail(!q.cuts,'房客贴枕时陷入布面',q);
      (d.pillows||=[]).push(q);
      fail(perimeter.size>=24&&supported===foot&&foot>0&&!slits,'枕下脱空或布面亮线中断',q);
      fail(gap>-.033&&gap<.034,'额头或发梢没有靠住枕芯',q);
      for(const t of mesh.slice(b,e)){
        const j=t.f*9;
        if(t.mat===M.plank&&m.c[j]>.785&&m.c[j]-m.c[j+2]>.342&&m.c[j+1]>.526)d.gold++;
      }
    }else if(name==='herb'){
      const q={dry:!!dry,at,faces:e-b,plant:0,raw:0,links:0,base:0,first:[]};
      const bits=mesh.slice(b,e),others=mesh.filter(t=>t.f<b||t.f>=e);
      const tray=!dry&&P.probe.find(g=>g.name==='glaze'&&g.e<=b&&sq(at,g.at)<.001);
      if(dry)T.dry++;else T.fresh++;
      const mount=dry?others.filter(t=>t.Z>at[2]-.134&&t.z<at[2]+.135):
        tray?mesh.slice(tray.b,tray.e):[];
      fail(mount.length,'挂杆或花盆缺失',q);
      const frame=tree(mount);
      let down=Infinity,up=-Infinity;
      for(const t of bits){
        if(t.mat===M.leaf){
          q.plant++;
          if(m.w[t.f*3]<1048576||m.w[t.f*3]>=2097152)q.raw++;
        }
        down=min(down,t.z);up=max(up,t.Z);
        query(frame,t,h=>{
          if(q.links++<2)q.first.push([h.f,t.f]);
          const shared=[t.a,t.b,t.c].some(p=>sq(p,at)<.051&&abs(p[2]-at[2])<.231);
          if(shared)q.base++;
        });
      }
      q.gap=dry?at[2]-up:down-max(...mount.map(t=>t.Z));
      if(!q.links)T.float++;
      d.raw+=q.raw;T.planted+=q.plant;
      fail(q.links>0&&q.base>0,'花草没有根部支撑',q);
      fail(q.raw===0&&q.plant>0,'花叶无叶脉或未展开',q);
      d.herbs.push(q);
    }
  }
  const group=(p)=>mesh.slice(p.b,p.e);
  if(!source||code.includes('  function lampSeat('))fail(['smokeMantle','lampSeat'].every(k=>P.probe.some(p=>p.name===k)),'接头未随室内陈设绘制');
  for(const p of P.probe){
    if(p.name==='lampSeat'){
      const timber=t=>t.mat===M.plank&&t.z>s.z+s.top-1;
      const permanent=cuts(group(p),town,timber),seasonal=cuts(group(p),joins,timber);
      const rod=cuts(group(p),town,t=>t.mat===M.metal&&t.z>s.z+s.lamp[2]);
      d.lamp={permanent,seasonal,rod};
      fail((permanent||seasonal)&&rod,'灯与梁底或灯杆分离',d.lamp);
    }else if(p.name==='smokeMantle'){
      const cap=cuts(group(p),town,t=>t.mat===M.stone&&t.Z>=s.z+s.stove.neck);
      d.hood={cap};
      fail(cap,'烟帽离开烟管',d.hood);
    }
    if(p.name==='doorReturn'){
      let lower=Infinity,over=Infinity;
      for(const t of group(p)){
        const poly=[t.a,t.b,t.c].map(x=>[...s.local(...x),x[2]-s.z]);
        const low=meet(poly,2,7.921,-1);
        for(const a of low)lower=min(lower,abs(a[0]));
        const central=meet(meet(poly,0,-1.01,1),0,1.01,-1);
        for(const a of central)over=min(over,a[2]);
      }
      const joins=cuts(group(p),town);
      d.door={lower,over:Number.isFinite(over)?over:null,joins};
      if(s.porch.arch){
        // 只测内弧与外圈楔石之间的窄条。包括每两枚圈石之间的砂浆，不采门洞内透光处。
        const ring=tree(group(p));let rays=0,open=0;
        for(const a of [-1,1])for(let i=0;i<378;i++)for(const r of [1.121,1.148,1.173]){
          const f=(i+.326)*4.979/378,j=Math.floor(f),t=f-j;
          const radial=g=>r*((1-t)*g(j*Math.PI/10)+t*g((j+1)*Math.PI/10));
          const x=a*radial(Math.cos),h=8.138+.976*radial(Math.sin);
          const from=s.pt(x,s.d-.056,h),to=s.pt(x,s.d+.296,h);
          const edge=box(from,to,[from[0]+1e-6,from[1],from[2]+1e-6]);
          let sealed=false;
          for(const set of [town,ring])query(set,edge,()=>{sealed=true;});
          rays++;if(!sealed)open++;
        }
        d.arc={rays,open};fail(!open,'内拱和外圈之间露天',d.arc);
        // 位于拱外缘的浅石背面从室内不可见。由常驻石楔实际顶点提取内侧的十条棱，
        // 前排屋、转过方向的引航员宅和门外举灯的钟匠宅都从真实落脚线斜向看。
        const edges=[];
        for(const t of shellFaces){
          if(t.mat!==M.rock||t.z<s.z+8.12||t.Z>s.z+9.94)continue;
          const row=[t.a,t.b,t.c].filter(v=>{
            const [x,y]=s.local(v[0],v[1]);
            return abs(y-s.d-.237)<.0001&&abs(hypot(x,(v[2]-s.z-8.138)/.976)-1.111)<.0001;
          });
          if(row.length===2)edges.push(row);
        }
        const rockBack={edges:edges.length,looks:0,visible:0};
        for(const [lo,hi]of edges)for(const eye of [3.91,4.92,5.976,6.523])for(let j=0;j<24;j++){
          const at=[u,v,opts.player.z+eye],target=lo.map((x,i)=>x+(hi[i]-x)*(j+.5)/24);
          const before=target.map((x,i)=>x+(at[i]-x)*.000015);
          const ray=box(at,before,[at[0]+.000001,at[1],at[2]+.000001]);
          let hid=false;query(ring,ray,()=>{hid=true;});
          if(!hid)query(town,ray,()=>{hid=true;});
          rockBack.looks++;
          if(!hid)rockBack.visible++;
        }
        d.arc.rockBack=rockBack;
        fail(rockBack.edges===10&&!rockBack.visible,'拱下斜看能看到外侧石楔的背面',rockBack);
      }
      fail(joins>0&&Number.isFinite(lower)&&lower>=1.09&&over>8.13,'门肩没有压进柱或侵占了入口',d.door);
    }
    if(p.name==='seedSheaf'||p.name==='peel'){
      const built=cuts(group(p),town);
      d[p.name]=built;
      fail(built,'挂件没有落在墙面',p.name);
    }
    if(p.name==='bread'||p.name==='curds'||p.name==='banneton'){
      const bottom=min(...group(p).map(t=>t.z)),items=d.food??=[];
      const under=mesh.filter(t=>t.f<p.b&&t.Z<=bottom+.008&&t.Z>=bottom-.008);
      // 篮子与层板可能只有共面接触。从实面的底点向下找支撑，不能凭离地高度判定。
      const ground=tree(under);
      const feet=[...new Map(group(p).flatMap(t=>[t.a,t.b,t.c]).filter(t=>abs(t[2]-bottom)<.0001).map(pt=>[pt.join('/'),pt])).values()];
      let contact=0;
      for(const [x,y,z] of feet){
        const ray=box([x,y,z+.008],[x,y,z-.008],[x+.0001,y,z-.008]);
        let hit=false;
        for(const list of [town,ground])query(list,ray,t=>{if(abs(t.Z-z)<.008)hit=true;});
        if(hit)contact++;
      }
      const state={name:p.name,z:bottom-s.z,feet:feet.length,contact};
      items.push(state);
      fail(contact>=3&&contact>=feet.length*.78,'食物或篮底离开搁板',state);
    }
  }
  if(!source)fail(d.door,'缺少门洞内肩');
  if(s.id==='sheaf'&&!source)fail(d.seedSheaf&&d.peel,'麦穗院缺少挂件接头');
  if(s.id==='glen'){
    const braces=P.parts.filter(p=>p.k==='beam'&&p.a[0][2]>3.91&&p.a[0][2]<6&&abs(p.a[1][0]-p.a[0][0])>.33&&p.a[0][0]<-.27);
    const frame=P.parts.filter(p=>p.k==='board');
    d.braces=braces.map(brace=>frame.filter(q=>cuts(group(brace),tree(group(q)))).length);
    fail(d.braces.length===2&&d.braces.every(x=>x>=2),'压酪架斜撑未顶到立柱和横梁',d.braces);
  }
  T.beds+=d.beds;T.gold+=d.gold;T.faces+=d.faces;T.raw+=d.raw;
  fail(!d.gold,'床头高亮球饰',d.gold);
  // 正式入口局部净空。对真实三角形做六平面裁剪，旋转房间不会被轴对齐的包围盒误判。
  function meet(poly,axis,limit,direction){
    const out=[];
    for(let i=0;i<poly.length;i++){
      const a=poly[i],b=poly[(i+1)%poly.length],da=direction*(a[axis]-limit),db=direction*(b[axis]-limit);
      if(da>=0)out.push(a);
      if((da<0)!==(db<0))out.push(a.map((v,k)=>v+(b[k]-v)*da/(da-db)));
    }
    return out;
  }
  const volume=[[0,-.42,1],[0,.42,-1],[1,1.111,1],[1,s.d+.016,-1],[2,.286,1],[2,7.846,-1]];
  for(const t of mesh){
    if(t.Z<s.z+.286||t.z>s.z+7.846)continue;
    let poly=[t.a,t.b,t.c].map(p=>[...s.local(p[0],p[1]),p[2]-s.z]);
    for(const l of volume){poly=meet(poly,...l);if(!poly.length)break;}
    if(poly.length){d.clearance={at:poly[0],f:t.f,mat:t.mat};fail(false,'室内实面侵入门心',d.clearance);break;}
  }
  if(!s.work||s.id==='stone'){
    const book=new G.Mesh();
    P.probe=[];book.pk(s.pk);P.roomLedger(book,s);
    d.desk={faces:book.p.length/9};
    fail(book.p.every(Number.isFinite)&&book.m.every(v=>(v>>5)===s.pk),'账本未绑定或有空坐标',d.desk);
    const plate=P.probe.find(k=>k.name==='householdMark');
    if(!plate)continue;
    const f=s.desk.f,base=f(0,0,0);
    const axis=[f(1,0,0),f(0,1,0)].map(p=>p.map((n,i)=>n-base[i]));
    const local=i=>{
      const at=i*3,u=book.p[at]-base[0],v=book.p[at+1]-base[1];
      return [...axis.map(q=>q[0]*u+q[1]*v),book.p[at+2]-base[2]];
    };
    const paper=[];
    for(let i=0;i<3*plate.b;i+=3){
      if((book.m[i]&31)!==M.cloth)continue;
      const a=local(i),b=local(i+1),c=local(i+2);
      const x=b[0]-a[0],y=b[1]-a[1],u=c[0]-a[0],v=c[1]-a[1],det=x*v-u*y;
      if(abs(det)<1e-10)continue;
      paper.push(([s,t,z])=>{
        const w=((s-a[0])*v-(t-a[1])*u)/det,q=(x*(t-a[1])-y*(s-a[0]))/det;
        return [w,q,1-w-q,z-(a[2]*(1-q-w)+b[2]*w+c[2]*q)];
      });
    }
    // 裁掉不在这片纸上的部分。两三角面间的高度差在重叠区域内线性，
    // 所以从每个裁后顶点取极值也能捉到整段笔画在拱起的纸下穿过。
    const gaps=[];
    let miss=0;
    for(let i=3*plate.b;i<3*plate.e;i+=3){
      const tri=[local(i),local(i+1),local(i+2)];
      const points=[false,false,false];
      for(const convert of paper){
        let poly=tri.map(convert);
        for(let k=0;k<3;k++)if(min(...poly[k].slice(0,3))>=-1e-6)points[k]=true;
        for(let k=0;k<3&&poly.length;k++)poly=meet(poly,k,0,1);
        for(const v of poly)gaps.push(v[3]);
      }
      if(!points.every(Boolean))miss++;
    }
    d.desk.ink={n:gaps.length,lo:min(...gaps),hi:max(...gaps),miss};
    fail(gaps.length&&miss===0,'笔画探出纸边',d.desk.ink);
    fail(d.desk.ink.lo>0&&d.desk.ink.hi<.035,'纸纹上浮或埋入书页',d.desk.ink);
  }
}
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'fit.json'),JSON.stringify(data,(_,x)=>typeof x==='number'?+x.toFixed(6):x,2));
console.log(data.total,data.issues.length);
assert.equal(data.issues.length,0,'室内装配异常 '+JSON.stringify(data.issues.slice(0,2)));
