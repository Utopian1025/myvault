// node scripts/test-tide-cadence.cjs
// 隔离时钟与合成画布，只对球内重绘门槛计数。真实显卡耗时另外用 test-tide-live --glass。
'use strict';
const path=require('node:path'),fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
let t=0,frames=0,angle=0;
const ctx={save(){},restore(){},drawImage(){}},canvas={width:320,height:320,getContext:()=>ctx};
const S={reduceMotion:false},P={G:{save:{settings:S}},TIDE_RIDE:{station:f=>f.place},
  WORLD_WINDOW:{angles:()=>({yaw:angle,pitch:0})},TIDE_VIEW:{image:()=>{frames++;return canvas;}}};
const env={window:{PP:P},document:{hidden:false,createElement:()=>({...canvas})},console,performance:{now:()=>t}};
for(const script of ['isle3d','crystal','tideTrip'])vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../renderer/js/'+script+'.js'),'utf8'),env);
const fp={},trip=P.TIDE_TRIP.create({fp:()=>fp}),L={vw:244,vh:244,vx0:0,vy0:0},report={};
for(const [test,rider] of Object.entries({cruise:{moving:true,phase:'run'},seat:{seating:-1},lift:{place:'lift',hoist:{to:-1}},
  step:{speed:4},open:{phase:'open'},close:{phase:'close'},wait:{},rest:{phase:'dwell'},rotate:{},hidden:{moving:true},reduced:{moving:true}})){
  fp.rail={st:{key:'home',id:null},place:'car',phase:'wait',hoist:{},...rider};
  frames=0;S.reduceMotion=test==='reduced';env.document.hidden=test==='hidden';P.CRYSTAL.close();
  for(let i=0;i<120;i++){t+=1000/30;if(test==='rotate')angle+=.008;
    trip.paint(ctx,L,1/30,{ball:true});}
  report[test]=frames;
}
console.log(JSON.stringify(report));
for(const name of ['cruise','seat','lift','step','open','close','rotate'])assert.equal(report[name],120,name);
assert(report.wait<=31&&report.rest<=31&&report.reduced<17&&report.hidden<5);
