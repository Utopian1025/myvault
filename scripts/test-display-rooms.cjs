// Test the real placement selector without substituting valid spots or moving placed items.
'use strict';
const assert=require('node:assert/strict');
const {P,econ,load,context}=require('./isolated-castle.cjs')(),F=P.FORT,D=P.FURN;
require('./load-landscapes.cjs')(context);
for(const n of ['coffee3d','fishdex','aqua3d','angling','archive','exhibit','souvenir'])load('js/'+n);
load('art/walkableRooms');load('js/homeGrid');
load('js/island',src=>src.replace('  PP.isle = {','  PP.qa={placeReach,decorAngle,reachOK,relocate,props}; PP.isle = {'));
const Q=P.qa,initial=JSON.stringify(econ.layout);
econ.keepsakes={forest:{}};
econ.relics=Object.fromEntries(F.RELICS.map(r=>[r.id,true]));
const rooms=process.argv[2]==='all'?F.ROOMS.map(r=>r.id):['living','library'];
const results=[];
for(const room of rooms){
  for(const name of ['voyage_forest','display_candle','display_seal']){
    const item={u:0,v:0,f:name,r:0,room};
    const rating=D.displayView(room,econ.layout,-1,Q.decorAngle(room));
    const start=performance.now();
    const added=Q.placeReach(econ,item),ms=performance.now()-start;
    if(!added){results.push({room,name,added:false,why:Q.reachOK.why});continue;}
    const it=econ.layout.at(-1),point=rating(it);
    assert(Q.reachOK(room),name+' obstructs walking in '+room);
    assert.equal(it.room,room);
    assert(Number.isFinite(point.covered));
    if(room==='living')assert(point.covered<.05,JSON.stringify({it,point}));
    results.push({room,name,covered:+point.covered.toFixed(3),ms:+ms.toFixed(1),pose:[it.u,it.v,it.r]});
    econ.layout.pop();
    assert.equal(JSON.stringify(econ.layout),initial);
  }
}
const found=results.filter(q=>q.added!==false);
if(process.argv[2]==='all'){
  assert.equal(rooms.length,F.ROOMS.length);
  for(const q of results){
    if(q.room==='hut4')assert.equal(q.added,false,'狭小茶水间不能挤进独立展柜');
    else assert.notEqual(q.added,false,q.room+' 无法放下 '+q.name);
  }
}
assert(found.some(q=>q.room==='living'&&q.name==='voyage_forest'));
assert(found.some(q=>q.room==='library'&&q.name==='display_candle'));
console.log(JSON.stringify({placed:found.length,total:results.length,noOverlap:found.filter(q=>!q.covered).length,results}));
