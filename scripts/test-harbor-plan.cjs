// 旧时温室、驾驶舱、三间侧屋与旧桥。用两次真实收起与展开检查迁移只进行一次。
'use strict';
const fs=require('node:fs'),path=require('node:path'),{runPlaytest}=require('./playtest-browser.cjs');
const out=process.argv[2];
fs.mkdirSync(out,{recursive:true});
runPlaytest(async page=>{
  const rows=await page.evaluate(async()=>{
    if(window.petAPI)throw Error('只可在隔离页运行');
    const P=PP,G=P.G,I=P.isle,S=P.G.save.settings,D=I.fpDebug,e=P.econ.E(),F=P.FORT;
    const rad=Math.PI/180,point=(t,d,u=24,v=24)=>[u+d*Math.cos(t*rad),v+d*Math.sin(t*rad)];
    const cockpit=point(135,15.4);
    Object.assign(S,{mode:'mini',fpKeysHide:true,fpFull:true,fpMouse:false});
    G.save.flags.journalWelcome=1;
    const a=[];
    const close=()=>{S.isle=false;I.sync();if(G.isle||I.fpState())throw Error('未收起');};
    const open=()=>{S.isle=true;I.sync();I.fpStart();D.rebuild();D.tick(1/60);return I.fpState();};
    close();
    const places=[['gate',1,[-.279,-10.674]],['cockpit',3,cockpit],['green',1,point(115,23.5)],
      ['hut6',3,point(180,6.5,...cockpit)],['hut7',3,point(135,6.6,...cockpit)],['hut8',3,point(92,6.5,...cockpit)],
      ['hall',1,[24,40.5]]];
    for(const [id,lv,[u,v]]of places){
      delete e.harborPlan;e.layoutV=10;e.layout=[{f:'rugsq',room:'cockpit',r:0,u:13,v:35}];
      S.fpLast={u,v,lv,z:F.Z[lv],yaw:.37,pitch:0};
      S.worldPoint={rev:1,actor:P.mainPet().d.id,dest:null,...S.fpLast,safe:{...S.fpLast}};
      const f=open(),old=structuredClone(S.worldPoint),at={...f.q};
      const room=q=>id==='gate'?F.precinct(q.u,q.v,q.lv)==='星环亭':F.roomAt(q.u,q.v,q.lv)?.id===id;
      const live=room(at)&&room(old)&&room(old.safe)&&!D.blocked(at.u,at.v,at.z)&&!f.air&&!f.swim;
      const item=e.layout.find(t=>t.room==='cockpit');
      if(!e.harborPlan||item?.u!==24||item?.v!==40.5)throw Error('家具错位 '+id);
      close();
      const next=open(),again={...next.q};
      const stable=room(again)&&Math.hypot(at.u-again.u,at.v-again.v,at.z-again.z)<.08;
      a.push({id,live,stable,old,at,again});close();
    }
    const g={u:-.279,v:-10.674,z:0,lv:1};
    for(const q of [{dest:'farm',swim:false},{dest:null,swim:true}]){
      delete e.harborPlan;
      const old=S.worldPoint={rev:1,...g,...q,safe:{...g}};
      S.fpLast={...g};S.isle=true;I.sync();
      const live=old.u===g.u&&old.v===g.v&&S.fpLast.u>50;
      a.push({id:q.dest||'swim',live,stable:q.dest?old.safe.u===g.u:old.safe.u>50});
      close();
    }
    return a;
  });
  fs.writeFileSync(path.join(out,'points.json'),JSON.stringify(rows,null,2));
  const bad=rows.filter(r=>!r.live||!r.stable);
  if(bad.length)throw Error('旧档复位异常 '+bad.map(row=>row.id));
  return {cases:rows.length};
},{async setup(page){await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});}}).catch(e=>{console.error(e);process.exitCode=1;});
