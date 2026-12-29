// node scripts/test-companion-portrait.cjs <out> [--all]
// 真实临时网页档。每个动物都检查相框出血、接触点、入口和关闭后桌面恢复。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const out=process.argv[2],all=process.argv.includes('--all');
fs.mkdirSync(out,{recursive:true});
async function play(page){
  const js=(fn,x)=>page.evaluate(fn,x);
  const q={rows:[],touch:[],errors:[]},record=()=>fs.writeFileSync(path.join(out,'visit.json'),JSON.stringify(q,null,2));
  const shot=(file)=>page.screenshot({path:path.join(out,file+'.png'),animations:'disabled'});
  try{
    const species=await js(async()=>{
      if(window.petAPI||PP.G.isle)throw Error('仅临时档');
      const {G,ui}=PP;
      PP.onboard?.hide();ui.closeAll();
      Object.assign(G.save.settings,{sound:false,mode:'mini',autoQuiet:false,quiet:false,names:'never',size:3});
      PP.doors.length=0;
      window.showOne=(id,long)=>{
        ui.closeAll();
        const p=PP.Pet.create(id,PP.SPECIES[id].coats[0],long?'叶尖的小小旅行家':PP.SPECIES[id].name,{shiny:false});
        p.interrupt(true);
        Object.assign(p,{x:G.W/2,y:G.ground,facing:1,anim:'idle',dizzy:0,inDen:false,inDoor:false,held:false,outing:null,peek:false,edgePeek:null,desktopArrival:null,isleHide:false,bubble:null,_shown:true,airborne:false});
        p.run('idle',function*(){this.anim='idle';yield 700;});
        G.pets=[p];G.all=[p];PP.doors.length=0;
        window.visiting=p;
        ui.petPanel(p);
        ui.tick();
      };
      await document.fonts.ready;
      return Object.keys(PP.SPECIES);
    });
    for(const [width,height] of [[350,342],[942,673]]){
      await page.setViewportSize({width,height});await page.waitForTimeout(120);
      const homes=new Set();
      for(const [i,id]of species.entries()){
        const info=await js(async([id,i])=>{
          const {G}=PP;
          G.save.settings.reduceMotion=i%2===0;
          showOne(id,i%3===0);
          const panel=document.querySelector('.portrait-book');
          if(!panel)throw Error('无档案 '+id);
          await document.fonts.ready;
          panel.getAnimations({subtree:true}).forEach(a=>{if(a.effect.getTiming().iterations!==Infinity)a.finish();});
          const $=s=>panel.querySelector(s),rect=e=>e.getBoundingClientRect();
          const stage=$('.meadow'),hit=$('.greet'),art=hit.querySelector('canvas'),before=rect(art);
          const url=getComputedStyle(stage).backgroundImage.match(/url\(["']?(.+?)["']?\)/)?.[1];
          const img=new Image();img.src=url;await img.decode();
          const inRect=(a,b)=>a.left>=b.left-.6&&a.right<=b.right+.6&&a.top>=b.top-.6&&a.bottom<b.bottom+.6;
          const contact=node=>{const b=rect(node);return node.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));};
          const errors=[];
          const check=(ok,k)=>{if(!ok)errors.push(k);};
          const sheet=stage.dataset.sheet||'',scene=stage.dataset.place;
          const original=PP.HAB[id]?.home||'forest';
          check(scene===(['antarctic','snow'].includes(original)?'frost':original),'栖息地');
          check(img.naturalWidth>=400,'背景缺失');
          check(PP.ui.atPortrait(visiting),'桌面重复');
          check(art.width===192&&art.height===192,'精度');
          check(hit.getAttribute('aria-label')?.includes(visiting.name)&&!hit.disabled&&contact(hit),'摸摸');
          check(!G.save.settings.reduceMotion||getComputedStyle($('.petals')).display==='none','减少动效');
          const buf=art.getContext('2d'),pix=buf.getImageData(0,0,192,192).data;
          let x0=192,x1=-1,y0=192,y1=-1,n=0;
          for(let i=0;i<192*192;i++)if(pix[4*i+3]>128){
            const x=i%192,y=Math.floor(i/192);
            x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);n++;
          }
          check(n>600&&x0>0&&x1<191&&y0>0&&y1<191,'触画布边 '+[n,x0,y0,x1,y1]);
          const l=rect(stage),a=rect(art);
          check(inRect({left:a.x+x0*a.width/192,top:a.y+y0*a.height/192,right:a.x+(x1+1)*a.width/192,bottom:a.y+(y1+1)*a.height/192},l),'超出底画');
          check((y1+1)/192>.67&&(y1+1)/192<.87,'落脚');
          for(const el of panel.querySelectorAll('.tend button,.tabs button,.bar .x,.nm button')){
            if(el.getClientRects().length&&!el.disabled)check(contact(el)&&inRect(rect(el),rect(panel)),'遮挡 '+el.className+(el.innerText||'').slice(0,4));
          }
          check($('.nm b').textContent===visiting.name,'名字');
          check(!panel.querySelector('.scrollwork'),'重复纸卷');
          const d=PP.openDoor(G.W/2,{petId:visiting.d.id});
          Object.assign(d,{phase:'open',hold:9,t:1.3});
          const paper=document.createElement('canvas');paper.width=G.W;paper.height=G.H;
          const ctx=paper.getContext('2d',{willReadFrequently:true});
          const hasDoor=()=>{ctx.clearRect(0,0,G.W,G.H);PP.doorsRenderBack(ctx);return ctx.getImageData(0,0,G.W,G.H).data.some((x,j)=>j%4===3&&x>14);};
          check(!hasDoor(),'本人门残留');
          d.petId='other';
          check(hasDoor(),'误关他人的门');
          d.petId=visiting.d.id;
          return {id,scene,sheet,errors,extent:[x0,y0,x1,y1,n],pos:[Math.round(before.x),Math.round(before.y)]};
        },[id,i]);
        q.rows.push({width,...info});q.errors.push(...info.errors.map(e=>width+' '+id+' '+e));
        const key=width+'-'+id;
        if(all||info.errors.length||!homes.has(info.scene)||['cat','arctichare','shark','hedgehog','fennec','seagull','gardeneel'].includes(id))await shot(key);
        homes.add(info.scene);
        const close=await js(()=>{
          PP.ui.closePanel();
          return !document.querySelector('.portrait-book')&&!PP.ui.atPortrait(visiting);
        });
        if(!close)q.errors.push(key+' 关闭后仍隐藏');
      }
      await js(()=>{PP.G.save.settings.reduceMotion=false;showOne('cat',false);});
      const greet=page.locator('.portrait-book button.greet');
      await greet.click({timeout:7000});await page.waitForTimeout(110);
      q.touch.push(await js(()=>({rub:!!document.querySelector('.meadow.nuzzle'),owner:!!PP.ui.atPortrait(visiting),held:visiting.held})));
      await shot(width+'-touch');await page.keyboard.press('Escape');
      if(await page.locator('.portrait-book').count())q.errors.push(width+' Esc 残留');
      await js(()=>{
        PP.ui.closeAll();PP.doors.length=0;
        const p=visiting,G=PP.G;
        for(const kind of ['eggPanel','collectionPanel','notePanel']){
          PP.ui[kind](p);
          const box=document.querySelector('.paper-leaf'),r=box.getBoundingClientRect();
          const X=p.x,Y=p.y;
          let shown=0;
          const draw=p.render;
          p.render=function(ctx){shown++;return draw.call(this,ctx);};
          try{
            p.x=Math.round(r.left+r.width/2);p.y=Math.min(G.ground,Math.round(r.bottom+7));
            PP.debug.render();
            if(!PP.ui.atPortrait(p)||PP.F.petBounds(p)||p.hit(...p.headPos)||shown)throw Error(kind+' 遮住时仍有像素或命中');
            PP.ui.closePanel();
            PP.debug.render();
            if(!shown||PP.ui.atPortrait(p)||!PP.F.petBounds(p)||!p.hit(...p.headPos))throw Error(kind+' 关闭后没有恢复');
            if(G.W>800){
              PP.ui[kind](p);
              p.x=G.W-72;p.y=G.ground;shown=0;
              PP.debug.render();
              if(!shown||!p.hit(...p.headPos))throw Error(kind+' 旁边的伙伴也被隐藏');
              PP.ui.closePanel();
            }
          }finally{p.render=draw;p.x=X;p.y=Y;}
        }
      });
      record();
    }
    assert.equal(q.touch.filter(r=>r.rub&&r.owner&&!r.held).length,2);
    assert.deepEqual(q.errors.slice(0,10),[]);
    return {frames:q.rows.length,scenes:[...new Set(q.rows.map(r=>r.scene))],touch:q.touch,errors:q.errors};
  }finally{record();}
}
runPlaytest(play,{nativeGPU:false,viewport:{width:350,height:342},initialSettings:{mode:'mini',sound:false}}).catch(e=>{console.error(e);process.exitCode=1;});
