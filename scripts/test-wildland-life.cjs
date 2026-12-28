// 仅在独立建模环境检验状态和几何。逐户真实按键另见 test-wildlands.cjs 的 visit,show。
'use strict';
const vm=require('node:vm'),assert=require('node:assert/strict'),{createHash}=require('node:crypto');
let clock=30000;
const context=vm.createContext({window:{},console,performance:{now:()=>clock}});
const P=require('./load-landscapes.cjs')(context);
const {FIELDWORK:F,WILDLANDS:W,DEST:D,g3}=P;
const work=Object.keys(F.book);
const ids=process.argv[2]&&process.argv[2]!=='all'?process.argv[2].split(','):work;
const samples={forest:['smoke','compost'],jungle:['ferment'],savanna:['cistern'],
  desert:['pottery','cistern','drip'],lake:['stocking','ferment'],beach:['salt','drying'],sea:['drying'],
  mountain:['mill'],snow:['icehouse'],antarctic:['icehouse'],academy:['almanac']};
const rows=[],now=Date.now();
P.CIV={has:()=>true};
P.G={save:{econ:{}}};
P.env={get:()=>({fx:{rain:.51,wind:.43},time:{phase:'day'}})};
for(const id of ids){
  const at=D.landmark(id),z=D.workroom(id).b[2],sites=F.sites(id);
  assert.equal(sites.length,3,id);
  const feet=W.stance(id);
  assert(feet&&W.approach(id,{...at,z})?.atBench,id+' 站在屋子中心只可走近');
  assert.equal(W.approach(id,{...feet,z}),null,id+' 在操作处可以学习');
  const front=W.approach(id,{u:at.u,v:at.v+4,z});
  assert(front.learn&&front.id===id&&!front.atBench&&front.u===feet.u&&front.v===feet.v,id+' 从门外引路到正确位置');
  assert(W.approach(id,{...at,z:z+16})?.learn,id+' 顶上不能学');
  const state={id,max:0,maxLive:0,maxIdle:0,draws:0,cache:0,solutions:0,actions:0};
  function draw(s,{far=false,capture=false,idle=false}={}){
    const m=new g3.Mesh().at(.115,.371,.132).pk(42);
    const save=P.G.save;
    save.econ.fieldwork={[id]:s};
    const before=JSON.stringify(save);
    if(capture)m.capturePet=(ref,positions,normals,code)=>{
      assert(ref.fixed&&positions.length===normals.length,id+' 共享近景格式');
      assert.equal(code,32*D.PK.lmk,id+' 共享近景的拾取号');
      state.cache++;
      return true;
    };
    W.motion(m,id,at,z,D.PK,{player:far?{u:at.u+28,v:at.v}:at,remote:far,insects:true,t:5.18,phase:'day',wind:.466});
    assert.equal(JSON.stringify(save),before,id+' 绘制改动了进度');
    assert.deepEqual([m.ox,m.oy,m.oz,m.pick,m.sway],[.115,.371,.132,42,0],id+' 局部坐标和拾取号未归位');
    assert(m.p.length%9===0&&m.p.length===m.n.length&&m.p.length===m.c.length&&m.p.length===m.m.length*3,id+' 顶点长度');
    for(const k of ['p','n','c','m','w'])assert(m[k].every(Number.isFinite),id+' 非有限值 '+k);
    for(const code of m.m)assert([D.PK.lmk,D.PK.tea,D.PK.station].includes(code>>5),id+' 错误拾取号');
    if(id==='snow'||id==='forest'){
      // 炉火常在。汤锅一直热，茶汽则应在煮好后可见，最后一杯斟完后消失。
      let glow=0,vapour=0,hot=0;
      for(let i=0;i<m.w.length;i+=3){
        const mat=m.m[i]&31;
        if(mat===g3.MAT.glow)glow++;
        if(mat!==g3.MAT.glass||m.w[i]>-997||m.w[i]<-998)continue;
        assert.equal(m.w[i+1],-997,id+' 蒸汽边缘不透明');
        assert.equal(m.w[i+2],-997,id+' 蒸汽边缘不透明');
        if(m.w[i]<-997.01)hot++;
        vapour++;
      }
      const boil=!far&&(id==='forest'||!!(s.a[2]&&s.pours));
      assert.equal(glow>0,!far,id+' 炉膛近远景裁剪错误');
      assert.equal(vapour>0,boil,id+' 热气和实际汤茶量不一致');
      if(boil)assert(hot>0&&vapour<90,id+' 蒸汽的浓度或面数异常');
    }
    const n=m.p.length/9;
    if(idle)state.maxIdle=Math.max(n,state.maxIdle);
    if(capture)state.maxLive=Math.max(n,state.maxLive);
    else state.max=Math.max(n,state.max);
    state.draws++;
    const hash=createHash('sha256');
    for(const k of ['p','c','m'])hash.update(Buffer.from(new Float32Array(m[k]).buffer));
    return hash.digest('hex');
  }
  for(const [i,season]of ['spring','summer','autumn','winter'].entries()){
    const initial=F.make(id,now,season,i/3);
    const start=draw(initial);
    let s=initial;
    for(let count=0;!s.done&&count<40;count++){
      const j=F.guide(id,s);
      const action=F.resolve(sites[j],s,now+count);
      s=action.s;
      draw(s);
    }
    assert(s.done,id+' 按引导没有完成');
    assert.notEqual(draw(s),start,id+' 完成后的工作台与初始没有区别');
    assert.equal(draw(initial),start,id+' 缓存残留');
    draw(s,{capture:true,idle:true});draw(s,{far:true});
    if(id==='snow'){
      let tea=s;
      for(let n=s.pours;n>0;n--){
        tea=F.resolve(sites[2],tea,now+40-n).s;
        assert.equal(tea.pours,n-1,'雪地茶炉少斟或重斟');
        draw(tea);
      }
      assert.equal(tea.pours,0,'最后一杯后茶炉状态');
    }
    state.solutions++;
    if(i!==3)continue;
    for(const key of samples[id]){
      assert(W.label(id,key),id+' '+key+' 入口');
      const before=draw(s);
      const sample=W.observe(id,key);
      assert.equal(sample?.key,key,id+' 没有触发 '+key);
      clock+=999;
      const active=draw(s);
      assert.notEqual(active,before,id+' 没有动作 '+key);
      draw(s,{capture:true});clock+=3400;
      const rested=draw(s);
      draw(s,{capture:true,idle:true});
      clock+=500;
      assert.equal(draw(s),rested,id+' 没有落稳 '+key);
      state.actions++;
    }
  }
  assert(state.max<3900&&state.maxLive<2700,id+' 手艺面数异常');
  if(['desert','savanna','forest','beach','snow','antarctic','academy'].includes(id))assert(state.maxIdle<420,id+' 停手后器物未复用');
  rows.push(state);
}
console.table(rows);
console.log('验证室内动作 '+rows.reduce((n,r)=>n+r.actions,0)+' 项，野外完成态 '+rows.reduce((n,r)=>n+r.solutions,0)+' 组。');
// 模拟暂停、半小时冷却的前后边界、关窗后恢复和换岛。静态数据仍然只提供树根表。
const id='forest',at=D.landmark(id),pk=D.PK.tree,root=[31.43,33.27,'oak',0];
const plot={u:root[0],v:root[1]};
const persisted=now-17283;
context.testNow=now;
vm.runInContext('Date.now=()=>testNow',context);
D.restoreTrees(id,[root]);
function collected(t,remote=false,observer=plot){
  context.testNow=t;
  const m=new g3.Mesh(),save=JSON.stringify(P.G.save);
  const view=remote?{viewer:observer}:{player:observer};
  W.motion(m,id,at,D.workroom(id).b[2],D.PK,{...view,remote,phase:'day',t:3.24,wind:.171,floor:()=>0});
  assert.equal(JSON.stringify(P.G.save),save,'干枝绘制不写入进度');
  return m.m.filter(code=>Math.floor(code/32)===pk).length;
}
const n=collected(now);
assert(n>40&&n<1000,'拾取号应只作用于树旁的几根干枝');
assert.equal(collected(now,true),n,'同一机位跨门不得突然多出干枝');
for(const remote of [false,true]){
  assert.equal(collected(now,remote,{...plot,u:plot.u+7.997}),n);
  assert.equal(collected(now,remote,{...plot,u:plot.u+8.003}),0,'八格外不提交干枝顶点');
}
P.G.save.econ.branchTimes={'forest.0':persisted,'desert.0':persisted-10000000};
assert.equal(collected(now),0);
assert.equal(collected(now),0);
P.G.save=JSON.parse(JSON.stringify(P.G.save));
assert.equal(collected(persisted+1799999),0);
assert.equal(collected(persisted+1799999,true),0);
assert.equal(collected(persisted+1800000),n);
assert.equal(collected(persisted+1800000,true),n);
assert.equal(W.bareTree('desert',0,now),false);
console.log('近树干枝在 1800 秒边界恢复，拾取号对应 '+n+' 个顶点。');
