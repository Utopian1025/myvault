// 单个伙伴的日记、伙伴共用的收藏柜/彩蛋和打开纸页时正在显示的提醒。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const out=process.argv[2],before=process.argv.includes('--before');
fs.mkdirSync(out,{recursive:true});
runPlaytest(async page=>{
  const faults=[],check=(ok,id,data)=>{if(!ok)faults.push([id,data]);};
  const snap=async name=>page.screenshot({path:path.join(out,name+'.png'),animations:'disabled'});
  const js=(fn,args)=>page.evaluate(fn,args);
  const click=s=>page.locator(s).first().click({timeout:4100});
  await js(async()=>{
    const P=PP,G=P.G,s=G.save,p=P.mainPet();
    P.onboard?.hide();P.ui.closeAll();
    G.save.settings.quiet=false;G.save.settings.autoQuiet=false;
    p.interrupt(true);p.inDoor=false;p.desktopArrival=null;p.x=G.W-92;p.y=G.ground;
    p.d.name='阿梨';p.anim='idle';p.bubble=null;p.run('stay',function*(){yield 600;});
    P.doors.length=0;
    const foreign=P.Pet.create('fox','red','<b>白桦</b>');foreign.d.name='<b>白桦</b>';P.addPet(foreign);
    const letter='把月光蕨移到窗边。\n今天它又展开了一片叶。';
    s.diary={};
    P.diary.inscribe('2026-01-12',p,letter);
    P.diary.inscribe('2026-02-01',foreign,'另一只的记录。');
    P.diary.inscribe('2026-02-03',p,letter.repeat(11));
    P.diary.inscribe('2026-02-05',foreign,'另一只的记录。');
    Object.assign(s,{collection:{leaf:2,button:1},eggs:{purr:1738965100000,gift:1770643400000,trick:1779679503000,unknown:1780674500000}});
    delete s.keepsakeTags;
    const at=x=>P.addItem({type:'gift',x,data:{gift:'shell',from:foreign.d.id}});
    const item=at(66);
    P.takeGift({...item});
    P.takeGift(item);P.takeGift(item);
    P.ui.closeAll();
    p.say('今天在桥边见到了萤火虫。',12);
    window.storyQA={p,foreign,letter,at,old:s.collection.leaf};
    await document.fonts.ready;
  });
  await page.waitForTimeout(270);
  await snap('01-say');
  const mixed=await js(()=>{
    PP.ui.collectionPanel();
    const {p,foreign}=storyQA,s=PP.G.save;
    return [s.collection.shell,s.keepsakeTags.shell.sender,s.keepsakeTags.leaf,foreign.d.stats.gifts,p.d.stats.gifts,
      !!document.querySelector('.shelf em b'),document.querySelector('.shelf')?.textContent];
  });
  check(mixed[0]===1&&mixed[1]==='<b>白桦</b>'&&!mixed[2]&&mixed[3]===1&&!mixed[4]&&!mixed[5]&&mixed[6].includes(mixed[1]),'来历与幂等',mixed);
  await snap('02-kept');
  await js(()=>PP.ui.petPanel(storyQA.p));
  await click('[data-leaf=story]');
  await snap('03-story');
  const discoveries=await page.locator('.stories .discover').count();
  if(discoveries){
    await click('.stories .discover');
    const eggs=await js(()=>[document.querySelectorAll('[data-clue]').length,document.querySelectorAll('[data-known]').length,
      document.querySelector('[data-known]')?.dataset.known,document.querySelector('.eggs').textContent]);
    check(eggs[0]===28&&eggs[1]===3&&eggs[2]==='trick'&&!eggs[3].includes('？？？'),'彩蛋近期与未知存档',eggs);
    await snap('04-events');
    await click('.eggs summary');await snap('05-clues');await page.keyboard.press('Escape');
    check(await js(()=>document.activeElement?.classList.contains('discover')),'回到发现入口');
  }else check(false,'未开放相伴入口');
  await click('.stories .diary');
  const entry=()=>js(()=>[document.querySelector('.diary .date')?.textContent,document.querySelector('.diary .inscribed')?.textContent]);
  const latest=await entry();check(latest[0]?.includes('2 月 3 日')&&latest[1]?.includes('\n'),'日记主人与笔迹',latest);
  await snap('06-last');
  await page.keyboard.press('ArrowLeft');const first=await entry();
  check(first[0]?.includes('1 月 12 日')&&first[1]?.includes('\n'),'跳过空页',first);
  await page.keyboard.press('ArrowRight');const again=await entry();
  check(again[0]===latest[0],'来回翻页',again);
  await js(()=>{PP.ui.closeAll();PP.G.save.settings.size=4;const {p}=storyQA;
    p.x=PP.G.W-127;p.y=PP.G.ground;p.bubble=null;
    PP.G.save.settings.quiet=true;storyQA.chimes=0;
    PP.audio.chime=()=>storyQA.chimes++;
    p.say('今晚七点，窗边浇水。',11,'remind');PP.audio.chime();
  });
  await page.waitForTimeout(250);await snap('07-reminder');
  await page.setViewportSize({width:350,height:342});await page.waitForFunction(()=>PP.G.W===350);
  await js(()=>{storyQA.p.x=276;PP.ui.petPanel(storyQA.p);});
  await page.waitForTimeout(360);
  const relay=await js(()=>({count:document.querySelectorAll('.toast.remind').length,
    text:document.querySelector('.toast.remind')?.textContent,chimes:storyQA.chimes,bubble:!!storyQA.p.bubble}));
  await snap('08-relay');
  check(relay.count===1&&!relay.bubble&&relay.chimes===1&&relay.text.includes('浇水'),'提醒被纸遮住，或重复投递',relay);
  await js(()=>{PP.ui.closePanel();PP.ui.eggPanel();});await snap('09-pocket');
  const examine=async()=>js(()=>({note:storyQA.p.d.note,name:storyQA.p.name,present:!!document.querySelector('.pet-memo'),value:document.querySelector('.pet-memo input')?.value}));
  async function choose(word) {
    const el=page.locator('.pet-memo input');
    await el.focus();
    await el.evaluate(input=>{
      input.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true,data:'shu'}));
      input.value='shu';input.dispatchEvent(new InputEvent('input',{bubbles:true,isComposing:true}));
      input.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',code:'Enter',bubbles:true,cancelable:true,isComposing:true}));
      input.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',code:'Enter',bubbles:true,cancelable:true,keyCode:229}));
    });
    const interim=await examine();
    check(interim.present&&interim.value==='shu','输入法选字误确认',interim);
    await el.evaluate((input,word)=>{
      input.value=word;
      input.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true,data:word}));
      input.dispatchEvent(new InputEvent('input',{bubbles:true,data:word}));
    },word);
    return interim;
  }
  await js(()=>{PP.ui.closeAll();storyQA.p.d.note='给窗边的花浇水';PP.ui.notePanel(storyQA.p);});
  const original=await examine();check(original.value===original.note,'便签未带回',original);
  await choose('树梢落着一只鸟');await page.keyboard.press('Escape');
  const discard=await examine();check(!discard.present&&discard.note===original.note,'撤销便签',discard);
  await js(()=>PP.ui.notePanel(storyQA.p));
  await choose('树下读书');await page.keyboard.press('Enter');
  await js(()=>PP.ui.notePanel(storyQA.p));
  const keep=await examine();check(keep.note==='树下读书'&&keep.value===keep.note,'便签保存及重开',keep);
  await snap('10-memo');
  await page.locator('.pet-memo input').fill('');
  check(await page.locator('.pet-memo .ok').textContent()==='取下','清空便签含义');
  await click('.pet-memo .ok');
  check((await examine()).note==='','取下便签');
  await js(()=>PP.renamePanel(storyQA.p));
  await choose('树莓');await page.keyboard.press('Escape');
  const undone=await examine();check(undone.name===original.name&&!undone.present,'撤销名字',undone);
  await js(()=>PP.renamePanel(storyQA.p));
  await page.locator('.pet-memo input').fill(' ');
  await page.keyboard.press('Enter');
  check((await examine()).present&&await page.locator('.pet-memo .ok').isDisabled(),'不能为空名');
  await choose('树莓');await snap('11-name');await page.keyboard.press('Enter');
  const renamed=await examine();check(!renamed.present&&renamed.name==='树莓','名字保存',renamed);
  const result={mixed,latest,first,again,relay,original,discard,keep,undone,renamed,faults};
  fs.writeFileSync(path.join(out,'qa.json'),JSON.stringify(result,null,2));
  if(!before)assert.deepEqual(faults,[]);
  return {faults:faults.length,relay};
},{viewport:{width:964,height:671},initialSettings:{mode:'mini',size:3,sound:false,autoQuiet:false},nativeGPU:false})
  .catch(e=>{console.error(e);process.exitCode=1;});
