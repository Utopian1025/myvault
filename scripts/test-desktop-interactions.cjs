// 使用真实鼠标经过 interact.js，验证桌面风景中的门、垂钓与离场。
// 仅冻结主循环，测试自行推进 update/render 与等待时钟。模拟档不读玩家数据。
// node scripts/test-desktop-interactions.cjs ../Desktopia-evidence/B8desk-actions [--homes] [--water] [--stress] [--touch] [--resident] [--edge] [--allParts] [--plant] [--edge --notices]
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const args=process.argv.slice(2),flags=args.filter(v=>v.startsWith('--'));
const out=path.resolve(args.find(v=>!v.startsWith('--'))||'../Desktopia-evidence/B8desk-actions');
const ids=args.find(x=>x.startsWith('--ids='))?.slice(6).split(',');
const moon=flags.includes('--moon');
const only=k=>!flags.length||flags.includes('--'+k);
async function play(page){
  fs.mkdirSync(out,{recursive:true});
  const evaluate=(fn,arg)=>page.evaluate(fn,arg);
  const scenes=await evaluate(()=>{
    const P=PP,{G,scene:S,ANGLING:A}=P;
    if(window.petAPI||G.isle)throw Error('要求桌面临时档');
    P.setView('band');
    Object.assign(G.save.settings,{sceneHidden:false,sceneZ:1.35,seasonFix:'summer',size:2,weather:'clear',quiet:false});
    const src=P.env.at;
    P.env.at=id=>{const e=src(id);return {...e,holiday:null,time:{...e.time,phase:'day',hour:13,light:1}};};
    const q=window.qDesk={t:performance.now()};
    Object.defineProperty(performance,'now',{configurable:true,value:()=>q.t});
    q.tick=(n=1,frame=true)=>{
      for(let i=0;i<n;i++){q.t+=1000/30;P.debug.update(1/30);}
      if(frame)P.debug.render();
    };
    q.stand=()=>{
      const p=PP.mainPet();
      for(let i=0;i<180&&(p.inDoor||p.doorBusy()||p.airborne);i++)q.tick(1,i%9===0);
      if(p.inDoor||p.doorBusy()||p.airborne)throw Error('桌宠出场后没有站稳');
    };
    q.reload=()=>{
      const l=S.layout();
      if(!l||G.isle)throw Error('桌面布局丢失');
      q.tick(20);return l.L.homes.map(h=>h.species);
    };
    q.place=id=>{
      if(S.inside())S.leave();
      if(S.view()!==id){ S.go(id);S.update(.45); }
      if(S.view()!==id)throw Error('场景切换失败 '+id);
      return q.reload();
    };
    q.status=()=>{
      const f=A.active(),p=P.mainPet(),e=P.econ.E(),dex=e.dex||{};
      return {scene:S.view(),inside:S.inside(),mode:P.curView(),act:p?.action,id:p?.d.id,anim:p?.anim,pet:[p?.x,p?.y],surf:!!p?.surf?.fishDesk,
        aim:[f?.x,f?.y],shore:[f?.shoreX,f?.shoreY],kind:f?.kind,ph:f?.ph,ice:f?.ice,fish:f?.sp?.id,hover:G.hoverHot?.home||G.hoverHot?.water?.kind||(G.hoverHot?.leave?'leave':null),
        pick:!!document.querySelector('.tidepick[data-desk]'),homeMenu:document.querySelector('.homepop')?.dataset.sp,
        dex:Object.values(dex).reduce((a,r)=>a+(r.n||0),0), bait:e.bag[q.baitItem||'bait_worm']||0,fresh:e.bag.fish_fresh||0};
    };
    const clear=(x,y)=>!G.pets.some(p=>p.hit(x,y))&&!G.items.some(i=>!i.dead&&P.itemShown(i)&&i.hit(x,y))&&
      !document.elementFromPoint(x,y)?.closest('.orb-pop,.panel,.menu,.homepop,.hud,.cutbar,.guide,.sdock');
    q.aim=(kind)=>{
      const {L,g}=S.layout(),V=L.v,candidates=[];
      function accept(x,y,score=0){
        if(!clear(x,y))return;
        const h=S.hot(x,y);
        if(kind==='water'?h?.water&&!h.empty:kind==='leave'?h?.leave:kind==='togo'?h?.go:kind.startsWith('part-')?V.parts[+kind.slice(5)]===h:h?.home===kind)candidates.push([x,y,score]);
      }
      if(kind==='water'){
        const a=A.active();
        if(a&&clear(a.x,a.y)&&S.hot(a.x,a.y)?.water)return [a.x,a.y];
        const hits=V.fishPixels;
        for(let j=0;j<hits.length;j+=Math.max(1,Math.floor(hits.length/750))){
          const i=hits[j],x=Math.floor(V.cx0+(i%V.cw+.5)*V.p),y=Math.floor(g.y0+(Math.floor(i/V.cw)+.5)*V.p);
          const hit=S.waterAt(x,y);if(!hit)continue;
          let fit=0;
          for(const size of [3,6,10])for(const [a,b] of [[0,1],[1,0],[-1,0],[0,-1]])if(S.waterAt(x+a*size,y+b*size))fit++;
          const away=Math.min(120,Math.abs(x-hit.shoreX));
          const sy=hit.shoreY-y;
          accept(x,y,fit+away/100-Math.max(0,Math.abs(sy)-43)*.016);
        }
      }else if(kind.startsWith('part-')){
        const index=+kind.slice(5),h=V.parts[index];
        const sx=(h.x0+h.x1)*g.u/2,sy=g.y0+(h.y0+h.y1)*g.u/2;
        const stride=Math.max(1,Math.floor(h.n/300));
        let n=0;
        for(let i=0;i<V.pick.length;i++)if(V.pick[i]===index+1&&!(n++%stride)){
          const x=Math.floor(V.cx0+((i%V.cw)+.5)*V.p),y=Math.floor(g.y0+(Math.floor(i/V.cw)+.5)*V.p);
          accept(x,y,-Math.hypot(x-sx,y-sy));
        }
      }else{
        const h=kind==='leave'?L.hots.find(h=>h.leave):kind==='togo'?L.hots.find(h=>h.go):L.homes.find(h=>h.species===kind);
        if(!h)throw Error('无入口 '+kind);
        const sx=(h.x0+h.x1)*g.u/2,sy=g.y0+(h.y0+h.y1)*g.u/2;
        for(let y=Math.ceil(g.y0+h.y0*g.u)-5;y<=g.y0+h.y1*g.u;y+=3){
          for(let x=Math.ceil(h.x0*g.u);x<=h.x1*g.u;x+=3)accept(x,y,-Math.hypot(x-sx,y-sy));
        }
      }
      const pt=candidates.sort((a,b)=>b[2]-a[2])[0];
      if(!pt)throw Error('找不到真实可点区域 '+kind+' '+JSON.stringify(q.status()));
      return pt.slice(0,2);
    };
    P.econ.give('bait_worm',30);
    q.swap=()=>{
      let p=G.all.find(p=>p.d.id==='qa-alt');
      if(!p){p=P.Pet.create('rabbit',null,'另一位');p.d.id='qa-alt';p.d.scene=S.view();G.all.push(p);}
      const id=P.mainPet().d.id==='qa-cat'?'qa-alt':'qa-cat';
      P.menuRun('pet:'+id+':main');
      if(P.mainPet().d.id!==id)throw Error('未能切换主角');
    };
    q.walk=()=>{
      const p=P.mainPet(),track=[[p.x,p.y]];
      let i=0;
      while(i++<480&&A.active()?.ph==='walk'){
        q.tick(1,i%4===0);
        if(i%6===0)track.push([+p.x.toFixed(1),+p.y.toFixed(1)]);
      }
      P.debug.render();
      const end=q.status();
      if(end.ph!=='fly')throw Error('未到岸边 '+JSON.stringify(end));
      if(Math.hypot(p.x-end.shore[0],p.y-end.shore[1])>2)throw Error('角色未落在岸上');
      return {track,end,frames:i-1};
    };
    q.fish=()=>{
      const f=A.active();if(!f)throw Error('抛竿中断');
      const stages=[f.ph];
      for(let i=0;i<24&&f.ph!=='bite';i++){
        const next={fly:f.t0+600,wait:f.come,come:f.arrive,nibble:f.probe}[f.ph];
        if(!Number.isFinite(next))throw Error('等待时序错误 '+f.ph);
        q.t=Math.max(next+1,q.t+1);P.debug.render();stages.push(f.ph);
      }
      if(f.ph!=='bite')throw Error('没有咬钩 '+JSON.stringify(q.status()));
      return {stages,status:q.status()};
    };
    return P.WORLD.map(([id])=>id);
  });
  const report={waters:[],homes:[],stress:[],edge:[],doors:[],touches:[]};
  const status=()=>evaluate(()=>qDesk.status());
  // 地图生物群系和桌面背景可以同名。桌面实钓应发图鉴与鱼获，不能改写三维旅行经历。
  const diary=()=>evaluate(()=>{
    const j=PP.journal,p=PP.mainPet();
    return {row:j.read().rows?.[0],places:j.read().atlas||{},memories:j.memories(p)};
  });
  const draw=()=>evaluate(()=>PP.debug.render());
  const tick=(n=1)=>evaluate(n=>qDesk.tick(n),n);
  const place=async id=>{await page.mouse.move(32,32);return evaluate(id=>qDesk.place(id),id);};
  const photo=async(name,all=false)=>{
    const clip=all?undefined:await evaluate(()=>{const g=PP.scene.geo();return g?{x:g.x0-3,y:g.y0-3,width:g.W+6,height:g.H+5}:undefined;});
    await page.screenshot({path:path.join(out,name+'.png'),clip,timeout:6000});
  };
  const click=async kind=>{
    const [x,y]=await evaluate(k=>qDesk.aim(k),kind);
    await evaluate(()=>{qDesk.t+=660;});
    await page.mouse.move(x,y);
    await draw();
    await page.mouse.click(x,y);
    return [x,y];
  };
  const button=async query=>{
    const xy=await evaluate(sel=>{
      const b=document.querySelector(sel);if(!b||b.disabled)return null;
      b.scrollIntoView({block:'nearest'});
      const {left,top,width,height}=b.getBoundingClientRect();return [left+width/2,top+height/2];
    },query);
    if(!xy)throw Error('没有按钮 '+query+' '+JSON.stringify(await status()));
    await evaluate(()=>{qDesk.t+=840;});
    await page.mouse.click(...xy);
  };
  const choose=async(bait='worm')=>{
    await button('.tidepick button[data-b="'+bait+'"]');
    const q=await status();
    if(q.pick||!['walk','fly'].includes(q.ph))throw Error('未开始赴岸 '+JSON.stringify(q));
    return q;
  };
  const touch=async(id,sp=null,one=false)=>{
    const parts=await evaluate(()=>PP.scene.layout().L.v.parts.map((h,i)=>({action:h.action,i,tip:h.tip,n:h.n})).filter(h=>h.action));
    assert(sp?parts.length===4:parts.length>0,id+' '+sp+' 没有可互动摆件');
    const seen=new Set();
    for(const h of parts){
      if(!only('allParts')&&seen.has(h.action))continue;seen.add(h.action);
      if(one&&h.action!=='treasure')continue;
      console.error('实点摆件',id,sp,h.action,h.tip);
      const before=await status();
      const point=await click('part-'+h.i);
      await tick(8);
      const out0=await evaluate(i=>{
        const L=PP.scene.layout().L;
        const part=L.v.parts[i],pulse=L.v.pulse;
        const p=PP.G.pets.find(p=>p.action==='deskVisit');
        return {same:pulse?.part===part,active:p?.d.species??null,age:PP.G.t-pulse?.at};
      },h.i);
      assert(out0.same&&out0.age>=0&&out0.age<.5,'摆件未按真实点击响应 '+JSON.stringify({id,sp,h,point,out0}));
      const after=await status();
      if(before.bait!==after.bait||before.dex!==after.dex||after.ph||after.pick||after.homeMenu||after.inside!==sp)throw Error('摆件误点其他入口 '+JSON.stringify({id,sp,h,after}));
      const record={id,sp,...h,point,...out0};
      if(!sp||one){
        if(out0.active)record.arrived=await evaluate(action=>{
          const p=PP.G.pets.find(p=>p.action==='deskVisit'),track=[[p.x,p.y]],x=p.target;
          for(let k=0;k<420&&p.target!=null&&p.action==='deskVisit';k++){
            qDesk.tick(1,k%8===0);
            if(k%6===0)track.push([+p.x.toFixed(1),+p.y.toFixed(1)]);
          }
          if(p.target!=null||p.action!=='deskVisit'||x!=null&&Math.abs(p.x-x)>5)throw Error('摆件到达错误 '+JSON.stringify({action,x,act:p.action,pos:p.x,target:p.target}));
          PP.debug.render();
          return {x,y:p.y,track};
        },h.action);
        await page.mouse.move(17,17);await tick(4);
        await photo('touch-'+(sp||id)+'-'+h.action+(!sp&&only('allParts')?'-'+h.i:''));
      }
      report.touches.push(record);
    }
  };
  try{
    if(only('water'))for(const id of (ids||scenes)){
      if(!await evaluate(id=>PP.ANGLING.kindOf(id),id))continue;
      console.error('实点水面',id);
      await place(id);
      const release=moon&&['cave','undergrove'].includes(id);
      await evaluate(release=>{
        qDesk.stand();
        qDesk.baitItem=release?'bait_blood':'bait_worm';
        if(release)PP.econ.give('bait_blood',2);
      },release);
      const old=await diary(),before=await status(),point=await click('water');
      if(!(await status()).pick)throw Error('没有打开选饵 '+JSON.stringify(await status()));
      if(['forest','snow'].includes(id))await photo(id+'-pick',true);
      const bait=release?'blood':id==='snow'?'':'worm';
      const sample=release?await require('./seed-moonfish.cjs')(page,id):null;
      await choose(bait);
      const {track,end,frames}=await evaluate(()=>qDesk.walk());
      assert.equal(end.ice,id==='snow',id+' 冰钓判定');
      await evaluate(()=>{qDesk.t+=870;PP.debug.render();});
      await photo(id+'-cast');
      const {stages,status:bit}=await evaluate(()=>qDesk.fish());
      await photo(id+'-bite');
      await click('water');await tick(1);
      const after=await status();
      if(release){
        assert.equal(bit.fish,'caver');assert.equal(after.fresh,before.fresh);
        assert.match(await page.locator('.fishcard[data-desk]').innerText({timeout:2400}),/已放流/);
        await page.waitForTimeout(237);await photo(id+'-release',true);
      }
      if(after.ph||after.surf||after.dex!==before.dex+1||after.bait!==before.bait-(bait?1:0))throw Error('收竿结算有误 '+JSON.stringify({before,after,bit}));
      await evaluate(()=>{
        const g=PP.scene.geo(),card=document.querySelector('.fishcard[data-desk]'),r=card?.getBoundingClientRect();
        if(!r||r.bottom>PP.G.H||r.left<0||r.right>g.x0&&r.bottom>g.y0)throw Error('渔获卡挡在当前风景里');
        const d=document.querySelector('.sdock')?.getBoundingClientRect();
        if(d?.width&&d.height&&r.right>d.left&&d.right>r.left&&r.bottom>d.top&&d.bottom>r.top)
          throw Error('鱼签盖住桌面景观按钮 '+JSON.stringify({r,d}));
      });
      const entry=await evaluate(id=>PP.econ.E().dex[id],bit.fish);
      assert.equal(entry.site,id);
      assert.equal(entry.water,end.kind);
      assert(entry.waters[end.kind]>=1);
      const {row,places,memories}=await diary();
      assert.equal(row.kind,'fish');assert.equal(row.id,bit.fish);assert.equal(row.pet,bit.id);
      assert.equal(row.place,'desktop');assert.equal(row.scene,id);assert.equal(row.desktop,true);
      assert.match(row.text,/桌面小景/);assert.deepEqual(places,old.places);assert.deepEqual(memories,old.memories);
      const r={id,point,bait,frames,track,shore:end.shore,kind:end.kind,stages,fish:bit.fish,count:entry.n,dex:after.dex,left:after.bait,record:row};
      console.error(JSON.stringify({...r,track:track.length}));
      if(release)r.moon={sample,released:true};
      report.waters.push(r);
    }
    if(only('touch'))for(const id of (ids||scenes)){
      await place(id);await touch(id);
    }
    if(only('homes'))for(const id of (ids||scenes)){
      const houses=await place(id);
      for(const sp of houses){
        console.error('实点家门',id,sp);
        const door=await click(sp);
        if((await status()).homeMenu!==sp)throw Error('指向了错误的家 '+JSON.stringify(await status()));
        await button('.homepop button[data-a="in"]');
        await page.mouse.move(27,27);await tick(21);
        const home=await status();
        if(home.inside!==sp)throw Error('没能进家 '+JSON.stringify(home));
        await photo('in-'+sp);
        if(only('touch'))await touch(id,sp);
        const exit=await click('leave');
        await page.mouse.move(35,35);await tick(20);
        const back=await status();
        if(back.inside||back.scene!==id)throw Error('没能返回 '+JSON.stringify(back));
        report.homes.push({id,sp,door,exit});
      }
      if(['mountain','cave'].includes(id)){
        if(!await evaluate(()=>PP.scene.layout().L.hots.some(h=>h.go)))throw Error('没有路牌 '+id);
        const dest=id==='mountain'?'cave':'mountain';
        const sign=await click('togo');await tick(34);
        assert.equal((await status()).scene,dest);
        report.doors.push({id,dest,sign});
      }
    }
    if(only('stress')){
      for(const task of ['escape','dismiss','choose-switch','choose-replace','choose-mini','cast-replace','early','edit','hide','mini','change','enter','replace','close-retry']){
        console.error('离开与取消',task);
        await place('forest');const a=await status();await click('water');
        if(!(await status()).pick)throw Error('没有打开选饵 '+task);
        if(task==='escape')await page.keyboard.press('Escape');
        else if(task==='dismiss')await button('.tidepick button[data-dismiss]');
        else if(task==='choose-switch')await place('sea');
        else if(task==='choose-replace')await evaluate(()=>qDesk.swap());
        else if(task==='choose-mini')await evaluate(()=>PP.setView('top'));
        else{
          await choose();
          await evaluate(()=>qDesk.walk());
          if(task==='early')await click('water');
          if(task==='edit')await evaluate(()=>PP.scene.edit(true));
          if(task==='hide')await evaluate(()=>{PP.G.save.settings.sceneHidden=true;});
          if(task==='mini')await evaluate(()=>PP.setView('top'));
          if(task==='change')await place('beach');
          if(task==='enter')await evaluate(()=>PP.scene.enter('fox'));
          if(task==='replace')await evaluate(()=>PP.mainPet().interrupt(true));
          if(task==='cast-replace')await evaluate(()=>{qDesk.fish();qDesk.swap();});
          if(task==='close-retry'){
            await evaluate(()=>qDesk.fish());
            await click('water');
            await click('water');await page.keyboard.press('Escape');
          }
        }
        await tick(4);
        const b=await status(),gain=+(task==='close-retry');
        if(b.ph||b.surf||b.pick||b.bait!==a.bait-gain||b.dex!==a.dex+gain)throw Error('未正确关闭 '+task+' '+JSON.stringify({a,b}));
        report.stress.push({task,a,b});
        if(task==='mini'||task==='choose-mini')await evaluate(()=>PP.setView('band'));
        if(task==='edit')await evaluate(()=>PP.scene.edit(false));
        if(task==='hide')await evaluate(()=>{PP.G.save.settings.sceneHidden=false;});
        if(task==='enter')await evaluate(()=>PP.scene.leave());
      }
    }
    if(only('resident')){
      for(const [id,sp] of [['forest','fox'],['meadow','hamster'],['sea','octopus'],['farm','sheep'],['snow','polarbear']]){
        await place(id);
        await evaluate(({id,sp})=>{
          const p=PP.Pet.create(sp,null,'屋主人');
          p.d.id='qa-home-'+sp;p.d.scene=id;p.d.inHome=true;p.d.hidden=false;
          p.eco={state:'home',task:{home:true,why:'rest',label:'在家',dur:120},until:PP.G.t+120};
          PP.G.all.push(p);PP.scene.invalidate();PP.syncPets();qDesk.tick(4);
        },{id,sp});
        await click(sp);await button('.homepop button[data-a="in"]');await page.mouse.move(22,22);await tick(21);
        const resident=await evaluate(sp=>{
          const p=PP.G.pets.find(p=>p.d.id==='qa-home-'+sp);
          if(!p)return false;
          // 同一个可重复的清醒起点，后续点击和走路走游戏事件路径。
          p.interrupt(true);p.sleeping=false;p.x=PP.scene.vzone()[1]-25;p.y=p.floor;
          p.run('idle',function*(){yield 5;});
          PP.debug.render();
          return p.d.inHome;
        },sp);
        assert(resident,'屋主人没出现 '+sp);
        await touch(id,sp,true);
        assert.equal(report.touches.at(-1).active,sp,'屋主人没有回应摆件 '+sp);
        const resting=await evaluate(sp=>{
          const p=PP.G.pets.find(p=>p.d.id==='qa-home-'+sp);
          p.interrupt(true);p.run('idle',function*(){this.sleeping=true;yield 3;});
          return PP.scene.layout().L.v.parts.findIndex(h=>h.action==='bed');
        },sp);
        await click('part-'+resting);await tick(3);
        assert(await evaluate(sp=>PP.G.pets.find(p=>p.d.id==='qa-home-'+sp)?.sleeping,sp),'睡眠被意外打断 '+sp);
        await click('leave');await page.mouse.move(22,22);await tick(21);
        assert(!await evaluate(()=>PP.G.pets.some(p=>p.action==='deskVisit')),'离开后仍在屋里走动');
      }
    }
    if(flags.includes('--plant')){
      for(const id of ['forest','lake','savanna','jungle','desert','mountain']){
        console.error('试放荷叶',id);
        await place(id);
        const pt=await evaluate(()=>qDesk.aim('water'));
        await evaluate(()=>PP.scene.edit(true));
        await button('.editbar [data-a="clear"]');await tick(1);
        await button('.editbar [data-k="lily"]');
        await page.mouse.click(...pt);await tick(1);
        await button('.editbar [data-k="lily"]');
        const locate=()=>evaluate(()=>{
          const {g,L}=PP.scene.layout(),b=L.boxes[0],V=L.v;
          if(!b||L.boxes.length!==1)throw Error('未显示荷叶');
          const x=(b.x0+b.x1)*g.u*.5,y=g.y0+(b.y0+b.y1-1)*g.u*.5;
          const px=Math.floor((x-V.cx0)/V.p),py=Math.floor((y-g.y0)/V.p);
          if(!V.waterAt(px,py))throw Error('荷叶没有落在水面上');
          return [x,y,PP.G.save.settings.decor[PP.scene.view()][0].x];
        });
        const a=await locate();
        await page.mouse.move(...a.slice(0,2));await page.mouse.down();
        await page.mouse.move(a[0]+(a[2]>.5?-86:86),a[1]+12,{steps:4});await page.mouse.up();await tick(1);
        const b=await locate();assert.notEqual(a[2],b[2],'荷叶没有随拖动更新');
        await button('.editbar [data-a="done"]');await tick(1);
        assert(!await evaluate(([x,y])=>!!PP.scene.waterAt(x,y),b),'荷叶上误触垂钓');
        await photo('plant-'+id);
        report.plants??=[];report.plants.push({id,pt,a,b});
        await evaluate(()=>PP.scene.edit(true));
        await page.mouse.click(b[0],b[1],{button:'right'});await tick(1);
        assert.equal(await evaluate(()=>PP.scene.layout().L.boxes.length),0,'未移除荷叶');
        await button('.editbar [data-a="done"]');
      }
    }
    if(only('edge')){
      for(const [id,season,w,h,z] of [
        ['forest','winter',1200,800,1.35],['lake','winter',1200,800,.74],['beach','winter',1200,800,1.66],
        ['sea','summer',376,460,2.2],['mountain','winter',376,460,2.2],['snow','winter',376,460,.78],
        ['savanna','spring',620,640,1.74],['jungle','autumn',1080,690,.72]
      ]){
        console.error('小画面与结冰点',id,season,w,h,z);
        await page.setViewportSize({width:w,height:h});
        await evaluate(({id,season,z})=>{
          const {G,env,scene}=PP;
          G.save.settings.seasonFix=season;G.save.settings.sceneZ=z;
          env.get();scene.invalidate();qDesk.place(id);qDesk.tick(5);qDesk.stand();
        },{id,season,z});
        await page.mouse.move(26,22);
        // 有水并不意味着该处养得活鱼。雪地同时检查冰缘与深潭，浅水提示不能打开选饵或扣库存。
        if(id==='snow'){
          const shallow=await evaluate(()=>{
            const {g,L:{v}}=PP.scene.layout();
            let shoal=null,deep=0;
            for(const i of v.fishPixels){
              const x=Math.floor(v.cx0+(i%v.cw+.5)*v.p),y=Math.floor(g.y0+(Math.floor(i/v.cw)+.5)*v.p);
              const h=PP.scene.hot(x,y);
              if(!h?.water?.ice||PP.G.pets.some(p=>p.hit(x,y)))continue;
              const floor=h.water.poolFloor;
              if(h.empty&&floor?.depth<.41&&!shoal)shoal=[x,y,h.tip];
              if(!h.empty&&floor?.depth>=1.35)deep++;
            }
            if(!deep)throw Error('冰下没有可落竿的深槽');
            return shoal;
          });
          assert(shallow&&shallow[2].includes('冰下水浅'),'没有测到冰下浅水的悬停提示');
          const start=await status();
          await page.mouse.move(...shallow.slice(0,2));await draw();await photo('edge-snow-shallow',true);
          await page.mouse.click(...shallow.slice(0,2));
          const end=await status();
          assert(!end.ph&&!end.pick&&end.dex===start.dex&&end.bait===start.bait,'冰缘误发鱼获或消耗鱼饵');
          report.shallow=shallow;
        }
        // 独立记录本段实际选中的蚯蚓。前一处夜钓可能用红虫，不能拿它的库存推算当前竿。
        await evaluate(()=>{qDesk.baitItem='bait_worm';});
        const a=await status(),pt=await click('water');
        assert((await status()).pick,id+' 找不到选饵框');
        assert(await evaluate(()=>{const p=document.querySelector('.tidepick[data-desk]');return [...document.querySelectorAll('.toast')].every(t=>Number(getComputedStyle(t).zIndex)<Number(getComputedStyle(p).zIndex));}),'小画面选饵框被提示挡住');
        // 冰缘已有浅水提示，接着点深潭。选饵、鱼签都不应再挡着上一处说明。
        await draw();
        const remind=flags.includes('--notices')&&['snow','sea','savanna'].includes(id);
        const notice=async stage=>evaluate(({stage,remind})=>{
          const box=document.querySelector(stage==='bait'?'.tidepick[data-desk]':'.fishcard[data-desk]');
          if(!box)throw Error('缺少'+stage);
          const area=box.getBoundingClientRect(),results=[];
          for(const t of document.querySelectorAll('.toast')){
            if(t.matches('.arrival')||t.textContent.includes('浅水里多是小鱼'))throw Error('旧场景或浅水提示未收起');
            const r=t.getBoundingClientRect();
            if(r.right>area.left&&area.right>r.left&&r.bottom>area.top&&area.bottom>r.top)
              throw Error('消息与'+stage+'重叠 '+JSON.stringify({area,r,text:t.textContent}));
            if(t.dataset.routine==='qa-water')results.push([r.x,r.y,r.width,r.height]);
          }
          if(remind&&results.length!==1)throw Error('桌面垂钓影响喝水提醒');
          return results;
        },{stage,remind});
        if(remind){
          await evaluate(()=>{qDesk.withNotice=PP.ui.toast('喝口水，休息片刻','remind',true,'qa-water',30000);});
          await page.waitForTimeout(231);
        }
        const messages={before:await notice('bait')};
        await photo('edge-'+id+'-pick',true);
        await choose();
        const walk=await evaluate(()=>qDesk.walk());
        const bite=await evaluate(()=>qDesk.fish());
        await photo('edge-'+id+'-bite',true);
        await click('water');await tick(2);
        const b=await status();
        assert(!b.ph&&!b.pick&&b.bait===a.bait-1&&b.dex===a.dex+1,id+' 小画面收竿异常 '+JSON.stringify({a,b}));
        await page.waitForTimeout(237);await photo('edge-'+id+'-receipt',true);
        const area=await evaluate(()=>{
          const card=document.querySelector('.fishcard[data-desk]'),r=card?.getBoundingClientRect();
          if(!r||r.top<0||r.left<0||r.right>PP.G.W||r.bottom>PP.G.H||getComputedStyle(card).pointerEvents!=='none')throw Error('窄屏渔获卡越界或挡住鼠标');
          const d=document.querySelector('.sdock')?.getBoundingClientRect();
          if(d?.width&&d.height&&r.right>d.left&&d.right>r.left&&r.bottom>d.top&&d.bottom>r.top)
            throw Error('窄窗鱼签盖住桌面景观按钮 '+JSON.stringify({r,d}));
          return {left:r.left,top:r.top,width:r.width,height:r.height};
        });
        messages.after=await notice('receipt');
        if(remind)await evaluate(()=>{qDesk.withNotice();qDesk.withNotice=null;});
        report.edge.push({id,season,w,h,z,pt,area,walk,messages,stages:bite.stages});
      }
    }
    if(!ids&&only('water'))assert.equal(report.waters.length,12);
    if(!ids&&only('homes'))assert.equal(report.homes.length,45);
    fs.writeFileSync(path.join(out,'actions.json'),JSON.stringify(report,null,2));
    return report;
  } catch(e){await photo('_failed',true);throw e;}
}
if(require.main===module)runPlaytest(play,{
  viewport:{width:1200,height:800},nativeGPU:process.env.DESKTOPIA_GPU==='1',
  setup:page=>page.addInitScript(()=>{
    let seed=49;
    Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const raf=requestAnimationFrame.bind(window);
    window.requestAnimationFrame=fn=>fn.name==='loop'?0:raf(fn);
  })
}).catch(e=>{console.error(e);process.exitCode=1;});
