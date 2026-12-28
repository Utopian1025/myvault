// 独立临时 Web 档。真实浏览器键鼠、可控 30 帧动作、最终画布逐像素和正常 RAF 各测一次。
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {runPlaytest} = require('./playtest-browser.cjs');
const dir=path.resolve(process.argv[2]||'../Desktopia-evidence/B8pixel-browser');
fs.mkdirSync(dir,{recursive:true});
const file=name=>path.join(dir,name);
const png=(name,url)=>fs.writeFileSync(file(name+'.png'),Buffer.from(url.split(',')[1],'base64'));
const report={};
const write=()=>fs.writeFileSync(file('browser.json'),JSON.stringify(report,null,2));
const setup=page=>page.addInitScript(()=>{
  const raf=window.requestAnimationFrame.bind(window);
  window.__holdLoop=true;
  window.requestAnimationFrame=cb=>{
    if (window.__holdLoop&&cb.name==='loop') {window.__loop=cb; return 0;}
    return raf(cb);
  };
});

async function run(page) {
  await page.bringToFront();
  await page.waitForFunction(()=>!!window.__loop);
  report.initial=await page.evaluate(()=>{
    const {G,F}=PP, s=G.save.settings;
    PP.ui.closeAll();
    Object.assign(s,{isle:false,taskbar:false,autoQuiet:false,quiet:false,size:2,names:'hover',sound:false});
    PP.setMode('mini',true);
    const p=PP.mainPet();
    if (!p||G.isle||F.main()!==p) throw Error('未进入独立极简视图');
    const wall=Date.now, clock=performance.now.bind(performance);
    let t=clock(), epoch=wall()-t;
    Date.now=()=>epoch+t;
    Object.defineProperty(performance,'now',{value:()=>t,configurable:true});
    const advance=ms=>{t+=ms;};
    const canvas=(w,h)=>{
      const c=document.createElement('canvas');
      c.width=w; c.height=h;
      const ctx=c.getContext('2d',{willReadFrequently:true});
      ctx.imageSmoothingEnabled=false;
      return ctx;
    };
    const stage=document.getElementById('stage');
    const actor=canvas(352,228), cap=canvas(352,228), letterGrid=canvas(9*174,3*112);
    const reset=(sp='cat',size=2,x=G.W-140)=>{
      p.interrupt(true);
      Object.assign(p.d,{species:sp,coat:PP.SPECIES[sp].coats[0],shiny:false,lop:false,custom:null,outfit:null,note:''});
      Object.assign(p,{anim:'idle',eyes:'open',mouth:'w',x,y:G.ground,t:.3,facing:1,held:false,airborne:false,inDoor:false,
        outing:null,inDen:false,isleHide:false,sleeping:false,expr:null,petting:0,purr:0,heat:0,look:[0,0],
        eyeS:null,hat:null,bubble:null,blinkT:5,blinking:0,pawStep:0,peek:false,wade:0,surf:null,thrown:false,
        transit:false,target:null,leftBeat:false,lastBeat:null,edgePeek:null,jy:0,jsk:0,tsw:0,touchPose:null,
        _resume:null,sulk:0,dizzy:0,carry:null,hunting:false,cooldown:{hunt:50},_head:null,_stamp:null,_purrText:null,pokeTimes:[]});
      G.hoverPet=null; G.mouse.onScreen=false; G.particles.length=0;
      F.keys.length=0; F.heat=0; F.pomoStop();
      s.size=size; s.names='hover';
      advance(560);
      p.run('idle',PP.ACTIONS.idle);
    };
    const tick=count=>{
      for (let i=0;i<count;i++) {
        advance(1000/30); PP.interactTick(1/30); PP.typingTick(); p.update(1/30);
      }
    };
    const stamp=(ctx,draw)=>{
      ctx.clearRect(0,0,352,228); ctx.save();
      ctx.translate(176-p.x,212-p.y);
      draw(ctx);
      ctx.restore();
    };
    const same=(a,i,c)=>a[i]===c[0]&&a[i+1]===c[1]&&a[i+2]===c[2]&&a[i+3]===255;
    const read=(letterIndex=-1,eyes=false)=>{
      stamp(actor,c=>p.render(c));
      stamp(cap,c=>F.render(c));
      const ink=[57,41,62];
      const A=actor.getImageData(0,0,352,228).data, K=cap.getImageData(0,0,352,228).data;
      let x0=352,x1=0,y0=228,y1=0,overlap=0,opaque=0,alpha=0;
      for(let i=0;i<K.length;i+=4) if(K[i+3]) {
        const x=i/4%352,y=Math.floor(i/1408);
        x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);
        if(A[i+3]) overlap++;
        alpha=Math.max(alpha,K[i+3]); opaque++;
      }
      const w=x1-x0+1,h=y1-y0+1;
      const k=Math.max(1,Math.round(.9*G.S)), pad=k===1?1:0;
      const rows=Array(7).fill(0);
      if(opaque) for(let j=0;j<7;j++) for(let i=0;i<5;i++) {
        const l=(y0+(2+j)*k+pad)*352+x0+(3+i)*k+pad;
        if(same(K,l*4,ink)) rows[j]|=16>>i;
      }
      const paint=(out,x,y,w,h,bg)=>{
        out.fillStyle=bg;out.fillRect(x,y,w,h);
        for(const layer of [actor,cap]) out.drawImage(layer.canvas,176-w/2,220-h,w,h,x,y,w,h);
      };
      if(letterIndex>=0) paint(letterGrid,(letterIndex%9)*174,Math.floor(letterIndex/9)*112,174,112,letterIndex%2?'#324051':'#d7e5df');
      const result={w:opaque?w:0,h:opaque?h:0,k,x:x0-176+p.x,y:y0-212+p.y,side:Math.sign(x0+w/2-176),
        overlap,opaque,alpha,rows,phase:p.keyPhase,anim:p.anim,look:p.look,facing:p.facing,main:F.main()===p,paint};
      if (eyes) {
        const white=PP.grade(255,255,255), pupil=PP.grade(18,17,27),glint=PP.grade(152,201,239);
        let whites=0,blacks=0,shines=0;
        for(let i=0;i<A.length;i+=4) if(A[i+3]){
          if(same(A,i,white)) whites++; if(same(A,i,pupil)) blacks++; if(same(A,i,glint)) shines++;
        }
        Object.assign(result,{whites,blacks,shines});
      }
      return result;
    };
    const inspect=(...args)=>{const {paint,...r}=read(...args);return r;};
    const resume=()=>{
      Date.now=wall; delete performance.now;
      window.__holdLoop=false;
      requestAnimationFrame(window.__loop);
    };
    window.pix={G,F,s,p,advance,tick,reset,read,inspect,stage,canvas,resume,letterGrid};
    reset();
    document.activeElement?.blur();
    PP.debug.render();
    return {mode:s.mode,isle:!!G.isle,id:p.d.id,hasFocus:document.hasFocus(),dpr:devicePixelRatio,
      viewport:[G.W,G.H],visible:G.pets.length,userAgent:navigator.userAgent};
  });
  assert.ok(report.initial.hasFocus);
  const snap=()=>page.evaluate(()=>pix.inspect());
  const reset=(sp='cat',size=2)=>page.evaluate(([sp,size])=>pix.reset(sp,size),[sp,size]);
  const advance=ms=>page.evaluate(ms=>pix.advance(ms),ms);
  const shot=async(name,full=false)=>{
    await page.evaluate(()=>PP.debug.render());
    await page.screenshot({path:file(name+'.png'),...(full?{}:{clip:{x:800,y:440,width:480,height:320}})});
  };
  const A=[14,17,17,31,17,17,17], Z=[31,1,2,4,8,16,31], paw=[10,10,17,4,14,31,27];
  const verify=(r,fixed)=>{
    assert.ok(r.opaque>0&&r.anim==='type',JSON.stringify(r));
    assert.equal(r.overlap,0);
    assert.equal(r.w,r.k*11+(r.k===1?2:0));
    assert.equal(r.h,r.k*13+(r.k===1?2:0));
    if (fixed) assert.deepEqual(r.rows,fixed);
  };
  const seen=new Set();
  for(let i=0;i<26;i++) {
    await advance(255);
    await page.keyboard.press(String.fromCharCode(97+i));
    const r=await page.evaluate(i=>{
      pix.advance(48);
      pix.p.updateLook(.048);
      return pix.inspect(i,true);
    },i);
    verify(r,i===0?A:i===25?Z:null);
    assert.equal(r.phase,i%2?3:1);
    assert.equal(r.side,i%2?1:-1);
    seen.add(r.rows.join(','));
  }
  assert.equal(seen.size,26);
  report.realKeys=seen.size;
  png('alphabet',await page.evaluate(()=>{pix.advance(260);pix.F.onKey();pix.read(26);return pix.letterGrid.canvas.toDataURL();}));
  await reset('cat',4);
  await page.keyboard.press('a');
  await advance(50);
  await shot('key-A',true);
  await advance(500); assert.equal((await snap()).opaque,0);
  await page.keyboard.press('z');
  await advance(45);
  await shot('key-Z');
  await page.waitForTimeout(540);
  assert.equal((await snap()).opaque,0);
  report.realTimeout=true;
  write();
  // 聚焦的游戏窗口按实体键面显示。编辑框没有响应，匿名节拍和快捷键不猜字形。
  await reset();
  await page.keyboard.press('a'); verify(await snap(),A);
  await page.evaluate(()=>{
    const box=document.createElement('input');box.type='password';box.id='qa-field';
    document.body.appendChild(box);box.focus();
  });
  assert.equal((await snap()).opaque,0);
  await advance(200);await page.keyboard.press('z');
  assert.equal((await snap()).opaque,0);
  await page.evaluate(()=>document.getElementById('qa-field').remove());
  await reset();
  await page.keyboard.press('Shift+KeyA');verify(await snap(),A);
  await reset();
  await page.keyboard.press('7');verify(await snap(),[31,1,2,4,8,8,8]);
  await reset();await page.keyboard.press('Control+KeyA');verify(await snap(),paw);
  await reset();await page.keyboard.press('ArrowRight');verify(await snap(),[0,4,2,31,2,4,0]);
  await reset();await page.keyboard.press('Space');verify(await snap(),[0,0,0,0,17,31,0]);
  await reset();await page.keyboard.press('KeyZ');await page.keyboard.press('KeyA');
  verify(await snap(),A);
  await page.evaluate(()=>pix.F.onKey());verify(await snap(),paw);
  await reset();
  await page.evaluate(()=>window.dispatchEvent(new KeyboardEvent('keydown',{key:'a',isComposing:true})));
  verify(await snap(),paw);
  await reset();
  await page.evaluate(()=>{PP.G.user.typing=true;PP.F.onKey();});
  verify(await snap(),paw);
  await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
  assert.equal((await snap()).opaque,0);
  await reset(); await page.keyboard.press('a');
  const swapped=await page.evaluate(()=>{
    const {p,G,F,s}=pix;
    const q=PP.Pet.create('dog','white','伙伴',{shiny:false});
    G.all.push(q);G.pets.push(q);
    s.miniMain=q.d.id;
    const ok=F.main()===q&&pix.inspect().opaque===0;
    G.all.pop();G.pets.pop();s.miniMain=p.d.id;
    return ok;
  });
  assert.ok(swapped);
  report.privacy={field:true,shift:true,numeric:true,untrustedIME:true,anonymous:true,blur:true,heroSwap:true};
  write();

  const cast=await page.evaluate(()=>{
    const {p,G,F,s,canvas,read,advance,reset}=pix, list=Object.keys(PP.SPECIES);
    const grid=canvas(9*172,5*116), tiny=canvas(9*92,5*58), samples={};
    const check=(r,side,sp,scale)=>{
      if(r.overlap || !r.opaque || r.side!==side || r.phase!==(side<0?1:3)) throw Error(JSON.stringify({problem:'collision/beat',sp,scale,r}));
      if (r.whites<3 || r.blacks<2 || r.shines<(['gardeneel','camel'].includes(sp)?1:2)) throw Error(JSON.stringify({problem:'eyes',sp,scale,r}));
      if (!p.hit(...p.headPos) || !p.hitHead(...p.headPos)) throw Error('眼睛与互动点脱离 '+sp);
    };
    for (let i=0;i<list.length;i++) {
      const sp=list[i];
      for(const size of [1,2,4]) for(const face of [-1,1]) {
        reset(sp,size,680);
        p.facing=face; p.heat=face===-1 ? .9 : 0;
        if(face<0) p.hat='glasses';
        for(const side of [-1,1]) {
          G.user.typing=true; advance(240); F.onKey(side<0?'A':'Z'); advance(45);
          p.updateLook(.045);
          const r=read(-1,true);
          check(r,side,sp,size);
          if(face===1&&size===2&&side===-1) r.paint(grid,(i%9)*172,Math.floor(i/9)*116,172,116,i%2?'#d7e5df':'#324051');
          if(face===1&&size===1&&side===1) r.paint(tiny,(i%9)*92,Math.floor(i/9)*58,92,58,i%2?'#d7e5df':'#324051');
          samples[size]=(samples[size]||0)+1;
        }
      }
    }
    reset();
    return {count:list.length,samples,order:list,grid:grid.canvas.toDataURL(),tiny:tiny.canvas.toDataURL()};
  });
  png('cast-2x',cast.grid);png('cast-1x',cast.tiny);delete cast.grid;delete cast.tiny;
  assert.equal(cast.count,45);
  report.cast=cast;
  write();
  const matrix=await page.evaluate(()=>{
    const {p,G,F,advance,reset,read,canvas}=pix;
    const sheet=canvas(7*172,9*112);
    const species=['cat','dog','arctichare','frog','turtle','crab','penguin','bat','gardeneel'];
    const ages=[0,75,120,200,300,380,460], trace=[];
    for(let i=0;i<species.length;i++) {
      reset(species[i],2);
      if(!i) p.d.coat='black';
      G.user.typing=true;F.onKey('A');
      let prev=0;
      for(let j=0;j<ages.length;j++) {
        const dt=ages[j]-prev;
        advance(dt);prev=ages[j]; if(dt) p.updateLook(dt/1000);
        const r=read();
        if (!r.opaque || r.overlap || r.phase!==(ages[j]<86?1:0)) throw Error('键帽动画时序异常 '+species[i]);
        r.paint(sheet,j*172,i*112,172,112,i%2?'#d7e5df':'#324051');
        if (i===0) trace.push([ages[j],r.x,r.y,r.alpha,r.phase]);
      }
      advance(30);
      if (read().opaque) throw Error('消失后仍有字形');
    }
    return {png:sheet.canvas.toDataURL(),trace};
  });
  png('beat',matrix.png);
  report.trace=matrix.trace;

  report.bounds=await page.evaluate(()=>{
    const {G,F,p,s,advance,read,reset}=pix;
    const results={};
    for (const mode of ['mini','band','bar']) for(let size=1;size<=4;size+=.25) {
      s.mode=mode==='bar'?'mini':mode;
      G.bar=mode==='bar'?{h:48,free:[[10,295]]}:null;
      const [lo,hi]=G.bar?.free[0]||[0,G.W];
      for(const dir of [-1,1]) {
        reset('cat',size);
        p.x=dir===-1?lo+16*G.S+1:hi-16*G.S-1;
        p.y=G.H-4;p.leftBeat=dir===1;
        G.user.typing=true;F.onKey('Q');
        for(const d of [0,90,120,170]) {
          advance(d);
          const r=read();
          if (!r.opaque||r.overlap||r.x<lo||r.x+r.w>hi||r.side!==-dir||r.y+r.h>G.H||(G.bar&&r.y<G.H-G.bar.h)) {
            throw Error(JSON.stringify({problem:'bounds',mode,size,dir,r}));
          }
          results[mode]=(results[mode]||0)+1;
        }
      }
    }
    G.bar=null;s.mode='mini';reset();
    return results;
  });
  write();

  const labels=await page.evaluate(()=>{
    const {G,p,s,F,canvas,reset,advance}=pix;
    const base=canvas(620,424), layer=canvas(620,424), grid=canvas(1240,3*424);
    const visible=G.pets, positions=[];
    const left=PP.Pet.create('arctichare','white','雪团',{shiny:false}), right=PP.Pet.create('gardeneel',null,'小鳗',{shiny:false});
    for(const q of [left,right]) q.blinking=0;
    for(const [row,size] of [1,2,4].entries()) for(const [col,mode] of ['mini','band'].entries()) {
      reset('cat',size,310);
      s.mode=mode;s.names='always';
      const S=G.S;
      p.y=422;p.d.name='橘子';p.d.note='记得喝水';
      p.bubble={text:'休息一下吧',t:1,dur:4,kind:'say'};
      left.x=p.x-34*S;right.x=p.x+34*S;
      left.y=right.y=p.y;
      G.pets=mode==='mini'?[p]:[left,p,right];
      for(const c of [base,layer]) c.clearRect(0,0,620,424);
      G.user.typing=true;F.onKey('B');advance(170);
      F.pomo={phase:'focus',start:Date.now(),end:Date.now()+600000};
      const actualHeight=G.H;G.H=424;
      for(const q of G.pets) q.render(base);
      F.render(layer);
      for(const q of G.pets) q.renderOverlay(layer);
      G.H=actualHeight;
      const a=base.getImageData(0,0,620,424).data,b=layer.getImageData(0,0,620,424).data;
      let n=0;
      for(let i=3;i<a.length;i+=4) if(a[i]&&b[i]) n++;
      positions.push({mode,size,S,overlap:n});
      grid.fillStyle=col?'#e1eadf':'#253449';
      grid.fillRect(col*620,row*424,620,424);
      for(const c of [base,layer]) grid.drawImage(c.canvas,col*620,row*424);
    }
    G.pets=visible;s.mode='mini';reset();p.d.name='测试伙伴';
    return {positions,png:grid.canvas.toDataURL()};
  });
  png('nearby',labels.png);report.labels=labels.positions;write();
  assert.ok(labels.positions.every(e=>!e.overlap));
  // 真实移动、滚轮和双击。头部坐标由正式画笔给出，手势由窗口监听器判定。
  await reset();
  const head=()=>page.evaluate(()=>{pix.read();return pix.p.headPos.map(Math.round);});
  const at=()=>page.evaluate(()=>({anim:pix.p.anim,eyes:pix.p.eyes,facing:pix.p.facing,look:pix.p.look,act:pix.p.action,
    touch:pix.p.petting,hover:pix.G.hoverPet===pix.p,beat:pix.p.pawStep,zoom:pix.G.S}));
  const tick=n=>page.evaluate(n=>pix.tick(n),n);
  let [x,y]=await head();
  await page.mouse.move(10,y);
  await tick(3);
  const first=await at();
  assert.equal(first.facing,1); assert.ok(first.look[0]<-.3);
  await tick(4);
  const second=await at();assert.equal(second.facing,-1);
  for(let i=0;i<4;i++) { await advance(80);await page.mouse.move(x+(i%2?3:-3),y);await tick(2); }
  assert.equal((await at()).facing,-1);
  report.follow={first,second};
  await advance(240);await page.mouse.move(200,200);
  await reset('arctichare',1);
  [x,y]=await head();
  await page.mouse.move(x,y);
  assert.ok((await at()).hover);
  const sizes=[];
  for (let i=0;i<24;i++) {
    await advance(75); await page.mouse.wheel(0,i<12?-100:100);
    const size=i<12?1+.25*(i+1):4-.25*(i-11);
    await page.waitForFunction(size=>pix.G.S===size,size,{timeout:3000});
    const blocked=await page.evaluate(()=>{
      const {p}=pix;PP.debug.render();
      const r=document.querySelector('.hoverbar.jy-pair')?.getBoundingClientRect();
      return !!r&&r.left<=p.x&&r.right>=p.x&&r.bottom>p.y-p.bodyH()&&r.top<p.y;
    });
    assert.ok(!blocked,'滚轮缩放时按钮盖住了主角 '+size);
    sizes.push(size);
    assert.equal((await at()).anim,'idle');
  }
  report.wheel=sizes;
  await page.keyboard.press('k');
  await advance(105);
  verify(await snap());
  await shot('tiny-hover');
  await tick(33);
  assert.notEqual((await at()).anim,'type');
  await advance(250);await page.mouse.move(400,260);
  await reset('cat',3);
  [x,y]=await head();
  for (const d of [0,-9,10,-8,9]) {await advance(135);await page.mouse.move(x+d,y);await tick(1);}
  const touching=await at();
  assert.ok(touching.touch>0&&touching.eyes==='happy',JSON.stringify(touching));
  await shot('stroke');
  report.stroke=await page.evaluate(()=>{
    const {p}=pix,draw=PP.drawPixelLabel;
    const btns=[...document.querySelectorAll('.hoverbar.jy-pair button')].map(b=>b.getBoundingClientRect());
    let found=false,overlap=0;
    PP.drawPixelLabel=(ctx,label,x,y,style)=>{
      const [w,h]=draw(ctx,label,x,y,style);
      if(label===p._purrText?.text) {
        found=true;
        for(const b of btns) if(x-w/2<b.right&&x+w/2>b.left&&y<b.bottom&&y+h>b.top) overlap++;
      }
      return [w,h];
    };
    try {PP.debug.render();}finally {PP.drawPixelLabel=draw;}
    const face=btns.some(b=>b.bottom>p.y-p.bodyH()&&b.top<p.y);
    return {found,buttons:btns.length,expected:PP.JOURNEY.planet?3:2,overlap,face};
  });
  assert.ok(report.stroke.found && report.stroke.buttons===report.stroke.expected && !report.stroke.overlap && !report.stroke.face,JSON.stringify(report.stroke));
  await tick(25);assert.equal((await at()).eyes,'open');
  await advance(250);await page.mouse.move(6,y);await tick(8);
  assert.equal((await at()).facing,-1);
  report.afterStroke=await at();
  write();

  const gestures=[];
  for (const [sp,kind] of [['otter','shell'],['seal','clap']]) {
    await reset(sp,4);
    [x,y]=await head();
    await advance(360);
    // 经济系统「随它挑」还会随机演转圈、鞠躬、后空翻。这里只固定点选期间的随机值来选中物种招牌动作。
    await page.evaluate(()=>{pix.restoreRandom=Math.random;Math.random=()=>.84;});
    try {await page.mouse.dblclick(x,y);}
    finally {await page.evaluate(()=>{Math.random=pix.restoreRandom;});}
    const stages=[];
    for (const frames of [0,8,3,4,4]) {
      await tick(frames);
      const pose=await at();
      assert.equal(pose.anim,kind,JSON.stringify({sp,pose}));
      stages.push(pose.beat);
      if(pose.beat===2) await shot(sp);
    }
    assert.deepEqual([...new Set(stages)],[0,1,2]);
    await tick(70);
    const done=await at();
    assert.equal(done.anim,'idle');
    gestures.push({sp,stages,rest:done.anim});
    await advance(360); await page.mouse.move(420,290);
  }
  report.gestures=gestures;write();
  const choices=[];
  for (const id of ['spin','flip','bow']) {
    await reset('otter',3);
    assert.ok(await page.evaluate(id=>PP.econ.chooseTrick(pix.p,id),id));
    [x,y]=await head();await advance(360);
    await page.mouse.dblclick(x,y);
    const poses=await page.evaluate(()=>{
      const frames=[];
      for(let i=0;i<83;i++) {
        const {p}=pix;
        frames.push([p.action,p.anim,p.eyes,p.transform,p.airborne,p.facing]);
        pix.tick(1);
      }
      return frames;
    });
    const first=poses[0],last=poses.at(-1);
    assert.equal(first[0],'trick');
    assert.equal(first[1],id==='spin'?'idle':'crouch');
    assert.ok(poses.every(frame=>!frame[4]));
    if(id==='flip') assert.ok(poses.some(frame=>frame[1]==='jump'&&frame[3]==='flipV'));
    if(id==='spin') assert.equal(new Set(poses.map(frame=>frame[5])).size,2);
    if(id==='bow') assert.equal(first[2],'closed');
    assert.deepEqual(last.slice(0,4),[null,'idle','open',null]);
    choices.push({id,first,last});
    await advance(360);await page.mouse.move(410,260);
  }
  assert.ok(await page.evaluate(()=>PP.econ.chooseTrick(pix.p,'')));
  report.choices=choices;write();
  await reset();await page.keyboard.press('b');
  const switched=await page.evaluate(()=>{
    const {p,F,G,s}=pix;
    PP.setMode('band',true);
    const layer=pix.canvas(G.W,G.H);
    F.render(layer);
    const bits=layer.getImageData(0,0,G.W,G.H).data;
    let ink=0;
    for(let i=0;i<bits.length;i+=4) if(bits[i]===57&&bits[i+1]===41&&bits[i+2]===62) ink++;
    const band=s.mode;
    PP.debug.render();
    PP.setMode('mini',true);
    const mini=s.mode;
    return {band,mini,oldKeyPixels:ink,hero:PP.mainPet()===p};
  });
  assert.deepEqual(switched,{band:'band',mini:'mini',oldKeyPixels:0,hero:true});
  report.switched=switched;
  write();

  // 放回原始 RAF 与浏览器时钟，确认屏幕上真实画到过字母且停手后会主动清场。
  await page.evaluate(()=>{
    const {p,G,reset}=pix;
    reset('cat',4);
    pix.resume();
    G.mouse.onScreen=false;
    G.user.typing=false;
    G.user.lastKey=Date.now()-4000;
    p.blinkT=4;
    document.activeElement?.blur();
    window.stageKeyInk=()=>{
      const a=pix.stage.getContext('2d').getImageData(Math.round(p.x)-132,Math.round(p.y)-160,264,162).data;
      let n=0;
      for(let i=0;i<a.length;i+=4) if(a[i]===57&&a[i+1]===41&&a[i+2]===62&&a[i+3]===255) n++;
      return n;
    };
  });
  await page.waitForTimeout(150);
  await page.keyboard.press('a');
  await page.waitForFunction(()=>pix.p.anim==='type'&&stageKeyInk()>35,null,{timeout:2400});
  const visible=await page.evaluate(()=>({ink:stageKeyInk(),action:pix.p.action,phase:pix.p.keyPhase,anim:pix.p.anim}));
  await page.screenshot({path:file('live.png'),clip:{x:800,y:440,width:480,height:320}});
  await page.waitForFunction(()=>pix.p.anim!=='type'&&stageKeyInk()===0,null,{timeout:4000});
  const rest=await page.evaluate(()=>({ink:stageKeyInk(),anim:pix.p.anim}));
  report.raf={visible,rest};
  write();
  return {cast:report.cast.count,settings:report.bounds,letters:report.realKeys,gestures:gestures.length,raf:report.raf};
}
runPlaytest(run,{setup,viewport:{width:1280,height:760}}).catch(err=>{
  console.error(err);report.failure=String(err);write();process.exitCode=1;
});
