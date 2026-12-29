// node scripts/test-angler-cards.cjs OUT [938x662,446x414,332x360] [--review]
// 隔离档，用真实 HUD、键盘事件和鱼类页。抛竿与付款另由 test-angling / test-brook-play 走完整场景。
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [out,layout='938x662,446x414,332x360']=process.argv.slice(2).filter(a=>!a.startsWith('--'));
const sizes=layout.split(',').map(q=>{const [width,height]=q.split('x').map(Number);return {width,height};});
const review=process.argv.includes('--review');assert(out);fs.mkdirSync(out,{recursive:true});
async function play(page){
  const failures=[],shots=[],tests=[],photos=async name=>page.screenshot({path:path.join(out,name+'.png'),animations:'disabled',timeout:18000});
  const check=(ok,test,details)=>{tests.push([test,!!ok]);if(!ok)failures.push({test,details});};
  const info=await page.evaluate(async()=>{
    const P=PP,E=P.econ.E(),D=P.FISHDEX,G=P.G;
    const W=G.save.settings;W.autoQuiet=false;
    G.save.flags.journalWelcome=1;
    const ready=()=>{P.ui.closePanel();P.hud.close();P.debug?.render();};
    await document.fonts.ready;ready();
    const QA=window.books={};
    QA.open=mode=>{
      ready();
      let done=[];QA.actions=done;
      if(mode==='tank'){
        P.worldTime.resume();
        for(const [scene,id] of [['home','goldfish'],['lake','medaka'],['forest','medaka'],['jungle','medaka'],['savanna','medaka'],['desert','medaka']]){
          if(E.tank?.length>=6)break;
          const line={scene,kind:P.ANGLING.kindOf(scene),firstPerson:true};
          if(!D.available(D.BY[id],line)||P.BIOME.fishing(scene,D.BY[id],P.FISHERY.place(scene,line))?.refuge)continue;
          const found=D.caught(P.mainPet(),D.BY[id],line);
          if(!found||found.release)throw Error('未能放入 '+scene);
        }
        if(E.tank?.length!==6||!P.expeditionUI.openPanel('fish'))throw Error('鱼缸未满或没有图鉴');
        return;
      }
      if(mode==='dex'){
        E.dex||={};for(const [i,f] of D.FISH.entries())if(i%3===0&&!E.dex[f.id])E.dex[f.id]={n:i+1,best:9.5+2.5*i,water:'river',waters:{river:i+1}};
        if(!P.expeditionUI.openPanel('fish'))throw Error('图鉴未打开');
        return;
      }
      E.fish=mode==='closed'?0:60;
      for(const k in D.BAIT)E.bag[D.BAIT[k].item]=mode==='hollow'?0:k==='lure'?127:9;
      E.lureUses=5;
      if(mode==='broker'||mode==='closed'){
        P.ANGLING.cabinet(id=>done.push({spot:id.name}),()=>true);
        return;
      }
      const site={kind:'river',scene:'brook'};
      if(P.ANGLING.choose(site,key=>done.push({key,release:site.letGo}))===false)throw Error('没有选饵');
    };
    QA.bounds=()=>{
      const el=document.querySelector('.tidepick,.ecopanel');
      if(!el)return null;
      const safety=P.safeB?.()??G.H,b=r=>r&&[r.x,r.y,r.width,r.height].map(x=>Math.round(x));
      const box=el.getBoundingClientRect(),list=el.querySelector('.sp-list'),lb=list?.getBoundingClientRect();
      const keys=[...el.querySelectorAll('.sp')].map(q=>q.querySelector('.kn')?.textContent||'');
      const selected=el.querySelector('button.sp.kfocus');
      const content=el.querySelector('.tide-cast .tide-note,.creek-ways .tide-note,.fishdex');
      const note=b(content?.getBoundingClientRect());
      const wide=[...el.querySelectorAll('.sp,.sp span,.sp em,.tide-title,.fd,.tide-note,.fishdex,.tide-cast,.creek-ways')].filter(q=>q.scrollWidth>q.clientWidth+2&&q.clientWidth>0).map(q=>[q.className,q.scrollWidth,q.clientWidth]).slice(0,5);
      return {safe:safety,world:[G.W,G.H],bounds:b(box),list:b(lb),scroll:list?.scrollHeight,note,
        guide:!!el.querySelector('.tide-slide:not([data-full])'),over:!!list&&list.scrollWidth-list.clientWidth>1,
        shown:el._slots,first:list?.firstElementChild?.dataset.b,left:list?.scrollLeft,active:el.querySelector('.tide-supply i')?.textContent,
        clipped:box.left<-.1||box.right>innerWidth+1||box.top<-.1||box.bottom>G.H+1||!!(list&&list.children.length&&list.clientHeight<31),
        wide,keys,selected:selected?.dataset.b??selected?.dataset.stock??selected?.dataset.spot,
        enabled:el.querySelectorAll('button.sp:enabled').length,disabled:el.querySelectorAll('button.sp:disabled').length,
        drawn:el.querySelectorAll('.bait-etch').length,fish:el.querySelectorAll('.fishdex .fd').length};
    };
    return {baits:Object.keys(D.BAIT).length,fish:D.FISH.length};
  });
  if(process.argv.includes('--receipts')){
    const rows=await require('./angler-receipts.cjs')(page,out);
    return {tested:rows.length,bait:rows.filter(a=>a.bait).map(a=>a.id),tank:rows.filter(a=>a.tank).map(a=>a.id)};
  }
  for(const [ix,size] of sizes.entries()){
    await page.setViewportSize(size);await page.waitForFunction(w=>PP.G.W===w,size.width,{polling:45,timeout:8500});
    const stem=size.width+'-';
    for(const mode of ['pick','broker','closed','hollow','dex','tank']){
      await page.evaluate(k=>books.open(k),mode);
      await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(122);
      const r=await page.evaluate(()=>books.bounds());
      assert(r,'没有弹层 '+mode);
      const name=stem+mode;
      shots.push({name,...r});await photos(name);
      check(!r.clipped&&!r.wide.length,name+' 完整面板',r);
      if(r.list||mode==='hollow')check(r.guide===r.over,name+' 饵盒余页提示',r);
      if(mode==='pick'){
        check(r.keys.length===info.baits+1&&r.keys.filter(Boolean).every((s,i)=>+s===i+1),name+' 保留数字键',r.keys);
        check(r.drawn===info.baits+1,name+' 全部饵种和空钩图',r.drawn);
        const release=page.locator('.tidepick input[data-release]');
        if(r.guide){
          const slide=page.locator('.tidepick .tide-slide');
          await slide.locator('[data-skip="1"]').click();
          const next=await page.evaluate(()=>books.bounds());
          check(next.left>2&&next.first!==next.selected&&next.active!==r.active,name+' 翻到下一列饵和鱼讯',next);
          const list=await slide.boundingBox();
          await page.mouse.move(list.x+list.width*.51,list.y+list.height*.49);
          await page.mouse.wheel(0,-151);
          await page.waitForTimeout(180);
          const prev=await page.evaluate(()=>books.bounds());
          check(prev.left<next.left&&(await page.evaluate(()=>books.actions)).length===0,name+' 滚轮上翻不误抛',prev);
          await page.mouse.wheel(0,157);await page.waitForTimeout(180);
          const after=await page.evaluate(()=>books.bounds());
          check(after.left>prev.left,name+' 滚轮回到下一列',after);
          await slide.locator('[data-skip="-1"]').click();
          await page.evaluate(()=>books.open('pick'));
        }
        await release.focus();await page.keyboard.press('Space');
        check(await release.isChecked(),name+' 键盘放流');
        await page.keyboard.press('Space');
        check(!await release.isChecked()&&await page.locator('.tidepick').count(),name+' 空格能取消放流且不抛竿');
        const survived=await release.evaluate(q=>{
          const test=k=>q.dispatchEvent(new KeyboardEvent('keydown',{key:'1',bubbles:true,cancelable:true,...k}));
          return [{isComposing:true},{ctrlKey:true},{shiftKey:true},{altKey:true},{metaKey:true},{repeat:true}]
            .every(v=>{test(v);return q.isConnected&&!window.books.actions.length;});
        });
        check(survived,name+' 输入法、修饰键与长按不抛竿');
        await page.keyboard.press('ArrowRight');
        check(await page.evaluate(()=>{const active=document.querySelector('button.sp.kfocus');return !!active&&active===document.querySelectorAll('button.sp')[1]}),name+' 放流勾旁方向键仍可选饵');
        await page.keyboard.press('Escape');
        const closed=!await page.locator('.tidepick').count();
        check(closed,name+' 复选框焦点时可取消');
        check((await page.evaluate(()=>books.actions)).length===0,name+' 取消不抛竿');
        await page.evaluate(()=>books.open('pick'));
        const box=page.locator('.tidepick input[data-release]');
        await box.click();
        await page.keyboard.press('1');
        const done=await page.evaluate(()=>books.actions);
        check(done.length===1&&done[0].release&&done[0].key,name+' 勾选后数字键只抛一次',done);
        await page.evaluate(()=>books.open('pick'));
        const all=await page.evaluate(()=>[...document.querySelectorAll('button.sp[data-b]')].map(q=>q.dataset.b));
        for(let j=1;j<all.length;j++)await page.keyboard.press('ArrowRight');
        const active=await page.evaluate(()=>books.bounds());
        check(active?.selected==='',name+' 空钩键盘可达',active);
        await page.keyboard.press('Enter');
        check((await page.evaluate(()=>books.actions)).length===1,name+' 空钩一次');
      }else if(mode==='tank'){
        const tank=page.locator('.fd-tank');
        await tank.locator('summary').click();
        const residents=tank.locator('[data-swim]');
        await residents.nth(5).waitFor({state:'visible',timeout:3200});
        await residents.nth(1).click();
        await photos(name+'-live');
        const detail=await tank.evaluate(t=>{
          const box=t.querySelector('.fd-water').getBoundingClientRect(),bs=[...t.querySelectorAll('[data-swim]')].map(b=>b.getBoundingClientRect());
          const active=t.querySelector('button[aria-pressed=true]'),signal=t.querySelector('.fd-resident span');
          const fits=bs.every((r,i)=>r.left>=box.left&&r.top>=box.top&&r.right<=box.right&&r.bottom<=box.bottom&&bs.every((q,j)=>i===j||r.left>=q.right||q.left>=r.right||r.top>=q.bottom||q.top>=r.bottom));
          const rect=t.closest('.ecobody').getBoundingClientRect(),load=t.querySelector('.fd-resident').getBoundingClientRect();
          const visible=box.top>=rect.top-1&&load.bottom<=rect.bottom+1;
          return {fits,visible,n:bs.length,button:active?.getAttribute('aria-label'),source:signal.textContent,
            y:[rect.top,box.top,load.bottom,rect.bottom]};
        });
        check(detail.n===6&&detail.fits&&detail.source===detail.button,name+' 六尾可各自选中',detail);
        check(detail.visible,name+' 选中即见鱼缸和源地按钮',detail);
        if(ix===0){
          // 比较真实画布像素，避免只是整体平移。浏览器隐藏滚动条与截图冻结 CSS 不应影响尾鳍。
          const anim=await tank.evaluate(async t=>{
            const wait=ms=>new Promise(r=>setTimeout(r,ms));
            const fish=[...t.querySelectorAll('[data-swim] canvas')];
            const before=fish.map(() => new Set());
            const capture=()=>fish.map(c=>c.toDataURL());
            for(let i=0;i<9;i++){
              capture().forEach((x,j)=>before[j].add(x));
              await wait(113);
            }
            t.open=false;await wait(146);
            const closed=capture();await wait(277);
            const stopped=closed.every((x,j)=>x===capture()[j]);
            const reduced=PP.G.save.settings.reduceMotion;
            PP.G.save.settings.reduceMotion=true;
            t.open=true;await wait(125);
            const calm=capture();await wait(361);
            const still=calm.every((x,j)=>x===capture()[j])&&t.hasAttribute('data-still');
            PP.G.save.settings.reduceMotion=reduced;
            t.open=false;await wait(50);t.open=true;
            return {stopped,still,steps:before.map(s=>s.size)};
          });
          check(anim.steps.every(n=>n>=2)&&anim.stopped&&anim.still,name+' 每尾实绘摆尾，合拢与低动态停止重绘',anim);
        }
        const send=tank.locator('.fd-resident button');
        const id=await page.evaluate(()=>PP.econ.E().tankOrigins[1].site);
        const before=await page.evaluate(id=>PP.BIOME.get(id).shoal,id);
        await send.click();
        await photos(name+'-home');
        const after=await page.evaluate(id=>({mass:PP.BIOME.get(id).shoal,number:PP.econ.E().tank.length}),id);
        check(after.mass>before&&after.number===5&&await residents.count()===5&&await send.isHidden()&&
          /游回了/.test(await tank.locator('.fd-resident span').textContent()),name+' 送回原地一次',after);
        // 缸展开时图签暂停游动，翻页仍要换鱼。用实际绘图核验，不能只查标签。
        const changed=await tank.evaluate(t=>{
          const book=t.closest('.fd-book'),portrait=book.querySelector('.fd-portrait');
          const before=portrait.toDataURL();
          const next=[...book.querySelectorAll('.fd')].find(v=>v.getAttribute('aria-selected')!=='true');
          next.click();
          return t.open&&before!==portrait.toDataURL()&&next.getAttribute('aria-selected')==='true';
        });
        check(changed,name+' 缸边翻页换图');
        await page.keyboard.press('Escape');
      }else if(mode==='dex'){
        check(r.fish===info.fish,name+' 鱼类全量',r.fish);
        const dex=page.locator('.fishdex');
        const read=()=>dex.evaluate(el=>{
          const chosen=el.querySelector('.fd[aria-selected="true"]'),reel=el.querySelector('.fd-reel');
          const p=chosen.getBoundingClientRect(),b=reel.getBoundingClientRect(),fish=PP.FISHDEX.BY[chosen.querySelector('canvas').dataset.fish];
          return {index:[...reel.children].indexOf(chosen),visible:p.left>=b.left-1&&p.right<=b.right+1,
            known:!chosen.classList.contains('unk'),expected:fish.name,actual:el.querySelector('h4 b').textContent,
            hint:el.querySelector('.fd-line').textContent,tip:fish.tip,total:el.querySelectorAll('.fd[aria-selected="true"]').length};
        });
        const first=await read();
        check(first.known&&first.actual===first.expected&&first.total===1&&first.visible,name+' 先看认识的鱼',first);
        const type=await dex.evaluate(el=>{
          const size=name=>parseFloat(getComputedStyle(el.querySelector(name)).fontSize);
          return {title:size('h4 b'),line:size('.fd-line'),observation:el.querySelector('.fd-story').textContent};
        });
        check(type.title>=18&&type.title>type.line&&type.observation.length>7,name+' 图签主次字号与观察记录',type);
        const flips=await dex.evaluate(el=>{
          const ec=el.closest('.ecobody').getBoundingClientRect();
          const both=[...el.querySelectorAll('.fd-flip')].map(b=>b.getBoundingClientRect());
          return {n:both.length,left:both[0].right,right:both[1].left,
            fit:both.every(r=>r.width>=22&&r.height>=26&&r.top>=ec.top-1&&r.bottom<=ec.bottom+1)};
        });
        check(flips.n===2&&flips.left<=flips.right&&flips.fit,name+' 首幅翻页均可见',flips);
        if(ix===0){
          const frames=await dex.locator('.fd-portrait').evaluate(async el=>{
            const keys=new Set();
            for(let i=0;i<7;i++){keys.add(el.toDataURL());await new Promise(r=>setTimeout(r,134));}
            return keys.size;
          });
          check(frames>=2,name+' 选中鱼有实绘动势',frames);
        }
        await dex.locator('.fd[aria-selected="true"]').focus();
        await dex.evaluate(el=>{
          const t=el.querySelector('.fd[aria-selected="true"]');
          for(const key of [{key:'End',isComposing:true},{key:'ArrowRight',altKey:true},{key:'End',ctrlKey:true}]){
            t.dispatchEvent(new KeyboardEvent('keydown',{...key,bubbles:true,cancelable:true}));
          }
        });
        check((await read()).index===first.index,name+' 图鉴避让输入法和组合键');
        await page.keyboard.press('End');
        await page.waitForTimeout(140);
        const last=await read();
        check(last.index===info.fish-1&&last.visible&&last.total===1&&!last.known&&
          last.actual==='还没遇见'&&last.tip===last.hint,name+' 末幅剪影只保留线索',last);
        await photos(name+'-last');
        await dex.locator('[data-page="1"]').click();
        const again=await read();check(again.index===0&&again.visible&&again.known,name+' 末幅翻回第一幅',again);
        await page.keyboard.press('ArrowRight');
        const following=await read();check(following.index===1&&following.visible,name+' 键盘接续鱼签',following);
        await page.keyboard.press('Escape');
        check(!await page.locator('.ecopanel').count(),name+' 图鉴退出');
      }else if(mode==='broker'){
        check(r.drawn===4,name+' 四种补给实物图',r.drawn);
        const balance=await page.evaluate(()=>PP.econ.E().fish);
        await page.keyboard.press('1');
        const balanceAfter=await page.evaluate(()=>PP.econ.E().fish);
        // 此测从桌面直接调出货架，实际不在溪湾。真实进店购买另由 test-brook-play 验证。
        const reason=await page.locator('.tide-note').innerText();
        check(balanceAfter===balance&&reason.includes('没有扣款'),name+' 离开后旧货架不付款',{balance,balanceAfter,reason});
        await page.keyboard.press('Escape');
      }else if(mode==='closed'){
        check(r.disabled===4&&r.enabled===3,name+' 零余额只能去钓位',r);
        const cash=await page.evaluate(()=>PP.econ.E().fish);
        await page.keyboard.press('1');
        check(await page.evaluate(()=>PP.econ.E().fish)===cash,name+' 禁用项不扣款');
        await page.keyboard.press('5');
        const done=await page.evaluate(()=>books.actions);
        check(done.length===1&&done[0].spot,name+' 钓位号不挪动',done);
      }else if(mode==='hollow'){
        check(r.enabled===1&&r.selected==='',name+' 无饵仍可空钩',r);
      }
      fs.writeFileSync(path.join(out,'cards.json'),JSON.stringify({info,shots,tests,failures},null,2));
    }
  }
  if(!review)assert.equal(failures.length,0,JSON.stringify(failures.slice(0,2)));
  return {info,shots:shots.length,tests:tests.length,failed:failures.length,first:failures[0]};
}
runPlaytest(play,{nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:sizes[0],setup:page=>{
  page.setDefaultTimeout(14000);
}}).catch(err=>{console.error(err);process.exitCode=1;});
