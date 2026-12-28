// node scripts/test-mooring-entry.cjs OUT [all|home,forest,…] [summer|winter]
// 实际地形、体素、导航格与马达。每岛从传送入口开始，城堡从初始位置出发。
// 经正式寻路到栈桥，按步行前进，再次从近处走回。只用隔离临时存档。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const [out,where='all',season='summer']=process.argv.slice(2);
fs.mkdirSync(out,{recursive:true});
const report={season,stations:[],failed:[]};
const opts={nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width:984,height:688},async setup(page){
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;let seed=29977;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);});
  page.setDefaultTimeout(180000);
}};
async function run(page){
  const keys=await page.evaluate(async season=>{
    const P=PP;
    Object.assign(P.G.save.settings,{fpFull:true,fpQ:'fine',fpMouse:false,fpDist:7,fpKeysHide:true,islePix:false,worldHigh:false});
    P.G.save.flags.journalWelcome=1;P.season=()=>season;
    if(!P.g3.init()||!P.JOURNEY.enter(true))throw Error('世界未就绪');
    if(!P.MOORING?.contact)throw Error('缺少栈桥占用');
    await P.AIRWAYS.warm('home');
    return P.AIRWAYS.all.map(x=>x.key);
  },season);
  for(const id of where==='all'?keys:where.split(',')){
    const r=await page.evaluate(id=>{
      const P=PP,I=P.isle,D=I.fpDebug,s=P.AIRWAYS.get(id),b=s.berth;
      if((I.dest()||'home')!==id)I.travel(s.id);
      const f=I.fpState();
      D.rebuild();D.nav();
      const start={...f.q},issues=[];
      const dist=()=>Math.hypot(f.q.u-b.u,f.q.v-b.v);
      const data={id,start,issues,nav:D.navFree(1,b.u,b.v),poles:0,paths:[]};
      if(!data.nav)issues.push('站位不可达');
      for(const x of [-2.178,2.178,s.ensign%2?3.511:-3.511]){
        const u=b.u+(.18*Math.cos(b.out)+x*Math.sin(b.out))/P.AIRWAYS.K;
        const v=b.v+(.18*Math.sin(b.out)-x*Math.cos(b.out))/P.AIRWAYS.K;
        if(D.blocked(u,v,b.z)&&D.bodyHits(u,v,b.z,6))data.poles++;
      }
      if(data.poles!==3)issues.push('岸柱漏挡');
      function walk(){
        const ok=D.go(b.u,b.v,1),target=f.auto?.pts?.at(-1);
        let steps=0,inside=0,near=0,attempt=0;
        if(!ok)issues.push('找不到路');
        while(ok&&f.auto&&steps<3200){
          attempt=Math.max(attempt,f.auto.retry||0);D.tick(1/30);steps++;
          if(dist()<4)near++;
          const q=f.q;
          if(P.MOORING.contact(id,q.u,q.v,q.z,6.5))inside++;
        }
        const row={target,steps,near,attempt,inside,d:dist(),end:{...f.q}};
        data.paths.push(row);
        if(inside||f.auto||dist()>.31||Math.abs(f.q.z-b.z)>.12||f.swim||f.air||D.blocked(f.q.u,f.q.v,f.q.z))issues.push('抵达异常');
        return ok&&!issues.length;
      }
      if(walk()){
        const q={...f.q};
        f.yaw=b.yaw;f.keys.add('f');
        for(let j=0;j<14;j++)D.tick(1/30);
        f.keys.delete('f');
        data.stride=Math.hypot(f.q.u-q.u,f.q.v-q.v);
        if(data.stride<.27||f.swim||f.air)issues.push('落地受阻');
        walk();
      }
      const gl=P.g3.canvas().getContext('webgl2');
      if(gl.isContextLost()||gl.getError())issues.push('显卡异常');
      return data;
    },id);
    report.stations.push(r);if(r.issues.length)report.failed.push(r);
    fs.writeFileSync(path.join(out,'entry.json'),JSON.stringify(report,null,2));
    console.log(id,r.issues,r.stride?.toFixed(3),r.paths.map(x=>[x.steps,x.d.toFixed(3),x.inside]));
  }
  assert(!report.failed.length,JSON.stringify(report.failed.slice(0,2)));
  return {sites:report.stations.length};
}
runPlaytest(run,opts).catch(e=>{console.error(e);process.exitCode=1;});
