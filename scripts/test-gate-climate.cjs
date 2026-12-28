// 两侧降水会改变地面材质。着手预载、跨门的一帧和回头时应复用同一个世界。
const assert=require('node:assert/strict');
const {P,load,context}=require('./isolated-castle.cjs')();
require('./load-landscapes.cjs')(context);
for(const n of ['coffee3d','fishdex','aqua3d','angling','weather3d','thermoscope'])load('js/'+n);
load('art/walkableRooms');load('js/homeGrid');
load('js/island',s=>s.replace('  PP.isle = {','  PP.across={key(id,view){S().dest=view;return sceneKey(id,true)},sky(id,view){S().dest=view;return wfx(id)},shell(view){S().dest=view;return [opts(null).snow,castleShell().snow]}}; PP.isle = {'));
const D=P.DEST,W=P.across;
let places=0,sky=0;
for(const time of ['spring','summer','autumn','winter'])for(const [rain,snow] of [[0,0],[1,0],[0,.75],[.47,.44]]){
  P.env={get:()=>({fx:{rain,snow,cloud:.56}})};
  P.season=()=>time;
  const home=W.key(null,null),raw=JSON.stringify(W.sky(null,null)),white=time==='winter'||snow>.3;
  assert.equal(JSON.stringify(W.shell(null)),JSON.stringify([white,white]));
  for(const id of D.LIST){
    assert.equal(W.key(id,null),W.key(id,id),id+' warm -> enter');
    assert.equal(home,W.key(null,id),id+' -> castle');
    assert.equal(JSON.stringify(W.shell(id)),JSON.stringify([white,white]));
    assert.equal(JSON.stringify(W.sky(id,null)),JSON.stringify(W.sky(id,id)));
    assert.equal(JSON.stringify(W.sky(null,id)),raw);
    if(['antarctic','snow'].includes(id))assert(W.key(id,null).endsWith('|true'));
    places++;sky+=2;
  }
}
console.log({places,sky});
