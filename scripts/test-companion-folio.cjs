// 连续从桌面启动各窗口，使用临时档与模拟宠物。
// node scripts/test-companion-folio.cjs <证据目录> [--before] [--fast]
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const out=process.argv[2],before=process.argv.includes('--before'),fast=process.argv.includes('--fast');
fs.mkdirSync(out,{recursive:true});
async function play(page){
  const js=(fn,data)=>page.evaluate(fn,data),report={cases:0,issues:[],actions:[]},shot=name=>page.screenshot({path:path.join(out,name+'.png'),animations:'disabled'});
  const assertCase=(cond,title,detail)=>{report.cases++;if(!cond)report.issues.push([title,detail]);};
  await js(async()=>{
    const {G,ui}=PP,p=PP.mine()[0];
    PP.onboard?.hide();G.save.flags.eggHatched=1;
    p.d.name='小桃';PP.diary.add(p,'今天见到了月光蕨的新芽。','love');
    PP.diary.add(null,'窗边留着一行小脚印。','note');
    for(const [i,k] of Object.keys(PP.GIFTS).entries())if(i%3!==1)G.save.collection[k]=1+i%2;
    const who=()=>PP.mine().find(q=>q.d.id==='qa-cat');
    window.petView=job=>{
      ui.closeAll();const a=who();
      if(job==='pet')ui.petPanel(a);
      if(job==='diary')ui.diaryPanel(a);
      if(job==='map')ui.overview();
      if(job==='items')ui.collectionPanel();
      if(job==='eggs')ui.eggPanel();
      if(job==='coat')ui.coatPanel(a);
      if(job==='adopt')ui.adopt();
      if(job==='move')PP.moveHome(a);
      if(job==='memo')ui.notePanel(a);
      if(job==='rename')PP.renamePanel(a);
      if(job==='wild')PP.wild.adoptPanel(G.all.find(p=>p.d.wild));
      if(job==='pack')PP.econ.openPanel('bag',{pet:a.d.id});
      if(job==='pots')PP.econ.openPanel('gh');
      if(job==='herb')PP.HERBARIUM.page(0,()=>{});
      if(job==='journal')PP.journal.open();
      ui.tick();document.querySelectorAll('.scrollwork, .panel').forEach(el=>el.getAnimations().forEach(a=>a.finish()));
      PP.SCROLLWORK.place();
    };
    await document.fonts.ready;
  });
  const layout=async(job,width,height)=>{
    const a=await js(async()=>{
      const host=document.querySelector('.panel'),x=host?.querySelector('.bar .x:not(.mn)');
      if(!host)return {err:'missing'};
      const rect=t=>t.getBoundingClientRect(),r=rect(host),body=host.querySelector('.body')||host,over=[];
      for(const e of [host,body,...body.querySelectorAll('input:not([type=color]),button,.grid,.nm,.top, .needs,.list, .row,.home,.form, .pet-page, .info, .lead, .hero, .nav, .pages')]){
        if(e.clientWidth&&e.scrollWidth>e.clientWidth+3&&e.tagName!=='INPUT'&&getComputedStyle(e).overflowX!=='auto')over.push([e.className,e.scrollWidth-e.clientWidth]);
      }
      const contact=t=>{if(!t)return false;const a=rect(t);return t.contains(document.elementFromPoint(a.x+a.width*.5,a.y+a.height*.5));};
      const seal=document.querySelector('.scrollwork'),top=seal?.querySelector('svg'),foot=seal?.querySelector('.sw-foot');
      const stage=host.querySelector('.profile .meadow');
      let paper=!!(seal&&top&&foot&&rect(top).top>=-.5&&rect(foot).bottom<=innerHeight+.5);
      let evidence;
      if(host.matches('.portrait-book')){
        const btn=stage?.querySelector('.greet'),art=stage?.querySelector('canvas');
        const url=stage&&getComputedStyle(stage).backgroundImage.match(/url\(["']?(.+?)["']?\)/)?.[1];
        let loaded=false;
        if(url){
          const img=new Image();img.src=url;
          loaded=await img.decode().then(()=>img.naturalWidth>=400&&img.naturalHeight>=400,()=>false);
        }
        evidence={loaded,sealed:!!seal,target:contact(btn),width:art?.width,bottom:art?rect(art).bottom-r.bottom:0,left:art?rect(art).left-r.left:0};
        paper=!!(!seal&&loaded&&art&&art.width>=128&&rect(art).bottom<=r.bottom+.5&&
          rect(art).left>=r.left-.5&&btn?.getAttribute('aria-label')&&(btn.disabled||contact(btn)));
      }
      if(host.matches('.ecopanel')){
        // 行囊和四盆总览用分栏目录。每盆的原位小笺仍须检验真实卷纸首尾。
        const tabs=host.querySelectorAll('.ex-tabs [data-tab]'),group=host.querySelector('.ex-tabs [aria-pressed=true]');
        const leaf=host.querySelector('.ex-nav [aria-pressed=true]');
        paper=!seal&&contact(x)&&tabs.length===4&&contact(group)&&contact(leaf)&&contact(host.querySelector('.ex-journal'));
        evidence={count:tabs.length,group:group?.dataset.tab,leaf:leaf?.dataset.tab,sealed:!!seal};
      }
      if(host.matches('.herb-page')){
        const cv=host.querySelector('figure canvas[data-part]');
        paper=!!(paper&&cv&&cv.width>=224&&rect(cv).width>=62&&contact(host.querySelector('[data-herb]')));
        evidence={art:cv?.dataset.part,width:cv&&rect(cv).width};
      }
      if(host.matches('.paper-leaf')){
        const stage=host.querySelector('.painting');
        const url=stage&&getComputedStyle(stage).backgroundImage.match(/url\(["']?(.+?)["']?\)/)?.[1];
        paper=!seal&&contact(x);
        if(host.matches('[data-folio=adopt],[data-folio=coat-ed]')){
          const paint=stage?.querySelector('canvas'),img=new Image();
          if(url)img.src=url;
          const loaded=!!url&&await img.decode().then(()=>img.naturalWidth>=800,()=>false);
          paper=!!(paper&&loaded&&paint&&paint.width>=192&&rect(stage).width>51&&rect(stage).height>51);
          evidence={loaded,url,w:stage&&rect(stage).width,h:stage&&rect(stage).height};
        }
      }
      const portraits=[...host.querySelectorAll('.adopt canvas,.profile canvas,.coat-ed canvas,.adopt-wild canvas,.potcard figure canvas')],missing=[];
      for(const [i,c]of portraits.entries()){
        const a=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
        if(!a.some((q,j)=>j%4===3&&q))missing.push(i);
      }
      return {fit:r.left>=4&&r.top>=1&&r.right<=innerWidth-4&&r.bottom<=innerHeight,r:[r.x,r.y,r.width,r.height].map(Math.round),over,missing,scroll:host.dataset.scroll||'',paper,evidence,
        close:contact(x)||!!host.querySelector('[data-jr=close],.ex-close'),p:portraits.length,ready:!host.textContent.includes('undefined')};
    });
    const name=width+'x'+height+'-'+job;
    if(fast||width===350||width===942)await shot(name);
    assertCase(a.fit&&a.ready&&a.close&&!a.over?.length&&!a.missing?.length&&a.paper,name,a);
    await js(()=>PP.ui.closeAll());
    assertCase(await js(()=>!document.querySelector('.scrollwork,.panel')),name+' 残留',a);
  };
  let sizes=fast?[[350,342],[942,673]]:[[350,342],[424,300],[320,485],[618,422],[942,673],[1536,835]];
  const jobs='pet adopt coat diary items eggs memo rename move map wild pack pots journal herb'.split(' ');
  for(const [width,height]of sizes){
    await page.setViewportSize({width,height});await page.waitForTimeout(80);
    for(const job of jobs){
      await js(job=>petView(job),job);await page.waitForTimeout(75);await layout(job,width,height);
    }
  }
  fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(report,null,2));
  if(!before)assert.deepEqual(report.issues,[]);
  return {cases:report.cases,issues:report.issues.length};
}
runPlaytest(play,{nativeGPU:false,persistOnReload:true}).catch(e=>{console.error(e);process.exitCode=1;});
