// node scripts/test-gallery-network.cjs out [steps]
// 每对门牌按两个方向独立寻路。报告每个经过的房间，另用 room-atlas 连续步行和 courtyard 按键过门。
'use strict';
const fs=require('node:fs'),path=require('node:path'),{runPlaytest}=require('./playtest-browser.cjs');
const [out,mode,weather]=process.argv.slice(2);
fs.mkdirSync(out,{recursive:true});
runPlaytest(async page=>{
  const data=await page.evaluate(async ({mode,weather})=>{
    const P=PP,I=P.isle,D=I.fpDebug,F=P.FORT,S=P.G.save.settings;
    Object.assign(S,{fpKeysHide:true,fpDist:0,fpSpeed:1,fpFull:true,fpMouse:false});
    if(weather){
      P.season=()=>weather;
      const raw=P.env.get();
      P.env.get=()=>({...raw,season:weather,time:{...raw.time,phase:'day'},fx:{}});
    }
    P.setView('isle');I.sync();I.fpStart();D.rebuild();D.nav();
    const f=I.fpState();f.keys.clear();
    const c=document.createElement('canvas'),g=c.getContext('2d');
    c.width=1100;c.height=767;
    const stops=[];
    const err=(a,b)=>Math.hypot(a.u-b.u,a.v-b.v);
    for(let lv=1;lv<=3;lv++){
      await P.ATLAS.warm(null,lv).ready;
      D.mapToggle();
      const m=D.mapState();m.lv=lv;D.mapRender(g,c.width,c.height);
      for(const p of m.stops){
        const [u,v]=D.homeWalkPoint(m,p);
        if(!D.go(u,v,lv))throw Error('找不到起点 '+p.t);
        const end=f.auto.pts.at(-1);
        f.auto=null;
        const z=D.surf(end.u,end.v,F.Z[lv]+1.37).z;
        if(!isFinite(z)||D.blocked(end.u,end.v,z)||end.lv!==lv||err(end,{u,v})>.1||p.room&&F.roomAt(end.u,end.v,lv)?.id!==p.room)throw Error('落脚错误 '+p.t);
        stops.push({k:p.room||(p.kind||p.t)+'-'+lv,name:p.t,lv,room:p.room,u:end.u,v:end.v,z,tip:[u,v]});
      }
      D.mapToggle();
    }
    const issues=[],pairs=[],cross={};
    for(const start of stops){
      for(const end of stops){
        if(start===end)continue;
        const key=start.k+' → '+end.k;
        Object.assign(f.q,{u:start.u,v:start.v,z:start.z,lv:start.lv});
        Object.assign(f,{safe:{...f.q},air:false,swim:false,under:false,crouch:false,vz:0,auto:null,bankAim:null,mapGoal:null});
        if(!D.go(...end.tip,end.lv)){issues.push({key,reason:'无路线'});continue;}
        let a=start,length=0,stairs=0,visits=[],edge=false,inside={},trace=[];
        for(const b of f.auto.pts){
          if(/^(hall|stair-1) → (临水花廊|看海露台)/.test(key))trace.push([+b.u.toFixed(2),+b.v.toFixed(2)]);
          const L=err(a,b);length+=L;
          if(b.ramp&&!edge)stairs++;
          edge=!!b.ramp;
          const K=Math.max(1,Math.ceil(L/.203));
          if(!edge)for(let j=1;j<=K;j++){
            const t=j/K,r=F.roomAt(a.u+(b.u-a.u)*t,a.v+(b.v-a.v)*t,b.lv);
            if(!r)continue;
            inside[r.id]=(inside[r.id]||0)+L/K;
            if(visits.at(-1)===r.id)continue;
            visits.push(r.id);
          }
          a=b;
        }
        const tail=err(a,end),skip=new Set([start.room,end.room,F.RM[start.room]?.parent,F.RM[end.room]?.parent]);
        const path=visits.filter(i=>!skip.has(i));
        for(const r of path)cross[r]=(cross[r]||0)+1;
        // 只有公共门厅可充当穿行空间，附属小屋与主屋之间仍可走内部连廊。
        const privateRooms=path.filter(r=>r!=='hall');
        for(const id in inside)inside[id]=+inside[id].toFixed(2);
        const rows={key,length:+length.toFixed(3),straight:+err(start,end).toFixed(2),steps:f.auto.pts.length,stairs,path,privateRooms,inside,trace,tail:+tail.toFixed(4)};
        if(mode==='steps'){
          let ticks=0,hits=0,wet=0,largest=0;
          const passed=new Set();
          while(f.auto&&ticks<1500){
            const old={u:f.q.u,v:f.q.v};
            ticks++;D.tick(1/30);
            largest=Math.max(largest,err(old,f.q));
            if(D.blocked(f.q.u,f.q.v,f.q.z))hits++;
            if(f.swim)wet++;
            const r=F.roomAt(f.q.u,f.q.v,f.q.lv);
            if(r&&!skip.has(r.id)&&r.id!=='hall')passed.add(r.id);
          }
          const dist=err(f.q,end);Object.assign(rows,{ticks,hits,wet,dist,largest,passed:[...passed]});
          if(hits||wet||dist>.2||passed.size||f.q.lv!==end.lv||f.auto)
            issues.push({key,reason:'步行',hits,wet,dist,lv:f.q.lv,passed:[...passed]});
        }
        if(a.lv!==end.lv||tail>.17||stairs!==Math.abs(start.lv-end.lv)||privateRooms.length)issues.push({key,reason:'路径',tail,stairs,privateRooms});
        pairs.push(rows);
      }
    }
    return {stops,pairs,issues,cross};
  },{mode,weather});
  fs.writeFileSync(path.join(out,'pairs.json'),JSON.stringify(data,null,2));
  console.log({stops:data.stops.length,pairs:data.pairs.length,issues:data.issues.length,cross:data.cross,example:data.issues.slice(0,2)});
  if(data.issues.length||data.stops.length<41||data.pairs.length!==data.stops.length*(data.stops.length-1))throw Error('路线有异常');
  return {stops:data.stops.length,pairs:data.pairs.length,frames:data.pairs.reduce((s,v)=>s+(v.ticks||0),0)};
},{async setup(page){page.setDefaultTimeout(390000);await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});}}).catch(e=>{console.error(e);process.exitCode=1;});
