// 用城堡实际体素核对所有自带家具入口，每一处都从大厅去、再由实际落点走回。
// node scripts/test-fixture-walk.cjs <目录> [30,60] [id,id,...] [--diy] [--clear-bench]
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {runPlaytest}=require('./playtest-browser.cjs');
const out=path.resolve(process.argv[2]||'../Desktopia-evidence/B9/main/fixture');
async function runCheck(page){
  fs.mkdirSync(out,{recursive:true});
  const opts={bench:process.argv.includes('--clear-bench'),diy:process.argv.includes('--diy'),fps:(process.argv[3]||'30').split(',').map(Number),only:(process.argv[4]||'').split(',').map(Number).filter(Boolean)};
  const summary=await page.evaluate(o=>{
    window.requestAnimationFrame=()=>0;
    PP.g3.draw=()=>null;
    Object.assign(PP.G.save.settings,{fpMouse:false,fpSpeed:1});
    const I=PP.isle,F=PP.FORT,D=I.fpDebug;
    PP.setView('isle');I.sync();I.fpStart();
    const f=I.fpState();
    const dist=(p,q)=>Math.hypot(p.u-q.u,p.v-q.v);
    const place=q=>{
      Object.assign(f.q,q);f.keys.clear();
      Object.assign(f,{swim:false,under:false,air:false,vz:0,auto:null,crouch:false,crouchT:false,pose:null,
        glide:false,yaw:0,pitch:0,safe:{...q},okUV:[q.u,q.v,q.z],stuckT:0,lastP:null,_cam:null,camZ:q.z});
    };
    const stand=(u,v,lv)=>{
      const g=D.surf(u,v,F.Z[lv]+.8);
      return Math.abs(g.z-F.Z[lv])<.61&&g.lv===lv&&!D.blocked(u,v,g.z)?{u,v,z:g.z,lv}:null;
    };
    const point=(u,v,lv,lim)=>{
      for(let i=0;i<=lim;i++)for(let a=0;a<Math.PI*2;a+=Math.PI/Math.max(1,3*i)){
        const q=stand(u+i*.1*Math.cos(a),v+i*.1*Math.sin(a),lv);
        if(q)return q;
      }
      return null;
    };
    const hall=point(...F.RM.hall.c.slice(0,2),F.RM.hall.lv,20);
    if(!hall)throw Error('缺门厅安全点');
    const layout=PP.FURN.layout(PP.econ.E()),changes=[],unmoved=[],rooms=new Set(),log=[];
    const ids=()=>D.props().filter(p=>!o.only.length||o.only.includes(p.id));
    // 大工作台需要先腾出空间。记录整间，按一次收起、试摆、撤销的顺序检查。
    const saved=layout.map(it=>({...it})),original=JSON.stringify(layout);
    const build=()=>{I.dirty();D.cpu();D.surf(hall.u,hall.v,hall.z+.8);};
    if(o.bench){
      if(!o.diy||o.only.length)throw Error('--clear-bench 需配合 --diy 使用，不能同时选 id');
      for(let j=layout.length-1;j>=0;j--)if(layout[j].room==='workshop'&&layout[j].f!=='vise')layout.splice(j,1);
      if(layout.length>=saved.length||!layout.some(it=>it.f==='vise'))throw Error('工坊样本不全');
      build();
    }
    let scenarios=0;
    let frames=0,walks=0;const rows=[],fail=[];
    function walk(to,hz){
      let blocked=0,ticks=0,jump=0;
      if(!D.go(to.u,to.v,to.lv))return {passed:false,route:false};
      for(;f.auto&&ticks<hz*95;ticks++){
        const old={...f.q};
        D.tick(1/hz);
        if(D.blocked(f.q.u,f.q.v,f.q.z))blocked++;
        jump=Math.max(jump,dist(f.q,old));
      }
      for(let j=0;j<hz*.5;j++)D.tick(1/hz);
      const d=dist(f.q,to),h=Math.abs(f.q.z-to.z);
      frames+=ticks;walks++;
      return {d,h,jump,blocked,ticks,q:{...f.q},passed:!f.auto&&d<=.917&&h<=.66&&!blocked&&jump<1.11&&!f.swim&&!f.air};
    }
    function inspect(pr){
      scenarios++;
      const [u,v,lv]=pr.at,exact=stand(u,v,lv),at=exact||point(u,v,lv,24);
      const row={step:changes.length,id:pr.id,room:pr.room,op:pr.activity||pr.do,at:[u,v,lv],stand:exact||false,nearest:at,runs:[]};
      if(at){
        place(at);const h={k:'prop',pr};
        row.range=D.fpRange(h)||null;
        if(F.RM[pr.room]?.r)row.local=F.fromW?.(F.RM[pr.room],at.u,at.v);
        for(const hz of o.fps){
          place(hall);
          const there=walk(at,hz),reachable=!D.fpRange(h);
          const back=walk(hall,hz);
          row.runs.push({hz,there,reachable,back});
        }
      }
      const passed=!!exact&&!row.range&&row.runs.every(q=>q.there.passed&&q.reachable&&q.back.passed);
      if(!passed)fail.push(pr.id);
      rows.push(row);
    }
    // 先旋转，再按编辑器的半格吸附逐圈试摆。每次只变一件，再走同房间的其他点，保留挪动的累积影响。
    if(o.diy){
      for(let i=0;i<layout.length;i++){
        if(o.only.length&&!o.only.includes(256+i)||o.bench&&layout[i].f!=='vise')continue;
        const it=layout[i],initial={...it},room=it.room||'living';
        const stats={i,item:it.f,attempts:0,ms:0,slowest:0,reasons:{}};
        const tested=new Set();log.push(stats);
        let next=null;
        outer:for(const turn of [1,3,2,0]){
          for(const r of [1.5,1,2,.5,2.5,3,0,3.5,4,4.5,5,5.5,6]){
            for(let a=0;a<16;a++){
              const phi=Math.PI*(a+i*5)/8;
              const u=Math.round((it.u+Math.cos(phi)*r)*2)/2,v=Math.round((it.v+Math.sin(phi)*r)*2)/2;
              if(!turn&&Math.hypot(u-it.u,v-it.v)<.5)continue;
              const q={...it,u,v,r:((it.r||0)+turn)%4};
              const key=[u,v,q.r].join(',');
              if(tested.has(key))continue;
              tested.add(key);
              const t=performance.now(),ok=D.tryLayout(q,i),ms=performance.now()-t;
              stats.attempts++;stats.ms+=ms;stats.slowest=Math.max(stats.slowest,ms);
              if(!ok){
                const why=D.fitReason()||'边界';
                stats.reasons[why]=(stats.reasons[why]||0)+1;continue;
              }
              next=q;break outer;
            }
          }
        }
        // 原房摆满后使用编辑器的搬家入口。迁入后也要逐件查旧屋，不能让遗留的家具找不到。
        if(!next){
          for(const into of ['hall','attic','library','living','dining','store','bedroom','green','kitchen','laundry','cockpit','bath','shed']){
            if(room===into||!F.RM[into]?.c)continue;
            const copy={...it};
            if(D.moveRoom(copy,i,into,false)){next=copy;break;}
          }
        }
        if(JSON.stringify(initial)!==JSON.stringify(it))throw Error('试摆污染原位置 '+i);
        if(!next){unmoved.push(it.f);continue;}
        Object.assign(it,next);
        build();
        const affected=D.props().filter(p=>p.room===room||p.room===next.room);
        changes.push({i,room,initial,next,affected:affected.map(p=>p.id)});
        rooms.add(room);
        if(!affected.find(p=>p.id===256+i))throw Error('缺少移位后的互动点 '+it.f);
        for(const pr of affected)inspect(pr);
      }
      if(!changes.length||(!o.bench&&!o.only.length&&(changes.length<12||rooms.size<6)))throw Error('试摆通过的样本过少 '+changes.length+' '+[...rooms]);
    }
    if(o.bench){
      if(!changes.some(c=>c.initial.f==='vise'))throw Error('工作台未挪动');
      layout.splice(0,layout.length,...saved);
      build();
      if(original!==JSON.stringify(layout))throw Error('工坊还原失败');
    }
    for(const pr of ids())inspect(pr);
    return {hall,frames,walks,count:scenarios,log,unmoved,changed:changes.length,rooms:rooms.size,changes,fail,rows};
  },opts);
  fs.writeFileSync(path.join(out,'walk.json'),JSON.stringify(summary,null,2));
  const {fail,rows,changes,log,...results}=summary;
  console.log({results,fail});
  if(fail.length)throw Error('复核 '+fail.join(',')+' 详见 '+out);
  return results;
}
if(require.main===module)runPlaytest(runCheck,{nativeGPU:false}).catch(e=>{console.error(e);process.exitCode=1;});
