// node scripts/test-bedroom-move.cjs [--baked] [输出目录]。只在内存里恢复旧屋，第二次读档不得再移动。
'use strict';
require('node:os').setPriority(16);const assert=require('node:assert/strict');const {P,econ:e,load,context}=require('./isolated-castle.cjs')(),F=P.FORT,D=P.FURN;
require('./load-landscapes.cjs')(context);for(const n of ['coffee3d','fishdex','aqua3d','angling','souvenir'])load('js/'+n);if(process.argv.includes('--baked'))load('art/walkableRooms');load('js/homeGrid');P.save={soon:()=>{}};
load('js/island',src=>src.replace('  PP.isle = {','  PP.qa={migrateFurn,placeReach,reachOK,addIfClear,fOK,extraObs}; PP.isle = {'));
const Q=P.qa;
const fs=require('node:fs'),path=require('node:path'),directory=process.argv.slice(2).find(x=>!x.startsWith('--'));
const json=a=>JSON.parse(JSON.stringify(a)),settings=P.G.save.settings,initial=json(e.layout);
const room='bedroom',hut='hut1',other='hut0',desk=initial.find(q=>q.room===room),raw=[29.15230566896321,1.877784843824065];
assert.deepEqual(desk,{room,f:'desk',u:8,v:23.5,r:3});
assert(Q.fOK(desk,initial.indexOf(desk)),Q.fOK.why);
assert(Q.reachOK(room),Q.reachOK.why);
const center=id=>{const [x,y,w,h]=F.RM[id].r;return[(x+w)/2,(y+h)/2]};
const [cx,cy]=center(hut),vow=[...center(other),F.RM[other].rot];
const point=(u,v,lv=3)=>({u,v,lv,z:F.Z[lv],pitch:-.17,yaw:.8});
const first=point(24,11),near=point(...raw),idle=point(24,8.5,2);
const read=()=>JSON.stringify({layout:e.layout,settings});
const close=(a,b)=>assert(Math.abs(a-b)<1e-8,a+' != '+b);
function reenter(){
  const next=JSON.parse(read());e.layout=next.layout;Object.assign(settings,next.settings);
  assert.doesNotThrow(()=>Q.migrateFurn());assert.equal(read(),JSON.stringify(next));
}
function walk(p,id){
  const H=P.HOME_GRID,g=H.copy(Q.extraObs())[p.lv],w=H.width,ix=x=>Math.round((x-H.origin)/H.step);
  assert(F.inRoom(F.RM[id],p.u,p.v),JSON.stringify(p)+' outside '+id);
  assert(g[ix(p.v)*w+ix(p.u)],JSON.stringify(p)+' blocked '+id);
}
const restore=()=>{e.layout=json(initial);Object.assign(e.layout.find(it=>it.room===room),{u:24.5,v:8.5,r:0})};
restore();
Object.assign(settings,{worldPoint:{...first,rev:1,safe:{...near}},fpLast:point(24.5,8.5)});
Q.migrateFurn();assert.deepEqual(json(e.layout),initial);
walk(settings.fpLast,room);walk(settings.worldPoint,room);walk(settings.worldPoint.safe,hut);
close(settings.worldPoint.u,10.5);close(settings.worldPoint.v,24);close(settings.worldPoint.yaw,.8-Math.PI/2);
close(settings.worldPoint.safe.yaw,.8+F.RM[hut].rot+48*Math.PI/180);
const standard=json(settings);reenter();
for(const place of [point(24,8.5,1),idle,{...near,dest:'forest'},{...near,swim:true}]){
  Object.assign(settings,{fpLast:{...place},worldPoint:{...place,rev:1,safe:{...place}}});
  const expected=read();restore();Q.migrateFurn();assert.equal(read(),expected);reenter();
}
const result={baked:!!P.walkableRooms,rooms:[F.RM[room].c,[cx,cy],vow],standard,custom:[]};
for(const name of [room,hut,other]){
  e.layout=json(initial);
  const input={room:name,f:'voyage_forest',u:0,v:0,r:0,tone:'flower'};
  e.keepsakes={forest:{tone:'flower'}};
  if(!Q.placeReach(e,input))throw Error('旅行灯无法放入 '+name+'. '+Q.reachOK.why);
  const it=e.layout.at(-1),expected=json(it);
  if(name===room){const {u,v,r}=it;it.u=24-(v-24);it.v=7.6+(u-7.1);it.r=(r+1)%4;}
  if(name===hut){it.u+=raw[0]-cx;it.v+=raw[1]-cy;}
  const before=json(it);
  Q.migrateFurn();
  const after=json(e.layout.at(-1));close(after.u,expected.u);close(after.v,expected.v);assert.equal(after.r,expected.r);
  assert.equal(after.tone,expected.tone);assert.deepEqual(json(e.layout.slice(0,-1)),initial);
  assert(Q.reachOK(name),Q.reachOK.why);
  result.custom.push({name,before,after});reenter();
}
if(directory){fs.mkdirSync(directory,{recursive:true});fs.writeFileSync(path.join(directory,'bedroom-move.json'),JSON.stringify(result,null,2)+'\n');}
console.log('PASS',JSON.stringify(result));
