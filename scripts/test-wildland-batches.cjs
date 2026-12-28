// node scripts/test-wildland-batches.cjs
// 海岸动态提交与单独几何的等价性。比较真正发往显卡的浮点精度与拾取号，
// 包含遮在内侧的面、眼球高光、螯足受力、工作重开和岸线高差。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const env=vm.createContext({window:{},console,performance});
const P=require('./load-landscapes.cjs')(env);
vm.runInContext(fs.readFileSync(path.join(__dirname,'../renderer/js/aqua3d.js'),'utf8'),env);
const {g3:G,DEST:D,AQUA:A,FIELDWORK:F,FIELD_ART:Art}=P;
const batch=G.actorBatch();
const stats={crabs:0,batched:0,fallback:0,frames:0,cords:0,vertices:0};
function actual(useEyes=false){
  const m=new G.Mesh(),record=[],send=batch.begin();
  m.capturePet=function(t,p,n,pk,close=0){
    assert(send.call(this,t,p,n,pk,close),'模板被生产提交路径拒收');
    const color=t.C.slice();
    if(close){
      assert(useEyes&&send.eyelids&&t.eyelids?.length===2,'眼皮提交路径不完整');
      for(const {start,target} of t.eyelids)for(let i=0;i<target.length;i++){
        const a=t.C[start+i];
        color[start+i]=a+(target[i]-a)*close;
      }
    }
    record.push({t,p:p.slice(0,t.P.length),n:n.slice(0,t.P.length),pk,color,close});
    return true;
  };
  if(useEyes)m.capturePet.eyelids=true;
  return {m,record};
}
function compare(expected,item){
  const {t,p,n,pk}=item;
  for(let i=0;i<t.I.length;i++){
    const j=t.I[i],src=i*3;
    for(let u=0;u<3;u++){
      assert.equal(p[j*3+u],Math.fround(expected.p[src+u]),'位置');
      assert.equal(n[j*3+u],Math.fround(expected.n[src+u]),'法线');
      assert.equal((item.color||t.C)[j*3+u],Math.fround(expected.c[src+u]),'颜色');
    }
    assert.equal(pk+t.M[(i/3)|0],expected.m[i],'材质与拾取');
    assert.equal(expected.w[i],t.windingDepth?.[j]??(t.fixed?0:-1),'风摆及叠片深度');
  }
  assert.equal(t.I.length,expected.m.length);
  stats.vertices+=t.I.length;
}
function same(a,b){
  for(const k of ['p','n','c','m','w'])assert.deepEqual(a[k],b[k]);
}
for(const id of ['sea','beach']){
  const walks=D.shoreWalks(id);
  assert(walks.length>0);
  for(const [i,c]of walks.entries()){
    // 相位取最接近真实闭眼的时刻，防止只验证睁眼时的主路径。
    const shut=(1.67-'c'.charCodeAt(0)*.19%1.18)*7;
    for(const pose of [
      {phase:.391},{walking:true,phase:-3.74},{walking:true,phase:7.87},{walking:true,phase:shut},
      {walking:true,phase:1.3,tint:[.976,.894,.917]},{phase:.177,sway:.29}
    ]){
      const frame=actual(),legacy=new G.Mesh();
      const args=['crab',c.u,c.v,D.surfZ(id,c.u,c.v)+.025,c.angle,c.size,{lod:1,grounded:true,...pose}];
      for(const m of [legacy,frame.m])A.put(m.at(.71,-.117,-.83).pk(600+i),...args);
      const fallback=pose.tint||pose.sway!=null||pose.phase===shut;
      if(fallback){
        assert.equal(frame.record.length,0);same(legacy,frame.m);stats.fallback++;
      }else{
        assert.equal(frame.record.length,1);assert.equal(frame.m.m.length,0);
        compare(legacy,frame.record[0]);stats.batched++;
      }
      stats.crabs++;
    }
  }
}
// 让同一只蟹从全开、半合、闭眼再恢复。颜色逐一与未批处理时的展开结果对照。
stats.eyes=0;
for(const id of ['sea','beach'])for(const c of D.shoreWalks(id)){
  let shape;
  for(const phase of [.161,.081,.064,.042,.002,-.079,-.219]){
    const m0=new G.Mesh(),{m,record}=actual(true);
    const pose={lod:1,grounded:true,walking:true,phase:(1.67-'c'.charCodeAt(0)*.19%1.18+phase)*7};
    for(const frame of [m0,m])A.put(frame.pk(812),'crab',c.u,c.v,D.surfZ(id,c.u,c.v)+.025,c.angle,c.size,pose);
    assert.equal(m.m.length,0,'眨眼时不应该回到整只展开');
    assert.equal(record.length,1);
    if(shape)assert.equal(record[0].t,shape,'半闭眼时丢失原模板');
    shape=record[0].t;
    assert.equal(!!record[0].close,Math.abs(phase)<.096);
    compare(m0,record[0]);stats.eyes++;
  }
}
const econ={};P.econ={E:()=>econ};
const seed=F.state('sea'),fixed=new Map();
function take(m,pk,include=true){
  const out=new G.Mesh();
  for(let i=0;i<m.m.length;i++){
    if(((m.m[i]>>5)===pk)!==include)continue;
    for(const k of ['p','n','c'])out[k].push(...m[k].slice(i*3,i*3+3));
    out.m.push(m.m[i]);out.w.push(m.w[i]);
  }
  return out;
}
for(const [height,season]of [[0,'summer'],[.534,'winter'],[0,'autumn']]){
  P.season=()=>season;
  for(const [a,done,day] of [[[0,0,0],0,0],[[1,1,0],0,0],[[1,1,1],1,0],[[1,1,1],1,-1]]){
    econ.fieldwork={sea:{...seed,a,done,day:seed.day+day}};
    for(const player of [{u:24,v:43.5},{u:9.68,v:9.69},{u:47,v:43.5}]){
      const floor=(u,v)=>height+D.surfZ('sea',u,v);
      const frame=actual();
      let legacy=new G.Mesh();
      for(const m of [legacy,frame.m])Art.moving(m,'sea',floor,{t:71.625,player});
      const expected=F.sites('sea').filter(s=>s.i>0&&!F.state('sea').a[s.i]&&Math.hypot(player.u-s.u,player.v-s.v)<=28.6);
      assert.equal(frame.record.length,expected.length,'完成、重开或远近条件错误');
      for(const item of frame.record){
        assert(item.t.fixed);
        const pk=item.pk/32;
        assert(expected.some(s=>s.pk===pk),'渔线不能换到别的站点');
        compare(take(legacy,pk),item);
        legacy=take(legacy,pk,false);
        const key=height+'/'+pk;
        if(fixed.has(key))assert.equal(item.t,fixed.get(key),'相同形状重复建立模板');
        else fixed.set(key,item.t);
        stats.cords++;
      }
      same(legacy,frame.m);
      assert.equal(frame.m.pick,0);
      stats.frames++;
    }
  }
}
// 九类飞鸟。每个原始羽片有自己的深度偏移，翼尖弯曲时还会改变两个面的法线。
const flightShapes=new Set(),links=new Set();
stats.wings=0;
for(const id of ['forest','mountain','beach','jungle','savanna','desert','snow','antarctic','academy']){
  for(let i=0;i<65;i++){
    const frame=actual(),legacy=new G.Mesh(),m=frame.m;
    const t=.73331*i;
    const args=[id,t,i%5,24.56+i%13,19.31+i%9,33+i*.077,1.71+.17471*i,1.111*Math.cos(i*.61)];
    for(const part of [legacy,m]){
      part._bk=i%13;
      P.WILDLANDS.glide(part.at(.137,-.271,.341).pk(137+i),...args);
    }
    assert.equal(frame.record.length,1);
    const bird=frame.record[0];
    compare(legacy,bird);
    assert.equal(m._bk,legacy._bk,'后续物件深度变动');
    assert.equal(m.m.length,0);
    assert.ok(bird.t.P.length<legacy.p.length);
    flightShapes.add(bird.t);links.add(bird.t.I);
    stats.wings++;
  }
  for(const sway of [.57,0]){
    const m=new G.Mesh(),legacy=new G.Mesh();
    m.capturePet=()=>false;
    for(const g of [m,legacy]){
      g.sway=sway;
      P.WILDLANDS.glide(g,id,3.74,2,18,17,40,.33);
    }
    same(legacy,m);
    assert.equal(legacy._bk,m._bk);
  }
}
assert.equal(flightShapes.size,117);
assert.equal(links.size,9);
assert(stats.batched&&stats.fallback&&stats.cords);
console.log(JSON.stringify({passed:true,...stats,shapes:fixed.size}));
