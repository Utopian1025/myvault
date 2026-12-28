// 各地风景用相同种子、固定步长。按正式画布顺序看一只伙伴的眼睛会不会全落在另一只的实像素里。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const out=path.resolve(process.argv[2]||'../Desktopia-evidence/B8pixel-herd');
const ids=process.argv[3]?.split(',')||['beach','sea','antarctic','savanna','farm','mountain','meadow','jungle','lake','snow','cave','desert','academy','undergrove','forest'];
const size=Number(process.argv[4])||4, seed=Number(process.argv[5])||831;
// 可选的对照组只替换本地测试页面的脚本，默认验证工作区。不接触安装目录。
const source=process.env.DESKTOPIA_PIXEL_SOURCE;
const width=Number(process.argv[6])||1120;
const hour=Number(process.argv[7]||12),baseline=process.env.PIXEL_BASELINE==='1';
fs.mkdirSync(out,{recursive:true});
const report={seed,size,width,hour,baseline,compare:!!source,samples:0,blocked:0,partial:0,scenes:[]};
const save=()=>fs.writeFileSync(path.join(out,'herd.json'),JSON.stringify(report,null,2));
async function play(page) {
  await page.evaluate(({size,seed,baseline,hour})=>{
    if(window.petAPI||PP.G.isle) throw Error('需要独立桌面测试档');
    const {G,scene:S}=PP;
    PP.ui.closeAll(); PP.setView('band');
    Object.assign(G.save.settings,{size,names:'hover',sceneZ:1.45,weather:'clear',seasonFix:'summer',sound:false,autoQuiet:false,quiet:false});
    const original=PP.env.at;
    PP.env.at=id=>{const v=original(id);return {...v,holiday:null,time:{...v.time,phase:'day',hour,light:1}};};
    S.layout();PP.debug.render();
    let now=performance.now(),epoch=Date.now()-now;
    Date.now=()=>epoch+now;
    Object.defineProperty(performance,'now',{configurable:true,value:()=>now});
    const crowd=window.crowd={};
    crowd.go=id=>{
      let a=seed+id.length;
      Math.random=()=>((a=(Math.imul(a,1664525)+1013904223)>>>0)/4294967296);
      if(S.view()!==id){S.go(id);S.update(.45);}
      if(S.view()!==id||S.inside()||G.isle)throw Error('切景失败 '+id);
      crowd.obs={id,step:0,samples:0,blocked:0,partial:0,soaks:0,submerged:0,maxStreak:0,petCount:0,invalid:0,worst:[],victims:{},bounds:[S.vzone(),S.vdepth(),S.layout().L.v.banks.length]};
      crowd.runs=new Map();crowd.max=0;
    };
    crowd.tick=n=>{
      const obs=crowd.obs;
      for(let i=0;i<n;i++) {
        now+=1000/30;
        // 对照组只关掉这一轮新加的分排逻辑，同一版本、同一场景、同一初始随机种子。
        if(baseline) for(const p of G.pets) p._herdGoal=false;
        PP.debug.update(1/30);
        if (++obs.step%6!==0) continue;
        PP.debug.render();
        const pets=G.pets.filter(p=>p._stamp?.extent&&!p.inDoor&&!p.outing&&!p.inDen&&!p.isleHide&&!p.held)
          .sort((a,b)=>(a.airborne?0:a.y)-(b.airborne?0:b.y));
        const at=p=>{
          const s=G.S*(p.scaleMul||1);
          return {s,x:Math.round(p.x-16*s),y:Math.round(p.y-31*s+p.sinkPx()+(p.wade||0)+(p.sinkOut?p.sinkOut*30*s:0))};
        };
        let misses=0;
        for(let j=0;j<pets.length;j++){
          const p=pets[j],eyes=p._stamp.eyes;
          if(!Number.isFinite(p.x+p.y)||p.target!=null&&!Number.isFinite(p.target))obs.invalid++;
          if(!eyes?.length||p.sleeping||p.sinkOut||p.peek)continue;
          const b=at(p);
          if(p.wade&&p.d.species==='hippo'&&p.anim==='lie') {
            obs.soaks++;
            if(eyes.some(([x,y])=>b.y+(y+.5)*b.s>p.y))obs.submerged++;
          }
          const hidden=eyes.filter(([x,y])=>{
            const X=b.x+(x+.5)*b.s,Y=b.y+(y+.5)*b.s;
            for(let k=j+1;k<pets.length;k++){
              const q=pets[k],v=at(q);
              if(q.sinkOut||(q.wade&&Y>q.y)) continue;
              if(q._stamp.get(Math.floor((X-v.x)/v.s),Math.floor((Y-v.y)/v.s)))return true;
            }
            return false;
          }).length;
          obs.samples++;
          const blocked=hidden===eyes.length;
          const streak=blocked?(crowd.runs.get(p)||0)+1:0;
          crowd.runs.set(p,streak);
          obs.maxStreak=Math.max(obs.maxStreak,streak);
          if(blocked){obs.blocked++; misses++; const id=p.d.species+' '+p.anim; obs.victims[id]=(obs.victims[id]||0)+1;}
          else if(hidden)obs.partial++;
        }
        obs.petCount=Math.max(obs.petCount,pets.length);
        if(misses>crowd.max||obs.step===6) {
          crowd.max=misses;
          obs.worst=pets.map(p=>[p.d.species,Math.round(p.x),Math.round(p.y),p.anim,p.action,p.ecoTask?.spot,
            p.surf?.id,Math.round(p.target||0),p.tLane==null?null:+p.tLane.toFixed(2)]);
        }
      }
      return obs;
    };
  },{size,seed,baseline,hour});
  for(const id of ids){
    await page.evaluate(id=>{crowd.go(id);crowd.tick(30);},id);
    if(process.env.PIXEL_WAIT_TOAST==='1') await page.waitForFunction(()=>!document.querySelector('.toast'),null,{timeout:5000});
    await page.screenshot({path:path.join(out,id+'.png')});
    const row=await page.evaluate(()=>crowd.tick(150));
    for (const k of ['samples','blocked','partial'])report[k]+=row[k];
    report.scenes.push(row);save();
    assert.equal(row.invalid,0);
    assert.equal(row.submerged,0);
  }
  return {samples:report.samples,blocked:report.blocked,partial:report.partial,scenes:report.scenes.map(r=>[r.id,r.petCount,r.samples,r.blocked,r.partial,r.maxStreak])};
}
runPlaytest(play,{viewport:{width,height:Math.min(720,Math.max(380,Math.round(width*.7)))},setup:async page=>{
  if(source)for(const f of ['pet','sprites','beasts']) {
    const script=path.resolve(source,f+'.js');
    if(fs.existsSync(script))await page.route('**/js/'+f+'.js*',r=>r.fulfill({path:script,contentType:'application/javascript'}));
  }
  await page.addInitScript(({seed,hour})=>{
  Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const RealDate=Date,start=performance.now(),fixed=new RealDate(2026,6,8,hour).getTime();
  window.Date=class extends RealDate{
    static now(){return fixed+performance.now()-start;}
    constructor(...args){if(args.length)super(...args);else super(Date.now());}
  };
  const raf=requestAnimationFrame.bind(window);
  window.requestAnimationFrame=fn=>fn.name==='loop'?0:raf(fn);
},{seed,hour});}}).catch(e=>{report.failure=String(e);save();console.error(e);process.exitCode=1;});
