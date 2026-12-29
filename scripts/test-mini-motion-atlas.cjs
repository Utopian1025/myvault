// node scripts/test-mini-motion-atlas.cjs <out> [--frames] [--ids=cat,otter]
// 隔离页面，以真实的行动生成器、鼠标注视、贴图与命中函数检查。绘图时不切实际桌面模式。
'use strict';
const fs=require('node:fs'),path=require('node:path'),{runPlaytest}=require('./playtest-browser.cjs');
const out=path.resolve(process.argv[2]||'../Desktopia-evidence/B9/main/live-pets');
fs.mkdirSync(out,{recursive:true});
async function play(page){
  await page.exposeFunction('film',(name,url)=>fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(url.split(',')[1],'base64')));
  const result=await page.evaluate(async({capture,subset})=>{
    const {G,Pet,SPECIES}=PP,s=G.save.settings,errors=[];
    if(window.petAPI||G.isle)throw Error('仅测试极简的临时档');
    Object.assign(s,{mode:'mini',size:3,sound:false,autoQuiet:false,quiet:false,peek:false,names:'never',reduceMotion:false});
    PP.ui.closeAll();G.bar=null;G.hoverPet=null;G.user.typing=false;
    const check=(truth,message)=>{if(!truth&&errors.length<27)errors.push(message)};
    function canvas(w,h){
      const c=document.createElement('canvas');c.width=w;c.height=h;
      return c.getContext('2d',{willReadFrequently:true});
    }
    const board=canvas(G.W,G.H),report={arrivals:0,painted:0,responses:0,suppressed:0,inside:0,beside:0,edges:0,air:0,silent:0,errors};
    const {mouse:M}=G;
    function create(id,side=1) {
      const p=Pet.create(id,SPECIES[id].coats[0],id,{shiny:false});p.interrupt(true);
      p.d.lop=false;
      Object.assign(p,{x:Math.round(G.W/2),y:G.ground,t:13.3,anim:'idle',eyes:'open',mouth:'w',look:[0,0],
        _shown:true,held:false,airborne:false,sleeping:false,blinkT:9,facing:side,transit:false,
        inDoor:false,outing:null,desktopArrival:null,inDen:false,isleHide:false,edgePeek:null,peek:false});
      Object.assign(M,{onScreen:false,down:false,lastMove:0});
      p.run('idle',function*(){this.anim='idle';yield 42;});
      return p;
    }
    function paint(p){
      const u=G.S;
      board.clearRect(0,0,G.W,G.H);
      p.render(board);
      const b=p._stamp;
      if(!b)throw Error('贴图未生成 '+p.d.species);
      const e=b.extent;
      check(e&&e.left>0&&e.right>0&&e.left<=20&&e.right<=20&&e.foot<=(p.held?5.5:1)&&e.top<=39,'格外 '+[p.d.species,p.anim,JSON.stringify(e)]);
      report.painted++;
      if(b.head&&p.anim!=='sleep') {
        const [x,y]=p.headPos;
        check(p.hit(x,y),'头部未命中 '+p.d.species+' '+p.anim);
        report.inside++;
      }
    }
    // 运行完整行为。这里的时钟只驱动隔离测试页，按键经正式的桌宠入口送入。
    const {F}=PP,clock=Date.now,elapsed=performance.now.bind(performance);
    const origin=clock(),start=elapsed();
    let tick=0;
    Date.now=()=>origin+Math.round(tick*1000/30);
    Object.defineProperty(performance,'now',{configurable:true,value:()=>start+tick*1000/30});
    const width=320,height=180,cols=14,frames=280;
    const sheet=capture?canvas(width*cols,height*Math.ceil(frames/cols)):null;
    const view=canvas(width,height);
    const stories={},detail={width,height,cols,frames,rate:30};
    const ids=subset?subset.split(','):Object.keys(SPECIES);
    const drawCursor=(ctx,x,y)=>{
      ctx.save();ctx.translate(x,y);
      ctx.fillStyle='#263347';ctx.strokeStyle='#fff5db';ctx.lineWidth=1.6;
      ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(1,16);ctx.lineTo(6,12);
      ctx.lineTo(9,19);ctx.lineTo(12,17);ctx.lineTo(9,11);
      ctx.lineTo(15,11);ctx.closePath();ctx.stroke();ctx.fill();
      ctx.restore();
    };
    s.size=4;s.quiet=true;
    PP.sleepTime=()=>false;
    G.user.lastActive=0;
    for(const id of ids){
      if(!Object.hasOwn(SPECIES,id))throw Error('未识别的物种 '+id);
      F.clearCap();F.keys.length=0;
      const p=create(id),still=PP.motionOf(id)==='fixed',x=p.x;
      G.pets=[p];s.mainId=p.d.id;
      const record=stories[id]={actions:[],nap:0,keys:0,greet:0,drift:0,clipped:0};
      const list=record.actions;
      const step=()=>{tick++;p.n.energy=100;p.update(1/30);};
      G.user.typing=false;
      p.sleepiness=()=>0;p.n.energy=100;p.run('sleep',PP.ACTIONS.sleep);
      while(!p.sleeping&&record.nap<1100){
        step();record.nap++;record.drift=Math.max(record.drift,Math.abs(p.x-x));
      }
      check(p.sleeping,'未入睡 '+id);
      check(!still||record.drift===0,'带窝移动 '+id);
      // 第一秒睡眠的尾端，然后让动物自行睁眼和舒展，保留动作本身的时长。
      for(let k=0;k<15;k++)step();
      const base=p.x;
      const go=base+94;
      const [,hi]=PP.miniZone();
      const sign=go+9<hi?1:-1;
      const vx=Math.round(base)-(still?160:sign<0?183:137),vy=Math.round(G.ground)-height+14;
      record.box=[G.W,G.H,G.ground,base,vx,vy];
      const pointer=()=>Object.assign(M,{onScreen:true,x:p.x+p.facing*18.26*G.S,y:p.y-13*G.S,down:false,lastMove:Date.now()});
      const setIdle=()=>p.run('idle',function*(){this.anim='idle';yield 20;});
      const keyframes={157:'D',166:'P',173:'7',184:'Enter'};
      const focus=[14,49,63,78,96,123,145,161,169,177,188,217,229,240,249,272];
      let last;
      for(let j=0;j<frames;j++){
        if(j===104){setIdle();pointer();}
        if(j===153)M.onScreen=false;
        if(keyframes[j]){
          G.user.typing=true;G.user.typingSince=Date.now();
          F.onKey(keyframes[j]);
          if(p.anim==='type'&&p.lastBeat!=null)record.keys++;
        }
        if(j===208)G.user.typing=false;
        if(j===220){
          if(still)pointer();
          else p.run('trail',function*(){yield this.goto(base+sign*94,true);this.anim='idle';yield 5;});
        }
        step();
        if(p.eyeS?.greet)record.greet++;
        const action=p.eyeS?.greet?'greet':p.deskTravel&&p.target==null?'settle':p.anim;
        if(action!==last){list.push([j,action]);last=action;}
        if(!capture&&!focus.includes(j))continue;
        paint(p);F.render(board);
        view.clearRect(0,0,width,height);
        view.drawImage(board.canvas,-vx,-vy);
        if(M.onScreen)drawCursor(view,M.x-vx,M.y-vy);
        const pixels=view.getImageData(0,0,width,height).data;
        const any=(from,to,delta)=>{
          for(let i=from;i<to;i+=delta)if(pixels[4*i+3])return true;
          return false;
        };
        if(any(0,width,1)||any((height-1)*width,width*height,1)||
          any(0,width*height,width)||any(width-1,width*height,width)){
          record.clipped++;(record.cuts??=[]).push(j);
        }
        if(sheet)sheet.drawImage(view.canvas,j%cols*width,Math.floor(j/cols)*height);
      }
      check(!record.clipped,'取景触边 '+id);
      check(record.keys===4,'按键节拍丢失 '+id);
      check(record.greet>0,'醒后未注意鼠标 '+id);
      check(list.some(a=>a[1]==='stretch'),'缺少睡醒伸展 '+id);
      if(still)check(p.x===x,'固定栖位被挪动 '+id);
      if(capture){
        await film(id,sheet.canvas.toDataURL());
        sheet.clearRect(0,0,sheet.canvas.width,sheet.canvas.height);
      }
      M.onScreen=false;
    }
    return {ids,detail,stories,errors,painted:report.painted};
  },{capture:process.argv.includes('--frames'),subset:process.argv.find(s=>s.startsWith('--ids='))?.slice(6)});
  fs.writeFileSync(path.join(out,'motions.json'),JSON.stringify(result,null,2));
  if(result.errors.length)throw Error(result.errors.join(', '));
  return {animals:result.ids.length,painted:result.painted,clipped:result.ids.filter(id=>result.stories[id].clipped)};
}
runPlaytest(play,{nativeGPU:false,viewport:{width:960,height:640},initialSettings:{mode:'mini'},async setup(page){
  await page.addInitScript(()=>{
    const bound=requestAnimationFrame.bind(window);
    window.requestAnimationFrame=fn=>fn.name==='loop'?0:bound(fn);
    let seed=32041;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  });
}}).catch(e=>{console.error(e);process.exitCode=1;});
