// node scripts/test-tide-stop-controls.cjs [--grid]
// 从岛上自动登车。按停、走到关门一侧、保存后继续。乘客想去的那一层本已敞开时不应再升降。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const P={},ctx=vm.createContext({window:{PP:P}});
for(const name of ['isle3d','airways','tideway','tideStop','tideCar','tideRide']){
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../renderer/js/'+name+'.js'),'utf8'),ctx);
}
const T=P.TIDEWAY,R=P.TIDE_RIDE;
const log={steps:0,checks:0,restored:0,escapes:0,manual:0,resumed:0,grid:0,issues:0,details:[]};
function check(key,run){
  log.checks++;
  try{run();}catch(e){log.issues++;if(log.details.length<8)log.details.push({key,m:e.message});}
}
function save(f){
  const g=R.restore(JSON.parse(JSON.stringify(R.save(f))));
  assert(g&&g.x===f.x&&g.y===f.y&&g.hoist.z===f.hoist.z,'存取错位');
  log.restored++;
  return g;
}
function walk(f,hz,stop,opt={}){
  const {dir,settled,seconds=35}=opt;
  if(dir)f.yaw=dir*Math.PI*.5;
  const move=dir?{forward:1}:{};
  for(let i=0;i<seconds*hz;i++){
    if(stop(f))return;
    if(f.returned)throw Error('提前出站');
    R.step(f,1/hz,move);log.steps++;
    if(settled&&(f.hoist.to!==0||f.hoist.z!==settled))throw Error('同层出口敞开却再次升降');
    if(!R.stand(f,f.x,f.y))throw Error('走出可行范围 '+[f.x,f.y]);
    if(!dir&&!f.intention&&!R.seated(f)&&!stop(f))throw Error('动作中断 '+[f.x,f.y]);
  }
  throw Error('未到达 '+[f.x,f.y]);
}
for(const st of T.stops.filter(v=>!v.flat))for(const hz of [15,30,60])for(const top of [false,true]){
  for(const mode of ['auto','manual','resume','travel','opposite']){
    const key=[st.key,hz,top?'上':'下',mode].join('/');
    check(key,()=>{
      let f=R.start(st);
      if(top){
        walk(f,hz,q=>R.station(q)==='platform');
        R.use(f,'return');
      }
      const dir=top?1:-1;
      walk(f,hz,q=>!q.hoist.to&&q.hoist[top?'topOpen':'bottomOpen']===1);
      R.use(f,'cancel');
      // 乘客退到关闭的层门。相对轿厢中心约一格，未出笼。
      walk(f,hz,q=>(T.LIFT-q.y)*dir>1.04,{dir:-dir,seconds:1});
      f=save(f);
      const opposite=mode==='opposite',up=opposite?!top:top,forward=up?1:-1;
      if(mode==='resume'){
        // 旧快照可能没有记录刚抵达时的停靠状态。显式目的地仍应优先。
        f.hoist.parked=false;
        f=save(f);log.resumed++;
      }
      if(mode==='manual')log.manual++;
      else if(mode==='travel')R.use(f,'travel',up?st.key:f.next.key);
      else R.use(f,up?'return':'use');
      const out=q=>up?q.y>T.BRINK+.146:q.y<9.23;
      walk(f,hz,out,{dir:mode==='manual'?forward:0,settled:opposite?0:f.hoist.z,seconds:opposite?21:5});
      f=save(f);log.escapes++;
      // 真正走过开放的门，再改主意折返，升降机仍可用。
      R.use(f,up?'use':'return');
      walk(f,hz,q=>up?q.y<9.23:q.y>T.BRINK+.146,{seconds:19});
    });
  }
}
if(process.argv.includes('--grid')){
  const xs=[0,.11,.87,.91,1.15,1.18,1.259,1.331,1.37,1.902,1.993,2.11,2.138,2.47,2.9,3.109,
    3.38,3.592,3.896,4.489,4.912,5.63,5.88,6.11,7.297,7.355,7.54,8.375,9.224,9.838,10.211,
    10.842,10.995,11.019,11.26,11.35].flatMap(q=>q?[-q,q]:[q]);
  const ys=[3.89,3.952,3.96,4.312,4.935,5.271,5.392,5.709,5.717,5.718,6.212,6.532,6.928,
    7.046,7.048,7.141,8.181,8.759,8.761,9.049,9.063,9.093,9.16,9.38,9.94,10.32,10.57,
    11.738,12.921,12.935,13.071,13.54];
  // 站台边、细柱两边、行李和凳前、升降舱以及临海平亭各抽样。
  for(const key of ['home','sea']){
    const st=T.stop(key),base=R.start(st,{auto:false});
    for(const x of xs)for(const y of ys){
      const r={...base,x,y};
      for(const action of ['use','return',...(y<=9.94?['bench']:[])]){
        const hoist={z:T.FLOOR,topOpen:st.flat?1:0,bottomOpen:1,to:0,clock:0,parked:true};
        const f={...r,hoist,yaw:x+y};
        if(!R.stand(f,x,y))continue;
        check([key,x,y,action].join('/'),()=>{
          R.use(f,action);
          walk(f,15,q=>action==='return'?q.y>T.BRINK+.004:action==='bench'?q.bench>=0:q.y<2.4,
            {settled:action==='return'?0:T.FLOOR,seconds:24});
          log.grid++;
        });
      }
    }
  }
}
console.log(JSON.stringify(log));
assert.equal(log.issues,0,'站台未能顺利交还给玩家');
