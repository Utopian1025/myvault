// 小门：宠物们住在电脑里，出来/回去都要走屏幕上的一扇小门
// 藤拱升起，露出林中的小径。伙伴跨出门槛后整座门从背后收起。
(function () {
  const PP = (window.PP = window.PP || {});
  const U = PP.U, G = PP.G;
  const doors = (PP.doors = []);

  // 门、跳跃和走路共用实际可达区，换屏、改倍率和任务栏停靠都重新求界。
  const size=()=>Math.max(1,Math.floor(Math.min(44*G.S,G.W-4,G.ground-2)));
  function span(half=17*G.S){
    const a=Math.min(G.W/2,Math.ceil(half)+2), b=G.W-a;
    const zone=G.save.settings.mode==='mini'?PP.miniZone?.():!G.isle&&PP.scene?.vzone?.();
    return zone?[U.clamp(zone[0],a,b),U.clamp(zone[1],a,b)]:[a,b];
  }
  const doorX=x=>U.clamp(x,...span(size()/2));
  // 窗口重排、点击区、门框绘制必须使用同一中心，特别是缩到桌面一角时。
  PP.doorBounds=p=>{
    if(!p?.d||G.isle||!doors.length)return null;
    const d=doors.find(d=>d.petId===p.d.id);
    if(!d)return null;
    const n=size(),left=Math.round(doorX(d.x)-n/2);
    return {left,right:left+n,top:G.ground-n,bottom:G.ground};
  };
  const walkX=x=>U.clamp(x,...span());
  const lift=h=>Math.min(h*G.S/2,Math.max(0,G.ground-33*G.S-2));
  const RISE = 0.35, OPEN = 0.3;

  PP.openDoor = function (x, o = {}) {
    const d = Object.assign({ x: doorX(x), t: 0, phase: 'rise', hold: 0, seed: Math.random() * 99 }, o);
    doors.push(d);
    return d;
  };

  // 宠物从门里出来
  PP.petEmerge = function (p, x, delay = 0) {
    if(PP.walkingHome?.(p))PP.cancelWalkHome(p);
    if(G.isle&&p.action==='isleOut'&&p.gen&&!p.inDoor)return;
    p.inDoorT=0;
    // 小岛上：不用电脑小门，直接从小屋里推门出来
    if (G.isle && PP.isle && PP.isle.doorX) { p.interrupt(true); p.held = false; p.airborne = false; p.inDoor = false; p.x = PP.isle.doorX(); p.y = G.ground; p.run('isleOut', PP.ACTIONS.isleOut); return; }
    p.interrupt(true); p.held = false; p.airborne = false;
    const arrival=Symbol('door');
    p.desktopArrival=arrival;
    // 小门和出门的第一步都留在实际可活动的桌面范围里。
    const position=()=>{
      if(G.save.settings.mode!=='mini'||!PP.miniZone)return x??U.rand(G.W*.25,G.W*.75);
      const [a,b]=PP.miniZone(),mid=(a+b)/2;
      return Number.isFinite(x)&&x>=a&&x<=b?U.clamp(x,a+(mid-a)*.45,b-(b-mid)*.45):mid;
    };
    p.x=U.clamp(position(),40,G.W-40);p.y=G.ground;
    p.inDoor = true;
    const go=()=>{
      if(arrival!==p.desktopArrival||G.isle||!p.inDoor)return;
      if(PP.modes?.initialDock&&G.save.settings.taskbar){
        PP.modes.initialDock.then(go,go);return;
      }
      p.desktopArrival=null;
      // 开机、换角之间可能只隔了一两帧。延迟回调不能让已离开桌面的旧主角在后台卡住。
      if(!G.pets.includes(p)||p.held||p.airborne){p.inDoor=false;p.doorClip=null;return;}
      // 延时入场前的坐标可能在另一个桌面区。按最终停靠点安放门和主角。
      if(G.save.settings.mode==='mini'){p.x=U.clamp(position(),40,G.W-40);p.y=G.ground;}
      p.run('emerge',PP.ACTIONS.emerge);
    };
    if (delay) setTimeout(go, delay); else go();
  };
  // 宠物走回门里
  PP.petEnter = function(p,done){
    p.desktopArrival=null;p.inDoorT=0;
    if(p.outing){p.outing=null;p.interrupt(true);p.inDoor=true;done?.();return;}
    p.interrupt(true);p.held=false;p.airborne=false;p.y=G.ground;
    // 浮岛有真实的楼层和门。按屏幕横坐标找门会把投影重合的远处林地当成门厅。
    const island=G.isle&&PP.isle?.doorX;
    p.run(island?'isleIn':'enterDoor',PP.ACTIONS.enterDoor,done);
  };

  // 每种动物出门的样子都不一样
  const STYLE = { cat: 'peek', dog: 'burst', rabbit: 'binky', frog: 'leap', hamster: 'scurry', penguin: 'slide', fox: 'pounce', dragon: 'fly', chick: 'tumble', duck: 'waddle', pig: 'sniff', capybara: 'chill', hedgehog: 'roll', gardeneel:'burrow' };
  const LINES = {
    peek: ['（左看看右看看）', '喵～', '（伸了个懒腰）'], burst: ['汪！我来啦！', '汪汪！！'], binky: ['（开心地蹦了一下）'], leap: ['呱！'], scurry: ['吱！'],
    slide: ['（滑——）', '嘎～'], pounce: ['嘿！', '（猛地一扑）'], fly: ['呼——'], tumble: ['叽叽！', '（摔了个跟头）'], waddle: ['嘎嘎！'], sniff: ['哼哼～', '（闻到了好吃的？）'],
    chill: ['……', '（慢悠悠）'], roll: ['（骨碌碌）', '（探出小脑袋）'],
  };
  // 等待两帧之间保留跳跃高度，下一帧不会重贴地板。
  function* bounce(p, h, dur, anim = 'jump') {
    const n = Math.max(4, Math.round(dur / 0.033));
    p.transit=true;
    for (let k = 1; k <= n; k++) { p.y = G.ground - Math.sin((k / n) * Math.PI) * lift(h); p.anim = anim; yield dur / n; }
    p.transit=false;p.y = G.ground; p.anim = 'idle'; p.jolt(-3, 0);
  }
  // 沿弧线跳/滑到 tx
  function* arc(p, tx, h, dur, anim = 'jump') {
    const sx = p.x, n = Math.max(4, Math.round(dur / 0.033));
    p.transit=true;p.facing = Math.sign(tx - sx) || p.facing;
    for (let k = 1; k <= n; k++) { const a = k / n; p.x = walkX(sx + (tx - sx) * a); p.y = G.ground - Math.sin(a * Math.PI) * lift(h); p.anim = anim; yield dur / n; }
    p.transit=false;p.y = G.ground; p.anim = 'idle'; p.squash = Math.max(p.squash || 0, 0.6); p.jolt(-2, 0);
  }

  // 门内的路是纵向的。踩到门槛前从远处走来，脚底逐步下降，两步后再接各自的性格动作。
  // 整个身体共用平时点选的 scaleMul 和 y；拉走或切换到世界时立即解除。
  function* cross(p,door,inward,style){
    const n=style==='chill'?11:style==='burst'?6:8;
    const gait=['roll','slide','leap','tumble','binky','burrow'].includes(style)?'crouch':'walk';
    p.transit=true;p.anim=gait;
    try{
      for(let i=0;i<=n;i++){
        const f=inward?1-i/n:i/n;
        const k=f*f*(3-2*f);
        const stride=Math.sin(i/n*Math.PI*2);
        if(style==='burrow'){
          // 同一孔位只改变探出的身长；沙床留在原地。
          p.burrowRise=k;p.y=G.ground;yield;continue;
        }
        p.scaleMul=.32+.68*k;
        const room=Math.max(0,G.ground-33*G.S*p.scaleMul-2);
        p.y=G.ground-Math.min(room,(13*(1-k)+Math.abs(stride)*1.15)*G.S);
        p.x=walkX(door.x+((1-k)*2+.45*stride)*G.S);
        p.stepCycle=i/n;
        yield;
      }
    }finally{
      p.transit=false;p.scaleMul=1;p.anim='idle';
      p.y=G.ground;p.stepCycle=0;p.burrowRise=null;
    }
  }

  function retract(door){
    if(door.phase==='rise'){
      door.t=(1-rise(door))*RISE;
      door.phase='sink';
    }else if(door.phase==='opening'||door.phase==='open'){
      door._c=(1-openness(door))*OPEN;
      door.phase='close';
    }
  }

  // 门向慢行者靠近。保持实际步速，把门前的路程限制在约两秒内，姿态变化另计。
  function reach(p,max){
    if(p.d.species==='gardeneel')return 0;
    const pace=p.sp.speed*.5*(p.calm ? .7 : 1)*(p.mood<30 ? .75 : 1)*(p.dizzy>0 ? .5 : 1);
    return Math.min(max,pace*1.86);
  }
  PP.ACTIONS.emerge = function* () {
    const p = this, S = G.S;
    const style = STYLE[p.d.species] || 'walk';
    const door = PP.openDoor(p.x, { petId:p.d.id,slow: style === 'chill', home:PP.habOf?.(p)?.home });
    let complete=false;
    try { yield* stepThrough(p, S, style, door); complete=true; }
    finally {
      // 换角、展开或中断入场，门按当时的高度与开合度原路收回，不留在桌面等超时。
      p.inDoor=false;
      if(p.doorClip===door)p.doorClip=null;
      retract(door);
      if(G.bar?.landing)PP.modes?.landed?.(p,complete);
    }
  };
  function* stepThrough(p, S, style, door) {
    p.anim='idle';p.eyes='open';
    yield () => door.phase === 'open';
    const [a,b]=span();
    p.x=door.x;p.y=G.ground;
    p.facing = G.save.settings.mode!=='mini'&&p.x-a>44*S&&b-p.x>44*S
      ? (U.chance(.5)?1:-1) : p.x>(a+b)/2?-1:1;
    p.inDoor = false; p.doorClip = door;
    yield* cross(p,door,false,style);
    p.jolt(-1.25,0);
    const out = walkX(door.x + p.facing * reach(p,26) * S);
    const far = walkX(door.x + p.facing * 44 * S);
    switch (style) {
      case 'peek': // 猫：先探头左右看，确认安全才出来，坐下伸个懒腰
        p.anim = 'crouch'; p.look = [-p.facing, 0]; yield 0.45; p.look = [p.facing, 0]; yield 0.45; p.eyes = 'wide'; yield 0.25; p.eyes = 'open';
        yield p.goto(out); p.anim = 'sit'; yield 0.4; p.eyes = 'happy'; yield 0.5; p.eyes = 'open'; break;
      case 'burst': // 狗：冲出来，跑一段，跳一下
        yield p.goto(far, true); yield* bounce(p, 10, 0.32); yield* bounce(p, 7, 0.26); break;
      case 'binky': // 兔子：蹦出来，空中一扭
        yield p.goto(out); yield* bounce(p, 14, 0.42); p.jolt(-2, 4); break;
      case 'leap': // 青蛙：蹲下蓄力，一大跳跳出来
        p.anim = 'crouch'; yield 0.45; yield* arc(p, far, 20, 0.55); break;
      case 'scurry': // 仓鼠：飞快探头闻闻，然后一溜烟跑出来
        for (let i = 0; i < 3; i++) { p.look = [i % 2 ? p.facing : -p.facing, 0]; p.anim = 'eat'; yield 0.18; p.anim = 'idle'; yield 0.12; }
        yield p.goto(out, true); break;
      case 'slide': // 企鹅：肚皮着地滑出来
        p.anim = 'crouch'; yield 0.25; yield* arc(p, far, 0, 0.6, 'lie'); p.anim = 'idle'; yield 0.2; break;
      case 'pounce': // 狐狸：压低身子扭扭屁股，扑出来
        p.anim = 'crouch'; for (let i = 0; i < 4; i++) { p.jolt(0, i % 2 ? 2 : -2); yield 0.12; } yield* arc(p, far, 16, 0.42); break;
      case 'fly': // 小龙：飞出来，绕一下落地
        yield* arc(p, far, 34, 0.9); for (let i = 0; i < 4; i++) PP.fx({ kind: 'icon', icon: 'sparkle', x: p.x + U.rand(-14, 14) * S, y: p.y - U.rand(6, 26) * S, vy: -12, life: 0.9, s: 1 }); break;
      case 'tumble': // 小鸡：连滚带爬地跌出来
        yield* arc(p, door.x + p.facing * 12 * S, 5, 0.22, 'roll'); yield* arc(p, out, 4, 0.22, 'roll'); p.anim = 'sit'; yield 0.3; p.eyes = 'dizzy'; yield 0.4; p.eyes = 'open'; yield* bounce(p, 5, 0.2); break;
      case 'waddle': // 鸭子：一摇一摆走出来
        yield p.goto(out); for (let i = 0; i < 3; i++) { p.jolt(0, i % 2 ? 3 : -3); yield 0.15; } break;
      case 'sniff': // 小猪：先用鼻子拱拱门口，再出来
        for (let i = 0; i < 3; i++) { p.anim = 'eat'; yield 0.25; p.anim = 'idle'; yield 0.15; } yield p.goto(out); break;
      case 'chill': // 卡皮巴拉：慢——慢——地走出来，直接坐下
        yield 0.6; yield p.goto(walkX(door.x + p.facing * reach(p,22) * S)); p.anim = 'sit'; p.eyes = 'happy'; yield 1.0; p.eyes = 'open'; break;
      case 'roll': // 刺猬：缩成球滚出来，再慢慢打开
        yield* arc(p, far, 3, 0.75, 'curl'); p.anim = 'curl'; yield 0.5; p.anim = 'idle'; p.jolt(-4, 0); break;
      case 'burrow': // 花园鳗守在自己的沙洞里，不追着门在地上横游。
        p.look=[p.facing,-1];yield .22;p.look=[0,0];break;
      default: yield p.goto(out);
    }
    p.doorClip = null;
    door.phase = 'close';
    if (style !== 'chill') { p.facing = -p.facing; yield 0.25; p.facing = -p.facing; } // 回头看一眼门
    if (Math.random() < 0.6) { p._forceSay = true; p.say(U.pick(Math.random() < 0.5 ? LINES[style] || ['出来啦！'] : ['出来啦！', '外面好亮', '今天也来陪你']), 2); p._forceSay = false; }
    p.anim = p.anim === 'sit' ? 'sit' : 'idle'; yield 0.6;
  }
  PP.ACTIONS.enterDoor = function* (done) {
    const p = this, S = G.S;
    const [a,b]=span(size()/2),side = p.x>(a+b)/2?-1:1;
    const door = PP.openDoor(p.x + side * reach(p,28) * S,{petId:p.d.id,home:PP.habOf?.(p)?.home});
    try{
      yield () => door.phase === 'open';
      if (Math.random() < 0.6) { p._forceSay = true; p.say(U.pick(['我先回去休息啦', '拜拜～', '回家睡觉咯']), 1.8); p._forceSay = false; }
      p.doorClip = door;
      if(p.d.species!=='gardeneel')yield p.goto(door.x);
      p.facing = -side; yield 0.2;
      p.jolt(-2, 0); yield 0.3;
      yield* cross(p,door,true,STYLE[p.d.species]);
      p.inDoor = true;
    } finally{
      if(p.doorClip===door)p.doorClip=null;
      retract(door);
    }
    yield 0.6;
    done && done(); // 保持 inDoor，直到下次从门里出来
  };

  function update(dt) {
    for (const d of doors) {
      d.x=doorX(d.x);
      d.t += dt;
      if (d.phase === 'rise' && d.t > RISE) { d.phase = 'opening'; d.t = 0; }
      else if (d.phase === 'opening' && d.t > OPEN * (d.slow ? 3 : 1)) { d.phase = 'open'; d.t = 0; }
      else if (d.phase === 'open' && d.t > 6) { d.phase = 'close'; d.t = 0; } // 保险：别一直开着
      else if (d.phase === 'close') { if (d._c == null) { d._c = 0; } d._c += dt; if (d._c > OPEN) { d.phase = 'sink'; d.t = 0; } }
      else if (d.phase === 'sink' && d.t > RISE) d.dead = true;
    }
    for (let i = doors.length - 1; i >= 0; i--) if (doors[i].dead) doors.splice(i, 1);
  }

  // 0..1：门板打开的程度
  function openness(d) {
    if (d.phase === 'opening') return U.clamp(d.t / (OPEN * (d.slow ? 3 : 1)), 0, 1);
    if (d.phase === 'open') return 1;
    if (d.phase === 'close') return 1 - U.clamp((d._c || 0) / OPEN, 0, 1);
    return 0;
  }
  // 0..1：从地面升起的高度
  function rise(d) {
    if (d.phase === 'rise') return U.clamp(d.t / RISE, 0, 1);
    if (d.phase === 'sink') return 1 - U.clamp(d.t / RISE, 0, 1);
    return 1;
  }
  function renderBack(ctx) {
    if(G.isle||!doors.length)return;
    const n=size();
    ctx.save();ctx.beginPath();ctx.rect(0,0,G.W,G.ground);ctx.clip();
    for (const d of doors) {
      // 挂在同一只伙伴身上的入场道具跟着它让出画页。其他伙伴的门不受影响。
      if(d.petId&&G.pets.some(p=>p.d.id===d.petId&&PP.ui?.atPortrait?.(p)))continue;
      const y=G.ground-n*(1-(1-rise(d))**3);
      PP.drawThreshold(ctx,Math.round(doorX(d.x)-n/2),Math.round(y),n,openness(d),d.seed,d.home);
    }
    ctx.restore();
  }

  PP.doorsUpdate = update;
  PP.doorsRenderBack = renderBack;
})();
