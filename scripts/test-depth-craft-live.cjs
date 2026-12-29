// node scripts/test-depth-craft-live.cjs 输出目录 [cat] [meadow,canopy,grotto] [--repeat] [--journal] [--legacy]
// 在工位旁恢复正式存档，通过 E 瞄准不同子物件。实走、取消、回访和第一第三人称是相互独立的断言。
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const [out,who='cat',places='meadow,canopy,grotto']=process.argv.slice(2),dir=path.resolve(out);
const repeat=process.argv.includes('--repeat'),journal=process.argv.includes('--journal'),legacy=process.argv.includes('--legacy');
const report={who,places,repeat,shots:[]},write=()=>fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,null,2));
fs.mkdirSync(dir,{recursive:true});
async function play({who,places,repeat,legacy}){
  const P=window.PP,I=P.isle,D=I.fpDebug,V=D.vale,G=P.g3,Y=P.DEPTH_LAND;
  const S=P.G.save.settings,F=P.FIELDWORK,J=P.journal,E=P.econ;
  Object.assign(S,{fpKeysHide:true,fpMap:false,fpMouse:false,fpHands:true,fpFull:true,fpAutoJump:false,
    fpQ:'fine',fpAdaptive:false,islePix:false,fpDist:0,fpFov:76,fpSpeed:1,weather:'clear',seasonFix:'spring',
    worldHigh:false,sound:false,reduceMotion:false,quiet:true});
  const env=P.env.get();
  P.env.get=()=>({...env,season:'spring',holiday:null,time:{...env.time,hour:10.3,phase:'day',light:1,minutes:618,rise:6,set:18.15},fx:{}});
  P.season=()=>'spring';P.G.save.flags.journalWelcome=1;
  const ok=(p,msg)=>{if(!p)throw Error(msg);};
  if(legacy){
    ok(!S.dest&&!S.gateSel&&S.foldedPath===legacy,'未清理旧入口 '+legacy);
    ok(S.worldPoint?.depth?.id===places&&S.worldPoint?.actor===S.mainId,'未在旧档映射入口 '+legacy+' '+JSON.stringify(S.worldPoint));
    ok(S.scene===legacy,'桌面生境改变 '+legacy);
  }
  ok(G.init(),'WebGL');G.warmDepth();ok(P.JOURNEY.enter(true),'未进入');
  const f=I.fpState(),q=f.q,dt=1.85/96;
  f.keys.clear();f.mx=f.my=null;
  if(legacy)ok(f.p.d.id===S.mainId&&!S.foldedPath,'主角更换或重复提示 '+legacy);
  f.p.d.species=who;f.p.d.coat=P.SPECIES[who].coats[0];f.p.pal=P.SPR.PAL[who][f.p.d.coat];f.p.d.seed=91;
  const cv=document.createElement('canvas');cv.width=P.G.W;cv.height=P.G.H;
  const ctx=cv.getContext('2d'),gl=G.canvas().getContext('webgl2');
  const real=performance.now.bind(performance),pause=ms=>new Promise(r=>setTimeout(r,ms));
  const result={frames:0,events:[],issues:[],pairs:0,rev:0,canceled:0,gap:0};
  let time=91233,watch='';
  const step=()=>{
    f.last=time+=dt*1000;D.tick(dt);result.frames++;
    ok(!f._herr&&!f.under&&Number.isFinite(q.u+q.v+q.z),'运动失效 '+watch+' '+f._herr);
  };
  const press=(code='KeyE')=>{
    for(const type of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(type,{code,key:code.slice(-1).toLowerCase(),bubbles:true,cancelable:true}));
  };
  async function shot(id,using=true){
    const old=performance.now;
    performance.now=()=>time;
    try{
      let points;
      for(const mode of ['eye','follow']){
        f._camT=f._cam=null;f.camD=S.fpDist=mode==='follow'?7.4:0;
        ctx.clearRect(0,0,cv.width,cv.height);I.renderBack(ctx);I.renderFront(ctx);
        const a=f._hero,c=D.cam();ok(a?.frame&&!gl.getError()&&!gl.isContextLost(),'没有图像 '+id+' '+f._herr);
        if(using){
          ok(a.depthGrip&&a.fieldTool,'无工具 '+id);
          if(a.fieldTool.active)result.gap=Math.max(result.gap,a.fieldTool.tipGap);
        }
        const mesh=P.FOLK_BODY.clothPose(a.frame).P;
        if(!points)points=mesh.slice();
        else{
          let t=0;for(let k=0;k<mesh.length;k++)t=Math.max(t,Math.abs(points[k]-mesh[k]));
          ok(t<1e-6,'换视角改变人物 '+id+' '+t);result.pairs++;
        }
        ok(mode!=='follow'||c.third>=.5,'跟随机位未生效 '+id);
        await capture({id:id+'-'+mode,xyz:[q.u,q.v,q.z],camera:c.eye,
          grip:a.depthGrip,tip:a.fieldTool?.bottom,gap:a.fieldTool?.tipGap},cv.toDataURL('image/jpeg',.972).split(',')[1]);
      }
    }finally{performance.now=old;S.fpDist=0;f.camD=0;}
  }
  for(const lid of places.split(',')){
    const id=Object.keys(F.chambers).find(k=>F.chambers[k].id===lid),room=F.chambers[id];
    const m=Y.level(lid),p=m.pins[room.i];
    const current={rev:2,id:lid,u:p.u,v:p.v,z:p.z,yaw:0,pitch:-.338};
    if(!legacy){S.worldPoint={rev:1,dest:null,actor:f.p.d.id,depth:current};f.depth=null;V.restore();}
    const start=real();watch=id;
    ok(f.depth,'恢复失败 '+id);
    while(f.depth.pending){step();await pause(7);ok(real()-start<78000,'超时 '+id+' '+JSON.stringify(V.cache.debug));}
    for(let k=0;k<17;k++)step();
    const L=V.land(),pin=L.pins[room.i],sites=L.craftData?.sites;
    if(legacy){
      ok(L.id===lid&&Math.hypot(q.u-p.u,q.v-p.v,q.z-p.z)<.16,'旧档落点改变 '+id+' '+JSON.stringify(q));
      result.arrival={id,room:lid,xy:[q.u,q.v,q.z],pet:f.p.d.id,scene:S.scene};
    }
    ok(sites?.length===3,'离线工位丢失 '+id);
    ok(!F.sites(id).length,'外景入口尚在 '+id);
    f.yaw=sites[1].yaw;f.pitch=-.306;await shot(id+'-arrival',false);
    let c=0;
    for(let seq=0;seq<(repeat?2:1);seq++){
      let rounds=0,index;
      do{
        const s=F.state(id),i=seq&&rounds===0?F.revisit(id).i:F.guide(id,s);
        const site=sites[i];watch=id+seq+'-'+rounds;
        const align=()=>{f.yaw=Math.atan2(site.v-q.v,site.u-q.u);f.pitch=-.336;f._cam=null;};
        const begin=()=>{
          align();const a=V.nearby();ok(a?.type==='craft'&&a.pick.i===i,'未瞄准 '+watch+' '+JSON.stringify({i,q,actual:a?.pick?.i}));
          press();
          for(let k=0;k<104&&!f.depth.work;k++)step();
          ok(f.depth.work?.choice?.site===site,'未走到工位 '+watch+' '+JSON.stringify({q,pick:a.label,info:f.depth.msg}));
          ok(Math.hypot(q.u-site.x,q.v-site.y)<.01,'落脚偏移 '+watch);
          ok(F.state(id).rev===s.rev,'动作起手提前扣账');
        };
        begin();
        if(!c++){
          for(let k=0;k<42;k++)step();
          press('KeyR');step();
          ok(!f.depth.work&&!f.depth.go&&F.state(id).rev===s.rev,'脱困未取消 '+id+' '+JSON.stringify(q));
          result.canceled++;begin();
        }
        const record=S.depthRecord?.work?.[pin.id]||0;
        for(let j=0;j<102&&f.depth.work;j++){
          const n=Math.round(f.depth.work.t*96);
          if(n===46&&!seq&&i!==index)await shot(watch+'-'+i);
          step();
        }
        index=i;
        const next=F.state(id);
        ok(!f.depth.work&&next.rev===s.rev+1,'工艺未准确记账 '+watch+' '+JSON.stringify({s,next,q}));
        ok(S.depthRecord.work[pin.id]===record+1,'行动记录数量 '+watch);
        result.events.push({id,station:i,round:next.round||0,rev:next.rev,at:next.done||0,detail:next.a});
        result.rev++;ok(++rounds<=16,'无法闭环 '+id);
      }while(!F.state(id).done);
    }
    ok(J.has(id)&&P.SOUVENIR.catalog().find(x=>x.place===id)?.ready,'未登记手记和灯 '+id);
    ok(E.E().samples[P.LIFE.rareAt(id)]&&E.has('r_'+P.LIFE.rareAt(id)),'种苗失效 '+id);
    ok(E.SOUV[id].filter(([k])=>E.E().book[k]).length===1,'重复或漏记旧物 '+id);
    if(id==='undergrove')ok(P.CIV.has('logshroom'),'未学会段木种菇');
    ok(F.exchange(id)?.ready,'来物未记 '+id);
    f.yaw=sites[1].yaw;f.pitch=-.331;await shot(id+'-complete',false);
  }
  result.issues=V.cache.debug.issues;return result;
}
runPlaytest(async page=>{
  await page.exposeFunction('capture',(info,data)=>{
    report.shots.push(info);write();console.log(info.id,info.gap);
    fs.writeFileSync(path.join(dir,info.id+'.jpg'),Buffer.from(data,'base64'));
  });
  if(legacy){
    // 浏览器初始化器内先放入旧版保存在外岛上的原始 settings。下一次真实导航走 save.load，
    // 不直接调用迁移函数，不覆盖旅途恢复逻辑，也不置入任何图鉴或任务成功标志。
    const original=await page.evaluate(()=>{
      PP.save.write();
      return JSON.parse(localStorage.getItem('pixelpets.save.v1'));
    });
    await page.addInitScript(()=>{
      const old=sessionStorage.getItem('craft.old');
      if(old){
        sessionStorage.removeItem('craft.old');
        localStorage.setItem('pixelpets.save.v1',old);
      }
    });
    const runs=report.legacy=[];
    for(const lid of places.split(',')){
      const key=await page.evaluate(({lid,original})=>{
        const s=original.settings,k=Object.keys(PP.FIELDWORK.chambers).find(a=>PP.FIELDWORK.chambers[a].id===lid);
        Object.assign(s,{mode:'mini',isle:false,journeyOpen:false,scene:k,dest:k,gateSel:k,
          worldPoint:{rev:1,dest:k,actor:s.mainId,u:23.5,v:40.4,z:1,lv:1,yaw:-Math.PI/2}});
        sessionStorage.setItem('craft.old',JSON.stringify(original));
        return k;
      },{lid,original});
      await page.reload();
      await page.waitForFunction(()=>window.PP?.started,null,{polling:65,timeout:78000});
      const result=await page.evaluate(play,{who,places:lid,repeat,legacy:key});
      const resumed=await page.evaluate(key=>{
        PP.save.write();
        const s=JSON.parse(localStorage.getItem('pixelpets.save.v1')).settings;
        return {depth:s.worldPoint?.depth?.id,scene:s.scene,hint:s.foldedPath,pk:PP.FIELDWORK.state(key).rev};
      },key);
      assert.equal(resumed.depth,lid);assert.equal(resumed.scene,key);assert(!resumed.hint);assert.equal(resumed.pk,result.events.at(-1).rev);
      runs.push({...result,resumed});write();
    }
    report.result={canceled:runs.reduce((a,s)=>a+s.canceled,0),issues:runs.flatMap(s=>s.issues),
      pairs:runs.reduce((a,s)=>a+s.pairs,0),events:runs.flatMap(s=>s.events),gap:Math.max(...runs.map(s=>s.gap))};
  }else report.result=await page.evaluate(play,{who,places,repeat});
  if(journal){
    for(const lid of places.split(',')){
      const info=await page.evaluate(async lid=>{
        const J=PP.journal,id=Object.keys(PP.FIELDWORK.chambers).find(k=>PP.FIELDWORK.chambers[k].id===lid);
        J.dismiss();J.choose('travel',id);J.open('travel',id);
        const p=J.plan('travel'),r=document.querySelector('.jr-scene');
        await r?.decode();
        return {key:id,rows:p.rows.length,body:p.rows[0].body,art:r?.getAttribute('src'),image:[r?.naturalWidth,r?.naturalHeight],goal:p.rows[0].acts[0].goal};
      },lid);
      await page.screenshot({path:path.join(dir,info.key+'-plan.png')});
      assert(info.body.includes('天坑')&&info.goal?.depth?.id===lid&&info.art==='art/handbook/'+lid+'.webp',JSON.stringify(info));
      assert.deepEqual(info.image,[680,403]);
    }
  }
  write();assert.equal(report.result.issues.length,0);
  assert.equal(report.result.canceled,places.split(',').length);
  assert(report.result.gap<.015,'工具离开目标 '+report.result.gap);
  return report.result;
},{persistOnReload:legacy,nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width:1120,height:690},setup:page=>page.addInitScript(()=>{window.requestAnimationFrame=()=>0;})})
.catch(e=>{report.error=String(e.stack||e);write();console.error(e);process.exitCode=1;});
