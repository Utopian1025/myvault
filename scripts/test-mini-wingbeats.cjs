// node scripts/test-mini-wingbeats.cjs <out> [--observe]
// 地上小跳、原地展翼、停住、探看分别经过真实行动和渲染入口。只在浏览器独立存档中运行。
// --observe 用于留存旧版失败画面。报告未清零时不得当作验收。
'use strict';
const fs=require('node:fs'),path=require('node:path'),{runPlaytest}=require('./playtest-browser.cjs');
const out=path.resolve(process.argv[2]||'../Desktopia-evidence/B9/b112-valley/wings');
const observe=process.argv.includes('--observe');
fs.mkdirSync(out,{recursive:true});
async function play(page){
  const session=await page.context().newCDPSession(page),results=[];
  await page.exposeFunction('savePhoto',(n,url)=>fs.writeFileSync(path.join(out,n+'.png'),Buffer.from(url.split(',')[1],'base64')));
  try{
    for(const dpr of [1,1.25,1.5,2]){
      await session.send('Emulation.setDeviceMetricsOverride',{width:894,height:497,deviceScaleFactor:dpr,mobile:false});
      await page.waitForFunction(d=>window.devicePixelRatio===d,dpr);
      const q=await page.evaluate(async ratio=>{
        if(window.petAPI||PP.G.isle)throw Error('只在独立页面测试');
        const {Pet,SPECIES,SPR,ACTIONS,G}=PP,s=G.save.settings,M=G.mouse;
        const errors=[],birds=['parrot','seagull','albatross','bat'];
        const r={ratio,frames:0,journeys:0,air:0,touches:0,starts:0,stops:0,exits:0,reduced:0,looks:0,info:[],extra:[],errors};
        const test=(ok,...what)=>{if(!ok&&errors.length<28)errors.push(what.join(' '));};
        PP.ui.closeAll();G.bar=null;G.hoverPet=null;G.user.typing=false;
        Object.assign(s,{mode:'mini',size:1,peek:false,sound:false,autoQuiet:false,quiet:true,names:'never',reduceMotion:false});
        const draw=SPR.drawPet,random=Math.random;let snapshot,seed=109;
        Math.random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
        SPR.drawPet=function(p){snapshot=p;return draw.call(this,p);};
        try{
          function create(id,side,coat=SPECIES[id].coats[0]){
            const p=Pet.create(id,coat,id,{shiny:coat==='shiny'});p.interrupt(true);
            Object.assign(p,{x:Math.round(PP.miniZone()[0]+32),y:G.ground,t:12.74,anim:'idle',eyes:'open',mouth:'w',look:[0,0],
              _shown:true,held:false,airborne:false,sleeping:false,blinkT:90,facing:side,transit:false,hat:null,scaleMul:1,
              inDoor:false,outing:null,inDen:false,isleHide:false,edgePeek:null,peek:false,carry:null,petting:0,thrown:false});
            Object.assign(M,{onScreen:false,down:false,lastMove:0});
            p.run('idle',function*(){this.anim='idle';yield 42;});
            return p;
          }
          function canvas(w,h){
            const c=document.createElement('canvas');c.width=w*ratio;c.height=h*ratio;
            const q=c.getContext('2d',{willReadFrequently:true});q.imageSmoothingEnabled=false;return q;
          }
          const tile=canvas(192,180);
          const strip=(size,rows=12,cols=12)=>{
            const w=44*size,h=40*size,q=canvas(w*cols,h*rows),W=w*ratio,H=h*ratio;
            return {add(row,j){
              const x=W*j,y=H*row;
              q.fillStyle=row%2?'#314554':'#c4d4d7';q.fillRect(x,y,W,H);
              q.fillStyle=row%2?'#495b65':'#adc1c4';q.fillRect(x,y+H-3*size*ratio,W,1);
              q.drawImage(tile.canvas,96*ratio-W/2,154*ratio-H+3*size*ratio,W,H,x,y,W,H);
            },save:n=>savePhoto(n+'-s'+size+'-d'+ratio,q.canvas.toDataURL())};
          };
          function render(p){
            tile.resetTransform();tile.clearRect(0,0,tile.canvas.width,tile.canvas.height);
            tile.setTransform(ratio,0,0,ratio,(96-Math.round(p.x))*ratio,(154-Math.round(p.floor))*ratio);
            snapshot=null;p.render(tile);r.frames++;
            const b=p._stamp,e=b?.extent;
            if(!b||!snapshot)throw Error('缺少实际画面 '+p.d.species);
            test(!!b.fine===(ratio*s.size>=2),'密度',p.d.species,p.anim);
            const [x,y]=p.headPos;
            const px=b.fine||b;
            test(e.left<=20&&e.right<=20&&e.top<39&&e.foot<=1,'贴图边界',p.d.species,p.anim,JSON.stringify(e));
            test(p.hit(x,y),'头部穿透',p.d.species,p.anim);
            if(snapshot.eyes==='open'){
              test(b.eyes?.length===2,'双眼缺失',p.d.species,p.action,p.anim,p.transform,p.t,p.flying,p.hang,p.greeting);
              const k=b.fine?2:1;
              for(const [cx,cy] of b.eyes||[]){
                let white=0,dark=0;
                for(let yy=(cy-2)*k;yy<(cy+2)*k;yy++)for(let xx=(cx-1)*k;xx<(cx+2)*k;xx++){
                  const c=px.get(xx,yy);
                  if(c==='#ffffff'||c==='#fffbf0')white++;
                  if(c==='#12111b')dark++;
                }
                test(white>=2&&dark>=2,'眼被遮挡',p.d.species,p.anim,cx,cy,white,dark);
              }
            }
            return {width:e.left+e.right,ground:e.foot,hx:b.head?.[0],hy:b.head?.[1],phase:snapshot.hopCycle,wing:snapshot.wingTime};
          }
          for(const size of ratio===1?[1,3]:[1]){
            s.size=size;
            const photos=strip(size),plumes=ratio===1&&size===3?strip(3,4,8):null;
            for(const [i,id] of birds.entries()){
              const bat=id==='bat';
              if(plumes){
                const coats=[...SPECIES[id].coats,'shiny'];
                for(let n=0;n<4;n++){
                  const p=create(id,n%2?1:-1,coats[n%coats.length]);
                  if(n>=coats.length)p.hang=bat;
                  render(p);plumes.add(i,n*2);
                  Object.assign(p,{target:p.x+30,anim:bat?'run':'fall',hopP:.39,hang:false});
                  render(p);plumes.add(i,n*2+1);
                }
              }
              for(const side of [-1,1])for(const fast of [false,true]){
                const p=create(id,side),[lo,hi]=PP.miniZone();
                p.x=side>0?lo+7:hi-7;
                const goal=p.x+side*Math.min(hi-lo-16,32*size);
                p.run('trail',function*(){yield this.goto(goal,fast);this.anim='idle';yield 1;});
                let old=render(p),arrived=-1,frame=0,span=0,step=0,hop=0,air=false,first,last=0;
                // 取站立时最下方的外描边，1 倍是 1 格，细稿是半格。不允许跃起时有任何部位穿过这个基线。
                const contact=old.ground;
                const shot=side===1&&!fast;
                for(let j=0;j<360;j++){
                  const dt=1/60;
                  p.update(dt);
                  if(p.target==null)arrived++;
                  if(arrived===23)break;
                  const a=render(p);
                  span=Math.max(span,a.width);
                  const jump=Math.abs(a.width-old.width);
                  if(jump>step){step=jump;first=[j,p.anim,a.phase,old.width,a.width];}
                  if(!bat&&a.phase!=null){
                    if(a.phase<last)hop++;
                    if(a.phase>=.62){
                      test(Math.abs(p.y-p.floor)<.01&&a.ground>=-.5,'落地悬空',id,j,a.phase,a.ground);
                      if(air)r.touches++;
                      air=false;
                    }else if(a.phase>0){
                      test(p.y<p.floor&&p.y+a.ground*size<=p.floor+contact*size,'小跳穿底',id,j,a.phase);
                      air=true;r.air++;
                    }
                    last=a.phase;
                  }
                  if(shot&&frame<12&&(bat?j===frame*3:hop===0&&a.phase>=(frame+.15)/12))photos.add(i*3,frame++);
                  if(bat&&shot&&arrived>=0&&arrived%2===0&&arrived<=22)photos.add(i*3+1,arrived/2);
                  old=a;
                }
                if(shot){
                  r.info.push({id,size,span,step,first});
                  test(frame===12,'缺帧',id,frame);
                }
                test(arrived===23&&!p.deskTravel&&p.anim==='idle'&&Math.abs(p.x-goal)<3.01,'未停稳',id,size,side,fast,arrived);
                test(step<=(fast?11:8),'移动中翼展跳变',id,fast,side,size,step,JSON.stringify(first));
                r.journeys++;
              }
              if(!bat){
                for(const act of ['special','trick']){
                  const p=create(id,1);let old=render(p),start=false,worst=0,max=0,progress=-1;
                  // econ.js 会在双击时抽选通用才艺。固定这次抽签进入鸟自己的才艺分支。
                  function perform(){
                    const gen=Math.random;
                    if(act==='trick'){p.d.trick='';Math.random=()=>.92;}
                    try { p.run(act,ACTIONS[act]); }
                    finally { Math.random=gen; }
                  }
                  perform();
                  for(let j=0;j<85;j++){
                    if(j)p.update(1/60);
                    const a=render(p);
                    worst=Math.max(worst,Math.abs(a.width-old.width));max=Math.max(max,a.width);old=a;
                    if(a.wing!=null){
                      test(a.wing>=progress&&a.wing<=1,'原地进度',id,j,a.wing);
                      progress=a.wing;start=true;
                    }
                    if(act==='special'&&j%7===0&&j<78)photos.add(i*3+1,j/7);
                  }
                  r.extra.push({id,act,size,worst,max});
                  test(start&&progress>.94&&!p.flying&&p.wingAt==null&&snapshot.wingTime==null,'原地展翅没收回',id,act,size);
                  test(worst<=5&&max>=26,'原地翼展不连续',id,act,size,worst,max);
                  if(start)r.starts++;if(!p.flying)r.stops++;
                  perform();for(let j=0;j<14;j++)p.update(1/60);
                  p.interrupt(true);render(p);
                  test(!p.flying&&p.wingAt==null&&snapshot.wingTime==null,'打断残留',id,act);
                  r.exits++;
                  s.reduceMotion=true;perform();
                  for(let j=0;j<28;j++){p.update(1/30);render(p);test(!snapshot.flying&&snapshot.wingTime==null,'减少动效仍展翅',id,act);}
                  p.interrupt(true);s.reduceMotion=false;r.reduced++;
                }
              }
              const p=create(id,1);
              let repeats=0,active=false;
              for(let j=0;j<48;j++){
                Object.assign(M,{x:p.x+18.1*size,y:p.y-13*size,onScreen:true,lastMove:Date.now()-197-j*33});
                p.update(1/30);const a=render(p);
                if(!active&&p.eyeS?.greet)repeats++;
                active=!!p.eyeS?.greet;
                test(!p.hit(M.x,M.y)&&!p.bubble,'探看抢占',id,size,j);
                if(j%4===0)photos.add(i*3+2,j/4);
              }
              test(repeats===1&&!active,'未探看',id,size,repeats);r.looks++;
            }
            await photos.save('wings');if(plumes)await plumes.save('coats');
          }
        }finally{Math.random=random;SPR.drawPet=draw;}
        return r;
      },dpr);
      results.push(q);
    }
  }finally{await session.send('Emulation.clearDeviceMetricsOverride');await session.detach();}
  const ok=results.every(r=>!r.errors.length);
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({ok,observe,results},null,2));
  if(!ok&&!observe)throw Error(JSON.stringify(results.map(v=>v.errors.slice(0,3))));
  return results.map(({ratio,frames,journeys,stops,looks,errors})=>({ratio,frames,journeys,stops,looks,errors:errors.slice(0,2)}));
}
runPlaytest(play,{nativeGPU:false,viewport:{width:894,height:497},initialSettings:{mode:'mini'},async setup(page){
  await page.addInitScript(()=>{const raf=requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>f.name==='loop'?0:raf(f);});
}}).catch(e=>{console.error(e);process.exitCode=1;});
