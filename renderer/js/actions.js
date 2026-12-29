// 行为脚本：每一个都是生成器，可以被打断（被拎起、被戳、主人回来…）
(function () {
  const PP = (window.PP = window.PP || {});
  const U = PP.U, G = PP.G;
  const A = (PP.ACTIONS = {});

  const S = () => G.S;
  const hour = () => new Date().getHours();
  const userHere = () => Date.now() - G.user.lastActive < 60000 && G.mouse.onScreen;

  function* sitFor(p, sec, eyes = 'open', mouth = 'w') { p.anim = 'idle'; p.eyes = eyes; p.mouth = mouth; yield sec; }

  function* loosen(p, span, waking=false) {
    p.anim='stretch'; p.eyes='closed'; p.mouth='open';
    // 比例跟随发起动作的节拍。重新加载、被抱起或换动作时均不保留旧进度。
    if(!G.isle&&G.save?.settings.mode==='mini'&&!G.save.settings.reduceMotion&&PP.SPR.greets(p.d.species))
      p.loosen={at:p.t,span,waking};
    try {yield span;} finally {p.loosen=null;}
  }

  // 小动作：伸懒腰、打哈欠、挠痒、打喷嚏、张望 —— 让它看起来“在活着”
  function* fidget(p) {
    const r = Math.random();
    if (r < 0.18) {
      yield* loosen(p,1.4);
      p.anim = 'idle'; p.eyes = 'open'; p.mouth = 'w';
    } else if (r < 0.34) {
      yield* yawn(p);
    } else if (r < 0.46) {
      p.anim = 'groom'; p.eyes = 'closed'; yield U.rand(1.5, 3); p.anim = 'idle'; p.eyes = 'open';
    } else if (r < 0.52) {
      p.eyes = 'strain'; p.mouth = 'o'; yield 0.5; p.squash = 0.6; p.eyes = 'closed'; p.mouth = 'open';
      p.emote('sweat'); yield 0.4; p.eyes = 'open'; p.mouth = 'w';
      for (const o of G.pets) if (o !== p && !o.sleeping && Math.abs(o.x - p.x) < 300) { o.setExpr('wide', 'o', 0.8); o.facing = Math.sign(p.x - o.x) || 1; }
    } else if (r < 0.7) {
      p.facing = -p.facing; yield U.rand(0.8, 1.6); p.facing = -p.facing; yield U.rand(0.6, 1.2);
    } else if (r < 0.8) {
      p.anim = 'look_up'; yield U.rand(1, 2.5); p.anim = 'idle';
    } else {
      p.anim = 'idle'; p.eyes = 'sleepy'; yield U.rand(1, 2.5); p.eyes = 'open';
    }
  }

  function* yawn(p) {
    p.eyes = 'closed'; p.mouth = 'yawn'; yield 1.2; p.mouth = 'w'; p.eyes = 'sleepy'; yield 0.6; p.eyes = 'open';
    // 哈欠会传染
    for (const o of G.pets) {
      if (o === p || o.sleeping || o.held || Math.abs(o.x - p.x) > 260 * S() / 2) continue;
      if (Math.random() < 0.55) setTimeout(() => {
        if (o.sleeping || o.held) return;
        o.setExpr('closed', 'yawn', 1.2);
        PP.events.found('yawn');
      }, U.rand(900, 1800));
    }
  }
  A.yawn = function* () { yield* yawn(this); };

  A.idle = function* () {
    const p = this;
    p.anim = 'idle'; p.eyes = 'open'; p.mouth = 'w';
    const dur = U.rand(3, 9) * (0.6 + p.tr.lazy);
    let t = 0;
    while (t < dur) {
      const s = U.rand(1.5, 3.5); yield s; t += s;
      if (Math.random() < 0.45) yield* fidget(p);
      if (Math.random() < 0.06 && userHere()) PP.events.musing(p);
    }
  };

  A.wander = function* () {
    const p = this;
    const range = 120 + p.tr.curious * 380;
    yield p.goto(Math.random() < 0.3 ? U.rand(40, G.W - 40) : p.x + U.rand(-range, range));
    yield* sitFor(p, U.rand(1, 3));
    p.n.fun = Math.min(100, p.n.fun + 3);
    if (Math.random() < 0.3) yield* fidget(p);
  };

  A.explore = function* () {
    const p = this;
    const pois = G.items.filter((i) => !i.dead && !i.carriedBy);
    const tx = pois.length && Math.random() < 0.6 ? U.pick(pois).x + U.rand(-30, 30) : U.chance(0.3) ? U.pick([30, G.W - 30]) : U.rand(40, G.W - 40);
    yield p.goto(tx);
    p.anim = 'eat'; p.mouth = 'w'; p.eyes = 'open'; yield U.rand(1, 2); // 闻一闻
    p.anim = 'idle';
    if (Math.random() < 0.4) p.think(U.pick(['q', 'excl', 'dots']));
    p.n.fun = Math.min(100, p.n.fun + 6);
    yield U.rand(1, 2.5);
  };

  function bowlFor(type) { return PP.findItem(type); }

  function* askOwner(p, icon, key, until) {
    // 东西没了：去找主人要
    p.line(key);
    let t = 0;
    while (t < 25 && !until()) {
      if (userHere() && p.affLevel >= 1) {
        yield p.goto(G.mouse.x + U.rand(-20, 20));
        p.anim = 'idle'; p.look = [0, -1];
      }
      p.think(icon, 2.2);
      yield 2.5; t += 2.5;
      if (Math.random() < 0.25) p.line(key);
    }
  }

  // 饿了 / 渴了：先在身边转转等你喂（指着它点“喂”），等不到就自己出去找点吃的。
  // 以前是去找饭碗；现在不用你添碗，喂它就能吃饱。
  A.eat = function* () {
    const p = this;
    if (p.n.hunger > 60) return;
    if (p.d.species === 'hamster' && p.d.stash > 0) {
      p.say('幸好我有存粮！'); p.d.stash--; p.cheeks = true; yield 1;
      p.anim = 'eat'; p.mouth = 'chew'; yield 3; p.cheeks = false;
      p.n.hunger = Math.min(100, p.n.hunger + 35); p.anim = 'idle'; p.mouth = 'w';
      PP.events.found('stash'); p.log('偷偷吃了一颗藏起来的存粮。');
      return;
    }
    if (!p.d.wild && userHere()) yield* askOwner(p, 'bowl', 'hungry', () => p.n.hunger > 60);
    if (p.n.hunger > 60) return;
    // 自己找吃的
    yield p.goto(p.x + U.rand(-120, 120));
    p.anim = 'eat'; p.mouth = 'chew'; yield U.rand(3, 5);
    p.n.hunger = Math.min(100, p.n.hunger + 45); p.anim = 'idle'; p.mouth = 'w'; p.cooldown.ask = 120;
    p.count('ate');
  };

  A.drink = function* () {
    const p = this;
    if (p.n.thirst > 60) return;
    if (!p.d.wild && userHere()) yield* askOwner(p, 'drop', 'thirsty', () => p.n.thirst > 60);
    if (p.n.thirst > 60) return;
    p.anim = 'drink'; p.eyes = 'closed'; yield U.rand(2, 3.5);
    p.n.thirst = 100; p.anim = 'idle'; p.eyes = 'open'; p.cooldown.ask = 120;
    p.count('drank');
  };

  A.toilet = function* () {
    const p = this;
    p.n.bladder = 100; // 不再留“礼物”，也不用你打扫
    yield 0.1;
  };

  A.dirty = function* () { yield 0.1; };

  A.sleep = function* () {
    const p = this;
    // 花园鳗在沙里打盹，不能拖着沙窝去找床，也不能隔着屏幕和远处的伙伴贴贴。
    const rooted=!G.isle&&PP.motionOf?.(p.d.species)==='fixed';
    const buddy=!rooted&&G.pets.find(o=>o!==p&&o.sleeping&&p.relWith(o)>68);
    if(rooted){
      p.anim='lie';p.eyes='sleepy';
      if(!G.save?.settings?.reduceMotion){
        const start=p.t;
        p.hideFraction=1;
        try{
          yield ()=>{
            const u=U.clamp((p.t-start)/.73,0,1);
            p.hideFraction=1-.914*u*u*(3-2*u);
            return u===1;
          };
        }finally{p.hideFraction=null;}
      }
    }else{
      const bed=PP.findItem('bed');
      let tx;
      if (buddy) tx = buddy.x + (p.x < buddy.x ? -1 : 1) * 16 * S();
      else if (bed && G.pets.filter((o) => o.sleeping && Math.abs(o.x - bed.x) < 30 * S()).length < 2) {
        const n = G.pets.filter((o) => o.sleeping && Math.abs(o.x - bed.x) < 30 * S()).length;
        tx = bed.x + (n ? 12 * S() : -4 * S());
      } else tx = p.x + U.rand(-100, 100);
      yield p.goto(tx);
      if (Math.random() < 0.6) yield* yawn(p);
      // 原地转一圈再趴下
      p.facing = -p.facing; yield 0.35; p.facing = -p.facing; yield 0.35;
    }
    p.anim = 'lie'; p.eyes = 'sleepy'; yield U.rand(1.5, 3);
    p.anim = 'sleep'; p.eyes = 'closed'; p.mouth = 'w'; p.sleeping = true;
    if (buddy) { PP.hearts(p.x, p.y - 20 * S(), 2); PP.events.found('cuddle'); p.log(`和${buddy.name}挤在一起睡了一觉，很暖和。`); p.addRel(buddy, 3); }
    p.count('sleep');
    let t = 0, zz = 0;
    const napMax = U.rand(300, 1200);
    while (true) {
      yield 1; t += 1; zz += 1;
      if (zz > 2.4) { zz = 0; PP.fx({ x: p.x + p.facing * 6 * S(), y: p.y - 18 * S(), vx: 10, vy: -16, icon: 'zzz', life: 2.2, s: Math.max(1, S() - 1) }); }
      // 做梦：梦到今天发生的事
      if (Math.random() < 0.03 && p.d.memories.length) { { const m = U.pick(p.d.memories); p.think(m, 3, '做梦中…'); } if (G.hoverPet === p) PP.events.found('dream'); }
      if (Math.random() < 0.01) p.setExpr('closed', 'smile', 2);
      const sleepy = p.sleepiness();
      if (PP.sleepTime && PP.sleepTime()) { p.n.bladder = Math.max(p.n.bladder, 50); p.n.hunger = Math.max(p.n.hunger, 40); continue; } // 睡眠时间：一直睡
      if (p.n.energy >= 98 && (sleepy < 0.55 || t > 3600)) break;
      if (sleepy < 0.7 && t > napMax && p.n.energy > 60) break; // 白天的盹不会太长
      if (p.n.bladder < 15 || p.n.hunger < 12) break;
      if (t > 60 && p.n.energy > 70 && sleepy < 0.3 && Math.random() < 0.02) break;
    }
    p.sleeping = false;
    p.anim = 'lie'; p.eyes = 'sleepy'; yield 1.2;
    yield* loosen(p,1.5,true);
    p.anim = 'idle'; p.eyes = 'open'; p.mouth = 'w';
    const h = hour();
    if (userHere() && h >= 6 && h < 11 && !(PP.events.cd('morning_' + p.d.id) > 0)) { PP.events.setCd('morning_' + p.d.id, 6 * 3600); p.say(U.pick(PP.LINES.morning)); }
    p.log(`睡醒了，${t > 1800 ? '睡了好长一觉' : '小睡了一会儿'}。`, 'sleep');
  };

  A.play = function* () {
    const p = this;
    const sp = p.d.species, mo = PP.motionOf ? PP.motionOf(sp) : 'normal';
    const r = Math.random();
    if(!G.isle&&G.save?.settings?.reduceMotion){
      yield* tinyShow(p);
      p.n.fun=Math.min(100,p.n.fun+(mo==='normal'?28:24));p.count('played');return;
    }
    if (mo !== 'normal') {
      // 各有各的玩法：游的就游一圈，飞的飞一圈，大块头慢慢走，花园鳗原地摇
      if(mo==='fly'&&r<.6){
        p.flying=!!G.isle;
        try {
          for(let i=0;i<U.randi(1,3);i++){
            const x=U.rand(40,G.W-40);
            yield G.isle?p.goto(x,true):demonstrateMove(p,x-p.x,true);
            if(!G.isle){p.anim='idle';yield .31;}
          }
        }finally{p.flying=false;}
      }
      else if(mo==='swim'&&r<.6)for(let i=0;i<U.randi(2,3);i++)yield demonstrateMove(p,U.rand(-160,160));
      else if(mo==='heavy'&&r<.4){yield demonstrateMove(p,U.rand(-120,120));p.anim='idle';yield U.rand(1,2);}
      else yield* A.special.call(p);
      p.n.fun = Math.min(100, p.n.fun + 24); p.anim = 'idle'; p.eyes = 'open'; p.flying = false; p.count('played');
      return;
    }
    if (r < 0.3) {
      // 追自己的尾巴
      p.wag = 12;
      if(G.isle){
        for(let i=0;i<U.randi(5,9);i++){p.facing=-p.facing;p.anim='run';p.x+=p.facing*4;yield .18;}
        p.dizzy=Math.random()<.3?2:0;
      }else yield* turnPlay(p);
      p.anim='idle';p.eyes='happy';yield 1;
    } else if (r < 0.55) {
      // 撒欢跑
      for(let i=0;i<U.randi(2,4);i++){
        const x=U.rand(40,G.W-40);
        yield G.isle?p.goto(x,true):demonstrateMove(p,x-p.x,true);
        p.anim='crouch';yield .6;
      }
    } else if (r < 0.8) {
      yield* A.special.call(p);
    } else {
      // 扑落叶 / 扑空气
      p.anim = 'crouch'; yield U.rand(1, 2);
      yield* hopUp(p,520,'',160);
      p.eyes = 'happy'; yield 0.8;
    }
    p.n.fun = Math.min(100, p.n.fun + 28);
    p.anim = 'idle'; p.eyes = 'open'; p.wag = null;
    p.count('played');
  };

  // 物种特色动作
  A.special = function* () {
    const p=this,sp=p.d.species;
    if(!G.isle&&G.save?.settings?.reduceMotion){yield* tinyShow(p);return;}
    if (sp === 'cat') {
      if (Math.random() < 0.5) { p.anim = 'knead'; p.eyes = 'happy'; p.purr = 3; yield U.rand(3, 5); }
      else { p.anim = 'groom'; p.eyes = 'closed'; yield 3; p.anim = 'lie'; p.eyes = 'sleepy'; yield 3; }
    } else if (sp === 'dog') {
      if(G.isle)for(let i=0;i<6;i++){p.facing=-p.facing;p.anim='run';yield .15;}
      else yield* turnPlay(p);
      p.anim = 'idle'; p.mouth = 'tongue'; p.eyes = 'happy'; yield 1.2;
    } else if (sp === 'rabbit') {
      // binky：开心时原地起跳扭身
      for (let i = 0; i < U.randi(1, 3); i++) {
        yield* hopUp(p,560,'turn');yield .3;
      }
      p.eyes = 'happy'; yield 1;
    } else if (sp === 'hamster') {
      // 洗脸
      p.anim = 'groom'; p.eyes = 'closed'; yield 1.2; p.anim = 'knead'; yield 1.5; p.anim = 'groom'; yield 1.2;
    } else if (sp === 'penguin') {
      if(G.isle){
        p.anim='run';yield .6;
        p.transform=p.facing>0?'rotR':'rotL';p.eyes='happy';
        const tx=U.clamp(p.x+p.facing*U.rand(150,320),30,G.W-30);
        while(Math.abs(p.x-tx)>4){p.x+=Math.sign(tx-p.x)*220/60;yield 0;}
        p.transform=null;p.anim='idle';yield .6;
      }else{
        // 肚皮着地后按实际经过时间滑行。先找有空的一边，避免在边界原地跑步。
        const tx=showTarget(p,U.rand(150,320));
        p.anim='run';yield .32;
        p.anim='crouch';p.eyes='happy';yield .12;
        yield* glide(p,tx,Math.max(.82,Math.abs(tx-p.x)/(110*S())),true);
        p.anim='land';yield .15;
        p.anim='idle';yield .38;
      }
    } else if (sp === 'fox') {
      // 竖耳朵听 → 一头扎进“雪”里
      p.anim = 'idle'; p.ears = 'up'; p.look = [0, 1]; p.eyes = 'open';
      p.think('excl', 1.2); yield 1.5;
      p.anim = 'crouch'; yield 0.8;
      yield* hopUp(p,620,'dive',120);
      p.transform='buried';p.anim='idle';p.wag=10;
      if(G.isle)PP.puff(p.x,p.y,8);
      else p.pounceAt=p.t;
      try{
        const pause=U.rand(1.5,2.5);
        if(G.isle)yield pause;
        else{
          p.eyes='closed';yield .32;p.eyes='happy';yield .58;p.eyes='open';yield pause-1.26;
          const lift=p.t;
          yield ()=>{p.pounceLift=U.clamp((p.t-lift)/.36,0,1);return p.pounceLift===1;};
        }
      }
      finally{p.transform=null;p.pounceAt=null;p.pounceLift=0;p.wag=null;}
      p.squash=.6;p.eyes='happy';yield 1;
    } else if (sp === 'frog') {
      // 鼓腮呱呱叫
      p.eyes = 'closed'; p.mouth = 'o'; yield 0.4;
      for(let i=0;i<3;i++){
        p.jolt(1.5,0);say1(p,'呱',22,.8);
        if(G.isle)yield .45;
        else {
          p.anim='idle';p.mouth='open';p.eyes=i===1?'happy':'open';yield .22;
          p.anim='crouch';p.mouth='w';yield .23;
        }
      }
      p.mouth = 'w'; p.eyes = 'open';
    } else if (sp === 'chick') {
      // 扑腾翅膀小跳
      p.anim = 'dance'; p.eyes = 'happy'; yield 1.2;
      yield* hopUp(p,380);
      p.say('叽叽！', 1.2); yield 0.6;
    } else if (sp === 'duck') {
      p.mouth = 'open'; p.eyes = 'closed';
      for(let i=0;i<3;i++){
        p.jolt(-1.5,0);say1(p,'嘎',26,.8);
        if(G.isle)yield .4;
        else {
          p.anim='dance';p.eyes=i===1?'happy':'open';p.mouth='open';yield .19;
          p.anim='idle';p.mouth='w';yield .21;
        }
      }
      p.mouth = 'w'; p.eyes = 'happy'; yield 0.8;
    } else if (sp === 'pig') {
      // 满足地打个滚
      p.anim='lie';p.eyes='happy';yield .6;p.mouth='smile';
      yield* backRoll(p,1.6);
      p.anim='idle';yield .4;
    } else if (sp === 'capybara') {
      p.anim = 'lie'; p.eyes = 'closed'; yield U.rand(3, 6);
      if (!p.hat && Math.random() < 0.5) { p.hat = 'yuzu'; p.say('…（头上有柚子）', 2); }
    } else if (sp === 'hedgehog') {
      const r = Math.random();
      if (r < 0.4) {
        // 缩成刺球，咕噜咕噜往前滚一小段，停下来晕乎乎，再抖一抖展开
        p.anim = 'curl'; yield 0.5; p.anim = 'roll';
        const tx=showTarget(p,U.rand(30,70)*S());
        if(G.isle){
          const x0=p.x;
          for(let k=1;k<=24;k++){p.x=x0+(tx-x0)*k/24;yield .035;}
        }else yield* glide(p,tx,.84);
        p.anim = 'curl'; yield 0.4; p.anim = 'idle'; p.eyes = 'dizzy'; yield 0.9; p.eyes = 'wide'; p.jolt(-2, 0); yield 0.3; p.eyes = 'happy'; yield 0.8;
      } else if (r < 0.7) {
        // 低头嗅嗅、扒拉扒拉，找到一只小虫
        p.anim = 'eat'; yield 1.3; p.anim = 'idle'; p.eyes = 'happy'; p.say(U.pick(['（找到一只小虫）', '嗅嗅…有好吃的', '（叼起一片叶子）']), 1.6); yield 1;
      } else {
        // 抖抖刺：刺一下子竖起来又落下去
        p.eyes = 'wide'; for (let i = 0; i < 3; i++) { p.jolt(i % 2 ? -2 : 2, 0); yield 0.15; } p.eyes = 'happy'; p.say('沙沙', 1); yield 0.9;
      }
    } else if (sp === 'dragon') {
      p.mouth = 'open'; p.eyes = 'closed'; yield 0.6;
      for (let i = 0; i < 8; i++) PP.fx({ kind: 'dot', x: p.x + p.facing * 10 * S(), y: p.headPos[1] + 6 * S(), vx: p.facing * U.rand(60, 140), vy: U.rand(-30, 10), life: 0.6, col: U.pick(['#ff9a3a', '#ffcf33', '#ff5a3a']), size: S() * 2 });
      yield 0.8; p.mouth = 'smile'; p.eyes = 'happy'; yield 1;
    }
    else yield* specialMore(p, sp);
    p.anim = 'idle'; p.eyes = 'open'; p.mouth = 'w'; p.transform = null; p.flying = false;
  };
  // 选择减少动效时，仅用原来的小表情回应。工作模式仍能看见完整动作。
  function* tinyShow(p) {
    p.anim='idle';p.eyes='happy';p.mouth='smile';yield .54;
    p.eyes='open';p.mouth='w';yield .28;
  }
  function* turnPlay(p) {
    const face=p.facing;
    try {
      p.anim='crouch';yield .13;
      for(const d of [-1,1]){
        p.facing=face*d;p.anim='run';p.jolt(-.53,p.facing*.86);yield .22;
        p.anim='land';yield .13;
      }
    }finally{p.facing=face;}
  }
  function demonstrateMove(p,offset,run=false){
    if(G.isle)return p.goto(p.x+offset,run);
    p.facing=Math.sign(offset)||p.facing;
    // 单次玩耍的移动距离跟随物种步速，慢游的海龟也能在同一轮里到达并返回。
    const reach=p.action==='play'?Math.max(9,(run?p.sp.run:p.sp.speed)*S()*.60*(p.calm?.7:1)):Infinity;
    const goal=showTarget(p,Math.min(reach,Math.abs(offset)));
    return p.goto(goal,run);
  }
  // 快速滑行和抛物线也要遵守散步的区域。已经在外缘的起点不硬拽回来。
  function showTarget(p,distance) {
    if(G.isle)return U.clamp(p.x+p.facing*distance,30,G.W-30);
    const zone=G.save?.settings?.mode==='mini'?PP.miniZone?.():PP.scene?.vzone?.();
    const pad=Math.min(G.W*.5,Math.max(20,18*S()));
    const lo=Math.min(p.x,Math.max(pad,zone?.[0]??pad));
    const hi=Math.max(p.x,Math.min(G.W-pad,zone?.[1]??G.W-pad));
    const space=p.facing>0?hi-p.x:p.x-lo,reverse=hi-lo-space;
    if(space<Math.min(distance,18*S())&&reverse>space)p.facing=-p.facing;
    return U.clamp(p.x+p.facing*distance,lo,hi);
  }
  function* glide(p,target,duration,belly=false){
    const x=p.x,at=p.t;
    try {
      if(belly){p.anim='slide';p.leanTurn=0;}
      yield ()=>{
        const u=Math.min(1,(p.t-at)/duration);
        if(belly){
          const v=Math.min(1,u*duration/.20,(1-u)*duration/.23);
          p.leanTurn=p.facing*v*v*(3-2*v);
        }
        p.x=x+(target-x)*u*u*(3-2*u);
        return u>=1;
      };
    }finally{
      if(belly){p.anim='idle';p.leanTurn=null;}
    }
  }
  function* backRoll(p,duration) {
    const t=p.t,side=p.facing,prior=p.anim;
    if(G.isle){p.transform='flipV';try{yield duration;}finally{p.transform=null;}return;}
    // 这是从侧卧翻到背上的动作。先压低肩，前后脚依次举起，再用靠近地面的脚撑起。
    p.anim='lie';p.leanTurn=0;
    try{
      yield ()=>{
        const age=p.t-t;
        const u=U.clamp(Math.min(age,duration-age)/(p.d.species==='pig'?.35:.47),0,1);
        p.leanTurn=2*side*u*u*(3-2*u);
        return age>=duration;
      };
    }finally{p.anim=prior;p.leanTurn=null;}
  }
  A.backRoll=backRoll;
  // 升空期间生成器暂停。转体和扑雪随同一段飞行修正，禁止在动作之外另开定时器。
  function* hopUp(p,speed,pose='',lateral=0,lift=1) {
    const available=p.y-Math.max(35,p._stamp?.extent?.top||0)*S();
    const time=G.isle?speed:Math.min(speed,Math.sqrt(4000*Math.max(0,available)/lift));
    if(time<95){p.anim='crouch';yield .19;p.anim='idle';return;}
    // 贴水翻身要更低，但仍留足翻过一整圈的时间。起速和重力按同一比例收小。
    const to=lateral?showTarget(p,lateral*time*.001):p.x,v=time*lift;
    p.airborne=true;p.vy=-v;p.vx=G.isle?p.facing*lateral:(to-p.x)*1000/time;p.fallFrom=p.y;
    p.talentJump={pose,v,from:p.x,to,lift};
    try { yield ()=>!p.airborne; }
    finally { p.talentJump=null;p.transform=null; }
  }
  A.talentJump=hopUp;
  function say1(p,text,h=26,life=.9){
    if(G.save?.settings?.quiet||PP.F?.hushed?.()||(!G.isle&&G.user?.typing)||p.bubble?.kind==='remind')return;
    PP.fx({kind:'text',talentLabel:true,text,x:p.x+p.facing*12,y:p.y-h*S(),vy:-20,life,style:{size:11,shadow:false}});
  }
  // 桌面近景的三拍小动作。第 2 格才接触，回程短一点，再蓄力。
  function* pawTrick(p,anim) {
    p.anim=anim; p.eyes='open'; p.mouth='w';
    try {
      for (let i=0;i<3;i++) {
        p.pawStep=0; yield .22;
        p.pawStep=1; yield .09;
        p.pawStep=2; yield .12;
        p.pawStep=1; yield .09;
      }
      p.pawStep=0; p.eyes='happy'; p.mouth='smile'; yield .68;
    } finally {
      p.pawStep=0; p.anim='idle'; p.eyes='open'; p.mouth='w';
    }
  }
  function* specialMore(p, sp) {
    if (!G.isle && (sp==='seal'||sp==='otter')) {
      yield* pawTrick(p,sp==='seal'?'clap':'shell');
      return;
    }
    if (!G.isle && sp==='crab') {
      p.anim='dance'; yield 1.35; p.anim='idle'; p.eyes='happy'; yield .5;
      return;
    }
    switch (sp) {
      case 'arctichare':
        for(let i=0;i<U.randi(1,3);i++){yield* hopUp(p,520,'turn');yield .3;}
        p.eyes='happy';yield 1;break;
      case 'arcticfox': case 'fennec':
        p.ears='up';p.think('excl',1);yield 1.2;p.anim='crouch';yield .6;
        yield* hopUp(p,560,'',110);p.squash=.6;p.eyes='happy';yield .8;break;
      case 'lion': p.mouth = 'open'; p.eyes = 'closed'; say1(p, '吼——'); p.jolt(2, 0); yield 1.2; p.mouth = 'w'; p.anim = 'lie'; p.eyes = 'sleepy'; yield U.rand(2, 4); break;
      case 'tiger':
        p.anim='crouch';p.eyes='open';yield 1.4;
        yield* hopUp(p,380,'',220);p.eyes='happy';yield .8;break;
      case 'snowleopard': p.anim = 'lie'; p.eyes = 'sleepy'; yield U.rand(2, 4); break;
      case 'polarbear': case 'brownbear':
        p.anim='lie';yield .4;p.eyes='happy';
        yield* backRoll(p,1.4);
        p.anim='idle';
        if(sp==='brownbear'){p.jolt(0,-3);say1(p,'（蹭痒痒）');yield 1;}
        break;
      case 'zebra': for (let i = 0; i < 2; i++) { p.facing = -p.facing; p.jolt(-2, 0); yield 0.3; } break;
      case 'antelope': for (let i = 0; i < 3; i++) { yield* hopUp(p, 600); yield 0.15; } break;
      case 'deer': p.ears = 'up'; p.think('excl', 1); yield 1; yield demonstrateMove(p,-p.facing*U.rand(60,120),true); break;
      case 'hippo': {
        if(G.isle){p.mouth='yawn';p.eyes='closed';yield 2.2;p.mouth='w';break;}
        const start=p.t;
        try{
          yield ()=>{
            const u=p.talentBeat=U.clamp((p.t-start)/2.2,0,1);
            p.eyes=u<.14||u>.87?'sleepy':'closed';p.mouth=u<.12||u>.86?'w':'yawn';
            return u===1;
          };
        }finally{p.talentBeat=null;p.mouth='w';}
        break;
      }
      case 'cow': case 'sheep': {
        const calf=sp==='cow';
        if(!G.isle){p.anim='crouch';yield .18;p.anim='idle';p.eyes='open';p.jolt(-.72,.67*p.facing);}
        say1(p,calf?'哞～':'咩～');
        if(G.isle){if(calf)p.mouth='chew';yield calf?2.4:1;}
        else {
          p.mouth=calf?'chew':'open';yield calf?.61:.33;
          p.eyes='happy';p.mouth=calf?'chew':'o';yield calf?.44:.16;
          p.anim='idle';p.eyes='open';p.mouth='w';yield calf?1.17:.33;
        }
        break;
      }
      case 'yak': {
        if(G.isle){for(let i=0;i<4;i++){p.jolt(i%2?2:-2,0);yield .12;}break;}
        // 鼻尖领动，头顶、肩线和腹下长毛沿体长晚半拍，最后耳朵回正。
        const start=p.t;
        try{
          yield ()=>{
            const u=p.talentBeat=U.clamp((p.t-start)/1.12,0,1);
            p.eyes=u>.26&&u<.66?'closed':u>.66&&u<.93?'happy':'open';
            return u===1;
          };
        }finally{p.talentBeat=null;}
        break;
      }
      case 'alpaca': p.mouth = 'o'; yield 0.4; PP.fx({ kind: 'dot', x: p.x + p.facing * 10 * S(), y: p.headPos[1] + 6 * S(), vx: p.facing * 160, vy: -40, life: 0.5, col: '#e6f6ff', size: S() * 2 }); p.mouth = 'w'; p.eyes = 'happy'; yield 0.8; break;
      case 'camel':
        p.mouth='chew';p.eyes='sleepy';
        if(G.isle)yield U.rand(3,5);
        else{
          const at=p.t;
          p.anim='idle';
          try{
            yield ()=>{
              const s=p.t-at,phase=s<1.51?s-.32:s-1.51;
              p.talentBeat=U.clamp(s/2.97,0,1);
              p.eyes=phase<0?'sleepy':phase<.14?'closed':phase<.33||s>2.80||s>1.33&&s<1.51?'sleepy':'open';
              return s>=2.97;
            };
          }finally{p.talentBeat=null;}
        }
        p.mouth='w';break;
      case 'monkey':
        yield* hopUp(p,640,'flip');
        if(G.isle){p.transform='flipV';yield .2;p.transform=null;}
        p.eyes='happy';say1(p,'吱吱！');yield .8;break;
      case 'parrot': case 'seagull': case 'albatross':
        // 只给原地展翅记起点。才艺、双击或被抱起都会经过生成器的 return。
        p.wingAt=p.t;
        p.flying=!G.save?.settings?.reduceMotion;
        try { yield 1.2; }
        finally { p.flying=false; p.wingAt=null; }
        if (sp === 'parrot') { const o = G.pets.find((q) => q !== p && q.sp && q.sp.lines); p.say(o ? `（学${o.sp.name}）${U.pick(o.sp.lines.idle || ['你好'])}` : '你好你好！', 2); } else say1(p, sp === 'seagull' ? '嘎！' : '嘎——');
        yield 1; break;
      case 'meerkat': case 'marmot':
        p.anim='idle';p.eyes='open';
        for(let i=0;i<3;i++){p.facing=-p.facing;yield .6;}
        if(sp==='marmot')say1(p,'啾——！');
        p.think('excl',1);
        if(G.isle)yield 1;
        else{
          p.jolt(-.74,0);p.mouth=sp==='marmot'?'o':'w';yield .44;
          p.eyes='happy';p.mouth='w';yield .28;p.eyes='open';yield .28;
        }
        break;
      case 'seal': for (let i = 0; i < 3; i++) { p.jolt(0, -2); say1(p, '啪'); yield 0.3; } p.eyes = 'happy'; yield 0.6; break;
      case 'otter': p.anim = 'lie'; p.transform = 'flipV'; yield 0.4; for (let i = 0; i < 3; i++) { say1(p, '咚'); p.jolt(0, -1); yield 0.4; } p.transform = null; p.eyes = 'happy'; yield 0.6; break;
      case 'porcupine': p.anim = 'curl'; say1(p, '沙沙'); yield 1.2; p.anim = 'idle'; break;
      case 'bat':
        // 从起身到折翼沿用飞行步态，别在第一次起步前整帧张开。
        p.flying=!!G.isle;
        try {
          for(let i=0;i<2;i++){
            yield demonstrateMove(p,U.rand(-80,80),true);
            if(!G.isle&&!i){p.anim='idle';yield .32;}
          }
        }
        finally{p.flying=false;}
        break;
      case 'gardeneel': {
        p.anim='lie';p.eyes='closed';
        const pause=U.rand(1.5,3);
        if(G.isle)yield pause;
        else {
          p.hideFraction=1;
          const start=p.t;
          try{
            yield ()=>{
              const age=p.t-start;
              const peek=U.clamp((age-pause+.81)/.81,0,1);
              if(peek>.29)p.eyes='open';
              p.hideFraction=Math.max(0,1-age/.21)**2+peek*peek*(3-2*peek);
              return age>=pause;
            };
          }finally{p.hideFraction=null;}
        }
        p.anim='idle';p.eyes='open';yield 1;break;
      }
      case 'shark': for (let i = 0; i < 2; i++) { yield demonstrateMove(p,p.facing*(G.isle?90:Math.min(90,p.sp.speed*S()*.79))); p.facing = -p.facing; } break;
      case 'turtle': p.anim = 'lie'; p.eyes = 'sleepy'; yield U.rand(2, 4); break;
      case 'octopus': p.squash = 0.6; yield 0.4; yield demonstrateMove(p,U.rand(-90,90),true); break;
      case 'crab': for (let i = 0; i < 3; i++) { p.x += p.facing * 6; p.jolt(0, -1); yield 0.2; } break;
      default: p.anim = 'groom'; p.eyes = 'closed'; yield 1.5;
    }
  }

  // 跟鼠标玩：盯 → 压低身子扭屁股 → 扑！
  A.cursor_play = function* () {
    const p = this;
    let t = 0, bored = 0;
    p.line('playAsk');
    while (t < U.rand(10, 18)) {
      const M = G.mouse;
      if (!M.onScreen) break;
      const near = Math.abs(M.x - p.x) < 140;
      const low = M.y > G.ground - 160;
      if (!near) { yield p.goto(M.x - Math.sign(M.x - p.x) * 40, Math.abs(M.x - p.x) > 250); t += 0.5; continue; }
      p.facing = Math.sign(M.x - p.x) || p.facing;
      if (low && Date.now() - M.lastMove > 400) {
        p.anim = 'crouch'; p.eyes = 'open'; yield U.rand(0.8, 1.6);
        if (Date.now() - M.lastMove > 300) {
          p.airborne = true; p.vy = -Math.min(900, 260 + (G.ground - M.y) * 4.2); p.vx = (M.x - p.x) * 2.2; p.fallFrom = p.y;
          yield () => !p.airborne;
          if (Math.abs(M.x - p.x) < 30 && Math.abs(M.y - (p.y - 20 * S())) < 40) { p.eyes = 'happy'; p.emote('star'); p.n.fun += 8; p.addAff(0.3); }
          t += 1.5;
        }
      } else {
        p.anim = 'idle'; yield 0.4; t += 0.4;
        bored += Date.now() - M.lastMove > 3000 ? 0.4 : 0;
        if (bored > 6) { p.say(U.pick(['不陪我玩吗…', '哼', '…'])); break; }
      }
    }
    p.n.fun = Math.min(100, p.n.fun + 25); p.n.social = Math.min(100, p.n.social + 12);
    p.anim = 'idle'; p.eyes = 'open';
    p.count('playedYou'); p.remember('cursor');
  };

  // 想你了：跑到鼠标下面，抬头看着你
  A.seek_user = function* () {
    const p = this;
    yield p.goto(G.mouse.x + U.rand(-30, 30), p.tr.clingy > 0.7);
    p.anim = 'idle'; p.look = [0, -1];
    if (Math.random() < 0.5) p.think('heart'); else p.line(p.n.social < 30 ? 'lonely' : 'greet');
    let t = 0;
    const start = p.d.stats.pets;
    while (t < 14) {
      yield 0.5; t += 0.5;
      if (p.d.stats.pets > start) break;
      if (Math.abs(G.mouse.x - p.x) > 160 && userHere()) yield p.goto(G.mouse.x, false);
    }
    if (p.d.stats.pets > start) { p.eyes = 'happy'; p.say(U.pick(['嘿嘿', '就是想你了', '♪'])); yield 2; }
    else { p.setExpr('sad', 'w', 2); p.n.social += 4; yield 2; }
    p.n.social = Math.min(100, p.n.social + 10);
    p.eyes = 'open';
  };

  // 同伴到达前，受邀者可能已经去看摆件、进门、陪打或赴岸，不能中止它的新动作。
  const together=new Set(['idle','wander','cornerWalk','trail','alone','explore','greet','seek_user','lookUp','groom','social']);
  function canInvite(o) {
    if(o.held||o.airborne||o.sleeping||o.partner||o.n.battery<=25||o.doorBusy?.()||o.petting>0||o.carry||
       o.inDoor||o.inDen||o.peek||o.edgePeek||o.transit||o.outing||o.isleHide||PP.fpOwns?.(o))return false;
    if(G.isle)return !['eat','drink','toilet','treat','landing','isleUse'].includes(o.action);
    return !o.action||together.has(o.action);
  }
  A.social = function* () {
    const p = this;
    const cands = G.pets.filter(o=>o!==p&&canInvite(o));
    if (!cands.length) return;
    const o = U.weighted(cands.map((c) => [c, p.relWith(c) + 10]));
    yield p.goto(o.x + (p.x < o.x ? -1 : 1) * 22 * S());
    if(!G.pets.includes(o)||!canInvite(o))return;
    // 把对方拉进来
    o.interrupt(); o.partner = p; p.partner = o;
    o.action = 'with'; o.gen = (function* () { yield () => !o.partner; })(); o.step();
    p.facing = Math.sign(o.x - p.x) || 1; o.facing = -p.facing; o.anim = 'idle'; p.anim = 'idle';
    const rel = p.relWith(o);
    // 先闻闻
    p.anim = 'eat'; o.anim = 'eat'; yield 1.2; p.anim = 'idle'; o.anim = 'idle';
    const r = Math.random();
    if (rel < 25 && Math.random() < 0.5) {
      o.setExpr('angry', 'frown', 1.5); o.emote('anger'); p.setExpr('wide', 'o', 1.2);
      p.addRel(o, -1); yield 1.5;
      p.anim = 'run'; yield p.goto(p.x - p.facing * 120, true);
      p.log(`想找${o.name}玩，结果被凶了。`);
    } else if (r < 0.4) {
      // 聊天（聊吃的、聊天气、聊你）
      const topics = ['note', 'q', 'excl', 'heart', 'fish', 'cursor', 'sun', 'moon', 'ball', 'star', 'cloud'];
      for (let i = 0; i < U.randi(2, 4); i++) {
        const s = i % 2 ? o : p;
        s.think(U.pick(topics), 1.6, '聊天'); s.mouth = 'open'; yield 0.5; s.mouth = 'w'; yield 1.2;
      }
      if (Math.random() < 0.5) { p.eyes = 'happy'; o.eyes = 'happy'; yield 1; }
      p.log(`和${o.name}聊了一会儿天。`);
    } else if (r < 0.7 && p.n.energy > 30 && o.n.energy > 30) {
      // 追逐游戏
      p.say(U.pick(PP.LINES.friend), 1.6); yield 0.8;
      for (let i = 0; i < U.randi(2, 4); i++) {
        const runner = i % 2 ? p : o, chaser = i % 2 ? o : p;
        const tx = U.rand(40, G.W - 40);
        runner.target = tx; runner.running = true; chaser.target = U.clamp(tx - Math.sign(tx - runner.x) * 30, 20, G.W - 20); chaser.running = true;
        yield () => runner.target == null && chaser.target == null;
        yield 0.4;
      }
      p.eyes = 'happy'; o.eyes = 'happy'; p.mouth = 'open'; o.mouth = 'open'; yield 1.2;
      p.n.fun += 20; o.n.fun += 20;
      p.log(`和${o.name}玩了追逐游戏！`); p.remember('friend');
    } else {
      // 互相蹭蹭 / 舔毛
      p.blush = true; o.blush = true; p.eyes = 'happy'; o.eyes = 'closed';
      p.anim = 'groom'; yield 2.5;
      PP.hearts((p.x + o.x) / 2, p.headPos[1] - 10, 2);
      p.addRel(o, 2);
      p.log(`帮${o.name}舔了舔毛。`);
    }
    p.addRel(o, 3); o.addRel(p, 3);
    p.n.social = Math.min(100, p.n.social + 35); o.n.social = Math.min(100, o.n.social + 30);
    p.count('social');
    p.eyes = 'open'; o.eyes = 'open'; p.mouth = 'w'; o.mouth = 'w'; p.blush = false; o.blush = false; p.anim = 'idle';
    o.partner = null; p.partner = null;
  };

  // 独处：走到角落背对大家，充一会儿电
  A.alone = function* () {
    const p = this;
    const others = G.pets.filter((o) => o !== p);
    let tx;
    if (others.length) {
      const avg = others.reduce((s, o) => s + o.x, 0) / others.length;
      tx = avg > G.W / 2 ? U.rand(30, G.W * 0.2) : U.rand(G.W * 0.8, G.W - 30);
    } else tx = U.pick([U.rand(30, 120), U.rand(G.W - 120, G.W - 30)]);
    yield p.goto(tx);
    p.facing = tx < G.W / 2 ? -1 : 1;
    p.anim = U.chance(0.5) ? 'lie' : 'idle'; p.eyes = 'sleepy';
    if (Math.random() < 0.5) p.line('alone'); else p.think(U.pick(['dots', 'cloud', 'music']));
    const dur = U.rand(20, 45);
    let t = 0;
    while (t < dur) {
      yield 2; t += 2;
      p.facing = tx < G.W / 2 ? -1 : 1;
      if (Math.random() < 0.08) p.think(U.pick(['dots', 'music', 'cloud', 'star']));
      if (p.n.battery > 90 && p.sulk <= 0) break;
    }
    p.n.battery = Math.min(100, p.n.battery + 30);
    p.anim = 'idle'; p.eyes = 'open';
    p.count('alone');
  };

  A.groom = function* () {
    const p = this;
    p.anim = 'groom'; p.eyes = 'closed'; yield U.rand(2, 4);
    p.anim = 'idle'; p.eyes = 'happy'; yield 0.6; p.eyes = 'open';
  };

  A.bug = function* () {
    const p = this;
    let t = 0;
    if (p.d.species === 'frog' || p.d.species === 'chick') {
      // 青蛙：蹲着不动，等蝴蝶飞近了“啪”地伸舌头
      while (G.ambient.bug && t < 16) {
        const b = G.ambient.bug;
        if (Math.abs(b.x - p.x) > 140) { yield p.goto(b.x - Math.sign(b.x - p.x) * 90); t += 0.5; continue; }
        p.facing = Math.sign(b.x - p.x) || p.facing; p.anim = 'crouch'; p.eyes = 'wide';
        yield 0.5; t += 0.5;
        if (G.ambient.bug && Math.hypot(b.x - p.x, b.y - (p.y - 14 * S())) < 170) {
          if (p.d.species === 'frog') { p.tongue = { x: b.x, y: b.y, t: 0.3, max: 0.3 }; p.mouth = 'open'; }
          else { p.airborne = true; p.vy = -420; p.vx = (b.x - p.x) * 1.5; p.fallFrom = p.y; }
          yield 0.3;
          if (Math.random() < 0.55) { G.ambient.bug = null; p.mouth = 'chew'; p.eyes = 'happy'; p.say(U.pick(['呱！', '抓到了！', '（嚼嚼）']), 1.6); p.n.hunger = Math.min(100, p.n.hunger + 8); yield 1.5; break; }
          else { b.flee = true; b.leaving = true; p.mouth = 'w'; p.setExpr('sad', 'w', 1); yield 1; break; }
        }
      }
      p.anim = 'idle'; p.mouth = 'w'; p.eyes = 'open'; p.n.fun = Math.min(100, p.n.fun + 18);
      p.log('盯着一只蝴蝶看了好久。');
      return;
    }
    while (G.ambient.bug && t < 14) {
      const b = G.ambient.bug;
      yield p.goto(b.x, Math.abs(b.x - p.x) > 120); t += 0.4;
      if (!G.ambient.bug) break;
      if (Math.abs(b.x - p.x) < 40) {
        p.anim = 'crouch'; yield 0.7; t += 0.7;
        p.airborne = true; p.vy = -Math.min(900, 300 + (G.ground - b.y) * 3.5); p.vx = (b.x - p.x) * 2; p.fallFrom = p.y;
        yield () => !p.airborne; t += 1;
        if (G.ambient.bug && Math.random() < 0.3) { G.ambient.bug.flee = true; G.ambient.bug.leaving = true; p.say(U.pick(['差一点！', '飞走了…', '下次一定'])); break; }
      }
    }
    p.n.fun = Math.min(100, p.n.fun + 20);
    p.anim = 'idle';
    p.remember('butterfly');
    p.log('追了一只蝴蝶，没追上。');
  };

  A.ball = function* () {
    const p = this;
    const ball = PP.findItem('ball');
    if (!ball) return;
    p.cooldown.ball = U.rand(90, 240);
    if (p.d.species === 'dog' || (p.tr.clingy > 0.6 && Math.random() < 0.4)) {
      // 捡球：叼回来给主人
      yield p.goto(ball.x, true);
      yield () => Math.abs(ball.vx) < 30 || true;
      if (ball.dead || ball.carriedBy) return;
      p.carry = ball; ball.carriedBy = p; p.eyes = 'happy';
      const tx = G.mouse.onScreen ? G.mouse.x : G.W / 2;
      yield p.goto(tx, true);
      p.carry = null; ball.carriedBy = null; ball.vx = 0; ball.vy = 0; ball.y = G.ground;
      p.anim = 'idle'; p.look = [0, -1]; p.mouth = 'tongue'; p.wag = 10;
      p.d.stats.fetch++; p.count('fetch');
      if (p.d.stats.fetch >= 3) PP.events.found('fetch');
      p.think('ball', 2); yield 3;
      p.n.fun = Math.min(100, p.n.fun + 25);
    } else {
      // 拍球玩
      for (let i = 0; i < U.randi(2, 4); i++) {
        yield p.goto(ball.x - p.facing * 10, true);
        if (ball.carriedBy) return;
        p.anim = 'crouch'; yield 0.4;
        ball.vx = p.facing * U.rand(180, 380); ball.vy = -U.rand(100, 300); ball.y -= 1;
        p.anim = 'idle'; yield 0.6;
      }
      p.n.fun = Math.min(100, p.n.fun + 22);
    }
    p.wag = null; p.mouth = 'w'; p.eyes = 'open';
    p.remember('ball');
  };

  A.treat = function* () {
    const p = this;
    const it = PP.findItem('treat', (i) => !i.carriedBy);
    if (!it) return;
    yield p.goto(it.x, true);
    if (it.dead || it.carriedBy) return;
    p.anim = 'eat'; p.mouth = 'chew'; p.eyes = 'closed';
    it.carriedBy = p; yield 2;
    it.dead = true;
    const fav = it.data.sprite === p.sp.fav;
    p.n.hunger = Math.min(100, p.n.hunger + 20);
    p.anim = 'idle';
    if (fav) {
      p.eyes = 'heart'; p.say(U.pick(PP.LINES.fav)); PP.hearts(p.x, p.headPos[1] - 20, 3);
      p.addAff(3); p.n.fun = Math.min(100, p.n.fun + 25);
      p.log(`主人给了我${p.sp.favName}，是我最爱吃的！`);
      if (p.d.species === 'rabbit' || p.d.species === 'dog') { yield 1; yield* A.special.call(p); }
    } else {
      p.eyes = 'happy'; p.addAff(1.2); p.n.fun = Math.min(100, p.n.fun + 10);
      p.log('吃到了零食。');
    }
    p.count('treat'); p.remember(p.sp.favIcon);
    yield 1.5; p.eyes = 'open'; p.mouth = 'w';
  };

  A.holiday_food = function* () {
    const p = this;
    const it = PP.findItem('holiday');
    if (!it) return;
    yield p.goto(it.x, true);
    if (it.dead) return;
    p.anim = 'eat'; p.mouth = 'chew'; p.eyes = 'closed'; yield 2.5;
    it.data.bites = (it.data.bites || 0) + 1;
    if (it.data.bites >= 3) it.dead = true;
    p.anim = 'idle'; p.eyes = 'happy'; p.n.hunger = Math.min(100, p.n.hunger + 25);
    const hol = PP.holiday();
    if (hol) { p.say(hol.line); p.log(`今天是${hol.name}，吃到了节日的食物！`); }
    yield 1.5; p.eyes = 'open'; p.mouth = 'w';
  };

  // 送礼物：去屏幕边找东西 → 叼回来放在你的鼠标下面
  A.gift = function* () {
    const p = this;
    p.cooldown.gift = U.rand(2400, 5400);
    const edge = p.x < G.W / 2 ? 24 : G.W - 24;
    yield p.goto(edge);
    p.anim = 'eat'; yield 1.5; p.anim = 'idle';
    p.think('excl', 1.2); yield 1.2;
    const g = PP.events.rollGift(p);
    const it = PP.addItem({ type: 'gift', x: p.x, data: { gift: g, from: p.d.id } });
    p.carry = it; it.carriedBy = p;
    p.eyes = 'happy';
    yield p.goto(G.mouse.onScreen ? G.mouse.x : G.W / 2);
    p.carry = null; it.carriedBy = null; it.y = G.ground;
    p.anim = 'idle'; p.look = [0, -1];
    p.line('gift');
    PP.events.found('gift');
    p.log(`找到了${PP.GIFTS[g].name}，送给主人了。`, 'gift');
    yield 3;
    p.eyes = 'open';
  };

  A.stash = function* () {
    const p = this;
    const bowl = PP.findItem('food');
    if (!bowl) return;
    yield p.goto(bowl.x);
    p.anim = 'eat'; p.mouth = 'chew'; yield 2;
    p.cheeks = true; bowl.level = Math.max(0, bowl.level - 0.08);
    p.anim = 'idle'; p.mouth = 'w'; p.eyes = 'happy'; yield 0.6;
    const spot = p.d.stashX || (p.d.stashX = U.pick([U.rand(20, 80), U.rand(G.W - 80, G.W - 20)]));
    yield p.goto(spot);
    p.anim = 'groom'; p.eyes = 'closed'; yield 1.5;
    p.cheeks = false; p.d.stash++; p.cooldown.stash = 900;
    p.anim = 'idle'; p.eyes = 'happy'; p.think('seed', 1.6); yield 1.2;
    p.eyes = 'open';
    p.log('偷偷往秘密基地里藏了一点粮食。');
  };

  A.knock = function* () {
    const p = this;
    const cup = PP.findItem('cup', (c) => !c.data.pushed);
    if (!cup) return;
    const side = cup.x < G.W / 2 ? 1 : -1; // 从里侧往外推
    yield p.goto(cup.x + side * 18 * S());
    p.facing = -side;
    p.anim = 'idle'; p.look = [-side, 0];
    yield 1.2;
    // 盯着你，然后……
    if (G.mouse.onScreen) { p.look = [Math.sign(G.mouse.x - p.x), -1]; yield 1.2; }
    p.anim = 'groom'; yield 0.4;
    cup.data.pushed = true; cup.vx = -side * 260; cup.vy = -60; cup.y -= 1;
    p.anim = 'idle'; p.eyes = 'happy'; p.mouth = 'w';
    yield 1.4;
    p.say(U.pick(['（无辜）', '不是我', '…喵？']));
    PP.events.found('knock_off');
    p.log('把主人的杯子推下去了。（嘿嘿）');
    yield 2; p.eyes = 'open';
  };

  // —— 落地 ——
  A.land = function* () { const p = this; p.anim = 'land'; yield 0.18; p.anim = 'idle'; };
  A.perfectLanding = function* () {
    const p = this;
    p.anim = 'land'; yield 0.2; p.anim = 'idle'; p.eyes = 'open';
    PP.fx({ kind: 'text', text: '10.0', x: p.x, y: p.y - 46 * S(), vy: -12, life: 2.2, style: { size: 14, bg: '#ffcf33' } });
    p.say(U.pick(['完美落地', '哼，小意思', '（甩甩尾巴）']));
    PP.events.found('perfect_landing');
    yield 2;
  };
  A.flop = function* (h) {
    const p = this;
    p.anim = 'land'; p.eyes = 'dizzy'; p.mouth = 'open'; yield 0.5;
    p.anim = 'lie'; yield 1.2;
    p.d.trust = Math.max(0, p.d.trust - (h > 400 ? 4 : 2));
    p.setExpr('sad', 'frown', 2); p.say(U.pick(['好痛…', '呜…', '不要摔我']));
    p.anim = 'idle'; p.mouth = 'w'; yield 2;
  };

  // —— 互动反应 ——
  A.poked = function* () {
    const p = this;
    p.jolt(-4.2, (Math.random() - 0.5) * 5);
    if (p.sleeping || p.anim === 'sleep') {
      p.sleeping = false; p.anim = 'lie'; p.eyes = 'sleepy'; p.line('wakeGrumpy'); p.n.fun -= 3;
      yield 1.5;
      if (p.n.energy < 70 && Math.random() < 0.6) { p.anim = 'sleep'; p.eyes = 'closed'; yield* A.sleep.call(p); return; }
      p.anim = 'idle'; p.eyes = 'open'; return;
    }
    const n = p.pokeTimes.length;
    if (n >= 10) {
      p.sulk = 40; p.say(U.pick(PP.LINES.pokeAnnoyed)); p.emote('anger');
      p.addAff(-2); PP.events.found('poke_rage');
      p.log('主人一直戳我，生气了！', 'bad');
      yield 1; p.facing = -Math.sign(G.mouse.x - p.x) || 1; yield* A.alone.call(p); return;
    }
    if (n >= 5 || (p.n.battery < 25 && p.tr.extro < 0.5)) {
      p.setExpr('angry', 'frown', 1.5); if (Math.random() < 0.5) p.say(U.pick(PP.LINES.pokeAnnoyed));
      yield 1.2;
    } else {
      if (PP.canJump(p.d.species)) { p.anim = 'jump'; p.airborne = true; p.vy = -260; p.vx = 0; p.fallFrom = p.y; } else p.jolt(-3, 0);
      p.setExpr(p.affLevel >= 2 ? 'happy' : 'wide', 'o', 0.8);
      if (Math.random() < 0.4) p.say(U.pick(PP.LINES.pokeOk), 1.5);
      yield () => !p.airborne;
      if (p.tr.playful > 0.5 && Math.random() < 0.4) { p.eyes = 'happy'; yield 0.6; }
    }
    p.anim = 'idle';
  };

  A.petted = function* () {
    // 被摸摸：眯眼、呼噜、冒爱心
    const p = this;
    const sleepingBefore = p.sleeping;
    p.anim = sleepingBefore ? 'sleep' : p.anim === 'lie' ? 'lie' : 'idle';
    p.sleeping = sleepingBefore;
    p.eyes = sleepingBefore ? 'closed' : 'happy'; p.mouth = sleepingBefore ? 'smile' : 'w'; p.blush = true;
    if (p.d.species === 'cat' || p.d.species === 'dog') p.ears = 'down';
    yield () => p.petting <= 0;
    p.blush = false; p.ears = 'up';
    if (sleepingBefore) { yield* A.sleep.call(p); return; }
    p.eyes = 'open'; p.mouth = 'w';
    yield 0.8;
  };

  // 双击：才艺表演
  A.trick = function* () {
    const p = this;
    p.d.stats.tricks++;
    PP.events.found('trick');
    const sp = p.d.species;
    if(!G.isle&&G.save?.settings?.reduceMotion)yield* tinyShow(p);
    else if(sp==='cat'){
      p.anim='lie';p.eyes='happy';p.mouth='w';p.wag=4;
      yield* backRoll(p,2.5);
    }
    else if(sp==='hamster'){
      p.eyes=G.isle?'dizzy':'closed';p.mouth='tongue';
      yield* backRoll(p,2.5);
      p.eyes='open';p.think('excl',1);p.say('骗你的～');yield 1.2;
    }
    else if(sp==='dog'){
      if(G.isle)for(let i=0;i<8;i++){p.facing=-p.facing;yield .12;}
      else yield* turnPlay(p);
      p.anim='dance';p.mouth='tongue';yield 1.5;
    }
    else yield* A.special.call(p);
    p.transform = null; p.anim = 'idle'; p.eyes = 'open'; p.mouth = 'w'; p.wag = null;
    p.n.fun = Math.min(100, p.n.fun + 10);
  };

  // 主人回来了
  A.greet = function* (long) {
    const p = this;
    if (p.sleeping && !(long && p.tr.clingy > 0.6)) { p.setExpr('closed', 'smile', 2); return; }
    p.sleeping = false;
    p.anim = 'idle'; p.eyes = 'wide'; p.think('excl', 1); yield 0.6;
    if (!p.calm) yield p.goto(G.mouse.x + U.rand(-40, 40), true);
    p.look = [0, -1]; p.eyes = 'happy';
    if (long) p.say(U.pick(p.sp.lines.greet.concat(PP.LINES.backLong)));
    else p.say(U.pick(p.sp.lines.greet));
    PP.hearts(p.x, p.headPos[1] - 20, long ? 3 : 1);
    if (!p.calm && (p.d.species === 'dog' || p.d.species === 'rabbit')) { yield 0.6; yield* A.special.call(p); }
    p.n.social = Math.min(100, p.n.social + 20);
    yield 2; p.eyes = 'open';
  };

  A.breakCare = function* () {
    const p = this;
    p._forceSay = true;
    yield p.goto(G.mouse.onScreen ? G.mouse.x : G.W / 2);
    p.look = [0, -1];
    p.say(U.pick(PP.LINES.breakTime), 5);
    p._forceSay = false;
    yield 1.5;
    yield* loosen(p,1.8);
    p.anim = 'idle'; p.eyes = 'happy'; p.mouth = 'w'; yield 2;
    p.eyes = 'open';
  };

  A.lateNight = function* () {
    const p = this;
    p.sleeping = false;
    p.anim = 'lie'; p.eyes = 'sleepy'; yield 1;
    yield p.goto(G.mouse.onScreen ? G.mouse.x : G.W / 2);
    p.anim = 'idle'; p.eyes = 'sleepy'; p.look = [0, -1];
    p._forceSay = true; p.say(U.pick(PP.LINES.lateNight), 5); p._forceSay = false;
    yield 2; yield* yawn(p); yield 1;
  };

  A.lookUp = function* (icon, text, dur = 4) {
    const p = this;
    if (p.sleeping) return;
    p.anim = 'look_up'; p.look = [0, -1]; p.eyes = 'wide';
    yield 0.8;
    if (icon) p.think(icon, 2.5);
    if (text) p.say(text, 3);
    p.eyes = icon === 'star' ? 'star' : 'open';
    yield dur;
    p.anim = 'idle'; p.eyes = 'open';
  };

  A.howl = function* () {
    const p = this;
    p.anim = 'look_up'; p.look = [0, -1]; p.eyes = 'closed'; p.mouth = 'o'; yield 0.6;
    p.mouth = 'open'; p._forceSay = true; p.say('嗷呜～～', 3); p._forceSay = false; yield 2.5;
    p.mouth = 'w'; p.eyes = 'open'; p.anim = 'idle';
  };

  A.dance = function* (dur = 8) {
    const p = this;
    p.anim = 'dance'; p.eyes = 'happy'; p.mouth = 'smile';
    let t = 0;
    while (t < dur) { yield 0.8; t += 0.8; if (Math.random() < 0.4) p.emote('music'); }
    p.anim = 'idle'; p.eyes = 'open'; p.mouth = 'w';
    p.n.fun = Math.min(100, p.n.fun + 20);
  };

  A.zoomies = function* () {
    const p = this;
    p.eyes = 'wide'; p.ears = 'back';
    for (let i = 0; i < 7; i++) { yield p.goto(i % 2 ? U.rand(20, G.W * 0.3) : U.rand(G.W * 0.7, G.W - 20), true); }
    p.ears = 'up'; p.anim = 'idle'; p.eyes = 'happy'; p.mouth = 'tongue'; yield 1.5;
    p.mouth = 'w'; p.eyes = 'open';
    PP.events.found('zoomies');
    p.log('半夜突然好精神，跑了好多圈！');
  };

  A.knead = function* () {
    const p=this;
    p.anim='type'; p.eyes='open'; p.purr=1; p.look=[0,1];
    const mode=G.save.settings.mode, desktop=!G.isle;
    try {
      if (desktop) {
        // 读键和画字由 features 统一完成。停手后留片刻悬爪再收键盘。
        while (G.user.typing && !G.isle && mode===G.save.settings.mode) {
          yield .1;
          if (p.lastBeat == null || Date.now()-p.lastBeat>850 || PP.F.main()!==p) break;
        }
      } else {
        for (let t=0; G.user.typing && t<120; t+=.5) {
          yield .5;
          if (Math.random()<.3) PP.fx({ kind:'text', text:U.pick(['哒','嗒','咔']), x:p.x+U.rand(-14,14), y:p.y-20*G.S, vy:-20, life:.6, style:{size:10,shadow:false} });
          if (Math.random()<.05) p.setExpr('closed','w',.4);
        }
      }
    } finally {
      p.anim='idle'; p.eyes='open'; p.purr=0;
      if (desktop) { p.lastBeat=null; PP.F.endTyping(p); }
    }
    if (mode!=='mini' && mode===G.save.settings.mode && Math.random()<.4) p.say(U.pick(['今天也辛苦了', '我也写完了！', '（伸懒腰）']));
  };
  // 偶尔自己踩奶（舒服的时候）
  A.kneadSolo = function* () { const p = this; p.anim = 'knead'; p.eyes = 'happy'; p.purr = 2; yield U.rand(3, 6); p.anim = 'idle'; p.eyes = 'open'; };

  A.handNap = function* () {
    // 鼠标停在它身上不动：在你手心里睡着
    const p = this;
    p.eyes = 'sleepy'; p.blush = true; p.say(U.pick(PP.LINES.sleepNear), 2.5); yield 2;
    p.anim = 'lie'; yield 1.2; p.anim = 'sleep'; p.eyes = 'closed'; p.sleeping = true;
    PP.events.found('hand_nap');
    p.log('在主人的手心里睡着了。', 'love');
    yield () => Date.now() - G.mouse.lastMove < 200 || !p.hit(G.mouse.x, G.mouse.y);
    p.sleeping = false; p.anim = 'lie'; p.eyes = 'sleepy'; yield 1;
    p.anim = 'idle'; p.eyes = 'open'; p.blush = false;
  };

  // ---------- 新伙伴的专属行为 ----------
  // 小鸡/小鸭：跟在主角（或别的小伙伴）屁股后面走
  A.follow = function* () {
    const p = this;
    const others = G.pets.filter((o) => o !== p && !o.held);
    if (!others.length) return;
    const lead = others.find((o) => o.d.species === 'duck' && p.d.species === 'chick') || (PP.F && PP.F.main() !== p ? PP.F.main() : null) || U.pick(others);
    if (!lead) return;
    let t = 0;
    const dur = U.rand(15, 35);
    if (Math.random() < 0.5) p.say(U.pick(['等等我！', '叽叽～', '我跟着你']), 1.6);
    while (t < dur && G.pets.includes(lead) && !lead.held) {
      let tx = lead.x - (lead.facing || 1) * 20 * S(),lane;
      // 同时跟上主角时，在身后排成小队。靠近场景边缘时，后面的伙伴换到另一侧。
      const zone=p.d.wild && !G.isle && !G.bar && !p.surf && PP.scene?.vzone?.();
      if (zone && !PP.scene.inside()) {
        const [lo,hi]=zone,step=28*S(),dir=-(lead.facing||1);
        const rank=G.pets.filter(q=>q.d.wild&&q.action==='eco'&&q.ecoTask?.kind==='follow').indexOf(p)+1;
        const spaces=Math.floor((dir>0?hi-lead.x:lead.x-lo)/step),n=Math.max(1,rank);
        tx=U.clamp(lead.x+dir*step*(n<=spaces?n:spaces-n),lo,hi);
        lane=U.clamp((lead.lane??.65)+(n%2?.13:-.13),.04,1);
      }
      if (Math.abs(tx - p.x) > 10) yield p.goto(tx, Math.abs(tx - p.x) > 200,lane);
      else { p.anim = Math.random() < 0.3 ? 'eat' : 'idle'; p.facing = Math.sign(lead.x - p.x) || p.facing; yield 0.6; }
      t += 0.6;
    }
    p.anim = 'idle'; p.addRel(lead, 1); p.n.social = Math.min(100, p.n.social + 15);
  };
  // 啄地 / 低头找吃的
  A.peck = function* () {
    const p = this;
    for (let i = 0; i < U.randi(3, 7); i++) {
      p.anim = 'eat'; p.eyes = 'open'; yield 0.25; p.anim = 'idle'; yield U.rand(0.3, 0.9);
      if (!p.calm && Math.random() < 0.3) { p.target = U.clamp(p.x + U.rand(-30, 30), 20, G.W - 20); yield () => p.target == null; }
    }
    p.n.fun = Math.min(100, p.n.fun + 4);
  };
  // 泡水碗：青蛙蹲进去，鸭子扑腾洗澡，卡皮巴拉顶着柚子泡温泉
  A.soak = function* () {
    const p = this, sp = p.d.species;
    const bowl = PP.findItem('water', (w) => w.level > 0.2);
    if (!bowl) return;
    p.cooldown.soak = U.rand(900, 2400);
    yield p.goto(bowl.x);
    p.y = G.ground - 3 * S(); p.jolt(-2, 0);
    if (sp === 'capybara' && !p.hat) p.hat = 'yuzu';
    p.anim = sp === 'duck' ? 'idle' : 'lie'; p.eyes = sp === 'duck' ? 'happy' : 'closed'; p.mouth = sp === 'capybara' ? 'w' : 'smile';
    const dur = sp === 'capybara' ? U.rand(20, 50) : U.rand(8, 16);
    let t = 0;
    while (t < dur) {
      yield 0.5; t += 0.5;
      if (sp === 'duck' && Math.random() < 0.5) { p.jolt(-1, U.rand(-2, 2)); for (let i = 0; i < 2; i++) PP.fx({ kind: 'dot', x: p.x + U.rand(-10, 10), y: p.y - 4 * S(), vx: U.rand(-60, 60), vy: U.rand(-140, -60), grav: 500, life: 0.6, col: '#8fd0ff', size: Math.max(1, S() - 1) }); }
      if (sp === 'capybara' && Math.random() < 0.15) PP.fx({ kind: 'dot', x: p.x + U.rand(-10, 10), y: p.y - 10 * S(), vy: -14, life: 1.6, col: '#ffffff', size: S() });
      if (sp === 'frog' && Math.random() < 0.06) p.setExpr('happy', 'smile', 0.6);
    }
    p.y = G.ground; bowl.level = Math.max(0, bowl.level - 0.06);
    p.n.fun = Math.min(100, p.n.fun + 20); p.n.thirst = 100;
    p.anim = 'idle'; p.eyes = 'open'; p.mouth = 'w';
    if (sp === 'duck') { p.say('洗干净了嘎！', 1.6); PP.puff(p.x, p.y, 4); }
    p.log(sp === 'capybara' ? '在水碗里泡了个温泉，头上顶着柚子。' : sp === 'duck' ? '在水碗里洗了个澡！' : '在水碗里泡了一会儿，很凉快。');
  };
  // 小猪：用鼻子拱地，常常能拱出小东西
  A.root = function* () {
    const p = this;
    p.cooldown.root = U.rand(600, 1500);
    if (!p.calm) yield p.goto(U.rand(40, G.W - 40));
    for (let i = 0; i < 4; i++) { p.anim = 'eat'; p.mouth = 'chew'; yield 0.6; PP.fx({ kind: 'dot', x: p.x + p.facing * 8 * S(), y: p.y - 2, vx: U.rand(-50, 50), vy: U.rand(-90, -40), grav: 400, life: 0.5, col: '#9a6a46', size: S() }); }
    p.anim = 'idle'; p.mouth = 'w';
    if (Math.random() < 0.35 && G.items.filter((i) => i.type === 'gift').length < 3) {
      const g = PP.events.rollGift(p);
      PP.addItem({ type: 'gift', x: p.x + p.facing * 10 * S(), data: { gift: g, from: p.d.id } });
      p.eyes = 'happy'; p.say(U.pick(['哼！挖到宝了', '你看你看！', '哼哼～送你']), 2); p.think('excl', 1);
      p.log(`用鼻子拱出了${PP.GIFTS[g].name}。`, 'gift');
      yield 2;
    } else { p.think('dots', 1.5); yield 1.2; }
    p.eyes = 'open'; p.n.fun = Math.min(100, p.n.fun + 12);
  };
  // 刺猬：慢慢嗅着走，偶尔背上扎一片叶子回来
  A.forage = function* () {
    const p = this;
    p.cooldown.forage = U.rand(600, 1400);
    for (let i = 0; i < 3; i++) {
      if (!p.calm) yield p.goto(p.x + U.rand(-120, 120));
      p.anim = 'eat'; yield U.rand(0.8, 1.6); p.anim = 'idle';
    }
    if (Math.random() < 0.3 && !p.hat) { p.hat = 'leaf'; p.say('（背上扎了片叶子）', 2); }
    p.n.fun = Math.min(100, p.n.fun + 10);
  };
  // 刺猬：缩成刺球
  A.curl = function* (sec = 3) {
    const p = this;
    p.jolt(3, 0); p.anim = 'curl';
    if (Math.random() < 0.4) p.say(U.pick(['噗！', '（缩起来了）', '吓我一跳']), 1.4);
    yield sec;
    p.anim = 'idle'; p.eyes = 'wide'; p.jolt(-3, 0); yield 0.6;
    p.eyes = 'open';
  };

  A.hatch = function* () {
    const p = this;
    p.anim = 'idle'; p.eyes = 'wide'; p.mouth = 'o';
    yield 1.5;
    p.eyes = 'open'; p.mouth = 'w';
    p.say(U.pick(PP.SPECIES.dragon.lines.greet), 3);
    yield 2;
  };
})();
