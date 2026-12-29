// node scripts/test-mini-eel-keys.cjs <out>
// 隔离极简画布，以场景里注入的光标和已知字母检查接触前、压下与松开的连续像素。
'use strict';
const fs=require('node:fs'), path=require('node:path'), {runPlaytest}=require('./playtest-browser.cjs');
const out=path.resolve(process.argv[2]||'../Desktopia-evidence/B9/b112-valley/birds-eel');
fs.mkdirSync(out,{recursive:true});
async function run(page){
  const result=await page.evaluate(()=>{
    const {G,Pet,F,SPECIES,SPR}=PP,{mouse}=G,s=G.save.settings;
    if(window.petAPI||G.isle)throw Error('只在隔离的极简页测试');
    const row={frames:0,labels:0,contact:0,earliest:Infinity,latest:0,interruption:0,worst:{},errors:[],checks:0,samples:{}};
    const check=(ok,kind,detail)=>{row.checks++;if(!ok&&row.errors.length<44)row.errors.push([kind,detail]);};
    function plane(w,h){
      const c=document.createElement('canvas');c.width=w;c.height=h;
      return c.getContext('2d',{willReadFrequently:true});
    }
    // 只从实际绘制的画布读像素。这里既不读取键盘，也不注入操作系统输入。
    const board=plane(G.W,G.H),strip=plane(212*10,140*6);
    const origin=Date.now(),start=performance.now();
    let tick=0;
    Date.now=()=>origin+Math.round(tick*1000);
    Object.defineProperty(performance,'now',{configurable:true,value:()=>start+tick*1000});
    Object.assign(s,{mode:'mini',sound:false,peek:false,names:'never',autoQuiet:false});
    G.bar=null;G.hoverPet=null;
    PP.ui.closeAll();PP.sleepTime=()=>false;
    const normal=SPR.drawPet;
    let input;
    SPR.drawPet=(p,...args)=>{input=p;return normal(p,...args);};
    const stamp=(id,n,p)=>{
      const b=p._stamp;
      if(!b)throw Error('角色没有画面');
      const [hx,hy]=p.headPos;
      if(b.head)check(p.hit(hx,hy),'头部点击中心',{id,n,hx,hy});
      const area=b.extent;
      check(area&&area.left<=20&&area.right<=20&&area.top<=39&&area.foot<=1,'贴图边界',{id,n,area});
      if(!b.eyes?.length||input?.eyes!=='open')return;
      const [cx,cy]=b.eyes[0],image=b.fine||b,k=b.fine?2:1;
      let lights=0,pupil=0;
      for(let i=(cx-2)*k;i<(cx+2)*k;i++)for(let j=(cy-2)*k;j<(cy+3)*k;j++){
        const c=image.get(i,j);
        lights+=Number(c==='#fffbf0'||c==='#ffffff');
        pupil+=Number(c==='#12111b');
      }
      check(lights>=2&&pupil>=2,'眼白与瞳孔',{id,n,lights,pupil});
    };
    const frames=[[24,25,26,27,28,29,30,31,32,33],[34,35,36,37,38,39,40,41,42,43],
      [53,54,55,56,57,58,59,60,61,62],[64,66,68,70,72,74,76,78,80,82]];
    const proof=(p,n,kind)=>{
      let col=-1;
      for(let j=0;j<frames.length;j++)if((col=frames[j].indexOf(n))>=0&&kind===0){
        strip.fillStyle=j%2?'#d4e2dd':'#eaeae0';strip.fillRect(col*212,140*j,212,140);
        strip.drawImage(board.canvas,Math.round(p.x)-106,Math.round(p.y)-126,212,140,col*212,j*140,212,140);
      }
      if(kind===1||kind===2){
        const i=[24,25,27,28,29,30,31,32,33,41].indexOf(n);
        if(i<0)return;
        strip.fillStyle=kind===1?'#2f4757':'#eaeae0';strip.fillRect(i*212,(kind+3)*140,212,140);
        strip.drawImage(board.canvas,Math.round(p.x)-106,Math.round(p.y)-126,212,140,i*212,(kind+3)*140,212,140);
      }
    };
    for(const [id,entry] of [
      {side:1,S:3},{side:-1,S:3,interrupt:30},{side:1,S:3,rapid:true},{side:-1,S:1,rapid:true},
      {side:1,S:2,quiet:true,interrupt:28},{side:-1,S:4,quiet:true,edge:1},
      {side:1,S:3,edge:-1},{side:-1,S:4,limited:true},{side:1,S:2,limited:true,rapid:true}
    ].entries()){
      const {side,S,quiet=false,limited=false,rapid=false,interrupt,edge}=entry;
      Object.assign(s,{quiet,size:S,reduceMotion:limited});
      const p=Pet.create('gardeneel',SPECIES.gardeneel.coats[id%2],'小鳗',{shiny:false});
      p.interrupt(true);G.pets=[p];s.mainId=p.d.id;G.user.typing=false;
      const limits=PP.miniZone(),anchor=edge?limits[edge<0?0:1]-edge*2:Math.round(G.W/2);
      Object.assign(p,{x:anchor,y:G.ground,anim:'idle',t:26.8,eyes:'open',mouth:'w',look:[0,0],blinkT:20,held:false,
        _shown:true,facing:side,airborne:false,inDoor:false,outing:null,desktopArrival:null,isleHide:false,peek:false});
      p.run('idle',function*(){this.anim='idle';yield 19;});
      p.sleepiness=()=>0;F.keys.length=0;F.clearCap();F.syncQuiet(true);
      Object.assign(mouse,{onScreen:false,down:false,lastMove:0});
      let taps=0,prev=null,prevType=false,priorHash=0,greet=0,visible=0;
      const events=interrupt?[26]:rapid?[26,27,28,29,30,31,32,33,34,36,40,43,46,48,51,54]:[26,35,42,53];
      const keyInk=[];
      const fill=board.fillRect.bind(board);
      board.fillRect=function(x,y,w,h){
        if(this.fillStyle==='#39293e'&&w===h)keyInk.push(x+','+y);
        return fill(x,y,w,h);
      };
      let on=false;
      for(let n=0;n<91;n++){
        tick+=1/30;
        if(n===5)Object.assign(mouse,{onScreen:true,x:p.x+side*18.2*G.S,y:p.y-13*G.S,lastMove:Date.now()});
        if(n===19&&id%2)Object.assign(mouse,{x:p.x-side*18.8*G.S,y:p.y-19*G.S,lastMove:Date.now()});
        if(n===26)mouse.onScreen=false;
        if(n===25&&quiet)p.say('测试提醒',8,'remind');
        if(events.includes(n)){
          G.user.typing=true;G.user.typingSince=Date.now();
          F.onKey(n%2?'J':'Z');
          check(p.lastBeat!=null&&p.anim==='type','未进入陪打',{id,n,a:p.action});
        }
        if(n===interrupt){G.user.typing=false;p.petting=.31;p.run('petted',PP.ACTIONS.petted);row.interruption++;}
        if(n===77)G.user.typing=false;
        p.n.energy=100;
        p.update(1/30);
        if(p.eyeS?.greet)greet++;
        board.clearRect(0,0,G.W,G.H);p.render(board);
        row.frames++;
        stamp(id,n,p);
        keyInk.length=0;
        F.render(board);
        const typing=p.anim==='type',pose=p._eelPose?.pose;
        if(events.includes(n)&&!edge){
          const k=keyInk.join('/');
          check(k.length>1,'字母没有即时显示',{id,n});
          if(rapid&&n===27)check(k!==priorHash,'连打沿用上一字母',{id,n});
          priorHash=k;row.labels++;
        }
        if(quiet&&n>=25)check(p.bubble?.kind==='remind','提醒被覆盖',{id,n,kind:p.bubble?.kind});
        if(!typing){
          check(!keyInk.length,'无输入重演',{id,n});
          if(n>=26&&n>=events[0]&&(!interrupt||n>=interrupt))check(!p.lastBeat,'上次节拍残留',{id,n});
        }
        if(pose){
          if(prev){
            const jump=Math.hypot(prev.x-pose.x,prev.y-pose.y);
            const slot=typing&&!prevType?'start':!typing&&prevType?'end':n>26?'tap':'observe';
            if(!row.worst[slot]||jump>row.worst[slot].jump)row.worst[slot]={id,n,jump};
            if(slot==='end'||slot==='start')check(jump<1.57,'响应切换突跳',{id,n,slot,jump});
            if(slot==='tap'||slot==='observe')check(jump<5.5,'去向突跳',{id,n,jump});
          }
          prev=pose;prevType=typing;
        }
        const b=p._stamp,accent=b.d.includes('#f88f55')||b.d.includes('#42c4b3');
        if(accent){
          const age=Date.now()-p.lastBeat;
          row.earliest=Math.min(age,row.earliest);row.latest=Math.max(age,row.latest);
          check(!limited&&typing&&age>=62&&age<191,'压键时刻',{id,n,age,typing});
          const x=p.leftBeat?11:20;
          // desktopPaint 将白色和橙色压到桌面色域。校对实际角色颜色与吻端、压下的键面。
          const jaw=b.get(x,26);
          check(jaw===({spotted:'#e3ded4',orange:'#dba175',shiny:'#bbe4f5'})[input.coatKey]&&
            b.get(x,27)===p.pal.nose&&b.get(x,28)===(x===11?'#f88f55':'#42c4b3'),
            '吻尖未触键面',{id,n,x,jaw,nose:b.get(x,27),cap:b.get(x,28)});
          if(!on)taps++;row.contact++;
        }
        on=accent;
        if(typing&&pose&&pose.curl>0)visible++;
        if((n===26||n===28||n===47)&&!edge){
          const before=JSON.stringify(b.d);
          p.render(board);
          check(JSON.stringify(p._stamp.d)===before,'同帧重绘变形',{id,n});
        }
        if(id<=2)proof(p,n,id);
      }
      row.samples[id]={S:G.S,width:G.W,height:G.H,quiet,limited,rapid,interrupt,edge,greet,taps,visible};
      check(G.S===S&&G.W<560,'屏幕缩放不符',{id,S,actual:G.S,width:G.W});
      if(!rapid&&!interrupt&&!limited)check(taps===events.length,'缺一次回应',{id,taps});
      if(limited)check(!visible&&!taps,'减弱动效仍在探头',{id,taps,visible});
      check(prev&&prev.curl===0&&!p.lastBeat&&p.anim!=='type','没有回到原姿',{id,curl:prev?.curl,a:p.anim});
      board.fillRect=fill;p.interrupt(true);
      F.clearCap();G.user.typing=false;
    }
    row.ok=!row.errors.length;
    return {row,sheet:strip.canvas.toDataURL('image/png')};
  });
  fs.writeFileSync(path.join(out,'reach.json'),JSON.stringify(result.row,null,2));
  fs.writeFileSync(path.join(out,'strokes.png'),Buffer.from(result.sheet.split(',')[1],'base64'));
  if(!result.row.ok)throw Error(JSON.stringify(result.row.errors.slice(0,4)));
  const {ok,frames,checks,contact,labels}=result.row;
  return {ok,frames,checks,contact,labels};
}
runPlaytest(run,{nativeGPU:false,viewport:{width:486,height:318},initialSettings:{mode:'mini'},async setup(page){
  await page.addInitScript(()=>{const raf=requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>f.name==='loop'?0:raf(f);});
}}).catch(e=>{console.error(e);process.exitCode=1;});
