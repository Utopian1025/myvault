// node scripts/test-castle-batches.cjs
// 纯 CPU。固定钟表、岛屿时间和操作时刻，展开实际提交的索引并逐顶点对照未捕获的建模路径。
// 没有浏览器、显卡、存档或用户输入。记录器只实现 upload、actorBatch.upload 和 actors 用的内存操作。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
require('node:os').setPriority(16);
const {P,context,load}=require('./isolated-castle.cjs')();
const epoch=Date.UTC(2026,4,16,9,42);
context.Date=class extends Date{
  constructor(...args){super(...(args.length?args:[epoch]));}
  static now(){return epoch;}
};
context.console={...console,error(err){throw err;}};
// 在隔离副本多暴露几个闭包引用。建模、裁切、索引、材质、交图和释放仍执行原函数。
function expose(marker,extra){
  return src=>{
    assert.equal(src.split(marker).length,2,'请重审测试入口 '+marker);
    return src.replace(marker,marker+extra+',');
  };
}
load('js/isle3d',expose('PP.g3 = {','probe:{details,cacheBytes:()=>detailBytes,actorShape,actors,setRecorder:r=>{gl=r;ok=true;}}'));
load('js/fort',expose('PP.FORT = {','probe:{drawLights,liftMotion,gateDyn}'));
for(const n of ['globe','doorway','wildlands3d','vellora','metroTerrain','metro3d','brook3d','gateCrown3d','dest3d'])load('js/'+n);
const {g3:G,FORT:F,GLOBE:world,DEST:D}=P;
const {drawLights,liftMotion,gateDyn}=F.probe;
const {details,actorShape,actors}=G.probe;
const {Mesh,MAT:M}=G;
let hour=9.7;
P.env={get:()=>({time:{hour}})};
const stats={frames:0,refused:0,vertices:0,captured:0,transparent:0,stable:0,savedBytes:0,
  switches:0,cuts:0,stops:0,running:0,sites:0,phases:0,full:[],revisions:{}};
let vao,activeBuffers=0;
const bound={},calls=[];
const recorder={
  ARRAY_BUFFER:1,ELEMENT_ARRAY_BUFFER:2,TRIANGLES:3,FLOAT:4,UNSIGNED_SHORT:5,UNSIGNED_INT:6,STATIC_DRAW:7,STREAM_DRAW:8,
  isContextLost:()=>false,
  createVertexArray:()=>({}),deleteVertexArray(a){assert(!a.dead);a.dead=true;},
  createBuffer(){activeBuffers++;return {writes:0};},
  deleteBuffer(b){assert(!b.dead);b.dead=true;activeBuffers--;},
  // 索引绑定属于顶点数组，切换槽位时随它恢复。属性缓冲的绑定则独立于槽位。
  bindVertexArray(a){assert(!a?.dead);vao=a;bound[this.ELEMENT_ARRAY_BUFFER]=a?.indices;},
  bindBuffer(k,b){assert(!b.dead);bound[k]=b;if(k===this.ELEMENT_ARRAY_BUFFER)vao.indices=b;},
  enableVertexAttribArray(){},disableVertexAttribArray(){},vertexAttribPointer(){},
  bufferData(k,data,usage,offset=0,count=data.length-offset){
    const b=bound[k];
    assert(!b.dead&&ArrayBuffer.isView(data));
    b.data=data.slice(offset,offset+count);b.usage=usage;b.writes++;
  },
  drawElements(mode,count,type,offset){assert.equal(mode,this.TRIANGLES);calls.push({vao,count,type,offset});}
};
G.probe.setRecorder(recorder);
const batch=G.actorBatch();
let plane,slots=[];
const transparent=m=>(m&31)===M.lake||(m&31)===M.glass;
const label=t=>{for(const [key,v] of details)if(v===t)return key;return null;};
function checkDraw(glass){
  calls.length=0;
  actors({actors:slots},glass);
  let i=0;
  for(const slot of slots){
    const {indices,count,glass:n}=slot.shape;
    if(glass&&!n)continue;
    const call=calls[i++];
    assert.equal(call.vao,slot.vao);
    assert.equal(call.count,glass?n:count);
    assert.equal(call.type,indices.BYTES_PER_ELEMENT===4?recorder.UNSIGNED_INT:recorder.UNSIGNED_SHORT);
    assert.equal(call.offset,glass?count*indices.BYTES_PER_ELEMENT:0,'透明索引偏移');
  }
  assert.equal(i,calls.length);
}
function submit(raw,records){
  const before=slots.map(s=>({shape:s.shape,pk:s.pk,writes:s.bufs.map(b=>b.writes)}));
  plane=G.upload(raw,plane,true);
  slots=plane.actors||[];
  assert.equal(plane.count,raw.m.length);
  assert.equal(slots.length,records.length);
  for(const [i,r] of records.entries()){
    const slot=slots[i],last=before[i];
    assert(slot.shape===actorShape(r.t),'同一个模板应当使用同一组索引');
    assert.equal(slot.pk,r.pk);
    assert.equal(slot.shape.count,r.t.I.length);
    if(last?.shape===slot.shape&&last.pk===slot.pk&&slot.shape.fixed){
      assert.deepEqual(slot.bufs.map(b=>b.writes),last.writes,'静止部件重复上传');
      stats.stable++;stats.savedBytes+=slot.bufs.reduce((s,b)=>s+b.data.byteLength,0);
    }
    r.data=slot.bufs.map(b=>b.data);
    r.glass=[];
  }
  checkDraw(false);checkDraw(true);
}
const f=Math.fround;
function compare(name,ref,raw,records){
  let cursor=0,local=0;
  const [p,n,c,m,w,index]=plane.bufs.map(b=>b.data);
  const full=[],base=[],rawGlass=plane.transparent?index:null;
  assert.equal(plane.transparent,rawGlass?.length||0);
  const verify=(p,n,c,m,w,j)=>{
    const at=j*3,wanted=cursor*3;
    for(let u=0;u<3;u++){
      if(!Object.is(f(p[at+u]),f(ref.p[wanted+u])))assert.fail(name+' 位置 '+cursor+'/'+u);
      if(!Object.is(f(n[at+u]),f(ref.n[wanted+u])))assert.fail(name+' 法线 '+cursor+'/'+u);
      if(!Object.is(f(c[at+u]),f(ref.c[wanted+u])))assert.fail(name+' 颜色 '+cursor+'/'+u);
    }
    if(m[j]!==ref.m[cursor])assert.fail(name+' 拾取与材质 '+cursor+' '+m[j]+' / '+ref.m[cursor]);
    if(!Object.is(f(w[j]),f(ref.w[cursor])))assert.fail(name+' 风摆或叠片 '+cursor+' '+w[j]+' / '+ref.w[cursor]);
    if(transparent(ref.m[cursor]))full.push(cursor);
    cursor++;
  };
  const primitive=until=>{
    assert(until>=local&&until<=raw.m.length);
    for(;local<until;local++){
      if(transparent(m[local])){
        assert.equal(rawGlass[base.length],local);base.push(cursor);
      }
      verify(p,n,c,m,w,local);
    }
  };
  for(const r of records){
    // 固定件从原流中抽出，先在原调用位置还原，另按真实第二遍 draw 的顺序核对透明面。
    primitive(r.at);
    const [p,n,c,m,w,indices]=r.data,len=r.t.I.length;
    for(let i=0;i<len;i++){
      const j=indices[i];
      if(transparent(m[j])){
        assert.equal(indices[len+r.glass.length],j,'半透明重绘丢失或次序错误');
        r.glass.push(cursor);
      }
      verify(p,n,c,m,w,j);
    }
    assert.equal(indices.length,len+r.glass.length);
    assert.equal(actorShape(r.t).glass,r.glass.length);
    stats.captured+=len;
  }
  primitive(raw.m.length);
  assert.equal(cursor,ref.m.length,name+' 顶点总数');
  assert.equal(rawGlass?.length||0,base.length);
  assert.deepEqual(base.concat(records.flatMap(r=>r.glass)),full,name+' 透明绘制顺序');
  assert.equal(raw._bk,ref._bk,name+' 后续叠片序号');
  for(const k of ['pick','sway','ox','oy','oz'])assert.equal(raw[k],ref[k],name+' 污染网格状态 '+k);
  stats.vertices+=cursor;stats.transparent+=full.length;stats.frames++;
}
function run(name,make,reject=false){
  const ref=make(null),records=[],send=batch.begin();
  let skipped=0;
  const raw=make(function(t,p,n,pk){
    const key=label(t);
    if(reject===true||reject&&reject(key,t,pk)){skipped++;return false;}
    assert(send.call(this,t,p,n,pk),name+' 不兼容的索引模板 '+key);
    records.push({at:this.m.length,t,pk,key});
    if(t.revision!==undefined||t.mixed){
      assert(t.fixed&&key);
      stats.revisions[key]=(stats.revisions[key]||0)+1;
    }
    return true;
  });
  if(reject){assert(skipped,name+' 没有触发拒收');stats.refused++;}
  submit(raw,records);
  compare(name,ref,raw,records);
  const bytes=[...details.values()].reduce((n,t)=>n+t.bytes,0);
  assert.equal(G.probe.cacheBytes(),bytes,'替换模板后旧字节仍然计入缓存');
  assert(details.size===1||bytes<=5*1024**2,'固定件缓存超出预算');
  return {ref,raw,records,part(key){return records.find(r=>r.key===key)?.t;}};
}
function piece(emit,phase){
  return capture=>{
    const m=new Mesh();m.capturePet=capture;
    if(phase!=null)m._bk=phase;
    emit(m);return m;
  };
}
function picks(m){return new Set(m.m.map(k=>k>>5));}
function fixed(frame,key){
  const t=frame.part(key);
  assert(t?.fixed,key+' 未收下固定件');
  return t;
}
function unchanged(a,b){assert(a===b,'相同状态重复建模');}
function replaced(a,b){assert(a!==b,'状态变化后仍然使用了上一份网格');}

// 每个房间的墙上拨片都试一遍。亮度连续变化仍由灯光负责，只有跨过中点时才换网格。
const lampKey='house-lamps',liftKey='hall-elevator',pinKey='travel-pins';
const lamps=(lights,cut,phase)=>piece(m=>drawLights(m,{lights,cut}),phase);
const switches=F.switches(),off=F.ROOMS.map(()=>.5),on=F.ROOMS.map(()=>1);
assert.equal(switches.length,26);
assert(switches.every(Boolean));
const dark=run('全暗',lamps());
const closed=fixed(dark,lampKey);
unchanged(closed,fixed(run('正好在中点',lamps(off)),lampKey));
for(let i=0;i<switches.length;i++){
  const code=F.SW_PK+i;
  assert(picks(dark.ref).has(code),'没有开关 '+i);
  const one=off.slice();one[i]=.5000001;
  const active=fixed(run('开关 '+i,lamps(one)),lampKey);
  replaced(closed,active);
  let moved=0;
  for(let j=0;j<closed.P.length;j++){
    const pk=closed.M[Math.floor(j/9)]>>5;
    if(pk&&active.P[j]!==closed.P[j]){
      assert.equal(pk,code,'拨动了别的房间的开关');moved++;
    }
  }
  assert(moved>0,'拨片位置没有变化 '+i);
  one[i]=.989;
  unchanged(active,fixed(run('未越过中点 '+i,lamps(one)),lampKey));
  stats.switches++;
}
const lit=fixed(run('全亮',lamps(on)),lampKey);
replaced(closed,lit);
assert(lit.M.some(m=>(m&31)===M.glow));
run('拒收灯组',lamps(on),true);
const cuts=[0,1,2,3].map(lv=>({lv,vu:.6,vv:.8}));
for(const r of F.ROOMS)for(const [vu,vv] of [[.6,.8],[-.6,-.8],[.8,-.6],[-.8,.6]])cuts.push({lv:r.lv,focus:r.id,vu,vv});
const visible=new Set(),hidden=new Set();
for(const cut of cuts){
  const r=run('裁去灯组 '+JSON.stringify(cut),lamps(on,cut));
  assert(!r.records.length,'裁切时不应套用全楼灯组');
  const allowed=new Set(F.ROOMS.map((room,i)=>room.lv<=cut.lv&&(!cut.focus||room.id===cut.focus)?i+F.SW_PK:0));
  if(allowed.has(F.nightLamp.room+F.SW_PK))allowed.add(F.nightLamp.id);
  for(const pk of picks(r.ref))if(pk)assert(allowed.has(pk),'裁切后出现楼层外开关');
  if(cut.focus){
    const index=F.ROOMS.findIndex(room=>room.id===cut.focus);
    (picks(r.ref).has(index+F.SW_PK)?visible:hidden).add(cut.focus);
  }
  stats.cuts++;
}
assert.equal(visible.size,F.ROOMS.length,'应至少有一个方向能看到每个房间的开关');
assert.equal(hidden.size,F.ROOMS.length,'剖面转动后开关应与所在墙面一起裁去');
unchanged(lit,fixed(run('退出房间特写',lamps(on)),lampKey));
// 门和轿厢的拾取号分开。到站附近的 0.02 容差只决定能否拾取，不把走动中的轿厢误作固定件。
const {cu,cv,stops,z:height}=F.LIFT;
const elevator=(ride,cut,eye,phase)=>piece(m=>liftMotion(m,cut,ride,eye),phase);
function liftPicks(mesh,lv){return mesh.m.filter(m=>(m>>5)===F.PK.lift+lv).length;}
const gates=run('轿厢在路上',elevator({z:(height[1]+height[2])/2}));
assert.equal(gates.records.length,0,'运行时仍套用固定电梯');
for(const floor of stops){
  const z=height[floor],ride={z,door:floor,open:0};
  const a=run('停靠 '+floor,elevator(ride));
  const shut=fixed(a,liftKey);
  for(const lv of stops){
    const count=liftPicks(a.ref,lv),base=liftPicks(gates.ref,lv);
    assert(base>0&&count>=base);
    assert.equal(count>base,lv===floor,'停靠时轿厢的拾取楼层错误');
  }
  unchanged(shut,fixed(run('仍在原楼层',elevator(ride)),liftKey));
  for(const open of [.0001,.28,.75,.9999]){
    const frame=run('开关电梯门 '+open,elevator({...ride,open}));
    assert(!frame.records.length,'门开到一半不能复用静止模板');
    assert(frame.ref.p.some((v,i)=>v!==a.ref.p[i]));
  }
  const open={...ride,open:1};
  const wide=fixed(run('开门 '+floor,elevator(open)),liftKey);
  replaced(shut,wide);
  unchanged(wide,fixed(run('保持开门',elevator(open)),liftKey));
  run('拒收电梯 '+floor,elevator(open),true);
  for(const delta of [-.024,-.019,.019,.024,.911]){
    const frame=run('运行 '+floor+'/'+delta,elevator({z:z+delta}));
    assert(!frame.records.length);
    assert.equal(liftPicks(frame.ref,floor)>liftPicks(gates.ref,floor),Math.abs(delta)<.02);
    stats.running++;
  }
  for(const cut of [{lv:0},{lv:1},{lv:2},{lv:3},{lv:2,focus:'living'}]){
    const r=run('裁去电梯 '+floor+'/'+cut.lv,elevator(open,cut));
    assert(!r.records.length);
    if(cut.focus||!cut.lv)assert(!r.ref.m.length);
    for(const lv of stops)if(lv>cut.lv)assert.equal(liftPicks(r.ref,lv),0);
    stats.cuts++;
  }
  stats.stops++;
}
for(const [range,z,visible] of [[27,-9,true],[27.1,-9,false],[28,-8,true],[3,-30,true]]){
  const r=run('水下目距 '+range,elevator(undefined,null,[cu,cv+range,z]));
  assert.equal(!!r.ref.m.length,visible);assert.equal(!!r.part(liftKey),visible);
}
// 仅取原 gateState 和拉杆所在的闭包段。时间、存盘通知、抽签和延时由脚本提供。
const script=fs.readFileSync(path.join(__dirname,'../renderer/js/island.js'),'utf8');
const start=script.indexOf('const gs = { open:'),end=script.indexOf('function doorPush(home)',start);
assert(start>0&&end>start,'请重审地球、拉杆与门的状态机边界');
const state=vm.runInContext('(function(PP,S,U,performance,Math,setTimeout,clearTimeout){'+script.slice(start,end)+
  ';return {gs,gateState,leverPull};})',context);
let now=0,timer=null,saves=0;
const S=P.G.save.settings;
P.ui={toast(){}};
P.save={soon(){saves++;}};
const controller=()=>state(P,()=>S,P.U,{now:()=>now},Object.assign(Object.create(Math),{random:()=>.51}),
  (fn,ms)=>(timer={at:now+ms,fn}),t=>{if(t===timer)timer=null;});
const gate=(g,phase)=>piece(m=>gateDyn(m,{gate:g}),phase);
const hasDoor=r=>r.records.some(a=>a.key?.startsWith('oak-door/'));
const entryAngle=Math.atan2(F.GATEI.front[1]-F.GATEI.globe[1],F.GATEI.front[0]-F.GATEI.globe[0]);
const angle=id=>entryAngle-world.GEO[id][1]*Math.PI/180;
assert.deepEqual([...D.LIST].sort(),[...world.gatePins()].sort(),'旅行目的地与球面站点应当一一对应');
assert.deepEqual(Object.keys(world.GEO).filter(k=>!D.LIST.includes(k)).sort(),['cave','meadow','undergrove'],'三处桌面生境应保留坐标但不设图钉');
assert.equal(world.gatePins().length,18);
S.gateSel='unknown';
const c=controller();
for(const ms of [0,34,350,699,700,900]){
  const a=c.gateState(ms);
  assert.equal(a.sel,'forest');assert.equal(a.lever,0,'首次操作前拉杆不得自己落下');
  assert.equal(a.moving,false);assert.equal(a.rot,angle('forest'));
}
let old;
for(const id of D.LIST){
  S.gateSel=id;
  const initial=controller().gateState(4408);
  assert.equal(initial.sel,id);assert.equal(initial.rot,angle(id));
  assert.equal(initial.moving,false);
  const frame=run('停在 '+id,gate(initial));
  const pins=fixed(frame,pinKey);
  if(old)replaced(old,pins);
  old=pins;
  assert(hasDoor(frame));
  const labels=picks(frame.ref);
  for(const k of ['globe','lever','gate'])assert(labels.has(F.PK[k]),'缺少 '+k);
  unchanged(pins,fixed(run('固定经度 '+id,gate(initial)),pinKey));
  stats.sites++;
}
S.gateSel='academy';
let g=c.gateState(1340);
assert(g.moving&&g.rot!==angle(g.sel));
for(let i=0;i<260&&g.moving;i++){
  if([0,18,60].includes(i)){
    const a=run('选择后转动 '+i,gate(g));assert(!a.part(pinKey),'旋转时仍套用固定旗杆');assert(hasDoor(a));
  }
  g=c.gateState(1350+16*i);
}
assert(!g.moving&&g.rot===angle('academy'),'应停到精确经度');
const still=fixed(run('停止转动',gate(g)),pinKey);
for(const lever of [.01,.5,1]){
  const r=run('单独拨杆 '+lever,gate({...g,lever}));
  assert(!r.part(pinKey));assert(hasDoor(r));
}
unchanged(still,fixed(run('松开拨杆',gate(g)),pinKey));
now=7000;c.leverPull();assert.equal(timer.at,9000);
for(const [dt,l] of [[0,0],[175,.5],[350,1],[525,.5],[700,0],[1999,0],[2000,0],[2399,0]]){
  if(dt===2000)timer.fn();
  const s=c.gateState(now+dt);
  assert(s.moving);assert.equal(s.lever,l);
  assert.equal(s.sel==='academy',dt<2000);
  assert(!run('拉杆转盘 '+dt,gate(s)).part(pinKey));
}
assert.equal(saves,1);
for(let i=0;i<260;i++){
  g=c.gateState(9400+i*16);
  if(!g.moving)break;
}
assert(!g.moving&&g.rot===angle(g.sel));
const fixedPins=fixed(run('转盘归位',gate(g)),pinKey);
// 门扇按真实合页旋转。开门时钟和发光门洞不属于停靠模板，跨门观察只能看到转盘。
for(const opening of [true,false]){
  c.gs.opening=opening;c.gs.openT=16000;
  for(const u of [0,.04,.25,.5,.91,1]){
    const a=c.gateState(16000+u*(opening?900:600));
    assert(Math.abs(a.open-(opening?u:1-u))<1e-10);
    const r=run('门扇 '+opening+'/'+u,gate(a));
    assert.equal(hasDoor(r),u===0||u===1,'只复用完全开或关的门');
    unchanged(fixedPins,fixed(r,pinKey));
    const vista=run('门后望向转盘',capture=>F.gateVista(a,capture));
    assert(!hasDoor(vista)&&!picks(vista.ref).has(F.PK.gate));
    unchanged(fixedPins,fixed(vista,pinKey));
  }
}
const morning=run('钟面上午',gate(g));
hour=16.125;
const afternoon=run('钟面下午',gate(g));
assert(morning.raw.p.some((x,i)=>x!==afternoon.raw.p[i]),'复用门扇不应冻结指针');
unchanged(morning.part(pinKey),afternoon.part(pinKey));
run('拒收地球和门',gate(g),true);
// 带入完整一轮叠片序号。比较同相位的复用，再换相位，还要核对最后留给下一件的序号。
for(let phase=0;phase<13;phase++){
  const emit=piece(m=>{
    liftMotion(m,null,{z:height[2],door:2,open:1});
    drawLights(m,{lights:on});
    gateDyn(m,{gate:g});
    m.quad([4,1,3],[5,1,3],[5,2,3],[4,2,3],'#7a9387',M.plank);
  },phase);
  const a=run('输入相位 '+phase,emit),b=run('重复相位 '+phase,emit);
  for(const key of [liftKey,lampKey,pinKey])unchanged(fixed(a,key),fixed(b,key));
  assert.equal(fixed(a,liftKey).phase,phase);
  assert.equal(fixed(a,liftKey).after,fixed(a,lampKey).phase);
  assert.equal(fixed(a,lampKey).after,fixed(a,pinKey).phase);
  assert(hasDoor(a)&&hasDoor(b));
  stats.phases++;
}
// 最后把各动件夹回原有炉火、桌具、遗物和座钟中。两次计算取得相同时间和相同设置。
function scene(name,o={},reject=false){
  const options={t:123.67,lights:off,gate:g,lift:{z:height[1]},...o};
  const r=run('全景 '+name,capturePet=>F.dyn({...options,capturePet}),reject);
  const parts=r.records.filter(a=>[liftKey,lampKey,pinKey].includes(a.key));
  stats.full.push({name,vertices:r.ref.m.length,dynamic:r.raw.m.length,
    cached:parts.reduce((sum,a)=>sum+a.t.I.length,0),keys:parts.map(a=>a.key)});
  return r;
}
const settled=scene('停靠');
const steady=scene('停靠复用',{t:124.21});
for(const key of [liftKey,lampKey,pinKey])unchanged(fixed(settled,key),fixed(steady,key));
scene('全景拒收',{},true);
load('js/coffee3d');
load('js/thermoscope');
const livePots=[null,null,null,null],eye=[25,49.5,6];
for(const thermostat of [-1,0,1,.578]){
  const first=scene('温室 '+thermostat,{thermostat,livePots,eye});
  const later=scene('温室重复 '+thermostat,{thermostat,livePots,eye,t:146.24});
  for(const key of [liftKey,lampKey,pinKey])unchanged(fixed(first,key),fixed(later,key));
  const name='heat-vent-'+thermostat;
  if(Number.isInteger(thermostat)){
    unchanged(fixed(first,name),fixed(later,name));
    assert(actorShape(first.part(name)).glass>0,'缺少可转动的玻璃天窗');
  }else assert(!first.part(name),'摇柄转动时不应套用固定档');
}
// 真正的温控器从冷到暖，半程反向。门扇、时钟与电梯在同一帧里仍会变化。
const gh=P.econ.E().gh={temp:'cool'};
for(const [t,temp,expected] of [[0,'cool',-1],[10,'warm',-1],[358,'warm',0],[706,'warm',1],
  [720,'mild',1],[1068,'cool',.5],[1416,'cool',-.25],[1764,'cool',-1]]){
  gh.temp=temp;
  const thermostat=P.THERMOSCOPE.setting(t);
  assert(Math.abs(thermostat-expected)<1e-10);
  const moving=scene('手轮 '+t,{t:t/1000+54,thermostat,livePots,eye,lights:on,
    rainRack:{rainCape:t<718?'madder':'green',rainBoots:t>500},dipper:t<800,teapot:t<800,
    gate:{...g,open:Math.min(1,t/1764)},lift:{z:height[1]+t/1764*(height[3]-height[1])}});
  assert.equal(moving.records.some(q=>q.key?.startsWith('heat-vent-')),Number.isInteger(thermostat));
}
const actual={t:123.67,lights:on,livePots,thermostat:1,eye,gate:{...g,open:1}};
scene('实装温室与茶具',actual);
for(const key of [lampKey,liftKey,pinKey,'heat-vent-1','oak-door/','globe']){
  scene('单独拒收 '+key,actual,(id,t,pk)=>key==='globe'?!id&&pk===32*F.PK.globe:id?.startsWith(key));
}
const living={incense:true,cooking:true,fire:.38,lights:on,gate:{...g,open:1},lift:{z:height[3],door:3,open:1}};
scene('厨房和香炉',living);
scene('厨房和香炉拒收',living,true);
const rolling=scene('转动和升降',{...living,lift:{z:14.53},gate:{...g,open:.68,lever:.2,rot:.08,moving:true}});
assert(!rolling.part(liftKey)&&!rolling.part(pinKey)&&!hasDoor(rolling));
fixed(rolling,lampKey);
for(const cut of [{lv:0},{lv:1},{lv:2},{lv:3},{lv:1,focus:'store'},{lv:3,focus:'bedroom'}]){
  const r=scene('剖面 '+cut.lv+(cut.focus||''),{...living,cut:{...cut,vu:.6,vv:.8}});
  assert(!r.part(lampKey)&&!r.part(liftKey));
  assert.equal(!!r.part(pinKey),!cut.focus&&cut.lv>0);
  stats.cuts++;
}
// 可选的局部计时。两路保留同一球壳、门扇和角度，后一条用转动中的分支强制重建钉组。
// 只测三件组装及其捕获，不把内存记录器、人为逐顶点检查或漫游游戏循环算进去。
function assembly(reused){
  const board={lights:on},ride={z:height[2],door:2,open:1},gate={...g,moving:!reused};
  return capture=>{
    const m=new Mesh();
    if(reused)m.capturePet=capture;
    liftMotion(m,null,ride);
    drawLights(m,board);
    m.capturePet=capture;
    gateDyn(m,{gate});
    return m;
  };
}
const rebuild=assembly(false),reuse=assembly(true);
const base=run('三件逐面重建',rebuild),hot=run('三件固定复用',reuse);
for(const k of ['p','n','c','m','w'])assert.deepEqual(base.ref[k],hot.ref[k]);
const saved=[liftKey,lampKey,pinKey].reduce((n,key)=>n+fixed(hot,key).I.length,0);
assert.equal(base.raw.m.length-hot.raw.m.length,saved);
stats.assembly={rawBefore:base.raw.m.length,rawAfter:hot.raw.m.length,reusedVertices:saved};
if(process.argv.includes('--cost')){
  const rebuildBatch=G.actorBatch(),reuseBatch=G.actorBatch(),count=8;
  function measure(make,collector){
    const cpu=process.cpuUsage(),t=performance.now();
    let sum=0;
    for(let i=0;i<count;i++)sum+=make(collector.begin()).m.length;
    const dt=performance.now()-t,elapsed=process.cpuUsage(cpu);
    assert.equal(sum,count*(make===reuse?hot.raw.m.length:base.raw.m.length));
    return {wall:dt/count,cpu:(elapsed.user+elapsed.system)/1000/count};
  }
  const before=[],after=[];
  measure(rebuild,rebuildBatch);measure(reuse,reuseBatch);
  for(let i=0;i<7;i++){
    if(i%2===0)before.push(measure(rebuild,rebuildBatch));
    after.push(measure(reuse,reuseBatch));
    if(i%2===1)before.push(measure(rebuild,rebuildBatch));
  }
  const median=values=>values.map(r=>r.wall).sort((a,b)=>a-b)[3];
  stats.buildMs={count,before,after,medianBefore:median(before),medianAfter:median(after)};
}
// 城堡这几组主要是实心铜和木料。额外使用混合拾取号、风摆和两种透明材质验证共用提交路径。
// 前缀透明三角形先画，然后是两个固定批次的透明面，后面还跟着实心面与积雪。
function sample(revision,code=7405){
  return piece(m=>{
    const tri=(q,pk,mt,x)=>q.pk(pk).tri([x,1,0],[x+1,1,0],[x,2,0],'#cf7f46',mt);
    tri(m,100,M.glass,0);
    const group=(key,make,pk)=>{
      if(m.capturePet)G.detail(m,key,make,pk,revision);
      else make(m);
    };
    group('probe-mixed',q=>{
      tri(q,code,M.glow,1);
      q.sway=.181;
      tri(q,3001,M.leaf,2);
      q.sway=0;
      tri(q,code,M.lake,3);
      tri(q,112,M.glass,4);
      q.pk(0).box(5,1,0,6,2,1,'#dbcabb',M.plank,'#fffafa',M.snow);
    },null);
    group('probe-oak',q=>{
      tri(q,1107,M.glass,7);
      q.pk(1107).quad([8,1,0],[9,1,0],[9,2,0],[8,2,0],'#abdcf1',M.metal);
    },1107);
    tri(m,0,M.metal,9);
  },12);
}
const test=fixed(run('高拾取号与透明面',sample(0)),'probe-mixed');
unchanged(test,fixed(run('高拾取号与透明面复用',sample(0)),'probe-mixed'));
assert.equal(test.M.BYTES_PER_ELEMENT,4);
assert.equal(actorShape(test).mat.BYTES_PER_ELEMENT,4);
assert.equal(actorShape(test).glass,6);
assert(test.windingDepth.some(x=>x>0)&&test.windingDepth.some(x=>x<0));
const changed=fixed(run('混合拾取号变动',sample(1,8271)),'probe-mixed');
replaced(test,changed);
run('拒收混合组',sample(1,8271),true);
// 带同一个键变更拾取方式或档位时替换旧模板，静止时不得重新调用建模函数。
let builds=0;
const marker=m=>{builds++;m.pk(2761).tri([0,0,1],[1,0,1],[0,1,1],'#feddac',M.metal);};
const keep=new Mesh();
G.detail(keep,'probe-change',marker,3,0);
G.detail(keep,'probe-change',marker,4,0);
assert.equal(builds,1);
assert.equal(keep.m[3]>>5,4);
G.detail(keep,'probe-change',marker,null,0);
assert.equal(builds,2);
assert.equal(keep.m[6]>>5,2761);
G.detail(keep,'probe-change',marker,null,1);
assert.equal(builds,3);
assert.equal(details.get('probe-change').revision,1);
const seam={...changed,I:new Uint16Array([0,1,2,0,2,3]),M:new Uint32Array([M.glass,M.glass+32])};
assert.equal(actorShape(seam),null,'同一顶点跨拾取面必须退回逐面提交');
// 大组跨过 Uint16 索引上限，末尾透明面仍指向最后一组三角形。
const large=piece(m=>{
  const emit=q=>{
    for(let i=0;i<21846;i++){
      q.pk(i%2?7401:2104).tri([i,0,0],[i+1,1,0],[i,1,1],'#f0a137',i===21845?M.glass:M.flat);
    }
  };
  if(m.capturePet)G.detail(m,'probe-large',emit,null,1);
  else emit(m);
  m.pk(0);
});
const wide=fixed(run('32 位索引',large),'probe-large');
assert.equal(wide.I.BYTES_PER_ELEMENT,4);
assert.equal(actorShape(wide).indices.at(-1),65537);
assert(G.probe.cacheBytes()>=wide.bytes);
batch.begin();
plane=G.upload(new Mesh(),plane,true);
slots=plane.actors||[];
G.release(plane);
assert.equal(slots.length,0);assert.equal(activeBuffers,0,'空批次仍占用缓冲区');
assert(stats.stable&&stats.transparent&&stats.refused);
console.log(JSON.stringify(stats));
