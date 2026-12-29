// 按实际排班与角色距离检查交班线、街口、店内和低密度田园的共有人物成本。
// node scripts/test-port-crowd.cjs 记录目录 [旧版 metro3d.js 文件]。只测上传的骨架和手中实物，不把同场当成能绕过墙看见的人数。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const [dir,file]=process.argv.slice(2);
assert(dir);
const src=file||path.resolve(__dirname,'../renderer/js/metro3d.js');
let now=0;
class Clock extends Date{static now(){return now;}}
const env=vm.createContext({window:{},console,performance,Date:Clock}),P=require('./load-landscapes.cjs')(env);
vm.runInContext(fs.readFileSync(src,'utf8').replace('  PP.METRO3D={','  PP.peopleQA={inhabitant,citizensById,community};PP.METRO3D={'),env);
vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../renderer/js/townLife.js'),'utf8'),env);
const {community,inhabitant,citizensById}=P.peopleQA,city=P.METRO3D,life=P.TOWNLIFE;
// 商店的称谓条目没有工时。直接抽运行中的排班函数，包含店主、下班回家和清扫班。
const hours=fs.readFileSync(path.resolve(__dirname,'../renderer/js/metro.js'),'utf8');
const table=hours.slice(hours.indexOf('  const named='),hours.indexOf('  const label='));
assert(table.includes('const staffed=')&&table.includes("shop(7400,'market'"));
vm.runInContext('(()=>{const PP=window.PP,goods={};'+table+';PP.METRO={site,staffed};})();',env);
assert.equal(city.sites.filter(s=>P.METRO.staffed(s.id,10)).length,6);
const ids=['market','bakery','garden','works','pier','civic','courier','neighbour','tourist','cleaner',...citizensById.keys()];
const crew=[7400,7401,7402,7403,7404,7405,7410,7411,7418,7419,...life.list.map(a=>a.pk)];
const legacy=[6200,4430,2250,565],max=[0,0,0,0],driver=[],frames=[];
const worst=f=>f.reduce((a,b)=>a.tri>b.tri?a:b);
const total=o=>Object.values(o).reduce((a,b)=>a+b,0);
function capture(bins) {
 const m=new P.g3.Mesh();m.capturePet=(tpl,pos,normals,group)=>{
   const pk=group/32;assert(crew.includes(pk)||pk>=7412&&pk<=7417,'未知人物 '+pk);
   bins[pk]=(bins[pk]||0)+tpl.I.length/3;
   return true;
 };
 return m;
}
const modes=[{working:true,busy:true},{busy:true},{talk:.91},{step:1,pace:1.094,stop:0,carry:true}];
for(const season of ['summer','winter'])for(const [k,d]of [3,9,14,19].entries()){
 const costs=[],legacyFailed=[];
 for(const [i,id] of ids.entries()){
   const s=city.sites[i],actor={id,pk:crew[i],style:i,u:0,v:0,z:0,yaw:Math.PI/2,talk:0,step:0,stop:1,pace:0,ground:()=>0};
   const player={u:0,v:d,z:0};
   if(i<6){
     Object.assign(actor,{u:s.cx,v:s.cy,z:s.z});
     const [u,v]=s.uv(0,d);Object.assign(player,{u,v,z:s.z});
   }
   const values=modes.map((extra,j)=>{
     const bins={};
     inhabitant(capture(bins),i,{...actor,...extra},{t:2.41+j*1.611,player,season},citizensById.get(id));
     const n=total(bins);
     assert(n>0,id+' 没有提交');
     return n;
   });
   const n=Math.max(...values);
   max[k]=Math.max(n,max[k]);
   if(n>=legacy[k])legacyFailed.push(id);
   costs.push({id,n,values});
 }
 const tri=costs.reduce((s,q)=>s+q.values[0],0);
 driver.push({season,d,tri,peak:Math.max(...costs.map(q=>q.n)),legacyFailed,costs});
}
const spots=[[24,43.5],[23.5,23.4],[24,18.8],[29.6,28.7],[12,23.81],[36.49,23.26],
 ...city.sites.map(a=>a.stand),...city.sites.map(s=>s.uv(0,1.74)),
 ...life.list.filter(a=>a.world==='metro').map(a=>life.point(a).stand)];
for(const season of ['summer','winter'])for(const [hour,t]of [[6.54,38.54],[7.69,71.2],[10.06,124.127],[12.32,182.27],[14.38,263.13],[17.82,420.12],[18.31,476.44]]){
 now=+new Date(2026,season==='winter'?0:6,12,0,0,hour*3600);
 function view(world,u,v){
   const z=P.DEST.bed?.(world,u,v)??P.DEST.walkZ(world,u,v),player={u,v,z},o={player,t,season};
   const bins={},m=capture(bins);
   if(world==='metro')community(m,o);
   if(world==='metro'&&hour===10.06){
     assert.equal(city.traffic().filter(p=>p.pk>=7400&&p.pk<7406).length,6,'十点六位柜台职员应在岗');
     for(const a of city.sites)if(u===a.stand[0]&&v===a.stand[1])assert(bins[a.pk]>0,a.id+' 在柜前看不到居民');
   }
   const people=life.actors(world,t,now,player,undefined,world==='metro'?city.traffic():[]);
   for(const a of people)if(Math.hypot(a.u-u,a.v-v)<=32.14)city.resident(m,o,a);
   const n=Object.keys(bins).length,tri=total(bins);
   const near=Object.values(bins).filter(v=>v>3000).length;
   frames.push({world,season,hour,t,u,v,n,near,tri,bins});
 }
 for(const [u,v] of spots)view('metro',u,v);
 for(const a of life.posts){
   view(a.world,...a.stand);
   view(a.world,...a.uv(0,8.83));
 }
}
const summary={};
for(const world of new Set(frames.map(f=>f.world))){
 const a=frames.filter(f=>f.world===world);
 summary[world]={samples:a.length,peakActors:Math.max(...a.map(f=>f.n)),peak:worst(a),avg:Math.round(a.reduce((s,f)=>s+f.tri,0)/a.length)};
 assert(summary[world].peakActors&&summary[world].peak.tri,world+' 未见值岗居民');
}
assert.equal(driver.length,8);
assert.equal(summary.farm.peakActors,2,'午间换班两人都应出现在农场，含正在答话的人');
assert.equal(summary.pasture.peakActors,2,'午间换班应覆盖牧人和乳酪师');
const check={name:path.basename(src),legacy,max,driver,summary,frames};
fs.mkdirSync(dir,{recursive:true});
fs.writeFileSync(path.join(dir,'crowd.json'),JSON.stringify(check));
console.log(JSON.stringify({legacy,max,tiers:driver.map(a=>[a.season,a.d,a.tri,a.legacyFailed.length]),crowd:Object.entries(summary).map(([w,a])=>[w,a.peakActors,a.peak.tri,a.avg])}));

// 同一外套在病态全近和正常排班的成本分别算。前者防止单件衣饰膨胀，后者避免只看角色平均值。
// file 指向旧快照时仍保存同一组数据，但不按新预算替旧版本打分。
if(!file){
 for(const [k,n]of max.entries())assert(n<(k?legacy[k]:6800),k+' 档总峰值 '+n);
 for(const a of driver){
   const i=[3,9,14,19].indexOf(a.d),limit=[172000,110000,49000,14500][i];
   assert(a.tri<limit,a.season+' '+a.d+' 全员 '+a.tri);
 }
 const city=summary.metro;
 assert(city.peakActors>=16,'只有少数人出现，不能代表高峰班次');
 assert(city.peak.tri<28600&&city.avg<14500,'排班高峰与常态 '+city.peak.tri+'/'+city.avg);
 for(const [id,row] of Object.entries(summary))if(id!=='metro'){
   assert(row.peak.tri<13200,id+' 同时在场 '+row.peak.tri);
 }
}
