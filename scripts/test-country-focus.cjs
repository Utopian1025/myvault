// 测量收手最后一段的取景衔接。替代时钟和背包，只调用正式的植株定位、转向、拿起与放下逻辑。
// 地图和实物拾取另用 test-country-traverse.cjs <目录> summer day ripe 验证。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {P,context}=require('./isolated-castle.cjs')();
require('./load-landscapes.cjs')(context);
const src=fs.readFileSync(path.join(__dirname,'../renderer/js/island.js'),'utf8');
const read=name=>{
  const a=src.indexOf('  function '+name+'('),b=src.indexOf('\n  }',a);
  assert(a>=0&&b>a,name+' 函数缺失');
  return src.slice(a,b+4);
};
let t=1,state,bag={},count=0,total=0,free=0,max=0,late=0,peakTurn=0;
const ctx=vm.createContext({PP:P,fp:null,season:()=>'summer',destId:()=>'garden',E:()=>bag,eyeAbove:()=>5.74,normalEye:()=>5.74,
  fpRange:()=>false,g3:P.g3,U:P.U,performance:{now:()=>t}});
vm.runInContext(src.match(/const liftEase=[^;]+;/)[0],ctx);
P.ui={toast(){}};
P.COUNTRY={state:()=>state,action:()=>({verb:'pick',tool:'harvest',ms:state.crop==='sunflower'?2630:2390,text:'收获'}),
  perform(){state=null;count++;return true;}};
const q=vm.runInContext(['countryFrame','countryView','countryUse','countryStep','putBackHarvest'].map(read).join('\n')+
  '\n;({countryFrame,countryView,countryUse,countryStep})',ctx);
for(const crop of ['corn','sunflower'])for(const site of P.COUNTRY3D.sites('garden').filter(s=>s.kind==='plot')){
  for(const d of [-1,1])for(const mode of ['bare','turn','walk','third','late']){
    state={crop,stage:3};t=1;
    const f=ctx.fp={q:{u:site.u,v:site.v+d*1.86,z:.75},camD:mode==='third'?5:0,p:{},keys:new Set()};
    const start=q.countryView(site),end=q.countryView(site,true),before=count;
    Object.assign(f,start);
    const hit={site,id:'garden',pk:site.pk};
    q.countryUse(hit);const job=f.work;q.countryUse(hit);
    assert.equal(f.work,job);assert.equal(!!job.pickBed,mode!=='third');
    let last;
    for(let j=0;j<=100;j++){
      t=1+job.dur*j/100;f.last=t;
      if(j===95&&mode==='late')f.yaw+=.008;
      if(j===53&&mode==='turn')f.yaw+=.167;
      if(j===52&&mode==='walk')f.q.u+=.155;
      q.countryStep();
      if(j===52&&mode==='walk'){
        assert(!f.work&&count===before&&state.stage===3,'采收到一半离开时未放回');
        break;
      }
      if(mode!=='bare'&&mode!=='late'||j<70)continue;
      const cam={yaw:f.yaw,pitch:f.pitch,fov:1.524};
      if(f.work)q.countryFrame(cam,{gaze:true},1.72);
      if(mode==='late'&&j===95){
        assert(f.work.manualEnd);
        const slip=Math.hypot(cam.yaw-last.yaw-.008,cam.pitch-last.pitch);
        peakTurn=Math.max(peakTurn,slip);assert(slip<.00001);
      }
      if(last)max=Math.max(max,Math.hypot(last.pitch-cam.pitch,last.yaw-cam.yaw));
      last=cam;
    }
    assert(!f.work&&count===before+(mode==='walk'?0:1));
    if(mode==='bare'){
      assert(Math.abs(end.pitch-f.pitch)<1e-8&&Math.abs(end.yaw-f.yaw)<1e-8);total++;
    }else if(mode==='late'){
      assert(job.manualEnd&&!job.pickBed);late++;
    }else{
      assert.equal(f.pitch,start.pitch);assert.equal(f.yaw,start.yaw+(mode==='turn'?.167:0));free++;
    }
  }
}
assert(max<.086);console.log(JSON.stringify({total,free,late,count,max,peakTurn}));

// 泵与手压机的近距离转身。真实像素读回在 test-country-traverse ... levers，
// 这里替换时间、遮挡、记录和材料，验证等待几帧之间发生变化时不执行旧命令。
P.ui={toast(){}};
Object.assign(ctx,{uiOpen:()=>false,bigMap:null,L:{vw:890,vh:650}});
const spin=vm.runInContext(['countryTarget','faceMill','countryFace','countryGo'].map(read).join('\n')+
  '\n;({countryTarget,faceMill,countryFace,countryGo})',ctx);
let checked=0,peak=0;
for(const [id,kind] of [['garden','pump'],['orchard','press']]){
  const site=P.COUNTRY3D.sites(id).find(s=>s.kind===kind),stand=P.COUNTRY3D.leverStand(site);
  const job={verb:kind,ms:1100,text:kind};
  P.COUNTRY.sites=P.COUNTRY3D.sites;
  P.COUNTRY.byPk=(i,k)=>i===id&&k===site.pk?site:null;
  ctx.destId=()=>id;
  for(const x of [-.112,.112])for(const mode of ['once','turn','move','menu','other','pet','old','late','empty','away','wide']){
    t=1;ctx.bigMap=null;
    ctx.fpPick=()=>mode==='other'?site.pk+1:site.pk;
    P.COUNTRY.action=()=>job;
    const f=ctx.fp={q:{u:stand.u,v:stand.v,z:.75,lv:1},p:{},camD:0,keys:new Set()};
    Object.assign(f,q.countryView(site));
    f.yaw+=mode==='wide'?.211:x;
    if(mode==='away')f.q.v+=.15;
    const h=spin.countryTarget(site.pk);
    q.countryUse(h);
    if(mode==='away'||mode==='wide'){
      assert.equal(f.mapGoal?.site,site);assert(!f.auto&&!f.work);checked++;continue;
    }
    const path=f.auto;
    q.countryUse(h);assert(path&&f.auto===path&&!f.work&&!f.mapGoal);
    for(let i=0;f.auto&&i<45;i++){
      t+=1000/60;
      if(i===1){
        if(mode==='turn')f.pitch+=.042;
        if(mode==='move')f.q.u+=.044;
        if(mode==='menu')ctx.bigMap={};
        if(mode==='pet')f.p={};
        if(mode==='old')bag={};
        if(mode==='late')t+=1200;
        if(mode==='empty')P.COUNTRY.action=()=>({verb:'wait',text:'空了'});
      }
      const before=f.yaw;
      if(spin.faceMill(site,1/60)){
        f.auto=null;spin.countryFace(site,path.fieldAct);
      }
      peak=Math.max(peak,Math.abs(before-f.yaw));
    }
    assert(!f.auto&&!!f.work===(mode==='once'),kind+' '+mode);
    if(f.work){
      const w=f.work;q.countryUse(h);assert(w===f.work&&w.verb===kind&&w.site===site);
    }
    checked++;
  }
}
assert.equal(checked,44);assert(peak<.03);
console.log(JSON.stringify({checked,peak}));
