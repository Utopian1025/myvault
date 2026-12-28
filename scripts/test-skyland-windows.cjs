// node scripts/test-skyland-windows.cjs [output]
// 用打包的远岛网格复查每一间房的玻璃、尖拱、温室和岛底晶簇的实际归属。
'use strict';
const fs=require('node:fs'),z=require('node:zlib'),path=require('node:path'),assert=require('node:assert/strict');
const {context}=require('./isolated-castle.cjs')(),P=require('./load-landscapes.cjs')(context);
for(const name of ['airways','tideway','skylands']){
  require('node:vm').runInContext(fs.readFileSync('renderer/js/'+name+'.js','utf8'),context);
}
const A=P.AIRWAYS,rooms=P.FORT.ROOMS,stats={};
for(const s of A.all){
  const file='renderer/art/flight/'+s.key+'.js';
  const raw=z.gunzipSync(Buffer.from(fs.readFileSync(file,'utf8').split('"')[1],'base64'));
  const geometry=A.decode(s,raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength));
  const ids=P.SKYLANDS.glazing(s,geometry);
  const {nodes}=geometry;
  if(ids)assert.equal(nodes.length,ids.length*12);
  const panes=!s.id&&P.SKYLANDS.leadwork(geometry,ids);
  const view=new DataView(nodes.buffer,nodes.byteOffset,nodes.byteLength);
  let glass=0,home=0,tip=0,green=0,pane=0,arch=0,crystals=0;
  const lit=new Set(),sashes=new Map();
  for(let i=0;i<nodes.length/12;i++){
    const mat=nodes[12*i+11]&31,id=ids?.[i]||0;
    if(id){
      assert(mat===5||mat===6,'非灯窗被照亮 '+s.key+' '+i);
      assert(s.id?id===32:id<=rooms.length);
    }
    if(panes)assert.equal(panes[i*4],id);
    if(mat===24&&!s.id&&view.getInt16(12*i+4,true)*A.K/128< -43)crystals++;
    if(mat!==5)continue;
    glass++;
    if(!id){
      if(panes)assert.equal(panes[i*4+3],0);
      continue;
    }
    home++;
    if(s.id)continue;
    const room=rooms[id-1].id;
    lit.add(room);
    const u=panes[i*4+1],v=panes[i*4+2],shape=panes[i*4+3];
    if(room==='green'){
      assert.equal(shape,0);green++;
    }else if(room.startsWith('hut')){
      assert.equal(shape,2);pane++;sashes.set(room,1+(sashes.get(room)||0));
      assert((v===0||v===255)&&(u<3||u>252));
    }else{
      assert.equal(shape,1);arch++;
      assert([0,143,178,209,234,250,255].some(t=>Math.abs(t-v)<=1),'弧形窗头分段高度错位');
      if(v===255){assert(Math.abs(u-127.5)<4,'尖拱中心偏移 '+room);tip++}
    }
  }
  stats[s.key]={glass,indoor:home};
  if(!s.id){
    assert.equal(lit.size,rooms.length);
    assert(tip>=40&&arch===tip*15);
    const annexes=rooms.filter(q=>q.hut);
    assert.equal(annexes.length,12);
    for(const hut of annexes)assert.equal(sashes.get(hut.id),3*8,hut.nm+' 未保留三扇完整玻璃窗');
    assert.equal(pane,3*8*annexes.length);
    assert(green>=90&&crystals>=54);
    Object.assign(stats[s.key],{lit:lit.size,green,arch:tip,sash:pane/8,crystals});
  }
}
assert(stats.metro.indoor>300);
if(process.argv[2]){
  fs.mkdirSync(process.argv[2],{recursive:true});
  fs.writeFileSync(path.join(process.argv[2],'windows.json'),JSON.stringify(stats,null,2));
}
console.log(JSON.stringify(stats.home),Object.keys(stats).length+' islands');
