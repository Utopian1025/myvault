// 路线与真实 WebGL、DOM 拾取用游戏路径。测试只加速动作完成时间和日历，不跳过游戏结算。
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {runPlaytest}=require('./playtest-browser.cjs');
const dir=process.argv[2];
if(dir)fs.mkdirSync(dir,{recursive:true});
const viewport={width:1060,height:704};
runPlaytest(async page=>{
  const saved=await page.evaluate(()=>{
    const E=PP.econ.E(),t=new Date(2026,6,11,12);
    E.farm=Array.from({length:6},(_,i)=>i===2?{crop:'tomato',t0:+t-60000,water:2}:null);
    E.fort=Object.assign(PP.isle.fort(),{egg:t.toDateString(),t:+t});
    E.isleDay={d:t.toDateString(),honey:1,fish:5};
    E.bag={s_carrot:1,s_berry:1};
    PP.CIV.st().soil[2]=.63;PP.CIV.st().last[2]='pumpkin';
    delete E.country;
    PP.save.write();
    // 旧档只有当天的领取记录，不能夹带测试机当日的新世界时钟。后者会把 7 月的读档当成回拨。
    const raw=JSON.parse(localStorage.getItem('pixelpets.save.v1'));
    raw.savedAt=+t;delete raw.econ.eco;delete raw.econ.metro;
    return JSON.stringify(raw);
  });
  const reopen=async({raw,now})=>{
    const p=await page.context().browser().newPage({viewport});
    const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    await p.addInitScript(({raw,now})=>{
      const Original=Date;
      window.testDate=now||+new Original(2026,6,11,12);
      window.Date=class extends Original {
        constructor(...args){if(args.length)super(...args);else super(window.testDate);}
        static now(){return window.testDate;}
      };
      window.requestAnimationFrame=()=>0;
      localStorage.setItem('pixelpets.save.v1',raw);
    },{raw,now});
    // 重开时先等脚本可用，记录游戏自身就绪时间，另行检查模型和拾取。
    const start=Date.now();
    await p.goto(page.url(),{waitUntil:'domcontentloaded',timeout:90000});
    await p.waitForFunction(()=>window.PP?.started,null,{polling:50,timeout:90000});
    console.log('PLAYTEST',now?'回访':'旧档',Date.now()-start,'ms');
    await p.evaluate(()=>{
      const env=PP.env.get();PP.env.get=()=>({...env,time:{...env.time,phase:'day'},fx:{}});
      PP.season=()=>'summer';
      Object.assign(PP.G.save.settings,{fpHands:true,fpDist:0,fpFull:true,fpMouse:false,fpKeysHide:true,fpQ:'fine'});
      PP.setView('isle');PP.isle.sync();PP.isle.fpStart();
    });
    return {p,errors};
  };
  const {p,errors}=await reopen({raw:saved});
  let state;
  try{
    state=await p.evaluate(async shots=>{
      const I=PP.isle,D=I.fpDebug,C=PP.COUNTRY,EC=PP.econ,L=PP.LIFE,V=PP.CIV,e=EC.E(),f=I.fpState();
      const bag=k=>e.bag[k]||0;
      const stop=(cond,msg)=>{if(!cond)throw Error((I.dest()||'城堡')+' · '+msg);};
      const eq=(lhs,rhs,msg)=>stop(lhs===rhs,msg+' '+JSON.stringify([lhs,rhs]));
      const c=document.createElement('canvas'),g=c.getContext('2d');c.width=PP.G.W;c.height=PP.G.H;
      const frames={},visits=[],draw=()=>{
        g.clearRect(0,0,c.width,c.height);f.last=performance.now();I.renderBack(g);I.renderFront(g);
        stop(!f._herr,'手部演出异常 '+f._herr);
      };
      const travel=async id=>{
        if(id)await PP.HORIZON.prepare(id).ready;
        I.travel(id);D.rebuild();D.nav();draw();
        eq(I.dest(),id,'旅行目的地不符');stop(!f.work,'切换目的地没有取消原动作');
      };
      const q=pk=>C.byPk(I.dest(),pk);
      function walk(pk){
        const s=q(pk);stop(s,'工作点不存在 '+pk);
        f.keys.clear();f.mx=f.my=null;
        D.mapToggle();D.mapRender(g,c.width,c.height);
        const m=D.mapState(),row=m.links.find(k=>k.p.site===s);
        if(row)D.mapClick(row.x+29,row.y+9);else D.mapClick(m.r.X(s.u),m.r.Y(s.v));
        eq(f.mapGoal?.site,s,'地图选错站点 '+pk);
        let total=0;
        while((f.mapGoal||f.auto)&&total++<1400){
          D.tick(1/30);stop(!D.blocked(f.q.u,f.q.v,f.q.z),'路线穿模 '+pk);
        }
        for(let i=0;i<12;i++)D.tick(1/30);
        stop(!f.auto&&!f.mapGoal&&!f.swim,'寻路超时 '+pk+' '+JSON.stringify({at:f.q,goal:f.mapGoal,active:f.auto?.i,next:f.auto?.pts[f.auto.i],work:f.work?.verb,action:f.p.action,food:f.p.fpFood,anim:f.p?.anim,held:f.p?.held,swim:f.swim,steps:total}));
        draw();const hit=D.hot();
        stop(hit?.site===s,'准星未击中 '+pk+' 得到 '+hit?.pk);
        stop(!D.fpRange(hit),'站位不能操作 '+pk);
        visits.push([pk,total]);
      }
      function begin(pk,verb,seed){
        eq(C.action(q(pk),verb).verb,verb,'动作不符 '+pk);
        draw();D.use();
        if(pk===7117){
          const b=document.querySelector('.soilpick [data-soil="'+verb+'"]');
          stop(b&&!b.disabled,'堆肥菜单缺少 '+verb);
          b.click();
        }
        if(seed){
          const buttons=[...document.querySelectorAll('.seedpick .sp[data-k]')];
          eq(buttons.length,L.CROPS_IDS.length,'种子菜单数量');
          const chosen=buttons.find(a=>a.dataset.k===seed);
          stop(chosen&&!chosen.disabled,'不能选种子 '+seed);
          chosen.click();
        }
        // 喂牛后要绕到奶桶旁边。梳羊时也需等它先在台旁停稳。
        if(f.auto?.fieldAct||f.mapGoal?.fieldAct){
          const clock=performance.now;
          let time=performance.now();
          performance.now=()=>time;
          try{
            D.use();
            for(let i=0;i<700&&(f.auto?.fieldAct||f.mapGoal?.fieldAct);i++){
              time+=1000/30;D.tick(1/30);
              // 羊沿坡进站、转身、站稳由真实场景更新。只 tick 玩家会让羊停在原位。
              if(i%3===0&&f.auto?.fieldAct?.service?.brush)draw();
              stop(!D.blocked(f.q.u,f.q.v,f.q.z),'靠近器具时穿模 '+pk);
            }
            stop(!f.auto&&!f.mapGoal,'靠近超时 '+pk);
          }finally{performance.now=clock;}
        }
        eq(f.work?.verb,verb,'按 E 没有触发 '+pk);
        eq(f.work?.site?.pk,pk,'实际目标错误');
        const w=f.work;D.use();eq(f.work,w,'重复按键重启动作');
        w.t0=performance.now()-.53*w.dur;draw();
        if(shots)frames[verb]=c.toDataURL().split(',')[1];
        // 软件渲染时 PNG 读回可能慢过余下动作，用同一 53% 进度开始取消或结算。
        w.t0=performance.now()-.53*w.dur;
        return w;
      }
      const end=w=>{w.t0=performance.now()-w.dur-50;D.tick(1/30);eq(f.work,null,'结束动作');draw();};
      const use=(pk,verb,seed)=>end(begin(pk,verb,seed));
      const wait=pk=>{eq(C.action(q(pk)).verb,'wait','等待期间重复领取 '+pk);D.use();stop(!f.work,'等待仍然开工 '+pk);};
      eq(PP.FORT.PLOTS.length,0,'城堡仍有田');eq(PP.FORT.HIVES.length,0,'城堡仍有生产蜂箱');
      eq(e.farm.length,6,'旧六块菜地');eq(e.farm[2].water,2,'旧作物水量');eq(e.farm[2].crop,'tomato','旧作物');
      eq(V.st().last[2],'pumpkin','旧轮作');eq(V.st().soil[2],.63,'旧土壤');
      const hive=C.byPk('orchard',7123),nextHive=C.byPk('orchard',7124),eggs=C.byPk('pasture',7130);
      for(const s of [hive,nextHive,eggs])eq(C.action(s).verb,'wait','升级当日不能多领 '+s.nm);
      stop(!C.perform('orchard',hive,'hive'),'隔岛领取');
      await travel('garden');
      walk(7110);
      // 真实取消、回到原处、用自有种子；再测买种和原地浇水。
      begin(7110,'sow','s_carrot');
      f.keys.add('b');for(let i=0;i<18;i++)D.tick(1/30);f.keys.clear();
      stop(!f.work&&!e.farm[0]&&bag('s_carrot')===1,'走开后仍然扣了种子');
      stop(!PP.journal.has('garden'),'仅到访或取消播种就有了生产记录');
      walk(7110);use(7110,'sow','s_carrot');eq(bag('s_carrot'),0,'种子扣量');
      const J=PP.journal,stamp=id=>J.read().atlas[id].stamp;
      eq(stamp('garden').kind,'plant','播种经历');eq(stamp('garden').id,'s_carrot','种子记录');
      eq(e.farm[0].crop,'carrot','种下的作物');
      const tank=V.st().water=160;
      for(let i=1;i<=3;i++){use(7110,'water');eq(e.farm[0].water,i,'浇水次数');}
      eq(V.st().water,tank-3*V.waterCost(),'实际用水');wait(7110);
      const until=C.state(q(7110)).left;window.testDate+=until+5000;
      use(7110,'pick');stop(!e.farm[0]&&bag('carrot')>0&&V.st().soil[0]<1,'收获没有送进背包或地力不变');
      walk(7111);
      e.fish=77;const price=EC.ITEMS.s_corn.price;
      use(7111,'sow','s_corn');eq(e.fish,77-price,'买种实际扣款');eq(bag('s_corn'),0,'买种后重复入包');
      V.st().water=0;use(7111,'water');eq(e.farm[1].water,0,'水窖空了仍可浇水');V.st().water=100;
      walk(7116);
      V.st().water=0;wait(7116);
      V.st().water=V.waterCost();use(7116,'pump');
      eq(e.farm[1].water,1,'优先浇缺水地块');eq(V.st().water,0,'仅余一份水仍然重复浇水');
      V.st().water=100;
      V.learn('drip');const fields=C.state(q(7116)).amount;
      use(7116,'pump');eq(V.st().water,100-fields*1.5,'滴灌扣量');eq(e.farm[1].water,2,'滴灌到位');
      use(7116,'pump');eq(e.farm[1].water,3,'浇足');wait(7116);
      walk(7117);
      eq(C.action(q(7117),'compost').verb,'wait','尚未学堆肥');
      eq(C.action(q(7117),'mixGrounds').verb,'wait','没有咖啡渣');
      EC.give('coffeeGrounds',2);
      const groundBefore=V.soil(2);
      use(7117,'mixGrounds');eq(bag('coffeeGrounds'),1,'只用一份渣');
      eq(C.action(q(7117),'mixGrounds').verb,'wait','不能重复混入');
      eq(V.soil(2),groundBefore,'新拌咖啡渣不立即施肥');
      eq(C.action(q(7117),'spreadGrounds').verb,'wait','不能提前取出');
      eq(e.country.brewCompost.ready,Date.now()+8*3600000,'熟化时长');
      e.country.brewCompost.ready-=8*3600000;
      use(7117,'spreadGrounds');eq(V.soil(2),groundBefore+.08,'熟化后施肥');
      stop(!C.perform('garden',q(7117),'spreadGrounds'),'重复施肥');
      eq(C.action(q(7117),'compost').verb,'wait','不能代替旧堆肥技能');
      const prevSoil=V.soil(2);
      V.learn('compost');use(7117,'compost');
      eq(V.soil(2),prevSoil+.35,'地力未恢复');eq(C.action(q(7117),'compost').verb,'wait','堆肥缺少间隔');
      PP.ECO.st().pop.worm=.74;
      use(7117,'worm');stop(bag('bait_worm')>=3,'缺少蚯蚓');eq(C.action(q(7117),'worm').verb,'wait','蚯蚓重复拿');
      // 不改变已有旧作物的进度。其余空地验证所有种子的播、养、收与留种。
      const old=e.farm[2];
      const all=[];
      for(const crop of L.CROPS_IDS){
        const sid=L.PL[crop].seed,site=q(7115),before=bag(crop);
        EC.give(sid,1);stop(C.perform('garden',site,'sow',sid),'播种 '+crop);
        stop(!C.perform('garden',site,'sow',sid),'重复播种 '+crop);
        e.farm[site.i].t0-=4*86400e3;stop(C.perform('garden',site,'pick'),'收获 '+crop);
        stop(bag(crop)>before&&!e.farm[site.i],'物品未入包 '+crop);all.push(crop);
      }
      eq(e.farm[2],old,'未操作地块被覆盖');
      walk(7113);begin(7113,'sow','s_berry');const berries=bag('s_berry');
      await travel('farm');eq(e.farm[3],null,'离岛取消');eq(bag('s_berry'),berries,'离岛种子');
      const initial=bag('wheat');
      stop(!C.perform('garden',C.byPk('garden',7116),'pump'),'换岛后仍能抽水');
      const bait=PP.CRAFT.FIND.find(f=>f.id==='f_worm');
      window.testDate+=20*60000+1;eq(PP.CRAFT.findLack(bait).length,0,'蚯蚓冷却未结束');
      eq(PP.CRAFT.findDo(bait),null,'离开菜园偷领蚯蚓');
      for(const pk of [7100,7101,7102]){
        walk(pk);use(pk,'wheat');
        stop(!C.perform('farm',q(pk),'wheat'),'同一块地重复割麦');
        use(pk,'bundle');wait(pk);
      }
      eq(bag('fieldMulch'),3,'麦秸必须一块地只收一捆');
      eq(bag('wheat'),initial+6,'三块麦田产量');
      walk(7103);use(7103,'grind');eq(bag('wheat'),initial+5,'磨粉没扣小麦');eq(bag('breadflour'),1,'磨粉没产出');
      const rest=C.state(q(7100)).left;window.testDate+=rest+100;
      eq(C.state(q(7100)).stage,3,'真实时间复种');
      walk(7100);use(7100,'wheat');use(7100,'bundle');
      eq(bag('fieldMulch'),4,'复种后新的一茬可再收一捆');
      await travel('garden');walk(7114);
      EC.give('s_wheat',1);use(7114,'sow','s_wheat');
      V.st().water=100;
      for(let j=0;j<3&&C.action(q(7114)).verb==='water';j++)use(7114,'water');
      use(7114,'layStraw');wait(7114);
      eq(e.farm[4].cover,'fieldMulch','畦面铺麦秸');
      await travel('orchard');
      const bagApple=bag('apple');
      for(const pk of [7120,7121,7122]){
        walk(pk);use(pk,'fruit');
        stop(!C.perform('orchard',q(pk),'fruit'),'同一批果子重复领取');
        use(pk,'layStraw');wait(pk);
      }
      eq(bag('fieldMulch'),0,'三树各铺一捆麦秸');
      eq(bag('apple'),bagApple+1,'苹果产量');eq(bag('peach'),2,'夏季桃产量');eq(bag('pear'),1,'梨产量');
      eq(C.suggest('orchard','press'),q(7125),'行囊指到别的设备');
      walk(7125);begin(7125,'press');
      f.keys.add('b');for(let i=0;i<15;i++)D.tick(1/30);f.keys.clear();
      stop(!f.work,'离开手压机仍在压汁');
      eq(bag('apple'),bagApple+1,'走开后扣苹果');eq(bag('applejuice'),0,'走开后白拿');
      walk(7125);use(7125,'press');
      eq(bag('apple'),bagApple,'压汁多扣');eq(bag('applejuice'),1,'鲜果汁未入包');
      if(!bagApple)wait(7125);
      const hero=EC.main();hero.n.thirst=31;
      stop(EC.feedItem(hero,'applejuice',{silent:true}),'不能饮用鲜汁');eq(bag('applejuice'),0,'吃完未扣量');
      eq(hero.n.thirst,73,'鲜汁水分');stop(!EC.feedItem(hero,'applejuice',{silent:true}),'重复饮用');
      eq(hero.action,'fed','饮品没有交给主角');eq(hero.fpFood,'applejuice','手里不是鲜榨汁');
      walk(7123);eq(hero.action,'fp','地图出发没交回操控');eq(hero.fpFood,null,'到蜂箱还端着果汁');
      eq(bag('applejuice'),0,'导航后重复退还饮料');eq(hero.n.thirst,73,'导航后重复饮用');
      wait(7123);eq(bag('honeyjar'),0,'升级当日蜂蜜不能重复拿');
      window.testDate=+new Date(2026,6,12,5,59,0);eq(C.action(eggs).verb,'wait','次日清晨鸡还未下蛋');
      use(7123,'hive');wait(7123);walk(7124);use(7124,'hive');wait(7124);
      eq(bag('honeyjar'),2,'每日每箱蜂蜜');eq(stamp('orchard').kind,'honey','采蜜记录');
      window.testDate=+new Date(2026,6,12,6,0,0);
      await travel('farm');walk(7100);use(7100,'wheat');use(7100,'bundle');
      await travel('pasture');
      walk(7130);use(7130,'nest');
      eq(bag('henegg'),2,'鸡蛋');eq(stamp('pasture').kind,'egg','拾蛋记录');
      use(7130,'lineNest');wait(7130);eq(bag('fieldMulch'),0,'鸡窝垫草');
      walk(7131);use(7131,'feed');wait(7131);
      stop(!C.perform('pasture',q(7131),'milk'),'牛还没有吃完');
      window.testDate+=12550;
      use(7131,'milk');eq(bag('freshmilk'),1,'挤奶');wait(7131);
      V.learn('herding');walk(7132);use(7132,'fleece');wait(7132);eq(bag('combedwool'),2,'羊毛梳理');
      await travel(null);
      stop(L.cook('milkbread'),'面包烹饪失败');stop(!L.cook('milkbread'),'无料重复烹饪');
      stop(L.cook('fruitcup'),'果盏烹饪失败');eq(bag('d_fruitcup'),1,'果盏入包');eq(bag('d_milkbread'),1,'面包入包');
      eq(bag('freshmilk')+bag('breadflour')+bag('pear'),0,'烹饪材料消耗');eq(bag('honeyjar'),1,'蜂蜜剩余');
      eq(J.read().rows.filter(x=>x.kind==='cook').length,2,'成功烹饪才入手记');
      stop(!e.quest&&!e.starter,'重建了旧委托或新手关卡');
      L.craft(L.CRAFT.findIndex(r=>r.id==='beanie'));eq(bag('combedwool'),0,'编织耗材');stop(e.owned.beanie,'没有做出帽子');
      PP.save.write();
      return {visits,all,frames,now:Date.now(),raw:localStorage.getItem('pixelpets.save.v1')};
    },!!dir);
    if(dir)for(const [name,frame]of Object.entries(state.frames))fs.writeFileSync(path.join(dir,name+'.png'),Buffer.from(frame,'base64'));
    assert.deepEqual(errors,[]);
  }finally{await p.close();}
  const second=await reopen(state);
  try{
    const restored=await second.p.evaluate(()=>{
      const E=PP.econ.E(),C=PP.COUNTRY;
      for(const s of [...C.sites('pasture'),...C.sites('orchard').filter(s=>s.kind==='hive')]){
        if(C.action(s).verb!=='wait')throw Error('重启后可重复领取 '+s.nm);
      }
      const savedNow=Date.now();
      try{
        window.testDate=savedNow-86400e3;PP.worldTime.flush();
        for(const site of [C.byPk('orchard',7123),C.byPk('orchard',7124),C.byPk('pasture',7130)]){
          if(C.action(site).verb!=='wait')throw Error('回拨后可重复领取 '+site.nm);
        }
      }finally{window.testDate=savedNow;}
      return {farm:E.farm,country:E.country,places:PP.journal.places().sort(),journal:PP.journal.read(),hat:E.owned.beanie,
        recipes:[E.bag.d_fruitcup,E.bag.d_milkbread],bag:E.bag,soil:PP.CIV.st().soil[2]};
    });
    const before=JSON.parse(state.raw).econ;
    assert.deepEqual(restored.farm,before.farm);
    assert.deepEqual(restored.country,before.country);
    assert.deepEqual(restored.bag,before.bag);
    // 旧档地力 .63，熟化咖啡渣 +.08，翻堆肥 +.35，重开后应保留两次变化。
    assert.equal(restored.soil,.63+.08+.35);
    assert.equal(restored.farm[1].water,3);
    assert.equal(restored.farm[4].cover,'fieldMulch','重读后覆盖层丢失');
    assert(restored.country.bedding,'重读后鸡窝垫草丢失');
    assert.deepEqual(restored.recipes,[1,1]);assert.equal(restored.hat,1);
    assert.deepEqual(restored.places,['farm','garden','orchard','pasture']);
    assert.deepEqual(restored.journal,before.journal);
    assert.deepEqual(second.errors,[]);
    return {reopened:true,visits:state.visits.length,inventoryCrops:state.all,actions:Object.keys(state.frames),places:restored.places};
  }finally{await second.p.close();}
},{viewport,nativeGPU:process.env.DESKTOPIA_GPU==='1'}).catch(e=>{console.error(e);process.exitCode=1;});
