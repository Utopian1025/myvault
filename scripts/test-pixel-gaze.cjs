// 只用隔离的 Playwright 页面。模拟敲键经过浏览器键盘事件，观察游戏最终画布与真实角色像素。
// node scripts/test-pixel-gaze.cjs ../Desktopia-evidence/B9/actors/gaze
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const out=path.resolve(process.argv[2]||'../Desktopia-evidence/B9/actors/gaze');
const compare=process.argv[3]; // 可指定另一份角色源码目录，仅用于对照。
fs.mkdirSync(out,{recursive:true});
const png=(name,data)=>fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(data.split(',')[1],'base64'));
const setup=async page=>{
  if(compare)for(const file of ['pet','sprites','beasts'])await page.route('**/js/'+file+'.js*',
    r=>r.fulfill({path:path.resolve(compare,file+'.js'),contentType:'application/javascript'}));
  await page.addInitScript(()=>{
    const raf=requestAnimationFrame;
    window.requestAnimationFrame=cb=>cb.name==='loop'?(window.__paused=cb,0):raf(cb);
  });
};
async function play(page) {
  await page.bringToFront();
  await page.waitForFunction(()=>!!window.__paused);
  const result={samples:[],quick:[],shots:[]};
  await page.evaluate(()=>{
    if (window.petAPI) throw Error('只能在隔离浏览器运行');
    const {G,F}=PP,s=G.save.settings;
    PP.ui.closeAll();
    Object.assign(s,{isle:false,taskbar:false,quiet:false,autoQuiet:false,sound:false,size:4,sceneZ:1.4,names:'hover'});
    PP.setMode('mini',true);
    const p=PP.mainPet();
    const wall=Date.now()-performance.now();
    let time=performance.now();
    Date.now=()=>wall+time;
    Object.defineProperty(performance,'now',{value:()=>time,configurable:true});
    const advance=ms=>{time+=ms;};
    const art=document.createElement('canvas');
    art.width=4*282;art.height=4*212;
    const a=art.getContext('2d');
    const stage=document.querySelector('#stage');
    function start(sp,label) {
      advance(1000); p.interrupt(true);
      F.pomoStop(); F.keys.length=0; F.clearCap?.();
      Object.assign(s,{quiet:label==='quiet',autoQuiet:label==='work'});
      if(label==='work') for(let i=12;i>0;i--) F.keys.push(Date.now()-i*700);
      if(label==='band') {
        const top=PP.menuModel(null,true).find(x=>Array.isArray(x.sub)&&x.sub.some(it=>it.id==='settings'));
        const item=top.sub.find(it=>it.id==='settings');
        const before=PP.curView();
        PP.ui.command(item.id); // 与 window.petAPI.onTray 订阅的回调一致
        const look=document.querySelector('select.desklook');
        const choices=Array.from(look?.options||[],o=>o.value);
        PP.ui.closePanel();
        if(choices.includes('band')||choices.includes('full'))throw Error('极简模式仍有背景选项');
        // 2D 原画继续在内置场景色板下核验，不经已取消的桌宠背景入口。
        PP.setView('band');
        faceQA.tray={before,top:top.label,item:item.label,id:item.id,after:PP.curView(),
          scene:PP.scene.active(),choices,checked:!choices.includes('band')&&s.deskLook!=='band',
          mode:s.mode,isle:!!s.isle,firstPerson:!!PP.fpOn,view:PP.scene.view()};
      } else PP.setMode('mini',true);
      p.interrupt(true);
      Object.assign(p.d,{species:sp,coat:PP.SPECIES[sp].coats[0],shiny:false,custom:null,outfit:'',note:''});
      Object.assign(p,{anim:'idle',eyes:'open',mouth:'w',x:G.W-208,y:G.ground,t:.27,facing:1,held:false,airborne:false,inDoor:false,
        outing:null,inDen:false,isleHide:false,sleeping:false,expr:null,petting:0,purr:0,heat:0,look:[0,0],eyeS:null,hat:null,bubble:null,
        blinkT:5,blinking:0,pawStep:0,peek:false,wade:0,surf:null,thrown:false,transit:false,target:null,leftBeat:false,lastBeat:null,
        edgePeek:null,jy:0,jsk:0,tsw:0,touchPose:null,_resume:null,sulk:0,dizzy:0,carry:null,hunting:false,_head:null,_stamp:null});
      if (label==='band') {
        const [l,r]=PP.scene.vzone();p.x=(l+r)*.5;p.y=p.floor;
      }
      G.hoverPet=null;G.mouse.onScreen=false; G.particles.length=0;
      p.run('idle',PP.ACTIONS.idle);
      document.activeElement?.blur();PP.debug.render();
    }
    function shot(i) {
      PP.debug.render();
      const x=282*(i%4),y=212*Math.floor(i/4);
      a.fillStyle=(i+Math.floor(i/4))%2?'#e4d8ba':'#57737d';a.fillRect(x,y,282,212);
      a.drawImage(stage,Math.round(p.x-141),Math.round(p.y-194),282,212,x,y,282,212);
    }
    function inspect(dt) {
      advance(dt);
      p.updateLook(dt/1000);PP.debug.render();
      const b=p._stamp,glint=s.mode==='band'?PP.DIO.qhex('#98c9ef'):'#98c9ef';
      const eyes=(b?.eyes||[]).map(([x,y,top])=>{
        for(let j=top;j<=y+1;j++)for(let i=x-1;i<=x+1;i++)if(b.get(i,j)===glint)return i-x;
        return null;
      });
      return {sp:p.d.species,mode:s.mode,working:F.working(),quiet:s.quiet,anim:p.anim,phase:p.keyPhase,
        aim:p.look.map(v=>Math.round(v*100)/100),eyes,chat:!!p.bubble};
    }
    window.faceQA={G,p,F,s,advance,start,shot,art,inspect};
  });
  const start=(sp,mode)=>page.evaluate(([sp,mode])=>faceQA.start(sp,mode),[sp,mode]);
  const press=async(key,dt=48)=>{
    await page.keyboard.press(key);
    return page.evaluate(ms=>faceQA.inspect(ms),dt);
  };
  for (const [r,[mode,sp]] of [['mini','cat'],['work','rabbit'],['quiet','otter'],['band','deer']].entries()) {
    await start(sp,mode);
    await page.evaluate(i=>faceQA.shot(i),r*4);
    const a=await press('a');
    result.samples.push(a);
    await page.evaluate(i=>faceQA.shot(i),r*4+1);
    await page.evaluate(i=>{faceQA.inspect(64);faceQA.shot(i);faceQA.inspect(200);},r*4+2);
    const z=await press('z');
    result.samples.push(z);
    await page.evaluate(i=>faceQA.shot(i),r*4+3);
    await page.screenshot({path:path.join(out,mode+'-Z.png')});
    result.shots.push(mode+'-Z');
  }
  png('contacts',await page.evaluate(()=>faceQA.art.toDataURL()));
  result.tray=await page.evaluate(()=>faceQA.tray);
  png('desktops',await page.evaluate(()=>{
    const el=document.createElement('canvas');
    el.width=faceQA.art.width;el.height=3*212;
    el.getContext('2d').drawImage(faceQA.art,0,0);
    return el.toDataURL();
  }));
  await start('fox','quiet');
  for(const k of ['d','1','Enter','ArrowRight','Space']) {
    result.quick.push(await press(k));
    await page.evaluate(()=>faceQA.inspect(72));
  }
  await page.screenshot({path:path.join(out,'quiet-space.png')});
  result.shots.push('quiet-space');
  await start('cat','work');
  result.idle=await page.evaluate(()=>{
    const {G,p,advance,F}=faceQA;
    p.eyeS=null;p.anim='idle';p.partner=null;G.mouse.onScreen=false;G.ambient.bug={x:p.x-110,y:p.y-110};
    const idle=new Set();
    for(let i=0;i<180;i++){advance(1000/30);p.updateLook(1/30);idle.add(p.look.map(v=>Math.round(v*10)).join(','));}
    const work=F.working();
    p.anim='eat';
    Object.assign(G.mouse,{onScreen:true,x:p.x+170,y:p.y-250,lastMove:Date.now()});
    for(let i=0;i<12;i++){advance(1000/30);p.updateLook(1/30);}
    return {work,distinct:idle.size,meal:p.look.map(v=>Math.round(v*100)/100)};
  });
  await start('dog','mini');
  result.follow=await page.evaluate(()=>{
    const {G,p,advance}=faceQA;
    const follow=[];
    for(const dir of [-1,1]) {
      Object.assign(G.mouse,{onScreen:true,x:p.x+dir*120,y:p.y-17*G.S,lastMove:Date.now()});
      for(let i=0;i<9;i++) {
        advance(1000/30); p.updateLook(1/30);
        if(i===3||i===8)follow.push([p.facing,Math.round(p.look[0]*100)/100]);
      }
    }
    return follow;
  });
  // 与用户在宠物上选择喂食/喂水走同一命令，核对实际画布和动作结束后清场。
  const meal=await page.evaluate(()=>{
    const {p,start,advance,F}=faceQA;
    const el=document.createElement('canvas'),a=el.getContext('2d');
    const cases=[['cat','feed'],['rabbit','feed'],['camel','water'],['dog','water']];
    el.width=5*194;el.height=cases.length*164;
    const stage=document.querySelector('#stage');
    const logs=cases.map(([sp,cmd],r)=>{
      start(sp,'quiet');p.n.hunger=p.n.thirst=32;
      const id='pet:'+p.d.id+':'+cmd;
      PP.ui.command(id);
      const frames=[];
      for(let k=1;k<=86;k++){
        advance(1000/30);PP.interactTick(1/30);PP.typingTick();p.update(1/30);
        if(![5,21,25,31,86].includes(k))continue;
        PP.debug.render();
        const x=194*frames.length,y=r*164;
        a.fillStyle=(r+frames.length)%2?'#eee0c6':'#597581';
        a.fillRect(x,y,194,164);
        a.drawImage(stage,Math.round(p.x-97),Math.round(p.y-154),194,164,x,y,194,164);
        const b=p._stamp;
        frames.push({k,wild:!!p.d.wild,eco:p.ecoTask?.kind??null,isle:!!PP.G.isle,mode:PP.G.save.settings.mode,back:!!p._backView,transform:p.transform,mouth:p.mouth,head:b.head,action:p.action,anim:p.anim,bowl:b.d.includes(cmd==='feed'?'#bd6345':'#3a8584'),chat:!!p.bubble});
      }
      return {sp,cmd,frames,filled:(cmd==='feed'?p.n.hunger:p.n.thirst)>95};
    });
    return {logs,art:el.toDataURL()};
  });
  result.meals=meal.logs;
  png('meals',meal.art);
  fs.writeFileSync(path.join(out,'gaze.json'),JSON.stringify(result,null,2));
  if(!compare) {
    for (const [i,s] of result.samples.entries()) {
      assert.equal(s.anim,'type');assert.equal(s.phase,i%2?3:1);
      assert.ok(s.aim[1]>.52&&s.eyes.length===2&&s.eyes.every(dx=>dx===(i%2?1:-1)),JSON.stringify(s));
      assert.equal(s.working,i===2||i===3);assert.equal(s.quiet,i===4||i===5);
      assert.equal(s.chat,false);
    }
    for(const m of result.meals){
      assert.ok(m.filled&&m.frames.every(f=>!f.chat),JSON.stringify(m));
      assert.deepEqual(m.frames.map(f=>f.bowl),[false,true,true,true,false],JSON.stringify(m));
    }
    const t=result.tray;
    assert.ok(t.before==='top'&&t.after==='band'&&t.mode==='band'&&t.scene&&t.checked&&!t.firstPerson,JSON.stringify(t));
    for(const s of result.quick.slice(1)) {
      assert.ok(s.quiet&&s.anim==='type'&&Math.abs(s.aim[0])<.32&&s.aim[1]>.52&&!s.chat);
    }
    assert.ok(result.idle.work&&result.idle.distinct===1&&result.idle.meal[1]>.52);
    assert.deepEqual(result.follow.map(x=>x[0]),[1,-1,-1,1]);
  }
  return result;
}
runPlaytest(play,{setup,viewport:{width:1120,height:720}}).catch(e=>{console.error(e);process.exitCode=1;});
