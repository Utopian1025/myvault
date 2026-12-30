// node scripts/test-roam-meal.cjs [out]。真实进食行为和生成器时钟，模拟不同绘制间距。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
let elapsed=0,hero=true,fx=0,hearts=0;
const P={ACTIONS:{},U:{pick:a=>a[0]},G:{isle:true,S:1},LINES:{},
  fpOwns:()=>hero,fx:()=>fx++,hearts:()=>hearts++};
const ctx=vm.createContext({window:{PP:P},console,performance:{now:()=>elapsed}});
for(const n of ['pet','wild']){
  const file=path.resolve(__dirname,'../renderer/js',n+'.js');
  vm.runInContext(fs.readFileSync(file,'utf8'),ctx,{filename:file});
}
const report=[];
function trial(what,controlled,sleeping,hz,cancelAt){
  elapsed=fx=hearts=0;hero=controlled;P.G.isle=hero;
  const state=Object.assign(Object.create(P.Pet.prototype,{sp:{value:{}}}),{
    sleeping,facing:1,x:20,y:20,anim:'idle',action:'fed',fpFood:'biscuit',
    waitT:0,say(){},d:{species:'hedgehog'}
  });
  state.gen=P.ACTIONS.fed.call(state,what);state.step();
  const normal=(what==='both'?4400:3600)+(sleeping?400:0),h=1000/hz;
  const stages=new Set();
  for(let frame=0;frame<2000&&state.gen;frame++){
    elapsed+=h;
    if(cancelAt&&elapsed>=cancelAt){
      state.gen.return();state.gen=state.action=null;
      break;
    }
    state.tickAction(Math.min(.1,h/1000));stages.add(state.anim);
  }
  assert(!state.gen&&state.action==null&&state.fpFood==null&&state.mealUntil==null,'进食结束或取消后未交还');
  assert.equal(state.mouth,'w');assert.equal(state.eyes,'open');
  const woke=!(sleeping&&cancelAt&&(Math.ceil(cancelAt/h)-1)*h<400-.0001);
  assert.equal(fx,woke?1:0);assert(hearts<=1);
  if(!cancelAt){
    assert.equal(hearts,1);assert(stages.has(what==='water'?'drink':'eat'));
    assert.equal(state.anim,'idle');
    if(controlled){
      assert(elapsed>=normal-.0001&&elapsed<normal+h+.0001,'主角进食未跟随实钟 '+[what,hz,normal,elapsed]);
    }else if(hz===3){
      assert(elapsed>normal*3,'桌宠仍使用原来的游戏时钟');
    }
  }
  report.push({what,hero,sleeping,hz,cancelAt,normal,elapsed:+elapsed.toFixed(2)});
}
for(const what of ['food','water','both'])for(const sleeping of [false,true])for(const hz of [2,3,4,5,10,15,30,60,120]){
  for(const t of [null,560,1250,3200])trial(what,true,sleeping,hz,t);
  trial(what,false,sleeping,hz,null);
}
if(process.argv[2]){
  const folder=path.resolve(process.argv[2]);fs.mkdirSync(folder,{recursive:true});
  fs.writeFileSync(path.join(folder,'meal.json'),JSON.stringify(report,null,1));
}
console.log(JSON.stringify({cases:report.length,hero:report.filter(r=>r.hero).length,desktop:report.filter(r=>!r.hero).length}));
