// 在同一个临时页面交替跑小稿和细稿，含快速打字变色。只测 Pet.render 与当前页面的保留量。
'use strict';
const fs=require('node:fs'),path=require('node:path'),{runPlaytest}=require('./playtest-browser.cjs');
const out=path.resolve(process.argv[2]||'../Desktopia-evidence/B9/main/sprite-cost');
fs.mkdirSync(out,{recursive:true});
async function play(page){
  const client=await page.context().newCDPSession(page);
  const heap=async()=>{
    await client.send('HeapProfiler.collectGarbage');
    const usage=await client.send('Runtime.getHeapUsage'),c=await client.send('Memory.getDOMCounters');
    return {used:usage.usedSize,array:usage.backingStorageSize,nodes:c.nodes,listeners:c.jsEventListeners,documents:c.documents};
  };
  try {
    const count=await page.evaluate(()=>{
      const {G,SPECIES,Pet,SPR}=PP,s=G.save.settings;
      if(window.petAPI||G.isle)throw Error('需要临时存档');
      PP.ui.closeAll();G.bar=null;
      Object.assign(s,{mode:'mini',quiet:true,autoQuiet:false,sound:false,names:'never',size:2});
      const cv=document.createElement('canvas');cv.width=204;cv.height=170;
      const ctx=cv.getContext('2d',{willReadFrequently:true}),draw=SPR.drawPet;
      const list=Object.keys(SPECIES).map(id=>{
        const p=Pet.create(id,SPECIES[id].coats[0],id,{shiny:false});p.interrupt(true);
        Object.assign(p,{x:102,y:136,t:.32,held:false,carry:null,airborne:false,outing:null,inDen:false,inDoor:false,isleHide:false,transit:false,blinking:0,
          mouth:'w',expr:null,eyes:'open',peek:false,target:null,anim:'idle',edgePeek:null});
        return p;
      });
      let active=true;
      SPR.drawPet=p=>{p.miniDetail=active;return draw(p);};
      window.paintStep=(k,detail,action)=>{
        active=detail;
        for(let i=0;i<list.length;i++){
          const p=list[i];
          p.t=(i*7+k)/30;p.anim=action;p.heat=action==='type'?.65:0;
          p.look=[Math.cos(p.t),Math.sin(p.t)];p.leftBeat=k%2===0;p.lastBeat=Date.now()-(k%3)*82;
          ctx.clearRect(0,0,204,170);p.render(ctx);
          if(!!p._stamp?.fine!==active)throw Error('没有按测试档绘制');
        }
      };
      return list.length;
    });
    const sample=rounds=>page.evaluate(({rounds,count})=>{
      const record={};
      for(let k=0;k<rounds;k++)for(const action of ['idle','type'])for(const quality of k%2?[true,false]:[false,true]){
        const id=action+(quality?'-64':'-32'),s=record[id]||(record[id]=[]);
        const t=performance.now();window.paintStep(k,quality,action);
        s.push((performance.now()-t)/count);
      }
      return Object.fromEntries(Object.entries(record).map(([id,s])=>{
        s.sort((a,b)=>a-b);
        return [id,{median:+s[Math.floor(s.length*.5)].toFixed(4),p90:+s[Math.floor(s.length*.9)].toFixed(4)}];
      }));
    },{rounds,count});
    await sample(8);const initial=await heap();
    const a=await sample(16),middle=await heap(),b=await sample(16),end=await heap();
    const data={count,frames:32*count*4,initial,middle,end,change:end.used-initial.used,first:a,second:b};
    fs.writeFileSync(path.join(out,'perf.json'),JSON.stringify(data,null,2));return data;
  }finally{await client.detach();}
}
runPlaytest(play,{nativeGPU:false,initialSettings:{mode:'mini'},async setup(page){
  await page.addInitScript(()=>{const raf=requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>f.name==='loop'?0:raf(f);});
}}).catch(e=>{console.error(e);process.exitCode=1;});
