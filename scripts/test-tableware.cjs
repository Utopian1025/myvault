// 用真实同体模型和餐具，检查动作用到的世界握点、分量、菜色与双视角提交。
// node scripts/test-tableware.cjs [--all]
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {P,pet,make,pair,draw,near}=require('./inspect-traveler.cjs')();
const src=path.resolve(__dirname,'../renderer/js'),all=process.argv.includes('--all');
const catalog=fs.readFileSync(path.join(src,'life.js'),'utf8');
const kinds=[...catalog.matchAll(/\bdish\('([a-z0-9_]+)'/g)].map(m=>'d_'+m[1]).concat('pickle');
let record,largest=0,frames=0;
const original=P.TABLEWARE;
P.TABLEWARE=api=>{
  const draw=original(api);
  return options=>{
    record={items:[],hands:[]};const {grip,emit}=options;
    return draw({...options,emit(g,f){
      assert(g.P.length&&g.P.length===g.N.length&&g.P.length===g.C.length);
      assert(g.P.every(Number.isFinite)&&g.N.every(Number.isFinite)&&g.C.every(Number.isFinite));
      assert(g.I.length%3===0&&g.I.every(i=>3*i<g.P.length));record.items.push({g,f});emit(g,f);
    },grip(d,v,...args){
      assert(v.every(Number.isFinite)&&args.every(Number.isFinite));record.hands.push({d,v});grip(d,v,...args);
    }});
  };
};
P.TABLEWARE.beaker=original.beaker;
const colors=new Set(),count=d=>d.items.reduce((a,q)=>a+q.g.I.length/3,0);
let maxGrip=0,paired=0;
function frame(id,kind,time,{half=false,jar,sp='cat',compare=false}={}){
  const fp={p:pet(sp),hearth:{dish:id,meal:true,jar,half,pickled:id==='pickle',
    kind:id==='pickle'?'taste':'dine',state:kind,t:time+2,time,contact:time>=.891}};
  record=null;
  const a=make(fp,{t:time+2});
  const q=compare?pair(a):draw(a,false);
  frames++;if(compare)paired++;
  assert(record&&count(record)>0,'没有餐具 '+id);
  assert.equal(a.objects.length,record.items.length,id+' 送显器具数量');
  for(const [i,item] of record.items.entries()){
    const held=a.objects[i];
    assert.equal(item.g,held.shape,id+' 餐具装配错误');
    assert.equal(held.transform,item.f,id+' 餐具移动未跟随手腕');
  }
  assert.deepEqual(record.hands.map(k=>k.d),[-1,1],id+' 左右双手');
  assert(a.actualGrips?.every(Boolean),id+' 世界握点缺失');
  for(const [i,v] of a.actualGrips.entries()){
    const miss=near(v,a.frame.fore[i]);
    maxGrip=Math.max(maxGrip,miss);
    assert(miss<.004,id+' '+sp+' '+kind+' '+time+' 餐具离手 '+miss);
  }
  assert(count(record)<10000,id+' 餐具细节失控 '+count(record));
  assert(q.tris>count(record),id+' 缺少人物');
  largest=Math.max(largest,count(record));
  return record;
}
function sample(list){
  let sig=5381;
  for(const {g} of list){
    for(const arr of [g.P,g.C])for(const a of arr)sig=(Math.imul(sig,33)+Math.round(a*255))|0;
  }
  return sig;
}
const hands=Object.keys(P.SPECIES).filter(k=>P.SPR.PAL[k]&&P.SPECIES[k].coats?.length);
const report={};
for(const id of kinds){
  const full=frame(id,'plate',1),half=id==='pickle'?null:frame(id,'plate',.8,{half:true});
  const empty=frame(id,'empty',.55);
  assert(count(full)>count(empty),id);
  const key=sample(full.items);
  assert(!colors.has(key),'菜色和前一份相同 '+id);colors.add(key);
  if(half)assert.notEqual(key,sample(half.items),'半份和整份应该有可见差异 '+id);
  report[id]=[count(full),half&&count(half),count(empty)];
  for(const t of [.183,.357,.472,.622,.877,.891,1.342])frame(id,'bite',t);
  frame(id,'bite',.683,{compare:true});
}
if(all){
  for(const [j,sp] of hands.entries()){
    const id=kinds[j%kinds.length];
    for(const time of [0,.319,.361,.72,.892,1.133,1.45])frame(id,'bite',time,{sp,compare:time===.892});
  }
}
for(const jar of ['pack','lift'])for(const time of [0,.235,.73,.891,1.217])frame('pickle','seal',time,{jar});
console.log(JSON.stringify({frames,paired,maxGrip,largest,distinct:colors.size,variants:all?hands.length:1,report},null,2));
