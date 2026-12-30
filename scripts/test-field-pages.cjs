// node scripts/test-field-pages.cjs OUT [--scale=1] [--audit] [--only=bag,gate,journal]
// 只测 UI，独立档，无三维预热。test-journey-tools --entries 提供游戏中同一入口的实景对照。
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const arg=k=>process.argv.find(q=>q.startsWith('--'+k+'='))?.slice(k.length+3);
const out=process.argv[2],scale=Number(arg('scale'))||1;
const only=(arg('only')||'bag,gate,journal').split(','),audit=process.argv.includes('--audit');
fs.mkdirSync(out,{recursive:true});
const rows=[];
async function test(page){
  page.setDefaultTimeout(6200);
  await page.evaluate(async()=>{
    await document.fonts.ready;
    document.body.classList.add('isle');
  });
  const settle=()=>page.evaluate(async()=>{
    await document.fonts.ready;
    for(let j=0;j<3;j++)await new Promise(requestAnimationFrame);
  });
  const shot=name=>page.screenshot({path:path.join(out,name+'.png'),omitBackground:true,animations:'disabled'});
  const capture=async(key,name,sel,record)=>{
    await settle();
    if(record)await shot(name);
    const row=await page.evaluate(([key,sel])=>{
      const p=document.querySelector(sel),safe=PP.safeB();
      if(!p)throw Error('未打开 '+sel);
      const box=e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(Math.round);};
      const visible=e=>{
        let {left,right,top,bottom}=e.getBoundingClientRect();
        if(right-left<1||bottom-top<1)return false;
        for(let a=e.parentElement;a;a=a.parentElement){
          if(getComputedStyle(a).overflowY==='visible')continue;
          const b=a.getBoundingClientRect();
          top=Math.max(top,b.top);bottom=Math.min(bottom,b.bottom);
        }
        return (bottom-top)/e.getBoundingClientRect().height>.93&&bottom<=safe+1;
      };
      const issues=[],bounds=box(p),[x,y,w,h]=bounds;
      if(x<0||y<0||x+w>innerWidth+1||y+h>safe+1)issues.push(['边界',bounds,safe]);
      const read=q=>[...p.querySelectorAll(q)].filter(visible);
      const hero=read('.ex-item,.jr-hero figure,article img').map(box);
      const checks=key==='bag'?'.bar button,.ex-nav button':key==='journal'?'.jr-head button,.jr-tabs button': 'header button,footer button';
      for(const b of p.querySelectorAll(checks)){
        const r=b.getBoundingClientRect();if(!r.width||b.disabled)continue;
        const label=b.innerText.trim()||b.getAttribute('aria-label');
        if(!visible(b)||!b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))issues.push([label,'遮挡',box(b)]);
        if(b.scrollWidth>b.clientWidth+1||b.scrollHeight>b.clientHeight+1)issues.push([label,'截字',box(b),b.scrollWidth,b.scrollHeight]);
      }
      const parts=Object.fromEntries(['.bar','.ex-nav','.ecobody','.ex-partner','.ex-filter','.ex-grid','.ex-shelf','.ex-split aside','.ex-item','.jr-head','.jr-tabs','.jr-leaf','.jr-foot','header','.rt-body','.rt-list','article','footer','.rt-hike','.rt-from'].map(s=>[s,p.querySelector(s)]).filter(([,e])=>e).map(([s,e])=>[s,[...box(e),e.scrollWidth,e.scrollHeight]]));
      if(key==='bag'&&p.querySelector('.ex-item')&&!hero.length&&!p.querySelector('.ex-split.reading'))issues.push(['首件物品不可见']);
      if(key==='gate'&&!read('.rt-list [data-dest]').length)issues.push(['首站不可见']);
      return {key,width:innerWidth,height:innerHeight,safe,bounds,hero:hero.length,issues,parts};
    },[key,sel]);
    row.name=name;rows.push(row);
  };
  try{
    const sizes=[[277,181],[320,219],[344,258],[382,530],[440,337],[572,219],[663,336],[816,185],[1012,678]];
    for(const [width,height]of sizes){
      await page.setViewportSize({width,height});await settle();
      const record=[277,344,382,816,1012].includes(width);
      for(const key of only){
        const sel={bag:'.ecopanel',journal:'.journal-book',gate:'.routebook'}[key];
        await page.evaluate(key=>{
          if(key==='bag')PP.econ.openPanel('bag');
          if(key==='journal')PP.journal.open();
          if(key==='gate')PP.ROUTES.open({selected:'farm',go(){},choose(){},preview(){}});
        },key);
        await page.locator(sel).first().waitFor({state:'visible'});await settle();
        await capture(key,width+'-'+key,sel,record);
        if(key==='bag'){
          const item=page.locator('.ex-shelf .ex-item').first();
          await item.click();
          await capture(key,width+'-detail',sel,record);
          const back=page.locator('[data-shelf]:visible');
          if(await back.count())await back.click();
          await page.locator('.ecopanel .bar .x').click();
        }else if(key==='gate'){
          for(let n=1;n<3;n++){
            await page.locator('.routebook nav button').nth(n).click();
            if(record)await shot(width+'-group-'+n);
          }
          await page.locator(sel+' [data-cmd=close]').click();
        }else{
          await page.locator(sel+' .jr-close').click();
        }
        await page.locator(sel).waitFor({state:'detached'});
      }
    }
  }catch(e){await shot('failure');throw e;}
  finally{fs.writeFileSync(path.join(out,'pages.json'),JSON.stringify(rows,null,2));}
  const bad=rows.filter(v=>v.issues.length);
  if(!audit)assert(!bad.length,JSON.stringify(bad.slice(0,2)));
  return {scale,pages:rows.length,bad:bad.length};
}
runPlaytest(test,{deviceScaleFactor:scale,viewport:{width:817,height:563}}).catch(e=>{console.error(e);process.exitCode=1;});
