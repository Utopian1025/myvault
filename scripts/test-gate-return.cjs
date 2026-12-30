// node scripts/test-gate-return.cjs out [all|pasture,farm,...] [summer|winter]
// 靠门时不踩旁边的垫石。验证普通走路、地图自动行走、迎面和沿着门框的横向折返。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {runPlaytest}=require('./playtest-browser.cjs');
const [out,subset='pasture,farm,garden,orchard,forest',season='summer']=process.argv.slice(2);
assert(out);fs.mkdirSync(out,{recursive:true});
runPlaytest(async page=>{
  const ids=await page.evaluate(season=>{
    const P=PP,I=P.isle,T=I.fpDebug;
    Object.assign(P.G.save.settings,{fpFull:true,fpSpeed:1,fpHands:true,fpMouse:false,fpDist:0,seasonFix:season,sound:false});
    P.G.save.flags.journalWelcome=1;
    P.season=()=>season;P.setView('isle');I.sync();I.fpStart();T.rebuild();
    const f=I.fpState(),c=document.createElement('canvas'),g=c.getContext('2d');
    c.width=966;c.height=697;
    window.checkGate=async id=>{
      I.travel(id);T.nav();
      if(I.dest()!==id||!await P.ATLAS.warm(id,1).ready)throw Error('门或底图未就绪 '+id);
      const gate=T.portalFrame(id),rows=[],stand=[gate.u,gate.v-2.62],entry=[f.q.u,f.q.v];
      function choose(kind){
        T.mapToggle();T.mapRender(g,c.width,c.height);
        const m=T.mapState(),p=m.stops.find(s=>s.kind===kind);
        if(!p)throw Error('未绘制 '+kind);
        T.mapClick(m.r.X(p.u),m.r.Y(p.v));
        if(T.mapState()||!f.mapGoal?.address?.[kind])throw Error('误触 '+kind);
        return kind==='gate'?stand:[p.u,p.v];
      }
      function walk(tag,hz,to,key){
        const from=[f.q.u,f.q.v],direct=Math.hypot(to[0]-from[0],to[1]-from[1]);
        let ticks=0,air=0,hit=0,swim=0,high=0,pathLength=0,z=f.q.z,turned=0,reverse=0,plan;
        const trace=()=>{
          const u=f.q.u,v=f.q.v;
          T.tick(1/hz);T.doorWalk();ticks++;
          if(!plan&&f.auto)plan=f.auto.pts.map(p=>[p.u,p.v]);
          pathLength+=Math.hypot(f.q.u-u,f.q.v-v);
          // 横穿门前可绕开两边的垫脚石，但不能路刚起步或临近终点时又向后折一脚。
          if(tag==='across'&&direct>7)
            reverse+=Math.max(0,(u-f.q.u)*Math.sign(to[0]-from[0]));
          high=Math.max(high,Math.abs(f.q.z-z));z=f.q.z;
          if(f.air)air++;
          if(T.blocked(f.q.u,f.q.v,f.q.z))hit++;
          if(f.swim)swim++;
          if(key&&(f.auto||f.mapGoal||Math.abs(Math.cos(f.yaw))>.001))turned++;
        };
        if(key){
          f.keys.add(key);
          while(ticks<hz*3&&Math.abs(f.q.v-to[1])>.104)trace();
          f.keys.delete(key);
        }else while((f.mapGoal||f.auto)&&ticks<hz*55)trace();
        for(let i=0;i<8;i++)trace();
        const at=[f.q.u,f.q.v,f.q.z],err=Math.hypot(f.q.u-to[0],f.q.v-to[1]);
        const short=tag!=='out'&&tag!=='back'||id==='pasture';
        const extra=pathLength-direct;
        const aligned=to!==stand||Math.sin(f.yaw)>.98;
        const ok=I.dest()===id&&!f.mapGoal&&!f.auto&&!air&&!hit&&!swim&&!turned&&err<.19&&aligned&&reverse<.025&&
          (!short||extra<Math.max(.3,direct*.49));
        rows.push({tag,hz,from,to,at,ticks,err,air,hit,swim,high,pathLength,direct,extra,turned,reverse,aligned,plan,ok});
      }
      const spot=(tag,hz,u,v)=>{
        if(!T.go(u,v,1))throw Error(id+' 路口不通 '+tag+' '+[u,v]);
        walk(tag,hz,[u,v]);
      };
      walk('entry',60,choose('gate'));
      walk('manual+',60,[gate.u,gate.v-1.29],'f');
      walk('manual-',60,stand,'b');
      for(const hz of id==='pasture'?[24,30,48,50,59,60,72,90,120,144]:[60]){
        walk('out',hz,choose('berth'));
        walk('back',hz,choose('gate'));
      }
      if(['pasture','farm','garden','orchard','forest'].includes(id)){
        // 从门侧前后退半步，沿左侧、右侧走回门前，检查两端在避让带内也能直接起步。
        for(const side of [-1,1]){
          spot('wing',60,gate.u+2.5*side,gate.v-1.31);
          walk('wing-return',60,choose('gate'));
        }
        for(const side of [-1,1,-1])spot('across',60,gate.u+3.83*side,gate.v-.91);
        walk('center',60,choose('gate'));
      }
      return {id,entry,rows};
    };
    return P.DEST.LIST;
  },season);
  const visits=[];
  for(const id of subset==='all'?ids:subset.split(',')){
    visits.push(await page.evaluate(id=>window.checkGate(id),id));
    fs.writeFileSync(path.join(out,'travel.json'),JSON.stringify(visits,null,2));
  }
  const rows=visits.flatMap(v=>v.rows.map(q=>({id:v.id,...q}))),bad=rows.filter(q=>!q.ok);
  if(bad.length)throw Error(bad.length+' 处门侧不通 '+JSON.stringify(bad.slice(0,3)));
  return {gates:visits.length,routes:rows.length,steps:rows.reduce((n,q)=>n+q.ticks,0),
    longestEntry:Math.max(...rows.filter(q=>q.tag==='entry').map(q=>q.pathLength))};
},{setup:page=>page.addInitScript(()=>{window.requestAnimationFrame=()=>0;})})
.catch(error=>{console.error(error);process.exitCode=1;});
