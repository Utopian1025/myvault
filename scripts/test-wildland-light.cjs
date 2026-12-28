// node scripts/test-wildland-light.cjs [输出目录]
// 只验证地方光的连续性、覆盖和七座工坊的净空。人眼舒适度另看实机，不拿数值代替评审。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const env=vm.createContext({window:{},Math,performance,console}),P=require('./load-landscapes.cjs')(env);
const source=path.resolve(__dirname,'../renderer/js/horizons.js');
vm.runInContext(fs.readFileSync(source,'utf8'),env,{filename:source});
const H=P.HORIZON,D=P.DEST,W=P.WILDLANDS;
const ids='forest jungle savanna desert mountain snow antarctic'.split(' ');
const year=['spring','summer','autumn','winter'],weather=[
  [{},0],[{rain:.736,cloud:.826,dark:.401,wind:.393},.855],[{fog:.94,cloud:.69},.366],
  [{snow:.81,cloud:.68,wind:.318},.544],[{cloud:1,gust:.72,rain:1,storm:true,dark:.929},1]
];
const flatten=L=>[...L.top,...L.bot,...L.gnd,...L.sky,...L.sun];
function temporal(id,season){
  const b=H.profile(id);
  let delta=0,shown=0,reads=0,clock=-1,dry,late;
  for(const [fx,dim] of weather){
    let prev;
    // 晨昏逐分钟查，白天、深夜每十分钟取一次。
    for(let m=0;m<1440;m++){
      if(m%10&&Math.abs(m-360)>89&&Math.abs(m-1080)>89)continue;
      const date=new Date(2026,year.indexOf(season)*3+1,16,0,m,0);
      const hour=m/60,phase=hour<5.4||hour>18.7?'night':hour<6.8?'dawn':hour>17.1?'dusk':'day';
      const e={date,season,time:{hour,rise:6,set:18,phase}};
      const L=H.lighting(e,fx,dim,season,id);
      const before=flatten(L),sample=H.airLight(id,L,season,dim);
      assert.deepEqual(before,flatten(L),id+' 不改基础天球');
      const signal=flatten(sample),values=[...signal,...sample.veil,sample.mist];
      assert(values.every(x=>Number.isFinite(x)&&x>=0&&x<1.4),id+' 色值溢出');
      assert(sample.mist>=0&&sample.mist<.012&&sample.veil.every(x=>x>=0&&x<=.65),id+' 校验空气值域');
      if(prev){
        const step=Math.max(...signal.map((x,i)=>Math.abs(x-prev.signal[i])))/(m-prev.m);
        if(step>delta){delta=step;clock=m;}
        if(b.rock)assert.deepEqual(prev.signal,signal,'地下不能随室外昼夜跳色');
      }
      if(!dim&&m===720)dry=signal;
      if(!dim&&m===1320)late=signal;
      if(b.rock&&dry)assert.deepEqual(signal,dry,'地下不能随降雨变色');
      prev={m,signal};reads++;
      if(signal.some((v,i)=>v!==before[i]))shown++;
    }
  }
  assert.equal(shown>0,true,'地方光未接入 '+id);
  if(!b.rock)assert(dry[1]>late[1]+.177,id+' 晴天与夜色需要分开');
  assert(delta<.115,id+' 分钟间色跳 '+delta+' 时间 '+clock);
  return {id,season,delta:+delta.toFixed(4),clock,shown,reads,dry,late};
}
// 用三角面与六个半空间求交。入门、房内正中和工作台的操作点都要有一个完整人体的空间。
function reaches(tri,box){
  let list=tri;
  for(let i=0;i<6&&list.length;i++){
    const axis=i>>1,sign=i%2?1:-1,queue=[];
    let a=list.at(-1),u=sign*(a[axis]-box[i]);
    for(const b of list){
      const v=sign*(b[axis]-box[i]);
      if((u<0)!==(v<0))queue.push(a.map((x,j)=>x+(b[j]-x)*u/(u-v)));
      if(v<0)queue.push(b);
      a=b;u=v;
    }
    list=queue;
  }
  return list.length>0;
}
function chamber(id,snowy){
  const m=new P.g3.Mesh(),at={u:0,v:0};
  W.workshop(m,id,{z0:0,season:snowy?'winter':'spring',snowy},at,D.PK,()=>0);
  const room=W.room(id,0,0,0);
  assert(room.light.length===2&&room.light[0]>.3&&room.light[1]>.5&&room.indirect>0);
  const {p}=m;
  let opening=1e5,blocked=0,example;
  const middle=[-.564,.564,-.116,4.972,.34,8.096];
  for(let i=0;i<p.length;i+=9){
    const X=[p[i],p[i+3],p[i+6]],Y=[p[i+1],p[i+4],p[i+7]],Z=[p[i+2],p[i+5],p[i+8]];
    if(Math.min(...X)>=middle[1]||Math.max(...X)<=middle[0]||
       Math.min(...Y)>=middle[3]||Math.max(...Y)<=middle[2]||Math.max(...Z)<=middle[4])continue;
    const tri=X.map((v,j)=>[v,Y[j],Z[j]]);
    if(reaches(tri,middle)){if(!example)example=tri;blocked++;}
    if(Math.min(...Z)>middle[5])opening=Math.min(opening,Math.min(...Z));
  }
  assert(!blocked,id+' 门中部被挡 '+blocked+' 个面 '+JSON.stringify(example));
  return {id,snowy,blocked,low:opening<1e5?+opening.toFixed(3):null,faces:m.p.length/9};
}
const rooms=ids.flatMap(id=>[false,true].map(f=>chamber(id,f))),bands=ids.flatMap(id=>year.map(s=>temporal(id,s)));
const data={rooms,bands};
const out=process.argv[2];
if(out){fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'air.json'),JSON.stringify(data,null,2));}
console.log({closed:rooms.reduce((s,a)=>s+a.blocked,0),chambers:rooms.length,tests:bands.length,frames:bands.reduce((s,a)=>s+a.reads,0),maxMinuteDelta:Math.max(...bands.map(a=>a.delta))});
