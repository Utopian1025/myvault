// node scripts/test-tide-aisle.cjs out [density]
// 从可站立区域的采样格恢复到乘车和回岸，故意在门、升降笼、座位和停站的交接帧反复改主意。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const window={PP:{}};
for(const key of ['airways','isle3d','tideway','tideStop','tideCar','tideRide']){
  vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../renderer/js/'+key+'.js'),'utf8'),{window},{filename:key});
}
const {TIDEWAY:T,TIDE_RIDE:R,TIDE_CAR:C}=window.PP;
const {hypot,abs,min,max}=Math;
const out=process.argv[2],spacing=Number(process.argv[3]||.373);
const log={floor:0,steps:0,save:0,wrong:0,ceil:0,actions:{},door:0,back:0,invalid:0,failed:[],causes:{}};
fs.mkdirSync(out,{recursive:true});
const note=(why,f,from)=>{
  if(log.failed.length<24)log.failed.push({why,from,last:R.save(f)});
  log.causes[why]=(log.causes[why]||0)+1;
};
const check=(f,hz,input,from)=>{
  const car=R.inside(f),a=R.frame(f),p=T.point(a.base,a.x,a.y,a.z);
  R.step(f,1/hz,input);
  const b=R.frame(f),q=T.point(b.base,b.x,b.y,b.z);
  log.steps++;
  const d=hz*hypot(p.x-q.x,p.y-q.y,(p.z-q.z)/T.K);
  // 乘客可以在列车满速时同方向跑动。先扣除转向架平移与转弯，分别限制脚速和合速度。
  const relative=car&&R.inside(f)?hz*hypot(b.x-a.x,b.y-a.y,(b.z-a.z)/T.K):0;
  if(!R.stand(f,f.x,f.y)||d>16.2||relative>4.751||!Number.isFinite(d)||f.moving&&!R.inside(f)){
    note('不可落脚或瞬移',f,{...from,d,relative,p,q});return false;
  }
  log.ceil=max(log.ceil,d);
  if(log.steps%19===0||f.phase==='close'){
    log.save++;
    if(!R.restore(R.save(f))){
      note('有效状态不能保存',f,from);return false;
    }
  }
  return true;
};
const base=(st,up=false)=>{
  const f=R.start(st,{auto:false});
  if(!up&&!st.flat)Object.assign(f.hoist,{z:T.FLOOR,topOpen:0,bottomOpen:1});
  return f;
};
function cycle(st){
  for(const up of [false,true]){
    const start=base(st,up);
    const a=up?10.55:-2.028,b=up?R.upper(st):12.94,dx=up?spacing*.8:spacing;
    const bound=up?1.18:11.35,dy=up?spacing*1.6:spacing*.91;
    for(let y=a;y<b;y+=dy)for(let x=-bound;x<=bound;x+=dx){
      if(!R.stand(start,x,y))continue;
      const modes=R.station({y})==='platform'?['return','window','bench0','bench1']:['return','window'];
      for(const action of modes){
        const f={...start,x,y,exited:true,hoist:{...start.hoist}};
        const bench=action.startsWith('bench');
        const id=bench?Number(action.at(-1)):log.floor%8;
        const from={st:st.key,action,x,y,up,id};log.floor++;
        R.use(f,bench?'bench':action,id);
        const hz=15;let n=0;
        const done=()=>action==='return'?f.returned||f.y>=T.LIFT-.7&&f.hoist.to===1:(bench?f.bench:f.seat)===id&&f.sit===1;
        while(n++<hz*41&&!done()){
          if(!check(f,hz,{},from))break;
          if(!f.intention&&!R.seated(f))break;
        }
        if(!done())note('任意格回岸或就座',f,from);
        else log.actions[action]=(log.actions[action]||0)+1;
      }
    }
  }
}
function doors(st){
  const start=base(st);
  for(const rate of [15,20,30,60,120])for(const sign of [0,-1,1]){
    for(const x of [0,.728*sign])for(const y of [1.84,1.952,2.016,2.028]){
      for(const timer of [1e-8,.013,.035,.079,.152]){
        const f={...start,x,y,yaw:Math.PI/2,phase:'dwell',timer,hoist:{...start.hoist}};
        const from={st:st.key,rate,x,y,timer,sign};
        for(let i=0;i<rate*1.49;i++){
          if(!check(f,rate,{forward:1,right:sign,run:true},from))break;
        }
        log.door++;
        if(f.phase==='wait'&&f.y>2.028)log.back++;
        else if(f.phase!=='run'||f.y>2.028||f.door!==0)note('关门挤出',f,from);
      }
    }
  }
}
let seed=244607;
const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
const some=a=>a[Math.floor(rand()*a.length)];
function shuffle(st){
  const restore=f=>R.restore(JSON.parse(JSON.stringify(R.save(f))));
  for(let mode=0;mode<58;mode++){
    const f=R.start(st),rate=some([15,24,30,60]),intent=some(['return','window','travel']);
    const seconds=rand()*76;
    for(let i=0;i<seconds*rate&&!f.returned;i++)R.step(f,1/rate);
    if(f.returned)continue;
    const from={mode,seconds,rate,intent,st:st.key,begin:R.save(f)};
    let ticks=0;
    for(let n=0;n<17&&!f.returned;n++){
      const key=some(['cancel','use','travel','reverse','window','swap','return','stand','bench']);
      R.use(f,key,key==='travel'?some(T.stops).key:key==='bench'?some([0,1]):Math.floor(rand()*8));
      const input={forward:some([-1,0,0,1]),right:some([-1,0,0,1]),run:rand()>.5};
      for(let k=0,len=rate*rand()*.731;k<len&&!f.returned;k++)if(!check(f,rate,input,from))break;
      if(!restore(f)){note('改主意后失联',f,from);break;}
    }
    if(f.returned)continue;
    const dest=some(T.stops);
    const before=R.save(f);from.intercept=before;from.dest=dest.key;
    R.use(f,'travel',dest.key);
    while(!f.returned&&ticks++<310*15)if(!check(f,15,{},from))break;
    if(!f.returned||f.st!==dest)note('接管后不能抵达车站',f,from);
    log.wrong++;
  }
}
function corners(st){
  for(const x of [-11.35,-11.131,-11.021,11.021,11.131,11.35])for(const y of [3.89,3.92,3.956])for(const id of [0,1]){
    const f=base(st);Object.assign(f,{x,y,exited:true});
    assert(R.stand(f,x,y));
    R.use(f,'bench',id);
    for(let j=0;j<15*31&&!(f.bench===id&&f.sit===1);j++)if(!check(f,15,{}, {x,y,id}))break;
    if(f.bench!==id||f.sit!==1)note('挡风板边回座',f,{x,y,id});
    log.corners=(log.corners||0)+1;
  }
}
function reject(){
  for(const coast of T.stops.filter(s=>s.flat)){
    const r=R.save(R.start(coast));
    for(const b of [{topOpen:0},{bottomOpen:0},{to:-1},{clock:.62},{z:T.FLOOR+1}]){
      assert(!R.restore({...r,hoist:{...r.hoist,...b}}));log.invalid++;
    }
  }
  const a=R.save(R.start(T.stop('home')));
  const bad=[{st:''},{st:'sky'},{dir:-1},{dir:'1'},{yaw:1e70},{y:-123},{x:20},{sit:1},
    {request:109},{hoist:null},{door:-.01},{goal:'hi'},{time:-1},{phase:'run'},{phase:'dwell'},
    {hoist:{...a.hoist,topOpen:.31}},{hoist:{...a.hoist,topOpen:.31,bottomOpen:.8}},
    {hoist:{...a.hoist,clock:19}},{hoist:{...a.hoist,z:T.FLOOR}},{hoist:{...a.hoist,to:1}}];
  for(const b of bad){assert(!R.restore({...a,...b}),JSON.stringify(b));log.invalid++;}
}
try{
  reject();for(const st of T.stops){doors(st);cycle(st);corners(st);shuffle(st);}
  if(log.failed.length)throw Error('乘降问题 '+JSON.stringify(log.causes));
}finally{
  fs.writeFileSync(path.join(out,'aisle.json'),JSON.stringify(log,null,2));
  console.log({...log,failed:log.failed.length});
}
