// 存档 + 离线推演（关掉电脑，它们的生活也在继续）
(function () {
  const PP = (window.PP = window.PP || {});
  const G = PP.G;
  const KEY = 'pixelpets.save.v1';
  const api = window.petAPI;

  function fresh() {
    return {
      v: 1, savedAt: Date.now(),
      settings: { size: 2, pace: 1, sound: true, quiet: false, names: 'hover', ownerName: '', peek: false, headOnly: false, mainId: null, bgH: 2, mode: 'mini', lastMini: 'top', scene: 'forest', weather: 'auto', city: null, decor: {}, menuScale: 0.8, autoQuiet: true, appIcon: null, orb: null, ambient: true, ambientVol: 0.5, isle: false, popSize: 'L', rem: { water: 60, stretch: 50, list: [] }, pomo: { focus: 25, brk: 5 } },
      pets: [], items: null, diary: {}, collection: {}, eggs: {}, flags: {}, cds: {},
    };
  }

  // 旧的三座外岛已经并入雾岬纵谷。只迁移三维出行坐标，不碰桌面生境、
  // 地方手艺账本、图鉴和已经出发的气球。留在家里的旅人也不会因选过门而被带进谷。
  function relocateTravel(view){
    const lanes=PP.FIELDWORK?.chambers;if(!lanes)return;
    const moved=id=>typeof id==='string'&&Object.hasOwn(lanes,id);
    const previous=view.worldPoint,here=moved(view.dest)?view.dest:
      !view.dest&&previous?.rev===1&&moved(previous.dest)?previous.dest:null;
    const saved=view.airPassage,trip=saved?.rev===1?saved.journey:null;
    const lostSource=moved(trip?.source),lostEnd=moved(trip?.target);
    const hint=here||(lostEnd?trip.target:lostSource?trip.source:moved(view.gateSel)?view.gateSel:null);
    if(moved(view.gateSel))delete view.gateSel;
    if(moved(view.tideJourney?.from)||moved(view.tideJourney?.ride?.st))delete view.tideJourney;
    if(hint)view.foldedPath=hint;
    if(moved(previous?.dest))delete view.worldPoint;
    if(here)view.dest=null;
    // 去向撤销时，已离岸的艇仍从原空中位置继续。旧泊位起飞的船改挂本岛，
    // 不改仍可用的目的地，也不强行接管手动航行。失效的降落目标改为领航回家。
    let flying=false;
    if(lostSource||lostEnd){
      const position={...trip};
      if(lostSource){
        position.source='home';
        if(position.phase==='rise'){position.phase='fly';position.tm=0;}
      }
      if(lostEnd){
        position.target='home';
        if(['land','leave','arrived'].includes(position.phase)){
          position.phase='fly';position.auto=true;position.tm=0;
        }
      }
      if(!(lostSource&&trip.phase==='board')&&position.source===(view.dest||'home')&&
          PP.SAILING?.restore(position)){
        saved.journey=position;flying=true;
      }else delete view.airPassage;
    }
    if(!here||flying||view.tideJourney||view.worldPoint?.depth)return;
    const room=lanes[here],level=PP.DEPTH_LAND?.level(room.id),pin=level?.pins[room.i];
    if(!pin||level.ground(pin.u,pin.v)==null)return;
    // 谷外留的是西壁安全入口，谷内留的是手艺旁的路标。两者均不复用外岛的地形坐标。
    const gate={u:13.07,v:24,z:-33.5,lv:0};
    view.worldPoint={rev:1,dest:null,...gate,safe:{...gate},yaw:Math.PI,pitch:-.129,
      actor:view.mainId??previous?.actor,swim:false,crouch:false,t:Date.now(),
      depth:{rev:2,id:room.id,u:pin.u,v:pin.v,z:pin.z,
        yaw:here==='undergrove'?-Math.PI/2:here==='cave'?Math.PI:0,pitch:-.327}};
    delete view.worldOrbit;
  }

  let timer = null;
  const save = (PP.save = {
    async load() {
      let data = null;
      try {
        const raw = api ? await api.load() : localStorage.getItem(KEY);
        if (raw) data = JSON.parse(raw);
      } catch (e) { console.warn('load failed', e); }
      const s = Object.assign(fresh(), data || {});
      s.settings = Object.assign(fresh().settings, s.settings || {});
      s.settings.rem = Object.assign(fresh().settings.rem, s.settings.rem || {});
      s.settings.pomo = Object.assign(fresh().settings.pomo, s.settings.pomo || {});
      // 旧桌面风景不再作为桌宠背景。只迁移展示方式，场景布置、主角所在地与进度继续保留。
      const view=s.settings;
      if(['clear','full','band'].includes(view.mode)){
        view.mode='mini';view.isle=false;view.journeyOpen=false;
        view.miniMain=view.mainId||view.miniMain||null;
        view.taskbar=view.lastMini==='in';
      }
      if(api?.platform==='darwin'||typeof api?.setBarMode!=='function'){
        view.taskbar=false;view.lastMini='top';
        if(view.deskLook==='in')view.deskLook='top';
      }
      if(!view.isle)view.lastMini=view.taskbar?'in':'top';
      if(view.deskLook==='band')view.deskLook=view.lastMini==='in'?'in':'top';
      if(['clear','full','band'].includes(view.lastMode))delete view.lastMode;
      if (!(PP.WORLD || []).some((w) => w[0] === s.settings.scene)) s.settings.scene = 'forest';
      if (s.settings.decor) delete s.settings.decor.cabin;
      if (s.settings.autoQuiet == null) s.settings.autoQuiet = true;
      if (s.settings.menuScale == null || s.settings._ms3 == null) { s.settings.menuScale = Math.min(s.settings.menuScale || 0.8, 0.8); s.settings._ms3 = 1; }
      relocateTravel(view);
      G.save = s;
      return !!data;
    },
    write() {
      clearTimeout(timer);timer=null;
      const s=G.save;
      if(!s)return;
      // 关窗和从托盘退出也要捕获最后一步，不等下一次定时记录。
      try{PP.isle?.checkpoint?.();}catch(e){console.warn('checkpoint',e);}
      s.savedAt=Date.now();
      s.pets = G.all.map((p) => { p.d.x = Math.round(p.x); p.d.lane = p.lane; return p.d; });
      s.items = G.items.filter((i) => !i.dead && ['food', 'water', 'bed', 'litter', 'poop', 'ball', 'gift', 'cup', 'egg'].includes(i.type))
        .map((i) => ({ type: i.type, x: Math.round(i.x), level: i.level, data: i.data, scene: i.scene }));
      // 只保留最近 90 天日记
      const keys = Object.keys(s.diary).sort();
      while (keys.length > 90) delete s.diary[keys.shift()];
      const json = JSON.stringify(s);
      try { api ? api.save(json) : localStorage.setItem(KEY, json); } catch (e) { console.warn('save failed', e); }
    },
    soon() { clearTimeout(timer); timer = setTimeout(save.write, 800); },
    reset() { clearTimeout(timer); timer=null; try { api ? api.save('') : localStorage.removeItem(KEY); } catch (e) { } location.reload(); },

    // 一段离开时间只推演一次。背包是玩家留给料理、出行和手作的物资，
    // 自己觅食、喝水、和同伴玩都只改变需求。水窖和柴火另由生态时钟统一结算。
    catchUp(){
      const s=G.save,now=Date.now();
      const last=Number.isFinite(s.savedAt)?s.savedAt:now;
      const through=Math.max(last,Number.isFinite(s.restedThrough)?s.restedThrough:0);
      const away=Math.max(0,now-through);
      const pets=G.all.filter(p=>p.d && !p.d.wild && !p.d.trip);
      if(away>=5*60000 && pets.length){
        s.restedThrough=now;
        // 久别重逢只推演最近一天的作息，避开无意义的多年逐时计算。
        const since=Math.max(through,now-86400000);
        const pace=Math.min(4,Math.max(.25,Number(s.settings.pace)||1));
        for(const p of pets){
          const n=p.n;
          let naps=0,ate=0,drink=0;
          for(let t=since;t<now;t+=600000){
            const h=new Date(t).getHours(),m=Math.min(now-t,600000)/60000*pace;
            const sleeping=(p.sp?.chrono?.[h]||0)>.5 || n.energy<40;
            if(sleeping)naps++;
            n.energy+=m*(sleeping?2.6:-.45);
            n.hunger-=m*.9*(.8+(p.tr?.greedy??.5)*.5);
            n.thirst-=m*1.2;
            n.bladder-=m*.7;
            n.battery+=m;
            if(n.bladder<30)n.bladder=100;
            const care=PP.CIV.selfCare(p);
            if(care.food)ate++;
            if(care.water)drink++;
            // 自己玩、休息和串门，情绪回到日常水平，不扣亲密度。
            n.fun+= (65-n.fun)*Math.min(1,m/180);
            n.social+=(62-n.social)*Math.min(1,m/180);
            for(const k in n)if(Number.isFinite(n[k]))n[k]=Math.max(0,Math.min(n[k],100));
          }
          if(away>=5400000){
            const bits=[naps&&'打过盹', ate&&'自己找了吃的', drink&&'喝了水'].filter(Boolean);
            PP.diary?.add(p,(bits.length?'我'+bits.join('，')+'。':'')+'回来啦，一起玩吧。','away');
          }
        }
        save.soon();
      }
      // d.trip 在重逢前仍是旅途中的伙伴。不能先套用家中作息，再结算旅途。
      PP.econ?.settle?.();
      return away;
    },
  });
})();
