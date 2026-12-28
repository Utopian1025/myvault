// node scripts/test-folded-travel.cjs [--assets] [--before=旧版地形抽样JSON]
// 从 localStorage 的隔离副本走正式 load。旧外岛只重定位三维坐标，桌面场景、产销与纪念册仍属于原物主。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
require('node:os').setPriority(16);
const app=path.resolve(__dirname,'../renderer'),copy=x=>JSON.parse(JSON.stringify(x));
let store='';
const ctx=vm.createContext({window:{},console,performance,setTimeout(){},clearTimeout(){},
  localStorage:{getItem:k=>store,setItem(k,v){store=v;}}});
const P=require('./load-landscapes.cjs')(ctx);
P.G={};
for(const k of ['places','globe','airways','tideway','sailing','depthLand','depthCraft','routes','save']){
  vm.runInContext(fs.readFileSync(path.join(app,'js/'+k+'.js'),'utf8'),ctx,{filename:k+'.js'});
}
const {DEST:D,FIELDWORK:F,AIRWAYS:A,TIDEWAY:T,SAILING:N}=P;
const eq=(x,y,why)=>assert.deepEqual(copy(x),copy(y),why);
const retired=['meadow','undergrove','cave'];
const report={retired,active:[...D.LIST],world:0,flight:0,reading:0,anchors:0,train:0,assets:false};
const oldPath=process.argv.find(t=>t.startsWith('--before='))?.slice(9);
const stations=oldPath?JSON.parse(fs.readFileSync(oldPath,'utf8')):null;
const load=async input=>{
  store=JSON.stringify(input);assert(await P.save.load());report.reading++;
  return P.G.save;
};
function verifyWorld(){
  const groups=P.ROUTES.groups.map(g=>[g.name,[...g.ids]]);
  report.groups=groups;
  const destinations=groups.flatMap(g=>g[1]);
  assert.equal(D.LIST.length,18);assert.equal(A.all.length,19);
  eq(destinations.sort(),[...D.LIST].sort());
  const pins=P.GLOBE.gatePins();
  eq([...pins].sort(),[...D.LIST].sort(),'地球仪的图钉必须一一对应传送门');
  assert.equal(new Set(pins.map(id=>P.GLOBE.GEO[id].join(','))).size,18);
  for(const id of retired)assert(P.GLOBE.GEO[id]&&!pins.includes(id),'桌面坐标和实体图钉混用 '+id);
  report.pins=pins.length;
  eq(A.all.map(a=>a.key).sort(),['home',...D.LIST].sort());
  assert.equal(T.stops.length,6);
  for(const st of T.stops){
    assert(st.island&&A.get(st.key)===st.island,st.key+' 车站未关联岛屿');
    for(const sign of [-1,1]){
      const e=T.service(st,sign).next;
      assert(e&&T.stops.includes(e)&&e!==st);
      assert(!retired.includes(e.key));report.train++;
    }
  }
  assert.equal(Object.keys(F.book).length,11);
  eq(Object.keys(F.chambers).sort(),[...retired].sort());
  for(const k of retired){
    assert(P.WORLD.some(([scene])=>scene===k),'桌面栖地丢失 '+k);
    assert(!D.B[k]&&!A.get(k)&&P.ROUTES.groupOf(k)<0&&!P.ROUTES.stories[k]);
    assert.equal(F.sites(k).length,0);
  }
  const order=new Set();
  for(const key of D.LIST){
    assert(A.get(key)&&D.B[key]);assert(P.ROUTES.stories[key]&&P.ROUTES.groupOf(key)>=0);
    assert(!order.has(D.seedOf(key)));order.add(D.seedOf(key));
    if(stations){
      const original=stations.stations.find(q=>q.key===key),d=A.get(key);
      assert.equal(stations.stations.indexOf(original),d.ensign);
      eq(d.port,original.port);eq(d.berth,original.berth);
      const rec=stations.records[key];
      if(rec){
        assert.equal(rec.name,D.N(key));assert.equal(rec.seed,D.seedOf(key));let i=0;
        for(let x=-10;x<=10;x++)for(let y=-10;y<=10;y++){
          const u=24+x*2,v=24+y*2;
          eq([D.surfZ(key,u,v),D.inside(u,v,.35,key)],rec.heights[i++],key+' 海岸或地形改变');report.anchors++;
        }
      }
    }
  }
}
function verifyAssets(){
  const files=dir=>fs.readdirSync(path.join(app,'art',dir));
  const sprites=fs.readFileSync(path.join(app,'art','waymarks.svg'),'utf8');
  const atlas=fs.readFileSync(path.join(app,'art','atlas','small.js'),'utf8');
  const labels=JSON.parse(atlas.slice(atlas.indexOf('[['),atlas.indexOf(');')))[0];
  const plates=[...D.LIST,'home0','home1','home2','home3'];eq(labels,plates);
  for(const key of D.LIST)assert(sprites.includes('id="'+key+'"'));
  for(const key of retired)assert(!sprites.includes('id="'+key+'"'));
  eq(files('routes').filter(n=>n.endsWith('.webp')).sort(),D.LIST.map(k=>k+'.webp').sort());
  eq(files('atlas').filter(n=>n.endsWith('.js')).sort(),[...plates,'small'].map(k=>k+'.js').sort());
  eq(files('flight').filter(n=>n.endsWith('.js')).sort(),A.all.map(s=>s.key+'.js').sort());
  const retiredArt=['downs.js','cavern.js','luminous.js'];
  for(const file of retiredArt)assert(!files('vistas').includes(file));
  report.assets=true;
}
const empty=(k,view)=>({savedAt:100000,flags:{firstAdopt:1},settings:{scene:k,mainId:'pet1',...view},
  econ:{book:{clover:1,moss:1,amber:1},samples:{glowshroom:true},bag:{mushroom:2},fieldwork:{[k]:{rev:11,round:2,a:[1,2,0]}},
    journal:{atlas:{[k]:{stamp:{text:'测试回忆'}}}}},pets:[{id:'pet1',species:'cat'},{id:'pet2',trip:{to:k,end:200000}}]});
async function restore(k,view){
  const raw=empty(k,view),one=await load(raw),s=one.settings;
  for(const part of ['econ','pets','flags'])eq(one[part],raw[part],part);
  assert.equal(s.scene,k);assert(!retired.includes(s.dest));assert(!retired.includes(s.gateSel));
  assert(!retired.includes(s.worldPoint?.dest));
  const again=await load(one);eq(s,again.settings,'重新打开又迁移了一次');
  return s;
}
async function ground(k){
  const fpLast={u:14,v:13,z:20,lv:2,yaw:1.29},old={rev:1,dest:k,u:25,v:15,z:1,lv:1,actor:'pet1'};
  for(const item of [{dest:k,worldPoint:old,gateSel:k,fpLast},{dest:k},{worldPoint:old}]){
    const s=await restore(k,item),p=s.worldPoint.depth,room=F.chambers[k];
    assert.equal(p.id,room.id);assert.equal(s.foldedPath,k);
    assert.equal(s.worldPoint.dest,null);assert.equal(s.worldPoint.actor,'pet1');
    if(item.fpLast)eq(s.fpLast,fpLast);
    const L=P.DEPTH_LAND.level(room.id),pin=L.pins[room.i];
    assert.equal(p.u,pin.u);assert.equal(p.v,pin.v);assert.equal(p.z,L.ground(p.u,p.v));
    assert(L.edge(p.u,p.v)>.7&&L.roof(p.u,p.v)>p.z+7.8);
    report.world++;
  }
  const house={...old,dest:null};
  const kept=await restore(k,{gateSel:k,worldPoint:house});
  eq(kept.worldPoint,house);assert.equal(kept.foldedPath,k);
  const abroad={...old,dest:'farm'};
  eq((await restore(k,{dest:'farm',gateSel:k,worldPoint:abroad})).worldPoint,abroad);
  const valid={rev:1,from:'home',actor:'pet1',ride:{st:'home'}};
  eq((await restore(k,{gateSel:k,tideJourney:valid})).tideJourney,valid);
  const desk=await restore(k,{scene:k});assert(!desk.worldPoint&&!desk.foldedPath);
  report.world+=4;
}
async function air(k){
  const point={x:119,y:-36,z:113,speed:13.2,vz:1.1,yaw:-.711};
  for(const phase of ['board','rise','fly','land','leave','arrived']){
    for(const [source,target] of [[k,'desert'],['desert',k],['home',k],[k,k],[k,null]]){
      if(!target&&['land','leave','arrived'].includes(phase))continue;
      const start=N.snapshot(N.start(A.get('desert'),target?A.get('forest'):null));
      const f={...start,source,target,phase,...point};
      const v=await restore(k,{dest:source==='home'?null:source,airPassage:{rev:1,journey:f}});
      if(source===k&&phase==='board'){
        assert(!v.airPassage&&v.worldPoint.depth.id===F.chambers[k].id);
      }else{
        const journey=v.airPassage?.journey;
        assert(journey,JSON.stringify({source,target,phase}));assert(!v.worldPoint?.depth);
        assert.equal(journey.source,source===k?'home':source);
        assert.equal(journey.source,v.dest||'home');
        assert.equal(journey.target,target===k?'home':target);
        const resumed=N.restore(journey);assert(resumed);
        if(phase==='fly'||phase==='rise'&&source===k||target===k&&!['rise','board'].includes(phase)){
          assert.equal(resumed.phase,'fly');
          for(const [key,value] of Object.entries(point))assert.equal(resumed[key],value);
        }
      }
      report.flight++;
    }
  }
}
(async()=>{
  verifyWorld();if(process.argv.includes('--assets'))verifyAssets();
  for(const k of retired){await ground(k);await air(k);}
  console.log(JSON.stringify(report));
})().catch(e=>{console.error(e);process.exitCode=1;});
