// node scripts/test-player-journey-folio.cjs <证据目录>
// 独立浏览器档。先用鼠标、键盘和中文输入事件走玩家路径，再遍历真窗口里的每个物种和花色。
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const out=process.argv[2];
fs.mkdirSync(out,{recursive:true});
const report={steps:[],keyboard:[],matrix:[]};
const save=()=>fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
async function play(page){
  const $=s=>page.locator(s),js=(fn,v)=>page.evaluate(fn,v);
  page.setDefaultTimeout(4400);
  const shot=async title=>{
    await page.waitForTimeout(180);
    await page.screenshot({path:path.join(out,title+'.png'),animations:'disabled'});
  };
  const check=(v,title)=>{assert.ok(v,title);report.steps.push(title);save();};
  const key=async(k,s)=>{
    if(k)await page.keyboard.press(k);
    if(!s)return;
    const state=await js(sel=>{
      const n=document.activeElement,r=n.getBoundingClientRect();
      return {item:n.matches(sel),visible:n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),
        focused:n.outerHTML.slice(0,115)};
    },s);
    report.keyboard.push({key:k,expected:s,...state});
    if(!state.item||!state.visible)throw Error('焦点 '+k+' → '+s+' 实际 '+state.focused);
  };
  const open=async id=>{
    await js(id=>{
      PP.ui.closeAll();
      const p=PP.mine().find(p=>p.d.id==='qa-cat');
      if(id==='adopt')PP.ui.adopt();
      if(id==='profile')PP.ui.petPanel(p);
      if(id==='coat')PP.ui.coatPanel(p);
      if(id==='family')PP.JOURNEY.family();
      if(id==='care')PP.JOURNEY.care(p);
    },id);
    await page.waitForTimeout(260);
  };
  const trap=async()=>{
    const count=await js(()=>[...document.querySelectorAll('.pet-folio :is(button,input,select,textarea,summary,a[href],[tabindex])')]
      .filter(n=>n.tabIndex>=0&&!n.matches(':disabled')&&n.getClientRects().length&&getComputedStyle(n).visibility==='visible').length);
    check(count>1&&count<18,'焦点停靠数 '+count);
    const first=await page.evaluateHandle(()=>document.activeElement);
    for(const way of ['Tab','Shift+Tab']){
      const seen=new Set();
      for(let i=0;i<count;i++){
        await key(way,'.pet-folio *');
        const id=await js(()=>[...document.querySelectorAll('.pet-folio *')].indexOf(document.activeElement));
        seen.add(id);
      }
      check(seen.size===count&&await js(first=>document.activeElement===first,first),way+' 正确循环 '+count+' 项');
    }
    await first.dispose();
  };
  const ime=async(sel,proposal,commit)=>{
    // 合成浏览器 IME 事件，不冒充操作系统输入法。
    const value=await $(sel).evaluate((n,[proposal,commit])=>{
      n.focus();
      const state=()=>[document.querySelector('.hero h3')?.textContent,n.isConnected,document.activeElement===n];
      const before=state();
      n.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));
      n.value=proposal;
      n.dispatchEvent(new InputEvent('input',{data:proposal,bubbles:true,isComposing:true}));
      for(const key of ['ArrowDown','Enter','Escape']){
        n.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,isComposing:true,cancelable:true}));
      }
      const mid=state();
      n.value=commit;
      n.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true,data:commit}));
      n.dispatchEvent(new InputEvent('input',{data:commit,bubbles:true}));
      return {before,mid,after:state()};
    },[proposal,commit]);
    assert.deepEqual(value.before,value.mid);
    check(value.after[1]&&value.after[2],'选词阶段不误切换或提交 '+sel);
  };
  try{
    await js(async()=>{
      PP.onboard?.hide();PP.G.save.settings.reduceMotion=true;
      delete PP.G.save.flags.eggHatched;
      await document.fonts.ready;
    });
    await open('adopt');
    await key(null,'.finder input');
    check(!await $('.card[data-species=dragon]').count(),'未孵化时隐藏龙');
    const species=await js(()=>[...new Set(PP.SPECIES_LIST)]);
    assert.deepEqual(await $('.grid .card').evaluateAll(ns=>ns.map(n=>n.dataset.species)),species);
    await trap();
    await key('ArrowDown','.card.on');
    await key('ArrowRight','.card:nth-child(2).on');
    await key('Home','.card:first-child.on');
    await key('ArrowUp','.finder input');
    await key('ArrowDown','.card.on');
    await key('ArrowDown','.card.on');
    const second=await js(()=>document.activeElement.dataset.species);
    check(second!==species[0],'向下到下一行同列');
    await key('ArrowUp','.card:first-child.on');
    await key('End','.card:last-child.on');
    await shot('01-last');
    await key('Home','.card:first-child.on');
    await key('Shift+Tab','.finder input');
    await ime('.finder input','huli','狐狸');
    check(await $('.hero h3').textContent()==='狐狸','选词后精确匹配狐狸');
    await $('.name').fill('星花');
    await $('.finder input').fill('一位旅人');
    await key('Enter','.finder input');
    check(await $('.pick-empty').isVisible()&&await $('.go').isDisabled()&&!await $('.hero').isVisible()
      &&!await $('.go').isVisible()&&!await $('.name').isVisible(),'无结果不残留旧预览和提交入口');
    await shot('02-empty');
    await key('Tab','.clear-search');
    await key('Enter','.finder input');
    check(await $('.name').inputValue()==='星花','清空搜索保留自填名字');
    await $('.finder input').fill('DOG');
    await key('Enter','.card.on[data-species=dog]');
    await key('Shift+Tab','.finder input');
    await key('Escape','.finder input');
    check(await $('.finder input').inputValue()==='','第一次 Esc 只清除搜索词');
    await $('.finder input').fill('cat');
    await key('Enter','.card.on[data-species=cat]');
    await key('Tab','.coat .chip:first-child.on');
    await key('ArrowRight','.coat .chip:nth-child(2).on');
    const coat=await $('.coat .on').getAttribute('data-k');
    await key('Tab','.name');
    await ime('.name','miao','阿喵');
    await key('Enter','.go');
    const before=await js(()=>PP.mine().length);
    await shot('03-choose');
    await key('Enter');
    check(await js(([count,coat])=>{
      const p=PP.mine().find(p=>p.name==='阿喵');
      return PP.mine().length===count+1&&p?.d.coat===coat&&p.d.species==='cat';
    },[before,coat]),'确认一次只领养所选的一只');
    await open('profile');
    await key(null,'[data-leaf=now]');
    await trap();
    await key('ArrowRight','[data-leaf=home]');
    await key('Tab','summary');
    await key('Enter','summary');
    check(await $('details[open]').count()===1,'习性下可展开补充内容');
    await key('Shift+Tab','[data-leaf=home]');
    await key('End','[data-leaf=story]');
    await $('.bye').click();
    await key(null,'.keep');
    await key('Escape','.bye');
    check(await $('.profile').isVisible()&&!await $('.send').count(),'送养确认按 Esc 安全退回原位');
    await $('.rename').click();
    await $('.nm input').fill('不同名');
    await key('Escape','.rename');
    check(await $('.nm b').textContent()==='测试伙伴','取消改名返回原名');
    await $('.rename').click();await $('.nm input').fill('   ');
    await key('Enter','.nm input');
    check(await $('.nm .ok').isDisabled(),'空白不可保存');
    await ime('.nm input','ye','夜晚的绒毛团团');
    await key('Enter','.rename');
    check(await $('.nm b').textContent()==='夜晚的绒毛团团'&&
      (await $('.pet-folio').getAttribute('aria-label')).startsWith('夜晚的绒毛团团'),'改名并更新档案标题');
    await $('.tabs [data-leaf=now]').click();
    await shot('04-profile');
    await js(()=>{
      const t=Date.now()-86400e3;
      PP.diary.day(PP.U.dateKey(new Date(t))).events.push({t,pid:'qa-cat',kind:'note',text:'昨天捡了一片叶子。'});
    });
    await $('.tabs [data-leaf=story]').click();
    await $('.stories .diary').click();
    await page.waitForTimeout(245);
    await key(null,'.diary .prev');
    await key('ArrowLeft','.diary .next');
    const previous=await $('.diary .date').textContent();
    await key('ArrowRight','.diary .prev');
    check(previous!==await $('.diary .date').textContent(),'日记翻到首尾仍能沿方向键原路返回');
    await key('Escape');
    await open('coat');
    await key(null,'.chips .chip.on');
    await key('End','.chips .chip.on:last-child');
    await $('.restore').click();
    check(await $('.chips .chip.on').getAttribute('data-k')==='orange','试色后恢复原样');
    const custom={base:'#b9644c',stripe:'#975437',belly:'#ffeccc',pattern:'point'};
    for(const k of ['base','stripe','belly'])await $('.coat-ed .'+k).fill(custom[k]);
    await $('.coat-ed .pat').selectOption(custom.pattern);
    check(!await $('.chips .chip.on').count(),'自调色不误选预设');
    await shot('05-dyes');
    await $('.coat-ed .ok').click();
    await js(()=>PP.save.write());
    await page.reload();
    await page.waitForFunction(()=>window.PP?.started,null,{polling:40});
    const loaded=await js(()=>{
      const a=PP.mine().find(p=>p.d.id==='qa-cat');
      return [a.name,a.d.custom,PP.mine().find(p=>p.name==='阿喵')?.d.coat];
    });
    assert.deepEqual(loaded,['夜晚的绒毛团团',custom,coat]);
    check(true,'独立档重开后保留名字、花色、领养结果');
    await open('coat');
    await $('.chips .chip').last().click();await key('Escape');
    assert.deepEqual(await js(()=>PP.mine().find(p=>p.d.id==='qa-cat').d.custom),custom);
    check(true,'试色后取消不写入存档');
    await open('care');await trap();
    await open('family');await trap();

    // 分组运行。清单来自发行版本身，禁用动态表情后，对比试色、确认后的档案和实画。
    if(!process.argv.includes('--keys')){
      const all=await js(()=>{
        PP.ui.closeAll();PP.G.save.flags.eggHatched=1;
        PP.G.save.settings.reduceMotion=true;
        PP.ui.adopt('dragon');
        return [...document.querySelectorAll('.adopt .grid .card')].map(b=>b.dataset.species);
      });
      assert.deepEqual(all,[...new Set([...species,'dragon'])]);
      await key(null,'.finder input');
      await key('ArrowDown','.card.on[data-species=dragon]');
      await shot('06-dragon');
      await js(()=>{
        const el=s=>document.querySelector('#ui > .pet-folio '+s);
        const hit=s=>el(s).click();
        const pick=()=>el('.chip[aria-pressed=true]')?.dataset.k;
        const swatches=()=>[...document.querySelectorAll('.pet-folio .chip')].map(n=>n.dataset.k);
        const ok=(good,context)=>{if(!good)throw Error(context);};
        function color(canvas){
          const ctx=canvas.getContext('2d');
          const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
          let opaque=0,r=0,g=0,b=0;
          for(let i=0;i<pixels.length;i+=4){
            if(pixels[i+3]){opaque++;r+=pixels[i];g+=pixels[i+1];b+=pixels[i+2];}
          }
          ok(opaque>30,'空白画布');
          return [opaque,r,g,b].join(',');
        }
        const profile=p=>{
          PP.ui.petPanel(p);
          const image=color(el('.meadow .greet canvas'));
          ok(el('.meadow').dataset.place&&el('.greet').hasAttribute('aria-label'),'档案栖息地及动作说明');
          const labels=[el('.nm b').textContent,...el('.lineage').textContent.split(' · ').filter(Boolean)];
          ok(labels.includes(p.pal.name)&&labels.includes(p.sp.name)&&new Set(labels).size===labels.length,'档案花色文字');
          ok(el('.needs').children.length===Object.keys(PP.NEED_NAMES).length,'状态项数量');
          hit('[data-leaf=home]');ok(!!el('[data-page=home] dl').innerText,'习性');
          const start=JSON.stringify(p.d.rel);
          hit('[data-leaf=story]');ok(!!el('.stories .diary'),'相伴');
          ok(start===JSON.stringify(p.d.rel),'翻页不自动生成关系');
          PP.ui.closePanel();return image;
        };
        window.exerciseSpecies=key=>{
          PP.ui.closeAll();
          const s=PP.SPECIES[key],pal=PP.SPR.PAL[key],base=s.coats;
          const row={key,name:s.name,presets:base,all:Object.keys(pal),shiny:!!pal.shiny,previews:[]};
          const checked=(v,where)=>ok(v,key+' · '+where);
          const button=k=>'.chip[data-k="'+k+'"]';
          PP.ui.adopt(key);
          const chosen=el('.grid [aria-pressed=true]');
          checked(chosen.dataset.species===key&&el('.hero h3').textContent===s.name,'领养选中 '+key);
          checked(JSON.stringify(swatches())===JSON.stringify(base),'领养花色遗漏');
          color(chosen.querySelector('canvas'));
          for(const k of base){
            hit(button(k));checked(pick()===k,'选择 '+k);
            row.previews.push(color(el('.hero canvas')));
          }
          const oldCount=PP.mine().length;
          const name='巡游'+oldCount;
          el('.name').value=name;
          const go=el('.go');
          go.click();go.click();
          const adopted=PP.mine().find(p=>p.name===name);
          checked(PP.mine().length===oldCount+1&&adopted?.d.species===key&&adopted.d.coat===base.at(-1),'领养记录');
          PP.ui.closeAll();profile(adopted);
          // 显式构造普通和闪光个体，避免随机稀有率影响覆盖。
          const trial=PP.Pet.create(key,base[0],s.name,{shiny:false});
          const edit=()=>{PP.ui.coatPanel(trial);return color(el('.painting canvas'));};
          edit();checked(!swatches().includes('shiny'),'普通不能手选闪光');
          PP.ui.closeAll();trial.d.shiny=!!pal.shiny;
          edit();checked(JSON.stringify(swatches())===JSON.stringify(row.all),'花色手册遗漏');
          checked(pick()===(pal.shiny?'shiny':base[0]),'初始花色');
          PP.ui.closeAll();
          for(const k of row.all){
            edit();hit(button(k));checked(pick()===k,'选色 '+k);
            const before=color(el('.painting canvas'));hit('.coat-ed .ok');
            checked(trial.pal===pal[k]&&!trial.d.custom,'保存 '+k);
            checked(!!trial.d.coatOverride===(!!pal.shiny&&k!=='shiny'),'覆盖标记 '+k);
            checked(before===profile(trial),'试色与档案画面 '+k);
            edit();checked(pick()===k,'重开 '+k);
            PP.ui.closeAll();
          }
          edit();
          const baseColor=el('.base');
          baseColor.value='#755540';baseColor.dispatchEvent(new Event('input',{bubbles:true}));
          const before=color(el('.painting canvas'));
          checked(!pick(),'自定义无已选预设');hit('.coat-ed .ok');
          checked(trial.d.custom?.base==='#755540'&&trial.pal.base==='#755540','自定义保存');
          checked(before===profile(trial),'试色与自定义档案画面');
          checked(edit()===before&&!pick(),'重开自定义');
          hit(button(base[0]));hit('.restore');
          checked(color(el('.painting canvas'))===before&&!pick(),'还原自定义');
          hit(button(base[0]));hit('.coat-ed .ok');
          checked(!trial.d.custom&&trial.pal===pal[base[0]],'自定义切回预设');
          // 花色也决定角、背鳍等轮廓，闪光个体手动选普通样式再调色不能悄悄变回原型。
          if(row.shiny){
            edit();hit(button(base.at(-1)));
            const stripe=el('.stripe');
            stripe.value='#486189';stripe.dispatchEvent(new Event('input',{bubbles:true}));
            const custom=color(el('.painting canvas'));hit('.coat-ed .ok');
            checked(trial.d.coatOverride&&custom===profile(trial),'手选花色轮廓与自定义一致');
            checked(edit()===custom&&!pick(),'重开手选自定义');hit(button('shiny'));hit('.coat-ed .ok');
            checked(!trial.d.coatOverride&&trial.pal===pal.shiny,'恢复闪光');
          }
          return row;
        };
      });
      for(const k of all){
        report.matrix.push(await js(k=>window.exerciseSpecies(k),k));
        save();
      }
      report.summary={
        adopted:report.matrix.length,shiny:report.matrix.filter(r=>r.shiny).length,
        base:report.matrix.reduce((n,r)=>n+r.presets.length,0),
        all:report.matrix.reduce((n,r)=>n+r.all.length,0),
        duplicate:report.matrix.filter(r=>new Set(r.previews).size!==r.previews.length).map(r=>r.key)
      };
      check(!report.summary.duplicate.length,'每种动物的不同领养花色均能辨别');
    }
    return {checks:report.steps.length,keyboard:report.keyboard.length,species:report.matrix.length,summary:report.summary};
  }catch(e){report.failure=e.stack;await shot('error').catch(()=>{});throw e;}
  finally{save();}
}
const [width,height]=(process.argv[3]||'350x342').split('x').map(Number);
runPlaytest(play,{viewport:{width,height},nativeGPU:false,scrollbars:true,persistOnReload:true})
  .catch(e=>{console.error(e);process.exitCode=1;});
