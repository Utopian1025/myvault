// 全岛网格和碰撞对照。执行的是游戏从本地固定模块生成的同一份 worker 脚本。
// 用 node 线程核验可转移缓冲区、家具颜色、泉池泳道和真实床面，不需要显卡或用户档案。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {Worker}=require('node:worker_threads');
const read=f=>fs.readFileSync(path.join(__dirname,'../renderer',f+'.js'),'utf8').replace(/\r\n/g,'\n');
const w={PP:{},addEventListener(){}},context=vm.createContext({window:w,performance,console,Math});
vm.runInContext('const Math=globalThis.Math;',context);
function load(rel){vm.runInContext(read(rel),context,{filename:rel});}
const P=w.PP;
for(const n of ['js/isle3d','js/limewash','js/isleRoots','js/atelier','art/meshes/castleSouvenirs','art/meshes/castleThermoscope','art/meshes/trailLights','js/coffee3d','js/furn','js/isle_models','js/fort_city','js/botany','js/ravine','js/ravineSill','js/ravineGrove','js/highFrame','js/dewHouse','js/pierPump','js/fort','js/coffeeGarden3d','js/country3d','js/cottages','js/wildlands3d','js/vellora','js/metroTerrain','js/coveHouses','js/tideGardens','js/craftyards','js/metro3d','js/brook3d','js/gateCrown3d','js/dest3d','js/souvenir','js/homePets','js/gateBuilder','js/globe','js/basinSurvey','js/fisheries','js/fishdex','js/riverLife','js/aqua3d'])load(n);
const island=read('js/island'),start=island.indexOf('  function voxStart('),end=island.indexOf('  function voxStep(',start);
const model=vm.runInContext('(()=>{const g3=window.PP.g3;'+island.match(/  const VX = [^\n]+/)[0]+'\n'+island.slice(start,end)+';return {voxStart,fillVox,VX,VZ,MAT_SKIP}})()',context);
const F=P.FORT,C=P.CITY,B=P.GATE_BUILDER;
const e={keepsakes:{brook:{finish:2,glaze:1,off:true},sea:{finish:3,glaze:2},lake:{finish:1,glaze:3},garden:{finish:2,glaze:2,off:true}},layout:[],isleDeco:[],room:{}};
vm.runInContext('(()=>{'+read('js/life').split('  const PLANTS =')[0].split('  const PL = {}')[1].replace(/^;/,'const PL={};')+';window.PP.LIFE={PL};})()',context);P.econ={E:()=>e};
P.FURN.setScale(F.FS);e.layout=P.FURN.defaultLayout(e);P.FURN.startHome(e);
const source=B.script(model,true);
{
  // 入口和池区共用大岛的材料，不能连同外岛几何一起编译。返程后仍能再次生成外岛。
  const outer=B.script(model);
  for(const id of ['wildlands3d','metro3d','coffeeGarden3d','country3d']){
    const code=P.geometryModules[id].toString();
    assert(!source.includes(code),id+' leaked into castle');
    assert(outer.includes(code),id+' missing from destinations');
  }
  for(const id of ['gateCrown3d','dest3d']){
    const code=P.geometryModules[id].toString();
    assert(source.includes(code)&&outer.includes(code),id+' missing');
  }
  assert.equal(B.script(model,true),source);
  console.log(JSON.stringify({castleWorkerBytes:Buffer.byteLength(source),outsideWorkerBytes:Buffer.byteLength(outer)}));
}
// 用很小的初始空间逼出多轮扩容，并覆盖门洞裁剪后再追加、局部顶点变换和大数拾取码。
{
  const {small,normal}=vm.runInNewContext(source+`
    ;(()=>{
      const small=houseMesh(2),normal=new PP.g3.Mesh();
      for(const m of [small,normal]){
        for(let i=0;i<79;i++){
          if(i===17){
            for(const k of ['p','n','c'])m[k].length=9;
            m.m.length=m.w.length=3;
          }
          m.pk(i===65?65536:i).at(-.162,i*.567,.267);
          m.tri([0,0,1],[.083,2,1],[1,2,0],[.1,.56,.85],28);
          m.w[m.w.length-1]=i===41?16777215:-.237*i;
        }
      }
      return {small,normal};
    })()`,{self:{},performance,console});
  for(const k of ['p','n','c','m','w']){
    const a=small[k],b=normal[k];
    assert.equal(a.length,b.length);
    assert.deepEqual([...a.slice(-8)],[...b.slice(-8)]);
    assert.deepEqual([...a.subarray(0,a.length)],[...b]);
  }
}
const prep=`const {parentPort}=require('node:worker_threads');
 const self={postMessage:(data,buffers)=>{
   const m=data.mesh;
   if(m&&(m.courtDeck||m.courtHint)){
     const table=m.courtDeck,extra=table?[table.bins,...table.refs]:[m.courtHint.scope];
     if(extra.some(a=>buffers.filter(b=>a.buffer===b).length!==1))throw Error('地坪数据未真正移交');
     data._footBytes=extra.reduce((t,a)=>t+a.byteLength,0);
   }
   parentPort.postMessage(data,buffers);
 }};
 parentPort.once('message',data=>self.onmessage({data}));`;
// 全传输和追认两种情况都用 worker 生成的同一批地表。检查逐坐标范围，逐实脚点及补扫累计数量。
function groundTransfer(msg,travel){
  const mesh=msg.mesh,deck=mesh.courtDeck,box=mesh.courtHint,H=P.HOME_PETS;
  const rebuilt=H.floorIndex({p:mesh.p,m:mesh.m,w:mesh.w},Infinity,P.g3.MAT,F.Z);
  if(travel){
    assert(!box&&deck&&Number.isFinite(msg.castle.footingMs));
    assert.equal(deck.n,rebuilt.n);
    assert.equal(deck.src,mesh.p);assert.equal(deck.wind,mesh.w);assert.equal(deck.tags,mesh.m);
    assert.equal(msg._footBytes,deck.bins.byteLength+32768*deck.refs.length);
    assert.equal(H.deck(mesh,0).main,deck);
    return;
  }
  assert(!deck&&box&&box.scope instanceof Int16Array);
  assert.equal(box.src,mesh.p);assert.equal(box.tags,mesh.m);assert.equal(box.wind,mesh.w);
  assert.equal(box.size%9,0);assert.equal(box.scope.length,6*Math.ceil(mesh.p.length/box.size));
  assert.equal(msg._footBytes,box.scope.byteLength);
  for(let i=0,k=0;i<mesh.p.length;i+=box.size,k+=6){
    const stop=Math.min(i+box.size,mesh.p.length);
    for(let d=0;d<3;d++){
      let lo=Infinity,hi=-Infinity;
      for(let j=i+d;j<stop;j+=3){lo=Math.min(lo,mesh.p[j]);hi=Math.max(hi,mesh.p[j]);}
      // Int16Array 中的零没有符号，浮点 ceil(-.1) 会给出 -0。
      assert.equal(box.scope[k+d],Math.floor(16*lo)+0);
      assert.equal(box.scope[k+d+3],Math.ceil(16*hi)+0);
    }
  }
  const partial=H.deck(mesh,0);
  assert(!partial.ready);
  let samples=0;
  for(const [u,v,lv] of [[16.5,40.5,1],[25,49.5,1],[24,41.25,1],[17,28,2],[29,31,3],[16.5,40.5,1]]){
    const q={u,v,z:F.Z[lv],lv};
    const ordinary=H.support({main:rebuilt,ready:true},{},q),now=H.support(partial,{},q);
    assert.equal(now.root,ordinary.root);
    for(let i=-8;i<=8;i++)for(let j=-8;j<=8;j++){
      const x=u+i*.168,y=v+j*.162;
      assert.equal(now.at(x,y),ordinary.at(x,y));
      samples++;
    }
  }
  const ordered=H.deck(mesh,Infinity);
  assert(ordered.ready&&!ordered.main.hint&&!ordered.main.used&&!mesh.courtHint);
  assert.equal(ordered.main.n,rebuilt.n,'优先区域不可重复入表或漏记');
  console.log({区域支撑:samples,总索引:ordered.main.n,地坪表字节:msg._footBytes});
}
async function compare(o){
  const house=B.houseInput(o,e);
  house.home.footing=process.argv.includes('--company');
  assert(!JSON.stringify(house).includes('private-must-stay-local'));
  assert(house.home.atlas);
  const worker=new Worker(prep+source,{eval:true});
  const msg=await new Promise((resolve,reject)=>{
    worker.once('error',reject);worker.once('message',resolve);
    worker.postMessage({id:null,...house});
  }).finally(()=>worker.terminate());
  if(msg.error)throw Error(msg.error);
  assert.equal(msg.id,null);assert.deepEqual(msg.trees,[]);
  groundTransfer(msg,house.home.footing);
  const m=F.build(o),V=model.voxStart(m,null);
  require('./check-globe-layers.cjs')(m,msg,null,C);
  console.log('城堡缓冲字节',require('./check-surface-index.cjs')(msg,'castle'));
  model.fillVox(V,null);
  const buffer=x=>Buffer.from(x.buffer,x.byteOffset,x.byteLength);
  for(const k of ['p','m','c','w','n']){
    const a=msg.mesh[k],b=new Float32Array(m[k]);
    if(!buffer(a).equals(buffer(b))){
      let i=0;while(i<a.length&&Object.is(a[i],b[i]))i++;
      throw Error(JSON.stringify({where:k,index:i,a:a[i],b:b[i],aCount:a.length,bCount:b.length}));
    }
  }
  for(const k of ['nx','ny','nz','u0','v0','z0','dest'])assert.equal(msg.grid[k],V.V[k]);
  assert(buffer(msg.grid.g).equals(buffer(V.V.g)));
  const expected=B.planPond(V.V,house.home.pond.input,model.VX,model.VZ);
  assert(expected.paths.length>39);
  // 所有游动与落脚点都应位于泉池。可钓物使用同一份当地物种、体型和数量上限。
  const {stock,live}=house.home.pond.input,seen=new Map(),shells=new Map();
  for(const p of expected.paths){
    assert(C.inSpring(p.u,p.v)&&p.z>C.groundZ(p.u,p.v));
    if(p.shell!=null)shells.set(p.shell,p);
    if(!p.sizes)continue;
    const range=stock[p.id],prior=seen.get(p.id)||0;
    assert(range&&p.first===prior&&prior+p.sizes.length<=range.n,p.id+' 显示数量超出实际存量');
    assert(p.sizes.every(cm=>cm>=range.lo&&cm<=range.hi&&cm<=45*p.len+.0001));
    seen.set(p.id,prior+p.sizes.length);
    if(p.id==='bitterling'){
      const q=shells.get(p.shellBed);
      assert(q&&q.id==='mussel'&&Math.hypot(q.u-p.u,q.v-p.v)<.45&&p.z>q.z,'鳑鲏没有靠近实际蚌床');
    }
  }
  assert.deepEqual([...seen.keys()].sort(),Array.from(live).sort());
  assert.equal(JSON.stringify(msg.castle.aquatic),JSON.stringify(expected));
  // 包络含游动半径、同群最大扩展和整条尾巴。区域内单独检查队形，区域间必须互不重叠。
  const boxes=expected.paths.map(p=>{
    const r=p.shape.r+p.spread;
    return [p.u-r-p.orbit,p.u+r+p.orbit,p.v-r-p.orbit*.72,p.v+r+p.orbit*.72,
      p.z-p.shape.down-p.vertical,p.z+p.shape.up+p.vertical];
  });
  for(const [i,a] of boxes.entries()){
    assert(a.every(Number.isFinite));
    for(const b of boxes.slice(0,i))assert([0,2,4].some(k=>b[k]>a[k+1]||b[k+1]<a[k]),'水下生物路径重叠');
  }
  assert(expected.paths.some(p=>p.id==='turtle'&&p.orbit>0),'应保留洄游的龟');

  const partial=new Worker(prep+source,{eval:true});
  const grid=B.pondSlice(V.V,model.VX,model.VZ);
  const partialResult=await new Promise((resolve,reject)=>{
    partial.once('error',reject);partial.once('message',resolve);
    partial.postMessage({pondOnly:true,grid,...house.home.pond},[grid.g.buffer]);
  }).finally(()=>partial.terminate());
  assert(!partialResult.error,partialResult.error);
  assert.equal(grid.g.byteLength,0);
  assert(buffer(msg.grid.g).equals(buffer(V.V.g)));
  assert.equal(JSON.stringify(partialResult.aquatic),JSON.stringify(expected));
  F.retainHabitats(V.V,msg.castle.aquatic);assert(F.hasHabitats(V.V));
  // 地表的挂点与避让范围必须能在切回主岛后恢复，后台不再携带其它地下设施清单。
  const meta=['FLAT','BUSY'],saved=JSON.stringify(meta.map(k=>C[k]));
  assert.deepEqual(Object.keys(msg.castle).sort(),house.home.footing?['BUSY','FLAT','aquatic','footingMs']:['BUSY','FLAT','aquatic']);
  assert.equal(saved,JSON.stringify(meta.map(k=>msg.castle[k])));
  for(const k of meta)C[k]=null;
  B.restoreHouse(msg.castle);
  for(const k of meta)assert(C[k]?.length>0,k+' 丢失');
  assert.equal(saved,JSON.stringify(meta.map(k=>C[k])));
  assert(C.SHELVES.length>=9&&shells.size===C.SHELVES.length,'沙台上的蚌床缺失');
  for(const [index,[u,v,z]] of C.SHELVES.entries()){
    const q=shells.get(index);
    assert(q&&Math.hypot(q.u-u,q.v-v)<.71&&Math.abs(C.groundZ(u,v)-z)<1e-4);
  }
  let bottom=0,support=0;
  for(const p of expected.paths.filter(q=>q.category==='bottom')){
    bottom++;
    for(const lod of [0,1]){
      const m=new P.g3.Mesh(),src=P.AQUA.tpl(p.id,lod).src;
      P.AQUA.put(m,p.id,p.u,p.v,p.z,p.yaw,p.len,{lod,wag:0,phase:0,pitch:0});
      let gap=Infinity;
      for(const i of src){
        const u=m.p[i],v=m.p[i+1],z=m.p[i+2];
        const {u0,v0,z0,nx,ny,g}=V.V;
        const x=Math.floor((u-u0)/model.VX),y=Math.floor((v-v0)/model.VX),k=Math.floor((z-z0)/model.VZ);
        assert.notEqual(g[(k*ny+y)*nx+x],1,p.id+' 与实际碰撞体素相交');
        gap=Math.min(gap,z-C.groundZ(u,v));
      }
      assert(gap>=0&&gap<.068,p.id+' 到砂床余隙 '+gap+'，细度 '+lod);
      support=Math.max(support,gap);
    }
  }
  assert(bottom>=18,'螺、蟹或河蚌缺少实际落脚点');
  console.log(JSON.stringify({season:o.season,triangles:m.p.length/9,cells:V.V.g.length,
    habitatPaths:expected.paths.length,turtles:expected.paths.filter(p=>p.id==='turtle').length,
    sandBanks:C.SHELVES.length,shells:shells.size,bottom,maxSandGap:support,models:house.models.length,
    seconds:+((msg.modelMs+msg.collisionMs)/1000).toFixed(2)}));
  if(process.argv.includes('--calendar')&&(o.snow||process.argv[2]==='summer')){
    await require('./pond-calendar.cjs')({window:w,context,load,grid:V.V,model,prep,source,season:o.season});
  }
}
(async()=>{
  const defaults={furn:e.layout,pots:[],season:'summer',snow:false,focus:null,cut:null,eco:null,tripping:false,pinkBed:false};
  e.layout[0].note='private-must-stay-local';
  if(process.argv[2]!=='winter')await compare(defaults);
  if(process.argv[2]!=='summer'){
    e.layout.push({room:'library',f:'voyage_brook',u:35,v:33,r:1},{room:'hall',f:'voyage_sea',u:18,v:24,r:0},
      {room:'living',f:'voyage_lake',u:8,v:20,r:2,tone:3},{room:'green',f:'voyage_garden',u:39,v:21,r:1,tone:2});
    const v={...defaults,season:'winter',snow:true,pinkBed:true,pots:[null,{id:'berry',stage:2,wet:true}],
      finishes:{library:'original'},deco:['lampPost'],eco:{grove:[],moss:.8,tree:.5,bloom:true,vine:.7,add:[]}};
    const assets=B.houseInput(v,e).models;
    assert.equal(assets.length,5);
    assert.deepEqual(Array.from(assets,a=>a.name).sort(),['castleThermoscope','castle_brook','castle_garden','castle_lake','castle_sea']);
    await compare(v);
  }
})().catch(err=>{console.error(err.stack||err);process.exitCode=1;});
