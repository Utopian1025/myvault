// node scripts/test-berth-map.cjs out [home,forest,...|all] [30,60] [--pics]
// 双向检查真实的船标、海上车站、回程门图钉和落脚位置。只用地图选点，不用内部前往函数修正。
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {runPlaytest}=require('./playtest-browser.cjs');
const [out,ids='all',hz='30']=process.argv.slice(2);
const pics=process.argv.includes('--pics');
fs.mkdirSync(out,{recursive:true});
const run=async page=>{
  const keys=await page.evaluate(()=>{
    const P=PP,I=P.isle,T=I.fpDebug,S=P.G.save.settings;
    P.G.save.flags.journalWelcome=1;
    Object.assign(S,{fpHands:true,fpKeysHide:true,fpDist:0,fpFull:true,fpSpeed:1,fpMouse:false});
    P.setView('isle');I.sync();I.fpStart();T.rebuild();
    const f=I.fpState(),c=document.createElement('canvas'),g=c.getContext('2d');
    const ink=(w,h)=>{
      c.width=w;c.height=h;
      if(!T.mapState())T.mapToggle();
      T.mapRender(g,w,h);
      return T.mapState();
    };
    window.visit=async(key,rate,pics)=>{
      const id=key==='home'?null:key;
      if(I.dest()!==id)I.travel(id);
      if((I.dest()||null)!==id)throw Error('地点未切换 '+key);
      T.nav();
      const b=P.AIRWAYS.get(id),a=P.ATLAS.warm(id,1),entry={...f.q};
      if(!await a.ready)throw Error('底图未就绪 '+key);
      const rows=[],shots={},bad=[];
      const view=(kind,w,h)=>{
        const m=ink(w,h),p=m.stops.find(s=>s.kind===kind);
        if(!p)throw Error('目录没有 '+key+' '+kind);
        const r=m.r,x=r.X(p.u),y=r.Y(p.v);
        const picked=P.ATLAS.labelAt(r,x,y)||P.ATLAS.nearest(r,m.stops,x,y);
        const inside=x>=r.x&&x<=r.x+r.w&&y>=r.y&&y<=r.y+r.h;
        if(picked?.kind!==p.kind||!inside)bad.push({kind,w,h,pick:picked?.t,x,y,inside});
        if(pics&&kind==='berth')shots[w]=c.toDataURL().split(',')[1];
        return {p,x,y};
      };
      const here=P.TIDEWAY?.stop(id);
      const modes=here?['tide','berth','gate','tide']:['berth','gate'];
      for(const [w,h]of [[410,321],[622,457],[1200,813]]){
        view('berth',w,h);
        if(here)view('tide',w,h);
      }
      for(const kind of modes){
        const {x,y,p}=view(kind,966,697);
        const from={...f.q};
        T.mapClick(x,y);
        const selected=!T.mapState()&&f.mapGoal?.address?.[kind];
        if(T.mapState())T.mapToggle();
        let wet=0,hit=0,air=0,ticks=0,stuck=0,held=0;
        const tick=()=>{T.tick(1/rate);T.doorWalk();};
        while((f.mapGoal||f.auto)&&ticks<rate*78){
          const {u,v}=f.q;tick();ticks++;
          if(f.swim)wet++;
          if(T.blocked(f.q.u,f.q.v,f.q.z))hit++;
          if(f.air)air++;
          held=Math.hypot(u-f.q.u,v-f.q.v)<.0001?held+1:0;
          stuck=Math.max(stuck,held);
        }
        for(let i=0;i<8;i++)tick();
        const q=f.q,goal=T.portalFrame(id);
        const d=kind==='berth'||kind==='tide'?Math.hypot(q.u-p.u,q.v-p.v):Math.hypot(q.u-goal.u+2.62*goal.nx,q.v-goal.v+2.62*goal.ny);
        const facing=kind==='tide'?T.tideTrip.facing():kind==='berth'?P.MOORING.facing(b,f):Math.cos(f.yaw-Math.atan2(goal.v-q.v,goal.u-q.u))>.96;
        const pass=!!selected&&!f.auto&&!f.mapGoal&&facing&&d<1.165&&!wet&&!air&&!hit&&stuck<rate*.86&&q.lv===1&&(I.dest()||null)===id;
        rows.push({kind,from,to:{...q},yaw:f.yaw,ticks,hit,wet,air,stuck,d,facing,selected,pass});
        if(!pass)bad.push(rows.at(-1));
      }
      return {key,rate,entry,rows,bad,shots};
    };
    return ['home',...P.DEST.LIST];
  });
  const rows=[],errors=[];
  for(const rate of hz.split(',').map(Number)){
    for(const k of ids==='all'?keys:ids.split(',')){
      const row=await page.evaluate(({k,rate,pics})=>window.visit(k,rate,pics),{k,rate,pics});
      for(const [size,img]of Object.entries(row.shots))fs.writeFileSync(path.join(out,k+'-'+size+'.png'),Buffer.from(img,'base64'));
      delete row.shots;rows.push(row);
      fs.writeFileSync(path.join(out,'piers.json'),JSON.stringify(rows,null,2));
      if(row.bad.length){console.log(k,JSON.stringify(row.bad));errors.push(k);}
    }
  }
  const walks=rows.flatMap(s=>s.rows);
  if(errors.length)throw Error('泊位导航 '+errors);
  return {islands:rows.length,routes:walks.length,steps:walks.reduce((s,e)=>s+e.ticks,0),furthest:Math.max(...walks.map(e=>e.d))};
};
runPlaytest(run,{async setup(page){await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});}})
.catch(e=>{console.error(e);process.exitCode=1;});
