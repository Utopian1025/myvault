// node scripts/test-surface-groups.cjs [summer|spring|autumn|winter]
// 仅跑 CPU。调用实装的区间、装配、角色和水晶球提交逻辑，记录绘制命令，
// 按顶点掩码筛出最终的三角形。不能代替真实显卡的编译、画面和性能测试。
'use strict';
const assert=require('node:assert/strict');
const {P,econ,load}=require('./isolated-castle.cjs')();
const season=process.argv[2]||'summer',snow=season==='winter';
assert(['summer','spring','autumn','winter'].includes(season),'未知季节 '+season);
load('js/isle3d',s=>s.replace('  PP.g3 = {',`
  PP.qaGroups={surfaces,surfaceMasks,surfaceRanges,drawSpan,actorShape,actors,globeDraw,submit,detailCode,
    bind(recorder){gl=recorder;}};
  PP.g3 = {`));
for(const name of ['coffee3d','homePets','homeGrid','airways','tideway','tideStop'])load('js/'+name);
const G=P.g3,M=G.MAT,Q=P.qaGroups;
const names=['CRAFT','GROUND','CLIFF','WILD'];
assert.deepEqual(Array.from(Q.surfaces),names);
// 与材质用法核对，不根据被测 classOf 推导期望值。
const bands=[
  'flat tile plank stone glass glow plaster cloth metal wallpaper pstone pplank proof pcrys pbrick pthatch lake bark',
  'grass soil snow pgrass pdirt psand psnow','rock moss','leaf water pleaf pwater pice'
];
const expected=new Map();
for(const [k,list] of bands.entries()){
  assert(Q.detailCode(k).includes('#define SURFACE_'+names[k]+' 1'));
  for(const name of list.split(' ')){
    assert(Number.isInteger(M[name])&&!expected.has(M[name]),name);
    expected.set(M[name],k);
  }
}
assert.equal(M.prock,M.rock);
for(let m=0;m<32;m++){
  assert(expected.has(m),'未覆盖材质 '+m);
  for(const [k,mask] of Q.surfaceMasks.entries()){
    assert.equal(mask>>>0,mask,'掩码必须是无符号 32 位整数');
    assert.equal((mask>>>m)&1,+(k===expected.get(m)),names[k]+' / '+m);
  }
}

const calls=[];
Q.bind({
  bindVertexArray(){},TRIANGLES:4,UNSIGNED_INT:5125,
  drawArrays(type,start,n){assert.equal(type,4);calls.push([start,start+n,false]);},
  drawElements(type,n,format,bytes){
    assert.equal(type,4);assert.equal(format,5125);
    calls.push([bytes/4,bytes/4+n,true]);
  }
});
const tags=new Set(),stations=new Set();
let faces=0,checked=0;
function verify(mesh,label,synthetic=false){
  const {m,w}=mesh,n=m.length;
  assert(n>0&&n%3===0&&w.length===n,label);
  const info=synthetic?G.staticIndex(mesh):Q.surfaceRanges(mesh);
  const {indices,groups,packed}=info;
  const hits=new Uint8Array(n/3);
  let trans=0;
  for(let i=0;i<n;i+=3){
    const code=m[i],mat=code&31,kind=expected.get(mat);
    if(m[i+1]!==code||m[i+2]!==code)assert.fail(label+' 混合材质面 '+i/3);
    if(mat===M.glass||mat===M.lake){
      for(let j=i;j<i+3;j++)if(indices?.[trans++]!==j)assert.fail(label+' 透明索引 '+j);
    }
    const z=w[i];
    if(z>=-995&&z<=-992){
      if(!(z===-992?kind===0:kind===1||kind===2))
        assert.fail(label+' 泉岸标记 '+z+' / '+mat+' 面 '+i/3+' '+mesh.p.slice(i*3,i*3+3));
      tags.add(z);
    }else if(z>=8388608){
      assert(kind===0||kind===3,label+' gardenUV / '+mat);
      tags.add('garden'+mat);
    }
    const id=code>>>5;
    if(!synthetic&&id>=8131&&id<8148&&[M.plank,M.pplank,M.metal,M.cloth].includes(mat)){
      assert.equal(kind,0,label+' 站台磨痕 '+id);stations.add(label);
    }
  }
  assert.equal(indices?.length||0,trans,label+' 透明顶点总量');
  faces+=n/3;
  const windows=[[0,n],[0,3],[n-3,n],[3*Math.floor(n/11),3*Math.floor(n/4)]];
  for(const corners of [false,true])for(const [start,end] of windows){
    const s={count:n,groups,corners};
    hits.fill(0);
    for(const [k,mask] of Q.surfaceMasks.entries()){
      calls.length=0;
      if(!start&&end===n)Q.submit(s,null,{},k);
      else if(!start||end===n)Q.submit({...s,site:{ranges:[start,end]}},[],{},k);
      else Q.drawSpan(s,start,end,k);
      for(const [a,b,indexed] of calls){
        assert(indexed===corners&&a>=start&&a<b&&b<=end&&a%3===0&&b%3===0,label+' 区间 '+[a,b]);
        for(let j=a;j<b;j+=3)if((mask>>>(m[j]&31))&1)hits[j/3]++;
      }
    }
    for(let j=start;j<end;j+=3)if(hits[j/3]!==1)assert.fail(label+' 面 '+j/3+' 命中 '+hits[j/3]);
    checked+=(end-start)/3;
  }
  if(!synthetic)return;
  // 强制走合并顶点后的索引，确认透明索引追加在实体角点之后。
  assert(packed,'合成网格没有进入角点合并路径');
  const {order,vertices}=packed,base=vertices.length/11*9;
  for(let i=0;i<order.length;i++)assert.equal(vertices[base+order[i]],m[i<n?i:indices[i-n]]);
  for(const corners of [false,true])for(const submerged of [false,true]){
    const crystal={submerged,water:{}},s={count:n,corners,groups,globeRanges:info.globeRanges};
    const [a,b]=mesh.globeLayers[submerged?'wet':'dry'][0],end=b===-1?n:b;
    calls.length=0;
    assert(Q.globeDraw(s,{crystal},{},true));
    const actual=calls.flatMap(([start,stop])=>Array.from(indices.subarray(start-(corners?n:0),stop-(corners?n:0))));
    assert.deepEqual(actual,Array.from(indices).filter(i=>i>=a&&i<end));
    for(let k=0;k<4;k++){
      calls.length=0;assert(Q.globeDraw(s,{crystal},{},false,null,k));
      const drawn=calls.slice();
      calls.length=0;Q.drawSpan(s,a,end,k);
      assert.deepEqual(drawn,calls,'水晶球区间 '+names[k]);
    }
  }
}

// 长连续面与交错的短面同时覆盖；拾取号取普通、列车和可穿透值。
const sample=new G.Mesh();
sample.apron=true;
function append(m,pk,count){
  const code=32*pk+m;
  assert.equal((Math.fround(code+.5)>>>0)&31,m);
  for(let n=0;n<count;n++){
    sample.p.push(0,0,0,1,0,0,0,1,0);sample.n.push(0,0,1,0,0,1,0,0,1);
    sample.c.push(1,1,1,1,1,1,1,1,1);sample.w.push(0,0,0);sample.m.push(code,code,code);
  }
}
for(let m=0;m<32;m++)for(const pk of [0,8131,8147,G.PICK_THROUGH])append(m,pk,pk===0?80:4);
for(let i=0;i<128;i++)append(i%32,0,1);
sample.globeLayers={dry:[[3,sample.m.length-6]],wet:[[3*Math.floor(sample.m.length/9),-1]]};
verify(sample,'synthetic',true);
const actor={mixed:true,P:new Float32Array(32*9),I:Uint16Array.from({length:32*3},(_,i)=>i),
  M:Array.from({length:32},(_,i)=>32*8131+i)};
const shape=Q.actorShape(actor);
assert.equal(shape.presence,15);assert.equal(shape.glass,6);
assert.equal(Q.actorShape({...actor,I:Uint16Array.of(0,1,2,2,3,4)}),null,'跨材质共享顶点未回退');
for(const [m,k] of expected){
  const single=Q.actorShape({...actor,I:Uint16Array.of(0,1,2),M:[32*8131+m]});
  assert.equal(single.presence,1<<k);
  const s={actors:[{shape:single,type:5125,offset:single.count*4}]};
  for(let band=0;band<4;band++){
    calls.length=0;Q.actors(s,false,{},band);
    assert.deepEqual(calls,band===k?[[0,3,true]]:[],'角色批次 '+m);
  }
  calls.length=0;Q.actors(s,true,{});
  assert.deepEqual(calls,m===M.glass||m===M.lake?[[3,6,true]]:[],'角色透明批次 '+m);
}
// 一盆蓄水，其余花盆保留普通种床，覆盖水面的局部坐标和原有花瓣、叶脉。
verify(P.FORT.build({season,snow,deco:[],furn:econ.layout,livePots:false,pots:[{pool:true,wet:true}],eco:{tree:1}}),'castle');
// 冬季泉岩与枝根的苔皮会让位给积雪。
assert.equal(tags.has(-993),!snow,'泉岸苔皮与雪季不符');
for(const tag of [-995,-994,-992,'garden'+M.flat,'garden'+M.leaf,'garden'+M.water])
  assert(tags.has(tag),'缺少主岛检查样本 '+tag);
for(const st of P.TIDEWAY.stops){
  verify(P.TIDESTOP.mesh(st.key,{side:st.side,height:st.height,season,snow}),st.key);
  assert(stations.has(st.key),'未实测站台磨痕 '+st.key);
}
assert(stations.size>0);
console.log('surface groups OK',season,'materials='+expected.size,'stations='+stations.size,'faces='+faces,'rangeChecks='+checked);
