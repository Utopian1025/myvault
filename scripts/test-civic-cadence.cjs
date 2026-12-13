// node scripts/test-civic-cadence.cjs 证据目录 [900x600] [3750] [play,third,map] [参考版 metro3d.js]
// 另用 900x600 26000 tour 检查自然帧率下的实走，保留每段记录并单独统计完成路线前的移动帧。
// 固定满岗时段，保留真实 RAF、性能时钟和自适应分辨率。复用项目的场景、驱动和帧间隔采样器。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const browser=require('./playtest-browser.cjs');
const [dir,size='900x600',duration='3750',phases='play,third,map',file]=process.argv.slice(2);
assert(dir,'请指定隔离证据目录');
const source=fs.readFileSync(path.resolve(file||path.join(__dirname,'../renderer/js/metro3d.js')),'utf8');
const original=browser.runPlaytest;
browser.runPlaytest=(run,opts={})=>original(async page=>{
  const probe=await page.evaluate(()=>({
    hour:new Date().getHours(),city:PP.METRO3D.dyn.toString(),
    staff:PP.METRO3D.sites.filter(s=>PP.METRO.staffed(s.pk)).length,
    walkers:PP.METRO3D.people(0,undefined,null).map(p=>p.pk)
  }));
  assert.equal(probe.hour,10);assert.equal(probe.staff,6);assert.equal(probe.walkers.length,4);
  assert(source.replace(/\r\n/g,'\n').includes(probe.city.replace(/\r\n/g,'\n')),'城市参考文件与加载脚本不符');
  fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(path.join(dir,'scenario.json'),JSON.stringify({
    ...probe,source:file||'renderer/js/metro3d.js',size,duration,phases
  },null,2));
  if(phases==='tour')await page.evaluate(()=>{
    const I=PP.isle,D=I.fpDebug,C=PP.METRO3D,original=I.renderBack;
    const targets=[C.sites[0],C.sites[1],C.sites[3],C.sites[2],C.sites[5],C.extras[1],C.sites[4],
      C.spots[1],C.extras[0],C.spots[0],C.spots[2],{id:'home',u:24,v:44.5,yaw:Math.PI/2}];
    const tour=window.civicTour={done:false,moves:[],commands:[],hits:0,swim:0,frames:0};
    let warm,goal;
    I.renderBack=function(...args){
      const r=window.cost,f=I.fpState();
      if(r?.phase==='tour'&&r.rows&&f&&I.dest()==='metro'&&!tour.done){
        warm||=r.rows;
        // 帧采样器先预热再替换采样数组。从正式计时的第一帧开始选目的地，不代推物理。
        if(warm!==r.rows){
          if(D.bodyHits(f.q.u,f.q.v,f.q.z+.09,7.69))tour.hits++;
          if(f.swim)tour.swim++;
          if(!f.auto&&!f.mapGoal){
            if(goal){
              const [u,v]=goal.stand||[goal.u,goal.v];
              tour.moves.push({id:goal.id,n:r.rows.length,d:Math.hypot(u-f.q.u,v-f.q.v),at:{...f.q}});
            }
            goal=targets[tour.moves.length];
            if(!goal)tour.done=true;
            else{
              const start=performance.now();
              D.walkAddress(goal);
              tour.commands.push({id:goal.id,n:r.rows.length,ms:performance.now()-start});
            }
          }
          tour.frames++;
        }
      }
      return original.apply(this,args);
    };
  });
  const result=await run(page);
  if(phases==='tour'){
    const tour=await page.evaluate(()=>window.civicTour);
    const rows=JSON.parse(fs.readFileSync(path.join(dir,'metro.json'),'utf8')).raw.tour.slice(0,tour.frames);
    const delta=rows.slice(1).map((a,i)=>a.start-rows[i].start).sort((a,b)=>a-b);
    const round=n=>Math.round(n*100)/100,p=q=>round(delta[Math.floor(q*(delta.length-1))]);
    tour.motion={fps:round((rows.length-1)*1000/(rows.at(-1).start-rows[0].start)),
      p50:p(.50),p95:p(.95),p99:p(.99),max:p(1),slow:delta.filter(n=>n>52).length,stalls:delta.filter(n=>n>100).length};
    fs.writeFileSync(path.join(dir,'tour.json'),JSON.stringify(tour,null,2));
    assert(tour.done&&tour.moves.length===12&&tour.moves.every(a=>a.d<.79)&&!tour.hits&&!tour.swim,
      '路线未完成或经过障碍 '+JSON.stringify(tour));
    result.tour=tour;
  }
  return result;
},{...opts,async setup(page){
  await opts.setup?.(page);
  await page.addInitScript(()=>{
    const Real=Date,began=Real.now(),zero=+new Real(2026,6,13,10,26);
    window.Date=class extends Real{
      constructor(...args){super(...(args.length?args:[zero+Real.now()-began]));}
      static now(){return zero+Real.now()-began;}
    };
    let seed=713;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  });
  // 只对当前测试页的城市脚本提供对照内容，不覆盖开发工作区。
  if(file)await page.route('**/js/metro3d.js',route=>route.fulfill({contentType:'text/javascript',body:source}));
}});
process.argv.splice(2,Infinity,dir,'metro',size,duration,phases);
require('./test-frame-cost.cjs');
