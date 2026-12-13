// 全岛网格和碰撞对照。执行的是游戏从本地固定模块生成的同一份 worker 脚本。
// 用 node 线程核验可转移缓冲区、家具颜色和水城住址，不需要显卡或用户档案。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {Worker}=require('node:worker_threads');
const read=f=>fs.readFileSync(path.join(__dirname,'../renderer',f+'.js'),'utf8').replace(/\r\n/g,'\n');
const w={PP:{},addEventListener(){}},context=vm.createContext({window:w,performance,console,Math});
vm.runInContext('const Math=globalThis.Math;',context);
function load(rel){vm.runInContext(read(rel),context,{filename:rel});}
const P=w.PP;
for(const n of ['js/isle3d','js/atelier','art/meshes/cityTreasures','art/meshes/castleSouvenirs','art/meshes/trailLights','js/coffee3d','js/furn','js/isle_models','js/fort_city','js/fort','js/coffeeGarden3d','js/country3d','js/cottages','js/wildlands3d','js/metro3d','js/brook3d','js/dest3d','js/souvenir','js/exhibit','js/gateBuilder','js/globe','js/fishdex','js/aqua3d'])load(n);
const island=read('js/island'),start=island.indexOf('  function voxStart('),end=island.indexOf('  function voxStep(',start);
const model=vm.runInContext('(()=>{const g3=window.PP.g3;'+island.match(/  const VX = [^\n]+/)[0]+'\n'+island.slice(start,end)+';return {voxStart,fillVox,VX,VZ,MAT_SKIP}})()',context);
const F=P.FORT,C=P.CITY,B=P.GATE_BUILDER;
const e={keepsakes:{brook:{finish:2,glaze:1,off:true},sea:{finish:3,glaze:2}},layout:[],isleDeco:[],room:{}};
vm.runInContext('(()=>{'+read('js/life').split('  const PLANTS =')[0].split('  const PL = {}')[1].replace(/^;/,'const PL={};')+';window.PP.LIFE={PL};})()',context);P.econ={E:()=>e};
P.FURN.setScale(F.FS);e.layout=P.FURN.defaultLayout(e);P.FURN.startHome(e);
const source=B.script(model,true);
const prep=`const {parentPort}=require('node:worker_threads');
 const self={postMessage:(data,buffers)=>parentPort.postMessage(data,buffers)};
 parentPort.once('message',data=>self.onmessage({data}));`;
async function compare(o){
  const house=B.houseInput(o,e);
  assert(!JSON.stringify(house).includes('private-must-stay-local'));
  assert(house.home.atlas);
  const worker=new Worker(prep+source,{eval:true});
  const msg=await new Promise((resolve,reject)=>{
    worker.once('error',reject);worker.once('message',resolve);
    worker.postMessage({id:null,...house});
  }).finally(()=>worker.terminate());
  if(msg.error)throw Error(msg.error);
  assert.equal(msg.id,null);assert.deepEqual(msg.trees,[]);
  const m=F.build(o),V=model.voxStart(m,null);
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
  assert(expected.paths.length>26);
  assert.equal(JSON.stringify(msg.castle.aquatic),JSON.stringify(expected));
  const partial=new Worker(prep+source,{eval:true});
  const grid=B.pondSlice(V.V,model.VX,model.VZ);
  const partialResult=await new Promise((resolve,reject)=>{
    partial.once('error',reject);partial.once('message',resolve);
    partial.postMessage({pondOnly:true,grid,homes:C.HOMES,...house.home.pond},[grid.g.buffer]);
  }).finally(()=>partial.terminate());
  assert(!partialResult.error,partialResult.error);
  assert.equal(grid.g.byteLength,0);
  assert(buffer(msg.grid.g).equals(buffer(V.V.g)));
  assert.equal(JSON.stringify(partialResult.aquatic),JSON.stringify(expected));
  F.retainHabitats(V.V,msg.castle.aquatic);assert(F.hasHabitats(V.V));
  const meta=['HOMES','HOUSES','HABITATS','lights','FLAT','BUSY'],saved=JSON.stringify(meta.map(k=>C[k]));
  assert.equal(saved,JSON.stringify(meta.map(k=>msg.castle[k])));
  const ref=C.HOMES;C.HOMES.length=0;C.HOUSES.length=0;B.restoreHouse(msg.castle);
  assert.equal(C.HOMES,ref);assert.equal(saved,JSON.stringify(meta.map(k=>C[k])));
  console.log(JSON.stringify({season:o.season,triangles:m.p.length/9,cells:V.V.g.length,habitats:C.HABITATS.length,
    habitatPaths:expected.paths.length,speciesSpots:C.HOMES.length,houses:C.HOUSES.length,lights:C.lights.length,models:house.models.length,
    seconds:+((msg.modelMs+msg.collisionMs)/1000).toFixed(2)}));
}
(async()=>{
  const defaults={furn:e.layout,pots:[],season:'summer',snow:false,focus:null,cut:null,eco:null,tripping:false,pinkBed:false};
  e.layout[0].note='private-must-stay-local';
  if(process.argv[2]!=='winter')await compare(defaults);
  if(process.argv[2]!=='summer'){
    e.layout.push({room:'library',f:'voyage_brook',u:35,v:33,r:1},{room:'hall',f:'voyage_sea',u:18,v:24,r:0},
      {room:'living',f:'display_astro',u:8,v:20,r:2,tone:3},{room:'green',f:'display_candle',u:39,v:21,r:1,tone:2});
    const v={...defaults,season:'winter',snow:true,pinkBed:true,pots:[null,{id:'berry',stage:2,wet:true}],
      finishes:{library:'original'},deco:['lampPost'],eco:{grove:[],moss:.8,tree:.5,bloom:true,vine:.7,add:[]}};
    assert.equal(B.houseInput(v,e).models.length,4);
    await compare(v);
  }
})().catch(err=>{console.error(err.stack||err);process.exitCode=1;});
