// node scripts/test-pixel-identity.cjs [证据目录] [--expand] [--roster]
// --expand 从透明桌宠连续两次展开，留在世界里换主角。--roster 给每一只单独展开收起，每 9 只重开独立档。
// B9-56。只在临时 Chromium 页面切换 2D 主角，不触碰系统输入和个人档案。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {runPlaytest}=require('./playtest-browser.cjs');
const out=path.resolve(process.argv[2]||'../Desktopia-evidence/B9/actors/identity');
const expand=process.argv.includes('--expand'),roster=process.argv.includes('--roster');
if((expand||roster)&&process.env.DESKTOPIA_GPU!=='1')throw Error('展开时需要显卡');
fs.mkdirSync(out,{recursive:true});
const report={roles:[],scenes:[]};
const save=()=>fs.writeFileSync(path.join(out,'identity.json'),JSON.stringify(report,null,2));
const setup=async page=>page.addInitScript(()=>{
  let seed=788;
  Math.random=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  const raf=requestAnimationFrame.bind(window);
  window.requestAnimationFrame=fn=>fn.name==='loop'?0:raf(fn);
});
async function run(page) {
  await page.bringToFront();
  const actors=await page.evaluate(()=>{
    if(window.petAPI||PP.G.isle)throw Error('只能在隔离的 2D 页面运行');
    const {G,Pet,SPECIES}=PP,s=G.save.settings;
    PP.ui.closeAll();PP.setView('top');
    Object.assign(s,{size:2,sceneHidden:false,sceneZ:1.25,quiet:false,autoQuiet:false,sound:false});
    const owned=G.all.filter(p=>!p.d.wild);
    if(owned.length!==1||owned[0].d.id!=='qa-cat')throw Error('临时存档不符合预期');
    const species=Object.keys(SPECIES);
    for(const key of species){
      if(key==='cat')continue;
      const p=Pet.create(key,SPECIES[key].coats[0],'伙伴'+key,{shiny:false});
      Object.assign(p.d,{id:'qa-'+key,ownHome:'castle',scene:PP.scene.fav(p),trust:66,affection:24});
      G.all.push(p);
    }
    PP.syncPets();
    return {species,scenes:PP.WORLD.map(w=>w[0]),family:owned[0].d.name};
  });
  report.count=actors.species.length;
  assert.ok(report.count>=45&&actors.scenes.length>=15,JSON.stringify(actors));
  // 一次用真实名单按钮换角。后续所有品种经同一个命令入口逐个运行，避免大量重复的 UI 绘制。
  await page.waitForFunction(()=>!PP.mainPet().doorBusy());
  await page.evaluate(()=>PP.menuRun('family'));
  await page.locator('.jy-stamp').filter({hasText:'伙伴rabbit'}).locator('[data-act=main]').click();
  assert.equal(await page.evaluate(()=>PP.mainPet()?.d.id),'qa-rabbit');
  report.family=true;
  const install=()=>page.evaluate(()=>{
    const {G,SPR,F}=PP,s=G.save.settings;
    const base=()=>G.all.filter(p=>p.d.id.startsWith('qa-')).map(p=>{
      const {id,species,name,coat,shiny,lop,traits,trust,affection,born}=p.d;
      return {id,species,name,coat,shiny,lop,traits,trust,affection,born};
    });
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
    canvas.width=G.W;canvas.height=G.H;
    const sheet=document.createElement('canvas'),g=sheet.getContext('2d'),portraits={};
    sheet.width=9*104;sheet.height=5*94;
    function hero(id) {
      const p=PP.mainPet();
      if(G.isle||p?.d.id!==id||s.mainId!==id||s.mode==='mini'&&s.miniMain!==id||
       G.all.filter(q=>q.d.id===id).length!==1||G.pets.filter(q=>q===p).length!==1||F.main()!==p||
       s.mode==='mini'&&G.pets.length!==1)throw Error('换角不同步 '+JSON.stringify({id,main:s.mainId,mini:s.miniMain,view:PP.curView(),here:p?.d.id,pets:G.pets.map(q=>q.d.id)}));
      return p;
    }
    function choose(key) {
      const id='qa-'+key;
      PP.menuRun('pet:'+id+':main');
      if(PP.mainPet()?.d.id!==id){
        const p=G.all.find(p=>p.d.id===id);
        throw Error('换角被阻止 '+JSON.stringify({id,door:p?.doorBusy(),action:p?.action,held:p?.held,trip:p?.d.trip,wild:p?.d.wild,hidden:p?.d.hidden}));
      }
      return hero(id);
    }
    function neutral(p) {
      p.interrupt(true);
      Object.assign(p,{x:G.W-202,y:G.ground,anim:'idle',eyes:'open',mouth:'w',t:.48,look:[0,0],facing:1,blinkT:8,blinking:0,petting:0,
        airborne:false,held:false,expr:null,peek:false,inDoor:false,inDen:false,sleeping:false,hat:null,carry:null,
        _backView:false,_stamp:null,_head:null,eyeS:null,headX:0,headY:0,edgePeek:null,thrown:false,heat:0,
        _resume:null,_shown:true,desktopArrival:null,surf:null,doorClip:null,wade:0,outing:null});
    }
    function inspect(p,slot) {
      const sp=p.d.species,scene=PP.curView()==='band';
      neutral(p);
      const sample=remaining=>{
        p.blinking=remaining;p._stamp=null;
        const orig=SPR.drawPet;let props=null;
        SPR.drawPet=opt=>{props=opt;return orig(opt);};
        try {p.render(ctx);}finally{SPR.drawPet=orig;}
        const stamp=p._stamp;
        if(!props||!stamp||props.species!==sp||props.scene!==scene||props.transform||props.hat||props.human||props.traveler||props.anthro)throw Error('桌面形态失配 '+sp);
        if(props.eyes!==SPR.blinkEyes('open',remaining))throw Error('眨眼状态不同步 '+sp);
        return stamp;
      };
      const b=sample(0),half=sample(.11),closed=sample(.06),again=sample(0);
      const equal=(a,b)=>a.w===b.w&&a.h===b.h&&a.d.every((v,i)=>b.d[i]===v);
      if(equal(b,half)||equal(b,closed)||equal(half,closed)||!equal(b,again))throw Error('眨眼未恢复原样 '+sp);
      const q=c=>scene?PP.DIO.qhex(c):c;
      if(b.eyes?.length!==(['camel','gardeneel'].includes(sp)?1:2))throw Error('眼睛数不符 '+sp);
      for (const [x,y,top] of b.eyes){
        let white=0,iris=0,light=0;
        for(let i=x-1;i<=x+1;i++)for(let j=top+1;j<=y+1;j++){
          const c=b.get(i,j);white+=+(c===q('#ffffff'));iris+=+(c===q('#12111b'));light+=+(c===q('#98c9ef'));
        }
        if(white<3||iris<2||light<1)throw Error('眼白、瞳孔或高光缺失 '+sp+' '+JSON.stringify({white,iris,light}));
      }
      // 按实际默认极简 2 倍像素保留每只伙伴的睁眼证据。像素直接取自 Pet.render 的输出。
      if(slot!=null) {
        const x=104*(slot%9),y=94*Math.floor(slot/9);
        g.fillStyle=(slot%2?'#f0dfbf':'#606e7c');g.fillRect(x,y,104,94);
        SPR.blit(g,b,x+20,y+22,2);
        if(['cat','rabbit','fox','penguin','shark'].includes(sp)){
          const mini=document.createElement('canvas');mini.width=mini.height=192;
          SPR.blit(mini.getContext('2d'),b,32,60,4);
          portraits[sp]=mini.toDataURL().split(',')[1];
        }
      }
      return {sp,scene,eyes:b.eyes.length,w:b.w,h:b.h,ink:b.d.filter(Boolean).length};
    }
    window.pixelIdentity={base,inspect,hero,choose,neutral,sheet,portraits};
  });
  await install();
  const first=await page.evaluate(()=>pixelIdentity.base());
  for(const [slot,key] of actors.species.entries()) {
    const check=await page.evaluate(({key,slot})=>{
      const qa=pixelIdentity;return qa.inspect(qa.choose(key),slot);
    },{key,slot});
    report.roles.push(check);
  }
  const sheet=await page.evaluate(()=>pixelIdentity.sheet.toDataURL());
  fs.writeFileSync(path.join(out,'roles-2x.png'),Buffer.from(sheet.split(',')[1],'base64'));
  const originals=await page.evaluate(()=>pixelIdentity.portraits);
  for(const [sp,bytes] of Object.entries(originals))fs.writeFileSync(path.join(out,sp+'-mini.png'),Buffer.from(bytes,'base64'));
  save();
  await page.evaluate(()=>{PP.setView('band');PP.debug.render();});
  for(const [i,id] of actors.scenes.entries()) {
    const result=await page.evaluate(({keys,id})=>{
      const {scene:S,G}=PP,qa=pixelIdentity;
      if(S.view()!==id)S.go(id);
      for(let k=0;k<14;k++)S.update(1/30);
      PP.debug.render();
      if(S.view()!==id||PP.curView()!=='band'||G.isle)throw Error('未进桌面风景 '+id);
      const roles=keys.map((key,i)=>{
        const p=qa.choose(key);
        if(p.d.scene!==id)throw Error('主角未随场景 '+key+' '+id);
        const role=qa.inspect(p),portrait=p._stamp.d.join('|');
        qa.choose(keys.length>1?keys[(i+1)%keys.length]:key==='cat'?'dog':'cat');
        if(PP.mainPet()===p||!G.pets.includes(p))throw Error('切换后原伙伴未留在原处 '+key);
        qa.inspect(p);
        if(p._stamp.d.join('|')!==portrait)throw Error('换角前后同姿态像素不同 '+key+' '+id);
        return {...role,samePixels:true};
      });
      return {id,roles};
    },{keys:actors.species.filter((_,k)=>k%actors.scenes.length===i),id});
    report.scenes.push(result);save();
  }
  assert.equal(report.scenes.flatMap(s=>s.roles).length,report.count);
  const reopen=async expected=>{
    await page.reload();
    await page.waitForFunction(()=>window.PP?.started,null,{polling:40});
    await install();
    const state=await page.evaluate(id=>{
      const qa=pixelIdentity,p=qa.hero(id);
      return {base:qa.base(),id:p.d.id,view:PP.curView()};
    },expected.id);
    assert.deepEqual(state,expected);
    return {id:state.id,view:state.view,count:state.base.length};
  };
  if(expand) {
    // 沿用同一批伙伴，以真实的展开、换角、收起与渲染入口检查串形、换色和重复。
    report.transitions=await page.evaluate(async()=>{
      const P=PP,I=P.isle,G=P.G,s=G.save.settings,qa=pixelIdentity,frames=[];
      if(!P.g3.init()||!await P.g3.fullWorld())throw Error('无法进入 3D');
      const gl=P.g3.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
      const driver=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
      if(/swiftshader|warp|software|llvmpipe|basic render/i.test(driver))throw Error('仅检测到软件渲染');
      Object.assign(s,{fpMouse:false,fpFull:true,fpDist:7,worldHigh:false,fpKeysHide:true,fpQ:'fine',islePix:false});
      G.save.flags.journalWelcome=1;
      const cv=document.createElement('canvas');cv.width=G.W;cv.height=G.H;
      const c=cv.getContext('2d');
      const portrait=(p)=>{
        qa.inspect(p);
        return p._stamp.d.join('|');
      };
      for(const [view,keys] of [['top',['cat','rabbit','hedgehog','otter']],['top',['dog','penguin','fox','shark']]]) {
        P.setView(view);
        const heads=keys.map(sp=>{
          const p=qa.choose(sp);return {p,pixels:portrait(p)};
        });
        qa.choose(keys[0]);
        if(!P.JOURNEY.enter(true))throw Error('展开失败 '+view);
        const f=I.fpState();f._actorProbe=true;
        for(const [i,{p}] of heads.entries()){
          const id=p.d.id,sp=p.d.species;
          if(i)P.menuRun('pet:'+id+':main');
          f.last=performance.now();I.renderBack(c);I.renderFront(c);
          if(f._herr||f._err||gl.getError()||!f._hero?.humanoid||f._heroReport?.species!==sp||f.p!==p||
            P.mainPet()!==p||!P.fpOwns(p)||G.pets.filter(q=>P.fpOwns(q)).length!==1||G.all.filter(q=>q.d.id===id).length!==1)
            throw Error('三维主角身份或身体错误 '+sp+' '+(f._herr||f._err||''));
          frames.push({view,sp,height:P.PROTAGONIST.height(p),eye:f._heroReport.eye});
        }
        const {p,pixels}=heads.at(-1);
        if(!P.JOURNEY.fold()||P.curView()!==view||P.mainPet()!==p||G.isle||I.fpOn())throw Error('收起身份丢失 '+view);
        for(const {p:p0,pixels:ref} of heads){
          if(qa.choose(p0.d.species)!==p0||portrait(p0)!==ref)throw Error('收起后像素改变 '+p0.d.species);
        }
        if(portrait(p)!==pixels)throw Error('收起后主角衣物泄漏 '+view);
      }
      return {driver,frames};
    });
    save();
  }
  if(roster){
    const tally=report.roster={frames:[],batches:[],pictures:[]};
    const examples=['cat','rabbit','fox','penguin','shark'];
    for(let start=0;start<actors.species.length;start+=9){
      const keys=actors.species.slice(start,start+9);
      const driver=await page.evaluate(async()=>{
        const P=PP,I=P.isle,G=P.G,s=G.save.settings,qa=pixelIdentity;
        if(!P.g3.init()||!await P.g3.fullWorld())throw Error('无法进入 3D');
        const gl=P.g3.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
        const gpu=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
        if(/swiftshader|warp|software|llvmpipe|basic render/i.test(gpu))throw Error('仅检测到软件渲染');
        Object.assign(s,{fpMouse:false,fpFull:true,fpDist:7,worldHigh:false,fpKeysHide:true,
          fpQ:'fine',fpAdaptive:false,islePix:false,weather:'clear',fpMap:false});
        G.save.flags.journalWelcome=1;
        const base=P.env.get(); // 各批次采用相同日光，检验毛色。
        P.env.get=()=>({...base,time:{...base.time,phase:'day',hour:12,light:1},fx:{}});
        const cv=document.createElement('canvas');cv.width=G.W;cv.height=G.H;
        const c=cv.getContext('2d'),snap=()=>{
          // 只记录场景内真实渲染的视口，桌面透明留白不会被 JPEG 合成黑边。
          const area=I.rect(),view=document.createElement('canvas');
          view.width=area.vw;view.height=area.vh;
          view.getContext('2d').drawImage(cv,-area.vx0,-area.vy0);
          return view.toDataURL('image/jpeg',.956).split(',')[1];
        };
        const render=f=>{
          f.last=performance.now();c.clearRect(0,0,cv.width,cv.height);I.renderBack(c);I.renderFront(c);
          if(f._herr||f._err||f._petError||gl.getError()||gl.isContextLost())throw Error('渲染失败 '+f.p.d.species+' '+(f._herr||f._err||f._petError||''));
        };
        window.onceAround=({sp,view,photo})=>{
          P.setView(view);
          const p=qa.choose(sp),d=p.d,id=d.id;
          qa.inspect(p);
          const previous=p._stamp.d.join('|'),proof={};
          if(photo){
            const image=document.createElement('canvas');image.width=image.height=192;
            P.SPR.blit(image.getContext('2d'),p._stamp,32,60,4);
            proof.original=image.toDataURL().split(',')[1];
          }
          if(!P.JOURNEY.enter(true))throw Error('未能展开 '+sp);
          const f=I.fpState();f._actorProbe=true;
          f.camD=s.fpDist=4.55;f.boom=0;f._cam=f._camT=null;
          render(f);
          const hero=f._hero,who=f._heroReport;
          if(!hero?.humanoid||who?.species!==sp||hero.frame.p!==p||f.p!==p||
            P.mainPet()!==p||!P.fpOwns(p)||G.pets.filter(q=>P.fpOwns(q)).length!==1||
            G.all.filter(q=>q===p||q.d.id===id).length!==1||hero.frame.rig.style.coat!==d.coat)
            throw Error('展开换角不一致 '+sp);
          const row={sp,view,id,coat:d.coat,name:d.name,hero:who.species,height:P.PROTAGONIST.height(p),eye:who.eye};
          if(photo){
            // 先记录游戏跟随镜头，再另存一张绕到角色前方的检查照。仅更换观察点。
            proof.follow=snap();
            const draw=P.g3.draw,[u,v,z]=hero.frame.origin,a=hero.frame.yaw-2.948,distance=row.height*.438;
            const inspection={eye:[u-distance*Math.cos(a),v-distance*Math.sin(a),z+row.height*.685],
              yaw:a,pitch:-.176,fov:1.052};
            P.g3.draw=function(models,config,...args){
              if(config?.fp?.eye)config={...config,fp:{...config.fp,...inspection}};
              return draw.call(this,models,config,...args);
            };
            try{render(f);proof.inspection=snap();}
            finally{P.g3.draw=draw;}
          }
          if(!P.JOURNEY.fold()||P.curView()!==view||G.isle||I.fpOn()||qa.hero(id)!==p)
            throw Error('收起后身份错误 '+sp);
          qa.inspect(p);
          if(p._stamp.d.join('|')!==previous)throw Error('收起后同姿态像素不同 '+sp);
          return {row:{...row,returned:true,samePixels:true},proof};
        };
        return gpu;
      });
      for(const [i,sp] of keys.entries()){
        const view='top',photo=examples.includes(sp);
        const {row,proof}=await page.evaluate(args=>onceAround(args),{sp,view,photo});
        tally.frames.push(row);
        if(photo){
          for(const [name,data] of Object.entries(proof)){
            const file=sp+'-'+name+(name==='original'?'.png':'.jpg');
            fs.writeFileSync(path.join(out,file),Buffer.from(data,'base64'));
          }
          tally.pictures.push(sp);
        }
        save();
      }
      const checkpoint=await page.evaluate(()=>{
        const p=PP.mainPet();PP.save.write();
        return {base:pixelIdentity.base(),id:p.d.id,view:PP.curView()};
      });
      assert.equal(checkpoint.id,'qa-'+keys.at(-1));
      assert.deepEqual(checkpoint.base,first);
      const restored=await reopen(checkpoint);
      tally.batches.push({driver,keys,restored});save();
      console.log('已重开',tally.frames.length,restored.view,restored.id);
    }
    assert.deepEqual(tally.frames.map(x=>x.sp),actors.species);
    assert.equal(new Set(tally.frames.map(x=>x.id)).size,report.count);
    assert.equal(tally.pictures.length,examples.length);
  }
  const last=await page.evaluate(()=>{
    PP.setView('top');const p=pixelIdentity.choose('rabbit');
    PP.save.write();
    return {base:pixelIdentity.base(),id:p.d.id,view:PP.curView()};
  });
  assert.deepEqual(last.base,first);assert.equal(last.view,'top');
  report.restart=await reopen(last);save();
  return {count:report.count,scenes:report.scenes.length,restart:report.restart,
    roster:report.roster?.frames.length,batches:report.roster?.batches.length};
}
runPlaytest(run,{setup,viewport:{width:992,height:644},persistOnReload:true}).catch(e=>{report.failure=String(e);save();console.error(e);process.exitCode=1;});
