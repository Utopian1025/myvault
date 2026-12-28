// 六格暖床读取正式菜畦次序。验证种类、生长、含水与轮作演示，不给验收脚本另一份幼苗模型。
'use strict';
const assert=require('node:assert/strict'),R=require('./inspect-traveler.cjs')(),{P}=R;
require('./load-landscapes.cjs')(R.ctx);
const C=P.COTTAGES,D=P.DEST,id='garden',origin={u:0,v:0,z:0},plots=P.COUNTRY3D.sites(id).filter(x=>x.kind==='plot');
const draw=(select,crop,stage,wet,player=origin)=>{
  const sources=[];
  const out=new P.g3.Mesh().pk(45);
  C.motion(out,id,.941,origin,{player,state:s=>{
    sources.push(s.pk);
    return select===s.i||select===-1?{crop,stage,wet}:null;
  }},D.PK.lmk);
  assert.equal(out.pick,45);
  if(player===origin){
    assert.deepEqual(sources,Array.from(plots,a=>a.pk));
    assert(out.p.every(Number.isFinite)&&out.n.every(Number.isFinite));
    assert(out.m.every(k=>Math.floor(k/32)===D.PK.lmk));
  }else assert.equal(sources.length,0);
  return out;
};
const focus=mesh=>{
  const points=[];
  for(let j=0;j<mesh.p.length;j+=3)if(mesh.p[j]>2.24)points.push(mesh.p.slice(j,j+3));
  return points;
};
let samples=0,peak=0;
const crops=P.LIFE.CROPS_IDS;
assert(!focus(draw(null)).length,'空地不应有苗');
assert(!draw(-1,'tomato',3,true,{u:14,v:0}).p.length,'屋外远景仍在遍历菜地');
const results=[];
for(const s of plots){
  const i=s.i;
  let peakZ=0;
  for(const crop of crops){
    let prev=0;
    for(const stage of [0,1,2,3]){
      const mesh=draw(i,crop,stage,false),points=focus(mesh);
      assert(points.length);
      assert.equal(focus(draw(i,crop,stage,true)).length-points.length,6,'湿土应多一片地表');
      // 门在南面。室外东侧的偶数畦在室内也应靠东，离门最近的那一排在最前面。
      const left=s.u<16.8,y=Math.round((26.8-s.v)/3.6);
      let high=0,root=Infinity;
      for(const [u,v,z]of points){
        assert(left?u<3.018+.026:u>3.018-.026,'苗越过相邻东西分区 '+[crop,s.pk,u]);
        assert(Math.abs(v-(-.217-y*.537))<.257,'苗越过相邻前后分区 '+[crop,s.pk,v]);
        high=Math.max(high,z);root=Math.min(root,z);
      }
      assert(root<4.113&&root>4.069,'苗未插入床土 '+root);
      assert(high>prev,'发芽没有变化 '+[i,crop,stage,prev,high]);
      prev=high;peakZ=Math.max(peakZ,high);
      peak=Math.max(peak,mesh.p.length/9);samples+=2;
    }
  }
  results.push({pk:s.pk,peakZ});
}
const full=draw(-1,'carrot',3,true);
const all=full.p.length/9;
assert(all<1350,'暖床近景面数异常 '+all);
console.log(JSON.stringify({crops:crops.length,samples,results,peak,all},null,2));
