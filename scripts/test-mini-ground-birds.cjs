// node scripts/test-mini-ground-birds.cjs <out> [--observe]
// 在隔离的真实页面中量着地，独立读落足行。没有读取宠物内部的脚坐标或为测试加渲染分支。
// --observe 仅留改前反例，失败仍写在 report.json，不可用作验收。
'use strict';
const fs=require('node:fs'),path=require('node:path'),{runPlaytest}=require('./playtest-browser.cjs');
const out=path.resolve(process.argv[2]||'../Desktopia-evidence/B9/b112-valley/birds');
const observe=process.argv.includes('--observe');
fs.mkdirSync(out,{recursive:true});
async function play(page){
  const session=await page.context().newCDPSession(page),results=[];
  await page.exposeFunction('saveStrip',(name,url)=>fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(url.split(',')[1],'base64')));
  try{
    for(const dpr of [1,1.25,1.5,2]){
      await session.send('Emulation.setDeviceMetricsOverride',{width:872,height:472,deviceScaleFactor:dpr,mobile:false});
      await page.waitForFunction(d=>window.devicePixelRatio===d,dpr);
      const result=await page.evaluate(async ratio=>{
        if(PP.G.isle||window.petAPI)throw Error('仅限浏览器的独立档');
        const {G,Pet,SPECIES,SPR}=PP,s=G.save.settings,M=G.mouse,birds=['chick','duck','penguin'];
        const errors=[],check=(ok,...why)=>{if(!ok&&errors.length<24)errors.push(why.join(' '));};
        const r={ratio,art:0,frames:0,eyes:0,trips:0,stops:0,looks:0,quiet:0,blocked:0,midsole:[],fixed:[],cost:[],wake:0,footPairs:[],screen:[],errors};
        PP.ui.closeAll();G.bar=null;G.hoverPet=null;G.user.typing=false;
        Object.assign(s,{mode:'mini',size:1,peek:false,sound:false,autoQuiet:false,quiet:false,names:'never',reduceMotion:false});
        // 固定测试行为中的随机性。真实用户不受影响。
        let seed=437;const random=Math.random;
        Math.random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
        try{
          function create(id,f,coat=SPECIES[id].coats[0]){
            const p=Pet.create(id,coat,id,{shiny:false});p.interrupt(true);
            Object.assign(p,{x:480,y:G.ground,t:12.74,anim:'idle',eyes:'open',mouth:'w',look:[0,0],blinking:0,expr:null,
              _shown:true,held:false,airborne:false,sleeping:false,blinkT:90,facing:f,transit:false,hat:null,scaleMul:1,
              inDoor:false,outing:null,inDen:false,isleHide:false,edgePeek:null,peek:false,carry:null,petting:0,thrown:false});
            Object.assign(M,{onScreen:false,down:false,lastMove:0});
            p.run('idle',function*(){this.anim='idle';yield 42;});
            return p;
          }
          function canvas(w,h){
            const c=document.createElement('canvas');c.width=w*ratio;c.height=h*ratio;
            const q=c.getContext('2d',{willReadFrequently:true});q.imageSmoothingEnabled=false;return q;
          }
          const board=canvas(192,180);
          const sheet=(size,cols=10,rows=12)=>{
            const w=40*size,h=36*size,q=canvas(w*cols,h*rows),W=w*ratio,H=h*ratio;
            return {add(row,j,ctx=board){
              const x=W*j,y=H*row;
              q.fillStyle=row%2?'#314554':'#c4d4d7';q.fillRect(x,y,W,H);
              q.fillStyle=row%2?'#495b65':'#adc1c4';q.fillRect(x,y+H-2*size*ratio,W,1);
              q.drawImage(ctx.canvas,96*ratio-W/2,156*ratio-H+2*size*ratio,W,H,x,y,W,H);
            },save:name=>saveStrip(name+'-s'+size+'-d'+ratio,q.canvas.toDataURL())};
          };
          function render(p){
            board.resetTransform();board.clearRect(0,0,board.canvas.width,board.canvas.height);
            const u=96-Math.round(p.x),v=156-Math.round(p.y);
            board.setTransform(ratio,0,0,ratio,u*ratio,v*ratio);p.render(board);r.frames++;
            const b=p._stamp;
            if(!b)throw Error('没有像素贴图 '+p.d.species);
            check(!!b.fine===(ratio*s.size>=2),'密度',p.d.species,s.size,p.anim);
            check(b.extent.left<20&&b.extent.right<20&&b.extent.foot<=1,'出界',p.d.species,p.anim,JSON.stringify(b.extent));
            const [hx,hy]=p.headPos;
            check(p.hit(hx,hy),'眼位穿透',p.d.species,p.anim);
            return b;
          }
          // 外描边下沿必须在同一排，底下没有投影，抬起脚时该侧底部应留白。
          function sole(b){
            const sub=b.fine?2:1,pix=b.fine||b,y=sub===2?62:31;
            let lo=Infinity,hi=-Infinity;
            for(let x=3*sub;x<29*sub;x++)if(pix.get(x,y)){lo=Math.min(lo,x);hi=x;}
            return lo<=hi?[(lo+hi+1)/(2*sub)-16,(hi+1-lo)/sub]:null;
          }
          // 另作一对相同测试色卡，只有脚掌颜色不同，以像素差找出两脚。正式截图仍然只用游戏的原生羽色。
          function footprint(a,b){
            const mask=new Set(),scale=a.fine?2:1,first=a.fine||a,second=b.fine||b;
            for(let j=25*scale;j<30*scale;j++)for(let i=7*scale;i<25*scale;i++){
              const c=first.get(i,j),m=second.get(i,j);
              if(c!==m&&m&&parseInt(m.slice(3,5),16)>94)mask.add(j*80+i);
            }
            let n=0;
            while(mask.size){
              const stack=[mask.values().next().value];let size=0;
              while(stack.length){
                const i=stack.pop();
                if(!mask.delete(i))continue;
                stack.push(i+1,i-1,i-80,i+80);size++;
              }
              if(size>=2)n++;
            }
            return n;
          }
          // 画到真实 DPR 画布再读最底一行。去掉取景平移，换算到桌面逻辑单位。
          function screenFoot(p){
            const W=board.canvas.width,top=Math.floor(156*ratio)-6;
            const pixels=board.getImageData(0,top,W,15).data;
            for(let y=14;y>=0;y--){
              let lo=W,hi=-1;
              for(let x=0;x<W;x++)if(pixels[(y*W+x)*4+3]>=128){lo=Math.min(lo,x);hi=x;}
              if(hi>=0)return ((hi+lo+1)/(2*ratio)-96+Math.round(p.x))/G.S;
            }
            return NaN;
          }
          function eyes(b,label){
            const sub=b.fine?2:1,pix=b.fine||b;
            check(b.eyes?.length===2,'双眼',label);
            for(const [x,y] of b.eyes){
              let white=0,pupil=0;
              for(let j=(y-2)*sub;j<(y+2)*sub;j++)for(let i=(x-1)*sub;i<(x+2)*sub;i++){
                const c=pix.get(i,j);
                if(c==='#ffffff'||c==='#fffbf0')white++;
                if(c==='#12111b')pupil++;
              }
              check(white>=2&&pupil>=2,'眼白或瞳仁',label,white,pupil);r.eyes++;
            }
          }
          // 每种羽色双向步行，四分之一步里掌心在世界空间应固定，容差仅一格的栅格取整。
          if(ratio===1)for(const id of birds)for(const fast of [false,true])for(const detail of [false,true]){
            let worst=0,missing=0,swings=0,read=0;
            const stride=SPR.strideSpan(id,fast),anim=fast?'run':'walk';
            const coat=SPECIES[id].coats[0],pal={...SPR.PAL[id][coat]},marker={...pal,paw:'#22b676'};
            let separate=0;
            for(let j=0;j<64;j++){
              const args={species:id,coatKey:coat,facing:1,anim,stepCycle:j/64,miniDetail:detail};
              const n=footprint(SPR.drawPet({...args,pal}),SPR.drawPet({...args,pal:marker}));
              if(n===2)separate++;
              if(j===16||j===48)check(n===2,'抬步两只脚叠住',id,anim,detail,j,n);
            }
            check(separate>=38,'两脚太久交叠',id,anim,detail,separate);
            r.footPairs.push({id,anim,detail,separate});
            for(const coat of [...SPECIES[id].coats,'shiny'])for(const f of [-1,1]){
              const p=create(id,f,coat),stands=[[],[]],ranges=[[],[]];
              for(let j=0;j<64;j++){
                const phase=j/64,h=j>>5,z=j%32;
                const b=SPR.drawPet({species:id,coatKey:coat,pal:SPR.PAL[id][coat],facing:f,anim,
                  miniDetail:detail,t:12+phase*stride/(fast?SPECIES[id].run:SPECIES[id].speed)*2,
                  stepCycle:phase,look:[f,.16],eyes:'open',mouth:'w',deskTravel:{move:1,facing:f,run:fast,cycle:phase}});
                eyes(b,id+'/'+coat+'/'+anim);
                const foot=sole(b);r.art++;
                if(!foot){missing++;continue;}
                if(z>=9&&z<=23){
                  stands[h].push(f*foot[0]+phase*stride);ranges[h].push(foot[1]);read++;
                }
              }
              for(let i=0;i<2;i++){
                const x=stands[i];worst=Math.max(worst,Math.max(...x)-Math.min(...x));
                if(Math.max(...ranges[i])<=5)swings++;
              }
            }
            r.midsole.push({id,anim,detail,worst:+worst.toFixed(3),missing,swings,read});
            check(!missing&&swings===16&&worst<=1/(detail?2:1)+.001,'支撑脚移动或缺失',id,anim,detail,worst,missing,swings);
          }
          if(ratio===1)for(const id of birds){
            const p=create(id,1);
            const a={species:id,pal:p.pal,coatKey:p.d.coat,facing:1,look:[.91,.1],eyes:'open',mouth:'w',miniDetail:true,anim:'walk',stepCycle:.248,t:5.18};
            const b=SPR.drawPet(a).fine.d;
            a.t+=.139;const c=SPR.drawPet(a).fine.d;
            const changes=c.reduce((n,v,i)=>n+(b[i]===v?0:1),0);
            check(changes===0,'同一落脚相位仍自己扑翅',id,changes);
            r.fixed.push({id,changes});
            for(const act of ['idle','walk']){
              const times=[];a.anim=act;
              for(let j=-1;j<4;j++){
                const start=performance.now();
                for(let i=0;i<192;i++){a.t+=1/60;a.stepCycle=i/192;SPR.drawPet(a);}
                if(j>=0)times.push((performance.now()-start)/192);
              }
              times.sort((a,b)=>a-b);
              r.cost.push({id,act,ms:+((times[1]+times[2])/2).toFixed(4)});
            }
          }
          for(const size of ratio===1?[1,2,3,4]:[1,2]){
            s.size=size;
            const film=sheet(size);
            const coats=ratio===1&&size===3?sheet(size,8,3):null;
            const naps=ratio===1&&size===3?sheet(size,12,3):null;
            for(const [i,id] of birds.entries()){
              if(coats)for(const [k,coat] of [...SPECIES[id].coats,'shiny'].entries()){
                const p=create(id,1,coat);
                for(let j=0;j<2;j++){
                  p.anim=j?'walk':'idle';p.target=j?p.x+74:null;p.stepCycle=.26;p.facing=j?-1:1;
                  if(coat==='shiny')p.d.shiny=true;
                  render(p);coats.add(i,k*2+j);
                }
              }
              for(const f of [-1,1]){
                for(const fast of [false,true]){
                  const p=create(id,f),[lo,hi]=PP.miniZone();
                  p.x=f>0?lo+4:hi-4;
                  const goal=p.x+f*Math.min(hi-lo-8,47*size),span=SPR.strideSpan(id,fast);
                  p.run('trail',function*(){yield this.goto(goal,fast);this.anim='idle';yield 2;});
                  let after=-1,slide=0,columns=0,stopped=false;
                  const feet=new Map();
                  for(let j=0;j<480;j++){
                    const prev=p.x;p.update(1/60);
                    if(p.target==null)after++;
                    if(after>=21)break;
                    const b=render(p);
                    check(!!sole(b),'悬空',id,size,f,p.anim,j);
                    if(after<0){
                      slide+=Math.abs(p.x-prev)/size;
                      const phase=p.stepCycle%.5;
                      if(phase>=.14&&phase<=.36&&p.deskTravel?.move===1){
                        const k=Math.floor(slide/span*2),foot=screenFoot(p);
                        if(!feet.has(k))feet.set(k,[]);
                        feet.get(k).push(foot);
                      }
                      if(f===1&&columns<10&&slide>span*(1+columns/10)){
                        film.add(i*4+(fast?1:0),columns++);
                      }
                    }else{
                      if(p.deskTravel)stopped=true;
                      if(f===1&&fast&&after%2===0&&after<20)film.add(i*4+2,after/2);
                    }
                  }
                  r.trips++;if(stopped)r.stops++;
                  const pairs=[...feet.values()].filter(v=>v.length>=2);
                  const drift=Math.max(...pairs.map(v=>Math.max(...v)-Math.min(...v)));
                  const limit=1/(ratio*size>=2?2:1)+1/size+1/(ratio*size);
                  r.screen.push({id,size,f,fast,steps:pairs.length,drift:+drift.toFixed(3),limit:+limit.toFixed(3)});
                  check(pairs.length>=2&&Number.isFinite(drift)&&drift<=limit+.001,'落脚画布滑移',id,size,f,fast,drift,limit);
                  check(stopped&&!p.deskTravel&&Math.abs(p.x-goal)<3.01&&p.anim==='idle'&&after===21,'停步',id,f,size,fast,after);
                  check(f<0||columns===10,'路径太短',id,fast,columns);
                }
                const p=create(id,f),x=p.x;
                s.quiet=true;render(p);
                let started=0,active=false;
                for(let j=0;j<40;j++){
                  Object.assign(M,{x:p.x+f*18.15*size,y:p.y-14*size,onScreen:true,lastMove:Date.now()-215-j*33});
                  p.update(1/30);const b=render(p);
                  if(p.eyeS?.greet&&!active)started++;
                  active=!!p.eyeS?.greet;
                  check(!p.hit(M.x,M.y)&&!p.bubble&&p.x===x&&sole(b),'探看抢占或悬空',id,f,size,j);
                  if(f===1&&j%4===0)film.add(i*4+3,j/4);
                }
                r.looks++;if(started===1&&!active)r.quiet++;
                check(!active&&started===1,'探看次数',id,size,f,started);
                s.quiet=false;
              }
              if(naps){
                const p=create(id,1);
                p.sleepiness=()=>0;p.n.energy=100;
                p.run('sleep',PP.ACTIONS.sleep);
                let nap=false,waking=0;
                for(let j=0;j<750;j++){
                  p.n.energy=100;p.update(1/30);
                  if(p.sleeping&&!nap){nap=true;render(p);naps.add(i,0);}
                  if(p.anim==='stretch'){
                    check(!!p.loosen?.waking,'醒来伸展',id);
                    if(waking%5===0&&waking<45){render(p);naps.add(i,1+waking/5);}
                    waking++;
                  }else if(waking){
                    check(p.anim==='idle'&&!p.loosen,'醒后回正',id);
                    render(p);naps.add(i,10);p.update(.15);render(p);naps.add(i,11);r.wake++;
                    break;
                  }
                }
                check(nap&&waking>=44&&waking<=47,'醒来帧数',id,waking);
              }
              for(const blocked of ['typing','reduced','focus','food','drag','note','letter','sleep']){
                const p=create(id,1);
                Object.assign(M,{x:p.x+17*size,y:p.y-14*size,onScreen:true,lastMove:Date.now()-210});
                if(blocked==='food')p.anim='eat';
                if(blocked==='typing')G.user.typing=true;
                if(blocked==='reduced')s.reduceMotion=true;
                if(blocked==='drag')M.down=true;
                if(blocked==='sleep')p.sleeping=true;
                if(blocked==='note')p.bubble={kind:'remind'};
                if(blocked==='letter'){p.anim='type';p.keyBeat(Date.now());}
                if(blocked==='focus'){s.quiet=true;PP.F.pomo.phase='focus';}
                p.updateLook(1/30);
                check(!p.eyeS?.greet,'被占用时探看',id,blocked);
                r.blocked++;G.user.typing=false;s.quiet=s.reduceMotion=false;PP.F.pomo.phase='off';
              }
            }
            await film.save('motion');if(coats)await coats.save('coats');if(naps)await naps.save('wake');
          }
        }finally{Math.random=random;}
        return r;
      },dpr);
      results.push(result);
    }
  }finally{await session.send('Emulation.clearDeviceMetricsOverride');await session.detach();}
  const ok=results.every(r=>!r.errors.length);
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({ok,observe,results},null,2));
  if(!ok&&!observe)throw Error(JSON.stringify(results.map(r=>r.errors.slice(0,3))));
  return results.map(({ratio,art,frames,trips,stops,quiet,blocked,errors})=>({ratio,art,frames,trips,stops,quiet,blocked,errors:errors.slice(0,3)}));
}
runPlaytest(play,{nativeGPU:false,viewport:{width:872,height:472},initialSettings:{mode:'mini'},async setup(page){
  await page.addInitScript(()=>{const raf=requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>f.name==='loop'?0:raf(f);});
}}).catch(e=>{console.error(e);process.exitCode=1;});
