// 存档 + 离线推演（关掉电脑，它们的生活也在继续）
(function () {
  const PP = (window.PP = window.PP || {});
  const G = PP.G;
  const KEY = 'pixelpets.save.v1';
  const api = window.petAPI;

  function fresh() {
    return {
      v: 1, savedAt: Date.now(),
      settings: { size: 2, pace: 1, sound: true, quiet: false, care: false, breakMin: 90, names: 'hover', ownerName: '', peek: false, headOnly: false, work: false, mainId: null, bgH: 2, mode: 'band', lastMode: 'band', scene: 'forest', weather: 'auto', city: null, decor: {}, menuScale: 0.8, autoQuiet: true, trayMenu: 'simple', appIcon: null, orb: null, ambient: true, ambientVol: 0.5, isle: false, popSize: 'L', rem: { water: 60, stretch: 50, list: [] }, pomo: { focus: 25, brk: 5 } },
      pets: [], items: null, diary: {}, collection: {}, eggs: {}, flags: {}, cds: {},
    };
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
      // 旧版本迁移：透明模式没了 → 小场景；小屋没了 → 森林
      if (s.settings.mode === 'clear') s.settings.mode = 'band';
      if (s.settings.mode === 'full') s.settings.mode = 'band'; // 全屏场景取消了
      if (s.settings.lastMode === 'full') s.settings.lastMode = 'band';
      if (s.settings.lastMode === 'clear' || s.settings.lastMode === 'mini') s.settings.lastMode = 'band';
      if (!(PP.WORLD || []).some((w) => w[0] === s.settings.scene)) s.settings.scene = 'forest';
      if (s.settings.decor) delete s.settings.decor.cabin;
      if (s.settings.autoQuiet == null) s.settings.autoQuiet = true;
      if (s.settings.trayMenu == null) s.settings.trayMenu = 'simple';
      if (s.settings.menuScale == null || s.settings._ms3 == null) { s.settings.menuScale = Math.min(s.settings.menuScale || 0.8, 0.8); s.settings._ms3 = 1; }
      G.save = s;
      return !!data;
    },
    write() {
      clearTimeout(timer);timer=null;
      const s=G.save;
      if(!s)return;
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
