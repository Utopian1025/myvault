// node scripts/test-companion-clock.cjs OUT [--report] [--fixture=旧版脚本目录]
// 与实走的 test-companion-summon 配合。这里只把桌面计时器移到可控制的时钟上，
// 不跳过正式菜单、召回、视图、进出门动作、单只和整批的状态变化。
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const out=process.argv[2];assert(out);fs.mkdirSync(out,{recursive:true});
const options={nativeGPU:true,viewport:{width:914,height:680},async setup(page){
  page.setDefaultTimeout(100000);
  const base=process.argv.find(x=>x.startsWith('--fixture='))?.slice(10);
  if(base){
    assert(process.argv.includes('--report'));
    for(const name of ['homePets','island','menu','modes','door','pet']){
      const body=fs.readFileSync(path.resolve(base,name+'.js'),'utf8');
      await page.route('**/js/'+name+'.js',r=>r.fulfill({body,contentType:'text/javascript'}));
    }
  }
  await page.addInitScript(()=>{
    window.requestAnimationFrame=()=>0;let seed=4598;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  });
}};
runPlaytest(async page=>{
  const result=await page.evaluate(()=>{
    const P=PP,I=P.isle,G=P.G,S=G.save.settings;
    for(const id of Object.keys(P.SPECIES))if(id!=='cat'){
      const p=P.Pet.create(id,P.SPECIES[id].coats[0],id,{shiny:false});
      p.d.id='clock-'+id;p.d.ownHome='castle';p.d.wild=false;P.addPet(p);
    }
    Object.assign(S,{pet3d:true,quiet:true,sound:false});
    P.setView('isle');P.syncPets();I.sync();
    const all=[...G.pets],entries=[],summons=[],settled=[],fail=[];
    const n=all.length,check=(ok,desc)=>{if(!ok)fail.push(desc);};
    check(n===45,'物种数');
    let phase='排队超时',now=0,index=0;
    const timers=new Map(),set=window.setTimeout,clear=window.clearTimeout;
    const enter=P.petEnter,show=P.petEmerge;
    const row=p=>({phase,t:now,sp:p.d.species});
    const wait=ms=>{
      const end=now+ms;
      for(let i=0;i<1000;i++){
        let next=Infinity,k;
        for(const [id,v] of timers)if(v.when<next&&v.when<=end){next=v.when;k=id;}
        if(k==null){now=end;return;}
        now=next;
        const job=timers.get(k);timers.delete(k);job.fn(...job.args);
      }
      throw Error('回调重复');
    };
    const count=()=>({n:G.pets.length,allAway:S.allAway,early:all.filter(p=>p.action==='isleIn'||p.action==='enterDoor').length,
      inDoor:all.filter(p=>p.inDoor).length});
    try{
      window.setTimeout=(fn,t,...args)=>{const id=--index;timers.set(id,{fn,when:now+(+t||0),args});return id;};
      window.clearTimeout=id=>id<0?timers.delete(id):clear(id);
      P.petEnter=(p,done)=>{entries.push(row(p));return enter(p,()=>{settled.push(row(p));done?.();});};
      P.petEmerge=(p,...args)=>{summons.push(row(p));return show(p,...args);};
      // 先让 45 个计时器排队，刻意不更新移动，直到保护性超时。早到的那位需要等最后一位。
      P.toggleAll();wait(520);
      const v=all[0];v.interrupt(true);v.iw=null;v.inDoor=true;v.inDoorT=2.993;
      v.update(.061);
      check(v.inDoor&&summons.length===0,'最先到家者被普通门的三秒唤醒');
      wait(8482);
      const hidden=count();check(hidden.n===0&&hidden.allAway&&!hidden.early,'九秒后未隐藏或仍在回家途中');
      check(entries.length===n,'批次尚未全部开始便已超时');
      phase='超时后重新召集';P.toggleAll('summon');const first=all.map(p=>p.gen);
      P.toggleAll('summon');wait(3300);
      const restored=count();
      check(restored.n===n&&!restored.allAway&&!restored.early&&all.every((p,i)=>p.gen===first[i]),'过期回家计时器抓走了新召回的宠物');
      check(entries.every(v=>v.phase==='排队超时'),'上轮回调晚到');
      // 新一批尚未完成，但召回意图已改变，只对进门和已隐藏的成员恢复。
      phase='主动整批取消';P.toggleAll();wait(387);P.toggleAll('summon');wait(9571);
      const cancel=count();check(cancel.n===n&&!cancel.allAway&&!cancel.early,'整批召回未取消旧批次');
      if(S.allAway)P.toggleAll('summon');
      phase='只叫回一只';P.toggleAll();wait(138);P.petEmerge(all[0]);const job=all[0].gen;
      P.petEmerge(all[0]);const once=all[0].gen===job;
      wait(9203);const individual=count();
      check(once&&!individual.early&&individual.n===n&&!individual.allAway,'重复叫回重置动作或遗留旧批次');
      if(S.allAway)P.toggleAll('summon');
      phase='小群时差';
      for(let i=3;i<all.length;i++)all[i].d.hidden=true;
      P.syncPets();const begin=now;P.toggleAll();wait(521);
      const schedule=entries.filter(x=>x.phase===phase).map(x=>x.t-begin);
      check(schedule.join(',')==='0,250,500','少量宠物进门间距被改变');
      phase='切到桌面';P.setView('top');I.sync();wait(10801);
      const switched=count();check(!switched.allAway&&switched.n===1,'切换桌面后仍执行上一批次');
      if(S.allAway)P.toggleAll('summon');
      // 延迟中又要求进入小门。旧的出门预约不得在进入动作中途抢走控制。
      phase='桌面单只';const a=G.pets[0];
      P.petEmerge(a,a.x,555);P.petEnter(a);const leave=a.gen;wait(733);
      const accepted=leave===a.gen;
      check(accepted,'桌面旧出门计时器劫持新入门动作');
      P.petEmerge(a);check(a.action==='emerge'||a.desktopArrival,'桌面未能叫回');
      phase='重回岛上';P.setView('isle');I.sync();wait(10443);
      const back=count();check(!back.allAway&&back.n===3&&G.pets.every(p=>!p.inDoor),'回岛时失去伙伴');
      return {hidden,restored,cancel,individual,switched,back,schedule,accepted,once,entries,summons,settled,fail};
    }finally{
      window.setTimeout=set;window.clearTimeout=clear;P.petEnter=enter;P.petEmerge=show;
    }
  });
  fs.writeFileSync(path.join(out,'clock.json'),JSON.stringify(result,null,2));
  if(!process.argv.includes('--report'))assert.deepEqual(result.fail,[]);
  return {...result,entries:result.entries.length,summons:result.summons.length};
},options).catch(e=>{console.error(e);process.exitCode=1;});
