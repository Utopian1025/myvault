// node scripts/test-pixel-clear.cjs [目录]
// 临时浏览器档 + 内存桥。测实际渲染、事件与发给原生的穿透开关，不碰用户的窗口或系统输入。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const entry=pathToFileURL(path.resolve(__dirname,'../renderer/index.html')).href;
const dir=path.resolve(process.argv[2]||'../Desktopia-evidence/B9/clear');
fs.mkdirSync(dir,{recursive:true});
const report={shots:[],edges:[],events:[],profiles:[],checks:[],errors:[]};
const write=()=>fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,null,2));
function check(pass,label,details){assert.ok(pass,label+' '+JSON.stringify(details??''));report.checks.push(label);write();}
async function run(page,platform){
  await page.route(/^https?:/i,route=>route.abort());
  page.on('pageerror',e=>{report.errors.push(String(e));write()});
  await page.addInitScript(platform=>{
    const key='pixelpets.save.v1',fake=window.deskQA={events:[],bar:false};
    window.petAPI={
      platform,load:async()=>{
        const old=sessionStorage.getItem('import-test');
        sessionStorage.removeItem('import-test');
        return old||localStorage.getItem(key);
      },save:s=>localStorage.setItem(key,s),
      setInteractive(v){fake.hit=v;fake.events.push([Date.now(),v]);},
      setBarMode:async on=>{fake.bar=on;return on&&!fake.fail?{h:44}:null;},
      barScan:async()=>({w:innerWidth,free:[[0,Math.floor(innerWidth*.48)]]}),
      onCursor(){},onIdle(){},onHotkey(){},onTray(){},setTrayMenu(){},setOnTop(){}
    };
  },platform);
  const naming=id=>platform+'-'+id;
  const hero=async()=>{
    await page.waitForFunction(()=>{
      const p=window.PP?.started&&PP.mainPet();
      return p&&!p.inDoor&&!p.held&&!p.doorBusy?.()&&p._stamp;
    },null,{timeout:18000});
  };
  const rest=async()=>{await page.mouse.move(8,10);await page.waitForTimeout(860);};
  const image=async id=>page.screenshot({path:path.join(dir,naming(id)+'.png'),omitBackground:true});
  // 测截图的真实合成结果。画布透明但 CSS、伪元素、任务栏或旧 DOM 仍有底色也会失败。
  const snap=async(id,scale,allowed=0)=>{
    await rest();await hero();
    const buffer=await image(id);
    const row=await page.evaluate(async({bytes,id})=>{
      const blob=new Blob([Uint8Array.from(atob(bytes),v=>v.charCodeAt(0))],{type:'image/png'});
      const bmp=await createImageBitmap(blob),c=document.createElement('canvas'),ctx=c.getContext('2d');
      c.width=bmp.width;c.height=bmp.height;ctx.drawImage(bmp,0,0);
      const a=ctx.getImageData(0,0,c.width,c.height).data,d=c.width/innerWidth;
      let left=c.width,right=0,top=c.height,bottom=0,n=0;
      for(let i=3;i<a.length;i+=4)if(a[i]){
        const k=(i-3)/4,x=k%c.width,y=Math.floor(k/c.width);
        left=Math.min(x,left);right=Math.max(x,right);top=Math.min(y,top);bottom=Math.max(y,bottom);n++;
      }
      const G=PP.G,p=PP.mainPet(),s=G.save.settings;
      const controls=[...document.querySelectorAll('#ui>*')].filter(e=>PP.seen(e)&&e.offsetWidth&&e.offsetHeight).map(e=>e.className);
      return {id,dpr:d,screen:[innerWidth,innerHeight],scale:G.S,actor:p.d.id,mode:s.mode,view:PP.curView(),
        x:p.x,y:p.y,count:G.pets.length,hit:deskQA.hit,active:PP.scene.active(),controls,
        coverage:n/(c.width*c.height),pixels:n,rect:[left/d,top/d,right/d,bottom/d],span:[(right-left+1)/d,(bottom-top+1)/d]};
    },{bytes:buffer.toString('base64'),id:naming(id)});
    report.shots.push(row);write();
    check(row.mode==='mini'&&row.count===1&&!row.active&&!row.hit&&row.controls.length===0,row.id+' 桌面无常驻图层且远处可穿透',row);
    check(row.pixels>60&&row.span[0]<=43*row.scale+allowed&&row.span[1]<=44*row.scale+allowed&&
      row.rect[0]<=row.x+10&&row.rect[2]>=row.x-10&&Math.abs(row.rect[3]-row.y)<=15*row.scale&&(!scale||row.scale===scale),
      row.id+' 所有非透明像素仅在动物足点附近',row);
    return row;
  };
  const hover=async()=>{
    await hero();
    for(let i=0;i<3;i++){
      const pos=await page.evaluate(()=>{const p=PP.mainPet();return [p.x,p.y-11*PP.G.S]});
      await page.mouse.move(...pos);await page.waitForTimeout(525);
      if(await page.locator('.hoverbar button').count()===3)break;
    }
    return page.evaluate(()=>{
      const p=PP.mainPet(),buttons=[...document.querySelectorAll('.hoverbar button')];
      const r=document.querySelector('.hoverbar')?.getBoundingClientRect();
      if(!r)throw Error('未出现入口，当前 '+p.action);
      // 同处旧版悬停保护矩形中、又远离实际宠物和按钮的桌面空白。
      const edge=[r.left+5,r.right-5].sort((x,y)=>Math.abs(y-p.x)-Math.abs(x-p.x))[0];
      return {x:p.x,y:p.y,hit:deskQA.hit,bridge:[edge,p.y-4],buttons:buttons.map(b=>{
        const v=b.getBoundingClientRect();
        return {key:b.dataset.h,title:b.innerText.trim(),x:v.x,y:v.y,w:v.width,h:v.height,
          center:document.elementFromPoint(v.left+v.width*.5,v.top+v.height*.5)?.closest('button')===b};
      })};
    });
  };
  async function testHover(id){
    const data=await hover();data.id=naming(id);report.edges.push(data);write();
    check(data.hit&&data.buttons.map(b=>b.title).join('|')==='展开世界|照料|水晶球'&&data.buttons.every(b=>
      b.center&&b.x>=0&&b.y>=0&&b.x+b.w<=page.viewportSize().width+1&&b.y+b.h<=page.viewportSize().height+1),data.id+' 宠物与三个入口可点击、无裁切',data);
    await image(id);
    await page.mouse.move(...data.bridge);await page.waitForTimeout(85);
    const gap=await page.evaluate(()=>({hit:deskQA.hit,ring:!!document.querySelector('.hoverbar'),hover:!!PP.G.hoverPet}));
    data.gap=gap;
    check(!gap.hit&&!gap.hover&&gap.ring,data.id+' 按钮仍可见时旁边空白可穿透',data);
    const b=data.buttons.at(-1);await page.mouse.move(b.x+b.w/2,b.y+b.h/2);await page.waitForTimeout(80);
    check(await page.evaluate(()=>deskQA.hit),data.id+' 移到水晶球后恢复交互');
    await rest();
  }
  await page.goto(entry);await hero();await page.waitForTimeout(1240);
  const start=await snap('first',2);await testHover('hover');
  const at=await hover();
  await page.mouse.dblclick(at.x,at.y-11*start.scale);
  const trick=await page.evaluate(()=>({action:PP.mainPet().action,id:PP.mainPet().d.id,view:PP.curView(),isle:!!PP.G.isle}));
  report.events.push(trick);
  check(trick.action==='trick'&&trick.id===start.actor&&trick.view===start.view&&!trick.isle,
    platform+' 双击伙伴表演才艺，继续留在桌面',trick);
  await image('trick');await page.mouse.move(8,10);
  await page.waitForFunction(()=>PP.mainPet().action!=='trick',null,{timeout:9000});await rest();
  await page.evaluate(()=>{const s=PP.G.save.settings;Object.assign(s,{quiet:true,autoQuiet:false,sound:false});s.rem.chime=false;PP.F.syncQuiet(true)});
  // 睡眠时不应因为键盘输入而被强制唤醒。用隔离档分别检查睡眠与清醒。
  await page.evaluate(()=>{
    const p=PP.mainPet();
    p.n.energy=48;p.n.hunger=90;p.n.bladder=90;
    if(!p.sleeping){p.interrupt(true);p.run('sleep',PP.ACTIONS.sleep);}
  });
  await page.waitForFunction(()=>PP.mainPet()?.sleeping,null,{timeout:32000});
  await page.keyboard.press('g');
  check(await page.evaluate(()=>{const p=PP.mainPet();return p.sleeping&&p.anim!=='type';}),platform+' 睡眠中敲键不叫醒伙伴');
  await page.evaluate(()=>{
    const p=PP.mainPet();p.interrupt(true);p.n.energy=95;
    PP.G.save.settings.sleepMode={on:false};
    p.run('idle',PP.ACTIONS.idle);
  });
  // 清醒且空闲时只发一次真实 J，仍经窗口事件、宠物行为和键爪渲染。
  await page.waitForFunction(()=>{
    const p=PP.mainPet();
    return p&&!p.held&&!p.sleeping&&!p.peek&&!p.doorBusy()&&!p.petting&&p.target==null&&
      (!p.action||['idle','cornerWalk','trail'].includes(p.action));
  },null,{timeout:22500});
  await page.keyboard.press('j');
  await page.waitForFunction(()=>PP.mainPet().anim==='type',null,{timeout:3500});
  const type=await page.evaluate(()=>({anim:PP.mainPet().anim,action:PP.mainPet().action,hit:deskQA.hit,
    phase:PP.mainPet().keyPhase,now:PP.mainPet().lastBeat===PP.G.user.lastKey||Math.abs(PP.mainPet().lastBeat-PP.G.user.lastKey)<35}));
  check(type.phase!=null&&type.now,platform+' J 按下当拍驱动键爪',type);
  report.events.push(type);check(type.anim==='type'&&!type.hit,platform+' 安静模式保留真实按键动作');await image('key');
  await page.waitForFunction(()=>PP.mainPet().anim!=='type',null,{timeout:5000});
  await snap('after-key',2);
  await page.evaluate(()=>{const {G,F}=PP;G.user.lastActive=Date.now();G.save.settings.rem.water=1;F.lastWater=Date.now()-120000;F.second();});
  const reminder=await page.evaluate(()=>{
    const p=PP.mainPet();
    return {bubble:p.bubble?.kind,text:p.bubble?.text||'',toast:document.getElementById('ui').innerText,quiet:PP.F.hushed(),hit:deskQA.hit};
  });
  report.events.push(reminder);check(reminder.quiet&&!reminder.hit&&(reminder.bubble==='remind'||/喝水/.test(reminder.toast)),platform+' 安静模式仍传递喝水提醒',reminder);
  await image('reminder');
  const original=await page.evaluate(()=>{PP.save.write();return JSON.parse(localStorage.getItem('pixelpets.save.v1'))});
  // 仍然从真实 load 入口读回，不用 setter 伪装迁移结果。
  for(const [mode,size] of [['band',1],['clear',4],['full',2]]){
    const saved=structuredClone(original);
    const point={id:'academy',u:42.5,v:49.5,z:.25,lv:1,yaw:.34,pitch:.09,swim:false};
    Object.assign(saved.settings,{size,mode,lastMode:'band',isle:false,miniMain:'old-stale-id',lastMini:'top',deskLook:'band',scene:'forest',
      worldPoint:point,sceneHidden:false,decor:{forest:[{k:'mushroom',x:.43,z:.78}]}});
    await page.evaluate(data=>{sessionStorage.setItem('import-test',JSON.stringify(data))},saved);
    await page.reload();await hero();await page.waitForTimeout(790);
    const info=await page.evaluate(()=>{
      const G=PP.G,s=G.save.settings,p=PP.mainPet();
      return {view:PP.curView(),mode:s.mode,lastMode:s.lastMode,actor:p.d.id,mini:s.miniMain,desk:s.deskLook,old:s.worldPoint,
        scene:s.scene,decor:s.decor.forest,pets:G.all.filter(q=>q.d.id===p.d.id).length,main:s.mainId,coat:p.d.coat};
    });
    report.profiles.push(info);
    check(info.mode==='mini'&&info.view==='top'&&info.desk==='top'&&!info.lastMode&&info.actor===start.actor&&info.actor===info.main&&
      info.mini===info.main&&info.pets===1&&info.scene==='forest',platform+' 旧 '+mode+' 迁移到透明桌宠且身份唯一',info);
    assert.deepEqual(info.old,point);assert.deepEqual(info.decor,saved.settings.decor.forest);
    const ends=await page.evaluate(()=>PP.miniZone());
    check(ends[0]>=16*size&&ends[1]<=page.viewportSize().width-16*size&&ends[0]<=ends[1],
      platform+' '+size+' 倍散步两端给原始动物留足尾巴空间',ends);
    await snap(mode,size);await testHover(mode+'-hover');
  }
  if(platform==='win32'){
    await page.evaluate(()=>PP.setView('in'));
    await page.waitForFunction(()=>PP.G.bar?.h===44);
    await page.waitForTimeout(480);
    await snap('docked',0);
    await page.evaluate(()=>PP.setView('top'));
    await page.waitForFunction(()=>!PP.G.bar);
    await page.evaluate(()=>{deskQA.fail=true;PP.setView('in');});
    await page.waitForFunction(()=>PP.curView()==='top'&&!PP.G.bar);
    await page.waitForTimeout(2480);
    check(await page.evaluate(()=>!PP.G.save.settings.taskbar&&PP.G.save.settings.lastMini==='top'&&PP.G.save.settings.deskLook==='top'),'无法停靠时恢复到任务栏上方');
    await snap('undocked',2);
  }
  const old=await page.evaluate(()=>{
    const before=PP.scene.view();
    PP.scene.go('lake');PP.scene.enter('fox');PP.scene.edit(true);
    PP.ui.overview();
    const list=!!document.querySelector('.journey-family');
    PP.ui.closeAll();
    return {before,after:PP.scene.view(),inside:PP.scene.inside(),list,mode:PP.curView(),editing:!!PP.G.editing};
  });
  check(old.list&&old.mode==='top'&&!old.inside&&!old.editing&&old.after===old.before,platform+' 旧场景点击不会擅自恢复桌面底图，名册仍可查看',old);
  // 独立小景仍须绘制真正落入场景范围的雪。用深底单独采样前景，排除树冠和白色动物。
  await page.evaluate(()=>{
    Object.assign(PP.G.save.settings,{weather:'heavysnow',seasonFix:'winter'});
    PP.env.invalidate();PP.setView('band',true);
    window.readFlakes=()=>{
      const c=document.createElement('canvas');c.width=innerWidth;c.height=innerHeight;
      const x=c.getContext('2d');x.fillStyle='#111';x.fillRect(0,0,c.width,c.height);
      let strokes=0;
      const fill=x.fillRect.bind(x);
      x.fillRect=(a,b,w,h)=>{
        if(x.fillStyle==='#ffffff'&&x.globalCompositeOperation==='source-atop'&&w===h)strokes++;
        return fill(a,b,w,h);
      };
      PP.scene.renderFront(x);const d=x.getImageData(0,0,c.width,c.height).data;
      // 雪的坐标是小数。一个 1px 雪点会覆盖四个抗锯齿像素，按真实不透明度折算面积。
      let flakes=0;for(let i=0;i<d.length;i+=4)if(d[i]>17&&d[i+1]===d[i]&&d[i+2]===d[i])flakes+=(d[i]-17)/238;
      return {pixels:Math.round(flakes),strokes};
    };
  });
  await page.waitForFunction(()=>{
    const {pixels,strokes}=readFlakes();
    return PP.scene.active()&&PP.env.at(PP.scene.view()).fx.snow&&pixels>12&&strokes>5;
  },null,{polling:200,timeout:6000});
  const weather=await page.evaluate(()=>({scene:PP.scene.view(),source:PP.env.at(PP.scene.view()).weather.kind,...readFlakes()}));
  report.events.push(weather);
  check(weather.source==='heavysnow'&&weather.pixels>0,platform+' 独立小景正常落雪',weather);
  await image('scene-snow');
  await page.evaluate(()=>PP.setView('top',true));
  await page.waitForFunction(()=>PP.isMinimal()&&!document.querySelector('.toast'),null,{timeout:9500});
  check(await page.evaluate(()=>{const {pixels,strokes}=readFlakes();return !strokes&&!pixels;}),platform+' 收回极简后不再绘制小景天气');
  await snap('after-snow',2);
  if(platform==='win32'){
    const ids=await page.evaluate(()=>{
      const p=PP.Pet.create('rabbit',PP.SPECIES.rabbit.coats[0],'临时伙伴');
      PP.G.all.push(p);PP.syncPets();
      return [PP.mainPet().d.id,p.d.id];
    });
    // 首次开机延迟、门升起、半开、完全打开时，都允许换角后再换回来。
    for(const phase of ['pending','rise','opening','open']){
      await page.evaluate(delay=>PP.petEmerge(PP.mainPet(),PP.mainPet().x,delay),phase==='pending'?450:0);
      await page.waitForFunction(target=>target==='pending'?!!PP.mainPet().desktopArrival:PP.doors.some(d=>d.phase===target),phase,{timeout:4200});
      await page.evaluate(id=>PP.menuRun('pet:'+id+':main'),ids[1]);
      await page.waitForTimeout(940);
      const switched=await page.evaluate(id=>{
        const p=PP.G.all.find(q=>q.d.id===id);
        return {actor:PP.mainPet().d.id,busy:p.doorBusy(),old:p.inDoor,doors:PP.doors.map(d=>d.phase),pending:!!p.desktopArrival};
      },ids[0]);
      check(switched.actor===ids[1]&&!switched.busy&&!switched.old&&!switched.doors.length&&!switched.pending,phase+' 入场时切换，原门及时合拢',switched);
      await page.evaluate(id=>PP.menuRun('pet:'+id+':main'),ids[0]);
      check(await page.evaluate(id=>PP.mainPet()?.d.id===id&&PP.G.pets.length===1,ids[0]),phase+' 可以重新选回原主角');
    }
  }
}
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_PATH||undefined,args:['--disable-background-networking','--disable-gpu']});
  try{
    for(const [platform,width,height,dpr] of [['win32',984,664,1.25],['darwin',436,344,2]]){
      const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:dpr});
      try{await run(page,platform);}
      catch(err){
        report.failed=await page.evaluate(()=>({view:PP.curView(),pet:PP.mainPet()?.action,anim:PP.mainPet()?.anim,target:PP.mainPet()?.target,wait:PP.mainPet()?.waitT,season:PP.env.at(PP.scene.view()).weather.kind,flakes:window.readFlakes?.()}));write();
        await page.screenshot({path:path.join(dir,platform+'-failure.png'),omitBackground:true});throw err;
      }
      finally{await page.context().close();}
    }
    assert.deepEqual(report.errors,[]);report.passed=true;console.log('passed',report.checks.length,report.shots.length,report.edges.length);
  }finally{write();await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
