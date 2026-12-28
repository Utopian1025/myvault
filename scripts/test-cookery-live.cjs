// node scripts/test-cookery-live.cjs <目录> [carrotsoup,milkbread|all] [cat] [day|night] [--square] [--still]
// 隔离档只预置主角、厨房前的站位和材料。第一次从准星按 E 打开食谱，再点实际菜谱按钮。
// 逐帧推进原角色时钟保证按键与截图可重复，不能拿本用例充当实时性能数字。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const [dir,choice='carrotsoup',species='cat',hour='day']=process.argv.slice(2);
const still=process.argv.includes('--still'),square=process.argv.includes('--square');
assert(dir);fs.mkdirSync(dir,{recursive:true});
async function run(page){
  await page.evaluate(async({hour,choice,species,still})=>{
    const P=PP,G=P.G,S=G.save.settings,I=P.isle,D=I.fpDebug,F=P.FORT;
    const check=(x,k)=>{if(!x)throw Error(k);};
    const env=P.env.get(),night=hour==='night',h=night?23:13;
    G.save.flags.journalWelcome=1;
    P.noWarm=true;
    P.env.get=()=>({...env,time:{...env.time,phase:hour,hour:h,light:night?.07:1,minutes:h*60,season:'spring'},
      fx:{...env.fx,wind:.18,dark:0,cloud:.2,rain:0,snow:0,storm:false}});
    P.season=()=>'spring';
    Object.assign(S,{islePix:false,fpHands:true,fpDist:0,fpSpeed:1,fpQ:'fine',fpFull:true,fpMouse:false,
      pet3d:true,reduceMotion:false,fpKeysHide:true});
    check(P.g3.init()&&await P.g3.fullWorld(),'WebGL');
    P.setView('isle');I.sync();I.fpStart();D.rebuild();
    const C=P.econ,L=P.LIFE;
    check(!window.petAPI,'不能使用玩家档');
    Object.assign(S,{reduceMotion:still,fpAdaptive:false,fpMap:false,fpDist:0});
    const f=I.fpState(),pr=D.hotFromId(141).pr;
    const coat=P.SPECIES[species].coats[0],adopted=P.Pet.create(species,coat,'试穿');
    f.p.d.species=species;f.p.d.coat=coat;f.p.pal=adopted.pal;
    const list=choice==='all'?Object.keys(L.DISH):choice.split(',');
    const e=C.E(),out={list,species,hour,still,frames:0,pairs:0,gap:0,poses:[],settled:{},presses:0};
    for(const id of list)for(const [key,n] of Object.entries(L.DISH[id].need))check(C.give(key,n),'缺少 '+key);
    const [u,v,lv]=pr.at,{z}=D.surf(u,v,.82);
    check(Number.isFinite(z)&&!D.blocked(u,v,z),'站位');
    Object.assign(f.q,{u,v,z,lv});f.keys.clear();
    Object.assign(f,{air:false,swim:false,under:false,crouch:false,crouchT:false,pose:null,auto:null,mapGoal:null,vz:0,
      safe:{...f.q},okUV:[u,v,z],camD:0,camZ:null,shoulder:null,mx:null,my:null,fade:0,bankAim:null});
    const [cx,cy,cz]=pr.target;
    f.yaw=Math.atan2(cy-v,cx-u);f.pitch=Math.atan2(cz-z-P.PROTAGONIST.eyeLevel(f.p),
      Math.max(.18,Math.hypot(cx-u,cy-v)-.387)*2.83/1.155);
    const cv=document.createElement('canvas'),image=document.createElement('canvas');
    cv.width=G.W;cv.height=G.H;const ctx=cv.getContext('2d');
    let time=performance.now();
    Object.defineProperty(performance,'now',{configurable:true,value:()=>time});
    const gl=P.g3.canvas().getContext('webgl2');
    const debug=gl.getExtension('WEBGL_debug_renderer_info');
    out.gpu=gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL||gl.RENDERER);
    check(!/swiftshader|basic render|software|warp|llvmpipe/i.test(out.gpu),out.gpu);
    function grab(){
      const l=I.rect();image.width=l.vw;image.height=l.vh;
      image.getContext('2d').drawImage(cv,-l.vx0,-l.vy0);
      return image.toDataURL('image/png').split(',')[1];
    }
    function frame(ms=40){
      time+=ms;f.last=time-ms;
      ctx.clearRect(0,0,cv.width,cv.height);
      I.renderBack(ctx);I.renderFront(ctx);out.frames++;
      const error=gl.getError();
      check(!error&&!f._herr,'GL '+error+' '+f._herr);
      if(f.hearth?.kind==='cook'){
        const h=f.hearth,actor=f._hero,cooked=actor?.cooking;
        check(!document.querySelector('[data-cook]'),'做菜时被菜单遮挡');
        check(cooked,'手部未进入做菜姿态 '+h.state);
        for(const [j,v] of [h.tools.l,h.tools.r].entries())if(v>.99999){
          out.gap=Math.max(out.gap,cooked.gap[j]);
          check(cooked.gap[j]<.008,'手离开物品 '+[h.id,h.state,h.time,j,cooked.gap]);
        }
      }
    }
    const capture=name=>{
      const q=f.hearth;
      out.poses.push({name,step:q?.state,elapsed:q?.time,at:[f.q.u,f.q.v,f.q.z],camera:f._cam&&[f._cam.eye,f._cam.yaw,f._cam.pitch,f._cam.third],
        heat:q?.tools?.heat,cover:q?.tools?.cover,baked:q?.tools?.baked,gap:f._hero?.cooking?.gap});
      return grab();
    };
    function views(name,all){
      const shots={[name]:capture(name)},old=P.PROTAGONIST.report(f._hero),yaw=f.yaw;
      const camera=(d,a,tag)=>{
        S.fpDist=d;
        Object.assign(f,{camD:d,shoulder:null,orbit:a?{yaw:yaw+a,pitch:-.31}:null,_cam:null,_camT:null});
        frame(0);
        const now=P.PROTAGONIST.report(f._hero);
        for(const k of ['origin','feet','paws','eye','mouth']){
          const diff=Math.max(...old[k].flat().map((n,i)=>Math.abs(n-now[k].flat()[i])));
          check(diff<.002,'改变镜头后身体改变 '+[name,k,diff]);
        }
        out.pairs++;if(tag)shots[name+tag]=capture(name+tag);
      };
      if(all){
        camera(4.838,null,'-follow');
        camera(3.828,1.209,'-left');
        camera(3.561,-1.262,'-right');
        camera(0,0);
      }
      return shots;
    }
    function step(state,elapsed=0){
      for(let i=0;i<120;i++){
        if(state?f.hearth?.state===state&&f.hearth.time>=elapsed:!f.hearth&&!f.cookApproach)return;
        frame();
      }
      throw Error('超时 '+JSON.stringify([state,elapsed,f.hearth?.state,f.q,f.auto?.i,[...document.querySelectorAll('.toast')].map(a=>a.textContent)]));
    }
    const inventory=id=>Object.fromEntries(['d_'+id,...Object.keys(L.DISH[id].need)].map(k=>[k,C.count(k)]));
    const start=id=>{
      const raw=inventory(id);
      if(!document.querySelector('[data-cook]'))C.openPanel('cook',{dish:id});
      if(!document.querySelector('[data-cook="'+id+'"]'))document.querySelector('[data-dish="'+id+'"]')?.click();
      const button=document.querySelector('[data-cook="'+id+'"]');
      check(button&&!button.disabled,'没有可用菜谱 '+id);
      button.click();
      check(JSON.stringify(inventory(id))===JSON.stringify(raw),'点选食谱即扣料');
      out.presses++;
      return raw;
    };
    window.galley={list,frame,grab,start,inventory,step,capture,views,out};
    for(let i=0;i<16;i++)frame();
    const hot=D.hot();
    check(hot?.pr?.id===141,'准星没有命中炉灶 '+JSON.stringify([hot?.k,hot?.pr?.id,f._cam]));
  },{choice,hour,species,still});
  const save=shots=>{for(const [key,p] of Object.entries(shots))fs.writeFileSync(path.join(dir,key+'.png'),Buffer.from(p,'base64'));};
  const take=async(name,more=false)=>save(await page.evaluate(([name,more])=>galley.views(name,more),[name,more]));
  const go=async(k,t=0)=>page.evaluate(([s,d])=>galley.step(s,d),[k,t]);
  const key=()=>page.keyboard.press('e');
  const inv=id=>page.evaluate(n=>galley.inventory(n),id);
  const list=await page.evaluate(()=>galley.list);
  const first=list[0];
  await take('stove');
  await key();
  assert(await page.locator('[data-cook]').count(),'按 E 没打开菜谱');
  const before=await page.evaluate(n=>galley.start(n),first);
  await go('prep');
  await key();
  await go('tend');
  await page.keyboard.press('Escape');
  await go(null);
  assert.deepEqual(await inv(first),before,'中断扣料');
  for(const [i,id] of list.entries()){
    const full=i===0||list.length<5;
    const raw=await page.evaluate(n=>galley.start(n),id);
    await go('prep',.18);
    if(full)await take(id+'-prep',true);
    await key();
    await go('pour',.59);
    if(full)await take(id+'-pour',true);
    await go('tend');
    assert.deepEqual(await inv(id),raw);
    await key();
    await go('stir',.744);
    if(full)await take(id+'-stir',true);
    if(await page.evaluate(n=>PP.COOKERY.recipe(n).oven,id)){
      await go('oven',.337);if(full)await take(id+'-closing');
      await go('oven',1.294);if(full)await take(id+'-oven',true);
      assert.deepEqual(await inv(id),raw);
      await key();await go('oven',2.308);if(full)await take(id+'-rising');
    }
    await go('serve',.128);
    await take(id+'-serve',full);
    assert.deepEqual(await inv(id),raw);
    await key();await go('plate',1.002);
    if(full)await take(id+'-plate',true);
    assert.deepEqual(await inv(id),raw);
    await go('finish');
    const done=await inv(id);
    assert.equal(done['d_'+id],raw['d_'+id]+1);
    const uses=await page.evaluate(n=>PP.LIFE.DISH[n].need,id);
    for(const [k,n] of Object.entries(uses))assert.equal(done[k],raw[k]-n,k);
    await go(null);
    assert.deepEqual(await inv(id),done);
    await page.evaluate(({id,done})=>galley.out.settled[id]=done,{id,done});
  }
  const report=await page.evaluate(()=>galley.out);
  fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,null,2));
  return {species,frames:report.frames,gap:report.gap,pairs:report.pairs,served:Object.keys(report.settled).length};
}
async function proof(page){
  try{return await run(page);}
  catch(e){
    const last=await page.evaluate(()=>window.galley?.grab()).catch(()=>null);
    if(last)fs.writeFileSync(path.join(dir,'failed.png'),Buffer.from(last,'base64'));
    await page.screenshot({path:path.join(dir,'overlay.png'),timeout:4500}).catch(()=>{});
    throw e;
  }
}
runPlaytest(proof,{nativeGPU:true,viewport:square?{width:686,height:731}:{width:1134,height:748},setup:async page=>{
  page.setDefaultTimeout(100000);
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;let seed=409219;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);});
}}).catch(e=>{console.error(e.stack||e);process.exitCode=1;});
