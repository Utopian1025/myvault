// node scripts/test-tide-course.cjs out [home,brook,lake,sea,beach,metro,home] [984x674] [30] [7] [--pics] [--reload] [--glass] [--pointer] [--bench] [--still] [--guide] [--shore|--orb-land]
// 从地图的真实站名出发，只用玩家按键和游戏时钟走完整段，包含关回桌宠和持久化。
// 不用飞跃、传送、直改铁路状态或测试相机。帧率和天气另用实时时钟和分镜抽样。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const [out,stops='home,brook,lake,sea,beach,metro,home',size='984x674',hz='30',zoom='7']=process.argv.slice(2);
const [width,height]=size.split('x').map(Number);
fs.mkdirSync(out,{recursive:true});
const keys=stops.split(','),pics=process.argv.includes('--pics'),reload=process.argv.includes('--reload');
const mouse=process.argv.includes('--pointer'),bench=process.argv.includes('--bench');
const log={mouse,bench,route:keys,size,hz,zoom,legs:[],pics:[],failures:[]};
const write=()=>fs.writeFileSync(path.join(out,'trip.json'),JSON.stringify(log,null,2));
async function setup({first,zoom,hz}){
  const P=PP,I=P.isle,G=P.g3,D=I.fpDebug,T=P.TIDEWAY,R=P.TIDE_RIDE,S=P.G.save.settings,A=P.AIRWAYS;
  P.G.save.flags.journalWelcome=1;
  Object.assign(S,{fpHands:true,fpKeysHide:true,fpFull:true,fpMouse:false,fpDist:+zoom,fpAdaptive:false,fpSpeed:1});
  const wait=n=>new Promise(r=>setTimeout(r,n));
  if(!G.init()||!await G.fullWorld())throw Error('世界尚未就绪');
  console.log('PLAYTEST native');await A.warm(first);console.log('PLAYTEST warm');
  if(!I.fpState())P.JOURNEY.enter(true);
  const id=()=>I.dest()||'home';
  if(first&&id()!==first)I.travel(T.stop(first).id);
  D.rebuild();D.nav();console.log('PLAYTEST built');
  const fp=()=>I.fpState(),ride=()=>fp()?.rail;
  const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
  ctx.canvas.width=P.G.W;ctx.canvas.height=P.G.H;
  const gl=G.canvas().getContext('webgl2');
  const seenDevice=[];
  for(const name of ['webglcontextlost','webglcontextrestored'])gl.canvas.addEventListener(name,e=>{
    seenDevice.push([name,e.statusMessage,performance.now()]);console.log('PLAYTEST device',name,e.statusMessage,performance.now());
  });
  const device=(label)=>{
    console.log('PLAYTEST GL',label,Boolean(gl.isContextLost()),G.generation(),G.worldStage(),Math.round(performance.now()));
    return {label,seenDevice:seenDevice.slice(),lost:gl.isContextLost(),generation:G.generation()};
  };
  const frame=()=>{
    fp().last=performance.now();
    ctx.clearRect(0,0,ctx.canvas.width,ctx.canvas.height);
    I.renderBack(ctx);I.renderFront(ctx);
    const L=I.rect(),f=ride(),w=Math.floor(L.vw),h=Math.floor(L.vh);
    const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
    const g=canvas.getContext('2d');
    g.drawImage(ctx.canvas,L.vx0,L.vy0,w,h,0,0,w,h);
    const px=g.getImageData(0,0,w,h).data;
    let a=0,b=0,colour=0,bleed=0,holes=0;
    for(let y=0;y<h;y+=7)for(let x=0;x<w;x+=7){
      const j=(y*w+x)*4;
      a++;b+=px[j+3]>200;colour+=Math.max(px[j],px[j+1],px[j+2])>13;
      const r=Math.hypot(x+.5-w*.5,y+.5-h*.5)/w;
      if(r>.503&&px[j+3]>20)bleed++;
      if(r<.462&&px[j+3]<120)holes++;
    }
    return {w,h,alpha:b/a,bleed,holes,colour:colour/a,gl:gl.getError(),view:f?.global,areas:f?.areas,
      orb:S.planetView,snapshot:canvas.toDataURL('image/jpeg',.94).split(',')[1]};
  };
  const point=(which)=>{
    frame();
    const box=I.rect(),f=ride();
    if(which==='pier'){
      for(let y=box.vy0+box.vh-12;y>box.vy0;y-=6){
        const x=box.vx0+box.vw*.5;
        if(fp().tideButton?.(x,y))return [x,y-12];
      }
      throw Error('走到岸口后没有可点击的上车入口');
    }
    const matches=f.areas.filter(b=>b[4]===which);
    const a=matches[which.startsWith('to:')&&matches.length===3?1:0];
    if(!a)throw Error('没有可点的 '+which+' '+JSON.stringify(f.areas));
    return [box.vx0+a[0]+a[2]*.5,box.vy0+a[1]+a[3]*.5];
  };
  const status=()=>{
    const f=ride(),p=fp();
    return {id:id(),journey:P.JOURNEY.where?.(),q:p&&{...p.q},inside:!!p,hasSave:!!S.tideJourney,
      select:f?.selecting,option:f?.option?.key,near:D.tideTrip.facing(),saved:S.tideJourney?.ride,
      current:f&&R.save(f),ready:D.portalStatus(),train:f?.train.s,next:f?.next.key};
  };
  const chart=async()=>{
    const s=T.stop(id());console.log('PLAYTEST from',id());
    if(!s||ride())throw Error('不在出发岸 '+JSON.stringify(status()));
    if(!await P.ATLAS.warm(s.id,1).ready)throw Error('地图空缺');
    console.log('PLAYTEST atlas');D.nav();D.mapToggle();D.mapRender(ctx,ctx.canvas.width,ctx.canvas.height);
    const m=D.mapState(),p=m.stops.find(v=>v.kind==='tide');
    if(!p)throw Error('本岛缺车站');
    const x=m.r.X(p.u),y=m.r.Y(p.v);
    D.mapClick(x,y);
    let ticks=0,stuck=0,gaps=0;
    const f=fp();
    while((f.auto||f.mapGoal)&&ticks++<hz*82){
      const {u,v}=f.q;D.tick(1/hz);D.doorWalk();
      if(f.swim||f.air||D.blocked(f.q.u,f.q.v,f.q.z))gaps++;
      if(Math.hypot(f.q.u-u,f.q.v-v)<.0001)stuck++;
    }
    if(!D.tideTrip.facing()||gaps||f.auto||f.mapGoal)throw Error('走向车站失败 '+JSON.stringify({ticks,stuck,gaps,...status()}));
    return {ticks,stuck,gaps,site:s.key};
  };
  const until=async(kind,max=70)=>{
    const start=performance.now(),seen=[],rates=[],d={};
    let ticks=0,peak=0,lastStep=0,held=0,post=0,previous;
    const done=f=>kind==='shore'?!f:!f?false:kind==='lift'?(f.st.flat?R.station(f)==='lift'&&Math.abs(f.y-T.LIFT)<.41:!!f.hoist.to):kind==='plank'?R.station(f)==='platform':
      kind==='swing'?f.sit>.37&&f.sit<1:kind==='seat'?f.seat>=0&&f.sit===1&&f.request===-1&&!f.intention:
      kind==='outside'?f.view==='chase'&&f.arm===1:kind==='inside'?f.view==='eyes'&&!f.arm:
      kind==='bench0'?f.bench===0&&f.sit===1:kind==='bench1'?f.bench===1&&f.sit===1:
      kind==='waiter'?f.bench===-1&&f.sit===0:
      kind==='pier'?f.leaving&&R.station(f)==='platform':kind==='open'?f.phase==='open':
      kind==='run'?f.moving&&f.timer>4:kind==='lean'?f.moving&&f.timer>9:kind==='away'?f.leaving:
      kind==='peek'?Math.abs(f.lookYaw)>.12:kind==='closed'?f.phase==='close':false;
    for(;!done(ride())&&ticks++<hz*max;){
      const f=ride();
      if(!f)break;
      const phase=f.st.key+'/'+R.station(f)+'/'+f.phase;
      if(phase!==seen.at(-1))seen.push(phase);
      if(!R.stand(f,f.x,f.y)||!R.restore(R.save(f)))throw Error('途中不可保存 '+JSON.stringify(status()));
      const a=f.time,s=f.train.s;
      const t=performance.now();D.tick(1/hz);const ms=performance.now()-t;
      if(ms>peak){peak=ms;d.peakSite=phase;}
      if(f.moving||f.phase==='open')lastStep=Math.max(lastStep,Math.abs(s-f.train.s));
      if(a===f.time)held++;
      if(f.returned&&ride()){await wait(12);post++;if(performance.now()-start>57000)break;}
      else if((ticks%Math.min(hz*3,136))===0)await wait(1);
    }
    if(!done(ride()))throw Error('未走至 '+kind+' '+JSON.stringify({ticks,seen,held,...status()}));
    return {kind,ticks,peak,held,seen,lastStep,post,...d};
  };
  async function transform(which,reduced=false){
    const W=P.WORLD_WINDOW,step=W.step,cam=ride(),owner=fp().p,before={s:cam.train.s,seat:cam.seat};
    const frames=[],pictures=[];
    let time=performance.now(),last=which==='planet'?0:1;
    W.step=(_,L)=>step(time,L);
    try{
      device('prepare '+which);
      S.reduceMotion=reduced;
      P.JOURNEY[which]();
      device('start '+which);
      for(let n=0;W.transition()&&n<70;n++){
        time+=1000/30;fp().last=performance.now()-1000/30;
        ctx.clearRect(0,0,ctx.canvas.width,ctx.canvas.height);
        I.renderBack(ctx);I.renderFront(ctx);
        if(ride()!==cam||fp().p!==owner||cam.seat!==before.seat)throw Error('切换时换人或丢失座位');
        const motion=W.transition();
        if(!motion)break;
        const {box:b,inset:e,radius:r,orb}=motion;
        const img=ctx.getImageData(0,0,ctx.canvas.width,ctx.canvas.height),pix=img.data;
        let checks=0,holes=0,outside=0,black=0;
        for(let y=4;y<img.height-3;y+=9)for(let x=4;x<img.width-3;x+=9){
          const dx=Math.abs(x+.5-b.cx)-b.w*.5+e+r,dy=Math.abs(y+.5-b.cy)-b.h*.5+e+r;
          const dist=Math.hypot(Math.max(0,dx),Math.max(0,dy))+Math.min(Math.max(dx,dy),0)-r;
          const i=(y*img.width+x)*4;
          if(dist>4&&pix[i+3]>151)outside++;
          if(dist< -4){
            checks++;if(pix[i+3]<127)holes++;
            if(Math.max(pix[i],pix[i+1],pix[i+2])<13)black++;
          }
        }
        const view=cam.global;
        frames.push({orb,active:!!P.G.isle,frame:motion.frames,jump:Math.abs(orb-last),time,s:cam.train.s,b,e,r,checks,holes,outside,black,eye:view.eye,gl:gl.getError()});
        if(n%6===2)pictures.push({n,data:ctx.canvas.toDataURL('image/png').split(',')[1]});
        last=orb;
        if(n%3===0)await wait(2);
      }
      return {before,after:{s:cam.train.s,seat:cam.seat},frames,pictures,ended:!W.transition(),orb:!!S.planetView};
    }finally{W.step=step;}
  }
  async function landing(orb,withPictures){
    if(orb&&!S.planetView)await transform('planet');
    const result={orb,frames:[],pictures:[],crossed:-1,ready:false};
    const source=performance.now.bind(performance);
    const wait=n=>new Promise(r=>setTimeout(r,n));
    let time=source(),j=0,k=0;
    try{
      while(ride()&&R.upper(ride().st)-ride().y>1.76&&j++<hz*55){
        D.tick(1/hz);
        if(j%80===0)await wait(2);
      }
      if(!ride()||j>=hz*55)throw Error('未走到登岸桥末端');
      time=source();
      Object.defineProperty(performance,'now',{value:()=>time,configurable:true});
      const fps=orb?15:24,step=1000/fps;
      for(;k<fps*7;k++){
        time+=step;
        fp().last=time;D.tick(step*.001);
        if(!ride()&&result.crossed<0)result.crossed=k;
        const r=frame(),p=fp();
        const move=orb?p._shoreOrb:p._shore;
        const mode=ride()?'tide':move?'return':'isle';
        const entry={k,mode,h:r.h,w:r.w,gl:r.gl,holes:r.holes,bleed:r.bleed,alpha:r.alpha,colour:r.colour,
          yaw:r.view?.yaw,eye:r.view?.eye,angle:r.view?.pitch,progress:move?.path?.u};
        if(withPictures&&(k%3===0||Math.abs(k-result.crossed)<=1))result.pictures.push({k,image:r.snapshot});
        result.frames.push(entry);
        if(result.crossed>=0&&k>=result.crossed+4&&!move){result.ready=true;break;}
        if(k%6===2)await wait(1);
      }
    }finally{delete performance.now;fp().last=source();}
    return result;
  }
  window.runRail={status,chart,frame,point,until,transform,device,landing};
  return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);
}
async function run(page){
  const errors=new Set();
  page.on('pageerror',e=>{errors.add(e.message);console.error(e.stack||e.message);});
  page.on('console',async m=>{
    if(m.type()==='warning'&&/webgl|context|shader|GL_/i.test(m.text()))console.log(m.text().slice(0,295));
    if(m.type()!=='error'||errors.has(m.text()))return;
    errors.add(m.text());console.error(m.text());
    for(const a of m.args())try{const stack=await a.evaluate(v=>v?.stack);if(stack)console.error(stack);}catch{}
  });
  page.setDefaultTimeout(60000);
  const init=first=>page.evaluate(setup,{first,zoom,hz:+hz});
  log.driver=await init(keys[0]);
  const state=()=>page.evaluate(()=>runRail.status());
  const device=async label=>{const d=await page.evaluate(x=>runRail.device(x),label);(log.device||=[]).push(d);write();};
  const key=async k=>{
    await page.keyboard.press(k);
    const s=await state();
    if(!s.current&&k!=='q')throw Error(k+' 意外离开车站 '+JSON.stringify(s));
  };
  const hit=async(which,k)=>{
    if(!mouse)return key(k);
    const [x,y]=await page.evaluate(a=>runRail.point(a),which);
    const blocked=await page.evaluate(([x,y])=>document.elementFromPoint(x,y)?.outerHTML?.slice(0,121),[x,y]);
    const before=which==='exit'?await state():null;
    await page.mouse.click(x,y);
    console.log('tap',which,x.toFixed(1),y.toFixed(1),blocked);
    return before;
  };
  for(let i=1;i<keys.length;i++){
    const from=keys[i-1],to=keys[i],leg={from,to,steps:[]};
    log.legs.push(leg);
    const step=async(k,sec)=>{
      const a=await page.evaluate(([k,n])=>runRail.until(k,n),[k,sec]);
      leg.steps.push(a);assert(a.lastStep<13/+hz+.014,'轨距异常 '+a.lastStep);
      write();
    };
    const shot=async(label,always=false)=>{
      if(!pics||i>1&&!always||process.argv.includes('--still')&&!['planet','expand','seat','chart'].includes(label))return;
      const img=await page.evaluate(()=>runRail.frame());
      const file=String(i)+'-'+label+'.jpg';
      fs.writeFileSync(path.join(out,file),Buffer.from(img.snapshot,'base64'));
      delete img.snapshot;log.pics.push({file,...img});write();
      assert(!img.gl&&img.alpha>.55&&img.colour>.47,'画面异常 '+file);
      if(img.orb)assert(img.bleed===0&&img.holes===0&&img.alpha>.698&&img.alpha<.79,'水晶球没有正确裁切 '+JSON.stringify(img));
    };
    console.log('starting',from,to);leg.approach=await page.evaluate(()=>runRail.chart());
    console.log('arrived');await shot('arrival');
    await hit('pier','e');assert((await state()).current,'按 E 上桥失败');
    await shot('start');
    await step('lift');await shot('lift');
    await step('plank');await shot('platform');
    if(bench){
      await hit('bench','Space');await step('bench0');await shot('bench0');
      await hit('swap','Tab');await step('bench1');await shot('bench1');
      await hit('stand','Space');await step('waiter');await hit('use','e');
    }
    await step('swing');await shot('swing');
    await step('seat');await shot('seat',true);
    if(i===1){
      await hit('swap','Tab');await step('seat');await shot('opposite');
      const sweep=async (key,toward)=>{
        await hit('view','v');
        if(process.argv.includes('--glide'))for(let j=0;j<32;j++){
          const full=await page.evaluate(go=>{
            const D=PP.isle.fpDebug,r=PP.isle.fpState().rail;
            if(!r||r.view!==(go?'chase':'eyes'))throw Error('换镜状态错');
            D.tick(1/30);
            return go?r.arm===1:!r.arm;
          },toward);
          if(!(j%2))await shot(key+'-'+String(j).padStart(2,'0'));
          if(full)break;
        }
        await step(key,4);
      };
      await sweep('outside',true);await shot('other');
      await sweep('inside',false);await hit('map','m');
      const a=await state();
      assert(a.select,'未出示车票');
      await shot('chart');
      await hit('map','Escape');assert(!(await state()).select,'车票无法收起');
    }
    await hit('map','m');
    const pos=await page.evaluate(k=>PP.TIDEWAY.stop(k).index+1,to);
    await hit('to:'+to,'Digit'+pos);
    const b=await state();
    assert(b.inside&&b.current,'选站后意外中断旅程');
    assert.equal(b.current.goal,to,'没有记住下车站');
    await step('run');await shot('sailing',true);
    if(i===1){
      const a=await state();
      if(mouse)await hit('map','m');
      // 鼠标要先画票页和按钮，这两次绘制里火车还在走。用实际收窗那一刻核对。
      const before=leg.closing=await hit('exit','q')||a;
      assert.equal(before.current.goal,a.current.goal);assert.equal(before.current.seat,a.current.seat);
      const folded=await state();
      assert(folded.hasSave&&!folded.inside,'未保留收起时的座位');
      leg.folded=folded;
      if(reload){
        await page.reload();
        await page.waitForFunction(()=>window.PP?.started,null,{polling:60});
        await init(null);
      }else await page.evaluate(()=>{PP.JOURNEY.enter(true);PP.isle.fpDebug.rebuild();});
      const q=leg.reopen=await state();
      assert(q.current,'未恢复车程');
      assert.equal(q.current.goal,a.current.goal);assert.equal(q.current.seat,a.current.seat);
      assert(Math.abs(q.train-before.train)<.0001,'收起再展开里程变化 '+[q.train,before.train,a.train]);
      assert.equal(folded.saved.timer,before.current.timer,'保存的时刻不准确');
      await shot('resumed');
      if(process.argv.includes('--guide')){
        const atBook=await state();await device('opening guide');
        const initial=await page.evaluate(()=>{
          const P=PP;P.G.save.flags.starter=true;P.G.save.flags.journalWelcome=0;
          P.JOURNEY.ready(false);P.onboard.invite();
          return P.JOURNEY.inTransit()&&!P.onboard.waiting()&&!P.firstWalk.active();
        });
        assert(initial,'恢复行程时发出了散步邀请');
        await page.evaluate(()=>{PP.GUIDE.open({version:'0.45.0',from:'0.44.0'});});
        const next=page.locator('.dg-book [data-guide=next]');
        for(let i=0;i<3;i++){
          if(i===2){
            leg.guide=await page.locator('.dg-book').innerText();write();
            assert(leg.guide.includes('潮汐线车站')&&leg.guide.includes('上车看海'));
            await device('guide page 3');
            if(pics&&!process.argv.includes('--no-book-pic')){
              await page.screenshot({path:path.join(out,'guide.png')});await device('captured');
            }
          }
          await next.click();await device('guide '+i);
        }
        assert((await next.innerText()).includes('继续旅程'));
        await next.click();
        const b=await state();await device('closed guide');
        assert.equal(b.train,atBook.train);assert.equal(b.current.seat,atBook.current.seat);
        assert(await page.evaluate(()=>PP.JOURNEY.inTransit()&&!PP.GUIDE.active()&&!PP.onboard.waiting()),'在路上仍有新手提示');
      }
      if(process.argv.includes('--glass')){
        for(const name of ['planet','expand']){
          const glide=await page.evaluate(([w,reduced])=>runRail.transform(w,reduced),[name,process.argv.includes('--still')]);
          if(pics)for(const {n,data}of glide.pictures){
            fs.writeFileSync(path.join(out,name+'-'+String(n).padStart(2,'0')+'.png'),Buffer.from(data,'base64'));
          }
          delete glide.pictures;leg[name]=glide;write();
          assert(glide.ended&&glide.orb===(name==='planet'),'没有切换到目标视图');
          if(!process.argv.includes('--still'))assert(glide.frames.length>=23,'过渡缺帧');
          for(const f of glide.frames){
            assert(f.gl===0&&f.jump<=.063&&f.holes===0&&f.outside===0&&f.checks>95&&f.black/f.checks<.18,'过渡画面异常 '+JSON.stringify(f));
          }
          await shot(name,true);
          assert.equal(await page.evaluate(()=>!!PP.G.save.settings.planetView),name==='planet');
        }
      }
    }
    await step('away',310);
    assert.equal((await state()).current.st,to,'下错站');
    await step('pier');await shot('pier');
    if(i===keys.length-1&&(process.argv.includes('--orb-land')||process.argv.includes('--shore'))){
      const orb=process.argv.includes('--orb-land');
      const landed=await page.evaluate(([o,p])=>runRail.landing(o,p),[orb,pics]);
      for(const row of landed.pictures){
        fs.writeFileSync(path.join(out,'land-'+String(row.k).padStart(3,'0')+'.jpg'),Buffer.from(row.image,'base64'));
      }
      delete landed.pictures;leg.land=landed;write();
      assert(landed.ready&&landed.crossed>0&&landed.frames.some(f=>f.mode==='return'),'没有记录到连续登岸');
      for(const row of landed.frames)assert(row.gl===0&&row.alpha>.57&&row.colour>.43&&
        (!orb||!row.bleed&&!row.holes&&row.alpha<.798),'登岸画面异常 '+JSON.stringify(row));
    }else await step('shore',110);
    leg.finish=await state();
    assert(!leg.finish.hasSave,'上岸后旅程未清理');
    assert.equal(leg.finish.id,to,'目的地的游玩场景错误');
    const check=leg.check=await page.evaluate(()=>{
      const I=PP.isle,D=I.fpDebug,p=I.fpState(),q=p.q,b=PP.TIDEWAY.stop(I.dest()).berth;
      return {d:Math.hypot(q.u-b.u,q.v-b.v,q.z-b.z),air:!!p.air,wet:!!p.swim,hit:D.blocked(q.u,q.v,q.z),fade:p.fade};
    });
    write();
    assert(check.d<.2&&!check.air&&!check.wet&&!check.hit&&check.fade===0,'岸边落脚异常 '+JSON.stringify(check));
    await shot('back',true);
    console.log(from,to,leg.steps.reduce((a,b)=>a+b.ticks,0),check.d.toFixed(3));
  }
  assert.equal(errors.size,0,'控制台错误 '+Array.from(errors).join(' / '));
  return {legs:log.legs.length,shots:log.pics.length};
}
runPlaytest(run,{viewport:{width,height},persistOnReload:reload,setup:page=>page.addInitScript(()=>window.requestAnimationFrame=()=>0)})
.catch(e=>{log.failures.push(e.stack);write();console.error(e);process.exitCode=1;});
