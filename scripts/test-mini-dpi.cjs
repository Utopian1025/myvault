// 在隔离的浏览器上下文里切换真实 DPR，并模拟 Electron 用 DIP 给出整数坐标。
// 身体轮廓经过半格缩放，整格有画面时不能漏点，整格透明时必须点穿。
'use strict';
const fs=require('node:fs'),path=require('node:path'),{runPlaytest}=require('./playtest-browser.cjs');
const out=path.resolve(process.argv[2]||'../Desktopia-evidence/B9/main/dpi');
fs.mkdirSync(out,{recursive:true});
async function play(page) {
  const session=await page.context().newCDPSession(page),summary=[];
  await page.exposeFunction('drawer',(n,data)=>fs.writeFileSync(path.join(out,n+'.png'),Buffer.from(data.split(',')[1],'base64')));
  try{
    for(const dpr of [1,1.25,1.5,1.75,2]) {
      await session.send('Emulation.setDeviceMetricsOverride',{width:974,height:593,deviceScaleFactor:dpr,mobile:false});
      await page.waitForFunction(d=>window.devicePixelRatio===d,dpr);
      const record=await page.evaluate(async ratio=>{
        const {G,Pet,SPECIES}=PP,settings=G.save.settings;
        if(G.isle||window.petAPI)throw Error('只在浏览器临时档中测试');
        PP.ui.closeAll();
        Object.assign(settings,{mode:'mini',names:'never',sound:false,autoQuiet:false,quiet:true});G.bar=null;
        const report={ratio,frames:0,stampErrors:0,missed:0,extra:0,mixed:0,centers:0,probes:0,phase:[],errors:[]};
        const canv=(w,h)=>{
          const cv=document.createElement('canvas');cv.width=w*ratio;cv.height=h*ratio;
          const ctx=cv.getContext('2d',{willReadFrequently:true});
          ctx.setTransform(ratio,0,0,ratio,0,0);ctx.imageSmoothingEnabled=false;return ctx;
        };
        const tile=canv(312,284),strip=canv(4*120,3*108),W=tile.canvas.width,H=tile.canvas.height;
        const animals=['cat','hedgehog','rabbit','penguin','dog','frog','zebra','parrot','dragon','deer','camel','gardeneel'];
        const poses=[{},{facing:-1,anim:'walk',stepCycle:.44,target:304},{anim:'type',leftBeat:true},{anim:'sleep',eyes:'closed'}, {anim:'idle',transform:'rotL'}];
        for(const [i,id] of animals.entries()) {
          const p=Pet.create(id,SPECIES[id].coats[0],id,{shiny:false});p.interrupt(true);
          Object.assign(p,{expr:null,t:.34,action:'idle',blush:false,held:false,peek:false,inDen:false,inDoor:false,look:[.4,0],thrown:false,
            airborne:false,isleHide:false,carry:null,outing:null,petting:0,transit:false,blinking:0,edgePeek:null,wade:0,sinkOut:0});
          for(const size of PP.SIZES.map(row=>row[0]))for(const [j,pose]of poses.entries()){
            Object.assign(p,{x:154+i%4,y:260-j,eyes:'open',facing:1,target:null,transform:null,anim:'idle',lastBeat:Date.now()-53},pose);
            settings.size=size;tile.clearRect(0,0,312,284);p.render(tile);report.frames++;
            if(!!p._stamp?.fine!==(ratio*size>=2))report.stampErrors++;
            if(!j&&size===3){
              const x=i%4*120,y=(i/4|0)*108;
              strip.fillStyle=i%3===1?'#e2c9ac':'#415460';strip.fillRect(x,y,120,108);
              strip.drawImage(tile.canvas,x+60-p.x,y+99-p.y,312,284);
            }
            const x1=p.x-22*size,x2=p.x+22*size,y1=p.y-41*size,y2=p.y+2*size;
            const pixels=tile.getImageData(0,0,W,H).data;
            let mm=0,ex=0;
            for(let y=y1;y<=y2;y++)for(let x=x1;x<=x2;x++){
              const hit=!!p.hit(x,y);
              report.probes++;
              const cx=Math.floor((x+.5)*ratio),cy=Math.floor((y+.5)*ratio);
              const center=!!pixels[(cy*W+cx)*4+3];
              if(hit===center)continue;
              report.centers++;
              let mixed=false;
              const l=Math.floor(x*ratio),r=Math.ceil((x+1)*ratio);
              for(let a=Math.floor(y*ratio);a<Math.ceil((y+1)*ratio)&&!mixed;a++)for(let b=l;b<r;b++){
                if(!!pixels[(a*W+b)*4+3]!==center){mixed=true;break;}
              }
              if(mixed){report.mixed++;continue;}
              if(hit&&size===1)continue;
              if(hit)ex++;else mm++;
              if(report.errors.length<6)report.errors.push([id,size,j,x,y,hit]);
            }
            if(mm||ex) {
              report.missed+=mm;report.extra+=ex;
              if(report.phase.length<9)report.phase.push([id,size,j,mm,ex]);
            }
          }
        }
        await drawer('dpi'+Math.round(100*ratio),strip.canvas.toDataURL());
        return report;
      },dpr);
      summary.push(record);fs.writeFileSync(path.join(out,'test.json'),JSON.stringify(summary,null,2));
    }
  }finally{await session.send('Emulation.clearDeviceMetricsOverride');await session.detach();}
  if(summary.some(s=>s.stampErrors||s.missed||s.extra))throw Error(JSON.stringify(summary.filter(r=>r.errors.length).map(s=>[s.ratio,s.errors[0],s.missed,s.extra])));
  return summary;
}
runPlaytest(play,{nativeGPU:false,initialSettings:{mode:'mini'},async setup(page){
  await page.addInitScript(()=>{const raf=requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>f.name==='loop'?0:raf(f);});
}}).catch(e=>{console.error(e);process.exitCode=1;});
