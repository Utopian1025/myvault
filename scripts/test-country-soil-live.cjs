// node scripts/test-country-soil-live.cjs <目录> [宽] [高] [物种] [all|heap|cover|nest|side|touch|bed] [--third] [--follow=7]
// 临时浏览器档、硬件渲染、地图行走、真实键盘和堆肥选项。只在取消样本里定位进度，随后再用实际时钟完整做一次。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const [folder,w='1024',h='696',species='cat',mode='all']=process.argv.slice(2);
const third=+(process.argv.find(x=>x.startsWith('--follow='))?.split('=')[1]??(process.argv.includes('--third')?4.28:0));
if(!folder||process.env.DESKTOPIA_GPU!=='1')throw Error('需要临时目录及硬件 GPU');
const dir=path.resolve(folder);
fs.mkdirSync(dir,{recursive:true});
runPlaytest(async page=>{
  await page.exposeFunction('proof',(tag,data)=>{
    assert(/^[a-z0-9-]+$/i.test(tag));
    fs.writeFileSync(path.join(dir,tag+'.png'),Buffer.from(data,'base64'));
  });
  await page.evaluate(async({species,third})=>{
    const {isle:I,g3:g,G,env,COUNTRY:C,econ:E,CIV:V}=PP,D=I.fpDebug,S=G.save.settings;
    const old=env.get(),sky={...old,time:{...old.time,hour:12,phase:'day'},fx:{wind:.19}};
    env.get=env.at=()=>sky;PP.season=()=>'summer';
    Object.assign(S,{fpFull:true,fpHands:true,fpDist:third,fpQ:'fine',fpKeysHide:true,fpMouse:false,islePix:false,
      fpAdaptive:false,sound:false,quiet:true,weather:'clear'});
    if(!g.init()||!PP.JOURNEY.enter(true)||!await g.fullWorld())throw Error('无法展开');
    const f=I.fpState(),stage=document.getElementById('stage'),ctx=stage.getContext('2d');
    if(f.p.d.species!==species){
      const p=PP.Pet.create(species,PP.SPECIES[species].coats[0],species);
      Object.assign(p.d,{id:'soil-'+species,wild:false,ownHome:'castle'});
      PP.addPet(p);S.mainId=p.d.id;
      if(S.mode==='mini')S.miniMain=p.d.id;
      PP.syncPets();I.fpRetarget();
      if(f.p!==p)throw Error('未切换物种 '+species);
    }
    const gl=g.canvas().getContext('webgl2'),info=gl.getExtension('WEBGL_debug_renderer_info');
    const driver=info&&gl.getParameter(info.UNMASKED_RENDERER_WEBGL);
    if(!driver||/swiftshader|llvmpipe/i.test(driver))throw Error('非硬件渲染 '+driver);
    const frames=[],walk=[],ops=[],settle=[],real=C.perform;
    const report={species,third,driver,walk,ops,settle,frames};
    const bag=k=>E.E().bag[k]||0;
    const note=()=>({pk:D.hot()?.pk,xyz:[f.q.u,f.q.v,f.q.z],air:f.air,swim:f.swim,auto:f.auto?.site?.pk,map:f.mapGoal?.site?.pk,
      working:f.work?.verb,place:I.dest(),conflict:f._herr||f._err});
    const check=(ok,msg)=>{if(!ok)throw Error(msg+' '+JSON.stringify(note()));};
    const state=()=>{
      const e=E.E(),st=e.country;
      return JSON.stringify({bag:['fieldMulch','coffeeHusk','coffeeGrounds','henegg','bait_worm','s_carrot'].map(bag),fish:e.fish,
        litter:st?.litter,bedding:st?.bedding,heap:st?.brewCompost,cover:st?.cover,
        trees:Object.values(e.coffee?.trees||{}).map(t=>t?.cover),
        soil:V.st().soil,farm:e.farm?.map(x=>x&&[x.crop,x.cover]),bait:e.craftT?.f_worm,last:e.craftT?.compost});
    };
    C.perform=function(id,site,verb){
      const before=state(),ok=real.apply(this,arguments);
      settle.push({id,pk:site.pk,verb,ok,before,after:state()});
      return ok;
    };
    const draw=()=>{
      f.last=performance.now();f.mx=f.my=null;ctx.clearRect(0,0,stage.width,stage.height);
      I.renderBack(ctx);I.renderFront(ctx);
      check(!f._herr&&!f._err&&!gl.isContextLost()&&!gl.getError(),'画面无效');
    };
    const mark=(tag,compress=true)=>{
      const a=f._hero,pose=a?.intent;
      const row={tag,...note(),items:a?.objects?.map(o=>o.key),contact:a?.contact,
        t:pose?.dur?pose.el/pose.dur:null,view:f.camD,camera:D.camera()?.third};
      frames.push(row);
      if(!compress)return;
      return window.proof(tag,stage.toDataURL().split(',')[1]);
    };
    const idle=ms=>new Promise(r=>setTimeout(r,ms));
    const see=async()=>{
      for(let i=0;i<4;i++){
        draw();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
        await idle(11);
      }
    };
    const transit=async id=>{
      await PP.HORIZON.prepare(id).ready;I.travel(id);D.rebuild();D.nav();S.fpDist=f.camD=third;
      for(let j=0;j<12;j++)D.tick(1/30);
      await see();check(I.dest()===id,'去错地点 '+id);
    };
    const arrive=async(tag,aim=true)=>{
      let n=0;
      while((f.mapGoal||f.auto)&&n++<1900){
        D.tick(1/30);check(!D.blocked(f.q.u,f.q.v,f.q.z),'地图自动行走穿模 '+tag);
        if(n%10===0||f.auto?.i===f.auto?.pts?.length)draw();
      }
      check(n<1900&&!f.air&&!f.swim,'没有站稳 '+tag);
      if(aim){
        for(let j=0;j<9;j++)D.tick(1/30);
        await see();
      }
      walk.push({tag,n,...note()});
    };
    const station=async pk=>{
      const site=C.byPk(I.dest(),pk);
      D.mapToggle();D.mapRender(ctx,stage.width,stage.height);
      const map=D.mapState(),link=map.links.find(l=>l.p.site===site);
      if(link)D.mapClick(link.x+34,link.y+13);else D.mapClick(map.r.X(site.u),map.r.Y(site.v));
      check(f.mapGoal?.site===site,'地图选错 '+pk);
      await arrive('地图 '+pk);
      await mark('arrive-'+pk);
      check(D.hot()?.site===site&&!D.fpRange(D.hot()),'未对准 '+pk);
    };
    const stepAside=pk=>{
      const s=C.byPk(I.dest(),pk);
      for(let i=0;i<13&&Math.abs(f.q.u-s.u)<(pk===7117?.29:1.149);i++)D.tick(1/30);
    };
    const confirmAside=async pk=>{
      const s=C.byPk(I.dest(),pk);
      for(let j=0;j<3;j++)D.tick(1/30);
      await see();await mark('aside-'+pk);
      check(Math.abs(f.q.u-s.u)>(pk===7117?.19:1.05),'没有手动离开操作位');
      check(D.hot()?.site===s,'侧向观察时准星被挡');
    };
    const choose=verb=>{
      const b=document.querySelector(verb==='sow'?'.jr-seeds button[data-k="s_carrot"]':'.soilpick button[data-soil="'+verb+'"]');
      check(b&&!b.disabled,'未打开操作选项 '+verb);
      if(verb==='sow')b.scrollIntoView({behavior:'instant',block:'nearest'});
      const r=b.getBoundingClientRect(),x=r.left+r.width*.5,y=r.top+r.height*.5;
      check(document.elementFromPoint(x,y)?.closest('button')===b,'选项被遮挡 '+verb);
      return {x,y};
    };
    let launch;
    const started=verb=>{
      const job=f.work;
      check(job?.verb===verb,'真实 E 键没有开工 '+verb);
      launch={job,start:job.t0,before:state(),count:settle.length};
    };
    const samples=async({title,times})=>{
      const {job,start,before,count}=launch;
      check(f.work===job&&job.t0===start&&job.canPutBack,'连按重启或不可撤回 '+title);
      for(const [name,t]of Object.entries(times)){
        job.t0=performance.now()-t*job.dur;
        draw();
        check(f.work===job&&settle.length===count&&before===state(),'未收手便结算 '+title);
        await mark(title+'-'+name);
      }
      // 最后一张图编码可能跨过完成时刻，按键前仍处于可操作区。
      job.t0=performance.now()-.736*job.dur;
    };
    const cancelled=async title=>{
      const {before,count}=launch;
      check(!f.work&&before===state()&&settle.length===count,'取消没有还原 '+title);
      const view=[],from=performance.now(),rec=f.countryReturn;
      while(f.countryReturn){
        D.tick(1/30);draw();
        const cam=D.camera();
        view.push([Math.round(performance.now()-from),cam.pitch,cam.yaw,cam.fov]);
        check(performance.now()-from<1700,'取消回视超时 '+title);
        await idle(16);
      }
      if(rec)check(!rec.manual&&Math.abs(f.pitch-rec.endPitch)<.0001&&Math.abs(f.yaw-rec.endYaw)<.0001,'没有回到抬手前的视线 '+title);
      for(let i=0;i<7;i++)D.tick(1/30);
      await see();await mark(title+'-back');
      check(!D.mapState()&&!document.querySelector('.seedpick')&&before===state(),'取消后有额外变化 '+title);
      ops.push({title,action:'Esc',view,...note()});
    };
    const complete=async title=>{
      const {job,start,before,count}=launch;
      check(f.work===job&&job.t0===start,'动作重启 '+title);
      let ticks=0,frame,progress;
      while(f.work){
        check(performance.now()-start<job.dur+5500,'动作超时 '+title);
        D.tick(1/30);draw();ticks++;
        if(!f.work)break;
        check(before===state()&&settle.length===count,'中途扣料 '+title);
        const pose=f._hero?.intent,p=pose?.dur?pose.el/pose.dur:0;
        if(!frame&&p>.429){
          frame=document.createElement('canvas');frame.width=stage.width;frame.height=stage.height;
          frame.getContext('2d').drawImage(stage,0,0);progress=p;
          mark(title+'-play',false);
        }
        await idle(15);
      }
      const elapsed=performance.now()-start;
      check(settle.length===count+1&&settle.at(-1).ok&&settle.at(-1).verb===job.verb,'结算次数错误 '+title);
      check(elapsed>=job.dur&&ticks>2&&frame,'缺实时时段 '+title);
      ops.push({title,action:'play',ticks,dur:job.dur,elapsed,progress});
      await window.proof(title+'-play',frame.toDataURL().split(',')[1]);
      await see();await mark(title+'-end');
    };
    const resume=()=>{
      const {job,before,count}=launch;
      check(!f.work&&f.countryReturn&&before===state()&&settle.length===count,'取消未交还控制');
      draw();
      const c=D.camera(),site=job.site,L=I.rect();
      const X=site.u+.05-c.eye[0],Y=site.v+.222-c.eye[1],Z=(PP.DEST.surfZ(I.dest(),site.u,site.v)+1.89-c.eye[2])*1.155/2.83;
      const along=X*Math.cos(c.yaw)+Y*Math.sin(c.yaw),right=Y*Math.cos(c.yaw)-X*Math.sin(c.yaw);
      const distance=along*Math.cos(c.pitch)+Z*Math.sin(c.pitch),up=Z*Math.cos(c.pitch)-along*Math.sin(c.pitch);
      const scale=.5*L.vh/Math.tan(c.fov*.5)/distance;
      const x=L.vx0+.5*L.vw+right*scale,y=L.vy0+.5*L.vh-up*scale;
      check(distance>0&&x>0&&y>0&&x<innerWidth&&y<innerHeight&&f.countryReturn,'铲土位置不可见');
      const result={x,y,elapsed:performance.now()-f.countryReturn.at,span:f.countryReturn.span,
        yaw:f.countryReturn.endYaw,pitch:f.countryReturn.endPitch};
      ops.push({action:'input',...result});
      return result;
    };
    window.bed={E,V,I,C,D,f,report,bag,transit,station,stepAside,confirmAside,arrive,choose,started,samples,cancelled,complete,see,check,mark,resume};
  },{species,third});
  const write=async()=>{
    const report=await page.evaluate(()=>bed.report);
    fs.writeFileSync(path.join(dir,'operations.json'),JSON.stringify(report,null,2));
    return report;
  };
  const press=key=>page.keyboard.press(key);
  const go=async(id,pk)=>{
    await page.evaluate(async({id,pk})=>{
      if(bed.I.dest()!==id)await bed.transit(id);
      await bed.station(pk);
    },{id,pk});
  };
  const aside=async pk=>{
    const key=pk===7117?'d':'a';
    await page.keyboard.down(key);
    try{await page.evaluate(n=>bed.stepAside(n),pk);}finally{await page.keyboard.up(key);}
    await page.evaluate(n=>bed.confirmAside(n),pk);
  };
  const action=async(verb,times={},side=false)=>{
    const soil=['compost','mixLitter','mixGrounds','worm','spreadGrounds'].includes(verb);
    const title=verb+(verb.startsWith('lay')?'-'+await page.evaluate(()=>bed.I.dest()):'');
    const start=async moved=>{
      await press('e');
      if(moved)await page.evaluate(v=>bed.arrive('侧向按 E '+v,false),verb);
      if(soil||verb==='sow'){
        const pos=await page.evaluate(v=>bed.choose(v),verb);
        await page.mouse.click(pos.x,pos.y);
      }
      await page.evaluate(v=>bed.started(v),verb);
      await press('e');
    };
    if(Object.keys(times).length){
      await start(side);
      await page.evaluate(opts=>bed.samples(opts),{title,times});
      await press('Escape');await page.evaluate(k=>bed.cancelled(k),title);
    }
    await start(false);
    await page.evaluate(v=>bed.complete(v),title);
    await write();
  };
  const nest=mode==='all'||mode==='side'||mode==='nest',heap=mode==='all'||mode==='side'||mode==='heap';
  try{
    if(nest){
      await page.evaluate(()=>bed.E.give('fieldMulch',1));
      await go('pasture',7130);
      await action('nest');
      if(mode==='side')await aside(7130);
      await action('lineNest',{hold:.253,release:.36,pass:.437,reach:.54,seat:.604,open:.735,backhand:.84},mode==='side');
      await page.evaluate(()=>bed.check(!bed.bag('fieldMulch')&&bed.E.E().country.bedding,'鸡窝没有铺好'));
    }
    if(mode==='touch'){
      await page.evaluate(()=>{const e=bed.E.E();(e.country??={}).litter=1;bed.V.learn('compost');});
      const choose=async()=>{
        const p=await page.evaluate(()=>bed.choose('mixLitter'));
        await page.mouse.click(p.x,p.y);
        await page.evaluate(()=>bed.started('mixLitter'));
      };
      for(const direct of [true,false]){
        await go('garden',7117);await press('e');await choose();
        await page.evaluate(()=>bed.samples({title:'mixLitter',times:{turn:.417}}));
        await press('Escape');
        const p=await page.evaluate(()=>bed.resume());
        if(direct){
          await page.mouse.click(p.x,p.y);
          await page.evaluate(()=>bed.check(bed.f.countryReturn,'点击等待了镜头复位'));
          await choose();await page.evaluate(()=>bed.complete('mixLitter'));
          await page.evaluate(({yaw,pitch})=>{
            const f=bed.f;
            bed.check(Math.abs(f.pitch-pitch)<.00001&&Math.abs(f.yaw-yaw)<.00001&&bed.D.hot()?.pk===7117,
              '立刻再点同一处后准星落到脚下');
          },p);
          await page.evaluate(()=>{(bed.E.E().country??={}).litter=1;delete bed.E.E().country.brewCompost;});
        }else{
          await page.mouse.move(p.x,p.y);await page.mouse.down();
          await page.mouse.move(p.x+57,p.y+28,{steps:3});await page.mouse.up();
          await page.evaluate(async()=>{
            const f=bed.f,h=f.countryReturn,y=f.yaw,t=f.pitch;
            bed.check(h&&Math.abs(y-h.endYaw)>.17,'拖动没有接管');
            await bed.see();
            await new Promise(r=>setTimeout(r,520));await bed.see();
            bed.check(!f.countryReturn&&!f.work&&f.pitch===t&&f.yaw===y&&!document.querySelector('.soilpick'),'回视覆盖了手动操作');
            bed.check(!bed.report.third||bed.D.camera().third,'接管后枝叶把玩家切回眼位');
            bed.report.ops.push({action:'manual',yaw:y,pitch:t,delta:y-h.endYaw});
            await bed.mark('manual');
          });
        }
      }
    }
    if(heap){
      await page.evaluate(()=>{
        const e=bed.E.E();(e.country??={}).litter=1;
        bed.E.give('coffeeGrounds',1);
        bed.V.learn('compost');bed.V.st().soil[2]=.55;
        PP.ECO.st().pop.worm=.74;
      });
      await go('garden',7117);
      if(mode==='side')await aside(7117);
      await action('mixLitter',{lower:.12,hit:.236,turn:.384,again:.579,show:.771},mode==='side');
      await page.evaluate(()=>bed.check(bed.E.E().country.brewCompost?.source==='straw'&&!bed.E.E().country.litter,'旧草未入箱'));
      if(mode!=='side'){
        await action('worm',{hit:.308,lift:.461,carry:.578,drop:.708,seat:.817});
        await page.evaluate(async()=>{
          const s=bed.C.byPk('garden',7117),batch=bed.E.E().country.brewCompost;
          bed.check(bed.bag('bait_worm')>=3&&bed.C.action(s,'worm').verb==='wait','没有虫饵或可重复领取');
          bed.check(bed.C.action(s,'spreadGrounds').verb==='wait','提前取土');
          batch.ready-=5*3600000;
          await bed.see();await bed.mark('humus');
          batch.ready-=3*3600000;
          await bed.see();await bed.mark('earth');
        });
        await action('spreadGrounds',{hit:.236,lift:.462,still:.54,drop:.691,last:.766,rest:.829});
        await page.evaluate(()=>bed.check(!bed.E.E().country.brewCompost&&Math.abs(bed.V.soil(2)-.63)<.0001,'肥力结算不符'));
        await action('mixGrounds',{hit:.236,turn:.418,again:.579});
        await page.evaluate(()=>bed.check(!bed.bag('coffeeGrounds')&&bed.E.E().country.brewCompost?.source==='grounds','咖啡渣未入箱'));
        await action('compost',{hit:.236,turn:.415,again:.579});
        await page.evaluate(()=>bed.check(Math.abs(bed.V.soil(2)-.98)<.0001,'堆肥结算不符'));
      }
    }
    if(mode==='all'||mode==='cover'||mode==='bed'){
      await page.evaluate(()=>{
        const e=bed.E.E();e.farm[0]={crop:'tomato',t0:Date.now()-30000,water:3};e.farm[3]=null;
        bed.E.give('s_carrot',1);
        bed.E.give('fieldMulch',2);
      });
      const times={open:.166,pinch:.358,toss:.523,fall:.693,near:.812};
      await go('garden',7113);
      const wallet=await page.evaluate(()=>({seeds:bed.bag('s_carrot'),fish:bed.E.E().fish}));
      await action('sow',times);
      await page.evaluate(({seeds,fish})=>bed.check(bed.E.E().farm[3].crop==='carrot'&&
        bed.bag('s_carrot')===seeds-1&&bed.E.E().fish===fish,'自留种扣量或扣款不符'),wallet);
      await go('garden',7110);await action('layStraw',times);
      await page.evaluate(()=>bed.check(bed.E.E().farm[0].cover==='fieldMulch'&&bed.bag('fieldMulch')===1,'田畦护根失败'));
      if(mode==='bed'){
        const r=await write(),moved=r.frames.filter(x=>!x.camera);
        if(third)assert(!moved.length,'跟随切入眼位 '+JSON.stringify(moved.map(x=>x.tag)));
        return {driver:r.driver,species,mode,third,shots:r.frames.length,committed:r.settle.length};
      }
      await page.evaluate(()=>{(bed.E.E().country??={})[7120]=Date.now()-4000;});
      await go('orchard',7120);await action('layStraw',times);
      await page.evaluate(()=>{
        bed.check(!bed.bag('fieldMulch')&&bed.E.E().country.cover[7120].mat==='fieldMulch','果树护根失败');
        const c=bed.E.E().coffee??={};(c.trees??={})[0]={start:Date.now()-3400,duration:3*3600000};
        bed.E.give('coffeeHusk',1);
      });
      await go('coffee',7140);await action('layHusk',times);
      await page.evaluate(()=>bed.check(!bed.bag('coffeeHusk')&&bed.E.E().coffee.trees[0].cover==='coffeeHusk','咖啡树护根失败'));
    }
    const r=await write();
    assert(r.settle.length>0);
    return {driver:r.driver,species,mode,third,shots:r.frames.length,walk:r.walk.map(x=>x.n),
      play:r.ops.filter(x=>x.action==='play').map(x=>[x.title,x.ticks,Math.round(x.elapsed)]),
      escaped:r.ops.filter(x=>x.action==='Esc').length,committed:r.settle.length};
  }catch(e){
    await page.evaluate(()=>{bed.report.failure={work:bed.f.work?.verb,current:bed.D.hot()?.pk,goal:bed.f.mapGoal?.site?.pk};});
    await write();await page.screenshot({path:path.join(dir,'failure.png')});throw e;
  }
},{nativeGPU:true,viewport:{width:+w,height:+h},async setup(page){
  await page.addInitScript(()=>{
    window.requestAnimationFrame=()=>0;
    const NativeDate=Date,day=+new NativeDate(2026,6,11,12,2);
    window.Date=class extends NativeDate{
      constructor(...args){if(args.length)super(...args);else super(day);}
      static now(){return day;}
    };
    let seed=9413;Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  });
}}).catch(e=>{console.error(e);process.exitCode=1;});
