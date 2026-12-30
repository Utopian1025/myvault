// node scripts/test-journey-index.cjs OUT [--scale=1] [--audit]
// 不建模的版式扫描。只给隔离窗口露出真实排版入口，目录文字、样式与读屏标签均用产品代码。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const out=process.argv[2],scale=Number(process.argv.find(q=>q.startsWith('--scale='))?.slice(8)||1);
const src=fs.readFileSync(path.join(__dirname,'../renderer/js/island.js'),'utf8').replace('  PP.isle = {',`  PP.isle = {
    indexTest(cup,tab){
      fpMenu=true;fp.roamTab=tab;fp.cup=cup?{}:null;
      fpBar();
    },`);
assert(src.includes('indexTest(cup'));
fs.mkdirSync(out,{recursive:true});
async function test(page){
  await page.evaluate(async()=>{
    window.requestAnimationFrame=()=>0;PP.g3.draw=()=>null;
    Object.assign(PP.G.save.settings,{fpMouse:false,fpFull:true,fpMap:true});
    PP.setView('isle');PP.isle.sync();PP.isle.fpStart();
    await document.fonts.ready;
  });
  const rows=[];
  for(const width of [277,307,320,344,380,462,816])for(const height of [181,195,202,218,235,245,258,277,298,309,334,373,423,503,640]){
    await page.setViewportSize({width,height});
    const pair=await page.evaluate(async()=>{
      window.dispatchEvent(new Event('resize'));PP.isle.layout();
      const items=[];
      for(const cup of [false,true]){
        PP.isle.indexTest(cup,-1);
        const menu=document.querySelector('.fpbar .jy-index'),body=menu.querySelector('.roam-body');
        await document.fonts.ready;
        const bar=menu.parentElement,view=menu.getBoundingClientRect(),p=body.getBoundingClientRect();
        const set={cup,width:innerWidth,height:innerHeight,tall:parseFloat(bar.style.getPropertyValue('--roam-height')),
          widthFit:view.width,mode:bar.className.split('journey-tools').pop(),scroll:body.scrollHeight-body.clientHeight,
          errors:[],min:1e3};
        if(view.y<0||view.x<0||view.right>innerWidth+.5||view.bottom>PP.safeB()+.5)set.errors.push('出屏');
        if(set.scroll>1)set.errors.push('滚页');
        const buttons=body.querySelectorAll('button');
        if(buttons.length!==(cup?9:8))set.errors.push('入口数');
        for(const b of buttons){
          const r=b.getBoundingClientRect();
          set.min=Math.min(set.min,r.height);
          if(r.height<23.5||b.scrollWidth>b.clientWidth+1||b.scrollHeight>b.clientHeight+1||r.top<p.top-.5||r.bottom>p.bottom+.5)
            set.errors.push(b.dataset.a);
          if(!b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))set.errors.push(b.dataset.a+' 受遮挡');
        }
        items.push(set);
      }
      return items;
    });
    rows.push(...pair);
    if([277,344,380].includes(width)&&[181,258,373].includes(height))await page.screenshot({path:path.join(out,width+'x'+height+'.png'),omitBackground:true});
  }
  fs.writeFileSync(path.join(out,'index.json'),JSON.stringify(rows,null,2));
  const issues=rows.filter(q=>q.errors.length);
  if(!process.argv.includes('--audit'))assert(!issues.length,JSON.stringify(issues.slice(0,2)));
  return {scale,count:rows.length,issues:issues.length,min:Math.min(...rows.map(q=>q.min))};
}
runPlaytest(test,{nativeGPU:false,deviceScaleFactor:scale,viewport:{width:477,height:530},setup:async page=>{
  await page.route('**/island.js*',r=>r.fulfill({status:200,contentType:'application/javascript; charset=utf-8',body:src}));
}}).catch(e=>{console.error(e);process.exitCode=1;});
