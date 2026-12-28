// node scripts/test-country-release.cjs
// 同一帧取消、再次点按、手动转向。真实站点和指针命中另见 test-country-soil-live.cjs 的 touch。
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../renderer/js/island.js'),'utf8');
const S={},L={vw:804,vh:792},bag={},step={};
const PP={ui:{toast(){step.toasts++;}},COUNTRY3D:{},COUNTRY:{action:()=>({verb:step.verb,tool:'use',text:'工作',ms:1850})}};
const ctx=vm.createContext({PP,window:{matchMedia:()=>({matches:!!S.still})},performance:{now:()=>step.at},
  U:{clamp:(x,a,b)=>Math.max(a,Math.min(b,x))},S:()=>S,E:()=>bag,L,fpRange:()=>'',destId:()=>step.id,
  g3:{cancelHover(){step.resets++;}},fpDist:()=>S.distance,fpCam1:ray=>({...ray,fov:1.31,third:S.distance})});
function read(fn){
  const pos=src.indexOf('  function '+fn+'('),end=src.indexOf('\n  }',pos);
  assert(pos>0&&end>pos,fn);return src.slice(pos,end+4);
}
const code=['countryFrame','countryShoulder','countryReturn','putBackHarvest','walkingCam','fpCam','countryUse'].map(read).join('\n');
vm.runInContext(src.match(/const liftEase=[^;]+;/)[0]+'\n'+code,ctx);
const record={tests:0,frames:0,reopen:0,manual:0,clean:0,cancel:0,peak:0,steady:0};
function camera(at){
  const f=ctx.fp;
  f.last=step.at=at;
  ctx.countryReturn(at);
  const actor=f._hero={id:step.id,who:f.p.d.species,at:[f.q.u,f.q.v,f.q.z],lookInput:f.pitch,
    frame:{move:{yaw:f.yaw}},eyeWorld:[f.q.u,f.q.v,f.q.z+4.51],gaze:{yaw:f.yaw,pitch:f.pitch}};
  const view=ctx.fpCam();
  assert.equal(view,ctx.fpCam());assert.equal(actor,f._hero);record.frames++;
  return view;
}
function gap(a,b){
  return Math.hypot(a.pitch-b.pitch,Math.atan2(Math.sin(a.yaw-b.yaw),Math.cos(a.yaw-b.yaw)),a.fov-b.fov,
    ((a.pull||0)-(b.pull||0))/Math.max(4,a.third));
}
function equal(a,b){
  const d=gap(a,b);record.steady=Math.max(record.steady,d);
  assert(d<1e-6,'切换一帧偏离 '+d+' '+JSON.stringify([a,b]));
}
const jobs=[
  ['garden','mixLitter','compost',7117,-.583,2.42],
  ['pasture','lineNest','nest',7130,-.562,2.38],
  ['orchard','layStraw','fruit',7120,.171,4.15]
];
function begin(job,d,mode=''){
  const [id,verb,kind,pk,pitch,dy]=job,site={u:11,v:21,pk,kind};
  Object.assign(step,{at:1000,id,verb,toasts:0,resets:0});
  Object.assign(S,{distance:d,reduceMotion:mode==='still',still:mode==='os',worldHigh:mode==='high'});
  const f=ctx.fp={p:{d:{species:'frog'}},q:{u:11,v:21+dy,z:.75},yaw:-Math.PI/2,pitch,camD:d,keys:new Set()};
  const hit={id,site,pk};
  if(mode==='orbit')f.orbit={yaw:-2.4,pitch:-.392};
  const first=camera(step.at-2);
  step.at=1000;ctx.countryUse(hit);
  assert(f.work?.canPutBack);
  record.tests++;
  return {f,first,hit};
}
function clear(){
  const f=ctx.fp;
  f.waitPick={id:3};f.aim={pk:7};
  ctx.putBackHarvest();ctx.putBackHarvest();
  assert(!f.work&&!f.aim&&!f.waitPick&&!f._cam&&!f._hero&&step.toasts===1&&step.resets===1);
  record.cancel++;return f.countryReturn;
}
for(const job of jobs)for(const distance of [0,4.28,7,11]){
  for(const mode of distance?['orbit','high','still','os']:['still','os']){
    const {first}=begin(job,distance,mode),during=camera(1764);
    if(distance)equal(first,during);
    assert(!clear());equal(first,camera(1766));record.clean++;
  }
  for(const t of [.061,.219,.447,.747,.83,.961]){
    for(const again of [0,.001,.341,.779,.976]){
      const {f,first,hit}=begin(job,distance);
      const during=camera(1000+1850*t),h=clear();
      assert(h&&h.k===1&&h.pk===hit.pk);
      let prev=camera(h.at);
      equal(prev,during);
      if(again){
        const now=h.at+h.span*again;
        prev=camera(now);
        ctx.countryUse(hit);
        assert(!f.countryReturn&&f.work?.resume);
        equal(prev,camera(now+.000001));
        equal(first,camera(now+1850));record.reopen++;
      }else{
        let diff=gap(first,prev);
        for(let j=1;j<=42;j++){
          const next=camera(h.at+h.span*j/42+.00001);
          const d=gap(first,next);
          assert(d<=diff+1e-9,'中途折返');
          record.peak=Math.max(record.peak,gap(prev,next));
          prev=next;diff=d;
        }
        assert(!f.countryReturn);equal(first,prev);
      }
    }
  }
  for(const mode of ['manual','change','menu','leave','go','fly','dive','work','turn','zoom']){
    const {f}=begin(job,distance);
    camera(1732);const h=clear();camera(h.at+.21*h.span);
    if(mode==='manual'){
      const yaw=f.yaw+=.296,pitch=f.pitch+=.123;
      for(let i=3;i<=13;i++){
        camera(h.at+i*h.span/10);
        assert.equal(f.pitch,pitch);assert.equal(f.yaw,yaw);
      }
      assert(!f.countryReturn);record.manual++;continue;
    }
    if(mode==='change')f.p={d:{species:'bird'}};
    if(mode==='menu')f.bankAim={};
    if(mode==='leave')step.id='out';
    if(mode==='go')f.auto={};
    if(mode==='fly')f.air=true;
    if(mode==='dive')f.swim=true;
    if(mode==='work')f.work={k:'field'};
    if(mode==='turn')f.orbit={};
    if(mode==='zoom')f.camD=distance?0:4;
    ctx.countryReturn(h.at+h.span*.3);
    assert(!f.countryReturn,mode+' 没有解除');record.clean++;
  }
}
assert(record.peak<.076);console.log(JSON.stringify(record));
