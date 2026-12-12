// node scripts/test-city-guidance.cjs [dir] [hz] [--ride] [--display]
// 从新档实际按 T 选档案室，地面步行到池口，水下仅跟随玩家看到的水道图。
// 不直接改坐标，不从调试入口潜水、拾取、设置航标或上岸。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const root=process.argv[2],hz=Number(process.argv[3])||60,ride=process.argv.includes('--ride');
async function run(page){
  const press=key=>page.keyboard.press(key);
  const exists=selector=>page.evaluate(s=>!!document.querySelector(s),selector);
  const click=async selector=>{
    const pt=await page.evaluate(sel=>{
      const b=document.querySelector(sel);
      if(!b)throw Error('缺少 '+sel);
      b.scrollIntoView({block:'nearest'});
      const r=b.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
      if(!r.width||!r.height||b.disabled||!b.contains(document.elementFromPoint(x,y)))throw Error('点击被遮挡 '+sel+' '+JSON.stringify([x,y,document.elementFromPoint(x,y)?.className]));
      return {x,y};
    },selector);
    await page.mouse.click(pt.x,pt.y);
    await page.mouse.move(435,333);
  };
  const act=name=>click('.relic-book [data-action="'+name+'"]');
  if(root)fs.mkdirSync(root,{recursive:true});
  const shot=async name=>{
    if(root)await page.screenshot({path:path.join(root,name+'.jpg'),quality:93});
  };
  page.setDefaultTimeout(7000);
  await page.evaluate(hz=>{
    const P=window.PP,I=P.isle,D=I.fpDebug,c=P.CITY,Q=P.ARCHIVE;
    function check(ok,msg,info){if(!ok)throw Error(msg+' '+JSON.stringify(info||{}));}
    check(P.g3.init(),'WebGL2');
    Object.assign(P.G.save.settings,{fpSpeed:1,fpFull:true,fpHands:true,fpKeysHide:true,fpMouse:false,islePix:false,fpDist:0,fpAdaptive:false});
    P.setView('isle');I.sync();I.fpStart();D.rebuild();
    const f=I.fpState(),canvas=document.querySelector('#stage'),g=canvas.getContext('2d');
    const pos=()=>[f.q.u,f.q.v,f.q.z],sea=()=>f.beacon?.key;
    const rounded=a=>a?.map(v=>+v.toFixed(3));
    let clock=performance.now(),ticks=0,moves=0;
    const initial=P.econ.E().fish;
    function paint(){
      f.last=performance.now();f._camT=null;f.aimT=-Infinity;
      g.clearRect(0,0,P.G.W,P.G.H);I.renderBack(g);I.renderFront(g);
      const gl=P.g3.canvas().getContext('webgl2');
      check(!gl.isContextLost()&&!gl.getError()&&!f._herr,'渲染异常',String(f._herr));
    }
    paint();
    function walk(){
      check(!f.swim&&f.beacon===c.ARCHIVE,'未从岸上收到目的地',[sea(),f.mapGoal]);
      check(f.mapGoal||f.auto,'地面没有路线');
      let n=0;
      while((f.auto||f.mapGoal)&&n<2400){
        D.tick(1/30);n++;
        check(!f.swim&&!D.blocked(...pos()),'穿入水池或墙面',{at:pos(),n});
      }
      for(let j=0;j<16;j++)D.tick(1/30);
      paint();
      const h=D.hot();
      check(n<2400&&h?.k==='fish'&&!D.fpRange(h),'走到池口无法下潜',{at:pos(),pitch:f.pitch,yaw:f.yaw,n,hot:h?.k,range:D.fpRange(h)});
      return {n,at:pos()};
    }
    function aim(target){
      const [x,y,z]=target,[u,v,h]=pos();
      f.yaw=Math.atan2(y-v,x-u);
      f.pitch=Math.atan2((z-h-.75)*1.155/2.83,Math.hypot(x-u,y-v));
    }
    function tick(){
      const frame=1/hz;
      D.tick(frame);f._camT=null;D.camera();clock+=frame*1000;ticks++;
      check(f.swim&&!D.bodyHits(...pos()),'穿进实体或意外上岸',{id:sea(),at:pos(),ticks});
    }
    function follow(id){
      const start=ticks,steps=moves;
      check(f.under&&sea()===id,'航标不匹配',{want:id,actual:sea(),under:f.under});
      const marks=[];
      clock=Math.max(clock,performance.now()+999);
      const first=D.seaRoute(clock);
      check(first,'起始位置不通',{id,at:pos()});
      while(ticks-start<hz*79){
        const route=D.seaRoute(clock);
        check(route,'游动中失去指引',{id,at:pos(),ticks,marks});
        const nav=P.CHANNELS.hud.direction(f,route);
        if(route.at||id==='exit'&&f.atPond)break;
        const pt=nav.point;
        check(pt,'罗盘没有下一个水道点',{id,nav});
        const [x,y,z]=pos(),du=pt[0]-x,dv=pt[1]-y,dz=pt[2]-z,d=Math.hypot(du,dv);
        if(!marks.length||String(marks.at(-1).point)!==String(pt)){
          marks.push({at:rounded(pos()),point:pt,verb:nav.verb,t:ticks});moves++;
          if(marks.length>7)marks.shift();
        }
        f.keys.clear();
        if(d>Math.max(.061,3.7/hz)){f.yaw+=nav.spin;if(nav.climb)f.yaw=Math.atan2(dv,du);f.keys.add('f');}
        // 提前松开升降键。按住前进时不要无视斜线标记的垂直分量。
        const target=Math.sign(dz)*Math.min(13,Math.max(0,Math.abs(dz)-.035)*7);
        if(nav.verb.startsWith('轻按')&&Math.abs(f.vz)<.25){
          f.keys.add(dz>0?'up':'sink');
        }else if(Math.abs(target)>1.01&&Math.abs(f.vz-target)>(hz<=30?3:1.7)){
          f.keys.add(target-f.vz>0?'up':'sink');
        }
        tick();
      }
      f.keys.clear();
      check(ticks-start<hz*79,'水道来回打转',{id,marks,at:pos(),ticks,vz:f.vz});
      const r=D.seaRoute(clock);
      if(id==='exit'){
        f.keys.add('up');for(let i=0;i<hz*2&&!f.atPond;i++)tick();
        f.keys.clear();
        check(f.atPond,'水道没有通到池口',pos());
      }else{
        for(let i=0;i<hz*.4;i++)tick();
        const flag=D.seaRoute(clock);
        check(flag?.at,'松手后偏离抵达点',{id,at:pos(),end:r?.endAt});
        const nav=P.CHANNELS.hud.direction(f,flag);
        check(nav.there&&nav.point,'缺少瞄准目标',nav);
        aim(nav.point);paint();
        const hot=D.hot();
        const good=id==='archive'?hot?.k==='archive':hot?.k==='relic'&&hot.r.id===r.site.relic.id;
        check(good&&!D.fpRange(hot),'罗盘建议的瞄准点交互失败',{id,hot:hot?.k,eye:D.camera().eye,aim:nav.point,at:pos(),pitch:f.pitch,range:hot&&D.fpRange(hot),end:r?.endAt});
      }
      return {id,at:rounded(pos()),ticks:ticks-start,turns:moves-steps,length:+first.length.toFixed(1)};
    }
    function autopilot(id){
      const start=ticks,route=D.seaRoute();
      check(f.keys.has('pilot')&&route?.site.key===id,'按住 I 没有响应',{keys:[...f.keys],id});
      let turns=0,last=null;
      while(f.keys.has('pilot')&&ticks-start<hz*68){
        tick();
        const p=f._channel?.route?.points[1]?.join('|');
        if(p!==last){turns++;last=p;}
      }
      check(!f.keys.has('pilot'),'跟游没有停下',{id,at:pos()});
      paint();
      const hot=D.hot();
      const ok=id==='exit'?f.atPond:id==='archive'?hot?.k==='archive':hot?.k==='relic'&&hot.r.id===route.site.relic.id;
      check(ok,'I 跟游未能抵达交互点',{id,hot:hot?.k,eye:D.camera().eye,at:pos(),angle:[f.yaw,f.pitch],next:f._channel?.route?.points[1]});
      check(id==='exit'||!D.fpRange(hot),'未进入交互距离');
      check(id==='archive'?!P.econ.E().chartRead:id==='exit'||!P.econ.E().relics?.[route.site.relic.id],'跟游代替玩家执行交互');
      return {id,at:rounded(pos()),ticks:ticks-start,turns,length:+route.length.toFixed(1)};
    }
    function hold(){
      const was=pos();
      for(let i=0;i<3*hz;i++)tick();
      check(Math.hypot(...pos().map((v,i)=>v-was[i]))<.01,'查看档案期间自动漂走',{was,at:pos()});
    }
    function select(i,commit){
      const map=D.mapState();
      check(map&&map.lv===0,'未进入海图');
      g.clearRect(0,0,P.G.W,P.G.H);
      D.mapRender(g,P.G.W,P.G.H);
      if(!commit)return;
      const p=Q.places[i],pin=map.r.treasure.find(t=>t.p===p);
      check(pin,'缺少可点击的遗物星标',i);
      const {px:x,py:y}=pin;
      for(const m of map.r.treasure){
        check(!map.r.sites.some(o=>Math.hypot(m.px-o.px,m.py-o.py)<o.r+m.r+1.5||
          o.box&&Math.abs(o.box.x-m.px)<o.box.w/2+m.r&&Math.abs(o.box.y-m.py)<m.r+9),'城市地图和遗物重叠',m.p.t);
      }
      D.mapClick(x,y);
      check(f.beacon===p,'点击金星航标错误',{x,y,i,got:sea()});
    }
    async function finish(){
      check(!f.swim&&!f.beacon&&!D.bodyHits(...pos(),7.8),'未能按 E 安全上岸或返回后航标仍在',pos());
      const ids=Q.places.map(p=>p.relic.id);
      const ok=()=>P.econ.E().chartRead===true&&ids.length===8&&ids.every(id=>P.econ.E().relics[id])&&P.econ.E().fish-initial===440;
      check(ok(),'航图或遗物在行程中丢失');
      P.save.write();
      check(await P.save.load()&&ok(),'重载后航图或遗物丢失');
      return {at:pos(),ids,ticks,moves,fish:P.econ.E().fish-initial,chart:P.econ.E().chartRead};
    }
    window.trial={f,paint,walk,follow,hold,select,finish,tick,autopilot,keys:Q.places.map(p=>p.key)};
  },hz);
  if(process.argv.includes('--gallery')){
    // 便于只调试归家 UI，正式过关仍须完整下潜实走。
    await page.evaluate(()=>{
      const e=PP.econ.E();e.chartRead=true;
      e.relics=Object.fromEntries(PP.FORT.RELICS.map(r=>[r.id,true]));
    });
    return {fixture:'gallery',exhibit:await displayRun()};
  }
  await press('t');
  const layouts=[];
  for(const [width,height] of [[412,338],[629,470],[1032,698],[1536,946]]){
    await page.setViewportSize({width,height});
    for(const key of ['1','ArrowRight','8']){
      await press(key);
      const row=await page.evaluate(()=>{
        const box=document.querySelector('.relic-book'),current=box.querySelector('[aria-pressed=true]'),a=box.getBoundingClientRect();
        const overflow=[box,...box.querySelectorAll('header,footer,.relic-spread,aside,article,button,.relic-story')].filter(q=>q.clientWidth>0&&q.scrollWidth>q.clientWidth+1).map(n=>n.className||n.nodeName);
        const inside=a.left>=0&&a.top>=0&&a.right<=innerWidth+.5&&a.bottom<=innerHeight+.5;
        const art=box.querySelector('article canvas');
        return {overflow,inside,selected:Number(current.dataset.index),story:!!art.clientWidth,focused:box.contains(document.activeElement)};
      });
      assert.deepEqual(row.overflow,[]);
      assert(row.inside&&row.story&&row.focused,JSON.stringify(row));
      assert.equal(row.selected,({'1':0,ArrowRight:1,8:7})[key]);
      if(key==='8'){
        const btn=await page.evaluate(()=>{
          const b=document.querySelector('[data-action=route]').getBoundingClientRect();
          return b.y>=0&&b.bottom<=document.querySelector('.relic-book footer').getBoundingClientRect().top;
        });
        if(width<=686||height>620)assert(btn,'按钮落在折页外 '+[width,height]);
        layouts.push({width,height,...row});
      }
    }
    await shot('page-'+width);
    if(width<=686){
      await act('list');
      assert(await page.evaluate(()=>!!document.querySelector('.relic-book nav').clientWidth));
      await shot('index-'+width);
    }
  }
  await page.setViewportSize({width:1032,height:698});
  await press('t');assert(!await exists('.relic-book'));
  await press('t');await press('Escape');assert(!await exists('.relic-book'));
  await press('t');await shot('start');await act('chart');
  const land=await page.evaluate(()=>trial.walk());
  await shot('shore');
  await press('e');await click('.seedpick [data-a=dive]');
  await page.evaluate(()=>trial.paint());
  await shot('below');
  const rows=[];
  const leg=async id=>{
    let row;
    if(ride)await page.keyboard.down('i');
    try{row=await page.evaluate(({id,ride})=>ride?trial.autopilot(id):trial.follow(id),{id,ride});}
    catch(e){await shot(id+'-error');throw e;}
    finally{if(ride)await page.keyboard.up('i');}
    console.log('游过',JSON.stringify(row));rows.push(row);
    await shot(id);
  };
  if(ride){
    await page.keyboard.down('i');
    await page.evaluate(()=>{for(let i=0;i<11;i++)trial.tick();});
    await page.keyboard.up('i');
    await page.evaluate(()=>trial.hold());
    await page.keyboard.down('i');await page.keyboard.down('d');
    assert(await page.evaluate(()=>{trial.tick();return !trial.f.keys.has('pilot');}));
    await page.keyboard.up('d');await page.keyboard.up('i');
    await page.keyboard.down('i');await press('t');
    assert(await page.evaluate(()=>!trial.f.keys.has('pilot')));
    await page.keyboard.up('i');await press('t');
  }
  await leg('archive');
  await press('e');
  assert(await exists('.relic-book'));
  assert(await page.evaluate(()=>PP.econ.E().chartRead));
  await page.evaluate(()=>trial.hold());await shot('read');await act('close');
  await press('u');assert.equal(await page.evaluate(()=>trial.f.beacon?.key),'exit');
  await press('u');assert(!await page.evaluate(()=>!!trial.f.beacon));
  const keys=await page.evaluate(()=>trial.keys);
  for(const [i,key] of keys.entries()){
    if(i%2===0){
      await press('Tab');
      await page.evaluate(i=>trial.select(i,false),i);await shot('map-'+i);
      await page.evaluate(i=>trial.select(i,true),i);
      if(await page.evaluate(()=>!!PP.isle.fpDebug.mapState()))await press('Tab');
    }else{
      await press('t');await press(String(i+1));await act('route');
    }
    await leg(key);await press('e');
    assert(await page.evaluate(i=>PP.econ.E().relics?.[PP.ARCHIVE.places[i].relic.id]===true&&!trial.f.beacon,i),'收取未成功 '+key);
    if(i===0||i===7)await page.waitForTimeout(445);
    await page.evaluate(()=>trial.paint());
    if(i===0||i===7)await shot('picked-'+i);
  }
  await press('t');await shot('complete');await act('done');
  await press('u');await leg('exit');await press('e');
  const finish=await page.evaluate(()=>trial.finish());
  async function displayRun(){
    const room=(name,key)=>click('.furnbar [data-a="'+name+'"]'+(key?'[data-f="'+key+'"]':''));
    const record=()=>page.evaluate(()=>PP.econ.E().layout.filter(v=>PP.FURN.D[v.f]?.exhibit));
    const compare=()=>page.evaluate(()=>{
      const el=document.querySelector('.relic-book article canvas');
      // 对比实际像素。对原画布连续读回会让 Chrome 切换渲染后端，半透明边缘有细微舍入区别。
      const cv=document.createElement('canvas');cv.width=cv.height=el.width;
      const g=cv.getContext('2d',{willReadFrequently:true});g.drawImage(el,0,0);
      const data=g.getImageData(0,0,cv.width,cv.height).data;
      const images=(trial.images||=[]);
      for(const [k,saved] of images.entries()){
        let delta=0;
        for(let j=0;j<data.length;j+=4){
          if(Math.abs(data[j+3]-saved[j+3])>10||data[j+3]>90&&
            Math.max(Math.abs(data[j]-saved[j]),Math.abs(data[j+1]-saved[j+1]),Math.abs(data[j+2]-saved[j+2]))>10)delta++;
          if(delta>70)break;
        }
        if(delta<=70)return k;
      }
      return images.push(data)-1;
    });
    const overview=async()=>{
      const info=await page.evaluate(()=>{
        const b=document.querySelector('.relic-book');
        const rect=q=>q.getBoundingClientRect();
        return [...b.querySelectorAll('article,footer,.relic-actions,.relic-hero,button')].filter(q=>q.clientWidth>0&&
          (q.scrollWidth>q.clientWidth+1||rect(q).x<0||rect(q).right>innerWidth+1)).map(q=>q.dataset.action||q.className||q.nodeName);
      });
      assert.deepEqual(info,[]);
    };
    const paint=()=>page.evaluate(()=>{
      const I=PP.isle,c=document.querySelector('#stage'),g=c.getContext('2d');
      g.clearRect(0,0,c.width,c.height);I.renderBack(g);I.renderFront(g);
      const gl=PP.g3.canvas().getContext('webgl2');
      if(gl.isContextLost()||gl.getError())throw Error('家具渲染故障');
    });
    await page.setViewportSize({width:1176,height:786});
    await press('t');
    const angles=[];
    for(let i=0;i<8;i++){
      await press(String(i+1));
      let first=await compare();
      await act('next-view');const turn=await compare();
      await act('prev-view');assert.equal(await compare(),first);
      await act('motif');const stamp=await compare();
      assert.equal(new Set([first,turn,stamp]).size,3);
      await act('motif');await overview();
      angles.push([first,turn,stamp]);
    }
    await act('zoom');await shot('loupe');
    const x=await compare();
    await press('ArrowLeft');assert.notEqual(x,await compare());
    await press('ArrowRight');assert.equal(x,await compare());
    const middle=await page.evaluate(()=>{
      const b=document.querySelector('.relic-hero canvas').getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2];
    });
    await page.mouse.move(...middle);await page.mouse.down();
    await page.mouse.move(middle[0]+80,middle[1],{steps:3});await page.mouse.up();
    assert(await exists('.relic-book.is-loupe'),'旋转意外关闭放大镜');
    assert.notEqual(await compare(),x);
    await press('Escape');
    assert(await exists('.relic-book:not(.is-loupe)'));
    for(const [width,height] of [[412,338],[629,470],[690,480],[1176,786]]){
      await page.setViewportSize({width,height});
      await press('6');
      await overview();await shot('display-page-'+width);
      if(width===412){
        await act('zoom');await shot('display-zoom-small');await act('zoom');
        await act('list');
      }
    }
    await press('1');await act('display');
    assert.deepEqual(await record(),[]);
    assert.equal(await page.evaluate(()=>document.activeElement?.dataset.f),'display_candle');
    await paint();await shot('shelf');
    const labels=await page.evaluate(()=>[...document.querySelectorAll('.furnbar .fd-library button :is(span:not(.fd-mini),small)')].map(t=>[t.textContent,t.clientHeight,t.scrollHeight]));
    assert(labels.length===16&&labels.every(([text,h,s])=>text&&h>10&&s<=h+1),JSON.stringify(labels));
    await room('add','display_candle');
    const initial=await record();
    assert.equal(initial.length,1);assert.equal(initial[0].room,'library');
    await paint();await shot('study');
    await room('caseTone');await room('caseTone');const red=await record();
    assert.equal(red[0].tone,2);
    await room('undo');assert.equal((await record())[0].tone,1);
    await room('redo');assert.deepEqual(await record(),red);
    await room('rot');assert.equal((await record())[0].r,(initial[0].r+1)%4);
    await room('inspect');await overview();
    assert(!await exists('.relic-book [data-action=route]'));
    assert(!await exists('.relic-book [data-action=chart]'));
    await shot('study-note');
    await press('Escape');assert(await exists('.furnbar'));
    await room('rooms');await room('room','living');await room('mv','living');
    const moved=await record();
    assert.equal(moved[0].room,'living');assert.equal(moved[0].tone,2);
    await room('stash');assert.deepEqual(await record(),[]);
    await room('undo');assert.deepEqual(await record(),moved);
    await room('locate','display_candle');assert.deepEqual(await record(),moved);
    await paint();await shot('exhibit-living');
    await room('rooms');await room('room','library');await room('add','display_astro');
    assert.equal((await record()).length,2);
    await room('caseTone');await paint();await shot('exhibit-astro');
    const pair=await record();
    assert.equal(pair[1].tone,1);
    await room('done');
    await page.evaluate(async()=>{PP.save.write();if(!await PP.save.load())throw Error('未读回展台');});
    assert.deepEqual(await record(),pair);
    await press('f');
    assert(await page.evaluate(()=>PP.isle.fpOn()),'未回漫游');
    await page.evaluate(()=>PP.isle.fpDebug.rebuild());await paint();
    const visits=[];
    for(const [key,name] of [['1','candle'],['6','astro']]){
      await press('t');await press(key);await act('visit');
      const arrival=await page.evaluate(()=>{
        const I=PP.isle,D=I.fpDebug,f=I.fpState();
        let n=0;
        if(!f.mapGoal&&!f.auto)throw Error('没有收到展台引路');
        for(;n<2400&&(f.auto||f.mapGoal);n++){
          D.tick(1/30);
          if(f.swim||D.bodyHits(f.q.u,f.q.v,f.q.z+.09,7.69))throw Error('展台途中撞墙 '+n+' '+JSON.stringify(f.q));
        }
        for(let k=0;k<22;k++){D.tick(1/30);D.camera();}
        f.last=performance.now();f.aimT=-Infinity;
        const it=D.props().filter(p=>p.do==='exhibit').map(p=>[p.f,p.at,p.it.room]);
        return {q:f.q,props:it,n,yaw:f.yaw,pitch:f.pitch};
      });
      assert(arrival.n<2400,'陈列导航超时');
      await paint();await shot('visit-'+name);
      const aim=await page.evaluate(()=>{const D=PP.isle.fpDebug,h=D.hot();return [h?.k,h?.pr?.f,h?.label,D.fpRange(h)];});
      assert.equal(aim[1],'display_'+name,JSON.stringify({arrival,aim}));
      assert.equal(aim[3],'');
      await press('e');assert(await exists('.relic-book'));
      assert.equal(await page.evaluate(()=>+document.querySelector('.relic-book nav [aria-pressed="true"]').dataset.index),Number(key)-1);
      await shot('note-'+name);await act('done');
      visits.push({...arrival,aim});
    }
    assert.deepEqual(await record(),pair);
    return {angles,pair,visits};
  }
  const exhibit=process.argv.includes('--display')?await displayRun():null;
  return {hz,ride,land,layouts,rows,finish,exhibit};
}
module.exports={run};
if(require.main===module)runPlaytest(run,{nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width:1032,height:698},
  setup:page=>page.addInitScript(()=>{window.requestAnimationFrame=()=>0;})
}).catch(err=>{console.error(err);process.exitCode=1;});
